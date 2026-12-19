import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  CRITTERLINK_BOAT_URL,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_STAGES,
  computeCritterMood,
  computeCritterlinkScore,
  critterMoodToFrameIndex,
  evaluateCritterlinkZone,
  findZoneWalkPath,
  getCritterById,
  getCritterlinkConnectors,
  getCritterlinkWorldById,
  getDailyCritterlinkStageIndex,
  getTileRotationsNeeded,
  getZoneBakedHint,
  verifyCritterlinkStage,
  type CritterMood,
  type CritterProfile,
  type CritterlinkDir,
  type CritterlinkStageSpec,
  type CritterlinkTile,
  type CritterlinkWorldBiome,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { bindFullscreenButton } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { getApiBaseUrl } from '../services/storage';

const SANCTUARY_STORAGE_KEY = 'gamepad_critterlink_sanctuary_v2';
const CUSTOM_STORY_STORAGE_KEY = 'gamepad_critterlink_custom_story_v1';
const BACKDROP_URL = '/assets/critterlink/woodland-diorama-backdrop.jpg';

interface VisualCell {
  r: number;
  c: number;
  kind: CritterlinkTile['kind'];
  rot: number;
  targetAngle: number;
  visAngle: number;
  locked: boolean;
  elev: number;
  bloom: number; // 0..1 smooth transition when lit
}

interface HistoryStep {
  zoneIdx: number;
  r: number;
  c: number;
  prevRot: number;
  prevAngle: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rot: number;
  vrot: number;
  shape: 'petal' | 'heart' | 'spark' | 'ripple';
}

interface PollenMote {
  x: number;
  y: number;
  r: number;
  sx: number;
  sy: number;
  phase: number;
}

interface SlicedSheet {
  frames: HTMLCanvasElement[];
  ready: boolean;
}

interface SingleSprite {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

interface ZoneLayout {
  x: number;
  y: number;
  sizePx: number;
  tile: number;
  gap: number;
  channelAfterW: number;
}

interface SanctuarySave {
  rescuedIds: string[];
  clearedStages: number[];
}

type JourneyPhase = 'flyover' | 'playing' | 'walking_zone' | 'sailing_ferry' | 'reunion';

function loadSanctuary(): SanctuarySave {
  try {
    const raw = window.localStorage.getItem(SANCTUARY_STORAGE_KEY);
    if (!raw) return { rescuedIds: [], clearedStages: [] };
    const parsed = JSON.parse(raw) as Partial<SanctuarySave>;
    return {
      rescuedIds: Array.isArray(parsed.rescuedIds) ? parsed.rescuedIds.filter((s) => typeof s === 'string') : [],
      clearedStages: Array.isArray(parsed.clearedStages)
        ? parsed.clearedStages.filter((n) => typeof n === 'number' && Number.isFinite(n))
        : [],
    };
  } catch {
    return { rescuedIds: [], clearedStages: [] };
  }
}

function saveSanctuary(data: SanctuarySave): void {
  try {
    window.localStorage.setItem(SANCTUARY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// Chroma-key + Magenta Despill (JPEG-safe, zero pink halo)
// ---------------------------------------------------------------------------

function keyMagentaAndDespill(data: Uint8ClampedArray, width: number, height: number): void {
  const tol = 62;
  const tolSq = tol * tol * 3;
  const featherSq = Math.round(tol * 1.38) ** 2 * 3;
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    const a = data[idx + 3] ?? 255;
    if (a === 0) continue;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const dr = r - 255;
    const dg = g;
    const db = b - 255;
    const dSq = dr * dr + dg * dg + db * db;
    if (dSq <= tolSq) {
      data[idx + 3] = 0;
      continue;
    }
    let nextA = a;
    if (dSq <= featherSq) {
      const ratio = (dSq - tolSq) / Math.max(1, featherSq - tolSq);
      nextA = Math.round(a * Math.max(0, Math.min(1, ratio)));
    }
    const magentaExcess = Math.min(r, b) - g;
    if (magentaExcess > 20 && (nextA < 252 || (r > 158 && b > 138 && g < 120))) {
      const soften = Math.min(1, (magentaExcess - 20) / 106);
      const cap = Math.round(g + 14);
      data[idx] = Math.min(r, Math.round(r * (1 - soften * 0.78) + cap * (soften * 0.78)));
      data[idx + 2] = Math.min(b, Math.round(b * (1 - soften * 0.84) + cap * (soften * 0.84)));
      if (magentaExcess > 62 && r > 165 && b > 150 && g < 108) {
        nextA = Math.round(nextA * Math.max(0, 1 - (magentaExcess - 62) / 74));
      }
    }
    data[idx + 3] = nextA;
  }
}

function tightenBox(
  data: Uint8ClampedArray,
  imgW: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  alphaMin: number,
): { x: number; y: number; w: number; h: number } {
  let minX = x0 + w;
  let minY = y0 + h;
  let maxX = -1;
  let maxY = -1;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if ((data[(y * imgW + x) * 4 + 3] ?? 0) >= alphaMin) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: x0, y: y0, w, h };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function sliceExpressionSheet(img: HTMLImageElement): SlicedSheet {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return { frames: [], ready: false };

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) return { frames: [], ready: false };
  wctx.drawImage(img, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  keyMagentaAndDespill(imgData.data, w, h);
  wctx.putImageData(imgData, 0, 0);

  const colW = Math.floor(w / 4);
  const boxes = Array.from({ length: 4 }, (_, c) => {
    const sx = c * colW;
    const sw = c === 3 ? w - sx : colW;
    return tightenBox(imgData.data, w, sx, 0, sw, h, 24);
  });

  const maxDim = Math.max(96, ...boxes.map((b) => Math.max(b.w, b.h)));
  const cellSize = Math.min(256, maxDim + 18);
  const scale = Math.min(1, (cellSize - 16) / Math.max(1, maxDim));

  const frames = boxes.map((box) => {
    const fc = document.createElement('canvas');
    fc.width = cellSize;
    fc.height = cellSize;
    const fctx = fc.getContext('2d');
    if (fctx) {
      const dw = box.w * scale;
      const dh = box.h * scale;
      fctx.imageSmoothingEnabled = true;
      fctx.imageSmoothingQuality = 'high';
      fctx.drawImage(work, box.x, box.y, box.w, box.h, (cellSize - dw) * 0.5, cellSize - dh - 8, dw, dh);
    }
    return fc;
  });
  return { frames, ready: frames.length === 4 };
}

function keySingleProp(img: HTMLImageElement): SingleSprite {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return { canvas: null, ready: false };

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) return { canvas: null, ready: false };
  wctx.drawImage(img, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  keyMagentaAndDespill(imgData.data, w, h);
  wctx.putImageData(imgData, 0, 0);

  const box = tightenBox(imgData.data, w, 0, 0, w, h, 24);
  const out = document.createElement('canvas');
  out.width = Math.max(1, box.w);
  out.height = Math.max(1, box.h);
  out.getContext('2d')?.drawImage(work, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return { canvas: out, ready: true };
}

// ---------------------------------------------------------------------------
// Cozy Woodland Marimba & Kalimba Audio Engine (no space synth!)
// ---------------------------------------------------------------------------

class WoodlandAudio {
  private ctx: AudioContext | null = null;
  private ambienceTimer: number | null = null;
  private noteIdx = 0;
  private muted = adultSound.isMuted();

  private readonly pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    if (next) this.stopAmbience();
    else this.startAmbience();
  }

  syncWithPlatform(): void {
    this.setMuted(adultSound.isMuted());
  }

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.muted) this.startAmbience();
    } catch {
      // Ignore audio block
    }
  }

  private playTone(freq: number, dur = 0.16, vol = 0.05, delay = 0, type: OscillatorType = 'triangle'): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.025);
    } catch {
      // Ignore
    }
  }

  startAmbience(): void {
    if (this.muted || this.ambienceTimer !== null) return;
    const pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 5, 3, 4, 2];
    this.ambienceTimer = window.setInterval(() => {
      if (this.muted || document.hidden || !this.ctx || this.ctx.state !== 'running') return;
      const freq = this.pentatonic[pattern[this.noteIdx % pattern.length]!] ?? 329.63;
      this.noteIdx++;
      this.playTone(freq, 0.55, 0.018, 0, 'sine');
      if (this.noteIdx % 4 === 0) {
        this.playTone(freq * 0.5, 0.85, 0.014, 0.04, 'triangle');
      }
    }, 920);
  }

  stopAmbience(): void {
    if (this.ambienceTimer !== null) {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
  }

  playTileTurn(isBridge: boolean): void {
    this.unlock();
    if (isBridge) {
      this.playTone(230, 0.09, 0.055, 0, 'triangle');
      this.playTone(345, 0.07, 0.035, 0.018, 'sine');
    } else {
      this.playTone(340, 0.065, 0.05, 0, 'triangle');
      this.playTone(510, 0.055, 0.03, 0.015, 'sine');
    }
  }

  playBloom(delta: number): void {
    this.unlock();
    const notes = delta >= 4 ? [0, 2, 4, 5, 7] : [0, 2, 4];
    notes.forEach((n, i) => {
      this.playTone(this.pentatonic[n % this.pentatonic.length]!, 0.22, 0.042, i * 0.055, 'sine');
    });
  }

  playFootstep(stepIdx: number): void {
    const f = this.pentatonic[stepIdx % 5] ?? 329.63;
    this.playTone(f * 1.15, 0.09, 0.045, 0, 'triangle');
  }

  playFerryBell(): void {
    this.playTone(587.33, 0.45, 0.055, 0, 'sine');
    this.playTone(880, 0.55, 0.04, 0.14, 'sine');
  }

  playHint(): void {
    this.unlock();
    this.playTone(523.25, 0.15, 0.045, 0, 'sine');
    this.playTone(783.99, 0.22, 0.04, 0.08, 'sine');
  }

  playReunion(): void {
    this.unlock();
    [0, 2, 4, 5, 7, 5, 7].forEach((n, i) => {
      this.playTone(this.pentatonic[n % this.pentatonic.length]!, 0.36, 0.055, i * 0.075, i % 2 === 0 ? 'triangle' : 'sine');
    });
  }
}

