import { describe, it, expect, beforeEach } from 'vitest';
import { CircuitRunKidsEngine } from '../src/learning/circuit-run-kids';

// In-memory mock for localStorage
const storage = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, val: string) => storage.set(key, val),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear()
};

(globalThis as unknown as { localStorage: typeof localStorageMock }).localStorage = localStorageMock;

describe('Circuit Run Kids Engine', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('initializes 3x3 grid with 3 checkpoints for age 4', () => {
    const engine = new CircuitRunKidsEngine(4);
    expect(engine.rows).toBe(3);
    expect(engine.cols).toBe(3);
    expect(engine.cells.length).toBe(9);
    expect(engine.totalCheckpoints).toBe(3);
    expect(engine.path.length).toBe(1);
    expect(engine.nextCheckpoint).toBe(2);

    // Verify all checkpoints exist
    const cp1 = engine.cells.find((c) => c.checkpointNumber === 1);
    const cp2 = engine.cells.find((c) => c.checkpointNumber === 2);
    const cp3 = engine.cells.find((c) => c.checkpointNumber === 3);
    expect(cp1).toBeDefined();
    expect(cp2).toBeDefined();
    expect(cp3).toBeDefined();
  });

  it('allows stepping to adjacent cells and provides mascot helper suggestions on wrong cells', () => {
    const engine = new CircuitRunKidsEngine(4);
    let updated = false;
    let completed = false;

    const startIdx = engine.path[0]!;
    const neighbors = engine.getAdjacentNeighbors(startIdx);
    expect(neighbors.length).toBeGreaterThan(0);

    // Step to an adjacent cell that doesn't violate checkpoint order
    const validAdjacent = neighbors.find((n) => {
      const cell = engine.cells[n];
      return cell && (cell.checkpointNumber === 0 || cell.checkpointNumber === engine.nextCheckpoint);
    }) ?? neighbors[0]!;
    const res1 = engine.stepTo(validAdjacent, () => { updated = true; }, () => { completed = true; });
    expect(res1.success).toBe(true);
    expect(engine.path).toEqual([startIdx, validAdjacent]);

    // Find a non-adjacent cell
    const nonAdjacent = engine.cells.findIndex((c) => c.index !== validAdjacent && !engine.isAdjacent(validAdjacent, c.index));
    expect(nonAdjacent).toBeGreaterThanOrEqual(0);

    const resNonAdj = engine.stepTo(nonAdjacent, () => {}, () => {});
    expect(resNonAdj.success).toBe(false);
    expect(resNonAdj.reason).toBe('not_adjacent');
    expect(resNonAdj.message).toContain('1 step at a time');
    expect(resNonAdj.suggestedCell).toBeDefined();
  });

  it('supports 1-tap undo step', () => {
    const engine = new CircuitRunKidsEngine(4);
    const startIdx = engine.path[0]!;
    const validAdjacent = engine.getAdjacentNeighbors(startIdx).find((n) => {
      const c = engine.cells[n]!;
      return c.checkpointNumber === 0 || c.checkpointNumber === engine.nextCheckpoint;
    }) ?? engine.getHint()!;

    engine.stepTo(validAdjacent, () => {}, () => {});
    expect(engine.path).toEqual([startIdx, validAdjacent]);

    const undone = engine.undoOneStep();
    expect(undone).toBe(true);
    expect(engine.path).toEqual([startIdx]);
  });

  it('supports toggling mascot helper on and off for child autonomy', () => {
    const engine = new CircuitRunKidsEngine(4);
    expect(engine.mascotHelperEnabled).toBe(true);

    const toggledOff = engine.toggleMascotHelper();
    expect(toggledOff).toBe(false);
    expect(engine.mascotHelperEnabled).toBe(false);

    const toggledOn = engine.toggleMascotHelper();
    expect(toggledOn).toBe(true);
    expect(engine.mascotHelperEnabled).toBe(true);
  });
});
