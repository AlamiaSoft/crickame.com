/**
 * GamePad Category Engine Extension Contracts (P3-07)
 * Defines domain models and specialized primitives for Cards, Puzzles, and Kids categories.
 */

// ==========================================
// 1. CARDS CATEGORY EXTENSIONS
// ==========================================

export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type CardRank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface PlayingCard {
  id: string; // e.g., 'S-A', 'H-10'
  suit: CardSuit;
  rank: CardRank;
  value: number; // Comparative trick value
}

export interface PlayedCard {
  seatIndex: number;
  card: PlayingCard;
  playedAt: number;
}

export interface CardTrick {
  trickNumber: number;
  leadSuit?: CardSuit;
  cards: PlayedCard[];
  winnerSeatIndex?: number;
  isCompleted: boolean;
}

export interface CardTeam {
  id: string; // e.g., 'team-1', 'team-2'
  name: string; // e.g., 'Team North-South', 'Team East-West'
  seatIndices: number[]; // e.g. [0, 2] vs [1, 3]
  tricksWon: number;
  score: number;
}

export interface MaskedCardGameState {
  mySeatIndex: number;
  myHand: PlayingCard[];
  opponents: Array<{
    seatIndex: number;
    cardCount: number;
  }>;
  currentTrick: CardTrick;
  trickHistory: CardTrick[];
  trumpSuit?: CardSuit;
  leadSeatIndex: number;
  activeSeatIndex: number;
  bhaabiSeatIndex?: number;
  isThokaDeclared?: boolean;
  teams?: CardTeam[];
}

export interface CardCategoryConfig {
  deckType?: 'standard_52' | 'cut_deck' | 'double_52';
  excludedRanks?: CardRank[];
  cardsPerPlayer?: number;
  turnDirection?: 'clockwise' | 'counter_clockwise';
  trumpSelection?: 'fixed' | 'caller' | 'seventh_card' | 'none';
  enableTeams?: boolean;
  allowThoka?: boolean;
}

export interface CardGameEngineState {
  deck: PlayingCard[];
  hands: Record<number, PlayingCard[]>; // seatIndex -> cards
  currentTrick: CardTrick;
  trickHistory: CardTrick[];
  trumpSuit?: CardSuit;
  leadSeatIndex: number;
  activeSeatIndex: number;
  bhaabiSeatIndex?: number; // Penalty recipient (loser)
  isThokaDeclared?: boolean; // Penalty rule declaration
  teams?: CardTeam[];
  config?: CardCategoryConfig;
}

export type CardCommand =
  | { type: 'PLAY_CARD'; cardId: string }
  | { type: 'DECLARE_TRUMP'; suit: CardSuit }
  | { type: 'PASS_TURN' };

export type CardEvent =
  | { type: 'CARD_PLAYED'; seatIndex: number; card: PlayingCard }
  | { type: 'TRICK_COMPLETED'; winnerSeatIndex: number; trick: CardTrick }
  | { type: 'TRUMP_DECLARED'; seatIndex: number; suit: CardSuit }
  | { type: 'PENALTY_AWARDED'; seatIndex: number; reason: string }
  | { type: 'PLAYER_CLEARED'; seatIndex: number };

// ==========================================
// 2. PUZZLE CATEGORY EXTENSIONS (P9-06, P9-07)
// ==========================================

export type PuzzleType = 'daily_flip' | 'word_ladder' | 'target_six' | 'merge_rush' | 'number_steps';
export type PuzzleDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface PuzzleGrid<T = unknown> {
  rows: number;
  cols: number;
  cells: T[][];
}

export interface PuzzleHint {
  id: string;
  order: number;
  text: string;
  cost?: number;
  revealData?: unknown;
}

export interface PuzzleCategoryConfig {
  maxMoves?: number;
  timeLimitSeconds?: number;
  hintsAllowed?: number;
  difficulty?: PuzzleDifficulty;
  enableUndo?: boolean;
}

export interface PuzzleEngineState {
  puzzleId: string;
  puzzleType: PuzzleType;
  seed: string;
  moveCount: number;
  maxMoves?: number;
  isSolved: boolean;
  isFailed: boolean;
  score: number;
  boardState: unknown; // Game-specific grid or tile state
  history: unknown[];
  hintsRevealed?: PuzzleHint[];
  config?: PuzzleCategoryConfig;
}

export type PuzzleCommand =
  | { type: 'MAKE_MOVE'; move: unknown }
  | { type: 'UNDO_MOVE' }
  | { type: 'REQUEST_HINT' }
  | { type: 'RESET_PUZZLE' };

export type PuzzleEvent =
  | { type: 'MOVE_EXECUTED'; move: unknown; moveCount: number }
  | { type: 'HINT_REVEALED'; hint: string; order: number }
  | { type: 'PUZZLE_SOLVED'; score: number; moveCount: number; durationSeconds: number }
  | { type: 'PUZZLE_FAILED'; reason: string };

// ==========================================
// 3. KIDS CATEGORY EXTENSIONS (P9-08, P9-09)
// ==========================================

