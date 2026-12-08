import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoadSampler, PIXELS_PER_METER } from './terrain';
import { createInitialCarState, getHeightFromRoadM, stepVehiclePhysics } from './physics';
import { PARKOURS } from './parkours';
import { getEffectiveVehicle, getUpgradeCost, PX_PER_KMH, VEHICLE_LIST, VEHICLES } from './vehicles';
import { DEFAULT_SAVE, purchaseParkour, purchaseVehicle } from './storage';
import {
  clearParkourLeaderboard,
  getCourseGoalSummary,
  getNextTargetToBeat,
  recordLeaderboardRun,
} from './leaderboard';
import {
  COUNTRY_REGIONS,
  creditVerifiedDiamondPack,
  DIAMOND_PACKS,
  DOLLAR_PACKS,
  exchangeDiamondsForDollars,
  findCountryRegion,
  findPaymentApp,
  getLocalizedPackPrice,
  getPaymentAppsForCountry,
} from './shop';

test('road sampler produces smooth finite heights and parkour zones', () => {
  const road = createRoadSampler('canyon');
  const start = road.sample(120);
  assert.ok(Number.isFinite(start.y));
  assert.equal(Math.abs(start.slope) < 0.1, true);

  // Sample across 6000px to verify parkour zones appear
  const zones = new Set<string>();
  for (let x = 0; x <= 6000; x += 200) {
    const s = road.sample(x);
    assert.ok(Number.isFinite(s.y));
    assert.ok(Number.isFinite(s.nx) && Number.isFinite(s.ny));
    zones.add(s.zoneName);
  }
  assert.ok(zones.size >= 2, 'Expected multiple parkour zones along the road');

  // Flat Highway road stays completely level until 5000m, then features giant ramps
  const flatRoad = createRoadSampler('flat');
  const flatStart = flatRoad.sample(0);
  for (let x = 0; x <= 88000; x += 4000) {
    const s = flatRoad.sample(x);
    assert.equal(s.y, flatStart.y);
    assert.equal(s.slope, 0);
    assert.equal(s.nx, 0);
    assert.equal(s.ny, -1);
  }
  const beforeRamp = flatRoad.sample(4990 * PIXELS_PER_METER);
  assert.equal(beforeRamp.y, flatStart.y);

  const ramp1Peak = flatRoad.sample(5000 * PIXELS_PER_METER + Math.round(2200 * 0.56));
  assert.equal(ramp1Peak.featureType, 'ramp');
  assert.equal(ramp1Peak.zoneName, 'Mega Ramp');
  assert.ok(ramp1Peak.y < flatStart.y - 420, `Expected Mega Ramp >= 420px high, got ${flatStart.y - ramp1Peak.y}`);

  const ramp2Peak = flatRoad.sample(5650 * PIXELS_PER_METER + Math.round(2200 * 0.56));
  assert.equal(ramp2Peak.featureType, 'ramp');
  assert.equal(ramp2Peak.zoneName, 'Colossal Ramp');
  assert.ok(ramp2Peak.y < flatStart.y - 520, `Expected Colossal Ramp >= 520px high, got ${flatStart.y - ramp2Peak.y}`);
});

test('all 11 vehicles survive first 3 seconds idle without crashing or NaN', () => {
  for (const vId of [
    'jeep',
    'dirtbike',
    'monster',
    'buggy',
    'lamborghini',
    'bmw',
    'bugatti',
    'ninjah2r',
    'turbo',
    'hyper',
    'ultrahyper',
  ] as const) {
    for (const pId of ['countryside', 'canyon', 'glacier', 'moon', 'flat', 'lowgmoon'] as const) {
      const road = createRoadSampler(pId);
      const vehicle = VEHICLES[vId];
      const car = createInitialCarState(vehicle, road);
      for (let i = 0; i < 180; i++) {
        stepVehiclePhysics(
          car,
          { gas: false, brake: false, frontFlip: false, backFlip: false },
          vehicle,
          PARKOURS[pId],
          road,
          1 / 60
        );
      }
      assert.equal(car.crashed, false, `${vId} on ${pId} crashed while idle`);
      assert.ok(Number.isFinite(car.x) && Number.isFinite(car.y));
    }
  }
});

