/**
 * GamePad GDK Test Harness (P5-14)
 * Deterministic testing environment with fake clock and seeded PRNG.
 */

import { createRng, type Rng } from './prng';

export class EngineTestHarness {
  private currentTime = 1700000000000;
  private readonly rng: Rng;

  constructor(seed = 'default-seed-12345') {
    this.rng = createRng(seed);
  }

  now(): number {
    return this.currentTime;
  }

  tick(ms: number): number {
    this.currentTime += ms;
    return this.currentTime;
  }

  random(): number {
    return this.rng.next();
  }

  randomInt(min: number, max: number): number {
    return this.rng.int(min, max);
  }
}
