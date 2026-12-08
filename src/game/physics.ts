import { PIXELS_PER_METER, RoadSampler } from './terrain';
import {
  CarState,
  InputState,
  ParkourConfig,
  StuntEvent,
  VehicleConfig,
  WheelState,
} from './types';

function makeWheel(x: number, y: number): WheelState {
  return {
    compression: 0,
    prevCompression: 0,
    grounded: false,
    spinAngle: 0,
    worldX: x,
    worldY: y,
    contactX: x,
    contactY: y,
    normalX: 0,
    normalY: -1,
  };
}

export function createInitialCarState(
  vehicle: VehicleConfig,
  road: RoadSampler
): CarState {
  const startX = 120;
  const g = road.sample(startX);
  const startY =
    g.y - vehicle.wheelRadius - vehicle.suspensionRest * 0.72 - vehicle.wheelMountY;

  const halfWB = vehicle.wheelBase * 0.5;
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    rearWheel: makeWheel(startX - halfWB, startY + vehicle.wheelMountY),
    frontWheel: makeWheel(startX + halfWB, startY + vehicle.wheelMountY),
    fuel: vehicle.fuelCapacity,
    maxFuel: vehicle.fuelCapacity,
    distancePx: 0,
    maxDistanceM: 0,
    coinsEarned: 0,
    flipsCount: 0,
    airborneTime: 0,
    cumulativeAirAngle: 0,
    wasAirborne: false,
    rpm: 0,
    throttleLevel: 0,
    crashed: false,
    crashReason: null,
    lastImpactIntensity: 0,
    boostTimer: 0,
    brakeShockTimer: 0,
  };
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export interface StepResult {
  events: StuntEvent[];
  impactIntensity: number;
}

export function getHeightFromRoadM(
  state: CarState,
  vehicle: VehicleConfig,
  road: RoadSampler
): number {
  if (state.rearWheel.grounded || state.frontWheel.grounded) {
    return 0;
  }
  const rearGapPx =
    road.sample(state.rearWheel.worldX).y - (state.rearWheel.worldY + vehicle.wheelRadius);
  const frontGapPx =
    road.sample(state.frontWheel.worldX).y - (state.frontWheel.worldY + vehicle.wheelRadius);
  const centerGapPx =
    road.sample(state.x).y - (state.y + vehicle.wheelRadius);

  const clearancePx = Math.max(0, Math.min(rearGapPx, frontGapPx, centerGapPx));
  if (clearancePx < 3) return 0;
  return Math.round((clearancePx / PIXELS_PER_METER) * 10) / 10;
}

