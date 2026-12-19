import { describe, it, expect } from 'vitest';
import {
  ORBITLINK_CIRCUITS,
  computeOrbitlinkFlux,
  findOrbitlinkNextHint,
  generateVerifiedOrbitlinkCircuit,
  getOrbitlinkBakedDistance,
  getOrbitlinkBakedHint,
  getDailyOrbitlinkCircuitIndex,
  computeOrbitlinkScore,
} from '../src/games/orbitlink';

describe('Orbitlink Planar 2.5D Circuit Engine', () => {
  it('ships 40 verified progressive circuits (circuits 5..40 start completely unconnected) solved via baked solutionRots', () => {
    expect(ORBITLINK_CIRCUITS).toHaveLength(40);
    const t0 = performance.now();

    for (let i = 0; i < ORBITLINK_CIRCUITS.length; i++) {
      const circuit = ORBITLINK_CIRCUITS[i]!;
      expect(circuit.solutionRots).toBeDefined();
      const grid = circuit.tiles.map((row) => row.map((cell) => ({ ...cell })));
      const initial = computeOrbitlinkFlux(grid, circuit.source, circuit.relay);
      expect(initial.isSolved).toBe(false);
      // Mid and master circuits (id >= 5) must start with ZERO pre-connected flux
      if (circuit.id >= 5) {
        expect(initial.energizedCount).toBe(0);
      }

      const bakedStartDist = getOrbitlinkBakedDistance(grid, circuit.solutionRots!);
      expect(bakedStartDist).toBeGreaterThan(0);

      let steps = 0;
      const maxSteps = 90;
      while (!computeOrbitlinkFlux(grid, circuit.source, circuit.relay).isSolved && steps < maxSteps) {
        const step = getOrbitlinkBakedHint(grid, circuit.source, circuit.relay, circuit.solutionRots);
        expect(step).not.toBeNull();
        const { r, c } = step!;
        grid[r]![c]!.rot = (grid[r]![c]!.rot + 1) % 4;
        steps++;
      }

      const finalStatus = computeOrbitlinkFlux(grid, circuit.source, circuit.relay);
      expect(finalStatus.isSolved).toBe(true);
      expect(finalStatus.allConduitsEnergized).toBe(true);
      expect(finalStatus.connectedToRelay).toBe(true);
      expect(steps).toBeLessThanOrEqual(bakedStartDist);
    }

    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(200);
  });

  it('deterministically generates verified 3x3, 4x4, and 5x5 circuits with baked solutions', () => {
    for (const size of [3, 4, 5] as const) {
      const a = generateVerifiedOrbitlinkCircuit({ id: 90 + size, size, seed: 123456 });
      const b = generateVerifiedOrbitlinkCircuit({ id: 90 + size, size, seed: 123456 });
      expect(a).toEqual(b);
      expect(a.size).toBe(size);
      expect(a.solutionRots).toHaveLength(size);
      const solvedGrid = a.tiles.map((row, r) =>
        row.map((cell, c) => ({ ...cell, rot: a.solutionRots![r]![c]! })),
      );
      expect(computeOrbitlinkFlux(solvedGrid, a.source, a.relay).isSolved).toBe(true);
    }
  });

  it('retains offline BFS/A* validator for 3x3 circuit #1', () => {
    const c1 = ORBITLINK_CIRCUITS[0]!;
    const hint = findOrbitlinkNextHint(c1.tiles, c1.source, c1.relay);
    expect(hint.step).not.toBeNull();
    expect(Number.isFinite(hint.distance)).toBe(true);
  });

  it('produces deterministic daily circuit selection and bounded scores', () => {
    const d1 = getDailyOrbitlinkCircuitIndex('2026-12-11');
    const d2 = getDailyOrbitlinkCircuitIndex('2026-12-11');
    expect(d1).toBe(d2);
    expect(d1).toBeGreaterThanOrEqual(0);
    expect(d1).toBeLessThan(ORBITLINK_CIRCUITS.length);

    const high = computeOrbitlinkScore(4, 4, 8);
    const base = computeOrbitlinkScore(20, 4, 400);
    expect(high).toBeLessThanOrEqual(1800);
    expect(high).toBeGreaterThan(base);
    expect(base).toBe(950);
  });
});
