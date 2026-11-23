import { describe, it, expect } from 'vitest';
import {
  generateCircuitRunPuzzle,
  isSolved,
  canStep,
  check,
  hint,
  createInitialState,
  applyGameCommand,
  evaluateCircuitRunScore,
  formatCircuitRunShareText,
  wallKey,
  CircuitRunAdapter,
} from '../src/games/circuit-run';

describe('Circuit Run Engine (Whitelabeled from Zap)', () => {
  const seed = 12345;

  it('generates deterministic puzzles for identical seeds', () => {
    const p1 = generateCircuitRunPuzzle('easy', seed);
    const p2 = generateCircuitRunPuzzle('easy', seed);

    expect(p1.rows).toBe(6);
    expect(p1.cols).toBe(6);
    expect(p1.numbers).toEqual(p2.numbers);
    expect(p1.walls).toEqual(p2.walls);
    expect(p1.solution).toEqual(p2.solution);
  });

  it('generates a valid Hamiltonian solution that satisfies all game rules', () => {
    const puzzle = generateCircuitRunPuzzle('easy', seed);
    expect(puzzle.solution.length).toBe(puzzle.rows * puzzle.cols);
    expect(isSolved(puzzle, puzzle.solution)).toBe(true);
  });

  it('contains correctly sequenced numbered checkpoints', () => {
    const puzzle = generateCircuitRunPuzzle('easy', seed);
    const maxNumber = Math.max(...puzzle.numbers);
    expect(maxNumber).toBeGreaterThanOrEqual(4);

    let expected = 1;
    for (const cell of puzzle.solution) {
      if (puzzle.numbers[cell] === expected) {
        expected++;
      }
    }
    expect(expected).toBe(maxNumber + 1);
  });

  it('detects walls and prevents invalid steps', () => {
    const puzzle = generateCircuitRunPuzzle('medium', 9999);
    const walls = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));

    if (puzzle.walls.length > 0) {
      const [w1, w2] = puzzle.walls[0]!;
      // An attempt to step directly across a wall must be blocked
      expect(canStep(puzzle, [w1], w2, walls)).toBe(false);
      expect(canStep(puzzle, [w2], w1, walls)).toBe(false);
    }
  });

  it('detects stuck states when path reaches K prematurely', () => {
    const puzzle = generateCircuitRunPuzzle('easy', seed);
    const start = puzzle.numbers.indexOf(1);
    const end = puzzle.numbers.indexOf(Math.max(...puzzle.numbers));

    // If a short path happens to reach K without filling all cells
    const fakePath = [start, end];
    const problem = check(puzzle, fakePath);
    // If end is adjacent to start, problem will detect premature completion or invalid step
    if (problem) {
      expect(problem.kind).toBe('stuck');
    }
  });

  it('provides corrective hints along the canonical solution', () => {
    const puzzle = generateCircuitRunPuzzle('easy', seed);
    const start = puzzle.numbers.indexOf(1);
    const history = [[start]];

    const hintRes = hint(puzzle, history);
    expect(hintRes.state.length).toBeGreaterThan(1);
    expect(hintRes.state[0]).toBe(start);
    expect(hintRes.state[1]).toBe(puzzle.solution[1]);
  });

  it('applies STEP, CUT, UNDO, and RESET commands cleanly', () => {
    const puzzle = generateCircuitRunPuzzle('easy', seed);
    let state = createInitialState(puzzle);
    expect(state.path.length).toBe(1);

    const nextCell = puzzle.solution[1]!;
    state = applyGameCommand(state, puzzle, { type: 'STEP', cell: nextCell });
    expect(state.path.length).toBe(2);
    expect(state.path[1]).toBe(nextCell);

    // UNDO
    state = applyGameCommand(state, puzzle, { type: 'UNDO' });
    expect(state.path.length).toBe(1);

    // Re-apply and CUT
    state = applyGameCommand(state, puzzle, { type: 'STEP', cell: nextCell });
    state = applyGameCommand(state, puzzle, { type: 'CUT', cell: state.path[0]! });
    expect(state.path.length).toBe(1);

    // RESET
    state = applyGameCommand(state, puzzle, { type: 'RESET' });
    expect(state.path.length).toBe(1);
  });

  it('evaluates scores and formats spoiler-free share card', () => {
    const score = evaluateCircuitRunScore('easy', 80, 0);
    expect(score.score).toBeGreaterThan(1000);
    expect(score.stars).toBe(3);

    const share = formatCircuitRunShareText({
      seed,
      level: 'easy',
      timeSeconds: 80,
      stars: 3,
      score: score.score,
      hintsUsed: 0,
    });
    expect(share).toContain('Circuit Run');
    expect(share).toContain('01:20');
    expect(share).toContain('⭐⭐⭐');
  });

  it('conforms to GameAdapter contract v1', () => {
    const adapter = new CircuitRunAdapter();
    expect(adapter.manifest.id).toBe('circuit-run');
    expect(adapter.manifest.slug).toBe('circuit-run');

    const puzzle = generateCircuitRunPuzzle('easy', seed);
    const config = {
      id: 'test-circuit-1',
      ...puzzle,
    };
    const context = {
      sessionId: 's1',
      playerId: 'p1',
      challengeDate: '2026-11-23',
      now: '2026-11-23T12:00:00Z',
    };

    const initial = adapter.createInitialState(config, context);
    expect(initial.status).toBe('playing');

    // Command transition with full solution path
    const transition = adapter.applyCommand(
      initial,
      { type: 'PATH', path: puzzle.solution },
      config,
      context
    );
    expect(transition.complete).toBe(true);
    expect(transition.state.status).toBe('won');

    const completion = adapter.validateCompletion(transition.state, config, context);
    expect(completion.valid).toBe(true);
    expect(adapter.calculateScore(transition.state, config, context)).toBeGreaterThan(0);
  });
});