const audio = new WoodlandAudio();

// ---------------------------------------------------------------------------
// Asset Cache
// ---------------------------------------------------------------------------

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLElement;

const sheetCache = new Map<string, SlicedSheet>();
let boatSprite: SingleSprite = { canvas: null, ready: false };
let backdropImg: HTMLImageElement | null = null;
let backdropReady = false;

function preloadAssets(): void {
  const bg = new Image();
  bg.onload = () => {
    backdropImg = bg;
    backdropReady = true;
  };
  bg.src = BACKDROP_URL;

  const boat = new Image();
  boat.onload = () => {
    boatSprite = keySingleProp(boat);
  };
  boat.src = CRITTERLINK_BOAT_URL;

  for (const url of Array.from(new Set(CRITTERLINK_CRITTERS.map((c) => c.sheetUrl)))) {
    if (sheetCache.has(url)) continue;
    sheetCache.set(url, { frames: [], ready: false });
    const img = new Image();
    img.onload = () => sheetCache.set(url, sliceExpressionSheet(img));
    img.src = url;
  }
}

// ---------------------------------------------------------------------------
// Game State
// ---------------------------------------------------------------------------

interface State {
  stage: CritterlinkStageSpec;
  stageIndex: number; // -1 for custom story
  isCustomStory: boolean;
  mode: 'practice' | 'daily';
  biome: CritterlinkWorldBiome;
  traveler: CritterProfile;
  destination: CritterProfile;
  zoneGrids: VisualCell[][][];
  zoneLit: boolean[][][];
  zoneSolved: boolean[];
  activeZoneIdx: number;
  waypointsLit: number;
  waypointsTotal: number;
  zoneLitCount: number;
  zoneTotalUnlocked: number;
  moves: number;
  history: HistoryStep[];
  phase: JourneyPhase;
  won: boolean;
  phaseTimer: number;
  mapPeek: boolean;
  hint: { zoneIdx: number; r: number; c: number; need: 1 | 2 | 3 } | null;
  hover: { zoneIdx: number; r: number; c: number } | null;
  travelerMood: CritterMood;
  destMood: CritterMood;
  // Walking / Ferry world-space animation state
  walkPath: Array<{ x: number; y: number }>;
  walkStepIdx: number;
  travelerPos: { x: number; y: number };
  sailStart: { x: number; y: number };
  sailEnd: { x: number; y: number };
  sailProgress: number;
  sailKind: 'ferry' | 'bridge';
  // Camera
  camX: number;
  camY: number;
  camZoom: number;
  targetCamX: number;
  targetCamY: number;
  targetCamZoom: number;
  zoneLayouts: ZoneLayout[];
  worldBounds: { minX: number; maxX: number; minY: number; maxY: number };
  runStartedAtMs: number;
  sanctuary: SanctuarySave;
  particles: Particle[];
  pollen: PollenMote[];
  celebrateRing: number;
}

const initialStage = CRITTERLINK_STAGES[0]!;
const state: State = {
  stage: initialStage,
  stageIndex: 0,
  isCustomStory: false,
  mode: 'practice',
  biome: getCritterlinkWorldById(initialStage.biomeId),
  traveler: getCritterById(initialStage.travelerId),
  destination: getCritterById(initialStage.destinationId),
  zoneGrids: [],
  zoneLit: [],
  zoneSolved: [],
  activeZoneIdx: 0,
  waypointsLit: 0,
  waypointsTotal: 0,
  zoneLitCount: 0,
  zoneTotalUnlocked: 0,
  moves: 0,
  history: [],
  phase: 'playing',
  won: false,
  phaseTimer: 0,
  mapPeek: false,
  hint: null,
  hover: null,
  travelerMood: 'stranded',
  destMood: 'stranded',
  walkPath: [],
  walkStepIdx: 0,
  travelerPos: { x: 0, y: 0 },
  sailStart: { x: 0, y: 0 },
  sailEnd: { x: 0, y: 0 },
  sailProgress: 0,
  sailKind: 'ferry',
  camX: 0,
  camY: 0,
  camZoom: 1,
  targetCamX: 0,
  targetCamY: 0,
  targetCamZoom: 1,
  zoneLayouts: [],
  worldBounds: { minX: 0, maxX: 600, minY: 0, maxY: 400 },
  runStartedAtMs: Date.now(),
  sanctuary: loadSanctuary(),
  particles: [],
  pollen: [],
  celebrateRing: 0,
};

let cssW = 800;
let cssH = 600;
let animTime = 0;
let lastFrameMs = performance.now();
let toastTimer = 0;
let winModalTimer: number | null = null;
let reopeningFromSanctuary = false;

function initPollen(): void {
  state.pollen = Array.from({ length: 30 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 53) % 1000) / 1000,
    r: 1.5 + (i % 4) * 0.85,
    sx: 0.007 + (i % 5) * 0.0025,
    sy: -0.005 - (i % 3) * 0.0025,
    phase: i * 1.19,
  }));
}

