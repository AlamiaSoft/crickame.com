import { NumberStepsConfig, NumberStepsScore, NumberStepsState } from './types';
import type { GameContext } from '../contract/gamepad-contract-v1';

export const MAX_SCORE = 1000;

export function evaluateGameScore(
  state: NumberStepsState,
  config: NumberStepsConfig,
): NumberStepsScore {
  const distance = Math.abs(state.bestValue - config.targetNumber);
  const reachedExact = distance === 0;
  const movesUsed = state.moves.length;
  const parMoves = config.parMoves;

  let rawScore = 0;

  if (reachedExact) {
    let score = MAX_SCORE;
    if (movesUsed > parMoves) {
      score -= (movesUsed - parMoves) * 100;
    } else if (movesUsed < parMoves) {
      score += (parMoves - movesUsed) * 50;
    }
    rawScore = Math.max(250, Math.min(MAX_SCORE, score));
  } else {
    // Partial score based on closest distance
    const penalty = distance * 100;
    rawScore = Math.max(0, Math.min(600, 1000 - penalty));
  }

  let stars: 1 | 2 | 3 = 1;
  if (rawScore >= 850) {
    stars = 3;
  } else if (rawScore >= 500) {
    stars = 2;
  }

  return {
    rawScore,
    stars,
    movesUsed,
    parMoves,
    distance,
    reachedExact,
  };
}

/** Return a deterministic, finite, non-negative score derived from validated state. */
export function calculateGameScore(
  state: NumberStepsState,
  config: NumberStepsConfig,
  _context?: GameContext,
): number {
  return evaluateGameScore(state, config).rawScore;
}
