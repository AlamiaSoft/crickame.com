import { useEffect, useRef, useState } from 'react';
import { HudBar } from './HudBar';
import { Overlays } from './Overlays';
import { getDailyUtcSeed } from '../game/rng';
import { AquaArcadeEngine } from '../game/waterEngine';
import { WaterCartridge, WaterHudSnapshot } from '../game/waterTypes';

interface AquaArcadeGameProps {
  onBackToHub: () => void;
  initialCartridge?: WaterCartridge;
}

const INITIAL_HUD: WaterHudSnapshot = {
  phase: 'START',
  failReason: 'NONE',
  cartridge: 'REMIX',
  cameraMode: 'FIXED',
  theme: 'CRYSTAL_ARCADE',
  level: 1,
  boardTitle: 'Pinball Cascade',
  boardKindLabel: 'Aqua Pinball',
  goalLabel: 'Fill Pockets',
  goalProgress: 0,
  goalTarget: 3,
  score: 0,
  bestScore: 0,
  highestLevel: 1,
  comboCount: 0,
  levelTimeSec: 0,
  timeRemainingSec: 70,
  timeLimitSec: 70,
  parTimeSec: 45,
  lives: 3,
  maxLives: 3,
  levelStars: 3,
  bonusesCollected: 0,
  bonusesTotal: 3,
  leftJetActive: false,
  rightJetActive: false,
  sloshCooldown: 0,
  gateStatus: 'NONE',
  musicOn: true,
  sfxOn: true,
  trackId: 'aqua-lounge',
  trackName: 'Aqua Lounge',
  dailyDate: getDailyUtcSeed(),
  dailyStreak: 1,
  shareText: '',
};

export function AquaArcadeGame({ onBackToHub, initialCartridge }: AquaArcadeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AquaArcadeEngine | null>(null);
  const [hud, setHud] = useState<WaterHudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new AquaArcadeEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    if (initialCartridge) {
      engine.setCartridge(initialCartridge);
    }
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [initialCartridge]);

  useEffect(() => {
    engineRef.current?.setSettingsOpen(settingsOpen);
  }, [settingsOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Escape') {
        if (settingsOpen) {
          e.preventDefault();
          setSettingsOpen(false);
        }
        return;
      }

      if (e.code === 'Enter' || (e.code === 'Space' && hud.phase !== 'PLAYING')) {
        if (settingsOpen) {
          e.preventDefault();
          setSettingsOpen(false);
        } else if (hud.phase === 'START') {
          e.preventDefault();
          engine.startGame();
        } else if (hud.phase === 'LEVEL_CLEAR') {
          e.preventDefault();
          engine.nextLevel();
        } else if (hud.phase === 'GAME_OVER') {
          e.preventDefault();
          engine.restartLevel();
        }
        return;
      }

      if (!settingsOpen && hud.phase === 'PLAYING') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
          e.preventDefault();
          engine.setLeftJet(true);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Slash') {
          e.preventDefault();
          engine.setRightJet(true);
        } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          if (!e.repeat) engine.triggerSlosh(0);
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          engine.restartLevel();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyZ') {
        engine.setLeftJet(false);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Slash') {
        engine.setRightJet(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.phase, settingsOpen]);

  return (
    <main className="studio-backdrop fixed inset-0 h-dvh w-screen overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-1 block h-full w-full cursor-pointer touch-none"
        aria-label="AQUA ARCADE handheld water pinball and platformer game"
      />

      <HudBar
        hud={hud}
        onBackToHub={onBackToHub}
        onCycleCartridge={() => engineRef.current?.cycleCartridge()}
        onCycleTheme={() => engineRef.current?.cycleTheme()}
        onToggleMusic={() => engineRef.current?.toggleMusic()}
        onToggleSfx={() => engineRef.current?.toggleSfx()}
        onRestart={() => engineRef.current?.restartLevel()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <Overlays
        hud={hud}
        settingsOpen={settingsOpen}
        onStart={() => engineRef.current?.startGame()}
        onRestart={() => engineRef.current?.restartLevel()}
        onNextLevel={() => engineRef.current?.nextLevel()}
        onCloseSettings={() => setSettingsOpen(false)}
        onSetCartridge={(cart) => engineRef.current?.setCartridge(cart)}
        onSetTheme={(theme) => engineRef.current?.setTheme(theme)}
        onSelectLevel={(lvl) => engineRef.current?.selectLevel(lvl)}
        onToggleMusic={() => engineRef.current?.toggleMusic()}
        onToggleSfx={() => engineRef.current?.toggleSfx()}
        onSetTrack={(trackId) => engineRef.current?.setTrack(trackId)}
      />
    </main>
  );
}
