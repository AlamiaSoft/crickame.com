import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { AudioPanel } from './arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from './arcade-pack/soundEngine';
import { OrbitBlasterHud } from './orbit-blaster/OrbitBlasterHud';
import {
  loadOrbitProgress,
  ORBIT_STAGES,
  OrbitBlasterEngine,
} from './orbit-blaster/orbitEngine';
import type { OrbitHudSnapshot, OrbitProgress } from './orbit-blaster/orbitTypes';

const INITIAL_ORBIT_HUD: OrbitHudSnapshot = {
  phase: 'TITLE_MENU',
  stage: 1,
  isBossStage: false,
  bossName: null,
  coreHp: 8,
  coreMaxHp: 8,
  score: 0,
  bestScore: 0,
  nearMissCount: 0,
  streak: 0,
  reverseWarning: false,
  bannerText: null,
};

function OrbitBlasterApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OrbitBlasterEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const prevPhaseRef = useRef<OrbitHudSnapshot['phase']>('TITLE_MENU');
  const lastStageRef = useRef<number>(1);

  const [hud, setHud] = useState<OrbitHudSnapshot>(INITIAL_ORBIT_HUD);
  const [progress, setProgress] = useState<OrbitProgress>(() => loadOrbitProgress());
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleHudUpdate = useCallback((snap: OrbitHudSnapshot) => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = snap.phase;
    setHud(snap);

    if (prev === 'PLAYING' && (snap.phase === 'STAGE_CLEAR' || snap.phase === 'GAME_OVER')) {
      const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
      void reportGameScore({
        gameId: 'orbit-blaster',
        rawScore: snap.score,
        won: snap.phase === 'STAGE_CLEAR',
        mode: 'arcade',
        durationSeconds: dur,
        showToastFallback: true,
      });
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new OrbitBlasterEngine(
      canvas,
      handleHudUpdate,
      (prog) => setProgress(prog)
    );
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
    if (!Number.isNaN(param) && param >= 1 && param <= ORBIT_STAGES.length) {
      lastStageRef.current = param;
      engine.startStage(param);
    }

    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleHudUpdate]);

  const handleStartStage = useCallback((stage: number) => {
    soundEngine.unlock();
    const isAdvance = stage > lastStageRef.current;
    const prevStage = lastStageRef.current;
    const launch = () => {
      lastStageRef.current = stage;
      runStartRef.current = Date.now();
      void startTrackedGameRun('orbit-blaster', 'arcade');
      engineRef.current?.startStage(stage);
    };
    if (isAdvance) {
      void maybeShowBetweenRunInterstitial('orbit-blaster', prevStage).then(launch);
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
        aria-label="Orbit Blaster spinning core arena"
      />

      <OrbitBlasterHud
        hud={hud}
        progress={progress}
        audio={audio}
        onStartStage={handleStartStage}
        onPauseToggle={() => engineRef.current?.togglePause()}
        onReturnMenu={() => engineRef.current?.returnToMenu()}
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
      <OrbitBlasterApp />
    </StrictMode>
  );
}
