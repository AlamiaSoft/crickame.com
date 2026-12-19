import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Spade,
  Trophy,
  Users,
} from 'lucide-react';
import { formatCoins } from '../engine/economy';
import type { ClubGameType, ClubRecord, ClubTableTheme } from '../server/clubStore';

interface ClubsViewProps {
  clientId: string;
  playerName: string;
  clubs: ClubRecord[];
  loading: boolean;
  error: string | null;
  hasClubPass: boolean;
  initialJoinCode?: string;
  onRefresh: () => void;
  onCreateClub: (input: {
    founderName: string;
    name: string;
    motto: string;
    defaultGame: ClubGameType;
    rungVariant: 'single_sar' | 'double_sar';
    defaultSeats: number;
    defaultBoot: number;
    theme: ClubTableTheme;
    isPublic: boolean;
  }) => Promise<ClubRecord | null>;
  onJoinClub: (code: string, playerName: string) => Promise<ClubRecord | null>;
  onLaunchClubTable: (club: ClubRecord) => Promise<void>;
  onJoinLiveClubRoom: (club: ClubRecord, roomCode: string) => void;
  onOpenPass: () => void;
}

const BOOT_OPTIONS = [0, 50, 100, 250, 500];

export const ClubsView: React.FC<ClubsViewProps> = ({
  clientId,
  playerName,
  clubs,
  loading,
  error,
  hasClubPass,
  initialJoinCode = '',
  onRefresh,
  onCreateClub,
  onJoinClub,
  onLaunchClubTable,
  onJoinLiveClubRoom,
  onOpenPass,
}) => {
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState(initialJoinCode);
  const [createOpen, setCreateOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);

  // Create club form state
  const [clubName, setClubName] = useState('');
  const [clubMotto, setClubMotto] = useState('');
  const [defaultGame, setDefaultGame] = useState<ClubGameType>('getaway');
  const [rungVariant, setRungVariant] = useState<'single_sar' | 'double_sar'>('single_sar');
  const [defaultSeats, setDefaultSeats] = useState(4);
  const [defaultBoot, setDefaultBoot] = useState(100);
  const [theme, setTheme] = useState<ClubTableTheme>('emerald');
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    if (!selectedCode && clubs.length > 0) {
      setSelectedCode(clubs[0].code);
    }
  }, [clubs, selectedCode]);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCodeInput(initialJoinCode);
    }
  }, [initialJoinCode]);

  const selectedClub = clubs.find((c) => c.code === selectedCode) ?? clubs[0] ?? null;
  const myOwnedClubsCount = clubs.filter((c) => c.founderClientId === clientId).length;
  const needsPassForMoreClubs = myOwnedClubsCount >= 1 && !hasClubPass;

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const joined = await onJoinClub(joinCodeInput, playerName || 'Player');
    if (joined) {
      setSelectedCode(joined.code);
      setJoinCodeInput('');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needsPassForMoreClubs) {
      onOpenPass();
      return;
    }
    const created = await onCreateClub({
      founderName: playerName || 'Host',
      name: clubName,
      motto: clubMotto,
      defaultGame,
      rungVariant,
      defaultSeats: defaultGame === 'rung' ? 4 : defaultSeats,
      defaultBoot,
      theme,
      isPublic,
    });
    if (created) {
      setSelectedCode(created.code);
      setClubName('');
      setClubMotto('');
      setCreateOpen(false);
    }
  };

  const handleCopyInvite = async (code: string) => {
    const url = `${window.location.origin}${window.location.pathname}?club=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setCopiedCode(null);
    }
  };

  const handleLaunchTable = async (club: ClubRecord) => {
    setLaunching(true);
    try {
      await onLaunchClubTable(club);
    } finally {
      setLaunching(false);
    }
  };

  const isMemberOfSelected = Boolean(
    selectedClub?.members.some((m) => m.clientId === clientId)
  );

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-amber-200/12 pb-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
              Private Card Clubs
            </h1>
            <p className="mt-1 text-sm text-stone-400">
              Host recurring friend tables, share a club code, and track season standings together.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJoinSubmit} className="flex items-center gap-1.5">
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Club code"
                  maxLength={8}
                  aria-label="Club invite code"
                  className="w-32 sm:w-36 h-9 pl-8 pr-2.5 rounded-lg bg-[#151a17] border border-stone-700/80 text-xs font-mono-tabular uppercase tracking-wider text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 transition-colors whitespace-nowrap"
              >
                Join Club
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                if (needsPassForMoreClubs) {
                  onOpenPass();
                } else {
                  setCreateOpen((v) => !v);
                }
              }}
              className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {needsPassForMoreClubs ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {needsPassForMoreClubs ? 'Unlock Unlimited Clubs' : 'Create Club'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Create Club Inline Panel */}
        {createOpen && (
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-xl border border-amber-400/30 bg-[#121714] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-amber-100">
                Found a New Card Club
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-xs text-stone-400 hover:text-stone-200"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">Club Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Friday Night Bhabi"
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                />
              </label>
              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">House Motto</span>
                <input
                  type="text"
                  maxLength={80}
                  value={clubMotto}
                  onChange={(e) => setClubMotto(e.target.value)}
                  placeholder="No mercy on the Ace of Spades"
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                />
              </label>
              <div className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200 block">Primary Format</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDefaultGame('getaway')}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      defaultGame === 'getaway'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    Bhabi Thulla
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultGame('rung')}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                      defaultGame === 'rung'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0d110f] border-stone-700 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    Rung (4P)
                  </button>
                </div>
              </div>
              {defaultGame === 'getaway' ? (
                <label className="space-y-1.5 text-xs text-stone-300">
                  <span className="font-medium text-stone-200">Default Seats</span>
                  <select
                    value={defaultSeats}
                    onChange={(e) => setDefaultSeats(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                  >
                    {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} Players
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="space-y-1.5 text-xs text-stone-300">
                  <span className="font-medium text-stone-200">Rung Rule</span>
                  <select
                    value={rungVariant}
                    onChange={(e) =>
                      setRungVariant(e.target.value === 'double_sar' ? 'double_sar' : 'single_sar')
                    }
                    className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                  >
                    <option value="single_sar">Single Sar (Classic)</option>
                    <option value="double_sar">Double Sar (2 Consecutive)</option>
                  </select>
                </label>
              )}
              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">Default Boot Stakes</span>
                <select
                  value={defaultBoot}
                  onChange={(e) => setDefaultBoot(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                >
                  {BOOT_OPTIONS.map((amt) => (
                    <option key={amt} value={amt}>
                      {amt === 0 ? 'Friendly (Free)' : `${formatCoins(amt)} Coins`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs text-stone-300">
                <span className="font-medium text-stone-200">Club Table Felt</span>
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as ClubTableTheme)}
                  className="w-full h-9 px-3 rounded-lg bg-[#0d110f] border border-stone-700 text-sm text-stone-100 focus:outline-none focus:border-amber-400"
                >
                  <option value="emerald">Heritage Emerald</option>
                  <option value="midnight">Royal Midnight</option>
                  <option value="burgundy">Velvet Parlor</option>
                  <option value="obsidian">Obsidian Gold</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-800">
              <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="accent-amber-500 rounded"
                />
                List in public club directory (otherwise invite-code only)
              </label>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap"
              >
                Create Private Club
              </button>
            </div>
          </form>
        )}

        {/* Main 2-Column Clubs Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Club Directory Sidebar */}
          <aside className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Clubs ({clubs.length})
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="text-xs text-stone-400 hover:text-amber-300 flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="divide-y divide-stone-800/80 rounded-xl border border-stone-800 bg-[#101412] overflow-hidden">
              {clubs.map((club) => {
                const selected = selectedClub?.code === club.code;
                const isMember = club.members.some((m) => m.clientId === clientId);
                return (
                  <button
                    key={club.code}
                    type="button"
                    onClick={() => setSelectedCode(club.code)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      selected ? 'bg-amber-500/12' : 'hover:bg-stone-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-stone-100 truncate">
                        {club.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-300 shrink-0">
                        {club.code}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-400 truncate">{club.motto}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-stone-500 font-mono-tabular">
                      <span>
                        {club.defaultGame === 'rung' ? 'Rung 4P' : `Bhabi ${club.defaultSeats}P`} ·{' '}
                        {club.members.length} members
                      </span>
                      <span className={isMember ? 'text-emerald-400 font-sans font-medium' : ''}>
                        {club.activeRoomCode ? 'Table Live' : isMember ? 'Joined' : 'Open'}
                      </span>
                    </div>
                  </button>
                );
              })}
              {clubs.length === 0 && (
                <div className="p-6 text-center text-xs text-stone-400">
                  No clubs loaded yet. Create your first private club above.
                </div>
              )}
            </div>
          </aside>

          {/* Selected Club Detail Stage */}
          <section className="lg:col-span-8 space-y-4">
            {selectedClub ? (
              <>
                <div className="rounded-xl border border-amber-200/15 bg-[#101412] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-display text-xl sm:text-2xl font-bold text-stone-100">
                          {selectedClub.name}
                        </h2>
                        <span className="font-mono-tabular text-xs text-amber-300 border-l border-stone-700 pl-2.5">
                          #{selectedClub.code}
                        </span>
                      </div>
                      <p className="text-sm text-stone-400">{selectedClub.motto}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-stone-400 font-mono-tabular">
                        <span className="flex items-center gap-1.5">
                          <Spade className="w-3.5 h-3.5 text-amber-400" />
                          {selectedClub.defaultGame === 'rung'
                            ? `Rung (${selectedClub.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar'})`
                            : `Bhabi Thulla (${selectedClub.defaultSeats} seats)`}
                        </span>
                        <span>
                          Boot: {selectedClub.defaultBoot === 0 ? 'Friendly' : formatCoins(selectedClub.defaultBoot)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-stone-500" />
                          {selectedClub.members.length} members
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(selectedClub.code)}
                        className="h-9 px-3 rounded-lg border border-stone-700 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        {copiedCode === selectedClub.code ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Invite Link Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-amber-300" />
                            Copy Invite
                          </>
                        )}
                      </button>

                      {!isMemberOfSelected ? (
                        <button
                          type="button"
                          onClick={() => onJoinClub(selectedClub.code, playerName || 'Player')}
                          className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          Join Club Roster
                        </button>
                      ) : selectedClub.activeRoomCode ? (
                        <button
                          type="button"
                          onClick={() =>
                            onJoinLiveClubRoom(selectedClub, selectedClub.activeRoomCode!)
                          }
                          className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Join Live Table ({selectedClub.activeRoomCode})
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={launching}
                          onClick={() => handleLaunchTable(selectedClub)}
                          className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {launching ? 'Opening Table...' : 'Open Club Table'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Season Standings Table */}
                <div className="rounded-xl border border-stone-800 bg-[#101412] overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      Season Standings
                    </h3>
                    <span className="text-xs text-stone-500 font-mono-tabular">
                      Win +30 pts · Escape +12 · Bhabi -5
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-800/80 text-stone-400">
                          <th className="py-2.5 px-4 font-medium w-10">#</th>
                          <th className="py-2.5 px-3 font-medium">Player</th>
                          <th className="py-2.5 px-3 font-medium text-right">Hands</th>
                          <th className="py-2.5 px-3 font-medium text-right">Wins</th>
                          <th className="py-2.5 px-3 font-medium text-right">Bhabis</th>
                          <th className="py-2.5 px-4 font-medium text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/60 font-mono-tabular">
                        {selectedClub.members.map((m, idx) => (
                          <tr
                            key={m.clientId}
                            className={m.clientId === clientId ? 'bg-amber-500/8' : ''}
                          >
                            <td className="py-2.5 px-4 text-stone-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-sans font-medium text-stone-100">
                              <span className="inline-flex items-center gap-1.5">
                                {m.role === 'founder' && (
                                  <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                                )}
                                {m.name}
                                {m.clientId === clientId && (
                                  <span className="text-[11px] text-amber-300">(You)</span>
                                )}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right text-stone-300">
                              {m.matchesPlayed}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-300">{m.wins}</td>
                            <td className="py-2.5 px-3 text-right text-red-300/80">{m.bhabis}</td>
                            <td className="py-2.5 px-4 text-right font-semibold text-amber-200">
                              {m.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Club Hands */}
                {selectedClub.recentMatches.length > 0 && (
                  <div className="rounded-xl border border-stone-800 bg-[#101412] p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-300">
                      Recent Club Hands
                    </h3>
                    <div className="divide-y divide-stone-800/60">
                      {selectedClub.recentMatches.slice(0, 6).map((entry) => (
                        <div
                          key={entry.id}
                          className="py-2 flex items-center justify-between text-xs gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-tabular text-stone-400 uppercase text-[11px]">
                              {entry.gameType === 'rung' ? 'Rung' : 'Bhabi'}
                            </span>
                            <span className="text-stone-200 truncate">
                              {entry.winnerName} finished strong
                              {entry.bhabiName ? ` · Bhabi: ${entry.bhabiName}` : ''}
                            </span>
                          </div>
                          <span
                            className={`font-mono-tabular shrink-0 ${
                              entry.netCoins >= 0 ? 'text-emerald-300' : 'text-red-300'
                            }`}
                          >
                            {entry.netCoins >= 0 ? '+' : ''}
                            {formatCoins(entry.netCoins)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-stone-800 bg-[#101412] p-8 text-center text-sm text-stone-400">
                Select a club on the left or create a private club for your group.
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
