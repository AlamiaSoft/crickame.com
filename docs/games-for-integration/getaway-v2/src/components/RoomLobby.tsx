import React, { useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Crown,
  Eye,
  Globe,
  Link2,
  Lock,
  LogOut,
  Play,
  Plus,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatCoins, STARTING_COINS } from '../engine/economy';
import {
  AnimationSpeed,
  clampPaceSeconds,
  DEFAULT_PACE_SECONDS,
  GameDifficulty,
  HouseRules,
  MAX_PACE_SECONDS,
  MIN_PACE_SECONDS,
  RungVariant,
} from '../engine/types';
import type { RoomRole, RoomSnapshot } from '../multiplayer/types';
import { BootSlider } from './BootSlider';

interface RoomLobbyProps {
  room: RoomSnapshot;
  myCoins: number;
  devMode: boolean;
  error: string | null;
  onDismissError: () => void;
  onFillBot: (seatIndex: number) => void;
  onClearSeat: (seatIndex: number) => void;
  onSwitchRole: (role: RoomRole, seatIndex?: number) => void;
  onSwapSeat?: (seatIndex: number) => void;
  onUpdateSettings: (patch: {
    maxPlayers?: number;
    bootAmount?: number;
    difficulty?: GameDifficulty;
    rules?: HouseRules;
    rungVariant?: RungVariant;
    speed?: AnimationSpeed;
    paceSeconds?: number;
  }) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

const DIFF_LABELS: { id: GameDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  room,
  myCoins,
  devMode,
  error,
  onDismissError,
  onFillBot,
  onClearSeat,
  onSwitchRole,
  onSwapSeat,
  onUpdateSettings,
  onStartGame,
  onLeaveRoom,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const isRung = room.gameType === 'rung';
  const isHost = room.myClientId === room.hostClientId;
  const isPublic = room.visibility === 'public';
  const isSeatedPlayer = room.myRole === 'player';
  const canManageBots = isHost || isSeatedPlayer;

  const filledSeats = room.seats.filter((s) => s.kind !== 'empty').length;
  const openSeats = room.seats.length - filledSeats;

  const underfundedSeat = room.seats.find(
    (s) =>
      s.kind === 'human' &&
      (s.coins ?? STARTING_COINS) < room.bootAmount
  );

  // In Public matches, ANY seated human player can click Start Game once 2+ seats are filled
  // so joined players never have to wait indefinitely for remaining seats!
  const canClickStart = isPublic
    ? (isSeatedPlayer || isHost) && filledSeats >= 2 && !underfundedSeat
    : isHost && filledSeats >= 2 && !underfundedSeat;

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${room.code}`
      : `/?room=${room.code}`;

  const copyText = async (text: string, which: 'url' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (which === 'url') {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } else {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const botDifficultyTag =
    room.difficulty === 'easy'
      ? 'Easy'
      : room.difficulty === 'medium'
      ? 'Medium'
      : 'Hard';

  const currentPace = clampPaceSeconds(
    room.paceSeconds ?? DEFAULT_PACE_SECONDS
  );
  const pacePct =
    ((currentPace - MIN_PACE_SECONDS) / (MAX_PACE_SECONDS - MIN_PACE_SECONDS)) *
    100;

  return (
    <main className="relative flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 py-4 sm:py-6">
      <div
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 35%, rgba(22, 106, 63, 0.35), transparent 72%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-5xl mx-auto space-y-4">
        {/* Top Room Banner */}
        <div className="rounded-2xl bg-[#111714]/95 border border-amber-200/20 p-4 sm:p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onLeaveRoom}
              title="Leave room and return to Main Menu"
              className="flex items-center justify-center w-10 h-10 rounded-xl border border-stone-700/80 bg-stone-900/80 text-stone-300 hover:text-red-200 hover:border-red-400/50 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-100">
                  {isRung ? 'Rung · ' : ''}
                  {isPublic ? 'Public Match' : 'Private Room'}{' '}
                  <span className="font-mono-tabular tracking-[0.16em] text-amber-300">
                    {room.code}
                  </span>
                </h1>
                <span className="inline-flex items-center gap-1 text-xs font-mono-tabular text-emerald-300">
                  {isPublic ? (
                    <Globe className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>
                    {filledSeats}/{room.maxPlayers} seated
                    {isRung
                      ? ` · ${room.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar'}`
                      : ''}
                  </span>
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                {isPublic
                  ? filledSeats < 2
                    ? 'Match invites sent to online players who can afford the boot. Waiting for players to accept...'
                    : 'Ready to play! Click Start Game anytime, or wait for more online players to join.'
                  : 'Share the invite link or code so friends can join as Player or Guest.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPublic && canClickStart && (
              <button
                type="button"
                onClick={onStartGame}
                className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shadow-[0_6px_20px_rgba(16,185,129,0.3)]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Start Game ({filledSeats}P)
              </button>
            )}

