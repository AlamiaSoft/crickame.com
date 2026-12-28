import { useCallback, useEffect, useRef, useState } from 'react';
import { maybeShowBetweenRunInterstitial } from '../../services/ad-network';
import {
  isFeedAttractMode,
  isFeedEmbedMode,
  mountFeedEmbedBridge,
  type FeedEmbedBridgeHandle,
} from '../../services/feed-embed';
import { resolveSmartBackHref } from '../../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../../services/score-reporter';
import { AudioPanel } from '../arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from '../arcade-pack/soundEngine';
import { TrickshotPackEngine } from './trickshotEngine';
import {
  loadTrickshotProgress,
  recordTrickshotClear,
  TRICKSHOT_LEVELS_BY_GAME,
} from './trickshotLevels';
import { TrickshotPackHud } from './TrickshotPackHud';
import type {
  TrickshotClearPayload,
  TrickshotGameId,
  TrickshotHudSnapshot,
  TrickshotProgress,
} from './trickshotTypes';
import { loadWorldCastPrefs } from './worldCastCatalog';

function createInitialTrickshotHud(gameId: TrickshotGameId): TrickshotHudSnapshot {
  const levels = TRICKSHOT_LEVELS_BY_GAME[gameId];
  const first = levels[0];
  const prefs = loadWorldCastPrefs();
  return {
    gameId,
    worldId: prefs.worldId,
    castId: prefs.castId,
    phase: 'LEVEL_SELECT',
    levelId: first.id,
    levelName: first.name,
    chapterLabel: first.chapterLabel,
    hint: first.hint,
    shotsLeft: first.maxShots,
    maxShots: first.maxShots,
    targetsRemaining: first.targets.length,
    targetsTotal: first.targets.length,
    lastShotBounces: 0,
    lastShotKills: 0,
    redirectActive: false,
    redirectTimeRatio: 0,
    redirectsLeft: first.maxRedirects ?? 0,
    whistleChainCount: 0,
    whistleCanTrigger: false,
    activeBeamsCount: 0,
    portalJumpsMade: 0,
    boomerangCurveDir: first.defaultCurveDir ?? 1,
    boomerangArcStyle: 'normal',
    boomerangReturning: false,
    catchesMade: 0,
    escalationLevel: 1,
    bumpersHit: 0,
    sonarPingsLeft: first.sonarPings ?? 3,
    sonarMaxPings: first.sonarPings ?? 3,
    portalMode: 'shoot',
    customPortalsActive: false,
    bladeSplitAvailable: false,
    bladeSplitsUsed: 0,
    woodWallsShredded: 0,
    earnedStars: 0,
    isOneShotClear: false,
    canReplay: false,
    isRecordingClip: false,
    slowMoActive: false,
    hasNextLevel: levels.length > 1,
    totalLevels: levels.length,
    bannerText: null,
  };
}

export interface TrickshotGameAppProps {
  gameId: TrickshotGameId;
  catalogId: string;
  ariaLabel: string;
}

export function TrickshotGameApp({ gameId, catalogId, ariaLabel }: TrickshotGameAppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TrickshotPackEngine | null>(null);
  const feedBridgeRef = useRef<FeedEmbedBridgeHandle | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const lastStartedLevelRef = useRef<number>(1);

  const [hud, setHud] = useState<TrickshotHudSnapshot>(() => createInitialTrickshotHud(gameId));
  const [feedEngaged, setFeedEngaged] = useState<boolean>(() => !isFeedEmbedMode());
  const phaseRef = useRef<TrickshotHudSnapshot['phase']>(hud.phase);
  phaseRef.current = hud.phase;
  const [progress, setProgress] = useState<TrickshotProgress>(() => loadTrickshotProgress(gameId));
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleClear = useCallback(
    (payload: TrickshotClearPayload) => {
      setProgress(
        recordTrickshotClear(payload.gameId, payload.levelId, payload.stars, payload.isOneShot)
      );
      const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
      const rawScore = payload.stars * 500 + (payload.isOneShot ? 750 : 0);
      feedBridgeRef.current?.postStageClear(payload.levelId, payload.stars, rawScore);
      void reportGameScore({
        gameId: catalogId,
        rawScore,
        won: true,
        mode: 'arcade',
        durationSeconds: dur,
        showToastFallback: true,
      });
    },
    [catalogId]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new TrickshotPackEngine(canvas, gameId, (snap) => setHud(snap), handleClear);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
    const maxLen = TRICKSHOT_LEVELS_BY_GAME[gameId].length;
    if (!Number.isNaN(param) && param >= 1 && param <= maxLen) {
      lastStartedLevelRef.current = param;
      engine.startLevel(param);
    } else if (isFeedAttractMode()) {
      engine.setAttractMode(true);
    }

    return () => {
      unbindLife();
      soundEngine.setSlowMoAudio(false);
      engine.destroy();
      engineRef.current = null;
    };
  }, [gameId, handleClear]);

  const handleStartLevel = useCallback(
    (id: number) => {
      soundEngine.unlock();
      const prevId = lastStartedLevelRef.current;
      const isAdvance = id > prevId;
      const launch = () => {
        lastStartedLevelRef.current = id;
        runStartRef.current = Date.now();
        void startTrackedGameRun(catalogId, 'arcade');
        engineRef.current?.startLevel(id);
      };
      if (isAdvance) {
        void maybeShowBetweenRunInterstitial(catalogId, prevId).then(launch);
      } else {
        launch();
      }
    },
    [catalogId]
  );

  useEffect(() => {
    if (isFeedEmbedMode()) {
      soundEngine.setMuted(true, true);
      setAudio({ ...soundEngine.settings });
    }
    const bridge = mountFeedEmbedBridge({
      gameId: catalogId,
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
  }, [catalogId, handleStartLevel]);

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
        aria-label={ariaLabel}
      />

      {(!isFeedEmbedMode() || feedEngaged) && (
        <TrickshotPackHud
          hud={hud}
          progress={progress}
          audio={audio}
          onPreviewLevel={(id) => engineRef.current?.previewLevel(id)}
          onStartLevel={handleStartLevel}
          onSelectWorld={(worldId, pairDefaultCast) =>
            engineRef.current?.setWorld(worldId, pairDefaultCast)
          }
          onSelectCast={(castId) => engineRef.current?.setCast(castId)}
          onToggleBoomerangCurve={() => engineRef.current?.toggleBoomerangCurve()}
          onSetBoomerangArcStyle={(style) => engineRef.current?.setBoomerangArcStyle(style)}
          onTriggerSonarPing={() => engineRef.current?.triggerSonarPing()}
          onSetPortalMode={(mode) => engineRef.current?.setPortalMode(mode)}
          onResetPortals={() => engineRef.current?.resetCustomPortals()}
          onTriggerBladeSplit={() => engineRef.current?.triggerBladeSplit()}
          onTriggerWhistleBend={() => engineRef.current?.triggerWhistleBend()}
          onReplayShot={() => engineRef.current?.replayWinningShot()}
          onRecordClip={(share) => engineRef.current?.recordWinningShotClip(share)}
          onExportCard={() => engineRef.current?.exportReplayCard() ?? ''}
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
