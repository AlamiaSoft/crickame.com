import { SliceUgcData } from './arcadeUgc';
import { soundEngine } from './audio';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { BladeSkin, DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface SliceHudSnapshot {
  score: number;
  round: number;
  totalDailyRounds: number;
  streak: number;
  perfects: number;
  lives: number;
  maxLives: number;
  targetPct: number;
  targetGrams: number;
  cutsRequired: number;
  cutsMade: number;
  laserGuides: number;
  laserActive: boolean;
  lastErrorPct: number | null;
  lastGrade: 'perfect' | 'sharp' | 'close' | 'miss' | null;
  duelBeatNotified: boolean;
}

interface SliceEngineCallbacks {
  onHudUpdate: (hud: SliceHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Vec2 {
  x: number;
  y: number;
}

interface SubPoly {
  verts: Vec2[];
  fill: string;
  stroke?: string;
}

interface PieceDecor {
  x: number;
  y: number;
  r: number;
  color: string;
}

interface SlicePiece {
  parts: SubPoly[];
  decor: PieceDecor[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  area: number;
  pct: number;
}

interface CutFlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ResultBanner {
  title: string;
  subtitle: string;
  color: string;
  emoji: string;
  life: number;
  maxLife: number;
}

interface RoundConfig {
  round: number;
  objectName: string;
  objectEmoji: string;
  totalGrams: number;
  targetPct: number;
  cutsRequired: number;
  rotSpeed: number;
  wobbleAmp: number;
  pieces: SlicePiece[];
  totalArea: number;
}

export const TOTAL_SLICE_DAILY_ROUNDS = 8;

const BLADE_VISUALS: Record<BladeSkin, { trail: string; glow: string; spark: string; label: string }> = {
  chef: { trail: '#F8FAFC', glow: '#38BDF8', spark: '#FDE047', label: 'Chef Steel' },
  katana: { trail: '#E0F2FE', glow: '#22D3EE', spark: '#67E8F9', label: 'Neon Katana' },
  laser: { trail: '#FFE4E6', glow: '#FB7185', spark: '#FDA4AF', label: 'Plasma Laser' },
  wheel: { trail: '#FEF3C7', glow: '#F59E0B', spark: '#FBBF24', label: 'Pizza Wheel' },
};

function polygonArea(verts: Vec2[]): number {
  if (verts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

function partsArea(parts: SubPoly[]): number {
  let total = 0;
  for (const p of parts) {
    total += polygonArea(p.verts);
  }
  return total;
}

function clipConvexByHalfPlane(verts: Vec2[], a: Vec2, b: Vec2, keepLeft: boolean): Vec2[] {
  if (verts.length < 3) return [];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sign = keepLeft ? 1 : -1;
  const side = (p: Vec2) => ((p.x - a.x) * dy - (p.y - a.y) * dx) * sign;

  const out: Vec2[] = [];
  for (let i = 0; i < verts.length; i++) {
    const curr = verts[i];
    const prev = verts[(i + verts.length - 1) % verts.length];
    const currD = side(curr);
    const prevD = side(prev);
    const currIn = currD >= -1e-6;
    const prevIn = prevD >= -1e-6;

    if (currIn !== prevIn) {
      const denom = prevD - currD;
      const t = Math.abs(denom) > 1e-9 ? prevD / denom : 0.5;
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      });
    }
    if (currIn) {
      out.push(curr);
    }
  }
  return out.length >= 3 ? out : [];
}

function worldToLocal(p: Vec2, piece: SlicePiece): Vec2 {
  const dx = p.x - piece.x;
  const dy = p.y - piece.y;
  const c = Math.cos(-piece.angle);
  const s = Math.sin(-piece.angle);
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  };
}

function splitPieceAlongWorldLine(
  piece: SlicePiece,
  worldA: Vec2,
  worldB: Vec2,
  minArea: number
): [SlicePiece, SlicePiece] | null {
  const localA = worldToLocal(worldA, piece);
  const localB = worldToLocal(worldB, piece);
  const dx = localB.x - localA.x;
  const dy = localB.y - localA.y;

  const leftParts: SubPoly[] = [];
  const rightParts: SubPoly[] = [];

  for (const part of piece.parts) {
    const lv = clipConvexByHalfPlane(part.verts, localA, localB, true);
    if (lv.length >= 3 && polygonArea(lv) > 8) {
      leftParts.push({ verts: lv, fill: part.fill, stroke: part.stroke });
    }
    const rv = clipConvexByHalfPlane(part.verts, localA, localB, false);
    if (rv.length >= 3 && polygonArea(rv) > 8) {
      rightParts.push({ verts: rv, fill: part.fill, stroke: part.stroke });
    }
  }

  const areaL = partsArea(leftParts);
  const areaR = partsArea(rightParts);
  if (areaL < minArea || areaR < minArea) {
    return null;
  }

  const leftDecor: PieceDecor[] = [];
  const rightDecor: PieceDecor[] = [];
  for (const d of piece.decor) {
    const cross = (d.x - localA.x) * dy - (d.y - localA.y) * dx;
    if (cross >= 0) {
      leftDecor.push({ ...d });
    } else {
      rightDecor.push({ ...d });
    }
  }

  // World-space normal perpendicular to cut line (points toward left/right halves)
  const wdx = worldB.x - worldA.x;
  const wdy = worldB.y - worldA.y;
  const len = Math.hypot(wdx, wdy) || 1;
  // Local cross check: (x - ax)*dy - (y - ay)*dx >= 0 corresponds to rotated normal (+dy, -dx)
  const localNx = dy / Math.hypot(dx, dy);
  const localNy = -dx / Math.hypot(dx, dy);
  const cosA = Math.cos(piece.angle);
  const sinA = Math.sin(piece.angle);
  const worldNx = localNx * cosA - localNy * sinA;
  const worldNy = localNx * sinA + localNy * cosA;
  void len;

  const leftPiece: SlicePiece = {
    parts: leftParts,
    decor: leftDecor,
    x: piece.x + worldNx * 6,
    y: piece.y + worldNy * 6,
    vx: piece.vx + worldNx * 68,
    vy: piece.vy + worldNy * 42 - 18,
    angle: piece.angle,
    omega: piece.omega - 0.35,
    area: areaL,
    pct: piece.pct * (areaL / (areaL + areaR)),
  };

  const rightPiece: SlicePiece = {
    parts: rightParts,
    decor: rightDecor,
    x: piece.x - worldNx * 6,
    y: piece.y - worldNy * 6,
    vx: piece.vx - worldNx * 68,
    vy: piece.vy - worldNy * 42 - 18,
    angle: piece.angle,
    omega: piece.omega + 0.35,
    area: areaR,
    pct: piece.pct * (areaR / (areaL + areaR)),
  };

  return [leftPiece, rightPiece];
}

function makeRegularPolygon(radius: number, sides: number, offsetAngle = 0): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < sides; i++) {
    const a = offsetAngle + (i / sides) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return pts;
}

function makeConvexHull(points: Vec2[]): Vec2[] {
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  if (sorted.length <= 3) return sorted;
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Vec2[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Vec2[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

const SLICE_CATALOG_COUNT = 18;

function createObjectCatalog(idx: number, rng: () => number): {
  name: string;
  emoji: string;
  parts: SubPoly[];
  decor: PieceDecor[];
} {
  const kind = ((idx % SLICE_CATALOG_COUNT) + SLICE_CATALOG_COUNT) % SLICE_CATALOG_COUNT;

  if (kind === 0) {
    // Cheddar Cheese Wedge (slightly randomized taper)
    const wShift = (rng() - 0.5) * 18;
    const verts: Vec2[] = [
      { x: -116, y: 66 },
      { x: 118 + wShift, y: 66 },
      { x: 92 + wShift, y: -74 },
      { x: -64, y: -38 + (rng() - 0.5) * 14 },
    ];
    return {
      name: 'Cheddar Wedge',
      emoji: '🧀',
      parts: [{ verts: makeConvexHull(verts), fill: '#FBBF24', stroke: '#F59E0B' }],
      decor: [
        { x: -45, y: 24, r: 13, color: '#D97706' },
        { x: 25, y: 12, r: 17, color: '#D97706' },
        { x: 64, y: -22, r: 10, color: '#D97706' },
        { x: -8, y: -18, r: 9, color: '#D97706' },
      ],
    };
  }

  if (kind === 1) {
    // Gold Bullion Bar
    const topHalf = 86 + (rng() - 0.5) * 20;
    const verts: Vec2[] = [
      { x: -120, y: 52 },
      { x: 120, y: 52 },
      { x: topHalf, y: -52 },
      { x: -topHalf, y: -52 },
    ];
    return {
      name: 'Gold Ingot',
      emoji: '🪙',
      parts: [{ verts, fill: '#F59E0B', stroke: '#FEF08A' }],
      decor: [
        { x: -55, y: 0, r: 8, color: '#FEF08A' },
        { x: 0, y: 0, r: 10, color: '#FEF08A' },
        { x: 55, y: 0, r: 8, color: '#FEF08A' },
      ],
    };
  }

  if (kind === 2) {
    // Pepperoni Pizza (16-gon)
    const r = 98 + (rng() - 0.5) * 12;
    const verts = makeRegularPolygon(r, 16, Math.PI / 16);
    return {
      name: 'Pepperoni Pizza',
      emoji: '🍕',
      parts: [{ verts, fill: '#F59E0B', stroke: '#B45309' }],
      decor: [
        { x: -38, y: -32, r: 14, color: '#E11D48' },
        { x: 36, y: -28, r: 15, color: '#E11D48' },
        { x: 0, y: 6, r: 14, color: '#E11D48' },
        { x: -42, y: 36, r: 13, color: '#E11D48' },
        { x: 40, y: 34, r: 14, color: '#E11D48' },
        { x: 8, y: -58, r: 11, color: '#E11D48' },
      ],
    };
  }

  if (kind === 3) {
    // Layer Cake (2 non-overlapping stacked convex layers)
    const bottom: Vec2[] = [
      { x: -112, y: 68 },
      { x: 112, y: 68 },
      { x: 106, y: 2 },
      { x: -106, y: 2 },
    ];
    const top: Vec2[] = [
      { x: -82, y: 2 },
      { x: 82, y: 2 },
      { x: 74, y: -64 },
      { x: -74, y: -64 },
    ];
    return {
      name: 'Berry Layer Cake',
      emoji: '🍰',
      parts: [
        { verts: bottom, fill: '#F472B6', stroke: '#FBCFE8' },
        { verts: top, fill: '#FB7185', stroke: '#FFE4E6' },
      ],
      decor: [
        { x: -56, y: 36, r: 8, color: '#FEF08A' },
        { x: 0, y: 36, r: 8, color: '#38BDF8' },
        { x: 56, y: 36, r: 8, color: '#FEF08A' },
        { x: -30, y: -32, r: 9, color: '#E11D48' },
        { x: 30, y: -32, r: 9, color: '#E11D48' },
      ],
    };
  }

  if (kind === 4) {
    // Watermelon Half-Moon
    const verts: Vec2[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * (i / steps);
      verts.push({ x: Math.cos(a) * 116, y: Math.sin(a) * 108 - 32 });
    }
    return {
      name: 'Watermelon Slice',
      emoji: '🍉',
      parts: [{ verts, fill: '#FB7185', stroke: '#10B981' }],
      decor: [
        { x: -48, y: 4, r: 5.5, color: '#0F172A' },
        { x: -16, y: 22, r: 5.5, color: '#0F172A' },
        { x: 20, y: 20, r: 5.5, color: '#0F172A' },
        { x: 52, y: 2, r: 5.5, color: '#0F172A' },
        { x: 0, y: -4, r: 5.5, color: '#0F172A' },
      ],
    };
  }

  if (kind === 5) {
    // Asymmetric L-Block Bento (2 non-overlapping convex rectangles)
    const armW = 64 + Math.round(rng() * 24);
    const leftX = -96;
    const splitX = leftX + armW;
    const vertical: Vec2[] = [
      { x: leftX, y: 74 },
      { x: splitX, y: 74 },
      { x: splitX, y: -86 },
      { x: leftX, y: -86 },
    ];
    const foot: Vec2[] = [
      { x: splitX, y: 74 },
      { x: 108, y: 74 },
      { x: 108, y: 6 },
      { x: splitX, y: 6 },
    ];
    return {
      name: 'Bento L-Block',
      emoji: '🧈',
      parts: [
        { verts: vertical, fill: '#38BDF8', stroke: '#BAE6FD' },
        { verts: foot, fill: '#0EA5E9', stroke: '#BAE6FD' },
      ],
      decor: [
        { x: (leftX + splitX) * 0.5, y: -42, r: 9, color: '#E0F2FE' },
        { x: (leftX + splitX) * 0.5, y: 36, r: 9, color: '#E0F2FE' },
        { x: (splitX + 108) * 0.5, y: 40, r: 9, color: '#E0F2FE' },
      ],
    };
  }

  if (kind === 6) {
    // Procedural Skewed Crystal Shard
    const pts: Vec2[] = [];
    const sides = 5 + Math.floor(rng() * 3);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 84 + rng() * 36;
      pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * (rad * 0.92) });
    }
    return {
      name: 'Emerald Shard',
      emoji: '💎',
      parts: [{ verts: makeConvexHull(pts), fill: '#10B981', stroke: '#A7F3D0' }],
      decor: [
        { x: -16, y: -20, r: 12, color: '#6EE7B7' },
        { x: 24, y: 20, r: 9, color: '#6EE7B7' },
      ],
    };
  }

  if (kind === 7) {
    // Asymmetric Pastry T-Block
    const cap: Vec2[] = [
      { x: -108, y: -14 },
      { x: 108, y: -14 },
      { x: 96, y: -74 },
      { x: -96, y: -74 },
    ];
    const stem: Vec2[] = [
      { x: -42, y: 76 },
      { x: 54, y: 76 },
      { x: 46, y: -14 },
      { x: -38, y: -14 },
    ];
    return {
      name: 'Crown Tart',
      emoji: '🥧',
      parts: [
        { verts: cap, fill: '#A855F7', stroke: '#E9D5FF' },
        { verts: stem, fill: '#9333EA', stroke: '#E9D5FF' },
      ],
      decor: [
        { x: -58, y: -44, r: 8, color: '#FDE047' },
        { x: 0, y: -44, r: 10, color: '#FDE047' },
        { x: 58, y: -44, r: 8, color: '#FDE047' },
        { x: 6, y: 32, r: 10, color: '#FDE047' },
      ],
    };
  }

  if (kind === 8) {
    // Double Cheeseburger (3 stacked non-overlapping convex layers)
    const topBun: Vec2[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      topBun.push({ x: Math.cos(a) * 102, y: -18 + Math.sin(a) * 58 });
    }
    const patty: Vec2[] = [
      { x: -108, y: 22 },
      { x: 108, y: 22 },
      { x: 104, y: -18 },
      { x: -104, y: -18 },
    ];
    const botBun: Vec2[] = [
      { x: -98, y: 66 },
      { x: 98, y: 66 },
      { x: 102, y: 22 },
      { x: -102, y: 22 },
    ];
    return {
      name: 'Smash Burger',
      emoji: '🍔',
      parts: [
        { verts: topBun, fill: '#F59E0B', stroke: '#FDE68A' },
        { verts: patty, fill: '#78350F', stroke: '#FACC15' },
        { verts: botBun, fill: '#D97706', stroke: '#FDE68A' },
      ],
      decor: [
        { x: -42, y: -48, r: 4, color: '#FEF9C3' },
        { x: 0, y: -56, r: 4, color: '#FEF9C3' },
        { x: 40, y: -46, r: 4, color: '#FEF9C3' },
      ],
    };
  }

  if (kind === 9) {
    // Avocado Pear Hull
    const pts: Vec2[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rx = a > 0 && a < Math.PI ? 96 : 66;
      const ry = 104;
      pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
    }
    return {
      name: 'Avocado Half',
      emoji: '🥑',
      parts: [{ verts: makeConvexHull(pts), fill: '#84CC16', stroke: '#365314' }],
      decor: [{ x: 0, y: 28, r: 30, color: '#78350F' }],
    };
  }

  if (kind === 10) {
    // Diagonal Artisan Baguette
    const pts: Vec2[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lx = Math.cos(a) * 124;
      const ly = Math.sin(a) * 44;
      const rot = -0.25;
      pts.push({
        x: lx * Math.cos(rot) - ly * Math.sin(rot),
        y: lx * Math.sin(rot) + ly * Math.cos(rot),
      });
    }
    return {
      name: 'French Baguette',
      emoji: '🥖',
      parts: [{ verts: makeConvexHull(pts), fill: '#D97706', stroke: '#FDE68A' }],
      decor: [
        { x: -55, y: 12, r: 7, color: '#FEF3C7' },
        { x: 0, y: 0, r: 7, color: '#FEF3C7' },
        { x: 55, y: -12, r: 7, color: '#FEF3C7' },
      ],
    };
  }

  if (kind === 11) {
    // Randomized Irregular Honeycomb Hexagon
    const pts: Vec2[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const r = 92 + rng() * 24;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return {
      name: 'Honeycomb Slab',
      emoji: '🍯',
      parts: [{ verts: makeConvexHull(pts), fill: '#F59E0B', stroke: '#FEF08A' }],
      decor: [
        { x: -28, y: -24, r: 12, color: '#B45309' },
        { x: 24, y: -18, r: 12, color: '#B45309' },
        { x: 0, y: 26, r: 13, color: '#B45309' },
      ],
    };
  }

  if (kind === 12) {
    // Domed Toast Slice
    const verts: Vec2[] = [
      { x: -86, y: 78 },
      { x: 86, y: 78 },
      { x: 96, y: -26 },
      { x: 64, y: -80 },
      { x: -64, y: -80 },
      { x: -96, y: -26 },
    ];
    return {
      name: 'Jam Toast',
      emoji: '🍞',
      parts: [{ verts: makeConvexHull(verts), fill: '#FDE68A', stroke: '#B45309' }],
      decor: [
        { x: 0, y: 4, r: 34, color: '#E11D48' },
        { x: -16, y: -8, r: 10, color: '#FB7185' },
      ],
    };
  }

  if (kind === 13) {
    // Salmon Sushi Nigiri (2 non-overlapping convex layers)
    const rice: Vec2[] = [
      { x: -92, y: 58 },
      { x: 92, y: 58 },
      { x: 98, y: 2 },
      { x: -98, y: 2 },
    ];
    const salmon: Vec2[] = [
      { x: -114, y: 2 },
      { x: 114, y: 2 },
      { x: 94, y: -56 },
      { x: -94, y: -56 },
    ];
    return {
      name: 'Salmon Nigiri',
      emoji: '🍣',
      parts: [
        { verts: rice, fill: '#F8FAFC', stroke: '#CBD5E1' },
        { verts: salmon, fill: '#FB7185', stroke: '#FED7AA' },
      ],
      decor: [
        { x: -48, y: -24, r: 7, color: '#FFE4E6' },
        { x: 0, y: -28, r: 7, color: '#FFE4E6' },
        { x: 48, y: -24, r: 7, color: '#FFE4E6' },
      ],
    };
  }

  if (kind === 14) {
    // Prime Steak Cut (randomized convex asymmetric cut)
    const pts: Vec2[] = [
      { x: -112, y: 22 + (rng() - 0.5) * 18 },
      { x: -64, y: 74 },
      { x: 56, y: 66 },
      { x: 118, y: -12 + (rng() - 0.5) * 20 },
      { x: 74, y: -72 },
      { x: -58, y: -64 },
    ];
    return {
      name: 'Prime Steak',
      emoji: '🥩',
      parts: [{ verts: makeConvexHull(pts), fill: '#E11D48', stroke: '#FECDD3' }],
      decor: [
        { x: -24, y: -14, r: 12, color: '#FDA4AF' },
        { x: 38, y: 18, r: 10, color: '#F8FAFC' },
      ],
    };
  }

  if (kind === 15) {
    // Citrus Orange Wheel
    const verts = makeRegularPolygon(100, 14, 0);
    return {
      name: 'Citrus Wheel',
      emoji: '🍊',
      parts: [{ verts, fill: '#FB923C', stroke: '#FFEDD5' }],
      decor: [
        { x: 0, y: 0, r: 10, color: '#FFFBEB' },
        { x: 42, y: 0, r: 14, color: '#F97316' },
        { x: -42, y: 0, r: 14, color: '#F97316' },
        { x: 0, y: 42, r: 14, color: '#F97316' },
        { x: 0, y: -42, r: 14, color: '#F97316' },
      ],
    };
  }

  if (kind === 16) {
    // Randomized Rocky Space Meteorite
    const pts: Vec2[] = [];
    const sides = 8 + Math.floor(rng() * 3);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + (rng() - 0.5) * 0.2;
      const rx = 86 + rng() * 34;
      const ry = 76 + rng() * 30;
      pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
    }
    return {
      name: 'Space Meteor',
      emoji: '☄️',
      parts: [{ verts: makeConvexHull(pts), fill: '#64748B', stroke: '#94A3B8' }],
      decor: [
        { x: -26, y: -18, r: 14, color: '#475569' },
        { x: 28, y: 22, r: 11, color: '#475569' },
        { x: 18, y: -32, r: 8, color: '#38BDF8' },
      ],
    };
  }

  // kind === 17: 3-Tier Stepped Neon Pyramid
  const t1: Vec2[] = [
    { x: -118, y: 74 },
    { x: 118, y: 74 },
    { x: 110, y: 26 },
    { x: -110, y: 26 },
  ];
  const t2: Vec2[] = [
    { x: -84, y: 26 },
    { x: 84, y: 26 },
    { x: 76, y: -22 },
    { x: -76, y: -22 },
  ];
  const t3: Vec2[] = [
    { x: -46, y: -22 },
    { x: 46, y: -22 },
    { x: 0, y: -82 },
  ];
  return {
    name: 'Neon Pyramid',
    emoji: '🔺',
    parts: [
      { verts: t1, fill: '#0EA5E9', stroke: '#BAE6FD' },
      { verts: t2, fill: '#38BDF8', stroke: '#E0F2FE' },
      { verts: t3, fill: '#7DD3FC', stroke: '#F0F9FF' },
    ],
    decor: [
      { x: -48, y: 50, r: 7, color: '#FEF08A' },
      { x: 48, y: 50, r: 7, color: '#FEF08A' },
      { x: 0, y: 2, r: 8, color: '#FEF08A' },
    ],
  };
}

export class SliceBalanceEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: SliceEngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private dpr = 1;
  private viewWidth = 390;
  private viewHeight = 844;

  private state: GameState = 'PLAYING';
  private mode: GameMode = 'daily';
  private seed = 1;
  private rng = mulberry32(1);
  private dailyDate = getTodayUTCDateString();
  private dailyNumber = getDailyNumber(this.dailyDate);
  private duelChallenge: DuelChallenge | null = null;
  private duelBeatNotified = false;

  private bladeSkin: BladeSkin = 'chef';
  private laserGuides = 1;
  private laserActive = false;
  private reviveUsed = false;

  private score = 0;
  private round = 1;
  private roundsCompleted = 0;
  private streak = 0;
  private maxStreak = 1;
  private perfects = 0;
  private lives = 3;
  private readonly maxLives = 3;
  private sliceLog: string[] = [];
  private errorHistory: number[] = [];
  private bestErrorPct: number | null = null;

  private currentConfig!: RoundConfig;
  private pieces: SlicePiece[] = [];
  private cutsMade = 0;
  private roundResolved = false;
  private resolveTimer = 0;
  private lastCatalogIdx = -1;

  private pointerActive = false;
  private activePointerId: number | null = null;
  private swipeTrail: Array<{ x: number; y: number; t: number }> = [];
  private swipeStartWorld: Vec2 | null = null;
  private swipeCurrWorld: Vec2 | null = null;

  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private cutFlashes: CutFlash[] = [];
  private resultBanner: ResultBanner | null = null;

  private slowMoTimer = 0;
  private zoomBoost = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private elapsed = 0;
  private lastErrorPct: number | null = null;
  private lastGrade: 'perfect' | 'sharp' | 'close' | 'miss' | null = null;
  private lastSummaryNote = '';

  private customShape: SliceUgcData | null = null;
  private customTitle = '';
  private customVerifyMode = false;
  private onVerifiedCallback: ((errorPct: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: SliceEngineCallbacks, initialBlade: BladeSkin = 'chef') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.bladeSkin = initialBlade;
    this.resize();
  }

  getState(): GameState {
    return this.state;
  }

  setBladeSkin(skin: BladeSkin) {
    this.bladeSkin = skin;
  }

  grantEndlessLaserGuides(amount = 2): boolean {
    if (this.mode !== 'endless') return false;
    this.laserGuides += amount;
    this.laserActive = true;
    this.emitHud();
    return true;
  }

  reviveRun(): boolean {
    if (this.mode !== 'endless' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.lives = 1;
    this.state = 'PLAYING';
    this.roundResolved = false;
    this.resolveTimer = 0;
    this.setupRound(this.round);
    this.shockwaves.push({
      x: 0,
      y: -36,
      radius: 16,
      maxRadius: 200,
      life: 0.45,
      maxLife: 0.45,
      color: '#38BDF8',
    });
    soundEngine.playSignalSolved();
    this.emitHud();
    return true;
  }

  toggleLaserGuide(): boolean {
    if (this.roundResolved) return this.laserActive;
    if (!this.laserActive && this.laserGuides <= 0) return false;
    this.laserActive = !this.laserActive;
    this.emitHud();
    return this.laserActive;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(300, rect.width || window.innerWidth);
    this.viewHeight = Math.max(460, rect.height || window.innerHeight);
    this.canvas.width = Math.floor(this.viewWidth * this.dpr);
    this.canvas.height = Math.floor(this.viewHeight * this.dpr);
  }

  startNewRun(mode: GameMode, duelChallenge?: DuelChallenge | null) {
    this.mode = mode;
    this.duelChallenge = duelChallenge ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (this.duelChallenge) {
      this.seed = this.duelChallenge.seed;
    } else if (mode === 'daily') {
      this.seed = hashString(`slice-balance-daily-${this.dailyDate}`);
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    }

    this.rng = mulberry32(this.seed);
    this.score = 0;
    this.round = 1;
    this.roundsCompleted = 0;
    this.streak = 0;
    this.maxStreak = 1;
    this.perfects = 0;
    this.lives = this.maxLives;
    this.laserGuides = 1;
    this.laserActive = false;
    this.reviveUsed = false;
    this.sliceLog = [];
    this.errorHistory = [];
    this.bestErrorPct = null;
    this.lastErrorPct = null;
    this.lastGrade = null;
    this.lastSummaryNote = '';

    this.particles = [];
    this.shockwaves = [];
    this.cutFlashes = [];
    this.resultBanner = null;
    this.slowMoTimer = 0;
    this.zoomBoost = 0;
    this.shakeTime = 0;
    this.elapsed = 0;
    this.customShape = null;
    this.customTitle = '';
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;
    this.state = 'PLAYING';

    this.setupRound(1);
    this.emitHud();
  }

  startCustomShape(
    shape: SliceUgcData,
    options?: {
      title?: string;
      verifyMode?: boolean;
      onVerified?: (errorPct: number) => void;
    }
  ) {
    this.mode = 'daily';
    this.duelChallenge = null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.seed = 6060;
    this.rng = mulberry32(this.seed);

    this.customShape = JSON.parse(JSON.stringify(shape)) as SliceUgcData;
    this.customTitle = options?.title ?? shape.shapeName ?? 'Custom Shape';
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.score = 0;
    this.round = 1;
    this.roundsCompleted = 0;
    this.streak = 0;
    this.maxStreak = 1;
    this.perfects = 0;
    this.lives = this.maxLives;
    this.laserGuides = 1;
    this.laserActive = false;
    this.reviveUsed = true;
    this.sliceLog = [];
    this.errorHistory = [];
    this.bestErrorPct = null;
    this.lastErrorPct = null;
    this.lastGrade = null;
    this.lastSummaryNote = '';

    this.particles = [];
    this.shockwaves = [];
    this.cutFlashes = [];
    this.resultBanner = null;
    this.slowMoTimer = 0;
    this.zoomBoost = 0;
    this.shakeTime = 0;
    this.elapsed = 0;
    this.state = 'PLAYING';

    this.setupRound(1);
    this.emitHud();
  }

  private setupRound(roundNum: number) {
    this.round = roundNum;
    this.cutsMade = 0;
    this.roundResolved = false;
    this.resolveTimer = 0;

    if (this.customShape) {
      const hull = makeConvexHull(
        this.customShape.vertices.length >= 3
          ? this.customShape.vertices
          : [
              { x: -75, y: -60 },
              { x: 75, y: -60 },
              { x: 85, y: 55 },
              { x: -85, y: 55 },
            ]
      );
      const parts: SubPoly[] = [{ verts: hull, fill: '#38BDF8', stroke: '#E0F2FE' }];
      const totalArea = partsArea(parts);
      const basePiece: SlicePiece = {
        parts,
        decor: [{ x: 0, y: 0, r: 7, color: '#FDE047' }],
        x: 0,
        y: -36,
        vx: 0,
        vy: 0,
        angle: 0,
        omega: this.customShape.rotSpeed,
        area: totalArea,
        pct: 100,
      };
      this.currentConfig = {
        round: 1,
        objectName: this.customShape.shapeName || this.customTitle || 'Custom Shape',
        objectEmoji: '🔷',
        totalGrams: 200,
        targetPct: Math.max(15, Math.min(85, this.customShape.targetPct)),
        cutsRequired: 1,
        rotSpeed: this.customShape.rotSpeed,
        wobbleAmp: 0,
        pieces: [basePiece],
        totalArea,
      };
      this.pieces = [basePiece];
      return;
    }

    // Draw across 18 rich randomized archetypes without back-to-back repeats
    let catalogIdx: number;
    if (roundNum === 1) {
      catalogIdx = 0;
    } else if (roundNum === 2) {
      catalogIdx = 1 + Math.floor(this.rng() * 3);
    } else {
      catalogIdx = Math.floor(this.rng() * SLICE_CATALOG_COUNT);
      if (catalogIdx === this.lastCatalogIdx) {
        catalogIdx = (catalogIdx + 1 + Math.floor(this.rng() * (SLICE_CATALOG_COUNT - 1))) % SLICE_CATALOG_COUNT;
      }
    }
    this.lastCatalogIdx = catalogIdx;

    const spec = createObjectCatalog(catalogIdx, this.rng);
    const totalArea = partsArea(spec.parts);

    // Every 4th round from Round 4+ is a "3 Equal Slices" (2-swipe) showdown!
    const isTripleRound = roundNum >= 4 && roundNum % 4 === 0;
    let targetPct = 50;
    let cutsRequired = 1;

    if (isTripleRound) {
      targetPct = 33.3;
      cutsRequired = 2;
    } else if (roundNum >= 3) {
      const targetPool = roundNum < 5 ? [50, 40, 50, 35] : [50, 40, 30, 35, 25, 45];
      targetPct = targetPool[Math.floor(this.rng() * targetPool.length)];
    }

    const totalGrams = 200;
    const rotSpeed =
      roundNum <= 2
        ? 0
        : roundNum <= 5
        ? (this.rng() > 0.5 ? 1 : -1) * (0.28 + roundNum * 0.05)
        : (this.rng() > 0.5 ? 1 : -1) * Math.min(1.15, 0.42 + roundNum * 0.065);
    const wobbleAmp = roundNum <= 3 ? 0 : Math.min(20, 6 + roundNum * 1.4);

    const initialAngle = roundNum === 1 ? 0 : (this.rng() - 0.5) * 0.55;
    const basePiece: SlicePiece = {
      parts: spec.parts,
      decor: spec.decor,
      x: 0,
      y: -36,
      vx: 0,
      vy: 0,
      angle: initialAngle,
      omega: rotSpeed,
      area: totalArea,
      pct: 100,
    };

    this.currentConfig = {
      round: roundNum,
      objectName: spec.name,
      objectEmoji: spec.emoji,
      totalGrams,
      targetPct,
      cutsRequired,
      rotSpeed,
      wobbleAmp,
      pieces: [basePiece],
      totalArea,
    };
    this.pieces = [basePiece];
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    }
  }

  resume() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  startLoop() {
    this.stopLoop();
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      if (this.state === 'PLAYING') {
        this.update(rawDt);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getArenaTransform() {
    const scale = Math.min(this.viewWidth / 390, this.viewHeight / 760, 1.32);
    const zoom = 1 + this.zoomBoost;
    return {
      cx: this.viewWidth * 0.5,
      cy: this.viewHeight * 0.5,
      scale: scale * zoom,
    };
  }

  private clientToWorld(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { cx, cy, scale } = this.getArenaTransform();
    return {
      x: (sx - cx) / scale,
      y: (sy - cy) / scale,
    };
  }

  handlePointerDown(pointerId: number, clientX: number, clientY: number) {
    if (this.state !== 'PLAYING' || this.roundResolved) return;
    this.pointerActive = true;
    this.activePointerId = pointerId;
    const w = this.clientToWorld(clientX, clientY);
    this.swipeStartWorld = w;
    this.swipeCurrWorld = w;
    this.swipeTrail = [{ x: w.x, y: w.y, t: this.elapsed }];
  }

  handlePointerMove(pointerId: number, clientX: number, clientY: number) {
    if (!this.pointerActive || this.activePointerId !== pointerId || this.state !== 'PLAYING') return;
    const w = this.clientToWorld(clientX, clientY);
    this.swipeCurrWorld = w;
    this.swipeTrail.push({ x: w.x, y: w.y, t: this.elapsed });
    if (this.swipeTrail.length > 18) {
      this.swipeTrail.shift();
    }
  }

  handlePointerUp(pointerId: number, clientX: number, clientY: number) {
    if (!this.pointerActive || this.activePointerId !== pointerId) return;
    const endW = this.clientToWorld(clientX, clientY);
    const startW = this.swipeStartWorld;
    this.pointerActive = false;
    this.activePointerId = null;
    this.swipeStartWorld = null;
    this.swipeCurrWorld = null;

    if (!startW || this.state !== 'PLAYING' || this.roundResolved) return;

    const len = Math.hypot(endW.x - startW.x, endW.y - startW.y);
    if (len < 36) return;

    this.executeSwipeCut(startW, endW);
  }

  private executeSwipeCut(worldA: Vec2, worldB: Vec2) {
    const minSliceArea = this.currentConfig.totalArea * 0.02;
    const nextPieces: SlicePiece[] = [];
    let didSplit = false;

    for (const piece of this.pieces) {
      const split = splitPieceAlongWorldLine(piece, worldA, worldB, minSliceArea);
      if (split) {
        didSplit = true;
        nextPieces.push(split[0], split[1]);
      } else {
        nextPieces.push(piece);
      }
    }

    if (!didSplit) {
      // Soft feedback if swipe missed the object
      return;
    }

    this.pieces = nextPieces;
    this.cutsMade += 1;
    for (const p of this.pieces) {
      p.omega *= 0.25;
    }

    soundEngine.playSliceSwipe(this.bladeSkin);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(14);
      } catch {
        // Ignore haptic restriction
      }
    }

    const bladeStyle = BLADE_VISUALS[this.bladeSkin];
    this.cutFlashes.push({
      x1: worldA.x,
      y1: worldA.y,
      x2: worldB.x,
      y2: worldB.y,
      life: 0.28,
      maxLife: 0.28,
      color: bladeStyle.glow,
    });

    // Spawn sparks along the cut segment
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = worldA.x + (worldB.x - worldA.x) * t;
      const py = worldA.y + (worldB.y - worldA.y) * t;
      const ang = this.rng() * Math.PI * 2;
      const spd = 45 + this.rng() * 130;
      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.35 + this.rng() * 0.25,
        maxLife: 0.6,
        size: 2.2 + this.rng() * 2.5,
        color: bladeStyle.spark,
        glow: true,
      });
    }

    if (this.laserActive) {
      this.laserGuides = Math.max(0, this.laserGuides - 1);
      this.laserActive = false;
    }

    if (this.cutsMade >= this.currentConfig.cutsRequired) {
      this.resolveRound();
    } else {
      this.emitHud();
    }
  }

  private resolveRound() {
    this.roundResolved = true;
    this.resolveTimer = 1.15;

    const targetPct = this.currentConfig.targetPct;
    let measuredPct = 50;
    let errorPct = 0;

    if (this.currentConfig.cutsRequired === 1) {
      // Pick piece closest to targetPct
      let bestDiff = Infinity;
      for (const p of this.pieces) {
        const diff = Math.abs(p.pct - targetPct);
        if (diff < bestDiff) {
          bestDiff = diff;
          measuredPct = p.pct;
        }
      }
      errorPct = bestDiff;
    } else {
      // 3 equal slices target (33.3% each)
      let worst = 0;
      let worstPct = 33.3;
      for (const p of this.pieces) {
        const d = Math.abs(p.pct - 33.333);
        if (d > worst) {
          worst = d;
          worstPct = p.pct;
        }
      }
      errorPct = worst;
      measuredPct = worstPct;
    }

    this.lastErrorPct = errorPct;
    this.errorHistory.push(errorPct);
    if (this.bestErrorPct === null || errorPct < this.bestErrorPct) {
      this.bestErrorPct = errorPct;
    }

    let grade: 'perfect' | 'sharp' | 'close' | 'miss';
    let emoji = '🟩';
    let title = 'PERFECT CUT!';
    let color = '#10B981';

    if (errorPct <= 1.5) {
      grade = 'perfect';
      emoji = '🟩';
      this.streak += 1;
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      this.perfects += 1;
      const mult = Math.min(5, 1 + Math.floor((this.streak - 1) / 2));
      this.score += 150 * mult;
      title = `PERFECT CUT! x${mult}`;
      color = '#10B981';

      // Trigger visceral slow-mo zoom
      this.slowMoTimer = 0.58;
      this.zoomBoost = 0.085;
      this.shockwaves.push({
        x: 0,
        y: -36,
        radius: 20,
        maxRadius: 210,
        life: 0.55,
        maxLife: 0.55,
        color: '#10B981',
      });

      if (this.perfects % 3 === 0) {
        this.laserGuides += 1;
      }
    } else if (errorPct <= 4.5) {
      grade = 'sharp';
      emoji = '🟩';
      if (errorPct <= 2.6) {
        this.streak += 1;
        this.maxStreak = Math.max(this.maxStreak, this.streak);
      } else {
        this.streak = Math.max(1, this.streak);
      }
      const mult = Math.min(4, 1 + Math.floor((this.streak - 1) / 2));
      this.score += 100 * mult;
      title = 'SHARP SLICE';
      color = '#34D399';
    } else if (errorPct <= 9.0) {
      grade = 'close';
      emoji = '🟨';
      this.streak = 0;
      this.score += 55;
      title = 'CLOSE CALL';
      color = '#FBBF24';
    } else {
      grade = 'miss';
      emoji = '🟥';
      this.streak = 0;
      this.lives = Math.max(0, this.lives - 1);
      title = 'OFF BALANCE';
      color = '#FB7185';
      this.shakeTime = 0.25;
      this.shakeIntensity = 9;
      this.lastSummaryNote = `Missed ${this.currentConfig.objectName} (${measuredPct.toFixed(1)}% vs ${targetPct.toFixed(1)}%)`;
    }

    this.lastGrade = grade;
    this.sliceLog.push(emoji);
    this.roundsCompleted += 1;

    soundEngine.playSliceResult(grade, this.streak);

    if (
      this.duelChallenge &&
      !this.duelBeatNotified &&
      this.score > this.duelChallenge.targetScore
    ) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
    }

    const gramsGot = (measuredPct / 100) * this.currentConfig.totalGrams;
    const gramsTarget = (targetPct / 100) * this.currentConfig.totalGrams;
    this.resultBanner = {
      title,
      subtitle: `${measuredPct.toFixed(1)}% (${gramsGot.toFixed(1)}g) vs ${targetPct.toFixed(1)}% (${gramsTarget.toFixed(1)}g)`,
      color,
      emoji,
      life: 1.15,
      maxLife: 1.15,
    };

    this.emitHud();
  }

  private finishRun(clearedDaily: boolean) {
    if (this.state === 'GAME_OVER') return;
    this.state = 'GAME_OVER';

    if (clearedDaily) {
      const lifeBonus = this.lives * 150;
      this.score += lifeBonus;
      this.lastSummaryNote = `Cleared all ${TOTAL_SLICE_DAILY_ROUNDS} daily cuts with ${this.lives} ❤️ left!`;
    } else if (!this.lastSummaryNote) {
      this.lastSummaryNote = `Tipped the scale at Round ${this.round}`;
    }

    const avgError =
      this.errorHistory.length > 0
        ? this.errorHistory.reduce((a, b) => a + b, 0) / this.errorHistory.length
        : 0;

    this.emitHud();

    this.callbacks.onGameOver({
      game: 'slice',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: Math.round(this.score),
      planetsReached: this.roundsCompleted,
      perfectSnaps: this.perfects,
      grazes: 0,
      maxStreak: this.maxStreak,
      flightLog: [],
      failureReason: clearedDaily ? 'complete' : 'overrun',
      sliceRounds: this.roundsCompleted,
      slicePerfects: this.perfects,
      sliceBestErrorPct: this.bestErrorPct ?? undefined,
      sliceAvgErrorPct: avgError,
      sliceLog: [...this.sliceLog],
      summaryNote: this.lastSummaryNote,
      canRevive: this.mode === 'endless' && !this.reviveUsed && !clearedDaily,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private update(rawDt: number) {
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.32;
    } else {
      this.zoomBoost = Math.max(0, this.zoomBoost - rawDt * 0.22);
    }

    this.elapsed += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - rawDt);
    }

    // Prune swipe trail
    while (this.swipeTrail.length > 0 && this.elapsed - this.swipeTrail[0].t > 0.16) {
      this.swipeTrail.shift();
    }

    // Update pieces
    for (const p of this.pieces) {
      if (this.roundResolved || this.cutsMade > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 170 * dt;
        // Settle softly onto scale surface at y = 42
        if (p.y > 38) {
          p.y = 38;
          p.vy = -p.vy * 0.18;
          p.vx *= 0.78;
          p.omega *= 0.78;
        }
        p.vx *= 0.96;
        p.angle += p.omega * dt;
      } else {
        // Gentle spin + wobble pre-cut
        p.angle += p.omega * dt;
        if (this.currentConfig.wobbleAmp > 0) {
          p.x = Math.sin(this.elapsed * 2.1) * this.currentConfig.wobbleAmp;
          p.y = -36 + Math.cos(this.elapsed * 3.1) * (this.currentConfig.wobbleAmp * 0.35);
        }
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= rawDt;
      const p = 1 - Math.max(0, sw.life) / sw.maxLife;
      sw.radius = 20 + (sw.maxRadius - 20) * p;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.cutFlashes.length - 1; i >= 0; i--) {
      this.cutFlashes[i].life -= rawDt;
      if (this.cutFlashes[i].life <= 0) {
        this.cutFlashes.splice(i, 1);
      }
    }

    if (this.resultBanner) {
      this.resultBanner.life -= rawDt;
      if (this.resultBanner.life <= 0) {
        this.resultBanner = null;
      }
    }

    if (this.roundResolved) {
      this.resolveTimer -= rawDt;
      if (this.resolveTimer <= 0) {
        if (this.customShape) {
          if (this.lastGrade && this.lastGrade !== 'miss') {
            if (this.customVerifyMode && this.onVerifiedCallback) {
              this.state = 'PAUSED';
              this.onVerifiedCallback(Number((this.lastErrorPct ?? 0).toFixed(1)));
              return;
            }
            this.finishRun(true);
            return;
          }
          if (this.lives <= 0) {
            this.finishRun(false);
          } else {
            this.setupRound(1);
            this.emitHud();
          }
          return;
        }
        if (this.lives <= 0) {
          this.finishRun(false);
        } else if (this.mode === 'daily' && this.round >= TOTAL_SLICE_DAILY_ROUNDS) {
          this.finishRun(true);
        } else {
          this.setupRound(this.round + 1);
          this.emitHud();
        }
      }
    }
  }

  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Rich dark kitchen/lab slate backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, this.viewHeight);
    bg.addColorStop(0, '#070B16');
    bg.addColorStop(0.55, '#0B1325');
    bg.addColorStop(1, '#0F182D');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const { cx, cy, scale } = this.getArenaTransform();
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const mag = (this.shakeTime / 0.25) * this.shakeIntensity;
      sx = (Math.random() - 0.5) * mag;
      sy = (Math.random() - 0.5) * mag;
    }

    ctx.save();
    ctx.translate(cx + sx, cy + sy);
    ctx.scale(scale, scale);

    // Subtle precision ruler grid behind object
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = -180; x <= 180; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, -230);
      ctx.lineTo(x, 120);
      ctx.stroke();
    }
    for (let y = -200; y <= 100; y += 36) {
      ctx.beginPath();
      ctx.moveTo(-180, y);
      ctx.lineTo(180, y);
      ctx.stroke();
    }

    // Target goal plaque above object
    this.drawTargetPlaque(ctx);

    // Digital Scale below object
    this.drawDigitalScale(ctx);

    // Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active sliceable pieces
    for (const piece of this.pieces) {
      this.drawPiece(ctx, piece);
    }

    // Cut % readouts directly on split pieces after cut
    if (this.pieces.length > 1) {
      for (const piece of this.pieces) {
        const g = (piece.pct / 100) * this.currentConfig.totalGrams;
        ctx.save();
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(6, 9, 20, 0.85)';
        ctx.beginPath();
        ctx.roundRect(piece.x - 42, piece.y - 54, 84, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(`${piece.pct.toFixed(1)}% · ${g.toFixed(0)}g`, piece.x, piece.y - 42);
        ctx.restore();
      }
    }

    // Round 1 onboarding animated dashed swipe cue before first cut
    if (this.round === 1 && this.cutsMade === 0 && !this.pointerActive) {
      const sweep = (Math.sin(this.elapsed * 2.6) + 1) * 0.5;
      const lineY1 = -140;
      const lineY2 = 75;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, lineY1);
      ctx.lineTo(0, lineY2);
      ctx.stroke();
      ctx.setLineDash([]);

      const dotY = lineY1 + (lineY2 - lineY1) * sweep;
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(0, dotY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Active aim line & optional Laser Guide live area split preview!
    if (this.pointerActive && this.swipeStartWorld && this.swipeCurrWorld) {
      this.drawLiveAim(ctx, this.swipeStartWorld, this.swipeCurrWorld);
    }

    // Cut flashes
    for (const fl of this.cutFlashes) {
      const a = Math.max(0, fl.life / fl.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#FFFFFF';
      ctx.shadowColor = fl.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4 * a;
      ctx.beginPath();
      ctx.moveTo(fl.x1, fl.y1);
      ctx.lineTo(fl.x2, fl.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.glow) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Result Banner popup
    if (this.resultBanner) {
      const t = 1 - this.resultBanner.life / this.resultBanner.maxLife;
      const pop = t < 0.15 ? t / 0.15 : 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.resultBanner.life * 2.5);
      ctx.translate(0, -146 - pop * 8);
      ctx.font = '800 22px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.resultBanner.color;
      ctx.fillText(this.resultBanner.title, 0, 0);

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(this.resultBanner.subtitle, 0, 20);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawTargetPlaque(ctx: CanvasRenderingContext2D) {
    const { objectEmoji, objectName, targetPct, totalGrams, cutsRequired } = this.currentConfig;
    const targetGrams = (targetPct / 100) * totalGrams;

    ctx.save();
    ctx.textAlign = 'center';

    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#94A3B8';
    const modeNote =
      cutsRequired === 2
        ? `${objectEmoji} ${objectName} · 2 Swipes (${this.cutsMade}/2)`
        : `${objectEmoji} ${objectName} · ${totalGrams}g Total`;
    ctx.fillText(modeNote, 0, -214);

    ctx.font = '800 24px "Outfit", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    const headline =
      cutsRequired === 2
        ? 'Make 3 Equal Slices (33.3%)'
        : `Slice ${targetPct.toFixed(0)}% (${targetGrams.toFixed(0)}g)`;
    ctx.fillText(headline, 0, -186);

    ctx.restore();
  }

  private drawDigitalScale(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // Brushed scale weighing platter
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-146, 108, 292, 16, 8);
    ctx.fill();
    ctx.stroke();

    // Platter support neck
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-38, 124, 76, 14);

    // Digital scale body
    const bodyGrad = ctx.createLinearGradient(0, 138, 0, 214);
    bodyGrad.addColorStop(0, '#1E293B');
    bodyGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-158, 138, 316, 76, 18);
    ctx.fill();
    ctx.stroke();

    // LCD digital screen window
    ctx.fillStyle = '#040914';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-118, 150, 236, 48, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (this.pieces.length === 1) {
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`${this.currentConfig.totalGrams.toFixed(1)} g · 100.0%`, 0, 174);
    } else if (this.pieces.length === 2) {
      const a = this.pieces[0];
      const b = this.pieces[1];
      const ga = (a.pct / 100) * this.currentConfig.totalGrams;
      const gb = (b.pct / 100) * this.currentConfig.totalGrams;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillStyle = this.lastGrade === 'miss' ? '#FB7185' : '#10B981';
      ctx.fillText(`${ga.toFixed(1)}g | ${gb.toFixed(1)}g`, 0, 166);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`${a.pct.toFixed(1)}% vs ${b.pct.toFixed(1)}%`, 0, 184);
    } else {
      const summary = this.pieces.map((p) => `${p.pct.toFixed(0)}%`).join(' | ');
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillStyle = this.lastGrade === 'miss' ? '#FB7185' : '#10B981';
      ctx.fillText(summary, 0, 174);
    }

    ctx.restore();
  }

  private drawPiece(ctx: CanvasRenderingContext2D, piece: SlicePiece) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.angle);

    // Subtle drop shadow
    ctx.save();
    ctx.translate(0, 8);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    for (const part of piece.parts) {
      ctx.beginPath();
      part.verts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    for (const part of piece.parts) {
      ctx.beginPath();
      part.verts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = part.fill;
      ctx.fill();

      if (part.stroke) {
        ctx.strokeStyle = part.stroke;
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    // Clip decorative toppings/holes to the union of piece parts
    if (piece.decor.length > 0) {
      ctx.save();
      ctx.beginPath();
      for (const part of piece.parts) {
        part.verts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
        ctx.closePath();
      }
      ctx.clip();

      for (const d of piece.decor) {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawLiveAim(ctx: CanvasRenderingContext2D, startW: Vec2, currW: Vec2) {
    const blade = BLADE_VISUALS[this.bladeSkin];

    // Blade swipe ribbon trail
    if (this.swipeTrail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.swipeTrail.length; i++) {
        const p0 = this.swipeTrail[i - 1];
        const p1 = this.swipeTrail[i];
        const ratio = i / this.swipeTrail.length;
        ctx.strokeStyle = blade.glow;
        ctx.shadowColor = blade.glow;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2 + ratio * 5;
        ctx.globalAlpha = 0.25 + ratio * 0.75;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const len = Math.hypot(currW.x - startW.x, currW.y - startW.y);
    if (len < 16) return;

    // Extended subtle aim guide when Laser Guide is active OR subtle dotted line
    const dx = (currW.x - startW.x) / len;
    const dy = (currW.y - startW.y) / len;

    ctx.save();
    ctx.strokeStyle = this.laserActive ? '#FB7185' : 'rgba(248, 250, 252, 0.35)';
    ctx.lineWidth = this.laserActive ? 2 : 1.25;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(startW.x - dx * 90, startW.y - dy * 90);
    ctx.lineTo(currW.x + dx * 180, currW.y + dy * 180);
    ctx.stroke();
    ctx.setLineDash([]);

    // Laser Guide live % split projection!
    if (this.laserActive && this.pieces.length === 1) {
      const preview = splitPieceAlongWorldLine(
        this.pieces[0],
        startW,
        currW,
        this.currentConfig.totalArea * 0.01
      );
      if (preview) {
        const [lP, rP] = preview;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.beginPath();
        ctx.roundRect(currW.x - 56, currW.y - 38, 112, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#FDA4AF';
        ctx.fillText(`${lP.pct.toFixed(1)}% | ${rP.pct.toFixed(1)}%`, currW.x, currW.y - 26);
      }
    }

    ctx.restore();
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      score: Math.round(this.score),
      round: this.round,
      totalDailyRounds: TOTAL_SLICE_DAILY_ROUNDS,
      streak: this.streak,
      perfects: this.perfects,
      lives: this.lives,
      maxLives: this.maxLives,
      targetPct: this.currentConfig.targetPct,
      targetGrams: (this.currentConfig.targetPct / 100) * this.currentConfig.totalGrams,
      cutsRequired: this.currentConfig.cutsRequired,
      cutsMade: this.cutsMade,
      laserGuides: this.laserGuides,
      laserActive: this.laserActive,
      lastErrorPct: this.lastErrorPct,
      lastGrade: this.lastGrade,
      duelBeatNotified: this.duelBeatNotified,
    });
  }
}
