import { describe, it, expect } from 'vitest';
import {
  applyGalaxyInvadersCommand,
  buildGalaxyInvadersShareText,
  buildWaveDefinition,
  createInitialGalaxyInvadersState,
  DEFAULT_GALAXY_INVADERS_CONFIG,
  GALAXY_INVADERS_WAVE_TEMPLATES_COUNT,
  galaxyInvadersAdapter,
  generateGalaxyInvadersWavePayload,
} from '../src/games/galaxy-invaders';

const CTX = {
  sessionId: 'sess-gi-1',
  playerId: 'player-1',
  challengeDate: '2026-12-08',
  now: '2026-12-08T12:00:00Z',
};

describe('Galaxy Invaders — Pure Engine & Contract v1 Adapter', () => {
  it('initializes Wave 1 with 3 destructible energy bunkers and deterministic formation', () => {
    const s1 = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 1);
    const s2 = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 1);
    expect(s1.phase).toBe('READY');
    expect(s1.wave).toBe(1);
    expect(s1.invaders.length).toBeGreaterThan(20);
    expect(s1.boss).toBeNull();
    expect(s1.shields.length).toBe(15); // 3 bunkers x 5 blocks
    expect(s1.rngState).toBe(s2.rngState);
  });

  it('auto-fires while holding/moving and unleashes 5-bolt manual plasma burst with cooldown', () => {
    let state = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 1);
    state = applyGalaxyInvadersCommand(state, { type: 'START' });
    state = applyGalaxyInvadersCommand(state, { type: 'SET_PLAYER_X', x: 480, firing: true });
    state = applyGalaxyInvadersCommand(state, { type: 'TICK', dt: 0.016 });

    expect(state.projectiles.filter((p) => p.from === 'player').length).toBe(1);
    expect(state.lastEvents.some((e) => e.type === 'shoot')).toBe(true);

    // Trigger manual burst
    const beforeBurst = state.projectiles.length;
    state = applyGalaxyInvadersCommand(state, { type: 'BURST' });
    expect(state.projectiles.length).toBe(beforeBurst + 5);
    expect(state.player.burstCooldown).toBeGreaterThan(3);
    expect(state.lastEvents.some((e) => e.type === 'burst')).toBe(true);

    // Second burst immediately is ignored due to cooldown
    const countAfterFirst = state.projectiles.length;
    state = applyGalaxyInvadersCommand(state, { type: 'BURST' });
    expect(state.projectiles.length).toBe(countAfterFirst);
  });

  it('applies weapon upgrades & shield repair on power-up pickup', () => {
    let state = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 1);
    state = applyGalaxyInvadersCommand(state, { type: 'START' });
    state = {
      ...state,
      powerUps: [{ id: 9001, kind: 'spread', x: state.player.x, y: state.player.y - 4, vy: 100, radius: 14 }],
    };
    state = applyGalaxyInvadersCommand(state, { type: 'TICK', dt: 0.016 });
    expect(state.player.weapon).toBe('spread');
    expect(state.player.weaponTimer).toBeGreaterThan(10);
    expect(state.lastEvents.some((e) => e.type === 'powerup')).toBe(true);
  });

  it('transitions Wave 5 Dreadnought Boss kill -> BOSS_CLEAR -> Endless Wave 6 unlock', () => {
    let state = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 5);
    state = applyGalaxyInvadersCommand(state, { type: 'START' });
    expect(state.boss).not.toBeNull();
    expect(state.boss?.alive).toBe(true);

    // Clear escorts and drop boss to 1 HP with a player bolt right on top of it
    state = {
      ...state,
      invaders: state.invaders.map((i) => ({ ...i, alive: false })),
      boss: { ...state.boss!, hp: 1 },
      projectiles: [
        {
          id: 9999,
          from: 'player',
          x: state.boss!.x,
          y: state.boss!.y,
          vx: 0,
          vy: -500,
          radius: 6,
          damage: 2,
          color: '#FFC21C',
        },
      ],
    };

    state = applyGalaxyInvadersCommand(state, { type: 'TICK', dt: 0.016 });
    expect(state.phase).toBe('BOSS_CLEAR');
    expect(state.endlessUnlocked).toBe(true);
    expect(state.boss?.alive).toBe(false);

    // Continue into Endless Mode Wave 6
    const endless = applyGalaxyInvadersCommand(state, { type: 'CONTINUE_ENDLESS' });
    expect(endless.phase).toBe('PLAYING');
    expect(endless.wave).toBe(6);
    expect(endless.inEndless).toBe(true);
    expect(endless.invaders.length).toBeGreaterThan(0);

    // Or finish campaign cleanly -> VICTORY
    const victory = applyGalaxyInvadersCommand(state, { type: 'FINISH_CAMPAIGN' });
    expect(victory.phase).toBe('VICTORY');
    expect(galaxyInvadersAdapter.validateCompletion(victory, DEFAULT_GALAXY_INVADERS_CONFIG, CTX).valid).toBe(true);
    expect(galaxyInvadersAdapter.calculateScore(victory, DEFAULT_GALAXY_INVADERS_CONFIG, CTX)).toBeGreaterThan(1500);
  });

  it('triggers GAME_OVER when last life is lost and formats canonical play.gamepad.win share text', () => {
    let state = createInitialGalaxyInvadersState(DEFAULT_GALAXY_INVADERS_CONFIG, 1);
    state = applyGalaxyInvadersCommand(state, { type: 'START' });
    state = {
      ...state,
      lives: 1,
      score: 1250,
      kills: 14,
      maxCombo: 6,
      projectiles: [
        {
          id: 8888,
          from: 'enemy',
          x: state.player.x,
          y: state.player.y,
          vx: 0,
          vy: 280,
          radius: 5,
          damage: 1,
          color: '#FF4D6D',
        },
      ],
    };

    const res = galaxyInvadersAdapter.applyCommand(state, { type: 'TICK', dt: 0.016 }, DEFAULT_GALAXY_INVADERS_CONFIG, CTX);
    expect(res.complete).toBe(true);
    expect(res.state.phase).toBe('GAME_OVER');

    const share = buildGalaxyInvadersShareText(res.state);
    expect(share).toContain('https://play.gamepad.win/arcade/galaxy-invaders');
    expect(share).not.toContain('workers.dev');
  });

  it('ships 12 distinct wave templates and 3 Dreadnought boss tiers', () => {
    expect(GALAXY_INVADERS_WAVE_TEMPLATES_COUNT).toBe(12);
    const waveTitles = new Set<string>();
    for (let w = 1; w <= 12; w++) {
      const payload = generateGalaxyInvadersWavePayload(w, 2026);
      expect(payload.rows.length).toBeGreaterThan(0);
      waveTitles.add(payload.title);
    }
    expect(waveTitles.size).toBe(12);

    const b1 = buildWaveDefinition(5, DEFAULT_GALAXY_INVADERS_CONFIG);
    const b2 = buildWaveDefinition(10, DEFAULT_GALAXY_INVADERS_CONFIG);
    const b3 = buildWaveDefinition(15, DEFAULT_GALAXY_INVADERS_CONFIG);
    expect(b1.boss?.name).toBe('Sector 5 Dreadnought');
    expect(b2.boss?.name).toBe('Nebula Carrier Mk.II');
    expect(b3.boss?.name).toBe('Omega Dreadnought Mk.III');
    expect(b3.boss!.maxHp).toBeGreaterThan(b2.boss!.maxHp);
    expect(b2.boss!.maxHp).toBeGreaterThan(b1.boss!.maxHp);
  });
});
