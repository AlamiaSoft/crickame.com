import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { AudioPanel } from './arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from './arcade-pack/soundEngine';
import { RicochetHud } from './ricochet-sniper/RicochetHud';
import {
  RicochetSniperEngine,
  type RicochetClearPayload,
} from './ricochet-sniper/ricochetEngine';
import {
  loadRicochetProgress,
  recordRicochetClear,
  RICOCHET_LEVELS,
} from './ricochet-sniper/ricochetLevels';
import type {
  RicochetHudSnapshot,
  RicochetProgress,
} from './ricochet-sniper/ricochetTypes';

const INITIAL_RICOCHET_HUD: RicochetHudSnapshot = {
  phase: 'LEVEL_SELECT',
  levelId: RICOCHET_LEVELS[0].id,
  levelName: RICOCHET_LEVELS[0].name,
  biome: RICOCHET_LEVELS[0].biome,
  biomeLabel: RICOCHET_LEVELS[0].biomeLabel,
  hint: RICOCHET_LEVELS[0].hint,
  shotsLeft: RICOCHET_LEVELS[0].maxShots,
  maxShots: RICOCHET_LEVELS[0].maxShots,
  targetsRemaining: RICOCHET_LEVELS[0].targets.length,
  targetsTotal: RICOCHET_LEVELS[0].targets.length,
  lastShotBounces: 0,
  lastShotKills: 0,
  earnedStars: 0,
  isOneShotClear: false,
  canReplay: false,
  slowMoActive: false,
  isRecordingClip: false,
  totalLevels: RICOCHET_LEVELS.length,
  hasNextLevel: true,
  bannerText: null,
};

function RicochetSniperApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RicochetSniperEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const lastStartedLevelRef = useRef<number>(RICOCHET_LEVELS[0].id);

  const [hud, setHud] = useState<RicochetHudSnapshot>(INITIAL_RICOCHET_HUD);
  const [progress, setProgress] = useState<RicochetProgress>(() => loadRicochetProgress());
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleClear = useCallback((payload: RicochetClearPayload) => {
    setProgress(recordRicochetClear(payload.levelId, payload.stars, payload.isOneShot));
    const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
    const rawScore = payload.stars * 500 + (payload.isOneShot ? 750 : 0);
    void reportGameScore({
      gameId: 'ricochet-sniper',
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
    const engine = new RicochetSniperEngine(canvas, (snap) => setHud(snap), handleClear);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
    if (!Number.isNaN(param) && param >= 1 && param <= RICOCHET_LEVELS.length) {
      lastStartedLevelRef.current = param;
      engine.startLevel(param);
    }

    return () => {
      unbindLife();
      soundEngine.setSlowMoAudio(false);
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleClear]);

  const handleStartLevel = useCallback((id: number) => {
    soundEngine.unlock();
    const isAdvance = id > lastStartedLevelRef.current;
    const prevId = lastStartedLevelRef.current;
    const launch = () => {
      lastStartedLevelRef.current = id;
      runStartRef.current = Date.now();
      void startTrackedGameRun('ricochet-sniper', 'arcade');
      engineRef.current?.startLevel(id);
    };
    if (isAdvance) {
      void maybeShowBetweenRunInterstitial('ricochet-sniper', prevId).then(launch);
    } else {
      launch();
    }
  }, []);

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none cursor-crosshair"
        aria-label="Ricochet Sniper laser trick-shot arena"
      />

      <RicochetHud
        hud={hud}
        progress={progress}
        audio={audio}
        onPreviewLevel={(id) => engineRef.current?.previewLevel(id)}
        onStartLevel={handleStartLevel}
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
      <RicochetSniperApp />
    </StrictMode>
  );
}
