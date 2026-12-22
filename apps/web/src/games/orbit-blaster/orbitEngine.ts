import { soundEngine } from '../arcade-pack/soundEngine';
import seededOrbitRaw from './seededOrbitStages.json';
import type {
  OrbitHudSnapshot,
  OrbitPhase,
  OrbitProgress,
} from './orbitTypes';

export interface SeededOrbitStageDef {
  stage: number;
  name: string;
  isBossStage: boolean;
  bossName: string | null;
  coreHp: number;
  turretSpeed: number;
  rings: Array<{
    radiusFactor: number;
    thickness: number;
    baseSpeed: number;
    direction: 1 | -1;
    pattern: 'steady' | 'stutter' | 'reverse_trap';
    reverseInterval: number;
    color: string;
    arcCount: number;
    arcSpanRad: number;
  }>;
}

export const ORBIT_STAGES: SeededOrbitStageDef[] =
  seededOrbitRaw as SeededOrbitStageDef[];

interface ShieldArc {
  startAngle: number; // relative to ring angle
  span: number; // radians
}

interface ShieldRing {
  radius: number;
  thickness: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  pattern: 'steady' | 'stutter' | 'reverse_trap';
  reverseTimer: number;
  reverseInterval: number;
  warningTimer: number;
  color: string;
  arcs: ShieldArc[];
}

interface CoreBolt {
  angle: number; // radial spoke angle from center
  dist: number; // current distance from center
  speed: number;
  checkedRings: Set<number>;
  alive: boolean;
}

interface OrbitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface OrbitCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const STORAGE_KEY = 'orbit_blaster_progress_v1';

export function loadOrbitProgress(): OrbitProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { bestStage: 1, bestScore: 0, totalNearMisses: 0, bossesShattered: 0 };
    }
    const p = JSON.parse(raw) as Partial<OrbitProgress>;
    return {
      bestStage: p.bestStage ?? 1,
      bestScore: p.bestScore ?? 0,
      totalNearMisses: p.totalNearMisses ?? 0,
      bossesShattered: p.bossesShattered ?? 0,
    };
  } catch {
    return { bestStage: 1, bestScore: 0, totalNearMisses: 0, bossesShattered: 0 };
  }
}

