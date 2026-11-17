import type { WordLadderScore, WordLadderState } from './types';

export const MAX_SCORE = 1000;

export function scoreState(state: WordLadderState): WordLadderScore {
  const steps = state.path.length - 1;
  const solved = state.status === 'finished';
  const extraSteps = solved ? Math.max(0, steps - state.par) : 0;
  const score = solved ? Math.max(100, MAX_SCORE - 125 * extraSteps) : 0;
  const stars = !solved ? 0 : extraSteps === 0 ? 3 : extraSteps <= 1 ? 2 : 1;
  return { score, maxScore: MAX_SCORE, solved, steps, par: state.par, extraSteps, undos: state.undos, stars };
}

/** Duel ordering: higher score wins; tie → fewer undos; otherwise a draw (0). */
export function compareResults(a: WordLadderScore, b: WordLadderScore): number {
  if (a.score !== b.score) return a.score > b.score ? 1 : -1;
  if (a.undos !== b.undos) return a.undos < b.undos ? 1 : -1;
  return 0;
}
