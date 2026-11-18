import { describe, it, expect } from 'vitest';
import {
  createGrid,
  cloneGrid,
  getGridCell,
  setGridCell,
  isWithinBounds,
  getNeighbors,
  findShortestPath,
  shiftAndMergeLine,
  PuzzleCategoryEngine,
  DIFFICULTY_MULTIPLIERS
} from '../src/categories/puzzle';

describe('Puzzle Category Engine: Board, Grid & Mechanics (P9-06 - P9-07)', () => {
  describe('Board & Grid Matrix Primitives (P9-06)', () => {
    it('creates and manipulates 2D grids with boundary safety', () => {
      const grid = createGrid<number>(4, 4, 0);
      expect(grid.rows).toBe(4);
      expect(grid.cols).toBe(4);
      expect(getGridCell(grid, 0, 0)).toBe(0);

      expect(setGridCell(grid, 2, 3, 42)).toBe(true);
      expect(getGridCell(grid, 2, 3)).toBe(42);

      expect(isWithinBounds(grid, 4, 4)).toBe(false);
      expect(getGridCell(grid, 5, 0)).toBeUndefined();
      expect(setGridCell(grid, 5, 0, 99)).toBe(false);
    });

    it('clones grid deeply without mutating original', () => {
      const original = createGrid<number>(2, 2, 10);
      const cloned = cloneGrid(original);

      setGridCell(cloned, 0, 0, 999);
      expect(getGridCell(cloned, 0, 0)).toBe(999);
      expect(getGridCell(original, 0, 0)).toBe(10);
    });

    it('retrieves orthogonal and diagonal neighbors accurately', () => {
      const grid = createGrid(3, 3, 0);

      // Center cell (1, 1) has 4 orthogonal neighbors
      const centerNeighbors = getNeighbors(grid, 1, 1, false);
      expect(centerNeighbors).toHaveLength(4);
      expect(centerNeighbors).toEqual([
        { row: 0, col: 1 },
        { row: 2, col: 1 },
        { row: 1, col: 0 },
        { row: 1, col: 2 }
      ]);

      // Corner cell (0, 0) has 2 orthogonal neighbors
      const cornerNeighbors = getNeighbors(grid, 0, 0, false);
      expect(cornerNeighbors).toHaveLength(2);

      // Center cell with diagonal has 8 neighbors
      const diagNeighbors = getNeighbors(grid, 1, 1, true);
      expect(diagNeighbors).toHaveLength(8);
    });

    it('finds shortest path via BFS', () => {
      // Find path from (0,0) to (2,2) on a 3x3 grid
      const keyFn = (pos: { r: number; c: number }) => `${pos.r},${pos.c}`;
      const getAdjacent = (pos: { r: number; c: number }) => {
        const deltas = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        return deltas
          .map(([dr, dc]) => ({ r: pos.r + dr, c: pos.c + dc }))
          .filter((p) => p.r >= 0 && p.r < 3 && p.c >= 0 && p.c < 3);
      };

      const path = findShortestPath(
        { r: 0, c: 0 },
        (pos) => pos.r === 2 && pos.c === 2,
        getAdjacent,
        keyFn
      );

      expect(path).not.toBeNull();
      expect(path).toHaveLength(5); // (0,0) -> (1,0) -> (2,0) -> (2,1) -> (2,2)
      expect(path![0]).toEqual({ r: 0, c: 0 });
      expect(path![path!.length - 1]).toEqual({ r: 2, c: 2 });
    });

    it('shifts and merges numbers correctly (Merge Rush / 2048)', () => {
      // [2, 2, null, 4] -> should become [4, 4, null, null] with 4 points gained
      const line1 = [2, 2, null, 4];
      const res1 = shiftAndMergeLine(line1);
      expect(res1.newLine).toEqual([4, 4, null, null]);
      expect(res1.scoreGained).toBe(4);
      expect(res1.changed).toBe(true);

      // [null, null, null, null] -> unchanged
      const emptyLine = [null, null, null, null];
      const resEmpty = shiftAndMergeLine(emptyLine);
      expect(resEmpty.changed).toBe(false);
      expect(resEmpty.scoreGained).toBe(0);
    });
  });

  describe('PuzzleCategoryEngine Mechanics & Lifecycle (P9-07)', () => {
    it('handles moves, history snapshots, and undo', () => {
      const engine = new PuzzleCategoryEngine();
      const state = engine.createInitialState({
        puzzleId: 'puzzle-test',
        maxMoves: 10,
        enableUndo: true
      });

      expect(state.moveCount).toBe(0);
      expect(state.history).toHaveLength(0);

      // Execute a move
      const move1 = { type: 'SHIFT', direction: 'left' };
      const { nextState: state1, events: events1 } = engine.reduce(
        state,
        { type: 'MAKE_MOVE', move: move1 }
      );

      expect(state1.moveCount).toBe(1);
      expect(state1.history).toHaveLength(1);
      expect(events1[0].type).toBe('MOVE_EXECUTED');

      // Undo move
      const { nextState: stateAfterUndo } = engine.reduce(
        state1,
        { type: 'UNDO_MOVE' }
      );

      expect(stateAfterUndo.moveCount).toBe(0);
      expect(stateAfterUndo.history).toHaveLength(0);
    });

    it('enforces maxMoves and transitions to failure state', () => {
      const engine = new PuzzleCategoryEngine();
      const state = engine.createInitialState({ maxMoves: 2 });

      const { nextState: state1 } = engine.reduce(state, { type: 'MAKE_MOVE', move: { op: 1 } });
      expect(state1.isFailed).toBe(false);

      const { nextState: state2, events } = engine.reduce(state1, { type: 'MAKE_MOVE', move: { op: 2 } });
      expect(state2.isFailed).toBe(true);
      expect(events.some((e) => e.type === 'PUZZLE_FAILED')).toBe(true);

      // Subsequent moves must be rejected
      const val = engine.validateCommand(state2, { type: 'MAKE_MOVE', move: { op: 3 } });
      expect(val.valid).toBe(false);
      expect(val.code).toBe('ERR_PUZZLE_FAILED');
    });

    it('reveals hints progressively within allowed quota', () => {
      const engine = new PuzzleCategoryEngine();
      const state = engine.createInitialState({ hintsAllowed: 2 });

      const { nextState: stateWithHint1, events: events1 } = engine.reduce(state, { type: 'REQUEST_HINT' });
      expect(stateWithHint1.hintsRevealed).toHaveLength(1);
      expect(events1[0].type).toBe('HINT_REVEALED');

      const { nextState: stateWithHint2 } = engine.reduce(stateWithHint1, { type: 'REQUEST_HINT' });
      expect(stateWithHint2.hintsRevealed).toHaveLength(2);

      // Exceeded hint allowance
      const val = engine.validateCommand(stateWithHint2, { type: 'REQUEST_HINT' });
      expect(val.valid).toBe(false);
      expect(val.code).toBe('ERR_HINTS_EXHAUSTED');
    });

    it('applies difficulty multipliers accurately', () => {
      const engine = new PuzzleCategoryEngine();
      expect(engine.calculateDifficultyAdjustedScore(100, 'easy')).toBe(100);
      expect(engine.calculateDifficultyAdjustedScore(100, 'medium')).toBe(150);
      expect(engine.calculateDifficultyAdjustedScore(100, 'hard')).toBe(200);
      expect(engine.calculateDifficultyAdjustedScore(100, 'expert')).toBe(300);
    });
  });
});
