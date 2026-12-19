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
  it('builds 40 progressive pixel-art stages with light onboarding, mixed shapes, and magic bricks', () => {
    expect(BRICKIT_TOTAL_LEVELS).toBe(40);
    expect(DEFAULT_BRICKIT_CONFIG.totalLevels).toBe(40);

    const stage1 = buildBrickItLevel(1);
    expect(stage1.length).toBeGreaterThanOrEqual(16);
    expect(stage1.length).toBeLessThanOrEqual(24);
    expect(stage1.some((b) => b.kind === 'prism')).toBe(true);
    expect(stage1.some((b) => b.shape === 'circle')).toBe(true);

    let sawDiamond = false;
    let sawWide = false;
    let sawNova = false;
    let sawBeam = false;
    let sawPad = false;
    for (let lvl = 1; lvl <= 40; lvl++) {
      const bricks = buildBrickItLevel(lvl);
      expect(bricks.length).toBeGreaterThanOrEqual(16);
      if (bricks.some((b) => b.shape === 'diamond')) sawDiamond = true;
      if (bricks.some((b) => b.shape === 'wide')) sawWide = true;
      if (bricks.some((b) => b.kind === 'nova')) sawNova = true;
      if (bricks.some((b) => b.kind === 'beam')) sawBeam = true;
      if (bricks.some((b) => b.kind === 'pad')) sawPad = true;
    }
    expect(sawDiamond && sawWide && sawNova && sawBeam && sawPad).toBe(true);

    // Stage > 40 generates cleanly via procedural pixel-art bitmap seeder
    const gen = generateBrickItStagePayload(45, 999);
    expect(gen.rows.length).toBeGreaterThanOrEqual(5);
    expect(gen.brickCount).toBeGreaterThan(20);
    expect(gen.magicCount).toBeGreaterThanOrEqual(2);
  });

  it('triggers nova shockwave + pierce, prism twin-ball split, beam row clear, wing pads, and SET_LEVEL', () => {
    // 1. SET_LEVEL jumps cleanly
    let state = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 1);
    state = applyBrickItCommand(state, { type: 'SET_LEVEL', level: 7 });
    expect(state.level).toBe(7);
    expect(state.stageName).toBe('Cat Face');

    // 2. Nova brick shockwave + pierceTimer
    const novaBrick = state.bricks.find((b) => b.kind === 'nova')!;
    expect(novaBrick).toBeDefined();
    state = {
      ...state,
      phase: 'PLAYING',
      ball: {
        ...state.ball,
        attached: false,
        x: novaBrick.x + novaBrick.width / 2,
        y: novaBrick.y + novaBrick.height / 2,
        vx: 0,
        vy: -400,
      },
    };
    state = applyBrickItCommand(state, { type: 'TICK', dt: 0.01 });
    expect(state.pierceTimer).toBeGreaterThan(3);
    expect(state.lastEvents.some((e) => e.type === 'magic_nova')).toBe(true);

    // 3. Prism brick spawns Twin Ball + redirects velocity
    let pState = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 1);
    const prismBrick = pState.bricks.find((b) => b.kind === 'prism')!;
    pState = {
      ...pState,
      phase: 'PLAYING',
      ball: {
        ...pState.ball,
        attached: false,
        x: prismBrick.x + prismBrick.width / 2,
        y: prismBrick.y + prismBrick.height / 2,
        vx: 0,
        vy: -400,
      },
    };
    pState = applyBrickItCommand(pState, { type: 'TICK', dt: 0.01 });
    expect(pState.extraBalls.length).toBeGreaterThanOrEqual(1);
    expect(pState.lastEvents.some((e) => e.type === 'magic_prism')).toBe(true);

    // 4. Beam brick clears row
    let bState = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 3);
    const beamBrick = bState.bricks.find((b) => b.kind === 'beam')!;
    bState = {
      ...bState,
      phase: 'PLAYING',
      ball: {
        ...bState.ball,
        attached: false,
        x: beamBrick.x + beamBrick.width / 2,
        y: beamBrick.y + beamBrick.height / 2,
        vx: 0,
        vy: -400,
      },
    };
    bState = applyBrickItCommand(bState, { type: 'TICK', dt: 0.01 });
    expect(bState.lastEvents.some((e) => e.type === 'magic_beam')).toBe(true);

    // 5. Pad brick unlocks 6 Wing Pad catches and bouncing decrements charge
    let wState = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 2);
    const padBrick = wState.bricks.find((b) => b.kind === 'pad')!;
    wState = {
      ...wState,
      phase: 'PLAYING',
      ball: {
        ...wState.ball,
        attached: false,
        x: padBrick.x + padBrick.width / 2,
        y: padBrick.y + padBrick.height / 2,
        vx: 0,
        vy: -400,
      },
    };
    wState = applyBrickItCommand(wState, { type: 'TICK', dt: 0.01 });
    expect(wState.wingPads.charges).toBe(6);
    expect(wState.lastEvents.some((e) => e.type === 'wing_pad_unlock')).toBe(true);

    // Simulate ball bouncing on left wing pad
    const leftWingX = wState.paddle.x - wState.wingPads.offsetX;
    wState = {
      ...wState,
      ball: {
        ...wState.ball,
        x: leftWingX,
        y: wState.paddle.y - 10,
        vx: 0,
        vy: 300,
      },
    };
    wState = applyBrickItCommand(wState, { type: 'TICK', dt: 0.01 });
    expect(wState.wingPads.charges).toBe(5);
    expect(wState.ball.vy).toBeLessThan(0);
    expect(wState.lastEvents.some((e) => e.type === 'wing_pad_bounce')).toBe(true);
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
