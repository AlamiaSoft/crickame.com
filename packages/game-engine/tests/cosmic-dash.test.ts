import { describe, it, expect } from 'vitest';
import {
  cosmicDashAdapter,
  createInitialCosmicDashState,
  applyCosmicDashCommand,
  DEFAULT_COSMIC_DASH_CONFIG,
  COSMIC_DASH_SECTORS,
  generateCosmicDashShareGrid,
  getSectorConfig,
} from '../src/games/cosmic-dash';

describe('Cosmic Dash Engine Integration', () => {
  it('conforms to platform GameAdapter contract', () => {
    expect(cosmicDashAdapter.manifest.id).toBe('cosmic-dash');
    expect(cosmicDashAdapter.manifest.status).toBe('active');
    expect(cosmicDashAdapter.manifest.mode).toBe('endless');
    expect(COSMIC_DASH_SECTORS.length).toBe(5);

    const context = {
      sessionId: 'engine-session-1',
      playerId: 'test-player-1',
      challengeDate: '2026-11-30',
      now: new Date().toISOString(),
    };

    const state = cosmicDashAdapter.createInitialState(DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(state.phase).toBe('START');
    expect(state.currentSector).toBe(1);
    expect(state.totalSectors).toBe(35);
    expect(state.score).toBe(0);

    // Launch game
    const started = cosmicDashAdapter.applyCommand(state, { type: 'START_GAME' }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(started.state.phase).toBe('PLAYING');

    // Simulate sector 1 clearance without reset of score
    started.state.score = 3500;
    const ticked = cosmicDashAdapter.applyCommand(started.state, { type: 'TICK', dt: 0.1 }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(ticked.state.phase).toBe('SECTOR_CLEAR');
    expect(ticked.state.events.some((e) => e.type === 'SECTOR_CLEARED')).toBe(true);

    // Transition to Sector 2: score must carry forward!
    const sector2 = cosmicDashAdapter.applyCommand(ticked.state, { type: 'NEXT_SECTOR' }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(sector2.state.phase).toBe('PLAYING');
    expect(sector2.state.currentSector).toBe(2);
    expect(sector2.state.score).toBeGreaterThanOrEqual(3500); // Cumulative score preserved!
  });

  it('procedurally generates 35 sectors across the 4 difficulty tiers', () => {
    const s6 = getSectorConfig(6);
    expect(s6.sector).toBe(6);
    expect(s6.speedMultiplier).toBeGreaterThanOrEqual(1.4);
    expect(s6.spawnRate).toBeGreaterThanOrEqual(0.04);

    const s16 = getSectorConfig(16);
    expect(s16.sector).toBe(16);
    expect(s16.speedMultiplier).toBeGreaterThan(s6.speedMultiplier);
    expect(s16.spawnRate).toBeGreaterThan(s6.spawnRate);

    const s30 = getSectorConfig(30);
    expect(s30.sector).toBe(30);
    expect(s30.speedMultiplier).toBeGreaterThan(s16.speedMultiplier);
    expect(s30.spawnRate).toBeGreaterThan(s16.spawnRate);
  });

  it('generates rich share grid with sector counts and stars', () => {
    const state = createInitialCosmicDashState(DEFAULT_COSMIC_DASH_CONFIG, true);
    state.score = 25000;
    state.currentSector = 5;
    state.totalSectors = 35;
    state.crystalsCollected = 14;
    const grid = generateCosmicDashShareGrid(state);
    expect(grid).toContain('Cosmic Dash - GAMEPAD.win');
    expect(grid).toContain('Sector 5/35');
    expect(grid).toContain('⭐⭐');
  });
});
