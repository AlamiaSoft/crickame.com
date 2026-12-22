import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CROSSFIRE_CHARTS } from './crossfireEngine';
import type { CrossfireHudSnapshot } from './crossfireTypes';

interface CrossfireHudProps {
  hud: CrossfireHudSnapshot;
  onBackToHub: () => void;
  onStartRun: () => void;
  onStartStage: (stageId: number) => void;
  onTogglePause: () => void;
  onReturnMenu: () => void;
  onFireLeft: () => void;
  onFireRight: () => void;
}

const TRACKS_PER_PAGE = 10;

export const CrossfireHud: React.FC<CrossfireHudProps> = ({
  hud,
  onBackToHub,
  onStartRun,
  onStartStage,
  onTogglePause,
  onReturnMenu,
  onFireLeft,
  onFireRight,
}) => {
  const [selectedTrackId, setSelectedTrackId] = useState<number>(1);
  const [page, setPage] = useState<number>(0);

  const isPlaying = hud.phase === 'PLAYING';
  const totalPages = Math.ceil(CROSSFIRE_CHARTS.length / TRACKS_PER_PAGE);
  const pageTracks = useMemo(() => {
    const start = page * TRACKS_PER_PAGE;
    return CROSSFIRE_CHARTS.slice(start, start + TRACKS_PER_PAGE);
  }, [page]);

  const activeTrack =
    CROSSFIRE_CHARTS.find((c) => c.id === selectedTrackId) ?? CROSSFIRE_CHARTS[0];

  const handleRandomTrack = () => {
    const idx = Math.floor(Math.random() * CROSSFIRE_CHARTS.length);
    const chosen = CROSSFIRE_CHARTS[idx];
    setSelectedTrackId(chosen.id);
    setPage(Math.floor(idx / TRACKS_PER_PAGE));
  };

  const handleRestartCurrent = () => {
    if (hud.stageId !== null) {
      onStartStage(hud.stageId);
    } else {
      onStartRun();
    }
  };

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
        </div>

        {/* Center Compact Score / Combo / BPM Readout */}
        {isPlaying && (
          <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-2 text-xs shadow-lg">
            {hud.stageId !== null && (
              <>
                <div className="text-center">
                  <div className="text-[10px] font-bold uppercase text-fuchsia-400">
                    Track {hud.stageId}
                  </div>
                  <div className="font-mono text-base font-black text-fuchsia-200">
                    {hud.enemiesCleared}/{hud.targetClears}
                  </div>
                </div>
                <div className="h-6 w-px bg-slate-800" />
              </>
            )}
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Score</div>
              <div className="font-mono text-base font-black text-white">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Combo</div>
              <div
                className={`font-mono text-base font-black ${
                  hud.feverActive
                    ? 'text-amber-300'
                    : hud.combo >= 4
                      ? 'text-sky-300'
                      : 'text-slate-200'
                }`}
              >
                ×{hud.multiplier}
              </div>
            </div>
            <div className="h-6 w-px bg-slate-800" />
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Tempo</div>
              <div className="font-mono text-base font-black text-rose-400">
                {hud.bpm} <span className="text-[10px] font-bold text-slate-500">BPM</span>
              </div>
            </div>
          </div>
        )}

        {/* Right: HP & Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          {isPlaying && (
            <>
              <div className="hidden items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/[0.85] px-2.5 py-2 sm:flex">
                {Array.from({ length: hud.maxHp }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`h-4 w-4 ${
                      i < hud.hp
                        ? 'fill-rose-500 text-rose-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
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

      {/* Bottom Dual-Thumb Controls & Fever Bar during Play */}
      {isPlaying && (
        <div className="flex flex-col gap-2">
          {/* Fever Bar */}
          <div className="mx-auto flex w-full max-w-xs items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/[0.85] px-3 py-1.5">
            <Flame
              className={`h-4 w-4 ${
                hud.feverActive ? 'text-amber-300' : 'text-slate-500'
              }`}
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.feverActive
                    ? 'bg-gradient-to-r from-amber-400 to-rose-400'
                    : 'bg-sky-400'
                }`}
                style={{ width: `${hud.feverCharge}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-black text-amber-300">
              {hud.feverActive ? 'FEVER 2×' : `${hud.feverCharge}%`}
            </span>
          </div>

          {/* Left / Right Tactile Trigger Pads */}
          <div className="pointer-events-auto flex items-center justify-between gap-4">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onFireLeft();
              }}
              className="flex h-14 min-w-[126px] items-center justify-center gap-2 rounded-2xl border border-rose-500/50 bg-rose-500/20 px-4 text-sm font-black tracking-wide text-rose-200 active:scale-95"
            >
              <Zap className="h-4 w-4" />
              <span>FIRE L [A]</span>
            </button>

            <div className="hidden text-center text-xs font-semibold text-slate-400 md:block">
              Tap both halves together so shots collide dead-center!
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onFireRight();
              }}
              className="flex h-14 min-w-[126px] items-center justify-center gap-2 rounded-2xl border border-sky-500/50 bg-sky-500/20 px-4 text-sm font-black tracking-wide text-sky-200 active:scale-95"
            >
              <span>FIRE R [D]</span>
              <Zap className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* TITLE MENU WITH 120 SEEDED RHYTHM TRACKS + ENDLESS MODE */}
      {hud.phase === 'TITLE_MENU' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center overflow-y-auto bg-slate-950/[0.82] p-4 pt-16">
          <div className="w-full max-w-xl rounded-2xl border border-slate-700/80 bg-slate-900 p-5 text-center shadow-2xl">
            <div className="text-xs font-black uppercase tracking-widest text-rose-400">
              Rhythm Reflex Arcade · {CROSSFIRE_CHARTS.length} Seeded Tracks
            </div>
            <h1 className="mt-0.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
              DUAL-THUMB CROSSFIRE
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Fire Left <span className="font-bold text-rose-300">[A / Left]</span> and
              Right <span className="font-bold text-sky-300">[D / Right]</span> so bolts{' '}
              <strong className="text-white">collide dead-center</strong> to clear waves!
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Best Score</div>
                <div className="font-mono text-base font-black text-white">
                  {hud.stats.bestScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Max Combo</div>
                <div className="font-mono text-base font-black text-sky-300">
                  {hud.stats.bestCombo}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Peak Tempo</div>
                <div className="font-mono text-base font-black text-rose-400">
                  {hud.stats.peakBpm} BPM
                </div>
              </div>
            </div>

            {/* 120-Track Browser */}
            <div className="mt-3.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                Set {page + 1}/{totalPages} · Tracks {page * TRACKS_PER_PAGE + 1}–
                {Math.min((page + 1) * TRACKS_PER_PAGE, CROSSFIRE_CHARTS.length)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRandomTrack}
                  className="flex h-8 items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/[0.15] px-2.5 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/[0.25]"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Random</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
                  aria-label="Previous set"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => (p + 1) % totalPages)}
                  aria-label="Next set"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {pageTracks.map((tr) => {
                const isSelected = tr.id === activeTrack.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setSelectedTrackId(tr.id)}
                    className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-colors ${
                      isSelected
                        ? 'border-fuchsia-400 bg-fuchsia-500/[0.25] text-white'
                        : 'border-slate-800 bg-slate-950/90 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-mono text-xs font-extrabold">{tr.id}</span>
                    <span className="text-[9px] font-semibold text-slate-400">
                      {tr.startBpm}–{tr.peakBpm}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 text-xs text-slate-300">
              <span className="font-bold text-white">{activeTrack.name}</span> ·{' '}
              {activeTrack.tagline}
            </div>

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onStartStage(activeTrack.id)}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 px-4 text-sm font-black text-white shadow-lg transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>PLAY TRACK #{activeTrack.id}</span>
              </button>
              <button
                type="button"
                onClick={onStartRun}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 text-xs font-extrabold text-slate-200 transition hover:bg-slate-800"
              >
                <Flame className="h-4 w-4 text-amber-400" />
                <span>ENDLESS ARCADE</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4">
          <div className="w-full max-w-md rounded-2xl border border-fuchsia-400/[0.55] bg-slate-900 p-6 text-center shadow-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-amber-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{hud.panicHeadline}</span>
            </div>
            <h2 className="mt-1 text-3xl font-black text-white">
              {hud.stageName} CLEARED!
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Score</div>
                <div className="font-mono text-2xl font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Dead Centers</div>
                <div className="font-mono text-2xl font-black text-sky-300">
                  {hud.deadCenters}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {hud.hasNextStage && hud.stageId !== null && (
                <button
                  type="button"
                  onClick={() => onStartStage(hud.stageId! + 1)}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 text-base font-black text-white shadow-lg transition hover:brightness-110"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>NEXT TRACK (#{hud.stageId + 1})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRestartCurrent}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 text-sm font-bold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Replay Track</span>
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="h-10 w-full rounded-xl border border-slate-800 bg-slate-950 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                Track Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-xl font-black text-white">PAUSED</h2>
            <p className="mt-1 text-xs text-slate-400">
              {hud.stageName} • {hud.bpm} BPM
            </p>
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
                onClick={handleRestartCurrent}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 font-bold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Instant Restart
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 font-bold text-slate-300 hover:bg-slate-800"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTANT ONE-TAP RESTART GAME OVER CARD */}
      {hud.phase === 'GAME_OVER' && (
        <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/[0.45] bg-slate-900 p-6 text-center shadow-2xl">
            <div className="text-xs font-black uppercase tracking-widest text-amber-300">
              {hud.panicHeadline}
            </div>
            <h2 className="mt-1 text-3xl font-black text-white">CROSSFIRE OVER</h2>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Score</div>
                <div className="font-mono text-2xl font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Peak BPM</div>
                <div className="font-mono text-2xl font-black text-rose-400">{hud.bpm}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Dead Centers
                </div>
                <div className="font-mono text-lg font-black text-sky-300">
                  {hud.deadCenters}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Fizzled Shots
                </div>
                <div className="font-mono text-lg font-black text-amber-300">
                  {hud.missedClashes}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRestartCurrent}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-sky-500 text-base font-black text-white shadow-lg transition hover:brightness-110"
            >
              <RotateCcw className="h-5 w-5" />
              <span>INSTANT RESTART [SPACE]</span>
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="mt-2.5 h-10 w-full rounded-xl border border-slate-800 bg-slate-950 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              Back to Title
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
