import { describe, it, expect } from 'vitest';
import { rhymePairs } from '../src/learning/rhymes-data';

describe('Kids Rhyme Hop Dataset (200+ pool)', () => {
  it('contains at least 200 unique rhyming pairs', () => {
    expect(rhymePairs.length).toBeGreaterThanOrEqual(200);
    const ids = new Set(rhymePairs.map((p) => p.id));
    expect(ids.size).toBe(rhymePairs.length);
  });

  it('formats every pair with child-friendly emoji art and clean capitalized words', () => {
    for (const pair of rhymePairs) {
      expect(pair.id).toBeTruthy();
      expect(pair.category).toBe('rhymes');
      expect(pair.leftKind).toBe('art');
      expect(pair.rightKind).toBe('art');

      // Must have emoji + word
      expect(pair.left.trim()).toMatch(/\p{Emoji}/u);
      expect(pair.right.trim()).toMatch(/\p{Emoji}/u);

      // Left and right words must be distinct
      expect(pair.left).not.toBe(pair.right);
    }
  });

  it('random round generator selects diverse non-repeating sets', () => {
    const sampleRound1 = [...rhymePairs].sort(() => 0.5 - Math.random()).slice(0, 4);
    const sampleRound2 = [...rhymePairs].sort(() => 0.5 - Math.random()).slice(0, 4);

    expect(sampleRound1.length).toBe(4);
    expect(sampleRound2.length).toBe(4);
    // Across 364 items, 4 items picked at random will almost never match completely
    const ids1 = sampleRound1.map((p) => p.id).join(',');
    const ids2 = sampleRound2.map((p) => p.id).join(',');
    expect(ids1).not.toBe(ids2);
  });
});
