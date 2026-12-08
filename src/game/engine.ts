import {
  deserializeWorldFromBinary,
  serializeWorldToBinary,
  type SerializableGameData,
} from './binarySave';
import {
  AIRPLANE_MODELS,
  computeAirportMaxCapacity,
  computeAirportUpgradeCost,
  computeFlightOpex,
  computePlaneCapacity,
  computePlaneSpeed,
  computePlaneUpgradeCost,
  computeProgressiveTaxRate,
  computeRouteSetupCost,
  computeTicketFare,
  haversineKm,
  INITIAL_MEGA_PROJECTS,
} from './economy';
import {
  assignCohortNextHops,
  buildNextHopMatrix,
  INVALID_AIRPORT_ID,
  traceRoutePath,
  type GraphEdge,
} from './pathfinding';
import type {
  ActiveEvent,
  AirplaneEntity,
  AirplaneModelId,
  AirportRuntime,
  AirportStatic,
  ContractMission,
  CountryRuntime,
  CountryStatic,
  EconomyMetrics,
  GameScreenState,
  HudSnapshot,
  MegaProject,
  RouteEntity,
  ScenarioId,
  WaitingCohort,
  WorldAlert,
} from './types';
import { getWorldGeoDataset, projectGeo, WORLD_HEIGHT, WORLD_WIDTH, type WorldGeoDataset } from './worldData';

const MONTHS_RU = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function formatJune2013Date(gameDay: number): string {
  // Day 0 = 1 June 2013
  let year = 2013;
  let month = 5; // 0-indexed: 5 = June
  let day = 1 + Math.floor(gameDay);

  while (day > DAYS_IN_MONTH[month]) {
    day -= DAYS_IN_MONTH[month];
    month += 1;
    if (month >= 12) {
      month = 0;
      year += 1;
    }
  }
  return `${day} ${MONTHS_RU[month]} ${year}`;
}

function segmentIntersectsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return Math.hypot(ax - cx, ay - cy) <= r;
  }
  let t = ((cx - ax) * dx + (cy - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  return Math.hypot(closestX - cx, closestY - cy) <= r;
}

export class GameSimulation {
  public readonly geo: WorldGeoDataset;

  public screen: GameScreenState = 'title';
  public scenario: ScenarioId = 'standard_2013';
  public speed = 1;
  public money = 140_000_000;
  public adminDailyProfitBonus = 0;
  public gameDay = 0;
  public companyRating = 1.0;
  public totalPassengersServed = 0;
  public totalTransitServed = 0;
  public crimeaPassengersServed = 0;
  public rngState = 20130601;

  public countries: CountryRuntime[] = [];
  public airports: AirportRuntime[] = [];
  public routes: RouteEntity[] = [];
  public airplanes: AirplaneEntity[] = [];
  public activeEvents: ActiveEvent[] = [];
  public contracts: ContractMission[] = [];
  public megaProjects: MegaProject[] = [];
  public alerts: WorldAlert[] = [];

  public economy: EconomyMetrics = {
    dailyRevenue: 0,
    dailyFuelOpex: 0,
    dailyLandingFees: 0,
    dailyMaintenance: 0,
    dailyTax: 0,
    dailyNetProfit: 0,
    oilPriceMultiplier: 1.0,
    effectiveTaxRate: 0.12,
  };

  public gameOverReason?: string;

  private nextHopMatrix: Uint16Array;
  private graphVersion = 1;
  private isGraphDirty = true;
  private nextRouteId = 1;
  private nextPlaneId = 1;
  private nextEventUid = 1;
  private nextAlertId = 1;

  private demandAccumulator = 0;
  private congestionRefreshTimer = 0;
  private eventSpawnTimer = 14; // First event after ~14 game days
  private dailyStatsWindow = {
    days: 0,
    rev: 0,
    fuel: 0,
    landing: 0,
    maint: 0,
    tax: 0,
  };

  // Ambient demo flights for Title screen
  public ambientFlights: { ax: number; ay: number; bx: number; by: number; progress: number; speed: number }[] = [];
  // Lightweight queue consumed by Canvas2D renderer for landing ripple VFX
  public pendingArrivalVfx: { worldX: number; worldY: number; revenue: number; isSupersonic: boolean }[] = [];

  constructor(dataset?: WorldGeoDataset) {
    this.geo = dataset ?? getWorldGeoDataset();
    this.nextHopMatrix = new Uint16Array(this.geo.airports.length * this.geo.airports.length);
    this.nextHopMatrix.fill(INVALID_AIRPORT_ID);
    this.initAmbientFlights();
    this.resetScenario('standard_2013');
    this.screen = 'title';
  }

  private initAmbientFlights(): void {
    const hubs = ['SIP', 'IST', 'FRA', 'KBP', 'LHR', 'DXB', 'JFK', 'HND', 'PEK', 'CDG'];
    const hubAirports = hubs
      .map((code) => this.geo.airports.find((a) => a.iata === code))
      .filter((a): a is AirportStatic => Boolean(a));

    this.ambientFlights = [];
    for (let i = 0; i < hubAirports.length; i++) {
      for (let j = i + 1; j < hubAirports.length; j++) {
        if ((i + j) % 2 === 0) {
          this.ambientFlights.push({
            ax: hubAirports[i].worldX,
            ay: hubAirports[i].worldY,
            bx: hubAirports[j].worldX,
            by: hubAirports[j].worldY,
            progress: ((i * 7 + j * 13) % 100) / 100,
            speed: 0.04 + ((i + j) % 4) * 0.015,
          });
        }
      }
    }
  }

  private nextRandom(): number {
    // Mulberry32 deterministic PRNG
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public startNewGame(scenario: ScenarioId): void {
    this.resetScenario(scenario);
    this.screen = 'playing';
    this.speed = 1;
  }

  public resetScenario(scenario: ScenarioId): void {
    this.scenario = scenario;
    this.gameDay = 0;
    this.adminDailyProfitBonus = 0;
    this.companyRating = 1.0;
    this.totalPassengersServed = 0;
    this.totalTransitServed = 0;
    this.crimeaPassengersServed = 0;
    this.rngState = 20130601 + (scenario === 'crimea_hub' ? 77 : scenario === 'sandbox' ? 999 : 0);
    this.gameOverReason = undefined;
    this.routes = [];
    this.airplanes = [];
    this.activeEvents = [];
    this.alerts = [];
    this.megaprojectResetCheck();
    this.pendingArrivalVfx = [];
    this.nextRouteId = 1;
    this.nextPlaneId = 1;
    this.nextEventUid = 1;
    this.demandAccumulator = 0;
    this.congestionRefreshTimer = 0;
    this.eventSpawnTimer = 11;
    this.dailyStatsWindow = { days: 0, rev: 0, fuel: 0, landing: 0, maint: 0, tax: 0 };

    this.megaProjects = INITIAL_MEGA_PROJECTS.map((m) => ({ ...m, purchased: false }));

    this.countries = this.geo.countries.map((c) => ({
      numericId: c.numericId,
      isUnlocked: false,
      connectivityIndex: 1.0,
      demandMultiplier: 1.0,
    }));

    this.airports = this.geo.airports.map((a) => ({
      id: a.id,
      level: 1,
      maxCapacity: computeAirportMaxCapacity(1, false),
      waitingCohorts: [],
      totalWaiting: 0,
      overflowTimer: 45,
      maxOverflowLimit: 45,
      congestionPenalty: 0,
      isClosed: false,
      totalServed: 0,
      revenueGenerated: 0,
    }));

    const unlockIso = (isoNum: string) => {
      const c = this.geo.countryByIsoNum.get(isoNum);
      if (c) {
        this.countries[c.numericId].isUnlocked = true;
      }
    };

    if (scenario === 'crimea_hub') {
      this.money = 125_000_000;
      unlockIso('CRM');
      unlockIso('804'); // Ukraine
      unlockIso('792'); // Turkey
      unlockIso('268'); // Georgia
    } else if (scenario === 'sandbox') {
      this.money = 1_500_000_000;
      unlockIso('CRM');
      unlockIso('804');
      unlockIso('643');
      unlockIso('276');
      unlockIso('250');
      unlockIso('826');
      unlockIso('792');
      unlockIso('784');
      unlockIso('840');
    } else {
      this.money = 140_000_000;
      unlockIso('CRM');
      unlockIso('804');
      unlockIso('276');
      unlockIso('792');
    }

    // Seed initial contracts
    this.contracts = [
      {
        id: 1,
        titleRu: 'Южный экспресс',
        descriptionRu: 'Перевезите 150 пассажиров через аэропорты независимого Крыма (SIP/UKS/KHC).',
        targetType: 'crimea_passengers',
        targetValue: 150,
        currentValue: 0,
        rewardMoney: 22_000_000,
        completed: false,
      },
      {
        id: 2,
        titleRu: 'Транзитный хаб',
        descriptionRu: 'Обслужите 120 транзитных пассажиров с пересадкой через ваши хабы.',
        targetType: 'transit_passengers',
        targetValue: 120,
        currentValue: 0,
        rewardMoney: 28_000_000,
        completed: false,
      },
      {
        id: 3,
        titleRu: 'Региональная экспансия',
        descriptionRu: 'Откройте воздушное пространство минимум 7 стран на карте 2013 года.',
        targetType: 'unlocked_countries',
        targetValue: 7,
        currentValue: this.getUnlockedCountriesCount(),
        rewardMoney: 35_000_000,
        completed: false,
      },
    ];

    // Seed starter routes so game is immediately alive
    const sip = this.findAirportByIata('SIP');
    const ist = this.findAirportByIata('IST');
    const kbp = this.findAirportByIata('KBP');
    const fra = this.findAirportByIata('FRA');

    if (sip && ist) {
      this.createRouteInternal(sip.id, ist.id, 'regional', true);
    }
    if (sip && kbp) {
      this.createRouteInternal(sip.id, kbp.id, 'turboprop', true);
    }
    if (scenario !== 'crimea_hub' && kbp && fra) {
      this.createRouteInternal(kbp.id, fra.id, 'regional', true);
    }

    this.isGraphDirty = true;
    this.rebuildRoutingIfNeeded();

    // Pre-seed reciprocal cohorts across starter routes so both outbound and return legs stay profitable
    if (sip && ist) {
      this.addWaitingCohort(this.airports[ist.id], sip.id, 38, 45);
      this.addWaitingCohort(this.airports[sip.id], ist.id, 26, 45);
    }
    if (sip && kbp) {
      this.addWaitingCohort(this.airports[kbp.id], sip.id, 28, 45);
      this.addWaitingCohort(this.airports[sip.id], kbp.id, 22, 45);
    }
    if (scenario !== 'crimea_hub' && kbp && fra) {
      this.addWaitingCohort(this.airports[fra.id], kbp.id, 42, 45);
      this.addWaitingCohort(this.airports[kbp.id], fra.id, 30, 45);
      if (ist) {
        this.addWaitingCohort(this.airports[ist.id], kbp.id, 14, 45);
      }
      if (sip) {
        this.addWaitingCohort(this.airports[fra.id], sip.id, 16, 45);
      }
    }

    // Seed gentle initial waiting demand so hubs start alive without overloading terminals
    this.generateDemandBatch(1.4);
    this.pushAlert('info', 'Операционный штаб развёрнут. Карта мира зафиксирована на июнь 2013 года.');
  }

  private megaprojectResetCheck(): void {
    // Helper placeholder kept minimal for reset ordering
  }

  public findAirportByIata(iata: string): AirportStatic | undefined {
    return this.geo.airports.find((a) => a.iata === iata);
  }

  public hasMegaProject(id: string): boolean {
    return this.megaProjects.some((m) => m.id === id && m.purchased);
  }

  public getUnlockedCountriesCount(): number {
    let count = 0;
    for (let i = 0; i < this.countries.length; i++) {
      if (this.countries[i].isUnlocked) count++;
    }
    return count;
  }

  public pushAlert(kind: WorldAlert['kind'], text: string, airportId?: number, countryId?: number): void {
    this.alerts.unshift({
      id: this.nextAlertId++,
      kind,
      text,
      airportId,
      countryId,
      timestampTick: Math.round(this.gameDay * 10),
    });
    if (this.alerts.length > 14) {
      this.alerts.length = 14;
    }
  }

  // ===================== PLAYER ACTIONS =====================

  public unlockCountry(countryId: number): { ok: boolean; error?: string } {
    const stat = this.geo.countries[countryId];
    const rt = this.countries[countryId];
    if (!stat || !rt) return { ok: false, error: 'Страна не найдена.' };
    if (rt.isUnlocked) return { ok: false, error: 'Страна уже открыта.' };
    if (this.money < stat.unlockCost) return { ok: false, error: 'Недостаточно средств.' };

    this.money -= stat.unlockCost;
    rt.isUnlocked = true;
    this.isGraphDirty = true;
    this.updateContractProgress();
    this.pushAlert('success', `Открыто воздушное пространство: ${stat.nameRu}.`, undefined, countryId);
    return { ok: true };
  }

  public setGameSpeed(nextSpeed: number): void {
    if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) {
      this.speed = 0;
      return;
    }
    this.speed = Math.min(10, Math.max(1, Math.round(nextSpeed)));
  }

  public setAdminMoney(amount: number): void {
    if (!Number.isFinite(amount)) return;
    this.money = Math.round(amount);
    this.pushAlert('info', 'Администратор изменил баланс корпорации.');
  }

  public setAdminDailyProfit(targetDailyProfit: number): void {
    if (!Number.isFinite(targetDailyProfit)) return;
    const organicNet = this.economy.dailyNetProfit - this.adminDailyProfitBonus;
    this.adminDailyProfitBonus = Math.round(targetDailyProfit - organicNet);
    this.economy.dailyNetProfit = Math.round(organicNet + this.adminDailyProfitBonus);
    this.pushAlert('info', 'Администратор скорректировал дневную прибыль.');
  }

  public resetAdminDailyProfit(): void {
    const organicNet = this.economy.dailyNetProfit - this.adminDailyProfitBonus;
    this.adminDailyProfitBonus = 0;
    this.economy.dailyNetProfit = Math.round(organicNet);
  }

  public adminUnlockCountry(countryId: number): { ok: boolean; error?: string } {
    const stat = this.geo.countries[countryId];
    const rt = this.countries[countryId];
    if (!stat || !rt) return { ok: false, error: 'Страна не найдена.' };
    if (rt.isUnlocked) return { ok: false, error: 'Страна уже открыта.' };

    rt.isUnlocked = true;
    this.isGraphDirty = true;
    this.updateContractProgress();
    this.pushAlert('success', `Администратор открыл страну: ${stat.nameRu}.`, undefined, countryId);
    return { ok: true };
  }

  public createRoute(
    airportAId: number,
    airportBId: number,
    initialModel: AirplaneModelId = 'regional'
  ): { ok: boolean; error?: string; routeId?: number } {
    if (airportAId === airportBId) return { ok: false, error: 'Выберите два разных аэропорта.' };

    const aStat = this.geo.airports[airportAId];
    const bStat = this.geo.airports[airportBId];
    if (!aStat || !bStat) return { ok: false, error: 'Аэропорт не найден.' };

    if (!this.countries[aStat.countryId].isUnlocked || !this.countries[bStat.countryId].isUnlocked) {
      return { ok: false, error: 'Обе страны маршрута должны быть открыты.' };
    }

    const existing = this.routes.find(
      (r) =>
        (r.airportA === airportAId && r.airportB === airportBId) ||
        (r.airportA === airportBId && r.airportB === airportAId)
    );
    if (existing) {
      return { ok: false, error: 'Этот маршрут уже существует.' };
    }

    const spec = AIRPLANE_MODELS[initialModel];
    if (spec.unlockTechId && !this.hasMegaProject(spec.unlockTechId)) {
      return { ok: false, error: 'Требуется исследование сверхзвуковых лайнеров.' };
    }

    const distKm = haversineKm(aStat.lat, aStat.lon, bStat.lat, bStat.lon);
    if (distKm > spec.maxRangeKm) {
      return {
        ok: false,
        error: `Дистанция (${Math.round(distKm)} км) превышает дальность ${spec.shortName} (${spec.maxRangeKm} км). Выберите B777 или SST-20.`,
      };
    }

    const totalCost = computeRouteSetupCost(distKm) + spec.purchaseCost;
    if (this.money < totalCost) {
      return { ok: false, error: 'Недостаточно средств для прокладки линии и покупки борта.' };
    }

    this.money -= totalCost;
    const route = this.createRouteInternal(airportAId, airportBId, initialModel, false);
    this.isGraphDirty = true;
    this.rebuildRoutingIfNeeded();
    this.updateContractProgress();
    this.pushAlert(
      'info',
      `Открыт рейс ${aStat.iata} — ${bStat.iata} (${Math.round(distKm)} км).`,
      airportAId
    );
    return { ok: true, routeId: route.id };
  }

  private createRouteInternal(
    airportAId: number,
    airportBId: number,
    modelId: AirplaneModelId,
    freeStarter: boolean
  ): RouteEntity {
    const aStat = this.geo.airports[airportAId];
    const bStat = this.geo.airports[airportBId];
    const distKm = haversineKm(aStat.lat, aStat.lon, bStat.lat, bStat.lon);
    const route: RouteEntity = {
      id: this.nextRouteId++,
      airportA: airportAId,
      airportB: airportBId,
      distanceKm: distKm,
      isActive: true,
      blockedByEvent: false,
      totalPassengersMoved: 0,
      totalProfit: 0,
    };
    this.routes.push(route);

    // Boost connectivity index of both countries
    this.countries[aStat.countryId].connectivityIndex = Math.min(
      3.0,
      this.countries[aStat.countryId].connectivityIndex + 0.08
    );
    this.countries[bStat.countryId].connectivityIndex = Math.min(
      3.0,
      this.countries[bStat.countryId].connectivityIndex + 0.08
    );

    const plane = this.spawnPlaneOnRoute(route.id, modelId, freeStarter ? 0.25 : 0);
    if (freeStarter) {
      const spec = AIRPLANE_MODELS[modelId];
      const seats = Math.round(spec.baseCapacity * 0.65);
      const fare = computeTicketFare(distKm, this.geo.countries[bStat.countryId].baseGdpIndex, 1.0, false);
      plane.onboard.push({ destinationId: airportBId, count: seats, avgTicketValue: fare });
      plane.onboardCount = seats;
    }
    return route;
  }

  private spawnPlaneOnRoute(routeId: number, modelId: AirplaneModelId, initialProgress = 0): AirplaneEntity {
    const plane: AirplaneEntity = {
      id: this.nextPlaneId++,
      modelId,
      routeId,
      progress: initialProgress,
      direction: 0,
      status: initialProgress > 0 ? 'en_route' : 'boarding',
      stateTimer: initialProgress > 0 ? 0 : 0.25,
      speedLevel: 1,
      capacityLevel: 1,
      wear: 0,
      onboard: [],
      onboardCount: 0,
    };
    this.airplanes.push(plane);
    return plane;
  }

  public addPlaneToRoute(routeId: number, modelId: AirplaneModelId): { ok: boolean; error?: string } {
    const route = this.routes.find((r) => r.id === routeId);
    if (!route) return { ok: false, error: 'Маршрут не найден.' };

    const spec = AIRPLANE_MODELS[modelId];
    if (spec.unlockTechId && !this.hasMegaProject(spec.unlockTechId)) {
      return { ok: false, error: 'Требуется открыть проект сверхзвуковых лайнеров.' };
    }
    if (route.distanceKm > spec.maxRangeKm) {
      return {
        ok: false,
        error: `Дальность ${spec.shortName} (${spec.maxRangeKm} км) меньше длины маршрута (${Math.round(route.distanceKm)} км).`,
      };
    }
    if (this.money < spec.purchaseCost) {
      return { ok: false, error: 'Недостаточно средств на покупку самолёта.' };
    }

    this.money -= spec.purchaseCost;
    this.spawnPlaneOnRoute(routeId, modelId, 0);
    this.isGraphDirty = true;
    return { ok: true };
  }

  public deleteRoute(routeId: number): { ok: boolean } {
    const idx = this.routes.findIndex((r) => r.id === routeId);
    if (idx === -1) return { ok: false };

    const route = this.routes[idx];
    // Refund 40% of planes on this route and unload passengers back to origin airport
    for (let i = this.airplanes.length - 1; i >= 0; i--) {
      const p = this.airplanes[i];
      if (p.routeId !== routeId) continue;
      const spec = AIRPLANE_MODELS[p.modelId];
      this.money += Math.round(spec.purchaseCost * 0.45);
      const dropAirportId = p.direction === 0 ? route.airportA : route.airportB;
      const dropAirport = this.airports[dropAirportId];
      for (const ob of p.onboard) {
        if (ob.destinationId !== dropAirportId) {
          this.addWaitingCohort(dropAirport, ob.destinationId, ob.count, 30);
        }
      }
      this.airplanes.splice(i, 1);
    }

    this.routes.splice(idx, 1);
    this.isGraphDirty = true;
    this.rebuildRoutingIfNeeded();
    return { ok: true };
  }

  public upgradeAirport(airportId: number): { ok: boolean; error?: string } {
    const ap = this.airports[airportId];
    const stat = this.geo.airports[airportId];
    if (!ap || !stat) return { ok: false, error: 'Аэропорт не найден.' };
    if (!this.countries[stat.countryId].isUnlocked) return { ok: false, error: 'Страна не открыта.' };
    if (ap.level >= 8) return { ok: false, error: 'Достигнут максимальный уровень хаба.' };

    const cost = computeAirportUpgradeCost(ap.level);
    if (this.money < cost) return { ok: false, error: 'Недостаточно средств.' };

    this.money -= cost;
    ap.level += 1;
    ap.maxCapacity = computeAirportMaxCapacity(ap.level, this.hasMegaProject('automated_atc'));
    if (ap.totalWaiting <= ap.maxCapacity) {
      ap.overflowTimer = ap.maxOverflowLimit;
    }
    this.isGraphDirty = true;
    return { ok: true };
  }

  public upgradeAirplane(planeId: number, kind: 'speed' | 'capacity'): { ok: boolean; error?: string } {
    const plane = this.airplanes.find((p) => p.id === planeId);
    if (!plane) return { ok: false, error: 'Самолёт не найден.' };
    const spec = AIRPLANE_MODELS[plane.modelId];
    const currLevel = kind === 'speed' ? plane.speedLevel : plane.capacityLevel;
    if (currLevel >= 5) return { ok: false, error: 'Максимальный уровень модуля.' };

    const cost = computePlaneUpgradeCost(currLevel, spec.purchaseCost);
    if (this.money < cost) return { ok: false, error: 'Недостаточно средств.' };

    this.money -= cost;
    if (kind === 'speed') plane.speedLevel += 1;
    else plane.capacityLevel += 1;
    this.isGraphDirty = true;
    return { ok: true };
  }

  public maintainAirplane(planeId: number): { ok: boolean; error?: string } {
    const plane = this.airplanes.find((p) => p.id === planeId);
    if (!plane) return { ok: false, error: 'Самолёт не найден.' };
    const spec = AIRPLANE_MODELS[plane.modelId];
    const cost = Math.round(spec.purchaseCost * 0.08 * (plane.wear / 100));
    if (this.money < cost) return { ok: false, error: 'Недостаточно средств на ТО.' };
    this.money -= cost;
    plane.wear = 0;
    return { ok: true };
  }

  public purchaseMegaProject(projectId: string): { ok: boolean; error?: string } {
    const project = this.megaProjects.find((m) => m.id === projectId);
    if (!project) return { ok: false, error: 'Проект не найден.' };
    if (project.purchased) return { ok: false, error: 'Проект уже реализован.' };
    if (this.money < project.cost) return { ok: false, error: 'Недостаточно средств.' };

    this.money -= project.cost;
    project.purchased = true;

    if (projectId === 'automated_atc') {
      for (const ap of this.airports) {
        ap.maxCapacity = computeAirportMaxCapacity(ap.level, true);
      }
    }
    this.pushAlert('success', `Завершён мега-проект: ${project.nameRu}`);
    return { ok: true };
  }

  // ===================== MAIN SIMULATION STEP =====================

  public step(rawDtSec: number): void {
    const dt = Math.min(Math.max(rawDtSec, 0), 0.05);

    if (this.screen === 'title') {
      for (const f of this.ambientFlights) {
        f.progress = (f.progress + dt * f.speed) % 1;
      }
      return;
    }

    if (this.screen !== 'playing' || this.speed === 0) return;

    // 1x speed = 1 game day per 8.5 real seconds (2x = 4.25s, 4x = 2.125s, up to 10x)
    const simDaysDt = (dt * this.speed) / 8.5;
    this.gameDay += simDaysDt;

    if (this.adminDailyProfitBonus !== 0) {
      this.money += this.adminDailyProfitBonus * simDaysDt;
    }

    this.updateEvents(simDaysDt);
    this.rebuildRoutingIfNeeded();

    // Generate passenger cohorts smoothly
    this.demandAccumulator += simDaysDt;
    if (this.demandAccumulator >= 0.45) {
      this.generateDemandBatch(this.demandAccumulator);
      this.demandAccumulator = 0;
    }

    // Periodically refresh congestion penalties so traffic dynamically routes around packed hubs
    this.congestionRefreshTimer += simDaysDt;
    if (this.congestionRefreshTimer >= 2.5) {
      this.congestionRefreshTimer = 0;
      this.updateCongestionPenalties();
    }

    this.updateAirplanes(simDaysDt);
    this.updateAirportOverflows(dt * Math.min(this.speed, 2) * 0.65);

    // Update smoothed rolling daily financial metrics (1.0-day window + EMA blend to avoid jagged dips)
    this.dailyStatsWindow.days += simDaysDt;
    if (this.dailyStatsWindow.days >= 1.0) {
      const inv = 1 / this.dailyStatsWindow.days;
      const sampleRev = this.dailyStatsWindow.rev * inv;
      const sampleFuel = this.dailyStatsWindow.fuel * inv;
      const sampleLanding = this.dailyStatsWindow.landing * inv;
      const sampleMaint = this.dailyStatsWindow.maint * inv;
      const sampleTax = this.dailyStatsWindow.tax * inv;

      const hasPrev = this.economy.dailyRevenue > 0 || this.economy.dailyFuelOpex > 0;
      const alpha = hasPrev ? 0.45 : 1.0;

      this.economy.dailyRevenue = Math.round(this.economy.dailyRevenue * (1 - alpha) + sampleRev * alpha);
      this.economy.dailyFuelOpex = Math.round(this.economy.dailyFuelOpex * (1 - alpha) + sampleFuel * alpha);
      this.economy.dailyLandingFees = Math.round(
        this.economy.dailyLandingFees * (1 - alpha) + sampleLanding * alpha
      );
      this.economy.dailyMaintenance = Math.round(
        this.economy.dailyMaintenance * (1 - alpha) + sampleMaint * alpha
      );
      this.economy.dailyTax = Math.round(this.economy.dailyTax * (1 - alpha) + sampleTax * alpha);
      const organicNet =
        this.economy.dailyRevenue -
        this.economy.dailyFuelOpex -
        this.economy.dailyLandingFees -
        this.economy.dailyMaintenance -
        this.economy.dailyTax;
      this.economy.dailyNetProfit = organicNet + this.adminDailyProfitBonus;
      this.economy.effectiveTaxRate = computeProgressiveTaxRate(
        this.getUnlockedCountriesCount(),
        this.countries.length
      );
      this.dailyStatsWindow = { days: 0, rev: 0, fuel: 0, landing: 0, maint: 0, tax: 0 };
    }
  }

  private rebuildRoutingIfNeeded(): void {
    if (!this.isGraphDirty) return;
    this.isGraphDirty = false;
    this.graphVersion += 1;

    const n = this.airports.length;
    const adjacency: GraphEdge[][] = Array.from({ length: n }, () => []);
    const congestionPenalties = new Float32Array(n);
    const closedFlags = new Uint8Array(n);

    for (let i = 0; i < n; i++) {
      congestionPenalties[i] = this.airports[i].congestionPenalty;
      closedFlags[i] = this.airports[i].isClosed ? 1 : 0;
    }

    // Aggregate effective route speed from assigned planes
    const routeSpeedMap = new Map<number, number>();
    for (const p of this.airplanes) {
      const spec = AIRPLANE_MODELS[p.modelId];
      const spd = computePlaneSpeed(spec, p.speedLevel);
      const prev = routeSpeedMap.get(p.routeId) ?? 0;
      if (spd > prev) routeSpeedMap.set(p.routeId, spd);
    }

    for (const route of this.routes) {
      if (!route.isActive) continue;
      const maxSpeed = routeSpeedMap.get(route.id) ?? 1800;
      const hasPlanes = routeSpeedMap.has(route.id);
      if (!hasPlanes) continue;

      // Weight = travel time in normalized units; blocked routes get massive penalty (bypass)
      const baseCost = (route.distanceKm / maxSpeed) * 40 + (route.blockedByEvent ? 600 : 0);
      adjacency[route.airportA].push({ to: route.airportB, weight: baseCost, active: true });
      adjacency[route.airportB].push({ to: route.airportA, weight: baseCost, active: true });
    }

    this.nextHopMatrix = buildNextHopMatrix({
      airportCount: n,
      adjacency,
      congestionPenalties,
      closedFlags,
      transferPenalty: 14,
    });

    for (let i = 0; i < n; i++) {
      const ap = this.airports[i];
      if (ap.waitingCohorts.length > 0) {
        assignCohortNextHops(i, ap.waitingCohorts, this.nextHopMatrix, n, this.graphVersion);
      }
    }
  }

  private updateCongestionPenalties(): void {
    let changed = false;
    for (const ap of this.airports) {
      const ratio = ap.maxCapacity > 0 ? ap.totalWaiting / ap.maxCapacity : 0;
      const nextPenalty = ratio > 0.65 ? Math.round((ratio - 0.65) * 90) : 0;
      if (Math.abs(nextPenalty - ap.congestionPenalty) >= 5) {
        ap.congestionPenalty = nextPenalty;
        changed = true;
      }
    }
    if (changed) {
      this.isGraphDirty = true;
    }
  }

  private generateDemandBatch(daysDelta: number): void {
    const unlockedAirports: AirportStatic[] = [];
    for (const aStat of this.geo.airports) {
      if (this.countries[aStat.countryId].isUnlocked && !this.airports[aStat.id].isClosed) {
        unlockedAirports.push(aStat);
      }
    }
    if (unlockedAirports.length < 2) return;

    // 1. Steady demand along active corridors so functioning routes keep realistic two-way loads
    if (this.routes.length > 0) {
      const routeSamples = Math.min(8, this.routes.length);
      for (let rIdx = 0; rIdx < routeSamples; rIdx++) {
        const route =
          this.routes.length <= 8
            ? this.routes[rIdx]
            : this.routes[Math.floor(this.nextRandom() * this.routes.length)];
        if (!route.isActive) continue;
        const apA = this.airports[route.airportA];
        const apB = this.airports[route.airportB];
        if (apA.isClosed || apB.isClosed) continue;

        const statA = this.geo.airports[route.airportA];
        const statB = this.geo.airports[route.airportB];
        const cA = this.geo.countries[statA.countryId];
        const cB = this.geo.countries[statB.countryId];
        const rtA = this.countries[statA.countryId];
        const rtB = this.countries[statB.countryId];

        const baseGravity = Math.sqrt(
          (statA.populationMillions * 0.55 + cA.baseGdpIndex) *
            (statB.populationMillions * 0.55 + cB.baseGdpIndex)
        );
        const eventMod = rtA.demandMultiplier * rtB.demandMultiplier;
        const paxCount = Math.max(4, Math.min(18, Math.round(baseGravity * eventMod * daysDelta * 4.8)));

        if (apA.totalWaiting < apA.maxCapacity * 0.92) {
          this.addWaitingCohort(apA, statB.id, paxCount, 45);
        }
        if (apB.totalWaiting < apB.maxCapacity * 0.92) {
          this.addWaitingCohort(apB, statA.id, paxCount, 45);
        }
      }
    }

    // 2. Exploratory & transit cross-country demand across unlocked cities (bounded O(1))
    const spawnCount = Math.min(14, Math.max(4, Math.floor(unlockedAirports.length * 0.4)));

    for (let s = 0; s < spawnCount; s++) {
      const originStat = unlockedAirports[Math.floor(this.nextRandom() * unlockedAirports.length)];
      const destStat = unlockedAirports[Math.floor(this.nextRandom() * unlockedAirports.length)];
      if (originStat.id === destStat.id) continue;

      const originCountry = this.geo.countries[originStat.countryId];
      const destCountry = this.geo.countries[destStat.countryId];
      const originRt = this.countries[originStat.countryId];
      const destRt = this.countries[destStat.countryId];

      const baseGravity = Math.sqrt(
        (originStat.populationMillions * 0.55 + originCountry.baseGdpIndex) *
          (destStat.populationMillions * 0.45 + destCountry.baseGdpIndex)
      );

      const hasActiveRoute = this.routes.some(
        (r) => r.airportA === originStat.id || r.airportB === originStat.id
      );
      const destHasRoute = this.routes.some(
        (r) => r.airportA === destStat.id || r.airportB === destStat.id
      );
      const routeAffinity = hasActiveRoute && destHasRoute ? 1.35 : hasActiveRoute ? 0.9 : 0.25;
      const eventMod = originRt.demandMultiplier * destRt.demandMultiplier;
      const connectivityMod = 0.75 + (originRt.connectivityIndex + destRt.connectivityIndex) * 0.2;

      const rawPassengers = baseGravity * eventMod * connectivityMod * routeAffinity * daysDelta * 0.95;
      const count = Math.max(1, Math.min(14, Math.round(rawPassengers)));

      const originAp = this.airports[originStat.id];
      if (!hasActiveRoute && originAp.totalWaiting >= originAp.maxCapacity * 0.55) {
        continue;
      }
      this.addWaitingCohort(originAp, destStat.id, count, 45);
    }
  }

  private addWaitingCohort(
    airport: AirportRuntime,
    destinationId: number,
    count: number,
    patience: number
  ): void {
    if (count <= 0) return;

    // Cap single airport queue slightly above maxCapacity*2.5 to keep edge cases bounded
    const nextHop = this.nextHopMatrix[airport.id * this.airports.length + destinationId];

    for (let i = 0; i < airport.waitingCohorts.length; i++) {
      const c = airport.waitingCohorts[i];
      if (c.destinationId === destinationId) {
        c.count += count;
        c.minPatience = Math.min(c.minPatience, patience);
        c.nextHopId = nextHop;
        c.cachedGraphVersion = this.graphVersion;
        airport.totalWaiting += count;
        return;
      }
    }

    airport.waitingCohorts.push({
      destinationId,
      nextHopId: nextHop,
      count,
      minPatience: patience,
      cachedGraphVersion: this.graphVersion,
    });
    airport.totalWaiting += count;
  }

  private updateAirplanes(simDaysDt: number): void {
    const hasFuelTerm = this.hasMegaProject('fuel_terminals');
    const hasAutoAtc = this.hasMegaProject('automated_atc');
    const hasOpenSkies = this.hasMegaProject('open_skies_treaty');
    const hasSupersonic = this.hasMegaProject('supersonic_rd');

    const routeMap = new Map<number, RouteEntity>();
    for (const r of this.routes) routeMap.set(r.id, r);

    for (const plane of this.airplanes) {
      const route = routeMap.get(plane.routeId);
      if (!route || !route.isActive) continue;

      const spec = AIRPLANE_MODELS[plane.modelId];

      if (plane.status === 'turnaround') {
        plane.stateTimer -= simDaysDt;
        if (plane.stateTimer <= 0) {
          plane.direction = plane.direction === 0 ? 1 : 0;
          plane.status = 'boarding';
          plane.stateTimer = hasAutoAtc ? 0.08 : 0.13;
          plane.progress = 0;
        }
        continue;
      }

      if (plane.status === 'boarding') {
        const currentAirportId = plane.direction === 0 ? route.airportA : route.airportB;
        const targetAirportId = plane.direction === 0 ? route.airportB : route.airportA;

        this.boardPassengers(plane, currentAirportId, targetAirportId, route.distanceKm, hasSupersonic);

        plane.stateTimer -= simDaysDt;
        if (plane.stateTimer <= 0) {
          plane.status = 'en_route';
          plane.progress = 0;
        }
        continue;
      }

      // en_route
      const speedKmPerDay = computePlaneSpeed(spec, plane.speedLevel) * (route.blockedByEvent ? 0.55 : 1.0);
      const progressStep = (speedKmPerDay * simDaysDt) / Math.max(80, route.distanceKm);
      plane.progress += progressStep;

      if (plane.progress >= 1.0) {
        plane.progress = 1.0;
        const arrivedId = plane.direction === 0 ? route.airportB : route.airportA;
        const originId = plane.direction === 0 ? route.airportA : route.airportB;
        const arrivedStat = this.geo.airports[arrivedId];
        const originStat = this.geo.airports[originId];
        const destCountry = this.geo.countries[arrivedStat.countryId];
        const originCountry = this.geo.countries[originStat.countryId];

        // Unload passengers
        let flightRevenue = 0;
        let passengersDelivered = 0;
        for (const ob of plane.onboard) {
          if (ob.destinationId === arrivedId) {
            flightRevenue += ob.count * ob.avgTicketValue;
            passengersDelivered += ob.count;
            this.totalPassengersServed += ob.count;
            this.airports[arrivedId].totalServed += ob.count;
            if (originCountry.isCrimea || destCountry.isCrimea) {
              this.crimeaPassengersServed += ob.count;
            }
          } else {
            // Transit transfer at arrived hub!
            const arrivedAp = this.airports[arrivedId];
            this.addWaitingCohort(arrivedAp, ob.destinationId, ob.count, 40);
            this.totalTransitServed += ob.count;
            if (destCountry.isCrimea) {
              this.crimeaPassengersServed += ob.count;
            }
          }
        }
        plane.onboard = [];
        plane.onboardCount = 0;

        // Compute flight OPEX
        const opex = computeFlightOpex({
          distanceKm: route.distanceKm,
          spec,
          oilPriceMultiplier: this.economy.oilPriceMultiplier * (route.blockedByEvent ? 1.45 : 1.0),
          hasFuelTerminals: hasFuelTerm,
          destLandingFee: destCountry.landingFee,
          hasOpenSkies,
          wear: plane.wear,
        });

        const totalOpex = opex.fuelCost + opex.landingFee + opex.maintenanceCost;
        const grossProfit = flightRevenue - totalOpex;
        const taxRate = computeProgressiveTaxRate(
          this.getUnlockedCountriesCount(),
          this.countries.length
        );
        const tax = grossProfit > 0 ? Math.round(grossProfit * taxRate) : 0;
        const net = flightRevenue - totalOpex - tax;

        this.money += net;
        route.totalPassengersMoved += passengersDelivered;
        route.totalProfit += net;
        this.airports[arrivedId].revenueGenerated += flightRevenue;

        this.dailyStatsWindow.rev += flightRevenue;
        this.dailyStatsWindow.fuel += opex.fuelCost;
        this.dailyStatsWindow.landing += opex.landingFee;
        this.dailyStatsWindow.maint += opex.maintenanceCost;
        this.dailyStatsWindow.tax += tax;

        plane.wear = Math.min(100, plane.wear + 0.35);
        plane.status = 'turnaround';
        plane.stateTimer = hasAutoAtc ? 0.11 : 0.19;

        if (this.pendingArrivalVfx.length < 24) {
          this.pendingArrivalVfx.push({
            worldX: arrivedStat.worldX,
            worldY: arrivedStat.worldY,
            revenue: flightRevenue,
            isSupersonic: plane.modelId === 'supersonic',
          });
        }

        this.updateContractProgress();
      }
    }
  }

  private boardPassengers(
    plane: AirplaneEntity,
    currentAirportId: number,
    targetAirportId: number,
    routeDistanceKm: number,
    hasSupersonic: boolean
  ): void {
    const ap = this.airports[currentAirportId];
    if (ap.isClosed || ap.waitingCohorts.length === 0) return;

    const spec = AIRPLANE_MODELS[plane.modelId];
    const maxSeats = computePlaneCapacity(spec, plane.capacityLevel);
    let freeSeats = maxSeats - plane.onboardCount;
    if (freeSeats <= 0) return;

    const isSupersonic = plane.modelId === 'supersonic' && hasSupersonic;

    for (let i = ap.waitingCohorts.length - 1; i >= 0 && freeSeats > 0; i--) {
      const cohort = ap.waitingCohorts[i];
      if (cohort.cachedGraphVersion !== this.graphVersion) {
        assignCohortNextHops(currentAirportId, ap.waitingCohorts, this.nextHopMatrix, this.airports.length, this.graphVersion);
      }

      if (cohort.nextHopId !== targetAirportId) continue;

      const take = Math.min(freeSeats, cohort.count);
      const destStat = this.geo.airports[cohort.destinationId];
      const destCountry = this.geo.countries[destStat.countryId];
      const destRt = this.countries[destStat.countryId];

      const fare = computeTicketFare(
        routeDistanceKm,
        destCountry.baseGdpIndex,
        this.companyRating,
        isSupersonic,
        destRt.demandMultiplier > 1.2 ? 1.35 : 1.0
      );

      // Merge into onboard cohort
      const existingOb = plane.onboard.find((o) => o.destinationId === cohort.destinationId);
      if (existingOb) {
        existingOb.count += take;
      } else {
        plane.onboard.push({
          destinationId: cohort.destinationId,
          count: take,
          avgTicketValue: fare,
        });
      }

      plane.onboardCount += take;
      freeSeats -= take;
      cohort.count -= take;
      ap.totalWaiting = Math.max(0, ap.totalWaiting - take);

      if (cohort.count <= 0) {
        ap.waitingCohorts.splice(i, 1);
      }
    }
  }

  private updateAirportOverflows(realDt: number): void {
    for (const ap of this.airports) {
      const stat = this.geo.airports[ap.id];
      if (!this.countries[stat.countryId].isUnlocked) continue;

      if (ap.totalWaiting > ap.maxCapacity) {
        ap.overflowTimer = Math.max(0, ap.overflowTimer - realDt);
        this.companyRating = Math.max(0.5, this.companyRating - realDt * 0.004);
        if (ap.overflowTimer <= 0 && this.scenario !== 'sandbox') {
          this.screen = 'gameover';
          this.gameOverReason = `Терминал аэропорта ${stat.nameRu} (${stat.iata}) не выдержал перегрузки (${ap.totalWaiting}/${ap.maxCapacity} пасс.).`;
          return;
        }
      } else {
        ap.overflowTimer = Math.min(ap.maxOverflowLimit, ap.overflowTimer + realDt * 1.8);
        this.companyRating = Math.min(1.5, this.companyRating + realDt * 0.0005);
      }
    }
  }

  // ===================== RANDOM EVENTS =====================

  private updateEvents(simDaysDt: number): void {
    let topologyChanged = false;

    for (let i = this.activeEvents.length - 1; i >= 0; i--) {
      const ev = this.activeEvents[i];
      ev.remainingDays -= simDaysDt;
      if (ev.remainingDays <= 0) {
        this.activeEvents.splice(i, 1);
        topologyChanged = true;
      }
    }

    if (topologyChanged) {
      this.recomputeEventModifiers();
    }

    this.eventSpawnTimer -= simDaysDt;
    if (this.eventSpawnTimer <= 0) {
      this.eventSpawnTimer = 16 + this.nextRandom() * 14;
      if (this.activeEvents.length < 2) {
        this.triggerRandomEvent();
      }
    }
  }

  public triggerRandomEvent(): void {
    const roll = this.nextRandom();
    if (roll < 0.28) {
      // Volcano Ash Cloud over North Atlantic / Northern Europe
      const lat = 58 + this.nextRandom() * 6;
      const lon = -16 + this.nextRandom() * 14;
      const [wx, wy] = projectGeo(lon, lat);
      const radiusWorld = 115;
      this.activeEvents.push({
        uid: this.nextEventUid++,
        type: 'volcano_ash',
        titleRu: 'Извержение вулкана в Северной Атлантике',
        descriptionRu: 'Облако пепла замедляет рейсы и повышает расход топлива в зоне поражения. Используйте южные коридоры.',
        remainingDays: 14,
        totalDays: 14,
        noFlyZone: { worldX: wx, worldY: wy, radiusWorld, lat, lon, radiusKm: 1300 },
      });
      this.pushAlert('warning', 'Облако вулканического пепла накрыло Северную Атлантику!');
    } else if (roll < 0.56) {
      // Crimea Summer Resort Boom
      const crm = this.geo.countryByIsoNum.get('CRM');
      if (crm) {
        this.activeEvents.push({
          uid: this.nextEventUid++,
          type: 'crimea_resort_boom',
          titleRu: 'Курортный бум в Крыму',
          descriptionRu: 'Пиковый туристический сезон! Спрос на рейсы в Крым +220%, повышенные тарифы.',
          remainingDays: 16,
          totalDays: 16,
          targetCountryId: crm.numericId,
          demandMultiplier: 2.2,
        });
        this.pushAlert('success', 'Курортный бум в Крыму: +220% спроса на билеты!', undefined, crm.numericId);
      }
    } else if (roll < 0.78) {
      // Oil Price Spike
      this.activeEvents.push({
        uid: this.nextEventUid++,
        type: 'oil_spike',
        titleRu: 'Скачок цен на авиатопливо',
        descriptionRu: 'Топливные расходы по всем маршрутам выросли на 45% на ближайшие 12 дней.',
        remainingDays: 12,
        totalDays: 12,
        fuelMultiplier: 1.45,
      });
      this.pushAlert('warning', 'Цены на авиакеросин выросли на 45%.');
    } else {
      // ATC Strike in a busy unlocked airport (excluding sole hub if player has <= 2 routes)
      const candidates = this.airports.filter(
        (a) =>
          this.countries[this.geo.airports[a.id].countryId].isUnlocked &&
          this.routes.some((r) => r.airportA === a.id || r.airportB === a.id)
      );
      if (candidates.length > 2) {
        const target = candidates[Math.floor(this.nextRandom() * candidates.length)];
        const stat = this.geo.airports[target.id];
        this.activeEvents.push({
          uid: this.nextEventUid++,
          type: 'atc_strike',
          titleRu: `Забастовка диспетчеров: ${stat.nameRu}`,
          descriptionRu: `Аэропорт ${stat.iata} временно закрыт на 6 дней. Пассажиры ищут обходные транзитные маршруты.`,
          remainingDays: 6,
          totalDays: 6,
          targetAirportId: target.id,
        });
        this.pushAlert('danger', `Забастовка в ${stat.nameRu} (${stat.iata}): узел временно закрыт!`, target.id);
      }
    }

    this.recomputeEventModifiers();
  }

  private recomputeEventModifiers(): void {
    for (const c of this.countries) c.demandMultiplier = 1.0;
    for (const ap of this.airports) ap.isClosed = false;
    for (const r of this.routes) r.blockedByEvent = false;
    this.economy.oilPriceMultiplier = 1.0;

    for (const ev of this.activeEvents) {
      if (ev.targetCountryId !== undefined && ev.demandMultiplier) {
        this.countries[ev.targetCountryId].demandMultiplier *= ev.demandMultiplier;
      }
      if (ev.fuelMultiplier) {
        this.economy.oilPriceMultiplier *= ev.fuelMultiplier;
      }
      if (ev.targetAirportId !== undefined && ev.type === 'atc_strike') {
        this.airports[ev.targetAirportId].isClosed = true;
      }
      if (ev.noFlyZone) {
        const z = ev.noFlyZone;
        for (const r of this.routes) {
          const a = this.geo.airports[r.airportA];
          const b = this.geo.airports[r.airportB];
          if (segmentIntersectsCircle(a.worldX, a.worldY, b.worldX, b.worldY, z.worldX, z.worldY, z.radiusWorld)) {
            r.blockedByEvent = true;
          }
        }
      }
    }

    this.isGraphDirty = true;
  }

  private updateContractProgress(): void {
    for (const c of this.contracts) {
      if (c.completed) continue;
      if (c.targetType === 'passengers_total') c.currentValue = this.totalPassengersServed;
      else if (c.targetType === 'crimea_passengers') c.currentValue = this.crimeaPassengersServed;
      else if (c.targetType === 'transit_passengers') c.currentValue = this.totalTransitServed;
      else if (c.targetType === 'unlocked_countries') c.currentValue = this.getUnlockedCountriesCount();
      else if (c.targetType === 'active_routes') c.currentValue = this.routes.length;

      if (c.currentValue >= c.targetValue) {
        c.completed = true;
        this.money += c.rewardMoney;
        this.pushAlert('success', `Контракт выполнен: «${c.titleRu}» (+$${(c.rewardMoney / 1e6).toFixed(1)}M)!`);
      }
    }
  }

  public getRoutePathPreview(fromAirportId: number, toAirportId: number): number[] {
    return traceRoutePath(this.nextHopMatrix, this.airports.length, fromAirportId, toAirportId);
  }

  // ===================== BINARY SAVE / LOAD =====================

  public exportBinarySave(): Uint8Array {
    const data: SerializableGameData = {
      scenario: this.scenario,
      money: this.money,
      gameDay: this.gameDay,
      companyRating: this.companyRating,
      totalPassengersServed: this.totalPassengersServed,
      totalTransitServed: this.totalTransitServed,
      crimeaPassengersServed: this.crimeaPassengersServed,
      rngState: this.rngState,
      countries: this.countries,
      airports: this.airports,
      routes: this.routes,
      airplanes: this.airplanes,
      activeEvents: this.activeEvents,
      contracts: this.contracts,
      megaProjects: this.megaProjects,
    };
    return serializeWorldToBinary(data);
  }

  public importBinarySave(buffer: Uint8Array): void {
    const data = deserializeWorldFromBinary(buffer);
    this.scenario = data.scenario;
    this.money = data.money;
    this.adminDailyProfitBonus = 0;
    this.gameDay = data.gameDay;
    this.companyRating = data.companyRating;
    this.totalPassengersServed = data.totalPassengersServed;
    this.totalTransitServed = data.totalTransitServed;
    this.crimeaPassengersServed = data.crimeaPassengersServed;
    this.rngState = data.rngState;

    // Map loaded countries/airports cleanly
    for (const c of data.countries) {
      if (this.countries[c.numericId]) {
        this.countries[c.numericId] = c;
      }
    }
    for (const a of data.airports) {
      if (this.airports[a.id]) {
        this.airports[a.id] = a;
      }
    }

    this.routes = data.routes;
    this.airplanes = data.airplanes;
    this.activeEvents = data.activeEvents;
    this.contracts = data.contracts;

    // Restore megaProjects purchased flags preserving UI descriptions
    for (const savedM of data.megaProjects) {
      const target = this.megaProjects.find((m) => m.id === savedM.id);
      if (target) target.purchased = savedM.purchased;
    }

    this.nextRouteId = this.routes.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    this.nextPlaneId = this.airplanes.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    this.nextEventUid = this.activeEvents.reduce((m, e) => Math.max(m, e.uid), 0) + 1;

    this.recomputeEventModifiers();
    this.isGraphDirty = true;
    this.rebuildRoutingIfNeeded();
    this.screen = 'playing';
    this.pushAlert('success', 'Бинарное сохранение .gat2013 успешно загружено.');
  }

  public getHudSnapshot(): HudSnapshot {
    let totalWaitingGlobal = 0;
    const overloadedAirportIds: number[] = [];

    for (const ap of this.airports) {
      totalWaitingGlobal += ap.totalWaiting;
      if (ap.totalWaiting > ap.maxCapacity) {
        overloadedAirportIds.push(ap.id);
      }
    }

    return {
      screen: this.screen,
      scenario: this.scenario,
      money: Math.round(this.money),
      gameDay: this.gameDay,
      dateLabel: formatJune2013Date(this.gameDay),
      speed: this.speed,
      adminDailyProfitBonus: this.adminDailyProfitBonus,
      companyRating: this.companyRating,
      totalPassengersServed: this.totalPassengersServed,
      totalTransitServed: this.totalTransitServed,
      totalWaitingGlobal,
      unlockedCountriesCount: this.getUnlockedCountriesCount(),
      totalCountriesCount: this.countries.length,
      activeRoutesCount: this.routes.length,
      airplanesCount: this.airplanes.length,
      economy: { ...this.economy },
      activeEvents: this.activeEvents.map((e) => ({ ...e })),
      contracts: this.contracts.map((c) => ({ ...c })),
      megaProjects: this.megaProjects.map((m) => ({ ...m })),
      alerts: this.alerts.slice(0, 6),
      overloadedAirportIds,
      gameOverReason: this.gameOverReason,
    };
  }
}
