import { describe, it, expect } from 'vitest';
import {
  GRIDLOCK_ISO_LEVELS,
  solveGridlockIsoBFS,
  validateGridlockIsoLevel,
  getGridlockIsoValidMoves,
  getGridlockIsoOptimalDistance,
  getGridlockIsoNextHint,
  getDailyGridlockIsoLevelIndex,
  computeGridlockIsoScore,
} from '../src/games/gridlock-iso';

describe('GridLock Isometric 3D Engine', () => {
  it('validates all 5 verified levels as mathematically solvable with matching BFS distances', () => {
    expect(GRIDLOCK_ISO_LEVELS).toHaveLength(5);
    for (const lvl of GRIDLOCK_ISO_LEVELS) {
      expect(validateGridlockIsoLevel(lvl)).toBe(true);
      const solved = solveGridlockIsoBFS(lvl.size, lvl.exit, lvl.blocks, 60000);
      expect(solved.distance).toBe(lvl.par);
      expect(solved.firstMove).not.toBeNull();
    }
  });

  it('plays back each level recorded solution to reach the exit cleanly', () => {
    for (const lvl of GRIDLOCK_ISO_LEVELS) {
      const blocks = lvl.blocks.map((b) => ({ ...b }));
      for (const step of lvl.solution) {
        const blk = blocks.find((b) => b.id === step.blockId);
        expect(blk).toBeDefined();
        const valid = getGridlockIsoValidMoves(lvl.size, blocks, blk);
        expect(valid.some((m) => m.r === step.toR && m.c === step.toC)).toBe(true);
        blk!.r = step.toR;
        blk!.c = step.toC;
      }
      const key = blocks.find((b) => b.type === 'key');
      expect(key?.r).toBe(lvl.exit.r);
      expect(key?.c).toBe(lvl.exit.c);
    }
  });

  it('tracks optimal distance and next hint accurately during play', () => {
    const lvl1 = GRIDLOCK_ISO_LEVELS[0];
    expect(getGridlockIsoOptimalDistance(lvl1, lvl1.blocks)).toBe(lvl1.par);
    const hint = getGridlockIsoNextHint(lvl1, lvl1.blocks);
    expect(hint).not.toBeNull();
    expect(hint?.blockId).toBeTruthy();
  });

  it('produces deterministic daily index and bounded score values', () => {
    const idxA = getDailyGridlockIsoLevelIndex('2026-12-11');
    const idxB = getDailyGridlockIsoLevelIndex('2026-12-11');
    expect(idxA).toBe(idxB);
    expect(idxA).toBeGreaterThanOrEqual(0);
    expect(idxA).toBeLessThan(GRIDLOCK_ISO_LEVELS.length);

    expect(computeGridlockIsoScore(4, 4, 10)).toBeGreaterThan(1800);
    expect(computeGridlockIsoScore(4, 4, 10)).toBeLessThanOrEqual(2000);
    expect(computeGridlockIsoScore(15, 4, 300)).toBe(1050);
  });
});
