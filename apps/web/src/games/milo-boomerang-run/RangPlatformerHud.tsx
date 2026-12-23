import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  KeyRound,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import type { TouchAction } from './platformerEngine';
import { PLATFORMER_LEVELS } from './platformerLevels';
import type {
  PlatformerHudSnapshot,
  PlatformerProgress,
  PlatformerThrowMode,
} from './platformerTypes';
import {
  getCastDef,
  getWorldDef,
  hexToRgba,
  TRICKSHOT_CASTS,
  TRICKSHOT_WORLDS,
  type TrickshotCastId,
  type TrickshotWorldId,
} from '../trickshot-core/worldCastCatalog';

interface RangPlatformerHudProps {
  hud: PlatformerHudSnapshot;
  progress: PlatformerProgress;
  audio: AudioSettings;
  onPreviewLevel: (id: number) => void;
  onStartLevel: (id: number) => void;
  onSelectWorld: (worldId: TrickshotWorldId, pairDefaultCast: boolean) => void;
  onSelectCast: (castId: TrickshotCastId) => void;
  onTouchInput: (action: TouchAction, active: boolean) => void;
  onSetThrowMode: (mode: PlatformerThrowMode) => void;
  onThrowOrRecall: () => void;
  onHoverLock: () => void;
  onZipRecall: () => void;
  onPauseToggle: () => void;
  onReturnSelect: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

const STAGES_PER_PAGE = 10;

export const RangPlatformerHud: React.FC<RangPlatformerHudProps> = ({
  hud,
  progress,
  audio,
  onPreviewLevel,
  onStartLevel,
  onSelectWorld,
  onSelectCast,
  onTouchInput,
  onSetThrowMode,
  onThrowOrRecall,
  onHoverLock,
  onZipRecall,
  onPauseToggle,
  onReturnSelect,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [selectedId, setSelectedId] = useState<number>(1);
  const [page, setPage] = useState<number>(0);
  const [worldModalOpen, setWorldModalOpen] = useState<boolean>(false);

  const activeWorld = getWorldDef(hud.worldId);
  const activeCast = getCastDef(hud.castId);
  const worldModalStyle: React.CSSProperties = {
    background: `linear-gradient(155deg, ${hexToRgba(activeWorld.bgTop, 0.84)} 0%, ${hexToRgba(activeWorld.bgBot, 0.9)} 100%)`,
    borderColor: hexToRgba(activeWorld.border, 0.55),
    boxShadow: `0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 ${hexToRgba(activeWorld.accent, 0.25)}`,
  };
  const worldFailModalStyle: React.CSSProperties = {
    background: `linear-gradient(155deg, ${hexToRgba(activeWorld.bgTop, 0.86)} 0%, ${hexToRgba(activeWorld.bgBot, 0.92)} 100%)`,
    borderColor: 'rgba(244, 63, 94, 0.55)',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(244, 63, 94, 0.22)',
  };
  const castDisplayName =
    hud.castId === 'cat_mice' ? 'Milo & Cheese Syndicate' : activeCast.name;

  const totalPages = Math.ceil(PLATFORMER_LEVELS.length / STAGES_PER_PAGE);
  const pageLevels = useMemo(() => {
    const start = page * STAGES_PER_PAGE;
    return PLATFORMER_LEVELS.slice(start, start + STAGES_PER_PAGE);
  }, [page]);

  const selectedLevel =
    PLATFORMER_LEVELS.find((l) => l.id === selectedId) ?? PLATFORMER_LEVELS[0];

  const handleSelectStage = (id: number) => {
    setSelectedId(id);
    onPreviewLevel(id);
  };

  const handleRandomStage = () => {
    const idx = Math.floor(Math.random() * PLATFORMER_LEVELS.length);
    const chosen = PLATFORMER_LEVELS[idx];
    setSelectedId(chosen.id);
    setPage(Math.floor(idx / STAGES_PER_PAGE));
    onPreviewLevel(chosen.id);
  };

  const rangLabel =
    hud.boomerangState === 'READY'
      ? 'Rang Ready'
      : hud.boomerangState === 'HOVERING'
        ? 'Hovering · Pogo!'
        : hud.boomerangState === 'RETURNING'
          ? 'Return Magnet 2×'
          : 'In Flight';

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
                <div className="rounded-xl border border-amber-400/[0.45] bg-slate-950/[0.92] px-3.5 py-1.5 shadow-lg">
                  <div className="text-[11px] font-bold tracking-wide text-amber-300">
                    Stage {hud.levelId}/{hud.totalLevels} · {hud.levelName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 tabular-nums">
                    <span className="inline-flex items-center gap-0.5">
                      {Array.from({ length: hud.maxHp }).map((_, i) => (
                        <Heart
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < hud.hp
                              ? 'fill-rose-500 text-rose-400'
                              : 'text-slate-700'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300">
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      {hud.keysCollected}/{hud.keysTotal}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-slate-200">
                      <Timer className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      {hud.elapsedSec.toFixed(1)}s / {hud.parTimeSec}s
                    </span>
                    <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`hidden font-mono font-bold sm:inline ${
                        hud.boomerangState === 'HOVERING'
                          ? 'text-sky-300'
                          : hud.boomerangState === 'RETURNING'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                      }`}
                    >
                      {rangLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
                <div
                  className="flex items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-950/[0.92] p-1 shadow-lg"
                  role="group"
                  aria-label="Boomerang trajectory mode"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {(
                    [
                      { id: 'arc', label: 'Arc' },
                      { id: 'orbit', label: 'Orbit' },
                      { id: 'lob', label: 'Lob' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetThrowMode(opt.id)}
                      className={`flex h-[34px] items-center rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                        hud.throwMode === opt.id
                          ? opt.id === 'orbit'
                            ? 'bg-purple-400 text-slate-950'
                            : opt.id === 'lob'
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setWorldModalOpen(true)}
                  aria-label="World and Cast"
                  className="flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                  <span className="hidden sm:inline">{activeWorld.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  aria-label="Restart stage"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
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
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {hud.bannerText && (
              <div className="mx-auto rounded-xl border border-amber-400/50 bg-slate-950/[0.92] px-4 py-1.5 text-center text-xs font-bold text-slate-100 shadow-xl">
                {hud.bannerText}
              </div>
            )}
          </div>

          {/* BOTTOM ACTION BAR & TOUCH CONTROLS (never covers central play area) */}
          <div className="flex flex-col gap-1.5 px-3 pb-3 sm:px-5 sm:pb-3.5">
            <div className="flex items-end justify-between gap-2">
              {/* Mobile / Touch Move Pad */}
              <div
                className="pointer-events-auto flex items-center gap-2 lg:hidden"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  aria-label="Move left"
                  onPointerDown={() => onTouchInput('left', true)}
                  onPointerUp={() => onTouchInput('left', false)}
                  onPointerLeave={() => onTouchInput('left', false)}
                  onPointerCancel={() => onTouchInput('left', false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-600/80 bg-slate-950/[0.85] text-slate-100 active:bg-amber-400 active:text-slate-950"
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Move right"
                  onPointerDown={() => onTouchInput('right', true)}
                  onPointerUp={() => onTouchInput('right', false)}
                  onPointerLeave={() => onTouchInput('right', false)}
                  onPointerCancel={() => onTouchInput('right', false)}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-600/80 bg-slate-950/[0.85] text-slate-100 active:bg-amber-400 active:text-slate-950"
                >
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={() => onTouchInput('jump', true)}
                  onPointerUp={() => onTouchInput('jump', false)}
                  onPointerLeave={() => onTouchInput('jump', false)}
                  onPointerCancel={() => onTouchInput('jump', false)}
                  className="flex h-12 w-14 items-center justify-center rounded-xl border border-emerald-400/60 bg-emerald-500/20 text-emerald-100 active:bg-emerald-400 active:text-slate-950"
                >
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Desktop clean 1-line controls cue */}
              <div className="hidden text-xs font-medium text-slate-300/90 lg:block">
                Move A/D · Jump W/Space · Click/J Throw · 1–3/Q/Scroll: Arc · Orbit · Lob · K Hover-Pogo · Shift/Right-Click Zip
              </div>

              {/* Core Boomerang Action Buttons (Always accessible on touch & desktop) */}
              <div
                className="pointer-events-auto flex items-center gap-2"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={onHoverLock}
                  className={`flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    hud.boomerangState === 'HOVERING'
                      ? 'border-sky-300 bg-sky-400 text-slate-950'
                      : 'border-sky-400/[0.55] bg-slate-950/90 text-sky-200 hover:bg-sky-500/20'
                  }`}
                >
                  <Wind className="h-4 w-4" aria-hidden="true" />
                  <span>Hover (K)</span>
                </button>
                <button
                  type="button"
                  onClick={onZipRecall}
                  disabled={hud.boomerangState === 'READY' || !hud.zipReady}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3 text-xs font-extrabold text-amber-200 transition-colors hover:bg-amber-500/30 disabled:opacity-40 whitespace-nowrap"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>Zip (Shift)</span>
                </button>
                <button
                  type="button"
                  onClick={onThrowOrRecall}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-orange-400/60 bg-gradient-to-r from-amber-400 to-orange-400 px-3.5 text-xs font-extrabold text-slate-950 transition hover:brightness-110 whitespace-nowrap"
                >
                  <Magnet className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {hud.boomerangState === 'READY' ? 'Throw (J)' : 'Recall'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* STAGE SELECT OVERLAY (keeps 2.5D parallax scene visible above) */}
      {hud.phase === 'LEVEL_SELECT' && (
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
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWorldModalOpen(true)}
                className="flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/[0.55] bg-slate-950/[0.92] px-3.5 text-xs font-bold text-slate-100 shadow-lg transition-colors hover:bg-slate-900 whitespace-nowrap"
              >
                <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>
                  {activeWorld.name} · {castDisplayName}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Audio settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
              >
                {audio.muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-2xl px-3 pb-4 sm:px-5 sm:pb-5">
            <div className="rounded-2xl border border-amber-400/[0.45] bg-slate-950/[0.94] p-4 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    Milo&apos;s Boomerang Run
                  </h1>
                  <p className="text-xs text-slate-300">
                    2.5D Platformer · Wide Arc, Orbital Halo &amp; Projectile Lob Throws · Hover-Pogo &amp; Zip-Recall
                  </p>
                </div>
                <div className="text-right text-xs text-slate-300 tabular-nums">
                  <span className="font-bold text-white">
                    {progress.clearedCount}/{PLATFORMER_LEVELS.length}
                  </span>{' '}
                  cleared
                  <span className="mx-1.5 text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-amber-300">
                    {progress.goldMedals}
                  </span>{' '}
                  gold times
                </div>
              </div>

              {/* 120-Stage Chapter Pager */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-300 tabular-nums">
                  Chapter {page + 1}/{totalPages} · Stages{' '}
                  {page * STAGES_PER_PAGE + 1}–
                  {Math.min((page + 1) * STAGES_PER_PAGE, PLATFORMER_LEVELS.length)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandomStage}
                    className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Random</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((p) => (p - 1 + totalPages) % totalPages)
                    }
                    aria-label="Previous chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => (p + 1) % totalPages)}
                    aria-label="Next chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 10-Stage Grid */}
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {pageLevels.map((lvl) => {
                  const stars = progress.bestStars[lvl.id] ?? 0;
                  const isSelected = lvl.id === selectedLevel.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => handleSelectStage(lvl.id)}
                      className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-colors ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/[0.22] text-white'
                          : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-mono text-xs font-extrabold tabular-nums">
                        {lvl.id}
                      </span>
                      <div className="mt-0.5 flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-2.5 w-2.5 ${
                              n <= stars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-700'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Stage Summary & Start CTA */}
              <div className="mt-3 flex flex-col gap-2.5 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-400">
                    Stage {selectedLevel.id} · {selectedLevel.chapterLabel} · Par{' '}
                    {selectedLevel.parTimeSec}s
                  </div>
                  <div className="truncate font-display text-base font-bold text-white">
                    {selectedLevel.name}
                  </div>
                  <p className="text-xs text-slate-300">{selectedLevel.hint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartLevel(selectedLevel.id)}
                  className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Play Stage {selectedLevel.id}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 text-center backdrop-blur-md"
            style={worldModalStyle}
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {hud.gotGoldTime ? 'Gold Par Time Clear!' : 'Vault Reached!'}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              {hud.levelName}
            </h2>
            <p className="mt-1 text-xs text-slate-300 tabular-nums">
              Time {hud.elapsedSec.toFixed(1)}s (Par {hud.parTimeSec}s) · Score{' '}
              {hud.score} · Best Catch Streak {hud.bestCatchStreak}
            </p>

            <div className="my-3.5 flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-8 w-8 ${
                    n <= hud.earnedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>

            <div className="flex flex-col gap-2">
              {hud.hasNextLevel && (
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId + 1)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Next Stage ({hud.levelId + 1})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Replay for Faster Time</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                All {hud.totalLevels} Stages
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE FAILED MODAL */}
      {hud.phase === 'STAGE_FAILED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 text-center backdrop-blur-md"
            style={worldFailModalStyle}
          >
            <h2 className="font-display text-2xl font-extrabold text-white">
              Knocked Out
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Use Hover-Pogo &amp; Zip-Recall to outmaneuver the Cheese Syndicate!
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage {hud.levelId}</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED MODAL */}
      {hud.phase === 'PAUSED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-xs rounded-2xl border p-5 backdrop-blur-md"
            style={worldModalStyle}
          >
            <h2 className="font-display text-xl font-extrabold text-white">
              Paused
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Stage {hud.levelId} · {hud.levelName}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-sm font-extrabold text-slate-950"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restart Stage</span>
              </button>
              <button
                type="button"
                onClick={() => setWorldModalOpen(true)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>World &amp; Cast</span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Sound &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURABLE 6-WORLD & 6-CAST PICKER MODAL */}
      {worldModalOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 backdrop-blur-md"
            style={worldModalStyle}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-white">
                  Game World &amp; Cast
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Start with Cozy Kitchen + Milo &amp; Cheese Syndicate, or mix
                  any world and character cast below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorldModalOpen(false)}
                aria-label="Close world settings"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <div className="text-xs font-semibold text-slate-400">
                1. Choose 2.5D World (auto-pairs signature cast)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TRICKSHOT_WORLDS.map((w) => {
                  const selected = w.id === hud.worldId;
                  const sigCast = getCastDef(w.defaultCastId);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWorld(w.id, true)}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-amber-400 bg-slate-900 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div
                        className="mb-2 h-6 w-full rounded-lg"
                        style={{
                          background: `linear-gradient(135deg, ${w.swatchFrom}, ${w.swatchTo})`,
                        }}
                      />
                      <div className="text-xs font-extrabold text-white">
                        {w.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {w.id === 'kitchen'
                          ? 'Milo & Cheese Syndicate'
                          : sigCast.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 border-t border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-400">
                2. Mix &amp; Match Character Cast
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TRICKSHOT_CASTS.map((c) => {
                  const selected = c.id === hud.castId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCast(c.id)}
                      className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-400/[0.15] text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-white">
                        {c.id === 'cat_mice' ? 'Milo & Cheese Syndicate' : c.name}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {c.id === 'cat_mice' ? 'Milo the Cat · Syndicate Mice' : `${c.heroName} · ${c.targetName}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800 pt-3.5">
              <div className="text-xs text-slate-300">
                Active:{' '}
                <span className="font-bold text-white">{activeWorld.name}</span>
                <span className="mx-1.5 text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-amber-300">
                  {castDisplayName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWorldModalOpen(false)}
                className="flex min-h-[42px] items-center justify-center rounded-xl bg-amber-400 px-5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
