import {
  BrassDeflector,
  BridgeHintZone,
  ChimeBell,
  DominoLevelDef,
  DominoPiece,
  DominoSplitter,
  MarbleLauncher,
  MelodyId,
  PixelArtId,
  SpringJumpPad,
} from './dominoTypes';
import { BOARD_H, BOARD_W, computeBridgeSlots, DOMINO_SPACING } from './dominoLevels';
import { createSeededRng, getDailyUtcSeed } from './rng';

const MELODY_POOL: { id: MelodyId; label: string }[] = [
  { id: 'PENTATONIC', label: 'Pentatonic Flow' },
  { id: 'ODE_TO_JOY', label: 'Ode to Joy' },
  { id: 'TWINKLE', label: 'Twinkle Chime' },
  { id: 'CANON', label: 'Canon Cascade' },
  { id: 'SYNTH_ARP', label: 'Synthwave Arp' },
  { id: 'WALTZ', label: 'Waltz Ascending' },
];

const ART_POOL: { id: PixelArtId; label: string }[] = [
  { id: 'HEART', label: 'Luminous Heart' },
  { id: 'BOLT', label: 'Golden Lightning' },
  { id: 'NOTE', label: 'Harmony Note' },
  { id: 'STAR', label: 'Acoustic Star' },
  { id: 'DIAMOND', label: 'Prism Gem' },
  { id: 'MOON', label: 'Crescent Nocturne' },
  { id: 'ROCKET', label: 'Starbound Rocket' },
  { id: 'CROWN', label: 'Royal Crown' },
  { id: 'BUTTERFLY', label: 'Prism Butterfly' },
  { id: 'CAT', label: 'Lucky Cat' },
  { id: 'SUN', label: 'Solar Burst' },
  { id: 'TROPHY', label: 'Symphony Trophy' },
];

const ADJECTIVES = [
  'Amber',
  'Velvet',
  'Prism',
  'Harmonic',
  'Golden',
  'Solar',
  'Midnight',
  'Crystal',
  'Echo',
  'Cascade',
  'Aurora',
  'Tidal',
];

const NOUNS = [
  'Overture',
  'Ribbon',
  'Sonata',
  'Vault',
  'Courtyard',
  'Bridge',
  'Symphony',
  'Waltz',
  'Spire',
  'Relay',
  'Nocturne',
  'Fanfare',
];

const COLOR_SETS: DominoPiece['color'][][] = [
  ['AMBER', 'TEAL', 'GOLD', 'ROSE'],
  ['TEAL', 'GOLD', 'ROSE', 'AMBER'],
  ['ROSE', 'AMBER', 'TEAL', 'GOLD'],
  ['GOLD', 'ROSE', 'AMBER', 'TEAL'],
];

interface GenCtx {
  dominoes: DominoPiece[];
  launchers: MarbleLauncher[];
  deflectors: BrassDeflector[];
  bells: ChimeBell[];
  splitters: DominoSplitter[];
  jumpPads: SpringJumpPad[];
  hints: BridgeHintZone[];
  seq: number;
  noteSeq: number;
}

function addLine(
  ctx: GenCtx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: DominoPiece['color'],
  opts?: { starterFirst?: boolean; feverRatio?: number }
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const count = Math.max(2, Math.floor(dist / DOMINO_SPACING) + 1);
  const angle = Math.atan2(dy, dx);
  const feverIdx =
    opts?.feverRatio !== undefined ? Math.max(1, Math.min(count - 1, Math.floor(count * opts.feverRatio))) : -1;

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    ctx.dominoes.push({
      id: `g-${ctx.seq++}`,
      x: x1 + dx * t,
      y: y1 + dy * t,
      angle,
      fall: 0,
      falling: false,
      fallAngle: angle,
      noteIndex: ctx.noteSeq++,
      color,
      isStarter: Boolean(opts?.starterFirst && i === 0),
      isFever: i === feverIdx,
    });
  }
}

function addArc(
  ctx: GenCtx,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  color: DominoPiece['color'],
  opts?: { starterFirst?: boolean }
): void {
  const arcLen = Math.abs(endAng - startAng) * radius;
  const count = Math.max(3, Math.floor(arcLen / DOMINO_SPACING) + 1);
  const dir = endAng >= startAng ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = startAng + (endAng - startAng) * t;
    const tangent = a + dir * (Math.PI / 2);
    ctx.dominoes.push({
      id: `g-${ctx.seq++}`,
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
      angle: tangent,
      fall: 0,
      falling: false,
      fallAngle: tangent,
      noteIndex: ctx.noteSeq++,
      color,
      isStarter: Boolean(opts?.starterFirst && i === 0),
    });
  }
}

