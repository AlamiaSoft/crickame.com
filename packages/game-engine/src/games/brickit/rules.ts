import { buildBrickItLevel, DEFAULT_BRICKIT_CONFIG } from './levels';
import type {
  BrickItCommand,
  BrickItConfig,
  BrickItHitEvent,
  BrickItState,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createBallOnPaddle(paddleX: number, paddleY: number, paddleH: number, speed: number) {
  const radius = 10;
  return {
    x: paddleX,
    y: paddleY - paddleH / 2 - radius - 2,
    vx: speed * 0.42,
    vy: -speed * 0.91,
    radius,
    speed,
    attached: true,
  };
}

export function createInitialBrickItState(
  config: BrickItConfig = DEFAULT_BRICKIT_CONFIG,
  level = 1
): BrickItState {
  const bricks = buildBrickItLevel(level, config);
  const paddleWidth = Math.max(110, 152 - (level - 1) * 7);
  const paddleHeight = 18;
  const paddleY = config.worldHeight - 44;
  const paddleX = config.worldWidth / 2;
  const speed = config.baseSpeed + (level - 1) * 42;

  return {
    phase: 'READY',
    level,
    score: 0,
    lives: config.lives,
    combo: 0,
    maxCombo: 0,
    bricksBroken: 0,
    bricksRemaining: bricks.length,
    elapsedSeconds: 0,
    paddle: {
      x: paddleX,
      y: paddleY,
      width: paddleWidth,
      height: paddleHeight,
    },
    ball: createBallOnPaddle(paddleX, paddleY, paddleHeight, speed),
    bricks,
    lastEvents: [],
  };
}

export function applyBrickItCommand(
  state: BrickItState,
  command: BrickItCommand,
  config: BrickItConfig = DEFAULT_BRICKIT_CONFIG
): BrickItState {
  if (command.type === 'RESTART') {
    return createInitialBrickItState(config, 1);
  }

  if (command.type === 'NEXT_LEVEL') {
    if (state.phase !== 'LEVEL_CLEAR') return state;
    const nextLevel = state.level + 1;
    const base = createInitialBrickItState(config, nextLevel);
    return {
      ...base,
      score: state.score,
      lives: Math.min(config.lives, state.lives + 1),
      maxCombo: state.maxCombo,
      bricksBroken: state.bricksBroken,
      elapsedSeconds: state.elapsedSeconds,
    };
  }

  if (command.type === 'SET_PADDLE_X') {
    if (state.phase === 'GAME_OVER' || state.phase === 'VICTORY') return state;
    const half = state.paddle.width / 2;
    const nextX = clamp(command.x, half + 8, config.worldWidth - half - 8);
    const nextBall = state.ball.attached
      ? { ...state.ball, x: nextX }
      : state.ball;
    return {
      ...state,
      paddle: { ...state.paddle, x: nextX },
      ball: nextBall,
      lastEvents: [],
    };
  }

  if (command.type === 'MOVE_PADDLE') {
    if (state.phase === 'GAME_OVER' || state.phase === 'VICTORY' || command.dir === 0) return state;
    const paddleSpeed = 760;
    const dt = Math.min(0.05, Math.max(0, command.dt));
    const half = state.paddle.width / 2;
    const nextX = clamp(state.paddle.x + command.dir * paddleSpeed * dt, half + 8, config.worldWidth - half - 8);
    const nextBall = state.ball.attached
      ? { ...state.ball, x: nextX }
      : state.ball;
    return {
      ...state,
      paddle: { ...state.paddle, x: nextX },
      ball: nextBall,
      lastEvents: [],
    };
  }

  if (command.type === 'LAUNCH') {
    if (state.phase === 'READY' && state.ball.attached) {
      const speed = state.ball.speed;
      // Slight deterministic launch angle based on paddle position
      const norm = clamp((state.paddle.x / config.worldWidth - 0.5) * 1.4, -0.55, 0.55);
      const angle = norm === 0 ? 0.32 : norm;
      return {
        ...state,
        phase: 'PLAYING',
        ball: {
          ...state.ball,
          attached: false,
          vx: Math.sin(angle) * speed,
          vy: -Math.cos(angle) * speed,
        },
        lastEvents: [{ type: 'paddle', x: state.paddle.x, y: state.paddle.y }],
      };
    }
    return state;
  }

  // TICK
  if (state.phase !== 'PLAYING') {
    return { ...state, lastEvents: [] };
  }

  const dt = Math.min(0.035, Math.max(0.001, command.dt));
  const events: BrickItHitEvent[] = [];
  let { x, y, vx, vy, radius, speed } = state.ball;
  let score = state.score;
  let combo = state.combo;
  let maxCombo = state.maxCombo;
  let bricksBroken = state.bricksBroken;
  let lives = state.lives;
  let phase: BrickItState['phase'] = state.phase;
  const bricks = state.bricks.map((b) => ({ ...b }));

  x += vx * dt;
  y += vy * dt;

  // Left & Right wall bounce
  if (x - radius <= 0) {
    x = radius;
    vx = Math.abs(vx);
    events.push({ type: 'wall', x, y });
  } else if (x + radius >= config.worldWidth) {
    x = config.worldWidth - radius;
    vx = -Math.abs(vx);
    events.push({ type: 'wall', x, y });
  }

  // Top wall bounce
  if (y - radius <= 0) {
    y = radius;
    vy = Math.abs(vy);
    events.push({ type: 'wall', x, y });
  }

  // Paddle bounce
  const pLeft = state.paddle.x - state.paddle.width / 2;
  const pRight = state.paddle.x + state.paddle.width / 2;
  const pTop = state.paddle.y - state.paddle.height / 2;
  const pBottom = state.paddle.y + state.paddle.height / 2;

  if (vy > 0 && y + radius >= pTop && y - radius <= pBottom && x + radius >= pLeft && x - radius <= pRight) {
    y = pTop - radius;
    const hitOffset = clamp((x - state.paddle.x) / (state.paddle.width / 2), -1, 1);
    const maxBounceAngle = Math.PI * 0.37; // ~66 deg max so ball never goes flat horizontal
    const angle = hitOffset * maxBounceAngle;
    vx = Math.sin(angle) * speed;
    vy = -Math.cos(angle) * speed;
    combo = 0;
    events.push({ type: 'paddle', x, y: pTop });
  }

  // Brick collisions (one primary hit per sub-step to avoid double-flipping velocity)
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i]!;
    if (!b.alive) continue;

    const closestX = clamp(x, b.x, b.x + b.width);
    const closestY = clamp(y, b.y, b.y + b.height);
    const dx = x - closestX;
    const dy = y - closestY;

    if (dx * dx + dy * dy <= radius * radius) {
      // Determine dominant bounce axis
      const overlapLeft = x + radius - b.x;
      const overlapRight = b.x + b.width - (x - radius);
      const overlapTop = y + radius - b.y;
      const overlapBottom = b.y + b.height - (y - radius);
      const minX = Math.min(overlapLeft, overlapRight);
      const minY = Math.min(overlapTop, overlapBottom);

      if (minX < minY) {
        vx = -vx;
      } else {
        vy = -vy;
      }

      b.hp -= 1;
      combo += 1;
      if (combo > maxCombo) maxCombo = combo;

      const basePts = b.kind === 'gold' ? 40 : b.kind === 'bonus' ? 25 : 15;
      const pts = basePts + Math.min(5, combo - 1) * 5;
      score += pts;

      if (b.hp <= 0) {
        b.alive = false;
        bricksBroken += 1;
        // Slight speed ramp as bricks clear (capped ear/hand-friendly)
        speed = Math.min(config.baseSpeed + 260, speed + 3.5);
        const mag = Math.hypot(vx, vy) || 1;
        vx = (vx / mag) * speed;
        vy = (vy / mag) * speed;
        events.push({
          type: 'brick_break',
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          points: pts,
          combo,
        });
      } else {
        events.push({
          type: 'brick',
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          points: pts,
          combo,
        });
      }
      break;
    }
  }

  const bricksRemaining = bricks.reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);

  // Check level clear / full victory
  if (bricksRemaining === 0) {
    const clearBonus = state.level * 250 + lives * 50;
    score += clearBonus;
    if (state.level >= config.totalLevels) {
      phase = 'VICTORY';
      events.push({ type: 'victory', points: clearBonus });
    } else {
      phase = 'LEVEL_CLEAR';
      events.push({ type: 'level_clear', points: clearBonus });
    }
    return {
      ...state,
      phase,
      score,
      combo,
      maxCombo,
      bricksBroken,
      bricksRemaining: 0,
      elapsedSeconds: state.elapsedSeconds + dt,
      ball: { x, y, vx, vy, radius, speed, attached: true },
      bricks,
      lastEvents: events,
    };
  }

  // Ball missed bottom edge
  if (y - radius > config.worldHeight) {
    lives -= 1;
    combo = 0;
    if (lives <= 0) {
      phase = 'GAME_OVER';
      events.push({ type: 'game_over' });
      return {
        ...state,
        phase,
        lives: 0,
        score,
        combo: 0,
        maxCombo,
        bricksBroken,
        bricksRemaining,
        elapsedSeconds: state.elapsedSeconds + dt,
        ball: { x, y, vx: 0, vy: 0, radius, speed, attached: true },
        bricks,
        lastEvents: events,
      };
    }

    events.push({ type: 'life_lost' });
    return {
      ...state,
      phase: 'READY',
      lives,
      score,
      combo: 0,
      maxCombo,
      bricksBroken,
      bricksRemaining,
      elapsedSeconds: state.elapsedSeconds + dt,
      ball: createBallOnPaddle(state.paddle.x, state.paddle.y, state.paddle.height, speed),
      bricks,
      lastEvents: events,
    };
  }

  return {
    ...state,
    phase,
    score,
    lives,
    combo,
    maxCombo,
    bricksBroken,
    bricksRemaining,
    elapsedSeconds: state.elapsedSeconds + dt,
    ball: { x, y, vx, vy, radius, speed, attached: false },
    bricks,
    lastEvents: events,
  };
}

export function calculateBrickItScore(state: BrickItState): number {
  return Math.max(0, Math.round(state.score));
}
