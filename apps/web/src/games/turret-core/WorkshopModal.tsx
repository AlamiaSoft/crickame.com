import React from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Flame,
  Gauge,
  Layers,
  Wrench,
  X,
} from 'lucide-react';
import { soundEngine } from '../arcade-pack/soundEngine';
import {
  DEFAULT_WORKSHOP_UPGRADES,
  getUpgradeCost,
  type WorkshopUpgradeMeta,
} from './profileStore';
import type { PlayerProfile, WorkshopLevels } from './types';

interface WorkshopModalProps {
  profile: PlayerProfile;
  worldTitle?: string;
  upgrades?: WorkshopUpgradeMeta[];
  onBuyUpgrade: (key: keyof WorkshopLevels) => void;
  onClose: () => void;
}

function renderUpgradeIcon(key: keyof WorkshopLevels) {
  switch (key) {
    case 'radiusLv':
      return <Crosshair className="h-5 w-5 text-orange-400" aria-hidden="true" />;
    case 'ammoLv':
      return <Layers className="h-5 w-5 text-sky-400" aria-hidden="true" />;
    case 'reloadLv':
      return <Gauge className="h-5 w-5 text-emerald-400" aria-hidden="true" />;
    case 'feverLv':
      return <Flame className="h-5 w-5 text-amber-400" aria-hidden="true" />;
  }
}

export const WorkshopModal: React.FC<WorkshopModalProps> = ({
  profile,
  worldTitle,
  upgrades = DEFAULT_WORKSHOP_UPGRADES,
  onBuyUpgrade,
  onClose,
}) => {
  const handlePurchase = (meta: WorkshopUpgradeMeta) => {
    const lv = profile.workshop[meta.key];
    if (lv >= meta.maxLevel) return;
    const cost = getUpgradeCost(meta, lv);
    if (profile.coins < cost) return;
    soundEngine.unlock();
    soundEngine.playUpgradePick();
    onBuyUpgrade(meta.key);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Turret Workshop"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#121B2E] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Wrench className="h-5 w-5 text-orange-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-slate-50">
                Turret Workshop
              </h2>
              <p className="text-[11px] text-slate-400">
                Permanent upgrades for {worldTitle ?? 'this turret'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5">
              <Coins className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span className="font-mono-num text-sm font-bold text-amber-300">
                {profile.coins.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close workshop"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Upgrade list */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {upgrades.map((meta) => {
            const level = profile.workshop[meta.key];
            const isMaxed = level >= meta.maxLevel;
            const cost = getUpgradeCost(meta, level);
            const canAfford = !isMaxed && profile.coins >= cost;

            return (
              <div
                key={meta.key}
                className="rounded-xl border border-slate-800 bg-slate-900/75 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/80">
                      {renderUpgradeIcon(meta.key)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-100">
                          {meta.name}
                        </h3>
                        <span className="font-mono-num text-[11px] font-semibold text-orange-400">
                          {meta.perLevelLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-slate-400">
                        {meta.description}
                      </p>

                      {/* Level pips */}
                      <div className="mt-2.5 flex items-center gap-1.5">
                        {Array.from({ length: meta.maxLevel }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 w-7 rounded-full transition-colors ${
                              i < level ? 'bg-orange-400' : 'bg-slate-700/80'
                            }`}
                          />
                        ))}
                        <span className="ml-1 font-mono-num text-[11px] font-medium text-slate-400">
                          Lv {level}/{meta.maxLevel}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handlePurchase(meta)}
                    className={`flex min-h-[44px] min-w-[84px] shrink-0 flex-col items-center justify-center rounded-xl px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                      isMaxed
                        ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : canAfford
                          ? 'bg-amber-400 text-slate-950 shadow-sm hover:bg-amber-300 active:scale-[0.98]'
                          : 'border border-slate-700/80 bg-slate-800/70 text-slate-500'
                    }`}
                  >
                    {isMaxed ? (
                      <span className="flex items-center gap-1">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        MAX
                      </span>
                    ) : (
                      <>
                        <span>Upgrade</span>
                        <span className="mt-0.5 flex items-center gap-1 font-mono-num text-[11px]">
                          <Coins className="h-3 w-3" aria-hidden="true" />
                          {cost}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 px-5 py-3.5 text-center text-xs text-slate-400">
          Earn coins by clearing stages in Skyburst & Orbital Defense.
        </div>
      </div>
    </div>
  );
};