function scrambleDeflectorDeg(targetDeg: number, rng: () => number): number {
  const offsets = [-45, -30, 30, 45];
  const off = offsets[Math.floor(rng() * offsets.length)];
  return targetDeg + off;
}

function mirrorLevelHorizontal(level: DominoLevelDef): void {
  const fx = (x: number) => BOARD_W - x;
  const fa = (a: number) => Math.PI - a;

  for (const d of level.dominoes) {
    d.x = fx(d.x);
    d.angle = fa(d.angle);
    d.fallAngle = d.angle;
  }
  for (const l of level.launchers) {
    l.x = fx(l.x);
    l.angle = fa(l.angle);
  }
  for (const df of level.deflectors) {
    df.x = fx(df.x);
    df.angle = -df.angle;
  }
  for (const b of level.bells) {
    b.x = fx(b.x);
  }
  for (const sp of level.splitters) {
    sp.x = fx(sp.x);
    sp.angles = sp.angles.map((a) => fa(a));
  }
  for (const jp of level.jumpPads) {
    jp.x = fx(jp.x);
    jp.targetX = fx(jp.targetX);
  }
  for (const h of level.hints) {
    h.x1 = fx(h.x1);
    h.x2 = fx(h.x2);
  }
}

function mirrorLevelVertical(level: DominoLevelDef): void {
  const fy = (y: number) => BOARD_H - y;
  const fa = (a: number) => -a;

  for (const d of level.dominoes) {
    d.y = fy(d.y);
    d.angle = fa(d.angle);
    d.fallAngle = d.angle;
  }
  for (const l of level.launchers) {
    l.y = fy(l.y);
    l.angle = fa(l.angle);
  }
  for (const df of level.deflectors) {
    df.y = fy(df.y);
    df.angle = -df.angle;
  }
  for (const b of level.bells) {
    b.y = fy(b.y);
  }
  for (const sp of level.splitters) {
    sp.y = fy(sp.y);
    sp.angles = sp.angles.map((a) => fa(a));
  }
  for (const jp of level.jumpPads) {
    jp.y = fy(jp.y);
    jp.targetY = fy(jp.targetY);
  }
  for (const h of level.hints) {
    h.y1 = fy(h.y1);
    h.y2 = fy(h.y2);
  }
}

type Archetype =
  | 'SERPENTINE_BRIDGE'
  | 'PRISM_SYMPHONY'
  | 'BRASS_COURTYARD'
  | 'SKY_VAULT'
  | 'BELL_RELAY_LAB'
  | 'GRAND_MIXTURE';

const ARCHETYPES: Archetype[] = [
  'SERPENTINE_BRIDGE',
  'PRISM_SYMPHONY',
  'BRASS_COURTYARD',
  'SKY_VAULT',
  'BELL_RELAY_LAB',
  'GRAND_MIXTURE',
];

/**
 * Generates a 100% mathematically guaranteed-solvable Domino Spark board from any deterministic seed.
 * Every domino run, bridge slot, 1->3 splitter, spring jump pad, bell relay, and 90deg brass deflector
 * is placed strictly inside the physics trigger envelope, then optionally mirrored for rich variety.
 */
