import { Coins, Play, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ENDLESS_REVIVE_COIN_COST } from '../game/cosmetics';
import { getGameLabel } from '../game/duel';
import { RunStats } from '../game/types';

interface ReviveModalProps {
  stats: RunStats;
  arcadeCoins: number;
  onReviveWithAd: () => Promise<void>;
  onReviveWithCoins: () => void;
  onDecline: () => void;
}

export function ReviveModal({
  stats,
  arcadeCoins,
  onReviveWithAd,
  onReviveWithCoins,
  onDecline,
}: ReviveModalProps) {
  const [adBusy, setAdBusy] = useState(false);
  const canAfford = arcadeCoins >= ENDLESS_REVIVE_COIN_COST;

  const perkLabel =
    stats.game === 'slice'
      ? 'Restore +1 Strike & keep your streak alive'
      : stats.game === 'merge'
      ? 'Clear top 30% snacks & reset jar overflow'
      : stats.game === 'flip'
      ? 'Respawn safely with a 2.4s Phase Shield'
      : stats.game === 'golf'
      ? 'Restore +1 Heart & +2 extra strokes on this hole'
      : stats.game === 'orbit'
      ? 'Rescue comet back onto your last safe orbit'
      : stats.game === 'horde'
      ? 'Heal 3 HP & trigger an EMP shockwave blast'
      : stats.game === 'ricochet'
      ? 'Restore +1 Heart & +2 extra bank shots on this stage'
      : stats.game === 'carrom'
      ? 'Restore +1 Heart & +4 Striker shots on this rack'
      : stats.game === 'ludo'
      ? 'Rewind Bot lead pawn & roll an instant Loaded 6'
      : 'Restore ledge width & slow next 2 slabs';

  const handleAdClick = async () => {
    if (adBusy) return;
    setAdBusy(true);
    try {
      await onReviveWithAd();
    } finally {
      setAdBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Second Chance Revive"
    >
      <div
        className="w-full max-w-sm bg-[#0D1426] border border-cyan-400/35 rounded-3xl p-6 shadow-2xl space-y-5"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
      >
        <div>
          <p className="text-xs font-medium text-cyan-400 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{getGameLabel(stats.game)} · Endless Second Chance</span>
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
            Keep Your {stats.score.toLocaleString()} Run?
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">{perkLabel}</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={adBusy}
            onClick={handleAdClick}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{adBusy ? 'Loading Clip...' : 'Watch 5s Clip (Free Revive)'}</span>
          </button>

          <button
            type="button"
            disabled={!canAfford || adBusy}
            onClick={onReviveWithCoins}
            className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              canAfford && !adBusy
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>
              Spend {ENDLESS_REVIVE_COIN_COST} Coins ({arcadeCoins.toLocaleString()} bal)
            </span>
          </button>

          <button
            type="button"
            disabled={adBusy}
            onClick={onDecline}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            No Thanks · View Score
          </button>
        </div>
      </div>
    </div>
  );
}
