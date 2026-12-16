import { computeSignedArea, pointToSegmentDistSq } from '../game/pool/TableCompiler';
import { PolygonDef, WindingType } from '../game/pool/types';

/**
 * Interactive polygon tool utilities: vertex placement, closing detection,
 * edge midpoint splitting, and automatic winding normalization.
 */
export function normalizePolygonWinding(
  vertices: [number, number][],
  winding: WindingType
): PolygonDef {
  const verts = vertices.map(([x, y]): [number, number] => [Math.round(x), Math.round(y)]);
  if (verts.length >= 3) {
    const area = computeSignedArea(verts);
    if (winding === 'CCW' && area < 0) {
      verts.reverse();
    } else if (winding === 'CW' && area > 0) {
      verts.reverse();
    }
  }
  return { winding, vertices: verts };
}

export function isClosingClick(
  draft: [number, number][],
  x: number,
  y: number,
  threshold = 18
): boolean {
  if (draft.length < 3) return false;
  const [fx, fy] = draft[0];
  return Math.hypot(x - fx, y - fy) <= threshold;
}

/**
 * Tests if a click at (x, y) hit an existing edge midpoint so we can split that edge by inserting a vertex.
 */
export function findEdgeMidpointHit(
  polygons: PolygonDef[],
  x: number,
  y: number,
  radius = 12
): { polyIndex: number; insertIndex: number; point: [number, number] } | null {
  for (let pIdx = 0; pIdx < polygons.length; pIdx += 1) {
    const verts = polygons[pIdx].vertices;
    for (let i = 0; i < verts.length; i += 1) {
      const [ax, ay] = verts[i];
      const [bx, by] = verts[(i + 1) % verts.length];
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      if (Math.hypot(x - mx, y - my) <= radius) {
        return {
          polyIndex: pIdx,
          insertIndex: i + 1,
          point: [Math.round(mx), Math.round(my)],
        };
      }
    }
  }
  return null;
}

/**
 * Finds the nearest polygon edge for snapping pockets neatly onto cushions.
 */
export function snapPointToNearestCushion(
  polygons: PolygonDef[],
  x: number,
  y: number,
  snapDist = 24
): { x: number; y: number; snapped: boolean } {
  let bestDistSq = snapDist * snapDist;
  let bestX = x;
  let bestY = y;
  let snapped = false;

  for (const poly of polygons) {
    const verts = poly.vertices;
    for (let i = 0; i < verts.length; i += 1) {
      const [ax, ay] = verts[i];
      const [bx, by] = verts[(i + 1) % verts.length];
      const res = pointToSegmentDistSq(x, y, ax, ay, bx, by);
      if (res.distSq < bestDistSq) {
        bestDistSq = res.distSq;
        bestX = Math.round(res.cx);
        bestY = Math.round(res.cy);
        snapped = true;
      }
    }
  }
  return { x: bestX, y: bestY, snapped };
}
