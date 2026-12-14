import {
  buildRampStage,
  CAR_LIVERIES,
  CarLivery,
  CarLiveryId,
  getCarLiveryById,
  getTotalRampStars,
  GlassStuntGate,
  loadRampProfile,
  RampProfile,
  RampSegment,
  RampStageMeta,
  saveRampProfile,
  SkyCoin,
} from './rampStages';

export type RampPhase = 'START' | 'PLAYING' | 'STAGE_CLEAR' | 'GAME_OVER';

export interface RampHud {
  phase: RampPhase;
  stage: number;
  stageName: string;
  stageTagline: string;
  archetype: string;
  score: number;
  bestScore: number;
  speedKmh: number;
  progress: number;
  coins: number;
  totalCoins: number;
  gatesBroken: number;
  totalGates: number;
  biomeLabel: string;
  airStreak: number;
  flips: number;
  starsEarned: number;
  totalStars: number;
  starsByStage: Record<number, number>;
  selectedLivery: CarLiveryId;
  slowMoActive: boolean;
  boostActive: boolean;
  activeCallout: { text: string; color: string; id: number } | null;
  sfxOn: boolean;
}

export interface RampParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'SPARK' | 'FLAME' | 'SHARD';
  rot?: number;
  vrot?: number;
}

export interface RampCallout {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CloudPuff {
  x: number;
  y: number;
  scale: number;
  speed: number;
  layer: number;
}

export interface SkySample {
  top: string;
  mid: string;
  bot: string;
  topRgb: [number, number, number];
  midRgb: [number, number, number];
  botRgb: [number, number, number];
  cloudTop: string;
  cloudShade: string;
  starAlpha: number;
  label: string;
}

export interface Ramp3DSnapshot {
  phase: RampPhase;
  stage: number;
  stageBuildId: number;
  meta: RampStageMeta;
  livery: CarLivery;
  elapsed: number;
  bikeX: number;
  bikeY: number;
  vx: number;
  vy: number;
  bikeAngle: number;
  rearCompress: number;
  frontCompress: number;
  wheelSpin: number;
  grounded: boolean;
  gasHeld: boolean;
  brakeHeld: boolean;
  boostTimer: number;
  slowMoFactor: number;
  slowMoZoom: number;
  landingShake: number;
  camX: number;
  camY: number;
  camZoom: number;
  finishX: number;
  finishY: number;
  segments: readonly RampSegment[];
  coins: readonly SkyCoin[];
  gates: readonly GlassStuntGate[];
  particles: readonly RampParticle[];
  clouds: readonly CloudPuff[];
  sky: SkySample;
}

interface SkyPalette {
  top: [number, number, number];
  mid: [number, number, number];
  bot: [number, number, number];
  cloudTop: [number, number, number];
  cloudShade: [number, number, number];
  starAlpha: number;
  label: string;
}

const SKY_KEYFRAMES: SkyPalette[] = [
  {
    top: [26, 98, 198],
    mid: [72, 152, 228],
    bot: [164, 212, 244],
    cloudTop: [255, 255, 255],
    cloudShade: [194, 216, 238],
    starAlpha: 0,
    label: 'Daylight Coast',
  },
  {
    top: [38, 46, 118],
    mid: [176, 82, 118],
    bot: [248, 154, 88],
    cloudTop: [255, 218, 178],
    cloudShade: [158, 86, 126],
    starAlpha: 0.28,
    label: 'Golden Sunset',
  },
  {
    top: [14, 18, 52],
    mid: [46, 32, 92],
    bot: [112, 56, 116],
    cloudTop: [168, 146, 202],
    cloudShade: [66, 48, 102],
    starAlpha: 0.75,
    label: 'Indigo Dusk',
  },
  {
    top: [6, 9, 22],
    mid: [12, 22, 50],
    bot: [24, 44, 82],
    cloudTop: [118, 148, 194],
    cloudShade: [42, 62, 98],
    starAlpha: 1,
    label: 'Starlight Night',
  },
];

// Default widescreen landscape world framing
export const BASE_VIEW_W = 1160;
export const BASE_VIEW_H = 620;

// Dual-wheel supercar geometry & suspension constants
export const WHEEL_HALF_SPAN = 21;
export const WHEEL_RADIUS = 10.5;
export const REST_SUSPENSION = 13.5;
export const MAX_COMPRESS = 9;
const PHYSICS_SUBSTEPS = 4;
const GRAVITY = 1030;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpTuple(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t)),
  ];
}