            {!isPublic && (
              <>
                <button
                  type="button"
                  onClick={() => copyText(room.code, 'code')}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-700 bg-stone-900/80 hover:border-amber-400/50 text-xs font-semibold text-stone-200 transition-colors whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Code Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                      Copy Code
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => copyText(inviteUrl, 'url')}
                  className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Invite Link Copied!
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      Copy Invite URL
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Error Toast */}
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-xs text-red-100">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-300 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-red-200 hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Balance Warning when a seated player has fewer coins than the chosen boot */}
        {underfundedSeat && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/45 bg-amber-950/50 px-4 py-2.5 text-xs text-amber-100">
            <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {underfundedSeat.name} has{' '}
              <strong className="font-mono-tabular">
                {formatCoins(underfundedSeat.coins ?? 0)}
              </strong>{' '}
              coins and needs{' '}
              <strong className="font-mono-tabular">
                {formatCoins(room.bootAmount)}
              </strong>{' '}
              to boot in. Lower the boot slider to start.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Columns: Table Seats + Guests */}
          <div className="lg:col-span-7 space-y-4">
            <section className="rounded-2xl bg-[#111714]/95 border border-amber-200/15 p-4 sm:p-5 shadow-xl space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-stone-100 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    Table Seats ({filledSeats}/{room.maxPlayers})
                  </h2>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    {openSeats > 0
                      ? isPublic
                        ? `Open seats accept online players, or click + Fill Bot to add a ${botDifficultyTag} bot.`
                        : `Unfilled seats wait for friends, or click + Fill Bot to add a ${botDifficultyTag} bot.`
                      : 'All seats filled — ready to deal!'}
                  </p>
                </div>

