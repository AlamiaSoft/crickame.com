import React, { useEffect, useState } from 'react';
import { Award, Lock, Play, Plus, RefreshCw, Trophy } from 'lucide-react';
import { formatCoins } from '../engine/economy';
import type {
  ClubGameType,
  TournamentMatch,
  TournamentRecord,
} from '../server/clubStore';

interface TournamentsViewProps {
  clientId: string;
  playerName: string;
  tournaments: TournamentRecord[];
  loading: boolean;
  error: string | null;
  hasClubPass: boolean;
  onRefresh: () => void;
  onCreateTournament: (input: {
    playerName: string;
    name: string;
    gameType: ClubGameType;
    rungVariant: 'single_sar' | 'double_sar';
    size: 4 | 8;
    bootAmount: number;
  }) => Promise<TournamentRecord | null>;
  onJoinTournament: (tournamentId: string, playerName: string) => Promise<TournamentRecord | null>;
  onPlayBracketMatch: (tournament: TournamentRecord, match: TournamentMatch, roundLabel: string) => void;
  onOpenPass: () => void;
}

function getRoundLabel(totalRounds: number, roundIdx: number): string {
  const remaining = totalRounds - roundIdx;
  if (remaining === 1) return 'Final';
  if (remaining === 2) return 'Semifinals';
  return 'Quarterfinals';
}

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  clientId,
  playerName,
  tournaments,
  loading,
  error,
  hasClubPass,
  onRefresh,
  onCreateTournament,
  onJoinTournament,
  onPlayBracketMatch,
  onOpenPass,
}) => {
  const [selectedId, setSelectedId] = useState<string>('');
  const [createOpen, setCreateOpen] = useState(false);

  const [cupName, setCupName] = useState('');
  const [gameType, setGameType] = useState<ClubGameType>('getaway');
  const [rungVariant, setRungVariant] = useState<'single_sar' | 'double_sar'>('single_sar');
  const [size, setSize] = useState<4 | 8>(4);
  const [bootAmount, setBootAmount] = useState(100);

  useEffect(() => {
    if (!selectedId && tournaments.length > 0) {
      setSelectedId(tournaments[0].id);
    }
  }, [tournaments, selectedId]);

  const selected = tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (size === 8 && !hasClubPass) {
      onOpenPass();
      return;
    }
    const created = await onCreateTournament({
      playerName: playerName || 'Player',
      name: cupName.trim() || (gameType === 'rung' ? 'Rung Knockout Cup' : 'Bhabi Knockout Cup'),
      gameType,
      rungVariant,
      size,
      bootAmount,
    });
    if (created) {
      setSelectedId(created.id);
      setCupName('');
      setCreateOpen(false);
    }
  };

  const isEntrant = Boolean(selected?.entrants.some((e) => e.id === clientId));

  // Find the player's current ready match in the selected tournament
  let myNextMatch: { match: TournamentMatch; roundLabel: string } | null = null;
  if (selected) {
    for (let r = 0; r < selected.rounds.length; r++) {
      for (const m of selected.rounds[r]) {
        if (
          m.status === 'ready' &&
          (m.playerA?.id === clientId || m.playerB?.id === clientId)
        ) {
          myNextMatch = {
            match: m,
            roundLabel: getRoundLabel(selected.rounds.length, r),
          };
          break;
        }
      }
      if (myNextMatch) break;
    }
  }

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-amber-200/12 pb-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
              Knockout Tournaments
            </h1>
            <p className="mt-1 text-sm text-stone-400">
              Enter 4-player or 8-player Bhabi Thulla and Rung cups. Win every round to claim the trophy.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Host Cup
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Create Tournament Form */}
        {createOpen && (
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-amber-400/30 bg-[#121714] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-amber-100">
                Create Knockout Bracket
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-xs text-stone-400 hover:text-stone-200"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">Cup Title</span>
                <input
                  type="text"
                  maxLength={40}
                  value={cupName}
                  onChange={(e) => setCupName(e.target.value)}
                  placeholder="Midnight Ace Cup"
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                />
              </label>

              <div className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200 block">Game</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGameType('getaway')}
                    className={`h-9 rounded-lg border text-xs font-semibold ${
                      gameType === 'getaway'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400'
                    }`}
                  >
                    Bhabi
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameType('rung')}
                    className={`h-9 rounded-lg border text-xs font-semibold ${
                      gameType === 'rung'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400'
                    }`}
                  >
                    Rung
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200 block">Bracket Size</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSize(4)}
                    className={`h-9 rounded-lg border text-xs font-semibold ${
                      size === 4
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400'
                    }`}
                  >
                    4 Players
                  </button>
                  <button
                    type="button"
                    onClick={() => setSize(8)}
                    className={`h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 ${
                      size === 8
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400'
                    }`}
                  >
                    {!hasClubPass && <Lock className="w-3 h-3 text-amber-400" />}
                    8 Players
                  </button>
                </div>
              </div>

              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">Entry Stakes</span>
                <select
                  value={bootAmount}
                  onChange={(e) => setBootAmount(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                >
                  {[0, 50, 100, 250, 500].map((amt) => (
                    <option key={amt} value={amt}>
                      {amt === 0 ? 'Friendly (Free)' : `${formatCoins(amt)} Coins`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {gameType === 'rung' && (
              <div className="flex items-center gap-3 text-xs text-stone-300">
                <span>Rung Rule:</span>
                <button
                  type="button"
                  onClick={() => setRungVariant('single_sar')}
                  className={`px-2.5 py-1 rounded border ${
                    rungVariant === 'single_sar'
                      ? 'border-amber-400 text-amber-200 bg-amber-500/15'
                      : 'border-stone-700 text-stone-400'
                  }`}
                >
                  Single Sar
                </button>
                <button
                  type="button"
                  onClick={() => setRungVariant('double_sar')}
                  className={`px-2.5 py-1 rounded border ${
                    rungVariant === 'double_sar'
                      ? 'border-amber-400 text-amber-200 bg-amber-500/15'
                      : 'border-stone-700 text-stone-400'
                  }`}
                >
                  Double Sar
                </button>
              </div>
            )}
            <div className="flex justify-end pt-2 border-t border-stone-800">
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold whitespace-nowrap"
              >
                {size === 8 && !hasClubPass ? 'Unlock 8-Player Cups' : 'Seed & Start Cup'}
              </button>
            </div>
          </form>
        )}

        {/* Tournament Selector + Bracket Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <aside className="lg:col-span-4 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-400 px-1 block">
              Active &amp; Completed Cups ({tournaments.length})
            </span>
            <div className="divide-y divide-stone-800/80 rounded-xl border border-stone-800 bg-[#101412] overflow-hidden">
              {tournaments.map((cup) => {
                const isSelected = selected?.id === cup.id;
                const wonCup = cup.championId === clientId;
                return (
                  <button
                    key={cup.id}
                    type="button"
                    onClick={() => setSelectedId(cup.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      isSelected ? 'bg-amber-500/12' : 'hover:bg-stone-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-stone-100 truncate">
                        {cup.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-300 shrink-0">
                        {cup.size}P
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-400 font-mono-tabular">
                      <span>
                        {cup.gameType === 'rung' ? 'Rung' : 'Bhabi Thulla'} ·{' '}
                        {cup.bootAmount === 0 ? 'Free' : `${formatCoins(cup.bootAmount)} boot`}
                      </span>
                      <span
                        className={
                          wonCup
                            ? 'text-amber-300 font-sans font-semibold'
                            : cup.status === 'completed'
                            ? 'text-stone-500'
                            : 'text-emerald-400 font-sans font-medium'
                        }
                      >
                        {wonCup
                          ? 'Champion'
                          : cup.status === 'completed'
                          ? 'Finished'
                          : cup.status === 'active'
                          ? 'In Progress'
                          : 'Open'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="lg:col-span-8 space-y-4">
            {selected ? (
              <div className="rounded-xl border border-amber-200/15 bg-[#101412] p-5 space-y-5">
                {/* Cup Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-800 pb-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-stone-100">
                      {selected.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-400 font-mono-tabular">
                      {selected.gameType === 'rung'
                        ? `Rung (${selected.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar'})`
                        : 'Bhabi Thulla'}{' '}
                      · {selected.size}-Player Knockout · Boot{' '}
                      {selected.bootAmount === 0 ? 'Free' : formatCoins(selected.bootAmount)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isEntrant && selected.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => onJoinTournament(selected.id, playerName || 'Player')}
                        className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        Enter Bracket
                      </button>
                    )}

                    {myNextMatch && (
                      <button
                        type="button"
                        onClick={() =>
                          onPlayBracketMatch(selected, myNextMatch!.match, myNextMatch!.roundLabel)
                        }
                        className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play {myNextMatch.roundLabel}
                      </button>
                    )}
                  </div>
                </div>

                {/* Champion Banner */}
                {selected.status === 'completed' && selected.championName && (
                  <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                      <div>
                        <div className="text-xs text-amber-200/80 uppercase tracking-wider font-semibold">
                          Tournament Champion
                        </div>
                        <div className="font-display text-base font-bold text-amber-100">
                          {selected.championName}
                          {selected.championId === clientId ? ' (You)' : ''}
                        </div>
                      </div>
                    </div>
                    <Award className="w-5 h-5 text-amber-300/70" />
                  </div>
                )}

                {/* Bracket Rounds Grid */}
                <div
                  className={`grid gap-4 ${
                    selected.rounds.length === 3
                      ? 'grid-cols-1 md:grid-cols-3'
                      : 'grid-cols-1 md:grid-cols-2'
                  }`}
                >
                  {selected.rounds.map((round, rIdx) => {
                    const label = getRoundLabel(selected.rounds.length, rIdx);
                    return (
                      <div key={rIdx} className="space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 pb-1 border-b border-stone-800/80">
                          {label}
                        </div>
                        <div className="space-y-3">
                          {round.map((match) => {
                            const involvesMe =
                              match.playerA?.id === clientId || match.playerB?.id === clientId;
                            const playable = match.status === 'ready' && involvesMe;
                            return (
                              <div
                                key={match.id}
                                className={`rounded-lg border p-3 space-y-1.5 ${
                                  playable
                                    ? 'border-emerald-400/60 bg-emerald-950/25'
                                    : 'border-stone-800 bg-[#0d110f]'
                                }`}
                              >
                                {[match.playerA, match.playerB].map((slot, sIdx) => {
                                  const isWinner = Boolean(slot && match.winnerId === slot.id);
                                  const isMe = slot?.id === clientId;
                                  return (
                                    <div
                                      key={sIdx}
                                      className={`flex items-center justify-between text-xs py-1 px-2 rounded ${
                                        isWinner
                                          ? 'bg-amber-500/15 text-amber-200 font-semibold'
                                          : 'text-stone-300'
                                      }`}
                                    >
                                      <span className="truncate">
                                        {slot ? slot.name : 'TBD'}
                                        {isMe ? ' (You)' : ''}
                                      </span>
                                      {isWinner && (
                                        <span className="font-mono-tabular text-[10px] text-amber-300">
                                          WIN
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}

                                {playable && (
                                  <button
                                    type="button"
                                    onClick={() => onPlayBracketMatch(selected, match, label)}
                                    className="w-full mt-1.5 h-8 rounded-md bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    Play Match Now
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-stone-800 bg-[#101412] p-8 text-center text-sm text-stone-400">
                Select or host a knockout cup to view the bracket.
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
