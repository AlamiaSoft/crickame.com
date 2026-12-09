import { CarromUgcData } from './arcadeUgc';
import { soundEngine } from './audio';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, Shockwave } from './types';

export interface CarromHudSnapshot {
  score: number;
  rack: number;
  totalDailyRacks: number;
  shotsLeft: number;
  maxShots: number;
  whiteLeft: number;
  darkLeft: number;
  queenState: 'on_board' | 'pending_player' | 'pending_bot' | 'covered_player' | 'covered_bot';
  turn: 'player' | 'bot';
  lives: number;
  maxLives: number;
  precisionCharges: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface CarromEngineCallbacks {
  onHudUpdate: (hud: CarromHudSnapshot) => void;
  onGameOver: (stats: import('./types').RunStats) => void;
}

interface CarromDisc {
  id: number;
  kind: 'white' | 'dark' | 'queen' | 'striker';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  pocketed: boolean;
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
const DAILY_RACKS = 3;
const MAX_LIVES = 2;

const FRAME_X = 28;
const FRAME_Y = 96;
const FRAME_SIZE = 364;
const BORDER = 22;
const BOARD_X = FRAME_X + BORDER; // 50
const BOARD_Y = FRAME_Y + BORDER; // 118
const BOARD_SIZE = FRAME_SIZE - BORDER * 2; // 320
const BOARD_CX = BOARD_X + BOARD_SIZE * 0.5; // 210
const BOARD_CY = BOARD_Y + BOARD_SIZE * 0.5; // 278

const POCKET_R = 17.5;
const POCKETS = [
  { x: BOARD_X + 16, y: BOARD_Y + 16 },
  { x: BOARD_X + BOARD_SIZE - 16, y: BOARD_Y + 16 },
  { x: BOARD_X + 16, y: BOARD_Y + BOARD_SIZE - 16 },
  { x: BOARD_X + BOARD_SIZE - 16, y: BOARD_Y + BOARD_SIZE - 16 },
];

const COIN_R = 10.5;
const STRIKER_R = 14;
const PLAYER_BASE_Y = BOARD_Y + BOARD_SIZE - 42;
const BOT_BASE_Y = BOARD_Y + 42;
const SLIDER_MIN_X = BOARD_X + 38;
const SLIDER_MAX_X = BOARD_X + BOARD_SIZE - 38;
const SLIDER_TRAY_Y = 478;
const SLIDER_TRAY_H = 44;

const STRIKER_SKINS: Record<string, { fill: string; ring: string; motif: string }> = {
  ivory_star: { fill: '#FFFDF7', ring: '#F59E0B', motif: '#D97706' },
  jade_lotus: { fill: '#ECFDF5', ring: '#10B981', motif: '#059669' },
  gold_crown: { fill: '#FEF3C7', ring: '#F59E0B', motif: '#B45309' },
  neon_prism: { fill: '#0F172A', ring: '#38BDF8', motif: '#22D3EE' },
};

export class CarromEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: CarromEngineCallbacks;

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

  private strikerSkin = 'ivory_star';
  private discs: CarromDisc[] = [];
  private striker!: CarromDisc;

  // Turn / shot resolution state
  private rack = 1;
  private turn: 'player' | 'bot' = 'player';
  private isResolvingShot = false;
  private shotPocketsWhite = 0;
  private shotPocketsDark = 0;
  private shotPocketedQueen = false;
  private shotPocketedStriker = false;
  private queenState: CarromHudSnapshot['queenState'] = 'on_board';

  // Controls
  private dragMode: 'none' | 'slider' | 'aim' = 'none';
  private aimStartX = 0;
  private aimStartY = 0;
  private aimCurrX = 0;
  private aimCurrY = 0;

  // Bot AI telegraph
  private botTimer = 0;
  private botAimTargetX = BOARD_CX;
  private botAimTargetY = BOARD_CY;
  private botAimVx = 0;
  private botAimVy = 0;

  // Telemetry
  private score = 0;
  private shotsLeft = 11;
  private maxShots = 11;
  private lives = MAX_LIVES;
  private racksWon = 0;
  private totalPockets = 0;
  private queenCoveredCount = 0;
  private carromLog: string[] = [];
  private precisionCharges = 0;
  private boostUsed = false;
  private reviveUsed = false;

  private elapsed = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: Callout[] = [];
  private shakeTime = 0;
  private shakeIntensity = 0;