test('all 11 vehicles enforce their exact km/h speed limits (+50 km/h upgraded caps)', () => {
  const expectedKmh = {
    jeep: 150,
    dirtbike: 170,
    monster: 170,
    buggy: 220,
    bmw: 280,
    lamborghini: 310,
    bugatti: 390,
    ninjah2r: 450,
    turbo: 600,
    hyper: 1050,
    ultrahyper: 2050,
  } as const;

  for (const [id, kmh] of Object.entries(expectedKmh) as [keyof typeof expectedKmh, number][]) {
    assert.equal(VEHICLES[id].maxSpeedKmh, kmh);
    assert.ok(Math.abs(VEHICLES[id].maxSpeed - kmh * PX_PER_KMH) < 1e-6);
  }

  // Physics governor keeps Trail 4x4 within 150 km/h and allows Bugatti to exceed it up to 390 km/h
  const road = createRoadSampler('countryside');
  const jeep = VEHICLES.jeep;
  const jeepCar = createInitialCarState(jeep, road);
  let jeepPeak = 0;
  for (let i = 0; i < 420; i++) {
    stepVehiclePhysics(
      jeepCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      jeep,
      PARKOURS.countryside,
      road,
      1 / 60
    );
    const speed = Math.hypot(jeepCar.vx, jeepCar.vy);
    jeepPeak = Math.max(jeepPeak, speed);
    assert.ok(speed <= jeep.maxSpeed + 1e-6, `Jeep exceeded 150 km/h cap: ${speed}`);
  }
  assert.ok(jeepPeak > jeep.maxSpeed * 0.88, `Expected Jeep to reach near 150 km/h, got ${jeepPeak}`);

  const bugatti = VEHICLES.bugatti;
  const bugattiCar = createInitialCarState(bugatti, road);
  let bugattiPeak = 0;
  for (let i = 0; i < 420; i++) {
    stepVehiclePhysics(
      bugattiCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      bugatti,
      PARKOURS.countryside,
      road,
      1 / 60
    );
    const speed = Math.hypot(bugattiCar.vx, bugattiCar.vy);
    bugattiPeak = Math.max(bugattiPeak, speed);
    assert.ok(speed <= bugatti.maxSpeed + 1e-6, `Bugatti exceeded 390 km/h cap: ${speed}`);
  }
  assert.ok(bugattiPeak > jeep.maxSpeed * 1.4, `Expected Bugatti to surpass Jeep speed limit, got ${bugattiPeak}`);
});

test('holding gas starts slowly, builds speed gradually, and coasts when released', () => {
  const road = createRoadSampler('countryside');
  const vehicle = VEHICLES.jeep;
  const car = createInitialCarState(vehicle, road);
  const startX = car.x;

  // First 0.4s (24 frames): gentle launch
  for (let i = 0; i < 24; i++) {
    stepVehiclePhysics(
      car,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      vehicle,
      PARKOURS.countryside,
      road,
      1 / 60
    );
  }
  const earlyVx = car.vx;
  assert.ok(earlyVx > 15 && earlyVx < 160, `Expected gentle start speed, got ${earlyVx}`);

  // Next 1.6s (96 frames): picks up speed progressively
  for (let i = 0; i < 96; i++) {
    stepVehiclePhysics(
      car,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      vehicle,
      PARKOURS.countryside,
      road,
      1 / 60
    );
  }

  assert.ok(car.vx > earlyVx * 2.5, 'Expected vehicle to pick up speed progressively');
  assert.ok(car.x > startX + 350, 'Expected vehicle to drive forward significantly');
  assert.ok(car.maxDistanceM >= Math.floor(350 / PIXELS_PER_METER));
  assert.ok(car.fuel < car.maxFuel, 'Expected fuel to burn while driving');

  // Releasing gas should coast smoothly rather than stopping abruptly
  const releaseVx = car.vx;
  const releaseX = car.x;
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(
      car,
      { gas: false, brake: false, frontFlip: false, backFlip: false },
      vehicle,
      PARKOURS.countryside,
      road,
      1 / 60
    );
  }
  assert.ok(car.x > releaseX + 120, 'Expected vehicle to keep coasting forward after releasing gas');
  assert.ok(car.vx > releaseVx * 0.3, 'Expected vehicle to retain momentum while coasting');
});

