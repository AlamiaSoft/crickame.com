export type Suit = 'S' | 'H' | 'D' | 'C';

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type BotTier = 'casual' | 'tactical' | 'grandmaster';

export type GameDifficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_EXPERTISE: Record<GameDifficulty, number> = {
  easy: 25,
  medium: 50,
  hard: 90,
};

export type SeatMode = 'human' | 'bot';

export type ThullaLeadRule = 'victim' | 'highest';

export type LastCardEscapeRule = 'immediate' | 'mustLead';

export type AnimationSpeed = 'normal' | 'fast' | 'instant';

export const DEFAULT_PACE_SECONDS = 3;
export const MIN_PACE_SECONDS = 1;
export const MAX_PACE_SECONDS = 20;

export function clampPaceSeconds(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_PACE_SECONDS;
  return Math.max(MIN_PACE_SECONDS, Math.min(MAX_PACE_SECONDS, Math.round(n)));
}

export type ExpertisePreset = 'casual' | 'tactical' | 'grandmaster' | 'mixed';

export interface HouseRules {
  thullaLeadRule: ThullaLeadRule;
  lastCardEscapeRule: LastCardEscapeRule;
}

export type GameType = 'getaway' | 'rung';

export type RungVariant = 'single_sar' | 'double_sar';

export type RungTeam = 'A' | 'B';

export interface GameConfig {
  playerCount: number;
  seat0Mode: SeatMode;
  difficulty: GameDifficulty;
  useDifficultyMode: boolean;
  expertisePreset: ExpertisePreset;
  seatTiers: BotTier[];
  rules: HouseRules;
  speed: AnimationSpeed;
  paceSeconds?: number;
  bootAmount: number;
  rungVariant?: RungVariant;
}

export interface TrickPlay {
  playerId: number;
  card: Card;
  isThulla: boolean;
}

export interface PlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  tier: BotTier;
  expertisePct: number | null;
  hand: Card[];
  escaped: boolean;
  escapeOrder: number | null;
  escapeTurn: number | null;
  thullasDelivered: number;
  thullasPickedUp: number;
}

export interface LastTrickSummary {
  trickNumber: number;
  type: 'clean' | 'thulla';
  plays: TrickPlay[];
  ledSuit: Suit;
  winnerOrVictimId: number;
  thullaById?: number;
  nextLeaderId: number;
  mustLeadDrawnCard?: Card;
  newlyEscapedIds: number[];
}

export interface GameState {
  players: PlayerState[];
  burnedPile: Card[];
  currentTrick: TrickPlay[];
  ledSuit: Suit | null;
  trickLeaderId: number;
  currentTurnId: number;
  trickNumber: number;
  turnNumber: number;
  rules: HouseRules;
  escapeCount: number;
  isGameOver: boolean;
  bhabhiId: number | null;
  lastTrick: LastTrickSummary | null;
  totalThullas: number;
  activeParticipantsAtTrickStart: number[];
}

export interface SuitDangerInfo {
  suit: Suit;
  unseenCount: number;
  knownVoidsBehind: number;
  voidRisk: number; // 0..1
  highThullaRisk: boolean;
}

export interface BotMemorySnapshot {
  observerId: number;
  unseenPool: Card[];
  unseenBySuit: Record<Suit, number>;
  knownCards: Record<number, Card[]>;
  voidMatrix: Record<number, Record<Suit, boolean>>;
  suitDanger: Record<Suit, SuitDangerInfo>;
  activePlayerCount: number;
  totalRemainingCards: number;
  isHeadsUp: boolean;
  endgameSolverActive: boolean;
}

export interface BotDecision {
  card: Card;
  reason: string;
  usedEndgameSolver: boolean;
  endgameScore?: number;
}

export interface SeatBenchmarkStats {
  seatId: number;
  name: string;
  tier: BotTier;
  gamesPlayed: number;
  bhabhiLosses: number;
  bhabhiLossPct: number;
  firstEscapes: number;
  firstEscapePct: number;
  avgTurnsToEscape: number;
  totalThullasDelivered: number;
}

export interface TierBenchmarkSummary {
  tier: BotTier;
  seatCount: number;
  avgBhabhiLossPct: number;
  avgFirstEscapePct: number;
  avgTurnsToEscape: number;
}

export interface BenchmarkReport {
  totalGames: number;
  playerCount: number;
  rules: HouseRules;
  durationMs: number;
  seats: SeatBenchmarkStats[];
  byTier: TierBenchmarkSummary[];
}
