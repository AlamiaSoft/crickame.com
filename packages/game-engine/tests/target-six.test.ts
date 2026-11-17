import { describe, expect, it } from 'vitest';
import {
  applyOperator,
  buildShareText,
  commandsForSolution,
  createInitialState,
  findSolution,
  generatePuzzle,
  reduce,
  scoreState,
  solveMinSteps,
  targetSixAdapter,
  tierForSteps,
  type Difficulty,
  type TargetSixState,
} from '../src/games/target-six';
import { dailySeed } from '../src/prng';

const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
const unwrap = <T,>(o: { ok: boolean; value?: T }) => {
  if (!o.ok) throw new Error('expected ok');
  return o.value as T;
};

function stateFrom(numbers: number[], target: number): TargetSixState {
  return createInitialState({
    seed: 't',
    requestedDifficulty: 'easy',
    difficulty: 'easy',
    numbers,
    target,
    parSteps: findSolution(numbers, target)?.length ?? 0,
    solution: [],
  });
}

describe('target-six: rules', () => {
  it('enforces positive-integer arithmetic', () => {
    expect(applyOperator(6, 3, '+')).toBe(9);
    expect(applyOperator(6, 3, '*')).toBe(18);
    expect(applyOperator(6, 3, '-')).toBe(3);
    expect(applyOperator(3, 6, '-')).toBeNull();
    expect(applyOperator(3, 3, '-')).toBeNull();
    expect(applyOperator(6, 3, '/')).toBe(2);
    expect(applyOperator(7, 3, '/')).toBeNull();
    expect(applyOperator(3, 6, '/')).toBeNull();
    expect(applyOperator(3, 0, '/')).toBeNull();
  });

  it('combines, undoes and resets', () => {
    let s = stateFrom([100, 25, 3, 3, 2, 1], 500);
    s = unwrap(reduce(s, { type: 'combine', a: 1, b: 2, op: '+' })); // 125
    expect(s.tiles.map((t) => t.value).sort((x, y) => x - y)).toEqual([1, 2, 3, 3, 125]);
    s = unwrap(reduce(s, { type: 'undo' }));
    expect(s.tiles).toEqual(stateFrom([100, 25, 3, 3, 2, 1], 500).tiles);
    s = unwrap(reduce(s, { type: 'combine', a: 1, b: 2, op: '+' }));
    s = unwrap(reduce(s, { type: 'reset' }));
    expect(s.steps).toHaveLength(0);
    expect(s.tiles).toHaveLength(6);
  });

  it('rejects invalid commands without changing state', () => {
    const s = stateFrom([100, 25, 3, 3, 2, 1], 500);
    for (const cmd of [
      { type: 'combine', a: 1, b: 1, op: '+' },
      { type: 'combine', a: 1, b: 99, op: '+' },
      { type: 'combine', a: 6, b: 5, op: '-' },
      { type: 'combine', a: 6, b: 1, op: '/' },
      { type: 'undo' },
    ] as const) {
      expect(reduce(s, cmd).ok).toBe(false);
    }
  });

  it('tracks the best value and keeps it after undo', () => {
    let s = stateFrom([100, 25, 3, 3, 2, 1], 128);
    expect(s.bestValue).toBe(100);
    s = unwrap(reduce(s, { type: 'combine', a: 1, b: 2, op: '+' })); // 125, distance 3
    expect(s.bestValue).toBe(125);
    s = unwrap(reduce(s, { type: 'undo' }));
    expect(s.bestDistance).toBe(3);
  });

  it('locks after finishing', () => {
    const s = unwrap(reduce(stateFrom([100, 25, 3, 3, 2, 1], 500), { type: 'submit' }));
    expect(s.status).toBe('finished');
    expect(reduce(s, { type: 'undo' }).ok).toBe(false);
  });
});

describe('target-six: solver', () => {
  it('computes minimum steps', () => {
    const m = solveMinSteps([2, 3]);
    expect(m.get(5)).toBe(1);
    expect(m.get(6)).toBe(1);
    expect(m.get(1)).toBe(1);
    expect(m.has(7)).toBe(false);
  });

  it('finds shortest solutions that actually hit the target', () => {
    const sol = findSolution([100, 25, 3, 3, 2, 1], 625);
    expect(sol).not.toBeNull();
    expect(sol?.[sol.length - 1]?.result).toBe(625);
    expect(findSolution([1, 2], 999)).toBeNull();
  });
});

