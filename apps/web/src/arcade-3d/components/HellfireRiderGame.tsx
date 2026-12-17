import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Camera,
  Check,
  Film,
  Flame,
  Lock,
  Map as MapIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Share2,
  Shield,
  Skull,
  Square,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  Arcade3DStage,
  Arcade3DStageHandle,
  CameraPresetId,
} from './Arcade3DStage';
import { useStudioProject3D } from './Platform3DWrapper';
import { resolveHellfireWorldIndexOverride } from '../../services/studio-slot-runtime';
import { createHellfire3DAdapter, HELLFIRE_3D_PRESETS } from '../game/hellfire3DAdapter';
import { hellfireSound } from '../game/hellfireAudio';
import {
  HellfireHudSnapshot,
  HellfireMode,
  HellfireRiderEngine,
  loadHellfireStats,
} from '../game/hellfireEngine';
import { HELLFIRE_BIKE_ART_URL, HELLFIRE_HELMET_ART_URL } from '../game/hellfireSprites';
import { hellfireStageGenerator } from '../game/hellfireStageGenerator';
import {
  buildHellfireShareText,
  HELLFIRE_BIKE_SKINS,
  HELLFIRE_WORLDS,
  HellfireBikeSkinId,
  HellfireWorldId,
} from '../game/hellfireWorlds';
import { getDailyNumber, getTodayUTCDateString } from '../game/stageGenerator';
import { useReplayShare } from '../hooks/useReplayShare';

interface HellfireRiderGameProps {
  onBackToHub: () => void;
  initialMode?: HellfireMode;
  initialChallengeTarget?: number | null;
}

const INITIAL_DATE = getTodayUTCDateString();

const INITIAL_HUD: HellfireHudSnapshot = {
  status: 'TITLE_MENU',
  mode: 'campaign',
  worldId: 'highway',
  worldName: 'Midnight Highway',
  worldEmoji: '🛣️',
  worldsVisited: ['highway'],
  stageId: 'highway-1',
  stageCode: '1-1',
  stageTitle: 'Blazing Freeway',
  stageIndex: 1,
  stagesPerWorld: 3,
  objectives: [],
  sectorProgressPct: 0,
  skinId: 'classic',
  helmetEquipped: true,
  score: 0,
  distanceM: 0,
  speedKmh: 0,
  combo: 1,
  shields: 3,
  maxShields: 3,
  infernoPct: 30,
  overdriveActive: false,
  penanceReady: false,
  flipsTotal: 0,
  smashesTotal: 0,
  ringsTotal: 0,
  grazesTotal: 0,
  bossActive: false,
  bossName: 'Highway Warden',
  bossHp: 0,
  bossMaxHp: 4,
  bossesDefeated: 0,
  bestScore: 0,
  isNewBest: false,
  starsEarned: 0,
  dailyNumber: getDailyNumber(INITIAL_DATE),
  dailyDate: INITIAL_DATE,
  calloutText: 'Jump ramps, hold mid-air to backflip, and whip your Hellfire Chain!',
  challengeTarget: null,
  challengeBeaten: false,
};

