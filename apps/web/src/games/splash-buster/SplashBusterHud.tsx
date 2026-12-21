import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bomb,
  Camera,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Crosshair,
  Flame,
  Gift,
  Lock,
  MoveUpRight,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { SPLASH_LEVELS } from './levelDefs';
import type {
  AmmoKind,
  CameraPreset,
  SplashAimMode,
  SplashHudSnapshot,
  SplashProgress,
} from './types';

interface SplashBusterHudProps {
  hud: SplashHudSnapshot;
  progress: SplashProgress;
  audio: AudioSettings;
  onStartLevel: (levelId: number) => void;
  onNextLevel: () => void;
  onRestartLevel: () => void;
  onPauseToggle: () => void;
  onReturnLevelSelect: () => void;
  onFire: () => void;
  onSelectAmmo: (kind: AmmoKind) => void;
  onSetAimMode: (mode: SplashAimMode) => void;
  onCycleCamera: () => void;
  onWatchExtraAmmo: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

function getCameraLabel(preset: CameraPreset): string {
  switch (preset) {
    case 'aim':
      return 'Aim Cam';
    case 'side':
      return 'Side Cam';
    case 'overview':
      return 'Top Cam';
  }
}

export const SplashBusterHud: React.FC<SplashBusterHudProps> = ({
  hud,
  progress,
  audio,
  onStartLevel,
  onNextLevel,
  onRestartLevel,
  onPauseToggle,
  onReturnLevelSelect,
  onFire,
  onSelectAmmo,
  onSetAimMode,
  onCycleCamera,
  onWatchExtraAmmo,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [selectedLevelId, setSelectedLevelId] = useState<number>(
    progress.unlockedLevel
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    setSelectedLevelId(progress.unlockedLevel);
  }, [progress.unlockedLevel]);

  const isSelect = hud.phase === 'LEVEL_SELECT';
  const isPlaying = hud.phase === 'PLAYING';
  const isPaused = hud.phase === 'PAUSED';
  const isVictory = hud.phase === 'VICTORY';
  const isOutOfAmmo = hud.phase === 'OUT_OF_AMMO';

  const selectedLevel =
    SPLASH_LEVELS.find((l) => l.id === selectedLevelId) ?? SPLASH_LEVELS[0];

  const totalStars = SPLASH_LEVELS.reduce(
    (sum, l) => sum + (progress.records[l.id]?.stars ?? 0),
    0
  );
  const maxTotalStars = SPLASH_LEVELS.length * 3;
  const activeAimMode = progress.aimMode;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* COMPACT ACTIVE PLAY TOP BAR (no backdrop-blur over WebGL) */}
      {(isPlaying || isPaused) && (
        <header className="pointer-events-auto flex items-start justify-between gap-2 px-3.5 pt-3 sm:px-6 sm:pt-4">
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/[0.88] px-3.5 py-2 shadow-lg">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-50">
              <Target className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>
                Targets{' '}
                <span className="font-mono-num text-amber-300">
                  {hud.targetsTotal - hud.targetsRemaining}/{hud.targetsTotal}
                </span>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono-num text-sky-300">
                Balls {hud.ammoRemaining}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <span>
                L{hud.levelId} · {hud.tableName}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="font-mono-num text-slate-200">
                {hud.score.toLocaleString()} pts
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/[0.88] text-slate-200 transition-colors hover:bg-slate-800"
            >
              {audio.muted ? (
                <VolumeX className="h-5 w-5 text-rose-400" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={onPauseToggle}
              aria-label={isPaused ? 'Resume puzzle' : 'Pause puzzle'}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/[0.88] text-slate-200 transition-colors hover:bg-slate-800"
            >
              {isPaused ? (
                <Play className="h-5 w-5" />
              ) : (
                <Pause className="h-5 w-5" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* TRANSIENT LEVEL BANNER */}
      {isPlaying && hud.bannerText && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-20 flex flex-col items-center px-4 text-center">
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/[0.88] px-4 py-2 font-display text-lg font-extrabold tracking-tight text-slate-50 shadow-xl sm:text-xl">
            {hud.bannerText}
          </div>
        </div>
      )}

      {/* COLLAPSIBLE UNIFIED BOTTOM CONTROL DOCK (Zero Viewport Occlusion) */}
      {isPlaying && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
          {!dockCollapsed && hud.ammoRemaining === hud.ammoMax && (
            <div className="mb-1.5 rounded-lg bg-slate-950/[0.85] px-3 py-1 text-center text-[11px] font-medium text-slate-200">
              {activeAimMode === 'tap'
                ? 'Tap any block or target to shoot · Hold & drag to aim reticle'
                : 'Pull back anywhere to stretch slingshot & release to fire'}
            </div>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/80 bg-slate-950/[0.92] px-3 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:text-slate-50"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto flex w-full max-w-[760px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700/90 bg-slate-950/[0.92] px-3 py-2.5 shadow-2xl"
            >
              {/* Aim Mode Switcher: Tap Shot (Default) vs Slingshot */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => onSetAimMode('tap')}
                  className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                    activeAimMode === 'tap'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-slate-50'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tap Shot</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSetAimMode('slingshot')}
                  className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                    activeAimMode === 'slingshot'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-slate-50'
                  }`}
                >
                  <MoveUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Slingshot</span>
                </button>
              </div>

              {/* Ammo Toggle */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => onSelectAmmo('iron')}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                    hud.selectedAmmo === 'iron'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-slate-50'
                  }`}
                >
                  <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Iron</span>
                </button>
                <button
                  type="button"
                  disabled={hud.bombAmmoRemaining <= 0}
                  onClick={() => onSelectAmmo('bomb')}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                    hud.bombAmmoRemaining <= 0
                      ? 'text-slate-600'
                      : hud.selectedAmmo === 'bomb'
                        ? 'bg-orange-500 text-slate-950'
                        : 'text-orange-300 hover:text-orange-200'
                  }`}
                >
                  <Bomb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bomb ({hud.bombAmmoRemaining})</span>
                </button>
              </div>

              {/* Camera + Reset + Fire */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>{getCameraLabel(hud.cameraPreset)}</span>
                </button>

                <button
                  type="button"
                  onClick={onRestartLevel}
                  aria-label="Reset level"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={hud.ammoRemaining <= 0}
                  onClick={onFire}
                  className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-1.5 font-display text-sm font-extrabold transition-colors whitespace-nowrap ${
                    hud.ammoRemaining <= 0
                      ? 'bg-slate-800 text-slate-500'
                      : hud.selectedAmmo === 'bomb'
                        ? 'bg-orange-500 text-slate-950 hover:bg-orange-400'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  <Flame className="h-4 w-4 fill-slate-950" aria-hidden="true" />
                  <span>FIRE</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEVEL SELECT OVERLAY (leaves upper 3D table & tower showcase visible) */}
      {isSelect && (
        <div className="pointer-events-auto fixed inset-0 flex flex-col justify-between overflow-y-auto bg-gradient-to-b from-slate-950/75 via-transparent to-slate-950/[0.92] px-3.5 py-4 sm:px-6 sm:py-5">
          {/* Split Left / Right Compact Top Bar */}
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackToHub}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Arcade</span>
            </button>

            <button
              type="button"
              onClick={onOpenAudio}
              aria-label="Open soundtrack settings"
              className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
            >
              <Music className="h-4 w-4 text-amber-400" aria-hidden="true" />
            </button>
          </div>

          {/* Bottom-docked 8-Stage Puzzle & Unlockable Table Selector */}
          <div className="mx-auto mt-auto w-full max-w-2xl pt-20 sm:pt-24">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
                <span>3D Physics Cannon Puzzle</span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span className="flex items-center gap-1 font-mono-num text-amber-300">
                  <Star
                    className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                    aria-hidden="true"
                  />
                  {totalStars}/{maxTotalStars}
                </span>
              </div>
              <h1 className="mt-0.5 font-display text-4xl font-extrabold tracking-tight text-slate-50 drop-shadow-[0_4px_20px_rgba(2,6,23,0.95)] sm:text-5xl">
                SPLASH BUSTER
              </h1>
            </div>

            <div className="mt-3.5 rounded-2xl border border-slate-700/90 bg-slate-950/[0.92] p-4 shadow-2xl">
              {/* 8-Level Grid showing progressively unlocked tables */}
              <div className="grid grid-cols-4 gap-2">
                {SPLASH_LEVELS.map((lvl) => {
                  const unlocked = lvl.id <= progress.unlockedLevel;
                  const rec = progress.records[lvl.id];
                  const stars = rec?.stars ?? 0;
                  const isSelected = lvl.id === selectedLevel.id;

                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setSelectedLevelId(lvl.id)}
                      className={`flex min-h-[70px] flex-col items-center justify-between rounded-xl border px-1.5 py-2 transition-colors ${
                        !unlocked
                          ? 'border-slate-800 bg-slate-900/50 text-slate-600'
                          : isSelected
                            ? 'border-amber-400 bg-amber-400/20 text-slate-50'
                            : 'border-slate-700/80 bg-slate-900 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span className="font-mono-num text-sm font-extrabold">
                        {unlocked ? (
                          lvl.id
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-slate-600" />
                        )}
                      </span>
                      <span className="max-w-full truncate text-[9px] font-semibold text-slate-400">
                        {lvl.tableName.replace(' Table', '').replace(' Bench', '')}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3 w-3 ${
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

              {/* Selected Stage Briefing + Configurable Aim Mode + Play CTA */}
              <div className="mt-3.5 flex flex-col gap-3 border-t border-slate-800 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                    Level {selectedLevel.id} · Table: {selectedLevel.tableName}
                  </div>
                  <div className="font-display text-lg font-bold text-slate-50">
                    {selectedLevel.name}
                  </div>
                  <p className="text-xs text-slate-300">
                    {selectedLevel.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Configurable Aim Mode Selector (Direct Tap default vs Slingshot) */}
                  <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-1">
                    <button
                      type="button"
                      onClick={() => onSetAimMode('tap')}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                        activeAimMode === 'tap'
                          ? 'bg-slate-100 text-slate-950'
                          : 'text-slate-300 hover:text-slate-50'
                      }`}
                    >
                      Tap Shot
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetAimMode('slingshot')}
                      className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                        activeAimMode === 'slingshot'
                          ? 'bg-slate-100 text-slate-950'
                          : 'text-slate-300 hover:text-slate-50'
                      }`}
                    >
                      Slingshot
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartLevel(selectedLevel.id)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-display text-base font-extrabold text-slate-950 shadow-lg transition-transform hover:bg-amber-300 active:scale-[0.98] whitespace-nowrap sm:flex-none"
                  >
                    <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                    <span>Play</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {isVictory && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/90 bg-[#121C30] p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Level {hud.levelId} Smashed · {hud.tableName}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-slate-50">
              {hud.levelName}
            </h2>

            <div className="mt-4 flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-9 w-9 ${
                    n <= hud.earnedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-800 py-3.5">
              <div>
                <div className="font-mono-num text-xl font-bold text-amber-300">
                  {hud.score.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400">Total Score</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-bold text-sky-400">
                  {hud.ammoRemaining}
                </div>
                <div className="text-[11px] text-slate-400">Balls Saved</div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {hud.hasNextLevel && (
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-display text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Next Puzzle</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRestartLevel}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Replay for 3 Stars</span>
              </button>

              <button
                type="button"
                onClick={onReturnLevelSelect}
                className="min-h-[40px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Level Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OUT OF AMMO MODAL */}
      {isOutOfAmmo && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/90 bg-[#121C30] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-slate-50">
              Out of Cannonballs!
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">
              {hud.targetsRemaining} target
              {hud.targetsRemaining === 1 ? '' : 's'} still standing on the{' '}
              <span className="font-semibold text-slate-100">{hud.tableName}</span>.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {!hud.extraAmmoUsed && (
                <button
                  type="button"
                  onClick={onWatchExtraAmmo}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3 font-display text-sm font-extrabold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap"
                >
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>Bonus · +2 Balls & Splash Bomb</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRestartLevel}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-display text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Level</span>
              </button>

              <button
                type="button"
                onClick={onReturnLevelSelect}
                className="min-h-[40px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Level Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {isPaused && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/80 p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/90 bg-[#121C30] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-slate-50">Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              Level {hud.levelId} · {hud.tableName}
            </p>

            {/* Quick Aim Mode Switch */}
            <div className="mt-4 flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => onSetAimMode('tap')}
                className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeAimMode === 'tap'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-slate-50'
                }`}
              >
                Direct Tap Shot
              </button>
              <button
                type="button"
                onClick={() => onSetAimMode('slingshot')}
                className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  activeAimMode === 'slingshot'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-slate-50'
                }`}
              >
                Slingshot Pull
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-slate-950" aria-hidden="true" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={onRestartLevel}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restart Level</span>
              </button>

              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Music className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Soundtrack & Volume</span>
              </button>

              <button
                type="button"
                onClick={onReturnLevelSelect}
                className="mt-1 min-h-[40px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Level Select
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
