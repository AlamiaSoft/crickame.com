import { describe, it, expect } from 'vitest';
import type {
  GameManifest,
  GameRuntimeConfig,
  IGameReducer,
  CommandEnvelope,
  EventEnvelope,
  CardTrick,
  PlayingCard,
  PlatformWalletDTO,
  VoiceNoteDTO,
} from '@crickiq/shared';

describe('GamePad Platform Contracts (P3)', () => {
  it('validates a conformant GameManifest definition', () => {
    const manifest: GameManifest = {
      id: 'bhaabi',
      name: 'Bhaabi Card Game',
      category: 'cards',
      version: '1.0.0',
      description: 'Traditional South Asian trick-taking and shedding card game',
      minPlayers: 3,
      maxPlayers: 6,
      defaultSeats: 4,
      capabilities: ['multiplayer_turn_based', 'bot_ai', 'voice_notes', 'dom_render', 'move_timer'],
      renderType: 'dom',
      thumbnailUrl: '/assets/games/bhaabi.png',
      enabled: true,
    };

    expect(manifest.id).toBe('bhaabi');
    expect(manifest.category).toBe('cards');
    expect(manifest.capabilities).toContain('dom_render');
    expect(manifest.renderType).toBe('dom');
  });

  it('validates a pure deterministic reducer implementation adhering to IGameReducer', () => {
    interface CounterState {
      count: number;
    }
    type CounterCmd = { type: 'INCREMENT'; amount: number };
    type CounterEvt = { type: 'INCREMENTED'; newCount: number };

    const counterReducer: IGameReducer<CounterState, CounterCmd, CounterEvt> = {
      getInitialState: (_config, _participants) => ({ count: 0 }),
      validateCommand: (_state, cmd, _actorSeat) => {
        if (cmd.amount <= 0) {
          return { isValid: false, errorCode: 'INVALID_AMOUNT', errorMessage: 'Amount must be positive' };
        }
        return { isValid: true };
      },
      reduce: (state, cmd, _actorSeat) => {
        const newCount = state.count + cmd.amount;
        return {
          newState: { count: newCount },
          emittedEvents: [{ type: 'INCREMENTED', newCount }],
        };
      },
    };

    const initState = counterReducer.getInitialState(
      { turnTimeoutSeconds: 30, botSkillLevel: 'intermediate', audioEnabled: true },
      []
    );
    expect(initState.count).toBe(0);

    const invalidCheck = counterReducer.validateCommand(initState, { type: 'INCREMENT', amount: -5 }, 0);
    expect(invalidCheck.isValid).toBe(false);
    expect(invalidCheck.errorCode).toBe('INVALID_AMOUNT');

    const validCheck = counterReducer.validateCommand(initState, { type: 'INCREMENT', amount: 3 }, 0);
    expect(validCheck.isValid).toBe(true);

    const result = counterReducer.reduce(initState, { type: 'INCREMENT', amount: 3 }, 0);
    expect(result.newState.count).toBe(3);
    expect(result.emittedEvents).toEqual([{ type: 'INCREMENTED', newCount: 3 }]);
  });

  it('validates command and event envelope monotonicity and tracking', () => {
    const command: CommandEnvelope<{ cardId: string }> = {
      id: 'cmd_01HXYZ',
      correlationId: 'req_123',
      roomId: 'rm_456',
      matchId: 'mtc_789',
      actorSeatIndex: 1,
      type: 'PLAY_CARD',
      payload: { cardId: 'S-A' },
      clientTimestamp: 1700000000000,
    };

    const event: EventEnvelope<{ card: PlayingCard }> = {
      id: 'evt_01HXYZ',
      sequence: 1,
      matchId: 'mtc_789',
      roomId: 'rm_456',
      type: 'CARD_PLAYED',
      payload: { card: { id: 'S-A', suit: 'spades', rank: 'A', value: 14 } },
      causedByCommandId: command.id,
      actorSeatIndex: 1,
      serverTimestamp: 1700000000050,
    };

    expect(event.sequence).toBe(1);
    expect(event.causedByCommandId).toBe(command.id);
    expect(event.serverTimestamp).toBeGreaterThan(command.clientTimestamp);
  });

  it('validates CardTrick domain contracts', () => {
    const trick: CardTrick = {
      trickNumber: 1,
      leadSuit: 'hearts',
      cards: [
        { seatIndex: 0, card: { id: 'H-10', suit: 'hearts', rank: '10', value: 10 }, playedAt: 100 },
        { seatIndex: 1, card: { id: 'H-A', suit: 'hearts', rank: 'A', value: 14 }, playedAt: 200 },
      ],
      winnerSeatIndex: 1,
      isCompleted: true,
    };

    expect(trick.isCompleted).toBe(true);
    expect(trick.winnerSeatIndex).toBe(1);
    expect(trick.cards).toHaveLength(2);
  });

  it('validates immutable economy and communication structures', () => {
    const wallet: PlatformWalletDTO = {
      playerId: 'usr_01HABC',
      balance: 500,
      lifetimeEarned: 1200,
      lifetimeSpent: 700,
      updatedAt: '2026-11-18T12:00:00Z',
    };

    const voiceNote: VoiceNoteDTO = {
      id: 'voc_01HXYZ',
      roomId: 'rm_123',
      matchId: 'mtc_456',
      senderPlayerId: 'usr_01HABC',
      senderDisplayName: 'Player One',
      senderSeatIndex: 0,
      mediaUrl: 'https://r2.gamepad.internal/audio/voc_01HXYZ.webm',
      durationMs: 3450,
      mimeType: 'audio/webm',
      createdAt: '2026-11-18T12:05:00Z',
      expiresAt: '2026-11-25T12:05:00Z',
    };

    expect(wallet.balance).toBe(500);
    expect(voiceNote.durationMs).toBe(3450);
    expect(voiceNote.mimeType).toBe('audio/webm');
  });
});
