import {
  BALL_R,
  CompiledTable,
  CushionSegment,
  JawKnuckle,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PocketDef,
  PolygonDef,
  StageDefinition,
} from './types';

/**
 * Computes signed area in Y-down logical canvas coordinates.
 * Positive area corresponds to right -> down -> left -> up (standard outer table order in stages JSON).
 * Negative area corresponds to the opposite winding (used for interior island cutouts).
 */
export function computeSignedArea(vertices: [number, number][]): number {
  let area = 0;
  const n = vertices.length;
  for (let i = 0; i < n; i += 1) {
    const [x1, y1] = vertices[i];
    const [x2, y2] = vertices[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  return area * 0.5;
}

/**
 * Normalizes a polygon's vertex winding so that:
 * - Outer boundary ('CCW' tag in schema) has positive signed area in Y-down space
 *   (inward normal (-dy, dx)/len points INTO the playable felt).
 * - Interior island hole ('CW' tag in schema) has negative signed area in Y-down space
 *   (inward normal (-dy, dx)/len points OUT of the island = INTO the playable felt).
 */
export function normalizePolygonVertices(poly: PolygonDef): [number, number][] {
  const verts = poly.vertices.map(([x, y]): [number, number] => [x, y]);
  if (verts.length < 3) return verts;
  const area = computeSignedArea(verts);
  if (poly.winding === 'CCW' && area < 0) {
    verts.reverse();
  } else if (poly.winding === 'CW' && area > 0) {
    verts.reverse();
  }
  return verts;
}

/**
 * Ray-casting point-in-polygon check.
 */
export function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Checks whether a point lies inside at least one outer playable polygon and outside all interior island holes.
 */
export function pointInPlayableTable(x: number, y: number, compiled: CompiledTable): boolean {
  let insideOuter = false;
  for (const outer of compiled.outerPolygons) {
    if (pointInPolygon(x, y, outer)) {
      insideOuter = true;
      break;
    }
  }
  if (!insideOuter) return false;
  for (const hole of compiled.holePolygons) {
    if (pointInPolygon(x, y, hole)) {
      return false;
    }
  }
  return true;
}

/**
 * Minimum distance from point (px, py) to segment (x1, y1)-(x2, y2).
 */
export function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { distSq: number; cx: number; cy: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-9) {
    t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  }
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ddx = px - cx;
  const ddy = py - cy;
  return { distSq: ddx * ddx + ddy * ddy, cx, cy, t };
}

/**
 * Checks if a ball centered at (x, y) is safely inside playable felt (with optional margin from cushions).
 */
export function isValidBallPlacement(
  x: number,
  y: number,
  compiled: CompiledTable,
  margin = BALL_R * 0.92
): boolean {
  if (!pointInPlayableTable(x, y, compiled)) return false;
  const marginSq = margin * margin;
  for (const seg of compiled.segments) {
    const res = pointToSegmentDistSq(x, y, seg.x1, seg.y1, seg.x2, seg.y2);
    if (res.distSq < marginSq) return false;
  }
  for (const p of compiled.pockets) {
    const dx = x - p.x;
    const dy = y - p.y;
    const minDist = p.r + BALL_R * 0.6;
    if (dx * dx + dy * dy < minDist * minDist) return false;
  }
  return true;
}

/**
 * Finds the nearest safe playable point for cue-ball respawn or ball-in-hand fallback.
 */
export function findNearestSafeSpot(
  targetX: number,
  targetY: number,
  compiled: CompiledTable,
  existingBalls: Array<{ x: number; y: number; pocketed?: boolean }>
): { x: number; y: number } {
  const check = (x: number, y: number): boolean => {
    if (!isValidBallPlacement(x, y, compiled, BALL_R * 1.05)) return false;
    const minBallDistSq = (BALL_R * 2.15) ** 2;
    for (const b of existingBalls) {
      if (b.pocketed) continue;
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy < minBallDistSq) return false;
    }
    return true;
  };

  if (check(targetX, targetY)) return { x: targetX, y: targetY };

  // Spiral search outward from target spot
  for (let radius = 16; radius <= 420; radius += 16) {
    const steps = Math.max(12, Math.floor((2 * Math.PI * radius) / 20));
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const cx = targetX + Math.cos(a) * radius;
      const cy = targetY + Math.sin(a) * radius;
      if (check(cx, cy)) return { x: cx, y: cy };
    }
  }

  // Fallback scan across bounds
  const { minX, minY, maxX, maxY } = compiled.bounds;
  for (let y = minY + 30; y <= maxY - 30; y += 22) {
    for (let x = minX + 30; x <= maxX - 30; x += 22) {
      if (check(x, y)) return { x, y };
    }
  }
  return { x: targetX, y: targetY };
}

