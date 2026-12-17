import type {
  StudioBackdropParticleLayer,
  StudioBackdropWashLayer,
  StudioWorldLandmark,
  StudioWorldSpec,
} from '@crickiq/game-engine';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawWashLayer(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  wash: StudioBackdropWashLayer,
  idx: number,
  elapsedSec: number,
  glowMultiplier: number
): void {
  if (wash.visible === false) return;
  const drift = elapsedSec * wash.driftSpeed;
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, wash.intensity * (0.68 + glowMultiplier * 0.25));
  if (wash.kind === 'nebula' || wash.kind === 'clouds') {
    for (let blob = 0; blob < 3; blob++) {
      const cx = vw * (0.22 + blob * 0.28) + Math.sin(drift + blob * 2.1 + idx) * vw * 0.08;
      const cy = vh * (0.24 + (blob % 2) * 0.32) + Math.cos(drift * 0.8 + blob * 1.7) * vh * 0.06;
      const r = Math.max(vw, vh) * 0.34 * wash.scale;
      const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      g.addColorStop(0, blob % 2 === 0 ? wash.color : wash.secondaryColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (wash.kind === 'galaxy_swirl') {
    const gx = vw * 0.52 + Math.sin(drift * 0.7) * vw * 0.06;
    const gy = vh * 0.36 + Math.cos(drift * 0.6) * vh * 0.04;
    ctx.translate(gx, gy);
    ctx.rotate(-0.42 + drift * 0.08);
    ctx.scale(1.65 * wash.scale, 0.55 * wash.scale);
    const r = Math.max(vw, vh) * 0.38;
    const g = ctx.createRadialGradient(0, 0, r * 0.04, 0, 0, r);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.28, wash.color);
    g.addColorStop(0.65, wash.secondaryColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (wash.kind === 'aurora') {
    for (let band = 0; band < 2; band++) {
      const baseY = vh * (0.18 + band * 0.14);
      const g = ctx.createLinearGradient(0, baseY - 50, 0, baseY + 75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.45, band === 0 ? wash.color : wash.secondaryColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, baseY - 30);
      for (let x = 0; x <= vw; x += 24) {
        const wave = Math.sin(x * 0.015 + drift * 2 + band * 1.4) * 26 * wash.scale;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(vw, baseY + 85);
      ctx.lineTo(0, baseY + 85);
      ctx.closePath();
      ctx.fill();
    }
  } else if (wash.kind === 'light_rays') {
    for (let ray = 0; ray < 3; ray++) {
      const topX = vw * (0.18 + ray * 0.32) + Math.sin(drift + ray) * 18;
      const beamW = 34 * wash.scale;
      const g = ctx.createLinearGradient(topX, 0, topX + 90, vh * 0.88);
      g.addColorStop(0, ray % 2 === 0 ? wash.color : wash.secondaryColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(topX - beamW * 0.4, 0);
      ctx.lineTo(topX + beamW * 0.6, 0);
      ctx.lineTo(topX + beamW * 2.3, vh * 0.9);
      ctx.lineTo(topX - beamW * 0.2, vh * 0.9);
      ctx.closePath();
      ctx.fill();
    }
  } else if (wash.kind === 'fog_band') {
    const g = ctx.createLinearGradient(0, vh * 0.45, 0, vh);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.65, wash.color);
    g.addColorStop(1, wash.secondaryColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, vh * 0.45, vw, vh * 0.55);
  }
  ctx.restore();
}

function drawLandmarkLayer(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  lm: StudioWorldLandmark,
  elapsedSec: number,
  camX: number
): void {
  if (lm.visible === false) return;
  const hxOff = ((-camX * lm.parallax) % Math.max(1, vw) + vw) % vw;
  ctx.save();
  ctx.globalAlpha = lm.opacity;

  if (lm.kind === 'planet_rings') {
    const px = vw * 0.78;
    const py = vh * 0.22;
    const pr = Math.min(vw, vh) * 0.14 * lm.scale;
    const g = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.35, lm.color);
    g.addColorStop(1, lm.accentColor ?? 'rgba(15, 23, 42, 0.25)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = lm.accentColor ?? lm.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.85, pr * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  } else if (lm.kind === 'floating_islands') {
    const anchors = [
      { rx: 0.2, ry: 0.36, w: 86 * lm.scale },
      { rx: 0.74, ry: 0.28, w: 108 * lm.scale },
      { rx: 0.48, ry: 0.5, w: 72 * lm.scale },
    ];
    anchors.forEach((a, idx) => {
      const ix = ((vw * a.rx - hxOff * 0.4 + vw) % (vw + 80)) - 40;
      const iy = vh * a.ry + Math.sin(elapsedSec * 1.1 + idx * 2) * 5;
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.moveTo(ix - a.w * 0.48, iy);
      ctx.lineTo(ix + a.w * 0.48, iy);
      ctx.lineTo(ix + a.w * 0.12, iy + a.w * 0.52);
      ctx.lineTo(ix - a.w * 0.18, iy + a.w * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lm.accentColor ?? '#34D399';
      roundRectPath(ctx, ix - a.w * 0.52, iy - 10, a.w * 1.04, 14, 7);
      ctx.fill();
    });
  } else if (lm.kind === 'waterfalls') {
    [0.24, 0.74].forEach((rx, idx) => {
      const fx = vw * rx - ((hxOff * 0.4) % 40);
      const topY = vh * (0.36 - idx * 0.06);
      const g = ctx.createLinearGradient(fx, topY, fx, vh);
      g.addColorStop(0, lm.accentColor ?? '#FFFFFF');
      g.addColorStop(0.5, lm.color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      const bw = 18 * lm.scale;
      ctx.fillRect(fx - bw / 2, topY, bw, vh - topY);
      ctx.fillStyle = '#FFFFFF';
      for (let s = 0; s < 4; s++) {
        const sy = topY + ((elapsedSec * 90 + s * 42) % Math.max(40, vh - topY));
        ctx.fillRect(fx - bw * 0.28 + s * 3, sy, 2, 14);
      }
    });
  } else if (lm.kind === 'clouds_bank') {
    ctx.fillStyle = lm.color;
    for (let i = 0; i < 6; i++) {
      const cx = ((vw * (0.1 + i * 0.19) + elapsedSec * 10 - hxOff * 0.25) % (vw + 90)) - 45;
      const cy = vh * (0.24 + (i % 2) * 0.12);
      const r = (24 + (i % 3) * 10) * lm.scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.85, cy + 4, r * 0.75, 0, Math.PI * 2);
      ctx.arc(cx - r * 0.8, cy + 6, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (lm.kind === 'coral_reef') {
    ctx.fillStyle = lm.color;
    ctx.beginPath();
    ctx.moveTo(0, vh);
    for (let i = 0; i <= 10; i++) {
      const x = (vw / 10) * i;
      const y = vh - (34 + ((i * 37) % 52) * lm.scale);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lm.accentColor ?? '#F472B6';
    for (let i = 0; i < 6; i++) {
      const bx = (vw * (0.12 + i * 0.17) - hxOff * 0.5 + vw) % vw;
      const by = vh - 26;
      ctx.beginPath();
      ctx.ellipse(
        bx,
        by - 16 * lm.scale,
        7 * lm.scale,
        24 * lm.scale,
        Math.sin(elapsedSec * 1.4 + i) * 0.14,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else if (lm.kind === 'volcano_peaks') {
    ctx.fillStyle = lm.color;
    for (let p = 0; p < 3; p++) {
      const px = vw * (0.18 + p * 0.34);
      const baseW = 140 * lm.scale;
      const peakH = (90 + (p % 2) * 35) * lm.scale;
      ctx.beginPath();
      ctx.moveTo(px - baseW / 2, vh);
      ctx.lineTo(px - 18, vh - peakH);
      ctx.lineTo(px + 18, vh - peakH);
      ctx.lineTo(px + baseW / 2, vh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lm.accentColor ?? '#F97316';
      ctx.fillRect(px - 14, vh - peakH - 2, 28, 6);
      ctx.fillStyle = lm.color;
    }
  } else if (lm.kind === 'pyramids') {
    for (let i = 0; i < 3; i++) {
      const px = vw * (0.2 + i * 0.31) - hxOff * 0.15;
      const halfW = (62 + (i % 2) * 24) * lm.scale;
      const peakH = (86 + (i % 2) * 34) * lm.scale;
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.moveTo(px - halfW, vh);
      ctx.lineTo(px, vh - peakH);
      ctx.lineTo(px + halfW, vh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lm.accentColor ?? '#FBBF24';
      ctx.beginPath();
      ctx.moveTo(px, vh - peakH);
      ctx.lineTo(px + halfW, vh);
      ctx.lineTo(px + halfW * 0.1, vh);
      ctx.closePath();
      ctx.fill();
    }
  } else if (lm.kind === 'city_skyline') {
    ctx.fillStyle = lm.color;
    const count = 14;
    const bw = vw / count;
    for (let i = 0; i < count + 2; i++) {
      const x = ((i * bw - hxOff + vw * 2) % (vw + bw)) - bw;
      const bh = (38 + ((i * 53) % 72)) * lm.scale;
      ctx.fillRect(x, vh - bh, bw - 2, bh);
      if (lm.accentColor && i % 2 === 0) {
        ctx.fillStyle = lm.accentColor;
        ctx.fillRect(x + 4, vh - bh + 6, Math.max(3, bw - 10), 2);
        ctx.fillStyle = lm.color;
      }
    }
  } else if (lm.kind === 'mountains') {
    ctx.fillStyle = lm.color;
    ctx.beginPath();
    ctx.moveTo(0, vh);
    for (let i = 0; i <= 8; i++) {
      const mx = (vw / 8) * i;
      const my = vh - (i % 2 === 0 ? 44 : 88 + ((i * 19) % 36)) * lm.scale;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(vw, vh);
    ctx.closePath();
    ctx.fill();
  } else if (lm.kind === 'forest') {
    ctx.fillStyle = lm.color;
    const count = 16;
    const step = vw / count;
    for (let i = 0; i <= count; i++) {
      const cx = i * step;
      const peak = vh - (52 + ((i * 29) % 38)) * lm.scale;
      ctx.beginPath();
      ctx.moveTo(cx - step * 0.75, vh);
      ctx.lineTo(cx, peak);
      ctx.lineTo(cx + step * 0.75, vh);
      ctx.closePath();
      ctx.fill();
    }
  } else if (lm.kind === 'grid_floor') {
    ctx.strokeStyle = lm.color;
    ctx.lineWidth = 1.2;
    const hy = vh * 0.72;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(vw * 0.5 + i * 24, hy);
      ctx.lineTo(vw * 0.5 + i * 90, vh);
      ctx.stroke();
    }
    for (let r = 0; r < 5; r++) {
      const ry = hy + (r / 4) * (vh - hy);
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(vw, ry);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawParticleLayer(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  layer: StudioBackdropParticleLayer,
  li: number,
  elapsedSec: number,
  camX: number,
  camY: number
): void {
  if (layer.visible === false) return;
  const count = Math.max(1, Math.min(140, layer.density));
  const pxShift = -camX * layer.parallax;
  const pyShift = -camY * layer.parallax;

  ctx.save();
  ctx.fillStyle = layer.color;
  ctx.strokeStyle = layer.color;

  for (let i = 0; i < count; i++) {
    const seedX = (i * 73 + li * 131 + 29) % Math.max(1, vw);
    const seedY = (i * 97 + li * 193 + 17) % Math.max(1, vh);
    let x = seedX + pxShift;
    let y = seedY + pyShift;
    const t = elapsedSec * layer.speed;

    if (layer.motion === 'fall') {
      y += t * 54;
      x += Math.sin(t * 1.4 + i) * (layer.shape === 'rain' ? 4 : 12);
    } else if (layer.motion === 'rise') {
      y -= t * 44;
      x += Math.sin(t * 1.6 + i) * 10;
    } else if (layer.motion === 'drift') {
      x += t * 38;
      y += Math.sin(t * 1.3 + i) * 8;
    } else if (layer.motion === 'orbit') {
      x += Math.cos(t * 0.9 + i) * 14;
      y += Math.sin(t * 0.9 + i) * 14;
    }

    x = ((x % vw) + vw) % vw;
    y = ((y % vh) + vh) % vh;

    const twinkle =
      layer.motion === 'twinkle'
        ? 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 1.37))
        : 0.55 + 0.35 * ((i % 3) / 2);
    ctx.globalAlpha = Math.min(0.95, twinkle);

    const r = layer.size * (0.65 + (i % 3) * 0.25);
    if (layer.shape === 'rain') {
      ctx.lineWidth = Math.max(1, r * 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + r * 5.2);
      ctx.stroke();
    } else if (layer.shape === 'spark') {
      ctx.lineWidth = Math.max(1.2, r * 0.55);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - r * 4.5, y - r * 2.2);
      ctx.stroke();
    } else if (layer.shape === 'bubble') {
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
    } else if (layer.shape === 'leaf') {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.65, t * 0.8 + i, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      if (layer.shape === 'star' && i % 5 === 0) {
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - r * 1.9, y);
        ctx.lineTo(x + r * 1.9, y);
        ctx.moveTo(x, y - r * 1.9);
        ctx.lineTo(x, y + r * 1.9);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function renderStudioWorldSpec2D(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  world: StudioWorldSpec,
  elapsedSec: number,
  camX = 0,
  camY = 0
): void {
  const safeW = Math.max(1, vw);
  const safeH = Math.max(1, vh);

  // 1. Multi-stop Sky Gradient
  const bg = ctx.createLinearGradient(0, 0, 0, safeH);
  bg.addColorStop(0, world.environment.skyTop);
  if (world.environment.skyMid) {
    bg.addColorStop(0.52, world.environment.skyMid);
  }
  bg.addColorStop(1, world.environment.skyBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, safeW, safeH);

  // 2. Ordered Washes, Landmarks & Parallax Particles
  const washById = new Map(world.atmosphere.washes.map((w, i) => [w.id, { w, i }]));
  const landmarkById = new Map(world.landmarks.map((l) => [l.id, l]));
  const particleById = new Map(world.particles.map((p, i) => [p.id, { p, i }]));

  const order =
    world.layerOrder.length > 0
      ? world.layerOrder
      : [
          ...world.atmosphere.washes.map((w) => w.id),
          ...world.landmarks.map((l) => l.id),
          ...world.particles.map((p) => p.id),
        ];

  for (const id of order) {
    const wash = washById.get(id);
    if (wash) {
      drawWashLayer(ctx, safeW, safeH, wash.w, wash.i, elapsedSec, world.lighting.glowMultiplier);
      continue;
    }
    const lm = landmarkById.get(id);
    if (lm) {
      drawLandmarkLayer(ctx, safeW, safeH, lm, elapsedSec, camX);
      continue;
    }
    const part = particleById.get(id);
    if (part) {
      drawParticleLayer(ctx, safeW, safeH, part.p, part.i, elapsedSec, camX, camY);
    }
  }

  // 3. Atmospheric Fog Horizon
  if (world.atmosphere.fogDensity > 0.05) {
    const hy = safeH * Math.max(0.42, world.environment.horizonRatio - 0.14);
    const fg = ctx.createLinearGradient(0, hy, 0, safeH);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, world.atmosphere.fogColor);
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, world.atmosphere.fogDensity * 0.72);
    ctx.fillStyle = fg;
    ctx.fillRect(0, hy, safeW, safeH - hy);
    ctx.restore();
  }

  // 4. Optional Ground Surface & Shimmering Water
  if (world.environment.groundSurface !== 'none') {
    const gy = safeH * Math.min(0.95, Math.max(0.68, world.environment.horizonRatio + 0.08));
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = world.environment.groundColor ?? world.palette.surface;
    ctx.fillRect(0, gy, safeW, safeH - gy);
    ctx.restore();
  }
}