  private customTrickshot: CarromUgcData | null = null;
  private customVerifyMode = false;
  private onVerifiedCallback: ((shotsUsed: number) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: CarromEngineCallbacks,
    initialSkin = 'ivory_star'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Carrom Strike');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.setStrikerSkin(initialSkin);
    this.setupRack(1);
    this.resize();
    this.startLoop();
  }

  public setStrikerSkin(skin: string): void {
    this.strikerSkin = STRIKER_SKINS[skin] ? skin : 'ivory_star';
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
      this.seed = hashString(`gamepad-win:${this.dailyDate}:carrom`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.rng = mulberry32(this.seed);
    this.rack = 1;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.racksWon = 0;
    this.totalPockets = 0;
    this.queenCoveredCount = 0;
    this.carromLog = [];
    this.precisionCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = false;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.customTrickshot = null;
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.setupRack(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public startCustomTrickshot(
    trickshot: CarromUgcData,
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
    this.seed = 4040;
    this.rng = mulberry32(this.seed);

    this.customTrickshot = JSON.parse(JSON.stringify(trickshot)) as CarromUgcData;
    void options?.title;
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.rack = 1;
    this.score = 0;
    this.lives = 1;
    this.racksWon = 0;
    this.totalPockets = 0;
    this.queenCoveredCount = 0;
    this.carromLog = [];
    this.precisionCharges = 0;
    this.boostUsed = false;
    this.reviveUsed = true;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.setupRack(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  private setupRack(rackNum: number): void {
    this.rack = rackNum;
    this.turn = 'player';
    this.isResolvingShot = false;
    this.dragMode = 'none';
    this.botTimer = 0;

    if (this.customTrickshot) {
      const shotBudget = Math.max(1, Math.min(15, this.customTrickshot.maxShots));
      this.shotsLeft = shotBudget;
      this.maxShots = shotBudget;
      const hasQueen = this.customTrickshot.discs.some((d) => d.kind === 'queen');
      this.queenState = hasQueen ? 'on_board' : 'covered_player';
      const customDiscs: CarromDisc[] = this.customTrickshot.discs.map((d, idx) => ({
        id: idx + 1,
        kind: d.kind,
        x: Math.max(BOARD_X + COIN_R + 4, Math.min(BOARD_X + BOARD_SIZE - COIN_R - 4, d.x)),
        y: Math.max(BOARD_Y + COIN_R + 4, Math.min(BOARD_Y + BOARD_SIZE - COIN_R - 4, d.y)),
        vx: 0,
        vy: 0,
        r: COIN_R,
        mass: 1,
        pocketed: false,
      }));
      this.striker = {
        id: 999,
        kind: 'striker',
        x: BOARD_CX,
        y: PLAYER_BASE_Y,
        vx: 0,
        vy: 0,
        r: STRIKER_R,
        mass: 2.35,
        pocketed: false,
      };
      this.discs = [...customDiscs, this.striker];
      this.placeStrikerSafely(BOARD_CX, PLAYER_BASE_Y);
      return;
    }

    this.queenState = 'on_board';
    this.shotsLeft = 11;
    this.maxShots = 11;

    const discs: CarromDisc[] = [];
    let id = 1;

    // Queen at exact center
    discs.push({
      id: id++,
      kind: 'queen',
      x: BOARD_CX,
      y: BOARD_CY,
      vx: 0,
      vy: 0,
      r: COIN_R,
      mass: 1,
      pocketed: false,
    });

    // Inner ring: 6 alternating coins
    const spacing = COIN_R * 2.08;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
      discs.push({
        id: id++,
        kind: i % 2 === 0 ? 'white' : 'dark',
        x: BOARD_CX + Math.cos(angle) * spacing,
        y: BOARD_CY + Math.sin(angle) * spacing,
        vx: 0,
        vy: 0,
        r: COIN_R,
        mass: 1,
        pocketed: false,
      });
    }

    // Outer ring: 8 coins (4 white, 4 dark — total 7 white, 7 dark + Queen)
    const outerRadius = COIN_R * 4.08;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.16;
      discs.push({
        id: id++,
        kind: i % 2 === 0 ? 'white' : 'dark',
        x: BOARD_CX + Math.cos(angle) * outerRadius,
        y: BOARD_CY + Math.sin(angle) * outerRadius,
        vx: 0,
        vy: 0,
        r: COIN_R,
        mass: 1,
        pocketed: false,
      });
    }

    this.striker = {
      id: 999,
      kind: 'striker',
      x: BOARD_CX,
      y: PLAYER_BASE_Y,
      vx: 0,
      vy: 0,
      r: STRIKER_R,
      mass: 2.35,
      pocketed: false,
    };

    this.discs = [...discs, this.striker];
    this.placeStrikerSafely(BOARD_CX, PLAYER_BASE_Y);
  }

  private placeStrikerSafely(preferredX: number, baseY: number): void {
    const clamped = Math.max(SLIDER_MIN_X, Math.min(SLIDER_MAX_X, preferredX));
    this.striker.pocketed = false;
    this.striker.vx = 0;
    this.striker.vy = 0;
    this.striker.y = baseY;

    // Step in 2px increments so the striker sits snugly near blocking coins without jumping far away
    for (let offset = 0; offset <= SLIDER_MAX_X - SLIDER_MIN_X; offset += 2) {
      const candidates = offset === 0 ? [clamped] : [clamped + offset, clamped - offset];
      for (const cx of candidates) {
        if (cx < SLIDER_MIN_X || cx > SLIDER_MAX_X) continue;
        const overlaps = this.discs.some(
          (d) =>
            d !== this.striker &&
            !d.pocketed &&
            Math.hypot(d.x - cx, d.y - baseY) < d.r + this.striker.r + 1.5
        );
        if (!overlaps) {
          this.striker.x = cx;
          return;
        }
      }
    }
    this.striker.x = clamped;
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
    this.shotsLeft = 4;
    this.turn = 'player';
    this.isResolvingShot = false;
    this.placeStrikerSafely(BOARD_CX, PLAYER_BASE_Y);
    this.state = 'PLAYING';
    this.addCallout(BOARD_CX, BOARD_CY, '+4 SHOTS!', '#34D399');
    this.emitHud();
  }

  public applyEndlessPrecisionBoost(): void {
    if (this.mode !== 'endless' || this.boostUsed) return;
    this.boostUsed = true;
    this.precisionCharges = 3;
    this.addCallout(BOARD_CX, PLAYER_BASE_Y - 26, 'PRO STRIKER SIGHT!', '#38BDF8');
    this.emitHud();
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING' || this.isResolvingShot || this.turn !== 'player') return;
    const pt = this.toLogical(clientX, clientY);

    // 1. Slider tray zone below the board
    if (pt.y >= SLIDER_TRAY_Y - 16 && pt.y <= SLIDER_TRAY_Y + SLIDER_TRAY_H + 22) {
      this.dragMode = 'slider';
      this.placeStrikerSafely(pt.x, PLAYER_BASE_Y);
      return;
    }

    // 2. Direct baseline tap/drag on the board (unless grabbing the striker itself to flick)
    const distToStriker = Math.hypot(pt.x - this.striker.x, pt.y - this.striker.y);
    const onBaselineStrip =
      Math.abs(pt.y - PLAYER_BASE_Y) <= 22 &&
      pt.x >= BOARD_X + 8 &&
      pt.x <= BOARD_X + BOARD_SIZE - 8;
    if (onBaselineStrip && distToStriker > STRIKER_R + 10) {
      this.dragMode = 'slider';
      this.placeStrikerSafely(pt.x, PLAYER_BASE_Y);
      return;
    }

    // 3. Striker or open board area -> pull-back slingshot aim
    this.dragMode = 'aim';
    this.aimStartX = pt.x;
    this.aimStartY = pt.y;
    this.aimCurrX = pt.x;
    this.aimCurrY = pt.y;
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING' || this.turn !== 'player') return;
    const pt = this.toLogical(clientX, clientY);
    if (this.dragMode === 'slider') {
      this.placeStrikerSafely(pt.x, PLAYER_BASE_Y);
    } else if (this.dragMode === 'aim') {
      this.aimCurrX = pt.x;
      this.aimCurrY = pt.y;
    }
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    if (this.dragMode === 'slider') {
      this.dragMode = 'none';
      return;
    }
    if (this.dragMode !== 'aim') return;

    const pt = this.toLogical(clientX, clientY);
    this.aimCurrX = pt.x;
    this.aimCurrY = pt.y;
    this.dragMode = 'none';

    if (this.state !== 'PLAYING' || this.isResolvingShot || this.turn !== 'player') return;
    const dx = this.aimStartX - this.aimCurrX;
    const dy = this.aimStartY - this.aimCurrY;
    const pull = Math.hypot(dx, dy);
    if (pull < 14) return;

    const powerRatio = Math.min(1, pull / 128);
    const speed = 260 + powerRatio * 840;
    const nx = dx / pull;
    const ny = dy / pull;
    this.launchStriker(nx * speed, ny * speed);
  }

  private launchStriker(vx: number, vy: number): void {
    this.striker.vx = vx;
    this.striker.vy = vy;
    this.isResolvingShot = true;
    this.shotPocketsWhite = 0;
    this.shotPocketsDark = 0;
    this.shotPocketedQueen = false;
    this.shotPocketedStriker = false;
    if (this.turn === 'player' && this.mode !== 'duel') {
      this.shotsLeft = Math.max(0, this.shotsLeft - 1);
    }
    if (this.turn === 'player' && this.precisionCharges > 0) {
      this.precisionCharges -= 1;
    }
    soundEngine.playGolfPutt(Math.min(1, Math.hypot(vx, vy) / 1000));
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
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) this.shockwaves.splice(i, 1);
      else s.radius = 6 + (s.maxRadius - 6) * (1 - s.life / s.maxLife);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.state !== 'PLAYING') return;

    // Bot thinking & shooting telegraph in 1v1 Duel mode
    if (this.turn === 'bot' && !this.isResolvingShot) {
      this.botTimer -= dt;
      if (this.botTimer <= 0) {
        this.launchStriker(this.botAimVx, this.botAimVy);
      }
      return;
    }

    if (!this.isResolvingShot) return;

    const subSteps = 5;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.stepPhysics(subDt);
    }

    const moving = this.discs.some((d) => !d.pocketed && Math.hypot(d.vx, d.vy) > 4.5);
    if (!moving) {
      for (const d of this.discs) {
        d.vx = 0;
        d.vy = 0;
      }
      this.resolveTurnEnd();
    }
  }

