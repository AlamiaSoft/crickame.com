import { Coins, Home, RotateCcw, Swords, Trophy } from 'lucide-react';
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

interface StatCell {
  value: string;
  label: string;
  tone: string;
}

function buildRunSummaryCells(
  stats: RunStats,
  bestScore: number
): { cells: StatCell[]; logText: string | null; logTitle: string } {
  const bestLabel = bestScore > 0 ? `Best ${bestScore.toLocaleString()}` : 'Best';

  switch (stats.game) {
    case 'orbit':
      return {
        cells: [
          { value: `${stats.planetsReached}`, label: 'Planets', tone: 'text-white' },
          { value: `×${stats.maxStreak}`, label: 'Streak', tone: 'text-emerald-400' },
          { value: `${stats.grazes}`, label: 'Grazes', tone: 'text-sky-400' },
        ],
        logTitle: bestLabel,
        logText: stats.flightLog.length > 0 ? stats.flightLog.slice(-14).join('') : null,
      };

    case 'horde':
      return {
        cells: [
          { value: `${stats.waveReached ?? 1}`, label: 'Wave', tone: 'text-white' },
          { value: `${stats.kills ?? 0}`, label: 'KO', tone: 'text-emerald-400' },
          { value: `Lv.${stats.levelReached ?? 1}`, label: bestLabel, tone: 'text-sky-400' },
        ],
        logTitle: `${stats.survivedSeconds ?? 0}s`,
        logText:
          stats.upgradesPicked && stats.upgradesPicked.length > 0
            ? formatHordeBuildIcons(stats.upgradesPicked)
            : null,
      };

    case 'ricochet':
      return {
        cells: [
          { value: `${stats.ricochetStages ?? 0}`, label: 'Stages', tone: 'text-white' },
          { value: `${stats.ricochetTargets ?? 0}`, label: 'Hits', tone: 'text-emerald-400' },
          { value: `${stats.ricochetBanks ?? 0}`, label: bestLabel, tone: 'text-sky-400' },
        ],
        logTitle: '🎯 · ⚡ · 💥',
        logText:
          stats.ricochetLog && stats.ricochetLog.length > 0
            ? stats.ricochetLog.slice(-12).join('')
            : null,
      };

    case 'stack':
      return {
        cells: [
          { value: `${stats.stackFloors ?? 0}`, label: 'Floors', tone: 'text-white' },
          { value: `${stats.stackPerfects ?? 0}`, label: 'Perfect', tone: 'text-sky-400' },
          { value: `×${stats.maxStreak}`, label: bestLabel, tone: 'text-amber-400' },
        ],
        logTitle: '💎 · 💥',
        logText:
          stats.stackLog && stats.stackLog.length > 0
            ? stats.stackLog.slice(-14).join('')
            : null,
      };

    case 'merge':
      return {
        cells: [
          {
            value: (SNACK_TIERS[stats.mergeTierMax ?? 0] ?? SNACK_TIERS[0]).emoji,
            label: 'Top',
            tone: 'text-white',
          },
          { value: `${stats.mergeCount ?? 0}`, label: 'Merges', tone: 'text-emerald-400' },
          { value: `×${stats.maxStreak}`, label: bestLabel, tone: 'text-amber-400' },
        ],
        logTitle: `×${stats.maxStreak}`,
        logText:
          stats.mergeLog && stats.mergeLog.length > 0
            ? stats.mergeLog.slice(-10).join('')
            : null,
      };

    case 'slice':
      return {
        cells: [
          { value: `${stats.sliceRounds ?? 0}`, label: 'Cuts', tone: 'text-white' },
          { value: `${stats.slicePerfects ?? 0}`, label: 'Sharp', tone: 'text-emerald-400' },
          {
            value:
              stats.sliceBestErrorPct !== undefined
                ? `±${stats.sliceBestErrorPct.toFixed(1)}%`
                : '—',
            label: bestLabel,
            tone: 'text-cyan-400',
          },
        ],
        logTitle: '🟩 · 🟨 · 🟥',
        logText:
          stats.sliceLog && stats.sliceLog.length > 0
            ? stats.sliceLog.slice(-14).join('')
            : null,
      };

    case 'flip':
      return {
        cells: [
          { value: `S${stats.flipLevel ?? 1}`, label: 'Stage', tone: 'text-white' },
          { value: `${stats.flipDistance ?? 0}m`, label: 'Dist', tone: 'text-sky-400' },
          { value: `${stats.flipFlips ?? 0}`, label: bestLabel, tone: 'text-amber-400' },
        ],
        logTitle: '🪙 · 🏁',
        logText:
          stats.flipLog && stats.flipLog.length > 0
            ? stats.flipLog.slice(-14).join('')
            : null,
      };

    case 'golf':
      return {
        cells: [
          { value: `${stats.golfHoles ?? 0}`, label: 'Holes', tone: 'text-white' },
          { value: `${stats.golfAces ?? 0}`, label: 'Aces', tone: 'text-amber-400' },
          { value: `${stats.golfBankShots ?? 0}`, label: bestLabel, tone: 'text-emerald-400' },
        ],
        logTitle: '⛳ · 🟩 · 🟨',
        logText:
          stats.golfLog && stats.golfLog.length > 0
            ? stats.golfLog.slice(-12).join('')
            : null,
      };

    case 'carrom':
      return {
        cells: [
          { value: `${stats.carromRacks ?? 0}`, label: 'Racks', tone: 'text-white' },
          { value: `${stats.carromPockets ?? 0}`, label: 'Pockets', tone: 'text-amber-400' },
          { value: `${stats.carromQueenCovered ?? 0}`, label: bestLabel, tone: 'text-rose-400' },
        ],
        logTitle: '👑 · 🎯',
        logText:
          stats.carromLog && stats.carromLog.length > 0
            ? stats.carromLog.slice(-12).join('')
            : null,
      };

    case 'classic_ludo':
      return {
        cells: [
          {
            value: `${stats.classicLudoTokensHome ?? 0}/${stats.classicLudoFormat === '2v2' ? 8 : 4}`,
            label: 'Home',
            tone: 'text-white',
          },
          { value: `${stats.classicLudoCaptures ?? 0}`, label: 'Captures', tone: 'text-rose-400' },
          { value: `${stats.classicLudoTurns ?? 0}`, label: bestLabel, tone: 'text-sky-400' },
        ],
        logTitle: (stats.classicLudoFormat ?? '4p').toUpperCase(),
        logText:
          stats.classicLudoLog && stats.classicLudoLog.length > 0
            ? stats.classicLudoLog.slice(-12).join('')
            : null,
      };

    case 'ludo':
    default:
      return {
        cells: [
          { value: `${stats.ludoMatchesWon ?? 0}`, label: 'Wins', tone: 'text-white' },
          { value: `${stats.ludoCaptures ?? 0}`, label: 'Captures', tone: 'text-rose-400' },
          { value: `${stats.ludoTurns ?? 0}`, label: bestLabel, tone: 'text-sky-400' },
        ],
        logTitle: '⚔️ · 👑 · 🏆',
        logText:
          stats.ludoLog && stats.ludoLog.length > 0
            ? stats.ludoLog.slice(-12).join('')
            : null,
      };
  }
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
    ? `vs ${duel.challenger}`
    : stats.mode === 'daily'
    ? `Daily #${stats.dailyNumber}`
    : 'Endless';

  const isVictory = stats.failureReason === 'complete';
  const reasonLabel =
    stats.game === 'orbit'
      ? stats.failureReason === 'collapse'
        ? 'Collapsed'
        : 'Out of Orbit'
      : stats.game === 'horde'
      ? `Wave ${stats.waveReached ?? 1}`
      : stats.game === 'ricochet'
      ? isVictory
        ? 'Cleared'
        : 'No Shots'
      : stats.game === 'stack'
      ? 'Missed'
      : stats.game === 'merge'
      ? 'Overflow'
      : stats.game === 'slice'
      ? isVictory
        ? 'Cleared'
        : 'Off Balance'
      : stats.game === 'flip'
      ? isVictory
        ? 'Cleared'
        : 'Crashed'
      : stats.game === 'golf'
      ? isVictory
        ? 'Tour Clear'
        : 'No Strokes'
      : stats.game === 'carrom'
      ? isVictory
        ? 'Rack Clear'
        : 'Match End'
      : stats.game === 'classic_ludo'
      ? isVictory
        ? 'Victory'
        : 'Defeat'
      : isVictory
      ? 'Victory'
      : 'Defeat';

  const alternateMode: GameMode = stats.mode === 'daily' ? 'endless' : 'daily';
  const summary = buildRunSummaryCells(stats, bestScore);

  return (
    <div
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-md bg-[#0D1426] border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        {duel && duelOutcome && (
          <div className="mb-3.5 pb-3.5 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Swords
                className={`w-5 h-5 shrink-0 ${
                  duelOutcome === 'won'
                    ? 'text-emerald-400'
                    : duelOutcome === 'tied'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              />
              <div className="min-w-0">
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
                <div className="text-xs text-slate-400 font-mono-tabular truncate">
                  {duel.challenger} {duel.targetScore.toLocaleString()}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {scoreDelta >= 0 ? `+${scoreDelta.toLocaleString()}` : scoreDelta.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400 truncate">
              {gameName}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {modeSubtitle}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className={isVictory ? 'text-emerald-400' : 'text-slate-300'}>
                {reasonLabel}
              </span>
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white font-mono-tabular leading-none">
              {stats.score.toLocaleString()}
            </h2>
            {stats.summaryNote && (
              <p className="mt-1.5 text-xs text-slate-300">{stats.summaryNote}</p>
            )}
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5">
            {stats.isNewBest && (
              <span className="text-xs font-bold text-amber-400 inline-flex items-center gap-1 whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5" />
                <span>Best</span>
              </span>
            )}
            {typeof stats.coinsEarned === 'number' && stats.coinsEarned > 0 && (
              <span className="text-xs font-bold text-amber-300 font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap">
                <Coins className="w-3.5 h-3.5" />
                <span>+{stats.coinsEarned}</span>
              </span>
            )}
          </div>
        </div>

        {stats.coinCapReached && (
          <div className="mt-3.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-300">
                Daily cap reached ({stats.dailyRewardCap ?? 5}/{stats.dailyRewardCap ?? 5})
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                Coin Booster unlocks 20 runs/day + 1.25× Coins.
              </div>
            </div>
            <button
              type="button"
              onClick={() => (window as any).openPlatformShopModal?.()}
              className="shrink-0 min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap"
            >
              Upgrade
            </button>
          </div>
        )}

        {/* Unified 3-Stat Scorecard */}
        <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-white/10 text-center">
          {summary.cells.map((cell) => (
            <div key={cell.label} className="min-w-0">
              <div className={`font-mono-tabular text-lg font-bold truncate ${cell.tone}`}>
                {cell.value}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                {cell.label}
              </div>
            </div>
          ))}
        </div>

        {/* Visual Run Log Strip */}
        {summary.logText && (
          <div className="mt-3 flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-950/70 border border-white/5">
            <div className="text-base tracking-wider overflow-x-auto whitespace-nowrap">
              {summary.logText}
            </div>
            <span className="text-[11px] text-slate-400 font-mono-tabular shrink-0">
              {summary.logTitle}
            </span>
          </div>
        )}

        <div className="mt-4">
          <ShareDuelActions stats={stats} playerName={playerName} />
        </div>

        <div className="mt-3.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-sm font-display font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{duel ? 'Retry Seed' : 'Play Again'}</span>
          </button>

          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              onClick={onBackToHub}
              className="min-h-[44px] px-3 text-xs font-medium text-slate-400 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span>All Games</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchMode(alternateMode)}
              className="min-h-[44px] px-3 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              {alternateMode === 'daily' ? `Daily #${stats.dailyNumber}` : 'Endless'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
