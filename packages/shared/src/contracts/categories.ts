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
// 2. PUZZLE CATEGORY EXTENSIONS
// ==========================================

export type PuzzleType = 'daily_flip' | 'word_ladder' | 'target_six' | 'merge_rush' | 'number_steps';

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
// 3. KIDS CATEGORY EXTENSIONS
// ==========================================

export type KidsAgeBand = '4-6' | '7-9' | '10-12';
export type KidsGameType = 'math_drag' | 'color_match' | 'memory_cards' | 'pattern_repeat';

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
// 4. CATEGORY ENGINE LIFECYCLE & FRAMEWORK CONTRACTS (P9-01)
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
