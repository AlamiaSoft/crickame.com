import { describe, it, expect } from 'vitest';
import type { PlayingCard } from '@crickiq/shared';
import type { GameManifest } from '../src/contracts';
import { createCardGameAdapter } from '../src/categories/card/card-game-template';
import { CardCategoryEngine } from '../src/categories/card/card-engine';

describe('Card Game Template & Acceptance Suite (P11-01)', () => {
  const testManifest: GameManifest = {
    id: 'bhaabi-dhola-test',
    slug: 'bhaabi-dhola-test',
    name: 'Bhaabi Dhola Acceptance Test',
    description: 'Bhaabi test description',
    category: 'cards',
    version: '1.0.0',
    contractVersion: 1,
    status: 'active',
    mode: 'multiplayer',
    audience: 'general',
    difficulty: ['easy'],
    estimatedMinutes: 5
  };

  const adapter = createCardGameAdapter({
    manifest: testManifest,
    engine: new CardCategoryEngine()
  });

  describe('Manifest & Player Configuration Invariants', () => {
    it('declares compliance with GameAdapter Contract v1 and cards category', () => {
      expect(adapter.manifest.category).toBe('cards');
      expect(adapter.manifest.contractVersion).toBe(1);
    });

    it('distributes 52-card deck evenly across 4 players (13 cards each)', () => {
      const state = adapter.createInitialState({
        playerCount: 4,
        seed: 'test-seed-4p'
      });

      expect(Object.keys(state.hands)).toHaveLength(4);
      expect(state.hands[0]).toHaveLength(13);
      expect(state.hands[1]).toHaveLength(13);
      expect(state.hands[2]).toHaveLength(13);
      expect(state.hands[3]).toHaveLength(13);
      expect(state.deck).toHaveLength(0);
    });

    it('distributes cards for 3-player configuration', () => {
      const state = adapter.createInitialState({
        playerCount: 3,
        cardsPerPlayer: 17,
        seed: 'test-seed-3p'
      });

      expect(Object.keys(state.hands)).toHaveLength(3);
      expect(state.hands[0]).toHaveLength(17);
      expect(state.hands[1]).toHaveLength(17);
      expect(state.hands[2]).toHaveLength(17);
    });
  });

  describe('Secrecy Projection Invariant', () => {
    it('masks opponents cards, exposing only own hand and opponent counts', () => {
      const state = adapter.createInitialState({
        playerCount: 4,
        seed: 'secrecy-seed'
      });

      const maskedForSeat1 = adapter.toPublicState(state, 1);
      expect(maskedForSeat1.mySeatIndex).toBe(1);
      expect(maskedForSeat1.myHand).toEqual(state.hands[1]);

      // Opponents should not reveal cards
      expect(maskedForSeat1.opponents).toHaveLength(3);
      maskedForSeat1.opponents.forEach((opp) => {
        expect(opp.cardCount).toBe(13);
        expect((opp as any).hand).toBeUndefined();
      });
    });
  });

  describe('Trick Progression & Turn Mechanics', () => {
    it('allows active player to lead and advances active seat clockwise', () => {
      const state = adapter.createInitialState({
        playerCount: 4,
        seed: 'play-seed'
      });

      // Player 0 plays first card
      const leadCard = state.hands[0]![0]!;
      const transition = adapter.applyCommand(
        state,
        { type: 'PLAY_CARD', cardId: leadCard.id },
        { playerCount: 4 },
        { seatIndex: 0 } as any
      );

      expect(transition.state.hands[0]).toHaveLength(12);
      expect(transition.state.currentTrick.cards).toHaveLength(1);
      expect(transition.state.currentTrick.leadSuit).toBe(leadCard.suit);
      expect(transition.state.activeSeatIndex).toBe(1);
      expect(transition.accepted).toBe(true);
    });

    it('rejects playing a card not in player hand', () => {
      const state = adapter.createInitialState({
        playerCount: 4,
        seed: 'play-seed'
      });

      expect(() => {
        adapter.applyCommand(
          state,
          { type: 'PLAY_CARD', cardId: 'NON_EXISTENT_CARD' },
          { playerCount: 4 },
          { seatIndex: 0 } as any
        );
      }).toThrow(/not in player's hand/i);
    });
  });

  describe('Completion & Standing Evaluation', () => {
    it('evaluates incomplete match when players still hold cards', () => {
      const state = adapter.createInitialState({ playerCount: 4 });
      const comp = adapter.validateCompletion(state, { playerCount: 4 });
      expect(comp.valid).toBe(false);

      const score = adapter.evaluateScore(state);
      expect(score.isComplete).toBe(false);
      expect(score.bhaabiSeatIndex).toBeUndefined();
    });

    it('evaluates match completion and identifies Bhaabi when only 1 player remains', () => {
      const spade2: PlayingCard = { id: 'S-2', suit: 'spades', rank: '2', value: 2 };
      const finishedState = {
        deck: [],
        hands: {
          0: [], // Cleared
          1: [], // Cleared
          2: [spade2], // BHAABI! Still has 1 card
          3: [] // Cleared
        },
        currentTrick: { trickNumber: 13, cards: [], isCompleted: true },
        trickHistory: [],
        leadSeatIndex: 2,
        activeSeatIndex: 2
      };

      const comp = adapter.validateCompletion(finishedState, { playerCount: 4 });
      expect(comp.valid).toBe(true);

      const score = adapter.evaluateScore(finishedState);
      expect(score.isComplete).toBe(true);
      expect(score.bhaabiSeatIndex).toBe(2);
      expect(score.clearedSeats).toEqual([0, 1, 3]);
    });
  });
});
