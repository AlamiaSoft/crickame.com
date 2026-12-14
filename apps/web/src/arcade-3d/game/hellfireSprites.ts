/**
 * GAMEPAD.win — Hellfire Rider Custom Artwork Sprite Pipeline
 *
 * Loads the user-crafted Hellfire Bike & Hellfire Helmet WebP artworks,
 * strips any outer screenshot border pixels (hard margin crop + edge-seeded BFS),
 * removes dark studio/night backgrounds & road reflections with soft flame feathering,
 * levels the Hellcycle onto the road plane, extracts a circular rotating wheel-rim
 * sprite from the artwork so both wheels genuinely spin at 60fps in 3/4 perspective,
 * and pre-bakes skin-tinted offscreen canvases.
 */

import { getHellfireBikeSkin, type HellfireBikeSkinId, type HellfireWorldId } from './hellfireWorlds';

export const HELLFIRE_BIKE_ART_URL = '/assets/aistudio/hellfire-bike-optimized_39633e2e.webp';
export const HELLFIRE_HELMET_ART_URL = '/assets/aistudio/hellfire-helmet-optimized_86ea9034.webp';

export type HellfireEnemySpriteId =
  | 'rival_biker'
  | 'leaper_demon'
  | 'chaser_rider'
  | 'wraith'
  | 'boss';

export type HellfireBgKey =
  | 'bg_7'
  | 'bg_skyscraper'
  | 'bg_6'
  | 'bg_1'
  | 'bg_2'
  | 'bg_4';

export const HELLFIRE_BG_CATALOG: Record<HellfireBgKey, string> = {
  bg_7: '/assets/hellfire/bgs/bg_7.webp',
  bg_skyscraper: '/assets/hellfire/bgs/bg_skyscraper.webp',
  bg_6: '/assets/hellfire/bgs/bg_6.webp',
  bg_1: '/assets/hellfire/bgs/bg_1.webp',
  bg_2: '/assets/hellfire/bgs/bg_2.webp',
  bg_4: '/assets/hellfire/bgs/bg_4.webp',
};

/** Thematic 3-landscape playlists per world for slow, non-repetitive atmospheric morphing */
export const HELLFIRE_WORLD_BG_PLAYLISTS: Record<HellfireWorldId, HellfireBgKey[]> = {
  highway: ['bg_7', 'bg_skyscraper', 'bg_6'],
  skyscraper: ['bg_skyscraper', 'bg_6', 'bg_4'],
  bridge: ['bg_1', 'bg_2', 'bg_7'],
  cemetery: ['bg_4', 'bg_7', 'bg_6'],
  citadel: ['bg_6', 'bg_2', 'bg_1'],
};

export const HELLFIRE_WORLD_BG_URLS: Record<HellfireWorldId, string> = {
  highway: HELLFIRE_BG_CATALOG.bg_7,
  skyscraper: HELLFIRE_BG_CATALOG.bg_skyscraper,
  bridge: HELLFIRE_BG_CATALOG.bg_1,
  cemetery: HELLFIRE_BG_CATALOG.bg_4,
  citadel: HELLFIRE_BG_CATALOG.bg_6,
};

export interface HellfireWorldMorphState {
  currentKey: HellfireBgKey;
  nextKey: HellfireBgKey;
  /** 0..1 silky quintic crossfade weight into nextKey */
  blend: number;
  segmentIndex: number;
  /** 0..1 progress within current segment */
  segmentProgress: number;
}

/**
 * Computes deterministic, ultra-smooth multi-landscape morph state driven by worldScroll.
 * Holds each vista for ~55% of a long ~15s segment while scrolling slowly, then executes
 * a ~6.5s quintic smoothstep atmospheric dissolve into the next related landscape.
 */
export function computeWorldMorphState(
  worldId: HellfireWorldId,
  worldScroll: number,
): HellfireWorldMorphState {
  const playlist = HELLFIRE_WORLD_BG_PLAYLISTS[worldId];
  const segmentSpan = 7400; // ~15s of riding per landscape vista
  const rawPos = Math.max(0, worldScroll) / segmentSpan;
  const segmentIndex = Math.floor(rawPos);
  const localT = rawPos - segmentIndex;

  const curIdx = segmentIndex % playlist.length;
  const nextIdx = (segmentIndex + 1) % playlist.length;

  // Hold cleanly for first 52%, then morph gracefully across the remaining 48%
  const morphStart = 0.52;
  let blend = 0;
  if (localT > morphStart) {
    const u = Math.min(1, (localT - morphStart) / (1 - morphStart));
    // Quintic smootherstep for imperceptible start & end ease
    blend = u * u * u * (u * (u * 6 - 15) + 10);
  }

  return {
    currentKey: playlist[curIdx],
    nextKey: playlist[nextIdx],
    blend,
    segmentIndex,
    segmentProgress: localT,
  };
}

