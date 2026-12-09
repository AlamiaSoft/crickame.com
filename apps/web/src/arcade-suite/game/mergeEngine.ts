import { soundEngine } from './audio';
import { MergeUgcData } from './arcadeUgc';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface MergeHudSnapshot {
  score: number;
  merges: number;
  maxTier: number;
  maxTierEmoji: string;
  chain: number;
  overflowRatio: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface MergeEngineCallbacks {
  onHudUpdate: (hud: MergeHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface SnackTierSpec {
  name: string;
  emoji: string;
  radius: number;
  color: string;
  rimColor: string;
  coreColor: string;
  points: number;
}

export const SNACK_TIERS: SnackTierSpec[] = [
  { name: 'Blueberry', emoji: '🫐', radius: 14, color: '#4F46E5', rimColor: '#818CF8', coreColor: '#E0E7FF', points: 10 },
  { name: 'Cherry', emoji: '🍒', radius: 19, color: '#E11D48', rimColor: '#FB7185', coreColor: '#FFE4E6', points: 25 },
  { name: 'Strawberry', emoji: '🍓', radius: 25, color: '#F43F5E', rimColor: '#FDA4AF', coreColor: '#FFF1F2', points: 50 },
  { name: 'Tangerine', emoji: '🍊', radius: 31, color: '#EA580C', rimColor: '#FB923C', coreColor: '#FFEDD5', points: 90 },
  { name: 'Kiwi', emoji: '🥝', radius: 37, color: '#65A30D', rimColor: '#A3E635', coreColor: '#ECFCCB', points: 140 },
  { name: 'Peach', emoji: '🍑', radius: 44, color: '#DB2777', rimColor: '#F472B6', coreColor: '#FCE7F3', points: 220 },
  { name: 'Donut', emoji: '🍩', radius: 52, color: '#D97706', rimColor: '#FBBF24', coreColor: '#FEF3C7', points: 340 },
  { name: 'Pineapple', emoji: '🍍', radius: 60, color: '#CA8A04', rimColor: '#FACC15', coreColor: '#FEF9C3', points: 520 },
  { name: 'Melon', emoji: '🍈', radius: 69, color: '#059669', rimColor: '#34D399', coreColor: '#D1FAE5', points: 780 },
  { name: 'Crown Melon', emoji: '👑', radius: 79, color: '#EAB308', rimColor: '#FEF08A', coreColor: '#FFFFFF', points: 1200 },
];

interface MergeBall {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  omega: number;
  age: number;
  popAnim: number;
  panicked: boolean;
}

interface MergeCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const BOX_HALF_W = 165;
const BOX_HEIGHT = 416;
const DANGER_Y = -342;
const DROPPER_Y = -388;
const OVERFLOW_LIMIT = 2.0;

export class MergeDropEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: MergeEngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private dpr = 1;
  private viewWidth = 390;
  private viewHeight = 844;

  private state: GameState = 'PLAYING';
  private mode: GameMode = 'daily';
  private seed = 1;
  private rng = mulberry32(1);
  private dailyDate = getTodayUTCDateString();
  private dailyNumber = getDailyNumber(this.dailyDate);
  private duelChallenge: DuelChallenge | null = null;
  private duelBeatNotified = false;

  private balls: MergeBall[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: MergeCallout[] = [];
  private nextBallId = 1;

  private currentTier = 0;
  private nextTier = 1;
  private aimX = 0;
  private dropCooldown = 0;
  private pointerActive = false;
  private activePointerId: number | null = null;
  private keysDown = new Set<string>();

  private score = 0;
  private merges = 0;
  private maxTier = 0;
  private chainCount = 0;
  private maxChain = 1;
  private chainTimer = 0;
  private mergeLog: string[] = [];
  private discoveredTiers = new Set<number>([0]);

  private overflowTimer = 0;
  private overflowTickAccum = 0;
  private topHazardEmoji = '🫐';
  private shakeTime = 0;
  private shakeIntensity = 0;
  private gameOverTimer = -1;
  private elapsed = 0;
  private jarSkin = 'classic';
  private reviveUsed = false;
  private boostUsed = false;

  private customChallenge: MergeUgcData | null = null;
  private customVerifyMode = false;
  private customGoalComplete = false;
  private onVerifiedCallback: ((score: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: MergeEngineCallbacks, initialJarSkin = 'classic') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.jarSkin = initialJarSkin;
    this.resize();
  }

  setJarSkin(skin: string) {
    this.jarSkin = skin;
  }

  getState(): GameState {
    return this.state;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(300, rect.width || window.innerWidth);
    this.viewHeight = Math.max(460, rect.height || window.innerHeight);

    this.canvas.width = Math.floor(this.viewWidth * this.dpr);
    this.canvas.height = Math.floor(this.viewHeight * this.dpr);
  }

  startNewRun(mode: GameMode, duelChallenge?: DuelChallenge | null) {
    this.mode = mode;
    this.duelChallenge = duelChallenge ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (this.duelChallenge) {
      this.seed = this.duelChallenge.seed;
    } else if (mode === 'daily') {
      this.seed = hashString(`snack-drop-daily-${this.dailyDate}`);
    } else {
      this.seed = Math.floor(100000 + Math.random() * 899999999);
    }

    this.rng = mulberry32(this.seed);

    this.balls = [];
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.nextBallId = 1;

    this.score = 0;
    this.merges = 0;
    this.maxTier = 0;
    this.chainCount = 0;
    this.maxChain = 1;
    this.chainTimer = 0;
    this.mergeLog = [];
    this.discoveredTiers = new Set<number>();

    this.currentTier = this.rollSpawnTier();
    this.nextTier = this.rollSpawnTier();
    this.discoveredTiers.add(this.currentTier);
    this.mergeLog.push(SNACK_TIERS[this.currentTier].emoji);

    this.aimX = 0;
    this.dropCooldown = 0;
    this.pointerActive = false;
    this.activePointerId = null;
    this.keysDown.clear();

    this.overflowTimer = 0;
    this.overflowTickAccum = 0;
    this.topHazardEmoji = SNACK_TIERS[this.currentTier].emoji;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.gameOverTimer = -1;
    this.elapsed = 0;
    this.reviveUsed = false;
    this.boostUsed = false;
    this.customChallenge = null;
    this.customVerifyMode = false;
    this.customGoalComplete = false;
    this.onVerifiedCallback = null;

    this.state = 'PLAYING';
    this.emitHud();
  }

  startCustomChallenge(
    cfg: MergeUgcData,
    options?: { title?: string; verifyMode?: boolean; onVerified?: (score: number) => void }
  ) {
    this.startNewRun('endless');
    this.customChallenge = { ...cfg };
    this.customVerifyMode = !!options?.verifyMode;
    this.customGoalComplete = false;
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.currentTier = this.rollSpawnTier();
    this.nextTier = this.rollSpawnTier();
    this.discoveredTiers = new Set<number>([this.currentTier]);
    this.mergeLog = [SNACK_TIERS[this.currentTier].emoji];

    if (cfg.clutterCount > 0) {
      for (let i = 0; i < cfg.clutterCount; i++) {
        const tier = Math.floor(this.rng() * Math.min(3, cfg.maxStarterTier + 1));
        const spec = SNACK_TIERS[tier];
        const frac = cfg.clutterCount === 1 ? 0.5 : i / (cfg.clutterCount - 1);
        const rawX = -BOX_HALF_W * 0.65 + frac * BOX_HALF_W * 1.3;
        this.balls.push({
          id: this.nextBallId++,
          tier,
          x: this.clampAimX(rawX, spec.radius),
          y: -spec.radius - (i % 2) * 34,
          vx: (this.rng() - 0.5) * 18,
          vy: 0,
          radius: spec.radius,
          angle: 0,
          omega: 0,
          age: 1.5,
          popAnim: 0.4,
          panicked: false,
        });
      }
    }

    this.callouts.push({
      x: 0,
      y: DANGER_Y + 46,
      vy: -24,
      text: `GOAL: ${cfg.targetScore} PTS`,
      color: '#38BDF8',
      life: 1.5,
      maxLife: 1.5,
    });
    this.emitHud();
  }

  private rollSpawnTier(): number {
    const cap = this.customChallenge ? Math.max(1, Math.min(5, this.customChallenge.maxStarterTier)) : 4;
    const r = this.rng();
    // Weighted spawn across Tiers 0..cap
    let tier = 0;
    if (r < 0.32) tier = 0;
    else if (r < 0.6) tier = 1;
    else if (r < 0.82) tier = 2;
    else if (r < 0.94) tier = 3;
    else tier = 4;
    return Math.min(cap, tier);
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.pointerActive = false;
      this.activePointerId = null;
      this.keysDown.clear();
    }
  }

  resume() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      if (this.state === 'PLAYING') {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getLayoutMetrics() {
    const scale = Math.min(
      (this.viewWidth - 28) / 370,
      (this.viewHeight - 135) / 515,
      1.32
    );
    const floorScreenY = this.viewHeight * 0.56 + 215 * scale;
    return {
      scale: Math.max(0.65, scale),
      centerX: this.viewWidth * 0.5,
      floorScreenY,
    };
  }

  private clientToWorldX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const { scale, centerX } = this.getLayoutMetrics();
    return (localX - centerX) / scale;
  }

  private clampAimX(rawX: number, radius: number): number {
    const maxOffset = BOX_HALF_W - radius - 4;
    return Math.max(-maxOffset, Math.min(maxOffset, rawX));
  }

  handlePointerDown(pointerId: number, clientX: number) {
    if (this.state !== 'PLAYING' || this.gameOverTimer >= 0) return;
    this.pointerActive = true;
    this.activePointerId = pointerId;
    const r = SNACK_TIERS[this.currentTier].radius;
    this.aimX = this.clampAimX(this.clientToWorldX(clientX), r);
  }

  handlePointerMove(pointerId: number, clientX: number) {
    if (this.state !== 'PLAYING' || this.gameOverTimer >= 0) return;
    if (this.pointerActive && this.activePointerId !== null && pointerId !== this.activePointerId) return;
    const r = SNACK_TIERS[this.currentTier].radius;
    this.aimX = this.clampAimX(this.clientToWorldX(clientX), r);
  }

  handlePointerUp(pointerId: number, clientX: number) {
    if (this.state !== 'PLAYING' || this.gameOverTimer >= 0) return;
    if (this.activePointerId !== null && pointerId !== this.activePointerId) return;
    const r = SNACK_TIERS[this.currentTier].radius;
    this.aimX = this.clampAimX(this.clientToWorldX(clientX), r);
    this.pointerActive = false;
    this.activePointerId = null;
    this.triggerDrop();
  }

  handleKeyDown(code: string) {
    this.keysDown.add(code);
  }

  handleKeyUp(code: string) {
    this.keysDown.delete(code);
  }

  triggerDrop() {
    if (this.state !== 'PLAYING' || this.gameOverTimer >= 0 || this.dropCooldown > 0) return;

    const spec = SNACK_TIERS[this.currentTier];
    const spawnX = this.clampAimX(this.aimX, spec.radius);
    this.balls.push({
      id: this.nextBallId++,
      tier: this.currentTier,
      x: spawnX,
      y: DROPPER_Y,
      vx: (this.rng() - 0.5) * 8,
      vy: 60,
      radius: spec.radius,
      angle: 0,
      omega: (this.rng() - 0.5) * 1.4,
      age: 0,
      popAnim: 0.25,
      panicked: false,
    });

    this.score += 5;
    soundEngine.playMergeDrop();
    this.dropCooldown = 0.36;

    this.currentTier = this.nextTier;
    this.nextTier = this.rollSpawnTier();
    this.aimX = this.clampAimX(this.aimX, SNACK_TIERS[this.currentTier].radius);
    this.emitHud();
  }

  private update(dt: number) {
    this.elapsed += dt;

    if (this.dropCooldown > 0) {
      this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) {
        this.chainCount = 0;
      }
    }

    // Keyboard aim sliding
    if (this.gameOverTimer < 0) {
      let moveDir = 0;
      if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) moveDir -= 1;
      if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) moveDir += 1;
      if (moveDir !== 0) {
        const r = SNACK_TIERS[this.currentTier].radius;
        this.aimX = this.clampAimX(this.aimX + moveDir * 290 * dt, r);
      }
    }

    if (this.gameOverTimer >= 0) {
      this.gameOverTimer -= dt;
      this.updateEffects(dt);
      if (this.gameOverTimer <= 0) {
        this.finishRun();
      }
      return;
    }

    // Sub-stepped rigid circle physics
    const subSteps = 4;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.stepPhysics(subDt);
    }

    for (const b of this.balls) {
      b.age += dt;
      if (b.popAnim > 0) {
        b.popAnim = Math.max(0, b.popAnim - dt * 5.2);
      }
    }

    // Overflow danger check (only settled balls with age > 1.1s count)
    let hazardBall: MergeBall | null = null;
    for (const b of this.balls) {
      const topY = b.y - b.radius;
      b.panicked = topY < DANGER_Y + 34 && b.age > 0.7;
      if (b.age > 1.1 && topY < DANGER_Y) {
        if (!hazardBall || topY < hazardBall.y - hazardBall.radius) {
          hazardBall = b;
        }
      }
    }

    if (hazardBall) {
      this.topHazardEmoji = SNACK_TIERS[hazardBall.tier].emoji;
      this.overflowTimer += dt;
      this.overflowTickAccum += dt;
      if (this.overflowTickAccum >= 0.42) {
        this.overflowTickAccum = 0;
        soundEngine.playTick();
      }
      if (this.overflowTimer >= OVERFLOW_LIMIT) {
        this.triggerOverflowGameOver();
        return;
      }
    } else {
      this.overflowTimer = Math.max(0, this.overflowTimer - dt * 1.6);
      this.overflowTickAccum = 0;
    }

    this.updateEffects(dt);
    this.emitHud();

    if (this.customChallenge && !this.customGoalComplete && this.score >= this.customChallenge.targetScore) {
      this.customGoalComplete = true;
      soundEngine.playSignalSolved();
      if (this.customVerifyMode && this.onVerifiedCallback) {
        this.state = 'PAUSED';
        this.onVerifiedCallback(this.score);
        return;
      }
      this.finishRun();
    }
  }

  private stepPhysics(subDt: number) {
    const gravity = 980 * (this.customChallenge?.gravityScale ?? 1);
    const bounceMult = this.customChallenge?.bounceScale ?? 1;
    const fusedIds = new Set<number>();
    const pendingFusions: Array<[MergeBall, MergeBall]> = [];

    for (const b of this.balls) {
      b.vy += gravity * subDt;
      b.vx *= 1 - 0.12 * subDt;
      b.vy *= 1 - 0.04 * subDt;
      b.omega *= 1 - 1.5 * subDt;

      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.angle += b.omega * subDt;

      // Floor collision (y = 0)
      if (b.y + b.radius > 0) {
        b.y = -b.radius;
        if (b.vy > 0) b.vy = -b.vy * Math.min(0.88, 0.2 * bounceMult);
        b.vx *= 0.94;
        b.omega = b.vx / Math.max(10, b.radius);
      }

      // Left / Right walls
      if (b.x - b.radius < -BOX_HALF_W) {
        b.x = -BOX_HALF_W + b.radius;
        if (b.vx < 0) b.vx = -b.vx * Math.min(0.88, 0.24 * bounceMult);
      } else if (b.x + b.radius > BOX_HALF_W) {
        b.x = BOX_HALF_W - b.radius;
        if (b.vx > 0) b.vx = -b.vx * Math.min(0.88, 0.24 * bounceMult);
      }
    }

    // Pairwise circle collision solver + merge detection
    const solverIterations = 5;
    for (let iter = 0; iter < solverIterations; iter++) {
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        if (fusedIds.has(a.id)) continue;

        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (fusedIds.has(b.id)) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius;
          const distSq = dx * dx + dy * dy;

          if (distSq >= minDist * minDist) continue;

          // Identical tiers fuse immediately!
          if (a.tier === b.tier) {
            fusedIds.add(a.id);
            fusedIds.add(b.id);
            pendingFusions.push([a, b]);
            break;
          }

          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          // Mass proportional to area (radius^2)
          const invMassA = 1 / (a.radius * a.radius);
          const invMassB = 1 / (b.radius * b.radius);
          const invMassSum = invMassA + invMassB;

          const corr = overlap * 0.82;
          a.x -= nx * corr * (invMassA / invMassSum);
          a.y -= ny * corr * (invMassA / invMassSum);
          b.x += nx * corr * (invMassB / invMassSum);
          b.y += ny * corr * (invMassB / invMassSum);

          if (iter === 0) {
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal < 0) {
              const restitution = Math.min(0.86, 0.16 * bounceMult);
              const jImp = (-(1 + restitution) * velAlongNormal) / invMassSum;
              const impX = jImp * nx;
              const impY = jImp * ny;
              a.vx -= impX * invMassA;
              a.vy -= impY * invMassA;
              b.vx += impX * invMassB;
              b.vy += impY * invMassB;

              // Tangential friction & spin
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const ft = (-vt * 0.14) / invMassSum;
              a.vx -= ft * tx * invMassA;
              a.vy -= ft * ty * invMassA;
              b.vx += ft * tx * invMassB;
              b.vy += ft * ty * invMassB;
              a.omega += (vt / a.radius) * 0.08;
              b.omega -= (vt / b.radius) * 0.08;
            }
          }
        }
      }
    }

    if (pendingFusions.length > 0) {
      this.balls = this.balls.filter((ball) => !fusedIds.has(ball.id));
      for (const [a, b] of pendingFusions) {
        this.resolveFusion(a, b);
      }
    }
  }

  private resolveFusion(a: MergeBall, b: MergeBall) {
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;

    this.merges += 1;
    this.chainCount += 1;
    this.maxChain = Math.max(this.maxChain, this.chainCount);
    this.chainTimer = 1.35;

    const chainBonusMult = 1 + (this.chainCount - 1) * 0.35;

    // Max-tier double fusion -> Mega Crown Nova pop!
    if (a.tier >= SNACK_TIERS.length - 1) {
      const earned = Math.round(2200 * chainBonusMult);
      this.score += earned;
      this.shakeTime = 0.32;
      this.shakeIntensity = 8;
      soundEngine.playStackCrush();
      this.shockwaves.push({
        x: mx,
        y: my,
        radius: 30,
        maxRadius: 195,
        life: 0.45,
        maxLife: 0.45,
        color: '#FDE047',
      });
      this.spawnBurst(mx, my, 32, '#FDE047', 240);
      this.callouts.push({
        x: mx,
        y: my - 18,
        vy: -44,
        text: `CROWN NOVA +${earned}`,
        color: '#FDE047',
        life: 1.1,
        maxLife: 1.1,
      });
      this.pushRadialKick(mx, my, 150, 145);
      return;
    }

    const nextTier = a.tier + 1;
    const spec = SNACK_TIERS[nextTier];
    const clampedX = this.clampAimX(mx, spec.radius);
    const clampedY = Math.min(-spec.radius, my);

    this.balls.push({
      id: this.nextBallId++,
      tier: nextTier,
      x: clampedX,
      y: clampedY,
      vx: (a.vx + b.vx) * 0.35,
      vy: Math.min(a.vy, b.vy) * 0.3 - 45,
      radius: spec.radius,
      angle: 0,
      omega: (a.omega + b.omega) * 0.4,
      age: 0.55,
      popAnim: 1,
      panicked: false,
    });

    if (nextTier > this.maxTier) {
      this.maxTier = nextTier;
    }
    if (!this.discoveredTiers.has(nextTier)) {
      this.discoveredTiers.add(nextTier);
      this.mergeLog.push(spec.emoji);
    }

    const earned = Math.round(spec.points * chainBonusMult);
    this.score += earned;

    if (this.duelChallenge && !this.duelBeatNotified && this.score > this.duelChallenge.targetScore) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.callouts.push({
        x: 0,
        y: DANGER_Y + 38,
        vy: -28,
        text: `BEAT ${this.duelChallenge.challenger.toUpperCase()}!`,
        color: '#34D399',
        life: 1.2,
        maxLife: 1.2,
      });
    }

    soundEngine.playMergeFuse(nextTier, this.chainCount);
    if (nextTier >= 5 || this.chainCount >= 2) {
      this.shakeTime = 0.12;
      this.shakeIntensity = Math.min(6, 2 + this.chainCount);
    }

    this.shockwaves.push({
      x: clampedX,
      y: clampedY,
      radius: spec.radius * 0.4,
      maxRadius: spec.radius * 1.9,
      life: 0.28,
      maxLife: 0.28,
      color: spec.rimColor,
    });
    this.spawnBurst(clampedX, clampedY, 10 + nextTier * 2, spec.rimColor, 130 + nextTier * 14);
    this.pushRadialKick(clampedX, clampedY, spec.radius * 2.1, 75);

    this.callouts.push({
      x: clampedX,
      y: clampedY - spec.radius * 0.5,
      vy: -38,
      text: this.chainCount >= 2 ? `${spec.emoji} x${this.chainCount} +${earned}` : `${spec.emoji} +${earned}`,
      color: this.chainCount >= 2 ? '#FDE047' : spec.coreColor,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private pushRadialKick(cx: number, cy: number, range: number, strength: number) {
    for (const ball of this.balls) {
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < range) {
        const factor = (1 - d / range) * strength;
        ball.vx += (dx / d) * factor;
        ball.vy += (dy / d) * factor - 18;
      }
    }
  }

  private triggerOverflowGameOver() {
    if (this.gameOverTimer >= 0) return;
    soundEngine.playCrash();
    this.shakeTime = 0.38;
    this.shakeIntensity = 9;
    this.spawnBurst(0, DANGER_Y, 26, '#FB7185', 220);
    this.callouts.push({
      x: 0,
      y: DANGER_Y - 12,
      vy: -32,
      text: 'OVERFLOW!',
      color: '#FB7185',
      life: 1.0,
      maxLife: 1.0,
    });
    this.gameOverTimer = 0.6;
  }

  reviveRun(): boolean {
    if (this.mode !== 'endless' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOverTimer = -1;
    this.overflowTimer = 0;
    this.overflowTickAccum = 0;
    this.state = 'PLAYING';

    // Remove upper ~30% highest snacks (sorted highest y-first / most negative y) and any protruding above rim
    const sortedByHeight = [...this.balls].sort((a, b) => a.y - b.y);
    const removeCount = Math.max(2, Math.ceil(sortedByHeight.length * 0.3));
    const toRemoveIds = new Set<number>();
    for (let i = 0; i < sortedByHeight.length; i++) {
      if (i < removeCount || sortedByHeight[i].y - sortedByHeight[i].radius < DANGER_Y + 45) {
        toRemoveIds.add(sortedByHeight[i].id);
      }
    }
    for (const ball of this.balls) {
      if (toRemoveIds.has(ball.id)) {
        this.spawnBurst(ball.x, ball.y, 10, SNACK_TIERS[ball.tier]?.rimColor ?? '#38BDF8', 150);
      }
    }
    this.balls = this.balls.filter((ball) => !toRemoveIds.has(ball.id));
    for (const ball of this.balls) {
      ball.panicked = false;
      ball.vy = Math.max(0, ball.vy);
    }

    this.shockwaves.push({
      x: 0,
      y: DANGER_Y + 20,
      radius: 20,
      maxRadius: 195,
      life: 0.45,
      maxLife: 0.45,
      color: '#38BDF8',
    });
    this.callouts.push({
      x: 0,
      y: DANGER_Y + 12,
      vy: -32,
      text: 'JAR CLEARED!',
      color: '#38BDF8',
      life: 1.15,
      maxLife: 1.15,
    });
    soundEngine.playMergeFuse(4, 2);
    this.emitHud();
    return true;
  }

  applyEndlessSwapBoost(): boolean {
    if (this.mode !== 'endless' || this.boostUsed || this.state !== 'PLAYING' || this.gameOverTimer >= 0) {
      return false;
    }
    this.boostUsed = true;
    const oldCur = this.currentTier;
    this.currentTier = this.nextTier;
    this.nextTier = Math.min(4, oldCur + 1);
    this.aimX = this.clampAimX(this.aimX, SNACK_TIERS[this.currentTier].radius);
    for (const b of this.balls) {
      b.vy += 45;
      b.vx *= 0.85;
    }
    this.callouts.push({
      x: this.aimX,
      y: DROPPER_Y + 42,
      vy: -28,
      text: 'SNACK SWAP + SETTLE!',
      color: '#22D3EE',
      life: 1.0,
      maxLife: 1.0,
    });
    soundEngine.playSignalReceiverLit();
    this.emitHud();
    return true;
  }

  private finishRun() {
    if (this.state === 'GAME_OVER') return;
    this.state = 'GAME_OVER';
    const maxSpec = SNACK_TIERS[this.maxTier] ?? SNACK_TIERS[0];
    this.callbacks.onGameOver({
      game: 'merge',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: 0,
      perfectSnaps: 0,
      grazes: 0,
      maxStreak: Math.max(1, this.maxChain),
      flightLog: [],
      failureReason: this.customGoalComplete ? 'complete' : 'overrun',
      mergeTierMax: this.maxTier,
      mergeCount: this.merges,
      mergeChains: this.maxChain,
      mergeLog: this.mergeLog,
      summaryNote: this.customGoalComplete
        ? `Hit ${this.score} pts goal · Top snack: ${maxSpec.emoji} ${maxSpec.name}`
        : `Top snack: ${maxSpec.emoji} ${maxSpec.name} · Spilled ${this.topHazardEmoji} at the rim`,
      canRevive: this.mode === 'endless' && !this.reviveUsed && !this.customChallenge,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private spawnBurst(x: number, y: number, count: number, color: string, maxSpeed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * maxSpeed;
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 25,
        life,
        maxLife: life,
        size: 2 + Math.random() * 2.8,
        color,
      });
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life) / sw.maxLife;
      sw.radius = sw.maxRadius * (0.25 + t * 0.75);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private emitHud() {
    const spec = SNACK_TIERS[this.maxTier] ?? SNACK_TIERS[0];
    this.callbacks.onHudUpdate({
      score: this.score,
      merges: this.merges,
      maxTier: this.maxTier,
      maxTierEmoji: spec.emoji,
      chain: this.chainCount,
      overflowRatio: Math.min(1, this.overflowTimer / OVERFLOW_LIMIT),
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private render() {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Rich radial backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.38, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    bg.addColorStop(0, '#101B36');
    bg.addColorStop(0.6, '#080D1D');
    bg.addColorStop(1, '#050812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const { scale, centerX, floorScreenY } = this.getLayoutMetrics();
    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    ctx.save();
    ctx.translate(centerX + shakeX, floorScreenY + shakeY);
    ctx.scale(scale, scale);

    // Next drop & evolution header bar above container
    const barY = -BOX_HEIGHT - 36;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-BOX_HALF_W, barY - 22, BOX_HALF_W * 2, 42, 12);
    ctx.fill();
    ctx.stroke();

    // Evolution strip on left side of top bar
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const evoChain = SNACK_TIERS.map((s) => s.emoji).join('›');
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(evoChain, -BOX_HALF_W + 10, barY - 1);

    // Next orb preview badge on right side
    const nextSpec = SNACK_TIERS[this.nextTier];
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('NEXT', BOX_HALF_W - 36, barY - 1);
    this.drawSnackOrb(BOX_HALF_W - 20, barY - 1, Math.min(13, nextSpec.radius * 0.58), this.nextTier, 0, false, 0);

    // Glass container interior tinted by equipped jar skin
    const jarTopColor =
      this.jarSkin === 'frosted'
        ? 'rgba(14, 116, 144, 0.36)'
        : this.jarSkin === 'neon_jar'
        ? 'rgba(91, 33, 182, 0.34)'
        : this.jarSkin === 'bento'
        ? 'rgba(120, 53, 15, 0.36)'
        : 'rgba(15, 23, 42, 0.45)';
    const jarBotColor =
      this.jarSkin === 'frosted'
        ? 'rgba(8, 47, 73, 0.9)'
        : this.jarSkin === 'neon_jar'
        ? 'rgba(30, 27, 75, 0.92)'
        : this.jarSkin === 'bento'
        ? 'rgba(28, 25, 23, 0.94)'
        : 'rgba(11, 18, 36, 0.92)';
    const jarGrad = ctx.createLinearGradient(0, -BOX_HEIGHT, 0, 0);
    jarGrad.addColorStop(0, jarTopColor);
    jarGrad.addColorStop(1, jarBotColor);
    ctx.fillStyle = jarGrad;
    ctx.beginPath();
    ctx.roundRect(-BOX_HALF_W, -BOX_HEIGHT, BOX_HALF_W * 2, BOX_HEIGHT, [4, 4, 18, 18]);
    ctx.fill();

    // Subtle interior measurement grid lines
    ctx.strokeStyle =
      this.jarSkin === 'frosted'
        ? 'rgba(103, 232, 249, 0.1)'
        : this.jarSkin === 'neon_jar'
        ? 'rgba(167, 139, 250, 0.1)'
        : this.jarSkin === 'bento'
        ? 'rgba(251, 191, 36, 0.08)'
        : 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1;
    for (let gy = -80; gy > -BOX_HEIGHT; gy -= 80) {
      ctx.beginPath();
      ctx.moveTo(-BOX_HALF_W + 8, gy);
      ctx.lineTo(BOX_HALF_W - 8, gy);
      ctx.stroke();
    }

    // Overflow danger threshold line
    const dangerRatio = Math.min(1, this.overflowTimer / OVERFLOW_LIMIT);
    const pulse = dangerRatio > 0 ? 0.55 + 0.45 * Math.sin(this.elapsed * 14) : 0.25;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle =
      dangerRatio > 0
        ? `rgba(251, 113, 133, ${(0.55 + pulse * 0.45).toFixed(2)})`
        : 'rgba(248, 113, 113, 0.28)';
    ctx.lineWidth = dangerRatio > 0 ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(-BOX_HALF_W + 4, DANGER_Y);
    ctx.lineTo(BOX_HALF_W - 4, DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (dangerRatio > 0) {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.92)';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`OVERFLOW ${Math.ceil((1 - dangerRatio) * 100)}%`, -BOX_HALF_W + 10, DANGER_Y - 8);
    }
    ctx.restore();

    // Aim guide ray + active held snack orb
    if (this.gameOverTimer < 0 && this.dropCooldown <= 0.14) {
      const curSpec = SNACK_TIERS[this.currentTier];
      const clampedX = this.clampAimX(this.aimX, curSpec.radius);

      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(clampedX, DROPPER_Y + curSpec.radius + 4);
      ctx.lineTo(clampedX, -8);
      ctx.stroke();
      ctx.restore();

      this.drawSnackOrb(clampedX, DROPPER_Y, curSpec.radius, this.currentTier, 0, false, 0);
    }

    // Active physics balls
    for (const b of this.balls) {
      const popScale = 1 + Math.sin(b.popAnim * Math.PI) * 0.18;
      this.drawSnackOrb(b.x, b.y, b.radius * popScale, b.tier, b.angle, b.panicked, b.popAnim);
    }

    // Container glass rim (left, bottom, right U-vessel)
    const skinRim =
      this.jarSkin === 'frosted'
        ? 'rgba(103, 232, 249, 0.65)'
        : this.jarSkin === 'neon_jar'
        ? 'rgba(167, 139, 250, 0.7)'
        : this.jarSkin === 'bento'
        ? 'rgba(245, 158, 11, 0.7)'
        : 'rgba(148, 163, 184, 0.35)';
    ctx.strokeStyle =
      dangerRatio > 0
        ? `rgba(251, 113, 133, ${(0.5 + dangerRatio * 0.5).toFixed(2)})`
        : skinRim;
    ctx.lineWidth = this.jarSkin === 'classic' ? 3 : 3.5;
    ctx.beginPath();
    ctx.moveTo(-BOX_HALF_W, -BOX_HEIGHT);
    ctx.lineTo(-BOX_HALF_W, -16);
    ctx.quadraticCurveTo(-BOX_HALF_W, 0, -BOX_HALF_W + 16, 0);
    ctx.lineTo(BOX_HALF_W - 16, 0);
    ctx.quadraticCurveTo(BOX_HALF_W, 0, BOX_HALF_W, -16);
    ctx.lineTo(BOX_HALF_W, -BOX_HEIGHT);
    ctx.stroke();

    // Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating callouts
    for (const c of this.callouts) {
      const alpha = Math.max(0, c.life / c.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawSnackOrb(
    x: number,
    y: number,
    r: number,
    tier: number,
    angle: number,
    panicked: boolean,
    popAnim: number
  ) {
    const ctx = this.ctx;
    const spec = SNACK_TIERS[tier] ?? SNACK_TIERS[0];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Rich shaded spherical body
    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.34, r * 0.1, 0, 0, r);
    grad.addColorStop(0, spec.coreColor);
    grad.addColorStop(0.28, spec.rimColor);
    grad.addColorStop(1, spec.color);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp border
    ctx.strokeStyle = panicked ? 'rgba(251, 113, 133, 0.9)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = panicked ? 2.2 : 1.3;
    ctx.stroke();

    // Donut hole accent for tier 6
    if (tier === 6) {
      ctx.fillStyle = '#0B1224';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top leaf / crown ornament for distinctive silhouettes
    if (tier === 1 || tier === 3 || tier === 7) {
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.92, r * 0.28, r * 0.14, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (tier === 9) {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.82);
      ctx.lineTo(-r * 0.18, -r * 1.12);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(r * 0.18, -r * 1.12);
      ctx.lineTo(r * 0.28, -r * 0.82);
      ctx.closePath();
      ctx.fill();
    }

    // Cute expressive kawaii eyes (except tiny blueberry/donut center)
    if (r >= 16 && tier !== 6) {
      const eyeOffset = r * 0.28;
      const eyeY = r * 0.04;
      const eyeR = Math.max(1.8, r * 0.09);

      ctx.fillStyle = '#0F172A';
      if (panicked) {
        ctx.beginPath();
        ctx.arc(-eyeOffset, eyeY, eyeR * 1.35, 0, Math.PI * 2);
        ctx.arc(eyeOffset, eyeY, eyeR * 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-eyeOffset - 0.6, eyeY - 0.6, eyeR * 0.5, 0, Math.PI * 2);
        ctx.arc(eyeOffset - 0.6, eyeY - 0.6, eyeR * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (popAnim > 0.2) {
        // Happy arched eyes right after merge
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(1.5, r * 0.07);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-eyeOffset, eyeY + 1, eyeR * 1.2, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeOffset, eyeY + 1, eyeR * 1.2, Math.PI, 0);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-eyeOffset, eyeY, eyeR, 0, Math.PI * 2);
        ctx.arc(eyeOffset, eyeY, eyeR, 0, Math.PI * 2);
        ctx.fill();
        // Tiny smile
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(1.3, r * 0.055);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, eyeY + eyeR * 1.1, eyeR * 1.1, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