export function stepVehiclePhysics(
  state: CarState,
  input: InputState,
  vehicle: VehicleConfig,
  parkour: ParkourConfig,
  road: RoadSampler,
  rawDt: number,
  fuelRawDt?: number
): StepResult {
  const dt = Math.min(rawDt, 0.05);
  const events: StuntEvent[] = [];
  let maxImpact = 0;

  if (state.crashed) {
    return { events, impactIntensity: 0 };
  }

  // Smooth progressive throttle ramp so vehicle launches gently and picks up speed gradually
  if (input.gas && state.fuel > 0) {
    state.throttleLevel = Math.min(1, state.throttleLevel + dt * 0.72);
  } else {
    state.throttleLevel = Math.max(0, state.throttleLevel - dt * 1.8);
  }

  const subSteps = Math.hypot(state.vx, state.vy) > 4500 ? 12 : 6;
  const subDt = dt / subSteps;
  const halfWB = vehicle.wheelBase * 0.5;
  const I = vehicle.mass * (halfWB * halfWB * 0.95); // moment of inertia

  for (let s = 0; s < subSteps; s++) {
    const cos = Math.cos(state.angle);
    const sin = Math.sin(state.angle);

    // Total forces & torque on chassis
    let fx = 0;
    let fy = vehicle.mass * parkour.gravity;
    let torque = 0;

    // Gentle air drag
    fx -= state.vx * parkour.airDrag * vehicle.mass;
    fy -= state.vy * parkour.airDrag * vehicle.mass;

    const wheelSpecs = [
      { wheel: state.rearWheel, localX: -halfWB, isDrive: true },
      {
        wheel: state.frontWheel,
        localX: halfWB,
        isDrive: vehicle.id !== 'dirtbike' && vehicle.id !== 'ninjah2r',
      },
    ];

    let groundedCount = 0;

    for (let w = 0; w < 2; w++) {
      const { wheel, localX, isDrive } = wheelSpecs[w];
      const localY = vehicle.wheelMountY;

      // Mount point in world space
      const mountX = state.x + localX * cos - localY * sin;
      const mountY = state.y + localX * sin + localY * cos;

      // Suspension extends along chassis downward normal (-sin, cos)
      const downX = -sin;
      const downY = cos;

      const maxWheelX = mountX + downX * vehicle.suspensionRest;
      const maxWheelY = mountY + downY * vehicle.suspensionRest;

      const ground = road.sample(maxWheelX);
      const wheelBottomY = maxWheelY + vehicle.wheelRadius;
      const penetration = wheelBottomY - ground.y;

      wheel.prevCompression = wheel.compression;
      wheel.normalX = ground.nx;
      wheel.normalY = ground.ny;

      if (penetration > 0) {
        wheel.grounded = true;
        groundedCount++;
        const clampedComp = Math.min(vehicle.suspensionRest * 1.35, penetration);
        wheel.compression = clampedComp;

        // Place visual wheel on road surface
        const travel = Math.max(0, vehicle.suspensionRest - clampedComp);
        wheel.worldX = mountX + downX * travel;
        wheel.worldY = mountY + downY * travel;
        wheel.contactX = wheel.worldX;
        wheel.contactY = ground.y;

        // Velocity at wheel mount point
        const rx = mountX - state.x;
        const ry = mountY - state.y;
        const vMountX = state.vx - state.omega * ry;
        const vMountY = state.vy + state.omega * rx;

        // Relative velocity along road normal (positive when compressing into road)
        const vNormal = -(vMountX * ground.nx + vMountY * ground.ny);

        const shockLvl = vehicle.shockProoferLevel ?? 0;
        if (!wheel.prevCompression && vNormal > 120) {
          const shockReduction = 1 - Math.min(0.6, shockLvl * 0.1);
          maxImpact = Math.max(
            maxImpact,
            Math.min(1, ((vNormal - 120) / 420) * shockReduction)
          );
          if (vNormal > 220) {
            state.omega *= Math.max(0.75, 0.94 - shockLvl * 0.035);
          }
        }

        // Spring + Damper + High-Quality Shock Proofer Hydraulic Cushioning (extra front-tyre landing & brake-dive support)
        const frontBias = w === 1 ? 1.25 : 1.0;
        const isBrakingFast = input.brake && state.fuel > 0 && state.vx > 180;
        const brakeFrontCushion =
          w === 1 && isBrakingFast
            ? Math.min(1, clampedComp / Math.max(4, vehicle.suspensionRest)) * (160 + shockLvl * 140)
            : 0;
        const hydraulicBuffer =
          (vNormal > 180 ? (vNormal - 180) * (1.2 + shockLvl * 2.8) * frontBias : 0) +
          brakeFrontCushion;
        const springF =
          clampedComp * vehicle.suspensionStiffness +
          vNormal * vehicle.suspensionDamping +
          hydraulicBuffer;
        const normalF = Math.max(0, springF);

        // Softened progressive bottom-out stop scaled by Shock Proofer level
        const bottomOutRate = 700 * Math.max(0.32, 1 - shockLvl * 0.12);
        const bottomOut =
          penetration > vehicle.suspensionRest
            ? (penetration - vehicle.suspensionRest) * bottomOutRate
            : 0;

        const totalNormalF = normalF + bottomOut;
        const fnx = ground.nx * totalNormalF;
        const fny = ground.ny * totalNormalF;
        fx += fnx;
        fy += fny;
        torque += rx * fny - ry * fnx;

        // Tangent direction pointing right along terrain
        const tx = -ground.ny;
        const ty = ground.nx;
        const vTangential = vMountX * tx + vMountY * ty;

        // Drive / Brake force
        const hasFuel = state.fuel > 0;
        const boostFactor = state.boostTimer > 0 ? 1.35 : 1.0;
        let driveF = 0;

        let isBrakingForward = false;
        if (input.gas && hasFuel && isDrive) {
          if (vTangential < vehicle.maxSpeed) {
            const speedRatio = Math.max(0, Math.min(1, vTangential / vehicle.maxSpeed));
            const torqueCurve = Math.max(0.34, 1 - speedRatio * 0.66);
            const launchCurve = 0.1 + 0.9 * Math.pow(state.throttleLevel, 1.3);
            driveF =
              vehicle.engineTorque *
              torqueCurve *
              launchCurve *
              boostFactor *
              parkour.surfaceGrip *
              vehicle.tireGrip *
              (vehicle.id === 'dirtbike' || vehicle.id === 'ninjah2r' ? 0.96 : 0.49);
          } else {
            driveF = - (vTangential - vehicle.maxSpeed) * vehicle.mass * 8;
          }
        } else if (input.brake && hasFuel) {
          if (vTangential > 35) {
            // Progressive ABS braking scaled smoothly for high-speed stability
            isBrakingForward = true;
            const absGrip = Math.min(1.4, parkour.surfaceGrip);
            const speedBrakeBoost = 1 + Math.min(0.85, vTangential / 4200);
            const brakeStrength = Math.min(vehicle.engineTorque * 1.15, 1650 * vehicle.mass);
            driveF = -brakeStrength * speedBrakeBoost * absGrip;
          } else {
            // Reverse
            const revRatio = Math.max(0, Math.min(1, -vTangential / (vehicle.maxSpeed * 0.45)));
            driveF = -vehicle.engineTorque * 0.58 * (1 - revRatio * 0.85) * parkour.surfaceGrip;
          }
        } else {
          // Gentle coasting rolling resistance so vehicle keeps momentum and slows gradually
          const viscousDrag = -vTangential * parkour.rollingDrag * vehicle.mass * 0.85;
          const tireFriction = -Math.tanh(vTangential / 18) * 22 * vehicle.mass;
          driveF = viscousDrag + tireFriction;
        }

        const ftx = tx * driveF;
        const fty = ty * driveF;
        fx += ftx;
        fy += fty;
        // Shock Proofer anti-dive / anti-squat suspension geometry prevents braking or acceleration from flipping the car
        const isAccelerating = input.gas && hasFuel && isDrive && driveF > 0;
        const pitchArmScale = isBrakingForward
          ? Math.max(0.02, 0.12 - shockLvl * 0.02)
          : isAccelerating
          ? Math.max(0.12, 0.34 - shockLvl * 0.03)
          : 1.0;
        torque += rx * fty - ry * pitchArmScale * ftx;

        // Spin wheel visually according to tangential velocity (plus extra spin on throttle)
        const targetSpinSpeed =
          vTangential / vehicle.wheelRadius +
          (input.gas && hasFuel ? 8 : input.brake && hasFuel ? -6 : 0);
        wheel.spinAngle += targetSpinSpeed * subDt;
      } else {
        wheel.grounded = false;
        wheel.compression = Math.max(0, wheel.compression - subDt * 60);
        wheel.worldX = maxWheelX;
        wheel.worldY = maxWheelY;
        if (input.gas && state.fuel > 0) {
          wheel.spinAngle += 22 * subDt;
        } else if (input.brake && state.fuel > 0) {
          wheel.spinAngle -= 14 * subDt;
        }
      }
    }

    // Independent air pitch control (no Gas/Brake combos):
    // Frontflip button -> clockwise +torque
    // Backflip button  -> counter-clockwise -torque
    if (groundedCount === 0) {
      if (input.frontFlip && !input.backFlip) {
        torque += vehicle.airControlTorque * I * 3.4;
      } else if (input.backFlip && !input.frontFlip) {
        torque -= vehicle.airControlTorque * I * 3.4;
      }
    }

    // Integrate linear & angular motion
    state.vx += (fx / vehicle.mass) * subDt;
    state.vy += (fy / vehicle.mass) * subDt;

    // Enforce vehicle speed limit governor
    const curSpeed = Math.hypot(state.vx, state.vy);
    if (curSpeed > vehicle.maxSpeed) {
      const capScale = vehicle.maxSpeed / curSpeed;
      state.vx *= capScale;
      state.vy *= capScale;
    }

    const isFlipping = input.frontFlip || input.backFlip;

    // Active Shock Proofer Anti-Flip Brake Stabilizer (keeps chassis flat & absorbs shock when braking fast)
    if (input.brake && !isFlipping && state.fuel > 0 && state.vx > 110) {
      const shockLvl = vehicle.shockProoferLevel ?? 0;
      state.brakeShockTimer = 0.22;
      if (groundedCount > 0) {
        const centerGround = road.sample(state.x);
        const roadSlopeAng = Math.atan(centerGround.slope);
        const relPitch = normalizeAngle(state.angle - roadSlopeAng);
        torque -= relPitch * (22 + shockLvl * 9) * I;
        torque -= state.omega * (10 + shockLvl * 4) * I;
      } else {
        const absTilt = normalizeAngle(state.angle);
        torque -= absTilt * (8 + shockLvl * 3.5) * I;
        torque -= state.omega * (6 + shockLvl * 2.5) * I;
      }
    } else if (input.gas && !isFlipping && groundedCount > 0 && state.fuel > 0) {
      // Anti-wheelie guard prevents extreme-torque hypercars from backflipping during flat launches
      const shockLvl = vehicle.shockProoferLevel ?? 0;
      const roadSlopeAng = Math.atan(road.sample(state.x).slope);
      const relPitch = normalizeAngle(state.angle - roadSlopeAng);
      if (relPitch < -0.24) {
        torque -= (relPitch + 0.24) * (24 + shockLvl * 8) * I;
        torque -= Math.min(0, state.omega) * 8 * I;
      }
    }

    state.omega += (torque / I) * subDt;

    // Angular damping (stable in air unless actively flipping)
    const angDamp = groundedCount > 0 ? 0.96 : isFlipping ? 0.992 : 0.90;
    state.omega *= Math.pow(angDamp, subDt * 60);
    state.omega = Math.max(-9.5, Math.min(9.5, state.omega));

    state.x += state.vx * subDt;
    state.y += state.vy * subDt;
    const prevAngle = state.angle;
    state.angle += state.omega * subDt;

    // Prevent backing past left boundary barrier
    if (state.x < 35) {
      state.x = 35;
      if (state.vx < 0) state.vx = 0;
    }

    // Track airborne flips & airtime
    if (groundedCount === 0) {
      state.airborneTime += subDt;
      state.cumulativeAirAngle += state.angle - prevAngle;
      state.wasAirborne = true;
    } else if (state.wasAirborne) {
      // Just landed! Check for flips and big air
      const absDeg = (Math.abs(state.cumulativeAirAngle) * 180) / Math.PI;
      if (absDeg >= 290) {
        const flipCount = Math.max(1, Math.floor((absDeg + 65) / 360));
        const isBackflip = state.cumulativeAirAngle < 0;
        const bonus = flipCount * 100;
        state.flipsCount += flipCount;
        state.coinsEarned += bonus;
        state.boostTimer = Math.max(state.boostTimer, 1.4);
        events.push({
          type: isBackflip ? 'backflip' : 'frontflip',
          label:
            flipCount > 1
              ? `${flipCount}x ${isBackflip ? 'BACKFLIP' : 'FRONTFLIP'}! +${bonus}`
              : `${isBackflip ? 'BACKFLIP' : 'FRONTFLIP'}! +${bonus}`,
          bonusCoins: bonus,
          x: state.x,
          y: state.y - 50,
        });
      } else if (state.airborneTime >= 1.15) {
        const bonus = Math.round(state.airborneTime * 25);
        state.coinsEarned += bonus;
        events.push({
          type: 'bigair',
          label: `BIG AIR! +${bonus}`,
          bonusCoins: bonus,
          x: state.x,
          y: state.y - 50,
        });
      }
      state.airborneTime = 0;
      state.cumulativeAirAngle = 0;
      state.wasAirborne = false;
    }

    // Driver head / roof collision check (neck-flip crash)
    const headX =
      state.x + vehicle.driverOffsetX * cos - vehicle.driverOffsetY * sin;
    const headY =
      state.y + vehicle.driverOffsetX * sin + vehicle.driverOffsetY * cos;
    const headGround = road.sample(headX);

    // Check upside-down tilt & head touching ground
    const normAng = Math.abs(normalizeAngle(state.angle));
    if (
      headY + vehicle.headRadius * 0.7 > headGround.y &&
      normAng > Math.PI * 0.45
    ) {
      state.crashed = true;
      state.crashReason = 'crash';
      state.vx *= 0.2;
      state.vy = -80;
      maxImpact = 1;
      break;
    }
  }

  // Fuel consumption & RPM update (tracks wall-clock elapsed seconds; finishes in 15s even when still)
  const throttleActive = input.gas || input.brake;
  const fuelDt = fuelRawDt !== undefined ? Math.min(Math.max(fuelRawDt, 0.001), 3.0) : dt;
  if (state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - vehicle.fuelBurnRate * fuelDt);
  }

  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt);
  }

  if (state.brakeShockTimer > 0) {
    state.brakeShockTimer = Math.max(0, state.brakeShockTimer - dt);
  }

  // Out of fuel condition when vehicle slows to a near-stop with empty tank
  const speed = Math.hypot(state.vx, state.vy);
  if (state.fuel <= 0 && speed < 18 && (state.rearWheel.grounded || state.frontWheel.grounded)) {
    state.crashed = true;
    state.crashReason = 'fuel';
  }

  // Smooth RPM indicator
  const targetRpm =
    state.fuel <= 0
      ? 0
      : throttleActive
      ? Math.min(1, 0.35 + (speed / vehicle.maxSpeed) * 0.65)
      : Math.min(0.3, 0.12 + (speed / vehicle.maxSpeed) * 0.25);
  state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 10);

  // Distance tracking
  state.distancePx = Math.max(0, state.x - 120);
  const curMeters = Math.floor(state.distancePx / PIXELS_PER_METER);
  if (curMeters > state.maxDistanceM) {
    state.maxDistanceM = curMeters;
  }

  // Pickup collection check
  const pickups = road.getPickupsInRange(state.x - 120, state.x + 120);
  const pickupRadius = Math.max(vehicle.chassisWidth * 0.52, 46);
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.collected) continue;
    const dx = p.x - state.x;
    const dy = p.y - state.y;
    if (dx * dx + dy * dy <= pickupRadius * pickupRadius) {
      p.collected = true;
      if (p.kind === 'fuel') {
        state.fuel = state.maxFuel;
        events.push({
          type: 'fuel',
          label: 'FUEL FULL!',
          bonusCoins: 0,
          x: p.x,
          y: p.y - 24,
        });
      } else {
        const val = p.kind === 'coin100' ? 100 : p.kind === 'coin25' ? 25 : 5;
        state.coinsEarned += val;
        events.push({
          type: 'coin',
          label: `+${val}`,
          bonusCoins: val,
          x: p.x,
          y: p.y - 16,
        });
      }
    }
  }

  state.lastImpactIntensity = maxImpact;
  return { events, impactIntensity: maxImpact };
}
