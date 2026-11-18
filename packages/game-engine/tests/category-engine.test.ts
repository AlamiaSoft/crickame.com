import { describe, it, expect, vi } from 'vitest';
import {
  BaseCategoryEngine,
  CategoryEngineRegistry
} from '../src/categories';
import type {
  GameCategory,
  GameManifest,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  CategoryInitContext
} from '@crickiq/shared';

// Test implementation of BaseCategoryEngine
class MockPuzzleCategoryEngine extends BaseCategoryEngine<{ score: number }, { type: string }, { type: string }> {
  readonly id = 'test-puzzle-engine';
  readonly category: GameCategory = 'puzzles';
  readonly displayName = 'Test Puzzle Category Engine';
  readonly version = '1.0.0';
  readonly supportedGdkVersion = '1.0.0';
  readonly capabilities = ['move_history', 'hint_system'] as const;

  public initHookCalled = false;
  public disposeHookCalled = false;

  protected override async onInitialize(context?: CategoryInitContext): Promise<void> {
    this.initHookCalled = true;
  }

  protected override async onDispose(): Promise<void> {
    this.disposeHookCalled = true;
  }

  protected override onValidateManifest(manifest: GameManifest, errors: string[]): void {
    if (manifest.maxPlayers > 2) {
      errors.push('Puzzle engine games must not exceed 2 players.');
    }
  }

  createInitialState(): { score: number } {
    return { score: 0 };
  }

  validateCommand(): CategoryCommandValidationResult {
    return { valid: true };
  }

  reduce(state: { score: number }): CategoryReduceResult<{ score: number }, { type: string }> {
    return { nextState: { score: state.score + 10 }, events: [{ type: 'SCORE_INCREMENTED' }] };
  }
}

class IncompatibleV2CategoryEngine extends MockPuzzleCategoryEngine {
  override readonly id = 'v2-puzzle-engine';
  override readonly supportedGdkVersion = '2.0.0';
}

const VALID_MANIFEST: GameManifest = {
  id: 'test-puzzle',
  name: 'Test Puzzle Game',
  category: 'puzzles',
  version: '1.0.0',
  description: 'Test puzzle game for engine validation',
  minPlayers: 1,
  maxPlayers: 1,
  defaultSeats: 1,
  capabilities: ['single_player_daily', 'dom_render'],
  renderType: 'dom',
  thumbnailUrl: '/assets/thumb.webp',
  enabled: true
};

describe('P9-01: BaseCategoryEngine Lifecycle & Extension Contracts', () => {
  it('initializes and disposes correctly via lifecycle hooks', async () => {
    const engine = new MockPuzzleCategoryEngine();
    expect(engine.initHookCalled).toBe(false);

    await engine.initialize({ environment: 'node', debug: true });
    expect(engine.initHookCalled).toBe(true);

    await engine.dispose();
    expect(engine.disposeHookCalled).toBe(true);
  });

  it('validates compliant game manifests against category constraints', () => {
    const engine = new MockPuzzleCategoryEngine();
    const result = engine.validateGameManifest(VALID_MANIFEST);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('catches manifest category mismatch and custom constraints', () => {
    const engine = new MockPuzzleCategoryEngine();
    
    // Category mismatch
    const badCategoryManifest = { ...VALID_MANIFEST, category: 'cards' as GameCategory };
    const res1 = engine.validateGameManifest(badCategoryManifest);
    expect(res1.valid).toBe(false);
    expect(res1.errors.some(e => e.includes('does not match engine category'))).toBe(true);

    // Exceeds maxPlayers custom puzzle constraint
    const tooManyPlayersManifest = { ...VALID_MANIFEST, maxPlayers: 4 };
    const res2 = engine.validateGameManifest(tooManyPlayersManifest);
    expect(res2.valid).toBe(false);
    expect(res2.errors.some(e => e.includes('Puzzle engine games must not exceed 2 players'))).toBe(true);
  });

  it('validates commands and reduces state deterministically', () => {
    const engine = new MockPuzzleCategoryEngine();
    const state = engine.createInitialState();
    expect(state).toEqual({ score: 0 });

    const check = engine.validateCommand();
    expect(check.valid).toBe(true);

    const { nextState, events } = engine.reduce(state);
    expect(nextState.score).toBe(10);
    expect(events).toEqual([{ type: 'SCORE_INCREMENTED' }]);
  });
});

describe('P9-02: CategoryEngineRegistry & Compatibility Checks', () => {
  it('registers valid engines and indexes by GameCategory', () => {
    const registry = new CategoryEngineRegistry({ currentGdkVersion: '1.0.0' });
    const engine = new MockPuzzleCategoryEngine();

    registry.register(engine);

    expect(registry.has('test-puzzle-engine')).toBe(true);
    expect(registry.get('test-puzzle-engine')).toBe(engine);
    expect(registry.getByCategory('puzzles')).toBe(engine);
    expect(registry.list()).toHaveLength(1);
  });

  it('enforces GDK semantic major version compatibility check', () => {
    const registry = new CategoryEngineRegistry({ currentGdkVersion: '1.0.0' });
    const incompatibleEngine = new IncompatibleV2CategoryEngine();

    expect(() => registry.register(incompatibleEngine)).toThrow(
      /Incompatible category engine 'v2-puzzle-engine': requires GDK v2.0.0, current platform GDK is v1.0.0/
    );
  });

  it('allows minor/patch difference if major version matches', () => {
    const registry = new CategoryEngineRegistry({ currentGdkVersion: '1.2.0' });
    const engine = new MockPuzzleCategoryEngine(); // supports GDK 1.0.0

    expect(() => registry.register(engine)).not.toThrow();
  });

  it('prevents duplicate engine IDs unless allowOverride is enabled', () => {
    const registry = new CategoryEngineRegistry();
    const engine1 = new MockPuzzleCategoryEngine();
    const engine2 = new MockPuzzleCategoryEngine();

    registry.register(engine1);
    expect(() => registry.register(engine2)).toThrow(/already registered/);

    const overrideRegistry = new CategoryEngineRegistry({ allowOverride: true });
    overrideRegistry.register(engine1);
    expect(() => overrideRegistry.register(engine2)).not.toThrow();
  });

  it('validates manifests directly through registry lookup', () => {
    const registry = new CategoryEngineRegistry();
    const engine = new MockPuzzleCategoryEngine();
    registry.register(engine);

    const validRes = registry.validateGameManifest(VALID_MANIFEST);
    expect(validRes.valid).toBe(true);

    const missingCategoryManifest: GameManifest = {
      ...VALID_MANIFEST,
      category: 'cards'
    };
    const missingRes = registry.validateGameManifest(missingCategoryManifest);
    expect(missingRes.valid).toBe(false);
    expect(missingRes.errors[0]).toContain("No category engine registered for category 'cards'");
  });

  it('initializes, disposes and unregisters engines cleanly', async () => {
    const registry = new CategoryEngineRegistry();
    const engine = new MockPuzzleCategoryEngine();
    registry.register(engine);

    await registry.initializeAll({ debug: true });
    expect(engine.initHookCalled).toBe(true);

    const unreg = await registry.unregister('test-puzzle-engine');
    expect(unreg).toBe(true);
    expect(engine.disposeHookCalled).toBe(true);
    expect(registry.has('test-puzzle-engine')).toBe(false);
    expect(registry.getByCategory('puzzles')).toBeUndefined();
  });
});
