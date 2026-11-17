/**
 * Platform Event Model for GAMEPAD.win
 * Standardized typed event bus contracts across general casual games and kids activities.
 */

export type PlatformEventType =
  | 'game.started'
  | 'game.completed'
  | 'game.won'
  | 'learning.activity_started'
  | 'learning.activity_completed'
  | 'learning.objective_progressed'
  | 'duel.created'
  | 'duel.completed';

export interface PlatformEvent<T = Record<string, unknown>> {
  /** Deterministic UUID or idempotency key */
  id: string;
  type: PlatformEventType;
  playerId: string;
  gameId: string;
  timestamp: string; // ISO 8601 UTC
  payload: T;
}

export interface LearningActivityCompletedPayload {
  activityId: 'pictures' | 'letters' | 'numbers';
  ageBand: '3-4' | '5+';
  pairsCount: number;
  mistakesCount: number;
  isWin: boolean;
  totalCompletedRounds: number;
  uniqueActivitiesPlayed: string[];
  totalStarsEarned: number;
  durationSeconds?: number;
}
