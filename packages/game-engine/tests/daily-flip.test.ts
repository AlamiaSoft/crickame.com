import { describe, expect, it } from 'vitest';
import {
  BOARD_DIMENSIONS,
  calculateDailyFlipScore,
  compareDailyFlipResults,
  createDailyFlip,
  createInitialState,
  DailyFlipAdapter,
  generateDailyFlipPuzzle,
  parseBoardDimensions,
  reduce,
  scoreDailyFlipState,
  starsForDailyFlipScore,
  buildDailyFlipShareText,
} from '../src/games/daily-flip';

describe('Daily Flip - Dimensions & Generator', () => {
  it('parses dimensions accurately for all supported sizes', () => {
    expect(parseBoardDimensions('3x4')).toEqual({ cols: 3, rows: 4, totalCards: 12, pairs: 6 });
    expect(parseBoardDimensions('4x4')).toEqual({ cols: 4, rows: 4, totalCards: 16, pairs: 8 });
    expect(parseBoardDimensions('4x5')).toEqual({ cols: 4, rows: 5, totalCards: 20, pairs: 10 });
    expect(parseBoardDimensions('5x6')).toEqual({ cols: 5, rows: 6, totalCards: 30, pairs: 15 });
    expect(parseBoardDimensions('6x6')).toEqual({ cols: 6, rows: 6, totalCards: 36, pairs: 18 });
  });

  it('generates a valid, complete puzzle with exact pairs', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '4x4' });
    expect(puzzle.cards.length).toBe(16);
    expect(puzzle.pairs).toBe(8);

    // Count occurrences of each pairId
    const pairCounts = new Map<number, number>();
    for (const card of puzzle.cards) {
      pairCounts.set(card.pairId, (pairCounts.get(card.pairId) || 0) + 1);
    }

    expect(pairCounts.size).toBe(8);
    for (const [pairId, count] of pairCounts.entries()) {
      expect(count).toBe(2);
      const cardsWithPair = puzzle.cards.filter((c) => c.pairId === pairId);
      expect(cardsWithPair[0].symbol).toBe(cardsWithPair[1].symbol);
    }
  });

  it('generates deterministically with the same seed or date', () => {
    const p1 = generateDailyFlipPuzzle({ date: '2026-11-17', size: '4x4' });
    const p2 = generateDailyFlipPuzzle({ date: '2026-11-17', size: '4x4' });
    expect(p1.seed).toBe(p2.seed);
    expect(p1.cards.map((c) => c.symbol)).toEqual(p2.cards.map((c) => c.symbol));
  });

  it('generates distinct layouts for different dates', () => {
    const p1 = generateDailyFlipPuzzle({ date: '2026-11-17', size: '4x4' });
    const p2 = generateDailyFlipPuzzle({ date: '2026-11-18', size: '4x4' });
    expect(p1.seed).not.toBe(p2.seed);
    expect(p1.cards.map((c) => c.symbol)).not.toEqual(p2.cards.map((c) => c.symbol));
  });
});

describe('Daily Flip - Rules & State Transitions', () => {
  it('handles first card flip, second card match, and completion', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '3x4' }); // 6 pairs
    let state = createInitialState();
    expect(state.moves).toBe(0);
    expect(state.isComplete).toBe(false);

    // Find the pair for card 0
    const card0 = puzzle.cards[0];
    const matchCard = puzzle.cards.find((c) => c.pairId === card0.pairId && c.index !== 0)!;

    // Flip first card
    state = reduce(state, { type: 'flip', cardIndex: 0, timestamp: 1000 }, puzzle);
    expect(state.faceUpCardIndices).toEqual([0]);
    expect(state.moves).toBe(0);
    expect(state.flipsPerCard[0]).toBe(1);

    // Flip matching card
    state = reduce(state, { type: 'flip', cardIndex: matchCard.index, timestamp: 2000 }, puzzle);
    expect(state.faceUpCardIndices).toEqual([]);
    expect(state.matchedPairsCount).toBe(1);
    expect(state.matchedCardIndices).toContain(0);
    expect(state.matchedCardIndices).toContain(matchCard.index);
    expect(state.moves).toBe(1);
  });

  it('handles mismatch and clears upon next interaction or command', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '3x4' });
    let state = createInitialState();

    // Find two cards with DIFFERENT pairIds
    const card0 = puzzle.cards[0];
    const mismatchCard = puzzle.cards.find((c) => c.pairId !== card0.pairId)!;

    // Flip both cards
    state = reduce(state, { type: 'flip', cardIndex: 0 }, puzzle);
    state = reduce(state, { type: 'flip', cardIndex: mismatchCard.index }, puzzle);

    expect(state.moves).toBe(1);
    expect(state.faceUpCardIndices).toEqual([0, mismatchCard.index]);
    expect(state.matchedPairsCount).toBe(0);

    // Dispatch clearMismatch
    state = reduce(state, { type: 'clearMismatch' }, puzzle);
    expect(state.faceUpCardIndices).toEqual([]);
  });

  it('rejects duplicate flips on already matched or currently face-up cards', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '3x4' });
    let state = createInitialState();

    state = reduce(state, { type: 'flip', cardIndex: 0 }, puzzle);
    const beforeDup = state;
    state = reduce(state, { type: 'flip', cardIndex: 0 }, puzzle);
    expect(state).toBe(beforeDup);
  });

  it('completes the game when all pairs are found', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '3x4' }); // 6 pairs
    let state = createInitialState();

    for (let p = 0; p < puzzle.pairs; p++) {
      const pairCards = puzzle.cards.filter((c) => c.pairId === p);
      state = reduce(state, { type: 'flip', cardIndex: pairCards[0].index, timestamp: 1000 + p * 1000 }, puzzle);
      state = reduce(state, { type: 'flip', cardIndex: pairCards[1].index, timestamp: 1500 + p * 1000 }, puzzle);
    }

    expect(state.isComplete).toBe(true);
    expect(state.matchedPairsCount).toBe(6);
    expect(state.completedAt).toBeGreaterThan(0);
    expect(state.durationMs).toBeGreaterThan(0);
  });
});

