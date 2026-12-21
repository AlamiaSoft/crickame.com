import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  CRITTERLINK_BOAT_URL,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_STAGES,
  CRITTERLINK_WORLDS,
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
import { Critterlink3DView, type CellState3D, type ZoneLayout3D } from './critterlink-3d';

const SANCTUARY_STORAGE_KEY = 'gamepad_critterlink_sanctuary_v2';
const CUSTOM_STORY_STORAGE_KEY = 'gamepad_critterlink_custom_story_v1';
const VIEW_MODE_STORAGE_KEY = 'gamepad_critterlink_view_v3';
const ONBOARDING_STORAGE_KEY = 'gamepad_critterlink_first_tap_v3';

interface VisualCell {
  r: number;
  c: number;
  kind: CritterlinkTile['kind'];
  rot: number;
  targetAngle: number;
  visAngle: number;
  locked: boolean;
  elev: number;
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
  shape: 'petal' | 'heart' | 'spark' | 'drop';
}

interface Footprint {
  x: number;
  y: number;
  alpha: number;
}

interface PollenMote {
  x: number;
  y: number;
  r: number;
  sx: number;
  sy: number;
  phase: number;
}

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  phase: number;
  color: string;
}

interface SlicedSheet {
  frames: HTMLCanvasElement[];
  ready: boolean;
}

interface SingleSprite {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
}

interface SanctuarySave {
  rescuedIds: string[];
  clearedStages: number[];
}

type JourneyPhase =
  | 'flyover'
  | 'playing'
  | 'cheer_before_walk'
  | 'walking_zone'
  | 'sailing_ferry'
  | 'reunion';

type ViewMode = '2d' | '3d';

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
    // Ignore storage quota
  }
}

function loadInitialViewMode(): ViewMode {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === '2d' || saved === '3d') return saved;
  } catch {
    // Ignore
  }
  return '3d';
}

function hasCompletedFirstTap(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markFirstTapDone(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // Ignore
  }
}

// ---------------------------------------------------------------------------
// Chroma-Key + Magenta Despill (JPEG-safe, zero pink halo)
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

  // Find the 3 true empty vertical valleys near 25%, 50%, 75% so raised wings/tails never bleed into neighbor columns
  const splits = [0, 0, 0, 0, w];
  for (let k = 1; k <= 3; k++) {
    const center = Math.round((w * k) / 4);
    const searchRad = Math.round(w * 0.06);
    let bestX = center;
    let bestCount = Number.MAX_SAFE_INTEGER;
    for (let x = Math.max(8, center - searchRad); x <= Math.min(w - 8, center + searchRad); x++) {
      let opaque = 0;
      for (let y = 0; y < h; y += 2) {
        if ((imgData.data[(y * w + x) * 4 + 3] ?? 0) >= 24) opaque++;
      }
      if (opaque < bestCount || (opaque === bestCount && Math.abs(x - center) < Math.abs(bestX - center))) {
        bestCount = opaque;
        bestX = x;
      }
    }
    splits[k] = bestX;
  }

  const boxes = Array.from({ length: 4 }, (_, c) => {
    const sx = splits[c]!;
    const sw = Math.max(1, splits[c + 1]! - sx);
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
// Cozy Woodland Marimba & Kalimba Audio Engine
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
      // Ignore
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
      this.playTone(freq, 0.55, 0.016, 0, 'sine');
      if (this.noteIdx % 4 === 0) {
        this.playTone(freq * 0.5, 0.85, 0.012, 0.04, 'triangle');
      }
    }, 950);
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
      this.playTone(230, 0.1, 0.055, 0, 'triangle');
      this.playTone(390, 0.07, 0.03, 0.02, 'sine');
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

  playCheer(): void {
    this.playTone(440, 0.12, 0.05, 0, 'triangle');
    this.playTone(587.33, 0.18, 0.05, 0.07, 'sine');
  }

  playFootstep(stepIdx: number): void {
    const f = this.pentatonic[stepIdx % 5] ?? 329.63;
    this.playTone(f * 1.15, 0.1, 0.048, 0, 'triangle');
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
// Assets & Per-Stage Biome Backdrops Cache
// ---------------------------------------------------------------------------

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLElement;

const sheetCache = new Map<string, SlicedSheet>();
const backdropCache = new Map<string, HTMLImageElement>();
const featheredBackdropCache = new Map<string, HTMLCanvasElement>();
let boatSprite: SingleSprite = { canvas: null, ready: false };
let view3D: Critterlink3DView | null = null;

function getFeatheredPortraitBackdrop(url: string, bg: HTMLImageElement, mode: 'bottom' | 'top'): HTMLCanvasElement {
  const key = `${url}:${mode}`;
  const cached = featheredBackdropCache.get(key);
  if (cached) return cached;
  const iw = bg.naturalWidth || 1;
  const ih = bg.naturalHeight || 1;
  const off = document.createElement('canvas');
  off.width = iw;
  off.height = mode === 'top' ? Math.round(ih * 0.45) : ih;
  const octx = off.getContext('2d');
  if (octx) {
    if (mode === 'top') {
      octx.drawImage(bg, 0, 0, iw, off.height, 0, 0, iw, off.height);
      octx.globalCompositeOperation = 'destination-in';
      const mg = octx.createLinearGradient(0, 0, 0, off.height);
      mg.addColorStop(0, 'rgba(255,255,255,0.45)');
      mg.addColorStop(0.55, 'rgba(255,255,255,0.18)');
      mg.addColorStop(1, 'rgba(255,255,255,0)');
      octx.fillStyle = mg;
      octx.fillRect(0, 0, iw, off.height);
    } else {
      octx.drawImage(bg, 0, 0, iw, ih);
      octx.globalCompositeOperation = 'destination-in';
      const mg = octx.createLinearGradient(0, 0, 0, ih);
      mg.addColorStop(0, 'rgba(255,255,255,0)');
      mg.addColorStop(0.28, 'rgba(255,255,255,0.65)');
      mg.addColorStop(0.52, 'rgba(255,255,255,1)');
      mg.addColorStop(1, 'rgba(255,255,255,1)');
      octx.fillStyle = mg;
      octx.fillRect(0, 0, iw, ih);
    }
    octx.globalCompositeOperation = 'source-over';
  }
  featheredBackdropCache.set(key, off);
  return off;
}

function preloadAssets(): void {
  // Preload all 4 distinct biome backdrop images
  for (const w of CRITTERLINK_WORLDS) {
    if (backdropCache.has(w.backdropUrl)) continue;
    const img = new Image();
    img.src = w.backdropUrl;
    backdropCache.set(w.backdropUrl, img);
  }

  const boat = new Image();
  boat.onload = () => {
    boatSprite = keySingleProp(boat);
    if (view3D && boatSprite.canvas) view3D.setBoatCanvas(boatSprite.canvas);
  };
  boat.src = CRITTERLINK_BOAT_URL;

  for (const url of Array.from(
    new Set(
      CRITTERLINK_CRITTERS.flatMap((c) => (c.walkSheetUrl ? [c.sheetUrl, c.walkSheetUrl] : [c.sheetUrl])),
    ),
  )) {
    if (sheetCache.has(url)) continue;
    sheetCache.set(url, { frames: [], ready: false });
    const img = new Image();
    img.onload = () => sheetCache.set(url, sliceExpressionSheet(img));
    img.src = url;
  }
}

function getActiveBackdropImg(): HTMLImageElement | null {
  const url = state.stage.backdropUrl ?? state.biome.backdropUrl;
  let img = backdropCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    backdropCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

interface State {
  viewMode: ViewMode;
  stage: CritterlinkStageSpec;
  stageIndex: number;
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
  showOnboardingGesture: boolean;
  hint: { zoneIdx: number; r: number; c: number; need: 1 | 2 | 3 } | null;
  hover: { zoneIdx: number; r: number; c: number } | null;
  travelerMood: CritterMood;
  destMood: CritterMood;
  // Living Walk / Hop / Squash / Sail state
  walkPath: Array<{ x: number; y: number }>;
  walkSpline: { pts: Array<{ x: number; y: number }>; cumLen: number[]; totalLen: number };
  walkDist: number;
  walkFrameIdx: number;
  lastFootstepDist: number;
  walkStepIdx: number;
  travelerPos: { x: number; y: number };
  travelerHopY: number;
  travelerSquash: number;
  travelerTilt: number;
  travelerFlipX: number;
  sailStart: { x: number; y: number };
  sailEnd: { x: number; y: number };
  sailProgress: number;
  sailKind: 'ferry' | 'bridge';
  // Camera
  camX: number;
  camY: number;
  camZoom: number;
  baseZoneZoom: number;
  targetCamX: number;
  targetCamY: number;
  targetCamZoom: number;
  panOffsetX: number;
  panOffsetY: number;
  zoneLayouts: ZoneLayout3D[];
  worldBounds: { minX: number; maxX: number; minY: number; maxY: number };
  runStartedAtMs: number;
  sanctuary: SanctuarySave;
  particles: Particle[];
  footprints: Footprint[];
  pollen: PollenMote[];
  butterflies: Butterfly[];
  celebrateRing: number;
}

const initialStage = CRITTERLINK_STAGES[0]!;
const state: State = {
  viewMode: loadInitialViewMode(),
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
  showOnboardingGesture: !hasCompletedFirstTap(),
  hint: null,
  hover: null,
  travelerMood: 'stranded',
  destMood: 'stranded',
  walkPath: [],
  walkSpline: { pts: [], cumLen: [], totalLen: 0 },
  walkDist: 0,
  walkFrameIdx: 0,
  lastFootstepDist: 0,
  walkStepIdx: 0,
  travelerPos: { x: 0, y: 0 },
  travelerHopY: 0,
  travelerSquash: 1,
  travelerTilt: 0,
  travelerFlipX: 1,
  sailStart: { x: 0, y: 0 },
  sailEnd: { x: 0, y: 0 },
  sailProgress: 0,
  sailKind: 'ferry',
  camX: 0,
  camY: 0,
  camZoom: 1,
  baseZoneZoom: 1,
  targetCamX: 0,
  targetCamY: 0,
  targetCamZoom: 1,
  panOffsetX: 0,
  panOffsetY: 0,
  zoneLayouts: [],
  worldBounds: { minX: 0, maxX: 600, minY: 0, maxY: 400 },
  runStartedAtMs: Date.now(),
  sanctuary: loadSanctuary(),
  particles: [],
  footprints: [],
  pollen: [],
  butterflies: [],
  celebrateRing: 0,
};

let cssW = 800;
let cssH = 600;
let animTime = 0;
let lastFrameMs = performance.now();
let toastTimer = 0;
let winModalTimer: number | null = null;
let reopeningFromSanctuary = false;
let draggingMap = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartPanX = 0;
let dragStartPanY = 0;
let dragMoved = false;
const dismissedOrientationForAxis: { horizontal: boolean; vertical: boolean } = {
  horizontal: false,
  vertical: false,
};

function initAmbience(): void {
  state.pollen = Array.from({ length: 30 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 53) % 1000) / 1000,
    r: 1.5 + (i % 4) * 0.85,
    sx: 0.007 + (i % 5) * 0.0025,
    sy: -0.005 - (i % 3) * 0.0025,
    phase: i * 1.19,
  }));
  state.butterflies = [
    { x: 0.14, y: 0.34, vx: 0.018, phase: 0, color: '#FFD166' },
    { x: 0.82, y: 0.62, vx: -0.014, phase: 2.1, color: '#FFB3C1' },
    { x: 0.45, y: 0.22, vx: 0.012, phase: 4.3, color: '#FFF7E8' },
  ];
}

