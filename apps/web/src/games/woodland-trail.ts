import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  WOODLAND_CLIFF_TEX_URL,
  WOODLAND_TRAIL_BOAT_URL,
  WOODLAND_TRAIL_CHAPTERS,
  WOODLAND_TRAIL_HEROES,
  WOODLAND_TRAIL_STAGES,
  createInitialSideScrollerState,
  getDailyWoodlandTrailStageIndex,
  getEnemyPoseAtTime,
  getPlatformBoundsAtTime,
  getWoodlandChapterById,
  getWoodlandCritterById,
  getWoodlandGoalFriendById,
  getWoodlandHeroById,
  getWoodlandWorldById,
  stepSideScrollerPhysics,
  type SideScrollerCollectibleKind,
  type SideScrollerDifficultyMode,
  type SideScrollerEnemy,
  type SideScrollerEnemyPose,
  type SideScrollerEvent,
  type SideScrollerHeroProfile,
  type SideScrollerPhysicsInput,
  type SideScrollerRuntimeState,
  type SideScrollerStageSpec,
  type SideScrollerTimeOfDay,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { maybeShowBetweenRunInterstitial } from '../services/ad-network';
import { bindFullscreenButton } from '../services/fullscreen';
import { isFeedAttractMode } from '../services/feed-embed';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

interface SlicedSheet {
  frames: HTMLCanvasElement[];
  ready: boolean;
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
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

interface StageProgressEntry {
  stars: number;
  bestScore: number;
}

const PROGRESS_KEY = 'wt_progress_v2';
const DIFFICULTY_KEY = 'wt_difficulty_mode';

// ---------------------------------------------------------------------------
// Local Storage Progress & Difficulty
// ---------------------------------------------------------------------------

function loadProgress(): Record<string, StageProgressEntry> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StageProgressEntry>) : {};
  } catch {
    return {};
  }
}

function saveStageProgress(stageId: number, stars: number, score: number): void {
  try {
    const prog = loadProgress();
    const key = String(stageId);
    const prev = prog[key];
    prog[key] = {
      stars: Math.max(prev?.stars ?? 0, stars),
      bestScore: Math.max(prev?.bestScore ?? 0, score),
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(prog));
  } catch {
    /* ignore storage limits */
  }
}

function loadDifficultyMode(): SideScrollerDifficultyMode {
  try {
    return localStorage.getItem(DIFFICULTY_KEY) === 'classic' ? 'classic' : 'cozy';
  } catch {
    return 'cozy';
  }
}

function saveDifficultyMode(next: SideScrollerDifficultyMode): void {
  try {
    localStorage.setItem(DIFFICULTY_KEY, next);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Chroma-Key Slicers: #FF00FF Magenta Strip + Flood-Fill White Single Prop
// ---------------------------------------------------------------------------

function keyMagentaAndDespill(data: Uint8ClampedArray, w: number, h: number): void {
  const tol = 64;
  const tolSq = tol * tol * 3;
  const featherSq = Math.round(tol * 1.38) ** 2 * 3;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    const a = data[idx + 3] ?? 255;
    if (a === 0) continue;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const dr = r - 255;
    const db = b - 255;
    const dSq = dr * dr + g * g + db * db;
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

/**
 * Outer corner flood-fill removal for white/light studio backgrounds (local GPU sprites).
 * Preserves interior white fur, bellies, duckling reflections & sparkling eyes!
 */
function keyWhiteFloodFill(data: Uint8ClampedArray, w: number, h: number): void {
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];
  const isBg = (i: number): boolean => {
    const idx = i * 4;
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    // Bright low-saturation white or faint light-gray floor shadow
    return minC >= 202 && maxC - minC <= 26;
  };
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p] || !isBg(p)) return;
    visited[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length > 0) {
    const p = stack.pop()!;
    data[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  // Soften 1px anti-aliased white fringe along silhouette
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const touchesZero =
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - w) * 4 + 3] === 0 ||
        data[(p + w) * 4 + 3] === 0;
      if (!touchesZero) continue;
      const minC = Math.min(data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0);
      if (minC > 180) data[idx + 3] = Math.round(data[idx + 3]! * 0.45);
    }
  }
}

function tightenBox(data: Uint8ClampedArray, w: number, x0: number, y0: number, bw: number, bh: number) {
  let minX = x0 + bw, minY = y0 + bh, maxX = -1, maxY = -1;
  for (let y = y0; y < y0 + bh; y++) {
    for (let x = x0; x < x0 + bw; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: x0, y: y0, w: bw, h: bh };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function sliceSheet(img: HTMLImageElement): SlicedSheet {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return { frames: [], ready: false };
  const work = document.createElement('canvas');
  work.width = w; work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) return { frames: [], ready: false };
  wctx.drawImage(img, 0, 0, w, h);
  const imgData = wctx.getImageData(0, 0, w, h);
  keyMagentaAndDespill(imgData.data, w, h);
  wctx.putImageData(imgData, 0, 0);

  const splits = [0, 0, 0, 0, w];
  for (let k = 1; k <= 3; k++) {
    const center = Math.round((w * k) / 4);
    const rad = Math.round(w * 0.065);
    let bestX = center, bestCnt = Number.MAX_SAFE_INTEGER;
    for (let x = Math.max(8, center - rad); x <= Math.min(w - 8, center + rad); x++) {
      let c = 0;
      for (let y = 0; y < h; y += 2) {
        if ((imgData.data[(y * w + x) * 4 + 3] ?? 0) >= 24) c++;
      }
      if (c < bestCnt || (c === bestCnt && Math.abs(x - center) < Math.abs(bestX - center))) {
        bestCnt = c; bestX = x;
      }
    }
    splits[k] = bestX;
  }

  const boxes = Array.from({ length: 4 }, (_, i) => {
    const sx = splits[i]!;
    return tightenBox(imgData.data, w, sx, 0, Math.max(1, splits[i + 1]! - sx), h);
  });
  const maxDim = Math.max(96, ...boxes.map((b) => Math.max(b.w, b.h)));
  const cell = Math.min(256, maxDim + 16);
  const sc = Math.min(1, (cell - 14) / Math.max(1, maxDim));
  const frames = boxes.map((box) => {
    const fc = document.createElement('canvas');
    fc.width = cell; fc.height = cell;
    const fctx = fc.getContext('2d');
    if (fctx) {
      const dw = box.w * sc, dh = box.h * sc;
      fctx.drawImage(work, box.x, box.y, box.w, box.h, (cell - dw) * 0.5, cell - dh - 6, dw, dh);
    }
    return fc;
  });
  return { frames, ready: frames.length === 4 };
}

function keySingleProp(img: HTMLImageElement, mode: 'magenta' | 'white' = 'magenta'): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const work = document.createElement('canvas');
  work.width = w; work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) return null;
  wctx.drawImage(img, 0, 0, w, h);
  const imgData = wctx.getImageData(0, 0, w, h);
  if (mode === 'white') keyWhiteFloodFill(imgData.data, w, h);
  else keyMagentaAndDespill(imgData.data, w, h);
  wctx.putImageData(imgData, 0, 0);
  const box = tightenBox(imgData.data, w, 0, 0, w, h);
  const out = document.createElement('canvas');
  out.width = Math.max(1, box.w); out.height = Math.max(1, box.h);
  out.getContext('2d')?.drawImage(work, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return out;
}

// ---------------------------------------------------------------------------
// Warm Pentatonic Woodland Audio
// ---------------------------------------------------------------------------

class TrailAudio {
  private ctx: AudioContext | null = null;
  private muted = adultSound.isMuted();
  private readonly notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  isMuted() { return this.muted; }
  setMuted(next: boolean) { this.muted = next; }
  sync() { this.muted = adultSound.isMuted(); }
  unlock() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) this.ctx = new Ctx();
      }
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    } catch { /* ignore */ }
  }
  tone(freq: number, dur = 0.14, vol = 0.05, delay = 0, type: OscillatorType = 'triangle') {
    if (this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch { /* ignore */ }
  }
  playJump() { this.unlock(); this.tone(330, 0.12, 0.045, 0, 'sine'); this.tone(495, 0.1, 0.03, 0.04, 'triangle'); }
  playDoubleJump() { this.unlock(); this.tone(440, 0.1, 0.04, 0, 'sine'); this.tone(660, 0.14, 0.04, 0.05, 'triangle'); }
  playSpring() { this.unlock(); this.tone(280, 0.12, 0.05); this.tone(560, 0.22, 0.05, 0.05, 'sine'); }
  playCollect(isBig: boolean) {
    this.unlock();
    if (isBig) { this.tone(523.25, 0.15, 0.05, 0, 'sine'); this.tone(783.99, 0.22, 0.05, 0.07, 'triangle'); }
    else { this.tone(this.notes[Math.floor(Math.random() * 5) + 2]!, 0.14, 0.045, 0, 'sine'); }
  }
  playCheckpoint() { this.unlock(); this.tone(392, 0.18, 0.045, 0, 'sine'); this.tone(523.25, 0.26, 0.045, 0.08, 'sine'); }
  playDamage() { this.unlock(); this.tone(210, 0.14, 0.055, 0, 'sawtooth'); this.tone(150, 0.18, 0.04, 0.06, 'triangle'); }
  playRespawn() { this.unlock(); this.tone(240, 0.16, 0.045, 0, 'triangle'); this.tone(175, 0.22, 0.035, 0.08, 'sine'); }
  playGoal() {
    this.unlock();
    [0, 2, 4, 5, 7].forEach((n, i) => this.tone(this.notes[n]!, 0.34, 0.055, i * 0.075, i % 2 === 0 ? 'triangle' : 'sine'));
  }
}

const audio = new TrailAudio();

// ---------------------------------------------------------------------------
// Time-of-Day Palettes & Lighting Config (Zero shadowBlur!)
// ---------------------------------------------------------------------------

interface TimePalette {
  skyTop: string;
  skyBottom: string;
  tint: string;
  darkAlpha: number;
  ambientKind: 'mote' | 'petal' | 'leaf' | 'firefly';
  icon: string;
  label: string;
}

const TIME_PALETTES: Record<SideScrollerTimeOfDay, TimePalette> = {
  dawn: { skyTop: '#FFDDB8', skyBottom: '#EBF8EE', tint: 'rgba(255,222,184,0.16)', darkAlpha: 0, ambientKind: 'mote', icon: '🌅', label: 'Dawn' },
  day: { skyTop: '#C9ECFF', skyBottom: '#EFFAF2', tint: 'rgba(255,252,240,0.10)', darkAlpha: 0, ambientKind: 'mote', icon: '☀️', label: 'Day' },
  golden_hour: { skyTop: '#F9C98E', skyBottom: '#FCEAD2', tint: 'rgba(255,196,120,0.20)', darkAlpha: 0.08, ambientKind: 'leaf', icon: '🌇', label: 'Golden' },
  twilight: { skyTop: '#2D3166', skyBottom: '#7E5E8A', tint: 'rgba(54,48,108,0.22)', darkAlpha: 0.28, ambientKind: 'firefly', icon: '🌆', label: 'Twilight' },
  night: { skyTop: '#0E1538', skyBottom: '#233163', tint: 'rgba(14,22,56,0.24)', darkAlpha: 0.48, ambientKind: 'firefly', icon: '🌙', label: 'Night' },
};

// ---------------------------------------------------------------------------
// Asset Cache & State
// ---------------------------------------------------------------------------

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLElement;
const lightCanvas = document.createElement('canvas');
const lightCtx = lightCanvas.getContext('2d')!;

