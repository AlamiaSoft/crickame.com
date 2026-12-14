import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Camera,
  Car,
  Check,
  Film,
  Flag,
  Lock,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  Square,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Arcade3DStage,
  Arcade3DStageHandle,
  CameraPresetId,
} from './Arcade3DStage';
import { createRamp3DAdapter, RAMP_3D_PRESETS } from '../game/ramp3DAdapter';
import { RampHud, RampRunnerEngine } from '../game/rampGame';
import {
  CAR_LIVERIES,
  CarLiveryId,
  HANDCRAFTED_STAGE_COUNT,
  HANDCRAFTED_STAGES_META,
} from '../game/rampStages';
import { useReplayShare } from '../hooks/useReplayShare';

interface RampRunnerGameProps {
  onBackToHub: () => void;
}

const INITIAL_HUD: RampHud = {
  phase: 'START',
  stage: 1,
  stageName: 'Sunset Viaduct',
  stageTagline: 'Rolling starter viaduct, turbo strip & first glass gate',
  archetype: 'Coastal Highway',
  score: 0,
  bestScore: 0,
  speedKmh: 0,
  progress: 0,
  coins: 0,
  totalCoins: 0,
  gatesBroken: 0,
  totalGates: 0,
  biomeLabel: 'Golden Sunset',
  airStreak: 0,
  flips: 0,
  starsEarned: 0,
  totalStars: 0,
  starsByStage: {},
  selectedLivery: 'COVER_APEX',
  slowMoActive: false,
  boostActive: false,
  activeCallout: null,
  sfxOn: true,
};

function tryLockLandscape(): void {
  try {
    const orient = window.screen?.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      void orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Ignore when orientation lock is unsupported
  }
}

