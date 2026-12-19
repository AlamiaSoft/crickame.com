import { describe, expect, it } from 'vitest';
import {
  getIsoBlockFaces,
  hitTestFloorCell,
  hitTestIsoBlocks,
  normalizeCanvasPointer,
  pointInQuad,
  projectIsoPoint,
  sortBlocksBackToFront,
  type HitTestableIsoBlock,
  type IsoMetrics,
} from '../src/games/gridlock-hit-test';

const MOBILE_ISO: IsoMetrics = {
  originX: 195,
  originY: 220,
  tileW: 62,
  tileH: 62 * 0.54,
  blockH: 62 * 0.44,
};

const DESKTOP_ISO: IsoMetrics = {
  originX: 640,
  originY: 190,
  tileW: 108,
  tileH: 108 * 0.54,
  blockH: 108 * 0.44,
};

describe('GridLock Isometric exact-face hit-testing', () => {
  it('hits the front block upper top face instead of falling through to the block behind it', () => {
    const blocks: HitTestableIsoBlock[] = [
      { id: 'back', visR: 0, visC: 0, w: 1, h: 1, liftZ: 0 },
      { id: 'front', visR: 1, visC: 1, w: 1, h: 1, liftZ: 0 },
    ];

    for (const iso of [MOBILE_ISO, DESKTOP_ISO]) {
      const frontFaces = getIsoBlockFaces(blocks[1]!, iso);
      // Sample the upper vertex neighborhood of the front block's top face (where the old 0.75*blockH slice missed)
      const upperTopX = frontFaces.top[0].x;
      const upperTopY = frontFaces.top[0].y + 4;
      expect(pointInQuad(upperTopX, upperTopY, frontFaces.top)).toBe(true);
      expect(hitTestIsoBlocks(blocks, iso, upperTopX, upperTopY)?.id).toBe('front');

      // Sample center of the front block's left and right vertical side faces
      const leftCx = (frontFaces.left[0].x + frontFaces.left[2].x) * 0.5;
      const leftCy = (frontFaces.left[0].y + frontFaces.left[2].y) * 0.5;
      expect(hitTestIsoBlocks(blocks, iso, leftCx, leftCy)?.id).toBe('front');

      const rightCx = (frontFaces.right[0].x + frontFaces.right[2].x) * 0.5;
      const rightCy = (frontFaces.right[0].y + frontFaces.right[2].y) * 0.5;
      expect(hitTestIsoBlocks(blocks, iso, rightCx, rightCy)?.id).toBe('front');
    }
  });

  it('hits visible upper portion of a back block when it is not occluded', () => {
    const blocks: HitTestableIsoBlock[] = [
      { id: 'back', visR: 0, visC: 0, w: 1, h: 1, liftZ: 0 },
      { id: 'front', visR: 1, visC: 1, w: 1, h: 1, liftZ: 0 },
    ];
    const backFaces = getIsoBlockFaces(blocks[0]!, MOBILE_ISO);
    const backTopCenter = {
      x: (backFaces.top[0].x + backFaces.top[2].x) * 0.5,
      y: (backFaces.top[0].y + backFaces.top[2].y) * 0.5,
    };
    expect(hitTestIsoBlocks(blocks, MOBILE_ISO, backTopCenter.x, backTopCenter.y)?.id).toBe('back');
  });

  it('resolves overlapping 2x1 and 1x2 blocks strictly in reverse painter order', () => {
    const backTall: HitTestableIsoBlock = { id: 'vio1', visR: 0, visC: 2, w: 1, h: 2, liftZ: 0 };
    const frontWide: HitTestableIsoBlock = { id: 'amb1', visR: 2, visC: 1, w: 2, h: 1, liftZ: 0 };
    const ordered = sortBlocksBackToFront([frontWide, backTall]);
    expect(ordered[0]!.id).toBe('vio1');
    expect(ordered[1]!.id).toBe('amb1');

    // Every sample point inside the frontWide top face resolves to frontWide
    const faces = getIsoBlockFaces(frontWide, MOBILE_ISO);
    for (let t = 0.2; t <= 0.8; t += 0.2) {
      const px = faces.top[0].x + (faces.top[2].x - faces.top[0].x) * t;
      const py = faces.top[0].y + (faces.top[2].y - faces.top[0].y) * t;
      expect(hitTestIsoBlocks([frontWide, backTall], MOBILE_ISO, px, py)?.id).toBe('amb1');
    }
  });

  it('normalizes pointer coordinates when CSS size differs from logical canvas size', () => {
    const pt = normalizeCanvasPointer(200, 300, { left: 10, top: 20, width: 380, height: 560 }, 390, 580);
    expect(pt.x).toBeCloseTo(((200 - 10) * 390) / 380, 4);
    expect(pt.y).toBeCloseTo(((300 - 20) * 580) / 560, 4);
  });

  it('maps floor cell taps accurately and rejects out-of-bounds taps', () => {
    const cellPt = projectIsoPoint(DESKTOP_ISO, 2.5, 1.5, 0);
    expect(hitTestFloorCell(DESKTOP_ISO, 4, cellPt.x, cellPt.y)).toEqual({ r: 2, c: 1 });
    expect(hitTestFloorCell(DESKTOP_ISO, 4, 0, 0)).toBeNull();
  });

  it('accounts for lifted Key Cube offset during idle hover', () => {
    const key: HitTestableIsoBlock = { id: 'key', visR: 0, visC: 0, w: 1, h: 1, liftZ: 18 };
    const faces = getIsoBlockFaces(key, MOBILE_ISO);
    const centerX = (faces.top[0].x + faces.top[2].x) * 0.5;
    const centerY = (faces.top[0].y + faces.top[2].y) * 0.5;
    expect(hitTestIsoBlocks([key], MOBILE_ISO, centerX, centerY)?.id).toBe('key');
  });
});