const sheetCache = new Map<string, SlicedSheet>();
const propCache = new Map<string, HTMLCanvasElement | null>();
const backdropCache = new Map<string, HTMLImageElement>();
const loadingUrls = new Set<string>();
let boatCanvas: HTMLCanvasElement | null = null;
let cliffPattern: CanvasPattern | null = null;
let scaledBgCanvas: HTMLCanvasElement | null = null;
let scaledBgKey = '';
let cachedSkyGrad: CanvasGradient | null = null;
let cachedTopBlendGrad: CanvasGradient | null = null;
let cachedWaterGrad: CanvasGradient | null = null;
let cachedGradKey = '';

function rebuildScaledBackdrop(): void {
  const bg = backdropCache.get(stage.backdropUrl);
  if (!bg || !bg.complete || bg.naturalWidth <= 0) {
    scaledBgCanvas = null;
    scaledBgKey = '';
    return;
  }
  const sc = Math.max(cssW / bg.naturalWidth, cssH / bg.naturalHeight) * 1.12;
  const dw = Math.ceil(bg.naturalWidth * sc);
  const dh = Math.ceil(bg.naturalHeight * sc);
  const key = `${stage.backdropUrl}|${dw}x${dh}`;
  if (key === scaledBgKey && scaledBgCanvas) return;
  if (!scaledBgCanvas) scaledBgCanvas = document.createElement('canvas');
  scaledBgCanvas.width = Math.max(1, dw);
  scaledBgCanvas.height = Math.max(1, dh);
  const sctx = scaledBgCanvas.getContext('2d');
  if (sctx) {
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'medium';
    sctx.drawImage(bg, 0, 0, dw, dh);
  }
  scaledBgKey = key;
}

function invalidateGradients(): void {
  cachedGradKey = '';
}

function ensureStageAssetsLoaded(s: SideScrollerStageSpec, h: SideScrollerHeroProfile): void {
  // 1. Active stage backdrop only (never preload all 8 worlds simultaneously!)
  if (!backdropCache.has(s.backdropUrl)) {
    const im = new Image();
    im.onload = () => {
      if (stage.backdropUrl === s.backdropUrl) rebuildScaledBackdrop();
    };
    im.src = s.backdropUrl;
    backdropCache.set(s.backdropUrl, im);
  } else {
    rebuildScaledBackdrop();
  }

  // 2. Shared cliff tile (once)
  if (!loadingUrls.has(WOODLAND_CLIFF_TEX_URL)) {
    loadingUrls.add(WOODLAND_CLIFF_TEX_URL);
    const cliff = new Image();
    cliff.onload = () => {
      const w = cliff.naturalWidth || 256;
      const h2 = cliff.naturalHeight || 256;
      const tile = document.createElement('canvas');
      tile.width = w * 2; tile.height = h2 * 2;
      const tc = tile.getContext('2d');
      if (tc) {
        tc.drawImage(cliff, 0, 0, w, h2);
        tc.save(); tc.translate(w * 2, 0); tc.scale(-1, 1); tc.drawImage(cliff, 0, 0, w, h2); tc.restore();
        tc.save(); tc.translate(0, h2 * 2); tc.scale(1, -1); tc.drawImage(cliff, 0, 0, w, h2); tc.restore();
        tc.save(); tc.translate(w * 2, h2 * 2); tc.scale(-1, -1); tc.drawImage(cliff, 0, 0, w, h2); tc.restore();
        cliffPattern = ctx.createPattern(tile, 'repeat');
      } else {
        cliffPattern = ctx.createPattern(cliff, 'repeat');
      }
    };
    cliff.src = WOODLAND_CLIFF_TEX_URL;
  }

  // 3. Ferry boat prop only when stage actually has a ferry
  if (s.platforms.some((p) => p.kind === 'ferry') && !loadingUrls.has(WOODLAND_TRAIL_BOAT_URL)) {
    loadingUrls.add(WOODLAND_TRAIL_BOAT_URL);
    const boat = new Image();
    boat.onload = () => {
      window.requestAnimationFrame(() => { boatCanvas = keySingleProp(boat, 'magenta'); });
    };
    boat.src = WOODLAND_TRAIL_BOAT_URL;
  }

  // 4. Active hero sheets only (deferred to next animation frame to avoid decode burst stalls)
  const queueSheet = (url: string) => {
    if (sheetCache.has(url)) return;
    sheetCache.set(url, { frames: [], ready: false });
    const im = new Image();
    im.onload = () => {
      window.requestAnimationFrame(() => { sheetCache.set(url, sliceSheet(im)); });
    };
    im.src = url;
  };
  queueSheet(h.sheetUrl);
  queueSheet(h.walkSheetUrl);

  // 5. Active goal friend only
  const goalFriend = getWoodlandGoalFriendById(s.goalCritterId);
  if (goalFriend.isSheet4) {
    queueSheet(goalFriend.imageUrl);
  } else if (!loadingUrls.has(goalFriend.imageUrl)) {
    loadingUrls.add(goalFriend.imageUrl);
    const im = new Image();
    im.onload = () => {
      window.requestAnimationFrame(() => propCache.set(goalFriend.imageUrl, keySingleProp(im, 'white')));
    };
    im.src = goalFriend.imageUrl;
  }

  // 6. Optional collectible sprite sheets only when present on this stage
  if (s.collectibles.some((c) => c.kind === 'chick')) {
    queueSheet(getWoodlandCritterById('chicks-nest').sheetUrl);
  }
  const duckUrl = '/assets/woodland-trail/friend-ducklings.jpg';
  if (s.collectibles.some((c) => c.kind === 'duckling') && !loadingUrls.has(duckUrl)) {
    loadingUrls.add(duckUrl);
    const im = new Image();
    im.onload = () => {
      window.requestAnimationFrame(() => propCache.set(duckUrl, keySingleProp(im, 'white')));
    };
    im.src = duckUrl;
  }
}

function preloadAssets(): void {
  ensureStageAssetsLoaded(stage, hero);
}

let stageIdx = 0;
let mode: 'practice' | 'daily' = 'practice';
let difficultyMode: SideScrollerDifficultyMode = loadDifficultyMode();
let stage: SideScrollerStageSpec = WOODLAND_TRAIL_STAGES[0]!;
let hero: SideScrollerHeroProfile = getWoodlandHeroById(stage.defaultHeroId);
let sim: SideScrollerRuntimeState = createInitialSideScrollerState(stage, hero.id, difficultyMode);
let particles: Particle[] = [];
const ambientMotes: AmbientMote[] = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 197) % 1280,
  y: (i * 113) % 720,
  vx: 10 + (i % 5) * 6,
  vy: -6 + (i % 7) * 3.5,
  size: 2.2 + (i % 4) * 1.1,
  phase: i * 0.73,
}));
let cssW = 1280, cssH = 720, viewScale = 1, camX = 0, camY = 0, animTime = 0;
let introCam = {
  active: false,
  elapsed: 0,
  holdSec: 0.72,
  panSec: 1.65,
  startX: 0,
  startY: 0,
  endX: 0,
  endY: 0,
};
let shakeTimer = 0;
let shakeMag = 0;
let lastFrameMs = performance.now(), accumulator = 0;
let attractMode = isFeedAttractMode();
let attractElapsed = 0;
let attractJumpCooldown = 0;
let attractJumpHoldTimer = 0;
let attractHopTimer = 0;
let beatTimer = 0, winTimer: number | null = null;
let runStartedAtMs = Date.now();
let touchPref: 'off' | 'on' = 'off';
let dismissedPortrait = false;
let activeMapChapter: 1 | 2 | 3 | 4 = 1;
let coachState = { visible: false, moved: false, jumped: false, timer: 0 };
interface ActivePointerState {
  startX: number;
  startY: number;
  anchorX: number;
  jumpBaseY: number;
  curX: number;
  curY: number;
  lastX: number;
  lastY: number;
  lastMs: number;
  downMs: number;
  movedDist: number;
  jumpArmed: boolean;
  hasJumped: boolean;
  dashFired: boolean;
  isSecondFinger: boolean;
}

const activePointers = new Map<number, ActivePointerState>();

const keys = { left: false, right: false, jumpHeld: false, jumpQueued: false, abilityQueued: false };

function showBeat(text: string, durationSec = 3.2): void {
  const el = document.getElementById('cloudBalloon');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (beatTimer) window.clearTimeout(beatTimer);
  beatTimer = window.setTimeout(() => el.classList.remove('show'), durationSec * 1000);
}

function burst(x: number, y: number, colors: string[], count = 10): void {
  const MAX_PARTICLES = 80;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) break;
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = 65 + Math.random() * 145;
    particles.push({
      x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 55,
      size: 4 + Math.random() * 4.5, color: colors[i % colors.length]!,
      alpha: 1, decay: 1.15 + Math.random() * 0.6,
    });
  }
}

function syncTouchVisibility(): void {
  const el = document.getElementById('touchControls');
  if (!el) return;
  el.classList.toggle('show', touchPref === 'on');
  const lbl = document.getElementById('touchToggleLabel');
  if (lbl) lbl.textContent = touchPref === 'on' ? 'On-Screen Buttons: On' : 'On-Screen Buttons: Off (Gestures)';
  const abBtn = document.getElementById('touchAbility');
  if (abBtn) {
    abBtn.textContent = hero.ability === 'dash' ? 'Dash' : hero.ability === 'double_jump' ? '2× Jump' : 'Glide';
  }
}

function renderGestureCoach(): void {
  const el = document.getElementById('gestureCoach');
  if (!el) return;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || cssW < 760;
  const abCue =
    hero.ability === 'double_jump'
      ? '2× Tap: Double Leap'
      : hero.ability === 'dash'
        ? isTouch
          ? 'Swipe R: Dash'
          : '[Shift] Dash'
        : 'Hold: Glide';
  if (isTouch) {
    el.innerHTML = `
      <span class="wt-coach-item">
        <svg width="28" height="22" viewBox="0 0 28 22" fill="none" aria-hidden="true">
          <path d="M4 11h20M8 7l-4 4 4 4M20 7l4 4-4 4" stroke="#52B788" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="wt-finger-slide" cx="14" cy="11" r="4.5" fill="#E07A3C"/>
        </svg>
        <span>Slide ↔ Move</span>
      </span>
      <span style="opacity:.3">|</span>
      <span class="wt-coach-item">
        <svg width="24" height="26" viewBox="0 0 24 26" fill="none" aria-hidden="true">
          <path d="M12 20V5M7 10l5-5 5 5" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="12" cy="19" r="3.5" fill="#F59E0B"/>
        </svg>
        <span>Flick ↑ Jump (1 Finger)</span>
      </span>
    `;
  } else {
    el.innerHTML = `
      <span class="wt-coach-item"><span class="wt-keycap">←</span><span class="wt-keycap delay">→</span><span>Move</span></span>
      <span style="opacity:.3">|</span>
      <span class="wt-coach-item"><span class="wt-keycap">Space</span><span>Jump</span></span>
      <span style="opacity:.3">|</span>
      <span class="wt-coach-item"><span>${abCue}</span></span>
    `;
  }
  el.classList.toggle('is-hidden', !coachState.visible || introCam.active);
}

function showGestureCoach(): void {
  coachState = { visible: true, moved: false, jumped: false, timer: 8.5 };
  renderGestureCoach();
}

function markCoachAction(kind: 'move' | 'jump'): void {
  if (!coachState.visible) return;
  if (kind === 'move') coachState.moved = true;
  if (kind === 'jump') coachState.jumped = true;
  if (coachState.moved && coachState.jumped) {
    coachState.visible = false;
    renderGestureCoach();
  }
}

