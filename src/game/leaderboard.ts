import { LeaderboardEntry, ParkourId, SaveData, VehicleId } from './types';

export const MAX_LEADERBOARD_ENTRIES = 5;

export interface RecordRunInput {
  parkourId: ParkourId;
  vehicleId: VehicleId;
  distanceM: number;
  flipsCount: number;
  achievedAt?: number;
}

export interface NextTargetGoal {
  targetDistanceM: number;
  targetRank: number;
  remainingM: number;
}

export function createEmptyLeaderboards(): Record<ParkourId, LeaderboardEntry[]> {
  return {
    countryside: [],
    canyon: [],
    glacier: [],
    moon: [],
    flat: [],
    lowgmoon: [],
  };
}

export function sortAndTrimLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .filter((e) => Number.isFinite(e.distanceM) && e.distanceM > 0)
    .sort((a, b) => {
      if (b.distanceM !== a.distanceM) return b.distanceM - a.distanceM;
      if (b.flipsCount !== a.flipsCount) return b.flipsCount - a.flipsCount;
      return b.achievedAt - a.achievedAt;
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function recordLeaderboardRun(
  save: SaveData,
  run: RecordRunInput
): {
  nextSave: SaveData;
  rank: number | null;
  isNewBest: boolean;
  entryId: string | null;
} {
  const distanceM = Math.max(0, Math.floor(run.distanceM));
  const flipsCount = Math.max(0, Math.floor(run.flipsCount));
  const achievedAt = typeof run.achievedAt === 'number' ? run.achievedAt : Date.now();
  const prevBoard = save.leaderboard?.[run.parkourId] || [];
  const prevBest = Math.max(
    save.bestDistances?.[run.parkourId] || 0,
    prevBoard[0]?.distanceM || 0
  );

  if (distanceM <= 0) {
    return {
      nextSave: save,
      rank: null,
      isNewBest: false,
      entryId: null,
    };
  }

  const entryId = `run_${achievedAt}_${Math.random().toString(36).slice(2, 8)}`;
  const newEntry: LeaderboardEntry = {
    id: entryId,
    distanceM,
    vehicleId: run.vehicleId,
    flipsCount,
    achievedAt,
  };

  const nextBoard = sortAndTrimLeaderboard([...prevBoard, newEntry]);
  const index = nextBoard.findIndex((e) => e.id === entryId);
  const rank = index >= 0 ? index + 1 : null;
  const topDistance = nextBoard[0]?.distanceM || 0;
  const nextBest = Math.max(prevBest, topDistance);
  const isNewBest = distanceM > prevBest && rank === 1;

  return {
    nextSave: {
      ...save,
      bestDistances: {
        ...save.bestDistances,
        [run.parkourId]: nextBest,
      },
      leaderboard: {
        ...(save.leaderboard || createEmptyLeaderboards()),
        [run.parkourId]: nextBoard,
      },
    },
    rank,
    isNewBest,
    entryId: rank !== null ? entryId : null,
  };
}

export function clearParkourLeaderboard(save: SaveData, parkourId: ParkourId): SaveData {
  return {
    ...save,
    bestDistances: {
      ...save.bestDistances,
      [parkourId]: 0,
    },
    leaderboard: {
      ...(save.leaderboard || createEmptyLeaderboards()),
      [parkourId]: [],
    },
  };
}

/**
 * Returns the next leaderboard rank above `currentDistanceM` that the player is chasing.
 * Walks from #5 up to #1 so players always have an immediate milestone to overtake.
 */
export function getNextTargetToBeat(
  entries: LeaderboardEntry[],
  currentDistanceM: number
): NextTargetGoal | null {
  if (!entries || entries.length === 0) return null;
  const sorted = sortAndTrimLeaderboard(entries);
  const current = Math.max(0, Math.floor(currentDistanceM));

  for (let i = sorted.length - 1; i >= 0; i--) {
    const entry = sorted[i];
    if (current < entry.distanceM) {
      return {
        targetDistanceM: entry.distanceM,
        targetRank: i + 1,
        remainingM: entry.distanceM - current,
      };
    }
  }
  return null;
}

export function getCourseGoalSummary(entries: LeaderboardEntry[]): {
  topRecordM: number;
  topFiveCutoffM: number;
  entryCount: number;
} {
  const sorted = sortAndTrimLeaderboard(entries || []);
  return {
    topRecordM: sorted[0]?.distanceM || 0,
    topFiveCutoffM: sorted.length >= MAX_LEADERBOARD_ENTRIES ? sorted[MAX_LEADERBOARD_ENTRIES - 1].distanceM : 0,
    entryCount: sorted.length,
  };
}
