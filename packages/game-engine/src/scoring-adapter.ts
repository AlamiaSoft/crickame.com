/**
 * GamePad Scoring and Result Adapter Contracts (P5-11)
 */

import type { TerminalResult, ParticipantDescriptor } from '@crickiq/shared';

export interface ScoreCalculationContext {
  durationSeconds: number;
  moveCount?: number;
  participants: ParticipantDescriptor[];
}

export interface IScoringAdapter<TState> {
  calculateScores(finalState: TState, context: ScoreCalculationContext): Record<number, number>;
  determineWinner(scores: Record<number, number>): { winnerSeatIndex?: number; isDraw: boolean };
  generateTerminalResult(finalState: TState, context: ScoreCalculationContext): TerminalResult;
}
