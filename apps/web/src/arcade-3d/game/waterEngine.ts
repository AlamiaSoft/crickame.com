import { getDailyUtcSeed, updateDailyStreak } from './rng';
import { WaterAudioEngine } from './waterAudio';
import {
  CARTRIDGE_META,
  generateWaterBoard,
  LEFT_NOZZLE_X,
  PIECE_PALETTES,
  RIGHT_NOZZLE_X,
  TANK_H,
  TANK_W,
  WATER_SURFACE_Y,
} from './waterGenerator';
import {
  AquaHazard,
  FailReason,
  FloatingCallout,
  RippleRing,
  ShellTheme,
  WaterBubbleParticle,
  WaterCartridge,
  WaterHudSnapshot,
  WaterLevelBoard,
  WaterPhase,
  WaterPiece,
} from './waterTypes';

const BEST_SCORE_KEY = 'gp_aqua_arcade_best_score_v1';
const HIGHEST_LEVEL_KEY = 'gp_aqua_arcade_highest_level_v1';
const BEZEL_PLUNGER_H = 56;
const DEFAULT_LEFT_JET_ANGLE = 0.14;
const DEFAULT_RIGHT_JET_ANGLE = -0.14;
const MAX_JET_ANGLE = 0.88; // ~50 deg sweep left/right from straight up

interface ActiveJetPointer {
  side: 'LEFT' | 'RIGHT' | 'SLOSH';
  origin: 'BEZEL' | 'TANK';
  startX: number;
  startY: number;
  currX: number;
  currY: number;
  downTime: number;
  dragDist: number;
  aimAngle: number;
  aimWorldX: number;
  aimWorldY: number;
  dragVecX: number;
  dragVecY: number;
  sloshTriggered: boolean;
}

interface ShellLayout {
  x: number;
  y: number;
  viewW: number;
  viewH: number;
  scale: number;
  // Screen-space centers of the molded handheld plunger domes
  leftPlungerX: number;
  rightPlungerX: number;
  sloshBtnX: number;
  plungerY: number;
  plungerR: number;
}

interface AmbientBubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobble: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { dist: number; cx: number; cy: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1, t: 0 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}

