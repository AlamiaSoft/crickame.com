import type { GameConfig, GameState } from './types';

export interface DomainValidation {
  valid: boolean;
  errors: string[];
}

/** Validate state shape, bounds, invariants, and consistency with canonical config. */
export function validateGameState(state: GameState, config: GameConfig): DomainValidation {
  void state;
  void config;
  throw new Error('TODO: implement state and completion validation');
}
