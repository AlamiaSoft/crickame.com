import { chainLength } from './rules';
import type { TargetSixScore, TargetSixState } from './types';

export const MAX_SCORE = 1250;

export function scoreState(state: TargetSixState): TargetSixScore {
  const distance = state.bestDistance;
  const exact = distance === 0 && state.status === 'finished';
  const base = { maxScore: MAX_SCORE, distance, parSteps: state.parSteps };
  if (exact) {
    const final = state.steps[state.steps.length - 1];
    const chainSteps = final ? chainLength(state.steps, final.resultId) : 0;
    const over = Math.max(0, chainSteps - state.parSteps);
    const score = 1000 + Math.max(0, 250 - 50 * over);
    return { ...base, score, exact: true, chainSteps, stars: over === 0 ? 3 : 2 };
  }
  const score = state.status === 'finished' ? Math.max(0, 800 - 80 * distance) : 0;
  return { ...base, score, exact: false, chainSteps: 0, stars: state.status === 'finished' && distance <= 10 ? 1 : 0 };
}
