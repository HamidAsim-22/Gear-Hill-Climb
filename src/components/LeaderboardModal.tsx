import { useState } from 'react';
import { Flag, Lock, RotateCcw, Trophy, X } from 'lucide-react';
import { getCourseGoalSummary, MAX_LEADERBOARD_ENTRIES } from '../game/leaderboard';
import { PARKOURS, PARKOUR_LIST } from '../game/parkours';
import { isParkourUnlocked } from '../game/storage';
import { ParkourId, SaveData } from '../game/types';
import { VEHICLES } from '../game/vehicles';
import { VehicleIcon } from './VehicleIcon';

interface LeaderboardModalProps {
  saveData: SaveData;
  initialParkourId: ParkourId;
  onSelectParkour: (id: ParkourId) => void;
  onClearMap: (id: ParkourId) => void;
  onClose: () => void;
}

function formatRunDate(epochMs: number): string {
  if (!epochMs || epochMs <= 0) return 'Previous best';
  try {
    return new Date(epochMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Saved run';
  }
}

export function LeaderboardModal({
  saveData,
  initialParkourId,
  onSelectParkour,
  onClearMap,
  onClose,
}: LeaderboardModalProps) {
  const [activeParkourId, setActiveParkourId] = useState<ParkourId>(initialParkourId);
  const [confirmClear, setConfirmClear] = useState(false);

  const activeParkour = PARKOURS[activeParkourId];
  const entries = saveData.leaderboard?.[activeParkourId] || [];
  const goal = getCourseGoalSummary(entries);
  const mapUnlocked = isParkourUnlocked(saveData, activeParkourId);
  const openSlots = MAX_LEADERBOARD_ENTRIES - entries.length;

  const rankSlots = Array.from({ length: MAX_LEADERBOARD_ENTRIES }, (_, idx) => ({
    rank: idx + 1,
    entry: entries[idx] || null,
  }));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="leaderboard-title"
                className="font-display text-2xl font-extrabold uppercase text-white"
              >
                Course Leaderboard
              </h2>
              <p className="text-xs text-slate-400">
                Local Top 5 distances on each parkour map — pick a map and beat the #1 benchmark
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Parkour Map Filter Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="tablist" aria-label="Parkour Maps">
          {PARKOUR_LIST.map((p) => {
            const isSelected = p.id === activeParkourId;
            const unlocked = isParkourUnlocked(saveData, p.id);
            const mapTop = saveData.leaderboard?.[p.id]?.[0]?.distanceM || saveData.bestDistances?.[p.id] || 0;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setActiveParkourId(p.id);
                  setConfirmClear(false);
                }}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: p.crustColor }}
                    aria-hidden="true"
                  />
                  <span className="font-display text-sm font-bold truncate whitespace-nowrap">
                    {p.name}
                  </span>
                  {!unlocked && <Lock className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />}
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-slate-400 tabular-nums shrink-0">
                  {mapTop > 0 ? `${mapTop}m` : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Target Goal Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                #1 Goal to Beat
              </span>
              <span className="text-xs text-slate-400 truncate">
                {activeParkour.name}
              </span>
            </div>
            <span className="font-mono-num text-lg font-extrabold text-amber-300 tabular-nums whitespace-nowrap">
              {goal.topRecordM > 0 ? `${goal.topRecordM.toLocaleString()}m` : 'Unclaimed'}
            </span>
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Top 5 Entry Bar
              </span>
              <span className="text-xs text-slate-400">
                {openSlots > 0
                  ? `${openSlots} open ${openSlots === 1 ? 'slot' : 'slots'} left`
                  : 'Beat #5 to enter Top 5'}
              </span>
            </div>
            <span className="font-mono-num text-lg font-extrabold text-sky-300 tabular-nums whitespace-nowrap">
              {goal.topFiveCutoffM > 0 ? `${goal.topFiveCutoffM.toLocaleString()}m+` : 'Any run'}
            </span>
          </div>
        </div>

        {/* Top 5 Ranked Rows */}
        <div className="flex flex-col gap-2" aria-label={`${activeParkour.name} top 5 scores`}>
          {rankSlots.map(({ rank, entry }) => {
            const rankColor =
              rank === 1
                ? 'bg-amber-400 text-slate-950'
                : rank === 2
                ? 'bg-slate-300 text-slate-950'
                : rank === 3
                ? 'bg-orange-400 text-slate-950'
                : 'bg-slate-800 text-slate-300';

            if (!entry) {
              return (
                <div
                  key={`empty-${rank}`}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-slate-950/60 border border-dashed border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-md bg-slate-900 border border-slate-800 text-slate-500 font-mono-num text-xs font-bold flex items-center justify-center shrink-0">
                      #{rank}
                    </span>
                    <span className="text-xs text-slate-500">
                      Open Slot · Drive on {activeParkour.name} to set #{rank} distance
                    </span>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-slate-600 tabular-nums">
                    — m
                  </span>
                </div>
              );
            }

            const vehicle = VEHICLES[entry.vehicleId] || VEHICLES.jeep;
            return (
              <div
                key={entry.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border ${
                  rank === 1
                    ? 'bg-slate-950 border-amber-500/40'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-md font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0 ${rankColor}`}
                  >
                    #{rank}
                  </span>
                  <VehicleIcon vehicle={vehicle} className="w-11 h-5 shrink-0 hidden sm:block" />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {vehicle.name}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {entry.flipsCount} {entry.flipsCount === 1 ? 'flip' : 'flips'}
                      <span aria-hidden="true"> · </span>
                      {formatRunDate(entry.achievedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono-num text-base font-extrabold tabular-nums whitespace-nowrap ${
                      rank === 1 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {entry.distanceM.toLocaleString()}m
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            {entries.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear Map
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearMap(activeParkourId);
                    setConfirmClear(false);
                  }}
                  className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {mapUnlocked && saveData.selectedParkour !== activeParkourId && (
              <button
                type="button"
                onClick={() => {
                  onSelectParkour(activeParkourId);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                Select {activeParkour.name}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