export function saveOrbitProgress(p: OrbitProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

function normalizeAngle(a: number): number {
  const twoPi = Math.PI * 2;
  let r = a % twoPi;
  if (r < 0) r += twoPi;
  return r;
}

function angularDistanceToArc(
  angle: number,
  arcStart: number,
  arcSpan: number
): { inside: boolean; edgeDist: number } {
  const a = normalizeAngle(angle);
  const s = normalizeAngle(arcStart);
  let rel = a - s;
  if (rel < 0) rel += Math.PI * 2;
  if (rel <= arcSpan) {
    return { inside: true, edgeDist: 0 };
  }
  const distToEnd = rel - arcSpan;
  const distToStart = Math.PI * 2 - rel;
  return { inside: false, edgeDist: Math.min(distToEnd, distToStart) };
}

export class OrbitBlasterEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: OrbitHudSnapshot) => void;
  private onProgressUpdate: (p: OrbitProgress) => void;

  private width = 960;
  private height = 640;
  private cx = 480;
  private cy = 320;
  private arenaScale = 1;

  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;

  private phase: OrbitPhase = 'TITLE_MENU';
  private progress: OrbitProgress = loadOrbitProgress();
  private stage = 1;
  private isBossStage = false;
  private bossName: string | null = null;
  private coreHp = 8;
  private coreMaxHp = 8;
  private coreAngle = 0;
  private coreHitFlash = 0;
  private coreShatterAnim = 0;

  private turretAngle = Math.PI * 0.5;
  private turretOrbitSpeed = 0.72;
  private turretRecoil = 0;
  private fireCooldown = 0;

  private rings: ShieldRing[] = [];
  private bolts: CoreBolt[] = [];
  private particles: OrbitParticle[] = [];
  private callouts: OrbitCallout[] = [];

  private score = 0;
  private nearMissCount = 0;
  private streak = 0;
  private shakeTimer = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: OrbitHudSnapshot) => void,
    onProgressUpdate: (p: OrbitProgress) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not init Orbit Blaster 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    this.onProgressUpdate = onProgressUpdate;

    this.handleResize();
    this.setupStage(1, false);
    this.bindEvents();
    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cx = this.width * 0.5;
    this.cy = this.height * 0.5;
    this.arenaScale = Math.max(
      0.62,
      Math.min(1.18, Math.min(this.width, this.height) / 620)
    );
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.key === 'Enter') {
      if (this.phase === 'PLAYING') {
        e.preventDefault();
        this.fireBolt();
      } else if (this.phase === 'GAME_OVER') {
        e.preventDefault();
        this.startStage(this.stage);
      } else if (this.phase === 'STAGE_CLEAR') {
        e.preventDefault();
        this.startStage(this.stage + 1);
      }
    } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    soundEngine.unlock();
    this.fireBolt();
  };

  private setupStage(stageNum: number, enterPlay: boolean) {
    this.stage = Math.max(1, stageNum);
    this.isBossStage = this.stage % 10 === 0;
    const bossTitles = [
      'Aegis Singularity',
      'Chronos Reactor',
      'Hyperion Core',
      'Omega Starforge',
    ];
    this.bossName = this.isBossStage
      ? bossTitles[(Math.floor(this.stage / 10) - 1) % bossTitles.length]
      : null;

    this.coreMaxHp = this.isBossStage
      ? 14 + Math.min(12, Math.floor(this.stage / 5) * 2)
      : 6 + Math.min(10, Math.floor(this.stage * 0.8));
    this.coreHp = this.coreMaxHp;
    this.coreHitFlash = 0;
    this.coreShatterAnim = 0;
    this.bolts = [];
    this.particles = [];
    this.callouts = [];

    const seeded = ORBIT_STAGES.find((s) => s.stage === this.stage);
    if (seeded) {
      this.isBossStage = seeded.isBossStage;
      this.bossName = seeded.bossName;
      this.coreMaxHp = seeded.coreHp;
      this.coreHp = seeded.coreHp;
      this.turretOrbitSpeed =
        (this.stage % 2 === 0 ? -1 : 1) * seeded.turretSpeed;
      this.rings = seeded.rings.map((r, idx) => {
        const arcs: ShieldArc[] = [];
        for (let i = 0; i < r.arcCount; i++) {
          arcs.push({
            startAngle: (i / r.arcCount) * Math.PI * 2 + idx * 0.45,
            span: r.arcSpanRad,
          });
        }
        const spd = r.baseSpeed * r.direction;
        return {
          radius: Math.round(90 + idx * 50),
          thickness: r.thickness,
          angle: idx * 0.7,
          speed: spd,
          baseSpeed: spd,
          pattern: r.pattern,
          reverseTimer: r.reverseInterval,
          reverseInterval: r.reverseInterval,
          warningTimer: 0,
          color: r.color,
          arcs,
        };
      });
    } else {
      this.turretOrbitSpeed =
        (this.stage % 2 === 0 ? -1 : 1) *
        Math.min(1.45, 0.65 + this.stage * 0.03);
      this.rings = [];
      const baseSpeed = Math.min(2.7, 1.15 + this.stage * 0.06);
      const innerArcs: ShieldArc[] = [
        { startAngle: 0, span: 0.92 },
        { startAngle: Math.PI, span: 0.92 },
      ];
      this.rings.push({
        radius: 96,
        thickness: 14,
        angle: 0,
        speed: baseSpeed,
        baseSpeed,
        pattern: this.stage % 2 === 0 ? 'reverse_trap' : 'stutter',
        reverseTimer: 2.5,
        reverseInterval: 2.5,
        warningTimer: 0,
        color: this.isBossStage ? '#F43F5E' : '#38BDF8',
        arcs: innerArcs,
      });
    }

    this.phase = enterPlay ? 'PLAYING' : 'TITLE_MENU';
    if (enterPlay) {
      this.bannerText = this.isBossStage
        ? `BOSS CORE · STAGE ${this.stage}: ${this.bossName}`
        : `STAGE ${this.stage}/${ORBIT_STAGES.length} · SHATTER THE CORE!`;
      this.bannerTimer = 2.0;
    } else {
      this.bannerText = null;
    }
    this.emitHud();
  }

  public startStage(stageNum: number) {
    soundEngine.unlock();
    soundEngine.startMusic();
    if (stageNum === 1 && this.phase === 'TITLE_MENU') {
      this.score = 0;
      this.nearMissCount = 0;
      this.streak = 0;
    }
    this.setupStage(stageNum, true);
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTs = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu() {
    this.setupStage(this.stage, false);
  }

  public fireBolt() {
    if (this.phase !== 'PLAYING' || this.fireCooldown > 0) return;
    this.fireCooldown = 0.14;
    this.turretRecoil = 1;
    const orbitR = this.isBossStage ? 242 : 212;
    this.bolts.push({
      angle: this.turretAngle,
      dist: orbitR - 14,
      speed: 590,
      checkedRings: new Set(),
      alive: true,
    });
    soundEngine.playAirRifleShot();
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 240) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
      });
    }
  }

  private step(dt: number) {
    this.time += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.turretRecoil > 0) this.turretRecoil = Math.max(0, this.turretRecoil - dt * 7);
    if (this.coreHitFlash > 0) this.coreHitFlash = Math.max(0, this.coreHitFlash - dt * 6);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Orbit turret smoothly around the core
    this.turretAngle = normalizeAngle(this.turretAngle + this.turretOrbitSpeed * dt);
    this.coreAngle += 0.65 * dt;

    // Update concentric shield rings
    for (const ring of this.rings) {
      if (ring.pattern === 'stutter') {
        const pulse = 0.35 + 0.95 * Math.pow(Math.sin(this.time * 2.1 + ring.radius), 2);
        ring.angle = normalizeAngle(ring.angle + ring.speed * pulse * dt);
      } else if (ring.pattern === 'reverse_trap') {
        ring.reverseTimer -= dt;
        if (ring.reverseTimer <= 0.5 && ring.reverseTimer > 0) {
          ring.warningTimer = ring.reverseTimer;
          // Slight slowdown telegraph right before sudden snap reversal!
          ring.angle = normalizeAngle(ring.angle + ring.speed * 0.35 * dt);
        } else if (ring.reverseTimer <= 0) {
          ring.speed = -ring.speed;
          ring.reverseTimer = ring.reverseInterval;
          ring.warningTimer = 0;
        } else {
          ring.warningTimer = 0;
          ring.angle = normalizeAngle(ring.angle + ring.speed * dt);
        }
      } else {
        ring.angle = normalizeAngle(ring.angle + ring.speed * dt);
      }
    }

    // Step inward plasma bolts & check shield collisions / near-misses / core hits!
    const coreR = 52;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      if (!bolt.alive) {
        this.bolts.splice(i, 1);
        continue;
      }
      bolt.dist -= bolt.speed * dt;

      // Check shield rings
      for (let rIdx = 0; rIdx < this.rings.length; rIdx++) {
        const ring = this.rings[rIdx];
        if (Math.abs(bolt.dist - ring.radius) <= ring.thickness * 0.72) {
          let hitShield = false;
          let minEdgeDist = Infinity;
          for (const arc of ring.arcs) {
            const check = angularDistanceToArc(
              bolt.angle,
              ring.angle + arc.startAngle,
              arc.span
            );
            if (check.inside) {
              hitShield = true;
              break;
            }
            if (check.edgeDist < minEdgeDist) minEdgeDist = check.edgeDist;
          }

          if (hitShield) {
            bolt.alive = false;
            const hx = this.cx + Math.cos(bolt.angle) * ring.radius * this.arenaScale;
            const hy = this.cy + Math.sin(bolt.angle) * ring.radius * this.arenaScale;
            this.spawnParticles(hx, hy, '#F43F5E', 24, 280);
            soundEngine.playWoodThud();
            this.shakeTimer = 0.24;
            this.streak = 0;
            this.phase = 'GAME_OVER';
            this.saveBestStats(false);
            this.emitHud();
            break;
          } else if (!bolt.checkedRings.has(rIdx)) {
            bolt.checkedRings.add(rIdx);
            // Heart-pounding NEAR MISS detection!
            if (minEdgeDist < 0.2) {
              this.nearMissCount += 1;
              this.score += 150;
              const nx = this.cx + Math.cos(bolt.angle) * ring.radius * this.arenaScale;
              const ny = this.cy + Math.sin(bolt.angle) * ring.radius * this.arenaScale;
              this.spawnParticles(nx, ny, '#FACC15', 10, 180);
              soundEngine.playTinDing();
              this.callouts.push({
                x: nx,
                y: ny - 10,
                text: 'NEAR MISS! +150',
                color: '#FACC15',
                life: 0.9,
                maxLife: 0.9,
              });
            }
          }
        }
      }

      // Check central core impact
      if (bolt.alive && bolt.dist <= coreR) {
        bolt.alive = false;
        this.coreHp = Math.max(0, this.coreHp - 1);
        this.coreHitFlash = 1;
        this.streak += 1;
        this.score += 100 + Math.min(10, this.streak) * 15;
        this.shakeTimer = 0.09;
        soundEngine.playBalloonPop();

        const cxHit = this.cx + Math.cos(bolt.angle) * coreR * this.arenaScale;
        const cyHit = this.cy + Math.sin(bolt.angle) * coreR * this.arenaScale;
        this.spawnParticles(
          cxHit,
          cyHit,
          this.isBossStage ? '#FACC15' : '#38BDF8',
          14,
          200
        );

        if (this.coreHp <= 0) {
          this.coreShatterAnim = 1;
          this.shakeTimer = 0.35;
          this.score += this.isBossStage ? 1500 : 500;
          soundEngine.playWaveClear();
          this.spawnParticles(this.cx, this.cy, '#FACC15', 45, 360);
          this.spawnParticles(this.cx, this.cy, '#38BDF8', 35, 300);
          this.phase = 'STAGE_CLEAR';
          this.saveBestStats(true);
        }
        this.emitHud();
      }
    }

    // Update particles & callouts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 36 * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private saveBestStats(clearedStage: boolean) {
    const next: OrbitProgress = {
      bestStage: Math.max(
        this.progress.bestStage,
        clearedStage ? this.stage + 1 : this.stage
      ),
      bestScore: Math.max(this.progress.bestScore, this.score),
      totalNearMisses: this.progress.totalNearMisses + (clearedStage ? this.nearMissCount : 0),
      bossesShattered:
        this.progress.bossesShattered +
        (clearedStage && this.isBossStage ? 1 : 0),
    };
    this.progress = next;
    saveOrbitProgress(next);
    this.onProgressUpdate(next);
  }

  private render() {
    const ctx = this.ctx;
    const s = this.arenaScale;

    // Deep space radial backdrop
    const bg = ctx.createRadialGradient(
      this.cx,
      this.cy,
      30,
      this.cx,
      this.cy,
      Math.max(this.width, this.height) * 0.72
    );
    bg.addColorStop(0, this.isBossStage ? '#2A0F24' : '#0E1B34');
    bg.addColorStop(1, '#060B16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    if (this.shakeTimer > 0) {
      const m = 6 * (this.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    const orbitR = (this.isBossStage ? 242 : 212) * s;

    // Turret orbit track ring
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Faint aim spoke from turret to core during play
    if (this.phase === 'PLAYING') {
      const tx = this.cx + Math.cos(this.turretAngle) * orbitR;
      const ty = this.cy + Math.sin(this.turretAngle) * orbitR;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(this.cx, this.cy);
      ctx.stroke();
    }

    // Concentric spinning shield rings
    for (const ring of this.rings) {
      const r = ring.radius * s;
      // Track guide
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = ring.thickness * s;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, r, 0, Math.PI * 2);
      ctx.stroke();

      const strokeColor =
        ring.warningTimer > 0
          ? Math.floor(this.time * 18) % 2 === 0
            ? '#FACC15'
            : '#F97316'
          : ring.color;

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = ring.thickness * s;
      ctx.lineCap = 'round';
      for (const arc of ring.arcs) {
        ctx.beginPath();
        ctx.arc(
          this.cx,
          this.cy,
          r,
          ring.angle + arc.startAngle,
          ring.angle + arc.startAngle + arc.span
        );
        ctx.stroke();
      }
    }

    // Spinning central armored core
    if (this.coreHp > 0) {
      const coreR = 52 * s;
      const hpRatio = this.coreHp / Math.max(1, this.coreMaxHp);
      ctx.save();
      ctx.translate(this.cx, this.cy);
      ctx.rotate(this.coreAngle);

      // Core aura
      const aura = ctx.createRadialGradient(0, 0, coreR * 0.3, 0, 0, coreR * 1.55);
      aura.addColorStop(
        0,
        this.isBossStage ? 'rgba(244, 63, 94, 0.48)' : 'rgba(56, 189, 248, 0.42)'
      );
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Armored octagonal core body
      ctx.fillStyle =
        this.coreHitFlash > 0
          ? '#FFFFFF'
          : this.isBossStage
            ? '#E11D48'
            : '#0284C7';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * coreR;
        const py = Math.sin(a) * coreR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 3 * s;
      ctx.stroke();

      // Armor crack lines as HP drops
      if (hpRatio < 0.85) {
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.8)';
        ctx.lineWidth = 2;
        const cracks = Math.ceil((1 - hpRatio) * 6);
        for (let i = 0; i < cracks; i++) {
          const a = i * 1.1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * coreR * 0.82, Math.sin(a) * coreR * 0.82);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Core HP number centered cleanly
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(this.coreHp), this.cx, this.cy + 1);
    }

    // Active plasma bolts flying inward
    for (const bolt of this.bolts) {
      const bx = this.cx + Math.cos(bolt.angle) * bolt.dist * s;
      const by = this.cy + Math.sin(bolt.angle) * bolt.dist * s;
      const tailX = this.cx + Math.cos(bolt.angle) * (bolt.dist + 22) * s;
      const tailY = this.cy + Math.sin(bolt.angle) * (bolt.dist + 22) * s;

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 5 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx, by, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbiting turret ship pointing inward toward the core
    const turR = orbitR + this.turretRecoil * 10 * s;
    const tx = this.cx + Math.cos(this.turretAngle) * turR;
    const ty = this.cy + Math.sin(this.turretAngle) * turR;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(this.turretAngle + Math.PI); // point inward!
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(18 * s, 0);
    ctx.lineTo(-12 * s, -12 * s);
    ctx.lineTo(-7 * s, 0);
    ctx.lineTo(-12 * s, 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-2 * s, 0, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Callouts
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 1.6);
      ctx.font = `800 ${Math.round(13 * s)}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private emitHud() {
    this.onHudUpdate({
      phase: this.phase,
      stage: this.stage,
      isBossStage: this.isBossStage,
      bossName: this.bossName,
      coreHp: this.coreHp,
      coreMaxHp: this.coreMaxHp,
      score: this.score,
      bestScore: Math.max(this.progress.bestScore, this.score),
      nearMissCount: this.nearMissCount,
      streak: this.streak,
      reverseWarning: this.rings.some((r) => r.warningTimer > 0),
      bannerText: this.bannerText,
    });
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    if (this.phase !== 'PAUSED') {
      this.step(dt);
    }
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };
}
