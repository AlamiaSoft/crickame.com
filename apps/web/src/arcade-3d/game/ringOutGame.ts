import {
  buildPolyEdges,
  createPolyTable,
  minDistToEdges,
  pointInPolygon,
  PolyEdge,
  PolyShapeKind,
  PolyTable,
  Vec2,
} from './polyArena';
import { SeededRng } from './rng';

export type RingOutPhase = 'START' | 'PLAYING' | 'WAVE_CLEAR' | 'GAME_OVER';
export type RingArenaKind = 'CIRCLE' | PolyShapeKind;

export interface RingOutHud {
  phase: RingOutPhase;
  wave: number;
  shapeLabel: string;
  score: number;
  bestScore: number;
  rivalsLeft: number;
  totalRivals: number;
  knockouts: number;
  ringRatio: number;
  dashReady: boolean;
  statusNote: string;
  sfxOn: boolean;
}

interface Disc {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  mass: number;
  color: string;
  accent: string;
  isPlayer: boolean;
  kind: 'PLAYER' | 'STRIKER' | 'HEAVY' | 'SPEEDER';
  alive: boolean;
  falling: boolean;
  fallScale: number;
  aiTimer: number;
  hitFlash: number;
}

interface PulseOrb {
  x: number;
  y: number;
  r: number;
  pulse: number;
}

interface ShockWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Callout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const RING_SHAPES: RingArenaKind[] = [
  'HEXAGON',
  'OCTAGON',
  'DIAMOND_CUT',
  'PENTAGON',
  'CIRCLE',
  'SHIELD',
];

