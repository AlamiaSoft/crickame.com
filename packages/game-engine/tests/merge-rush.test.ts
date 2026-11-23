import { describe, expect, it } from 'vitest';
import {
  applyGameCommand,
  applyMove,
  calculateScore,
  canMerge,
  check,
  createInitialState,
  findHintStates,
  formatShareGrid,
  generatePuzzle,
  getOrGenerateMergeRushConfig,
  isSolved,
  mergeResult,
  mergeRushAdapter,
  pieceCount,
  solve,
  wildOf,
} from '../src/games/merge-rush';

describe('Merge Rush Game Engine', () => {
  it('correctly handles wildcard encoding and calculations', () => {
    // Plain addition wildcard +3
    const wildPlus3 = -3;
    const w1 = wildOf(wildPlus3);
    expect(w1.op).toBe('+');
    expect(w1.value).toBe(3);

    // Multiplication wildcard ×2
    const wildTimes2 = -102;
    const w2 = wildOf(wildTimes2);
    expect(w2.op).toBe('×');
    expect(w2.value).toBe(2);

    // Merges
    expect(mergeResult(4, 4)).toBe(8);
    expect(mergeResult(4, 8)).toBeNull(); // Mismatched numbers cannot merge
    expect(mergeResult(4, wildPlus3)).toBe(7);
    expect(mergeResult(wildPlus3, 4)).toBe(7);
    expect(mergeResult(8, wildTimes2)).toBe(16);
    expect(mergeResult(wildPlus3, wildTimes2)).toBeNull(); // Two wildcards cannot merge
  });

  it('generates deterministic puzzles from seed', () => {
    const seed = 424242;
    const p1 = generatePuzzle('easy', seed);
    const p2 = generatePuzzle('easy', seed);

    expect(p1.rows).toBe(3);
    expect(p1.cols).toBe(3);
    expect(p1.grid).toEqual(p2.grid);
    expect(p1.solution).toEqual(p2.solution);
    expect(p1.solution.length).toBe(8); // 3x3 = 9 cells -> exactly 8 merges to reach 1 cell
  });

  it('solution reaches solved state', () => {
    const puzzle = generatePuzzle('easy', 98765);
    let grid = [...puzzle.grid];

    for (const move of puzzle.solution) {
      expect(canMerge(grid, move.from, move.to, puzzle.cols)).toBe(true);
      grid = applyMove(grid, move);
    }

    expect(pieceCount(grid)).toBe(1);
    expect(isSolved(grid)).toBe(true);
    expect(grid.some((c) => c > 0)).toBe(true);
  });

  it('solver finds solution on generated grid', () => {
    const puzzle = generatePuzzle('easy', 12345);
    const res = solve(puzzle.grid, puzzle.rows, puzzle.cols);
    expect(res.status).toBe('solved');
    if (res.status === 'solved') {
      expect(res.moves.length).toBe(puzzle.rows * puzzle.cols - 1);
    }
  });

  it('hint engine provides valid next move', () => {
    const puzzle = generatePuzzle('easy', 55555);
    const hint = findHintStates(puzzle, [puzzle.grid]);
    expect(hint.rewindTo).toBe(0);
    expect(canMerge(puzzle.grid, hint.move.from, hint.move.to, puzzle.cols)).toBe(true);
  });

  it('detects dead ends and stuck states via check()', () => {
    // 3x3 grid with no possible merges
    const deadGrid = [
      2, 4, 8,
      16, 32, 64,
      128, 256, 512,
    ];
    const problem = check({ rows: 3, cols: 3 }, deadGrid);
    expect(problem).not.toBeNull();
    expect(problem?.kind).toBe('stuck');

    // Starting puzzle is not stuck
    const puzzle = generatePuzzle('easy', 77777);
    expect(check(puzzle, puzzle.grid)).toBeNull();
  });

  it('supports undo, reset, and command transition lifecycle', () => {
    const config = getOrGenerateMergeRushConfig('2026-11-23', 'easy');
    const start = createInitialState(config);

    const firstMove = config.solution[0];
    const t1 = applyGameCommand(start, { type: 'MOVE', move: firstMove }, config);
    expect(t1.accepted).toBe(true);
    expect(t1.state.moveCount).toBe(1);
    expect(t1.state.grid[firstMove.from]).toBe(0);

    // Undo
    const t2 = applyGameCommand(t1.state, { type: 'UNDO' }, config);
    expect(t2.accepted).toBe(true);
    expect(t2.state.grid).toEqual(config.grid);

    // Reset
    const t3 = applyGameCommand(t1.state, { type: 'RESET' }, config);
    expect(t3.accepted).toBe(true);
    expect(t3.state.grid).toEqual(config.grid);
  });

  it('calculates score and formats spoiler-safe WhatsApp share grid', () => {
    const score = calculateScore({
      finalValue: 128,
      moveCount: 8,
      optimalMoves: 8,
      timeMs: 45000,
      hintsUsed: 0,
      difficulty: 'easy',
    });
    expect(score).toBeGreaterThan(500);

    const share = formatShareGrid({
      finalValue: 128,
      moveCount: 8,
      optimalMoves: 8,
      timeMs: 45000,
      hintsUsed: 0,
      difficulty: 'easy',
      dateStr: '2026-11-23',
    });
    expect(share).toContain('Merge Rush');
    expect(share).toContain('EASY');
    expect(share).toContain('Final Tile: 128');
    expect(share).toContain('gamepad.win/puzzles/merge-rush');
  });

  it('validates adapter completion correctly', () => {
    const config = getOrGenerateMergeRushConfig('2026-11-23', 'easy');
    const dummyContext = {
      sessionId: 'test-session',
      playerId: 'test-player',
      challengeDate: '2026-11-23',
      now: new Date().toISOString(),
    };

    let state = mergeRushAdapter.createInitialState(config, dummyContext);

    // Playing full solution
    for (const move of config.solution) {
      const trans = mergeRushAdapter.applyCommand(state, { type: 'MOVE', move }, config, dummyContext);
      expect(trans.accepted).toBe(true);
      state = trans.state;
    }

    const validation = mergeRushAdapter.validateCompletion(state, config, dummyContext);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toHaveLength(0);

    const finalScore = mergeRushAdapter.calculateScore(state, config, dummyContext);
    expect(finalScore).toBeGreaterThan(0);
  });
});