test('separate backFlip and frontFlip controls rotate independently without Gas/Brake combos', () => {
  const road = createRoadSampler('moon');
  const vehicle = VEHICLES.dirtbike;

  // Holding gas or brake alone in air should not induce spin
  const carGas = createInitialCarState(vehicle, road);
  carGas.y -= 260;
  carGas.vx = 200;
  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(
      carGas,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      vehicle,
      PARKOURS.moon,
      road,
      1 / 60
    );
  }
  assert.ok(Math.abs(carGas.angle) < 0.15, 'Gas alone should not flip vehicle in air');

  const carBrake = createInitialCarState(vehicle, road);
  carBrake.y -= 260;
  carBrake.vx = 200;
  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(
      carBrake,
      { gas: false, brake: true, frontFlip: false, backFlip: false },
      vehicle,
      PARKOURS.moon,
      road,
      1 / 60
    );
  }
  assert.ok(Math.abs(carBrake.angle) < 0.15, 'Brake alone should not flip vehicle in air');

  const flatRoad = createRoadSampler('flat');

  // Standalone Backflip button rotates counter-clockwise without needing Brake
  const carBackflip = createInitialCarState(vehicle, flatRoad);
  carBackflip.y -= 280;
  carBackflip.vy = -120;
  carBackflip.vx = 200;

  let backflipAwarded = false;
  for (let i = 0; i < 260; i++) {
    const stillSpinning = Math.abs(carBackflip.cumulativeAirAngle) < Math.PI * 1.45;
    const res = stepVehiclePhysics(
      carBackflip,
      { gas: false, brake: false, frontFlip: false, backFlip: stillSpinning },
      vehicle,
      PARKOURS.lowgmoon,
      flatRoad,
      1 / 60
    );
    if (res.events.some((e) => e.type === 'backflip')) {
      backflipAwarded = true;
      break;
    }
  }
  assert.equal(backflipAwarded, true, 'Expected standalone Backflip button to award a backflip');
  assert.equal(carBackflip.crashed, false, 'Expected clean backflip landing');

  // Holding Gas alongside Backflip STILL rotates counter-clockwise (Gas no longer overrides to frontflip)
  const carBackflipWithGas = createInitialCarState(vehicle, flatRoad);
  carBackflipWithGas.y -= 280;
  carBackflipWithGas.vy = -120;
  carBackflipWithGas.vx = 200;
  let gasBackflipAwarded = false;
  for (let i = 0; i < 260; i++) {
    const stillSpinning = Math.abs(carBackflipWithGas.cumulativeAirAngle) < Math.PI * 1.45;
    const res = stepVehiclePhysics(
      carBackflipWithGas,
      { gas: true, brake: false, frontFlip: false, backFlip: stillSpinning },
      vehicle,
      PARKOURS.lowgmoon,
      flatRoad,
      1 / 60
    );
    if (res.events.some((e) => e.type === 'backflip')) {
      gasBackflipAwarded = true;
      break;
    }
  }
  assert.equal(gasBackflipAwarded, true, 'Expected Backflip + Gas to still perform a backflip');

  // Standalone Frontflip button rotates clockwise without needing Gas
  const carFrontflip = createInitialCarState(vehicle, flatRoad);
  carFrontflip.y -= 280;
  carFrontflip.vy = -120;
  carFrontflip.vx = 200;

  let frontflipAwarded = false;
  for (let i = 0; i < 260; i++) {
    const stillSpinning = Math.abs(carFrontflip.cumulativeAirAngle) < Math.PI * 1.45;
    const res = stepVehiclePhysics(
      carFrontflip,
      { gas: false, brake: false, frontFlip: stillSpinning, backFlip: false },
      vehicle,
      PARKOURS.lowgmoon,
      flatRoad,
      1 / 60
    );
    if (res.events.some((e) => e.type === 'frontflip')) {
      frontflipAwarded = true;
      break;
    }
  }
  assert.equal(frontflipAwarded, true, 'Expected standalone Frontflip button to award a frontflip');
  assert.equal(carFrontflip.crashed, false, 'Expected clean frontflip landing');

  // Holding Brake alongside Frontflip STILL rotates clockwise (Brake no longer overrides to backflip)
  const carFrontflipWithBrake = createInitialCarState(vehicle, flatRoad);
  carFrontflipWithBrake.y -= 280;
  carFrontflipWithBrake.vy = -120;
  carFrontflipWithBrake.vx = 200;
  let brakeFrontflipAwarded = false;
  for (let i = 0; i < 260; i++) {
    const stillSpinning = Math.abs(carFrontflipWithBrake.cumulativeAirAngle) < Math.PI * 1.45;
    const res = stepVehiclePhysics(
      carFrontflipWithBrake,
      { gas: false, brake: true, frontFlip: stillSpinning, backFlip: false },
      vehicle,
      PARKOURS.lowgmoon,
      flatRoad,
      1 / 60
    );
    if (res.events.some((e) => e.type === 'frontflip')) {
      brakeFrontflipAwarded = true;
      break;
    }
  }
  assert.equal(brakeFrontflipAwarded, true, 'Expected Frontflip + Brake to still perform a frontflip');
});

test('upgrade multipliers scale vehicle stats and shock proofer protects against rollover crashes', () => {
  const base = VEHICLES.jeep;
  const upgraded = getEffectiveVehicle(base, {
    engine: 3,
    suspension: 2,
    tires: 2,
    fuel: 4,
    shockProofer: 3,
  });
  assert.ok(upgraded.engineTorque > base.engineTorque);
  assert.equal(upgraded.maxSpeed, base.maxSpeed);
  assert.equal(upgraded.maxSpeedKmh, base.maxSpeedKmh);
  assert.ok(upgraded.suspensionStiffness > base.suspensionStiffness);
  assert.ok(upgraded.suspensionRest >= base.suspensionRest * 1.23);
  assert.ok(upgraded.suspensionDamping > base.suspensionDamping);
  assert.equal(upgraded.shockProoferLevel, 3);
  assert.ok(upgraded.tireGrip > base.tireGrip);
  assert.ok(upgraded.fuelCapacity > base.fuelCapacity);
  assert.equal(getUpgradeCost(0), 200);
  assert.equal(getUpgradeCost(1), 425);
  assert.equal(getUpgradeCost(4), 1100);
  assert.equal(getUpgradeCost(5), 0);

  // Upside-down head impact crashes normally (no shield points)
  const flatRoad = createRoadSampler('flat');
  const car = createInitialCarState(upgraded, flatRoad);
  const ground = flatRoad.sample(car.x);
  car.y = ground.y - 6;
  car.angle = Math.PI;
  car.vy = 180;
  stepVehiclePhysics(
    car,
    { gas: false, brake: false, frontFlip: false, backFlip: false },
    upgraded,
    PARKOURS.flat,
    flatRoad,
    1 / 60
  );
  assert.equal(car.crashed, true, 'Upside-down roof impact should result in a normal crash');
});

