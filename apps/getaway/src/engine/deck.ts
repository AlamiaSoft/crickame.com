import type { Card, Rank, Suit } from './types.ts';

export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const HAND_SORT_SUIT_ORDER: Record<Suit, number> = {
  S: 0,
  H: 1,
  C: 2,
  D: 3,
};

export const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const SUIT_SYMBOL: Record<Suit, string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

export const SUIT_NAME: Record<Suit, string> = {
  S: 'Spades',
  H: 'Hearts',
  D: 'Diamonds',
  C: 'Clubs',
};

export const PLAYER_NAMES = [
  'You',
  'Aarav',
  'Priya',
  'Vikram',
  'Meera',
  'Rohan',
  'Ananya',
  'Kabir',
];

export const BOT_SEAT0_NAME = 'Zoya';

export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    default:
      return String(rank);
  }
}

export function cardLabel(card: Card): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${rankLabel(rank)}${suit}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export const FULL_DECK: readonly Card[] = createDeck();
export const CARD_BY_ID: ReadonlyMap<string, Card> = new Map(
  FULL_DECK.map((c) => [c.id, c])
);

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeck(rng: () => number = Math.random): Card[] {
  const deck = createDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function sortHand(hand: Card[]): Card[] {
  return [...hand].sort((a, b) => {
    const suitDiff = HAND_SORT_SUIT_ORDER[a.suit] - HAND_SORT_SUIT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return a.rank - b.rank;
  });
}
