import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Crosshair,
  Flame,
  Lock,
  Map as MapIcon,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useReplayShare } from '../hooks/useReplayShare';
import { ReplayActionGrid, ReplayControlBar } from './ReplayShareBar';
import {
  Arcade3DStage,
  Arcade3DStageHandle,
  CameraPresetId,
} from './Arcade3DStage';
import {
  AimPreviewPath,
  createRicochet3DAdapter,
  RICOCHET_CAMERA_PRESETS,
  worldToVault,
} from '../game/ricochet3DAdapter';
import {
  CalloutPopup,
  DifficultyMode,
  HeistMode,
  HeistPhase,
  PuckSkinId,
  PuckState,
  RicochetPlayerProfile,
  ShardParticle,
  ShockwaveRing,
  VaultDefinition,
  VaultWorldTheme,
  Vec2,
} from '../game/ricochetTypes';
import {
  getVaultForStage,
  HANDCRAFTED_VAULTS,
  PUCK_SKINS,
  VAULT_H,
  VAULT_PAD,
  VAULT_W,
  WORLD_THEMES,
  getSkinMeta,
} from '../game/ricochetVaults';
import { ricochetSound } from '../game/ricochetSound';
import {
  countTotalStars,
  getUnlockedSkinIds,
  loadRicochetProfile,
  recordDailyClearStreak,
  saveRicochetProfile,
} from '../game/ricochetProfile';
import {
  drawExpressivePuck,
  drawGoofyTarget,
  drawGravityMagnet,
  drawPinballBumper,
  drawPrismSplitter,
  drawVaultTableFrame2D,
  PuckMood,
} from '../game/ricochetCanvasArt';

interface RicochetHeistGameProps {
  onBackToHub: () => void;
}

const PUCK_SPEED = 780;
const PUCK_MAX_SPEED = 960;
const PUCK_RADIUS = 11.5;
const SUBSTEPS = 6;
const MAX_ACTIVE_PUCKS = 6;
const CONFETTI_COLORS = ['#38BDF8', '#F472B6', '#FDE047', '#34D399', '#C084FC', '#FB923C'];

function cloneVaultState(v: VaultDefinition): VaultDefinition {
  return {
    ...v,
    launcher: { ...v.launcher },
    walls: v.walls.map((item) => ({ ...item })),
    switches: v.switches.map((item) => ({ ...item })),
    portals: v.portals.map((item) => ({ ...item })),
    bumpers: v.bumpers.map((item) => ({ ...item })),
    splitters: v.splitters.map((item) => ({ ...item })),
    magnets: v.magnets.map((item) => ({ ...item })),
    targets: v.targets.map((item) => ({ ...item })),
    gems: v.gems.map((item) => ({ ...item })),
  };
}

interface ShotRecording {
  mode: HeistMode;
  vaultNum: number;
  seedLabel: string;
  vaultName: string;
  aimX: number;
  aimY: number;
  elapsedAtLaunch: number;
  vaultSnapshot: VaultDefinition;
  difficulty: DifficultyMode;
  wasOneShot: boolean;
  maxBank: number;
  earned: number;
  scoreAfter: number;
}

interface StarBreakdown {
  total: number;
  cleared: boolean;
  oneShot: boolean;
  allGems: boolean;
  gemLabel: string;
}

interface HudSnapshot {
  phase: HeistPhase;
  mode: HeistMode;
  vaultNum: number;
  vaultName: string;
  vaultSubtitle: string;
  worldTitle: string;
  seedLabel: string;
  pucksLeft: number;
  maxPucks: number;
  bouncesLeft: number;
  maxBounces: number;
  targetsLeft: number;
  totalTargets: number;
  gemsCollected: number;
  totalGems: number;
  score: number;
  bestScore: number;
  lastVaultEarned: number;
  oneShotClear: boolean;
  maxBankUsed: number;
  hasReplay: boolean;
  isReplaying: boolean;
  isSharedReplay: boolean;
  starsEarned: StarBreakdown;
  stamps: string[];
  newlyUnlockedSkinId: PuckSkinId | null;
}

