import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Camera,
  Crown,
  Flame,
  Infinity as InfinityIcon,
  Layers,
  Map as MapIcon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BlockMaterial,
  CrownState,
  HighlightAudioCue,
  HighlightFrame,
  StackBlock,
  StackCallout,
  StackMode,
  StackPhase,
  StackProfile,
  StackSpark,
} from '../game/stackSnapTypes';
import {
  BLOCK_H,
  buildBlocksFromLayers,
  generateEndlessLayer,
  MATERIAL_PROPS,
  PEDESTAL_W,
  PEDESTAL_Y,
  STACK_TOWERS,
  STAGE_H,
  STAGE_W,
  TOWER_W,
} from '../game/stackSnapTowers';
import { stackSnapAudio } from '../game/stackSnapAudio';
import { useReplayShare } from '../hooks/useReplayShare';
import { ReplayActionGrid, ReplayControlBar } from './ReplayShareBar';
import {
  Arcade3DStage,
  Arcade3DStageHandle,
  CameraPresetId,
} from './Arcade3DStage';
import {
  createStackSnap3DAdapter,
  STACK_CAMERA_PRESETS,
  worldToStage,
} from '../game/stackSnap3DAdapter';

interface StackSnapGameProps {
  onBackToHub: () => void;
}

const PROFILE_KEY = 'gamepad_stack_snap_profile_v1';
const BEST_KEY = 'gamepad_stack_snap_best';
const MAX_LEAN_RAD = 0.44;
const CLUTCH_ENTER_RAD = 0.235;
const CLUTCH_RECOVER_RAD = 0.135;
const MAX_HIGHLIGHT_FRAMES = 240;

function loadStackProfile(): StackProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StackProfile>;
      return {
        bestScore: Number.isFinite(parsed.bestScore) ? Number(parsed.bestScore) : 0,
        bestEndlessFloors: Number.isFinite(parsed.bestEndlessFloors)
          ? Number(parsed.bestEndlessFloors)
          : 0,
        bestCombo: Number.isFinite(parsed.bestCombo) ? Number(parsed.bestCombo) : 0,
        totalClutchSaves: Number.isFinite(parsed.totalClutchSaves)
          ? Number(parsed.totalClutchSaves)
          : 0,
        starsByTower:
          parsed.starsByTower && typeof parsed.starsByTower === 'object' ? parsed.starsByTower : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestScore: 0,
    bestEndlessFloors: 0,
    bestCombo: 0,
    totalClutchSaves: 0,
    starsByTower: {},
  };
}

function saveStackProfile(profile: StackProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(BEST_KEY, String(profile.bestScore));
  } catch {
    // ignore storage errors
  }
}

interface HudState {
  phase: StackPhase;
  mode: StackMode;
  towerIndex: number;
  towerName: string;
  towerSubtitle: string;
  towerTip: string;
  score: number;
  bestScore: number;
  floorsCleared: number;
  totalFloors: number;
  combo: number;
  maxCombo: number;
  clutchSaves: number;
  starsEarned: number;
  slowMoActive: boolean;
  leanPercent: number;
  isReplaying: boolean;
  hasHighlight: boolean;
  collapseReason: string;
}

