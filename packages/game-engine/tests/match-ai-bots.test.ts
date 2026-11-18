import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { CardGameEngineState, PuzzleEngineState, PlayingCard } from '@crickiq/shared';
import { BotParticipant } from '../src/ai/bot-interface';
import { CardBotStrategy, PuzzleBotStrategy } from '../src/ai/bot-strategies';
import { BotTurnScheduler } from '../src/ai/bot-scheduler';

describe('Match AI Players & Decision Strategies (P10-07, P10-08, P10-09)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const spadeAce: PlayingCard = { id: 'S-A', suit: 'spades', rank: 'A', value: 14 };
  const spadeKing: PlayingCard = { id: 'S-K', suit: 'spades', rank: 'K', value: 13 };
  const spade2: PlayingCard = { id: 'S-2', suit: 'spades', rank: '2', value: 2 };
  const heartKing: PlayingCard = { id: 'H-K', suit: 'hearts', rank: 'K', value: 13 };
  const diamondAce: PlayingCard = { id: 'D-A', suit: 'diamonds', rank: 'A', value: 14 };

  const createCardState = (
    hand: PlayingCard[],
    trickCards: { seatIndex: number; card: PlayingCard }[] = [],
    seatIndex = 0
  ): CardGameEngineState => ({
    deck: [],
    hands: { [seatIndex]: hand },
    currentTrick: {
      trickNumber: 1,
      leadSuit: trickCards[0]?.card.suit,
      cards: trickCards.map((tc) => ({ ...tc, playedAt: Date.now() })),
      isCompleted: false
    },
    trickHistory: [],
    leadSeatIndex: 0,
    activeSeatIndex: seatIndex
  });

  describe('CardBotStrategy (P10-08)', () => {
    const cardStrategy = new CardBotStrategy();

    it('selects legal card on novice difficulty', () => {
      const state = createCardState([spade2, spadeKing]);
      const decision = cardStrategy.decideMove({
        matchId: 'm1',
        seatIndex: 0,
        botPlayerId: 'bot-1',
        botName: 'Novice Bot',
        difficulty: 'novice',
        state
      });

      expect(decision.command.type).toBe('PLAY_CARD');
      expect(['S-2', 'S-K']).toContain((decision.command as any).cardId);
      expect(decision.rationale).toContain('Novice random');
    });

    it('leads with lowest value card to preserve power in intermediate & expert tiers', () => {
      const state = createCardState([spadeKing, spade2, spadeAce]); // Leading (empty trick)
      const decision = cardStrategy.decideMove({
        matchId: 'm1',
        seatIndex: 0,
        botPlayerId: 'bot-1',
        botName: 'Expert Bot',
        difficulty: 'expert',
        state
      });

      expect(decision.command.type).toBe('PLAY_CARD');
      expect((decision.command as any).cardId).toBe('S-2');
      expect(decision.rationale).toContain('Leading with lowest value card');
    });

    it('sheds highest rank liability when void in lead suit', () => {
      // Trick is spades, bot holds no spades (void) but holds heartKing & diamondAce
      const state = createCardState([heartKing, diamondAce], [
        { seatIndex: 1, card: spadeAce }
      ]);

      const decision = cardStrategy.decideMove({
        matchId: 'm1',
        seatIndex: 0,
        botPlayerId: 'bot-1',
        botName: 'Expert Bot',
        difficulty: 'expert',
        state
      });

      expect(decision.command.type).toBe('PLAY_CARD');
      expect((decision.command as any).cardId).toBe('D-A'); // Discard highest (value 14)
      expect(decision.rationale).toContain('shedding highest rank liability');
    });

    it('plays lowest winning card when able to take the trick', () => {
      // Lead suit is spades, opponent played S-2, bot has S-K and S-A
      const state = createCardState([spadeAce, spadeKing], [
        { seatIndex: 1, card: spade2 }
      ]);

      const decision = cardStrategy.decideMove({
        matchId: 'm1',
        seatIndex: 0,
        botPlayerId: 'bot-1',
        botName: 'Expert Bot',
        difficulty: 'expert',
        state
      });

      expect(decision.command.type).toBe('PLAY_CARD');
      expect((decision.command as any).cardId).toBe('S-K'); // S-K beats S-2 while saving S-A
      expect(decision.rationale).toContain('Playing lowest winning card');
    });

    it('throws error if bot hand is empty', () => {
      const state = createCardState([]);
      expect(() => {
        cardStrategy.decideMove({
          matchId: 'm1',
          seatIndex: 0,
          botPlayerId: 'bot-1',
          botName: 'Expert Bot',
          difficulty: 'expert',
          state
        });
      }).toThrow('no cards in hand');
    });
  });

  describe('PuzzleBotStrategy (P10-08)', () => {
    const puzzleStrategy = new PuzzleBotStrategy();

    it('generates directional moves for puzzle engine', () => {
      const state: PuzzleEngineState = {
        puzzleId: 'p1',
        puzzleType: 'grid_sliding',
        seed: 'seed123',
        moveCount: 0,
        isSolved: false,
        isFailed: false,
        score: 0,
        boardState: {},
        history: []
      };

      const decision = puzzleStrategy.decideMove({
        matchId: 'm1',
        seatIndex: 0,
        botPlayerId: 'bot-puzzle',
        botName: 'Puzzle Bot',
        difficulty: 'intermediate',
        state
      });

      expect(decision.command.type).toBe('MAKE_MOVE');
      const dir = (decision.command as any).move.direction;
      expect(['left', 'down', 'right', 'up']).toContain(dir);
    });
  });

  describe('BotParticipant & BotTurnScheduler (P10-07, P10-09)', () => {
    it('computes moves with simulated thinking latency', async () => {
      const cardStrategy = new CardBotStrategy();
      const bot = new BotParticipant(
        {
          botPlayerId: 'bot-participant-1',
          displayName: 'Ace Bot',
          difficulty: 'expert',
          minThinkingMs: 100,
          maxThinkingMs: 200
        },
        cardStrategy
      );

      const state = createCardState([spade2]);
      const decisionPromise = bot.computeTurn({
        matchId: 'm1',
        seatIndex: 0,
        state
      });

      const decision = await decisionPromise;
      expect(decision.command.type).toBe('PLAY_CARD');
      expect(decision.thinkingTimeMs).toBeGreaterThanOrEqual(100);
    });

    it('schedules turn and executes command after thinking delay', async () => {
      const scheduler = new BotTurnScheduler<CardGameEngineState, any>();
      const cardStrategy = new CardBotStrategy();
      const bot = new BotParticipant(
        {
          botPlayerId: 'bot-participant-1',
          displayName: 'Ace Bot',
          difficulty: 'intermediate',
          minThinkingMs: 300,
          maxThinkingMs: 400
        },
        cardStrategy
      );

      const state = createCardState([spade2]);
      const executeMock = vi.fn();

      const turnPromise = scheduler.scheduleBotTurn({
        matchId: 'm1',
        seatIndex: 0,
        state,
        bot,
        executeCommand: executeMock
      });

      // Allow microtask to register setTimeout
      await Promise.resolve();
      await Promise.resolve();

      expect(executeMock).not.toHaveBeenCalled();

      // Fast forward past thinking time (up to 1000ms)
      await vi.advanceTimersByTimeAsync(1000);

      const decision = await turnPromise;
      expect(executeMock).toHaveBeenCalledTimes(1);
      expect(decision.command.type).toBe('PLAY_CARD');
    });

    it('executes 10s fallback grace period when human times out', async () => {
      const scheduler = new BotTurnScheduler<CardGameEngineState, any>();
      const cardStrategy = new CardBotStrategy();
      const fallbackBot = new BotParticipant(
        {
          botPlayerId: 'bot-fallback',
          displayName: 'Timeout Proxy',
          difficulty: 'novice',
          minThinkingMs: 50,
          maxThinkingMs: 100
        },
        cardStrategy
      );

      // Seat 1 has hand
      const state = createCardState([spadeKing], [], 1);
      const onTimeoutMock = vi.fn();

      scheduler.startGracePeriodTimer({
        matchId: 'm-timeout',
        seatIndex: 1,
        timeoutMs: 10000,
        state,
        fallbackBot,
        onTimeoutAction: onTimeoutMock
      });

      expect(onTimeoutMock).not.toHaveBeenCalled();

      // Advance 9.9 seconds (not fired yet)
      await vi.advanceTimersByTimeAsync(9900);
      expect(onTimeoutMock).not.toHaveBeenCalled();

      // Advance remaining time to 10 seconds
      await vi.advanceTimersByTimeAsync(200);

      expect(onTimeoutMock).toHaveBeenCalledTimes(1);
      const [decision, isFallback] = onTimeoutMock.mock.calls[0];
      expect(isFallback).toBe(true);
      expect(decision.command.type).toBe('PLAY_CARD');
      expect((decision.command as any).cardId).toBe('S-K');
    });

    it('clears timer if player acts before timeout', async () => {
      const scheduler = new BotTurnScheduler<CardGameEngineState, any>();
      const cardStrategy = new CardBotStrategy();
      const fallbackBot = new BotParticipant(
        {
          botPlayerId: 'bot-fallback',
          displayName: 'Timeout Proxy',
          difficulty: 'novice'
        },
        cardStrategy
      );

      const state = createCardState([spadeKing], [], 1);
      const onTimeoutMock = vi.fn();

      scheduler.startGracePeriodTimer({
        matchId: 'm-cancelled',
        seatIndex: 1,
        timeoutMs: 10000,
        state,
        fallbackBot,
        onTimeoutAction: onTimeoutMock
      });

      // Player acts at 4s, timer cancelled
      await vi.advanceTimersByTimeAsync(4000);
      scheduler.clearTimer('m-cancelled_seat_1');

      // Advance past 10s
      await vi.advanceTimersByTimeAsync(8000);
      expect(onTimeoutMock).not.toHaveBeenCalled();
    });
  });
});