export const HELLFIRE_ENEMY_SPRITE_URLS: Record<HellfireEnemySpriteId, string> = {
  rival_biker: '/assets/hellfire/sprites/rival_biker.webp',
  leaper_demon: '/assets/hellfire/sprites/leaper_demon.webp',
  chaser_rider: '/assets/hellfire/sprites/chaser_rider.webp',
  wraith: '/assets/hellfire/sprites/wraith.webp',
  boss: '/assets/hellfire/sprites/boss_warden.webp',
};

export interface HellfireSpriteBank {
  bikeBySkin: Partial<Record<HellfireBikeSkinId, HTMLCanvasElement>>;
  bikeOverdrive: HTMLCanvasElement | null;
  wheelBySkin: Partial<Record<HellfireBikeSkinId, HTMLCanvasElement>>;
  wheelOverdrive: HTMLCanvasElement | null;
  helmetRaw: HTMLCanvasElement | null;
  helmetCrimson: HTMLCanvasElement | null;
  enemies: Partial<Record<HellfireEnemySpriteId, HTMLCanvasElement>>;
  bgImages: Partial<Record<HellfireBgKey, HTMLImageElement>>;
  worldBgs: Partial<Record<HellfireWorldId, HTMLImageElement>>;
  bikeReady: boolean;
  helmetReady: boolean;
  version: number;
}

/** Normalized wheel centers & radii on the 260×220 leveled bike canvas */
export const BIKE_SPRITE_METRICS = {
  canvasW: 260,
  canvasH: 220,
  frontWheel: { cx: 197, cy: 165, rimRx: 25, rimRy: 28, tireRx: 36, tireRy: 39 },
  rearWheel: { cx: 64, cy: 156, rimRx: 14, rimRy: 18, tireRx: 22, tireRy: 26 },
  riderHead: { nx: 0.335, ny: 0.275 },
} as const;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Extracts a clean, border-free transparent sprite from the Hellfire Bike artwork:
 * 1. Hard-strips a 5px outer safety margin on all 4 edges to eliminate any light
 *    1-2px frame/screenshot border lines before rotation.
 * 2. Clips the reddish road reflection below the diagonal tire-contact line.
 * 3. Inner-perimeter + sky-seeded BFS removes dark night sky without touching the
 *    enclosed black leather jacket or engine block (protected by the fiery rim).
 * 4. Softly feathers outer flame wisps so fire glows naturally over any world sky.
 * 5. Levels the chopper (-9.5°) onto a 260×220 canvas so tires sit flush on the road.
 */
function buildCleanBikeCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const work = document.createElement('canvas');
  work.width = srcW;
  work.height = srcH;
  const wctx = work.getContext('2d');
  if (!wctx) return work;

  wctx.drawImage(img, 0, 0, srcW, srcH);
  const imgData = wctx.getImageData(0, 0, srcW, srcH);
  const data = imgData.data;

  // Step 0: Hard-clear 5px outer border on all 4 sides to guarantee ZERO edge/border lines
  const borderTrim = Math.max(4, Math.min(8, Math.round(Math.min(srcW, srcH) * 0.022)));
  for (let y = 0; y < srcH; y += 1) {
    for (let x = 0; x < srcW; x += 1) {
      if (
        x < borderTrim ||
        x >= srcW - borderTrim ||
        y < borderTrim ||
        y >= srcH - borderTrim
      ) {
        data[(y * srcW + x) * 4 + 3] = 0;
      }
    }
  }

  // Step 1: Softly clip the lit reddish asphalt floor below the diagonal tire contact line
  for (let y = 0; y < srcH; y += 1) {
    const ny = y / srcH;
    for (let x = 0; x < srcW; x += 1) {
      const nx = x / srcW;
      let floorY = 1.05;
      if (nx < 0.16) {
        floorY = 0.72 + (nx / 0.16) * 0.065;
      } else if (nx < 0.56) {
        floorY = 0.785 + ((nx - 0.16) / 0.4) * 0.025;
      } else if (nx < 0.65) {
        floorY = 0.81 + ((nx - 0.56) / 0.09) * 0.145;
      } else {
        const dx = (nx - 0.8) / 0.21;
        const dy = (ny - 0.8) / 0.21;
        if (ny > 0.85 && dx * dx + dy * dy > 1.04) {
          floorY = ny - 0.02;
        }
      }

      if (ny > floorY) {
        const idx = (y * srcW + x) * 4;
        const over = (ny - floorY) * srcH;
        const fade = Math.max(0, 1 - over / 7);
        data[idx + 3] = Math.round((data[idx + 3] ?? 255) * fade);
      }
    }
  }

  // Step 2: Inner-perimeter + known dark-sky BFS flood-fill
  const total = srcW * srcH;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (pos: number): boolean => {
    const idx = pos * 4;
    const a = data[idx + 3] ?? 0;
    if (a < 18) return true;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (lum < 28 && sat < 34) return true;
    if (lum < 20) return true;

    const y = Math.floor(pos / srcW);
    if (y > srcH * 0.6 && lum < 54 && r > g && g < 38 && b < 34 && sat < 60) {
      return true;
    }
    return false;
  };

  const tryEnqueue = (x: number, y: number) => {
    if (x < 0 || x >= srcW || y < 0 || y >= srcH) return;
    const pos = y * srcW + x;
    if (visited[pos]) return;
    if (isBgCandidate(pos)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  // Seed along the trimmed inner ring so edge borders can never block sky flooding
  const innerMinX = borderTrim;
  const innerMaxX = srcW - borderTrim - 1;
  const innerMinY = borderTrim;
  const innerMaxY = srcH - borderTrim - 1;

  for (let x = innerMinX; x <= innerMaxX; x += 1) {
    tryEnqueue(x, innerMinY);
    tryEnqueue(x, innerMaxY);
  }
  for (let y = innerMinY; y <= innerMaxY; y += 1) {
    tryEnqueue(innerMinX, y);
    tryEnqueue(innerMaxX, y);
  }
  // Extra upper-sky interior seeds
  tryEnqueue(Math.floor(srcW * 0.08), Math.floor(srcH * 0.1));
  tryEnqueue(Math.floor(srcW * 0.9), Math.floor(srcH * 0.12));
  tryEnqueue(Math.floor(srcW * 0.88), Math.floor(srcH * 0.34));

  while (head < tail) {
    const pos = queue[head++]!;
    data[pos * 4 + 3] = 0;
    const cx = pos % srcW;
    const cy = (pos - cx) / srcW;

    if (cx + 1 < srcW) {
      const np = pos + 1;
      if (!visited[np] && isBgCandidate(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cx - 1 >= 0) {
      const np = pos - 1;
      if (!visited[np] && isBgCandidate(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy + 1 < srcH) {
      const np = pos + srcW;
      if (!visited[np] && isBgCandidate(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy - 1 >= 0) {
      const np = pos - srcW;
      if (!visited[np] && isBgCandidate(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Step 3: Soft boundary feathering (5px halo) so outer flames fade seamlessly onto any sky
  const dist = new Uint8Array(total);
  dist.fill(255);
  let fHead = 0;
  let fTail = 0;
  for (let i = 0; i < total; i += 1) {
    if ((data[i * 4 + 3] ?? 0) === 0) {
      dist[i] = 0;
      queue[fTail++] = i;
    }
  }

  while (fHead < fTail) {
    const pos = queue[fHead++]!;
    const d = dist[pos]!;
    if (d >= 6) continue;
    const cx = pos % srcW;
    const cy = (pos - cx) / srcW;
    const nd = d + 1;

    const pushN = (np: number) => {
      if (dist[np]! > nd) {
        dist[np] = nd;
        queue[fTail++] = np;
      }
    };
    if (cx + 1 < srcW) pushN(pos + 1);
    if (cx - 1 >= 0) pushN(pos - 1);
    if (cy + 1 < srcH) pushN(pos + srcW);
    if (cy - 1 >= 0) pushN(pos - srcW);
  }

  for (let i = 0; i < total; i += 1) {
    const d = dist[i]!;
    if (d === 0 || d > 6) continue;
    const idx = i * 4;
    const a = data[idx + 3] ?? 0;
    if (a === 0) continue;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 88) {
      const edgeFactor = Math.min(1, d / 4);
      const lumFactor = Math.max(0, Math.min(1, (lum - 16) / 70));
      data[idx + 3] = Math.round(a * Math.max(lumFactor, edgeFactor * 0.85));
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // Step 4: Level the bike (-9.5°) onto a crisp padded 260×220 offscreen canvas
  const out = document.createElement('canvas');
  out.width = BIKE_SPRITE_METRICS.canvasW;
  out.height = BIKE_SPRITE_METRICS.canvasH;
  const octx = out.getContext('2d');
  if (!octx) return work;

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.save();
  octx.translate(130, 118);
  octx.rotate(-0.165);
  const scale = Math.min(228 / srcW, 206 / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  octx.drawImage(work, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  octx.restore();

  return out;
}

/**
 * Extracts a circular rotating wheel-rim sprite directly from the front wheel of
 * the leveled Hellfire Bike canvas, stretching its 3/4 oval back into a true circle
 * so that rotating it inside a perspective ellipse spins the artwork's actual spokes!
 */
function extractRotatingWheelCanvas(bikeCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const size = 96;
  const wheel = document.createElement('canvas');
  wheel.width = size;
  wheel.height = size;
  const ctx = wheel.getContext('2d');
  if (!ctx) return wheel;

  const fw = BIKE_SPRITE_METRICS.frontWheel;
  const r = size * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - 2, 0, Math.PI * 2);
  ctx.clip();

  // Sample the front wheel rim from the leveled bike canvas and normalize oval -> circle
  ctx.drawImage(
    bikeCanvas,
    fw.cx - fw.rimRx,
    fw.cy - fw.rimRy,
    fw.rimRx * 2,
    fw.rimRy * 2,
    2,
    2,
    size - 4,
    size - 4,
  );

  // Crisp golden spoke highlights & radial symmetry so spin is unmistakable at 60fps
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(r, r);
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI * 2 * i) / 8;
    const grad = ctx.createLinearGradient(0, 0, Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    grad.addColorStop(0, 'rgba(255, 251, 235, 0.35)');
    grad.addColorStop(0.55, 'rgba(251, 146, 60, 0.28)');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 2 === 0 ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7));
    ctx.stroke();
  }

  // Fiery glowing inner rim ring + brake rotor notches
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return wheel;
}

/**
 * Extracts a clean, border-free transparent sprite from the Green-Flame Hellfire Skull Helmet artwork.
 */
function buildCleanHelmetCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const work = document.createElement('canvas');
  work.width = srcW;
  work.height = srcH;
  const wctx = work.getContext('2d');
  if (!wctx) return work;

  wctx.drawImage(img, 0, 0, srcW, srcH);
  const imgData = wctx.getImageData(0, 0, srcW, srcH);
  const data = imgData.data;

  // Step 0: Hard-clear 4px outer border on all 4 sides to prevent any screenshot frame lines
  const borderTrim = Math.max(4, Math.min(8, Math.round(Math.min(srcW, srcH) * 0.015)));
  for (let y = 0; y < srcH; y += 1) {
    for (let x = 0; x < srcW; x += 1) {
      if (
        x < borderTrim ||
        x >= srcW - borderTrim ||
        y < borderTrim ||
        y >= srcH - borderTrim
      ) {
        data[(y * srcW + x) * 4 + 3] = 0;
      }
    }
  }

  // Step 1: Trim tabletop glow outside the jaw silhouette in the lower third
  for (let y = Math.floor(srcH * 0.64); y < srcH; y += 1) {
    const ny = y / srcH;
    for (let x = 0; x < srcW; x += 1) {
      const nx = x / srcW;
      const dx = (nx - 0.5) / 0.31;
      const dy = (ny - 0.54) / 0.41;
      const distEll = dx * dx + dy * dy;
      if (distEll > 1.02) {
        const idx = (y * srcW + x) * 4;
        const fade = Math.max(0, 1 - (distEll - 1.02) / 0.14);
        data[idx + 3] = Math.round((data[idx + 3] ?? 255) * fade);
      }
    }
  }

  // Step 2: Inner-perimeter BFS to strip dark charcoal studio backdrop
  const total = srcW * srcH;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (pos: number): boolean => {
    const idx = pos * 4;
    if ((data[idx + 3] ?? 0) < 18) return true;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const greenExcess = g - Math.max(r, b);
    if (lum < 36 && greenExcess < 18) return true;
    if (lum < 24 && greenExcess < 30) return true;
    return false;
  };

  const tryPush = (x: number, y: number) => {
    if (x < 0 || x >= srcW || y < 0 || y >= srcH) return;
    const pos = y * srcW + x;
    if (visited[pos]) return;
    if (isBgPixel(pos)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  const innerMinX = borderTrim;
  const innerMaxX = srcW - borderTrim - 1;
  const innerMinY = borderTrim;
  const innerMaxY = srcH - borderTrim - 1;

  for (let x = innerMinX; x <= innerMaxX; x += 1) {
    tryPush(x, innerMinY);
    tryPush(x, innerMaxY);
  }
  for (let y = innerMinY; y <= innerMaxY; y += 1) {
    tryPush(innerMinX, y);
    tryPush(innerMaxX, y);
  }

  while (head < tail) {
    const pos = queue[head++]!;
    data[pos * 4 + 3] = 0;
    const cx = pos % srcW;
    const cy = (pos - cx) / srcW;

    if (cx + 1 < srcW) {
      const np = pos + 1;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cx - 1 >= 0) {
      const np = pos - 1;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy + 1 < srcH) {
      const np = pos + srcW;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy - 1 >= 0) {
      const np = pos - srcW;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Step 3: Turn outer green flame wisps semi-translucent based on green energy
  for (let y = 0; y < Math.floor(srcH * 0.56); y += 1) {
    for (let x = 0; x < srcW; x += 1) {
      const pos = y * srcW + x;
      const idx = pos * 4;
      const a = data[idx + 3] ?? 0;
      if (a === 0) continue;
      const r = data[idx] ?? 0;
      const g = data[idx + 1] ?? 0;
      const b = data[idx + 2] ?? 0;
      const greenEnergy = g - b;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 78 && greenEnergy < 95) {
        const nextA = Math.max(0, Math.min(255, Math.round(((lum - 18) / 60) * 255)));
        data[idx + 3] = Math.min(a, nextA);
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  const out = document.createElement('canvas');
  out.width = 180;
  out.height = 180;
  const octx = out.getContext('2d');
  if (!octx) return work;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  const scale = Math.min(172 / srcW, 172 / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  octx.drawImage(work, (180 - dw) * 0.5, (180 - dh) * 0.5, dw, dh);
  return out;
}

/**
 * Recolors warm fiery orange pixels on a bike or wheel sprite to match Chopper Skins.
 */
function tintWarmFlames(
  base: HTMLCanvasElement,
  mode: 'blue' | 'emerald' | 'solar',
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext('2d');
  if (!ctx) return base;

  ctx.drawImage(base, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] ?? 0;
    if (a < 8) continue;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const warmth = r - b;
    if (warmth <= 18) continue;

    const t = Math.min(1, (warmth - 18) / 95);

    if (mode === 'blue') {
      data[i] = Math.round(r * (1 - t) + Math.min(255, b * 0.55 + g * 0.45) * t);
      data[i + 1] = Math.round(g * (1 - t) + Math.min(255, r * 0.85 + g * 0.25) * t);
      data[i + 2] = Math.round(b * (1 - t) + Math.min(255, r * 1.08 + 25) * t);
    } else if (mode === 'emerald') {
      data[i] = Math.round(r * (1 - t) + Math.min(255, g * 0.65 + r * 0.22) * t);
      data[i + 1] = Math.round(g * (1 - t) + Math.min(255, r * 1.06 + 18) * t);
      data[i + 2] = Math.round(b * (1 - t) + Math.min(255, b * 0.45 + g * 0.25) * t);
    } else {
      data[i] = Math.min(255, Math.round(r * 1.08));
      data[i + 1] = Math.min(255, Math.round(g * 1.14 + warmth * 0.14));
      data[i + 2] = Math.max(0, Math.round(b * 0.82));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

function tintHelmetCrimson(base: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext('2d');
  if (!ctx) return base;

  ctx.drawImage(base, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] ?? 0;
    if (a < 8) continue;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const greenness = g - Math.max(r * 0.75, b);
    if (greenness <= 14) continue;

    const t = Math.min(1, (greenness - 14) / 85);
    data[i] = Math.round(r * (1 - t) + Math.min(255, g * 1.12 + 20) * t);
    data[i + 1] = Math.round(g * (1 - t) + Math.min(255, r * 0.85 + g * 0.28) * t);
    data[i + 2] = Math.round(b * (1 - t) + Math.min(255, g * 0.25) * t);
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Universal high-craft matte-cutout extractor for generated dark-metal enemy & boss sprites.
 * Handles both pitch-black (#000000) and pure-white (#FFFFFF) studio mattes via edge-seeded
 * BFS + soft boundary feathering + tight bounding-box crop + optional horizontal flip.
 */
function buildCleanCharacterSprite(
  img: HTMLImageElement,
  opts: { outSize: number; flipX?: boolean; matteMode: 'black' | 'white' },
): HTMLCanvasElement {
  const workSize = opts.outSize;
  const work = document.createElement('canvas');
  work.width = workSize;
  work.height = workSize;
  const wctx = work.getContext('2d');
  if (!wctx) return work;

  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, workSize, workSize);

  const imgData = wctx.getImageData(0, 0, workSize, workSize);
  const data = imgData.data;
  const total = workSize * workSize;

  // Hard-trim 2px outer safety border
  for (let y = 0; y < workSize; y += 1) {
    for (let x = 0; x < workSize; x += 1) {
      if (x < 2 || x >= workSize - 2 || y < 2 || y >= workSize - 2) {
        data[(y * workSize + x) * 4 + 3] = 0;
      }
    }
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (pos: number): boolean => {
    const idx = pos * 4;
    if ((data[idx + 3] ?? 0) < 16) return true;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (opts.matteMode === 'white') {
      if (lum > 224 && sat < 36) return true;
      if (lum > 240) return true;
      return false;
    }
    if (lum < 28 && sat < 36) return true;
    if (lum < 16) return true;
    return false;
  };

  const tryPush = (x: number, y: number) => {
    if (x < 0 || x >= workSize || y < 0 || y >= workSize) return;
    const pos = y * workSize + x;
    if (visited[pos]) return;
    if (isBgPixel(pos)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  const minI = 2;
  const maxI = workSize - 3;
  for (let i = minI; i <= maxI; i += 1) {
    tryPush(i, minI);
    tryPush(i, maxI);
    tryPush(minI, i);
    tryPush(maxI, i);
  }

  while (head < tail) {
    const pos = queue[head++]!;
    data[pos * 4 + 3] = 0;
    const cx = pos % workSize;
    const cy = (pos - cx) / workSize;
    if (cx + 1 < workSize) {
      const np = pos + 1;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cx - 1 >= 0) {
      const np = pos - 1;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy + 1 < workSize) {
      const np = pos + workSize;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
    if (cy - 1 >= 0) {
      const np = pos - workSize;
      if (!visited[np] && isBgPixel(np)) {
        visited[np] = 1;
        queue[tail++] = np;
      }
    }
  }

  // Distance field for 4px anti-aliased edge feathering & white-matte de-fringing
  const dist = new Uint8Array(total);
  dist.fill(255);
  let fHead = 0;
  let fTail = 0;
  for (let i = 0; i < total; i += 1) {
    if ((data[i * 4 + 3] ?? 0) === 0) {
      dist[i] = 0;
      queue[fTail++] = i;
    }
  }
  while (fHead < fTail) {
    const pos = queue[fHead++]!;
    const d = dist[pos]!;
    if (d >= 4) continue;
    const cx = pos % workSize;
    const cy = (pos - cx) / workSize;
    const nd = d + 1;
    const pushN = (np: number) => {
      if (dist[np]! > nd) {
        dist[np] = nd;
        queue[fTail++] = np;
      }
    };
    if (cx + 1 < workSize) pushN(pos + 1);
    if (cx - 1 >= 0) pushN(pos - 1);
    if (cy + 1 < workSize) pushN(pos + workSize);
    if (cy - 1 >= 0) pushN(pos - workSize);
  }

  let minX = workSize;
  let minY = workSize;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < total; i += 1) {
    const idx = i * 4;
    let a = data[idx + 3] ?? 0;
    if (a === 0) continue;

    const d = dist[i]!;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (d > 0 && d <= 4) {
      if (opts.matteMode === 'white') {
        if (lum > 180 && sat < 55) {
          const factor = Math.max(0, Math.min(1, (238 - lum) / 70));
          a = Math.round(a * factor * (d / 4));
          data[idx + 3] = a;
        }
        // Subtle edge darken to guarantee zero white fringe over dark hellscapes
        if (d <= 2 && sat < 60 && lum > 130) {
          data[idx] = Math.round(r * 0.58);
          data[idx + 1] = Math.round(g * 0.52);
          data[idx + 2] = Math.round(b * 0.52);
        }
      } else if (lum < 84) {
        const edgeFactor = Math.min(1, d / 3.5);
        const lumFactor = Math.max(0, Math.min(1, (lum - 14) / 68));
        a = Math.round(a * Math.max(lumFactor, edgeFactor * 0.8));
        data[idx + 3] = a;
      }
    }

    if (a > 24) {
      const cx = i % workSize;
      const cy = (i - cx) / workSize;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // Tightly re-frame & center onto output canvas (with optional horizontal flip so enemies face LEFT)
  const out = document.createElement('canvas');
  out.width = workSize;
  out.height = workSize;
  const octx = out.getContext('2d');
  if (!octx) return work;

  const cropW = Math.max(8, maxX - minX + 1);
  const cropH = Math.max(8, maxY - minY + 1);
  const pad = Math.round(workSize * 0.05);
  const avail = workSize - pad * 2;
  const scale = Math.min(avail / cropW, avail / cropH);
  const dw = cropW * scale;
  const dh = cropH * scale;

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.save();
  octx.translate(workSize * 0.5, workSize * 0.5);
  if (opts.flipX) octx.scale(-1, 1);
  octx.drawImage(work, minX, minY, cropW, cropH, -dw * 0.5, -dh * 0.5, dw, dh);
  octx.restore();

  return out;
}

/**
 * Shared HD composite renderer for the user's Hellfire Bike + 3/4 spinning wheels +
 * roaring wheel flames + toggleable Emerald Skull Helmet.
 * Used by the HD-2.5D 3D stage's real-time CanvasTexture so 3D and 2D hero fidelity match 1:1!
 */
export function renderCompositeHeroCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: {
    bank: HellfireSpriteBank;
    skinId: HellfireBikeSkinId;
    helmetEquipped: boolean;
    overdrive: boolean;
    wheelAngle: number;
    elapsed: number;
    speed: number;
    boostActive: boolean;
  },
): boolean {
  const { bank, skinId, helmetEquipped, overdrive, wheelAngle, elapsed, speed, boostActive } = opts;
  const bikeSprite = overdrive
    ? (bank.bikeOverdrive ?? bank.bikeBySkin[skinId])
    : bank.bikeBySkin[skinId];
  if (!bank.bikeReady || !bikeSprite) return false;

  const skin = getHellfireBikeSkin(skinId);
  const cHot = overdrive ? '#FFFFFF' : skin.cHot;
  const cGold = overdrive ? '#A5F3FC' : skin.cGold;
  const cMid = overdrive ? '#38F2FF' : skin.cMid;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Fit 260×220 bike sprite cleanly with left-side margin for exhaust & helmet flame mane
  const spriteH = height * 0.86;
  const spriteW = spriteH * (BIKE_SPRITE_METRICS.canvasW / BIKE_SPRITE_METRICS.canvasH);
  const drawX = width * 0.54 - spriteW * 0.5;
  const drawY = height * 0.96 - spriteH;
  const sx = spriteW / BIKE_SPRITE_METRICS.canvasW;
  const sy = spriteH / BIKE_SPRITE_METRICS.canvasH;

  // 1. Rear exhaust boost plasma flare
  if (boostActive || overdrive) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const exX = drawX + 26 * sx;
    const exY = drawY + 158 * sy;
    const jetLen = (48 + Math.sin(elapsed * 4.2) * 14) * sx;
    const jetGrad = ctx.createLinearGradient(exX, exY, exX - jetLen, exY);
    jetGrad.addColorStop(0, cHot);
    jetGrad.addColorStop(0.42, cGold);
    jetGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = jetGrad;
    ctx.beginPath();
    ctx.moveTo(exX, exY - 12 * sy);
    ctx.lineTo(exX - jetLen, exY);
    ctx.lineTo(exX, exY + 14 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 2. Crisp leveled Hellfire Bike & Rider cutout
  ctx.drawImage(bikeSprite, drawX, drawY, spriteW, spriteH);

  // 3. Rotating 3/4 perspective wheels + flaming tread lugs
  const wheelSprite = overdrive
    ? (bank.wheelOverdrive ?? bank.wheelBySkin[skinId])
    : bank.wheelBySkin[skinId];

  if (wheelSprite) {
    const drawWheel = (
      spec: { cx: number; cy: number; rimRx: number; rimRy: number; tireRx: number; tireRy: number },
      clipRearExhaust: boolean,
    ) => {
      const wcx = drawX + spec.cx * sx;
      const wcy = drawY + spec.cy * sy;
      const rimRx = spec.rimRx * sx;
      const rimRy = spec.rimRy * sy;
      const tireRx = spec.tireRx * sx;
      const tireRy = spec.tireRy * sy;

      ctx.save();
      ctx.translate(wcx, wcy);
      if (clipRearExhaust) {
        ctx.beginPath();
        ctx.rect(-tireRx - 6, -tireRy - 6, tireRx * 2 + 12, tireRy * 1.35 + 6);
        ctx.clip();
      }
      ctx.scale(rimRx / 44, rimRy / 44);
      ctx.rotate(wheelAngle);
      ctx.drawImage(wheelSprite, -44, -44, 88, 88);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(wcx, wcy);
      const treadCount = 10;
      for (let i = 0; i < treadCount; i += 1) {
        const ang = wheelAngle + (Math.PI * 2 * i) / treadCount;
        const tx = Math.cos(ang) * (tireRx * 0.92);
        const ty = Math.sin(ang) * (tireRy * 0.92);
        if (clipRearExhaust && ty > tireRy * 0.25 && tx > -4) continue;
        ctx.fillStyle = i % 2 === 0 ? cGold : cMid;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(tx, ty, 3.6 * sx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    drawWheel(BIKE_SPRITE_METRICS.rearWheel, true);
    drawWheel(BIKE_SPRITE_METRICS.frontWheel, false);

    // Front axle molten flare
    const fx = drawX + (BIKE_SPRITE_METRICS.frontWheel.cx - 5) * sx;
    const fy = drawY + (BIKE_SPRITE_METRICS.frontWheel.cy - 3) * sy;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hubGlow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 18 * sx);
    hubGlow.addColorStop(0, cHot);
    hubGlow.addColorStop(0.5, `${cGold}CC`);
    hubGlow.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = hubGlow;
    ctx.beginPath();
    ctx.arc(fx, fy, 18 * sx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Composite User's Emerald Flaming Skull Helmet + wind-whipped fire mane!
  if (helmetEquipped && bank.helmetReady && bank.helmetRaw) {
    const hx = drawX + spriteW * BIKE_SPRITE_METRICS.riderHead.nx;
    const hy = drawY + spriteH * BIKE_SPRITE_METRICS.riderHead.ny;
    const hSize = 62 * sx;
    const flameStretch = (26 + Math.min(34, speed * 0.04) + Math.sin(elapsed * 3.1) * 6) * sx;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hFlame = ctx.createLinearGradient(hx + 4 * sx, hy - 6 * sy, hx - flameStretch - 24 * sx, hy - 22 * sy);
    hFlame.addColorStop(0, overdrive ? '#67F6FF' : '#A3E635');
    hFlame.addColorStop(0.5, overdrive ? '#38F2FF' : '#22C55E');
    hFlame.addColorStop(1, 'rgba(21, 128, 61, 0)');
    ctx.fillStyle = hFlame;
    ctx.beginPath();
    ctx.moveTo(hx + 6 * sx, hy - 18 * sy);
    ctx.quadraticCurveTo(
      hx - 16 * sx,
      hy - 36 * sy,
      hx - flameStretch - 26 * sx,
      hy - 22 * sy + Math.sin(elapsed * 2.8) * 6 * sy,
    );
    ctx.quadraticCurveTo(
      hx - 22 * sx,
      hy - 6 * sy,
      hx - flameStretch - 14 * sx,
      hy - 2 * sy + Math.cos(elapsed * 3.3) * 4 * sy,
    );
    ctx.quadraticCurveTo(hx - 10 * sx, hy + 6 * sy, hx + 4 * sx, hy + 4 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.drawImage(bank.helmetRaw, hx - hSize * 0.46, hy - hSize * 0.58, hSize, hSize);
  }

  // 5. Overdrive cyan bloom shimmer
  if (overdrive) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + Math.sin(elapsed * 3) * 0.08;
    ctx.drawImage(bikeSprite, drawX, drawY, spriteW, spriteH);
    ctx.restore();
  }

  ctx.restore();
  return true;
}

let cachedBank: HellfireSpriteBank | null = null;
let loadStarted = false;

export function getHellfireSpriteBank(): HellfireSpriteBank {
  if (!cachedBank) {
    cachedBank = {
      bikeBySkin: {},
      bikeOverdrive: null,
      wheelBySkin: {},
      wheelOverdrive: null,
      helmetRaw: null,
      helmetCrimson: null,
      enemies: {},
      bgImages: {},
      worldBgs: {},
      bikeReady: false,
      helmetReady: false,
      version: 0,
    };
  }

  if (!loadStarted && typeof window !== 'undefined') {
    loadStarted = true;
    const bank = cachedBank;

    void loadImage(HELLFIRE_BIKE_ART_URL)
      .then((img) => {
        const classicBike = buildCleanBikeCanvas(img);
        const classicWheel = extractRotatingWheelCanvas(classicBike);

        const blueBike = tintWarmFlames(classicBike, 'blue');
        const emeraldBike = tintWarmFlames(classicBike, 'emerald');
        const solarBike = tintWarmFlames(classicBike, 'solar');

        const blueWheel = tintWarmFlames(classicWheel, 'blue');
        const emeraldWheel = tintWarmFlames(classicWheel, 'emerald');
        const solarWheel = tintWarmFlames(classicWheel, 'solar');

        bank.bikeBySkin = {
          classic: classicBike,
          vengeance: blueBike,
          reaper: emeraldBike,
          overlord: solarBike,
        };
        bank.bikeOverdrive = blueBike;

        bank.wheelBySkin = {
          classic: classicWheel,
          vengeance: blueWheel,
          reaper: emeraldWheel,
          overlord: solarWheel,
        };
        bank.wheelOverdrive = blueWheel;
        bank.bikeReady = true;
        bank.version += 1;
      })
      .catch(() => {
        /* fallback gracefully to procedural canvas Hellcycle */
      });

    void loadImage(HELLFIRE_HELMET_ART_URL)
      .then((img) => {
        const cleanHelmet = buildCleanHelmetCanvas(img);
        bank.helmetRaw = cleanHelmet;
        bank.helmetCrimson = tintHelmetCrimson(cleanHelmet);
        bank.helmetReady = true;
        bank.version += 1;
      })
      .catch(() => {
        /* fallback gracefully to procedural canvas Boss & Skull */
      });

    // Preload all 5 high-fidelity illustrated enemy & boss sprites
    const enemySpecs: Array<{
      id: HellfireEnemySpriteId;
      outSize: number;
      flipX?: boolean;
      matteMode: 'black' | 'white';
    }> = [
      { id: 'rival_biker', outSize: 288, flipX: true, matteMode: 'black' },
      { id: 'leaper_demon', outSize: 272, flipX: false, matteMode: 'black' },
      { id: 'chaser_rider', outSize: 288, flipX: false, matteMode: 'black' },
      { id: 'wraith', outSize: 272, flipX: false, matteMode: 'black' },
      { id: 'boss', outSize: 360, flipX: false, matteMode: 'white' },
    ];

    for (const spec of enemySpecs) {
      void loadImage(HELLFIRE_ENEMY_SPRITE_URLS[spec.id])
        .then((img) => {
          bank.enemies[spec.id] = buildCleanCharacterSprite(img, spec);
          bank.version += 1;
        })
        .catch(() => {
          /* fallback gracefully to procedural enemy rendering */
        });
    }

    // Preload all 6 curated infernal landscape backgrounds for multi-vista morphing
    const bgKeys = Object.keys(HELLFIRE_BG_CATALOG) as HellfireBgKey[];
    const worldIds = Object.keys(HELLFIRE_WORLD_BG_PLAYLISTS) as HellfireWorldId[];
    for (const bgKey of bgKeys) {
      void loadImage(HELLFIRE_BG_CATALOG[bgKey])
        .then((img) => {
          bank.bgImages[bgKey] = img;
          for (const wId of worldIds) {
            if (HELLFIRE_WORLD_BG_PLAYLISTS[wId][0] === bgKey) {
              bank.worldBgs[wId] = img;
            }
          }
          bank.version += 1;
        })
        .catch(() => {
          /* fallback gracefully to procedural sky */
        });
    }
  }

  return cachedBank;
}
