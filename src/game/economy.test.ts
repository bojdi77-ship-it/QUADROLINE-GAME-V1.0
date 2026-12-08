import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAdminPasscode } from './adminAuth';
import {
  AIRPLANE_MODEL_ORDER,
  AIRPLANE_MODELS,
  AIRPLANE_UI_ORDER,
  computeFlightOpex,
  computeProgressiveTaxRate,
  haversineKm,
} from './economy';
import { GameSimulation } from './engine';

test('Haversine distance between Simferopol (SIP) and Istanbul (IST) is accurate', () => {
  const dist = haversineKm(45.05, 33.97, 41.01, 28.97);
  // Real great-circle distance SIP <-> IST is ~590-615 km
  assert.ok(dist > 560 && dist < 640, `Expected ~600km, got ${dist}`);
});

test('Progressive tax and OPEX mega-projects apply correctly', () => {
  const lowTax = computeProgressiveTaxRate(4, 170);
  const highTax = computeProgressiveTaxRate(120, 170);
  assert.ok(highTax > lowTax);

  const normalOpex = computeFlightOpex({
    distanceKm: 1000,
    spec: AIRPLANE_MODELS.narrowbody,
    oilPriceMultiplier: 1.0,
    hasFuelTerminals: false,
    destLandingFee: 800,
    hasOpenSkies: false,
    wear: 0,
  });

  const discountedOpex = computeFlightOpex({
    distanceKm: 1000,
    spec: AIRPLANE_MODELS.narrowbody,
    oilPriceMultiplier: 1.0,
    hasFuelTerminals: true,
    destLandingFee: 800,
    hasOpenSkies: true,
    wear: 0,
  });

  assert.ok(discountedOpex.fuelCost < normalOpex.fuelCost);
  assert.ok(discountedOpex.landingFee < normalOpex.landingFee);
});

test('June 2013 world dataset separates Crimea (CRM) from Ukraine and Russia', () => {
  const sim = new GameSimulation();
  const crm = sim.geo.countryByIsoNum.get('CRM');
  const ukr = sim.geo.countryByIsoNum.get('804');
  const rus = sim.geo.countryByIsoNum.get('643');

  assert.ok(crm, 'Crimea country must exist');
  assert.ok(ukr, 'Ukraine country must exist');
  assert.ok(rus, 'Russia country must exist');
  assert.equal(crm.isCrimea, true);
  assert.equal(crm.iso3, 'CRM');
  assert.notEqual(crm.numericId, ukr.numericId);
  assert.notEqual(crm.numericId, rus.numericId);

  const sip = sim.findAirportByIata('SIP');
  assert.ok(sip);
  assert.equal(sip.countryId, crm.numericId);
});

test('Standard 2013 starter network stays alive and profitable in early days', () => {
  const sim = new GameSimulation();
  sim.startNewGame('standard_2013');
  const startMoney = sim.money;
  // Simulate 5.5 game days at calibrated 1x speed (~935 steps of 0.05s)
  while (sim.gameDay < 5.5) {
    sim.step(0.05);
  }
  assert.equal(sim.screen, 'playing');
  assert.ok(sim.totalPassengersServed > 100, `Expected >100 served, got ${sim.totalPassengersServed}`);
  assert.ok(sim.money >= startMoney, `Expected starter network profit, money went ${startMoney} -> ${sim.money}`);
});

test('1x speed progresses at strategic pace (~8.5s per game day) and 2x doubles it', () => {
  const sim = new GameSimulation();
  sim.startNewGame('standard_2013');
  sim.speed = 1;
  for (let i = 0; i < 170; i++) {
    sim.step(0.05); // 8.5s
  }
  assert.ok(sim.gameDay >= 0.95 && sim.gameDay <= 1.05, `Expected ~1.0 day in 8.5s at 1x, got ${sim.gameDay}`);

  const dayBefore2x = sim.gameDay;
  sim.speed = 2;
  for (let i = 0; i < 170; i++) {
    sim.step(0.05);
  }
  const delta2x = sim.gameDay - dayBefore2x;
  assert.ok(delta2x >= 1.9 && delta2x <= 2.1, `Expected ~2.0 days in 8.5s at 2x, got ${delta2x}`);
});

test('Zero antimeridian horizontal polygon wraparound jumps exist across entire world dataset', () => {
  const sim = new GameSimulation();
  const maxAllowedJumpX = 2400 * 0.45;
  for (const country of sim.geo.countries) {
    for (const poly of country.polygons) {
      for (const ring of poly) {
        for (let i = 1; i < ring.length; i++) {
          const dx = Math.abs(ring[i][0] - ring[i - 1][0]);
          assert.ok(
            dx <= maxAllowedJumpX,
            `Country ${country.iso3} (${country.nameRu}) has wraparound jump dx=${dx.toFixed(1)}`
          );
        }
      }
    }
    assert.ok(country.mapLabel.length > 0, `Country ${country.iso3} missing mapLabel`);
  }
});

