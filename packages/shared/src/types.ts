import { PUZZLE_CATEGORIES } from './constants';

export type PuzzleCategory = (typeof PUZZLE_CATEGORIES)[number];
export type Difficulty = 'easy' | 'medium' | 'hard';
export type PuzzleStatus = 'draft' | 'scheduled' | 'published';
export type ResultStatus = 'WON' | 'LOST';

export interface ProgressiveHint {
  order: number;
  text: string;
}

/** Full internal puzzle definition (Contains server-side secrets) */
export interface PuzzleRecord {
  id: string;
  schema_version: number;
  category: PuzzleCategory;
  difficulty: Difficulty;
  scheduled_date: string; // YYYY-MM-DD (UTC)
  question: string;
  correct_answer: string;
  accepted_variants: string[];
  progressive_hints: ProgressiveHint[];
  explanation: string;
  source_notes: string;
  status: PuzzleStatus;
  created_at: string;
  updated_at: string;
}

/** Sanitized Public Puzzle Payload (NO answers or future hints!) */
export interface PublicPuzzleDTO {
  id: string;
  category: PuzzleCategory;
  categoryLabel: string;
  difficulty: Difficulty;
  scheduledDate: string;
  question: string;
  revealedHints: ProgressiveHint[];
  totalHints: number;
  attemptsCount: number;
  maxAttempts: number;
  isCompleted: boolean;
}

/** Guess attempt submission */
export interface AttemptRequestDTO {
  guess: string;
  timeTakenSeconds?: number;
}

/** Terminal result details returned ONLY after solve or 6 failed attempts */
export interface TerminalResultDTO {
  status: ResultStatus;
  correctAnswer: string;
  explanation: string;
  sourceNotes?: string;
  score: number;
  attemptsCount: number;
  timeTakenSeconds: number;
  shareGrid: string;
  streak: {
    current: number;
    max: number;
  };
}

/** Response for guess submission */
export interface AttemptResponseDTO {
  isCorrect: boolean;
  attemptsUsed: number;
  attemptsLeft: number;
  unlockedHint?: ProgressiveHint;
  terminalResult?: TerminalResultDTO;
}

/** Player streaks & stats */
export interface PlayerStatsDTO {
  playerId: string;
  currentStreak: number;
  maxStreak: number;
  totalPlayed: number;
  totalWins: number;
  winRate: number; // percentage 0-100
  guessDistribution: Record<number, number>; // { 1: count, 2: count, ... }
  lastPlayedDate: string | null;
}

/** Global Leaderboard entry */
export interface LeaderboardEntryDTO {
  rank: number;
  playerId: string;
  nickname: string;
  score: number;
  attemptsCount: number;
  timeTakenSeconds: number;
}

/** Friend Challenge Payload */
export interface ChallengeDTO {
  code: string;
  puzzleId: string;
  puzzleDate: string;
  category: PuzzleCategory;
  creatorScore: number;
  creatorAttempts: number;
}

/** Player Credits Wallet & Entitlement DTOs */
export interface WalletDTO {
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  updatedAt: string;
}

export interface CreditLedgerEntryDTO {
  id: string;
  playerId: string;
  delta: number;
  reason: string;
  transactionType: 'credit' | 'debit';
  referenceId?: string | null;
  balanceAfter: number;
  createdAt: string;
}

export interface PlayAuthorizationRequestDTO {
  gameId: string;
  mode: 'daily' | 'practice';
  idempotencyKey?: string;
}

export interface PlayAuthorizationResponseDTO {
  authorized: boolean;
  gameId: string;
  mode: 'daily' | 'practice';
  creditsDeducted: number;
  balanceRemaining: number;
  freePracticeRemainingToday: number;
  sessionId?: string;
  reason: 'FREE_PLAY' | 'CREDITS_DEBITED' | 'INSUFFICIENT_CREDITS' | 'DAILY_ALREADY_PLAYED' | 'INVALID_REQUEST';
  cost?: number;
}

/** Platform Brand Identity & Live Skin DTOs */
export type BrandSkinSlot = 'default' | 'dark' | 'light';

export interface BrandSkinRecordDTO {
  id: string;
  name: string;
  slot: BrandSkinSlot;
  config: Record<string, unknown>;
  isActive: boolean;
  appliedBy: string;
  updatedAt: string;
}

export interface PlatformBrandSkinsDTO {
  version: string;
  activeDefault: BrandSkinRecordDTO | null;
  activeDark: BrandSkinRecordDTO | null;
  activeLight: BrandSkinRecordDTO | null;
  history: BrandSkinRecordDTO[];
}

export interface ApplyBrandSkinRequestDTO {
  id?: string;
  name: string;
  slot: BrandSkinSlot;
  config: Record<string, unknown>;
  appliedBy?: string;
}

/** Platform Live Ads & Monetization Configuration DTOs */
export type AdProviderType = 'none' | 'adsterra' | 'adsense' | 'monetag' | 'custom';
export type PopunderMode = 'off' | 'hubs' | 'all';

export interface AdsterraBannerUnitDTO {
  key: string;
  src: string;
  width: number;
  height: number;
}

export interface AdsterraSettingsDTO {
  siteId: string;
  banner728x90?: AdsterraBannerUnitDTO | null;
  banner320x50?: AdsterraBannerUnitDTO | null;
  banner300x250?: AdsterraBannerUnitDTO | null;
  popunderSrc?: string;
}

export interface AdSenseSettingsDTO {
  clientId: string;
  slots: {
    'hub-bottom'?: string;
    'arena-footer'?: string;
    'arena-sidebar'?: string;
  };
}

export interface AdSurfaceSettingsDTO {
  playHubs: boolean;
  playArenas: boolean;
  arcadeSubdomain: boolean;
}

export interface PlatformAdConfigDTO {
  version: string;
  enabled: boolean;
  provider: AdProviderType;
  surfaces: AdSurfaceSettingsDTO;
  popunderMode: PopunderMode;
  disabledGames: string[];
  adsterra: AdsterraSettingsDTO;
  adsense: AdSenseSettingsDTO;
  customScriptUrl?: string;
  adsTxt: string;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface UpdatePlatformAdConfigRequestDTO {
  enabled?: boolean;
  provider?: AdProviderType;
  surfaces?: Partial<AdSurfaceSettingsDTO>;
  popunderMode?: PopunderMode;
  disabledGames?: string[];
  adsterra?: Partial<AdsterraSettingsDTO>;
  adsense?: Partial<AdSenseSettingsDTO>;
  customScriptUrl?: string;
  adsTxt?: string;
  notes?: string;
  updatedBy?: string;
}



