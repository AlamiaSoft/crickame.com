import React, { useEffect, useState } from 'react';
import {
  Coins,
  Crown,
  Flame,
  Gift,
  RotateCcw,
  ShieldCheck,
  Skull,
  Sliders,
  Users,
} from 'lucide-react';
import { isRedSuit, SUIT_NAME, SUIT_SYMBOL } from '../engine/deck';
import {
  calculateRungPotPayouts,
  formatCoins,
  MIN_BOOT,
  REFILL_BONUS,
} from '../engine/economy';
import type { RungTeam, RungVariant, Suit } from '../engine/types';
import type { HandSettlementSummary } from '../hooks/usePlayerProfile';
import { ConfettiBurst } from './ConfettiBurst';
import { StreakBonusPopup } from './StreakBonusPopup';

export interface RungGameOverPlayer {
  id: number;
  name: string;
  team: RungTeam;
  isHuman: boolean;
  tricksWonPersonally: number;
}

interface RungGameOverModalProps {
  open: boolean;
  variant: RungVariant;
  trumpSuit: Suit | null;
  winnerTeam: RungTeam | null;
  isKot: boolean;
  teamTricks: Record<RungTeam, number>;
  players: RungGameOverPlayer[];
  viewerSeatId: number | null;
  isGuest: boolean;
  bootAmount: number;
  settlement?: HandSettlementSummary | null;
  canAffordNextBoot?: boolean;
  canDealAgain?: boolean;
  isMultiplayer?: boolean;
  isHost?: boolean;
  onClaimRefill?: () => void;
  onDealAgain?: () => void;
  onSecondaryAction?: () => void;
  secondaryLabel?: string;
  onExit: () => void;
}

