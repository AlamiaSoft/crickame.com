import { describe, expect, it } from 'vitest';
import {
  buildShareText,
  buildWordGraph,
  compareResults,
  createInitialState,
  createWordLadderAdapter,
  defaultWordGraph,
  distancesFrom,
  generatePuzzle,
  reduce,
  scoreState,
  shortestPath,
  tierForPar,
  WordLadderAdapter,
  WORDS_3,
  type Difficulty,
  type WordLadderState,
} from '../src/games/word-ladder';

const graph = buildWordGraph(WORDS_3);
const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
const unwrap = <T,>(o: { ok: boolean; value?: T }) => {
  if (!o.ok) throw new Error('expected ok');
  return o.value as T;
};

function fixed(start: string, target: string): WordLadderState {
  const par = (shortestPath(graph, start, target) as string[]).length - 1;
  return createInitialState({
    seed: 't',
    requestedDifficulty: 'easy',
    difficulty: tierForPar(par),
    wordLength: 3,
    start,
    target,
    par,
    solution: [],
  });
}

function play(s: WordLadderState, words: string[]) {
  return words.reduce((st, w) => unwrap(reduce(graph, st, { type: 'step', word: w })), s);
}

describe('word-ladder: graph', () => {
  it('normalises and de-duplicates words', () => {
    const g = buildWordGraph([' Cat', 'cat', 'cot', 'c4t', 'a']);
    expect(g.words(3)).toEqual(['cat', 'cot']);
  });

  it('finds shortest paths and distances', () => {
    const p = shortestPath(graph, 'cat', 'dog') as string[];
    expect(p).not.toBeNull();
    expect(p[0]).toBe('cat');
    expect(p[p.length - 1]).toBe('dog');
    expect(distancesFrom(graph, 'cat').get('dog')).toBe(p.length - 1);
    expect(shortestPath(buildWordGraph(['cat', 'dog']), 'cat', 'dog')).toBeNull();
  });
});

describe('word-ladder: generator', () => {
  it('is deterministic per seed', () => {
    const cfg = { seed: 'abc', difficulty: 'medium' as const, wordLength: 3 as const };
    expect(generatePuzzle(graph, cfg)).toEqual(generatePuzzle(graph, cfg));
  });

  it.each(DIFFS)('produces valid, solvable, correctly classified %s puzzles', (difficulty) => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const p = generatePuzzle(graph, { seed, difficulty, wordLength: 3 });
      expect(p.start).not.toBe(p.target);
      expect(graph.has(p.start) && graph.has(p.target)).toBe(true);
      expect(p.par).toBe(distancesFrom(graph, p.start).get(p.target));
      expect(p.par).toBe(p.solution.length - 1);
      expect(p.difficulty).toBe(tierForPar(p.par));
      const s = play(createInitialState(p), p.solution.slice(1));
      expect(s.status).toBe('finished');
      expect(scoreState(s).stars).toBe(3);
    }
  });

  it('generates 4-letter and 5-letter puzzles with default bundled dictionary', () => {
    const p4 = generatePuzzle(defaultWordGraph, { seed: 'seed-4', difficulty: 'medium', wordLength: 4 });
    expect(p4.wordLength).toBe(4);
    expect(p4.solution.length).toBeGreaterThan(2);

    const p5 = generatePuzzle(defaultWordGraph, { seed: 'seed-5', difficulty: 'medium', wordLength: 5 });
    expect(p5.wordLength).toBe(5);
    expect(p5.solution.length).toBeGreaterThan(2);
  });

  it('rejects a dictionary that is too small', () => {
    const tiny = buildWordGraph(['cat', 'cot']);
    expect(() => generatePuzzle(tiny, { seed: 'x', difficulty: 'easy', wordLength: 3 })).toThrow();
  });
});