function showToast(text: string): void {
  const el = document.getElementById('bloomToast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 1450);
}

function updateCloudBalloon(text: string | null, wx?: number, wy?: number, liftY = 128): void {
  const el = document.getElementById('cloudBalloon');
  if (!el) return;
  if (!text) {
    el.classList.remove('show');
    return;
  }
  if (el.textContent !== text) el.textContent = text;
  const edgePad = Math.min(142, Math.max(84, cssW * 0.36));
  if (typeof wx === 'number' && typeof wy === 'number') {
    const pt = worldToScreen(wx, wy, liftY);
    const clampedX = Math.max(edgePad, Math.min(cssW - edgePad, pt.sx));
    const clampedY = Math.max(102, Math.min(cssH - 96, pt.sy));
    el.style.left = `${clampedX}px`;
    el.style.top = `${clampedY}px`;
  } else {
    el.style.left = `${cssW * 0.5}px`;
    el.style.top = `${Math.max(106, cssH * 0.22)}px`;
  }
  el.classList.add('show');
}

function updateGestureOverlay(): void {
  const el = document.getElementById('gestureOverlay');
  if (!el) return;
  const promptEl = document.getElementById('orientationPrompt');
  const promptVisible = Boolean(promptEl && !promptEl.classList.contains('hidden'));
  const shouldShow =
    state.showOnboardingGesture &&
    state.phase === 'playing' &&
    !state.won &&
    !state.mapPeek &&
    !promptVisible &&
    state.moves === 0 &&
    state.activeZoneIdx === 0;

  if (!shouldShow) {
    el.classList.remove('show');
    return;
  }
  const z0 = state.stage.zones[0]!;
  const zl0 = state.zoneLayouts[0]!;
  const pt = tileCenterWorld(zl0, z0.entry.r, z0.entry.c);
  const scr = worldToScreen(pt.x, pt.y, 12);
  const pEdge = worldToScreen(pt.x + zl0.tile, pt.y, 12);
  const tileScreenPx = Math.max(28, Math.hypot(pEdge.sx - scr.sx, pEdge.sy - scr.sy));
  const gScale = Math.max(0.56, Math.min(1.0, tileScreenPx / 92));
  el.style.setProperty('--gesture-scale', gScale.toFixed(3));
  const clampedX = Math.max(72, Math.min(cssW - 72, scr.sx));
  const clampedY = Math.max(92, Math.min(cssH - 108, scr.sy));
  el.style.left = `${clampedX}px`;
  el.style.top = `${clampedY}px`;
  el.classList.add('show');
}

function updateOrientationPrompt(): void {
  const prompt = document.getElementById('orientationPrompt');
  if (!prompt) return;
  const axis = state.stage.journeyAxis ?? 'horizontal';
  const required: 'landscape' | 'portrait' = axis === 'vertical' ? 'portrait' : 'landscape';
  const isMobile = Math.min(cssW, cssH) < 560;
  const needRotate =
    isMobile &&
    !dismissedOrientationForAxis[axis] &&
    ((required === 'landscape' && cssH > cssW * 1.05) ||
      (required === 'portrait' && cssW > cssH * 1.1));

  if (!needRotate) {
    prompt.classList.add('hidden');
    prompt.classList.remove('flex');
    return;
  }

  const titleEl = document.getElementById('orientationTitle');
  const descEl = document.getElementById('orientationDesc');
  const enterBtn = document.getElementById('enterPreferredOrientBtn');
  const switchBtn = document.getElementById('switchAxisStageBtn');
  const contBtn = document.getElementById('continueAnywayBtn');

  if (required === 'landscape') {
    if (titleEl) titleEl.textContent = 'Rotate to Landscape';
    if (descEl) descEl.textContent = 'This journey flows horizontally across islands and river ferries. Rotate for the best diorama view!';
    if (enterBtn) enterBtn.textContent = 'Switch to Landscape View';
    if (switchBtn) switchBtn.textContent = 'Try a Vertical Climb (Stage 4)';
    if (contBtn) contBtn.textContent = 'Continue in Portrait anyway';
  } else {
    if (titleEl) titleEl.textContent = 'Rotate to Portrait';
    if (descEl) descEl.textContent = 'This journey climbs vertically up sunlit woodland terraces. Rotate upright for the best climbing view!';
    if (enterBtn) enterBtn.textContent = 'Switch to Portrait View';
    if (switchBtn) switchBtn.textContent = 'Try a Horizontal Journey';
    if (contBtn) contBtn.textContent = 'Continue in Landscape anyway';
  }

  prompt.classList.remove('hidden');
  prompt.classList.add('flex');
}

// ---------------------------------------------------------------------------
// Smooth Curved Walk Spline (Quadratic Bezier Corner Rounding)
// ---------------------------------------------------------------------------

function buildSmoothWalkSpline(
  rawPts: Array<{ x: number; y: number }>,
  cornerRadius = 34,
): { pts: Array<{ x: number; y: number }>; cumLen: number[]; totalLen: number } {
  if (rawPts.length <= 1) {
    return { pts: rawPts.slice(), cumLen: [0], totalLen: 0 };
  }
  const out: Array<{ x: number; y: number }> = [rawPts[0]!];
  for (let i = 1; i < rawPts.length - 1; i++) {
    const prev = rawPts[i - 1]!;
    const curr = rawPts[i]!;
    const next = rawPts[i + 1]!;
    const d1x = curr.x - prev.x;
    const d1y = curr.y - prev.y;
    const l1 = Math.hypot(d1x, d1y);
    const d2x = next.x - curr.x;
    const d2y = next.y - curr.y;
    const l2 = Math.hypot(d2x, d2y);
    if (l1 < 2 || l2 < 2) {
      out.push(curr);
      continue;
    }
    const r = Math.min(cornerRadius, l1 * 0.45, l2 * 0.45);
    const pStart = { x: curr.x - (d1x / l1) * r, y: curr.y - (d1y / l1) * r };
    const pEnd = { x: curr.x + (d2x / l2) * r, y: curr.y + (d2y / l2) * r };
    const segs = 6;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const omt = 1 - t;
      out.push({
        x: omt * omt * pStart.x + 2 * omt * t * curr.x + t * t * pEnd.x,
        y: omt * omt * pStart.y + 2 * omt * t * curr.y + t * t * pEnd.y,
      });
    }
  }
  out.push(rawPts[rawPts.length - 1]!);

  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1]!;
    const b = out[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cumLen.push(total);
  }
  return { pts: out, cumLen, totalLen: total };
}

