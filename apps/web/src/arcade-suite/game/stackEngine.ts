import { soundEngine } from './audio';
import { StackUgcData } from './arcadeUgc';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface StackHudSnapshot {
  score: number;
  floors: number;
  streak: number;
  perfects: number;
  crushes: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface StackEngineCallbacks {
  onHudUpdate: (hud: StackHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface StackBlock {
  floor: number;
  x: number;
  y: number;
  w: number;
  hue: number;
  isCrushFloor: boolean;
  wasPerfect: boolean;
  wasCrush: boolean;
  settleAnim: number;
}

interface FallingDebris {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  hue: number;
  isGold: boolean;
  alpha: number;
}

interface StackCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AmbientMote {
  x: number;
  y: number;
  speed: number;
  size: number;
  alpha: number;
}

interface SkylineTower {
  x: number;
  w: number;
  h: number;
  windows: Array<{ rx: number; ry: number; lit: boolean }>;
}

interface BgStar {
  x: number;
  y: number;
  size: number;
  phase: number;
}

const BASE_BLOCK_WIDTH = 200;
const BLOCK_HEIGHT = 28;
const SWING_HALF_SPAN = 166;

export class StackCrushEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: StackEngineCallbacks;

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
  private rng = mulberry32(1);
  private baseHue = 195;

  private blocks: StackBlock[] = [];
  private debris: FallingDebris[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: StackCallout[] = [];

  // Rich environmental layers
  private skyline: SkylineTower[] = [];
  private bgStars: BgStar[] = [];
  private motes: AmbientMote[] = [];

  private activeFloor = 1;
  private activeX = 0;
  private activeW = BASE_BLOCK_WIDTH;
  private activeDir: 1 | -1 = 1;
  private activeSpeed = 165;
  private activeHue = 210;
  private activeIsCrushFloor = false;

  private score = 0;
  private floors = 0;
  private streak = 0;
  private maxStreak = 0;
  private perfects = 0;
  private crushes = 0;
  private minWidthReached = BASE_BLOCK_WIDTH;
  private missedGoldCrush = false;
  private stackLog: string[] = [];

  private elapsed = 0;
  private camY = 0;
  private targetCamY = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private gameOverTimer = -1;
  private towerSkin = 'prism';
  private reviveUsed = false;
  private boostUsed = false;
  private slowFloorsLeft = 0;

  private customChallenge: StackUgcData | null = null;
  private customVerifyMode = false;
  private customGoalComplete = false;
  private onVerifiedCallback: ((floors: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: StackEngineCallbacks, initialSkin = 'prism') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.towerSkin = initialSkin;
    this.initBackdrop();
    this.resize();
  }

  setTowerSkin(skin: string) {
    this.towerSkin = skin;
  }

  private initBackdrop() {
    this.skyline = [];
    let sx = -420;
    const skyRng = mulberry32(4242);
    while (sx < 420) {
      const w = 28 + Math.floor(skyRng() * 42);
      const h = 70 + Math.floor(skyRng() * 145);
      const windows: Array<{ rx: number; ry: number; lit: boolean }> = [];
      for (let wy = 14; wy < h - 14; wy += 16) {
        for (let wx = 7; wx < w - 7; wx += 10) {
          if (skyRng() < 0.45) {
            windows.push({ rx: wx, ry: wy, lit: skyRng() < 0.72 });
          }
        }
      }
      this.skyline.push({ x: sx, w, h, windows });
      sx += w + 4 + Math.floor(skyRng() * 10);
    }

    this.bgStars = [];
    for (let i = 0; i < 65; i++) {
      this.bgStars.push({
        x: (skyRng() - 0.5) * 900,
        y: skyRng() * 900,
        size: 0.9 + skyRng() * 1.6,
        phase: skyRng() * Math.PI * 2,
      });
    }

    this.motes = [];
    for (let i = 0; i < 24; i++) {
      this.motes.push({
        x: (skyRng() - 0.5) * 440,
        y: (skyRng() - 0.5) * 600,
        speed: 18 + skyRng() * 34,
        size: 1.1 + skyRng() * 1.7,
        alpha: 0.14 + skyRng() * 0.25,
      });
    }
  }

  getState(): GameState {
    return this.state;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(300, rect.width || window.innerWidth);
    this.viewHeight = Math.max(400, rect.height || window.innerHeight);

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
      this.seed = hashString(`stack-crush-daily-${this.dailyDate}`);
    } else {
      this.seed = Math.floor(100000 + Math.random() * 899999999);
    }

    this.rng = mulberry32(this.seed);
    this.baseHue = Math.floor(this.rng() * 360);

    this.score = 0;
    this.floors = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.perfects = 0;
    this.crushes = 0;
    this.minWidthReached = BASE_BLOCK_WIDTH;
    this.missedGoldCrush = false;
    this.stackLog = [];
    this.reviveUsed = false;
    this.boostUsed = false;
    this.slowFloorsLeft = 0;
    this.customChallenge = null;
    this.customVerifyMode = false;
    this.customGoalComplete = false;
    this.onVerifiedCallback = null;

    this.blocks = [
      {
        floor: 0,
        x: 0,
        y: 0,
        w: BASE_BLOCK_WIDTH,
        hue: this.baseHue,
        isCrushFloor: false,
        wasPerfect: false,
        wasCrush: false,
        settleAnim: 0,
      },
    ];
    this.debris = [];
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.elapsed = 0;
    this.camY = -110;
    this.targetCamY = -110;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.gameOverTimer = -1;

    this.spawnNextSlab(1, BASE_BLOCK_WIDTH);
    this.state = 'PLAYING';
    this.emitHud();
  }

  startCustomChallenge(
    cfg: StackUgcData,
    options?: { title?: string; verifyMode?: boolean; onVerified?: (floors: number) => void }
  ) {
    this.startNewRun('endless');
    this.customChallenge = { ...cfg };
    this.customVerifyMode = !!options?.verifyMode;
    this.customGoalComplete = false;
    this.onVerifiedCallback = options?.onVerified ?? null;

    const startW = Math.max(70, Math.min(240, cfg.baseWidth));
    this.minWidthReached = startW;
    if (this.blocks[0]) {
      this.blocks[0].w = startW;
    }
    this.spawnNextSlab(1, startW);
    this.callouts.push({
      x: 0,
      y: -90,
      vy: -24,
      text: `GOAL: ${cfg.targetFloors} FLOORS`,
      color: '#38BDF8',
      life: 1.5,
      maxLife: 1.5,
    });
    this.emitHud();
  }

  private spawnNextSlab(floor: number, width: number) {
    this.activeFloor = floor;
    this.activeW = width;
    this.activeIsCrushFloor = floor % 5 === 0;
    this.activeDir = this.rng() < 0.5 ? 1 : -1;
    const startBound = SWING_HALF_SPAN - Math.max(18, width * 0.22);
    this.activeX = this.activeDir === 1 ? -startBound : startBound;

    const tempoJitter = 0.94 + this.rng() * 0.14;
    const floorRamp = (165 + Math.min(255, floor * 5.1) + (this.activeIsCrushFloor ? 16 : 0)) * (this.customChallenge?.speedScale ?? 1);
    const slowMult = this.slowFloorsLeft > 0 ? 0.72 : 1;
    if (this.slowFloorsLeft > 0) {
      this.slowFloorsLeft -= 1;
    }
    this.activeSpeed = floorRamp * tempoJitter * slowMult;
    this.activeHue = (this.baseHue + floor * 13) % 360;

    this.targetCamY = -(floor * BLOCK_HEIGHT) - 70;
  }

  reviveRun(): boolean {
    if (this.mode !== 'endless' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOverTimer = -1;
    this.state = 'PLAYING';
    const topBlock = this.blocks[this.blocks.length - 1];
    const restoreW = Math.min(BASE_BLOCK_WIDTH, Math.max(88, (topBlock?.w ?? 96) + 28));
    if (topBlock) {
      topBlock.w = restoreW;
    }
    this.slowFloorsLeft = Math.max(this.slowFloorsLeft, 2);
    this.spawnNextSlab(this.activeFloor, restoreW);
    this.callouts.push({
      x: topBlock?.x ?? 0,
      y: -(this.activeFloor * BLOCK_HEIGHT) - 56,
      vy: -32,
      text: 'LEDGER RESTORED!',
      color: '#38BDF8',
      life: 1.2,
      maxLife: 1.2,
    });
    soundEngine.playStackPerfect(2);
    this.emitHud();
    return true;
  }

  applyEndlessSlowBoost(): boolean {
    if (this.mode !== 'endless' || this.boostUsed || this.state !== 'PLAYING' || this.gameOverTimer >= 0) {
      return false;
    }
    this.boostUsed = true;
    this.slowFloorsLeft = 4;
    this.activeSpeed *= 0.72;
    this.callouts.push({
      x: 0,
      y: -(this.activeFloor * BLOCK_HEIGHT) - 62,
      vy: -28,
      text: 'SLOW-MO ACTIVE',
      color: '#22D3EE',
      life: 1.15,
      maxLife: 1.15,
    });
    soundEngine.playSignalReceiverLit();
    this.emitHud();
    return true;
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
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
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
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

  triggerDrop() {
    if (this.state !== 'PLAYING' || this.gameOverTimer >= 0) return;

    const top = this.blocks[this.blocks.length - 1];
    const delta = this.activeX - top.x;
    const perfectTol = Math.max(5.5, top.w * 0.055);
    const activeY = -this.activeFloor * BLOCK_HEIGHT;

    const topLeft = top.x - top.w / 2;
    const topRight = top.x + top.w / 2;
    const curLeft = this.activeX - this.activeW / 2;
    const curRight = this.activeX + this.activeW / 2;

    const overlapLeft = Math.max(topLeft, curLeft);
    const overlapRight = Math.min(topRight, curRight);
    const overlapW = overlapRight - overlapLeft;

    // Complete miss -> crumble & game over
    if (overlapW <= 0) {
      soundEngine.playCrash();
      this.shakeTime = 0.36;
      this.shakeIntensity = 9;
      this.missedGoldCrush = this.activeIsCrushFloor;
      this.debris.push({
        x: this.activeX,
        y: activeY,
        w: this.activeW,
        h: BLOCK_HEIGHT,
        vx: delta >= 0 ? 75 : -75,
        vy: -40,
        angle: 0,
        vAngle: delta >= 0 ? 3.2 : -3.2,
        hue: this.activeHue,
        isGold: this.activeIsCrushFloor,
        alpha: 1,
      });
      this.spawnBurst(this.activeX, activeY, 18, '#FB7185');
      this.stackLog.push('💀');
      this.callouts.push({
        x: this.activeX,
        y: activeY - 20,
        vy: -36,
        text: 'MISSED',
        color: '#FB7185',
        life: 0.9,
        maxLife: 0.9,
      });
      this.gameOverTimer = 0.55;
      return;
    }

    const isPerfect = Math.abs(delta) <= perfectTol;
    let placedX = (overlapLeft + overlapRight) / 2;
    let placedW = overlapW;
    let triggeredCrush = false;

    if (isPerfect) {
      placedX = top.x;
      placedW = top.w;
      this.streak += 1;
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      this.perfects += 1;

      const crushThreshold = this.customChallenge?.crushThreshold ?? 4;
      const maxWidthCap = this.customChallenge ? Math.max(BASE_BLOCK_WIDTH, this.customChallenge.baseWidth) : BASE_BLOCK_WIDTH;
      if (this.activeIsCrushFloor || (this.streak >= crushThreshold && this.streak % 2 === 0)) {
        triggeredCrush = true;
        this.crushes += 1;
        placedW = Math.min(maxWidthCap, placedW + 18);
      }

      const floorPoints = 100 + this.activeFloor * 14;
      const streakBonus = this.streak * 45;
      const crushBonus = triggeredCrush ? 260 : 0;
      const earned = floorPoints + streakBonus + crushBonus;
      this.score += earned;
      this.floors += 1;

      if (triggeredCrush) {
        soundEngine.playStackCrush();
        this.shakeTime = 0.24;
        this.shakeIntensity = 7;
        this.stackLog.push('💥');
        this.shockwaves.push({
          x: placedX,
          y: activeY,
          radius: placedW * 0.35,
          maxRadius: Math.max(150, placedW * 1.15),
          life: 0.42,
          maxLife: 0.42,
          color: '#FBBF24',
        });
        this.spawnBurst(placedX, activeY, 26, '#FDE047');
        this.callouts.push({
          x: placedX,
          y: activeY - 26,
          vy: -44,
          text: this.activeIsCrushFloor ? `GOLD CRUSH +${earned}` : `SURGE CRUSH x${this.streak}`,
          subtext: placedW > top.w ? 'WIDTH BOOST' : `+${earned}`,
          color: '#FBBF24',
          life: 1.0,
          maxLife: 1.0,
        });
      } else {
        soundEngine.playStackPerfect(this.streak);
        this.shakeTime = 0.1;
        this.shakeIntensity = 2.6;
        this.stackLog.push('💎');
        this.shockwaves.push({
          x: placedX,
          y: activeY,
          radius: placedW * 0.25,
          maxRadius: Math.max(105, placedW * 0.85),
          life: 0.3,
          maxLife: 0.3,
          color: '#38BDF8',
        });
        this.spawnBurst(placedX, activeY, 14, '#7DD3FC');
        this.callouts.push({
          x: placedX,
          y: activeY - 24,
          vy: -42,
          text: `PERFECT x${this.streak}`,
          subtext: `+${earned}`,
          color: '#38BDF8',
          life: 0.85,
          maxLife: 0.85,
        });
      }
    } else {
      // Partial slice: spawn falling trimmed overhang chunk
      this.streak = 0;
      const slicedRight = this.activeX > top.x;
      const cutW = this.activeW - overlapW;
      const cutX = slicedRight ? overlapRight + cutW / 2 : overlapLeft - cutW / 2;

      this.debris.push({
        x: cutX,
        y: activeY,
        w: cutW,
        h: BLOCK_HEIGHT,
        vx: slicedRight ? 58 + Math.min(80, cutW * 0.6) : -(58 + Math.min(80, cutW * 0.6)),
        vy: -35,
        angle: 0,
        vAngle: slicedRight ? 3.5 : -3.5,
        hue: this.activeHue,
        isGold: this.activeIsCrushFloor,
        alpha: 1,
      });

      const edgeX = slicedRight ? overlapRight : overlapLeft;
      this.spawnBurst(edgeX, activeY, 10, '#F8FAFC');

      const isRazorSave = placedW <= 26 && cutW >= 12;
      const floorPoints = 100 + this.activeFloor * 12;
      const razorBonus = isRazorSave ? 120 : 0;
      const crushFloorBonus = this.activeIsCrushFloor ? 80 : 0;
      const earned = floorPoints + razorBonus + crushFloorBonus;
      this.score += earned;
      this.floors += 1;
      this.stackLog.push('🟨');

      soundEngine.playStackSlice(this.activeFloor);
      this.shakeTime = 0.08;
      this.shakeIntensity = 2.2;

      this.callouts.push({
        x: placedX,
        y: activeY - 22,
        vy: -38,
        text: isRazorSave ? 'RAZOR SAVE' : `+${earned}`,
        subtext: isRazorSave ? `+${earned}` : undefined,
        color: isRazorSave ? '#34D399' : '#E2E8F0',
        life: 0.78,
        maxLife: 0.78,
      });
    }

    this.minWidthReached = Math.min(this.minWidthReached, placedW);

    this.blocks.push({
      floor: this.activeFloor,
      x: placedX,
      y: activeY,
      w: placedW,
      hue: this.activeHue,
      isCrushFloor: this.activeIsCrushFloor,
      wasPerfect: isPerfect,
      wasCrush: triggeredCrush,
      settleAnim: 1,
    });

    if (this.duelChallenge && !this.duelBeatNotified && this.score > this.duelChallenge.targetScore) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.callouts.push({
        x: placedX,
        y: activeY - 54,
        vy: -32,
        text: `BEAT ${this.duelChallenge.challenger.toUpperCase()}`,
        color: '#34D399',
        life: 1.25,
        maxLife: 1.25,
      });
    }

    if (this.customChallenge && !this.customGoalComplete && this.floors >= this.customChallenge.targetFloors) {
      this.customGoalComplete = true;
      soundEngine.playSignalSolved();
      this.emitHud();
      if (this.customVerifyMode && this.onVerifiedCallback) {
        this.state = 'PAUSED';
        this.onVerifiedCallback(this.floors);
        return;
      }
      this.finishRun();
      return;
    }

    this.spawnNextSlab(this.activeFloor + 1, placedW);
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 65 + Math.random() * 190;
      const life = 0.28 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life,
        maxLife: life,
        size: 2 + Math.random() * 2.5,
        color,
      });
    }
  }

  private update(dt: number) {
    this.elapsed += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // Smooth camera chase
    this.camY += (this.targetCamY - this.camY) * Math.min(1, dt * 8.5);

    // Drift ambient dust motes upward
    const moteSpeedBoost = 1 + this.streak * 0.18;
    for (const m of this.motes) {
      m.y -= m.speed * moteSpeedBoost * dt;
      if (m.y < this.camY - 360) {
        m.y = this.camY + 340;
      }
    }

    // Move active sliding slab
    if (this.gameOverTimer < 0) {
      const bound = SWING_HALF_SPAN - Math.max(12, this.activeW * 0.12);
      this.activeX += this.activeDir * this.activeSpeed * dt;
      if (this.activeX >= bound) {
        this.activeX = bound;
        this.activeDir = -1;
      } else if (this.activeX <= -bound) {
        this.activeX = -bound;
        this.activeDir = 1;
      }
    } else {
      this.gameOverTimer -= dt;
      if (this.gameOverTimer <= 0) {
        this.finishRun();
        return;
      }
    }

    for (let i = Math.max(0, this.blocks.length - 6); i < this.blocks.length; i++) {
      if (this.blocks[i].settleAnim > 0) {
        this.blocks[i].settleAnim = Math.max(0, this.blocks[i].settleAnim - dt * 6.5);
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.vy += 680 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.angle += d.vAngle * dt;
      d.alpha -= dt * 0.85;
      if (d.alpha <= 0) {
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const progress = 1 - Math.max(0, s.life) / s.maxLife;
      s.radius = s.maxRadius * progress;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private buildSummaryNote(): string {
    if (this.floors === 0) return 'Whiffed Floor 1—instant rematch territory';
    if (this.missedGoldCrush) return `Choked on Gold Crush Floor ${this.activeFloor}`;
    if (this.minWidthReached <= 26) {
      return `Shaved down to a ${Math.round(this.minWidthReached)}px toothpick on Floor ${this.activeFloor}`;
    }
    if (this.maxStreak >= 5) {
      return `Chained ${this.maxStreak} Perfects up to Floor ${this.activeFloor}`;
    }
    return `Slipped off Floor ${this.activeFloor}`;
  }

  private finishRun() {
    if (this.state === 'GAME_OVER') return;
    this.state = 'GAME_OVER';
    this.callbacks.onGameOver({
      game: 'stack',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: 0,
      perfectSnaps: this.perfects,
      grazes: 0,
      maxStreak: Math.max(1, this.maxStreak),
      flightLog: [],
      failureReason: this.customGoalComplete ? 'complete' : 'drift',
      stackFloors: this.floors,
      stackPerfects: this.perfects,
      stackCrushes: this.crushes,
      stackLog: this.stackLog,
      summaryNote: this.buildSummaryNote(),
      canRevive: this.mode === 'endless' && !this.reviveUsed,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      score: this.score,
      floors: this.floors,
      streak: this.streak,
      perfects: this.perfects,
      crushes: this.crushes,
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

    // 1. Multi-stage atmospheric altitude sky (Twilight -> Stratosphere -> Aurora -> Deep Cosmos)
    const altitudeT = Math.min(1, this.floors / 40);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (altitudeT < 0.45) {
      bg.addColorStop(0, '#09142B');
      bg.addColorStop(0.55, '#0F1B38');
      bg.addColorStop(1, '#191D3A');
    } else {
      bg.addColorStop(0, '#040712');
      bg.addColorStop(0.55, '#091229');
      bg.addColorStop(1, '#0F1B38');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle atmospheric horizon glow behind tower center
    const horizonGlow = ctx.createRadialGradient(w * 0.5, h * 0.62, 20, w * 0.5, h * 0.62, Math.max(w, h) * 0.65);
    const glowColor = this.streak >= 3 ? 'rgba(245, 158, 11, 0.14)' : 'rgba(56, 189, 248, 0.12)';
    horizonGlow.addColorStop(0, glowColor);
    horizonGlow.addColorStop(1, 'rgba(6, 9, 20, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, w, h);

    // 2. Parallax Stars & Aurora Curtains (fade in smoothly as tower rises)
    const starVis = Math.min(1, 0.28 + altitudeT * 0.72);
    for (const s of this.bgStars) {
      const sx = ((s.x + w * 0.5) % (w + 60) + (w + 60)) % (w + 60) - 30;
      const sy = (((s.y - this.camY * 0.12) % h) + h) % h;
      const twinkle = 0.55 + 0.45 * Math.sin(this.elapsed * 2.1 + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${(starVis * twinkle * 0.72).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ringed cosmic planet in upper sky above 18F
    if (this.floors >= 12) {
      const planetAlpha = Math.min(0.65, (this.floors - 12) / 18);
      const px = w * 0.78;
      const py = h * 0.22 + (this.camY * 0.05) % 90;
      ctx.save();
      ctx.globalAlpha = planetAlpha;
      const pGrad = ctx.createRadialGradient(px - 8, py - 8, 4, px, py, 28);
      pGrad.addColorStop(0, '#7DD3FC');
      pGrad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(px, py, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, py, 46, 11, -0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Shimmering aurora ribbon waves mid-altitude
    if (this.floors >= 6) {
      const auroraAlpha = Math.min(0.22, (this.floors - 6) / 40);
      ctx.save();
      ctx.globalAlpha = auroraAlpha;
      const aGrad = ctx.createLinearGradient(0, h * 0.14, w, h * 0.42);
      aGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
      aGrad.addColorStop(0.45, 'rgba(34, 211, 238, 0.5)');
      aGrad.addColorStop(0.75, 'rgba(167, 139, 250, 0.45)');
      aGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.3);
      for (let x = 0; x <= w; x += 36) {
        const wave = Math.sin(x * 0.012 + this.elapsed * 0.7) * 26;
        ctx.lineTo(x, h * 0.24 + wave);
      }
      ctx.lineTo(w, h * 0.42);
      ctx.lineTo(0, h * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Drifting atmospheric cloud bands
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const cy = (((i * 220 + 120 - this.camY * 0.25) % (h + 240)) + (h + 240)) % (h + 240) - 120;
      const cx = ((w * (0.2 + i * 0.26) + this.elapsed * (8 + i * 3)) % (w + 260)) - 130;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.055)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 110 + i * 18, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. World Transform
    const worldScale = Math.min(1.22, Math.max(0.78, (w - 40) / 360));
    const shakeX = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    ctx.translate(w / 2 + shakeX, h * 0.62 + shakeY);
    ctx.scale(worldScale, worldScale);
    ctx.translate(0, -this.camY);

    // Distant twilight city skyline silhouette near ground (parallaxes downward as you climb)
    const skylineOffsetY = this.camY * 0.62;
    ctx.save();
    for (const t of this.skyline) {
      const topY = BLOCK_HEIGHT / 2 + 120 - t.h + skylineOffsetY * 0.35;
      if (topY - this.camY > h) continue;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(t.x, topY, t.w, t.h + 240);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      for (const win of t.windows) {
        if (!win.lit) continue;
        ctx.fillRect(t.x + win.rx, topY + win.ry, 3, 5);
      }
    }
    ctx.restore();

    // Architectural Build-Shaft Gantry Trusses (flanking left & right)
    const gantryX = 186;
    const visTop = this.camY - h / worldScale;
    const visBot = this.camY + h / worldScale;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.13)';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      const gx = side * gantryX;
      ctx.beginPath();
      ctx.moveTo(gx, visTop);
      ctx.lineTo(gx, visBot);
      ctx.moveTo(gx + side * 12, visTop);
      ctx.lineTo(gx + side * 12, visBot);
      ctx.stroke();

      const stepStart = Math.floor(visTop / 42) * 42;
      ctx.lineWidth = 1;
      for (let gy = stepStart; gy <= visBot; gy += 42) {
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + side * 12, gy + 21);
        ctx.lineTo(gx, gy + 42);
        ctx.stroke();
      }
      ctx.lineWidth = 1.5;
    }

    // Subtle background altitude markers every 5 floors
    const minFloorVisible = Math.max(0, Math.floor((-this.camY - h * 0.7) / BLOCK_HEIGHT));
    const maxFloorVisible = this.activeFloor + 6;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    for (let f = 5; f <= maxFloorVisible; f += 5) {
      if (f < minFloorVisible) continue;
      const fy = -f * BLOCK_HEIGHT;
      ctx.strokeStyle = f % 10 === 0 ? 'rgba(251, 191, 36, 0.22)' : 'rgba(148, 163, 184, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-gantryX, fy + BLOCK_HEIGHT / 2);
      ctx.lineTo(gantryX, fy + BLOCK_HEIGHT / 2);
      ctx.stroke();

      // Beacon light on gantry at milestone
      ctx.fillStyle = f % 10 === 0 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(56, 189, 248, 0.4)';
      ctx.beginPath();
      ctx.arc(-gantryX, fy + BLOCK_HEIGHT / 2, 2.5, 0, Math.PI * 2);
      ctx.arc(gantryX, fy + BLOCK_HEIGHT / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = f % 10 === 0 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(148, 163, 184, 0.42)';
      ctx.fillText(`${f}F`, -gantryX + 26, fy + 4);
    }

    // Ambient rising dust motes in the shaft
    for (const m of this.motes) {
      ctx.fillStyle = this.streak >= 3
        ? `rgba(251, 191, 36, ${(m.alpha * 1.4).toFixed(3)})`
        : `rgba(186, 230, 253, ${m.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Precision drop guide rails from current top block + subtle Floor 1 drop arrow
    const topBlock = this.blocks[this.blocks.length - 1];
    if (topBlock && this.gameOverTimer < 0) {
      const topEdgeY = topBlock.y - BLOCK_HEIGHT / 2;
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = this.activeIsCrushFloor
        ? 'rgba(251, 191, 36, 0.34)'
        : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(topBlock.x - topBlock.w / 2, topEdgeY);
      ctx.lineTo(topBlock.x - topBlock.w / 2, topEdgeY - 96);
      ctx.moveTo(topBlock.x + topBlock.w / 2, topEdgeY);
      ctx.lineTo(topBlock.x + topBlock.w / 2, topEdgeY - 96);
      ctx.stroke();
      ctx.restore();

      // Floor 1 zero-friction onboarding arrow cue
      if (this.floors === 0) {
        const bob = Math.sin(this.elapsed * 5) * 3;
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.activeX, -BLOCK_HEIGHT + 20 + bob);
        ctx.lineTo(this.activeX, -BLOCK_HEIGHT + 34 + bob);
        ctx.moveTo(this.activeX - 6, -BLOCK_HEIGHT + 28 + bob);
        ctx.lineTo(this.activeX, -BLOCK_HEIGHT + 34 + bob);
        ctx.lineTo(this.activeX + 6, -BLOCK_HEIGHT + 28 + bob);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Architectural Base Pedestal with glowing core vents
    const pedGrad = ctx.createLinearGradient(0, BLOCK_HEIGHT / 2, 0, BLOCK_HEIGHT / 2 + 240);
    pedGrad.addColorStop(0, '#1E293B');
    pedGrad.addColorStop(0.25, '#0F172A');
    pedGrad.addColorStop(1, '#060914');
    ctx.fillStyle = pedGrad;
    ctx.fillRect(-BASE_BLOCK_WIDTH / 2, BLOCK_HEIGHT / 2, BASE_BLOCK_WIDTH, 260);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-BASE_BLOCK_WIDTH / 2, BLOCK_HEIGHT / 2, BASE_BLOCK_WIDTH, 260);

    // Core reactor stripe inside pedestal
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.fillRect(-10, BLOCK_HEIGHT / 2 + 12, 20, 140);

    // Stacked blocks
    for (const b of this.blocks) {
      if (b.y - this.camY > h * 0.65) continue;
      const scaleY = 1 - b.settleAnim * 0.14;
      const scaleX = 1 + b.settleAnim * 0.04;
      this.drawBeveledBlock(
        b.x,
        b.y,
        b.w * scaleX,
        BLOCK_HEIGHT * scaleY,
        b.hue,
        b.isCrushFloor,
        b.wasPerfect,
        b.floor > 0 && b.floor % 5 === 0 ? `${b.floor}` : undefined
      );
    }

    // Active swinging slab with soft downward glow aura
    if (this.gameOverTimer < 0) {
      const activeY = -this.activeFloor * BLOCK_HEIGHT;
      const underGlow = ctx.createLinearGradient(0, activeY, 0, activeY + 38);
      underGlow.addColorStop(0, this.activeIsCrushFloor ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.16)');
      underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = underGlow;
      ctx.fillRect(this.activeX - this.activeW / 2, activeY + BLOCK_HEIGHT / 2, this.activeW, 24);

      this.drawBeveledBlock(
        this.activeX,
        activeY,
        this.activeW,
        BLOCK_HEIGHT,
        this.activeHue,
        this.activeIsCrushFloor,
        false,
        this.activeIsCrushFloor ? 'CRUSH' : undefined
      );
    }

    // Falling trimmed debris
    for (const d of this.debris) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.alpha);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      this.drawBeveledBlock(0, 0, d.w, d.h, d.hue, d.isGold, false);
      ctx.restore();
    }

    // Shockwaves
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.radius, s.radius * 0.34, 0, 0, Math.PI * 2);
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
      ctx.textAlign = 'center';
      ctx.font = '800 14px "Outfit", sans-serif';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.subtext) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(c.subtext, c.x, c.y + 15);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBeveledBlock(
    x: number,
    y: number,
    w: number,
    h: number,
    hue: number,
    isCrushFloor: boolean,
    wasPerfect: boolean,
    label?: string
  ) {
    const ctx = this.ctx;
    const left = x - w / 2;
    const top = y - h / 2;

    const bodyGrad = ctx.createLinearGradient(left, top, left, top + h);
    if (isCrushFloor) {
      bodyGrad.addColorStop(0, '#FDE047');
      bodyGrad.addColorStop(0.35, '#F59E0B');
      bodyGrad.addColorStop(1, '#B45309');
    } else if (this.towerSkin === 'titanium') {
      bodyGrad.addColorStop(0, '#CBD5E1');
      bodyGrad.addColorStop(1, '#475569');
    } else if (this.towerSkin === 'marble') {
      const altHue = (hue * 0.4 + 180) % 360;
      bodyGrad.addColorStop(0, `hsl(${altHue}, 86%, 68%)`);
      bodyGrad.addColorStop(1, `hsl(${(altHue + 60) % 360}, 78%, 38%)`);
    } else if (this.towerSkin === 'obsidian') {
      bodyGrad.addColorStop(0, '#334155');
      bodyGrad.addColorStop(1, '#0F172A');
    } else {
      bodyGrad.addColorStop(0, `hsl(${hue}, 82%, 62%)`);
      bodyGrad.addColorStop(1, `hsl(${hue}, 74%, 40%)`);
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 4);
    ctx.fill();

    // Top specular bevel strip
    ctx.fillStyle = isCrushFloor
      ? 'rgba(255, 251, 235, 0.55)'
      : this.towerSkin === 'obsidian'
      ? 'rgba(251, 191, 36, 0.55)'
      : 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(left + 2, top + 1.5, Math.max(0, w - 4), 4);

    // Subtle crisp outline
    ctx.strokeStyle = wasPerfect
      ? 'rgba(224, 242, 254, 0.8)'
      : isCrushFloor
      ? 'rgba(254, 240, 138, 0.75)'
      : this.towerSkin === 'obsidian'
      ? 'rgba(251, 191, 36, 0.48)'
      : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = wasPerfect ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 4);
    ctx.stroke();

    if (label && w >= 46) {
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isCrushFloor ? '#451A03' : 'rgba(255, 255, 255, 0.78)';
      ctx.fillText(label, x, y + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }
}
