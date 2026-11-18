import { describe, it, expect } from 'vitest';
import {
  createDeck,
  shuffleDeck,
  sortHand,
  removeCardFromHand,
  dealRoundRobin,
  dealBatch,
  getNextSeat,
  evaluateTrickWinner,
  create2v2Teams,
  awardTrickToTeam,
  validateCardPlay,
  getLegalCards,
  maskCardStateForSeat,
  CardCategoryEngine
} from '../src/categories/card';
import type { PlayingCard, CardTrick, CardGameEngineState } from '@crickiq/shared';

describe('Card Category Engine: Primitives & Mechanics (P9-03 - P9-05)', () => {
  describe('Deck, Card, Hand, Rank & Suit Primitives (P9-03)', () => {
    it('creates standard 52-card deck correctly', () => {
      const deck = createDeck();
      expect(deck).toHaveLength(52);

      const spades = deck.filter((c) => c.suit === 'spades');
      const hearts = deck.filter((c) => c.suit === 'hearts');
      const diamonds = deck.filter((c) => c.suit === 'diamonds');
      const clubs = deck.filter((c) => c.suit === 'clubs');

      expect(spades).toHaveLength(13);
      expect(hearts).toHaveLength(13);
      expect(diamonds).toHaveLength(13);
      expect(clubs).toHaveLength(13);

      const aceOfSpades = deck.find((c) => c.id === 'S-A');
      expect(aceOfSpades).toBeDefined();
      expect(aceOfSpades?.value).toBe(14);
    });

    it('creates cut decks with excluded ranks', () => {
      const deck = createDeck({ excludedRanks: ['2', '3', '4', '5', '6'] });
      // 52 - (5 * 4) = 32 cards (standard 7-up deck)
      expect(deck).toHaveLength(32);
      expect(deck.some((c) => ['2', '3', '4', '5', '6'].includes(c.rank))).toBe(false);
    });

    it('shuffles deterministically with a seed', () => {
      const deck1 = createDeck();
      const deck2 = createDeck();

      const shuffled1 = shuffleDeck(deck1, 'gamepad-seed-42');
      const shuffled2 = shuffleDeck(deck2, 'gamepad-seed-42');
      const shuffledDiff = shuffleDeck(deck1, 'different-seed');

      expect(shuffled1.map((c) => c.id)).toEqual(shuffled2.map((c) => c.id));
      expect(shuffled1.map((c) => c.id)).not.toEqual(shuffledDiff.map((c) => c.id));
    });

    it('sorts hands by suit and rank order', () => {
      const hand: PlayingCard[] = [
        { id: 'H-5', suit: 'hearts', rank: '5', value: 5 },
        { id: 'S-A', suit: 'spades', rank: 'A', value: 14 },
        { id: 'D-K', suit: 'diamonds', rank: 'K', value: 13 },
        { id: 'S-10', suit: 'spades', rank: '10', value: 10 }
      ];

      const sortedDesc = sortHand(hand);
      expect(sortedDesc[0].id).toBe('S-A');
      expect(sortedDesc[1].id).toBe('S-10');
      expect(sortedDesc[2].id).toBe('H-5');
      expect(sortedDesc[3].id).toBe('D-K');
    });

    it('removes card from hand by id', () => {
      const hand: PlayingCard[] = [
        { id: 'S-A', suit: 'spades', rank: 'A', value: 14 },
        { id: 'H-10', suit: 'hearts', rank: '10', value: 10 }
      ];

      const res = removeCardFromHand(hand, 'S-A');
      expect(res).not.toBeNull();
      expect(res?.removedCard.id).toBe('S-A');
      expect(res?.newHand).toHaveLength(1);
      expect(res?.newHand[0].id).toBe('H-10');

      const notFound = removeCardFromHand(hand, 'D-2');
      expect(notFound).toBeNull();
    });
  });

  describe('Dealing, Turn Order, Trick/Round & Teams (P9-04)', () => {
    it('deals round-robin evenly across 4 players', () => {
      const deck = createDeck();
      const { hands, remainingDeck } = dealRoundRobin(deck, [0, 1, 2, 3], 13);

      expect(Object.keys(hands)).toHaveLength(4);
      expect(hands[0]).toHaveLength(13);
      expect(hands[1]).toHaveLength(13);
      expect(hands[2]).toHaveLength(13);
      expect(hands[3]).toHaveLength(13);
      expect(remainingDeck).toHaveLength(0);
    });

    it('deals in batches (e.g. 5-4-4 Court Piece style)', () => {
      const deck = createDeck();
      const { hands, remainingDeck } = dealBatch(deck, [0, 1, 2, 3], [5, 4, 4]);

      expect(hands[0]).toHaveLength(13);
      expect(hands[1]).toHaveLength(13);
      expect(hands[2]).toHaveLength(13);
      expect(hands[3]).toHaveLength(13);
      expect(remainingDeck).toHaveLength(0);
    });

    it('progresses seat turns clockwise and counter-clockwise, skipping cleared seats', () => {
      expect(getNextSeat({ currentSeat: 0, totalSeats: 4, direction: 'clockwise' })).toBe(1);
      expect(getNextSeat({ currentSeat: 3, totalSeats: 4, direction: 'clockwise' })).toBe(0);
      expect(getNextSeat({ currentSeat: 0, totalSeats: 4, direction: 'counter_clockwise' })).toBe(3);

      // Skipping seat 1 if inactive
      const nextActive = getNextSeat({
        currentSeat: 0,
        totalSeats: 4,
        direction: 'clockwise',
        activeSeats: [0, 2, 3]
      });
      expect(nextActive).toBe(2);
    });

    it('evaluates trick winner correctly with lead suit and trumps', () => {
      const trick: CardTrick = {
        trickNumber: 1,
        leadSuit: 'hearts',
        cards: [
          { seatIndex: 0, card: { id: 'H-9', suit: 'hearts', rank: '9', value: 9 }, playedAt: 1 },
          { seatIndex: 1, card: { id: 'H-K', suit: 'hearts', rank: 'K', value: 13 }, playedAt: 2 },
          { seatIndex: 2, card: { id: 'D-A', suit: 'diamonds', rank: 'A', value: 14 }, playedAt: 3 }, // Off-suit without trump
          { seatIndex: 3, card: { id: 'H-10', suit: 'hearts', rank: '10', value: 10 }, playedAt: 4 }
        ],
        isCompleted: false
      };

      // Without trump, Seat 1 (H-K) wins because D-A is off-suit
      const resWithoutTrump = evaluateTrickWinner(trick);
      expect(resWithoutTrump?.winnerSeatIndex).toBe(1);
      expect(resWithoutTrump?.winningCard.id).toBe('H-K');

      // With diamonds as trump, Seat 2 (D-A) cuts and wins
      const resWithTrump = evaluateTrickWinner(trick, 'diamonds');
      expect(resWithTrump?.winnerSeatIndex).toBe(2);
      expect(resWithTrump?.winningCard.id).toBe('D-A');
    });

    it('manages 2v2 partner teams and trick awards', () => {
      const teams = create2v2Teams('North-South', 'East-West');
      expect(teams[0].seatIndices).toEqual([0, 2]);
      expect(teams[1].seatIndices).toEqual([1, 3]);

      const updated = awardTrickToTeam(teams, 2);
      expect(updated[0].tricksWon).toBe(1);
      expect(updated[1].tricksWon).toBe(0);
    });
  });

  describe('Hidden Information Secrecy & Legal Moves (P9-05)', () => {
    it('masks opponent hands while preserving own cards', () => {
      const state: CardGameEngineState = {
        deck: [],
        hands: {
          0: [{ id: 'S-A', suit: 'spades', rank: 'A', value: 14 }],
          1: [
            { id: 'H-K', suit: 'hearts', rank: 'K', value: 13 },
            { id: 'D-10', suit: 'diamonds', rank: '10', value: 10 }
          ],
          2: [{ id: 'C-2', suit: 'clubs', rank: '2', value: 2 }]
        },
        currentTrick: { trickNumber: 1, cards: [], isCompleted: false },
        trickHistory: [],
        leadSeatIndex: 0,
        activeSeatIndex: 0
      };

      const maskedFor0 = maskCardStateForSeat(state, 0);
      expect(maskedFor0.mySeatIndex).toBe(0);
      expect(maskedFor0.myHand).toHaveLength(1);
      expect(maskedFor0.myHand[0].id).toBe('S-A');

      // Opponents card details must NOT be present in masked view!
      expect(maskedFor0.opponents).toEqual([
        { seatIndex: 1, cardCount: 2 },
        { seatIndex: 2, cardCount: 1 }
      ]);
      expect((maskedFor0 as any).hands).toBeUndefined();
    });

    it('enforces suit-following invariants during move validation', () => {
      const hand: PlayingCard[] = [
        { id: 'S-A', suit: 'spades', rank: 'A', value: 14 },
        { id: 'H-10', suit: 'hearts', rank: '10', value: 10 }
      ];

      const currentTrick: CardTrick = {
        trickNumber: 1,
        leadSuit: 'spades',
        cards: [{ seatIndex: 0, card: { id: 'S-7', suit: 'spades', rank: '7', value: 7 }, playedAt: 1 }],
        isCompleted: false
      };

      // Playing heart when holding spade must be rejected
      const invalidMove = validateCardPlay({
        actorSeatIndex: 1,
        activeSeatIndex: 1,
        hand,
        cardToPlay: hand[1], // H-10
        currentTrick
      });
      expect(invalidMove.valid).toBe(false);
      expect(invalidMove.code).toBe('ERR_MUST_FOLLOW_SUIT');

      // Playing spade is valid
      const validMove = validateCardPlay({
        actorSeatIndex: 1,
        activeSeatIndex: 1,
        hand,
        cardToPlay: hand[0], // S-A
        currentTrick
      });
      expect(validMove.valid).toBe(true);
    });

    it('calculates legal cards accurately', () => {
      const hand: PlayingCard[] = [
        { id: 'S-A', suit: 'spades', rank: 'A', value: 14 },
        { id: 'H-10', suit: 'hearts', rank: '10', value: 10 }
      ];

      const legalSpades = getLegalCards(hand, 'spades');
      expect(legalSpades).toHaveLength(1);
      expect(legalSpades[0].id).toBe('S-A');

      // Void in clubs: any card is legal
      const legalVoid = getLegalCards(hand, 'clubs');
      expect(legalVoid).toHaveLength(2);
    });
  });

  describe('CardCategoryEngine Full Lifecycle & Reduction', () => {
    it('initializes state, executes trick, and advances turns', () => {
      const engine = new CardCategoryEngine();
      const state = engine.createInitialState({ playerCount: 4, seed: 'test-seed' });

      expect(state.activeSeatIndex).toBe(0);
      expect(Object.keys(state.hands)).toHaveLength(4);

      const p0Hand = state.hands[0];
      const cardToPlay = p0Hand[0];

      // Validate command
      const val = engine.validateCommand(state, { type: 'PLAY_CARD', cardId: cardToPlay.id }, 0);
      expect(val.valid).toBe(true);

      // Reduce command
      const { nextState, events } = engine.reduce(
        state,
        { type: 'PLAY_CARD', cardId: cardToPlay.id },
        0
      );

      expect(events).toHaveLength(1);
      expect(events[0].type).toBe('CARD_PLAYED');
      expect(nextState.hands[0]).toHaveLength(p0Hand.length - 1);
      expect(nextState.currentTrick.cards).toHaveLength(1);
      expect(nextState.activeSeatIndex).toBe(1);
    });
  });
});