export function RampRunnerGame({ onBackToHub }: RampRunnerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stage3DRef = useRef<Arcade3DStageHandle | null>(null);
  const engineRef = useRef<RampRunnerEngine | null>(null);
  const stagePointerRef = useRef<{ id: number; y: number; jumped: boolean } | null>(null);

  const [hud, setHud] = useState<RampHud>(INITIAL_HUD);
  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [camPreset, setCamPreset] = useState<CameraPresetId>('iso');
  const [openDrawer, setOpenDrawer] = useState<'none' | 'stages' | 'garage'>('none');
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [rotatedLandscape, setRotatedLandscape] = useState<boolean>(false);

  const replayShare = useReplayShare();

  const adapter = useMemo(
    () =>
      createRamp3DAdapter(() => {
        const eng = engineRef.current;
        return eng ? eng.getSnapshot() : null;
      }),
    []
  );

  useEffect(() => {
    const onResize = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) setRotatedLandscape(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RampRunnerEngine(canvas, (snap) => setHud(snap));
    engineRef.current = engine;
    setEngineReady(true);
    return () => {
      setEngineReady(false);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setRender2DEnabled(viewMode === '2d');
  }, [viewMode]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      engineRef.current?.handleResize();
    });
    return () => cancelAnimationFrame(raf);
  }, [isPortrait, rotatedLandscape, viewMode]);

  const cycleCamera = useCallback(() => {
    setCamPreset((prev) => (prev === 'iso' ? 'drama' : prev === 'drama' ? 'top' : 'iso'));
  }, []);

  const toggleRecordClip = useCallback(() => {
    if (replayShare.isRecording) {
      replayShare.stopRecording();
      return;
    }
    const activeCanvas =
      viewMode === '3d' ? stage3DRef.current?.getCanvas() ?? null : canvasRef.current;
    const audioStream = engineRef.current?.getAudioStream() ?? null;
    replayShare.startRecording(
      activeCanvas,
      `ramp-runner-stage-${hud.stage}-${hud.selectedLivery.toLowerCase()}.webm`,
      audioStream,
      60
    );
  }, [hud.selectedLivery, hud.stage, replayShare, viewMode]);

  const handleShareRun = useCallback(() => {
    const url = typeof window !== 'undefined' ? window.location.href : 'https://gamepad.win/#/ramp-runner';
    const starIcons = '★'.repeat(Math.max(1, hud.starsEarned));
    void replayShare.share({
      title: `Ramp Runner — ${hud.stageName}`,
      text: `Cleared Stage ${hud.stage} (${hud.stageName}) ${starIcons} with ${hud.score.toLocaleString()} pts, ${hud.flips} flips & ${hud.gatesBroken} glass shatters in Ramp Runner!`,
      url,
    });
  }, [hud.flips, hud.gatesBroken, hud.score, hud.stage, hud.stageName, hud.starsEarned, replayShare]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Escape' && openDrawer !== 'none') {
        setOpenDrawer('none');
        return;
      }

      if (e.code === 'KeyV') {
        e.preventDefault();
        setViewMode((prev) => (prev === '3d' ? '2d' : '3d'));
        return;
      }
      if (e.code === 'KeyC' && viewMode === '3d') {
        e.preventDefault();
        cycleCamera();
        return;
      }

      if (openDrawer !== 'none') return;

      if (e.code === 'Enter' || (e.code === 'Space' && hud.phase !== 'PLAYING')) {
        e.preventDefault();
        if (hud.phase === 'START') {
          tryLockLandscape();
          engine.startGame();
        } else if (hud.phase === 'STAGE_CLEAR') {
          engine.nextStage();
        } else if (hud.phase === 'GAME_OVER') {
          engine.restartStage();
        }
        return;
      }

      if (hud.phase === 'PLAYING') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          if (!e.repeat) engine.triggerJump(0.96);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engine.setGas(true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engine.setBrake(true);
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          engine.restartStage();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.releaseJump();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engine.setGas(false);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engine.setBrake(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [cycleCamera, hud.phase, openDrawer, viewMode]);

  const handle3DPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine || hud.phase !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    stagePointerRef.current = { id: e.pointerId, y: e.clientY, jumped: false };
    if (relX >= 0.42) {
      engine.setGas(true);
    } else {
      engine.setBrake(true);
    }
  };

  const handle3DPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stagePointerRef.current;
    if (!st || st.id !== e.pointerId) return;
    const dy = st.y - e.clientY;
    if (dy > 24 && !st.jumped) {
      st.jumped = true;
      const strength = Math.max(0.75, Math.min(1.18, 0.75 + (dy - 24) / 130));
      engineRef.current?.triggerJump(strength);
    }
  };

  const handle3DPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stagePointerRef.current && stagePointerRef.current.id === e.pointerId) {
      stagePointerRef.current = null;
    }
    engineRef.current?.setGas(false);
    engineRef.current?.setBrake(false);
    engineRef.current?.releaseJump();
  };

  const handleToggleRotate = () => {
    tryLockLandscape();
    setRotatedLandscape((prev) => !prev);
  };

  const handleStart = () => {
    tryLockLandscape();
    setOpenDrawer('none');
    engineRef.current?.startGame();
  };

  const handleSelectStage = (stageNum: number) => {
    setOpenDrawer('none');
    engineRef.current?.selectStage(stageNum);
  };

  const handleSelectLivery = (id: CarLiveryId) => {
    engineRef.current?.selectLivery(id);
  };

  const useFramedLandscape = isPortrait && !rotatedLandscape;
  const activePresetLabel =
    RAMP_3D_PRESETS.find((p) => p.id === camPreset)?.label ?? 'Side 3D';

  return (
    <main className="fixed inset-0 flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#060911] select-none">
      <div
        className={
          rotatedLandscape && isPortrait
            ? 'relative flex h-[100vw] w-[100dvh] shrink-0 rotate-90 flex-col overflow-hidden bg-[#070910]'
            : 'relative flex h-full w-full flex-col overflow-hidden bg-[#070910]'
        }
      >
        {/* Compact Single-Row Top Bar */}
        <header className="z-30 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#070B14] px-2.5 sm:px-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHub}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
              <span>Games</span>
            </button>
            <span className="hidden font-display text-xs font-black tracking-tight text-white md:inline whitespace-nowrap shrink-0">
              RAMP RUNNER
            </span>
            <span className="hidden text-slate-600 lg:inline" aria-hidden="true">·</span>
            <span className="hidden text-xs font-semibold text-amber-300 lg:inline whitespace-nowrap truncate">
              {hud.stageName}
            </span>
          </div>

          {/* Unboxed Tabular Telemetry */}
          <div className="flex items-center gap-2.5 sm:gap-4 font-mono text-xs tabular-nums shrink-0">
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] text-slate-400">STG</span>
              <span className="font-bold text-cyan-300">{hud.stage}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] text-slate-400">DIST</span>
              <span className="font-bold text-emerald-300">{Math.round(hud.progress * 100)}%</span>
            </div>
            <div className="hidden items-baseline gap-1 md:flex">
              <span className="text-[10px] text-slate-400">KM/H</span>
              <span className="font-bold text-amber-300">{hud.speedKmh}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] text-slate-400">PTS</span>
              <span className="font-bold text-white">{hud.score.toLocaleString()}</span>
            </div>
            <div className="hidden items-center gap-1 sm:flex text-amber-300" title="Total Mastery Stars">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <span className="font-bold">{hud.totalStars}</span>
            </div>
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* 3D | 2D Switch */}
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === '3d' ? '2d' : '3d'))}
              title="Switch 3D / 2D View (V)"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === '3d'
                  ? 'border-cyan-400/70 bg-cyan-950 text-cyan-200'
                  : 'border-white/15 bg-slate-900 text-slate-200 hover:border-cyan-400/60'
              }`}
            >
              <Box className="h-3.5 w-3.5 text-cyan-400" />
              <span>{viewMode === '3d' ? '3D' : '2D'}</span>
            </button>

            {/* Camera Angle Preset (3D only) */}
            {viewMode === '3d' ? (
              <button
                type="button"
                onClick={cycleCamera}
                title="Cycle 3D Camera (C)"
                className="hidden h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-bold text-slate-200 transition hover:border-cyan-400/70 sm:flex whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-amber-300" />
                <span>{activePresetLabel}</span>
              </button>
            ) : null}

            {/* Course Selector */}
            <button
              type="button"
              onClick={() => setOpenDrawer((d) => (d === 'stages' ? 'none' : 'stages'))}
              title="Select Stunt Course"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                openDrawer === 'stages'
                  ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                  : 'border-white/15 bg-slate-900 text-slate-200 hover:border-cyan-400/60'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden md:inline">Courses</span>
            </button>

            {/* Supercar Garage & Neon Liveries */}
            <button
              type="button"
              onClick={() => setOpenDrawer((d) => (d === 'garage' ? 'none' : 'garage'))}
              title="Supercar Garage & Neon Liveries"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                openDrawer === 'garage'
                  ? 'border-fuchsia-400 bg-fuchsia-950 text-fuchsia-200'
                  : 'border-white/15 bg-slate-900 text-slate-200 hover:border-fuchsia-400/60'
              }`}
            >
              <Car className="h-3.5 w-3.5 text-fuchsia-400" />
              <span className="hidden md:inline">Garage</span>
            </button>

            {/* Record / Save .webm Clip */}
            <button
              type="button"
              onClick={toggleRecordClip}
              title={replayShare.isRecording ? 'Stop & Save .webm Clip' : 'Record Highlight Clip (.webm)'}
              className={`hidden h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition lg:flex whitespace-nowrap shrink-0 cursor-pointer ${
                replayShare.isRecording
                  ? 'border-rose-400 bg-rose-950 text-rose-200'
                  : replayShare.feedback === 'SAVED'
                    ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                    : 'border-white/15 bg-slate-900 text-slate-200 hover:border-rose-400/70'
              }`}
            >
              {replayShare.isRecording ? (
                <>
                  <Square className="h-3 w-3 fill-rose-400 text-rose-400" />
                  <span>Stop Clip</span>
                </>
              ) : replayShare.feedback === 'SAVED' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <Film className="h-3.5 w-3.5 text-rose-400" />
                  <span>Clip</span>
                </>
              )}
            </button>

            {isPortrait ? (
              <button
                type="button"
                onClick={handleToggleRotate}
                title={rotatedLandscape ? 'Exit 90° rotated fullscreen' : 'Rotate 90° fullscreen landscape'}
                className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  rotatedLandscape
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                    : 'border-white/15 bg-slate-900 text-slate-200 hover:border-cyan-400/60'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 rotate-90 text-cyan-400" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => engineRef.current?.toggleSfx()}
              aria-label={hud.sfxOn ? 'Mute Sound' : 'Enable Sound'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-100 transition hover:border-cyan-400/70 shrink-0 cursor-pointer"
            >
              {hud.sfxOn ? (
                <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-slate-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.restartStage()}
              title="Reset Stage (R)"
              className="flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 sm:px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </header>

        {/* Main Landscape Stage */}
        <div
          className={
            useFramedLandscape
              ? 'flex flex-1 flex-col items-center justify-between gap-3 bg-[#060911] px-2 py-3'
              : 'relative flex-1 overflow-hidden'
          }
        >
          <div
            className={
              useFramedLandscape
                ? 'relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#070910] shadow-2xl'
                : 'relative h-full w-full overflow-hidden'
            }
          >
            {/* 2D Physics & Classic Renderer Canvas (always mounted for engine loop; visible in 2D mode) */}
            <canvas
              ref={canvasRef}
              className={
                viewMode === '2d'
                  ? 'block h-full w-full cursor-pointer touch-none'
                  : 'pointer-events-none absolute inset-0 h-full w-full opacity-0'
              }
              aria-label="Ramp Runner 2D neon supercar canvas"
            />

            {/* 3D Glassy Cover-Art WebGL Stage */}
            {viewMode === '3d' && engineReady ? (
              <div className="absolute inset-0 z-10 h-full w-full">
                <Arcade3DStage
                  ref={stage3DRef}
                  adapter={adapter}
                  presets={RAMP_3D_PRESETS}
                  activePreset={camPreset}
                  fitAspect={1.65}
                  shadowBounds={22}
                  bloom={{ strength: 0.2, radius: 0.26, threshold: 1.18 }}
                  onWebGLUnavailable={() => setViewMode('2d')}
                  onPointerDown={handle3DPointerDown}
                  onPointerMove={handle3DPointerMove}
                  onPointerUp={handle3DPointerUp}
                  onPointerCancel={handle3DPointerUp}
                />
              </div>
            ) : null}

            {/* Live Stunt Callout & Slow-Mo Indicator (3D HTML overlay, zero backdrop-blur!) */}
            {hud.phase === 'PLAYING' ? (
              <div className="pointer-events-none absolute top-3 left-0 right-0 z-20 flex flex-col items-center gap-1.5">
                {hud.slowMoActive ? (
                  <div className="rounded-md border border-cyan-400/65 bg-[#070B14]/90 px-3 py-0.5 font-mono text-[11px] font-black tracking-widest text-cyan-300">
                    STUNT SLOW-MO
                  </div>
                ) : null}
                {viewMode === '3d' && hud.activeCallout ? (
                  <div
                    key={hud.activeCallout.id}
                    className="rounded-lg border border-white/15 bg-[#070B14]/88 px-3.5 py-1 font-display text-sm sm:text-base font-black tracking-wide shadow-lg"
                    style={{ color: hud.activeCallout.color }}
                  >
                    {hud.activeCallout.text}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* On-canvas Landscape Controls (solid/translucent dark backing, zero backdrop-blur over WebGL) */}
            {hud.phase === 'PLAYING' && !useFramedLandscape && openDrawer === 'none' ? (
              <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-end justify-between">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setBrake(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setBrake(false);
                  }}
                  onPointerLeave={() => engineRef.current?.setBrake(false)}
                  onPointerCancel={() => engineRef.current?.setBrake(false)}
                  className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-[#090E1A]/88 px-3.5 text-xs font-bold text-slate-200 active:scale-95 active:border-amber-400 active:bg-amber-950 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 text-amber-300" />
                  <span>Brake / Nose</span>
                </button>

                <div className="hidden rounded-lg border border-white/10 bg-[#090E1A]/85 px-3 py-1 text-[11px] text-slate-300 md:block">
                  A / D flip &amp; tilt · Space jump · C camera · V 3D/2D
                </div>

                <div className="pointer-events-auto flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.triggerJump(1.0);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.releaseJump();
                    }}
                    onPointerLeave={() => engineRef.current?.releaseJump()}
                    onPointerCancel={() => engineRef.current?.releaseJump()}
                    className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/55 bg-[#2A1B08]/92 px-4 text-xs font-black text-amber-200 active:scale-95 active:bg-amber-900 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                    <span>Jump</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setGas(true);
                    }}
                    onPointerUp={(e) => {
                      e.stopPropagation();
                      engineRef.current?.setGas(false);
                    }}
                    onPointerLeave={() => engineRef.current?.setGas(false)}
                    onPointerCancel={() => engineRef.current?.setGas(false)}
                    className="flex h-11 items-center gap-1.5 rounded-xl border border-cyan-400/60 bg-[#082230]/92 px-4 text-xs font-black text-cyan-200 active:scale-95 active:bg-cyan-900 cursor-pointer"
                  >
                    <span>Gas / Flip</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}

            {/* COURSES DRAWER */}
            {openDrawer === 'stages' ? (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060911]/86 p-3">
                <div className="flex max-h-[92%] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#0B1220] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                    <div>
                      <h2 className="font-display text-lg font-black text-white">
                        Stunt Courses · 10 Handcrafted + Endless
                      </h2>
                      <p className="text-xs text-slate-400">
                        Earn stars by grabbing sky-rings, landing 360° flips, and shattering glass stunt gates.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenDrawer('none')}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
                    {HANDCRAFTED_STAGES_META.map((st) => {
                      const earned = hud.starsByStage[st.stage] ?? 0;
                      const isCurrent = hud.stage === st.stage;
                      return (
                        <button
                          key={st.stage}
                          type="button"
                          onClick={() => handleSelectStage(st.stage)}
                          className={`flex flex-col rounded-xl border p-3 text-left transition cursor-pointer ${
                            isCurrent
                              ? 'border-cyan-400 bg-cyan-950/50'
                              : 'border-white/10 bg-[#11192B] hover:border-cyan-400/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-cyan-300">
                              Stage {st.stage} · {st.archetype}
                            </span>
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3.5 w-3.5 ${
                                    n <= earned
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="mt-1 font-display text-sm font-black text-white">
                            {st.name}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                            {st.tagline}
                          </div>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleSelectStage(HANDCRAFTED_STAGE_COUNT + 1)}
                      className="flex flex-col justify-center rounded-xl border border-orange-400/45 bg-[#1B1310] p-3 text-left transition hover:border-orange-400 sm:col-span-2 cursor-pointer"
                    >
                      <span className="font-mono text-xs font-bold text-orange-300">
                        Stage 11+ · Endless Generator
                      </span>
                      <div className="mt-0.5 font-display text-sm font-black text-white">
                        Launch Endless Canyon Run
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Infinite seeded courses rotating Turbo Canyon, Glass Skyway, Spring Gorge &amp; Twin-Deck Night.
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* SUPERCAR GARAGE DRAWER */}
            {openDrawer === 'garage' ? (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060911]/86 p-3">
                <div className="flex max-h-[92%] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-[#0B1220] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                    <div>
                      <h2 className="font-display text-lg font-black text-white">
                        Supercar Garage
                      </h2>
                      <p className="text-xs text-slate-400">
                        Your Stars: <strong className="text-amber-300">{hud.totalStars} ★</strong> · Switch neon coupe liveries live.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenDrawer('none')}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
                    {CAR_LIVERIES.map((liv) => {
                      const unlocked = hud.totalStars >= liv.starsRequired;
                      const active = hud.selectedLivery === liv.id;
                      return (
                        <button
                          key={liv.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => handleSelectLivery(liv.id)}
                          className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-cyan-400 bg-cyan-950/45'
                              : unlocked
                                ? 'border-white/12 bg-[#11192B] hover:border-cyan-400/60 cursor-pointer'
                                : 'border-white/5 bg-[#0D1322] opacity-60 cursor-not-allowed'
                          }`}
                        >
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20"
                            style={{
                              background: `linear-gradient(135deg, ${liv.bodyPrimary}, ${liv.neonPrimary} 58%, ${liv.neonSecondary})`,
                            }}
                          >
                            {unlocked ? (
                              <Car className="h-5 w-5 text-white drop-shadow" />
                            ) : (
                              <Lock className="h-4 w-4 text-white drop-shadow" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-display text-sm font-black text-white">
                                {liv.name}
                              </span>
                              {active ? (
                                <Check className="h-4 w-4 shrink-0 text-cyan-300" />
                              ) : !unlocked ? (
                                <span className="font-mono text-[11px] font-bold text-amber-300">
                                  {liv.starsRequired}★
                                </span>
                              ) : null}
                            </div>
                            <p className="truncate text-[11px] text-slate-400">{liv.subtitle}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* START MODAL (Zero backdrop-blur over WebGL) */}
            {hud.phase === 'START' && openDrawer === 'none' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/78 p-3">
                <div className="max-h-[92%] w-full max-w-lg overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-cyan-400/40 bg-[#0B1220] p-4 sm:p-5 text-center shadow-2xl">
                  <p className="text-xs font-semibold text-cyan-300">
                    3D Glassy Stunt Physics · Neon Supercar &amp; Truss Viaducts
                  </p>
                  <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-white">
                    Ramp Runner
                  </h1>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-300">
                    Launch a neon-trimmed stunt supercar off steel-truss kickers, smash mid-air frosted glass gates in slow-mo, vault onto crystal upper skyways, and stick 360° flips for nitro surges.
                  </p>

                  {/* Instant Supercar Livery Quick-Pick */}
                  <div className="mt-3.5 flex items-center justify-center gap-2">
                    {CAR_LIVERIES.slice(0, 2).map((liv) => {
                      const active = hud.selectedLivery === liv.id;
                      return (
                        <button
                          key={liv.id}
                          type="button"
                          onClick={() => handleSelectLivery(liv.id)}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                            active
                              ? 'border-cyan-400 bg-cyan-950/60 text-white'
                              : 'border-white/15 bg-slate-900 text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{
                              background: `linear-gradient(135deg, ${liv.neonPrimary}, ${liv.neonSecondary})`,
                            }}
                          />
                          <span>{liv.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-left text-xs">
                    <div>
                      <p className="font-bold text-amber-300">Jump &amp; Springs</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Space / W or swipe up off kickers &amp; spring pads.
                      </p>
                    </div>
                    <div>
                      <p className="font-bold text-fuchsia-300">360° Flips &amp; Gates</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Hold Gas (D) in air to backflip &amp; smash glass gates in slow-mo.
                      </p>
                    </div>
                    <div>
                      <p className="font-bold text-cyan-300">Upper Skyways</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Vault onto crystal upper bridges for bonus sky-rings.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStart}
                      className="flex-1 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98] cursor-pointer"
                    >
                      Drive Stage {hud.stage}: {hud.stageName}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenDrawer('stages')}
                      className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-3 text-xs font-bold text-slate-200 hover:border-cyan-400/70 cursor-pointer"
                    >
                      Courses
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* STAGE CLEAR MODAL */}
            {hud.phase === 'STAGE_CLEAR' && openDrawer === 'none' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/78 p-3">
                <div className="max-h-[92%] w-full max-w-md overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-emerald-400/45 bg-[#0B1220] p-4 sm:p-5 text-center shadow-2xl">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
                    <Flag className="h-3.5 w-3.5" />
                    <span>
                      Stage {hud.stage} · {hud.stageName}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white">
                    Finish Reached!
                  </h2>

                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-7 w-7 ${
                          n <= hud.starsEarned
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-4 gap-2 border-y border-white/10 py-3 font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-400">SCORE</div>
                      <div className="mt-0.5 text-sm sm:text-base font-black text-white">
                        {hud.score.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">RINGS</div>
                      <div className="mt-0.5 text-sm sm:text-base font-black text-amber-300">
                        {hud.coins}/{hud.totalCoins}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">FLIPS</div>
                      <div className="mt-0.5 text-sm sm:text-base font-black text-orange-300">
                        {hud.flips}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">GATES</div>
                      <div className="mt-0.5 text-sm sm:text-base font-black text-cyan-300">
                        {hud.gatesBroken}/{hud.totalGates}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.nextStage()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
                    >
                      <span>Next: Stage {hud.stage + 1}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleShareRun}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-cyan-400/70 cursor-pointer"
                      >
                        {replayShare.feedback === 'COPIED' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5 text-cyan-400" />
                        )}
                        <span>{replayShare.feedback === 'COPIED' ? 'Copied' : 'Share Run'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenDrawer('garage')}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-950/40 px-3 py-2 text-xs font-bold text-fuchsia-200 hover:border-fuchsia-400 cursor-pointer"
                      >
                        <Car className="h-3.5 w-3.5 text-fuchsia-400" />
                        <span>Garage ({hud.totalStars}★)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* GAME OVER MODAL */}
            {hud.phase === 'GAME_OVER' && openDrawer === 'none' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/80 p-3">
                <div className="max-h-[92%] w-full max-w-md overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-rose-400/45 bg-[#0B1220] p-4 sm:p-5 text-center shadow-2xl">
                  <p className="text-xs font-bold text-rose-300">
                    Canyon Drop · Stage {hud.stage} ({hud.stageName})
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white">
                    Missed the Landing
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
                    Hold Jump slightly longer off kickers, and tap Brake (A) in mid-air to level all four wheels.
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-white/10 py-3 font-mono tabular-nums">
                    <div>
                      <div className="text-[10px] text-slate-400">PROGRESS</div>
                      <div className="mt-0.5 text-base font-black text-emerald-300">
                        {Math.round(hud.progress * 100)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">SCORE</div>
                      <div className="mt-0.5 text-base font-black text-white">
                        {hud.score.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">BEST</div>
                      <div className="mt-0.5 text-base font-black text-cyan-300">
                        {hud.bestScore.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => engineRef.current?.restartStage()}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Retry Stage {hud.stage}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Dedicated Landscape Controller Deck beneath the 16:9 widescreen stage on portrait phones */}
          {useFramedLandscape ? (
            <div className="flex w-full flex-1 flex-col justify-between rounded-2xl border border-white/10 bg-[#0B1220] p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {hud.stageName} · <strong className="text-slate-200">{hud.speedKmh} km/h</strong>
                </span>
                <button
                  type="button"
                  onClick={handleToggleRotate}
                  className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  <Smartphone className="h-3.5 w-3.5 rotate-90" />
                  <span>Full Rotate 90°</span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setBrake(true)}
                  onPointerUp={() => engineRef.current?.setBrake(false)}
                  onPointerLeave={() => engineRef.current?.setBrake(false)}
                  onPointerCancel={() => engineRef.current?.setBrake(false)}
                  className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-white/15 bg-slate-900 text-slate-100 active:scale-95 active:border-amber-400 active:bg-amber-950 cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5 text-amber-300" />
                  <span className="text-xs font-bold">Brake / Tilt</span>
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.triggerJump(1.0)}
                  onPointerUp={() => engineRef.current?.releaseJump()}
                  onPointerLeave={() => engineRef.current?.releaseJump()}
                  onPointerCancel={() => engineRef.current?.releaseJump()}
                  className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-amber-400/50 bg-[#2A1B08] text-amber-200 active:scale-95 active:bg-amber-900 cursor-pointer"
                >
                  <ArrowUp className="h-6 w-6" />
                  <span className="text-xs font-black">JUMP</span>
                </button>

                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setGas(true)}
                  onPointerUp={() => engineRef.current?.setGas(false)}
                  onPointerLeave={() => engineRef.current?.setGas(false)}
                  onPointerCancel={() => engineRef.current?.setGas(false)}
                  className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-cyan-400/50 bg-[#082230] text-cyan-200 active:scale-95 active:bg-cyan-900 cursor-pointer"
                >
                  <ArrowRight className="h-5 w-5" />
                  <span className="text-xs font-black">Gas / Flip</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
