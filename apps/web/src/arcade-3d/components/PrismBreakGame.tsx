import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Calendar,
  Camera,
  CheckCircle2,
  Crown,
  Film,
  Hexagon,
  Infinity as InfinityIcon,
  Layers,
  Map as MapIcon,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Arcade3DStage, Arcade3DStageHandle, CameraPresetId } from './Arcade3DStage';
import { ReplayActionGrid, ReplayControlBar } from './ReplayShareBar';
import { useReplayShare } from '../hooks/useReplayShare';
import {
  createPrism3DAdapter,
  PRISM_CAMERA_PRESETS,
  worldToPrismVault,
} from '../game/prism3DAdapter';
import { PrismBreakEngine, PrismHud, PrismRenderMode } from '../game/prismGame';
import {
  PRISM_CAMPAIGN_CATALOG,
  PRISM_WORLD_ORDER,
  PRISM_WORLD_THEMES,
} from '../game/prismStageGenerator';

interface PrismBreakGameProps {
  onBackToHub: () => void;
}

const VIEW_MODE_STORAGE_KEY = 'gamepad_prism_view_mode_v1';
const CAMERA_PRESET_STORAGE_KEY = 'gamepad_prism_camera_preset_v1';
const CAMERA_ORDER: CameraPresetId[] = ['iso', 'drama', 'top'];

