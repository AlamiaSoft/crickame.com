/**
 * GamePad Base Category Engine Implementation (P9-01)
 * Provides abstract foundation for specialized Category Engines.
 */

import type {
  ICategoryEngine,
  CategoryEngineId,
  CategoryInitContext,
  CategoryValidationResult,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  GameCategory,
  GameManifest
} from '@crickiq/shared';

export abstract class BaseCategoryEngine<TState = unknown, TCommand = unknown, TEvent = unknown>
  implements ICategoryEngine<TState, TCommand, TEvent>
{
  abstract readonly id: CategoryEngineId;
  abstract readonly category: GameCategory;
  abstract readonly displayName: string;
  abstract readonly version: string;
  abstract readonly supportedGdkVersion: string;
  abstract readonly capabilities: readonly string[];

  protected isInitialized = false;
  protected initContext?: CategoryInitContext;

  async initialize(context?: CategoryInitContext): Promise<void> {
    this.initContext = context;
    await this.onInitialize(context);
    this.isInitialized = true;
  }

  protected async onInitialize(_context?: CategoryInitContext): Promise<void> {
    // Optional hook for subclasses
  }

  validateGameManifest(manifest: GameManifest): CategoryValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!manifest.id || typeof manifest.id !== 'string') {
      errors.push('Game manifest must provide a valid id string.');
    }

    if (!manifest.name || typeof manifest.name !== 'string') {
      errors.push('Game manifest must provide a valid name string.');
    }

    if (manifest.category !== this.category) {
      errors.push(
        `Manifest category '${manifest.category}' does not match engine category '${this.category}'.`
      );
    }

    if (!manifest.version || typeof manifest.version !== 'string') {
      errors.push('Game manifest must declare a semantic version.');
    }

    if (manifest.minPlayers < 1) {
      errors.push('Game minPlayers must be at least 1.');
    }

    if (manifest.maxPlayers < manifest.minPlayers) {
      errors.push('Game maxPlayers cannot be less than minPlayers.');
    }

    // Call subclass-specific validation rules
    this.onValidateManifest(manifest, errors, warnings);

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  protected onValidateManifest(
    _manifest: GameManifest,
    _errors: string[],
    _warnings: string[]
  ): void {
    // Hook for category-specific manifest constraints
  }

  abstract createInitialState(config?: unknown): TState;

  abstract validateCommand(
    state: TState,
    command: TCommand,
    actorSeatIndex?: number
  ): CategoryCommandValidationResult;

  abstract reduce(
    state: TState,
    command: TCommand,
    actorSeatIndex?: number
  ): CategoryReduceResult<TState, TEvent>;

  async dispose(): Promise<void> {
    if (this.isInitialized) {
      await this.onDispose();
      this.isInitialized = false;
    }
  }

  protected async onDispose(): Promise<void> {
    // Optional teardown hook
  }
}