function sampleWalkSpline(
  spline: { pts: Array<{ x: number; y: number }>; cumLen: number[]; totalLen: number },
  dist: number,
): { x: number; y: number; dx: number; dy: number } {
  const { pts, cumLen, totalLen } = spline;
  if (pts.length === 0) return { x: 0, y: 0, dx: 1, dy: 0 };
  if (pts.length === 1 || totalLen <= 0.001) return { x: pts[0]!.x, y: pts[0]!.y, dx: 1, dy: 0 };
  const d = Math.max(0, Math.min(totalLen, dist));
  let hi = 1;
  while (hi < cumLen.length - 1 && cumLen[hi]! < d) hi++;
  const lo = hi - 1;
  const segLen = Math.max(0.0001, cumLen[hi]! - cumLen[lo]!);
  const f = (d - cumLen[lo]!) / segLen;
  const a = pts[lo]!;
  const b = pts[hi]!;
  const dx = (b.x - a.x) / segLen;
  const dy = (b.y - a.y) / segLen;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dx, dy };
}

// ---------------------------------------------------------------------------
// World Layout, Projection & Camera Math
// ---------------------------------------------------------------------------

function edgePortWorldPos(zl: ZoneLayout3D, port: { r: number; c: number; dir: CritterlinkDir }, distOut: number): { x: number; y: number } {
  const step = zl.tile + zl.gap;
  const cx = zl.x + port.c * step + zl.tile * 0.5;
  const cy = zl.y + port.r * step + zl.tile * 0.5;
  const off = zl.tile * 0.5 + distOut;
  if (port.dir === 0) return { x: cx, y: cy - off };
  if (port.dir === 1) return { x: cx + off, y: cy };
  if (port.dir === 2) return { x: cx, y: cy + off };
  return { x: cx - off, y: cy };
}

function tileCenterWorld(zl: ZoneLayout3D, r: number, c: number): { x: number; y: number } {
  const step = zl.tile + zl.gap;
  return {
    x: zl.x + c * step + zl.tile * 0.5,
    y: zl.y + r * step + zl.tile * 0.5,
  };
}

function worldToScreen(wx: number, wy: number, liftY = 0): { sx: number; sy: number } {
  if (state.viewMode === '3d' && view3D) {
    return view3D.projectToScreen(wx, wy, liftY);
  }
  return {
    sx: (wx - state.camX) * state.camZoom + cssW * 0.5,
    sy: (wy - liftY * 0.5 - state.camY) * state.camZoom + cssH * 0.5,
  };
}

function recomputeWorldLayout(): void {
  const baseTile = 92;
  const baseGap = 10;
  const channelSize = 190;
  const axis = state.stage.journeyAxis ?? 'horizontal';
  const layouts: ZoneLayout3D[] = [];

  if (axis === 'vertical') {
    const maxW = Math.max(...state.stage.zones.map((z) => z.size * baseTile + (z.size - 1) * baseGap));
    let cursorY = 0;
    for (let i = 0; i < state.stage.zones.length; i++) {
      const z = state.stage.zones[i]!;
      const sizePx = z.size * baseTile + (z.size - 1) * baseGap;
      const chH = i < state.stage.zones.length - 1 ? channelSize : 0;
      layouts.push({
        x: (maxW - sizePx) * 0.5,
        y: cursorY,
        sizePx,
        tile: baseTile,
        gap: baseGap,
        channelAfterW: 0,
        channelAfterH: chH,
        axis: 'vertical',
      });
      if (i < state.stage.zones.length - 1) {
        const nextZ = state.stage.zones[i + 1]!;
        const nextSizePx = nextZ.size * baseTile + (nextZ.size - 1) * baseGap;
        cursorY -= nextSizePx + chH;
      }
    }
    const minY = Math.min(...layouts.map((l) => l.y));
    const maxY = Math.max(...layouts.map((l) => l.y + l.sizePx));
    state.zoneLayouts = layouts;
    state.worldBounds = {
      minX: -62,
      maxX: maxW + 62,
      minY: minY - 128,
      maxY: maxY + 128,
    };
    return;
  }

  let cursorX = 0;
  const maxH = Math.max(...state.stage.zones.map((z) => z.size * baseTile + (z.size - 1) * baseGap));
  for (let i = 0; i < state.stage.zones.length; i++) {
    const z = state.stage.zones[i]!;
    const sizePx = z.size * baseTile + (z.size - 1) * baseGap;
    const chW = i < state.stage.zones.length - 1 ? channelSize : 0;
    layouts.push({
      x: cursorX,
      y: (maxH - sizePx) * 0.5,
      sizePx,
      tile: baseTile,
      gap: baseGap,
      channelAfterW: chW,
      channelAfterH: 0,
      axis: 'horizontal',
    });
    cursorX += sizePx + chW;
  }

  state.zoneLayouts = layouts;
  state.worldBounds = {
    minX: -128,
    maxX: cursorX + 128,
    minY: -54,
    maxY: maxH + 62,
  };
}

function computeZoneCameraTarget(zoneIdx: number): { x: number; y: number; zoom: number } {
  const zl = state.zoneLayouts[zoneIdx] ?? state.zoneLayouts[0]!;
  const isVert = (state.stage.journeyAxis ?? 'horizontal') === 'vertical';
  const insets = getHudSafeInsets(true);
  const availW = Math.max(200, cssW - insets.safeLeft - insets.safeRight);
  const availH = Math.max(200, cssH - insets.safeTop - insets.safeBottom);
  const padX = isVert ? (cssW < 560 ? 64 : 110) : (cssW < 560 ? 185 : 225);
  const padY = isVert ? (cssH < 520 ? 150 : 210) : (cssH < 520 ? 84 : 108);
  const zoom = Math.min(availW / (zl.sizePx + padX), availH / (zl.sizePx + padY), 1.18);
  return {
    x: zl.x + zl.sizePx * 0.5,
    y: zl.y + zl.sizePx * 0.5 + ((insets.safeBottom - insets.safeTop) * 0.08) / Math.max(0.3, zoom),
    zoom: Math.max(0.34, zoom),
  };
}

function computeOverviewCameraTarget(): { x: number; y: number; zoom: number } {
  const b = state.worldBounds;
  const w = Math.max(240, b.maxX - b.minX);
  const h = Math.max(200, b.maxY - b.minY);
  const isVert = (state.stage.journeyAxis ?? 'horizontal') === 'vertical';
  const insets = getHudSafeInsets(true);
  const availW = Math.max(200, cssW - insets.safeLeft - insets.safeRight - 24);
  const availH = Math.max(200, cssH - insets.safeTop - insets.safeBottom - 46);
  const minReadableZoom = state.stage.zones.length >= 5 ? 0.34 : 0.2;
  const fitZoom = Math.min(availW / w, availH / h, 1.02);
  const zoom = Math.max(minReadableZoom, fitZoom);
  const baseCenterX = (b.minX + b.maxX) * 0.5;
  const baseCenterY = (b.minY + b.maxY) * 0.5;
  if (isVert) {
    const halfSpanY = Math.max(0, h * 0.5 - availH / (2 * zoom));
    const clampedY = Math.max(-halfSpanY, Math.min(halfSpanY, state.panOffsetY));
    state.panOffsetY = clampedY;
    return { x: baseCenterX, y: baseCenterY + clampedY, zoom };
  }
  const halfSpanX = Math.max(0, w * 0.5 - availW / (2 * zoom));
  const clampedX = Math.max(-halfSpanX, Math.min(halfSpanX, state.panOffsetX));
  state.panOffsetX = clampedX;
  return { x: baseCenterX + clampedX, y: baseCenterY, zoom };
}

function snapCameraTo(target: { x: number; y: number; zoom: number }): void {
  state.camX = target.x;
  state.camY = target.y;
  state.camZoom = target.zoom;
  state.targetCamX = target.x;
  state.targetCamY = target.y;
  state.targetCamZoom = target.zoom;
}

function ensure3DView(): Critterlink3DView | null {
  if (view3D) return view3D;
  try {
    view3D = new Critterlink3DView(wrapper);
    view3D.setSize(cssW, cssH);
    if (boatSprite.canvas) view3D.setBoatCanvas(boatSprite.canvas);
    return view3D;
  } catch {
    state.viewMode = '2d';
    updateViewModeBtn();
    return null;
  }
}

function syncViewModeDisplay(): void {
  const want3D = state.viewMode === '3d';
  if (want3D) {
    const v3 = ensure3DView();
    if (v3) {
      v3.setVisible(true);
      v3.buildStage(state.stage, state.zoneLayouts, state.biome);
    }
  } else if (view3D) {
    view3D.setVisible(false);
  }
  updateViewModeBtn();
}

