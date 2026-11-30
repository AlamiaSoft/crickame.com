import { describe, it, expect } from 'vitest';
import {
  createInitialState,
  applyCommand,
  DEFAULT_CONFIG,
} from '../src/domain/rules';
import { SeededPRNG } from '../src/domain/prng';
import { gameAdapter } from '../src/adapter/index';
import { calculateScore, generateShareGrid } from '../src/domain/scoring';

describe('Cosmic Dash - Domain & Physics Rules', () => {
  it('creates clean initial state with 3 lives and full shield', () => {
    const state = createInitialState(DEFAULT_CONFIG);
    expect(state.lives).toBe(3);
    expect(state.score).toBe(0);
    expect(state.crystalsCollected).toBe(0);
    expect(state.comboMultiplier).toBe(1);
    expect(state.isGameOver).toBe(false);
    expect(state.ship.shieldEnergy).toBe(100);
    expect(state.ship.shieldActive).toBe(false);
  });

  it('handles movement target and clamps within arena bounds', () => {
    let state = createInitialState(DEFAULT_CONFIG);
    // Move to far left
    state = applyCommand(state, { type: 'MOVE_TARGET', targetX: -50, targetY: 100 }, DEFAULT_CONFIG);
    expect(state.ship.x).toBeGreaterThanOrEqual(state.ship.radius);

    // Move to far right
    state = applyCommand(state, { type: 'MOVE_TARGET', targetX: 1000 }, DEFAULT_CONFIG);
    expect(state.ship.x).toBeLessThanOrEqual(DEFAULT_CONFIG.arenaWidth - state.ship.radius);
  });

  it('activates shield when energy is available and deactivates when depleted', () => {
    let state = createInitialState(DEFAULT_CONFIG, true);
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: true }, DEFAULT_CONFIG);
    expect(state.ship.shieldActive).toBe(true);

    // Advance 5 seconds of physics: shield should deplete (at 25 units/s) and deactivate
    for (let i = 0; i < 50; i++) {
      state = applyCommand(state, { type: 'TICK', dt: 0.1 }, DEFAULT_CONFIG);
    }
    expect(state.ship.shieldActive).toBe(false);
    expect(state.ship.shieldEnergy).toBeLessThan(15);
  });

  it('collects energy crystal, increases combo and replenishes shield', () => {
    let state = createInitialState(DEFAULT_CONFIG, true);
    state.ship.shieldEnergy = 50;

    // Place a crystal right at the ship's coordinates
    state.crystals = [
      {
        id: 99,
        x: state.ship.x,
        y: state.ship.y,
        vy: 50,
        radius: 12,
        hue: 50,
      },
    ];

    state = applyCommand(state, { type: 'TICK', dt: 0.05 }, DEFAULT_CONFIG);
    expect(state.crystalsCollected).toBe(1);
    expect(state.comboMultiplier).toBe(2);
    expect(state.score).toBeGreaterThanOrEqual(200);
    expect(state.ship.shieldEnergy).toBeGreaterThanOrEqual(70);
    expect(state.events.some((e) => e.type === 'CRYSTAL_COLLECTED')).toBe(true);
  });

  it('deflects asteroid when shield is active without taking damage', () => {
    let state = createInitialState(DEFAULT_CONFIG, true);
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: true }, DEFAULT_CONFIG);

    // Place asteroid directly hitting the ship
    state.asteroids = [
      {
        id: 101,
        x: state.ship.x,
        y: state.ship.y,
        vx: 0,
        vy: 100,
        radius: 20,
        rotation: 0,
        rotationSpeed: 0,
        shapePoints: [1, 1, 1, 1, 1, 1, 1, 1],
      },
    ];

    state = applyCommand(state, { type: 'TICK', dt: 0.05 }, DEFAULT_CONFIG);
    expect(state.lives).toBe(3); // Unchanged!
    expect(state.asteroids.length).toBe(0); // Vaporized!
    expect(state.events.some((e) => e.type === 'SHIELD_DEFLECT')).toBe(true);
  });

  it('takes hull damage on collision without shield, losing life and setting game over on 0 lives', () => {
    let state = createInitialState(DEFAULT_CONFIG, true);
    state.lives = 1;

    // Place asteroid hitting ship
    state.asteroids = [
      {
        id: 102,
        x: state.ship.x,
        y: state.ship.y,
        vx: 0,
        vy: 100,
        radius: 20,
        rotation: 0,
        rotationSpeed: 0,
        shapePoints: [1, 1, 1, 1, 1, 1, 1, 1],
      },
    ];

    state = applyCommand(state, { type: 'TICK', dt: 0.05 }, DEFAULT_CONFIG);
    expect(state.lives).toBe(0);
    expect(state.isGameOver).toBe(true);
    expect(state.events.some((e) => e.type === 'GAME_OVER')).toBe(true);
  });

  it('deterministic PRNG generates repeatable sequence', () => {
    const prng1 = new SeededPRNG(42);
    const prng2 = new SeededPRNG(42);
    for (let i = 0; i < 20; i++) {
      expect(prng1.next()).toBe(prng2.next());
    }
  });

  it('formats share grid correctly', () => {
    const state = createInitialState(DEFAULT_CONFIG);
    state.score = 15000;
    state.currentSector = 5;
    state.isVictory = true;
    state.crystalsCollected = 8;
    const share = generateShareGrid(state);
    expect(share).toContain('Cosmic Dash');
    expect(share).toContain('⭐⭐⭐');
    expect(share).toContain('💎💎');
  });
});

describe('Cosmic Dash - GameAdapter Contract v1', () => {
  const dummyContext = {
    sessionId: 'test-session',
    playerId: 'test-player',
    challengeDate: '2026-11-30',
    now: new Date().toISOString(),
  };

  it('conforms to GameAdapter interface', () => {
    expect(gameAdapter.manifest.id).toBe('cosmic-dash');
    expect(gameAdapter.manifest.contractVersion).toBe(1);

    const state = gameAdapter.createInitialState(DEFAULT_CONFIG, dummyContext);
    expect(state.lives).toBe(3);

    const transition = gameAdapter.applyCommand(
      state,
      { type: 'TICK', dt: 0.1 },
      DEFAULT_CONFIG,
      dummyContext
    );
    expect(transition.accepted).toBe(true);
    expect(transition.complete).toBe(false);

    const score = gameAdapter.calculateScore(transition.state, DEFAULT_CONFIG, dummyContext);
    expect(score).toBeGreaterThanOrEqual(0);
  });
});