                {isSeatedPlayer ? (
                  <button
                    type="button"
                    onClick={() => onSwitchRole('guest')}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-700 bg-stone-900/70 hover:border-sky-400/50 text-[11px] font-semibold text-stone-300 hover:text-sky-200 transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Watch as Guest
                  </button>
                ) : (
                  openSeats > 0 && (
                    <button
                      type="button"
                      onClick={() => onSwitchRole('player')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Take Open Seat
                    </button>
                  )
                )}
              </div>

              {/* Seats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.seats.map((seat) => {
                  const isMe =
                    seat.kind === 'human' && seat.clientId === room.myClientId;

                  if (seat.kind === 'empty') {
                    const teamLabel = seat.seatIndex % 2 === 0 ? 'Team A' : 'Team B';
                    return (
                      <div
                        key={seat.seatIndex}
                        className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-stone-700/80 bg-stone-950/50 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-center text-xs font-mono-tabular text-stone-500 shrink-0">
                            {seat.seatIndex + 1}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-400">
                              <span>Open Seat</span>
                              {isRung && (
                                <span
                                  className={`text-[10px] font-bold ${
                                    seat.seatIndex % 2 === 0
                                      ? 'text-emerald-300'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  · {teamLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-stone-500">
                              {isPublic ? 'Inviting online' : 'Waiting for friend'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {room.myRole === 'guest' && (
                            <button
                              type="button"
                              onClick={() =>
                                onSwitchRole('player', seat.seatIndex)
                              }
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap"
                            >
                              <UserPlus className="w-3 h-3" />
                              Sit
                            </button>
                          )}
                          {isRung && isSeatedPlayer && onSwapSeat && (
                            <button
                              type="button"
                              onClick={() => onSwapSeat(seat.seatIndex)}
                              title={`Move to Seat ${seat.seatIndex + 1} (${teamLabel})`}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap"
                            >
                              Move
                            </button>
                          )}
                          {canManageBots && (
                            <button
                              type="button"
                              onClick={() => onFillBot(seat.seatIndex)}
                              title={`Fill Seat ${seat.seatIndex + 1} with a ${botDifficultyTag} bot`}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-900/50 hover:bg-emerald-800/70 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <Bot className="w-3 h-3" />
                              Fill Bot
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (seat.kind === 'bot') {
                    const teamLabel = seat.seatIndex % 2 === 0 ? 'Team A' : 'Team B';
                    return (
                      <div
                        key={seat.seatIndex}
                        className="flex items-center justify-between gap-2 rounded-xl border border-emerald-700/45 bg-emerald-950/30 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-100 truncate">
                              <span className="truncate">{seat.name}</span>
                              {isRung && (
                                <span
                                  className={`text-[10px] font-bold shrink-0 ${
                                    seat.seatIndex % 2 === 0
                                      ? 'text-emerald-300'
                                      : 'text-amber-300'
                                  }`}
                                >
                                  {teamLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-emerald-300/90 font-mono-tabular">
                              AI Bot · {botDifficultyTag}
                            </div>
                          </div>
                        </div>

                        {canManageBots && (
                          <button
                            type="button"
                            onClick={() => onClearSeat(seat.seatIndex)}
                            title="Remove bot and reopen seat"
                            aria-label={`Remove ${seat.name}`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-red-200 hover:bg-red-950/60 transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  }

                  const shortOnCoins =
                    (seat.coins ?? STARTING_COINS) < room.bootAmount;
                  const teamLabel = seat.seatIndex % 2 === 0 ? 'Team A' : 'Team B';

                  return (
                    <div
                      key={seat.seatIndex}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                        shortOnCoins
                          ? 'border-red-400/70 bg-red-950/30'
                          : isMe
                          ? 'border-amber-400/70 bg-amber-500/10'
                          : 'border-stone-700/80 bg-stone-900/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isMe
                              ? 'bg-amber-500/25 text-amber-200'
                              : 'bg-stone-800 text-stone-200'
                          }`}
                        >
                          {seat.isHost ? (
                            <Crown className="w-4 h-4 text-amber-300" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-stone-100 truncate">
                              {seat.name}
                            </span>
                            {isMe && (
                              <span className="text-[10px] font-bold text-amber-300">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
                            <span>{seat.isHost ? 'Host' : 'Player'}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono-tabular ${
                                shortOnCoins
                                  ? 'text-red-300 font-semibold'
                                  : 'text-amber-300/90'
                              }`}
                            >
                              {formatCoins(seat.coins ?? STARTING_COINS)} coins
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isRung && (
                          <div
                            className={`text-[10px] font-bold ${
                              seat.seatIndex % 2 === 0
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {teamLabel}
                          </div>
                        )}
                        <span className="text-[10px] font-mono-tabular text-stone-500">
                          Seat {seat.seatIndex + 1}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Guests Watching Rail (only show count when > 0 or empty info) */}
            {room.guests.length > 0 && (
              <section className="rounded-2xl bg-[#111714]/90 border border-stone-800/90 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    {room.guests.length}{' '}
                    {room.guests.length === 1 ? 'guest' : 'guests'} watching
                  </h3>
                  <span className="text-[11px] text-stone-500">
                    Hands hidden · Live table view
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-300">
                  {room.guests.map((g, idx) => (
                    <React.Fragment key={g.clientId}>
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-stone-600">
                          ·
                        </span>
                      )}
                      <span
                        className={
                          g.clientId === room.myClientId
                            ? 'text-sky-300 font-semibold'
                            : ''
                        }
                      >
                        {g.name}
                        {g.clientId === room.myClientId ? ' (You)' : ''}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right 5 Columns: Room Settings & Start Game CTA */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111714]/95 border border-amber-200/15 p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-stone-100">
                Table Settings
              </h2>
              {!isHost && (
                <span className="text-[11px] text-stone-400">
                  Controlled by Host
                </span>
              )}
            </div>

            {/* Balance-Capped Host Boot Slider */}
            <BootSlider
              value={room.bootAmount}
              maxBalance={isHost ? myCoins : Math.max(myCoins, room.bootAmount)}
              playerCount={isRung ? 4 : Math.max(2, filledSeats)}
              gameType={room.gameType}
              disabled={!isHost}
              label="Table Boot"
              onChange={(nextBoot) =>
                onUpdateSettings({ bootAmount: nextBoot })
              }
            />

            {/* Max Seats (Getaway) or Rung Variant (Rung 2v2) */}
            {isRung ? (
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-xs font-semibold text-stone-200">
                    Rung Rule Variant
                  </span>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    4 seats (2v2)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                  {(
                    [
                      { id: 'single_sar', label: 'Single Sar' },
                      { id: 'double_sar', label: 'Double Sar' },
                    ] as { id: RungVariant; label: string }[]
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ rungVariant: v.id })}
                      className={`py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        room.rungVariant === v.id
                          ? 'bg-amber-500 text-stone-950'
                          : isHost
                          ? 'text-stone-300 hover:bg-stone-800'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-xs font-semibold text-stone-200">
                    Max Seats
                  </span>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    {room.maxPlayers} seats
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ maxPlayers: n })}
                      className={`py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                        room.maxPlayers === n
                          ? 'bg-amber-500 text-stone-950'
                          : isHost
                          ? 'text-stone-300 hover:bg-stone-800'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bot Difficulty */}
            <div>
              <span className="block text-xs font-semibold text-stone-200 mb-1.5">
                Bot Difficulty
              </span>
              <div className="grid grid-cols-3 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                {DIFF_LABELS.map((lvl) => {
                  const active = room.difficulty === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onUpdateSettings({ difficulty: lvl.id })}
                      className={`flex items-center justify-center py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-stone-950'
                          : isHost
                          ? 'text-stone-400 hover:text-stone-100 hover:bg-stone-800'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Throw Pace (1s – 20s, Normal default 3s) */}
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <label
                  htmlFor="lobby-pace-slider"
                  className="text-xs font-semibold text-stone-200"
                >
                  Card Pace
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono-tabular font-bold text-emerald-300">
                    {room.speed === 'instant'
                      ? 'Instant'
                      : currentPace === DEFAULT_PACE_SECONDS
                      ? `${currentPace}s (Normal)`
                      : `${currentPace}s`}
                  </span>
                  {devMode && isHost && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          speed: room.speed === 'instant' ? 'normal' : 'instant',
                        })
                      }
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                        room.speed === 'instant'
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-stone-900 border-stone-700 text-stone-400'
                      }`}
                    >
                      Instant
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-stone-950/80 border border-stone-800 px-3 py-2.5 space-y-1.5">
                <input
                  id="lobby-pace-slider"
                  type="range"
                  min={MIN_PACE_SECONDS}
                  max={MAX_PACE_SECONDS}
                  step={1}
                  disabled={!isHost}
                  value={currentPace}
                  onChange={(e) =>
                    onUpdateSettings({
                      speed: 'normal',
                      paceSeconds: clampPaceSeconds(Number(e.target.value)),
                    })
                  }
                  style={{
                    background: `linear-gradient(to right, #10b981 0%, #10b981 ${pacePct}%, #292524 ${pacePct}%, #292524 100%)`,
                  }}
                  className="boot-slider w-full"
                />
                <div className="flex items-center justify-between text-[10px] font-mono-tabular text-stone-500">
                  <span>{MIN_PACE_SECONDS}s</span>
                  <span>{DEFAULT_PACE_SECONDS}s (Default)</span>
                  <span>{MAX_PACE_SECONDS}s</span>
                </div>
              </div>
            </div>

            {/* Getaway House Rules (hidden in Rung rooms) */}
            {!isRung && (
              <div className="space-y-2.5 pt-1 border-t border-stone-800/80">
                <div>
                  <span className="block text-[11px] font-semibold text-stone-300 mb-1">
                    Thulla Lead Rule
                  </span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings({
                          rules: { ...room.rules, thullaLeadRule: 'victim' },
                        })
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                        room.rules.thullaLeadRule === 'victim'
                          ? 'bg-stone-700 text-amber-200'
                          : isHost
                          ? 'text-stone-400 hover:text-stone-200'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      Victim Leads
                    </button>
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings({
                          rules: { ...room.rules, thullaLeadRule: 'highest' },
                        })
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                        room.rules.thullaLeadRule === 'highest'
                          ? 'bg-stone-700 text-amber-200'
                          : isHost
                          ? 'text-stone-400 hover:text-stone-200'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      Highest Card Leads
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-stone-300 mb-1">
                    Last Card Escape Rule
                  </span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings({
                          rules: {
                            ...room.rules,
                            lastCardEscapeRule: 'immediate',
                          },
                        })
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                        room.rules.lastCardEscapeRule === 'immediate'
                          ? 'bg-stone-700 text-amber-200'
                          : isHost
                          ? 'text-stone-400 hover:text-stone-200'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      Immediate Escape
                    </button>
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() =>
                        onUpdateSettings({
                          rules: {
                            ...room.rules,
                            lastCardEscapeRule: 'mustLead',
                          },
                        })
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                        room.rules.lastCardEscapeRule === 'mustLead'
                          ? 'bg-stone-700 text-amber-200'
                          : isHost
                          ? 'text-stone-400 hover:text-stone-200'
                          : 'text-stone-500 cursor-default'
                      }`}
                    >
                      Must Lead
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Start Game Action */}
            <div className="pt-1">
              {isPublic ? (
                <button
                  type="button"
                  disabled={!canClickStart}
                  onClick={onStartGame}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-800 disabled:text-stone-500 text-white text-sm font-bold transition-colors shadow-[0_8px_24px_rgba(16,185,129,0.28)]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {filledSeats < 2
                    ? 'Waiting for 1+ player (or + Fill Bot)'
                    : isRung && filledSeats < 4
                    ? `Start Rung 2v2 (${4 - filledSeats} Bot Fill · ${formatCoins(room.bootAmount)})`
                    : `Start Game (${filledSeats}P · ${formatCoins(room.bootAmount)} Boot)`}
                </button>
              ) : isHost ? (
                <button
                  type="button"
                  disabled={!canClickStart}
                  onClick={onStartGame}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 text-sm font-bold transition-colors shadow-[0_8px_24px_rgba(245,158,11,0.28)]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {filledSeats < 2
                    ? 'Fill at least 2 seats to start'
                    : isRung && filledSeats < 4
                    ? `Deal Rung 2v2 (${4 - filledSeats} Bot Fill · ${formatCoins(room.bootAmount)})`
                    : `Deal & Start (${filledSeats}P · ${formatCoins(room.bootAmount)} Boot)`}
                </button>
              ) : (
                <div className="w-full rounded-xl border border-stone-800 bg-stone-950/80 py-3 px-4 text-center text-xs text-stone-300">
                  Waiting for room host to deal the hand...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