function showToast(text: string): void {
  const el = document.getElementById('bloomToast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 1450);
}

function setStoryBanner(text: string | null): void {
  const el = document.getElementById('storyBanner');
  if (!el) return;
  if (!text) {
    el.classList.remove('show');
    return;
  }
  el.textContent = text;
  el.classList.add('show');
}

// ---------------------------------------------------------------------------
// World-Space Layout & Camera Helpers
// ---------------------------------------------------------------------------

function edgePortWorldPos(zl: ZoneLayout, port: { r: number; c: number; dir: CritterlinkDir }, distOut: number): { x: number; y: number } {
  const step = zl.tile + zl.gap;
  const cx = zl.x + port.c * step + zl.tile * 0.5;
  const cy = zl.y + port.r * step + zl.tile * 0.5;
  const off = zl.tile * 0.5 + distOut;
  if (port.dir === 0) return { x: cx, y: cy - off };
  if (port.dir === 1) return { x: cx + off, y: cy };
  if (port.dir === 2) return { x: cx, y: cy + off };
  return { x: cx - off, y: cy };
}

function tileCenterWorld(zl: ZoneLayout, r: number, c: number): { x: number; y: number } {
  const step = zl.tile + zl.gap;
  return {
    x: zl.x + c * step + zl.tile * 0.5,
    y: zl.y + r * step + zl.tile * 0.5,
  };
}

function recomputeWorldLayout(): void {
  const baseTile = 92;
  const baseGap = 10;
  const channelW = 190;
  const layouts: ZoneLayout[] = [];
  let cursorX = 0;

  const maxH = Math.max(...state.stage.zones.map((z) => z.size * baseTile + (z.size - 1) * baseGap));
  for (let i = 0; i < state.stage.zones.length; i++) {
    const z = state.stage.zones[i]!;
    const sizePx = z.size * baseTile + (z.size - 1) * baseGap;
    const chW = i < state.stage.zones.length - 1 ? channelW : 0;
    layouts.push({
      x: cursorX,
      y: (maxH - sizePx) * 0.5,
      sizePx,
      tile: baseTile,
      gap: baseGap,
      channelAfterW: chW,
    });
    cursorX += sizePx + chW;
  }

  state.zoneLayouts = layouts;
  state.worldBounds = {
    minX: -125,
    maxX: cursorX + 125,
    minY: -54,
    maxY: maxH + 62,
  };
}

function computeZoneCameraTarget(zoneIdx: number): { x: number; y: number; zoom: number } {
  const zl = state.zoneLayouts[zoneIdx] ?? state.zoneLayouts[0]!;
  const insets = getHudSafeInsets(true);
  const availW = Math.max(200, cssW - insets.safeLeft - insets.safeRight);
  const availH = Math.max(200, cssH - insets.safeTop - insets.safeBottom);
  const padX = cssW < 560 ? 116 : 210;
  const padY = cssW < 560 ? 96 : 84;
  const zoom = Math.min(availW / (zl.sizePx + padX), availH / (zl.sizePx + padY), 1.15);
  return {
    x: zl.x + zl.sizePx * 0.5,
    y: zl.y + zl.sizePx * 0.5 + (insets.safeBottom - insets.safeTop) * 0.08 / Math.max(0.3, zoom),
    zoom: Math.max(0.35, zoom),
  };
}

function computeOverviewCameraTarget(): { x: number; y: number; zoom: number } {
  const b = state.worldBounds;
  const w = Math.max(240, b.maxX - b.minX);
  const h = Math.max(200, b.maxY - b.minY);
  const insets = getHudSafeInsets(true);
  const availW = Math.max(200, cssW - insets.safeLeft - insets.safeRight - 24);
  const availH = Math.max(200, cssH - insets.safeTop - insets.safeBottom - 36);
  const zoom = Math.min(availW / w, availH / h, 1.05);
  return {
    x: (b.minX + b.maxX) * 0.5,
    y: (b.minY + b.maxY) * 0.5,
    zoom: Math.max(0.18, zoom),
  };
}

function snapCameraTo(target: { x: number; y: number; zoom: number }): void {
  state.camX = target.x;
  state.camY = target.y;
  state.camZoom = target.zoom;
  state.targetCamX = target.x;
  state.targetCamY = target.y;
  state.targetCamZoom = target.zoom;
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  cssW = Math.max(200, Math.floor(rect.width));
  cssH = Math.max(240, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (state.zoneLayouts.length > 0) {
    const tgt = state.mapPeek ? computeOverviewCameraTarget() : computeZoneCameraTarget(state.activeZoneIdx);
    state.targetCamX = tgt.x;
    state.targetCamY = tgt.y;
    state.targetCamZoom = tgt.zoom;
  }
}

// ---------------------------------------------------------------------------
// Stage Loading & Evaluation
// ---------------------------------------------------------------------------

function evaluateZoneAndMoods(zoneIdx: number): { deltaLit: number; isSolved: boolean } {
  const zone = state.stage.zones[zoneIdx];
  const grid = state.zoneGrids[zoneIdx];
  if (!zone || !grid) return { deltaLit: 0, isSolved: false };

  const prev = state.zoneLitCount;
  const ev = evaluateCritterlinkZone(zone, grid);
  state.zoneLit[zoneIdx] = ev.lit;
  state.zoneLitCount = ev.litCount;
  state.zoneTotalUnlocked = ev.totalUnlocked;
  state.waypointsLit = ev.waypointsReached;
  state.waypointsTotal = ev.totalWaypoints;

  const ratio = ev.totalUnlocked > 0 ? ev.litCount / ev.totalUnlocked : 0;
  state.travelerMood = computeCritterMood(ratio, ev.litCount > 0, state.won);
  const isFinalZone = zoneIdx === state.stage.zones.length - 1;
  state.destMood = state.won
    ? 'celebrating'
    : isFinalZone && ratio >= 0.7
      ? 'excited'
      : isFinalZone && ev.litCount > 0
        ? 'hopeful'
        : 'stranded';

  return {
    deltaLit: ev.litCount - prev,
    isSolved: ev.isSolved,
  };
}

function loadStage(
  stage: CritterlinkStageSpec,
  stageIndex: number,
  mode: 'practice' | 'daily' = 'practice',
  isCustom = false,
): void {
  if (winModalTimer !== null) {
    window.clearTimeout(winModalTimer);
    winModalTimer = null;
  }
  state.stage = stage;
  state.stageIndex = stageIndex;
  state.isCustomStory = isCustom;
  state.mode = mode;
  state.biome = getCritterlinkWorldById(stage.biomeId);
  state.traveler = getCritterById(stage.travelerId);
  state.destination = getCritterById(stage.destinationId);

  state.zoneGrids = stage.zones.map((z) =>
    z.tiles.map((row, r) =>
      row.map((tile, c) => ({
        r,
        c,
        kind: tile.kind,
        rot: tile.rot,
        targetAngle: tile.rot * (Math.PI / 2),
        visAngle: tile.rot * (Math.PI / 2),
        locked: tile.locked,
        elev: 0,
        bloom: 0,
      })),
    ),
  );
  state.zoneLit = stage.zones.map((z) =>
    Array.from({ length: z.size }, () => Array<boolean>(z.size).fill(false)),
  );
  state.zoneSolved = stage.zones.map(() => false);
  state.activeZoneIdx = 0;
  state.moves = 0;
  state.history = [];
  state.won = false;
  state.hint = null;
  state.mapPeek = false;
  state.particles = [];
  state.celebrateRing = 0;
  state.walkPath = [];
  state.walkStepIdx = 0;
  state.sailProgress = 0;
  state.runStartedAtMs = Date.now();

  recomputeWorldLayout();
  resizeCanvas();

  const z0 = stage.zones[0]!;
  const zl0 = state.zoneLayouts[0]!;
  state.travelerPos = edgePortWorldPos(zl0, z0.entry, 62);
  state.zoneLitCount = 0;
  evaluateZoneAndMoods(0);

  // Trigger opening camera flyover on multi-zone journeys or Stage 1 intro!
  const shouldFlyover = stage.zones.length > 1 || stage.id === 1 || isCustom;
  if (shouldFlyover) {
    state.phase = 'flyover';
    state.phaseTimer = 0;
    snapCameraTo(computeOverviewCameraTarget());
    setStoryBanner(stage.storyIntro);
  } else {
    state.phase = 'playing';
    snapCameraTo(computeZoneCameraTarget(0));
    setStoryBanner(null);
  }

  document.getElementById('winModal')?.classList.add('hidden');
  document.getElementById('winModal')?.classList.remove('flex');
  document.getElementById('sanctuaryModal')?.classList.add('hidden');
  document.getElementById('sanctuaryModal')?.classList.remove('flex');

  if (!isCustom) {
    void startTrackedGameRun('critterlink', mode);
  }
  updateHUD();
}

function updateHUD(): void {
  const s = state.stage;
  const sub = document.getElementById('levelSubtitle');
  const zTotal = s.zones.length;
  const modePrefix = state.isCustomStory ? 'Story • ' : state.mode === 'daily' ? 'Daily • ' : '';
  const zTitle = s.zones[state.activeZoneIdx]?.title ?? s.title;
  if (sub) {
    sub.textContent = `${modePrefix}${s.title} • ${zTitle} (Act ${s.act})`;
  }

  const mv = document.getElementById('movesDisplay');
  if (mv) mv.textContent = String(state.moves);

  const prog = document.getElementById('storyProgressDisplay');
  if (prog) {
    const wpSuffix = state.waypointsTotal > 0 ? ` • ★${state.waypointsLit}/${state.waypointsTotal}` : '';
    prog.textContent = `Z${Math.min(zTotal, state.activeZoneIdx + 1)}/${zTotal}${wpSuffix}`;
  }

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) {
    undoBtn.disabled = state.history.length === 0 || state.phase !== 'playing' || state.won;
  }

  const mapLabel = document.getElementById('mapPeekLabel');
  if (mapLabel) mapLabel.textContent = state.mapPeek ? 'Focus' : 'Map';

  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (sel && state.stageIndex >= 0 && sel.value !== String(state.stageIndex)) {
    sel.value = String(state.stageIndex);
  }

  const sc = document.getElementById('sanctuaryCount');
  if (sc) sc.textContent = `${state.sanctuary.rescuedIds.length}/${CRITTERLINK_CRITTERS.length}`;
}

function populateIslandSelect(): void {
  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (!sel) return;
  sel.innerHTML = '';
  for (let i = 0; i < CRITTERLINK_STAGES.length; i++) {
    const st = CRITTERLINK_STAGES[i]!;
    const cleared = state.sanctuary.clearedStages.includes(st.id) ? ' ✓' : '';
    const zTag = st.zones.length > 1 ? ` · ${st.zones.length}Z` : '';
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `${st.id}. ${st.title} (A${st.act}${zTag})${cleared}`;
    if (i === state.stageIndex) opt.selected = true;
    sel.appendChild(opt);
  }
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

function spawnWorldBurst(x: number, y: number, colors: string[], count: number, hearts = false): void {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = 48 + Math.random() * 145;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 34,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length]!,
      alpha: 1,
      decay: 0.68 + Math.random() * 0.45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 7,
      shape: hearts && i % 3 === 0 ? 'heart' : i % 2 === 0 ? 'petal' : 'spark',
    });
  }
}

// ---------------------------------------------------------------------------
// Player Actions
// ---------------------------------------------------------------------------

