import React from 'react';
import { Coins, Flame, Sparkles } from 'lucide-react';
import { formatCoins } from '../engine/economy';

interface StreakBonusPopupProps {
  open: boolean;
  streak: number;
  bonusCoins: number;
  newBalance: number;
  onClose: () => void;
}

export const StreakBonusPopup: React.FC<StreakBonusPopupProps> = ({
  open,
  streak,
  bonusCoins,
  newBalance,
  onClose,
}) => {
  if (!open || bonusCoins <= 0 || streak < 3) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Win Streak Coin Bonus"
        className="relative z-10 w-full max-w-xs sm:max-w-sm rounded-2xl bg-[#13110c] border-2 border-amber-400/75 shadow-[0_0_50px_rgba(245,158,11,0.35)] overflow-hidden animate-thulla-pop"
      >
        {/* Warm radial glow header */}
        <div
          className="px-6 pt-6 pb-5 text-center"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 0%, rgba(245, 158, 11, 0.28), transparent 72%)',
          }}
        >
          <div className="relative w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-b from-amber-400/30 to-amber-600/15 border border-amber-300/60 flex items-center justify-center shadow-[0_0_25px_rgba(251,191,36,0.45)]">
            <Flame className="w-7 h-7 text-amber-300 fill-amber-400/30" />
            <Sparkles className="w-3.5 h-3.5 text-amber-200 absolute -top-1.5 -right-1.5" />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/45 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200 mb-2">
            <Flame className="w-3 h-3 text-amber-300" />
            <span>{streak}-Win Streak!</span>
          </div>

          <h3 className="font-display text-2xl font-bold text-amber-100">
            Streak Bonus Unlocked
          </h3>
          <p className="text-xs text-stone-300 mt-1">
            Hot table run! Extra coins added to your bankroll.
          </p>

          {/* Reward Amount Callout */}
          <div className="mt-4 rounded-xl bg-stone-950/90 border border-amber-400/35 px-4 py-3 flex items-center justify-center gap-2.5">
            <Coins className="w-6 h-6 text-amber-400 shrink-0" />
            <span className="font-mono-tabular text-3xl font-extrabold text-amber-300 tracking-tight">
              +{formatCoins(bonusCoins)}
            </span>
            <span className="text-xs font-semibold text-amber-200/80 uppercase tracking-wide self-end pb-1">
              Coins
            </span>
          </div>

          <p className="mt-2.5 text-[11px] font-mono-tabular text-stone-400">
            Updated Balance:{' '}
            <span className="text-amber-200 font-semibold">
              {formatCoins(newBalance)}
            </span>
          </p>
        </div>

        <div className="px-5 pb-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors shadow-[0_6px_20px_rgba(245,158,11,0.35)]"
          >
            Collect Bonus
          </button>
        </div>
      </div>
    </div>
  );
};
