import { describe, it, expect, beforeEach } from 'vitest';
import { DailyFlipKidsEngine } from '../src/learning/daily-flip-kids';

// In-memory mock for localStorage
const storage = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, val: string) => storage.set(key, val),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear()
};

(globalThis as unknown as { localStorage: typeof localStorageMock }).localStorage = localStorageMock;

describe('Daily Flip Kids Engine', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('generates 6 cards (3 pairs) for age 4', () => {
    const engine = new DailyFlipKidsEngine(4);
    expect(engine.cards.length).toBe(6);
    expect(engine.totalPairs).toBe(3);
    expect(engine.currentLevel).toBe(1);
  });

  it('generates 12 cards (6 pairs) for age 7', () => {
    const engine = new DailyFlipKidsEngine(7);
    expect(engine.cards.length).toBe(12);
    expect(engine.totalPairs).toBe(6);
    expect(engine.currentLevel).toBe(2);
  });

  it('flips cards and detects matching pair correctly', () => {
    const engine = new DailyFlipKidsEngine(4);
    const firstCard = engine.cards[0]!;
    const matchingIndex = engine.cards.findIndex(
      (c, idx) => idx !== 0 && c.pairId === firstCard.pairId
    );

    let updated = false;
    let completed = false;

    engine.flipCard(0, () => { updated = true; }, () => { completed = true; });
    expect(engine.cards[0]!.isFlipped).toBe(true);

    engine.flipCard(matchingIndex, () => { updated = true; }, () => { completed = true; });
    expect(engine.cards[0]!.isMatched).toBe(true);
    expect(engine.cards[matchingIndex]!.isMatched).toBe(true);
    expect(engine.matchedPairsCount).toBe(1);
  });
});
