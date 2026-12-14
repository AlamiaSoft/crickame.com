/**
 * GAMEPAD.win Luminous 3D Design System — Outline-Free HTML5 Canvas 2D & FX Primitives
 *
 * Shared 60fps canvas render helpers for Arcade games & Puzzle FX overlays:
 * - Sculpted 2.5D blocks, luminous capsule beams, and plasma orbs
 * - 3-pass polyline energy conduits (`drawLuminousEnergyPath`)
 * - 4-point studio kinetic star flares (`drawLuminousStarFlare`)
 * - Sweeping cyan → violet → molten-gold kinetic ribbons (`drawLuminousRibbonSweep`)
 * - Mobile-safe `<60`-particle `LuminousParticleSystem` for checkpoint sparks & win celebrations
 */

export interface LuminousBlockOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
  /** Three vertical stops [topSpecular, midBody, bottomDepth] */
  stops: readonly [string, string, string];
  /** Optional damage fracture overlay (`0` = pristine, `0..1` = damaged) */
  damageRatio?: number;
  /** Optional subtle glow color (automatically capped to shadowBlur <= 14) */
  glowColor?: string;
  glowBlur?: number;
}

export interface LuminousOrbOptions {
  x: number;
  y: number;
  radius: number;
  /** Radial stops [coreHighlight, midGlow, outerEdge] */
  stops?: readonly [string, string, string];
  glowColor?: string;
  glowBlur?: number;
}

export interface LuminousBeamOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  stops?: readonly [string, string, string];
  glowColor?: string;
  glowBlur?: number;
}

export interface LuminousEnergyPathOptions {
  points: ReadonlyArray<{ x: number; y: number }>;
  width?: number;
  coreColor?: string;
  glowColor?: string;
  filamentColor?: string;
}

export interface LuminousStarFlareOptions {
  x: number;
  y: number;
  radius: number;
  color?: string;
  alpha?: number;
  rotationRad?: number;
}

export interface LuminousRibbonSweepOptions {
  width: number;
  height: number;
  progress: number;
}

const MAX_SAFE_GLOW_BLUR = 14;
const MAX_PARTICLES = 56;

/**
 * Draws a subtle recessed blueprint grid inside an Arcade cosmic viewport.
 */
export function drawLuminousViewportGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  step = 48,
  lineColor = 'rgba(56, 189, 248, 0.055)',
): void {
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = step; gx < width; gx += step) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = step; gy < height; gy += step) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws an outline-free 2.5D sculpted rounded block (bricks, tiles, barriers).
 * Uses a 3-stop body gradient, soft top specular sheen, subtle bottom lip, and 1px light rim.
 */
export function drawLuminousBlock(
  ctx: CanvasRenderingContext2D,
  opts: LuminousBlockOptions,
): void {
  const { x, y, width, height, stops, damageRatio = 0, glowColor, glowBlur = 0 } = opts;
  if (width <= 0 || height <= 0) return;

  const r = Math.min(opts.radius ?? 7, height * 0.42, width * 0.42);
  const [cTop, cMid, cBot] = stops;

  ctx.save();
  if (glowColor && glowBlur > 0) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, glowBlur);
  }

  // Sculpted 3-stop body fill
  const grad = ctx.createLinearGradient(x, y, x, y + height);
  grad.addColorStop(0, cTop);
  grad.addColorStop(0.46, cMid);
  grad.addColorStop(1, cBot);

  ctx.beginPath();
  ctx.roundRect(x, y, width, height, r);
  ctx.fillStyle = grad;
  ctx.fill();

  // Disable shadow for crisp interior highlights
  ctx.shadowBlur = 0;

  // Top-left luminous gloss bevel strip (gives 3D glass thickness without black outlines)
  const glossH = Math.max(2, height * 0.34);
  const glossGrad = ctx.createLinearGradient(x, y + 1, x, y + 1 + glossH);
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.2, Math.max(0, width - 3), glossH, Math.max(1, r - 1.5));
  ctx.fillStyle = glossGrad;
  ctx.fill();

  // Delicate 1px specular light rim (never dark stroke)
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1), r);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Multi-HP armored fracture indicator
  if (damageRatio > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
    ctx.fillStyle = `rgba(7, 11, 30, ${Math.min(0.45, 0.28 + damageRatio * 0.2).toFixed(2)})`;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.28, y + 2);
    ctx.lineTo(x + width * 0.48, y + height * 0.54);
    ctx.lineTo(x + width * 0.66, y + height - 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws an outline-free luminous capsule beam (paddles, plasma bars, laser rails).
 */
export function drawLuminousBeam(
  ctx: CanvasRenderingContext2D,
  opts: LuminousBeamOptions,
): void {
  const {
    x,
    y,
    width,
    height,
    stops = ['#E0F7FF', '#08BCEB', '#1D4ED8'],
    glowColor = 'rgba(8, 188, 235, 0.55)',
    glowBlur = 14,
  } = opts;
  if (width <= 0 || height <= 0) return;

  const r = height / 2;
  const [cTop, cMid, cBot] = stops;

  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, glowBlur);

  const grad = ctx.createLinearGradient(x, y, x, y + height);
  grad.addColorStop(0, cTop);
  grad.addColorStop(0.48, cMid);
  grad.addColorStop(1, cBot);

  ctx.beginPath();
  ctx.roundRect(x, y, width, height, r);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowBlur = 0;

  // Inner specular beam core
  const corePadX = Math.min(12, width * 0.14);
  const coreH = Math.max(2, height * 0.28);
  ctx.beginPath();
  ctx.roundRect(x + corePadX, y + 2, Math.max(0, width - corePadX * 2), coreH, coreH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.fill();

  // Crisp light rim
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1), r);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a 3-pass outline-free polyline energy conduit (soft bloom -> vibrant core -> white filament).
 */
