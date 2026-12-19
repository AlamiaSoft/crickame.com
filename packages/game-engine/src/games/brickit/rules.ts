import { buildBrickItLevel, DEFAULT_BRICKIT_CONFIG, getBrickItStageMeta } from './levels';
import type {
  BrickItBall,
  BrickItBrick,
  BrickItCommand,
  BrickItConfig,
  BrickItHitEvent,
  BrickItState,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createBallOnPaddle(paddleX: number, paddleY: number, paddleH: number, speed: number): BrickItBall {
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

export function getWingPadCenters(
  paddle: BrickItState['paddle'],
  wingPads: BrickItState['wingPads'],
  worldWidth: number,
): { leftX: number; rightX: number; y: number } {
  const halfW = wingPads.width / 2;
  const minGap = paddle.width / 2 + halfW + 10;
  const leftX = clamp(paddle.x - wingPads.offsetX, halfW + 8, Math.max(halfW + 8, paddle.x - minGap));
  const rightX = clamp(
    paddle.x + wingPads.offsetX,
    Math.min(worldWidth - halfW - 8, paddle.x + minGap),
    worldWidth - halfW - 8,
  );
  return { leftX, rightX, y: paddle.y - 6 };
}

export function createInitialBrickItState(
  config: BrickItConfig = DEFAULT_BRICKIT_CONFIG,
  level = 1,
): BrickItState {
  const safeLevel = Math.max(1, Math.min(config.totalLevels, Math.floor(level)));
  const bricks = buildBrickItLevel(safeLevel, config);
  const meta = getBrickItStageMeta(safeLevel);
  const paddleWidth = Math.max(110, 156 - Math.min(46, (safeLevel - 1) * 1.4));
  const paddleHeight = 18;
  const paddleY = config.worldHeight - 44;
  const paddleX = config.worldWidth / 2;
  const speed = Math.min(config.baseSpeed + 220, config.baseSpeed + (safeLevel - 1) * 8);

  return {
    phase: 'READY',
    level: safeLevel,
    stageName: meta.name,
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
    extraBalls: [],
    pierceTimer: 0,
    wingPads: {
      charges: 0,
      maxCharges: 6,
      width: 78,
      offsetX: 195,
    },
    melodyIndex: 0,
    bricks,
    lastEvents: [],
  };
}

function findDensestBrickTarget(
  bricks: readonly BrickItBrick[],
  originX: number,
  originY: number,
  excludeId: number,
): { x: number; y: number } | null {
  const alive = bricks.filter((b) => b.alive && b.id !== excludeId);
  if (alive.length === 0) return null;

  let bestScore = -1;
  let bestTarget = {
    x: alive[0]!.x + alive[0]!.width / 2,
    y: alive[0]!.y + alive[0]!.height / 2,
  };

  for (const cand of alive) {
    const cx = cand.x + cand.width / 2;
    const cy = cand.y + cand.height / 2;
    let neighbors = 0;
    for (const other of alive) {
      const ox = other.x + other.width / 2;
      const oy = other.y + other.height / 2;
      if (Math.hypot(ox - cx, oy - cy) <= 135) neighbors++;
    }
    const dist = Math.hypot(cx - originX, cy - originY);
    const score = neighbors * 100 - dist * 0.15;
    if (score > bestScore) {
      bestScore = score;
      bestTarget = { x: cx, y: cy };
    }
  }
  return bestTarget;
}

function hitTestAndReflectShape(ball: BrickItBall, b: BrickItBrick, pierceActive: boolean): boolean {
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;

  if (b.shape === 'circle') {
    const rBrick = Math.min(b.width, b.height) * 0.5;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const dist = Math.hypot(dx, dy);
    const hitDist = ball.radius + rBrick;
    if (dist > hitDist) return false;
    if (!pierceActive || b.hp > 1) {
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : -1;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
      }
      // Prevent flat trapped horizontal bouncing
      const minVy = ball.speed * 0.24;
      if (Math.abs(ball.vy) < minVy) {
        ball.vy = ball.vy >= 0 ? minVy : -minVy;
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;
      }
    }
    return true;
  }

  if (b.shape === 'diamond') {
    const rx = b.width * 0.52;
    const ry = b.height * 0.62;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const normDist = Math.abs(dx) / rx + Math.abs(dy) / ry;
    const padRatio = ball.radius / Math.min(rx, ry);
    if (normDist > 1 + padRatio * 0.72) return false;
    if (!pierceActive || b.hp > 1) {
      // 45° diagonal crystal facet reflection
      const nxRaw = (dx >= 0 ? 1 : -1) / rx;
      const nyRaw = (dy >= 0 ? 1 : -1) / ry;
      const nLen = Math.hypot(nxRaw, nyRaw) || 1;
      const nx = nxRaw / nLen;
      const ny = nyRaw / nLen;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
      }
    }
    return true;
  }

  // Standard AABB ('rect' and 'wide')
  const closestX = clamp(ball.x, b.x, b.x + b.width);
  const closestY = clamp(ball.y, b.y, b.y + b.height);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  if (dx * dx + dy * dy > ball.radius * ball.radius) return false;

  if (!pierceActive || b.hp > 1) {
    const overlapLeft = ball.x + ball.radius - b.x;
    const overlapRight = b.x + b.width - (ball.x - ball.radius);
    const overlapTop = ball.y + ball.radius - b.y;
    const overlapBottom = b.y + b.height - (ball.y - ball.radius);
    const minX = Math.min(overlapLeft, overlapRight);
    const minY = Math.min(overlapTop, overlapBottom);
    if (minX < minY) ball.vx = -ball.vx;
    else ball.vy = -ball.vy;
  }
  return true;
}

