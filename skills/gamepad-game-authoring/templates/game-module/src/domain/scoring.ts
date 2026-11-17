import type { GameConfig, GameState } from './types';
import type { GameContext } from '../contract/gamepad-contract-v1';

/** Return a deterministic, finite, non-negative score derived from validated state. */
export function calculateGameScore(
  state: GameState,
  config: GameConfig,
  context: GameContext,
): number {
  void state;
  void config;
  void context;
  throw new Error('TODO: implement documented server-derivable scoring');
}
