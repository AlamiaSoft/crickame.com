import { describe, expect, it } from 'vitest';
import {
  analyzeGridLockDifficulty, calculateGridLockScore, createDailyGridLockPuzzle,
  createGridLockPuzzle, validateGridLockPath, validateGridLockProgress
} from '../src/games/gridlock';

describe('GridLock generation and difficulty', () => {
  it('creates deterministic daily boards with a supported difficulty', () => {
    const first = createDailyGridLockPuzzle('2026-11-12');
    expect(first).toEqual(createDailyGridLockPuzzle('2026-11-12'));
    expect(first.size).toBe(5);
    expect(['easy', 'medium', 'hard']).toContain(first.difficulty);
    expect(first.checkpoints.length).toBeGreaterThanOrEqual(4);
    expect(first.checkpoints[0]).toBe(first.startCell);
    expect(first.checkpoints.at(-1)).toBe(first.endCell);
  });

  it('supports configurable 4x4 through 8x8 custom boards and all difficulty targets', () => {
    for (const size of [4, 5, 6, 7, 8]) {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        const puzzle = createGridLockPuzzle({ size, difficulty, seed: size * 100 + difficulty.length });
        expect(puzzle.size).toBe(size);
        expect(puzzle.blockedCells).toEqual([]);
        expect(puzzle.checkpoints[0]).toBe(puzzle.startCell);
        expect(puzzle.checkpoints.at(-1)).toBe(puzzle.endCell);
        expect(puzzle.difficulty).toBe(difficulty);
      }
    }
  });

  it('varies daily checkpoint layouts across dates', () => {
    const layouts = new Set<string>();
    for (let day = 1; day <= 12; day++) {
      const date = new Date(Date.UTC(2026, 10, day)).toISOString().slice(0, 10);
      layouts.add(createDailyGridLockPuzzle(date).checkpoints.join(','));
    }
    expect(layouts.size).toBeGreaterThan(8);
  });

  it('rejects unsupported board sizes and invalid dates', () => {
    expect(() => createGridLockPuzzle({ size: 3, seed: 1 })).toThrow();
    expect(() => createGridLockPuzzle({ size: 9, seed: 1 })).toThrow();
    expect(() => createDailyGridLockPuzzle('2026-02-31')).toThrow();
  });

  it('measures route turns and alternatives rather than using checkpoint count alone', () => {
    const straight = analyzeGridLockDifficulty([0, 1, 2, 3, 7, 6, 5, 4], 4, [0, 3, 7]);
    const turning = analyzeGridLockDifficulty([0, 1, 5, 4, 8, 9, 13, 12], 4, [0, 4, 12]);
    expect(straight.turns).not.toBe(turning.turns);
    expect(straight.score).not.toBe(turning.score);
  });

  it('validates complete and partial paths and rejects invalid moves', () => {
    const puzzle = {
      id: 'fixture', schemaVersion: 1, date: '2026-11-12', size: 3,
      startCell: 0, endCell: 8, checkpoints: [0, 2, 8], blockedCells: [], difficulty: 'easy' as const
    };
    const route = [0, 1, 2, 5, 4, 3, 6, 7, 8];
    expect(validateGridLockPath(puzzle, route).valid).toBe(true);
    expect(validateGridLockProgress(puzzle, route.slice(0, 4)).valid).toBe(true);
    expect(validateGridLockPath(puzzle, route.slice(0, -1)).valid).toBe(false);
    expect(validateGridLockPath(puzzle, [0, 4, 2, 5, 1, 3, 6, 7, 8]).valid).toBe(false);
  });

  it('keeps scores bounded', () => {
    expect(calculateGridLockScore(0)).toBe(1000);
    expect(calculateGridLockScore(30)).toBe(940);
    expect(calculateGridLockScore(900)).toBe(100);
    expect(calculateGridLockScore(-10)).toBe(1000);
  });

  it('supports audience metadata and filtering via gamesRouter', async () => {
    const app = (await import('../src/index')).default;
    const res = await app.request('/api/games?audience=general');
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(Array.isArray(body.games)).toBe(true);
    for (const g of body.games) {
      expect(g.audience || 'general').toBe('general');
    }
  });
});
