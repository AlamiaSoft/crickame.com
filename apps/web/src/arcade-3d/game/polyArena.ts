import { SeededRng } from './rng';

export interface Vec2 {
  x: number;
  y: number;
}

export interface PolyEdge {
  a: Vec2;
  b: Vec2;
  nx: number; // inward unit normal X
  ny: number; // inward unit normal Y
  len: number;
  isDrain?: boolean;
}

export type PolyShapeKind =
  | 'OCTAGON'
  | 'HEXAGON'
  | 'DIAMOND_CUT'
  | 'HOURGLASS'
  | 'SHIELD'
  | 'CLASSIC_BEVEL'
  | 'PENTAGON';

export interface PolyTable {
  kind: PolyShapeKind;
  label: string;
  verts: Vec2[];
  edges: PolyEdge[];
  center: Vec2;
  bounds: { x: number; y: number; w: number; h: number };
}

/** Signed shoelace area; positive means clockwise in screen-Y-down coordinates. */
export function signedArea(verts: Vec2[]): number {
  let area = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

/** Build polygon edges with guaranteed inward-pointing unit normals. */
export function buildPolyEdges(verts: Vec2[], drainIndices?: Set<number>): PolyEdge[] {
  const area = signedArea(verts);
  // In Y-down screen coords, clockwise vertices have area > 0, so inward normal of (dx, dy) is (-dy, dx).
  const sign = area >= 0 ? 1 : -1;
  const edges: PolyEdge[] = [];

  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * sign;
    const ny = (dx / len) * sign;
    edges.push({
      a,
      b,
      nx,
      ny,
      len,
      isDrain: drainIndices?.has(i) ?? false,
    });
  }
  return edges;
}

export function pointInPolygon(x: number, y: number, verts: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function minDistToEdges(x: number, y: number, edges: PolyEdge[]): number {
  let best = Infinity;
  for (const e of edges) {
    const dx = e.b.x - e.a.x;
    const dy = e.b.y - e.a.y;
    const t = Math.max(0, Math.min(1, ((x - e.a.x) * dx + (y - e.a.y) * dy) / (e.len * e.len)));
    const cx = e.a.x + dx * t;
    const cy = e.a.y + dy * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < best) best = d;
  }
  return best;
}

/** Generate normalized clockwise vertices in [-1, 1] x [-1, 1] for a given table shape. */
function normalizedShapeVerts(kind: PolyShapeKind, rng?: SeededRng): Vec2[] {
  const jitter = (amt: number) => (rng ? rng.range(-amt, amt) : 0);

  switch (kind) {
    case 'CLASSIC_BEVEL': {
      const b = 0.14;
      return [
        { x: -1 + b, y: -1 },
        { x: 1 - b, y: -1 },
        { x: 1, y: -1 + b },
        { x: 1, y: 1 - b },
        { x: 1 - b, y: 1 },
        { x: -1 + b, y: 1 },
        { x: -1, y: 1 - b },
        { x: -1, y: -1 + b },
      ];
    }
    case 'OCTAGON': {
      const k = 0.42 + jitter(0.06);
      return [
        { x: -k, y: -1 },
        { x: k, y: -1 },
        { x: 1, y: -k },
        { x: 1, y: k },
        { x: k, y: 1 },
        { x: -k, y: 1 },
        { x: -1, y: k },
        { x: -1, y: -k },
      ];
    }
    case 'HEXAGON': {
      const w = 0.56 + jitter(0.05);
      return [
        { x: -w, y: -1 },
        { x: w, y: -1 },
        { x: 1, y: 0 },
        { x: w, y: 1 },
        { x: -w, y: 1 },
        { x: -1, y: 0 },
      ];
    }
    case 'DIAMOND_CUT': {
      const cap = 0.34 + jitter(0.05);
      return [
        { x: -cap, y: -1 },
        { x: cap, y: -1 },
        { x: 1, y: -0.06 + jitter(0.08) },
        { x: 0.62, y: 1 },
        { x: -0.62, y: 1 },
        { x: -1, y: -0.06 + jitter(0.08) },
      ];
    }
    case 'HOURGLASS': {
      const pinch = 0.72 + jitter(0.06);
      return [
        { x: -0.84, y: -1 },
        { x: 0.84, y: -1 },
        { x: 1, y: -0.45 },
        { x: pinch, y: 0 },
        { x: 1, y: 0.48 },
        { x: 0.82, y: 1 },
        { x: -0.82, y: 1 },
        { x: -1, y: 0.48 },
        { x: -pinch, y: 0 },
        { x: -1, y: -0.45 },
      ];
    }
    case 'SHIELD': {
      return [
        { x: -0.78, y: -1 },
        { x: 0.78, y: -1 },
        { x: 1, y: -0.35 },
        { x: 0.88, y: 0.42 },
        { x: 0.58, y: 1 },
        { x: -0.58, y: 1 },
        { x: -0.88, y: 0.42 },
        { x: -1, y: -0.35 },
      ];
    }
    case 'PENTAGON': {
      const verts: Vec2[] = [];
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (Math.PI * 2 * i) / 5;
        verts.push({ x: Math.cos(ang), y: Math.sin(ang) });
      }
      return verts;
    }
  }
}

export const SHAPE_LABELS: Record<PolyShapeKind, string> = {
  CLASSIC_BEVEL: 'Beveled Classic',
  OCTAGON: 'Octagon Vault',
  HEXAGON: 'Hexagon Table',
  DIAMOND_CUT: 'Diamond Cut',
  HOURGLASS: 'Hourglass Bank',
  SHIELD: 'Shield Vault',
  PENTAGON: 'Pentagon Ring',
};