function rgbStr(rgb: [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`
    : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(2)})`;
}

export class RampRunnerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: RampHud) => void;
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private render2DEnabled = true;

  // Canvas pixel viewport size
  private cw = BASE_VIEW_W;
  private ch = BASE_VIEW_H;

  private phase: RampPhase = 'START';
  private stage = 1;
  private stageBuildId = 0;
  private stageMeta: RampStageMeta;
  private score = 0;
  private profile: RampProfile;
  private starsEarned = 0;
  private sfxOn = true;
  private audioCtx: AudioContext | null = null;
  private audioDest: MediaStreamAudioDestinationNode | null = null;

  private segments: RampSegment[] = [];
  private coins: SkyCoin[] = [];
  private gates: GlassStuntGate[] = [];
  private clouds: CloudPuff[] = [];
  private particles: RampParticle[] = [];
  private callouts: RampCallout[] = [];
  private nextCalloutId = 1;
  private finishX = 3400;
  private finishY = 300;
  private startX = 115;

  // Dual-wheel chopper rigid-body state
  private carX = 115;
  private carY = 260;
  private vx = 210;
  private vy = 0;
  private carAngle = 0;
  private angVel = 0;
  private rearCompress = 0;
  private frontCompress = 0;
  private rearGrounded = false;
  private frontGrounded = false;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpCharge = 0.95;
  private airTime = 0;
  private airSpinAccum = 0;
  private flipsThisJump = 0;
  private totalFlips = 0;
  private gatesBroken = 0;
  private airStreak = 0;
  private wheelSpin = 0;
  private boostTimer = 0;
  private springCooldown = 0;
  private turboCooldown = 0;
  private landingShake = 0;

  // Cinematic Stunt Slow-Mo
  private slowMoTimer = 0;
  private slowMoFactor = 1;
  private slowMoZoom = 0;

  // Controls
  private gasHeld = false;
  private brakeHeld = false;
  private jumpHeld = false;
  private pointerStart: { id: number; x: number; y: number; jumped: boolean } | null = null;

  // Dynamic widescreen landscape camera
  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private skyPhase = 0.72;
  private hudThrottle = 0;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: RampHud) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.onHud = onHud;
    this.profile = loadRampProfile();

    const built = buildRampStage(1);
    this.stageMeta = built.meta;

    this.initClouds();
    this.buildStage(1);
    this.handleResize();

    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas);
    }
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
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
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
      this.audioDest = null;
    }
  }

  public setRender2DEnabled(enabled: boolean): void {
    this.render2DEnabled = enabled;
    if (enabled) {
      this.handleResize();
    }
  }

  public getAudioStream(): MediaStream | null {
    this.unlockAudio();
    return this.audioDest ? this.audioDest.stream : null;
  }

  public startGame(): void {
    this.unlockAudio();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartStage(): void {
    this.unlockAudio();
    this.buildStage(this.stage);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public nextStage(): void {
    this.unlockAudio();
    this.stage += 1;
    this.buildStage(this.stage);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public selectStage(stage: number): void {
    this.unlockAudio();
    this.stage = Math.max(1, stage);
    this.buildStage(this.stage);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public selectLivery(liveryId: CarLiveryId): boolean {
    const livery = CAR_LIVERIES.find((l) => l.id === liveryId);
    if (!livery) return false;
    const totalStars = getTotalRampStars(this.profile);
    if (totalStars < livery.starsRequired) return false;
    this.profile = { ...this.profile, selectedLivery: liveryId };
    saveRampProfile(this.profile);
    this.playChord([392, 523.25, 659.25], 0.14, 0.08);
    this.emitHud();
    return true;
  }

  public toggleSfx(): void {
    this.sfxOn = !this.sfxOn;
    this.emitHud();
  }

  public setGas(active: boolean): void {
    this.gasHeld = active;
  }

  public setBrake(active: boolean): void {
    this.brakeHeld = active;
  }

  public triggerJump(strength = 0.95): void {
    if (this.phase !== 'PLAYING') return;
    this.unlockAudio();
    this.jumpBufferTimer = 0.17;
    this.jumpCharge = clamp(strength, 0.65, 1.18);
    this.jumpHeld = true;
  }

  public releaseJump(): void {
    this.jumpHeld = false;
  }

  public getSnapshot(): Ramp3DSnapshot {
    return {
      phase: this.phase,
      stage: this.stage,
      stageBuildId: this.stageBuildId,
      meta: this.stageMeta,
      livery: getCarLiveryById(this.profile.selectedLivery),
      elapsed: this.elapsed,
      bikeX: this.carX,
      bikeY: this.carY,
      vx: this.vx,
      vy: this.vy,
      bikeAngle: this.carAngle,
      rearCompress: this.rearCompress,
      frontCompress: this.frontCompress,
      wheelSpin: this.wheelSpin,
      grounded: this.grounded,
      gasHeld: this.gasHeld,
      brakeHeld: this.brakeHeld,
      boostTimer: this.boostTimer,
      slowMoFactor: this.slowMoFactor,
      slowMoZoom: this.slowMoZoom,
      landingShake: this.landingShake,
      camX: this.camX,
      camY: this.camY,
      camZoom: this.camZoom,
      finishX: this.finishX,
      finishY: this.finishY,
      segments: this.segments,
      coins: this.coins,
      gates: this.gates,
      particles: this.particles,
      clouds: this.clouds,
      sky: this.getCurrentSky(),
    };
  }

  private unlockAudio(): void {
    if (!this.sfxOn) return;
    try {
      if (!this.audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          this.audioCtx = new Ctx();
          if (typeof this.audioCtx.createMediaStreamDestination === 'function') {
            this.audioDest = this.audioCtx.createMediaStreamDestination();
          }
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // ignore sandboxed audio errors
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
      if (this.audioDest) {
        gain.connect(this.audioDest);
      }
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // ignore
    }
  }

  private playChord(freqs: number[], dur = 0.22, vol = 0.085): void {
    freqs.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.06, dur, 'triangle', vol), idx * 35);
    });
  }

  private playGlassShatter(): void {
    this.playTone(1420, 480, 0.16, 'sine', 0.11);
    window.setTimeout(() => this.playTone(2150, 920, 0.14, 'triangle', 0.09), 22);
    window.setTimeout(() => this.playTone(980, 320, 0.18, 'sawtooth', 0.05), 44);
  }

  private triggerSlowMo(realSeconds = 0.44): void {
    this.slowMoTimer = Math.max(this.slowMoTimer, realSeconds);
  }

  public handleResize = (): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(this.canvas.clientWidth || rect.width || BASE_VIEW_W));
    const h = Math.max(200, Math.round(this.canvas.clientHeight || rect.height || BASE_VIEW_H));
    this.cw = w;
    this.ch = h;
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING') return;
    this.unlockAudio();
    const rect = this.canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    this.pointerStart = { id: e.pointerId, x: e.clientX, y: e.clientY, jumped: false };
    if (relX >= 0.42) {
      this.gasHeld = true;
    } else {
      this.brakeHeld = true;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerStart || this.pointerStart.id !== e.pointerId) return;
    const dy = this.pointerStart.y - e.clientY;
    if (dy > 24 && !this.pointerStart.jumped) {
      this.pointerStart.jumped = true;
      const strength = clamp(0.75 + (dy - 24) / 130, 0.75, 1.18);
      this.triggerJump(strength);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.pointerStart && this.pointerStart.id === e.pointerId) {
      this.pointerStart = null;
    }
    this.gasHeld = false;
    this.brakeHeld = false;
    this.jumpHeld = false;
  };

  private initClouds(): void {
    this.clouds = [];
    for (let i = 0; i < 16; i++) {
      this.clouds.push({
        x: i * 240 + (i % 3) * 65,
        y: 52 + (i % 4) * 48,
        scale: 0.72 + (i % 3) * 0.32,
        speed: 10 + (i % 3) * 8,
        layer: i % 2,
      });
    }
  }

  private buildStage(stage: number): void {
    const built = buildRampStage(stage);
    this.stageMeta = built.meta;
    this.segments = built.segments;
    this.coins = built.coins;
    this.gates = built.gates;
    this.startX = built.startX;
    this.finishX = built.finishX;
    this.particles = [];
    this.callouts = [];
    this.stageBuildId += 1;
    this.starsEarned = 0;
    this.score = 0;

    const finSample = this.sampleDeckAt(this.finishX, 400);
    this.finishY = finSample ? finSample.y : 300;

    // Place chopper cleanly on opening ramp
    this.carX = this.startX;
    const startDeck = this.sampleDeckAt(this.carX, 240);
    this.carY = (startDeck ? startDeck.y : 260) - (REST_SUSPENSION + WHEEL_RADIUS);
    const initSlope = startDeck ? startDeck.slope : 0.25;
    this.vx = 215 * Math.cos(initSlope);
    this.vy = 215 * Math.sin(initSlope);
    this.carAngle = initSlope;
    this.angVel = 0;
    this.rearCompress = 0.16;
    this.frontCompress = 0.16;
    this.rearGrounded = true;
    this.frontGrounded = true;
    this.grounded = true;
    this.coyoteTimer = 0.16;
    this.jumpBufferTimer = 0;
    this.airTime = 0;
    this.airSpinAccum = 0;
    this.flipsThisJump = 0;
    this.totalFlips = 0;
    this.gatesBroken = 0;
    this.airStreak = 0;
    this.boostTimer = 0;
    this.springCooldown = 0;
    this.turboCooldown = 0;
    this.landingShake = 0;
    this.slowMoTimer = 0;
    this.slowMoFactor = 1;
    this.slowMoZoom = 0;

    this.camZoom = 1;
    this.camX = this.carX - BASE_VIEW_W * 0.24;
    this.camY = this.carY - BASE_VIEW_H * 0.54;
    this.skyPhase = built.meta.skyStart % SKY_KEYFRAMES.length;
  }

  /**
   * Exact non-overlapping terrain query at world X.
   * Supports split-level UPPER / LOWER decks cleanly by matching closest deck to refY!
   */
  private sampleDeckAt(x: number, refY: number): { y: number; slope: number; seg: RampSegment } | null {
    let best: { y: number; slope: number; seg: RampSegment; score: number } | null = null;
    for (const seg of this.segments) {
      if (x >= seg.x1 - 2 && x <= seg.x2 + 2) {
        const clamped = clamp(x, seg.x1, seg.x2);
        const t = (clamped - seg.x1) / Math.max(1, seg.x2 - seg.x1);
        const y = lerp(seg.y1, seg.y2, t);
        const slope = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
        // Prefer decks near or slightly below the wheel bottom so upper split-decks never snag from underneath
        const dy = refY - y;
        if (dy > 46) continue;
        const dist = Math.abs(dy);
        if (!best || dist < best.score) {
          best = { y, slope, seg, score: dist };
        }
      }
    }
    return best ? { y: best.y, slope: best.slope, seg: best.seg } : null;
  }

  private addCallout(text: string, color: string, offsetY = -42): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      x: this.carX,
      y: this.carY + offsetY,
      vy: -48,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  private loop = (ts: number): void => {
    const rawDt = Math.min(0.033, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update(rawDt);
    if (this.render2DEnabled) {
      this.render();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    // Smooth Stunt Slow-Mo time dilation
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      this.slowMoFactor = lerp(this.slowMoFactor, 0.34, Math.min(1, rawDt * 18));
      this.slowMoZoom = lerp(this.slowMoZoom, 0.72, Math.min(1, rawDt * 10));
    } else {
      this.slowMoFactor = lerp(this.slowMoFactor, 1, Math.min(1, rawDt * 8.5));
      this.slowMoZoom = lerp(this.slowMoZoom, 0, Math.min(1, rawDt * 6.5));
    }

    const dt = rawDt * this.slowMoFactor;

    // Cloud drift
    for (const c of this.clouds) {
      c.x -= c.speed * rawDt;
      if (c.x < -280) c.x += 16 * 240;
    }

    // Particles (shards, flames & sparks)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'FLAME') {
        p.vy -= 95 * dt;
        p.vx *= Math.pow(0.25, dt);
      } else {
        p.vy += (p.kind === 'SHARD' ? 540 : 460) * dt;
      }
      if (p.rot !== undefined && p.vrot !== undefined) {
        p.rot += p.vrot * dt;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Stunt callouts run in real time so text stays crisp
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * rawDt;
      c.life -= rawDt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.landingShake > 0) {
      this.landingShake = Math.max(0, this.landingShake - rawDt * 28);
    }
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }
    if (this.springCooldown > 0) {
      this.springCooldown = Math.max(0, this.springCooldown - dt);
    }
    if (this.turboCooldown > 0) {
      this.turboCooldown = Math.max(0, this.turboCooldown - dt);
    }

    if (this.phase !== 'PLAYING') {
      this.skyPhase = (this.skyPhase + rawDt * 0.025) % SKY_KEYFRAMES.length;
      // Subtle idle afterburner plasma shimmer on start screen
      if (this.phase === 'START' && Math.random() < 0.22) {
        const livery = getCarLiveryById(this.profile.selectedLivery);
        this.particles.push({
          x: this.carX - 30,
          y: this.carY + 4 + (Math.random() - 0.5) * 6,
          vx: -55 - Math.random() * 40,
          vy: (Math.random() - 0.5) * 18,
          r: 2.6 + Math.random() * 2.2,
          color: Math.random() < 0.55 ? livery.jetCore : livery.jetTrail,
          life: 0.28,
          maxLife: 0.28,
          kind: 'FLAME',
        });
      }
      return;
    }

    // Continuous sky progression
    const progress = clamp(
      (this.carX - this.startX) / Math.max(1, this.finishX - this.startX),
      0,
      1
    );
    this.skyPhase = (this.stageMeta.skyStart + progress * 1.35) % SKY_KEYFRAMES.length;

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= rawDt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    const wasGrounded = this.grounded;
    const subDt = dt / PHYSICS_SUBSTEPS;
    let hitTurbo = false;
    let hitSpring = false;

    // =========================================================================
    // SUB-STEPPED DUAL-WHEEL SPRING-DAMPER CHOPPER PHYSICS
    // =========================================================================
    for (let step = 0; step < PHYSICS_SUBSTEPS; step++) {
      const holdLift = !this.grounded && this.jumpHeld && this.vy < 0 ? -290 : 0;
      this.vy += (GRAVITY + holdLift) * subDt;
      this.vx *= Math.pow(0.96, subDt);

      this.carX += this.vx * subDt;
      this.carY += this.vy * subDt;

      const prevAngle = this.carAngle;
      this.carAngle += this.angVel * subDt;

      const cosA = Math.cos(this.carAngle);
      const sinA = Math.sin(this.carAngle);
      const downX = -sinA;
      const downY = cosA;

      const rearHubX = this.carX - cosA * WHEEL_HALF_SPAN + downX * REST_SUSPENSION;
      const rearHubY = this.carY - sinA * WHEEL_HALF_SPAN + downY * REST_SUSPENSION;
      const frontHubX = this.carX + cosA * WHEEL_HALF_SPAN + downX * REST_SUSPENSION;
      const frontHubY = this.carY + sinA * WHEEL_HALF_SPAN + downY * REST_SUSPENSION;

      const rearDeck = this.sampleDeckAt(rearHubX, rearHubY + WHEEL_RADIUS);
      const frontDeck = this.sampleDeckAt(frontHubX, frontHubY + WHEEL_RADIUS);

      let rPen = 0;
      let fPen = 0;
      let rHit = false;
      let fHit = false;

      if (rearDeck) {
        const bottomY = rearHubY + WHEEL_RADIUS;
        const pen = bottomY - rearDeck.y;
        if (pen >= 0 && pen <= 34 && this.vy >= -230) {
          rPen = pen;
          rHit = true;
        }
      }
      if (frontDeck) {
        const bottomY = frontHubY + WHEEL_RADIUS;
        const pen = bottomY - frontDeck.y;
        if (pen >= 0 && pen <= 36 && this.vy >= -230) {
          fPen = pen;
          fHit = true;
        }
      }

      this.rearGrounded = rHit;
      this.frontGrounded = fHit;
      const contactCount = (rHit ? 1 : 0) + (fHit ? 1 : 0);

      if (contactCount > 0) {
        this.grounded = true;
        this.coyoteTimer = 0.16;

        let activeSlope = 0;
        let activeKind: RampSegment['kind'] = 'FLAT';
        if (rHit && fHit && rearDeck && frontDeck && rearDeck.seg.tier === frontDeck.seg.tier) {
          activeSlope = Math.atan2(frontDeck.y - rearDeck.y, frontHubX - rearHubX);
          activeKind = frontDeck.seg.kind;
        } else if (fHit && frontDeck) {
          activeSlope = frontDeck.slope;
          activeKind = frontDeck.seg.kind;
        } else if (rearDeck) {
          activeSlope = rearDeck.slope;
          activeKind = rearDeck.seg.kind;
        }

        if (activeKind === 'TURBO') hitTurbo = true;
        if (activeKind === 'SPRING') hitSpring = true;

        this.rearCompress = rHit
          ? clamp(rPen / MAX_COMPRESS, 0.08, 1)
          : lerp(this.rearCompress, 0, subDt * 18);
        this.frontCompress = fHit
          ? clamp(fPen / MAX_COMPRESS, 0.08, 1)
          : lerp(this.frontCompress, 0, subDt * 18);

        const maxPen = Math.max(rPen, fPen);
        const nx = Math.sin(activeSlope);
        const ny = -Math.cos(activeSlope);
        const tx = Math.cos(activeSlope);
        const ty = Math.sin(activeSlope);

        const springPush = maxPen * 0.74;
        this.carX += nx * springPush;
        this.carY += ny * springPush;

        let vTan = this.vx * tx + this.vy * ty;
        let vNorm = this.vx * nx + this.vy * ny;
        if (vNorm < 0) vNorm = 0;

        const slopeGravity = GRAVITY * Math.sin(activeSlope) * 0.78;
        const baseCruise = vTan < 265 ? 175 : 0;
        const gasForce = this.gasHeld ? 445 : 0;
        const boostForce = this.boostTimer > 0 ? 380 : 0;
        const turboPadForce = activeKind === 'TURBO' ? 520 : 0;
        const brakeForce = this.brakeHeld ? -490 : 0;
        const launchKick = activeKind === 'LAUNCH' ? 125 : 0;

        vTan +=
          (slopeGravity + baseCruise + gasForce + boostForce + turboPadForce + brakeForce + launchKick) *
          subDt;
        vTan *= Math.pow(0.955, subDt);
        const maxSpeed = this.boostTimer > 0 || activeKind === 'TURBO' ? 840 : 710;
        vTan = clamp(vTan, 100, maxSpeed);

        this.vx = tx * vTan + nx * vNorm;
        this.vy = ty * vTan + ny * vNorm;

        const angleErr = normalizeAngle(activeSlope - this.carAngle);
        this.angVel += angleErr * 165 * subDt;
        this.angVel *= Math.pow(0.004, subDt);
        if (contactCount === 2) {
          this.carAngle = lerp(this.carAngle, this.carAngle + angleErr, Math.min(1, subDt * 18));
        }
      } else {
        this.grounded = false;
        this.rearCompress = lerp(this.rearCompress, 0, subDt * 14);
        this.frontCompress = lerp(this.frontCompress, 0, subDt * 14);
        this.airTime += subDt;

        if (this.gasHeld) {
          this.angVel -= 14.8 * subDt;
          this.vx = Math.min(760, this.vx + 72 * subDt);
        } else if (this.brakeHeld) {
          this.angVel += 13.8 * subDt;
          this.vx = Math.max(125, this.vx - 85 * subDt);
        } else {
          const flightAngle = clamp(Math.atan2(this.vy, Math.max(160, this.vx)), -0.48, 0.52);
          const err = normalizeAngle(flightAngle - this.carAngle);
          this.angVel += err * 6.5 * subDt;
          this.angVel *= Math.pow(0.28, subDt);
        }
        this.angVel = clamp(this.angVel, -8.1, 8.1);

        // Full 360° flip detection + cinematic stunt slow-mo!
        this.airSpinAccum += this.carAngle - prevAngle;
        if (Math.abs(this.airSpinAccum) >= Math.PI * 1.72) {
          const isBackflip = this.airSpinAccum < 0;
          this.airSpinAccum -= Math.sign(this.airSpinAccum) * Math.PI * 2;
          this.flipsThisJump += 1;
          this.totalFlips += 1;
          const pts = this.flipsThisJump > 1 ? 450 : 300;
          this.addScore(pts);
          this.playChord([523.25, 659.25, 783.99], 0.17, 0.095);
          this.triggerSlowMo(0.42);
          const livery = getCarLiveryById(this.profile.selectedLivery);
          this.addCallout(
            this.flipsThisJump > 1
              ? `DOUBLE FLIP! +${pts}`
              : isBackflip
                ? `BACKFLIP! +${pts}`
                : `FRONTFLIP! +${pts}`,
            livery.neonSecondary,
            -48
          );
          this.spawnBurst(this.carX, this.carY, livery.neonPrimary, 14, 'SPARK');
        }
      }

      if (this.carX < 74) {
        this.carX = 74;
        this.vx = Math.max(150, Math.abs(this.vx));
      }
    }

    // =========================================================================
    // TRACK TOY TRIGGERS: TURBO STRIPS & SPRING JUMP PADS
    // =========================================================================
    if (hitTurbo && this.turboCooldown <= 0) {
      this.turboCooldown = 0.7;
      this.boostTimer = Math.max(this.boostTimer, 1.25);
      this.vx = Math.min(840, this.vx + 135);
      this.addScore(100);
      this.playTone(320, 740, 0.18, 'sawtooth', 0.085);
      this.addCallout('TURBO SURGE! +100', '#F472B6', -42);
      this.spawnBurst(this.carX - 18, this.carY + 12, '#F472B6', 12, 'FLAME');
    }

    if (hitSpring && this.springCooldown <= 0) {
      this.springCooldown = 0.45;
      this.grounded = false;
      this.rearGrounded = false;
      this.frontGrounded = false;
      this.coyoteTimer = 0;
      this.airTime = 0;
      this.airSpinAccum = 0;
      this.flipsThisJump = 0;
      this.vy = -640;
      this.vx = Math.min(760, Math.max(this.vx + 75, 440));
      this.angVel = -2.3;
      this.rearCompress = 0;
      this.frontCompress = 0;
      this.landingShake = 3.5;
      this.addScore(150);
      this.playChord([293.66, 440, 587.33, 880], 0.2, 0.1);
      this.addCallout('MEGA SPRING! +150', '#FACC15', -46);
      this.spawnBurst(this.carX, this.carY + 18, '#FACC15', 16, 'SPARK');
    }

    // =========================================================================
    // TOUCHDOWN EVALUATION
    // =========================================================================
    if (!wasGrounded && this.grounded) {
      const landDeck = this.sampleDeckAt(this.carX, this.carY + 26);
      const landSlope = landDeck ? landDeck.slope : 0;
      const misalign = Math.abs(normalizeAngle(this.carAngle - landSlope));

      if (this.airTime > 0.28) {
        this.landingShake = Math.min(7.5, 2.5 + this.airTime * 3.5);
        this.rearCompress = 0.96;
        this.frontCompress = 0.96;

        if (misalign < 0.5) {
          this.airStreak += 1;
          this.boostTimer = Math.max(this.boostTimer, this.flipsThisJump > 0 ? 1.2 : 0.7);
          const speedBonus = this.flipsThisJump > 0 ? 115 : 70;
          const curSpeed = Math.hypot(this.vx, this.vy);
          const nextSpeed = Math.min(800, curSpeed + speedBonus);
          this.vx = Math.cos(landSlope) * nextSpeed;
          this.vy = Math.sin(landSlope) * nextSpeed;

          const bonus = Math.round(95 * this.airTime * (1 + this.airStreak * 0.22));
          this.addScore(bonus);
          this.playTone(260, 510, 0.14, 'triangle', 0.11);
          const burstCol = landDeck?.seg.kind === 'GLASS_BRIDGE' ? '#67E8F9' : '#22D3EE';
          this.spawnBurst(this.carX, this.carY + 18, burstCol, 13, 'SPARK');
          this.addCallout(
            this.flipsThisJump > 0
              ? `NITRO BOOST! +${bonus}`
              : landDeck?.seg.kind === 'GLASS_BRIDGE'
                ? `SKYWAY LANDING! +${bonus}`
                : this.airStreak >= 2
                  ? `CLEAN ×${this.airStreak}! +${bonus}`
                  : `CLEAN LANDING! +${bonus}`,
            burstCol,
            -40
          );
        } else {
          this.airStreak = 0;
          this.vx *= 0.84;
          this.carAngle = landSlope;
          this.angVel = 0;
          this.playTone(150, 95, 0.15, 'sawtooth', 0.08);
          this.spawnBurst(this.carX, this.carY + 16, '#FB923C', 9, 'SPARK');
          this.addCallout('ROUGH LANDING', '#FB923C', -36);
        }
      }
      this.airTime = 0;
      this.airSpinAccum = 0;
      this.flipsThisJump = 0;
    }

    // Buffered Jump
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      const deck = this.sampleDeckAt(this.carX, this.carY + 28);
      const slope = deck ? deck.slope : 0;
      this.grounded = false;
      this.rearGrounded = false;
      this.frontGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.airTime = 0;
      this.airSpinAccum = 0;
      this.flipsThisJump = 0;

      const jumpImpulse = 495 * this.jumpCharge;
      this.vy = Math.min(this.vy - jumpImpulse * 0.82, -jumpImpulse * 0.92);
      this.vx = Math.min(760, this.vx + 58);
      this.angVel = -1.65 + slope * 0.4;
      this.rearCompress = 0;
      this.frontCompress = 0;

      this.playTone(280, 620, 0.16, 'sine', 0.12);
      const livery = getCarLiveryById(this.profile.selectedLivery);
      this.spawnBurst(this.carX, this.carY + 18, livery.neonPrimary, 10, 'SPARK');
    }

    // =========================================================================
    // MID-AIR FROSTED GLASS STUNT GATE SHATTER DETECTION
    // =========================================================================
    for (const gate of this.gates) {
      if (gate.broken) continue;
      const dx = Math.abs(this.carX - gate.x);
      const dy = Math.abs(this.carY - gate.y);
      if (dx < 34 && dy < gate.height * 0.56 + 22) {
        gate.broken = true;
        this.gatesBroken += 1;
        this.boostTimer = Math.max(this.boostTimer, 1.0);
        this.vx = Math.min(820, this.vx + 65);
        this.landingShake = Math.max(this.landingShake, 4.5);
        this.addScore(250);
        this.playGlassShatter();
        this.triggerSlowMo(0.45);
        this.addCallout('GLASS SHATTER! +250', gate.color, -52);
        this.spawnGlassShards(gate.x, gate.y, gate.height, gate.color);
      }
    }

    // Twin Cyan-Plasma + Sunset-Orange Afterburner Exhaust Streaks (matches cover art!)
    const livery = getCarLiveryById(this.profile.selectedLivery);
    const speed = Math.hypot(this.vx, this.vy);
    const jetChance = this.boostTimer > 0 ? 0.94 : this.gasHeld ? 0.72 : 0.3;
    if (Math.random() < jetChance) {
      const cosA = Math.cos(this.carAngle);
      const sinA = Math.sin(this.carAngle);
      this.particles.push({
        x: this.carX - cosA * 33,
        y: this.carY - sinA * 33 + 3 + (Math.random() - 0.5) * 6,
        vx: -this.vx * 0.36 - 75,
        vy: (Math.random() - 0.5) * 34,
        r: this.boostTimer > 0 ? 5.8 + Math.random() * 3.2 : 3.6 + Math.random() * 2.5,
        color:
          Math.random() < 0.48
            ? livery.jetCore
            : Math.random() < 0.82
              ? livery.jetTrail
              : livery.neonSecondary,
        life: 0.25,
        maxLife: 0.25,
        kind: 'FLAME',
      });
    }

    this.wheelSpin += speed * dt * 0.095;

    // Collect golden sky-rings
    for (const c of this.coins) {
      if (c.collected) continue;
      const dx = this.carX - c.x;
      const dy = this.carY - c.y;
      if (dx * dx + dy * dy < 40 * 40) {
        c.collected = true;
        this.addScore(120);
        this.playTone(620, 990, 0.11, 'sine', 0.1);
        this.spawnBurst(c.x, c.y, '#FBBF24', 9, 'SPARK');
      }
    }

    // Dynamic widescreen landscape camera
    const speedRatio = clamp((speed - 240) / 500, 0, 1);
    const airRatio = clamp(this.airTime / 1.1, 0, 1);
    const targetZoom = 1 - speedRatio * 0.1 - airRatio * 0.06 + this.slowMoZoom * 0.12;
    this.camZoom = lerp(this.camZoom, targetZoom, Math.min(1, rawDt * 4.2));

    const viewW = BASE_VIEW_W / this.camZoom;
    const viewH = BASE_VIEW_H / this.camZoom;
    const lookAheadX = clamp(this.vx * 0.24, 0, 180);
    const targetCamX = this.carX - viewW * 0.24 + lookAheadX * 0.35;
    const targetCamY = this.carY - viewH * 0.54 + clamp(this.vy * 0.08, -45, 55);
    this.camX = lerp(this.camX, targetCamX, Math.min(1, rawDt * 7.8));
    this.camY = lerp(this.camY, targetCamY, Math.min(1, rawDt * 5.4));

    // Check finish arch
    if (this.carX >= this.finishX) {
      this.phase = 'STAGE_CLEAR';
      this.slowMoTimer = 0;
      this.addScore(500 + this.stage * 150);

      // Compute 1..3 star mastery!
      const collected = this.coins.filter((c) => c.collected).length;
      const ringRatio = this.coins.length > 0 ? collected / this.coins.length : 1;
      const allGates = this.gates.length > 0 && this.gatesBroken >= this.gates.length;
      let stars = 1;
      if (ringRatio >= 0.55 || this.totalFlips >= 1 || this.gatesBroken >= 1) stars = 2;
      if ((ringRatio >= 0.72 && (this.totalFlips >= 1 || allGates)) || (this.totalFlips >= 2 && allGates)) {
        stars = 3;
      }
      this.starsEarned = stars;
      const prevStars = this.profile.starsByStage[this.stage] ?? 0;
      if (stars > prevStars) {
        this.profile = {
          ...this.profile,
          starsByStage: { ...this.profile.starsByStage, [this.stage]: stars },
        };
        saveRampProfile(this.profile);
      }

      this.playChord([523.25, 659.25, 783.99, 1046.5], 0.28, 0.12);
      this.spawnBurst(this.carX, this.carY - 30, '#34D399', 26, 'SPARK');
      this.spawnBurst(this.carX + 30, this.carY - 50, '#FBBF24', 22, 'SPARK');
      this.emitHud();
      return;
    }

    // Check canyon fall
    const lowestNearby = this.getLowestDeckY(this.carX);
    if (this.carY > lowestNearby + 360) {
      this.phase = 'GAME_OVER';
      this.slowMoTimer = 0;
      this.playTone(220, 85, 0.32, 'sawtooth', 0.11);
      this.emitHud();
      return;
    }

    this.hudThrottle += rawDt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private getLowestDeckY(x: number): number {
    let lowest = 400;
    for (const s of this.segments) {
      if (s.x2 >= x - 480 && s.x1 <= x + 480) {
        lowest = Math.max(lowest, s.y1, s.y2);
      }
    }
    return lowest;
  }

  private addScore(pts: number): void {
    this.score += pts;
    if (this.score > this.profile.bestScore) {
      this.profile = { ...this.profile, bestScore: this.score };
      saveRampProfile(this.profile);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    kind: RampParticle['kind'] = 'SPARK'
  ): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 80 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        r: 3 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        kind,
      });
    }
  }

  private spawnGlassShards(x: number, y: number, h: number, color: string): void {
    for (let i = 0; i < 24; i++) {
      const py = y + (Math.random() - 0.5) * h * 0.9;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: py,
        vx: this.vx * 0.45 + 140 + Math.random() * 240,
        vy: (Math.random() - 0.5) * 260 - 70,
        r: 4.5 + Math.random() * 5,
        color: i % 3 === 0 ? '#E0F2FE' : color,
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
        kind: 'SHARD',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private getCurrentSky(): SkySample {
    const idx = Math.floor(this.skyPhase) % SKY_KEYFRAMES.length;
    const next = (idx + 1) % SKY_KEYFRAMES.length;
    const t = this.skyPhase - Math.floor(this.skyPhase);
    const a = SKY_KEYFRAMES[idx];
    const b = SKY_KEYFRAMES[next];
    const topRgb = lerpTuple(a.top, b.top, t);
    const midRgb = lerpTuple(a.mid, b.mid, t);
    const botRgb = lerpTuple(a.bot, b.bot, t);
    const cloudTopRgb = lerpTuple(a.cloudTop, b.cloudTop, t);
    const cloudShadeRgb = lerpTuple(a.cloudShade, b.cloudShade, t);
    return {
      top: rgbStr(topRgb),
      mid: rgbStr(midRgb),
      bot: rgbStr(botRgb),
      topRgb,
      midRgb,
      botRgb,
      cloudTop: rgbStr(cloudTopRgb),
      cloudShade: rgbStr(cloudShadeRgb),
      starAlpha: lerp(a.starAlpha, b.starAlpha, t),
      label: t < 0.5 ? a.label : b.label,
    };
  }

  // ===========================================================================
  // HIGH-FIDELITY 2D FALLBACK & CLASSIC VIEW RENDERER
  // ===========================================================================
  private render(): void {
    const ctx = this.ctx;
    const sky = this.getCurrentSky();
    const w = this.cw;
    const h = this.ch;

    // 1. Cover-art Diagonal Sunset-to-Starry-Night Sky Gradient!
    const skyGrad = ctx.createLinearGradient(0, h * 0.92, w * 0.88, 0);
    skyGrad.addColorStop(0, sky.bot);
    skyGrad.addColorStop(0.45, sky.mid);
    skyGrad.addColorStop(1, sky.top);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Stars & Crescent Moon
    if (sky.starAlpha > 0.08) {
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${(sky.starAlpha * 0.85).toFixed(2)})`;
      for (let i = 0; i < 56; i++) {
        const sx = (((i * 197 + 53) % 1000) / 1000) * w;
        const sy = (((i * 113 + 29) % 1000) / 1000) * h * 0.52;
        const r = i % 5 === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent moon
      const mx = w * 0.84;
      const my = h * 0.18;
      ctx.globalAlpha = clamp(sky.starAlpha * 1.15, 0, 0.95);
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(mx, my, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sky.top;
      ctx.beginPath();
      ctx.arc(mx + 9, my - 5, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Clouds
    for (const c of this.clouds) {
      const parallax = c.layer === 0 ? 0.12 : 0.24;
      const span = w + 420;
      const sx = (((c.x - this.camX * parallax) % span) + span) % span - 180;
      const sy = (c.y / BASE_VIEW_H) * h;
      this.drawFluffyCloud(ctx, sx, sy, c.scale * (h / BASE_VIEW_H), sky.cloudTop, sky.cloudShade);
    }

    // 4. Distant parallax mountain ridge + illuminated city skyline silhouettes
    ctx.save();
    ctx.fillStyle = 'rgba(11, 16, 36, 0.38)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 80; x += 80) {
      const wx = x + this.camX * 0.15;
      const mh = Math.sin(wx * 0.0024) * 48 + Math.cos(wx * 0.0052) * 24;
      ctx.lineTo(x, h * 0.72 + mh * (h / BASE_VIEW_H));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // City skyline towers along horizon
    const citySpan = 72;
    const cityOffset = -((this.camX * 0.24) % citySpan);
    for (let bx = cityOffset - citySpan; bx < w + citySpan; bx += citySpan) {
      const idx = Math.floor((bx + this.camX * 0.24) / citySpan);
      const bh = 38 + Math.abs(Math.sin(idx * 1.93)) * 68;
      const bw = 28 + Math.abs(Math.cos(idx * 2.7)) * 22;
      ctx.fillStyle = 'rgba(10, 14, 28, 0.56)';
      ctx.fillRect(bx, h - bh, bw, bh);
      // Warm amber city windows
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.18 + sky.starAlpha * 0.35).toFixed(2)})`;
      for (let wy = h - bh + 8; wy < h - 10; wy += 12) {
        if ((idx + wy) % 3 !== 0) {
          ctx.fillRect(bx + 5, wy, bw - 10, 3);
        }
      }
    }
    ctx.restore();

    // 5. World-space transform
    const baseScale = Math.min(w / BASE_VIEW_W, h / BASE_VIEW_H);
    const totalScale = baseScale * this.camZoom;
    const shakeX = this.landingShake > 0 ? (Math.random() - 0.5) * this.landingShake : 0;
    const shakeY = this.landingShake > 0 ? (Math.random() - 0.5) * this.landingShake : 0;
    const visibleWorldW = w / totalScale;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.scale(totalScale, totalScale);
    ctx.translate(-this.camX, -this.camY);

    // Draw ramp decks with architectural steel-truss scaffolding
    for (const seg of this.segments) {
      if (seg.x2 < this.camX - 180 || seg.x1 > this.camX + visibleWorldW + 180) continue;
      this.drawRampSegment2D(ctx, seg);
    }

    // Finish arch
    ctx.save();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(this.finishX, this.finishY);
    ctx.lineTo(this.finishX, this.finishY - 126);
    ctx.stroke();
    ctx.fillStyle = '#10B981';
    ctx.fillRect(this.finishX, this.finishY - 126, 70, 34);
    ctx.fillStyle = '#070910';
    ctx.font = '800 12px Outfit, sans-serif';
    ctx.fillText('FINISH', this.finishX + 12, this.finishY - 104);
    ctx.restore();

    // Frosted Glass Stunt Gates
    for (const g of this.gates) {
      if (g.broken || g.x < this.camX - 80 || g.x > this.camX + visibleWorldW + 80) continue;
      this.drawGlassGate2D(ctx, g);
    }

    // Collectible crystal sky-rings
    const now = this.elapsed * 4;
    for (const c of this.coins) {
      if (c.collected || c.x < this.camX - 50 || c.x > this.camX + visibleWorldW + 50) continue;
      const by = c.y + Math.sin(now + c.bobOffset) * 5;
      ctx.save();
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c.x, by, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(c.x, by, 9, 0, Math.PI * 1.2);
      ctx.stroke();
      ctx.restore();
    }

    // Cover-Art Neon Stunt Supercar with Dual-Wheel Suspension
    this.drawCoverSupercar2D(ctx);

    // Particles (flames, sparks, glass shards)
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.kind === 'SHARD') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        ctx.beginPath();
        ctx.moveTo(0, -p.r);
        ctx.lineTo(p.r * 0.75, 0);
        ctx.lineTo(0, p.r);
        ctx.lineTo(-p.r * 0.65, 0.2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating stunt callouts
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (c.life / c.maxLife) * 1.4));
      ctx.font = '900 17px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(7, 9, 16, 0.88)';
      ctx.fillText(c.text, c.x + 1.5, c.y + 1.5);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawRampSegment2D(ctx: CanvasRenderingContext2D, seg: RampSegment): void {
    const isGlassBridge = seg.kind === 'GLASS_BRIDGE';
    const deckThick = isGlassBridge ? 14 : 24;

    if (!isGlassBridge) {
      // Architectural steel-truss piers & cross-bracing beneath solid viaducts
      ctx.save();
      const pillarSpacing = 120;
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const count = Math.max(2, Math.floor(dx / pillarSpacing) + 1);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
      ctx.lineWidth = 4;
      for (let i = 0; i < count; i++) {
        const t = i / Math.max(1, count - 1);
        const px = seg.x1 + dx * t;
        const py = seg.y1 + dy * t + deckThick;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + 360);
        ctx.stroke();

        // Diagonal truss X-bracing between adjacent piers
        if (i < count - 1) {
          const nt = (i + 1) / Math.max(1, count - 1);
          const nx = seg.x1 + dx * nt;
          const ny = seg.y1 + dy * nt + deckThick;
          ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px, py + 12);
          ctx.lineTo(nx, ny + 82);
          ctx.moveTo(nx, ny + 12);
          ctx.lineTo(px, py + 82);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.72)';
          ctx.lineWidth = 4;
        }
      }
      ctx.restore();
    }

    // Deck body
    ctx.fillStyle = isGlassBridge ? 'rgba(56, 189, 248, 0.28)' : '#1E293B';
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.lineTo(seg.x2, seg.y2 + deckThick);
    ctx.lineTo(seg.x1, seg.y1 + deckThick);
    ctx.closePath();
    ctx.fill();

    // Glowing rail color cue
    const railColor =
      seg.kind === 'LAUNCH'
        ? '#F59E0B'
        : seg.kind === 'TURBO'
          ? '#F472B6'
          : seg.kind === 'SPRING'
            ? '#FACC15'
            : seg.kind === 'GLASS_BRIDGE'
              ? '#67E8F9'
              : seg.kind === 'FLAT'
                ? '#34D399'
                : '#22D3EE';

    ctx.strokeStyle = railColor;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // Special visual motifs for Turbo, Spring, and Launch Kickers
    if (seg.kind === 'TURBO') {
      ctx.save();
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 2.6;
      const steps = 5;
      for (let i = 1; i <= steps; i++) {
        const t = i / (steps + 1);
        const mx = lerp(seg.x1, seg.x2, t);
        const my = lerp(seg.y1, seg.y2, t) - 7;
        ctx.beginPath();
        ctx.moveTo(mx - 8, my - 5);
        ctx.lineTo(mx + 2, my);
        ctx.lineTo(mx - 8, my + 5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (seg.kind === 'SPRING') {
      ctx.save();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      const mx = (seg.x1 + seg.x2) * 0.5;
      const my = (seg.y1 + seg.y2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(mx - 18, my + 12);
      ctx.lineTo(mx + 18, my + 6);
      ctx.lineTo(mx - 18, my + 1);
      ctx.lineTo(mx + 18, my - 4);
      ctx.stroke();
      ctx.restore();
    } else if (seg.kind === 'LAUNCH') {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.6;
      const mx = (seg.x1 + seg.x2) * 0.55;
      const my = (seg.y1 + seg.y2) * 0.55 - 12;
      ctx.beginPath();
      ctx.moveTo(mx - 10, my + 8);
      ctx.lineTo(mx, my - 4);
      ctx.lineTo(mx + 10, my + 8);
      ctx.stroke();
      ctx.restore();
    }

    if (seg.hasLeftWall) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(seg.x1 - 12, seg.y1 - 68, 12, 72);
    }
    if (seg.hasRightWall) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(seg.x2, seg.y2 - 68, 12, 72);
    }
  }

  private drawGlassGate2D(ctx: CanvasRenderingContext2D, g: GlassStuntGate): void {
    ctx.save();
    const halfH = g.height * 0.5;
    // Frosted glass panel
    ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
    ctx.fillRect(g.x - 6, g.y - halfH, 12, g.height);
    // Glowing neon border frame
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(g.x - 6, g.y - halfH, 12, g.height);
    // Diagonal crystal glint streaks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(g.x - 4, g.y - halfH + 18);
    ctx.lineTo(g.x + 4, g.y - halfH + 34);
    ctx.moveTo(g.x - 4, g.y + 8);
    ctx.lineTo(g.x + 4, g.y + 24);
    ctx.stroke();
    ctx.restore();
  }

  private drawFluffyCloud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    topColor: string,
    shadeColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = shadeColor;
    ctx.beginPath();
    ctx.arc(-34, 8, 24, 0, Math.PI * 2);
    ctx.arc(0, 6, 30, 0, Math.PI * 2);
    ctx.arc(36, 9, 23, 0, Math.PI * 2);
    ctx.roundRect(-52, 6, 106, 22, 11);
    ctx.fill();

    ctx.fillStyle = topColor;
    ctx.beginPath();
    ctx.arc(-30, 2, 22, 0, Math.PI * 2);
    ctx.arc(-6, -12, 28, 0, Math.PI * 2);
    ctx.arc(24, -4, 24, 0, Math.PI * 2);
    ctx.arc(44, 6, 16, 0, Math.PI * 2);
    ctx.roundRect(-48, 2, 96, 18, 9);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 2D Cover-Art Neon Supercar (matches cover_ramp_runner_1797185070504.jpg!)
   */
  private drawCoverSupercar2D(ctx: CanvasRenderingContext2D): void {
    const livery = getCarLiveryById(this.profile.selectedLivery);
    const flicker = Math.sin(this.elapsed * 30) * 3.5;

    ctx.save();
    ctx.translate(this.carX, this.carY);
    ctx.rotate(this.carAngle);

    const avgComp = (this.rearCompress + this.frontCompress) * 0.5;
    const bodyDrop = avgComp * 4.2;
    const rearWheelY = REST_SUSPENSION - this.rearCompress * MAX_COMPRESS;
    const frontWheelY = REST_SUSPENSION - this.frontCompress * MAX_COMPRESS;

    // 1. Chassis + Afterburners
    ctx.save();
    ctx.translate(0, bodyDrop);

    // Twin Cyan-Plasma + Sunset-Orange Afterburner Jets!
    const jetLen = (this.boostTimer > 0 ? 44 : this.gasHeld ? 28 : 14) + flicker;
    // Lower sunset-orange ribbon
    ctx.fillStyle = livery.jetTrail;
    ctx.beginPath();
    ctx.moveTo(-31, 4);
    ctx.lineTo(-31 - jetLen * 1.15, 7);
    ctx.lineTo(-31, 10);
    ctx.closePath();
    ctx.fill();
    // Upper electric-cyan plasma core
    ctx.fillStyle = livery.jetCore;
    ctx.beginPath();
    ctx.moveTo(-32, -2);
    ctx.lineTo(-32 - jetLen, 2.5);
    ctx.lineTo(-32, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-32, 0.5);
    ctx.lineTo(-32 - jetLen * 0.48, 2.5);
    ctx.lineTo(-32, 4.5);
    ctx.closePath();
    ctx.fill();

    // Suspension arms
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-WHEEL_HALF_SPAN, 2);
    ctx.lineTo(-WHEEL_HALF_SPAN, rearWheelY - bodyDrop);
    ctx.moveTo(WHEEL_HALF_SPAN, 2);
    ctx.lineTo(WHEEL_HALF_SPAN, frontWheelY - bodyDrop);
    ctx.stroke();

    // Sculpted Mid-Engine Hypercar Silhouette
    const bodyGrad = ctx.createLinearGradient(-34, -18, 34, 10);
    bodyGrad.addColorStop(0, livery.bodySecondary);
    bodyGrad.addColorStop(0.55, livery.bodyPrimary);
    bodyGrad.addColorStop(1, '#12183A');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-34, 7);
    ctx.lineTo(-35, -3);
    ctx.lineTo(-27, -11);
    ctx.lineTo(-10, -18);
    ctx.lineTo(8, -17);
    ctx.lineTo(22, -9);
    ctx.lineTo(35, -4);
    ctx.lineTo(36, 4);
    ctx.lineTo(32, 8);
    ctx.closePath();
    ctx.fill();

    // Glowing Electric-Cyan Upper Body Contour Outline (exact cover-art look!)
    ctx.strokeStyle = livery.neonPrimary;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Smoked Glassy Fastback Canopy with Magenta/Cyan Window Trim
    ctx.fillStyle = livery.canopyHex;
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(7, -14.5);
    ctx.lineTo(18, -7);
    ctx.lineTo(-13, -7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = livery.neonSecondary;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Slatted Rear Engine Louvers
    ctx.strokeStyle = livery.neonPrimary;
    ctx.lineWidth = 1.4;
    for (let l = 0; l < 4; l++) {
      const lx = -14 - l * 3.5;
      const ly = -14 + l * 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 4, ly + 3);
      ctx.stroke();
    }

    // Sculpted Side Air Intake Wedge (Neon Magenta + Sunset Gold trim!)
    ctx.strokeStyle = livery.neonSecondary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(-5, -4);
    ctx.lineTo(14, -4);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.stroke();

    // Sunset-Gold Lower Rocker & Front Splitter Trim
    ctx.strokeStyle = livery.neonAccent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, 7.5);
    ctx.lineTo(14, 7.5);
    ctx.moveTo(28, 7);
    ctx.lineTo(36, 4.5);
    ctx.stroke();

    // Sharp LED Headlight Glint
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.ellipse(30, -3.5, 4.2, 1.8, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Raised GT Rear Wing Spoiler with Cyan/Gold Trim
    ctx.strokeStyle = livery.neonAccent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-28, -9);
    ctx.lineTo(-33, -17);
    ctx.stroke();
    ctx.fillStyle = livery.bodySecondary;
    ctx.strokeStyle = livery.neonPrimary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-39, -19);
    ctx.lineTo(-24, -16);
    ctx.lineTo(-26, -13);
    ctx.lineTo(-38, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // 2. Tri-Tone Glowing Supercar Wheels (Sunset Gold outer rim + Pink inner + Cyan hub!)
    const wheelSpecs = [
      { wx: -WHEEL_HALF_SPAN, wy: rearWheelY },
      { wx: WHEEL_HALF_SPAN, wy: frontWheelY },
    ];
    for (const { wx, wy } of wheelSpecs) {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(this.wheelSpin);

      // Dark low-profile tire
      ctx.fillStyle = '#0D111E';
      ctx.beginPath();
      ctx.arc(0, 0, WHEEL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Sunset-gold glowing outer rim ring
      ctx.strokeStyle = livery.neonAccent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, WHEEL_RADIUS - 1.4, 0, Math.PI * 2);
      ctx.stroke();

      // Hot-pink inner alloy ring + spokes
      ctx.strokeStyle = livery.neonSecondary;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, WHEEL_RADIUS - 4, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (WHEEL_RADIUS - 3.2), Math.sin(a) * (WHEEL_RADIUS - 3.2));
        ctx.stroke();
      }

      // Electric-cyan glowing center hub
      ctx.fillStyle = livery.neonPrimary;
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  private emitHud(): void {
    const sky = this.getCurrentSky();
    const collected = this.coins.filter((c) => c.collected).length;
    const progress = clamp(
      (this.carX - this.startX) / Math.max(1, this.finishX - this.startX),
      0,
      1
    );
    const speed = Math.hypot(this.vx, this.vy);
    const latest = this.callouts.length > 0 ? this.callouts[this.callouts.length - 1] : null;

    this.onHud({
      phase: this.phase,
      stage: this.stage,
      stageName: this.stageMeta.name,
      stageTagline: this.stageMeta.tagline,
      archetype: this.stageMeta.archetype,
      score: this.score,
      bestScore: this.profile.bestScore,
      speedKmh: Math.round(speed * 0.34),
      progress,
      coins: collected,
      totalCoins: this.coins.length,
      gatesBroken: this.gatesBroken,
      totalGates: this.gates.length,
      biomeLabel: sky.label,
      airStreak: this.airStreak,
      flips: this.totalFlips,
      starsEarned: this.starsEarned,
      totalStars: getTotalRampStars(this.profile),
      starsByStage: this.profile.starsByStage,
      selectedLivery: this.profile.selectedLivery,
      slowMoActive: this.slowMoTimer > 0.02,
      boostActive: this.boostTimer > 0.05,
      activeCallout: latest ? { text: latest.text, color: latest.color, id: latest.id } : null,
      sfxOn: this.sfxOn,
    });
  }
}
