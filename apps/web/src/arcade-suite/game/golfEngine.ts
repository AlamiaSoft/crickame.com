import { soundEngine } from './audio';
import { generateGolfLevel, GolfBiome, GolfLevel } from './levelGenerator';
import { getDailyNumber, getTodayUTCDateString, hashString } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface GolfHudSnapshot {
  score: number;
  hole: number;
  totalDailyHoles: number;
  strokes: number;
  maxStrokes: number;
  par: number;
  lives: number;
  maxLives: number;
  proAimCharges: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface GolfEngineCallbacks {
  onHudUpdate: (hud: GolfHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface GolfCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const DAILY_HOLE_COUNT = 5;
const LOGICAL_W = 420;
const LOGICAL_H = 640;
const BALL_RADIUS = 9.5;
const MAX_LIVES = 3;

const BIOME_PALETTES: Record<
  GolfBiome,
  {
    turfA: string;
    turfB: string;
    wall: string;
    wallStroke: string;
    rim: string;
    skyTop: string;
    skyBot: string;
    horizonGlow: string;
    deck: string;
    prop: string;
    accent: string;
  }
> = {
  midnight_links: {
    turfA: '#081C2E',
    turfB: '#0B263D',
    wall: '#1E293B',
    wallStroke: '#38BDF8',
    rim: '#0D172B',
    skyTop: '#040916',
    skyBot: '#0B1934',
    horizonGlow: 'rgba(56, 189, 248, 0.16)',
    deck: '#0E1C36',
    prop: '#132B4C',
    accent: '#38BDF8',
  },
  neon_putting: {
    turfA: '#0E1432',
    turfB: '#141D45',
    wall: '#261D4C',
    wallStroke: '#A78BFA',
    rim: '#130E2C',
    skyTop: '#070517',
    skyBot: '#18113C',
    horizonGlow: 'rgba(167, 139, 250, 0.18)',
    deck: '#1A133D',
    prop: '#281E5A',
    accent: '#A78BFA',
  },
  solar_dunes: {
    turfA: '#1C141E',
    turfB: '#261B27',
    wall: '#3B252E',
    wallStroke: '#F59E0B',
    rim: '#191016',
    skyTop: '#12080E',
    skyBot: '#29151B',
    horizonGlow: 'rgba(245, 158, 11, 0.17)',
    deck: '#26151B',
    prop: '#3A2024',
    accent: '#F59E0B',
  },
  glacier_park: {
    turfA: '#071F23',
    turfB: '#0A2B30',
    wall: '#173A3F',
    wallStroke: '#34D399',
    rim: '#081B1E',
    skyTop: '#041013',
    skyBot: '#09262A',
    horizonGlow: 'rgba(52, 211, 153, 0.16)',
    deck: '#0B282C',
    prop: '#123D42',
    accent: '#34D399',
  },
};

const BALL_PALETTES: Record<string, { fill: string; rim: string; trail: string }> = {
  classic_ball: { fill: '#F8FAFC', rim: '#CBD5E1', trail: '#94A3B8' },
  neon_orb: { fill: '#38BDF8', rim: '#E0F2FE', trail: '#7DD3FC' },
  gold_orb: { fill: '#FACC15', rim: '#FEF9C3', trail: '#FDE047' },
  plasma_orb: { fill: '#F472B6', rim: '#FCE7F3', trail: '#A78BFA' },
};

export class PocketGolfEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GolfEngineCallbacks;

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

  private ballSkin = 'classic_ball';
  private holeIndex = 1;
  private levelData!: GolfLevel;

  // Ball physics state
  private ballX = 210;
  private ballY = 500;
  private lastSafeX = 210;
  private lastSafeY = 500;
  private ballVx = 0;
  private ballVy = 0;
  private ballRolling = false;
  private sinkTimer = 0;
  private portalCooldown = 0;
  private shotBounces = 0;
  private trail: Array<{ x: number; y: number; alpha: number }> = [];

  // Slingshot aim state
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragCurrX = 0;
  private dragCurrY = 0;

  // Run telemetry
  private score = 0;
  private strokes = 0;
  private maxStrokes = 4;
  private lives = MAX_LIVES;
  private holesCleared = 0;
  private aces = 0;
  private bankShots = 0;
  private golfLog: string[] = [];
  private proAimCharges = 0;
  private boostUsed = false;
  private reviveUsed = false;

  // Custom UGC / Verify-to-publish state
  private customHole: GolfLevel | null = null;
  private customTitle = '';
  private customVerifyMode = false;
  private onVerifiedCallback: ((strokes: number) => void) | null = null;

  private elapsed = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: GolfCallout[] = [];
  private shakeTime = 0;
  private shakeIntensity = 0;
  private bgStars = Array.from({ length: 44 }, (_, i) => ({
    rx: ((i * 73 + 19) % 100) / 100,
    ry: ((i * 41 + 11) % 72) / 100,
    size: 1 + (i % 3) * 0.65,
    phase: i * 0.9,
  }));
  private fireflies = Array.from({ length: 18 }, (_, i) => ({
    rx: ((i * 59 + 7) % 100) / 100,
    ry: ((i * 37 + 23) % 100) / 100,
    speed: 0.35 + (i % 4) * 0.15,
    phase: i * 1.4,
  }));

  constructor(canvas: HTMLCanvasElement, callbacks: GolfEngineCallbacks, initialBallSkin = 'classic_ball') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Pocket Golf');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.ballSkin = initialBallSkin;
    this.levelData = generateGolfLevel(hashString(`golf-preview:${this.dailyDate}`), 1);
    this.ballX = this.levelData.tee.x;
    this.ballY = this.levelData.tee.y;
    this.resize();
    this.startLoop();
  }

  public setBallSkin(skin: string): void {
    this.ballSkin = BALL_PALETTES[skin] ? skin : 'classic_ball';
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
      this.seed = hashString(`gamepad-win:${this.dailyDate}:golf`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.customHole = null;
    this.customTitle = '';
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.holeIndex = 1;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.holesCleared = 0;
    this.aces = 0;
    this.bankShots = 0;
    this.golfLog = [];
    this.proAimCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = false;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.loadHole(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public startCustomHole(
    level: GolfLevel,
    options?: {
      title?: string;
      verifyMode?: boolean;
      onVerified?: (strokes: number) => void;
      duel?: DuelChallenge | null;
    }
  ): void {
    this.mode = options?.duel ? 'duel' : 'daily';
    this.duelChallenge = options?.duel ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.seed = level.seed || 777;

    this.customHole = JSON.parse(JSON.stringify(level)) as GolfLevel;
    this.customTitle = options?.title ?? 'Custom Course';
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.holeIndex = 1;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.holesCleared = 0;
    this.aces = 0;
    this.bankShots = 0;
    this.golfLog = [];
    this.proAimCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = true; // Custom single-hole doesn't use Endless revive
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.loadHole(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  private loadHole(holeNum: number): void {
    this.holeIndex = holeNum;
    this.levelData = this.customHole
      ? (JSON.parse(JSON.stringify(this.customHole)) as GolfLevel)
      : generateGolfLevel(this.seed, holeNum);
    this.ballX = this.levelData.tee.x;
    this.ballY = this.levelData.tee.y;
    this.lastSafeX = this.ballX;
    this.lastSafeY = this.ballY;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballRolling = false;
    this.sinkTimer = 0;
    this.portalCooldown = 0;
    this.shotBounces = 0;
    this.strokes = 0;
    this.maxStrokes = this.levelData.par + 2;
    this.isDragging = false;
    this.trail = [];
    this.callouts.push({
      x: LOGICAL_W * 0.5,
      y: this.levelData.bounds.y + 30,
      vy: -14,
      text: this.customTitle
        ? `${this.customTitle.toUpperCase()} · PAR ${this.levelData.par}`
        : `HOLE ${holeNum} · PAR ${this.levelData.par}`,
      color: '#38BDF8',
      life: 1.5,
      maxLife: 1.5,
    });
  }

  public pause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.isDragging = false;
    }
  }

  public resume(): void {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  public returnToMenu(): void {
    this.state = 'TITLE_MENU';
    this.isDragging = false;
    this.levelData = generateGolfLevel(hashString(`golf-preview:${this.dailyDate}`), 1);
    this.ballX = this.levelData.tee.x;
    this.ballY = this.levelData.tee.y;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING' || this.ballRolling || this.sinkTimer > 0) return;
    const pt = this.toLogical(clientX, clientY);
    this.isDragging = true;
    this.dragStartX = pt.x;
    this.dragStartY = pt.y;
    this.dragCurrX = pt.x;
    this.dragCurrY = pt.y;
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.isDragging || this.state !== 'PLAYING') return;
    const pt = this.toLogical(clientX, clientY);
    this.dragCurrX = pt.x;
    this.dragCurrY = pt.y;
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    if (!this.isDragging || this.state !== 'PLAYING') return;
    const pt = this.toLogical(clientX, clientY);
    this.isDragging = false;

    const pullX = this.dragStartX - pt.x;
    const pullY = this.dragStartY - pt.y;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < 12) return; // Gentle cancel

    const maxPull = 145;
    const clampedDist = Math.min(maxPull, pullDist);
    const powerRatio = clampedDist / maxPull;
    const launchSpeed = 180 + powerRatio * 960;
    const nx = pullX / pullDist;
    const ny = pullY / pullDist;

    this.lastSafeX = this.ballX;
    this.lastSafeY = this.ballY;
    this.ballVx = nx * launchSpeed;
    this.ballVy = ny * launchSpeed;
    this.ballRolling = true;
    this.shotBounces = 0;
    this.strokes += 1;
    if (this.proAimCharges > 0) {
      this.proAimCharges -= 1;
    }

    soundEngine.playGolfPutt(powerRatio);
    this.emitHud();
  }

  public applyEndlessProAimBoost(): boolean {
    if (this.mode !== 'endless' || this.state !== 'PLAYING' || this.boostUsed) return false;
    this.boostUsed = true;
    this.proAimCharges = 3;
    this.callouts.push({
      x: this.ballX,
      y: this.ballY - 34,
      vy: -26,
      text: 'PRO AIM (3 SHOTS)!',
      color: '#34D399',
      life: 1.15,
      maxLife: 1.15,
    });
    this.emitHud();
    return true;
  }

  public reviveRun(): void {
    if (this.mode !== 'endless' || this.reviveUsed || this.state !== 'GAME_OVER') return;
    this.reviveUsed = true;
    this.lives = 1;
    this.strokes = Math.max(0, this.maxStrokes - 2);
    this.ballX = this.levelData.tee.x;
    this.ballY = this.levelData.tee.y;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballRolling = false;
    this.sinkTimer = 0;
    this.state = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.callouts.push({
      x: this.ballX,
      y: this.ballY - 32,
      vy: -28,
      text: '+1 LIFE REVIVE!',
      color: '#34D399',
      life: 1.1,
      maxLife: 1.1,
    });
    this.emitHud();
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

  public destroy(): void {
    this.stopLoop();
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private emitHud(): void {
    if (this.duelChallenge && !this.duelBeatNotified && this.score > this.duelChallenge.targetScore) {
      this.duelBeatNotified = true;
    }
    this.callbacks.onHudUpdate({
      score: Math.round(this.score),
      hole: this.holeIndex,
      totalDailyHoles: DAILY_HOLE_COUNT,
      strokes: this.strokes,
      maxStrokes: this.maxStrokes,
      par: this.levelData.par,
      lives: this.lives,
      maxLives: MAX_LIVES,
      proAimCharges: this.proAimCharges,
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private getMovingWallPos(w: GolfLevel['walls'][number]): { x: number; y: number } {
    if (!w.moveRange || !w.moveSpeed) return { x: w.x, y: w.y };
    const offset = Math.sin(this.elapsed * w.moveSpeed + (w.movePhase ?? 0)) * w.moveRange;
    return w.axis === 'y' ? { x: w.x, y: w.y + offset } : { x: w.x + offset, y: w.y };
  }

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.state !== 'PLAYING') return;

    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);

    if (this.sinkTimer > 0) {
      this.sinkTimer -= dt;
      if (this.sinkTimer <= 0) {
        this.advanceAfterHoleSink();
      }
      return;
    }

    if (!this.ballRolling) return;

    const subSteps = 6;
    const subDt = dt / subSteps;
    const { bounds, cup, walls, rails, bumpers, zones, portals } = this.levelData;
    const spinners = this.levelData.spinners ?? [];

    for (let step = 0; step < subSteps; step++) {
      this.ballX += this.ballVx * subDt;
      this.ballY += this.ballVy * subDt;

      // Zone effects (sand friction / ice glide / boost ramp / water reset)
      let friction = 0.988;
      for (const z of zones) {
        if (this.ballX >= z.x && this.ballX <= z.x + z.w && this.ballY >= z.y && this.ballY <= z.y + z.h) {
          if (z.kind === 'water') {
            soundEngine.playCrash();
            for (let k = 0; k < 12; k++) {
              const ang = Math.random() * Math.PI * 2;
              this.particles.push({
                x: this.ballX,
                y: this.ballY,
                vx: Math.cos(ang) * 95,
                vy: Math.sin(ang) * 95,
                life: 0.45,
                maxLife: 0.45,
                size: 3,
                color: '#38BDF8',
              });
            }
            this.ballX = this.lastSafeX;
            this.ballY = this.lastSafeY;
            this.ballVx = 0;
            this.ballVy = 0;
            this.ballRolling = false;
            this.trail = [];
            this.callouts.push({
              x: LOGICAL_W * 0.5,
              y: z.y,
              vy: -22,
              text: 'SPLASH! RESET',
              color: '#38BDF8',
              life: 1.0,
              maxLife: 1.0,
            });
            this.emitHud();
            return;
          } else if (z.kind === 'sand') {
            friction = 0.945;
          } else if (z.kind === 'ice') {
            friction = 0.997;
          } else if (z.kind === 'boost') {
            this.ballVx += (z.dirX ?? 0) * 620 * subDt;
            this.ballVy += (z.dirY ?? -1) * 620 * subDt;
          }
        }
      }
      const stepFriction = Math.pow(friction, 1 / subSteps);
      this.ballVx *= stepFriction;
      this.ballVy *= stepFriction;

      // Course perimeter bounds
      if (this.ballX - BALL_RADIUS < bounds.x) {
        this.ballX = bounds.x + BALL_RADIUS;
        this.ballVx = Math.abs(this.ballVx) * 0.85;
        this.registerBounce(this.ballX, this.ballY);
      } else if (this.ballX + BALL_RADIUS > bounds.x + bounds.w) {
        this.ballX = bounds.x + bounds.w - BALL_RADIUS;
        this.ballVx = -Math.abs(this.ballVx) * 0.85;
        this.registerBounce(this.ballX, this.ballY);
      }
      if (this.ballY - BALL_RADIUS < bounds.y) {
        this.ballY = bounds.y + BALL_RADIUS;
        this.ballVy = Math.abs(this.ballVy) * 0.85;
        this.registerBounce(this.ballX, this.ballY);
      } else if (this.ballY + BALL_RADIUS > bounds.y + bounds.h) {
        this.ballY = bounds.y + bounds.h - BALL_RADIUS;
        this.ballVy = -Math.abs(this.ballVy) * 0.85;
        this.registerBounce(this.ballX, this.ballY);
      }

      // Rectangular walls
      for (const w of walls) {
        const pos = this.getMovingWallPos(w);
        const cx = Math.max(pos.x, Math.min(this.ballX, pos.x + w.w));
        const cy = Math.max(pos.y, Math.min(this.ballY, pos.y + w.h));
        const dx = this.ballX - cx;
        const dy = this.ballY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_RADIUS && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ballX += nx * (BALL_RADIUS - dist);
          this.ballY += ny * (BALL_RADIUS - dist);
          const dot = this.ballVx * nx + this.ballVy * ny;
          if (dot < 0) {
            this.ballVx = (this.ballVx - 2 * dot * nx) * 0.86;
            this.ballVy = (this.ballVy - 2 * dot * ny) * 0.86;
            this.registerBounce(cx, cy);
          }
        }
      }

      // Angled bounce rails
      for (const r of rails) {
        const rx = r.x2 - r.x1;
        const ry = r.y2 - r.y1;
        const lenSq = rx * rx + ry * ry;
        if (lenSq <= 0.001) continue;
        const t = Math.max(0, Math.min(1, ((this.ballX - r.x1) * rx + (this.ballY - r.y1) * ry) / lenSq));
        const cx = r.x1 + t * rx;
        const cy = r.y1 + t * ry;
        const dx = this.ballX - cx;
        const dy = this.ballY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_RADIUS + 3 && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ballX += nx * (BALL_RADIUS + 3 - dist);
          this.ballY += ny * (BALL_RADIUS + 3 - dist);
          const dot = this.ballVx * nx + this.ballVy * ny;
          if (dot < 0) {
            const bounce = r.bounciness ?? 0.92;
            this.ballVx = (this.ballVx - 2 * dot * nx) * bounce;
            this.ballVy = (this.ballVy - 2 * dot * ny) * bounce;
            this.registerBounce(cx, cy);
          }
        }
      }

      // Rotating windmill spinner blades
      for (const sp of spinners) {
        const ang = this.elapsed * sp.speed + (sp.phase ?? 0);
        const half = sp.len;
        const x1 = sp.x - Math.cos(ang) * half;
        const y1 = sp.y - Math.sin(ang) * half;
        const x2 = sp.x + Math.cos(ang) * half;
        const y2 = sp.y + Math.sin(ang) * half;
        const rx = x2 - x1;
        const ry = y2 - y1;
        const lenSq = rx * rx + ry * ry;
        if (lenSq > 0.001) {
          const t = Math.max(0, Math.min(1, ((this.ballX - x1) * rx + (this.ballY - y1) * ry) / lenSq));
          const cx = x1 + t * rx;
          const cy = y1 + t * ry;
          const dx = this.ballX - cx;
          const dy = this.ballY - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < BALL_RADIUS + 4.5 && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            this.ballX += nx * (BALL_RADIUS + 4.5 - dist);
            this.ballY += ny * (BALL_RADIUS + 4.5 - dist);
            const dot = this.ballVx * nx + this.ballVy * ny;
            if (dot < 0) {
              this.ballVx = (this.ballVx - 2 * dot * nx) * 0.9 + nx * 90;
              this.ballVy = (this.ballVy - 2 * dot * ny) * 0.9 + ny * 90;
              this.registerBounce(cx, cy);
            }
          }
        }
      }

      // Pinball bumpers
      for (const b of bumpers) {
        const dx = this.ballX - b.x;
        const dy = this.ballY - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < BALL_RADIUS + b.r && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ballX = b.x + nx * (BALL_RADIUS + b.r + 1);
          this.ballY = b.y + ny * (BALL_RADIUS + b.r + 1);
          const outSpeed = Math.max(Math.hypot(this.ballVx, this.ballVy) * b.boost, 380);
          this.ballVx = nx * outSpeed;
          this.ballVy = ny * outSpeed;
          this.registerBounce(b.x, b.y);
          this.shockwaves.push({
            x: b.x,
            y: b.y,
            radius: b.r,
            maxRadius: b.r + 24,
            life: 0.25,
            maxLife: 0.25,
            color: '#FBBF24',
          });
        }
      }

      // Warp portals
      if (this.portalCooldown <= 0) {
        for (const p of portals) {
          if (Math.hypot(this.ballX - p.ax, this.ballY - p.ay) < p.r) {
            this.ballX = p.bx;
            this.ballY = p.by;
            this.portalCooldown = 0.45;
            this.shockwaves.push({ x: p.bx, y: p.by, radius: 6, maxRadius: 34, life: 0.3, maxLife: 0.3, color: p.color });
            soundEngine.playGolfBounce();
            break;
          }
          if (Math.hypot(this.ballX - p.bx, this.ballY - p.by) < p.r) {
            this.ballX = p.ax;
            this.ballY = p.ay;
            this.portalCooldown = 0.45;
            this.shockwaves.push({ x: p.ax, y: p.ay, radius: 6, maxRadius: 34, life: 0.3, maxLife: 0.3, color: p.color });
            soundEngine.playGolfBounce();
            break;
          }
        }
      }

      // Cup lip pull & capture
      const cupDx = cup.x - this.ballX;
      const cupDy = cup.y - this.ballY;
      const cupDist = Math.hypot(cupDx, cupDy);
      const speed = Math.hypot(this.ballVx, this.ballVy);
      if (cupDist < cup.r + 4) {
        if (speed < 520 || cupDist < cup.r * 0.68) {
          this.sinkBall();
          return;
        }
      }
    }

    // Trail & stop check
    this.trail.unshift({ x: this.ballX, y: this.ballY, alpha: 0.85 });
    if (this.trail.length > 14) this.trail.pop();
    for (const pt of this.trail) pt.alpha *= 0.88;

    const finalSpeed = Math.hypot(this.ballVx, this.ballVy);
    if (finalSpeed < 16) {
      this.ballVx = 0;
      this.ballVy = 0;
      this.ballRolling = false;
      this.trail = [];

      if (this.strokes >= this.maxStrokes) {
        if (this.customVerifyMode) {
          soundEngine.playCrash();
          this.shakeTime = 0.2;
          this.shakeIntensity = 5;
          this.loadHole(1);
          this.callouts.push({
            x: LOGICAL_W * 0.5,
            y: LOGICAL_H * 0.5,
            vy: -20,
            text: 'RESET · SINK TO VERIFY!',
            color: '#FBBF24',
            life: 1.3,
            maxLife: 1.3,
          });
          this.emitHud();
          return;
        }
        this.lives -= 1;
        this.golfLog.push('🟥');
        soundEngine.playCrash();
        this.shakeTime = 0.25;
        this.shakeIntensity = 6;
        if (this.lives <= 0) {
          this.finishRun('overrun');
          return;
        }
        this.callouts.push({
          x: LOGICAL_W * 0.5,
          y: LOGICAL_H * 0.5,
          vy: -24,
          text: 'OUT OF STROKES (-1 ❤️)',
          color: '#FB7185',
          life: 1.2,
          maxLife: 1.2,
        });
        if (this.customHole) {
          this.finishRun('overrun');
          return;
        }
        if (this.mode === 'daily' && this.holeIndex >= DAILY_HOLE_COUNT) {
          this.finishRun('complete');
          return;
        }
        this.loadHole(this.holeIndex + 1);
        this.emitHud();
      }
    }
  }

  private registerBounce(bx: number, by: number): void {
    this.shotBounces += 1;
    soundEngine.playGolfBounce();
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.particles.push({
        x: bx,
        y: by,
        vx: Math.cos(ang) * 75,
        vy: Math.sin(ang) * 75,
        life: 0.25,
        maxLife: 0.25,
        size: 2.5,
        color: '#38BDF8',
      });
    }
  }

  private sinkBall(): void {
    this.ballRolling = false;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballX = this.levelData.cup.x;
    this.ballY = this.levelData.cup.y;
    this.sinkTimer = 0.65;
    this.holesCleared += 1;

    const isAce = this.strokes === 1;
    const isUnderPar = this.strokes < this.levelData.par;
    const isBank = this.shotBounces > 0;
    const basePts = 140 + this.holeIndex * 25;
    const parBonus = Math.max(0, (this.levelData.par - this.strokes) * 90);
    const aceBonus = isAce ? 260 : 0;
    const bankBonus = isBank ? 80 + Math.min(2, this.shotBounces - 1) * 40 : 0;
    const totalPts = basePts + parBonus + aceBonus + bankBonus;
    this.score += totalPts;

    if (isAce) {
      this.aces += 1;
      if (this.mode === 'endless' && this.lives < MAX_LIVES) {
        this.lives += 1;
      }
      this.golfLog.push('⛳');
    } else if (isUnderPar) {
      this.golfLog.push('🟩');
    } else {
      this.golfLog.push('🟨');
    }
    if (isBank) {
      this.bankShots += 1;
    }

    soundEngine.playGolfSink(isAce);
    this.shockwaves.push({
      x: this.levelData.cup.x,
      y: this.levelData.cup.y,
      radius: 8,
      maxRadius: 56,
      life: 0.5,
      maxLife: 0.5,
      color: isAce ? '#FACC15' : '#34D399',
    });
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      this.particles.push({
        x: this.levelData.cup.x,
        y: this.levelData.cup.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55,
        maxLife: 0.55,
        size: 3 + Math.random() * 2.5,
        color: isAce ? '#FDE047' : '#34D399',
        glow: true,
      });
    }

    const label = isAce
      ? `HOLE IN ONE! +${totalPts}`
      : isBank
      ? `BANK SHOT! +${totalPts}`
      : isUnderPar
      ? `BIRDIE! +${totalPts}`
      : `PAR +${totalPts}`;
    this.callouts.push({
      x: this.levelData.cup.x,
      y: Math.max(this.levelData.bounds.y + 30, this.levelData.cup.y - 28),
      vy: -26,
      text: label,
      color: isAce ? '#FDE047' : '#34D399',
      life: 1.0,
      maxLife: 1.0,
    });
    this.emitHud();
  }

  private advanceAfterHoleSink(): void {
    if (this.customVerifyMode && this.onVerifiedCallback) {
      const verifiedStrokes = this.strokes;
      this.state = 'PAUSED';
      this.onVerifiedCallback(verifiedStrokes);
      return;
    }
    if (this.customHole) {
      this.score += this.lives * 100;
      this.finishRun('complete');
      return;
    }
    if (this.mode === 'daily' && this.holeIndex >= DAILY_HOLE_COUNT) {
      this.score += this.lives * 100;
      this.finishRun('complete');
      return;
    }
    this.loadHole(this.holeIndex + 1);
    this.emitHud();
  }

  private finishRun(reason: 'overrun' | 'complete'): void {
    this.state = 'GAME_OVER';
    const finalScore = Math.round(this.score);
    this.callbacks.onGameOver({
      game: 'golf',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: finalScore,
      planetsReached: this.holesCleared,
      perfectSnaps: this.aces,
      grazes: this.bankShots,
      maxStreak: this.holesCleared,
      flightLog: [],
      failureReason: reason,
      golfHoles: this.holesCleared,
      golfAces: this.aces,
      golfBankShots: this.bankShots,
      golfLog: this.golfLog.slice(0, 10),
      summaryNote: this.customHole
        ? reason === 'complete'
          ? `Cleared "${this.customTitle}" in ${this.strokes} stroke${this.strokes === 1 ? '' : 's'}!`
          : `Stopped by "${this.customTitle}" (${this.bankShots} Bank Shots).`
        : reason === 'complete'
        ? `Finished all ${DAILY_HOLE_COUNT} Pocket Golf holes (${this.aces} Aces, ${this.bankShots} Bank Shots).`
        : `Cleared ${this.holesCleared} holes with ${this.aces} Aces and ${this.bankShots} Bank Shots.`,
      canRevive: !this.customHole && this.mode === 'endless' && !this.reviveUsed && reason !== 'complete',
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private renderAimPreview(ctx: CanvasRenderingContext2D): void {
    if (!this.isDragging) return;
    const pullX = this.dragStartX - this.dragCurrX;
    const pullY = this.dragStartY - this.dragCurrY;
    const pullDist = Math.hypot(pullX, pullY);
    if (pullDist < 12) return;

    const maxPull = 145;
    const clampedDist = Math.min(maxPull, pullDist);
    const powerRatio = clampedDist / maxPull;
    const nx = pullX / pullDist;
    const ny = pullY / pullDist;
    const aimColor = powerRatio > 0.78 ? '#FB7185' : powerRatio > 0.45 ? '#FACC15' : '#38BDF8';

    // Power ring around ball
    ctx.save();
    ctx.strokeStyle = aimColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.ballX, this.ballY, BALL_RADIUS + 8, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * powerRatio);
    ctx.stroke();

    // Ray trace bounce trajectory preview (longer with Pro Aim)
    const maxPreviewLen = this.proAimCharges > 0 ? 360 : 155 * (0.4 + 0.6 * powerRatio);
    const maxBounces = this.proAimCharges > 0 ? 2 : 1;
    let x = this.ballX;
    let y = this.ballY;
    let dx = nx;
    let dy = ny;
    let remaining = maxPreviewLen;
    let bounces = 0;
    const { bounds } = this.levelData;

    ctx.strokeStyle = aimColor;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);

    const stepSize = 6;
    while (remaining > 0) {
      x += dx * stepSize;
      y += dy * stepSize;
      remaining -= stepSize;

      let bounced = false;
      if (x - BALL_RADIUS < bounds.x || x + BALL_RADIUS > bounds.x + bounds.w) {
        dx = -dx;
        x = Math.max(bounds.x + BALL_RADIUS, Math.min(bounds.x + bounds.w - BALL_RADIUS, x));
        bounced = true;
      } else if (y - BALL_RADIUS < bounds.y || y + BALL_RADIUS > bounds.y + bounds.h) {
        dy = -dy;
        y = Math.max(bounds.y + BALL_RADIUS, Math.min(bounds.y + bounds.h - BALL_RADIUS, y));
        bounced = true;
      }

      if (bounced) {
        ctx.lineTo(x, y);
        bounces += 1;
        if (bounces > maxBounces) break;
      }
    }
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;
    const palette = BIOME_PALETTES[this.levelData.biome];

    // 1. Rich full-viewport atmospheric sky + horizon glow
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(1, palette.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Distant twilight aurora / stadium glow behind the course
    const aura = ctx.createRadialGradient(w * 0.5, h * 0.38, 20, w * 0.5, h * 0.38, Math.max(w, h) * 0.65);
    aura.addColorStop(0, palette.horizonGlow);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling stars in upper sky
    for (const s of this.bgStars) {
      const alpha = 0.25 + 0.45 * Math.sin(this.elapsed * 1.8 + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.rx * w, s.ry * h, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant silhouette rolling fairway hills along lower half
    ctx.fillStyle = palette.deck;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.25, h * 0.61, w * 0.5, h * 0.66);
    ctx.quadraticCurveTo(w * 0.78, h * 0.71, w, h * 0.63);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Subtle stadium floodlight beams framing the arena
    ctx.save();
    ctx.fillStyle = palette.horizonGlow;
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h * 0.85);
    ctx.lineTo(w * 0.14, h * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.86, h * 0.85);
    ctx.lineTo(w * 0.58, h * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Drifting ambient fireflies
    for (const f of this.fireflies) {
      const fx = ((f.rx + Math.sin(this.elapsed * f.speed + f.phase) * 0.03) * w + w) % w;
      const fy = ((f.ry - (this.elapsed * f.speed * 0.03) % 1 + 1) % 1) * h;
      const fa = 0.2 + 0.35 * Math.sin(this.elapsed * 2.5 + f.phase);
      ctx.fillStyle = palette.accent;
      ctx.globalAlpha = Math.max(0.08, fa);
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const { scale, offsetX, offsetY } = this.getTransform();
    ctx.save();
    if (this.shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * this.shakeIntensity, (Math.random() - 0.5) * this.shakeIntensity);
    }
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const { bounds, cup, walls, rails, bumpers, zones, portals } = this.levelData;

    // Stylized biome props flanking the course deck (stylized pines/pillars outside playable bounds)
    const propCoords = [
      { x: bounds.x - 14, y: bounds.y + 60, s: 1.0 },
      { x: bounds.x + bounds.w + 14, y: bounds.y + 92, s: 0.9 },
      { x: bounds.x - 14, y: bounds.y + 260, s: 0.85 },
      { x: bounds.x + bounds.w + 14, y: bounds.y + 310, s: 1.05 },
      { x: bounds.x - 14, y: bounds.y + 420, s: 0.95 },
      { x: bounds.x + bounds.w + 14, y: bounds.y + 440, s: 0.85 },
    ];
    for (const pr of propCoords) {
      ctx.fillStyle = palette.prop;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 16 * pr.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.horizonGlow;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Elevated course deck shadow & beveled apron
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.beginPath();
    ctx.roundRect(bounds.x - 14, bounds.y - 6, bounds.w + 28, bounds.h + 28, 22);
    ctx.fill();

    ctx.fillStyle = palette.rim;
    ctx.beginPath();
    ctx.roundRect(bounds.x - 12, bounds.y - 12, bounds.w + 24, bounds.h + 24, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Corner deck marker lights
    const corners = [
      [bounds.x - 6, bounds.y - 6],
      [bounds.x + bounds.w + 6, bounds.y - 6],
      [bounds.x - 6, bounds.y + bounds.h + 6],
      [bounds.x + bounds.w + 6, bounds.y + bounds.h + 6],
    ];
    ctx.fillStyle = palette.accent;
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Checkered & mowed putting green turf
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, 12);
    ctx.clip();
    const stripeH = 32;
    for (let y = bounds.y, i = 0; y < bounds.y + bounds.h; y += stripeH, i++) {
      ctx.fillStyle = i % 2 === 0 ? palette.turfA : palette.turfB;
      ctx.fillRect(bounds.x, y, bounds.w, stripeH);
    }
    // Subtle vertical mowing bands for 2D depth
    const colW = bounds.w / 6;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
    for (let c = 0; c < 6; c += 2) {
      ctx.fillRect(bounds.x + c * colW, bounds.y, colW, bounds.h);
    }
    // Faint yardage target rings around cup
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cup.x, cup.y, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cup.x, cup.y, 88, 0, Math.PI * 2);
    ctx.stroke();

    // Zones (sand, ice, water & boost)
    for (const z of zones) {
      if (z.kind === 'sand') {
        ctx.fillStyle = 'rgba(217, 179, 108, 0.26)';
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (z.kind === 'water') {
        ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 12);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.5;
        const waveShift = Math.sin(this.elapsed * 3) * 4;
        for (let wy = z.y + 16; wy < z.y + z.h - 10; wy += 16) {
          ctx.beginPath();
          ctx.moveTo(z.x + 10, wy);
          ctx.quadraticCurveTo(z.x + z.w * 0.5, wy + waveShift, z.x + z.w - 10, wy);
          ctx.stroke();
        }
      } else if (z.kind === 'ice') {
        ctx.fillStyle = 'rgba(165, 243, 252, 0.2)';
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 10);
        ctx.fill();
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#34D399';
        for (let cy = z.y + 18; cy < z.y + z.h - 10; cy += 20) {
          ctx.beginPath();
          ctx.moveTo(z.x + z.w * 0.5, cy - 6);
          ctx.lineTo(z.x + z.w * 0.5 + 9, cy + 4);
          ctx.lineTo(z.x + z.w * 0.5 - 9, cy + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Tee pad
    ctx.fillStyle = 'rgba(248, 250, 252, 0.09)';
    ctx.beginPath();
    ctx.roundRect(this.levelData.tee.x - 24, this.levelData.tee.y - 12, 48, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Portals
    for (const p of portals) {
      for (const [px, py] of [
        [p.ax, p.ay],
        [p.bx, p.by],
      ]) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(this.elapsed * 2.5);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 1.5);
        ctx.stroke();
        ctx.rotate(-this.elapsed * 4.5);
        ctx.strokeStyle = '#E0E7FF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.6, 0, Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, p.r - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Cup & animated flag
    ctx.fillStyle = '#030712';
    ctx.beginPath();
    ctx.arc(cup.x, cup.y, cup.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cup.x, cup.y);
    ctx.lineTo(cup.x, cup.y - 28);
    ctx.stroke();
    const flutter = Math.sin(this.elapsed * 5.2) * 2.5;
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(cup.x, cup.y - 28);
    ctx.quadraticCurveTo(cup.x + 8, cup.y - 25 + flutter, cup.x + 16, cup.y - 22 + flutter * 0.6);
    ctx.lineTo(cup.x, cup.y - 16);
    ctx.closePath();
    ctx.fill();

    // Walls
    for (const wall of walls) {
      const pos = this.getMovingWallPos(wall);
      ctx.fillStyle = palette.wall;
      ctx.beginPath();
      ctx.roundRect(pos.x, pos.y, wall.w, wall.h, 5);
      ctx.fill();
      ctx.strokeStyle = wall.moveRange ? '#FBBF24' : palette.wallStroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Rails
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const r of rails) {
      ctx.beginPath();
      ctx.moveTo(r.x1, r.y1);
      ctx.lineTo(r.x2, r.y2);
      ctx.stroke();
    }

    // Rotating Windmill Spinners
    for (const sp of this.levelData.spinners ?? []) {
      const ang = this.elapsed * sp.speed + (sp.phase ?? 0);
      const x1 = sp.x - Math.cos(ang) * sp.len;
      const y1 = sp.y - Math.sin(ang) * sp.len;
      const x2 = sp.x + Math.cos(ang) * sp.len;
      const y2 = sp.y + Math.sin(ang) * sp.len;
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bumpers with subtle inner glow
    for (const b of bumpers) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5 + Math.sin(this.elapsed * 4) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Aim trajectory preview
    this.renderAimPreview(ctx);

    // Ball trail
    const ballStyle = BALL_PALETTES[this.ballSkin] ?? BALL_PALETTES.classic_ball;
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.fillStyle = ballStyle.trail;
      ctx.globalAlpha = t.alpha * 0.3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, Math.max(2, BALL_RADIUS - i * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Golf ball (shrinks smoothly if sinking)
    const sinkScale = this.sinkTimer > 0 ? Math.max(0.1, this.sinkTimer / 0.65) : 1;
    ctx.save();
    ctx.translate(this.ballX, this.ballY);
    ctx.scale(sinkScale, sinkScale);
    ctx.fillStyle = ballStyle.fill;
    ctx.beginPath();
    ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ballStyle.rim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // end turf clip

    // Crisp course boundary stroke
    ctx.strokeStyle = palette.wallStroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, 12);
    ctx.stroke();

    // Shockwaves, particles, callouts
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = sw.life / sw.maxLife;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / c.maxLife);
      ctx.fillStyle = c.color;
      ctx.font = '800 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
