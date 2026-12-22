import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { AudioPanel } from './arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from './arcade-pack/soundEngine';
import { TowerTopplerHud } from './tower-toppler/TowerTopplerHud';
import {
  TowerTopplerEngine,
  type TopplerVictoryPayload,
} from './tower-toppler/topplerEngine';
import {
  loadTopplerProgress,
  recordTopplerClear,
  TOPPLER_LEVELS,
  updateTopplerAimMode,
  updateTopplerSkin,
} from './tower-toppler/topplerLevels';
import type {
  ProjectileSkinId,
  TopplerAimMode,
  TopplerHudSnapshot,
  TopplerProgress,
} from './tower-toppler/topplerTypes';

const INITIAL_TOPPLER_HUD: TopplerHudSnapshot = {
  phase: 'LEVEL_SELECT',
  levelId: TOPPLER_LEVELS[0].id,
  levelName: TOPPLER_LEVELS[0].name,
  levelSubtitle: TOPPLER_LEVELS[0].subtitle,
  hint: TOPPLER_LEVELS[0].hint,
  tableMotion: TOPPLER_LEVELS[0].tableMotion,
  tableMotionLabel: TOPPLER_LEVELS[0].tableMotionLabel,
  aimMode: 'tap',
  selectedSkin: 'iron',
  ammoLeft: TOPPLER_LEVELS[0].ammo,
  ammoMax: TOPPLER_LEVELS[0].ammo,
  blocksAboveLine: TOPPLER_LEVELS[0].blocks.length,
  blocksTotal: TOPPLER_LEVELS[0].blocks.length,
  weakPointsLeft: TOPPLER_LEVELS[0].blocks.filter((b) => b.isWeakPoint).length,
  score: 0,
  chainBonusCount: 0,
  earnedStars: 0,
  hasNextLevel: true,
  bannerText: null,
};

function TowerTopplerApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TowerTopplerEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const lastStartedLevelRef = useRef<number>(TOPPLER_LEVELS[0].id);

  const [hud, setHud] = useState<TopplerHudSnapshot>(INITIAL_TOPPLER_HUD);
  const [progress, setProgress] = useState<TopplerProgress>(() => loadTopplerProgress());
  const progressRef = useRef<TopplerProgress>(progress);
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const handleVictory = useCallback((payload: TopplerVictoryPayload) => {
    setProgress((prev) => recordTopplerClear(prev, payload.levelId, payload.stars));
    const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
    void reportGameScore({
      gameId: 'tower-toppler',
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
    const engine = new TowerTopplerEngine(
      mount,
      progressRef.current.selectedSkin,
      progressRef.current.aimMode,
      (snap) => setHud(snap),
      handleVictory
    );
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();

    const qs = new URLSearchParams(window.location.search);
    const param = Number.parseInt(qs.get('stage') ?? qs.get('level') ?? '', 10);
    if (!Number.isNaN(param) && param >= 1 && param <= TOPPLER_LEVELS.length) {
      lastStartedLevelRef.current = param;
      engine.startLevel(param);
    }

    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleVictory]);

  const handleStartLevel = useCallback((id: number) => {
    soundEngine.unlock();
    const isAdvance = id > lastStartedLevelRef.current;
    const prevId = lastStartedLevelRef.current;
    const launch = () => {
      lastStartedLevelRef.current = id;
      runStartRef.current = Date.now();
      void startTrackedGameRun('tower-toppler', 'arcade');
      engineRef.current?.startLevel(id);
    };
    if (isAdvance) {
      void maybeShowBetweenRunInterstitial('tower-toppler', prevId).then(launch);
    } else {
      launch();
    }
  }, []);

  const handleSelectSkin = useCallback((skin: ProjectileSkinId) => {
    setProgress((prev) => updateTopplerSkin(prev, skin));
    engineRef.current?.setSkin(skin);
  }, []);

  const handleSetAimMode = useCallback((mode: TopplerAimMode) => {
    setProgress((prev) => updateTopplerAimMode(prev, mode));
    engineRef.current?.setAimMode(mode);
  }, []);

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label="Tower Toppler 3D rotating stack demolition arena"
      />

      <TowerTopplerHud
        hud={hud}
        progress={progress}
        audio={audio}
        onPreviewLevel={(id) => engineRef.current?.previewLevel(id)}
        onStartLevel={handleStartLevel}
        onSelectSkin={handleSelectSkin}
        onSetAimMode={handleSetAimMode}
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
      <TowerTopplerApp />
    </StrictMode>
  );
}
