import { Coins, Crosshair, Home, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdModal } from './components/AdModal';
import { ClassicLudoSetupModal } from './components/ClassicLudoSetupModal';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { GolfMakerModal } from './components/GolfMakerModal';
import { HordeUpgradeModal } from './components/HordeUpgradeModal';
import { HubView } from './components/HubView';
import { ReviveModal } from './components/ReviveModal';
import { RulesUgcModal } from './components/RulesUgcModal';
import { ShopModal } from './components/ShopModal';
import { SpatialUgcModal } from './components/SpatialUgcModal';
import { requestInterstitialAd, requestRewardedAd } from './game/ads';
import {
  buyOrEquipCosmeticAsync,
  checkCustomUgcEntitlement,
  claimRewardedCoinDropAsync,
  purchasePlatformPassAsync,
  spendPlatformCoinsAsync,
} from '../services/platform-entitlements';
import { triggerPlatformGoogleSignIn } from '../services/platform-state';
import { previewGameScore, reportGameScore } from '../services/score-reporter';
import {
  ArcadeUgcCreation,
  clearArcadeUgcQueryParam,
  createStarterUgc,
  decodeArcadeUgcFromUrl,
  deleteMyArcadeCreation,
  generateUgcId,
  isSpatialUgcGame,
  loadMyArcadeCreations,
  saveMyArcadeCreation,
  UgcGameId,
} from './game/arcadeUgc';
import { soundEngine } from './game/audio';
import { CarromEngine, CarromHudSnapshot } from './game/carromEngine';
import {
  ClassicLudoEngine,
  ClassicLudoHudSnapshot,
  ClassicLudoMatchConfig,
} from './game/classicLudoEngine';
import {
  CosmeticItem,
  ENDLESS_BOOST_COIN_COST,
  ENDLESS_REVIVE_COIN_COST,
  REWARDED_SHOP_COINS,
} from './game/cosmetics';
import {
  clearDuelQueryParam,
  createBotDuelChallenge,
  decodeDuelFromUrl,
  generateDuelId,
  getGameLabel,
} from './game/duel';
import { HudSnapshot, OrbitSnapEngine } from './game/engine';
import { FlipHudSnapshot, FlipStickEngine } from './game/flipEngine';
import { GolfHudSnapshot, PocketGolfEngine } from './game/golfEngine';
import {
  clearGolfUgcQueryParam,
  createStarterGolfCourse,
  decodeGolfUgcFromUrl,
  deleteMyGolfCourse,
  GolfUgcCourse,
  loadMyGolfCourses,
  saveMyGolfCourse,
} from './game/golfUgc';
import { HordeHudSnapshot, TinyHordeEngine } from './game/hordeEngine';
import { TOTAL_HORDE_ARCHETYPES } from './game/levelGenerator';
import { LudoEngine, LudoHudSnapshot } from './game/ludoEngine';
import { MergeDropEngine, MergeHudSnapshot } from './game/mergeEngine';
import { getDailyNumber, getTodayUTCDateString } from './game/prng';
import { RicochetEngine, RicochetHudSnapshot } from './game/ricochetEngine';
import { SliceBalanceEngine, SliceHudSnapshot, TOTAL_SLICE_DAILY_ROUNDS } from './game/sliceEngine';
import { StackCrushEngine, StackHudSnapshot } from './game/stackEngine';
import {
  loadProgress,
  recordRunResult,
  resetInterstitialCounter,
  saveProgress,
} from './game/storage';
import {
  BladeSkin,
  DuelChallenge,
  GameId,
  GameMode,
  GameState,
  HordeUpgradeOption,
  RunStats,
  SavedProgress,
} from './game/types';

const INITIAL_ORBIT_HUD: HudSnapshot = {
  score: 0,
  streak: 1,
  planetsReached: 0,
  perfectSnaps: 0,
  grazes: 0,
  currentPlanetKind: 'anchor',
  unstableRatio: null,
  boostUsed: false,
  magnetCharges: 0,
  duelBeatNotified: false,
};

