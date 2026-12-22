import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { soundEngine } from './arcade-pack/soundEngine';
import { MagnetSlingshotHud } from './magnet-slingshot/MagnetSlingshotHud';
import { MagnetSlingshotEngine } from './magnet-slingshot/magnetEngine';
import {
  buildSeededDailyLeaderboard,
  getTodayDateKey,
  loadMagnetProgress,
  MAGNET_LEVELS,
} from './magnet-slingshot/magnetLevels';
import type { MagnetHudSnapshot } from './magnet-slingshot/magnetTypes';

function createInitialMagnetHud(): MagnetHudSnapshot {
  const progress = loadMagnetProgress();
  const today = getTodayDateKey();
  return {
    phase: 'LEVEL_SELECT',
    levelId: MAGNET_LEVELS[0].id,
    levelIndex: MAGNET_LEVELS[0].index,
    levelName: MAGNET_LEVELS[0].name,
    levelSubtitle: MAGNET_LEVELS[0].subtitle,
    isDaily: false,
    dailyDate: today,
    hint: MAGNET_LEVELS[0].hint,
    polarity: MAGNET_LEVELS[0].defaultPolarity,
    movesUsed: 0,
    parMoves: MAGNET_LEVELS[0].parMoves,
    maxMoves: MAGNET_LEVELS[0].maxMoves,
    targetsRemaining: MAGNET_LEVELS[0].targets.length,
    targetsTotal: MAGNET_LEVELS[0].targets.length,
    shotInFlight: false,
    lastChainCount: 0,
    wasMegaClear: false,
    score: 0,
    starsEarned: 0,
    progress,
    leaderboard: buildSeededDailyLeaderboard(today, progress.dailyEntries[today] ?? []),
  };
}

function MagnetSlingshotApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MagnetSlingshotEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const prevPhaseRef = useRef<MagnetHudSnapshot['phase']>('LEVEL_SELECT');

  const [hud, setHud] = useState<MagnetHudSnapshot>(() => createInitialMagnetHud());

  const handleHudUpdate = useCallback((snap: MagnetHudSnapshot) => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = snap.phase;
    setHud(snap);

    if (prev === 'PLAYING' && snap.phase === 'STAGE_CLEAR') {
      const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
      void reportGameScore({
        gameId: 'magnet-slingshot',
        rawScore: snap.score,
        won: true,
        mode: snap.isDaily ? 'daily' : 'arcade',
        durationSeconds: dur,
        showToastFallback: true,
      });
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new MagnetSlingshotEngine(canvas, handleHudUpdate);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    if (qs.get('mode') === 'daily') {
      engine.startDailyChallenge();
    } else {
      const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
      if (!Number.isNaN(param) && param >= 1 && param <= MAGNET_LEVELS.length) {
        engine.startLevel(param);
      }
    }

    return () => {
      unbindLife();
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleHudUpdate]);

  const handleStartLevel = useCallback((index: number) => {
    soundEngine.unlock();
    runStartRef.current = Date.now();
    void startTrackedGameRun('magnet-slingshot', 'arcade');
    engineRef.current?.startLevel(index);
  }, []);

  const handleStartDaily = useCallback(() => {
    soundEngine.unlock();
    runStartRef.current = Date.now();
    void startTrackedGameRun('magnet-slingshot', 'daily');
    engineRef.current?.startDailyChallenge();
  }, []);

  const handleNextStage = useCallback(() => {
    const currentIdx = hud.levelIndex;
    void maybeShowBetweenRunInterstitial('magnet-slingshot', currentIdx).then(() => {
      runStartRef.current = Date.now();
      void startTrackedGameRun('magnet-slingshot', 'arcade');
      engineRef.current?.nextStage();
    });
  }, [hud.levelIndex]);

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none cursor-crosshair"
        aria-label="Magnet Slingshot magnetic curve puzzle arena"
      />

      <MagnetSlingshotHud
        hud={hud}
        onBackToHub={handleBackToHub}
        onStartLevel={handleStartLevel}
        onStartDaily={handleStartDaily}
        onOpenLevelSelect={() => engineRef.current?.openLevelSelect()}
        onTogglePolarity={() => engineRef.current?.togglePolarity()}
        onRestart={() => {
          runStartRef.current = Date.now();
          engineRef.current?.restartStage();
        }}
        onNextStage={handleNextStage}
        onTogglePause={() => engineRef.current?.togglePause()}
        onSkipSettle={() => engineRef.current?.skipSettle()}
      />
    </main>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <MagnetSlingshotApp />
    </StrictMode>
  );
}
