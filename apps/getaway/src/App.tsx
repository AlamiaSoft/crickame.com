import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Brain,
  Coins,
  Crown,
  Flame,
  Gauge,
  Grid3x3,
  Info,
  LogOut,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Sliders,
  Spade,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { BenchmarkDrawer } from './components/BenchmarkDrawer';
import { CenterTrick } from './components/CenterTrick';
import { ClubsView } from './components/ClubsView';
import { GameOverModal } from './components/GameOverModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { MainMenu } from './components/MainMenu';
import { MatchInvitePopup } from './components/MatchInvitePopup';
import { MemoryInspectorDrawer } from './components/MemoryInspectorDrawer';
import { MultiplayerTable } from './components/MultiplayerTable';
import { PlayerHand } from './components/PlayerHand';
import { PWAModal } from './components/PWAModal';
import { RoomLobby } from './components/RoomLobby';
import { RungTable, type RungTableSeat } from './components/RungTable';
import { SetupDrawer } from './components/SetupDrawer';
import { StatsView } from './components/StatsView';
import { TableSeat } from './components/TableSeat';
import { ThemesAndPassView } from './components/ThemesAndPassView';
import { TournamentsView } from './components/TournamentsView';
import { TurnTimerBar } from './components/TurnTimerBar';
import {
  GridMastersWorkspace,
  type GridMastersTab,
} from './components/grid/GridMastersWorkspace';
import { HudDesignSample } from './components/hud/HudDesignSample';
import { sharedBotEngine } from './engine/botEngine';
import { TableMemoryManager } from './engine/botMemory';
import { SUIT_NAME, SUIT_SYMBOL } from './engine/deck';
import { clampBootAmount, formatCoins, MIN_BOOT } from './engine/economy';
import {
  applyMove,
  buildSeatTiers,
  createGameState,
  getCurrentTrickHighPlay,
  getLegalMoves,
} from './engine/gameEngine';
import { chooseRungMove, chooseRungTrump } from './engine/rungBotEngine';
import {
  applyRungMove,
  createRungGameState,
  getRungLegalMoves,
  type RungGameState,
  type RungLastTrickSummary,
  selectRungTrump,
} from './engine/rungEngine';
import { soundEngine } from './engine/sound';
import {
  AnimationSpeed,
  BotTier,
  clampPaceSeconds,
  DEFAULT_PACE_SECONDS,
  GameConfig,
  GameState,
  GameType,
  LastTrickSummary,
  Suit,
} from './engine/types';
import { useAdaptiveTablePerspective } from './hooks/useAdaptiveTablePerspective';
import { useCardClub } from './hooks/useCardClub';
import { getSavedDisplayName, useMultiplayerRoom } from './hooks/useMultiplayerRoom';
import {
  HandSettlementSummary,
  usePlayerProfile,
} from './hooks/usePlayerProfile';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { useFullscreen } from './hooks/useFullscreen';
import {
  loadPlatformAuth,
  type PlatformAuthState,
  recordCardMatchScore,
} from './services/gamepadPlatform';
import { isDevModeEnabled } from './utils/devMode';

interface SeatCoord {
  left: number; // percent 0..100
  top: number; // percent 0..100
}

const OPPONENT_COORDS: Record<number, SeatCoord[]> = {
  2: [{ left: 50, top: 15 }],
  3: [
    { left: 24, top: 21 },
    { left: 76, top: 21 },
  ],
  4: [
    { left: 12, top: 48 },
    { left: 50, top: 14 },
    { left: 88, top: 48 },
  ],
  5: [
    { left: 12, top: 57 },
    { left: 31, top: 15 },
    { left: 69, top: 15 },
    { left: 88, top: 57 },
  ],
  6: [
    { left: 11, top: 61 },
    { left: 24, top: 19 },
    { left: 50, top: 12 },
    { left: 76, top: 19 },
    { left: 89, top: 61 },
  ],
  7: [
    { left: 11, top: 63 },
    { left: 18, top: 26 },
    { left: 39, top: 12 },
    { left: 61, top: 12 },
    { left: 82, top: 26 },
    { left: 89, top: 63 },
  ],
  8: [
    { left: 10, top: 65 },
    { left: 14, top: 31 },
    { left: 32, top: 13 },
    { left: 50, top: 11 },
    { left: 68, top: 13 },
    { left: 86, top: 31 },
    { left: 90, top: 65 },
  ],
};

const PACE_STORAGE_KEY = 'getaway_pace_seconds_v1';

function loadSavedPaceSeconds(): number {
  try {
    const raw = window.localStorage.getItem(PACE_STORAGE_KEY);
    if (raw === null) return DEFAULT_PACE_SECONDS;
    return clampPaceSeconds(Number(raw));
  } catch {
    return DEFAULT_PACE_SECONDS;
  }
}

function savePaceSeconds(seconds: number): void {
  try {
    window.localStorage.setItem(PACE_STORAGE_KEY, String(clampPaceSeconds(seconds)));
  } catch {
    // Ignore storage errors
  }
}

const SPEED_TIMINGS: Record<
  AnimationSpeed,
  {
    aceLeadDelay: number;
    cleanHold: number;
    thullaHold: number;
    sweepDuration: number;
  }
> = {
  normal: {
    aceLeadDelay: 1000,
    cleanHold: 1350,
    thullaHold: 2050,
    sweepDuration: 340,
  },
  fast: {
    aceLeadDelay: 450,
    cleanHold: 720,
    thullaHold: 1200,
    sweepDuration: 220,
  },
  instant: {
    aceLeadDelay: 90,
    cleanHold: 220,
    thullaHold: 360,
    sweepDuration: 90,
  },
};

function resolveBotDelayMs(
  speed: AnimationSpeed,
  paceSeconds?: number
): number {
  if (speed === 'instant') return 120;
  if (speed === 'fast') return 1000;
  return clampPaceSeconds(paceSeconds ?? DEFAULT_PACE_SECONDS) * 1000;
}

const HUMAN_TURN_TIMEOUT_MS = 15000;

const TIER_SHORT: Record<BotTier, string> = {
  casual: 'Casual',
  tactical: 'Tactical',
  grandmaster: 'GM',
};

