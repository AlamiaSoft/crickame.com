import React from 'react';
import { Award, Coins, Flame, Spade, Trophy } from 'lucide-react';
import { formatCoins } from '../engine/economy';
import type { PlayerProfile } from '../hooks/usePlayerProfile';
import type { MatchHistoryRecord } from '../hooks/useCardClub';

interface StatsViewProps {
  profile: PlayerProfile;
  history: MatchHistoryRecord[];
  statsSummary: {
    totalHands: number;
    totalWins: number;
    winRate: number;
    totalNetCoins: number;
    trophies: number;
    bhabi: {
      played: number;
      wins: number;
      bhabis: number;
      escapeRate: number;
      netCoins: number;
    };
    rung: {
      played: number;
      wins: number;
      kots: number;
      winRate: number;
      netCoins: number;
    };
  };
  onGoPlay: () => void;
}

function formatTimeAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const StatsView: React.FC<StatsViewProps> = ({
  profile,
  history,
  statsSummary,
  onGoPlay,
}) => {
  const combinedPlayed = Math.max(profile.gamesPlayed, statsSummary.totalHands);
  const combinedWins = Math.max(profile.wins, statsSummary.totalWins);
  const combinedWinRate =
    combinedPlayed > 0 ? Math.round((combinedWins / combinedPlayed) * 100) : 0;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Title */}
        <div className="border-b border-amber-200/12 pb-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
            Player Statistics &amp; Ledger
          </h1>
          <p className="mt-1 text-sm text-stone-400">
            Track your escape rates, Rung Kot sweeps, streaks, and coin balance across every table.
          </p>
        </div>

        {/* 4 Core Tabular Metric Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-stone-800 bg-[#101412] p-4 space-y-1">
            <div className="text-xs text-stone-400 flex items-center gap-1.5">
              <Spade className="w-3.5 h-3.5 text-amber-400" />
              Hands Played
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-stone-100">
              {combinedPlayed}
            </div>
            <div className="text-xs text-stone-500 font-mono-tabular">
              {combinedWins} wins ({combinedWinRate}%)
            </div>
          </div>

          <div className="rounded-xl border border-stone-800 bg-[#101412] p-4 space-y-1">
            <div className="text-xs text-stone-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              Club Bankroll
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-amber-200">
              {formatCoins(profile.coins)}
            </div>
            <div
              className={`text-xs font-mono-tabular ${
                statsSummary.totalNetCoins >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              Session {statsSummary.totalNetCoins >= 0 ? '+' : ''}
              {formatCoins(statsSummary.totalNetCoins)}
            </div>
          </div>

          <div className="rounded-xl border border-stone-800 bg-[#101412] p-4 space-y-1">
            <div className="text-xs text-stone-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Win Streak
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-emerald-300">
              {profile.currentStreak}
            </div>
            <div className="text-xs text-stone-500 font-mono-tabular">
              Best streak: {profile.bestStreak}
            </div>
          </div>

          <div className="rounded-xl border border-stone-800 bg-[#101412] p-4 space-y-1">
            <div className="text-xs text-stone-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Cup Trophies
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-stone-100">
              {statsSummary.trophies}
            </div>
            <div className="text-xs text-stone-500 font-mono-tabular">
              Rung Kots: {statsSummary.rung.kots}
            </div>
          </div>
        </div>

        {/* Per-Game Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-stone-800 bg-[#101412] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h2 className="font-display text-lg font-semibold text-stone-100">
                Bhabi Thulla
              </h2>
              <span className="font-mono-tabular text-xs text-stone-400">
                {statsSummary.bhabi.played} recorded hands
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 font-mono-tabular">
              <div>
                <div className="text-[11px] text-stone-500">Escape Rate</div>
                <div className="text-lg font-bold text-emerald-300">
                  {statsSummary.bhabi.escapeRate}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-stone-500">Bhabis</div>
                <div className="text-lg font-bold text-red-300">
                  {statsSummary.bhabi.bhabis}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-stone-500">Net Coins</div>
                <div
                  className={`text-lg font-bold ${
                    statsSummary.bhabi.netCoins >= 0 ? 'text-amber-200' : 'text-red-300'
                  }`}
                >
                  {statsSummary.bhabi.netCoins >= 0 ? '+' : ''}
                  {formatCoins(statsSummary.bhabi.netCoins)}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-800 bg-[#101412] p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
              <h2 className="font-display text-lg font-semibold text-stone-100">
                Rung (Court Piece)
              </h2>
              <span className="font-mono-tabular text-xs text-stone-400">
                {statsSummary.rung.played} recorded hands
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 font-mono-tabular">
              <div>
                <div className="text-[11px] text-stone-500">Win Rate</div>
                <div className="text-lg font-bold text-emerald-300">
                  {statsSummary.rung.winRate}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-stone-500">Kot Sweeps</div>
                <div className="text-lg font-bold text-amber-300">
                  {statsSummary.rung.kots}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-stone-500">Net Coins</div>
                <div
                  className={`text-lg font-bold ${
                    statsSummary.rung.netCoins >= 0 ? 'text-amber-200' : 'text-red-300'
                  }`}
                >
                  {statsSummary.rung.netCoins >= 0 ? '+' : ''}
                  {formatCoins(statsSummary.rung.netCoins)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Hand Ledger */}
        <div className="rounded-xl border border-stone-800 bg-[#101412] overflow-hidden">
          <div className="px-4 py-3 border-b border-stone-800 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              Recent Hand Ledger
            </h2>
            <span className="font-mono-tabular text-xs text-stone-500">
              Latest {history.length} deals
            </span>
          </div>

          {history.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-stone-400">
                Complete a hand of Bhabi Thulla or Rung to begin recording your ledger.
              </p>
              <button
                type="button"
                onClick={onGoPlay}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors"
              >
                Deal a Hand
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-800/80 text-stone-400">
                    <th className="py-2.5 px-4 font-medium">Game</th>
                    <th className="py-2.5 px-3 font-medium">Table</th>
                    <th className="py-2.5 px-3 font-medium">Result</th>
                    <th className="py-2.5 px-3 font-medium text-right">Net Coins</th>
                    <th className="py-2.5 px-4 font-medium text-right">Played</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/60 font-mono-tabular">
                  {history.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-4 font-sans font-medium text-stone-200">
                        {row.gameType === 'rung' ? 'Rung' : 'Bhabi Thulla'}
                      </td>
                      <td className="py-2.5 px-3 text-stone-400 font-sans">
                        {row.tournamentName
                          ? `Cup: ${row.tournamentName}`
                          : row.clubCode
                          ? `Club #${row.clubCode}`
                          : row.mode === 'online'
                          ? `Online ${row.playerCount}P`
                          : `Solo ${row.playerCount}P`}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={
                            row.won
                              ? 'text-emerald-300 font-semibold'
                              : row.wasBhabi
                              ? 'text-red-400 font-semibold'
                              : 'text-stone-300'
                          }
                        >
                          {row.won
                            ? row.isKot
                              ? 'KOT WIN'
                              : 'WIN'
                            : row.wasBhabi
                            ? 'BHABI'
                            : `#${row.placement} ESCAPE`}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-semibold ${
                          row.netCoins >= 0 ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {row.netCoins >= 0 ? '+' : ''}
                        {formatCoins(row.netCoins)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-stone-500">
                        {formatTimeAgo(row.playedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