export const RungGameOverModal: React.FC<RungGameOverModalProps> = ({
  open,
  variant,
  trumpSuit,
  winnerTeam,
  isKot,
  teamTricks,
  players,
  viewerSeatId,
  isGuest,
  bootAmount = MIN_BOOT,
  settlement = null,
  canAffordNextBoot = true,
  canDealAgain = true,
  isMultiplayer = false,
  isHost = false,
  onClaimRefill,
  onDealAgain,
  onSecondaryAction,
  secondaryLabel = 'Rules',
  onExit,
}) => {
  const [streakPopupDismissed, setStreakPopupDismissed] = useState(false);

  useEffect(() => {
    setStreakPopupDismissed(false);
  }, [settlement]);

  if (!open || !winnerTeam) return null;

  const viewerTeam: RungTeam =
    viewerSeatId !== null && players[viewerSeatId]
      ? players[viewerSeatId].team
      : 'A';
  const viewerWon = !isGuest && winnerTeam === viewerTeam;
  const payouts = calculateRungPotPayouts(bootAmount);
  const showStreakPopup = Boolean(
    settlement && settlement.streakBonus > 0 && !streakPopupDismissed
  );

  const teamAPlayers = players.filter((p) => p.team === 'A');
  const teamBPlayers = players.filter((p) => p.team === 'B');
  const teamOrder: RungTeam[] = winnerTeam === 'A' ? ['A', 'B'] : ['B', 'A'];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <ConfettiBurst active={viewerWon} />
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
        aria-label="Rung Hand Summary"
        className="relative z-10 w-full max-w-md landscape:max-w-2xl my-auto rounded-2xl bg-[#111513] border border-amber-300/30 shadow-2xl flex flex-col landscape:flex-row max-h-[calc(100dvh-1rem)] landscape:max-h-[min(94dvh,420px)] overflow-hidden"
      >
        {/* Header / Left Pane in Landscape */}
        <div
          className={`shrink-0 px-4 py-3.5 sm:px-6 sm:py-5 border-b landscape:border-b-0 landscape:border-r border-stone-800 text-center landscape:w-64 landscape:flex landscape:flex-col landscape:justify-between landscape:p-3.5 ${
            isGuest
              ? 'bg-gradient-to-b from-amber-950/60 to-transparent'
              : viewerWon
              ? 'bg-gradient-to-b from-emerald-950/70 to-transparent'
              : 'bg-gradient-to-b from-red-950/70 to-transparent'
          }`}
        >
          <div className="landscape:flex-1 landscape:flex landscape:flex-col landscape:justify-center">
          <div
            className={`w-10 h-10 sm:w-12 sm:h-12 landscape:w-9 landscape:h-9 rounded-xl sm:rounded-2xl mx-auto mb-1.5 sm:mb-2.5 landscape:mb-1 flex items-center justify-center ${
              isGuest
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                : viewerWon
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-red-500/20 text-red-300 border border-red-400/40'
            }`}
          >
            {isGuest ? (
              <Crown className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
            ) : viewerWon ? (
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
            ) : (
              <Skull className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
            )}
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h2 className="font-display text-xl sm:text-2xl landscape:text-lg font-bold text-stone-100">
              {isGuest
                ? `Team ${winnerTeam} Wins!`
                : viewerWon
                ? 'Your Team Wins!'
                : 'Opponents Win'}
            </h2>
            {isKot && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[11px] font-mono-tabular font-extrabold tracking-wider">
                KOT 7–0
              </span>
            )}
          </div>

          <p className="text-xs text-stone-400 mt-1.5 font-mono-tabular flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5">
            <span>
              Score {teamTricks.A} – {teamTricks.B}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {variant === 'double_sar' ? 'Double Sar' : 'Single Sar'}
            </span>
            {trumpSuit && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isRedSuit(trumpSuit) ? 'text-red-300' : 'text-stone-200'
                  }
                >
                  Rung {SUIT_SYMBOL[trumpSuit]} {SUIT_NAME[trumpSuit]}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Pot {formatCoins(payouts.pot)}</span>
          </p>

          {/* Local Player Coin & Streak Settlement */}
          {settlement && !isGuest && (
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
                      ? `Split +${formatCoins(settlement.reward)}${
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

          {/* Landscape left-pane actions */}
          <div className="hidden landscape:flex flex-col gap-1.5 pt-2 mt-2 border-t border-stone-800/80">
            {!isGuest && !canAffordNextBoot && onClaimRefill ? (
              <button
                type="button"
                onClick={onClaimRefill}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shadow"
              >
                <Gift className="w-3.5 h-3.5" />
                Refill +{formatCoins(REFILL_BONUS)}
              </button>
            ) : canDealAgain && onDealAgain ? (
              <button
                type="button"
                onClick={onDealAgain}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Deal Again
              </button>
            ) : (
              <div className="text-center text-[11px] text-stone-400 py-1">
                Waiting for host...
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 py-1.5 px-2.5 rounded-xl border border-stone-700 text-[11px] font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
              >
                {isMultiplayer ? 'Leave' : 'Menu'}
              </button>
              {onSecondaryAction && (!isMultiplayer || isHost) && (
                <button
                  type="button"
                  onClick={onSecondaryAction}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl border border-stone-700 text-[11px] font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  <Sliders className="w-3 h-3" />
                  {secondaryLabel}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2v2 Partnership Breakdown */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4 landscape:p-3 space-y-2.5 drawer-scroll touch-pan-y overscroll-contain">
          {teamOrder.map((team) => {
            const members = team === 'A' ? teamAPlayers : teamBPlayers;
            const isWinTeam = team === winnerTeam;
            const isMyTeam = !isGuest && team === viewerTeam;
            return (
              <div
                key={team}
                className={`rounded-xl border px-3.5 py-2.5 ${
                  isWinTeam
                    ? 'bg-emerald-950/35 border-emerald-500/40 text-stone-100'
                    : 'bg-stone-900/75 border-stone-800 text-stone-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Users
                      className={`w-3.5 h-3.5 ${
                        isWinTeam ? 'text-emerald-400' : 'text-stone-500'
                      }`}
                    />
                    <span>
                      {isMyTeam
                        ? `Your Team (Team ${team})`
                        : isGuest
                        ? `Team ${team}`
                        : `Opponents (Team ${team})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono-tabular text-xs">
                    <span className="font-bold">
                      {teamTricks[team]} tricks
                    </span>
                    <span
                      className={`font-bold ${
                        isWinTeam ? 'text-amber-300' : 'text-red-300/90'
                      }`}
                    >
                      {isWinTeam
                        ? `+${formatCoins(payouts.winnerEach)} ea`
                        : `-${formatCoins(payouts.boot)} ea`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400">
                  {members.map((m) => (
                    <span key={m.id} className="truncate">
                      <span className="text-stone-200 font-medium">
                        {m.name}
                      </span>{' '}
                      <span className="font-mono-tabular text-stone-500">
                        ({m.tricksWonPersonally})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions (Portrait) */}
        <div className="shrink-0 px-4 py-3 sm:px-5 sm:py-4 border-t border-stone-800 bg-[#0c100e] flex items-center gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] landscape:hidden">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2.5 rounded-xl border border-stone-700 text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            {isMultiplayer ? 'Leave' : 'Main Menu'}
          </button>

          {onSecondaryAction && (!isMultiplayer || isHost) && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              {secondaryLabel}
            </button>
          )}

          {!isGuest && !canAffordNextBoot && onClaimRefill ? (
            <button
              type="button"
              onClick={onClaimRefill}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shadow"
            >
              <Gift className="w-3.5 h-3.5" />
              Refill +{formatCoins(REFILL_BONUS)}
            </button>
          ) : canDealAgain && onDealAgain ? (
            <button
              type="button"
              onClick={onDealAgain}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Deal Again
            </button>
          ) : (
            <div className="flex-1 text-center text-xs text-stone-400 py-2">
              Waiting for host...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
