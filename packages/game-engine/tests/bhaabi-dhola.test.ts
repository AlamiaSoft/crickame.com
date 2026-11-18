import { describe, it, expect } from 'vitest';
import type { PlayingCard } from '@crickiq/shared';
import {
  BhaabiAdapter,
  BHAABI_MANIFEST,
  createInitialBhaabiState,
  applyBhaabiCommand,
  validateBhaabiConfig,
  toPublicBhaabiChallenge
} from '../src/games/bhaabi';
import { BhaabiBotStrategy } from '../src/ai';

describe('Bhaabi Dhola Rules, State Machine & Seating Validation (P11-03, P11-04)', () => {
  describe('Game Manifest & Configuration Validation (P11-04)', () => {
    it('declares compliant Bhaabi manifest metadata', () => {
      expect(BHAABI_MANIFEST.id).toBe('bhaabi-dhola');
      expect(BHAABI_MANIFEST.category).toBe('cards');
      expect(BHAABI_MANIFEST.minPlayers).toBe(3);
      expect(BHAABI_MANIFEST.maxPlayers).toBe(6);
      expect(BHAABI_MANIFEST.defaultSeats).toBe(4);
    });

    it('accepts player counts between 3 and 6', () => {
      expect(validateBhaabiConfig({ playerCount: 3 }).valid).toBe(true);
      expect(validateBhaabiConfig({ playerCount: 4 }).valid).toBe(true);
      expect(validateBhaabiConfig({ playerCount: 5 }).valid).toBe(true);
      expect(validateBhaabiConfig({ playerCount: 6 }).valid).toBe(true);
    });

    it('rejects player counts outside 3 to 6 or non-integers', () => {
      const tooLow = validateBhaabiConfig({ playerCount: 2 });
      expect(tooLow.valid).toBe(false);
      expect(tooLow.code).toBe('ERR_PLAYER_COUNT_OUT_OF_RANGE');

      const tooHigh = validateBhaabiConfig({ playerCount: 7 });
      expect(tooHigh.valid).toBe(false);
      expect(tooHigh.code).toBe('ERR_PLAYER_COUNT_OUT_OF_RANGE');

      const nonInt = validateBhaabiConfig({ playerCount: 4.5 });
      expect(nonInt.valid).toBe(false);
      expect(nonInt.code).toBe('ERR_INVALID_PLAYER_COUNT');
    });
  });

  describe('Initial State & Ace of Spades Invariant (P11-03)', () => {
    it('deals 13 cards to 4 players and identifies the Ace of Spades (♠A) holder as lead', () => {
      const state = createInitialBhaabiState({
        playerCount: 4,
        seed: 'bhaabi-canonical-deal'
      });

      expect(Object.keys(state.hands)).toHaveLength(4);
      expect(state.hands[0]).toHaveLength(13);
      expect(state.hands[1]).toHaveLength(13);
      expect(state.hands[2]).toHaveLength(13);
      expect(state.hands[3]).toHaveLength(13);

      // Verify that the lead seat index holds the Ace of Spades
      const leadSeat = state.leadSeatIndex;
      expect(state.activeSeatIndex).toBe(leadSeat);
      expect(state.hands[leadSeat]?.some((c) => c.id === 'S-A')).toBe(true);
      expect(state.openingTrickPending).toBe(true);
    });

    it('enforces leading with Ace of Spades on opening trick', () => {
      const state = createInitialBhaabiState({
        playerCount: 4,
        seed: 'bhaabi-lead-check'
      });

      const leadSeat = state.leadSeatIndex;
      const nonAceCard = state.hands[leadSeat]?.find((c) => c.id !== 'S-A')!;

      // Trying to play a non-Ace on opening lead must fail
      expect(() => {
        applyBhaabiCommand(
          state,
          { type: 'PLAY_CARD', cardId: nonAceCard.id },
          { playerCount: 4 },
          leadSeat
        );
      }).toThrowError(/Ace of Spades/i);

      // Playing Ace of Spades succeeds
      const result = applyBhaabiCommand(
        state,
        { type: 'PLAY_CARD', cardId: 'S-A' },
        { playerCount: 4 },
        leadSeat
      );

      expect(result.nextState.currentTrick.cards).toHaveLength(1);
      expect(result.nextState.currentTrick.cards[0]?.card.id).toBe('S-A');
    });
  });

  describe('Turn Order & Suit-Following Invariants', () => {
    it('prevents acting out of turn', () => {
      const state = createInitialBhaabiState({ playerCount: 4, seed: 'turn-seed' });
      const inactiveSeat = (state.activeSeatIndex + 1) % 4;
      const card = state.hands[inactiveSeat]![0]!;

      expect(() => {
        applyBhaabiCommand(
          state,
          { type: 'PLAY_CARD', cardId: card.id },
          { playerCount: 4 },
          inactiveSeat
        );
      }).toThrowError(/It is seat/i);
    });

    it('enforces following suit when player holds the lead suit', () => {
      // Create artificial trick where hearts was led
      const heartAce: PlayingCard = { id: 'H-A', suit: 'hearts', rank: 'A', value: 14 };
      const heart2: PlayingCard = { id: 'H-2', suit: 'hearts', rank: '2', value: 2 };
      const clubKing: PlayingCard = { id: 'C-K', suit: 'clubs', rank: 'K', value: 13 };

      const state = {
        hands: {
          0: [heartAce],
          1: [heart2, clubKing], // Holds both hearts and clubs
          2: [],
          3: []
        },
        currentTrick: {
          trickNumber: 2,
          leadSuit: 'hearts' as const,
          cards: [{ seatIndex: 0, card: heartAce, playedAt: Date.now() }],
          isCompleted: false
        },
        trickHistory: [],
        leadSeatIndex: 0,
        activeSeatIndex: 1,
        clearedPlayers: [2, 3],
        openingTrickPending: false,
        turnCount: 1,
        isGameOver: false
      };

      // Player 1 tries to play C-K (off-suit) while holding H-2 -> must throw revoking error
      expect(() => {
        applyBhaabiCommand(
          state,
          { type: 'PLAY_CARD', cardId: 'C-K' },
          { playerCount: 4 },
          1
        );
      }).toThrowError(/Must follow suit/i);

      // Playing H-2 succeeds and completes trick between the 2 remaining active players
      const result = applyBhaabiCommand(
        state,
        { type: 'PLAY_CARD', cardId: 'H-2' },
        { playerCount: 4 },
        1
      );
      expect(result.nextState.trickHistory).toHaveLength(1);
      expect(result.nextState.trickHistory[0]?.cards).toHaveLength(2);
      expect(result.events.some((e) => e.type === 'TRICK_COMPLETED')).toBe(true);
    });
  });

  describe('Thoka / Dhola Penalty Execution (P11-03)', () => {
    it('triggers Thoka when void in lead suit, penalizing highest lead suit player', () => {
      const spade10: PlayingCard = { id: 'S-10', suit: 'spades', rank: '10', value: 10 };
      const spadeKing: PlayingCard = { id: 'S-K', suit: 'spades', rank: 'K', value: 13 };
      const diamondAce: PlayingCard = { id: 'D-A', suit: 'diamonds', rank: 'A', value: 14 };

      // Seat 0 played S-10, Seat 1 played S-K (highest spade)
      // Seat 2 holds NO spades, only D-A. Seat 2 plays D-A -> THOKA!
      const state = {
        hands: {
          0: [],
          1: [{ id: 'C-2', suit: 'clubs' as const, rank: '2' as const, value: 2 }],
          2: [diamondAce],
          3: []
        },
        currentTrick: {
          trickNumber: 3,
          leadSuit: 'spades' as const,
          cards: [
            { seatIndex: 0, card: spade10, playedAt: Date.now() },
            { seatIndex: 1, card: spadeKing, playedAt: Date.now() }
          ],
          isCompleted: false
        },
        trickHistory: [],
        leadSeatIndex: 0,
        activeSeatIndex: 2,
        clearedPlayers: [],
        openingTrickPending: false,
        turnCount: 2,
        isGameOver: false
      };

      const result = applyBhaabiCommand(
        state,
        { type: 'PLAY_CARD', cardId: 'D-A' },
        { playerCount: 4 },
        2
      );

      // Thoka event emitted
      const thokaEvent = result.events.find((e) => e.type === 'THOKA_TRIGGERED') as any;
      expect(thokaEvent).toBeDefined();
      expect(thokaEvent.penaltySeatIndex).toBe(1); // Seat 1 had S-K (highest spade)
      expect(thokaEvent.thokaSeatIndex).toBe(2);
      expect(thokaEvent.cardsCount).toBe(3); // S-10, S-K, D-A

      // Seat 1 picks up all 3 cards in the trick
      expect(result.nextState.hands[1]).toHaveLength(4); // 1 original + 3 picked up

      // Seat 2 shed their card and cleared!
      expect(result.nextState.hands[2]).toHaveLength(0);
      expect(result.nextState.clearedPlayers).toContain(2);

      // Next lead is awarded to the player who was hit by the Thoka (penalty recipient Seat 1)
      expect(result.nextState.leadSeatIndex).toBe(1);
      expect(result.nextState.activeSeatIndex).toBe(1);
      expect(result.nextState.currentTrick.cards).toHaveLength(0);
    });
  });

  describe('Game Over & Bhaabi Designation', () => {
    it('declares the last remaining player with cards as the Bhaabi', () => {
      const spadeKing: PlayingCard = { id: 'S-K', suit: 'spades', rank: 'K', value: 13 };
      const spadeAce: PlayingCard = { id: 'S-A', suit: 'spades', rank: 'A', value: 14 };
      const diamond2: PlayingCard = { id: 'D-2', suit: 'diamonds', rank: '2', value: 2 };

      // Seat 0 plays their last card (S-A) in a 2-player endgame (Seat 1 still has S-K and D-2)
      const state = {
        hands: {
          0: [spadeAce],
          1: [spadeKing, diamond2],
          2: [],
          3: []
        },
        currentTrick: {
          trickNumber: 12,
          cards: [],
          isCompleted: false
        },
        trickHistory: [],
        leadSeatIndex: 0,
        activeSeatIndex: 0,
        clearedPlayers: [2, 3],
        openingTrickPending: false,
        turnCount: 24,
        isGameOver: false
      };

      // Seat 0 plays S-A
      const r1 = applyBhaabiCommand(
        state,
        { type: 'PLAY_CARD', cardId: 'S-A' },
        { playerCount: 4 },
        0
      );

      // Seat 1 plays S-K to complete trick
      const r2 = applyBhaabiCommand(
        r1.nextState,
        { type: 'PLAY_CARD', cardId: 'S-K' },
        { playerCount: 4 },
        1
      );

      // Seat 0 now has 0 cards and is safe
      expect(r2.nextState.hands[0]).toHaveLength(0);
      expect(r2.nextState.clearedPlayers).toContain(0);

      // Seat 1 is the last player with cards -> Bhaabi!
      expect(r2.nextState.isGameOver).toBe(true);
      expect(r2.nextState.bhaabiSeatIndex).toBe(1);

      const bhaabiEvent = r2.events.find((e) => e.type === 'BHAABI_DECLARED') as any;
      expect(bhaabiEvent).toBeDefined();
      expect(bhaabiEvent.bhaabiSeatIndex).toBe(1);
    });

    it('skips cleared players in trick flow and never sets a cleared player as activeSeatIndex or leadSeatIndex', () => {
      const spade10: PlayingCard = { id: 'S-10', suit: 'spades', rank: '10', value: 10 };
      const spadeJack: PlayingCard = { id: 'S-J', suit: 'spades', rank: 'J', value: 11 };
      const spadeQueen: PlayingCard = { id: 'S-Q', suit: 'spades', rank: 'Q', value: 12 };
      const heart2: PlayingCard = { id: 'H-2', suit: 'hearts', rank: '2', value: 2 };
      const heart3: PlayingCard = { id: 'H-3', suit: 'hearts', rank: '3', value: 3 };

      // Seat 0 has 1 card (S-10), Seat 1 has 2 cards, Seat 2 has 2 cards, Seat 3 already cleared!
      const state = {
        hands: {
          0: [spade10],
          1: [spadeJack, heart2],
          2: [spadeQueen, heart3],
          3: []
        },
        currentTrick: {
          trickNumber: 5,
          cards: [],
          isCompleted: false
        },
        trickHistory: [],
        leadSeatIndex: 0,
        activeSeatIndex: 0,
        clearedPlayers: [3],
        openingTrickPending: false,
        turnCount: 15,
        isGameOver: false
      };

      // Seat 0 plays S-10 (their last card)
      const r1 = applyBhaabiCommand(state, { type: 'PLAY_CARD', cardId: 'S-10' }, { playerCount: 4 }, 0);
      expect(r1.nextState.hands[0]).toHaveLength(0);
      expect(r1.nextState.activeSeatIndex).toBe(1); // Advances to Seat 1

      // Seat 1 plays S-J
      const r2 = applyBhaabiCommand(r1.nextState, { type: 'PLAY_CARD', cardId: 'S-J' }, { playerCount: 4 }, 1);
      expect(r2.nextState.activeSeatIndex).toBe(2); // Advances to Seat 2 (skips Seat 3 because cleared)

      // Seat 2 plays S-Q (Senior card: completes trick among the 3 active players!)
      const r3 = applyBhaabiCommand(r2.nextState, { type: 'PLAY_CARD', cardId: 'S-Q' }, { playerCount: 4 }, 2);
      expect(r3.nextState.currentTrick.cards).toHaveLength(0); // Trick completed!

      // Seat 0 is now officially in clearedPlayers
      expect(r3.nextState.clearedPlayers).toContain(0);
      expect(r3.nextState.clearedPlayers).toContain(3);

      // Seat 2 won the trick with S-Q, so Seat 2 leads next trick
      expect(r3.nextState.leadSeatIndex).toBe(2);
      expect(r3.nextState.activeSeatIndex).toBe(2);

      // Seat 2 leads H-3 in next trick
      const r4 = applyBhaabiCommand(r3.nextState, { type: 'PLAY_CARD', cardId: 'H-3' }, { playerCount: 4 }, 2);
      // Next seat MUST skip Seat 3 (cleared) and Seat 0 (cleared), so it MUST land on Seat 1!
      expect(r4.nextState.activeSeatIndex).toBe(1);
    });
  });

  describe('Secrecy & Public Challenge Projection', () => {
    it('projects private hand for active seat and masks opponents', () => {
      const state = createInitialBhaabiState({ playerCount: 4, seed: 'secrecy-test' });
      const pub = toPublicBhaabiChallenge(state, 2);

      expect(pub.mySeatIndex).toBe(2);
      expect(pub.myHand).toEqual(state.hands[2]);
      expect(pub.opponents).toHaveLength(3);
      pub.opponents.forEach((opp) => {
        expect(opp.cardCount).toBe(13);
        expect((opp as any).hand).toBeUndefined();
      });
    });
  });

  describe('BhaabiAdapter Integration', () => {
    it('integrates with GameAdapter Contract v1 APIs', () => {
      const state = BhaabiAdapter.createInitialState({ playerCount: 4, seed: 'adapter-seed' });
      expect(state).toBeDefined();

      const leadSeat = state.leadSeatIndex;
      const transition = BhaabiAdapter.applyCommand(
        state,
        { type: 'PLAY_CARD', cardId: 'S-A' },
        { playerCount: 4 },
        { seatIndex: leadSeat } as any
      );

      expect(transition.state.currentTrick.cards).toHaveLength(1);
      expect(transition.accepted).toBe(true);

      const score = BhaabiAdapter.calculateScore(
        transition.state,
        { playerCount: 4 },
        { seatIndex: leadSeat } as any
      );
      expect(score).toBeGreaterThan(0);
    });
  });

  describe('Bhaabi Bot Strategy & Difficulty Tiers (P11-06)', () => {
    const botStrategy = new BhaabiBotStrategy();

    it('mandates Ace of Spades (♠A) lead on opening trick', () => {
      const spadeAce: PlayingCard = { id: 'S-A', suit: 'spades', rank: 'A', value: 14 };
      const spade2: PlayingCard = { id: 'S-2', suit: 'spades', rank: '2', value: 2 };
      const state = {
        hands: { 0: [spade2, spadeAce] },
        currentTrick: { trickNumber: 1, cards: [], isCompleted: false },
        openingTrickPending: true
      };

      const decision = botStrategy.decideMove({
        matchId: 'm-bot',
        seatIndex: 0,
        botPlayerId: 'b1',
        botName: 'Bot Ace',
        difficulty: 'expert',
        state
      });

      expect(decision.command.cardId).toBe('S-A');
      expect(decision.rationale).toContain('Mandatory opening trick lead');
    });

    it('dumps highest rank liability on Thoka hit', () => {
      const heartKing: PlayingCard = { id: 'H-K', suit: 'hearts', rank: 'K', value: 13 };
      const diamondAce: PlayingCard = { id: 'D-A', suit: 'diamonds', rank: 'A', value: 14 };
      const spade2: PlayingCard = { id: 'S-2', suit: 'spades', rank: '2', value: 2 };

      // Trick is spades, bot holds H-K and D-A (void in spades)
      const state = {
        hands: { 0: [heartKing, diamondAce] },
        currentTrick: {
          trickNumber: 2,
          leadSuit: 'spades',
          cards: [{ seatIndex: 1, card: spade2, playedAt: Date.now() }],
          isCompleted: false
        },
        openingTrickPending: false
      };

      const decision = botStrategy.decideMove({
        matchId: 'm-bot',
        seatIndex: 0,
        botPlayerId: 'b1',
        botName: 'Bot Thoka',
        difficulty: 'expert',
        state
      });

      // Must shed D-A (value 14) over H-K (value 13)
      expect(decision.command.cardId).toBe('D-A');
      expect(decision.rationale).toContain('Thoka hit');
    });

    it('leads with lowest card in short suit to void quickly in expert tier', () => {
      // 1 spade (short suit), 3 clubs
      const spade3: PlayingCard = { id: 'S-3', suit: 'spades', rank: '3', value: 3 };
      const club4: PlayingCard = { id: 'C-4', suit: 'clubs', rank: '4', value: 4 };
      const club5: PlayingCard = { id: 'C-5', suit: 'clubs', rank: '5', value: 5 };
      const club6: PlayingCard = { id: 'C-6', suit: 'clubs', rank: '6', value: 6 };

      const state = {
        hands: { 0: [spade3, club4, club5, club6] },
        currentTrick: { trickNumber: 2, cards: [], isCompleted: false },
        openingTrickPending: false
      };

      const decision = botStrategy.decideMove({
        matchId: 'm-bot',
        seatIndex: 0,
        botPlayerId: 'b1',
        botName: 'Bot Expert',
        difficulty: 'expert',
        state
      });

      // Leading S-3 voids spades completely in 1 move!
      expect(decision.command.cardId).toBe('S-3');
      expect(decision.rationale).toContain('clearing short suit');
    });
  });
});
