import React, { useEffect, useState } from 'react';
import {
  Coins,
  Flame,
  Gift,
  RotateCcw,
  ShieldCheck,
  Skull,
  Sliders,
} from 'lucide-react';
import {
  calculatePotPayouts,
  evaluateSeatPayout,
  formatCoins,
  MIN_BOOT,
  REFILL_BONUS,
} from '../engine/economy';
import { GameState } from '../engine/types';
import type { HandSettlementSummary } from '../hooks/usePlayerProfile';
import { ConfettiBurst } from './ConfettiBurst';
import { StreakBonusPopup } from './StreakBonusPopup';

interface GameOverModalProps {
  state: GameState;
  settlement?: HandSettlementSummary | null;
  bootAmount?: number;
  canAffordNextBoot?: boolean;
  onClaimRefill?: () => void;
  onDealAgain: () => void;
  onOpenSetup: () => void;
  onExitToMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  settlement = null,
  bootAmount = MIN_BOOT,
  canAffordNextBoot = true,
  onClaimRefill,
  onDealAgain,
  onOpenSetup,
  onExitToMenu,
}) => {
  const [streakPopupDismissed, setStreakPopupDismissed] = useState(false);

  useEffect(() => {
    setStreakPopupDismissed(false);
  }, [settlement]);

  if (!state.isGameOver || state.bhabhiId === null) return null;

  const bhabhi = state.players[state.bhabhiId];
  const playerWon = settlement ? settlement.isWinner : !bhabhi.isHuman;
  const payouts = calculatePotPayouts(state.players.length, bootAmount);
  const showStreakPopup = Boolean(
    settlement && settlement.streakBonus > 0 && !streakPopupDismissed
  );

  const ranked = [...state.players].sort((a, b) => {
    if (a.id === state.bhabhiId) return 1;
    if (b.id === state.bhabhiId) return -1;
    return (a.escapeOrder ?? 99) - (b.escapeOrder ?? 99);
  });

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain flex min-h-full items-center justify-center p-2 sm:p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <ConfettiBurst active={playerWon} />
      {settlement && (
        <StreakBonusPopup
          open={showStreakPopup}
          streak={settlement.newStreak}
          bonusCoins={settlement.streakBonus}
          newBalance={settlement.newBalance}
          onClose={() => setStreakPopupDismissed(true)}
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Game Over Summary"
        className="relative z-10 w-full max-w-md landscape:max-w-2xl my-auto rounded-2xl bg-[#111513] border border-amber-300/30 shadow-2xl flex flex-col landscape:flex-row max-h-[calc(100dvh-1rem)] landscape:max-h-[min(94dvh,420px)] overflow-hidden"
      >
        <div
          className={`shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b landscape:border-b-0 landscape:border-r border-stone-800 text-center landscape:w-64 landscape:flex landscape:flex-col landscape:justify-between landscape:p-3.5 ${
            !playerWon
              ? 'bg-gradient-to-b from-red-950/70 to-transparent'
              : 'bg-gradient-to-b from-emerald-950/70 to-transparent'
          }`}
        >
          <div className="landscape:flex-1 landscape:flex landscape:flex-col landscape:justify-center">
            <div
              className={`w-10 h-10 sm:w-12 sm:h-12 landscape:w-9 landscape:h-9 rounded-xl sm:rounded-2xl mx-auto mb-1.5 sm:mb-2.5 landscape:mb-1 flex items-center justify-center ${
                !playerWon
                  ? 'bg-red-500/20 text-red-300 border border-red-400/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
              }`}
            >
              {!playerWon ? (
                <Skull className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
              ) : (
                <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl landscape:text-lg font-bold text-stone-100">
              {bhabhi.name} is the Bhabhi
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-400 mt-0.5 sm:mt-1 font-mono-tabular">
              {state.trickNumber - 1} tricks · {state.totalThullas} Thullas · Pot{' '}
              {formatCoins(payouts.pot)} coins
            </p>

            {/* Human Player Settlement & Win Streak Strip */}
            {settlement && (
              <div
                className={`mt-2 sm:mt-3 landscape:mt-2 rounded-xl border px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 text-xs ${
                  settlement.isWinner
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                    : 'bg-red-950/45 border-red-500/35 text-red-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="text-left min-w-0">
                    <div className="font-bold truncate text-[11px] sm:text-xs">
                      {settlement.reward > 0
                        ? `Won +${formatCoins(settlement.reward)}${
                            settlement.streakBonus > 0
                              ? ` (+${formatCoins(settlement.streakBonus)})`
                              : ''
                          }`
                        : `Lost -${formatCoins(settlement.boot)}`}
                    </div>
                    <div className="text-[10px] opacity-80 font-mono-tabular">
                      Bal: {formatCoins(settlement.newBalance)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 font-mono-tabular font-bold shrink-0 text-[11px]">
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      settlement.newStreak > 0
                        ? 'text-amber-400'
                        : 'text-stone-500'
                    }`}
                  />
                  <span>{settlement.newStreak}x</span>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons embedded in left pane for landscape mode */}
          <div className="hidden landscape:flex flex-col gap-1.5 pt-2 mt-2 border-t border-stone-800/80">
            {!canAffordNextBoot && onClaimRefill ? (
              <button
                type="button"
                onClick={onClaimRefill}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors whitespace-nowrap shadow"
              >
                <Gift className="w-3.5 h-3.5" />
                Refill +{formatCoins(REFILL_BONUS)}
              </button>
            ) : (
              <button
                type="button"
                onClick={onDealAgain}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-bold transition-colors whitespace-nowrap shadow"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Deal Again
              </button>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex-1 py-1.5 rounded-xl border border-stone-700 text-[10px] font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap text-center"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={onOpenSetup}
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl border border-stone-700 text-[10px] font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
              >
                <Sliders className="w-3 h-3" />
                Setup
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3.5 landscape:p-3 drawer-scroll touch-pan-y overscroll-contain">
          <div className="space-y-1.5">
            {ranked.map((p) => {
              const isLoser = p.id === state.bhabhiId;
              const seatPayout = evaluateSeatPayout(
                p.escapeOrder,
                isLoser,
                state.players.length,
                bootAmount
              );
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
                    isLoser
                      ? 'bg-red-950/40 border border-red-500/35 text-red-100'
                      : seatPayout.reward > 0
                      ? 'bg-emerald-950/30 border border-emerald-500/30 text-stone-100'
                      : 'bg-stone-900/70 border border-stone-800/80 text-stone-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular font-bold w-6 text-stone-400 shrink-0">
                      {isLoser ? 'BH' : `#${p.escapeOrder}`}
                    </span>
                    <span className="font-semibold truncate">{p.name}</span>
                    <span className="text-[10px] text-stone-400 shrink-0">
                      {p.isHuman
                        ? 'You'
                        : p.tier === 'grandmaster'
                        ? 'GM'
                        : p.tier === 'tactical'
                        ? 'Tactical'
                        : 'Casual'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-tabular text-[11px] shrink-0">
                    <span
                      className={`font-bold ${
                        seatPayout.reward > 0
                          ? 'text-amber-300'
                          : 'text-red-300/90'
                      }`}
                    >
                      {seatPayout.reward > 0
                        ? `+${formatCoins(seatPayout.reward)}`
                        : `-${formatCoins(bootAmount)}`}
                    </span>
                    <span className="text-stone-500 text-[10px]">
                      {isLoser
                        ? `${p.hand.length} left`
                        : `T${p.escapeTurn ?? '-'}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-t border-stone-800 bg-[#0c100e] flex items-center gap-1.5 sm:gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] landscape:hidden">
          <button
            type="button"
            onClick={onExitToMenu}
            className="px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-[11px] sm:text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            Main Menu
          </button>
          <button
            type="button"
            onClick={onOpenSetup}
            className="flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-[11px] sm:text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            Setup
          </button>
          {!canAffordNextBoot && onClaimRefill ? (
            <button
              type="button"
              onClick={onClaimRefill}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shadow"
            >
              <Gift className="w-3.5 h-3.5" />
              Refill +{formatCoins(REFILL_BONUS)}
            </button>
          ) : (
            <button
              type="button"
              onClick={onDealAgain}
              className="flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shadow"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Deal Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