export class AquaArcadeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: WaterHudSnapshot) => void;
  private audio = new WaterAudioEngine();

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private layout: ShellLayout = {
    x: 400,
    y: 64,
    viewW: TANK_W,
    viewH: TANK_H,
    scale: 1,
    leftPlungerX: 480,
    rightPlungerX: 780,
    sloshBtnX: 630,
    plungerY: 660,
    plungerR: 28,
  };

  // Camera scroll state (for VERTICAL_SCROLL & HORIZONTAL_SCROLL platformer boards)
  private camX = 0;
  private camY = 0;

  private rafId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private lastHudPush = 0;
  private pausedForSettings = false;

  // Game progression state
  private phase: WaterPhase = 'START';
  private failReason: FailReason = 'NONE';
  private cartridge: WaterCartridge = 'REMIX';
  private theme: ShellTheme = 'CRYSTAL_ARCADE';
  private level = 1;
  private runSeed = `run-${Math.floor(Math.random() * 1e6)}`;
  private dailyDate = getDailyUtcSeed();
  private dailyStreak = 1;

  private board!: WaterLevelBoard;
  private score = 0;
  private bestScore = 0;
  private highestLevel = 1;
  private comboCount = 0;
  private comboTimer = 0;
  private levelTimeSec = 0;
  private timeRemainingSec = 60;
  private lastTickSec = 6;
  private lives = 3;
  private levelStars = 3;
  private goalProgress = 0;
  private hoopSwishCount = 0;
  private winDelayTimer = 0; // Slow-mo victory coast before showing Level Clear modal!

  // Tactile controls state (including live tap-and-drag directional hydro-jet aiming!)
  private leftJetKey = false;
  private rightJetKey = false;
  private leftJetPointer = false;
  private rightJetPointer = false;
  private leftJetPower = 0;
  private rightJetPower = 0;
  private leftJetTargetAngle = DEFAULT_LEFT_JET_ANGLE;
  private rightJetTargetAngle = DEFAULT_RIGHT_JET_ANGLE;
  private leftJetAngle = DEFAULT_LEFT_JET_ANGLE;
  private rightJetAngle = DEFAULT_RIGHT_JET_ANGLE;
  private leftAimPoint: { x: number; y: number } | null = null;
  private rightAimPoint: { x: number; y: number } | null = null;
  private scrollDragThrust: { x: number; y: number } | null = null;
  private leftHoldSec = 0;
  private rightHoldSec = 0;
  private sloshCooldown = 0;
  private sloshImpulseX = 0;
  private tankTiltVisual = 0;
  private tankShakeTime = 0;
  private tankShakeMag = 0;

  // Multi-touch pointer tracking directly on the stage + molded bezel plungers
  private activePointers = new Map<number, ActiveJetPointer>();

  // Shallow-water top surface meniscus waves
  private waveY: number[] = Array(22).fill(0);
  private waveV: number[] = Array(22).fill(0);

  // Visual effects
  private bubbles: WaterBubbleParticle[] = [];
  private ambientBubbles: AmbientBubble[] = [];
  private ripples: RippleRing[] = [];
  private callouts: FloatingCallout[] = [];

  constructor(canvas: HTMLCanvasElement, onHud: (hud: WaterHudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas2D context unavailable');
    this.ctx = context;
    this.onHud = onHud;

    this.loadPersistence();
    this.loadLevel(1, false);
    this.handleResize();

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);

    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.audio.destroy();
  }

  private loadPersistence(): void {
    try {
      const bs = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      if (Number.isFinite(bs) && bs > 0) this.bestScore = bs;
      const hl = Number(localStorage.getItem(HIGHEST_LEVEL_KEY) || '1');
      if (Number.isFinite(hl) && hl > 1) this.highestLevel = hl;
      this.dailyStreak = updateDailyStreak('gp_aqua_arcade_streak');
    } catch {
      this.dailyStreak = 1;
    }
  }

  private savePersistence(): void {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      localStorage.setItem(HIGHEST_LEVEL_KEY, String(this.highestLevel));
    } catch {
      // Ignore storage quota restrictions
    }
  }

  private initAmbientBubbles(): void {
    this.ambientBubbles = [];
    const count = this.board.cameraMode === 'FIXED' ? 22 : 38;
    for (let i = 0; i < count; i++) {
      this.ambientBubbles.push({
        x: 24 + Math.random() * (this.board.tankW - 48),
        y: WATER_SURFACE_Y + 20 + Math.random() * (this.board.tankH - 90),
        r: 1.8 + Math.random() * 3.6,
        speed: 14 + Math.random() * 24,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  }

  private getActiveSeed(): string {
    return this.cartridge === 'DAILY' ? `daily-${this.dailyDate}` : this.runSeed;
  }

  private getDesiredViewSize(): { viewW: number; viewH: number } {
    if (this.board && this.board.cameraMode === 'HORIZONTAL_SCROLL') {
      // Panoramic widescreen handheld tank on desktop/landscape, comfortable width on portrait phones!
      const isLandscape = this.width > this.height * 1.05;
      return isLandscape ? { viewW: 660, viewH: 560 } : { viewW: 460, viewH: 560 };
    }
    return { viewW: TANK_W, viewH: TANK_H };
  }

  private loadLevel(levelNum: number, resetScore: boolean): void {
    this.level = Math.max(1, levelNum);
    if (resetScore) {
      this.score = 0;
    }
    this.board = generateWaterBoard(this.cartridge, this.level, this.getActiveSeed());
    this.failReason = 'NONE';
    this.goalProgress = 0;
    this.hoopSwishCount = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.levelTimeSec = 0;
    this.timeRemainingSec = this.board.timeLimitSec;
    this.lastTickSec = 6;
    this.lives = this.board.maxLives;
    this.winDelayTimer = 0;
    this.sloshCooldown = 0;
    this.sloshImpulseX = 0;
    this.leftJetTargetAngle = DEFAULT_LEFT_JET_ANGLE;
    this.rightJetTargetAngle = DEFAULT_RIGHT_JET_ANGLE;
    this.leftJetAngle = DEFAULT_LEFT_JET_ANGLE;
    this.rightJetAngle = DEFAULT_RIGHT_JET_ANGLE;
    this.leftAimPoint = null;
    this.rightAimPoint = null;
    this.scrollDragThrust = null;
    this.bubbles = [];
    this.ripples = [];
    this.callouts = [];
    this.waveY.fill(0);
    this.waveV.fill(0);
    this.initAmbientBubbles();
    this.handleResize();

    // Snap camera immediately to starting zone
    if (this.board.cameraMode === 'VERTICAL_SCROLL') {
      this.camX = 0;
      this.camY = Math.max(0, this.board.tankH - this.layout.viewH);
    } else {
      this.camX = 0;
      this.camY = 0;
    }

    this.emitHud();
  }

  // =========================================================================
  // PUBLIC CONTROLS API
  // =========================================================================

  public startGame(): void {
    this.audio.unlock();
    this.phase = 'PLAYING';
    this.loadLevel(this.level, this.level === 1);
    this.spawnJetBubbles(LEFT_NOZZLE_X, this.board.tankH - 16, 12, true);
    this.spawnJetBubbles(RIGHT_NOZZLE_X, this.board.tankH - 16, 12, false);
    this.audio.playSfx('slosh');
    this.emitHud();
  }

  public restartLevel(): void {
    this.audio.unlock();
    this.phase = 'PLAYING';
    this.loadLevel(this.level, false);
    this.audio.playSfx('slosh');
    this.emitHud();
  }

  public nextLevel(): void {
    this.audio.unlock();
    this.phase = 'PLAYING';
    this.loadLevel(this.level + 1, false);
    if (this.level > this.highestLevel) {
      this.highestLevel = this.level;
      this.savePersistence();
    }
    this.audio.playSfx('slosh');
    this.emitHud();
  }

  public selectLevel(lvl: number): void {
    this.audio.unlock();
    this.level = Math.max(1, lvl);
    this.loadLevel(this.level, false);
    if (this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      this.phase = 'PLAYING';
    }
    this.emitHud();
  }

  public setCartridge(cart: WaterCartridge): void {
    this.audio.unlock();
    this.cartridge = cart;
    this.runSeed = `run-${Math.floor(Math.random() * 1e6)}`;
    this.level = 1;
    this.loadLevel(1, true);
    if (this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      this.phase = 'PLAYING';
    }
    this.emitHud();
  }

  public cycleCartridge(): void {
    const order: WaterCartridge[] = [
      'REMIX',
      'PINBALL',
      'RINGS',
      'HOOPS',
      'CLIMB',
      'REEF_RUN',
      'DAILY',
    ];
    const idx = (order.indexOf(this.cartridge) + 1) % order.length;
    this.setCartridge(order[idx]);
  }

  public setTheme(theme: ShellTheme): void {
    this.theme = theme;
    this.emitHud();
  }

  public cycleTheme(): void {
    const order: ShellTheme[] = ['CRYSTAL_ARCADE', 'RETRO_TOYBOX', 'ABYSS_GLOW'];
    const idx = (order.indexOf(this.theme) + 1) % order.length;
    this.theme = order[idx];
    this.emitHud();
  }

  public setSettingsOpen(open: boolean): void {
    this.pausedForSettings = open;
    if (open) {
      this.leftJetKey = false;
      this.rightJetKey = false;
      this.leftJetPointer = false;
      this.rightJetPointer = false;
      this.activePointers.clear();
      this.syncPointerJets();
    }
  }

  public toggleMusic(): void {
    this.audio.setMusicOn(!this.audio.musicOn);
    this.emitHud();
  }

  public toggleSfx(): void {
    this.audio.setSfxOn(!this.audio.sfxOn);
    this.emitHud();
  }

  public setTrack(trackId: string): void {
    this.audio.setTrack(trackId);
    this.emitHud();
  }

  public setLeftJet(active: boolean): void {
    if (active) this.audio.unlock();
    if (active && !this.leftJetKey && this.phase === 'PLAYING') {
      this.onJetTapBurst(true);
    }
    this.leftJetKey = active;
    this.emitHud();
  }

  public setRightJet(active: boolean): void {
    if (active) this.audio.unlock();
    if (active && !this.rightJetKey && this.phase === 'PLAYING') {
      this.onJetTapBurst(false);
    }
    this.rightJetKey = active;
    this.emitHud();
  }

  /**
   * Precision micro-puff impulse on initial tap (great for Ring Toss & fine positioning!),
   * directed along the nozzle's current aim angle while holding smoothly ramps into a full stream!
   */
  private onJetTapBurst(isLeft: boolean): void {
    this.audio.playSfx('jet');
    const nozzleX = isLeft ? LEFT_NOZZLE_X : RIGHT_NOZZLE_X;
    const nozzleY =
      this.board.cameraMode === 'FIXED' ? this.board.tankH - 14 : this.camY + this.layout.viewH - 14;
    const angle = isLeft ? this.leftJetTargetAngle : this.rightJetTargetAngle;
    const dirX = Math.sin(angle);
    const dirY = -Math.cos(angle);

    if (this.board.cameraMode === 'HORIZONTAL_SCROLL') {
      const hero = this.board.pieces.find((p) => p.isHero);
      if (hero) {
        if (this.scrollDragThrust) {
          hero.vx += this.scrollDragThrust.x * 125;
          hero.vy += this.scrollDragThrust.y * 125;
        } else {
          // Twin-thruster underwater tap pulse: Left Jet thrusts UP+RIGHT, Right Jet thrusts UP+LEFT!
          hero.vy -= 115;
          hero.vx += isLeft ? 88 : -88;
        }
        this.spawnJetBubbles(hero.x + (isLeft ? -14 : 14), hero.y + 10, 7, isLeft, angle);
      }
    } else if (this.board.cameraMode === 'VERTICAL_SCROLL') {
      const hero = this.board.pieces.find((p) => p.isHero);
      if (hero) {
        if (this.scrollDragThrust) {
          hero.vx += this.scrollDragThrust.x * 115;
          hero.vy += Math.min(-40, this.scrollDragThrust.y * 135);
        } else {
          hero.vy -= 125;
          hero.vx += isLeft ? 74 : -74;
        }
        this.spawnJetBubbles(hero.x + (isLeft ? -10 : 10), hero.y + 14, 7, isLeft, angle);
      }
    } else {
      this.spawnJetBubbles(nozzleX, nozzleY, 8, isLeft, angle);
      const surfX = clamp(
        nozzleX + Math.tan(angle) * (nozzleY - WATER_SURFACE_Y),
        20,
        this.board.tankW - 20
      );
      this.disturbSurface(surfX, -6);
      // Apply gentle precision micro-puff along the aimed jet cone
      const perpX = Math.cos(angle);
      const perpY = Math.sin(angle);
      for (const p of this.board.pieces) {
        if (p.lockedPocketId !== null || p.seatedPegId !== null) continue;
        const rx = p.x - nozzleX;
        const ry = p.y - nozzleY;
        const along = rx * dirX + ry * dirY;
        const perp = Math.abs(rx * perpX + ry * perpY);
        if (along >= -10 && perp < 115) {
          const factor = (1 - perp / 115) * clamp(1 - along / 640, 0.35, 1);
          const mag = (p.kind === 'RING' ? 92 : 112) * factor;
          p.vx += dirX * mag;
          p.vy += dirY * mag;
        }
      }
    }

    // Scare nearby playful Mini Fish so they dart excitedly!
    for (const c of this.board.creatures) {
      if (c.kind === 'MINI_FISH') {
        const refX =
          this.board.cameraMode === 'FIXED' ? nozzleX : this.camX + this.layout.viewW * 0.5;
        if (Math.abs(c.x - refX) < 180) {
          c.fleeTimer = 0.85;
          c.facing = c.x >= refX ? 1 : -1;
          c.vx = c.facing * 145;
        }
      }
    }
  }

  public triggerSlosh(dir: -1 | 0 | 1 = 0): void {
    this.audio.unlock();
    if (this.phase !== 'PLAYING' || this.sloshCooldown > 0) return;

    const sloshDir = dir !== 0 ? dir : Math.random() < 0.5 ? -1 : 1;
    this.sloshCooldown = 1.0;
    this.sloshImpulseX = sloshDir * 290;
    this.tankTiltVisual = sloshDir * 0.048;
    this.tankShakeTime = 0.22;
    this.tankShakeMag = 5.2;
    this.audio.playSfx('slosh');

    for (let i = 0; i < this.waveV.length; i++) {
      const u = i / (this.waveV.length - 1) - 0.5;
      this.waveV[i] += sloshDir * u * 165;
    }

    for (const p of this.board.pieces) {
      if (p.lockedPocketId !== null || p.seatedPegId !== null) continue;
      p.vx += sloshDir * (145 + Math.random() * 45);
      p.vy -= 55 + Math.random() * 35;
      p.angularVel += sloshDir * 3.2;
    }

    this.spawnCallout(
      this.camX + this.layout.viewW * 0.5,
      this.camY + 86,
      'SLOSH!',
      '#38BDF8'
    );
    this.emitHud();
  }

  // =========================================================================
  // POINTER & FULL-STAGE RESIZE HANDLERS
  // =========================================================================

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect?.();
    this.width = Math.max(320, rect?.width || window.innerWidth || 1280);
    this.height = Math.max(480, rect?.height || window.innerHeight || 720);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    const { viewW, viewH } = this.getDesiredViewSize();

    // MAXIMIZED STAGE AREA: Only slim top HUD (~62px) and minimal bottom margin (~10px)
    // because the molded rubber plunger domes sit right inside the handheld shell bezel!
    const topSafe = this.width < 640 ? 60 : 64;
    const bottomSafe = 10;
    const availW = Math.max(280, this.width - 16);
    const availH = Math.max(360, this.height - topSafe - bottomSafe);

    const totalShellW = viewW + 28;
    const totalShellH = viewH + BEZEL_PLUNGER_H + 24;
    const scale = Math.min(availW / totalShellW, availH / totalShellH);

    const drawW = viewW * scale;
    const drawH = (viewH + BEZEL_PLUNGER_H) * scale;
    const x = (this.width - drawW) * 0.5;
    const y = topSafe + (availH - drawH) * 0.5 + 4 * scale;

    const plungerY = y + (viewH + BEZEL_PLUNGER_H * 0.52) * scale;
    const leftPlungerX = x + viewW * 0.23 * scale;
    const rightPlungerX = x + viewW * 0.77 * scale;
    const sloshBtnX = x + viewW * 0.5 * scale;
    const plungerR = 26 * scale;

    this.layout = {
      x,
      y,
      viewW,
      viewH,
      scale,
      leftPlungerX,
      rightPlungerX,
      sloshBtnX,
      plungerY,
      plungerR,
    };
  };

  private screenToWorld(px: number, py: number): { wx: number; wy: number } {
    const wx = this.camX + (px - this.layout.x) / Math.max(0.01, this.layout.scale);
    const wy = this.camY + (py - this.layout.y) / Math.max(0.01, this.layout.scale);
    return { wx, wy };
  }

  private updatePointerAim(info: ActiveJetPointer): void {
    if (info.side === 'SLOSH') return;
    const isLeft = info.side === 'LEFT';
    const defaultAngle = isLeft ? DEFAULT_LEFT_JET_ANGLE : DEFAULT_RIGHT_JET_ANGLE;
    const { wx, wy } = this.screenToWorld(info.currX, info.currY);
    info.aimWorldX = clamp(wx, 14, this.board.tankW - 14);
    info.aimWorldY = clamp(wy, WATER_SURFACE_Y + 8, this.board.tankH - 18);

    const dxPx = info.currX - info.startX;
    const dyPx = info.currY - info.startY;
    info.dragDist = Math.hypot(dxPx, dyPx);

    if (this.board.cameraMode === 'FIXED') {
      const nozzleX = isLeft ? LEFT_NOZZLE_X : RIGHT_NOZZLE_X;
      const nozzleY = this.board.tankH - 12;

      if (info.origin === 'BEZEL') {
        // Dragging on the molded rubber plunger dome tilts the nozzle like a squishy joystick!
        const sweep = (dxPx / Math.max(42, 68 * this.layout.scale)) * MAX_JET_ANGLE;
        info.aimAngle = clamp(defaultAngle + sweep, -MAX_JET_ANGLE, MAX_JET_ANGLE);
      } else {
        // Inside the tank: point the water stream directly toward the player's finger/cursor!
        // On initial tap (before drag), blend gently so quick taps still feel classic & natural,
        // and as soon as the player drags (>= 10px), lock smoothly onto their exact target!
        const rawAim = Math.atan2(
          info.aimWorldX - nozzleX,
          Math.max(85, nozzleY - info.aimWorldY)
        );
        const clampedDirect = clamp(rawAim, -MAX_JET_ANGLE, MAX_JET_ANGLE);
        const dragBlend = clamp((info.dragDist - 4) / 22, 0.35, 1);
        info.aimAngle = defaultAngle + (clampedDirect - defaultAngle) * dragBlend;
      }
      info.dragVecX = Math.sin(info.aimAngle);
      info.dragVecY = -Math.cos(info.aimAngle);
    } else {
      // Scrolling platformer modes (Vertical Climb / Horizontal Reef Run):
      // Dragging steers the underwater thruster vector directly in the direction of player intent!
      const dragRadius = Math.max(36, 56 * this.layout.scale);
      if (info.dragDist >= 10) {
        const nx = clamp(dxPx / dragRadius, -1, 1);
        const ny = clamp(dyPx / dragRadius, -1, 1);
        const mag = Math.hypot(nx, ny);
        info.dragVecX = mag > 1 ? nx / mag : nx;
        info.dragVecY = mag > 1 ? ny / mag : ny;
        info.aimAngle = clamp(Math.atan2(info.dragVecX, Math.max(0.35, -info.dragVecY)), -MAX_JET_ANGLE, MAX_JET_ANGLE);
      } else {
        info.dragVecX = isLeft ? 0.62 : -0.62;
        info.dragVecY = -0.78;
        info.aimAngle = defaultAngle;
      }
    }
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING' || this.pausedForSettings || this.winDelayTimer > 0) return;
    this.audio.unlock();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events without active pointer capture
    }

    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Check center molded Slosh dimple in the bottom bezel first!
    const dSlosh = Math.hypot(px - this.layout.sloshBtnX, py - this.layout.plungerY);
    if (dSlosh <= this.layout.plungerR * 1.15) {
      this.activePointers.set(e.pointerId, {
        side: 'SLOSH',
        origin: 'BEZEL',
        startX: px,
        startY: py,
        currX: px,
        currY: py,
        downTime: performance.now(),
        dragDist: 0,
        aimAngle: 0,
        aimWorldX: this.board.tankW * 0.5,
        aimWorldY: this.board.tankH * 0.5,
        dragVecX: 0,
        dragVecY: -1,
        sloshTriggered: true,
      });
      this.triggerSlosh(0);
      return;
    }

    const tankBottomScreenY = this.layout.y + this.layout.viewH * this.layout.scale;
    const origin: 'BEZEL' | 'TANK' = py >= tankBottomScreenY - 12 ? 'BEZEL' : 'TANK';

    // Choose nearest jet side (left/right plunger or left/right tank half)
    const centerScreenX = this.layout.x + this.layout.viewW * this.layout.scale * 0.5;
    const side: 'LEFT' | 'RIGHT' = px < centerScreenX ? 'LEFT' : 'RIGHT';

    const info: ActiveJetPointer = {
      side,
      origin,
      startX: px,
      startY: py,
      currX: px,
      currY: py,
      downTime: performance.now(),
      dragDist: 0,
      aimAngle: side === 'LEFT' ? DEFAULT_LEFT_JET_ANGLE : DEFAULT_RIGHT_JET_ANGLE,
      aimWorldX: side === 'LEFT' ? LEFT_NOZZLE_X : RIGHT_NOZZLE_X,
      aimWorldY: this.board.tankH * 0.5,
      dragVecX: 0,
      dragVecY: -1,
      sloshTriggered: false,
    };
    this.updatePointerAim(info);
    this.activePointers.set(e.pointerId, info);
    this.syncPointerJets();
    this.onJetTapBurst(side === 'LEFT');
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const info = this.activePointers.get(e.pointerId);
    if (!info || this.phase !== 'PLAYING') return;

    const rect = this.canvas.getBoundingClientRect();
    info.currX = e.clientX - rect.left;
    info.currY = e.clientY - rect.top;

    if (info.side === 'SLOSH') return;

    this.updatePointerAim(info);
    this.syncPointerJets();

    // Preserve quick high-velocity horizontal flick for Slosh without interfering with smooth aiming drags
    const dtMs = Math.max(1, performance.now() - info.downTime);
    const dx = info.currX - info.startX;
    const dy = info.currY - info.startY;
    if (
      !info.sloshTriggered &&
      info.origin === 'TANK' &&
      dtMs < 135 &&
      Math.abs(dx) > 105 &&
      Math.abs(dx) > Math.abs(dy) * 2.4
    ) {
      info.sloshTriggered = true;
      this.triggerSlosh(dx > 0 ? 1 : -1);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    try {
      if (this.canvas.hasPointerCapture?.(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    this.activePointers.delete(e.pointerId);
    this.syncPointerJets();
  };

  private syncPointerJets(): void {
    let l = false;
    let r = false;
    let lAngle = DEFAULT_LEFT_JET_ANGLE;
    let rAngle = DEFAULT_RIGHT_JET_ANGLE;
    let lAim: { x: number; y: number } | null = null;
    let rAim: { x: number; y: number } | null = null;
    let dragThrustSumX = 0;
    let dragThrustSumY = 0;
    let dragThrustCount = 0;

    this.activePointers.forEach((p) => {
      if (p.side === 'LEFT') {
        l = true;
        lAngle = p.aimAngle;
        if (p.origin === 'TANK' && p.dragDist >= 8) {
          lAim = { x: p.aimWorldX, y: p.aimWorldY };
        }
      } else if (p.side === 'RIGHT') {
        r = true;
        rAngle = p.aimAngle;
        if (p.origin === 'TANK' && p.dragDist >= 8) {
          rAim = { x: p.aimWorldX, y: p.aimWorldY };
        }
      }
      if (p.side !== 'SLOSH' && p.dragDist >= 10) {
        dragThrustSumX += p.dragVecX;
        dragThrustSumY += p.dragVecY;
        dragThrustCount += 1;
      }
    });

    this.leftJetPointer = l;
    this.rightJetPointer = r;
    this.leftJetTargetAngle = l ? lAngle : DEFAULT_LEFT_JET_ANGLE;
    this.rightJetTargetAngle = r ? rAngle : DEFAULT_RIGHT_JET_ANGLE;
    this.leftAimPoint = lAim;
    this.rightAimPoint = rAim;
    if (dragThrustCount > 0) {
      const avgX = dragThrustSumX / dragThrustCount;
      const avgY = dragThrustSumY / dragThrustCount;
      this.scrollDragThrust = { x: avgX, y: avgY };
    } else {
      this.scrollDragThrust = null;
    }
  }

  private isLeftJetOn(): boolean {
    return this.leftJetKey || this.leftJetPointer;
  }

  private isRightJetOn(): boolean {
    return this.rightJetKey || this.rightJetPointer;
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(0.033, Math.max(0.001, rawDt));

    if (!this.pausedForSettings) {
      this.update(dt);
    }
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  public update(rawDt: number): void {
    // Cinematic slow-motion coast right as the winning shot locks in!
    const isWinCoast = this.winDelayTimer > 0;
    const dt = isWinCoast ? rawDt * 0.35 : rawDt;
    this.elapsed += dt;

    if (isWinCoast) {
      this.winDelayTimer -= rawDt;
      if (this.winDelayTimer <= 0) {
        this.finalizeLevelComplete();
      }
    } else if (this.phase === 'PLAYING') {
      this.levelTimeSec += dt;
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);

      // Soft countdown warning ticks on final 5 seconds
      const ceilSec = Math.ceil(this.timeRemainingSec);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < this.lastTickSec) {
        this.lastTickSec = ceilSec;
        this.audio.playSfx('tick');
      }

      if (this.timeRemainingSec <= 0) {
        this.triggerGameOver('TIME_UP');
        return;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }

    if (this.sloshCooldown > 0) {
      this.sloshCooldown = Math.max(0, this.sloshCooldown - rawDt);
    }
    this.sloshImpulseX *= Math.exp(-5.5 * dt);
    this.tankTiltVisual *= Math.exp(-6.2 * dt);
    if (this.tankShakeTime > 0) {
      this.tankShakeTime = Math.max(0, this.tankShakeTime - rawDt);
    }

    // Attract-mode gentle bubbles when on START screen
    let leftActive = this.isLeftJetOn();
    let rightActive = this.isRightJetOn();
    if (this.phase === 'START') {
      const cycle = this.elapsed % 3.6;
      leftActive = cycle > 0.4 && cycle < 1.15;
      rightActive = cycle > 2.0 && cycle < 2.75;
    } else if (this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER' || isWinCoast) {
      leftActive = false;
      rightActive = false;
    }

    // Smooth tap-vs-hold power ramp + responsive directional nozzle swivel!
    this.leftHoldSec = leftActive ? this.leftHoldSec + dt : 0;
    this.rightHoldSec = rightActive ? this.rightHoldSec + dt : 0;
    const leftTarget = leftActive ? clamp(0.55 + this.leftHoldSec * 2.2, 0.55, 1.0) : 0;
    const rightTarget = rightActive ? clamp(0.55 + this.rightHoldSec * 2.2, 0.55, 1.0) : 0;
    this.leftJetPower += (leftTarget - this.leftJetPower) * Math.min(1, dt * 16);
    this.rightJetPower += (rightTarget - this.rightJetPower) * Math.min(1, dt * 16);

    const leftSwivelRate = this.leftJetPointer ? 20 : 7;
    const rightSwivelRate = this.rightJetPointer ? 20 : 7;
    this.leftJetAngle += (this.leftJetTargetAngle - this.leftJetAngle) * Math.min(1, dt * leftSwivelRate);
    this.rightJetAngle += (this.rightJetTargetAngle - this.rightJetAngle) * Math.min(1, dt * rightSwivelRate);

    if (leftActive && Math.random() < 0.7) {
      this.emitActiveJetBubbles(true);
      if (Math.random() < 0.14 && this.phase === 'PLAYING') this.audio.playSfx('jet');
    }
    if (rightActive && Math.random() < 0.7) {
      this.emitActiveJetBubbles(false);
      if (Math.random() < 0.14 && this.phase === 'PLAYING') this.audio.playSfx('jet');
    }

    this.updateSurfaceWaves(dt);

    // Sub-step physics (2 substeps per frame for rock-solid collisions)
    const subDt = dt * 0.5;
    for (let s = 0; s < 2; s++) {
      this.stepMechanisms(subDt, leftActive, rightActive);
      this.stepCreaturesAndHazards(subDt);
      this.stepPieces(subDt, leftActive, rightActive);
      this.resolvePieceToPieceCollisions();
    }

    this.updateAlignmentSightlines(dt);
    this.updateScrollingCamera(dt);
    if (!isWinCoast) {
      this.updateGoalAndVictory();
    }
    this.updateVfx(rawDt);

    if (this.phase === 'PLAYING' && this.elapsed - this.lastHudPush > 0.085) {
      this.lastHudPush = this.elapsed;
      this.emitHud();
    }
  }

  private emitActiveJetBubbles(isLeft: boolean): void {
    const angle = isLeft ? this.leftJetAngle : this.rightJetAngle;
    if (this.board.cameraMode === 'FIXED') {
      this.spawnJetBubbles(
        isLeft ? LEFT_NOZZLE_X : RIGHT_NOZZLE_X,
        this.board.tankH - 12,
        2,
        isLeft,
        angle
      );
      return;
    }
    const hero = this.board.pieces.find((p) => p.isHero);
    if (hero) {
      const tx = this.scrollDragThrust ? -this.scrollDragThrust.x : isLeft ? -0.6 : 0.6;
      const ty = this.scrollDragThrust ? -this.scrollDragThrust.y : 0.8;
      const bx = hero.x + tx * 14;
      const by = hero.y + ty * 14;
      this.bubbles.push({
        x: bx + (Math.random() - 0.5) * 6,
        y: by + (Math.random() - 0.5) * 6,
        vx: tx * (75 + Math.random() * 45) + (Math.random() - 0.5) * 30,
        vy: ty * (75 + Math.random() * 55) + (Math.random() - 0.5) * 20,
        r: 2 + Math.random() * 3.8,
        life: 0.9,
        decay: 0.95,
      });
    }
  }

  private updateScrollingCamera(dt: number): void {
    const hero = this.board.pieces.find((p) => p.isHero);
    if (!hero) {
      this.camX = 0;
      this.camY = 0;
      return;
    }

    if (this.board.cameraMode === 'VERTICAL_SCROLL') {
      const targetY = clamp(
        hero.y - this.layout.viewH * 0.52,
        0,
        Math.max(0, this.board.tankH - this.layout.viewH)
      );
      this.camY += (targetY - this.camY) * Math.min(1, dt * 6.5);
      this.camX = 0;
    } else if (this.board.cameraMode === 'HORIZONTAL_SCROLL') {
      const lookAhead = clamp(hero.vx * 0.25, -40, 85);
      const targetX = clamp(
        hero.x + lookAhead - this.layout.viewW * 0.44,
        0,
        Math.max(0, this.board.tankW - this.layout.viewW)
      );
      this.camX += (targetX - this.camX) * Math.min(1, dt * 6.0);
      this.camY = 0;
    }
  }

  private disturbSurface(worldX: number, impulse: number): void {
    const idx = clamp(
      Math.round((worldX / this.board.tankW) * (this.waveV.length - 1)),
      0,
      this.waveV.length - 1
    );
    this.waveV[idx] += impulse * 12;
  }

  private updateSurfaceWaves(dt: number): void {
    const n = this.waveY.length;
    const k = 34;
    const damp = 2.6;
    const spread = 22;

    for (let i = 0; i < n; i++) {
      const target = Math.sin(this.elapsed * 2.1 + i * 0.55) * 1.4;
      const force = -k * (this.waveY[i] - target) - damp * this.waveV[i];
      this.waveV[i] += force * dt;
    }
    for (let i = 0; i < n; i++) {
      if (i > 0) this.waveV[i] += (this.waveY[i - 1] - this.waveY[i]) * spread * dt;
      if (i < n - 1) this.waveV[i] += (this.waveY[i + 1] - this.waveY[i]) * spread * dt;
    }
    for (let i = 0; i < n; i++) {
      this.waveY[i] = clamp(this.waveY[i] + this.waveV[i] * dt, -14, 14);
    }
  }

  private floorYAt(x: number): number {
    if (this.board.cameraMode === 'HORIZONTAL_SCROLL') {
      // Gentle sandy reef floor contour for horizontal side-scroller!
      return this.board.tankH - 16 - Math.sin(x * 0.015) * 8;
    }
    const centerMound = 20 * Math.exp(-Math.pow((x - this.board.tankW * 0.5) / 76, 2));
    const leftEdgeSlope = x < 68 ? (68 - x) * 0.42 : 0;
    const rightEdgeSlope = x > this.board.tankW - 68 ? (x - (this.board.tankW - 68)) * 0.42 : 0;
    return this.board.tankH - 12 - centerMound - leftEdgeSlope - rightEdgeSlope;
  }

  // =========================================================================
  // MECHANISMS, AQUATIC CREATURES & HAZARDS UPDATE
  // =========================================================================

  private stepMechanisms(dt: number, leftJet: boolean, rightJet: boolean): void {
    const b = this.board;

    for (const peg of b.pegs) {
      if (peg.moveAmp > 0) peg.x = peg.baseX + Math.sin(this.elapsed * peg.moveSpeed) * peg.moveAmp;
      if (peg.pulse > 0) peg.pulse = Math.max(0, peg.pulse - dt * 2.5);
    }
    for (const hoop of b.hoops) {
      if (hoop.moveAmp > 0) {
        hoop.x = hoop.baseX + Math.sin(this.elapsed * hoop.moveSpeed) * hoop.moveAmp;
      }
      if (hoop.pulse > 0) hoop.pulse = Math.max(0, hoop.pulse - dt * 2.4);
      hoop.netWave *= Math.exp(-5.5 * dt);
    }
    for (const bmp of b.bumpers) {
      if (bmp.pulse > 0) bmp.pulse = Math.max(0, bmp.pulse - dt * 3.6);
    }
    for (const pkt of b.pockets) {
      if (pkt.pulse > 0) pkt.pulse = Math.max(0, pkt.pulse - dt * 2.4);
    }
    for (const cur of b.currents) {
      cur.phase += dt * cur.dir * 3.8;
    }

    for (const wh of b.wheels) {
      const ny = b.tankH - 12;
      if (leftJet) {
        const dirX = Math.sin(this.leftJetAngle);
        const dirY = -Math.cos(this.leftJetAngle);
        const rx = wh.x - LEFT_NOZZLE_X;
        const ry = wh.y - ny;
        const along = rx * dirX + ry * dirY;
        const perp = rx * Math.cos(this.leftJetAngle) + ry * Math.sin(this.leftJetAngle);
        if (along > 0 && Math.abs(perp) < 150) {
          wh.angularVel += (perp >= 0 ? 4.8 : -4.8) * dt;
        }
      }
      if (rightJet) {
        const dirX = Math.sin(this.rightJetAngle);
        const dirY = -Math.cos(this.rightJetAngle);
        const rx = wh.x - RIGHT_NOZZLE_X;
        const ry = wh.y - ny;
        const along = rx * dirX + ry * dirY;
        const perp = rx * Math.cos(this.rightJetAngle) + ry * Math.sin(this.rightJetAngle);
        if (along > 0 && Math.abs(perp) < 150) {
          wh.angularVel += (perp >= 0 ? 4.8 : -4.8) * dt;
        }
      }
      const baseSpin = 0.65;
      wh.angularVel += (Math.sign(wh.angularVel || 1) * baseSpin - wh.angularVel) * dt * 0.6;
      wh.angularVel = clamp(wh.angularVel, -7.5, 7.5);
      wh.angle += wh.angularVel * dt;
    }

    for (const ss of b.seesaws) {
      ss.angularVel += -ss.angle * 5.2 * dt;
      ss.angularVel *= Math.exp(-2.8 * dt);
      ss.angle = clamp(ss.angle + ss.angularVel * dt, -0.44, 0.44);
    }

    for (const fl of b.flaps) {
      fl.openAngle *= Math.exp(-7.5 * dt);
      if (fl.openAngle < 0.01) fl.openAngle = 0;
    }

    // Pressure Switches -> Sluice Gates
    for (const sw of b.switches) {
      let touching = false;
      for (const p of b.pieces) {
        if (
          Math.abs(p.x - sw.x) < sw.w * 0.58 + p.r * 0.4 &&
          p.y + p.r >= sw.y - 10 &&
          p.y - p.r <= sw.y + 14
        ) {
          touching = true;
          break;
        }
      }
      sw.pressed = touching || sw.latched;
      if (touching && !sw.latched) {
        sw.holdTime += dt;
        if (sw.holdTime >= 0.03) {
          sw.latched = true;
          const gate = b.gates.find((g) => g.id === sw.linkedGateId);
          if (gate && !gate.isOpen) {
            gate.isOpen = true;
            if (this.phase === 'PLAYING') {
              this.audio.playSfx('switch');
              this.score += 200;
              this.checkBestScore();
              this.spawnRipple(sw.x, sw.y, '#FBBF24', 44);
              const gx = (gate.x1 + gate.x2) * 0.5;
              const gy = (gate.y1 + gate.y2) * 0.5;
              this.spawnRipple(gx, gy, '#34D399', 60);
              this.spawnCallout(gx, gy - 16, 'GATE OPEN!', '#34D399', '+200');
              this.emitHud();
            }
          }
        }
      } else if (!touching && !sw.latched) {
        sw.holdTime = Math.max(0, sw.holdTime - dt * 1.5);
      }
    }

    for (const g of b.gates) {
      const target = g.isOpen ? 1 : 0;
      g.openProgress += (target - g.openProgress) * Math.min(1, dt * 6.5);
    }

    for (const bn of b.bonuses) {
      if (bn.collected) continue;
      bn.phase += dt * 2.8;
      bn.y = bn.baseY + Math.sin(bn.phase) * 5.5;
    }
  }

  private stepCreaturesAndHazards(dt: number): void {
    const b = this.board;

    for (const c of b.creatures) {
      c.phase += dt * 2.6;
      if (c.bounceAnim > 0) c.bounceAnim = Math.max(0, c.bounceAnim - dt * 3.8);
      if (c.fleeTimer > 0) c.fleeTimer = Math.max(0, c.fleeTimer - dt);

      if (c.kind === 'MINI_FISH') {
        const cruise = c.fleeTimer > 0 ? 135 : 46;
        c.vx += (c.facing * cruise - c.vx) * Math.min(1, dt * 3.5);
        c.x += c.vx * dt;
        c.y = c.baseY + Math.sin(c.phase * 1.4) * 14;
        if (c.x < c.patrolMinX) {
          c.x = c.patrolMinX;
          c.facing = 1;
        } else if (c.x > c.patrolMaxX) {
          c.x = c.patrolMaxX;
          c.facing = -1;
        }
      } else if (c.kind === 'PUFFER') {
        // Rhythmic inflation cycle: calm small fish <-> puffed bouncy living bumper!
        c.inflate = 0.5 + 0.5 * Math.sin(c.phase * 0.75);
        const speed = 22 * (1 - c.inflate * 0.65);
        c.x += c.facing * speed * dt;
        c.y = c.baseY + Math.sin(c.phase * 1.1) * 8;
        if (c.x < c.patrolMinX) {
          c.x = c.patrolMinX;
          c.facing = 1;
        } else if (c.x > c.patrolMaxX) {
          c.x = c.patrolMaxX;
          c.facing = -1;
        }
      } else if (c.kind === 'JELLY') {
        c.y = c.baseY + Math.sin(c.phase * 1.05) * 16;
        c.x = c.baseX + Math.sin(c.phase * 0.45) * 18;
      } else if (c.kind === 'CRAB') {
        c.x += c.facing * 42 * dt;
        if (c.x < c.patrolMinX) {
          c.x = c.patrolMinX;
          c.facing = 1;
        } else if (c.x > c.patrolMaxX) {
          c.x = c.patrolMaxX;
          c.facing = -1;
        }
      }
    }

    for (const h of b.hazards) {
      h.phase += dt * 3.2;
      if (h.pulse > 0) h.pulse = Math.max(0, h.pulse - dt * 3.0);
    }
  }

  private updateAlignmentSightlines(dt: number): void {
    const b = this.board;
    const freePieces = b.pieces.filter((p) => p.lockedPocketId === null && p.seatedPegId === null);

    for (const pkt of b.pockets) {
      const aligned =
        pkt.filledByPieceId === null &&
        freePieces.some(
          (p) => Math.abs(p.x - pkt.x) < pkt.w * 0.55 && p.y < pkt.y && pkt.y - p.y < 140
        );
      pkt.alignGlow += ((aligned ? 1 : 0) - pkt.alignGlow) * Math.min(1, dt * 10);
    }

    for (const peg of b.pegs) {
      const tipX = peg.x + Math.sin(peg.angle) * (peg.baseY - peg.tipY);
      const aligned =
        peg.stackedPieceIds.length < 5 &&
        freePieces.some(
          (p) =>
            p.kind === 'RING' &&
            Math.abs(p.x - tipX) < 34 &&
            p.y < peg.tipY + 12 &&
            peg.tipY - p.y < 120
        );
      peg.alignGlow += ((aligned ? 1 : 0) - peg.alignGlow) * Math.min(1, dt * 10);
    }

    for (const hoop of b.hoops) {
      const aligned = freePieces.some(
        (p) =>
          Math.abs(p.x - hoop.x) < hoop.rimWidth * 0.48 &&
          p.y < hoop.y &&
          hoop.y - p.y < 130
      );
      hoop.alignGlow += ((aligned ? 1 : 0) - hoop.alignGlow) * Math.min(1, dt * 10);
    }
  }

  // =========================================================================
  // PIECE BUOYANCY, HYDRO-JETS, CREATURES & HAZARDS COLLISIONS
  // =========================================================================

  private applyFixedJetForce(
    piece: WaterPiece,
    nozzleX: number,
    isLeft: boolean,
    power: number,
    angle: number,
    dt: number
  ): void {
    const nozzleY = this.board.tankH - 12;
    const dirX = Math.sin(angle);
    const dirY = -Math.cos(angle);
    const perpX = Math.cos(angle);
    const perpY = Math.sin(angle);

    const rx = piece.x - nozzleX;
    const ry = piece.y - nozzleY;
    const along = rx * dirX + ry * dirY;
    if (along < -14 || along > 660) return;

    const perp = rx * perpX + ry * perpY;
    const absPerp = Math.abs(perp);
    const progress = clamp(along / (this.board.tankH - WATER_SURFACE_Y), 0, 1);
    const coneHalfWidth = 68 + progress * 144;

    if (absPerp < coneHalfWidth) {
      const radialFalloff = Math.pow(1 - absPerp / coneHalfWidth, 1.05);
      const heightFalloff = 1.12 - progress * 0.18;
      const strength = radialFalloff * heightFalloff * power;

      const jetAccel = piece.kind === 'RING' ? 1280 : 1520;
      piece.vx += dirX * jetAccel * strength * dt;
      piece.vy += dirY * jetAccel * strength * dt;

      // Subtle natural turbulent cone spread perpendicular to the aimed jet axis
      const spread = (perp / Math.max(24, coneHalfWidth)) * 88;
      piece.vx += perpX * spread * strength * dt;
      piece.vy += perpY * spread * strength * dt;

      const spinSign = Math.abs(angle) > 0.08 ? Math.sign(angle) : isLeft ? 1 : -1;
      piece.angularVel += (spinSign * 5.2 + (perp / Math.max(24, coneHalfWidth)) * 3.5) * strength * dt;

      // Water surface deflection carries pieces sideways along the aimed stream near the top
      if (piece.y < WATER_SURFACE_Y + 95) {
        const surfPushDir = Math.abs(dirX) > 0.06 ? Math.sign(dirX) : isLeft ? 1 : -1;
        piece.vx += surfPushDir * (175 + Math.abs(dirX) * 140) * power * dt;
      }
    }
  }

  private stepPieces(dt: number, leftJet: boolean, rightJet: boolean): void {
    const b = this.board;

    for (const p of b.pieces) {
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3);
      if (p.hoopCooldown > 0) p.hoopCooldown = Math.max(0, p.hoopCooldown - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      // 1) Locked inside a Scoring Pocket / Vault
      if (p.lockedPocketId !== null) {
        const pkt = b.pockets.find((k) => k.id === p.lockedPocketId);
        if (pkt) {
          p.x += (pkt.x - p.x) * Math.min(1, dt * 14);
          p.y += (pkt.y + 4 - p.y) * Math.min(1, dt * 14);
          p.vx = 0;
          p.vy = 0;
          p.angularVel *= 0.85;
        }
        continue;
      }

      // 2) Threaded onto a Ring Peg
      if (p.seatedPegId !== null) {
        const peg = b.pegs.find((g) => g.id === p.seatedPegId);
        if (peg) {
          const stackIdx = Math.max(0, peg.stackedPieceIds.indexOf(p.id));
          const targetY = peg.baseY - 12 - stackIdx * 13;
          const frac = clamp((peg.baseY - targetY) / Math.max(1, peg.baseY - peg.tipY), 0, 1);
          const targetX = peg.x + Math.sin(peg.angle) * (peg.baseY - peg.tipY) * frac;
          p.x += (targetX - p.x) * Math.min(1, dt * 14);
          p.y += (targetY - p.y) * Math.min(1, dt * 14);
          p.angle += (peg.angle - p.angle) * Math.min(1, dt * 10);
          p.vx = 0;
          p.vy = 0;
        }
        continue;
      }

      p.prevX = p.x;
      p.prevY = p.y;

      const gravity = 172 * p.gravityScale;
      p.vy += gravity * dt;

      if (p.kind === 'RING' && p.vy > 15) {
        p.vx += Math.sin(this.elapsed * 4.2 + p.id * 1.9) * 34 * dt;
      }

      // --- HYDRO-JET THRUST (Aimed Tank Plumes OR Directional Platformer Thrusters!) ---
      if (b.cameraMode === 'FIXED') {
        if (this.leftJetPower > 0.04) {
          this.applyFixedJetForce(p, LEFT_NOZZLE_X, true, this.leftJetPower, this.leftJetAngle, dt);
        }
        if (this.rightJetPower > 0.04) {
          this.applyFixedJetForce(
            p,
            RIGHT_NOZZLE_X,
            false,
            this.rightJetPower,
            this.rightJetAngle,
            dt
          );
        }
      } else if (p.isHero) {
        const combinedPower = Math.max(this.leftJetPower, this.rightJetPower);
        if (this.scrollDragThrust && combinedPower > 0.04) {
          // Direct drag-to-steer underwater thruster vectoring!
          const thrustMag = b.cameraMode === 'VERTICAL_SCROLL' ? 760 : 660;
          p.vx += this.scrollDragThrust.x * thrustMag * combinedPower * dt;
          p.vy += this.scrollDragThrust.y * thrustMag * combinedPower * dt;
        } else {
          // Classic Twin-Jet Steering (keyboard A/D or quick taps without dragging)
          const lift = b.cameraMode === 'VERTICAL_SCROLL' ? 680 : 540;
          const steer = b.cameraMode === 'HORIZONTAL_SCROLL' ? 430 : 350;
          if (this.leftJetPower > 0.04) {
            p.vy -= lift * this.leftJetPower * dt;
            p.vx += steer * this.leftJetPower * dt;
          }
          if (this.rightJetPower > 0.04) {
            p.vy -= lift * this.rightJetPower * dt;
            p.vx -= steer * this.rightJetPower * dt;
          }
        }
        // Subtle nose tilt following velocity for Mini-Sub feel
        if (p.kind === 'SUB') {
          const targetAng = clamp(p.vx * 0.0014, -0.35, 0.35);
          p.angle += (targetAng - p.angle) * Math.min(1, dt * 8);
        }
      }

      if (Math.abs(this.sloshImpulseX) > 4) {
        p.vx += this.sloshImpulseX * dt * 0.9;
      }

      for (const cur of b.currents) {
        if (
          p.x >= cur.x &&
          p.x <= cur.x + cur.w &&
          p.y >= cur.y - cur.h * 0.5 &&
          p.y <= cur.y + cur.h * 0.5
        ) {
          p.vx += cur.dir * cur.strength * dt * 2.1;
          p.vy *= Math.exp(-1.2 * dt);
        }
      }

      const dragX = p.kind === 'RING' ? 1.85 : 1.48;
      const dragY = p.kind === 'RING' ? 1.65 : 1.32;
      p.vx *= Math.exp(-dragX * dt);
      p.vy *= Math.exp(-dragY * dt);
      p.angularVel *= Math.exp(-2.4 * dt);

      const spd = Math.hypot(p.vx, p.vy);
      const maxSpd = 540;
      if (spd > maxSpd) {
        const s = maxSpd / spd;
        p.vx *= s;
        p.vy *= s;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind !== 'SUB') {
        p.angle += p.angularVel * dt;
      }

      if (spd > 170 && Math.random() < 0.35) {
        p.trail.push({ x: p.x, y: p.y, alpha: 0.55 });
        if (p.trail.length > 9) p.trail.shift();
      }
      for (let t = p.trail.length - 1; t >= 0; t--) {
        p.trail[t].alpha -= dt * 2.8;
        if (p.trail[t].alpha <= 0) p.trail.splice(t, 1);
      }

      // --- TANK BOUNDARIES ---
      if (p.x - p.r < 12) {
        p.x = 12 + p.r;
        p.vx = Math.abs(p.vx) * 0.58;
      } else if (p.x + p.r > b.tankW - 12) {
        p.x = b.tankW - 12 - p.r;
        p.vx = -Math.abs(p.vx) * 0.58;
      }

      if (p.y - p.r < WATER_SURFACE_Y) {
        if (p.vy < -60) this.disturbSurface(p.x, clamp(p.vy * 0.04, -10, -2));
        p.y = WATER_SURFACE_Y + p.r;
        p.vy = Math.abs(p.vy) * 0.42;
      }

      const fy = this.floorYAt(p.x);
      if (p.y + p.r > fy) {
        p.y = fy - p.r;
        if (p.vy > 0) p.vy = -p.vy * 0.32;
        const fL = this.floorYAt(p.x - 4);
        const fR = this.floorYAt(p.x + 4);
        const slope = (fR - fL) / 8;
        p.vx += slope * 210 * dt;
      }

      // --- SOLID LEDGES ---
      for (const ledge of b.ledges) {
        this.collidePieceWithSegment(p, ledge.x1, ledge.y1, ledge.x2, ledge.y2, ledge.thickness * 0.5, 0.48);
      }

      // --- SLUICE GATES (Horizontal OR Vertical Airlock Doors!) ---
      for (const gate of b.gates) {
        if (gate.openProgress < 0.72) {
          if (gate.vertical) {
            const halfH = (gate.y2 - gate.y1) * 0.5 * (1 - gate.openProgress);
            this.collidePieceWithSegment(p, gate.x1, gate.y1, gate.x1, gate.y1 + halfH, 6, 0.52);
            this.collidePieceWithSegment(p, gate.x1, gate.y2 - halfH, gate.x1, gate.y2, 6, 0.52);
          } else {
            const halfSpan = (gate.x2 - gate.x1) * 0.5 * (1 - gate.openProgress);
            this.collidePieceWithSegment(p, gate.x1, gate.y1, gate.x1 + halfSpan, gate.y2, 5, 0.52);
            this.collidePieceWithSegment(p, gate.x2 - halfSpan, gate.y1, gate.x2, gate.y2, 5, 0.52);
          }
        }
      }

      // --- ONE-WAY ACRYLIC TRAPDOORS ---
      for (const fl of b.flaps) {
        const withinX = p.x >= fl.xLeft - p.r * 0.4 && p.x <= fl.xRight + p.r * 0.4;
        if (!withinX) continue;
        if (p.vy < -14 && p.y > fl.y - p.r && p.y - p.r < fl.y + 10) {
          if (fl.openAngle < 0.2 && this.phase === 'PLAYING') this.audio.playSfx('flap');
          fl.openAngle = Math.max(fl.openAngle, 0.92);
          continue;
        }
        if (fl.openAngle < 0.35 && p.prevY + p.r <= fl.y + 10 && p.y + p.r >= fl.y - 2 && p.vy >= -8) {
          p.y = fl.y - p.r - 2;
          p.vy = Math.min(0, -p.vy * 0.24);
        }
      }

      // --- LIVING AQUATIC CREATURES ---
      for (const c of b.creatures) {
        const effR =
          c.kind === 'PUFFER'
            ? c.r * (0.78 + c.inflate * 0.62)
            : c.r;
        const dx = p.x - c.x;
        const dy = p.y - c.y;
        const dist = Math.hypot(dx, dy);
        const minDist = p.r + effR;
        if (dist >= minDist || dist < 1e-4) continue;

        const nx = dx / dist;
        const ny = dy / dist;

        if (c.kind === 'MINI_FISH') {
          // Gentle playful fish nudge!
          p.vx += (c.vx * 0.45 + nx * 65);
          p.vy += ny * 45 - 20;
          c.fleeTimer = 0.7;
          c.facing = dx > 0 ? -1 : 1;
        } else if (c.kind === 'PUFFER') {
          p.x = c.x + nx * (minDist + 1);
          p.y = c.y + ny * (minDist + 1);
          const puffed = c.inflate >= 0.45;
          const kick = puffed ? 310 : 140;
          p.vx = nx * kick;
          p.vy = ny * kick - (puffed ? 50 : 20);
          c.bounceAnim = 1;
          if (puffed && this.phase === 'PLAYING') {
            this.score += 60;
            this.checkBestScore();
            this.audio.playSfx('jelly');
            this.spawnRipple(c.x, c.y, '#FBBF24', effR + 24);
            this.spawnCallout(c.x, c.y - effR - 8, 'PUFF BOING!', '#FBBF24', '+60');
          }
        } else if (c.kind === 'JELLY') {
          // Living underwater trampoline! Launches high upward!
          p.x = c.x + nx * (minDist + 1);
          p.y = c.y + ny * (minDist + 1);
          p.vy = -395;
          p.vx += nx * 125;
          p.flash = 1;
          c.bounceAnim = 1;
          if (this.phase === 'PLAYING') {
            this.score += 50;
            this.checkBestScore();
            this.audio.playSfx('jelly');
            this.spawnRipple(c.x, c.y, c.color, c.r + 28);
            this.spawnCallout(c.x, c.y - c.r - 10, 'JELLY LIFT!', c.accent, '+50');
          }
        } else if (c.kind === 'CRAB') {
          p.x = c.x + nx * (minDist + 1);
          p.y = c.y + ny * (minDist + 1);
          c.bounceAnim = 1;
          if (p.isHero && p.invulnTimer <= 0 && this.phase === 'PLAYING') {
            this.handleHazardDamage(p, c.x, c.y, 'PINCHED!');
          } else {
            // Flicks regular arcade balls off the ledge mischievously!
            p.vx = (dx >= 0 ? 1 : -1) * 235;
            p.vy = -175;
            if (this.phase === 'PLAYING') {
              this.audio.playSfx('flap');
              this.spawnCallout(c.x, c.y - 22, 'SNIP!', '#FB7185');
            }
          }
        }
      }

      // --- HAZARDS (Spiky Sea Urchins & Swirling Drain Vents) ---
      for (const hz of b.hazards) {
        const dx = p.x - hz.x;
        const dy = p.y - hz.y;
        const dist = Math.hypot(dx, dy);

        // Drain vents gently pull nearby balls toward the vortex!
        if (hz.kind === 'DRAIN' && dist < hz.r * 3.4 && dist > 1) {
          const pull = (1 - dist / (hz.r * 3.4)) * 220;
          p.vx -= (dx / dist) * pull * dt;
          p.vy -= (dy / dist) * pull * dt;
        }

        if (dist < p.r + hz.r * 0.88 && p.invulnTimer <= 0 && this.phase === 'PLAYING') {
          hz.pulse = 1;
          this.handleHazardDamage(p, hz.x, hz.y, hz.kind === 'DRAIN' ? 'DRAINED!' : 'SPIKED!', hz);
        }
      }

      // --- PINBALL BUMPERS ---
      for (const bmp of b.bumpers) {
        const dx = p.x - bmp.x;
        const dy = p.y - bmp.y;
        const dist = Math.hypot(dx, dy);
        const minDist = p.r + bmp.r;
        if (dist < minDist && dist > 1e-4) {
          const nx = dx / dist;
          const ny = dy / dist;
          p.x = bmp.x + nx * (minDist + 0.5);
          p.y = bmp.y + ny * (minDist + 0.5);
          const kickSpd = Math.max(255, Math.hypot(p.vx, p.vy) * 1.15);
          p.vx = nx * kickSpd;
          p.vy = ny * kickSpd - 28;
          p.flash = 1;
          bmp.pulse = 1;

          if (this.phase === 'PLAYING') {
            this.comboCount = Math.min(12, this.comboCount + 1);
            this.comboTimer = 2.6;
            const pts = bmp.points * Math.min(4, Math.max(1, Math.ceil(this.comboCount / 2)));
            this.score += pts;
            this.checkBestScore();
            this.audio.playSfx('bumper', this.comboCount);
            this.spawnRipple(bmp.x, bmp.y, bmp.color, bmp.r + 24);
            this.spawnCallout(bmp.x, bmp.y - bmp.r - 8, `+${pts}`, bmp.color);
          }
        }
      }

      // --- SPINNING WATERWHEELS ---
      for (const wh of b.wheels) {
        const dHub = Math.hypot(p.x - wh.x, p.y - wh.y);
        if (dHub > wh.r + p.r + 8) continue;

        if (dHub < p.r + 10 && dHub > 1e-4) {
          const nx = (p.x - wh.x) / dHub;
          const ny = (p.y - wh.y) / dHub;
          p.x = wh.x + nx * (p.r + 10.5);
          p.y = wh.y + ny * (p.r + 10.5);
          p.vx += nx * 80;
          p.vy += ny * 80;
        }

        for (let k = 0; k < 4; k++) {
          const a = wh.angle + (k * Math.PI) / 2;
          const bx2 = wh.x + Math.cos(a) * wh.r;
          const by2 = wh.y + Math.sin(a) * wh.r;
          const hit = distToSegment(p.x, p.y, wh.x, wh.y, bx2, by2);
          const minD = p.r + 4.5;
          if (hit.dist < minD && hit.dist > 1e-4) {
            const nx = (p.x - hit.cx) / hit.dist;
            const ny = (p.y - hit.cy) / hit.dist;
            p.x = hit.cx + nx * (minD + 0.5);
            p.y = hit.cy + ny * (minD + 0.5);
            const rad = hit.t * wh.r;
            const tx = -Math.sin(a);
            const ty = Math.cos(a);
            p.vx = p.vx * 0.45 + tx * wh.angularVel * rad * 1.15 + nx * 65;
            p.vy = p.vy * 0.45 + ty * wh.angularVel * rad * 1.15 + ny * 65;
            wh.angularVel += (tx * p.vx + ty * p.vy) * 0.004;
          }
        }
      }

      // --- BALANCED AQUA SEESAWS ---
      for (const ss of b.seesaws) {
        const cos = Math.cos(ss.angle);
        const sin = Math.sin(ss.angle);
        const x1 = ss.x - cos * ss.halfLen;
        const y1 = ss.y - sin * ss.halfLen;
        const x2 = ss.x + cos * ss.halfLen;
        const y2 = ss.y + sin * ss.halfLen;
        const hit = distToSegment(p.x, p.y, x1, y1, x2, y2);
        const minD = p.r + 5;
        if (hit.dist < minD && hit.dist > 1e-4) {
          const nx = (p.x - hit.cx) / hit.dist;
          const ny = (p.y - hit.cy) / hit.dist;
          p.x = hit.cx + nx * (minD + 0.5);
          p.y = hit.cy + ny * (minD + 0.5);
          const vn = p.vx * nx + p.vy * ny;
          if (vn < 0) {
            p.vx -= nx * vn * 1.45;
            p.vy -= ny * vn * 1.45;
          }
          const lever = (hit.t - 0.5) * 2;
          ss.angularVel += lever * 2.2 * dt * 60 * 0.14;
        }
      }

      // --- SCORING POCKETS & CROWN/AIRLOCK VAULTS ---
      for (const pkt of b.pockets) {
        const halfW = pkt.w * 0.5;
        const topY = pkt.y - pkt.h * 0.45;
        const botY = pkt.y + pkt.h * 0.5;
        this.collidePieceWithSegment(p, pkt.x - halfW, topY, pkt.x - halfW + 4, botY, 2.2, 0.35);
        this.collidePieceWithSegment(p, pkt.x + halfW, topY, pkt.x + halfW - 4, botY, 2.2, 0.35);
        this.collidePieceWithSegment(p, pkt.x - halfW + 4, botY, pkt.x + halfW - 4, botY, 2.5, 0.25);

        if (
          pkt.filledByPieceId === null &&
          Math.abs(p.x - pkt.x) < halfW + 8 &&
          p.y >= topY - 22 &&
          p.y <= topY + 12 &&
          p.vy > -50
        ) {
          p.vx += (pkt.x - p.x) * 4.8 * dt;
        }

        const allowSideDock = pkt.isVault && b.cameraMode === 'HORIZONTAL_SCROLL';
        if (
          pkt.filledByPieceId === null &&
          Math.abs(p.x - pkt.x) < (allowSideDock ? halfW + 6 : halfW - 2) &&
          p.y >= topY - 10 &&
          p.y <= botY + 6 &&
          (allowSideDock || p.vy > -115)
        ) {
          pkt.filledByPieceId = p.id;
          pkt.pulse = 1;
          p.lockedPocketId = pkt.id;
          p.flash = 1;
          if (this.phase === 'PLAYING') {
            this.comboCount = Math.min(12, this.comboCount + 1);
            this.comboTimer = 4.0;
            const pts = pkt.isVault ? 450 : 250;
            this.score += pts;
            this.checkBestScore();
            this.audio.playSfx('pocket');
            this.spawnRipple(pkt.x, pkt.y, '#34D399', 54);
            this.spawnCelebrationBurst(pkt.x, pkt.y, '#34D399', 16);
            this.spawnCallout(
              pkt.x,
              pkt.y - 26,
              pkt.isVault ? 'VAULT DOCKED!' : 'LOCKED!',
              '#34D399',
              `+${pts}`
            );
            this.emitHud();
          }
          break;
        }
      }

      // --- RING TOSS PEGS ---
      if (p.kind === 'RING') {
        for (const peg of b.pegs) {
          const pegH = peg.baseY - peg.tipY;
          const tipX = peg.x + Math.sin(peg.angle) * pegH;
          const dxTip = Math.abs(p.x - tipX);
          const nearUpperPeg = p.y >= peg.tipY - 18 && p.y <= peg.tipY + 36;

          if (dxTip < 32 && nearUpperPeg && p.vy > -30 && peg.stackedPieceIds.length < 5) {
            p.vx += (tipX - p.x) * 3.8 * dt;
          }

          if (dxTip < 23 && nearUpperPeg && p.vy > -75 && peg.stackedPieceIds.length < 5) {
            peg.stackedPieceIds.push(p.id);
            peg.pulse = 1;
            p.seatedPegId = peg.id;
            p.flash = 1;
            if (this.phase === 'PLAYING') {
              this.comboCount = Math.min(12, this.comboCount + 1);
              this.comboTimer = 4.0;
              const pts = 200 + peg.stackedPieceIds.length * 40;
              this.score += pts;
              this.checkBestScore();
              this.audio.playSfx('bloop', peg.stackedPieceIds.length);
              this.spawnRipple(tipX, peg.tipY, peg.color, 44);
              this.spawnCelebrationBurst(tipX, peg.tipY, peg.color, 12);
              this.spawnCallout(tipX, peg.tipY - 22, 'RINGED!', peg.color, `+${pts}`);
              this.emitHud();
            }
            break;
          }
        }
      }

      // --- AQUA HOOPS ---
      for (const hoop of b.hoops) {
        const rimL = hoop.x - hoop.rimWidth * 0.5;
        const rimR = hoop.x + hoop.rimWidth * 0.5;

        if (hoop.side === 'LEFT') {
          this.collidePieceWithSegment(p, rimL - 6, hoop.y - 54, rimL - 6, hoop.y + 10, 5, 0.65);
        } else if (hoop.side === 'RIGHT') {
          this.collidePieceWithSegment(p, rimR + 6, hoop.y - 54, rimR + 6, hoop.y + 10, 5, 0.65);
        }

        for (const rx of [rimL, rimR]) {
          const dx = p.x - rx;
          const dy = p.y - hoop.y;
          const d = Math.hypot(dx, dy);
          const minD = p.r + 3.0;
          if (d < minD && d > 1e-4) {
            const nx = dx / d;
            const ny = dy / d;
            p.x = rx + nx * (minD + 0.5);
            p.y = hoop.y + ny * (minD + 0.5);
            const vn = p.vx * nx + p.vy * ny;
            if (vn < 0) {
              p.vx -= nx * vn * 1.42;
              p.vy -= ny * vn * 1.42;
            }
          }
        }

        if (
          p.hoopCooldown <= 0 &&
          p.prevY < hoop.y + 8 &&
          p.y >= hoop.y + 8 &&
          p.vy > 5 &&
          p.x > rimL + 3 &&
          p.x < rimR - 3
        ) {
          p.hoopCooldown = 1.25;
          p.flash = 1;
          hoop.swishes += 1;
          hoop.netWave = 1.0;
          hoop.pulse = 1.0;
          this.hoopSwishCount += 1;

          if (this.phase === 'PLAYING') {
            this.comboCount = Math.min(12, this.comboCount + 1);
            this.comboTimer = 4.2;
            const pts = 260 + this.comboCount * 35;
            this.score += pts;
            this.checkBestScore();
            this.audio.playSfx('swish');
            this.spawnRipple(hoop.x, hoop.y + 8, '#34D399', 50);
            this.spawnCelebrationBurst(hoop.x, hoop.y + 14, '#34D399', 14);
            this.spawnCallout(hoop.x, hoop.y - 24, 'SWISH!', '#34D399', `+${pts}`);
            this.emitHud();
          }
        }
      }

      // --- BONUS AIR-PEARLS ---
      if (this.phase === 'PLAYING') {
        for (const bn of b.bonuses) {
          if (bn.collected) continue;
          if (Math.hypot(p.x - bn.x, p.y - bn.y) < p.r + bn.r + 3) {
            bn.collected = true;
            this.score += 100;
            this.checkBestScore();
            this.audio.playSfx('star', this.comboCount);
            this.spawnRipple(bn.x, bn.y, '#FBBF24', 32);
            this.spawnCallout(bn.x, bn.y - 12, '+100', '#FBBF24');
          }
        }
      }
    }
  }

  private handleHazardDamage(
    p: WaterPiece,
    hx: number,
    hy: number,
    label: string,
    hz?: AquaHazard
  ): void {
    this.lives = Math.max(0, this.lives - 1);
    p.invulnTimer = 1.7;
    p.flash = 1;
    this.comboCount = 0;
    this.tankShakeTime = 0.28;
    this.tankShakeMag = 7;
    this.audio.playSfx('hazard');
    this.spawnRipple(hx, hy, '#F43F5E', 52);
    this.spawnCelebrationBurst(hx, hy, '#F43F5E', 14);
    this.spawnCallout(hx, hy - 22, label, '#FB7185', '-1 PEARL');

    if (hz?.kind === 'DRAIN') {
      // Respawn drained piece gently back near top-center / safe area
      p.x = this.board.spawnPoint.x + (Math.random() - 0.5) * 80;
      p.y = Math.max(WATER_SURFACE_Y + 60, this.board.spawnPoint.y - 140);
      p.vx = 0;
      p.vy = 0;
    } else {
      const dx = p.x - hx;
      const dy = p.y - hy;
      const d = Math.max(1, Math.hypot(dx, dy));
      p.vx = (dx / d) * 240;
      p.vy = Math.min(-160, (dy / d) * 240);
    }

    if (this.lives <= 0) {
      this.triggerGameOver('PEARLS_LOST');
    } else {
      this.emitHud();
    }
  }

  private collidePieceWithSegment(
    p: WaterPiece,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    halfThick: number,
    restitution: number
  ): void {
    const hit = distToSegment(p.x, p.y, x1, y1, x2, y2);
    const minD = p.r + halfThick;
    if (hit.dist < minD && hit.dist > 1e-4) {
      const nx = (p.x - hit.cx) / hit.dist;
      const ny = (p.y - hit.cy) / hit.dist;
      p.x = hit.cx + nx * (minD + 0.4);
      p.y = hit.cy + ny * (minD + 0.4);
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= nx * vn * (1 + restitution);
        p.vy -= ny * vn * (1 + restitution);
      }
    }
  }

  private resolvePieceToPieceCollisions(): void {
    const list = this.board.pieces;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.lockedPocketId !== null || a.seatedPegId !== null) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.lockedPocketId !== null || b.seatedPegId !== null) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist < minDist && dist > 1e-4) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const jImp = -velAlongNormal * 0.78;
            a.vx -= nx * jImp;
            a.vy -= ny * jImp;
            b.vx += nx * jImp;
            b.vy += ny * jImp;
          }
        }
      }
    }
  }

  private updateGoalAndVictory(): void {
    const b = this.board;
    const filledPockets = b.pockets.filter((k) => k.filledByPieceId !== null).length;
    const stackedRings = b.pegs.reduce((sum, g) => sum + g.stackedPieceIds.length, 0);

    if (b.goalType === 'POCKETS' || b.goalType === 'CLIMB_VAULT' || b.goalType === 'REEF_FINISH') {
      this.goalProgress = filledPockets;
    } else if (b.goalType === 'RINGS') {
      this.goalProgress = stackedRings;
    } else if (b.goalType === 'HOOPS') {
      this.goalProgress = this.hoopSwishCount;
    } else {
      this.goalProgress = filledPockets + this.hoopSwishCount + stackedRings;
    }

    if (this.phase === 'PLAYING' && this.goalProgress >= b.goalTarget && this.winDelayTimer <= 0) {
      // Begin celebratory 0.55s slow-motion lock-in!
      this.winDelayTimer = 0.55;
      this.audio.playSfx('levelWin');
      const cx = this.camX + this.layout.viewW * 0.5;
      const cy = this.camY + this.layout.viewH * 0.42;
      this.spawnRipple(cx, cy, '#34D399', 150);
      this.spawnCelebrationBurst(cx, cy, '#22D3EE', 24);
      this.spawnCelebrationBurst(cx - 80, cy - 30, '#FBBF24', 20);
      this.spawnCelebrationBurst(cx + 80, cy - 30, '#FB7185', 20);
    }
  }

  private finalizeLevelComplete(): void {
    this.phase = 'LEVEL_CLEAR';
    this.leftJetKey = false;
    this.rightJetKey = false;
    this.leftJetPointer = false;
    this.rightJetPointer = false;
    this.activePointers.clear();
    this.syncPointerJets();

    const bonusesEarned = this.board.bonuses.filter((bn) => bn.collected).length;
    const beatPar = this.levelTimeSec <= this.board.parTimeSec;
    const fullLives = this.lives >= this.board.maxLives;
    this.levelStars = 1 + (beatPar ? 1 : 0) + (bonusesEarned >= 2 || (bonusesEarned >= 1 && fullLives) ? 1 : 0);

    const timeBonus = Math.max(100, Math.round(this.timeRemainingSec * 12) + 250);
    this.score += timeBonus;
    this.checkBestScore();
    if (this.level + 1 > this.highestLevel) {
      this.highestLevel = this.level + 1;
      this.savePersistence();
    }
    this.emitHud();
  }

  private triggerGameOver(reason: FailReason): void {
    this.phase = 'GAME_OVER';
    this.failReason = reason;
    this.leftJetKey = false;
    this.rightJetKey = false;
    this.leftJetPointer = false;
    this.rightJetPointer = false;
    this.activePointers.clear();
    this.syncPointerJets();
    this.audio.playSfx('gameOver');
    this.emitHud();
  }

  private checkBestScore(): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.savePersistence();
    }
  }

  // =========================================================================
  // VFX & PARTICLES
  // =========================================================================

  private spawnJetBubbles(
    nozzleX: number,
    nozzleY: number,
    count: number,
    isLeft: boolean,
    angle?: number
  ): void {
    const aim = angle ?? (isLeft ? this.leftJetAngle : this.rightJetAngle);
    const dirX = Math.sin(aim);
    const dirY = -Math.cos(aim);
    const perpX = Math.cos(aim);
    const perpY = Math.sin(aim);

    for (let i = 0; i < count; i++) {
      const spd = 190 + Math.random() * 220;
      const spread = (Math.random() - 0.5) * 95;
      const lateral = (Math.random() - 0.5) * 20;
      this.bubbles.push({
        x: nozzleX + perpX * lateral + dirX * (6 + Math.random() * 12),
        y: nozzleY + perpY * lateral + dirY * (6 + Math.random() * 12),
        vx: dirX * spd + perpX * spread,
        vy: dirY * spd + perpY * spread,
        r: 2.2 + Math.random() * 5.2,
        life: 1,
        decay: 0.55 + Math.random() * 0.55,
      });
    }
  }

  private spawnCelebrationBurst(x: number, y: number, color: string, count: number): void {
    const palette = [color, '#FBBF24', '#22D3EE', '#34D399', '#FB7185', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 195;
      this.bubbles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        r: 3 + Math.random() * 4.5,
        life: 1,
        decay: 0.45 + Math.random() * 0.4,
        color: palette[i % palette.length],
        isConfetti: true,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnRipple(x: number, y: number, color: string, maxR: number): void {
    this.ripples.push({ x, y, r: 8, maxR, color, life: 1 });
  }

  private spawnCallout(x: number, y: number, text: string, color: string, subtext?: string): void {
    this.callouts.push({
      x: clamp(x, 62, this.board.tankW - 62),
      y: clamp(y, WATER_SURFACE_Y + 26, this.board.tankH - 40),
      vy: -38,
      text,
      subtext,
      color,
      life: 1,
    });
  }

  private updateVfx(dt: number): void {
    for (const ab of this.ambientBubbles) {
      ab.y -= ab.speed * dt;
      ab.wobble += dt * 2.2;
      ab.x += Math.sin(ab.wobble) * 10 * dt;
      if (ab.y < WATER_SURFACE_Y + 6) {
        ab.y = this.board.tankH - 18;
        ab.x = 24 + Math.random() * (this.board.tankW - 48);
      }
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (b.isConfetti) {
        b.vy += 120 * dt;
        b.vx *= Math.exp(-1.5 * dt);
        if (b.rot !== undefined && b.vRot !== undefined) b.rot += b.vRot * dt;
      } else {
        b.vy -= 40 * dt;
        b.vx *= Math.exp(-1.8 * dt);
        b.x += Math.sin(this.elapsed * 9 + i) * 18 * dt;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= b.decay * dt;
      if (b.life <= 0 || (!b.isConfetti && b.y < WATER_SURFACE_Y + 2)) {
        this.bubbles.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 7.5);
      r.life -= dt * 2.0;
      if (r.life <= 0) this.ripples.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.vy *= Math.exp(-2.4 * dt);
      c.life -= dt * 1.15;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  // =========================================================================
  // RENDERING (Maximized Handheld Tank + Molded Bezel Plungers + Creatures)
  // =========================================================================

  public render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle ambient studio backdrop halo
    const halo = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.5,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.58
    );
    if (this.theme === 'RETRO_TOYBOX') {
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
      halo.addColorStop(0.5, 'rgba(251, 113, 133, 0.08)');
      halo.addColorStop(1, 'rgba(7, 9, 16, 0)');
    } else if (this.theme === 'ABYSS_GLOW') {
      halo.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
      halo.addColorStop(0.5, 'rgba(6, 182, 212, 0.09)');
      halo.addColorStop(1, 'rgba(7, 9, 16, 0)');
    } else {
      halo.addColorStop(0, 'rgba(0, 240, 255, 0.16)');
      halo.addColorStop(0.5, 'rgba(37, 99, 235, 0.08)');
      halo.addColorStop(1, 'rgba(7, 9, 16, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, this.width, this.height);

    const ly = this.layout;
    const shakeX = this.tankShakeTime > 0 ? (Math.random() - 0.5) * this.tankShakeMag : 0;
    const shakeY = this.tankShakeTime > 0 ? (Math.random() - 0.5) * this.tankShakeMag : 0;
    const totalH = ly.viewH + BEZEL_PLUNGER_H;

    ctx.save();
    ctx.translate(
      ly.x + ly.viewW * ly.scale * 0.5 + shakeX,
      ly.y + totalH * ly.scale * 0.5 + shakeY
    );
    ctx.rotate(this.tankTiltVisual);
    ctx.scale(ly.scale, ly.scale);
    ctx.translate(-ly.viewW * 0.5, -totalH * 0.5);

    this.renderHandheldOuterShellAndPlungers(ctx, ly.viewW, ly.viewH);

    // Clip to crystal-clear inner water viewport!
    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, 4, 4, ly.viewW - 8, ly.viewH - 8, 20);
    ctx.clip();

    // World-space camera transform!
    ctx.save();
    ctx.translate(-this.camX, -this.camY);

    this.renderWaterBackdropAndCaustics(ctx);
    this.renderCrossCurrents(ctx);
    this.renderNozzlesAndPlumes(ctx);
    this.renderLedgesAndMoldedFloor(ctx);
    this.renderSwitchesAndGates(ctx);
    this.renderOneWayFlaps(ctx);
    this.renderSeesaws(ctx);
    this.renderWaterWheels(ctx);
    this.renderBumpers(ctx);
    this.renderHazards(ctx);
    this.renderPockets(ctx);
    this.renderPegs(ctx);
    this.renderHoopsBack(ctx);
    this.renderBonuses(ctx);
    this.renderCreatures(ctx);
    this.renderPieces(ctx);
    this.renderHoopsFrontNet(ctx);
    this.renderBubblesAndVfx(ctx);
    this.renderWaterSurfaceMeniscus(ctx);

    ctx.restore(); // End world-space camera transform

    // Screen-space scroll progress indicator + acrylic glass sheen
    this.renderScrollProgressIndicator(ctx, ly.viewW, ly.viewH);
    this.renderAcrylicGlassSheen(ctx, ly.viewW, ly.viewH);

    ctx.restore();
    ctx.restore();
  }

  private renderHandheldOuterShellAndPlungers(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ): void {
    const pad = 12;
    const totalH = viewH + BEZEL_PLUNGER_H;
    const shellColors =
      this.theme === 'RETRO_TOYBOX'
        ? { outer: '#E11D48', mid: '#FB7185', rim: '#FDA4AF', innerBevel: '#0C4A6E' }
        : this.theme === 'ABYSS_GLOW'
          ? { outer: '#1E1B4B', mid: '#312E81', rim: '#818CF8', innerBevel: '#0F172A' }
          : { outer: '#0F172A', mid: '#1E293B', rim: '#38BDF8', innerBevel: '#020617' };

    // Outer molded handheld console shell
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    const bodyGrad = ctx.createLinearGradient(-pad, -pad, viewW + pad, totalH + pad);
    bodyGrad.addColorStop(0, shellColors.mid);
    bodyGrad.addColorStop(0.55, shellColors.outer);
    bodyGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    drawRoundedRect(ctx, -pad, -pad, viewW + pad * 2, totalH + pad * 2, 32);
    ctx.fill();
    ctx.restore();

    // Rim specular bevel
    ctx.strokeStyle = shellColors.rim;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 2;
    ctx.beginPath();
    drawRoundedRect(ctx, -pad + 1, -pad + 1, viewW + pad * 2 - 2, totalH + pad * 2 - 2, 31);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Recessed crystal tank window housing
    ctx.fillStyle = shellColors.innerBevel;
    ctx.beginPath();
    drawRoundedRect(ctx, 0, 0, viewW, viewH, 22);
    ctx.fill();

    // =========================================================================
    // INTEGRATED MOLDED RUBBER PLUNGER DOMES IN BOTTOM HANDHELD BEZEL (NO TEXT CLUTTER!)
    // =========================================================================
    const py = viewH + BEZEL_PLUNGER_H * 0.54;
    const drawPlungerDome = (
      cx: number,
      pressedPower: number,
      aimAngle: number,
      baseCol: string,
      hiCol: string
    ) => {
      const r = 22;
      const squish = pressedPower * 3.5;
      const tiltShiftX = Math.sin(aimAngle) * 6.5 * Math.max(0.2, pressedPower);

      // Recessed rubber socket ring
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, py, r + 4, 0, Math.PI * 2);
      ctx.fill();

      // Glowing squishy rubber dome (shifts slightly in socket to mirror drag aim!)
      ctx.save();
      ctx.translate(cx + tiltShiftX, py + squish * 0.5);
      ctx.scale(1 + pressedPower * 0.06, 1 - pressedPower * 0.08);
      ctx.shadowColor = baseCol;
      ctx.shadowBlur = 6 + pressedPower * 18;
      const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, r);
      g.addColorStop(0, hiCol);
      g.addColorStop(0.65, baseCol);
      g.addColorStop(1, '#0F172A');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Tactile directional chevron rotates live with nozzle aim angle!
      ctx.rotate(aimAngle);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(0, -5);
      ctx.lineTo(6, 3);
      ctx.stroke();
      ctx.restore();
    };

    drawPlungerDome(viewW * 0.23, this.leftJetPower, this.leftJetAngle, '#06B6D4', '#A5F3FC');
    drawPlungerDome(viewW * 0.77, this.rightJetPower, this.rightJetAngle, '#F43F5E', '#FECDD3');

    // Center Slosh wave dimple button (compact icon-only hardware dimple!)
    const sloshX = viewW * 0.5;
    const sloshReady = this.sloshCooldown <= 0.02;
    ctx.save();
    ctx.fillStyle = sloshReady ? 'rgba(251, 191, 36, 0.22)' : 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = sloshReady ? 'rgba(251, 191, 36, 0.78)' : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    drawRoundedRect(ctx, sloshX - 28, py - 14, 56, 28, 14);
    ctx.fill();
    ctx.stroke();

    // Small wave glyph inside Slosh dimple
    ctx.strokeStyle = sloshReady ? '#FDE68A' : '#64748B';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sloshX - 11, py);
    ctx.quadraticCurveTo(sloshX - 5, py - 6, sloshX, py);
    ctx.quadraticCurveTo(sloshX + 5, py + 6, sloshX + 11, py);
    ctx.stroke();
    ctx.restore();
  }

  private renderWaterBackdropAndCaustics(ctx: CanvasRenderingContext2D): void {
    const bw = this.board.tankW;
    const bh = this.board.tankH;

    ctx.fillStyle = this.theme === 'RETRO_TOYBOX' ? '#164E63' : '#0B1324';
    ctx.fillRect(0, 0, bw, WATER_SURFACE_Y + 14);

    const wGrad = ctx.createLinearGradient(0, WATER_SURFACE_Y, 0, bh);
    if (this.theme === 'RETRO_TOYBOX') {
      wGrad.addColorStop(0, '#0EA5E9');
      wGrad.addColorStop(0.5, '#0369A1');
      wGrad.addColorStop(1, '#0C4A6E');
    } else if (this.theme === 'ABYSS_GLOW') {
      wGrad.addColorStop(0, '#1E1B4B');
      wGrad.addColorStop(0.5, '#0F172A');
      wGrad.addColorStop(1, '#020617');
    } else {
      wGrad.addColorStop(0, this.board.waterTintTop);
      wGrad.addColorStop(1, this.board.waterTintBottom);
    }
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, WATER_SURFACE_Y, bw, bh - WATER_SURFACE_Y);

    // Caustic light shafts spaced across full world width
    ctx.save();
    const rayCount = Math.ceil(bw / 115);
    for (let i = 0; i < rayCount; i++) {
      const sway = Math.sin(this.elapsed * 0.75 + i * 1.7) * 28;
      const topX = 60 + i * 115 + sway;
      const rayGrad = ctx.createLinearGradient(topX, WATER_SURFACE_Y, topX - 45, bh * 0.85);
      rayGrad.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      rayGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.04)');
      rayGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(topX - 18, WATER_SURFACE_Y);
      ctx.lineTo(topX + 26, WATER_SURFACE_Y);
      ctx.lineTo(topX - 14, bh * 0.88);
      ctx.lineTo(topX - 88, bh * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    for (const ab of this.ambientBubbles) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ab.x, ab.y, Math.max(1, ab.r), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private renderCrossCurrents(ctx: CanvasRenderingContext2D): void {
    for (const cur of this.board.currents) {
      ctx.save();
      const grad = ctx.createLinearGradient(cur.x, cur.y, cur.x + cur.w, cur.y);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.02)');
      grad.addColorStop(0.5, 'rgba(34, 211, 238, 0.2)');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      drawRoundedRect(ctx, cur.x, cur.y - cur.h * 0.5, cur.w, cur.h, cur.h * 0.5);
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const spacing = 46;
      const offset = ((cur.phase * 14) % spacing + spacing) % spacing;
      for (let x = cur.x + 18 + offset; x < cur.x + cur.w - 18; x += spacing) {
        const d = cur.dir;
        ctx.beginPath();
        ctx.moveTo(x - d * 6, cur.y - 6);
        ctx.lineTo(x + d * 4, cur.y);
        ctx.lineTo(x - d * 6, cur.y + 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderNozzlesAndPlumes(ctx: CanvasRenderingContext2D): void {
    if (this.board.cameraMode !== 'FIXED') {
      // In scrolling modes, show a subtle directional thruster ripple around the hero when drag-steering
      if (this.scrollDragThrust && Math.max(this.leftJetPower, this.rightJetPower) > 0.08) {
        const hero = this.board.pieces.find((p) => p.isHero);
        if (hero) {
          const ang = Math.atan2(this.scrollDragThrust.y, this.scrollDragThrust.x);
          const pwr = Math.max(this.leftJetPower, this.rightJetPower);
          ctx.save();
          ctx.translate(hero.x, hero.y);
          ctx.rotate(ang);
          const grad = ctx.createLinearGradient(0, 0, 56, 0);
          grad.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pwr})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hero.r + 4, 0);
          ctx.lineTo(hero.r + 36, 0);
          ctx.stroke();
          // Small directional arrowhead showing live drag thrust heading
          ctx.beginPath();
          ctx.moveTo(hero.r + 28, -6);
          ctx.lineTo(hero.r + 37, 0);
          ctx.lineTo(hero.r + 28, 6);
          ctx.stroke();
          ctx.restore();
        }
      }
      return;
    }

    const ny = this.board.tankH - 12;
    const drawPlume = (
      nx: number,
      power: number,
      angle: number,
      aimPoint: { x: number; y: number } | null,
      accentHex: string
    ) => {
      const plumeLen = 490;
      if (power > 0.03) {
        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate(angle);

        const pGrad = ctx.createLinearGradient(0, 0, 0, -plumeLen);
        pGrad.addColorStop(0, `rgba(186, 230, 253, ${0.46 * power})`);
        pGrad.addColorStop(0.45, `rgba(34, 211, 238, ${0.2 * power})`);
        pGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(15, 0);
        ctx.lineTo(84, -plumeLen);
        ctx.lineTo(-84, -plumeLen);
        ctx.closePath();
        ctx.fill();

        // Animated rising hydro-current chevrons so the aimed water vector is crystal clear
        ctx.strokeStyle = `rgba(224, 242, 254, ${0.42 * power})`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < 4; i++) {
          const phase = ((this.elapsed * 2.4 + i * 0.25) % 1);
          const cy = -28 - phase * 310;
          const halfW = 10 + phase * 24;
          const alpha = Math.sin(phase * Math.PI) * 0.55 * power;
          ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
          ctx.beginPath();
          ctx.moveTo(-halfW, cy + 7);
          ctx.lineTo(0, cy);
          ctx.lineTo(halfW, cy + 7);
          ctx.stroke();
        }
        ctx.restore();

        // Subtle live target ripple when dragging inside the tank
        if (aimPoint) {
          ctx.save();
          ctx.strokeStyle = `rgba(186, 230, 253, ${0.45 * power})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.moveTo(nx + Math.sin(angle) * 20, ny - Math.cos(angle) * 20);
          ctx.lineTo(aimPoint.x, aimPoint.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = accentHex;
          ctx.globalAlpha = 0.6 * power;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(aimPoint.x, aimPoint.y, 11 + Math.sin(this.elapsed * 12) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Swiveling hydro-jet nozzle turret
      ctx.save();
      ctx.translate(nx, ny);
      // Molded floor socket base
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      drawRoundedRect(ctx, -24, -4, 48, 10, 5);
      ctx.fill();

      // Pivoting directional nozzle barrel
      ctx.rotate(angle);
      ctx.fillStyle = power > 0.15 ? accentHex : 'rgba(148, 163, 184, 0.62)';
      ctx.shadowColor = power > 0.15 ? accentHex : 'transparent';
      ctx.shadowBlur = power > 0.15 ? 10 * power : 0;
      ctx.beginPath();
      drawRoundedRect(ctx, -15, -11, 30, 12, 5);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Triple precision water outlet ports
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (let k = -8; k <= 8; k += 8) {
        ctx.beginPath();
        ctx.arc(k, -7.5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawPlume(LEFT_NOZZLE_X, this.leftJetPower, this.leftJetAngle, this.leftAimPoint, '#22D3EE');
    drawPlume(RIGHT_NOZZLE_X, this.rightJetPower, this.rightJetAngle, this.rightAimPoint, '#FB7185');
  }

  private renderLedgesAndMoldedFloor(ctx: CanvasRenderingContext2D): void {
    const bw = this.board.tankW;
    const bh = this.board.tankH;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, bh);
    for (let x = 0; x <= bw; x += 12) {
      ctx.lineTo(x, this.floorYAt(x));
    }
    ctx.lineTo(bw, bh);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    for (const ledge of this.board.ledges) {
      ctx.save();
      ctx.strokeStyle = ledge.color;
      ctx.lineWidth = ledge.thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ledge.x1, ledge.y1);
      ctx.lineTo(ledge.x2, ledge.y2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ledge.x1, ledge.y1 - 2);
      ctx.lineTo(ledge.x2, ledge.y2 - 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderSwitchesAndGates(ctx: CanvasRenderingContext2D): void {
    const b = this.board;

    for (const sw of b.switches) {
      const gate = b.gates.find((g) => g.id === sw.linkedGateId);
      if (gate) {
        const gx = (gate.x1 + gate.x2) * 0.5;
        const gy = (gate.y1 + gate.y2) * 0.5;
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -this.elapsed * (sw.latched ? 38 : 12);
        ctx.strokeStyle = sw.latched ? 'rgba(52, 211, 153, 0.75)' : 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y - 4);
        ctx.lineTo(sw.x, gy);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      const depress = sw.pressed ? 4 : 0;
      ctx.fillStyle = sw.latched ? '#34D399' : '#FBBF24';
      ctx.shadowColor = sw.latched ? 'rgba(52, 211, 153, 0.6)' : 'rgba(251, 191, 36, 0.6)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      drawRoundedRect(ctx, sw.x - sw.w * 0.5, sw.y - 6 + depress, sw.w, 10 - depress * 0.5, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#070910';
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sw.latched ? 'OPEN' : 'SWITCH', sw.x, sw.y + 1 + depress * 0.5);
      ctx.restore();
    }

    for (const gate of b.gates) {
      ctx.save();
      ctx.fillStyle = gate.isOpen ? 'rgba(52, 211, 153, 0.55)' : 'rgba(251, 191, 36, 0.78)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;

      if (gate.vertical) {
        const halfH = (gate.y2 - gate.y1) * 0.5 * (1 - gate.openProgress);
        if (halfH > 3) {
          ctx.beginPath();
          drawRoundedRect(ctx, gate.x1 - 5, gate.y1, 10, halfH, 4);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          drawRoundedRect(ctx, gate.x1 - 5, gate.y2 - halfH, 10, halfH, 4);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const halfSpan = (gate.x2 - gate.x1) * 0.5 * (1 - gate.openProgress);
        if (halfSpan > 3) {
          ctx.beginPath();
          drawRoundedRect(ctx, gate.x1, gate.y1 - 5, halfSpan, 10, 4);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          drawRoundedRect(ctx, gate.x2 - halfSpan, gate.y1 - 5, halfSpan, 10, 4);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private renderOneWayFlaps(ctx: CanvasRenderingContext2D): void {
    for (const fl of this.board.flaps) {
      const len = fl.xRight - fl.xLeft;
      const hx = fl.hingeSide === 'LEFT' ? fl.xLeft : fl.xRight;
      const dir = fl.hingeSide === 'LEFT' ? 1 : -1;
      const rot = fl.hingeSide === 'LEFT' ? -fl.openAngle : fl.openAngle;

      ctx.save();
      ctx.translate(hx, fl.y);
      ctx.rotate(rot);

      ctx.fillStyle = 'rgba(52, 211, 153, 0.34)';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      drawRoundedRect(ctx, dir === 1 ? 0 : -len, -4, len, 8, 4);
      ctx.fill();
      ctx.stroke();

      const cx = dir * len * 0.5;
      ctx.strokeStyle = '#D1FAE5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 5, 1);
      ctx.lineTo(cx, -3);
      ctx.lineTo(cx + 5, 1);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderSeesaws(ctx: CanvasRenderingContext2D): void {
    for (const ss of this.board.seesaws) {
      ctx.save();
      ctx.translate(ss.x, ss.y);
      ctx.rotate(ss.angle);
      ctx.fillStyle = ss.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      drawRoundedRect(ctx, -ss.halfLen, -5, ss.halfLen * 2, 10, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderWaterWheels(ctx: CanvasRenderingContext2D): void {
    for (const wh of this.board.wheels) {
      ctx.save();
      ctx.translate(wh.x, wh.y);
      ctx.rotate(wh.angle);
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        drawRoundedRect(ctx, 6, -5, wh.r - 6, 10, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = wh.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBumpers(ctx: CanvasRenderingContext2D): void {
    for (const bmp of this.board.bumpers) {
      const scale = 1 + bmp.pulse * 0.16;
      ctx.save();
      ctx.translate(bmp.x, bmp.y);
      ctx.scale(scale, scale);
      ctx.shadowColor = bmp.color;
      ctx.shadowBlur = 12 + bmp.pulse * 14;
      ctx.fillStyle = bmp.color;
      ctx.beginPath();
      ctx.arc(0, 0, bmp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, bmp.r - 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.arc(-bmp.r * 0.25, -bmp.r * 0.25, bmp.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderHazards(ctx: CanvasRenderingContext2D): void {
    for (const hz of this.board.hazards) {
      ctx.save();
      ctx.translate(hz.x, hz.y);
      const scale = 1 + hz.pulse * 0.2;
      ctx.scale(scale, scale);

      if (hz.kind === 'URCHIN') {
        // Spiky glowing crimson Sea Urchin!
        const spikes = 12;
        ctx.rotate(Math.sin(hz.phase * 0.6) * 0.15);
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < spikes; i++) {
          const a = (i / spikes) * Math.PI * 2;
          const len = hz.r + 4 + (i % 2) * 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (hz.r * 0.5), Math.sin(a) * (hz.r * 0.5));
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.fillStyle = '#881337';
        ctx.shadowColor = 'rgba(244, 63, 94, 0.7)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        // Tiny grumpy eyes
        ctx.fillStyle = '#FFE4E6';
        ctx.beginPath();
        ctx.arc(-4, -2, 2.2, 0, Math.PI * 2);
        ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Swirling crimson Drain Vortex
        ctx.rotate(hz.phase * 1.4);
        ctx.fillStyle = 'rgba(136, 19, 55, 0.78)';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.strokeStyle = 'rgba(253, 164, 175, 0.75)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(4, 0, hz.r * 0.45, 0, Math.PI);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private renderCreatures(ctx: CanvasRenderingContext2D): void {
    for (const c of this.board.creatures) {
      ctx.save();
      ctx.translate(c.x, c.y);

      if (c.kind === 'MINI_FISH') {
        ctx.scale(c.facing, 1);
        const wag = Math.sin(this.elapsed * (c.fleeTimer > 0 ? 22 : 10) + c.id) * 4;
        // Tail fin
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(-17, -7 + wag * 0.5);
        ctx.lineTo(-17, 7 + wag * 0.5);
        ctx.closePath();
        ctx.fill();
        // Plump little tropical fish body
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Bright stripe
        ctx.strokeStyle = c.accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-2, -6);
        ctx.lineTo(-2, 6);
        ctx.stroke();
        // Cute eye
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(5, -2, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(5.8, -2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (c.kind === 'PUFFER') {
        const effR = c.r * (0.78 + c.inflate * 0.62) * (1 + c.bounceAnim * 0.14);
        const puffed = c.inflate >= 0.45;

        // Cute spiky spines appear as Puffer inflates!
        if (c.inflate > 0.25) {
          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          const sp = 10;
          for (let i = 0; i < sp; i++) {
            const a = (i / sp) * Math.PI * 2;
            const spikeLen = effR + c.inflate * 6.5;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (effR - 2), Math.sin(a) * (effR - 2));
            ctx.lineTo(Math.cos(a) * spikeLen, Math.sin(a) * spikeLen);
            ctx.stroke();
          }
        }

        ctx.shadowColor = puffed ? 'rgba(251, 191, 36, 0.72)' : 'transparent';
        ctx.shadowBlur = puffed ? 14 : 0;
        const g = ctx.createRadialGradient(-effR * 0.3, -effR * 0.3, 2, 0, 0, effR);
        g.addColorStop(0, '#FEF08A');
        g.addColorStop(0.65, c.color);
        g.addColorStop(1, '#D97706');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, effR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Side fins & face
        ctx.scale(c.facing, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(effR * 0.32, -effR * 0.18, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(effR * 0.38, -effR * 0.18, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (c.kind === 'JELLY') {
        const stretch = 1 + c.bounceAnim * 0.22;
        ctx.scale(stretch, 1 / stretch);
        // Trailing translucent tentacles
        ctx.strokeStyle = 'rgba(245, 208, 254, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let k = -2; k <= 2; k++) {
          const tx = k * 7;
          const wave = Math.sin(this.elapsed * 6 + k * 1.1) * 4;
          ctx.beginPath();
          ctx.moveTo(tx, 2);
          ctx.quadraticCurveTo(tx + wave, 14, tx - wave * 0.6, 25);
          ctx.stroke();
        }
        // Bioluminescent Jellyfish trampoline dome!
        ctx.shadowColor = c.color;
        ctx.shadowBlur = 14 + c.bounceAnim * 12;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(0, 2, c.r, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = c.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, c.r - 3, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else if (c.kind === 'CRAB') {
        const scuttle = Math.sin(this.elapsed * 14) * 2;
        // Cute snapping pincers
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -2);
        ctx.lineTo(-17, -9 + scuttle * 0.5);
        ctx.moveTo(10, -2);
        ctx.lineTo(17, -9 - scuttle * 0.5);
        ctx.stroke();
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(-18, -11 + scuttle * 0.5, 4.5, 0, Math.PI * 2);
        ctx.arc(18, -11 - scuttle * 0.5, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Crab shell body
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 9.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Eyestalks
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-5, -10, 3.2, 0, Math.PI * 2);
        ctx.arc(5, -10, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(-5, -10, 1.5, 0, Math.PI * 2);
        ctx.arc(5, -10, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderPockets(ctx: CanvasRenderingContext2D): void {
    for (const pkt of this.board.pockets) {
      const halfW = pkt.w * 0.5;
      const topY = pkt.y - pkt.h * 0.45;
      const botY = pkt.y + pkt.h * 0.5;
      const filled = pkt.filledByPieceId !== null;
      const accent = filled ? '#34D399' : pkt.isVault ? '#FBBF24' : '#22D3EE';

      // Subtle vertical target alignment shimmer when a piece lines up right above!
      if (!filled && pkt.alignGlow > 0.04) {
        ctx.save();
        const beam = ctx.createLinearGradient(pkt.x, topY - 90, pkt.x, topY);
        beam.addColorStop(0, 'rgba(52, 211, 153, 0)');
        beam.addColorStop(1, `rgba(52, 211, 153, ${0.32 * pkt.alignGlow})`);
        ctx.fillStyle = beam;
        ctx.fillRect(pkt.x - halfW + 4, topY - 90, pkt.w - 8, 90);
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = filled ? 'rgba(52, 211, 153, 0.28)' : 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.moveTo(pkt.x - halfW, topY);
      ctx.lineTo(pkt.x - halfW + 4, botY);
      ctx.lineTo(pkt.x + halfW - 4, botY);
      ctx.lineTo(pkt.x + halfW, topY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = accent;
      ctx.shadowBlur = filled ? 16 : 8 + pkt.alignGlow * 14;
      ctx.beginPath();
      ctx.moveTo(pkt.x - halfW, topY);
      ctx.lineTo(pkt.x - halfW + 4, botY);
      ctx.lineTo(pkt.x + halfW - 4, botY);
      ctx.lineTo(pkt.x + halfW, topY);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = filled ? '#A7F3D0' : 'rgba(226, 232, 240, 0.88)';
      ctx.font = '800 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(filled ? 'OK' : pkt.label, pkt.x, botY + 13);
      ctx.restore();
    }
  }

  private renderPegs(ctx: CanvasRenderingContext2D): void {
    for (const peg of this.board.pegs) {
      const pegH = peg.baseY - peg.tipY;
      const tipX = peg.x + Math.sin(peg.angle) * pegH;

      // Subtle vertical target alignment shimmer when a ring hovers above the tip!
      if (peg.alignGlow > 0.04) {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 * peg.alignGlow})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(tipX, peg.tipY - 72);
        ctx.lineTo(tipX, peg.tipY - 6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.beginPath();
      drawRoundedRect(ctx, peg.x - 16, peg.baseY - 4, 32, 8, 4);
      ctx.fill();

      ctx.strokeStyle = peg.color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.shadowColor = peg.color;
      ctx.shadowBlur = 10 + peg.pulse * 12 + peg.alignGlow * 10;
      ctx.beginPath();
      ctx.moveTo(peg.x, peg.baseY);
      ctx.lineTo(tipX, peg.tipY);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(peg.x, peg.baseY - 4);
      ctx.lineTo(tipX, peg.tipY + 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tipX, peg.tipY, 5 + peg.pulse * 2 + peg.alignGlow * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderHoopsBack(ctx: CanvasRenderingContext2D): void {
    for (const hoop of this.board.hoops) {
      const rimL = hoop.x - hoop.rimWidth * 0.5;
      const rimR = hoop.x + hoop.rimWidth * 0.5;

      if (hoop.alignGlow > 0.04) {
        ctx.save();
        const beam = ctx.createLinearGradient(hoop.x, hoop.y - 84, hoop.x, hoop.y);
        beam.addColorStop(0, 'rgba(52, 211, 153, 0)');
        beam.addColorStop(1, `rgba(52, 211, 153, ${0.3 * hoop.alignGlow})`);
        ctx.fillStyle = beam;
        ctx.fillRect(rimL + 6, hoop.y - 84, hoop.rimWidth - 12, 84);
        ctx.restore();
      }

      ctx.save();
      if (hoop.side === 'LEFT' || hoop.side === 'RIGHT') {
        const bx = hoop.side === 'LEFT' ? rimL - 10 : rimR + 2;
        ctx.fillStyle = 'rgba(248, 250, 252, 0.22)';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        drawRoundedRect(ctx, bx, hoop.y - 52, 8, 60, 3);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        drawRoundedRect(ctx, hoop.x - 42, hoop.y - 46, 84, 44, 6);
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rimL, hoop.y);
      ctx.lineTo(rimR, hoop.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderHoopsFrontNet(ctx: CanvasRenderingContext2D): void {
    for (const hoop of this.board.hoops) {
      const rimL = hoop.x - hoop.rimWidth * 0.5;
      const rimR = hoop.x + hoop.rimWidth * 0.5;
      const netH = 32;
      const sway = Math.sin(this.elapsed * 14) * hoop.netWave * 7;

      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 1.5;
      const cols = 4;
      for (let i = 0; i <= cols; i++) {
        const t = i / cols;
        const tx = rimL + t * hoop.rimWidth;
        const bx = rimL + 10 + t * (hoop.rimWidth - 20) + sway;
        ctx.beginPath();
        ctx.moveTo(tx, hoop.y + 2);
        ctx.lineTo(bx, hoop.y + netH);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(rimL + 5 + sway * 0.5, hoop.y + netH * 0.5);
      ctx.lineTo(rimR - 5 + sway * 0.5, hoop.y + netH * 0.5);
      ctx.moveTo(rimL + 10 + sway, hoop.y + netH);
      ctx.lineTo(rimR - 10 + sway, hoop.y + netH);
      ctx.stroke();

      ctx.strokeStyle = hoop.pulse > 0.2 || hoop.alignGlow > 0.5 ? '#34D399' : '#FB923C';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.shadowColor = hoop.pulse > 0.2 ? '#34D399' : '#FB923C';
      ctx.shadowBlur = 8 + hoop.pulse * 12;
      ctx.beginPath();
      ctx.moveTo(rimL, hoop.y);
      ctx.lineTo(rimR, hoop.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBonuses(ctx: CanvasRenderingContext2D): void {
    for (const bn of this.board.bonuses) {
      if (bn.collected) continue;
      ctx.save();
      ctx.translate(bn.x, bn.y);
      const pulse = 1 + Math.sin(bn.phase * 1.4) * 0.1;
      ctx.scale(pulse, pulse);
      ctx.shadowColor = 'rgba(251, 191, 36, 0.7)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(0, 0, bn.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-3.5, -3.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderPieces(ctx: CanvasRenderingContext2D): void {
    for (const p of this.board.pieces) {
      const pal = PIECE_PALETTES[p.color];

      // Flicker subtly during post-hazard invulnerability grace period
      if (p.invulnTimer > 0 && Math.floor(this.elapsed * 16) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      for (const tr of p.trail) {
        ctx.fillStyle = pal.glow;
        ctx.globalAlpha = tr.alpha * 0.35;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, p.r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = p.invulnTimer > 0 && Math.floor(this.elapsed * 16) % 2 === 0 ? 0.55 : 1;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);

      if (p.kind === 'SUB') {
        // Adorable buoyant yellow/amber Mini-Submarine for Horizontal Reef Run!
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r + 4, p.r - 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Periscope conning tower
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        drawRoundedRect(ctx, -5, -p.r - 4, 10, 8, 3);
        ctx.fill();

        // Cyan glass porthole window
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(5, -1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rear propeller blade
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const prop = Math.sin(this.elapsed * 26) * 5;
        ctx.moveTo(-p.r - 5, -prop);
        ctx.lineTo(-p.r - 5, prop);
        ctx.stroke();
      } else if (p.kind === 'RING') {
        const rx = p.r;
        const ry = p.seatedPegId !== null ? p.r * 0.46 : p.r * 0.68;
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 10 + p.flash * 10;
        ctx.strokeStyle = pal.fill;
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx - 3, ry - 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = pal.highlight;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, -1, rx - 3.5, ry - 2.5, 0, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        const grad = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.35, 2, 0, 0, p.r);
        grad.addColorStop(0, p.kind === 'PEARL' ? '#FFFFFF' : pal.highlight);
        grad.addColorStop(0.55, pal.fill);
        grad.addColorStop(1, pal.deep);

        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 10 + p.flash * 14;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.beginPath();
        ctx.ellipse(-p.r * 0.32, -p.r * 0.32, p.r * 0.28, p.r * 0.16, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  private renderBubblesAndVfx(ctx: CanvasRenderingContext2D): void {
    for (const r of this.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life * 0.78);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(1, r.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of this.bubbles) {
      ctx.save();
      ctx.globalAlpha = clamp(b.life, 0, 1);
      if (b.isConfetti) {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot || 0);
        ctx.fillStyle = b.color || '#FFFFFF';
        ctx.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2);
      } else {
        const rad = Math.max(1, b.r);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x - rad * 0.32, b.y - rad * 0.32, Math.max(0.7, rad * 0.26), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life * 1.2, 0, 1);
      ctx.font = '900 15px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#070910';
      ctx.fillText(c.text, c.x + 1, c.y + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.subtext) {
        ctx.font = '800 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.subtext, c.x, c.y + 14);
      }
      ctx.restore();
    }
  }

  private renderWaterSurfaceMeniscus(ctx: CanvasRenderingContext2D): void {
    const n = this.waveY.length;
    const bw = this.board.tankW;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bw, 0);
    for (let i = n - 1; i >= 0; i--) {
      const x = (i / (n - 1)) * bw;
      ctx.lineTo(x, WATER_SURFACE_Y + this.waveY[i]);
    }
    ctx.closePath();
    ctx.fillStyle = this.theme === 'RETRO_TOYBOX' ? 'rgba(8, 47, 73, 0.72)' : 'rgba(7, 11, 22, 0.78)';
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * bw;
      const y = WATER_SURFACE_Y + this.waveY[i];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.82)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  private renderScrollProgressIndicator(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ): void {
    const hero = this.board.pieces.find((p) => p.isHero);
    if (!hero) return;

    if (this.board.cameraMode === 'VERTICAL_SCROLL') {
      const trackX = viewW - 14;
      const trackTop = 58;
      const trackH = viewH - 96;
      const pct = clamp(1 - (hero.y - 140) / (this.board.tankH - 210), 0, 1);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      drawRoundedRect(ctx, trackX - 3, trackTop, 6, trackH, 3);
      ctx.fill();
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      drawRoundedRect(ctx, trackX - 3, trackTop + trackH * (1 - pct), 6, trackH * pct, 3);
      ctx.fill();
      ctx.restore();
    } else if (this.board.cameraMode === 'HORIZONTAL_SCROLL') {
      const trackY = viewH - 14;
      const trackLeft = 40;
      const trackW = viewW - 80;
      const pct = clamp(hero.x / (this.board.tankW - 120), 0, 1);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      drawRoundedRect(ctx, trackLeft, trackY - 3, trackW, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      drawRoundedRect(ctx, trackLeft, trackY - 3, trackW * pct, 6, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderAcrylicGlassSheen(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number
  ): void {
    ctx.save();
    const sheen = ctx.createLinearGradient(0, 0, viewW * 0.75, viewH * 0.45);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.03)');
    sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    drawRoundedRect(ctx, 5, 5, viewW - 10, viewH - 10, 19);
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // HUD SNAPSHOT
  // =========================================================================

  public getHudSnapshot(): WaterHudSnapshot {
    const bonusesCollected = this.board.bonuses.filter((bn) => bn.collected).length;
    const gateStatus: 'NONE' | 'LOCKED' | 'OPEN' =
      this.board.gates.length === 0
        ? 'NONE'
        : this.board.gates.every((g) => g.isOpen)
          ? 'OPEN'
          : 'LOCKED';

    const starsTxt = '★'.repeat(this.levelStars) + '☆'.repeat(3 - this.levelStars);
    const shareText = `AQUA ARCADE (${CARTRIDGE_META[this.cartridge].label}) — Level ${this.level} ${this.board.title} ${starsTxt} · Score ${this.score.toLocaleString()} on GAMEPAD.win`;

    return {
      phase: this.phase,
      failReason: this.failReason,
      cartridge: this.cartridge,
      theme: this.theme,
      cameraMode: this.board.cameraMode,
      level: this.level,
      boardTitle: this.board.title,
      boardKindLabel: this.board.boardKindLabel,
      goalLabel: this.board.goalLabel,
      goalProgress: this.goalProgress,
      goalTarget: this.board.goalTarget,
      score: this.score,
      bestScore: this.bestScore,
      highestLevel: this.highestLevel,
      comboCount: this.comboCount,
      timeRemainingSec: this.timeRemainingSec,
      timeLimitSec: this.board.timeLimitSec,
      levelTimeSec: this.levelTimeSec,
      parTimeSec: this.board.parTimeSec,
      lives: this.lives,
      maxLives: this.board.maxLives,
      levelStars: this.levelStars,
      bonusesCollected,
      bonusesTotal: this.board.bonuses.length,
      leftJetActive: this.isLeftJetOn(),
      rightJetActive: this.isRightJetOn(),
      sloshCooldown: clamp(this.sloshCooldown / 1.0, 0, 1),
      gateStatus,
      musicOn: this.audio.musicOn,
      sfxOn: this.audio.sfxOn,
      trackId: this.audio.trackId,
      trackName: this.audio.getCurrentTrack().name,
      dailyDate: this.dailyDate,
      dailyStreak: this.dailyStreak,
      shareText,
    };
  }

  private emitHud(): void {
    this.onHud(this.getHudSnapshot());
  }
}
