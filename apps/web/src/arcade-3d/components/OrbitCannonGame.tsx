import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Infinity as InfinityIcon,
  Layers,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { orbitAudio } from '../game/orbitCannon/OrbitCannonAudio';
import {
  CLEAN_SWEEP_PER_AMMO,
  OrbitCannonEngine,
} from '../game/orbitCannon/OrbitCannonEngine';
import {
  OrbitCannonRenderer3D,
  ProjectedCallout,
} from '../game/orbitCannon/OrbitCannonRenderer3D';
import {
  generateDailyTower,
  generateEndlessTower,
  getTodayDateKey,
  loadOrbitProfile,
  ORBIT_STAGES,
  saveOrbitProfile,
} from '../game/orbitCannon/stages';
import {
  OrbitCameraPreset,
  OrbitHudSnapshot,
  OrbitMode,
  OrbitSaveProfile,
} from '../game/orbitCannon/types';

interface OrbitCannonGameProps {
  onBackToHub: () => void;
}

const CAMERA_CYCLE: OrbitCameraPreset[] = ['hero', 'high', 'low'];
const CAMERA_LABELS: Record<OrbitCameraPreset, string> = {
  hero: 'Hero',
  high: 'High',
  low: 'Low',
};

export function OrbitCannonGame({ onBackToHub }: OrbitCannonGameProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OrbitCannonEngine | null>(null);
  const rendererRef = useRef<OrbitCannonRenderer3D | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const spaceChargingRef = useRef<boolean>(false);
  const pointerChargingRef = useRef<boolean>(false);
  const outcomeTimerRef = useRef<number | null>(null);

  const [profile, setProfile] = useState<OrbitSaveProfile>(() => loadOrbitProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [mode, setMode] = useState<OrbitMode>('campaign');
  const [stageIndex, setStageIndex] = useState<number>(() =>
    Math.min(loadOrbitProfile().unlockedStage, ORBIT_STAGES.length - 1)
  );
  const [endlessWave, setEndlessWave] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<OrbitCameraPreset>('hero');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [stageDrawerOpen, setStageDrawerOpen] = useState<boolean>(false);
  const [outcomeModalReady, setOutcomeModalReady] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [callouts, setCallouts] = useState<ProjectedCallout[]>([]);
  const [hudMenuOpen, setHudMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Sync canonical platform best score key for Platform3DWrapper leaderboard submission
  useEffect(() => {
    const scoreVal = Math.max(profile.bestScore, 0);
    if (scoreVal <= 0) return;
    try {
      const key = 'gamepad_orbit_cannon_best';
      const prev = Number(localStorage.getItem(key) || '0') || 0;
      if (scoreVal > prev) localStorage.setItem(key, String(Math.floor(scoreVal)));
    } catch {
      // ignore storage quota errors
    }
  }, [profile.bestScore]);

  useEffect(() => {
    if (!hudMenuOpen && !settingsOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setHudMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [hudMenuOpen, settingsOpen]);

  const [hud, setHud] = useState<OrbitHudSnapshot>(() => ({
    phase: 'playing',
    mode: 'campaign',
    stageIndex: 0,
    stageId: ORBIT_STAGES[0].id,
    stageName: ORBIT_STAGES[0].name,
    stageSubtitle: ORBIT_STAGES[0].subtitle,
    stageTip: ORBIT_STAGES[0].tip,
    endlessWave: 1,
    score: 0,
    bestScore: loadOrbitProfile().bestScore,
    stageScore: 0,
    ammo: ORBIT_STAGES[0].ammo,
    maxAmmo: ORBIT_STAGES[0].ammo,
    targetsRemaining: 20,
    targetsTotal: 20,
    stonesRemaining: 0,
    stonesPierced: 0,
    isCharging: false,
    chargeRatio: 0,
    laserReady: false,
    perfectCharge: false,
    activeCombo: 0,
    bestShotCombo: 0,
    cleanSweepBonus: 0,
    starsEarned: 0,
    settlingTimer: 0,
    rotationSpeed: ORBIT_STAGES[0].rotationSpeed,
    outcomeCinematic: null,
  }));

  const hudRef = useRef(hud);
  hudRef.current = hud;

  const clearOutcomeTimer = useCallback(() => {
    if (outcomeTimerRef.current !== null) {
      window.clearTimeout(outcomeTimerRef.current);
      outcomeTimerRef.current = null;
    }
  }, []);

  const scheduleOutcomeReveal = useCallback(
    (delayMs: number) => {
      clearOutcomeTimer();
      setOutcomeModalReady(false);
      outcomeTimerRef.current = window.setTimeout(() => {
        setOutcomeModalReady(true);
        outcomeTimerRef.current = null;
      }, delayMs);
    },
    [clearOutcomeTimer]
  );

  const loadSelectedStage = useCallback(
    (
      nextMode: OrbitMode,
      nextIdx: number,
      options?: { keepScore?: boolean; wave?: number }
    ) => {
      const eng = engineRef.current;
      if (!eng) return;
      clearOutcomeTimer();
      setOutcomeModalReady(false);
      setStageDrawerOpen(false);
      setMode(nextMode);

      if (nextMode === 'daily') {
        const daily = generateDailyTower();
        eng.loadStage(daily, 'daily', { keepScore: false, endlessWave: 1 });
      } else if (nextMode === 'endless') {
        const w = options?.wave ?? 1;
        setEndlessWave(w);
        const tower = generateEndlessTower(w);
        eng.loadStage(tower, 'endless', {
          keepScore: Boolean(options?.keepScore),
          endlessWave: w,
        });
      } else {
        const safeIdx = Math.max(0, Math.min(ORBIT_STAGES.length - 1, nextIdx));
        setStageIndex(safeIdx);
        eng.loadStage(ORBIT_STAGES[safeIdx], 'campaign', {
          keepScore: Boolean(options?.keepScore),
          endlessWave: 1,
        });
      }
    },
    [clearOutcomeTimer]
  );

  // Initialize Three.js WebGL stage & physics engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let renderer: OrbitCannonRenderer3D;
    try {
      renderer = new OrbitCannonRenderer3D(mount);
    } catch {
      setWebglError('WebGL 3D context could not be initialized on this browser.');
      return;
    }
    rendererRef.current = renderer;

    const initialProfile = profileRef.current;
    const engine = new OrbitCannonEngine(
      {
        onHudChange: (nextHud) => {
          setHud(nextHud);
        },
        onStageComplete: (res) => {
          setProfile((prev) => {
            const next: OrbitSaveProfile = {
              ...prev,
              bestScore: Math.max(prev.bestScore, res.totalScore),
              bestShotCombo: Math.max(prev.bestShotCombo, res.bestShotCombo),
              starsByStage: { ...prev.starsByStage },
            };
            if (res.mode === 'campaign') {
              const prevStars = next.starsByStage[res.stageId] ?? 0;
              next.starsByStage[res.stageId] = Math.max(prevStars, res.starsEarned);
              next.unlockedStage = Math.max(
                next.unlockedStage,
                Math.min(ORBIT_STAGES.length - 1, res.stageIndex + 1)
              );
            } else if (res.mode === 'endless') {
              next.bestEndlessWave = Math.max(next.bestEndlessWave, res.endlessWave);
            } else if (res.mode === 'daily') {
              const today = getTodayDateKey();
              if (next.dailyBestDate !== today || res.stageScore > next.dailyBestScore) {
                next.dailyBestDate = today;
                next.dailyBestScore = res.stageScore;
              }
            }
            saveOrbitProfile(next);
            engine.setBestScore(next.bestScore);
            return next;
          });
          scheduleOutcomeReveal(1650);
        },
        onStageFailed: (res) => {
          setProfile((prev) => {
            const next: OrbitSaveProfile = {
              ...prev,
              bestScore: Math.max(prev.bestScore, res.totalScore),
              bestShotCombo: Math.max(prev.bestShotCombo, res.bestShotCombo),
            };
            saveOrbitProfile(next);
            return next;
          });
          scheduleOutcomeReveal(1250);
        },
      },
      initialProfile.bestScore
    );
    engineRef.current = engine;

    const startIdx = Math.min(initialProfile.unlockedStage, ORBIT_STAGES.length - 1);
    setStageIndex(startIdx);
    engine.loadStage(ORBIT_STAGES[startIdx], 'campaign');

    // WebGL context loss guard
    const domEl = renderer.getDomElement();
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was interrupted. Reload or tap Retry to restore.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    domEl.addEventListener('webglcontextlost', handleContextLost);
    domEl.addEventListener('webglcontextrestored', handleContextRestored);

    const onResize = () => renderer.resize();
    window.addEventListener('resize', onResize);

    // Continuous render loop with Software-WebGL afterDraw pacing
    let active = true;
    let frameId = 0;
    let lastTs = performance.now();
    let calloutFrame = 0;
    const isSoftwareGl = renderer.isSoftwareWebGL();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getDomElement().getContext('webgl2') as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!active) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      // Apply smooth keyboard / phone-gamepad aim steering
      const keys = keysHeldRef.current;
      let ax = 0;
      let ay = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) ax -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) ax += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) ay += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) ay -= 1;
      if (ax !== 0 || ay !== 0) {
        engine.nudgeAim(ax * 6.4 * dt, ay * 5.8 * dt);
      }

      engine.step(dt);
      const snap = engine.getRenderSnapshot();
      renderer.render(snap, dt);

      // Update projected DOM callouts at ~30Hz for crisp readability
      calloutFrame++;
      if (calloutFrame % 2 === 0) {
        const projected = renderer.projectCallouts(snap.callouts);
        setCallouts((prev) =>
          prev.length === 0 && projected.length === 0 ? prev : projected
        );
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearOutcomeTimer();
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('webglcontextlost', handleContextLost);
      domEl.removeEventListener('webglcontextrestored', handleContextRestored);
      engine.dispose();
      renderer.dispose();
      engineRef.current = null;
      rendererRef.current = null;
    };
  }, [clearOutcomeTimer, scheduleOutcomeReveal]);

  // Sync camera preset & audio setting
  useEffect(() => {
    rendererRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    orbitAudio.setEnabled(soundOn);
  }, [soundOn]);

  const handleRestart = useCallback(() => {
    const h = hudRef.current;
    loadSelectedStage(h.mode, h.stageIndex, {
      keepScore: false,
      wave: h.mode === 'endless' ? 1 : h.endlessWave,
    });
  }, [loadSelectedStage]);

  const handleNextTower = useCallback(() => {
    const h = hudRef.current;
    if (h.mode === 'endless') {
      loadSelectedStage('endless', 0, {
        keepScore: true,
        wave: h.endlessWave + 1,
      });
    } else if (h.mode === 'daily') {
      loadSelectedStage('campaign', Math.min(profileRef.current.unlockedStage, ORBIT_STAGES.length - 1));
    } else {
      const nextIdx = h.stageIndex + 1;
      if (nextIdx < ORBIT_STAGES.length) {
        loadSelectedStage('campaign', nextIdx, { keepScore: true });
      } else {
        loadSelectedStage('endless', 0, { keepScore: true, wave: 1 });
      }
    }
  }, [loadSelectedStage]);

  // Keyboard & Paired Phone Gamepad controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      keysHeldRef.current.add(e.code);

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && !spaceChargingRef.current) {
          const h = hudRef.current;
          if (h.phase === 'playing') {
            spaceChargingRef.current = true;
            engineRef.current?.beginCharge();
          }
        }
        return;
      }

      if (e.code === 'Escape') {
        if (spaceChargingRef.current || pointerChargingRef.current) {
          spaceChargingRef.current = false;
          pointerChargingRef.current = false;
          engineRef.current?.cancelCharge();
        } else if (stageDrawerOpen) {
          setStageDrawerOpen(false);
        }
        return;
      }

      if (e.code === 'KeyR' && !e.repeat) {
        handleRestart();
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        setCameraPreset((prev) => CAMERA_CYCLE[(CAMERA_CYCLE.indexOf(prev) + 1) % CAMERA_CYCLE.length]);
        return;
      }
      if (e.code === 'KeyH' && !e.repeat) {
        setDockOpen((prev) => !prev);
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        setSoundOn((prev) => !prev);
        return;
      }
      if (e.code === 'Enter' && !e.repeat) {
        const h = hudRef.current;
        if (h.phase === 'victory') {
          handleNextTower();
        } else if (h.phase === 'defeat') {
          handleRestart();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
      if (e.code === 'Space' && spaceChargingRef.current) {
        e.preventDefault();
        spaceChargingRef.current = false;
        engineRef.current?.releaseFire();
      }
    };

    const onBlur = () => {
      keysHeldRef.current.clear();
      spaceChargingRef.current = false;
      pointerChargingRef.current = false;
      engineRef.current?.cancelCharge();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleNextTower, handleRestart, stageDrawerOpen]);

  // Pointer interaction on the 3D playfield
  const updateAimFromClient = useCallback((clientX: number, clientY: number) => {
    const renderer = rendererRef.current;
    const engine = engineRef.current;
    if (!renderer || !engine) return;
    const pt = renderer.raycastAim(clientX, clientY);
    if (pt) {
      engine.setAimPoint(pt.x, pt.y, pt.z);
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button === 2) {
        pointerChargingRef.current = false;
        engineRef.current?.cancelCharge();
        return;
      }
      if (stageDrawerOpen) return;

      const h = hudRef.current;
      if ((h.phase === 'victory' || h.phase === 'defeat') && !outcomeModalReady) {
        clearOutcomeTimer();
        setOutcomeModalReady(true);
        return;
      }
      if (h.phase !== 'playing') return;

      e.currentTarget.setPointerCapture(e.pointerId);
      updateAimFromClient(e.clientX, e.clientY);
      pointerChargingRef.current = true;
      engineRef.current?.beginCharge();
    },
    [clearOutcomeTimer, outcomeModalReady, stageDrawerOpen, updateAimFromClient]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (stageDrawerOpen) return;
      updateAimFromClient(e.clientX, e.clientY);
    },
    [stageDrawerOpen, updateAimFromClient]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerChargingRef.current) return;
    pointerChargingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
    engineRef.current?.releaseFire();
  }, []);

  const handlePointerCancel = useCallback(() => {
    if (!pointerChargingRef.current) return;
    pointerChargingRef.current = false;
    engineRef.current?.cancelCharge();
  }, []);

  const isOutcomeActive = hud.phase === 'victory' || hud.phase === 'defeat';
  const chargePercent = Math.round(hud.chargeRatio * 100);

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#050914] text-slate-100 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="absolute inset-0 cursor-crosshair touch-none"
      />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910] p-6">
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#0d1220] p-6 text-center">
            <h2 className="font-display mb-2 text-xl font-bold text-white">3D View Unavailable</h2>
            <p className="mb-5 text-sm text-slate-300">{webglError}</p>
            <button
              type="button"
              onClick={onBackToHub}
              className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black tracking-wide text-[#070910] uppercase cursor-pointer"
            >
              Return to Arcade Hub
            </button>
          </div>
        </div>
      )}

      {/* Projected 3D Impact & Multiplier Callouts */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {callouts.map((c) => (
          <div
            key={c.id}
            style={{
              transform: `translate3d(${c.sx}px, ${c.sy}px, 0) translate(-50%, -50%) scale(${c.scale})`,
              opacity: c.opacity,
            }}
            className="absolute left-0 top-0 text-center will-change-transform"
          >
            <div
              className="font-display text-lg font-black tracking-tight whitespace-nowrap drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
              style={{ color: c.color }}
            >
              {c.text}
            </div>
            {c.subtext && (
              <div className="font-mono-num text-xs font-extrabold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                {c.subtext}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Standardized HUD v2 Floating Top Micro-Bar (Cosmic Sapphire) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2.5 pt-2.5 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setHudMenuOpen((open) => !open)}
            aria-expanded={hudMenuOpen}
            aria-label={hudMenuOpen ? 'Hide game controls' : 'Show game controls'}
            title={hudMenuOpen ? 'Hide controls' : 'Game info & controls'}
            className={`pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition active:scale-95 shrink-0 cursor-pointer ${
              hudMenuOpen
                ? 'border-[#7CEEFF] bg-[#08BCEB] text-[#070B1E] shadow-[0_0_18px_rgba(8,188,235,0.45)]'
                : 'border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] hover:bg-[#18224A]/95'
            }`}
          >
            {hudMenuOpen ? <X className="h-4 w-4" /> : <InfoGlyph className="h-4 w-4" />}
          </button>

          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#2BE4FF]/30 bg-[#101733]/88 px-3.5 py-1 shadow-lg backdrop-blur-md">
            <div className="flex items-center gap-1.5 leading-none">
              <Star className="h-3.5 w-3.5 fill-[#FFC21C] text-[#FFC21C] shrink-0" />
              <span className="font-mono-tabular text-sm font-extrabold text-[#F8FAFF]">
                {hud.score.toLocaleString()}
              </span>
            </div>
            <span className="h-3.5 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular text-xs font-bold text-[#7CEEFF] leading-none whitespace-nowrap">
              {hud.targetsRemaining}/{hud.targetsTotal} · {hud.ammo}⚡
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setHudMenuOpen(false);
              setSettingsOpen(true);
            }}
            aria-label="Open Settings"
            title="Settings"
            className="pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] shadow-lg backdrop-blur-md transition hover:bg-[#18224A]/95 active:scale-95 shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {hudMenuOpen && (
          <div
            role="toolbar"
            aria-label="Orbit Cannon controls"
            className="pointer-events-auto mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2BE4FF]/28 bg-[#101733]/95 px-2 py-1.5 shadow-2xl backdrop-blur-md max-w-[calc(100vw-24px)]"
          >
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                onBackToHub();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:border-[#FF4D5A]/60 hover:bg-[#FF4D5A]/20 hover:text-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span>Exit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                setStageDrawerOpen((v) => !v);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 px-2.5 text-[11px] font-semibold text-[#7CEEFF] hover:bg-[#08BCEB]/28 whitespace-nowrap cursor-pointer"
            >
              <Layers className="h-3 w-3" />
              <span>Towers</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setCameraPreset(
                  (prev) => CAMERA_CYCLE[(CAMERA_CYCLE.indexOf(prev) + 1) % CAMERA_CYCLE.length]
                )
              }
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              <Camera className="h-3 w-3 text-[#2BE4FF]" />
              <span>{CAMERA_LABELS[cameraPreset]}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                handleRestart();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 text-[#2BE4FF]" />
              <span>Reset</span>
            </button>
            <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
              {hud.mode === 'campaign'
                ? `T${hud.stageIndex + 1}/${ORBIT_STAGES.length}`
                : hud.mode === 'daily'
                  ? 'Daily'
                  : `W${hud.endlessWave}`}{' '}
              · {hud.stageName}
              {hud.activeCombo >= 2 ? ` · ${hud.activeCombo}×` : ''}
            </span>
          </div>
        )}
      </header>

      {/* Settling Tension Notice on Last Shot */}
      {hud.phase === 'settling' && (
        <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex justify-center">
          <div className="rounded-xl border border-amber-400/35 bg-[#0b101d]/92 px-4 py-1.5 text-xs font-bold text-amber-200">
            Final shot settling — waiting for tumbling blocks...
          </div>
        </div>
      )}

      {/* Piercing Laser Charge Gauge with Golden Overcharge Sweet Spot */}
      {hud.phase === 'playing' && hud.isCharging && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4">
          <div
            className={`w-72 rounded-xl border px-4 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition-colors ${
              hud.perfectCharge
                ? 'border-amber-300/80 bg-[#141008]/95 shadow-[0_0_24px_rgba(255,209,102,0.35)]'
                : 'border-white/15 bg-[#080d19]/92'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
              <span
                className={
                  hud.perfectCharge
                    ? 'text-amber-300'
                    : hud.laserReady
                      ? 'text-cyan-300'
                      : 'text-amber-200'
                }
              >
                {hud.perfectCharge
                  ? 'OVERCHARGE! · 2× Splash'
                  : hud.laserReady
                    ? 'Piercing Laser Ready'
                    : 'Charging Laser Core...'}
              </span>
              <span className="font-mono-num text-white">{chargePercent}%</span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              {/* Golden Perfect-Charge Sweet-Spot Target Band (84% - 100%) */}
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-[16%] border-l border-amber-300/80 bg-amber-400/20"
                aria-hidden="true"
              />
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.perfectCharge
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-white'
                    : hud.laserReady
                      ? 'bg-gradient-to-r from-cyan-400 via-sky-300 to-white'
                      : 'bg-gradient-to-r from-amber-500 to-amber-300'
                }`}
                style={{ width: `${Math.max(6, chargePercent)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Unobstructed Celebration / Defeat Banner Before Modal Reveals */}
      {isOutcomeActive && !outcomeModalReady && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex flex-col items-center px-4 text-center">
          <div className="rounded-2xl border border-white/15 bg-[#080d19]/88 px-6 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
            <div
              className={`font-display text-2xl font-black tracking-tight sm:text-3xl ${
                hud.phase === 'victory' ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {hud.phase === 'victory' ? 'Tower Cleared!' : 'Out of Ammo'}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-300">
              {hud.phase === 'victory'
                ? hud.cleanSweepBonus > 0
                  ? `Clean-Sweep Bonus +${hud.cleanSweepBonus.toLocaleString()} (${hud.ammo} unused)`
                  : 'All colored blocks splashed into the ocean!'
                : `${hud.targetsRemaining} colored block${hud.targetsRemaining === 1 ? '' : 's'} still standing`}
            </div>
          </div>
        </div>
      )}

      {/* Outcome Result Modal (Paced Reveal over Light Scrim so 3D Orbit Stays Visible) */}
      {isOutcomeActive && outcomeModalReady && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/48 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#090e1c]/96 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>{hud.stageName}</span>
              <span>{hud.mode === 'endless' ? `Wave ${hud.endlessWave}` : hud.mode === 'daily' ? 'Daily Spire' : `Tower ${hud.stageIndex + 1}/${ORBIT_STAGES.length}`}</span>
            </div>

            <h2
              className={`font-display text-3xl font-black tracking-tight ${
                hud.phase === 'victory' ? 'text-white' : 'text-rose-300'
              }`}
            >
              {hud.phase === 'victory' ? 'Tower Demolished' : 'Tower Survived'}
            </h2>

            {hud.phase === 'victory' && (
              <div className="my-4 flex items-center gap-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-7 w-7 ${
                      n <= hud.starsEarned
                        ? 'fill-amber-400 text-amber-300'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-semibold text-slate-300">
                  {hud.starsEarned === 3
                    ? 'Master Demolition'
                    : hud.starsEarned === 2
                      ? 'Clean Takedown'
                      : 'Tower Cleared'}
                </span>
              </div>
            )}

            <div className="my-5 grid grid-cols-2 gap-3 rounded-xl border border-white/8 bg-[#0f1629] p-4">
              <div>
                <div className="text-[11px] text-slate-400">Stage Score</div>
                <div className="font-mono-num text-xl font-black text-white">
                  {hud.stageScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Best Shot Combo</div>
                <div className="font-mono-num text-xl font-black text-cyan-300">
                  {hud.bestShotCombo > 0 ? `${hud.bestShotCombo}×` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Clean-Sweep Bonus</div>
                <div className="font-mono-num text-base font-extrabold text-amber-300">
                  {hud.cleanSweepBonus > 0
                    ? `+${hud.cleanSweepBonus.toLocaleString()} (${hud.ammo}×${CLEAN_SWEEP_PER_AMMO})`
                    : '0'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Stone Blocks Pierced</div>
                <div className="font-mono-num text-base font-extrabold text-sky-300">
                  {hud.stonesPierced}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#121a2e] px-4 py-3 text-xs font-bold text-slate-100 transition hover:bg-[#1a2440] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Replay</span>
              </button>

              {hud.phase === 'victory' ? (
                <button
                  type="button"
                  onClick={handleNextTower}
                  className="cta-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-black tracking-wide text-[#070910] uppercase whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {hud.mode === 'endless'
                      ? `Wave ${hud.endlessWave + 1}`
                      : hud.stageIndex + 1 < ORBIT_STAGES.length
                        ? 'Next Tower'
                        : 'Play Endless'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStageDrawerOpen(true)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-xs font-black tracking-wide text-[#070910] uppercase transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  <Layers className="h-4 w-4" />
                  <span>Pick Tower</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stage Select Drawer Modal */}
      {stageDrawerOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090e1c] shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-black text-white">Select Orbit Tower</h2>
                <p className="text-xs text-slate-400">
                  15 handcrafted 360° towers · Best Score{' '}
                  <span className="font-mono-num text-cyan-300">
                    {profile.bestScore.toLocaleString()}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStageDrawerOpen(false)}
                aria-label="Close tower selector"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#11182b] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-3">
              {ORBIT_STAGES.map((st, idx) => {
                const stars = profile.starsByStage[st.id] ?? 0;
                const isActive = mode === 'campaign' && stageIndex === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => loadSelectedStage('campaign', idx)}
                    className={`flex flex-col rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      isActive
                        ? 'border-cyan-400/70 bg-cyan-500/12'
                        : 'border-white/10 bg-[#0e1526] hover:border-cyan-400/35 hover:bg-[#131d34]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-mono-num text-[11px] font-bold text-cyan-300">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3 w-3 ${
                              n <= stars ? 'fill-amber-400 text-amber-300' : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="font-display text-sm font-extrabold text-white">{st.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">{st.subtitle}</div>
                    <div className="mt-2 text-[10px] font-semibold text-slate-500">
                      {st.ammo} Ammo · Par {st.parAmmo}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center pl-3 pr-14">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#28376B] bg-[#101733]/94 px-3 py-1 text-[11px] font-semibold text-[#F8FAFF] transition hover:border-[#2BE4FF]/55 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex max-w-[min(940px,100%)] flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#28376B] bg-[#101733]/95 px-3.5 py-2.5 shadow-[0_12px_36px_rgba(4,8,24,0.72)]">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 rounded-xl bg-[#0f1629] p-1">
              <button
                type="button"
                onClick={() => loadSelectedStage('campaign', stageIndex)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'campaign'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Campaign</span>
              </button>
              <button
                type="button"
                onClick={() => loadSelectedStage('daily', 0)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'daily'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Daily</span>
              </button>
              <button
                type="button"
                onClick={() => loadSelectedStage('endless', 0, { wave: 1 })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'endless'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                <span>Endless</span>
              </button>
            </div>

            <div className="hidden h-6 w-px bg-white/10 sm:block" />

            {/* Camera Preset */}
            <button
              type="button"
              onClick={() =>
                setCameraPreset(
                  (prev) => CAMERA_CYCLE[(CAMERA_CYCLE.indexOf(prev) + 1) % CAMERA_CYCLE.length]
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#10182b] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-cyan-400/40 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-cyan-400" />
              <span>Cam: {CAMERA_LABELS[cameraPreset]}</span>
            </button>

            {/* Reset Button */}
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#10182b] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/40 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
              <span>Reset</span>
            </button>

            <div className="hidden h-6 w-px bg-white/10 md:block" />

            {/* Crisp Control Legend */}
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-300">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Crosshair className="h-3.5 w-3.5 text-amber-300" />
                <span>Tap: Cannonball</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Zap className="h-3.5 w-3.5 text-[#7CEEFF]" />
                <span>Hold: Piercing Laser (drills stone)</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Centered Cosmic Sapphire Settings Dialog */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070B1E]/72 backdrop-blur-sm flex items-center justify-center p-4"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Orbit Cannon Settings"
            className="w-full max-w-xs rounded-2xl border border-[#2BE4FF]/28 bg-[#101733]/96 p-4 space-y-4 shadow-2xl text-[#F8FAFF]"
          >
            <div className="flex items-center justify-between border-b border-[#28376B] pb-2.5">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Settings className="w-4 h-4 text-[#2BE4FF]" />
                Settings
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="p-0 aspect-square h-7 w-7 rounded-full border border-[#28376B] bg-[#18224A] hover:border-[#2BE4FF]/55 text-[#F8FAFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9FB0D9]">Sound Effects</span>
                <button
                  type="button"
                  onClick={() => setSoundOn((s) => !s)}
                  className={`h-8 px-3 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    !soundOn
                      ? 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                  }`}
                >
                  {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {soundOn ? 'On' : 'Muted'}
                </button>
              </div>
              <div className="space-y-1.5">
                <span className="block text-[#9FB0D9]">Camera View</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {CAMERA_CYCLE.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`h-8 rounded-lg border font-semibold cursor-pointer ${
                        cameraPreset === preset
                          ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                          : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      }`}
                    >
                      {CAMERA_LABELS[preset]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="w-full h-9 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] hover:brightness-110 text-[#070B1E] font-bold text-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
