import { describe, expect, it } from 'vitest';
import {
  canAcceptGameplayCommands,
  isTerminalLifecycleState,
  transitionLifecycleState,
  type GameLifecycleEvent,
  type GameLifecycleState
} from '../src/lifecycle';

describe('Game Lifecycle FSM', () => {
  describe('isTerminalLifecycleState', () => {
    it('identifies won, lost, and expired as terminal', () => {
      expect(isTerminalLifecycleState('won')).toBe(true);
      expect(isTerminalLifecycleState('lost')).toBe(true);
      expect(isTerminalLifecycleState('expired')).toBe(true);
    });

    it('identifies loading and playing as non-terminal', () => {
      expect(isTerminalLifecycleState('loading')).toBe(false);
      expect(isTerminalLifecycleState('playing')).toBe(false);
    });
  });

  describe('canAcceptGameplayCommands', () => {
    it('accepts commands strictly when in playing state', () => {
      expect(canAcceptGameplayCommands('playing')).toBe(true);
      expect(canAcceptGameplayCommands('loading')).toBe(false);
      expect(canAcceptGameplayCommands('won')).toBe(false);
      expect(canAcceptGameplayCommands('lost')).toBe(false);
      expect(canAcceptGameplayCommands('expired')).toBe(false);
    });
  });

  describe('transitionLifecycleState from loading', () => {
    it('transitions to playing on fresh hydration', () => {
      const res = transitionLifecycleState('loading', { type: 'HYDRATE_FRESH' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('playing');
    });

    it('transitions to won on completed won hydration', () => {
      const res = transitionLifecycleState('loading', { type: 'HYDRATE_COMPLETED', won: true });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('won');
    });

    it('transitions to lost on completed lost hydration', () => {
      const res = transitionLifecycleState('loading', { type: 'HYDRATE_COMPLETED', won: false });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('lost');
    });

    it('transitions to expired on expired hydration', () => {
      const res = transitionLifecycleState('loading', { type: 'HYDRATE_EXPIRED' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('expired');
    });

    it('rejects in-game events while still loading', () => {
      const solve = transitionLifecycleState('loading', { type: 'SOLVE_SUCCESS' });
      expect(solve.accepted).toBe(false);
      expect(solve.state).toBe('loading');

      const fail = transitionLifecycleState('loading', { type: 'SOLVE_FAILED' });
      expect(fail.accepted).toBe(false);
      expect(fail.state).toBe('loading');

      const concede = transitionLifecycleState('loading', { type: 'CONCEDE' });
      expect(concede.accepted).toBe(false);
      expect(concede.state).toBe('loading');
    });
  });

  describe('transitionLifecycleState from playing', () => {
    it('transitions to won on SOLVE_SUCCESS', () => {
      const res = transitionLifecycleState('playing', { type: 'SOLVE_SUCCESS' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('won');
    });

    it('transitions to lost on SOLVE_FAILED with optional reason', () => {
      const res = transitionLifecycleState('playing', { type: 'SOLVE_FAILED', reason: 'out of moves' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('lost');
      expect(res.reason).toBe('out of moves');
    });

    it('transitions to lost on CONCEDE', () => {
      const res = transitionLifecycleState('playing', { type: 'CONCEDE' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('lost');
    });

    it('transitions to expired on EXPIRE_CUTOVER', () => {
      const res = transitionLifecycleState('playing', { type: 'EXPIRE_CUTOVER' });
      expect(res.accepted).toBe(true);
      expect(res.state).toBe('expired');
    });

    it('rejects hydration events while playing', () => {
      const res = transitionLifecycleState('playing', { type: 'HYDRATE_FRESH' });
      expect(res.accepted).toBe(false);
      expect(res.state).toBe('playing');
    });
  });

  describe('terminal state immutability', () => {
    const terminalStates: GameLifecycleState[] = ['won', 'lost', 'expired'];
    const sampleEvents: GameLifecycleEvent[] = [
      { type: 'HYDRATE_FRESH' },
      { type: 'HYDRATE_COMPLETED', won: true },
      { type: 'HYDRATE_EXPIRED' },
      { type: 'SOLVE_SUCCESS' },
      { type: 'SOLVE_FAILED' },
      { type: 'CONCEDE' },
      { type: 'EXPIRE_CUTOVER' }
    ];

    terminalStates.forEach((state) => {
      sampleEvents.forEach((event) => {
        it(`refuses transition from terminal state '${state}' on event '${event.type}'`, () => {
          const res = transitionLifecycleState(state, event);
          expect(res.accepted).toBe(false);
          expect(res.state).toBe(state);
          expect(res.reason).toContain(`Cannot transition from terminal state '${state}'`);
        });
      });
    });
  });
});
