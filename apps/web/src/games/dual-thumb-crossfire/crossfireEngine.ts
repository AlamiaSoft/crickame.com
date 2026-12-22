import { soundEngine } from '../arcade-pack/soundEngine';
import seededCrossfireRaw from './seededCrossfireCharts.json';
import type {
  CrossfireHudSnapshot,
  CrossfirePhase,
  CrossfireStats,
  SeededCrossfireChart,
} from './crossfireTypes';

export const CROSSFIRE_CHARTS: SeededCrossfireChart[] =
  seededCrossfireRaw as SeededCrossfireChart[];

const STORAGE_KEY = 'dual_thumb_crossfire_stats_v1';

interface Bolt {
  id: number;
  side: 'left' | 'right';
  x: number;
  y: number;
  vx: number;
  alive: boolean;
  trail: Array<{ x: number; y: number }>;
}

type EnemyKind = 'drone' | 'heavy' | 'sprinter' | 'tempo';

interface IncomingEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  pulse: number;
  hitFlash: number;
}

interface BlastWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  deadCenter: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  sub?: string;
  color: string;
  life: number;
  maxLife: number;
}

export function loadCrossfireStats(): CrossfireStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CrossfireStats>;
      return {
        bestScore: p.bestScore ?? 0,
        bestCombo: p.bestCombo ?? 0,
        peakBpm: p.peakBpm ?? 96,
        totalDeadCenters: p.totalDeadCenters ?? 0,
        runsPlayed: p.runsPlayed ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestScore: 0,
    bestCombo: 0,
    peakBpm: 96,
    totalDeadCenters: 0,
    runsPlayed: 0,
  };
}

