import { describe, it, expect } from 'vitest';
import { SEED_PUZZLES, validateAllSeedPuzzles, searchCricketers, CRICKETERS } from '../src';

describe('Seed Content Validation', () => {
  it('contains at least 30 verified puzzles', () => {
    expect(SEED_PUZZLES.length).toBeGreaterThanOrEqual(30);
  });

  it('validates 100% of seed puzzles against PuzzleRecordSchema', () => {
    const { valid, errors } = validateAllSeedPuzzles();
    if (!valid) {
      console.error('Validation errors:', errors);
    }
    expect(valid).toBe(true);
    expect(errors).toHaveLength(0);
  });

  it('ensures all puzzles have unique scheduled dates', () => {
    const dates = SEED_PUZZLES.map((p) => p.scheduled_date);
    const uniqueDates = new Set(dates);
    expect(uniqueDates.size).toBe(dates.length);
  });

  it('ensures every puzzle has exactly 5 progressive hints', () => {
    for (const puzzle of SEED_PUZZLES) {
      expect(puzzle.progressive_hints).toHaveLength(5);
      const orders = puzzle.progressive_hints.map((h) => h.order).sort();
      expect(orders).toEqual([1, 2, 3, 4, 5]);
    }
  });
});

describe('Cricketer Autocomplete Catalog', () => {
  it('loads the curated cricketers list', () => {
    expect(CRICKETERS.length).toBeGreaterThan(50);
  });

  it('finds cricketers by English name or prefix', () => {
    const results = searchCricketers('Babar');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.name).toBe('Babar Azam');
  });

  it('finds cricketers by Urdu script', () => {
    const results = searchCricketers('وسیم اکرم');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.name).toBe('Wasim Akram');
  });

  it('finds cricketers by Hindi script', () => {
    const results = searchCricketers('विराट कोहली');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.name).toBe('Virat Kohli');
  });
});