const INITIAL_HORDE_HUD: HordeHudSnapshot = {
  score: 0,
  hp: 6,
  maxHp: 6,
  level: 1,
  xpRatio: 0,
  wave: 1,
  kills: 0,
  sectorKills: 0,
  sectorTargetKills: 12,
  sectorName: 'Docking Ring Alpha',
  totalArchetypes: TOTAL_HORDE_ARCHETYPES,
  survivedSeconds: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_RICOCHET_HUD: RicochetHudSnapshot = {
  score: 0,
  stage: 1,
  totalDailyStages: 5,
  shotsLeft: 3,
  maxShots: 3,
  targetsLeft: 3,
  totalTargets: 3,
  banks: 0,
  lives: 2,
  maxLives: 2,
  triBounceCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_STACK_HUD: StackHudSnapshot = {
  score: 0,
  floors: 0,
  streak: 0,
  perfects: 0,
  crushes: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_MERGE_HUD: MergeHudSnapshot = {
  score: 0,
  merges: 0,
  maxTier: 0,
  maxTierEmoji: '🫐',
  chain: 0,
  overflowRatio: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_SLICE_HUD: SliceHudSnapshot = {
  score: 0,
  round: 1,
  totalDailyRounds: TOTAL_SLICE_DAILY_ROUNDS,
  streak: 0,
  perfects: 0,
  lives: 3,
  maxLives: 3,
  targetPct: 50,
  targetGrams: 100,
  cutsRequired: 1,
  cutsMade: 0,
  laserGuides: 1,
  laserActive: false,
  lastErrorPct: null,
  lastGrade: null,
  duelBeatNotified: false,
};

const INITIAL_FLIP_HUD: FlipHudSnapshot = {
  score: 0,
  level: 1,
  totalDailyLevels: 5,
  distance: 0,
  coins: 0,
  shieldActive: false,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_GOLF_HUD: GolfHudSnapshot = {
  score: 0,
  hole: 1,
  totalDailyHoles: 5,
  strokes: 0,
  maxStrokes: 4,
  par: 2,
  lives: 3,
  maxLives: 3,
  proAimCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_CARROM_HUD: CarromHudSnapshot = {
  score: 0,
  rack: 1,
  totalDailyRacks: 3,
  shotsLeft: 11,
  maxShots: 11,
  whiteLeft: 7,
  darkLeft: 7,
  queenState: 'on_board',
  turn: 'player',
  lives: 2,
  maxLives: 2,
  precisionCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_LUDO_HUD: LudoHudSnapshot = {
  score: 0,
  round: 1,
  turn: 'player',
  diceValue: null,
  phase: 'ROLL',
  playerHome: 0,
  botHome: 0,
  captures: 0,
  turns: 0,
  loadedSixReady: false,
  boostUsed: false,
  duelBeatNotified: false,
};

const INITIAL_CLASSIC_LUDO_HUD: ClassicLudoHudSnapshot = {
  score: 0,
  format: '4p',
  activeSeat: 0,
  activeSeatLabel: 'You (Red)',
  activeSeatColor: '#EF4444',
  isHumanTurn: true,
  diceValue: null,
  phase: 'ROLL',
  homeCounts: [0, 0, 0, 0],
  captures: 0,
  turns: 0,
  loadedSixReady: false,
  boostUsed: false,
  duelBeatNotified: false,
};

const BLADE_OPTIONS: Array<{ id: BladeSkin; label: string }> = [
  { id: 'chef', label: 'Chef' },
  { id: 'katana', label: 'Katana' },
  { id: 'laser', label: 'Laser' },
  { id: 'wheel', label: 'Wheel' },
];

const BOOST_LABELS: Record<GameId, string> = {
  orbit: '3x Magnet',
  horde: 'Bonus Draft',
  ricochet: '3-Bounce Sight (3)',
  stack: 'Slow-Mo (4)',
  merge: 'Swap + Settle',
  slice: '+2 Laser Guides',
  flip: 'Phase Shield',
  golf: 'Pro Aim (3)',
  carrom: 'Pro Striker Sight (3)',
  ludo: 'Loaded 6 Die',
  classic_ludo: 'Loaded 6 Die',
};

const ARCADE_ID_TO_PLATFORM_SLUG: Record<GameId, string> = {
  slice: 'slice-balance',
  merge: 'snack-drop',
  orbit: 'orbit-snap',
  horde: 'tiny-horde',
  ricochet: 'ricochet-shot',
  stack: 'stack-crush',
  flip: 'flip-stick',
  golf: 'pocket-golf',
  carrom: 'carrom-strike',
  ludo: 'turbo-ludo',
  classic_ludo: 'classic-ludo',
};

function detectRouteGame(): GameId | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const map: Record<string, GameId> = {
    '/arcade/slice-balance': 'slice',
    '/slice-balance': 'slice',
    '/arcade/snack-drop': 'merge',
    '/snack-drop': 'merge',
    '/arcade/orbit-snap': 'orbit',
    '/orbit-snap': 'orbit',
    '/arcade/tiny-horde': 'horde',
    '/tiny-horde': 'horde',
    '/arcade/ricochet-shot': 'ricochet',
    '/ricochet-shot': 'ricochet',
    '/arcade/stack-crush': 'stack',
    '/stack-crush': 'stack',
    '/arcade/flip-stick': 'flip',
    '/flip-stick': 'flip',
    '/arcade/pocket-golf': 'golf',
    '/pocket-golf': 'golf',
    '/board/carrom-strike': 'carrom',
    '/arcade/carrom-strike': 'carrom',
    '/carrom-strike': 'carrom',
    '/board/turbo-ludo': 'ludo',
    '/arcade/turbo-ludo': 'ludo',
    '/turbo-ludo': 'ludo',
    '/board/classic-ludo': 'classic_ludo',
    '/arcade/classic-ludo': 'classic_ludo',
    '/classic-ludo': 'classic_ludo',
  };
  return map[path] || null;
}

function isStudioRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  return path === '/studio' || path === '/workshop' || path === '/creator';
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbitEngineRef = useRef<OrbitSnapEngine | null>(null);
  const hordeEngineRef = useRef<TinyHordeEngine | null>(null);
  const ricochetEngineRef = useRef<RicochetEngine | null>(null);
  const stackEngineRef = useRef<StackCrushEngine | null>(null);
  const mergeEngineRef = useRef<MergeDropEngine | null>(null);
  const sliceEngineRef = useRef<SliceBalanceEngine | null>(null);
  const flipEngineRef = useRef<FlipStickEngine | null>(null);
  const golfEngineRef = useRef<PocketGolfEngine | null>(null);
  const carromEngineRef = useRef<CarromEngine | null>(null);
  const ludoEngineRef = useRef<LudoEngine | null>(null);
  const classicLudoEngineRef = useRef<ClassicLudoEngine | null>(null);

  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [screen, setScreen] = useState<'HUB' | 'GAME'>('HUB');
  const [activeGame, setActiveGame] = useState<GameId>('orbit');
  const [mode, setMode] = useState<GameMode>('daily');
  const [gameState, setGameState] = useState<GameState>('PLAYING');
  const [runNonce, setRunNonce] = useState(0);

  const [orbitHud, setOrbitHud] = useState<HudSnapshot>(INITIAL_ORBIT_HUD);
  const [hordeHud, setHordeHud] = useState<HordeHudSnapshot>(INITIAL_HORDE_HUD);
  const [ricochetHud, setRicochetHud] = useState<RicochetHudSnapshot>(INITIAL_RICOCHET_HUD);
  const [stackHud, setStackHud] = useState<StackHudSnapshot>(INITIAL_STACK_HUD);
  const [mergeHud, setMergeHud] = useState<MergeHudSnapshot>(INITIAL_MERGE_HUD);
  const [sliceHud, setSliceHud] = useState<SliceHudSnapshot>(INITIAL_SLICE_HUD);
  const [flipHud, setFlipHud] = useState<FlipHudSnapshot>(INITIAL_FLIP_HUD);
  const [golfHud, setGolfHud] = useState<GolfHudSnapshot>(INITIAL_GOLF_HUD);
  const [carromHud, setCarromHud] = useState<CarromHudSnapshot>(INITIAL_CARROM_HUD);
  const [ludoHud, setLudoHud] = useState<LudoHudSnapshot>(INITIAL_LUDO_HUD);
  const [classicLudoHud, setClassicLudoHud] = useState<ClassicLudoHudSnapshot>(INITIAL_CLASSIC_LUDO_HUD);
  const [upgradeOptions, setUpgradeOptions] = useState<HordeUpgradeOption[]>([]);
  const [lastRunStats, setLastRunStats] = useState<RunStats | null>(null);
  const [pendingReviveStats, setPendingReviveStats] = useState<RunStats | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [studioPickerOpen, setStudioPickerOpen] = useState(() => isStudioRoute());
  const [ugcGateMessage, setUgcGateMessage] = useState<string | null>(null);
  const [classicLudoSetupOpen, setClassicLudoSetupOpen] = useState(false);
  const [activeClassicLudoConfig, setActiveClassicLudoConfig] = useState<ClassicLudoMatchConfig | null>(null);
  const [sliceBoostUsed, setSliceBoostUsed] = useState(false);
  const [adActionBusy, setAdActionBusy] = useState(false);

  const [incomingDuel, setIncomingDuel] = useState<DuelChallenge | null>(() => decodeDuelFromUrl());
  const [activeDuel, setActiveDuel] = useState<DuelChallenge | null>(null);
  const [incomingGolfUgc, setIncomingGolfUgc] = useState<GolfUgcCourse | null>(() => decodeGolfUgcFromUrl());
  const [myGolfCourses, setMyGolfCourses] = useState<GolfUgcCourse[]>(() => loadMyGolfCourses());
  const [golfMakerDraft, setGolfMakerDraft] = useState<GolfUgcCourse>(() => {
    const saved = loadMyGolfCourses();
    return saved[0] ?? createStarterGolfCourse('Player');
  });
  const [golfMakerOpen, setGolfMakerOpen] = useState(false);
  const [activeCustomGolf, setActiveCustomGolf] = useState<{
    course: GolfUgcCourse;
    verifyMode: boolean;
  } | null>(null);

  const [incomingArcadeUgc, setIncomingArcadeUgc] = useState<ArcadeUgcCreation | null>(() => decodeArcadeUgcFromUrl());
  const [myArcadeCreations, setMyArcadeCreations] = useState<ArcadeUgcCreation[]>(() => loadMyArcadeCreations());
  const [studioGame, setStudioGame] = useState<UgcGameId | null>(null);
  const [studioDraft, setStudioDraft] = useState<ArcadeUgcCreation>(() => createStarterUgc('ricochet', 'Player'));
  const [activeCustomUgc, setActiveCustomUgc] = useState<{
    creation: ArcadeUgcCreation;
    verifyMode: boolean;
  } | null>(null);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const activeCustomGolfRef = useRef(activeCustomGolf);
  activeCustomGolfRef.current = activeCustomGolf;
  const activeCustomUgcRef = useRef(activeCustomUgc);
  activeCustomUgcRef.current = activeCustomUgc;
  const activeClassicLudoConfigRef = useRef(activeClassicLudoConfig);
  activeClassicLudoConfigRef.current = activeClassicLudoConfig;

  // Keep progress in sync with Platform Shop & Central Session Coordinator
  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    window.addEventListener('gamepad-wallet-updated', sync);
    window.addEventListener('gamepad-shop-updated', sync);
    window.addEventListener('gamepad-session-updated', sync);
    return () => {
      window.removeEventListener('gamepad-wallet-updated', sync);
      window.removeEventListener('gamepad-shop-updated', sync);
      window.removeEventListener('gamepad-session-updated', sync);
    };
  }, []);

  const dailyDate = getTodayUTCDateString();
  const dailyNumber = getDailyNumber(dailyDate);

  const currentBestScore =
    activeGame === 'orbit'
      ? mode === 'daily'
        ? progress.dailyBestScores[dailyDate] ?? 0
        : progress.endlessBestScore
      : activeGame === 'horde'
      ? mode === 'daily'
        ? progress.hordeDailyBestScores[dailyDate] ?? 0
        : progress.hordeBestScore
      : activeGame === 'ricochet'
      ? mode === 'daily'
        ? progress.ricochetDailyBestScores[dailyDate] ?? 0
        : progress.ricochetBestScore
      : activeGame === 'stack'
      ? mode === 'daily'
        ? progress.stackDailyBestScores[dailyDate] ?? 0
        : progress.stackBestScore
      : activeGame === 'merge'
      ? mode === 'daily'
        ? progress.mergeDailyBestScores[dailyDate] ?? 0
        : progress.mergeBestScore
      : activeGame === 'slice'
      ? mode === 'daily'
        ? progress.sliceDailyBestScores[dailyDate] ?? 0
        : progress.sliceBestScore
      : activeGame === 'flip'
      ? mode === 'daily'
        ? progress.flipDailyBestScores[dailyDate] ?? 0
        : progress.flipBestScore
      : activeGame === 'golf'
      ? mode === 'daily'
        ? progress.golfDailyBestScores[dailyDate] ?? 0
        : progress.golfBestScore
      : activeGame === 'carrom'
      ? mode === 'daily'
        ? progress.carromDailyBestScores[dailyDate] ?? 0
        : progress.carromBestScore
      : activeGame === 'classic_ludo'
      ? mode === 'daily'
        ? progress.classicLudoDailyBestScores[dailyDate] ?? 0
        : progress.classicLudoBestScore
      : mode === 'daily'
      ? progress.ludoDailyBestScores[dailyDate] ?? 0
      : progress.ludoBestScore;

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) soundEngine.unlock();
      const updated = { ...prev, muted: nextMuted };
      saveProgress(updated);
      return updated;
    });
  }, []);

  const handleUpdatePlayerName = useCallback((name: string) => {
    setProgress((prev) => {
      const updated = { ...prev, playerName: name };
      saveProgress(updated);
      return updated;
    });
  }, []);

  const launchGame = useCallback(
    (
      game: GameId,
      nextMode: GameMode,
      duel?: DuelChallenge | null,
      classicConfig?: ClassicLudoMatchConfig | null
    ) => {
      soundEngine.unlock();
      const resolvedDuel =
        duel ?? (nextMode === 'duel' ? createBotDuelChallenge(game) : null);
      if (classicConfig !== undefined) {
        activeClassicLudoConfigRef.current = classicConfig;
        setActiveClassicLudoConfig(classicConfig);
      } else if (game !== 'classic_ludo') {
        activeClassicLudoConfigRef.current = null;
        setActiveClassicLudoConfig(null);
      }
      setActiveCustomGolf(null);
      setActiveCustomUgc(null);
      setActiveGame(game);
      setMode(nextMode);
      setActiveDuel(resolvedDuel);
      setLastRunStats(null);
      setPendingReviveStats(null);
      setUpgradeOptions([]);
      setSliceBoostUsed(false);
      setOrbitHud(INITIAL_ORBIT_HUD);
      setHordeHud(INITIAL_HORDE_HUD);
      setRicochetHud(INITIAL_RICOCHET_HUD);
      setStackHud(INITIAL_STACK_HUD);
      setMergeHud(INITIAL_MERGE_HUD);
      setSliceHud(INITIAL_SLICE_HUD);
      setFlipHud(INITIAL_FLIP_HUD);
      setGolfHud(INITIAL_GOLF_HUD);
      setCarromHud(INITIAL_CARROM_HUD);
      setLudoHud(INITIAL_LUDO_HUD);
      setClassicLudoHud(INITIAL_CLASSIC_LUDO_HUD);
      setGameState('PLAYING');
      setScreen('GAME');
      setRunNonce((n) => n + 1);
      window.scrollTo(0, 0);
    },
    []
  );

  const launchCustomClassicLudo = useCallback(
    (config: ClassicLudoMatchConfig) => {
      setClassicLudoSetupOpen(false);
      launchGame('classic_ludo', 'endless', null, config);
    },
    [launchGame]
  );

  const launchCustomGolf = useCallback((course: GolfUgcCourse, verifyMode: boolean) => {
    soundEngine.unlock();
    setGolfMakerOpen(false);
    setActiveCustomUgc(null);
    setActiveCustomGolf({ course, verifyMode });
    setActiveGame('golf');
    setMode('daily');
    setActiveDuel(null);
    setLastRunStats(null);
    setPendingReviveStats(null);
    setUpgradeOptions([]);
    setGolfHud(INITIAL_GOLF_HUD);
    setGameState('PLAYING');
    setScreen('GAME');
    setRunNonce((n) => n + 1);
    window.scrollTo(0, 0);
  }, []);

  const launchCustomArcadeUgc = useCallback((creation: ArcadeUgcCreation, verifyMode: boolean) => {
    soundEngine.unlock();
    setStudioGame(null);
    setActiveCustomGolf(null);
    const customPair = { creation, verifyMode };
    activeCustomUgcRef.current = customPair;
    setActiveCustomUgc(customPair);
    setActiveGame(creation.game);
    setMode('daily');
    setActiveDuel(null);
    setLastRunStats(null);
    setPendingReviveStats(null);
    setUpgradeOptions([]);
    setSliceBoostUsed(false);
    setOrbitHud(INITIAL_ORBIT_HUD);
    setHordeHud(INITIAL_HORDE_HUD);
    setRicochetHud(INITIAL_RICOCHET_HUD);
    setStackHud(INITIAL_STACK_HUD);
    setMergeHud(INITIAL_MERGE_HUD);
    setSliceHud(INITIAL_SLICE_HUD);
    setCarromHud(INITIAL_CARROM_HUD);
    setLudoHud(INITIAL_LUDO_HUD);
    setClassicLudoHud(INITIAL_CLASSIC_LUDO_HUD);
    setGameState('PLAYING');
    setScreen('GAME');
    setRunNonce((n) => n + 1);
    window.scrollTo(0, 0);
  }, []);

  const maybeShowInterstitial = useCallback(async () => {
    const curr = progressRef.current;
    if (curr.adFreePass || curr.runsSinceInterstitial < 4) return;
    await requestInterstitialAd();
    setProgress(resetInterstitialCounter());
  }, []);

  const handleRestartWithCadence = useCallback(
    async (game: GameId, nextMode: GameMode, duel?: DuelChallenge | null) => {
      if (adActionBusy) return;
      setAdActionBusy(true);
      try {
        await maybeShowInterstitial();
        launchGame(game, nextMode, duel);
      } finally {
        setAdActionBusy(false);
      }
    },
    [adActionBusy, launchGame, maybeShowInterstitial]
  );

  const handleAcceptDuel = useCallback(
    (duel: DuelChallenge) => {
      clearDuelQueryParam();
      setIncomingDuel(null);
      launchGame(duel.game, 'duel', duel);
    },
    [launchGame]
  );

  const handleDismissDuel = useCallback(() => {
    clearDuelQueryParam();
    setIncomingDuel(null);
  }, []);

  const handleRematch = useCallback(
    (game: GameId, seed: number, opponent: string, opponentScore: number) => {
      launchGame(game, 'duel', {
        id: generateDuelId(),
        game,
        seed,
        challenger: opponent,
        targetScore: opponentScore,
        targetMetric: 0,
      });
    },
    [launchGame]
  );

  const canSaveNewCreation = useCallback(
    (isAlreadySaved: boolean): boolean => {
      if (isAlreadySaved) return true;
      const totalSaved = myGolfCourses.length + myArcadeCreations.length;
      const entitlement = checkCustomUgcEntitlement(totalSaved);
      if (entitlement.allowed) return true;
      if (entitlement.upgradeReason === 'sign_in') {
        setUgcGateMessage('Sign in with Google to save more custom creations and unlock Creator Studio sharing.');
        triggerPlatformGoogleSignIn();
      } else {
        setUgcGateMessage('Free accounts include 2 saved creations. Unlock Creator Pass (400 Coins) or GamePad VIP for unlimited custom levels!');
        if (typeof (window as any).openPlatformShopModal === 'function') {
          (window as any).openPlatformShopModal();
        } else {
          setShopOpen(true);
        }
      }
      return false;
    },
    [myArcadeCreations.length, myGolfCourses.length]
  );

  const handleSaveGolfCourse = useCallback(
    (course: GolfUgcCourse) => {
      const exists = myGolfCourses.some((c) => c.id === course.id);
      if (!canSaveNewCreation(exists)) return;
      const next = saveMyGolfCourse(course);
      setMyGolfCourses(next);
      setGolfMakerDraft(course);
    },
    [canSaveNewCreation, myGolfCourses]
  );

  const handleDeleteGolfCourse = useCallback((id: string) => {
    const next = deleteMyGolfCourse(id);
    setMyGolfCourses(next);
    setGolfMakerDraft((prev) =>
      prev.id === id ? next[0] ?? createStarterGolfCourse(progressRef.current.playerName) : prev
    );
  }, []);

  const handleOpenGolfMaker = useCallback(() => {
    setMyGolfCourses((prev) => {
      const latest = loadMyGolfCourses();
      if (latest.length > 0 && !latest.some((c) => c.id === golfMakerDraft.id)) {
        setGolfMakerDraft(latest[0]);
      } else if (prev.length === 0 && latest.length === 0) {
        setGolfMakerDraft(createStarterGolfCourse(progressRef.current.playerName));
      }
      return latest;
    });
    setGolfMakerOpen(true);
  }, [golfMakerDraft.id]);

  const handlePlayGolfUgc = useCallback(
    (course: GolfUgcCourse) => {
      clearGolfUgcQueryParam();
      setIncomingGolfUgc(null);
      launchCustomGolf(course, false);
    },
    [launchCustomGolf]
  );

  const handleRemixGolfUgc = useCallback((course: GolfUgcCourse) => {
    clearGolfUgcQueryParam();
    setIncomingGolfUgc(null);
    const remixed: GolfUgcCourse = {
      ...course,
      id: `ugc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${course.title} Remix`.slice(0, 28),
      author: progressRef.current.playerName,
      verified: false,
      verifiedStrokes: undefined,
      createdAt: Date.now(),
      level: JSON.parse(JSON.stringify(course.level)),
    };
    setGolfMakerDraft(remixed);
    setGolfMakerOpen(true);
  }, []);

  const handleDismissGolfUgc = useCallback(() => {
    clearGolfUgcQueryParam();
    setIncomingGolfUgc(null);
  }, []);

  const handleSaveArcadeCreation = useCallback(
    (creation: ArcadeUgcCreation) => {
      const exists = myArcadeCreations.some((c) => c.id === creation.id);
      if (!canSaveNewCreation(exists)) return;
      const next = saveMyArcadeCreation(creation);
      setMyArcadeCreations(next);
      setStudioDraft(creation);
    },
    [canSaveNewCreation, myArcadeCreations]
  );

  const handleDeleteArcadeCreation = useCallback((id: string) => {
    const next = deleteMyArcadeCreation(id);
    setMyArcadeCreations(next);
    setStudioDraft((prev) => {
      if (prev.id !== id) return prev;
      const sameGame = next.find((item) => item.game === prev.game);
      return sameGame ?? createStarterUgc(prev.game, progressRef.current.playerName);
    });
  }, []);

  const handleOpenArcadeStudio = useCallback((game: UgcGameId) => {
    const latest = loadMyArcadeCreations();
    setMyArcadeCreations(latest);
    const existing = latest.find((item) => item.game === game);
    setStudioDraft(existing ?? createStarterUgc(game, progressRef.current.playerName));
    setStudioGame(game);
  }, []);

  const handlePlayArcadeUgc = useCallback(
    (creation: ArcadeUgcCreation) => {
      clearArcadeUgcQueryParam();
      setIncomingArcadeUgc(null);
      launchCustomArcadeUgc(creation, false);
    },
    [launchCustomArcadeUgc]
  );

  const handleRemixArcadeUgc = useCallback((creation: ArcadeUgcCreation) => {
    clearArcadeUgcQueryParam();
    setIncomingArcadeUgc(null);
    const remixed: ArcadeUgcCreation = {
      ...creation,
      id: generateUgcId(),
      title: `${creation.title} Remix`.slice(0, 28),
      author: progressRef.current.playerName,
      verified: false,
      verifiedMetric: undefined,
      createdAt: Date.now(),
      data: JSON.parse(JSON.stringify(creation.data)),
    };
    setStudioDraft(remixed);
    setStudioGame(creation.game);
  }, []);

  const handleDismissArcadeUgc = useCallback(() => {
    clearArcadeUgcQueryParam();
    setIncomingArcadeUgc(null);
  }, []);

  const handleBackToHub = useCallback(
    async (fromFinishedRun = false) => {
      if (adActionBusy) return;
      const wasVerifyingGolf = activeCustomGolfRef.current?.verifyMode ?? false;
      const verifyingArcadeGame = activeCustomUgcRef.current?.verifyMode
        ? activeCustomUgcRef.current.creation.game
        : null;
      if (fromFinishedRun && !wasVerifyingGolf && !verifyingArcadeGame) {
        setAdActionBusy(true);
        try {
          await maybeShowInterstitial();
        } finally {
          setAdActionBusy(false);
        }
      }
      orbitEngineRef.current?.stopLoop();
      orbitEngineRef.current = null;
      hordeEngineRef.current?.stopLoop();
      hordeEngineRef.current = null;
      ricochetEngineRef.current?.stopLoop();
      ricochetEngineRef.current = null;
      stackEngineRef.current?.stopLoop();
      stackEngineRef.current = null;
      mergeEngineRef.current?.stopLoop();
      mergeEngineRef.current = null;
      sliceEngineRef.current?.stopLoop();
      sliceEngineRef.current = null;
      flipEngineRef.current?.stopLoop();
      flipEngineRef.current = null;
      golfEngineRef.current?.stopLoop();
      golfEngineRef.current = null;
      carromEngineRef.current?.stopLoop();
      carromEngineRef.current = null;
      ludoEngineRef.current?.stopLoop();
      ludoEngineRef.current = null;
      classicLudoEngineRef.current?.stopLoop();
      classicLudoEngineRef.current = null;
      setLastRunStats(null);
      setPendingReviveStats(null);
      setUpgradeOptions([]);
      setActiveDuel(null);
      setActiveCustomGolf(null);
      setActiveCustomUgc(null);
      activeCustomUgcRef.current = null;
      setActiveClassicLudoConfig(null);
      activeClassicLudoConfigRef.current = null;
      setScreen('HUB');
      if (wasVerifyingGolf) {
        setGolfMakerOpen(true);
      } else if (verifyingArcadeGame) {
        setStudioGame(verifyingArcadeGame);
      }
      window.scrollTo(0, 0);
    },
    [adActionBusy, maybeShowInterstitial]
  );

  const handleSelectBladeSkin = useCallback((skin: BladeSkin) => {
    setProgress((prev) => {
      if (!prev.sliceUnlockedBlades.includes(skin)) return prev;
      sliceEngineRef.current?.setBladeSkin(skin);
      const updated = {
        ...prev,
        sliceBladeSkin: skin,
        equippedCosmetics: { ...prev.equippedCosmetics, slice: skin },
      };
      saveProgress(updated);
      return updated;
    });
  }, []);

  const handleToggleLaserGuide = useCallback(() => {
    sliceEngineRef.current?.toggleLaserGuide();
  }, []);

  const finalizeGameOver = useCallback((stats: RunStats) => {
    const { progress: updated, isNewBest } = recordRunResult(stats);
    setProgress(updated);
    setPendingReviveStats(null);

    // Report raw gameplay facts to the central coordinator (zero coin math in game modules)
    const platformGameId = ARCADE_ID_TO_PLATFORM_SLUG[stats.game];
    const scorePayload = {
      gameId: platformGameId,
      rawScore: Math.max(0, Math.round(stats.score)),
      won: stats.failureReason === 'complete' || stats.score > 0,
      mode: (stats.mode === 'daily' ? 'daily' : 'arcade') as 'daily' | 'arcade',
      challengeDate: stats.dailyDate,
      isRanked: stats.mode === 'daily',
      showToastFallback: false,
    };

    const estimate = previewGameScore(scorePayload);
    setLastRunStats({
      ...stats,
      isNewBest,
      coinsEarned: estimate.coinsEarned,
      coinCapReached: estimate.coinCapReached,
      dailyRewardCap: estimate.dailyRewardCap,
    });
    setGameState('GAME_OVER');

    void reportGameScore(scorePayload).then((outcome) => {
      setProgress(loadProgress());
      setLastRunStats((prev) =>
        prev
          ? {
              ...prev,
              coinsEarned: outcome.persisted ? outcome.coinsAwarded : outcome.evaluation.coinsEarned,
              coinCapReached: outcome.coinCapReached ?? outcome.evaluation.coinCapReached,
              dailyRewardCap: outcome.dailyRewardCap ?? outcome.evaluation.dailyRewardCap,
              rewardedRunsToday: outcome.rewardedRunsToday,
            }
          : prev
      );
    });
  }, []);

  const handleEngineGameOver = useCallback(
    (stats: RunStats) => {
      if (stats.mode === 'endless' && stats.canRevive) {
        setPendingReviveStats(stats);
        setGameState('PAUSED');
        return;
      }
      finalizeGameOver(stats);
    },
    [finalizeGameOver]
  );

  const pauseActiveEngine = useCallback(() => {
    orbitEngineRef.current?.pause();
    hordeEngineRef.current?.pause();
    ricochetEngineRef.current?.pause();
    stackEngineRef.current?.pause();
    mergeEngineRef.current?.pause();
    sliceEngineRef.current?.pause();
    flipEngineRef.current?.pause();
    golfEngineRef.current?.pause();
    carromEngineRef.current?.pause();
    ludoEngineRef.current?.pause();
    classicLudoEngineRef.current?.pause();
    setGameState('PAUSED');
  }, []);

  const resumeActiveEngine = useCallback(() => {
    orbitEngineRef.current?.resume();
    hordeEngineRef.current?.resume();
    ricochetEngineRef.current?.resume();
    stackEngineRef.current?.resume();
    mergeEngineRef.current?.resume();
    sliceEngineRef.current?.resume();
    flipEngineRef.current?.resume();
    golfEngineRef.current?.resume();
    carromEngineRef.current?.resume();
    ludoEngineRef.current?.resume();
    classicLudoEngineRef.current?.resume();
    setGameState('PLAYING');
  }, []);

  const executeRevive = useCallback(() => {
    if (!pendingReviveStats) return;
    const game = pendingReviveStats.game;
    setPendingReviveStats(null);
    setGameState('PLAYING');

    if (game === 'orbit') {
      orbitEngineRef.current?.reviveRun();
    } else if (game === 'horde') {
      hordeEngineRef.current?.reviveRun();
    } else if (game === 'ricochet') {
      ricochetEngineRef.current?.reviveRun();
    } else if (game === 'stack') {
      stackEngineRef.current?.reviveRun();
    } else if (game === 'merge') {
      mergeEngineRef.current?.reviveRun();
    } else if (game === 'slice') {
      sliceEngineRef.current?.reviveRun();
    } else if (game === 'flip') {
      flipEngineRef.current?.reviveRun();
    } else if (game === 'golf') {
      golfEngineRef.current?.reviveRun();
    } else if (game === 'carrom') {
      carromEngineRef.current?.reviveRun();
    } else if (game === 'classic_ludo') {
      classicLudoEngineRef.current?.reviveRun();
    } else if (game === 'ludo') {
      ludoEngineRef.current?.reviveRun();
    }
  }, [pendingReviveStats]);

  const handleReviveWithAd = useCallback(async () => {
    if (!pendingReviveStats || adActionBusy) return;
    setAdActionBusy(true);
    try {
      const outcome = await requestRewardedAd(
        'rewarded_revive',
        `${getGameLabel(pendingReviveStats.game)} Second Chance`,
        'Continue Endless Run'
      );
      if (outcome.completed) {
        executeRevive();
      }
    } finally {
      setAdActionBusy(false);
    }
  }, [adActionBusy, executeRevive, pendingReviveStats]);

  const handleReviveWithCoins = useCallback(async () => {
    if (!pendingReviveStats || adActionBusy) return;
    setAdActionBusy(true);
    try {
      const res = await spendPlatformCoinsAsync({
        amount: ENDLESS_REVIVE_COIN_COST,
        reason: 'arcade_endless_revive',
        referenceId: pendingReviveStats.game,
      });
      setProgress(loadProgress());
      if (res.ok) {
        executeRevive();
      }
    } finally {
      setAdActionBusy(false);
    }
  }, [adActionBusy, executeRevive, pendingReviveStats]);

  const applyEndlessBoost = useCallback(() => {
    if (activeGame === 'orbit') {
      orbitEngineRef.current?.applyEndlessMagnetBoost();
    } else if (activeGame === 'horde') {
      const opened = hordeEngineRef.current?.applyEndlessStarterDraft();
      if (opened) setGameState('LEVEL_UP');
    } else if (activeGame === 'ricochet') {
      ricochetEngineRef.current?.applyEndlessTriBounceBoost();
    } else if (activeGame === 'stack') {
      stackEngineRef.current?.applyEndlessSlowBoost();
    } else if (activeGame === 'merge') {
      mergeEngineRef.current?.applyEndlessSwapBoost();
    } else if (activeGame === 'slice') {
      sliceEngineRef.current?.grantEndlessLaserGuides(2);
      setSliceBoostUsed(true);
    } else if (activeGame === 'flip') {
      flipEngineRef.current?.applyEndlessShieldBoost();
    } else if (activeGame === 'golf') {
      golfEngineRef.current?.applyEndlessProAimBoost();
    } else if (activeGame === 'carrom') {
      carromEngineRef.current?.applyEndlessPrecisionBoost();
    } else if (activeGame === 'classic_ludo') {
      classicLudoEngineRef.current?.applyEndlessLoadedSix();
    } else if (activeGame === 'ludo') {
      ludoEngineRef.current?.applyEndlessLoadedSixBoost();
    }
  }, [activeGame]);

  const handleBoostWithAd = useCallback(async () => {
    if (mode !== 'endless' || adActionBusy) return;
    setAdActionBusy(true);
    pauseActiveEngine();
    try {
      const outcome = await requestRewardedAd(
        'rewarded_boost',
        `${getGameLabel(activeGame)} Tactical Boost`,
        BOOST_LABELS[activeGame]
      );
      if (outcome.completed) {
        resumeActiveEngine();
        applyEndlessBoost();
        return;
      }
      resumeActiveEngine();
    } finally {
      setAdActionBusy(false);
    }
  }, [activeGame, adActionBusy, applyEndlessBoost, mode, pauseActiveEngine, resumeActiveEngine]);

  const handleBoostWithCoins = useCallback(async () => {
    if (mode !== 'endless' || adActionBusy) return;
    setAdActionBusy(true);
    try {
      const res = await spendPlatformCoinsAsync({
        amount: ENDLESS_BOOST_COIN_COST,
        reason: 'arcade_endless_boost',
        referenceId: activeGame,
      });
      setProgress(loadProgress());
      if (res.ok) {
        applyEndlessBoost();
      }
    } finally {
      setAdActionBusy(false);
    }
  }, [activeGame, adActionBusy, applyEndlessBoost, mode]);

  const handleWatchShopCoins = useCallback(async () => {
    const outcome = await requestRewardedAd(
      'rewarded_shop_coins',
      'Arcade Coin Drop',
      `+${REWARDED_SHOP_COINS} Arcade Coins`
    );
    if (outcome.completed) {
      await claimRewardedCoinDropAsync();
      setProgress(loadProgress());
    }
  }, []);

  const handleBuyOrEquipCosmetic = useCallback(async (item: CosmeticItem) => {
    await buyOrEquipCosmeticAsync(item.id);
    setProgress(loadProgress());
  }, []);

  const handleUnlockAdFreePass = useCallback(async () => {
    await purchasePlatformPassAsync('ad_free');
    setProgress(loadProgress());
  }, []);

  const handleTogglePause = useCallback(() => {
    const engine =
      activeGame === 'orbit'
        ? orbitEngineRef.current
        : activeGame === 'horde'
        ? hordeEngineRef.current
        : activeGame === 'ricochet'
        ? ricochetEngineRef.current
        : activeGame === 'stack'
        ? stackEngineRef.current
        : activeGame === 'merge'
        ? mergeEngineRef.current
        : activeGame === 'slice'
        ? sliceEngineRef.current
        : activeGame === 'flip'
        ? flipEngineRef.current
        : activeGame === 'golf'
        ? golfEngineRef.current
        : activeGame === 'carrom'
        ? carromEngineRef.current
        : activeGame === 'classic_ludo'
        ? classicLudoEngineRef.current
        : ludoEngineRef.current;
    if (!engine) return;
    if (engine.getState() === 'PLAYING') {
      engine.pause();
      setGameState('PAUSED');
    } else if (engine.getState() === 'PAUSED') {
      engine.resume();
      setGameState('PLAYING');
    }
  }, [activeGame]);

  const handlePickUpgrade = useCallback((upgradeId: string) => {
    setUpgradeOptions([]);
    setGameState('PLAYING');
    hordeEngineRef.current?.applyUpgrade(upgradeId);
  }, []);

  const routeBootedRef = useRef(false);
  useEffect(() => {
    if (routeBootedRef.current) return;
    routeBootedRef.current = true;
    const targetGame = detectRouteGame();
    if (targetGame && !incomingDuel && !incomingGolfUgc && !incomingArcadeUgc) {
      launchGame(targetGame, 'daily', null, null);
    }
  }, [incomingArcadeUgc, incomingDuel, incomingGolfUgc, launchGame]);

  // Keep equipped cosmetics synchronized on active engines
  useEffect(() => {
    orbitEngineRef.current?.setTrailSkin(progress.equippedCosmetics.orbit);
    hordeEngineRef.current?.setHullSkin(progress.equippedCosmetics.horde);
    ricochetEngineRef.current?.setBlasterSkin(progress.equippedCosmetics.ricochet);
    stackEngineRef.current?.setTowerSkin(progress.equippedCosmetics.stack);
    mergeEngineRef.current?.setJarSkin(progress.equippedCosmetics.merge);
    sliceEngineRef.current?.setBladeSkin(progress.sliceBladeSkin);
    flipEngineRef.current?.setRunnerSkin(progress.equippedCosmetics.flip);
    golfEngineRef.current?.setBallSkin(progress.equippedCosmetics.golf);
    carromEngineRef.current?.setStrikerSkin(progress.equippedCosmetics.carrom);
    ludoEngineRef.current?.setPawnSkin(progress.equippedCosmetics.ludo);
    classicLudoEngineRef.current?.setBoardTheme(progress.equippedCosmetics.classic_ludo);
  }, [progress.equippedCosmetics, progress.sliceBladeSkin]);

  // Mount and start active game engine when entering GAME screen or starting a new run
  useEffect(() => {
    if (screen !== 'GAME') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const skins = progressRef.current.equippedCosmetics;

    const customUgc = activeCustomUgcRef.current;

    const completeUgcVerification = (
      verifiedCreation: ArcadeUgcCreation,
      metric: number,
      stopFn: () => void
    ) => {
      const updated: ArcadeUgcCreation = {
        ...verifiedCreation,
        verified: true,
        verifiedMetric: metric,
      };
      const nextList = saveMyArcadeCreation(updated);
      setMyArcadeCreations(nextList);
      setStudioDraft(updated);
      stopFn();
      setActiveCustomUgc(null);
      activeCustomUgcRef.current = null;
      setScreen('HUB');
      setStudioGame(updated.game);
      window.scrollTo(0, 0);
    };

    if (activeGame === 'orbit') {
      const engine = new OrbitSnapEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setOrbitHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.orbit
      );
      orbitEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'orbit') {
        const c = customUgc.creation as ArcadeUgcCreation<'orbit'>;
        engine.startCustomConstellation(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (score) =>
            completeUgcVerification(c, score, () => {
              engine.stopLoop();
              orbitEngineRef.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        orbitEngineRef.current = null;
      };
    } else if (activeGame === 'horde') {
      const engine = new TinyHordeEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setHordeHud(snapshot),
          onLevelUp: (options) => {
            setUpgradeOptions(options);
            setGameState('LEVEL_UP');
          },
          onGameOver: handleEngineGameOver,
        },
        skins.horde
      );
      hordeEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'horde') {
        const c = customUgc.creation as ArcadeUgcCreation<'horde'>;
        engine.startCustomSector(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (kills) =>
            completeUgcVerification(c, kills, () => {
              engine.stopLoop();
              hordeEngineRef.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        hordeEngineRef.current = null;
      };
    } else if (activeGame === 'stack') {
      const engine = new StackCrushEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setStackHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.stack
      );
      stackEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'stack') {
        const c = customUgc.creation as ArcadeUgcCreation<'stack'>;
        engine.startCustomChallenge(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (floors) =>
            completeUgcVerification(c, floors, () => {
              engine.stopLoop();
              stackEngineRef.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        stackEngineRef.current = null;
      };
    } else if (activeGame === 'merge') {
      const engine = new MergeDropEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setMergeHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.merge
      );
      mergeEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'merge') {
        const c = customUgc.creation as ArcadeUgcCreation<'merge'>;
        engine.startCustomChallenge(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (score) =>
            completeUgcVerification(c, score, () => {
              engine.stopLoop();
              mergeEngineRef.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        mergeEngineRef.current = null;
      };
    } else if (activeGame === 'slice') {
      const engine = new SliceBalanceEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setSliceHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        progressRef.current.sliceBladeSkin
      );
      sliceEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'slice') {
        const c = customUgc.creation as ArcadeUgcCreation<'slice'>;
        engine.startCustomShape(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (errPct) =>
            completeUgcVerification(c, Number(errPct.toFixed(1)), () => {
              engine.stopLoop();
              sliceEngineRef.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        sliceEngineRef.current = null;
      };
    } else if (activeGame === 'flip') {
      const engine = new FlipStickEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setFlipHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.flip
      );
      flipEngineRef.current = engine;
      engine.startRun(mode, activeDuel);

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        flipEngineRef.current = null;
      };
    } else if (activeGame === 'ricochet') {
      const engine = new RicochetEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setRicochetHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.ricochet
      );
      ricochetEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'ricochet') {
        const c = customUgc.creation as ArcadeUgcCreation<'ricochet'>;
        engine.startCustomPuzzle(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (shotsUsed) =>
            completeUgcVerification(c, shotsUsed, () => {
              engine.stopLoop();
              ricochetEngineRef.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        ricochetEngineRef.current = null;
      };
    } else if (activeGame === 'carrom') {
      const engine = new CarromEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setCarromHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.carrom
      );
      carromEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'carrom') {
        const c = customUgc.creation as ArcadeUgcCreation<'carrom'>;
        engine.startCustomTrickshot(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (shotsUsed) =>
            completeUgcVerification(c, shotsUsed, () => {
              engine.stopLoop();
              carromEngineRef.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        carromEngineRef.current = null;
      };
    } else if (activeGame === 'ludo') {
      const engine = new LudoEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setLudoHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.ludo
      );
      ludoEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'ludo') {
        const c = customUgc.creation as ArcadeUgcCreation<'ludo'>;
        engine.startCustomPreset(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (turns) =>
            completeUgcVerification(c, turns, () => {
              engine.stopLoop();
              ludoEngineRef.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        ludoEngineRef.current = null;
      };
    } else if (activeGame === 'classic_ludo') {
      const engine = new ClassicLudoEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setClassicLudoHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.classic_ludo
      );
      classicLudoEngineRef.current = engine;
      if (customUgc && customUgc.creation.game === 'classic_ludo') {
        const c = customUgc.creation as ArcadeUgcCreation<'classic_ludo'>;
        engine.startCustomPreset(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (turns) =>
            completeUgcVerification(c, turns, () => {
              engine.stopLoop();
              classicLudoEngineRef.current = null;
            }),
        });
      } else {
        engine.startRun(
          mode,
          activeDuel,
          activeClassicLudoConfigRef.current ?? undefined
        );
      }

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        classicLudoEngineRef.current = null;
      };
    } else {
      const engine = new PocketGolfEngine(
        canvas,
        {
          onHudUpdate: (snapshot) => setGolfHud(snapshot),
          onGameOver: handleEngineGameOver,
        },
        skins.golf
      );
      golfEngineRef.current = engine;
      const customGolf = activeCustomGolfRef.current;
      if (customGolf) {
        engine.startCustomHole(customGolf.course.level, {
          title: customGolf.course.title,
          verifyMode: customGolf.verifyMode,
          onVerified: (strokes) => {
            const verifiedCourse: GolfUgcCourse = {
              ...customGolf.course,
              verified: true,
              verifiedStrokes: strokes,
              level: {
                ...customGolf.course.level,
                biome: customGolf.course.biome,
                par: customGolf.course.par,
              },
            };
            const nextList = saveMyGolfCourse(verifiedCourse);
            setMyGolfCourses(nextList);
            setGolfMakerDraft(verifiedCourse);
            engine.stopLoop();
            golfEngineRef.current = null;
            setActiveCustomGolf(null);
            setScreen('HUB');
            setGolfMakerOpen(true);
            window.scrollTo(0, 0);
          },
        });
      } else {
        engine.startRun(mode, activeDuel);
      }

      const onResize = () => engine.resize();
      const onVis = () => {
        if (document.hidden && engine.getState() === 'PLAYING') {
          engine.pause();
          setGameState('PAUSED');
        }
      };
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', onVis);
      return () => {
        window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        engine.stopLoop();
        golfEngineRef.current = null;
      };
    }
  }, [screen, activeGame, mode, activeDuel, runNonce, handleEngineGameOver]);

  // Keyboard bindings during active game
  useEffect(() => {
    if (screen !== 'GAME') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (activeGame === 'horde') {
        hordeEngineRef.current?.handleKeyDown(e.code);
      } else if (activeGame === 'merge') {
        mergeEngineRef.current?.handleKeyDown(e.code);
      }

      if (e.repeat) return;

      if (pendingReviveStats || adActionBusy) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (e.code === 'KeyR' && (gameState === 'PLAYING' || gameState === 'GAME_OVER')) {
        e.preventDefault();
        if (activeCustomGolfRef.current) {
          launchCustomGolf(activeCustomGolfRef.current.course, activeCustomGolfRef.current.verifyMode);
        } else if (activeCustomUgcRef.current) {
          launchCustomArcadeUgc(activeCustomUgcRef.current.creation, activeCustomUgcRef.current.verifyMode);
        } else if (gameState === 'GAME_OVER') {
          void handleRestartWithCadence(activeGame, mode, activeDuel);
        } else {
          launchGame(activeGame, mode, activeDuel);
        }
        return;
      }

      if (activeGame === 'horde' && gameState === 'LEVEL_UP') {
        if (e.code === 'Digit1' && upgradeOptions[0]) {
          e.preventDefault();
          handlePickUpgrade(upgradeOptions[0].id);
        } else if (e.code === 'Digit2' && upgradeOptions[1]) {
          e.preventDefault();
          handlePickUpgrade(upgradeOptions[1].id);
        } else if (e.code === 'Digit3' && upgradeOptions[2]) {
          e.preventDefault();
          handlePickUpgrade(upgradeOptions[2].id);
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter') {
        if (activeGame === 'orbit' && gameState === 'PLAYING' && e.code !== 'ArrowDown') {
          e.preventDefault();
          soundEngine.unlock();
          orbitEngineRef.current?.triggerAction();
        } else if (activeGame === 'stack' && gameState === 'PLAYING' && e.code !== 'ArrowUp') {
          e.preventDefault();
          soundEngine.unlock();
          stackEngineRef.current?.triggerDrop();
        } else if (activeGame === 'merge' && gameState === 'PLAYING' && e.code !== 'ArrowUp') {
          e.preventDefault();
          soundEngine.unlock();
          mergeEngineRef.current?.triggerDrop();
        } else if (activeGame === 'flip' && gameState === 'PLAYING') {
          e.preventDefault();
          soundEngine.unlock();
          flipEngineRef.current?.flipGravity();
        } else if (activeGame === 'ludo' && gameState === 'PLAYING' && e.code !== 'ArrowDown') {
          e.preventDefault();
          soundEngine.unlock();
          ludoEngineRef.current?.triggerAction();
        } else if (activeGame === 'classic_ludo' && gameState === 'PLAYING' && e.code !== 'ArrowDown') {
          e.preventDefault();
          soundEngine.unlock();
          classicLudoEngineRef.current?.handleSpaceAction();
        } else if (gameState === 'GAME_OVER' && e.code !== 'ArrowDown') {
          e.preventDefault();
          void handleRestartWithCadence(activeGame, mode, activeDuel);
        } else if (gameState === 'PAUSED' && e.code !== 'ArrowDown') {
          e.preventDefault();
          handleTogglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (activeGame === 'horde') {
        hordeEngineRef.current?.handleKeyUp(e.code);
      } else if (activeGame === 'merge') {
        mergeEngineRef.current?.handleKeyUp(e.code);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    screen,
    activeGame,
    gameState,
    mode,
    activeDuel,
    upgradeOptions,
    pendingReviveStats,
    adActionBusy,
    handleToggleMute,
    handleTogglePause,
    handlePickUpgrade,
    handleRestartWithCadence,
    launchCustomArcadeUgc,
    launchCustomGolf,
    launchGame,
  ]);

  const activeBoostUsed =
    activeGame === 'orbit'
      ? orbitHud.boostUsed
      : activeGame === 'horde'
      ? hordeHud.boostUsed
      : activeGame === 'ricochet'
      ? ricochetHud.boostUsed
      : activeGame === 'stack'
      ? stackHud.boostUsed
      : activeGame === 'merge'
      ? mergeHud.boostUsed
      : activeGame === 'slice'
      ? sliceBoostUsed
      : activeGame === 'flip'
      ? flipHud.boostUsed
      : activeGame === 'golf'
      ? golfHud.boostUsed
      : activeGame === 'carrom'
      ? carromHud.boostUsed
      : activeGame === 'classic_ludo'
      ? classicLudoHud.boostUsed
      : ludoHud.boostUsed;

  const showEndlessBoostBar =
    mode === 'endless' && gameState === 'PLAYING' && !pendingReviveStats && !activeBoostUsed;

  if (screen === 'HUB') {
    const ugcCountsByGame: Partial<Record<UgcGameId, number>> = {};
    for (const item of myArcadeCreations) {
      ugcCountsByGame[item.game] = (ugcCountsByGame[item.game] ?? 0) + 1;
    }

    return (
      <>
        <HubView
          progress={progress}
          dailyNumber={dailyNumber}
          dailyDate={dailyDate}
          incomingDuel={incomingDuel}
          incomingGolfUgc={incomingGolfUgc}
          incomingArcadeUgc={incomingArcadeUgc}
          myGolfCoursesCount={myGolfCourses.length}
          ugcCountsByGame={ugcCountsByGame}
          onAcceptDuel={handleAcceptDuel}
          onDismissDuel={handleDismissDuel}
          onPlayGolfUgc={handlePlayGolfUgc}
          onRemixGolfUgc={handleRemixGolfUgc}
          onDismissGolfUgc={handleDismissGolfUgc}
          onOpenGolfMaker={handleOpenGolfMaker}
          onPlayArcadeUgc={handlePlayArcadeUgc}
          onRemixArcadeUgc={handleRemixArcadeUgc}
          onDismissArcadeUgc={handleDismissArcadeUgc}
          onOpenArcadeStudio={handleOpenArcadeStudio}
          onOpenClassicLudoSetup={() => setClassicLudoSetupOpen(true)}
          onLaunchGame={(game, nextMode) => launchGame(game, nextMode, null, null)}
          onRematch={handleRematch}
          onUpdatePlayerName={handleUpdatePlayerName}
          onToggleMute={handleToggleMute}
          onOpenShop={() => {
            if (typeof (window as any).openPlatformShopModal === 'function') {
              (window as any).openPlatformShopModal();
            } else {
              setShopOpen(true);
            }
          }}
        />
        {ugcGateMessage && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] px-4 py-3 rounded-2xl bg-[#0F1733] border border-amber-400/50 text-xs sm:text-sm text-amber-100 shadow-2xl flex items-center justify-between gap-3">
            <span>{ugcGateMessage}</span>
            <button
              type="button"
              onClick={() => setUgcGateMessage(null)}
              className="shrink-0 text-amber-300 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
        {studioPickerOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-[#0D1426] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">Creator Studio</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Design, test, and share custom levels or house rules across 10 games.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStudioPickerOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => { setStudioPickerOpen(false); handleOpenGolfMaker(); }}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-left cursor-pointer transition-colors"
                >
                  <div className="text-sm font-bold text-white">Pocket Golf — Course Maker</div>
                  <div className="text-xs text-slate-400 mt-0.5">Rails, bumpers, portals &amp; par targets</div>
                </button>
                {(['ricochet', 'horde', 'carrom', 'orbit', 'slice', 'classic_ludo', 'ludo', 'merge', 'stack'] as UgcGameId[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => { setStudioPickerOpen(false); handleOpenArcadeStudio(g); }}
                    className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer transition-colors"
                  >
                    <div className="text-sm font-bold text-white">{getGameLabel(g)}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {g === 'ricochet' ? 'Puzzle Maker' : g === 'horde' ? 'Sector Architect' : g === 'carrom' ? 'Trickshot Maker' : g === 'orbit' ? 'Constellation Editor' : g === 'slice' ? 'Shape Studio' : g === 'classic_ludo' || g === 'ludo' ? 'House Rules Lab' : 'Challenge Designer'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {shopOpen && (
          <ShopModal
            progress={progress}
            onClose={() => setShopOpen(false)}
            onWatchRewardCoins={handleWatchShopCoins}
            onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
            onUnlockAdFreePass={handleUnlockAdFreePass}
          />
        )}
        {classicLudoSetupOpen && (
          <ClassicLudoSetupModal
            playerName={progress.playerName}
            initialConfig={activeClassicLudoConfig ?? undefined}
            onStartMatch={launchCustomClassicLudo}
            onClose={() => setClassicLudoSetupOpen(false)}
          />
        )}
        {golfMakerOpen && (
          <GolfMakerModal
            initialCourse={golfMakerDraft}
            myCourses={myGolfCourses}
            playerName={progress.playerName}
            onClose={() => setGolfMakerOpen(false)}
            onSaveCourse={handleSaveGolfCourse}
            onTestVerify={(course) => launchCustomGolf(course, true)}
            onPlayCourse={(course) => launchCustomGolf(course, false)}
            onDeleteCourse={handleDeleteGolfCourse}
          />
        )}
        {studioGame && isSpatialUgcGame(studioGame) && (
          <SpatialUgcModal
            game={studioGame as 'ricochet' | 'horde' | 'carrom' | 'orbit' | 'slice'}
            initialCreation={
              studioDraft.game === studioGame
                ? (studioDraft as ArcadeUgcCreation<'ricochet' | 'horde' | 'carrom' | 'orbit' | 'slice'>)
                : createStarterUgc(
                    studioGame as 'ricochet' | 'horde' | 'carrom' | 'orbit' | 'slice',
                    progress.playerName
                  )
            }
            myCreations={myArcadeCreations}
            playerName={progress.playerName}
            onClose={() => setStudioGame(null)}
            onSaveCreation={handleSaveArcadeCreation}
            onTestVerify={(creation) => launchCustomArcadeUgc(creation, true)}
            onPlayCreation={(creation) => launchCustomArcadeUgc(creation, false)}
            onDeleteCreation={handleDeleteArcadeCreation}
          />
        )}
        {studioGame && !isSpatialUgcGame(studioGame) && (
          <RulesUgcModal
            game={studioGame as 'classic_ludo' | 'ludo' | 'merge' | 'stack'}
            initialCreation={
              studioDraft.game === studioGame
                ? (studioDraft as ArcadeUgcCreation<'classic_ludo' | 'ludo' | 'merge' | 'stack'>)
                : createStarterUgc(
                    studioGame as 'classic_ludo' | 'ludo' | 'merge' | 'stack',
                    progress.playerName
                  )
            }
            myCreations={myArcadeCreations}
            playerName={progress.playerName}
            onClose={() => setStudioGame(null)}
            onSaveCreation={handleSaveArcadeCreation}
            onTestVerify={(creation) => launchCustomArcadeUgc(creation, true)}
            onPlayCreation={(creation) => launchCustomArcadeUgc(creation, false)}
            onDeleteCreation={handleDeleteArcadeCreation}
          />
        )}
        <AdModal />
      </>
    );
  }

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[#060914] select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          if (gameState !== 'PLAYING') return;
          soundEngine.unlock();
          if (activeGame === 'orbit') {
            orbitEngineRef.current?.triggerAction();
          } else if (activeGame === 'stack') {
            stackEngineRef.current?.triggerDrop();
          } else if (activeGame === 'flip') {
            flipEngineRef.current?.flipGravity();
          } else if (activeGame === 'ludo') {
            ludoEngineRef.current?.handlePointerDown(e.clientX, e.clientY);
          } else if (activeGame === 'classic_ludo') {
            classicLudoEngineRef.current?.handlePointerDown(e.clientX, e.clientY);
          } else if (activeGame === 'ricochet') {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            ricochetEngineRef.current?.handlePointerDown(e.clientX, e.clientY);
          } else if (activeGame === 'carrom') {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            carromEngineRef.current?.handlePointerDown(e.clientX, e.clientY);
          } else if (activeGame === 'golf') {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            golfEngineRef.current?.handlePointerDown(e.clientX, e.clientY);
          } else if (activeGame === 'merge') {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            mergeEngineRef.current?.handlePointerDown(e.pointerId, e.clientX);
          } else if (activeGame === 'slice') {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            sliceEngineRef.current?.handlePointerDown(e.pointerId, e.clientX, e.clientY);
          } else {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            hordeEngineRef.current?.handlePointerDown(e.pointerId, e.clientX, e.clientY);
          }
        }}
        onPointerMove={(e) => {
          if (activeGame === 'horde' && gameState === 'PLAYING') {
            hordeEngineRef.current?.handlePointerMove(e.pointerId, e.clientX, e.clientY);
          } else if (activeGame === 'merge' && gameState === 'PLAYING') {
            mergeEngineRef.current?.handlePointerMove(e.pointerId, e.clientX);
          } else if (activeGame === 'slice' && gameState === 'PLAYING') {
            sliceEngineRef.current?.handlePointerMove(e.pointerId, e.clientX, e.clientY);
          } else if (activeGame === 'golf' && gameState === 'PLAYING') {
            golfEngineRef.current?.handlePointerMove(e.clientX, e.clientY);
          } else if (activeGame === 'ricochet' && gameState === 'PLAYING') {
            ricochetEngineRef.current?.handlePointerMove(e.clientX, e.clientY);
          } else if (activeGame === 'carrom' && gameState === 'PLAYING') {
            carromEngineRef.current?.handlePointerMove(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (activeGame === 'horde') {
            hordeEngineRef.current?.handlePointerUp(e.pointerId);
          } else if (activeGame === 'merge' && gameState === 'PLAYING') {
            mergeEngineRef.current?.handlePointerUp(e.pointerId, e.clientX);
          } else if (activeGame === 'slice' && gameState === 'PLAYING') {
            sliceEngineRef.current?.handlePointerUp(e.pointerId, e.clientX, e.clientY);
          } else if (activeGame === 'golf' && gameState === 'PLAYING') {
            golfEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          } else if (activeGame === 'ricochet' && gameState === 'PLAYING') {
            ricochetEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          } else if (activeGame === 'carrom' && gameState === 'PLAYING') {
            carromEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          }
        }}
        onPointerCancel={(e) => {
          if (activeGame === 'horde') {
            hordeEngineRef.current?.handlePointerUp(e.pointerId);
          } else if (activeGame === 'merge' && gameState === 'PLAYING') {
            mergeEngineRef.current?.handlePointerUp(e.pointerId, e.clientX);
          } else if (activeGame === 'slice' && gameState === 'PLAYING') {
            sliceEngineRef.current?.handlePointerUp(e.pointerId, e.clientX, e.clientY);
          } else if (activeGame === 'golf' && gameState === 'PLAYING') {
            golfEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          } else if (activeGame === 'ricochet' && gameState === 'PLAYING') {
            ricochetEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          } else if (activeGame === 'carrom' && gameState === 'PLAYING') {
            carromEngineRef.current?.handlePointerUp(e.clientX, e.clientY);
          }
        }}
        className="block w-full h-full touch-canvas cursor-pointer"
        aria-label={`${getGameLabel(activeGame)} game arena`}
      />

      <GameHUD
        activeGame={activeGame}
        gameState={gameState}
        mode={mode}
        dailyNumber={dailyNumber}
        orbitHud={orbitHud}
        hordeHud={hordeHud}
        ricochetHud={ricochetHud}
        stackHud={stackHud}
        mergeHud={mergeHud}
        sliceHud={sliceHud}
        flipHud={flipHud}
        golfHud={golfHud}
        carromHud={carromHud}
        ludoHud={ludoHud}
        classicLudoHud={classicLudoHud}
        bestScore={currentBestScore}
        duelChallenge={activeDuel}
        muted={progress.muted}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onBackToHub={() => void handleBackToHub(gameState === 'GAME_OVER')}
      />

      {gameState === 'PLAYING' && (activeGame === 'slice' || showEndlessBoostBar) && (
        <div
          className="fixed bottom-3 left-0 right-0 z-20 px-3 sm:px-4 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="max-w-lg mx-auto flex flex-wrap items-center justify-between gap-2">
            {activeGame === 'slice' ? (
              <>
                <div
                  className="flex items-center gap-1.5 pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={handleToggleLaserGuide}
                    disabled={!sliceHud.laserActive && sliceHud.laserGuides <= 0}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                      sliceHud.laserActive
                        ? 'bg-rose-500 text-white border-rose-400 cursor-pointer'
                        : sliceHud.laserGuides > 0
                        ? 'bg-[#0D1426]/90 text-slate-200 border-white/15 hover:bg-slate-800 cursor-pointer'
                        : 'bg-[#0D1426]/60 text-slate-500 border-white/5 cursor-not-allowed'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {sliceHud.laserActive
                        ? 'Laser On'
                        : `Laser (${sliceHud.laserGuides})`}
                    </span>
                  </button>

                  {showEndlessBoostBar && (
                    <button
                      type="button"
                      disabled={adActionBusy}
                      onClick={() => void handleBoostWithAd()}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>+2 Guides</span>
                    </button>
                  )}
                </div>

                <div
                  className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1426]/90 border border-white/10 pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {BLADE_OPTIONS.map((b) => {
                    const unlocked = progress.sliceUnlockedBlades.includes(b.id);
                    const selected = progress.sliceBladeSkin === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => handleSelectBladeSkin(b.id)}
                        title={
                          unlocked
                            ? b.label
                            : 'Unlock in Shop or via Slice milestones'
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-cyan-400 text-slate-950 font-bold'
                            : unlocked
                            ? 'text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer'
                            : 'text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#0D1426]/92 border border-white/10 pointer-events-auto shadow-lg"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span className="text-xs font-semibold text-cyan-300 inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{BOOST_LABELS[activeGame]}</span>
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={adActionBusy}
                    onClick={() => void handleBoostWithAd()}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Clip</span>
                  </button>

                  <button
                    type="button"
                    disabled={adActionBusy || progress.arcadeCoins < ENDLESS_BOOST_COIN_COST}
                    onClick={handleBoostWithCoins}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                      progress.arcadeCoins >= ENDLESS_BOOST_COIN_COST && !adActionBusy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="w-3 h-3" />
                    <span>{ENDLESS_BOOST_COIN_COST}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {gameState === 'PLAYING' &&
        ((activeGame === 'orbit' && orbitHud.planetsReached === 0) ||
          (activeGame === 'horde' && hordeHud.survivedSeconds < 5) ||
          (activeGame === 'ricochet' && ricochetHud.stage === 1 && ricochetHud.shotsLeft === ricochetHud.maxShots) ||
          (activeGame === 'stack' && stackHud.floors === 0) ||
          (activeGame === 'merge' && mergeHud.merges === 0) ||
          (activeGame === 'slice' && sliceHud.round === 1 && sliceHud.cutsMade === 0) ||
          (activeGame === 'flip' && flipHud.distance < 35) ||
          (activeGame === 'golf' && golfHud.hole === 1 && golfHud.strokes === 0) ||
          (activeGame === 'carrom' && carromHud.rack === 1 && carromHud.shotsLeft === carromHud.maxShots) ||
          (activeGame === 'classic_ludo' && classicLudoHud.turns === 0) ||
          (activeGame === 'ludo' && ludoHud.turns === 0)) && (
          <div
            className={`fixed left-0 right-0 z-10 text-center pointer-events-none px-4 ${
              activeGame === 'slice' || showEndlessBoostBar ? 'bottom-16' : 'bottom-8'
            }`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <p className="text-xs sm:text-sm font-medium text-slate-300/80">
              {activeGame === 'orbit'
                ? 'Tap anywhere or press Space to launch toward Planet 1'
                : activeGame === 'horde'
                ? 'Drag anywhere on screen or use WASD to steer · Auto-fire active'
                : activeGame === 'ricochet'
                ? 'Drag on the arena to aim your laser bank shot · Release to fire'
                : activeGame === 'stack'
                ? 'Tap anywhere or press Space to drop slab · Align edges for Crush combos'
                : activeGame === 'merge'
                ? 'Drag or move to aim · Tap / Release or press Space to drop'
                : activeGame === 'slice'
                ? 'Swipe straight across the object to slice off the target weight'
                : activeGame === 'flip'
                ? 'Tap anywhere or press Space to flip gravity between floor & ceiling'
                : activeGame === 'golf'
                ? 'Drag back anywhere to aim & putt · Bank shots earn bonus points'
                : activeGame === 'carrom'
                ? 'Tap baseline or slide tray to place Striker · Pull back to flick'
                : activeGame === 'classic_ludo'
                ? 'Tap Roll Die deck (or Space) · Roll 6 to exit yard · ★ Stars block captures'
                : 'Tap the Roll Die deck (or Space) · Capture rivals for bonus rolls'}
            </p>
          </div>
        )}

      {gameState === 'LEVEL_UP' && upgradeOptions.length > 0 && (
        <HordeUpgradeModal
          level={hordeHud.level}
          options={upgradeOptions}
          onPick={handlePickUpgrade}
        />
      )}

      {pendingReviveStats && (
        <ReviveModal
          stats={pendingReviveStats}
          arcadeCoins={progress.arcadeCoins}
          onReviveWithAd={handleReviveWithAd}
          onReviveWithCoins={handleReviveWithCoins}
          onDecline={() => finalizeGameOver(pendingReviveStats)}
        />
      )}

      {gameState === 'PAUSED' && !pendingReviveStats && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-slate-950/65 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-xs bg-[#0D1426] border border-white/10 rounded-3xl p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
            <p className="mt-1 text-xs text-slate-400 font-mono-tabular">
              Score {(activeGame === 'orbit' ? orbitHud.score : activeGame === 'horde' ? hordeHud.score : activeGame === 'ricochet' ? ricochetHud.score : activeGame === 'stack' ? stackHud.score : activeGame === 'merge' ? mergeHud.score : activeGame === 'slice' ? sliceHud.score : activeGame === 'flip' ? flipHud.score : activeGame === 'golf' ? golfHud.score : activeGame === 'carrom' ? carromHud.score : activeGame === 'classic_ludo' ? classicLudoHud.score : ludoHud.score).toLocaleString()}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {activeGame === 'orbit'
                ? `Orbit ${orbitHud.planetsReached}`
                : activeGame === 'horde'
                ? `Sector ${hordeHud.wave} · ${hordeHud.sectorName}`
                : activeGame === 'ricochet'
                ? `Stage ${ricochetHud.stage}`
                : activeGame === 'stack'
                ? `Floor ${stackHud.floors}`
                : activeGame === 'merge'
                ? `Top ${mergeHud.maxTierEmoji}`
                : activeGame === 'slice'
                ? `Cut ${sliceHud.round}`
                : activeGame === 'flip'
                ? `Stage ${flipHud.level}`
                : activeGame === 'golf'
                ? `Hole ${golfHud.hole}`
                : activeGame === 'carrom'
                ? `Rack ${carromHud.rack}`
                : activeGame === 'classic_ludo'
                ? `${classicLudoHud.format.toUpperCase()} · ${classicLudoHud.activeSeatLabel}`
                : `Round ${ludoHud.round}`}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeCustomGolf) {
                    launchCustomGolf(activeCustomGolf.course, activeCustomGolf.verifyMode);
                  } else if (activeCustomUgc) {
                    launchCustomArcadeUgc(activeCustomUgc.creation, activeCustomUgc.verifyMode);
                  } else {
                    launchGame(activeGame, mode, activeDuel);
                  }
                }}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Run</span>
              </button>

              <button
                type="button"
                onClick={() => void handleBackToHub(false)}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-400 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>
                  {activeCustomGolf?.verifyMode
                    ? 'Back to Course Maker'
                    : activeCustomUgc?.verifyMode
                    ? 'Back to Studio'
                    : 'All Games'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && lastRunStats && (
        <GameOverModal
          stats={lastRunStats}
          bestScore={currentBestScore}
          playerName={progress.playerName}
          onPlayAgain={() => {
            if (activeCustomGolf) {
              launchCustomGolf(activeCustomGolf.course, activeCustomGolf.verifyMode);
            } else if (activeCustomUgc) {
              launchCustomArcadeUgc(activeCustomUgc.creation, activeCustomUgc.verifyMode);
            } else {
              void handleRestartWithCadence(lastRunStats.game, lastRunStats.mode, activeDuel);
            }
          }}
          onSwitchMode={(nextMode) => void handleRestartWithCadence(lastRunStats.game, nextMode, null)}
          onBackToHub={() => void handleBackToHub(true)}
        />
      )}

      <AdModal />
    </main>
  );
}