/**
 * Intersects line segment P(t) = A + t*(B - A), t in [0, 1], with circle (cx, cy, r).
 * Returns [tStart, tEnd] clamped to [0, 1], or null if no intersection.
 */
function segmentCircleInterval(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): [number, number] | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fx = x1 - cx;
  const fy = y1 - cy;
  const a = dx * dx + dy * dy;
  if (a < 1e-9) return null;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t0 = (-b - sqrtD) / (2 * a);
  const t1 = (-b + sqrtD) / (2 * a);
  if (t1 <= 0 || t0 >= 1) return null;
  return [Math.max(0, t0), Math.min(1, t1)];
}

/**
 * Compiles a JSON stage definition into playable cushion segments with inward normals,
 * pocket mouth cutouts, rounded jaw knuckles, and bounding boxes.
 */
export function compileTable(stage: StageDefinition): CompiledTable {
  const outerPolygons: [number, number][][] = [];
  const holePolygons: [number, number][][] = [];
  const segments: CushionSegment[] = [];
  const knuckles: JawKnuckle[] = [];

  let minX = LOGICAL_WIDTH;
  let minY = LOGICAL_HEIGHT;
  let maxX = 0;
  let maxY = 0;

  const pockets: PocketDef[] = stage.pockets.map((p) => ({ ...p }));

  for (const poly of stage.playablePolygons) {
    const verts = normalizePolygonVertices(poly);
    if (verts.length < 3) continue;

    if (poly.winding === 'CCW') {
      outerPolygons.push(verts);
      for (const [vx, vy] of verts) {
        if (vx < minX) minX = vx;
        if (vy < minY) minY = vy;
        if (vx > maxX) maxX = vx;
        if (vy > maxY) maxY = vy;
      }
    } else {
      holePolygons.push(verts);
    }

    const isIsland = poly.winding === 'CW';
    const n = verts.length;

    for (let i = 0; i < n; i += 1) {
      const [ax, ay] = verts[i];
      const [bx, by] = verts[(i + 1) % n];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;

      // Inward normal pointing into the playable felt
      const nx = -dy / len;
      const ny = dx / len;

      // Collect cut intervals from all pockets whose mouth intersects this cushion
      const cuts: [number, number][] = [];
      for (const p of pockets) {
        // Mouth opening slightly wider than pocket radius for smooth entry
        const mouthR = p.r * 1.18;
        const interval = segmentCircleInterval(ax, ay, bx, by, p.x, p.y, mouthR);
        if (interval) {
          cuts.push(interval);
        }
      }

      if (cuts.length === 0) {
        segments.push({ x1: ax, y1: ay, x2: bx, y2: by, nx, ny, length: len, isIsland });
        continue;
      }

      // Merge overlapping cut intervals
      cuts.sort((u, v) => u[0] - v[0]);
      const merged: [number, number][] = [cuts[0]];
      for (let k = 1; k < cuts.length; k += 1) {
        const last = merged[merged.length - 1];
        if (cuts[k][0] <= last[1]) {
          last[1] = Math.max(last[1], cuts[k][1]);
        } else {
          merged.push(cuts[k]);
        }
      }

      // Subtract merged cuts from [0, 1] to obtain remaining solid cushion pieces
      let cursor = 0;
      const pieces: Array<{ t0: number; t1: number; cutStart: boolean; cutEnd: boolean }> = [];
      for (const [c0, c1] of merged) {
        if (c0 - cursor > 1e-4) {
          pieces.push({ t0: cursor, t1: c0, cutStart: cursor > 0, cutEnd: true });
        }
        cursor = Math.max(cursor, c1);
      }
      if (1 - cursor > 1e-4) {
        pieces.push({ t0: cursor, t1: 1, cutStart: cursor > 0, cutEnd: false });
      }

      const knuckleR = 4.5;
      for (const piece of pieces) {
        const sx1 = ax + dx * piece.t0;
        const sy1 = ay + dy * piece.t0;
        const sx2 = ax + dx * piece.t1;
        const sy2 = ay + dy * piece.t1;
        const segLen = Math.hypot(sx2 - sx1, sy2 - sy1);
        if (segLen < 2) continue;

        segments.push({
          x1: sx1,
          y1: sy1,
          x2: sx2,
          y2: sy2,
          nx,
          ny,
          length: segLen,
          isIsland,
        });

        // Add rounded jaw knuckles at pocket mouth cut endpoints (recessed slightly into rail)
        if (piece.cutStart) {
          knuckles.push({
            x: sx1 - nx * knuckleR,
            y: sy1 - ny * knuckleR,
            r: knuckleR,
          });
        }
        if (piece.cutEnd) {
          knuckles.push({
            x: sx2 - nx * knuckleR,
            y: sy2 - ny * knuckleR,
            r: knuckleR,
          });
        }
      }
    }
  }

  if (minX > maxX) {
    minX = 100;
    minY = 100;
    maxX = 1000;
    maxY = 580;
  }

  return {
    outerPolygons,
    holePolygons,
    segments,
    knuckles,
    pockets,
    bounds: { minX, minY, maxX, maxY },
  };
}

