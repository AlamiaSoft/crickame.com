import * as THREE from 'three';
import { orbitAudio } from './OrbitCannonAudio';
import {
  BLOCK_COLORS,
  BLOCK_HEX_STR,
  BlockKind,
  BlockPaletteKey,
  BlockState,
  FloatingCallout,
  LaserBeamEffect,
  OrbitHudSnapshot,
  OrbitMode,
  OrbitPhase,
  OrbitRenderSnapshot,
  OrbitTowerStage,
  OutcomeCameraVariant,
  OutcomeCinematic,
  ParticleState,
  ProjectileState,
  WaterRipple,
} from './types';

export const WATER_Y = -4.2;
export const CANNON_POS = { x: 0, y: 3.1, z: 15.8 };
export const LASER_CHARGE_THRESHOLD = 0.27; // seconds before shot becomes piercing laser
export const LASER_FULL_CHARGE_TIME = 0.78; // seconds for 100% peak charge
export const PERFECT_CHARGE_MIN = 0.84; // golden Overcharge sweet-spot lower threshold
export const CLEAN_SWEEP_PER_AMMO = 500;

const GRAVITY = -23.5;
const FIXED_DT = 1 / 120;
const MAX_PARTICLES = 240;

const _q1 = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _axis = new THREE.Vector3();

let victoryVariantSeq = 0;
let defeatVariantSeq = 0;

export interface OrbitEngineCallbacks {
  onHudChange: (hud: OrbitHudSnapshot) => void;
  onStageComplete: (result: {
    stageId: string;
    stageIndex: number;
    mode: OrbitMode;
    endlessWave: number;
    stageScore: number;
    totalScore: number;
    starsEarned: number;
    bestShotCombo: number;
    cleanSweepBonus: number;
    unusedAmmo: number;
  }) => void;
  onStageFailed: (result: {
    stageId: string;
    stageIndex: number;
    mode: OrbitMode;
    endlessWave: number;
    totalScore: number;
    bestShotCombo: number;
  }) => void;
}

export class OrbitCannonEngine {
  private callbacks: OrbitEngineCallbacks;
  private mode: OrbitMode = 'campaign';
  private stage!: OrbitTowerStage;
  private endlessWave = 1;
  private phase: OrbitPhase = 'playing';

  private blocks: BlockState[] = [];
  private projectiles: ProjectileState[] = [];
  private ripples: WaterRipple[] = [];
  private particles: ParticleState[] = [];
  private laserBeams: LaserBeamEffect[] = [];
  private callouts: FloatingCallout[] = [];

  private pedestalAngle = 0;
  private currentRotSpeed = 0.45;
  private spinShiftDir = 1;
  private spinBoostMult = 1;
  private clearedLayers = new Set<number>();
  private towerHeight = 5;

  private score = 0;
  private bestScore = 0;
  private stageScore = 0;
  private ammo = 8;
  private maxAmmo = 8;
  private targetsTotal = 0;
  private targetsRemaining = 0;
  private stonesRemaining = 0;
  private stonesPierced = 0;

  private aimTarget = { x: 0, y: 2.2, z: 0 };
  private aimYaw = 0;
  private aimPitch = 0;

  private isCharging = false;
  private chargeTime = 0;
  private recoil = 0;
  private muzzleFlash = 0;
  private screenShake = 0;

  private shotCounter = 0;
  private nextId = 1;
  private shotCombos = new Map<
    number,
    { drops: number; points: number; stonePierced: number; overcharged: boolean }
  >();
  private activeCombo = 0;
  private activeComboTimer = 0;
  private bestShotCombo = 0;
  private cleanSweepBonus = 0;
  private starsEarned = 0;

  private settlingTimer = 0;
  private time = 0;
  private accumulator = 0;
  private hudThrottle = 0;
  private outcomeCinematic: OutcomeCinematic | null = null;
  private winFireworkTimer = 0;

