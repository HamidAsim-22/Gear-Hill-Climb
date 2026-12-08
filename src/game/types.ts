export type GameStatus = 'title' | 'playing' | 'paused' | 'gameover';

export type VehicleId =
  | 'jeep'
  | 'dirtbike'
  | 'monster'
  | 'buggy'
  | 'lamborghini'
  | 'bmw'
  | 'bugatti'
  | 'ninjah2r'
  | 'turbo'
  | 'hyper'
  | 'ultrahyper';
export type ParkourId = 'countryside' | 'canyon' | 'glacier' | 'moon' | 'flat' | 'lowgmoon';

export interface UpgradeLevels {
  engine: number;
  suspension: number;
  tires: number;
  fuel: number;
  shockProofer?: number;
}

export interface VehicleConfig {
  id: VehicleId;
  name: string;
  tagline: string;
  price: number;
  chassisWidth: number;
  chassisHeight: number;
  wheelBase: number; // distance between rear and front wheel mount along chassis X
  wheelMountY: number; // local Y offset from chassis center (+ is down)
  wheelRadius: number;
  suspensionRest: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  shockProoferLevel?: number;
  mass: number;
  engineTorque: number;
  maxSpeedKmh: number; // exact top speed limit in km/h
  maxSpeed: number; // px/s derived from maxSpeedKmh
  airControlTorque: number;
  tireGrip: number;
  fuelCapacity: number; // seconds-equivalent capacity
  fuelBurnRate: number;
  driverOffsetX: number;
  driverOffsetY: number; // negative = up
  headRadius: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  statsRating: {
    speed: number; // 1-5
    torque: number;
    grip: number;
    air: number;
  };
}

export interface ParkourConfig {
  id: ParkourId;
  name: string;
  subtitle: string;
  price: number;
  gravity: number; // px/s^2
  surfaceGrip: number;
  rollingDrag: number;
  airDrag: number;
  amplitudeScale: number;
  skyTop: string;
  skyBottom: string;
  sunColor: string;
  farHillColor: string;
  midHillColor: string;
  groundFill: string;
  groundDeepFill: string;
  crustColor: string;
  crustHighlight: string;
  dustColor: string;
  hasStars?: boolean;
  hasSnow?: boolean;
}

export interface RoadSample {
  y: number;
  slope: number;
  nx: number;
  ny: number;
  featureType: 'normal' | 'ramp' | 'rollers' | 'steps' | 'bridge';
  zoneName: string;
}

export interface PickupItem {
  id: number;
  x: number;
  y: number;
  kind: 'coin5' | 'coin25' | 'coin100' | 'fuel';
  collected: boolean;
}

export interface RoadSign {
  x: number;
  label: string;
  kind: 'distance' | 'parkour';
}

export interface WheelState {
  compression: number; // 0 = full extension, positive = compressed upward
  prevCompression: number;
  grounded: boolean;
  spinAngle: number;
  worldX: number;
  worldY: number;
  contactX: number;
  contactY: number;
  normalX: number;
  normalY: number;
}

export interface CarState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians, 0 = upright facing right
  omega: number; // rad/s
  rearWheel: WheelState;
  frontWheel: WheelState;
  fuel: number;
  maxFuel: number;
  distancePx: number;
  maxDistanceM: number;
  coinsEarned: number;
  flipsCount: number;
  airborneTime: number;
  cumulativeAirAngle: number;
  wasAirborne: boolean;
  rpm: number; // 0..1 normalized for gauge/audio
  throttleLevel: number; // 0..1 progressive launch ramp
  crashed: boolean;
  crashReason: 'crash' | 'fuel' | null;
  lastImpactIntensity: number;
  boostTimer: number;
  brakeShockTimer: number;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  frontFlip: boolean;
  backFlip: boolean;
}

export interface StuntEvent {
  type: 'backflip' | 'frontflip' | 'bigair' | 'coin' | 'fuel' | 'milestone';
  label: string;
  bonusCoins: number;
  x: number;
  y: number;
}

export interface LeaderboardEntry {
  id: string;
  distanceM: number;
  vehicleId: VehicleId;
  flipsCount: number;
  achievedAt: number;
}

export interface RunSummary {
  distanceM: number;
  bestDistanceM: number;
  isNewBest: boolean;
  leaderboardRank: number | null;
  leaderboardEntryId: string | null;
  coinsEarned: number;
  flipsCount: number;
  reason: 'crash' | 'fuel';
  vehicleId: VehicleId;
  parkourId: ParkourId;
}

export interface HudSnapshot {
  distanceM: number;
  bestDistanceM: number;
  nextTargetM: number | null;
  nextTargetRank: number | null;
  heightFromRoadM: number;
  coins: number;
  fuelPct: number;
  speedKmh: number;
  maxSpeedKmh: number;
  rpm: number;
  flips: number;
  zoneName: string;
  boostReady: boolean;
  lowFuel: boolean;
}

export interface SaveData {
  totalCoins: number;
  totalDiamonds: number;
  selectedVehicle: VehicleId;
  selectedParkour: ParkourId;
  unlockedVehicles: VehicleId[];
  unlockedParkours: ParkourId[];
  upgrades: Record<VehicleId, UpgradeLevels>;
  bestDistances: Record<ParkourId, number>;
  leaderboard: Record<ParkourId, LeaderboardEntry[]>;
  muted: boolean;
  paidTurboMoonMigrated?: boolean;
}