export function drawLuminousEnergyPath(
  ctx: CanvasRenderingContext2D,
  opts: LuminousEnergyPathOptions,
): void {
  const {
    points,
    width = 8,
    coreColor = '#08BCEB',
    glowColor = 'rgba(56, 242, 255, 0.26)',
    filamentColor = 'rgba(255, 255, 255, 0.9)',
  } = opts;
  if (points.length < 2) return;

  const trace = () => {
    const p0 = points[0];
    if (!p0) return;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < points.length; i += 1) {
      const pt = points[i];
      if (pt) ctx.lineTo(pt.x, pt.y);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pass 1: Wide soft bloom
  trace();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = width * 2.4;
  ctx.stroke();

  // Pass 2: Saturated luminous core
  trace();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = width;
  ctx.stroke();

  // Pass 3: Crisp white inner filament
  trace();
  ctx.strokeStyle = filamentColor;
  ctx.lineWidth = Math.max(1.5, width * 0.34);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws an outline-free 3D luminous plasma orb with off-center specular core.
 */
export function drawLuminousOrb(
  ctx: CanvasRenderingContext2D,
  opts: LuminousOrbOptions,
): void {
  const {
    x,
    y,
    radius,
    stops = ['#FFFFFF', '#FDE047', '#F97316'],
    glowColor = 'rgba(255, 194, 28, 0.72)',
    glowBlur = 13,
  } = opts;
  if (radius <= 0) return;

  const [cCore, cMid, cEdge] = stops;

  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, glowBlur);

  const grad = ctx.createRadialGradient(
    x - radius * 0.3,
    y - radius * 0.3,
    radius * 0.1,
    x,
    y,
    radius,
  );
  grad.addColorStop(0, cCore);
  grad.addColorStop(0.48, cMid);
  grad.addColorStop(1, cEdge);

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle top-left specular gleam dot
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x - radius * 0.32, y - radius * 0.32, Math.max(1.2, radius * 0.22), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a studio 4-point diamond star flare (`star4` motif from `game-icons.ts`).
 */
export function drawLuminousStarFlare(
  ctx: CanvasRenderingContext2D,
  opts: LuminousStarFlareOptions,
): void {
  const { x, y, radius, color = '#FDE047', alpha = 1, rotationRad = 0 } = opts;
  if (radius <= 0.5 || alpha <= 0.01) return;

  const ir = radius * 0.26;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.rotate(rotationRad);

  ctx.shadowColor = color;
  ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, radius * 0.85);

  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(ir, -ir);
  ctx.lineTo(radius, 0);
  ctx.lineTo(ir, ir);
  ctx.lineTo(0, radius);
  ctx.lineTo(-ir, ir);
  ctx.lineTo(-radius, 0);
  ctx.lineTo(-ir, -ir);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, ir * 0.72), 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a sweeping cyan -> violet -> molten-gold kinetic celebration arc on canvas.
 */
export function drawLuminousRibbonSweep(
  ctx: CanvasRenderingContext2D,
  opts: LuminousRibbonSweepOptions,
): void {
  const { width, height, progress } = opts;
  if (progress <= 0 || progress >= 1) return;

  const alpha = progress < 0.25 ? progress / 0.25 : 1 - (progress - 0.25) / 0.75;
  const cx = width * 0.5;
  const cy = height * 0.54;
  const rx = width * (0.34 + progress * 0.14);
  const ry = height * (0.28 + progress * 0.12);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.85));
  const grad = ctx.createLinearGradient(cx - rx, cy + ry * 0.5, cx + rx, cy - ry * 0.5);
  grad.addColorStop(0, '#22F2FF');
  grad.addColorStop(0.5, '#A855F7');
  grad.addColorStop(1, '#FFC21C');

  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(3, 10 * (1 - progress * 0.45));
  ctx.lineCap = 'round';
  ctx.shadowColor = '#22F2FF';
  ctx.shadowBlur = 12;

  ctx.beginPath();
  const startA = Math.PI * (0.15 + progress * 0.35);
  const endA = startA + Math.PI * 0.92;
  ctx.ellipse(cx, cy, rx, ry, -0.22, startA, endA);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  kind: 'star' | 'shard' | 'orb';
  age: number;
  life: number;
  rot: number;
  vrot: number;
}

