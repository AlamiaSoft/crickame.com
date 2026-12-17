import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  Box,
  Calendar,
  Camera,
  CheckCircle2,
  Eraser,
  GitFork,
  Lightbulb,
  Lock,
  Map as MapIcon,
  Music,
  Palette,
  PenTool,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveMarble,
  AirborneJumper,
  BrassDeflector,
  DominoLevelDef,
  DominoMode,
  DominoPhase,
  DominoPiece,
  DominoProfile,
  DominoSplitter,
  DominoThemeId,
  SandboxTool,
  SoundRipple,
  SoundsetId,
  SparkNoteParticle,
  SpringJumpPad,
} from '../game/dominoTypes';
import {
  BOARD_H,
  BOARD_W,
  BridgeSlot,
  cloneDominoLevel,
  computeBridgeSlots,
  createSandboxStarterLevel,
  DOMINO_LEVELS,
  DOMINO_SPACING,
} from '../game/dominoLevels';
import { DOMINO_THEMES, getDominoTheme, PIXEL_ART_LIBRARY } from '../game/dominoThemes';
import { dominoAudio } from '../game/dominoAudio';
import {
  createRandomSeedCode,
  generateDailyDominoBoard,
  generateEndlessDominoBoard,
  generateProceduralDominoBoard,
} from '../game/dominoGenerator';
import { getDailyUtcSeed, updateDailyStreak } from '../game/rng';
import { useReplayShare } from '../hooks/useReplayShare';
import { ReplayActionGrid, ReplayControlBar } from './ReplayShareBar';
import {
  Arcade3DStage,
  Arcade3DStageHandle,
  CameraPresetId,
} from './Arcade3DStage';
import {
  createDomino3DAdapter,
  DOMINO_CAMERA_PRESETS,
  worldToBoard,
} from '../game/domino3DAdapter';
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveArcade3DBackdropPreset,
  resolveDominoThemeOverride,
} from '../../services/studio-slot-runtime';

interface DominoSparkGameProps {
  onBackToHub: () => void;
}

const PROFILE_KEY = 'gamepad_domino_spark_profile_v1';
const BEST_KEY = 'gamepad_domino_spark_best';

const SOUNDSETS: { id: SoundsetId; label: string }[] = [
  { id: 'MARIMBA', label: 'Marimba' },
  { id: 'CRYSTAL', label: 'Crystal' },
  { id: 'KALIMBA', label: 'Kalimba' },
];

const RAINBOW_HEX = ['#F43F5E', '#F59E0B', '#FACC15', '#34D399', '#38BDF8', '#A78BFA'];

function loadDominoProfile(): DominoProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DominoProfile>;
      const validTheme: DominoThemeId = DOMINO_THEMES.some((t) => t.id === parsed.themeId)
        ? (parsed.themeId as DominoThemeId)
        : 'WALNUT';
      return {
        bestScore: Number.isFinite(parsed.bestScore) ? Number(parsed.bestScore) : 0,
        starsByLevel:
          parsed.starsByLevel && typeof parsed.starsByLevel === 'object' ? parsed.starsByLevel : {},
        minimalistByLevel:
          parsed.minimalistByLevel && typeof parsed.minimalistByLevel === 'object'
            ? parsed.minimalistByLevel
            : {},
        soundset:
          parsed.soundset === 'CRYSTAL' || parsed.soundset === 'KALIMBA'
            ? parsed.soundset
            : 'MARIMBA',
        themeId: validTheme,
        dailyCompletedDate:
          typeof parsed.dailyCompletedDate === 'string' ? parsed.dailyCompletedDate : undefined,
        dailyStreak: Number.isFinite(parsed.dailyStreak) ? Number(parsed.dailyStreak) : 0,
        endlessCleared: Number.isFinite(parsed.endlessCleared) ? Number(parsed.endlessCleared) : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestScore: 0,
    starsByLevel: {},
    minimalistByLevel: {},
    soundset: 'MARIMBA',
    themeId: 'WALNUT',
    dailyStreak: 0,
    endlessCleared: 0,
  };
}

function saveDominoProfile(prof: DominoProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
    localStorage.setItem(BEST_KEY, String(prof.bestScore));
  } catch {
    // ignore
  }
}

function closestPointOnSeg(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { x: x1, y: y1 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { x: x1 + t * dx, y: y1 + t * dy };
}

interface BeamTrace {
  pts: { x: number; y: number }[];
  bounced: boolean;
  hitTarget: { x: number; y: number } | null;
}

function traceMarbleBeam(level: DominoLevelDef, launcherIdx: number): BeamTrace {
  const l = level.launchers[launcherIdx];
  let x = l.x + Math.cos(l.angle) * 20;
  let y = l.y + Math.sin(l.angle) * 20;
  let vx = Math.cos(l.angle) * l.speed;
  let vy = Math.sin(l.angle) * l.speed;
  let cd = 0;
  let bounced = false;
  let hitTarget: { x: number; y: number } | null = null;
  const pts: { x: number; y: number }[] = [{ x, y }];

  for (let step = 0; step < 260; step++) {
    const dt = 0.008;
    if (cd > 0) cd -= dt;
    x += vx * dt;
    y += vy * dt;

    if (x < 52 || x > BOARD_W - 52 || y < 52 || y > BOARD_H - 52) {
      pts.push({ x, y });
      break;
    }

    if (cd <= 0) {
      for (const df of level.deflectors) {
        const half = df.length * 0.5;
        const x1 = df.x - Math.cos(df.angle) * half;
        const y1 = df.y - Math.sin(df.angle) * half;
        const x2 = df.x + Math.cos(df.angle) * half;
        const y2 = df.y + Math.sin(df.angle) * half;
        const cp = closestPointOnSeg(x, y, x1, y1, x2, y2);
        const dx = x - cp.x;
        const dy = y - cp.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 15.5) {
          const nx = dist > 1e-4 ? dx / dist : -Math.sin(df.angle);
          const ny = dist > 1e-4 ? dy / dist : Math.cos(df.angle);
          const vn = vx * nx + vy * ny;
          if (vn < 0) {
            vx -= 2 * vn * nx;
            vy -= 2 * vn * ny;
            x = cp.x + nx * 16;
            y = cp.y + ny * 16;
            cd = 0.08;
            bounced = true;
            pts.push({ x, y });
            break;
          }
        }
      }
    }

    if (bounced) {
      for (const d of level.dominoes) {
        if (Math.hypot(d.x - x, d.y - y) < 22) hitTarget = { x: d.x, y: d.y };
      }
      for (const b of level.bells) {
        if (Math.hypot(b.x - x, b.y - y) < b.r + 12) hitTarget = { x: b.x, y: b.y };
      }
      for (const jp of level.jumpPads) {
        if (Math.hypot(jp.x - x, jp.y - y) < 28) hitTarget = { x: jp.x, y: jp.y };
      }
    }

    if (step % 4 === 0) pts.push({ x, y });
  }

  return { pts, bounced, hitTarget };
}

interface HudState {
  phase: DominoPhase;
  mode: DominoMode;
  levelIndex: number;
  levelName: string;
  melodyLabel: string;
  pixelArtLabel: string;
  fallenCount: number;
  totalCount: number;
  bellsRung: number;
  totalBells: number;
  bridgeRemaining: number;
  bridgeBudget: number;
  unfilledSlots: number;
  hasRotatables: boolean;
  allBeamsLocked: boolean;
  readyToSpark: boolean;
  feverActive: boolean;
  minimalistEarned: boolean;
  percentCleared: number;
  starsEarned: number;
  score: number;
  bestScore: number;
  isReplaying: boolean;
  seedCode?: string;
  isProcedural: boolean;
}