function closestPointOnSeg(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return { x: x1, y: y1, t: 0 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { x: x1 + t * dx, y: y1 + t * dy, t };
}

function makePuck(
  id: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
  maxBounces: number,
  trailColor: string,
  fromSplitter = false
): PuckState {
  return {
    id,
    active: true,
    x,
    y,
    vx,
    vy,
    r: PUCK_RADIUS,
    bouncesLeft: maxBounces,
    bouncesUsed: 0,
    killsThisShot: 0,
    glassBrokenThisShot: 0,
    portalJumpsThisShot: 0,
    bumperHitsThisShot: 0,
    magnetCurvedThisShot: false,
    fromSplitter,
    trail: [{ x, y, color: trailColor }],
    portalCooldown: 0,
    bumperCooldown: 0,
    magnetDwell: 0,
  };
}

const WORLD_ORDER: VaultWorldTheme[] = [
  'MUSEUM',
  'PINBALL',
  'PRISM_LAB',
  'PENTHOUSE',
  'CRYSTAL_CITADEL',
  'OBSIDIAN_SANCTUM',
];

const VIEW_MODE_KEY = 'ricochet_heist_view_mode_v1';

function readInitialViewMode(): '3d' | '2d' {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {
    // ignore storage errors
  }
  return '3d';
}

export function RicochetHeistGame({ onBackToHub }: RicochetHeistGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<Arcade3DStageHandle | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [profile, setProfile] = useState<RicochetPlayerProfile>(() => loadRicochetProfile());
  const [mode, setMode] = useState<HeistMode>('CAMPAIGN');
  const [showAimGuide, setShowAimGuide] = useState<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [activeDrawer, setActiveDrawer] = useState<'NONE' | 'MAP' | 'SKINS'>('NONE');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(readInitialViewMode);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [webglFallback, setWebglFallback] = useState<boolean>(false);
  const [liveCallout, setLiveCallout] = useState<{ text: string; color: string; id: number } | null>(
    null
  );
  const [slowMoActive, setSlowMoActive] = useState<boolean>(false);
  const [fineAimActive, setFineAimActive] = useState<boolean>(false);

  const viewModeRef = useRef<'3d' | '2d'>(viewMode);
  viewModeRef.current = viewMode;
  const calloutSeqRef = useRef<number>(0);
  const calloutTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

  const {
    feedback: shareFeedback,
    isRecordingRef,
    startRecording,
    stopRecording: stopVideoRecorderIfActive,
    share: sharePayload,
  } = useReplayShare();
  const nextPuckIdRef = useRef<number>(1);

  const aimBridgeRef = useRef<{
    beginAt: (pt: Vec2) => void;
    moveAt: (pt: Vec2) => void;
    release: () => void;
    cancel: (showNotice: boolean) => void;
    computePreview: () => AimPreviewPath[];
  }>({
    beginAt: () => {},
    moveAt: () => {},
    release: () => {},
    cancel: () => {},
    computePreview: () => [],
  });

  const initialVault = getVaultForStage('CAMPAIGN', 1);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    phase: 'TITLE',
    mode: 'CAMPAIGN',
    vaultNum: 1,
    vaultName: initialVault.name,
    vaultSubtitle: initialVault.subtitle,
    worldTitle: WORLD_THEMES[initialVault.worldTheme].title,
    seedLabel: initialVault.seedLabel,
    pucksLeft: initialVault.maxPucks,
    maxPucks: initialVault.maxPucks,
    bouncesLeft: initialVault.maxBounces,
    maxBounces: initialVault.maxBounces,
    targetsLeft: initialVault.targets.length,
    totalTargets: initialVault.targets.length,
    gemsCollected: 0,
    totalGems: initialVault.gems.length,
    score: 0,
    bestScore: loadRicochetProfile().bestScore,
    lastVaultEarned: 0,
    oneShotClear: false,
    maxBankUsed: 0,
    hasReplay: false,
    isReplaying: false,
    isSharedReplay: false,
    starsEarned: { total: 0, cleared: false, oneShot: false, allGems: false, gemLabel: 'All Gems' },
    stamps: [],
    newlyUnlockedSkinId: null,
  }));

  // Mutable simulation state for 60fps canvas rendering without React re-render lag
  const simRef = useRef<{
    phase: HeistPhase;
    mode: HeistMode;
    difficulty: DifficultyMode;
    skinId: PuckSkinId;
    vaultNum: number;
    vault: VaultDefinition;
    pucksLeft: number;
    maxPucksForVault: number;
    maxBouncesForVault: number;
    pucksUsedThisVault: number;
    score: number;
    vaultStartScore: number;
    bestScore: number;
    maxBankThisVault: number;
    bumperHitsThisVault: number;
    splitUsedThisVault: boolean;
    magnetUsedThisVault: boolean;
    portalUsedThisVault: boolean;
    glassBrokenThisVault: number;
    showAimGuide: boolean;
    pucks: PuckState[];
    dragging: boolean;
    dragStart: Vec2;
    dragNow: Vec2;
    aimDir: Vec2;
    aimReady: boolean;
    shiftHeld: boolean;
    lastRawAngle: number | null;
    elapsed: number;
    slowMoFactor: number;
    slowMoFocus: Vec2 | null;
    slowMoTriggered: boolean;
    pendingEndPhase: HeistPhase | null;
    pendingEndTimer: number;
    lastShot: ShotRecording | null;
    isReplaying: boolean;
    isSharedReplay: boolean;
    replayReturnPhase: HeistPhase;
    replayPostVault: VaultDefinition | null;
    lastStars: StarBreakdown;
    lastStamps: string[];
    newlyUnlockedSkinId: PuckSkinId | null;
    shakeTime: number;
    shakeMag: number;
    hitStop: number;
    particles: ShardParticle[];
    shockwaves: ShockwaveRing[];
    popups: CalloutPopup[];
    scale: number;
    offsetX: number;
    offsetY: number;
  }>({
    phase: 'TITLE',
    mode: 'CAMPAIGN',
    difficulty: profile.difficulty,
    skinId: profile.selectedSkin,
    vaultNum: 1,
    vault: initialVault,
    pucksLeft: initialVault.maxPucks + (profile.difficulty === 'CHILL' ? 1 : 0),
    maxPucksForVault: initialVault.maxPucks + (profile.difficulty === 'CHILL' ? 1 : 0),
    maxBouncesForVault: initialVault.maxBounces + (profile.difficulty === 'CHILL' ? 2 : 0),
    pucksUsedThisVault: 0,
    score: 0,
    vaultStartScore: 0,
    bestScore: profile.bestScore,
    maxBankThisVault: 0,
    bumperHitsThisVault: 0,
    splitUsedThisVault: false,
    magnetUsedThisVault: false,
    portalUsedThisVault: false,
    glassBrokenThisVault: 0,
    showAimGuide: true,
    pucks: [],
    dragging: false,
    dragStart: { x: 0, y: 0 },
    dragNow: { x: 0, y: 0 },
    aimDir: { x: 0.7, y: -0.7 },
    aimReady: false,
    shiftHeld: false,
    lastRawAngle: null,
    elapsed: 0,
    slowMoFactor: 1,
    slowMoFocus: null,
    slowMoTriggered: false,
    pendingEndPhase: null,
    pendingEndTimer: 0,
    lastShot: null,
    isReplaying: false,
    isSharedReplay: false,
    replayReturnPhase: 'VAULT_CLEAR',
    replayPostVault: null,
    lastStars: { total: 0, cleared: false, oneShot: false, allGems: false, gemLabel: 'All Gems' },
    lastStamps: [],
    newlyUnlockedSkinId: null,
    shakeTime: 0,
    shakeMag: 0,
    hitStop: 0,
    particles: [],
    shockwaves: [],
    popups: [],
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const adapter3D = useMemo(
    () =>
      createRicochet3DAdapter({
        getSim: () => simRef.current,
        getAimPreviewPaths: () => aimBridgeRef.current.computePreview(),
      }),
    []
  );

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFallback(true);
    setViewMode('2d');
  }, []);

  const cycleCameraPreset = useCallback(() => {
    const order: CameraPresetId[] = ['iso', 'drama', 'top'];
    setCameraPreset((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  }, []);

  const toggleViewMode = useCallback(() => {
    if (webglFallback) return;
    setViewMode((prev) => (prev === '3d' ? '2d' : '3d'));
  }, [webglFallback]);

  const handleStagePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      aimBridgeRef.current.cancel(true);
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const hit = stageRef.current?.screenToPlane(e.clientX, e.clientY, 0.26);
    if (!hit) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    aimBridgeRef.current.beginAt(worldToVault(hit.x, hit.z));
  }, []);

  const handleStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!simRef.current.dragging) return;
    const hit = stageRef.current?.screenToPlane(e.clientX, e.clientY, 0.26);
    if (!hit) return;
    aimBridgeRef.current.moveAt(worldToVault(hit.x, hit.z));
  }, []);

  const handleStagePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!simRef.current.dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    aimBridgeRef.current.release();
  }, []);

  const handleStagePointerCancel = useCallback(() => {
    aimBridgeRef.current.cancel(false);
  }, []);

  const handleStageContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    aimBridgeRef.current.cancel(true);
  }, []);

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const aliveCount = s.vault.targets.filter((t) => t.alive).length;
    const activePuck = s.pucks.find((pk) => pk.active);
    const gemsCollected = s.vault.gems.filter((g) => g.collected).length;
    setHud({
      phase: s.phase,
      mode: s.mode,
      vaultNum: s.vaultNum,
      vaultName: s.vault.name,
      vaultSubtitle: s.vault.subtitle,
      worldTitle: WORLD_THEMES[s.vault.worldTheme].title,
      seedLabel: s.vault.seedLabel,
      pucksLeft: s.pucksLeft,
      maxPucks: s.maxPucksForVault,
      bouncesLeft: activePuck ? activePuck.bouncesLeft : s.maxBouncesForVault,
      maxBounces: s.maxBouncesForVault,
      targetsLeft: aliveCount,
      totalTargets: s.vault.targets.length,
      gemsCollected,
      totalGems: s.vault.gems.length,
      score: s.score,
      bestScore: s.bestScore,
      lastVaultEarned: Math.max(0, s.score - s.vaultStartScore),
      oneShotClear: s.pucksUsedThisVault <= 1,
      maxBankUsed: s.maxBankThisVault,
      hasReplay: Boolean(s.lastShot),
      isReplaying: s.isReplaying,
      isSharedReplay: s.isSharedReplay,
      starsEarned: s.lastStars,
      stamps: s.lastStamps,
      newlyUnlockedSkinId: s.newlyUnlockedSkinId,
    });
  }, []);

  const loadVault = useCallback(
    (
      nextMode: HeistMode,
      nextVaultNum: number,
      resetScore: boolean,
      startImmediately: boolean,
      overrideDifficulty?: DifficultyMode
    ) => {
      stopVideoRecorderIfActive();
      const s = simRef.current;
      const diff = overrideDifficulty ?? s.difficulty;
      const v = getVaultForStage(nextMode, nextVaultNum);
      const bonusPucks = diff === 'CHILL' ? 1 : 0;
      const bonusBounces = diff === 'CHILL' ? 2 : 0;

      s.mode = nextMode;
      s.difficulty = diff;
      s.vaultNum = nextVaultNum;
      s.vault = v;
      s.maxPucksForVault = v.maxPucks + bonusPucks;
      s.maxBouncesForVault = v.maxBounces + bonusBounces;
      s.pucksLeft = s.maxPucksForVault;
      s.pucksUsedThisVault = 0;
      s.maxBankThisVault = 0;
      s.bumperHitsThisVault = 0;
      s.splitUsedThisVault = false;
      s.magnetUsedThisVault = false;
      s.portalUsedThisVault = false;
      s.glassBrokenThisVault = 0;
      s.isReplaying = false;
      s.isSharedReplay = false;
      s.pendingEndPhase = null;
      s.pendingEndTimer = 0;
      s.lastShot = null;
      s.replayPostVault = null;
      s.newlyUnlockedSkinId = null;
      s.lastStamps = [];
      if (resetScore) {
        s.score = 0;
      }
      s.vaultStartScore = s.score;
      s.pucks = [];
      s.dragging = false;
      s.aimReady = false;
      s.lastRawAngle = null;
      s.slowMoFactor = 1;
      s.slowMoFocus = null;
      s.slowMoTriggered = false;
      s.particles = [];
      s.shockwaves = [];
      s.popups = [];
      s.phase = startImmediately ? 'AIMING' : 'TITLE';
      syncHud();
    },
    [stopVideoRecorderIfActive, syncHud]
  );

  useEffect(() => {
    simRef.current.showAimGuide = showAimGuide;
  }, [showAimGuide]);

  useEffect(() => {
    ricochetSound.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    simRef.current.skinId = profile.selectedSkin;
    simRef.current.difficulty = profile.difficulty;
  }, [profile.selectedSkin, profile.difficulty]);

  const handleModeSwitch = (nextMode: HeistMode) => {
    setMode(nextMode);
    setActiveDrawer('NONE');
    loadVault(nextMode, 1, true, true);
  };

  const handleDifficultyChange = (nextDiff: DifficultyMode) => {
    const updated: RicochetPlayerProfile = { ...profileRef.current, difficulty: nextDiff };
    setProfile(updated);
    saveRicochetProfile(updated);
    const s = simRef.current;
    s.difficulty = nextDiff;
    if (s.phase === 'AIMING' && s.pucksUsedThisVault === 0) {
      loadVault(s.mode, s.vaultNum, false, true, nextDiff);
    } else if (s.phase === 'TITLE') {
      loadVault(s.mode, s.vaultNum, false, false, nextDiff);
    }
  };

  const handleEquipSkin = (skinId: PuckSkinId) => {
    const totalStars = countTotalStars(profileRef.current.starsByVault);
    const skin = getSkinMeta(skinId);
    if (totalStars < skin.starsRequired) return;
    ricochetSound.playSkinSelect();
    const updated: RicochetPlayerProfile = { ...profileRef.current, selectedSkin: skinId };
    setProfile(updated);
    saveRicochetProfile(updated);
    simRef.current.skinId = skinId;
    if (simRef.current.newlyUnlockedSkinId === skinId) {
      simRef.current.newlyUnlockedSkinId = null;
      syncHud();
    }
  };

  const handleSelectVaultFromMap = (vaultIndex: number) => {
    setMode('CAMPAIGN');
    setActiveDrawer('NONE');
    loadVault('CAMPAIGN', vaultIndex, false, true);
  };

  const handleStartHeist = () => {
    loadVault(simRef.current.mode, simRef.current.vaultNum, false, true);
  };

  const handleRetryVault = useCallback(() => {
    const s = simRef.current;
    s.score = s.vaultStartScore;
    loadVault(s.mode, s.vaultNum, false, true);
  }, [loadVault]);

  const handleNextVault = useCallback(() => {
    const s = simRef.current;
    loadVault(s.mode, s.vaultNum + 1, false, true);
  }, [loadVault]);

  const startShotReplay = useCallback(
    (recordClip = false) => {
      const s = simRef.current;
      const shot = s.lastShot;
      if (!shot) return;

      stopVideoRecorderIfActive();

      if (!s.isReplaying) {
        s.replayReturnPhase = s.phase;
        s.replayPostVault = cloneVaultState(s.vault);
      }

      s.vault = cloneVaultState(shot.vaultSnapshot);
      s.elapsed = shot.elapsedAtLaunch;
      s.isReplaying = true;
      s.pendingEndPhase = null;
      s.pendingEndTimer = 0;
      s.slowMoFactor = 1;
      s.slowMoFocus = null;
      s.slowMoTriggered = false;
      s.particles = [];
      s.shockwaves = [];
      s.popups = [];

      if (recordClip) {
        const activeCanvas =
          viewModeRef.current === '3d' ? stageRef.current?.getCanvas() ?? null : canvasRef.current;
        startRecording(
          activeCanvas,
          `ricochet-heist-vault-${String(shot.vaultNum).padStart(2, '0')}.webm`,
          ricochetSound.getAudioStream()
        );
      }

      const skin = getSkinMeta(s.skinId);
      const maxBounces = shot.vaultSnapshot.maxBounces + (shot.difficulty === 'CHILL' ? 2 : 0);
      s.pucks = [
        makePuck(
          nextPuckIdRef.current++,
          s.vault.launcher.x,
          s.vault.launcher.y,
          shot.aimX * PUCK_SPEED,
          shot.aimY * PUCK_SPEED,
          maxBounces,
          skin.accentColor
        ),
      ];
      s.phase = 'IN_FLIGHT';
      ricochetSound.playLaunch();
      syncHud();
    },
    [startRecording, stopVideoRecorderIfActive, syncHud]
  );

  const exitReplay = useCallback(() => {
    stopVideoRecorderIfActive();
    const s = simRef.current;
    if (!s.isReplaying) return;
    s.isReplaying = false;
    s.slowMoFocus = null;
    s.slowMoFactor = 1;
    s.pendingEndPhase = null;
    s.pendingEndTimer = 0;
    s.pucks = [];
    if (s.isSharedReplay) {
      s.isSharedReplay = false;
      loadVault(s.mode, s.vaultNum, true, true);
      return;
    }
    if (s.replayPostVault) {
      s.vault = cloneVaultState(s.replayPostVault);
    }
    s.phase = s.replayReturnPhase;
    syncHud();
  }, [loadVault, stopVideoRecorderIfActive, syncHud]);

  const handleShareShot = useCallback(async () => {
    const shot = simRef.current.lastShot;
    if (!shot) return;

    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const shareUrl = `${baseUrl}#/ricochet-heist?rm=${shot.mode}&rv=${shot.vaultNum}&ax=${shot.aimX.toFixed(4)}&ay=${shot.aimY.toFixed(4)}&rt=${shot.elapsedAtLaunch.toFixed(3)}&df=${shot.difficulty}`;
    const tag = shot.wasOneShot ? '1-Shot Heist' : 'Vault Cracked';
    const bankText = shot.maxBank >= 2 ? ` · Bank ×${shot.maxBank}` : '';
    const clipboardText = `Ricochet Heist — ${shot.vaultName} (${shot.seedLabel}) · ${tag}${bankText} · ${shot.scoreAfter.toLocaleString()} pts\nWatch my shot: ${shareUrl}`;

    await sharePayload({
      title: `Ricochet Heist — ${shot.vaultName}`,
      text: `Watch my ${tag}${bankText} on ${shot.vaultName}!`,
      url: shareUrl,
      clipboardText,
    });
  }, [sharePayload]);

  // Auto-load & play shared shot replay links
  useEffect(() => {
    const rawHash = window.location.hash || '';
    const qIdx = rawHash.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(rawHash.slice(qIdx + 1));
    const ax = parseFloat(params.get('ax') || '');
    const ay = parseFloat(params.get('ay') || '');
    const rv = parseInt(params.get('rv') || '', 10);
    const rt = parseFloat(params.get('rt') || '0');
    const rm = params.get('rm') === 'DAILY' ? 'DAILY' : 'CAMPAIGN';
    const df: DifficultyMode = params.get('df') === 'CHILL' ? 'CHILL' : 'STANDARD';

    if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(rv) || rv < 1) return;
    const len = Math.hypot(ax, ay);
    if (len < 0.01) return;

    const nx = ax / len;
    const ny = ay / len;
    const v = getVaultForStage(rm, rv);
    setMode(rm);

    const s = simRef.current;
    s.mode = rm;
    s.difficulty = df;
    s.vaultNum = rv;
    s.vault = cloneVaultState(v);
    s.maxPucksForVault = v.maxPucks + (df === 'CHILL' ? 1 : 0);
    s.maxBouncesForVault = v.maxBounces + (df === 'CHILL' ? 2 : 0);
    s.pucksLeft = s.maxPucksForVault;
    s.pucksUsedThisVault = 1;
    s.score = 0;
    s.vaultStartScore = 0;
    s.isSharedReplay = true;
    s.lastShot = {
      mode: rm,
      vaultNum: rv,
      seedLabel: v.seedLabel,
      vaultName: v.name,
      aimX: nx,
      aimY: ny,
      elapsedAtLaunch: Number.isFinite(rt) ? rt : 0,
      vaultSnapshot: cloneVaultState(v),
      difficulty: df,
      wasOneShot: true,
      maxBank: 1,
      earned: 0,
      scoreAfter: 0,
    };

    const timer = window.setTimeout(() => {
      startShotReplay(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [startShotReplay]);

  // Main Canvas Simulation, Input & Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spawnShards = (
      x: number,
      y: number,
      color: string,
      count: number,
      speedMax = 260,
      shape: ShardParticle['shape'] = 'TRI'
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * speedMax;
        s.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: shape === 'CONFETTI' ? 4 + Math.random() * 4.5 : 3 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          color:
            shape === 'CONFETTI'
              ? CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)]
              : color,
          life: 1,
          decay: 1.15 + Math.random() * 1.1,
          shape,
        });
      }
    };

    const spawnRing = (x: number, y: number, color: string, maxR = 72, lineWidth = 2.6) => {
      simRef.current.shockwaves.push({ x, y, r: 8, maxR, color, lineWidth, life: 1 });
    };

    const spawnPopup = (x: number, y: number, text: string, color: string, scale = 1) => {
      simRef.current.popups.push({ x, y, vy: -42, text, color, life: 1.08, scale });
      if (viewModeRef.current === '3d') {
        const nextId = ++calloutSeqRef.current;
        setLiveCallout({ text, color, id: nextId });
        if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
        calloutTimerRef.current = window.setTimeout(() => {
          setLiveCallout((cur) => (cur && cur.id === nextId ? null : cur));
        }, 1250);
      }
    };

    const computeLayout = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = container.clientWidth || 960;
      const ch = container.clientHeight || 600;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min((cw - 16) / VAULT_W, (ch - 16) / VAULT_H);
      const offsetX = (cw - VAULT_W * scale) * 0.5;
      const offsetY = (ch - VAULT_H * scale) * 0.5;
      simRef.current.scale = scale;
      simRef.current.offsetX = offsetX;
      simRef.current.offsetY = offsetY;
      return { cw, ch, scale, offsetX, offsetY };
    };

    const clientToVault = (clientX: number, clientY: number): Vec2 => {
      const rect = canvas.getBoundingClientRect();
      const s = simRef.current;
      return {
        x: (clientX - rect.left - s.offsetX) / s.scale,
        y: (clientY - rect.top - s.offsetY) / s.scale,
      };
    };

    // Fast curved mini-simulation for the laser aim guide!
    // Accurately previews mirrors, glass piercing, portals, pinball bumpers, magnet curves, and prism splits!
    const computeAimPreviewPaths = (
      startX: number,
      startY: number,
      dirX: number,
      dirY: number,
      maxPreviewBounces: number
    ): { points: Vec2[]; color: string }[] => {
      const s = simRef.current;
      const paths: { points: Vec2[]; color: string }[] = [];

      const traceRay = (
        ox: number,
        oy: number,
        ivx: number,
        ivy: number,
        remainingBounces: number,
        maxSteps: number,
        allowSplit: boolean,
        color: string
      ) => {
        const pts: Vec2[] = [{ x: ox, y: oy }];
        let x = ox;
        let y = oy;
        let vx = ivx;
        let vy = ivy;
        let bounces = 0;
        let portalCd = 0;
        let bumperCd = 0;
        let magnetDwell = 0;
        const stepDt = 0.008;

        for (let step = 0; step < maxSteps; step++) {
          if (portalCd > 0) portalCd -= stepDt;
          if (bumperCd > 0) bumperCd -= stepDt;

          // Gravity magnet curve
          let inMagnet = false;
          for (const mg of s.vault.magnets) {
            const mdx = mg.x - x;
            const mdy = mg.y - y;
            const md = Math.hypot(mdx, mdy);
            if (md < mg.pullRadius && md > mg.r + PUCK_RADIUS + 4 && magnetDwell < 0.72) {
              inMagnet = true;
              const pull = (1 - md / mg.pullRadius) * mg.strength;
              vx += (mdx / md) * pull * stepDt;
              vy += (mdy / md) * pull * stepDt;
              const spd = Math.hypot(vx, vy) || PUCK_SPEED;
              vx = (vx / spd) * PUCK_SPEED;
              vy = (vy / spd) * PUCK_SPEED;
            }
          }
          magnetDwell = inMagnet ? magnetDwell + stepDt : Math.max(0, magnetDwell - stepDt * 2);

          x += vx * stepDt;
          y += vy * stepDt;

          // Portal preview jump
          if (portalCd <= 0) {
            let jumped = false;
            for (const port of s.vault.portals) {
              if (Math.hypot(x - port.x, y - port.y) < port.r * 0.9) {
                const exit = s.vault.portals.find((o) => o.id === port.pairId);
                if (exit) {
                  pts.push({ x: port.x, y: port.y });
                  paths.push({ points: [...pts], color });
                  pts.length = 0;
                  const spd = Math.hypot(vx, vy) || PUCK_SPEED;
                  x = exit.x + (vx / spd) * (exit.r + PUCK_RADIUS + 3);
                  y = exit.y + (vy / spd) * (exit.r + PUCK_RADIUS + 3);
                  pts.push({ x, y });
                  portalCd = 0.24;
                  jumped = true;
                  break;
                }
              }
            }
            if (jumped) continue;
          }

          // Prism Splitter fork preview!
          if (allowSplit) {
            let didSplit = false;
            for (const sp of s.vault.splitters) {
              if (sp.used) continue;
              if (Math.hypot(x - sp.x, y - sp.y) < sp.r + PUCK_RADIUS * 0.7) {
                pts.push({ x: sp.x, y: sp.y });
                const baseAng = Math.atan2(vy, vx);
                const spd = Math.hypot(vx, vy) || PUCK_SPEED;
                const spread = 0.31; // ~18 degrees
                const a1 = baseAng - spread;
                const a2 = baseAng + spread;
                traceRay(
                  sp.x + Math.cos(a1) * (sp.r + 6),
                  sp.y + Math.sin(a1) * (sp.r + 6),
                  Math.cos(a1) * spd,
                  Math.sin(a1) * spd,
                  Math.max(1, remainingBounces - bounces),
                  Math.max(36, Math.floor((maxSteps - step) * 0.7)),
                  false,
                  '#E879F9'
                );
                traceRay(
                  sp.x + Math.cos(a2) * (sp.r + 6),
                  sp.y + Math.sin(a2) * (sp.r + 6),
                  Math.cos(a2) * spd,
                  Math.sin(a2) * spd,
                  Math.max(1, remainingBounces - bounces),
                  Math.max(36, Math.floor((maxSteps - step) * 0.7)),
                  false,
                  '#38BDF8'
                );
                didSplit = true;
                break;
              }
            }
            if (didSplit) break;
          }

          // Pinball Bumper bounce preview
          if (bumperCd <= 0) {
            for (const bp of s.vault.bumpers) {
              const bdx = x - bp.x;
              const bdy = y - bp.y;
              const bd = Math.hypot(bdx, bdy);
              if (bd < bp.r + PUCK_RADIUS) {
                const nx = bd > 1e-4 ? bdx / bd : 1;
                const ny = bd > 1e-4 ? bdy / bd : 0;
                x = bp.x + nx * (bp.r + PUCK_RADIUS + 1);
                y = bp.y + ny * (bp.r + PUCK_RADIUS + 1);
                const spd = Math.hypot(vx, vy) || PUCK_SPEED;
                const vn = vx * nx + vy * ny;
                vx = vx - 2 * Math.min(0, vn) * nx + nx * 120;
                vy = vy - 2 * Math.min(0, vn) * ny + ny * 120;
                const nSpd = Math.hypot(vx, vy) || spd;
                vx = (vx / nSpd) * spd;
                vy = (vy / nSpd) * spd;
                bumperCd = 0.08;
                pts.push({ x, y });
              }
            }
          }

          // Wall reflection preview
          let stopped = false;
          for (const wall of s.vault.walls) {
            if (wall.kind === 'GLASS' && wall.broken) continue;
            if (wall.kind === 'LASER_GATE' && wall.active === false) continue;
            const cp = closestPointOnSeg(x, y, wall.x1, wall.y1, wall.x2, wall.y2);
            const dx = x - cp.x;
            const dy = y - cp.y;
            const dist = Math.hypot(dx, dy);
            if (dist < PUCK_RADIUS) {
              if (wall.kind === 'GLASS') {
                continue; // pierces straight through!
              }
              if (wall.kind === 'LASER_GATE') {
                pts.push({ x: cp.x, y: cp.y });
                stopped = true;
                break;
              }
              const nx = dist > 1e-5 ? dx / dist : 0;
              const ny = dist > 1e-5 ? dy / dist : -1;
              x = cp.x + nx * (PUCK_RADIUS + 0.6);
              y = cp.y + ny * (PUCK_RADIUS + 0.6);
              const vn = vx * nx + vy * ny;
              if (vn < 0) {
                vx -= 2 * vn * nx;
                vy -= 2 * vn * ny;
                bounces += 1;
                pts.push({ x, y });
                if (bounces >= remainingBounces) {
                  stopped = true;
                  break;
                }
              }
            }
          }

          if (step % 2 === 0) pts.push({ x, y });
          if (stopped) break;
        }

        if (pts.length > 1) {
          paths.push({ points: pts, color });
        }
      };

      traceRay(
        startX,
        startY,
        dirX * PUCK_SPEED,
        dirY * PUCK_SPEED,
        maxPreviewBounces,
        150,
        true,
        '#00F0FF'
      );
      return paths;
    };

    const launchPuck = () => {
      const s = simRef.current;
      if (s.phase !== 'AIMING' || !s.aimReady || s.pucksLeft <= 0) return;

      s.lastShot = {
        mode: s.mode,
        vaultNum: s.vaultNum,
        seedLabel: s.vault.seedLabel,
        vaultName: s.vault.name,
        aimX: s.aimDir.x,
        aimY: s.aimDir.y,
        elapsedAtLaunch: s.elapsed,
        vaultSnapshot: cloneVaultState(s.vault),
        difficulty: s.difficulty,
        wasOneShot: s.pucksUsedThisVault === 0,
        maxBank: 0,
        earned: 0,
        scoreAfter: s.score,
      };
      s.isReplaying = false;
      s.isSharedReplay = false;
      s.pendingEndPhase = null;
      s.pendingEndTimer = 0;

      s.pucksLeft -= 1;
      s.pucksUsedThisVault += 1;

      const skin = getSkinMeta(s.skinId);
      s.pucks = [
        makePuck(
          nextPuckIdRef.current++,
          s.vault.launcher.x,
          s.vault.launcher.y,
          s.aimDir.x * PUCK_SPEED,
          s.aimDir.y * PUCK_SPEED,
          s.maxBouncesForVault,
          skin.accentColor
        ),
      ];
      s.phase = 'IN_FLIGHT';
      s.dragging = false;
      s.aimReady = false;
      s.lastRawAngle = null;
      s.slowMoFactor = 1;
      s.slowMoFocus = null;
      s.slowMoTriggered = false;

      ricochetSound.playLaunch();
      spawnShards(s.vault.launcher.x, s.vault.launcher.y, skin.accentColor, 12, 220, 'STAR');
      spawnRing(s.vault.launcher.x, s.vault.launcher.y, skin.accentColor, 44, 2.2);
      syncHud();
    };

    const cancelAim = (showNotice: boolean) => {
      const s = simRef.current;
      if (!s.dragging) return;
      s.dragging = false;
      s.aimReady = false;
      s.lastRawAngle = null;
      if (showNotice) {
        spawnPopup(s.vault.launcher.x, s.vault.launcher.y - 26, 'AIM CANCELLED', '#94A3B8', 0.9);
      }
    };

    const beginAimAt = (pt: Vec2) => {
      const s = simRef.current;
      if (s.phase !== 'AIMING') return;
      s.dragging = true;
      s.dragStart = pt;
      s.dragNow = pt;
      s.aimReady = false;
      s.lastRawAngle = null;
    };

    const moveAimAt = (pt: Vec2) => {
      const s = simRef.current;
      if (!s.dragging || s.phase !== 'AIMING') return;
      s.dragNow = pt;
      const pullX = s.dragStart.x - pt.x;
      const pullY = s.dragStart.y - pt.y;
      const dist = Math.hypot(pullX, pullY);
      if (dist > 14) {
        const rawAngle = Math.atan2(pullY, pullX);
        if (s.shiftHeld && s.lastRawAngle !== null) {
          let delta = rawAngle - s.lastRawAngle;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          const cur = Math.atan2(s.aimDir.y, s.aimDir.x);
          const next = cur + delta * 0.3;
          s.aimDir = { x: Math.cos(next), y: Math.sin(next) };
        } else {
          s.aimDir = { x: pullX / dist, y: pullY / dist };
        }
        s.lastRawAngle = rawAngle;
        s.aimReady = true;
      } else {
        s.aimReady = false;
      }
    };

    const releaseAim = () => {
      const s = simRef.current;
      if (!s.dragging) return;
      if (s.aimReady) {
        launchPuck();
      } else {
        cancelAim(false);
      }
    };

    aimBridgeRef.current = {
      beginAt: beginAimAt,
      moveAt: moveAimAt,
      release: releaseAim,
      cancel: cancelAim,
      computePreview: () => {
        const s = simRef.current;
        const maxBounces = s.difficulty === 'CHILL' ? 4 : 3;
        return computeAimPreviewPaths(
          s.vault.launcher.x,
          s.vault.launcher.y,
          s.aimDir.x,
          s.aimDir.y,
          maxBounces
        );
      },
    };

    const onPointerDown = (e: PointerEvent) => {
      const s = simRef.current;
      if (e.button === 2) {
        cancelAim(true);
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (s.phase !== 'AIMING') return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      beginAimAt(clientToVault(e.clientX, e.clientY));
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!simRef.current.dragging || simRef.current.phase !== 'AIMING') return;
      moveAimAt(clientToVault(e.clientX, e.clientY));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!simRef.current.dragging) return;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      releaseAim();
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      cancelAim(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.key === 'Shift') {
        s.shiftHeld = true;
        setFineAimActive(true);
      }
      if (e.code === 'Escape') {
        if (s.dragging) cancelAim(true);
        else setActiveDrawer('NONE');
      } else if (e.code === 'KeyG') {
        setShowAimGuide((prev) => !prev);
      } else if (e.code === 'KeyV') {
        toggleViewMode();
      } else if (e.code === 'KeyC' && viewModeRef.current === '3d') {
        cycleCameraPreset();
      } else if (e.code === 'KeyR' && s.phase !== 'TITLE') {
        handleRetryVault();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (s.phase === 'TITLE') {
          e.preventDefault();
          loadVault(s.mode, s.vaultNum, false, true);
        } else if (s.phase === 'VAULT_CLEAR') {
          e.preventDefault();
          handleNextVault();
        } else if (s.phase === 'VAULT_FAILED') {
          e.preventDefault();
          handleRetryVault();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        simRef.current.shiftHeld = false;
        setFineAimActive(false);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', () => cancelAim(false));
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const finalizeVaultClear = () => {
      const s = simRef.current;
      const curProf = profileRef.current;

      const oneShot = s.pucksUsedThisVault === 1;
      const hasGems = s.vault.gems.length > 0;
      const allGems = hasGems
        ? s.vault.gems.every((g) => g.collected)
        : s.maxBankThisVault >= 2;
      const totalStarsThisVault = 1 + (oneShot ? 1 : 0) + (allGems ? 1 : 0);

      s.lastStars = {
        total: totalStarsThisVault,
        cleared: true,
        oneShot,
        allGems,
        gemLabel: hasGems ? 'All Gems' : '2× Bank',
      };

      // Build joyful Trick-Shot Stamps
      const stamps: string[] = [];
      if (oneShot) stamps.push('1-Shot Heist');
      if (s.maxBankThisVault >= 4) stamps.push(`Impossible Bank ×${s.maxBankThisVault}`);
      else if (s.maxBankThisVault >= 2) stamps.push(`Bank Master ×${s.maxBankThisVault}`);
      if (s.bumperHitsThisVault >= 2) stamps.push('Pinball Wizard');
      if (s.splitUsedThisVault) stamps.push('Twin Prism');
      if (s.magnetUsedThisVault) stamps.push('Curve Master');
      if (s.portalUsedThisVault) stamps.push('Portal Sniper');
      if (s.glassBrokenThisVault >= 1) stamps.push('Glass Cannon');
      if (!s.showAimGuide) stamps.push('No-Look Legend');
      s.lastStamps = stamps.slice(0, 4);

      // Persist profile (stars, best score, daily streak, newly unlocked skins!)
      const prevTotalStars = countTotalStars(curProf.starsByVault);
      const prevUnlocked = new Set(getUnlockedSkinIds(prevTotalStars));

      let nextProfile: RicochetPlayerProfile = {
        ...curProf,
        bestScore: Math.max(curProf.bestScore, s.score),
        starsByVault: { ...curProf.starsByVault },
      };

      if (s.mode === 'CAMPAIGN') {
        const existing = nextProfile.starsByVault[s.vaultNum] || 0;
        nextProfile.starsByVault[s.vaultNum] = Math.max(existing, totalStarsThisVault);
      } else {
        nextProfile = recordDailyClearStreak(nextProfile);
        // Also award daily clear bonus star credit toward vault #0 if not yet 3
        const dailyBonusKey = 1000 + s.vaultNum;
        nextProfile.starsByVault[dailyBonusKey] = Math.max(
          nextProfile.starsByVault[dailyBonusKey] || 0,
          totalStarsThisVault
        );
      }

      const nextTotalStars = countTotalStars(nextProfile.starsByVault);
      const nextUnlocked = getUnlockedSkinIds(nextTotalStars);
      const newlyUnlocked = nextUnlocked.find((id) => !prevUnlocked.has(id)) || null;
      s.newlyUnlockedSkinId = newlyUnlocked;
      s.bestScore = nextProfile.bestScore;

      saveRicochetProfile(nextProfile);
      setProfile(nextProfile);
    };

    const stepSimulation = (rawDt: number) => {
      const s = simRef.current;
      if (s.hitStop > 0) {
        s.hitStop = Math.max(0, s.hitStop - rawDt);
        return;
      }

      // Ultra-dramatic Bullet-Cam slow-mo (0.08x on final approach, 0.22x lingering shatter)
      const targetSlowMo =
        s.pendingEndPhase === 'VAULT_CLEAR' ? 0.22 : s.slowMoFocus ? 0.08 : 1.0;
      const easeRate = targetSlowMo < s.slowMoFactor ? 20 : 10;
      s.slowMoFactor += (targetSlowMo - s.slowMoFactor) * Math.min(1, rawDt * easeRate);
      const dt = rawDt * s.slowMoFactor;
      s.elapsed += dt;

      if (s.pendingEndPhase) {
        s.pendingEndTimer -= rawDt;
        if (s.pendingEndTimer <= 0) {
          const nextPhase = s.pendingEndPhase;
          s.pendingEndPhase = null;
          s.slowMoFocus = null;
          s.slowMoFactor = 1;
          stopVideoRecorderIfActive();
          if (s.isReplaying) {
            if (s.isSharedReplay) {
              syncHud();
            } else {
              s.isReplaying = false;
              if (s.replayPostVault) s.vault = cloneVaultState(s.replayPostVault);
              s.phase = s.replayReturnPhase;
              syncHud();
            }
          } else {
            s.phase = nextPhase;
            if (nextPhase === 'VAULT_CLEAR') {
              ricochetSound.playVaultClear();
            } else if (nextPhase === 'VAULT_FAILED') {
              ricochetSound.playVaultFail();
            }
            syncHud();
          }
        }
      }

      if (s.shakeTime > 0) {
        s.shakeTime = Math.max(0, s.shakeTime - rawDt);
        s.shakeMag *= Math.pow(0.04, rawDt);
      }

      // Decay flashes & toy pulses
      for (const wall of s.vault.walls) {
        if (wall.flash && wall.flash > 0) wall.flash = Math.max(0, wall.flash - rawDt * 3.5);
      }
      for (const swItem of s.vault.switches) {
        if (swItem.pulse > 0) swItem.pulse = Math.max(0, swItem.pulse - rawDt * 2.5);
      }
      for (const bp of s.vault.bumpers) {
        if (bp.pulse > 0) bp.pulse = Math.max(0, bp.pulse - rawDt * 3.8);
      }
      for (const sp of s.vault.splitters) {
        if (sp.pulse > 0) sp.pulse = Math.max(0, sp.pulse - rawDt * 3.2);
      }
      for (const mg of s.vault.magnets) {
        if (mg.pulse > 0) mg.pulse = Math.max(0, mg.pulse - rawDt * 3.0);
      }

      // Update patrolling sentinel targets
      for (const t of s.vault.targets) {
        if (!t.alive) continue;
        if (t.patrolAxis && t.patrolRange && t.patrolSpeed) {
          const offset = Math.sin(s.elapsed * t.patrolSpeed + (t.patrolPhase || 0)) * t.patrolRange;
          if (t.patrolAxis === 'X') t.x = t.baseX + offset;
          else t.y = t.baseY + offset;
        }
      }

      // Update VFX particles, rings, popups
      const vfxDt = s.pendingEndPhase === 'VAULT_CLEAR' ? rawDt * 0.42 : rawDt;
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * vfxDt;
        p.y += p.vy * vfxDt;
        if (p.shape === 'CONFETTI') {
          p.vy += 120 * vfxDt; // playful confetti flutter
        }
        p.vx *= Math.pow(0.22, vfxDt);
        p.vy *= Math.pow(0.22, vfxDt);
        p.rot += p.vRot * vfxDt;
        p.life -= p.decay * vfxDt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const r = s.shockwaves[i];
        r.life -= vfxDt * 2.2;
        r.r += (r.maxR - r.r) * Math.min(1, vfxDt * 10);
        if (r.life <= 0) s.shockwaves.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const pop = s.popups[i];
        pop.y += pop.vy * rawDt;
        pop.life -= rawDt * 0.78;
        if (pop.life <= 0) s.popups.splice(i, 1);
      }

      // Multi-puck flight physics
      if (s.phase === 'IN_FLIGHT' && s.pucks.some((pk) => pk.active)) {
        // Automatic 0.08x Bullet-Cam slow-mo when only 1 target remains and ANY active puck closes in!
        const remaining = s.vault.targets.filter((t) => t.alive);
        if (remaining.length === 1) {
          const lastT = remaining[0];
          let triggerSlow = false;
          for (const pk of s.pucks) {
            if (!pk.active) continue;
            const toX = lastT.x - pk.x;
            const toY = lastT.y - pk.y;
            const dist = Math.hypot(toX, toY);
            const spd = Math.hypot(pk.vx, pk.vy) || 1;
            const align = (toX * pk.vx + toY * pk.vy) / (Math.max(1, dist) * spd);
            if (dist < 235 && align > 0.78) {
              triggerSlow = true;
              break;
            }
          }
          if (triggerSlow) {
            s.slowMoFocus = { x: lastT.x, y: lastT.y };
            if (!s.slowMoTriggered) {
              s.slowMoTriggered = true;
              ricochetSound.playSlowMoDrop();
            }
          } else {
            s.slowMoFocus = null;
          }
        } else {
          s.slowMoFocus = null;
        }

        const subDt = dt / SUBSTEPS;
        let vaultClearedNow = false;
        const skin = getSkinMeta(s.skinId);

        for (let step = 0; step < SUBSTEPS && !vaultClearedNow; step++) {
          const newlySpawned: PuckState[] = [];

          for (const p of s.pucks) {
            if (!p.active) continue;
            if (p.portalCooldown > 0) p.portalCooldown = Math.max(0, p.portalCooldown - subDt);
            if (p.bumperCooldown > 0) p.bumperCooldown = Math.max(0, p.bumperCooldown - subDt);

            // 0. Gravity / Magnet Orbs (smooth curve around corners)
            let insideMagnet = false;
            for (const mg of s.vault.magnets) {
              const mdx = mg.x - p.x;
              const mdy = mg.y - p.y;
              const md = Math.hypot(mdx, mdy);
              if (md < mg.pullRadius && md > mg.r + p.r + 3 && p.magnetDwell < 0.72) {
                insideMagnet = true;
                const pull = (1 - md / mg.pullRadius) * mg.strength;
                const prevSpd = Math.hypot(p.vx, p.vy) || PUCK_SPEED;
                p.vx += (mdx / md) * pull * subDt;
                p.vy += (mdy / md) * pull * subDt;
                const newSpd = Math.hypot(p.vx, p.vy) || prevSpd;
                p.vx = (p.vx / newSpd) * prevSpd;
                p.vy = (p.vy / newSpd) * prevSpd;
                mg.pulse = Math.max(mg.pulse, 0.55);
                if (!p.magnetCurvedThisShot) {
                  p.magnetCurvedThisShot = true;
                  s.magnetUsedThisVault = true;
                  ricochetSound.playMagnetBend();
                  spawnPopup(mg.x, mg.y - 26, 'CURVEBALL!', '#A5B4FC', 0.95);
                }
              } else if (md <= mg.r + p.r) {
                // Elastic bounce off solid magnet core
                const nx = md > 1e-4 ? -mdx / md : 1;
                const ny = md > 1e-4 ? -mdy / md : 0;
                p.x = mg.x + nx * (mg.r + p.r + 1);
                p.y = mg.y + ny * (mg.r + p.r + 1);
                const vn = p.vx * nx + p.vy * ny;
                if (vn < 0) {
                  p.vx -= 2 * vn * nx;
                  p.vy -= 2 * vn * ny;
                  mg.pulse = 1;
                  ricochetSound.playRicochet(p.bouncesUsed, true);
                }
              }
            }
            p.magnetDwell = insideMagnet ? p.magnetDwell + subDt : Math.max(0, p.magnetDwell - subDt * 2);

            p.x += p.vx * subDt;
            p.y += p.vy * subDt;

            // 1. Check Switches
            for (const swItem of s.vault.switches) {
              if (swItem.triggered) continue;
              if (Math.hypot(p.x - swItem.x, p.y - swItem.y) < p.r + swItem.r) {
                swItem.triggered = true;
                swItem.pulse = 1;
                for (const wall of s.vault.walls) {
                  if (wall.kind === 'LASER_GATE' && wall.gateId === swItem.gateId) {
                    wall.active = false;
                    spawnShards(
                      (wall.x1 + wall.x2) * 0.5,
                      (wall.y1 + wall.y2) * 0.5,
                      '#F59E0B',
                      18,
                      220,
                      'LINE'
                    );
                  }
                }
                if (!s.isReplaying) s.score += 150;
                ricochetSound.playSwitchDisable();
                spawnRing(swItem.x, swItem.y, '#F59E0B', 64, 3);
                spawnPopup(swItem.x, swItem.y - 22, 'LASER OFF! +150', '#FBBF24');
                syncHud();
              }
            }

            // 2. Check Portals
            if (p.portalCooldown <= 0) {
              for (const port of s.vault.portals) {
                if (Math.hypot(p.x - port.x, p.y - port.y) < port.r * 0.9) {
                  const exit = s.vault.portals.find((other) => other.id === port.pairId);
                  if (exit) {
                    const spd = Math.hypot(p.vx, p.vy) || PUCK_SPEED;
                    const dirX = p.vx / spd;
                    const dirY = p.vy / spd;
                    spawnRing(port.x, port.y, port.color, 54, 3);
                    p.x = exit.x + dirX * (exit.r + p.r + 3);
                    p.y = exit.y + dirY * (exit.r + p.r + 3);
                    p.portalCooldown = 0.24;
                    p.portalJumpsThisShot += 1;
                    s.portalUsedThisVault = true;
                    p.trail.push({ x: p.x, y: p.y, color: exit.color });
                    ricochetSound.playPortalWarp();
                    spawnRing(exit.x, exit.y, exit.color, 62, 3);
                    spawnPopup(exit.x, exit.y - 24, 'PORTAL JUMP!', '#C084FC');
                    break;
                  }
                }
              }
            }

            // 3. Check Prism Splitters (splits 1 puck into 2 twin pucks!)
            if (s.pucks.length + newlySpawned.length < MAX_ACTIVE_PUCKS) {
              for (const sp of s.vault.splitters) {
                if (sp.used) continue;
                if (Math.hypot(p.x - sp.x, p.y - sp.y) < p.r + sp.r * 0.85) {
                  sp.used = true;
                  sp.pulse = 1;
                  s.splitUsedThisVault = true;

                  const spd = Math.hypot(p.vx, p.vy) || PUCK_SPEED;
                  const baseAng = Math.atan2(p.vy, p.vx);
                  const spread = 0.31; // ~18 degrees
                  const a1 = baseAng - spread;
                  const a2 = baseAng + spread;

                  p.x = sp.x + Math.cos(a1) * (sp.r + 5);
                  p.y = sp.y + Math.sin(a1) * (sp.r + 5);
                  p.vx = Math.cos(a1) * spd;
                  p.vy = Math.sin(a1) * spd;

                  const twin = makePuck(
                    nextPuckIdRef.current++,
                    sp.x + Math.cos(a2) * (sp.r + 5),
                    sp.y + Math.sin(a2) * (sp.r + 5),
                    Math.cos(a2) * spd,
                    Math.sin(a2) * spd,
                    Math.max(3, p.bouncesLeft),
                    '#E879F9',
                    true
                  );
                  twin.bouncesUsed = p.bouncesUsed;
                  newlySpawned.push(twin);

                  if (!s.isReplaying) s.score += 150;
                  ricochetSound.playPrismSplit();
                  spawnRing(sp.x, sp.y, '#E879F9', 78, 3.2);
                  spawnShards(sp.x, sp.y, '#67E8F9', 18, 250, 'STAR');
                  spawnPopup(sp.x, sp.y - 26, 'TWIN PRISM! ×2', '#E879F9', 1.1);
                  syncHud();
                  break;
                }
              }
            }

            // 4. Check Pinball Bumpers (FREE bouncy boost — never costs a bounce!)
            if (p.bumperCooldown <= 0) {
              for (const bp of s.vault.bumpers) {
                const bdx = p.x - bp.x;
                const bdy = p.y - bp.y;
                const bd = Math.hypot(bdx, bdy);
                if (bd < bp.r + p.r) {
                  const nx = bd > 1e-4 ? bdx / bd : 1;
                  const ny = bd > 1e-4 ? bdy / bd : 0;
                  p.x = bp.x + nx * (bp.r + p.r + 1.2);
                  p.y = bp.y + ny * (bp.r + p.r + 1.2);

                  const curSpd = Math.hypot(p.vx, p.vy) || PUCK_SPEED;
                  const vn = p.vx * nx + p.vy * ny;
                  p.vx = p.vx - 2 * Math.min(0, vn) * nx + nx * 135;
                  p.vy = p.vy - 2 * Math.min(0, vn) * ny + ny * 135;
                  const targetSpd = Math.min(PUCK_MAX_SPEED, Math.max(PUCK_SPEED, curSpd * 1.05));
                  const nextSpd = Math.hypot(p.vx, p.vy) || targetSpd;
                  p.vx = (p.vx / nextSpd) * targetSpd;
                  p.vy = (p.vy / nextSpd) * targetSpd;

                  p.bumperCooldown = 0.08;
                  p.bumperHitsThisShot += 1;
                  s.bumperHitsThisVault += 1;
                  bp.pulse = 1;

                  if (!s.isReplaying) s.score += 120;
                  ricochetSound.playBumperBoing();
                  s.shakeMag = Math.max(s.shakeMag, 4.5);
                  s.shakeTime = Math.max(s.shakeTime, 0.12);
                  spawnRing(bp.x, bp.y, bp.color, 68, 3.2);
                  spawnShards(bp.x + nx * bp.r, bp.y + ny * bp.r, bp.color, 12, 230, 'STAR');
                  spawnPopup(bp.x, bp.y - bp.r - 12, 'BOING! +120', bp.color, 1.05);
                  syncHud();
                  break;
                }
              }
            }

            // 5. Check Bonus Loot Gems
            for (const g of s.vault.gems) {
              if (g.collected) continue;
              if (Math.hypot(p.x - g.x, p.y - g.y) < p.r + g.r + 3) {
                g.collected = true;
                if (!s.isReplaying) s.score += 200;
                ricochetSound.playGemPickup();
                spawnShards(g.x, g.y, '#34D399', 14, 210, 'STAR');
                spawnPopup(g.x, g.y - 18, 'VAULT GEM +200', '#34D399');
                syncHud();
              }
            }

            // 6. Check Sentinel Drones & Vault Cores (Confetti + Stars!)
            for (const t of s.vault.targets) {
              if (!t.alive) continue;
              if (Math.hypot(p.x - t.x, p.y - t.y) < p.r + t.r) {
                t.alive = false;
                p.killsThisShot += 1;
                const aliveAfter = s.vault.targets.filter((item) => item.alive).length;
                const isFinal = aliveAfter === 0;

                const bankMult = 1 + Math.min(5, p.bouncesUsed);
                const basePts = t.kind === 'CORE' ? 350 : 250;
                const earned = basePts * bankMult;
                if (!s.isReplaying) {
                  s.score += earned;
                  s.maxBankThisVault = Math.max(s.maxBankThisVault, p.bouncesUsed);
                }

                ricochetSound.playTargetEliminated(p.killsThisShot, isFinal);
                s.hitStop = isFinal ? 0.085 : 0.032;
                s.shakeMag = Math.max(s.shakeMag, isFinal ? 11 : 6.5);
                s.shakeTime = Math.max(s.shakeTime, isFinal ? 0.34 : 0.18);

                // Joyful all-ages confetti + golden star pop!
                spawnShards(t.x, t.y, '#FDE047', isFinal ? 34 : 18, isFinal ? 360 : 250, 'CONFETTI');
                spawnShards(
                  t.x,
                  t.y,
                  t.kind === 'CORE' ? '#FBBF24' : '#38BDF8',
                  isFinal ? 16 : 8,
                  isFinal ? 300 : 210,
                  'STAR'
                );
                spawnRing(
                  t.x,
                  t.y,
                  t.kind === 'CORE' ? '#FBBF24' : '#F472B6',
                  isFinal ? 135 : 78,
                  isFinal ? 4 : 2.8
                );

                const label =
                  p.bouncesUsed >= 4
                    ? `IMPOSSIBLE BANK ×${p.bouncesUsed}! +${earned}`
                    : p.bouncesUsed >= 2
                      ? `BANK ×${p.bouncesUsed}! +${earned}`
                      : `+${earned}`;
                spawnPopup(
                  t.x,
                  t.y - 24,
                  label,
                  p.bouncesUsed >= 2 ? '#00F0FF' : '#FDE047',
                  isFinal ? 1.15 : 1
                );

                if (p.glassBrokenThisShot > 0 && p.killsThisShot === 1) {
                  if (!s.isReplaying) s.score += 150;
                  spawnPopup(t.x, t.y - 46, 'THROUGH GLASS! +150', '#67E8F9');
                }

                if (isFinal) {
                  s.pucks.forEach((pk) => {
                    pk.active = false;
                  });
                  vaultClearedNow = true;
                  s.slowMoFocus = { x: t.x, y: t.y };

                  if (!s.isReplaying) {
                    if (s.pucksUsedThisVault === 1) {
                      s.score += 500;
                      spawnPopup(VAULT_W * 0.5, VAULT_H * 0.42, '★ 1-SHOT HEIST! +500 ★', '#FDE047', 1.25);
                    }
                    if (!s.showAimGuide) {
                      s.score += 250;
                      spawnPopup(VAULT_W * 0.5, VAULT_H * 0.49, 'BLIND BANK BONUS! +250', '#38BDF8', 1.05);
                    }

                    finalizeVaultClear();

                    if (s.lastShot) {
                      s.lastShot.wasOneShot = s.pucksUsedThisVault === 1;
                      s.lastShot.maxBank = Math.max(s.lastShot.maxBank, s.maxBankThisVault);
                      s.lastShot.earned = Math.max(0, s.score - s.vaultStartScore);
                      s.lastShot.scoreAfter = s.score;
                    }
                  } else {
                    spawnPopup(VAULT_W * 0.5, VAULT_H * 0.42, '★ VAULT CRACKED! ★', '#FDE047', 1.2);
                  }

                  s.pendingEndPhase = 'VAULT_CLEAR';
                  s.pendingEndTimer = 0.95;
                  syncHud();
                  break;
                } else {
                  syncHud();
                }
              }
            }

            if (vaultClearedNow) break;

            // 7. Check Wall / Mirror / Glass / Laser Gate Collisions
            for (const wall of s.vault.walls) {
              if (wall.kind === 'GLASS' && wall.broken) continue;
              if (wall.kind === 'LASER_GATE' && wall.active === false) continue;

              const cp = closestPointOnSeg(p.x, p.y, wall.x1, wall.y1, wall.x2, wall.y2);
              const dx = p.x - cp.x;
              const dy = p.y - cp.y;
              const dist = Math.hypot(dx, dy);

              if (dist < p.r) {
                if (wall.kind === 'GLASS') {
                  wall.broken = true;
                  p.glassBrokenThisShot += 1;
                  s.glassBrokenThisVault += 1;
                  if (!s.isReplaying) s.score += 75;
                  ricochetSound.playGlassShatter();
                  s.shakeMag = Math.max(s.shakeMag, 4.5);
                  s.shakeTime = Math.max(s.shakeTime, 0.12);
                  spawnShards(cp.x, cp.y, '#67E8F9', 24, 290, 'TRI');
                  spawnRing(cp.x, cp.y, '#67E8F9', 56, 2.2);
                  spawnPopup(cp.x, cp.y - 18, 'SHATTER!', '#67E8F9');
                  continue;
                }

                if (wall.kind === 'LASER_GATE') {
                  p.active = false;
                  ricochetSound.playVaultFail();
                  s.shakeMag = 8;
                  s.shakeTime = 0.22;
                  spawnShards(cp.x, cp.y, '#F43F5E', 22, 260, 'LINE');
                  spawnPopup(cp.x, cp.y - 20, 'LASER BLOCKED!', '#FB7185');
                  break;
                }

                // Solid STEEL or MIRROR reflection
                const nx = dist > 1e-5 ? dx / dist : 0;
                const ny = dist > 1e-5 ? dy / dist : -1;
                p.x = cp.x + nx * (p.r + 0.6);
                p.y = cp.y + ny * (p.r + 0.6);

                const vn = p.vx * nx + p.vy * ny;
                if (vn < 0) {
                  p.vx -= 2 * vn * nx;
                  p.vy -= 2 * vn * ny;
                  p.bouncesUsed += 1;
                  p.bouncesLeft -= 1;
                  wall.flash = 1;

                  const isMirror = wall.kind === 'MIRROR';
                  ricochetSound.playRicochet(p.bouncesUsed, isMirror);
                  spawnShards(cp.x, cp.y, isMirror ? '#34D399' : skin.accentColor, 9, 190, 'DOT');
                  spawnRing(cp.x, cp.y, isMirror ? '#34D399' : skin.accentColor, 30, 1.8);

                  if (p.bouncesLeft <= 0) {
                    p.active = false;
                    spawnShards(p.x, p.y, skin.accentColor, 16, 210, 'STAR');
                    break;
                  }
                  syncHud();
                }
              }
            }
          }

          if (newlySpawned.length > 0) {
            s.pucks.push(...newlySpawned);
          }
        }

        // Update luminous trails for all active pucks
        for (const p of s.pucks) {
          if (!p.active) continue;
          const palette = skin.trailColors;
          const colorIdx =
            s.skinId === 'RAINBOW'
              ? Math.floor(s.elapsed * 14 + p.id) % palette.length
              : Math.min(palette.length - 1, Math.floor(p.bouncesUsed / 2));
          const trailCol = p.fromSplitter && s.skinId === 'PIP' ? '#E879F9' : palette[colorIdx];
          p.trail.push({ x: p.x, y: p.y, color: trailCol });
          if (p.trail.length > 26) p.trail.shift();
        }

        // Check if ALL pucks from this launch have finished without clearing the vault
        if (!vaultClearedNow && !s.pucks.some((pk) => pk.active)) {
          s.slowMoFocus = null;
          const maxBounceThisShot = s.pucks.reduce((m, pk) => Math.max(m, pk.bouncesUsed), 0);
          if (s.isReplaying) {
            s.pendingEndPhase = s.replayReturnPhase;
            s.pendingEndTimer = 0.55;
          } else if (s.pucksLeft > 0) {
            if (s.lastShot) {
              s.lastShot.maxBank = Math.max(s.lastShot.maxBank, maxBounceThisShot);
              s.lastShot.scoreAfter = s.score;
            }
            s.phase = 'AIMING';
            spawnPopup(
              s.vault.launcher.x,
              s.vault.launcher.y - 28,
              `${s.pucksLeft} PUCK${s.pucksLeft === 1 ? '' : 'S'} LEFT`,
              '#FBBF24'
            );
          } else {
            if (s.lastShot) {
              s.lastShot.maxBank = Math.max(s.lastShot.maxBank, maxBounceThisShot);
              s.lastShot.scoreAfter = s.score;
            }
            s.pendingEndPhase = 'VAULT_FAILED';
            s.pendingEndTimer = 0.45;
          }
          syncHud();
        }
      }
    };

    const renderFrame = () => {
      const { cw, ch, scale, offsetX, offsetY } = computeLayout();
      const s = simRef.current;
      const theme = WORLD_THEMES[s.vault.worldTheme];

      ctx.fillStyle = '#060A12';
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Dramatic cinematic Bullet-Cam zoom around final target during ultra-slow-mo
      if (s.slowMoFocus && s.slowMoFactor < 0.85) {
        const z = 1 + (1 - s.slowMoFactor) * 0.18;
        ctx.translate(s.slowMoFocus.x, s.slowMoFocus.y);
        ctx.scale(z, z);
        ctx.translate(-s.slowMoFocus.x, -s.slowMoFocus.y);
      }

      if (s.shakeTime > 0) {
        ctx.translate((Math.random() * 2 - 1) * s.shakeMag, (Math.random() * 2 - 1) * s.shakeMag);
      }

      // Machined Obsidian Vault Table Border, Blueprint Floor & Armored Corner Pylons
      const eps = 2;
      const wallFlashes = { top: 0, right: 0, bottom: 0, left: 0 };
      const outerWallIds = new Set<string>();
      for (const wall of s.vault.walls) {
        if (wall.kind !== 'STEEL') continue;
        if (Math.abs(wall.y1 - VAULT_PAD) < eps && Math.abs(wall.y2 - VAULT_PAD) < eps && Math.abs(wall.x1 - wall.x2) > 400) {
          wallFlashes.top = Math.max(wallFlashes.top, wall.flash || 0);
          outerWallIds.add(wall.id);
        } else if (Math.abs(wall.y1 - (VAULT_H - VAULT_PAD)) < eps && Math.abs(wall.y2 - (VAULT_H - VAULT_PAD)) < eps && Math.abs(wall.x1 - wall.x2) > 400) {
          wallFlashes.bottom = Math.max(wallFlashes.bottom, wall.flash || 0);
          outerWallIds.add(wall.id);
        } else if (Math.abs(wall.x1 - VAULT_PAD) < eps && Math.abs(wall.x2 - VAULT_PAD) < eps && Math.abs(wall.y1 - wall.y2) > 300) {
          wallFlashes.left = Math.max(wallFlashes.left, wall.flash || 0);
          outerWallIds.add(wall.id);
        } else if (Math.abs(wall.x1 - (VAULT_W - VAULT_PAD)) < eps && Math.abs(wall.x2 - (VAULT_W - VAULT_PAD)) < eps && Math.abs(wall.y1 - wall.y2) > 300) {
          wallFlashes.right = Math.max(wallFlashes.right, wall.flash || 0);
          outerWallIds.add(wall.id);
        }
      }
      drawVaultTableFrame2D(ctx, VAULT_W, VAULT_H, VAULT_PAD, theme, wallFlashes, s.elapsed);

      // Render Gravity Magnet Orbs (under walls/pucks so field glows softly on floor)
      for (const mg of s.vault.magnets) {
        drawGravityMagnet(ctx, mg, s.elapsed);
      }

      // Render Portals
      for (const port of s.vault.portals) {
        ctx.save();
        ctx.translate(port.x, port.y);
        ctx.rotate(s.elapsed * 2.2);
        ctx.beginPath();
        ctx.arc(0, 0, port.r, 0, Math.PI * 2);
        ctx.fillStyle =
          port.color === '#00F0FF' ? 'rgba(0, 240, 255, 0.14)' : 'rgba(168, 85, 247, 0.16)';
        ctx.fill();
        ctx.strokeStyle = port.color;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([9, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, port.r * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = port.color;
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.restore();
      }

      // Render Pinball Bumpers
      for (const bp of s.vault.bumpers) {
        drawPinballBumper(ctx, bp, s.elapsed);
      }

      // Render Prism Splitters
      for (const sp of s.vault.splitters) {
        drawPrismSplitter(ctx, sp, s.elapsed);
      }

      // Render Laser Switches
      for (const swItem of s.vault.switches) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(swItem.x, swItem.y, swItem.r, 0, Math.PI * 2);
        ctx.fillStyle = swItem.triggered ? 'rgba(16, 185, 129, 0.22)' : 'rgba(245, 158, 11, 0.22)';
        ctx.fill();
        ctx.strokeStyle = swItem.triggered ? '#10B981' : '#F59E0B';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = '800 9px monospace';
        ctx.fillStyle = swItem.triggered ? '#6EE7B7' : '#FDE68A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(swItem.triggered ? 'OFF' : 'SW', swItem.x, swItem.y + 0.5);
        ctx.restore();
      }

      // Render Bonus Gems
      for (const g of s.vault.gems) {
        if (g.collected) continue;
        const bob = Math.sin(s.elapsed * 3.8 + g.x) * 2.5;
        ctx.save();
        ctx.translate(g.x, g.y + bob);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#10B981';
        ctx.fillRect(-g.r * 0.65, -g.r * 0.65, g.r * 1.3, g.r * 1.3);
        ctx.strokeStyle = '#A7F3D0';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-g.r * 0.65, -g.r * 0.65, g.r * 1.3, g.r * 1.3);
        ctx.restore();
      }

      // Render Interior Walls (outer bounds are rendered seamlessly by drawVaultTableFrame2D)
      for (const wall of s.vault.walls) {
        if (outerWallIds.has(wall.id)) continue;
        if (wall.kind === 'GLASS' && wall.broken) continue;
        if (wall.kind === 'LASER_GATE' && wall.active === false) {
          ctx.save();
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
          ctx.setLineDash([4, 8]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wall.x1, wall.y1);
          ctx.lineTo(wall.x2, wall.y2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wall.x1, wall.y1);
        ctx.lineTo(wall.x2, wall.y2);

        if (wall.kind === 'STEEL') {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
          ctx.shadowBlur = 8;
          ctx.strokeStyle = wall.flash && wall.flash > 0.1 ? '#38BDF8' : '#334155';
          ctx.lineWidth = 9.5;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = wall.flash && wall.flash > 0.1 ? '#E0F2FE' : '#94A3B8';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (wall.kind === 'MIRROR') {
          ctx.shadowColor = '#34D399';
          ctx.shadowBlur = 12 + (wall.flash || 0) * 14;
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 7.5;
          ctx.stroke();
          ctx.strokeStyle = '#ECFDF5';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else if (wall.kind === 'GLASS') {
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.58)';
          ctx.lineWidth = 6.5;
          ctx.setLineDash([12, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else if (wall.kind === 'LASER_GATE') {
          const pulse = 0.72 + Math.sin(s.elapsed * 14) * 0.25;
          ctx.shadowColor = '#F43F5E';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = '#FFE4E6';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Render Goofy Expressive Sentinel Drones & Vault Cores
      const activePucks = s.pucks.filter((pk) => pk.active);
      for (const t of s.vault.targets) {
        if (!t.alive) continue;
        // Find nearest active puck (or launcher if aiming) so eyes track live!
        let lookAt: Vec2 = { x: s.vault.launcher.x, y: s.vault.launcher.y };
        let startled = false;
        let minDist = Infinity;
        for (const pk of activePucks) {
          const d = Math.hypot(pk.x - t.x, pk.y - t.y);
          if (d < minDist) {
            minDist = d;
            lookAt = { x: pk.x, y: pk.y };
            const toX = t.x - pk.x;
            const toY = t.y - pk.y;
            const spd = Math.hypot(pk.vx, pk.vy) || 1;
            const align = (toX * pk.vx + toY * pk.vy) / (Math.max(1, d) * spd);
            if (d < 190 && align > 0.6) startled = true;
          }
        }
        drawGoofyTarget(ctx, t, lookAt, startled, s.elapsed);
      }

      // Render Launcher Pad
      const lx = s.vault.launcher.x;
      const ly = s.vault.launcher.y;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, 21, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.restore();

      // Render Curved Predictive Aim Sight & Slingshot Pull
      if (s.phase === 'AIMING' && s.dragging && s.aimReady) {
        if (s.showAimGuide) {
          const maxBounces = s.difficulty === 'CHILL' ? 4 : 3;
          const previewPaths = computeAimPreviewPaths(lx, ly, s.aimDir.x, s.aimDir.y, maxBounces);
          ctx.save();
          previewPaths.forEach((path, idx) => {
            if (path.points.length < 2) return;
            ctx.beginPath();
            ctx.moveTo(path.points[0].x, path.points[0].y);
            for (let i = 1; i < path.points.length; i++) {
              ctx.lineTo(path.points[i].x, path.points[i].y);
            }
            ctx.strokeStyle = path.color;
            ctx.globalAlpha = idx === 0 ? 0.82 : 0.65;
            ctx.lineWidth = idx === 0 ? 2.4 : 1.9;
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -s.elapsed * 44;
            ctx.stroke();
          });
          ctx.restore();
        }

        const pullDist = Math.min(
          110,
          Math.hypot(s.dragStart.x - s.dragNow.x, s.dragStart.y - s.dragNow.y)
        );
        const px = lx - s.aimDir.x * pullDist;
        const py = ly - s.aimDir.y * pullDist;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(px, py);
        ctx.strokeStyle = s.shiftHeld ? '#FBBF24' : '#00F0FF';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = s.shiftHeld ? '#FBBF24' : '#00F0FF';
        ctx.fill();
        if (s.shiftHeld) {
          ctx.font = '700 10px monospace';
          ctx.fillStyle = '#FDE68A';
          ctx.textAlign = 'center';
          ctx.fillText('FINE AIM', px, py + 18);
        }
        ctx.restore();
      }

      // Render All Active Prism Pucks & Luminous Trails
      for (const p of activePucks) {
        if (p.trail.length > 1) {
          for (let i = 1; i < p.trail.length; i++) {
            const t0 = p.trail[i - 1];
            const t1 = p.trail[i];
            if (Math.hypot(t1.x - t0.x, t1.y - t0.y) > 120) continue;
            const ratio = i / p.trail.length;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(t0.x, t0.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.strokeStyle = t1.color;
            ctx.globalAlpha = ratio * 0.72;
            ctx.lineWidth = p.r * 1.45 * ratio;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
          }
        }
        const mood: PuckMood = s.slowMoFactor < 0.65 ? 'SLOWMO' : 'FLYING';
        drawExpressivePuck(ctx, p.x, p.y, p.r, s.skinId, mood, { x: p.vx, y: p.vy }, s.elapsed);
      }

      // Render Idle / Aiming / Cheering Mascot Puck on Launcher Pad
      if (s.phase === 'AIMING' || s.phase === 'TITLE' || s.phase === 'VAULT_CLEAR') {
        const mood: PuckMood =
          s.phase === 'VAULT_CLEAR'
            ? 'CHEER'
            : s.dragging && s.aimReady
              ? 'AIMING'
              : 'IDLE';
        const lookDir: Vec2 =
          s.dragging && s.aimReady ? s.aimDir : { x: 1, y: -0.2 };
        const bounceY = s.phase === 'VAULT_CLEAR' ? Math.abs(Math.sin(s.elapsed * 9)) * -7 : 0;
        drawExpressivePuck(ctx, lx, ly + bounceY, PUCK_RADIUS + 0.5, s.skinId, mood, lookDir, s.elapsed);
      }

      // Render Shockwaves
      for (const ring of s.shockwaves) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, ring.life * 0.85);
        ctx.lineWidth = ring.lineWidth * ring.life;
        ctx.stroke();
        ctx.restore();
      }

      // Render Shards, Stars & Confetti
      for (const sh of s.particles) {
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.globalAlpha = Math.max(0, sh.life);
        ctx.fillStyle = sh.color;
        if (sh.shape === 'CONFETTI') {
          ctx.fillRect(-sh.size * 0.8, -sh.size * 0.42, sh.size * 1.6, sh.size * 0.84);
        } else if (sh.shape === 'STAR') {
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            const rad = i % 2 === 0 ? sh.size : sh.size * 0.45;
            const sx = Math.cos(a) * rad;
            const sy = Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
        } else if (sh.shape === 'TRI') {
          ctx.beginPath();
          ctx.moveTo(0, -sh.size);
          ctx.lineTo(sh.size * 0.85, sh.size * 0.75);
          ctx.lineTo(-sh.size * 0.85, sh.size * 0.75);
          ctx.closePath();
          ctx.fill();
        } else if (sh.shape === 'LINE') {
          ctx.fillRect(-sh.size, -1.2, sh.size * 2, 2.4);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, sh.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Render Callout Popups
      for (const pop of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pop.life * 1.3));
        ctx.font = `800 ${Math.round(14 * (pop.scale || 1))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#020617';
        ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      ctx.restore();

      // Cinematic Bullet-Cam edge pulse vignette & speed indicator during slow-mo
      if (s.slowMoFactor < 0.7) {
        const intensity = (1 - s.slowMoFactor) * 0.56;
        const vig = ctx.createRadialGradient(
          cw * 0.5,
          ch * 0.5,
          Math.min(cw, ch) * 0.25,
          cw * 0.5,
          ch * 0.5,
          Math.max(cw, ch) * 0.72
        );
        vig.addColorStop(0, 'rgba(0, 240, 255, 0)');
        vig.addColorStop(1, `rgba(244, 63, 94, ${intensity})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, cw, ch);

        const speedLabel = `BULLET-CAM · ${Math.max(0.08, s.slowMoFactor).toFixed(2)}×`;
        ctx.save();
        ctx.font = '800 12px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(254, 205, 211, 0.92)';
        ctx.fillText(speedLabel, cw - 18, 16);
        ctx.restore();
      }

      // Clean Replay / Recording indicator baked into the canvas
      if (s.isReplaying) {
        const isRec = isRecordingRef.current;
        ctx.save();
        ctx.font = '800 12px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isRec ? '#FB7185' : '#38BDF8';
        ctx.fillText(
          isRec
            ? `● REC CLIP · ${s.vault.name.toUpperCase()}`
            : `▶ SHOT REPLAY · ${s.vault.name.toUpperCase()}`,
          18,
          16
        );
        ctx.restore();
      }
    };

    let rafId = 0;
    let lastTs = performance.now();
    let prevSlowUi = false;
    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const rawDt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      stepSimulation(rawDt);

      const isSlowNow = simRef.current.slowMoFactor < 0.7;
      if (isSlowNow !== prevSlowUi) {
        prevSlowUi = isSlowNow;
        setSlowMoActive(isSlowNow);
      }

      if (viewModeRef.current === '2d') {
        renderFrame();
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    cycleCameraPreset,
    handleNextVault,
    handleRetryVault,
    loadVault,
    stopVideoRecorderIfActive,
    syncHud,
    toggleViewMode,
  ]);

  const totalStars = countTotalStars(profile.starsByVault);
  const campaignMaxStars = HANDCRAFTED_VAULTS.length * 3;
  const newlyUnlockedSkin = hud.newlyUnlockedSkinId ? getSkinMeta(hud.newlyUnlockedSkinId) : null;

  return (
    <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#060A12] text-slate-100 select-none">
      {/* Compact single-row top bar */}
      <header className="z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#070B14]/95 px-2.5 sm:px-4">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 sm:px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden xs:inline sm:inline">Games</span>
          </button>

          <div className="flex items-center rounded-lg border border-white/10 bg-slate-900/90 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => handleModeSwitch('CAMPAIGN')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'CAMPAIGN'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Vaults
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('DAILY')}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                mode === 'DAILY'
                  ? 'bg-violet-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveDrawer((prev) => (prev === 'MAP' ? 'NONE' : 'MAP'))}
            title="Vault Map & Difficulty"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              activeDrawer === 'MAP'
                ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                : 'border-white/15 bg-slate-900 text-slate-200 hover:border-amber-400/50'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden md:inline">Map</span>
            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
              ★{totalStars}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer((prev) => (prev === 'SKINS' ? 'NONE' : 'SKINS'))}
            title="Puck Skins Locker"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
              activeDrawer === 'SKINS'
                ? 'border-pink-400/60 bg-pink-400/15 text-pink-200'
                : 'border-white/15 bg-slate-900 text-slate-200 hover:border-pink-400/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-pink-400" />
            <span className="hidden md:inline">Pucks</span>
          </button>
        </div>

        {/* Clean unboxed tabular telemetry */}
        <div className="flex items-center gap-2 sm:gap-4 font-mono text-xs tabular-nums shrink-0">
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">V</span>
            <span className="font-bold text-white">{String(hud.vaultNum).padStart(2, '0')}</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">PUCKS</span>
            <span className={`font-bold ${hud.pucksLeft <= 1 ? 'text-amber-400' : 'text-cyan-400'}`}>
              {hud.pucksLeft}
            </span>
          </div>
          <div className="hidden items-baseline gap-1 lg:flex">
            <span className="text-[10px] text-slate-400">BANKS</span>
            <span className="font-bold text-emerald-400">{hud.bouncesLeft}</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] text-slate-400">PTS</span>
            <span className="font-bold text-white">{hud.score.toLocaleString()}</span>
          </div>
          {profile.dailyStreak > 0 ? (
            <div
              className="hidden items-center gap-0.5 text-amber-400 sm:flex"
              title={`Daily Streak: ${profile.dailyStreak} day${profile.dailyStreak === 1 ? '' : 's'}`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span className="font-bold">{profile.dailyStreak}</span>
            </div>
          ) : null}
        </div>

        {/* Right utility controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* 3D / 2D Stage Toggle + Camera Presets */}
          {!webglFallback ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleViewMode}
                title="Switch 3D / 2D view (Shortcut: V)"
                className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === '3d'
                    ? 'border-cyan-400/60 bg-cyan-500/18 text-cyan-200'
                    : 'border-white/15 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                <Box className="h-3.5 w-3.5 text-cyan-400" />
                <span>{viewMode === '3d' ? '3D' : '2D'}</span>
              </button>

              {viewMode === '3d' ? (
                <div className="hidden xl:flex items-center rounded-lg border border-white/10 bg-slate-900/90 p-0.5 shrink-0">
                  {RICOCHET_CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setCameraPreset(preset.id)}
                      title={`Camera: ${preset.label} (Cycle: C)`}
                      className={`rounded-md px-2 py-1 text-[10px] font-bold transition whitespace-nowrap cursor-pointer ${
                        cameraPreset === preset.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() =>
              handleDifficultyChange(profile.difficulty === 'CHILL' ? 'STANDARD' : 'CHILL')
            }
            title={
              profile.difficulty === 'CHILL'
                ? 'Chill Mode: +1 extra puck & 4-bounce sight (Great for kids & casual play)'
                : 'Standard Mode: Classic heist challenge (Click for Chill Mode)'
            }
            className={`hidden sm:flex h-8 items-center rounded-lg border px-2 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              profile.difficulty === 'CHILL'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-white/15 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            {profile.difficulty === 'CHILL' ? 'Chill' : 'Standard'}
          </button>

          <button
            type="button"
            onClick={() => setShowAimGuide((prev) => !prev)}
            title="Toggle laser sight (Shortcut: G)"
            className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              showAimGuide
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                : 'border-white/15 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{showAimGuide ? 'Aim On' : 'Blind'}</span>
          </button>

          <button
            type="button"
            onClick={handleRetryVault}
            title="Retry Vault (R)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-300 shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            title={soundOn ? 'Mute sound' : 'Unmute sound'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-300 shrink-0 cursor-pointer"
          >
            {soundOn ? (
              <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main Responsive Vault Canvas / 3D Glassy Stage */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden touch-none">
        {/* Keep 2D canvas mounted so simulation loop stays seamless; hide visually in 3D mode */}
        <canvas
          ref={canvasRef}
          className={`block h-full w-full cursor-crosshair ${viewMode === '3d' ? 'hidden' : ''}`}
        />

        {viewMode === '3d' && !webglFallback ? (
          <div className="absolute inset-0">
            <Arcade3DStage
              ref={stageRef}
              adapter={adapter3D}
              presets={RICOCHET_CAMERA_PRESETS}
              activePreset={cameraPreset}
              fitAspect={1.58}
              shadowBounds={15}
              bloom={{ strength: 0.19, radius: 0.25, threshold: 1.18 }}
              backdropPreset="obsidian-chamber"
              onWebGLUnavailable={handleWebGLUnavailable}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerCancel}
              onContextMenu={handleStageContextMenu}
              className="cursor-crosshair"
            />

            {/* Compact camera preset cycle chip on narrower screens in 3D mode */}
            <button
              type="button"
              onClick={cycleCameraPreset}
              title="Cycle 3D camera angle (C)"
              className="xl:hidden absolute top-3 right-3 z-10 rounded-lg border border-white/15 bg-[#070B14]/88 px-2.5 py-1 text-[11px] font-bold text-cyan-300 hover:border-cyan-400/60 cursor-pointer"
            >
              Cam: {RICOCHET_CAMERA_PRESETS.find((p) => p.id === cameraPreset)?.label ?? 'Iso'}
            </button>

            {/* 3D Slow-Mo Bullet-Cam & Replay Overlays */}
            {slowMoActive ? (
              <div className="pointer-events-none absolute top-3 right-3 xl:right-4 z-10 font-mono text-xs font-extrabold tracking-wide text-rose-200 bg-rose-950/80 border border-rose-400/40 px-2.5 py-1 rounded-md">
                BULLET-CAM · 0.08×
              </div>
            ) : null}

            {hud.isReplaying ? (
              <div className="pointer-events-none absolute top-3 left-3.5 z-10 font-mono text-xs font-extrabold tracking-wide text-cyan-300 bg-[#070B14]/85 border border-white/15 px-2.5 py-1 rounded-md">
                {isRecordingRef.current
                  ? `● REC CLIP · ${hud.vaultName.toUpperCase()}`
                  : `▶ SHOT REPLAY · ${hud.vaultName.toUpperCase()}`}
              </div>
            ) : null}

            {fineAimActive && hud.phase === 'AIMING' ? (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 font-mono text-[11px] font-bold text-amber-300 bg-[#070B14]/88 border border-amber-400/40 px-2.5 py-0.5 rounded-md">
                FINE AIM ACTIVE
              </div>
            ) : null}

            {liveCallout ? (
              <div
                key={liveCallout.id}
                className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-10 font-display text-sm sm:text-base font-black tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                style={{ color: liveCallout.color }}
              >
                {liveCallout.text}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Interactive Replay Control Bar */}
        {hud.isReplaying ? (
          <ReplayControlBar
            feedback={shareFeedback}
            onReplayAgain={() => startShotReplay(false)}
            onShare={handleShareShot}
            onSaveClip={() => startShotReplay(true)}
            onDone={exitReplay}
            accent="cyan"
            shareLabel="Share Shot"
            doneLabel={hud.isSharedReplay ? 'Play This Vault' : 'Done'}
          />
        ) : hud.phase === 'AIMING' || hud.phase === 'IN_FLIGHT' ? (
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2 text-[11px] text-slate-400 whitespace-nowrap bg-[#070B14]/82 px-3 py-1 rounded-lg border border-white/10">
            <span className="font-semibold text-slate-200">{hud.vaultName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {hud.targetsLeft} drone{hud.targetsLeft === 1 ? '' : 's'} left
            </span>
            {hud.totalGems > 0 ? (
              <>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline text-emerald-300">
                  {hud.gemsCollected}/{hud.totalGems} gems
                </span>
              </>
            ) : null}
            {hud.phase === 'AIMING' && hud.hasReplay ? (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => startShotReplay(false)}
                  className="pointer-events-auto inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  <Play className="h-3 w-3" />
                  <span>Replay Shot</span>
                </button>
              </>
            ) : (
              <>
                <span className="hidden md:inline" aria-hidden="true">·</span>
                <span className="hidden md:inline">Drag to bank · Shift fine aim</span>
              </>
            )}
          </div>
        ) : null}

        {/* Title Overlay */}
        {hud.phase === 'TITLE' && activeDrawer === 'NONE' ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060A12]/82 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-white/12 bg-[#0B1220] p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-medium text-cyan-400">
                1-Shot Bank-Shot Puzzle · {HANDCRAFTED_VAULTS.length} Vaults · {WORLD_ORDER.length} Worlds + Daily
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-black tracking-tight text-white">
                Ricochet Heist
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Pull back and launch Pip off mirrors, springy bumpers, twin splitters, and gravity curves to pop every goofy drone in one joyful chain reaction.
              </p>

              {/* Accessible Difficulty Switch for All Ages */}
              <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/90 p-1">
                <button
                  type="button"
                  onClick={() => handleDifficultyChange('CHILL')}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    profile.difficulty === 'CHILL'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chill Mode · Kids &amp; Casual
                </button>
                <button
                  type="button"
                  onClick={() => handleDifficultyChange('STANDARD')}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    profile.difficulty === 'STANDARD'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Standard Heist
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {profile.difficulty === 'CHILL'
                  ? 'Extra puck + extended 4-bounce sight line — welcoming for all ages.'
                  : 'Classic 2-puck bank challenge — toggle Aim Off anytime for +250 Blind Bonus.'}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2.5 border-y border-white/10 py-3 text-left text-xs">
                <div>
                  <p className="font-bold text-pink-300">Pinball Bumpers</p>
                  <p className="mt-0.5 text-slate-400">Free boing boosts without spending a bank.</p>
                </div>
                <div>
                  <p className="font-bold text-cyan-300">Twin Splitters</p>
                  <p className="mt-0.5 text-slate-400">Split 1 puck into 2 &amp; curve around magnets.</p>
                </div>
                <div>
                  <p className="font-bold text-amber-300">Stars &amp; Pucks</p>
                  <p className="mt-0.5 text-slate-400">Earn 3★ per vault to unlock 6 playful skins.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartHeist}
                className="mt-5 w-full rounded-xl bg-cyan-400 px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
              >
                Play Vault 01
              </button>
              <p className="mt-2.5 text-xs text-slate-500">
                Stars: <span className="font-mono text-amber-300 tabular-nums">{totalStars}/{campaignMaxStars}</span>
                {' · '}
                Best: <span className="font-mono text-slate-300 tabular-nums">{hud.bestScore.toLocaleString()}</span>
              </p>
            </div>
          </div>
        ) : null}

        {/* Vault Cleared Overlay (3-Star Breakdown + Trick-Shot Stamps + Skin Unlocks + Replay/Share) */}
        {hud.phase === 'VAULT_CLEAR' && activeDrawer === 'NONE' ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060A12]/80 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-emerald-400/35 bg-[#0B1220] p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-emerald-400">
                {hud.worldTitle} · {hud.seedLabel}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                {hud.vaultName} Cracked!
              </h2>

              {/* 3-Star Mastery Display */}
              <div className="mt-3 flex items-center justify-center gap-3">
                {[1, 2, 3].map((idx) => {
                  const earned = idx <= hud.starsEarned.total;
                  return (
                    <Star
                      key={idx}
                      className={`h-8 w-8 transition-transform duration-300 ${
                        earned
                          ? 'fill-amber-400 text-amber-300 scale-105'
                          : 'fill-slate-800 text-slate-600'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Explicit Star Criteria (Clean unboxed metadata) */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px]">
                <span className="text-amber-300">★ Cleared</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className={hud.starsEarned.oneShot ? 'text-amber-300' : 'text-slate-500'}>
                  {hud.starsEarned.oneShot ? '★' : '☆'} 1-Shot Heist
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className={hud.starsEarned.allGems ? 'text-amber-300' : 'text-slate-500'}>
                  {hud.starsEarned.allGems ? '★' : '☆'} {hud.starsEarned.gemLabel}
                </span>
              </div>

              {/* Trick-Shot Stamps (Clean typography, zero pill clutter) */}
              {hud.stamps.length > 0 ? (
                <p className="mt-2.5 text-xs font-semibold text-cyan-300">
                  {hud.stamps.join(' · ')}
                </p>
              ) : null}

              {/* Newly Unlocked Puck Skin Banner */}
              {newlyUnlockedSkin ? (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-left">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-amber-300">New Puck Unlocked!</p>
                    <p className="truncate text-xs font-semibold text-white">{newlyUnlockedSkin.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleEquipSkin(newlyUnlockedSkin.id)}
                    className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Equip
                  </button>
                </div>
              ) : null}

              <div className="mt-3.5 grid grid-cols-3 gap-3 border-y border-white/10 py-3 font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">EARNED</div>
                  <div className="mt-0.5 text-base font-bold text-cyan-400">
                    +{hud.lastVaultEarned.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">MAX BANK</div>
                  <div className="mt-0.5 text-base font-bold text-emerald-400">
                    ×{Math.max(1, hud.maxBankUsed)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">TOTAL</div>
                  <div className="mt-0.5 text-base font-bold text-white">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
              </div>

              {hud.hasReplay ? (
                <ReplayActionGrid
                  feedback={shareFeedback}
                  onReplay={() => startShotReplay(false)}
                  onShare={handleShareShot}
                  onSaveClip={() => startShotReplay(true)}
                  accent="cyan"
                />
              ) : null}

              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={handleRetryVault}
                  className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Retry Vault
                </button>
                <button
                  type="button"
                  onClick={handleNextVault}
                  className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  Next Vault
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Vault Failed Overlay (Warm, encouraging all-ages tone!) */}
        {hud.phase === 'VAULT_FAILED' && activeDrawer === 'NONE' ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060A12]/82 p-4">
            <div className="w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-rose-500/35 bg-[#0B1220] p-5 sm:p-6 text-center shadow-2xl">
              <p className="text-xs font-semibold text-rose-300">
                So Close! · {hud.targetsLeft} Drone{hud.targetsLeft === 1 ? '' : 's'} Left
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-white">
                Almost Cracked It
              </h2>
              <p className="mt-2 text-sm text-slate-400">{hud.vaultSubtitle}</p>

              {profile.difficulty === 'STANDARD' ? (
                <button
                  type="button"
                  onClick={() => {
                    handleDifficultyChange('CHILL');
                    loadVault(hud.mode, hud.vaultNum, false, true, 'CHILL');
                  }}
                  className="mt-3 text-xs font-semibold text-emerald-300 underline-offset-4 hover:underline cursor-pointer"
                >
                  Switch to Chill Mode (+1 puck &amp; longer aim sight)
                </button>
              ) : null}

              {hud.hasReplay ? (
                <ReplayActionGrid
                  feedback={shareFeedback}
                  onReplay={() => startShotReplay(false)}
                  onShare={handleShareShot}
                  onSaveClip={() => startShotReplay(true)}
                  accent="cyan"
                />
              ) : null}

              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={handleRetryVault}
                  className="flex-1 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  Try Again
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Vault Map & Difficulty Selector Modal */}
        {activeDrawer === 'MAP' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060A12]/84 p-3 sm:p-5">
            <div className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-2xl border border-white/12 bg-[#0B1220] shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">Vault Map</h2>
                  <p className="text-xs text-slate-400">
                    {totalStars} / {campaignMaxStars} Stars Collected · Pick any vault to chase 3★
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-white/10 bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => handleDifficultyChange('CHILL')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                        profile.difficulty === 'CHILL'
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Chill
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDifficultyChange('STANDARD')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                        profile.difficulty === 'STANDARD'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Standard
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('NONE')}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-y-auto p-5 space-y-5">
                {WORLD_ORDER.map((themeKey) => {
                  const worldInfo = WORLD_THEMES[themeKey];
                  const worldVaults = HANDCRAFTED_VAULTS.filter((v) => v.worldTheme === themeKey);
                  return (
                    <section key={themeKey}>
                      <div className="mb-2.5 flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-bold text-white" style={{ color: worldInfo.accent }}>
                          {worldInfo.title}
                        </h3>
                        <span className="text-[11px] text-slate-400">{worldInfo.subtitle}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {worldVaults.map((v) => {
                          const earned = profile.starsByVault[v.index] || 0;
                          const isCurrent = mode === 'CAMPAIGN' && hud.vaultNum === v.index;
                          return (
                            <button
                              key={v.index}
                              type="button"
                              onClick={() => handleSelectVaultFromMap(v.index)}
                              className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                                isCurrent
                                  ? 'border-cyan-400 bg-cyan-500/12'
                                  : 'border-white/10 bg-slate-900/75 hover:border-white/25 hover:bg-slate-800/80'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className="font-mono text-xs font-bold text-slate-400">
                                  {String(v.index).padStart(2, '0')}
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
                              <p className="mt-1.5 text-sm font-bold text-white">{v.name}</p>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Unlockable Puck Skins Locker Modal */}
        {activeDrawer === 'SKINS' ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060A12]/84 p-3 sm:p-5">
            <div className="flex max-h-[86dvh] w-full max-w-xl flex-col rounded-2xl border border-white/12 bg-[#0B1220] shadow-2xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-lg font-black text-white">Puck Locker</h2>
                  <p className="text-xs text-slate-400">
                    Earn stars by clearing vaults to unlock new expressive pucks · You have ★{totalStars}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('NONE')}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2">
                {PUCK_SKINS.map((skin) => {
                  const unlocked = totalStars >= skin.starsRequired;
                  const equipped = profile.selectedSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => handleEquipSkin(skin.id)}
                      className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                        equipped
                          ? 'border-cyan-400 bg-cyan-500/12'
                          : unlocked
                            ? 'border-white/12 bg-slate-900/80 hover:border-white/30 hover:bg-slate-800/80 cursor-pointer'
                            : 'border-white/8 bg-slate-950/60 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {/* Clean Puck Preview Avatar */}
                      <div
                        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 shadow-lg"
                        style={{
                          background:
                            skin.id === 'RAINBOW'
                              ? 'linear-gradient(135deg, #F43F5E, #FBBF24, #34D399, #38BDF8, #A855F7)'
                              : skin.bodyColor,
                          borderColor: skin.accentColor,
                        }}
                      >
                        {unlocked ? (
                          <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-slate-900" />
                            <span className="h-2 w-2 rounded-full bg-slate-900" />
                          </div>
                        ) : (
                          <Lock className="h-4 w-4 text-slate-900" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-white">{skin.name}</span>
                          <span
                            className={`text-[11px] font-bold whitespace-nowrap ${
                              equipped
                                ? 'text-cyan-300'
                                : unlocked
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            {equipped
                              ? 'Equipped'
                              : unlocked
                                ? 'Select'
                                : `★${skin.starsRequired}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                          {skin.tagline}
                        </p>
                      </div>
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
