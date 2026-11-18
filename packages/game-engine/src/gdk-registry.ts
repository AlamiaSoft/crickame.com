/**
 * GamePad Multi-Category GDK Registry (P5-02)
 * Manages first-class platform games implementing the GamePad Base Engine contract.
 */

import type { GameManifest, IGameReducer } from '@crickiq/shared';
import { CapabilityValidator, type EnvironmentCapabilities } from './capabilities';

export interface BaseEngineGameDefinition<TState = unknown, TCommand = unknown, TEvent = unknown> {
  manifest: GameManifest;
  reducer: IGameReducer<TState, TCommand, TEvent>;
}

export class BaseEngineRegistry {
  private readonly games = new Map<string, BaseEngineGameDefinition<any, any, any>>();

  register<TState, TCommand, TEvent>(game: BaseEngineGameDefinition<TState, TCommand, TEvent>): void {
    const { manifest, reducer } = game;

    if (!manifest || !/^[a-z][a-z0-9-]{1,47}$/.test(manifest.id)) {
      throw new Error(`Invalid game ID: ${manifest?.id}. Must be kebab-case alphanumeric.`);
    }

    if (!manifest.name?.trim() || !manifest.description?.trim()) {
      throw new Error(`Game '${manifest.id}' requires a name and description.`);
    }

    if (!['cards', 'puzzles', 'kids'].includes(manifest.category)) {
      throw new Error(`Invalid game category '${manifest.category}' for game '${manifest.id}'.`);
    }

    if (manifest.minPlayers < 1 || manifest.maxPlayers < manifest.minPlayers) {
      throw new Error(`Invalid player bounds [${manifest.minPlayers}, ${manifest.maxPlayers}] for '${manifest.id}'.`);
    }

    if (!reducer || typeof reducer.reduce !== 'function' || typeof reducer.validateCommand !== 'function') {
      throw new Error(`Game '${manifest.id}' must provide a valid IGameReducer implementation.`);
    }

    if (this.games.has(manifest.id)) {
      throw new Error(`Game with ID '${manifest.id}' is already registered.`);
    }

    this.games.set(manifest.id, game);
  }

  get(id: string): BaseEngineGameDefinition | undefined {
    return this.games.get(id);
  }

  list(): GameManifest[] {
    return Array.from(this.games.values())
      .map((g) => ({ ...g.manifest }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  listByCategory(category: 'cards' | 'puzzles' | 'kids'): GameManifest[] {
    return this.list().filter((m) => m.category === category);
  }

  validateCompatibility(
    gameId: string,
    env: EnvironmentCapabilities
  ): { compatible: boolean; missing: string[] } {
    const game = this.games.get(gameId);
    if (!game) {
      return { compatible: false, missing: [`Game '${gameId}' not found`] };
    }
    return CapabilityValidator.validate(game.manifest.capabilities, env);
  }
}
