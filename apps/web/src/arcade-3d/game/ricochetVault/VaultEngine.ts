import {
  BALL_GROWTH_TIERS,
  BALLS_PER_STAGE,
  BumperRuntime,
  CEIL_Y,
  FLOOR_Y,
  GlassShardFx,
  LEFT_X,
  RIGHT_X,
  ShockwaveFx,
  StackPieceRuntime,
  SteelWallRuntime,
  TrajectoryPreview,
  VaultBallRuntime,
  VaultCalloutFx,
  VaultHudSnapshot,
  VaultMode,
  VaultPhase,
  VaultRenderSnapshot,
  VaultStageSpec,
  VAULT_H,
  VAULT_W,
} from './types';
import { vaultAudio } from './VaultAudio';

const GRAVITY = 940;
const FIXED_DT = 1 / 120;
const MIN_LAUNCH_SPEED = 420;
const MAX_LAUNCH_SPEED = 1140;
const MAX_BALL_SPEED = 1380;
const BOUNCE_DEBOUNCE = 0.062;

interface CircleOBBHit {
  nx: number;
  ny: number;
  penetration: number;
  contactX: number;
  contactY: number;
}

/** Exact circle vs oriented-rectangle closest-point collision test */
function testCircleOBB(
  cx: number,
  cy: number,
  r: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  bAngle: number
): CircleOBBHit | null {
  const cos = Math.cos(-bAngle);
  const sin = Math.sin(-bAngle);
  const dx = cx - bx;
  const dy = cy - by;

  // Transform circle center into box local frame
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const hw = bw * 0.5;
  const hh = bh * 0.5;

  const clampedX = Math.max(-hw, Math.min(hw, lx));
  const clampedY = Math.max(-hh, Math.min(hh, ly));

  let diffX = lx - clampedX;
  let diffY = ly - clampedY;
  const distSq = diffX * diffX + diffY * diffY;

  if (distSq >= r * r) return null;

  let lnx = 0;
  let lny = 0;
  let pen = 0;

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    lnx = diffX / dist;
    lny = diffY / dist;
    pen = r - dist;
  } else {
    // Center is inside box -> push out nearest face
    const ox = hw - Math.abs(lx);
    const oy = hh - Math.abs(ly);
    if (ox < oy) {
      lnx = lx >= 0 ? 1 : -1;
      pen = ox + r;
    } else {
      lny = ly >= 0 ? 1 : -1;
      pen = oy + r;
    }
  }

  // Transform normal and contact back to world space
  const wCos = Math.cos(bAngle);
  const wSin = Math.sin(bAngle);
  const nx = lnx * wCos - lny * wSin;
  const ny = lnx * wSin + lny * wCos;
  const contactX = bx + (clampedX * wCos - clampedY * wSin);
  const contactY = by + (clampedX * wSin + clampedY * wCos);

  return { nx, ny, penetration: pen, contactX, contactY };
}

export interface VaultEngineCallbacks {
  onHudChange: (hud: VaultHudSnapshot) => void;
  onStageComplete: (result: {
    stageId: string;
    stageIndex: number;
    mode: VaultMode;
    endlessWave: number;
    kineticDamage: number;
    totalRunDamage: number;
    starsEarned: number;
    ballsLeft: number;
  }) => void;
  onStageFailed: (result: {
    stageId: string;
    stageIndex: number;
    mode: VaultMode;
    endlessWave: number;
    kineticDamage: number;
    totalRunDamage: number;
  }) => void;
}

export class VaultEngine {
  private callbacks: VaultEngineCallbacks;
  private mode: VaultMode = 'campaign';
  private stage!: VaultStageSpec;
  private endlessWave = 1;
  private phase: VaultPhase = 'aiming';

  private steelWalls: SteelWallRuntime[] = [];
  private bumpers: BumperRuntime[] = [];
  private pieces: StackPieceRuntime[] = [];
  private ball: VaultBallRuntime | null = null;
  private shockwaves: ShockwaveFx[] = [];
  private shards: GlassShardFx[] = [];
  private callouts: VaultCalloutFx[] = [];

  private ballsLeft = BALLS_PER_STAGE;
  private targetsTotal = 0;
  private targetsRemaining = 0;
  private glassTotal = 0;
  private glassRemaining = 0;

  private kineticDamage = 0;
  private totalRunDamage = 0;
  private bestDamage = 0;
  private liveStars = 0;
  private starsEarned = 0;
  private maxTierReached = 0;

  private aimAngle = -0.62; // Up-right default
  private aimPower = 0.78;
  private isAimingDrag = false;
  private cachedPreview: TrajectoryPreview | null = null;
  private previewDirty = true;

  private screenShake = 0;
  private hitStop = 0;
  private wreckingHitStopCd = 0;
  private crystalDeflectCalloutCd = 0;
  private settlingTimer = 0;
  private outcomeElapsed = 0;
  private fireworkTimer = 0;
  private time = 0;
  private accumulator = 0;
  private hudThrottle = 0;
  private nextId = 1;

  constructor(callbacks: VaultEngineCallbacks, bestDamage = 0) {
    this.callbacks = callbacks;
    this.bestDamage = bestDamage;
  }

  public setBestDamage(best: number): void {
    this.bestDamage = Math.max(this.bestDamage, best);
  }

