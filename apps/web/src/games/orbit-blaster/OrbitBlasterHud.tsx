import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { ORBIT_STAGES } from './orbitEngine';
import type { OrbitHudSnapshot, OrbitProgress } from './orbitTypes';

interface OrbitBlasterHudProps {
  hud: OrbitHudSnapshot;
  progress: OrbitProgress;
  audio: AudioSettings;
  onStartStage: (stage: number) => void;
  onPauseToggle: () => void;
  onReturnMenu: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

const STAGES_PER_PAGE = 10;

export const OrbitBlasterHud: React.FC<OrbitBlasterHudProps> = ({
  hud,
  progress,
  audio,
  onStartStage,
  onPauseToggle,
  onReturnMenu,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [page, setPage] = useState<number>(0);

  const totalPages = Math.ceil(ORBIT_STAGES.length / STAGES_PER_PAGE);
  const pageStages = useMemo(() => {
    const start = page * STAGES_PER_PAGE;
    return ORBIT_STAGES.slice(start, start + STAGES_PER_PAGE);
  }, [page]);

  const activeStageDef =
    ORBIT_STAGES.find((s) => s.stage === selectedStage) ?? ORBIT_STAGES[0];

  const handleRandomStage = () => {
    const idx = Math.floor(Math.random() * ORBIT_STAGES.length);
    const chosen = ORBIT_STAGES[idx];
    setSelectedStage(chosen.stage);
    setPage(Math.floor(idx / STAGES_PER_PAGE));
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ACTIVE PLAY HUD */}
      {hud.phase === 'PLAYING' && (
        <>
          <div className="flex flex-col gap-1.5 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Arcade</span>
                </button>
                <div className="rounded-xl border border-sky-500/[0.35] bg-slate-950/[0.88] px-3.5 py-1.5 shadow-lg">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    {hud.isBossStage
                      ? `Boss Core · Stage ${hud.stage}/${ORBIT_STAGES.length}`
                      : `Stage ${hud.stage}/${ORBIT_STAGES.length}`}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <span className="font-mono-num font-extrabold text-white">
                      {hud.score.toLocaleString()}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {hud.nearMissCount} near misses
                    </span>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200"
                >
                  {audio.muted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onPauseToggle}
                  aria-label="Pause"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Banner anchored right below top header so it never covers the spinning core */}
            {hud.bannerText && (
              <div className="mx-auto rounded-xl border border-sky-400/50 bg-slate-950/[0.92] px-4 py-1.5 text-center text-xs font-extrabold text-sky-200 shadow-xl">
                {hud.bannerText}
              </div>
            )}
          </div>

          <div className="mx-auto pb-4 text-center text-xs font-semibold text-slate-300/[0.85]">
            {hud.reverseWarning ? (
              <span className="font-extrabold text-amber-300">
                REVERSE SPIN INCOMING!
              </span>
            ) : (
              'Tap anywhere or press Space to thread plasma shots through the spinning shields'
            )}
          </div>
        </>
      )}

      {/* TITLE MENU */}
      {hud.phase === 'TITLE_MENU' && (
        <>
          <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
            <div className="pointer-events-auto">
              <button
                type="button"
                onClick={onBackToHub}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Arcade</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenAudio}
              aria-label="Audio settings"
              className="pointer-events-auto flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200"
            >
              {audio.muted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-2xl px-4 pb-5">
            <div className="rounded-2xl border border-sky-500/[0.35] bg-slate-950/[0.92] p-4 text-center shadow-2xl sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-left">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    Orbit Blaster
                  </h1>
                  <p className="text-xs text-slate-300">
                    {ORBIT_STAGES.length} Seeded Stages · Reverse-spin traps &amp; Boss Cores every 10th stage
                  </p>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-center">
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Best</div>
                    <div className="font-mono-num text-xs font-extrabold text-sky-300">
                      St.{progress.bestStage}
                    </div>
                  </div>
                  <div className="h-5 w-px bg-slate-800" />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Score</div>
                    <div className="font-mono-num text-xs font-extrabold text-white">
                      {progress.bestScore.toLocaleString()}
                    </div>
                  </div>
                  <div className="h-5 w-px bg-slate-800" />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Near</div>
                    <div className="font-mono-num text-xs font-extrabold text-amber-300">
                      {progress.totalNearMisses}
                    </div>
                  </div>
                </div>
              </div>

              {/* 120-Stage Chapter Browser */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Sector {page + 1}/{totalPages} · Stages {page * STAGES_PER_PAGE + 1}–
                  {Math.min((page + 1) * STAGES_PER_PAGE, ORBIT_STAGES.length)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandomStage}
                    className="flex h-8 items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/[0.15] px-2.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/[0.25]"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Random</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
                    aria-label="Previous sector"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => (p + 1) % totalPages)}
                    aria-label="Next sector"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {pageStages.map((st) => {
                  const isSelected = st.stage === selectedStage;
                  return (
                    <button
                      key={st.stage}
                      type="button"
                      onClick={() => setSelectedStage(st.stage)}
                      className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-colors ${
                        isSelected
                          ? st.isBossStage
                            ? 'border-rose-400 bg-rose-500/[0.25] text-white'
                            : 'border-sky-400 bg-sky-500/[0.25] text-white'
                          : st.isBossStage
                            ? 'border-rose-500/40 bg-rose-950/[0.35] text-rose-200 hover:border-rose-400'
                            : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-mono-num text-xs font-extrabold">
                        {st.stage}
                      </span>
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        {st.isBossStage ? 'BOSS' : `${st.rings.length}R·${st.coreHp}HP`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onStartStage(activeStageDef.stage)}
                  className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Play Stage {activeStageDef.stage}
                    {activeStageDef.bossName ? ` · ${activeStageDef.bossName}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const bossStage = (page + 1) * 10;
                    setSelectedStage(bossStage);
                    onStartStage(bossStage);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-rose-400/[0.55] bg-rose-500/[0.18] px-4 py-2.5 text-xs font-extrabold text-rose-200 hover:bg-rose-500/[0.28]"
                >
                  <Skull className="h-4 w-4" aria-hidden="true" />
                  <span>Boss Stage {(page + 1) * 10}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-sky-400/50 bg-slate-950/95 p-5 text-center shadow-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {hud.isBossStage ? 'Boss Core Shattered!' : 'Core Shattered!'}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Stage {hud.stage} Complete
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Score:{' '}
              <span className="font-mono-num font-bold text-white">
                {hud.score.toLocaleString()}
              </span>{' '}
              · Near Misses:{' '}
              <span className="font-mono-num font-bold text-amber-300">
                {hud.nearMissCount}
              </span>
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartStage(hud.stage + 1)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 px-4 py-2.5 text-sm font-extrabold text-slate-950"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Next Stage ({hud.stage + 1})</span>
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'GAME_OVER' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/[0.45] bg-slate-950/95 p-5 text-center shadow-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-400">
              <Flame className="h-4 w-4" aria-hidden="true" />
              <span>Shield Deflected!</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Stage {hud.stage} · {hud.coreHp} HP Left
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Score:{' '}
              <span className="font-mono-num font-bold text-white">
                {hud.score.toLocaleString()}
              </span>{' '}
              · Best:{' '}
              <span className="font-mono-num font-bold text-amber-300">
                {hud.bestScore.toLocaleString()}
              </span>
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartStage(hud.stage)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage {hud.stage}</span>
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED MODAL */}
      {hud.phase === 'PAUSED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-950/95 p-5 shadow-2xl">
            <h2 className="font-display text-xl font-extrabold text-white">
              Paused
            </h2>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-2.5 text-sm font-extrabold text-slate-950"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Sound &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
