/**
 * GAMEPAD.win Luminous 3D Design System — Outline-Free HTML5 Canvas 2D Primitives
 *
 * Shared 60fps canvas render helpers for Arcade games (BrickIt, Cosmic Dash, etc.)
 * implementing sculpted top-left specular gradients, delicate 1px light rims,
 * zero heavy dark cartoon outlines, and mobile-safe glow caps (`shadowBlur <= 14`).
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

const MAX_SAFE_GLOW_BLUR = 14;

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
 * Draws an outline-free 3D sculpted rounded block (bricks, tiles, barriers).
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
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.2, Math.max(0, width - 3), glossH, Math.max(1, r - 1.5));
  ctx.fillStyle = glossGrad;
  ctx.fill();

  // Delicate 1px specular light rim (never dark stroke)
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(0, width - 1), Math.max(0, height - 1), r);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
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
