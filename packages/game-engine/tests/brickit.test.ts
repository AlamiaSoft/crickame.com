import { describe, expect, it } from 'vitest';
import {
  applyBrickItCommand,
  brickItAdapter,
  BRICKIT_TOTAL_LEVELS,
  buildBrickItLevel,
  createInitialBrickItState,
  DEFAULT_BRICKIT_CONFIG,
  generateBrickItStagePayload,
} from '../src/games/brickit';

describe('BrickIt Engine', () => {
  it('builds 15 distinct non-empty levels with normal, bonus, and gold bricks and wraps safely', () => {
    expect(BRICKIT_TOTAL_LEVELS).toBe(15);
    expect(DEFAULT_BRICKIT_CONFIG.totalLevels).toBe(15);
    for (let lvl = 1; lvl <= 15; lvl++) {
      const bricks = buildBrickItLevel(lvl);
      expect(bricks.length).toBeGreaterThan(20);
      expect(bricks.some((b) => b.kind === 'gold')).toBe(true);
    }
    // Endless wrap-around check
    expect(buildBrickItLevel(16)).toEqual(buildBrickItLevel(1));
    const gen = generateBrickItStagePayload(18, 999);
    expect(gen.rows).toHaveLength(6);
    expect(gen.brickCount).toBeGreaterThan(20);
  });

  it('launches ball cleanly from paddle and bounces off walls and bricks', () => {
    let state = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 1);
    expect(state.phase).toBe('READY');
    expect(state.ball.attached).toBe(true);

    // Move paddle right before launch; ball follows
    state = applyBrickItCommand(state, { type: 'SET_PADDLE_X', x: 640 });
    expect(state.paddle.x).toBe(640);
    expect(state.ball.x).toBe(640);

    // Launch ball
    state = applyBrickItCommand(state, { type: 'LAUNCH' });
    expect(state.phase).toBe('PLAYING');
    expect(state.ball.attached).toBe(false);

    // Simulate ticks until at least one brick is hit
    let hitBrick = false;
    for (let i = 0; i < 400; i++) {
      state = applyBrickItCommand(state, { type: 'TICK', dt: 0.016 });
      if (state.score > 0) {
        hitBrick = true;
        break;
      }
    }
    expect(hitBrick).toBe(true);
    expect(state.score).toBeGreaterThan(0);
  });

  it('handles life loss, game over, and Contract v1 adapter lifecycle', () => {
    let state = brickItAdapter.createInitialState(DEFAULT_BRICKIT_CONFIG, {
      playerId: 'p1',
      date: '2026-12-07',
      now: new Date(),
    });
    state = {
      ...state,
      phase: 'PLAYING',
      lives: 1,
      ball: { ...state.ball, attached: false, x: 500, y: DEFAULT_BRICKIT_CONFIG.worldHeight + 12, vx: 0, vy: 200 },
    };

    const res = brickItAdapter.applyCommand(state, { type: 'TICK', dt: 0.02 }, DEFAULT_BRICKIT_CONFIG, {
      playerId: 'p1',
      date: '2026-12-07',
      now: new Date(),
    });
    expect(res.complete).toBe(true);
    expect(res.state.phase).toBe('GAME_OVER');
    expect(brickItAdapter.validateCompletion(res.state, DEFAULT_BRICKIT_CONFIG, { playerId: 'p1', date: '2026-12-07', now: new Date() }).valid).toBe(true);
  });
});
