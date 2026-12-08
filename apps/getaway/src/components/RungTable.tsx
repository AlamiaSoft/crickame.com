import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Crown,
  Eye,
  Gauge,
  Info,
  LogOut,
  Maximize,
  Minimize,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { isRedSuit, SUIT_NAME, SUIT_SYMBOL } from '../engine/deck';
import { formatCoins } from '../engine/economy';
import {
  getRungTrickHighPlay,
  opposingTeam,
  type RungLastTrickSummary,
  type RungPhase,
  type RungTrickPlay,
} from '../engine/rungEngine';
import { soundEngine } from '../engine/sound';
import type { Card, RungTeam, RungVariant, Suit } from '../engine/types';
import type { HandSettlementSummary } from '../hooks/usePlayerProfile';
import type { ConnectionStatus } from '../hooks/useMultiplayerRoom';
import { useFullscreen } from '../hooks/useFullscreen';
import { PlayerHand } from './PlayerHand';
import { RungCenterTrick } from './RungCenterTrick';
import { RungGameOverModal } from './RungGameOverModal';
import { RungTrumpPicker } from './RungTrumpPicker';
import { TurnTimerBar } from './TurnTimerBar';

export interface RungTableSeat {
  id: number;
  name: string;
  team: RungTeam;
  isHuman: boolean;
  connected: boolean;
  botTakeover: boolean;
  botTakeoverReason: 'disconnected' | 'manual' | null;
  cardCount: number;
  hand: Card[];
  tricksWonPersonally: number;
}

export interface RungTableProps {
  mode: 'solo' | 'multiplayer';
  roomCode?: string;
  connectionStatus?: ConnectionStatus;
  guestCount?: number;
  isGuest?: boolean;
  isHost?: boolean;
  isPublicRoom?: boolean;
  viewerSeatId: number | null;
  variant: RungVariant;
  phase: RungPhase;
  players: RungTableSeat[];
  trumpCallerId: number;
  trumpSuit: Suit | null;
  canSelectTrump: boolean;
  currentTrick: RungTrickPlay[];
  ledSuit: Suit | null;
  trickLeaderId: number;
  currentTurnId: number;
  trickNumber: number;
  teamTricks: Record<RungTeam, number>;
  doubleSarPile: number;
  doubleSarLastWinnerTeam: RungTeam | null;
  resolvingSummary: RungLastTrickSummary | null;
  sweepTargetOffset?: { x: number; y: number } | null;
  isGameOver: boolean;
  winnerTeam: RungTeam | null;
  isKot: boolean;
  legalCardIds: Set<string>;
  bootAmount: number;
  paceLabel: string;
  soundOn: boolean;
  // Turn Timer props
  turnTimerKey: string;
  turnDurationMs: number;
  turnActive: boolean;
  turnPaused?: boolean;
  isLocalHumanTurn: boolean;
  turnEndsAtMs?: number | null;
  serverOffsetMs?: number;
  onLocalTurnTimeout?: () => void;
  // Settlement & Actions
  settlement: HandSettlementSummary | null;
  canAffordNextBoot?: boolean;
  myAutoBotEnabled?: boolean;
  onSelectTrump: (suit: Suit) => void;
  onPlayCard: (cardId: string) => void;
  onToggleSound: () => void;
  onToggleAutoBot?: (enabled: boolean) => void;
  onOpenSettings?: () => void;
  onDealAgain?: () => void;
  onReturnToLobby?: () => void;
  onClaimRefill?: () => void;
  onExit: () => void;
}

// Relative clockwise offsets from viewerSeatId:
// offset 1 = Left opponent, offset 2 = Top partner, offset 3 = Right opponent
const RELATIVE_SEAT_COORDS: Record<1 | 2 | 3, { left: number; top: number }> = {
  1: { left: 11, top: 49 },
  2: { left: 50, top: 15 },
  3: { left: 89, top: 49 },
};

