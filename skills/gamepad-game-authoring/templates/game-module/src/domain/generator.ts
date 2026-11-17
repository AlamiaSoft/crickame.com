/**
 * Challenge generator (optional domain module)
 * 
 * Used for deterministic puzzle generation (e.g. daily challenges from date seeds,
 * or on-demand practice rounds).
 *
 * Requirements:
 * - Deterministic: same seed produces identical challenge.
 * - Pure: no Math.random(), Date.now(), or browser globals.
 * - Secrecy: toPublicChallenge() strips solution/private data before sending to client.
 */

import type { GameContext } from '../contract/gamepad-contract-v1';

/** FNV-1a 32-bit hash of a string seed */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Simple 32-bit Mulberry32 PRNG */
export function createRng(seed: string) {
  let a = hashSeed(seed);
  return {
    next(): number {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min: number, maxInclusive: number): number {
      return min + Math.floor(this.next() * (maxInclusive - min + 1));
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('pick from empty array');
      return items[this.int(0, items.length - 1)];
    },
  };
}

/**
 * Strips secret fields (answers, solution paths, secret codes) before transmitting to client.
 */
export function toPublicChallenge<TFull, TPublic>(config: TFull): TPublic {
  // TODO: implement projection that strips private solution data
  return { ...config } as unknown as TPublic;
}
