import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AdModal } from './components/AdModal';
import { ArcadeControlBar, ArcadeGestureCue } from './components/ArcadeControlBar';
import { CoPilotCursorOverlay, CoPilotTesterBar } from './components/CoPilotTesterBar';
import {
  CreatorStudioOverlays,
  useBuiltinCoPilotSession,
  useCreatorStudioState,
} from './components/CreatorStudioOverlays';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { HordeUpgradeModal } from './components/HordeUpgradeModal';
import { HubView } from './components/HubView';
import { PauseOverlay } from './components/PauseOverlay';
import { ReviveModal } from './components/ReviveModal';
import { StudioPickerModal } from './components/StudioPickerModal';

const ShopModal = lazy(() => import('./components/ShopModal').then((m) => ({ default: m.ShopModal })));
const ClassicLudoSetupModal = lazy(() =>
  import('./components/ClassicLudoSetupModal').then((m) => ({ default: m.ClassicLudoSetupModal }))
);
const GolfMakerModal = lazy(() =>
  import('./components/GolfMakerModal').then((m) => ({ default: m.GolfMakerModal }))
);
const SpatialUgcModal = lazy(() =>
  import('./components/SpatialUgcModal').then((m) => ({ default: m.SpatialUgcModal }))
);
const RulesUgcModal = lazy(() =>
  import('./components/RulesUgcModal').then((m) => ({ default: m.RulesUgcModal }))
);
const BoardMultiplayerModal = lazy(() =>
  import('./components/BoardMultiplayerModal').then((m) => ({ default: m.BoardMultiplayerModal }))
);
import { requestInterstitialAd, requestRewardedAd } from './game/ads';
import {
  buyOrEquipCosmeticAsync,
  checkCustomUgcEntitlement,
  claimRewardedCoinDropAsync,
  purchasePlatformPassAsync,
  spendPlatformCoinsAsync,
} from '../services/platform-entitlements';
import { triggerPlatformGoogleSignIn } from '../services/platform-state';
import { previewGameScore, reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { deleteCloudUgcLevel, fetchMyCloudUgc, saveCloudUgcLevel } from '../services/ugc-cloud';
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
import { buildStandardHud } from './game/standardHud';
import type { CarromEngine, CarromHudSnapshot } from './game/carromEngine';
import type {
  ClassicLudoEngine,
  ClassicLudoHudSnapshot,
  ClassicLudoMatchConfig,
} from './game/classicLudoEngine';
import {
  CosmeticItem,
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
import type { HudSnapshot, OrbitSnapEngine } from './game/engine';
import type { FlipHudSnapshot, FlipStickEngine } from './game/flipEngine';
import type { GolfHudSnapshot, PocketGolfEngine } from './game/golfEngine';
import {
  clearGolfUgcQueryParam,
  createStarterGolfCourse,
  decodeGolfUgcFromUrl,
  deleteMyGolfCourse,
  GolfUgcCourse,
  loadMyGolfCourses,
  saveMyGolfCourse,
} from './game/golfUgc';
import type { HordeHudSnapshot, TinyHordeEngine } from './game/hordeEngine';
import type { LudoEngine, LudoHudSnapshot } from './game/ludoEngine';
import {
  ARCADE_ID_TO_PLATFORM_SLUG,
  BOOST_LABELS,
  detectRouteGame,
  INITIAL_CARROM_HUD,
  INITIAL_CLASSIC_LUDO_HUD,
  INITIAL_FLIP_HUD,
  INITIAL_GOLF_HUD,
  INITIAL_HORDE_HUD,
  INITIAL_LUDO_HUD,
  INITIAL_MERGE_HUD,
  INITIAL_ORBIT_HUD,
  INITIAL_RICOCHET_HUD,
  INITIAL_SLICE_HUD,
  INITIAL_STACK_HUD,
  isStudioRoute,
} from './game/hudDefaults';
import {
  createCanvasPointerHandlers,
  mountArcadeEngine,
  type ArcadeEngineRefs,
} from './game/engineMount';
import type { MergeDropEngine, MergeHudSnapshot } from './game/mergeEngine';
import { getDailyNumber, getTodayUTCDateString } from './game/prng';
import type { RicochetEngine, RicochetHudSnapshot } from './game/ricochetEngine';
import type { SliceBalanceEngine, SliceHudSnapshot } from './game/sliceEngine';
import type { StackCrushEngine, StackHudSnapshot } from './game/stackEngine';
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

  const engineRefsHolder = useRef<ArcadeEngineRefs | null>(null);
  if (!engineRefsHolder.current) {
    engineRefsHolder.current = {
      orbit: orbitEngineRef,
      horde: hordeEngineRef,
      ricochet: ricochetEngineRef,
      stack: stackEngineRef,
      merge: mergeEngineRef,
      slice: sliceEngineRef,
      flip: flipEngineRef,
      golf: golfEngineRef,
      carrom: carromEngineRef,
      ludo: ludoEngineRef,
      classic_ludo: classicLudoEngineRef,
    };
  }
  const engineRefs = engineRefsHolder.current;

  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    if (typeof localStorage !== 'undefined' && localStorage.getItem('gpad_sound_muted') !== null) {
      loaded.muted = soundEngine.isMuted();
    } else {
      soundEngine.setMuted(loaded.muted);
    }
    return loaded;
  });

  const [screen, setScreen] = useState<'HUB' | 'GAME'>('HUB');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lab = params.get('lab');
    const game = params.get('game');
    if (game === 'hellfire' || game === 'hellfire-rider' || lab === 'hellfire') {
      const forward = new URLSearchParams();
      if (params.get('challenge')) forward.set('challenge', params.get('challenge')!);
      if (params.get('mode')) forward.set('mode', params.get('mode')!);
      const qs = forward.toString();
      window.location.replace(`/arcade/hellfire-rider${qs ? `?${qs}` : ''}`);
    } else if (lab === 'gridlock' || lab === 'luminous') {
      window.location.replace('/labs/luminous-gridlock');
    }
  }, []);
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
  const [boardRoomModalOpen, setBoardRoomModalOpen] = useState(() =>
    typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('room'))
  );
  const [activeClassicLudoConfig, setActiveClassicLudoConfig] = useState<ClassicLudoMatchConfig | null>(null);
  const [sliceBoostUsed, setSliceBoostUsed] = useState(false);
  const [adActionBusy, setAdActionBusy] = useState(false);
  const [coPilotOpen, setCoPilotOpen] = useState(false);
  const creatorStudio = useCreatorStudioState();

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

  // Keep progress & cloud-synced UGC synchronized with Central Session Coordinator
  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    window.addEventListener('gamepad-wallet-updated', sync);
    window.addEventListener('gamepad-shop-updated', sync);
    window.addEventListener('gamepad-session-updated', sync);
    void fetchMyCloudUgc().then((cloud) => {
      for (const item of cloud) {
        if (item.gameId === 'golf') {
          setMyGolfCourses(saveMyGolfCourse(item.payload as unknown as GolfUgcCourse));
        } else {
          setMyArcadeCreations(saveMyArcadeCreation(item.payload as unknown as ArcadeUgcCreation));
        }
      }
    });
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

  useEffect(() => {
    const syncMuteFromPlatform = () => {
      setProgress((prev) => {
        const nextMuted = soundEngine.isMuted();
        if (prev.muted === nextMuted) return prev;
        const updated = { ...prev, muted: nextMuted };
        saveProgress(updated);
        return updated;
      });
    };
    window.addEventListener('gamepad-audio-settings-changed', syncMuteFromPlatform);
    return () => window.removeEventListener('gamepad-audio-settings-changed', syncMuteFromPlatform);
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
      const trackedMode = nextMode === 'duel' ? 'duel' : nextMode === 'endless' ? 'arcade' : 'daily';
      void startTrackedGameRun(ARCADE_ID_TO_PLATFORM_SLUG[game], trackedMode);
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
      void saveCloudUgcLevel({
        id: course.id,
        gameId: 'golf',
        title: course.title,
        authorName: course.author,
        payload: course as unknown as Record<string, unknown>,
        verified: course.verified,
        verifiedMetric: course.verifiedStrokes,
        isPublic: course.verified,
      });
    },
    [canSaveNewCreation, myGolfCourses]
  );

  const handleDeleteGolfCourse = useCallback((id: string) => {
    const next = deleteMyGolfCourse(id);
    setMyGolfCourses(next);
    setGolfMakerDraft((prev) =>
      prev.id === id ? next[0] ?? createStarterGolfCourse(progressRef.current.playerName) : prev
    );
    void deleteCloudUgcLevel(id);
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
      void saveCloudUgcLevel({
        id: creation.id,
        gameId: creation.game,
        title: creation.title,
        authorName: creation.author,
        payload: creation as unknown as Record<string, unknown>,
        verified: creation.verified,
        verifiedMetric: creation.verifiedMetric,
        isPublic: creation.verified,
      });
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
    void deleteCloudUgcLevel(id);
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
      setCoPilotOpen(false);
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

  // Mount and start active game engine dynamically when entering GAME screen or starting a new run (ADR-009)
  useEffect(() => {
    if (screen !== 'GAME') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    return mountArcadeEngine({
      canvas,
      activeGame,
      mode,
      activeDuel,
      skins: progressRef.current.equippedCosmetics,
      sliceBladeSkin: progressRef.current.sliceBladeSkin,
      customGolf: activeCustomGolfRef.current,
      customUgc: activeCustomUgcRef.current,
      classicLudoConfig: activeClassicLudoConfigRef.current,
      refs: engineRefs,
      hudSetters: {
        orbit: setOrbitHud,
        horde: setHordeHud,
        ricochet: setRicochetHud,
        stack: setStackHud,
        merge: setMergeHud,
        slice: setSliceHud,
        flip: setFlipHud,
        golf: setGolfHud,
        carrom: setCarromHud,
        ludo: setLudoHud,
        classic_ludo: setClassicLudoHud,
      },
      onHordeLevelUp: (options) => {
        setUpgradeOptions(options);
        setGameState('LEVEL_UP');
      },
      onGameOver: handleEngineGameOver,
      onVisibilityPause: () => setGameState('PAUSED'),
      onGolfVerified: (verifiedCourse) => {
        const nextList = saveMyGolfCourse(verifiedCourse);
        setMyGolfCourses(nextList);
        setGolfMakerDraft(verifiedCourse);
        setActiveCustomGolf(null);
        setScreen('HUB');
        setGolfMakerOpen(true);
        window.scrollTo(0, 0);
      },
      onArcadeUgcVerified: (updated) => {
        const nextList = saveMyArcadeCreation(updated);
        setMyArcadeCreations(nextList);
        setStudioDraft(updated);
        setActiveCustomUgc(null);
        activeCustomUgcRef.current = null;
        setScreen('HUB');
        setStudioGame(updated.game);
        window.scrollTo(0, 0);
      },
    });
  }, [screen, activeGame, mode, activeDuel, runNonce, handleEngineGameOver, engineRefs]);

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

  const standardHud = buildStandardHud({
    activeGame,
    mode,
    orbitHud,
    hordeHud,
    ricochetHud,
    stackHud,
    mergeHud,
    sliceHud,
    flipHud,
    golfHud,
    carromHud,
    ludoHud,
    classicLudoHud,
  });

  const builtinCoPilotSession = useBuiltinCoPilotSession({
    activeGame,
    engineRefs,
    runNonce,
    score: standardHud.score,
    gameState,
    enabled: screen === 'GAME' && coPilotOpen,
    getCanvas: () => canvasRef.current,
    onReset: () => {
      if (activeCustomGolf) {
        launchCustomGolf(activeCustomGolf.course, activeCustomGolf.verifyMode);
      } else if (activeCustomUgc) {
        launchCustomArcadeUgc(activeCustomUgc.creation, activeCustomUgc.verifyMode);
      } else {
        launchGame(activeGame, mode, activeDuel);
      }
    },
  });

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
          myAiGamesCount={creatorStudio.myGameSpecs.length}
          incomingGameSpec={creatorStudio.incomingGameSpec}
          onOpenAiBuilder={creatorStudio.openAiBuilder}
          onOpenAdminAi={creatorStudio.openAdminAi}
          onPlayGameSpec={creatorStudio.playGameSpec}
          onRemixGameSpec={creatorStudio.remixGameSpec}
          onDismissGameSpec={creatorStudio.dismissGameSpec}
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
          <StudioPickerModal
            onClose={() => setStudioPickerOpen(false)}
            onSelectGolfMaker={handleOpenGolfMaker}
            onSelectArcadeStudio={handleOpenArcadeStudio}
            onOpenAiBuilder={creatorStudio.openAiBuilder}
            onRemixGameSpec={creatorStudio.remixGameSpec}
            myAiGamesCount={creatorStudio.myGameSpecs.length}
            onPlayCommunityLevel={(lvl) => {
              if (lvl.gameId === 'golf') {
                launchCustomGolf(lvl.payload as unknown as GolfUgcCourse, false);
              } else {
                launchCustomArcadeUgc(lvl.payload as unknown as ArcadeUgcCreation, false);
              }
            }}
          />
        )}
        <Suspense fallback={null}>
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
              onOpenLiveRoom={() => {
                setClassicLudoSetupOpen(false);
                setBoardRoomModalOpen(true);
              }}
              onClose={() => setClassicLudoSetupOpen(false)}
            />
          )}
          {boardRoomModalOpen && (
            <BoardMultiplayerModal
              playerName={progress.playerName}
              initialRoomCode={
                typeof window !== 'undefined'
                  ? new URLSearchParams(window.location.search).get('room') || ''
                  : ''
              }
              onLaunchMatch={(game) => {
                setBoardRoomModalOpen(false);
                launchGame(game, 'endless', null, null);
              }}
              onClose={() => setBoardRoomModalOpen(false)}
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
        </Suspense>
        <CreatorStudioOverlays playerName={progress.playerName} studio={creatorStudio} />
        <AdModal />
      </>
    );
  }

  const rawPointerHandlers = createCanvasPointerHandlers({
    activeGame,
    gameState,
    refs: engineRefs,
    unlockAudio: () => soundEngine.unlock(),
  });
  const pointerHandlers = {
    ...rawPointerHandlers,
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      builtinCoPilotSession.notifyHumanInput();
      rawPointerHandlers.onPointerDown(e);
    },
  };

  const showControlHint =
    gameState === 'PLAYING' &&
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
      (activeGame === 'ludo' && ludoHud.turns === 0));

  const pauseScore = standardHud.score;
  const pauseStatusText = standardHud.compactStatus;

  const showControlToolbar =
    gameState === 'PLAYING' && (activeGame === 'slice' || showEndlessBoostBar);

  return (
    <main className="relative w-full h-[100dvh] flex flex-col overflow-hidden bg-[#060914] select-none">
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
        coPilotOpen={coPilotOpen}
        onToggleCoPilot={() => setCoPilotOpen((v) => !v)}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onBackToHub={() => void handleBackToHub(gameState === 'GAME_OVER')}
      />

      {coPilotOpen && (
        <CoPilotTesterBar
          session={builtinCoPilotSession}
          gameTitle={getGameLabel(activeGame)}
          onClose={() => setCoPilotOpen(false)}
        />
      )}

      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          {...pointerHandlers}
          className="block w-full h-full touch-canvas cursor-pointer"
          aria-label={`${getGameLabel(activeGame)} game arena`}
        />

        {coPilotOpen && <CoPilotCursorOverlay session={builtinCoPilotSession} />}

        <ArcadeGestureCue activeGame={activeGame} show={showControlHint} />
      </div>

      <ArcadeControlBar
        activeGame={activeGame}
        showToolbar={showControlToolbar}
        showHint={false}
        showEndlessBoostBar={showEndlessBoostBar}
        adActionBusy={adActionBusy}
        arcadeCoins={progress.arcadeCoins}
        sliceHud={sliceHud}
        sliceUnlockedBlades={progress.sliceUnlockedBlades}
        sliceBladeSkin={progress.sliceBladeSkin}
        onToggleLaserGuide={handleToggleLaserGuide}
        onSelectBladeSkin={handleSelectBladeSkin}
        onBoostWithAd={() => void handleBoostWithAd()}
        onBoostWithCoins={handleBoostWithCoins}
      />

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
        <PauseOverlay
          score={pauseScore}
          statusText={pauseStatusText}
          exitLabel={
            activeCustomGolf?.verifyMode
              ? 'Back to Course Maker'
              : activeCustomUgc?.verifyMode
              ? 'Back to Studio'
              : 'All Games'
          }
          onResume={handleTogglePause}
          onRestart={() => {
            if (activeCustomGolf) {
              launchCustomGolf(activeCustomGolf.course, activeCustomGolf.verifyMode);
            } else if (activeCustomUgc) {
              launchCustomArcadeUgc(activeCustomUgc.creation, activeCustomUgc.verifyMode);
            } else {
              launchGame(activeGame, mode, activeDuel);
            }
          }}
          onExit={() => void handleBackToHub(false)}
        />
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