export const RungTable: React.FC<RungTableProps> = ({
  mode,
  roomCode,
  connectionStatus,
  guestCount = 0,
  isGuest = false,
  isHost = false,
  isPublicRoom = false,
  viewerSeatId,
  variant,
  phase,
  players,
  trumpCallerId,
  trumpSuit,
  canSelectTrump,
  currentTrick,
  ledSuit,
  trickLeaderId,
  currentTurnId,
  trickNumber,
  teamTricks,
  doubleSarPile,
  doubleSarLastWinnerTeam,
  resolvingSummary,
  sweepTargetOffset = null,
  isGameOver,
  winnerTeam,
  isKot,
  legalCardIds,
  bootAmount,
  paceLabel,
  soundOn,
  turnTimerKey,
  turnDurationMs,
  turnActive,
  turnPaused = false,
  isLocalHumanTurn,
  turnEndsAtMs = null,
  serverOffsetMs = 0,
  onLocalTurnTimeout,
  settlement,
  canAffordNextBoot = true,
  myAutoBotEnabled = false,
  onSelectTrump,
  onPlayCard,
  onToggleSound,
  onToggleAutoBot,
  onOpenSettings,
  onDealAgain,
  onReturnToLobby,
  onClaimRefill,
  onExit,
}) => {
  const [infoBarOpen, setInfoBarOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  const anchorSeatId = viewerSeatId ?? 0;
  const bottomSeat = players[anchorSeatId] ?? players[0];
  const viewerTeam: RungTeam = bottomSeat?.team ?? 'A';
  const oppTeam: RungTeam = opposingTeam(viewerTeam);

  // Sound feedback for multiplayer Rung transitions (solo plays audio directly on commit)
  const prevTrickLenRef = useRef(currentTrick.length);
  const prevTrumpRef = useRef<Suit | null>(trumpSuit);
  const prevSummaryTrickRef = useRef<number | null>(
    resolvingSummary?.trickNumber ?? null
  );
  const prevGameOverRef = useRef(isGameOver);

  useEffect(() => {
    if (mode !== 'multiplayer') return;
    if (currentTrick.length > prevTrickLenRef.current) {
      soundEngine.playCardFlick();
    }
    prevTrickLenRef.current = currentTrick.length;
  }, [mode, currentTrick.length]);

  useEffect(() => {
    if (mode !== 'multiplayer') return;
    if (trumpSuit && prevTrumpRef.current === null) {
      soundEngine.playCardFlick();
    }
    prevTrumpRef.current = trumpSuit;
  }, [mode, trumpSuit]);

  useEffect(() => {
    if (mode !== 'multiplayer') return;
    const summaryTrick = resolvingSummary?.trickNumber ?? null;
    if (
      resolvingSummary &&
      summaryTrick !== null &&
      summaryTrick !== prevSummaryTrickRef.current
    ) {
      if (
        resolvingSummary.wasTrumpCut ||
        resolvingSummary.doubleSarCollected >= 2
      ) {
        soundEngine.playThulla();
      } else {
        soundEngine.playCleanTrick();
      }
    }
    prevSummaryTrickRef.current = summaryTrick;
  }, [mode, resolvingSummary]);

  useEffect(() => {
    if (mode !== 'multiplayer') return;
    if (isGameOver && !prevGameOverRef.current && winnerTeam !== null) {
      const lost = !isGuest && winnerTeam !== viewerTeam;
      soundEngine.playGameOver(lost);
    }
    prevGameOverRef.current = isGameOver;
  }, [mode, isGameOver, winnerTeam, isGuest, viewerTeam]);

  const highestTrickPlayerId = useMemo(() => {
    const activePlays = resolvingSummary
      ? resolvingSummary.plays
      : currentTrick;
    const activeLed = resolvingSummary ? resolvingSummary.ledSuit : ledSuit;
    const activeTrump = resolvingSummary
      ? resolvingSummary.trumpSuit
      : trumpSuit;
    return getRungTrickHighPlay(activePlays, activeLed, activeTrump)?.playerId ?? null;
  }, [resolvingSummary, currentTrick, ledSuit, trumpSuit]);

  const activeActorId =
    phase === 'CALLING_RUNG' ? trumpCallerId : currentTurnId;
  const activeActor = players[activeActorId];

  const statusHint = useMemo(() => {
    if (isGameOver && winnerTeam) {
      return `Team ${winnerTeam} wins (${teamTricks.A}–${teamTricks.B})`;
    }
    if (phase === 'CALLING_RUNG') {
      const caller = players[trumpCallerId];
      return canSelectTrump
        ? 'Declare Rung (Trump Suit)'
        : `${caller?.name ?? 'Caller'} is choosing Rung…`;
    }
    if (isLocalHumanTurn && !isGuest) {
      if (ledSuit === null) return 'Your lead — play any card';
      const hasSuit = bottomSeat?.hand.some((c) => c.suit === ledSuit);
      if (hasSuit) {
        return `Follow ${SUIT_SYMBOL[ledSuit]} ${SUIT_NAME[ledSuit]}`;
      }
      return trumpSuit
        ? `Void in ${SUIT_SYMBOL[ledSuit]} — cut with ${SUIT_SYMBOL[trumpSuit]} or discard`
        : 'Void — play any card';
    }
    return `${activeActor?.name ?? 'Player'} to play`;
  }, [
    isGameOver,
    winnerTeam,
    teamTricks,
    phase,
    players,
    trumpCallerId,
    canSelectTrump,
    isLocalHumanTurn,
    isGuest,
    ledSuit,
    bottomSeat?.hand,
    trumpSuit,
    activeActor?.name,
  ]);

  const otherSeats = ([1, 2, 3] as const).map((offset) => {
    const seatId = (anchorSeatId + offset) % 4;
    return {
      offset,
      seat: players[seatId],
      coord: RELATIVE_SEAT_COORDS[offset],
    };
  });

  const canDealNext =
    mode === 'solo' || isHost || (isPublicRoom && !isGuest);

  const renderSeatPill = (
    seat: RungTableSeat,
    roleTag: string,
    isPartnerTeam: boolean,
    positionStyle?: React.CSSProperties
  ) => {
    const isTurn =
      !isGameOver && resolvingSummary === null && activeActorId === seat.id;
    const isHigh = highestTrickPlayerId === seat.id;
    const isLeader = trickLeaderId === seat.id && phase === 'PLAYING_TRICK';
    const isCaller = trumpCallerId === seat.id;
    const showBotTakeover = seat.isHuman && seat.botTakeover;
    const isDisconnected = seat.isHuman && !seat.connected;

    const pill = (
      <div className="flex flex-col items-center pointer-events-auto">
        {showBotTakeover && (
          <div className="mb-0.5 flex items-center gap-0.5 rounded bg-sky-950/95 border border-sky-400/70 px-1 py-[1px] text-[8px] font-bold uppercase tracking-wider text-sky-200 shadow-sm whitespace-nowrap">
            <Bot className="w-2.5 h-2.5 text-sky-300 shrink-0" />
            <span>Bot</span>
            {isDisconnected && (
              <WifiOff className="w-2 h-2 text-amber-300 shrink-0" />
            )}
          </div>
        )}

        <div
          className={`flex items-center gap-1.5 rounded-full border pl-2.5 pr-1 py-1 text-[11px] sm:text-xs transition-all whitespace-nowrap ${
            isTurn
              ? showBotTakeover
                ? 'bg-[#101824]/95 border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.5)] scale-[1.04]'
                : 'bg-[#1a130d]/95 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.5)] scale-[1.04]'
              : isPartnerTeam
              ? 'bg-[#0e1a14]/90 border-emerald-500/45 text-emerald-50'
              : 'bg-[#17110e]/90 border-stone-600/50 text-stone-100'
          }`}
        >
          <span className="font-semibold leading-none max-w-[74px] sm:max-w-[96px] truncate">
            {seat.name}
          </span>

          <span
            className={`text-[9px] font-semibold leading-none ${
              isPartnerTeam ? 'text-emerald-300/90' : 'text-stone-400'
            }`}
          >
            {roleTag}
          </span>

          {isCaller && (
            <span
              title="Trump Caller"
              className="text-amber-400 leading-none shrink-0"
            >
              <Crown className="w-3 h-3" />
            </span>
          )}

          {isHigh && (
            <span
              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-mono-tabular font-extrabold leading-none shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
              title="Highest card in current trick"
            >
              H
            </span>
          )}

          {isLeader && !isHigh && (
            <span
              className="text-[9px] font-bold text-amber-400 leading-none shrink-0"
              title="Trick leader"
            >
              ★
            </span>
          )}

          <span
            className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular font-bold text-[11px] leading-none shrink-0 ${
              isTurn
                ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                : 'bg-stone-800/95 text-stone-100 border border-stone-700/70'
            }`}
          >
            {seat.cardCount}
          </span>
        </div>
      </div>
    );

    if (!positionStyle) return pill;
    return (
      <div
        key={seat.id}
        style={positionStyle}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
      >
        {pill}
      </div>
    );
  };

  return (
    <main className="relative flex-1 min-h-0 flex flex-col justify-between px-2 sm:px-4 pt-1.5 pb-0.5">
      {/* Top-Right Corner: Circular Turn Timer + Live Guest Count (strictly when > 0) */}
      <div className="absolute top-2 right-2.5 z-30 flex items-center gap-2">
        {guestCount > 0 && (
          <div
            title={`${guestCount} ${guestCount === 1 ? 'guest' : 'guests'} watching`}
            className="flex items-center gap-1 rounded-full bg-black/60 border border-sky-400/35 px-2 py-1 text-[11px] font-mono-tabular font-semibold text-sky-200 backdrop-blur-sm"
          >
            <Eye className="w-3 h-3 text-sky-300 shrink-0" />
            <span>{guestCount}</span>
          </div>
        )}

        {!isGameOver && (
          <TurnTimerBar
            turnKey={turnTimerKey}
            durationMs={turnDurationMs}
            active={turnActive}
            paused={turnPaused}
            isHumanTurn={isLocalHumanTurn}
            actorName={
              isLocalHumanTurn ? 'Your turn' : activeActor?.name ?? 'Player'
            }
            statusLabel={statusHint}
            endsAtMs={
              typeof turnEndsAtMs === 'number'
                ? turnEndsAtMs - serverOffsetMs
                : null
            }
            onTimeout={isLocalHumanTurn ? onLocalTurnTimeout : undefined}
          />
        )}
      </div>

      {/* Top-Left Collapsible 'i' Info Bar (hidden by default) */}
      <div className="absolute top-2 left-2.5 z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setInfoBarOpen((open) => !open)}
          aria-expanded={infoBarOpen}
          aria-label={infoBarOpen ? 'Hide game info bar' : 'Show game info bar'}
          title={infoBarOpen ? 'Hide info bar' : 'Game info & controls'}
          className={`flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            infoBarOpen
              ? 'bg-amber-500 border-amber-300 text-stone-950 shadow'
              : 'bg-black/55 hover:bg-stone-800/90 border-stone-600/70 text-stone-200'
          }`}
        >
          {infoBarOpen ? (
            <X className="w-3.5 h-3.5" />
          ) : (
            <Info className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen (Hide Status Bar)'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          className={`flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            isFullscreen
              ? 'bg-amber-500/20 border-amber-300/50 text-amber-300'
              : 'bg-black/55 hover:bg-stone-800/90 border-stone-600/70 text-stone-200'
          }`}
        >
          {isFullscreen ? (
            <Minimize className="w-3.5 h-3.5" />
          ) : (
            <Maximize className="w-3.5 h-3.5" />
          )}
        </button>

        {infoBarOpen && (
          <div className="flex items-center gap-1.5 rounded-xl bg-[#0e1311]/92 border border-amber-200/20 px-2 py-1 shadow-xl backdrop-blur-md overflow-x-auto max-w-[calc(100vw-88px)]">
            <button
              type="button"
              onClick={() => setExitConfirmOpen(true)}
              className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-red-950/80 border border-stone-700/70 hover:border-red-400/50 text-[11px] font-semibold text-stone-200 hover:text-red-100 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3 h-3" />
              <span>{mode === 'multiplayer' ? 'Leave' : 'Exit'}</span>
            </button>

            <div className="flex items-center gap-1.5 px-1 text-[11px] text-stone-300 font-mono-tabular whitespace-nowrap shrink-0">
              {roomCode && (
                <>
                  <span className="text-amber-300 font-bold">{roomCode}</span>
                  <span aria-hidden="true" className="text-stone-600">
                    ·
                  </span>
                </>
              )}
              <span>
                {variant === 'double_sar' ? 'Double Sar' : 'Single Sar'}
              </span>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span>T{Math.min(13, trickNumber)}/13</span>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span className="text-amber-300">
                Pot {formatCoins(bootAmount * 4)}
              </span>
            </div>

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title="Adjust settings & pace"
                className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-[11px] font-mono-tabular font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Gauge className="w-3 h-3 text-amber-400" />
                <span>{paceLabel}</span>
              </button>
            )}

            {mode === 'multiplayer' && !isGuest && onToggleAutoBot && (
              <button
                type="button"
                onClick={() => onToggleAutoBot(!myAutoBotEnabled)}
                className={`flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  myAutoBotEnabled
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-stone-900/90 border-stone-700/70 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Bot className="w-3 h-3" />
                <span>{myAutoBotEnabled ? 'Bot On' : 'Auto-Bot'}</span>
              </button>
            )}

            {mode === 'solo' && onDealAgain && (
              <button
                type="button"
                onClick={onDealAgain}
                title="Deal new hand"
                className="flex items-center justify-center w-7 h-7 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-amber-300 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              title={soundOn ? 'Mute sound' : 'Unmute sound'}
              className="flex items-center justify-center w-7 h-7 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-stone-300 transition-colors shrink-0"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-stone-500" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Compact Unboxed Top-Center Score, Rung Suit & Double Sar Pile Strip */}
      <div className="relative z-20 mx-auto mt-0.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-12 text-[11px] sm:text-xs font-mono-tabular">
        <span className="inline-flex items-center gap-1.5 font-bold">
          <span className="text-emerald-300">
            {isGuest ? 'A' : 'Us'} {teamTricks[viewerTeam]}
          </span>
          <span className="text-stone-600">–</span>
          <span className="text-stone-300">
            {isGuest ? 'B' : 'Them'} {teamTricks[oppTeam]}
          </span>
        </span>

        <span aria-hidden="true" className="text-stone-600">
          ·
        </span>

        <span className="font-semibold">
          {trumpSuit ? (
            <span
              className={
                isRedSuit(trumpSuit) ? 'text-red-300' : 'text-amber-100'
              }
            >
              Rung {SUIT_SYMBOL[trumpSuit]} {SUIT_NAME[trumpSuit]}
            </span>
          ) : (
            <span className="text-amber-300/90">Calling Rung…</span>
          )}
        </span>

        {variant === 'double_sar' && doubleSarPile > 0 && (
          <>
            <span aria-hidden="true" className="text-stone-600">
              ·
            </span>
            <span className="text-amber-300 font-semibold">
              Pile {doubleSarPile}
              {doubleSarLastWinnerTeam
                ? ` (${
                    doubleSarLastWinnerTeam === viewerTeam
                      ? isGuest
                        ? 'A'
                        : 'Us'
                      : isGuest
                      ? 'B'
                      : 'Them'
                  } ×1)`
                : ''}
            </span>
          </>
        )}
      </div>

      {/* Connection warning for online rooms */}
      {mode === 'multiplayer' && connectionStatus === 'reconnecting' && (
        <div className="relative z-30 mx-auto mt-1 flex items-center gap-1.5 rounded-lg bg-amber-950/95 border border-amber-400/50 px-3 py-1 text-[11px] text-amber-200">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Reconnecting to table…</span>
        </div>
      )}

      {/* Oval Casino Felt Table Stage */}
      <div className="relative flex-1 min-h-0 w-full max-w-[1380px] mx-auto flex items-center justify-center">
        <div className="relative w-full h-full max-h-[760px]">
          <div
            className="absolute inset-x-1 sm:inset-x-3 top-2 bottom-2 rounded-[48px] sm:rounded-[115px] md:rounded-[165px] p-[10px] sm:p-[14px] md:p-[18px] wood-rail table-surface-skewed pointer-events-none"
            aria-hidden="true"
          >
            <div className="relative w-full h-full rounded-[38px] sm:rounded-[100px] md:rounded-[146px] casino-felt casino-felt-grain border border-amber-300/35">
              <div className="absolute inset-5 sm:inset-8 md:inset-11 rounded-[28px] sm:rounded-[84px] md:rounded-[126px] border border-amber-200/18" />
            </div>
          </div>

          {/* Crisp Interactive Foreground Layer */}
          <div className="relative w-full h-full">
            {otherSeats.map(({ offset, seat, coord }) => {
              if (!seat) return null;
              const isPartner = offset === 2;
              const roleTag = isGuest
                ? `T${seat.team}`
                : isPartner
                ? 'Partner'
                : 'Opp';
              return renderSeatPill(seat, roleTag, isPartner, {
                left: `${coord.left}%`,
                top: `${coord.top}%`,
              });
            })}

            {/* Center Felt: Either Trump Picker (during CALLING_RUNG for local caller) or Trick Area */}
            <div className="absolute inset-0 flex items-center justify-center px-16 sm:px-28 pt-8 pb-10">
              {phase === 'CALLING_RUNG' && canSelectTrump && bottomSeat ? (
                <RungTrumpPicker
                  hand5={bottomSeat.hand}
                  onSelectTrump={onSelectTrump}
                />
              ) : (
                <RungCenterTrick
                  plays={currentTrick}
                  ledSuit={ledSuit}
                  trumpSuit={trumpSuit}
                  variant={variant}
                  viewerTeam={viewerTeam}
                  players={players}
                  resolvingSummary={resolvingSummary}
                  sweepTargetOffset={sweepTargetOffset}
                  statusHint={statusHint}
                  localSeatId={isGuest ? null : anchorSeatId}
                />
              )}
            </div>

            {/* Bottom Seat Pill anchored on Bottom Felt Rim */}
            {bottomSeat && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 max-w-[92%]">
                {renderSeatPill(
                  bottomSeat,
                  isGuest ? `T${bottomSeat.team}` : 'You',
                  true
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Hand (Hidden for Guests — zero-knowledge spectating) */}
      {isGuest ? (
        <div className="relative z-20 flex items-center justify-center gap-2 py-2 text-xs text-sky-200/90">
          <Eye className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <span>Watching Rung as Guest · Player hands are hidden</span>
        </div>
      ) : (
        bottomSeat && (
          <PlayerHand
            hand={bottomSeat.hand}
            legalCardIds={legalCardIds}
            isMyTurn={
              phase === 'PLAYING_TRICK' &&
              isLocalHumanTurn &&
              resolvingSummary === null &&
              !isGameOver
            }
            isHuman={bottomSeat.isHuman && !bottomSeat.botTakeover}
            onPlayCard={onPlayCard}
          />
        )
      )}

      {/* Rung Game Over Modal */}
      <RungGameOverModal
        open={isGameOver && resolvingSummary === null}
        variant={variant}
        trumpSuit={trumpSuit}
        winnerTeam={winnerTeam}
        isKot={isKot}
        teamTricks={teamTricks}
        players={players}
        viewerSeatId={viewerSeatId}
        isGuest={isGuest}
        bootAmount={bootAmount}
        settlement={settlement}
        canAffordNextBoot={canAffordNextBoot}
        canDealAgain={canDealNext}
        isMultiplayer={mode === 'multiplayer'}
        isHost={isHost}
        onClaimRefill={onClaimRefill}
        onDealAgain={onDealAgain}
        onSecondaryAction={
          mode === 'multiplayer' ? onReturnToLobby : onOpenSettings
        }
        secondaryLabel={mode === 'multiplayer' ? 'Lobby' : 'Rules'}
        onExit={onExit}
      />

      {/* Exit Confirmation Modal */}
      {exitConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setExitConfirmOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Leave Rung Table"
            className="relative z-10 w-full max-w-sm rounded-2xl bg-[#111513] border border-amber-300/25 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-400/35 flex items-center justify-center text-red-300 shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-stone-100">
                  {mode === 'multiplayer'
                    ? 'Leave Online Rung Table?'
                    : 'Exit Rung Hand?'}
                </h3>
                <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                  {mode === 'multiplayer'
                    ? isGuest
                      ? 'You will return to the Main Menu.'
                      : 'An AI Bot will take over your seat so your partner and opponents can finish the hand.'
                    : 'Current hand progress will end and you will return to the Main Menu.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onExit();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
              >
                {mode === 'multiplayer' ? 'Leave Table' : 'Exit to Menu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