export function DominoSparkGame({ onBackToHub }: DominoSparkGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stage3DRef = useRef<Arcade3DStageHandle | null>(null);

  const [profile, setProfile] = useState<DominoProfile>(() => loadDominoProfile());
  const [mode, setMode] = useState<DominoMode>('PUZZLE');
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [webglFallback, setWebglFallback] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showMap, setShowMap] = useState<boolean>(false);
  const [showThemes, setShowThemes] = useState<boolean>(false);
  const [sandboxTool, setSandboxTool] = useState<SandboxTool>('DRAW');

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const sandboxToolRef = useRef(sandboxTool);
  sandboxToolRef.current = sandboxTool;

  const viewModeRef = useRef<'3D' | '2D'>(viewMode);
  viewModeRef.current = viewMode;

  const pointerBridgeRef = useRef<{
    down: (
      pt: { x: number; y: number },
      button: number,
      captureEl?: HTMLElement | null,
      pointerId?: number
    ) => void;
    move: (pt: { x: number; y: number }) => void;
    up: (captureEl?: HTMLElement | null, pointerId?: number) => void;
    leave: () => void;
  } | null>(null);

  const {
    feedback: shareFeedback,
    isRecordingRef,
    startRecording,
    stopRecording,
    share: sharePayload,
  } = useReplayShare();

  const initialLevel = cloneDominoLevel(DOMINO_LEVELS[0]);
  const initialSlots = computeBridgeSlots(initialLevel.hints);

  const [hud, setHud] = useState<HudState>(() => ({
    phase: 'PREP',
    mode: 'PUZZLE',
    levelIndex: 1,
    levelName: initialLevel.name,
    melodyLabel: initialLevel.melodyLabel,
    pixelArtLabel: initialLevel.pixelArtLabel,
    fallenCount: 0,
    totalCount: initialLevel.dominoes.length,
    bellsRung: 0,
    totalBells: initialLevel.bells.length,
    bridgeRemaining: initialLevel.bridgeBudget,
    bridgeBudget: initialLevel.bridgeBudget,
    unfilledSlots: initialSlots.length,
    hasRotatables: initialLevel.deflectors.some((d) => d.rotatable),
    allBeamsLocked: true,
    readyToSpark: false,
    feverActive: false,
    minimalistEarned: false,
    percentCleared: 0,
    starsEarned: 0,
    score: 0,
    bestScore: loadDominoProfile().bestScore,
    isReplaying: false,
    seedCode: undefined,
    isProcedural: false,
  }));

  const simRef = useRef<{
    phase: DominoPhase;
    mode: DominoMode;
    levelIndex: number;
    level: DominoLevelDef;
    slots: BridgeSlot[];
    marbles: ActiveMarble[];
    jumpers: AirborneJumper[];
    ripples: SoundRipple[];
    particles: SparkNoteParticle[];
    elapsed: number;
    idleTimer: number;
    slowMoTimer: number;
    feverTimer: number;
    beatPulse: number;
    revealAmount: number;
    minimalistEarned: boolean;
    score: number;
    starsEarned: number;
    nextId: number;
    scale: number;
    offsetX: number;
    offsetY: number;
    pointerBoard: { x: number; y: number } | null;
    draggingDeflectorId: string | null;
    dragDeflectorMoved: boolean;
    hoveredDeflectorId: string | null;
    drawingBridge: boolean;
    lastPlacedPt: { x: number; y: number } | null;
    erasing: boolean;
    drawNoteSeq: number;
    lastFallenPt: { x: number; y: number } | null;
    isReplaying: boolean;
    replayReturnPhase: DominoPhase;
    replayFinalePlayed: boolean;
  }>({
    phase: 'PREP',
    mode: 'PUZZLE',
    levelIndex: 1,
    level: initialLevel,
    slots: initialSlots,
    marbles: [],
    jumpers: [],
    ripples: [],
    particles: [],
    elapsed: 0,
    idleTimer: 0,
    slowMoTimer: 0,
    feverTimer: 0,
    beatPulse: 0,
    revealAmount: 0,
    minimalistEarned: false,
    score: 0,
    starsEarned: 0,
    nextId: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    pointerBoard: null,
    draggingDeflectorId: null,
    dragDeflectorMoved: false,
    hoveredDeflectorId: null,
    drawingBridge: false,
    lastPlacedPt: null,
    erasing: false,
    drawNoteSeq: 0,
    lastFallenPt: null,
    isReplaying: false,
    replayReturnPhase: 'COMPLETE',
    replayFinalePlayed: false,
  });

  useEffect(() => {
    dominoAudio.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    dominoAudio.setSoundset(profile.soundset);
  }, [profile.soundset]);

  useEffect(() => {
    dominoAudio.setMelody(initialLevel.melody);
  }, []);

  const countUnfilledSlots = (level: DominoLevelDef, slots: BridgeSlot[]): number => {
    let unfilled = 0;
    for (const sl of slots) {
      const covered = level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 20);
      if (!covered) unfilled++;
    }
    return unfilled;
  };

  const checkAllBeamsLocked = (level: DominoLevelDef): boolean => {
    if (level.deflectors.length === 0 || level.launchers.length === 0) return true;
    for (let i = 0; i < level.launchers.length; i++) {
      const trace = traceMarbleBeam(level, i);
      if (!trace.hitTarget) return false;
    }
    return true;
  };

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const totalCount = s.level.dominoes.length;
    const fallenCount = s.level.dominoes.filter((d) => d.falling || d.fall > 0.1).length;
    const totalBells = s.level.bells.length;
    const bellsRung = s.level.bells.filter((b) => b.rung).length;
    const playerPlacedCount = s.level.dominoes.filter((d) => d.playerPlaced).length;
    const totalTargets = Math.max(1, totalCount + totalBells);
    const pct = Math.round(((fallenCount + bellsRung) / totalTargets) * 100);
    const unfilledSlots = s.mode !== 'SANDBOX' ? countUnfilledSlots(s.level, s.slots) : 0;
    const hasRotatables = s.level.deflectors.some((d) => d.rotatable);
    const allBeamsLocked = s.mode !== 'SANDBOX' ? checkAllBeamsLocked(s.level) : true;
    const readyToSpark =
      s.mode === 'SANDBOX' ? totalCount > 0 : unfilledSlots === 0 && allBeamsLocked;

    setHud({
      phase: s.phase,
      mode: s.mode,
      levelIndex: s.levelIndex,
      levelName: s.level.name,
      melodyLabel: s.level.melodyLabel,
      pixelArtLabel: s.level.pixelArtLabel,
      fallenCount,
      totalCount,
      bellsRung,
      totalBells,
      bridgeRemaining: Math.max(0, s.level.bridgeBudget - playerPlacedCount),
      bridgeBudget: s.level.bridgeBudget,
      unfilledSlots,
      hasRotatables,
      allBeamsLocked,
      readyToSpark,
      feverActive: s.feverTimer > 0,
      minimalistEarned: s.minimalistEarned,
      percentCleared: pct,
      starsEarned: s.starsEarned,
      score: s.score,
      bestScore: profileRef.current.bestScore,
      isReplaying: s.isReplaying,
      seedCode: s.level.seedCode,
      isProcedural: Boolean(s.level.isProcedural),
    });
  }, []);

  const loadLevel = useCallback(
    (
      nextMode: DominoMode,
      levelIdx: number,
      startPhase: DominoPhase = 'PREP',
      customSeed?: string
    ) => {
      stopRecording();
      const s = simRef.current;
      s.mode = nextMode;
      s.levelIndex = levelIdx;
      if (nextMode === 'SANDBOX') {
        s.level = createSandboxStarterLevel();
      } else if (nextMode === 'DAILY') {
        s.level = generateDailyDominoBoard();
      } else if (customSeed) {
        s.level = generateProceduralDominoBoard(levelIdx, customSeed);
      } else if (levelIdx > DOMINO_LEVELS.length) {
        s.level = generateEndlessDominoBoard(levelIdx);
      } else {
        s.level = cloneDominoLevel(
          DOMINO_LEVELS[Math.max(0, Math.min(DOMINO_LEVELS.length - 1, levelIdx - 1))]
        );
      }
      dominoAudio.setMelody(s.level.melody);
      s.slots = nextMode !== 'SANDBOX' ? computeBridgeSlots(s.level.hints) : [];
      s.marbles = [];
      s.jumpers = [];
      s.ripples = [];
      s.particles = [];
      s.idleTimer = 0;
      s.slowMoTimer = 0;
      s.feverTimer = 0;
      s.beatPulse = 0;
      s.revealAmount = 0;
      s.minimalistEarned = false;
      s.starsEarned = 0;
      s.isReplaying = false;
      s.replayFinalePlayed = false;
      s.draggingDeflectorId = null;
      s.drawingBridge = false;
      s.lastPlacedPt = null;
      s.lastFallenPt = null;
      s.phase = startPhase;
      syncHud();
    },
    [stopRecording, syncHud]
  );

  useEffect(() => {
    const hash = window.location.hash;
    if (/[?&]daily=1/i.test(hash)) {
      setMode('DAILY');
      loadLevel('DAILY', 0, 'PREP');
      return;
    }
    const seedMatch = hash.match(/[?&]seed=([A-Za-z0-9_-]+)/);
    if (seedMatch) {
      setMode('PUZZLE');
      loadLevel('PUZZLE', DOMINO_LEVELS.length + 1, 'PREP', seedMatch[1].toUpperCase());
      return;
    }
    const match = hash.match(/[?&]b=(\d+)/);
    if (match) {
      const boardNum = parseInt(match[1], 10);
      if (boardNum >= 1 && boardNum <= 999) {
        setMode('PUZZLE');
        loadLevel('PUZZLE', boardNum, 'PREP');
      }
    }
  }, [loadLevel]);

  const resetPiecesUpright = useCallback(() => {
    const s = simRef.current;
    for (const d of s.level.dominoes) {
      d.fall = 0;
      d.falling = false;
      d.fallAngle = d.angle;
      d.triggeredNext = false;
    }
    for (const l of s.level.launchers) {
      l.triggered = false;
      l.pulse = 0;
    }
    for (const b of s.level.bells) {
      b.rung = false;
      b.pulse = 0;
    }
    for (const df of s.level.deflectors) {
      df.pulse = 0;
    }
    for (const sp of s.level.splitters) {
      sp.triggered = false;
      sp.pulse = 0;
    }
    for (const jp of s.level.jumpPads) {
      jp.triggered = false;
      jp.pulse = 0;
    }
    s.marbles = [];
    s.jumpers = [];
    s.ripples = [];
    s.particles = [];
    s.idleTimer = 0;
    s.slowMoTimer = 0;
    s.feverTimer = 0;
    s.beatPulse = 0;
    s.revealAmount = 0;
    s.lastFallenPt = null;
    s.phase = 'PREP';
  }, []);

  const standUpKeepEdits = useCallback(() => {
    stopRecording();
    const s = simRef.current;
    s.isReplaying = false;
    s.replayFinalePlayed = false;
    resetPiecesUpright();
    dominoAudio.playPlaceDomino();
    syncHud();
  }, [resetPiecesUpright, stopRecording, syncHud]);

  const clearSandboxBoard = useCallback(() => {
    const s = simRef.current;
    if (s.mode !== 'SANDBOX') return;
    s.level.dominoes = [];
    s.level.bells = [];
    s.level.deflectors = [];
    s.level.launchers = [];
    s.level.splitters = [];
    s.level.jumpPads = [];
    s.marbles = [];
    s.jumpers = [];
    s.ripples = [];
    s.particles = [];
    s.revealAmount = 0;
    s.phase = 'PREP';
    syncHud();
  }, [syncHud]);

  // Smart Hint Nudge: gently fills 1 empty bridge slot OR aligns 1 brass paddle so flow never stalls!
  const applyHintNudge = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'PREP' || s.mode === 'SANDBOX') return;

    // 1. Check for an empty bridge slot first
    const placedCount = s.level.dominoes.filter((d) => d.playerPlaced).length;
    if (placedCount < s.level.bridgeBudget) {
      for (const sl of s.slots) {
        const covered = s.level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18);
        if (!covered) {
          s.level.dominoes.push({
            id: `p-${s.nextId++}`,
            x: sl.x,
            y: sl.y,
            angle: sl.angle,
            fall: 0,
            falling: false,
            fallAngle: sl.angle,
            noteIndex: s.drawNoteSeq++,
            color: 'GOLD',
            playerPlaced: true,
          });
          s.ripples.push({ x: sl.x, y: sl.y, r: 10, maxR: 62, color: '#FDE047', life: 1 });
          dominoAudio.playHintChime();
          syncHud();
          return;
        }
      }
    }

    // 2. Otherwise align the first brass paddle whose launcher beam isn't locked on yet!
    if (s.level.deflectors.length > 0 && !checkAllBeamsLocked(s.level)) {
      const step = (15 * Math.PI) / 180;
      for (const df of s.level.deflectors) {
        if (!df.rotatable) continue;
        // Test candidate 15deg orientations to see which locks a beam cleanly
        const orig = df.angle;
        let bestAngle: number | null = null;
        for (let k = 1; k <= 12; k++) {
          df.angle = Math.round((orig + k * step) / step) * step;
          if (checkAllBeamsLocked(s.level)) {
            bestAngle = df.angle;
            break;
          }
        }
        if (bestAngle !== null) {
          df.angle = bestAngle;
          df.pulse = 1;
          s.ripples.push({ x: df.x, y: df.y, r: 14, maxR: 72, color: '#34D399', life: 1 });
          dominoAudio.playHintChime();
          syncHud();
          return;
        }
        // Fallback: rotate +15deg toward target
        df.angle = Math.round((orig + step) / step) * step;
        df.pulse = 1;
        dominoAudio.playHintChime();
        syncHud();
        return;
      }
    }
  }, [syncHud]);

  const fireSpark = useCallback(
    (specificDomino?: DominoPiece) => {
      const s = simRef.current;
      if (s.phase !== 'PREP') return;

      s.marbles = [];
      s.jumpers = [];
      s.idleTimer = 0;
      s.slowMoTimer = 0;
      s.feverTimer = 0;
      s.lastFallenPt = null;

      let sparked = false;

      if (specificDomino) {
        specificDomino.falling = true;
        specificDomino.fallAngle = specificDomino.angle;
        sparked = true;
      } else {
        for (const d of s.level.dominoes) {
          if (d.isStarter) {
            d.falling = true;
            d.fallAngle = d.angle;
            sparked = true;
          }
        }
        for (const l of s.level.launchers) {
          if (l.autoStart && !l.triggered) {
            l.triggered = true;
            l.pulse = 1;
            s.marbles.push({
              id: s.nextId++,
              x: l.x + Math.cos(l.angle) * 20,
              y: l.y + Math.sin(l.angle) * 20,
              vx: Math.cos(l.angle) * l.speed,
              vy: Math.sin(l.angle) * l.speed,
              r: 11,
              active: true,
              life: 4.8,
              trail: [{ x: l.x, y: l.y }],
              deflectorCooldown: 0,
            });
            dominoAudio.playMarbleLaunch();
            sparked = true;
          }
        }
        if (!sparked && s.level.dominoes.length > 0) {
          const first = s.level.dominoes[0];
          first.falling = true;
          first.fallAngle = first.angle;
          sparked = true;
        }
      }

      if (!sparked) return;
      s.phase = 'RUNNING';
      syncHud();
    },
    [syncHud]
  );

  const startCascadeReplay = useCallback(
    (recordClip = false) => {
      const s = simRef.current;
      if (s.level.dominoes.length === 0 && s.level.launchers.length === 0) return;
      if (!s.isReplaying) {
        s.replayReturnPhase =
          s.phase === 'COMPLETE' || s.phase === 'PARTIAL' ? s.phase : 'PREP';
      }
      stopRecording();
      resetPiecesUpright();
      s.isReplaying = true;
      s.replayFinalePlayed = false;

      if (recordClip) {
        const filename =
          s.mode === 'SANDBOX'
            ? 'domino-spark-studio-cascade.webm'
            : s.mode === 'DAILY'
              ? `domino-spark-daily-${getDailyUtcSeed()}.webm`
              : s.level.seedCode && !s.level.seedCode.startsWith('ENDLESS-')
                ? `domino-spark-${s.level.seedCode.toLowerCase()}.webm`
                : `domino-spark-board-${String(s.levelIndex).padStart(2, '0')}.webm`;
        const activeCanvas =
          viewModeRef.current === '3D'
            ? (stage3DRef.current?.getCanvas() ?? canvasRef.current)
            : canvasRef.current;
        startRecording(activeCanvas, filename, dominoAudio.getAudioStream(), 60);
      }

      fireSpark();
    },
    [fireSpark, resetPiecesUpright, startRecording, stopRecording]
  );

  const exitCascadeReplay = useCallback(() => {
    stopRecording();
    const s = simRef.current;
    s.isReplaying = false;
    s.replayFinalePlayed = false;
    if (s.replayReturnPhase === 'PREP') {
      resetPiecesUpright();
    } else {
      s.phase = s.replayReturnPhase;
    }
    syncHud();
  }, [resetPiecesUpright, stopRecording, syncHud]);

  const handleShareCascade = useCallback(() => {
    const s = simRef.current;
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    if (s.mode === 'SANDBOX') {
      void sharePayload({
        title: 'Domino Spark Studio — GAMEPAD.win',
        text: `Just sparked a custom ${s.level.dominoes.length}-tile musical cascade in Domino Spark Free Studio!`,
        url: `${baseUrl}#/domino-spark`,
      });
      return;
    }

    const starsStr = '★'.repeat(Math.max(1, s.starsEarned)) + '☆'.repeat(3 - Math.max(1, s.starsEarned));
    const miniTag = s.minimalistEarned ? ' · Minimalist Genius!' : '';

    if (s.mode === 'DAILY') {
      const today = getDailyUtcSeed();
      void sharePayload({
        title: `Domino Spark Daily (${today})`,
        text: `Domino Spark Daily (${today}) "${s.level.name}" ${starsStr} · Revealed: ${s.level.pixelArtLabel} (${s.level.melodyLabel})${miniTag}`,
        url: `${baseUrl}#/domino-spark?daily=1`,
      });
      return;
    }

    if (s.level.seedCode && !s.level.seedCode.startsWith('ENDLESS-')) {
      void sharePayload({
        title: `Domino Spark Seed ${s.level.seedCode}`,
        text: `Domino Spark Seed ${s.level.seedCode} "${s.level.name}" ${starsStr} · Revealed: ${s.level.pixelArtLabel} (${s.level.melodyLabel})${miniTag}`,
        url: `${baseUrl}#/domino-spark?seed=${s.level.seedCode}`,
      });
      return;
    }

    const boardCode = String(s.levelIndex).padStart(2, '0');
    const url = `${baseUrl}#/domino-spark?b=${s.levelIndex}`;
    void sharePayload({
      title: `Domino Spark — Board ${boardCode}`,
      text: `Domino Spark Board ${boardCode} "${s.level.name}" ${starsStr} · Revealed: ${s.level.pixelArtLabel} (${s.level.melodyLabel})${miniTag}`,
      url,
    });
  }, [sharePayload]);

  const handleModeChange = (nextMode: DominoMode) => {
    setMode(nextMode);
    setShowMap(false);
    setShowThemes(false);
    if (nextMode === 'DAILY') {
      loadLevel('DAILY', 0, 'PREP');
    } else if (nextMode === 'SANDBOX') {
      loadLevel('SANDBOX', 0, 'PREP');
    } else {
      const targetIdx = simRef.current.levelIndex >= 1 ? simRef.current.levelIndex : 1;
      loadLevel('PUZZLE', targetIdx, 'PREP');
    }
  };

  const handleGenerateRandomBoard = useCallback(() => {
    const seed = createRandomSeedCode();
    setMode('PUZZLE');
    setShowMap(false);
    setShowThemes(false);
    loadLevel('PUZZLE', Math.max(DOMINO_LEVELS.length + 1, simRef.current.levelIndex + 1), 'PREP', seed);
  }, [loadLevel]);

  const handleSoundsetChange = (nextSet: SoundsetId) => {
    const updated = { ...profileRef.current, soundset: nextSet };
    setProfile(updated);
    saveDominoProfile(updated);
    dominoAudio.setSoundset(nextSet);
    dominoAudio.playDominoNote(5, true);
  };

  const handleThemeChange = (nextTheme: DominoThemeId) => {
    const updated = { ...profileRef.current, themeId: nextTheme };
    setProfile(updated);
    saveDominoProfile(updated);
    dominoAudio.playPlaceDomino();
  };

  const handleNextLevel = useCallback(() => {
    const s = simRef.current;
    if (s.mode === 'DAILY') {
      handleGenerateRandomBoard();
      return;
    }
    if (s.level.seedCode && !s.level.seedCode.startsWith('ENDLESS-')) {
      handleGenerateRandomBoard();
      return;
    }
    const nextIdx = s.levelIndex + 1;
    loadLevel('PUZZLE', nextIdx, 'PREP');
  }, [handleGenerateRandomBoard, loadLevel]);

  // Main Canvas Physics, Contraptions, Pixel-Art Reveal & Acoustic Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const computeLayout = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = container.clientWidth || BOARD_W;
      const ch = container.clientHeight || BOARD_H;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min((cw - 16) / BOARD_W, (ch - 20) / BOARD_H);
      const offsetX = (cw - BOARD_W * scale) * 0.5;
      const offsetY = (ch - BOARD_H * scale) * 0.5;
      simRef.current.scale = scale;
      simRef.current.offsetX = offsetX;
      simRef.current.offsetY = offsetY;
      return { cw, ch, scale, offsetX, offsetY };
    };

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const s = simRef.current;
      return {
        x: (clientX - rect.left - s.offsetX) / s.scale,
        y: (clientY - rect.top - s.offsetY) / s.scale,
      };
    };

    const emitRipple = (x: number, y: number, color: string, maxR = 72) => {
      simRef.current.ripples.push({ x, y, r: 8, maxR, color, life: 1 });
    };

    const emitNotes = (x: number, y: number, color: string, count = 4, includeGlyph = false) => {
      const glyphs = ['♪', '♫', '✦'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 28 + Math.random() * 82;
        simRef.current.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 24,
          size: includeGlyph && i === 0 ? 15 : 3 + Math.random() * 2.8,
          color,
          life: 0.95 + Math.random() * 0.5,
          glyph:
            includeGlyph && i === 0 ? glyphs[Math.floor(Math.random() * glyphs.length)] : undefined,
        });
      }
    };

    const emitRainbowBurst = (x: number, y: number, count = 14) => {
      for (let i = 0; i < count; i++) {
        const col = RAINBOW_HEX[i % RAINBOW_HEX.length];
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 55 + Math.random() * 95;
        simRef.current.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          size: i % 4 === 0 ? 15 : 3.5 + Math.random() * 2.5,
          color: col,
          life: 1.15 + Math.random() * 0.4,
          glyph: i % 4 === 0 ? '★' : undefined,
        });
      }
    };

    const findDeflectorNear = (bx: number, by: number): BrassDeflector | null => {
      for (const df of simRef.current.level.deflectors) {
        if (!df.rotatable && simRef.current.mode !== 'SANDBOX') continue;
        if (Math.hypot(bx - df.x, by - df.y) <= 62) return df;
      }
      return null;
    };

    const findNearestEmptySlot = (bx: number, by: number, maxDist = 46): BridgeSlot | null => {
      const s = simRef.current;
      if (s.mode === 'SANDBOX' || s.slots.length === 0) return null;
      let best: BridgeSlot | null = null;
      let bestD = maxDist;
      for (const sl of s.slots) {
        const covered = s.level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18);
        if (covered) continue;
        const d = Math.hypot(sl.x - bx, sl.y - by);
        if (d < bestD) {
          bestD = d;
          best = sl;
        }
      }
      return best;
    };

    const tryPlaceBridgeDomino = (
      bx: number,
      by: number,
      forcedAngle?: number,
      isFever = false
    ): boolean => {
      const s = simRef.current;
      if (bx < 58 || bx > BOARD_W - 58 || by < 58 || by > BOARD_H - 58) return false;

      const placedCount = s.level.dominoes.filter((d) => d.playerPlaced).length;
      if (placedCount >= s.level.bridgeBudget) return false;

      let px = bx;
      let py = by;
      let ang = forcedAngle ?? 0;

      if (s.mode !== 'SANDBOX') {
        const slot = findNearestEmptySlot(bx, by, 44);
        if (slot) {
          px = slot.x;
          py = slot.y;
          ang = slot.angle;
        } else if (forcedAngle === undefined) {
          let bestD: DominoPiece | null = null;
          let bestDist = Infinity;
          for (const d of s.level.dominoes) {
            const dist = Math.hypot(d.x - bx, d.y - by);
            if (dist < bestDist) {
              bestDist = dist;
              bestD = d;
            }
          }
          ang = bestD ? bestD.angle : 0;
        }
      }

      for (const d of s.level.dominoes) {
        if (Math.hypot(d.x - px, d.y - py) < 18) return false;
      }
      for (const b of s.level.bells) {
        if (Math.hypot(b.x - px, b.y - py) < b.r + 12) return false;
      }
      for (const df of s.level.deflectors) {
        if (Math.hypot(df.x - px, df.y - py) < 34) return false;
      }

      const palette: DominoPiece['color'][] = ['GOLD', 'AMBER', 'TEAL', 'ROSE'];
      const color: DominoPiece['color'] =
        s.mode === 'SANDBOX' ? palette[s.drawNoteSeq % palette.length] : 'GOLD';

      s.level.dominoes.push({
        id: `p-${s.nextId++}`,
        x: px,
        y: py,
        angle: ang,
        fall: 0,
        falling: false,
        fallAngle: ang,
        noteIndex: s.drawNoteSeq++,
        color,
        isFever,
        playerPlaced: true,
        isStarter: s.mode === 'SANDBOX' && s.level.dominoes.length === 0,
      });
      dominoAudio.playPlaceDomino();
      const theme = getDominoTheme(profileRef.current.themeId);
      emitRipple(px, py, isFever ? '#F472B6' : theme.tiles[color].ripple, 38);
      syncHud();
      return true;
    };

    const eraseNear = (bx: number, by: number) => {
      const s = simRef.current;
      let changed = false;
      for (let i = s.level.dominoes.length - 1; i >= 0; i--) {
        const d = s.level.dominoes[i];
        if ((s.mode === 'SANDBOX' || d.playerPlaced) && Math.hypot(d.x - bx, d.y - by) < 24) {
          s.level.dominoes.splice(i, 1);
          changed = true;
        }
      }
      if (s.mode === 'SANDBOX') {
        for (let i = s.level.bells.length - 1; i >= 0; i--) {
          if (Math.hypot(s.level.bells[i].x - bx, s.level.bells[i].y - by) < 34) {
            s.level.bells.splice(i, 1);
            changed = true;
          }
        }
        for (let i = s.level.deflectors.length - 1; i >= 0; i--) {
          if (Math.hypot(s.level.deflectors[i].x - bx, s.level.deflectors[i].y - by) < 38) {
            s.level.deflectors.splice(i, 1);
            changed = true;
          }
        }
        for (let i = s.level.splitters.length - 1; i >= 0; i--) {
          if (Math.hypot(s.level.splitters[i].x - bx, s.level.splitters[i].y - by) < 34) {
            s.level.splitters.splice(i, 1);
            changed = true;
          }
        }
      }
      if (changed) syncHud();
    };

    const handleBoardPointerDown = (
      pt: { x: number; y: number },
      button: number,
      captureEl?: HTMLElement | null,
      pointerId?: number
    ) => {
      const s = simRef.current;
      if (s.phase !== 'PREP') return;
      s.pointerBoard = pt;

      if (button === 2) {
        eraseNear(pt.x, pt.y);
        return;
      }

      if (captureEl && pointerId !== undefined) {
        try {
          captureEl.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
      }

      if (s.mode === 'SANDBOX' && sandboxToolRef.current === 'ERASE') {
        s.erasing = true;
        eraseNear(pt.x, pt.y);
        return;
      }

      if (s.mode === 'SANDBOX' && sandboxToolRef.current === 'BELL') {
        s.level.bells.push({
          id: `sb-b-${s.nextId++}`,
          x: Math.max(70, Math.min(BOARD_W - 70, pt.x)),
          y: Math.max(70, Math.min(BOARD_H - 70, pt.y)),
          r: 24,
          chordIndex: s.level.bells.length % 4,
          rung: false,
          pulse: 1,
        });
        dominoAudio.playChimeBell(s.level.bells.length % 4);
        syncHud();
        return;
      }

      if (s.mode === 'SANDBOX' && sandboxToolRef.current === 'DEFLECTOR') {
        s.level.deflectors.push({
          id: `sb-df-${s.nextId++}`,
          x: Math.max(80, Math.min(BOARD_W - 80, pt.x)),
          y: Math.max(80, Math.min(BOARD_H - 80, pt.y)),
          length: 96,
          angle: Math.PI * 0.25,
          rotatable: true,
          pulse: 1,
        });
        dominoAudio.playRotateClick();
        syncHud();
        return;
      }

      if (s.mode === 'SANDBOX' && sandboxToolRef.current === 'SPLITTER') {
        s.level.splitters.push({
          id: `sb-sp-${s.nextId++}`,
          x: Math.max(80, Math.min(BOARD_W - 80, pt.x)),
          y: Math.max(80, Math.min(BOARD_H - 80, pt.y)),
          angles: [(-38 * Math.PI) / 180, 0, (38 * Math.PI) / 180],
          triggered: false,
          pulse: 1,
        });
        dominoAudio.playSplitterFan();
        syncHud();
        return;
      }

      const df = findDeflectorNear(pt.x, pt.y);
      if (df) {
        s.draggingDeflectorId = df.id;
        s.dragDeflectorMoved = false;
        df.pulse = 0.85;
        return;
      }

      const starterDom = s.level.dominoes.find(
        (d) => d.isStarter && Math.hypot(d.x - pt.x, d.y - pt.y) < 34
      );
      if (starterDom) {
        fireSpark(starterDom);
        return;
      }
      const starterLauncher = s.level.launchers.find(
        (l) => l.autoStart && Math.hypot(l.x - pt.x, l.y - pt.y) < 36
      );
      if (starterLauncher) {
        fireSpark();
        return;
      }

      if (s.mode !== 'SANDBOX') {
        const hitPlacedIdx = s.level.dominoes.findIndex(
          (d) => d.playerPlaced && Math.hypot(d.x - pt.x, d.y - pt.y) < 17
        );
        if (hitPlacedIdx !== -1) {
          s.level.dominoes.splice(hitPlacedIdx, 1);
          dominoAudio.playRotateClick();
          syncHud();
          return;
        }
      }

      s.drawingBridge = true;
      s.lastPlacedPt = pt;
      tryPlaceBridgeDomino(
        pt.x,
        pt.y,
        undefined,
        s.mode === 'SANDBOX' && sandboxToolRef.current === 'FEVER'
      );
    };

    const handleBoardPointerMove = (pt: { x: number; y: number }) => {
      const s = simRef.current;
      s.pointerBoard = pt;

      if (s.phase !== 'PREP') return;

      if (s.erasing) {
        eraseNear(pt.x, pt.y);
        return;
      }

      if (s.draggingDeflectorId) {
        const df = s.level.deflectors.find((item) => item.id === s.draggingDeflectorId);
        if (df) {
          const dist = Math.hypot(pt.x - df.x, pt.y - df.y);
          if (dist > 14) {
            s.dragDeflectorMoved = true;
            const raw = Math.atan2(pt.y - df.y, pt.x - df.x);
            const snapStep = (15 * Math.PI) / 180;
            const nearest = Math.round(raw / snapStep) * snapStep;
            df.angle = Math.abs(raw - nearest) < 0.11 ? nearest : raw;
            df.pulse = 0.7;
            syncHud();
          }
        }
        return;
      }

      if (s.drawingBridge) {
        if (s.mode !== 'SANDBOX') {
          const slot = findNearestEmptySlot(pt.x, pt.y, 40);
          if (slot) {
            tryPlaceBridgeDomino(slot.x, slot.y, slot.angle, false);
            s.lastPlacedPt = { x: slot.x, y: slot.y };
            return;
          }
        }
        if (s.lastPlacedPt) {
          const dx = pt.x - s.lastPlacedPt.x;
          const dy = pt.y - s.lastPlacedPt.y;
          const dist = Math.hypot(dx, dy);
          if (dist >= DOMINO_SPACING) {
            const ang = Math.atan2(dy, dx);
            const lastDom = s.level.dominoes[s.level.dominoes.length - 1];
            if (
              lastDom &&
              lastDom.playerPlaced &&
              Math.hypot(lastDom.x - s.lastPlacedPt.x, lastDom.y - s.lastPlacedPt.y) < 12
            ) {
              lastDom.angle = ang;
              lastDom.fallAngle = ang;
            }
            const nx = s.lastPlacedPt.x + Math.cos(ang) * DOMINO_SPACING;
            const ny = s.lastPlacedPt.y + Math.sin(ang) * DOMINO_SPACING;
            tryPlaceBridgeDomino(
              nx,
              ny,
              ang,
              s.mode === 'SANDBOX' && sandboxToolRef.current === 'FEVER'
            );
            s.lastPlacedPt = { x: nx, y: ny };
          }
        }
        return;
      }

      const hoverDf = findDeflectorNear(pt.x, pt.y);
      s.hoveredDeflectorId = hoverDf ? hoverDf.id : null;
    };

    const handleBoardPointerUp = (captureEl?: HTMLElement | null, pointerId?: number) => {
      const s = simRef.current;
      if (captureEl && pointerId !== undefined) {
        try {
          captureEl.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
      }
      if (s.draggingDeflectorId && !s.dragDeflectorMoved) {
        const df = s.level.deflectors.find((item) => item.id === s.draggingDeflectorId);
        if (df) {
          const step = (15 * Math.PI) / 180;
          df.angle = Math.round((df.angle + step) / step) * step;
          df.pulse = 1;
          dominoAudio.playRotateClick();
          syncHud();
        }
      }
      s.draggingDeflectorId = null;
      s.dragDeflectorMoved = false;
      s.drawingBridge = false;
      s.lastPlacedPt = null;
      s.erasing = false;
    };

    const handleBoardPointerLeave = () => {
      simRef.current.pointerBoard = null;
      simRef.current.hoveredDeflectorId = null;
    };

    pointerBridgeRef.current = {
      down: handleBoardPointerDown,
      move: handleBoardPointerMove,
      up: handleBoardPointerUp,
      leave: handleBoardPointerLeave,
    };

    const onPointerDown = (e: PointerEvent) => {
      handleBoardPointerDown(toBoard(e.clientX, e.clientY), e.button, canvas, e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      handleBoardPointerMove(toBoard(e.clientX, e.clientY));
    };

    const onPointerUp = (e: PointerEvent) => {
      handleBoardPointerUp(canvas, e.pointerId);
    };

    const onPointerLeave = () => {
      handleBoardPointerLeave();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onKeyDown = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.code === 'Escape' && s.isReplaying) {
        e.preventDefault();
        exitCascadeReplay();
        return;
      }
      if (s.isReplaying) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (s.phase === 'PREP') {
          e.preventDefault();
          fireSpark();
        } else if (s.phase === 'COMPLETE' && s.mode !== 'SANDBOX') {
          e.preventDefault();
          handleNextLevel();
        } else if (s.phase === 'PARTIAL') {
          e.preventDefault();
          standUpKeepEdits();
        }
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        standUpKeepEdits();
      } else if (e.code === 'KeyV') {
        e.preventDefault();
        setViewMode((prev) => (prev === '3D' ? '2D' : '3D'));
      } else if (e.code === 'KeyC' && viewModeRef.current === '3D') {
        e.preventDefault();
        setCameraPreset((prev) => (prev === 'iso' ? 'drama' : prev === 'drama' ? 'top' : 'iso'));
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    const knockDomino = (d: DominoPiece, pushAngle: number) => {
      if (d.falling) return;
      d.falling = true;
      const diffFwd = Math.abs(
        Math.atan2(Math.sin(pushAngle - d.angle), Math.cos(pushAngle - d.angle))
      );
      d.fallAngle = diffFwd <= Math.PI * 0.58 ? d.angle : d.angle + Math.PI;
    };

    const triggerLauncher = (launcherId: string) => {
      const s = simRef.current;
      const l = s.level.launchers.find((item) => item.id === launcherId);
      if (!l || l.triggered) return;
      l.triggered = true;
      l.pulse = 1;
      s.marbles.push({
        id: s.nextId++,
        x: l.x + Math.cos(l.angle) * 20,
        y: l.y + Math.sin(l.angle) * 20,
        vx: Math.cos(l.angle) * l.speed,
        vy: Math.sin(l.angle) * l.speed,
        r: 11,
        active: true,
        life: 4.8,
        trail: [{ x: l.x, y: l.y }],
        deflectorCooldown: 0,
      });
      dominoAudio.playMarbleLaunch();
      emitRipple(l.x, l.y, '#FBBF24', 60);
    };

    const triggerSplitter = (sp: DominoSplitter) => {
      if (sp.triggered) return;
      sp.triggered = true;
      sp.pulse = 1;
      simRef.current.beatPulse = Math.max(simRef.current.beatPulse, 0.75);
      dominoAudio.playSplitterFan();
      emitRipple(sp.x, sp.y, '#38BDF8', 95);
      emitRainbowBurst(sp.x, sp.y, 12);

      // Push dominoes along every fan prong!
      const s = simRef.current;
      for (const ang of sp.angles) {
        const px = sp.x + Math.cos(ang) * 44;
        const py = sp.y + Math.sin(ang) * 44;
        emitRipple(px, py, '#FDE047', 45);
        for (const d of s.level.dominoes) {
          if (d.falling) continue;
          if (Math.hypot(d.x - px, d.y - py) < 42 || Math.hypot(d.x - sp.x, d.y - sp.y) < 62) {
            knockDomino(d, ang);
          }
        }
      }
      syncHud();
    };

    const triggerJumpPad = (jp: SpringJumpPad) => {
      if (jp.triggered) return;
      jp.triggered = true;
      jp.pulse = 1;
      simRef.current.beatPulse = Math.max(simRef.current.beatPulse, 0.8);
      dominoAudio.playSpringBoing();
      emitRipple(jp.x, jp.y, '#34D399', 82);
      emitNotes(jp.x, jp.y, '#6EE7B7', 8, true);

      const s = simRef.current;
      // Gentle shockwave also wakes any side wing dominoes right next to the spring pad
      for (const d of s.level.dominoes) {
        if (!d.falling && Math.hypot(d.x - jp.x, d.y - jp.y) < 52) {
          knockDomino(d, Math.atan2(d.y - jp.y, d.x - jp.x));
        }
      }

      const dist = Math.hypot(jp.targetX - jp.x, jp.targetY - jp.y);
      s.jumpers.push({
        id: s.nextId++,
        startX: jp.x,
        startY: jp.y,
        targetX: jp.targetX,
        targetY: jp.targetY,
        progress: 0,
        duration: Math.max(0.42, Math.min(0.75, dist / 460)),
        color: '#34D399',
        landed: false,
      });
      syncHud();
    };

    const ringBell = (b: DominoLevelDef['bells'][number]) => {
      if (b.rung) return;
      b.rung = true;
      b.pulse = 1;
      simRef.current.beatPulse = 1;
      dominoAudio.playChimeBell(b.chordIndex);
      emitRipple(b.x, b.y, '#FDE047', 124);
      emitNotes(b.x, b.y, '#FDE047', 12, true);

      const s = simRef.current;
      for (const d of s.level.dominoes) {
        if (d.falling) continue;
        if (Math.hypot(d.x - b.x, d.y - b.y) < b.r + 42) {
          d.falling = true;
          d.fallAngle = d.angle;
        }
      }
      if (b.triggersLauncherId) {
        const lid = b.triggersLauncherId;
        window.setTimeout(() => {
          if (simRef.current.phase === 'RUNNING') triggerLauncher(lid);
        }, 120);
      }
      syncHud();
    };

    const stepSimulation = (rawDt: number) => {
      const s = simRef.current;
      const feverMult = s.feverTimer > 0 ? 1.35 : 1;
      const slowScale = s.slowMoTimer > 0 ? 0.45 : 1;
      if (s.slowMoTimer > 0) s.slowMoTimer = Math.max(0, s.slowMoTimer - rawDt);
      if (s.feverTimer > 0) s.feverTimer = Math.max(0, s.feverTimer - rawDt);
      if (s.beatPulse > 0) s.beatPulse = Math.max(0, s.beatPulse - rawDt * 3.4);

      const dt = rawDt * slowScale * feverMult;
      s.elapsed += rawDt;

      // Smoothly animate Pixel-Art Reveal progress!
      const totalDom = Math.max(1, s.level.dominoes.length);
      const fallenDom = s.level.dominoes.filter((d) => d.falling).length;
      const targetReveal =
        s.phase === 'COMPLETE' ? 1 : s.phase === 'RUNNING' ? fallenDom / totalDom : 0;
      s.revealAmount += (targetReveal - s.revealAmount) * Math.min(1, rawDt * 4.5);

      for (const l of s.level.launchers) {
        if (l.pulse > 0) l.pulse = Math.max(0, l.pulse - rawDt * 2.6);
      }
      for (const df of s.level.deflectors) {
        if (df.pulse > 0) df.pulse = Math.max(0, df.pulse - rawDt * 2.8);
      }
      for (const b of s.level.bells) {
        if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - rawDt * 1.9);
      }
      for (const sp of s.level.splitters) {
        if (sp.pulse > 0) sp.pulse = Math.max(0, sp.pulse - rawDt * 2.2);
      }
      for (const jp of s.level.jumpPads) {
        if (jp.pulse > 0) jp.pulse = Math.max(0, jp.pulse - rawDt * 2.2);
      }

      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const r = s.ripples[i];
        r.life -= rawDt * 1.3;
        r.r += (r.maxR - r.r) * Math.min(1, rawDt * 6.5);
        if (r.life <= 0) s.ripples.splice(i, 1);
      }
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.vy -= 14 * rawDt;
        p.life -= rawDt * 0.92;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      if (s.phase !== 'RUNNING') return;

      const theme = getDominoTheme(profileRef.current.themeId);
      let anythingMoving = false;

      // 1. Update tipping dominoes
      for (const d of s.level.dominoes) {
        if (!d.falling) continue;
        if (d.fall < 1) {
          d.fall = Math.min(1, d.fall + dt * 2.8);
          anythingMoving = true;
        }
        if (d.fall >= 0.32 && !d.triggeredNext) {
          d.triggeredNext = true;
          s.lastFallenPt = { x: d.x, y: d.y };

          if (d.isFever) {
            s.feverTimer = 2.4;
            s.beatPulse = 1;
            dominoAudio.playRainbowFever();
            emitRainbowBurst(d.x, d.y, 18);
            emitRipple(d.x, d.y, '#F472B6', 105);
          } else {
            const isFeverNow = s.feverTimer > 0;
            dominoAudio.playDominoNote(d.noteIndex, d.color === 'GOLD', isFeverNow);
            const pal = theme.tiles[d.color];
            emitRipple(
              d.x,
              d.y,
              isFeverNow ? RAINBOW_HEX[d.noteIndex % RAINBOW_HEX.length] : pal.ripple,
              isFeverNow ? 80 : 66
            );
            emitNotes(
              d.x,
              d.y,
              isFeverNow ? RAINBOW_HEX[(d.noteIndex + 2) % RAINBOW_HEX.length] : pal.top,
              isFeverNow ? 5 : 3,
              d.noteIndex % 4 === 0
            );
          }

          const tipX = d.x + Math.cos(d.fallAngle) * 24;
          const tipY = d.y + Math.sin(d.fallAngle) * 24;

          for (const other of s.level.dominoes) {
            if (other.falling || other.id === d.id) continue;
            const dTip = Math.hypot(other.x - tipX, other.y - tipY);
            const dx = other.x - d.x;
            const dy = other.y - d.y;
            const dCenter = Math.hypot(dx, dy);
            const fwdDot =
              dCenter > 1e-4
                ? (dx * Math.cos(d.fallAngle) + dy * Math.sin(d.fallAngle)) / dCenter
                : 1;
            if (dTip < 40 || (dCenter < 42 && fwdDot > -0.15)) {
              knockDomino(other, d.fallAngle);
            }
          }

          for (const l of s.level.launchers) {
            if (!l.triggered && Math.hypot(l.x - tipX, l.y - tipY) < 52) {
              triggerLauncher(l.id);
            }
          }

          for (const b of s.level.bells) {
            if (!b.rung && Math.hypot(b.x - tipX, b.y - tipY) < b.r + 32) {
              ringBell(b);
            }
          }

          for (const sp of s.level.splitters) {
            if (!sp.triggered && Math.hypot(sp.x - tipX, sp.y - tipY) < 48) {
              triggerSplitter(sp);
            }
          }

          for (const jp of s.level.jumpPads) {
            if (!jp.triggered && Math.hypot(jp.x - tipX, jp.y - tipY) < 50) {
              triggerJumpPad(jp);
            }
          }

          const remainingUpright = s.level.dominoes.filter((item) => !item.falling).length;
          if (remainingUpright === 0 && s.level.dominoes.length >= 8) {
            s.slowMoTimer = 0.42;
          }
          syncHud();
        }
      }

      // 2. Update Airborne Spring Jumpers (3D parabolic leap!)
      for (const j of s.jumpers) {
        if (j.landed) continue;
        anythingMoving = true;
        j.progress = Math.min(1, j.progress + rawDt / j.duration);
        if (j.progress >= 1) {
          j.landed = true;
          s.beatPulse = Math.max(s.beatPulse, 0.85);
          dominoAudio.playBrassPing();
          emitRipple(j.targetX, j.targetY, '#34D399', 96);
          emitRainbowBurst(j.targetX, j.targetY, 10);

          const landAng = Math.atan2(j.targetY - j.startY, j.targetX - j.startX);
          for (const d of s.level.dominoes) {
            if (!d.falling && Math.hypot(d.x - j.targetX, d.y - j.targetY) < 56) {
              knockDomino(d, landAng);
            }
          }
          for (const sp of s.level.splitters) {
            if (!sp.triggered && Math.hypot(sp.x - j.targetX, sp.y - j.targetY) < 58) {
              triggerSplitter(sp);
            }
          }
          for (const b of s.level.bells) {
            if (!b.rung && Math.hypot(b.x - j.targetX, b.y - j.targetY) < b.r + 38) {
              ringBell(b);
            }
          }
          for (const l of s.level.launchers) {
            if (!l.triggered && Math.hypot(l.x - j.targetX, l.y - j.targetY) < 52) {
              triggerLauncher(l.id);
            }
          }
          syncHud();
        }
      }

      // 3. Update Rolling Brass Marbles (4 substeps)
      const subDt = dt / 4;
      for (const m of s.marbles) {
        if (!m.active) continue;
        anythingMoving = true;
        m.life -= dt;
        if (m.life <= 0) {
          m.active = false;
          continue;
        }

        for (let step = 0; step < 4 && m.active; step++) {
          if (m.deflectorCooldown > 0) m.deflectorCooldown = Math.max(0, m.deflectorCooldown - subDt);
          m.x += m.vx * subDt;
          m.y += m.vy * subDt;

          if (m.x < 52) {
            m.x = 52;
            m.vx = Math.abs(m.vx) * 0.88;
            dominoAudio.playBrassPing();
          } else if (m.x > BOARD_W - 52) {
            m.x = BOARD_W - 52;
            m.vx = -Math.abs(m.vx) * 0.88;
            dominoAudio.playBrassPing();
          }
          if (m.y < 52) {
            m.y = 52;
            m.vy = Math.abs(m.vy) * 0.88;
            dominoAudio.playBrassPing();
          } else if (m.y > BOARD_H - 52) {
            m.y = BOARD_H - 52;
            m.vy = -Math.abs(m.vy) * 0.88;
            dominoAudio.playBrassPing();
          }

          if (m.deflectorCooldown <= 0) {
            for (const df of s.level.deflectors) {
              const half = df.length * 0.5;
              const x1 = df.x - Math.cos(df.angle) * half;
              const y1 = df.y - Math.sin(df.angle) * half;
              const x2 = df.x + Math.cos(df.angle) * half;
              const y2 = df.y + Math.sin(df.angle) * half;
              const cp = closestPointOnSeg(m.x, m.y, x1, y1, x2, y2);
              const dx = m.x - cp.x;
              const dy = m.y - cp.y;
              const dist = Math.hypot(dx, dy);
              if (dist < m.r + 5) {
                const nx = dist > 1e-4 ? dx / dist : -Math.sin(df.angle);
                const ny = dist > 1e-4 ? dy / dist : Math.cos(df.angle);
                const vn = m.vx * nx + m.vy * ny;
                if (vn < 0) {
                  m.vx -= 2 * vn * nx;
                  m.vy -= 2 * vn * ny;
                  m.x = cp.x + nx * (m.r + 6);
                  m.y = cp.y + ny * (m.r + 6);
                  m.deflectorCooldown = 0.08;
                  df.pulse = 1;
                  dominoAudio.playBrassPing();
                  emitRipple(cp.x, cp.y, '#FDE047', 68);
                  emitNotes(cp.x, cp.y, '#FDE047', 6, false);
                  break;
                }
              }
            }
          }

          const moveAng = Math.atan2(m.vy, m.vx);
          for (const d of s.level.dominoes) {
            if (!d.falling && Math.hypot(d.x - m.x, d.y - m.y) < m.r + 18) {
              knockDomino(d, moveAng);
            }
          }
          for (const b of s.level.bells) {
            if (!b.rung && Math.hypot(b.x - m.x, b.y - m.y) < m.r + b.r + 6) {
              ringBell(b);
            }
          }
          for (const sp of s.level.splitters) {
            if (!sp.triggered && Math.hypot(sp.x - m.x, sp.y - m.y) < m.r + 24) {
              triggerSplitter(sp);
            }
          }
          for (const jp of s.level.jumpPads) {
            if (!jp.triggered && Math.hypot(jp.x - m.x, jp.y - m.y) < m.r + 24) {
              triggerJumpPad(jp);
            }
          }
          for (const l of s.level.launchers) {
            if (!l.triggered && Math.hypot(l.x - m.x, l.y - m.y) < m.r + 24) {
              triggerLauncher(l.id);
            }
          }
        }

        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 22) m.trail.shift();
      }

      // 4. Settle & Score + Minimalist Genius Bonus!
      if (!anythingMoving) {
        s.idleTimer += rawDt;

        // Clean replay / clip recording hold: let pixel-art reveal & finale chord ring out, then stop recording
        if (s.isReplaying) {
          if (s.idleTimer >= 0.45 && !s.replayFinalePlayed) {
            s.replayFinalePlayed = true;
            const totalD = s.level.dominoes.length;
            const fallenD = s.level.dominoes.filter((d) => d.falling).length;
            const totalB = s.level.bells.length;
            const rungB = s.level.bells.filter((b) => b.rung).length;
            const ratio = (fallenD + rungB) / Math.max(1, totalD + totalB);
            dominoAudio.playGrandFinale(ratio >= 0.98);
            if (ratio >= 0.8) {
              emitRainbowBurst(BOARD_W * 0.5, BOARD_H * 0.5, 28);
            }
          }
          if (s.idleTimer >= 1.35 && isRecordingRef.current) {
            stopRecording();
          }
          return;
        }

        if (s.idleTimer >= 0.68) {
          const totalD = s.level.dominoes.length;
          const fallenD = s.level.dominoes.filter((d) => d.falling).length;
          const totalB = s.level.bells.length;
          const rungB = s.level.bells.filter((b) => b.rung).length;
          const ratio = (fallenD + rungB) / Math.max(1, totalD + totalB);

          if (s.mode === 'SANDBOX') {
            dominoAudio.playGrandFinale(ratio >= 0.98);
            s.phase = 'PREP';
            syncHud();
            return;
          }

          const cleared = ratio >= 0.8;
          const stars = ratio >= 0.999 ? 3 : ratio >= 0.9 ? 2 : cleared ? 1 : 0;
          s.starsEarned = stars;

          const placedCount = s.level.dominoes.filter((d) => d.playerPlaced).length;
          const sparedTiles = Math.max(0, s.level.bridgeBudget - placedCount);
          const minimalist = cleared && s.level.bridgeBudget > 0 && sparedTiles >= 1;
          s.minimalistEarned = minimalist;

          if (cleared) {
            const pts =
              fallenD * 35 +
              rungB * 150 +
              (stars === 3 ? 400 : 0) +
              (minimalist ? 250 : 0);
            s.score += pts;
            const prev = profileRef.current;
            const isCampaignBoard =
              s.mode === 'PUZZLE' && !s.level.isProcedural && s.levelIndex <= DOMINO_LEVELS.length;
            const dailyStreakVal =
              s.mode === 'DAILY' ? updateDailyStreak('gamepad_domino_daily') : prev.dailyStreak;
            const nextProfile: DominoProfile = {
              ...prev,
              bestScore: Math.max(prev.bestScore, s.score),
              starsByLevel: isCampaignBoard
                ? {
                    ...prev.starsByLevel,
                    [s.levelIndex]: Math.max(prev.starsByLevel[s.levelIndex] || 0, stars),
                  }
                : prev.starsByLevel,
              minimalistByLevel: isCampaignBoard
                ? {
                    ...prev.minimalistByLevel,
                    [s.levelIndex]: Boolean(prev.minimalistByLevel[s.levelIndex] || minimalist),
                  }
                : prev.minimalistByLevel,
              dailyCompletedDate:
                s.mode === 'DAILY' ? getDailyUtcSeed() : prev.dailyCompletedDate,
              dailyStreak: dailyStreakVal,
              endlessCleared:
                s.level.isProcedural && s.mode === 'PUZZLE'
                  ? (prev.endlessCleared || 0) + 1
                  : prev.endlessCleared,
            };
            saveDominoProfile(nextProfile);
            setProfile(nextProfile);
            dominoAudio.playGrandFinale(stars === 3);
            emitRainbowBurst(BOARD_W * 0.5, BOARD_H * 0.5, 28);
            s.phase = 'COMPLETE';
          } else {
            s.phase = 'PARTIAL';
          }
          syncHud();
        }
      } else {
        s.idleTimer = 0;
      }
    };

    const drawPillTag = (
      x: number,
      y: number,
      text: string,
      bg: string,
      border: string,
      fg: string
    ) => {
      ctx.save();
      ctx.font = '800 11px sans-serif';
      const w = ctx.measureText(text).width + 16;
      const h = 21;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    };

    const drawPixelArtMosaic = () => {
      const s = simRef.current;
      const art = PIXEL_ART_LIBRARY[s.level.pixelArt];
      if (!art) return;

      const rows = art.grid.length;
      const cols = art.grid[0].length;
      const cellSize = 36;
      const gap = 5;
      const totalW = cols * (cellSize + gap) - gap;
      const totalH = rows * (cellSize + gap) - gap;
      const startX = (BOARD_W - totalW) * 0.5;
      const startY = (BOARD_H - totalH) * 0.5;

      // Collect non-empty cells ordered cleanly so they bloom in a hypnotic wave!
      const litCells: { r: number; c: number; ch: '1' | '2' | '3' }[] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = art.grid[r][c];
          if (ch === '1' || ch === '2' || ch === '3') {
            litCells.push({ r, c, ch });
          }
        }
      }

      const activeCount = Math.floor(s.revealAmount * litCells.length);

      ctx.save();
      litCells.forEach((cell, idx) => {
        const x = startX + cell.c * (cellSize + gap);
        const y = startY + cell.r * (cellSize + gap);
        const revealed = idx < activeCount;
        const color = art.colors[cell.ch];

        if (!revealed) {
          // Subtle ghost silhouette hint etched into the slate!
          ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
          ctx.beginPath();
          ctx.roundRect(x, y, cellSize, cellSize, 7);
          ctx.fill();
        } else {
          const alpha = s.phase === 'COMPLETE' ? 0.52 : 0.28;
          ctx.globalAlpha = alpha;
          ctx.shadowColor = color;
          ctx.shadowBlur = s.phase === 'COMPLETE' ? 20 : 10;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(x, y, cellSize, cellSize, 7);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }
      });
      ctx.restore();
    };

    const drawAlwaysOnMarbleBeams = () => {
      const s = simRef.current;
      if (s.phase !== 'PREP') return;

      for (let i = 0; i < s.level.launchers.length; i++) {
        const trace = traceMarbleBeam(s.level, i);
        if (trace.pts.length < 2) continue;
        const locked = Boolean(trace.hitTarget);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(trace.pts[0].x, trace.pts[0].y);
        for (let j = 1; j < trace.pts.length; j++) ctx.lineTo(trace.pts[j].x, trace.pts[j].y);
        ctx.strokeStyle = locked ? 'rgba(52, 211, 153, 0.85)' : 'rgba(253, 224, 71, 0.62)';
        ctx.lineWidth = locked ? 3.2 : 2.5;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -s.elapsed * 48;
        ctx.stroke();
        ctx.restore();

        if (trace.hitTarget) {
          const pulseR = 16 + Math.sin(s.elapsed * 6) * 3;
          ctx.save();
          ctx.beginPath();
          ctx.arc(trace.hitTarget.x, trace.hitTarget.y, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const renderFrame = () => {
      const { cw, ch, scale, offsetX, offsetY } = computeLayout();
      const s = simRef.current;
      const theme = getDominoTheme(profileRef.current.themeId);

      ctx.fillStyle = theme.backdrop;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle rhythmic camera pulse on bell chimes + celebratory breathing on complete!
      const camZoom =
        1 + s.beatPulse * 0.012 + (s.phase === 'COMPLETE' ? 0.02 + Math.sin(s.elapsed * 2) * 0.008 : 0);

      ctx.save();
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-cw * 0.5, -ch * 0.5);
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Tabletop Outer Frame (styled by unlocked Theme!)
      ctx.fillStyle = theme.frameFill;
      ctx.beginPath();
      ctx.roundRect(22, 22, BOARD_W - 44, BOARD_H - 44, 24);
      ctx.fill();
      ctx.strokeStyle = s.feverTimer > 0 ? RAINBOW_HEX[Math.floor(s.elapsed * 8) % RAINBOW_HEX.length] : theme.frameStroke;
      ctx.lineWidth = s.feverTimer > 0 ? 4.5 : 3.5;
      ctx.stroke();

      // Matte Tabletop Surface
      const slateGrad = ctx.createRadialGradient(
        BOARD_W * 0.5,
        BOARD_H * 0.45,
        40,
        BOARD_W * 0.5,
        BOARD_H * 0.5,
        540
      );
      slateGrad.addColorStop(0, theme.surfaceInner);
      slateGrad.addColorStop(1, theme.surfaceOuter);
      ctx.fillStyle = slateGrad;
      ctx.beginPath();
      ctx.roundRect(40, 40, BOARD_W - 80, BOARD_H - 80, 15);
      ctx.fill();
      ctx.strokeStyle = theme.surfaceRim;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Acoustic dot grid
      ctx.fillStyle = theme.dotColor;
      for (let gx = 78; gx <= BOARD_W - 78; gx += 42) {
        for (let gy = 78; gy <= BOARD_H - 78; gy += 42) {
          ctx.fillRect(gx - 1, gy - 1, 2, 2);
        }
      }

      // Secret Glowing Pixel-Art Mosaic Reveal beneath the tracks!
      drawPixelArtMosaic();

      // Relay Bell -> Launcher glowing wire links
      for (const b of s.level.bells) {
        if (!b.triggersLauncherId) continue;
        const target = s.level.launchers.find((l) => l.id === b.triggersLauncherId);
        if (!target) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.quadraticCurveTo(
          (b.x + target.x) * 0.5,
          (b.y + target.y) * 0.5 - 35,
          target.x,
          target.y
        );
        ctx.strokeStyle = b.rung ? 'rgba(253, 224, 71, 0.8)' : 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = -s.elapsed * 26;
        ctx.stroke();
        ctx.restore();
      }

      // Snap-To-Slot Golden Bridge Guides during PREP
      if (s.phase === 'PREP' && s.mode !== 'SANDBOX' && s.slots.length > 0) {
        let labeledGap = false;
        s.level.hints.forEach((h, hIdx) => {
          const gapSlots = s.slots.filter((sl) => sl.hintIdx === hIdx);
          const hasEmpty = gapSlots.some(
            (sl) => !s.level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18)
          );
          if (!hasEmpty) return;

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(h.x1, h.y1);
          ctx.lineTo(h.x2, h.y2);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.2)';
          ctx.lineWidth = 34;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();

          if (!labeledGap) {
            labeledGap = true;
            const mx = (h.x1 + h.x2) * 0.5;
            const my = Math.min(h.y1, h.y2) - 36;
            drawPillTag(
              mx,
              Math.max(66, my),
              'TAP OR DRAG HERE',
              'rgba(24, 20, 8, 0.92)',
              'rgba(250, 204, 21, 0.85)',
              '#FEF08A'
            );
          }
        });

        const pulse = 0.55 + 0.45 * Math.sin(s.elapsed * 4.5);
        for (const sl of s.slots) {
          const filled = s.level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18);
          if (filled) continue;
          ctx.save();
          ctx.translate(sl.x, sl.y);
          ctx.rotate(sl.angle);
          ctx.fillStyle = `rgba(250, 204, 21, ${0.12 + pulse * 0.12})`;
          ctx.strokeStyle = `rgba(254, 240, 138, ${0.65 + pulse * 0.3})`;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.roundRect(-5.5, -13, 11, 26, 3);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Always-on Marble Beams
      drawAlwaysOnMarbleBeams();

      // Expanding Ripples
      for (const r of s.ripples) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.life * 0.58);
        ctx.lineWidth = 2.6 * r.life;
        ctx.stroke();
        ctx.restore();
      }

      // Render Spring Jump Pads & Parabolic Sky-Arc Preview!
      for (const jp of s.level.jumpPads) {
        // Dashed airborne arc preview from pad -> landing target
        ctx.save();
        const midX = (jp.x + jp.targetX) * 0.5;
        const midY = (jp.y + jp.targetY) * 0.5 - 75;
        ctx.beginPath();
        ctx.moveTo(jp.x, jp.y);
        ctx.quadraticCurveTo(midX, midY, jp.targetX, jp.targetY);
        ctx.strokeStyle = jp.triggered ? 'rgba(52, 211, 153, 0.7)' : 'rgba(52, 211, 153, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -s.elapsed * 34;
        ctx.stroke();
        ctx.restore();

        // Concentric landing pad target
        ctx.save();
        ctx.beginPath();
        ctx.arc(jp.targetX, jp.targetY, 19, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(jp.targetX, jp.targetY, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.fill();
        ctx.restore();

        // Spring launch pad body
        const sc = 1 + jp.pulse * 0.25;
        ctx.save();
        ctx.translate(jp.x, jp.y);
        ctx.scale(sc, sc);
        ctx.shadowColor = '#34D399';
        ctx.shadowBlur = jp.triggered ? 22 : 12;
        ctx.fillStyle = '#064E3B';
        ctx.strokeStyle = '#6EE7B7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner coiled spring icon
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Render 1->3 Prism Splitters!
      for (const sp of s.level.splitters) {
        const sc = 1 + sp.pulse * 0.22;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(sc, sc);

        // Outward directional prongs
        for (const ang of sp.angles) {
          ctx.save();
          ctx.rotate(ang);
          ctx.strokeStyle = sp.triggered ? '#FEF08A' : '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(30, 0);
          ctx.lineTo(24, -5);
          ctx.moveTo(30, 0);
          ctx.lineTo(24, 5);
          ctx.stroke();
          ctx.restore();
        }

        // Faceted Prism Hexagon Core
        ctx.shadowColor = sp.triggered ? '#FDE047' : '#38BDF8';
        ctx.shadowBlur = sp.triggered ? 24 : 14;
        ctx.fillStyle = sp.triggered ? '#F59E0B' : '#0EA5E9';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const vx = Math.cos(a) * 18;
          const vy = Math.sin(a) * 18;
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Render Brass Marble Launchers
      for (const l of s.level.launchers) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.angle);

        ctx.fillStyle = '#3F2E1E';
        ctx.strokeStyle = l.triggered ? '#64748B' : '#F59E0B';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.roundRect(-24, -15, 48, 30, 14);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = l.triggered ? '#94A3B8' : '#FEF08A';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(5, -7);
        ctx.lineTo(15, 0);
        ctx.lineTo(5, 7);
        ctx.stroke();

        if (!l.triggered) {
          const mg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
          mg.addColorStop(0, '#FEF9C3');
          mg.addColorStop(0.5, '#F59E0B');
          mg.addColorStop(1, '#92400E');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(-4, 0, 10.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (l.autoStart && !l.triggered && s.phase === 'PREP') {
          drawPillTag(l.x, l.y - 34, 'TAP TO SPARK', 'rgba(24, 20, 8, 0.92)', '#FACC15', '#FEF08A');
        }
      }

      // Render Rotatable Brass Deflectors
      let labeledDeflector = false;
      for (const df of s.level.deflectors) {
        const isActive = s.draggingDeflectorId === df.id || s.hoveredDeflectorId === df.id;
        ctx.save();
        ctx.translate(df.x, df.y);

        if (s.phase === 'PREP' && (df.rotatable || s.mode === 'SANDBOX')) {
          ctx.beginPath();
          ctx.arc(0, 0, df.length * 0.56, 0, Math.PI * 2);
          ctx.strokeStyle = isActive ? 'rgba(253, 224, 71, 0.85)' : 'rgba(251, 191, 36, 0.38)';
          ctx.lineWidth = isActive ? 2.4 : 1.6;
          ctx.setLineDash([6, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.rotate(df.angle);
        ctx.shadowColor = '#FBBF24';
        ctx.shadowBlur = isActive || df.pulse > 0.1 ? 20 : 10;

        const half = df.length * 0.5;
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-half, -6.5, df.length, 13, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isActive ? '#FEF9C3' : '#FDE047';
        for (const knobX of [-half + 2, 0, half - 2]) {
          ctx.beginPath();
          ctx.arc(knobX, 0, knobX === 0 ? 5.5 : 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (
          s.phase === 'PREP' &&
          s.mode !== 'SANDBOX' &&
          df.rotatable &&
          !labeledDeflector &&
          !checkAllBeamsLocked(s.level)
        ) {
          labeledDeflector = true;
          const tagY = df.y < 220 ? df.y - 62 : df.y + 62;
          drawPillTag(
            Math.max(135, Math.min(BOARD_W - 135, df.x)),
            Math.max(66, Math.min(BOARD_H - 66, tagY)),
            'TAP OR DRAG TO TURN ↻',
            'rgba(24, 20, 8, 0.92)',
            'rgba(250, 204, 21, 0.85)',
            '#FEF08A'
          );
        }
      }

      // Render Crystal Chime Bells
      for (const b of s.level.bells) {
        const sc = 1 + b.pulse * 0.22;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(sc, sc);

        ctx.shadowColor = b.rung ? '#FDE047' : '#38BDF8';
        ctx.shadowBlur = b.rung ? 26 : 14;

        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.rung ? 'rgba(253, 224, 71, 0.32)' : 'rgba(56, 189, 248, 0.18)';
        ctx.fill();
        ctx.strokeStyle = b.rung ? '#FEF08A' : '#7DD3FC';
        ctx.lineWidth = 3.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.54, 0, Math.PI * 2);
        ctx.fillStyle = b.rung ? '#FDE047' : '#38BDF8';
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.font = '800 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0F172A';
        ctx.fillText('♪', 0, 1);
        ctx.restore();
      }

      // Render Chunky 2.5D Dominoes (with Iridescent Rainbow Fever tiles!)
      for (const d of s.level.dominoes) {
        const pal = theme.tiles[d.color];
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.falling ? d.fallAngle : d.angle);

        const shadowLen = 11 + d.fall * 24;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.beginPath();
        ctx.roundRect(-4, -12.5, shadowLen + 5, 25, 4);
        ctx.fill();

        const bodyW = 10 + d.fall * 21;
        const bodyH = 25;
        ctx.fillStyle = d.isFever ? '#7C3AED' : pal.side;
        ctx.beginPath();
        ctx.roundRect(-5, -bodyH * 0.5 + 2.5, bodyW + 1.5, bodyH, 3.5);
        ctx.fill();

        if (d.isFever) {
          const grad = ctx.createLinearGradient(-5, -12, bodyW, 12);
          const shift = Math.floor(s.elapsed * 5);
          grad.addColorStop(0, RAINBOW_HEX[shift % RAINBOW_HEX.length]);
          grad.addColorStop(0.5, RAINBOW_HEX[(shift + 2) % RAINBOW_HEX.length]);
          grad.addColorStop(1, RAINBOW_HEX[(shift + 4) % RAINBOW_HEX.length]);
          ctx.shadowColor = '#F472B6';
          ctx.shadowBlur = 18;
          ctx.fillStyle = grad;
        } else {
          ctx.shadowColor = pal.glow;
          ctx.shadowBlur = d.falling ? 16 : d.isStarter ? 18 : 6;
          ctx.fillStyle = d.falling ? pal.top : pal.face;
        }
        ctx.beginPath();
        ctx.roundRect(-5, -bodyH * 0.5, bodyW, bodyH, 3.5);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = d.falling || d.isFever ? '#FFFFFF' : pal.top;
        ctx.lineWidth = d.playerPlaced || d.isFever ? 2 : 1.4;
        ctx.stroke();

        ctx.fillStyle = d.falling ? pal.side : 'rgba(255, 255, 255, 0.72)';
        const midX = -5 + bodyW * 0.5;
        ctx.fillRect(midX - 0.6, -bodyH * 0.38, 1.2, bodyH * 0.76);
        ctx.beginPath();
        ctx.arc(midX, -6.5, 1.5, 0, Math.PI * 2);
        ctx.arc(midX, 6.5, 1.5, 0, Math.PI * 2);
        ctx.fill();

        if (d.isStarter && !d.falling && s.phase === 'PREP') {
          const haloR = 21 + Math.sin(s.elapsed * 5.2) * 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, haloR, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        ctx.restore();

        if (d.isStarter && !d.falling && s.phase === 'PREP') {
          const ready =
            s.mode === 'SANDBOX' ||
            (countUnfilledSlots(s.level, s.slots) === 0 && checkAllBeamsLocked(s.level));
          drawPillTag(
            Math.max(96, d.x),
            Math.max(66, d.y - 36),
            ready ? 'TAP TO SPARK!' : 'START',
            ready ? '#FACC15' : 'rgba(24, 20, 8, 0.9)',
            '#FEF08A',
            ready ? '#0F172A' : '#FEF08A'
          );
        }
      }

      // Cursor Ghost Domino Preview
      if (
        s.phase === 'PREP' &&
        s.pointerBoard &&
        !s.draggingDeflectorId &&
        !s.hoveredDeflectorId &&
        (s.mode !== 'SANDBOX' ||
          sandboxToolRef.current === 'DRAW' ||
          sandboxToolRef.current === 'FEVER')
      ) {
        const placedCount = s.level.dominoes.filter((d) => d.playerPlaced).length;
        if (placedCount < s.level.bridgeBudget) {
          const pt = s.pointerBoard;
          const snap = s.mode !== 'SANDBOX' ? findNearestEmptySlot(pt.x, pt.y, 44) : null;
          const gx = snap ? snap.x : pt.x;
          const gy = snap ? snap.y : pt.y;
          const ga = snap ? snap.angle : 0;
          if (gx > 58 && gx < BOARD_W - 58 && gy > 58 && gy < BOARD_H - 58) {
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(ga);
            ctx.globalAlpha = snap ? 0.78 : 0.35;
            ctx.fillStyle = sandboxToolRef.current === 'FEVER' ? '#F472B6' : '#FACC15';
            ctx.strokeStyle = '#FEF9C3';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-5, -12.5, 10, 25, 3.5);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      if (s.phase === 'PARTIAL' && s.lastFallenPt) {
        const r = 24 + Math.sin(s.elapsed * 6) * 4;
        ctx.save();
        ctx.beginPath();
        ctx.arc(s.lastFallenPt.x, s.lastFallenPt.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Render Active Rolling Golden Marbles
      for (const m of s.marbles) {
        if (!m.active) continue;
        if (m.trail.length > 1) {
          for (let i = 1; i < m.trail.length; i++) {
            const p0 = m.trail[i - 1];
            const p1 = m.trail[i];
            const ratio = i / m.trail.length;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = '#FBBF24';
            ctx.globalAlpha = ratio * 0.58;
            ctx.lineWidth = m.r * 1.25 * ratio;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.save();
        ctx.shadowColor = '#FBBF24';
        ctx.shadowBlur = 18;
        const mg = ctx.createRadialGradient(m.x - 3, m.y - 3, 1, m.x, m.y, m.r);
        mg.addColorStop(0, '#FEFCE8');
        mg.addColorStop(0.5, '#FACC15');
        mg.addColorStop(1, '#B45309');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Render 3D Airborne Spring Jumpers (parabolic arc + shrinking ground shadow!)
      for (const j of s.jumpers) {
        if (j.landed) continue;
        const t = j.progress;
        const gx = j.startX + (j.targetX - j.startX) * t;
        const gy = j.startY + (j.targetY - j.startY) * t;
        const arcHeight = Math.sin(t * Math.PI) * 84;
        const orbScale = 1 + Math.sin(t * Math.PI) * 0.72;

        // Ground shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(gx, gy, 11 * (1.15 - Math.sin(t * Math.PI) * 0.45), 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Luminous flying orb
        ctx.shadowColor = '#34D399';
        ctx.shadowBlur = 22;
        const og = ctx.createRadialGradient(gx - 3, gy - arcHeight - 3, 1, gx, gy - arcHeight, 12 * orbScale);
        og.addColorStop(0, '#ECFDF5');
        og.addColorStop(0.5, '#34D399');
        og.addColorStop(1, '#047857');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(gx, gy - arcHeight, 11 * orbScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating Musical Note & Rainbow Particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        if (p.glyph) {
          ctx.font = `800 ${Math.round(p.size)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(p.glyph, p.x, p.y);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Clean studio watermark during cascade replay / clip capture
      if (s.isReplaying || isRecordingRef.current) {
        const isRec = isRecordingRef.current;
        const boardTag =
          s.mode === 'SANDBOX'
            ? 'FREE STUDIO'
            : s.mode === 'DAILY'
              ? `DAILY ${getDailyUtcSeed()} · ${s.level.name.toUpperCase()}`
              : s.level.seedCode && !s.level.seedCode.startsWith('ENDLESS-')
                ? `SEED ${s.level.seedCode} · ${s.level.name.toUpperCase()}`
                : `BOARD ${String(s.levelIndex).padStart(2, '0')} · ${s.level.name.toUpperCase()}`;
        const label = isRec
          ? `● REC CLIP · ${boardTag}`
          : `▶ CASCADE REPLAY · ${boardTag}`;

        ctx.save();
        ctx.font = '800 12px monospace';
        const tw = ctx.measureText(label).width + 24;
        ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
        ctx.strokeStyle = isRec ? 'rgba(244, 63, 94, 0.75)' : 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(66, 62, tw, 28, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isRec ? '#FDA4AF' : '#FDE68A';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 78, 76.5);

        if (isRec) {
          ctx.font = '700 11px monospace';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
          ctx.textAlign = 'right';
          ctx.fillText('GAMEPAD.WIN · DOMINO SPARK', BOARD_W - 68, BOARD_H - 68);
        }
        ctx.restore();
      }

      ctx.restore();
    };

    let rafId = 0;
    let lastTs = performance.now();
    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const rawDt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      stepSimulation(rawDt);
      if (viewModeRef.current === '2D') {
        renderFrame();
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      pointerBridgeRef.current = null;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exitCascadeReplay, fireSpark, handleNextLevel, isRecordingRef, loadLevel, standUpKeepEdits, stopRecording, syncHud]);

  const [activeStudioProject, setActiveStudioProject] = useState(() =>
    hydrateActiveStudioProject('domino-spark', (hydrated) => {
      setActiveStudioProject(hydrated);
    })
  );
  const activeStudioRef = useRef(activeStudioProject);
  activeStudioRef.current = activeStudioProject;

  const domino3DAdapter = useMemo(
    () =>
      createDomino3DAdapter({
        getSim: () => simRef.current,
        getThemeId: () =>
          resolveDominoThemeOverride(activeStudioRef.current) ?? profileRef.current.themeId,
        getSandboxTool: () => sandboxToolRef.current,
        traceBeam: traceMarbleBeam,
        findNearestEmptySlot: (bx: number, by: number, maxDist = 44) => {
          const s = simRef.current;
          if (s.mode === 'SANDBOX' || s.slots.length === 0) return null;
          let best: BridgeSlot | null = null;
          let bestD = maxDist;
          for (const sl of s.slots) {
            const covered = s.level.dominoes.some((d) => Math.hypot(d.x - sl.x, d.y - sl.y) < 18);
            if (covered) continue;
            const d = Math.hypot(sl.x - bx, sl.y - by);
            if (d < bestD) {
              bestD = d;
              best = sl;
            }
          }
          return best;
        },
      }),
    []
  );

  const studioBackdropOverride = useMemo(
    () => resolveArcade3DBackdropPreset(activeStudioProject),
    [activeStudioProject]
  );

  useEffect(() => {
    if (!activeStudioProject) return;
    const undoTheme = applyDomThemeOverride(activeStudioProject);
    const undoBanner = mountStudioRemixBanner(activeStudioProject, '/puzzles/domino-spark');
    return () => {
      undoBanner();
      undoTheme();
    };
  }, [activeStudioProject]);

  const handle3DWebGLUnavailable = useCallback(() => {
    setWebglFallback(true);
    setViewMode('2D');
  }, []);

  const to3DBoardPt = useCallback((clientX: number, clientY: number) => {
    const hit = stage3DRef.current?.screenToPlane(clientX, clientY, 0);
    if (!hit) return null;
    return worldToBoard(hit.x, hit.z);
  }, []);

  const handle3DPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = to3DBoardPt(e.clientX, e.clientY);
      if (!pt) return;
      pointerBridgeRef.current?.down(pt, e.button, e.currentTarget, e.pointerId);
    },
    [to3DBoardPt]
  );

  const handle3DPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = to3DBoardPt(e.clientX, e.clientY);
      if (!pt) return;
      pointerBridgeRef.current?.move(pt);
    },
    [to3DBoardPt]
  );

  const handle3DPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    pointerBridgeRef.current?.up(e.currentTarget, e.pointerId);
  }, []);

  const handle3DPointerLeave = useCallback(() => {
    pointerBridgeRef.current?.leave();
  }, []);

  const handle3DContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const totalStars = Object.values(profile.starsByLevel).reduce((a, b) => a + b, 0);
  const maxStars = DOMINO_LEVELS.length * 3;
  const activeTheme = getDominoTheme(profile.themeId);

  const coachText = (() => {
    if (hud.phase === 'RUNNING') {
      return hud.feverActive
        ? `RAINBOW FEVER! · ${hud.fallenCount}/${hud.totalCount} tiles · ${hud.melodyLabel}`
        : `${hud.melodyLabel} · ${hud.fallenCount}/${hud.totalCount} dominoes toppled`;
    }
    if (mode === 'SANDBOX') {
      if (sandboxTool === 'DRAW') return 'Drag anywhere to paint dominoes, then tap SPARK!';
      if (sandboxTool === 'FEVER') return 'Paint Rainbow Fever tiles for speed & chord bursts!';
      if (sandboxTool === 'BELL') return 'Tap anywhere to place a resonant Chime Bell.';
      if (sandboxTool === 'DEFLECTOR') return 'Tap to place a rotatable brass paddle.';
      if (sandboxTool === 'SPLITTER') return 'Tap to drop a 1→3 Prism Fan Splitter!';
      return 'Tap or drag across pieces to erase them.';
    }
    if (hud.unfilledSlots > 0) {
      if (hud.bridgeRemaining === 0) {
        return 'Out of gold tiles — tap any placed gold domino to pick it up, or tap Reset.';
      }
      return `Step 1: Tap or drag over the glowing golden slots (${hud.unfilledSlots} left) · Beat with spare tiles for Minimalist Bonus!`;
    }
    if (hud.hasRotatables && !hud.allBeamsLocked) {
      return 'Step 1: Tap or drag the brass paddle until the dotted beam locks emerald green!';
    }
    return `Ready! Tap the pulsing START tile or press SPARK! · Melody: ${hud.melodyLabel}`;
  })();

  return (
    <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#0A0C12] text-slate-100 select-none">
      {/* Compact single-row studio top bar */}
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0D1018]/95 px-2.5 sm:px-4">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 sm:px-2.5 text-xs font-bold text-slate-100 transition hover:border-amber-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Games</span>
          </button>

          <div className="flex items-center rounded-lg border border-white/10 bg-slate-900/90 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleModeChange('PUZZLE')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'PUZZLE'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Puzzles
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('DAILY')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'DAILY'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Calendar className="h-3 w-3" />
              <span>Daily</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('SANDBOX')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'SANDBOX'
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Free Studio
            </button>
          </div>

          {mode !== 'SANDBOX' ? (
            <button
              type="button"
              onClick={() => {
                setShowThemes(false);
                setShowMap((prev) => !prev);
              }}
              className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-bold text-slate-200 transition hover:border-amber-400/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden md:inline">Boards</span>
              <span className="font-mono text-amber-300 tabular-nums">★{totalStars}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setShowMap(false);
              setShowThemes((prev) => !prev);
            }}
            title={`Theme: ${activeTheme.name}`}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-bold text-slate-200 transition hover:border-amber-400/60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeTheme.swatch }}
            />
            <Palette className="h-3.5 w-3.5 text-slate-300 sm:hidden" />
            <span className="hidden sm:inline">{activeTheme.name}</span>
          </button>
        </div>

        {/* Clean unboxed tabular telemetry */}
        <div className="flex items-center gap-2.5 sm:gap-4 font-mono text-xs tabular-nums shrink-0">
          {mode !== 'SANDBOX' ? (
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] text-slate-400">
                {mode === 'DAILY'
                  ? 'DAILY'
                  : hud.seedCode && !hud.seedCode.startsWith('ENDLESS-')
                    ? 'SEED'
                    : 'BOARD'}
              </span>
              <span className="font-bold text-white">
                {mode === 'DAILY'
                  ? getDailyUtcSeed().slice(5)
                  : hud.seedCode && !hud.seedCode.startsWith('ENDLESS-')
                    ? hud.seedCode
                    : String(hud.levelIndex).padStart(2, '0')}
              </span>
            </div>
          ) : null}
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">TOPPLED</span>
            <span className="font-bold text-teal-300">{hud.percentCleared}%</span>
          </div>
          {hud.bridgeBudget > 0 && mode !== 'SANDBOX' ? (
            <div className="hidden items-baseline gap-1 md:flex">
              <span className="text-[10px] text-slate-400">GOLD TILES</span>
              <span className="font-bold text-amber-300">{hud.bridgeRemaining}</span>
            </div>
          ) : null}
        </div>

        {/* Right 3D/2D view switcher, camera presets & acoustic soundset controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Instant 3D / 2D View Switcher (100% non-destructive) */}
          {!webglFallback ? (
            <div
              className="flex items-center rounded-lg border border-white/15 bg-slate-900 p-0.5 shrink-0"
              title="Switch between 3D Studio Stage and Classic 2D Canvas (V)"
            >
              <button
                type="button"
                onClick={() => setViewMode('3D')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                  viewMode === '3D'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Box className="h-3 w-3" />
                <span>3D</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2D')}
                className={`rounded-md px-2 py-1 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                  viewMode === '2D'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          ) : null}

          {/* Camera Presets (shown only in 3D mode) */}
          {viewMode === '3D' && !webglFallback ? (
            <>
              <div
                className="hidden items-center rounded-lg border border-white/10 bg-slate-900 p-0.5 lg:flex shrink-0"
                title="3D Camera Angle (C)"
              >
                {DOMINO_CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCameraPreset(preset.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                      cameraPreset === preset.id
                        ? 'bg-white/15 text-amber-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setCameraPreset((prev) =>
                    prev === 'iso' ? 'drama' : prev === 'drama' ? 'top' : 'iso'
                  )
                }
                title={`3D Camera: ${cameraPreset.toUpperCase()} (Tap to cycle · C)`}
                className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-semibold text-amber-200 lg:hidden whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline capitalize">{cameraPreset}</span>
              </button>
            </>
          ) : null}
          <div className="hidden items-center rounded-lg border border-white/10 bg-slate-900 p-0.5 xl:flex">
            {SOUNDSETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSoundsetChange(item.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                  profile.soundset === item.id
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const idx = SOUNDSETS.findIndex((s) => s.id === profile.soundset);
              handleSoundsetChange(SOUNDSETS[(idx + 1) % SOUNDSETS.length].id);
            }}
            title={`Soundset: ${profile.soundset} (Tap to switch)`}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-semibold text-amber-200 xl:hidden whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {SOUNDSETS.find((s) => s.id === profile.soundset)?.label}
            </span>
          </button>

          <button
            type="button"
            onClick={standUpKeepEdits}
            title="Stand dominoes back up (R)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-amber-400/60 shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            title={soundOn ? 'Mute chimes' : 'Unmute chimes'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-amber-400/60 shrink-0 cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main Responsive Acoustic Tabletop Stage */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden touch-none">
        {/* Existing 2D Canvas Renderer — always mounted to keep simulation & instant 2D toggle 100% intact */}
        <canvas
          ref={canvasRef}
          className={`block h-full w-full cursor-pointer ${
            viewMode === '3D' ? 'pointer-events-none invisible absolute inset-0' : ''
          }`}
        />

        {/* Reusable Three.js 3D Presentation Stage */}
        {viewMode === '3D' && !webglFallback ? (
          <Arcade3DStage
            ref={stage3DRef}
            adapter={domino3DAdapter}
            presets={DOMINO_CAMERA_PRESETS}
            activePreset={cameraPreset}
            bloom={{ strength: 0.18, radius: 0.26, threshold: 1.18 }}
            backdropPreset={studioBackdropOverride ?? 'warm-music-studio'}
            onWebGLUnavailable={handle3DWebGLUnavailable}
            onPointerDown={handle3DPointerDown}
            onPointerMove={handle3DPointerMove}
            onPointerUp={handle3DPointerUp}
            onPointerCancel={handle3DPointerUp}
            onPointerLeave={handle3DPointerLeave}
            onContextMenu={handle3DContextMenu}
            className="absolute inset-0 z-10"
          />
        ) : null}

        {/* Clean Studio Watermark Badge in 3D Replay / Recording Mode */}
        {viewMode === '3D' && (hud.isReplaying || isRecordingRef.current) ? (
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#0A0C12]/90 px-3 py-1.5 font-mono text-[11px] font-bold text-amber-200 shadow-lg">
            <span>
              {isRecordingRef.current ? '● REC 3D CLIP' : '▶ 3D CASCADE REPLAY'} ·{' '}
              {mode === 'SANDBOX'
                ? 'FREE STUDIO'
                : mode === 'DAILY'
                  ? `DAILY ${getDailyUtcSeed()}`
                  : hud.seedCode && !hud.seedCode.startsWith('ENDLESS-')
                    ? `SEED ${hud.seedCode}`
                    : `BOARD ${String(hud.levelIndex).padStart(2, '0')}`}
            </span>
          </div>
        ) : null}

        {/* Live 1-Line Contextual Coach Banner (hidden during clean replay / recording) */}
        {!hud.isReplaying && (hud.phase === 'PREP' || hud.phase === 'RUNNING') ? (
          <div className="pointer-events-none absolute top-2.5 left-1/2 z-20 -translate-x-1/2 max-w-[94vw]">
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold shadow-lg transition ${
                hud.feverActive
                  ? 'border-pink-400/70 bg-fuchsia-950/95 text-pink-100'
                  : hud.readyToSpark && hud.phase === 'PREP'
                    ? 'border-emerald-400/50 bg-emerald-950/92 text-emerald-100'
                    : 'border-amber-400/35 bg-[#0D1018]/94 text-amber-100'
              }`}
            >
              {hud.feverActive ? (
                <Zap className="h-3.5 w-3.5 shrink-0 text-pink-300" />
              ) : hud.readyToSpark && hud.phase === 'PREP' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <span className="truncate">{coachText}</span>
            </div>
          </div>
        ) : null}

        {/* Shared Replay & Clip Studio Bar */}
        {hud.isReplaying ? (
          <ReplayControlBar
            accent="amber"
            feedback={shareFeedback}
            onReplayAgain={() => startCascadeReplay(false)}
            onShare={handleShareCascade}
            onSaveClip={() => startCascadeReplay(true)}
            onDone={exitCascadeReplay}
          />
        ) : null}

        {/* Bottom Interactive Action Bar */}
        {!hud.isReplaying && (hud.phase === 'PREP' || hud.phase === 'RUNNING') ? (
          <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#0D1018]/95 px-3 py-2 shadow-2xl max-w-[96vw]">
            {mode === 'SANDBOX' ? (
              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setSandboxTool('DRAW')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'DRAW'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>Draw</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxTool('FEVER')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'FEVER'
                      ? 'bg-pink-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Fever</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxTool('SPLITTER')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'SPLITTER'
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <GitFork className="h-3.5 w-3.5" />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxTool('BELL')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'BELL'
                      ? 'bg-teal-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Bell</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxTool('DEFLECTOR')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'DEFLECTOR'
                      ? 'bg-amber-300 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>Paddle</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxTool('ERASE')}
                  className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    sandboxTool === 'ERASE'
                      ? 'bg-rose-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Erase</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
                <span className="font-bold text-white">
                  {mode === 'DAILY'
                    ? hud.levelName
                    : hud.seedCode && !hud.seedCode.startsWith('ENDLESS-')
                      ? `${hud.seedCode} · ${hud.levelName}`
                      : `${String(hud.levelIndex).padStart(2, '0')} · ${hud.levelName}`}
                </span>
                <span className="hidden text-slate-400 md:inline">· {hud.melodyLabel}</span>
              </div>
            )}

            {mode !== 'SANDBOX' && hud.phase === 'PREP' && !hud.readyToSpark ? (
              <button
                type="button"
                onClick={applyHintNudge}
                title="Gentle Hint: snaps 1 slot or aligns 1 brass paddle"
                className="flex h-8 items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/12 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/22 whitespace-nowrap cursor-pointer"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                <span>Hint</span>
              </button>
            ) : null}

            {mode === 'PUZZLE' && hud.isProcedural && hud.phase === 'PREP' ? (
              <button
                type="button"
                onClick={handleGenerateRandomBoard}
                title="Generate a fresh guaranteed-solvable board"
                className="flex h-8 items-center gap-1 rounded-lg border border-teal-400/35 bg-teal-400/12 px-2.5 text-xs font-bold text-teal-200 transition hover:bg-teal-400/22 whitespace-nowrap cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5 text-teal-300" />
                <span>New Stage</span>
              </button>
            ) : null}

            {mode === 'SANDBOX' ? (
              <button
                type="button"
                onClick={clearSandboxBoard}
                title="Clear entire studio board"
                className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-300 hover:border-rose-400/60 hover:text-rose-200 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  loadLevel(
                    mode,
                    hud.levelIndex,
                    'PREP',
                    hud.seedCode && !hud.seedCode.startsWith('ENDLESS-') && mode === 'PUZZLE'
                      ? hud.seedCode
                      : undefined
                  )
                }
                title="Reset board & clear placed bridges"
                className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-300 hover:border-white/30 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <span>Reset</span>
              </button>
            )}

            {hud.phase === 'PREP' ? (
              <>
                {mode === 'SANDBOX' && hud.totalCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => startCascadeReplay(true)}
                    title="Record your custom cascade with live sound"
                    className="flex h-8 items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 whitespace-nowrap cursor-pointer"
                  >
                    <Video className="h-3.5 w-3.5 text-rose-400" />
                    <span>Rec Clip</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => fireSpark()}
                  className={`flex h-8 items-center gap-1.5 rounded-lg px-4 text-xs font-black text-slate-950 transition active:scale-95 whitespace-nowrap cursor-pointer ${
                    hud.readyToSpark
                      ? 'bg-emerald-400 shadow-lg shadow-emerald-400/35 hover:bg-emerald-300 ring-2 ring-emerald-200/70'
                      : 'bg-amber-400 shadow-lg shadow-amber-500/20 hover:bg-amber-300'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>SPARK!</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={standUpKeepEdits}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-teal-400 px-3.5 text-xs font-black text-slate-950 transition hover:bg-teal-300 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Stand Up</span>
              </button>
            )}
          </div>
        ) : null}

        {/* Cascade Complete Overlay (compact so player admires the blooming Pixel-Art Reveal!) */}
        {hud.phase === 'COMPLETE' ? (
          <div className="absolute inset-0 z-20 flex items-end justify-center p-4 pb-6 sm:items-center bg-[#0A0C12]/58">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-amber-400/40 bg-[#10141E]/95 p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-amber-300">
                Art Revealed: {hud.pixelArtLabel} · {hud.melodyLabel}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                {hud.starsEarned === 3 ? 'Perfect Symphony!' : `${hud.levelName} Clear!`}
              </h2>

              <div className="mt-3 flex items-center justify-center gap-3">
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`h-8 w-8 ${
                      idx <= hud.starsEarned
                        ? 'fill-amber-400 text-amber-300'
                        : 'fill-slate-800 text-slate-600'
                    }`}
                  />
                ))}
              </div>

              {hud.minimalistEarned ? (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/12 px-3 py-1 text-xs font-bold text-emerald-300">
                  <Award className="h-3.5 w-3.5" />
                  <span>Minimalist Genius · Spare Tiles Bonus (+250)</span>
                </div>
              ) : null}

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-3 font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">DOMINOES</div>
                  <div className="mt-0.5 text-base font-bold text-amber-300">
                    {hud.fallenCount}/{hud.totalCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">BELLS</div>
                  <div className="mt-0.5 text-base font-bold text-teal-300">
                    {hud.bellsRung}/{hud.totalBells}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">SCORE</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
              </div>

              <ReplayActionGrid
                accent="amber"
                feedback={shareFeedback}
                onReplay={() => startCascadeReplay(false)}
                onShare={handleShareCascade}
                onSaveClip={() => startCascadeReplay(true)}
                className="mt-4"
              />

              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={standUpKeepEdits}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                  <span>Tweak Board</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextLevel}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                >
                  {mode === 'DAILY'
                    ? 'New Random Stage'
                    : hud.seedCode && !hud.seedCode.startsWith('ENDLESS-')
                      ? 'Next Random Stage'
                      : hud.levelIndex >= DOMINO_LEVELS.length
                        ? `Endless: Board ${String(hud.levelIndex + 1).padStart(2, '0')}`
                        : `Next: Board ${String(hud.levelIndex + 1).padStart(2, '0')}`}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Partial Cascade Overlay */}
        {hud.phase === 'PARTIAL' ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0A0C12]/78 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-rose-400/35 bg-[#10141E] p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-rose-300">
                Chain Stopped at {hud.percentCleared}% · Needs 80% to Clear
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                Almost Connected!
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Check the pulsing pink ring where the chain paused. Tap Tweak &amp; Retry to stand tiles back up while keeping your setup!
              </p>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    loadLevel(
                      mode,
                      hud.levelIndex,
                      'PREP',
                      hud.seedCode && !hud.seedCode.startsWith('ENDLESS-') && mode === 'PUZZLE'
                        ? hud.seedCode
                        : undefined
                    )
                  }
                  className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Reset Board
                </button>
                <button
                  type="button"
                  onClick={standUpKeepEdits}
                  className="flex-1 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                >
                  Tweak &amp; Retry
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Board Selector Modal */}
        {showMap ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0A0C12]/84 p-4">
            <div className="flex max-h-[84dvh] w-full max-w-xl flex-col rounded-2xl border border-white/12 bg-[#10141E] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">
                    12 Musical Puzzle Boards
                  </h2>
                  <p className="text-xs text-slate-400">
                    {totalStars} / {maxStars} Stars · Earn stars to unlock new tabletop themes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMap(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 overflow-y-auto p-5">
                {DOMINO_LEVELS.map((lvl) => {
                  const earned = profile.starsByLevel[lvl.index] || 0;
                  const mini = Boolean(profile.minimalistByLevel[lvl.index]);
                  const active =
                    mode === 'PUZZLE' && !hud.isProcedural && hud.levelIndex === lvl.index;
                  return (
                    <button
                      key={lvl.index}
                      type="button"
                      onClick={() => {
                        setShowMap(false);
                        setMode('PUZZLE');
                        loadLevel('PUZZLE', lvl.index, 'PREP');
                      }}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-400/12'
                          : 'border-white/10 bg-slate-900/75 hover:border-white/25 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {String(lvl.index).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-1">
                          {mini ? (
                            <span title="Minimalist Genius">
                              <Award className="h-3.5 w-3.5 text-emerald-400" />
                            </span>
                          ) : null}
                          {[1, 2, 3].map((st) => (
                            <Star
                              key={st}
                              className={`h-3.5 w-3.5 ${
                                st <= earned
                                  ? 'fill-amber-400 text-amber-300'
                                  : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <span className="mt-1 text-sm font-bold text-white">{lvl.name}</span>
                      <span className="mt-0.5 text-[11px] text-slate-400">
                        {lvl.melodyLabel} · {lvl.pixelArtLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-3 text-xs">
                <div className="text-slate-400">
                  Procedural Generator ·{' '}
                  <span className="font-mono text-emerald-300">
                    {profile.dailyStreak ? `${profile.dailyStreak}-day Daily streak` : 'Daily UTC Ready'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleModeChange('DAILY')}
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 whitespace-nowrap cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Daily Board</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateRandomBoard}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Generate Stage</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Tactile Theme Picker Modal */}
        {showThemes ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0A0C12]/84 p-4">
            <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#10141E] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">Tabletop Themes</h2>
                  <p className="text-xs text-slate-400">
                    You have <span className="font-mono text-amber-300">★{totalStars}</span> stars
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowThemes(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2 p-4">
                {DOMINO_THEMES.map((t) => {
                  const unlocked = totalStars >= t.unlockStars;
                  const selected = profile.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        handleThemeChange(t.id);
                        setShowThemes(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                        selected
                          ? 'border-amber-400 bg-amber-400/12'
                          : unlocked
                            ? 'border-white/10 bg-slate-900/75 hover:border-white/25 cursor-pointer'
                            : 'border-white/5 bg-slate-950/60 opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          {(['AMBER', 'TEAL', 'GOLD', 'ROSE'] as const).map((k) => (
                            <span
                              key={k}
                              className="h-4 w-2.5 rounded-sm"
                              style={{ backgroundColor: t.tiles[k].face }}
                            />
                          ))}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-white">{t.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {t.unlockStars === 0
                              ? 'Unlocked by default'
                              : unlocked
                                ? `Unlocked at ${t.unlockStars}★`
                                : `Earn ${t.unlockStars}★ to unlock`}
                          </div>
                        </div>
                      </div>
                      {selected ? (
                        <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
