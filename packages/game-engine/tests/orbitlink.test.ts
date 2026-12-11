import { describe, it, expect } from 'vitest';
import {
  ORBITLINK_CIRCUITS,
  computeOrbitlinkFlux,
  findOrbitlinkNextHint,
  getDailyOrbitlinkCircuitIndex,
  computeOrbitlinkScore,
} from '../src/games/orbitlink';

describe('Orbitlink Planar 2.5D Circuit Engine', () => {
  it('solves every circuit to 100% energized conduits + connected relay via iterative optimal rotations', () => {
    expect(ORBITLINK_CIRCUITS).toHaveLength(4);

    for (const circuit of ORBITLINK_CIRCUITS) {
      const grid = circuit.tiles.map((row) => row.map((cell) => ({ ...cell })));
      const initial = computeOrbitlinkFlux(grid, circuit.source, circuit.relay);
      expect(initial.isSolved).toBe(false);

      let steps = 0;
      const maxSteps = 20;
      while (!computeOrbitlinkFlux(grid, circuit.source, circuit.relay).isSolved && steps < maxSteps) {
        const hint = findOrbitlinkNextHint(grid, circuit.source, circuit.relay);
        expect(hint.step).not.toBeNull();
        expect(Number.isFinite(hint.distance)).toBe(true);
        const { r, c } = hint.step!;
        grid[r][c].rot = (grid[r][c].rot + 1) % 4;
        steps++;
      }

      const finalStatus = computeOrbitlinkFlux(grid, circuit.source, circuit.relay);
      expect(finalStatus.isSolved).toBe(true);
      expect(finalStatus.allConduitsEnergized).toBe(true);
      expect(finalStatus.connectedToRelay).toBe(true);
      expect(steps).toBeLessThanOrEqual(circuit.par + 1);
    }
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
