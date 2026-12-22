import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { soundEngine } from './arcade-pack/soundEngine';
import { CrossfireHud } from './dual-thumb-crossfire/CrossfireHud';
import {
  CROSSFIRE_CHARTS,
  CrossfireEngine,
  loadCrossfireStats,
} from './dual-thumb-crossfire/crossfireEngine';
import type { CrossfireHudSnapshot } from './dual-thumb-crossfire/crossfireTypes';

function createInitialCrossfireHud(): CrossfireHudSnapshot {
  const stats = loadCrossfireStats();
  return {
    phase: 'TITLE_MENU',
    stageId: null,
    stageName: 'Endless Arcade',
    targetClears: 0,
    hasNextStage: false,
    score: 0,
    bestScore: stats.bestScore,
    hp: 5,
    maxHp: 5,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    bpm: 96,
    wave: 1,
    enemiesCleared: 0,
    deadCenters: 0,
    offCenterClashes: 0,
    missedClashes: 0,
    feverCharge: 0,
    feverActive: false,
    lastCallout: '',
    panicHeadline: '',
    stats,
  };
}

function DualThumbCrossfireApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CrossfireEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const prevPhaseRef = useRef<CrossfireHudSnapshot['phase']>('TITLE_MENU');

  const [hud, setHud] = useState<CrossfireHudSnapshot>(() => createInitialCrossfireHud());

  const handleHudUpdate = useCallback((snap: CrossfireHudSnapshot) => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = snap.phase;
    setHud(snap);

    if (prev === 'PLAYING' && (snap.phase === 'STAGE_CLEAR' || snap.phase === 'GAME_OVER')) {
      const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
      void reportGameScore({
        gameId: 'dual-thumb-crossfire',
        rawScore: snap.score,
        won: snap.phase === 'STAGE_CLEAR',
        mode: snap.stageId === null ? 'arcade' : 'arcade',
        durationSeconds: dur,
        showToastFallback: true,
      });
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new CrossfireEngine(canvas, handleHudUpdate);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('track') ?? '', 10);
    if (!Number.isNaN(param) && param >= 1 && param <= CROSSFIRE_CHARTS.length) {
      engine.startStage(param);
    }

    return () => {
      unbindLife();
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleHudUpdate]);

  const handleStartRun = useCallback(() => {
    soundEngine.unlock();
    runStartRef.current = Date.now();
    void startTrackedGameRun('dual-thumb-crossfire', 'arcade');
    engineRef.current?.startRun();
  }, []);

  const handleStartStage = useCallback(
    (id: number) => {
      soundEngine.unlock();
      const prevId = hud.stageId ?? 0;
      const launch = () => {
        runStartRef.current = Date.now();
        void startTrackedGameRun('dual-thumb-crossfire', 'arcade');
        engineRef.current?.startStage(id);
      };
      if (prevId > 0 && id > prevId) {
        void maybeShowBetweenRunInterstitial('dual-thumb-crossfire', prevId).then(launch);
      } else {
        launch();
      }
    },
    [hud.stageId]
  );

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none cursor-crosshair"
        aria-label="Dual-Thumb Crossfire twin-turret rhythm arena"
      />

      <CrossfireHud
        hud={hud}
        onBackToHub={handleBackToHub}
        onStartRun={handleStartRun}
        onStartStage={handleStartStage}
        onTogglePause={() => engineRef.current?.togglePause()}
        onReturnMenu={() => engineRef.current?.returnToMenu()}
        onFireLeft={() => engineRef.current?.fireSide('left')}
        onFireRight={() => engineRef.current?.fireSide('right')}
      />
    </main>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <DualThumbCrossfireApp />
    </StrictMode>
  );
}
