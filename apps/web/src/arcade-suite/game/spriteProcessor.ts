/**
 * Browser-Native Sprite Sheet Processor (adapted from Apache-2.0 aldegad/sprite-gen pipeline)
 *
 * Stages:
 *   1. prepareSpriteMatte     — Corner flood-fill / chroma-key alpha cleanup + fringe despill
 *   2. extractSpriteComponents — 4-connected component BFS frame slicing (or fixed grid columns)
 *   3. computeAlignedFrames   — Integer bounding box + bottom-center foot anchor layout
 *   4. composeAlignedAtlasCanvas / composePixelFramesToAtlas — Horizontal WebP atlas + SpriteSheetConfig
 */
import type { SpriteSheetConfig, SpriteSheetFrame } from './gameSpec';

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type SpriteMatteMode = 'auto-corner' | 'chroma' | 'keep-alpha';
export type SpriteSliceMode = 'connected' | 'grid';

export interface PrepareMatteOptions {
  mode: SpriteMatteMode;
  chromaHex?: string;
  tolerance?: number; // 0..100 Euclidean RGB distance (default 34)
}

export interface ExtractComponentsOptions {
  mode: SpriteSliceMode;
  gridCols?: number;
  alphaThreshold?: number;
  minArea?: number;
}

export interface ComponentBox {
  x: number;
  y: number;
  w: number;
  h: number;
  area: number;
}

export interface AlignedFrameLayout {
  source: ComponentBox;
  destX: number;
  destY: number;
  cellW: number;
  cellH: number;
  anchorX: number;
  anchorY: number;
}

export interface ComposedAtlasResult {
  atlasDataUrl: string;
  byteSize: number;
  spriteSheet: SpriteSheetConfig;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 0, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function colorDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function estimateBorderBgColor(buf: PixelBuffer): [number, number, number] {
  const { data, width, height } = buf;
  const samples: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [0, Math.floor(height / 2)],
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  for (const [sx, sy] of samples) {
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    const idx = (sy * width + sx) * 4;
    if ((data[idx + 3] ?? 0) < 16) continue;
    rSum += data[idx] ?? 0;
    gSum += data[idx + 1] ?? 0;
    bSum += data[idx + 2] ?? 0;
    count++;
  }
  if (count === 0) return [0, 0, 0];
  return [Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count)];
}

/**
 * Removes background matte pixels cleanly without punching holes inside the character.
 * In `auto-corner` mode, runs BFS flood-fill starting strictly from transparent/perimeter pixels.
 */
export function prepareSpriteMatte(buf: PixelBuffer, options: PrepareMatteOptions): PixelBuffer {
  const { width, height } = buf;
  const out = new Uint8ClampedArray(buf.data);
  if (options.mode === 'keep-alpha' || width <= 0 || height <= 0) {
    return { data: out, width, height };
  }

  const tol = Math.max(4, Math.min(140, options.tolerance ?? 36));
  const tolSq = tol * tol * 3;
  const featherSq = Math.round(tol * 1.35) ** 2 * 3;

  const [bgR, bgG, bgB] =
    options.mode === 'chroma'
      ? parseHexRgb(options.chromaHex ?? '#FF00FF')
      : estimateBorderBgColor(buf);

  if (options.mode === 'chroma') {
    for (let i = 0; i < width * height; i++) {
      const idx = i * 4;
      if ((out[idx + 3] ?? 0) === 0) continue;
      const dSq = colorDistSq(out[idx]!, out[idx + 1]!, out[idx + 2]!, bgR, bgG, bgB);
      if (dSq <= tolSq) {
        out[idx + 3] = 0;
      } else if (dSq <= featherSq) {
        const ratio = (dSq - tolSq) / Math.max(1, featherSq - tolSq);
        out[idx + 3] = Math.round((out[idx + 3] ?? 255) * Math.max(0, Math.min(1, ratio)));
      }
    }
    return { data: out, width, height };
  }

  // Auto-corner BFS flood-fill from image edges + existing transparent border pixels
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryPushBorder = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    const a = out[idx + 3] ?? 0;
    if (a < 16 || colorDistSq(out[idx]!, out[idx + 1]!, out[idx + 2]!, bgR, bgG, bgB) <= tolSq) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryPushBorder(x, 0);
    tryPushBorder(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryPushBorder(0, y);
    tryPushBorder(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++]!;
    out[pos * 4 + 3] = 0;
    const cx = pos % width;
    const cy = (pos - cx) / width;

    const neighbors: Array<[number, number]> = [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const npos = ny * width + nx;
      if (visited[npos]) continue;
      const nidx = npos * 4;
      const na = out[nidx + 3] ?? 0;
      if (na < 16 || colorDistSq(out[nidx]!, out[nidx + 1]!, out[nidx + 2]!, bgR, bgG, bgB) <= tolSq) {
        visited[npos] = 1;
        queue[tail++] = npos;
      }
    }
  }

  return { data: out, width, height };
}