test('vehicle and road prices match exact progression and purchases deduct coins', () => {
  assert.deepEqual(
    VEHICLE_LIST.map((v) => v.price),
    [0, 10000, 10000, 20000, 50000, 60000, 70000, 150000, 175000, 0, 0]
  );
  assert.equal(PARKOURS.countryside.price, 0);
  assert.equal(PARKOURS.flat.price, 75000);
  assert.equal(PARKOURS.lowgmoon.name, 'Moon');
  assert.equal(PARKOURS.lowgmoon.price, 20000);
  assert.ok(PARKOURS.lowgmoon.gravity > 200 && PARKOURS.lowgmoon.gravity < PARKOURS.moon.gravity);

  // Ninja H2R and Turbo accelerate cleanly on Flat Highway without exceeding speed limits
  const flatRoad = createRoadSampler('flat');
  const h2rCar = createInitialCarState(VEHICLES.ninjah2r, flatRoad);
  for (let i = 0; i < 360; i++) {
    stepVehiclePhysics(
      h2rCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      VEHICLES.ninjah2r,
      PARKOURS.flat,
      flatRoad,
      1 / 60
    );
    assert.equal(h2rCar.crashed, false, 'Ninja H2R should not crash from holding gas on flat road');
    assert.ok(Math.hypot(h2rCar.vx, h2rCar.vy) <= VEHICLES.ninjah2r.maxSpeed + 1e-6);
  }
  assert.ok(h2rCar.vx > VEHICLES.bugatti.maxSpeed * 0.9, 'Expected Ninja H2R to reach high superbike speed');

  const turboCar = createInitialCarState(VEHICLES.turbo, flatRoad);
  for (let i = 0; i < 360; i++) {
    stepVehiclePhysics(
      turboCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      VEHICLES.turbo,
      PARKOURS.flat,
      flatRoad,
      1 / 60
    );
    assert.equal(turboCar.crashed, false);
    assert.ok(Math.hypot(turboCar.vx, turboCar.vy) <= VEHICLES.turbo.maxSpeed + 1e-6);
  }
  assert.ok(turboCar.vx > VEHICLES.ninjah2r.maxSpeed, 'Expected Turbo to surpass 450 km/h');

  const hyperCar = createInitialCarState(VEHICLES.hyper, flatRoad);
  for (let i = 0; i < 360; i++) {
    stepVehiclePhysics(
      hyperCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      VEHICLES.hyper,
      PARKOURS.flat,
      flatRoad,
      1 / 60
    );
    assert.equal(hyperCar.crashed, false, 'Hyper should accelerate cleanly without crashing');
    assert.ok(Math.hypot(hyperCar.vx, hyperCar.vy) <= VEHICLES.hyper.maxSpeed + 1e-6);
  }
  assert.ok(hyperCar.vx > VEHICLES.turbo.maxSpeed * 1.35, 'Expected Hyper to surpass Turbo substantially toward 1050 km/h');

  const ultraHyperCar = createInitialCarState(VEHICLES.ultrahyper, flatRoad);
  for (let i = 0; i < 480; i++) {
    stepVehiclePhysics(
      ultraHyperCar,
      { gas: true, brake: false, frontFlip: false, backFlip: false },
      VEHICLES.ultrahyper,
      PARKOURS.flat,
      flatRoad,
      1 / 60
    );
    assert.equal(ultraHyperCar.crashed, false, 'Ultra Hyper should accelerate cleanly without crashing');
    assert.ok(Math.hypot(ultraHyperCar.vx, ultraHyperCar.vy) <= VEHICLES.ultrahyper.maxSpeed + 1e-6);
  }
  assert.ok(ultraHyperCar.vx > VEHICLES.hyper.maxSpeed * 1.5, 'Expected Ultra Hyper to exceed 1575 km/h toward 2050 km/h');

  // Cannot buy locked cars (including Turbo & Moon) or Flat Highway without enough coins
  const poor = structuredClone(DEFAULT_SAVE);
  const failedCar = purchaseVehicle(poor, 'dirtbike');
  assert.equal(failedCar.unlocked, false);
  assert.equal(failedCar.nextSave.totalCoins, poor.totalCoins);
  assert.equal(failedCar.nextSave.selectedVehicle, 'jeep');

  const failedTurbo = purchaseVehicle(poor, 'turbo');
  assert.equal(failedTurbo.unlocked, false);
  assert.equal(failedTurbo.nextSave.totalCoins, poor.totalCoins);
  assert.equal(failedTurbo.nextSave.selectedVehicle, 'jeep');

  const failedMoon = purchaseParkour(poor, 'lowgmoon');
  assert.equal(failedMoon.unlocked, false);
  assert.equal(failedMoon.nextSave.totalCoins, poor.totalCoins);
  assert.equal(failedMoon.nextSave.selectedParkour, 'countryside');

  const failedMap = purchaseParkour(poor, 'flat');
  assert.equal(failedMap.unlocked, false);
  assert.equal(failedMap.nextSave.selectedParkour, 'countryside');

  const freeHyper = purchaseVehicle(poor, 'hyper');
  assert.equal(freeHyper.unlocked, true);
  assert.equal(freeHyper.nextSave.totalCoins, poor.totalCoins);
  assert.equal(freeHyper.nextSave.selectedVehicle, 'hyper');

  const freeUltraHyper = purchaseVehicle(poor, 'ultrahyper');
  assert.equal(freeUltraHyper.unlocked, true);
  assert.equal(freeUltraHyper.nextSave.totalCoins, poor.totalCoins);
  assert.equal(freeUltraHyper.nextSave.selectedVehicle, 'ultrahyper');

  // Can unlock paid cars & maps (Turbo 175k, Moon 20k, Flat Highway 75k) with sufficient coins
  const rich = { ...structuredClone(DEFAULT_SAVE), totalCoins: 250000 };
  const boughtCar = purchaseVehicle(rich, 'ninjah2r');
  assert.equal(boughtCar.unlocked, true);
  assert.equal(boughtCar.nextSave.totalCoins, 100000);
  assert.equal(boughtCar.nextSave.selectedVehicle, 'ninjah2r');
  assert.ok(boughtCar.nextSave.unlockedVehicles.includes('ninjah2r'));

  const boughtTurbo = purchaseVehicle(rich, 'turbo');
  assert.equal(boughtTurbo.unlocked, true);
  assert.equal(boughtTurbo.nextSave.totalCoins, 75000);
  assert.equal(boughtTurbo.nextSave.selectedVehicle, 'turbo');
  assert.ok(boughtTurbo.nextSave.unlockedVehicles.includes('turbo'));

  const boughtMoon = purchaseParkour(rich, 'lowgmoon');
  assert.equal(boughtMoon.unlocked, true);
  assert.equal(boughtMoon.nextSave.totalCoins, 230000);
  assert.equal(boughtMoon.nextSave.selectedParkour, 'lowgmoon');
  assert.ok(boughtMoon.nextSave.unlockedParkours.includes('lowgmoon'));

  const boughtFlat = purchaseParkour({ ...rich, totalCoins: 80000 }, 'flat');
  assert.equal(boughtFlat.unlocked, true);
  assert.equal(boughtFlat.nextSave.totalCoins, 5000);
  assert.equal(boughtFlat.nextSave.selectedParkour, 'flat');
  assert.ok(boughtFlat.nextSave.unlockedParkours.includes('flat'));
});

