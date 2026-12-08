import type { AirplaneModelId, AirplaneModelSpec, MegaProject } from './types';

export const AIRPLANE_MODELS: Record<AirplaneModelId, AirplaneModelSpec> = {
  turboprop: {
    id: 'turboprop',
    numericId: 0,
    name: 'Турбопроп ATR-72',
    shortName: 'ATR-72',
    baseSpeedKmPerDay: 2400,
    baseCapacity: 48,
    purchaseCost: 4_500_000,
    fuelCostPerKm: 1.4,
    maxRangeKm: 2800,
    minAirportLevel: 1,
  },
  regional: {
    id: 'regional',
    numericId: 1,
    name: 'Региональный E-190',
    shortName: 'E-190',
    baseSpeedKmPerDay: 3600,
    baseCapacity: 84,
    purchaseCost: 9_500_000,
    fuelCostPerKm: 2.3,
    maxRangeKm: 5200,
    minAirportLevel: 1,
  },
  narrowbody: {
    id: 'narrowbody',
    numericId: 2,
    name: 'Магистральный A320',
    shortName: 'A320',
    baseSpeedKmPerDay: 4500,
    baseCapacity: 145,
    purchaseCost: 18_000_000,
    fuelCostPerKm: 3.4,
    maxRangeKm: 7500,
    minAirportLevel: 2,
  },
  widebody: {
    id: 'widebody',
    numericId: 3,
    name: 'Дальнемагистральный B777',
    shortName: 'B777',
    baseSpeedKmPerDay: 5400,
    baseCapacity: 280,
    purchaseCost: 38_000_000,
    fuelCostPerKm: 5.8,
    maxRangeKm: 16500,
    minAirportLevel: 3,
  },
  supersonic: {
    id: 'supersonic',
    numericId: 4,
    name: 'Сверхзвуковой SST-20',
    shortName: 'SST-20',
    baseSpeedKmPerDay: 9600,
    baseCapacity: 120,
    purchaseCost: 75_000_000,
    fuelCostPerKm: 11.5,
    maxRangeKm: 14000,
    minAirportLevel: 4,
    unlockTechId: 'supersonic_rd',
  },
  commuter: {
    id: 'commuter',
    numericId: 5,
    name: 'Полярный DHC-6',
    shortName: 'DHC-6',
    baseSpeedKmPerDay: 1950,
    baseCapacity: 24,
    purchaseCost: 2_400_000,
    fuelCostPerKm: 0.85,
    maxRangeKm: 2100,
    minAirportLevel: 1,
  },
  ssj100: {
    id: 'ssj100',
    numericId: 6,
    name: 'Ближнемагистральный SSJ-100',
    shortName: 'SSJ-100',
    baseSpeedKmPerDay: 3900,
    baseCapacity: 98,
    purchaseCost: 11_500_000,
    fuelCostPerKm: 2.5,
    maxRangeKm: 4500,
    minAirportLevel: 1,
  },
  bizjet: {
    id: 'bizjet',
    numericId: 7,
    name: 'Дальний бизнес-джет G650',
    shortName: 'G650',
    baseSpeedKmPerDay: 6200,
    baseCapacity: 36,
    purchaseCost: 15_500_000,
    fuelCostPerKm: 2.2,
    maxRangeKm: 13500,
    minAirportLevel: 1,
  },
  midhaul: {
    id: 'midhaul',
    numericId: 8,
    name: 'Среднемагистральный B757',
    shortName: 'B757',
    baseSpeedKmPerDay: 4950,
    baseCapacity: 220,
    purchaseCost: 27_000_000,
    fuelCostPerKm: 4.4,
    maxRangeKm: 9800,
    minAirportLevel: 2,
  },
  ulr: {
    id: 'ulr',
    numericId: 9,
    name: 'Сверхдальний A350-ULR',
    shortName: 'A350-ULR',
    baseSpeedKmPerDay: 5800,
    baseCapacity: 325,
    purchaseCost: 49_000_000,
    fuelCostPerKm: 5.5,
    maxRangeKm: 19500,
    minAirportLevel: 3,
  },
  superjumbo: {
    id: 'superjumbo',
    numericId: 10,
    name: 'Двухпалубный A380-800',
    shortName: 'A380',
    baseSpeedKmPerDay: 5350,
    baseCapacity: 480,
    purchaseCost: 62_000_000,
    fuelCostPerKm: 8.9,
    maxRangeKm: 16800,
    minAirportLevel: 4,
  },
};

// Binary-save stable order (existing indices 0..4 MUST remain first for .gat2013 & cloud save compatibility)
export const AIRPLANE_MODEL_ORDER: AirplaneModelId[] = [
  'turboprop',
  'regional',
  'narrowbody',
  'widebody',
  'supersonic',
  'commuter',
  'ssj100',
  'bizjet',
  'midhaul',
  'ulr',
  'superjumbo',
];

