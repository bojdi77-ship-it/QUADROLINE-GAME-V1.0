export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type ScenarioId = 'standard_2013' | 'crimea_hub' | 'sandbox';

export type ContinentId =
  | 'Europe'
  | 'Asia'
  | 'North America'
  | 'South America'
  | 'Africa'
  | 'Oceania'
  | 'Antarctica';

export type AirplaneModelId =
  | 'turboprop'
  | 'regional'
  | 'narrowbody'
  | 'widebody'
  | 'supersonic'
  | 'commuter'
  | 'ssj100'
  | 'bizjet'
  | 'midhaul'
  | 'ulr'
  | 'superjumbo';

export interface AirplaneModelSpec {
  id: AirplaneModelId;
  numericId: number;
  name: string;
  shortName: string;
  baseSpeedKmPerDay: number;
  baseCapacity: number;
  purchaseCost: number;
  fuelCostPerKm: number;
  maxRangeKm: number;
  minAirportLevel: number;
  unlockTechId?: string;
}

export type AirplaneFlightStatus = 'en_route' | 'boarding' | 'turnaround';

export interface CountryStatic {
  numericId: number; // Compact index 0..N-1 for binary serialization & pathfinding
  isoNumeric: string;
  iso3: string;
  nameRu: string;
  mapLabel: string;
  continent: ContinentId;
  unlockCost: number;
  baseGdpIndex: number; // 0.5 .. 3.5 multiplier for passenger demand & ticket price
  landingFee: number;
  taxRate: number;
  isCrimea: boolean;
  isSnowy: boolean;
  // Geometry in projected world coordinates [0..WORLD_WIDTH, 0..WORLD_HEIGHT]
  polygons: [number, number][][][]; // MultiPolygon rings
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  centroid: [number, number];
  labelPos: [number, number];
  labelSpan: number;
}

export interface CountryRuntime {
  numericId: number;
  isUnlocked: boolean;
  connectivityIndex: number; // Grows as routes serve this country
  demandMultiplier: number;  // Dynamic modifier from events & connectivity
}

export interface AirportStatic {
  id: number; // 0..M-1 dense index
  iata: string;
  nameRu: string;
  countryId: number; // CountryStatic.numericId
  lat: number;
  lon: number;
  worldX: number;
  worldY: number;
  populationMillions: number;
  hubRole: 'capital' | 'business' | 'resort' | 'regional';
}

export interface WaitingCohort {
  destinationId: number;
  nextHopId: number; // Airport ID or 65535 (INVALID_NODE)
  count: number;
  minPatience: number; // Seconds remaining before SLA penalty
  cachedGraphVersion: number;
}

export interface AirportRuntime {
  id: number;
  level: number; // 1..8
  maxCapacity: number;
  waitingCohorts: WaitingCohort[];
  totalWaiting: number;
  overflowTimer: number; // Counts down from OVERFLOW_LIMIT_SEC when totalWaiting > maxCapacity
  maxOverflowLimit: number;
  congestionPenalty: number;
  isClosed: boolean; // Closed due to random event (volcano / strike)
  totalServed: number;
  revenueGenerated: number;
}

export interface RouteEntity {
  id: number;
  airportA: number;
  airportB: number;
  distanceKm: number;
  isActive: boolean;
  blockedByEvent: boolean;
  totalPassengersMoved: number;
  totalProfit: number;
}

export interface OnboardCohort {
  destinationId: number;
  count: number;
  avgTicketValue: number;
}

export interface AirplaneEntity {
  id: number;
  modelId: AirplaneModelId;
  routeId: number;
  progress: number; // 0..1 along route
  direction: 0 | 1; // 0: A -> B, 1: B -> A
  status: AirplaneFlightStatus;
  stateTimer: number;
  speedLevel: number;    // 1..5
  capacityLevel: number; // 1..5
  wear: number;          // 0..100
  onboard: OnboardCohort[];
  onboardCount: number;
}

export type DynamicEventType =
  | 'volcano_ash'
  | 'crimea_resort_boom'
  | 'euro_recession'
  | 'oil_spike'
  | 'atc_strike'
  | 'world_championship';

export interface ActiveEvent {
  uid: number;
  type: DynamicEventType;
  titleRu: string;
  descriptionRu: string;
  remainingDays: number;
  totalDays: number;
  targetCountryId?: number;
  targetAirportId?: number;
  noFlyZone?: { worldX: number; worldY: number; radiusWorld: number; lat: number; lon: number; radiusKm: number };
  demandMultiplier?: number;
  fuelMultiplier?: number;
  capacityMultiplier?: number;
}

export interface ContractMission {
  id: number;
  titleRu: string;
  descriptionRu: string;
  targetType: 'passengers_total' | 'crimea_passengers' | 'transit_passengers' | 'unlocked_countries' | 'active_routes';
  targetValue: number;
  currentValue: number;
  rewardMoney: number;
  completed: boolean;
}

export interface MegaProject {
  id: string;
  nameRu: string;
  descriptionRu: string;
  cost: number;
  purchased: boolean;
  effectLabelRu: string;
}

export interface EconomyMetrics {
  dailyRevenue: number;
  dailyFuelOpex: number;
  dailyLandingFees: number;
  dailyMaintenance: number;
  dailyTax: number;
  dailyNetProfit: number;
  oilPriceMultiplier: number;
  effectiveTaxRate: number;
}

export interface WorldAlert {
  id: number;
  kind: 'info' | 'warning' | 'danger' | 'success';
  text: string;
  airportId?: number;
  countryId?: number;
  timestampTick: number;
}

export interface HudSnapshot {
  screen: GameScreenState;
  scenario: ScenarioId;
  money: number;
  gameDay: number;
  dateLabel: string;
  speed: number;
  adminDailyProfitBonus: number;
  companyRating: number;
  totalPassengersServed: number;
  totalTransitServed: number;
  totalWaitingGlobal: number;
  unlockedCountriesCount: number;
  totalCountriesCount: number;
  activeRoutesCount: number;
  airplanesCount: number;
  economy: EconomyMetrics;
  activeEvents: ActiveEvent[];
  contracts: ContractMission[];
  megaProjects: MegaProject[];
  alerts: WorldAlert[];
  overloadedAirportIds: number[];
  gameOverReason?: string;
}
