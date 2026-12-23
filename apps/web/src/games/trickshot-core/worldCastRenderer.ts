import { BEAM_BADGE, BEAM_HEX, type LiveWallSegment } from './trickshotGeometry';
import type { ArenaRect, BeamColor, TrickshotGameId } from './trickshotTypes';
import {
  getWorldDef,
  type TrickshotCastId,
  type TrickshotWorldId,
} from './worldCastCatalog';

export interface RenderableTarget {
  x: number;
  y: number;
  radius: number;
  colorLock: BeamColor;
  armored: boolean;
  requiredPower?: number;
  hitFlash: number;
}

export interface RenderableProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BeamColor;
  overcharged: boolean;
  trail: Array<{ x: number; y: number }>;
}

/**
 * Screen-space outer sky/atmosphere layer — ALWAYS drawn before camera pan/zoom/shake
 * so viewport edges are cleanly cleared and never leave ghosted/duplicated frame strips.
 */
export function renderWorldOuterBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  worldId: TrickshotWorldId,
  time: number
): void {
  const world = getWorldDef(worldId);

  ctx.clearRect(0, 0, w, h);

  // Outer sky/room gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, world.bgTop);
  bg.addColorStop(1, world.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer ambient atmosphere behind arena
  if (worldId === 'galaxy') {
    // Twinkling cosmos stars & nebula washes
    const neb1 = ctx.createRadialGradient(
      w * 0.22,
      h * 0.25,
      10,
      w * 0.22,
      h * 0.25,
      w * 0.38
    );
    neb1.addColorStop(0, 'rgba(168, 85, 247, 0.22)');
    neb1.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, w, h);

    const neb2 = ctx.createRadialGradient(
      w * 0.8,
      h * 0.72,
      10,
      w * 0.8,
      h * 0.72,
      w * 0.35
    );
    neb2.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
    neb2.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 65; i++) {
      const sx = ((i * 197.3 + time * (4 + (i % 5))) % w + w) % w;
      const sy = ((i * 113.7) % h + h) % h;
      const alpha = 0.35 + 0.5 * Math.sin(time * 2.2 + i * 1.7);
      ctx.fillStyle =
        i % 4 === 0
          ? `rgba(192, 132, 252, ${alpha})`
          : `rgba(248, 250, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 7 === 0 ? 2.1 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'sky') {
    // Drifting soft clouds
    ctx.fillStyle = 'rgba(240, 249, 255, 0.14)';
    for (let i = 0; i < 7; i++) {
      const cx =
        (((i * 230 + time * (12 + (i % 3) * 5)) % (w + 220)) + (w + 220)) %
          (w + 220) -
        110;
      const cy = 50 + ((i * 97) % Math.max(120, h - 100));
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 8, 26, 0, Math.PI * 2);
      ctx.arc(cx - 26, cy - 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'sea') {
    // Underwater caustic light shafts
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const bx = w * (0.14 + i * 0.2) + Math.sin(time * 0.6 + i) * 28;
      const grad = ctx.createLinearGradient(bx, 0, bx + 70, h);
      grad.addColorStop(0, 'rgba(103, 232, 249, 0.13)');
      grad.addColorStop(1, 'rgba(103, 232, 249, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - 24, 0);
      ctx.lineTo(bx + 24, 0);
      ctx.lineTo(bx + 110, h);
      ctx.lineTo(bx + 20, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (worldId === 'jungle') {
    // Canopy sun shafts
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.18 + i * 0.22);
      const grad = ctx.createLinearGradient(bx, 0, bx + 90, h);
      grad.addColorStop(0, 'rgba(163, 230, 53, 0.11)');
      grad.addColorStop(1, 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - 18, 0);
      ctx.lineTo(bx + 26, 0);
      ctx.lineTo(bx + 120, h);
      ctx.lineTo(bx + 36, h);
      ctx.closePath();
      ctx.fill();
    }
  }

}

/**
 * Camera-space arena floor & interior world texture (drawn inside camera transform).
 */
export function renderWorldArenaSurface(
  ctx: CanvasRenderingContext2D,
  arena: ArenaRect,
  worldId: TrickshotWorldId,
  time: number
): void {
  const world = getWorldDef(worldId);

  // Arena surface fill
  ctx.save();
  ctx.fillStyle = world.arenaFill;
  ctx.fillRect(arena.x, arena.y, arena.w, arena.h);

  // Clip interior patterns cleanly inside arena
  ctx.beginPath();
  ctx.rect(arena.x, arena.y, arena.w, arena.h);
  ctx.clip();

  if (worldId === 'kitchen') {
    // Warm cozy kitchen floor checkerboard tiles
    const tile = 44;
    for (let gx = arena.x, ci = 0; gx < arena.x + arena.w; gx += tile, ci++) {
      for (let gy = arena.y, ri = 0; gy < arena.y + arena.h; gy += tile, ri++) {
        if ((ci + ri) % 2 === 0) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.055)';
          ctx.fillRect(gx, gy, tile, tile);
        }
      }
    }
    // Warm window light diagonal strip
    const sun = ctx.createLinearGradient(
      arena.x,
      arena.y,
      arena.x + arena.w * 0.55,
      arena.y + arena.h
    );
    sun.addColorStop(0, 'rgba(253, 224, 71, 0.08)');
    sun.addColorStop(0.5, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
  } else if (worldId === 'galaxy') {
    // Faint orbital rings + inner dust stars
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.1)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(
      arena.x + arena.w * 0.5,
      arena.y + arena.h * 0.5,
      arena.h * 0.38,
      0,
      Math.PI * 2
    );
    ctx.arc(
      arena.x + arena.w * 0.5,
      arena.y + arena.h * 0.5,
      arena.h * 0.68,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  } else if (worldId === 'sky') {
    // Subtle wind current ribbons
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const wy = arena.y + arena.h * (0.15 + i * 0.18);
      const shift = (time * (32 + i * 7)) % arena.w;
      ctx.beginPath();
      ctx.moveTo(arena.x + shift - 80, wy);
      ctx.quadraticCurveTo(
        arena.x + shift - 20,
        wy - 10,
        arena.x + shift + 40,
        wy
      );
      ctx.stroke();
    }
  } else if (worldId === 'jungle') {
    // Mossy temple stone grid + floating golden spores
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.08)';
    ctx.lineWidth = 1;
    const step = 46;
    ctx.beginPath();
    for (let gx = arena.x + step; gx < arena.x + arena.w; gx += step) {
      ctx.moveTo(gx, arena.y);
      ctx.lineTo(gx, arena.y + arena.h);
    }
    for (let gy = arena.y + step; gy < arena.y + arena.h; gy += step) {
      ctx.moveTo(arena.x, gy);
      ctx.lineTo(arena.x + arena.w, gy);
    }
    ctx.stroke();

    for (let i = 0; i < 16; i++) {
      const fx =
        arena.x + ((i * 79 + Math.sin(time * 0.9 + i) * 28) % arena.w);
      const fy =
        arena.y + ((i * 53 + Math.cos(time * 0.8 + i) * 22) % arena.h);
      ctx.fillStyle = `rgba(190, 242, 100, ${0.25 + 0.25 * Math.sin(time * 3 + i)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (worldId === 'sea') {
    // Rising underwater bubbles
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.26)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 18; i++) {
      const bx =
        arena.x +
        ((i * 67 + Math.sin(time * 1.4 + i) * 14) % arena.w);
      const by =
        arena.y +
        arena.h -
        (((time * (22 + (i % 4) * 8) + i * 47) % (arena.h + 24)));
      const br = 3 + (i % 4) * 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Tactical Vault precision grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let gx = arena.x + step; gx < arena.x + arena.w; gx += step) {
      ctx.moveTo(gx, arena.y);
      ctx.lineTo(gx, arena.y + arena.h);
    }
    for (let gy = arena.y + step; gy < arena.y + arena.h; gy += step) {
      ctx.moveTo(arena.x, gy);
      ctx.lineTo(arena.x + arena.w, gy);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Convenience wrapper drawing both screen-space backdrop and arena surface together.
 */
export function renderWorldBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  arena: ArenaRect,
  worldId: TrickshotWorldId,
  time: number
): void {
  renderWorldOuterBackdrop(ctx, w, h, worldId, time);
  renderWorldArenaSurface(ctx, arena, worldId, time);
}

/**
 * Render themed arena border & interior walls.
 */
export function renderWorldWall(
  ctx: CanvasRenderingContext2D,
  wl: LiveWallSegment,
  worldId: TrickshotWorldId
): void {
  const world = getWorldDef(worldId);
  ctx.save();
  ctx.lineCap = 'round';

  if (wl.kind === 'border') {
    ctx.strokeStyle = world.border;
    ctx.lineWidth = worldId === 'kitchen' ? 5 : 3.5;
  } else if (wl.kind === 'mirror') {
    ctx.strokeStyle = world.mirror;
    ctx.lineWidth = 6.5;
    ctx.shadowColor = world.mirror;
    ctx.shadowBlur = 10;
  } else if (wl.kind === 'moving') {
    ctx.strokeStyle = world.moving;
    ctx.lineWidth = 7.5;
  } else if (wl.kind === 'wood') {
    // Sliceable wooden plank barricade (Blade Boomerang cuts straight through!)
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.moveTo(wl.x1, wl.y1);
    ctx.lineTo(wl.x2, wl.y2);
    ctx.stroke();

    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(wl.x1, wl.y1);
    ctx.lineTo(wl.x2, wl.y2);
    ctx.stroke();

    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wl.x1, wl.y1);
    ctx.lineTo(wl.x2, wl.y2);
    ctx.stroke();
    ctx.restore();
    return;
  } else {
    ctx.strokeStyle = world.wall;
    ctx.lineWidth = worldId === 'kitchen' || worldId === 'jungle' ? 9 : 7.5;
  }

  ctx.beginPath();
  ctx.moveTo(wl.x1, wl.y1);
  ctx.lineTo(wl.x2, wl.y2);
  ctx.stroke();

  // Tactile highlight strip on wooden/bamboo/brass walls
  if (wl.kind === 'steel' && (worldId === 'kitchen' || worldId === 'jungle' || worldId === 'sky')) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle =
      worldId === 'jungle'
        ? 'rgba(217, 249, 157, 0.45)'
        : 'rgba(254, 243, 199, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wl.x1, wl.y1);
    ctx.lineTo(wl.x2, wl.y2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Render the selectable Hero Character at the shooter anchor.
 */
export function renderCastHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  castId: TrickshotCastId,
  accent: string,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);

  if (castId === 'cat_mice') {
    // Aim indicator paw / yarn toss guide
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(20, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Cute Alley Cat head
    const bob = Math.sin(time * 4) * 1.2;
    ctx.translate(0, bob);

    // Pointed cat ears
    ctx.fillStyle = '#F97316';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.lineTo(-16, -21);
    ctx.lineTo(-3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.lineTo(16, -21);
    ctx.lineTo(3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner pink ears
    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.lineTo(-13, -17);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -9);
    ctx.lineTo(13, -17);
    ctx.lineTo(6, -12);
    ctx.closePath();
    ctx.fill();

    // Round tabby face
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream muzzle cheeks
    ctx.fillStyle = '#FFEDD5';
    ctx.beginPath();
    ctx.ellipse(-4, 5, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4, 5, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes glancing toward aimAngle
    const lookX = Math.cos(angle) * 2.2;
    const lookY = Math.sin(angle) * 2.2;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-5.5, -2.5, 4, 0, Math.PI * 2);
    ctx.arc(5.5, -2.5, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-5.5 + lookX * 0.65, -2.5 + lookY * 0.65, 2, 0, Math.PI * 2);
    ctx.arc(5.5 + lookX * 0.65, -2.5 + lookY * 0.65, 2, 0, Math.PI * 2);
    ctx.fill();

    // Cute pink nose
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.moveTo(-2.5, 2.5);
    ctx.lineTo(2.5, 2.5);
    ctx.lineTo(0, 5.5);
    ctx.closePath();
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = '#FFF7ED';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(-20, 1);
    ctx.moveTo(-10, 6);
    ctx.lineTo(-19, 8);
    ctx.moveTo(10, 3);
    ctx.lineTo(20, 1);
    ctx.moveTo(10, 6);
    ctx.lineTo(19, 8);
    ctx.stroke();
  } else if (castId === 'astro_ufo') {
    ctx.rotate(angle);
    // Star Pilot sleek pod
    ctx.fillStyle = '#312E81';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -14);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(3, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (castId === 'falcon_blimp') {
    ctx.rotate(angle);
    // Golden Falcon swept wings
    const flap = Math.sin(time * 7) * 2.5;
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-4, -17 - flap);
    ctx.lineTo(-11, -5);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-11, 5);
    ctx.lineTo(-4, 17 + flap);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sharp beak
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(14, -4);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();
  } else if (castId === 'frog_bugs') {
    // Cute Emerald Tree Frog
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(19, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big frog eyes on top
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(-8, -9, 6.5, 0, Math.PI * 2);
    ctx.arc(8, -9, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const lx = Math.cos(angle) * 1.8;
    const ly = Math.sin(angle) * 1.8;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-8, -9, 4, 0, Math.PI * 2);
    ctx.arc(8, -9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-8 + lx, -9 + ly, 2, 0, Math.PI * 2);
    ctx.arc(8 + lx, -9 + ly, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (castId === 'octo_crabs') {
    // Reef Octopus
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(20, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wiggling tentacles
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 5 + i * 1.2) * 3;
      ctx.beginPath();
      ctx.moveTo(i * 4.5, 8);
      ctx.quadraticCurveTo(i * 7 + sway, 15, i * 6 - sway, 19);
      ctx.stroke();
    }
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = '#F3E8FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-5, -1, 3.5, 0, Math.PI * 2);
    ctx.arc(5, -1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-4.5, -1, 1.8, 0, Math.PI * 2);
    ctx.arc(5.5, -1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic Tactical Launcher
    ctx.rotate(angle);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(0, -6, 24, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Render selectable Cast Targets while preserving color-lock (Prism Break) & armor (Portal Bankshot) clarity!
 */
export function renderCastTarget(
  ctx: CanvasRenderingContext2D,
  t: RenderableTarget,
  castId: TrickshotCastId,
  gameId: TrickshotGameId,
  time: number
): void {
  ctx.save();
  ctx.translate(t.x, t.y);

  const lockColor =
    t.colorLock !== 'white' ? BEAM_HEX[t.colorLock] : null;
  const r = t.radius;

  // Prism color-lock outer aura ring (clear for ALL casts!)
  if (gameId === 'prism' && lockColor) {
    ctx.save();
    ctx.strokeStyle = lockColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = lockColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Armored metallic hexagonal shield outline (Portal Bankshot / Boomerang)
  const reqPow = t.requiredPower ?? 1;
  if (t.armored) {
    ctx.save();
    ctx.strokeStyle = '#E2E8F0';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = Math.cos(a) * (r + 5);
      const py = Math.sin(a) * (r + 5);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (gameId === 'pinball' && reqPow > 1) {
    // Escalation power-lock energy ring (amber for P2, hot pink/gold for P3)
    const ringCol = reqPow >= 3 ? '#F472B6' : '#FACC15';
    ctx.save();
    ctx.strokeStyle = ringCol;
    ctx.fillStyle = reqPow >= 3 ? 'rgba(244, 114, 182, 0.18)' : 'rgba(250, 204, 21, 0.16)';
    ctx.lineWidth = 3;
    ctx.shadowColor = ringCol;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * (r + 5.5);
      const py = Math.sin(a) * (r + 5.5);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const flash = t.hitFlash > 0;

  if (castId === 'cat_mice') {
    // Scurrying Mouse!
    const wiggle = Math.sin(time * 8 + t.x * 0.05) * 2.5;
    // Curly pink mouse tail
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, 4);
    ctx.quadraticCurveTo(r * 1.25, 2 + wiggle, r * 1.35, -6 + wiggle);
    ctx.stroke();

    // Big round mouse ears
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.62, r * 0.44, 0, Math.PI * 2);
    ctx.arc(r * 0.52, -r * 0.62, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pink inner ears
    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.arc(-r * 0.52, -r * 0.62, r * 0.23, 0, Math.PI * 2);
    ctx.arc(r * 0.52, -r * 0.62, r * 0.23, 0, Math.PI * 2);
    ctx.fill();

    // Plump mouse head/body
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#CBD5E1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, r * 0.9, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tin-can helmet cap if armored!
    if (t.armored) {
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.85, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Beady eyes + pink nose
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -1, 2.2, 0, Math.PI * 2);
    ctx.arc(r * 0.3, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, r * 0.28, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (castId === 'astro_ufo') {
    const hover = Math.sin(time * 5 + t.x * 0.04) * 2;
    ctx.translate(0, hover);
    // Glass dome
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -3, r * 0.58, Math.PI, Math.PI * 2);
    ctx.fill();
    // Metallic saucer body
    ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
    ctx.strokeStyle = lockColor ?? '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 1.05, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Saucer lights
    ctx.fillStyle = '#FACC15';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * r * 0.48, 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (castId === 'falcon_blimp') {
    // Striped Sky Blimp
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#F43F5E';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, r * 1.05, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gondola underneath
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-r * 0.32, r * 0.56, r * 0.64, r * 0.28);
    // Center stripe
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, -1);
    ctx.lineTo(r * 0.92, -1);
    ctx.stroke();
  } else if (castId === 'frog_bugs') {
    const buzz = Math.sin(time * 22 + t.x) * 3.5;
    // Translucent fluttering wings
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.52, -r * 0.45 + buzz * 0.3, r * 0.5, r * 0.28, -0.5, 0, Math.PI * 2);
    ctx.ellipse(r * 0.52, -r * 0.45 - buzz * 0.3, r * 0.5, r * 0.28, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Firefly / Beetle glowing abdomen
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#FACC15';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 2, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (castId === 'octo_crabs') {
    // Snappy Reef Crab
    const pinch = Math.sin(time * 6 + t.y) * 2;
    ctx.strokeStyle = lockColor ?? '#F97316';
    ctx.lineWidth = 3;
    // Pincers
    ctx.beginPath();
    ctx.arc(-r * 0.82, -r * 0.45 + pinch * 0.3, r * 0.32, 0.4, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.82, -r * 0.45 - pinch * 0.3, r * 0.32, -0.7, Math.PI * 0.9);
    ctx.stroke();
    // Shell
    ctx.fillStyle = flash ? '#FFFFFF' : lockColor ?? '#FB7185';
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 0.85, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Eye stalks
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-5, -r * 0.52, 3, 0, Math.PI * 2);
    ctx.arc(5, -r * 0.52, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-5, -r * 0.52, 1.4, 0, Math.PI * 2);
    ctx.arc(5, -r * 0.52, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Tactical bullseye
    const fill = flash
      ? '#FFFFFF'
      : lockColor ?? (t.armored ? '#F97316' : '#FB7185');
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Explicit crisp badge below/over target for color lock or armor (WCAG non-hue-only)
  if (gameId === 'prism' && t.colorLock !== 'white') {
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-9, r - 4, 18, 13, 4);
    ctx.fill();
    ctx.strokeStyle = BEAM_HEX[t.colorLock];
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = BEAM_HEX[t.colorLock];
    ctx.font = '900 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(BEAM_BADGE[t.colorLock], 0, r + 3);
  } else if (gameId === 'pinball' && reqPow > 1) {
    const badgeCol = reqPow >= 3 ? '#F472B6' : '#FACC15';
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-12, r - 4, 24, 13, 4);
    ctx.fill();
    ctx.strokeStyle = badgeCol;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = badgeCol;
    ctx.font = '900 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${reqPow}`, 0, r + 3);
  } else if (t.armored) {
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.roundRect(-13, r - 4, 26, 13, 4);
    ctx.fill();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '900 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARM', 0, r + 3);
  }

  ctx.restore();
}

/**
 * Render selectable Cast Projectiles with clean trails.
 */
export function renderCastProjectile(
  ctx: CanvasRenderingContext2D,
  proj: RenderableProjectile,
  castId: TrickshotCastId,
  gameId: TrickshotGameId,
  time: number
): void {
  const beamCol = proj.overcharged
    ? '#FACC15'
    : gameId === 'prism'
      ? BEAM_HEX[proj.color]
      : castId === 'cat_mice'
        ? '#FB923C'
        : castId === 'frog_bugs'
          ? '#38BDF8'
          : castId === 'octo_crabs'
            ? '#F0ABFC'
            : BEAM_HEX[proj.color];

  // Glowing flight trail
  if (proj.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < proj.trail.length; i++) {
      const prev = proj.trail[i - 1];
      const curr = proj.trail[i];
      if (Number.isNaN(prev.x) || Number.isNaN(curr.x)) continue;
      const frac = i / proj.trail.length;
      ctx.strokeStyle = beamCol;
      ctx.globalAlpha = frac * 0.82;
      ctx.lineWidth = frac * (proj.overcharged ? 8 : 5.5);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const ang = Math.atan2(proj.vy, proj.vx);
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.shadowColor = beamCol;
  ctx.shadowBlur = 12;

  if (gameId === 'bladeboomerang') {
    // High-RPM serrated Saw-Blade Boomerang!
    const spinSpeed = proj.overcharged ? 34 : 24;
    ctx.rotate(time * spinSpeed);

    const teeth = 6;
    const outerR = proj.overcharged ? 15.5 : 13.5;
    const innerR = proj.overcharged ? 9.5 : 8.5;
    const edgeColor = proj.overcharged ? '#FACC15' : '#FB7185';

    // Motion blur razor ring
    ctx.save();
    ctx.strokeStyle = edgeColor;
    ctx.globalAlpha = proj.overcharged ? 0.55 : 0.35;
    ctx.lineWidth = proj.overcharged ? 4.5 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Serrated swept saw-teeth silhouette
    ctx.fillStyle = proj.overcharged ? '#FEF08A' : '#E2E8F0';
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (Math.PI * 2 * i) / teeth;
      const aTip = a0 + 0.38;
      const aNext = (Math.PI * 2 * (i + 1)) / teeth;
      const ix = Math.cos(a0) * innerR;
      const iy = Math.sin(a0) * innerR;
      const tx = Math.cos(aTip) * outerR;
      const ty = Math.sin(aTip) * outerR;
      const nx = Math.cos(aNext) * innerR;
      const ny = Math.sin(aNext) * innerR;
      if (i === 0) ctx.moveTo(ix, iy);
      ctx.lineTo(tx, ty);
      ctx.lineTo(nx, ny);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner dark hub + glowing core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = edgeColor;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (gameId === 'boomerang') {
    // High-speed spinning cast-themed curved boomerang!
    const spinSpeed = proj.overcharged ? 26 : 18;
    ctx.rotate(time * spinSpeed);

    const bladePrimary = proj.overcharged
      ? '#FACC15'
      : castId === 'cat_mice'
        ? '#FB923C'
        : castId === 'astro_ufo'
          ? '#38BDF8'
          : castId === 'falcon_blimp'
            ? '#F59E0B'
            : castId === 'frog_bugs'
              ? '#4ADE80'
              : castId === 'octo_crabs'
                ? '#F472B6'
                : '#E2E8F0';
    const bladeEdge = proj.overcharged ? '#FEF08A' : '#FFFFFF';

    // Motion blur spin halo ring
    ctx.save();
    ctx.strokeStyle = bladePrimary;
    ctx.globalAlpha = proj.overcharged ? 0.45 : 0.25;
    ctx.lineWidth = proj.overcharged ? 4.5 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Swept V-crescent boomerang body
    ctx.fillStyle = bladePrimary;
    ctx.strokeStyle = bladeEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -7);
    ctx.quadraticCurveTo(-1, -11, 6, 0);
    ctx.quadraticCurveTo(-1, 11, -13, 7);
    ctx.quadraticCurveTo(-4, 4, -2, 0);
    ctx.quadraticCurveTo(-4, -4, -13, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cast accent stripe at both wingtips
    ctx.shadowBlur = 0;
    ctx.fillStyle = proj.overcharged ? '#92400E' : '#0F172A';
    ctx.beginPath();
    ctx.arc(-9.5, -5.2, 2, 0, Math.PI * 2);
    ctx.arc(-9.5, 5.2, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (castId === 'cat_mice') {
    // Spinning Yarn Ball!
    ctx.rotate(time * 14);
    const rad = proj.overcharged ? 9.5 : 8;
    ctx.fillStyle = beamCol;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFF7ED';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.72, 0.2, 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.45, 2.2, 5.2);
    ctx.stroke();
  } else if (castId === 'falcon_blimp' || gameId === 'whistle') {
    ctx.rotate(ang);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = beamCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (castId === 'frog_bugs') {
    ctx.rotate(ang);
    ctx.fillStyle = '#BAE6FD';
    ctx.strokeStyle = beamCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.quadraticCurveTo(0, -7, -9, 0);
    ctx.quadraticCurveTo(0, 7, 11, 0);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, proj.overcharged ? 8 : 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = beamCol;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.restore();
}
