/**
 * GamePad Category Engine Registry (P9-02)
 * Manages category engine registration, compatibility checks, and lifecycle dispatch.
 */

import type {
  ICategoryEngine,
  CategoryEngineId,
  CategoryInitContext,
  CategoryValidationResult,
  GameCategory,
  GameManifest
} from '@crickiq/shared';

export interface CategoryRegistryOptions {
  currentGdkVersion?: string;
  allowOverride?: boolean;
}

export class CategoryEngineRegistry {
  private readonly engines = new Map<CategoryEngineId, ICategoryEngine>();
  private readonly categoryIndex = new Map<GameCategory, CategoryEngineId>();
  private readonly currentGdkVersion: string;
  private readonly allowOverride: boolean;

  constructor(options: CategoryRegistryOptions = {}) {
    this.currentGdkVersion = options.currentGdkVersion || '1.0.0';
    this.allowOverride = options.allowOverride ?? false;
  }

  /**
   * Registers a category engine with strict compatibility checking.
   * Enforces semantic major version compatibility with the platform GDK.
   */
  register(engine: ICategoryEngine, expectedGdkVersion?: string): void {
    if (!engine) {
      throw new Error('Cannot register null or undefined category engine.');
    }

    if (!engine.id || typeof engine.id !== 'string') {
      throw new Error('Category engine must declare a valid id string.');
    }

    if (!engine.category) {
      throw new Error(`Category engine '${engine.id}' must declare a valid GameCategory.`);
    }

    if (!engine.version) {
      throw new Error(`Category engine '${engine.id}' must declare a semantic version.`);
    }

    if (!engine.supportedGdkVersion) {
      throw new Error(`Category engine '${engine.id}' must declare a supportedGdkVersion.`);
    }

    // Check semantic major version compatibility
    const gdkVersionToMatch = expectedGdkVersion || this.currentGdkVersion;
    const engineMajor = parseInt(engine.supportedGdkVersion.split('.')[0] || '0', 10);
    const platformMajor = parseInt(gdkVersionToMatch.split('.')[0] || '0', 10);

    if (engineMajor !== platformMajor) {
      throw new Error(
        `Incompatible category engine '${engine.id}': requires GDK v${engine.supportedGdkVersion}, current platform GDK is v${gdkVersionToMatch}.`
      );
    }

    // Check existing registration
    if (this.engines.has(engine.id) && !this.allowOverride) {
      throw new Error(`Category engine '${engine.id}' is already registered.`);
    }

    // Check category uniqueness if another engine already claims this GameCategory
    const existingForCategory = this.categoryIndex.get(engine.category);
    if (existingForCategory && existingForCategory !== engine.id && !this.allowOverride) {
      throw new Error(
        `GameCategory '${engine.category}' is already handled by registered engine '${existingForCategory}'.`
      );
    }

    this.engines.set(engine.id, engine);
    this.categoryIndex.set(engine.category, engine.id);
  }

  /**
   * Unregisters and disposes a category engine.
   */
  async unregister(id: CategoryEngineId): Promise<boolean> {
    const engine = this.engines.get(id);
    if (!engine) return false;

    await engine.dispose();
    this.engines.delete(id);
    if (this.categoryIndex.get(engine.category) === id) {
      this.categoryIndex.delete(engine.category);
    }
    return true;
  }

  /**
   * Retrieves an engine by its engine ID.
   */
  get(id: CategoryEngineId): ICategoryEngine | undefined {
    return this.engines.get(id);
  }

  /**
   * Retrieves the designated engine for a GameCategory.
   */
  getByCategory(category: GameCategory): ICategoryEngine | undefined {
    const engineId = this.categoryIndex.get(category);
    return engineId ? this.engines.get(engineId) : undefined;
  }

  /**
   * Checks if an engine ID is registered.
   */
  has(id: CategoryEngineId): boolean {
    return this.engines.has(id);
  }

  /**
   * Returns all registered category engines.
   */
  list(): ICategoryEngine[] {
    return Array.from(this.engines.values());
  }

  /**
   * Validates a game manifest against its declared category engine.
   */
  validateGameManifest(manifest: GameManifest): CategoryValidationResult {
    const engine = this.getByCategory(manifest.category);
    if (!engine) {
      return {
        valid: false,
        errors: [`No category engine registered for category '${manifest.category}'.`]
      };
    }
    return engine.validateGameManifest(manifest);
  }

  /**
   * Initializes all registered engines sequentially or in parallel.
   */
  async initializeAll(context?: CategoryInitContext): Promise<void> {
    const initPromises = Array.from(this.engines.values()).map((engine) =>
      engine.initialize(context)
    );
    await Promise.all(initPromises);
  }

  /**
   * Disposes all registered engines and clears the registry.
   */
  async disposeAll(): Promise<void> {
    const disposePromises = Array.from(this.engines.values()).map((engine) =>
      engine.dispose()
    );
    await Promise.all(disposePromises);
    this.engines.clear();
    this.categoryIndex.clear();
  }
}

import { CardCategoryEngine } from './card/card-engine';
import { PuzzleCategoryEngine } from './puzzle/puzzle-engine';
import { KidsCategoryEngine } from './kids/kids-engine';
import { TriviaCategoryEngine } from './trivia/trivia-engine';

/**
 * Creates and initializes a registry populated with the 4 standard platform category engines.
 */
export function createDefaultCategoryEngineRegistry(
  options: CategoryRegistryOptions = {}
): CategoryEngineRegistry {
  const registry = new CategoryEngineRegistry(options);
  registry.register(new CardCategoryEngine());
  registry.register(new PuzzleCategoryEngine());
  registry.register(new KidsCategoryEngine());
  registry.register(new TriviaCategoryEngine());
  return registry;
}
