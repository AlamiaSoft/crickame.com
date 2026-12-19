import { describe, it, expect } from 'vitest';
import {
  GRIDLOCK_ISO_LEVELS,
  solveGridlockIsoBFS,
  validateGridlockIsoLevel,
  getGridlockIsoValidMoves,
  getGridlockIsoBakedHint,
  getGridlockIsoOptimalDistance,
  getGridlockIsoNextHint,
  getDailyGridlockIsoLevelIndex,
  computeGridlockIsoScore,
} from '../src/games/gridlock-iso';

describe('GridLock Isometric 3D Engine', () => {
  it('validates all 20 verified levels as mathematically solvable with matching BFS distances', () => {
    expect(GRIDLOCK_ISO_LEVELS).toHaveLength(20);
    for (const lvl of GRIDLOCK_ISO_LEVELS) {
      expect(validateGridlockIsoLevel(lvl)).toBe(true);
      expect(lvl.solution.length).toBe(lvl.par);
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

  it('provides zero-solver baked hints on-path and undo recovery when off-path', () => {
    const lvl1 = GRIDLOCK_ISO_LEVELS[0]!;
    const onPath = getGridlockIsoBakedHint(lvl1, lvl1.blocks, []);
    expect(onPath.isUndo).toBe(false);
    expect(onPath.onPathDistance).toBe(lvl1.par);
    expect(onPath.move).toEqual(lvl1.solution[0]);

    // Simulate an off-path move (move 'b3'? or move key from (0,0) if valid — find any legal move != solution[0])
    const offBlocks = lvl1.blocks.map((b) => ({ ...b }));
    const sol0 = lvl1.solution[0]!;
    let movedEntry: { blockId: string; fromR: number; fromC: number; toR: number; toC: number } | null = null;
    for (const b of offBlocks) {
      const moves = getGridlockIsoValidMoves(lvl1.size, offBlocks, b);
      const alt = moves.find((m) => !(b.id === sol0.blockId && m.r === sol0.toR && m.c === sol0.toC));
      if (alt) {
        movedEntry = { blockId: b.id, fromR: b.r, fromC: b.c, toR: alt.r, toC: alt.c };
        b.r = alt.r;
        b.c = alt.c;
        break;
      }
    }
    expect(movedEntry).not.toBeNull();
    const offPathHint = getGridlockIsoBakedHint(lvl1, offBlocks, [movedEntry!]);
    expect(offPathHint.isUndo).toBe(true);
    expect(offPathHint.onPathDistance).toBeNull();
    expect(offPathHint.move).toEqual({
      blockId: movedEntry!.blockId,
      toR: movedEntry!.fromR,
      toC: movedEntry!.fromC,
    });
  });

  it('retains offline optimal distance and hint helpers for test validation', () => {
    const lvl1 = GRIDLOCK_ISO_LEVELS[0]!;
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