export class RingOutEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: RingOutHud) => void;
  private rafId = 0;
  private lastTs = 0;

  private vw = 960;
  private vh = 640;
  private cx = 480;
  private cy = 340;
  private baseRingR = 230;
  private currentRingR = 230;
  private minRingR = 140;

  private shapeIndex = 0;
  private arenaKind: RingArenaKind = 'HEXAGON';
  private basePoly: PolyTable | null = null;
  private activeVerts: Vec2[] = [];
  private activeEdges: PolyEdge[] = [];

  private phase: RingOutPhase = 'START';
  private wave = 1;
  private score = 0;
  private bestScore = 0;
  private knockouts = 0;
  private totalRivals = 3;
  private dashCooldown = 0;
  private shakeTimer = 0;
  private statusNote = 'Drag-slingshot or WASD + Space to knock rivals off the arena!';
  private sfxOn = true;
  private audioCtx: AudioContext | null = null;

  private discs: Disc[] = [];
  private pulseOrb: PulseOrb | null = null;
  private pulseSpawnTimer = 6;
  private waves: ShockWave[] = [];
  private sparks: Spark[] = [];
  private callouts: Callout[] = [];

  // Controls
  private keys = { up: false, down: false, left: false, right: false };
  private dragging = false;
  private dragPointerId = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragAimX = 0;
  private dragAimY = 0;
  private dragPower = 0;

  private pendingEnd: 'NONE' | 'WAVE_CLEAR' | 'GAME_OVER' = 'NONE';
  private endDelayTimer = 0;
  private bannerText = '';
  private bannerSub = '';
  private hudThrottle = 0;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: RingOutHud) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.onHud = onHud;

    try {
      const saved = Number(localStorage.getItem('gamepad_ring_out_best') || '0');
      if (Number.isFinite(saved)) this.bestScore = saved;
    } catch {
      // ignore
    }

    this.handleResize();
    this.buildWave(1);

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);

    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
  }

  public startGame(): void {
    this.unlockAudio();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartWave(): void {
    this.unlockAudio();
    this.buildWave(this.wave, this.shapeIndex);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public nextWave(): void {
    this.unlockAudio();
    this.wave += 1;
    this.shapeIndex = (this.shapeIndex + 1) % RING_SHAPES.length;
    this.buildWave(this.wave, this.shapeIndex);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public randomizeShape(): void {
    this.unlockAudio();
    this.shapeIndex = (this.shapeIndex + 1) % RING_SHAPES.length;
    this.buildWave(this.wave, this.shapeIndex);
    if (this.phase !== 'START') this.phase = 'PLAYING';
    this.emitHud();
  }

  public toggleSfx(): void {
    this.sfxOn = !this.sfxOn;
    this.emitHud();
  }

  public setKey(dir: 'up' | 'down' | 'left' | 'right', active: boolean): void {
    this.keys[dir] = active;
  }

  public triggerShockDash(): void {
    if (this.phase !== 'PLAYING' || this.pendingEnd !== 'NONE' || this.dashCooldown > 0) return;
    const player = this.getPlayer();
    if (!player || !player.alive || player.falling) return;
    this.unlockAudio();

    let dx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    let dy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
    if (dx === 0 && dy === 0) {
      const spd = Math.hypot(player.vx, player.vy);
      if (spd > 20) {
        dx = player.vx / spd;
        dy = player.vy / spd;
      } else {
        const nearest = this.findNearestRival(player);
        if (nearest) {
          const d = Math.hypot(nearest.x - player.x, nearest.y - player.y) || 1;
          dx = (nearest.x - player.x) / d;
          dy = (nearest.y - player.y) / d;
        } else {
          dx = 0;
          dy = -1;
        }
      }
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    player.vx += dx * 430;
    player.vy += dy * 430;
    this.dashCooldown = 0.75;
    this.waves.push({
      x: player.x,
      y: player.y,
      r: player.r,
      maxR: 62,
      color: '#22d3ee',
      alpha: 0.75,
    });
    this.playTone(260, 520, 0.12, 'triangle', 0.11);
    this.emitHud();
  }

  private getShapeLabel(): string {
    if (this.arenaKind === 'CIRCLE') return 'Classic Ring';
    return this.basePoly ? this.basePoly.label : 'Polygon Ring';
  }

  private rebuildArenaPoly(): void {
    this.arenaKind = RING_SHAPES[this.shapeIndex % RING_SHAPES.length];
    if (this.arenaKind === 'CIRCLE') {
      this.basePoly = null;
      this.activeVerts = [];
      this.activeEdges = [];
      return;
    }

    const r = this.baseRingR;
    const bounds = {
      x: this.cx - r,
      y: this.cy - r,
      w: r * 2,
      h: r * 2,
    };
    this.basePoly = createPolyTable(
      this.arenaKind,
      bounds,
      this.wave * 313 + this.shapeIndex * 41 + 9,
      false
    );
    this.syncScaledPoly();
  }

  private syncScaledPoly(): void {
    if (!this.basePoly) return;
    const ratio = this.currentRingR / Math.max(1, this.baseRingR);
    this.activeVerts = this.basePoly.verts.map((v) => ({
      x: this.cx + (v.x - this.cx) * ratio,
      y: this.cy + (v.y - this.cy) * ratio,
    }));
    this.activeEdges = buildPolyEdges(this.activeVerts);
  }

  private isInsideArena(x: number, y: number, graceMargin: number): boolean {
    if (this.arenaKind === 'CIRCLE' || this.activeVerts.length < 3) {
      return Math.hypot(x - this.cx, y - this.cy) <= this.currentRingR + graceMargin;
    }
    if (pointInPolygon(x, y, this.activeVerts)) {
      if (graceMargin < 0) {
        return minDistToEdges(x, y, this.activeEdges) >= -graceMargin;
      }
      return true;
    }
    if (graceMargin > 0) {
      return minDistToEdges(x, y, this.activeEdges) <= graceMargin;
    }
    return false;
  }

  private distanceToDangerEdge(x: number, y: number): number {
    if (this.arenaKind === 'CIRCLE' || this.activeEdges.length === 0) {
      return Math.max(0, this.currentRingR - Math.hypot(x - this.cx, y - this.cy));
    }
    return minDistToEdges(x, y, this.activeEdges);
  }

  private pullInsideArena(x: number, y: number, inset: number): Vec2 {
    let px = x;
    let py = y;
    for (let i = 0; i < 20; i++) {
      if (this.isInsideArena(px, py, -inset)) break;
      px += (this.cx - px) * 0.16;
      py += (this.cy - py) * 0.16;
    }
    return { x: px, y: py };
  }

  private unlockAudio(): void {
    if (!this.sfxOn) return;
    try {
      if (!this.audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) this.audioCtx = new Ctx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // ignore
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.11
  ): void {
    if (!this.sfxOn || !this.audioCtx) return;
    try {
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // ignore
    }
  }

  private handleResize = (): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.vw * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.vh * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const oldCx = this.cx;
    const oldCy = this.cy;
    const oldBase = Math.max(1, this.baseRingR);
    const oldRatio = this.currentRingR / oldBase;

    const topSafe = 68;
    this.cx = Math.round(this.vw * 0.5);
    this.cy = Math.round(topSafe + (this.vh - topSafe) * 0.5);
    this.baseRingR = Math.round(Math.min(this.vw - 44, this.vh - topSafe - 44) * 0.46);
    this.baseRingR = Math.max(135, Math.min(265, this.baseRingR));
    this.minRingR = Math.round(this.baseRingR * 0.58);
    this.currentRingR = Math.max(
      this.minRingR,
      Math.min(this.baseRingR, Math.round(this.baseRingR * oldRatio))
    );

    this.rebuildArenaPoly();

    for (const d of this.discs) {
      d.x += this.cx - oldCx;
      d.y += this.cy - oldCy;
    }
  };

  private buildWave(wave: number, forcedShapeIndex?: number): void {
    const rng = new SeededRng(wave * 7919 + 31);
    if (forcedShapeIndex !== undefined) {
      this.shapeIndex = forcedShapeIndex % RING_SHAPES.length;
    } else {
      this.shapeIndex = (wave - 1) % RING_SHAPES.length;
    }

    this.currentRingR = this.baseRingR;
    this.rebuildArenaPoly();

    this.discs = [];
    this.waves = [];
    this.sparks = [];
    this.callouts = [];
    this.pulseOrb = null;
    this.pulseSpawnTimer = 5.5;
    this.dashCooldown = 0;
    this.pendingEnd = 'NONE';
    this.endDelayTimer = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.statusNote = `Wave ${wave} · ${this.getShapeLabel()} — Knock rivals off the angled edges!`;

    // Player striker disc
    const playerPos = this.pullInsideArena(this.cx, this.cy + this.baseRingR * 0.24, 34);
    this.discs.push({
      id: 0,
      x: playerPos.x,
      y: playerPos.y,
      vx: 0,
      vy: 0,
      r: 20,
      mass: 1.35,
      color: '#06b6d4',
      accent: '#67e8f9',
      isPlayer: true,
      kind: 'PLAYER',
      alive: true,
      falling: false,
      fallScale: 1,
      aiTimer: 0,
      hitFlash: 0,
    });

    const rivalCount = Math.min(7, 2 + wave);
    this.totalRivals = rivalCount;

    for (let i = 0; i < rivalCount; i++) {
      const ang =
        -Math.PI * 0.85 +
        (Math.PI * 1.7 * i) / Math.max(1, rivalCount - 1) +
        rng.range(-0.14, 0.14);
      const dist = this.baseRingR * rng.range(0.42, 0.62);
      const isHeavy = wave >= 2 && i === 0;
      const isSpeeder = !isHeavy && wave >= 3 && i % 2 === 1;
      const r = isHeavy ? 25 : isSpeeder ? 16 : 19;
      const pos = this.pullInsideArena(
        this.cx + Math.cos(ang) * dist,
        this.cy + Math.sin(ang) * dist,
        r + 16
      );

      this.discs.push({
        id: i + 1,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        r,
        mass: isHeavy ? 2.1 : isSpeeder ? 0.95 : 1.2,
        color: isHeavy ? '#f43f5e' : isSpeeder ? '#a855f7' : '#f59e0b',
        accent: isHeavy ? '#fda4af' : isSpeeder ? '#e9d5ff' : '#fde68a',
        isPlayer: false,
        kind: isHeavy ? 'HEAVY' : isSpeeder ? 'SPEEDER' : 'STRIKER',
        alive: true,
        falling: false,
        fallScale: 1,
        aiTimer: rng.range(0.4, 1.3),
        hitFlash: 0,
      });
    }
  }

  private getPlayer(): Disc | undefined {
    return this.discs.find((d) => d.isPlayer);
  }

  private findNearestRival(p: Disc): Disc | null {
    let best: Disc | null = null;
    let bestD = Infinity;
    for (const d of this.discs) {
      if (d.isPlayer || !d.alive || d.falling) continue;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING' || this.pendingEnd !== 'NONE') return;
    this.unlockAudio();
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragPower = 0;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    const dx = this.dragStartX - e.clientX;
    const dy = this.dragStartY - e.clientY;
    const len = Math.hypot(dx, dy);
    if (len < 12) {
      this.dragPower = 0;
      return;
    }
    this.dragAimX = dx / len;
    this.dragAimY = dy / len;
    this.dragPower = Math.min(1, len / 135);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    this.dragging = false;
    this.dragPointerId = -1;

    const player = this.getPlayer();
    if (player && player.alive && !player.falling && this.dragPower >= 0.14) {
      const force = 260 + this.dragPower * 420;
      player.vx = player.vx * 0.35 + this.dragAimX * force;
      player.vy = player.vy * 0.35 + this.dragAimY * force;
      this.waves.push({
        x: player.x,
        y: player.y,
        r: player.r,
        maxR: 58,
        color: '#22d3ee',
        alpha: 0.72,
      });
      this.playTone(240 + this.dragPower * 220, 480, 0.12, 'triangle', 0.11);
    }
    this.dragPower = 0;
  };

  private addScore(pts: number): void {
    this.score += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem('gamepad_ring_out_best', String(this.bestScore));
      } catch {
        // ignore
      }
    }
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  private spawnSparks(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 75 + Math.random() * 190;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 3,
        color,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.033, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const simDt = this.pendingEnd !== 'NONE' ? dt * 0.35 : dt;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.r += (w.maxR - w.r) * Math.min(1, simDt * 9);
      w.alpha -= simDt * 2.0;
      if (w.alpha <= 0) this.waves.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * simDt;
      s.y += s.vy * simDt;
      s.vx *= Math.pow(0.22, simDt);
      s.vy *= Math.pow(0.22, simDt);
      s.life -= simDt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 28 * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.phase !== 'PLAYING') return;

    if (this.pendingEnd !== 'NONE') {
      this.endDelayTimer -= dt;
      if (this.endDelayTimer <= 0) {
        this.phase = this.pendingEnd;
        this.pendingEnd = 'NONE';
        this.emitHud();
      }
      return;
    }

    // Gradual arena shrink on Wave 2+ (works dynamically for polygons & circles!)
    if (this.wave >= 2 && this.currentRingR > this.minRingR) {
      this.currentRingR = Math.max(
        this.minRingR,
        this.currentRingR - (3.5 + this.wave * 0.9) * dt
      );
      this.syncScaledPoly();
    }

    // Spawn occasional Golden Pulse Orb strictly inside the active arena
    if (!this.pulseOrb) {
      this.pulseSpawnTimer -= dt;
      if (this.pulseSpawnTimer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const dist = this.currentRingR * (0.18 + Math.random() * 0.34);
        const pos = this.pullInsideArena(
          this.cx + Math.cos(ang) * dist,
          this.cy + Math.sin(ang) * dist,
          28
        );
        this.pulseOrb = { x: pos.x, y: pos.y, r: 12, pulse: 0 };
      }
    } else {
      this.pulseOrb.pulse += dt * 4;
    }

    const player = this.getPlayer();

    // Keyboard thrust for player
    if (player && player.alive && !player.falling) {
      const ix = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const iy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        player.vx += (ix / len) * 620 * dt;
        player.vy += (iy / len) * 620 * dt;
      }
    }

    // Rival AI steering & edge-awareness across arbitrary polygon perimeters
    for (const d of this.discs) {
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt * 4);
      if (!d.alive) continue;

      if (d.falling) {
        d.x += d.vx * dt * 0.6;
        d.y += d.vy * dt * 0.6;
        d.fallScale -= dt * 1.9;
        if (d.fallScale <= 0) d.alive = false;
        continue;
      }

      if (!d.isPlayer && player && player.alive && !player.falling) {
        const edgeDist = this.distanceToDangerEdge(d.x, d.y);
        const edgeDanger = edgeDist < this.currentRingR * 0.28;
        if (edgeDanger) {
          const distCenter = Math.hypot(d.x - this.cx, d.y - this.cy) || 1;
          const toCx = (this.cx - d.x) / distCenter;
          const toCy = (this.cy - d.y) / distCenter;
          d.vx += toCx * 430 * dt;
          d.vy += toCy * 430 * dt;
        } else {
          const dx = player.x - d.x;
          const dy = player.y - d.y;
          const dist = Math.hypot(dx, dy) || 1;
          const chaseAccel = d.kind === 'SPEEDER' ? 320 : d.kind === 'HEAVY' ? 210 : 255;
          d.vx += (dx / dist) * chaseAccel * dt;
          d.vy += (dy / dist) * chaseAccel * dt;

          d.aiTimer -= dt;
          if (d.aiTimer <= 0 && dist < 190) {
            d.aiTimer = d.kind === 'SPEEDER' ? 1.3 : 1.9;
            const lunge = d.kind === 'HEAVY' ? 230 : 285;
            d.vx += (dx / dist) * lunge;
            d.vy += (dy / dist) * lunge;
          }
        }
      }

      // Move & glossy arena friction
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const damp = Math.pow(0.24, dt);
      d.vx *= damp;
      d.vy *= damp;

      // Pulse orb pickup by player
      if (d.isPlayer && this.pulseOrb) {
        if (Math.hypot(d.x - this.pulseOrb.x, d.y - this.pulseOrb.y) < d.r + this.pulseOrb.r) {
          this.waves.push({
            x: d.x,
            y: d.y,
            r: 14,
            maxR: 185,
            color: '#fbbf24',
            alpha: 0.95,
          });
          this.addCallout(d.x, d.y - 24, 'PULSE BLAST!', '#fbbf24');
          this.playTone(320, 760, 0.2, 'sine', 0.14);
          for (const other of this.discs) {
            if (other.isPlayer || !other.alive || other.falling) continue;
            const dx = other.x - d.x;
            const dy = other.y - d.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist < 210) {
              const push = (1 - dist / 210) * 520 + 180;
              other.vx += (dx / dist) * push;
              other.vy += (dy / dist) * push;
            }
          }
          this.pulseOrb = null;
          this.pulseSpawnTimer = 7.5;
        }
      }

      // Exact Polygon OR Circle Ring-Out check!
      if (!this.isInsideArena(d.x, d.y, d.r * 0.28)) {
        d.falling = true;
        if (d.isPlayer) {
          this.addCallout(d.x, d.y, 'RINGED OUT!', '#fb7185');
          this.spawnSparks(d.x, d.y, '#fb7185', 16);
          this.playTone(260, 75, 0.32, 'sawtooth', 0.12);
          this.pendingEnd = 'GAME_OVER';
          this.endDelayTimer = 0.95;
          this.bannerText = 'RINGED OUT!';
          this.bannerSub = `Knocked off the ${this.getShapeLabel()} on Wave ${this.wave}`;
          this.statusNote = `Knocked off the ${this.getShapeLabel()} on Wave ${this.wave}. Guard the angled edges!`;
          this.emitHud();
        } else {
          this.knockouts += 1;
          const pts = d.kind === 'HEAVY' ? 350 : 200;
          this.addScore(pts);
          this.shakeTimer = 0.15;
          this.addCallout(d.x, d.y, `RING OUT! +${pts}`, '#34d399');
          this.spawnSparks(d.x, d.y, d.accent, 14);
          this.playTone(420, 880, 0.18, 'triangle', 0.13);
          this.emitHud();
        }
      }
    }

    // Elastic disc-to-disc knockback collisions
    for (let i = 0; i < this.discs.length; i++) {
      const a = this.discs[i];
      if (!a.alive || a.falling) continue;
      for (let j = i + 1; j < this.discs.length; j++) {
        const b = this.discs[j];
        if (!b.alive || b.falling) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist < minDist && dist > 0.001) {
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
          const velNormal = rvx * nx + rvy * ny;
          if (velNormal < 0) {
            const restitution = 1.25;
            const impulse = (-(1 + restitution) * velNormal) / (1 / a.mass + 1 / b.mass);
            a.vx -= (impulse / a.mass) * nx;
            a.vy -= (impulse / a.mass) * ny;
            b.vx += (impulse / b.mass) * nx;
            b.vy += (impulse / b.mass) * ny;
            a.hitFlash = 1;
            b.hitFlash = 1;

            const impact = Math.abs(velNormal);
            if (impact > 90) {
              this.shakeTimer = Math.max(this.shakeTimer, 0.08);
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              this.waves.push({
                x: mx,
                y: my,
                r: 6,
                maxR: 48,
                color: '#fde68a',
                alpha: 0.75,
              });
              this.spawnSparks(mx, my, '#67e8f9', 8);
              this.playTone(180 + Math.min(300, impact), 90, 0.08, 'square', 0.08);
            }
          }
        }
      }
    }

    // Check wave cleared
    const rivalsRemaining = this.discs.filter((d) => !d.isPlayer && d.alive && !d.falling).length;
    if (rivalsRemaining === 0 && this.pendingEnd === 'NONE') {
      const bonus = 300 + this.wave * 100;
      this.addScore(bonus);
      this.pendingEnd = 'WAVE_CLEAR';
      this.endDelayTimer = 0.95;
      this.bannerText = `WAVE ${this.wave} CLEARED!`;
      this.bannerSub = `${this.getShapeLabel()} dominated · +${bonus} bonus`;
      this.statusNote = `Every rival knocked off the ${this.getShapeLabel()}! Next wave morphs into a new polygon arena.`;
      this.playTone(523, 1046, 0.28, 'triangle', 0.14);
      this.emitHud();
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.12) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private traceVerts(ctx: CanvasRenderingContext2D, verts: Vec2[], scale = 1): void {
    ctx.beginPath();
    for (let i = 0; i < verts.length; i++) {
      const x = this.cx + (verts[i].x - this.cx) * scale;
      const y = this.cy + (verts[i].y - this.cy) * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#070910';
    ctx.fillRect(0, 0, this.vw, this.vh);

    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeTimer * 28;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Deep void ambient halo under the floating arena
    const voidGrad = ctx.createRadialGradient(
      this.cx,
      this.cy,
      this.currentRingR * 0.4,
      this.cx,
      this.cy,
      this.baseRingR * 1.45
    );
    voidGrad.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
    voidGrad.addColorStop(0.65, 'rgba(244, 63, 94, 0.06)');
    voidGrad.addColorStop(1, 'rgba(7, 9, 16, 0)');
    ctx.fillStyle = voidGrad;
    ctx.fillRect(0, 0, this.vw, this.vh);

    const isPoly = this.arenaKind !== 'CIRCLE' && this.basePoly && this.activeVerts.length >= 3;
    const shrinkRatio = this.currentRingR / Math.max(1, this.baseRingR);

    // Original outer boundary ghost outline when shrinking
    if (this.currentRingR < this.baseRingR - 2) {
      ctx.save();
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.34)';
      ctx.lineWidth = 2;
      if (isPoly && this.basePoly) {
        this.traceVerts(ctx, this.basePoly.verts, 1);
      } else {
        ctx.beginPath();
        ctx.arc(this.cx, this.cy, this.baseRingR, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Active Floating Arena (Polygon OR Circle)
    const ringGrad = ctx.createRadialGradient(
      this.cx,
      this.cy,
      16,
      this.cx,
      this.cy,
      this.currentRingR
    );
    ringGrad.addColorStop(0, '#13203d');
    ringGrad.addColorStop(0.76, '#0d152a');
    ringGrad.addColorStop(1, '#1b1630');
    ctx.fillStyle = ringGrad;
    if (isPoly) {
      this.traceVerts(ctx, this.activeVerts, 1);
    } else {
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.currentRingR, 0, Math.PI * 2);
    }
    ctx.fill();

    // Inner tactical zone guide (50% scale)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.5;
    if (isPoly) {
      this.traceVerts(ctx, this.activeVerts, 0.5);
    } else {
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.currentRingR * 0.5, 0, Math.PI * 2);
    }
    ctx.stroke();

    // Warning rim glow (turns rose when tight!)
    ctx.strokeStyle = shrinkRatio < 0.72 ? '#fb7185' : '#22d3ee';
    ctx.lineWidth = 4;
    if (isPoly) {
      this.traceVerts(ctx, this.activeVerts, 1);
    } else {
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, this.currentRingR, 0, Math.PI * 2);
    }
    ctx.stroke();

    // Crisp glowing corner nodes on polygon vertices
    if (isPoly) {
      ctx.fillStyle = shrinkRatio < 0.72 ? '#fda4af' : '#67e8f9';
      for (const v of this.activeVerts) {
        ctx.beginPath();
        ctx.arc(v.x, v.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Golden Pulse Orb
    if (this.pulseOrb) {
      const p = this.pulseOrb;
      const glow = 12 + Math.sin(p.pulse) * 3;
      ctx.save();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + glow * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070910';
      ctx.font = '900 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', p.x, p.y + 0.5);
      ctx.restore();
    }

    // Shockwaves
    for (const w of this.waves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, w.alpha);
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(1, w.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Slingshot dash arrow on player
    const player = this.getPlayer();
    if (player && player.alive && !player.falling && this.dragging && this.dragPower >= 0.14) {
      const len = 36 + this.dragPower * 95;
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + this.dragAimX * len, player.y + this.dragAimY * len);
      ctx.stroke();
      ctx.restore();
    }

    // Draw discs
    for (const d of this.discs) {
      if (!d.alive) continue;
      const r = Math.max(1, d.r * d.fallScale);
      ctx.save();
      ctx.globalAlpha = d.falling ? Math.max(0, d.fallScale) : 1;
      ctx.fillStyle = d.hitFlash > 0.2 ? '#ffffff' : d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = d.accent;
      ctx.lineWidth = d.isPlayer ? 3.5 : 2.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      if (d.isPlayer && !d.falling) {
        ctx.fillStyle = '#070910';
        ctx.font = '900 9px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('YOU', d.x, d.y + 0.5);
      }
      ctx.restore();
    }

    // Sparks
    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Callouts
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.fillStyle = c.color;
      ctx.font = '800 13px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();

    // End-of-wave dramatic banner
    if (this.pendingEnd !== 'NONE' && this.bannerText) {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 9, 16, 0.86)';
      ctx.beginPath();
      ctx.roundRect(this.cx - 175, this.cy - 38, 350, 76, 16);
      ctx.fill();
      ctx.strokeStyle = this.pendingEnd === 'WAVE_CLEAR' ? '#34d399' : '#fb7185';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = this.pendingEnd === 'WAVE_CLEAR' ? '#6ee7b7' : '#fda4af';
      ctx.font = '900 22px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, this.cx, this.cy - 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
      ctx.fillText(this.bannerSub, this.cx, this.cy + 20);
      ctx.restore();
    }
  }

  private emitHud(): void {
    const rivalsLeft = this.discs.filter((d) => !d.isPlayer && d.alive && !d.falling).length;
    this.onHud({
      phase: this.phase,
      wave: this.wave,
      shapeLabel: this.getShapeLabel(),
      score: this.score,
      bestScore: this.bestScore,
      rivalsLeft,
      totalRivals: this.totalRivals,
      knockouts: this.knockouts,
      ringRatio: this.currentRingR / Math.max(1, this.baseRingR),
      dashReady: this.dashCooldown <= 0.02,
      statusNote: this.statusNote,
      sfxOn: this.sfxOn,
    });
  }
}
