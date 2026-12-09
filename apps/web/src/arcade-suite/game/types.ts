export type GameId =
  | 'orbit'
  | 'horde'
  | 'ricochet'
  | 'stack'
  | 'merge'
  | 'slice'
  | 'flip'
  | 'golf'
  | 'carrom'
  | 'ludo'
  | 'classic_ludo';

export type BladeSkin = 'chef' | 'katana' | 'laser' | 'wheel';

export type GameMode = 'daily' | 'endless' | 'duel';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'LEVEL_UP' | 'GAME_OVER';

export type PlanetKind = 'anchor' | 'spinner' | 'drifter' | 'unstable' | 'booster';

export type SnapGrade = 'PERFECT' | 'GOOD' | 'GRAZE';

export type FlightEventEmoji = '🌕' | '🎯' | '⚡' | '🔥' | '💥';

export interface Planet {
  index: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  kind: PlanetKind;
  coreRadius: number;
  orbitRadius: number;
  captureRadius: number;
  grazeRadius: number;
  angularSpeed: number;
  dir: 1 | -1;
  driftAmp: number;
  driftFreq: number;
  driftPhase: number;
  collapseDuration: number;
  collapseElapsed: number;
  visited: boolean;
  grazed: boolean;
  wasInGrazeZone: boolean;
  colorPrimary: string;
  colorRing: string;
}

export interface Comet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  visualRadius: number;
  mode: 'ORBITING' | 'FLYING';
  planetIndex: number;
  launchPlanetIndex: number;
  flightTime: number;
  targetOrbitSettle: number;
  trail: Array<{ x: number; y: number; alpha: number; boosted: boolean; rgb: string }>;
  boostedFlight: boolean;
  trackingPlanetIndex: number | null;
  closestDist: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rgb?: string;
  glow?: boolean;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  parallax: number;
  alpha: number;
  twinklePhase: number;
}

export type ClassicLudoFormat = '1v1' | '3p' | '4p' | '2v2';

export interface DuelChallenge {
  id: string;
  game: GameId;
  seed: number;
  challenger: string;
  targetScore: number;
  targetMetric: number;
  isBot?: boolean;
  variant?: ClassicLudoFormat;
}

export interface DuelRecord {
  id: string;
  game: GameId;
  opponent: string;
  myScore: number;
  opponentScore: number;
  outcome: 'won' | 'lost' | 'tied';
  seed: number;
  timestamp: number;
}

export interface RunStats {
  game: GameId;
  mode: GameMode;
  seed: number;
  dailyNumber: number;
  dailyDate: string;
  score: number;
  // Orbit Snap metrics
  planetsReached: number;
  perfectSnaps: number;
  grazes: number;
  maxStreak: number;
  flightLog: FlightEventEmoji[];
  failureReason: 'drift' | 'collapse' | 'overrun' | 'timeup' | 'complete';
  // Tiny Horde metrics
  waveReached?: number;
  kills?: number;
  levelReached?: number;
  survivedSeconds?: number;
  upgradesPicked?: string[];
  // Ricochet Shot metrics
  ricochetStages?: number;
  ricochetTargets?: number;
  ricochetBanks?: number;
  ricochetLog?: string[];
  // Stack & Crush metrics
  stackFloors?: number;
  stackPerfects?: number;
  stackCrushes?: number;
  stackLog?: string[];
  // Snack Drop (Physics Merge) metrics
  mergeTierMax?: number;
  mergeCount?: number;
  mergeChains?: number;
  mergeLog?: string[];
  // Slice & Balance metrics
  sliceRounds?: number;
  slicePerfects?: number;
  sliceBestErrorPct?: number;
  sliceAvgErrorPct?: number;
  sliceLog?: string[];
  // Flip & Stick metrics
  flipLevel?: number;
  flipDistance?: number;
  flipFlips?: number;
  flipLog?: string[];
  // Pocket Golf metrics
  golfHoles?: number;
  golfAces?: number;
  golfBankShots?: number;
  golfLog?: string[];
  // Carrom Strike metrics
  carromRacks?: number;
  carromPockets?: number;
  carromQueenCovered?: number;
  carromLog?: string[];
  // Turbo Ludo metrics
  ludoMatchesWon?: number;
  ludoCaptures?: number;
  ludoTurns?: number;
  ludoLog?: string[];
  // Classic Ludo metrics
  classicLudoFormat?: ClassicLudoFormat;
  classicLudoWon?: boolean;
  classicLudoTokensHome?: number;
  classicLudoCaptures?: number;
  classicLudoTurns?: number;
  classicLudoLog?: string[];
  // Shared viral flavor line
  summaryNote?: string;
  // Monetization & Economy (populated exclusively by central score-reporter coordinator)
  canRevive?: boolean;
  coinsEarned?: number;
  coinCapReached?: boolean;
  dailyRewardCap?: number;
  rewardedRunsToday?: number;
  // Meta
  isNewBest: boolean;
  duelChallenge?: DuelChallenge | null;
}

export interface HordeUpgradeOption {
  id: string;
  title: string;
  description: string;
  accent: string;
  level: number;
}

export interface SavedProgress {
  playerName: string;
  endlessBestScore: number;
  endlessBestPlanets: number;
  endlessBestStreak: number;
  dailyBestScores: Record<string, number>;
  dailyCompletedDates: string[];
  dailyCurrentStreak: number;
  lastDailyDatePlayed: string | null;
  hordeBestScore: number;
  hordeBestWave: number;
  hordeBestLevel: number;
  hordeDailyBestScores: Record<string, number>;
  ricochetBestScore: number;
  ricochetBestStages: number;
  ricochetDailyBestScores: Record<string, number>;
  stackBestScore: number;
  stackBestFloors: number;
  stackBestPerfects: number;
  stackDailyBestScores: Record<string, number>;
  mergeBestScore: number;
  mergeBestTier: number;
  mergeDailyBestScores: Record<string, number>;
  sliceBestScore: number;
  sliceBestRounds: number;
  sliceBestPerfects: number;
  sliceDailyBestScores: Record<string, number>;
  sliceBladeSkin: BladeSkin;
  sliceUnlockedBlades: BladeSkin[];
  flipBestScore: number;
  flipBestLevel: number;
  flipDailyBestScores: Record<string, number>;
  golfBestScore: number;
  golfBestHoles: number;
  golfBestAces: number;
  golfDailyBestScores: Record<string, number>;
  carromBestScore: number;
  carromBestRacks: number;
  carromDailyBestScores: Record<string, number>;
  ludoBestScore: number;
  ludoMatchesWon: number;
  ludoDailyBestScores: Record<string, number>;
  classicLudoBestScore: number;
  classicLudoMatchesWon: number;
  classicLudoDailyBestScores: Record<string, number>;
  arcadeCoins: number;
  adFreePass: boolean;
  runsSinceInterstitial: number;
  unlockedCosmetics: Record<GameId, string[]>;
  equippedCosmetics: Record<GameId, string>;
  duelHistory: DuelRecord[];
  muted: boolean;
}