function saveCrossfireStats(stats: CrossfireStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export class CrossfireEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: CrossfireHudSnapshot) => void;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  private cssW = 960;
  private cssH = 640;
  private turretY = 440;
  private leftTurretX = 56;
  private rightTurretX = 904;

  private phase: CrossfirePhase = 'TITLE_MENU';
  private stats: CrossfireStats = loadCrossfireStats();
  private activeChart: SeededCrossfireChart | null = null;

  // Run state
  private score = 0;
  private hp = 5;
  private maxHp = 5;
  private combo = 0;
  private maxCombo = 0;
  private bpm = 96;
  private wave = 1;
  private enemiesCleared = 0;
  private deadCenters = 0;
  private offCenterClashes = 0;
  private missedClashes = 0;
  private feverCharge = 0;
  private feverTimer = 0;
  private lastCallout = '';
  private panicHeadline = '';

  private leftCooldown = 0;
  private rightCooldown = 0;
  private leftRecoil = 0;
  private rightRecoil = 0;
  private leftFlash = 0;
  private rightFlash = 0;

  private spawnTimer = 0;
  private beatPulse = 0;
  private runTime = 0;
  private nextId = 1;
  private screenShake = 0;
  private damageFlash = 0;

  private bolts: Bolt[] = [];
  private enemies: IncomingEnemy[] = [];
  private blasts: BlastWave[] = [];
  private sparks: Spark[] = [];
  private callouts: FloatingCallout[] = [];

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: CrossfireHudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context for Dual-Thumb Crossfire');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.handleResize();
    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = Math.max(320, rect.width || window.innerWidth);
    this.cssH = Math.max(320, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.cssW * dpr);
    this.canvas.height = Math.round(this.cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const laneWidth = Math.min(680, this.cssW - 64);
    const center = this.cssW * 0.5;
    this.leftTurretX = Math.max(38, center - laneWidth * 0.5);
    this.rightTurretX = Math.min(this.cssW - 38, center + laneWidth * 0.5);
    this.turretY = Math.round(this.cssH * 0.66);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (this.phase === 'PLAYING') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyZ') {
        e.preventDefault();
        this.fireSide('left');
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyM') {
        e.preventDefault();
        this.fireSide('right');
      } else if (e.code === 'Escape') {
        e.preventDefault();
        this.togglePause();
      }
    } else if (this.phase === 'PAUSED' && e.code === 'Escape') {
      e.preventDefault();
      this.togglePause();
    } else if (
      (this.phase === 'GAME_OVER' || this.phase === 'TITLE_MENU') &&
      (e.code === 'Space' || e.code === 'Enter')
    ) {
      e.preventDefault();
      if (this.activeChart) {
        this.startStage(this.activeChart.id);
      } else {
        this.startRun();
      }
    } else if (
      this.phase === 'STAGE_CLEAR' &&
      (e.code === 'Space' || e.code === 'Enter')
    ) {
      e.preventDefault();
      if (this.activeChart && this.activeChart.id < CROSSFIRE_CHARTS.length) {
        this.startStage(this.activeChart.id + 1);
      } else {
        this.startRun();
      }
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < this.cssW * 0.5) {
      this.fireSide('left');
    } else {
      this.fireSide('right');
    }
  };

  private initSession(chart: SeededCrossfireChart | null): void {
    soundEngine.unlock();
    this.activeChart = chart;
    this.phase = 'PLAYING';
    this.score = 0;
    this.hp = this.maxHp;
    this.combo = 0;
    this.maxCombo = 0;
    this.bpm = chart ? chart.startBpm : 96;
    this.wave = 1;
    this.enemiesCleared = 0;
    this.deadCenters = 0;
    this.offCenterClashes = 0;
    this.missedClashes = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.lastCallout = chart
      ? `TRACK #${chart.id}: CLEAR ${chart.targetClears} DRONES!`
      : 'TAP BOTH SIDES TO CLASH!';
    this.panicHeadline = '';
    this.runTime = 0;
    this.spawnTimer = 0.55;
    this.bolts = [];
    this.enemies = [];
    this.blasts = [];
    this.sparks = [];
    this.callouts = [];
    this.leftCooldown = 0;
    this.rightCooldown = 0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.emitHud();
  }

  public startRun(): void {
    this.initSession(null);
  }

  public startStage(stageId: number): void {
    const chart =
      CROSSFIRE_CHARTS.find((c) => c.id === stageId) ?? CROSSFIRE_CHARTS[0];
    this.initSession(chart);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.phase = 'TITLE_MENU';
    this.emitHud();
  }

  public fireSide(side: 'left' | 'right'): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();

    const minCooldown = this.feverTimer > 0 ? 0.11 : 0.16;
    if (side === 'left') {
      if (this.leftCooldown > 0) return;
      this.leftCooldown = minCooldown;
      this.leftRecoil = 1;
      this.leftFlash = 1;
    } else {
      if (this.rightCooldown > 0) return;
      this.rightCooldown = minCooldown;
      this.rightRecoil = 1;
      this.rightFlash = 1;
    }

    const span = this.rightTurretX - this.leftTurretX;
    // Bolt crosses half the arena in ~0.34s at base BPM, speeding up slightly with BPM
    const speedScale = 1 + Math.min(0.45, (this.bpm - 96) / 170);
    const speed = (span * 0.5 / 0.34) * speedScale;

    this.bolts.push({
      id: this.nextId++,
      side,
      x: side === 'left' ? this.leftTurretX + 26 : this.rightTurretX - 26,
      y: this.turretY,
      vx: side === 'left' ? speed : -speed,
      alive: true,
      trail: [],
    });

    soundEngine.playAirRifleShot();
  }

  private getMultiplier(): number {
    const base = Math.min(12, 1 + Math.floor(this.combo / 2));
    return this.feverTimer > 0 ? base * 2 : base;
  }

  private spawnEnemy(): void {
    const center = this.cssW * 0.5;
    const roll = Math.random();
    let kind: EnemyKind = 'drone';
    if (this.activeChart) {
      if (roll < this.activeChart.sprinterChance) {
        kind = 'sprinter';
      } else if (
        roll <
        this.activeChart.sprinterChance + this.activeChart.heavyChance
      ) {
        kind = 'heavy';
      } else if (roll > 0.92) {
        kind = 'tempo';
      }
    } else if (this.wave >= 3 && roll < 0.18) {
      kind = 'sprinter';
    } else if (this.wave >= 2 && roll < 0.38) {
      kind = 'heavy';
    } else if (roll > 0.92) {
      kind = 'tempo';
    }

    const baseSpeed = 108 + (this.bpm - 96) * 1.45;
    const vy =
      kind === 'sprinter'
        ? baseSpeed * 1.48
        : kind === 'heavy'
        ? baseSpeed * 0.78
        : baseSpeed;
    const radius =
      kind === 'heavy' ? 27 : kind === 'sprinter' ? 18 : kind === 'tempo' ? 20 : 22;

    // Slight horizontal jitter around the center clash corridor
    const jitter = (Math.random() - 0.5) * Math.min(64, (this.rightTurretX - this.leftTurretX) * 0.14);

    this.enemies.push({
      id: this.nextId++,
      kind,
      x: center + jitter,
      y: 86 + radius, // Spawn cleanly below top-center HUD pill
      vy,
      radius,
      hp: kind === 'heavy' ? 2 : 1,
      maxHp: kind === 'heavy' ? 2 : 1,
      pulse: Math.random() * Math.PI * 2,
      hitFlash: 0,
    });
  }

  private triggerClash(x: number, y: number): void {
    const center = this.cssW * 0.5;
    const offset = Math.abs(x - center);
    const deadCenterTol = this.feverTimer > 0 ? 44 : 28;
    const isDeadCenter = offset <= deadCenterTol;

    if (isDeadCenter) {
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.deadCenters += 1;
      this.feverCharge = Math.min(100, this.feverCharge + 14);
      if (this.feverCharge >= 100 && this.feverTimer <= 0) {
        this.feverTimer = 7.0;
        this.feverCharge = 100;
        soundEngine.playMelaBell();
        this.spawnCallout(center, this.turretY - 82, 'FEVER OVERDRIVE!', '2× SCORE & MEGA CLASH', '#facc15');
      }
      soundEngine.playTinDing();
    } else {
      this.offCenterClashes += 1;
      this.combo = Math.max(1, Math.floor(this.combo * 0.7));
      soundEngine.playWoodThud();
    }

    const blastRadius = isDeadCenter
      ? this.feverTimer > 0
        ? 175
        : 138
      : 84;
    const blastColor = isDeadCenter
      ? this.feverTimer > 0
        ? '#facc15'
        : '#38bdf8'
      : '#a78bfa';

    this.blasts.push({
      x,
      y,
      radius: 14,
      maxRadius: blastRadius,
      color: blastColor,
      alpha: 0.95,
      deadCenter: isDeadCenter,
    });

    this.spawnSparks(x, y, blastColor, isDeadCenter ? 24 : 12);
    this.screenShake = Math.max(this.screenShake, isDeadCenter ? 8 : 4);

    // Damage enemies inside blast radius
    let hits = 0;
    const mult = this.getMultiplier();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      const d = Math.hypot(en.x - x, en.y - y);
      if (d <= blastRadius + en.radius) {
        const dmg = isDeadCenter ? 2 : 1;
        en.hp -= dmg;
        en.hitFlash = 1;
        if (en.hp <= 0) {
          hits += 1;
          this.enemiesCleared += 1;
          const basePts =
            en.kind === 'heavy'
              ? 220
              : en.kind === 'sprinter'
              ? 180
              : en.kind === 'tempo'
              ? 300
              : 120;
          this.score += basePts * mult;
          if (en.kind === 'tempo') {
            this.hp = Math.min(this.maxHp, this.hp + 1);
            this.feverCharge = Math.min(100, this.feverCharge + 28);
          }
          this.spawnSparks(en.x, en.y, en.kind === 'tempo' ? '#facc15' : '#fb7185', 16);
          this.enemies.splice(i, 1);
        }
      }
    }

    if (hits > 0) {
      soundEngine.playBalloonPop();
      const label = isDeadCenter
        ? hits >= 2
          ? `MULTI DEAD-CENTER! ×${mult}`
          : `DEAD CENTER! ×${mult}`
        : `CLASH! +${hits}`;
      this.lastCallout = label;
      this.spawnCallout(x, y - 28, label, hits >= 2 ? `${hits} VAPORIZED` : undefined, blastColor);
    } else if (isDeadCenter) {
      this.score += 25 * mult;
      this.lastCallout = `SYNCED ×${mult}`;
      this.spawnCallout(x, y - 24, `SYNC ×${mult}`, undefined, '#38bdf8');
    } else {
      this.lastCallout = 'OFF-CENTER CLASH';
      this.spawnCallout(x, y - 22, 'OFF-CENTER', undefined, '#c084fc');
    }

    if (
      this.activeChart &&
      this.enemiesCleared >= this.activeChart.targetClears
    ) {
      this.completeStage();
      return;
    }

    this.emitHud();
  }

  private completeStage(): void {
    this.phase = 'STAGE_CLEAR';
    this.enemies = [];
    this.bolts = [];
    soundEngine.playMelaBell();
    this.panicHeadline = `TRACK #${this.activeChart?.id ?? 1} CLEARED AT ${Math.round(this.bpm)} BPM!`;
    this.stats = {
      bestScore: Math.max(this.stats.bestScore, this.score),
      bestCombo: Math.max(this.stats.bestCombo, this.maxCombo),
      peakBpm: Math.max(this.stats.peakBpm, Math.round(this.bpm)),
      totalDeadCenters: this.stats.totalDeadCenters + this.deadCenters,
      runsPlayed: this.stats.runsPlayed + 1,
    };
    saveCrossfireStats(this.stats);
    this.emitHud();
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 280;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  }

  private spawnCallout(
    x: number,
    y: number,
    text: string,
    sub: string | undefined,
    color: string
  ): void {
    this.callouts.push({
      x,
      y,
      text,
      sub,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private endRun(): void {
    this.phase = 'GAME_OVER';
    soundEngine.playPlasticSnap();

    // Generate fun viral "panic clip" headline based on what happened
    if (this.missedClashes >= 8 && this.missedClashes > this.deadCenters) {
      this.panicHeadline = `PANIC THUMBS AT ${Math.round(this.bpm)} BPM! (${this.missedClashes} FIZZLED)`;
    } else if (this.maxCombo >= 12) {
      this.panicHeadline = `RHYTHM GOD — ${this.maxCombo}× DEAD-CENTER STREAK!`;
    } else if (this.bpm >= 145) {
      this.panicHeadline = `OVERLOAD SURVIVOR — REACHED ${Math.round(this.bpm)} BPM!`;
    } else if (this.deadCenters >= 10) {
      this.panicHeadline = `SURGICAL SYNC — ${this.deadCenters} DEAD-CENTER CLASHES!`;
    } else {
      this.panicHeadline = `BREACHED ON WAVE ${this.wave} — TAP AGAIN TO INSTANT RETRY!`;
    }

    this.stats = {
      bestScore: Math.max(this.stats.bestScore, this.score),
      bestCombo: Math.max(this.stats.bestCombo, this.maxCombo),
      peakBpm: Math.max(this.stats.peakBpm, Math.round(this.bpm)),
      totalDeadCenters: this.stats.totalDeadCenters + this.deadCenters,
      runsPlayed: this.stats.runsPlayed + 1,
    };
    saveCrossfireStats(this.stats);
    this.emitHud();
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.5);
    this.leftRecoil = Math.max(0, this.leftRecoil - dt * 6);
    this.rightRecoil = Math.max(0, this.rightRecoil - dt * 6);
    this.leftFlash = Math.max(0, this.leftFlash - dt * 5);
    this.rightFlash = Math.max(0, this.rightFlash - dt * 5);
    this.screenShake = Math.max(0, this.screenShake - dt * 28);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);

    if (this.phase === 'PLAYING') {
      this.runTime += dt;
      this.leftCooldown = Math.max(0, this.leftCooldown - dt);
      this.rightCooldown = Math.max(0, this.rightCooldown - dt);

      // Escalate BPM smoothly with time & wave (or chart start->peak BPM)
      this.wave = 1 + Math.floor(this.runTime / 14);
      if (this.activeChart) {
        const prog = Math.min(
          1,
          this.enemiesCleared / Math.max(1, this.activeChart.targetClears)
        );
        this.bpm =
          this.activeChart.startBpm +
          (this.activeChart.peakBpm - this.activeChart.startBpm) * prog;
      } else {
        this.bpm = Math.min(185, 96 + this.runTime * 1.15);
      }

      if (this.feverTimer > 0) {
        this.feverTimer = Math.max(0, this.feverTimer - dt);
        this.feverCharge = (this.feverTimer / 7.0) * 100;
      }

      // Rhythm-paced enemy spawning
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.beatPulse = 1;
        const beatSec = 60 / this.bpm;
        const dblChance = this.activeChart
          ? this.activeChart.doubleBeatChance
          : this.wave >= 4
            ? 0.25
            : 0;
        const interval =
          Math.random() < dblChance ? beatSec * 0.92 : beatSec * 1.5;
        this.spawnTimer = Math.max(0.44, interval);
      }

      // Move bolts & check Left vs Right mid-air collision!
      for (const b of this.bolts) {
        if (!b.alive) continue;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 12) b.trail.shift();
        b.x += b.vx * dt;

        // If a bolt hits the opposite turret wall without clashing -> MISSED CLASH!
        if (
          (b.side === 'left' && b.x >= this.rightTurretX - 10) ||
          (b.side === 'right' && b.x <= this.leftTurretX + 10)
        ) {
          b.alive = false;
          this.missedClashes += 1;
          this.combo = 0;
          this.lastCallout = 'MISTIMED! NO CLASH';
          this.spawnSparks(b.x, b.y, '#ef4444', 8);
          this.spawnCallout(
            b.side === 'left' ? this.rightTurretX - 65 : this.leftTurretX + 65,
            this.turretY - 24,
            'FIZZLED!',
            undefined,
            '#f87171'
          );
          this.emitHud();
        }
      }

      // Pairwise Left-bolt vs Right-bolt clash detection
      for (let i = 0; i < this.bolts.length; i++) {
        const a = this.bolts[i];
        if (!a.alive || a.side !== 'left') continue;
        for (let j = 0; j < this.bolts.length; j++) {
          const b = this.bolts[j];
          if (!b.alive || b.side !== 'right') continue;
          if (Math.abs(a.x - b.x) <= 34) {
            a.alive = false;
            b.alive = false;
            const cx = (a.x + b.x) * 0.5;
            this.triggerClash(cx, this.turretY);
            break;
          }
        }
      }
      this.bolts = this.bolts.filter((b) => b.alive);

      // Update descending enemies
      const breachY = this.cssH - 36;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i];
        en.y += en.vy * dt;
        en.hitFlash = Math.max(0, en.hitFlash - dt * 5);

        if (en.y >= breachY) {
          this.enemies.splice(i, 1);
          if (en.kind !== 'tempo') {
            this.hp -= 1;
            this.combo = 0;
            this.damageFlash = 1;
            this.screenShake = Math.max(this.screenShake, 11);
            soundEngine.playPlasticSnap();
            this.spawnCallout(en.x, breachY - 32, 'BREACHED! −1 HP', undefined, '#fb7185');
            if (this.hp <= 0) {
              this.endRun();
              return;
            }
            this.emitHud();
          }
        }
      }
    }

    // FX updates
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const bl = this.blasts[i];
      bl.radius += (bl.maxRadius - bl.radius) * Math.min(1, dt * 15);
      bl.alpha -= dt * 2.4;
      if (bl.alpha <= 0) this.blasts.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 44 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;
    const center = w * 0.5;

    ctx.clearRect(0, 0, w, h);

    // Deep synth-arena backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(0.55, '#0f172a');
    bg.addColorStop(1, '#1a0b2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle Left & Right tactile thumb zone glows on tap
    if (this.leftFlash > 0) {
      const lg = ctx.createLinearGradient(0, 0, center, 0);
      lg.addColorStop(0, `rgba(244, 63, 94, ${this.leftFlash * 0.22})`);
      lg.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, center, h);
    }
    if (this.rightFlash > 0) {
      const rg = ctx.createLinearGradient(w, 0, center, 0);
      rg.addColorStop(0, `rgba(56, 189, 248, ${this.rightFlash * 0.22})`);
      rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(center, 0, center, h);
    }

    const sx = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;
    const sy = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;
    ctx.save();
    ctx.translate(sx, sy);

    // Vertical center descent lane
    const laneHalf = Math.min(115, (this.rightTurretX - this.leftTurretX) * 0.2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.fillRect(center - laneHalf, 0, laneHalf * 2, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center - laneHalf, 0);
    ctx.lineTo(center - laneHalf, h);
    ctx.moveTo(center + laneHalf, 0);
    ctx.lineTo(center + laneHalf, h);
    ctx.stroke();

    // Dead-Center Vertical Spine
    ctx.save();
    ctx.strokeStyle =
      this.feverTimer > 0
        ? 'rgba(250, 204, 21, 0.45)'
        : 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(center, 0);
    ctx.lineTo(center, h);
    ctx.stroke();
    ctx.restore();

    // Horizontal Crossfire Beam Rail
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.leftTurretX, this.turretY);
    ctx.lineTo(this.rightTurretX, this.turretY);
    ctx.stroke();

    // Center Clash Reticle (beats with BPM!)
    const reticleR = 26 + this.beatPulse * 9;
    ctx.strokeStyle =
      this.feverTimer > 0 ? '#facc15' : 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(center, this.turretY, reticleR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle =
      this.feverTimer > 0
        ? 'rgba(250, 204, 21, 0.25)'
        : 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.arc(center, this.turretY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Breach defense line at bottom
    const breachY = h - 36;
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(center - laneHalf - 16, breachY);
    ctx.lineTo(center + laneHalf + 16, breachY);
    ctx.stroke();

    // Left Turret (Rose)
    this.drawTurret(ctx, this.leftTurretX - this.leftRecoil * 10, this.turretY, 'left');
    // Right Turret (Cyan)
    this.drawTurret(ctx, this.rightTurretX + this.rightRecoil * 10, this.turretY, 'right');

    // Enemies (with crisp warp-in fade below the top-center HUD pill)
    for (const en of this.enemies) {
      const fadeEnd = 122 + en.radius;
      if (en.y < fadeEnd) {
        const warpAlpha = Math.max(0.15, Math.min(1, (en.y - (86 + en.radius)) / 36));
        ctx.save();
        ctx.globalAlpha = warpAlpha;
        this.drawEnemy(ctx, en);
        ctx.restore();
      } else {
        this.drawEnemy(ctx, en);
      }
    }

    // Bolts
    for (const b of this.bolts) {
      const col = b.side === 'left' ? '#fb7185' : '#38bdf8';
      if (b.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < b.trail.length; i++) {
          ctx.strokeStyle =
            b.side === 'left'
              ? `rgba(251, 113, 133, ${(i / b.trail.length) * 0.75})`
              : `rgba(56, 189, 248, ${(i / b.trail.length) * 0.75})`;
          ctx.lineWidth = (i / b.trail.length) * 11;
          ctx.beginPath();
          ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
          ctx.lineTo(b.trail[i].x, b.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Blasts
    for (const bl of this.blasts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, bl.alpha * 0.26);
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = Math.max(0, bl.alpha);
      ctx.strokeStyle = bl.color;
      ctx.lineWidth = bl.deadCenter ? 5 : 3;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sparks
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Callouts
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 20px Inter, system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.sub) {
        ctx.font = '800 12px Inter, system-ui, sans-serif';
        ctx.strokeText(c.sub, c.x, c.y + 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.sub, c.x, c.y + 18);
      }
      ctx.restore();
    }

    ctx.restore();

    // Red damage vignette
    if (this.damageFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${this.damageFlash * 0.28})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawTurret(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: 'left' | 'right'
  ): void {
    const dir = side === 'left' ? 1 : -1;
    const primary = side === 'left' ? '#f43f5e' : '#0ea5e9';
    const bright = side === 'left' ? '#fecdd3' : '#bae6fd';

    ctx.save();
    ctx.translate(x, y);

    // Barrel
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(dir > 0 ? 4 : -34, -9, 30, 18, 5);
    ctx.fill();
    ctx.stroke();

    // Turret core housing
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Glowing inner core
    ctx.fillStyle = bright;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    // Key hint label below turret
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(side === 'left' ? 'L · [A]' : 'R · [D]', 0, 40);

    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, en: IncomingEnemy): void {
    ctx.save();
    ctx.translate(en.x, en.y);

    const flash = en.hitFlash > 0;
    if (en.kind === 'drone') {
      ctx.rotate(Math.PI * 0.25 + Math.sin(this.elapsed * 4 + en.pulse) * 0.12);
      ctx.fillStyle = flash ? '#ffffff' : '#6366f1';
      ctx.strokeStyle = '#c7d2fe';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-en.radius * 0.72, -en.radius * 0.72, en.radius * 1.44, en.radius * 1.44);
      ctx.strokeRect(-en.radius * 0.72, -en.radius * 0.72, en.radius * 1.44, en.radius * 1.44);
    } else if (en.kind === 'heavy') {
      ctx.fillStyle = flash ? '#ffffff' : '#d97706';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + this.elapsed * 0.8;
        const px = Math.cos(a) * en.radius;
        const py = Math.sin(a) * en.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${en.hp}`, 0, 1);
    } else if (en.kind === 'sprinter') {
      ctx.fillStyle = flash ? '#ffffff' : '#e11d48';
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, en.radius + 4);
      ctx.lineTo(-en.radius, -en.radius * 0.75);
      ctx.lineTo(0, -en.radius * 0.25);
      ctx.lineTo(en.radius, -en.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Gold Tempo Orb
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, en.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+HP', 0, 1);
    }

    ctx.restore();
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private emitHud(): void {
    this.onHudUpdate({
      phase: this.phase,
      stageId: this.activeChart ? this.activeChart.id : null,
      stageName: this.activeChart ? this.activeChart.name : 'Endless Arcade',
      targetClears: this.activeChart ? this.activeChart.targetClears : 0,
      hasNextStage: this.activeChart
        ? this.activeChart.id < CROSSFIRE_CHARTS.length
        : false,
      score: this.score,
      bestScore: Math.max(this.stats.bestScore, this.score),
      hp: this.hp,
      maxHp: this.maxHp,
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: this.getMultiplier(),
      bpm: Math.round(this.bpm),
      wave: this.wave,
      enemiesCleared: this.enemiesCleared,
      deadCenters: this.deadCenters,
      offCenterClashes: this.offCenterClashes,
      missedClashes: this.missedClashes,
      feverCharge: Math.round(this.feverCharge),
      feverActive: this.feverTimer > 0,
      lastCallout: this.lastCallout,
      panicHeadline: this.panicHeadline,
      stats: this.stats,
    });
  }
}
