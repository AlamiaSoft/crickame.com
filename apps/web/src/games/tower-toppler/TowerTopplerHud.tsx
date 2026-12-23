import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { PROJECTILE_SKINS, TOPPLER_LEVELS } from './topplerLevels';
import type {
  ProjectileSkinId,
  TopplerAimMode,
  TopplerHudSnapshot,
  TopplerProgress,
} from './topplerTypes';

interface TowerTopplerHudProps {
  hud: TopplerHudSnapshot;
  progress: TopplerProgress;
  audio: AudioSettings;
  onPreviewLevel: (id: number) => void;
  onStartLevel: (id: number) => void;
  onSelectSkin: (skin: ProjectileSkinId) => void;
  onSetAimMode: (mode: TopplerAimMode) => void;
  onPauseToggle: () => void;
  onReturnSelect: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

const STAGES_PER_PAGE = 10;

export const TowerTopplerHud: React.FC<TowerTopplerHudProps> = ({
  hud,
  progress,
  audio,
  onPreviewLevel,
  onStartLevel,
  onSelectSkin,
  onSetAimMode,
  onPauseToggle,
  onReturnSelect,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [page, setPage] = useState(() => Math.ceil(hud.levelId / STAGES_PER_PAGE));
  const totalPages = Math.max(1, Math.ceil(TOPPLER_LEVELS.length / STAGES_PER_PAGE));

  const pageLevels = useMemo(() => {
    const start = (page - 1) * STAGES_PER_PAGE;
    return TOPPLER_LEVELS.slice(start, start + STAGES_PER_PAGE);
  }, [page]);

  const handleRandomStage = () => {
    const picked =
      TOPPLER_LEVELS[Math.floor(Math.random() * TOPPLER_LEVELS.length)];
    setPage(Math.ceil(picked.id / STAGES_PER_PAGE));
    onPreviewLevel(picked.id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ACTIVE PLAY HUD (Zero backdrop-blur over WebGL!) */}
      {hud.phase === 'PLAYING' && (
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
                <div className="rounded-xl border border-cyan-500/[0.35] bg-slate-950/[0.92] px-3.5 py-1.5 shadow-lg">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                    S{hud.levelId}/{TOPPLER_LEVELS.length} · {hud.tableMotionLabel}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <span className="font-mono-num font-extrabold text-white">
                      {hud.blocksAboveLine}
                    </span>
                    <span className="text-slate-400">above line</span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {hud.ammoLeft}/{hud.ammoMax} balls
                    </span>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSetAimMode(hud.aimMode === 'tap' ? 'slingshot' : 'tap')
                  }
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/[0.92] px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-400"
                >
                  <span>{hud.aimMode === 'tap' ? 'Tap Shot' : 'Slingshot'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  aria-label="Restart stage"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/[0.92] text-slate-200 hover:border-slate-500"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/[0.92] text-slate-200 hover:border-slate-500"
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
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/[0.92] text-slate-200 hover:border-slate-500"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Banner anchored cleanly at TOP under header — never blocks the 3D tower! */}
            {hud.bannerText && (
              <div className="rounded-xl border border-cyan-400/50 bg-slate-950/[0.94] px-3.5 py-1 text-xs font-extrabold text-cyan-200 shadow-lg">
                {hud.bannerText}
              </div>
            )}
          </div>

          {/* Bottom Projectile Skin Switcher Dock */}
          <div className="pointer-events-auto mx-auto mb-3 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/90 bg-slate-950/[0.92] px-2.5 py-2 shadow-2xl">
            {PROJECTILE_SKINS.map((skin) => {
              const unlocked = progress.clearsCount >= skin.unlockClears;
              const active = hud.selectedSkin === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectSkin(skin.id)}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : unlocked
                        ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        : 'border-slate-800 bg-slate-900/60 text-slate-500'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: skin.accentHex }}
                  />
                  <span>{skin.name}</span>
                  {!unlocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {skin.unlockClears}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* LEVEL SELECT OVERLAY */}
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
                onClick={() =>
                  onSetAimMode(hud.aimMode === 'tap' ? 'slingshot' : 'tap')
                }
                className="flex min-h-[42px] items-center rounded-xl border border-slate-700 bg-slate-950/[0.92] px-3 py-1.5 text-xs font-bold text-cyan-300 hover:border-cyan-400"
              >
                Mode: {hud.aimMode === 'tap' ? 'Direct Tap' : 'Slingshot Drag'}
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Audio settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/[0.92] text-slate-200 hover:border-slate-500"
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
            <div className="rounded-2xl border border-cyan-500/[0.35] bg-slate-950/[0.94] p-4 shadow-2xl">
              <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-lg font-extrabold text-white sm:text-xl">
                    Tower Toppler ({TOPPLER_LEVELS.length} Stages)
                  </h1>
                  <p className="text-xs text-slate-300">
                    Stage {hud.levelId}:{' '}
                    <span className="font-bold text-cyan-300">
                      {hud.levelName}
                    </span>{' '}
                    · <span className="font-bold text-amber-300">{hud.tableMotionLabel}</span>
                  </p>
                </div>

                {/* Chapter Browser */}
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
                    aria-label="Select Tower Toppler chapter"
                    value={page}
                    onChange={(e) => setPage(Number(e.target.value))}
                    className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-bold text-slate-100"
                  >
                    {Array.from({ length: totalPages }, (_, idx) => {
                      const p = idx + 1;
                      const start = (p - 1) * STAGES_PER_PAGE + 1;
                      const end = Math.min(TOPPLER_LEVELS.length, p * STAGES_PER_PAGE);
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

              {/* 10 Stages Page Grid */}
              <div className="mb-3 grid grid-cols-5 gap-1.5">
                {pageLevels.map((lvl) => {
                  const selected = lvl.id === hud.levelId;
                  const stars = progress.bestStars[lvl.id] ?? 0;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onPreviewLevel(lvl.id)}
                      className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-all ${
                        selected
                          ? 'border-cyan-400 bg-cyan-500/[0.22]'
                          : 'border-slate-700/80 bg-slate-900 hover:border-slate-500'
                      }`}
                    >
                      <span className="font-mono-num text-xs font-extrabold text-white">
                        S{lvl.id}
                      </span>
                      <span className="max-w-full truncate text-[9px] text-slate-400">
                        {lvl.tableMotion === 'cw'
                          ? 'CW'
                          : lvl.tableMotion === 'ccw'
                            ? 'CCW'
                            : lvl.tableMotion === 'still'
                              ? 'Still'
                              : lvl.tableMotion === 'vertical_bob'
                                ? 'Lift'
                                : lvl.tableMotion === 'reverse_spin'
                                  ? 'Rev'
                                  : 'Spin+Lift'}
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

              {/* Heavy Projectile Skins Row */}
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {PROJECTILE_SKINS.map((skin) => {
                  const unlocked = progress.clearsCount >= skin.unlockClears;
                  const active = hud.selectedSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectSkin(skin.id)}
                      title={skin.tagline}
                      className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : unlocked
                            ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                            : 'border-slate-800 bg-slate-900/50 text-slate-500'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: skin.accentHex }}
                      />
                      <span>{skin.name}</span>
                      {!unlocked && (
                        <span className="text-[10px] text-slate-500">
                          ({skin.unlockClears} clears)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-300">{hud.hint}</p>
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110"
                >
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                  <span>Topple Stage {hud.levelId}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-md rounded-2xl border border-cyan-400/50 bg-slate-950 p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Tower Demolished</span>
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {hud.levelName} Cleared!
            </h2>
            <div className="my-4 flex items-center justify-center gap-2">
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
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900 p-3 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Score
                </div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Chain Blasts
                </div>
                <div className="font-mono-num text-lg font-extrabold text-cyan-300">
                  {hud.chainBonusCount} blocks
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
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2.5 text-sm font-extrabold text-slate-950"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Next Tower ({hud.levelId + 1})</span>
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId)}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnSelect}
                  className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
                >
                  Stage Select
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OUT OF AMMO MODAL */}
      {hud.phase === 'OUT_OF_AMMO' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-slate-950 p-5 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Out of Balls
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {hud.blocksAboveLine} Block
              {hud.blocksAboveLine === 1 ? '' : 's'} Still Above Line
            </h2>
            <p className="mt-1 text-xs text-slate-300">{hud.hint}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-extrabold text-slate-950"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Tower</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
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
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl">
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
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-extrabold text-slate-950"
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
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300"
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
