import {
  getWorldDef,
  type TrickshotCastId,
  type TrickshotWorldId,
} from '../trickshot-core/worldCastCatalog';
import type {
  BoomerangFlightState,
  PlatformerEnemyKind,
} from './platformerTypes';

export interface PlatformerWorldPalette {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  farSilhouette: string;
  midSilhouette: string;
  platTop: string;
  platFront: string;
  platBorder: string;
  onewayTop: string;
  onewayFront: string;
  grateBar: string;
  spikeFill: string;
  accent: string;
}

const WORLD_PALETTES: Record<TrickshotWorldId, PlatformerWorldPalette> = {
  kitchen: {
    skyTop: '#2D1D14',
    skyMid: '#3E271A',
    skyBot: '#21150E',
    farSilhouette: 'rgba(251, 191, 36, 0.08)',
    midSilhouette: 'rgba(180, 120, 72, 0.14)',
    platTop: '#D99B58',
    platFront: '#7C4A22',
    platBorder: '#FDE68A',
    onewayTop: '#F59E0B',
    onewayFront: '#92400E',
    grateBar: '#CBD5E1',
    spikeFill: '#FB7185',
    accent: '#F59E0B',
  },
  galaxy: {
    skyTop: '#040714',
    skyMid: '#0F1230',
    skyBot: '#09091E',
    farSilhouette: 'rgba(129, 140, 248, 0.14)',
    midSilhouette: 'rgba(56, 189, 248, 0.12)',
    platTop: '#6366F1',
    platFront: '#1E1B4B',
    platBorder: '#A5B4FC',
    onewayTop: '#38BDF8',
    onewayFront: '#0C4A6E',
    grateBar: '#94A3B8',
    spikeFill: '#F43F5E',
    accent: '#818CF8',
  },
  sky: {
    skyTop: '#0C3566',
    skyMid: '#1C5B9E',
    skyBot: '#3886C4',
    farSilhouette: 'rgba(255, 255, 255, 0.18)',
    midSilhouette: 'rgba(224, 242, 254, 0.22)',
    platTop: '#F8FAFC',
    platFront: '#64748B',
    platBorder: '#FEF08A',
    onewayTop: '#FACC15',
    onewayFront: '#A16207',
    grateBar: '#E2E8F0',
    spikeFill: '#F43F5E',
    accent: '#38BDF8',
  },
  jungle: {
    skyTop: '#072216',
    skyMid: '#0F3824',
    skyBot: '#061A10',
    farSilhouette: 'rgba(52, 211, 153, 0.1)',
    midSilhouette: 'rgba(22, 101, 52, 0.25)',
    platTop: '#4ADE80',
    platFront: '#14532D',
    platBorder: '#BBF7D0',
    onewayTop: '#A16207',
    onewayFront: '#713F12',
    grateBar: '#D6D3D1',
    spikeFill: '#FB7185',
    accent: '#34D399',
  },
  sea: {
    skyTop: '#042238',
    skyMid: '#083D5B',
    skyBot: '#051F30',
    farSilhouette: 'rgba(34, 211, 238, 0.12)',
    midSilhouette: 'rgba(244, 114, 182, 0.14)',
    platTop: '#22D3EE',
    platFront: '#164E63',
    platBorder: '#A5F3FC',
    onewayTop: '#FB7185',
    onewayFront: '#9F1239',
    grateBar: '#BAE6FD',
    spikeFill: '#F97316',
    accent: '#22D3EE',
  },
  vault: {
    skyTop: '#0A0F1D',
    skyMid: '#111827',
    skyBot: '#080C17',
    farSilhouette: 'rgba(148, 163, 184, 0.08)',
    midSilhouette: 'rgba(56, 189, 248, 0.08)',
    platTop: '#64748B',
    platFront: '#1E293B',
    platBorder: '#CBD5E1',
    onewayTop: '#38BDF8',
    onewayFront: '#0E7490',
    grateBar: '#CBD5E1',
    spikeFill: '#FB7185',
    accent: '#F43F5E',
  },
};

