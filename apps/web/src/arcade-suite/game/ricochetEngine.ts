import { RicochetUgcData } from './arcadeUgc';
import { soundEngine } from './audio';
import { generateRicochetLevel, RicochetLevel, RicochetTarget } from './levelGenerator';
import { getDailyNumber, getTodayUTCDateString, hashString } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface RicochetHudSnapshot {
  score: number;
  stage: number;
  totalDailyStages: number;
  shotsLeft: number;
  maxShots: number;
  targetsLeft: number;
  totalTargets: number;
  banks: number;
  lives: number;
  maxLives: number;
  triBounceCharges: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface RicochetEngineCallbacks {
  onHudUpdate: (hud: RicochetHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Callout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const LOGICAL_W = 420;
const LOGICAL_H = 640;
const DAILY_STAGE_COUNT = 5;
const MAX_LIVES = 2;
const BOLT_SPEED = 940;
const BOLT_RADIUS = 5.5;

const BLASTER_PALETTES: Record<string, { beam: string; core: string; glow: string }> = {
  cobalt: { beam: '#38BDF8', core: '#E0F2FE', glow: 'rgba(56, 189, 248, 0.38)' },
  emerald_ray: { beam: '#10B981', core: '#D1FAE5', glow: 'rgba(16, 185, 129, 0.38)' },
  solar_lance: { beam: '#F59E0B', core: '#FEF3C7', glow: 'rgba(245, 158, 11, 0.4)' },
  violet_rail: { beam: '#A78BFA', core: '#EDE9FE', glow: 'rgba(167, 139, 250, 0.42)' },
};

export class RicochetEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: RicochetEngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private dpr = 1;
  private viewWidth = 390;
  private viewHeight = 844;

  private state: GameState = 'TITLE_MENU';
  private mode: GameMode = 'daily';
  private seed = 1;
  private dailyDate = getTodayUTCDateString();
  private dailyNumber = getDailyNumber(this.dailyDate);
  private duelChallenge: DuelChallenge | null = null;
  private duelBeatNotified = false;

  private blasterSkin = 'cobalt';
  private stageIndex = 1;
  private level!: RicochetLevel;

  // Projectile state
  private boltActive = false;
  private boltX = 0;
  private boltY = 0;
  private boltVx = 0;
  private boltVy = 0;
  private boltBounces = 0;
  private boltHitsThisShot = 0;
  private boltTrail: Array<{ x: number; y: number; alpha: number }> = [];
  private hitCooldownMap = new Map<number, number>();

  // Aiming state
  private isAiming = false;
  private aimAngle = -Math.PI / 2;
  private aimValid = false;

  // Telemetry
  private score = 0;
  private shotsLeft = 3;
  private maxShots = 3;
  private lives = MAX_LIVES;
  private stagesCleared = 0;
  private targetsEliminated = 0;
  private totalBanks = 0;
  private ricochetLog: string[] = [];
  private triBounceCharges = 0;
  private boostUsed = false;
  private reviveUsed = false;
  private stageClearDelay = 0;
  private pendingStageAdvance = false;

  private elapsed = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: Callout[] = [];
  private shakeTime = 0;
  private shakeIntensity = 0;

  private customPuzzle: RicochetUgcData | null = null;
  private customVerifyMode = false;
  private onVerifiedCallback: ((shotsUsed: number) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: RicochetEngineCallbacks,
    initialSkin = 'cobalt'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Ricochet Shot');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.setBlasterSkin(initialSkin);
    this.level = generateRicochetLevel(hashString(`ricochet-preview:${this.dailyDate}`), 1);
    this.resize();
    this.startLoop();
  }

  public setBlasterSkin(skin: string): void {
    this.blasterSkin = BLASTER_PALETTES[skin] ? skin : 'cobalt';
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
    const h = Math.max(480, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = w;
    this.viewHeight = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private getTransform() {
    const scale = Math.min(this.viewWidth / LOGICAL_W, this.viewHeight / LOGICAL_H);
    const offsetX = (this.viewWidth - LOGICAL_W * scale) * 0.5;
    const offsetY = (this.viewHeight - LOGICAL_H * scale) * 0.5;
    return { scale, offsetX, offsetY };
  }

  private toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = this.getTransform();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  public startRun(mode: GameMode, duel?: DuelChallenge | null): void {
    this.mode = mode;
    this.duelChallenge = duel ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (mode === 'daily') {
      this.seed = hashString(`gamepad-win:${this.dailyDate}:ricochet`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.stageIndex = 1;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.stagesCleared = 0;
    this.targetsEliminated = 0;
    this.totalBanks = 0;
    this.ricochetLog = [];
    this.triBounceCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = false;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.customPuzzle = null;
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.loadStage(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public startCustomPuzzle(
    puzzle: RicochetUgcData,
    options?: {
      title?: string;
      verifyMode?: boolean;
      onVerified?: (shotsUsed: number) => void;
    }
  ): void {
    this.mode = 'daily';
    this.duelChallenge = null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.seed = 777;

    this.customPuzzle = JSON.parse(JSON.stringify(puzzle)) as RicochetUgcData;
    void options?.title;
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.stageIndex = 1;
    this.score = 0;
    this.lives = 1;
    this.stagesCleared = 0;
    this.targetsEliminated = 0;
    this.totalBanks = 0;
    this.ricochetLog = [];
    this.triBounceCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = true;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.loadStage(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  private buildCustomLevel(puzzle: RicochetUgcData): RicochetLevel {
    const bounds = { x: 24, y: 84, w: 372, h: 492 };
    return {
      stageIndex: 1,
      seed: 777,
      bounds,
      emitter: {
        x: Math.max(bounds.x + 28, Math.min(bounds.x + bounds.w - 28, puzzle.emitterX)),
        y: bounds.y + bounds.h - 34,
      },
      maxShots: Math.max(1, Math.min(10, puzzle.maxShots)),
      maxBounces: 7,
      walls: puzzle.walls.map((w) => ({ ...w, broken: false })),
      targets: puzzle.targets.map((t, idx) => ({
        id: idx + 1,
        x: t.x,
        y: t.y,
        r: t.r,
        kind: t.kind,
        hp: t.kind === 'armored' ? 2 : 1,
      })),
    };
  }

  private loadStage(idx: number): void {
    this.stageIndex = idx;
    this.level = this.customPuzzle
      ? this.buildCustomLevel(this.customPuzzle)
      : generateRicochetLevel(this.seed, idx);
    this.shotsLeft = this.level.maxShots;
    this.maxShots = this.level.maxShots;
    this.boltActive = false;
    this.boltTrail = [];
    this.isAiming = false;
    this.aimValid = false;
    this.pendingStageAdvance = false;
    this.stageClearDelay = 0;
    this.hitCooldownMap.clear();
  }

  public pause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    }
  }

  public resume(): void {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  public getState(): GameState {
    return this.state;
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public reviveRun(): void {
    if (this.mode !== 'endless' || this.reviveUsed) return;
    this.reviveUsed = true;
    this.lives = 1;
    this.shotsLeft = 2;
    this.boltActive = false;
    this.pendingStageAdvance = false;
    this.state = 'PLAYING';
    this.addCallout(LOGICAL_W * 0.5, LOGICAL_H * 0.45, '+2 SHOTS!', '#34D399');
    this.emitHud();
  }

  public applyEndlessTriBounceBoost(): void {
    if (this.mode !== 'endless' || this.boostUsed) return;
    this.boostUsed = true;
    this.triBounceCharges = 3;
    this.addCallout(this.level.emitter.x, this.level.emitter.y - 34, '3-BOUNCE SIGHT!', '#38BDF8');
    this.emitHud();
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING' || this.boltActive || this.pendingStageAdvance) return;
    const pt = this.toLogical(clientX, clientY);
    this.isAiming = true;
    this.updateAimFromPoint(pt.x, pt.y);
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.isAiming || this.state !== 'PLAYING') return;
    const pt = this.toLogical(clientX, clientY);
    this.updateAimFromPoint(pt.x, pt.y);
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    if (!this.isAiming) return;
    const pt = this.toLogical(clientX, clientY);
    this.updateAimFromPoint(pt.x, pt.y);
    this.isAiming = false;
    if (this.state !== 'PLAYING' || this.boltActive || this.pendingStageAdvance || !this.aimValid) return;
    this.fireBolt();
  }

  private updateAimFromPoint(x: number, y: number): void {
    const ex = this.level.emitter.x;
    const ey = this.level.emitter.y;
    const dx = x - ex;
    const dy = y - ey;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) {
      this.aimValid = false;
      return;
    }

    let angle = Math.atan2(dy, dx);
    // If user drags slightly downward below emitter (pull-back habit), invert angle upward
    if (dy > 16) {
      angle = Math.atan2(-dy, -dx);
    }
    // Clamp so shot doesn't travel flat/down into floor
    const minAngle = -Math.PI + 0.14;
    const maxAngle = -0.14;
    if (angle > 0 || angle > maxAngle) angle = maxAngle;
    if (angle < minAngle) angle = minAngle;

    this.aimAngle = angle;
    this.aimValid = true;
  }

  private fireBolt(): void {
    if (this.shotsLeft <= 0) return;
    this.shotsLeft -= 1;
    this.boltActive = true;
    this.boltX = this.level.emitter.x + Math.cos(this.aimAngle) * 18;
    this.boltY = this.level.emitter.y + Math.sin(this.aimAngle) * 18;
    this.boltVx = Math.cos(this.aimAngle) * BOLT_SPEED;
    this.boltVy = Math.sin(this.aimAngle) * BOLT_SPEED;
    this.boltBounces = 0;
    this.boltHitsThisShot = 0;
    this.boltTrail = [];
    this.hitCooldownMap.clear();
    if (this.triBounceCharges > 0) {
      this.triBounceCharges -= 1;
    }
    soundEngine.playLaunch(true);
    this.emitHud();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const progress = 1 - s.life / s.maxLife;
        s.radius = 6 + (s.maxRadius - 6) * progress;
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.state !== 'PLAYING') return;

    if (this.pendingStageAdvance) {
      this.stageClearDelay -= dt;
      if (this.stageClearDelay <= 0) {
        this.pendingStageAdvance = false;
        if (this.customVerifyMode && this.onVerifiedCallback) {
          const shotsUsed = Math.max(1, this.maxShots - this.shotsLeft);
          this.state = 'PAUSED';
          this.onVerifiedCallback(shotsUsed);
          return;
        }
        if (this.customPuzzle) {
          this.finishRun('complete', false);
          return;
        }
        if (this.mode === 'daily' && this.stageIndex >= DAILY_STAGE_COUNT) {
          this.finishRun('complete', false);
        } else {
          this.loadStage(this.stageIndex + 1);
          this.emitHud();
        }
      }
      return;
    }

    if (this.boltActive) {
      for (const [id, cd] of this.hitCooldownMap.entries()) {
        if (cd - dt <= 0) this.hitCooldownMap.delete(id);
        else this.hitCooldownMap.set(id, cd - dt);
      }

      const subSteps = 6;
      const subDt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        if (!this.boltActive) break;
        this.stepBolt(subDt);
      }
    }
  }

  private stepBolt(dt: number): void {
    const prevX = this.boltX;
    const prevY = this.boltY;
    this.boltX += this.boltVx * dt;
    this.boltY += this.boltVy * dt;

    this.boltTrail.push({ x: this.boltX, y: this.boltY, alpha: 0.9 });
    if (this.boltTrail.length > 26) this.boltTrail.shift();

    const { x: bx, y: by, w: bw, h: bh } = this.level.bounds;
    let bounced = false;

    // Arena boundary reflections
    if (this.boltX - BOLT_RADIUS < bx) {
      this.boltX = bx + BOLT_RADIUS;
      this.boltVx = Math.abs(this.boltVx);
      bounced = true;
    } else if (this.boltX + BOLT_RADIUS > bx + bw) {
      this.boltX = bx + bw - BOLT_RADIUS;
      this.boltVx = -Math.abs(this.boltVx);
      bounced = true;
    }

    if (this.boltY - BOLT_RADIUS < by) {
      this.boltY = by + BOLT_RADIUS;
      this.boltVy = Math.abs(this.boltVy);
      bounced = true;
    } else if (this.boltY + BOLT_RADIUS > by + bh) {
      // Bottom floor absorbs/reflects up to maxBounces
      this.boltY = by + bh - BOLT_RADIUS;
      this.boltVy = -Math.abs(this.boltVy);
      bounced = true;
    }

    // Internal steel & glass obstacles
    for (const wall of this.level.walls) {
      if (wall.broken) continue;
      const closestX = Math.max(wall.x, Math.min(this.boltX, wall.x + wall.w));
      const closestY = Math.max(wall.y, Math.min(this.boltY, wall.y + wall.h));
      const dx = this.boltX - closestX;
      const dy = this.boltY - closestY;
      if (dx * dx + dy * dy <= BOLT_RADIUS * BOLT_RADIUS) {
        if (wall.kind === 'glass') {
          wall.broken = true;
          soundEngine.playTick();
          this.spawnSparks(closestX, closestY, '#67E8F9', 14);
          this.addCallout(wall.x + wall.w * 0.5, wall.y, 'SHATTER!', '#67E8F9');
          continue;
        }
        // Steel reflection
        const prevOutsideX = prevX < wall.x - BOLT_RADIUS * 0.4 || prevX > wall.x + wall.w + BOLT_RADIUS * 0.4;
        const prevOutsideY = prevY < wall.y - BOLT_RADIUS * 0.4 || prevY > wall.y + wall.h + BOLT_RADIUS * 0.4;
        if (prevOutsideX && !prevOutsideY) {
          this.boltVx = -this.boltVx;
          this.boltX = prevX < wall.x ? wall.x - BOLT_RADIUS - 0.5 : wall.x + wall.w + BOLT_RADIUS + 0.5;
        } else if (prevOutsideY && !prevOutsideX) {
          this.boltVy = -this.boltVy;
          this.boltY = prevY < wall.y ? wall.y - BOLT_RADIUS - 0.5 : wall.y + wall.h + BOLT_RADIUS + 0.5;
        } else if (Math.abs(dx) > Math.abs(dy)) {
          this.boltVx = -this.boltVx;
          this.boltX += Math.sign(dx || 1) * 2;
        } else {
          this.boltVy = -this.boltVy;
          this.boltY += Math.sign(dy || 1) * 2;
        }
        bounced = true;
      }
    }

    if (bounced) {
      this.boltBounces += 1;
      this.totalBanks += 1;
      soundEngine.playGolfBounce();
      const palette = BLASTER_PALETTES[this.blasterSkin] ?? BLASTER_PALETTES.cobalt;
      this.spawnSparks(this.boltX, this.boltY, palette.beam, 7);
      if (this.boltBounces > this.level.maxBounces) {
        this.endBoltFlight();
        return;
      }
    }

    // Target collisions
    for (const target of this.level.targets) {
      if (target.hp <= 0) continue;
      if (this.hitCooldownMap.has(target.id)) continue;
      const dist = Math.hypot(this.boltX - target.x, this.boltY - target.y);
      if (dist <= target.r + BOLT_RADIUS) {
        this.hitCooldownMap.set(target.id, 0.14);
        this.damageTarget(target, true);
        // Reflect slightly off armored targets if still alive
        if (target.hp > 0) {
          const nx = (this.boltX - target.x) / (dist || 1);
          const ny = (this.boltY - target.y) / (dist || 1);
          const dot = this.boltVx * nx + this.boltVy * ny;
          this.boltVx -= 2 * dot * nx;
          this.boltVy -= 2 * dot * ny;
          this.boltBounces += 1;
          this.totalBanks += 1;
        }
      }
    }
  }

  private damageTarget(target: RicochetTarget, directHit: boolean): void {
    target.hp -= 1;
    if (target.hp > 0) {
      soundEngine.playGolfBounce();
      this.spawnSparks(target.x, target.y, '#FBBF24', 10);
      this.addCallout(target.x, target.y - 16, 'CRACK!', '#FBBF24');
      return;
    }

    this.targetsEliminated += 1;
    this.boltHitsThisShot += 1;

    if (target.kind === 'barrel') {
      soundEngine.playHordePop(true);
      this.shakeTime = 0.22;
      this.shakeIntensity = 7;
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 10,
        maxRadius: 96,
        life: 0.36,
        maxLife: 0.36,
        color: '#FB7185',
      });
      this.spawnSparks(target.x, target.y, '#FB7185', 24);
      const pts = 180 + this.boltBounces * 35;
      this.score += pts;
      this.addCallout(target.x, target.y - 18, `BOOM +${pts}`, '#FB7185');

      // Detonate nearby targets & glass walls
      for (const wall of this.level.walls) {
        if (!wall.broken && wall.kind === 'glass') {
          const cx = wall.x + wall.w * 0.5;
          const cy = wall.y + wall.h * 0.5;
          if (Math.hypot(cx - target.x, cy - target.y) <= 105) {
            wall.broken = true;
            this.spawnSparks(cx, cy, '#67E8F9', 12);
          }
        }
      }
      for (const other of this.level.targets) {
        if (other.id !== target.id && other.hp > 0) {
          if (Math.hypot(other.x - target.x, other.y - target.y) <= 92) {
            this.damageTarget(other, false);
          }
        }
      }
    } else {
      soundEngine.playHordePop(false);
      const bankBonus = directHit ? this.boltBounces * 40 : 60;
      const basePts = target.kind === 'armored' ? 220 : 140;
      const pts = basePts + bankBonus;
      this.score += pts;
      const color = target.kind === 'armored' ? '#FBBF24' : '#38BDF8';
      this.spawnSparks(target.x, target.y, color, 16);
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: 42,
        life: 0.24,
        maxLife: 0.24,
        color,
      });
      this.addCallout(
        target.x,
        target.y - 16,
        this.boltBounces > 0 && directHit ? `${this.boltBounces}x BANK +${pts}` : `+${pts}`,
        color
      );
    }

    this.checkDuelProgress();
    this.emitHud();

    if (this.level.targets.every((t) => t.hp <= 0) && !this.pendingStageAdvance) {
      this.handleStageClear();
    }
  }

  private handleStageClear(): void {
    this.boltActive = false;
    this.stagesCleared += 1;
    const shotBonus = this.shotsLeft * 110;
    this.score += 150 + shotBonus;
    soundEngine.playSignalSolved();

    if (this.shotsLeft === this.maxShots - 1) {
      this.ricochetLog.push('🎯');
    } else if (this.boltBounces >= 3) {
      this.ricochetLog.push('⚡');
    } else {
      this.ricochetLog.push('💥');
    }
    if (this.ricochetLog.length > 14) this.ricochetLog.shift();

    this.addCallout(
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.42,
      shotBonus > 0 ? `STAGE CLEAR +${150 + shotBonus}` : 'STAGE CLEAR!',
      '#34D399'
    );
    this.checkDuelProgress();
    this.pendingStageAdvance = true;
    this.stageClearDelay = 0.65;
    this.emitHud();
  }

  private endBoltFlight(): void {
    this.boltActive = false;
    this.spawnSparks(this.boltX, this.boltY, '#94A3B8', 8);

    const remaining = this.level.targets.filter((t) => t.hp > 0).length;
    if (remaining === 0) {
      if (!this.pendingStageAdvance) this.handleStageClear();
      return;
    }

    if (this.shotsLeft <= 0) {
      this.lives -= 1;
      soundEngine.playCrash();
      if (!this.customPuzzle && this.lives > 0) {
        this.addCallout(LOGICAL_W * 0.5, LOGICAL_H * 0.44, 'RETRY STAGE (-1 ❤️)', '#FB7185');
        this.loadStage(this.stageIndex);
        this.emitHud();
      } else {
        this.finishRun('overrun', !this.customPuzzle && this.mode === 'endless' && !this.reviveUsed);
      }
    } else {
      this.emitHud();
    }
  }

  private checkDuelProgress(): void {
    if (
      this.mode === 'duel' &&
      this.duelChallenge &&
      !this.duelBeatNotified &&
      this.score > this.duelChallenge.targetScore
    ) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.addCallout(LOGICAL_W * 0.5, 118, 'PASSED RIVAL SCORE!', '#FACC15');
    }
  }

  private finishRun(reason: RunStats['failureReason'], canRevive: boolean): void {
    this.state = 'GAME_OVER';
    this.callbacks.onGameOver({
      game: 'ricochet',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: this.stagesCleared,
      perfectSnaps: this.targetsEliminated,
      grazes: this.totalBanks,
      maxStreak: this.stagesCleared,
      flightLog: [],
      failureReason: reason,
      ricochetStages: this.stagesCleared,
      ricochetTargets: this.targetsEliminated,
      ricochetBanks: this.totalBanks,
      ricochetLog: [...this.ricochetLog],
      canRevive,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private computePreviewPoints(maxBouncesPreview: number): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [
      { x: this.level.emitter.x, y: this.level.emitter.y },
    ];
    let x = this.level.emitter.x + Math.cos(this.aimAngle) * 18;
    let y = this.level.emitter.y + Math.sin(this.aimAngle) * 18;
    let dx = Math.cos(this.aimAngle);
    let dy = Math.sin(this.aimAngle);
    const { x: bx, y: by, w: bw, h: bh } = this.level.bounds;
    let bounces = 0;
    const step = 4;
    let steps = 0;

    while (bounces <= maxBouncesPreview && steps < 280) {
      steps += 1;
      const nx = x + dx * step;
      const ny = y + dy * step;

      let hitWall = false;
      if (nx - BOLT_RADIUS < bx || nx + BOLT_RADIUS > bx + bw) {
        pts.push({ x: Math.max(bx + BOLT_RADIUS, Math.min(bx + bw - BOLT_RADIUS, nx)), y });
        dx = -dx;
        bounces += 1;
        hitWall = true;
      }
      if (ny - BOLT_RADIUS < by || ny + BOLT_RADIUS > by + bh) {
        pts.push({ x, y: Math.max(by + BOLT_RADIUS, Math.min(by + bh - BOLT_RADIUS, ny)) });
        dy = -dy;
        bounces += 1;
        hitWall = true;
      }

      for (const wall of this.level.walls) {
        if (wall.broken || wall.kind === 'glass') continue;
        const cx = Math.max(wall.x, Math.min(nx, wall.x + wall.w));
        const cy = Math.max(wall.y, Math.min(ny, wall.y + wall.h));
        if ((nx - cx) ** 2 + (ny - cy) ** 2 <= BOLT_RADIUS * BOLT_RADIUS) {
          pts.push({ x, y });
          const prevOutX = x < wall.x - BOLT_RADIUS * 0.4 || x > wall.x + wall.w + BOLT_RADIUS * 0.4;
          const prevOutY = y < wall.y - BOLT_RADIUS * 0.4 || y > wall.y + wall.h + BOLT_RADIUS * 0.4;
          if (prevOutX && !prevOutY) dx = -dx;
          else if (prevOutY && !prevOutX) dy = -dy;
          else if (Math.abs(nx - cx) > Math.abs(ny - cy)) dx = -dx;
          else dy = -dy;
          bounces += 1;
          hitWall = true;
          break;
        }
      }

      if (!hitWall) {
        x = nx;
        y = ny;
      } else {
        x += dx * step;
        y += dy * step;
      }

      // Stop preview if hitting an active target
      let hitTarget = false;
      for (const t of this.level.targets) {
        if (t.hp > 0 && Math.hypot(x - t.x, y - t.y) <= t.r + BOLT_RADIUS) {
          pts.push({ x, y });
          hitTarget = true;
          break;
        }
      }
      if (hitTarget) break;
    }

    if (pts.length === 1 || Math.hypot(x - pts[pts.length - 1].x, y - pts[pts.length - 1].y) > 4) {
      pts.push({ x, y });
    }
    return pts;
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 210;
      const life = 0.25 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.6,
        color,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private emitHud(): void {
    const alive = this.level.targets.filter((t) => t.hp > 0).length;
    this.callbacks.onHudUpdate({
      score: this.score,
      stage: this.stageIndex,
      totalDailyStages: DAILY_STAGE_COUNT,
      shotsLeft: this.shotsLeft,
      maxShots: this.maxShots,
      targetsLeft: alive,
      totalTargets: this.level.targets.length,
      banks: this.totalBanks,
      lives: this.lives,
      maxLives: MAX_LIVES,
      triBounceCharges: this.triBounceCharges,
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#060914';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const { scale, offsetX, offsetY } = this.getTransform();
    ctx.save();
    const sx = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const sy = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    ctx.translate(offsetX + sx * scale, offsetY + sy * scale);
    ctx.scale(scale, scale);

    const { x: bx, y: by, w: bw, h: bh } = this.level.bounds;
    const palette = BLASTER_PALETTES[this.blasterSkin] ?? BLASTER_PALETTES.cobalt;

    // Arena backing & tactical grid
    const bgGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    bgGrad.addColorStop(0, '#0B1326');
    bgGrad.addColorStop(1, '#080E1E');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 16);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = bx + 36; gx < bx + bw; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, by);
      ctx.lineTo(gx, by + bh);
      ctx.stroke();
    }
    for (let gy = by + 36; gy < by + bh; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(bx, gy);
      ctx.lineTo(bx + bw, gy);
      ctx.stroke();
    }

    // Outer steel boundary frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 16);
    ctx.stroke();

    // Walls (steel & glass)
    for (const wall of this.level.walls) {
      if (wall.broken) continue;
      if (wall.kind === 'glass') {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.22)';
        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 4);
        ctx.fill();
        ctx.stroke();
        // Diagonal glint
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.moveTo(wall.x + 6, wall.y + 3);
        ctx.lineTo(wall.x + Math.min(wall.w - 4, 22), wall.y + wall.h - 3);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 5);
        ctx.fill();
        ctx.stroke();
        // Top highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(wall.x + 3, wall.y + 2, wall.w - 6, 3);
      }
    }

    // Targets
    for (const target of this.level.targets) {
      if (target.hp <= 0) continue;
      const pulse = 1 + Math.sin(this.elapsed * 4.5 + target.id) * 0.05;

      if (target.kind === 'barrel') {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.2)';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r * 1.35 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E11D48';
        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFF1F2';
        ctx.font = '700 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💥', target.x, target.y + 0.5);
      } else if (target.kind === 'armored') {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = target.hp >= 2 ? '#B45309' : '#0284C7';
        ctx.strokeStyle = target.hp >= 2 ? '#FBBF24' : '#7DD3FC';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${target.hp}HP`, target.x, target.y + 0.5);
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r * 1.3 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Laser aim sightline
    if (this.isAiming && this.aimValid && !this.boltActive) {
      const previewMax = this.triBounceCharges > 0 ? 3 : 1;
      const pts = this.computePreviewPoints(previewMax);
      ctx.save();
      ctx.strokeStyle = palette.beam;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.fillStyle = palette.core;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Emitter Turret
    const ex = this.level.emitter.x;
    const ey = this.level.emitter.y;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(this.isAiming && this.aimValid ? this.aimAngle : -Math.PI * 0.5);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = palette.beam;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(0, -6, 24, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = palette.beam;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(ex, ey, 5, 0, Math.PI * 2);
    ctx.fill();

    // Active Bolt + Trail
    if (this.boltActive) {
      for (let i = 1; i < this.boltTrail.length; i++) {
        const prev = this.boltTrail[i - 1];
        const curr = this.boltTrail[i];
        const frac = i / this.boltTrail.length;
        ctx.strokeStyle = palette.beam;
        ctx.globalAlpha = frac * 0.7;
        ctx.lineWidth = 2 + frac * 4;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.arc(this.boltX, this.boltY, BOLT_RADIUS * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.core;
      ctx.beginPath();
      ctx.arc(this.boltX, this.boltY, BOLT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shockwaves & Particles
    for (const s of this.shockwaves) {
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Shot dots under arena
    const dotY = by + bh + 22;
    const totalW = (this.maxShots - 1) * 18;
    for (let i = 0; i < this.maxShots; i++) {
      const dx = LOGICAL_W * 0.5 - totalW * 0.5 + i * 18;
      const active = i < this.shotsLeft;
      ctx.fillStyle = active ? palette.beam : 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.arc(dx, dotY, active ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Callouts
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / (c.maxLife * 0.45));
      ctx.fillStyle = c.color;
      ctx.font = '700 14px Space Grotesk, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