  constructor(callbacks: OrbitEngineCallbacks, initialBestScore = 0) {
    this.callbacks = callbacks;
    this.bestScore = initialBestScore;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.14,
        age: 0,
        maxAge: 1,
        colorHex: 0x00e5ff,
        kind: 'spark',
        gravity: -16,
      });
    }
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, best);
  }

  public loadStage(
    stage: OrbitTowerStage,
    mode: OrbitMode,
    options?: { keepScore?: boolean; endlessWave?: number }
  ): void {
    this.stage = stage;
    this.mode = mode;
    this.endlessWave = options?.endlessWave ?? 1;
    if (!options?.keepScore) {
      this.score = 0;
    }

    this.phase = 'playing';
    this.stageScore = 0;
    this.ammo = stage.ammo;
    this.maxAmmo = stage.ammo;
    this.pedestalAngle = 0;
    this.currentRotSpeed = stage.rotationSpeed;
    this.spinShiftDir = 1;
    this.spinBoostMult = 1;
    this.clearedLayers.clear();
    this.stonesPierced = 0;
    this.activeCombo = 0;
    this.activeComboTimer = 0;
    this.bestShotCombo = 0;
    this.cleanSweepBonus = 0;
    this.starsEarned = 0;
    this.settlingTimer = 0;
    this.isCharging = false;
    this.chargeTime = 0;
    this.recoil = 0;
    this.muzzleFlash = 0;
    this.screenShake = 0;
    this.outcomeCinematic = null;
    this.winFireworkTimer = 0;

    this.projectiles = [];
    this.ripples = [];
    this.laserBeams = [];
    this.callouts = [];
    this.shotCombos.clear();
    for (const p of this.particles) p.active = false;
    orbitAudio.stopChargeHum();

    this.buildTowerBlocks(stage);
    this.aimTarget = { x: 0, y: Math.max(1.4, this.towerHeight * 0.42), z: 0 };
    this.updateAimAngles();
    this.emitHud(true);
  }

  private buildTowerBlocks(stage: OrbitTowerStage): void {
    this.blocks = [];
    let currentY = 0;
    let id = 1;
    let targets = 0;
    let stones = 0;

    // Support concentric rings on same floor if radius drops sharply right after a larger ring
    let prevRadius = 0;
    let prevY = 0;
    let prevHeight = 0;

    stage.rings.forEach((ring, layerIdx) => {
      const isInnerConcentric =
        layerIdx > 0 && prevRadius - ring.radius >= 1.15 && ring.radius <= 1.85;

      const baseY = isInnerConcentric ? prevY : currentY;
      const centerY = baseY + ring.height * 0.5;
      const stepAngle = (Math.PI * 2) / ring.count;
      const gapRatio = ring.gapRatio ?? 0.085;

      // Chord width of each brick around cylinder perimeter
      const arcWidth = 2 * ring.radius * Math.sin(stepAngle * 0.5) * (1 - gapRatio);
      const hx = Math.max(0.32, Math.min(1.18, arcWidth * 0.5));
      const hy = ring.height * 0.5;
      const hz = ring.depth * 0.5;
      const offset = ring.angleOffset ?? 0;

      for (let i = 0; i < ring.count; i++) {
        const ch = ring.pattern[i % ring.pattern.length];
        if (ch === '.' || ch === ' ') continue;

        let kind: BlockKind = 'target';
        if (ch === 'S') kind = 'stone';
        else if (ch === 'C') kind = 'core';

        const colorKey: BlockPaletteKey =
          ring.colors[i % ring.colors.length] ?? 'cyan';
        const colorHex =
          kind === 'stone'
            ? 0x2c3445
            : kind === 'core'
              ? 0xff4422
              : BLOCK_COLORS[colorKey];

        const angle = offset + i * stepAngle;
        const x = Math.cos(angle) * ring.radius;
        const z = Math.sin(angle) * ring.radius;

        // Tangent orientation around cylinder: local +Z points radially outward
        _q1.setFromAxisAngle(_axis.set(0, 1, 0), -angle + Math.PI * 0.5);

        if (kind === 'target') targets++;
        else if (kind === 'stone') stones++;

        this.blocks.push({
          id: id++,
          kind,
          colorKey,
          colorHex,
          x,
          y: centerY,
          z,
          vx: 0,
          vy: 0,
          vz: 0,
          qx: _q1.x,
          qy: _q1.y,
          qz: _q1.z,
          qw: _q1.w,
          wx: 0,
          wy: 0,
          wz: 0,
          hx,
          hy,
          hz,
          mass: kind === 'stone' ? 3.2 : kind === 'core' ? 1.25 : 1.0,
          settled: true,
          localRadius: ring.radius,
          localAngle: angle,
          layerIndex: isInnerConcentric ? Math.max(0, layerIdx - 1) : layerIdx,
          hitFlash: 0,
          damage: 0,
          cleared: false,
          shattered: false,
          lastShotId: 0,
        });
      }

      if (!isInnerConcentric) {
        prevY = baseY;
        prevRadius = ring.radius;
        prevHeight = ring.height;
        currentY += ring.height + 0.008;
      } else {
        prevRadius = 0;
        currentY = Math.max(currentY, prevY + prevHeight + 0.008);
      }
    });

    this.towerHeight = Math.max(3.5, currentY);
    this.targetsTotal = targets;
    this.targetsRemaining = targets;
    this.stonesRemaining = stones;
  }

  public setAimPoint(x: number, y: number, z: number): void {
    const maxR = (this.stage?.pedestalRadius ?? 4.2) + 0.8;
    const clampedX = THREE.MathUtils.clamp(x, -maxR, maxR);
    const clampedY = THREE.MathUtils.clamp(y, 0.35, this.towerHeight + 0.65);
    const clampedZ = THREE.MathUtils.clamp(z, -maxR, maxR);
    this.aimTarget.x = clampedX;
    this.aimTarget.y = clampedY;
    this.aimTarget.z = clampedZ;
    this.updateAimAngles();
  }

  public nudgeAim(dx: number, dy: number): void {
    this.setAimPoint(
      this.aimTarget.x + dx,
      this.aimTarget.y + dy,
      this.aimTarget.z
    );
  }

  private updateAimAngles(): void {
    const dx = this.aimTarget.x - CANNON_POS.x;
    const dy = this.aimTarget.y - CANNON_POS.y;
    const dz = this.aimTarget.z - CANNON_POS.z;
    const horiz = Math.hypot(dx, dz) || 1;
    this.aimYaw = Math.atan2(dx, -dz);
    this.aimPitch = Math.atan2(dy, horiz);
  }

  public beginCharge(): void {
    if (this.phase !== 'playing' || this.ammo <= 0) return;
    this.isCharging = true;
    this.chargeTime = 0;
    this.emitHud(true);
  }

  public cancelCharge(): void {
    if (!this.isCharging) return;
    this.isCharging = false;
    this.chargeTime = 0;
    orbitAudio.stopChargeHum();
    this.emitHud(true);
  }

  public releaseFire(): boolean {
    if (!this.isCharging) return false;
    const held = this.chargeTime;
    this.isCharging = false;
    this.chargeTime = 0;
    orbitAudio.stopChargeHum();

    if (this.phase !== 'playing' || this.ammo <= 0) {
      this.emitHud(true);
      return false;
    }

    const isLaser = held >= LASER_CHARGE_THRESHOLD;
    const isPerfect = isLaser && this.isPerfectChargeForTime(held);
    const chargeRatio = isLaser ? Math.max(0.25, this.computeChargeRatio(held)) : 0;

    this.fireProjectile(isLaser ? 'laser' : 'cannonball', chargeRatio, isPerfect);
    return true;
  }

  private fireProjectile(
    kind: 'cannonball' | 'laser',
    charge: number,
    overcharged = false
  ): void {
    this.ammo = Math.max(0, this.ammo - 1);
    this.shotCounter++;
    const shotId = this.shotCounter;
    this.shotCombos.set(shotId, {
      drops: 0,
      points: 0,
      stonePierced: 0,
      overcharged: kind === 'laser' && overcharged,
    });

    // Calculate muzzle world origin
    const dx = this.aimTarget.x - CANNON_POS.x;
    const dy = this.aimTarget.y - CANNON_POS.y;
    const dz = this.aimTarget.z - CANNON_POS.z;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;
    const dirZ = dz / dist;

    const muzzleDist = 2.05;
    const sx = CANNON_POS.x + dirX * muzzleDist;
    const sy = CANNON_POS.y + dirY * muzzleDist;
    const sz = CANNON_POS.z + dirZ * muzzleDist;

    let vx: number;
    let vy: number;
    let vz: number;

    if (kind === 'laser') {
      // Blazing straight-line piercing laser-ball (no gravity drop!)
      const speed = (overcharged ? 58 : 44) + charge * 14;
      vx = dirX * speed;
      vy = dirY * speed;
      vz = dirZ * speed;
      orbitAudio.playLaserFire(overcharged ? 1.15 : charge);
      this.recoil = overcharged ? 1.2 : 1.0;
      this.muzzleFlash = 1.0;
      this.screenShake = Math.max(this.screenShake, overcharged ? 0.52 : 0.34);

      // Immediate bright plasma beam flash along the line of fire
      this.laserBeams.push({
        id: this.nextId++,
        sx,
        sy,
        sz,
        ex: sx + dirX * 28,
        ey: sy + dirY * 28,
        ez: sz + dirZ * 28,
        age: 0,
        maxAge: overcharged ? 0.42 : 0.28,
        overcharged,
      });
      this.spawnBurst(sx, sy, sz, overcharged ? 24 : 14, overcharged ? 0xffd166 : 0x00f0ff, 'laser', 7.5);
      if (overcharged) {
        this.addCallout(
          'OVERCHARGE LASER!',
          '2× SPLASH BONUS',
          '#ffd166',
          this.aimTarget.x,
          this.aimTarget.y + 1.1,
          this.aimTarget.z,
          1.22
        );
      }
    } else {
      // Heavy ballistic cannonball with gentle gravity compensation so it lands right on reticle
      const speed = 31.5;
      const flightTime = dist / speed;
      const gravityComp = 0.5 * -GRAVITY * 0.42 * flightTime;
      vx = dirX * speed;
      vy = dirY * speed + gravityComp;
      vz = dirZ * speed;
      orbitAudio.playCannonFire();
      this.recoil = 0.82;
      this.muzzleFlash = 0.78;
      this.screenShake = Math.max(this.screenShake, 0.2);
      this.spawnBurst(sx, sy, sz, 10, 0xffb020, 'spark', 5.2);
    }

    this.projectiles.push({
      id: this.nextId++,
      shotId,
      kind,
      x: sx,
      y: sy,
      z: sz,
      vx,
      vy,
      vz,
      radius: kind === 'laser' ? (overcharged ? 0.62 : 0.44) : 0.48,
      charge,
      overcharged: kind === 'laser' && overcharged,
      age: 0,
      maxAge: kind === 'laser' ? 1.55 : 2.9,
      alive: true,
      bounces: 0,
      pierceRemaining: kind === 'laser' ? (overcharged ? 12 : Math.round(5 + charge * 5)) : 0,
      hitBlockIds: new Set<number>(),
      trail: [{ x: sx, y: sy, z: sz }],
    });

    if (this.ammo === 0) {
      this.phase = 'settling';
      this.settlingTimer = 3.1;
    }

    this.emitHud(true);
  }

  public step(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.isCharging && this.phase === 'playing') {
      this.chargeTime += dt;
      const ratio = this.getChargeRatio();
      orbitAudio.updateChargeHum(ratio, true);
    }

    // Decay cannon recoil, muzzle flash, shake
    this.recoil = Math.max(0, this.recoil - dt * 4.5);
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 6.5);
    this.screenShake = Math.max(0, this.screenShake - dt * 2.2);

    if (this.activeComboTimer > 0) {
      this.activeComboTimer -= dt;
      if (this.activeComboTimer <= 0) {
        this.activeCombo = 0;
      }
    }

    // Update outcome cinematic timer & victory fireworks
    if (this.outcomeCinematic) {
      this.outcomeCinematic.elapsed += dt;
      if (this.outcomeCinematic.kind === 'victory') {
        this.winFireworkTimer -= dt;
        if (this.winFireworkTimer <= 0 && this.outcomeCinematic.elapsed < 6.5) {
          this.winFireworkTimer = 0.42 + Math.random() * 0.35;
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.2 + Math.random() * 3.2;
          const fy = 2.5 + Math.random() * 4.2;
          const colors = [0x00f0ff, 0xffb020, 0xf43f8e, 0x10e898, 0x9b6dff];
          const col = colors[Math.floor(Math.random() * colors.length)];
          this.spawnBurst(
            Math.cos(ang) * rad,
            fy,
            Math.sin(ang) * rad,
            24,
            col,
            'confetti',
            7.5
          );
        }
      }
    }

    // Fixed-step physics
    this.accumulator += dt;
    let substeps = 0;
    while (this.accumulator >= FIXED_DT && substeps < 6) {
      this.stepPhysics(FIXED_DT);
      this.accumulator -= FIXED_DT;
      substeps++;
    }

    this.updateEffects(dt);
    this.checkStageOutcome(dt);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.06 || this.isCharging) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private stepPhysics(dt: number): void {
    // 1. Update rotating pedestal speed & angle (with smooth Dynamic Spin Shifts!)
    let targetRotSpeed = this.stage.rotationSpeed * this.spinShiftDir * this.spinBoostMult;
    if (this.stage.oscillateReverse && this.stage.rotationPulseFreq) {
      targetRotSpeed =
        this.stage.rotationSpeed *
        this.spinBoostMult *
        Math.sin(this.time * this.stage.rotationPulseFreq);
    } else if (this.stage.rotationPulseAmp && this.stage.rotationPulseFreq) {
      targetRotSpeed =
        this.stage.rotationSpeed * this.spinShiftDir * this.spinBoostMult +
        Math.sin(this.time * this.stage.rotationPulseFreq) * this.stage.rotationPulseAmp;
    }
    this.currentRotSpeed += (targetRotSpeed - this.currentRotSpeed) * Math.min(1, dt * 3.8);
    const rotSpeed = this.currentRotSpeed;
    const dAngle = rotSpeed * dt;
    this.pedestalAngle += dAngle;

    const pedR = this.stage.pedestalRadius;

    // 2. Move settled blocks cleanly with rotating pedestal, integrate dynamic blocks
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (b.cleared) continue;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

      if (b.settled) {
        const ang = b.localAngle + this.pedestalAngle;
        b.x = Math.cos(ang) * b.localRadius;
        b.z = Math.sin(ang) * b.localRadius;
        _q1.setFromAxisAngle(_axis.set(0, 1, 0), -ang + Math.PI * 0.5);
        b.qx = _q1.x;
        b.qy = _q1.y;
        b.qz = _q1.z;
        b.qw = _q1.w;
        continue;
      }

      // Dynamic rigid body integration
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Air damping
      const linDamp = Math.exp(-0.28 * dt);
      const angDamp = Math.exp(-0.75 * dt);
      b.vx *= linDamp;
      b.vz *= linDamp;
      b.wx *= angDamp;
      b.wy *= angDamp;
      b.wz *= angDamp;

      // Integrate quaternion from angular velocity
      const wLen = Math.hypot(b.wx, b.wy, b.wz);
      if (wLen > 0.0001) {
        _axis.set(b.wx / wLen, b.wy / wLen, b.wz / wLen);
        _qDelta.setFromAxisAngle(_axis, wLen * dt);
        _q1.set(b.qx, b.qy, b.qz, b.qw);
        _q1.premultiply(_qDelta).normalize();
        b.qx = _q1.x;
        b.qy = _q1.y;
        b.qz = _q1.z;
        b.qw = _q1.w;
      }

      // Pedestal deck collision (y = 0, radius = pedR)
      const radialDist = Math.hypot(b.x, b.z);
      const supportMargin = pedR + Math.min(b.hx, b.hz) * 0.35;
      if (b.y - b.hy <= 0 && b.y > -1.0 && radialDist <= supportMargin) {
        if (radialDist <= pedR + 0.08) {
          b.y = b.hy;
          if (b.vy < 0) {
            if (b.vy < -2.6) {
              orbitAudio.playBlockHit(Math.min(0.6, Math.abs(b.vy) * 0.07));
            }
            b.vy = -b.vy * 0.14;
            if (Math.abs(b.vy) < 0.35) b.vy = 0;
          }
          // Rotating pedestal tangential velocity at contact point
          const surfVx = -b.z * rotSpeed;
          const surfVz = b.x * rotSpeed;
          const friction = Math.exp(-6.2 * dt);
          b.vx = surfVx + (b.vx - surfVx) * friction;
          b.vz = surfVz + (b.vz - surfVz) * friction;
          b.wx *= Math.exp(-5.0 * dt);
          b.wz *= Math.exp(-5.0 * dt);
          b.wy = rotSpeed + (b.wy - rotSpeed) * Math.exp(-4.0 * dt);
        } else {
          // Overhanging edge lip -> apply realistic outward tipping torque!
          const nx = b.x / (radialDist || 1);
          const nz = b.z / (radialDist || 1);
          b.vx += nx * 8.5 * dt;
          b.vz += nz * 8.5 * dt;
          // Torque around tangent axis tilts the block outward off the rim
          b.wx += nz * 11.0 * dt;
          b.wz -= nx * 11.0 * dt;
        }
      } else if (b.y < 0 && radialDist < pedR + b.hz * 0.6 && radialDist > pedR - 0.5) {
        // Pedestal cylindrical side wall deflection while falling past the rim
        const nx = b.x / (radialDist || 1);
        const nz = b.z / (radialDist || 1);
        const pushOut = pedR + b.hz * 0.62 - radialDist;
        if (pushOut > 0 && b.y > -1.4) {
          b.x += nx * pushOut;
          b.z += nz * pushOut;
          b.vx += nx * 1.8;
          b.vz += nz * 1.8;
        }
      }

      // Check water / void plunge!
      if (b.y < WATER_Y) {
        this.handleBlockWaterDrop(b);
      }
    }

    // 3. Structural support collapse check (Jenga avalanche physics!)
    this.checkTowerStructuralCollapse();

    // 4. Block-vs-Block 3D collision impulses (dynamic vs dynamic & dynamic vs settled)
    this.resolveBlockCollisions();

    // 5. Step projectiles & check collisions against blocks and pedestal
    this.stepProjectiles(dt);
  }

  private checkTowerStructuralCollapse(): void {
    const blocks = this.blocks;
    const len = blocks.length;

    for (let i = 0; i < len; i++) {
      const b = blocks[i];
      if (b.cleared || !b.settled) continue;
      // Ground ring (resting directly on pedestal) stays stable unless pushed
      if (b.y - b.hy <= 0.12) continue;

      // Count how much support exists directly beneath this block
      let supportScore = 0;
      let supportCx = 0;
      let supportCz = 0;
      const neededY = b.y - b.hy;
      const horizReach = b.hx * 1.25 + b.hz * 0.65;

      for (let j = 0; j < len; j++) {
        if (i === j) continue;
        const other = blocks[j];
        if (other.cleared) continue;
        const otherTop = other.y + other.hy;
        if (Math.abs(otherTop - neededY) > 0.42) continue;

        const dx = other.x - b.x;
        const dz = other.z - b.z;
        const dist = Math.hypot(dx, dz);
        if (dist < horizReach + other.hx * 0.65) {
          const weight = other.settled ? 1.0 : 0.35;
          supportScore += weight;
          supportCx += other.x * weight;
          supportCz += other.z * weight;
        }
      }

      // If support beneath has been blasted away, wake this block with realistic topple torque!
      if (supportScore < 0.72) {
        this.wakeBlock(b, b.lastShotId || this.shotCounter);
        const radialLen = Math.hypot(b.x, b.z) || 1;
        let tipX = b.x / radialLen;
        let tipZ = b.z / radialLen;
        if (supportScore > 0.05) {
          supportCx /= supportScore;
          supportCz /= supportScore;
          const offX = b.x - supportCx;
          const offZ = b.z - supportCz;
          const offLen = Math.hypot(offX, offZ);
          if (offLen > 0.08) {
            tipX = offX / offLen;
            tipZ = offZ / offLen;
          }
        }
        b.vx += tipX * 2.1;
        b.vz += tipZ * 2.1;
        b.vy -= 0.8;
        b.wx += tipZ * 2.6;
        b.wz -= tipX * 2.6;
      }
    }
  }

  private wakeBlock(b: BlockState, shotId: number): void {
    if (!b.settled) {
      if (shotId > 0) b.lastShotId = shotId;
      return;
    }
    b.settled = false;
    if (shotId > 0) b.lastShotId = shotId;
    // Inherit instantaneous tangential pedestal velocity so waking feels seamless
    b.vx = -b.z * this.currentRotSpeed;
    b.vz = b.x * this.currentRotSpeed;
    b.wy = this.currentRotSpeed;
  }

  private resolveBlockCollisions(): void {
    const blocks = this.blocks;
    const n = blocks.length;

    for (let i = 0; i < n; i++) {
      const a = blocks[i];
      if (a.cleared) continue;

      for (let j = i + 1; j < n; j++) {
        const b = blocks[j];
        if (b.cleared) continue;
        if (a.settled && b.settled) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;

        const sumY = a.hy + b.hy;
        if (Math.abs(dy) >= sumY) continue;

        const radA = (a.hx + a.hz) * 0.56;
        const radB = (b.hx + b.hz) * 0.56;
        const sumXZ = radA + radB;
        const distSqXZ = dx * dx + dz * dz;
        if (distSqXZ >= sumXZ * sumXZ) continue;

        const distXZ = Math.sqrt(distSqXZ) || 0.0001;
        const overlapXZ = sumXZ - distXZ;
        const overlapY = sumY - Math.abs(dy);

        // Determine collision normal along minimum penetration axis
        let nx = 0;
        let ny = 0;
        let nz = 0;
        let pen = 0;

        if (overlapY < overlapXZ * 0.88) {
          ny = dy >= 0 ? 1 : -1;
          pen = overlapY;
        } else {
          nx = dx / distXZ;
          nz = dz / distXZ;
          pen = overlapXZ;
        }

        // Wake settled neighbor if hit hard enough laterally
        const relVx = (b.settled ? -b.z * this.currentRotSpeed : b.vx) - (a.settled ? -a.z * this.currentRotSpeed : a.vx);
        const relVy = (b.settled ? 0 : b.vy) - (a.settled ? 0 : a.vy);
        const relVz = (b.settled ? b.x * this.currentRotSpeed : b.vz) - (a.settled ? a.x * this.currentRotSpeed : a.vz);
        const vn = relVx * nx + relVy * ny + relVz * nz;

        const hitShotId = a.lastShotId || b.lastShotId || this.shotCounter;
        if (Math.abs(ny) < 0.5 && vn < -2.4) {
          if (a.settled && a.kind !== 'stone') this.wakeBlock(a, hitShotId);
          if (b.settled && b.kind !== 'stone') this.wakeBlock(b, hitShotId);
          // Even stone wakes if slammed very hard by flying debris
          if (a.settled && a.kind === 'stone' && vn < -8.0) this.wakeBlock(a, hitShotId);
          if (b.settled && b.kind === 'stone' && vn < -8.0) this.wakeBlock(b, hitShotId);
        }

        const invMassA = a.settled ? 0 : 1 / a.mass;
        const invMassB = b.settled ? 0 : 1 / b.mass;
        const invMassSum = invMassA + invMassB;
        if (invMassSum <= 0) continue;

        // Positional separation
        const sep = Math.min(pen, 0.25) * 0.72 / invMassSum;
        a.x -= nx * sep * invMassA;
        a.y -= ny * sep * invMassA;
        a.z -= nz * sep * invMassA;
        b.x += nx * sep * invMassB;
        b.y += ny * sep * invMassB;
        b.z += nz * sep * invMassB;

        if (vn < 0) {
          const restitution = Math.abs(ny) > 0.5 ? 0.12 : 0.34;
          const jImp = (-(1 + restitution) * vn) / invMassSum;

          a.vx -= nx * jImp * invMassA;
          a.vy -= ny * jImp * invMassA;
          a.vz -= nz * jImp * invMassA;
          b.vx += nx * jImp * invMassB;
          b.vy += ny * jImp * invMassB;
          b.vz += nz * jImp * invMassB;

          // Propagate shot attribution on knockback
          if (hitShotId > 0) {
            if (!a.settled) a.lastShotId = hitShotId;
            if (!b.settled) b.lastShotId = hitShotId;
          }

          // Impart tumbling spin from glancing hits
          if (Math.abs(ny) < 0.5) {
            const spinKick = Math.min(5.0, Math.abs(jImp) * 0.45);
            a.wx += nz * spinKick * invMassA;
            a.wz -= nx * spinKick * invMassA;
            b.wx -= nz * spinKick * invMassB;
            b.wz += nx * spinKick * invMassB;
          }
        }
      }
    }
  }

  private stepProjectiles(dt: number): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.alive) continue;

      p.age += dt;
      if (p.age >= p.maxAge || p.y < WATER_Y - 1.0) {
        if (p.y < WATER_Y) {
          this.spawnRipple(p.x, p.z, 2.2, p.kind === 'laser' ? 0x00f0ff : 0x60a5fa);
          this.spawnBurst(p.x, WATER_Y + 0.1, p.z, 10, 0x38bdf8, 'splash', 5.5);
        }
        p.alive = false;
        continue;
      }

      // Gravity applies to heavy cannonball, NOT to piercing laser-ball!
      if (p.kind === 'cannonball') {
        p.vy += GRAVITY * 0.42 * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Record trail
      const last = p.trail[p.trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > 0.35) {
        p.trail.push({ x: p.x, y: p.y, z: p.z });
        if (p.trail.length > (p.kind === 'laser' ? 18 : 12)) {
          p.trail.shift();
        }
      }

      // Pedestal deck bounce for cannonball
      const pedR = this.stage.pedestalRadius;
      if (p.y - p.radius <= 0 && p.y > -0.8 && Math.hypot(p.x, p.z) <= pedR) {
        p.y = p.radius;
        p.vy = Math.abs(p.vy) * 0.55;
        p.vx *= 0.85;
        p.vz *= 0.85;
        p.bounces++;
        orbitAudio.playBlockHit(0.5);
        if (p.bounces > 3) p.alive = false;
      }

      // Test projectile vs blocks
      for (let j = 0; j < this.blocks.length; j++) {
        const b = this.blocks[j];
        if (b.cleared) continue;
        if (p.hitBlockIds.has(b.id)) continue;

        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const dz = p.z - b.z;
        const hitY = b.hy + p.radius * 0.92;
        if (Math.abs(dy) > hitY) continue;

        const hitXZ = Math.max(b.hx, b.hz) * 0.95 + p.radius * 0.85;
        const distSq = dx * dx + dz * dz;
        if (distSq > hitXZ * hitXZ) continue;

        this.handleProjectileBlockHit(p, b, dx, dy, dz);
        if (!p.alive) break;
      }
    }

    // Prune dead projectiles
    if (this.projectiles.length > 16) {
      this.projectiles = this.projectiles.filter((p) => p.alive);
    }
  }

  private handleProjectileBlockHit(
    p: ProjectileState,
    b: BlockState,
    dx: number,
    dy: number,
    dz: number
  ): void {
    p.hitBlockIds.add(b.id);
    b.hitFlash = 0.22;

    const pSpeed = Math.hypot(p.vx, p.vy, p.vz) || 1;
    const pDirX = p.vx / pSpeed;
    const pDirY = p.vy / pSpeed;
    const pDirZ = p.vz / pSpeed;

    // 1. Plasma Core Explosion! (Piercing lasers trigger mega Core Breach!)
    if (b.kind === 'core') {
      this.detonatePlasmaCore(b, p.shotId, p.kind === 'laser');
      if (p.kind === 'cannonball') {
        p.alive = false;
      }
      return;
    }

    // 2. Stone Block interaction — THE CORE TWIST!
    if (b.kind === 'stone') {
      if (p.kind === 'laser') {
        // PIERCING LASER-BALL DRILLS STRAIGHT THROUGH STONE!
        b.cleared = true;
        b.shattered = true;
        this.stonesRemaining = Math.max(0, this.stonesRemaining - 1);
        this.stonesPierced++;
        p.pierceRemaining--;

        const comboRec = this.shotCombos.get(p.shotId);
        if (comboRec) comboRec.stonePierced++;

        const piercePts = 150;
        this.addScore(piercePts);
        orbitAudio.playStonePierce();
        this.screenShake = Math.max(this.screenShake, 0.28);

        // Molten cyan & basalt shatter burst
        this.spawnBurst(b.x, b.y, b.z, 22, 0x00f0ff, 'laser', 9.0);
        this.spawnBurst(b.x, b.y, b.z, 18, 0x475569, 'shard', 8.2);
        this.addCallout('PIERCED!', `+${piercePts}`, '#00f0ff', b.x, b.y + 0.7, b.z, 1.05);

        // Radial shockwave wakes nearby colored blocks behind the stone!
        this.applyRadialImpulse(b.x, b.y, b.z, 2.5, 6.2, p.shotId, pDirX, pDirZ);

        if (p.pierceRemaining <= 0) {
          p.alive = false;
        }
        return;
      } else {
        // REGULAR CANNONBALL BOUNCES OFF STONE!
        const nLen = Math.hypot(dx, dy * 0.4, dz) || 1;
        const nx = dx / nLen;
        const ny = (dy * 0.4) / nLen;
        const nz = dz / nLen;
        const dot = p.vx * nx + p.vy * ny + p.vz * nz;
        p.vx = (p.vx - 2 * dot * nx) * 0.68;
        p.vy = Math.max(2.5, (p.vy - 2 * dot * ny) * 0.68);
        p.vz = (p.vz - 2 * dot * nz) * 0.68;
        p.bounces++;
        // Slight stone nudge only (deflects shot!)
        b.damage = Math.min(0.45, b.damage + 0.12);
        orbitAudio.playStoneBounce();
        this.spawnBurst(p.x, p.y, p.z, 16, 0xfbbf24, 'spark', 8.5);
        this.addCallout('ARMOR DEFLECT!', 'Hold to Pierce', '#fbbf24', b.x, b.y + 0.8, b.z, 0.92);
        if (p.bounces >= 2) {
          // Allow one lively ricochet before expiry
          p.maxAge = Math.min(p.maxAge, p.age + 0.65);
        }
        return;
      }
    }

    // 3. Colored Target Block hit!
    this.wakeBlock(b, p.shotId);
    orbitAudio.playBlockHit(p.kind === 'laser' ? 1.0 : 0.85);

    if (p.kind === 'laser') {
      // Piercing laser blasts through colored block with strong outward radial kick!
      const radialLen = Math.hypot(b.x, b.z) || 1;
      const rx = b.x / radialLen;
      const rz = b.z / radialLen;
      const power = (p.overcharged ? 20.5 : 15.5) + p.charge * 6.5;
      b.vx += pDirX * power * 0.72 + rx * power * 0.58;
      b.vy += (p.overcharged ? 4.8 : 3.8) + pDirY * 3.5;
      b.vz += pDirZ * power * 0.72 + rz * power * 0.58;
      b.wx += (Math.random() - 0.5) * 9;
      b.wy += (Math.random() - 0.5) * 9;
      b.wz += (Math.random() - 0.5) * 9;

      this.spawnBurst(b.x, b.y, b.z, p.overcharged ? 22 : 16, p.overcharged ? 0xffd166 : 0x00f0ff, 'laser', 8.5);
      this.spawnBurst(b.x, b.y, b.z, 10, b.colorHex, 'spark', 6.5);
      this.applyRadialImpulse(
        b.x,
        b.y,
        b.z,
        p.overcharged ? 3.1 : 2.2,
        p.overcharged ? 8.2 : 5.2,
        p.shotId,
        pDirX,
        pDirZ
      );

      p.pierceRemaining--;
      if (p.pierceRemaining <= 0) {
        p.alive = false;
      }
    } else {
      // Heavy Cannonball delivers massive blunt-force knockback & wide shockwave push!
      const radialLen = Math.hypot(b.x, b.z) || 1;
      const rx = b.x / radialLen;
      const rz = b.z / radialLen;
      const punch = 17.5;
      b.vx += pDirX * punch * 0.78 + rx * 5.2;
      b.vy += 3.2;
      b.vz += pDirZ * punch * 0.78 + rz * 5.2;
      b.wx += pDirZ * 6.5 + (Math.random() - 0.5) * 5;
      b.wz -= pDirX * 6.5 + (Math.random() - 0.5) * 5;
      b.wy += (Math.random() - 0.5) * 6;

      // Wide heavy cannonball impulse knocks neighboring colored blocks cleanly!
      this.applyRadialImpulse(b.x, b.y, b.z, 2.85, 8.8, p.shotId, pDirX, pDirZ);
      this.spawnBurst(b.x, b.y, b.z, 18, b.colorHex, 'spark', 7.2);
      this.screenShake = Math.max(this.screenShake, 0.22);

      // Heavy ball loses momentum on impact and tumbles forward
      p.vx *= 0.44;
      p.vy = Math.max(1.8, p.vy * 0.35 + 2.4);
      p.vz *= 0.44;
      p.bounces++;
      if (p.bounces >= 2) {
        p.maxAge = Math.min(p.maxAge, p.age + 0.45);
      }
    }
  }

  private detonatePlasmaCore(core: BlockState, shotId: number, piercedByLaser = false): void {
    core.cleared = true;
    core.shattered = true;
    orbitAudio.playCoreExplosion();
    this.screenShake = Math.max(this.screenShake, piercedByLaser ? 0.72 : 0.55);

    const coreBonus = piercedByLaser ? 400 : 250;
    this.addScore(coreBonus);
    this.spawnBurst(core.x, core.y, core.z, piercedByLaser ? 44 : 34, 0xff5522, 'spark', 13.5);
    this.spawnBurst(core.x, core.y, core.z, piercedByLaser ? 28 : 20, 0xffd166, 'laser', 11.2);
    this.addCallout(
      piercedByLaser ? 'CORE BREACH!' : 'PLASMA BLAST!',
      `+${coreBonus}`,
      piercedByLaser ? '#ffd166' : '#ff6b35',
      core.x,
      core.y + 0.9,
      core.z,
      piercedByLaser ? 1.38 : 1.25
    );

    const blastRadius = piercedByLaser ? 4.65 : 3.9;
    for (let i = 0; i < this.blocks.length; i++) {
      const other = this.blocks[i];
      if (other.cleared || other.id === core.id) continue;
      const dx = other.x - core.x;
      const dy = other.y - core.y;
      const dz = other.z - core.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > blastRadius) continue;

      if (other.kind === 'core' && d < 3.0) {
        this.detonatePlasmaCore(other, shotId, piercedByLaser);
        continue;
      }

      const falloff = 1 - d / blastRadius;
      const invD = 1 / (d || 0.1);
      const radialLen = Math.hypot(other.x, other.z) || 1;
      const baseForce = other.kind === 'stone' ? (piercedByLaser ? 15.0 : 11.5) : piercedByLaser ? 23.0 : 19.0;
      const force = baseForce * (0.45 + 0.55 * falloff);

      this.wakeBlock(other, shotId);
      other.vx += (dx * invD * 0.65 + (other.x / radialLen) * 0.35) * force;
      other.vy += (dy * invD * 0.35 + 0.48) * force * 0.76;
      other.vz += (dz * invD * 0.65 + (other.z / radialLen) * 0.35) * force;
      other.wx += (Math.random() - 0.5) * 14;
      other.wz += (Math.random() - 0.5) * 14;
      other.hitFlash = 0.28;
    }

    // Core explosion kicks the turntable faster!
    this.spinBoostMult = Math.min(1.48, this.spinBoostMult + 0.12);
  }

  private applyRadialImpulse(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    strength: number,
    shotId: number,
    biasDirX: number,
    biasDirZ: number
  ): void {
    for (let i = 0; i < this.blocks.length; i++) {
      const other = this.blocks[i];
      if (other.cleared) continue;
      const dx = other.x - cx;
      const dy = other.y - cy;
      const dz = other.z - cz;
      const d = Math.hypot(dx, dy, dz);
      if (d <= 0.01 || d > radius) continue;

      // Regular radial push doesn't wake heavy stone blocks unless very strong
      if (other.kind === 'stone' && strength < 10) continue;

      const falloff = 1 - d / radius;
      this.wakeBlock(other, shotId);
      const nx = dx / d;
      const nz = dz / d;
      const radialLen = Math.hypot(other.x, other.z) || 1;
      const push = strength * (0.35 + 0.65 * falloff) / other.mass;
      other.vx += (nx * 0.45 + biasDirX * 0.35 + (other.x / radialLen) * 0.2) * push;
      other.vy += 1.6 * falloff;
      other.vz += (nz * 0.45 + biasDirZ * 0.35 + (other.z / radialLen) * 0.2) * push;
      other.wx += (Math.random() - 0.5) * 5 * falloff;
      other.wz += (Math.random() - 0.5) * 5 * falloff;
    }
  }

  private handleBlockWaterDrop(b: BlockState): void {
    b.cleared = true;

    // Water splash visuals for every dropped block
    const splashColor = b.kind === 'stone' ? 0x64748b : b.colorHex;
    this.spawnRipple(b.x, b.z, b.kind === 'stone' ? 3.2 : 3.8, splashColor);
    this.spawnBurst(b.x, WATER_Y + 0.15, b.z, 16, splashColor, 'splash', 7.4);

    if (b.kind === 'stone') {
      this.stonesRemaining = Math.max(0, this.stonesRemaining - 1);
      orbitAudio.playWaterSplash(1);
      this.addScore(100);
      return;
    }

    if (b.kind === 'core') {
      orbitAudio.playWaterSplash(2);
      this.addScore(150);
      return;
    }

    // Colored target knocked into the water/void -> Single-Shot Multiplier Scoring!
    this.targetsRemaining = Math.max(0, this.targetsRemaining - 1);
    const shotId = b.lastShotId || this.shotCounter || 1;
    let rec = this.shotCombos.get(shotId);
    if (!rec) {
      rec = { drops: 0, points: 0, stonePierced: 0, overcharged: false };
      this.shotCombos.set(shotId, rec);
    }
    rec.drops++;
    const mult = rec.drops;
    const overchargeMult = rec.overcharged ? 2 : 1;
    const pts = 100 * mult * overchargeMult;
    rec.points += pts;
    this.addScore(pts);

    this.activeCombo = Math.max(this.activeCombo, mult);
    this.activeComboTimer = 2.2;
    this.bestShotCombo = Math.max(this.bestShotCombo, mult);

    orbitAudio.playWaterSplash(mult);

    const colorStr = rec.overcharged ? '#ffd166' : (BLOCK_HEX_STR[b.colorKey] ?? '#00e5ff');
    const subStr = rec.overcharged ? `+${pts} (2× OVERCHARGE)` : `+${pts}`;
    if (mult >= 6) {
      this.addCallout(`AVALANCHE ${mult}×!`, subStr, '#00f0ff', b.x, WATER_Y + 1.8, b.z, 1.35);
    } else if (mult >= 4) {
      this.addCallout(`CASCADE ${mult}×!`, subStr, '#ffb020', b.x, WATER_Y + 1.5, b.z, 1.2);
    } else if (mult === 3) {
      this.addCallout('TRIPLE SPLASH 3×', subStr, colorStr, b.x, WATER_Y + 1.35, b.z, 1.12);
    } else if (mult === 2) {
      this.addCallout('DOUBLE DROP 2×', subStr, colorStr, b.x, WATER_Y + 1.25, b.z, 1.04);
    } else {
      this.addCallout(
        rec.overcharged ? `OVERCHARGE +${pts}` : `+${pts}`,
        undefined,
        colorStr,
        b.x,
        WATER_Y + 1.1,
        b.z,
        rec.overcharged ? 1.0 : 0.9
      );
    }

    // Dynamic Spin Shift when a full ring layer of target blocks clears!
    if (this.targetsRemaining > 0 && !this.clearedLayers.has(b.layerIndex)) {
      const layerHasTargetsLeft = this.blocks.some(
        (blk) => !blk.cleared && blk.kind === 'target' && blk.layerIndex === b.layerIndex
      );
      if (!layerHasTargetsLeft) {
        this.clearedLayers.add(b.layerIndex);
        this.spinShiftDir *= -1;
        this.spinBoostMult = Math.min(1.48, this.spinBoostMult + 0.14);
        this.addCallout(
          this.clearedLayers.size % 2 === 1 ? 'SPIN REVERSAL!' : 'TURBO SPIN!',
          `LAYER ${b.layerIndex + 1} CLEARED`,
          '#a855f7',
          0,
          Math.min(this.towerHeight + 0.6, b.y + 1.6),
          0,
          1.12
        );
      }
    }

    // Check immediate Victory when last colored block plunges into water!
    if (this.targetsRemaining === 0 && (this.phase === 'playing' || this.phase === 'settling')) {
      this.triggerVictory();
    }
  }

  private addScore(points: number): void {
    this.stageScore += points;
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  private checkStageOutcome(dt: number): void {
    if (this.phase === 'victory' || this.phase === 'defeat') return;

    if (this.targetsRemaining === 0) {
      this.triggerVictory();
      return;
    }

    if (this.phase === 'settling') {
      // Check if any projectile is still flying or any dynamic target block is moving/falling rapidly
      const activeProj = this.projectiles.some((p) => p.alive);
      const blocksStillFalling = this.blocks.some(
        (b) =>
          !b.cleared &&
          !b.settled &&
          (Math.abs(b.vy) > 1.2 || Math.hypot(b.vx, b.vz) > 1.8 || b.y < 0)
      );

      if (activeProj || blocksStillFalling) {
        this.settlingTimer = Math.max(this.settlingTimer - dt * 0.45, 0.85);
      } else {
        this.settlingTimer -= dt;
      }

      if (this.settlingTimer <= 0) {
        this.triggerDefeat();
      }
    }
  }

  private triggerVictory(): void {
    this.phase = 'victory';
    this.isCharging = false;
    this.chargeTime = 0;
    orbitAudio.stopChargeHum();

    // Clean-Sweep Bonus for unused ammo!
    const unusedAmmo = this.ammo;
    this.cleanSweepBonus = unusedAmmo * CLEAN_SWEEP_PER_AMMO;
    if (this.cleanSweepBonus > 0) {
      this.addScore(this.cleanSweepBonus);
    }

    const shotsUsed = this.maxAmmo - this.ammo;
    if (shotsUsed <= this.stage.parAmmo) {
      this.starsEarned = 3;
    } else if (shotsUsed <= this.stage.parAmmo + 2 || unusedAmmo >= 1) {
      this.starsEarned = 2;
    } else {
      this.starsEarned = 1;
    }

    const variants: OutcomeCameraVariant[] = ['orbit_crane', 'splash_sweep', 'spiral_hero'];
    const variant = variants[victoryVariantSeq % variants.length];
    victoryVariantSeq++;

    this.outcomeCinematic = {
      kind: 'victory',
      variant,
      elapsed: 0,
      focusX: 0,
      focusY: 1.6,
      focusZ: 0,
    };
    this.winFireworkTimer = 0.08;

    orbitAudio.playVictoryFanfare(this.starsEarned, unusedAmmo);
    this.spawnRipple(0, 0, 12.5, 0x00f0ff);
    this.spawnBurst(0, 2.2, 0, 36, 0x00f0ff, 'confetti', 9.5);
    this.spawnBurst(0, 3.0, 0, 28, 0xffb020, 'confetti', 8.5);

    this.emitHud(true);
    this.callbacks.onStageComplete({
      stageId: this.stage.id,
      stageIndex: this.stage.index,
      mode: this.mode,
      endlessWave: this.endlessWave,
      stageScore: this.stageScore,
      totalScore: this.score,
      starsEarned: this.starsEarned,
      bestShotCombo: this.bestShotCombo,
      cleanSweepBonus: this.cleanSweepBonus,
      unusedAmmo,
    });
  }

  private triggerDefeat(): void {
    this.phase = 'defeat';
    this.isCharging = false;
    this.chargeTime = 0;
    orbitAudio.stopChargeHum();

    const variants: OutcomeCameraVariant[] = ['defeat_pullback', 'defeat_drift'];
    const variant = variants[defeatVariantSeq % variants.length];
    defeatVariantSeq++;

    this.outcomeCinematic = {
      kind: 'defeat',
      variant,
      elapsed: 0,
      focusX: 0,
      focusY: Math.min(2.6, this.towerHeight * 0.45),
      focusZ: 0,
    };

    orbitAudio.playDefeatSting();
    this.emitHud(true);
    this.callbacks.onStageFailed({
      stageId: this.stage.id,
      stageIndex: this.stage.index,
      mode: this.mode,
      endlessWave: this.endlessWave,
      totalScore: this.score,
      bestShotCombo: this.bestShotCombo,
    });
  }

  private spawnRipple(x: number, z: number, maxRadius: number, colorHex: number): void {
    this.ripples.push({
      id: this.nextId++,
      x,
      z,
      age: 0,
      maxAge: 1.15,
      maxRadius,
      colorHex,
    });
    if (this.ripples.length > 26) {
      this.ripples.shift();
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    kind: ParticleState['kind'],
    speed: number
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + (Math.random() - 0.5) * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.35;

      const theta = Math.random() * Math.PI * 2;
      const up = kind === 'splash' ? 0.55 + Math.random() * 0.95 : -0.25 + Math.random() * 1.1;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(theta) * spd * (kind === 'splash' ? 0.65 : 1.0);
      p.vy = up * spd;
      p.vz = Math.sin(theta) * spd * (kind === 'splash' ? 0.65 : 1.0);
      p.size =
        kind === 'shard'
          ? 0.16 + Math.random() * 0.18
          : kind === 'confetti'
            ? 0.15 + Math.random() * 0.12
            : 0.1 + Math.random() * 0.14;
      p.age = 0;
      p.maxAge =
        kind === 'confetti'
          ? 1.5 + Math.random() * 0.9
          : kind === 'splash'
            ? 0.65 + Math.random() * 0.4
            : 0.45 + Math.random() * 0.35;
      p.colorHex = colorHex;
      p.kind = kind;
      p.gravity = kind === 'confetti' ? -5.5 : kind === 'laser' ? -3.5 : -17.5;
      spawned++;
    }
  }

  private addCallout(
    text: string,
    subtext: string | undefined,
    color: string,
    x: number,
    y: number,
    z: number,
    scale = 1
  ): void {
    this.callouts.push({
      id: this.nextId++,
      text,
      subtext,
      color,
      x,
      y,
      z,
      age: 0,
      maxAge: 1.25,
      scale,
    });
    if (this.callouts.length > 10) {
      this.callouts.shift();
    }
  }

  private updateEffects(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind === 'confetti') {
        p.vx *= Math.exp(-1.2 * dt);
        p.vz *= Math.exp(-1.2 * dt);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age >= this.ripples[i].maxAge) {
        this.ripples.splice(i, 1);
      }
    }

    for (let i = this.laserBeams.length - 1; i >= 0; i--) {
      this.laserBeams[i].age += dt;
      if (this.laserBeams[i].age >= this.laserBeams[i].maxAge) {
        this.laserBeams.splice(i, 1);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.y += dt * 1.65;
      if (c.age >= c.maxAge) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private computeChargeRatio(heldSec: number): number {
    if (heldSec <= LASER_FULL_CHARGE_TIME) {
      return THREE.MathUtils.clamp(heldSec / LASER_FULL_CHARGE_TIME, 0, 1);
    }
    // Smooth rhythmic energy pulse between 0.68 and 1.0 if held past peak so players can time the golden sweet spot!
    const over = heldSec - LASER_FULL_CHARGE_TIME;
    return 0.68 + 0.32 * (0.5 + 0.5 * Math.cos(over * 4.4));
  }

  private isPerfectChargeForTime(heldSec: number): boolean {
    if (heldSec < LASER_CHARGE_THRESHOLD) return false;
    return this.computeChargeRatio(heldSec) >= PERFECT_CHARGE_MIN;
  }

  public getChargeRatio(): number {
    if (!this.isCharging) return 0;
    return this.computeChargeRatio(this.chargeTime);
  }

  public isLaserCharged(): boolean {
    return this.isCharging && this.chargeTime >= LASER_CHARGE_THRESHOLD;
  }

  public isPerfectCharge(): boolean {
    return this.isCharging && this.isPerfectChargeForTime(this.chargeTime);
  }

  public getHudSnapshot(): OrbitHudSnapshot {
    return {
      phase: this.phase,
      mode: this.mode,
      stageIndex: this.stage.index,
      stageId: this.stage.id,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      stageTip: this.stage.tip,
      endlessWave: this.endlessWave,
      score: this.score,
      bestScore: this.bestScore,
      stageScore: this.stageScore,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      targetsRemaining: this.targetsRemaining,
      targetsTotal: this.targetsTotal,
      stonesRemaining: this.stonesRemaining,
      stonesPierced: this.stonesPierced,
      isCharging: this.isCharging,
      chargeRatio: this.getChargeRatio(),
      laserReady: this.isLaserCharged(),
      perfectCharge: this.isPerfectCharge(),
      activeCombo: this.activeCombo,
      bestShotCombo: this.bestShotCombo,
      cleanSweepBonus: this.cleanSweepBonus,
      starsEarned: this.starsEarned,
      settlingTimer: this.settlingTimer,
      rotationSpeed: this.currentRotSpeed,
      outcomeCinematic: this.outcomeCinematic ? { ...this.outcomeCinematic } : null,
    };
  }

  private emitHud(force: boolean): void {
    if (force || this.callbacks.onHudChange) {
      this.callbacks.onHudChange(this.getHudSnapshot());
    }
  }

  public getRenderSnapshot(): OrbitRenderSnapshot {
    return {
      phase: this.phase,
      pedestalAngle: this.pedestalAngle,
      pedestalRadius: this.stage.pedestalRadius,
      towerHeight: this.towerHeight,
      cannonPos: CANNON_POS,
      aimTarget: this.aimTarget,
      aimYaw: this.aimYaw,
      aimPitch: this.aimPitch,
      recoil: this.recoil,
      muzzleFlash: this.muzzleFlash,
      isCharging: this.isCharging,
      chargeRatio: this.getChargeRatio(),
      laserReady: this.isLaserCharged(),
      perfectCharge: this.isPerfectCharge(),
      screenShake: this.screenShake,
      blocks: this.blocks,
      projectiles: this.projectiles,
      ripples: this.ripples,
      particles: this.particles,
      laserBeams: this.laserBeams,
      callouts: this.callouts,
      outcomeCinematic: this.outcomeCinematic,
      time: this.time,
    };
  }

  public dispose(): void {
    orbitAudio.stopChargeHum();
  }
}
