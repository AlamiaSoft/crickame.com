import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type ScorePlayMode, type StudioProjectManifest, type StudioWorldSpec } from '@crickiq/game-engine';
import { bindFullscreenButton, resolveSmartBackHref } from '../../services/fullscreen';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { reportGameScore, startTrackedGameRun } from '../../services/score-reporter';
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveArcade3DBackdropPreset,
  resolveFxColorOverride,
  resolveWorldSpecOverride,
  type StudioArcade3DBackdropId,
} from '../../services/studio-slot-runtime';
import { PlatformVisualSettingsModal } from './PlatformVisualSettingsModal';

export interface StudioProject3DState {
  studioProject: StudioProjectManifest | null;
  worldSpecOverride: StudioWorldSpec | null;
  backdropPresetOverride: StudioArcade3DBackdropId | null;
  fxOverride: { primary: string; secondary: string; name: string } | null;
}

export const StudioProject3DContext = createContext<StudioProject3DState | null>(null);

export function useStudioProject3D(): StudioProject3DState | null {
  return useContext(StudioProject3DContext);
}

export interface Platform3DWrapperProps {
  gameId: string;
  bestScoreKey: string;
  mode?: ScorePlayMode;
  children: (ctx: { onBackToHub: () => void }) => React.ReactNode;
}

/**
 * Shared platform bridge for all isolated 3D games in `src/arcade-3d`:
 * - Tracks run start & automatically submits `reportGameScore` when `bestScoreKey` advances.
 * - Exposes a touch-friendly, always-reachable `#fullscreenBtn` wired to `bindFullscreenButton`.
 * - Exposes `#studioSettingsBtn` for live global Neon & 3D Studio Lighting adjustment.
 * - Resolves category-aware Back navigation via `resolveSmartBackHref`.
 */
export function Platform3DWrapper({
  gameId,
  bestScoreKey,
  mode = 'arcade',
  children,
}: Platform3DWrapperProps) {
  const fullscreenBtnRef = useRef<HTMLButtonElement | null>(null);
  const runStartedAtRef = useRef<number>(Date.now());
  const lastSubmittedBestRef = useRef<number>(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [visualSettings, setVisualSettings] = useState<PlatformVisualSettings>(
    getPlatformVisualSettings
  );
  const [studioProject, setStudioProject] = useState<StudioProjectManifest | null>(() =>
    hydrateActiveStudioProject(gameId, (hydrated) => {
      setStudioProject(hydrated);
    })
  );

  const studioCtx = useMemo<StudioProject3DState>(
    () => ({
      studioProject,
      worldSpecOverride: resolveWorldSpecOverride(studioProject),
      backdropPresetOverride: resolveArcade3DBackdropPreset(studioProject),
      fxOverride: resolveFxColorOverride(studioProject),
    }),
    [studioProject]
  );

  useEffect(() => {
    if (!studioProject) return;
    const origRoute =
      typeof window !== 'undefined' ? window.location.pathname : `/arcade/${gameId}`;
    const undoTheme = applyDomThemeOverride(studioProject);
    const undoBanner = mountStudioRemixBanner(studioProject, origRoute);
    return () => {
      undoBanner();
      undoTheme();
    };
  }, [gameId, studioProject]);

  useEffect(() => {
    return subscribePlatformVisualSettings((next) => {
      setVisualSettings(next);
    });
  }, []);

  useEffect(() => {
    try {
      const initial = Number(window.localStorage.getItem(bestScoreKey) || '0');
      lastSubmittedBestRef.current = Number.isFinite(initial) ? initial : 0;
    } catch {
      lastSubmittedBestRef.current = 0;
    }
    runStartedAtRef.current = Date.now();
    void startTrackedGameRun(gameId, mode);
  }, [bestScoreKey, gameId, mode]);

  useEffect(() => {
    const btn = fullscreenBtnRef.current;
    if (!btn) return;
    return bindFullscreenButton(btn, { targetEl: document.documentElement });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof Storage === 'undefined') return;

    const proto = Storage.prototype;
    const origSetItem = proto.setItem;

    proto.setItem = function wrappedSetItem(this: Storage, key: string, value: string) {
      origSetItem.call(this, key, value);
      if (this === window.localStorage && key === bestScoreKey) {
        const numeric = Number(value);
        if (Number.isFinite(numeric) && numeric > lastSubmittedBestRef.current) {
          lastSubmittedBestRef.current = numeric;
          const durationSeconds = Math.max(
            5,
            Math.round((Date.now() - runStartedAtRef.current) / 1000)
          );
          runStartedAtRef.current = Date.now();
          void reportGameScore({
            gameId,
            rawScore: numeric,
            won: true,
            mode,
            durationSeconds,
            idempotencyKey: `${gameId}:${bestScoreKey}:${numeric}:${Date.now()}`,
            showToastFallback: true,
          }).then(() => {
            void startTrackedGameRun(gameId, mode);
          });
        }
      }
    };

    return () => {
      proto.setItem = origSetItem;
    };
  }, [bestScoreKey, gameId, mode]);

  const handleBackToHub = useCallback(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    window.location.assign(resolveSmartBackHref(pathname));
  }, []);

  return (
    <StudioProject3DContext.Provider value={studioCtx}>
      <div
        className="relative h-dvh w-screen overflow-hidden"
        style={
          studioCtx.worldSpecOverride
            ? {
                background: `linear-gradient(180deg, ${studioCtx.worldSpecOverride.environment.skyTop} 0%, ${studioCtx.worldSpecOverride.environment.skyMid} 55%, ${studioCtx.worldSpecOverride.environment.skyBottom} 100%)`,
              }
            : undefined
        }
        onClick={() => {
          if (settingsOpen) setSettingsOpen(false);
        }}
      >
        {children({ onBackToHub: handleBackToHub })}
        <button
          id="fullscreenBtn"
          ref={fullscreenBtnRef}
          type="button"
          aria-label="Enter Fullscreen"
          title="Fullscreen (F)"
          className="fixed top-[54px] right-2.5 z-40 flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900/90 text-slate-200 shadow-lg transition hover:border-cyan-400/70 hover:text-white cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
            fullscreen
          </span>
        </button>
        <button
          id="studioSettingsBtn"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSettingsOpen((prev) => !prev);
          }}
          aria-label="Global Neon and 3D Studio Settings"
          aria-expanded={settingsOpen}
          title="Neon & 3D Studio Settings"
          className={`fixed top-[94px] right-2.5 z-40 flex h-8 w-8 items-center justify-center rounded-lg border shadow-lg transition cursor-pointer ${
            settingsOpen
              ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
              : 'border-white/15 bg-slate-900/90 text-slate-200 hover:border-cyan-400/70 hover:text-white'
          }`}
        >
          <span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
            tune
          </span>
        </button>
        <PlatformVisualSettingsModal
          open={settingsOpen}
          settings={visualSettings}
          onClose={() => setSettingsOpen(false)}
        />
      </div>
    </StudioProject3DContext.Provider>
  );
}