function updateOrientationPrompt(): void {
  const prompt = document.getElementById('orientationPrompt');
  if (!prompt) return;
  // Vertical climb stages play natively in Portrait without any rotate blocker!
  const needRotate =
    stage.scrollAxis !== 'vertical' &&
    Math.min(cssW, cssH) < 560 &&
    cssH > cssW * 1.05 &&
    !dismissedPortrait;
  prompt.classList.toggle('hidden', !needRotate);
  prompt.classList.toggle('flex', needRotate);
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  cssW = Math.max(200, Math.floor(rect.width));
  cssH = Math.max(200, Math.floor(rect.height));
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 1.75);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (stage.scrollAxis === 'vertical') {
    viewScale = Math.max(0.54, Math.min(1.18, Math.min(cssW / 760, cssH / 640)));
  } else {
    viewScale = Math.max(0.55, Math.min(1.42, cssH / stage.worldHeight));
  }
  lightCanvas.width = Math.max(120, Math.round(cssW / 4));
  lightCanvas.height = Math.max(72, Math.round(cssH / 4));
  invalidateGradients();
  rebuildScaledBackdrop();
  syncTouchVisibility();
  updateOrientationPrompt();
}

function updateHeartsHud(): void {
  const el = document.getElementById('heartsIcons');
  if (!el) return;
  if (difficultyMode === 'classic') {
    el.innerHTML = `<span class="wt-classic-tag">Classic · 1-Hit (+25%)</span>`;
  } else {
    let html = '';
    for (let i = 0; i < sim.maxHearts; i++) {
      html += `<span class="${i < sim.hearts ? 'wt-heart-on' : 'wt-heart-off'}">♥</span>`;
    }
    el.innerHTML = html;
  }
  const dLbl = document.getElementById('difficultyLabel');
  if (dLbl) {
    dLbl.textContent = difficultyMode === 'classic' ? 'Mode: Classic (1-Hit +25%)' : 'Mode: Cozy (3 Hearts)';
  }
}

function updateHud(): void {
  const sc = document.getElementById('scoreDisplay');
  if (sc) sc.textContent = String(sim.score);
  const it = document.getElementById('itemsDisplay');
  if (it) it.textContent = `${sim.collectedIds.length}/${stage.collectibles.length}`;
  // Rename secondary HUD capsule label dynamically to hero's themed collectible!
  const scoreRoot = document.querySelector('.gp-hud-v2-score');
  const labels = scoreRoot?.querySelectorAll('.gp-hud-v2-label');
  if (labels && labels.length >= 2) {
    labels[1]!.textContent = hero.collectibleTheme.hudLabel;
  }
  const sub = document.getElementById('stageSubtitle');
  if (sub) sub.textContent = `${stage.id}. ${stage.title}`;
  updateHeartsHud();
}

function syncIntroPill(): void {
  const pill = document.getElementById('introPreviewPill');
  if (!pill) return;
  if (introCam.active) {
    const goalFriend = getWoodlandGoalFriendById(stage.goalCritterId);
    pill.textContent = `★ Target: ${goalFriend.name} · Move or tap to skip`;
    pill.classList.remove('hidden');
  } else {
    pill.classList.add('hidden');
  }
  renderGestureCoach();
}

function startIntroCameraFlyover(): void {
  const worldVisW = cssW / viewScale;
  const worldVisH = cssH / viewScale;
  const goalCamX = Math.max(
    0,
    Math.min(Math.max(0, stage.worldWidth - worldVisW), stage.goal.x + stage.goal.w * 0.5 - worldVisW * 0.5),
  );
  const goalCamY = Math.max(
    0,
    Math.min(Math.max(0, stage.worldHeight - worldVisH), stage.goal.y + stage.goal.h * 0.5 - worldVisH * 0.45),
  );
  const spawnCamX =
    stage.scrollAxis === 'vertical'
      ? Math.max(0, Math.min(Math.max(0, stage.worldWidth - worldVisW), sim.x + sim.w * 0.5 - worldVisW * 0.5))
      : Math.max(0, Math.min(Math.max(0, stage.worldWidth - worldVisW), sim.x - worldVisW * 0.42));
  const spawnCamY =
    stage.scrollAxis === 'vertical'
      ? Math.max(0, Math.min(Math.max(0, stage.worldHeight - worldVisH), sim.y - worldVisH * 0.62))
      : Math.max(0, Math.min(Math.max(0, stage.worldHeight - worldVisH), stage.worldHeight - worldVisH));

  introCam = {
    active: true,
    elapsed: 0,
    holdSec: 0.72,
    panSec: stage.scrollAxis === 'vertical' ? 1.65 : 1.85,
    startX: goalCamX,
    startY: goalCamY,
    endX: spawnCamX,
    endY: spawnCamY,
  };
  camX = goalCamX;
  camY = goalCamY;
  syncIntroPill();
}

function skipIntroCamera(): void {
  if (!introCam.active) return;
  introCam.active = false;
  syncIntroPill();
}

function loadStage(idx: number, nextMode: 'practice' | 'daily' = 'practice', heroOverride?: string): void {
  if (winTimer !== null) { window.clearTimeout(winTimer); winTimer = null; }
  stageIdx = Math.max(0, Math.min(WOODLAND_TRAIL_STAGES.length - 1, idx));
  mode = nextMode;
  stage = WOODLAND_TRAIL_STAGES[stageIdx]!;
  hero = getWoodlandHeroById(heroOverride ?? stage.defaultHeroId);
  sim = createInitialSideScrollerState(stage, hero.id, difficultyMode);
  activeMapChapter = stage.chapter;
  particles = [];
  shakeTimer = 0;
  runStartedAtMs = Date.now();
  keys.jumpQueued = false;
  keys.abilityQueued = false;

  document.getElementById('winModal')?.classList.add('hidden');
  document.getElementById('winModal')?.classList.remove('flex');
  document.getElementById('chapterMapModal')?.classList.add('hidden');
  document.getElementById('chapterMapModal')?.classList.remove('flex');

  resizeCanvas();
  ensureStageAssetsLoaded(stage, hero);
  invalidateGradients();
  startIntroCameraFlyover();
  showGestureCoach();

  syncSelects();
  updateHud();
  showBeat(stage.storyIntro, 3.6);
  void startTrackedGameRun('woodland-trail', mode);
}

function syncSelects(): void {
  const ss = document.getElementById('stageSelect') as HTMLSelectElement | null;
  if (ss) ss.value = String(stageIdx);
  const hs = document.getElementById('heroSelect') as HTMLSelectElement | null;
  if (hs) hs.value = hero.id;
}

function handleEvents(events: SideScrollerEvent[]): void {
  for (const ev of events) {
    if (ev.type === 'collect') {
      audio.playCollect((ev.points ?? 0) >= 150);
      burst(ev.x, ev.y, ['#FFD166', '#FFF7E8', '#FF9E64'], 10);
      updateHud();
    } else if (ev.type === 'double_jump') {
      audio.playDoubleJump();
      burst(ev.x, ev.y, ['#A78BFA', '#FFF7E8', '#52B788'], 8);
    } else if (ev.type === 'spring') {
      audio.playSpring();
      burst(ev.x, ev.y, ['#E86F5A', '#FFD166', '#FFF7E8'], 12);
    } else if (ev.type === 'checkpoint') {
      audio.playCheckpoint();
      burst(ev.x, ev.y - 24, ['#FFD166', '#96D881'], 16);
      updateHeartsHud();
      showBeat('Lantern lit! Hearts restored.', 2.4);
    } else if (ev.type === 'ferry_board') {
      showBeat('All aboard the wooden riverboat!', 2.4);
    } else if (ev.type === 'enemy_alert') {
      showBeat('Careful — critter nearby!', 1.8);
    } else if (ev.type === 'damage') {
      audio.playDamage();
      shakeTimer = 0.24; shakeMag = 6.5;
      burst(ev.x, ev.y, ['#E85D75', '#FFD166', '#FFFFFF'], 12);
      updateHeartsHud();
      showBeat('Ouch! Mind the thorns & critters.', 1.9);
    } else if (ev.type === 'respawn') {
      audio.playRespawn();
      shakeTimer = 0.22; shakeMag = 5.5;
      burst(ev.x, ev.y, ['#67C6D9', '#FFFFFF'], 12);
      updateHeartsHud();
    } else if (ev.type === 'goal_reached') {
      audio.playGoal();
      burst(ev.x, ev.y, ['#FFD166', '#FF7E67', '#96D881', '#FFF7E8'], 30);
      showBeat('Reunited! ♥', 2.8);
      updateHud();
      const ratio = stage.collectibles.length > 0 ? sim.collectedIds.length / stage.collectibles.length : 1;
      const stars = ratio >= 0.7 && sim.deaths === 0 ? 3 : ratio >= 0.7 ? 2 : 1;
      if (!attractMode) {
        saveStageProgress(stage.id, stars, sim.score);
        const utcDateKey = new Date().toISOString().slice(0, 10);
        void reportGameScore({
          gameId: 'woodland-trail',
          rawScore: sim.score,
          won: true,
          mode,
          durationSeconds: Math.max(1, Math.round((Date.now() - runStartedAtMs) / 1000)),
          idempotencyKey: `woodland-trail-${mode}-${utcDateKey}-s${stage.id}-${runStartedAtMs}`,
        });
        winTimer = window.setTimeout(() => showWinModal(stars), 850);
      }
    }
  }
}

function drawPreview(el: HTMLCanvasElement | null, url: string, frameIdx: number, isSheet4 = true): void {
  if (!el) return;
  const cctx = el.getContext('2d');
  if (!cctx) return;
  cctx.clearRect(0, 0, el.width, el.height);
  if (isSheet4) {
    const f = sheetCache.get(url)?.frames[frameIdx];
    if (f) cctx.drawImage(f, 4, 4, el.width - 8, el.height - 8);
  } else {
    const p = propCache.get(url);
    if (p) cctx.drawImage(p, 6, 6, el.width - 12, el.height - 12);
  }
}

