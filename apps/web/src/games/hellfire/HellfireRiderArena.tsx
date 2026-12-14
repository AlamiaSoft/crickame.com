import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  Lock,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Skull,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import '../../ui/luminous-primitives/luminous-primitives.css';
import { adultSound, AUDIO_SETTINGS_EVENT } from '@crickiq/game-engine';
import { renderLuminousRatingStars } from '../../ui/luminous-primitives';
import { bindFullscreenButton } from '../../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../../services/score-reporter';
import { soundEngine } from './hellfire-audio';
import { HELLFIRE_BIKE_ART_URL, HELLFIRE_HELMET_ART_URL } from './hellfireSprites';
import {
  HellfireRiderEngine,
  loadHellfireStats,
  type HellfireHudSnapshot,
  type HellfireMode,
  type HellfireSavedStats,
} from './hellfireEngine';
import { hellfireStageGenerator } from './hellfireStageGenerator';
import {
  buildHellfireShareText,
  getHellfireWorld,
  getNextHellfireWorld,
  HELLFIRE_BIKE_SKINS,
  HELLFIRE_WORLDS,
  type HellfireBikeSkinId,
  type HellfireWorldId,
} from './hellfireWorlds';
import { getDailyNumber, getTodayUTCDateString } from './hellfire-prng';

interface HellfireRiderArenaProps {
  onBack: () => void;
  initialChallengeTarget?: number | null;
  initialMode?: HellfireMode;
}

const STAGES_PER_WORLD = 3;

function buildInitialHud(
  initialMode: HellfireMode,
  challengeTarget: number | null,
): HellfireHudSnapshot {
  const stats = loadHellfireStats();
  const world = getHellfireWorld('highway');
  const stage = hellfireStageGenerator.generateStage('highway', 1, {
    stagesPerWorld: STAGES_PER_WORLD,
  });
  return {
    status: 'TITLE_MENU',
    mode: initialMode,
    worldId: world.id,
    worldName: world.name,
    worldEmoji: world.emoji,
    worldsVisited: [world.id],
    stageId: stage.stageId,
    stageCode: stage.stageCode,
    stageTitle: stage.title,
    stageIndex: stage.stageIndex,
    stagesPerWorld: stage.stagesPerWorld,
    objectives: stage.objectives,
    sectorProgressPct: 0,
    skinId: stats.selectedSkin,
    helmetEquipped: stats.helmetEquipped,
    score: 0,
    distanceM: 0,
    speedKmh: 186,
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
    bossName: stage.bossName,
    bossHp: Math.max(3, stage.bossHp),
    bossMaxHp: Math.max(3, stage.bossHp),
    bossesDefeated: 0,
    bestScore: stats.bestScore,
    isNewBest: false,
    starsEarned: 1,
    dailyNumber: getDailyNumber(getTodayUTCDateString()),
    dailyDate: getTodayUTCDateString(),
    calloutText: 'Jump ramps, hold mid-air to backflip, and whip your Hellfire Chain at rival bikers & leapers!',
    challengeTarget,
    challengeBeaten: false,
  };
}