  private stepPhysics(dt: number): void {
    const friction = Math.pow(0.24, dt);
    const left = BOARD_X;
    const right = BOARD_X + BOARD_SIZE;
    const top = BOARD_Y;
    const bottom = BOARD_Y + BOARD_SIZE;

    for (const d of this.discs) {
      if (d.pocketed) continue;

      // Precision boost slight pocket magnetism for white coins on player turn
      if (
        this.turn === 'player' &&
        this.precisionCharges > 0 &&
        (d.kind === 'white' || d.kind === 'queen')
      ) {
        for (const p of POCKETS) {
          const pdx = p.x - d.x;
          const pdy = p.y - d.y;
          const dist = Math.hypot(pdx, pdy);
          if (dist > 4 && dist < 44 && Math.hypot(d.vx, d.vy) > 15) {
            d.vx += (pdx / dist) * 260 * dt;
            d.vy += (pdy / dist) * 260 * dt;
          }
        }
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= friction;
      d.vy *= friction;

      // Pocket capture check (coins & Queen only — striker never pots)
      if (d.kind !== 'striker') {
        for (const pocket of POCKETS) {
          const dist = Math.hypot(d.x - pocket.x, d.y - pocket.y);
          if (dist <= POCKET_R - 0.5) {
            this.handlePocket(d, pocket.x, pocket.y);
            break;
          }
        }
        if (d.pocketed) continue;
      }

      // Wall cushion collisions
      if (d.x - d.r < left) {
        d.x = left + d.r;
        d.vx = Math.abs(d.vx) * 0.84;
      } else if (d.x + d.r > right) {
        d.x = right - d.r;
        d.vx = -Math.abs(d.vx) * 0.84;
      }
      if (d.y - d.r < top) {
        d.y = top + d.r;
        d.vy = Math.abs(d.vy) * 0.84;
      } else if (d.y + d.r > bottom) {
        d.y = bottom - d.r;
        d.vy = -Math.abs(d.vy) * 0.84;
      }
    }

    // Disc-to-disc elastic collisions
    for (let i = 0; i < this.discs.length; i++) {
      const a = this.discs[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < this.discs.length; j++) {
        const b = this.discs[j];
        if (b.pocketed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const totalMass = a.mass + b.mass;
          a.x -= nx * overlap * (b.mass / totalMass);
          a.y -= ny * overlap * (b.mass / totalMass);
          b.x += nx * overlap * (a.mass / totalMass);
          b.y += ny * overlap * (a.mass / totalMass);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const restitution = 0.88;
            const impulse = (-(1 + restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
            a.vx -= (impulse / a.mass) * nx;
            a.vy -= (impulse / a.mass) * ny;
            b.vx += (impulse / b.mass) * nx;
            b.vy += (impulse / b.mass) * ny;

            if (Math.abs(velAlongNormal) > 95) {
              soundEngine.playTick();
            }
          }
        }
      }
    }
  }

  private handlePocket(disc: CarromDisc, px: number, py: number): void {
    disc.pocketed = true;
    disc.vx = 0;
    disc.vy = 0;

    if (disc.kind === 'striker') {
      this.shotPocketedStriker = true;
      soundEngine.playCrash();
      this.spawnSparks(px, py, '#FB7185', 14);
      this.addCallout(px, py + 12, 'FOUL! STRIKER', '#FB7185');
      return;
    }

    this.totalPockets += 1;
    soundEngine.playGolfSink(disc.kind === 'queen');
    this.shockwaves.push({
      x: px,
      y: py,
      radius: 6,
      maxRadius: 34,
      life: 0.28,
      maxLife: 0.28,
      color: disc.kind === 'queen' ? '#F43F5E' : disc.kind === 'white' ? '#F8FAFC' : '#38BDF8',
    });

    if (disc.kind === 'white') {
      this.shotPocketsWhite += 1;
      const pts = 120 + (this.shotPocketsWhite > 1 ? 60 : 0);
      this.score += pts;
      this.spawnSparks(px, py, '#FEF3C7', 12);
      this.addCallout(px, py - 12, `+${pts}`, '#FDE047');
    } else if (disc.kind === 'dark') {
      this.shotPocketsDark += 1;
      this.spawnSparks(px, py, '#38BDF8', 10);
      if (this.mode !== 'duel') {
        this.score += 35;
        this.addCallout(px, py - 12, '+35', '#94A3B8');
      } else {
        this.addCallout(px, py - 12, 'BOT COIN', '#F59E0B');
      }
    } else if (disc.kind === 'queen') {
      this.shotPocketedQueen = true;
      this.spawnSparks(px, py, '#FB7185', 18);
      this.addCallout(px, py - 12, 'QUEEN POCKETED!', '#FB7185');
    }

    this.checkDuelProgress();
  }

  private returnQueenToCenter(): void {
    const queen = this.discs.find((d) => d.kind === 'queen');
    if (!queen) return;
    queen.pocketed = false;
    queen.vx = 0;
    queen.vy = 0;
    queen.x = BOARD_CX;
    queen.y = BOARD_CY;
    this.queenState = 'on_board';
    this.addCallout(BOARD_CX, BOARD_CY - 16, 'QUEEN RETURNED', '#FB7185');
  }

  private resolveTurnEnd(): void {
    this.isResolvingShot = false;
    const activeTurn = this.turn;

    // Queen cover resolution
    if (this.shotPocketedQueen) {
      if (activeTurn === 'player' && this.shotPocketsWhite > 0) {
        this.queenState = 'covered_player';
        this.queenCoveredCount += 1;
        this.score += 350;
        this.addCallout(BOARD_CX, BOARD_CY, 'QUEEN COVERED +350!', '#F43F5E');
      } else if (activeTurn === 'bot' && this.shotPocketsDark > 0) {
        this.queenState = 'covered_bot';
      } else {
        this.queenState = activeTurn === 'player' ? 'pending_player' : 'pending_bot';
      }
    } else if (this.queenState === 'pending_player' && activeTurn === 'player') {
      if (this.shotPocketsWhite > 0 && !this.shotPocketedStriker) {
        this.queenState = 'covered_player';
        this.queenCoveredCount += 1;
        this.score += 350;
        this.addCallout(BOARD_CX, BOARD_CY, 'QUEEN COVERED +350!', '#F43F5E');
      } else {
        this.returnQueenToCenter();
      }
    } else if (this.queenState === 'pending_bot' && activeTurn === 'bot') {
      if (this.shotPocketsDark > 0 && !this.shotPocketedStriker) {
        this.queenState = 'covered_bot';
      } else {
        this.returnQueenToCenter();
      }
    }

    if (this.shotPocketedStriker) {
      if (activeTurn === 'player') {
        this.score = Math.max(0, this.score - 40);
      }
    }

    // Bonus shot in solo modes for clean white pocket
    if (this.mode !== 'duel' && this.shotPocketsWhite > 0 && !this.shotPocketedStriker) {
      this.shotsLeft = Math.min(this.maxShots, this.shotsLeft + 1);
    }

    const whiteLeft = this.discs.filter((d) => d.kind === 'white' && !d.pocketed).length;
    const darkLeft = this.discs.filter((d) => d.kind === 'dark' && !d.pocketed).length;
    const queenUncaptured = this.discs.some((d) => d.kind === 'queen' && !d.pocketed);

    if (whiteLeft === 0 && (!this.customTrickshot || !queenUncaptured)) {
      this.racksWon += 1;
      const bonus = 420 + (this.mode !== 'duel' ? this.shotsLeft * 45 : 0);
      this.score += bonus;
      this.carromLog.push(this.queenState === 'covered_player' ? '👑' : '🎯');
      if (this.carromLog.length > 12) this.carromLog.shift();
      soundEngine.playSignalSolved();
      this.addCallout(BOARD_CX, BOARD_CY - 20, `RACK WON +${bonus}!`, '#34D399');
      this.checkDuelProgress();

      if (this.customVerifyMode && this.onVerifiedCallback) {
        const shotsUsed = Math.max(1, this.maxShots - this.shotsLeft);
        this.state = 'PAUSED';
        this.onVerifiedCallback(shotsUsed);
        return;
      }
      if (this.customTrickshot) {
        this.finishRun('complete', false);
        return;
      }
      if (this.mode === 'daily' && this.rack >= DAILY_RACKS) {
        this.finishRun('complete', false);
        return;
      }
      if (this.mode === 'duel') {
        this.finishRun('complete', false);
        return;
      }
      this.setupRack(this.rack + 1);
      this.emitHud();
      return;
    }

    if (this.mode === 'duel' && darkLeft === 0) {
      soundEngine.playCrash();
      this.addCallout(BOARD_CX, BOARD_CY, 'BOT CLEARED RACK', '#FB7185');
      this.finishRun('overrun', false);
      return;
    }

    // Solo shot budget check
    if (this.mode !== 'duel' && this.shotsLeft <= 0) {
      this.lives -= 1;
      soundEngine.playCrash();
      if (!this.customTrickshot && this.lives > 0) {
        this.addCallout(BOARD_CX, BOARD_CY, 'NEW RACK (-1 ❤️)', '#FB7185');
        this.setupRack(this.rack);
        this.emitHud();
      } else {
        this.finishRun('overrun', !this.customTrickshot && this.mode === 'endless' && !this.reviveUsed);
      }
      return;
    }

    // Turn handoff in 1v1 Duel
    if (this.mode === 'duel') {
      const keepTurn =
        activeTurn === 'player'
          ? (this.shotPocketsWhite > 0 || this.shotPocketedQueen) && !this.shotPocketedStriker
          : (this.shotPocketsDark > 0 || this.shotPocketedQueen) && !this.shotPocketedStriker;

      if (!keepTurn) {
        this.turn = activeTurn === 'player' ? 'bot' : 'player';
      }

      if (this.turn === 'bot') {
        this.prepareBotShot();
      } else {
        this.placeStrikerSafely(BOARD_CX, PLAYER_BASE_Y);
      }
    } else {
      this.turn = 'player';
      this.placeStrikerSafely(BOARD_CX, PLAYER_BASE_Y);
    }

    this.emitHud();
  }

  private prepareBotShot(): void {
    const startX = SLIDER_MIN_X + this.rng() * (SLIDER_MAX_X - SLIDER_MIN_X);
    this.placeStrikerSafely(startX, BOT_BASE_Y);

    const targets = this.discs.filter(
      (d) => !d.pocketed && (d.kind === 'dark' || (d.kind === 'queen' && this.queenState === 'on_board'))
    );

    let bestScore = -Infinity;
    let bestVx = 0;
    let bestVy = 600;
    let bestTargetX = BOARD_CX;
    let bestTargetY = BOARD_CY;

    for (const coin of targets) {
      for (const pocket of POCKETS) {
        const toPocketX = pocket.x - coin.x;
        const toPocketY = pocket.y - coin.y;
        const pocketDist = Math.hypot(toPocketX, toPocketY) || 1;
        // Ghost impact point behind the coin away from pocket
        const impactX = coin.x - (toPocketX / pocketDist) * (coin.r + this.striker.r);
        const impactY = coin.y - (toPocketY / pocketDist) * (coin.r + this.striker.r);

        const toImpactX = impactX - this.striker.x;
        const toImpactY = impactY - this.striker.y;
        const impactDist = Math.hypot(toImpactX, toImpactY) || 1;

        const align =
          (toPocketX / pocketDist) * (toImpactX / impactDist) +
          (toPocketY / pocketDist) * (toImpactY / impactDist);

        // Favor clean forward/angled cut shots
        const heuristic = align * 140 - pocketDist * 0.25 + (coin.kind === 'queen' ? 18 : 0);
        if (heuristic > bestScore) {
          bestScore = heuristic;
          const speed = Math.min(920, 520 + pocketDist * 1.4);
          const jitter = (this.rng() - 0.5) * 0.09;
          const angle = Math.atan2(toImpactY, toImpactX) + jitter;
          bestVx = Math.cos(angle) * speed;
          bestVy = Math.sin(angle) * speed;
          bestTargetX = impactX;
          bestTargetY = impactY;
        }
      }
    }

    this.botAimVx = bestVx;
    this.botAimVy = bestVy;
    this.botAimTargetX = bestTargetX;
    this.botAimTargetY = bestTargetY;
    this.botTimer = 0.65;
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
      this.addCallout(LOGICAL_W * 0.5, 76, 'PASSED RIVAL SCORE!', '#FACC15');
    }
  }

  private finishRun(reason: import('./types').RunStats['failureReason'], canRevive: boolean): void {
    this.state = 'GAME_OVER';
    this.callbacks.onGameOver({
      game: 'carrom',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: this.racksWon,
      perfectSnaps: this.totalPockets,
      grazes: this.queenCoveredCount,
      maxStreak: this.racksWon,
      flightLog: [],
      failureReason: reason,
      carromRacks: this.racksWon,
      carromPockets: this.totalPockets,
      carromQueenCovered: this.queenCoveredCount,
      carromLog: [...this.carromLog],
      canRevive,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 190;
      const life = 0.25 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.4,
        color,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, vy: -32, text, color, life: 0.95, maxLife: 0.95 });
  }

  private emitHud(): void {
    const whiteLeft = this.discs.filter((d) => d.kind === 'white' && !d.pocketed).length;
    const darkLeft = this.discs.filter((d) => d.kind === 'dark' && !d.pocketed).length;
    this.callbacks.onHudUpdate({
      score: this.score,
      rack: this.rack,
      totalDailyRacks: DAILY_RACKS,
      shotsLeft: this.shotsLeft,
      maxShots: this.maxShots,
      whiteLeft,
      darkLeft,
      queenState: this.queenState,
      turn: this.turn,
      lives: this.lives,
      maxLives: MAX_LIVES,
      precisionCharges: this.precisionCharges,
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

    // Outer mahogany tournament frame
    ctx.fillStyle = '#3B1E12';
    ctx.strokeStyle = '#6B3B25';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(FRAME_X, FRAME_Y, FRAME_SIZE, FRAME_SIZE, 20);
    ctx.fill();
    ctx.stroke();

    // Satin maple board surface
    const surfaceGrad = ctx.createRadialGradient(
      BOARD_CX,
      BOARD_CY,
      18,
      BOARD_CX,
      BOARD_CY,
      BOARD_SIZE * 0.72
    );
    surfaceGrad.addColorStop(0, '#E9D3AA');
    surfaceGrad.addColorStop(1, '#CEB07E');
    ctx.fillStyle = surfaceGrad;
    ctx.beginPath();
    ctx.roundRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 10);
    ctx.fill();

    // Decorative Carrom mandala & baselines
    ctx.strokeStyle = 'rgba(138, 79, 45, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(BOARD_CX, BOARD_CY, 54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(BOARD_CX, BOARD_CY, COIN_R * 1.15, 0, Math.PI * 2);
    ctx.stroke();

    // Player & Bot Baselines
    for (const by of [PLAYER_BASE_Y, BOT_BASE_Y]) {
      const isActivePlayerBase =
        by === PLAYER_BASE_Y && this.turn === 'player' && !this.isResolvingShot;
      if (isActivePlayerBase) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
        ctx.beginPath();
        ctx.roundRect(SLIDER_MIN_X - 8, by - 11, SLIDER_MAX_X - SLIDER_MIN_X + 16, 22, 11);
        ctx.fill();
      }
      ctx.strokeStyle = isActivePlayerBase
        ? 'rgba(14, 116, 144, 0.72)'
        : 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(SLIDER_MIN_X, by - 10);
      ctx.lineTo(SLIDER_MAX_X, by - 10);
      ctx.moveTo(SLIDER_MIN_X, by + 10);
      ctx.lineTo(SLIDER_MAX_X, by + 10);
      ctx.stroke();

      for (const endX of [SLIDER_MIN_X, SLIDER_MAX_X]) {
        ctx.fillStyle = '#B91C1C';
        ctx.beginPath();
        ctx.arc(endX, by, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4 Corner Pockets
    for (const p of POCKETS) {
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = '#57321F';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Bot aiming line telegraph
    if (this.turn === 'bot' && !this.isResolvingShot) {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(this.striker.x, this.striker.y);
      ctx.lineTo(this.botAimTargetX, this.botAimTargetY);
      ctx.stroke();
      ctx.restore();
    }

    // Player slingshot aim guide
    if (this.dragMode === 'aim' && !this.isResolvingShot) {
      const dx = this.aimStartX - this.aimCurrX;
      const dy = this.aimStartY - this.aimCurrY;
      const pull = Math.hypot(dx, dy);
      if (pull > 14) {
        const nx = dx / pull;
        const ny = dy / pull;
        const power = Math.min(1, pull / 128);
        const guideLen = this.precisionCharges > 0 ? 220 : 85 + power * 95;

        ctx.save();
        ctx.strokeStyle = this.precisionCharges > 0 ? '#38BDF8' : 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(this.striker.x, this.striker.y);
        ctx.lineTo(this.striker.x + nx * guideLen, this.striker.y + ny * guideLen);
        ctx.stroke();
        ctx.setLineDash([]);

        // Power ring around striker
        ctx.strokeStyle = power > 0.78 ? '#EF4444' : '#0EA5E9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          this.striker.x,
          this.striker.y,
          STRIKER_R + 7 + power * 10,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + Math.PI * 2 * power
        );
        ctx.stroke();
        ctx.restore();
      }
    }

    // Coins & Striker
    const skin = STRIKER_SKINS[this.strikerSkin] ?? STRIKER_SKINS.ivory_star;
    for (const d of this.discs) {
      if (d.pocketed) continue;

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.arc(d.x + 1.5, d.y + 2.2, d.r, 0, Math.PI * 2);
      ctx.fill();

      if (d.kind === 'striker') {
        ctx.fillStyle = skin.fill;
        ctx.strokeStyle = skin.ring;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = skin.motif;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (d.kind === 'queen') {
        ctx.fillStyle = '#E11D48';
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF1F2';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'white') {
        ctx.fillStyle = '#FFFBEB';
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.54, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 0.54, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Bottom Striker Placement Slider Tray
    ctx.fillStyle = '#0D1426';
    ctx.strokeStyle =
      this.turn === 'player' && !this.isResolvingShot
        ? 'rgba(56, 189, 248, 0.4)'
        : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(SLIDER_MIN_X - 18, SLIDER_TRAY_Y, SLIDER_MAX_X - SLIDER_MIN_X + 36, SLIDER_TRAY_H, 14);
    ctx.fill();
    ctx.stroke();

    // Slider rail track
    const railY = SLIDER_TRAY_Y + SLIDER_TRAY_H * 0.5;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(SLIDER_MIN_X, railY);
    ctx.lineTo(SLIDER_MAX_X, railY);
    ctx.stroke();

    // Slider handle knob synced with striker.x
    const knobX = Math.max(SLIDER_MIN_X, Math.min(SLIDER_MAX_X, this.striker.x));
    ctx.fillStyle = this.turn === 'player' ? skin.ring : '#475569';
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(knobX, railY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.turn === 'bot' ? 'BOT AIMING...' : 'TAP BASELINE OR SLIDE TRAY · PULL BACK TO FLICK',
      LOGICAL_W * 0.5,
      SLIDER_TRAY_Y + SLIDER_TRAY_H + 16
    );

    // Shockwaves, Particles & Callouts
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
