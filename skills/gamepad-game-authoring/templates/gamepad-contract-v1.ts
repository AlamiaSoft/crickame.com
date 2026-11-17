/**
 * GAMEPAD GameAdapter Contract v1
 *
 * Portable mirror of packages/game-engine/src/contracts.ts.
 * Keep synchronized deliberately; Antigravity replaces this local type module
 * with imports from @crickiq/game-engine after verifying the current contract.
 *
 * This file intentionally contains types only. It is not a runtime implementation.
 */
export type GameStatus = 'draft' | 'active' | 'disabled';
export type GameMode = 'daily' | 'endless' | 'multiplayer';
export type GameAudience = 'general' | 'kids' | 'family';

export interface GameManifest {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  contractVersion: number;
  status: GameStatus;
  mode: GameMode;
  audience?: GameAudience;
  ageBand?: 'all' | '3-4' | '5+' | '8+';
  category?: string;
  difficulty: string[];
  estimatedMinutes: number;
}

export interface GameContext {
  sessionId: string;
  playerId: string;
  challengeDate: string;
  now: string;
  startedAt?: string;
}

export interface GameValidationResult {
  valid: boolean;
  errors: string[];
}

export interface GameTransition<TState> {
  accepted: boolean;
  state: TState;
  complete: boolean;
  reason?: string;
}

export interface GameAdapter<TConfig = unknown, TState = unknown, TCommand = unknown> {
  readonly manifest: GameManifest;
  createInitialState(config: TConfig, context: GameContext): TState;
  applyCommand(state: TState, command: TCommand, config: TConfig, context: GameContext): GameTransition<TState>;
  /** Validate a persisted in-progress state; omit only when the game has no client-persisted state. */
  validateProgress?(state: TState, config: TConfig, context: GameContext): GameValidationResult;
  validateCompletion(state: TState, config: TConfig, context: GameContext): GameValidationResult;
  calculateScore(state: TState, config: TConfig, context: GameContext): number;
}