describe('Daily Flip - Scoring & Comparison', () => {
  it('calculates score with higher efficiency and fast duration', () => {
    const scorePerfect = calculateDailyFlipScore(8, 10, 8); // 8 moves, 10s
    expect(scorePerfect).toBeGreaterThan(700);

    const scoreSlow = calculateDailyFlipScore(8, 60, 16); // 16 moves, 60s
    expect(scoreSlow).toBeLessThan(scorePerfect);
  });

  it('assigns 1, 2, or 3 stars properly', () => {
    expect(starsForDailyFlipScore(750)).toBe(3);
    expect(starsForDailyFlipScore(350)).toBe(2);
    expect(starsForDailyFlipScore(100)).toBe(1);
  });

  it('compares duel results accurately', () => {
    const p1 = { score: 800, moves: 10, durationSeconds: 20 };
    const p2 = { score: 700, moves: 12, durationSeconds: 25 };
    expect(compareDailyFlipResults(p1, p2)).toBe(1);
    expect(compareDailyFlipResults(p2, p1)).toBe(-1);

    // Tie on score, fewer moves wins
    const p3 = { score: 700, moves: 11, durationSeconds: 30 };
    expect(compareDailyFlipResults(p3, p2)).toBe(1);
  });
});

describe('Daily Flip - Share Card & Adapter', () => {
  it('generates share text with spoiler-free color grid', () => {
    const puzzle = generateDailyFlipPuzzle({ date: '2026-11-17', size: '4x4' });
    let state = createInitialState();
    // Simulate game completion
    for (let p = 0; p < puzzle.pairs; p++) {
      const cards = puzzle.cards.filter((c) => c.pairId === p);
      state = reduce(state, { type: 'flip', cardIndex: cards[0].index, timestamp: 1000 }, puzzle);
      state = reduce(state, { type: 'flip', cardIndex: cards[1].index, timestamp: 2000 }, puzzle);
    }
    const score = scoreDailyFlipState(state, puzzle.pairs);
    const shareText = buildDailyFlipShareText({ puzzle, state, score });

    expect(shareText).toContain('Daily Flip 4x4');
    expect(shareText).toContain('https://play.gamepad.win/puzzles/daily-flip');
    expect(shareText).not.toContain('workers.dev');
    expect(shareText).toContain('🟩');
    expect(shareText.split('\n').filter((l) => l.includes('🟩')).length).toBe(4); // 4 rows
  });

  it('conforms to GameAdapter contract', () => {
    expect(DailyFlipAdapter.manifest.id).toBe('daily-flip');
    const puzzle = createDailyFlip('2026-11-17', '4x4');
    expect(puzzle.cards.length).toBe(16);

    const config = { date: '2026-11-17', size: '4x4' as const };
    let state = DailyFlipAdapter.createInitialState(config);
    expect(DailyFlipAdapter.isComplete(state)).toBe(false);

    const transition = DailyFlipAdapter.applyCommand(state, { type: 'flip', cardIndex: 0 }, config);
    expect(transition.accepted).toBe(true);
    expect(transition.state.faceUpCardIndices).toEqual([0]);
  });
});