function tightenBox(
  data: Uint8ClampedArray,
  imgW: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  alphaThreshold: number
): ComponentBox | null {
  let minX = x0 + w;
  let minY = y0 + h;
  let maxX = -1;
  let maxY = -1;
  let area = 0;

  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const a = data[(y * imgW + x) * 4 + 3] ?? 0;
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        area++;
      }
    }
  }
  if (area === 0 || maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, area };
}

/**
 * Slices an image into distinct frame bounding boxes using 4-connected component BFS
 * (merging separated character accessories/heads in the same X column span) or fixed grid columns.
 */
export function extractSpriteComponents(
  buf: PixelBuffer,
  options: ExtractComponentsOptions
): ComponentBox[] {
  const { data, width, height } = buf;
  if (width <= 0 || height <= 0) return [];
  const alphaThreshold = options.alphaThreshold ?? 18;
  const minArea = options.minArea ?? Math.max(8, Math.floor((width * height) / 2500));

  if (options.mode === 'grid') {
    const cols = Math.max(1, Math.min(16, Math.round(options.gridCols ?? 4)));
    const colW = Math.floor(width / cols);
    const boxes: ComponentBox[] = [];
    for (let c = 0; c < cols; c++) {
      const startX = c * colW;
      const spanW = c === cols - 1 ? width - startX : colW;
      const box = tightenBox(data, width, startX, 0, spanW, height, alphaThreshold);
      if (box && box.area >= minArea) {
        boxes.push(box);
      }
    }
    return boxes.slice(0, 16);
  }

  // 4-connected component BFS over opaque pixels
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const rawComponents: ComponentBox[] = [];

  for (let sy = 0; sy < height; sy++) {
    for (let sx = 0; sx < width; sx++) {
      const startPos = sy * width + sx;
      if (visited[startPos]) continue;
      if ((data[startPos * 4 + 3] ?? 0) < alphaThreshold) continue;

      let head = 0;
      let tail = 0;
      visited[startPos] = 1;
      queue[tail++] = startPos;

      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;
      let area = 0;

      while (head < tail) {
        const pos = queue[head++]!;
        const cx = pos % width;
        const cy = (pos - cx) / width;
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors: Array<[number, number]> = [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const npos = ny * width + nx;
          if (visited[npos]) continue;
          if ((data[npos * 4 + 3] ?? 0) >= alphaThreshold) {
            visited[npos] = 1;
            queue[tail++] = npos;
          }
        }
      }

      if (area >= minArea) {
        rawComponents.push({
          x: minX,
          y: minY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
          area,
        });
      }
    }
  }

  if (rawComponents.length === 0) return [];

  // Sort left-to-right and merge detached fragments belonging to the same character pose column
  rawComponents.sort((a, b) => a.x - b.x || a.y - b.y);
  const merged: ComponentBox[] = [];
  for (const box of rawComponents) {
    const prev = merged[merged.length - 1];
    if (!prev) {
      merged.push({ ...box });
      continue;
    }
    const prevRight = prev.x + prev.w;
    const boxRight = box.x + box.w;
    const overlapX = Math.min(prevRight, boxRight) - Math.max(prev.x, box.x);
    const minW = Math.min(prev.w, box.w);
    const centerDist = Math.abs(prev.x + prev.w * 0.5 - (box.x + box.w * 0.5));
    if (overlapX > minW * 0.25 || centerDist < Math.max(8, Math.min(prev.w, box.w) * 0.45)) {
      const nextX = Math.min(prev.x, box.x);
      const nextY = Math.min(prev.y, box.y);
      const nextRight = Math.max(prevRight, boxRight);
      const nextBottom = Math.max(prev.y + prev.h, box.y + box.h);
      prev.x = nextX;
      prev.y = nextY;
      prev.w = nextRight - nextX;
      prev.h = nextBottom - nextY;
      prev.area += box.area;
    } else {
      merged.push({ ...box });
    }
  }

  return merged.slice(0, 16);
}

