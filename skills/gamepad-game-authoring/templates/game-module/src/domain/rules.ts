import type { GameCommand, GameConfig, GameState } from './types';

/**
 * Implement the game's pure transition function.
 * It must not mutate state or read clocks, random globals, browser APIs, or storage.
 */
export function applyGameCommand(
  state: GameState,
  command: GameCommand,
  config: GameConfig,
): { accepted: boolean; state: GameState; complete: boolean; reason?: string } {
  void state;
  void command;
  void config;
  throw new Error('TODO: implement the game rules and terminal conditions');
}