function brickBasePoints(kind: BrickItBrick['kind']): number {
  if (kind === 'gold') return 40;
  if (kind === 'nova' || kind === 'prism' || kind === 'beam') return 55;
  if (kind === 'pad') return 45;
  if (kind === 'bonus') return 25;
  return 15;
}

export function applyBrickItCommand(
  state: BrickItState,
  command: BrickItCommand,
  config: BrickItConfig = DEFAULT_BRICKIT_CONFIG,
): BrickItState {
  if (command.type === 'RESTART') {
    return createInitialBrickItState(config, 1);
  }

  if (command.type === 'SET_LEVEL') {
    return createInitialBrickItState(config, command.level);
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
    const nextBall = state.ball.attached ? { ...state.ball, x: nextX } : state.ball;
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
    const nextBall = state.ball.attached ? { ...state.ball, x: nextX } : state.ball;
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
  let score = state.score;
  let combo = state.combo;
  let maxCombo = state.maxCombo;
  let bricksBroken = state.bricksBroken;
  let lives = state.lives;
  let melodyIndex = state.melodyIndex;
  let pierceTimer = Math.max(0, state.pierceTimer - dt);
  const wingPads = { ...state.wingPads };
  const bricks = state.bricks.map((b) => ({ ...b }));
  const allBalls: BrickItBall[] = [
    { ...state.ball },
    ...state.extraBalls.map((eb) => ({ ...eb })),
  ];
  const spawnedExtras: BrickItBall[] = [];

  const pLeft = state.paddle.x - state.paddle.width / 2;
  const pRight = state.paddle.x + state.paddle.width / 2;
  const pTop = state.paddle.y - state.paddle.height / 2;
  const pBottom = state.paddle.y + state.paddle.height / 2;
  const wingPos = getWingPadCenters(state.paddle, wingPads, config.worldWidth);

  const survivingBalls: BrickItBall[] = [];

  for (const ball of allBalls) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Left / Right / Top walls
    if (ball.x - ball.radius <= 0) {
      ball.x = ball.radius;
      ball.vx = Math.abs(ball.vx);
      events.push({ type: 'wall', x: ball.x, y: ball.y });
    } else if (ball.x + ball.radius >= config.worldWidth) {
      ball.x = config.worldWidth - ball.radius;
      ball.vx = -Math.abs(ball.vx);
      events.push({ type: 'wall', x: ball.x, y: ball.y });
    }
    if (ball.y - ball.radius <= 0) {
      ball.y = ball.radius;
      ball.vy = Math.abs(ball.vy);
      events.push({ type: 'wall', x: ball.x, y: ball.y });
    }

    // Main paddle bounce
    if (
      ball.vy > 0 &&
      ball.y + ball.radius >= pTop &&
      ball.y - ball.radius <= pBottom &&
      ball.x + ball.radius >= pLeft &&
      ball.x - ball.radius <= pRight
    ) {
      ball.y = pTop - ball.radius;
      const hitOffset = clamp((ball.x - state.paddle.x) / (state.paddle.width / 2), -1, 1);
      const angle = hitOffset * (Math.PI * 0.37);
      ball.vx = Math.sin(angle) * ball.speed;
      ball.vy = -Math.cos(angle) * ball.speed;
      combo = 0;
      events.push({ type: 'paddle', x: ball.x, y: pTop });
    }

    // Flanking Wing Pads bounce (when charges > 0)
    if (wingPads.charges > 0 && ball.vy > 0) {
      const wpHalf = wingPads.width / 2;
      const wpTop = wingPos.y - 7;
      const wpBot = wingPos.y + 7;
      const hitLeft =
        ball.y + ball.radius >= wpTop &&
        ball.y - ball.radius <= wpBot &&
        ball.x + ball.radius >= wingPos.leftX - wpHalf &&
        ball.x - ball.radius <= wingPos.leftX + wpHalf;
      const hitRight =
        !hitLeft &&
        ball.y + ball.radius >= wpTop &&
        ball.y - ball.radius <= wpBot &&
        ball.x + ball.radius >= wingPos.rightX - wpHalf &&
        ball.x - ball.radius <= wingPos.rightX + wpHalf;
      if (hitLeft || hitRight) {
        ball.y = wpTop - ball.radius;
        // Redirect gently inward & upward for forgiving saves + trick angles
        const inwardAngle = hitLeft ? 0.34 : -0.34;
        ball.vx = Math.sin(inwardAngle) * ball.speed;
        ball.vy = -Math.cos(inwardAngle) * ball.speed;
        wingPads.charges = Math.max(0, wingPads.charges - 1);
        events.push({ type: 'wing_pad_bounce', x: ball.x, y: wpTop });
      }
    }

    // Brick collisions (max 1 primary brick per ball per tick, except piercing through 1-HP bricks)
    for (let i = 0; i < bricks.length; i++) {
      const b = bricks[i]!;
      if (!b.alive) continue;

      const hit = hitTestAndReflectShape(ball, b, pierceTimer > 0);
      if (!hit) continue;

      const bcx = b.x + b.width / 2;
      const bcy = b.y + b.height / 2;
      b.hp -= 1;
      combo += 1;
      melodyIndex += 1;
      if (combo > maxCombo) maxCombo = combo;

      const pts = brickBasePoints(b.kind) + Math.min(5, combo - 1) * 5;
      score += pts;

      // Auto-reward Wing Pads on every 6x combo streak
      if (combo > 0 && combo % 6 === 0 && wingPads.charges < 4) {
        wingPads.charges = Math.max(wingPads.charges, 4);
        events.push({ type: 'wing_pad_unlock', x: bcx, y: bcy });
      }

      if (b.hp <= 0) {
        b.alive = false;
        bricksBroken += 1;
        ball.speed = Math.min(config.baseSpeed + 260, ball.speed + 2.5);
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;

        if (b.kind === 'nova') {
          let chainCount = 1;
          pierceTimer = Math.max(pierceTimer, 3.5);
          for (const other of bricks) {
            if (!other.alive) continue;
            const ocx = other.x + other.width / 2;
            const ocy = other.y + other.height / 2;
            if (Math.hypot(ocx - bcx, ocy - bcy) <= 155) {
              other.hp -= 1;
              if (other.hp <= 0) {
                other.alive = false;
                bricksBroken += 1;
                score += brickBasePoints(other.kind);
              }
              chainCount++;
            }
          }
          events.push({ type: 'magic_nova', x: bcx, y: bcy, points: pts, combo, chainCount });
        } else if (b.kind === 'prism') {
          const target = findDensestBrickTarget(bricks, bcx, bcy, b.id);
          let baseAngle = Math.atan2(ball.vy, ball.vx);
          if (target) {
            baseAngle = Math.atan2(target.y - bcy, target.x - bcx);
            ball.vx = Math.cos(baseAngle) * ball.speed;
            ball.vy = Math.sin(baseAngle) * ball.speed;
          }
          if (state.extraBalls.length + spawnedExtras.length < 2) {
            const splitAngle = baseAngle + (ball.vx >= 0 ? -0.38 : 0.38);
            spawnedExtras.push({
              x: bcx,
              y: bcy,
              vx: Math.cos(splitAngle) * ball.speed,
              vy: Math.sin(splitAngle) * ball.speed,
              radius: ball.radius,
              speed: ball.speed,
              attached: false,
            });
          }
          events.push({ type: 'magic_prism', x: bcx, y: bcy, points: pts, combo, chainCount: 4 });
        } else if (b.kind === 'beam') {
          let chainCount = 1;
          for (const other of bricks) {
            if (!other.alive || other.row !== b.row) continue;
            if (other.kind === 'gold') {
              other.hp -= 1;
              if (other.hp <= 0) {
                other.alive = false;
                bricksBroken += 1;
                score += brickBasePoints(other.kind);
              }
            } else {
              other.alive = false;
              bricksBroken += 1;
              score += brickBasePoints(other.kind);
            }
            chainCount++;
          }
          events.push({
            type: 'magic_beam',
            x: bcx,
            y: bcy,
            rowY: bcy,
            points: pts,
            combo,
            chainCount,
          });
        } else if (b.kind === 'pad') {
          wingPads.charges = wingPads.maxCharges;
          events.push({ type: 'wing_pad_unlock', x: bcx, y: bcy, points: pts, combo });
        } else {
          events.push({ type: 'brick_break', x: bcx, y: bcy, points: pts, combo });
        }
      } else {
        events.push({ type: 'brick', x: bcx, y: bcy, points: pts, combo });
      }

      if (pierceTimer <= 0 || b.hp > 0) {
        break;
      }
    }

    if (ball.y - ball.radius <= config.worldHeight) {
      survivingBalls.push(ball);
    }
  }

  for (const extra of spawnedExtras) {
    if (survivingBalls.length < 3) survivingBalls.push(extra);
  }

  const bricksRemaining = bricks.reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);

  // Check level clear / full victory
  if (bricksRemaining === 0) {
    const clearBonus = state.level * 250 + lives * 50;
    score += clearBonus;
    const phase: BrickItState['phase'] = state.level >= config.totalLevels ? 'VICTORY' : 'LEVEL_CLEAR';
    events.push({ type: phase === 'VICTORY' ? 'victory' : 'level_clear', points: clearBonus });
    return {
      ...state,
      phase,
      score,
      combo,
      maxCombo,
      bricksBroken,
      bricksRemaining: 0,
      elapsedSeconds: state.elapsedSeconds + dt,
      ball: { ...(survivingBalls[0] ?? state.ball), attached: true },
      extraBalls: [],
      pierceTimer: 0,
      wingPads,
      melodyIndex,
      bricks,
      lastEvents: events,
    };
  }

  // All balls dropped below bottom edge -> lose 1 life
  if (survivingBalls.length === 0) {
    lives -= 1;
    combo = 0;
    if (lives <= 0) {
      events.push({ type: 'game_over' });
      return {
        ...state,
        phase: 'GAME_OVER',
        lives: 0,
        score,
        combo: 0,
        maxCombo,
        bricksBroken,
        bricksRemaining,
        elapsedSeconds: state.elapsedSeconds + dt,
        ball: { x: state.paddle.x, y: state.paddle.y, vx: 0, vy: 0, radius: state.ball.radius, speed: state.ball.speed, attached: true },
        extraBalls: [],
        pierceTimer: 0,
        wingPads,
        melodyIndex,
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
      ball: createBallOnPaddle(state.paddle.x, state.paddle.y, state.paddle.height, state.ball.speed),
      extraBalls: [],
      pierceTimer: 0,
      wingPads,
      melodyIndex,
      bricks,
      lastEvents: events,
    };
  }

  return {
    ...state,
    phase: 'PLAYING',
    score,
    lives,
    combo,
    maxCombo,
    bricksBroken,
    bricksRemaining,
    elapsedSeconds: state.elapsedSeconds + dt,
    ball: survivingBalls[0]!,
    extraBalls: survivingBalls.slice(1),
    pierceTimer,
    wingPads,
    melodyIndex,
    bricks,
    lastEvents: events,
  };
}

export function calculateBrickItScore(state: BrickItState): number {
  return Math.max(0, Math.round(state.score));
}