test('Global real-world mini-cities with authentic IATA airports are present across continents', () => {
  const sim = new GameSimulation();
  const expectedMiniCities = ['KGD', 'PKC', 'DNK', 'HER', 'SPU', 'TOS', 'ANC', 'CUZ', 'ZNZ', 'ZQN', 'GOI', 'OKA', 'GOH', 'MCM'];
  for (const iata of expectedMiniCities) {
    const ap = sim.findAirportByIata(iata);
    assert.ok(ap, `Expected mini-city airport ${iata} to exist`);
  }
  assert.ok(sim.geo.airports.length >= 170, `Expected >= 170 airports worldwide, got ${sim.geo.airports.length}`);
});

test('Expanded fleet has >= 10 balanced airplane models and preserves legacy save indices', () => {
  assert.ok(AIRPLANE_MODEL_ORDER.length >= 10, `Expected >=10 plane models, got ${AIRPLANE_MODEL_ORDER.length}`);
  assert.deepEqual(AIRPLANE_MODEL_ORDER.slice(0, 5), ['turboprop', 'regional', 'narrowbody', 'widebody', 'supersonic']);
  assert.equal(new Set(AIRPLANE_UI_ORDER).size, AIRPLANE_MODEL_ORDER.length);
  for (const id of AIRPLANE_MODEL_ORDER) {
    assert.ok(AIRPLANE_MODELS[id].baseCapacity > 0);
    assert.ok(AIRPLANE_MODELS[id].maxRangeKm >= 2000);
    assert.ok(AIRPLANE_MODELS[id].purchaseCost >= 2_000_000);
  }
});

test('Snowy Greenland and Antarctica exist, and Antarctica is the largest & most expensive territory', () => {
  const sim = new GameSimulation();
  const grl = sim.geo.countryByIsoNum.get('304');
  const ata = sim.geo.countryByIsoNum.get('010');

  assert.ok(grl, 'Greenland must exist');
  assert.equal(grl.isSnowy, true);
  assert.ok(ata, 'Antarctica must exist');
  assert.equal(ata.isSnowy, true);
  assert.equal(ata.continent, 'Antarctica');

  const polyArea = (polygons: [number, number][][][]): number => {
    let total = 0;
    for (const poly of polygons) {
      const r = poly[0];
      if (!r || r.length < 3) continue;
      let s = 0;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        s += r[j][0] * r[i][1] - r[i][0] * r[j][1];
      }
      total += Math.abs(s) * 0.5;
    }
    return total;
  };

  const ataArea = polyArea(ata.polygons);
  for (const c of sim.geo.countries) {
    if (c.numericId === ata.numericId) continue;
    assert.ok(
      ata.unlockCost > c.unlockCost,
      `Antarctica unlockCost ($${ata.unlockCost}) must exceed ${c.nameRu} ($${c.unlockCost})`
    );
    assert.ok(
      ataArea > polyArea(c.polygons),
      `Antarctica area (${ataArea.toFixed(0)}) must exceed ${c.nameRu} (${polyArea(c.polygons).toFixed(0)})`
    );
  }
});

test('Admin passcode strictly accepts 2026 and rejects other codes', () => {
  assert.equal(verifyAdminPasscode('2026'), true);
  assert.equal(verifyAdminPasscode(' 2026 '), true);
  assert.equal(verifyAdminPasscode('2025'), false);
  assert.equal(verifyAdminPasscode('0000'), false);
  assert.equal(verifyAdminPasscode(''), false);
  assert.equal(verifyAdminPasscode('admin'), false);
});

test('Admin controls modify money, daily profit, country unlocks, and speed up to 10x', () => {
  const sim = new GameSimulation();
  sim.startNewGame('standard_2013');

  sim.setAdminMoney(750_000_000);
  assert.equal(sim.money, 750_000_000);

  const usa = sim.geo.countryByIsoNum.get('840');
  assert.ok(usa);
  assert.equal(sim.countries[usa.numericId].isUnlocked, false);
  const unlockRes = sim.adminUnlockCountry(usa.numericId);
  assert.equal(unlockRes.ok, true);
  assert.equal(sim.countries[usa.numericId].isUnlocked, true);
  assert.equal(sim.money, 750_000_000, 'Admin country unlock must not deduct money');

  sim.setGameSpeed(10);
  assert.equal(sim.speed, 10);
  sim.setGameSpeed(25);
  assert.equal(sim.speed, 10, 'Speed must clamp at 10x');

  sim.setAdminDailyProfit(10_000_000);
  assert.equal(sim.economy.dailyNetProfit, 10_000_000);
  const moneyBefore = sim.money;
  const dayBefore = sim.gameDay;
  for (let i = 0; i < 170; i++) {
    sim.step(0.05); // 8.5s at 10x -> ~10 game days
  }
  const dayDelta = sim.gameDay - dayBefore;
  assert.ok(dayDelta >= 9.9 && dayDelta <= 10.1, `Expected ~10 days at 10x in 8.5s, got ${dayDelta}`);
  assert.ok(sim.money > moneyBefore + 90_000_000, `Expected admin profit payout across 10 days, got ${sim.money - moneyBefore}`);
});