export const HellfireRiderArena: React.FC<HellfireRiderArenaProps> = ({
  onBack,
  initialChallengeTarget = null,
  initialMode = 'daily',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HellfireRiderEngine | null>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement | null>(null);
  const scoreSyncRef = useRef<HTMLDivElement | null>(null);
  const runStartMsRef = useRef<number>(Date.now());
  const prevStatusRef = useRef<HellfireHudSnapshot['status']>('TITLE_MENU');

  const [hud, setHud] = useState<HellfireHudSnapshot>(() =>
    buildInitialHud(initialMode, initialChallengeTarget),
  );
  const [selectedMode, setSelectedMode] = useState<HellfireMode>(initialMode);
  const [selectedWorld, setSelectedWorld] = useState<HellfireWorldId>('highway');
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(1);
  const [savedStats, setSavedStats] = useState<HellfireSavedStats>(() => loadHellfireStats());
  const [muted, setMuted] = useState<boolean>(() => {
    const initialMuted = adultSound.isMuted();
    soundEngine.setMuted(initialMuted);
    return initialMuted;
  });
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const starsSvg = useMemo(
    () => renderLuminousRatingStars(hud.starsEarned, 3, `hf-stars-${hud.status}-${hud.score}`, true),
    [hud.starsEarned, hud.score, hud.status],
  );

  // Procedurally generated stages for the selected world via reusable OOP StageGenerator
  const worldStages = useMemo(
    () => hellfireStageGenerator.generateWorldStages(selectedWorld, STAGES_PER_WORLD),
    [selectedWorld],
  );
  const selectedStageBlueprint =
    worldStages[Math.max(0, Math.min(worldStages.length - 1, selectedStageIndex - 1))] ?? worldStages[0];

  // Refresh saved stats & sync tracked score telemetry on run start/completion
  useEffect(() => {
    if (hud.status === 'TITLE_MENU' || hud.status === 'SECTOR_CLEAR' || hud.status === 'GAME_OVER') {
      setSavedStats(loadHellfireStats());
    }

    const prev = prevStatusRef.current;
    prevStatusRef.current = hud.status;

    if (hud.status === 'PLAYING' && prev !== 'PLAYING' && prev !== 'PAUSED') {
      runStartMsRef.current = Date.now();
      if (scoreSyncRef.current) scoreSyncRef.current.innerHTML = '';
      void startTrackedGameRun('hellfire-rider', hud.mode === 'daily' ? 'daily' : 'arcade');
    } else if (
      (hud.status === 'SECTOR_CLEAR' || hud.status === 'GAME_OVER') &&
      (prev === 'PLAYING' || prev === 'PAUSED')
    ) {
      const durationSeconds = Math.max(1, Math.round((Date.now() - runStartMsRef.current) / 1000));
      void reportGameScore({
        gameId: 'hellfire-rider',
        rawScore: hud.score,
        won: hud.status === 'SECTOR_CLEAR' || hud.bossesDefeated > 0,
        mode: hud.mode === 'daily' ? 'daily' : 'arcade',
        durationSeconds,
        idempotencyKey: `hellfire-${hud.mode}-${hud.stageId}-${Date.now()}`,
        mountEl: scoreSyncRef.current ?? undefined,
      });
    }
  }, [hud.status, hud.score, hud.mode, hud.stageId, hud.bossesDefeated]);

  useEffect(() => {
    bindFullscreenButton(fullscreenBtnRef.current, {
      targetEl: document.documentElement,
    });
    const syncMute = () => {
      const m = adultSound.isMuted();
      soundEngine.setMuted(m);
      setMuted(m);
    };
    window.addEventListener(AUDIO_SETTINGS_EVENT, syncMute);
    return () => window.removeEventListener(AUDIO_SETTINGS_EVENT, syncMute);
  }, []);

  // Mount & manage HellfireRiderEngine lifecycle
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new HellfireRiderEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      {
        initialMode,
        initialWorld: 'highway',
        challengeTarget: initialChallengeTarget,
      },
    );
    engineRef.current = engine;

    if (typeof window !== 'undefined' && window.matchMedia) {
      engine.setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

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
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialChallengeTarget, initialMode]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    soundEngine.setMuted(next);
    adultSound.setMuted(next);
    setMuted(next);
  }, [muted]);

  const handleStart = useCallback(
    (
      mode: HellfireMode = selectedMode,
      worldId: HellfireWorldId = selectedWorld,
      stageIdx: number = selectedStageIndex,
    ) => {
      soundEngine.unlock();
      setCopiedShare(false);
      const targetWorld = mode === 'daily' ? 'highway' : worldId;
      const targetStage = mode === 'campaign' ? stageIdx : 1;
      engineRef.current?.startRun(mode, targetWorld, targetStage);
    },
    [selectedMode, selectedStageIndex, selectedWorld],
  );

  const handleAdvanceNextStage = useCallback(() => {
    soundEngine.unlock();
    setCopiedShare(false);
    if (hud.stageIndex < hud.stagesPerWorld) {
      setSelectedWorld(hud.worldId);
      setSelectedStageIndex(hud.stageIndex + 1);
    } else {
      const nextW = getNextHellfireWorld(hud.worldId);
      setSelectedWorld(nextW.id);
      setSelectedStageIndex(1);
    }
    setSelectedMode('campaign');
    engineRef.current?.advanceToNextCampaignStage();
  }, [hud.stageIndex, hud.stagesPerWorld, hud.worldId]);

  const handleSelectSkin = useCallback(
    (skinId: HellfireBikeSkinId) => {
      const skin = HELLFIRE_BIKE_SKINS.find((s) => s.id === skinId);
      if (!skin || !skin.isUnlocked(savedStats)) return;
      soundEngine.unlock();
      engineRef.current?.setBikeSkin(skinId);
      setSavedStats(loadHellfireStats());
    },
    [savedStats],
  );

  const handleToggleHelmet = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.setHelmetEquipped(!hud.helmetEquipped);
    setSavedStats(loadHellfireStats());
  }, [hud.helmetEquipped]);

  const handleShareChallenge = useCallback(async () => {
    const shareText = buildHellfireShareText({
      mode: hud.mode,
      dailyNumber: hud.dailyNumber,
      worldName: `${hud.worldName} ${hud.stageCode}`,
      worldsVisited: hud.worldsVisited,
      score: hud.score,
      distanceM: hud.distanceM,
      flips: hud.flipsTotal,
      smashes: hud.smashesTotal,
      grazes: hud.grazesTotal,
      bossesDefeated: hud.bossesDefeated,
      stars: hud.starsEarned,
    });

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    }
  }, [hud]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getStatus() === 'PLAYING') {
      engine.pause();
    } else if (engine.getStatus() === 'PAUSED') {
      engine.resume();
    }
  }, []);

  // Desktop keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const code = e.code;

      if (code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (engine.getStatus() === 'PLAYING' || engine.getStatus() === 'PAUSED') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (
        code === 'KeyR' &&
        (engine.getStatus() === 'PLAYING' ||
          engine.getStatus() === 'GAME_OVER' ||
          engine.getStatus() === 'SECTOR_CLEAR')
      ) {
        e.preventDefault();
        handleStart(selectedMode, selectedWorld, selectedStageIndex);
        return;
      }

      if (engine.getStatus() === 'TITLE_MENU' && (code === 'Space' || code === 'Enter')) {
        e.preventDefault();
        handleStart(selectedMode, selectedWorld, selectedStageIndex);
        return;
      }

      if (engine.getStatus() === 'SECTOR_CLEAR' && (code === 'Space' || code === 'Enter')) {
        e.preventDefault();
        handleAdvanceNextStage();
        return;
      }

      if (engine.getStatus() === 'GAME_OVER' && (code === 'Space' || code === 'Enter')) {
        e.preventDefault();
        handleStart(selectedMode, selectedWorld, selectedStageIndex);
        return;
      }

      if (engine.getStatus() !== 'PLAYING') return;

      if (code === 'ArrowUp' || code === 'KeyW') {
        e.preventDefault();
        engine.setJumpPressed(true);
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        engine.setDivePressed(true);
      } else if (code === 'Space' || code === 'ArrowRight' || code === 'KeyD' || code === 'KeyX') {
        e.preventDefault();
        if (!e.repeat) {
          engine.triggerChainWhip();
        }
      } else if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        if (!e.repeat) {
          engine.triggerPenanceOverdrive();
        }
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
    handleAdvanceNextStage,
    handlePauseToggle,
    handleStart,
    handleToggleMute,
    selectedMode,
    selectedStageIndex,
    selectedWorld,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine || engine.getStatus() !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.48) {
      engine.setJumpPressed(true);
    } else {
      engine.triggerChainWhip();
    }
  };

  const handleCanvasPointerUp = () => {
    engineRef.current?.setJumpPressed(false);
  };

  const totalCampaignStars = useMemo(() => {
    let sum = 0;
    for (const w of HELLFIRE_WORLDS) {
      for (let i = 1; i <= STAGES_PER_WORLD; i += 1) {
        sum += savedStats.stageStars[`${w.id}-${i}`] ?? 0;
      }
    }
    return sum;
  }, [savedStats.stageStars]);

  const maxCampaignStars = HELLFIRE_WORLDS.length * STAGES_PER_WORLD * 3;
  const activeWorldDef = getHellfireWorld(hud.worldId);
  const nextStageLabel =
    hud.stageIndex < hud.stagesPerWorld
      ? `Stage ${activeWorldDef.order}-${hud.stageIndex + 1}`
      : `${getNextHellfireWorld(hud.worldId).shortName} 1`;
  const visitedTrail = (hud.worldsVisited.length > 0 ? hud.worldsVisited : [hud.worldId])
    .map((id) => getHellfireWorld(id).emoji)
    .join('→');

  return (
    <div
      className="h-[100dvh] w-full overflow-hidden bg-[#050816] text-[#F8FAFF] flex flex-col select-none"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Slim Floating Top HUD (<= 15% mobile viewport height, unboxed DM Mono telemetry) */}
      <header className="shrink-0 z-20 px-3 sm:px-5 py-2 border-b border-white/10 bg-[#070B1E]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-3">
          {/* Zone 1: Back + Official 3D Hellfire Icon + Brand */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Arcade Hub</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden shrink-0 bg-[#050816] border border-emerald-400/40 shadow-[0_4px_16px_rgba(34,197,94,0.35)]">
                <img
                  src={HELLFIRE_HELMET_ART_URL}
                  alt="Hellfire Skull Helmet emblem"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span
                className="text-sm sm:text-base font-extrabold tracking-tight truncate whitespace-nowrap"
                style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
              >
                Hellfire Rider
              </span>
            </div>
          </div>

          {/* Zone 2: Zero-Pill Tabular Telemetry Strip */}
          <div
            className="flex items-center gap-2.5 sm:gap-4 text-xs tabular-nums"
            style={{ fontFamily: "'DM Mono', monospace" }}
          >
            <div>
              <span className="text-[10px] text-slate-400 block leading-none">SCORE</span>
              <strong className="text-sm sm:text-base text-amber-300 font-medium">
                {hud.score.toLocaleString()}
              </strong>
            </div>

            <div className="h-5 w-px bg-white/10 hidden sm:block" />

            <div className="hidden sm:block">
              <span className="text-[10px] text-slate-400 block leading-none">DIST</span>
              <strong className="text-sm text-slate-100 font-medium">{hud.distanceM}m</strong>
            </div>

            <div className="h-5 w-px bg-white/10 hidden md:block" />

            <div className="hidden md:block">
              <span className="text-[10px] text-slate-400 block leading-none">
                STAGE {hud.stageCode}
              </span>
              <strong
                className="text-xs font-medium whitespace-nowrap"
                style={{ color: activeWorldDef.accentHex }}
              >
                {activeWorldDef.emoji} {activeWorldDef.shortName}{' '}
                <span className="text-slate-400">{hud.sectorProgressPct}%</span>
              </strong>
            </div>

            {hud.challengeTarget !== null && (
              <>
                <div className="h-5 w-px bg-white/10 hidden lg:block" />
                <div className="hidden lg:block">
                  <span className="text-[10px] text-slate-400 block leading-none">TARGET</span>
                  <strong
                    className={`text-xs font-medium whitespace-nowrap ${
                      hud.challengeBeaten ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {hud.challengeBeaten ? 'BEATEN!' : hud.challengeTarget.toLocaleString()}
                  </strong>
                </div>
              </>
            )}

            <div className="h-5 w-px bg-white/10" />

            {/* Shields */}
            <div className="flex items-center gap-1" aria-label={`Shields: ${hud.shields} of ${hud.maxShields}`}>
              {Array.from({ length: hud.maxShields }).map((_, idx) => (
                <Shield
                  key={idx}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-opacity ${
                    idx < hud.shields ? 'text-amber-400 fill-amber-400/25' : 'text-slate-600 opacity-35'
                  }`}
                />
              ))}
            </div>

            {/* Inferno Gauge */}
            <div className="hidden sm:flex flex-col gap-1 min-w-[82px]">
              <div className="flex items-center justify-between text-[10px] leading-none">
                <span
                  className={
                    hud.overdriveActive
                      ? 'text-cyan-300'
                      : hud.penanceReady
                        ? 'text-amber-300'
                        : 'text-slate-400'
                  }
                >
                  {hud.overdriveActive ? 'OVERDRIVE' : hud.penanceReady ? 'PENANCE!' : 'INFERNO'}
                </span>
                <span>{hud.overdriveActive ? 'MAX' : `${hud.infernoPct}%`}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.overdriveActive
                      ? 'bg-gradient-to-r from-cyan-300 to-sky-400'
                      : hud.penanceReady
                        ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500'
                        : 'bg-gradient-to-r from-orange-500 to-amber-300'
                  }`}
                  style={{ width: `${hud.overdriveActive ? 100 : hud.infernoPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Zone 3: Pause & Mute */}
          <div className="flex items-center gap-1.5 shrink-0">
            {(hud.status === 'PLAYING' || hud.status === 'PAUSED') && (
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label={hud.status === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                {hud.status === 'PAUSED' ? (
                  <Play className="w-4 h-4 text-emerald-300" />
                ) : (
                  <Pause className="w-4 h-4 text-slate-200" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
            </button>

            <button
              id="fullscreenBtn"
              ref={fullscreenBtnRef}
              type="button"
              aria-label="Toggle Fullscreen"
              title="Toggle Fullscreen (F)"
              className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center cursor-pointer transition-colors text-slate-200 hover:text-white"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Full-Bleed Edge-to-Edge Luminous Arcade Viewport */}
      <main data-luminous-stage="true" className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#050816]">
        {/* Live 60fps Canvas Stage */}
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="block w-full h-full touch-none cursor-crosshair"
          aria-label="Hellfire Rider live arcade canvas"
        />

        {/* Minimal Floating Penance Trigger (only appears when 100% charged) */}
        {hud.status === 'PLAYING' && hud.penanceReady && (
          <button
            type="button"
            onClick={() => engineRef.current?.triggerPenanceOverdrive()}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 min-h-[44px] px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold text-[#051829] bg-gradient-to-b from-[#67F6FF] via-[#38F2FF] to-[#0EA5E9] shadow-[0_0_28px_rgba(56,242,255,0.7)] hover:brightness-105 active:scale-95 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-transform"
          >
            <Flame className="w-4 h-4 fill-current" />
            <span>Penance Overdrive! [E]</span>
          </button>
        )}

            {/* Floating Live HUD Status, Objectives & World Boss Bar (Playing) */}
            {hud.status === 'PLAYING' && (
              <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-1 max-w-[74%]">
                    <div
                      className="px-3 py-1.5 rounded-lg bg-[#070B1E]/74 border border-white/10 text-[11px] sm:text-xs text-slate-200 backdrop-blur-sm truncate"
                      aria-live="polite"
                    >
                      <span className="mr-1.5">{activeWorldDef.emoji}</span>
                      {hud.calloutText}
                    </div>

                    {/* Procedural Stage Objective Progress Line */}
                    {hud.objectives.length > 0 && (
                      <div
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1 rounded-lg bg-[#070B1E]/68 border border-white/8 text-[10px] sm:text-[11px] backdrop-blur-sm tabular-nums"
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        <span className="text-amber-300 font-bold">STAGE {hud.stageCode}</span>
                        {hud.objectives.map((obj) => (
                          <span
                            key={obj.id}
                            className={`inline-flex items-center gap-1 ${
                              obj.completed ? 'text-emerald-300 line-through decoration-emerald-400/70' : 'text-slate-200'
                            }`}
                          >
                            {obj.completed ? (
                              <Check className="w-3 h-3 text-emerald-300 shrink-0" />
                            ) : (
                              <Target className="w-3 h-3 text-orange-300 shrink-0" />
                            )}
                            <span>
                              {obj.label} ({obj.currentValue}/{obj.targetValue})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {hud.combo > 1 && (
                    <div
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/45 text-xs font-bold text-amber-200 tabular-nums shrink-0"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {hud.combo}× COMBO
                    </div>
                  )}
                </div>

                {/* Active World Boss HP Overlay */}
                {hud.bossActive && (
                  <div className="self-center w-full max-w-xs sm:max-w-sm rounded-xl bg-[#1A0612]/84 border border-rose-500/45 px-3 py-2 backdrop-blur-sm shadow-[0_8px_28px_rgba(244,63,94,0.3)]">
                    <div
                      className="flex items-center justify-between text-[10px] font-bold tracking-wide text-rose-200 mb-1.5 tabular-nums"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      <span className="inline-flex items-center gap-1.5 uppercase">
                        <Skull className="w-3.5 h-3.5 text-rose-400" />
                        {hud.bossName}
                      </span>
                      <span>
                        HP {hud.bossHp}/{hud.bossMaxHp} · Whip Fireballs!
                      </span>
                    </div>
                    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${hud.bossMaxHp}, minmax(0, 1fr))` }}>
                      {Array.from({ length: hud.bossMaxHp }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-2 rounded-sm transition-all duration-200 ${
                            idx < hud.bossHp
                              ? 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 shadow-[0_0_10px_rgba(244,63,94,0.65)]'
                              : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Glass Title Menu Overlay (World + Procedural Stages + Chopper Garage) */}
            {hud.status === 'TITLE_MENU' && (
              <div className="absolute inset-0 z-20 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-[#050816]/72 backdrop-blur-sm overflow-y-auto overscroll-contain touch-pan-y">
                <div className="w-full max-w-xl max-h-full flex flex-col rounded-2xl bg-[#0B122B]/95 border border-orange-400/30 p-3.5 sm:p-5 text-center shadow-[0_24px_60px_rgba(2,6,23,0.85)] overflow-hidden my-auto">
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pr-0.5">
                  {/* Brand Header showcasing Custom Bike & Helmet Artwork */}
                  <div className="flex items-center justify-center gap-3 mb-2.5">
                    <div className="flex items-center -space-x-2 shrink-0">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#050816] border border-orange-400/50 shadow-[0_10px_28px_rgba(249,115,22,0.45)] z-10">
                        <img
                          src={HELLFIRE_BIKE_ART_URL}
                          alt="Hellfire Rider custom chopper artwork"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-[#050816] border border-emerald-400/55 shadow-[0_8px_22px_rgba(34,197,94,0.42)]">
                        <img
                          src={HELLFIRE_HELMET_ART_URL}
                          alt="Hellfire Skull Helmet artwork"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                    <div className="text-left">
                      <h1
                        className="text-xl sm:text-2xl font-extrabold tracking-tight m-0 text-white leading-tight"
                        style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                      >
                        Hellfire Rider
                      </h1>
                      <p
                        className="text-[11px] text-amber-300/90 m-0 tabular-nums"
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        5 Worlds · 15 Generated Stages · {totalCampaignStars}/{maxCampaignStars} ★
                      </p>
                    </div>
                  </div>

                  {/* Incoming 1v1 Challenge Banner */}
                  {hud.challengeTarget !== null && (
                    <div
                      className="mb-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-100 flex items-center justify-center gap-2 tabular-nums"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>
                        Challenge Target: Beat{' '}
                        <strong className="text-amber-300">{hud.challengeTarget.toLocaleString()}</strong> pts!
                      </span>
                    </div>
                  )}

                  {/* Segmented Mode Selector: Daily / Campaign Stages / Endless */}
                  <div
                    className="grid grid-cols-3 gap-1 rounded-xl p-1 bg-[#060A1B] border border-white/10 mb-3"
                    role="group"
                    aria-label="Game Mode"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMode('daily');
                        engineRef.current?.setMode('daily');
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        selectedMode === 'daily'
                          ? 'bg-gradient-to-b from-orange-500/30 to-amber-500/20 text-amber-200 border border-amber-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Daily #{hud.dailyNumber}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMode('campaign');
                        engineRef.current?.setMode('campaign');
                        engineRef.current?.setPreviewWorld(selectedWorld, selectedStageIndex);
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        selectedMode === 'campaign'
                          ? 'bg-gradient-to-b from-rose-500/30 to-orange-500/20 text-rose-200 border border-rose-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      15 Stages
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMode('endless');
                        engineRef.current?.setMode('endless');
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        selectedMode === 'endless'
                          ? 'bg-gradient-to-b from-cyan-500/30 to-indigo-500/20 text-cyan-200 border border-cyan-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Endless
                    </button>
                  </div>

                  {/* World + Procedural Stage Selector (Campaign) */}
                  {selectedMode === 'campaign' ? (
                    <div className="mb-3 text-left space-y-2">
                      {/* Row 1: 5 Worlds */}
                      <div className="grid grid-cols-5 gap-1.5">
                        {HELLFIRE_WORLDS.map((w) => {
                          const worldEarned =
                            (savedStats.stageStars[`${w.id}-1`] ?? 0) +
                            (savedStats.stageStars[`${w.id}-2`] ?? 0) +
                            (savedStats.stageStars[`${w.id}-3`] ?? 0);
                          const isSelected = selectedWorld === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => {
                                setSelectedWorld(w.id);
                                setSelectedStageIndex(1);
                                engineRef.current?.setPreviewWorld(w.id, 1);
                              }}
                              className={`rounded-xl p-1.5 text-center border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-white/12 border-amber-400/60 shadow-[0_0_14px_rgba(249,115,22,0.28)]'
                                  : 'bg-[#070C1F] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <div className="text-sm leading-none mb-0.5">{w.emoji}</div>
                              <div className="text-[10px] font-bold text-slate-100 truncate">
                                {w.shortName}
                              </div>
                              <div
                                className="flex items-center justify-center gap-0.5 mt-0.5 text-[9px] tabular-nums"
                                style={{ fontFamily: "'DM Mono', monospace" }}
                              >
                                <Star
                                  className={`w-2.5 h-2.5 ${
                                    worldEarned > 0 ? 'text-amber-300 fill-amber-300' : 'text-slate-600'
                                  }`}
                                />
                                <span className={worldEarned > 0 ? 'text-amber-200' : 'text-slate-500'}>
                                  {worldEarned}/9
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Row 2: Procedurally Generated Stages for Selected World */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {worldStages.map((stg) => {
                          const earned = savedStats.stageStars[stg.stageId] ?? 0;
                          const active = selectedStageIndex === stg.stageIndex;
                          const primaryObj = stg.objectives[0]?.label ?? stg.subtitle;
                          return (
                            <button
                              key={stg.stageId}
                              type="button"
                              onClick={() => {
                                setSelectedStageIndex(stg.stageIndex);
                                engineRef.current?.setPreviewWorld(selectedWorld, stg.stageIndex);
                              }}
                              className={`rounded-xl p-2 border text-left transition-all cursor-pointer ${
                                active
                                  ? stg.hasBoss
                                    ? 'bg-rose-500/16 border-rose-400/65 shadow-[0_0_16px_rgba(244,63,94,0.25)]'
                                    : 'bg-white/12 border-amber-400/60'
                                  : 'bg-[#070C1F] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <div
                                className="flex items-center justify-between text-[10px] font-bold tabular-nums mb-0.5"
                                style={{ fontFamily: "'DM Mono', monospace" }}
                              >
                                <span className={stg.hasBoss ? 'text-rose-300' : 'text-amber-300'}>
                                  {stg.stageCode} {stg.hasBoss ? 'BOSS' : ''}
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-amber-200">
                                  <Star
                                    className={`w-2.5 h-2.5 ${
                                      earned > 0 ? 'text-amber-300 fill-amber-300' : 'text-slate-600'
                                    }`}
                                  />
                                  {earned}/3
                                </span>
                              </div>
                              <div className="text-[11px] font-bold text-white truncate leading-tight">
                                {stg.title}
                              </div>
                              <div className="text-[9px] text-slate-400 truncate mt-0.5">
                                {primaryObj}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-300 mt-0 mb-3 leading-relaxed">
                      {selectedMode === 'daily'
                        ? 'Same deterministic gauntlet for every rider today—battle oncoming Rival Demon Bikers, leaping Stalkers, and World Wardens!'
                        : 'Infinite multi-world Hellride with escalating enemy packs, leaping ambushes, and recurring Demon Overlord showdowns.'}
                    </p>
                  )}

                  {/* Chopper Garage (4 Skins + Toggleable Hellfire Skull Helmet) */}
                  <div className="mb-3 text-left">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mb-1.5 px-0.5">
                      <span className="font-semibold text-slate-200 whitespace-nowrap">Chopper Garage</span>
                      <button
                        type="button"
                        onClick={handleToggleHelmet}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          hud.helmetEquipped
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-[#070C1F] border-white/15 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        <img
                          src={HELLFIRE_HELMET_ART_URL}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded-sm object-cover shrink-0"
                        />
                        <span>Skull Helmet: {hud.helmetEquipped ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {HELLFIRE_BIKE_SKINS.map((skin) => {
                        const unlocked = skin.isUnlocked(savedStats);
                        const active = hud.skinId === skin.id;
                        return (
                          <button
                            key={skin.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => handleSelectSkin(skin.id)}
                            title={unlocked ? skin.tagline : `Unlock: ${skin.unlockLabel}`}
                            className={`rounded-xl px-2 py-1.5 border text-left transition-all ${
                              active
                                ? 'bg-white/12 border-amber-400/65 shadow-[0_0_14px_rgba(249,115,22,0.25)] cursor-pointer'
                                : unlocked
                                  ? 'bg-[#070C1F] border-white/10 hover:border-white/25 cursor-pointer'
                                  : 'bg-[#070C1F]/65 border-white/6 opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span
                                className="w-5 h-2 rounded-full shrink-0"
                                style={{
                                  background: `linear-gradient(90deg, ${skin.cGold} 0%, ${skin.cMid} 55%, ${skin.cDeep} 100%)`,
                                }}
                              />
                              {!unlocked ? (
                                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                              ) : active ? (
                                <Check className="w-3 h-3 text-amber-300 shrink-0" />
                              ) : null}
                            </div>
                            <div className="text-[11px] font-bold text-slate-100 truncate leading-tight">
                              {skin.name}
                            </div>
                            <div className="text-[9px] text-slate-400 truncate">
                              {unlocked ? (active ? 'Equipped' : 'Ready') : skin.unlockLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Compact Control Reference */}
                  <div
                    className="grid grid-cols-3 gap-2 rounded-xl bg-[#070C1F] border border-white/8 p-2 mb-3 text-[11px] text-slate-300"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    <div>
                      <span className="block text-amber-300 font-bold">↑ / W</span>
                      <span>Jump · Flip</span>
                    </div>
                    <div>
                      <span className="block text-orange-300 font-bold">SPACE</span>
                      <span>Chain Whip</span>
                    </div>
                    <div>
                      <span className="block text-cyan-300 font-bold">E / SHIFT</span>
                      <span>Penance</span>
                    </div>
                  </div>
                  </div>

                  <div className="shrink-0 pt-2.5 mt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleStart(selectedMode, selectedWorld, selectedStageIndex)}
                      className="w-full min-h-[46px] px-4 sm:px-5 py-2.5 rounded-xl font-extrabold text-sm text-[#1A0802] bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#EA580C] shadow-[0_10px_28px_rgba(249,115,22,0.45)] hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      <Flame className="w-4 h-4 fill-current shrink-0" />
                      <span className="min-w-0 truncate">
                        {selectedMode === 'campaign' && selectedStageBlueprint
                          ? `Ride Stage ${selectedStageBlueprint.stageCode} · ${selectedStageBlueprint.title}`
                          : selectedMode === 'daily'
                            ? `Start Daily #${hud.dailyNumber}`
                            : 'Start Endless Hellride'}
                      </span>
                    </button>

                    {savedStats.bestScore > 0 && (
                      <div
                        className="mt-2 text-[11px] text-slate-400 tabular-nums"
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        Best {savedStats.bestScore.toLocaleString()} pts · {savedStats.totalFlips} Flips
                        {savedStats.bossesDefeated > 0 ? ` · ${savedStats.bossesDefeated} Wardens Banished` : ''}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Pause Glass Overlay */}
            {hud.status === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-[#050816]/72 backdrop-blur-sm overflow-y-auto overscroll-contain touch-pan-y">
                <div className="w-full max-w-xs max-h-full overflow-y-auto my-auto rounded-2xl bg-[#0B122B]/95 border border-white/15 p-5 text-center shadow-2xl">
                  <h2
                    className="text-xl font-extrabold m-0 mb-1"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    Ride Paused
                  </h2>
                  <p className="text-xs text-slate-400 m-0 mb-4">
                    Stage {hud.stageCode} · {hud.stageTitle} ({hud.sectorProgressPct}%)
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.resume()}
                      className="w-full min-h-[44px] rounded-xl font-bold text-xs text-[#1A0802] bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#EA580C] cursor-pointer whitespace-nowrap"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
                      className="w-full min-h-[44px] rounded-xl font-semibold text-xs bg-white/8 hover:bg-white/12 border border-white/12 text-slate-100 cursor-pointer whitespace-nowrap"
                    >
                      Restart Stage
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.returnToTitle()}
                      className="w-full min-h-[44px] rounded-xl font-semibold text-xs bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      Stages &amp; Garage
                    </button>
                    <button
                      type="button"
                      onClick={onBack}
                      className="w-full min-h-[40px] rounded-xl font-semibold text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      Back to Arcade Hub
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Stage Clear Victory & Run Summary Luminous Scorecard */}
            {(hud.status === 'SECTOR_CLEAR' || hud.status === 'GAME_OVER') && (
              <div className="absolute inset-0 z-20 flex items-start sm:items-center justify-center p-2.5 sm:p-4 bg-[#050816]/78 backdrop-blur-sm overflow-y-auto overscroll-contain touch-pan-y">
                <div className="w-full max-w-sm max-h-full flex flex-col rounded-2xl bg-gradient-to-b from-[#131B3A] to-[#090E23] border border-orange-400/35 p-4 sm:p-5 text-center shadow-[0_24px_60px_rgba(2,6,23,0.88)] overflow-hidden my-auto">
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pr-0.5">
                  <div className="flex justify-center mb-2" dangerouslySetInnerHTML={{ __html: starsSvg }} />

                  <h2
                    className="text-2xl font-extrabold tracking-tight m-0 text-white"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    {hud.status === 'SECTOR_CLEAR'
                      ? `Stage ${hud.stageCode} Cleared!`
                      : hud.challengeBeaten
                        ? 'Challenge Crushed!'
                        : hud.isNewBest
                          ? 'New Record Ride!'
                          : 'Run Complete'}
                  </h2>

                  <p
                    className="text-xs text-slate-300 mt-1 mb-3 tabular-nums"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {hud.mode === 'daily'
                      ? `Daily #${hud.dailyNumber}`
                      : hud.mode === 'campaign'
                        ? hud.stageTitle
                        : 'Endless'}{' '}
                    · {visitedTrail} · Best {hud.bestScore.toLocaleString()}
                  </p>

                  {/* Completed Objectives Recap */}
                  {hud.objectives.length > 0 && (
                    <div
                      className="flex flex-wrap justify-center gap-x-3 gap-y-1 mb-3 text-[11px] tabular-nums"
                      style={{ fontFamily: "'DM Mono', monospace" }}
                    >
                      {hud.objectives.map((obj) => (
                        <span
                          key={obj.id}
                          className={obj.completed ? 'text-emerald-300' : 'text-slate-400'}
                        >
                          {obj.completed ? '✓' : '○'} {obj.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    className="grid grid-cols-2 gap-2 rounded-xl bg-[#070B1E] border border-white/10 p-3 mb-2.5 text-xs tabular-nums"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    <div>
                      <span className="block text-[10px] text-slate-400">SCORE</span>
                      <strong className="text-base text-amber-300">{hud.score.toLocaleString()}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">DISTANCE</span>
                      <strong className="text-base text-white">{hud.distanceM}m</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">BACKFLIPS</span>
                      <strong className="text-sm text-orange-300">{hud.flipsTotal}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-400">SMASHES</span>
                      <strong className="text-sm text-cyan-300">{hud.smashesTotal}</strong>
                    </div>
                  </div>

                  {/* Secondary Run Highlights */}
                  <div
                    className="text-[11px] text-slate-400 mb-3.5 tabular-nums"
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    {hud.grazesTotal} Close Calls · {hud.ringsTotal} Rings
                    {hud.bossesDefeated > 0 ? ` · 👹 ${hud.bossesDefeated} Banished` : ''}
                  </div>

                  <div ref={scoreSyncRef} className="w-full min-h-[20px] mb-2 text-xs" />
                  </div>

                  <div className="shrink-0 pt-2.5 mt-2 border-t border-white/10">
                  {/* Viral Share Challenge Card CTA */}
                  <button
                    type="button"
                    onClick={() => void handleShareChallenge()}
                    className={`w-full min-h-[42px] mb-2.5 px-4 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
                      copiedShare
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/40 text-cyan-200'
                    }`}
                  >
                    {copiedShare ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Challenge Card Copied!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Challenge Link</span>
                      </>
                    )}
                  </button>

                  {hud.status === 'SECTOR_CLEAR' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStart('campaign', hud.worldId, hud.stageIndex)}
                        className="flex-1 min-h-[46px] px-3 rounded-xl text-xs font-semibold bg-white/6 hover:bg-white/12 border border-white/12 text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        Replay
                      </button>
                      <button
                        type="button"
                        onClick={handleAdvanceNextStage}
                        className="flex-[2] min-h-[46px] px-4 rounded-xl text-xs font-extrabold text-[#1A0802] bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#EA580C] shadow-[0_8px_24px_rgba(249,115,22,0.42)] hover:brightness-105 cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <span>Next: {nextStageLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.returnToTitle()}
                        className="flex-1 min-h-[46px] px-3 rounded-xl text-xs font-semibold bg-white/6 hover:bg-white/12 border border-white/12 text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        Stages
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStart(hud.mode, hud.worldId, hud.stageIndex)}
                        className="flex-[2] min-h-[46px] px-4 rounded-xl text-xs font-extrabold text-[#1A0802] bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#EA580C] shadow-[0_8px_24px_rgba(249,115,22,0.42)] hover:brightness-105 cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Play Again</span>
                      </button>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            )}
      </main>
    </div>
  );
};