export function HellfireRiderGame({
  onBackToHub,
  initialMode = 'campaign',
  initialChallengeTarget = null,
}: HellfireRiderGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stage3DRef = useRef<Arcade3DStageHandle | null>(null);
  const engineRef = useRef<HellfireRiderEngine | null>(null);
  const studio3D = useStudioProject3D();
  const studioWorldIdx = resolveHellfireWorldIndexOverride(studio3D?.studioProject ?? null);
  const initialWorldId =
    studioWorldIdx !== null
      ? HELLFIRE_WORLDS[Math.max(0, Math.min(HELLFIRE_WORLDS.length - 1, studioWorldIdx))]?.id ?? 'highway'
      : 'highway';

  const [hud, setHud] = useState<HellfireHudSnapshot>({
    ...INITIAL_HUD,
    mode: initialMode,
    challengeTarget: initialChallengeTarget,
  });
  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [camPreset, setCamPreset] = useState<CameraPresetId>('iso');
  const [openDrawer, setOpenDrawer] = useState<'none' | 'stages' | 'garage'>('none');
  const [muted, setMuted] = useState<boolean>(() => hellfireSound.isMuted());
  const [savedStats, setSavedStats] = useState(() => loadHellfireStats());

  const replayShare = useReplayShare();

  const adapter = useMemo(
    () =>
      createHellfire3DAdapter(() => {
        const eng = engineRef.current;
        return eng ? eng.get3DSnapshot() : null;
      }),
    []
  );

  // Precompute all 5 worlds × 3 procedural campaign stages for the Stages drawer
  const campaignWorlds = useMemo(
    () =>
      HELLFIRE_WORLDS.map((w) => ({
        world: w,
        stages: hellfireStageGenerator.generateWorldStages(w.id, 3),
      })),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new HellfireRiderEngine(
      canvas,
      (snap) => {
        setHud(snap);
        if (snap.status === 'SECTOR_CLEAR' || snap.status === 'GAME_OVER') {
          setSavedStats(loadHellfireStats());
        }
      },
      {
        initialMode,
        initialWorld: initialWorldId,
        challengeTarget: initialChallengeTarget,
      }
    );
    engineRef.current = engine;
    setEngineReady(true);

    const onResize = () => engine.resize();
    const onVisibility = () => {
      if (document.hidden && engine.getStatus() === 'PLAYING') {
        engine.pause();
      }
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      setEngineReady(false);
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialChallengeTarget, initialMode, initialWorldId]);

  useEffect(() => {
    engineRef.current?.setRender2DEnabled(viewMode === '2d');
  }, [viewMode]);

  const cycleCamera = useCallback(() => {
    setCamPreset((prev) => (prev === 'iso' ? 'drama' : prev === 'drama' ? 'top' : 'iso'));
  }, []);

  const toggleMute = useCallback(() => {
    const next = !hellfireSound.isMuted();
    hellfireSound.setMuted(next);
    setMuted(next);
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
      `hellfire-rider-${hud.stageId}-${hud.skinId}.webm`,
      audioStream,
      60
    );
  }, [hud.skinId, hud.stageId, replayShare, viewMode]);

  const handleShareRun = useCallback(() => {
    const shareText = buildHellfireShareText({
      mode: hud.mode,
      dailyNumber: hud.dailyNumber,
      worldName: `${hud.worldName} (${hud.stageCode})`,
      worldsVisited: hud.worldsVisited,
      score: hud.score,
      distanceM: hud.distanceM,
      flips: hud.flipsTotal,
      smashes: hud.smashesTotal,
      grazes: hud.grazesTotal,
      bossesDefeated: hud.bossesDefeated,
      stars: Math.max(1, hud.starsEarned),
    });
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/arcade/hellfire-rider?challenge=${hud.score}&mode=${hud.mode}`
        : 'https://play.gamepad.win/arcade/hellfire-rider';
    void replayShare.share({
      title: `Hellfire Rider — ${hud.score.toLocaleString()} pts`,
      text: shareText,
      url,
      clipboardText: shareText,
    });
  }, [hud, replayShare]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Escape') {
        if (openDrawer !== 'none') {
          setOpenDrawer('none');
          return;
        }
        if (hud.status === 'PLAYING') {
          engine.pause();
        } else if (hud.status === 'PAUSED') {
          engine.resume();
        }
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
      if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (openDrawer !== 'none') return;

      if (e.code === 'KeyP') {
        if (hud.status === 'PLAYING') engine.pause();
        else if (hud.status === 'PAUSED') engine.resume();
        return;
      }

      if (e.code === 'KeyR' && hud.status !== 'TITLE_MENU') {
        e.preventDefault();
        hellfireSound.unlock();
        engine.startRun(hud.mode, hud.worldId, hud.stageIndex);
        return;
      }

      if (e.code === 'Enter') {
        if (hud.status === 'TITLE_MENU' || hud.status === 'GAME_OVER') {
          e.preventDefault();
          hellfireSound.unlock();
          engine.startRun(hud.mode, hud.worldId, hud.stageIndex);
        } else if (hud.status === 'SECTOR_CLEAR') {
          e.preventDefault();
          hellfireSound.unlock();
          engine.advanceToNextCampaignStage();
        } else if (hud.status === 'PAUSED') {
          e.preventDefault();
          engine.resume();
        }
        return;
      }

      if (hud.status !== 'PLAYING') return;

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        engine.setJumpPressed(true);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.setDivePressed(true);
      } else if (
        e.code === 'Space' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyD' ||
        e.code === 'KeyX'
      ) {
        e.preventDefault();
        if (!e.repeat) engine.triggerChainWhip();
      } else if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        engine.triggerPenanceOverdrive();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.setJumpPressed(false);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.setDivePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    cycleCamera,
    hud.mode,
    hud.stageIndex,
    hud.status,
    hud.worldId,
    openDrawer,
    toggleMute,
    viewMode,
  ]);

  // Direct stage pointer/touch handler (works identically across 3D & 2D canvases)
  const handleStagePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const engine = engineRef.current;
    if (!engine || hud.status !== 'PLAYING') return;
    hellfireSound.unlock();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.48) {
      engine.setJumpPressed(true);
    } else {
      engine.triggerChainWhip();
    }
  };

  const handleStagePointerUp = () => {
    engineRef.current?.setJumpPressed(false);
    engineRef.current?.setDivePressed(false);
  };

  const handleStart = (mode?: HellfireMode, worldId?: HellfireWorldId, stageIdx?: number) => {
    hellfireSound.unlock();
    setOpenDrawer('none');
    engineRef.current?.startRun(mode ?? hud.mode, worldId, stageIdx);
  };

  const handleSelectSkin = (skinId: HellfireBikeSkinId) => {
    hellfireSound.unlock();
    engineRef.current?.setBikeSkin(skinId);
    setSavedStats(loadHellfireStats());
  };

  const handleToggleHelmet = () => {
    hellfireSound.unlock();
    engineRef.current?.setHelmetEquipped(!hud.helmetEquipped);
    setSavedStats(loadHellfireStats());
  };

  const activePresetLabel =
    HELLFIRE_3D_PRESETS.find((p) => p.id === camPreset)?.label ?? 'Side 3D';

  const totalStarsEarned = useMemo(
    () => Object.values(savedStats.stageStars).reduce((acc, s) => acc + (s || 0), 0),
    [savedStats.stageStars]
  );

  return (
    <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#06070D] text-slate-100 select-none">
      {/* Compact Single-Row Top Bar */}
      <header className="z-30 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#080A12] px-2.5 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-100 transition hover:border-orange-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-orange-400" />
            <span>Games</span>
          </button>
          <span className="hidden font-display text-xs font-black tracking-tight text-white md:inline whitespace-nowrap shrink-0">
            HELLFIRE RIDER
          </span>
          <span className="hidden text-slate-600 lg:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden text-xs font-semibold text-orange-300 lg:inline whitespace-nowrap truncate">
            {hud.stageCode} {hud.stageTitle}
          </span>
        </div>

        {/* Unboxed Tabular Telemetry */}
        <div className="flex items-center gap-2.5 sm:gap-4 font-mono text-xs tabular-nums shrink-0">
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">PTS</span>
            <span className="font-bold text-white">{hud.score.toLocaleString()}</span>
          </div>
          <div className="hidden items-baseline gap-1 sm:flex">
            <span className="text-[10px] text-slate-400">DST</span>
            <span className="font-bold text-amber-300">{hud.distanceM}m</span>
          </div>
          <div className="hidden items-baseline gap-1 md:flex">
            <span className="text-[10px] text-slate-400">CMB</span>
            <span className="font-bold text-cyan-300">×{hud.combo}</span>
          </div>
          <div className="flex items-center gap-0.5" title="Shields">
            {Array.from({ length: hud.maxShields }).map((_, idx) => (
              <Shield
                key={idx}
                className={`h-3.5 w-3.5 ${
                  idx < hud.shields
                    ? 'fill-orange-400 text-orange-300'
                    : 'text-slate-700'
                }`}
              />
            ))}
          </div>
          <div className="flex items-baseline gap-1" title="Inferno Penance Gauge">
            <Flame
              className={`h-3.5 w-3.5 ${
                hud.penanceReady
                  ? 'text-cyan-300'
                  : hud.overdriveActive
                    ? 'text-cyan-400'
                    : 'text-orange-400'
              }`}
            />
            <span
              className={`font-bold ${
                hud.penanceReady || hud.overdriveActive ? 'text-cyan-300' : 'text-orange-300'
              }`}
            >
              {Math.round(hud.infernoPct)}%
            </span>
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

          {/* Worlds & 15 Stages Drawer */}
          <button
            type="button"
            onClick={() => setOpenDrawer((d) => (d === 'stages' ? 'none' : 'stages'))}
            title="Select World & Stage (15 Stages + Daily + Endless)"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              openDrawer === 'stages'
                ? 'border-orange-400 bg-orange-950 text-orange-200'
                : 'border-white/15 bg-slate-900 text-slate-200 hover:border-orange-400/60'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 text-orange-400" />
            <span className="hidden md:inline">Worlds</span>
          </button>

          {/* Chopper & Skull Helmet Garage */}
          <button
            type="button"
            onClick={() => setOpenDrawer((d) => (d === 'garage' ? 'none' : 'garage'))}
            title="Hellcycle & Flaming Skull Helmet Garage"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              openDrawer === 'garage'
                ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                : 'border-white/15 bg-slate-900 text-slate-200 hover:border-emerald-400/60'
            }`}
          >
            <Skull className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden md:inline">Garage</span>
          </button>

          {/* Record / Save .webm Clip */}
          <button
            type="button"
            onClick={toggleRecordClip}
            title={
              replayShare.isRecording
                ? 'Stop & Save .webm Clip'
                : 'Record Highlight Clip (.webm)'
            }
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

          {/* Pause / Resume */}
          {hud.status === 'PLAYING' || hud.status === 'PAUSED' ? (
            <button
              type="button"
              onClick={() =>
                hud.status === 'PLAYING'
                  ? engineRef.current?.pause()
                  : engineRef.current?.resume()
              }
              aria-label={hud.status === 'PLAYING' ? 'Pause Game' : 'Resume Game'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-100 transition hover:border-orange-400/70 shrink-0 cursor-pointer"
            >
              {hud.status === 'PLAYING' ? (
                <Pause className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Play className="h-3.5 w-3.5 text-emerald-400" />
              )}
            </button>
          ) : null}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Enable Sound' : 'Mute Sound'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-100 transition hover:border-orange-400/70 shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-orange-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
            title="Restart Stage (R)"
            className="flex h-8 w-8 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 sm:px-2.5 text-xs font-bold text-slate-100 transition hover:border-orange-400/70 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-orange-400" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* Main Edge-to-Edge Stage */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#06070D]">
        {/* 2D Physics + Custom Sprite Pipeline Canvas */}
        <canvas
          ref={canvasRef}
          onPointerDown={viewMode === '2d' ? handleStagePointerDown : undefined}
          onPointerUp={viewMode === '2d' ? handleStagePointerUp : undefined}
          onPointerCancel={viewMode === '2d' ? handleStagePointerUp : undefined}
          onPointerLeave={viewMode === '2d' ? handleStagePointerUp : undefined}
          className={
            viewMode === '2d'
              ? 'block h-full w-full cursor-pointer touch-none'
              : 'pointer-events-none absolute inset-0 h-full w-full opacity-0'
          }
          aria-label="Hellfire Rider 2D action canvas"
        />

        {/* 3D Glassy WebGL Stage */}
        {viewMode === '3d' && engineReady ? (
          <div className="absolute inset-0 z-10 h-full w-full">
            <Arcade3DStage
              ref={stage3DRef}
              adapter={adapter}
              presets={HELLFIRE_3D_PRESETS}
              activePreset={camPreset}
              fitAspect={1.65}
              shadowBounds={24}
              bloom={{ strength: 0.22, radius: 0.26, threshold: 1.18 }}
              onWebGLUnavailable={() => setViewMode('2d')}
              onPointerDown={handleStagePointerDown}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
            />
          </div>
        ) : null}

        {/* Live Gameplay HUD Overlay (Zero backdrop-blur over WebGL) */}
        {hud.status === 'PLAYING' && openDrawer === 'none' ? (
          <>
            {/* Top-Left Stage Progress & Objectives / World Boss HP */}
            <div className="pointer-events-none absolute top-3 left-3 z-20 flex max-w-xs flex-col gap-1.5">
              {hud.bossActive ? (
                <div className="rounded-xl border border-rose-500/60 bg-[#12070D]/92 px-3 py-2 shadow-lg">
                  <div className="flex items-center justify-between gap-3 text-[11px] font-black text-rose-300">
                    <span>BOSS · {hud.bossName.toUpperCase()}</span>
                    <span className="font-mono tabular-nums">
                      {hud.bossHp}/{hud.bossMaxHp} HP
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-48 overflow-hidden rounded-full bg-rose-950">
                    <div
                      className="h-full bg-rose-400 transition-all duration-150"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-white/12 bg-[#080B14]/88 px-3 py-2">
                  <div className="flex items-center justify-between gap-3 text-[11px] font-bold text-slate-200">
                    <span>
                      {hud.mode === 'daily'
                        ? `Daily #${hud.dailyNumber}`
                        : hud.mode === 'endless'
                          ? `Endless · ${hud.worldName}`
                          : `${hud.stageCode} · ${hud.worldName}`}
                    </span>
                    <span className="font-mono text-orange-300 tabular-nums">
                      {Math.round(hud.sectorProgressPct)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-44 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-orange-400 transition-all duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, hud.sectorProgressPct))}%` }}
                    />
                  </div>
                  {hud.objectives.length > 0 ? (
                    <div className="mt-1.5 flex flex-col gap-0.5 text-[10px]">
                      {hud.objectives.map((obj) => (
                        <div
                          key={obj.id}
                          className={`flex items-center justify-between gap-2 ${
                            obj.completed ? 'text-emerald-300' : 'text-slate-300'
                          }`}
                        >
                          <span className="truncate">
                            {obj.completed ? '✓ ' : '· '}
                            {obj.label}
                          </span>
                          <span className="font-mono tabular-nums">
                            {obj.currentValue}/{obj.targetValue}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Top-Center Overdrive / Callout Banner */}
            <div className="pointer-events-none absolute top-3 left-0 right-0 z-20 flex flex-col items-center gap-1.5">
              {hud.overdriveActive ? (
                <div className="rounded-md border border-cyan-400/75 bg-[#061826]/92 px-3 py-0.5 font-mono text-[11px] font-black tracking-widest text-cyan-300">
                  BLUE-FLAME PENANCE OVERDRIVE · 2× SCORE
                </div>
              ) : null}
              {viewMode === '3d' && hud.calloutText ? (
                <div className="max-w-md truncate rounded-lg border border-white/12 bg-[#080B14]/88 px-3 py-1 text-xs font-semibold text-amber-200">
                  {hud.calloutText}
                </div>
              ) : null}
            </div>

            {/* Bottom Controls + Penance Overdrive Trigger */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-end justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    hellfireSound.unlock();
                    engineRef.current?.setJumpPressed(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setJumpPressed(false);
                  }}
                  onPointerLeave={() => engineRef.current?.setJumpPressed(false)}
                  onPointerCancel={() => engineRef.current?.setJumpPressed(false)}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/55 bg-[#241608]/92 px-3.5 text-xs font-black text-amber-200 active:scale-95 active:bg-amber-900 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                  <span>Jump / Flip</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDivePressed(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.setDivePressed(false);
                  }}
                  onPointerLeave={() => engineRef.current?.setDivePressed(false)}
                  onPointerCancel={() => engineRef.current?.setDivePressed(false)}
                  className="hidden h-11 items-center gap-1 rounded-xl border border-white/15 bg-[#0B101D]/88 px-3 text-xs font-bold text-slate-200 active:scale-95 sm:flex cursor-pointer"
                >
                  <ArrowDown className="h-4 w-4 text-slate-400" />
                  <span>Dive</span>
                </button>
              </div>

              {hud.penanceReady ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    hellfireSound.unlock();
                    engineRef.current?.triggerPenanceOverdrive();
                  }}
                  className="pointer-events-auto flex h-12 items-center gap-2 rounded-xl border-2 border-cyan-300 bg-cyan-500 px-5 text-xs sm:text-sm font-black tracking-wide text-slate-950 shadow-xl transition hover:bg-cyan-400 active:scale-95 cursor-pointer"
                >
                  <Zap className="h-4 w-4 fill-slate-950" />
                  <span>PENANCE OVERDRIVE (E)</span>
                </button>
              ) : (
                <div className="hidden rounded-lg border border-white/10 bg-[#080B14]/85 px-3 py-1 text-[11px] text-slate-300 lg:block">
                  W / Up Jump &amp; Backflip · Space / D Chain Whip · E Penance · C Cam · V 3D/2D
                </div>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  hellfireSound.unlock();
                  engineRef.current?.triggerChainWhip();
                }}
                className="pointer-events-auto flex h-11 items-center gap-1.5 rounded-xl border border-orange-400/65 bg-[#2A1108]/92 px-4 text-xs font-black text-orange-200 active:scale-95 active:bg-orange-900 cursor-pointer"
              >
                <Flame className="h-4 w-4 text-orange-400" />
                <span>Chain Whip</span>
              </button>
            </div>
          </>
        ) : null}

        {/* WORLDS & 15 STAGES DRAWER */}
        {openDrawer === 'stages' ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05060B]/88 p-3">
            <div className="flex max-h-[92%] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-orange-400/35 bg-[#0C101C] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">
                    5 Worlds · 15 Procedural Stages · Daily &amp; Endless
                  </h2>
                  <p className="text-xs text-slate-400">
                    Campaign Stars: <strong className="text-amber-300">{totalStarsEarned} / 45 ★</strong> · Stage 3 of each world features a World Boss showdown.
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

              <div className="flex flex-col gap-3 overflow-y-auto p-4">
                {/* Daily & Endless Quick Launch */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleStart('daily', 'highway', 1)}
                    className="flex flex-col rounded-xl border border-cyan-400/40 bg-cyan-950/35 p-3 text-left transition hover:border-cyan-400 cursor-pointer"
                  >
                    <span className="font-mono text-[11px] font-bold text-cyan-300">
                      DAILY SEED #{hud.dailyNumber} · {hud.dailyDate}
                    </span>
                    <span className="mt-0.5 font-display text-sm font-black text-white">
                      Launch Daily Hellride
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Identical deterministic seed across all 5 worlds for every player today.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStart('endless', hud.worldId, 1)}
                    className="flex flex-col rounded-xl border border-rose-400/40 bg-rose-950/35 p-3 text-left transition hover:border-rose-400 cursor-pointer"
                  >
                    <span className="font-mono text-[11px] font-bold text-rose-300">
                      ENDLESS HELLRIDE
                    </span>
                    <span className="mt-0.5 font-display text-sm font-black text-white">
                      Infinite Multi-World Loop
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Lap-scaling speed, denser ambushes, and recurring World Bosses.
                    </span>
                  </button>
                </div>

                {/* 5 Campaign Worlds × 3 Stages */}
                {campaignWorlds.map(({ world, stages }) => (
                  <div
                    key={world.id}
                    className="rounded-xl border border-white/10 bg-[#121726] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: world.accentHex }}
                          />
                          <h3 className="font-display text-sm font-black text-white">
                            World {world.order}: {world.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">{world.tagline}</p>
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {stages.map((st) => {
                        const earned = savedStats.stageStars[st.stageId] ?? 0;
                        const active =
                          hud.mode === 'campaign' &&
                          hud.worldId === world.id &&
                          hud.stageIndex === st.stageIndex;
                        return (
                          <button
                            key={st.stageId}
                            type="button"
                            onClick={() => handleStart('campaign', world.id, st.stageIndex)}
                            className={`flex flex-col rounded-lg border p-2.5 text-left transition cursor-pointer ${
                              active
                                ? 'border-orange-400 bg-orange-950/45'
                                : 'border-white/10 bg-[#0B0F1B] hover:border-orange-400/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[11px] font-bold text-orange-300">
                                {st.stageCode} {st.hasBoss ? '· BOSS' : ''}
                              </span>
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3].map((n) => (
                                  <Star
                                    key={n}
                                    className={`h-3 w-3 ${
                                      n <= earned
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-700'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <div className="mt-1 truncate text-xs font-bold text-white">
                              {st.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* CHOPPER & FLAMING SKULL HELMET GARAGE DRAWER */}
        {openDrawer === 'garage' ? (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#05060B]/88 p-3">
            <div className="flex max-h-[92%] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-emerald-400/40 bg-[#0C101C] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">
                    Hellcycle &amp; Skull Helmet Garage
                  </h2>
                  <p className="text-xs text-slate-400">
                    Best Score: <strong className="text-amber-300">{savedStats.bestScore.toLocaleString()}</strong> · Bosses Banished:{' '}
                    <strong className="text-rose-300">{savedStats.bossesDefeated}</strong>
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

              <div className="flex flex-col gap-3 overflow-y-auto p-4">
                {/* Toggleable Emerald Flaming Skull Helmet */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={HELLFIRE_HELMET_ART_URL}
                      alt="Emerald Flaming Skull Helmet"
                      className="h-12 w-12 shrink-0 rounded-lg border border-emerald-400/40 object-cover bg-black"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-black text-white">
                        Emerald Flaming Skull Helmet
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Equip the cursed emerald flame skull visor in both 3D &amp; 2D modes.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleHelmet}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-black transition shrink-0 cursor-pointer ${
                      hud.helmetEquipped
                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                        : 'border-white/20 bg-slate-900 text-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    {hud.helmetEquipped ? 'Equipped' : 'Equip'}
                  </button>
                </div>

                {/* 4 Chopper Skins */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {HELLFIRE_BIKE_SKINS.map((skin) => {
                    const unlocked = skin.isUnlocked(savedStats);
                    const active = hud.skinId === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => handleSelectSkin(skin.id)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-orange-400 bg-orange-950/45'
                            : unlocked
                              ? 'border-white/12 bg-[#121726] hover:border-orange-400/60 cursor-pointer'
                              : 'border-white/5 bg-[#0D111C] opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20"
                          style={{
                            background: `radial-gradient(circle at 35% 30%, ${skin.cGold}, ${skin.cMid} 58%, ${skin.cDeep})`,
                          }}
                        >
                          {unlocked ? (
                            <Flame className="h-5 w-5 text-slate-950" />
                          ) : (
                            <Lock className="h-4 w-4 text-slate-950" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-display text-sm font-black text-white">
                              {skin.name}
                            </span>
                            {active ? (
                              <Check className="h-4 w-4 shrink-0 text-orange-300" />
                            ) : !unlocked ? (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                            ) : null}
                          </div>
                          <p className="truncate text-[11px] text-slate-400">
                            {unlocked ? skin.tagline : skin.unlockLabel}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* TITLE / MODE SELECT MODAL */}
        {hud.status === 'TITLE_MENU' && openDrawer === 'none' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060B]/80 p-2 sm:p-3">
            <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-orange-400/45 bg-[#0C101C] text-center shadow-2xl">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
                <div className="mx-auto flex items-center justify-center gap-3">
                  <img
                    src={HELLFIRE_BIKE_ART_URL}
                    alt="Hellfire Skeletal Chopper"
                    className="h-14 w-14 rounded-xl border border-orange-400/45 object-cover bg-black"
                  />
                  <img
                    src={HELLFIRE_HELMET_ART_URL}
                    alt="Emerald Flaming Skull Helmet"
                    className="h-14 w-14 rounded-xl border border-emerald-400/45 object-cover bg-black"
                  />
                </div>
                <p className="mt-2.5 text-xs font-semibold text-orange-300">
                  3D Glassy Stunt Action · 5 Worlds · 15 Stages &amp; World Bosses
                </p>
                <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-white">
                  Hellfire Rider
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-300">
                  Ride a flaming skeletal chopper across 5 supernatural worlds, pull 360° backflips, shatter obsidian glass walls with your Hellfire Chain, deflect Boss fireballs, and unleash Penance Overdrive.
                </p>

                {/* Mode Selector */}
                <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#080B14] p-1">
                  {(
                    [
                      { id: 'campaign', label: '15-Stage Campaign' },
                      { id: 'daily', label: `Daily #${hud.dailyNumber}` },
                      { id: 'endless', label: 'Endless' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => engineRef.current?.setMode(m.id)}
                      className={`rounded-lg py-2 text-xs font-black transition cursor-pointer ${
                        hud.mode === m.id
                          ? 'bg-orange-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-left text-xs">
                  <div>
                    <p className="font-bold text-amber-300">Jump &amp; Backflip</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Hold W / Up or left half of screen to spin 360° flips.
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-orange-300">Chain Whip</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Space / D or right tap to smash bikers, glass &amp; grapple hooks.
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-cyan-300">Penance Overdrive</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Press E / Shift at 100% Inferno for slow-mo Blue-Flame surge.
                    </p>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2 border-t border-white/10 bg-[#0C101C]/95 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
                  className="flex-1 rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-orange-400 active:scale-[0.98] cursor-pointer"
                >
                  {hud.mode === 'daily'
                    ? `Ignite Daily #${hud.dailyNumber}`
                    : hud.mode === 'endless'
                      ? 'Ignite Endless Hellride'
                      : `Ignite ${hud.stageCode}: ${hud.stageTitle}`}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenDrawer('stages')}
                  className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-3 text-xs font-bold text-slate-200 hover:border-orange-400/70 cursor-pointer"
                >
                  Worlds
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* PAUSE MODAL */}
        {hud.status === 'PAUSED' && openDrawer === 'none' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060B]/82 p-3">
            <div className="max-h-full w-full max-w-sm overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-orange-400/40 bg-[#0C101C] p-5 text-center shadow-2xl">
              <p className="text-xs font-bold text-orange-300">
                {hud.stageCode} · {hud.worldName}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">Paused</h2>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.resume()}
                  className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-black text-slate-950 hover:bg-orange-400 cursor-pointer"
                >
                  Resume Ride
                </button>
                <button
                  type="button"
                  onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
                  className="w-full rounded-xl border border-white/15 bg-slate-900 py-2.5 text-xs font-bold text-slate-200 hover:border-orange-400/60 cursor-pointer"
                >
                  Restart Stage
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 py-2.5 text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                >
                  Title &amp; Mode Select
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* SECTOR / STAGE CLEAR MODAL */}
        {hud.status === 'SECTOR_CLEAR' && openDrawer === 'none' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060B]/82 p-2 sm:p-3">
            <div className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-emerald-400/45 bg-[#0C101C] text-center shadow-2xl">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
                <p className="text-xs font-bold text-emerald-300">
                  {hud.stageCode} · {hud.worldName} Cleared!
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white">
                  {hud.stageTitle}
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

                <div className="mt-4 grid grid-cols-4 gap-2 border-t border-white/10 pt-3 font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-400">SCORE</div>
                    <div className="mt-0.5 text-sm font-black text-white">
                      {hud.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">SMASH</div>
                    <div className="mt-0.5 text-sm font-black text-orange-300">
                      {hud.smashesTotal}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">FLIPS</div>
                    <div className="mt-0.5 text-sm font-black text-amber-300">
                      {hud.flipsTotal}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">GRAZE</div>
                    <div className="mt-0.5 text-sm font-black text-cyan-300">
                      {hud.grazesTotal}
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex flex-col gap-2 border-t border-white/10 bg-[#0C101C]/95 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => {
                    hellfireSound.unlock();
                    engineRef.current?.advanceToNextCampaignStage();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-orange-400 cursor-pointer"
                >
                  <span>Next Stage</span>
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
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3 py-2 text-xs font-bold text-emerald-200 hover:border-emerald-400 cursor-pointer"
                  >
                    <Skull className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Garage</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* GAME OVER MODAL */}
        {hud.status === 'GAME_OVER' && openDrawer === 'none' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060B]/84 p-2 sm:p-3">
            <div className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-rose-400/45 bg-[#0C101C] text-center shadow-2xl">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
                <p className="text-xs font-bold text-rose-300">
                  {hud.isNewBest ? 'NEW PERSONAL BEST · ' : ''}
                  {hud.worldName} ({hud.stageCode})
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-black text-white">
                  Wrecked on the Hellroad
                </h2>
                <p className="mt-1.5 text-xs text-slate-400">
                  Whip your Hellfire Chain (Space / D) to smash bikers, shatter glass walls, latch grapple hooks, and deflect Boss fireballs!
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 font-mono tabular-nums">
                  <div>
                    <div className="text-[10px] text-slate-400">SCORE</div>
                    <div className="mt-0.5 text-base font-black text-white">
                      {hud.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">DISTANCE</div>
                    <div className="mt-0.5 text-base font-black text-amber-300">
                      {hud.distanceM}m
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">BEST</div>
                    <div className="mt-0.5 text-base font-black text-cyan-300">
                      {hud.bestScore.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex flex-col gap-2 border-t border-white/10 bg-[#0C101C]/95 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-orange-400 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Ride Again</span>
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
                    <span>{replayShare.feedback === 'COPIED' ? 'Copied' : 'Share Challenge'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenDrawer('stages')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-orange-400/70 cursor-pointer"
                  >
                    <MapIcon className="h-3.5 w-3.5 text-orange-400" />
                    <span>Worlds</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