test('legacy saves without paidTurboMoonMigrated re-lock Turbo and Moon until purchased', async () => {
  const { loadSaveData } = await import('./storage');
  const store = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  store.set(
    'ridge_runner_save_v1',
    JSON.stringify({
      totalCoins: 250000,
      selectedVehicle: 'turbo',
      selectedParkour: 'lowgmoon',
      unlockedVehicles: ['jeep', 'turbo'],
      unlockedParkours: ['countryside', 'canyon', 'glacier', 'moon', 'lowgmoon'],
    })
  );

  const migrated = loadSaveData();
  assert.equal(migrated.paidTurboMoonMigrated, true);
  assert.equal(migrated.unlockedVehicles.includes('turbo'), false);
  assert.equal(migrated.unlockedParkours.includes('lowgmoon'), false);
  assert.equal(migrated.selectedVehicle, 'jeep');
  assert.equal(migrated.selectedParkour, 'countryside');

  const boughtTurbo = purchaseVehicle(migrated, 'turbo');
  const boughtMoon = purchaseParkour(boughtTurbo.nextSave, 'lowgmoon');
  store.set('ridge_runner_save_v1', JSON.stringify(boughtMoon.nextSave));

  const reloaded = loadSaveData();
  assert.equal(reloaded.unlockedVehicles.includes('turbo'), true);
  assert.equal(reloaded.unlockedParkours.includes('lowgmoon'), true);
  assert.equal(reloaded.selectedVehicle, 'turbo');
  assert.equal(reloaded.selectedParkour, 'lowgmoon');
});

test('high-speed braking engages Shock Proofer anti-flip absorption across cars without flipping', () => {
  for (const vId of ['jeep', 'ninjah2r', 'turbo', 'hyper', 'ultrahyper'] as const) {
    for (const pId of ['flat', 'countryside'] as const) {
      const road = createRoadSampler(pId);
      const base = VEHICLES[vId];
      const vehicle = getEffectiveVehicle(base, {
        engine: 2,
        suspension: 2,
        tires: 2,
        fuel: 2,
        shockProofer: 3,
      });
      const car = createInitialCarState(vehicle, road);

      // Accelerate to high speed
      for (let i = 0; i < 180; i++) {
        stepVehiclePhysics(
          car,
          { gas: true, brake: false, frontFlip: false, backFlip: false },
          vehicle,
          PARKOURS[pId],
          road,
          1 / 60
        );
      }
      const peakVx = car.vx;
      assert.ok(peakVx > 400, `${vId} on ${pId} should reach high speed before braking`);

      // Slam brakes at high speed without flip button
      let maxAbsAngle = 0;
      let sawBrakeShock = false;
      for (let i = 0; i < 150; i++) {
        stepVehiclePhysics(
          car,
          { gas: false, brake: true, frontFlip: false, backFlip: false },
          vehicle,
          PARKOURS[pId],
          road,
          1 / 60
        );
        maxAbsAngle = Math.max(maxAbsAngle, Math.abs(car.angle));
        if (car.brakeShockTimer > 0) sawBrakeShock = true;
      }

      assert.equal(car.crashed, false, `${vId} on ${pId} should not crash when braking from high speed`);
      assert.equal(sawBrakeShock, true, `${vId} on ${pId} should engage brake shock absorption`);
      assert.ok(
        maxAbsAngle < Math.PI * 0.48,
        `${vId} on ${pId} tilted too far (${maxAbsAngle.toFixed(2)} rad) during high-speed braking`
      );
      assert.ok(car.vx < peakVx * 0.35, `${vId} on ${pId} should decelerate strongly while braking`);
    }
  }
});

