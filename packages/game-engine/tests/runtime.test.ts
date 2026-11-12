import { describe, expect, it } from 'vitest';
import { GameRegistry } from '../src/registry';
import { createRuntimeSession, dispatchRuntimeCommand, evaluateRuntimeCompletion, finalizeRuntimeSession } from '../src/runtime';
import type { GameAdapter, GameContext } from '../src/contracts';

type Config = { target: number };
type State = { value: number };
type Command = { amount: number };

const adapter: GameAdapter<Config, State, Command> = {
  manifest: {
    id: 'test-counter', slug: 'test-counter', name: 'Test Counter',
    description: 'Test adapter for runtime lifecycle.', version: '1.0.0',
    contractVersion: 1, status: 'active', mode: 'daily', difficulty: ['easy'], estimatedMinutes: 1
  },
  createInitialState: () => ({ value: 0 }),
  applyCommand: (state, command, config) => {
    const value = state.value + command.amount;
    if (!Number.isInteger(command.amount) || command.amount < 0 || value > config.target) {
      return { accepted: false, state, complete: false, reason: 'Invalid increment.' };
    }
    return { accepted: true, state: { value }, complete: value === config.target };
  },
  validateCompletion: (state, config) => ({ valid: state.value === config.target, errors: state.value === config.target ? [] : ['Target not reached.'] }),
  calculateScore: () => 100
};

const context: GameContext = {
  sessionId: 'session-1', playerId: 'player-1', challengeDate: '2026-11-12',
  now: '2026-11-12T12:00:00.000Z'
};

describe('GameRegistry', () => {
  it('registers and resolves a game by id and slug', () => {
    const registry = new GameRegistry();
    registry.register(adapter);
    expect(registry.getById('test-counter')?.manifest.name).toBe('Test Counter');
    expect(registry.getBySlug('test-counter')?.manifest.id).toBe('test-counter');
  });

  it('rejects duplicate ids or slugs', () => {
    const registry = new GameRegistry();
    registry.register(adapter);
    expect(() => registry.register(adapter)).toThrow(/Duplicate game/);
  });
});

describe('generic runtime', () => {
  it('creates, dispatches and finalizes only a validated terminal state', () => {
    const session = createRuntimeSession(adapter, { target: 3 }, context);
    const next = dispatchRuntimeCommand(adapter, session, { amount: 3 }, { target: 3 }, context);
    expect(next.status).toBe('active');
    expect(next.revision).toBe(1);
    expect(evaluateRuntimeCompletion(adapter, next, { target: 3 }, context).valid).toBe(true);
    expect(finalizeRuntimeSession(adapter, next, { target: 3 }, context).status).toBe('completed');
  });

  it('rejects commands after a session has completed', () => {
    const session = createRuntimeSession(adapter, { target: 2 }, context);
    const ready = dispatchRuntimeCommand(adapter, session, { amount: 2 }, { target: 2 }, context);
    const completed = finalizeRuntimeSession(adapter, ready, { target: 2 }, context);
    expect(() => dispatchRuntimeCommand(adapter, completed, { amount: 0 }, { target: 2 }, context)).toThrow(/non-active/);
  });

  it('does not return a score for invalid completion', () => {
    const session = createRuntimeSession(adapter, { target: 5 }, context);
    expect(evaluateRuntimeCompletion(adapter, session, { target: 5 }, context)).toEqual({
      valid: false, errors: ['Game has not reached a completion state.'], score: null
    });
  });
});
