import { Coins, Home, RotateCcw, Swords } from 'lucide-react';
import { getDuelOutcome, getGameLabel } from '../game/duel';
import { SNACK_TIERS } from '../game/mergeEngine';
import { formatHordeBuildIcons } from '../game/share';
import { GameMode, RunStats } from '../game/types';
import { ShareDuelActions } from './ShareDuelActions';

interface GameOverModalProps {
  stats: RunStats;
  bestScore: number;
  playerName: string;
  onPlayAgain: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onBackToHub: () => void;
}

export function GameOverModal({
  stats,
  bestScore,
  playerName,
  onPlayAgain,
  onSwitchMode,
  onBackToHub,
}: GameOverModalProps) {
  const gameName = getGameLabel(stats.game);
  const duel = stats.duelChallenge;
  const duelOutcome = duel ? getDuelOutcome(stats.score, duel.targetScore) : null;
  const scoreDelta = duel ? stats.score - duel.targetScore : 0;

  const modeSubtitle = duel
    ? `1v1 Duel vs ${duel.challenger}`
    : stats.mode === 'daily'
    ? `Daily #${stats.dailyNumber}`
    : 'Endless Run';

  const reasonLabel =
    stats.game === 'orbit'
      ? stats.failureReason === 'collapse'
        ? 'Orbit collapsed'
        : 'Drifted into void'
      : stats.game === 'horde'
      ? `Overrun at Wave ${stats.waveReached ?? 1}`
      : stats.game === 'ricochet'
      ? stats.failureReason === 'complete'
        ? 'Daily Stages Cleared'
        : 'Out of Shots'
      : stats.game === 'stack'
      ? 'Missed the ledge'
      : stats.game === 'merge'
      ? 'Jar overflowed'
      : stats.game === 'slice'
      ? stats.failureReason === 'complete'
        ? 'Daily Cuts Cleared'
        : 'Scale Tipped'
      : stats.game === 'flip'
      ? stats.failureReason === 'complete'
        ? 'Daily Corridor Cleared'
        : 'Corridor Crash'
      : stats.game === 'golf'
      ? stats.failureReason === 'complete'
        ? '5-Hole Tour Complete'
        : 'Out of Strokes'
      : stats.game === 'carrom'
      ? stats.failureReason === 'complete'
        ? 'Rack Cleared'
        : 'Match Ended'
      : stats.game === 'classic_ludo'
      ? stats.failureReason === 'complete'
        ? stats.classicLudoFormat === '2v2'
          ? 'Team Victory'
          : 'Crown Victory'
        : 'Rival Finished First'
      : stats.failureReason === 'complete'
      ? 'Crown Victory'
      : 'Bot Finished First';

  const alternateMode: GameMode = stats.mode === 'daily' ? 'endless' : 'daily';

  return (
    <div
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-md bg-[#0D1426] border border-white/10 rounded-3xl p-5 sm:p-7 shadow-2xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
      >
        {duel && duelOutcome && (
          <div className="mb-4 pb-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Swords
                className={`w-5 h-5 shrink-0 ${
                  duelOutcome === 'won'
                    ? 'text-emerald-400'
                    : duelOutcome === 'tied'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              />
              <div>
                <div
                  className={`font-display text-base font-bold ${
                    duelOutcome === 'won'
                      ? 'text-emerald-400'
                      : duelOutcome === 'tied'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {duelOutcome === 'won'
                    ? 'Duel Won'
                    : duelOutcome === 'tied'
                    ? 'Duel Tied'
                    : 'Duel Lost'}
                </div>
                <div className="text-xs text-slate-400 font-mono-tabular">
                  {duel.challenger}: {duel.targetScore.toLocaleString()} pts
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {scoreDelta >= 0 ? `+${scoreDelta.toLocaleString()}` : scoreDelta.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {gameName}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {modeSubtitle}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {reasonLabel}
            </p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-white font-mono-tabular">
              {stats.score.toLocaleString()}
            </h2>
            {stats.summaryNote && (
              <p className="mt-1 text-xs text-slate-300">{stats.summaryNote}</p>
            )}
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            {stats.isNewBest && (
              <span className="text-xs font-semibold text-amber-400 whitespace-nowrap">
                New Best
              </span>
            )}
            {typeof stats.coinsEarned === 'number' && stats.coinsEarned > 0 && (
              <span className="text-xs font-semibold text-amber-300 font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap">
                <Coins className="w-3.5 h-3.5" />
                <span>+{stats.coinsEarned} Coins</span>
              </span>
            )}
          </div>
        </div>

        {stats.coinCapReached && (
          <div className="mt-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-300">
                Keep playing free! ({stats.dailyRewardCap ?? 5}/{stats.dailyRewardCap ?? 5} daily coin runs earned)
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                Unlock Coin Booster for up to 20 rewarded runs/day + 1.25× Coins.
              </div>
            </div>
            <button
              type="button"
              onClick={() => (window as any).openPlatformShopModal?.()}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
            >
              Upgrade
            </button>
          </div>
        )}

        {stats.game === 'orbit' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.planetsReached}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Planets</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  x{stats.maxStreak}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Max Streak</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.grazes}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Grazes</div>
              </div>
            </div>

            <div className="mt-3.5">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span>Flight log</span>
                <span className="font-mono-tabular">Best: {bestScore.toLocaleString()}</span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                {stats.flightLog.slice(-14).join('')}
              </div>
            </div>
          </>
        ) : stats.game === 'horde' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.waveReached ?? 1}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Wave</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {stats.kills ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Defeated</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  Lv.{stats.levelReached ?? 1}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.upgradesPicked && stats.upgradesPicked.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Drafted loadout</span>
                  <span className="font-mono-tabular">{stats.survivedSeconds ?? 0}s survived</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {formatHordeBuildIcons(stats.upgradesPicked)}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'ricochet' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.ricochetStages ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Stages</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {stats.ricochetTargets ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Targets</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.ricochetBanks ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.ricochetLog && stats.ricochetLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Shot log</span>
                  <span className="font-mono-tabular">🎯 1-Shot · ⚡ Multi-Bank · 💥 Boom</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.ricochetLog.slice(-12).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'stack' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.stackFloors ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Floors</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.stackPerfects ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Perfects</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-amber-400">
                  x{stats.maxStreak}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.stackLog && stats.stackLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Drop log</span>
                  <span className="font-mono-tabular">💎 Perfect · 💥 Crush</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.stackLog.slice(-14).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'merge' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {(SNACK_TIERS[stats.mergeTierMax ?? 0] ?? SNACK_TIERS[0]).emoji}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Top Snack</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {stats.mergeCount ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Merges</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-amber-400">
                  x{stats.maxStreak}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.mergeLog && stats.mergeLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Unlocked tiers</span>
                  <span className="font-mono-tabular">Max Chain x{stats.maxStreak}</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.mergeLog.slice(-10).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'slice' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.sliceRounds ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Cuts</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {stats.slicePerfects ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Perfects</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-cyan-400">
                  {stats.sliceBestErrorPct !== undefined ? `±${stats.sliceBestErrorPct.toFixed(1)}%` : '—'}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.sliceLog && stats.sliceLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Accuracy grid</span>
                  <span className="font-mono-tabular">🟩 Sharp · 🟨 Close · 🟥 Miss</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.sliceLog.slice(-14).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'flip' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  Stage {stats.flipLevel ?? 1}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Reached</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.flipDistance ?? 0}m
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Distance</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-amber-400">
                  {stats.flipFlips ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.flipLog && stats.flipLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Run highlights</span>
                  <span className="font-mono-tabular">🪙 Coin · 🏁 Portal</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.flipLog.slice(-14).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'golf' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.golfHoles ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Holes</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-amber-400">
                  {stats.golfAces ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Aces</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-emerald-400">
                  {stats.golfBankShots ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.golfLog && stats.golfLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Scorecard</span>
                  <span className="font-mono-tabular">⛳ Ace · 🟩 Under Par · 🟨 Par</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.golfLog.slice(-12).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'carrom' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.carromRacks ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Racks</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-amber-400">
                  {stats.carromPockets ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Pockets</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-rose-400">
                  {stats.carromQueenCovered ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.carromLog && stats.carromLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Match log</span>
                  <span className="font-mono-tabular">👑 Queen Covered · 🎯 Rack Clear</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.carromLog.slice(-12).join('')}
                </div>
              </div>
            )}
          </>
        ) : stats.game === 'classic_ludo' ? (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.classicLudoTokensHome ?? 0}/{stats.classicLudoFormat === '2v2' ? 8 : 4}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {stats.classicLudoFormat === '2v2' ? 'Team Home' : 'Tokens Home'}
                </div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-rose-400">
                  {stats.classicLudoCaptures ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Captures</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.classicLudoTurns ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.classicLudoLog && stats.classicLudoLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Match log ({(stats.classicLudoFormat ?? '4p').toUpperCase()})</span>
                  <span className="font-mono-tabular">⚔️ Capture · 👑 Home · 🏆 Win</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.classicLudoLog.slice(-12).join('')}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-3 py-3.5 border-y border-white/10 text-center">
              <div>
                <div className="font-mono-tabular text-lg font-bold text-white">
                  {stats.ludoMatchesWon ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Wins</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-rose-400">
                  {stats.ludoCaptures ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Captures</div>
              </div>
              <div>
                <div className="font-mono-tabular text-lg font-bold text-sky-400">
                  {stats.ludoTurns ?? 0}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Best {bestScore.toLocaleString()}</div>
              </div>
            </div>

            {stats.ludoLog && stats.ludoLog.length > 0 && (
              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                  <span>Match log</span>
                  <span className="font-mono-tabular">⚔️ Capture · 👑 Home · 🏆 Win</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-base tracking-wider overflow-x-auto whitespace-nowrap">
                  {stats.ludoLog.slice(-12).join('')}
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-5">
          <ShareDuelActions stats={stats} playerName={playerName} />
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-sm font-display font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{duel ? 'Retry This Seed' : 'Play Again'}</span>
          </button>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[44px] px-3 text-xs font-medium text-slate-400 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>All Games</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchMode(alternateMode)}
              className="min-h-[44px] px-3 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              {alternateMode === 'daily' ? `Play Daily #${stats.dailyNumber}` : 'Play Endless'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
