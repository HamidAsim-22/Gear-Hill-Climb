import { AlertTriangle, Home, Play, RotateCcw, Trash2, Trophy } from 'lucide-react';
import { getNextTargetToBeat, MAX_LEADERBOARD_ENTRIES } from '../game/leaderboard';
import { PARKOURS } from '../game/parkours';
import { LeaderboardEntry, RunSummary } from '../game/types';
import { VEHICLES } from '../game/vehicles';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onResetGame: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle, onResetGame }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-sm rounded-xl bg-slate-900 border border-slate-700 p-6 shadow-2xl flex flex-col gap-5"
      >
        <div className="text-center">
          <h2 id="pause-title" className="font-display text-3xl font-extrabold uppercase text-white">
            Run Paused
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Press Esc or P anytime to resume driving
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Course
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Garage &amp; Courses
          </button>
          <button
            type="button"
            data-testid="pause-reset-game"
            onClick={onResetGame}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-950/70 hover:bg-rose-950/80 border border-slate-800 hover:border-rose-500/70 text-rose-300 font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Reset Game
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResetConfirmModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ResetConfirmModal({ onConfirm, onCancel }: ResetConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-game-title"
        data-testid="reset-confirm-dialog"
        className="w-full max-w-sm rounded-xl bg-slate-900 border border-rose-500/60 p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="reset-game-title"
              className="font-display text-2xl font-extrabold uppercase text-white"
            >
              Reset Game?
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              This will erase all coins, diamonds, vehicle upgrades, unlocked cars &amp; maps, and
              Top 5 leaderboards back to a fresh start.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-reset-game"
            onClick={onConfirm}
            className="flex-1 py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-display text-base font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Reset All
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: RunSummary;
  leaderboardEntries: LeaderboardEntry[];
  onRetry: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  summary,
  leaderboardEntries,
  onRetry,
  onTitle,
}: GameOverModalProps) {
  const vehicleName = VEHICLES[summary.vehicleId].name;
  const parkourName = PARKOURS[summary.parkourId].name;
  const heading = summary.reason === 'fuel' ? 'Out of Fuel' : 'Driver Down';
  const nextGoal = getNextTargetToBeat(leaderboardEntries, summary.distanceM);

  const slots = Array.from({ length: MAX_LEADERBOARD_ENTRIES }, (_, idx) => ({
    rank: idx + 1,
    entry: leaderboardEntries[idx] || null,
  }));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            {vehicleName} · {parkourName}
          </div>
          <h2
            id="gameover-title"
            className="font-display text-4xl font-extrabold uppercase text-white mt-1"
          >
            {heading}
          </h2>
          {summary.isNewBest ? (
            <p className="text-sm font-bold text-emerald-400 mt-1">
              New #1 Course Record!
            </p>
          ) : summary.leaderboardRank ? (
            <p className="text-sm font-bold text-sky-300 mt-1">
              Placed #{summary.leaderboardRank} on {parkourName} Top 5
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Distance
            </div>
            <div className="font-mono-num text-xl font-bold text-white tabular-nums mt-0.5">
              {summary.distanceM}m
            </div>
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Coins
            </div>
            <div className="font-mono-num text-xl font-bold text-amber-300 tabular-nums mt-0.5">
              +{summary.coinsEarned}
            </div>
          </div>
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-center">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Flips
            </div>
            <div className="font-mono-num text-xl font-bold text-sky-300 tabular-nums mt-0.5">
              {summary.flipsCount}
            </div>
          </div>
        </div>

        {/* Map Top 5 Leaderboard */}
        <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              {parkourName} Top 5
            </span>
            <span className="text-[11px] font-mono-num text-slate-400 tabular-nums">
              {nextGoal
                ? `Next Goal #${nextGoal.targetRank}: +${nextGoal.remainingM}m`
                : summary.bestDistanceM > 0
                ? `Record: ${summary.bestDistanceM}m`
                : 'Set a benchmark'}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {slots.map(({ rank, entry }) => {
              const isCurrentRun =
                Boolean(entry) &&
                Boolean(summary.leaderboardEntryId) &&
                entry?.id === summary.leaderboardEntryId;
              if (!entry) {
                return (
                  <div
                    key={`slot-${rank}`}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-900/50 text-xs text-slate-500"
                  >
                    <span className="font-mono-num">#{rank} · Open Slot</span>
                    <span className="font-mono-num tabular-nums">— m</span>
                  </div>
                );
              }
              const vName = (VEHICLES[entry.vehicleId] || VEHICLES.jeep).name;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs ${
                    isCurrentRun
                      ? 'bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 font-bold'
                      : 'bg-slate-900 text-slate-200'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono-num font-bold mr-1.5 text-amber-300">
                      #{rank}
                    </span>
                    {vName}
                    {isCurrentRun ? ' (You)' : ''}
                  </span>
                  <span className="font-mono-num font-bold tabular-nums shrink-0 ml-2">
                    {entry.distanceM.toLocaleString()}m
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="flex-1 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Drive Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="flex-1 py-3 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Garage &amp; Courses
          </button>
        </div>
      </div>
    </div>
  );
}