function rotateTile(zoneIdx: number, r: number, c: number): void {
  if (state.phase === 'flyover') {
    finishFlyover();
    return;
  }
  if (state.phase !== 'playing' || state.won || zoneIdx !== state.activeZoneIdx) return;

  const zone = state.stage.zones[zoneIdx];
  const cell = state.zoneGrids[zoneIdx]?.[r]?.[c];
  if (!zone || !cell || cell.locked || cell.kind === 'locked') return;

  const isBridge = zone.terrain[r]?.[c] === 'brook';
  audio.playTileTurn(isBridge);

  state.history.push({
    zoneIdx,
    r,
    c,
    prevRot: cell.rot,
    prevAngle: cell.targetAngle,
  });

  // Monotonic clockwise accumulation — rapid double-taps NEVER spin backward!
  cell.rot = (cell.rot + 1) % 4;
  cell.targetAngle += Math.PI / 2;
  cell.elev = 1;
  state.moves += 1;

  // Update hint badge live until tile reaches solved orientation
  if (state.hint && state.hint.zoneIdx === zoneIdx && state.hint.r === r && state.hint.c === c) {
    const solRot = zone.solutionRots[r]?.[c] ?? cell.rot;
    const need = getTileRotationsNeeded(cell.kind, cell.rot, solRot);
    if (need === 0) state.hint = null;
    else state.hint.need = need;
  }

  const { deltaLit, isSolved } = evaluateZoneAndMoods(zoneIdx);
  const zl = state.zoneLayouts[zoneIdx]!;
  const center = tileCenterWorld(zl, r, c);

  if (isSolved) {
    state.zoneSolved[zoneIdx] = true;
    state.hint = null;
    state.mapPeek = false;
    state.travelerMood = 'excited';
    if (zoneIdx === state.stage.zones.length - 1) state.destMood = 'excited';

    // Run single O(N²) BFS once on solve so traveler physically walks the path!
    const gridPath = findZoneWalkPath(zone, state.zoneGrids[zoneIdx]!);
    const entryPos = edgePortWorldPos(zl, zone.entry, 62);
    const exitPos = edgePortWorldPos(zl, zone.exit, zoneIdx < state.stage.zones.length - 1 ? 48 : 54);
    state.walkPath = [
      entryPos,
      ...gridPath.map((pt) => tileCenterWorld(zl, pt.r, pt.c)),
      exitPos,
    ];
    state.walkStepIdx = 0;
    state.phase = 'walking_zone';
    state.phaseTimer = 0;
    audio.playBloom(5);
    spawnWorldBurst(center.x, center.y, ['#FFD166', '#FFF7E8', '#96D881', '#FF9E64'], 16, false);
    showToast(zoneIdx < state.stage.zones.length - 1 ? 'PATH OPEN! ONWARD →' : 'ALL CONNECTED! ♥');
    updateHUD();
    return;
  }

  if (deltaLit >= 2) {
    audio.playBloom(deltaLit);
    spawnWorldBurst(center.x, center.y, [state.biome.pollenColor, '#FFF7E8', '#96D881'], 10, false);
    if (deltaLit >= 3) showToast(`+${deltaLit} BLOOM!`);
  }
  updateHUD();
}

function finishFlyover(): void {
  state.phase = 'playing';
  setStoryBanner(null);
  const tgt = computeZoneCameraTarget(state.activeZoneIdx);
  state.targetCamX = tgt.x;
  state.targetCamY = tgt.y;
  state.targetCamZoom = tgt.zoom;
}

function completeStageReunion(): void {
  state.won = true;
  state.phase = 'reunion';
  state.travelerMood = 'celebrating';
  state.destMood = 'celebrating';
  state.celebrateRing = 1;
  audio.playReunion();

  const lastZl = state.zoneLayouts[state.zoneLayouts.length - 1]!;
  const lastZone = state.stage.zones[state.stage.zones.length - 1]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 68);
  spawnWorldBurst(destPt.x, destPt.y, ['#FFD166', '#FF7E67', '#96D881', '#FFF7E8'], 32, true);
  showToast('FRIENDS REUNITED! ♥');

  const elapsedSeconds = Math.max(1, Math.round((Date.now() - state.runStartedAtMs) / 1000));
  const score = computeCritterlinkScore(state.moves, state.stage.totalPar, elapsedSeconds);
  const utcDateKey = new Date().toISOString().slice(0, 10);

  const newlyRescued: string[] = [];
  for (const c of [state.traveler, state.destination]) {
    if (!state.sanctuary.rescuedIds.includes(c.id)) {
      state.sanctuary.rescuedIds.push(c.id);
      newlyRescued.push(c.name);
    }
  }
  if (!state.isCustomStory && !state.sanctuary.clearedStages.includes(state.stage.id)) {
    state.sanctuary.clearedStages.push(state.stage.id);
  }
  saveSanctuary(state.sanctuary);
  populateIslandSelect();

  if (!state.isCustomStory) {
    void reportGameScore({
      gameId: 'critterlink',
      rawScore: score,
      won: true,
      mode: state.mode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `critterlink-${state.mode}-${utcDateKey}-s${state.stage.id}-${state.runStartedAtMs}`,
    });
  }

  updateHUD();
  winModalTimer = window.setTimeout(() => showWinModal(score, newlyRescued), 850);
}

function undoMove(): void {
  if (state.phase !== 'playing' || state.won || state.history.length === 0) return;
  const last = state.history.pop()!;
  if (last.zoneIdx !== state.activeZoneIdx) return;
  const cell = state.zoneGrids[last.zoneIdx]?.[last.r]?.[last.c];
  if (cell) {
    cell.rot = last.prevRot;
    cell.targetAngle = last.prevAngle;
    cell.elev = 0.65;
  }
  state.moves = Math.max(0, state.moves - 1);
  state.hint = null;
  evaluateZoneAndMoods(state.activeZoneIdx);
  audio.playTileTurn(false);
  updateHUD();
}

function showHint(): void {
  if (state.phase === 'flyover') {
    finishFlyover();
    return;
  }
  if (state.phase !== 'playing' || state.won) return;
  const zone = state.stage.zones[state.activeZoneIdx]!;
  const grid = state.zoneGrids[state.activeZoneIdx]!;
  const h = getZoneBakedHint(zone, grid);
  if (!h) {
    showToast('Every path tile looks aligned!');
    return;
  }
  audio.playHint();
  state.hint = {
    zoneIdx: state.activeZoneIdx,
    r: h.r,
    c: h.c,
    need: h.rotationsNeeded,
  };
  const cell = grid[h.r]?.[h.c];
  if (cell) cell.elev = 0.9;
  const center = tileCenterWorld(state.zoneLayouts[state.activeZoneIdx]!, h.r, h.c);
  spawnWorldBurst(center.x, center.y, ['#FFD166', '#FFF7E8'], 8, false);
}

function toggleMapPeek(): void {
  if (state.phase === 'flyover') {
    finishFlyover();
    return;
  }
  state.mapPeek = !state.mapPeek;
  const tgt = state.mapPeek ? computeOverviewCameraTarget() : computeZoneCameraTarget(state.activeZoneIdx);
  state.targetCamX = tgt.x;
  state.targetCamY = tgt.y;
  state.targetCamZoom = tgt.zoom;
  updateHUD();
}

// ---------------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------------

function drawCritterPreview(el: HTMLCanvasElement | null, critter: CritterProfile, frameIdx: 0 | 1 | 2 | 3): void {
  if (!el) return;
  const cctx = el.getContext('2d');
  if (!cctx) return;
  cctx.clearRect(0, 0, el.width, el.height);
  const frame = sheetCache.get(critter.sheetUrl)?.frames[frameIdx];
  if (frame) {
    const pad = 4;
    const sz = Math.min(el.width, el.height) - pad * 2;
    cctx.drawImage(frame, pad, pad, sz, sz);
  }
}

