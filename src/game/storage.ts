import { createEmptyLeaderboards, sortAndTrimLeaderboard } from './leaderboard';
import { PARKOURS, PARKOUR_LIST } from './parkours';
import { LeaderboardEntry, ParkourId, SaveData, VehicleId } from './types';
import { VEHICLES, VEHICLE_LIST } from './vehicles';

const STORAGE_KEY = 'ridge_runner_save_v1';

const FREE_VEHICLES: VehicleId[] = VEHICLE_LIST.filter((v) => v.price === 0).map((v) => v.id);
const FREE_PARKOURS: ParkourId[] = PARKOUR_LIST.filter((p) => p.price === 0).map((p) => p.id);

export const DEFAULT_SAVE: SaveData = {
  totalCoins: 150,
  totalDiamonds: 0,
  selectedVehicle: 'jeep',
  selectedParkour: 'countryside',
  unlockedVehicles: [...FREE_VEHICLES],
  unlockedParkours: [...FREE_PARKOURS],
  upgrades: {
    jeep: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    dirtbike: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    monster: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    buggy: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    lamborghini: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    bmw: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    bugatti: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    ninjah2r: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    turbo: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    hyper: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
    ultrahyper: { engine: 0, suspension: 0, tires: 0, fuel: 0, shockProofer: 0 },
  },
  bestDistances: {
    countryside: 0,
    canyon: 0,
    glacier: 0,
    moon: 0,
    flat: 0,
    lowgmoon: 0,
  },
  leaderboard: createEmptyLeaderboards(),
  muted: false,
  paidTurboMoonMigrated: true,
};

export function isVehicleUnlocked(save: SaveData, id: VehicleId): boolean {
  return VEHICLES[id].price === 0 || save.unlockedVehicles.includes(id);
}

export function isParkourUnlocked(save: SaveData, id: ParkourId): boolean {
  return PARKOURS[id].price === 0 || save.unlockedParkours.includes(id);
}

export function purchaseVehicle(
  save: SaveData,
  id: VehicleId
): { nextSave: SaveData; unlocked: boolean } {
  if (isVehicleUnlocked(save, id)) {
    return { nextSave: { ...save, selectedVehicle: id }, unlocked: true };
  }
  const price = VEHICLES[id].price;
  if (save.totalCoins < price) {
    return { nextSave: save, unlocked: false };
  }
  return {
    nextSave: {
      ...save,
      totalCoins: save.totalCoins - price,
      unlockedVehicles: [...save.unlockedVehicles, id],
      selectedVehicle: id,
    },
    unlocked: true,
  };
}

