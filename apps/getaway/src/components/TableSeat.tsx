import React from 'react';
import { Bot, WifiOff } from 'lucide-react';
import { PlayerState } from '../engine/types';
import { SanitizedPlayerState } from '../multiplayer/types';

export type TableSeatPlayer = PlayerState | SanitizedPlayerState;

interface TableSeatProps {
  player: TableSeatPlayer;
  isCurrentTurn: boolean;
  isTrickLeader: boolean;
  isHighestInTrick?: boolean;
  isBhabhi: boolean;
  knownCardCount: number;
  positionStyle: React.CSSProperties;
  compact?: boolean;
  onInspectSeat?: (seatId: number) => void;
}

function getCardCount(player: TableSeatPlayer): number {
  return 'cardCount' in player ? player.cardCount : player.hand.length;
}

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

export const TableSeat: React.FC<TableSeatProps> = ({
  player,
  isCurrentTurn,
  isTrickLeader,
  isHighestInTrick = false,
  isBhabhi,
  knownCardCount,
  positionStyle,
  compact = false,
  onInspectSeat,
}) => {
  const cardCount = getCardCount(player);
  const botTakeover = 'botTakeover' in player ? player.botTakeover : false;
  const botTakeoverReason =
    'botTakeoverReason' in player ? player.botTakeoverReason : null;
  const isConnected = 'connected' in player ? player.connected : true;
  const isDisconnected = player.isHuman && !isConnected;
  const showBotActiveBadge =
    player.isHuman && botTakeover && !player.escaped && !isBhabhi;

  const tooltip = onInspectSeat
    ? `Inspect ${player.name} (${cardCount}${knownCardCount > 0 ? `, ${knownCardCount} known` : ''})`
    : showBotActiveBadge
    ? botTakeoverReason === 'disconnected'
      ? `${player.name} disconnected — Bot Active`
      : `${player.name} — Bot Active`
    : `${player.name} (${cardCount})`;

  return (
    <div
      style={positionStyle}
      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-auto"
    >
      {/* Compact Bot Active indicator strictly when a human seat has bot takeover enabled */}
      {showBotActiveBadge && (
        <div
          className="mb-0.5 flex items-center gap-0.5 rounded bg-sky-950/95 border border-sky-400/70 px-1 py-[1px] text-[8px] font-bold uppercase tracking-wider text-sky-200 shadow-sm whitespace-nowrap"
          title={tooltip}
        >
          <Bot className="w-2.5 h-2.5 text-sky-300 shrink-0" />
          <span>Bot</span>
          {isDisconnected && (
            <WifiOff className="w-2 h-2 text-amber-300 shrink-0" />
          )}
        </div>
      )}

      {/* Compact Seat Badge: Nick + Numeric Card Count Badge */}
      <button
        type="button"
        onClick={() => onInspectSeat?.(player.id)}
        disabled={!onInspectSeat}
        title={tooltip}
        className={`group relative flex items-center gap-1.5 rounded-full border pl-2.5 pr-1 py-1 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          !onInspectSeat ? 'cursor-default' : ''
        } ${
          isBhabhi
            ? 'bg-red-950/92 border-red-400/75 shadow-[0_0_18px_rgba(239,68,68,0.45)]'
            : player.escaped
            ? 'bg-emerald-950/80 border-emerald-500/45 opacity-85'
            : isCurrentTurn
            ? showBotActiveBadge
              ? 'bg-[#101824]/95 border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.5)] scale-[1.05]'
              : 'bg-[#1a130d]/95 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.5)] scale-[1.05]'
            : showBotActiveBadge
            ? 'bg-[#101620]/90 border-sky-500/55 shadow-[0_0_10px_rgba(56,189,248,0.2)]'
            : 'bg-[#13100d]/88 border-stone-600/45 hover:border-amber-400/50'
        }`}
      >
        {/* Nickname + Trick Leader Star */}
        <span
          className={`font-semibold text-stone-100 truncate leading-none ${
            compact
              ? 'text-[10px] max-w-[54px] sm:max-w-[72px]'
              : 'text-[11px] sm:text-xs max-w-[66px] sm:max-w-[92px]'
          }`}
        >
          {player.name}
        </span>

        {isHighestInTrick && (
          <span
            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-mono-tabular font-extrabold leading-none shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
            title="Highest card in current trick"
          >
            H
          </span>
        )}

        {isTrickLeader && !player.escaped && !isHighestInTrick && (
          <span
            className="text-[9px] font-bold text-amber-400 leading-none shrink-0"
            title="Current trick leader"
          >
            ★
          </span>
        )}

        {/* Compact Numeric Count / Escaped / Bhabhi Badge */}
        {isBhabhi ? (
          <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-red-500/25 border border-red-400/40 text-[9px] font-bold tracking-wide text-red-200 leading-none shrink-0">
            BHABHI
          </span>
        ) : player.escaped ? (
          <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-emerald-500 text-stone-950 text-[10px] font-mono-tabular font-extrabold leading-none shrink-0 shadow-[0_0_10px_rgba(16,185,129,0.4)]">
            {formatOrdinal(player.escapeOrder)}
          </span>
        ) : (
          <span
            className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular font-bold text-[11px] leading-none shrink-0 ${
              cardCount <= 2
                ? 'bg-amber-400 text-stone-950'
                : isCurrentTurn
                ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                : 'bg-stone-800/95 text-stone-100 border border-stone-700/70'
            }`}
          >
            {cardCount}
          </span>
        )}
      </button>
    </div>
  );
};