test('shop sells 500 Diamonds per $1 USD and converts 10 Diamonds into $100 Game Dollars', () => {
  const starterPack = DIAMOND_PACKS.find((p) => p.diamonds === 500 && p.usdPrice === 1);
  assert.ok(starterPack, 'Expected 500 Diamonds for $1 USD pack');

  const unitCashPack = DOLLAR_PACKS.find((p) => p.gameDollars === 100 && p.diamondCost === 10);
  assert.ok(unitCashPack, 'Expected $100 Game Dollars for 10 Diamonds pack');

  // Cannot convert Diamonds to Game Dollars without enough Diamonds
  const emptySave = structuredClone(DEFAULT_SAVE);
  const failExchange = exchangeDiamondsForDollars(emptySave, unitCashPack.id);
  assert.equal(failExchange.bought, false);
  assert.equal(failExchange.nextSave.totalDiamonds, 0);
  assert.equal(failExchange.nextSave.totalCoins, DEFAULT_SAVE.totalCoins);

  // Unknown pack cannot credit diamonds
  const invalidCredit = creditVerifiedDiamondPack(emptySave, 'fake_pack');
  assert.equal(invalidCredit.credited, false);
  assert.equal(invalidCredit.nextSave.totalDiamonds, 0);

  // Server-verified Stripe payment credits 500 Diamonds ($1 USD)
  const afterDia = creditVerifiedDiamondPack(emptySave, starterPack.id);
  assert.equal(afterDia.credited, true);
  assert.equal(afterDia.nextSave.totalDiamonds, 500);

  // Exchange 10 Diamonds for $100 Game Dollars
  const afterCash = exchangeDiamondsForDollars(afterDia.nextSave, unitCashPack.id);
  assert.equal(afterCash.bought, true);
  assert.equal(afterCash.nextSave.totalDiamonds, 490);
  assert.equal(afterCash.nextSave.totalCoins, DEFAULT_SAVE.totalCoins + 100);
});

test('multi-country payment apps and localized pricing resolve accurately across regions', () => {
  assert.ok(COUNTRY_REGIONS.length >= 18, 'Expected global + regional country options');

  const starterPack = DIAMOND_PACKS[0];
  assert.equal(starterPack.usdPrice, 1);

  const globalRegion = findCountryRegion('GLOBAL');
  assert.equal(getLocalizedPackPrice(starterPack, globalRegion).displayPrice, '$1.00 USD');
  assert.equal(getLocalizedPackPrice(starterPack, globalRegion).unitAmount, 100);

  const pkRegion = findCountryRegion('PK');
  assert.equal(getLocalizedPackPrice(starterPack, pkRegion).currency, 'pkr');
  assert.equal(getLocalizedPackPrice(starterPack, pkRegion).unitAmount, 28000);
  assert.equal(getLocalizedPackPrice(starterPack, pkRegion).displayPrice, 'Rs 280 PKR');

  const inRegion = findCountryRegion('IN');
  const inApps = getPaymentAppsForCountry('IN').map((a) => a.id);
  assert.ok(inApps.includes('upi') && inApps.includes('google_pay'));
  assert.equal(getLocalizedPackPrice(starterPack, inRegion).displayPrice, '₹85 INR');

  const jpRegion = findCountryRegion('JP');
  const jpPrice = getLocalizedPackPrice(starterPack, jpRegion);
  assert.equal(jpPrice.currency, 'jpy');
  assert.equal(jpPrice.unitAmount, 155);
  assert.equal(jpPrice.displayPrice, '¥155 JPY');

  const cnApps = getPaymentAppsForCountry('CN').map((a) => a.id);
  assert.ok(cnApps.includes('alipay') && cnApps.includes('wechat_pay'));

  const brApps = getPaymentAppsForCountry('BR').map((a) => a.id);
  assert.ok(brApps.includes('pix'));

  const euApps = getPaymentAppsForCountry('EU').map((a) => a.id);
  assert.ok(euApps.includes('ideal') && euApps.includes('bancontact') && euApps.includes('paypal'));

  const usApps = getPaymentAppsForCountry('US').map((a) => a.id);
  assert.ok(usApps.includes('cashapp') && usApps.includes('amazon_pay') && usApps.includes('apple_pay'));

  const plApps = getPaymentAppsForCountry('PL').map((a) => a.id);
  assert.ok(plApps.includes('blik') && plApps.includes('p24'));

  // Disallowed app for a region safely falls back to 'auto'
  assert.equal(findPaymentApp('pix', pkRegion).id, 'auto');
  assert.equal(findPaymentApp('upi', inRegion).id, 'upi');
});

