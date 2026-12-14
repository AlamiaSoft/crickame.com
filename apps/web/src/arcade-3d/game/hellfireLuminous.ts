/**
 * Luminous 2D Canvas Helpers for Hellfire Rider
 * (3-pass energy conduit & 4-point star flare used by the 2D renderer)
 */

const MAX_SAFE_GLOW_BLUR = 18;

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

export function drawLuminousEnergyPath(
  ctx: CanvasRenderingContext2D,
  opts: LuminousEnergyPathOptions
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
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  trace();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = width * 2.4;
  ctx.stroke();

  trace();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = width;
  ctx.stroke();

  trace();
  ctx.strokeStyle = filamentColor;
  ctx.lineWidth = Math.max(1.5, width * 0.34);
  ctx.stroke();

  ctx.restore();
}

export function drawLuminousStarFlare(
  ctx: CanvasRenderingContext2D,
  opts: LuminousStarFlareOptions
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
