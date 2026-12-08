import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCrc32,
  deserializeWorldFromBinary,
  SAVE_MAGIC,
  serializeWorldToBinary,
  type SerializableGameData,
} from './binarySave';

function makeSampleWorld(): SerializableGameData {
  return {
    scenario: 'crimea_hub',
    money: 123_456_789,
    gameDay: 42.5,
    companyRating: 1.25,
    totalPassengersServed: 9820,
    totalTransitServed: 3410,
    crimeaPassengersServed: 4100,
    rngState: 987654321,
    countries: [
      { numericId: 0, isUnlocked: true, connectivityIndex: 1.85, demandMultiplier: 2.2 },
      { numericId: 1, isUnlocked: false, connectivityIndex: 1.0, demandMultiplier: 1.0 },
    ],
    airports: [
      {
        id: 0,
        level: 3,
        maxCapacity: 150,
        overflowTimer: 32.5,
        maxOverflowLimit: 35,
        congestionPenalty: 12,
        isClosed: false,
        totalServed: 4100,
        revenueGenerated: 9_500_000,
        waitingCohorts: [
          { destinationId: 1, nextHopId: 1, count: 48, minPatience: 28.5, cachedGraphVersion: 3 },
        ],
        totalWaiting: 48,
      },
    ],
    routes: [
      {
        id: 1,
        airportA: 0,
        airportB: 1,
        distanceKm: 640.5,
        isActive: true,
        blockedByEvent: false,
        totalPassengersMoved: 4100,
        totalProfit: 6_200_000,
      },
    ],
    airplanes: [
      {
        id: 10,
        modelId: 'narrowbody',
        routeId: 1,
        progress: 0.65,
        direction: 1,
        status: 'en_route',
        stateTimer: 0,
        speedLevel: 2,
        capacityLevel: 3,
        wear: 14.5,
        onboard: [{ destinationId: 1, count: 112, avgTicketValue: 265 }],
        onboardCount: 112,
      },
      {
        id: 11,
        modelId: 'superjumbo',
        routeId: 1,
        progress: 0.25,
        direction: 0,
        status: 'en_route',
        stateTimer: 0,
        speedLevel: 1,
        capacityLevel: 1,
        wear: 4.0,
        onboard: [{ destinationId: 0, count: 320, avgTicketValue: 340 }],
        onboardCount: 320,
      },
    ],
    activeEvents: [
      {
        uid: 5,
        type: 'crimea_resort_boom',
        titleRu: 'Курортный бум в Крыму',
        descriptionRu: 'Пиковый сезон',
        remainingDays: 10.5,
        totalDays: 16,
        targetCountryId: 0,
        demandMultiplier: 2.2,
      },
    ],
    contracts: [
      {
        id: 1,
        titleRu: 'Южный экспресс',
        descriptionRu: 'Перевезите 150 пассажиров',
        targetType: 'crimea_passengers',
        targetValue: 150,
        currentValue: 150,
        rewardMoney: 22_000_000,
        completed: true,
      },
    ],
    megaProjects: [
      {
        id: 'fuel_terminals',
        nameRu: 'Терминалы',
        descriptionRu: 'Скидка',
        cost: 65_000_000,
        purchased: true,
        effectLabelRu: '-22%',
      },
    ],
  };
}

test('binary serialization round-trips world state cleanly without JSON', () => {
  const sample = makeSampleWorld();
  const bin = serializeWorldToBinary(sample);

  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  assert.equal(view.getUint32(0, true), SAVE_MAGIC);

  const restored = deserializeWorldFromBinary(bin);
  assert.equal(restored.scenario, 'crimea_hub');
  assert.equal(restored.money, 123_456_789);
  assert.equal(restored.crimeaPassengersServed, 4100);
  assert.equal(restored.countries[0].isUnlocked, true);
  assert.equal(restored.airports[0].waitingCohorts[0].count, 48);
  assert.equal(restored.airplanes[0].modelId, 'narrowbody');
  assert.equal(restored.airplanes[0].onboard[0].count, 112);
  assert.equal(restored.airplanes[1].modelId, 'superjumbo');
  assert.equal(restored.airplanes[1].onboard[0].count, 320);
  assert.equal(restored.activeEvents[0].titleRu, 'Курортный бум в Крыму');
  assert.equal(restored.megaProjects[0].purchased, true);
});

test('CRC32 integrity check rejects corrupted binary save files', () => {
  const sample = makeSampleWorld();
  const bin = serializeWorldToBinary(sample);
  // Flip one byte inside compressed/payload region
  bin[bin.length - 5] ^= 0xff;

  assert.throws(() => deserializeWorldFromBinary(bin), /CRC32/);
  assert.notEqual(computeCrc32(new Uint8Array([1, 2, 3])), computeCrc32(new Uint8Array([1, 2, 4])));
});
