import { Gem, Lock, Play, RotateCcw, ShoppingBag, Trophy, Volume2, VolumeX, Wrench } from 'lucide-react';
import { PARKOUR_LIST } from '../game/parkours';
import { isParkourUnlocked, isVehicleUnlocked } from '../game/storage';
import { ParkourId, SaveData, VehicleId } from '../game/types';
import { VEHICLE_LIST } from '../game/vehicles';
import { VehicleIcon } from './VehicleIcon';

interface TitleOverlayProps {
  saveData: SaveData;
  shopNotice?: string | null;
  onSelectVehicle: (id: VehicleId) => void;
  onSelectParkour: (id: ParkourId) => void;
  onStart: () => void;
  onOpenGarage: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: (parkourId?: ParkourId) => void;
  onOpenReset: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  saveData,
  shopNotice,
  onSelectVehicle,
  onSelectParkour,
  onStart,
  onOpenGarage,
  onOpenShop,
  onOpenLeaderboard,
  onOpenReset,
  onToggleMute,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6 md:p-8">
      {/* Top Row: Custom SVG Title Emblem + Coin Balance / Mute */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto max-w-md">
          {/* Bespoke inline SVG title lockup */}
          <svg
            viewBox="0 0 380 86"
            className="w-64 sm:w-80 md:w-96 h-auto drop-shadow-[0_4px_12px_rgba(2,6,23,0.65)]"
            role="img"
            aria-label="Ridge Runner"
          >
            <defs>
              <linearGradient id="ridgeBadgeGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
            </defs>
            <path
              d="M8 14 L344 8 L332 68 L2 74 Z"
              fill="#0F172A"
              fillOpacity="0.9"
              stroke="#F59E0B"
              strokeWidth="3"
            />
            <polygon points="18,62 48,24 68,46 92,18 118,62" fill="url(#ridgeBadgeGrad)" />
            <text
              x="130"
              y="47"
              fill="#F8FAFC"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="36"
              letterSpacing="1.5"
            >
              RIDGE RUNNER
            </text>
            <text
              x="132"
              y="64"
              fill="#FBBF24"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="11"
              letterSpacing="2.2"
            >
              HILL CLIMB PARKOUR
            </text>
          </svg>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenLeaderboard(saveData.selectedParkour)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-amber-400/50 text-amber-300 font-display text-sm font-extrabold uppercase tracking-wider shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
            Leaderboard
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            Shop
          </button>

          <div
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950/90 border border-cyan-500/40 shadow-lg"
            aria-label={`Diamonds: ${saveData.totalDiamonds || 0}`}
          >
            <Gem className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="font-mono-num text-base font-bold text-cyan-300 tabular-nums">
              {(saveData.totalDiamonds || 0).toLocaleString()}
            </span>
          </div>

          <div
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-950/90 border border-slate-700/80 shadow-lg"
            aria-label={`Coins: ${saveData.totalCoins}`}
          >
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-400 text-amber-950 font-mono-num text-xs font-bold">
              $
            </span>
            <span className="font-mono-num text-base font-bold text-amber-300 tabular-nums">
              {saveData.totalCoins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            data-testid="btn-reset-game"
            onClick={onOpenReset}
            aria-label="Reset game"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950/90 hover:bg-rose-950/80 border border-slate-700/80 hover:border-rose-500/70 text-slate-200 hover:text-rose-200 font-display text-sm font-extrabold uppercase tracking-wider shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saveData.muted ? 'Unmute audio' : 'Mute audio'}
            className="w-10 h-10 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-100 hover:bg-slate-800 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
          >
            {saveData.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Bottom Dock: Vehicle + Parkour Pickers & Primary Start CTA */}
      <div className="relative flex flex-col gap-2.5 max-w-6xl w-full mx-auto">
        {shopNotice && (
          <p
            role="status"
            className="pointer-events-auto absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-md bg-slate-950/95 border border-amber-400/70 text-amber-300 text-xs sm:text-sm font-semibold shadow-lg"
          >
            {shopNotice}
          </p>
        )}

        <div className="pointer-events-auto grid grid-cols-1 lg:grid-cols-12 gap-3 bg-slate-950/92 border border-slate-700/80 rounded-xl p-3 sm:p-3.5 shadow-2xl max-h-[65vh] overflow-y-auto lg:overflow-visible">
          {/* Vehicle Selector */}
          <div className="lg:col-span-6 flex flex-col gap-2">
            <div className="h-7 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-300">
                Vehicle Garage
              </span>
              <button
                type="button"
                onClick={onOpenGarage}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Wrench className="w-3.5 h-3.5" />
                Upgrades
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {VEHICLE_LIST.map((v) => {
                const unlocked = isVehicleUnlocked(saveData, v.id);
                const active = unlocked && saveData.selectedVehicle === v.id;
                const canAfford = !unlocked && saveData.totalCoins >= v.price;
                const upg = saveData.upgrades[v.id] || {
                  engine: 0,
                  suspension: 0,
                  tires: 0,
                  fuel: 0,
                  shockProofer: 0,
                };
                const totalLvl =
                  upg.engine + upg.suspension + upg.tires + upg.fuel + (upg.shockProofer || 0);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVehicle(v.id)}
                    aria-pressed={active}
                    className={`flex flex-col items-center px-1.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : unlocked
                        ? 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                        : canAfford
                        ? 'bg-slate-900/90 border-amber-500/60 text-amber-200 hover:border-amber-400'
                        : 'bg-slate-900/75 border-slate-800/80 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <VehicleIcon vehicle={v} className="w-14 h-7" />
                    <span className="font-display text-xs sm:text-sm font-bold tracking-wide whitespace-nowrap">
                      {v.name}
                    </span>
                    {unlocked ? (
                      <span className="text-[10px] text-slate-400 font-mono-num whitespace-nowrap">
                        {v.maxSpeedKmh} km/h · Lv.{totalLvl}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono-num tabular-nums whitespace-nowrap ${
                          canAfford ? 'text-amber-300 font-bold' : 'text-slate-400'
                        }`}
                      >
                        <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        ${v.price.toLocaleString()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Parkour Course Selector */}
          <div className="lg:col-span-4 flex flex-col gap-2">
            <div className="h-7 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-slate-300">
                Parkour Road
              </span>
              <button
                type="button"
                onClick={() => onOpenLeaderboard(saveData.selectedParkour)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Top 5
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PARKOUR_LIST.map((p) => {
                const unlocked = isParkourUnlocked(saveData, p.id);
                const active = unlocked && saveData.selectedParkour === p.id;
                const canAfford = !unlocked && saveData.totalCoins >= p.price;
                const best = saveData.bestDistances[p.id] || 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectParkour(p.id)}
                    aria-pressed={active}
                    className={`flex flex-col justify-between px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : unlocked
                        ? 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                        : canAfford
                        ? 'bg-slate-900/90 border-amber-500/60 text-amber-200 hover:border-amber-400'
                        : 'bg-slate-900/75 border-slate-800/80 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: p.crustColor }}
                        aria-hidden="true"
                      />
                      <span className="font-display text-sm font-bold truncate">
                        {p.name}
                      </span>
                    </div>
                    {unlocked ? (
                      <span className="text-[11px] text-slate-400 font-mono-num tabular-nums mt-0.5">
                        Best: {best}m
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-mono-num tabular-nums mt-0.5 ${
                          canAfford ? 'text-amber-300 font-bold' : 'text-slate-400'
                        }`}
                      >
                        <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                        ${p.price.toLocaleString()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Start CTA */}
          <div className="lg:col-span-2 flex items-stretch">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full min-h-[54px] px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:translate-y-0.5 text-slate-950 font-display text-xl font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              Start Drive
            </button>
          </div>
        </div>

        {/* Single flat control hint line */}
        <p className="text-center text-xs sm:text-sm font-medium text-slate-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          D / → Gas · A / ← Brake · W / ↑ Backflip · S / ↓ Frontflip · Esc / P Pause
        </p>
      </div>
    </div>
  );
}
