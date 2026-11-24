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
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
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
        className="relative z-10 w-full max-w-md rounded-2xl bg-[#111513] border border-amber-300/30 shadow-2xl overflow-hidden"
      >
        <div
          className={`px-6 py-5 border-b border-stone-800 text-center ${
            !playerWon
              ? 'bg-gradient-to-b from-red-950/70 to-transparent'
              : 'bg-gradient-to-b from-emerald-950/70 to-transparent'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-2xl mx-auto mb-2.5 flex items-center justify-center ${
              !playerWon
                ? 'bg-red-500/20 text-red-300 border border-red-400/40'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
            }`}
          >
            {!playerWon ? (
              <Skull className="w-6 h-6" />
            ) : (
              <ShieldCheck className="w-6 h-6" />
            )}
          </div>
          <h2 className="font-display text-2xl font-bold text-stone-100">
            {bhabhi.name} is the Bhabhi
          </h2>
          <p className="text-xs text-stone-400 mt-1 font-mono-tabular">
            {state.trickNumber - 1} tricks · {state.totalThullas} Thullas · Pot{' '}
            {formatCoins(payouts.pot)} coins
          </p>

          {/* Human Player Settlement & Win Streak Strip */}
          {settlement && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                settlement.isWinner
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                  : 'bg-red-950/45 border-red-500/35 text-red-100'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="text-left min-w-0">
                  <div className="font-bold truncate">
                    {settlement.reward > 0
                      ? `Won +${formatCoins(settlement.reward)}${
                          settlement.streakBonus > 0
                            ? ` (+${formatCoins(settlement.streakBonus)} streak)`
                            : ''
                        }`
                      : `Lost -${formatCoins(settlement.boot)}`}
                  </div>
                  <div className="text-[10px] opacity-80 font-mono-tabular">
                    Balance: {formatCoins(settlement.newBalance)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 font-mono-tabular font-bold shrink-0">
                <Flame
                  className={`w-4 h-4 ${
                    settlement.newStreak > 0
                      ? 'text-amber-400'
                      : 'text-stone-500'
                  }`}
                />
                <span>
                  {settlement.newStreak > 0
                    ? `${settlement.newStreak} Streak`
                    : 'Streak 0'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 max-h-60 overflow-y-auto drawer-scroll">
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

        <div className="px-5 py-4 border-t border-stone-800 bg-[#0c100e] flex items-center gap-2">
          <button
            type="button"
            onClick={onExitToMenu}
            className="px-3 py-2.5 rounded-xl border border-stone-700 text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            Main Menu
          </button>
          <button
            type="button"
            onClick={onOpenSetup}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            Setup
          </button>
          {!canAffordNextBoot && onClaimRefill ? (
            <button
              type="button"
              onClick={onClaimRefill}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shadow"
            >
              <Gift className="w-3.5 h-3.5" />
              Refill +{formatCoins(REFILL_BONUS)} Coins
            </button>
          ) : (
            <button
              type="button"
              onClick={onDealAgain}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow"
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