function formatOrdinal(n: number | null | undefined): string {
  if (!n || n <= 0) return 'Safe';
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function createDefaultConfig(): GameConfig {
  return {
    playerCount: 4,
    seat0Mode: 'human',
    difficulty: 'medium',
    useDifficultyMode: true,
    expertisePreset: 'mixed',
    seatTiers: buildSeatTiers(4, 'mixed'),
    rules: {
      thullaLeadRule: 'victim',
      lastCardEscapeRule: 'immediate',
    },
    speed: 'normal',
    paceSeconds: loadSavedPaceSeconds(),
    bootAmount: MIN_BOOT,
    rungVariant: 'single_sar',
  };
}

export default function App() {
  useAdaptiveTablePerspective();
  const devMode = useMemo(() => isDevModeEnabled(), []);

  const [activeGame, setActiveGame] = useState<GameType>(() => {
    if (typeof window === 'undefined') return 'getaway';
    const path = window.location.pathname.toLowerCase();
    const qGame = new URLSearchParams(window.location.search).get('game')?.toLowerCase();
    return path.startsWith('/rung') || qGame === 'rung' ? 'rung' : 'getaway';
  });
  const [appSuite, setAppSuite] = useState<'cards' | 'grids' | 'hud'>(() => {
    if (typeof window === 'undefined') return 'cards';
    const path = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (path.startsWith('/hud') || params.has('hud')) return 'hud';
    if (path.startsWith('/grid') || params.has('grid')) return 'grids';
    return 'cards';
  });
  const [gridTab, setGridTab] = useState<GridMastersTab>('daily');
  const [incomingGridCode, setIncomingGridCode] = useState<string | null>(null);
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [menuTab, setMenuTab] = useState<'play' | 'clubs' | 'tournaments' | 'stats' | 'themes'>('play');
  const [passFocused, setPassFocused] = useState(false);
  const [clubJoinCode, setClubJoinCode] = useState('');
  const [config, setConfig] = useState<GameConfig>(createDefaultConfig);
  const [gameState, setGameState] = useState<GameState>(() =>
    createGameState(createDefaultConfig())
  );
  const [rungState, setRungState] = useState<RungGameState>(() =>
    createRungGameState({
      variant: 'single_sar',
      difficulty: 'medium',
      seat0Mode: 'human',
      trumpCallerId: 0,
    })
  );
  const [rungResolvingSummary, setRungResolvingSummary] =
    useState<RungLastTrickSummary | null>(null);
  const [rungSweepOffset, setRungSweepOffset] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const memoryRef = useRef<TableMemoryManager>(new TableMemoryManager(4));
  const [memoryVersion, setMemoryVersion] = useState(0);

  // Trick resolution animation state
  const [resolvingSummary, setResolvingSummary] =
    useState<LastTrickSummary | null>(null);
  const [sweepTargetOffset, setSweepTargetOffset] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [lastBotNote, setLastBotNote] = useState<string | null>(null);
  const [botPaused, setBotPaused] = useState(false);

  // Audio, collapsible in-game info bar, exit confirm, & UI drawers
  const [soundOn, setSoundOn] = useState(true);
  const [soloInfoBarOpen, setSoloInfoBarOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [benchmarkOpen, setBenchmarkOpen] = useState(false);
  const [pwaOpen, setPwaOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [inspectorSeatId, setInspectorSeatId] = useState(0);

  // Mobile portrait orientation notice
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [portraitBannerDismissed, setPortraitBannerDismissed] = useState(false);

  // Persistent localStorage Win Tracker & Coins Profile
  const {
    profile,
    canAffordBoot,
    deductBoot,
    settleStakedHand,
    settleOnlineHand,
    settleRungStakedHand,
    settleRungOnlineHand,
    claimRefillBonus,
  } = usePlayerProfile();
  const soloDealIdRef = useRef(0);
  const settledSoloDealIdRef = useRef(0);
  const soloDealStakedRef = useRef(false);
  const soloDealBootRef = useRef(MIN_BOOT);
  const [soloSettlement, setSoloSettlement] =
    useState<HandSettlementSummary | null>(null);

  const soloRungDealIdRef = useRef(0);
  const settledSoloRungDealIdRef = useRef(0);
  const soloRungStakedRef = useRef(false);
  const soloRungBootRef = useRef(MIN_BOOT);
  const lastSoloRungCallerRef = useRef<number | null>(null);
  const [soloRungSettlement, setSoloRungSettlement] =
    useState<HandSettlementSummary | null>(null);

  const settledOnlineDealKeyRef = useRef<string | null>(null);
  const [onlineSettlement, setOnlineSettlement] =
    useState<HandSettlementSummary | null>(null);

  // Persistent Online Presence & Multiplayer Room Hook
  const mp = useMultiplayerRoom();
  // Card Club state (private clubs, knockout brackets, themes, match ledger, Stripe Club Pass)
  const cardClub = useCardClub();
  // Unified GamePad Google Auth state (shared with api.gamepad.win)
  const [platformAuth] = useState<PlatformAuthState>(loadPlatformAuth);
  // Fullscreen controller for immersive mobile play (hides system clock/status bar)
  const { isFullscreen, enterFullscreen, toggleFullscreen } = useFullscreen();
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinModalCode, setJoinModalCode] = useState('');
  const currentPlayerName = platformAuth.nickname || getSavedDisplayName() || 'Player';

  // Keep server online presence synced whenever local coins or streak change
  useEffect(() => {
    mp.syncPresence({
      coins: profile.coins,
      currentStreak: profile.currentStreak,
    });
  }, [mp.syncPresence, profile.coins, profile.currentStreak]);

  // Auto-open Join Room modal (?room=CODE) or Private Club invite (?club=CODE) or Stripe return (?billing=success)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        const clean = roomParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (clean.length >= 4) {
          setJoinModalCode(clean);
          setJoinModalOpen(true);
        }
      }
      const clubParam = params.get('club');
      if (clubParam) {
        const cleanClub = clubParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (cleanClub.length >= 4) {
          setClubJoinCode(cleanClub);
          setMenuTab('clubs');
        }
      }
      const gridParam = params.get('grid');
      if (gridParam) {
        const cleanGrid = gridParam.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
        if (cleanGrid.length >= 4) {
          setAppSuite('grids');
          setIncomingGridCode(cleanGrid);
        }
      }
      const billingParam = params.get('billing');
      if (billingParam === 'success') {
        setAppSuite('cards');
        setMenuTab('themes');
        setPassFocused(true);
        void cardClub.refreshBilling();
      }
    } catch {
      // ignore URL parsing errors
    }
  }, [cardClub.refreshBilling]);

  // Sync newly created multiplayer room code back to the active Club if launched from a Club
  useEffect(() => {
    if (mp.room && cardClub.activeClubCode) {
      void cardClub.attachClubRoom(cardClub.activeClubCode, mp.room.code);
    }
  }, [mp.room?.code, cardClub.activeClubCode, cardClub.attachClubRoom]);

  // Automatically close Join modal once joined into a room
  useEffect(() => {
    if (mp.room) {
      setJoinModalOpen(false);
    }
  }, [mp.room]);

  // Settle completed Solo Getaway human hand strictly once per deal into localStorage
  useEffect(() => {
    if (
      mp.room !== null ||
      screen !== 'playing' ||
      activeGame !== 'getaway' ||
      !gameState.isGameOver ||
      gameState.bhabhiId === null ||
      !soloDealStakedRef.current
    ) {
      return;
    }
    if (settledSoloDealIdRef.current === soloDealIdRef.current) return;
    settledSoloDealIdRef.current = soloDealIdRef.current;

    const seat0Player = gameState.players[0];
    const summary = settleStakedHand({
      escapeOrder: seat0Player.escapeOrder,
      isBhabhi: gameState.bhabhiId === 0,
      playerCount: gameState.players.length,
      bootAmount: soloDealBootRef.current,
    });
    setSoloSettlement(summary);
    const activeMatch = cardClub.activeTournamentMatch;
    cardClub.recordMatchHistory({
      gameType: 'getaway',
      mode: activeMatch ? 'tournament' : 'solo',
      won: summary.isWinner,
      wasBhabi: gameState.bhabhiId === 0,
      isKot: false,
      placement: seat0Player.escapeOrder ?? gameState.players.length,
      playerCount: gameState.players.length,
      bootAmount: soloDealBootRef.current,
      netCoins: summary.netDelta,
      tournamentName: activeMatch?.tournamentName,
    });
    if (activeMatch) {
      const advanced = gameState.bhabhiId !== 0;
      void cardClub.reportTournamentMatch(
        activeMatch.tournamentId,
        activeMatch.matchId,
        advanced
      );
      cardClub.setActiveTournamentMatch(null);
    }
    void recordCardMatchScore({
      gameId: 'bhaabi',
      won: gameState.bhabhiId !== 0,
      placement: seat0Player.escapeOrder ?? gameState.players.length,
      rawScore: summary.isWinner ? 1000 : 250,
      difficulty: config.difficulty,
      idempotencyKey: `bhaabi_solo_${soloDealIdRef.current}`,
    });
  }, [mp.room, screen, activeGame, gameState, config.difficulty, settleStakedHand, cardClub]);

  // Settle completed Solo Rung human hand strictly once per deal into shared localStorage profile
  useEffect(() => {
    if (
      mp.room !== null ||
      screen !== 'playing' ||
      activeGame !== 'rung' ||
      !rungState.isGameOver ||
      rungState.winnerTeam === null ||
      !soloRungStakedRef.current
    ) {
      return;
    }
    if (settledSoloRungDealIdRef.current === soloRungDealIdRef.current) return;
    settledSoloRungDealIdRef.current = soloRungDealIdRef.current;

    const seat0Team = rungState.players[0]?.team ?? 'A';
    const summary = settleRungStakedHand({
      isWinner: rungState.winnerTeam === seat0Team,
      bootAmount: soloRungBootRef.current,
    });
    setSoloRungSettlement(summary);
    const wonRung = rungState.winnerTeam === seat0Team;
    const activeMatch = cardClub.activeTournamentMatch;
    cardClub.recordMatchHistory({
      gameType: 'rung',
      mode: activeMatch ? 'tournament' : 'solo',
      won: wonRung,
      wasBhabi: false,
      isKot: Boolean(rungState.isKot),
      placement: wonRung ? 1 : 2,
      playerCount: 4,
      bootAmount: soloRungBootRef.current,
      netCoins: summary.netDelta,
      tournamentName: activeMatch?.tournamentName,
    });
    if (activeMatch) {
      void cardClub.reportTournamentMatch(
        activeMatch.tournamentId,
        activeMatch.matchId,
        wonRung
      );
      cardClub.setActiveTournamentMatch(null);
    }
    void recordCardMatchScore({
      gameId: 'rung',
      won: wonRung,
      placement: wonRung ? 1 : 2,
      rawScore: wonRung ? (rungState.isKot ? 1200 : 1000) : 250,
      difficulty: config.difficulty,
      idempotencyKey: `rung_solo_${soloRungDealIdRef.current}`,
    });
  }, [mp.room, screen, activeGame, rungState, config.difficulty, settleRungStakedHand, cardClub]);

  // Settle completed Online hand (Getaway or Rung) strictly once per deal into localStorage
  useEffect(() => {
    const room = mp.room;
    if (!room || room.myRole !== 'player' || room.mySeatIndex === null) {
      if (!room?.game?.isGameOver && !room?.rungGame?.isGameOver) {
        setOnlineSettlement(null);
      }
      return;
    }

    if (room.gameType === 'rung') {
      const rg = room.rungGame;
      if (!rg || !rg.isGameOver || !rg.winnerTeam) {
        if (!rg?.isGameOver) {
          setOnlineSettlement(null);
        }
        return;
      }

      const dealKey = `rung-${room.code}-${rg.dealNumber}`;
      if (settledOnlineDealKeyRef.current === dealKey) return;
      settledOnlineDealKeyRef.current = dealKey;

      const mySeat = rg.players[room.mySeatIndex];
      if (!mySeat) return;

      const summary = settleRungOnlineHand({
        isWinner: rg.winnerTeam === mySeat.team,
        bootAmount: rg.bootAmount,
        serverBalance: mySeat.coins,
        serverStreakBonus: mySeat.streakBonus,
      });
      const wonOnlineRung = rg.winnerTeam === mySeat.team;
      cardClub.recordMatchHistory({
        gameType: 'rung',
        mode: cardClub.activeClubCode ? 'club' : 'online',
        won: wonOnlineRung,
        wasBhabi: false,
        isKot: Boolean(rg.isKot),
        placement: wonOnlineRung ? 1 : 2,
        playerCount: 4,
        bootAmount: rg.bootAmount,
        netCoins: summary.netDelta,
        clubCode: cardClub.activeClubCode ?? undefined,
      });
      if (cardClub.activeClubCode) {
        void cardClub.recordClubMatchResult(cardClub.activeClubCode, {
          playerName: currentPlayerName,
          gameType: 'rung',
          didWin: wonOnlineRung,
          netCoins: summary.netDelta,
          roomCode: room.code,
        });
      }
      void recordCardMatchScore({
        gameId: 'rung',
        won: wonOnlineRung,
        placement: wonOnlineRung ? 1 : 2,
        rawScore: wonOnlineRung ? (rg.isKot ? 1200 : 1000) : 250,
        idempotencyKey: `rung_mp_${room.code}_${rg.dealNumber}`,
      });
      setOnlineSettlement(summary);
      return;
    }

    const game = room.game;
    if (!game || !game.isGameOver || game.bhabhiId === null) {
      if (!game?.isGameOver) {
        setOnlineSettlement(null);
      }
      return;
    }

    const dealKey = `${room.code}-${game.dealNumber}`;
    if (settledOnlineDealKeyRef.current === dealKey) return;
    settledOnlineDealKeyRef.current = dealKey;

    const mySeat = game.players[room.mySeatIndex];
    if (!mySeat) return;

    const summary = settleOnlineHand({
      escapeOrder: mySeat.escapeOrder,
      isBhabhi: game.bhabhiId === room.mySeatIndex,
      playerCount: game.players.length,
      bootAmount: game.bootAmount,
      serverBalance: mySeat.coins,
      serverStreakBonus: mySeat.streakBonus,
    });
    setOnlineSettlement(summary);
    const wasOnlineBhabi = game.bhabhiId === room.mySeatIndex;
    const bhabiPlayerName = game.players[game.bhabhiId]?.name;
    cardClub.recordMatchHistory({
      gameType: 'getaway',
      mode: cardClub.activeClubCode ? 'club' : 'online',
      won: summary.isWinner,
      wasBhabi: wasOnlineBhabi,
      isKot: false,
      placement: mySeat.escapeOrder ?? game.players.length,
      playerCount: game.players.length,
      bootAmount: game.bootAmount,
      netCoins: summary.netDelta,
      clubCode: cardClub.activeClubCode ?? undefined,
    });
    if (cardClub.activeClubCode) {
      void cardClub.recordClubMatchResult(cardClub.activeClubCode, {
        playerName: currentPlayerName,
        gameType: 'getaway',
        didWin: summary.isWinner,
        wasBhabi: wasOnlineBhabi,
        netCoins: summary.netDelta,
        roomCode: room.code,
        bhabiName: bhabiPlayerName,
      });
    }
    void recordCardMatchScore({
      gameId: 'bhaabi',
      won: game.bhabhiId !== room.mySeatIndex,
      placement: mySeat.escapeOrder ?? game.players.length,
      rawScore: summary.isWinner ? 1000 : 250,
      idempotencyKey: `bhaabi_mp_${room.code}_${game.dealNumber}`,
    });
  }, [mp.room, settleOnlineHand, settleRungOnlineHand, cardClub, currentPlayerName]);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install: promptInstall } = usePWAInstall();

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait =
        window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitMobile(portrait);
      if (!portrait) {
        setPortraitBannerDismissed(false);
      }
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    soundEngine.setEnabled(soundOn);
  }, [soundOn]);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const startNewDeal = useCallback(
    (nextConfig: GameConfig, enterGame = true) => {
      const effectiveMode = devMode ? nextConfig.seat0Mode : 'human';
      const isHumanStaked = enterGame && effectiveMode === 'human';
      const activeBoot = clampBootAmount(nextConfig.bootAmount, profile.coins);
      const normalizedConfig: GameConfig = {
        ...nextConfig,
        seat0Mode: effectiveMode,
        bootAmount: activeBoot,
      };

      if (isHumanStaked) {
        if (!deductBoot(activeBoot)) {
          setScreen('menu');
          return;
        }
      }

      clearAllTimers();
      soloDealIdRef.current += 1;
      soloDealStakedRef.current = isHumanStaked;
      soloDealBootRef.current = activeBoot;
      setActiveGame('getaway');
      setSoloSettlement(null);
      setSoloInfoBarOpen(false);
      setConfig(normalizedConfig);
      memoryRef.current = new TableMemoryManager(normalizedConfig.playerCount);
      setGameState(createGameState(normalizedConfig));
      setResolvingSummary(null);
      setSweepTargetOffset(null);
      setLastBotNote(null);
      setBotPaused(false);
      setExitConfirmOpen(false);
      setInspectorSeatId(0);
      setMemoryVersion((v) => v + 1);
      if (enterGame) {
        setScreen('playing');
      }
    },
    [clearAllTimers, deductBoot, devMode, profile.coins]
  );

  const startNewRungDeal = useCallback(
    (nextConfig: GameConfig, enterGame = true) => {
      const effectiveMode = devMode ? nextConfig.seat0Mode : 'human';
      const isHumanStaked = enterGame && effectiveMode === 'human';
      const activeBoot = clampBootAmount(nextConfig.bootAmount, profile.coins);
      const variant =
        nextConfig.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar';
      const normalizedConfig: GameConfig = {
        ...nextConfig,
        seat0Mode: effectiveMode,
        bootAmount: activeBoot,
        rungVariant: variant,
      };

      if (isHumanStaked) {
        if (!deductBoot(activeBoot)) {
          setScreen('menu');
          return;
        }
      }

      clearAllTimers();
      soloRungDealIdRef.current += 1;
      soloRungStakedRef.current = isHumanStaked;
      soloRungBootRef.current = activeBoot;
      const nextCaller =
        lastSoloRungCallerRef.current === null
          ? 0
          : (lastSoloRungCallerRef.current + 1) % 4;
      lastSoloRungCallerRef.current = nextCaller;

      setActiveGame('rung');
      setSoloRungSettlement(null);
      setSoloInfoBarOpen(false);
      setConfig(normalizedConfig);
      setRungState(
        createRungGameState({
          variant,
          difficulty: normalizedConfig.difficulty,
          seat0Mode: effectiveMode,
          trumpCallerId: nextCaller,
        })
      );
      setRungResolvingSummary(null);
      setRungSweepOffset(null);
      setExitConfirmOpen(false);
      if (enterGame) {
        setScreen('playing');
      }
    },
    [clearAllTimers, deductBoot, devMode, profile.coins]
  );

  const handleConfirmExitToMenu = useCallback(() => {
    clearAllTimers();
    setResolvingSummary(null);
    setSweepTargetOffset(null);
    setRungResolvingSummary(null);
    setRungSweepOffset(null);
    setExitConfirmOpen(false);
    setSoloInfoBarOpen(false);
    setMemoryOpen(false);
    if (cardClub.activeTournamentMatch) {
      cardClub.setActiveTournamentMatch(null);
      setMenuTab('tournaments');
    }
    setScreen('menu');
  }, [clearAllTimers, cardClub]);

  const handleUpdateConfig = useCallback((next: GameConfig) => {
    const cleanPace = clampPaceSeconds(next.paceSeconds ?? DEFAULT_PACE_SECONDS);
    savePaceSeconds(cleanPace);
    setConfig({ ...next, paceSeconds: cleanPace });
  }, []);

  const cycleSpeed = useCallback(() => {
    if (devMode && config.speed === 'instant') {
      setConfig((prev) => ({ ...prev, speed: 'normal' }));
      return;
    }
    setSetupOpen(true);
  }, [devMode, config.speed]);

  const getSweepOffsetForSeat = useCallback(
    (seatId: number, playerCount: number): { x: number; y: number } => {
      if (seatId === 0) return { x: 0, y: 150 };
      const coords = OPPONENT_COORDS[playerCount] ?? OPPONENT_COORDS[4];
      const coord = coords[seatId - 1];
      if (!coord) return { x: 0, y: -140 };
      return {
        x: Math.round((coord.left - 50) * 4.5),
        y: Math.round((coord.top - 48) * 3.8),
      };
    },
    []
  );

  const commitMove = useCallback(
    (cardId: string, note?: string) => {
      setGameState((prev) => {
        if (prev.isGameOver) return prev;
        const next = applyMove(prev, cardId);
        const playedCard = prev.players[prev.currentTurnId].hand.find(
          (c) => c.id === cardId
        );
        if (playedCard) {
          memoryRef.current.observeMove(prev, playedCard, next);
          setMemoryVersion((v) => v + 1);
        }
        if (note) {
          setLastBotNote(note);
        }

        const trickCompleted =
          next.trickNumber > prev.trickNumber && next.lastTrick !== null;

        if (!trickCompleted) {
          soundEngine.playCardFlick();
        } else if (next.lastTrick) {
          const summary = next.lastTrick;
          const timing = SPEED_TIMINGS[config.speed];

          if (summary.type === 'thulla') {
            soundEngine.playThulla();
          } else {
            soundEngine.playCleanTrick();
          }

          if (summary.newlyEscapedIds.length > 0 && !next.isGameOver) {
            soundEngine.playEscape();
          }
          if (next.isGameOver && next.bhabhiId !== null) {
            soundEngine.playGameOver(next.players[next.bhabhiId].isHuman);
          }

          setResolvingSummary(summary);
          setSweepTargetOffset(null);

          const holdMs =
            summary.type === 'thulla' ? timing.thullaHold : timing.cleanHold;
          const sweepStart = Math.max(40, holdMs - timing.sweepDuration);

          const sweepTimer = window.setTimeout(() => {
            const offset =
              summary.type === 'thulla'
                ? getSweepOffsetForSeat(
                    summary.winnerOrVictimId,
                    next.players.length
                  )
                : { x: 0, y: -130 };
            setSweepTargetOffset(offset);
          }, sweepStart);

          const clearTimer = window.setTimeout(() => {
            setResolvingSummary(null);
            setSweepTargetOffset(null);
          }, holdMs);

          timersRef.current.push(sweepTimer, clearTimer);
        }

        return next;
      });
    },
    [config.speed, getSweepOffsetForSeat]
  );

  const anyOverlayOpen =
    exitConfirmOpen || setupOpen || memoryOpen || benchmarkOpen || pwaOpen;

  // Bot turn delay driven by configured paceSeconds (default 3s, 1-20s)
  const turnTimerKey = `${gameState.trickNumber}-${gameState.turnNumber}-${gameState.currentTurnId}-${config.speed}-${config.paceSeconds ?? DEFAULT_PACE_SECONDS}`;
  const currentBotDelayMs = resolveBotDelayMs(config.speed, config.paceSeconds);

  // Automatic turn scheduler for Solo Getaway
  useEffect(() => {
    if (
      mp.room !== null ||
      screen !== 'playing' ||
      activeGame !== 'getaway' ||
      gameState.isGameOver ||
      resolvingSummary !== null ||
      anyOverlayOpen
    ) {
      return;
    }

    const currentPlayer = gameState.players[gameState.currentTurnId];
    if (!currentPlayer) return;

    const isAutoAceSpadesLead =
      gameState.trickNumber === 1 && gameState.currentTrick.length === 0;

    if (!isAutoAceSpadesLead && currentPlayer.isHuman) {
      return;
    }

    if (!isAutoAceSpadesLead && config.seat0Mode === 'bot' && botPaused) {
      return;
    }

    const timing = SPEED_TIMINGS[config.speed];
    const delay = isAutoAceSpadesLead ? timing.aceLeadDelay : currentBotDelayMs;

    const timer = window.setTimeout(() => {
      if (isAutoAceSpadesLead) {
        commitMove(
          'AS',
          `${currentPlayer.name} automatically opened Trick 1 with A♠`
        );
        return;
      }

      const mem = memoryRef.current.getSeatMemory(currentPlayer.id);
      const decision = sharedBotEngine.chooseMove(
        gameState,
        currentPlayer.id,
        currentPlayer.tier,
        mem,
        currentPlayer.expertisePct
      );
      const botLabel =
        currentPlayer.expertisePct !== null
          ? currentPlayer.expertisePct <= 25
            ? 'Easy'
            : currentPlayer.expertisePct <= 50
            ? 'Medium'
            : 'Hard'
          : TIER_SHORT[currentPlayer.tier];
      commitMove(
        decision.card.id,
        `${currentPlayer.name} (${botLabel}): ${decision.reason}`
      );
    }, delay);

    timersRef.current.push(timer);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    mp.room,
    screen,
    activeGame,
    gameState,
    resolvingSummary,
    anyOverlayOpen,
    config.speed,
    config.seat0Mode,
    currentBotDelayMs,
    botPaused,
    commitMove,
  ]);

  // Solo Rung trump selection & card move handlers
  const handleSoloSelectRungTrump = useCallback((suit: Suit) => {
    soundEngine.playCardFlick();
    setRungState((prev) => {
      if (prev.phase !== 'CALLING_RUNG') return prev;
      return selectRungTrump(prev, suit);
    });
  }, []);

  const commitSoloRungMove = useCallback(
    (cardId: string) => {
      setRungState((prev) => {
        if (prev.isGameOver || prev.phase !== 'PLAYING_TRICK') return prev;
        const next = applyRungMove(prev, cardId);
        const trickCompleted =
          next.lastTrick !== null && next.lastTrick !== prev.lastTrick;

        if (!trickCompleted) {
          soundEngine.playCardFlick();
        } else if (next.lastTrick) {
          const summary = next.lastTrick;
          const timing = SPEED_TIMINGS[config.speed];

          if (summary.wasTrumpCut || summary.doubleSarCollected >= 2) {
            soundEngine.playThulla();
          } else {
            soundEngine.playCleanTrick();
          }

          if (next.isGameOver && next.winnerTeam !== null) {
            const seat0Team = next.players[0]?.team ?? 'A';
            soundEngine.playGameOver(next.winnerTeam !== seat0Team);
          }

          setRungResolvingSummary(summary);
          setRungSweepOffset(null);

          const holdMs =
            summary.wasTrumpCut || summary.doubleSarCollected >= 2
              ? timing.thullaHold
              : timing.cleanHold;
          const sweepStart = Math.max(40, holdMs - timing.sweepDuration);

          const sweepTimer = window.setTimeout(() => {
            const offset = getSweepOffsetForSeat(summary.winnerId, 4);
            setRungSweepOffset(offset);
          }, sweepStart);

          const clearTimer = window.setTimeout(() => {
            setRungResolvingSummary(null);
            setRungSweepOffset(null);
          }, holdMs);

          timersRef.current.push(sweepTimer, clearTimer);
        }

        return next;
      });
    },
    [config.speed, getSweepOffsetForSeat]
  );

  // Automatic bot turn scheduler for Solo Rung (trump selection + trick play)
  useEffect(() => {
    if (
      mp.room !== null ||
      screen !== 'playing' ||
      activeGame !== 'rung' ||
      rungState.isGameOver ||
      rungResolvingSummary !== null ||
      anyOverlayOpen
    ) {
      return;
    }

    if (rungState.phase === 'CALLING_RUNG') {
      const caller = rungState.players[rungState.trumpCallerId];
      if (!caller || caller.isHuman) return;

      const delay =
        config.speed === 'instant'
          ? 120
          : config.speed === 'fast'
          ? 900
          : Math.min(currentBotDelayMs, 3500);

      const timer = window.setTimeout(() => {
        const picked = chooseRungTrump(caller.hand, caller.difficulty);
        handleSoloSelectRungTrump(picked);
      }, delay);
      timersRef.current.push(timer);
      return () => {
        window.clearTimeout(timer);
      };
    }

    if (rungState.phase === 'PLAYING_TRICK') {
      const actor = rungState.players[rungState.currentTurnId];
      if (!actor || actor.isHuman) return;

      const timer = window.setTimeout(() => {
        const decision = chooseRungMove(rungState, actor.id);
        commitSoloRungMove(decision.card.id);
      }, currentBotDelayMs);
      timersRef.current.push(timer);
      return () => {
        window.clearTimeout(timer);
      };
    }
  }, [
    mp.room,
    screen,
    activeGame,
    rungState,
    rungResolvingSummary,
    anyOverlayOpen,
    config.speed,
    currentBotDelayMs,
    handleSoloSelectRungTrump,
    commitSoloRungMove,
  ]);

  const isSoloRungHumanTurn =
    mp.room === null &&
    screen === 'playing' &&
    activeGame === 'rung' &&
    !rungState.isGameOver &&
    rungResolvingSummary === null &&
    !anyOverlayOpen &&
    Boolean(rungState.players[0]?.isHuman) &&
    ((rungState.phase === 'CALLING_RUNG' && rungState.trumpCallerId === 0) ||
      (rungState.phase === 'PLAYING_TRICK' && rungState.currentTurnId === 0));

  const soloRungLegalIds = useMemo(() => {
    if (
      !isSoloRungHumanTurn ||
      rungState.phase !== 'PLAYING_TRICK' ||
      rungState.currentTurnId !== 0
    ) {
      return new Set<string>();
    }
    return new Set(getRungLegalMoves(rungState, 0).map((c) => c.id));
  }, [isSoloRungHumanTurn, rungState]);

  const handleSoloRungTimeout = useCallback(() => {
    if (
      mp.room !== null ||
      screen !== 'playing' ||
      activeGame !== 'rung' ||
      rungState.isGameOver ||
      rungResolvingSummary !== null ||
      !rungState.players[0]?.isHuman
    ) {
      return;
    }
    if (rungState.phase === 'CALLING_RUNG' && rungState.trumpCallerId === 0) {
      const suit = chooseRungTrump(rungState.players[0].hand, 'medium');
      handleSoloSelectRungTrump(suit);
      return;
    }
    if (rungState.phase === 'PLAYING_TRICK' && rungState.currentTurnId === 0) {
      const decision = chooseRungMove(rungState, 0);
      commitSoloRungMove(decision.card.id);
    }
  }, [
    mp.room,
    screen,
    activeGame,
    rungState,
    rungResolvingSummary,
    handleSoloSelectRungTrump,
    commitSoloRungMove,
  ]);

  const soloRungSeats: RungTableSeat[] = useMemo(
    () =>
      rungState.players.map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        isHuman: p.isHuman,
        connected: true,
        botTakeover: false,
        botTakeoverReason: null,
        cardCount: p.hand.length,
        hand: p.hand,
        tricksWonPersonally: p.tricksWonPersonally,
      })),
    [rungState.players]
  );

  const seat0 = gameState.players[0];
  const isAutoAceLead =
    gameState.trickNumber === 1 && gameState.currentTrick.length === 0;
  const isHumanTurn =
    screen === 'playing' &&
    !gameState.isGameOver &&
    resolvingSummary === null &&
    !exitConfirmOpen &&
    seat0.isHuman &&
    gameState.currentTurnId === 0 &&
    !isAutoAceLead;

  const legalMovesSeat0 = useMemo(() => {
    if (!isHumanTurn) return new Set<string>();
    return new Set(getLegalMoves(gameState, 0).map((c) => c.id));
  }, [gameState, isHumanTurn]);

  const handleHumanTurnTimeout = useCallback(() => {
    if (
      screen !== 'playing' ||
      gameState.isGameOver ||
      resolvingSummary !== null ||
      !seat0.isHuman ||
      gameState.currentTurnId !== 0
    ) {
      return;
    }
    const legal = getLegalMoves(gameState, 0);
    if (legal.length === 0) return;
    const mem = memoryRef.current.getSeatMemory(0);
    const decision = sharedBotEngine.chooseMove(gameState, 0, 'tactical', mem);
    commitMove(
      decision.card.id,
      `Time expired — auto-played ${decision.card.id}`
    );
  }, [screen, gameState, resolvingSummary, seat0.isHuman, commitMove]);

  const currentActor = gameState.players[gameState.currentTurnId];
  const currentTiming = SPEED_TIMINGS[config.speed];
  const turnTimerDurationMs = isHumanTurn
    ? HUMAN_TURN_TIMEOUT_MS
    : isAutoAceLead
    ? currentTiming.aceLeadDelay
    : currentBotDelayMs;
  const turnTimerActive =
    screen === 'playing' &&
    !gameState.isGameOver &&
    resolvingSummary === null;
  const turnTimerPaused =
    anyOverlayOpen ||
    (config.seat0Mode === 'bot' && botPaused && !isAutoAceLead);
  const turnTimerStatusLabel = resolvingSummary
    ? resolvingSummary.type === 'thulla'
      ? 'THULLA! Picking up pile'
      : 'Clean trick burned'
    : isAutoAceLead
    ? 'Opening with A♠'
    : isHumanTurn
    ? gameState.ledSuit === null
      ? 'Lead any card'
      : seat0.hand.some((c) => c.suit === gameState.ledSuit)
      ? `Follow ${SUIT_SYMBOL[gameState.ledSuit]} ${SUIT_NAME[gameState.ledSuit]}`
      : 'Void — play THULLA!'
    : 'Making a move';

  const seat0Snapshot = useMemo(() => {
    void memoryVersion;
    return memoryRef.current.getSeatMemory(0).snapshot(gameState);
  }, [gameState, memoryVersion]);

  const inspectorSnapshot = useMemo(() => {
    void memoryVersion;
    const safeId = Math.min(inspectorSeatId, gameState.players.length - 1);
    return memoryRef.current.getSeatMemory(safeId).snapshot(gameState);
  }, [gameState, inspectorSeatId, memoryVersion]);

  const opponentCoords =
    OPPONENT_COORDS[gameState.players.length] ?? OPPONENT_COORDS[4];

  const highestTrickPlayerId = useMemo(() => {
    const activePlays = resolvingSummary
      ? resolvingSummary.plays
      : gameState.currentTrick;
    const activeLed = resolvingSummary
      ? resolvingSummary.ledSuit
      : gameState.ledSuit;
    return getCurrentTrickHighPlay(activePlays, activeLed)?.playerId ?? null;
  }, [resolvingSummary, gameState.currentTrick, gameState.ledSuit]);

  const turnPrompt = useMemo(() => {
    if (gameState.isGameOver && gameState.bhabhiId !== null) {
      return `${gameState.players[gameState.bhabhiId].name} is the Bhabhi`;
    }
    if (gameState.trickNumber === 1 && gameState.currentTrick.length === 0) {
      const holder = gameState.players[gameState.currentTurnId];
      return `${holder.name} holds A♠ — opening first trick`;
    }
    const actor = gameState.players[gameState.currentTurnId];
    if (isHumanTurn) {
      if (gameState.ledSuit === null) {
        return 'Your lead — play any card';
      }
      const hasSuit = seat0.hand.some((c) => c.suit === gameState.ledSuit);
      if (hasSuit) {
        return `Your turn — follow ${SUIT_SYMBOL[gameState.ledSuit]} ${SUIT_NAME[gameState.ledSuit]}`;
      }
      return `Void in ${SUIT_SYMBOL[gameState.ledSuit]} — play any card to deliver THULLA!`;
    }
    return `${actor.name} to play`;
  }, [gameState, isHumanTurn, seat0.hand]);

  const handleOpenSeatInspector = (seatId: number) => {
    if (!devMode) return;
    setInspectorSeatId(seatId);
    setMemoryOpen(true);
  };

  const handleInstallAction = async () => {
    if (!devMode && isInstallable && !isInstalled) {
      await promptInstall();
      return;
    }
    setPwaOpen(true);
  };

  const inFullScreenGame =
    (mp.room !== null && mp.room.phase === 'playing') ||
    (mp.room === null && screen === 'playing');

  const showMatchInvites = mp.room === null && screen === 'menu';

  const nextSoloBoot = clampBootAmount(config.bootAmount, profile.coins);

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#0b0705] text-stone-100 select-none">
      {/* Strict 3-Zone Top Bar (Brand Switcher | Context Navigation | Unified Pass CTA) */}
      {!inFullScreenGame && (
        <header className="relative z-30 h-14 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 bg-[#0d110f]/95 border-b border-amber-200/15">
          {/* Zone 1: Clear Segmented Brand Switcher (Card Club | Grid Masters) */}
          <div
            role="tablist"
            aria-label="Game suite switcher"
            className="flex items-center rounded-lg border border-amber-200/20 bg-[#080b0a] p-0.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={appSuite === 'cards'}
              onClick={() => {
                if (mp.room) {
                  mp.leaveRoom();
                }
                setAppSuite('cards');
                setPassFocused(false);
                setMenuTab('play');
              }}
              className={`h-8 px-2.5 sm:px-3 rounded-md flex items-center gap-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                appSuite === 'cards'
                  ? 'bg-amber-500/20 text-amber-100 border border-amber-400/50'
                  : 'border border-transparent text-stone-300 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <Spade
                className={`w-3.5 h-3.5 shrink-0 ${
                  appSuite === 'cards'
                    ? 'text-amber-400 fill-amber-400'
                    : 'text-stone-400'
                }`}
              />
              <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
                Card Club
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={appSuite === 'grids'}
              onClick={() => {
                if (mp.room) {
                  mp.leaveRoom();
                }
                setAppSuite('grids');
                setPassFocused(false);
              }}
              className={`h-8 px-2.5 sm:px-3 rounded-md flex items-center gap-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                appSuite === 'grids'
                  ? 'bg-amber-500/20 text-amber-100 border border-amber-400/50'
                  : 'border border-transparent text-stone-300 hover:text-white hover:bg-stone-800/70'
              }`}
            >
              <Grid3x3
                className={`w-3.5 h-3.5 shrink-0 ${
                  appSuite === 'grids' ? 'text-amber-400' : 'text-stone-400'
                }`}
              />
              <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
                Grid Masters
              </span>
            </button>
          </div>

          {/* Zone 2: Context Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {appSuite === 'hud' ? (
              <span className="text-xs font-medium text-stone-400 whitespace-nowrap">
                Standardized Web &amp; Play Store HUD Kit
              </span>
            ) : appSuite === 'cards' ? (
                  [
                    { id: 'play', label: 'Play' },
                    { id: 'clubs', label: 'Clubs' },
                    { id: 'tournaments', label: 'Tournaments' },
                    { id: 'stats', label: 'Stats' },
                    { id: 'themes', label: 'Themes' },
                  ] as const
                ).map((navItem) => {
                  const active = mp.room === null && menuTab === navItem.id;
                  return (
                    <button
                      key={navItem.id}
                      type="button"
                      onClick={() => {
                        if (mp.room) {
                          mp.leaveRoom();
                        }
                        setPassFocused(false);
                        setMenuTab(navItem.id);
                      }}
                      className={`h-14 px-2.5 sm:px-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 text-amber-200 font-semibold'
                          : 'border-transparent text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      {navItem.label}
                    </button>
                  );
                })
              : (
                  [
                    { id: 'daily', label: 'Daily' },
                    { id: 'gridlock', label: 'GridLock' },
                    { id: 'prism', label: 'Prism Pulse' },
                    { id: 'circuit', label: 'Circuit Run' },
                    { id: 'create', label: 'Create' },
                  ] as const
                ).map((navItem) => {
                  const active = gridTab === navItem.id;
                  return (
                    <button
                      key={navItem.id}
                      type="button"
                      onClick={() => setGridTab(navItem.id)}
                      className={`h-14 px-2.5 sm:px-3 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-amber-400 text-amber-200 font-semibold'
                          : 'border-transparent text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      {navItem.label}
                    </button>
                  );
                })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => {
              if (mp.room) {
                mp.leaveRoom();
              }
              setAppSuite('cards');
              setPassFocused(true);
              setMenuTab('themes');
            }}
            className={`h-9 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              cardClub.hasClubPass
                ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>
              {cardClub.hasClubPass
                ? 'Pass Active'
                : appSuite === 'grids'
                ? 'Master Pass'
                : 'Club Pass'}
            </span>
          </button>
        </header>
      )}

      {/* Non-blocking Mobile Portrait Orientation Prompt */}
      {isPortraitMobile && !portraitBannerDismissed && (
        <div className="relative z-30 flex items-center justify-between gap-2 px-3 py-1.5 bg-amber-950/95 border-b border-amber-400/35 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <RotateCw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Rotate Device to Landscape for Best Table View</span>
          </div>
          <button
            type="button"
            onClick={() => setPortraitBannerDismissed(true)}
            className="px-2 py-0.5 rounded text-[11px] font-semibold text-amber-200 hover:bg-amber-900/70 whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Offline Status Notice */}
      {!isOnline && (
        <div className="fixed bottom-3 left-3 z-40 flex items-center gap-2 rounded-lg bg-amber-600/95 px-3 py-1.5 text-xs font-semibold text-stone-950 shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Offline Mode
        </div>
      )}

      {/* Active Knockout Tournament Match Indicator */}
      {inFullScreenGame && cardClub.activeTournamentMatch && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2 rounded-lg bg-[#101412]/90 border border-amber-400/45 px-3 py-1 text-[11px] font-medium text-amber-100 shadow-lg whitespace-nowrap">
          <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            {cardClub.activeTournamentMatch.tournamentName} ·{' '}
            {cardClub.activeTournamentMatch.roundLabel} vs{' '}
            {cardClub.activeTournamentMatch.opponentName}
          </span>
        </div>
      )}

      {/* MULTIPLAYER ROOM LOBBY / LIVE TABLE vs SOLO MAIN MENU / SOLO TABLE */}
      {mp.room !== null ? (
        mp.room.phase === 'lobby' ? (
          <RoomLobby
            room={mp.room}
            myCoins={profile.coins}
            devMode={devMode}
            error={mp.error}
            onDismissError={mp.clearError}
            onFillBot={mp.fillBotSeat}
            onClearSeat={mp.clearBotSeat}
            onSwitchRole={mp.switchRole}
            onSwapSeat={mp.swapSeat}
            onUpdateSettings={mp.updateSettings}
            onStartGame={mp.startGame}
            onLeaveRoom={mp.leaveRoom}
          />
        ) : mp.room.gameType === 'rung' && mp.room.rungGame ? (
          (() => {
            const room = mp.room;
            const rg = room.rungGame;
            if (!rg) return null;
            const isGuestViewer = room.myRole === 'guest';
            const isHostViewer = room.hostClientId === room.myClientId;
            const mySeat =
              room.mySeatIndex !== null ? rg.players[room.mySeatIndex] : null;
            const isLocalRungTurn =
              !isGuestViewer &&
              !rg.isGameOver &&
              rg.resolvingSummary === null &&
              ((rg.phase === 'CALLING_RUNG' && rg.canSelectTrump) ||
                (rg.phase === 'PLAYING_TRICK' && rg.legalCardIds.length > 0));
            const seats: RungTableSeat[] = rg.players.map((p) => ({
              id: p.id,
              name: p.name,
              team: p.team,
              isHuman: p.isHuman,
              connected: p.connected,
              botTakeover: p.botTakeover,
              botTakeoverReason: p.botTakeoverReason,
              cardCount: p.cardCount,
              hand: p.hand,
              tricksWonPersonally: p.tricksWonPersonally,
            }));

            return (
              <RungTable
                mode="multiplayer"
                roomCode={room.code}
                connectionStatus={mp.status}
                guestCount={room.guests.length}
                isGuest={isGuestViewer}
                isHost={isHostViewer}
                isPublicRoom={room.visibility === 'public'}
                viewerSeatId={room.mySeatIndex}
                variant={rg.variant}
                phase={rg.phase}
                players={seats}
                trumpCallerId={rg.trumpCallerId}
                trumpSuit={rg.trumpSuit}
                canSelectTrump={rg.canSelectTrump}
                currentTrick={rg.currentTrick}
                ledSuit={rg.ledSuit}
                trickLeaderId={rg.trickLeaderId}
                currentTurnId={rg.currentTurnId}
                trickNumber={rg.trickNumber}
                teamTricks={rg.teamTricks}
                doubleSarPile={rg.doubleSarPile}
                doubleSarLastWinnerTeam={rg.doubleSarLastWinnerTeam}
                resolvingSummary={rg.resolvingSummary}
                isGameOver={rg.isGameOver}
                winnerTeam={rg.winnerTeam}
                isKot={rg.isKot}
                legalCardIds={new Set(rg.legalCardIds)}
                bootAmount={rg.bootAmount}
                paceLabel={
                  room.speed === 'instant'
                    ? 'Max'
                    : `${clampPaceSeconds(room.paceSeconds)}s`
                }
                soundOn={soundOn}
                turnTimerKey={`mp-rung-${rg.dealNumber}-${rg.phase}-${rg.trickNumber}-${rg.turnNumber}-${rg.currentTurnId}`}
                turnDurationMs={rg.turnDurationMs}
                turnActive={!rg.isGameOver && rg.resolvingSummary === null}
                isLocalHumanTurn={isLocalRungTurn}
                turnEndsAtMs={rg.turnEndsAt}
                serverOffsetMs={mp.serverOffsetMs}
                settlement={onlineSettlement}
                canAffordNextBoot={canAffordBoot(rg.bootAmount)}
                myAutoBotEnabled={Boolean(mySeat?.botTakeover)}
                onSelectTrump={mp.selectRungTrump}
                onPlayCard={mp.playCard}
                onToggleSound={() => setSoundOn((s) => !s)}
                onToggleAutoBot={mp.toggleAutoBot}
                onDealAgain={mp.dealAgain}
                onReturnToLobby={mp.returnToLobby}
                onClaimRefill={claimRefillBonus}
                onExit={mp.leaveRoom}
              />
            );
          })()
        ) : (
          <MultiplayerTable
            room={mp.room}
            connectionStatus={mp.status}
            serverOffsetMs={mp.serverOffsetMs}
            soundOn={soundOn}
            settlement={onlineSettlement}
            onToggleSound={() => setSoundOn((s) => !s)}
            onPlayCard={mp.playCard}
            onToggleAutoBot={mp.toggleAutoBot}
            onDealAgain={mp.dealAgain}
            onReturnToLobby={mp.returnToLobby}
            onLeaveRoom={mp.leaveRoom}
          />
        )
      ) : screen === 'menu' ? (
        appSuite === 'hud' ? (
          <HudDesignSample />
        ) : appSuite === 'grids' ? (
          <GridMastersWorkspace
            activeTab={gridTab}
            onSelectTab={setGridTab}
            clientId={cardClub.clientId}
            playerName={currentPlayerName}
            hasClubPass={cardClub.hasClubPass}
            incomingCode={incomingGridCode}
            onClearIncomingCode={() => setIncomingGridCode(null)}
            onOpenPass={() => {
              setAppSuite('cards');
              setPassFocused(true);
              setMenuTab('themes');
            }}
          />
        ) : menuTab === 'clubs' ? (
          <ClubsView
            clientId={cardClub.clientId}
            playerName={currentPlayerName}
            clubs={cardClub.clubs}
            loading={cardClub.clubsLoading}
            error={cardClub.clubError}
            hasClubPass={cardClub.hasClubPass}
            initialJoinCode={clubJoinCode}
            onRefresh={() => void cardClub.refreshClubs()}
            onCreateClub={cardClub.createClub}
            onJoinClub={cardClub.joinClub}
            onLaunchClubTable={async (club) => {
              cardClub.setActiveClubCode(club.code);
              setActiveGame(club.defaultGame);
              if (club.theme === 'emerald' || cardClub.hasClubPass) {
                cardClub.setTableTheme(club.theme);
              }
              await mp.createRoom({
                displayName: currentPlayerName,
                gameType: club.defaultGame,
                rungVariant: club.rungVariant,
                visibility: 'private',
                maxPlayers: club.defaultGame === 'rung' ? 4 : club.defaultSeats,
                bootAmount: clampBootAmount(club.defaultBoot, profile.coins),
                difficulty: config.difficulty,
                rules: config.rules,
                speed: config.speed,
                paceSeconds: clampPaceSeconds(config.paceSeconds ?? DEFAULT_PACE_SECONDS),
              });
            }}
            onJoinLiveClubRoom={(club, roomCode) => {
              cardClub.setActiveClubCode(club.code);
              setActiveGame(club.defaultGame);
              mp.clearError();
              setJoinModalCode(roomCode);
              setJoinModalOpen(true);
            }}
            onOpenPass={() => {
              setPassFocused(true);
              setMenuTab('themes');
            }}
          />
        ) : menuTab === 'tournaments' ? (
          <TournamentsView
            clientId={cardClub.clientId}
            playerName={currentPlayerName}
            tournaments={cardClub.tournaments}
            loading={cardClub.tournamentsLoading}
            error={cardClub.tournamentError}
            hasClubPass={cardClub.hasClubPass}
            onRefresh={() => void cardClub.refreshTournaments()}
            onCreateTournament={cardClub.createTournament}
            onJoinTournament={cardClub.joinTournament}
            onPlayBracketMatch={(tournament, match, roundLabel) => {
              const opponentName =
                match.playerA?.id === cardClub.clientId
                  ? match.playerB?.name || 'Rival'
                  : match.playerA?.name || 'Rival';
              cardClub.setActiveTournamentMatch({
                tournamentId: tournament.id,
                tournamentName: tournament.name,
                matchId: match.id,
                roundLabel,
                opponentName,
                gameType: tournament.gameType,
                rungVariant: tournament.rungVariant,
                bootAmount: tournament.bootAmount,
              });
              const matchBoot = clampBootAmount(tournament.bootAmount, profile.coins);
              const nextCfg: GameConfig = {
                ...config,
                playerCount: 4,
                bootAmount: matchBoot,
                rungVariant: tournament.rungVariant,
                seatTiers: buildSeatTiers(4, config.expertisePreset),
              };
              enterFullscreen();
              if (tournament.gameType === 'rung') {
                startNewRungDeal(nextCfg, true);
              } else {
                startNewDeal(nextCfg, true);
              }
            }}
            onOpenPass={() => {
              setPassFocused(true);
              setMenuTab('themes');
            }}
          />
        ) : menuTab === 'stats' ? (
          <StatsView
            profile={profile}
            history={cardClub.matchHistory}
            statsSummary={cardClub.statsSummary}
            onGoPlay={() => setMenuTab('play')}
          />
        ) : menuTab === 'themes' ? (
          <ThemesAndPassView
            tableTheme={cardClub.tableTheme}
            cardBack={cardClub.cardBack}
            hasClubPass={cardClub.hasClubPass}
            billing={cardClub.billing}
            initialFocusPass={passFocused}
            onSelectTheme={cardClub.setTableTheme}
            onSelectCardBack={cardClub.setCardBack}
            onStartCheckout={cardClub.startStripeCheckout}
            onTogglePreviewTrial={cardClub.togglePreviewTrial}
          />
        ) : (
          <MainMenu
            activeGame={activeGame}
            onSelectGame={setActiveGame}
            config={config}
            profile={profile}
            lobby={mp.lobby}
            devMode={devMode}
            canInstallPWA={isInstallable && !isInstalled}
            onClaimRefill={claimRefillBonus}
            onUpdateConfig={handleUpdateConfig}
            onStartGame={(cfg) => {
              cardClub.setActiveTournamentMatch(null);
              enterFullscreen();
              savePaceSeconds(cfg.paceSeconds ?? DEFAULT_PACE_SECONDS);
              if (activeGame === 'rung') {
                startNewRungDeal(cfg, true);
              } else {
                startNewDeal(cfg, true);
              }
            }}
            onCreatePublicMatch={(displayName, cfg) => {
              cardClub.setActiveClubCode(null);
              mp.createPublicMatch({
                displayName,
                gameType: activeGame,
                rungVariant: cfg.rungVariant ?? 'single_sar',
                maxPlayers: activeGame === 'rung' ? 4 : cfg.playerCount,
                bootAmount: cfg.bootAmount,
                difficulty: cfg.difficulty,
                rules: cfg.rules,
                speed: cfg.speed,
                paceSeconds: clampPaceSeconds(cfg.paceSeconds ?? DEFAULT_PACE_SECONDS),
              });
            }}
            onWatchPublicMatch={(code, displayName) => {
              mp.watchPublicMatch(code, displayName);
            }}
            onCreateRoom={async (displayName, cfg) => {
              cardClub.setActiveClubCode(null);
              await mp.createRoom({
                displayName,
                gameType: activeGame,
                rungVariant: cfg.rungVariant ?? 'single_sar',
                visibility: 'private',
                maxPlayers: activeGame === 'rung' ? 4 : cfg.playerCount,
                bootAmount: cfg.bootAmount,
                difficulty: cfg.difficulty,
                rules: cfg.rules,
                speed: cfg.speed,
                paceSeconds: clampPaceSeconds(cfg.paceSeconds ?? DEFAULT_PACE_SECONDS),
              });
            }}
            onOpenJoinRoom={(code) => {
              mp.clearError();
              setJoinModalCode(code);
              setJoinModalOpen(true);
            }}
            onDisplayNameChange={(name) => {
              if (name.trim()) {
                mp.syncPresence({ name: name.trim() });
              }
            }}
            roomConnecting={mp.status === 'connecting'}
            roomError={mp.error}
            onOpenSetup={() => setSetupOpen(true)}
            onOpenBenchmark={() => setBenchmarkOpen(true)}
            onOpenPWA={handleInstallAction}
          />
        )
      ) : activeGame === 'rung' ? (
        <RungTable
          mode="solo"
          viewerSeatId={0}
          variant={rungState.variant}
          phase={rungState.phase}
          players={soloRungSeats}
          trumpCallerId={rungState.trumpCallerId}
          trumpSuit={rungState.trumpSuit}
          canSelectTrump={
            rungState.phase === 'CALLING_RUNG' &&
            rungState.trumpCallerId === 0 &&
            Boolean(rungState.players[0]?.isHuman)
          }
          currentTrick={rungState.currentTrick}
          ledSuit={rungState.ledSuit}
          trickLeaderId={rungState.trickLeaderId}
          currentTurnId={rungState.currentTurnId}
          trickNumber={rungState.trickNumber}
          teamTricks={rungState.teamTricks}
          doubleSarPile={rungState.doubleSarPile}
          doubleSarLastWinnerTeam={rungState.doubleSarLastWinnerTeam}
          resolvingSummary={rungResolvingSummary}
          sweepTargetOffset={rungSweepOffset}
          isGameOver={rungState.isGameOver}
          winnerTeam={rungState.winnerTeam}
          isKot={rungState.isKot}
          legalCardIds={soloRungLegalIds}
          bootAmount={soloRungBootRef.current}
          paceLabel={
            config.speed === 'instant'
              ? 'Max'
              : `${clampPaceSeconds(config.paceSeconds ?? DEFAULT_PACE_SECONDS)}s`
          }
          soundOn={soundOn}
          turnTimerKey={`solo-rung-${soloRungDealIdRef.current}-${rungState.phase}-${rungState.trickNumber}-${rungState.turnNumber}-${rungState.currentTurnId}-${config.speed}-${config.paceSeconds ?? DEFAULT_PACE_SECONDS}`}
          turnDurationMs={
            isSoloRungHumanTurn
              ? HUMAN_TURN_TIMEOUT_MS
              : rungState.phase === 'CALLING_RUNG'
              ? config.speed === 'instant'
                ? 120
                : config.speed === 'fast'
                ? 900
                : Math.min(currentBotDelayMs, 3500)
              : currentBotDelayMs
          }
          turnActive={!rungState.isGameOver && rungResolvingSummary === null}
          turnPaused={anyOverlayOpen}
          isLocalHumanTurn={isSoloRungHumanTurn}
          onLocalTurnTimeout={handleSoloRungTimeout}
          settlement={soloRungSettlement}
          canAffordNextBoot={
            (devMode && config.seat0Mode === 'bot') ||
            canAffordBoot(nextSoloBoot)
          }
          onSelectTrump={handleSoloSelectRungTrump}
          onPlayCard={commitSoloRungMove}
          onToggleSound={() => setSoundOn((s) => !s)}
          onOpenSettings={() => setSetupOpen(true)}
          onDealAgain={() =>
            startNewRungDeal({ ...config, bootAmount: nextSoloBoot }, true)
          }
          onClaimRefill={claimRefillBonus}
          onExit={handleConfirmExitToMenu}
        />
      ) : (
        <main className="relative flex-1 min-h-0 flex flex-col justify-between px-2 sm:px-4 pt-1.5 pb-0.5">
          {/* Circular Turn Timer tucked cleanly in the Top-Right Corner */}
          {!gameState.isGameOver && (
            <div className="absolute top-2 right-2.5 z-30">
              <TurnTimerBar
                turnKey={turnTimerKey}
                durationMs={turnTimerDurationMs}
                active={turnTimerActive}
                paused={turnTimerPaused}
                isHumanTurn={isHumanTurn}
                actorName={
                  isHumanTurn ? 'Your turn' : currentActor?.name ?? 'Player'
                }
                statusLabel={turnTimerStatusLabel}
                onTimeout={isHumanTurn ? handleHumanTurnTimeout : undefined}
              />
            </div>
          )}

          {/* Hidden-by-Default Compact Top Info Bar toggled via minimal 'i' icon */}
          <div className="absolute top-2 left-2.5 z-30 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSoloInfoBarOpen((open) => !open)}
              aria-expanded={soloInfoBarOpen}
              aria-label={
                soloInfoBarOpen ? 'Hide game info bar' : 'Show game info bar'
              }
              title={soloInfoBarOpen ? 'Hide info bar' : 'Game info & controls'}
              className={`flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                soloInfoBarOpen
                  ? 'bg-amber-500 border-amber-300 text-stone-950 shadow'
                  : 'bg-black/55 hover:bg-stone-800/90 border-stone-600/70 text-stone-200'
              }`}
            >
              {soloInfoBarOpen ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <Info className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen (Hide Status Bar)'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className={`flex items-center justify-center w-8 h-8 rounded-full border backdrop-blur-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isFullscreen
                  ? 'bg-amber-500/20 border-amber-300/50 text-amber-300'
                  : 'bg-black/55 hover:bg-stone-800/90 border-stone-600/70 text-stone-200'
              }`}
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5" />
              ) : (
                <Maximize className="w-3.5 h-3.5" />
              )}
            </button>

            {soloInfoBarOpen && (
              <div className="flex items-center gap-1.5 rounded-xl bg-[#0e1311]/92 border border-amber-200/20 px-2 py-1 shadow-xl backdrop-blur-md overflow-x-auto max-w-[calc(100vw-68px)]">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(true)}
                  title="Exit to Main Menu"
                  aria-label="Exit game to main screen"
                  className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-red-950/80 border border-stone-700/70 hover:border-red-400/50 text-[11px] font-semibold text-stone-200 hover:text-red-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Exit</span>
                </button>

                <div className="flex items-center gap-1.5 px-1 text-[11px] text-stone-300 font-mono-tabular whitespace-nowrap shrink-0">
                  <span>T{gameState.trickNumber}</span>
                  <span aria-hidden="true" className="text-stone-600">
                    ·
                  </span>
                  <span>{gameState.burnedPile.length} burned</span>
                  {soloDealStakedRef.current && (
                    <>
                      <span aria-hidden="true" className="text-stone-600">
                        ·
                      </span>
                      <span className="text-amber-300">
                        Boot {formatCoins(soloDealBootRef.current)}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={cycleSpeed}
                  title="Adjust card throw pace in Settings"
                  className="flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-[11px] font-mono-tabular font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Gauge className="w-3 h-3 text-amber-400" />
                  <span>
                    {config.speed === 'instant'
                      ? 'Max'
                      : `${clampPaceSeconds(config.paceSeconds ?? DEFAULT_PACE_SECONDS)}s`}
                  </span>
                </button>

                {devMode && (
                  <button
                    type="button"
                    onClick={() => setMemoryOpen(true)}
                    title="Live Bot Memory Inspector (Dev)"
                    aria-label="Open Live Bot Memory Inspector"
                    className="flex items-center justify-center w-7 h-7 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-emerald-400 transition-colors shrink-0"
                  >
                    <Brain className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startNewDeal(config, true)}
                  title="Deal new hand"
                  aria-label="Deal new hand"
                  className="flex items-center justify-center w-7 h-7 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-amber-300 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setSoundOn((s) => !s)}
                  title={soundOn ? 'Mute sound' : 'Unmute sound'}
                  aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
                  className="flex items-center justify-center w-7 h-7 rounded-lg bg-stone-900/90 hover:bg-stone-800 border border-stone-700/70 text-stone-300 transition-colors shrink-0"
                >
                  {soundOn ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-stone-500" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Oval Casino Table Stage (vw/vh adaptive 3D perspective strictly on felt surface) */}
          <div className="relative flex-1 min-h-0 w-full max-w-[1380px] mx-auto flex items-center justify-center">
            <div className="relative w-full h-full max-h-[760px]">
              <div
                className="absolute inset-x-1 sm:inset-x-3 top-2 bottom-2 rounded-[48px] sm:rounded-[115px] md:rounded-[165px] p-[10px] sm:p-[14px] md:p-[18px] wood-rail table-surface-skewed pointer-events-none"
                aria-hidden="true"
              >
                <div className="relative w-full h-full rounded-[38px] sm:rounded-[100px] md:rounded-[146px] casino-felt casino-felt-grain border border-amber-300/35">
                  <div className="absolute inset-5 sm:inset-8 md:inset-11 rounded-[28px] sm:rounded-[84px] md:rounded-[126px] border border-amber-200/18" />
                </div>
              </div>

              {/* Crisp Interactive Foreground Layer */}
              <div className="relative w-full h-full">
                {gameState.players.slice(1).map((opp, idx) => {
                  const coord = opponentCoords[idx] ?? { left: 50, top: 14 };
                  const knownCount = devMode
                    ? seat0Snapshot.knownCards[opp.id]?.length ?? 0
                    : 0;
                  return (
                    <TableSeat
                      key={opp.id}
                      player={opp}
                      isCurrentTurn={
                        !gameState.isGameOver &&
                        resolvingSummary === null &&
                        gameState.currentTurnId === opp.id
                      }
                      isTrickLeader={gameState.trickLeaderId === opp.id}
                      isHighestInTrick={highestTrickPlayerId === opp.id}
                      isBhabhi={gameState.bhabhiId === opp.id}
                      knownCardCount={knownCount}
                      compact={gameState.players.length >= 7}
                      positionStyle={{
                        left: `${coord.left}%`,
                        top: `${coord.top}%`,
                      }}
                      onInspectSeat={
                        devMode ? handleOpenSeatInspector : undefined
                      }
                    />
                  );
                })}

                <div className="absolute inset-0 flex items-center justify-center px-16 sm:px-28 pt-8 pb-10">
                  <CenterTrick
                    plays={gameState.currentTrick}
                    ledSuit={gameState.ledSuit}
                    players={gameState.players}
                    resolvingSummary={resolvingSummary}
                    sweepTargetOffset={sweepTargetOffset}
                    statusHint={turnPrompt}
                  />
                </div>

                {/* Compact Seat 0 Status Badge Anchored on Bottom Felt Rim */}
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 max-w-[92%]">
                  <div
                    role={devMode ? 'button' : undefined}
                    tabIndex={devMode ? 0 : undefined}
                    onClick={devMode ? () => handleOpenSeatInspector(0) : undefined}
                    className={`flex items-center gap-1.5 rounded-full border pl-2.5 pr-1 py-1 text-[11px] sm:text-xs transition-all whitespace-nowrap ${
                      devMode ? 'cursor-pointer' : ''
                    } ${
                      gameState.bhabhiId === 0
                        ? 'bg-red-950/92 border-red-400 text-red-100'
                        : seat0.escaped
                        ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-100'
                        : isHumanTurn ||
                          (gameState.currentTurnId === 0 &&
                            !gameState.isGameOver &&
                            resolvingSummary === null)
                        ? 'bg-[#1a130d]/95 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.45)] text-amber-100'
                        : 'bg-[#120e0b]/88 border-stone-600/45 text-stone-200'
                    }`}
                  >
                    <span className="font-semibold leading-none">
                      {seat0.name}
                    </span>
                    {highestTrickPlayerId === 0 && (
                      <span
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-mono-tabular font-extrabold leading-none shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                        title="Highest card in current trick"
                      >
                        H
                      </span>
                    )}
                    {gameState.bhabhiId === 0 ? (
                      <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-red-500/25 border border-red-400/40 text-[9px] font-bold tracking-wide text-red-200 leading-none">
                        BHABHI
                      </span>
                    ) : seat0.escaped ? (
                      <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-emerald-500 text-stone-950 text-[10px] font-mono-tabular font-extrabold leading-none shadow-[0_0_10px_rgba(16,185,129,0.4)]">
                        {formatOrdinal(seat0.escapeOrder)}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono-tabular font-bold text-[11px] leading-none ${
                          seat0.hand.length <= 2
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                        }`}
                      >
                        {seat0.hand.length}
                      </span>
                    )}
                  </div>

                  {devMode && config.seat0Mode === 'bot' && !gameState.isGameOver ? (
                    <button
                      type="button"
                      onClick={() => setBotPaused((p) => !p)}
                      className="flex items-center gap-1.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-stone-700 px-3 py-1 text-xs font-semibold text-amber-200 transition-colors whitespace-nowrap"
                    >
                      {botPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Resume AI
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Pause AI
                        </>
                      )}
                    </button>
                  ) : (
                    isHumanTurn && (
                      <span className="hidden sm:inline-block rounded-xl bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-semibold text-amber-100 whitespace-nowrap">
                        {turnPrompt}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Compact Horizontal Player Hand (Seat 0) — hidden completely once player has escaped */}
          {seat0.hand.length > 0 && (
            <section
              aria-label="Your playing hand"
              className="relative z-20 shrink-0 w-full max-w-[1380px] mx-auto"
            >
              <PlayerHand
                hand={seat0.hand}
                legalCardIds={legalMovesSeat0}
                isMyTurn={isHumanTurn}
                isHuman={seat0.isHuman}
                onPlayCard={(cardId) => commitMove(cardId)}
              />
            </section>
          )}
        </main>
      )}

      {/* Global Incoming Public Match Request Popup (for online idle players who can afford boot) */}
      {showMatchInvites && (
        <MatchInvitePopup
          invites={mp.lobby.invites}
          onAccept={(code) => mp.acceptMatchInvite(code)}
          onDecline={mp.declineMatchInvite}
        />
      )}

      {/* Exit Game Confirmation Dialog */}
      {exitConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setExitConfirmOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm exit to main screen"
            className="relative z-10 w-full max-w-sm rounded-2xl bg-[#111513] border border-amber-200/20 p-5 shadow-2xl space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-stone-100">
                Exit current hand?
              </h2>
              <p className="mt-1.5 text-xs text-stone-400 leading-relaxed">
                Leave the table and return to the main screen? Progress in the
                active deal will not be saved.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-stone-700 text-xs font-semibold text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={handleConfirmExitToMenu}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white transition-colors whitespace-nowrap"
              >
                Exit to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Drawers & Modals (Dev drawers strictly mounted when devMode === true) */}
      <SetupDrawer
        open={setupOpen}
        activeGame={activeGame}
        config={config}
        maxBalance={profile.coins}
        devMode={devMode}
        onClose={() => setSetupOpen(false)}
        onApplyAndDeal={(nextCfg) => {
          savePaceSeconds(nextCfg.paceSeconds ?? DEFAULT_PACE_SECONDS);
          if (activeGame === 'rung') {
            startNewRungDeal(nextCfg, true);
          } else {
            startNewDeal(nextCfg, true);
          }
        }}
        onSpeedChangeImmediate={(speed) =>
          setConfig((prev) => ({ ...prev, speed }))
        }
        onPaceChangeImmediate={(paceSeconds) => {
          const clean = clampPaceSeconds(paceSeconds);
          savePaceSeconds(clean);
          setConfig((prev) => ({
            ...prev,
            speed: 'normal',
            paceSeconds: clean,
          }));
        }}
      />

      {devMode && (
        <>
          <MemoryInspectorDrawer
            open={memoryOpen}
            state={gameState}
            observerId={Math.min(inspectorSeatId, gameState.players.length - 1)}
            snapshot={inspectorSnapshot}
            lastBotNote={lastBotNote}
            onSelectObserver={setInspectorSeatId}
            onClose={() => setMemoryOpen(false)}
          />

          <BenchmarkDrawer
            open={benchmarkOpen}
            config={config}
            onClose={() => setBenchmarkOpen(false)}
            onApplyMixedPreset={(nextConfig) =>
              startNewDeal(nextConfig, screen === 'playing')
            }
          />
        </>
      )}

      <PWAModal open={pwaOpen} onClose={() => setPwaOpen(false)} />

      <JoinRoomModal
        open={joinModalOpen && mp.room === null}
        initialCode={joinModalCode}
        serverError={mp.error}
        connecting={mp.status === 'connecting'}
        onFetchPreview={mp.fetchRoomPreview}
        onJoin={mp.joinRoom}
        onClose={() => {
          mp.clearError();
          setJoinModalOpen(false);
        }}
      />

      {mp.room === null && screen === 'playing' && activeGame === 'getaway' && (
        <GameOverModal
          state={gameState}
          settlement={soloSettlement}
          bootAmount={soloDealBootRef.current}
          canAffordNextBoot={
            (devMode && config.seat0Mode === 'bot') ||
            canAffordBoot(nextSoloBoot)
          }
          onClaimRefill={claimRefillBonus}
          onDealAgain={() =>
            startNewDeal({ ...config, bootAmount: nextSoloBoot }, true)
          }
          onOpenSetup={() => setSetupOpen(true)}
          onExitToMenu={handleConfirmExitToMenu}
        />
      )}
    </div>
  );
}