function loadSavedViewMode(): PrismRenderMode {
  try {
    const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {
    // ignore
  }
  return '3d';
}

function loadSavedCameraPreset(): CameraPresetId {
  try {
    const saved = localStorage.getItem(CAMERA_PRESET_STORAGE_KEY);
    if (saved === 'iso' || saved === 'drama' || saved === 'top') return saved;
  } catch {
    // ignore
  }
  return 'iso';
}

const INITIAL_HUD: PrismHud = {
  phase: 'START',
  mode: 'CAMPAIGN',
  stage: 1,
  stageCode: '1-1',
  vaultTitle: 'First Refraction',
  vaultSubtitle: 'Bank off the upper octagonal bevels for instant 2× charge',
  worldName: 'Sapphire Atrium',
  worldAccentHex: '#38bdf8',
  shapeLabel: 'Octagon Vault',
  formationLabel: 'Cathedral Arch',
  isBossVault: false,
  score: 0,
  bestScore: 0,
  shotsLeft: 8,
  maxShots: 8,
  parShots: 4,
  prismsLeft: 14,
  totalPrisms: 14,
  bankMultiplier: 1,
  comboCount: 0,
  paddleSaves: 0,
  statusNote: 'Drag to bank off polygon rails · Slide paddle to rally orbs',
  sfxOn: true,
  objectives: [],
  hasReplay: false,
  isReplaying: false,
  replayBadge: '',
  clearedStars: 3,
  bestBankThisStage: 1,
};

export function PrismBreakGame({ onBackToHub }: PrismBreakGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<Arcade3DStageHandle | null>(null);
  const engineRef = useRef<PrismBreakEngine | null>(null);

  const [hud, setHud] = useState<PrismHud>(INITIAL_HUD);
  const [viewMode, setViewMode] = useState<PrismRenderMode>(loadSavedViewMode);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>(loadSavedCameraPreset);
  const [webglFailed, setWebglFailed] = useState(false);
  const [vaultMapOpen, setVaultMapOpen] = useState(false);
  const [clearedStages, setClearedStages] = useState<number[]>([]);
  const [engineReady, setEngineReady] = useState(false);

  const { feedback, startRecording, stopRecording, share } = useReplayShare();

  const activeViewMode: PrismRenderMode = webglFailed ? '2d' : viewMode;

  const adapter = useMemo(
    () =>
      createPrism3DAdapter({
        getState: () => {
          const eng = engineRef.current;
          if (!eng) {
            throw new Error('PrismBreakEngine not initialized');
          }
          return eng.get3DSnapshot();
        },
      }),
    []
  );

  // Mount simulation engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: PrismBreakEngine | null = null;
    engine = new PrismBreakEngine(canvas, (nextHud) => {
      setHud(nextHud);
      if (engine) {
        setClearedStages(engine.getClearedStages());
      }
    });
    engineRef.current = engine;
    setClearedStages(engine.getClearedStages());
    setEngineReady(true);
    return () => {
      engine?.destroy();
      engineRef.current = null;
      setEngineReady(false);
    };
  }, []);

  // Sync render mode into engine
  useEffect(() => {
    engineRef.current?.setRenderMode(activeViewMode);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, activeViewMode);
    } catch {
      // ignore
    }
  }, [activeViewMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CAMERA_PRESET_STORAGE_KEY, cameraPreset);
    } catch {
      // ignore
    }
  }, [cameraPreset]);

  const handleToggleViewMode = useCallback(() => {
    if (webglFailed) return;
    setViewMode((prev) => (prev === '3d' ? '2d' : '3d'));
  }, [webglFailed]);

  const handleCycleCamera = useCallback(() => {
    setCameraPreset((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev);
      return CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    });
  }, []);

  // Keyboard & paired mobile gamepad controls
  useEffect(() => {
    const pressed = { left: false, right: false };
    const sync = () => engineRef.current?.setPaddleInput(pressed.left, pressed.right);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        pressed.left = true;
        sync();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        pressed.right = true;
        sync();
      } else if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.quickLaunchOrb();
      } else if (e.code === 'Enter') {
        if (hud.phase === 'START') engineRef.current?.startGame();
        else if (hud.phase === 'STAGE_CLEAR') engineRef.current?.nextStage();
        else if (hud.phase === 'GAME_OVER') engineRef.current?.restartStage();
      } else if (e.code === 'KeyR') {
        engineRef.current?.restartStage();
      } else if (e.code === 'KeyV') {
        handleToggleViewMode();
      } else if (e.code === 'KeyC') {
        handleCycleCamera();
      } else if (e.code === 'Escape') {
        if (vaultMapOpen) setVaultMapOpen(false);
        else if (hud.isReplaying) engineRef.current?.stopReplay();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        pressed.left = false;
        sync();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        pressed.right = false;
        sync();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleCycleCamera, handleToggleViewMode, hud.isReplaying, hud.phase, vaultMapOpen]);

  // 3D Stage Pointer Raycasting -> Virtual Vault Coordinates
  const project3DPointer = useCallback((clientX: number, clientY: number) => {
    const hit = stageRef.current?.screenToPlane(clientX, clientY, 0);
    if (!hit) return null;
    return worldToPrismVault(hit.x, hit.z);
  }, []);

  const handle3DPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = project3DPointer(e.clientX, e.clientY);
      if (!pt) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      engineRef.current?.handleVaultPointerDown(pt.x, pt.y, e.pointerId);
    },
    [project3DPointer]
  );

  const handle3DPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = project3DPointer(e.clientX, e.clientY);
      if (!pt) return;
      engineRef.current?.handleVaultPointerMove(pt.x, pt.y, e.pointerId);
    },
    [project3DPointer]
  );

  const handle3DPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    engineRef.current?.handleVaultPointerUp(e.pointerId);
  }, []);

  // Replay, Share & Clip Recording handlers
  const handleReplay = useCallback(() => {
    engineRef.current?.startReplay();
  }, []);

  const handleSaveClip = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const captureCanvas =
      activeViewMode === '3d' ? stageRef.current?.getCanvas() ?? null : canvasRef.current;
    if (!captureCanvas) return;

    const audioStream = eng.getAudioStream();
    const safeCode = hud.stageCode.replace(/[^a-zA-Z0-9_-]/g, '');
    const started = eng.startReplay(() => {
      setTimeout(() => stopRecording(), 350);
    });
    if (!started) return;

    startRecording(captureCanvas, `prism-break-${safeCode || 'vault'}-replay`, audioStream, 60);
  }, [activeViewMode, hud.stageCode, startRecording, stopRecording]);

  const handleShare = useCallback(() => {
    const starsStr = '★'.repeat(hud.clearedStars) + '☆'.repeat(3 - hud.clearedStars);
    void share({
      title: `Prism Break — ${hud.stageCode} ${hud.vaultTitle}`,
      text: `Shattered ${hud.stageCode} ${hud.vaultTitle} (${hud.shapeLabel}) in Prism Break! Score: ${hud.score.toLocaleString()} · Max Bank ×${hud.bestBankThisStage} · ${starsStr}`,
      url: `${window.location.origin}${window.location.pathname}#/prism-break`,
    });
  }, [hud.bestBankThisStage, hud.clearedStars, hud.score, hud.shapeLabel, hud.stageCode, hud.vaultTitle, share]);

  const activeCameraLabel =
    PRISM_CAMERA_PRESETS.find((p) => p.id === cameraPreset)?.label ?? 'Iso';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070910] text-slate-100 select-none">
      {/* 2D Canvas (always mounted for engine lifecycle; visible in 2D mode) */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 block h-full w-full touch-none ${
          activeViewMode === '2d' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* 3D Glassy Crystal Vault Stage */}
      {activeViewMode === '3d' && engineReady && (
        <Arcade3DStage
          ref={stageRef}
          adapter={adapter}
          presets={PRISM_CAMERA_PRESETS}
          activePreset={cameraPreset}
          fitAspect={0.95}
          shadowBounds={14}
          bloom={{ strength: 0.42, radius: 0.55, threshold: 0.78 }}
          backdropPreset="obsidian-chamber"
          onWebGLUnavailable={() => setWebglFailed(true)}
          onPointerDown={handle3DPointerDown}
          onPointerMove={handle3DPointerMove}
          onPointerUp={handle3DPointerUp}
          onPointerCancel={handle3DPointerUp}
          className="absolute inset-0 h-full w-full touch-none cursor-crosshair"
        />
      )}

      {/* Top Slim HUD Bar (solid dark translucent, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-3 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Games</span>
          </button>

          <button
            type="button"
            onClick={() => setVaultMapOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-3 text-xs font-bold text-slate-100 transition hover:border-cyan-400/60 cursor-pointer"
            title="Browse all 12 generated vaults, Daily Vault & Endless mode"
          >
            <MapIcon className="h-3.5 w-3.5" style={{ color: hud.worldAccentHex }} />
            <span className="font-mono" style={{ color: hud.worldAccentHex }}>
              {hud.stageCode}
            </span>
            <span className="hidden md:inline text-slate-300 max-w-[130px] truncate">
              {hud.vaultTitle}
            </span>
            {hud.isBossVault && <Crown className="h-3.5 w-3.5 text-rose-400" />}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.randomizeShape()}
            title="Cycle polygon table geometry"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-2.5 text-xs font-semibold text-cyan-200 transition hover:border-cyan-400/60 cursor-pointer"
          >
            <Hexagon className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">{hud.shapeLabel}</span>
            <Shuffle className="h-3 w-3 text-slate-400" />
          </button>
        </div>

        {/* Center Score & Volley Metrics */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-3 py-1.5 text-xs">
          <div>
            <span className="text-[10px] font-semibold uppercase text-slate-400">Volleys</span>
            <p className="font-mono text-sm font-black text-cyan-300 leading-none">
              {hud.shotsLeft}/{hud.maxShots}
            </p>
          </div>
          <div className="h-5 w-px bg-slate-800" />
          <div>
            <span className="text-[10px] font-semibold uppercase text-slate-400">Prisms</span>
            <p className="font-mono text-sm font-black text-violet-300 leading-none">
              {hud.prismsLeft}
            </p>
          </div>
          <div className="h-5 w-px bg-slate-800" />
          <div>
            <span className="text-[10px] font-semibold uppercase text-slate-400">Bank</span>
            <p className="font-mono text-sm font-black text-amber-300 leading-none">
              ×{hud.bankMultiplier}
            </p>
          </div>
          <div className="hidden sm:block h-5 w-px bg-slate-800" />
          <div className="hidden sm:block">
            <span className="text-[10px] font-semibold uppercase text-slate-400">Score</span>
            <p className="font-mono text-sm font-black text-white leading-none">
              {hud.score.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Right Controls: 3D/2D, Camera, Instant Replay, Audio, Reset */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!webglFailed && (
            <button
              type="button"
              onClick={handleToggleViewMode}
              title="Toggle 3D / 2D view (V)"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/60 cursor-pointer"
            >
              {activeViewMode === '3d' ? (
                <Box className="h-3.5 w-3.5 text-cyan-400" />
              ) : (
                <Layers className="h-3.5 w-3.5 text-violet-400" />
              )}
              <span>{activeViewMode.toUpperCase()}</span>
            </button>
          )}

          {activeViewMode === '3d' && (
            <button
              type="button"
              onClick={handleCycleCamera}
              title="Cycle 3D camera angle (C)"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-700/80 bg-[#080d18]/94 px-2.5 text-xs font-bold text-slate-200 transition hover:border-cyan-400/60 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">{activeCameraLabel}</span>
            </button>
          )}

          {hud.hasReplay && hud.phase === 'PLAYING' && !hud.isReplaying && (
            <button
              type="button"
              onClick={handleReplay}
              title="Watch last highlight volley replay"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/25 cursor-pointer"
            >
              <Film className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Replay</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => engineRef.current?.toggleSfx()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-[#080d18]/94 text-slate-200 transition hover:border-cyan-400/50 cursor-pointer"
            aria-label="Toggle sound"
          >
            {hud.sfxOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.restartStage()}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-[#080d18]/94 text-slate-200 transition hover:border-cyan-400/50 cursor-pointer"
            aria-label="Restart vault (R)"
            title="Restart vault (R)"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact Objectives & Status Strip (bottom-left during live play, hidden during replay) */}
      {hud.phase === 'PLAYING' && !hud.isReplaying && hud.objectives.length > 0 && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex flex-col gap-1 rounded-xl border border-slate-800/90 bg-[#080d18]/90 px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span style={{ color: hud.worldAccentHex }}>{hud.worldName}</span>
            <span>·</span>
            <span>{hud.formationLabel}</span>
          </div>
          {hud.objectives.map((obj) => (
            <div key={obj.id} className="flex items-center justify-between gap-4">
              <span className={obj.completed ? 'text-emerald-300 line-through' : 'text-slate-200'}>
                {obj.label}
              </span>
              <span className={`font-mono font-bold ${obj.completed ? 'text-emerald-400' : 'text-cyan-300'}`}>
                {Math.min(obj.currentValue, obj.targetValue)}/{obj.targetValue}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Replay Studio Bar (visible during replay playback or clip recording) */}
      {hud.isReplaying && (
        <ReplayControlBar
          feedback={feedback}
          onReplayAgain={handleReplay}
          onShare={handleShare}
          onSaveClip={handleSaveClip}
          onDone={() => {
            stopRecording();
            engineRef.current?.stopReplay();
          }}
          accent="cyan"
          shareLabel="Share Shot"
          doneLabel="Exit Replay"
        />
      )}

      {/* START MODAL */}
      {hud.phase === 'START' && !vaultMapOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-cyan-500/30 bg-[#0a1020]/96 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                <Sparkles className="h-3 w-3" />
                3D Glassy Crystal Vaults
              </span>
              <span className="font-mono text-xs text-slate-400">
                Best {hud.bestScore.toLocaleString()}
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white">
              PRISM BREAK
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Bank luminous energy orbs off Octagon, Hexagon, Diamond, Hourglass, and Shield walls across 4 Crystal Worlds. Multi-bank hits charge up to <span className="font-bold text-amber-300">×4 shatter power</span>.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-300">
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
                <p className="font-bold text-cyan-300">12 Vaults + Daily</p>
                <p className="mt-0.5 text-[11px] text-slate-400">4 Crystal Worlds, Apex Boss Cores & Endless generator.</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
                <p className="font-bold text-amber-300">Slow-Mo & Clips</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Replay winning bank volleys and save video clips.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Enter Vault {hud.stageCode}</span>
            </button>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVaultMapOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/60 cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5 text-cyan-400" />
                <span>Browse 12 Vaults</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startDailyVault()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-amber-400" />
                <span>Daily Vault</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR MODAL */}
      {hud.phase === 'STAGE_CLEAR' && !hud.isReplaying && !vaultMapOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-emerald-400/35 bg-[#0a1020]/96 p-5 sm:p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Trophy className="h-6 w-6" />
            </div>

            <p className="mt-3 font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">
              {hud.stageCode} · {hud.worldName}
            </p>
            <h2 className="mt-1 font-display text-2xl font-black text-white">
              {hud.vaultTitle} Shattered
            </h2>

            <div className="mt-2.5 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-5 w-5 ${
                    s <= hud.clearedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-xs">
              <div>
                <p className="text-[10px] uppercase text-slate-400">Score</p>
                <p className="font-mono text-sm font-black text-white">
                  {hud.score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Max Bank</p>
                <p className="font-mono text-sm font-black text-amber-300">
                  ×{hud.bestBankThisStage}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Rallies</p>
                <p className="font-mono text-sm font-black text-emerald-300">
                  {hud.paddleSaves}
                </p>
              </div>
            </div>

            {hud.hasReplay && (
              <ReplayActionGrid
                feedback={feedback}
                onReplay={handleReplay}
                onShare={handleShare}
                onSaveClip={handleSaveClip}
                accent="cyan"
                replayLabel="Replay Shot"
                shareLabel="Share"
                saveLabel="Save Clip"
              />
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setVaultMapOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-bold text-slate-200 transition hover:border-cyan-400/60 cursor-pointer"
              >
                <MapIcon className="h-4 w-4" />
                <span>Vaults</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.nextStage()}
                className="flex-1 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-emerald-300 cursor-pointer"
              >
                {hud.mode === 'DAILY' ? 'Play Campaign' : `Next Vault (${hud.stage + 1})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'GAME_OVER' && !hud.isReplaying && !vaultMapOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-rose-400/35 bg-[#0a1020]/96 p-5 sm:p-6 text-center shadow-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-rose-300">
              {hud.stageCode} · {hud.shapeLabel}
            </p>
            <h2 className="mt-1 font-display text-2xl font-black text-white">
              Out of Volleys
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              {hud.prismsLeft} crystal{hud.prismsLeft === 1 ? '' : 's'} survived. Aim off the upper side walls for ×3 and ×4 bank multipliers!
            </p>

            {hud.hasReplay && (
              <ReplayActionGrid
                feedback={feedback}
                onReplay={handleReplay}
                onShare={handleShare}
                onSaveClip={handleSaveClip}
                accent="amber"
                replayLabel="Replay Last"
                shareLabel="Share"
                saveLabel="Save Clip"
              />
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setVaultMapOpen(true)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-bold text-slate-200 transition hover:border-cyan-400/60 cursor-pointer"
              >
                <MapIcon className="h-4 w-4" />
                <span>Vaults</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartStage()}
                className="flex-1 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
              >
                Retry {hud.stageCode}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VAULT MAP / GENERATED STAGE BROWSER DRAWER */}
      {vaultMapOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#080d18]/98 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-black text-white">
                  Crystal Vault Generator
                </h2>
                <p className="text-xs text-slate-400">
                  Jump directly into any of the 12 curated procedural vaults, today&apos;s Daily Vault, or Endless Vaults (13+).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVaultMapOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close vault map"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-800/80 bg-slate-900/60 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.startDailyVault();
                  setVaultMapOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-amber-400" />
                <span>Play Today&apos;s Daily Vault</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.startEndlessFrom(13);
                  setVaultMapOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/15 px-3.5 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/25 cursor-pointer"
              >
                <InfinityIcon className="h-3.5 w-3.5 text-violet-400" />
                <span>Endless Vault #13+</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.startEndlessFrom(14 + Math.floor(Math.random() * 25));
                  setVaultMapOpen(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-cyan-400" />
                <span>Random Endless Seed</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {PRISM_WORLD_ORDER.map((worldId) => {
                const theme = PRISM_WORLD_THEMES[worldId];
                const vaults = PRISM_CAMPAIGN_CATALOG.filter((v) => v.worldId === worldId);
                return (
                  <div key={worldId}>
                    <div className="mb-2.5 flex items-baseline justify-between">
                      <h3
                        className="font-display text-sm font-black uppercase tracking-wider"
                        style={{ color: theme.accentHex }}
                      >
                        {theme.name}
                      </h3>
                      <span className="text-[11px] text-slate-400">{theme.tagline}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {vaults.map((v) => {
                        const isActive =
                          hud.mode === 'CAMPAIGN' && hud.stage === v.stageNum;
                        const isCleared = clearedStages.includes(v.stageNum);
                        return (
                          <button
                            key={v.stageNum}
                            type="button"
                            onClick={() => {
                              engineRef.current?.selectStage(v.stageNum, 'CAMPAIGN');
                              setVaultMapOpen(false);
                            }}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                              isActive
                                ? 'border-cyan-400 bg-cyan-500/15'
                                : 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className="font-mono text-xs font-black"
                                style={{ color: v.accentHex }}
                              >
                                {v.stageCode}
                              </span>
                              <div className="flex items-center gap-1">
                                {v.isBossVault && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                    <Crown className="h-2.5 w-2.5" />
                                    APEX
                                  </span>
                                )}
                                {isCleared && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-sm font-bold text-white">{v.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {v.shapeLabel} · {v.formationLabel}
                            </p>
                            <p className="mt-1.5 font-mono text-[10px] text-slate-500">
                              {v.prismCount} prisms · {v.maxShots} volleys
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