  public loadStage(
    stage: VaultStageSpec,
    mode: VaultMode,
    options?: { keepScore?: boolean; endlessWave?: number }
  ): void {
    this.stage = stage;
    this.mode = mode;
    this.endlessWave = options?.endlessWave ?? 1;
    if (!options?.keepScore) {
      this.totalRunDamage = 0;
    }

    this.phase = 'aiming';
    this.ballsLeft = BALLS_PER_STAGE;
    this.kineticDamage = 0;
    this.liveStars = 0;
    this.starsEarned = 0;
    this.maxTierReached = 0;
    this.ball = null;
    this.shockwaves = [];
    this.shards = [];
    this.callouts = [];
    this.screenShake = 0;
    this.hitStop = 0;
    this.wreckingHitStopCd = 0;
    this.crystalDeflectCalloutCd = 0;
    this.settlingTimer = 0;
    this.outcomeElapsed = 0;
    this.fireworkTimer = 0;
    this.isAimingDrag = false;

    this.steelWalls = stage.steelWalls.map((w, i) => ({
      ...w,
      id: i + 1,
      angle: w.angle ?? 0,
      hitFlash: 0,
    }));

    this.bumpers = stage.bumpers.map((b, i) => ({
      ...b,
      id: i + 1,
      thickness: b.thickness ?? 20,
      accent: b.accent ?? 'cyan',
      boost: b.boost ?? 1.07,
      hitFlash: 0,
    }));

    let targets = 0;
    let glass = 0;
    this.pieces = stage.pieces.map((p, i) => {
      const defaultHp = p.kind === 'target' ? 60 : p.kind === 'crystal' ? 210 : 88;
      const hp = p.hp ?? defaultHp;
      if (p.kind === 'target') targets++;
      else glass++;
      return {
        id: i + 1,
        kind: p.kind,
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        vx: 0,
        vy: 0,
        angle: 0,
        angularVel: 0,
        hp,
        maxHp: hp,
        mass: p.kind === 'crystal' ? 2.6 : p.kind === 'target' ? 1.1 : 1.35,
        settled: true,
        hitFlash: 0,
        destroyed: false,
      };
    });

    this.targetsTotal = targets;
    this.targetsRemaining = targets;
    this.glassTotal = glass;
    this.glassRemaining = glass;

    // Aim nicely toward first bumper by default so player sees a bank-shot preview right away!
    if (this.bumpers.length > 0) {
      const firstB = this.bumpers[0];
      this.aimAngle = Math.atan2(firstB.y - stage.launcher.y, firstB.x - stage.launcher.x);
      this.aimPower = 0.82;
    } else {
      this.aimAngle = -0.58;
      this.aimPower = 0.8;
    }
    this.previewDirty = true;
    this.emitHud(true);
  }

