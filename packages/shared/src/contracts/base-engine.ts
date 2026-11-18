/**
 * GamePad Base Engine Lifecycle and Adapter Contracts (P3-06)
 * Pure state-machine abstractions with zero platform or network dependencies.
 */

import type { GameRuntimeConfig } from './manifest';

export type GameLifecycleState =
  | 'uninitialized'
  | 'ready'
  | 'running'
  | 'paused'
  | 'finished'
  | 'disposed';

export interface ValidationResult<TError = string> {
  isValid: boolean;
  errorCode?: TError;
  errorMessage?: string;
}

export interface CommandResult<TState, TEvent> {
  newState: TState;
  emittedEvents: TEvent[];
  terminalResult?: TerminalResult;
}

export interface TerminalResult {
  winnerSeatIndex?: number;
  isDraw?: boolean;
  scores: Record<number, number>;
  summary?: Record<string, unknown>;
}

export interface ParticipantDescriptor {
  id: string;
  playerId: string;
  displayName: string;
  seatIndex: number;
  isBot: boolean;
}

/**
 * Pure deterministic state reducer contract.
 * Given current state and an authenticated command, yields new state and events.
 */
export interface IGameReducer<TState, TCommand, TEvent> {
  getInitialState(config: GameRuntimeConfig, participants: ParticipantDescriptor[]): TState;
  validateCommand(state: TState, command: TCommand, actorSeatIndex: number): ValidationResult;
  reduce(state: TState, command: TCommand, actorSeatIndex: number): CommandResult<TState, TEvent>;
}

/**
 * Lifecycle controller for a game session instance.
 */
export interface IGameLifecycle {
  getState(): GameLifecycleState;
  init(config: GameRuntimeConfig, participants: ParticipantDescriptor[]): Promise<void> | void;
  start(): void;
  pause(): void;
  resume(): void;
  finish(summary?: unknown): void;
  dispose(): void;
}

/**
 * Render adapter contract decoupling view presentation from game simulation.
 */
export interface IRenderAdapter<TState, TContainer = unknown> {
  mount(container: TContainer, initialState: TState): void;
  render(state: TState, events?: unknown[]): void;
  unmount(): void;
}