export function StackSnapGame({ onBackToHub }: StackSnapGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stage3DRef = useRef<Arcade3DStageHandle | null>(null);

  const [profile, setProfile] = useState<StackProfile>(() => loadStackProfile());
  const [mode, setMode] = useState<StackMode>('TOWERS');
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [webglFallback, setWebglFallback] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showTowers, setShowTowers] = useState<boolean>(false);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const viewModeRef = useRef<'3D' | '2D'>(viewMode);
  viewModeRef.current = viewMode;

  const pointerBridgeRef = useRef<{
    down: (
      pt: { x: number; y: number },
      captureEl?: HTMLElement | null,
      pointerId?: number
    ) => void;
    move: (pt: { x: number; y: number }) => void;
    up: (pt: { x: number; y: number }) => void;
    leave: () => void;
  } | null>(null);

  const {
    feedback: shareFeedback,
    isRecordingRef,
    startRecording,
    stopRecording,
    share: sharePayload,
  } = useReplayShare();

  const nextIdRef = useRef<number>(1);
  const highlightBufRef = useRef<HighlightFrame[]>([]);

  const [hud, setHud] = useState<HudState>(() => ({
    phase: 'READY',
    mode: 'TOWERS',
    towerIndex: 1,
    towerName: STACK_TOWERS[0].name,
    towerSubtitle: STACK_TOWERS[0].subtitle,
    towerTip: STACK_TOWERS[0].tip,
    score: 0,
    bestScore: loadStackProfile().bestScore,
    floorsCleared: 0,
    totalFloors: STACK_TOWERS[0].layers.length,
    combo: 0,
    maxCombo: 0,
    clutchSaves: 0,
    starsEarned: 0,
    slowMoActive: false,
    leanPercent: 0,
    isReplaying: false,
    hasHighlight: false,
    collapseReason: '',
  }));

  const simRef = useRef<{
    phase: StackPhase;
    mode: StackMode;
    towerIndex: number;
    blocks: StackBlock[];
    crown: CrownState;
    sparks: StackSpark[];
    callouts: StackCallout[];
    score: number;
    floorsCleared: number;
    totalFloors: number;
    nextEndlessFloorNum: number;
    combo: number;
    maxCombo: number;
    comboTimer: number;
    clutchSaves: number;
    inClutchZone: boolean;
    slowMoFactor: number;
    heartbeatTimer: number;
    leanAngle: number;
    leanVel: number;
    towerShiftX: number;
    towerDropOffset: number;
    towerDropVel: number;
    impactSquash: number;
    cameraShake: number;
    cameraY: number;
    targetCameraY: number;
    collapseTimer: number;
    victoryTimer: number;
    collapseReason: string;
    starsEarned: number;
    elapsed: number;
    scale: number;
    offsetX: number;
    offsetY: number;
    hoveredBlockId: number | null;
    dragState: {
      blockId: number;
      startX: number;
      startY: number;
      startTime: number;
      snapped: boolean;
    } | null;
    lastTapDir: -1 | 1;
    pendingAudioCue: HighlightAudioCue | undefined;
    // Replay playback state
    isReplaying: boolean;
    replayReturnPhase: StackPhase;
    replayFrameIdx: number;
    replayHoldTimer: number;
    replayClipFrames: HighlightFrame[];
  }>({
    phase: 'READY',
    mode: 'TOWERS',
    towerIndex: 1,
    blocks: [],
    crown: {
      wx: STAGE_W * 0.5,
      wy: PEDESTAL_Y - 6 * BLOCK_H - 28,
      vx: 0,
      vy: 0,
      angle: 0,
      vAngle: 0,
      wobble: 0,
      detached: false,
      landedOnPedestal: false,
      sparklePhase: 0,
    },
    sparks: [],
    callouts: [],
    score: 0,
    floorsCleared: 0,
    totalFloors: STACK_TOWERS[0].layers.length,
    nextEndlessFloorNum: 10,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    clutchSaves: 0,
    inClutchZone: false,
    slowMoFactor: 1,
    heartbeatTimer: 0,
    leanAngle: 0,
    leanVel: 0,
    towerShiftX: 0,
    towerDropOffset: 0,
    towerDropVel: 0,
    impactSquash: 0,
    cameraShake: 0,
    cameraY: 0,
    targetCameraY: 0,
    collapseTimer: 0,
    victoryTimer: 0,
    collapseReason: '',
    starsEarned: 0,
    elapsed: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    hoveredBlockId: null,
    dragState: null,
    lastTapDir: 1,
    pendingAudioCue: undefined,
    isReplaying: false,
    replayReturnPhase: 'VICTORY',
    replayFrameIdx: 0,
    replayHoldTimer: 0,
    replayClipFrames: [],
  });

  useEffect(() => {
    stackSnapAudio.setEnabled(soundOn);
  }, [soundOn]);

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const towerDef =
      STACK_TOWERS[Math.max(0, Math.min(STACK_TOWERS.length - 1, s.towerIndex - 1))];
    setHud({
      phase: s.phase,
      mode: s.mode,
      towerIndex: s.towerIndex,
      towerName: s.mode === 'ENDLESS' ? 'Endless Skyscraper' : towerDef.name,
      towerSubtitle:
        s.mode === 'ENDLESS'
          ? 'Infinite Rising Tower · Chase High Score & Clutch Saves'
          : towerDef.subtitle,
      towerTip:
        s.mode === 'ENDLESS'
          ? 'Flick or tap blocks out from the bottom. Don’t let the Golden Crown topple!'
          : towerDef.tip,
      score: Math.round(s.score),
      bestScore: profileRef.current.bestScore,
      floorsCleared: s.floorsCleared,
      totalFloors: s.totalFloors,
      combo: s.combo,
      maxCombo: s.maxCombo,
      clutchSaves: s.clutchSaves,
      starsEarned: s.starsEarned,
      slowMoActive: s.inClutchZone && s.phase === 'PLAYING',
      leanPercent: Math.min(100, Math.round((Math.abs(s.leanAngle) / MAX_LEAN_RAD) * 100)),
      isReplaying: s.isReplaying,
      hasHighlight: highlightBufRef.current.length > 20,
      collapseReason: s.collapseReason,
    });
  }, []);

  const loadRun = useCallback(
    (nextMode: StackMode, towerIdx: number) => {
      stopRecording();
      const s = simRef.current;
      s.mode = nextMode;
      s.towerIndex = Math.max(1, Math.min(STACK_TOWERS.length, towerIdx));

      let layers = STACK_TOWERS[s.towerIndex - 1].layers;
      if (nextMode === 'ENDLESS') {
        const endlessLayers = [];
        for (let i = 0; i < 11; i++) {
          endlessLayers.push(generateEndlessLayer(i));
        }
        layers = endlessLayers;
        s.nextEndlessFloorNum = 11;
      }

      s.blocks = buildBlocksFromLayers(layers, 0, nextIdRef);
      const topRows = layers.length;
      s.totalFloors = nextMode === 'ENDLESS' ? 0 : topRows;
      s.floorsCleared = 0;
      s.score = 0;
      s.combo = 0;
      s.maxCombo = 0;
      s.comboTimer = 0;
      s.clutchSaves = 0;
      s.inClutchZone = false;
      s.slowMoFactor = 1;
      s.heartbeatTimer = 0;
      s.leanAngle = 0;
      s.leanVel = 0;
      s.towerShiftX = 0;
      s.towerDropOffset = 0;
      s.towerDropVel = 0;
      s.impactSquash = 0;
      s.cameraShake = 0;
      s.cameraY = 0;
      s.targetCameraY = 0;
      s.collapseTimer = 0;
      s.victoryTimer = 0;
      s.collapseReason = '';
      s.starsEarned = 0;
      s.sparks = [];
      s.callouts = [];
      s.hoveredBlockId = null;
      s.dragState = null;
      s.pendingAudioCue = undefined;
      s.isReplaying = false;
      s.replayFrameIdx = 0;
      s.replayHoldTimer = 0;
      s.replayClipFrames = [];
      highlightBufRef.current = [];

      s.crown = {
        wx: STAGE_W * 0.5,
        wy: PEDESTAL_Y - topRows * BLOCK_H - 22,
        vx: 0,
        vy: 0,
        angle: 0,
        vAngle: 0,
        wobble: 0,
        detached: false,
        landedOnPedestal: false,
        sparklePhase: 0,
      };

      s.phase = 'READY';
      syncHud();
    },
    [stopRecording, syncHud]
  );

  // Initialize first tower + parse optional deep-link ?t=XX or ?mode=endless
  useEffect(() => {
    const hash = window.location.hash;
    if (/[?&]mode=endless/i.test(hash)) {
      setMode('ENDLESS');
      loadRun('ENDLESS', 1);
      return;
    }
    const match = hash.match(/[?&]t=(\d+)/);
    if (match) {
      const idx = parseInt(match[1], 10);
      if (idx >= 1 && idx <= STACK_TOWERS.length) {
        loadRun('TOWERS', idx);
        return;
      }
    }
    loadRun('TOWERS', 1);
  }, [loadRun]);

  const startHighlightReplay = useCallback(
    (recordClip = false) => {
      const s = simRef.current;
      const frames = highlightBufRef.current;
      if (frames.length < 8) return;

      if (!s.isReplaying) {
        s.replayReturnPhase =
          s.phase === 'VICTORY' || s.phase === 'COLLAPSED' ? s.phase : 'PLAYING';
      }
      stopRecording();
      s.replayClipFrames = frames.slice();
      s.replayFrameIdx = 0;
      s.replayHoldTimer = 0;
      s.isReplaying = true;

      if (recordClip) {
        const suffix =
          s.mode === 'ENDLESS'
            ? `endless-${s.floorsCleared}fl`
            : `tower-${String(s.towerIndex).padStart(2, '0')}`;
        const tag = s.replayReturnPhase === 'VICTORY' ? 'crown' : 'collapse';
        const activeCanvas =
          viewModeRef.current === '3D'
            ? (stage3DRef.current?.getCanvas() ?? canvasRef.current)
            : canvasRef.current;
        startRecording(
          activeCanvas,
          `stack-snap-${suffix}-${tag}.webm`,
          stackSnapAudio.getAudioStream(),
          60
        );
      }

      syncHud();
    },
    [startRecording, stopRecording, syncHud]
  );

  const exitHighlightReplay = useCallback(() => {
    stopRecording();
    const s = simRef.current;
    s.isReplaying = false;
    s.phase = s.replayReturnPhase;
    syncHud();
  }, [stopRecording, syncHud]);

  const handleShareRun = useCallback(() => {
    const s = simRef.current;
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const clutchPart = s.clutchSaves > 0 ? ` · ${s.clutchSaves} Clutch Save${s.clutchSaves > 1 ? 's' : ''}!` : '';
    if (s.mode === 'ENDLESS') {
      void sharePayload({
        title: 'Stack Snap Endless — GAMEPAD.win',
        text: `Stack Snap Endless: Snapped ${s.floorsCleared} floors (${Math.round(s.score).toLocaleString()} pts, ${s.maxCombo}× max combo${clutchPart}) before the Crown fell!`,
        url: `${baseUrl}#/stack-snap?mode=endless`,
      });
      return;
    }

    const towerDef = STACK_TOWERS[s.towerIndex - 1];
    const code = String(s.towerIndex).padStart(2, '0');
    const url = `${baseUrl}#/stack-snap?t=${s.towerIndex}`;
    if (s.phase === 'VICTORY' || s.replayReturnPhase === 'VICTORY') {
      const stars = '★'.repeat(Math.max(1, s.starsEarned)) + '☆'.repeat(3 - Math.max(1, s.starsEarned));
      void sharePayload({
        title: `Stack Snap Tower ${code} — GAMEPAD.win`,
        text: `Landed the Golden Crown on Stack Snap Tower ${code} "${towerDef.name}" ${stars} (${Math.round(s.score).toLocaleString()} pts${clutchPart})`,
        url,
      });
    } else {
      void sharePayload({
        title: `Stack Snap Tower ${code} — GAMEPAD.win`,
        text: `My tower collapsed after ${s.floorsCleared}/${s.totalFloors} floors on Stack Snap Tower ${code} "${towerDef.name}"! Can you land the Crown?`,
        url,
      });
    }
  }, [sharePayload]);

  const handleNextTower = useCallback(() => {
    const nextIdx = (simRef.current.towerIndex % STACK_TOWERS.length) + 1;
    setMode('TOWERS');
    loadRun('TOWERS', nextIdx);
  }, [loadRun]);

  const handleModeChange = (nextMode: StackMode) => {
    setMode(nextMode);
    setShowTowers(false);
    loadRun(nextMode, nextMode === 'ENDLESS' ? 1 : simRef.current.towerIndex);
  };

  // Main physics, input, highlight ring buffer & 60fps canvas rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const computeLayout = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = container.clientWidth || STAGE_W;
      const ch = container.clientHeight || STAGE_H;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min((cw - 16) / STAGE_W, (ch - 12) / STAGE_H);
      const offsetX = (cw - STAGE_W * scale) * 0.5;
      const offsetY = (ch - STAGE_H * scale) * 0.5;
      simRef.current.scale = scale;
      simRef.current.offsetX = offsetX;
      simRef.current.offsetY = offsetY;
      return { cw, ch, scale, offsetX, offsetY };
    };

    const clientToStage = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const s = simRef.current;
      return {
        x: (clientX - rect.left - s.offsetX) / s.scale,
        y: (clientY - rect.top - s.offsetY) / s.scale,
      };
    };

    const emitSparks = (
      x: number,
      y: number,
      color: string,
      count: number,
      dirBiasX = 0,
      speed = 240,
      square = false
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const mag = speed * (0.35 + Math.random() * 0.85);
        s.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * mag + dirBiasX,
          vy: Math.sin(ang) * mag - 60,
          size: square ? 3.5 + Math.random() * 4.5 : 2 + Math.random() * 3.5,
          color,
          life: 1,
          maxLife: 0.42 + Math.random() * 0.32,
          square,
        });
      }
    };

    const emitCallout = (
      x: number,
      y: number,
      text: string,
      color: string,
      subtext?: string,
      scale = 1
    ) => {
      const s = simRef.current;
      s.callouts.push({
        id: nextIdRef.current++,
        x,
        y,
        vy: -56,
        text,
        subtext,
        color,
        life: 1,
        maxLife: 1.05,
        scale,
      });
      if (s.callouts.length > 8) s.callouts.shift();
    };

    const saveBestToProfile = (earnedStars?: number) => {
      const s = simRef.current;
      const prev = profileRef.current;
      const nextStars = { ...prev.starsByTower };
      if (earnedStars && s.mode === 'TOWERS') {
        nextStars[s.towerIndex] = Math.max(nextStars[s.towerIndex] || 0, earnedStars);
      }
      const nextProfile: StackProfile = {
        bestScore: Math.max(prev.bestScore, Math.round(s.score)),
        bestEndlessFloors:
          s.mode === 'ENDLESS'
            ? Math.max(prev.bestEndlessFloors, s.floorsCleared)
            : prev.bestEndlessFloors,
        bestCombo: Math.max(prev.bestCombo, s.maxCombo),
        totalClutchSaves: prev.totalClutchSaves + s.clutchSaves,
        starsByTower: nextStars,
      };
      saveStackProfile(nextProfile);
      setProfile(nextProfile);
    };

    const triggerCollapse = (fallDir: number, reason: string) => {
      const s = simRef.current;
      if (s.phase === 'COLLAPSED' || s.phase === 'VICTORY') return;
      s.phase = 'COLLAPSED';
      s.collapseReason = reason;
      s.inClutchZone = false;
      s.slowMoFactor = 1;
      s.collapseTimer = 0;
      s.cameraShake = 14;

      const dir = fallDir >= 0 ? 1 : -1;
      for (const b of s.blocks) {
        if (b.state !== 'STACKED') continue;
        b.state = 'TUMBLING';
        const heightRatio = Math.max(0.25, (PEDESTAL_Y - b.wy) / 280);
        b.vx = dir * (135 + heightRatio * 240) + (Math.random() - 0.5) * 90;
        b.vy = -80 - Math.random() * 140;
        b.vAngle = dir * (2.6 + Math.random() * 4.2);
      }

      s.crown.detached = true;
      s.crown.vx = dir * 270 + (Math.random() - 0.5) * 60;
      s.crown.vy = -210;
      s.crown.vAngle = dir * 6.5;

      emitSparks(s.crown.wx, s.crown.wy, '#FDE047', 22, dir * 120, 260, true);
      emitCallout(STAGE_W * 0.5, Math.max(150, s.crown.wy - 20), 'TIMBER!', '#FB7185', reason, 1.25);
      stackSnapAudio.playCollapseClatter(1.2);
      s.pendingAudioCue = { kind: 'COLLAPSE', param: 1.2 };
      saveBestToProfile();
      syncHud();
    };

    const snapBlock = (block: StackBlock, dir: -1 | 1, flickQuality = 1.0) => {
      const s = simRef.current;
      if (block.state !== 'STACKED') return;
      if (s.phase !== 'READY' && s.phase !== 'PLAYING') return;

      if (s.phase === 'READY') {
        s.phase = 'PLAYING';
      }

      const props = MATERIAL_PROPS[block.material];
      const clampedFlick = Math.max(0.55, Math.min(1.45, flickQuality));
      const rowOfBlock = block.row;

      block.state = 'SNAPPING';
      block.snapDir = dir;
      block.vx = dir * (980 + clampedFlick * 460);
      block.vy = -45 - Math.random() * 65;
      block.vAngle = dir * (4.2 + Math.random() * 2.8);
      block.flash = 1;

      // Combo & scoring
      s.combo += 1;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.comboTimer = 2.1;

      const speedMult = Math.min(4, 1 + Math.floor(s.combo / 3) * 0.5);
      const pts = Math.round(props.points * speedMult);
      s.score += pts;

      // Tablecloth friction kick: faster flick = cleaner pull, Velvet = heavier tug, Ice = silky!
      const frictionKick = (block.friction / clampedFlick) * 0.082;
      // Snapping an off-center block kicks proportionally to its friction in snap direction
      s.leanVel += dir * frictionKick * (rowOfBlock === 0 ? 1.0 : 0.72);
      s.towerShiftX += dir * (block.friction / clampedFlick) * 2.8;

      // Special material effect: MAGNET Pulse re-centers and stabilizes!
      if (block.material === 'MAGNET') {
        s.leanAngle *= 0.28;
        s.leanVel *= 0.22;
        s.towerShiftX *= 0.25;
        emitSparks(block.wx, block.wy, '#C084FC', 22, 0, 290, false);
        emitCallout(block.wx, block.wy - 22, 'MAGNET STABILIZE!', '#D8B4FE', `+${pts}`, 1.08);
        stackSnapAudio.playMagnetStabilize();
        s.pendingAudioCue = { kind: 'MAGNET' };
      } else {
        emitSparks(block.wx, block.wy, props.border, block.material === 'ICE' ? 18 : 13, dir * 180, 220, block.material === 'ICE');
        const label =
          block.material === 'GOLD'
            ? `GOLD SNAP! +${pts}`
            : s.combo >= 4
              ? `${s.combo}× SNAP! +${pts}`
              : `+${pts}`;
        emitCallout(block.wx + dir * 24, block.wy - 14, label, props.trim, undefined, s.combo >= 6 ? 1.1 : 0.94);
        stackSnapAudio.playSnapWhip(s.combo, block.material);
        s.pendingAudioCue = { kind: 'SNAP', param: s.combo, material: block.material };
      }

      // Check if that entire row is now cleared!
      const remainingInRow = s.blocks.filter((b) => b.state === 'STACKED' && b.row === rowOfBlock);
      if (remainingInRow.length === 0) {
        s.floorsCleared += 1;
        const floorBonus = 150 + s.combo * 15;
        s.score += floorBonus;

        // Drop all stacked blocks above this row down by 1 row
        for (const b of s.blocks) {
          if (b.state === 'STACKED' && b.row > rowOfBlock) {
            b.row -= 1;
          }
        }
        s.towerDropOffset += BLOCK_H;
        s.towerDropVel = Math.max(s.towerDropVel, 140);

        // If we were in CLUTCH ZONE and cleared the offending row cleanly, reward CLUTCH SAVE!
        if (s.inClutchZone) {
          s.inClutchZone = false;
          s.slowMoFactor = 1;
          s.clutchSaves += 1;
          s.score += 500;
          s.leanAngle *= 0.35;
          s.leanVel *= 0.25;
          s.towerShiftX *= 0.35;
          emitSparks(STAGE_W * 0.5, PEDESTAL_Y - 40, '#FDE047', 28, 0, 320, true);
          emitCallout(STAGE_W * 0.5, PEDESTAL_Y - 120, 'CLUTCH SAVE!', '#FDE047', '+500 · SLOW-MO HERO', 1.3);
          stackSnapAudio.playClutchSave();
          s.pendingAudioCue = { kind: 'CLUTCH_SAVE' };
        }

        // In ENDLESS mode, replenish new floors at the summit
        if (s.mode === 'ENDLESS') {
          const maxRow = s.blocks.reduce(
            (m, b) => (b.state === 'STACKED' ? Math.max(m, b.row) : m),
            -1
          );
          if (maxRow < 10) {
            const newLayer = generateEndlessLayer(s.nextEndlessFloorNum++);
            const spawned = buildBlocksFromLayers([newLayer], maxRow + 1, nextIdRef);
            s.blocks.push(...spawned);
          }
        }

        // In TOWERS mode, check if ALL stacked blocks are cleared -> CROWN LANDS!
        if (s.mode === 'TOWERS') {
          const remainingStacked = s.blocks.filter((b) => b.state === 'STACKED');
          if (remainingStacked.length === 0) {
            s.phase = 'VICTORY';
            s.inClutchZone = false;
            s.slowMoFactor = 1;
            s.leanAngle = 0;
            s.leanVel = 0;
            s.victoryTimer = 0;

            const stars =
              s.maxCombo >= Math.min(s.totalFloors + 2, 7) || s.clutchSaves >= 1
                ? 3
                : s.maxCombo >= 4
                  ? 2
                  : 1;
            s.starsEarned = stars;
            s.score += stars * 250;

            saveBestToProfile(stars);
            emitSparks(STAGE_W * 0.5, PEDESTAL_Y - 24, '#FDE047', 38, 0, 340, true);
            emitCallout(STAGE_W * 0.5, PEDESTAL_Y - 135, 'CROWN LANDED!', '#FDE047', `${'★'.repeat(stars)}`, 1.35);
            stackSnapAudio.playVictoryFanfare();
            s.pendingAudioCue = { kind: 'VICTORY' };
          }
        }
      }

      syncHud();
    };

    const findBlockAt = (sx: number, sy: number): StackBlock | null => {
      const s = simRef.current;
      // Search stacked blocks (prefer bottom-most if overlapping slightly)
      const stacked = s.blocks
        .filter((b) => b.state === 'STACKED')
        .sort((a, b) => a.row - b.row);
      for (const b of stacked) {
        // Transform stage point into block's local rotated frame
        const dx = sx - b.wx;
        const dy = sy - b.wy;
        const c = Math.cos(-b.angle);
        const sn = Math.sin(-b.angle);
        const lx = dx * c - dy * sn;
        const ly = dx * sn + dy * c;
        if (Math.abs(lx) <= b.w * 0.5 + 8 && Math.abs(ly) <= b.h * 0.5 + 5) {
          return b;
        }
      }
      return null;
    };

    const handleStagePointerDown = (
      pt: { x: number; y: number },
      captureEl?: HTMLElement | null,
      pointerId?: number
    ) => {
      const s = simRef.current;
      if (s.isReplaying || (s.phase !== 'READY' && s.phase !== 'PLAYING')) return;
      const hit = findBlockAt(pt.x, pt.y);
      if (!hit) return;

      if (captureEl && pointerId !== undefined) {
        try {
          captureEl.setPointerCapture(pointerId);
        } catch {
          // ignore
        }
      }
      s.dragState = {
        blockId: hit.id,
        startX: pt.x,
        startY: pt.y,
        startTime: performance.now(),
        snapped: false,
      };
    };

    const handleStagePointerMove = (pt: { x: number; y: number }) => {
      const s = simRef.current;
      if (s.isReplaying) return;

      if (s.dragState && !s.dragState.snapped) {
        const dx = pt.x - s.dragState.startX;
        if (Math.abs(dx) >= 18) {
          const dtMs = Math.max(16, performance.now() - s.dragState.startTime);
          const pxPerSec = (Math.abs(dx) / dtMs) * 1000;
          const flickQuality = Math.max(0.6, Math.min(1.45, pxPerSec / 520));
          const dir: -1 | 1 = dx >= 0 ? 1 : -1;
          const target = s.blocks.find((b) => b.id === s.dragState?.blockId && b.state === 'STACKED');
          s.dragState.snapped = true;
          if (target) {
            snapBlock(target, dir, flickQuality);
          }
        }
        return;
      }

      if (s.phase === 'READY' || s.phase === 'PLAYING') {
        const hover = findBlockAt(pt.x, pt.y);
        s.hoveredBlockId = hover ? hover.id : null;
      } else {
        s.hoveredBlockId = null;
      }
    };

    const handleStagePointerUp = (pt: { x: number; y: number }) => {
      const s = simRef.current;
      if (!s.dragState) return;
      const ds = s.dragState;
      s.dragState = null;
      if (ds.snapped) return;

      // Quick tap / click on block -> instant clean snap!
      const target = s.blocks.find((b) => b.id === ds.blockId && b.state === 'STACKED');
      if (!target) return;

      const relX = pt.x - target.wx;
      let dir: -1 | 1;
      if (Math.abs(relX) > 14) {
        dir = relX >= 0 ? 1 : -1;
      } else {
        s.lastTapDir = s.lastTapDir === 1 ? -1 : 1;
        dir = s.lastTapDir;
      }
      snapBlock(target, dir, 1.05);
    };

    const handleStagePointerLeave = () => {
      simRef.current.hoveredBlockId = null;
    };

    pointerBridgeRef.current = {
      down: handleStagePointerDown,
      move: handleStagePointerMove,
      up: handleStagePointerUp,
      leave: handleStagePointerLeave,
    };

    const onPointerDown = (e: PointerEvent) => {
      handleStagePointerDown(clientToStage(e.clientX, e.clientY), canvas, e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      handleStagePointerMove(clientToStage(e.clientX, e.clientY));
    };

    const onPointerUp = (e: PointerEvent) => {
      handleStagePointerUp(clientToStage(e.clientX, e.clientY));
    };

    const onPointerLeave = () => {
      handleStagePointerLeave();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.code === 'Escape' && s.isReplaying) {
        e.preventDefault();
        exitHighlightReplay();
        return;
      }
      if (s.isReplaying) return;

      if (e.code === 'KeyR') {
        e.preventDefault();
        loadRun(s.mode, s.towerIndex);
        return;
      }

      if (e.code === 'KeyV') {
        e.preventDefault();
        setViewMode((prev) => (prev === '3D' ? '2D' : '3D'));
        return;
      }

      if (e.code === 'KeyC' && viewModeRef.current === '3D') {
        e.preventDefault();
        setCameraPreset((prev) => (prev === 'iso' ? 'drama' : prev === 'drama' ? 'top' : 'iso'));
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        if (s.phase === 'VICTORY' && s.mode === 'TOWERS') {
          e.preventDefault();
          handleNextTower();
          return;
        }
        if (s.phase === 'COLLAPSED') {
          e.preventDefault();
          loadRun(s.mode, s.towerIndex);
          return;
        }
      }

      if (
        (s.phase === 'READY' || s.phase === 'PLAYING') &&
        (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD')
      ) {
        e.preventDefault();
        const dir: -1 | 1 = e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1;
        const bottomRow = s.blocks
          .filter((b) => b.state === 'STACKED' && b.row === 0)
          .sort((a, b) => (dir === -1 ? a.x - b.x : b.x - a.x));
        if (bottomRow.length > 0) {
          snapBlock(bottomRow[0], dir, 1.15);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);

    const recordHighlightFrame = () => {
      const s = simRef.current;
      const snap: HighlightFrame = {
        blocks: s.blocks
          .filter((b) => b.alpha > 0.03)
          .map((b) => ({
            wx: b.wx,
            wy: b.wy,
            w: b.w,
            h: b.h,
            angle: b.angle,
            material: b.material,
            state: b.state,
            flash: b.flash,
            alpha: b.alpha,
          })),
        crown: {
          wx: s.crown.wx,
          wy: s.crown.wy,
          angle: s.crown.angle,
          landedOnPedestal: s.crown.landedOnPedestal,
        },
        sparks: s.sparks.slice(0, 60).map((sp) => ({
          x: sp.x,
          y: sp.y,
          size: sp.size,
          color: sp.color,
          alpha: Math.max(0, sp.life / sp.maxLife),
          square: sp.square,
        })),
        callouts: s.callouts.map((c) => ({
          x: c.x,
          y: c.y,
          text: c.text,
          subtext: c.subtext,
          color: c.color,
          alpha: Math.min(1, c.life * 2),
          scale: c.scale,
        })),
        cameraY: s.cameraY,
        leanRatio: Math.max(-1, Math.min(1, s.leanAngle / MAX_LEAN_RAD)),
        slowMoActive: s.inClutchZone && s.phase === 'PLAYING',
        combo: s.combo,
        score: Math.round(s.score),
        floorsCleared: s.floorsCleared,
        audioCue: s.pendingAudioCue,
      };
      s.pendingAudioCue = undefined;

      const buf = highlightBufRef.current;
      buf.push(snap);
      if (buf.length > MAX_HIGHLIGHT_FRAMES) {
        buf.shift();
      }
    };

    const stepSimulation = (rawDt: number) => {
      const s = simRef.current;
      s.elapsed += rawDt;

      // Replay playback branch
      if (s.isReplaying) {
        const clip = s.replayClipFrames;
        if (clip.length === 0) return;
        if (s.replayFrameIdx < clip.length - 1) {
          const frame = clip[s.replayFrameIdx];
          if (frame.audioCue) {
            const cue = frame.audioCue;
            if (cue.kind === 'SNAP') {
              stackSnapAudio.playSnapWhip(cue.param ?? 1, cue.material ?? 'CYAN');
            } else if (cue.kind === 'DROP') {
              stackSnapAudio.playFloorDrop(cue.param ?? 1);
            } else if (cue.kind === 'CLUTCH_SAVE') {
              stackSnapAudio.playClutchSave();
            } else if (cue.kind === 'MAGNET') {
              stackSnapAudio.playMagnetStabilize();
            } else if (cue.kind === 'COLLAPSE') {
              stackSnapAudio.playCollapseClatter(cue.param ?? 1);
            } else if (cue.kind === 'VICTORY') {
              stackSnapAudio.playVictoryFanfare();
            }
          }
          s.replayFrameIdx += 1;
        } else {
          s.replayHoldTimer += rawDt;
          if (s.replayHoldTimer >= 0.65 && isRecordingRef.current) {
            stopRecording();
          }
        }
        return;
      }

      // Smooth time dilation during Clutch Slow-Mo
      const targetSlowMo = s.inClutchZone && s.phase === 'PLAYING' ? 0.28 : 1.0;
      s.slowMoFactor += (targetSlowMo - s.slowMoFactor) * Math.min(1, rawDt * 12);
      const dt = rawDt * s.slowMoFactor;

      if (s.cameraShake > 0) s.cameraShake = Math.max(0, s.cameraShake - rawDt * 38);
      if (s.impactSquash > 0) s.impactSquash = Math.max(0, s.impactSquash - rawDt * 5.2);

      // Combo decay
      if (s.combo > 0 && s.phase === 'PLAYING') {
        s.comboTimer -= rawDt;
        if (s.comboTimer <= 0) {
          s.combo = 0;
          syncHud();
        }
      }

      // Tower vertical drop physics after a full floor clears
      if (s.towerDropOffset > 0) {
        s.towerDropVel += 2500 * dt;
        s.towerDropOffset -= s.towerDropVel * dt;
        if (s.towerDropOffset <= 0) {
          s.towerDropOffset = 0;
          const impactPower = Math.min(1.5, s.towerDropVel / 550);
          s.towerDropVel = 0;
          s.impactSquash = 0.14 * impactPower;
          s.cameraShake = Math.max(s.cameraShake, 4.5 * impactPower);
          s.crown.wobble = 0.22 * impactPower;
          emitSparks(STAGE_W * 0.5 - 65, PEDESTAL_Y - 2, '#67E8F9', 5, -90, 120);
          emitSparks(STAGE_W * 0.5 + 65, PEDESTAL_Y - 2, '#67E8F9', 5, 90, 120);
          stackSnapAudio.playFloorDrop(impactPower);
          if (!s.pendingAudioCue) {
            s.pendingAudioCue = { kind: 'DROP', param: impactPower };
          }
          if (s.phase === 'VICTORY') {
            s.crown.landedOnPedestal = true;
          }
        }
      }

      // Structural Center-of-Mass & Lean Angle Physics while tower is standing
      const stacked = s.blocks.filter((b) => b.state === 'STACKED');
      if (s.phase === 'PLAYING' && stacked.length > 0) {
        // Group stacked blocks by row
        const rowMap = new Map<number, StackBlock[]>();
        let maxRow = 0;
        for (const b of stacked) {
          if (b.row > maxRow) maxRow = b.row;
          const arr = rowMap.get(b.row);
          if (arr) arr.push(b);
          else rowMap.set(b.row, [b]);
        }

        // Inspect lowest 3 rows for support overhang torque
        let overhangTorque = 0;
        let worstReason = 'Tower lost balance!';
        const inspectLimit = Math.min(maxRow, 3);
        for (let r = 0; r <= inspectLimit; r++) {
          const rowBlocks = rowMap.get(r);
          if (!rowBlocks || rowBlocks.length === 0) continue;

          let minEdge = Infinity;
          let maxEdge = -Infinity;
          for (const rb of rowBlocks) {
            minEdge = Math.min(minEdge, rb.x - rb.w * 0.5);
            maxEdge = Math.max(maxEdge, rb.x + rb.w * 0.5);
          }

          // Center of mass of everything strictly above row r (plus the Golden Crown!)
          let totalMass = 2.6; // Golden Crown mass
          let weightedX = s.towerShiftX * 2.6;
          for (const ub of stacked) {
            if (ub.row > r) {
              totalMass += ub.mass;
              weightedX += (ub.x + s.towerShiftX * 0.45) * ub.mass;
            }
          }
          // Add lean-induced horizontal shift of CoM
          const towerMidH = (maxRow - r + 1) * BLOCK_H * 0.55;
          const comX = weightedX / totalMass + Math.sin(s.leanAngle) * towerMidH * 0.55;

          const margin = 8; // forgiving architectural bevel tolerance
          if (comX < minEdge - margin) {
            const over = minEdge - margin - comX;
            overhangTorque -= over * 0.022;
            worstReason = 'Left overhang tipped the Crown!';
          } else if (comX > maxEdge + margin) {
            const over = comX - (maxEdge + margin);
            overhangTorque += over * 0.022;
            worstReason = 'Right overhang tipped the Crown!';
          }
        }

        // Restoring spring when supported, vs accelerating tip when overhanging!
        const restoring = overhangTorque === 0 ? -s.leanAngle * 6.8 - s.leanVel * 3.4 : -s.leanVel * 1.15;
        s.leanVel += (overhangTorque + restoring) * dt;
        s.leanAngle += s.leanVel * dt;

        // Gentle relaxation of towerShiftX when tower is upright
        if (overhangTorque === 0) {
          s.towerShiftX *= Math.pow(0.28, dt);
        }

        // Clutch Slow-Mo Zone detection!
        const absLean = Math.abs(s.leanAngle);
        const projectedLean = Math.abs(s.leanAngle + s.leanVel * 0.14);
        if (!s.inClutchZone && (absLean >= CLUTCH_ENTER_RAD || projectedLean >= CLUTCH_ENTER_RAD + 0.05)) {
          s.inClutchZone = true;
          s.heartbeatTimer = 0;
          stackSnapAudio.playClutchHeartbeat();
          syncHud();
        } else if (s.inClutchZone) {
          s.heartbeatTimer += rawDt;
          if (s.heartbeatTimer >= 0.62) {
            s.heartbeatTimer = 0;
            stackSnapAudio.playClutchHeartbeat();
          }
          // Recovered naturally without even needing a floor clear!
          if (absLean < CLUTCH_RECOVER_RAD && overhangTorque === 0) {
            s.inClutchZone = false;
            s.clutchSaves += 1;
            s.score += 500;
            emitSparks(STAGE_W * 0.5, s.crown.wy + 16, '#FDE047', 24, 0, 290, true);
            emitCallout(STAGE_W * 0.5, s.crown.wy - 30, 'CLUTCH SAVE!', '#FDE047', '+500', 1.25);
            stackSnapAudio.playClutchSave();
            s.pendingAudioCue = { kind: 'CLUTCH_SAVE' };
            syncHud();
          }
        }

        if (absLean >= MAX_LEAN_RAD) {
          triggerCollapse(Math.sign(s.leanAngle), worstReason);
        }
      }

      // Compute world positions of stacked blocks & intact Golden Crown
      const pivotX = STAGE_W * 0.5;
      const pivotY = PEDESTAL_Y;
      const cosL = Math.cos(s.leanAngle);
      const sinL = Math.sin(s.leanAngle);
      const squashScaleY = 1 - s.impactSquash;

      let highestStackedRow = -1;
      for (const b of s.blocks) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - rawDt * 4.5);

        if (b.state === 'STACKED') {
          if (b.row > highestStackedRow) highestStackedRow = b.row;
          const localX = b.x + s.towerShiftX * Math.min(1, (b.row + 1) * 0.2);
          const localY = -((b.row + 0.5) * BLOCK_H * squashScaleY + s.towerDropOffset);
          b.wx = pivotX + localX * cosL - localY * sinL;
          b.wy = pivotY + localX * sinL + localY * cosL;
          b.angle = s.leanAngle;
        } else if (b.state === 'SNAPPING') {
          b.vy += 1250 * dt;
          b.wx += b.vx * dt;
          b.wy += b.vy * dt;
          b.angle += b.vAngle * dt;
          if (b.wx < -120 || b.wx > STAGE_W + 120 || b.wy > STAGE_H + 140) {
            b.alpha = Math.max(0, b.alpha - rawDt * 6);
          }
        } else if (b.state === 'TUMBLING') {
          b.vy += 1550 * dt;
          b.wx += b.vx * dt;
          b.wy += b.vy * dt;
          b.angle += b.vAngle * dt;
          const floorY = PEDESTAL_Y + 46 - b.h * 0.45;
          if (b.wy > floorY) {
            b.wy = floorY;
            if (Math.abs(b.vy) > 95) {
              b.vy = -b.vy * 0.42;
              b.vx *= 0.82;
              b.vAngle *= 0.78;
            } else {
              b.vy = 0;
              b.vx *= 0.9;
              b.vAngle *= 0.85;
            }
          }
          if (b.wx < 36 || b.wx > STAGE_W - 36) {
            b.vx = -b.vx * 0.55;
            b.wx = Math.max(36, Math.min(STAGE_W - 36, b.wx));
          }
        }
      }

      // Prune fully faded snapped blocks
      if (s.blocks.length > 64) {
        s.blocks = s.blocks.filter((b) => b.state !== 'SNAPPING' || b.alpha > 0.02);
      }

      // Update Golden Crown position
      s.crown.sparklePhase += rawDt * 3.5;
      if (s.crown.wobble > 0) s.crown.wobble = Math.max(0, s.crown.wobble - rawDt * 1.4);

      if (!s.crown.detached) {
        const crownRows = Math.max(0, highestStackedRow + 1);
        const localY = -(crownRows * BLOCK_H * squashScaleY + s.towerDropOffset + 22);
        const localX = s.towerShiftX * 0.95;
        s.crown.wx = pivotX + localX * cosL - localY * sinL;
        s.crown.wy = pivotY + localX * sinL + localY * cosL;
        s.crown.angle =
          s.leanAngle + Math.sin(s.elapsed * 18) * s.crown.wobble * 0.25;
      } else {
        s.crown.vy += 1450 * dt;
        s.crown.wx += s.crown.vx * dt;
        s.crown.wy += s.crown.vy * dt;
        s.crown.angle += s.crown.vAngle * dt;
        const floorY = PEDESTAL_Y + 34;
        if (s.crown.wy > floorY) {
          s.crown.wy = floorY;
          if (Math.abs(s.crown.vy) > 100) {
            s.crown.vy = -s.crown.vy * 0.5;
            s.crown.vx *= 0.76;
            s.crown.vAngle *= 0.72;
            emitSparks(s.crown.wx, s.crown.wy + 12, '#FDE047', 6, 0, 140);
          } else {
            s.crown.vy = 0;
            s.crown.vx *= 0.88;
            s.crown.vAngle *= 0.8;
          }
        }
        if (s.crown.wx < 44 || s.crown.wx > STAGE_W - 44) {
          s.crown.vx = -s.crown.vx * 0.6;
          s.crown.wx = Math.max(44, Math.min(STAGE_W - 44, s.crown.wx));
        }
      }

      // Smooth vertical camera tracking so tall towers (10-16 floors) always show BOTH pedestal & Crown!
      const towerVisualTop = Math.min(s.crown.wy - 76, PEDESTAL_Y - 8 * BLOCK_H - 90);
      s.targetCameraY = towerVisualTop < 58 ? 58 - towerVisualTop : 0;
      s.cameraY += (s.targetCameraY - s.cameraY) * Math.min(1, rawDt * 6);

      // Update sparks & floating callouts
      for (const sp of s.sparks) {
        sp.vy += 680 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= rawDt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);

      for (const c of s.callouts) {
        c.y += c.vy * rawDt;
        c.vy *= Math.pow(0.3, rawDt);
        c.life -= rawDt / c.maxLife;
      }
      s.callouts = s.callouts.filter((c) => c.life > 0);

      // Record highlight frames during active play + 1.3s of collapse/victory finale!
      if (s.phase === 'PLAYING') {
        recordHighlightFrame();
      } else if (s.phase === 'COLLAPSED' && s.collapseTimer < 1.35) {
        s.collapseTimer += rawDt;
        recordHighlightFrame();
        if (s.collapseTimer >= 1.35) syncHud();
      } else if (s.phase === 'VICTORY' && s.victoryTimer < 1.15) {
        s.victoryTimer += rawDt;
        recordHighlightFrame();
        if (s.victoryTimer >= 1.15) syncHud();
      }
    };

    const drawBlock = (
      wx: number,
      wy: number,
      w: number,
      h: number,
      angle: number,
      material: BlockMaterial,
      flash: number,
      alpha: number,
      isHovered: boolean,
      isBottomSnapRow: boolean
    ) => {
      const props = MATERIAL_PROPS[material];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(wx, wy);
      ctx.rotate(angle);

      const hw = w * 0.5;
      const hh = h * 0.5;

      // Subtle contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.roundRect(-hw + 2, -hh + 4, w, h, 5);
      ctx.fill();

      // Architectural gradient body
      const grad = ctx.createLinearGradient(0, -hh, 0, hh);
      grad.addColorStop(0, props.fillTop);
      grad.addColorStop(1, props.fillBottom);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, h, 5);
      ctx.fill();

      // Distinctive material motif (shape + pattern for instant readability & accessibility)
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-hw + 2, -hh + 2, w - 4, h - 4, 4);
      ctx.clip();

      if (material === 'ICE') {
        // Diagonal crystalline sheen stripes
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
        ctx.lineWidth = 4;
        for (let sx = -hw - 20; sx < hw + 20; sx += 24) {
          ctx.beginPath();
          ctx.moveTo(sx, hh);
          ctx.lineTo(sx + 18, -hh);
          ctx.stroke();
        }
      } else if (material === 'GOLD') {
        // Beveled bullion ingot bars
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-hw + 8, -hh + 6, w - 16, h - 12);
        ctx.fillStyle = 'rgba(254, 249, 195, 0.22)';
        ctx.fillRect(-hw + 10, -hh + 8, w - 20, 4);
      } else if (material === 'MAGNET') {
        // Glowing violet harmonic arcs
        ctx.strokeStyle = 'rgba(233, 213, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 16, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 16, Math.PI - 0.7, Math.PI + 0.7);
        ctx.stroke();
      } else if (material === 'VELVET') {
        // High-friction tactile grip chevrons
        ctx.strokeStyle = 'rgba(253, 164, 175, 0.45)';
        ctx.lineWidth = 1.8;
        for (let gx = -hw + 14; gx <= hw - 14; gx += 16) {
          ctx.beginPath();
          ctx.moveTo(gx, -hh + 7);
          ctx.lineTo(gx, hh - 7);
          ctx.stroke();
        }
      } else {
        // Architectural obsidian-neon panel inlays matching cover art
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-hw + 6, -hh + 5, w - 12, h - 10);
        if (w >= 110) {
          ctx.beginPath();
          ctx.moveTo(-w * 0.18, -hh + 5);
          ctx.lineTo(-w * 0.18, hh - 5);
          ctx.moveTo(w * 0.18, -hh + 5);
          ctx.lineTo(w * 0.18, hh - 5);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Top highlight specular edge
      ctx.strokeStyle = props.trim;
      ctx.globalAlpha = alpha * 0.55;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, -hh + 1.5);
      ctx.lineTo(hw - 6, -hh + 1.5);
      ctx.stroke();
      ctx.globalAlpha = alpha;

      // Crisp glowing neon border
      if (isHovered || isBottomSnapRow) {
        ctx.shadowColor = props.glow;
        ctx.shadowBlur = isHovered ? 18 : 10;
      }
      ctx.strokeStyle = isHovered ? '#FFFFFF' : props.border;
      ctx.lineWidth = isHovered ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, w, h, 5);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Flash overlay on snap
      if (flash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.55})`;
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, w, h, 5);
        ctx.fill();
      }

      // Crisp flick direction chevrons on hovered or active bottom block
      if (isHovered || isBottomSnapRow) {
        ctx.fillStyle = isHovered ? '#FFFFFF' : 'rgba(255,255,255,0.6)';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('‹', -hw + 12, 0.5);
        ctx.fillText('›', hw - 12, 0.5);
      }

      ctx.restore();
    };

    const drawCrown = (wx: number, wy: number, angle: number, landed: boolean, sparklePhase: number) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(angle);

      // Radiant aura behind crown
      const auraR = landed ? 56 : 40;
      const aura = ctx.createRadialGradient(0, -4, 4, 0, -4, auraR);
      aura.addColorStop(0, landed ? 'rgba(253, 224, 71, 0.45)' : 'rgba(250, 204, 21, 0.24)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -4, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Golden geometric 5-point crown silhouette matching cover art
      const cg = ctx.createLinearGradient(0, -26, 0, 20);
      cg.addColorStop(0, '#FEF08A');
      cg.addColorStop(0.5, '#F59E0B');
      cg.addColorStop(1, '#92400E');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(-34, 18);
      ctx.lineTo(-40, -14);
      ctx.lineTo(-18, 0);
      ctx.lineTo(0, -26);
      ctx.lineTo(18, 0);
      ctx.lineTo(40, -14);
      ctx.lineTo(34, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crown base band
      ctx.fillStyle = '#B45309';
      ctx.fillRect(-34, 11, 68, 7);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-34, 11, 68, 7);

      // Glowing cyan diamond inlays
      const drawDiamond = (dx: number, dy: number, r: number) => {
        ctx.fillStyle = '#22D3EE';
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx, dy - r);
        ctx.lineTo(dx + r * 0.72, dy);
        ctx.lineTo(dx, dy + r);
        ctx.lineTo(dx - r * 0.72, dy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawDiamond(0, -6, 7.5);
      drawDiamond(-21, 2, 4.5);
      drawDiamond(21, 2, 4.5);

      // Tip pearls
      const twinkle = 0.7 + Math.sin(sparklePhase) * 0.3;
      ctx.fillStyle = `rgba(254, 249, 195, ${twinkle})`;
      for (const [px, py] of [
        [0, -28],
        [-40, -16],
        [40, -16],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawBalanceGauge = (cx: number, y: number, leanRatio: number, slowMo: boolean) => {
      ctx.save();
      ctx.translate(cx, y);

      const radius = 54;
      const startA = -Math.PI * 0.78;
      const endA = -Math.PI * 0.22;

      // Track arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, radius, radius, startA, endA);
      ctx.stroke();

      // Danger end zones
      ctx.strokeStyle = slowMo ? 'rgba(244, 63, 94, 0.85)' : 'rgba(251, 113, 133, 0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, radius, radius, startA, startA + 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, radius, radius, endA - 0.34, endA);
      ctx.stroke();

      // Center safe tick
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(0, 6);
      ctx.stroke();

      // Active needle dot
      const clamped = Math.max(-1, Math.min(1, leanRatio));
      const needleA = -Math.PI * 0.5 + clamped * (Math.PI * 0.28);
      const nx = Math.cos(needleA) * radius;
      const ny = radius + Math.sin(needleA) * radius;

      const absR = Math.abs(clamped);
      const dotColor = absR > 0.55 ? '#FB7185' : absR > 0.3 ? '#FBBF24' : '#34D399';
      ctx.shadowColor = dotColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = () => {
      const { cw, ch, scale, offsetX, offsetY } = computeLayout();
      const s = simRef.current;

      // Pick data source: live sim OR recorded highlight frame!
      const replayFrame =
        s.isReplaying && s.replayClipFrames.length > 0
          ? s.replayClipFrames[Math.min(s.replayFrameIdx, s.replayClipFrames.length - 1)]
          : null;

      const camY = replayFrame ? replayFrame.cameraY : s.cameraY;
      const slowMo = replayFrame ? replayFrame.slowMoActive : s.inClutchZone && s.phase === 'PLAYING';
      const leanRatio = replayFrame
        ? replayFrame.leanRatio
        : Math.max(-1, Math.min(1, s.leanAngle / MAX_LEAN_RAD));

      // 1. Studio obsidian backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, ch);
      bg.addColorStop(0, '#050810');
      bg.addColorStop(0.55, '#09101D');
      bg.addColorStop(1, '#060912');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      // Warm amber side architectural spotlights matching cover art
      const leftGlow = ctx.createRadialGradient(cw * 0.08, ch * 0.65, 10, cw * 0.08, ch * 0.65, cw * 0.38);
      leftGlow.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
      leftGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = leftGlow;
      ctx.fillRect(0, 0, cw, ch);

      const rightGlow = ctx.createRadialGradient(cw * 0.92, ch * 0.65, 10, cw * 0.92, ch * 0.65, cw * 0.38);
      rightGlow.addColorStop(0, 'rgba(6, 182, 212, 0.13)');
      rightGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
      ctx.fillStyle = rightGlow;
      ctx.fillRect(0, 0, cw, ch);

      // Slow-Mo Clutch dramatic vignette
      if (slowMo) {
        const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.5, ch * 0.25, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72);
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(225, 29, 72, 0.34)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, cw, ch);
      }

      // Enter stage coordinate space
      ctx.save();
      const shakeX = !replayFrame && s.cameraShake > 0 ? (Math.random() - 0.5) * s.cameraShake : 0;
      const shakeY = !replayFrame && s.cameraShake > 0 ? (Math.random() - 0.5) * s.cameraShake : 0;
      ctx.translate(offsetX + shakeX, offsetY + shakeY);
      ctx.scale(scale, scale);

      // Subtle architectural stage columns & height ruler lines
      ctx.save();
      ctx.translate(0, camY * 0.45);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      for (let rx = 150; rx <= STAGE_W - 150; rx += 150) {
        ctx.beginPath();
        ctx.moveTo(rx, -400);
        ctx.lineTo(rx, STAGE_H + 100);
        ctx.stroke();
      }
      ctx.font = '700 10px monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.textAlign = 'right';
      for (let fl = 1; fl <= 18; fl++) {
        const ry = PEDESTAL_Y - fl * BLOCK_H;
        ctx.strokeStyle = fl % 5 === 0 ? 'rgba(34, 211, 238, 0.14)' : 'rgba(255, 255, 255, 0.035)';
        ctx.beginPath();
        ctx.moveTo(140, ry);
        ctx.lineTo(STAGE_W - 140, ry);
        ctx.stroke();
        if (fl % 2 === 0 || fl === 1) {
          ctx.fillText(`FL ${String(fl).padStart(2, '0')}`, 130, ry + 3);
        }
      }
      ctx.restore();

      // Apply camera vertical offset to tower & pedestal
      ctx.save();
      ctx.translate(0, camY);

      // Arena floor line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(60, PEDESTAL_Y + 46);
      ctx.lineTo(STAGE_W - 60, PEDESTAL_Y + 46);
      ctx.stroke();

      // Brushed dark steel circular architectural Pedestal
      const pedX = STAGE_W * 0.5 - PEDESTAL_W * 0.5;
      const pedGrad = ctx.createLinearGradient(pedX, PEDESTAL_Y, pedX + PEDESTAL_W, PEDESTAL_Y);
      pedGrad.addColorStop(0, '#0F172A');
      pedGrad.addColorStop(0.28, '#334155');
      pedGrad.addColorStop(0.5, '#1E293B');
      pedGrad.addColorStop(0.75, '#475569');
      pedGrad.addColorStop(1, '#0F172A');

      // Lower wide plinth
      ctx.fillStyle = '#0B1120';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pedX - 24, PEDESTAL_Y + 18, PEDESTAL_W + 48, 28, 8);
      ctx.fill();
      ctx.stroke();

      // Upper steel pedestal deck
      ctx.fillStyle = pedGrad;
      ctx.beginPath();
      ctx.roundRect(pedX, PEDESTAL_Y, PEDESTAL_W, 22, 6);
      ctx.fill();

      // Glowing pedestal rim (turns gold when Crown lands, cyan normally, rose in clutch!)
      const crownLanded = replayFrame ? replayFrame.crown.landedOnPedestal : s.crown.landedOnPedestal;
      const rimColor = crownLanded ? '#FDE047' : slowMo ? '#FB7185' : '#22D3EE';
      ctx.save();
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = crownLanded ? 22 : 12;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pedX + 10, PEDESTAL_Y + 1);
      ctx.lineTo(pedX + PEDESTAL_W - 10, PEDESTAL_Y + 1);
      ctx.stroke();
      ctx.restore();

      // Draw all blocks
      if (replayFrame) {
        for (const b of replayFrame.blocks) {
          drawBlock(b.wx, b.wy, b.w, b.h, b.angle, b.material, b.flash, b.alpha, false, false);
        }
      } else {
        // Draw tumbling/snapping behind or alongside stacked cleanly
        for (const b of s.blocks) {
          if (b.alpha <= 0.02) continue;
          const isHovered = b.state === 'STACKED' && b.id === s.hoveredBlockId;
          const isBottom =
            b.state === 'STACKED' &&
            b.row === 0 &&
            (s.phase === 'READY' || s.phase === 'PLAYING');
          drawBlock(b.wx, b.wy, b.w, b.h, b.angle, b.material, b.flash, b.alpha, isHovered, isBottom);
        }
      }

      // Draw Golden Crown
      if (replayFrame) {
        drawCrown(
          replayFrame.crown.wx,
          replayFrame.crown.wy,
          replayFrame.crown.angle,
          replayFrame.crown.landedOnPedestal,
          s.elapsed * 3.5
        );
      } else {
        drawCrown(
          s.crown.wx,
          s.crown.wy,
          s.crown.angle,
          s.crown.landedOnPedestal,
          s.crown.sparklePhase
        );
      }

      // Balance arc gauge above crown while playing
      if ((replayFrame && !replayFrame.crown.landedOnPedestal) || s.phase === 'PLAYING' || s.phase === 'READY') {
        const crownY = replayFrame ? replayFrame.crown.wy : s.crown.wy;
        const crownX = replayFrame ? replayFrame.crown.wx : s.crown.wx;
        drawBalanceGauge(crownX, crownY - 62, leanRatio, slowMo);
      }

      // Subtle first-frame snap prompt right next to bottom block when READY
      if (!replayFrame && s.phase === 'READY') {
        const pulse = 0.65 + Math.sin(s.elapsed * 5) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.font = '800 13px sans-serif';
        ctx.fillStyle = '#67E8F9';
        ctx.textAlign = 'right';
        ctx.fillText('← FLICK OR TAP', STAGE_W * 0.5 - TOWER_W * 0.5 - 24, PEDESTAL_Y - BLOCK_H * 0.5 + 4);
        ctx.textAlign = 'left';
        ctx.fillText('FLICK OR TAP →', STAGE_W * 0.5 + TOWER_W * 0.5 + 24, PEDESTAL_Y - BLOCK_H * 0.5 + 4);
        ctx.restore();
      }

      // Draw sparks
      const sparkList = replayFrame ? replayFrame.sparks : s.sparks;
      for (const sp of sparkList) {
        const alpha = 'alpha' in sp ? sp.alpha : Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        if (sp.square) {
          ctx.translate(sp.x, sp.y);
          ctx.rotate(alpha * 5);
          ctx.fillRect(-sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size);
        } else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw callouts
      const calloutList = replayFrame ? replayFrame.callouts : s.callouts;
      for (const c of calloutList) {
        const alpha = 'alpha' in c ? c.alpha : Math.min(1, c.life * 2);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(c.x, c.y);
        ctx.scale(c.scale, c.scale);
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
        ctx.fillText(c.text, 1.5, 2);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        if (c.subtext) {
          ctx.font = '700 11px monospace';
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(c.subtext, 0, 18);
        }
        ctx.restore();
      }

      ctx.restore(); // end cameraY transform

      // Slow-Mo Clutch HUD badge rendered on canvas (also shows in recorded clips!)
      if (slowMo) {
        ctx.save();
        ctx.font = '900 12px monospace';
        const txt = 'SLOW-MO CLUTCH · SNAP TO BALANCE!';
        const tw = ctx.measureText(txt).width + 26;
        ctx.fillStyle = 'rgba(136, 19, 55, 0.85)';
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(STAGE_W * 0.5 - tw * 0.5, 20, tw, 28, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE4E6';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, STAGE_W * 0.5, 34.5);
        ctx.restore();
      }

      // Studio Replay / Recording Watermark
      if (s.isReplaying || isRecordingRef.current) {
        const isRec = isRecordingRef.current;
        const tag =
          s.mode === 'ENDLESS'
            ? `ENDLESS · ${s.floorsCleared} FLOORS`
            : `TOWER ${String(s.towerIndex).padStart(2, '0')} · ${STACK_TOWERS[s.towerIndex - 1].name.toUpperCase()}`;
        const label = isRec ? `● REC CLIP · ${tag}` : `▶ HIGHLIGHT REPLAY · ${tag}`;

        ctx.save();
        ctx.font = '800 12px monospace';
        const tw = ctx.measureText(label).width + 24;
        ctx.fillStyle = 'rgba(7, 11, 20, 0.82)';
        ctx.strokeStyle = isRec ? 'rgba(244, 63, 94, 0.8)' : 'rgba(34, 211, 238, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(24, 20, tw, 28, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isRec ? '#FDA4AF' : '#A5F3FC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 36, 34.5);

        if (isRec) {
          ctx.font = '700 11px monospace';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.textAlign = 'right';
          ctx.fillText('GAMEPAD.WIN · STACK SNAP', STAGE_W - 24, STAGE_H - 22);
        }
        ctx.restore();
      }

      ctx.restore(); // end stage transform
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
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exitHighlightReplay, handleNextTower, isRecordingRef, loadRun, stopRecording, syncHud]);

  const stack3DAdapter = useMemo(
    () =>
      createStackSnap3DAdapter({
        getSim: () => simRef.current,
        maxLeanRad: MAX_LEAN_RAD,
      }),
    []
  );

  const handle3DWebGLUnavailable = useCallback(() => {
    setWebglFallback(true);
    setViewMode('2D');
  }, []);

  const to3DStagePt = useCallback((clientX: number, clientY: number) => {
    const hit = stage3DRef.current?.screenToVerticalPlane(clientX, clientY, 0.55);
    if (!hit) return null;
    return worldToStage(hit.x, hit.y);
  }, []);

  const handle3DPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = to3DStagePt(e.clientX, e.clientY);
      if (!pt) return;
      pointerBridgeRef.current?.down(pt, e.currentTarget, e.pointerId);
    },
    [to3DStagePt]
  );

  const handle3DPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = to3DStagePt(e.clientX, e.clientY);
      if (!pt) return;
      pointerBridgeRef.current?.move(pt);
    },
    [to3DStagePt]
  );

  const handle3DPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = to3DStagePt(e.clientX, e.clientY);
      if (!pt) return;
      pointerBridgeRef.current?.up(pt);
    },
    [to3DStagePt]
  );

  const handle3DPointerLeave = useCallback(() => {
    pointerBridgeRef.current?.leave();
  }, []);

  const totalStars = Object.values(profile.starsByTower).reduce((a, b) => a + b, 0);
  const maxStars = STACK_TOWERS.length * 3;
  const showVictoryModal = hud.phase === 'VICTORY' && !hud.isReplaying;
  const showCollapseModal = hud.phase === 'COLLAPSED' && !hud.isReplaying;

  return (
    <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#060911] text-slate-100 select-none">
      {/* Compact single-row arcade top bar */}
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0A0E18]/95 px-2.5 sm:px-4">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 sm:px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Games</span>
          </button>

          <div className="flex items-center rounded-lg border border-white/10 bg-slate-900/90 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleModeChange('TOWERS')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'TOWERS'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" />
              <span>Towers</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('ENDLESS')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'ENDLESS'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <InfinityIcon className="h-3 w-3" />
              <span>Endless</span>
            </button>
          </div>

          {mode === 'TOWERS' ? (
            <button
              type="button"
              onClick={() => setShowTowers((prev) => !prev)}
              className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-bold text-slate-200 transition hover:border-cyan-400/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden md:inline">Towers</span>
              <span className="font-mono text-amber-300 tabular-nums">★{totalStars}</span>
            </button>
          ) : null}
        </div>

        {/* Clean unboxed tabular telemetry */}
        <div className="flex items-center gap-2.5 sm:gap-4 font-mono text-xs tabular-nums shrink-0">
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">
              {mode === 'ENDLESS' ? 'FLOORS' : 'TOWER'}
            </span>
            <span className="font-bold text-white">
              {mode === 'ENDLESS'
                ? hud.floorsCleared
                : `${String(hud.towerIndex).padStart(2, '0')} · ${hud.floorsCleared}/${hud.totalFloors}`}
            </span>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">SCORE</span>
            <span className="font-bold text-cyan-300">{hud.score.toLocaleString()}</span>
          </div>

          {hud.combo >= 2 ? (
            <div className="hidden items-baseline gap-1 sm:flex">
              <span className="text-[10px] text-amber-400">COMBO</span>
              <span className="font-bold text-amber-300">{hud.combo}×</span>
            </div>
          ) : null}
        </div>

        {/* Right 3D/2D view switcher, camera presets & utility controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!webglFallback ? (
            <div
              className="flex items-center rounded-lg border border-white/15 bg-slate-900 p-0.5 shrink-0"
              title="Switch between 3D Stage and Classic 2D Canvas (V)"
            >
              <button
                type="button"
                onClick={() => setViewMode('3D')}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                  viewMode === '3D'
                    ? 'bg-cyan-400 text-slate-950'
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
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          ) : null}

          {viewMode === '3D' && !webglFallback ? (
            <>
              <div
                className="hidden items-center rounded-lg border border-white/10 bg-slate-900 p-0.5 lg:flex shrink-0"
                title="3D Camera Angle (C)"
              >
                {STACK_CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCameraPreset(preset.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                      cameraPreset === preset.id
                        ? 'bg-white/15 text-cyan-200'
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
                title={`3D Camera (Tap to cycle · C)`}
                className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-[11px] font-semibold text-cyan-200 lg:hidden whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {STACK_CAMERA_PRESETS.find((p) => p.id === cameraPreset)?.label}
                </span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => loadRun(mode, hud.towerIndex)}
            title="Restart Tower (R)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-cyan-400/60 shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            title={soundOn ? 'Mute sound' : 'Unmute sound'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-cyan-400/60 shrink-0 cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main Reverse-Physics Demolition Stage */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden touch-none">
        {/* Existing 2D Canvas Renderer — always mounted to preserve simulation & instant 2D toggle */}
        <canvas
          ref={canvasRef}
          className={`block h-full w-full cursor-pointer ${
            viewMode === '3D' ? 'pointer-events-none invisible absolute inset-0' : ''
          }`}
        />

        {/* Reusable Three.js 3D Stage Viewer with Slow-Mo Cinematic Zoom */}
        {viewMode === '3D' && !webglFallback ? (
          <Arcade3DStage
            ref={stage3DRef}
            adapter={stack3DAdapter}
            presets={STACK_CAMERA_PRESETS}
            activePreset={cameraPreset}
            fitAspect={1.2}
            shadowBounds={14}
            bloom={{ strength: 0.22, radius: 0.28, threshold: 1.16 }}
            backdropPreset="obsidian-chamber"
            onWebGLUnavailable={handle3DWebGLUnavailable}
            onPointerDown={handle3DPointerDown}
            onPointerMove={handle3DPointerMove}
            onPointerUp={handle3DPointerUp}
            onPointerCancel={handle3DPointerUp}
            onPointerLeave={handle3DPointerLeave}
            className="absolute inset-0 z-10"
          />
        ) : null}

        {/* Slow-Mo Clutch Banner in 3D Mode */}
        {viewMode === '3D' && hud.slowMoActive && !hud.isReplaying ? (
          <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2">
            <div className="rounded-xl border border-rose-400/85 bg-rose-950/92 px-3.5 py-1.5 font-mono text-xs font-black tracking-wide text-rose-100 shadow-lg whitespace-nowrap">
              SLOW-MO CLUTCH · SNAP TO BALANCE!
            </div>
          </div>
        ) : null}

        {/* Studio 3D Replay / Recording Watermark */}
        {viewMode === '3D' && (hud.isReplaying || isRecordingRef.current) ? (
          <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2 rounded-lg border border-cyan-400/55 bg-[#070B14]/92 px-3 py-1.5 font-mono text-[11px] font-bold text-cyan-200 shadow-lg">
            <span>
              {isRecordingRef.current ? '● REC 3D CLIP' : '▶ 3D HIGHLIGHT REPLAY'} ·{' '}
              {mode === 'ENDLESS'
                ? `ENDLESS · ${hud.floorsCleared} FLOORS`
                : `TOWER ${String(hud.towerIndex).padStart(2, '0')} · ${hud.towerName.toUpperCase()}`}
            </span>
          </div>
        ) : null}

        {/* Contextual 1-line tower tip on READY / PLAYING (hidden during slow-mo & replay) */}
        {!hud.isReplaying && !hud.slowMoActive && (hud.phase === 'READY' || hud.phase === 'PLAYING') ? (
          <div className="pointer-events-none absolute top-2.5 left-1/2 z-20 -translate-x-1/2 max-w-[94vw]">
            <div className="flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-[#0A0E18]/94 px-3.5 py-1.5 text-xs font-semibold text-slate-200 shadow-lg">
              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate">
                <strong className="text-white">{hud.towerName}</strong> · {hud.towerTip}
              </span>
            </div>
          </div>
        ) : null}

        {/* Material Legend & Keyboard Guide along bottom edge during READY/PLAYING */}
        {!hud.isReplaying && (hud.phase === 'READY' || hud.phase === 'PLAYING') ? (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 max-w-[96vw]">
            <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 rounded-xl border border-white/10 bg-[#0A0E18]/94 px-3.5 py-1.5 text-[11px] font-medium text-slate-300">
              <span>Swipe / Tap blocks out</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-cyan-300">Ice: Slick</span>
              <span className="text-amber-300">Gold: 2× Heavy</span>
              <span className="text-violet-300">Magnet: Stabilizes</span>
              <span className="text-rose-300">Velvet: Whip Fast</span>
              <span aria-hidden="true" className="hidden text-slate-600 sm:inline">·</span>
              <span className="hidden text-slate-400 sm:inline">A / D or ← / → to Snap</span>
            </div>
          </div>
        ) : null}

        {/* Shared Highlight Replay & Video Export Bar */}
        {hud.isReplaying ? (
          <ReplayControlBar
            accent="cyan"
            feedback={shareFeedback}
            onReplayAgain={() => startHighlightReplay(false)}
            onShare={handleShareRun}
            onSaveClip={() => startHighlightReplay(true)}
            onDone={exitHighlightReplay}
          />
        ) : null}

        {/* Victory Overlay (Crown Safely Landed on Pedestal!) */}
        {showVictoryModal ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060911]/68 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-amber-400/40 bg-[#0C111D]/96 p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-amber-300">
                Tower {String(hud.towerIndex).padStart(2, '0')} Cleared · Golden Crown Landed
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                {hud.towerName} Complete!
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

              {hud.clutchSaves > 0 ? (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-1 text-xs font-bold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {hud.clutchSaves} Slow-Mo Clutch Save{hud.clutchSaves > 1 ? 's' : ''}!
                  </span>
                </div>
              ) : null}

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-3 font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">SCORE</div>
                  <div className="mt-0.5 text-base font-bold text-cyan-300">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">MAX COMBO</div>
                  <div className="mt-0.5 text-base font-bold text-amber-300">{hud.maxCombo}×</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">FLOORS</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {hud.floorsCleared}/{hud.totalFloors}
                  </div>
                </div>
              </div>

              {hud.hasHighlight ? (
                <ReplayActionGrid
                  accent="cyan"
                  feedback={shareFeedback}
                  onReplay={() => startHighlightReplay(false)}
                  onShare={handleShareRun}
                  onSaveClip={() => startHighlightReplay(true)}
                  className="mt-4"
                />
              ) : null}

              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => loadRun('TOWERS', hud.towerIndex)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextTower}
                  className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  {hud.towerIndex >= STACK_TOWERS.length
                    ? 'Tower 01'
                    : `Next: Tower ${String(hud.towerIndex + 1).padStart(2, '0')}`}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Collapse Summary Overlay (Includes Replay & Save Clip for hilarious physics tumbles!) */}
        {showCollapseModal ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060911]/72 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-rose-400/35 bg-[#0C111D]/96 p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-rose-300">
                {hud.collapseReason || 'The Golden Crown Toppled!'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                Tower Collapsed!
              </h2>

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-3 font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">FLOORS</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {mode === 'ENDLESS'
                      ? hud.floorsCleared
                      : `${hud.floorsCleared}/${hud.totalFloors}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">MAX COMBO</div>
                  <div className="mt-0.5 text-base font-bold text-amber-300">{hud.maxCombo}×</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">SCORE</div>
                  <div className="mt-0.5 text-base font-bold text-cyan-300">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
              </div>

              {hud.clutchSaves > 0 ? (
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <Flame className="h-3.5 w-3.5" />
                  <span>
                    Survived {hud.clutchSaves} Clutch Save{hud.clutchSaves > 1 ? 's' : ''} this run
                  </span>
                </div>
              ) : null}

              {hud.hasHighlight ? (
                <ReplayActionGrid
                  accent="cyan"
                  feedback={shareFeedback}
                  replayLabel="Replay Crash"
                  onReplay={() => startHighlightReplay(false)}
                  onShare={handleShareRun}
                  onSaveClip={() => startHighlightReplay(true)}
                  className="mt-4"
                />
              ) : null}

              <div className="mt-3 flex gap-2.5">
                {mode === 'TOWERS' ? (
                  <button
                    type="button"
                    onClick={() => setShowTowers(true)}
                    className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-300 transition hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    Towers
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => loadRun(mode, hud.towerIndex)}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  <Zap className="h-4 w-4" />
                  <span>Snap Again</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Tower Selector Modal */}
        {showTowers ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/86 p-4">
            <div className="flex max-h-[84dvh] w-full max-w-xl flex-col rounded-2xl border border-white/12 bg-[#0C111D] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">
                    10 Demolition Towers
                  </h2>
                  <p className="text-xs text-slate-400">
                    {totalStars} / {maxStars} Stars · Best Score{' '}
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {profile.bestScore.toLocaleString()}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTowers(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 overflow-y-auto p-5">
                {STACK_TOWERS.map((t) => {
                  const earned = profile.starsByTower[t.index] || 0;
                  const active = mode === 'TOWERS' && hud.towerIndex === t.index;
                  return (
                    <button
                      key={t.index}
                      type="button"
                      onClick={() => {
                        setShowTowers(false);
                        setMode('TOWERS');
                        loadRun('TOWERS', t.index);
                      }}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-400/12'
                          : 'border-white/10 bg-slate-900/75 hover:border-white/25 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {String(t.index).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-0.5">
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
                      <span className="mt-1 text-sm font-bold text-white">{t.name}</span>
                      <span className="mt-0.5 text-[11px] text-slate-400">{t.subtitle}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Endless Record: <strong className="font-mono text-white">{profile.bestEndlessFloors} floors</strong>
                </span>
                <button
                  type="button"
                  onClick={() => handleModeChange('ENDLESS')}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                >
                  Play Endless
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
