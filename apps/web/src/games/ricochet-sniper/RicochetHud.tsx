import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Star,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { RICOCHET_LEVELS } from './ricochetLevels';
import type {
  RicochetHudSnapshot,
  RicochetProgress,
} from './ricochetTypes';

interface RicochetHudProps {
  hud: RicochetHudSnapshot;
  progress: RicochetProgress;
  audio: AudioSettings;
  onPreviewLevel: (id: number) => void;
  onStartLevel: (id: number) => void;
  onReplayShot: () => void;
  onRecordClip: (shareWithFriend: boolean) => void;
  onExportCard: () => string;
  onPauseToggle: () => void;
  onReturnSelect: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

const STAGES_PER_PAGE = 10;

export const RicochetHud: React.FC<RicochetHudProps> = ({
  hud,
  progress,
  audio,
  onPreviewLevel,
  onStartLevel,
  onReplayShot,
  onRecordClip,
  onExportCard,
  onPauseToggle,
  onReturnSelect,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);
  const [shareNotice, setShareNotice] = useState(false);
  const [page, setPage] = useState(() => Math.ceil(hud.levelId / STAGES_PER_PAGE));

  const totalPages = Math.max(1, Math.ceil(RICOCHET_LEVELS.length / STAGES_PER_PAGE));

  const pageLevels = useMemo(() => {
    const start = (page - 1) * STAGES_PER_PAGE;
    return RICOCHET_LEVELS.slice(start, start + STAGES_PER_PAGE);
  }, [page]);

  const handleSaveSnapshot = () => {
    const dataUrl = onExportCard();
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ricochet-stage-${hud.levelId}-trickshot.png`;
    link.click();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleShareClip = () => {
    setShareNotice(true);
    window.setTimeout(() => setShareNotice(false), 2600);
    onRecordClip(true);
  };

  const handleRandomStage = () => {
    const picked =
      RICOCHET_LEVELS[Math.floor(Math.random() * RICOCHET_LEVELS.length)];
    setPage(Math.ceil(picked.id / STAGES_PER_PAGE));
    onPreviewLevel(picked.id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ACTIVE PLAY & REPLAY HUD */}
      {(hud.phase === 'PLAYING' || hud.phase === 'REPLAYING') && (
        <>
          <div className="flex flex-col items-center gap-1.5 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
            <div className="flex w-full items-start justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Arcade</span>
                </button>
                <div className="rounded-xl border border-rose-500/[0.35] bg-slate-950/[0.88] px-3.5 py-1.5 shadow-lg">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
                    Stage {hud.levelId}/{RICOCHET_LEVELS.length} · {hud.biomeLabel}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <span className="font-mono-num font-extrabold text-white">
                      {hud.targetsTotal - hud.targetsRemaining}/{hud.targetsTotal}
                    </span>
                    <span className="text-slate-400">targets</span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {hud.shotsLeft}/{hud.maxShots} bullets
                    </span>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                {hud.isRecordingClip && (
                  <div className="flex h-[42px] items-center gap-1.5 rounded-xl border border-rose-400 bg-rose-600/90 px-3 text-xs font-black text-white shadow-lg">
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>REC CLIP</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  aria-label="Restart stage"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 hover:border-slate-500"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 hover:border-slate-500"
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
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 hover:border-slate-500"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Banner tucked cleanly at TOP below header — never covers arena targets! */}
            {hud.bannerText && (
              <div className="rounded-xl border border-rose-400/[0.45] bg-slate-950/[0.92] px-3.5 py-1 text-xs font-extrabold tracking-wide text-rose-200 shadow-lg">
                {hud.bannerText}
              </div>
            )}
          </div>

          <div className="mx-auto px-4 pb-2.5 text-center text-xs text-slate-300/90">
            {hud.isRecordingClip
              ? 'Capturing trick-shot video clip in slow motion...'
              : hud.slowMoActive
                ? 'SLOW-MO KILL CAM · Enjoy the final ricochet!'
                : 'Aim laser & release to shoot · Eliminate all targets in 1 bullet for 3 Stars'}
          </div>
        </>
      )}

      {/* LEVEL SELECT OVERLAY (Arena Visible Behind) */}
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
              <div className="hidden rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-xs font-bold text-amber-300 sm:block">
                One-Shot Clears:{' '}
                <span className="font-mono-num text-white">
                  {progress.oneShotClears}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Audio settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 hover:border-slate-500"
              >
                {audio.muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-3xl px-3 pb-3 sm:px-5 sm:pb-4">
            <div className="rounded-2xl border border-rose-500/[0.35] bg-slate-950/[0.94] p-4 shadow-2xl">
              <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-lg font-extrabold text-white sm:text-xl">
                    Ricochet Sniper ({RICOCHET_LEVELS.length} Stages)
                  </h1>
                  <p className="text-xs text-slate-300">
                    Stage {hud.levelId}:{' '}
                    <span className="font-bold text-rose-300">
                      {hud.levelName}
                    </span>{' '}
                    · {hud.biomeLabel}
                  </p>
                </div>

                {/* Chapter Browser Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous chapter"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <select
                    aria-label="Select Ricochet chapter"
                    value={page}
                    onChange={(e) => setPage(Number(e.target.value))}
                    className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-100"
                  >
                    {Array.from({ length: totalPages }, (_, idx) => {
                      const p = idx + 1;
                      const start = (p - 1) * STAGES_PER_PAGE + 1;
                      const end = Math.min(RICOCHET_LEVELS.length, p * STAGES_PER_PAGE);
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
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRandomStage}
                    className="flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-amber-300 hover:border-amber-400"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Random</span>
                  </button>
                </div>
              </div>

              <div className="mb-3 grid grid-cols-5 gap-1.5">
                {pageLevels.map((lvl) => {
                  const selected = lvl.id === hud.levelId;
                  const stars = progress.bestStars[lvl.id] ?? 0;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onPreviewLevel(lvl.id)}
                      className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-1.5 py-1 transition-all ${
                        selected
                          ? 'border-rose-400 bg-rose-500/[0.25] shadow-lg'
                          : 'border-slate-700/80 bg-slate-900/[0.85] hover:border-slate-500'
                      }`}
                    >
                      <span className="font-mono-num text-xs font-extrabold text-white">
                        S{lvl.id}
                      </span>
                      <div className="mt-0.5 flex gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <span
                            key={s}
                            className={`h-1.5 w-1.5 rounded-full ${
                              stars >= s ? 'bg-amber-400' : 'bg-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-300">{hud.hint}</p>
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-lg hover:brightness-110"
                >
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                  <span>Play Stage {hud.levelId}</span>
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
          <div className="w-full max-w-md rounded-2xl border border-rose-400/50 bg-slate-950/95 p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {hud.isOneShotClear
                  ? 'One-Shot Trick Clear!'
                  : `Stage ${hud.levelId} Cleared`}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {hud.levelName}
            </h2>

            <div className="my-3.5 flex items-center justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-8 w-8 ${
                    hud.earnedStars >= s
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Final Ricochets
                </div>
                <div className="font-mono-num text-lg font-extrabold text-sky-400">
                  {hud.lastShotBounces} bounces
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Bullets Left
                </div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {hud.shotsLeft}/{hud.maxShots}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {hud.hasNextLevel && (
                <button
                  type="button"
                  onClick={() => {
                    const nextId = hud.levelId + 1;
                    setPage(Math.ceil(nextId / STAGES_PER_PAGE));
                    onStartLevel(nextId);
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg hover:brightness-110"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Next Stage ({hud.levelId + 1})</span>
                </button>
              )}

              {hud.canReplay && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onReplayShot}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-sky-400/[0.45] bg-sky-500/[0.15] px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/[0.25]"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Watch Slow-Mo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordClip(false)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/[0.15] px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/[0.25]"
                  >
                    <Film className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Video Clip</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {hud.canReplay && (
                  <button
                    type="button"
                    onClick={handleShareClip}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/[0.45] bg-emerald-500/[0.15] px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/[0.25]"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{shareNotice ? 'Recording...' : 'Share with Friend'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savedNotice ? 'Saved PNG!' : 'Save Shot Card'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-bold text-slate-300 hover:border-slate-600"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE FAILED MODAL */}
      {hud.phase === 'STAGE_FAILED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-slate-950/95 p-5 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Out of Ammo
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {hud.targetsRemaining} Target
              {hud.targetsRemaining === 1 ? '' : 's'} Left
            </h2>
            <p className="mt-1 text-xs text-slate-300">{hud.hint}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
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
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-950/95 p-5 shadow-2xl">
            <h2 className="font-display text-xl font-extrabold text-white">
              Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Stage {hud.levelId}: {hud.levelName}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rose-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Sound &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
