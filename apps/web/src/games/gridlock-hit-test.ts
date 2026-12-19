/**
 * GridLock Isometric 3D — Shared Projection, Depth Sort & Exact Face Hit-Testing
 *
 * Guarantees pointer hit-testing uses the exact same painter's sort order and
 * exact 3D prism face quads (top, left, right) as `drawIsometricBlock()`,
 * eliminating mobile tap-offset bugs where upper top-face taps miss and fall
 * through to blocks behind/underneath.
 */

export interface IsoMetrics {
  originX: number;
  originY: number;
  tileW: number;
  tileH: number;
  blockH: number;
}

export interface IsoPoint {
  x: number;
  y: number;
}

export interface HitTestableIsoBlock {
  id: string;
  visR: number;
  visC: number;
  w: number;
  h: number;
  liftZ: number;
}

export interface IsoBlockFaces {
  top: [IsoPoint, IsoPoint, IsoPoint, IsoPoint];
  left: [IsoPoint, IsoPoint, IsoPoint, IsoPoint];
  right: [IsoPoint, IsoPoint, IsoPoint, IsoPoint];
}

export const ISO_BLOCK_GAP = 0.045;

export function projectIsoPoint(iso: IsoMetrics, r: number, c: number, z = 0): IsoPoint {
  return {
    x: iso.originX + (r - c) * (iso.tileW * 0.5),
    y: iso.originY + (r + c) * (iso.tileH * 0.5) - z,
  };
}

export function unprojectIsoPoint(iso: IsoMetrics, sx: number, sy: number, z = 0): { r: number; c: number } {
  const dx = sx - iso.originX;
  const dy = sy + z - iso.originY;
  const halfW = iso.tileW * 0.5;
  const halfH = iso.tileH * 0.5;
  return {
    r: (dx / halfW + dy / halfH) * 0.5,
    c: (dy / halfH - dx / halfW) * 0.5,
  };
}

/**
 * Normalizes a DOM pointer coordinate into canvas logical space even when CSS
 * width/height differs from internal buffer logical dimensions (common on mobile
 * DPR scaling / zoom / safe-area resize).
 */
export function normalizeCanvasPointer(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  logicalW: number,
  logicalH: number,
): IsoPoint {
  const scaleX = rect.width > 0 ? logicalW / rect.width : 1;
  const scaleY = rect.height > 0 ? logicalH / rect.height : 1;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

/**
 * Exact point-in-quad check using consistent signed cross products (works for
 * both CW and CCW convex quads). Includes small tolerance for hairline edge taps.
 */
export function pointInQuad(
  px: number,
  py: number,
  quad: readonly [IsoPoint, IsoPoint, IsoPoint, IsoPoint],
  tolerance = 1.0,
): boolean {
  let hasPos = false;
  let hasNeg = false;
  for (let i = 0; i < 4; i++) {
    const a = quad[i]!;
    const b = quad[(i + 1) % 4]!;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const edgeLen = Math.hypot(ex, ey);
    const cross = ex * (py - a.y) - ey * (px - a.x);
    const eps = tolerance * edgeLen;
    if (cross > eps) hasPos = true;
    else if (cross < -eps) hasNeg = true;
    if (hasPos && hasNeg) return false;
  }
  return true;
}

/**
 * Computes the exact screen-space top, left, and right quads for an isometric
 * block — vertex-for-vertex identical to `drawIsometricBlock()`.
 */
export function getIsoBlockFaces(
  block: Pick<HitTestableIsoBlock, 'visR' | 'visC' | 'w' | 'h' | 'liftZ'>,
  iso: IsoMetrics,
  gap = ISO_BLOCK_GAP,
): IsoBlockFaces {
  const zBase = block.liftZ;
  const h = iso.blockH;
  const r0 = block.visR + gap;
  const c0 = block.visC + gap;
  const r1 = block.visR + block.h - gap;
  const c1 = block.visC + block.w - gap;

  const bRight = projectIsoPoint(iso, r1, c0, zBase);
  const bBottom = projectIsoPoint(iso, r1, c1, zBase);
  const bLeft = projectIsoPoint(iso, r0, c1, zBase);

  const tTop = projectIsoPoint(iso, r0, c0, zBase + h);
  const tRight = projectIsoPoint(iso, r1, c0, zBase + h);
  const tBottom = projectIsoPoint(iso, r1, c1, zBase + h);
  const tLeft = projectIsoPoint(iso, r0, c1, zBase + h);

  return {
    top: [tTop, tRight, tBottom, tLeft],
    left: [tLeft, tBottom, bBottom, bLeft],
    right: [tBottom, tRight, bRight, bBottom],
  };
}

/**
 * Canonical back-to-front painter's sort shared by both renderer and hit-tester.
 */
export function sortBlocksBackToFront<T extends HitTestableIsoBlock>(blocks: readonly T[]): T[] {
  return [...blocks].sort((a, b) => {
    const depthA = a.visR + a.h * 0.5 + (a.visC + a.w * 0.5);
    const depthB = b.visR + b.h * 0.5 + (b.visC + b.w * 0.5);
    if (Math.abs(depthA - depthB) > 0.05) return depthA - depthB;
    return a.liftZ - b.liftZ;
  });
}

/**
 * Hits the front-most visible block face (`top`, `left`, or `right`) using exact
 * reverse painter's order.
 */
export function hitTestIsoBlocks<T extends HitTestableIsoBlock>(
  blocks: readonly T[],
  iso: IsoMetrics,
  sx: number,
  sy: number,
): T | null {
  const sorted = sortBlocksBackToFront(blocks);
  for (let i = sorted.length - 1; i >= 0; i--) {
    const blk = sorted[i]!;
    const faces = getIsoBlockFaces(blk, iso);
    if (
      pointInQuad(sx, sy, faces.top) ||
      pointInQuad(sx, sy, faces.left) ||
      pointInQuad(sx, sy, faces.right)
    ) {
      return blk;
    }
  }
  return null;
}

/**
 * Maps a screen tap to an integer board floor cell `(r, c)`, or `null` if out of bounds.
 */
export function hitTestFloorCell(
  iso: IsoMetrics,
  gridSize: number,
  sx: number,
  sy: number,
): { r: number; c: number } | null {
  const g = unprojectIsoPoint(iso, sx, sy, 0);
  const r = Math.floor(g.r);
  const c = Math.floor(g.c);
  if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return null;
  return { r, c };
}
