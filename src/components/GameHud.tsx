import { Gauge, Pause, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  gasHeld: boolean;
  brakeHeld: boolean;
  backFlipHeld: boolean;
  frontFlipHeld: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onGasChange: (held: boolean) => void;
  onBrakeChange: (held: boolean) => void;
  onBackFlipChange: (held: boolean) => void;
  onFrontFlipChange: (held: boolean) => void;
}

export function GameHud({
  hud,
  muted,
  gasHeld,
  brakeHeld,
  backFlipHeld,
  frontFlipHeld,
  onToggleMute,
  onPause,
  onRestart,
  onGasChange,
  onBrakeChange,
  onBackFlipChange,
  onFrontFlipChange,
}: GameHudProps) {
  const fuelColor =
    hud.fuelPct <= 22 ? 'bg-red-500' : hud.fuelPct <= 45 ? 'bg-amber-400' : 'bg-emerald-400';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Cluster: Fuel, Speed Bar, Distance, Coins, Active Parkour Zone */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          {/* Fuel Gauge */}
          <div
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-950/88 border ${
              hud.lowFuel ? 'border-red-500' : 'border-slate-700/80'
            } shadow-md`}
          >
            {/* Custom Jerrycan SVG */}
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
              <rect
                x="4"
                y="6"
                width="14"
                height="15"
                rx="2.5"
                fill={hud.lowFuel ? '#EF4444' : '#DC2626'}
                stroke="#0F172A"
                strokeWidth="1.5"
              />
              <rect x="13" y="3" width="4" height="3.5" rx="1" fill="#FACC15" />
              <rect x="7" y="9" width="6" height="3" rx="1" fill="#991B1B" />
            </svg>
            <div className="flex flex-col gap-0.5 w-24 sm:w-28">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                <span className={hud.lowFuel ? 'text-red-400' : 'text-slate-300'}>
                  {hud.lowFuel ? 'LOW FUEL' : 'FUEL'}
                </span>
                <span className="font-mono-num text-slate-200 tabular-nums">
                  {Math.round(hud.fuelPct)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className={`h-full ${fuelColor} transition-[width] duration-100`}
                  style={{ width: `${Math.max(0, Math.min(100, hud.fuelPct))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Distance Readout */}
          <div className="flex items-baseline gap-2 px-3 py-2 rounded-lg bg-slate-950/88 border border-slate-700/80 shadow-md">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              DIST
            </span>
            <span
              className="font-mono-num text-lg sm:text-xl font-bold text-white tabular-nums"
              data-testid="hud-distance"
            >
              {hud.distanceM}m
            </span>
            {hud.nextTargetM !== null && hud.nextTargetRank !== null ? (
              <span
                className="text-xs font-mono-num text-amber-300 tabular-nums hidden sm:inline whitespace-nowrap"
                data-testid="hud-target-goal"
              >
                · Goal #{hud.nextTargetRank}: {hud.nextTargetM}m
              </span>
            ) : hud.bestDistanceM > 0 && hud.distanceM > hud.bestDistanceM ? (
              <span
                className="text-xs font-mono-num font-bold text-emerald-400 tabular-nums hidden sm:inline whitespace-nowrap"
                data-testid="hud-target-goal"
              >
                · New #1!
              </span>
            ) : (
              <span className="text-xs font-mono-num text-slate-400 tabular-nums hidden sm:inline">
                / {hud.bestDistanceM}m
              </span>
            )}
          </div>

          {/* Coins Readout */}
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950/88 border border-slate-700/80 shadow-md">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-amber-950 font-mono-num text-[10px] font-bold">
              $
            </span>
            <span
              className="font-mono-num text-base sm:text-lg font-bold text-amber-300 tabular-nums"
              data-testid="hud-coins"
            >
              {hud.coins}
            </span>
          </div>

          {/* Current Parkour Zone */}
          {hud.zoneName && hud.zoneName !== 'Open Trail' && hud.zoneName !== 'Start Gate' && (
            <div className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider shadow-md">
              {hud.zoneName}
            </div>
          )}
        </div>

        {/* Top-Right Cluster: Sound, Restart, Pause */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio [M]' : 'Mute audio [M]'}
            className="w-10 h-10 rounded-lg bg-slate-950/88 border border-slate-700/80 text-slate-100 hover:bg-slate-800 flex items-center justify-center shadow-md cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart run [R]"
            className="w-10 h-10 rounded-lg bg-slate-950/88 border border-slate-700/80 text-slate-100 hover:bg-slate-800 flex items-center justify-center shadow-md cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game [P]"
            className="w-10 h-10 rounded-lg bg-slate-950/88 border border-slate-700/80 text-slate-100 hover:bg-slate-800 flex items-center justify-center shadow-md cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Middle-Right Road Height Distance Bar */}
      {(() => {
        const scaleMaxM =
          hud.heightFromRoadM > 60 ? 120 : hud.heightFromRoadM > 25 ? 60 : 25;
        const heightPct = Math.min(100, Math.max(0, (hud.heightFromRoadM / scaleMaxM) * 100));
        const airborne = hud.heightFromRoadM >= 0.5;
        const barColor = heightPct > 65 ? 'bg-amber-400' : 'bg-sky-400';

        return (
          <div
            data-testid="hud-height-bar"
            aria-label={`Height above road: ${hud.heightFromRoadM.toFixed(1)} meters`}
            className={`absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 px-2.5 py-2.5 rounded-lg bg-slate-950/88 border shadow-md ${
              airborne ? 'border-sky-400/70' : 'border-slate-700/80'
            }`}
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              ROAD H
            </span>
            <span
              data-testid="hud-height-value"
              className={`font-mono-num text-xs font-extrabold tabular-nums whitespace-nowrap ${
                airborne ? 'text-sky-300' : 'text-slate-300'
              }`}
            >
              {hud.heightFromRoadM.toFixed(1)}m
            </span>

            <div className="flex items-stretch gap-1.5">
              <div className="relative w-3 h-28 sm:h-36 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  data-testid="hud-height-fill"
                  className={`absolute inset-x-0 bottom-0 ${barColor} transition-[height] duration-75`}
                  style={{ height: `${heightPct}%` }}
                />
                {airborne && (
                  <div
                    className="absolute inset-x-0 h-0.5 bg-white"
                    style={{ bottom: `calc(${heightPct}% - 1px)` }}
                  />
                )}
              </div>
              <div className="flex flex-col justify-between text-[9px] font-mono-num text-slate-400 tabular-nums leading-none py-0.5">
                <span>{scaleMaxM}m</span>
                <span>{Math.round(scaleMaxM / 2)}m</span>
                <span className="text-emerald-400 font-bold">ROAD</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bottom Perimeter: Brake + Backflip | Center Speed Bar & Flips | Frontflip + Gas */}
      <div className="relative flex items-end justify-between gap-2 sm:gap-3">
        <div className="flex items-end gap-2 sm:gap-2.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Brake"
            onPointerDown={() => onBrakeChange(true)}
            onPointerUp={() => onBrakeChange(false)}
            onPointerLeave={() => onBrakeChange(false)}
            onPointerCancel={() => onBrakeChange(false)}
            className={`pointer-events-auto touch-none w-[74px] h-16 sm:w-24 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center shadow-xl transition-transform cursor-pointer select-none ${
              brakeHeld
                ? 'bg-red-600 border-red-300 text-white translate-y-1 scale-95'
                : 'bg-slate-900/90 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider">
              Brake
            </span>
            <span className="text-[11px] font-mono-num text-slate-300">A / ←</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Backflip"
            onPointerDown={() => onBackFlipChange(true)}
            onPointerUp={() => onBackFlipChange(false)}
            onPointerLeave={() => onBackFlipChange(false)}
            onPointerCancel={() => onBackFlipChange(false)}
            className={`pointer-events-auto touch-none w-[80px] h-16 sm:w-24 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center shadow-xl transition-transform cursor-pointer select-none ${
              backFlipHeld
                ? 'bg-sky-500 border-sky-200 text-slate-950 translate-y-1 scale-95'
                : 'bg-slate-900/90 border-sky-500/60 text-sky-300 hover:border-sky-400'
            }`}
          >
            <RotateCcw className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide leading-none">
              Backflip
            </span>
            <span className="text-[10px] font-mono-num opacity-85 mt-0.5">W / ↑</span>
          </button>
        </div>

        {/* Center Speed Bar & Flips Strip (between Backflip and Frontflip) */}
        {(() => {
          const speedPct =
            hud.maxSpeedKmh > 0
              ? Math.min(100, Math.max(0, (hud.speedKmh / hud.maxSpeedKmh) * 100))
              : 0;
          const speedBarColor =
            speedPct >= 90
              ? 'bg-rose-500'
              : speedPct >= 65
              ? 'bg-amber-400'
              : 'bg-cyan-400';

          return (
            <div
              data-testid="hud-speed-bar"
              aria-label={`Speed: ${hud.speedKmh} of ${hud.maxSpeedKmh} km/h`}
              className={`max-md:absolute max-md:bottom-20 max-md:left-1/2 max-md:-translate-x-1/2 flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-950/90 border ${
                speedPct >= 90 ? 'border-rose-500/70' : 'border-slate-700/80'
              } shadow-xl`}
            >
              <Gauge
                className={`w-5 h-5 shrink-0 ${
                  speedPct >= 90
                    ? 'text-rose-400'
                    : speedPct >= 65
                    ? 'text-amber-300'
                    : 'text-cyan-400'
                }`}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1 w-36 sm:w-44">
                <div className="flex items-baseline justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-slate-300">SPEED</span>
                  <span className="font-mono-num tabular-nums whitespace-nowrap">
                    <span
                      data-testid="hud-speed-value"
                      className="text-sm font-extrabold text-white"
                    >
                      {hud.speedKmh}
                    </span>
                    <span className="text-slate-400 font-semibold">
                      /{hud.maxSpeedKmh} KM/H
                    </span>
                  </span>
                </div>
                <div className="relative w-full h-2.5 rounded-sm bg-slate-800 overflow-hidden">
                  <div
                    data-testid="hud-speed-fill"
                    className={`h-full ${speedBarColor} transition-[width] duration-75`}
                    style={{ width: `${speedPct}%` }}
                  />
                  <span
                    className="absolute inset-y-0 left-1/4 w-px bg-slate-950/45 pointer-events-none"
                    aria-hidden="true"
                  />
                  <span
                    className="absolute inset-y-0 left-1/2 w-px bg-slate-950/45 pointer-events-none"
                    aria-hidden="true"
                  />
                  <span
                    className="absolute inset-y-0 left-3/4 w-px bg-slate-950/45 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
              <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
                |
              </span>
              <div className="hidden sm:flex items-baseline gap-1">
                <span className="font-mono-num text-sm font-extrabold text-sky-300 tabular-nums">
                  {hud.flips}
                </span>
                <span className="text-[10px] font-bold uppercase text-slate-400">FLIPS</span>
              </div>
            </div>
          );
        })()}

        <div className="flex items-end gap-2 sm:gap-2.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Frontflip"
            onPointerDown={() => onFrontFlipChange(true)}
            onPointerUp={() => onFrontFlipChange(false)}
            onPointerLeave={() => onFrontFlipChange(false)}
            onPointerCancel={() => onFrontFlipChange(false)}
            className={`pointer-events-auto touch-none w-[82px] h-16 sm:w-24 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center shadow-xl transition-transform cursor-pointer select-none ${
              frontFlipHeld
                ? 'bg-amber-500 border-amber-200 text-slate-950 translate-y-1 scale-95'
                : 'bg-slate-900/90 border-amber-500/60 text-amber-300 hover:border-amber-400'
            }`}
          >
            <RotateCw className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide leading-none">
              Frontflip
            </span>
            <span className="text-[10px] font-mono-num opacity-85 mt-0.5">S / ↓</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Gas"
            onPointerDown={() => onGasChange(true)}
            onPointerUp={() => onGasChange(false)}
            onPointerLeave={() => onGasChange(false)}
            onPointerCancel={() => onGasChange(false)}
            className={`pointer-events-auto touch-none w-[74px] h-16 sm:w-28 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center shadow-xl transition-transform cursor-pointer select-none ${
              gasHeld
                ? 'bg-emerald-500 border-emerald-200 text-slate-950 translate-y-1 scale-95'
                : 'bg-slate-900/90 border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
          >
            <span className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider">
              Gas
            </span>
            <span className="text-[11px] font-mono-num opacity-80">D / →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