test('local leaderboard tracks top 5 distances per parkour map with target goals and legacy migration', async () => {
  let save = structuredClone(DEFAULT_SAVE);

  // Zero-distance non-starts should not clutter leaderboard
  const zeroRun = recordLeaderboardRun(save, {
    parkourId: 'countryside',
    vehicleId: 'jeep',
    distanceM: 0,
    flipsCount: 0,
    achievedAt: 1000,
  });
  assert.equal(zeroRun.rank, null);
  assert.equal(zeroRun.nextSave.leaderboard.countryside.length, 0);

  // Insert 6 runs on countryside with varying distances
  const runs = [
    { vehicleId: 'jeep' as const, distanceM: 120, flipsCount: 0, achievedAt: 1001 },
    { vehicleId: 'buggy' as const, distanceM: 450, flipsCount: 2, achievedAt: 1002 },
    { vehicleId: 'bmw' as const, distanceM: 310, flipsCount: 1, achievedAt: 1003 },
    { vehicleId: 'turbo' as const, distanceM: 880, flipsCount: 4, achievedAt: 1004 },
    { vehicleId: 'hyper' as const, distanceM: 640, flipsCount: 3, achievedAt: 1005 },
    { vehicleId: 'dirtbike' as const, distanceM: 200, flipsCount: 5, achievedAt: 1006 },
  ];

  for (const r of runs) {
    const res = recordLeaderboardRun(save, { parkourId: 'countryside', ...r });
    save = res.nextSave;
  }

  // Should retain strictly the top 5 sorted descending
  const board = save.leaderboard.countryside;
  assert.equal(board.length, 5);
  assert.deepEqual(
    board.map((e) => e.distanceM),
    [880, 640, 450, 310, 200]
  );
  assert.equal(save.bestDistances.countryside, 880);

  // Run lower than #5 (200m) does not enter top 5
  const missRes = recordLeaderboardRun(save, {
    parkourId: 'countryside',
    vehicleId: 'jeep',
    distanceM: 150,
    flipsCount: 1,
    achievedAt: 1007,
  });
  assert.equal(missRes.rank, null);
  assert.equal(missRes.isNewBest, false);
  assert.equal(missRes.nextSave.leaderboard.countryside.length, 5);

  // Map isolation: canyon remains unaffected and accepts its own #1 run
  assert.equal(save.leaderboard.canyon.length, 0);
  const canyonFirst = recordLeaderboardRun(save, {
    parkourId: 'canyon',
    vehicleId: 'bugatti',
    distanceM: 520,
    flipsCount: 2,
    achievedAt: 1008,
  });
  assert.equal(canyonFirst.rank, 1);
  assert.equal(canyonFirst.isNewBest, true);
  save = canyonFirst.nextSave;
  assert.equal(save.leaderboard.canyon.length, 1);

  // Next target progression walks #5 -> #4 -> ... -> #1 -> null
  assert.deepEqual(getNextTargetToBeat(board, 50), {
    targetDistanceM: 200,
    targetRank: 5,
    remainingM: 150,
  });
  assert.deepEqual(getNextTargetToBeat(board, 310), {
    targetDistanceM: 450,
    targetRank: 3,
    remainingM: 140,
  });
  assert.deepEqual(getNextTargetToBeat(board, 800), {
    targetDistanceM: 880,
    targetRank: 1,
    remainingM: 80,
  });
  assert.equal(getNextTargetToBeat(board, 900), null);

  const summary = getCourseGoalSummary(board);
  assert.equal(summary.topRecordM, 880);
  assert.equal(summary.topFiveCutoffM, 200);
  assert.equal(summary.entryCount, 5);

  // Clear only countryside map
  const cleared = clearParkourLeaderboard(save, 'countryside');
  assert.equal(cleared.leaderboard.countryside.length, 0);
  assert.equal(cleared.bestDistances.countryside, 0);
  assert.equal(cleared.leaderboard.canyon.length, 1);

  // Legacy save with bestDistances > 0 seeds rank #1 cleanly upon load
  const { loadSaveData } = await import('./storage');
  const store = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  store.set(
    'ridge_runner_save_v1',
    JSON.stringify({
      selectedVehicle: 'jeep',
      selectedParkour: 'countryside',
      bestDistances: { glacier: 735 },
      paidTurboMoonMigrated: true,
    })
  );
  const loaded = loadSaveData();
  assert.equal(loaded.leaderboard.glacier.length, 1);
  assert.equal(loaded.leaderboard.glacier[0].distanceM, 735);
});

