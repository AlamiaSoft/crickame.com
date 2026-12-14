import {
  PuckSkinId,
  VaultBumper,
  VaultMagnet,
  VaultSplitter,
  VaultTarget,
  Vec2,
} from './ricochetTypes';
import { getSkinMeta } from './ricochetVaults';

export type PuckMood = 'IDLE' | 'AIMING' | 'FLYING' | 'SLOWMO' | 'CHEER';

/**
 * Draw a lovable, expressive mascot puck matching the equipped skin.
 */
export function drawExpressivePuck(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  skinId: PuckSkinId,
  mood: PuckMood,
  lookDir: Vec2,
  elapsed: number
) {
  const skin = getSkinMeta(skinId);
  const lookLen = Math.hypot(lookDir.x, lookDir.y) || 1;
  const lx = lookDir.x / lookLen;
  const ly = lookDir.y / lookLen;

  ctx.save();
  ctx.translate(x, y);

  // Rainbow hue cycling accent
  const rainbowHue = (elapsed * 180) % 360;
  const activeAccent = skinId === 'RAINBOW' ? `hsl(${rainbowHue}, 95%, 62%)` : skin.accentColor;

  // Soft outer glow
  ctx.shadowColor = activeAccent;
  ctx.shadowBlur = mood === 'SLOWMO' ? 22 : 14;

  // Special silhouette additions behind body
  if (skinId === 'COMET_CAT') {
    // Cute triangular kitty ears
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.45);
    ctx.lineTo(-r * 0.92, -r * 1.28);
    ctx.lineTo(-r * 0.16, -r * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.45);
    ctx.lineTo(r * 0.92, -r * 1.28);
    ctx.lineTo(r * 0.16, -r * 0.88);
    ctx.closePath();
    ctx.fill();
  } else if (skinId === 'STAR_NINJA') {
    // Subtle 4-point paper shuriken aura behind orb
    ctx.save();
    ctx.rotate(elapsed * 4.5);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 1.38 : r * 0.75;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Main puck body
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  if (skinId === 'RAINBOW') {
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, `hsl(${rainbowHue}, 95%, 78%)`);
    grad.addColorStop(0.5, `hsl(${(rainbowHue + 110) % 360}, 95%, 78%)`);
    grad.addColorStop(1, `hsl(${(rainbowHue + 220) % 360}, 95%, 78%)`);
    ctx.fillStyle = grad;
  } else if (skinId === 'GOLDEN_CUE') {
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.55, '#FDE047');
    grad.addColorStop(1, '#D97706');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = skin.bodyColor;
  }
  ctx.fill();

  ctx.lineWidth = 2.4;
  ctx.strokeStyle = activeAccent;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Skin-specific surface flair
  if (skinId === 'DISCO') {
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, 0);
    ctx.lineTo(r * 0.85, 0);
    ctx.moveTo(0, -r * 0.85);
    ctx.lineTo(0, r * 0.85);
    ctx.stroke();
    // Little glittering facet squares
    ctx.fillStyle = 'rgba(232, 121, 249, 0.45)';
    ctx.fillRect(-r * 0.52, -r * 0.52, r * 0.32, r * 0.32);
    ctx.fillRect(r * 0.2, r * 0.2, r * 0.32, r * 0.32);
  } else if (skinId === 'STAR_NINJA') {
    // Cheeky emerald ninja headband stripe across forehead
    ctx.fillStyle = '#047857';
    ctx.fillRect(-r * 0.92, -r * 0.52, r * 1.84, r * 0.32);
  }

  // Expressive Eyes!
  const eyeOffsetX = lx * 2.1;
  const eyeOffsetY = ly * 1.9;
  const eyeSpacing = r * 0.36;
  const eyeBaseY = skinId === 'STAR_NINJA' ? r * 0.04 : -r * 0.04;

  if (mood === 'CHEER') {
    // Happy joyful ^ ^ smiling eyes!
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.arc(side * eyeSpacing, eyeBaseY + 1, r * 0.22, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
  } else if (mood === 'AIMING') {
    // Focused squinting eyes looking toward aim target
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      const ex = side * eyeSpacing + eyeOffsetX * 0.7;
      const ey = eyeBaseY + eyeOffsetY * 0.7;
      ctx.beginPath();
      ctx.moveTo(ex - 2.3, ey - (side === -1 ? 1.2 : -0.6));
      ctx.lineTo(ex + 2.3, ey + (side === -1 ? 0.6 : -1.2));
      ctx.stroke();
    });
  } else {
    // Bright adorable white eyes + tracking pupils
    const eyeR = mood === 'SLOWMO' ? r * 0.27 : r * 0.23;
    const pupilR = mood === 'SLOWMO' ? r * 0.14 : r * 0.12;
    [-1, 1].forEach((side) => {
      const ex = side * eyeSpacing + eyeOffsetX * 0.45;
      const ey = eyeBaseY + eyeOffsetY * 0.45;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(ex + lx * 1.2, ey + ly * 1.2, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Tiny lively eye sparkle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + lx * 0.7 - 0.8, ey + ly * 0.7 - 0.9, 0.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Tiny rosy cheeks for extra warmth
  if (skinId === 'PIP' || skinId === 'COMET_CAT' || skinId === 'RAINBOW') {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
    ctx.beginPath();
    ctx.arc(-r * 0.52, r * 0.26, 1.8, 0, Math.PI * 2);
    ctx.arc(r * 0.52, r * 0.26, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draw expressive goofy Sentinel Drones & Vault Cores whose eyes watch the approaching puck.
 */
export function drawGoofyTarget(
  ctx: CanvasRenderingContext2D,
  t: VaultTarget,
  lookAt: Vec2,
  startled: boolean,
  elapsed: number
) {
  ctx.save();
  ctx.translate(t.x, t.y);

  const isCore = t.kind === 'CORE';
  const scanR = t.r + 6 + Math.sin(elapsed * 4.5 + t.baseX) * 2.2;

  // Soft scanner ring
  ctx.beginPath();
  ctx.arc(0, 0, scanR, 0, Math.PI * 2);
  ctx.strokeStyle = isCore ? 'rgba(251, 191, 36, 0.45)' : 'rgba(251, 113, 133, 0.38)';
  ctx.lineWidth = startled ? 2.2 : 1.5;
  ctx.stroke();

  // Gentle idle wiggle
  const wobble = Math.sin(elapsed * 3.2 + t.baseY) * (startled ? 0.12 : 0.04);
  ctx.save();
  ctx.rotate(wobble);

  // Friendly rounded polygon body
  ctx.beginPath();
  const sides = isCore ? 8 : 6;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const vx = Math.cos(a) * t.r;
    const vy = Math.sin(a) * t.r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(-t.r * 0.3, -t.r * 0.3, 2, 0, 0, t.r);
  if (isCore) {
    bodyGrad.addColorStop(0, '#FBBF24');
    bodyGrad.addColorStop(1, '#B45309');
  } else {
    bodyGrad.addColorStop(0, '#FB7185');
    bodyGrad.addColorStop(1, '#9F1239');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = isCore ? '#FEF08A' : '#FECDD3';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Little gold crown on Vault Cores!
  if (isCore) {
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-8, -t.r + 1);
    ctx.lineTo(-10, -t.r - 8);
    ctx.lineTo(-3, -t.r - 3);
    ctx.lineTo(0, -t.r - 10);
    ctx.lineTo(3, -t.r - 3);
    ctx.lineTo(10, -t.r - 8);
    ctx.lineTo(8, -t.r + 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Expressive Goofy Eyes looking toward the nearest puck!
  const dx = lookAt.x - t.x;
  const dy = lookAt.y - t.y;
  const dist = Math.hypot(dx, dy) || 1;
  const lx = dx / dist;
  const ly = dy / dist;

  const eyeSep = t.r * 0.34;
  const eyeRad = startled ? t.r * 0.27 : t.r * 0.22;
  const pupilRad = startled ? t.r * 0.11 : t.r * 0.12;

  [-1, 1].forEach((side) => {
    const ex = side * eyeSep;
    const ey = -1;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex, ey, eyeRad, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex + lx * (eyeRad * 0.42), ey + ly * (eyeRad * 0.42), pupilRad, 0, Math.PI * 2);
    ctx.fill();
  });

  // Cute surprised "o" mouth when startled, cheeky smirk when calm
  ctx.strokeStyle = '#FFF1F2';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  if (startled) {
    ctx.beginPath();
    ctx.arc(0, t.r * 0.34, 2.8, 0, Math.PI * 2);
    ctx.stroke();

    // Playful "!" alert pop above startled drone
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('!', 0, -t.r - (isCore ? 14 : 7));
  } else {
    ctx.beginPath();
    ctx.arc(0, t.r * 0.24, 3.6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw springy Pinball Bumper
 */
export function drawPinballBumper(
  ctx: CanvasRenderingContext2D,
  bp: VaultBumper,
  elapsed: number
) {
  const scale = 1 + bp.pulse * 0.24 + Math.sin(elapsed * 4 + bp.x) * 0.025;
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.scale(scale, scale);

  // Outer glowing cushion ring
  ctx.shadowColor = bp.color;
  ctx.shadowBlur = 14 + bp.pulse * 16;
  ctx.beginPath();
  ctx.arc(0, 0, bp.r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.2)';
  ctx.fill();
  ctx.strokeStyle = bp.color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner arcade cap
  ctx.beginPath();
  ctx.arc(0, 0, bp.r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = bp.color;
  ctx.fill();

  // Center star emblem
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + elapsed * 1.4;
    const rad = i % 2 === 0 ? bp.r * 0.34 : bp.r * 0.16;
    const sx = Math.cos(a) * rad;
    const sy = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draw crystalline Prism Splitter (splits 1 puck into 2 twin pucks!)
 */
export function drawPrismSplitter(
  ctx: CanvasRenderingContext2D,
  sp: VaultSplitter,
  elapsed: number
) {
  ctx.save();
  ctx.translate(sp.x, sp.y);
  const pulseScale = 1 + sp.pulse * 0.22;
  ctx.scale(pulseScale, pulseScale);

  const alpha = sp.used ? 0.3 : 1;
  ctx.globalAlpha = alpha;

  // Rotating diamond prism
  ctx.save();
  ctx.rotate(elapsed * (sp.used ? 0.4 : 1.8));
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = sp.used ? 0 : 16;
  ctx.beginPath();
  ctx.moveTo(0, -sp.r);
  ctx.lineTo(sp.r * 0.85, 0);
  ctx.lineTo(0, sp.r);
  ctx.lineTo(-sp.r * 0.85, 0);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-sp.r, -sp.r, sp.r, sp.r);
  grad.addColorStop(0, '#67E8F9');
  grad.addColorStop(0.5, '#E879F9');
  grad.addColorStop(1, '#38BDF8');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Clear "×2" readable label
  ctx.font = '900 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.fillText('×2', 0, 0.5);

  ctx.restore();
}

/**
 * Draw Gravity / Magnet Orb with gently pulsing orbital pull field
 */
export function drawGravityMagnet(
  ctx: CanvasRenderingContext2D,
  mg: VaultMagnet,
  elapsed: number
) {
  ctx.save();
  ctx.translate(mg.x, mg.y);

  // Soft gravitational field zone
  const fieldGrad = ctx.createRadialGradient(0, 0, mg.r, 0, 0, mg.pullRadius);
  fieldGrad.addColorStop(0, 'rgba(129, 140, 248, 0.22)');
  fieldGrad.addColorStop(0.6, 'rgba(129, 140, 248, 0.06)');
  fieldGrad.addColorStop(1, 'rgba(129, 140, 248, 0)');
  ctx.fillStyle = fieldGrad;
  ctx.beginPath();
  ctx.arc(0, 0, mg.pullRadius, 0, Math.PI * 2);
  ctx.fill();

  // Animated inward-contracting orbit rings so players immediately understand "gravity pulls!"
  for (let i = 0; i < 2; i++) {
    const phase = (elapsed * 0.65 + i * 0.5) % 1;
    const ringR = mg.pullRadius * (1 - phase * 0.78);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(165, 180, 252, ${(1 - Math.abs(phase - 0.5) * 2) * 0.35})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Magnet core orb
  ctx.shadowColor = '#818CF8';
  ctx.shadowBlur = 14 + mg.pulse * 12;
  ctx.beginPath();
  ctx.arc(0, 0, mg.r, 0, Math.PI * 2);
  ctx.fillStyle = '#312E81';
  ctx.fill();
  ctx.strokeStyle = '#A5B4FC';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner swirling vortex dot
  ctx.beginPath();
  ctx.arc(0, 0, mg.r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#E0E7FF';
  ctx.fill();

  ctx.restore();
}

/**
 * Draw a high-craft machined obsidian vault table border & armored corner security pylons
 * around the playable arena in 2D view (matching the 3D cabinet aesthetic & cover art).
 */
export function drawVaultTableFrame2D(
  ctx: CanvasRenderingContext2D,
  vaultW: number,
  vaultH: number,
  pad: number,
  theme: { floorBg: string; gridLine: string; spotlight: string; accent: string },
  wallFlashes: { top: number; right: number; bottom: number; left: number },
  elapsed: number
) {
  const innerX = pad;
  const innerY = pad;
  const innerW = vaultW - pad * 2;
  const innerH = vaultH - pad * 2;
  const railW = 24;
  const outerX = innerX - railW;
  const outerY = innerY - railW;
  const outerW = innerW + railW * 2;
  const outerH = innerH + railW * 2;

  ctx.save();

  // 1. Subtle ambient floor drop shadow beneath the machined table frame
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#090E19';
  ctx.beginPath();
  ctx.roundRect(outerX - 4, outerY - 4, outerW + 8, outerH + 8, 16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // 2. Machined obsidian + brushed-titanium outer rail chassis
  const frameGrad = ctx.createLinearGradient(outerX, outerY, outerX, outerY + outerH);
  frameGrad.addColorStop(0, '#1B2538');
  frameGrad.addColorStop(0.18, '#0F1727');
  frameGrad.addColorStop(0.82, '#0B111E');
  frameGrad.addColorStop(1, '#172033');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(outerX, outerY, outerW, outerH, 13);
  ctx.fill();

  // Outer chamfered titanium rim highlight
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(outerX + 1, outerY + 1, outerW - 2, outerH - 2, 12);
  ctx.stroke();

  // Mid-rail stepped bevel groove
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(outerX + 9, outerY + 9, outerW - 18, outerH - 18, 8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(outerX + 11, outerY + 11, outerW - 22, outerH - 22, 7);
  ctx.stroke();

  // Machined alignment seam ticks along top/bottom & side rails
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.2;
  for (let tx = innerX + 96; tx < innerX + innerW - 60; tx += 120) {
    ctx.beginPath();
    ctx.moveTo(tx, outerY + 4);
    ctx.lineTo(tx, innerY - 5);
    ctx.moveTo(tx, innerY + innerH + 5);
    ctx.lineTo(tx, outerY + outerH - 4);
    ctx.stroke();
  }
  for (let ty = innerY + 90; ty < innerY + innerH - 60; ty += 110) {
    ctx.beginPath();
    ctx.moveTo(outerX + 4, ty);
    ctx.lineTo(innerX - 5, ty);
    ctx.moveTo(innerX + innerW + 5, ty);
    ctx.lineTo(outerX + outerW - 4, ty);
    ctx.stroke();
  }

  // 3. Recessed interior architectural vault playfield
  ctx.fillStyle = theme.floorBg;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Blueprint tactical grid
  ctx.strokeStyle = theme.gridLine;
  ctx.lineWidth = 1;
  for (let gx = innerX + 48; gx < innerX + innerW; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, innerY);
    ctx.lineTo(gx, innerY + innerH);
    ctx.stroke();
  }
  for (let gy = innerY + 48; gy < innerY + innerH; gy += 48) {
    ctx.beginPath();
    ctx.moveTo(innerX, gy);
    ctx.lineTo(innerX + innerW, gy);
    ctx.stroke();
  }

  // Subtle etched blueprint circuit traces near the four interior margins
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1.2;
  const cornerMarks: [number, number, number, number][] = [
    [innerX + 18, innerY + 18, 1, 1],
    [innerX + innerW - 18, innerY + 18, -1, 1],
    [innerX + 18, innerY + innerH - 18, 1, -1],
    [innerX + innerW - 18, innerY + innerH - 18, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of cornerMarks) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 54);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * 68, cy);
    ctx.moveTo(cx + sx * 22, cy + sy * 14);
    ctx.lineTo(cx + sx * 54, cy + sy * 14);
    ctx.lineTo(cx + sx * 66, cy + sy * 26);
    ctx.stroke();
  }
  ctx.restore();

  // Radial studio overhead spotlight + deep corner vignette
  const lamp = ctx.createRadialGradient(
    vaultW * 0.5,
    vaultH * 0.5,
    40,
    vaultW * 0.5,
    vaultH * 0.5,
    520
  );
  lamp.addColorStop(0, theme.spotlight);
  lamp.addColorStop(1, 'rgba(3, 6, 12, 0.52)');
  ctx.fillStyle = lamp;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Subtle inner cavity recess shadow along all 4 perimeter edges
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.lineWidth = 6;
  ctx.strokeRect(innerX + 2, innerY + 2, innerW - 4, innerH - 4);

  // 4. Recessed luminous security neon edge strips on each rail (pulse on bank impact!)
  const pulseBase = 0.42 + Math.sin(elapsed * 2.1) * 0.08;
  const drawEdgeTrim = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    flash: number
  ) => {
    const active = Math.min(1, pulseBase + flash * 0.6);
    ctx.save();
    ctx.strokeStyle = flash > 0.12 ? '#E0F2FE' : theme.accent;
    ctx.globalAlpha = active;
    ctx.lineWidth = flash > 0.12 ? 3.2 : 2.0;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = flash > 0.12 ? 12 : 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  drawEdgeTrim(innerX + 22, innerY - 5, innerX + innerW - 22, innerY - 5, wallFlashes.top);
  drawEdgeTrim(innerX + innerW + 5, innerY + 22, innerX + innerW + 5, innerY + innerH - 22, wallFlashes.right);
  drawEdgeTrim(innerX + 22, innerY + innerH + 5, innerX + innerW - 22, innerY + innerH + 5, wallFlashes.bottom);
  drawEdgeTrim(innerX - 5, innerY + 22, innerX - 5, innerY + innerH - 22, wallFlashes.left);

  // 5. Four Armored Corner Security Pylons with metallic bevel caps, rivets & amber/cyan LEDs
  const pylons: [number, number, number, number][] = [
    [outerX - 2, outerY - 2, 1, 1],
    [outerX + outerW + 2, outerY - 2, -1, 1],
    [outerX - 2, outerY + outerH + 2, 1, -1],
    [outerX + outerW + 2, outerY + outerH + 2, -1, -1],
  ];
  const ledPulse = 0.72 + Math.sin(elapsed * 3.0) * 0.22;
  for (const [px, py, sx, sy] of pylons) {
    const bx = sx > 0 ? px : px - 32;
    const by = sy > 0 ? py : py - 32;

    // Armored corner housing
    ctx.fillStyle = '#141D2E';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, 32, 32, 6);
    ctx.fill();
    ctx.stroke();

    // Inner titanium cap plate
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(bx + 5, by + 5, 22, 22, 4);
    ctx.fill();

    // Dual security status LED bars (amber + theme accent)
    ctx.save();
    ctx.globalAlpha = ledPulse;
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(bx + 8, by + 9, 16, 3.2);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(bx + 8, by + 19, 16, 3.2);
    ctx.restore();

    // Corner machined micro-rivets
    ctx.fillStyle = '#64748B';
    for (const [rx, ry] of [
      [bx + 4, by + 4],
      [bx + 28, by + 4],
      [bx + 4, by + 28],
      [bx + 28, by + 28],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