/**
 * Computes uniform integer cell sizing and bottom-center foot-aligned coordinates
 * matching the aldegad/sprite-gen alignment contract so characters never jitter vertically.
 */
export function computeAlignedFrames(
  boxes: ComponentBox[],
  options?: { padding?: number; minCellSize?: number; maxCellSize?: number }
): { cellW: number; cellH: number; layouts: AlignedFrameLayout[] } {
  const padding = Math.max(0, Math.round(options?.padding ?? 4));
  const minCell = options?.minCellSize ?? 24;
  const maxCell = options?.maxCellSize ?? 128;

  if (boxes.length === 0) {
    return { cellW: 64, cellH: 64, layouts: [] };
  }

  let maxW = 1;
  let maxH = 1;
  for (const b of boxes) {
    if (b.w > maxW) maxW = b.w;
    if (b.h > maxH) maxH = b.h;
  }

  const rawSpan = Math.max(maxW, maxH) + padding * 2;
  const cellSize = Math.max(minCell, Math.min(maxCell, rawSpan));

  const layouts: AlignedFrameLayout[] = boxes.map((src) => {
    const scale = Math.min(1, (cellSize - padding * 2) / Math.max(src.w, src.h));
    const drawW = Math.max(1, Math.round(src.w * scale));
    const drawH = Math.max(1, Math.round(src.h * scale));
    const destX = Math.round((cellSize - drawW) / 2);
    const destY = Math.max(0, cellSize - padding - drawH);
    return {
      source: src,
      destX,
      destY,
      cellW: cellSize,
      cellH: cellSize,
      anchorX: 0.5,
      anchorY: 1.0,
    };
  });

  return { cellW: cellSize, cellH: cellSize, layouts };
}

function encodeCanvasAsCompactAtlas(canvas: HTMLCanvasElement): { dataUrl: string; byteSize: number } {
  let dataUrl = canvas.toDataURL('image/webp', 0.9);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/png');
  }
  const b64 = dataUrl.split(',')[1] ?? '';
  const byteSize = Math.floor((b64.length * 3) / 4);
  return { dataUrl, byteSize };
}

/**
 * Renders extracted frames onto a compact horizontal WebP atlas `<canvas>` and returns SpriteSheetConfig.
 */
