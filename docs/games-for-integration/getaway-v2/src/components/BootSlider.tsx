import React from 'react';
import { Coins } from 'lucide-react';
import {
  calculatePotPayouts,
  calculateRungPotPayouts,
  clampBootAmount,
  formatCoins,
  getBootSliderStep,
  MIN_BOOT,
} from '../engine/economy';
import type { GameType } from '../engine/types';

interface BootSliderProps {
  value: number;
  maxBalance: number;
  playerCount: number;
  gameType?: GameType;
  disabled?: boolean;
  label?: string;
  onChange: (nextBoot: number) => void;
}

export const BootSlider: React.FC<BootSliderProps> = ({
  value,
  maxBalance,
  playerCount,
  gameType = 'getaway',
  disabled = false,
  label = 'Table Boot',
  onChange,
}) => {
  const safeMax = Math.max(MIN_BOOT, Math.floor(maxBalance));
  const clamped = clampBootAmount(value, safeMax);
  const step = getBootSliderStep(safeMax);
  const isRung = gameType === 'rung';
  const payouts = calculatePotPayouts(playerCount, clamped);
  const rungPayouts = calculateRungPotPayouts(clamped);

  const pct =
    safeMax <= MIN_BOOT
      ? 100
      : Math.max(0, Math.min(100, ((clamped - MIN_BOOT) / (safeMax - MIN_BOOT)) * 100));

  const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    // Allow snapping cleanly to exact safeMax when dragged all the way to the right edge
    const next = raw >= safeMax - step * 0.45 ? safeMax : clampBootAmount(raw, safeMax);
    onChange(next);
  };

  return (
    <div className="rounded-xl border border-amber-300/20 bg-stone-950/80 px-3.5 py-2.5 space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-200 whitespace-nowrap">
          <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{label}</span>
        </span>
        <div className="flex items-baseline gap-2 font-mono-tabular whitespace-nowrap">
          <span
            title={`${clamped.toLocaleString('en-US')} coins`}
            className="text-sm font-bold text-amber-300"
          >
            {formatCoins(clamped)}
          </span>
          <span className="text-[10px] text-stone-500">
            Max {formatCoins(safeMax)}
          </span>
        </div>
      </div>

      <div className="flex items-center min-h-[28px]">
        <input
          type="range"
          min={MIN_BOOT}
          max={safeMax}
          step={safeMax - MIN_BOOT < step ? 1 : step}
          value={clamped}
          disabled={disabled || safeMax <= MIN_BOOT}
          aria-label={label}
          onChange={handleRangeChange}
          className="boot-slider"
          style={{
            background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${pct}%, #292524 ${pct}%, #292524 100%)`,
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-stone-400">
        <span>
          Pot{' '}
          <strong className="text-amber-200 font-semibold">
            {formatCoins(isRung ? rungPayouts.pot : payouts.pot)}
          </strong>
        </span>
        {isRung ? (
          <span>Winning team +{formatCoins(rungPayouts.winnerEach)} each</span>
        ) : (
          <span>
            1st +{formatCoins(payouts.firstReward)}
            {payouts.secondReward > 0
              ? ` · 2nd +${formatCoins(payouts.secondReward)}`
              : ' · Winner takes pot'}
          </span>
        )}
      </div>
    </div>
  );
};
