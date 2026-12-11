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

/**
 * Authoritative GAMEPAD.win Cosmic Obsidian & Prismatic Jewel Palette
 */
export const COSMIC_JEWEL_PALETTE = {
  voidBg: '#07090F',
  nebulaBg: '#11182B',
  cyan: '#2BE4FF',
  cyanLight: '#7CEEFF',
  cobalt: '#1D6EFF',
  violet: '#B24BF3',
  violetLight: '#E88CFF',
  amber: '#FFB81C',
  amberLight: '#FFE074',
  emerald: '#34D399',
  rose: '#F43F5E',
  pinWhite: '#FFFFFF',
} as const;

export interface IsometricCubeOptions {
  cx: number;
  cy: number;
  tileW: number;
  tileH: number;
  blockH: number;
  topLight: string;
  top: string;
  left: string;
  right: string;
  edge?: string;
  glowColor?: string;
  glowBlur?: number;
}

/**
 * Draws an outline-free 3-plane shaded isometric 3D prism matching the
 * GridLock Isometric 3D Gold Standard (`gridlock_final_verified_isometric_puzzle.html`).
 */
export function drawIsometricCube(
  ctx: CanvasRenderingContext2D,
  opts: IsometricCubeOptions,
): void {
  const {
    cx,
    cy,
    tileW,
    tileH,
    blockH,
    topLight,
    top,
    left,
    right,
    edge = 'rgba(255, 255, 255, 0.72)',
    glowColor,
    glowBlur = 0,
  } = opts;
  const hw = tileW * 0.5;
  const hh = tileH * 0.5;

  const pTop = { x: cx, y: cy - blockH };
  const pRight = { x: cx + hw, y: cy + hh - blockH };
  const pBottom = { x: cx, y: cy + tileH - blockH };
  const pLeft = { x: cx - hw, y: cy + hh - blockH };

  ctx.save();
  if (glowColor && glowBlur > 0) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, glowBlur);
  }

  // Left vertical plane
  ctx.beginPath();
  ctx.moveTo(pLeft.x, pLeft.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pBottom.x, pBottom.y + blockH);
  ctx.lineTo(pLeft.x, pLeft.y + blockH);
  ctx.closePath();
  ctx.fillStyle = left;
  ctx.fill();

  // Right vertical plane
  ctx.beginPath();
  ctx.moveTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pBottom.x, pBottom.y + blockH);
  ctx.lineTo(pRight.x, pRight.y + blockH);
  ctx.closePath();
  ctx.fillStyle = right;
  ctx.fill();

  // Top isometric diamond face with specular linear sheen
  const topGrad = ctx.createLinearGradient(pLeft.x, pTop.y, pRight.x, pBottom.y);
  topGrad.addColorStop(0, topLight);
  topGrad.addColorStop(1, top);
  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.closePath();
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Crisp luminous ridge highlight
  ctx.shadowBlur = 0;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(pLeft.x, pLeft.y);
  ctx.lineTo(pTop.x, pTop.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.stroke();

  ctx.restore();
}

export interface Extruded25DTileOptions {
  x: number;
  y: number;
  size: number;
  radius?: number;
  liftRatio: number;
  maxLift?: number;
  topLight: string;
  topBody: string;
  faceBot: string;
  skirtTop: string;
  skirtBot: string;
  glowColor?: string;
}

/**
 * Draws a Hybrid Top-Down 2D -> Selective 2.5D elevated crystal tile.
 */
export function drawExtruded25DTile(
  ctx: CanvasRenderingContext2D,
  opts: Extruded25DTileOptions,
): void {
  const {
    x,
    y,
    size,
    liftRatio,
    maxLift = Math.max(7, size * 0.14),
    topLight,
    topBody,
    faceBot,
    skirtTop,
    skirtBot,
    glowColor = 'rgba(43, 228, 255, 0.35)',
  } = opts;
  const r = Math.min(opts.radius ?? Math.max(8, size * 0.18), size * 0.45);
  const lift = Math.max(0, Math.min(1, liftRatio));
  const liftPx = maxLift * lift;
  const topY = y - liftPx;

  ctx.save();
  if (lift > 0.02) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 3, size - 4, size - 2, r);
    ctx.fillStyle = `rgba(2, 6, 20, ${(0.55 * lift).toFixed(2)})`;
    ctx.fill();

    const skirtGrad = ctx.createLinearGradient(x, topY + size - 4, x, y + size);
    skirtGrad.addColorStop(0, skirtTop);
    skirtGrad.addColorStop(1, skirtBot);
    ctx.beginPath();
    ctx.roundRect(x, topY + liftPx * 0.35, size, size - liftPx * 0.35 + liftPx, r);
    ctx.fillStyle = skirtGrad;
    ctx.fill();
  }

  ctx.shadowColor = glowColor;
  ctx.shadowBlur = Math.min(MAX_SAFE_GLOW_BLUR, 12 * Math.max(0.2, lift));
  const topGrad = ctx.createLinearGradient(x, topY, x, topY + size);
  topGrad.addColorStop(0, topLight);
  topGrad.addColorStop(0.45, topBody);
  topGrad.addColorStop(1, faceBot);
  ctx.beginPath();
  ctx.roundRect(x, topY, size, size, r);
  ctx.fillStyle = topGrad;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the GAMEPAD.win signature white teardrop/faceted pin emblem.
 */
export function drawBrandPinEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color = '#FFFFFF',
): void {
  const r = size * 0.42;
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.65)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.32, r * 0.72, Math.PI, 0, false);
  ctx.quadraticCurveTo(cx + r * 0.74, cy + r * 0.25, cx, cy + r * 1.15);
  ctx.quadraticCurveTo(cx - r * 0.74, cy + r * 0.25, cx - r * 0.72, cy - r * 0.32);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(7, 9, 15, 0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.3, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface AdditiveFlameCometOptions {
  trail: ReadonlyArray<{ x: number; y: number }>;
  headX: number;
  headY: number;
  coreRadius?: number;
  fuelRatio?: number;
}

/**
 * Draws the 4-layer additive golden flame comet (`globalCompositeOperation = 'lighter'`)
 * with natural deep-space burn-out scaling (`fuelRatio: 1 -> 0`).
 */
export function drawAdditiveFlameComet(
  ctx: CanvasRenderingContext2D,
  opts: AdditiveFlameCometOptions,
): void {
  const fuel = Math.max(0.05, Math.min(1, opts.fuelRatio ?? 1));
  const coreR = (opts.coreRadius ?? 5.5) * (0.4 + 0.6 * fuel);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fuel;

  if (opts.trail.length >= 2) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(opts.trail[0]!.x, opts.trail[0]!.y);
    for (let i = 1; i < opts.trail.length; i++) {
      ctx.lineTo(opts.trail[i]!.x, opts.trail[i]!.y);
    }
    ctx.lineTo(opts.headX, opts.headY);

    ctx.strokeStyle = 'rgba(255, 184, 28, 0.32)';
    ctx.lineWidth = coreR * 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 235, 0.75)';
    ctx.lineWidth = coreR * 1.05;
    ctx.stroke();
  }

  const bloomR = coreR * 3.2;
  const bloom = ctx.createRadialGradient(opts.headX, opts.headY, 0, opts.headX, opts.headY, bloomR);
  bloom.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
  bloom.addColorStop(0.5, 'rgba(255, 184, 28, 0.28)');
  bloom.addColorStop(1, 'rgba(255, 184, 28, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(opts.headX, opts.headY, bloomR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(opts.headX, opts.headY, coreR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