export function composeAlignedAtlasCanvas(
  sourceCanvas: HTMLCanvasElement,
  boxes: ComponentBox[],
  options: { pixelated: boolean; fps: number; cellSizeLimit?: number }
): ComposedAtlasResult {
  const { cellW, cellH, layouts } = computeAlignedFrames(boxes, {
    padding: 4,
    minCellSize: 32,
    maxCellSize: options.cellSizeLimit ?? 96,
  });

  const count = Math.max(1, layouts.length);
  const atlas = document.createElement('canvas');
  atlas.width = cellW * count;
  atlas.height = cellH;
  const ctx = atlas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for sprite atlas.');
  }
  ctx.imageSmoothingEnabled = !options.pixelated;

  const frames: SpriteSheetFrame[] = [];
  layouts.forEach((layout, idx) => {
    const offsetX = idx * cellW;
    const scale = Math.min(1, (cellW - 8) / Math.max(layout.source.w, layout.source.h));
    const drawW = Math.max(1, Math.round(layout.source.w * scale));
    const drawH = Math.max(1, Math.round(layout.source.h * scale));
    ctx.drawImage(
      sourceCanvas,
      layout.source.x,
      layout.source.y,
      layout.source.w,
      layout.source.h,
      offsetX + layout.destX,
      layout.destY,
      drawW,
      drawH
    );
    frames.push({
      x: offsetX,
      y: 0,
      w: cellW,
      h: cellH,
      anchorX: layout.anchorX,
      anchorY: layout.anchorY,
    });
  });

  const { dataUrl, byteSize } = encodeCanvasAsCompactAtlas(atlas);
  return {
    atlasDataUrl: dataUrl,
    byteSize,
    spriteSheet: {
      atlasUrl: dataUrl,
      frameW: cellW,
      frameH: cellH,
      frames,
      fps: Math.max(1, Math.min(24, Math.round(options.fps || 8))),
      pixelated: options.pixelated,
      animations: {
        idle: [0, frames.length],
        move: [0, frames.length],
      },
    },
  };
}

export interface WalkCyclePoseSpec {
  scaleX: number;
  scaleY: number;
  offsetY: number;
  tiltRad: number;
  legShiftX: number;
}

export const SINGLE_SPRITE_WALK_POSES: readonly WalkCyclePoseSpec[] = [
  { scaleX: 1.0, scaleY: 1.0, offsetY: 0, tiltRad: 0, legShiftX: 0 },
  { scaleX: 0.98, scaleY: 1.03, offsetY: -2, tiltRad: 0.045, legShiftX: 3 },
  { scaleX: 1.03, scaleY: 0.96, offsetY: 1, tiltRad: 0, legShiftX: 0 },
  { scaleX: 0.98, scaleY: 1.03, offsetY: -2, tiltRad: -0.045, legShiftX: -3 },
];

/**
 * Synthesizes a 4-frame animated walk-cycle sprite atlas from a single isolated character box
 * by applying foot-anchored bounce/squash-stretch to the torso and alternating stride shift to legs.
 */
