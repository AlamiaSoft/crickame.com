import { describe, it, expect } from 'vitest';
import {
  PRISM_PULSE_TIERS,
  getPrismPulseDailySeed,
  generatePrismPulseDuelCode,
  generatePrismPulseBoard,
  togglePrismPulseCross,
  solvePrismPulseGF2,
  computePrismPulseScore,
} from '../src/games/prism-pulse';

describe('Prism Pulse GF(2) Engine', () => {
  it('generates solvable, non-trivial boards for all 4 tiers and solves each cleanly via GF(2)', () => {
    expect(PRISM_PULSE_TIERS).toHaveLength(4);

    for (const tier of PRISM_PULSE_TIERS) {
      const { initialGrid, par } = generatePrismPulseBoard(tier, `TEST-SEED-${tier.id}`);
      expect(initialGrid).toHaveLength(tier.size * tier.size);
      expect(initialGrid.some((v) => v === 0)).toBe(true);
      expect(par).toBeGreaterThan(0);

      const solution = solvePrismPulseGF2(initialGrid, tier.size);
      expect(solution.length).toBeGreaterThan(0);

      const working = initialGrid.slice();
      for (const step of solution) {
        togglePrismPulseCross(working, tier.size, step.r, step.c);
      }
      expect(working.every((v) => v === 1)).toBe(true);
    }
  });

  it('produces deterministic daily seeds and valid duel codes', () => {
    const d1 = getPrismPulseDailySeed(new Date('2026-12-11T12:00:00Z'));
    const d2 = getPrismPulseDailySeed(new Date('2026-12-11T23:59:00Z'));
    expect(d1).toBe('DAILY-2026-12-11');
    expect(d1).toBe(d2);

    const code = generatePrismPulseDuelCode();
    expect(code).toMatch(/^DUEL-[A-Z2-9]{6}$/);
  });

  it('bounds score calculations within 840..1600', () => {
    const perfect = computePrismPulseScore(5, 5, 0, 12);
    const penalized = computePrismPulseScore(25, 5, 5, 300);
    expect(perfect).toBeLessThanOrEqual(1600);
    expect(perfect).toBeGreaterThan(penalized);
    expect(penalized).toBe(840);
  });
});