// Balanced progression order for the fleet purchase selector UI
export const AIRPLANE_UI_ORDER: AirplaneModelId[] = [
  'commuter',
  'turboprop',
  'regional',
  'ssj100',
  'bizjet',
  'narrowbody',
  'midhaul',
  'widebody',
  'ulr',
  'superjumbo',
  'supersonic',
];

export const INITIAL_MEGA_PROJECTS: MegaProject[] = [
  {
    id: 'fuel_terminals',
    nameRu: 'Собственные топливные терминалы',
    descriptionRu: 'Снижает операционные расходы на авиатопливо по всей сети на 22%.',
    cost: 65_000_000,
    purchased: false,
    effectLabelRu: '-22% расход топлива',
  },
  {
    id: 'automated_atc',
    nameRu: 'Цифровая диспетчеризация хабов',
    descriptionRu: 'Ускоряет оборот самолётов в аэропортах на 40% и увеличивает базовую вместимость на +25%.',
    cost: 95_000_000,
    purchased: false,
    effectLabelRu: '+25% вместимость хабов',
  },
  {
    id: 'open_skies_treaty',
    nameRu: 'Пакт «Открытое небо 2013»',
    descriptionRu: 'Снижает аэропортовые сборы за посадку в иностранных узлах на 30% и ускоряет рост ВВП.',
    cost: 120_000_000,
    purchased: false,
    effectLabelRu: '-30% сборы за посадку',
  },
  {
    id: 'supersonic_rd',
    nameRu: 'Программа сверхзвуковых лайнеров',
    descriptionRu: 'Разблокирует покупку и эксплуатацию сверхзвуковых SST-20 (x2 скорость, +40% к цене билета).',
    cost: 180_000_000,
    purchased: false,
    effectLabelRu: 'Открывает класс SST-20',
  },
];

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(80, R * c);
}

export function computeRouteSetupCost(distanceKm: number): number {
  return Math.round(1_200_000 + distanceKm * 1_850);
}

export function computeAirportMaxCapacity(level: number, hasAutomatedAtc: boolean): number {
  const base = 120 * Math.pow(1.48, level - 1);
  return Math.round(base * (hasAutomatedAtc ? 1.25 : 1));
}

export function computeAirportUpgradeCost(currentLevel: number): number {
  return Math.round(4_200_000 * Math.pow(1.72, currentLevel - 1));
}

export function computePlaneSpeed(spec: AirplaneModelSpec, speedLevel: number): number {
  return spec.baseSpeedKmPerDay * (1 + (speedLevel - 1) * 0.22);
}

export function computePlaneCapacity(spec: AirplaneModelSpec, capacityLevel: number): number {
  return Math.round(spec.baseCapacity * (1 + (capacityLevel - 1) * 0.25));
}

export function computePlaneUpgradeCost(currentLevel: number, basePurchaseCost: number): number {
  return Math.round(basePurchaseCost * 0.36 * Math.pow(1.45, currentLevel - 1));
}

export function computeTicketFare(
  distanceKm: number,
  destGdpIndex: number,
  companyRating: number,
  isSupersonic: boolean,
  eventBonusMultiplier = 1
): number {
  const base = 145 + distanceKm * 0.34;
  const gdpMod = 0.78 + destGdpIndex * 0.24;
  const ratingMod = 0.7 + companyRating * 0.3;
  const speedMod = isSupersonic ? 1.4 : 1.0;
  return Math.round(base * gdpMod * ratingMod * speedMod * eventBonusMultiplier);
}

export function computeFlightOpex(params: {
  distanceKm: number;
  spec: AirplaneModelSpec;
  oilPriceMultiplier: number;
  hasFuelTerminals: boolean;
  destLandingFee: number;
  hasOpenSkies: boolean;
  wear: number;
}): { fuelCost: number; landingFee: number; maintenanceCost: number } {
  const fuelDiscount = params.hasFuelTerminals ? 0.78 : 1.0;
  const fuelCost = Math.round(
    params.distanceKm * params.spec.fuelCostPerKm * params.oilPriceMultiplier * fuelDiscount * 4.2
  );
  const landingDiscount = params.hasOpenSkies ? 0.7 : 1.0;
  const landingFee = Math.round(params.destLandingFee * landingDiscount * 3.5);
  const wearFactor = 1 + (params.wear / 100) * 1.4;
  const maintenanceCost = Math.round(params.spec.purchaseCost * 0.00035 * wearFactor);
  return { fuelCost, landingFee, maintenanceCost };
}

export function computeProgressiveTaxRate(unlockedCountries: number, totalCountries: number): number {
  const share = totalCountries > 0 ? unlockedCountries / totalCountries : 0;
  // Base 10% corporate tax, scaling up to 38% anti-monopoly rate at global coverage
  return Math.min(0.38, 0.1 + share * 0.35);
}