function showWinModal(score: number, newlyRescued: string[]): void {
  const modal = document.getElementById('winModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const normalized = Math.min(1000, Math.round((score / 1800) * 1000));
  const par = state.stage.totalPar;
  const stars = state.moves <= par ? 5 : state.moves <= par + 2 ? 4 : state.moves <= par + 5 ? 3 : 2;

  const title = document.getElementById('winTitle');
  if (title) title.textContent = `${state.traveler.name} & ${state.destination.name} Reunited!`;
  const sub = document.getElementById('winSubtitle');
  if (sub) {
    sub.textContent = `${state.stage.title} • ${state.stage.zones.length} Zone${state.stage.zones.length > 1 ? 's' : ''} (${state.biome.name})`;
  }
  const starsEl = document.getElementById('winStars');
  if (starsEl) {
    starsEl.innerHTML = Array.from({ length: 5 }, (_, i) =>
      `<span class="text-2xl ${i < stars ? 'text-[#F5B73B]' : 'text-[#D7E2D8]'}">&#9733;</span>`,
    ).join('');
  }
  const badge = document.getElementById('winNewBadge');
  if (badge) {
    if (newlyRescued.length > 0) {
      badge.classList.remove('hidden');
      badge.textContent = `Welcomed to Sanctuary: ${newlyRescued.join(' & ')}!`;
    } else {
      badge.classList.add('hidden');
    }
  }
  (document.getElementById('winMoves') as HTMLElement).textContent = String(state.moves);
  (document.getElementById('winPar') as HTMLElement).textContent = String(par);
  (document.getElementById('winScore') as HTMLElement).textContent = String(normalized);

  drawCritterPreview(document.getElementById('winWaitingCanvas') as HTMLCanvasElement | null, state.traveler, 3);
  drawCritterPreview(document.getElementById('winFriendCanvas') as HTMLCanvasElement | null, state.destination, 3);
}

function openSanctuaryModal(fromWin = false): void {
  reopeningFromSanctuary = fromWin;
  const modal = document.getElementById('sanctuaryModal');
  const grid = document.getElementById('sanctuaryGrid');
  const sub = document.getElementById('sanctuarySubtitle');
  if (!modal || !grid) return;

  if (sub) {
    sub.textContent = `${state.sanctuary.rescuedIds.length} of ${CRITTERLINK_CRITTERS.length} friends safe • ${state.sanctuary.clearedStages.length}/${CRITTERLINK_STAGES.length} journeys completed`;
  }

  grid.innerHTML = '';
  for (const critter of CRITTERLINK_CRITTERS) {
    const unlocked = state.sanctuary.rescuedIds.includes(critter.id);
    const card = document.createElement('div');
    card.className = `rounded-2xl p-3 border text-center ${
      unlocked
        ? 'bg-[#FFFDF8] border-[#7CB37A]/50 shadow-sm'
        : 'bg-[#EEF3EE]/80 border-[#B8CBB9]/50 opacity-75'
    }`;

    const cv = document.createElement('canvas');
    cv.width = 96;
    cv.height = 96;
    cv.className = 'w-16 h-16 mx-auto rounded-xl mb-1.5';
    cv.style.background = unlocked ? critter.bgTintHex : '#E2EAE2';
    drawCritterPreview(cv, critter, unlocked ? 3 : 0);
    if (!unlocked) cv.style.filter = 'grayscale(0.9) opacity(0.55)';

    const name = document.createElement('div');
    name.className = 'cl-display text-sm font-extrabold text-[#2F4838]';
    name.textContent = unlocked ? critter.name : '???';
    const sp = document.createElement('div');
    sp.className = 'text-[10px] font-bold uppercase tracking-wider text-[#5C7A66]';
    sp.textContent = unlocked ? critter.species : 'Waiting on island';
    const trait = document.createElement('div');
    trait.className = 'text-[11px] text-[#4E6957] mt-1 leading-snug';
    trait.textContent = unlocked ? critter.trait : 'Complete a reunion journey to unlock';
    card.append(cv, name, sp, trait);
    grid.appendChild(card);
  }
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeSanctuaryModal(): void {
  document.getElementById('sanctuaryModal')?.classList.add('hidden');
  document.getElementById('sanctuaryModal')?.classList.remove('flex');
  if (reopeningFromSanctuary && state.won) {
    reopeningFromSanctuary = false;
    document.getElementById('winModal')?.classList.remove('hidden');
    document.getElementById('winModal')?.classList.add('flex');
  }
}

// ---------------------------------------------------------------------------
// Tactile Woodland Rendering (Clipped Cobblestones, Brook Bridges & Ferry!)
// ---------------------------------------------------------------------------

function roundedRect(x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawBackdrop(): void {
  const b = state.biome;
  const grad = ctx.createLinearGradient(0, 0, 0, cssH);
  grad.addColorStop(0, b.skyTop);
  grad.addColorStop(1, b.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cssW, cssH);

  if (backdropReady && backdropImg) {
    const iw = backdropImg.naturalWidth || 1;
    const ih = backdropImg.naturalHeight || 1;
    const scale = Math.max(cssW / iw, cssH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(backdropImg, (cssW - dw) * 0.5, (cssH - dh) * 0.5, dw, dh);
    ctx.restore();
    ctx.fillStyle = b.overlayTint;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  for (const m of state.pollen) {
    const px = (((m.x + animTime * m.sx) % 1) + 1) % 1 * cssW;
    const py = (((m.y + animTime * m.sy) % 1) + 1) % 1 * cssH;
    ctx.fillStyle = b.pollenColor;
    ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(animTime * 1.9 + m.phase));
    ctx.beginPath();
    ctx.arc(px, py, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRiverChannel(x: number, y: number, w: number, h: number, kind: 'ferry' | 'bridge', showIdleBoat: boolean): void {
  const topY = y - 22;
  const fullH = h + 44;

  if (kind === 'bridge') {
    // Cozy garden timber bridge across a lush mossy stream ravine
    ctx.fillStyle = state.biome.waterDeep;
    roundedRect(x + w * 0.25, topY, w * 0.5, fullH, 24);
    ctx.fill();
    ctx.fillStyle = state.biome.waterTop;
    roundedRect(x + w * 0.25 + 4, topY + 3, w * 0.5 - 8, fullH - 10, 20);
    ctx.fill();

    // Animated water ripples
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ry = topY + ((i * 64 + animTime * 26) % (fullH - 20)) + 10;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.36, ry);
      ctx.lineTo(x + w * 0.64, ry);
      ctx.stroke();
    }

    // Timber arch bridge linking Zone A exit → Zone B entry
    const by = y + h * 0.5 - 24;
    ctx.fillStyle = 'rgba(47, 72, 56, 0.22)';
    roundedRect(x - 10, by + 10, w + 20, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#7D512C';
    roundedRect(x - 10, by, w + 20, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#BA854F';
    for (let px = x - 2; px < x + w + 8; px += 18) {
      roundedRect(px, by + 4, 13, 40, 3);
      ctx.fill();
    }
    return;
  }

  // Wide Whispering River Channel for the Wooden Ferry!
  ctx.fillStyle = state.biome.waterDeep;
  roundedRect(x + 16, topY + 4, w - 32, fullH, 28);
  ctx.fill();

  const wGrad = ctx.createLinearGradient(x + 16, 0, x + w - 16, 0);
  wGrad.addColorStop(0, '#59BED6');
  wGrad.addColorStop(0.5, '#72D2E6');
  wGrad.addColorStop(1, '#52B4CE');
  ctx.fillStyle = wGrad;
  roundedRect(x + 16, topY, w - 32, fullH - 8, 28);
  ctx.fill();

  // Gentle scrolling wave crests
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const wy = topY + ((i * 58 + animTime * 34) % (fullH - 36)) + 16;
    const wx = x + 36 + (i % 2) * 34;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 22, wy - 6, wx + 44, wy);
    ctx.stroke();
  }

  // Left & Right wooden ferry piers
  const pierY = y + h * 0.5 - 22;
  for (const px of [x - 8, x + w - 34]) {
    ctx.fillStyle = '#6D482A';
    roundedRect(px, pierY + 7, 42, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#B88450';
    roundedRect(px, pierY, 42, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#D5A771';
    for (let sx = px + 4; sx < px + 36; sx += 11) {
      ctx.fillRect(sx, pierY + 3, 7, 38);
    }
  }

  if (showIdleBoat) {
    const bob = Math.sin(animTime * 2.6) * 4;
    drawBoat(x + 62, pierY + 22 + bob, 86, false);
  }
}

function drawBoat(x: number, y: number, w: number, hasWake: boolean): void {
  if (hasWake) {
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y + 6);
    ctx.quadraticCurveTo(x - w * 0.65, y - 4, x - w * 0.85, y + 10);
    ctx.moveTo(x - w * 0.42, y + 16);
    ctx.quadraticCurveTo(x - w * 0.65, y + 26, x - w * 0.85, y + 18);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(24, 72, 92, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 20, w * 0.45, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  if (boatSprite.ready && boatSprite.canvas) {
    const ratio = boatSprite.canvas.height / Math.max(1, boatSprite.canvas.width);
    const dw = w;
    const dh = w * ratio;
    ctx.drawImage(boatSprite.canvas, x - dw * 0.5, y - dh * 0.52, dw, dh);
  } else {
    ctx.fillStyle = '#9C6644';
    roundedRect(x - w * 0.42, y - 16, w * 0.84, 30, 12);
    ctx.fill();
  }
}

function drawEntryOrExitDock(zl: ZoneLayout, port: { r: number; c: number; dir: CritterlinkDir }, isEntry: boolean): void {
  const step = zl.tile + zl.gap;
  const cx = zl.x + port.c * step + zl.tile * 0.5;
  const cy = zl.y + port.r * step + zl.tile * 0.5;
  const dockLen = 28;
  const dockW = 36;

  ctx.save();
  ctx.translate(cx, cy);
  if (port.dir === 0) ctx.rotate(-Math.PI / 2);
  else if (port.dir === 2) ctx.rotate(Math.PI / 2);
  else if (port.dir === 3) ctx.rotate(Math.PI);

  const sx = zl.tile * 0.5 - 3;
  // Soft shadow
  ctx.fillStyle = 'rgba(47, 72, 56, 0.2)';
  roundedRect(sx, -dockW * 0.5 + 6, dockLen, dockW, 6);
  ctx.fill();
  // Wood base
  ctx.fillStyle = isEntry ? '#6D482A' : '#8A5F1A';
  roundedRect(sx, -dockW * 0.5 + 3, dockLen, dockW, 6);
  ctx.fill();
  // Warm plank top
  ctx.fillStyle = isEntry ? '#C99B63' : '#F2C14E';
  roundedRect(sx, -dockW * 0.5, dockLen, dockW, 6);
  ctx.fill();
  // Plank seams
  ctx.fillStyle = isEntry ? '#8B6235' : '#C98A1A';
  ctx.fillRect(sx + 8, -dockW * 0.5 + 3, 2, dockW - 6);
  ctx.fillRect(sx + 18, -dockW * 0.5 + 3, 2, dockW - 6);
  ctx.restore();
}

function drawMushroomObstacle(cx: number, cy: number, tile: number): void {
  ctx.fillStyle = 'rgba(47, 72, 56, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.2, tile * 0.28, tile * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF3DC';
  roundedRect(cx - tile * 0.11, cy - tile * 0.01, tile * 0.22, tile * 0.22, tile * 0.08);
  ctx.fill();

  ctx.fillStyle = '#E86F5A';
  ctx.beginPath();
  ctx.ellipse(cx, cy - tile * 0.01, tile * 0.27, tile * 0.19, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F79D8A';
  ctx.beginPath();
  ctx.ellipse(cx - tile * 0.06, cy - tile * 0.07, tile * 0.11, tile * 0.06, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF7E8';
  for (const [dx, dy, dr] of [
    [-0.12, -0.06, 0.036],
    [0.05, -0.12, 0.038],
    [0.14, -0.05, 0.028],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx + tile * dx, cy + tile * dy, tile * dr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCobblestoneOrBridgePath(
  cell: VisualCell,
  cx: number,
  cy: number,
  tile: number,
  lit: boolean,
  isBrook: boolean,
): void {
  const dirs = getCritterlinkConnectors(cell.kind, 0);
  if (dirs.length === 0) return;

  const half = tile * 0.5;
  const baseW = Math.max(18, tile * 0.38);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(cell.visAngle);

  if (isBrook) {
    // Rotating Cedar Plank Bridge over sparkling brook!
    ctx.strokeStyle = lit ? '#6D4316' : '#4E3926';
    ctx.lineWidth = baseW + 5;
    ctx.lineCap = 'butt';
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * (half + 2), Math.sin(ang) * (half + 2));
      ctx.stroke();
    }
    ctx.strokeStyle = lit ? '#F2C14E' : '#B58453';
    ctx.lineWidth = baseW;
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * (half + 2), Math.sin(ang) * (half + 2));
      ctx.stroke();
    }
    // Cross plank lines
    ctx.strokeStyle = lit ? '#A46A1A' : '#714F30';
    ctx.lineWidth = 2;
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      for (const dist of [half * 0.34, half * 0.62, half * 0.88]) {
        const px = Math.cos(ang) * dist;
        const py = Math.sin(ang) * dist;
        ctx.beginPath();
        ctx.moveTo(px - nx * (baseW * 0.44), py - ny * (baseW * 0.44));
        ctx.lineTo(px + nx * (baseW * 0.44), py + ny * (baseW * 0.44));
        ctx.stroke();
      }
    }
    // Center wood hub
    ctx.fillStyle = lit ? '#FFE49E' : '#CC9E6B';
    ctx.beginPath();
    ctx.arc(0, 0, baseW * 0.42, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Warm Woodland Cobblestone Pathway!
    if (lit) {
      ctx.strokeStyle = state.biome.pathGlow;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = baseW + 10;
      ctx.lineCap = 'round';
      for (const d of dirs) {
        const ang = (d - 1) * (Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * (half + 4), Math.sin(ang) * (half + 4));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Earthy dirt curb
    ctx.strokeStyle = lit ? '#9C6D24' : '#756656';
    ctx.lineWidth = baseW + 4;
    ctx.lineCap = 'round';
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * (half + 4), Math.sin(ang) * (half + 4));
      ctx.stroke();
    }

    // Packed sand / golden road bed
    ctx.strokeStyle = lit ? state.biome.pathLit : state.biome.pathDry;
    ctx.lineWidth = baseW;
    ctx.lineCap = 'round';
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * (half + 4), Math.sin(ang) * (half + 4));
      ctx.stroke();
    }

    // Rounded stepping flagstones along every arm
    const stoneColor = lit ? '#FFF5D1' : '#DFD4C8';
    const stoneShade = lit ? '#E2B449' : '#B3A494';
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      for (const dist of [half * 0.42, half * 0.8]) {
        const sx = Math.cos(ang) * dist;
        const sy = Math.sin(ang) * dist;
        ctx.fillStyle = stoneShade;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 1.5, baseW * 0.34, baseW * 0.25, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = stoneColor;
        ctx.beginPath();
        ctx.ellipse(sx, sy, baseW * 0.32, baseW * 0.22, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle blooming flower beside lit path
      if (lit) {
        const nx = -Math.sin(ang);
        const ny = Math.cos(ang);
        const fx = Math.cos(ang) * half * 0.56 + nx * (baseW * 0.62);
        const fy = Math.sin(ang) * half * 0.56 + ny * (baseW * 0.62);
        ctx.fillStyle = '#FF9E64';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF7D6';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center hub stepping stone
    ctx.fillStyle = stoneShade;
    ctx.beginPath();
    ctx.arc(0, 1.5, baseW * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stoneColor;
    ctx.beginPath();
    ctx.arc(0, 0, baseW * 0.33, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawWaypointBadge(cx: number, cy: number, kind: 'chick' | 'lantern' | 'berry', lit: boolean): void {
  const bob = Math.sin(animTime * 4.5 + cx * 0.05) * (lit ? 3.5 : 1.5);
  const by = cy - 16 + bob;
  ctx.save();
  ctx.fillStyle = lit ? '#FFD166' : '#FFFDF8';
  ctx.strokeStyle = lit ? '#B47A0E' : '#8A9A8C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, by, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'chick') {
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(cx, by + 1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3D2B22';
    ctx.beginPath();
    ctx.arc(cx - 2.4, by, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 2.4, by, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E86F5A';
    ctx.beginPath();
    ctx.moveTo(cx - 2, by + 2.5);
    ctx.lineTo(cx + 2, by + 2.5);
    ctx.lineTo(cx, by + 5);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'lantern') {
    ctx.fillStyle = lit ? '#FFF7B0' : '#D5CFC3';
    roundedRect(cx - 4.5, by - 5.5, 9, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#6B4F28';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FF5C77';
    ctx.beginPath();
    ctx.arc(cx, by + 1.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#52B788';
    ctx.beginPath();
    ctx.ellipse(cx + 2, by - 5, 4, 2, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeechBubble(x: number, y: number, mood: CritterMood): void {
  const glyph = mood === 'celebrating' ? '♥' : mood === 'excited' ? '!' : mood === 'hopeful' ? '♪' : '?';
  const color = mood === 'celebrating' ? '#FF5C77' : mood === 'excited' ? '#D97706' : mood === 'hopeful' ? '#2D8A62' : '#5E7065';
  const bob = Math.sin(animTime * 3.8) * 2.5;
  ctx.save();
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = 'rgba(124, 179, 122, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, x, y + bob + 0.5);
  ctx.restore();
}

function drawCritter(critter: CritterProfile, x: number, y: number, size: number, mood: CritterMood, withPerch: boolean, perchColor: string, perchEdge: string): void {
  if (withPerch) {
    ctx.fillStyle = 'rgba(47, 72, 56, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.34, size * 0.46, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = perchEdge;
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.29, size * 0.44, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = perchColor;
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.23, size * 0.44, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const sheet = sheetCache.get(critter.sheetUrl);
  const frame = sheet?.ready ? sheet.frames[critterMoodToFrameIndex(mood)] : null;
  const bounce =
    mood === 'celebrating'
      ? Math.abs(Math.sin(animTime * 9)) * -14
      : state.phase === 'walking_zone'
        ? Math.abs(Math.sin(animTime * 14)) * -10
        : mood === 'excited'
          ? Math.abs(Math.sin(animTime * 6)) * -6
          : Math.sin(animTime * 2.5) * 2;
  const breath = 1 + Math.sin(animTime * 3.1) * 0.032;
  ctx.save();
  ctx.translate(x, y + size * 0.24 + bounce);
  ctx.scale(1 / Math.sqrt(breath), breath);
  if (frame) {
    ctx.drawImage(frame, -size * 0.52, -size * 0.94, size * 1.04, size * 1.04);
  } else {
    ctx.fillStyle = critter.accentHex;
    ctx.beginPath();
    ctx.arc(0, -size * 0.32, size * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawSpeechBubble(x + size * 0.3, y - size * 0.56 + bounce, mood);
}

function drawHeart(x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.35);
  ctx.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.55, y - r, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.55, y - r, x + r, y - r * 0.4, x, y + r * 0.35);
  ctx.closePath();
}

function renderWorld(): void {
  ctx.save();
  ctx.translate(cssW * 0.5, cssH * 0.5);
  ctx.scale(state.camZoom, state.camZoom);
  ctx.translate(-state.camX, -state.camY);

  // 1. Scenic Rivers & Bridges between zones
  for (let zi = 0; zi < state.stage.zones.length - 1; zi++) {
    const z = state.stage.zones[zi]!;
    const zl = state.zoneLayouts[zi]!;
    const kind = z.transitionToNext?.kind ?? 'ferry';
    const boatSailingHere = state.phase === 'sailing_ferry' && state.activeZoneIdx === zi;
    drawRiverChannel(zl.x + zl.sizePx, zl.y, zl.channelAfterW, zl.sizePx, kind, kind === 'ferry' && !boatSailingHere);
  }

  // 2. All Zones & Individual 3D Floating Island Tiles
  for (let zi = 0; zi < state.stage.zones.length; zi++) {
    const z = state.stage.zones[zi]!;
    const zl = state.zoneLayouts[zi]!;
    const grid = state.zoneGrids[zi]!;
    const litMap = state.zoneLit[zi]!;
    const isActive = zi === state.activeZoneIdx;
    const step = zl.tile + zl.gap;
    const radius = 16;

    // Explicit Entry / Exit wooden footbridges
    drawEntryOrExitDock(zl, z.entry, true);
    drawEntryOrExitDock(zl, z.exit, false);

    // Subtle zone title plaque above island cluster
    ctx.save();
    ctx.fillStyle = isActive ? 'rgba(255, 251, 242, 0.92)' : 'rgba(255, 251, 242, 0.65)';
    ctx.strokeStyle = isActive ? 'rgba(124, 179, 122, 0.55)' : 'rgba(124, 179, 122, 0.3)';
    ctx.lineWidth = 1.5;
    roundedRect(zl.x + zl.sizePx * 0.5 - 78, zl.y - 38, 156, 26, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2F4838';
    ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(z.title, zl.x + zl.sizePx * 0.5, zl.y - 25);
    ctx.restore();

    for (let r = 0; r < z.size; r++) {
      for (let c = 0; c < z.size; c++) {
        const cell = grid[r]![c]!;
        const tx = zl.x + c * step;
        const ty = zl.y + r * step - cell.elev * 5;
        const isBrook = z.terrain[r]?.[c] === 'brook';
        const lit = litMap[r]?.[c] ?? false;
        const isHint = state.hint?.zoneIdx === zi && state.hint.r === r && state.hint.c === c;
        const isHover = state.hover?.zoneIdx === zi && state.hover.r === r && state.hover.c === c && !cell.locked && isActive && state.phase === 'playing';

        // Soft drop shadow floating above woodland sky
        roundedRect(tx, ty + 14, zl.tile, zl.tile, radius);
        ctx.fillStyle = 'rgba(47, 72, 56, 0.22)';
        ctx.fill();

        // Earthy 3D cliff underside (or deep water base for brook)
        roundedRect(tx, ty + 8, zl.tile, zl.tile, radius);
        ctx.fillStyle = isBrook ? state.biome.waterDeep : state.biome.islandSide;
        ctx.fill();

        // Tile top face
        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.fillStyle = isBrook
          ? state.biome.waterTop
          : lit
            ? state.biome.islandConnectedTop
            : state.biome.islandTop;
        ctx.fill();

        // STRICT CLIP inside tile rounded rect — zero path bleed!
        ctx.save();
        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.clip();

        if (isBrook) {
          // Animated water shimmer inside brook tile
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          for (let wi = 0; wi < 3; wi++) {
            const wy = ty + ((wi * 32 + animTime * 22 + c * 11) % (zl.tile + 12)) - 6;
            ctx.beginPath();
            ctx.moveTo(tx + 10, wy);
            ctx.quadraticCurveTo(tx + zl.tile * 0.5, wy - 4, tx + zl.tile - 10, wy);
            ctx.stroke();
          }
        } else {
          // Soft mossy top rim tint
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.fillRect(tx, ty, zl.tile, 10);
        }

        if (cell.kind === 'locked') {
          if (!isBrook) drawMushroomObstacle(tx + zl.tile * 0.5, ty + zl.tile * 0.5, zl.tile);
        } else {
          drawCobblestoneOrBridgePath(cell, tx + zl.tile * 0.5, ty + zl.tile * 0.5, zl.tile, lit, isBrook);
        }
        ctx.restore();

        // Crisp bevel / hover / hint border
        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.strokeStyle = isHint
          ? '#F59E0B'
          : isHover
            ? '#FF9E64'
            : lit
              ? '#FFE58A'
              : isBrook
                ? 'rgba(255,255,255,0.4)'
                : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = isHint ? 4 : isHover ? 3 : 1.5;
        ctx.stroke();

        // Waypoint badge (lost chick / trail lantern / golden berry)
        const wp = z.waypoints.find((w) => w.r === r && w.c === c);
        if (wp) drawWaypointBadge(tx + zl.tile * 0.5, ty + zl.tile * 0.5, wp.kind, lit);

        // Persistent Hint pulse + exact rotations-needed badge (`↻1` / `↻2` / `↻3`)
        if (isHint && state.hint) {
          const pulse = 0.5 + 0.5 * Math.sin(animTime * 7);
          ctx.save();
          ctx.strokeStyle = '#FFD166';
          ctx.globalAlpha = 0.45 + 0.55 * pulse;
          ctx.lineWidth = 4;
          roundedRect(tx - 4, ty - 4, zl.tile + 8, zl.tile + 8, radius + 4);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#FFFDF8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + zl.tile - 10, ty + 10, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFDF8';
          ctx.font = '800 12px "DM Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`↻${state.hint.need}`, tx + zl.tile - 10, ty + 10.5);
          ctx.restore();
        }
      }
    }
  }

  // 3. Destination Nest / Friend on the exact exit edge of the final zone
  const lastIdx = state.stage.zones.length - 1;
  const lastZone = state.stage.zones[lastIdx]!;
  const lastZl = state.zoneLayouts[lastIdx]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 72);
  drawCritter(state.destination, destPt.x, destPt.y, 92, state.destMood, true, '#FFE394', '#C98A23');

  // 4. Active Sailing Ferry Boat (with traveler riding inside!)
  if (state.phase === 'sailing_ferry' && state.sailKind === 'ferry') {
    const bob = Math.sin(animTime * 6) * 4;
    drawBoat(state.travelerPos.x, state.travelerPos.y + 12 + bob, 98, true);
    drawCritter(state.traveler, state.travelerPos.x, state.travelerPos.y - 16 + bob, 78, 'excited', false, '#A9DFBF', '#529A6E');
  } else {
    // Traveler waiting at entry dock OR hopping along solved path OR celebrating at goal!
    const drawPerch = state.phase !== 'walking_zone' && state.phase !== 'sailing_ferry';
    drawCritter(state.traveler, state.travelerPos.x, state.travelerPos.y, 88, state.travelerMood, drawPerch, '#A9DFBF', '#529A6E');
  }

  // 5. Expanding celebration ring
  if (state.celebrateRing > 0) {
    const prog = 1 - state.celebrateRing;
    ctx.save();
    ctx.strokeStyle = '#FFD166';
    ctx.globalAlpha = state.celebrateRing * 0.8;
    ctx.lineWidth = 8 * state.celebrateRing + 2;
    ctx.beginPath();
    ctx.arc(destPt.x, destPt.y, 32 + prog * 180, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. World-space petals, hearts & sparkles
  for (const p of state.particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    if (p.shape === 'heart') {
      drawHeart(0, 0, p.size);
      ctx.fill();
    } else if (p.shape === 'petal') {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tick / Journey State Machine
// ---------------------------------------------------------------------------

function tick(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += dt;

  // Smooth clockwise cell angles
  for (const grid of state.zoneGrids) {
    for (const row of grid) {
      for (const cell of row) {
        cell.visAngle += (cell.targetAngle - cell.visAngle) * Math.min(1, dt * 16);
        cell.elev = Math.max(0, cell.elev - dt * 5.2);
      }
    }
  }

  // State machine phases
  if (state.phase === 'flyover') {
    state.phaseTimer += dt;
    if (state.phaseTimer >= 1.9) {
      finishFlyover();
    }
  } else if (state.phase === 'walking_zone') {
    const stepDur = 0.23;
    state.phaseTimer += dt;
    const totalSegs = Math.max(1, state.walkPath.length - 1);
    const exact = Math.min(totalSegs, state.phaseTimer / stepDur);
    const idx = Math.min(totalSegs - 1, Math.floor(exact));
    const frac = exact - idx;
    const a = state.walkPath[idx]!;
    const b = state.walkPath[idx + 1] ?? a;
    state.travelerPos = {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
    };
    state.targetCamX = state.travelerPos.x;
    state.targetCamY = state.travelerPos.y;
    if (idx > state.walkStepIdx) {
      state.walkStepIdx = idx;
      audio.playFootstep(idx);
      spawnWorldBurst(state.travelerPos.x, state.travelerPos.y + 16, ['#FFF7E8', '#96D881'], 3, false);
    }

    if (exact >= totalSegs) {
      const nextIdx = state.activeZoneIdx + 1;
      if (nextIdx < state.stage.zones.length) {
        const curZ = state.stage.zones[state.activeZoneIdx]!;
        const nextZ = state.stage.zones[nextIdx]!;
        const curZl = state.zoneLayouts[state.activeZoneIdx]!;
        const nextZl = state.zoneLayouts[nextIdx]!;
        state.sailKind = curZ.transitionToNext?.kind ?? 'ferry';
        state.sailStart = edgePortWorldPos(curZl, curZ.exit, 48);
        state.sailEnd = edgePortWorldPos(nextZl, nextZ.entry, 62);
        state.sailProgress = 0;
        state.phase = 'sailing_ferry';
        audio.playFerryBell();
        showToast(state.sailKind === 'ferry' ? 'All aboard the ferry!' : 'Crossing the bridge!');
      } else {
        completeStageReunion();
      }
    }
  } else if (state.phase === 'sailing_ferry') {
    state.sailProgress = Math.min(1, state.sailProgress + dt / 1.45);
    const ease = state.sailProgress < 0.5
      ? 2 * state.sailProgress * state.sailProgress
      : 1 - Math.pow(-2 * state.sailProgress + 2, 2) / 2;
    state.travelerPos = {
      x: state.sailStart.x + (state.sailEnd.x - state.sailStart.x) * ease,
      y: state.sailStart.y + (state.sailEnd.y - state.sailStart.y) * ease,
    };
    state.targetCamX = state.travelerPos.x;
    state.targetCamY = state.travelerPos.y;
    if (state.sailProgress >= 1) {
      state.activeZoneIdx += 1;
      state.phase = 'playing';
      const tgt = computeZoneCameraTarget(state.activeZoneIdx);
      state.targetCamX = tgt.x;
      state.targetCamY = tgt.y;
      state.targetCamZoom = tgt.zoom;
      evaluateZoneAndMoods(state.activeZoneIdx);
      updateHUD();
    }
  }

  // Smooth damped camera tracking
  const camLerp = Math.min(1, dt * 6.5);
  state.camX += (state.targetCamX - state.camX) * camLerp;
  state.camY += (state.targetCamY - state.camY) * camLerp;
  state.camZoom += (state.targetCamZoom - state.camZoom) * camLerp;

  if (state.celebrateRing > 0) state.celebrateRing = Math.max(0, state.celebrateRing - dt * 1.15);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    p.rot += p.vrot * dt;
    p.alpha -= p.decay * dt;
    if (p.alpha <= 0) state.particles.splice(i, 1);
  }

  drawBackdrop();
  renderWorld();
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// Input Hit-Testing (World Space)
// ---------------------------------------------------------------------------

function screenToWorld(clientX: number, clientY: number): { wx: number; wy: number } {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    wx: (sx - cssW * 0.5) / state.camZoom + state.camX,
    wy: (sy - cssH * 0.5) / state.camZoom + state.camY,
  };
}

function hitTestTile(clientX: number, clientY: number): { zoneIdx: number; r: number; c: number } | null {
  const { wx, wy } = screenToWorld(clientX, clientY);
  const zi = state.activeZoneIdx;
  const z = state.stage.zones[zi];
  const zl = state.zoneLayouts[zi];
  if (!z || !zl) return null;
  const step = zl.tile + zl.gap;
  const c = Math.floor((wx - zl.x) / step);
  const r = Math.floor((wy - zl.y) / step);
  if (r < 0 || c < 0 || r >= z.size || c >= z.size) return null;
  if (wx - (zl.x + c * step) > zl.tile || wy - (zl.y + r * step) > zl.tile) return null;
  return { zoneIdx: zi, r, c };
}

function bindEvents(): void {
  canvas.addEventListener('pointermove', (e) => {
    state.hover = hitTestTile(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', () => {
    state.hover = null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (state.phase === 'flyover') {
      finishFlyover();
      return;
    }
    if (state.mapPeek) {
      toggleMapPeek();
      return;
    }
    const hit = hitTestTile(e.clientX, e.clientY);
    if (hit) rotateTile(hit.zoneIdx, hit.r, hit.c);
  });

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);
  document.getElementById('hintBtn')?.addEventListener('click', showHint);
  document.getElementById('mapPeekBtn')?.addEventListener('click', toggleMapPeek);
  document.getElementById('resetBtn')?.addEventListener('click', () => loadStage(state.stage, state.stageIndex, state.mode, state.isCustomStory));
  document.getElementById('dailyBtn')?.addEventListener('click', () => {
    const idx = getDailyCritterlinkStageIndex(new Date().toISOString().slice(0, 10));
    loadStage(CRITTERLINK_STAGES[idx]!, idx, 'daily', false);
  });
  document.getElementById('islandSelect')?.addEventListener('change', (e) => {
    const idx = Number((e.target as HTMLSelectElement).value);
    if (Number.isFinite(idx) && CRITTERLINK_STAGES[idx]) {
      loadStage(CRITTERLINK_STAGES[idx]!, idx, 'practice', false);
    }
  });
  document.getElementById('replayFlyoverBtn')?.addEventListener('click', () => {
    state.phase = 'flyover';
    state.phaseTimer = 0;
    state.mapPeek = false;
    setStoryBanner(state.stage.storyIntro);
    const ov = computeOverviewCameraTarget();
    state.targetCamX = ov.x;
    state.targetCamY = ov.y;
    state.targetCamZoom = ov.zoom;
  });

  document.getElementById('sanctuaryBtn')?.addEventListener('click', () => openSanctuaryModal(false));
  document.getElementById('openSanctuaryFromWinBtn')?.addEventListener('click', () => {
    document.getElementById('winModal')?.classList.add('hidden');
    document.getElementById('winModal')?.classList.remove('flex');
    openSanctuaryModal(true);
  });
  document.getElementById('closeSanctuaryBtn')?.addEventListener('click', closeSanctuaryModal);
  document.getElementById('sanctuaryModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSanctuaryModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const sModal = document.getElementById('sanctuaryModal');
      if (sModal && !sModal.classList.contains('hidden')) closeSanctuaryModal();
    }
  });

  document.getElementById('nextIslandBtn')?.addEventListener('click', () => {
    const nextIdx = state.stageIndex >= 0 ? (state.stageIndex + 1) % CRITTERLINK_STAGES.length : 0;
    loadStage(CRITTERLINK_STAGES[nextIdx]!, nextIdx, 'practice', false);
  });
  document.getElementById('replayBtn')?.addEventListener('click', () => {
    loadStage(state.stage, state.stageIndex, state.mode, state.isCustomStory);
  });
  document.getElementById('shareBtn')?.addEventListener('click', () => {
    const txt = `Critterlink: ${state.stage.title} — Reunited ${state.traveler.name} & ${state.destination.name} in ${state.moves}/${state.stage.totalPar} moves! https://play.gamepad.win/puzzles/critterlink`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(txt).then(() => showToast('Journey link copied!'));
    } else {
      showToast('Share ready!');
    }
  });

  const muteBtn = document.getElementById('muteBtn');
  const muteLabel = document.getElementById('muteLabel');
  const syncMuteLabel = () => {
    if (muteLabel) muteLabel.textContent = audio.isMuted() ? 'Woodland Audio: Off' : 'Woodland Audio: On';
  };
  syncMuteLabel();
  muteBtn?.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    syncMuteLabel();
  });
  window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
    audio.syncWithPlatform();
    syncMuteLabel();
  });

  window.addEventListener('resize', resizeCanvas);
  bindFullscreenButton(document.getElementById('fullscreenBtn') as HTMLButtonElement | null);
}

async function tryLoadExternalStory(params: URLSearchParams): Promise<boolean> {
  if (params.get('localStory') === '1') {
    try {
      const raw = window.localStorage.getItem(CUSTOM_STORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CritterlinkStageSpec;
        if (verifyCritterlinkStage(parsed).valid) {
          loadStage(parsed, -1, 'practice', true);
          return true;
        }
      }
    } catch {
      // Fallback to campaign
    }
  }
  const storyId = params.get('story');
  if (storyId) {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/ugc/levels/${encodeURIComponent(storyId)}`);
      if (res.ok) {
        const data = (await res.json()) as { level?: { payload?: CritterlinkStageSpec } };
        if (data.level?.payload && verifyCritterlinkStage(data.level.payload).valid) {
          loadStage(data.level.payload, -1, 'practice', true);
          return true;
        }
      }
    } catch {
      // Fallback to campaign
    }
  }
  return false;
}

function bootstrap(): void {
  const iconEl = document.getElementById('gameBrandIcon');
  if (iconEl) iconEl.innerHTML = getGameIconSvg('critterlink');

  preloadAssets();
  initPollen();
  populateIslandSelect();
  bindEvents();

  mountDomStandardHud({
    gameId: 'critterlink',
    backHref: '/puzzles',
    primaryMetric: { label: 'Moves', selector: '#movesDisplay' },
    secondaryMetric: { label: 'Journey', selector: '#storyProgressDisplay' },
    hideLegacySelectors: ['#clLegacyControls'],
    menuSelectors: ['#dailyBtn', '#islandSelect', '#sanctuaryBtn', '#resetBtn', '#fullscreenBtn'],
    settingsSelectors: ['#muteBtn', '#replayFlyoverBtn'],
    toolSelectors: ['#undoBtn', '#mapPeekBtn', '#hintBtn'],
    statusSelector: '#levelSubtitle',
    stageSelector: '#canvasWrapper',
  });

  const params = new URLSearchParams(window.location.search);
  void tryLoadExternalStory(params).then((loadedCustom) => {
    if (loadedCustom) return;
    if (params.get('mode') === 'daily') {
      const idx = getDailyCritterlinkStageIndex(new Date().toISOString().slice(0, 10));
      loadStage(CRITTERLINK_STAGES[idx]!, idx, 'daily', false);
    } else {
      const rawIsland = Number(params.get('island'));
      const startIdx =
        Number.isFinite(rawIsland) && rawIsland >= 1
          ? Math.min(CRITTERLINK_STAGES.length - 1, rawIsland - 1)
          : 0;
      loadStage(CRITTERLINK_STAGES[startIdx]!, startIdx, 'practice', false);
    }
    window.setTimeout(resizeCanvas, 20);
  });

  lastFrameMs = performance.now();
  requestAnimationFrame(tick);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
