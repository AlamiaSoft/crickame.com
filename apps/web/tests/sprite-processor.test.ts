import { describe, expect, it } from 'vitest';
import { sanitizeSpriteSheet } from '@crickiq/game-engine';
import {
  computeAlignedFrames,
  extractSpriteComponents,
  prepareSpriteMatte,
  SINGLE_SPRITE_WALK_POSES,
  type PixelBuffer,
} from '../src/arcade-suite/game/spriteProcessor';

function makeSolidBuffer(width: number, height: number, rgba: [number, number, number, number]): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = rgba[0];
    data[i * 4 + 1] = rgba[1];
    data[i * 4 + 2] = rgba[2];
    data[i * 4 + 3] = rgba[3];
  }
  return { data, width, height };
}

function paintRect(
  buf: PixelBuffer,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rgba: [number, number, number, number]
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const idx = (y * buf.width + x) * 4;
      buf.data[idx] = rgba[0];
      buf.data[idx + 1] = rgba[1];
      buf.data[idx + 2] = rgba[2];
      buf.data[idx + 3] = rgba[3];
    }
  }
}

describe('Sprite Creator Processor (aldegad/sprite-gen TypeScript port)', () => {
  it('removes outer border matte via corner flood-fill without erasing enclosed interior pixels', () => {
    const buf = makeSolidBuffer(16, 16, [255, 0, 255, 255]); // magenta backdrop
    // Closed dark character outline box
    paintRect(buf, 4, 4, 8, 8, [20, 30, 50, 255]);
    // Enclosed interior magenta jewel inside character (should NOT be erased by border flood-fill)
    paintRect(buf, 7, 7, 2, 2, [255, 0, 255, 255]);

    const cleaned = prepareSpriteMatte(buf, { mode: 'auto-corner', tolerance: 24 });
    // Corner pixel (0,0) became transparent
    expect(cleaned.data[3]).toBe(0);
    // Enclosed interior pixel (7,7) stayed opaque
    expect(cleaned.data[(7 * 16 + 7) * 4 + 3]).toBe(255);
  });

  it('extracts separated sprite poses via 4-connected BFS without clipping protrusions', () => {
    const buf = makeSolidBuffer(64, 24, [0, 0, 0, 0]);
    // Frame 1 at x=4..15, y=4..17 + separated sword tip floating 1px right at x=16..18
    paintRect(buf, 4, 4, 12, 14, [56, 189, 248, 255]);
    paintRect(buf, 15, 6, 4, 3, [250, 204, 21, 255]);
    // Frame 2 clearly separated at x=36..49, y=6..19 (different height)
    paintRect(buf, 36, 6, 14, 14, [34, 197, 94, 255]);

    const boxes = extractSpriteComponents(buf, { mode: 'connected', minArea: 10 });
    expect(boxes).toHaveLength(2);
    // Sword protrusion preserved inside frame 1 bounding box
    expect(boxes[0]!.x).toBe(4);
    expect(boxes[0]!.w).toBe(15); // spans 4..18 inclusive
    expect(boxes[1]!.x).toBe(36);

    // Aligns both frames to common integer cell anchored on feet
    const aligned = computeAlignedFrames(boxes, { padding: 4, minCellSize: 24 });
    expect(aligned.cellW).toBe(aligned.cellH);
    expect(aligned.layouts).toHaveLength(2);
    expect(aligned.layouts[0]!.anchorY).toBe(1.0);
    expect(aligned.layouts[1]!.destY).toBe(aligned.cellH - 4 - boxes[1]!.h);

    // Fixed grid slicing mode also extracts 2 frames
    const gridBoxes = extractSpriteComponents(buf, { mode: 'grid', gridCols: 2, minArea: 10 });
    expect(gridBoxes).toHaveLength(2);
  });

  it('validates and sanitizes SpriteSheetConfig URLs strictly', () => {
    const valid = sanitizeSpriteSheet({
      atlasUrl: '/api/studio/sprites/spr_demo_01.webp',
      frameW: 64,
      frameH: 64,
      frames: [{ x: 0, y: 0, w: 64, h: 64, anchorX: 0.5, anchorY: 1 }],
      fps: 10,
      pixelated: true,
    });
    expect(valid?.atlasUrl).toBe('/api/studio/sprites/spr_demo_01.webp');
    expect(valid?.fps).toBe(10);

    const unsafe = sanitizeSpriteSheet({
      atlasUrl: 'javascript:alert(1)',
      frameW: 64,
      frameH: 64,
      frames: [{ x: 0, y: 0, w: 64, h: 64 }],
      fps: 8,
    });
    expect(unsafe).toBeUndefined();
  });

  it('defines 4 distinct foot-anchored walk poses for single-frame auto-animation', () => {
    expect(SINGLE_SPRITE_WALK_POSES).toHaveLength(4);
    expect(SINGLE_SPRITE_WALK_POSES[1]!.legShiftX).not.toBe(0);
    expect(SINGLE_SPRITE_WALK_POSES[3]!.legShiftX).toBe(-SINGLE_SPRITE_WALK_POSES[1]!.legShiftX);
  });
});