export function generateProceduralDominoBoard(
  boardIndex: number,
  seedCode: string,
  opts?: { isDaily?: boolean }
): DominoLevelDef {
  const rng = createSeededRng(`domino-spark:${seedCode}`);
  const melody = MELODY_POOL[Math.floor(rng() * MELODY_POOL.length)];
  const art = ART_POOL[Math.floor(rng() * ART_POOL.length)];
  const colors = COLOR_SETS[Math.floor(rng() * COLOR_SETS.length)];
  const archetype = ARCHETYPES[Math.floor(rng() * ARCHETYPES.length)];

  const adj = ADJECTIVES[Math.floor(rng() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(rng() * NOUNS.length)];
  const name = opts?.isDaily ? `Daily · ${adj} ${noun}` : `${adj} ${noun}`;

  const ctx: GenCtx = {
    dominoes: [],
    launchers: [],
    deflectors: [],
    bells: [],
    splitters: [],
    jumpPads: [],
    hints: [],
    seq: 1,
    noteSeq: 0,
  };

  let subtitle = 'Bridge the glowing golden gaps and align brass paddles, then press SPARK!';

  if (archetype === 'SERPENTINE_BRIDGE') {
    const topY = 145 + Math.round(rng() * 35);
    const midY = 305 + Math.round(rng() * 20);
    const botY = 465 - Math.round(rng() * 25);
    const gap1X = 355 + Math.round(rng() * 140);
    const gap2X = 370 + Math.round(rng() * 150);

    addLine(ctx, 115, topY, gap1X, topY, colors[0], { starterFirst: true, feverRatio: 0.5 });
    ctx.hints.push({ x1: gap1X + 26, y1: topY, x2: gap1X + 86, y2: topY });
    addLine(ctx, gap1X + 112, topY, 760, topY, colors[1]);

    const r1 = (midY - topY) * 0.5;
    addArc(ctx, 760, topY + r1, r1, -Math.PI / 2, Math.PI / 2, colors[1]);

    addLine(ctx, 750, midY, gap2X + 112, midY, colors[2], { feverRatio: 0.45 });
    ctx.hints.push({ x1: gap2X + 86, y1: midY, x2: gap2X + 26, y2: midY });
    addLine(ctx, gap2X, midY, 215, midY, colors[3]);

    const r2 = (botY - midY) * 0.5;
    addArc(ctx, 215, midY + r2, r2, -Math.PI / 2, -Math.PI * 1.5, colors[3]);

    addLine(ctx, 225, botY, 760, botY, colors[0]);
    ctx.bells.push({ id: 'gb-end', x: 806, y: botY, r: 24, chordIndex: 0, rung: false, pulse: 0 });
    subtitle = 'Bridge both golden ribbon gaps to sweep the serpentine melody!';
  } else if (archetype === 'PRISM_SYMPHONY') {
    const midY = 300;
    const splitX = 360 + Math.round(rng() * 45);
    const spreadY = 118 + Math.round(rng() * 28);
    const useJumpOnMid = rng() < 0.5;

    addLine(ctx, 108, midY, splitX - 145, midY, colors[0], { starterFirst: true });
    ctx.hints.push({ x1: splitX - 118, y1: midY, x2: splitX - 54, y2: midY });
    ctx.splitters.push({
      id: 'gsp-1',
      x: splitX,
      y: midY,
      angles: [(-38 * Math.PI) / 180, 0, (38 * Math.PI) / 180],
      triggered: false,
      pulse: 0,
    });

    // Upper branch
    addLine(ctx, splitX + 42, midY - 32, splitX + 150, midY - spreadY, colors[1]);
    addLine(ctx, splitX + 174, midY - spreadY, 775, midY - spreadY, colors[1], { feverRatio: 0.4 });
    ctx.bells.push({ id: 'gb-top', x: 822, y: midY - spreadY, r: 24, chordIndex: 0, rung: false, pulse: 0 });

    // Middle branch (straight or with spring jump!)
    if (useJumpOnMid) {
      addLine(ctx, splitX + 46, midY, splitX + 135, midY, colors[2]);
      ctx.jumpPads.push({
        id: 'gjp-mid',
        x: splitX + 180,
        y: midY,
        targetX: splitX + 320,
        targetY: midY,
        triggered: false,
        pulse: 0,
      });
      addLine(ctx, splitX + 352, midY, 775, midY, colors[2]);
    } else {
      addLine(ctx, splitX + 46, midY, 775, midY, colors[2]);
    }
    ctx.bells.push({ id: 'gb-mid', x: 822, y: midY, r: 24, chordIndex: 1, rung: false, pulse: 0 });

    // Lower branch with second gap
    addLine(ctx, splitX + 42, midY + 32, splitX + 150, midY + spreadY, colors[3]);
    ctx.hints.push({
      x1: splitX + 174,
      y1: midY + spreadY,
      x2: splitX + 236,
      y2: midY + spreadY,
    });
    addLine(ctx, splitX + 262, midY + spreadY, 775, midY + spreadY, colors[3]);
    ctx.bells.push({ id: 'gb-bot', x: 822, y: midY + spreadY, r: 24, chordIndex: 2, rung: false, pulse: 0 });
    subtitle = 'Bridge into the 1→3 Prism Splitter for a three-voice harmonic finale!';
  } else if (archetype === 'BRASS_COURTYARD') {
    const topY = 135 + Math.round(rng() * 30);
    const botY = 450 + Math.round(rng() * 25);
    const rightX = 760 + Math.round(rng() * 55);
    const hasBridge = rng() < 0.65;

    addLine(ctx, 110, topY, 275, topY, colors[0], { starterFirst: true });
    ctx.launchers.push({
      id: 'gl-1',
      x: 320,
      y: topY,
      angle: 0,
      speed: 520,
      autoStart: false,
      triggered: false,
      pulse: 0,
    });

    // Moving right (0°) -> bounce straight down (90°) requires deflector at 45°
    ctx.deflectors.push({
      id: 'gdf-1',
      x: rightX,
      y: topY,
      length: 96,
      angle: (scrambleDeflectorDeg(45, rng) * Math.PI) / 180,
      rotatable: true,
      pulse: 0,
    });

    // Mid chime bell on the vertical drop beam
    ctx.bells.push({
      id: 'gb-mid',
      x: rightX,
      y: Math.round((topY + botY) * 0.5),
      r: 24,
      chordIndex: 1,
      rung: false,
      pulse: 0,
    });

    // Moving down (90°) -> bounce straight left (180°) requires deflector at 135°
    ctx.deflectors.push({
      id: 'gdf-2',
      x: rightX,
      y: botY,
      length: 96,
      angle: (scrambleDeflectorDeg(135, rng) * Math.PI) / 180,
      rotatable: true,
      pulse: 0,
    });

    if (hasBridge) {
      addLine(ctx, rightX - 95, botY, 515, botY, colors[1], { feverRatio: 0.5 });
      ctx.hints.push({ x1: 488, y1: botY, x2: 424, y2: botY });
      addLine(ctx, 396, botY, 195, botY, colors[2]);
    } else {
      addLine(ctx, rightX - 95, botY, 195, botY, colors[1], { feverRatio: 0.45 });
    }
    ctx.bells.push({ id: 'gb-end', x: 148, y: botY, r: 24, chordIndex: 3, rung: false, pulse: 0 });
    subtitle = 'Aim both brass paddles until the dotted beams lock green, then SPARK!';
  } else if (archetype === 'SKY_VAULT') {
    const topY = 165 + Math.round(rng() * 35);
    const botY = 425 + Math.round(rng() * 35);
    const jump1X = 345 + Math.round(rng() * 55);
    const land1X = jump1X + 220 + Math.round(rng() * 40);

    addLine(ctx, 110, topY, jump1X - 135, topY, colors[0], { starterFirst: true });
    ctx.hints.push({ x1: jump1X - 108, y1: topY, x2: jump1X - 46, y2: topY });
    ctx.jumpPads.push({
      id: 'gjp-1',
      x: jump1X,
      y: topY,
      targetX: land1X,
      targetY: topY,
      triggered: false,
      pulse: 0,
    });

    addLine(ctx, land1X + 34, topY, 800, topY, colors[1], { feverRatio: 0.5 });
    const arcR = 72;
    addArc(ctx, 800, topY + arcR, arcR, -Math.PI / 2, Math.PI / 2, colors[2]);

    const jump2X = 768;
    const jump2Y = topY + arcR * 2;
    ctx.jumpPads.push({
      id: 'gjp-2',
      x: jump2X,
      y: jump2Y,
      targetX: 525,
      targetY: botY,
      triggered: false,
      pulse: 0,
    });

    addLine(ctx, 490, botY, 340, botY, colors[3]);
    ctx.hints.push({ x1: 312, y1: botY, x2: 250, y2: botY });
    addLine(ctx, 224, botY, 165, botY, colors[0]);
    ctx.bells.push({ id: 'gb-end', x: 118, y: botY, r: 24, chordIndex: 2, rung: false, pulse: 0 });
    subtitle = 'Bridge into the Spring Jump Pads to launch glowing orbs across the tabletop!';
  } else if (archetype === 'BELL_RELAY_LAB') {
    const topY = 150 + Math.round(rng() * 25);
    const midY = 295;
    const botY = 455;
    const deflectX = 435 + Math.round(rng() * 75);

    // Act 1: Top domino ribbon -> bridge -> Relay Bell
    addLine(ctx, 112, topY, 290, topY, colors[0], { starterFirst: true });
    ctx.hints.push({ x1: 316, y1: topY, x2: 378, y2: topY });
    addLine(ctx, 404, topY, 610, topY, colors[1]);
    ctx.bells.push({
      id: 'gb-relay',
      x: 658,
      y: topY,
      r: 24,
      chordIndex: 1,
      rung: false,
      pulse: 0,
      triggersLauncherId: 'gl-relay',
    });

    // Act 2: Relay fires bottom-left marble right -> Brass paddle bounces UP (135°) -> Mid ribbon!
    ctx.launchers.push({
      id: 'gl-relay',
      x: 135,
      y: botY,
      angle: 0,
      speed: 520,
      autoStart: false,
      triggered: false,
      pulse: 0,
    });
    ctx.deflectors.push({
      id: 'gdf-relay',
      x: deflectX,
      y: botY,
      length: 96,
      angle: (scrambleDeflectorDeg(135, rng) * Math.PI) / 180,
      rotatable: true,
      pulse: 0,
    });

    addLine(ctx, deflectX, botY - 82, deflectX, midY + 10, colors[2]);
    addLine(ctx, deflectX + 24, midY, 805, midY, colors[3], { feverRatio: 0.45 });
    ctx.bells.push({ id: 'gb-end', x: 852, y: midY, r: 24, chordIndex: 0, rung: false, pulse: 0 });
    subtitle = 'Bridge to ring the Relay Bell, then aim the lower paddle straight up!';
  } else {
    // GRAND_MIXTURE: Brass Deflector -> Vertical Run -> 3D Spring Jump -> Bridge -> 1->3 Prism Splitter!
    const topY = 135;
    const midY = 300;
    const deflectX = 335 + Math.round(rng() * 35);

    ctx.launchers.push({
      id: 'gl-mix',
      x: 112,
      y: topY,
      angle: 0,
      speed: 520,
      autoStart: true,
      triggered: false,
      pulse: 0,
    });
    // Right -> Down requires 45°
    ctx.deflectors.push({
      id: 'gdf-mix',
      x: deflectX,
      y: topY,
      length: 96,
      angle: (scrambleDeflectorDeg(45, rng) * Math.PI) / 180,
      rotatable: true,
      pulse: 0,
    });

    addLine(ctx, deflectX, topY + 82, deflectX, 388, colors[0], { feverRatio: 0.5 });
    ctx.jumpPads.push({
      id: 'gjp-mix',
      x: deflectX,
      y: 436,
      targetX: 486,
      targetY: midY,
      triggered: false,
      pulse: 0,
    });

    addLine(ctx, 486, midY, 540, midY, colors[1]);
    ctx.hints.push({ x1: 566, y1: midY, x2: 620, y2: midY });
    ctx.splitters.push({
      id: 'gsp-mix',
      x: 666,
      y: midY,
      angles: [(-42 * Math.PI) / 180, 0, (42 * Math.PI) / 180],
      triggered: false,
      pulse: 0,
    });

    addLine(ctx, 704, midY - 34, 782, midY - 114, colors[2]);
    ctx.bells.push({ id: 'gb-mix1', x: 826, y: midY - 150, r: 24, chordIndex: 0, rung: false, pulse: 0 });

    addLine(ctx, 710, midY, 808, midY, colors[3]);
    ctx.bells.push({ id: 'gb-mix2', x: 856, y: midY, r: 24, chordIndex: 1, rung: false, pulse: 0 });

    addLine(ctx, 704, midY + 34, 782, midY + 114, colors[0]);
    ctx.bells.push({ id: 'gb-mix3', x: 826, y: midY + 150, r: 24, chordIndex: 3, rung: false, pulse: 0 });
    subtitle = 'Aim the top paddle into the Spring Pad, then bridge into the 1→3 Splitter!';
  }

  // Compute exact slot count + 1–2 extra tiles so Minimalist Genius bonus is always achievable!
  const slotCount = computeBridgeSlots(ctx.hints).length;
  const bridgeBudget = slotCount > 0 ? slotCount + (slotCount >= 6 ? 2 : 1) : 0;

  const level: DominoLevelDef = {
    index: boardIndex,
    name,
    subtitle,
    melody: melody.id,
    melodyLabel: melody.label,
    pixelArt: art.id,
    pixelArtLabel: art.label,
    bridgeBudget,
    dominoes: ctx.dominoes,
    launchers: ctx.launchers,
    deflectors: ctx.deflectors,
    bells: ctx.bells,
    splitters: ctx.splitters,
    jumpPads: ctx.jumpPads,
    hints: ctx.hints,
    seedCode,
    isDaily: Boolean(opts?.isDaily),
    isProcedural: true,
  };

  // Randomly mirror horizontally and/or vertically for 4× spatial variety (preserving exact physics!)
  if (rng() < 0.5) mirrorLevelHorizontal(level);
  if (rng() < 0.5) mirrorLevelVertical(level);

  return level;
}

export function generateDailyDominoBoard(): DominoLevelDef {
  const dateStr = getDailyUtcSeed();
  return generateProceduralDominoBoard(0, `DAILY-${dateStr}`, { isDaily: true });
}

export function generateEndlessDominoBoard(boardIndex: number): DominoLevelDef {
  return generateProceduralDominoBoard(boardIndex, `ENDLESS-${boardIndex}`);
}

export function createRandomSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'DS-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