/**
 * Mobile-safe `<60`-particle Canvas 2D FX engine for checkpoint star-flare bursts,
 * step sparks, and branded win celebrations. Auto-sleeps when idle to save battery.
 */
export class LuminousParticleSystem {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private particles: FxParticle[] = [];
  private ribbonProgress = -1;
  private rafId: number | null = null;
  private lastTs = 0;
  private reducedMotion = false;
  private width = 0;
  private height = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.clear();
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    const targetW = Math.floor(this.width * dpr);
    const targetH = Math.floor(this.height * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  public burstStarFlares(
    normX: number,
    normY: number,
    count = 12,
    palette: readonly string[] = ['#FFF7B2', '#FFC21C', '#38F2FF', '#A855F7'],
  ): void {
    if (this.reducedMotion) return;
    this.resize();
    const cx = normX * this.width;
    const cy = normY * this.height;
    const safeCount = Math.min(count, MAX_PARTICLES - this.particles.length);

    for (let i = 0; i < safeCount; i += 1) {
      const angle = (Math.PI * 2 * i) / Math.max(1, safeCount) + (Math.random() - 0.5) * 0.45;
      const speed = 55 + Math.random() * 135;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        radius: 4.5 + Math.random() * 6.5,
        color: palette[i % palette.length] ?? '#22F2FF',
        kind: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'shard' : 'orb',
        age: 0,
        life: 0.48 + Math.random() * 0.36,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 5.2,
      });
    }
    this.ensureLoop();
  }

  public celebrateWin(): void {
    if (this.reducedMotion) return;
    this.resize();
    this.ribbonProgress = 0.001;
    const palette = ['#22F2FF', '#FFC21C', '#22E58B', '#E879F9', '#FFF7B2'];
    const budget = Math.min(44, MAX_PARTICLES - this.particles.length);

    for (let i = 0; i < budget; i += 1) {
      const angle = (Math.PI * 2 * i) / Math.max(1, budget) + (Math.random() - 0.5) * 0.35;
      const speed = 90 + Math.random() * 210;
      this.particles.push({
        x: this.width * (0.28 + Math.random() * 0.44),
        y: this.height * (0.28 + Math.random() * 0.44),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 55,
        radius: 5 + Math.random() * 7.5,
        color: palette[i % palette.length] ?? '#22F2FF',
        kind: i % 2 === 0 ? 'star' : 'shard',
        age: 0,
        life: 0.95 + Math.random() * 0.55,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 6.5,
      });
    }
    this.ensureLoop();
  }

  public clear(): void {
    this.particles = [];
    this.ribbonProgress = -1;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  public dispose(): void {
    this.clear();
  }

  private ensureLoop(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    const ctx = this.ctx;
    if (!ctx) {
      this.rafId = null;
      return;
    }

    ctx.clearRect(0, 0, this.width, this.height);

    if (this.ribbonProgress > 0) {
      drawLuminousRibbonSweep(ctx, {
        width: this.width,
        height: this.height,
        progress: this.ribbonProgress,
      });
      this.ribbonProgress += dt * 0.92;
      if (this.ribbonProgress >= 1) {
        this.ribbonProgress = -1;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.955;
      p.vy = p.vy * 0.955 + 160 * dt;
      p.rot += p.vrot * dt;

      const alpha = 1 - t * t;
      const scale = 1 - t * 0.35;

      if (p.kind === 'star') {
        drawLuminousStarFlare(ctx, {
          x: p.x,
          y: p.y,
          radius: p.radius * scale,
          color: p.color,
          alpha,
          rotationRad: p.rot,
        });
      } else if (p.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.radius * 0.9 * scale);
        ctx.lineTo(p.radius * 0.55 * scale, p.radius * 0.7 * scale);
        ctx.lineTo(-p.radius * 0.55 * scale, p.radius * 0.7 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        drawLuminousOrb(ctx, {
          x: p.x,
          y: p.y,
          radius: Math.max(1.8, p.radius * 0.5 * scale),
          stops: ['#FFFFFF', p.color, p.color],
          glowColor: p.color,
          glowBlur: 8,
        });
      }
    }

    if (this.particles.length > 0 || this.ribbonProgress > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
    }
  };
}
