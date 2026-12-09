import { Coins, Crosshair, Home, Play, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdModal } from './components/AdModal';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { GolfMakerModal } from './components/GolfMakerModal';
import { HordeUpgradeModal } from './components/HordeUpgradeModal';
import { HubView } from './components/HubView';
import { ReviveModal } from './components/ReviveModal';
import { ShopModal } from './components/ShopModal';
import { requestInterstitialAd, requestRewardedAd } from './game/ads';
import { previewGameScore, reportGameScore } from '../services/score-reporter';
import {
  buyOrEquipCosmeticAsync,
  claimRewardedCoinDropAsync,
  purchaseAdFreeCreatorPassAsync,
  spendPlatformCoinsAsync,
} from '../services/platform-entitlements';
import { soundEngine } from './game/audio';
import {
  CosmeticItem,
  ENDLESS_BOOST_COIN_COST,
  ENDLESS_REVIVE_COIN_COST,
  REWARDED_SHOP_COINS,
} from './game/cosmetics';
import { clearDuelQueryParam, decodeDuelFromUrl, generateDuelId, getGameLabel } from './game/duel';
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
import { MergeDropEngine, MergeHudSnapshot } from './game/mergeEngine';
import { getDailyNumber, getTodayUTCDateString } from './game/prng';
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
  hp: 5,
  maxHp: 5,
  level: 1,
  xpRatio: 0,
  wave: 1,
  kills: 0,
  survivedSeconds: 0,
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

const BLADE_OPTIONS: Array<{ id: BladeSkin; label: string }> = [
  { id: 'chef', label: 'Chef' },
  { id: 'katana', label: 'Katana' },
  { id: 'laser', label: 'Laser' },
  { id: 'wheel', label: 'Wheel' },
];

const BOOST_LABELS: Record<GameId, string> = {
  orbit: '3x Magnet',
  horde: 'Bonus Draft',
  stack: 'Slow-Mo (4)',
  merge: 'Swap + Settle',
  slice: '+2 Laser Guides',
  flip: 'Phase Shield',
  golf: 'Pro Aim (3)',
};

const PATH_TO_ARCADE_GAME: Record<string, GameId> = {
  '/arcade/slice-balance': 'slice',
  '/slice-balance': 'slice',
  '/arcade/snack-drop': 'merge',
  '/snack-drop': 'merge',
  '/arcade/orbit-snap': 'orbit',
  '/orbit-snap': 'orbit',
  '/arcade/tiny-horde': 'horde',
  '/tiny-horde': 'horde',
  '/arcade/stack-crush': 'stack',
  '/stack-crush': 'stack',
  '/arcade/flip-stick': 'flip',
  '/flip-stick': 'flip',
  '/arcade/pocket-golf': 'golf',
  '/pocket-golf': 'golf',
};

const ARCADE_ID_TO_PLATFORM_SLUG: Record<GameId, string> = {
  slice: 'slice-balance',
  merge: 'snack-drop',
  orbit: 'orbit-snap',
  horde: 'tiny-horde',
  stack: 'stack-crush',
  flip: 'flip-stick',
  golf: 'pocket-golf',
};