describe('target-six: generator', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = generatePuzzle({ seed: 'abc', difficulty: 'medium' });
    expect(generatePuzzle({ seed: 'abc', difficulty: 'medium' })).toEqual(a);
    expect(generatePuzzle({ seed: 'xyz', difficulty: 'medium' })).not.toEqual(a);
  });

  it.each(DIFFS)('produces valid, solvable, correctly classified %s puzzles', (difficulty) => {
    for (const seed of ['s1', 's2', 's3', dailySeed('target-six', '2026-11-17')]) {
      const p = generatePuzzle({ seed, difficulty });
      expect(p.numbers).toHaveLength(6);
      expect(p.target).toBeGreaterThanOrEqual(101);
      expect(p.target).toBeLessThanOrEqual(999);
      expect(p.difficulty).toBe(tierForSteps(p.parSteps));
      expect(p.parSteps).toBe(solveMinSteps(p.numbers).get(p.target));
      // Replaying the stored solution through the real rules finishes exactly on target at par.
      let s = createInitialState(p);
      for (const c of unwrap(commandsForSolution(s, p.solution))) s = unwrap(reduce(s, c));
      expect(s.status).toBe('finished');
      expect(s.finishedBy).toBe('exact');
      expect(s.steps).toHaveLength(p.parSteps);
    }
  });

  it('honours the requested tier for the sampled seeds', () => {
    for (const difficulty of DIFFS) {
      expect(generatePuzzle({ seed: 'tier-check', difficulty }).difficulty).toBe(difficulty);
    }
  });
});

describe('target-six: scoring', () => {
  const solved = () => {
    const p = generatePuzzle({ seed: 'score', difficulty: 'easy' });
    let s = createInitialState(p);
    for (const c of unwrap(commandsForSolution(s, p.solution))) s = unwrap(reduce(s, c));
    return { p, s };
  };

  it('gives full marks for an exact par solve', () => {
    const { s } = solved();
    const sc = scoreState(s);
    expect(sc).toMatchObject({ exact: true, score: 1250, stars: 3 });
  });

  it('ignores dead-end experiments when measuring the chain', () => {
    let s = stateFrom([100, 25, 3, 3, 2, 1], 125); // par 1: 100 + 25
    s = unwrap(reduce(s, { type: 'combine', a: 3, b: 4, op: '+' })); // dead end: 3 + 3
    s = unwrap(reduce(s, { type: 'combine', a: 1, b: 2, op: '+' })); // 125
    expect(s.steps).toHaveLength(2);
    expect(scoreState(s)).toMatchObject({ exact: true, chainSteps: 1, score: 1250, stars: 3 });
  });

  it('scores unfinished and submitted-without-hit runs correctly', () => {
    const { p } = solved();
    expect(scoreState(createInitialState(p)).score).toBe(0);
    expect(scoreState(unwrap(reduce(createInitialState(p), { type: 'submit' }))).exact).toBe(false);
  });

  it('scores near misses by distance', () => {
    let s = stateFrom([100, 25, 3, 3, 2, 1], 128);
    s = unwrap(reduce(s, { type: 'combine', a: 1, b: 2, op: '+' })); // 125 -> off by 3
    s = unwrap(reduce(s, { type: 'submit' }));
    expect(scoreState(s)).toMatchObject({ exact: false, distance: 3, score: 560, stars: 1 });
  });

  it('builds a spoiler-free share card', () => {
    const { s } = solved();
    const text = buildShareText(s, scoreState(s), { label: 'Daily 2026-11-17' });
    expect(text).toContain('Target Six');
    expect(text).toContain('⛳');
    expect(text).not.toContain(String(s.target));
  });
});

describe('target-six: adapter', () => {
  it('validates a replayed completion and rejects tampering', () => {
    const config = { seed: 'adapter', difficulty: 'easy' as const };
    const p = generatePuzzle(config);
    const cmds = unwrap(commandsForSolution(createInitialState(p), p.solution));
    const good = targetSixAdapter.validateCompletion(config, cmds);
    expect(good.valid).toBe(true);
    expect(targetSixAdapter.validateCompletion(config, [{ type: 'combine', a: 1, b: 1, op: '+' }]).valid).toBe(false);
    expect(targetSixAdapter.validateCompletion(config, cmds.slice(0, -1)).valid).toBe(false);
    expect(targetSixAdapter.manifest.slug).toBe('target-six');
  });
});
