import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import {
  isFeedAttractMode,
  isFeedEmbedMode,
  mountFeedEmbedBridge,
  type FeedEmbedBridgeHandle,
} from '../services/feed-embed';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { AudioPanel } from './arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from './arcade-pack/soundEngine';
import { RangPlatformerEngine } from './milo-boomerang-run/platformerEngine';
import {
  loadPlatformerProgress,
  PLATFORMER_LEVELS,
  recordPlatformerClear,
} from './milo-boomerang-run/platformerLevels';
import type {
  PlatformerClearPayload,
  PlatformerHudSnapshot,
  PlatformerProgress,
} from './milo-boomerang-run/platformerTypes';
import { RangPlatformerHud } from './milo-boomerang-run/RangPlatformerHud';
import { loadWorldCastPrefs } from './trickshot-core/worldCastCatalog';

function createInitialPlatformerHud(): PlatformerHudSnapshot {
  const first = PLATFORMER_LEVELS[0];
  const prefs = loadWorldCastPrefs();
  return {
    phase: 'LEVEL_SELECT',
    worldId: prefs.worldId,
    castId: prefs.castId,
    levelId: first.id,
    levelName: first.name,
    chapterLabel: first.chapterLabel,
    hint: first.hint,
    hp: 3,
    maxHp: 3,
    keysCollected: 0,
    keysTotal: first.collectibles.filter((c) => c.kind === 'key').length,
    coinsCollected: 0,
    coinsTotal: first.collectibles.filter((c) => c.kind === 'coin').length,
    enemiesRemaining: first.enemies.length,
    enemiesTotal: first.enemies.length,
    score: 0,
    elapsedSec: 0,
    parTimeSec: first.parTimeSec,
    catchStreak: 0,
    bestCatchStreak: 0,
    boomerangState: 'READY',
    throwMode: 'arc',
    hoverRatio: 0,
    zipReady: true,
    earnedStars: 0,
    gotGoldTime: false,
    hasNextLevel: PLATFORMER_LEVELS.length > 1,
    totalLevels: PLATFORMER_LEVELS.length,
    bannerText: null,
  };
}

function MiloBoomerangRunApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RangPlatformerEngine | null>(null);
  const feedBridgeRef = useRef<FeedEmbedBridgeHandle | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const lastStartedLevelRef = useRef<number>(1);

  const [hud, setHud] = useState<PlatformerHudSnapshot>(() => createInitialPlatformerHud());
  const [feedEngaged, setFeedEngaged] = useState<boolean>(() => !isFeedEmbedMode());
  const phaseRef = useRef<PlatformerHudSnapshot['phase']>(hud.phase);
  phaseRef.current = hud.phase;
  const [progress, setProgress] = useState<PlatformerProgress>(() => loadPlatformerProgress());
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleClear = useCallback((payload: PlatformerClearPayload) => {
    setProgress(
      recordPlatformerClear(
        payload.levelId,
        payload.stars,
        payload.elapsedSec,
        payload.gotGoldTime
      )
    );
    const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
    const rawScore = payload.stars * 400 + (payload.gotGoldTime ? 500 : 0);
    feedBridgeRef.current?.postStageClear(payload.levelId, payload.stars, rawScore);
    void reportGameScore({
      gameId: 'milo-boomerang-run',
      rawScore,
      won: true,
      mode: 'arcade',
      durationSeconds: dur,
      showToastFallback: true,
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RangPlatformerEngine(canvas, (snap) => setHud(snap), handleClear);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
    if (!Number.isNaN(param) && param >= 1 && param <= PLATFORMER_LEVELS.length) {
      lastStartedLevelRef.current = param;
      engine.startLevel(param);
    } else if (isFeedAttractMode()) {
      engine.setAttractMode(true);
    }

    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleClear]);

  const handleStartLevel = useCallback((id: number) => {
    soundEngine.unlock();
    const prevId = lastStartedLevelRef.current;
    const isAdvance = id > prevId;
    const launch = () => {
      lastStartedLevelRef.current = id;
      runStartRef.current = Date.now();
      void startTrackedGameRun('milo-boomerang-run', 'arcade');
      engineRef.current?.startLevel(id);
    };
    if (isAdvance) {
      void maybeShowBetweenRunInterstitial('milo-boomerang-run', prevId).then(launch);
    } else {
      launch();
    }
  }, []);

  useEffect(() => {
    if (isFeedEmbedMode()) {
      soundEngine.setMuted(true, true);
      setAudio({ ...soundEngine.settings });
    }
    const bridge = mountFeedEmbedBridge({
      gameId: 'milo-boomerang-run',
      targetElement: canvasRef.current,
      capabilities: ['engage', 'mute', 'pause', 'insets', 'stage_clear'],
      onEngagedChange: (engaged) => {
        setFeedEngaged(engaged);
        if (engaged) {
          engineRef.current?.setAttractMode(false);
          if (phaseRef.current === 'LEVEL_SELECT' || isFeedAttractMode()) {
            handleStartLevel(1);
          }
        } else if (isFeedAttractMode()) {
          engineRef.current?.setAttractMode(true);
        }
      },
      onMuteChange: (muted) => {
        soundEngine.setMuted(muted, true);
        if (!muted) {
          soundEngine.unlock();
          void soundEngine.startMusic();
        }
        setAudio({ ...soundEngine.settings });
      },
      onPauseChange: (paused) => {
        if (
          (paused && phaseRef.current === 'PLAYING') ||
          (!paused && phaseRef.current === 'PAUSED')
        ) {
          engineRef.current?.togglePause();
        }
      },
    });
    feedBridgeRef.current = bridge;
    return () => {
      bridge?.destroy();
      feedBridgeRef.current = null;
    };
  }, [handleStartLevel]);

  const handleBackToHub = useCallback(() => {
    if (isFeedEmbedMode() && feedBridgeRef.current) {
      feedBridgeRef.current.requestExitToFeed();
      return;
    }
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none cursor-crosshair"
        aria-label="Milo's Boomerang Run 2.5D action platformer"
      />

      {(!isFeedEmbedMode() || feedEngaged) && (
        <RangPlatformerHud
          hud={hud}
          progress={progress}
          audio={audio}
          onPreviewLevel={(id) => engineRef.current?.previewLevel(id)}
          onStartLevel={handleStartLevel}
          onSelectWorld={(worldId, pairDefaultCast) =>
            engineRef.current?.setWorld(worldId, pairDefaultCast)
          }
          onSelectCast={(castId) => engineRef.current?.setCast(castId)}
          onTouchInput={(action, active) => engineRef.current?.setTouchInput(action, active)}
          onSetThrowMode={(mode) => engineRef.current?.setThrowMode(mode)}
          onThrowOrRecall={() => engineRef.current?.triggerThrowOrRecall()}
          onHoverLock={() => engineRef.current?.triggerHoverLock()}
          onZipRecall={() => engineRef.current?.triggerZipRecall()}
          onPauseToggle={() => engineRef.current?.togglePause()}
          onReturnSelect={() => engineRef.current?.returnLevelSelect()}
          onOpenAudio={() => {
            soundEngine.unlock();
            setAudioOpen(true);
          }}
          onToggleMute={() => {
            soundEngine.unlock();
            soundEngine.toggleMute();
            setAudio({ ...soundEngine.settings });
          }}
          onBackToHub={handleBackToHub}
        />
      )}

      {audioOpen && (
        <AudioPanel
          onClose={() => setAudioOpen(false)}
          onSettingsChange={(next) => setAudio(next)}
        />
      )}
    </main>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <MiloBoomerangRunApp />
    </StrictMode>
  );
}