function updateViewModeBtn(): void {
  const lbl = document.getElementById('viewModeLabel');
  if (lbl) lbl.textContent = state.viewMode === '3d' ? '3D' : '2D';
}

function toggleViewMode(): void {
  state.viewMode = state.viewMode === '3d' ? '2d' : '3d';
  try {
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, state.viewMode);
  } catch {
    // Ignore
  }
  syncViewModeDisplay();
  showToast(state.viewMode === '3d' ? '3D Diorama View' : '2D Storybook View');
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  cssW = Math.max(200, Math.floor(rect.width));
  cssH = Math.max(240, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (view3D) view3D.setSize(cssW, cssH);

  if (state.zoneLayouts.length > 0) {
    state.baseZoneZoom = computeZoneCameraTarget(state.activeZoneIdx).zoom;
    if (state.phase !== 'flyover') {
      const tgt = state.mapPeek ? computeOverviewCameraTarget() : computeZoneCameraTarget(state.activeZoneIdx);
      state.targetCamX = tgt.x;
      state.targetCamY = tgt.y;
      state.targetCamZoom = tgt.zoom;
    }
  }
  updateOrientationPrompt();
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

  return { deltaLit: ev.litCount - prev, isSolved: ev.isSolved };
}

function renderZoneScrubber(): void {
  const el = document.getElementById('zoneScrubber');
  if (!el) return;
  const count = state.stage.zones.length;
  if (count <= 2) {
    el.classList.remove('show');
    return;
  }
  el.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cl-zone-dot ${state.zoneSolved[i] ? 'done' : i === state.activeZoneIdx ? 'active' : ''}`;
    btn.textContent = String(i + 1);
    btn.title = `Jump camera to Zone ${i + 1}: ${state.stage.zones[i]!.title}`;
    btn.addEventListener('click', () => {
      if (state.phase === 'flyover') finishFlyover();
      const tgt = computeZoneCameraTarget(i);
      state.targetCamX = tgt.x;
      state.targetCamY = tgt.y;
      state.targetCamZoom = tgt.zoom;
      state.mapPeek = false;
      updateHUD();
    });
    el.appendChild(btn);
  }
  el.classList.add('show');
}

function startCinematicFlyover(): void {
  state.phase = 'flyover';
  state.phaseTimer = 0;
  state.mapPeek = false;
  const lastIdx = state.stage.zones.length - 1;
  const lastZone = state.stage.zones[lastIdx]!;
  const lastZl = state.zoneLayouts[lastIdx]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 72);
  // Start Beat 1 zoomed tightly onto the Destination!
  const focusZoom = computeZoneCameraTarget(lastIdx).zoom * 1.28;
  snapCameraTo({ x: destPt.x - 45, y: destPt.y, zoom: focusZoom });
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
  state.panOffsetX = 0;
  state.panOffsetY = 0;
  state.particles = [];
  state.footprints = [];
  state.celebrateRing = 0;
  state.walkPath = [];
  state.walkSpline = { pts: [], cumLen: [], totalLen: 0 };
  state.walkDist = 0;
  state.walkFrameIdx = 0;
  state.lastFootstepDist = 0;
  state.walkStepIdx = 0;
  state.travelerHopY = 0;
  state.travelerSquash = 1;
  state.travelerTilt = 0;
  state.travelerFlipX = 1;
  state.sailProgress = 0;
  state.runStartedAtMs = Date.now();
  state.showOnboardingGesture = stage.id === 1 || !hasCompletedFirstTap();

  recomputeWorldLayout();
  resizeCanvas();
  syncViewModeDisplay();

  const z0 = stage.zones[0]!;
  const zl0 = state.zoneLayouts[0]!;
  state.travelerPos = edgePortWorldPos(zl0, z0.entry, 62);
  state.zoneLitCount = 0;
  evaluateZoneAndMoods(0);

  // Trigger dramatic 3-beat cinematic flyover on every stage!
  startCinematicFlyover();

  document.getElementById('winModal')?.classList.add('hidden');
  document.getElementById('winModal')?.classList.remove('flex');
  document.getElementById('sanctuaryModal')?.classList.add('hidden');
  document.getElementById('sanctuaryModal')?.classList.remove('flex');

  if (!isCustom) void startTrackedGameRun('critterlink', mode);
  renderZoneScrubber();
  updateHUD();
}

function finishFlyover(): void {
  state.phase = 'playing';
  updateCloudBalloon(null);
  const tgt = computeZoneCameraTarget(state.activeZoneIdx);
  state.targetCamX = tgt.x;
  state.targetCamY = tgt.y;
  state.targetCamZoom = tgt.zoom;
}

function updateHUD(): void {
  const s = state.stage;
  const sub = document.getElementById('levelSubtitle');
  const zTotal = s.zones.length;
  const modePrefix = state.isCustomStory ? 'Story • ' : state.mode === 'daily' ? 'Daily • ' : '';
  const zTitle = s.zones[state.activeZoneIdx]?.title ?? s.title;
  if (sub) sub.textContent = `${modePrefix}${s.title} • ${zTitle} (Act ${s.act})`;

  const mv = document.getElementById('movesDisplay');
  if (mv) mv.textContent = String(state.moves);

  const prog = document.getElementById('storyProgressDisplay');
  if (prog) {
    const wpSuffix = state.waypointsTotal > 0 ? ` • ★${state.waypointsLit}/${state.waypointsTotal}` : '';
    prog.textContent = `Z${Math.min(zTotal, state.activeZoneIdx + 1)}/${zTotal}${wpSuffix}`;
  }

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = state.history.length === 0 || state.phase !== 'playing' || state.won;

  const mapLabel = document.getElementById('mapPeekLabel');
  if (mapLabel) mapLabel.textContent = state.mapPeek ? 'Focus' : 'Map';

  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (sel && state.stageIndex >= 0 && sel.value !== String(state.stageIndex)) {
    sel.value = String(state.stageIndex);
  }

  const sc = document.getElementById('sanctuaryCount');
  if (sc) sc.textContent = `${state.sanctuary.rescuedIds.length}/${CRITTERLINK_CRITTERS.length}`;
  renderZoneScrubber();
}

function populateIslandSelect(): void {
  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (!sel) return;
  sel.innerHTML = '';
  for (let i = 0; i < CRITTERLINK_STAGES.length; i++) {
    const st = CRITTERLINK_STAGES[i]!;
    const cleared = state.sanctuary.clearedStages.includes(st.id) ? ' ✓' : '';
    const zTag = st.zones.length > 1 ? ` · ${st.zones.length}Z` : '';
    const axisTag = st.journeyAxis === 'vertical' ? ' ↕' : '';
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `${st.id}. ${st.title}${zTag}${axisTag}${cleared}`;
    if (i === state.stageIndex) opt.selected = true;
    sel.appendChild(opt);
  }
}

// ---------------------------------------------------------------------------
// Particles & Actions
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

function rotateTile(zoneIdx: number, r: number, c: number): void {
  if (state.phase === 'flyover') {
    finishFlyover();
    return;
  }
  if (state.phase !== 'playing' || state.won || zoneIdx !== state.activeZoneIdx) return;

  const zone = state.stage.zones[zoneIdx];
  const cell = state.zoneGrids[zoneIdx]?.[r]?.[c];
  if (!zone || !cell || cell.locked || cell.kind === 'locked') return;

  // Hide onboarding gesture permanently after player's first interactive turn
  if (state.showOnboardingGesture) {
    state.showOnboardingGesture = false;
    markFirstTapDone();
  }

  const isBridge = zone.terrain[r]?.[c] === 'brook';
  audio.playTileTurn(isBridge);

  state.history.push({
    zoneIdx,
    r,
    c,
    prevRot: cell.rot,
    prevAngle: cell.targetAngle,
  });

  cell.rot = (cell.rot + 1) % 4;
  cell.targetAngle += Math.PI / 2;
  cell.elev = 1;
  state.moves += 1;

  const zl = state.zoneLayouts[zoneIdx]!;
  const center = tileCenterWorld(zl, r, c);
  if (isBridge) {
    spawnWorldBurst(center.x, center.y, ['#E0F7FF', '#FFFFFF', '#67C6D9'], 6, false);
  }

  if (state.hint && state.hint.zoneIdx === zoneIdx && state.hint.r === r && state.hint.c === c) {
    const solRot = zone.solutionRots[r]?.[c] ?? cell.rot;
    const need = getTileRotationsNeeded(cell.kind, cell.rot, solRot);
    if (need === 0) state.hint = null;
    else state.hint.need = need;
  }

  const { deltaLit, isSolved } = evaluateZoneAndMoods(zoneIdx);

  if (isSolved) {
    state.zoneSolved[zoneIdx] = true;
    state.hint = null;
    state.mapPeek = false;
    state.travelerMood = 'excited';
    if (zoneIdx === state.stage.zones.length - 1) state.destMood = 'excited';

    const gridPath = findZoneWalkPath(zone, state.zoneGrids[zoneIdx]!);
    const entryDist = zoneIdx > 0 ? 22 : 62;
    const entryPos = edgePortWorldPos(zl, zone.entry, entryDist);
    const exitPos = edgePortWorldPos(zl, zone.exit, zoneIdx < state.stage.zones.length - 1 ? 48 : 34);
    state.walkPath = [
      entryPos,
      ...gridPath.map((pt) => tileCenterWorld(zl, pt.r, pt.c)),
      exitPos,
    ];
    state.walkSpline = buildSmoothWalkSpline(state.walkPath, 34);
    state.walkDist = 0;
    state.walkFrameIdx = 0;
    state.lastFootstepDist = 0;
    state.walkStepIdx = 0;
    state.phase = 'cheer_before_walk';
    state.phaseTimer = 0;
    audio.playCheer();
    spawnWorldBurst(center.x, center.y, ['#FFD166', '#FFF7E8', '#96D881', '#FF9E64'], 16, false);
    updateCloudBalloon(
      zoneIdx < state.stage.zones.length - 1 ? 'Path open! Here I go!' : 'I see you! Coming home!',
      state.travelerPos.x,
      state.travelerPos.y,
    );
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

function completeStageReunion(): void {
  state.won = true;
  state.phase = 'reunion';
  state.travelerMood = 'celebrating';
  state.destMood = 'celebrating';
  state.travelerHopY = 0;
  state.travelerTilt = 0;
  state.celebrateRing = 1;
  audio.playReunion();

  const lastZl = state.zoneLayouts[state.zoneLayouts.length - 1]!;
  const lastZone = state.stage.zones[state.stage.zones.length - 1]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 72);
  spawnWorldBurst(destPt.x, destPt.y, ['#FFD166', '#FF7E67', '#96D881', '#FFF7E8'], 32, true);
  updateCloudBalloon('Reunited! ♥', destPt.x, destPt.y, 134);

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
  winModalTimer = window.setTimeout(() => showWinModal(score, newlyRescued), 950);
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
  state.hint = { zoneIdx: state.activeZoneIdx, r: h.r, c: h.c, need: h.rotationsNeeded };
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
  if (state.mapPeek) {
    // Center overview nicely around active zone if stage is huge
    const zl = state.zoneLayouts[state.activeZoneIdx]!;
    if ((state.stage.journeyAxis ?? 'horizontal') === 'vertical') {
      const baseCenterY = (state.worldBounds.minY + state.worldBounds.maxY) * 0.5;
      state.panOffsetY = zl.y + zl.sizePx * 0.5 - baseCenterY;
    } else {
      const baseCenterX = (state.worldBounds.minX + state.worldBounds.maxX) * 0.5;
      state.panOffsetX = zl.x + zl.sizePx * 0.5 - baseCenterX;
    }
  }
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
  updateCloudBalloon(null);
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
// 2D Backdrop + Diorama Renderer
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

function drawBackdropAndAmbience(): void {
  const b = state.biome;
  const grad = ctx.createLinearGradient(0, 0, 0, cssH);
  grad.addColorStop(0, b.skyTop);
  grad.addColorStop(1, b.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cssW, cssH);

  const bg = getActiveBackdropImg();
  if (bg) {
    const iw = bg.naturalWidth || 1;
    const ih = bg.naturalHeight || 1;
    if (cssH > cssW) {
      // Portrait mobile: alpha-feathered offscreen strips melt invisibly into the full-screen sky gradient!
      const bgUrl = state.stage.backdropUrl ?? state.biome.backdropUrl;
      const scale = (cssW / iw) * 1.14;
      const dw = iw * scale;
      const dh = ih * scale;
      const drawX = (cssW - dw) * 0.5;
      const drawY = cssH - dh;
      const topStrip = getFeatheredPortraitBackdrop(bgUrl, bg, 'top');
      const bottomStrip = getFeatheredPortraitBackdrop(bgUrl, bg, 'bottom');
      ctx.save();
      ctx.drawImage(topStrip, drawX, 0, dw, topStrip.height * scale);
      ctx.globalAlpha = 0.94;
      ctx.drawImage(bottomStrip, drawX, drawY, dw, dh);
      ctx.restore();
      ctx.fillStyle = b.overlayTint;
      ctx.fillRect(0, 0, cssW, cssH);
    } else {
      const scale = Math.max(cssW / iw, cssH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(bg, (cssW - dw) * 0.5, (cssH - dh) * 0.5, dw, dh);
      ctx.restore();
      ctx.fillStyle = b.overlayTint;
      ctx.fillRect(0, 0, cssW, cssH);
    }
  }

  // Drifting golden pollen motes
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

  // Gently fluttering ambient butterflies
  for (const bf of state.butterflies) {
    const bx = (((bf.x + animTime * bf.vx) % 1) + 1) % 1 * cssW;
    const by = (bf.y + Math.sin(animTime * 1.4 + bf.phase) * 0.035) * cssH;
    const wing = Math.abs(Math.sin(animTime * 11 + bf.phase)) * 5.5 + 1.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = bf.color;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(-wing * 0.6, 0, wing, 3.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(wing * 0.6, 0, wing, 3.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRiverChannel2D(
  x: number,
  y: number,
  w: number,
  h: number,
  kind: 'ferry' | 'bridge',
  showIdleBoat: boolean,
  exitRowY: number,
  entryRowY: number,
  mooredAtEnd: boolean,
): void {
  const topY = y - 22;
  const fullH = h + 44;
  if (kind === 'bridge') {
    ctx.fillStyle = state.biome.waterDeep;
    roundedRect(x + w * 0.25, topY, w * 0.5, fullH, 24);
    ctx.fill();
    ctx.fillStyle = state.biome.waterTop;
    roundedRect(x + w * 0.25 + 4, topY + 3, w * 0.5 - 8, fullH - 10, 20);
    ctx.fill();
    const by = (exitRowY + entryRowY) * 0.5 - 24;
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
  for (const [px, py] of [[x - 8, exitRowY - 22], [x + w - 34, entryRowY - 22]] as const) {
    ctx.fillStyle = '#6D482A';
    roundedRect(px, py + 7, 42, 44, 6);
    ctx.fill();
    ctx.fillStyle = '#B88450';
    roundedRect(px, py, 42, 44, 6);
    ctx.fill();
  }
  if (showIdleBoat) {
    const bx = mooredAtEnd ? x + w - 62 : x + 62;
    const by = mooredAtEnd ? entryRowY : exitRowY;
    drawBoat2D(bx, by + Math.sin(animTime * 2.6) * 4, 86, false);
  }
}

function drawBoat2D(x: number, y: number, w: number, hasWake: boolean): void {
  if (hasWake) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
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
    ctx.drawImage(boatSprite.canvas, x - w * 0.5, y - (w * ratio) * 0.52, w, w * ratio);
  }
}

function drawRiverChannel2DVertical(
  x: number,
  y: number,
  w: number,
  h: number,
  kind: 'ferry' | 'bridge',
  showIdleBoat: boolean,
  exitColX: number,
  entryColX: number,
  mooredAtEnd: boolean,
): void {
  const leftX = x - 22;
  const fullW = w + 44;
  if (kind === 'bridge') {
    ctx.fillStyle = state.biome.waterDeep;
    roundedRect(leftX, y + h * 0.25, fullW, h * 0.5, 24);
    ctx.fill();
    ctx.fillStyle = state.biome.waterTop;
    roundedRect(leftX + 3, y + h * 0.25 + 4, fullW - 10, h * 0.5 - 8, 20);
    ctx.fill();
    const bx = (exitColX + entryColX) * 0.5 - 24;
    ctx.fillStyle = '#7D512C';
    roundedRect(bx, y - 10, 48, h + 20, 8);
    ctx.fill();
    ctx.fillStyle = '#BA854F';
    for (let py = y - 2; py < y + h + 8; py += 18) {
      roundedRect(bx + 4, py, 40, 13, 3);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = state.biome.waterDeep;
  roundedRect(leftX, y + 16, fullW, h - 32, 28);
  ctx.fill();
  const wGrad = ctx.createLinearGradient(0, y + 16, 0, y + h - 16);
  wGrad.addColorStop(0, '#59BED6');
  wGrad.addColorStop(0.5, '#72D2E6');
  wGrad.addColorStop(1, '#52B4CE');
  ctx.fillStyle = wGrad;
  roundedRect(leftX, y + 16, fullW - 6, h - 32, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const wx = leftX + ((i * 64 + animTime * 34) % (fullW - 44)) + 16;
    const wy = y + 36 + (i % 2) * 34;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 22, wy - 6, wx + 44, wy);
    ctx.stroke();
  }
  for (const [px, py] of [[exitColX - 22, y + h - 34], [entryColX - 22, y - 8]] as const) {
    ctx.fillStyle = '#6D482A';
    roundedRect(px, py + 6, 44, 42, 6);
    ctx.fill();
    ctx.fillStyle = '#B88450';
    roundedRect(px, py, 44, 42, 6);
    ctx.fill();
  }
  if (showIdleBoat) {
    const bx = mooredAtEnd ? entryColX : exitColX;
    const by = mooredAtEnd ? y + 56 : y + h - 56;
    drawBoat2D(bx, by + Math.sin(animTime * 2.6) * 4, 86, false);
  }
}

function drawCritter2D(
  critter: CritterProfile,
  x: number,
  y: number,
  size: number,
  mood: CritterMood,
  withPerch: boolean,
  perchColor: string,
  perchEdge: string,
  hopY = 0,
  squash = 1,
  tilt = 0,
  flipX = 1,
  overrideFrame: HTMLCanvasElement | null = null,
): void {
  if (withPerch) {
    ctx.fillStyle = 'rgba(47, 72, 56, 0.2)';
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
  } else if (hopY > 0) {
    const shScale = Math.max(0.45, 1 - hopY / 70);
    ctx.fillStyle = 'rgba(47, 72, 56, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.24, size * 0.28 * shScale, size * 0.09 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const frame = overrideFrame ?? sheetCache.get(critter.sheetUrl)?.frames[critterMoodToFrameIndex(mood)];
  const idleBounce = mood === 'celebrating' ? Math.abs(Math.sin(animTime * 9)) * -14 : 0;
  ctx.save();
  ctx.translate(x, y + size * 0.24 - hopY + idleBounce);
  ctx.rotate(tilt);
  ctx.scale((1 / Math.sqrt(Math.max(0.65, squash))) * flipX, squash);
  if (frame) {
    ctx.drawImage(frame, -size * 0.52, -size * 0.94, size * 1.04, size * 1.04);
  }
  ctx.restore();
}

function getTravelerActiveFrame(): { canvas: HTMLCanvasElement | null; key: string } {
  if (state.phase === 'walking_zone') {
    const walkSheet = state.traveler.walkSheetUrl ? sheetCache.get(state.traveler.walkSheetUrl) : undefined;
    if (walkSheet?.ready && walkSheet.frames.length >= 4) {
      const idx = state.walkFrameIdx % 4;
      return { canvas: walkSheet.frames[idx] ?? null, key: `${state.traveler.id}:walk:${idx}` };
    }
    const hopFrames: Array<0 | 1 | 2 | 3> = [1, 2, 1, 2];
    const exprIdx = hopFrames[state.walkFrameIdx % 4]!;
    return {
      canvas: sheetCache.get(state.traveler.sheetUrl)?.frames[exprIdx] ?? null,
      key: `${state.traveler.id}:hop:${exprIdx}`,
    };
  }
  const moodIdx = critterMoodToFrameIndex(state.travelerMood);
  return {
    canvas: sheetCache.get(state.traveler.sheetUrl)?.frames[moodIdx] ?? null,
    key: `${state.traveler.id}:${state.travelerMood}`,
  };
}

function render2DWorld(): void {
  ctx.save();
  ctx.translate(cssW * 0.5, cssH * 0.5);
  ctx.scale(state.camZoom, state.camZoom);
  ctx.translate(-state.camX, -state.camY);

  // Rivers & Bridges between zones (horizontal or vertical!)
  for (let zi = 0; zi < state.stage.zones.length - 1; zi++) {
    const z = state.stage.zones[zi]!;
    const nextZ = state.stage.zones[zi + 1]!;
    const zl = state.zoneLayouts[zi]!;
    const kind = z.transitionToNext?.kind ?? 'ferry';
    const sailingHere = state.phase === 'sailing_ferry' && state.activeZoneIdx === zi;
    const mooredAtEnd = zi < state.activeZoneIdx;
    if (zl.axis === 'vertical' && zl.channelAfterH > 0) {
      const step = zl.tile + zl.gap;
      const exitColX = zl.x + z.exit.c * step + zl.tile * 0.5;
      const entryColX = zl.x + nextZ.entry.c * step + zl.tile * 0.5;
      drawRiverChannel2DVertical(zl.x, zl.y - zl.channelAfterH, zl.sizePx, zl.channelAfterH, kind, kind === 'ferry' && !sailingHere, exitColX, entryColX, mooredAtEnd);
    } else {
      const step = zl.tile + zl.gap;
      const exitRowY = zl.y + z.exit.r * step + zl.tile * 0.5;
      const entryRowY = zl.y + nextZ.entry.r * step + zl.tile * 0.5;
      drawRiverChannel2D(zl.x + zl.sizePx, zl.y, zl.channelAfterW, zl.sizePx, kind, kind === 'ferry' && !sailingHere, exitRowY, entryRowY, mooredAtEnd);
    }
  }

  // Zones & Floating Island Tiles
  for (let zi = 0; zi < state.stage.zones.length; zi++) {
    if (!state.mapPeek && Math.abs(zi - state.activeZoneIdx) > 2) continue;
    const z = state.stage.zones[zi]!;
    const zl = state.zoneLayouts[zi]!;
    const grid = state.zoneGrids[zi]!;
    const litMap = state.zoneLit[zi]!;
    const step = zl.tile + zl.gap;
    const radius = 16;

    // Docks
    for (const [port, isExit] of [[z.entry, false], [z.exit, true]] as const) {
      const cx = zl.x + port.c * step + zl.tile * 0.5;
      const cy = zl.y + port.r * step + zl.tile * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      if (port.dir === 0) ctx.rotate(-Math.PI / 2);
      else if (port.dir === 2) ctx.rotate(Math.PI / 2);
      else if (port.dir === 3) ctx.rotate(Math.PI);
      const sx = zl.tile * 0.5 - 3;
      ctx.fillStyle = isExit ? '#C98A1A' : '#6D482A';
      roundedRect(sx, -18 + 3, 28, 36, 6);
      ctx.fill();
      ctx.fillStyle = isExit ? '#F2C14E' : '#C99B63';
      roundedRect(sx, -18, 28, 36, 6);
      ctx.fill();
      ctx.restore();
    }

    for (let r = 0; r < z.size; r++) {
      for (let c = 0; c < z.size; c++) {
        const cell = grid[r]![c]!;
        const tx = zl.x + c * step;
        const ty = zl.y + r * step - cell.elev * 5;
        const isBrook = z.terrain[r]?.[c] === 'brook';
        const lit = litMap[r]?.[c] ?? false;
        const isHint = state.hint?.zoneIdx === zi && state.hint.r === r && state.hint.c === c;
        const isHover = state.hover?.zoneIdx === zi && state.hover.r === r && state.hover.c === c && !cell.locked && zi === state.activeZoneIdx && state.phase === 'playing';

        roundedRect(tx, ty + 14, zl.tile, zl.tile, radius);
        ctx.fillStyle = 'rgba(47, 72, 56, 0.22)';
        ctx.fill();
        roundedRect(tx, ty + 8, zl.tile, zl.tile, radius);
        ctx.fillStyle = isBrook ? state.biome.waterDeep : state.biome.islandSide;
        ctx.fill();
        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.fillStyle = isBrook ? state.biome.waterTop : lit ? state.biome.islandConnectedTop : state.biome.islandTop;
        ctx.fill();

        ctx.save();
        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.clip();

        if (cell.kind === 'locked') {
          if (!isBrook) {
            const cx = tx + zl.tile * 0.5;
            const cy = ty + zl.tile * 0.54;
            ctx.fillStyle = '#FFF3DC';
            roundedRect(cx - 10, cy - 2, 20, 20, 7);
            ctx.fill();
            ctx.fillStyle = '#E86F5A';
            ctx.beginPath();
            ctx.ellipse(cx, cy - 2, 24, 17, 0, Math.PI, Math.PI * 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFF7E8';
            for (const [dx, dy, dr] of [[-10, -7, 3.5], [4, -12, 3.8], [13, -6, 2.8]] as const) {
              ctx.beginPath();
              ctx.arc(cx + dx, cy + dy, dr, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          const dirs = getCritterlinkConnectors(cell.kind, 0);
          const half = zl.tile * 0.5;
          const baseW = zl.tile * 0.38;
          ctx.save();
          ctx.translate(tx + half, ty + half);
          ctx.rotate(cell.visAngle);
          ctx.strokeStyle = isBrook ? (lit ? '#6D4316' : '#4E3926') : lit ? '#9C6D24' : '#756656';
          ctx.lineWidth = baseW + 4;
          ctx.lineCap = isBrook ? 'butt' : 'round';
          for (const d of dirs) {
            const ang = (d - 1) * (Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * (half + 4), Math.sin(ang) * (half + 4));
            ctx.stroke();
          }
          ctx.strokeStyle = isBrook ? (lit ? '#F2C14E' : '#B58453') : lit ? state.biome.pathLit : state.biome.pathDry;
          ctx.lineWidth = baseW;
          for (const d of dirs) {
            const ang = (d - 1) * (Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * (half + 4), Math.sin(ang) * (half + 4));
            ctx.stroke();
          }
          ctx.fillStyle = lit ? '#FFF5D1' : '#DFD4C8';
          ctx.beginPath();
          ctx.arc(0, 0, baseW * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        roundedRect(tx, ty, zl.tile, zl.tile, radius);
        ctx.strokeStyle = isHint ? '#F59E0B' : isHover ? '#FF9E64' : lit ? '#FFE58A' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = isHint ? 4 : isHover ? 3 : 1.5;
        ctx.stroke();

        const wp = z.waypoints.find((w) => w.r === r && w.c === c);
        if (wp) {
          ctx.fillStyle = lit ? '#FFD166' : '#FFFDF8';
          ctx.strokeStyle = lit ? '#B47A0E' : '#8A9A8C';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + zl.tile * 0.5, ty + zl.tile * 0.34 + Math.sin(animTime * 4) * 2.5, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        if (isHint && state.hint) {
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
        }
      }
    }
  }

  // Footprint glow trail during walking
  for (const fp of state.footprints) {
    ctx.fillStyle = '#FFF3B0';
    ctx.globalAlpha = fp.alpha * 0.72;
    ctx.beginPath();
    ctx.arc(fp.x, fp.y + 12, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Destination & Traveler
  const lastIdx = state.stage.zones.length - 1;
  const lastZl = state.zoneLayouts[lastIdx]!;
  const lastZone = state.stage.zones[lastIdx]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 72);
  drawCritter2D(state.destination, destPt.x, destPt.y, 92, state.destMood, true, '#FFE394', '#C98A23');

  if (state.phase === 'sailing_ferry' && state.sailKind === 'ferry') {
    const bob = Math.sin(animTime * 6) * 4;
    drawBoat2D(state.travelerPos.x, state.travelerPos.y + 8 + bob, 106, true);
    drawCritter2D(state.traveler, state.travelerPos.x, state.travelerPos.y - 4 + bob, 72, 'excited', false, '#A9DFBF', '#529A6E');
  } else {
    const drawPerch = state.phase === 'flyover' || state.phase === 'playing' || state.phase === 'cheer_before_walk';
    const activeT = getTravelerActiveFrame();
    drawCritter2D(
      state.traveler,
      state.travelerPos.x,
      state.travelerPos.y,
      88,
      state.travelerMood,
      drawPerch,
      '#A9DFBF',
      '#529A6E',
      state.travelerHopY,
      state.travelerSquash,
      state.travelerTilt,
      state.travelerFlipX,
      activeT.canvas,
    );
  }

  for (const p of state.particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * (p.shape === 'petal' ? 0.55 : 0.9), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tick — 3-Beat Cinematic Camera Flyover + Living Hop/Walk/Sail State Machine
// ---------------------------------------------------------------------------

function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function tick(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += dt;

  for (const grid of state.zoneGrids) {
    for (const row of grid) {
      for (const cell of row) {
        cell.visAngle += (cell.targetAngle - cell.visAngle) * Math.min(1, dt * 16);
        cell.elev = Math.max(0, cell.elev - dt * 5.2);
      }
    }
  }

  const lastIdx = state.stage.zones.length - 1;
  const lastZone = state.stage.zones[lastIdx]!;
  const lastZl = state.zoneLayouts[lastIdx]!;
  const destPt = edgePortWorldPos(lastZl, lastZone.exit, 72);
  const z0 = state.stage.zones[0]!;
  const zl0 = state.zoneLayouts[0]!;
  const startPt = edgePortWorldPos(zl0, z0.entry, 62);
  const captions = state.stage.flyoverCaptions ?? [
    `${state.destination.name} is waiting!`,
    state.stage.storyIntro,
    `Tap tiles to guide ${state.traveler.name} home!`,
  ];

  if (state.phase === 'flyover') {
    state.phaseTimer += dt;
    const z1Focus = computeZoneCameraTarget(0);
    const destZoom = z1Focus.zoom * 1.28;
    const midOverview = computeOverviewCameraTarget();

    if (state.phaseTimer < 1.2) {
      // Beat 1: Tight hero shot on Destination with Cloud Balloon!
      state.targetCamX = destPt.x - 32;
      state.targetCamY = destPt.y;
      state.targetCamZoom = destZoom;
      updateCloudBalloon(captions[0], destPt.x, destPt.y, 136);
    } else if (state.phaseTimer < 2.55) {
      // Beat 2: Smooth dramatic sweep across river/ferry/zones back toward Zone 1!
      const p = smoothstep((state.phaseTimer - 1.2) / 1.35);
      state.targetCamX = destPt.x * (1 - p) + startPt.x * p;
      state.targetCamY = destPt.y * (1 - p) + startPt.y * p;
      const midZoom = state.stage.zones.length >= 3 ? Math.max(0.45, midOverview.zoom * 1.05) : z1Focus.zoom * 0.96;
      state.targetCamZoom = midZoom;
      updateCloudBalloon(captions[1], undefined, undefined);
    } else if (state.phaseTimer < 3.75) {
      // Beat 3: Settle snugly onto Zone 1 & Traveler!
      state.targetCamX = z1Focus.x;
      state.targetCamY = z1Focus.y;
      state.targetCamZoom = z1Focus.zoom;
      updateCloudBalloon(captions[2], startPt.x, startPt.y, 136);
    } else {
      finishFlyover();
    }
  } else if (state.phase === 'cheer_before_walk') {
    state.phaseTimer += dt;
    const hop = Math.sin(Math.min(1, state.phaseTimer / 0.38) * Math.PI);
    state.travelerHopY = hop * 34;
    state.travelerSquash = 1 + hop * 0.14;
    if (state.phaseTimer >= 0.42) {
      state.phase = 'walking_zone';
      state.phaseTimer = 0;
      state.travelerHopY = 0;
      state.travelerSquash = 1;
      updateCloudBalloon(null);
    }
  } else if (state.phase === 'walking_zone') {
    const walkSpeed = 215; // Crisp lively scenic speed in world-px/sec
    state.walkDist += dt * walkSpeed;
    const sample = sampleWalkSpline(state.walkSpline, state.walkDist);
    state.travelerPos = { x: sample.x, y: sample.y };

    // Real 4-frame stride cycle + gentle bounce + lean + look-ahead facing (never walks backwards!)
    state.walkFrameIdx = Math.floor(state.walkDist / 26) % 4;
    const stride = Math.abs(Math.sin(state.walkDist * 0.145));
    state.travelerHopY = stride * 11;
    const targetSq = 0.95 + stride * 0.1;
    state.travelerSquash += (targetSq - state.travelerSquash) * Math.min(1, dt * 18);
    state.travelerTilt = Math.sin(state.walkDist * 0.145) * 0.08;
    const aheadNear = sampleWalkSpline(state.walkSpline, Math.min(state.walkSpline.totalLen, state.walkDist + 20));
    const dxNear = aheadNear.x - sample.x;
    if (Math.abs(dxNear) > 1.5) {
      state.travelerFlipX = dxNear < 0 ? -1 : 1;
    } else {
      const aheadFar = sampleWalkSpline(state.walkSpline, Math.min(state.walkSpline.totalLen, state.walkDist + 84));
      const dxFar = aheadFar.x - sample.x;
      if (Math.abs(dxFar) > 4) state.travelerFlipX = dxFar < 0 ? -1 : 1;
    }

    // Gentle zoom-in camera follow tracking traveler
    const baseZoom = computeZoneCameraTarget(state.activeZoneIdx).zoom;
    state.targetCamX = state.travelerPos.x;
    state.targetCamY = state.travelerPos.y;
    state.targetCamZoom = baseZoom * 1.16;

    if (state.walkDist - state.lastFootstepDist >= 68) {
      state.lastFootstepDist = state.walkDist;
      state.walkStepIdx += 1;
      audio.playFootstep(state.walkStepIdx);
      state.footprints.push({ x: sample.x, y: sample.y, alpha: 1 });
      spawnWorldBurst(sample.x, sample.y + 12, ['#FFF7E8', '#FFD166'], 3, false);
    }

    if (state.walkDist >= state.walkSpline.totalLen) {
      state.travelerHopY = 0;
      state.travelerSquash = 1;
      state.travelerTilt = 0;
      state.travelerFlipX = 1;
      const nextIdx = state.activeZoneIdx + 1;
      if (nextIdx < state.stage.zones.length) {
        const curZ = state.stage.zones[state.activeZoneIdx]!;
        const nextZ = state.stage.zones[nextIdx]!;
        const curZl = state.zoneLayouts[state.activeZoneIdx]!;
        const nextZl = state.zoneLayouts[nextIdx]!;
        state.sailKind = curZ.transitionToNext?.kind ?? 'ferry';
        state.sailStart = edgePortWorldPos(curZl, curZ.exit, 52);
        state.sailEnd = edgePortWorldPos(nextZl, nextZ.entry, 62);
        state.sailProgress = 0;
        state.phase = 'sailing_ferry';
        audio.playFerryBell();
        updateCloudBalloon(
          state.sailKind === 'ferry' ? 'All aboard the riverboat!' : 'Across the bridge!',
          state.travelerPos.x,
          state.travelerPos.y,
        );
      } else {
        completeStageReunion();
      }
    }
  } else if (state.phase === 'sailing_ferry') {
    state.sailProgress = Math.min(1, state.sailProgress + dt / 1.5);
    const ease = smoothstep(state.sailProgress);
    const sdx = state.sailEnd.x - state.sailStart.x;
    if (Math.abs(sdx) > 2) state.travelerFlipX = sdx < 0 ? -1 : 1;
    state.travelerPos = {
      x: state.sailStart.x + (state.sailEnd.x - state.sailStart.x) * ease,
      y: state.sailStart.y + (state.sailEnd.y - state.sailStart.y) * ease,
    };
    state.targetCamX = state.travelerPos.x;
    state.targetCamY = state.travelerPos.y;
    updateCloudBalloon(
      state.sailKind === 'ferry' ? 'Sailing to the next island!' : 'Crossing to the next island!',
      state.travelerPos.x,
      state.travelerPos.y,
      142,
    );
    if (state.sailProgress >= 1) {
      state.activeZoneIdx += 1;
      const nextZ = state.stage.zones[state.activeZoneIdx]!;
      const nextZl = state.zoneLayouts[state.activeZoneIdx]!;
      // Step cleanly off the ferry onto the solid wooden arrival pier (never stand on water!)
      state.travelerPos = edgePortWorldPos(nextZl, nextZ.entry, 22);
      state.travelerFlipX = 1;
      state.phase = 'playing';
      updateCloudBalloon(null);
      const tgt = computeZoneCameraTarget(state.activeZoneIdx);
      state.targetCamX = tgt.x;
      state.targetCamY = tgt.y;
      state.targetCamZoom = tgt.zoom;
      evaluateZoneAndMoods(state.activeZoneIdx);
      updateHUD();
    }
  }

  // Smooth damped camera tracking
  const camRate = state.phase === 'flyover' ? 4.4 : 6.2;
  const lerp = Math.min(1, dt * camRate);
  state.camX += (state.targetCamX - state.camX) * lerp;
  state.camY += (state.targetCamY - state.camY) * lerp;
  state.camZoom += (state.targetCamZoom - state.camZoom) * lerp;

  if (state.celebrateRing > 0) state.celebrateRing = Math.max(0, state.celebrateRing - dt * 1.15);
  for (let i = state.footprints.length - 1; i >= 0; i--) {
    state.footprints[i]!.alpha -= dt * 0.45;
    if (state.footprints[i]!.alpha <= 0) state.footprints.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    p.rot += p.vrot * dt;
    p.alpha -= p.decay * dt;
    if (p.alpha <= 0) state.particles.splice(i, 1);
  }

  drawBackdropAndAmbience();

  if (state.viewMode === '3d' && view3D) {
    const cells3D: CellState3D[][][] = state.zoneGrids.map((g, zi) =>
      g.map((row, r) =>
        row.map((cell, c) => ({
          r,
          c,
          kind: cell.kind,
          visAngle: cell.visAngle,
          elev: cell.elev,
          lit: state.zoneLit[zi]?.[r]?.[c] ?? false,
          isHint: state.hint?.zoneIdx === zi && state.hint.r === r && state.hint.c === c,
          isHover: state.hover?.zoneIdx === zi && state.hover.r === r && state.hover.c === c && !cell.locked && zi === state.activeZoneIdx && state.phase === 'playing',
        })),
      ),
    );
    const activeT = getTravelerActiveFrame();
    const dFrame = sheetCache.get(state.destination.sheetUrl)?.frames[critterMoodToFrameIndex(state.destMood)] ?? null;
    view3D.render(
      {
        time: animTime,
        camX: state.camX,
        camY: state.camY,
        camZoom: state.camZoom,
        baseZoneZoom: state.baseZoneZoom,
        journeyAxis: state.stage.journeyAxis ?? 'horizontal',
        worldBounds: state.worldBounds,
        activeZoneIdx: state.activeZoneIdx,
        mapPeek: state.mapPeek,
        phase: state.phase,
        sailKind: state.sailKind,
        travelerPos: state.travelerPos,
        travelerHopY: state.travelerHopY,
        travelerSquash: state.travelerSquash,
        travelerTilt: state.travelerTilt,
        travelerFlipX: state.travelerFlipX,
        travelerMood: state.travelerMood,
        travelerFrameKey: activeT.key,
        destPos: destPt,
        destMood: state.destMood,
        hintNeed: state.hint?.need ?? 0,
        cells: cells3D,
      },
      state.biome,
      state.traveler,
      activeT.canvas,
      state.destination,
      dFrame,
      state.zoneLayouts,
    );
  } else {
    render2DWorld();
  }

  updateGestureOverlay();
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// Input (2D + 3D Hit Testing + Drag-to-Pan in Map Overview)
// ---------------------------------------------------------------------------

function hitTest(clientX: number, clientY: number): { zoneIdx: number; r: number; c: number } | null {
  if (state.viewMode === '3d' && view3D) {
    return view3D.hitTest(clientX, clientY);
  }
  const rect = canvas.getBoundingClientRect();
  const wx = (clientX - rect.left - cssW * 0.5) / state.camZoom + state.camX;
  const wy = (clientY - rect.top - cssH * 0.5) / state.camZoom + state.camY;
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
  wrapper.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (state.phase === 'flyover') {
      finishFlyover();
      return;
    }
    if (state.mapPeek) {
      draggingMap = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartPanX = state.panOffsetX;
      dragStartPanY = state.panOffsetY;
      return;
    }
    const hit = hitTest(e.clientX, e.clientY);
    if (hit) rotateTile(hit.zoneIdx, hit.r, hit.c);
  });
  window.addEventListener('pointermove', (e) => {
    if (draggingMap && state.mapPeek) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 5) dragMoved = true;
      if ((state.stage.journeyAxis ?? 'horizontal') === 'vertical') {
        state.panOffsetY = dragStartPanY - dy / Math.max(0.2, state.camZoom);
      } else {
        state.panOffsetX = dragStartPanX - dx / Math.max(0.2, state.camZoom);
      }
      const tgt = computeOverviewCameraTarget();
      state.targetCamX = tgt.x;
      state.targetCamY = tgt.y;
      state.targetCamZoom = tgt.zoom;
      return;
    }
    state.hover = hitTest(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => {
    if (draggingMap) {
      draggingMap = false;
      if (!dragMoved && state.mapPeek) toggleMapPeek();
    }
  });

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);
  document.getElementById('viewModeBtn')?.addEventListener('click', toggleViewMode);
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
    state.mapPeek = false;
    startCinematicFlyover();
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

  document.getElementById('enterPreferredOrientBtn')?.addEventListener('click', () => {
    const axis = state.stage.journeyAxis ?? 'horizontal';
    const required: 'landscape' | 'portrait' = axis === 'vertical' ? 'portrait' : 'landscape';
    dismissedOrientationForAxis[axis] = true;
    document.body.setAttribute('data-hud-orientation', required);
    const el = document.documentElement;
    if (el.requestFullscreen) {
      void el.requestFullscreen()
        .then(() => {
          const so = screen.orientation as { lock?: (o: string) => Promise<void> };
          return so?.lock?.(required).catch(() => {});
        })
        .catch(() => {});
    }
    updateOrientationPrompt();
    resizeCanvas();
  });
  document.getElementById('switchAxisStageBtn')?.addEventListener('click', () => {
    const curAxis = state.stage.journeyAxis ?? 'horizontal';
    const targetIdx = curAxis === 'horizontal' ? 3 : 0; // Stage 4 = Vertical Climb, Stage 1 = Horizontal
    loadStage(CRITTERLINK_STAGES[targetIdx]!, targetIdx, 'practice', false);
  });
  document.getElementById('continueAnywayBtn')?.addEventListener('click', () => {
    const axis = state.stage.journeyAxis ?? 'horizontal';
    dismissedOrientationForAxis[axis] = true;
    updateOrientationPrompt();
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
      // Fallback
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
      // Fallback
    }
  }
  return false;
}

function bootstrap(): void {
  const iconEl = document.getElementById('gameBrandIcon');
  if (iconEl) iconEl.innerHTML = getGameIconSvg('critterlink');

  preloadAssets();
  initAmbience();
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
    toolSelectors: ['#undoBtn', '#viewModeBtn', '#mapPeekBtn', '#hintBtn'],
    statusSelector: '#levelSubtitle',
    stageSelector: '#canvasWrapper',
  });

  const params = new URLSearchParams(window.location.search);
  const vParam = params.get('view');
  if (vParam === '2d' || vParam === '3d') state.viewMode = vParam;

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
