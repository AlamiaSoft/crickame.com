import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Coins,
  Copy,
  Eye,
  Flame,
  Info,
  LogOut,
  Maximize,
  Minimize,
  RotateCcw,
  ShieldCheck,
  Skull,
  User,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { SUIT_NAME, SUIT_SYMBOL } from '../engine/deck';
import { formatCoins } from '../engine/economy';
import { getCurrentTrickHighPlay } from '../engine/gameEngine';
import { soundEngine } from '../engine/sound';
import { ConnectionStatus } from '../hooks/useMultiplayerRoom';
import { useFullscreen } from '../hooks/useFullscreen';
import type { HandSettlementSummary } from '../hooks/usePlayerProfile';
import type { RoomSnapshot, SanitizedPlayerState } from '../multiplayer/types';
import { CenterTrick } from './CenterTrick';
import { ConfettiBurst } from './ConfettiBurst';
import { PlayerHand } from './PlayerHand';
import { StreakBonusPopup } from './StreakBonusPopup';
import { TableSeat } from './TableSeat';
import { TurnTimerBar } from './TurnTimerBar';

function formatOrdinal(n: number | null | undefined): string {
  if (!n || n <= 0) return 'Safe';
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

interface SeatCoord {
  left: number;
  top: number;
}

// Clockwise oval coordinates when local human player sits at bottom center
const OPPONENT_COORDS: Record<number, SeatCoord[]> = {
  2: [{ left: 50, top: 15 }],
  3: [
    { left: 24, top: 21 },
    { left: 76, top: 21 },
  ],
  4: [
    { left: 12, top: 48 },
    { left: 50, top: 14 },
    { left: 88, top: 48 },
  ],
  5: [
    { left: 12, top: 57 },
    { left: 31, top: 15 },
    { left: 69, top: 15 },
    { left: 88, top: 57 },
  ],
  6: [
    { left: 11, top: 61 },
    { left: 24, top: 19 },
    { left: 50, top: 12 },
    { left: 76, top: 19 },
    { left: 89, top: 61 },
  ],
  7: [
    { left: 11, top: 63 },
    { left: 18, top: 26 },
    { left: 39, top: 12 },
    { left: 61, top: 12 },
    { left: 82, top: 26 },
    { left: 89, top: 63 },
  ],
  8: [
    { left: 10, top: 65 },
    { left: 14, top: 31 },
    { left: 32, top: 13 },
    { left: 50, top: 11 },
    { left: 68, top: 13 },
    { left: 86, top: 31 },
    { left: 90, top: 65 },
  ],
};

// Symmetrical full-oval coordinates for Guest watchers (all N players visible around the felt)
const GUEST_ALL_SEAT_COORDS: Record<number, SeatCoord[]> = {
  2: [
    { left: 50, top: 82 },
    { left: 50, top: 15 },
  ],
  3: [
    { left: 50, top: 83 },
    { left: 22, top: 22 },
    { left: 78, top: 22 },
  ],
  4: [
    { left: 50, top: 84 },
    { left: 12, top: 49 },
    { left: 50, top: 14 },
    { left: 88, top: 49 },
  ],
  5: [
    { left: 50, top: 85 },
    { left: 12, top: 56 },
    { left: 30, top: 15 },
    { left: 70, top: 15 },
    { left: 88, top: 56 },
  ],
  6: [
    { left: 50, top: 85 },
    { left: 11, top: 60 },
    { left: 24, top: 19 },
    { left: 50, top: 12 },
    { left: 76, top: 19 },
    { left: 89, top: 60 },
  ],
  7: [
    { left: 50, top: 86 },
    { left: 11, top: 63 },
    { left: 18, top: 26 },
    { left: 39, top: 12 },
    { left: 61, top: 12 },
    { left: 82, top: 26 },
    { left: 89, top: 63 },
  ],
  8: [
    { left: 50, top: 86 },
    { left: 10, top: 65 },
    { left: 14, top: 31 },
    { left: 32, top: 13 },
    { left: 50, top: 11 },
    { left: 68, top: 13 },
    { left: 86, top: 31 },
    { left: 90, top: 65 },
  ],
};

interface MultiplayerTableProps {
  room: RoomSnapshot;
  connectionStatus: ConnectionStatus;
  serverOffsetMs: number;
  soundOn: boolean;
  settlement?: HandSettlementSummary | null;
  onToggleSound: () => void;
  onPlayCard: (cardId: string) => void;
  onToggleAutoBot: (enabled: boolean) => void;
  onDealAgain: () => void;
  onReturnToLobby: () => void;
  onLeaveRoom: () => void;
}

export const MultiplayerTable: React.FC<MultiplayerTableProps> = ({
  room,
  connectionStatus,
  serverOffsetMs,
  soundOn,
  settlement = null,
  onToggleSound,
  onPlayCard,
  onToggleAutoBot,
  onDealAgain,
  onReturnToLobby,
  onLeaveRoom,
}) => {
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [infoBarOpen, setInfoBarOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [visibleNoticeId, setVisibleNoticeId] = useState<string | null>(null);
  const [streakPopupDismissed, setStreakPopupDismissed] = useState(false);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  useEffect(() => {
    setStreakPopupDismissed(false);
  }, [settlement]);

  const game = room.game;
  const isHost = room.myClientId === room.hostClientId;
  const isGuest = room.myRole === 'guest' || room.mySeatIndex === null;

  // Trigger audio effects cleanly on authoritative server state transitions
  const prevAudioKeyRef = useRef<{
    turnNumber: number;
    trickNumber: number;
    resolvingKey: string | null;
    isGameOver: boolean;
  } | null>(null);

  useEffect(() => {
    if (!game) return;
    const resolvingKey = game.resolvingSummary
      ? `${game.resolvingSummary.trickNumber}-${game.resolvingSummary.type}`
      : null;

    const prev = prevAudioKeyRef.current;
    prevAudioKeyRef.current = {
      turnNumber: game.turnNumber,
      trickNumber: game.trickNumber,
      resolvingKey,
      isGameOver: game.isGameOver,
    };

    if (!prev) return;

    if (resolvingKey && resolvingKey !== prev.resolvingKey && game.resolvingSummary) {
      if (game.resolvingSummary.type === 'thulla') {
        soundEngine.playThulla();
      } else {
        soundEngine.playCleanTrick();
      }
      if (game.resolvingSummary.newlyEscapedIds.length > 0 && !game.isGameOver) {
        soundEngine.playEscape();
      }
    } else if (game.turnNumber > prev.turnNumber && !resolvingKey) {
      soundEngine.playCardFlick();
    }

    if (game.isGameOver && !prev.isGameOver && game.bhabhiId !== null) {
      const iLost = room.mySeatIndex !== null && game.bhabhiId === room.mySeatIndex;
      soundEngine.playGameOver(iLost);
    }
  }, [game, room.mySeatIndex]);

  // Display latest room notice briefly as a subtle floating banner (e.g., disconnect -> Bot Active)
  const latestNotice = room.notices[room.notices.length - 1] ?? null;
  useEffect(() => {
    if (!latestNotice) return;
    setVisibleNoticeId(latestNotice.id);
    const timer = window.setTimeout(() => {
      setVisibleNoticeId((cur) => (cur === latestNotice.id ? null : cur));
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [latestNotice]);

  // Compute seat layout from local player's perspective (or full oval for Guests)
  const { localPlayer, tableSeats } = useMemo(() => {
    if (!game) {
      return {
        localPlayer: null as SanitizedPlayerState | null,
        tableSeats: [] as Array<{
          player: SanitizedPlayerState;
          coord: SeatCoord;
        }>,
      };
    }

    const n = game.players.length;
    if (isGuest || room.mySeatIndex === null) {
      const coords = GUEST_ALL_SEAT_COORDS[n] ?? GUEST_ALL_SEAT_COORDS[4];
      return {
        localPlayer: null,
        tableSeats: game.players.map((p, idx) => ({
          player: p,
          coord: coords[idx] ?? { left: 50, top: 15 },
        })),
      };
    }

    const myIdx = room.mySeatIndex;
    const coords = OPPONENT_COORDS[n] ?? OPPONENT_COORDS[4];
    const opponents: Array<{ player: SanitizedPlayerState; coord: SeatCoord }> = [];
    for (let step = 1; step < n; step++) {
      const seatId = (myIdx + step) % n;
      opponents.push({
        player: game.players[seatId],
        coord: coords[step - 1] ?? { left: 50, top: 14 },
      });
    }

    return {
      localPlayer: game.players[myIdx] ?? null,
      tableSeats: opponents,
    };
  }, [game, isGuest, room.mySeatIndex]);

  const legalSet = useMemo(
    () => new Set(game?.legalCardIds ?? []),
    [game?.legalCardIds]
  );

  if (!game) return null;

  const isAutoAceLead =
    game.trickNumber === 1 && game.currentTrick.length === 0;
  const currentActor = game.players[game.currentTurnId];
  const isMyTurn =
    !isGuest &&
    room.mySeatIndex !== null &&
    !game.isGameOver &&
    game.resolvingSummary === null &&
    game.currentTurnId === room.mySeatIndex &&
    !isAutoAceLead &&
    !(localPlayer?.botTakeover);

  const localEndsAtMs =
    typeof game.turnEndsAt === 'number'
      ? game.turnEndsAt - serverOffsetMs
      : null;

  const turnTimerKey = `${game.trickNumber}-${game.turnNumber}-${game.currentTurnId}-${game.turnEndsAt ?? 'none'}`;
  const turnTimerActive =
    !game.isGameOver &&
    game.resolvingSummary === null &&
    game.turnDurationMs > 0 &&
    localEndsAtMs !== null;

  const turnTimerStatusLabel = game.resolvingSummary
    ? game.resolvingSummary.type === 'thulla'
      ? 'THULLA! Picking up pile'
      : 'Clean trick burned'
    : isAutoAceLead
    ? 'Opening with A♠'
    : isMyTurn
    ? game.ledSuit === null
      ? 'Lead any card'
      : localPlayer && localPlayer.hand.some((c) => c.suit === game.ledSuit)
      ? `Follow ${SUIT_SYMBOL[game.ledSuit]} ${SUIT_NAME[game.ledSuit]}`
      : 'Void — play THULLA!'
    : currentActor?.botTakeover
    ? 'Bot Active · Playing'
    : 'Making a move';

  const turnPrompt = (() => {
    if (game.isGameOver && game.bhabhiId !== null) {
      return `${game.players[game.bhabhiId].name} is the Bhabhi`;
    }
    if (isAutoAceLead) {
      return `${currentActor?.name ?? 'Player'} holds A♠ — opening first trick`;
    }
    if (isMyTurn) {
      if (game.ledSuit === null) return 'Your lead — play any card';
      const hasSuit = localPlayer?.hand.some((c) => c.suit === game.ledSuit);
      if (hasSuit) {
        return `Your turn — follow ${SUIT_SYMBOL[game.ledSuit]} ${SUIT_NAME[game.ledSuit]}`;
      }
      return `Void in ${SUIT_SYMBOL[game.ledSuit]} — play any card to deliver THULLA!`;
    }
    if (currentActor?.botTakeover) {
      return `${currentActor.name} (Bot Active) to play`;
    }
    return `${currentActor?.name ?? 'Player'} to play`;
  })();

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1600);
  };

  const bhabhiPlayer =
    game.isGameOver && game.bhabhiId !== null
      ? game.players[game.bhabhiId]
      : null;

  const rankedPlayers = game.isGameOver
    ? [...game.players].sort((a, b) => {
        if (a.id === game.bhabhiId) return 1;
        if (b.id === game.bhabhiId) return -1;
        return (a.escapeOrder ?? 99) - (b.escapeOrder ?? 99);
      })
    : [];

  return (
    <main className="relative flex-1 min-h-0 flex flex-col justify-between px-2 sm:px-4 pt-1.5 pb-0.5">
      {/* Hidden-by-Default Compact Top Bar toggled via minimal 'i' (Info) icon */}
      <div className="absolute top-2 left-2.5 right-2.5 z-30 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={() => setInfoBarOpen((open) => !open)}
            aria-expanded={infoBarOpen}
            aria-label={infoBarOpen ? 'Hide table info bar' : 'Show table info bar'}
            title={infoBarOpen ? 'Hide info bar' : 'Table info & controls'}
            className={`flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-sm transition-colors shrink-0 ${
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
            aria-label={
              isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'
            }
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

          {/* Compact expandable top bar */}
          {infoBarOpen && (
            <div className="flex items-center gap-1.5 rounded-xl bg-[#0e1311]/92 border border-amber-200/20 px-2 py-1 shadow-xl backdrop-blur-md overflow-x-auto max-w-[calc(100vw-68px)]">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(true)}
                title="Leave multiplayer room"
                aria-label="Leave multiplayer room"
                className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-red-950/80 border border-stone-700/70 hover:border-red-400/50 text-[11px] font-semibold text-stone-200 hover:text-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Exit</span>
              </button>

              <button
                type="button"
                onClick={handleCopyInvite}
                title="Copy room invite link"
                className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-[11px] font-mono-tabular font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedInvite ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3 text-amber-400" />
                )}
                <span>{room.code}</span>
              </button>

              <div className="flex items-center gap-1.5 px-1 text-[11px] text-stone-300 font-mono-tabular whitespace-nowrap shrink-0">
                <span>T{game.trickNumber}</span>
                <span aria-hidden="true" className="text-stone-600">
                  ·
                </span>
                <span>{game.burnedPile.length} burned</span>
                <span aria-hidden="true" className="text-stone-600">
                  ·
                </span>
                <span className="text-amber-300">
                  Boot {formatCoins(game.bootAmount)}
                </span>
              </div>

              {!isGuest && localPlayer && !localPlayer.escaped && !game.isGameOver && (
                <button
                  type="button"
                  onClick={() => onToggleAutoBot(!localPlayer.botTakeover)}
                  title={
                    localPlayer.botTakeover
                      ? 'Bot is playing your seat — click to take control back'
                      : 'Let a bot play your seat temporarily'
                  }
                  className={`flex items-center gap-1 h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    localPlayer.botTakeover
                      ? 'bg-sky-950/90 border-sky-400 text-sky-100'
                      : 'bg-stone-900/90 hover:bg-stone-800 border-stone-700/70 text-stone-200'
                  }`}
                >
                  <Bot
                    className={`w-3 h-3 ${
                      localPlayer.botTakeover ? 'text-sky-300' : 'text-stone-400'
                    }`}
                  />
                  <span>{localPlayer.botTakeover ? 'Bot Active' : 'Auto-Bot'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleSound}
                title={soundOn ? 'Mute sound' : 'Unmute sound'}
                aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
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

          {/* Conditional Live Guest Count Indicator — shown ONLY when guests > 0 */}
          {!infoBarOpen && room.guests.length > 0 && (
            <div
              title={`${room.guests.length} ${room.guests.length === 1 ? 'guest' : 'guests'} watching live`}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-black/50 border border-sky-400/35 text-[11px] font-mono-tabular font-semibold text-sky-200 backdrop-blur-sm whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                {room.guests.length}{' '}
                {room.guests.length === 1 ? 'guest' : 'guests'}
              </span>
            </div>
          )}
        </div>

        {/* Right-side compact status + Circular Turn Timer tucked cleanly in Top-Right Corner */}
        <div className="flex items-start gap-2 pointer-events-auto shrink-0">
          <div className="flex items-center gap-1.5">
            {infoBarOpen && room.guests.length > 0 && (
              <div
                title={`${room.guests.length} ${room.guests.length === 1 ? 'guest' : 'guests'} watching live`}
                className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-black/60 border border-sky-400/35 text-[11px] font-mono-tabular font-semibold text-sky-200 backdrop-blur-sm whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  {room.guests.length}{' '}
                  {room.guests.length === 1 ? 'guest' : 'guests'}
                </span>
              </div>
            )}

            {connectionStatus === 'reconnecting' && (
              <div className="flex items-center gap-1 h-7 px-2.5 rounded-full bg-amber-950/90 border border-amber-400/60 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Reconnecting...</span>
              </div>
            )}
          </div>

          {!game.isGameOver && (
            <TurnTimerBar
              turnKey={turnTimerKey}
              durationMs={game.turnDurationMs}
              endsAtMs={localEndsAtMs}
              active={turnTimerActive}
              paused={false}
              isHumanTurn={isMyTurn}
              actorName={isMyTurn ? 'Your turn' : currentActor?.name ?? 'Player'}
              statusLabel={turnTimerStatusLabel}
            />
          )}
        </div>
      </div>

      {/* Top-Center Subtle Live Room Notice (e.g., player disconnected -> Bot Active) */}
      {latestNotice && visibleNoticeId === latestNotice.id && !infoBarOpen && (
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 max-w-[60%]">
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-sm whitespace-nowrap truncate ${
              latestNotice.tone === 'warning'
                ? 'bg-sky-950/90 border-sky-400/60 text-sky-100'
                : latestNotice.tone === 'success'
                ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-100'
                : 'bg-stone-900/90 border-stone-600/60 text-stone-200'
            }`}
          >
            {latestNotice.tone === 'warning' && (
              <Bot className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            )}
            <span className="truncate">{latestNotice.text}</span>
          </div>
        </div>
      )}

      {/* Oval Casino Table Stage (CSS skew strictly on table surface) */}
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
            {tableSeats.map(({ player, coord }) => {
              const activePlays = game.resolvingSummary
                ? game.resolvingSummary.plays
                : game.currentTrick;
              const activeLed = game.resolvingSummary
                ? game.resolvingSummary.ledSuit
                : game.ledSuit;
              const highestId =
                getCurrentTrickHighPlay(activePlays, activeLed)?.playerId ?? null;
              return (
                <TableSeat
                  key={player.id}
                  player={player}
                  isCurrentTurn={
                    !game.isGameOver &&
                    game.resolvingSummary === null &&
                    game.currentTurnId === player.id
                  }
                  isTrickLeader={game.trickLeaderId === player.id}
                  isHighestInTrick={highestId === player.id}
                  isBhabhi={game.bhabhiId === player.id}
                  knownCardCount={0}
                  compact={game.players.length >= 7}
                  positionStyle={{
                    left: `${coord.left}%`,
                    top: `${coord.top}%`,
                  }}
                />
              );
            })}

            {/* Center Active Trick Fan */}
            <div className="absolute inset-0 flex items-center justify-center px-16 sm:px-28 pt-8 pb-10">
              <CenterTrick
                plays={game.currentTrick}
                ledSuit={game.ledSuit}
                players={game.players}
                resolvingSummary={game.resolvingSummary}
                statusHint={turnPrompt}
                localSeatId={room.mySeatIndex}
              />
            </div>

            {/* Compact Local Player Status Badge Anchored on Bottom Felt Rim */}
            {!isGuest && localPlayer && (
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 max-w-[92%]">
                <div
                  className={`flex items-center gap-1.5 rounded-full border pl-2.5 pr-1 py-1 text-[11px] sm:text-xs transition-all whitespace-nowrap ${
                    game.bhabhiId === localPlayer.id
                      ? 'bg-red-950/92 border-red-400 text-red-100'
                      : localPlayer.escaped
                      ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-100'
                      : localPlayer.botTakeover
                      ? 'bg-sky-950/90 border-sky-400 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                      : isMyTurn
                      ? 'bg-[#1a130d]/95 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.45)] text-amber-100'
                      : 'bg-[#120e0b]/88 border-stone-600/45 text-stone-200'
                  }`}
                >
                  <span className="font-semibold leading-none">
                    {localPlayer.name}
                  </span>
                  {getCurrentTrickHighPlay(
                    game.resolvingSummary
                      ? game.resolvingSummary.plays
                      : game.currentTrick,
                    game.resolvingSummary
                      ? game.resolvingSummary.ledSuit
                      : game.ledSuit
                  )?.playerId === localPlayer.id && (
                    <span
                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-mono-tabular font-extrabold leading-none shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                      title="Highest card in current trick"
                    >
                      H
                    </span>
                  )}
                  {localPlayer.botTakeover && !localPlayer.escaped && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-sky-300 leading-none">
                      <Bot className="w-2.5 h-2.5 shrink-0" />
                      Bot
                    </span>
                  )}
                  {game.bhabhiId === localPlayer.id ? (
                    <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-red-500/25 border border-red-400/40 text-[9px] font-bold tracking-wide text-red-200 leading-none">
                      BHABHI
                    </span>
                  ) : localPlayer.escaped ? (
                    <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-emerald-500 text-stone-950 text-[10px] font-mono-tabular font-extrabold leading-none shadow-[0_0_10px_rgba(16,185,129,0.4)]">
                      {formatOrdinal(localPlayer.escapeOrder)}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular font-bold text-[11px] leading-none ${
                        localPlayer.cardCount <= 2
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                      }`}
                    >
                      {localPlayer.cardCount}
                    </span>
                  )}
                </div>

                {localPlayer.botTakeover && !localPlayer.escaped && !game.isGameOver ? (
                  <button
                    type="button"
                    onClick={() => onToggleAutoBot(false)}
                    className="rounded-xl bg-sky-500 hover:bg-sky-400 text-stone-950 px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Resume Control
                  </button>
                ) : (
                  isMyTurn && (
                    <span className="hidden sm:inline-block rounded-xl bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-semibold text-amber-100 whitespace-nowrap">
                      {turnPrompt}
                    </span>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tray: Seated Player's Hand (hidden once escaped) OR Guest Watcher Bar */}
      {isGuest ? (
        <section
          aria-label="Guest watcher mode"
          className="relative z-20 shrink-0 w-full max-w-xl mx-auto pb-2 pt-1 px-3"
        >
          <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/30 bg-[#0f1720]/90 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-sky-100 min-w-0">
              <Eye className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-semibold truncate">
                Watching as Guest
              </span>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span className="text-stone-400 truncate">
                Hands hidden · Live table view
              </span>
            </div>
            <span className="font-mono-tabular text-[11px] text-stone-400 shrink-0">
              {room.guests.length} {room.guests.length === 1 ? 'viewer' : 'viewers'}
            </span>
          </div>
        </section>
      ) : (
        (localPlayer?.hand.length ?? 0) > 0 && (
          <section
            aria-label="Your playing hand"
            className="relative z-20 shrink-0 w-full max-w-[1380px] mx-auto"
          >
            <PlayerHand
              hand={localPlayer?.hand ?? []}
              legalCardIds={legalSet}
              isMyTurn={isMyTurn}
              isHuman={!localPlayer?.botTakeover}
              onPlayCard={onPlayCard}
            />
          </section>
        )
      )}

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
            aria-label="Leave multiplayer room"
            className="relative z-10 w-full max-w-sm rounded-2xl bg-[#111513] border border-amber-200/20 p-5 shadow-2xl space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-100">
                Leave room {room.code}?
              </h2>
              <p className="mt-1.5 text-xs text-stone-400 leading-relaxed">
                {isGuest
                  ? 'You will stop watching this table and return to the main menu.'
                  : 'If you leave mid-hand, an AI bot will automatically take over your seat (marked "Bot Active" for everyone) so the table can finish smoothly.'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors"
              >
                Stay at Table
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onLeaveRoom();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white transition-colors"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multiplayer Game Over Modal */}
      {game.isGameOver && bhabhiPlayer && (() => {
        const mySeatPlayer =
          !isGuest && room.mySeatIndex !== null
            ? game.players[room.mySeatIndex]
            : null;
        const localWon = Boolean(
          mySeatPlayer && mySeatPlayer.coinReward > 0
        );
        const totalPot = game.players.length * game.bootAmount;

        return (
          <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain flex min-h-full items-center justify-center p-2 sm:p-4">
            <div
              className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
              aria-hidden="true"
            />
            <ConfettiBurst active={localWon} />
            {settlement && (
              <StreakBonusPopup
                open={settlement.streakBonus > 0 && !streakPopupDismissed}
                streak={settlement.newStreak}
                bonusCoins={settlement.streakBonus}
                newBalance={settlement.newBalance}
                onClose={() => setStreakPopupDismissed(true)}
              />
            )}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Hand Complete Summary"
              className="relative z-10 w-full max-w-md landscape:max-w-2xl my-auto rounded-2xl bg-[#111513] border border-amber-300/30 shadow-2xl flex flex-col landscape:flex-row max-h-[calc(100dvh-1rem)] landscape:max-h-[min(94dvh,420px)] overflow-hidden"
            >
              <div
                className={`shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b landscape:border-b-0 landscape:border-r border-stone-800 text-center landscape:w-64 landscape:flex landscape:flex-col landscape:justify-between landscape:p-3.5 ${
                  mySeatPlayer && !localWon
                    ? 'bg-gradient-to-b from-red-950/70 to-transparent'
                    : 'bg-gradient-to-b from-emerald-950/70 to-transparent'
                }`}
              >
                <div className="landscape:flex-1 landscape:flex landscape:flex-col landscape:justify-center">
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 landscape:w-9 landscape:h-9 rounded-xl sm:rounded-2xl mx-auto mb-1.5 sm:mb-2.5 landscape:mb-1 flex items-center justify-center ${
                      mySeatPlayer && !localWon
                        ? 'bg-red-500/20 text-red-300 border border-red-400/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    }`}
                  >
                    {mySeatPlayer && !localWon ? (
                      <Skull className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
                    ) : (
                      <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 landscape:w-4 landscape:h-4" />
                    )}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl landscape:text-lg font-bold text-stone-100">
                    {bhabhiPlayer.name} is the Bhabhi
                  </h2>
                  <p className="text-[11px] sm:text-xs text-stone-400 mt-0.5 sm:mt-1 font-mono-tabular">
                    {game.trickNumber - 1} tricks · {game.totalThullas} Thullas ·
                    Pot {formatCoins(totalPot)}
                  </p>

                  {mySeatPlayer && (
                    <div
                      className={`mt-2 sm:mt-3 landscape:mt-2 rounded-xl border px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 text-xs ${
                        localWon
                          ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                          : 'bg-red-950/45 border-red-500/35 text-red-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                        <div className="text-left min-w-0">
                          <div className="font-bold truncate text-[11px] sm:text-xs">
                            {mySeatPlayer.coinReward > 0
                              ? `Won +${formatCoins(mySeatPlayer.coinReward)}${
                                  (settlement?.streakBonus ?? mySeatPlayer.streakBonus) > 0
                                    ? ` (+${formatCoins(settlement?.streakBonus ?? mySeatPlayer.streakBonus)})`
                                    : ''
                                }`
                              : `Lost -${formatCoins(game.bootAmount)}`}
                          </div>
                          <div className="text-[10px] opacity-80 font-mono-tabular">
                            Bal: {formatCoins(settlement?.newBalance ?? mySeatPlayer.coins)}
                          </div>
                        </div>
                      </div>
                      {settlement && (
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
                      )}
                    </div>
                  )}
                </div>

                {/* Action buttons embedded in left pane for landscape mode */}
                <div className="hidden landscape:flex flex-col gap-1.5 pt-2 mt-2 border-t border-stone-800/80">
                  {isHost || (room.visibility === 'public' && !isGuest) ? (
                    <button
                      type="button"
                      onClick={onDealAgain}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-bold transition-colors whitespace-nowrap shadow"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Deal Next Hand
                    </button>
                  ) : (
                    <div className="text-center text-[10px] text-stone-400 py-1">
                      Waiting for next hand...
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="flex-1 py-1.5 rounded-xl border border-stone-700 text-[10px] font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap text-center"
                    >
                      Leave
                    </button>
                    {isHost && (
                      <button
                        type="button"
                        onClick={onReturnToLobby}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl border border-stone-700 text-[10px] font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
                      >
                        <Users className="w-3 h-3" />
                        Lobby
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3.5 landscape:p-3 drawer-scroll touch-pan-y overscroll-contain">
                <div className="space-y-1.5">
                  {rankedPlayers.map((p) => {
                    const isLoser = p.id === game.bhabhiId;
                    const wonCoins = p.coinReward > 0;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
                          isLoser
                            ? 'bg-red-950/40 border border-red-500/35 text-red-100'
                            : wonCoins
                            ? 'bg-emerald-950/30 border border-emerald-500/30 text-stone-100'
                            : 'bg-stone-900/70 border border-stone-800/80 text-stone-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-tabular font-bold w-6 text-stone-400 shrink-0">
                            {isLoser ? 'BH' : `#${p.escapeOrder}`}
                          </span>
                          <span className="font-semibold truncate">{p.name}</span>
                          {p.botTakeover && p.isHuman && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 border border-sky-500/40 text-sky-300 whitespace-nowrap">
                              Bot Active
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono-tabular text-[11px] shrink-0">
                          <span
                            className={`font-bold ${
                              wonCoins ? 'text-amber-300' : 'text-red-300/90'
                            }`}
                          >
                            {wonCoins
                              ? `+${formatCoins(p.coinReward)}`
                              : `-${formatCoins(game.bootAmount)}`}
                          </span>
                          <span className="text-stone-500 text-[10px]">
                            {isLoser
                              ? `${p.cardCount} left`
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
                  onClick={onLeaveRoom}
                  className="px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-[11px] sm:text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  Leave
                </button>
                {isHost || (room.visibility === 'public' && !isGuest) ? (
                  <>
                    {isHost && (
                      <button
                        type="button"
                        onClick={onReturnToLobby}
                        className="flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-[11px] sm:text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Lobby
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onDealAgain}
                      className="flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shadow"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Deal Next Hand
                    </button>
                  </>
                ) : (
                  <div className="flex-1 text-center text-xs text-stone-400 py-2">
                    Waiting for next hand...
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </main>
  );
};