export interface CushionChainVertex {
  x: number;
  y: number;
  /** Outward miter vector: multiply by outward distance `d` to get exact parallel offset point */
  ox: number;
  oy: number;
  /** Unit averaged outward normal (for smooth lighting normals around curves) */
  nxOut: number;
  nyOut: number;
  /** Unsigned exterior turn angle in radians at this vertex (0 = straight/smooth, PI/2 = 90 deg corner) */
  turnAngle: number;
}

export interface CushionChain {
  isIsland: boolean;
  closed: boolean;
  vertices: CushionChainVertex[];
  segments: CushionSegment[];
}

/**
 * Groups compiled cushion segments into contiguous ordered chains (splitting only at pocket mouths)
 * and computes exact clamped miter vectors so 2D & 3D curved rails, cushions, and LED strips
 * render as continuous, gap-free, perfectly circular profiles.
 */
export function buildCushionChains(segments: CushionSegment[]): CushionChain[] {
  const EPS = 1.5;
  const rawChains: { isIsland: boolean; segs: CushionSegment[] }[] = [];

  for (const seg of segments) {
    const lastChain = rawChains[rawChains.length - 1];
    if (lastChain && lastChain.isIsland === seg.isIsland) {
      const prevSeg = lastChain.segs[lastChain.segs.length - 1];
      if (Math.hypot(prevSeg.x2 - seg.x1, prevSeg.y2 - seg.y1) < EPS) {
        lastChain.segs.push(seg);
        continue;
      }
    }
    rawChains.push({ isIsland: seg.isIsland, segs: [seg] });
  }

  // Merge wrap-around chains (when a polygon's last segment connects seamlessly back to its first)
  let mergedAny = true;
  while (mergedAny) {
    mergedAny = false;
    for (let i = 0; i < rawChains.length; i += 1) {
      const a = rawChains[i];
      const aEnd = a.segs[a.segs.length - 1];
      for (let j = 0; j < rawChains.length; j += 1) {
        if (i === j) continue;
        const b = rawChains[j];
        if (a.isIsland !== b.isIsland) continue;
        const bStart = b.segs[0];
        if (Math.hypot(aEnd.x2 - bStart.x1, aEnd.y2 - bStart.y1) < EPS) {
          a.segs.push(...b.segs);
          rawChains.splice(j, 1);
          mergedAny = true;
          break;
        }
      }
      if (mergedAny) break;
    }
  }

  const chains: CushionChain[] = [];
  for (const rc of rawChains) {
    const segs = rc.segs;
    const m = segs.length;
    if (m === 0) continue;
    const first = segs[0];
    const last = segs[m - 1];
    const closed = m >= 3 && Math.hypot(last.x2 - first.x1, last.y2 - first.y1) < EPS;
    const vertexCount = closed ? m : m + 1;
    const vertices: CushionChainVertex[] = [];

    for (let i = 0; i < vertexCount; i += 1) {
      const x = i < m ? segs[i].x1 : last.x2;
      const y = i < m ? segs[i].y1 : last.y2;

      const prevSeg = i > 0 ? segs[i - 1] : closed ? last : null;
      const nextSeg = i < m ? segs[i] : closed ? first : null;

      if (prevSeg && nextSeg) {
        const o1x = -prevSeg.nx;
        const o1y = -prevSeg.ny;
        const o2x = -nextSeg.nx;
        const o2y = -nextSeg.ny;
        const dot = Math.max(-1, Math.min(1, o1x * o2x + o1y * o2y));
        const turnAngle = Math.acos(dot);

        const bx = o1x + o2x;
        const by = o1y + o2y;
        const blen = Math.hypot(bx, by);
        if (blen < 1e-4) {
          vertices.push({ x, y, ox: o1x, oy: o1y, nxOut: o1x, nyOut: o1y, turnAngle });
        } else {
          const ux = bx / blen;
          const uy = by / blen;
          const cosHalf = ux * o1x + uy * o1y;
          const miterScale = Math.min(1.85, 1 / Math.max(0.25, cosHalf));
          vertices.push({
            x,
            y,
            ox: ux * miterScale,
            oy: uy * miterScale,
            nxOut: ux,
            nyOut: uy,
            turnAngle,
          });
        }
      } else {
        const ref = nextSeg ?? prevSeg!;
        const ox = -ref.nx;
        const oy = -ref.ny;
        vertices.push({ x, y, ox, oy, nxOut: ox, nyOut: oy, turnAngle: 0 });
      }
    }

    chains.push({
      isIsland: rc.isIsland,
      closed,
      vertices,
      segments: segs,
    });
  }

  return chains;
}
