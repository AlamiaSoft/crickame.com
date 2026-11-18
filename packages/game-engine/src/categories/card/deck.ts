/**
 * GamePad Card Category Engine: Deck & Card Primitives (P9-03)
 * Provides standard/custom deck creation, Fisher-Yates PRNG shuffle, and hand management.
 */

import type { PlayingCard, CardSuit, CardRank } from '@crickiq/shared';

export const CARD_SUITS: readonly CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'] as const;

export const CARD_RANKS: readonly CardRank[] = [
  '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'
] as const;

export const DEFAULT_RANK_VALUES: Readonly<Record<CardRank, number>> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  'J': 11,
  'Q': 12,
  'K': 13,
  'A': 14
};

export interface DeckOptions {
  deckType?: 'standard_52' | 'cut_deck' | 'double_52';
  excludedRanks?: CardRank[];
  customValues?: Partial<Record<CardRank, number>>;
  idPrefix?: string;
}

/**
 * Creates a unique card identifier, e.g., 'S-A', 'H-10'.
 */
export function getCardId(suit: CardSuit, rank: CardRank, deckIndex = 0): string {
  const suitLetter = suit.charAt(0).toUpperCase();
  const baseId = `${suitLetter}-${rank}`;
  return deckIndex > 0 ? `${baseId}-${deckIndex}` : baseId;
}

/**
 * Builds a deck of cards according to the specified options.
 */
export function createDeck(options: DeckOptions = {}): PlayingCard[] {
  const {
    deckType = 'standard_52',
    excludedRanks = [],
    customValues = {},
    idPrefix = ''
  } = options;

  const copies = deckType === 'double_52' ? 2 : 1;
  const cards: PlayingCard[] = [];

  for (let copy = 0; copy < copies; copy++) {
    for (const suit of CARD_SUITS) {
      for (const rank of CARD_RANKS) {
        if (excludedRanks.includes(rank)) {
          continue;
        }

        const value = customValues[rank] ?? DEFAULT_RANK_VALUES[rank];
        const rawId = getCardId(suit, rank, copy);
        const id = idPrefix ? `${idPrefix}:${rawId}` : rawId;

        cards.push({
          id,
          suit,
          rank,
          value
        });
      }
    }
  }

  return cards;
}

/**
 * Mulberry32 32-bit PRNG generator for deterministic shuffling given a seed.
 */
function createMulberry32(seedStr: string): () => number {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }

  return function nextRandom(): number {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle algorithm.
 * If seed is provided, uses deterministic mulberry32 PRNG; otherwise uses Math.random.
 */
export function shuffleDeck(cards: readonly PlayingCard[], seed?: string | number): PlayingCard[] {
  const deck = [...cards];
  const rng = seed !== undefined ? createMulberry32(String(seed)) : Math.random;

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = temp;
  }

  return deck;
}

/**
 * Default suit ordering for sorting hands.
 */
export const DEFAULT_SUIT_ORDER: Record<CardSuit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3
};

export interface SortHandOptions {
  suitOrder?: Record<CardSuit, number>;
  ascending?: boolean;
}

/**
 * Sorts a player hand by suit and then by rank value.
 */
export function sortHand(hand: readonly PlayingCard[], options: SortHandOptions = {}): PlayingCard[] {
  const suitOrder = options.suitOrder ?? DEFAULT_SUIT_ORDER;
  const ascending = options.ascending ?? false;

  return [...hand].sort((a, b) => {
    const suitDiff = (suitOrder[a.suit] ?? 99) - (suitOrder[b.suit] ?? 99);
    if (suitDiff !== 0) {
      return suitDiff;
    }
    return ascending ? a.value - b.value : b.value - a.value;
  });
}

/**
 * Removes a specific card by its ID from a player hand.
 * Returns { newHand, removedCard } or null if not found.
 */
export function removeCardFromHand(
  hand: readonly PlayingCard[],
  cardId: string
): { newHand: PlayingCard[]; removedCard: PlayingCard } | null {
  const index = hand.findIndex((c) => c.id === cardId);
  if (index === -1) {
    return null;
  }
  const removedCard = hand[index]!;
  const newHand = [...hand.slice(0, index), ...hand.slice(index + 1)];
  return { newHand, removedCard };
}