test('getHeightFromRoadM measures 0m on the road and tracks vertical height in meters when airborne', () => {
  const flatRoad = createRoadSampler('flat');
  const vehicle = VEHICLES.jeep;
  const car = createInitialCarState(vehicle, flatRoad);

  // Settle on road
  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(car, { gas: false, brake: false, frontFlip: false, backFlip: false }, vehicle, PARKOURS.flat, flatRoad, 1 / 60);
  }
  assert.equal(getHeightFromRoadM(car, vehicle, flatRoad), 0);

  // Lift car cleanly 180px (10m) into the air
  const dropPx = 10 * PIXELS_PER_METER;
  car.y -= dropPx;
  car.vy = 0;
  stepVehiclePhysics(car, { gas: false, brake: false, frontFlip: false, backFlip: false }, vehicle, PARKOURS.flat, flatRoad, 1 / 60);

  const airborneHeight = getHeightFromRoadM(car, vehicle, flatRoad);
  assert.ok(airborneHeight >= 8.5 && airborneHeight <= 11.5, `Expected ~10m clearance above road, got ${airborneHeight}m`);

  // Higher launch (~25m)
  car.y -= 15 * PIXELS_PER_METER;
  stepVehiclePhysics(car, { gas: false, brake: false, frontFlip: false, backFlip: false }, vehicle, PARKOURS.flat, flatRoad, 1 / 60);
  const highAirborneHeight = getHeightFromRoadM(car, vehicle, flatRoad);
  assert.ok(highAirborneHeight > airborneHeight + 10, `Expected much higher altitude reading, got ${highAirborneHeight}m`);
});

test('one full tank or fuel refill drains to empty in 15 seconds of driving across all 11 vehicles', () => {
  const flatRoad = createRoadSampler('flat');
  const cleanRoad = {
    ...flatRoad,
    getPickupsInRange: () => [],
  };

  for (const vehicle of VEHICLE_LIST) {
    assert.ok(
      Math.abs(vehicle.fuelCapacity / vehicle.fuelBurnRate - 15) < 1e-6,
      `${vehicle.id} should have exact 15s base fuel duration`
    );

    const car = createInitialCarState(vehicle, cleanRoad);
    // 14.5 seconds (870 frames at 60fps): fuel still remaining
    for (let i = 0; i < 870; i++) {
      stepVehiclePhysics(
        car,
        { gas: true, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.ok(car.fuel > 0, `${vehicle.id} ran out of fuel before 15s (${car.fuel})`);

    // Finish the 15 seconds: completely empty
    for (let i = 0; i < 31; i++) {
      stepVehiclePhysics(
        car,
        { gas: true, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.equal(car.fuel, 0, `${vehicle.id} should finish full fuel tank at 15s`);

    // A fuel refill restores full tank and also lasts 15s
    const refillCar = createInitialCarState(vehicle, cleanRoad);
    refillCar.fuel = refillCar.maxFuel * 0.25;
    refillCar.fuel = refillCar.maxFuel;
    for (let i = 0; i < 870; i++) {
      stepVehiclePhysics(
        refillCar,
        { gas: true, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.ok(refillCar.fuel > 0, `${vehicle.id} refill should last past 14.5s`);
    for (let i = 0; i < 31; i++) {
      stepVehiclePhysics(
        refillCar,
        { gas: true, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.equal(refillCar.fuel, 0, `${vehicle.id} refill should finish at 15s`);

    // Standing completely still (no gas or brake) ALSO finishes fuel in 15s -> Out of Fuel
    const stillCar = createInitialCarState(vehicle, cleanRoad);
    for (let i = 0; i < 870; i++) {
      stepVehiclePhysics(
        stillCar,
        { gas: false, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.ok(stillCar.fuel > 0, `${vehicle.id} idle fuel should last past 14.5s`);
    assert.equal(stillCar.crashed, false, `${vehicle.id} idle should not out-of-fuel before 15s`);
    for (let i = 0; i < 31; i++) {
      stepVehiclePhysics(
        stillCar,
        { gas: false, brake: false, frontFlip: false, backFlip: false },
        vehicle,
        PARKOURS.flat,
        cleanRoad,
        1 / 60
      );
    }
    assert.equal(stillCar.fuel, 0, `${vehicle.id} standing still should finish fuel at 15s`);
    assert.equal(stillCar.crashed, true, `${vehicle.id} standing still should trigger out-of-fuel at 15s`);
    assert.equal(stillCar.crashReason, 'fuel');
  }
});

test('resetSaveData clears coins, diamonds, upgrades, unlocks, and leaderboards to a fresh start', async () => {
  const { loadSaveData, persistSaveData, resetSaveData } = await import('./storage');
  const store = new Map<string, string>();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  let dirty = structuredClone(DEFAULT_SAVE);
  dirty.totalCoins = 999999;
  dirty.totalDiamonds = 2500;
  dirty.selectedVehicle = 'turbo';
  dirty.unlockedVehicles.push('turbo');
  dirty.upgrades.turbo.engine = 4;
  dirty.bestDistances.countryside = 1420;
  dirty = recordLeaderboardRun(dirty, {
    parkourId: 'countryside',
    vehicleId: 'turbo',
    distanceM: 1420,
    flipsCount: 5,
    achievedAt: 12345,
  }).nextSave;
  persistSaveData(dirty);

  const reset = resetSaveData();
  assert.deepEqual(reset, DEFAULT_SAVE);

  const reloaded = loadSaveData();
  assert.equal(reloaded.totalCoins, DEFAULT_SAVE.totalCoins);
  assert.equal(reloaded.totalDiamonds, 0);
  assert.equal(reloaded.selectedVehicle, 'jeep');
  assert.equal(reloaded.upgrades.turbo.engine, 0);
  assert.equal(reloaded.bestDistances.countryside, 0);
  assert.equal(reloaded.leaderboard.countryside.length, 0);
});