export function getPlatformerPalette(worldId: TrickshotWorldId): PlatformerWorldPalette {
  return WORLD_PALETTES[worldId] ?? WORLD_PALETTES.kitchen;
}

/**
 * Rich 2.5D multi-layer parallax backdrop for all 6 configurable worlds.
 */
export function renderPlatformerParallax(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  camX: number,
  worldId: TrickshotWorldId,
  time: number
): void {
  const pal = getPlatformerPalette(worldId);

  // Sky / room gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (worldId === 'kitchen') {
    // Warm tiled backsplash parallax + hanging kitchen pendant lights
    const tile = 54;
    const offX = -((camX * 0.18) % tile);
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.055)';
    ctx.lineWidth = 1;
    for (let x = offX; x < w + tile; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Distant pantry cabinets & hanging copper lamps (parallax 0.28)
    const lampSpan = 340;
    const lampStart = -((camX * 0.28) % lampSpan) - lampSpan;
    for (let lx = lampStart; lx < w + lampSpan; lx += lampSpan) {
      // Warm glowing light cone
      const cone = ctx.createRadialGradient(lx, 120, 10, lx, 220, 210);
      cone.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
      cone.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(lx, 200, 210, 0, Math.PI * 2);
      ctx.fill();

      // Lamp cord & shade
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, 86);
      ctx.stroke();

      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(lx, 102, 24, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(lx, 102, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'galaxy') {
    // Twinkling multi-depth starfield + distant ringed planet
    for (let i = 0; i < 60; i++) {
      const sx = (((i * 193.7) - camX * (0.06 + (i % 3) * 0.05)) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const sy = ((i * 97.3) % (h * 0.85)) + 20;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i));
      ctx.fillStyle = i % 5 === 0 ? `rgba(129, 140, 248, ${tw})` : `rgba(248, 250, 252, ${tw * 0.8})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.1 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = w * 0.72 - (camX * 0.08) % (w * 0.4);
    ctx.fillStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.beginPath();
    ctx.arc(px, h * 0.26, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(px, h * 0.26, 115, 22, -0.22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (worldId === 'sky') {
    // Drifting sunlit cumulus cloud banks
    for (let i = 0; i < 8; i++) {
      const cx =
        (((i * 290 + time * 14 - camX * 0.16) % (w + 320)) + (w + 320)) % (w + 320) - 160;
      const cy = 70 + (i % 3) * 95;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.arc(cx + 36, cy - 12, 34, 0, Math.PI * 2);
      ctx.arc(cx + 66, cy + 2, 28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'jungle') {
    // Layered misty jungle pillars + diagonal canopy shafts
    const span = 260;
    const start = -((camX * 0.22) % span) - span;
    ctx.fillStyle = 'rgba(22, 101, 52, 0.22)';
    for (let x = start; x < w + span; x += span) {
      ctx.fillRect(x, 0, 38, h);
    }
    for (let i = 0; i < 4; i++) {
      const sx = ((i * 360 - camX * 0.14) % (w + 260) + (w + 260)) % (w + 260) - 120;
      ctx.fillStyle = 'rgba(134, 239, 172, 0.06)';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 80, 0);
      ctx.lineTo(sx - 90, h);
      ctx.lineTo(sx - 170, h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (worldId === 'sea') {
    // Underwater caustic light bands + rising parallax bubbles
    for (let i = 0; i < 18; i++) {
      const bx = (((i * 140 - camX * 0.2) % (w + 60)) + (w + 60)) % (w + 60) - 30;
      const by = h - (((time * 28 + i * 71) % (h + 40)));
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx + Math.sin(time * 2 + i) * 6, by, 3 + (i % 4), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Tactical architectural grid
    const step = 48;
    const offX = -((camX * 0.22) % step);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    for (let x = offX; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 2.5D Extruded Platform / One-Way Shelf / Boomerang-Permeable Steel Grate
 */
export function renderPlatform25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: 'solid' | 'oneway' | 'grate',
  worldId: TrickshotWorldId
): void {
  const pal = getPlatformerPalette(worldId);

  ctx.save();
  if (kind === 'grate') {
    // Boomerang-permeable vertical bars! Solid to Milo, boomerang flies straight through!
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(x, y, w, h);

    // Horizontal cross-ties
    ctx.fillStyle = '#475569';
    ctx.fillRect(x, y, w, 6);
    ctx.fillRect(x, y + h - 6, w, 6);
    ctx.fillRect(x, y + h * 0.5 - 3, w, 6);

    // Metallic vertical bars
    ctx.strokeStyle = pal.grateBar;
    ctx.lineWidth = 3;
    const barCount = Math.max(2, Math.round(w / 8));
    for (let i = 0; i < barCount; i++) {
      const bx = x + 4 + ((w - 8) * i) / Math.max(1, barCount - 1);
      ctx.beginPath();
      ctx.moveTo(bx, y + 3);
      ctx.lineTo(bx, y + h - 3);
      ctx.stroke();
    }

    // Subtle non-hue-only icon glint indicating boomerang passes through
    ctx.fillStyle = '#FACC15';
    ctx.font = '800 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RANG', x + w * 0.5, y + h * 0.5);
    ctx.restore();
    return;
  }

  // 2.5D depth extrusion bevel (subtle top perspective lip + front slab)
  const bevel = kind === 'oneway' ? 7 : 10;

  // Drop shadow underneath
  ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
  ctx.fillRect(x + 5, y + 6, w, Math.min(h, 28));

  // Front extruded vertical face
  ctx.fillStyle = kind === 'oneway' ? pal.onewayFront : pal.platFront;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, kind === 'oneway' ? 5 : 4);
  ctx.fill();

  // Top 2.5D sunlit surface slab
  ctx.fillStyle = kind === 'oneway' ? pal.onewayTop : pal.platTop;
  ctx.beginPath();
  ctx.roundRect(x, y, w, Math.min(bevel, h), [5, 5, 2, 2]);
  ctx.fill();

  // Crisp top highlight rim
  ctx.strokeStyle = pal.platBorder;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + 1);
  ctx.lineTo(x + w - 3, y + 1);
  ctx.stroke();

  // Subtle vertical wood/panel plank joints on solid counters
  if (kind === 'solid' && w >= 120) {
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.5;
    for (let px = x + 64; px < x + w - 20; px += 64) {
      ctx.beginPath();
      ctx.moveTo(px, y + bevel);
      ctx.lineTo(px, y + Math.min(h, 64));
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderHazardSpikes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  worldId: TrickshotWorldId
): void {
  const pal = getPlatformerPalette(worldId);
  const toothW = 16;
  const count = Math.max(2, Math.floor(w / toothW));
  const actualW = w / count;

  ctx.save();
  ctx.fillStyle = pal.spikeFill;
  ctx.strokeStyle = '#FFF1F2';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < count; i++) {
    const sx = x + i * actualW;
    ctx.beginPath();
    ctx.moveTo(sx + 1, y + h);
    ctx.lineTo(sx + actualW * 0.5, y + 2);
    ctx.lineTo(sx + actualW - 1, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderExitVault(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  unlocked: boolean,
  keysLeft: number,
  time: number
): void {
  const doorW = 58;
  const doorH = 78;
  const dx = x - doorW * 0.5;
  const dy = floorY - doorH;

  ctx.save();
  // 2.5D Arch frame
  ctx.fillStyle = unlocked ? '#064E3B' : '#1E293B';
  ctx.strokeStyle = unlocked ? '#34D399' : '#94A3B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(dx, dy, doorW, doorH, [24, 24, 2, 2]);
  ctx.fill();
  ctx.stroke();

  if (unlocked) {
    // Glowing golden-emerald open portal swirl
    const pulse = 0.65 + 0.35 * Math.sin(time * 5);
    const g = ctx.createRadialGradient(x, dy + doorH * 0.52, 4, x, dy + doorH * 0.52, 34);
    g.addColorStop(0, `rgba(250, 204, 21, ${0.85 * pulse})`);
    g.addColorStop(0.55, `rgba(52, 211, 153, ${0.55 * pulse})`);
    g.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(dx + 5, dy + 6, doorW - 10, doorH - 8, [18, 18, 2, 2]);
    ctx.fill();
  } else {
    // Padlock icon
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(x - 10, dy + 36, 20, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, dy + 36, 7, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp text plate overhead (non-hue-only affordance)
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(x - 32, dy - 22, 64, 17, 5);
  ctx.fill();
  ctx.strokeStyle = unlocked ? '#34D399' : '#FACC15';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = unlocked ? '#6EE7B7' : '#FDE047';
  ctx.font = '800 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unlocked ? 'EXIT OPEN' : `NEED ${keysLeft} KEY`, x, dy - 13.5);
  ctx.restore();
}

export function renderCollectibleItem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'coin' | 'key',
  castId: TrickshotCastId,
  magnetized: boolean,
  time: number
): void {
  const bob = Math.sin(time * 4.5 + x * 0.03) * 4;
  ctx.save();
  ctx.translate(x, y + bob);

  if (magnetized) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + Math.sin(time * 16) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (kind === 'key') {
    // Gleaming Golden Skeleton Key
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 14;
    ctx.rotate(Math.sin(time * 3) * 0.14);
    ctx.strokeStyle = '#FEF08A';
    ctx.fillStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    // Key bow (ring)
    ctx.beginPath();
    ctx.arc(-7, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-7, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    // Key shaft & teeth
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(9, 0);
    ctx.lineTo(9, 6);
    ctx.moveTo(14, 0);
    ctx.lineTo(14, 5);
    ctx.stroke();

    // Non-hue-only KEY tag
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-14, 12, 28, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.font = '800 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KEY', 0, 18.5);
  } else if (castId === 'cat_mice') {
    // Tasty Golden Cheese Wedge!
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(10, 6);
    ctx.lineTo(6, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(-1, 2, 2.2, 0, Math.PI * 2);
    ctx.arc(4, 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Glowing Star Coin
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B45309';
    ctx.fillRect(-2, -4, 4, 8);
  }

  ctx.restore();
}

/**
 * Milo the Alley Cat & all 6 Selectable Platformer Hero Casts with squash/stretch & facing!
 */
export function renderPlatformerHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  vx: number,
  vy: number,
  grounded: boolean,
  hasBoomerang: boolean,
  invulnTimer: number,
  castId: TrickshotCastId,
  worldId: TrickshotWorldId,
  time: number
): void {
  if (invulnTimer > 0 && Math.floor(invulnTimer * 16) % 2 === 0) return;

  const accent = getWorldDef(worldId).accent;
  const runCycle = grounded && Math.abs(vx) > 20 ? Math.sin(time * 16) : 0;
  const squashX = !grounded ? (vy < 0 ? 0.88 : 1.08) : 1 + Math.abs(runCycle) * 0.05;
  const squashY = !grounded ? (vy < 0 ? 1.14 : 0.92) : 1 - Math.abs(runCycle) * 0.05;

  ctx.save();
  ctx.translate(x, y);

  // Subtle ground shadow
  if (grounded) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 21, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(facing * squashX, squashY);

  if (castId === 'cat_mice') {
    // Milo the Rooftop Alley Cat!
    // Expressive swishing ginger tail
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.quadraticCurveTo(-22, 4 + Math.sin(time * 8) * 5, -18, -10);
    ctx.stroke();

    // Little boots / paws
    ctx.fillStyle = '#FFF7ED';
    ctx.beginPath();
    ctx.ellipse(-6 + runCycle * 5, 17, 5.5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(6 - runCycle * 5, 17, 5.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso & red bandana scarf!
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -2, 24, 18, 9);
    ctx.fill();
    ctx.stroke();

    // Flowing red adventurer scarf
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(-12, -3, 24, 6, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-22, 4 + Math.sin(time * 12) * 3);
    ctx.lineTo(-19, 9 + Math.sin(time * 12) * 3);
    ctx.closePath();
    ctx.fill();

    // Cat head & pointy ears
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#7C2D12';
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-12, -27);
    ctx.lineTo(-2, -18);
    ctx.closePath();
    ctx.moveTo(10, -14);
    ctx.lineTo(12, -27);
    ctx.lineTo(2, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cheek stripes & keen eyes
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(4.5, -13, 2.3, 0, Math.PI * 2);
    ctx.arc(-2.5, -13, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(5.3, -13.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
    // Cute nose
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(2.5, -9.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (castId === 'astro_ufo') {
    // Star Pilot with glowing visor & jetpack
    ctx.fillStyle = '#475569';
    ctx.fillRect(-15, -6, 7, 18);
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -12, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.roundRect(-2, -17, 12, 9, 4);
    ctx.fill();
  } else if (castId === 'falcon_blimp') {
    // Winged Sky Falcon Acrobat
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(1, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.lineTo(19, -10);
    ctx.lineTo(10, -7);
    ctx.closePath();
    ctx.fill();
  } else if (castId === 'frog_bugs') {
    // Springy Emerald Tree Frog
    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#BBF7D0';
    ctx.beginPath();
    ctx.ellipse(2, 5, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-4, -12, 5, 0, Math.PI * 2);
    ctx.arc(6, -12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-3, -12, 2.2, 0, Math.PI * 2);
    ctx.arc(7, -12, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (castId === 'octo_crabs') {
    // Agile Reef Octopus
    ctx.fillStyle = '#C084FC';
    ctx.strokeStyle = '#581C87';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -6, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * 7, 11 + Math.sin(time * 10 + i) * 2.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(5, -7, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Tactical Parkour Agent
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -13, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(0, -16, 10, 4);
  }

  // Boomerang tucked ready in hand!
  if (hasBoomerang) {
    ctx.save();
    ctx.translate(12, 2);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.quadraticCurveTo(2, -7, 5, 0);
    ctx.quadraticCurveTo(2, 7, -7, 5);
    ctx.quadraticCurveTo(-1, 2, 0, 0);
    ctx.quadraticCurveTo(-1, -2, -7, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Cheese Syndicate Mice (Scout, Tin-Can Helmet Shield ARM, Jumper) + all 6 Target Casts
 */
export function renderPlatformerEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  kind: PlatformerEnemyKind,
  hitFlash: number,
  castId: TrickshotCastId,
  time: number
): void {
  const wobble = Math.sin(time * 10 + x * 0.05) * 2;
  ctx.save();
  ctx.translate(x, y);

  // Subtle shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(facing, 1);

  const flash = hitFlash > 0;
  const isShield = kind === 'shield';
  const isJumper = kind === 'jumper';

  if (castId === 'cat_mice') {
    // Pink scurrying tail
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.quadraticCurveTo(-22, 4 + wobble, -20, -4 + wobble);
    ctx.stroke();

    // Big round ears
    ctx.fillStyle = flash ? '#FFFFFF' : isJumper ? '#A78BFA' : '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-5, -13, 7, 0, Math.PI * 2);
    ctx.arc(5, -13, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.arc(-5, -13, 3.8, 0, Math.PI * 2);
    ctx.arc(5, -13, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = flash ? '#FFFFFF' : isJumper ? '#C4B5FD' : '#CBD5E1';
    ctx.beginPath();
    ctx.ellipse(0, 2, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tin-Can Helmet & Front Metal Shield for Shield Mice!
    if (isShield) {
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -3, 14, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front riot tin-can lid shield!
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(12, -13, 7, 26, 3);
      ctx.fill();
      ctx.stroke();
    }

    // Angry mouse eye & pink nose
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(6, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(14, 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Stylized enemy silhouette for the other 5 switchable casts
    const col =
      castId === 'astro_ufo'
        ? '#38BDF8'
        : castId === 'falcon_blimp'
          ? '#F43F5E'
          : castId === 'frog_bugs'
            ? '#FACC15'
            : castId === 'octo_crabs'
              ? '#FB7185'
              : '#94A3B8';
    ctx.fillStyle = flash ? '#FFFFFF' : col;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(6, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (isShield) {
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(12, -14, 7, 28, 3);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Explicit crisp badge above Shielded enemies (non-hue-only affordance)
  if (isShield) {
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-16, -32, 32, 13, 4);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.font = '800 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARM', 0, -25.5);
  }

  ctx.restore();
}

/**
 * Spinning 2.5D Platformer Boomerang with Hover-Pogo Spring Ring & Golden Return Magnet Aura!
 */
export function renderPlatformerBoomerang(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: BoomerangFlightState,
  hoverRatio: number,
  trail: Array<{ x: number; y: number }>,
  castId: TrickshotCastId,
  time: number,
  isOrbiting = false
): void {
  const isReturning = state === 'RETURNING';
  const isHovering = state === 'HOVERING';
  const trailColor = isReturning
    ? '#FACC15'
    : isHovering
      ? '#38BDF8'
      : isOrbiting
        ? '#C084FC'
        : castId === 'cat_mice'
          ? '#FB923C'
          : '#38BDF8';

  // Wide sweeping motion ribbon
  if (trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1];
      const p1 = trail[i];
      const frac = i / trail.length;
      ctx.strokeStyle = trailColor;
      ctx.globalAlpha = frac * 0.78;
      ctx.lineWidth = frac * (isReturning ? 12 : isOrbiting ? 10.5 : 8.5);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);

  // Hover-Pogo Bounce Ring & Countdown Arc!
  if (isHovering) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      32,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + Math.PI * 2 * Math.max(0, hoverRatio)
    );
    ctx.stroke();

    // Pogo jump label
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-22, -46, 44, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POGO!', 0, -38.5);
  }

  // Golden Return Magnet / Orbital Sweep Aura!
  if (isReturning || isOrbiting) {
    ctx.strokeStyle = isReturning
      ? 'rgba(250, 204, 21, 0.5)'
      : 'rgba(192, 132, 252, 0.48)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 36 + Math.sin(time * 18) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Spinning aerodynamic wind-slash crescent ring (gives wider visual span!)
  const spin = time * (isReturning ? 28 : isHovering ? 24 : 21);
  ctx.rotate(spin);

  ctx.strokeStyle = isReturning
    ? 'rgba(254, 240, 138, 0.65)'
    : isOrbiting
      ? 'rgba(216, 180, 254, 0.62)'
      : 'rgba(253, 186, 116, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 23, -0.7, 1.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 23, Math.PI - 0.7, Math.PI + 1.35);
  ctx.stroke();

  // Wider Spinning Crescent Boomerang Blade (~1.38x span)
  ctx.shadowColor = trailColor;
  ctx.shadowBlur = isReturning ? 20 : 14;

  ctx.fillStyle = isReturning
    ? '#FACC15'
    : isHovering
      ? '#38BDF8'
      : isOrbiting
        ? '#C084FC'
        : '#FB923C';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-21, -11);
  ctx.quadraticCurveTo(-2, -18, 12, 0);
  ctx.quadraticCurveTo(-2, 18, -21, 11);
  ctx.quadraticCurveTo(-6, 7, -3, 0);
  ctx.quadraticCurveTo(-6, -7, -21, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
