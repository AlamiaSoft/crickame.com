import { createRng } from '../../prng';
import { distancesFrom, largestComponent, shortestPath, type WordGraph } from './graph';
import type { Difficulty, WordLadderConfig, WordLadderPuzzle } from './types';

const TIER_RANGE: Record<Difficulty, [number, number]> = {
  easy: [2, 4],
  medium: [5, 6],
  hard: [7, Number.POSITIVE_INFINITY],
};
const ATTEMPTS = 60;

export function tierForPar(par: number): Difficulty {
  return par <= 4 ? 'easy' : par <= 6 ? 'medium' : 'hard';
}

const gap = (par: number, [lo, hi]: [number, number]) => (par < lo ? lo - par : par > hi ? par - hi : 0);

/**
 * Picks a start/target pair whose BFS distance falls in the requested tier. If the dictionary has
 * no such pair, the closest pair found is returned and tagged with its real tier (never discarded).
 */
export function generatePuzzle(graph: WordGraph, config: WordLadderConfig): WordLadderPuzzle {
  const { seed, difficulty, wordLength } = config;
  const comp = largestComponent(graph, wordLength);
  if (comp.length < 3) throw new Error('Word Ladder: dictionary too small for this word length');
  const range = TIER_RANGE[difficulty];
  let fallback: { start: string; target: string; par: number } | null = null;

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const rng = createRng(`${seed}|${difficulty}|${wordLength}|${attempt}`);
    const start = rng.pick(comp);
    const dist = distancesFrom(graph, start);
    const matches = comp.filter((w) => {
      const d = dist.get(w) ?? 0;
      return d >= range[0] && d <= range[1];
    });
    if (matches.length) {
      const target = rng.pick(matches);
      return finish(graph, config, start, target, dist.get(target) as number);
    }
    for (const w of comp) {
      const par = dist.get(w) ?? 0;
      if (par >= 2 && (!fallback || gap(par, range) < gap(fallback.par, range))) {
        fallback = { start, target: w, par };
      }
    }
  }
  if (!fallback) throw new Error('Word Ladder: failed to generate a puzzle');
  return finish(graph, config, fallback.start, fallback.target, fallback.par);
}

function finish(
  graph: WordGraph,
  c: WordLadderConfig,
  start: string,
  target: string,
  par: number,
): WordLadderPuzzle {
  const solution = shortestPath(graph, start, target) as string[];
  return {
    seed: c.seed,
    requestedDifficulty: c.difficulty,
    difficulty: tierForPar(par),
    wordLength: c.wordLength,
    start,
    target,
    par,
    solution,
  };
}
