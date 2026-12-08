import { X, ArrowUp } from 'lucide-react';
import { SaveData, UpgradeLevels, VehicleId } from '../game/types';
import { getUpgradeCost, MAX_UPGRADE_LEVEL, VEHICLES } from '../game/vehicles';
import { VehicleIcon } from './VehicleIcon';

interface GarageModalProps {
  saveData: SaveData;
  onUpgrade: (vehicleId: VehicleId, part: keyof UpgradeLevels) => void;
  onClose: () => void;
}

const PARTS: Array<{ key: keyof UpgradeLevels; label: string; desc: string }> = [
  { key: 'engine', label: 'Engine', desc: 'Boosts torque & acceleration on steep climbs' },
  { key: 'suspension', label: 'Suspension', desc: 'Improves shock absorption & landing stability' },
  {
    key: 'shockProofer',
    label: 'Shock Proofer',
    desc: 'Front & rear coil springs + anti-flip brake shock absorbers',
  },
  { key: 'tires', label: 'Tires', desc: 'Increases traction on ice, sand & rock steps' },
  { key: 'fuel', label: 'Fuel Tank', desc: 'Extends driving range between fuel cans' },
];

export function GarageModal({ saveData, onUpgrade, onClose }: GarageModalProps) {
  const vehicle = VEHICLES[saveData.selectedVehicle];
  const levels = saveData.upgrades[vehicle.id];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="garage-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-slate-900 border border-slate-700 p-5 sm:p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <VehicleIcon vehicle={vehicle} className="w-16 h-8" />
            <div>
              <h2 id="garage-title" className="font-display text-2xl font-extrabold uppercase text-white">
                {vehicle.name} Garage
              </h2>
              <p className="text-xs text-slate-400">{vehicle.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-num text-sm font-bold text-amber-300 tabular-nums">
              ${saveData.totalCoins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {PARTS.map(({ key, label, desc }) => {
            const lvl = levels[key] ?? 0;
            const maxed = lvl >= MAX_UPGRADE_LEVEL;
            const cost = getUpgradeCost(lvl);
            const canAfford = saveData.totalCoins >= cost && !maxed;

            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white">{label}</span>
                    <span className="font-mono-num text-xs text-slate-400">
                      Lv.{lvl}/{MAX_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{desc}</p>
                  <div className="flex gap-1 mt-1.5" aria-hidden="true">
                    {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 flex-1 rounded-sm ${
                          i < lvl ? 'bg-amber-400' : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onUpgrade(vehicle.id, key)}
                  className={`px-3 py-2 rounded-lg font-mono-num text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    maxed
                      ? 'bg-slate-800 text-emerald-400 cursor-default'
                      : canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {maxed ? (
                    'MAX'
                  ) : (
                    <>
                      <ArrowUp className="w-3.5 h-3.5" />
                      ${cost.toLocaleString()}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
