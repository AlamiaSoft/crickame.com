import { soundEngine } from '../arcade-pack/soundEngine';
import {
  buildDailyMagnetLevel,
  buildSeededDailyLeaderboard,
  getTodayDateKey,
  loadMagnetProgress,
  MAGNET_LEVELS,
  MAGNET_WORLD_H,
  MAGNET_WORLD_W,
  recordMagnetClear,
} from './magnetLevels';
import type {
  MagnetHudSnapshot,
  MagnetLevelDef,
  MagnetPhase,
  MagnetProgress,
  Polarity,
} from './magnetTypes';

interface SimOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  polarity: Polarity;
  anchored: boolean;
  strength: number;
  isFired: boolean;
  alive: boolean;
  trail: Array<{ x: number; y: number }>;
  pulsePhase: number;
}

interface SimTarget {
  id: number;
  x: number;
  y: number;
  radius: number;
  polarity: Polarity | 'neutral';
  alive: boolean;
  hitFlash: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

const MAGNETIC_CONSTANT = 260000;
const MAX_PULL_DIST = 165;
const LAUNCH_SPEED_SCALE = 5.4;

export class MagnetSlingshotEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: MagnetHudSnapshot) => void;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  // Viewport transform from logical 1000x620 -> canvas CSS pixels
  private viewScale = 1;
  private viewOffX = 0;
  private viewOffY = 0;
  private cssW = 1000;
  private cssH = 620;

  private phase: MagnetPhase = 'LEVEL_SELECT';
  private level: MagnetLevelDef = MAGNET_LEVELS[0];
  private progress: MagnetProgress = loadMagnetProgress();

  private polarity: Polarity = 'north';
  private movesUsed = 0;
  private score = 0;
  private starsEarned = 0;
  private shotInFlight = false;
  private shotTimer = 0;
  private shotTargetsHit = 0;
  private shotOrbCollisions = 0;
  private lastChainCount = 0;
  private wasMegaClear = false;
  private nextOrbId = 1;

  private orbs: SimOrb[] = [];
  private targets: SimTarget[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private banners: FloatingBanner[] = [];
  private screenShake = 0;

  // Slingshot drag state
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragStartWorld = { x: 0, y: 0 };
  private dragCurrWorld = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: MagnetHudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for Magnet Slingshot');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.loadLevel(MAGNET_LEVELS[0], 'LEVEL_SELECT');
    this.handleResize();
    this.bindEvents();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = Math.max(320, rect.width || window.innerWidth);
    this.cssH = Math.max(320, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.cssW * dpr);
    this.canvas.height = Math.round(this.cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padTop = 76;
    const padBottom = 34;
    const padSide = 24;
    const availW = Math.max(260, this.cssW - padSide * 2);
    const availH = Math.max(220, this.cssH - padTop - padBottom);
    this.viewScale = Math.min(availW / MAGNET_WORLD_W, availH / MAGNET_WORLD_H);
    this.viewOffX = (this.cssW - MAGNET_WORLD_W * this.viewScale) * 0.5;
    this.viewOffY = padTop + (availH - MAGNET_WORLD_H * this.viewScale) * 0.5;
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewOffX) / this.viewScale,
      y: (sy - this.viewOffY) / this.viewScale,
    };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.phase === 'PLAYING') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePolarity();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        this.restartStage();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.togglePause();
      }
    } else if (this.phase === 'PAUSED' && e.code === 'Escape') {
      e.preventDefault();
      this.togglePause();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING' || this.shotInFlight) return;
    soundEngine.unlock();
    const w = this.screenToWorld(e.clientX, e.clientY);
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.dragStartWorld = w;
    this.dragCurrWorld = w;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    this.dragCurrWorld = this.screenToWorld(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    this.dragging = false;
    this.dragPointerId = null;

    if (this.phase !== 'PLAYING' || this.shotInFlight) return;
    const launch = this.computeLaunchVelocity();
    if (!launch) return;

    this.fireOrb(launch.vx, launch.vy);
  };

  private computeLaunchVelocity(): { vx: number; vy: number; powerRatio: number } | null {
    // Allow either direct pull-back from anywhere OR dragging relative to launcher
    const dx = this.dragStartWorld.x - this.dragCurrWorld.x;
    const dy = this.dragStartWorld.y - this.dragCurrWorld.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) return null;
    const clamped = Math.min(dist, MAX_PULL_DIST);
    const nx = dx / dist;
    const ny = dy / dist;
    return {
      vx: nx * clamped * LAUNCH_SPEED_SCALE,
      vy: ny * clamped * LAUNCH_SPEED_SCALE,
      powerRatio: clamped / MAX_PULL_DIST,
    };
  }

  public startLevel(index: number): void {
    const def = MAGNET_LEVELS[Math.max(0, Math.min(MAGNET_LEVELS.length - 1, index))];
    this.loadLevel(def, 'PLAYING');
  }

  public startDailyChallenge(): void {
    const daily = buildDailyMagnetLevel(getTodayDateKey());
    this.loadLevel(daily, 'PLAYING');
  }

  public openLevelSelect(): void {
    this.phase = 'LEVEL_SELECT';
    this.dragging = false;
    this.emitHud();
  }

  public restartStage(): void {
    this.loadLevel(this.level, 'PLAYING');
  }

  public nextStage(): void {
    if (this.level.isDaily) {
      this.openLevelSelect();
      return;
    }
    const nextIdx = (this.level.index % MAGNET_LEVELS.length);
    this.loadLevel(MAGNET_LEVELS[nextIdx], 'PLAYING');
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.dragging = false;
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public togglePolarity(): void {
    if (this.shotInFlight) return;
    this.polarity = this.polarity === 'north' ? 'south' : 'north';
    soundEngine.playTinDing();
    this.emitHud();
  }

  public skipSettle(): void {
    if (!this.shotInFlight) return;
    this.finishShot();
  }

  private loadLevel(def: MagnetLevelDef, nextPhase: MagnetPhase): void {
    this.level = def;
    this.phase = nextPhase;
    this.polarity = def.defaultPolarity;
    this.movesUsed = 0;
    this.score = 0;
    this.starsEarned = 0;
    this.shotInFlight = false;
    this.shotTimer = 0;
    this.shotTargetsHit = 0;
    this.shotOrbCollisions = 0;
    this.lastChainCount = 0;
    this.wasMegaClear = false;
    this.dragging = false;
    this.nextOrbId = 1;
    this.particles = [];
    this.shockwaves = [];
    this.banners = [];

    this.orbs = def.fieldOrbs.map((o) => ({
      id: this.nextOrbId++,
      x: o.x,
      y: o.y,
      vx: 0,
      vy: 0,
      radius: o.radius ?? 19,
      polarity: o.polarity,
      anchored: Boolean(o.anchored),
      strength: o.strength ?? 1.0,
      isFired: false,
      alive: true,
      trail: [],
      pulsePhase: Math.random() * Math.PI * 2,
    }));

    this.targets = def.targets.map((t, idx) => ({
      id: idx + 1,
      x: t.x,
      y: t.y,
      radius: t.radius ?? 22,
      polarity: t.polarity ?? 'neutral',
      alive: true,
      hitFlash: 0,
    }));

    this.emitHud();
  }

  private fireOrb(vx: number, vy: number): void {
    this.movesUsed += 1;
    this.shotInFlight = true;
    this.shotTimer = 0;
    this.shotTargetsHit = 0;
    this.shotOrbCollisions = 0;
    this.lastChainCount = 0;

    // Remove previous fired orb so the board stays clean
    this.orbs = this.orbs.filter((o) => !o.isFired);

    const fired: SimOrb = {
      id: this.nextOrbId++,
      x: this.level.launcher.x,
      y: this.level.launcher.y,
      vx,
      vy,
      radius: 17,
      polarity: this.polarity,
      anchored: false,
      strength: 1.05,
      isFired: true,
      alive: true,
      trail: [],
      pulsePhase: 0,
    };
    this.orbs.push(fired);

    soundEngine.playAirRifleShot();
    this.spawnShockwave(
      fired.x,
      fired.y,
      46,
      this.polarity === 'north' ? '#fb7185' : '#38bdf8'
    );
    this.emitHud();
  }

  private computeMagneticForceOn(
    x: number,
    y: number,
    pol: Polarity,
    ignoreId: number,
    sources: SimOrb[],
    targets: SimTarget[]
  ): { ax: number; ay: number } {
    let ax = 0;
    let ay = 0;

    for (const s of sources) {
      if (!s.alive || s.id === ignoreId) continue;
      const dx = s.x - x;
      const dy = s.y - y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);
      if (dist < 18 || dist > 330) continue;
      // Opposite poles attract (+1), same poles repel (-1)
      const sign = s.polarity !== pol ? 1 : -1;
      const falloff = 1 - dist / 330;
      const mag = (MAGNETIC_CONSTANT * s.strength * falloff) / (distSq + 2600);
      ax += (dx / dist) * mag * sign;
      ay += (dy / dist) * mag * sign;
    }

    for (const t of targets) {
      if (!t.alive || t.polarity === 'neutral') continue;
      const dx = t.x - x;
      const dy = t.y - y;
      const distSq = dx * dx + dy * dy;
      const dist = Math.sqrt(distSq);
      if (dist < 22 || dist > 230) continue;
      const sign = t.polarity !== pol ? 1 : -1;
      const falloff = 1 - dist / 230;
      const mag = (MAGNETIC_CONSTANT * 0.58 * falloff) / (distSq + 3200);
      ax += (dx / dist) * mag * sign;
      ay += (dy / dist) * mag * sign;
    }

    return { ax, ay };
  }

  private stepPhysics(dt: number): void {
    const substeps = 4;
    const h = dt / substeps;

    for (let step = 0; step < substeps; step++) {
      // 1. Magnetic accelerations
      const accels = this.orbs.map((o) => {
        if (!o.alive || o.anchored) return { ax: 0, ay: 0 };
        // Resting mobile field orbs only experience magnetic drag once nudged or when a fired orb is near
        const f = this.computeMagneticForceOn(
          o.x,
          o.y,
          o.polarity,
          o.id,
          this.orbs,
          this.targets
        );
        const factor = o.isFired ? 1.0 : 0.42;
        return { ax: f.ax * factor, ay: f.ay * factor };
      });

      // 2. Integrate velocities & positions
      for (let i = 0; i < this.orbs.length; i++) {
        const o = this.orbs[i];
        if (!o.alive || o.anchored) continue;
        o.vx += accels[i].ax * h;
        o.vy += accels[i].ay * h;

        const drag = Math.pow(0.992, h * 60);
        o.vx *= drag;
        o.vy *= drag;

        // Clamp extreme slingshot velocities
        const spd = Math.hypot(o.vx, o.vy);
        if (spd > 1180) {
          o.vx = (o.vx / spd) * 1180;
          o.vy = (o.vy / spd) * 1180;
        }

        o.x += o.vx * h;
        o.y += o.vy * h;

        // Arena bounds reflection
        const pad = o.radius + 10;
        if (o.x < pad) {
          o.x = pad;
          o.vx = Math.abs(o.vx) * 0.86;
          soundEngine.playWoodThud();
        } else if (o.x > MAGNET_WORLD_W - pad) {
          o.x = MAGNET_WORLD_W - pad;
          o.vx = -Math.abs(o.vx) * 0.86;
          soundEngine.playWoodThud();
        }
        if (o.y < pad) {
          o.y = pad;
          o.vy = Math.abs(o.vy) * 0.86;
          soundEngine.playWoodThud();
        } else if (o.y > MAGNET_WORLD_H - pad) {
          o.y = MAGNET_WORLD_H - pad;
          o.vy = -Math.abs(o.vy) * 0.86;
          soundEngine.playWoodThud();
        }

        // Obstacles
        for (const obs of this.level.obstacles) {
          if (obs.kind === 'wall' && obs.w && obs.h) {
            const cx = Math.max(obs.x, Math.min(o.x, obs.x + obs.w));
            const cy = Math.max(obs.y, Math.min(o.y, obs.y + obs.h));
            const dx = o.x - cx;
            const dy = o.y - cy;
            const d2 = dx * dx + dy * dy;
            if (d2 < o.radius * o.radius) {
              const d = Math.sqrt(d2) || 0.001;
              const nx = dx / d;
              const ny = dy / d;
              o.x = cx + nx * o.radius;
              o.y = cy + ny * o.radius;
              const vn = o.vx * nx + o.vy * ny;
              if (vn < 0) {
                o.vx -= 1.88 * vn * nx;
                o.vy -= 1.88 * vn * ny;
                soundEngine.playWoodThud();
              }
            }
          } else if (obs.kind === 'bumper' && obs.r) {
            const dx = o.x - obs.x;
            const dy = o.y - obs.y;
            const d = Math.hypot(dx, dy);
            const minD = o.radius + obs.r;
            if (d < minD && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              o.x = obs.x + nx * minD;
              o.y = obs.y + ny * minD;
              const vn = o.vx * nx + o.vy * ny;
              if (vn < 0) {
                o.vx -= 2.25 * vn * nx;
                o.vy -= 2.25 * vn * ny;
                // Add kick boost
                o.vx += nx * 135;
                o.vy += ny * 135;
                soundEngine.playTinDing();
                this.spawnShockwave(obs.x, obs.y, obs.r + 36, '#facc15');
                this.screenShake = Math.max(this.screenShake, 5);
              }
            }
          } else if (obs.kind === 'hazard_pit' && obs.r) {
            const dx = obs.x - o.x;
            const dy = obs.y - o.y;
            const d = Math.hypot(dx, dy);
            if (d < obs.r * 1.45 && d > 1) {
              // Subtle gravity pull near void rim
              const pull = (1 - d / (obs.r * 1.45)) * 420;
              o.vx += (dx / d) * pull * h;
              o.vy += (dy / d) * pull * h;
            }
            if (d < obs.r - 4) {
              o.alive = false;
              soundEngine.playPlasticSnap();
              this.spawnBurst(o.x, o.y, '#a855f7', 16);
              this.spawnBanner(o.x, o.y - 12, 'VOID LOST', '#c084fc', 0.9);
            }
          }
        }
      }

      // 3. Orb-to-orb elastic chain collisions!
      for (let i = 0; i < this.orbs.length; i++) {
        const a = this.orbs[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < this.orbs.length; j++) {
          const b = this.orbs[j];
          if (!b.alive) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = a.radius + b.radius;
          if (d < minD && d > 0.001) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = minD - d;
            if (!a.anchored && !b.anchored) {
              a.x -= nx * overlap * 0.5;
              a.y -= ny * overlap * 0.5;
              b.x += nx * overlap * 0.5;
              b.y += ny * overlap * 0.5;
            } else if (a.anchored && !b.anchored) {
              b.x += nx * overlap;
              b.y += ny * overlap;
            } else if (!a.anchored && b.anchored) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
            }

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const restitution = 1.08; // slight magnetic slingshot kick!
              if (!a.anchored && !b.anchored) {
                const jImp = -((1 + restitution) * vn) * 0.5;
                a.vx -= jImp * nx;
                a.vy -= jImp * ny;
                b.vx += jImp * nx;
                b.vy += jImp * ny;
              } else if (a.anchored && !b.anchored) {
                b.vx -= (1 + restitution) * vn * nx;
                b.vy -= (1 + restitution) * vn * ny;
              } else if (!a.anchored && b.anchored) {
                a.vx += (1 + restitution) * vn * nx;
                a.vy += (1 + restitution) * vn * ny;
              }

              this.shotOrbCollisions += 1;
              soundEngine.playTinDing();
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              this.spawnShockwave(mx, my, 42, '#f8fafc');
              this.spawnBurst(mx, my, '#38bdf8', 8);
              this.screenShake = Math.max(this.screenShake, 4.5);
            }
          }
        }
      }

      // 4. Orb-to-target hits
      for (const o of this.orbs) {
        if (!o.alive || o.anchored) continue;
        for (const t of this.targets) {
          if (!t.alive) continue;
          const d = Math.hypot(o.x - t.x, o.y - t.y);
          if (d <= o.radius + t.radius + 3) {
            t.alive = false;
            this.shotTargetsHit += 1;
            this.lastChainCount = this.shotTargetsHit;
            const chainBonus = this.shotTargetsHit >= 2 ? this.shotTargetsHit * 350 : 0;
            this.score += 500 + chainBonus;
            soundEngine.playBalloonPop();
            this.spawnBurst(t.x, t.y, '#34d399', 22);
            this.spawnShockwave(t.x, t.y, 78, '#34d399');
            this.screenShake = Math.max(this.screenShake, 7);

            if (this.shotTargetsHit >= 3 || (this.shotTargetsHit >= 2 && this.shotOrbCollisions >= 2)) {
              this.wasMegaClear = true;
              soundEngine.playMelaBell();
              this.spawnBanner(t.x, t.y - 22, 'MEGA CLEAR!', '#facc15', 1.35);
            } else if (this.shotTargetsHit === 2) {
              this.spawnBanner(t.x, t.y - 20, 'CHAIN ×2!', '#38bdf8', 1.15);
            } else {
              this.spawnBanner(t.x, t.y - 18, '+500', '#34d399', 0.95);
            }
            this.emitHud();
          }
        }
      }
    }

    // Record trails
    for (const o of this.orbs) {
      if (!o.alive || o.anchored) continue;
      const spd = Math.hypot(o.vx, o.vy);
      if (spd > 28) {
        o.trail.push({ x: o.x, y: o.y });
        if (o.trail.length > 26) o.trail.shift();
      } else if (o.trail.length > 0) {
        o.trail.shift();
      }
    }
  }

  private checkShotComplete(dt: number): void {
    if (!this.shotInFlight) return;
    this.shotTimer += dt;

    const remaining = this.targets.filter((t) => t.alive).length;
    if (remaining === 0 && this.shotTimer > 0.45) {
      this.finishShot();
      return;
    }

    let maxSpeed = 0;
    let anyMobileAlive = false;
    for (const o of this.orbs) {
      if (!o.alive || o.anchored) continue;
      anyMobileAlive = true;
      const spd = Math.hypot(o.vx, o.vy);
      if (spd > maxSpeed) maxSpeed = spd;
    }

    if (!anyMobileAlive || (this.shotTimer > 0.65 && maxSpeed < 22) || this.shotTimer > 5.4) {
      this.finishShot();
    }
  }

  private finishShot(): void {
    this.shotInFlight = false;
    this.shotTimer = 0;

    // Halt residual creep on field orbs
    for (const o of this.orbs) {
      if (!o.anchored) {
        o.vx = 0;
        o.vy = 0;
      }
    }

    const remaining = this.targets.filter((t) => t.alive).length;
    if (remaining === 0) {
      const movesBonus = Math.max(0, this.level.maxMoves - this.movesUsed) * 450;
      const parBonus = this.movesUsed <= this.level.parMoves ? 800 : 0;
      this.score += movesBonus + parBonus;
      this.starsEarned =
        this.movesUsed <= this.level.parMoves
          ? 3
          : this.movesUsed <= this.level.parMoves + 1
          ? 2
          : 1;
      if (this.movesUsed === 1 && this.targets.length >= 2) {
        this.wasMegaClear = true;
      }
      this.progress = recordMagnetClear(
        this.level,
        this.movesUsed,
        this.score,
        this.targets.length,
        this.wasMegaClear
      );
      this.phase = 'STAGE_CLEAR';
      soundEngine.playWaveClear();
      this.emitHud();
      return;
    }

    if (this.movesUsed >= this.level.maxMoves) {
      this.phase = 'OUT_OF_MOVES';
      soundEngine.playPlasticSnap();
      this.emitHud();
      return;
    }

    this.emitHud();
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 80 + Math.random() * 230;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      color,
      alpha: 0.9,
    });
  }

  private spawnBanner(
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number
  ): void {
    this.banners.push({
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
      scale,
    });
  }

  private simulatePreviewTrajectory(): Array<{ x: number; y: number }> {
    const launch = this.computeLaunchVelocity();
    if (!launch) return [];

    const pts: Array<{ x: number; y: number }> = [];
    let x = this.level.launcher.x;
    let y = this.level.launcher.y;
    let vx = launch.vx;
    let vy = launch.vy;
    const h = 1 / 60;

    for (let i = 0; i < 42; i++) {
      const f = this.computeMagneticForceOn(
        x,
        y,
        this.polarity,
        -1,
        this.orbs,
        this.targets
      );
      vx += f.ax * h;
      vy += f.ay * h;
      vx *= 0.992;
      vy *= 0.992;
      x += vx * h;
      y += vy * h;

      if (x < 24 || x > MAGNET_WORLD_W - 24) vx = -vx * 0.85;
      if (y < 24 || y > MAGNET_WORLD_H - 24) vy = -vy * 0.85;
      x = Math.max(24, Math.min(MAGNET_WORLD_W - 24, x));
      y = Math.max(24, Math.min(MAGNET_WORLD_H - 24, y));

      if (i % 2 === 0) pts.push({ x, y });

      // Stop preview if it enters a wall or pit
      let stop = false;
      for (const obs of this.level.obstacles) {
        if (obs.kind === 'wall' && obs.w && obs.h) {
          if (x > obs.x - 14 && x < obs.x + obs.w + 14 && y > obs.y - 14 && y < obs.y + obs.h + 14) {
            stop = true;
            break;
          }
        } else if (obs.kind === 'hazard_pit' && obs.r) {
          if (Math.hypot(x - obs.x, y - obs.y) < obs.r) {
            stop = true;
            break;
          }
        }
      }
      if (stop) break;
    }
    return pts;
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.phase === 'PLAYING') {
      if (this.shotInFlight) {
        this.stepPhysics(dt);
        this.checkShotComplete(dt);
      }
    }

    // Update FX
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 11);
      s.alpha -= dt * 1.9;
      if (s.alpha <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      b.life -= dt;
      b.y -= 36 * dt;
      if (b.life <= 0) this.banners.splice(i, 1);
    }
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 26);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssW, this.cssH);

    // Background laboratory slate
    const bgGrad = ctx.createRadialGradient(
      this.cssW * 0.5,
      this.cssH * 0.45,
      80,
      this.cssW * 0.5,
      this.cssH * 0.5,
      Math.max(this.cssW, this.cssH) * 0.78
    );
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;

    ctx.save();
    ctx.translate(this.viewOffX + shakeX, this.viewOffY + shakeY);
    ctx.scale(this.viewScale, this.viewScale);

    // Arena frame
    ctx.fillStyle = '#091122';
    ctx.beginPath();
    ctx.roundRect(0, 0, MAGNET_WORLD_W, MAGNET_WORLD_H, 22);
    ctx.fill();

    // Subtle polar field grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 50; x < MAGNET_WORLD_W; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAGNET_WORLD_H);
      ctx.stroke();
    }
    for (let y = 50; y < MAGNET_WORLD_H; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MAGNET_WORLD_W, y);
      ctx.stroke();
    }

    // Arena glowing border
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(1.5, 1.5, MAGNET_WORLD_W - 3, MAGNET_WORLD_H - 3, 22);
    ctx.stroke();

    // Magnetic field aura rings around all orbs
    for (const o of this.orbs) {
      if (!o.alive) continue;
      const baseColor = o.polarity === 'north' ? '251, 113, 133' : '56, 189, 248';
      const fieldR = o.anchored ? 165 : 115;
      const pulse = 0.85 + 0.15 * Math.sin(this.elapsed * 3.2 + o.pulsePhase);
      const grad = ctx.createRadialGradient(o.x, o.y, o.radius, o.x, o.y, fieldR * pulse);
      grad.addColorStop(0, `rgba(${baseColor}, 0.22)`);
      grad.addColorStop(0.65, `rgba(${baseColor}, 0.06)`);
      grad.addColorStop(1, `rgba(${baseColor}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(o.x, o.y, fieldR * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Dashed magnetic flux ring
      ctx.save();
      ctx.strokeStyle = `rgba(${baseColor}, ${o.anchored ? 0.34 : 0.22})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius + 32, this.elapsed * (o.polarity === 'north' ? 0.6 : -0.6), this.elapsed * (o.polarity === 'north' ? 0.6 : -0.6) + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Obstacles
    for (const obs of this.level.obstacles) {
      if (obs.kind === 'wall' && obs.w && obs.h) {
        const wGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
        wGrad.addColorStop(0, '#475569');
        wGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 8);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (obs.kind === 'bumper' && obs.r) {
        const bGrad = ctx.createRadialGradient(obs.x - 5, obs.y - 5, 3, obs.x, obs.y, obs.r);
        bGrad.addColorStop(0, '#fef08a');
        bGrad.addColorStop(0.55, '#eab308');
        bGrad.addColorStop(1, '#854d0e');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (obs.kind === 'hazard_pit' && obs.r) {
        const pGrad = ctx.createRadialGradient(obs.x, obs.y, 4, obs.x, obs.y, obs.r);
        pGrad.addColorStop(0, '#020617');
        pGrad.addColorStop(0.7, '#3b0764');
        pGrad.addColorStop(1, 'rgba(168, 85, 247, 0.15)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();

        // Swirling vortex rings
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r - 4, -this.elapsed * 1.8, -this.elapsed * 1.8 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Targets
    for (const t of this.targets) {
      if (!t.alive) continue;
      const ringColor =
        t.polarity === 'north'
          ? '#fb7185'
          : t.polarity === 'south'
          ? '#38bdf8'
          : '#34d399';
      const glow = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, t.radius + 14);
      glow.addColorStop(0, `${ringColor}55`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Inner diamond core
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(this.elapsed * 1.4);
      ctx.fillStyle = '#a7f3d0';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();

      if (t.polarity !== 'neutral') {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.polarity === 'north' ? '+' : '−', t.x, t.y + 1);
      }
    }

    // Launcher pad & ready orb
    const lx = this.level.launcher.x;
    const ly = this.level.launcher.y;
    const readyColor = this.polarity === 'north' ? '#fb7185' : '#38bdf8';

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 34, 0, Math.PI * 2);
    ctx.stroke();

    if (!this.shotInFlight) {
      // Slingshot band + magnetic curved trajectory preview
      if (this.dragging) {
        const launch = this.computeLaunchVelocity();
        if (launch) {
          const pullDx = this.dragCurrWorld.x - this.dragStartWorld.x;
          const pullDy = this.dragCurrWorld.y - this.dragStartWorld.y;
          const d = Math.hypot(pullDx, pullDy);
          const clamp = Math.min(d, MAX_PULL_DIST);
          const hx = lx + (pullDx / (d || 1)) * clamp * 0.48;
          const hy = ly + (pullDy / (d || 1)) * clamp * 0.48;

          // Elastic slingshot cord
          ctx.strokeStyle = readyColor;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 24);
          ctx.lineTo(hx, hy);
          ctx.lineTo(lx, ly + 24);
          ctx.stroke();

          // Curved trajectory dots
          const pts = this.simulatePreviewTrajectory();
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const alpha = Math.max(0.15, 1 - i / pts.length);
            ctx.fillStyle =
              this.polarity === 'north'
                ? `rgba(251, 113, 133, ${alpha})`
                : `rgba(56, 189, 248, ${alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.5 - (i / pts.length) * 2.2, 0, Math.PI * 2);
            ctx.fill();
          }

          this.drawOrbBody(ctx, hx, hy, 17, this.polarity, false);
        } else {
          this.drawOrbBody(ctx, lx, ly, 17, this.polarity, false);
        }
      } else {
        this.drawOrbBody(ctx, lx, ly, 17, this.polarity, false);
      }
    }

    // Active orbs & trails
    for (const o of this.orbs) {
      if (!o.alive) continue;
      if (o.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < o.trail.length; i++) {
          const alpha = (i / o.trail.length) * 0.6;
          ctx.strokeStyle =
            o.polarity === 'north'
              ? `rgba(251, 113, 133, ${alpha})`
              : `rgba(56, 189, 248, ${alpha})`;
          ctx.lineWidth = (i / o.trail.length) * (o.radius * 0.85);
          ctx.beginPath();
          ctx.moveTo(o.trail[i - 1].x, o.trail[i - 1].y);
          ctx.lineTo(o.trail[i].x, o.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
      this.drawOrbBody(ctx, o.x, o.y, o.radius, o.polarity, o.anchored);
    }

    // Shockwaves
    for (const s of this.shockwaves) {
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating banners
    for (const b of this.banners) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.font = `900 ${Math.round(22 * b.scale)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.strokeText(b.text, b.x, b.y);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, b.x, b.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawOrbBody(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    pol: Polarity,
    anchored: boolean
  ): void {
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 2, x, y, r);
    if (pol === 'north') {
      grad.addColorStop(0, '#fecdd3');
      grad.addColorStop(0.5, '#f43f5e');
      grad.addColorStop(1, '#881337');
    } else {
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.5, '#0ea5e9');
      grad.addColorStop(1, '#0c4a6e');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = anchored ? '#f8fafc' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = anchored ? 3 : 2;
    ctx.stroke();

    if (anchored) {
      // Anchor bolt ring
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(r * 1.1)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pol === 'north' ? '+' : '−', x, y + 1);
  }

  private emitHud(): void {
    const today = getTodayDateKey();
    const dailyDate = this.level.dailyDate ?? today;
    const leaderboard = buildSeededDailyLeaderboard(
      dailyDate,
      this.progress.dailyEntries[dailyDate] ?? []
    );

    this.onHudUpdate({
      phase: this.phase,
      levelId: this.level.id,
      levelIndex: this.level.index,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      isDaily: Boolean(this.level.isDaily),
      dailyDate,
      hint: this.level.hint,
      polarity: this.polarity,
      movesUsed: this.movesUsed,
      parMoves: this.level.parMoves,
      maxMoves: this.level.maxMoves,
      targetsRemaining: this.targets.filter((t) => t.alive).length,
      targetsTotal: this.targets.length,
      shotInFlight: this.shotInFlight,
      lastChainCount: this.lastChainCount,
      wasMegaClear: this.wasMegaClear,
      score: this.score,
      starsEarned: this.starsEarned,
      progress: this.progress,
      leaderboard,
    });
  }
}