export type KidsAgeBand = '4-6' | '7-9' | '10-12';
export type KidsGameType = 'math_drag' | 'color_match' | 'memory_cards' | 'pattern_repeat';
export type KidsObjective = 'numeracy' | 'literacy' | 'spatial' | 'memory' | 'logic';

export interface KidsActivity {
  id: string;
  title: string;
  objective: KidsObjective;
  minAge: number;
  instructions: string;
}

export interface KidsGuardianPolicy {
  timeLimitMinutes?: number;
  soundEnabled?: boolean;
  requireParentGate?: boolean;
  preventExternalLinks?: boolean;
}

export interface KidsCategoryConfig {
  ageBand: KidsAgeBand;
  guardianPolicy?: KidsGuardianPolicy;
  allowRetries?: boolean;
  positiveAudioFeedback?: boolean;
}

export interface KidsEngineState {
  ageBand: KidsAgeBand;
  gameType: KidsGameType;
  currentLevel: number;
  maxLevels: number;
  starsAwarded: number;
  attemptsUsed: number;
  audioPromptUrl?: string;
  isLevelCompleted: boolean;
  items: unknown[];
  guardianPolicy?: KidsGuardianPolicy;
  masteryScore?: number;
}

export type KidsCommand =
  | { type: 'SELECT_ITEM'; itemId: string }
  | { type: 'DRAG_ITEM'; sourceId: string; targetId: string }
  | { type: 'REPLAY_AUDIO' }
  | { type: 'NEXT_LEVEL' };

export type KidsEvent =
  | { type: 'ITEM_SELECTED'; itemId: string; isCorrect: boolean }
  | { type: 'LEVEL_COMPLETED'; level: number; stars: number }
  | { type: 'AUDIO_PLAYED'; promptUrl: string }
  | { type: 'SESSION_CELEBRATION'; totalStars: number };

// ==========================================
// 4. TRIVIA CATEGORY EXTENSIONS (P9-10)
// ==========================================

export interface TriviaQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  timeLimitSeconds: number;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  mediaUrl?: string;
}

export interface TriviaPlayerAnswer {
  seatIndex: number;
  selectedIndex: number;
  answeredAtTimestamp: number;
  responseTimeMs: number;
  isCorrect: boolean;
  pointsAwarded: number;
}

export interface TriviaRound {
  roundNumber: number;
  question: TriviaQuestion;
  answers: Record<number, TriviaPlayerAnswer>;
  isRevealed: boolean;
  startedAt: number;
  endsAt: number;
}

export interface TriviaCategoryConfig {
  questionsPerMatch: number;
  defaultTimeLimitSeconds: number;
  enableStreakBonus?: boolean;
  fastFingerBonus?: boolean;
}

export interface TriviaEngineState {
  matchId: string;
  questions: TriviaQuestion[];
  currentRoundIndex: number;
  currentRound?: TriviaRound;
  scores: Record<number, number>;
  streaks: Record<number, number>;
  isCompleted: boolean;
  config: TriviaCategoryConfig;
}

export type TriviaCommand =
  | { type: 'SUBMIT_ANSWER'; optionIndex: number; clientTimestamp?: number }
  | { type: 'NEXT_QUESTION' };

export type TriviaEvent =
  | { type: 'ROUND_STARTED'; roundNumber: number; questionPrompt: string; options: string[]; timeLimitSeconds: number }
  | { type: 'ANSWER_RECEIVED'; seatIndex: number }
  | { type: 'ROUND_REVEALED'; correctIndex: number; results: Record<number, TriviaPlayerAnswer> }
  | { type: 'MATCH_FINISHED'; finalScores: Record<number, number>; winnerSeatIndex?: number };

// ==========================================
// 5. CATEGORY ENGINE LIFECYCLE & FRAMEWORK CONTRACTS (P9-01)
// ==========================================

import type { GameCategory, GameManifest } from './manifest';

export type CategoryEngineId = 'cards' | 'puzzles' | 'kids' | 'trivia' | (string & {});

export interface CategoryInitContext {
  environment?: 'browser' | 'worker' | 'node';
  debug?: boolean;
  capabilities?: string[];
  config?: Record<string, unknown>;
}

export interface CategoryValidationResult {
  valid: boolean;
  errors: string[];
  warnings?: string[];
}

export interface CategoryCommandValidationResult {
  valid: boolean;
  error?: string;
  code?: string;
}

export interface CategoryReduceResult<TState = unknown, TEvent = unknown> {
  nextState: TState;
  events: TEvent[];
}

export interface ICategoryEngine<TState = unknown, TCommand = unknown, TEvent = unknown> {
  readonly id: CategoryEngineId;
  readonly category: GameCategory;
  readonly displayName: string;
  readonly version: string;
  readonly supportedGdkVersion: string;
  readonly capabilities: readonly string[];

  initialize(context?: CategoryInitContext): Promise<void> | void;
  validateGameManifest(manifest: GameManifest): CategoryValidationResult;
  createInitialState(config?: unknown): TState;
  validateCommand(state: TState, command: TCommand, actorSeatIndex?: number): CategoryCommandValidationResult;
  reduce(state: TState, command: TCommand, actorSeatIndex?: number): CategoryReduceResult<TState, TEvent>;
  dispose(): Promise<void> | void;
}
