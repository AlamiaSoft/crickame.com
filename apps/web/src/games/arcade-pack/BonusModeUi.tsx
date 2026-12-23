import React from 'react';
import { Coins, Sparkles, Target } from 'lucide-react';
import type { BonusModeSnapshot } from './bonusMode';

interface BonusQuotaPillProps {
  targetsDown: number;
  quotaTargets: number;
  stageProgress: number;
  bonus: BonusModeSnapshot;
  accentClass?: string;
  iconColorClass?: string;
  finalWaveLabel?: string;
}

/**
 * Reusable quota / Bonus Mode progress row for any wave- or quota-driven HUD.
 * Replaces confusing `15/14` displays with a glowing, draining gold Bonus Mode bar.
 */
export const BonusQuotaPill: React.FC<BonusQuotaPillProps> = ({
  targetsDown,
  quotaTargets,
  stageProgress,
  bonus,
  accentClass = 'bg-orange-400',
  iconColorClass = 'text-orange-400',
  finalWaveLabel = 'Final Wave',
}) => {
  if (bonus.active) {
    const fillPct =
      bonus.remainingSec > 0.5
        ? Math.max(8, Math.round(bonus.timeProgress * 100))
        : 100;
    const isFinal = bonus.remainingSec <= 0.5;
    const statusText = isFinal
      ? finalWaveLabel
      : `${Math.ceil(bonus.remainingSec)}s`;

    return (
      <div
        className="flex items-center gap-1.5"
        aria-label={`Bonus Mode active, ${bonus.bonusKills} bonus hits, ${statusText}`}
      >
        <Sparkles
          className="h-3.5 w-3.5 shrink-0 text-amber-300"
          aria-hidden="true"
        />
        <div className="relative h-2 w-20 overflow-hidden rounded-full bg-amber-950/90 ring-1 ring-amber-300/60 bonus-gold-glow sm:w-28">
          <div
            className={`relative h-full overflow-hidden rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-300 transition-[width] duration-150 ${
              isFinal ? 'animate-pulse' : ''
            }`}
            style={{ width: `${fillPct}%` }}
          >
            <div className="bonus-bar-shimmer absolute inset-0" />
          </div>
        </div>
        <span className="font-mono-num whitespace-nowrap text-[11px] font-extrabold text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]">
          BONUS{bonus.bonusKills > 0 ? ` +${bonus.bonusKills}` : ''}
        </span>
        <span className="text-[10px] font-bold text-slate-500" aria-hidden="true">
          ·
        </span>
        <span className="font-mono-num whitespace-nowrap text-[10px] font-bold text-emerald-300">
          {statusText}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Target
        className={`h-3.5 w-3.5 shrink-0 ${iconColorClass}`}
        aria-hidden="true"
      />
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-900 sm:w-28">
        <div
          className={`h-full transition-[width] duration-150 ${accentClass}`}
          style={{ width: `${Math.round(stageProgress * 100)}%` }}
        />
      </div>
      <span className="font-mono-num text-[11px] font-bold text-slate-200">
        {quotaTargets > 0
          ? `${targetsDown}/${quotaTargets}`
          : `${Math.round(stageProgress * 100)}%`}
      </span>
    </div>
  );
};

interface BonusModeTopToastProps {
  bonus: BonusModeSnapshot;
  multiplierLabel?: string;
  subtitle?: string;
}

/**
 * Non-blocking top-edge celebratory toast shown briefly when Bonus Mode activates.
 * Never pauses gameplay or blocks the center playfield.
 */
export const BonusModeTopToast: React.FC<BonusModeTopToastProps> = ({
  bonus,
  multiplierLabel,
  subtitle = '+Bonus Coins',
}) => {
  if (!bonus.active || bonus.toastRemainingSec <= 0) return null;

  const fadeOpacity =
    bonus.toastRemainingSec < 0.45
      ? Math.max(0, bonus.toastRemainingSec / 0.45)
      : 1;
  const multText = multiplierLabel ?? `${bonus.scoreMultiplier}× Score`;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-14 z-30 flex justify-center px-3 transition-opacity duration-150 sm:top-3.5"
      style={{ opacity: fadeOpacity }}
      role="status"
      aria-live="polite"
    >
      <div className="bonus-toast-slide inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-slate-950/90 px-3.5 py-1.5 shadow-[0_0_24px_rgba(251,191,36,0.45)] backdrop-blur-md">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
        <span className="font-display text-xs font-extrabold tracking-wide text-amber-200 sm:text-sm">
          BONUS MODE
        </span>
        <span className="text-slate-500" aria-hidden="true">
          ·
        </span>
        <span className="font-mono-num text-[11px] font-bold text-emerald-300 sm:text-xs">
          {multText} &amp; {subtitle}
        </span>
      </div>
    </div>
  );
};

interface BonusStageClearBadgeProps {
  bonus: BonusModeSnapshot;
}

/**
 * Compact Stage Clear modal pill surfacing overkill kills and earned Bonus Coins.
 */
export const BonusStageClearBadge: React.FC<BonusStageClearBadgeProps> = ({
  bonus,
}) => {
  if (bonus.bonusKills <= 0) return null;

  return (
    <div className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/[0.12] px-3 py-1 text-[11px] font-bold text-amber-200">
      <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
      <span className="font-mono-num">
        Bonus Mode: +{bonus.bonusKills} Overkill · +{bonus.bonusCoins} Coins
      </span>
    </div>
  );
};
