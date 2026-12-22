import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FastForward,
  LayoutGrid,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { MAGNET_LEVELS } from './magnetLevels';
import type { MagnetHudSnapshot } from './magnetTypes';

interface MagnetSlingshotHudProps {
  hud: MagnetHudSnapshot;
  onBackToHub: () => void;
  onStartLevel: (index: number) => void;
  onStartDaily: () => void;
  onOpenLevelSelect: () => void;
  onTogglePolarity: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onTogglePause: () => void;
  onSkipSettle: () => void;
}

export const MagnetSlingshotHud: React.FC<MagnetSlingshotHudProps> = ({
  hud,
  onBackToHub,
  onStartLevel,
  onStartDaily,
  onOpenLevelSelect,
  onTogglePolarity,
  onRestart,
  onNextStage,
  onTogglePause,
  onSkipSettle,
}) => {
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [page, setPage] = useState(1);

  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(MAGNET_LEVELS.length / perPage));
  const pageLevels = useMemo(() => {
    const start = (page - 1) * perPage;
    return MAGNET_LEVELS.slice(start, start + perPage);
  }, [page]);

  const isPlaying = hud.phase === 'PLAYING';
  const isNorth = hud.polarity === 'north';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* Top Bar */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 text-xs font-bold text-slate-200 transition hover:bg-slate-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Arcade</span>
          </button>
          {hud.phase !== 'LEVEL_SELECT' && (
            <button
              type="button"
              onClick={onOpenLevelSelect}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 text-xs font-bold text-slate-200 transition hover:bg-slate-800"
            >
              <LayoutGrid className="h-4 w-4 text-sky-400" />
              <span className="hidden sm:inline">Stages</span>
            </button>
          )}
        </div>

        {/* Center Compact Telemetry during Play */}
        {isPlaying && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-200 shadow-lg">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-400">
                {hud.isDaily ? 'DAILY' : `STAGE ${hud.levelIndex}`}
              </span>
              <span className="hidden font-bold text-white md:inline">{hud.levelName}</span>
            </div>
            <div className="h-4 w-px bg-slate-700" />
            <div className="flex items-center gap-1 font-mono font-bold">
              <span className="text-slate-400">MOVES</span>
              <span
                className={
                  hud.movesUsed <= hud.parMoves ? 'text-emerald-400' : 'text-amber-300'
                }
              >
                {hud.movesUsed}/{hud.maxMoves}
              </span>
              <span className="text-[11px] text-slate-500">(Par {hud.parMoves})</span>
            </div>
            <div className="h-4 w-px bg-slate-700" />
            <div className="font-mono font-bold text-emerald-400">
              {hud.targetsTotal - hud.targetsRemaining}/{hud.targetsTotal}
            </div>
          </div>
        )}

        {/* Right Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          {isPlaying && (
            <>
              <button
                type="button"
                onClick={onTogglePolarity}
                disabled={hud.shotInFlight}
                className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-black tracking-wide transition ${
                  isNorth
                    ? 'border-rose-400/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'border-sky-400/70 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                } disabled:opacity-45`}
                title="Switch Polarity (Space)"
              >
                <Magnet className="h-4 w-4" />
                <span>{isNorth ? 'NORTH (+)' : 'SOUTH (−)'}</span>
              </button>
              {hud.shotInFlight && (
                <button
                  type="button"
                  onClick={onSkipSettle}
                  className="flex h-10 items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/30"
                >
                  <FastForward className="h-4 w-4" />
                  <span className="hidden sm:inline">Settle</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRestart}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-200 transition hover:bg-slate-800"
                title="Restart (R)"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-200 transition hover:bg-slate-800"
                title="Pause (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom Hint Bar during Play */}
      {isPlaying && (
        <div className="flex items-end justify-between gap-2">
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/[0.85] px-3.5 py-2 text-xs text-slate-300 shadow">
            <span className="font-bold text-sky-300">Drag back anywhere to slingshot</span>
            <span className="mx-2 text-slate-600">•</span>
            <span>{hud.hint}</span>
          </div>
          {hud.isDaily && (
            <button
              type="button"
              onClick={() => setShowLeaderboard(true)}
              className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/[0.15] px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/[0.25]"
            >
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>Daily Board</span>
            </button>
          )}
        </div>
      )}

      {/* LEVEL SELECT MENU */}
      {hud.phase === 'LEVEL_SELECT' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4 pt-16">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-rose-950/60 via-slate-900 to-sky-950/60 px-6 py-5">
              <div>
                <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                  MAGNET SLINGSHOT
                </h1>
                <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                  Curve polarized orbs around void pits &amp; ignite multi-orb Mega Clears.
                </p>
              </div>
              <div className="flex items-center gap-4 text-right">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Mega Clears
                  </div>
                  <div className="font-mono text-lg font-black text-amber-300">
                    {hud.progress.megaClears}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/[0.15] px-3.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/[0.25]"
                >
                  <Trophy className="h-4 w-4 text-amber-400" />
                  <span>Daily Board</span>
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {/* Featured Daily Puzzle Card */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-gradient-to-r from-sky-950/70 to-indigo-950/60 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                      Daily Puzzle • {hud.dailyDate}
                    </div>
                    <div className="text-sm font-bold text-white">
                      Beat Par (2 moves) to rank on today&apos;s move-count leaderboard
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartDaily}
                  className="flex h-11 items-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-black text-slate-950 transition hover:bg-sky-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Daily</span>
                </button>
              </div>

              {/* 120 Seeded Puzzle Stages Browser */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Magnetic Arenas ({MAGNET_LEVELS.length} Seeded Stages)
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <select
                    aria-label="Select Magnet Slingshot chapter"
                    value={page}
                    onChange={(e) => setPage(Number(e.target.value))}
                    className="h-8 rounded-lg border border-slate-700 bg-slate-800 px-2 text-xs font-bold text-white"
                  >
                    {Array.from({ length: totalPages }, (_, idx) => {
                      const p = idx + 1;
                      const start = (p - 1) * perPage + 1;
                      const end = Math.min(MAGNET_LEVELS.length, p * perPage);
                      return (
                        <option key={p} value={p}>
                          Ch.{p} (S{start}–{end})
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const randIdx = Math.floor(Math.random() * MAGNET_LEVELS.length);
                      onStartLevel(randIdx);
                    }}
                    className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-bold text-amber-300 hover:border-amber-400"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Random</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {pageLevels.map((lvl) => {
                  const best = hud.progress.bestMoves[lvl.id];
                  const cleared = best !== undefined;
                  const underPar = cleared && best <= lvl.parMoves;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onStartLevel(lvl.index - 1)}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        cleared
                          ? 'border-emerald-500/40 bg-emerald-950/[0.25] hover:border-emerald-400'
                          : 'border-slate-700/80 bg-slate-800/60 hover:border-sky-400/70 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-mono text-xs font-black text-sky-300">
                          #{lvl.index}
                        </span>
                        {underPar && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                      </div>
                      <div className="mt-1 line-clamp-1 text-xs font-bold text-white">
                        {lvl.name}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {cleared ? `Best: ${best} mv` : `Par ${lvl.parMoves}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-xl font-black text-white">PAUSED</h2>
            <p className="mt-1 text-xs text-slate-400">{hud.levelName}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sky-500 font-black text-slate-950 hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 font-bold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Stage
              </button>
              <button
                type="button"
                onClick={onOpenLevelSelect}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 font-bold text-slate-300 hover:bg-slate-800"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.78] p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-slate-900 p-6 text-center shadow-2xl">
            {hud.wasMegaClear && (
              <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-amber-300">
                <Sparkles className="h-4 w-4" />
                Mega Clear Chain Reaction!
              </div>
            )}
            <h2 className="text-2xl font-black text-white">ARENA CLEARED!</h2>
            <p className="mt-1 text-xs text-slate-400">{hud.levelName}</p>

            <div className="my-4 flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-8 w-8 ${
                    s <= hud.starsEarned
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-center">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Moves</div>
                <div className="font-mono text-xl font-black text-emerald-400">
                  {hud.movesUsed}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (Par {hud.parMoves})
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Score</div>
                <div className="font-mono text-xl font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onRestart}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 text-sm font-bold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Optimize
              </button>
              <button
                type="button"
                onClick={hud.isDaily ? () => setShowLeaderboard(true) : onNextStage}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-black text-slate-950 hover:bg-emerald-400"
              >
                {hud.isDaily ? (
                  <>
                    <Trophy className="h-4 w-4" />
                    View Board
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Next Stage
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OUT OF MOVES MODAL */}
      {hud.phase === 'OUT_OF_MOVES' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.78] p-4">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-2xl font-black text-rose-400">OUT OF ORBS</h2>
            <p className="mt-1 text-xs text-slate-300">
              {hud.targetsRemaining} target{hud.targetsRemaining === 1 ? '' : 's'} left. Try
              flipping polarity with Space to bend the opposite way!
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-500 font-black text-white hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" />
                Retry Stage
              </button>
              <button
                type="button"
                onClick={onOpenLevelSelect}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 font-bold text-slate-200 hover:bg-slate-700"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAILY LEADERBOARD MODAL */}
      {showLeaderboard && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/[0.85] p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-black text-white">Daily Move Leaderboard</h3>
                <p className="text-xs text-slate-400">Seed {hud.dailyDate} • Fewest moves wins</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaderboard(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              {hud.leaderboard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                    entry.isPlayer
                      ? 'border border-sky-400/60 bg-sky-500/[0.15] font-bold text-white'
                      : 'bg-slate-950/70 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 font-mono font-black text-amber-400">
                      #{idx + 1}
                    </span>
                    <span>{entry.name}</span>
                  </div>
                  <div className="flex items-center gap-4 font-mono">
                    <span className="font-bold text-emerald-400">
                      {entry.moves} {entry.moves === 1 ? 'move' : 'moves'}
                    </span>
                    <span className="w-14 text-right text-slate-400">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowLeaderboard(false);
                onStartDaily();
              }}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Run Today&apos;s Daily Stage
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
