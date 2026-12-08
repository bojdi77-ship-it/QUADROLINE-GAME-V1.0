import { AIRPLANE_MODEL_ORDER } from './economy';
import type {
  ActiveEvent,
  AirplaneEntity,
  AirplaneFlightStatus,
  AirplaneModelId,
  AirportRuntime,
  ContractMission,
  CountryRuntime,
  MegaProject,
  OnboardCohort,
  RouteEntity,
  ScenarioId,
  WaitingCohort,
} from './types';

export const SAVE_MAGIC = 0x33544147; // "GAT3"
export const SAVE_FORMAT_VERSION = 2;

export interface SerializableGameData {
  scenario: ScenarioId;
  money: number;
  gameDay: number;
  companyRating: number;
  totalPassengersServed: number;
  totalTransitServed: number;
  crimeaPassengersServed: number;
  rngState: number;
  countries: CountryRuntime[];
  airports: AirportRuntime[];
  routes: RouteEntity[];
  airplanes: AirplaneEntity[];
  activeEvents: ActiveEvent[];
  contracts: ContractMission[];
  megaProjects: MegaProject[];
}

const SCENARIO_TO_BYTE: Record<ScenarioId, number> = {
  standard_2013: 0,
  crimea_hub: 1,
  sandbox: 2,
};

const BYTE_TO_SCENARIO: ScenarioId[] = ['standard_2013', 'crimea_hub', 'sandbox'];

const STATUS_TO_BYTE: Record<AirplaneFlightStatus, number> = {
  en_route: 0,
  boarding: 1,
  turnaround: 2,
};

const BYTE_TO_STATUS: AirplaneFlightStatus[] = ['en_route', 'boarding', 'turnaround'];

const EVENT_TYPES = [
  'volcano_ash',
  'crimea_resort_boom',
  'euro_recession',
  'oil_spike',
  'atc_strike',
  'world_championship',
] as const;

const CONTRACT_TYPES = [
  'passengers_total',
  'crimea_passengers',
  'transit_passengers',
  'unlocked_countries',
  'active_routes',
] as const;

class BinaryStreamWriter {
  private buf: ArrayBuffer;
  private view: DataView;
  private offset = 0;

  constructor(initialCapacity = 65536) {
    this.buf = new ArrayBuffer(initialCapacity);
    this.view = new DataView(this.buf);
  }

  private ensure(bytes: number): void {
    if (this.offset + bytes <= this.buf.byteLength) return;
    let nextSize = this.buf.byteLength * 2;
    while (nextSize < this.offset + bytes) nextSize *= 2;
    const nextBuf = new ArrayBuffer(nextSize);
    new Uint8Array(nextBuf).set(new Uint8Array(this.buf, 0, this.offset));
    this.buf = nextBuf;
    this.view = new DataView(this.buf);
  }

  writeUint8(v: number): void {
    this.ensure(1);
    this.view.setUint8(this.offset, v);
    this.offset += 1;
  }

  writeUint16(v: number): void {
    this.ensure(2);
    this.view.setUint16(this.offset, v, true);
    this.offset += 2;
  }

  writeInt32(v: number): void {
    this.ensure(4);
    this.view.setInt32(this.offset, v, true);
    this.offset += 4;
  }

  writeUint32(v: number): void {
    this.ensure(4);
    this.view.setUint32(this.offset, v, true);
    this.offset += 4;
  }

  writeFloat32(v: number): void {
    this.ensure(4);
    this.view.setFloat32(this.offset, v, true);
    this.offset += 4;
  }

  writeFloat64(v: number): void {
    this.ensure(8);
    this.view.setFloat64(this.offset, v, true);
    this.offset += 8;
  }

  writeString(str: string): void {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(str);
    this.writeUint16(bytes.length);
    this.ensure(bytes.length);
    new Uint8Array(this.buf, this.offset, bytes.length).set(bytes);
    this.offset += bytes.length;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buf, 0, this.offset);
  }
}