export function purchaseParkour(
  save: SaveData,
  id: ParkourId
): { nextSave: SaveData; unlocked: boolean } {
  if (isParkourUnlocked(save, id)) {
    return { nextSave: { ...save, selectedParkour: id }, unlocked: true };
  }
  const price = PARKOURS[id].price;
  if (save.totalCoins < price) {
    return { nextSave: save, unlocked: false };
  }
  return {
    nextSave: {
      ...save,
      totalCoins: save.totalCoins - price,
      unlockedParkours: [...save.unlockedParkours, id],
      selectedParkour: id,
    },
    unlocked: true,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const needsTurboMoonPriceMigration = !parsed.paidTurboMoonMigrated;
    const rawUnlockedVehicles = Array.isArray(parsed.unlockedVehicles)
      ? parsed.unlockedVehicles
      : [];
    const rawUnlockedParkours = Array.isArray(parsed.unlockedParkours)
      ? parsed.unlockedParkours
      : [];

    const unlockedVehicles = Array.from(
      new Set<VehicleId>([
        ...FREE_VEHICLES,
        ...(needsTurboMoonPriceMigration
          ? rawUnlockedVehicles.filter((id) => id !== 'turbo')
          : rawUnlockedVehicles),
      ])
    );
    const unlockedParkours = Array.from(
      new Set<ParkourId>([
        ...FREE_PARKOURS,
        ...(needsTurboMoonPriceMigration
          ? rawUnlockedParkours.filter((id) => id !== 'lowgmoon')
          : rawUnlockedParkours),
      ])
    );

    const rawVehicle = (parsed.selectedVehicle as VehicleId) || 'jeep';
    const rawParkour = (parsed.selectedParkour as ParkourId) || 'countryside';

    const selectedVehicle =
      VEHICLES[rawVehicle] && (VEHICLES[rawVehicle].price === 0 || unlockedVehicles.includes(rawVehicle))
        ? rawVehicle
        : 'jeep';
    const selectedParkour =
      PARKOURS[rawParkour] && (PARKOURS[rawParkour].price === 0 || unlockedParkours.includes(rawParkour))
        ? rawParkour
        : 'countryside';

    const mergedUpgrades = { ...DEFAULT_SAVE.upgrades };
    if (parsed.upgrades) {
      for (const id of Object.keys(DEFAULT_SAVE.upgrades) as VehicleId[]) {
        mergedUpgrades[id] = {
          ...DEFAULT_SAVE.upgrades[id],
          ...(parsed.upgrades[id] || {}),
        };
      }
    }

    const bestDistances = {
      ...DEFAULT_SAVE.bestDistances,
      ...(parsed.bestDistances || {}),
    };

    const leaderboard = createEmptyLeaderboards();
    const rawBoards = parsed.leaderboard;
    for (const p of PARKOUR_LIST) {
      const pId = p.id;
      const rawList = rawBoards && Array.isArray(rawBoards[pId]) ? rawBoards[pId] : [];
      const sanitized: LeaderboardEntry[] = rawList
        .filter(
          (item): item is LeaderboardEntry =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.distanceM === 'number' &&
            Number.isFinite(item.distanceM) &&
            item.distanceM > 0
        )
        .map((item) => ({
          id: item.id,
          distanceM: Math.floor(item.distanceM),
          vehicleId: VEHICLES[item.vehicleId] ? item.vehicleId : selectedVehicle,
          flipsCount:
            typeof item.flipsCount === 'number' && Number.isFinite(item.flipsCount)
              ? Math.max(0, Math.floor(item.flipsCount))
              : 0,
          achievedAt:
            typeof item.achievedAt === 'number' && Number.isFinite(item.achievedAt)
              ? item.achievedAt
              : 0,
        }));

      const trimmed = sortAndTrimLeaderboard(sanitized);
      if (trimmed.length === 0 && (bestDistances[pId] || 0) > 0) {
        trimmed.push({
          id: `legacy_best_${pId}`,
          distanceM: Math.floor(bestDistances[pId]),
          vehicleId: selectedVehicle,
          flipsCount: 0,
          achievedAt: 0,
        });
      }
      leaderboard[pId] = trimmed;
      if (trimmed[0] && trimmed[0].distanceM > (bestDistances[pId] || 0)) {
        bestDistances[pId] = trimmed[0].distanceM;
      }
    }

    const result: SaveData = {
      totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : DEFAULT_SAVE.totalCoins,
      totalDiamonds:
        typeof parsed.totalDiamonds === 'number' && parsed.totalDiamonds >= 0
          ? parsed.totalDiamonds
          : DEFAULT_SAVE.totalDiamonds,
      selectedVehicle,
      selectedParkour,
      unlockedVehicles,
      unlockedParkours,
      upgrades: mergedUpgrades,
      bestDistances,
      leaderboard,
      muted: Boolean(parsed.muted),
      paidTurboMoonMigrated: true,
    };

    if (needsTurboMoonPriceMigration) {
      persistSaveData(result);
    }

    return result;
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetSaveData(): SaveData {
  const fresh = structuredClone(DEFAULT_SAVE);
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  persistSaveData(fresh);
  return fresh;
}
