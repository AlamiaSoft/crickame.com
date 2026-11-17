import { createRng, dailySeed } from '../../prng';
import { EMOJI_CATALOG } from './catalog';
import { BoardDimensions, BoardSize, Card, DailyFlipPuzzle } from './types';

export const BOARD_DIMENSIONS: Record<BoardSize, BoardDimensions> = {
  '3x4': { cols: 3, rows: 4, totalCards: 12, pairs: 6 },
  '4x4': { cols: 4, rows: 4, totalCards: 16, pairs: 8 },
  '4x5': { cols: 4, rows: 5, totalCards: 20, pairs: 10 },
  '5x6': { cols: 5, rows: 6, totalCards: 30, pairs: 15 },
  '6x6': { cols: 6, rows: 6, totalCards: 36, pairs: 18 },
};

export function parseBoardDimensions(size: BoardSize = '4x4'): BoardDimensions {
  return BOARD_DIMENSIONS[size] ?? BOARD_DIMENSIONS['4x4'];
}

export interface GenerateDailyFlipOptions {
  date?: string;
  seed?: string | number;
  size?: BoardSize;
}

export function generateDailyFlipPuzzle(options: GenerateDailyFlipOptions = {}): DailyFlipPuzzle {
  const size: BoardSize = options.size ?? '4x4';
  const dims = parseBoardDimensions(size);
  const date = options.date ?? new Date().toISOString().slice(0, 10);

  const seedString =
    options.seed !== undefined
      ? String(options.seed)
      : dailySeed('daily-flip', `${date}:${size}`);

  const rng = createRng(seedString);
  // Numeric seed representation
  const numericSeed = Math.abs(Math.floor(rng.next() * 2147483647));

  // Pick unique emojis from catalog
  const shuffledCatalog = rng.shuffle(EMOJI_CATALOG);
  const selectedSymbols = shuffledCatalog.slice(0, dims.pairs);

  // Generate pair list
  const unplacedCards: Array<{ pairId: number; symbol: string }> = [];
  for (let i = 0; i < dims.pairs; i++) {
    const sym = selectedSymbols[i] ?? '⭐';
    unplacedCards.push({ pairId: i, symbol: sym });
    unplacedCards.push({ pairId: i, symbol: sym });
  }

  // Shuffle card positions
  const shuffledCards = rng.shuffle(unplacedCards);

  const cards: Card[] = shuffledCards.map((c, index) => ({
    index,
    pairId: c.pairId,
    symbol: c.symbol,
  }));

  return {
    id: `daily-flip-${date}-${size}`,
    date,
    seed: numericSeed,
    size,
    cols: dims.cols,
    rows: dims.rows,
    pairs: dims.pairs,
    cards,
  };
}
