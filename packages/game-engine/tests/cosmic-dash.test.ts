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
    expect(state.totalSectors).toBe(5);
    expect(state.score).toBe(0);

    // Launch game
    const started = cosmicDashAdapter.applyCommand(state, { type: 'START_GAME' }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(started.state.phase).toBe('PLAYING');

    // Simulate sector 1 clearance without reset of score
    started.state.score = 4500;
    const ticked = cosmicDashAdapter.applyCommand(started.state, { type: 'TICK', dt: 0.1 }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(ticked.state.phase).toBe('SECTOR_CLEAR');
    expect(ticked.state.events.some((e) => e.type === 'SECTOR_CLEARED')).toBe(true);

    // Transition to Sector 2: score must carry forward!
    const sector2 = cosmicDashAdapter.applyCommand(ticked.state, { type: 'NEXT_SECTOR' }, DEFAULT_COSMIC_DASH_CONFIG, context);
    expect(sector2.state.phase).toBe('PLAYING');
    expect(sector2.state.currentSector).toBe(2);
    expect(sector2.state.score).toBeGreaterThanOrEqual(4500); // Cumulative score preserved!
  });

  it('procedurally generates extended sectors beyond 5 with escalating difficulty', () => {
    const s6 = getSectorConfig(6);
    expect(s6.sector).toBe(6);
    expect(s6.speedMultiplier).toBeGreaterThan(2.2);
    expect(s6.spawnRate).toBeGreaterThan(0.085);
    expect(s6.targetScore).toBeGreaterThan(35000);

    const s10 = getSectorConfig(10);
    expect(s10.sector).toBe(10);
    expect(s10.speedMultiplier).toBeGreaterThan(s6.speedMultiplier);
    expect(s10.targetScore).toBeGreaterThan(s6.targetScore);
  });

  it('generates rich share grid with sector counts and stars', () => {
    const state = createInitialCosmicDashState(DEFAULT_COSMIC_DASH_CONFIG, true);
    state.score = 15200;
    state.currentSector = 5;
    state.isVictory = true;
    state.crystalsCollected = 14;
    const grid = generateCosmicDashShareGrid(state);
    expect(grid).toContain('Cosmic Dash - GAMEPAD.win');
    expect(grid).toContain('Sector 5/5');
    expect(grid).toContain('⭐⭐⭐');
  });
});