function detectRouteGame(): GameId | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  if (PATH_TO_ARCADE_GAME[path]) return PATH_TO_ARCADE_GAME[path];
  const q = new URLSearchParams(window.location.search).get('game')?.toLowerCase();
  if (q && (['orbit', 'horde', 'stack', 'merge', 'slice', 'flip', 'golf'] as string[]).includes(q)) {
    return q as GameId;
  }
  return null;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbitEngineRef = useRef<OrbitSnapEngine | null>(null);
  const hordeEngineRef = useRef<TinyHordeEngine | null>(null);
  const stackEngineRef = useRef<StackCrushEngine | null>(null);
  const mergeEngineRef = useRef<MergeDropEngine | null>(null);
  const sliceEngineRef = useRef<SliceBalanceEngine | null>(null);
  const flipEngineRef = useRef<FlipStickEngine | null>(null);
  const golfEngineRef = useRef<PocketGolfEngine | null>(null);

  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const initialRouteGame = detectRouteGame();
  const [screen, setScreen] = useState<'HUB' | 'GAME'>(() => {
    if (decodeDuelFromUrl() || decodeGolfUgcFromUrl()) return 'HUB';
    return initialRouteGame ? 'GAME' : 'HUB';
  });
  const [activeGame, setActiveGame] = useState<GameId>(() => initialRouteGame ?? 'orbit');
  const [mode, setMode] = useState<GameMode>(() => {
    if (typeof window !== 'undefined') {
      const m = new URLSearchParams(window.location.search).get('mode');
      if (m === 'endless' || m === 'daily' || m === 'duel') return m;
    }
    return 'daily';
  });
  const [gameState, setGameState] = useState<GameState>('PLAYING');
  const [runNonce, setRunNonce] = useState(0);

  const [orbitHud, setOrbitHud] = useState<HudSnapshot>(INITIAL_ORBIT_HUD);
  const [hordeHud, setHordeHud] = useState<HordeHudSnapshot>(INITIAL_HORDE_HUD);
  const [stackHud, setStackHud] = useState<StackHudSnapshot>(INITIAL_STACK_HUD);
  const [mergeHud, setMergeHud] = useState<MergeHudSnapshot>(INITIAL_MERGE_HUD);
  const [sliceHud, setSliceHud] = useState<SliceHudSnapshot>(INITIAL_SLICE_HUD);
  const [flipHud, setFlipHud] = useState<FlipHudSnapshot>(INITIAL_FLIP_HUD);
  const [golfHud, setGolfHud] = useState<GolfHudSnapshot>(INITIAL_GOLF_HUD);
  const [upgradeOptions, setUpgradeOptions] = useState<HordeUpgradeOption[]>([]);
  const [lastRunStats, setLastRunStats] = useState<RunStats | null>(null);
  const [pendingReviveStats, setPendingReviveStats] = useState<RunStats | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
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

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const activeCustomGolfRef = useRef(activeCustomGolf);
  activeCustomGolfRef.current = activeCustomGolf;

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
      : mode === 'daily'
      ? progress.golfDailyBestScores[dailyDate] ?? 0
      : progress.golfBestScore;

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
    (game: GameId, nextMode: GameMode, duel?: DuelChallenge | null) => {
      soundEngine.unlock();
      setActiveCustomGolf(null);
      setActiveGame(game);
      setMode(nextMode);
      setActiveDuel(duel ?? null);
      setLastRunStats(null);
      setPendingReviveStats(null);
      setUpgradeOptions([]);
      setSliceBoostUsed(false);
      setOrbitHud(INITIAL_ORBIT_HUD);
      setHordeHud(INITIAL_HORDE_HUD);
      setStackHud(INITIAL_STACK_HUD);
      setMergeHud(INITIAL_MERGE_HUD);
      setSliceHud(INITIAL_SLICE_HUD);
      setFlipHud(INITIAL_FLIP_HUD);
      setGolfHud(INITIAL_GOLF_HUD);
      setGameState('PLAYING');
      setScreen('GAME');
      setRunNonce((n) => n + 1);
      window.scrollTo(0, 0);
    },
    []
  );

  const launchCustomGolf = useCallback((course: GolfUgcCourse, verifyMode: boolean) => {
    soundEngine.unlock();
    setGolfMakerOpen(false);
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

  const handleSaveGolfCourse = useCallback((course: GolfUgcCourse) => {
    const next = saveMyGolfCourse(course);
    setMyGolfCourses(next);
    setGolfMakerDraft(course);
  }, []);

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

  const handleBackToHub = useCallback(
    async (fromFinishedRun = false) => {
      if (adActionBusy) return;
      const wasVerifyingCustom = activeCustomGolfRef.current?.verifyMode ?? false;
      if (fromFinishedRun && !wasVerifyingCustom) {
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
      setLastRunStats(null);
      setPendingReviveStats(null);
      setUpgradeOptions([]);
      setActiveDuel(null);
      setActiveCustomGolf(null);
      setScreen('HUB');
      if (wasVerifyingCustom) {
        setGolfMakerOpen(true);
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

    // Instant 0ms preview estimate via shared @crickiq/game-engine SOT
    const estimate = previewGameScore(scorePayload);
    setLastRunStats({
      ...stats,
      isNewBest,
      coinsEarned: estimate.coinsEarned,
      coinCapReached: estimate.coinCapReached,
      dailyRewardCap: estimate.dailyRewardCap,
    });
    setGameState('GAME_OVER');

    // Authoritative D1 reconciliation (coordinator handles optimistic delta, cache sync & rollback)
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
    stackEngineRef.current?.pause();
    mergeEngineRef.current?.pause();
    sliceEngineRef.current?.pause();
    flipEngineRef.current?.pause();
    golfEngineRef.current?.pause();
    setGameState('PAUSED');
  }, []);

  const resumeActiveEngine = useCallback(() => {
    orbitEngineRef.current?.resume();
    hordeEngineRef.current?.resume();
    stackEngineRef.current?.resume();
    mergeEngineRef.current?.resume();
    sliceEngineRef.current?.resume();
    flipEngineRef.current?.resume();
    golfEngineRef.current?.resume();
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
    await purchaseAdFreeCreatorPassAsync();
    setProgress(loadProgress());
  }, []);

  const handleTogglePause = useCallback(() => {
    if (activeGame === 'orbit') {
      const engine = orbitEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'horde') {
      const engine = hordeEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'stack') {
      const engine = stackEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'merge') {
      const engine = mergeEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'slice') {
      const engine = sliceEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'flip') {
      const engine = flipEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else if (activeGame === 'golf') {
      const engine = golfEngineRef.current;
      if (!engine) return;
      if (engine.getState() === 'PLAYING') {
        engine.pause();
        setGameState('PAUSED');
      } else if (engine.getState() === 'PAUSED') {
        engine.resume();
        setGameState('PLAYING');
      }
    } else {
      setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
    }
  }, [activeGame]);

  const handlePickUpgrade = useCallback((upgradeId: string) => {
    setUpgradeOptions([]);
    setGameState('PLAYING');
    hordeEngineRef.current?.applyUpgrade(upgradeId);
  }, []);

  // Keep equipped cosmetics synchronized on active engines
  useEffect(() => {
    orbitEngineRef.current?.setTrailSkin(progress.equippedCosmetics.orbit);
    hordeEngineRef.current?.setHullSkin(progress.equippedCosmetics.horde);
    stackEngineRef.current?.setTowerSkin(progress.equippedCosmetics.stack);
    mergeEngineRef.current?.setJarSkin(progress.equippedCosmetics.merge);
    sliceEngineRef.current?.setBladeSkin(progress.sliceBladeSkin);
    flipEngineRef.current?.setRunnerSkin(progress.equippedCosmetics.flip);
    golfEngineRef.current?.setBallSkin(progress.equippedCosmetics.golf);
  }, [progress.equippedCosmetics, progress.sliceBladeSkin]);

  // Mount and start active game engine when entering GAME screen or starting a new run
  useEffect(() => {
    if (screen !== 'GAME') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const skins = progressRef.current.equippedCosmetics;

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
      engine.startNewRun(mode, activeDuel);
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
      engine.startNewRun(mode, activeDuel);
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
      engine.startNewRun(mode, activeDuel);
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
      engine.startNewRun(mode, activeDuel);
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
      engine.startNewRun(mode, activeDuel);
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
    launchCustomGolf,
    launchGame,
  ]);

  const activeBoostUsed =
    activeGame === 'orbit'
      ? orbitHud.boostUsed
      : activeGame === 'horde'
      ? hordeHud.boostUsed
      : activeGame === 'stack'
      ? stackHud.boostUsed
      : activeGame === 'merge'
      ? mergeHud.boostUsed
      : activeGame === 'slice'
      ? sliceBoostUsed
      : activeGame === 'flip'
      ? flipHud.boostUsed
      : golfHud.boostUsed;

  const showEndlessBoostBar =
    mode === 'endless' && gameState === 'PLAYING' && !pendingReviveStats && !activeBoostUsed;

  if (screen === 'HUB') {
    return (
      <>
        <HubView
          progress={progress}
          dailyNumber={dailyNumber}
          dailyDate={dailyDate}
          incomingDuel={incomingDuel}
          incomingGolfUgc={incomingGolfUgc}
          myGolfCoursesCount={myGolfCourses.length}
          onAcceptDuel={handleAcceptDuel}
          onDismissDuel={handleDismissDuel}
          onPlayGolfUgc={handlePlayGolfUgc}
          onRemixGolfUgc={handleRemixGolfUgc}
          onDismissGolfUgc={handleDismissGolfUgc}
          onOpenGolfMaker={handleOpenGolfMaker}
          onLaunchGame={(game, nextMode) => launchGame(game, nextMode, null)}
          onRematch={handleRematch}
          onUpdatePlayerName={handleUpdatePlayerName}
          onToggleMute={handleToggleMute}
          onOpenShop={() => setShopOpen(true)}
        />
        {shopOpen && (
          <ShopModal
            progress={progress}
            onClose={() => setShopOpen(false)}
            onWatchRewardCoins={handleWatchShopCoins}
            onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
            onUnlockAdFreePass={handleUnlockAdFreePass}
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
            }
          }}
          className="block w-full h-full touch-canvas cursor-pointer"
          aria-label={
            activeGame === 'orbit'
              ? 'Orbit Snap game arena'
              : activeGame === 'horde'
              ? 'Tiny Horde game arena'
              : activeGame === 'stack'
              ? 'Stack & Crush game arena'
              : activeGame === 'merge'
              ? 'Snack Drop game arena'
              : activeGame === 'slice'
              ? 'Slice & Balance game arena'
              : activeGame === 'flip'
              ? 'Flip & Stick game arena'
              : 'Pocket Golf game arena'
          }
        />

      <GameHUD
        activeGame={activeGame}
        gameState={gameState}
        mode={mode}
        dailyNumber={dailyNumber}
        orbitHud={orbitHud}
        hordeHud={hordeHud}
        stackHud={stackHud}
        mergeHud={mergeHud}
        sliceHud={sliceHud}
        flipHud={flipHud}
        golfHud={golfHud}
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
          (activeGame === 'stack' && stackHud.floors === 0) ||
          (activeGame === 'merge' && mergeHud.merges === 0) ||
          (activeGame === 'slice' && sliceHud.round === 1 && sliceHud.cutsMade === 0) ||
          (activeGame === 'flip' && flipHud.distance < 35) ||
          (activeGame === 'golf' && golfHud.hole === 1 && golfHud.strokes === 0)) && (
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
                : activeGame === 'stack'
                ? 'Tap anywhere or press Space to drop slab · Align edges for Crush combos'
                : activeGame === 'merge'
                ? 'Drag or move to aim · Tap / Release or press Space to drop'
                : activeGame === 'slice'
                ? 'Swipe straight across the object to slice off the target weight'
                : activeGame === 'flip'
                ? 'Tap anywhere or press Space to flip gravity between floor & ceiling'
                : 'Drag back anywhere to aim & putt · Bank shots earn bonus points'}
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
              Score {(activeGame === 'orbit' ? orbitHud.score : activeGame === 'horde' ? hordeHud.score : activeGame === 'stack' ? stackHud.score : activeGame === 'merge' ? mergeHud.score : activeGame === 'slice' ? sliceHud.score : activeGame === 'flip' ? flipHud.score : golfHud.score).toLocaleString()}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {activeGame === 'orbit'
                ? `Orbit ${orbitHud.planetsReached}`
                : activeGame === 'horde'
                ? `Wave ${hordeHud.wave}`
                : activeGame === 'stack'
                ? `Floor ${stackHud.floors}`
                : activeGame === 'merge'
                ? `Top ${mergeHud.maxTierEmoji}`
                : activeGame === 'slice'
                ? `Cut ${sliceHud.round}`
                : activeGame === 'flip'
                ? `Stage ${flipHud.level}`
                : `Hole ${golfHud.hole}`}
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
                <span>{activeCustomGolf?.verifyMode ? 'Back to Course Maker' : 'All Games'}</span>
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
