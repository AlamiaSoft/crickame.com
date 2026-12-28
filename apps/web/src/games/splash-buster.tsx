import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  maybeShowBetweenRunInterstitial,
  requestRewardedAd,
} from '../services/ad-network';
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
import { BIOME_META, SPLASH_LEVELS, TOTAL_SPLASH_STAGES } from './splash-buster/levelDefs';
import {
  loadSplashProgress,
  recordSplashLevelClear,
  updateSplashAimMode,
} from './splash-buster/progressStore';
import { SplashBusterHud } from './splash-buster/SplashBusterHud';
import { SplashBusterEngine, type SplashVictoryPayload } from './splash-buster/splashEngine';
import type { SplashAimMode, SplashHudSnapshot, SplashProgress } from './splash-buster/types';

const INITIAL_SPLASH_HUD: SplashHudSnapshot = {
  phase: 'LEVEL_SELECT',
  levelId: SPLASH_LEVELS[0].id,
  totalStages: TOTAL_SPLASH_STAGES,
  levelName: SPLASH_LEVELS[0].name,
  levelSubtitle: SPLASH_LEVELS[0].subtitle,
  levelHint: SPLASH_LEVELS[0].hint,
  theme: SPLASH_LEVELS[0].theme,
  biomeName: SPLASH_LEVELS[0].biomeName ?? BIOME_META[SPLASH_LEVELS[0].theme].name,
  tableStyle: SPLASH_LEVELS[0].tableStyle,
  tableName: SPLASH_LEVELS[0].tableName,
  dynamicKind: SPLASH_LEVELS[0].dynamicKind ?? 'static',
  obstacleKind: SPLASH_LEVELS[0].obstacleKind ?? 'none',
  obstacleName: null,
  windForceX: SPLASH_LEVELS[0].windForceX ?? 0,
  materialTags: ['balsa', 'glass', 'fruit'],
  aimMode: 'tap',
  score: 0,
  targetsTotal: SPLASH_LEVELS[0].blocks.length,
  targetsRemaining: SPLASH_LEVELS[0].blocks.length,
  ammoRemaining: SPLASH_LEVELS[0].ammo,
  ammoMax: SPLASH_LEVELS[0].ammo,
  ironAmmoRemaining: SPLASH_LEVELS[0].ironAmmo,
  bombAmmoRemaining: SPLASH_LEVELS[0].bombAmmo,
  selectedAmmo: 'cricket',
  yawDeg: 0,
  pitchDeg: 15,
  powerPct: 80,
  cameraPreset: 'aim',
  isAiming: false,
  shotInFlight: false,
  chainCount: 0,
  earnedStars: 0,
  hasNextLevel: true,
  extraAmmoUsed: false,
  bannerText: null,
};

function SplashBusterApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SplashBusterEngine | null>(null);
  const feedBridgeRef = useRef<FeedEmbedBridgeHandle | null>(null);
  const runStartRef = useRef<number>(Date.now());

  const [hud, setHud] = useState<SplashHudSnapshot>(INITIAL_SPLASH_HUD);
  const [feedEngaged, setFeedEngaged] = useState<boolean>(() => !isFeedEmbedMode());
  const phaseRef = useRef<SplashHudSnapshot['phase']>(hud.phase);
  phaseRef.current = hud.phase;
  const [progress, setProgress] = useState<SplashProgress>(() => loadSplashProgress());
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleVictory = useCallback((payload: SplashVictoryPayload) => {
    setProgress((prev) => recordSplashLevelClear(prev, payload.levelId, payload.stars, payload.score));
    const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
    feedBridgeRef.current?.postStageClear(payload.levelId, payload.stars, payload.score);
    void reportGameScore({
      gameId: 'splash-buster',
      rawScore: payload.score,
      won: true,
      mode: 'arcade',
      durationSeconds: dur,
      showToastFallback: true,
    });
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const engine = new SplashBusterEngine(
      mount,
      progress.aimMode,
      (snap) => setHud(snap),
      handleVictory
    );
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();
    // Optional ?stage=N deep link for direct jumping/QA
    const stageParam = Number.parseInt(
      new URLSearchParams(window.location.search).get('stage') ?? '',
      10
    );
    if (!Number.isNaN(stageParam) && stageParam >= 1 && stageParam <= TOTAL_SPLASH_STAGES) {
      engine.startLevel(stageParam);
    } else if (isFeedAttractMode()) {
      engine.setAttractMode(true);
    }
    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleVictory]);

  const handleStartLevel = useCallback((levelId: number) => {
    soundEngine.unlock();
    runStartRef.current = Date.now();
    void startTrackedGameRun('splash-buster', 'arcade');
    engineRef.current?.startLevel(levelId);
  }, []);

  const handleSetAimMode = useCallback((mode: SplashAimMode) => {
    setProgress((prev) => updateSplashAimMode(prev, mode));
    engineRef.current?.setAimMode(mode);
  }, []);

  useEffect(() => {
    if (isFeedEmbedMode()) {
      soundEngine.setMuted(true, true);
      setAudio({ ...soundEngine.settings });
    }
    const bridge = mountFeedEmbedBridge({
      gameId: 'splash-buster',
      targetElement: mountRef.current,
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
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Splash Buster 3D physics cannon puzzle arena"
      />

      {(!isFeedEmbedMode() || feedEngaged) && (
        <SplashBusterHud
          hud={hud}
          progress={progress}
          audio={audio}
          onStartLevel={handleStartLevel}
          onNextLevel={() => {
            void maybeShowBetweenRunInterstitial('splash-buster', hud.levelId).then(() => {
              handleStartLevel(Math.min(TOTAL_SPLASH_STAGES, hud.levelId + 1));
            });
          }}
          onRestartLevel={() => engineRef.current?.restartLevel()}
          onPauseToggle={() => engineRef.current?.togglePause()}
          onReturnLevelSelect={() => engineRef.current?.returnToLevelSelect()}
          onFire={() => engineRef.current?.fireCannon()}
          onSelectAmmo={(kind) => engineRef.current?.setSelectedAmmo(kind)}
          onSetAimMode={handleSetAimMode}
          onCycleCamera={() => engineRef.current?.cycleCameraPreset()}
          onWatchExtraAmmo={() => {
            void requestRewardedAd(
              'rewarded_revive',
              'Splash Buster Bonus Ammo',
              '+2 Cannonballs & 1 Splash Bomb',
              3
            ).then((res) => {
              if (res.completed) engineRef.current?.grantExtraAmmo(2);
            });
          }}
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
      <SplashBusterApp />
    </StrictMode>
  );
}