  public setAimFromPointer(wx: number, wy: number, dragging: boolean): void {
    if (this.phase !== 'aiming') return;
    this.isAimingDrag = dragging;
    const dx = wx - this.stage.launcher.x;
    const dy = wy - this.stage.launcher.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 10) {
      this.aimAngle = Math.atan2(dy, dx);
      this.aimPower = Math.max(0.28, Math.min(1.0, (dist - 20) / 290));
      this.previewDirty = true;
    }
  }

  public setAimPullback(pullDx: number, pullDy: number, dragging: boolean): void {
    if (this.phase !== 'aiming') return;
    this.isAimingDrag = dragging;
    const dist = Math.hypot(pullDx, pullDy);
    if (dist > 12) {
      this.aimAngle = Math.atan2(-pullDy, -pullDx);
      this.aimPower = Math.max(0.26, Math.min(1.0, dist / 210));
      this.previewDirty = true;
    }
  }

  public nudgeAim(dAngle: number, dPower: number): void {
    if (this.phase !== 'aiming') return;
    this.aimAngle += dAngle;
    this.aimPower = Math.max(0.28, Math.min(1.0, this.aimPower + dPower));
    this.previewDirty = true;
  }

  public cancelDrag(): void {
    this.isAimingDrag = false;
  }

  public fireBall(): boolean {
    if (this.phase !== 'aiming' || this.ballsLeft <= 0) return false;
    this.isAimingDrag = false;
    this.ballsLeft--;

    const tier0 = BALL_GROWTH_TIERS[0];
    const speed = MIN_LAUNCH_SPEED + (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED) * this.aimPower;
    const cos = Math.cos(this.aimAngle);
    const sin = Math.sin(this.aimAngle);

    const sx = this.stage.launcher.x + cos * 28;
    const sy = this.stage.launcher.y + sin * 28;

    this.ball = {
      x: sx,
      y: sy,
      vx: cos * speed,
      vy: sin * speed,
      radius: tier0.radius,
      visualRadius: tier0.radius,
      mass: tier0.mass,
      bounceCount: 0,
      growthTier: 0,
      active: true,
      age: 0,
      stillTime: 0,
      lastWallBounceTime: -1,
      spin: 0,
      growthFlash: 0,
      trail: [{ x: sx, y: sy, r: tier0.radius, tier: 0 }],
    };

    this.phase = 'flying';
    vaultAudio.playLaunch(this.aimPower);
    this.spawnShockwave(sx, sy, 48, tier0.glowColor, 3);
    this.emitHud(true);
    return true;
  }

  /** Allow player to skip a harmless slow roll to immediately load the next ball */
  public skipSlowRoll(): void {
    if (this.phase !== 'flying' || !this.ball) return;
    if (this.ball.age < 0.75) return;
    this.finishCurrentBall();
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      this.updateEffects(dt * 0.35);
      return;
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 2.4);
    if (this.wreckingHitStopCd > 0) this.wreckingHitStopCd = Math.max(0, this.wreckingHitStopCd - dt);
    if (this.crystalDeflectCalloutCd > 0) this.crystalDeflectCalloutCd = Math.max(0, this.crystalDeflectCalloutCd - dt);

    if (this.phase === 'victory' || this.phase === 'defeat') {
      this.outcomeElapsed += dt;
      if (this.phase === 'victory') {
        this.fireworkTimer -= dt;
        if (this.fireworkTimer <= 0 && this.outcomeElapsed < 5.5) {
          this.fireworkTimer = 0.45 + Math.random() * 0.35;
          const fx = 240 + Math.random() * (VAULT_W - 480);
          const fy = 150 + Math.random() * 240;
          const cols = ['#00f0ff', '#ffb020', '#f43f8e', '#10e898', '#a855f7'];
          this.spawnShards(fx, fy, 18, cols[Math.floor(Math.random() * cols.length)], 'confetti', 340);
        }
      }
    }

    this.accumulator += dt;
    let substeps = 0;
    while (this.accumulator >= FIXED_DT && substeps < 6) {
      this.stepPhysics(FIXED_DT);
      this.accumulator -= FIXED_DT;
      substeps++;
    }

    this.updateEffects(dt);
    this.checkTurnAndOutcome(dt);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private stepPhysics(dt: number): void {
    // Decay flash timers
    for (const w of this.steelWalls) if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
    for (const b of this.bumpers) if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    for (const p of this.pieces) if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

    // 1. Step active rubber / wrecking ball
    if (this.ball && this.ball.active) {
      const ball = this.ball;
      ball.age += dt;
      ball.growthFlash = Math.max(0, ball.growthFlash - dt * 2.5);
      ball.visualRadius += (ball.radius - ball.visualRadius) * Math.min(1, dt * 22);

      ball.vy += GRAVITY * dt;
      // Slight air drag
      const airDamp = Math.exp(-0.08 * dt);
      ball.vx *= airDamp;
      ball.vy *= airDamp;

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.spin += (ball.vx / Math.max(10, ball.radius)) * dt;

      // Trail sampling
      const last = ball.trail[ball.trail.length - 1];
      if (!last || Math.hypot(ball.x - last.x, ball.y - last.y) > 10) {
        ball.trail.push({ x: ball.x, y: ball.y, r: ball.visualRadius, tier: ball.growthTier });
        if (ball.trail.length > 28) ball.trail.shift();
      }

      // Outer chamber boundaries (Floor, Ceiling, Left, Right)
      this.collideBallWithChamber(ball);

      // Angled rubber bumpers (high restitution + guaranteed mass growth!)
      for (let i = 0; i < this.bumpers.length; i++) {
        const bmp = this.bumpers[i];
        const hit = testCircleOBB(
          ball.x,
          ball.y,
          ball.radius,
          bmp.x,
          bmp.y,
          bmp.length,
          bmp.thickness,
          bmp.angle
        );
        if (hit) {
          this.handleBallHardBounce(ball, hit.nx, hit.ny, hit.penetration, hit.contactX, hit.contactY, true, bmp.boost);
          bmp.hitFlash = 0.28;
        }
      }

      // Steel blast walls (solid bounce + mass growth!)
      for (let i = 0; i < this.steelWalls.length; i++) {
        const sw = this.steelWalls[i];
        const hit = testCircleOBB(
          ball.x,
          ball.y,
          ball.radius,
          sw.x,
          sw.y,
          sw.w,
          sw.h,
          sw.angle
        );
        if (hit) {
          this.handleBallHardBounce(ball, hit.nx, hit.ny, hit.penetration, hit.contactX, hit.contactY, false, 0.92);
          sw.hitFlash = 0.22;
        }
      }

      // Collide ball with destructible Glass, Crystal, and Target stack pieces
      for (let i = 0; i < this.pieces.length; i++) {
        const piece = this.pieces[i];
        if (piece.destroyed) continue;
        const hit = testCircleOBB(
          ball.x,
          ball.y,
          ball.radius,
          piece.x,
          piece.y,
          piece.w,
          piece.h,
          piece.angle
        );
        if (hit) {
          this.handleBallPieceImpact(ball, piece, hit);
        }
      }

      // Check if ball has rolled to a stop or timed out
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 58 && ball.y >= FLOOR_Y - ball.radius - 10) {
        ball.stillTime += dt;
        ball.vx *= Math.exp(-5.0 * dt);
      } else {
        ball.stillTime = 0;
      }

      if (ball.stillTime > 0.72 || ball.age > 8.5) {
        this.finishCurrentBall();
      }
    }

    // 2. Structural support check & dynamic stack physics
    this.checkStackSupport();
    this.stepStackPieces(dt);
  }

  private collideBallWithChamber(ball: VaultBallRuntime): void {
    // Ceiling
    if (ball.y - ball.radius < CEIL_Y) {
      this.handleBallHardBounce(ball, 0, 1, CEIL_Y - (ball.y - ball.radius), ball.x, CEIL_Y, false, 0.9);
    }
    // Left wall
    if (ball.x - ball.radius < LEFT_X) {
      this.handleBallHardBounce(ball, 1, 0, LEFT_X - (ball.x - ball.radius), LEFT_X, ball.y, false, 0.9);
    }
    // Right wall
    if (ball.x + ball.radius > RIGHT_X) {
      this.handleBallHardBounce(ball, -1, 0, ball.x + ball.radius - RIGHT_X, RIGHT_X, ball.y, false, 0.9);
    }
    // Floor
    if (ball.y + ball.radius > FLOOR_Y) {
      const pen = ball.y + ball.radius - FLOOR_Y;
      // Only trigger wall-bounce growth on crisp downward impacts (not rolling along the floor)
      if (ball.vy > 195) {
        this.handleBallHardBounce(ball, 0, -1, pen, ball.x, FLOOR_Y, false, 0.84);
      } else {
        ball.y = FLOOR_Y - ball.radius;
        if (ball.vy > 0) ball.vy = -ball.vy * 0.35;
        if (Math.abs(ball.vy) < 40) ball.vy = 0;
        ball.vx *= 0.992;
      }
    }
  }

  private handleBallHardBounce(
    ball: VaultBallRuntime,
    nx: number,
    ny: number,
    penetration: number,
    cx: number,
    cy: number,
    isBumper: boolean,
    restitution: number
  ): void {
    // Separate ball cleanly
    ball.x += nx * (penetration + 0.6);
    ball.y += ny * (penetration + 0.6);

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= (1 + restitution) * vn * nx;
      ball.vy -= (1 + restitution) * vn * ny;
    }

    // Clamp / boost speed cleanly
    let speed = Math.hypot(ball.vx, ball.vy);
    const isTurboBumper = isBumper && restitution >= 1.2;
    const minBumperSpeed = isTurboBumper ? 820 : 620;
    if (isBumper && speed < minBumperSpeed) {
      const factor = minBumperSpeed / Math.max(1, speed);
      ball.vx *= factor;
      ball.vy *= factor;
      speed = minBumperSpeed;
    } else if (isTurboBumper) {
      const factor = Math.min(MAX_BALL_SPEED / Math.max(1, speed), 1.18);
      ball.vx *= factor;
      ball.vy *= factor;
      speed = Math.hypot(ball.vx, ball.vy);
    }
    if (speed > MAX_BALL_SPEED) {
      const factor = MAX_BALL_SPEED / speed;
      ball.vx *= factor;
      ball.vy *= factor;
    }

    if (isTurboBumper) {
      this.spawnShockwave(cx, cy, ball.radius * 3.1 + 26, '#10e898', 4);
      this.spawnShards(cx, cy, 14, '#10e898', 'spark', 420);
      this.addCallout('TURBO BOOST!', 'HYPER SPEED', '#10e898', cx, cy - ball.radius - 28, 0.96);
    }

    // CORE TWIST: Every wall or bumper bounce doubles mass & scales up to Giant Wrecking Ball!
    const canTriggerBounce = ball.age - ball.lastWallBounceTime >= BOUNCE_DEBOUNCE;
    if (canTriggerBounce) {
      ball.lastWallBounceTime = ball.age;
      ball.bounceCount++;

      const prevTier = ball.growthTier;
      const nextTier = Math.min(BALL_GROWTH_TIERS.length - 1, ball.bounceCount);
      if (nextTier > prevTier) {
        const prevRadius = ball.radius;
        const spec = BALL_GROWTH_TIERS[nextTier];
        ball.growthTier = nextTier;
        ball.radius = spec.radius;
        ball.mass = spec.mass;
        ball.growthFlash = 1.0;
        this.maxTierReached = Math.max(this.maxTierReached, nextTier);

        // Push enlarged ball safely away from the surface normal so it NEVER clips into the wall
        const extraRadius = spec.radius - prevRadius;
        ball.x += nx * (extraRadius + 1.5);
        ball.y += ny * (extraRadius + 1.5);
        this.keepBallInsideBounds(ball);

        this.spawnShockwave(cx, cy, spec.radius * 2.8, spec.glowColor, nextTier >= 3 ? 5 : 3.5);
        this.spawnShards(cx, cy, nextTier >= 3 ? 20 : 12, spec.glowColor, 'spark', 340 + nextTier * 80);
        vaultAudio.playBounceGrow(nextTier, isBumper);

        if (nextTier === 3) {
          this.hitStop = 0.042;
          this.screenShake = Math.max(this.screenShake, 0.55);
          this.addCallout('8× WRECKING BALL!', 'MAX KINETIC MASS', '#00f0ff', ball.x, ball.y - 54, 1.32);
        } else {
          this.screenShake = Math.max(this.screenShake, 0.16 + nextTier * 0.08);
          this.addCallout(
            nextTier === 1 ? '2× MASS!' : '4× CRUSHER!',
            `BOUNCE ${ball.bounceCount}`,
            spec.glowColor,
            ball.x,
            ball.y - spec.radius - 16,
            1.05
          );
        }
      } else {
        // Already at 8x Wrecking Ball — crisp reverberation spark
        const spec = BALL_GROWTH_TIERS[ball.growthTier];
        this.spawnShockwave(cx, cy, spec.radius * 1.6, spec.glowColor, 2.5);
        this.spawnShards(cx, cy, 8, spec.glowColor, 'spark', 260);
        vaultAudio.playBounceGrow(ball.growthTier, isBumper);
      }
    }
  }

  private keepBallInsideBounds(ball: VaultBallRuntime): void {
    ball.x = Math.max(LEFT_X + ball.radius + 1, Math.min(RIGHT_X - ball.radius - 1, ball.x));
    ball.y = Math.max(CEIL_Y + ball.radius + 1, Math.min(FLOOR_Y - ball.radius - 1, ball.y));
  }

  private handleBallPieceImpact(
    ball: VaultBallRuntime,
    piece: StackPieceRuntime,
    hit: CircleOBBHit
  ): void {
    // MASS-GATED REINFORCED CRYSTAL: 1x and 2x balls deflect off crystal (still growing in mass!)
    // Only 4x Crusher (tier 2) or 8x Wrecking Ball (tier 3) can shatter reinforced crystal!
    if (piece.kind === 'crystal' && ball.growthTier < 2) {
      piece.hitFlash = 0.24;
      vaultAudio.playGlassCrack();
      this.spawnShards(hit.contactX, hit.contactY, 10, '#e9d5ff', 'spark', 260);
      this.spawnShockwave(hit.contactX, hit.contactY, 44, '#c084fc', 2.5);
      if (this.crystalDeflectCalloutCd <= 0) {
        this.crystalDeflectCalloutCd = 0.45;
        this.addCallout('NEEDS 4×+ MASS!', 'BANK TO GROW FIRST', '#d8b4fe', piece.x, piece.y - 24, 1.02);
      }
      this.handleBallHardBounce(
        ball,
        hit.nx,
        hit.ny,
        hit.penetration,
        hit.contactX,
        hit.contactY,
        false,
        0.96
      );
      return;
    }

    const relVx = ball.vx - piece.vx;
    const relVy = ball.vy - piece.vy;
    const approach = Math.max(60, -(relVx * hit.nx + relVy * hit.ny));
    const ballSpeed = Math.hypot(ball.vx, ball.vy);

    // Kinetic Damage formula: scales powerfully with mass (1x -> 2x -> 4x -> 8x) and velocity!
    const effectiveSpeed = Math.max(approach, ballSpeed * 0.72);
    const kineticHit = Math.round(0.00052 * ball.mass * effectiveSpeed * effectiveSpeed);
    const damageToPiece = Math.max(22, kineticHit * 0.42);

    piece.hp -= damageToPiece;
    piece.hitFlash = 0.18;

    // Award kinetic damage points!
    const dmgPoints = Math.max(45, Math.round(kineticHit * (1 + ball.growthTier * 0.32)));
    this.addKineticDamage(dmgPoints);

    if (piece.hp <= 0) {
      // PIECE SHATTERS!
      this.destroyPiece(piece, ball.vx * 0.35, ball.vy * 0.35, ball.growthTier >= 2);

      // Wrecking Ball plows right through shattered glass with minimal slowdown!
      const retain =
        ball.growthTier >= 3
          ? piece.kind === 'crystal'
            ? 0.86
            : 0.93
          : ball.growthTier === 2
            ? piece.kind === 'crystal'
              ? 0.72
              : 0.84
            : 0.56;
      ball.vx *= retain;
      ball.vy *= retain;

      if (ball.growthTier >= 3) {
        this.screenShake = Math.max(this.screenShake, 0.46);
        // Dramatic 8x Wrecking Ball impact hit-stop + concentric shockwave punch!
        if (this.wreckingHitStopCd <= 0) {
          this.wreckingHitStopCd = 0.28;
          this.hitStop = Math.max(this.hitStop, 0.052);
          this.spawnShockwave(hit.contactX, hit.contactY, 132, '#00f0ff', 5.5);
          this.spawnShockwave(hit.contactX, hit.contactY, 76, '#ffffff', 3.2);
          this.spawnShards(hit.contactX, hit.contactY, 16, '#00f0ff', 'spark', 440);
        }
      }
      return;
    }

    // Piece survived impact -> wake it up and apply realistic 2D momentum transfer!
    piece.settled = false;
    vaultAudio.playGlassCrack();
    this.spawnShards(hit.contactX, hit.contactY, 6, '#7dd3fc', 'glass', 180);

    // Push apart
    const invBallM = 1 / ball.mass;
    const invPieceM = 1 / piece.mass;
    const invSum = invBallM + invPieceM;

    ball.x += hit.nx * hit.penetration * (invBallM / invSum);
    ball.y += hit.ny * hit.penetration * (invBallM / invSum);
    piece.x -= hit.nx * hit.penetration * (invPieceM / invSum);
    piece.y -= hit.ny * hit.penetration * (invPieceM / invSum);

    const vn = relVx * hit.nx + relVy * hit.ny;
    if (vn < 0) {
      const rest = 0.42;
      const j = (-(1 + rest) * vn) / invSum;
      ball.vx += j * hit.nx * invBallM;
      ball.vy += j * hit.ny * invBallM;
      piece.vx -= j * hit.nx * invPieceM;
      piece.vy -= j * hit.ny * invPieceM;
      piece.angularVel += ((hit.contactX - piece.x) * -hit.ny - (hit.contactY - piece.y) * -hit.nx) * 0.008;
    }
  }

  private destroyPiece(
    piece: StackPieceRuntime,
    inheritVx: number,
    inheritVy: number,
    heavy: boolean
  ): void {
    if (piece.destroyed) return;
    piece.destroyed = true;

    if (piece.kind === 'target') {
      this.targetsRemaining = Math.max(0, this.targetsRemaining - 1);
      vaultAudio.playTargetClear(this.targetsRemaining);
      this.spawnShockwave(piece.x, piece.y, 72, '#fbbf24', 4);
      this.spawnShards(piece.x, piece.y, 20, '#fbbf24', 'target', 340);
      this.spawnShards(piece.x, piece.y, 12, '#f43f8e', 'spark', 280);
      const bonus = 420;
      this.addKineticDamage(bonus);
      this.addCallout('TARGET CRUSHED!', `+${bonus} KD`, '#fbbf24', piece.x, piece.y - 18, 1.08);
    } else {
      this.glassRemaining = Math.max(0, this.glassRemaining - 1);
      vaultAudio.playGlassShatter(heavy || piece.kind === 'crystal');
      const col = piece.kind === 'crystal' ? '#c084fc' : '#67e8f9';
      this.spawnShards(piece.x, piece.y, heavy ? 16 : 11, col, 'glass', heavy ? 310 : 230, inheritVx, inheritVy);
      if (heavy) {
        this.spawnShockwave(piece.x, piece.y, 50, col, 2.5);
      }
    }

    // Wake nearby pieces immediately so supported beams start tumbling cleanly!
    for (const other of this.pieces) {
      if (other.destroyed || !other.settled) continue;
      if (Math.hypot(other.x - piece.x, other.y - piece.y) < 135 && other.y <= piece.y + 20) {
        other.settled = false;
        other.vx += inheritVx * 0.25 + (other.x - piece.x) * 0.45;
        other.vy += Math.min(0, inheritVy * 0.2) - 25;
      }
    }

    if (this.targetsRemaining === 0 && (this.phase === 'flying' || this.phase === 'settling')) {
      // Keep ball flying briefly (~0.65s) so cascading kinetic carnage still scores!
      this.phase = 'settling';
      this.settlingTimer = 1.15;
    }
  }

  private checkStackSupport(): void {
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (p.destroyed || !p.settled) continue;
      const bottomY = p.y + p.h * 0.5;
      // Resting directly on vault floor?
      if (bottomY >= FLOOR_Y - 5) continue;

      let supported = false;
      // Check steel shelves beneath
      for (const sw of this.steelWalls) {
        if (Math.abs(sw.angle) > 0.15) continue;
        const topY = sw.y - sw.h * 0.5;
        if (Math.abs(bottomY - topY) <= 8 && Math.abs(p.x - sw.x) <= (sw.w + p.w) * 0.52) {
          supported = true;
          break;
        }
      }
      if (supported) continue;

      // Check intact pieces directly beneath
      let leftSup = false;
      let rightSup = false;
      let centerSup = false;
      for (let j = 0; j < this.pieces.length; j++) {
        if (i === j) continue;
        const o = this.pieces[j];
        if (o.destroyed) continue;
        const oTop = o.y - o.h * 0.5;
        if (Math.abs(bottomY - oTop) > 12) continue;
        const overlapLeft = Math.max(p.x - p.w * 0.5, o.x - o.w * 0.5);
        const overlapRight = Math.min(p.x + p.w * 0.5, o.x + o.w * 0.5);
        if (overlapRight > overlapLeft + 3) {
          const mid = (overlapLeft + overlapRight) * 0.5;
          if (mid < p.x - p.w * 0.15) leftSup = true;
          else if (mid > p.x + p.w * 0.15) rightSup = true;
          else centerSup = true;
        }
      }

      if (p.w > 90) {
        // Wide lintel beam needs either center support or both ends supported!
        supported = centerSup || (leftSup && rightSup);
      } else {
        supported = centerSup || leftSup || rightSup;
      }

      if (!supported) {
        p.settled = false;
        if (leftSup && !rightSup) {
          p.angularVel += 1.6;
          p.vx += 42;
        } else if (rightSup && !leftSup) {
          p.angularVel -= 1.6;
          p.vx -= 42;
        }
      }
    }
  }

  private stepStackPieces(dt: number): void {
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (p.destroyed || p.settled) continue;

      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.angularVel * dt;
      p.vx *= Math.exp(-0.5 * dt);
      p.angularVel *= Math.exp(-1.1 * dt);

      // Chamber floor collision & kinetic crash damage!
      const halfH = Math.abs(Math.cos(p.angle)) * (p.h * 0.5) + Math.abs(Math.sin(p.angle)) * (p.w * 0.5);
      if (p.y + halfH > FLOOR_Y) {
        p.y = FLOOR_Y - halfH;
        const impactV = p.vy;
        if (impactV > 220) {
          const crashDmg = (impactV - 180) * 0.34 * p.mass;
          p.hp -= crashDmg;
          this.addKineticDamage(Math.round(crashDmg * 1.4));
          if (p.hp <= 0) {
            this.destroyPiece(p, p.vx * 0.3, -80, false);
            continue;
          }
          vaultAudio.playGlassCrack();
        }
        p.vy = -p.vy * 0.18;
        if (Math.abs(p.vy) < 42) p.vy = 0;
        p.vx *= 0.82;
        p.angularVel *= 0.72;
      }

      // Left / right walls
      const halfW = Math.abs(Math.cos(p.angle)) * (p.w * 0.5) + Math.abs(Math.sin(p.angle)) * (p.h * 0.5);
      if (p.x - halfW < LEFT_X) {
        p.x = LEFT_X + halfW;
        p.vx = Math.abs(p.vx) * 0.35;
      } else if (p.x + halfW > RIGHT_X) {
        p.x = RIGHT_X - halfW;
        p.vx = -Math.abs(p.vx) * 0.35;
      }

      // Steel wall shelves / barriers
      for (const sw of this.steelWalls) {
        if (Math.abs(sw.angle) > 0.2) continue;
        const dx = p.x - sw.x;
        const dy = p.y - sw.y;
        const ox = halfW + sw.w * 0.5 - Math.abs(dx);
        const oy = halfH + sw.h * 0.5 - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (oy < ox) {
            const sign = dy >= 0 ? 1 : -1;
            p.y += sign * oy;
            if (sign < 0 && p.vy > 210) {
              const crashDmg = (p.vy - 170) * 0.32 * p.mass;
              p.hp -= crashDmg;
              this.addKineticDamage(Math.round(crashDmg * 1.2));
              if (p.hp <= 0) {
                this.destroyPiece(p, p.vx * 0.2, -60, false);
                break;
              }
            }
            p.vy *= -0.18;
            p.vx *= 0.84;
          } else {
            const sign = dx >= 0 ? 1 : -1;
            p.x += sign * ox;
            p.vx *= -0.3;
          }
        }
      }
      if (p.destroyed) continue;

      // Dynamic piece-vs-piece crushing collisions!
      for (let j = 0; j < this.pieces.length; j++) {
        if (i === j) continue;
        const o = this.pieces[j];
        if (o.destroyed) continue;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const oHalfW = Math.abs(Math.cos(o.angle)) * (o.w * 0.5) + Math.abs(Math.sin(o.angle)) * (o.h * 0.5);
        const oHalfH = Math.abs(Math.cos(o.angle)) * (o.h * 0.5) + Math.abs(Math.sin(o.angle)) * (o.w * 0.5);
        const ox = halfW + oHalfW - Math.abs(dx);
        const oy = halfH + oHalfH - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;

        const relSpeed = Math.hypot(p.vx - o.vx, p.vy - o.vy);
        if (relSpeed > 185) {
          const crush = (relSpeed - 150) * 0.36 * p.mass;
          o.settled = false;
          o.hp -= crush;
          p.hp -= crush * 0.45;
          this.addKineticDamage(Math.round(crush * 1.5));
          if (o.hp <= 0) {
            this.destroyPiece(o, p.vx * 0.3, p.vy * 0.3, false);
            continue;
          }
        }

        if (oy < ox) {
          const sign = dy >= 0 ? 1 : -1;
          if (o.settled) {
            p.y -= sign * oy;
            p.vy = -p.vy * 0.15;
          } else {
            p.y -= sign * oy * 0.5;
            o.y += sign * oy * 0.5;
            const avgVy = (p.vy + o.vy) * 0.5;
            p.vy = avgVy;
            o.vy = avgVy;
          }
        } else {
          const sign = dx >= 0 ? 1 : -1;
          if (o.settled) {
            p.x -= sign * ox;
            p.vx = -p.vx * 0.25;
          } else {
            p.x -= sign * ox * 0.5;
            o.x += sign * ox * 0.5;
            const avgVx = (p.vx + o.vx) * 0.5;
            p.vx = avgVx;
            o.vx = avgVx;
          }
        }
      }
    }
  }

  private addKineticDamage(points: number): void {
    if (points <= 0) return;
    this.kineticDamage += points;
    this.totalRunDamage += points;
    if (this.totalRunDamage > this.bestDamage) {
      this.bestDamage = this.totalRunDamage;
    }

    const [s1, s2, s3] = this.stage.starThresholds;
    const newStars =
      this.kineticDamage >= s3
        ? 3
        : this.kineticDamage >= s2
          ? 2
          : this.kineticDamage >= s1
            ? 1
            : 0;
    if (newStars > this.liveStars) {
      this.liveStars = newStars;
      vaultAudio.playStarUnlock(newStars);
    }
  }

  private finishCurrentBall(): void {
    if (this.ball) {
      this.spawnShockwave(this.ball.x, this.ball.y, this.ball.visualRadius * 1.6, '#64748b', 2);
      this.ball.active = false;
      this.ball = null;
    }

    if (this.targetsRemaining === 0) {
      this.phase = 'settling';
      this.settlingTimer = 0.65;
      this.emitHud(true);
      return;
    }

    if (this.ballsLeft > 0) {
      this.phase = 'aiming';
      this.previewDirty = true;
      this.emitHud(true);
    } else {
      this.phase = 'settling';
      this.settlingTimer = 1.65;
      this.emitHud(true);
    }
  }

  private checkTurnAndOutcome(dt: number): void {
    if (this.phase !== 'settling') return;

    const piecesMoving = this.pieces.some(
      (p) => !p.destroyed && !p.settled && Math.hypot(p.vx, p.vy) > 55
    );
    if (piecesMoving) {
      this.settlingTimer = Math.max(this.settlingTimer - dt * 0.45, 0.55);
    } else {
      this.settlingTimer -= dt;
    }

    if (this.settlingTimer <= 0) {
      if (this.targetsRemaining === 0) {
        this.triggerVictory();
      } else {
        this.triggerDefeat();
      }
    }
  }

  private triggerVictory(): void {
    this.phase = 'victory';
    this.ball = null;
    this.outcomeElapsed = 0;

    // Bonus kinetic score for unused balls!
    if (this.ballsLeft > 0) {
      const spareBonus = this.ballsLeft * 750;
      this.addKineticDamage(spareBonus);
      this.addCallout(
        `+${spareBonus.toLocaleString()} KD`,
        `${this.ballsLeft} Spare Ball Bonus`,
        '#00f0ff',
        VAULT_W * 0.5,
        240,
        1.25
      );
    }

    // 1 to 3 stars based on total kinetic damage dealt (minimum 1 star on stage clear)
    const [, s2, s3] = this.stage.starThresholds;
    this.starsEarned = this.kineticDamage >= s3 ? 3 : this.kineticDamage >= s2 ? 2 : 1;
    this.liveStars = this.starsEarned;

    vaultAudio.playVictory(this.starsEarned);
    this.spawnShards(VAULT_W * 0.5, 280, 32, '#00f0ff', 'confetti', 420);
    this.spawnShards(VAULT_W * 0.5, 280, 26, '#fbbf24', 'confetti', 380);
    this.fireworkTimer = 0.25;

    this.emitHud(true);
    this.callbacks.onStageComplete({
      stageId: this.stage.id,
      stageIndex: this.stage.index,
      mode: this.mode,
      endlessWave: this.endlessWave,
      kineticDamage: this.kineticDamage,
      totalRunDamage: this.totalRunDamage,
      starsEarned: this.starsEarned,
      ballsLeft: this.ballsLeft,
    });
  }

  private triggerDefeat(): void {
    this.phase = 'defeat';
    this.ball = null;
    this.outcomeElapsed = 0;
    vaultAudio.playDefeat();
    this.emitHud(true);
    this.callbacks.onStageFailed({
      stageId: this.stage.id,
      stageIndex: this.stage.index,
      mode: this.mode,
      endlessWave: this.endlessWave,
      kineticDamage: this.kineticDamage,
      totalRunDamage: this.totalRunDamage,
    });
  }

  /** Computes multi-bounce ballistic trajectory preview showing bounce expansion points */
  public computeTrajectoryPreview(): TrajectoryPreview {
    if (!this.previewDirty && this.cachedPreview) {
      return this.cachedPreview;
    }

    const points: Array<{ x: number; y: number; tier: number }> = [];
    const bounces: Array<{ x: number; y: number; tier: number; radius: number }> = [];

    const speed = MIN_LAUNCH_SPEED + (MAX_LAUNCH_SPEED - MIN_LAUNCH_SPEED) * this.aimPower;
    let x = this.stage.launcher.x + Math.cos(this.aimAngle) * 28;
    let y = this.stage.launcher.y + Math.sin(this.aimAngle) * 28;
    let vx = Math.cos(this.aimAngle) * speed;
    let vy = Math.sin(this.aimAngle) * speed;
    let tier = 0;
    let radius = BALL_GROWTH_TIERS[0].radius;
    let lastBounceStep = -99;

    const simDt = 1 / 90;
    const maxSteps = 128;

    for (let s = 0; s < maxSteps; s++) {
      if (s % 2 === 0) {
        points.push({ x, y, tier });
      }
      vy += GRAVITY * simDt;
      x += vx * simDt;
      y += vy * simDt;

      // Test bumpers & steel walls & outer boundaries
      let hitNormal: { nx: number; ny: number; pen: number; rest: number; isBumper: boolean } | null = null;

      if (y - radius < CEIL_Y) {
        hitNormal = { nx: 0, ny: 1, pen: CEIL_Y - (y - radius), rest: 0.9, isBumper: false };
      } else if (x - radius < LEFT_X) {
        hitNormal = { nx: 1, ny: 0, pen: LEFT_X - (x - radius), rest: 0.9, isBumper: false };
      } else if (x + radius > RIGHT_X) {
        hitNormal = { nx: -1, ny: 0, pen: x + radius - RIGHT_X, rest: 0.9, isBumper: false };
      } else if (y + radius > FLOOR_Y) {
        hitNormal = { nx: 0, ny: -1, pen: y + radius - FLOOR_Y, rest: 0.84, isBumper: false };
      }

      if (!hitNormal) {
        for (const bmp of this.bumpers) {
          const hit = testCircleOBB(x, y, radius, bmp.x, bmp.y, bmp.length, bmp.thickness, bmp.angle);
          if (hit) {
            hitNormal = { nx: hit.nx, ny: hit.ny, pen: hit.penetration, rest: bmp.boost, isBumper: true };
            break;
          }
        }
      }

      if (!hitNormal) {
        for (const sw of this.steelWalls) {
          const hit = testCircleOBB(x, y, radius, sw.x, sw.y, sw.w, sw.h, sw.angle);
          if (hit) {
            hitNormal = { nx: hit.nx, ny: hit.ny, pen: hit.penetration, rest: 0.92, isBumper: false };
            break;
          }
        }
      }

      if (hitNormal) {
        x += hitNormal.nx * (hitNormal.pen + 0.8);
        y += hitNormal.ny * (hitNormal.pen + 0.8);
        const vn = vx * hitNormal.nx + vy * hitNormal.ny;
        if (vn < 0) {
          vx -= (1 + hitNormal.rest) * vn * hitNormal.nx;
          vy -= (1 + hitNormal.rest) * vn * hitNormal.ny;
        }
        if (s - lastBounceStep >= 5) {
          lastBounceStep = s;
          const prevR = radius;
          tier = Math.min(3, tier + 1);
          radius = BALL_GROWTH_TIERS[tier].radius;
          x += hitNormal.nx * (radius - prevR + 1.2);
          y += hitNormal.ny * (radius - prevR + 1.2);
          bounces.push({ x, y, tier, radius });
          if (bounces.length >= 3) {
            // Draw short post-3rd-bounce vector so player sees Wrecking Ball path!
            for (let k = 0; k < 14; k++) {
              vy += GRAVITY * simDt;
              x += vx * simDt;
              y += vy * simDt;
              if (k % 2 === 0) points.push({ x, y, tier });
            }
            break;
          }
        }
      }

      // Stop preview if hitting an intact glass/target piece directly
      let hitPiece = false;
      for (const p of this.pieces) {
        if (p.destroyed) continue;
        if (testCircleOBB(x, y, radius, p.x, p.y, p.w, p.h, p.angle)) {
          points.push({ x, y, tier });
          hitPiece = true;
          break;
        }
      }
      if (hitPiece) break;
    }

    this.cachedPreview = { points, bounces };
    this.previewDirty = false;
    return this.cachedPreview;
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    lineWidth = 3
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      age: 0,
      maxAge: 0.42,
      lineWidth,
    });
    if (this.shockwaves.length > 24) this.shockwaves.shift();
  }

  private spawnShards(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: GlassShardFx['kind'],
    speed: number,
    biasVx = 0,
    biasVy = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.shards.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * spd + biasVx,
        vy: Math.sin(a) * spd - (kind === 'confetti' ? 140 : 60) + biasVy,
        size: kind === 'glass' ? 6 + Math.random() * 9 : 4 + Math.random() * 6,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 14,
        color,
        age: 0,
        maxAge: kind === 'confetti' ? 1.4 + Math.random() * 0.7 : 0.55 + Math.random() * 0.45,
        kind,
      });
    }
    if (this.shards.length > 220) {
      this.shards.splice(0, this.shards.length - 220);
    }
  }

  private addCallout(
    text: string,
    subtext: string | undefined,
    color: string,
    x: number,
    y: number,
    scale = 1
  ): void {
    this.callouts.push({
      id: this.nextId++,
      text,
      subtext,
      color,
      x: Math.max(120, Math.min(VAULT_W - 120, x)),
      y: Math.max(95, Math.min(VAULT_H - 95, y)),
      age: 0,
      maxAge: 1.15,
      scale,
    });
    if (this.callouts.length > 8) this.callouts.shift();
  }

  private updateEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.shockwaves.splice(i, 1);
      } else {
        const t = s.age / s.maxAge;
        s.radius = 8 + (s.maxRadius - 8) * (1 - Math.pow(1 - t, 3));
      }
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const p = this.shards[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.shards.splice(i, 1);
        continue;
      }
      p.vy += (p.kind === 'confetti' ? 280 : 720) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.vAngle * dt;
      if (p.kind === 'confetti') {
        p.vx *= Math.exp(-1.5 * dt);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.y -= 48 * dt;
      if (c.age >= c.maxAge) {
        this.callouts.splice(i, 1);
      }
    }
  }

  public getHudSnapshot(): VaultHudSnapshot {
    return {
      phase: this.phase,
      mode: this.mode,
      stageIndex: this.stage.index,
      stageId: this.stage.id,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      stageTip: this.stage.tip,
      endlessWave: this.endlessWave,
      ballsLeft: this.ballsLeft,
      maxBalls: BALLS_PER_STAGE,
      targetsRemaining: this.targetsRemaining,
      targetsTotal: this.targetsTotal,
      glassRemaining: this.glassRemaining,
      glassTotal: this.glassTotal,
      kineticDamage: this.kineticDamage,
      totalRunDamage: this.totalRunDamage,
      bestDamage: this.bestDamage,
      starThresholds: this.stage.starThresholds,
      liveStars: this.liveStars,
      starsEarned: this.starsEarned,
      currentTier: this.ball ? this.ball.growthTier : 0,
      currentBounces: this.ball ? this.ball.bounceCount : 0,
      maxTierReached: this.maxTierReached,
      isAimingDrag: this.isAimingDrag,
      aimPower: this.aimPower,
      canSkipRoll: Boolean(this.phase === 'flying' && this.ball && this.ball.age >= 0.75),
    };
  }

  private emitHud(force: boolean): void {
    if (force || this.callbacks.onHudChange) {
      this.callbacks.onHudChange(this.getHudSnapshot());
    }
  }

  public getRenderSnapshot(): VaultRenderSnapshot {
    return {
      phase: this.phase,
      launcher: this.stage.launcher,
      aimAngle: this.aimAngle,
      aimPower: this.aimPower,
      isAimingDrag: this.isAimingDrag,
      trajectory: this.phase === 'aiming' ? this.computeTrajectoryPreview() : null,
      steelWalls: this.steelWalls,
      bumpers: this.bumpers,
      pieces: this.pieces,
      ball: this.ball,
      shockwaves: this.shockwaves,
      shards: this.shards,
      callouts: this.callouts,
      screenShake: this.screenShake,
      hitStop: this.hitStop,
      outcomeElapsed: this.outcomeElapsed,
      time: this.time,
    };
  }
}