export function createPolyTable(
  kind: PolyShapeKind,
  bounds: { x: number; y: number; w: number; h: number },
  seed: number,
  markBottomAsDrain = false
): PolyTable {
  const rng = new SeededRng(seed);
  const norm = normalizedShapeVerts(kind, rng);
  const cx = bounds.x + bounds.w * 0.5;
  const cy = bounds.y + bounds.h * 0.5;
  const rx = bounds.w * 0.5;
  const ry = bounds.h * 0.5;

  const verts = norm.map((v) => ({
    x: cx + v.x * rx,
    y: cy + v.y * ry,
  }));

  const drainIndices = new Set<number>();
  if (markBottomAsDrain) {
    // Identify bottom-most horizontal edge as the drain edge
    let bestY = -Infinity;
    let bestIdx = -1;
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % verts.length];
      const midY = (a.y + b.y) * 0.5;
      if (Math.abs(a.y - b.y) < 12 && midY > bestY) {
        bestY = midY;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) drainIndices.add(bestIdx);
  }

  return {
    kind,
    label: SHAPE_LABELS[kind],
    verts,
    edges: buildPolyEdges(verts, drainIndices),
    center: { x: cx, y: cy },
    bounds,
  };
}

export interface CircleEdgeHit {
  hit: boolean;
  isDrain: boolean;
  hitX: number;
  hitY: number;
  nx: number;
  ny: number;
}

/**
 * Collides a circle with all non-drain edges of a polygon table, reflecting velocity
 * along exact inward normals. Returns hit metadata for sound & bank-charge triggers.
 */
export function resolveCirclePolyWalls(
  body: { x: number; y: number; vx: number; vy: number; r: number },
  edges: PolyEdge[],
  restitution = 0.98
): CircleEdgeHit {
  let result: CircleEdgeHit = { hit: false, isDrain: false, hitX: body.x, hitY: body.y, nx: 0, ny: 0 };

  for (const e of edges) {
    const abx = e.b.x - e.a.x;
    const aby = e.b.y - e.a.y;
    const t = Math.max(0, Math.min(1, ((body.x - e.a.x) * abx + (body.y - e.a.y) * aby) / (e.len * e.len)));
    const cx = e.a.x + abx * t;
    const cy = e.a.y + aby * t;
    const dx = body.x - cx;
    const dy = body.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < body.r) {
      if (e.isDrain) {
        return { hit: true, isDrain: true, hitX: cx, hitY: cy, nx: e.nx, ny: e.ny };
      }

      // Use edge inward normal when safely on segment interior, or radial normal at corners
      let nx = e.nx;
      let ny = e.ny;
      if (t <= 0.01 || t >= 0.99) {
        if (dist > 0.001) {
          nx = dx / dist;
          ny = dy / dist;
        }
      }

      const push = body.r - dist + 0.25;
      body.x += nx * push;
      body.y += ny * push;

      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        body.vx -= (1 + restitution) * vn * nx;
        body.vy -= (1 + restitution) * vn * ny;
        result = { hit: true, isDrain: false, hitX: cx, hitY: cy, nx, ny };
      }
    }
  }
  return result;
}

export interface RayBouncePath {
  points: Vec2[];
  bankCount: number;
}

/** Exact multi-bounce raycast against arbitrary polygon edges for slingshot aiming guides! */
export function raycastPolyBank(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  edges: PolyEdge[],
  maxTotalDist = 640,
  maxBounces = 2
): RayBouncePath {
  const pts: Vec2[] = [{ x: ox, y: oy }];
  let x = ox;
  let y = oy;
  let rdx = dx;
  let rdy = dy;
  let remaining = maxTotalDist;
  let bankCount = 0;

  for (let b = 0; b <= maxBounces && remaining > 5; b++) {
    let bestT = remaining;
    let hitEdge: PolyEdge | null = null;

    for (const e of edges) {
      if (e.isDrain) continue;
      // Only test edges we are moving toward
      const denom = rdx * e.nx + rdy * e.ny;
      if (denom >= -1e-5) continue;

      // Ray-segment intersection: P + t*D = A + u*(B - A)
      const sx = e.b.x - e.a.x;
      const sy = e.b.y - e.a.y;
      const cross = rdx * sy - rdy * sx;
      if (Math.abs(cross) < 1e-7) continue;

      const qpx = e.a.x - x;
      const qpy = e.a.y - y;
      const t = (qpx * sy - qpy * sx) / cross;
      const u = (qpx * rdy - qpy * rdx) / cross;

      if (t > 1.5 && t < bestT && u >= -0.01 && u <= 1.01) {
        bestT = t;
        hitEdge = e;
      }
    }

    x += rdx * bestT;
    y += rdy * bestT;
    pts.push({ x, y });
    remaining -= bestT;

    if (hitEdge && b < maxBounces) {
      bankCount += 1;
      const dot = rdx * hitEdge.nx + rdy * hitEdge.ny;
      rdx = rdx - 2 * dot * hitEdge.nx;
      rdy = rdy - 2 * dot * hitEdge.ny;
      // Slight inward offset so next ray starts cleanly inside
      x += hitEdge.nx * 1.2;
      y += hitEdge.ny * 1.2;
    } else {
      break;
    }
  }

  return { points: pts, bankCount };
}