export function composeSingleSpriteAnimatedWalkAtlas(
  sourceCanvas: HTMLCanvasElement,
  box: ComponentBox,
  options: { pixelated: boolean; fps: number; cellSizeLimit?: number }
): ComposedAtlasResult {
  const { cellW, cellH, layouts } = computeAlignedFrames([box], {
    padding: 6,
    minCellSize: 40,
    maxCellSize: options.cellSizeLimit ?? 96,
  });
  const baseLayout = layouts[0]!;
  const scale = Math.min(1, (cellW - 12) / Math.max(box.w, box.h));
  const drawW = Math.max(4, Math.round(box.w * scale));
  const drawH = Math.max(4, Math.round(box.h * scale));
  const splitSrcY = Math.max(1, Math.round(box.h * 0.7));
  const splitDrawH = Math.max(2, Math.round(drawH * 0.7));

  const count = SINGLE_SPRITE_WALK_POSES.length;
  const atlas = document.createElement('canvas');
  atlas.width = cellW * count;
  atlas.height = cellH;
  const ctx = atlas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for walk-cycle synthesis.');
  }
  ctx.imageSmoothingEnabled = !options.pixelated;

  const frames: SpriteSheetFrame[] = [];
  SINGLE_SPRITE_WALK_POSES.forEach((pose, idx) => {
    const offsetX = idx * cellW;
    const footX = offsetX + cellW * 0.5;
    const footY = cellH - 6;

    // 1. Draw bottom 30% (legs/hooves/feet) with alternating stride offset
    ctx.save();
    ctx.drawImage(
      sourceCanvas,
      box.x,
      box.y + splitSrcY,
      box.w,
      Math.max(1, box.h - splitSrcY),
      Math.round(offsetX + (cellW - drawW) / 2 + pose.legShiftX),
      Math.round(footY - (drawH - splitDrawH)),
      drawW,
      Math.max(1, drawH - splitDrawH)
    );
    ctx.restore();

    // 2. Draw top 70% (torso/head/horns/arms) anchored cleanly above legs with squash, bounce & tilt
    ctx.save();
    ctx.translate(footX, footY - (drawH - splitDrawH) + pose.offsetY);
    ctx.rotate(pose.tiltRad);
    ctx.scale(pose.scaleX, pose.scaleY);
    ctx.drawImage(
      sourceCanvas,
      box.x,
      box.y,
      box.w,
      splitSrcY,
      -drawW / 2,
      -splitDrawH,
      drawW,
      splitDrawH
    );
    ctx.restore();

    frames.push({
      x: offsetX,
      y: 0,
      w: cellW,
      h: cellH,
      anchorX: baseLayout.anchorX,
      anchorY: baseLayout.anchorY,
    });
  });

  const { dataUrl, byteSize } = encodeCanvasAsCompactAtlas(atlas);
  return {
    atlasDataUrl: dataUrl,
    byteSize,
    spriteSheet: {
      atlasUrl: dataUrl,
      frameW: cellW,
      frameH: cellH,
      frames,
      fps: Math.max(1, Math.min(24, Math.round(options.fps || 8))),
      pixelated: options.pixelated,
      animations: {
        idle: [0, 2],
        move: [0, frames.length],
      },
    },
  };
}

/**
 * Converts 16×16 hex-grid pixel frames directly into a crisp WebP/PNG sprite atlas + config.
 */
export function composePixelFramesToAtlas(
  pixelFrames: Array<Array<Array<string | null>>>,
  options?: { pixelScale?: number; fps?: number }
): ComposedAtlasResult {
  const count = Math.max(1, Math.min(8, pixelFrames.length));
  const gridSize = Math.max(8, Math.min(32, pixelFrames[0]?.length ?? 16));
  const pixelScale = Math.max(2, Math.min(6, Math.round(options?.pixelScale ?? 4)));
  const cellW = gridSize * pixelScale;
  const cellH = gridSize * pixelScale;

  const atlas = document.createElement('canvas');
  atlas.width = cellW * count;
  atlas.height = cellH;
  const ctx = atlas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for pixel sprite.');
  }
  ctx.imageSmoothingEnabled = false;

  const frames: SpriteSheetFrame[] = [];
  for (let f = 0; f < count; f++) {
    const grid = pixelFrames[f] ?? [];
    const offsetX = f * cellW;
    for (let y = 0; y < gridSize; y++) {
      const row = grid[y] ?? [];
      for (let x = 0; x < gridSize; x++) {
        const color = row[x];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(offsetX + x * pixelScale, y * pixelScale, pixelScale, pixelScale);
      }
    }
    frames.push({
      x: offsetX,
      y: 0,
      w: cellW,
      h: cellH,
      anchorX: 0.5,
      anchorY: 0.9,
    });
  }

  const { dataUrl, byteSize } = encodeCanvasAsCompactAtlas(atlas);
  return {
    atlasDataUrl: dataUrl,
    byteSize,
    spriteSheet: {
      atlasUrl: dataUrl,
      frameW: cellW,
      frameH: cellH,
      frames,
      fps: Math.max(1, Math.min(24, Math.round(options?.fps ?? 6))),
      pixelated: true,
      animations: {
        idle: [0, frames.length],
        move: [0, frames.length],
      },
    },
  };
}