function showWinModal(stars: number): void {
  const modal = document.getElementById('winModal');
  if (!modal) return;
  const goalFriend = getWoodlandGoalFriendById(stage.goalCritterId);
  (document.getElementById('winTitle') as HTMLElement).textContent = `${hero.name} & ${goalFriend.name} Reunited!`;
  (document.getElementById('winSubtitle') as HTMLElement).textContent = `Ch.${stage.chapter} · ${stage.id}. ${stage.title}`;
  (document.getElementById('winStars') as HTMLElement).textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  (document.getElementById('winTime') as HTMLElement).textContent = `${sim.time.toFixed(1)}s`;
  (document.getElementById('winItemsLabel') as HTMLElement).textContent = hero.collectibleTheme.hudLabel;
  (document.getElementById('winItems') as HTMLElement).textContent = `${sim.collectedIds.length}/${stage.collectibles.length}`;
  (document.getElementById('winScore') as HTMLElement).textContent = String(sim.score);
  drawPreview(document.getElementById('winHeroCanvas') as HTMLCanvasElement | null, hero.sheetUrl, 3, true);
  drawPreview(document.getElementById('winGoalCanvas') as HTMLCanvasElement | null, goalFriend.imageUrl, goalFriend.cheerFrame, goalFriend.isSheet4);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

// ---------------------------------------------------------------------------
// 4-Chapter / 40-Stage Map Modal
// ---------------------------------------------------------------------------

function renderChapterMap(): void {
  const prog = loadProgress();
  let totalStars = 0;
  let totalCleared = 0;
  for (const s of WOODLAND_TRAIL_STAGES) {
    const entry = prog[String(s.id)];
    if (entry && entry.stars > 0) {
      totalCleared++;
      totalStars += entry.stars;
    }
  }
  const summary = document.getElementById('mapProgressSummary');
  if (summary) summary.textContent = `${totalCleared}/40 Cleared · ${totalStars}/120 ★ Stars · 4 Chapters · 8 Biomes`;

  const tabsEl = document.getElementById('chapterTabs');
  if (tabsEl) {
    tabsEl.innerHTML = '';
    for (const ch of WOODLAND_TRAIL_CHAPTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wt-chapter-tab ${ch.id === activeMapChapter ? 'active' : ''}`;
      btn.textContent = `Ch.${ch.id}: ${ch.title.replace('Acorn ', '').replace(' & Falls', '').replace(' & Maple', '').replace('Lantern ', '')}`;
      btn.onclick = () => { activeMapChapter = ch.id; renderChapterMap(); };
      tabsEl.appendChild(btn);
    }
  }

  const chInfo = getWoodlandChapterById(activeMapChapter);
  const banner = document.getElementById('chapterMetaBanner');
  if (banner) banner.textContent = `${chInfo.subtitle} (Stages ${chInfo.stageRange[0]}–${chInfo.stageRange[1]})`;

  const grid = document.getElementById('stageCardsGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const stagesInCh = WOODLAND_TRAIL_STAGES.filter((s) => s.chapter === activeMapChapter);
  for (const s of stagesInCh) {
    const entry = prog[String(s.id)];
    const tp = TIME_PALETTES[s.timeOfDay];
    const hProfile = getWoodlandHeroById(s.defaultHeroId);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `wt-stage-card ${s.id === stage.id ? 'is-current' : ''}`;
    const starText = entry?.stars ? '★'.repeat(entry.stars) + '☆'.repeat(3 - entry.stars) : '☆☆☆';
    card.innerHTML = `
      <div class="flex items-center justify-between w-full text-[10px] font-extrabold">
        <span class="wt-mono text-[#5C7A66]">#${s.id}</span>
        <span>${tp.icon}</span>
      </div>
      <div class="text-xs font-extrabold leading-tight">${s.title}</div>
      <div class="flex items-center justify-between w-full mt-auto pt-1 text-[10px] font-bold">
        <span class="px-1.5 py-0.5 rounded-full ${s.scrollAxis === 'vertical' ? 'bg-[#E6F4F1] text-[#0F766E]' : 'bg-[#FFF3DC] text-[#92400E]'}">
          ${s.scrollAxis === 'vertical' ? '↑ Climb' : '→ Trail'}
        </span>
        <span class="text-[#F59E0B] tracking-tight">${starText}</span>
      </div>
      <div class="text-[10px] font-semibold text-[#5C7A66] truncate">${hProfile.name} · ${hProfile.collectibleTheme.hudLabel}</div>
    `;
    card.onclick = () => loadStage(s.id - 1, 'practice');
    grid.appendChild(card);
  }
}

function openChapterMap(): void {
  activeMapChapter = stage.chapter;
  renderChapterMap();
  const modal = document.getElementById('chapterMapModal');
  modal?.classList.remove('hidden');
  modal?.classList.add('flex');
}

// ---------------------------------------------------------------------------
// Razor-Sharp 3D-Shaded Collectible Icon Renderer (Zero Extra Assets)
// ---------------------------------------------------------------------------

function drawCollectibleIcon(kind: SideScrollerCollectibleKind, x: number, y: number): void {
  if (kind === 'chick') {
    const f = sheetCache.get(getWoodlandCritterById('chicks-nest').sheetUrl)?.frames[3];
    if (f) { ctx.drawImage(f, x - 22, y - 22, 44, 44); return; }
  }
  if (kind === 'duckling') {
    const d = propCache.get('/assets/woodland-trail/friend-ducklings.jpg');
    if (d) { ctx.drawImage(d, x - 22, y - 22, 44, 44); return; }
  }
  ctx.save();
  ctx.translate(x, y);
  // Subtle glow disc behind collectible
  ctx.fillStyle = 'rgba(255, 240, 175, 0.28)';
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();

  if (kind === 'carrot') {
    ctx.rotate(-0.35);
    ctx.fillStyle = '#40916C';
    ctx.beginPath(); ctx.ellipse(-3, -12, 4, 8, -0.35, 0, Math.PI * 2); ctx.ellipse(3, -12, 4, 8, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FF7E2B';
    ctx.beginPath(); ctx.moveTo(-7, -6); ctx.quadraticCurveTo(0, -10, 7, -6); ctx.lineTo(1, 14); ctx.quadraticCurveTo(0, 16, -1, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFB06B'; ctx.beginPath(); ctx.ellipse(-2, 0, 2, 7, 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'banana') {
    ctx.rotate(-0.2);
    ctx.fillStyle = '#F5C400';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0.3, Math.PI * 1.25); ctx.quadraticCurveTo(-2, 6, 10, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFE87A';
    ctx.beginPath(); ctx.arc(-2, -1, 9, 0.5, Math.PI * 1.15); ctx.quadraticCurveTo(-1, 3, 6, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#784A1E'; ctx.fillRect(8, 1, 4, 4);
  } else if (kind === 'bamboo') {
    ctx.rotate(0.18);
    ctx.fillStyle = '#2D8A56';
    ctx.beginPath(); ctx.roundRect(-5, -13, 10, 26, 4); ctx.fill();
    ctx.fillStyle = '#74C69D'; ctx.fillRect(-3, -11, 3, 22);
    ctx.fillStyle = '#1B5E39'; ctx.fillRect(-6, -3, 12, 2.5); ctx.fillRect(-6, 5, 12, 2.5);
    ctx.fillStyle = '#52B788';
    ctx.beginPath(); ctx.ellipse(9, -6, 7, 3.5, -0.45, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'apple') {
    ctx.fillStyle = '#784A1E'; ctx.fillRect(-1.5, -14, 3, 7);
    ctx.fillStyle = '#52B788'; ctx.beginPath(); ctx.ellipse(5, -11, 6, 3.2, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E63946'; ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FF8FA3'; ctx.beginPath(); ctx.arc(-4, -2, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'corn') {
    ctx.rotate(0.15);
    ctx.fillStyle = '#52B788';
    ctx.beginPath(); ctx.ellipse(-5, 6, 5, 10, -0.35, 0, Math.PI * 2); ctx.ellipse(5, 6, 5, 10, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.ellipse(0, -2, 7.5, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF08A'; ctx.beginPath(); ctx.ellipse(-2.5, -4, 2.5, 7, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'shell') {
    ctx.fillStyle = '#F9A8D4'; ctx.beginPath(); ctx.arc(0, 4, 12, Math.PI, Math.PI * 2); ctx.lineTo(0, 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FCE7F3'; ctx.beginPath(); ctx.arc(0, 2, 8, Math.PI, Math.PI * 2); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'pinecone') {
    ctx.fillStyle = '#925326'; ctx.beginPath(); ctx.ellipse(0, 1, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C97E42';
    for (const [dx, dy] of [[-4, -4], [4, -4], [0, 0], [-4, 4], [4, 4]] as const) {
      ctx.beginPath(); ctx.arc(dx, dy, 3.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'firefly_jar') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)'; ctx.beginPath(); ctx.roundRect(-9, -8, 18, 20, 6); ctx.fill();
    ctx.fillStyle = '#A16207'; ctx.beginPath(); ctx.roundRect(-7, -13, 14, 6, 2); ctx.fill();
    ctx.fillStyle = '#FEF08A'; ctx.beginPath(); ctx.arc(-2, 0, 3.2, 0, Math.PI * 2); ctx.arc(3, 5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'acorn') {
    ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(0, 3, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FDE68A'; ctx.beginPath(); ctx.arc(-3, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350F'; ctx.beginPath(); ctx.ellipse(0, -5, 11.5, 5.5, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.5, -13, 3, 5);
  } else {
    // Glossy woodland berry
    ctx.fillStyle = '#FF5D6C'; ctx.beginPath(); ctx.arc(0, 2, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFB3BA'; ctx.beginPath(); ctx.arc(-3.5, -2, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#40916C'; ctx.beginPath(); ctx.ellipse(0, -8.5, 8.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Enemy Renderer (With Bubble/Ripple Telegraphs & Exact Facing!)
// ---------------------------------------------------------------------------

function drawEnemy(enemy: SideScrollerEnemy, pose: SideScrollerEnemyPose): void {
  if (pose.state === 'submerged') return;

  if (pose.state === 'telegraph') {
    const wy = enemy.waterY ?? pose.y;
    const tx = enemy.kind === 'river_climber' ? (enemy.bankX ?? pose.x) - 18 : pose.x + pose.w * 0.5;
    const pulse = (Math.sin(animTime * 11) + 1) * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(tx, wy + 2, 13 + pulse * 12, 4.5 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let b = 0; b < 3; b++) {
      const by = wy - ((animTime * 42 + b * 14) % 26);
      ctx.beginPath();
      ctx.arc(tx - 10 + b * 10, by, 3.2 + (b % 2) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const cx = pose.x + pose.w * 0.5;
  const cy = pose.y + pose.h * 0.5;
  const t = pose.animPhase;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pose.tiltRad);

  if (enemy.kind === 'river_climber') {
    // 60 FPS Articulated Snappy River Crab (scrambling legs, snapping pincers, directional eyes!)
    const climbing = pose.state === 'climbing' || pose.state === 'descending';
    const lookX = climbing ? 0 : pose.facing * 2.2;
    const lookY = pose.state === 'climbing' ? -2.2 : pose.state === 'descending' ? 2.2 : 0;

    // 6 animated jointed legs
    ctx.strokeStyle = '#C23A1C';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 3; i++) {
        const stride = Math.sin(t * (climbing ? 1.5 : 1.15) + i * 1.7 + (side > 0 ? Math.PI : 0)) * (climbing ? 7 : 6);
        const hipX = side * (12 + i * 2);
        const hipY = 4 + i * 2.5;
        const kneeX = side * (22 + i * 3);
        const kneeY = hipY - 3 + stride * 0.5;
        const footX = side * (27 + i * 2) + (climbing ? 0 : stride * 0.65);
        const footY = climbing ? hipY + stride : 19 + Math.max(0, -stride * 0.7);
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();
      }
    }

    // 2 raised snapping pincer arms
    const snap = 0.22 + Math.abs(Math.sin(t * 0.85)) * 0.42;
    for (let side = -1; side <= 1; side += 2) {
      ctx.save();
      ctx.translate(side * 16, -6);
      ctx.rotate(side * (-0.42 + Math.sin(t * 0.85 + side) * 0.14));
      ctx.strokeStyle = '#D94826';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(side * 9, -11); ctx.stroke();
      ctx.translate(side * 10, -13);
      ctx.fillStyle = '#FF6B4A';
      ctx.beginPath();
      ctx.arc(0, 0, 9, side > 0 ? -Math.PI * 0.15 + snap : Math.PI * 0.3, side > 0 ? Math.PI * 0.7 : Math.PI * 1.15 - snap);
      ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FF936F';
      ctx.beginPath();
      ctx.arc(0, 0, 9, side > 0 ? -Math.PI * 0.9 : -Math.PI * 0.1 - snap, side > 0 ? -Math.PI * 0.1 - snap : Math.PI * 0.2);
      ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Coral-orange dome shell with crisp two-tone highlight (zero per-frame gradient churn)
    ctx.fillStyle = '#F25F3A';
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFA37D';
    ctx.beginPath(); ctx.ellipse(-5, -4, 10, 5.5, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFE4C9';
    ctx.beginPath(); ctx.ellipse(0, 9, 13, 6, 0, 0, Math.PI); ctx.fill();

    // Expressive eye-stalks tracking movement/climb direction
    for (const ex of [-8, 8]) {
      ctx.strokeStyle = '#D94826'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ex, -8); ctx.lineTo(ex, -17); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(ex, -18, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1B24';
      ctx.beginPath(); ctx.arc(ex + lookX, -18 + lookY, 2.7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (enemy.kind === 'path_patroller') {
    // 60 FPS Articulated Side-Profile Bramble Beetle (strictly faces pose.facing!)
    ctx.scale(pose.facing, 1);
    const bob = Math.abs(Math.sin(t)) * 2.4;

    // 4 alternating stomping legs
    ctx.strokeStyle = '#2B154A';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = -12 + i * 8;
      const swing = Math.sin(t * 1.35 + (i % 2 === 0 ? 0 : Math.PI)) * 6.5;
      const lift = Math.max(0, Math.cos(t * 1.35 + (i % 2 === 0 ? 0 : Math.PI))) * 4.5;
      ctx.beginPath();
      ctx.moveTo(lx, 7 - bob);
      ctx.lineTo(lx + swing * 0.5, 14 - bob * 0.5);
      ctx.lineTo(lx + swing, 19 - lift);
      ctx.stroke();
    }

    // Bobbing twin antennae
    const ant = Math.sin(t * 1.8) * 3;
    ctx.strokeStyle = '#4C2885'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(11, -6 - bob); ctx.quadraticCurveTo(18, -17 - bob + ant, 23, -14 - bob + ant); ctx.stroke();
    ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(23, -14 - bob + ant, 2.5, 0, Math.PI * 2); ctx.fill();

    // Shiny plum carapace (flat two-tone + specular ellipse — zero per-frame gradient churn)
    ctx.fillStyle = '#6D3FA8';
    ctx.beginPath(); ctx.ellipse(-1, 0 - bob, 19, 14.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#A78BFA';
    ctx.beginPath(); ctx.ellipse(-4, -5 - bob, 10.5, 5.8, -0.2, 0, Math.PI * 2); ctx.fill();
    // Cute golden dorsal thorn studs
    ctx.fillStyle = '#FCD34D';
    for (const [sx, sy] of [[-12, -8], [-4, -12], [4, -11]] as const) {
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy - bob + 3);
      ctx.lineTo(sx, sy - bob - 5);
      ctx.lineTo(sx + 3, sy - bob + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(-7, -5 - bob, 7, 3.2, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(11, -2 - bob, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1E1B24';
    ctx.beginPath(); ctx.arc(12.8, -1.8 - bob, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3B1D66'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(7, -6.5 - bob); ctx.lineTo(15, -4.2 - bob); ctx.stroke();
  } else if (enemy.kind === 'water_leaper') {
    // 60 FPS Articulated Splash River Frog (kicking webbed legs across arc!)
    const u = t;
    const stretch = u < 0.35 ? 1.18 : u > 0.72 ? 1.12 : 0.96;
    const legKick = u < 0.45 ? 1 : 0.25;
    ctx.scale(1 / Math.sqrt(stretch), stretch);

    ctx.strokeStyle = '#15803D'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 10, 6);
      ctx.quadraticCurveTo(side * (20 - legKick * 6), 14 + legKick * 8, side * (16 - legKick * 4), 22 + legKick * 12);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.ellipse(side * (16 - legKick * 4), 24 + legKick * 12, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#16A34A';
    ctx.beginPath(); ctx.ellipse(0, 2, 17, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6EE7B7';
    ctx.beginPath(); ctx.ellipse(-4, -4, 9.5, 6, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath(); ctx.ellipse(0, 7, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
    for (const ex of [-9, 9]) {
      ctx.fillStyle = '#16A34A'; ctx.beginPath(); ctx.arc(ex, -11, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex, -11.5, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1B24'; ctx.beginPath(); ctx.arc(ex, -11.5, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // 60 FPS Articulated Dusk Bat (large flapping scalloped wings!)
    const flap = Math.sin(t * 1.15) * 0.82;
    const bob = Math.sin(t * 1.15 + Math.PI * 0.5) * 4;
    ctx.translate(0, bob);

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 10, -2);
      ctx.scale(side, 1);
      ctx.rotate(-0.18 + flap);
      ctx.fillStyle = '#6B46C1';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -18, 28, -8);
      ctx.quadraticCurveTo(22, 2, 18, 10);
      ctx.quadraticCurveTo(12, 3, 9, 11);
      ctx.quadraticCurveTo(4, 5, 0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B794F4';
      ctx.beginPath();
      ctx.moveTo(3, 1);
      ctx.quadraticCurveTo(12, -10, 22, -5);
      ctx.quadraticCurveTo(14, 1, 9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#7C3AED';
    for (const ex of [-9, 9]) {
      ctx.beginPath(); ctx.moveTo(ex - 5, -9); ctx.lineTo(ex + (ex > 0 ? 3 : -3), -21); ctx.lineTo(ex + 5, -9); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#805AD5';
    ctx.beginPath(); ctx.ellipse(0, 1, 13.5, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#D6BCFA';
    ctx.beginPath(); ctx.ellipse(-3.5, -4.5, 7, 4.5, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FAF5FF';
    ctx.beginPath(); ctx.ellipse(0, 5, 8.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    const exOff = pose.facing * 2;
    for (const ex of [-5.2, 5.2]) {
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex + exOff * 0.5, -2, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1B24'; ctx.beginPath(); ctx.arc(ex + exOff, -2, 1.9, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Dynamic Time-of-Day Light-Map Pass (Zero ctx.shadowBlur!)
// ---------------------------------------------------------------------------

function renderDynamicLighting(): void {
  const tp = TIME_PALETTES[stage.timeOfDay];
  if (tp.darkAlpha <= 0.02) return;

  const lw = lightCanvas.width;
  const lh = lightCanvas.height;
  const sx = lw / cssW;
  const sy = lh / cssH;

  lightCtx.save();
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.clearRect(0, 0, lw, lh);
  lightCtx.fillStyle = `rgba(12, 18, 48, ${tp.darkAlpha})`;
  lightCtx.fillRect(0, 0, lw, lh);

  const punch = (wx: number, wy: number, radiusPx: number, strength = 1) => {
    const px = ((wx - camX) * viewScale) * sx;
    const py = ((wy - camY) * viewScale) * sy;
    const rr = radiusPx * viewScale * sx;
    if (px < -rr || py < -rr || px > lw + rr || py > lh + rr) return;
    const g = lightCtx.createRadialGradient(px, py, rr * 0.12, px, py, rr);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.45})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath(); lightCtx.arc(px, py, rr, 0, Math.PI * 2); lightCtx.fill();
  };

  lightCtx.globalCompositeOperation = 'destination-out';
  // Warm light pool around the Hero!
  punch(sim.x + sim.w * 0.5, sim.y + sim.h * 0.5, 225, 0.96);
  // Lit Lantern Checkpoints create bright beacons
  for (const cp of stage.checkpoints) {
    const lit = sim.activeCheckpoints.includes(cp.id);
    punch(cp.x, cp.y - 54, lit ? 245 : 90, lit ? 0.95 : 0.45);
  }
  // Riverboat bow lantern pool
  for (const p of stage.platforms) {
    if (p.kind !== 'ferry') continue;
    const b = getPlatformBoundsAtTime(p, sim.time);
    punch(b.x + b.w + 10, b.y - 16, 175, 0.85);
  }
  // Goal Sanctuary welcome glow
  punch(stage.goal.x + stage.goal.w * 0.5, stage.goal.y + 18, 220, 0.92);
  lightCtx.restore();

  ctx.save();
  ctx.drawImage(lightCanvas, 0, 0, cssW, cssH);
  ctx.restore();

  // Subtle additive warm amber halos around lit lanterns
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.scale(viewScale, viewScale);
  ctx.translate(-camX, -camY);
  for (const cp of stage.checkpoints) {
    if (!sim.activeCheckpoints.includes(cp.id)) continue;
    const r = 68 + Math.sin(animTime * 4 + cp.x) * 8;
    const g = ctx.createRadialGradient(cp.x, cp.y - 54, 4, cp.x, cp.y - 54, r);
    g.addColorStop(0, 'rgba(255, 214, 102, 0.36)');
    g.addColorStop(1, 'rgba(255, 190, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cp.x, cp.y - 54, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Multi-Layer Parallax & Atmospheric Renderer
// ---------------------------------------------------------------------------

function render(): void {
  const biome = getWoodlandWorldById(stage.biomeId);
  const tp = TIME_PALETTES[stage.timeOfDay];
  const worldVisW = cssW / viewScale;
  const worldVisH = cssH / viewScale;

  // Ensure cached per-stage/viewport gradients (zero per-frame allocations!)
  const gradKey = `${cssW}x${cssH}|${stage.id}|${stage.timeOfDay}|${biome.id}`;
  if (gradKey !== cachedGradKey) {
    cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    cachedSkyGrad.addColorStop(0, tp.skyTop);
    cachedSkyGrad.addColorStop(1, tp.skyBottom);

    cachedTopBlendGrad = ctx.createLinearGradient(0, 0, 0, cssH * 0.3);
    cachedTopBlendGrad.addColorStop(0, tp.tint);
    cachedTopBlendGrad.addColorStop(1, 'rgba(0,0,0,0)');

    const waterY = stage.waterLevelY;
    const waterBottom = Math.max(stage.worldHeight + 160, waterY + 280);
    cachedWaterGrad = ctx.createLinearGradient(0, waterY, 0, waterBottom);
    cachedWaterGrad.addColorStop(0, biome.waterTop);
    cachedWaterGrad.addColorStop(1, biome.waterDeep);
    cachedGradKey = gradKey;
  }

  // Sky Gradient tinted by time-of-day
  ctx.fillStyle = cachedSkyGrad!;
  ctx.fillRect(0, 0, cssW, cssH);

  // Twinkling stars + glowing crescent moon on twilight/night stages
  if (stage.timeOfDay === 'twilight' || stage.timeOfDay === 'night') {
    ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 173 + 40) % cssW);
      const sy = ((i * 89 + 18) % Math.max(80, cssH * 0.48));
      const tw = 0.45 + 0.55 * Math.sin(animTime * 2.5 + i);
      ctx.globalAlpha = tw;
      ctx.beginPath(); ctx.arc(sx, sy, 1.3 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Layer 0: Pre-scaled 1:1 offscreen painted WebP biome backdrop (zero per-frame resample!)
  if (scaledBgCanvas) {
    const maxShiftX = Math.max(0, scaledBgCanvas.width - cssW);
    const maxShiftY = Math.max(0, scaledBgCanvas.height - cssH);
    const normX = stage.worldWidth > worldVisW
      ? Math.max(0, Math.min(1, camX / (stage.worldWidth - worldVisW)))
      : 0.5;
    const normY = stage.worldHeight > worldVisH
      ? Math.max(0, Math.min(1, camY / (stage.worldHeight - worldVisH)))
      : 0.5;
    const px = Math.round(-normX * maxShiftX);
    const py = Math.round(-normY * maxShiftY);
    ctx.drawImage(scaledBgCanvas, px, py);

    // Top-edge sky atmospheric blend ONLY (keeps painted foliage/waterfalls vivid & sharp!)
    ctx.fillStyle = cachedTopBlendGrad!;
    ctx.fillRect(0, 0, cssW, cssH * 0.3);

    // Subtle warm diagonal sunbeams on dawn & golden hour stages
    if (stage.timeOfDay === 'dawn' || stage.timeOfDay === 'golden_hour') {
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#FFE8A3';
      for (let i = 0; i < 3; i++) {
        const bx = cssW * (0.12 + i * 0.3) - ((camX * 0.06) % 160);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 110, 0);
        ctx.lineTo(bx - 130, cssH);
        ctx.lineTo(bx - 210, cssH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Layer 1: Rolling distant hills (for horizontal trails)
  if (stage.scrollAxis !== 'vertical') {
    ctx.fillStyle = stage.timeOfDay === 'night' ? 'rgba(30, 52, 74, 0.45)' : 'rgba(130, 186, 134, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, cssH);
    for (let x = 0; x <= cssW + 40; x += 40) {
      const wx = x + camX * 0.34;
      const hy = cssH * 0.74 + Math.sin(wx * 0.004) * 32 + Math.cos(wx * 0.009) * 16;
      ctx.lineTo(x, hy);
    }
    ctx.lineTo(cssW, cssH);
    ctx.closePath();
    ctx.fill();
  }

  // World Space (Layer 2) with subtle damped impact shake
  const shX = shakeTimer > 0 ? Math.sin(animTime * 90) * shakeMag * (shakeTimer / 0.24) : 0;
  const shY = shakeTimer > 0 ? Math.cos(animTime * 110) * shakeMag * 0.65 * (shakeTimer / 0.24) : 0;
  ctx.save();
  ctx.scale(viewScale, viewScale);
  ctx.translate(-camX + shX, -camY + shY);

  // Continuous sparkling river/stream tucked behind foreground cliffs
  if (stage.hazards.some((h) => h.kind === 'water')) {
    const waterY = stage.waterLevelY;
    const waterBottom = Math.max(stage.worldHeight + 160, waterY + 280);
    const wxStart = camX - 60;
    const wxEnd = camX + worldVisW + 60;
    ctx.fillStyle = cachedWaterGrad!;
    ctx.fillRect(wxStart, waterY, wxEnd - wxStart, waterBottom - waterY);
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const firstWave = Math.floor(wxStart / 64) * 64;
    for (let rx = firstWave; rx < wxEnd; rx += 64) {
      const waveY = waterY + 10 + Math.sin(animTime * 3.0 + rx * 0.045) * 3;
      ctx.beginPath();
      ctx.moveTo(rx, waveY);
      ctx.quadraticCurveTo(rx + 20, waveY - 5, rx + 40, waveY);
      ctx.stroke();
    }
  }

  // Compute & viewport-cull enemy poses ONCE per frame
  const fgEnemies: Array<{ en: SideScrollerEnemy; pose: SideScrollerEnemyPose }> = [];
  for (const en of stage.enemies) {
    const pose = getEnemyPoseAtTime(en, sim.time);
    if (pose.state === 'submerged') continue;
    if (pose.x + pose.w < camX - 110 || pose.x > camX + worldVisW + 110) continue;
    if (pose.y + pose.h < camY - 110 || pose.y > camY + worldVisH + 110) continue;
    if (pose.state === 'telegraph') drawEnemy(en, pose);
    else fgEnemies.push({ en, pose });
  }

  // Modular Foreground Platforms
  for (const p of stage.platforms) {
    const cs = sim.crumbleTimers[p.id];
    if (p.kind === 'crumble' && cs?.state === 'gone') continue;
    const b = getPlatformBoundsAtTime(p, sim.time);
    if (b.x + b.w < camX - 120 || b.x > camX + worldVisW + 120) continue;
    if (b.y + b.h < camY - 120 || b.y > camY + worldVisH + 120) continue;
    const shakeX = cs?.state === 'shaking' ? Math.sin(animTime * 55) * 3.5 : 0;
    const px = b.x + shakeX;

    if (p.kind === 'ground') {
      const drawH = p.oneWay ? Math.min(b.h, 48) : b.h + 120;
      if (p.oneWay) {
        ctx.fillStyle = biome.islandSide;
        ctx.beginPath(); ctx.roundRect(px, b.y + 10, b.w, drawH, 14); ctx.fill();
        if (cliffPattern) {
          ctx.save();
          ctx.globalAlpha = 0.56;
          ctx.fillStyle = cliffPattern;
          ctx.beginPath(); ctx.roundRect(px, b.y + 10, b.w, drawH, 14); ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = biome.islandSide;
        ctx.fillRect(px, b.y + 10, b.w, drawH);
        if (cliffPattern) {
          ctx.globalAlpha = 0.58;
          ctx.fillStyle = cliffPattern;
          ctx.fillRect(px, b.y + 10, b.w, drawH);
          ctx.globalAlpha = 1;
        }
        // Lightweight flat top-underhang shade (zero per-platform clip/gradient churn)
        ctx.fillStyle = 'rgba(42, 26, 14, 0.28)';
        ctx.fillRect(px, b.y + 14, b.w, 24);
      }
      // Mossy grass overhang cap
      ctx.fillStyle = biome.islandSide;
      ctx.beginPath(); ctx.roundRect(px - 4, b.y + 6, b.w + 8, 22, 11); ctx.fill();
      ctx.fillStyle = biome.islandTop;
      ctx.beginPath(); ctx.roundRect(px - 6, b.y - 2, b.w + 12, 20, 10); ctx.fill();
      ctx.fillStyle = biome.islandConnectedTop;
      ctx.beginPath(); ctx.roundRect(px + 2, b.y - 2, b.w - 4, 9, 5); ctx.fill();
    } else if (p.kind === 'bridge' || p.kind === 'moving') {
      ctx.fillStyle = 'rgba(20, 32, 24, 0.24)';
      ctx.beginPath(); ctx.roundRect(px + 2, b.y + 10, b.w - 4, b.h - 2, 8); ctx.fill();
      ctx.fillStyle = '#6D4316';
      ctx.beginPath(); ctx.roundRect(px, b.y + 6, b.w, b.h - 2, 8); ctx.fill();
      ctx.fillStyle = p.kind === 'moving' ? '#D69A52' : '#BA854F';
      ctx.beginPath(); ctx.roundRect(px, b.y, b.w, b.h - 6, 8); ctx.fill();
      ctx.fillStyle = '#8E572A';
      for (let lx = px + 14; lx < px + b.w - 8; lx += 22) ctx.fillRect(lx, b.y + 2, 3, b.h - 10);
    } else if (p.kind === 'crumble') {
      ctx.fillStyle = cs?.state === 'shaking' ? '#A8947E' : '#8A7B69';
      ctx.beginPath(); ctx.roundRect(px, b.y + 4, b.w, b.h, 10); ctx.fill();
      ctx.fillStyle = cs?.state === 'shaking' ? '#E3B98A' : '#B7C79E';
      ctx.beginPath(); ctx.roundRect(px, b.y, b.w, 12, 6); ctx.fill();
    } else if (p.kind === 'spring') {
      const cx = px + b.w * 0.5;
      ctx.fillStyle = '#FFF3DC';
      ctx.beginPath(); ctx.roundRect(cx - 10, b.y + 8, 20, 18, 6); ctx.fill();
      ctx.fillStyle = '#E86F5A';
      ctx.beginPath(); ctx.ellipse(cx, b.y + 8, b.w * 0.56, 15, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF7E8';
      for (const [dx, dy, dr] of [[-12, 0, 3.6], [2, -4, 4.2], [14, 1, 3]] as const) {
        ctx.beginPath(); ctx.arc(cx + dx, b.y + dy, dr, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.kind === 'ferry') {
      const bob = Math.sin(animTime * 4.2) * 2.5;
      if (boatCanvas) {
        const ratio = boatCanvas.height / Math.max(1, boatCanvas.width);
        const bw = b.w + 42, bh = bw * ratio;
        ctx.drawImage(boatCanvas, px - 21, b.y - bh * 0.52 + 8 + bob, bw, bh);
      } else {
        ctx.fillStyle = '#9C6635';
        ctx.beginPath(); ctx.roundRect(px, b.y, b.w, b.h, 10); ctx.fill();
      }
    }
  }

  // Thorny Bramble Hazards on long ground paths
  for (const hz of stage.hazards) {
    if (hz.kind !== 'thorns') continue;
    if (hz.x + hz.w < camX - 60 || hz.x > camX + worldVisW + 60) continue;
    ctx.save();
    // Dark forest tangled base
    ctx.fillStyle = '#2B4C3B';
    ctx.beginPath();
    ctx.ellipse(hz.x + hz.w * 0.5, hz.y + hz.h - 4, hz.w * 0.52, hz.h * 0.65, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    // Sharp pale-tipped thorn spikes
    const count = Math.max(4, Math.floor(hz.w / 14));
    for (let i = 0; i < count; i++) {
      const tx = hz.x + 8 + (i * (hz.w - 16)) / Math.max(1, count - 1);
      const th = 14 + (i % 2) * 6;
      ctx.fillStyle = '#5E2B3E';
      ctx.beginPath();
      ctx.moveTo(tx - 6, hz.y + hz.h);
      ctx.lineTo(tx, hz.y + hz.h - th - 6);
      ctx.lineTo(tx + 6, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE2E4';
      ctx.beginPath();
      ctx.moveTo(tx - 2, hz.y + hz.h - th + 1);
      ctx.lineTo(tx, hz.y + hz.h - th - 6);
      ctx.lineTo(tx + 2, hz.y + hz.h - th + 1);
      ctx.closePath();
      ctx.fill();
    }
    // Tiny warning rose berries
    ctx.fillStyle = '#E85D75';
    ctx.beginPath();
    ctx.arc(hz.x + hz.w * 0.28, hz.y + 13, 3.2, 0, Math.PI * 2);
    ctx.arc(hz.x + hz.w * 0.72, hz.y + 11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lantern Checkpoints
  for (const cp of stage.checkpoints) {
    const lit = sim.activeCheckpoints.includes(cp.id);
    ctx.fillStyle = '#6D482A';
    ctx.fillRect(cp.x - 3, cp.y - 54, 6, 54);
    ctx.fillRect(cp.x - 3, cp.y - 54, 16, 4);
    ctx.fillStyle = lit ? '#FFD166' : '#DCE6DC';
    ctx.beginPath(); ctx.roundRect(cp.x + 6, cp.y - 50, 14, 18, 5); ctx.fill();
    ctx.fillStyle = '#4A311C';
    ctx.fillRect(cp.x + 5, cp.y - 52, 16, 4);
    if (lit) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.34)';
      ctx.beginPath(); ctx.arc(cp.x + 13, cp.y - 42, 18 + Math.sin(animTime * 5) * 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Collectibles
  for (const col of stage.collectibles) {
    if (sim.collectedIds.includes(col.id)) continue;
    if (col.x < camX - 60 || col.x > camX + worldVisW + 60) continue;
    const cy = col.y + Math.sin(animTime * 4 + col.x * 0.04) * 5;
    drawCollectibleIcon(col.kind, col.x, cy);
  }

  // Enemies (already viewport-culled above!)
  for (const item of fgEnemies) {
    drawEnemy(item.en, item.pose);
  }

  // Waiting Goal Friend + pulsing Target Beacon during intro flyover!
  const goalFriend = getWoodlandGoalFriendById(stage.goalCritterId);
  const gBounce = Math.abs(Math.sin(animTime * (sim.won ? 10 : 4))) * (sim.won ? 14 : 4);
  const gcx = stage.goal.x + stage.goal.w * 0.5;
  const gcy = stage.goal.y + stage.goal.h * 0.5;
  if (introCam.active) {
    const pulse = (Math.sin(animTime * 6) + 1) * 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(gcx, gcy, 54 + pulse * 14, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(47, 72, 56, 0.88)';
    ctx.beginPath(); ctx.roundRect(gcx - 56, stage.goal.y - 46, 112, 26, 13); ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`★ ${goalFriend.name}`, gcx, stage.goal.y - 33);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(gcx, gcy - gBounce);
  if (goalFriend.isSheet4) {
    const gf = sheetCache.get(goalFriend.imageUrl)?.frames[sim.won ? goalFriend.cheerFrame : goalFriend.idleFrame];
    if (gf) ctx.drawImage(gf, -44, -44, 88, 88);
  } else {
    const gi = propCache.get(goalFriend.imageUrl);
    if (gi) ctx.drawImage(gi, -42, -40, 84, 84);
  }
  ctx.restore();

  // Hero Sprite — ALWAYS preserves side-profile facing sim.facing (even when idle!)
  const blinkHidden = sim.invulnTimer > 0 && Math.floor(animTime * 16) % 2 === 0;
  if (!blinkHidden) {
    const running = sim.grounded && Math.abs(sim.vx) > 25;
    const walkSheet = sheetCache.get(hero.walkSheetUrl);
    let heroFrame: HTMLCanvasElement | undefined;
    if (sim.won && !hero.usesWalkAsExpressions) {
      heroFrame = sheetCache.get(hero.sheetUrl)?.frames[3];
    } else if ((sim.gesture === 'startled' || sim.gesture === 'cheer') && !hero.usesWalkAsExpressions) {
      heroFrame = sheetCache.get(hero.sheetUrl)?.frames[sim.gesture === 'startled' ? 0 : 3];
    } else if (walkSheet?.ready) {
      if (running) heroFrame = walkSheet.frames[Math.floor(sim.walkPhase) % 4];
      else if (!sim.grounded) heroFrame = walkSheet.frames[2];
      else heroFrame = walkSheet.frames[0]; // Clean standing side-profile facing sim.facing!
    } else {
      heroFrame = sheetCache.get(hero.sheetUrl)?.frames[1];
    }
    const idleBreath = sim.grounded && !running && !sim.won ? 1 + Math.sin(animTime * 3.4) * 0.025 : 1;
    const hx = sim.x + sim.w * 0.5;
    const hy = sim.y + sim.h;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale((1 / Math.sqrt(Math.max(0.7, sim.squash * idleBreath))) * (sim.facing * hero.nativeFacing), sim.squash * idleBreath);
    if (sim.fluttering) ctx.rotate(Math.sin(animTime * 22) * 0.12);
    if (heroFrame) ctx.drawImage(heroFrame, -38, -70, 76, 76);
    ctx.restore();

    // Floating micro-gesture badge above hero ("!", "♪", "♥")
    if (sim.nearbyEnemyAlert || sim.gesture === 'happy' || sim.gesture === 'cheer' || sim.gesture === 'startled') {
      const badge = sim.gesture === 'startled' ? '!' : sim.gesture === 'cheer' ? '♥' : sim.gesture === 'happy' ? '♪' : '!';
      const bgCol = badge === '!' ? '#F59E0B' : badge === '♥' ? '#E85D75' : '#52B788';
      ctx.save();
      ctx.fillStyle = bgCol;
      ctx.beginPath(); ctx.arc(hx, hy - 84 + Math.sin(animTime * 9) * 2.5, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(badge, hx, hy - 83.5 + Math.sin(animTime * 9) * 2.5);
      ctx.restore();
    }
  }

  // Gameplay Burst Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Dynamic Time-of-Day Darkness Light-Map (twilight / night)
  renderDynamicLighting();

  // Screen-space Pooled Ambient Motes (Sun Motes, Sakura Petals, Autumn Leaves, Fireflies)
  const moteKind = biome.id === 'blossom-canopy' ? 'petal' : tp.ambientKind;
  ctx.save();
  for (const m of ambientMotes) {
    const mx = ((m.x + animTime * m.vx) % (cssW + 40)) - 20;
    const my = ((m.y + animTime * m.vy + Math.sin(animTime * 1.4 + m.phase) * 18) % (cssH + 40) + (cssH + 40)) % (cssH + 40) - 20;
    if (moteKind === 'firefly') {
      const pulse = 0.25 + 0.75 * ((Math.sin(animTime * 3.8 + m.phase) + 1) * 0.5);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(mx, my, m.size * 1.15, 0, Math.PI * 2); ctx.fill();
    } else if (moteKind === 'petal') {
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#FBCFE8';
      ctx.beginPath(); ctx.ellipse(mx, my, m.size * 1.8, m.size, animTime + m.phase, 0, Math.PI * 2); ctx.fill();
    } else if (moteKind === 'leaf') {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.ellipse(mx, my, m.size * 1.7, m.size * 0.9, animTime * 1.2 + m.phase, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#FFF7D6';
      ctx.beginPath(); ctx.arc(mx, my, m.size * 0.85, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Translucent floating single-finger thumb joystick ring (moves amber when lifted to Jump/Glide!)
  for (const ptr of activePointers.values()) {
    const lifted = ptr.curY < ptr.jumpBaseY - 14;
    ctx.save();
    ctx.strokeStyle = lifted || ptr.isSecondFinger ? 'rgba(245, 158, 11, 0.78)' : 'rgba(82, 183, 136, 0.72)';
    ctx.fillStyle = lifted || ptr.isSecondFinger ? 'rgba(255, 209, 102, 0.22)' : 'rgba(255, 251, 242, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ptr.anchorX, ptr.jumpBaseY, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(ptr.curX, ptr.curY, 13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Fixed-Timestep Loop & 2D Camera
// ---------------------------------------------------------------------------

function tick(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += dt;
  accumulator += dt;

  if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
  if (coachState.visible && !introCam.active) {
    coachState.timer -= dt;
    if (coachState.timer <= 0) {
      coachState.visible = false;
      renderGestureCoach();
    }
  }

  if (introCam.active) {
    introCam.elapsed += dt;
    if (introCam.elapsed <= introCam.holdSec) {
      camX = introCam.startX;
      camY = introCam.startY;
    } else {
      const t = Math.min(1, (introCam.elapsed - introCam.holdSec) / Math.max(0.01, introCam.panSec));
      // Smooth cubic ease-in-out glide from Target Goal -> Player Spawn
      const ease = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      camX = introCam.startX + (introCam.endX - introCam.startX) * ease;
      camY = introCam.startY + (introCam.endY - introCam.startY) * ease;
      if (t >= 1) {
        introCam.active = false;
        syncIntroPill();
      }
    }
    accumulator = 0;
  } else {
    const fixedStep = 1 / 60;
    if (attractMode) {
      attractElapsed += dt;
      attractJumpCooldown = Math.max(0, attractJumpCooldown - dt);
      attractHopTimer += dt;
      if (attractJumpHoldTimer > 0) {
        attractJumpHoldTimer = Math.max(0, attractJumpHoldTimer - dt);
        if (attractJumpHoldTimer === 0) keys.jumpHeld = false;
      }
      keys.right = true;
      keys.left = false;
      const lookX = sim.x + sim.w + 48;
      const footY = sim.y + sim.h;
      const hasGroundAhead = stage.platforms.some((p) => {
        const b = getPlatformBoundsAtTime(p, animTime);
        return lookX >= b.x && lookX <= b.x + b.w && b.y >= footY - 24 && b.y <= footY + 96;
      });
      const enemyAhead = stage.enemies.some((en) => {
        const pose = getEnemyPoseAtTime(en, animTime);
        return pose.x > sim.x && pose.x - (sim.x + sim.w) < 95 && Math.abs(pose.y - sim.y) < 85;
      });
      if (
        sim.grounded &&
        attractJumpCooldown <= 0 &&
        (!hasGroundAhead || enemyAhead || attractHopTimer >= 2.1)
      ) {
        keys.jumpQueued = true;
        keys.jumpHeld = true;
        attractJumpHoldTimer = 0.26;
        attractJumpCooldown = 0.65;
        attractHopTimer = 0;
      }
      if (sim.won || attractElapsed >= 9.0) {
        loadStage(0, 'practice');
        skipIntroCamera();
        attractElapsed = 0;
        attractJumpCooldown = 0;
        attractJumpHoldTimer = 0;
        attractHopTimer = 0;
      }
    }
    let sub = 0;
    while (accumulator >= fixedStep && sub < 4) {
      const input: SideScrollerPhysicsInput = {
        left: keys.left,
        right: keys.right,
        jumpHeld: keys.jumpHeld,
        jumpJustPressed: keys.jumpQueued,
        abilityJustPressed: keys.abilityQueued,
      };
      keys.jumpQueued = false;
      keys.abilityQueued = false;
      const evs = stepSideScrollerPhysics(sim, stage, input, fixedStep);
      if (evs.length > 0) handleEvents(evs);
      accumulator -= fixedStep;
      sub++;
    }

    for (const beat of stage.storyBeats) {
      const hitBeat =
        stage.scrollAxis === 'vertical'
          ? beat.triggerY !== undefined && sim.y <= beat.triggerY
          : sim.x >= beat.triggerX;
      if (hitBeat && sim.lastBeatId !== beat.id && beat.id !== 'beat_start') {
        sim.lastBeatId = beat.id;
        showBeat(beat.text, beat.durationSec ?? 3.0);
      }
    }

    const worldVisW = cssW / viewScale;
    const worldVisH = cssH / viewScale;
    if (stage.scrollAxis === 'vertical') {
      const targetX = Math.max(0, Math.min(Math.max(0, stage.worldWidth - worldVisW), sim.x + sim.w * 0.5 - worldVisW * 0.5));
      const targetY = Math.max(0, Math.min(Math.max(0, stage.worldHeight - worldVisH), sim.y - worldVisH * 0.62));
      camX += (targetX - camX) * Math.min(1, dt * 6.0);
      camY += (targetY - camY) * Math.min(1, dt * 6.5);
    } else {
      const targetX = Math.max(0, Math.min(Math.max(0, stage.worldWidth - worldVisW), sim.x + sim.facing * 95 - worldVisW * 0.42));
      const targetY = Math.max(0, Math.min(Math.max(0, stage.worldHeight - worldVisH), stage.worldHeight - worldVisH));
      camX += (targetX - camX) * Math.min(1, dt * 6.5);
      camY += (targetY - camY) * Math.min(1, dt * 6.0);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.alpha -= p.decay * dt;
    if (p.alpha <= 0) {
      particles[i] = particles[particles.length - 1]!;
      particles.pop();
    }
  }

  render();
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------------------
// Bootstrap HUD v2, Selects, Keyboard & Multi-Touch
// ---------------------------------------------------------------------------

function init(): void {
  preloadAssets();

  const iconEl = document.getElementById('gameBrandIcon');
  if (iconEl) iconEl.innerHTML = getGameIconSvg('woodland-trail');

  const ss = document.getElementById('stageSelect') as HTMLSelectElement | null;
  if (ss) {
    ss.innerHTML = '';
    WOODLAND_TRAIL_STAGES.forEach((s, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      const axis = s.scrollAxis === 'vertical' ? '↑' : '→';
      opt.textContent = `${s.id}. ${axis} ${s.title}`;
      ss.appendChild(opt);
    });
    ss.addEventListener('change', () => loadStage(Number(ss.value), 'practice'));
  }

  const hs = document.getElementById('heroSelect') as HTMLSelectElement | null;
  if (hs) {
    hs.innerHTML = '';
    WOODLAND_TRAIL_HEROES.forEach((h) => {
      const opt = document.createElement('option');
      opt.value = h.id;
      const tag = h.climberSpecialty ? 'Climber' : h.ability === 'dash' ? 'Dash' : 'Glide';
      opt.textContent = `${h.name} · ${h.collectibleTheme.hudLabel} (${tag})`;
      hs.appendChild(opt);
    });
    hs.addEventListener('change', () => loadStage(stageIdx, mode, hs.value));
  }

  const fsBtn = document.getElementById('fullscreenBtn');
  if (fsBtn) bindFullscreenButton(fsBtn);

  mountDomStandardHud({
    gameId: 'woodland-trail',
    orientationPolicy: 'adaptive',
    allowOrientationSwitch: true,
    backHref: '/arcade',
    primaryMetric: { label: 'Score', selector: '#scoreDisplay' },
    secondaryMetric: { label: 'Items', selector: '#itemsDisplay' },
    statusSelector: '#stageSubtitle',
    hideLegacySelectors: ['#wtLegacyControls'],
    menuSelectors: ['#openMapBtn', '#previewCamBtn', '#showCoachBtn', '#stageSelect', '#heroSelect', '#dailyBtn', '#resetBtn', '#fullscreenBtn'],
    settingsSelectors: ['#difficultyBtn', '#muteBtn', '#touchToggleBtn', 'a[href="/puzzles/critterlink"]'],
    toolSelectors: [],
  });

  document.getElementById('openMapBtn')?.addEventListener('click', openChapterMap);
  document.getElementById('previewCamBtn')?.addEventListener('click', startIntroCameraFlyover);
  document.getElementById('showCoachBtn')?.addEventListener('click', () => {
    skipIntroCamera();
    showGestureCoach();
  });
  document.getElementById('introPreviewPill')?.addEventListener('click', skipIntroCamera);
  canvas.addEventListener('pointerdown', skipIntroCamera);
  document.getElementById('winMapBtn')?.addEventListener('click', openChapterMap);
  document.getElementById('closeMapBtn')?.addEventListener('click', () => {
    document.getElementById('chapterMapModal')?.classList.add('hidden');
    document.getElementById('chapterMapModal')?.classList.remove('flex');
  });

  document.getElementById('dailyBtn')?.addEventListener('click', () => {
    const idx = getDailyWoodlandTrailStageIndex(new Date().toISOString().slice(0, 10));
    loadStage(idx, 'daily');
  });
  document.getElementById('resetBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));
  document.getElementById('restartToolBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));
  document.getElementById('abilityToolBtn')?.addEventListener('click', () => {
    keys.abilityQueued = true;
    keys.jumpHeld = true;
    window.setTimeout(() => { keys.jumpHeld = false; }, 380);
  });
  document.getElementById('replayBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));
  document.getElementById('nextStageBtn')?.addEventListener('click', () => {
    void maybeShowBetweenRunInterstitial('woodland-trail', stage.id).then(() => {
      loadStage((stageIdx + 1) % WOODLAND_TRAIL_STAGES.length, 'practice');
    });
  });

  document.getElementById('difficultyBtn')?.addEventListener('click', () => {
    difficultyMode = difficultyMode === 'cozy' ? 'classic' : 'cozy';
    saveDifficultyMode(difficultyMode);
    loadStage(stageIdx, mode, hero.id);
    showBeat(difficultyMode === 'classic' ? 'Classic 1-Hit Mode (+25% score)!' : 'Cozy 3-Heart Mode enabled!', 2.2);
  });

  const syncMuteLabel = () => {
    const lbl = document.getElementById('muteLabel');
    if (lbl) lbl.textContent = `Woodland Audio: ${audio.isMuted() ? 'Muted' : 'On'}`;
  };
  document.getElementById('muteBtn')?.addEventListener('click', () => {
    const next = !audio.isMuted();
    audio.setMuted(next);
    adultSound.setMuted(next);
    syncMuteLabel();
  });
  window.addEventListener(AUDIO_SETTINGS_EVENT, () => { audio.sync(); syncMuteLabel(); });

  document.getElementById('touchToggleBtn')?.addEventListener('click', () => {
    touchPref = touchPref === 'off' ? 'on' : 'off';
    syncTouchVisibility();
  });

  document.getElementById('enterLandscapeBtn')?.addEventListener('click', async () => {
    try {
      await document.documentElement.requestFullscreen?.();
      await (screen.orientation as { lock?: (m: string) => Promise<void> }).lock?.('landscape');
    } catch { /* fallback */ }
    dismissedPortrait = true;
    updateOrientationPrompt();
  });
  document.getElementById('continuePortraitBtn')?.addEventListener('click', () => {
    dismissedPortrait = true;
    updateOrientationPrompt();
  });

  // Keyboard bindings
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
    if (['ArrowLeft', 'KeyA'].includes(e.code)) { skipIntroCamera(); markCoachAction('move'); keys.left = true; audio.unlock(); }
    if (['ArrowRight', 'KeyD'].includes(e.code)) { skipIntroCamera(); markCoachAction('move'); keys.right = true; audio.unlock(); }
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
      skipIntroCamera();
      markCoachAction('jump');
      if (!keys.jumpHeld) keys.jumpQueued = true;
      keys.jumpHeld = true;
      audio.unlock();
      e.preventDefault();
    }
    if (['ShiftLeft', 'ShiftRight', 'KeyE', 'KeyX'].includes(e.code)) { skipIntroCamera(); keys.abilityQueued = true; audio.unlock(); }
    if (e.code === 'KeyC') startIntroCameraFlyover();
    if (e.code === 'KeyR') loadStage(stageIdx, mode, hero.id);
    if (e.code === 'Escape') {
      document.getElementById('chapterMapModal')?.classList.add('hidden');
      document.getElementById('chapterMapModal')?.classList.remove('flex');
    }
  });
  window.addEventListener('keyup', (e) => {
    if (['ArrowLeft', 'KeyA'].includes(e.code)) keys.left = false;
    if (['ArrowRight', 'KeyD'].includes(e.code)) keys.right = false;
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) keys.jumpHeld = false;
  });

  // Unified Single-Finger Move + Jump + Glide/Double-Jump Gestures (plus optional 2nd-finger jump!)
  let tapJumpTimer = 0;
  const syncPointers = () => {
    let wantL = false;
    let wantR = false;
    let wantJumpHeld = false;
    for (const p of activePointers.values()) {
      if (p.isSecondFinger) {
        wantJumpHeld = true;
        continue;
      }
      const dx = p.curX - p.anchorX;
      if (dx < -10) wantL = true;
      if (dx > 10) wantR = true;
      if (p.curY < p.jumpBaseY - 14) wantJumpHeld = true;
    }
    keys.left = wantL;
    keys.right = wantR;
    if (tapJumpTimer === 0) keys.jumpHeld = wantJumpHeld;
  };
  canvas.addEventListener('pointerdown', (e) => {
    skipIntroCamera();
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const isSecond = activePointers.size >= 1;
    activePointers.set(e.pointerId, {
      startX: x,
      startY: y,
      anchorX: x,
      jumpBaseY: y,
      curX: x,
      curY: y,
      lastX: x,
      lastY: y,
      lastMs: now,
      downMs: now,
      movedDist: 0,
      jumpArmed: true,
      hasJumped: false,
      dashFired: false,
      isSecondFinger: isSecond,
    });
    if (isSecond) {
      markCoachAction('jump');
      keys.jumpQueued = true;
      keys.jumpHeld = true;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const ptr = activePointers.get(e.pointerId);
    if (!ptr) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const dtMs = Math.max(4, now - ptr.lastMs);
    const vx = ((x - ptr.lastX) / dtMs) * 1000;
    const vy = ((y - ptr.lastY) / dtMs) * 1000;
    ptr.movedDist += Math.hypot(x - ptr.lastX, y - ptr.lastY);
    ptr.curX = x;
    ptr.curY = y;
    ptr.lastX = x;
    ptr.lastY = y;
    ptr.lastMs = now;

    if (!ptr.isSecondFinger) {
      // Soft-following horizontal anchor so reversing direction is instant!
      const dx = ptr.curX - ptr.anchorX;
      if (Math.abs(dx) > 10) markCoachAction('move');
      if (Math.abs(dx) > 56) ptr.anchorX = ptr.curX - Math.sign(dx) * 56;

      // Single-finger upward drag OR flick jumps / double-jumps / glides WITHOUT losing horizontal run!
      const dyUp = ptr.curY - ptr.jumpBaseY;
      if (ptr.jumpArmed && (dyUp < -26 || vy < -280)) {
        ptr.jumpArmed = false;
        ptr.hasJumped = true;
        markCoachAction('jump');
        keys.jumpQueued = true;
        keys.jumpHeld = true;
      } else if (dyUp >= -10) {
        // Lowering thumb back down re-arms jumping so player can leap repeatedly without lifting!
        ptr.jumpArmed = true;
        if (ptr.curY > ptr.jumpBaseY) ptr.jumpBaseY = ptr.curY;
      }

      // Optional crisp horizontal flick triggers Dash on dash heroes
      if (hero.ability === 'dash' && !ptr.dashFired && Math.abs(vx) > 780) {
        ptr.dashFired = true;
        keys.abilityQueued = true;
      }
    }
    syncPointers();
  });
  const endCanvasPtr = (e: PointerEvent) => {
    const ptr = activePointers.get(e.pointerId);
    if (!ptr) return;
    activePointers.delete(e.pointerId);
    const heldMs = performance.now() - ptr.downMs;
    // Quick single tap anywhere triggers an instant hop!
    if (!ptr.isSecondFinger && !ptr.hasJumped && heldMs < 220 && ptr.movedDist < 16) {
      markCoachAction('jump');
      keys.jumpQueued = true;
      keys.jumpHeld = true;
      if (tapJumpTimer) window.clearTimeout(tapJumpTimer);
      tapJumpTimer = window.setTimeout(() => {
        tapJumpTimer = 0;
        syncPointers();
      }, 140);
    }
    syncPointers();
  };
  canvas.addEventListener('pointerup', endCanvasPtr);
  canvas.addEventListener('pointercancel', endCanvasPtr);

  // Optional classic touch controls (off by default — toggle inside Settings)
  const bindHold = (id: string, onDown: () => void, onUp: () => void) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const down = (ev: Event) => { ev.preventDefault(); skipIntroCamera(); audio.unlock(); btn.classList.add('pressed'); onDown(); };
    const up = (ev: Event) => { ev.preventDefault(); btn.classList.remove('pressed'); onUp(); };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  };
  bindHold('touchLeft', () => { keys.left = true; }, () => { keys.left = false; });
  bindHold('touchRight', () => { keys.right = true; }, () => { keys.right = false; });
  bindHold('touchJump', () => { keys.jumpQueued = true; keys.jumpHeld = true; }, () => { keys.jumpHeld = false; });
  bindHold('touchAbility', () => {
    keys.abilityQueued = true;
    if (hero.ability === 'flutter') keys.jumpHeld = true;
  }, () => {
    if (hero.ability === 'flutter') keys.jumpHeld = false;
  });

  window.addEventListener('resize', resizeCanvas);
  const urlStage = Number(new URLSearchParams(window.location.search).get('stage'));
  const urlMode = new URLSearchParams(window.location.search).get('mode');
  const startIdx =
    urlMode === 'daily'
      ? getDailyWoodlandTrailStageIndex(new Date().toISOString().slice(0, 10))
      : Number.isFinite(urlStage) && urlStage >= 1 && urlStage <= WOODLAND_TRAIL_STAGES.length
        ? urlStage - 1
        : 0;
  syncMuteLabel();
  loadStage(startIdx, urlMode === 'daily' ? 'daily' : 'practice');
  if (attractMode) {
    skipIntroCamera();
  }
  window.addEventListener('gp:feed-engaged-change', (ev: Event) => {
    const engaged = Boolean((ev as CustomEvent<{ engaged?: boolean }>).detail?.engaged);
    if (engaged) {
      attractMode = false;
      keys.right = false;
      keys.left = false;
      keys.jumpHeld = false;
      keys.jumpQueued = false;
      loadStage(0, 'practice');
    } else if (isFeedAttractMode()) {
      attractMode = true;
      attractElapsed = 0;
      attractJumpCooldown = 0;
      attractJumpHoldTimer = 0;
      attractHopTimer = 0;
      loadStage(0, 'practice');
      skipIntroCamera();
    }
  });
  lastFrameMs = performance.now();
  requestAnimationFrame(tick);
}

init();
