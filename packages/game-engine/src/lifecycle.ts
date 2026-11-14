/**
 * Canonical Finite State Machine for GAMEPAD.win Daily Games
 * Enforces explicit, deterministic lifecycle transitions per Phase 06 Guidelines.
 */

export type GameLifecycleState = 'loading' | 'playing' | 'won' | 'lost' | 'expired';

export type GameLifecycleEvent =
  | { type: 'HYDRATE_FRESH' }
  | { type: 'HYDRATE_COMPLETED'; won: boolean }
  | { type: 'HYDRATE_EXPIRED' }
  | { type: 'SOLVE_SUCCESS' }
  | { type: 'SOLVE_FAILED'; reason?: string }
  | { type: 'CONCEDE' }
  | { type: 'EXPIRE_CUTOVER' };

export interface LifecycleTransitionResult {
  accepted: boolean;
  state: GameLifecycleState;
  reason?: string;
}

const TERMINAL_STATES: ReadonlySet<GameLifecycleState> = new Set(['won', 'lost', 'expired']);

export function isTerminalLifecycleState(state: GameLifecycleState): boolean {
  return TERMINAL_STATES.has(state);
}

export function canAcceptGameplayCommands(state: GameLifecycleState): boolean {
  return state === 'playing';
}

export function transitionLifecycleState(
  currentState: GameLifecycleState,
  event: GameLifecycleEvent
): LifecycleTransitionResult {
  // Terminal states are strictly immutable
  if (isTerminalLifecycleState(currentState)) {
    return {
      accepted: false,
      state: currentState,
      reason: `Cannot transition from terminal state '${currentState}'.`
    };
  }

  switch (currentState) {
    case 'loading': {
      switch (event.type) {
        case 'HYDRATE_FRESH':
          return { accepted: true, state: 'playing' };
        case 'HYDRATE_COMPLETED':
          return { accepted: true, state: event.won ? 'won' : 'lost' };
        case 'HYDRATE_EXPIRED':
          return { accepted: true, state: 'expired' };
        default:
          return {
            accepted: false,
            state: currentState,
            reason: `Invalid event '${event.type}' while in 'loading' state.`
          };
      }
    }

    case 'playing': {
      switch (event.type) {
        case 'SOLVE_SUCCESS':
          return { accepted: true, state: 'won' };
        case 'SOLVE_FAILED':
        case 'CONCEDE':
          return { accepted: true, state: 'lost', reason: 'reason' in event ? event.reason : undefined };
        case 'EXPIRE_CUTOVER':
          return { accepted: true, state: 'expired' };
        default:
          return {
            accepted: false,
            state: currentState,
            reason: `Invalid event '${event.type}' while in 'playing' state.`
          };
      }
    }

    default:
      return {
        accepted: false,
        state: currentState,
        reason: `Unknown state '${currentState}'.`
      };
  }
}
