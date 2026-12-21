import type {
  BoardTarget,
  BoardTierDef,
  FallingToy,
  MelaCallout,
  MelaParticle,
  PelletHole,
} from './types';

export interface BoardRect {
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
}

export interface MelaRenderData {
  time: number;
  board: BoardTierDef;
  targets: BoardTarget[];
  fallingToys: FallingToy[];
  pelletHoles: PelletHole[];
  particles: MelaParticle[];
  callouts: MelaCallout[];
  sightX: number;
  sightY: number;
  showSight: boolean;
  steadyRatio: number;
  recoil: number; // 0..1
  reloadProgress: number; // 0..1 (0 = ready, >0 = breaking barrel)
  muzzleFlash: number; // 0..1
  shakeX: number;
  shakeY: number;
  wheelAngle: number;
  isPreview: boolean;
}

/**
 * Computes a responsive centered wooden plywood target board rect
 * leaving clean margins for the slim top HUD and bottom air rifle.
 */
export function getBoardRect(width: number, height: number): BoardRect {
  const topSafe = Math.max(76, height * 0.13);
  const bottomSafe = Math.max(96, height * 0.17);
  const sideSafe = Math.max(20, width * 0.06);

  const availW = Math.max(260, width - sideSafe * 2);
  const availH = Math.max(220, height - topSafe - bottomSafe);

  const targetAspect = 1.38; // classic horizontal hawker plywood board
  let w = availW;
  let h = w / targetAspect;
  if (h > availH) {
    h = availH;
    w = h * targetAspect;
  }

  // Clamp max desktop board size so it sits comfortably in view
  const maxW = Math.min(820, availW);
  if (w > maxW) {
    w = maxW;
    h = w / targetAspect;
  }

  const x = (width - w) * 0.5;
  const y = topSafe + (availH - h) * 0.44;
  const scale = Math.max(0.62, Math.min(1.22, w / 660));

  return { x, y, w, h, scale };
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawTwilightBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number
) {
  // Warm Indian evening town dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#120C21');
  sky.addColorStop(0.38, '#261738');
  sky.addColorStop(0.72, '#4A223B');
  sky.addColorStop(1, '#1C1219');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Soft warm bazaar horizon glow behind the stall
  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.56,
    20,
    width * 0.5,
    height * 0.56,
    Math.max(width, height) * 0.65
  );
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  glow.addColorStop(0.45, 'rgba(217, 119, 6, 0.09)');
  glow.addColorStop(1, 'rgba(18, 12, 33, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Distant warm streetlamp bokeh circles (nostalgic evening gali depth)
  const bokehSeeds = [
    { rx: 0.08, ry: 0.3, r: 34, c: 'rgba(251, 191, 36, 0.10)' },
    { rx: 0.16, ry: 0.62, r: 22, c: 'rgba(244, 114, 182, 0.09)' },
    { rx: 0.88, ry: 0.28, r: 42, c: 'rgba(251, 146, 60, 0.11)' },
    { rx: 0.92, ry: 0.65, r: 26, c: 'rgba(250, 204, 21, 0.10)' },
    { rx: 0.26, ry: 0.84, r: 28, c: 'rgba(56, 189, 248, 0.07)' },
    { rx: 0.78, ry: 0.82, r: 30, c: 'rgba(251, 191, 36, 0.08)' },
  ];
  for (let i = 0; i < bokehSeeds.length; i++) {
    const b = bokehSeeds[i];
    const pulse = 0.86 + 0.14 * Math.sin(time * 1.4 + i * 1.9);
    ctx.beginPath();
    ctx.arc(b.rx * width, b.ry * height, b.r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = b.c;
    ctx.fill();
  }

  // Subtle silhouette of town rooftops / stall awnings along bottom horizon
  const horizonY = height * 0.86;
  ctx.fillStyle = '#140E1A';
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Festive overhead triangular cloth bunting & marigold string along top edge
  const swagCount = Math.max(10, Math.floor(width / 68));
  const stepX = width / swagCount;
  const buntingColors = ['#F59E0B', '#EF4444', '#10B981', '#EC4899', '#FACC15'];

  ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 14) {
    const sag = Math.sin((x / width) * Math.PI) * 24 + 8;
    const wave = Math.sin(time * 1.8 + x * 0.015) * 1.6;
    if (x === 0) ctx.moveTo(x, sag + wave);
    else ctx.lineTo(x, sag + wave);
  }
  ctx.stroke();

  for (let i = 0; i < swagCount; i++) {
    const x1 = i * stepX + 4;
    const x2 = (i + 1) * stepX - 4;
    const midX = (x1 + x2) * 0.5;
    const sag = Math.sin((midX / width) * Math.PI) * 24 + 8;
    const sway = Math.sin(time * 2.1 + i * 0.7) * 2;
    ctx.beginPath();
    ctx.moveTo(x1, sag + 1);
    ctx.lineTo(x2, sag + 1);
    ctx.lineTo(midX + sway, sag + 22);
    ctx.closePath();
    ctx.fillStyle = buntingColors[i % buntingColors.length];
    ctx.globalAlpha = 0.78;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawWoodenBoard(
  ctx: CanvasRenderingContext2D,
  rect: BoardRect,
  board: BoardTierDef,
  time: number,
  height: number
) {
  const { x, y, w, h, scale } = rect;
  const framePad = Math.round(14 * scale);

  // Tripod wooden easel legs standing down to the ground
  ctx.save();
  ctx.strokeStyle = '#3B2314';
  ctx.lineWidth = Math.max(7, 11 * scale);
  ctx.lineCap = 'round';

  // Left leg
  ctx.beginPath();
  ctx.moveTo(x + w * 0.16, y + h);
  ctx.lineTo(x + w * 0.05, height + 20);
  ctx.stroke();

  // Right leg
  ctx.beginPath();
  ctx.moveTo(x + w * 0.84, y + h);
  ctx.lineTo(x + w * 0.95, height + 20);
  ctx.stroke();

  // Center rear support brace
  ctx.strokeStyle = '#2A180D';
  ctx.lineWidth = Math.max(5, 8 * scale);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h);
  ctx.lineTo(x + w * 0.5, height + 20);
  ctx.stroke();
  ctx.restore();

  // Soft drop shadow behind wooden board
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 32 * scale;
  ctx.shadowOffsetY = 12 * scale;
  ctx.fillStyle = '#4A2B18';
  ctx.beginPath();
  ctx.roundRect(
    x - framePad,
    y - framePad,
    w + framePad * 2,
    h + framePad * 2,
    12 * scale
  );
  ctx.fill();
  ctx.restore();

  // Outer dark teak wooden frame with subtle warm bevel
  const frameGrad = ctx.createLinearGradient(x, y - framePad, x, y + h + framePad);
  frameGrad.addColorStop(0, '#6B3E23');
  frameGrad.addColorStop(0.5, '#4A2916');
  frameGrad.addColorStop(1, '#311A0D');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(
    x - framePad,
    y - framePad,
    w + framePad * 2,
    h + framePad * 2,
    11 * scale
  );
  ctx.fill();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner weathered plywood surface (warm honey/ochre planked wood)
  const woodGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  woodGrad.addColorStop(0, '#C99761');
  woodGrad.addColorStop(0.45, '#B7834D');
  woodGrad.addColorStop(1, '#9E6B3B');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(x, y, w, h);

  // Horizontal plank seams & subtle wood grain lines
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const plankCount = 5;
  for (let i = 1; i < plankCount; i++) {
    const py = y + (h / plankCount) * i;
    ctx.strokeStyle = 'rgba(68, 35, 14, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 198, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, py + 1.5);
    ctx.lineTo(x + w, py + 1.5);
    ctx.stroke();
  }

  // Soft wavy wood grain streaks
  ctx.strokeStyle = 'rgba(84, 46, 18, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const gy = y + (i / 16) * h + 7;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.bezierCurveTo(
      x + w * 0.33,
      gy + Math.sin(i * 1.7) * 5,
      x + w * 0.66,
      gy - Math.cos(i * 1.3) * 5,
      x + w,
      gy
    );
    ctx.stroke();
  }

  // Inner inset shadow along the top & left of the plywood recess
  const insetTop = ctx.createLinearGradient(x, y, x, y + 18 * scale);
  insetTop.addColorStop(0, 'rgba(30, 14, 5, 0.42)');
  insetTop.addColorStop(1, 'rgba(30, 14, 5, 0)');
  ctx.fillStyle = insetTop;
  ctx.fillRect(x, y, w, 18 * scale);
  ctx.restore();

  // Glowing warm tungsten Mela fairy bulbs along left & right frame borders
  const bulbsPerSide = 6;
  for (let side = 0; side < 2; side++) {
    const bx = side === 0 ? x - framePad * 0.5 : x + w + framePad * 0.5;
    for (let i = 0; i < bulbsPerSide; i++) {
      const by = y + ((i + 0.5) / bulbsPerSide) * h;
      const flicker = 0.8 + 0.2 * Math.sin(time * 3.8 + i * 1.4 + side * 2.1);
      const r = 4.2 * scale;

      const halo = ctx.createRadialGradient(bx, by, 0, bx, by, r * 3.4);
      halo.addColorStop(0, `rgba(254, 240, 138, ${0.75 * flicker})`);
      halo.addColorStop(0.5, `rgba(245, 158, 11, ${0.28 * flicker})`);
      halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bx, by, r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Painted hawker header plaque centered on the top frame edge
  const plaqueW = Math.min(w * 0.62, 270 * scale);
  const plaqueH = 22 * scale;
  const px = x + (w - plaqueW) * 0.5;
  const py = y - framePad - plaqueH * 0.42;

  ctx.fillStyle = '#7C1D1D';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(px, py, plaqueW, plaqueH, 6 * scale);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = `700 ${Math.round(10.2 * scale)}px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `STAGE ${board.id} · ${board.name.toUpperCase()} · ${board.feeTokens}T`,
    x + w * 0.5,
    py + plaqueH * 0.53
  );
}

function drawSpinnerWheel(
  ctx: CanvasRenderingContext2D,
  rect: BoardRect,
  wheelAngle: number,
  centerNormY: number,
  orbitNormR: number
) {
  const cx = rect.x + rect.w * 0.5;
  const cy = rect.y + rect.h * centerNormY;
  const rx = rect.w * orbitNormR;
  const ry = rect.h * orbitNormR * 1.18;
  const wheelR = Math.min(rx, ry);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(wheelAngle);

  // Wooden Charkha wheel outer rim
  ctx.strokeStyle = '#5C3317';
  ctx.lineWidth = 10 * rect.scale;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2 * rect.scale;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  // 6 spokes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.strokeStyle = '#6B3E23';
    ctx.lineWidth = 5 * rect.scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
    ctx.stroke();
  }

  // Central iron hub
  ctx.fillStyle = '#3B2314';
  ctx.beginPath();
  ctx.arc(0, 0, 16 * rect.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 2 * rect.scale;
  ctx.stroke();

  ctx.restore();
}

function drawWoodenShelves(
  ctx: CanvasRenderingContext2D,
  rect: BoardRect,
  targets: BoardTarget[]
) {
  // Group distinct shelf rows by rounded normalized y coordinate, then split
  // horizontally separated toy clusters so side ledges don't span over center targets.
  const rowBuckets = new Map<number, { xs: number[]; y: number }>();
  for (const t of targets) {
    if (!t.hasShelf) continue;
    const key = Math.round(t.by * 16);
    const existing = rowBuckets.get(key);
    if (!existing) {
      rowBuckets.set(key, { xs: [t.bx], y: t.by });
    } else {
      existing.xs.push(t.bx);
    }
  }

  const segments: Array<{ minX: number; maxX: number; y: number }> = [];
  for (const bucket of rowBuckets.values()) {
    bucket.xs.sort((a, b) => a - b);
    let segMin = bucket.xs[0];
    let segMax = bucket.xs[0];
    for (let i = 1; i < bucket.xs.length; i++) {
      const xVal = bucket.xs[i];
      if (xVal - segMax > 0.34) {
        segments.push({ minX: segMin, maxX: segMax, y: bucket.y });
        segMin = xVal;
        segMax = xVal;
      } else {
        segMax = xVal;
      }
    }
    segments.push({ minX: segMin, maxX: segMax, y: bucket.y });
  }

  for (const seg of segments) {
    const pad = seg.minX === seg.maxX ? 0.065 : 0.085;
    const sx1 = rect.x + Math.max(0.04, seg.minX - pad) * rect.w;
    const sx2 = rect.x + Math.min(0.96, seg.maxX + pad) * rect.w;
    const sy = rect.y + seg.y * rect.h + 20 * rect.scale;
    const ledgeH = 9 * rect.scale;

    // Ledge underside shadow
    ctx.fillStyle = 'rgba(28, 13, 5, 0.42)';
    ctx.fillRect(sx1 + 2, sy + ledgeH, sx2 - sx1, 6 * rect.scale);

    // Top wooden plank strip
    const grad = ctx.createLinearGradient(0, sy, 0, sy + ledgeH);
    grad.addColorStop(0, '#784421');
    grad.addColorStop(1, '#4B2812');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(sx1, sy, sx2 - sx1, ledgeH, 3 * rect.scale);
    ctx.fill();

    // Two small shiny brass nails holding the ledge
    ctx.fillStyle = '#D6D3D1';
    ctx.beginPath();
    ctx.arc(sx1 + 12 * rect.scale, sy + ledgeH * 0.5, 2.2 * rect.scale, 0, Math.PI * 2);
    ctx.arc(sx2 - 12 * rect.scale, sy + ledgeH * 0.5, 2.2 * rect.scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTargetSprite(
  ctx: CanvasRenderingContext2D,
  kind: BoardTarget['kind'],
  color: string,
  accentColor: string,
  s: number,
  hitFlash = 0
) {
  ctx.save();

  if (kind === 'balloon' || kind === 'gold_balloon') {
    const rx = (kind === 'gold_balloon' ? 19.5 : 18.5) * s;
    const ry = (kind === 'gold_balloon' ? 23.5 : 22) * s;

    if (kind === 'gold_balloon') {
      const aura = ctx.createRadialGradient(0, 0, rx * 0.4, 0, 0, rx * 1.9);
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.44)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft cast shadow on plywood
    ctx.fillStyle = 'rgba(25, 12, 4, 0.34)';
    ctx.beginPath();
    ctx.ellipse(3.5 * s, 5 * s, rx * 0.94, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // Teardrop balloon body
    const grad = ctx.createRadialGradient(
      -rx * 0.32,
      -ry * 0.35,
      rx * 0.1,
      0,
      0,
      ry * 1.15
    );
    grad.addColorStop(0, accentColor);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, '#1E1B4B');

    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : grad;
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.bezierCurveTo(rx * 1.15, ry * 0.55, rx * 1.15, -ry * 0.95, 0, -ry);
    ctx.bezierCurveTo(-rx * 1.15, -ry * 0.95, -rx * 1.15, ry * 0.55, 0, ry);
    ctx.closePath();
    ctx.fill();

    // Glossy latex specular crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.35, -ry * 0.34, rx * 0.2, ry * 0.36, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Tied balloon knot at bottom
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-3.5 * s, ry - 1 * s);
    ctx.lineTo(3.5 * s, ry - 1 * s);
    ctx.lineTo(0, ry + 5.5 * s);
    ctx.closePath();
    ctx.fill();

    // Brass thumbtack pin holding balloon on board
    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.arc(0, -ry - 2.5 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(-0.9 * s, -ry - 3.3 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();

    if (kind === 'gold_balloon') {
      drawStar(ctx, 0, -1 * s, 9 * s, 4.2 * s, 5);
      ctx.fillStyle = '#FFFBEB';
      ctx.fill();
    }
  } else if (kind === 'pin') {
    // Glossy molded white plastic bowling pin with bold neck stripes
    const fill = hitFlash > 0 ? '#FFFFFF' : color;

    // Shadow on plywood
    ctx.fillStyle = 'rgba(20, 10, 4, 0.34)';
    ctx.beginPath();
    ctx.ellipse(2 * s, 18.5 * s, 11 * s, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bowling pin body path (flat bottom, rounded belly, tapered neck, round head)
    const pinGrad = ctx.createLinearGradient(-10 * s, 0, 11 * s, 0);
    pinGrad.addColorStop(0, '#FFFFFF');
    pinGrad.addColorStop(0.6, fill);
    pinGrad.addColorStop(1, '#CBD5E1');

    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : pinGrad;
    ctx.beginPath();
    ctx.moveTo(-7.5 * s, 18 * s);
    ctx.bezierCurveTo(-12 * s, 9 * s, -11 * s, -1 * s, -5 * s, -7 * s);
    ctx.bezierCurveTo(-4 * s, -10.5 * s, -6.8 * s, -13 * s, -6.2 * s, -17.5 * s);
    ctx.arc(0, -17.5 * s, 6.2 * s, Math.PI, 0);
    ctx.bezierCurveTo(6.8 * s, -13 * s, 4 * s, -10.5 * s, 5 * s, -7 * s);
    ctx.bezierCurveTo(11 * s, -1 * s, 12 * s, 9 * s, 7.5 * s, 18 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    // Two crisp crimson/cobalt stripes around the neck
    ctx.fillStyle = accentColor;
    ctx.fillRect(-5.2 * s, -11.2 * s, 10.4 * s, 2.5 * s);
    ctx.fillRect(-5.8 * s, -7.2 * s, 11.6 * s, 2.5 * s);

    // Glossy plastic vertical specular sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-4.2 * s, 5 * s, 2 * s, 7.5 * s, -0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'rocket') {
    // Classic retro molded plastic carnival toy rocket
    const fill = hitFlash > 0 ? '#FFFFFF' : color;

    // Shadow on plywood
    ctx.fillStyle = 'rgba(20, 10, 4, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2 * s, 18.5 * s, 13 * s, 3.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swept plastic side fins
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-7 * s, 4 * s);
    ctx.lineTo(-14.5 * s, 16 * s);
    ctx.lineTo(-6.5 * s, 15.5 * s);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(7 * s, 4 * s);
    ctx.lineTo(14.5 * s, 16 * s);
    ctx.lineTo(6.5 * s, 15.5 * s);
    ctx.closePath();
    ctx.fill();

    // Molded thruster base
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-7 * s, 13.5 * s, 14 * s, 5 * s, 2 * s);
    ctx.fill();

    // Glossy white/silver fuselage body
    const bodyGrad = ctx.createLinearGradient(-9 * s, 0, 10 * s, 0);
    bodyGrad.addColorStop(0, '#FFFFFF');
    bodyGrad.addColorStop(0.55, accentColor);
    bodyGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-8.5 * s, 14 * s);
    ctx.quadraticCurveTo(-10 * s, -4 * s, 0, -21 * s);
    ctx.quadraticCurveTo(10 * s, -4 * s, 8.5 * s, 14 * s);
    ctx.closePath();
    ctx.fill();

    // Bright colored nose cone tip
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-8.5 * s, 14 * s);
    ctx.quadraticCurveTo(-10 * s, -4 * s, 0, -21 * s);
    ctx.quadraticCurveTo(10 * s, -4 * s, 8.5 * s, 14 * s);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(-12 * s, -23 * s, 24 * s, 14 * s);
    ctx.restore();

    // Circular retro porthole window
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 1 * s, 4.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 1 * s, 3.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-1 * s, 0, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'duck') {
    const fill = hitFlash > 0 ? '#FFFFFF' : color;
    // Standing base
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(-12 * s, 13 * s, 24 * s, 5.5 * s, 2.5 * s);
    ctx.fill();

    // Rounded yellow duck body
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, 5 * s, 14 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.arc(7 * s, -7 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();

    // Tail flick
    ctx.beginPath();
    ctx.moveTo(-11 * s, 2 * s);
    ctx.lineTo(-17 * s, -4 * s);
    ctx.lineTo(-9 * s, -2 * s);
    ctx.closePath();
    ctx.fill();

    // Orange plastic bill
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.ellipse(15.5 * s, -6.5 * s, 5 * s, 2.6 * s, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Wing detail & glossy eye
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.arc(-1 * s, 5.5 * s, 6.5 * s, 0.3, Math.PI - 0.3);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(9.5 * s, -9 * s, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'robot') {
    const fill = hitFlash > 0 ? '#FFFFFF' : color;
    // Base
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-12 * s, 14 * s, 24 * s, 5 * s, 2 * s);
    ctx.fill();

    // Legs
    ctx.fillStyle = '#0369A1';
    ctx.fillRect(-8 * s, 5 * s, 5.5 * s, 10 * s);
    ctx.fillRect(2.5 * s, 5 * s, 5.5 * s, 10 * s);

    // Square tin/plastic torso
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-11 * s, -8 * s, 22 * s, 14 * s, 3 * s);
    ctx.fill();

    // Chest red gauge panel
    ctx.fillStyle = accentColor;
    ctx.fillRect(-6 * s, -4 * s, 12 * s, 5.5 * s);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-3.5 * s, -2.5 * s, 3 * s, 2.5 * s);
    ctx.fillRect(1 * s, -2.5 * s, 3 * s, 2.5 * s);

    // Square robot head
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-7.5 * s, -19 * s, 15 * s, 10 * s, 2.5 * s);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-4.5 * s, -15.5 * s, 3 * s, 2.6 * s);
    ctx.fillRect(1.5 * s, -15.5 * s, 3 * s, 2.6 * s);

    // Antenna
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(0, -19 * s);
    ctx.lineTo(0, -24.5 * s);
    ctx.stroke();
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(0, -25.5 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cap') {
    const r = 13.5 * s;
    // Crimped metallic soda bottle cap
    ctx.fillStyle = 'rgba(20, 10, 4, 0.32)';
    ctx.beginPath();
    ctx.arc(2 * s, 3 * s, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : '#E2E8F0';
    ctx.beginPath();
    const teeth = 16;
    for (let i = 0; i < teeth * 2; i++) {
      const rr = i % 2 === 0 ? r * 1.08 : r * 0.92;
      const a = (i * Math.PI) / teeth;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'bell') {
    // Shiny hanging brass shop/temple bell (+1 pellet bonus!)
    const fill = hitFlash > 0 ? '#FFFFFF' : color;
    const bellGrad = ctx.createLinearGradient(-12 * s, -12 * s, 14 * s, 14 * s);
    bellGrad.addColorStop(0, '#FEF08A');
    bellGrad.addColorStop(0.45, fill);
    bellGrad.addColorStop(1, '#92400E');

    // Brass hanging ring
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.arc(0, -15 * s, 4 * s, 0, Math.PI * 2);
    ctx.stroke();

    // Bell dome
    ctx.fillStyle = bellGrad;
    ctx.beginPath();
    ctx.moveTo(-15 * s, 11 * s);
    ctx.quadraticCurveTo(-11 * s, 2 * s, -10 * s, -6 * s);
    ctx.arc(0, -6 * s, 10 * s, Math.PI, 0);
    ctx.quadraticCurveTo(11 * s, 2 * s, 15 * s, 11 * s);
    ctx.closePath();
    ctx.fill();

    // Bell rim highlight
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(-13 * s, 9 * s);
    ctx.lineTo(13 * s, 9 * s);
    ctx.stroke();

    // Clapper ball
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.arc(0, 14 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawAirRifle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sightX: number,
  sightY: number,
  recoil: number,
  reloadProgress: number,
  muzzleFlash: number
) {
  const anchorX = width * 0.78;
  const anchorY = height + 26;

  const dx = sightX - anchorX;
  const dy = sightY - anchorY;
  const baseAngle = Math.atan2(dy, dx);
  const clampedAngle = Math.max(-Math.PI * 0.85, Math.min(-Math.PI * 0.18, baseAngle));

  // Break-barrel reload dips the muzzle slightly then snaps back up
  const reloadDip = Math.sin(reloadProgress * Math.PI) * 0.24;
  const recoilKick = recoil * 22;
  const angle = clampedAngle + reloadDip;

  const scale = Math.max(0.72, Math.min(1.18, width / 960));

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(angle);
  ctx.translate(-recoilKick, 0);

  // Warm walnut wooden stock
  const stockGrad = ctx.createLinearGradient(0, -14 * scale, 0, 18 * scale);
  stockGrad.addColorStop(0, '#9A5A2E');
  stockGrad.addColorStop(0.5, '#6E3B1B');
  stockGrad.addColorStop(1, '#3D1E0C');
  ctx.fillStyle = stockGrad;
  ctx.beginPath();
  ctx.roundRect(-24 * scale, -14 * scale, 140 * scale, 28 * scale, 10 * scale);
  ctx.fill();
  ctx.strokeStyle = '#2B1407';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brass trigger guard & receiver ring
  ctx.fillStyle = '#D97706';
  ctx.fillRect(98 * scale, -12 * scale, 12 * scale, 24 * scale);

  // Blued-steel break barrel extending toward the board
  const barrelGrad = ctx.createLinearGradient(0, -7 * scale, 0, 7 * scale);
  barrelGrad.addColorStop(0, '#64748B');
  barrelGrad.addColorStop(0.4, '#1E293B');
  barrelGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = barrelGrad;
  ctx.beginPath();
  ctx.roundRect(108 * scale, -6.5 * scale, 132 * scale, 13 * scale, 3 * scale);
  ctx.fill();

  // Rear iron sight notch
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(118 * scale, -10.5 * scale, 8 * scale, 5 * scale);

  // Front brass bead sight post at muzzle tip
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(230 * scale, -11 * scale, 4.5 * scale, 5.5 * scale);

  // Quick air-puff muzzle flash when firing a lead pellet
  if (muzzleFlash > 0.02) {
    const mr = (14 + (1 - muzzleFlash) * 26) * scale;
    const puff = ctx.createRadialGradient(
      244 * scale,
      0,
      2,
      244 * scale,
      0,
      mr
    );
    puff.addColorStop(0, `rgba(254, 249, 195, ${muzzleFlash * 0.85})`);
    puff.addColorStop(0.5, `rgba(226, 232, 240, ${muzzleFlash * 0.45})`);
    puff.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(244 * scale, 0, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawIronSightReticle(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  steadyRatio: number,
  reloading: boolean
) {
  ctx.save();
  ctx.translate(sx, sy);

  const ringR = 24 - steadyRatio * 8;
  const ringColor = reloading
    ? 'rgba(248, 113, 113, 0.78)'
    : steadyRatio > 0.7
      ? 'rgba(250, 204, 21, 0.95)'
      : 'rgba(255, 251, 235, 0.88)';

  // Outer brass hood ring
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Fine iron-sight ticks
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 1.8;
  const gap = 6;
  const len = ringR + 6;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(-gap, 0);
  ctx.moveTo(gap, 0);
  ctx.lineTo(len, 0);
  ctx.moveTo(0, -len);
  ctx.lineTo(0, -gap);
  ctx.moveTo(0, gap);
  ctx.lineTo(0, len);
  ctx.stroke();

  // Center bright brass bead showing exact pellet impact point
  ctx.fillStyle = reloading ? '#F87171' : '#FACC15';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderMelaFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: MelaRenderData
): BoardRect {
  const rect = getBoardRect(width, height);

  ctx.save();
  ctx.translate(data.shakeX, data.shakeY);

  // 1. Evening town twilight backdrop + overhead festive bunting
  drawTwilightBackdrop(ctx, width, height, data.time);

  // 2. Tripod easel & weathered plywood board with warm fairy bulbs
  drawWoodenBoard(ctx, rect, data.board, data.time, height);

  // 3. Optional rotating wooden Spinner Wheel
  if (data.board.hasSpinnerWheel) {
    const centerNormY =
      data.board.wheelCenterY ??
      (data.board.layoutKind === 'grand_mela' ? 0.46 : 0.48);
    const orbitNormR =
      data.board.wheelOrbitR ??
      (data.board.layoutKind === 'grand_mela' ? 0.22 : 0.24);
    drawSpinnerWheel(ctx, rect, data.wheelAngle, centerNormY, orbitNormR);
  }

  // 4. Narrow nailed wooden ledges for standing plastic toys
  drawWoodenShelves(ctx, rect, data.targets);

  // 5. Embedded lead-pellet craters in the plywood board
  for (const hole of data.pelletHoles) {
    const hx = rect.x + hole.bx * rect.w;
    const hy = rect.y + hole.by * rect.h;
    ctx.fillStyle = hole.isHit
      ? 'rgba(41, 21, 9, 0.55)'
      : 'rgba(28, 14, 6, 0.85)';
    ctx.beginPath();
    ctx.arc(hx, hy, (hole.isHit ? 2.4 : 3.2) * rect.scale, 0, Math.PI * 2);
    ctx.fill();

    if (!hole.isHit) {
      ctx.strokeStyle = 'rgba(234, 197, 150, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hx, hy, 4.4 * rect.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 6. Twine strings from brass nails down to pendulum targets
  for (const t of data.targets) {
    if (t.popped || t.motion !== 'pendulum') continue;
    const anchorX = rect.x + t.bx * rect.w;
    const anchorY = rect.y + Math.max(0.03, t.by - 0.11) * rect.h;
    const tx = rect.x + t.x * rect.w;
    const ty = rect.y + t.y * rect.h - t.radius * rect.scale * 0.8;

    ctx.strokeStyle = 'rgba(245, 232, 200, 0.65)';
    ctx.lineWidth = 1.4 * rect.scale;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    // Small nail head at top of twine
    ctx.fillStyle = '#D6D3D1';
    ctx.beginPath();
    ctx.arc(anchorX, anchorY, 2.4 * rect.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Live targets on the board (balloons, soldiers, ducks, robots, caps, bells)
  for (const t of data.targets) {
    if (t.popped) continue;
    const tx = rect.x + t.x * rect.w;
    const ty = rect.y + t.y * rect.h;

    ctx.save();
    ctx.translate(tx, ty);
    if (t.motion === 'pendulum') {
      const swayTilt = (t.x - t.bx) * 2.4;
      ctx.rotate(-swayTilt);
    }
    drawTargetSprite(
      ctx,
      t.kind,
      t.color,
      t.accentColor,
      rect.scale,
      t.hitFlash
    );
    ctx.restore();
  }

  // 8. Knocked-off tumbling plastic toys & caps falling off the shelves!
  for (const ft of data.fallingToys) {
    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.rotate(ft.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.6));
    drawTargetSprite(ctx, ft.kind, ft.color, ft.accentColor, ft.scale, 0);
    ctx.restore();
  }

  // 9. Particles (latex pop shreds, wood splinters, brass sparks, festive confetti)
  for (const p of data.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.kind === 'latex' || p.kind === 'confetti') {
      ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
    } else if (p.kind === 'wood') {
      ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Floating callouts ("POP!", "SOLDIER DOWN!", "+₹3 GOLD!", "+1 PELLET!")
  for (const c of data.callouts) {
    const alpha = Math.min(1, (c.life / c.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round(14 * c.scale * rect.scale)}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }

  ctx.restore();

  // 11. First-person walnut-stock air rifle (not affected by board shake)
  drawAirRifle(
    ctx,
    width,
    height,
    data.sightX,
    data.sightY,
    data.recoil,
    data.reloadProgress,
    data.muzzleFlash
  );

  // 12. Brass iron-sight reticle during active play
  if (data.showSight && !data.isPreview) {
    drawIronSightReticle(
      ctx,
      data.sightX,
      data.sightY,
      data.steadyRatio,
      data.reloadProgress > 0.05
    );
  }

  return rect;
}