class BinaryStreamReader {
  private view: DataView;
  private bytes: Uint8Array;
  private offset = 0;

  constructor(buffer: Uint8Array) {
    this.bytes = buffer;
    this.view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }

  readUint8(): number {
    const v = this.view.getUint8(this.offset);
    this.offset += 1;
    return v;
  }

  readUint16(): number {
    const v = this.view.getUint16(this.offset, true);
    this.offset += 2;
    return v;
  }

  readInt32(): number {
    const v = this.view.getInt32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readUint32(): number {
    const v = this.view.getUint32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readFloat32(): number {
    const v = this.view.getFloat32(this.offset, true);
    this.offset += 4;
    return v;
  }

  readFloat64(): number {
    const v = this.view.getFloat64(this.offset, true);
    this.offset += 8;
    return v;
  }

  readString(): string {
    const len = this.readUint16();
    const slice = this.bytes.subarray(this.offset, this.offset + len);
    this.offset += len;
    return new TextDecoder().decode(slice);
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  const poly = 0xedb88320;
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? poly ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Serializes the entire planetary simulation state into a deterministic, CRC32-verified binary buffer.
 */
export function serializeWorldToBinary(data: SerializableGameData): Uint8Array {
  const payloadWriter = new BinaryStreamWriter(65536);

  // Meta State
  payloadWriter.writeUint8(SCENARIO_TO_BYTE[data.scenario] ?? 0);
  payloadWriter.writeFloat64(data.money);
  payloadWriter.writeFloat64(data.gameDay);
  payloadWriter.writeFloat32(data.companyRating);
  payloadWriter.writeUint32(data.totalPassengersServed);
  payloadWriter.writeUint32(data.totalTransitServed);
  payloadWriter.writeUint32(data.crimeaPassengersServed);
  payloadWriter.writeUint32(data.rngState >>> 0);

  // Countries chunk
  payloadWriter.writeUint16(data.countries.length);
  for (const c of data.countries) {
    payloadWriter.writeUint16(c.numericId);
    payloadWriter.writeUint8(c.isUnlocked ? 1 : 0);
    payloadWriter.writeFloat32(c.connectivityIndex);
    payloadWriter.writeFloat32(c.demandMultiplier);
  }

  // Airports + Waiting Cohorts chunk
  payloadWriter.writeUint16(data.airports.length);
  for (const a of data.airports) {
    payloadWriter.writeUint16(a.id);
    payloadWriter.writeUint8(a.level);
    payloadWriter.writeInt32(a.maxCapacity);
    payloadWriter.writeFloat32(a.overflowTimer);
    payloadWriter.writeFloat32(a.maxOverflowLimit);
    payloadWriter.writeFloat32(a.congestionPenalty);
    payloadWriter.writeUint8(a.isClosed ? 1 : 0);
    payloadWriter.writeUint32(a.totalServed);
    payloadWriter.writeFloat64(a.revenueGenerated);

    payloadWriter.writeUint16(a.waitingCohorts.length);
    for (const coh of a.waitingCohorts) {
      payloadWriter.writeUint16(coh.destinationId);
      payloadWriter.writeUint16(coh.nextHopId);
      payloadWriter.writeUint16(Math.min(65535, coh.count));
      payloadWriter.writeFloat32(coh.minPatience);
    }
  }

  // Routes chunk
  payloadWriter.writeUint32(data.routes.length);
  for (const r of data.routes) {
    payloadWriter.writeInt32(r.id);
    payloadWriter.writeUint16(r.airportA);
    payloadWriter.writeUint16(r.airportB);
    payloadWriter.writeFloat32(r.distanceKm);
    payloadWriter.writeUint8(r.isActive ? 1 : 0);
    payloadWriter.writeUint8(r.blockedByEvent ? 1 : 0);
    payloadWriter.writeUint32(r.totalPassengersMoved);
    payloadWriter.writeFloat64(r.totalProfit);
  }

  // Airplanes + Onboard Cohorts chunk
  payloadWriter.writeUint32(data.airplanes.length);
  for (const p of data.airplanes) {
    payloadWriter.writeInt32(p.id);
    payloadWriter.writeUint8(AIRPLANE_MODEL_ORDER.indexOf(p.modelId));
    payloadWriter.writeInt32(p.routeId);
    payloadWriter.writeFloat32(p.progress);
    payloadWriter.writeUint8(p.direction);
    payloadWriter.writeUint8(STATUS_TO_BYTE[p.status]);
    payloadWriter.writeFloat32(p.stateTimer);
    payloadWriter.writeUint8(p.speedLevel);
    payloadWriter.writeUint8(p.capacityLevel);
    payloadWriter.writeFloat32(p.wear);

    payloadWriter.writeUint16(p.onboard.length);
    for (const ob of p.onboard) {
      payloadWriter.writeUint16(ob.destinationId);
      payloadWriter.writeUint16(Math.min(65535, ob.count));
      payloadWriter.writeFloat32(ob.avgTicketValue);
    }
  }

  // Active Events chunk
  payloadWriter.writeUint16(data.activeEvents.length);
  for (const ev of data.activeEvents) {
    payloadWriter.writeInt32(ev.uid);
    payloadWriter.writeUint8(Math.max(0, EVENT_TYPES.indexOf(ev.type)));
    payloadWriter.writeString(ev.titleRu);
    payloadWriter.writeString(ev.descriptionRu);
    payloadWriter.writeFloat32(ev.remainingDays);
    payloadWriter.writeFloat32(ev.totalDays);
    payloadWriter.writeInt32(ev.targetCountryId ?? -1);
    payloadWriter.writeInt32(ev.targetAirportId ?? -1);
    payloadWriter.writeUint8(ev.noFlyZone ? 1 : 0);
    if (ev.noFlyZone) {
      payloadWriter.writeFloat32(ev.noFlyZone.worldX);
      payloadWriter.writeFloat32(ev.noFlyZone.worldY);
      payloadWriter.writeFloat32(ev.noFlyZone.radiusWorld);
      payloadWriter.writeFloat32(ev.noFlyZone.lat);
      payloadWriter.writeFloat32(ev.noFlyZone.lon);
      payloadWriter.writeFloat32(ev.noFlyZone.radiusKm);
    }
    payloadWriter.writeFloat32(ev.demandMultiplier ?? 1);
    payloadWriter.writeFloat32(ev.fuelMultiplier ?? 1);
    payloadWriter.writeFloat32(ev.capacityMultiplier ?? 1);
  }

  // Contracts chunk
  payloadWriter.writeUint16(data.contracts.length);
  for (const c of data.contracts) {
    payloadWriter.writeInt32(c.id);
    payloadWriter.writeString(c.titleRu);
    payloadWriter.writeString(c.descriptionRu);
    payloadWriter.writeUint8(Math.max(0, CONTRACT_TYPES.indexOf(c.targetType)));
    payloadWriter.writeInt32(c.targetValue);
    payloadWriter.writeInt32(c.currentValue);
    payloadWriter.writeFloat64(c.rewardMoney);
    payloadWriter.writeUint8(c.completed ? 1 : 0);
  }

  // Mega-projects chunk
  payloadWriter.writeUint16(data.megaProjects.length);
  for (const m of data.megaProjects) {
    payloadWriter.writeString(m.id);
    payloadWriter.writeUint8(m.purchased ? 1 : 0);
  }

  const payload = payloadWriter.toUint8Array();
  const crc = computeCrc32(payload);

  // Header (24 bytes) + Payload
  const finalWriter = new BinaryStreamWriter(24 + payload.length);
  finalWriter.writeUint32(SAVE_MAGIC);
  finalWriter.writeUint32(SAVE_FORMAT_VERSION);
  finalWriter.writeFloat64(Date.now());
  finalWriter.writeUint32(payload.length);
  finalWriter.writeUint32(crc);

  const out = new Uint8Array(24 + payload.length);
  out.set(finalWriter.toUint8Array(), 0);
  out.set(payload, 24);
  return out;
}

export function deserializeWorldFromBinary(buffer: Uint8Array): SerializableGameData {
  if (buffer.byteLength < 24) {
    throw new Error('Файл сохранения повреждён: слишком маленький размер.');
  }

  const headerReader = new BinaryStreamReader(buffer.subarray(0, 24));
  const magic = headerReader.readUint32();
  if (magic !== SAVE_MAGIC) {
    throw new Error('Неверная сигнатура файла сохранения (ожидается GAT3).');
  }

  const version = headerReader.readUint32();
  if (version < 1 || version > SAVE_FORMAT_VERSION) {
    throw new Error(`Неподдерживаемая версия сохранения: ${version}.`);
  }

  headerReader.readFloat64(); // timestamp
  const payloadLength = headerReader.readUint32();
  const expectedCrc = headerReader.readUint32();

  if (24 + payloadLength > buffer.byteLength) {
    throw new Error('Файл сохранения обрезан.');
  }

  const payload = buffer.subarray(24, 24 + payloadLength);
  const actualCrc = computeCrc32(payload);
  if (actualCrc !== expectedCrc) {
    throw new Error('Ошибка контрольной суммы CRC32: данные сохранения повреждены.');
  }

  const r = new BinaryStreamReader(payload);
  const scenarioIdx = r.readUint8();
  const scenario: ScenarioId = BYTE_TO_SCENARIO[scenarioIdx] ?? 'standard_2013';
  const money = r.readFloat64();
  const gameDay = r.readFloat64();
  const companyRating = r.readFloat32();
  const totalPassengersServed = r.readUint32();
  const totalTransitServed = r.readUint32();
  const crimeaPassengersServed = r.readUint32();
  const rngState = r.readUint32();

  const countryCount = r.readUint16();
  const countries: CountryRuntime[] = [];
  for (let i = 0; i < countryCount; i++) {
    countries.push({
      numericId: r.readUint16(),
      isUnlocked: r.readUint8() === 1,
      connectivityIndex: r.readFloat32(),
      demandMultiplier: r.readFloat32(),
    });
  }

  const airportCount = r.readUint16();
  const airports: AirportRuntime[] = [];
  for (let i = 0; i < airportCount; i++) {
    const id = r.readUint16();
    const level = r.readUint8();
    const maxCapacity = r.readInt32();
    const overflowTimer = r.readFloat32();
    const maxOverflowLimit = r.readFloat32();
    const congestionPenalty = r.readFloat32();
    const isClosed = r.readUint8() === 1;
    const totalServed = r.readUint32();
    const revenueGenerated = r.readFloat64();

    const cohortCount = r.readUint16();
    const waitingCohorts: WaitingCohort[] = [];
    let totalWaiting = 0;
    for (let c = 0; c < cohortCount; c++) {
      const destinationId = r.readUint16();
      const nextHopId = r.readUint16();
      const count = r.readUint16();
      const minPatience = r.readFloat32();
      totalWaiting += count;
      waitingCohorts.push({
        destinationId,
        nextHopId,
        count,
        minPatience,
        cachedGraphVersion: 0, // force refresh on load
      });
    }

    airports.push({
      id,
      level,
      maxCapacity,
      waitingCohorts,
      totalWaiting,
      overflowTimer,
      maxOverflowLimit,
      congestionPenalty,
      isClosed,
      totalServed,
      revenueGenerated,
    });
  }

  const routeCount = r.readUint32();
  const routes: RouteEntity[] = [];
  for (let i = 0; i < routeCount; i++) {
    routes.push({
      id: r.readInt32(),
      airportA: r.readUint16(),
      airportB: r.readUint16(),
      distanceKm: r.readFloat32(),
      isActive: r.readUint8() === 1,
      blockedByEvent: r.readUint8() === 1,
      totalPassengersMoved: r.readUint32(),
      totalProfit: r.readFloat64(),
    });
  }

  const planeCount = r.readUint32();
  const airplanes: AirplaneEntity[] = [];
  for (let i = 0; i < planeCount; i++) {
    const id = r.readInt32();
    const modelIdx = r.readUint8();
    const modelId: AirplaneModelId = AIRPLANE_MODEL_ORDER[modelIdx] ?? 'turboprop';
    const routeId = r.readInt32();
    const progress = r.readFloat32();
    const direction = r.readUint8() === 1 ? 1 : 0;
    const status = BYTE_TO_STATUS[r.readUint8()] ?? 'en_route';
    const stateTimer = r.readFloat32();
    const speedLevel = r.readUint8();
    const capacityLevel = r.readUint8();
    const wear = r.readFloat32();

    const obCount = r.readUint16();
    const onboard: OnboardCohort[] = [];
    let onboardTotal = 0;
    for (let o = 0; o < obCount; o++) {
      const destinationId = r.readUint16();
      const count = r.readUint16();
      const avgTicketValue = r.readFloat32();
      onboardTotal += count;
      onboard.push({ destinationId, count, avgTicketValue });
    }

    airplanes.push({
      id,
      modelId,
      routeId,
      progress,
      direction,
      status,
      stateTimer,
      speedLevel,
      capacityLevel,
      wear,
      onboard,
      onboardCount: onboardTotal,
    });
  }

  const eventCount = r.readUint16();
  const activeEvents: ActiveEvent[] = [];
  for (let i = 0; i < eventCount; i++) {
    const uid = r.readInt32();
    const typeIdx = r.readUint8();
    const titleRu = r.readString();
    const descriptionRu = r.readString();
    const remainingDays = r.readFloat32();
    const totalDays = r.readFloat32();
    const tc = r.readInt32();
    const ta = r.readInt32();
    const hasZone = r.readUint8() === 1;
    let noFlyZone: ActiveEvent['noFlyZone'];
    if (hasZone) {
      noFlyZone = {
        worldX: r.readFloat32(),
        worldY: r.readFloat32(),
        radiusWorld: r.readFloat32(),
        lat: r.readFloat32(),
        lon: r.readFloat32(),
        radiusKm: r.readFloat32(),
      };
    }
    const demandMultiplier = r.readFloat32();
    const fuelMultiplier = r.readFloat32();
    const capacityMultiplier = r.readFloat32();

    activeEvents.push({
      uid,
      type: EVENT_TYPES[typeIdx] ?? 'volcano_ash',
      titleRu,
      descriptionRu,
      remainingDays,
      totalDays,
      targetCountryId: tc >= 0 ? tc : undefined,
      targetAirportId: ta >= 0 ? ta : undefined,
      noFlyZone,
      demandMultiplier,
      fuelMultiplier,
      capacityMultiplier,
    });
  }

  const contractCount = r.readUint16();
  const contracts: ContractMission[] = [];
  for (let i = 0; i < contractCount; i++) {
    contracts.push({
      id: r.readInt32(),
      titleRu: r.readString(),
      descriptionRu: r.readString(),
      targetType: CONTRACT_TYPES[r.readUint8()] ?? 'passengers_total',
      targetValue: r.readInt32(),
      currentValue: r.readInt32(),
      rewardMoney: r.readFloat64(),
      completed: r.readUint8() === 1,
    });
  }

  const megaCount = r.readUint16();
  const megaProjects: MegaProject[] = [];
  for (let i = 0; i < megaCount; i++) {
    megaProjects.push({
      id: r.readString(),
      nameRu: '',
      descriptionRu: '',
      cost: 0,
      purchased: r.readUint8() === 1,
      effectLabelRu: '',
    });
  }

  return {
    scenario,
    money,
    gameDay,
    companyRating,
    totalPassengersServed,
    totalTransitServed,
    crimeaPassengersServed,
    rngState,
    countries,
    airports,
    routes,
    airplanes,
    activeEvents,
    contracts,
    megaProjects,
  };
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