describe('word-ladder: rules', () => {
  it('accepts valid steps and finishes on the target', () => {
    const s = play(fixed('cat', 'dog'), ['cot', 'cog', 'dog']);
    expect(s.status).toBe('finished');
    expect(s.path).toEqual(['cat', 'cot', 'cog', 'dog']);
  });

  it.each([
    ['dogs', 'wrong-length'],
    ['xyz', 'not-a-word'],
    ['dog', 'not-one-letter'],
  ])('rejects %s (%s)', (word, code) => {
    const r = reduce(graph, fixed('cat', 'dog'), { type: 'step', word });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(code);
  });

  it('rejects revisiting a word already on the ladder', () => {
    const r = reduce(graph, play(fixed('cat', 'dog'), ['cot']), { type: 'step', word: 'cat' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('already-used');
  });

  it('undoes, resets, counts undos and locks when finished', () => {
    let s = play(fixed('cat', 'dog'), ['cot', 'hot']);
    s = unwrap(reduce(graph, s, { type: 'undo' }));
    expect(s.path).toEqual(['cat', 'cot']);
    s = unwrap(reduce(graph, s, { type: 'reset' }));
    expect(s.path).toEqual(['cat']);
    expect(s.undos).toBe(2);
    expect(reduce(graph, s, { type: 'undo' }).ok).toBe(false);
    const done = play(s, ['cot', 'cog', 'dog']);
    expect(reduce(graph, done, { type: 'undo' }).ok).toBe(false);
  });
});

describe('word-ladder: scoring and sharing', () => {
  it('scores par, over-par and unfinished', () => {
    expect(scoreState(play(fixed('cat', 'dog'), ['cot', 'cog', 'dog']))).toMatchObject({
      score: 1000,
      stars: 3,
      extraSteps: 0,
    });
    const long = play(fixed('cat', 'dog'), ['cot', 'hot', 'dot', 'dog']);
    expect(scoreState(long)).toMatchObject({ score: 875, stars: 2, extraSteps: 1 });
    expect(scoreState(fixed('cat', 'dog'))).toMatchObject({ score: 0, solved: false, stars: 0 });
  });

  it('orders duel results by score, then fewer undos', () => {
    const a = scoreState(play(fixed('cat', 'dog'), ['cot', 'cog', 'dog']));
    const b = scoreState(play(fixed('cat', 'dog'), ['cot', 'hot', 'dot', 'dog']));
    expect(compareResults(a, b)).toBe(1);
    expect(compareResults(b, a)).toBe(-1);
    expect(compareResults(a, a)).toBe(0);
    expect(compareResults(a, { ...a, undos: 2 })).toBe(1);
  });

  it('share card is spoiler-free unless asked', () => {
    const s = play(fixed('cat', 'dog'), ['cot', 'hot', 'dot', 'dog']);
    const text = buildShareText(graph, s, scoreState(s), { label: 'Daily 2026-11-17' });
    expect(text).toContain('🟩');
    expect(text).not.toMatch(/cat|dog|hot/i);
    expect(buildShareText(graph, s, scoreState(s), { label: 'Duel', revealWords: true })).toContain('CAT → DOG');
  });
});

describe('word-ladder: adapter', () => {
  it('validates replayed completions and rejects tampering', () => {
    const adapter = createWordLadderAdapter(graph);
    const config = { seed: 'adapter', difficulty: 'easy' as const, wordLength: 3 as const };
    const p = generatePuzzle(graph, config);
    const cmds = p.solution.slice(1).map((word) => ({ type: 'step' as const, word }));
    expect(adapter.validateCompletion(config, cmds)).toMatchObject({ valid: true, result: { score: 1000 } });
    expect(adapter.validateCompletion(config, cmds.slice(0, -1)).valid).toBe(false);
    expect(adapter.validateCompletion(config, [{ type: 'step', word: 'zzz' }]).valid).toBe(false);
    expect(adapter.manifest.slug).toBe('word-ladder-duel');
    expect(WordLadderAdapter.manifest.id).toBe('word-ladder-duel');
  });
});
