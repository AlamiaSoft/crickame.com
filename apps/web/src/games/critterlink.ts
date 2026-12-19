import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  type CosmicSynthTrack,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_ISLANDS,
  computeCritterMood,
  computeCritterlinkPaths,
  computeCritterlinkScore,
  critterMoodToFrameIndex,
  getCritterPairForIsland,
  getCritterlinkBakedDistance,
  getCritterlinkBakedHint,
  getCritterlinkConnectors,
  getCritterlinkIslandName,
  getCritterlinkWorldForIndex,
  getDailyCritterlinkIslandIndex,
  type CritterMood,
  type CritterProfile,
  type CritterlinkIslandSpec,
  type CritterlinkStep,
  type CritterlinkTile,
  type CritterlinkWorldBiome,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { bindFullscreenButton } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

const SANCTUARY_STORAGE_KEY = 'gamepad_critterlink_sanctuary_v1';
const BACKDROP_URL = '/assets/critterlink/woodland-diorama-backdrop.jpg';

interface VisualCell {
  r: number;
  c: number;
  kind: CritterlinkTile['kind'];
  rot: number;
  visRot: number;
  locked: boolean;
  pulse: number;
  elev: number;
}

interface HistoryStep {
  r: number;
  c: number;
  prevRot: number;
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
  shape: 'petal' | 'heart' | 'spark';
}

interface PollenMote {
  x: number;
  y: number;
  r: number;
  speedX: number;
  speedY: number;
  phase: number;
}

interface SlicedSheet {
  frames: HTMLCanvasElement[];
  ready: boolean;
}

interface SanctuarySave {
  rescuedIds: string[];
  clearedIslands: number[];
}

function loadSanctuary(): SanctuarySave {
  try {
    const raw = window.localStorage.getItem(SANCTUARY_STORAGE_KEY);
    if (!raw) return { rescuedIds: [], clearedIslands: [] };
    const parsed = JSON.parse(raw) as Partial<SanctuarySave>;
    return {
      rescuedIds: Array.isArray(parsed.rescuedIds) ? parsed.rescuedIds.filter((s) => typeof s === 'string') : [],
      clearedIslands: Array.isArray(parsed.clearedIslands)
        ? parsed.clearedIslands.filter((n) => typeof n === 'number' && Number.isFinite(n))
        : [],
    };
  } catch {
    return { rescuedIds: [], clearedIslands: [] };
  }
}

function saveSanctuary(data: SanctuarySave): void {
  try {
    window.localStorage.setItem(SANCTUARY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

interface ComponentBox {
  x: number;
  y: number;
  w: number;
  h: number;
  area: number;
}

/**
 * Pure magenta #FF00FF chroma-key pass with smooth feathering & JPEG edge despill
 * so stylized 3D critters sit cleanly on sunlit woodland islands with zero pink halo.
 */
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
    if (magentaExcess > 22 && (nextA < 250 || (r > 160 && b > 140 && g < 118))) {
      const soften = Math.min(1, (magentaExcess - 22) / 108);
      const cap = Math.round(g + 16);
      data[idx] = Math.min(r, Math.round(r * (1 - soften * 0.76) + cap * (soften * 0.76)));
      data[idx + 2] = Math.min(b, Math.round(b * (1 - soften * 0.82) + cap * (soften * 0.82)));
      if (magentaExcess > 64 && r > 165 && b > 150 && g < 108) {
        nextA = Math.round(nextA * Math.max(0, 1 - (magentaExcess - 64) / 76));
      }
    }
    data[idx + 3] = nextA;
  }
}

function tightenRegion(
  data: Uint8ClampedArray,
  imgW: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  alphaMin: number,
): ComponentBox | null {
  let minX = x0 + w;
  let minY = y0 + h;
  let maxX = -1;
  let maxY = -1;
  let area = 0;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const a = data[(y * imgW + x) * 4 + 3] ?? 0;
      if (a >= alphaMin) {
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

  // Slice cleanly into 4 equal horizontal columns and tighten each frame's bounding box
  const boxes: ComponentBox[] = [];
  const colW = Math.floor(w / 4);
  for (let c = 0; c < 4; c++) {
    const startX = c * colW;
    const spanW = c === 3 ? w - startX : colW;
    const box = tightenRegion(imgData.data, w, startX, 0, spanW, h, 24);
    boxes.push(box ?? { x: startX, y: 0, w: spanW, h, area: spanW * h });
  }

  const maxDim = Math.max(
    96,
    ...boxes.map((b) => Math.max(b.w, b.h)),
  );
  const cellSize = Math.min(256, maxDim + 20);
  const scale = Math.min(1, (cellSize - 18) / Math.max(1, maxDim));

  const frames = boxes.slice(0, 4).map((box) => {
    const fc = document.createElement('canvas');
    fc.width = cellSize;
    fc.height = cellSize;
    const fctx = fc.getContext('2d');
    if (fctx) {
      const dw = box.w * scale;
      const dh = box.h * scale;
      const dx = (cellSize - dw) * 0.5;
      const dy = cellSize - dh - 8; // Bottom-center foot anchor so mood swaps never bounce awkwardly
      fctx.imageSmoothingEnabled = true;
      fctx.imageSmoothingQuality = 'high';
      fctx.drawImage(work, box.x, box.y, box.w, box.h, dx, dy, dw, dh);
    }
    return fc;
  });

  return { frames, ready: frames.length === 4 };
}

class CritterAudio {
  private ctx: AudioContext | null = null;
  muted = false;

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
    } catch {
      // Ignore audio block
    }
  }

  private tone(freq: number, dur = 0.12, vol = 0.06, delay = 0, type: OscillatorType = 'triangle'): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Ignore audio errors
    }
  }

  playTap(): void {
    this.tone(420, 0.075, 0.055, 0, 'triangle');
    this.tone(630, 0.06, 0.035, 0.02, 'sine');
  }

  playBloomChime(delta: number): void {
    if (this.muted) return;
    const notes = delta >= 4 ? [0, 2, 4, 7, 9] : [0, 2, 4, 7];
    adultSound.playMelodyPhrase(notes, 0.055);
  }

  playHint(): void {
    this.tone(587.33, 0.12, 0.05, 0, 'sine');
    this.tone(880, 0.18, 0.045, 0.07, 'sine');
  }

  playReunion(): void {
    if (this.muted) return;
    adultSound.playMelodyPhrase([0, 2, 4, 5, 7, 9, 12], 0.07);
    this.tone(523.25, 0.4, 0.045, 0.05, 'triangle');
    this.tone(659.25, 0.45, 0.04, 0.15, 'triangle');
    this.tone(783.99, 0.55, 0.045, 0.25, 'sine');
  }
}

const sfx = new CritterAudio();

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLElement;

const sheetCache = new Map<string, SlicedSheet>();
let backdropImg: HTMLImageElement | null = null;
let backdropReady = false;

function preloadAssets(): void {
  const bg = new Image();
  bg.onload = () => {
    backdropImg = bg;
    backdropReady = true;
  };
  bg.src = BACKDROP_URL;

  const uniqueUrls = Array.from(new Set(CRITTERLINK_CRITTERS.map((c) => c.sheetUrl)));
  for (const url of uniqueUrls) {
    if (sheetCache.has(url)) continue;
    sheetCache.set(url, { frames: [], ready: false });
    const img = new Image();
    img.onload = () => {
      sheetCache.set(url, sliceExpressionSheet(img));
    };
    img.src = url;
  }
}

interface State {
  islands: readonly CritterlinkIslandSpec[];
  islandIndex: number;
  mode: 'practice' | 'daily';
  size: number;
  source: { r: number; c: number; dir: number };
  relay: { r: number; c: number };
  par: number;
  solutionRots: number[][] | null;
  grid: VisualCell[][];
  energized: boolean[][];
  energizedCount: number;
  totalConduits: number;
  connectedToRelay: boolean;
  allConnected: boolean;
  moves: number;
  history: HistoryStep[];
  won: boolean;
  reunionProgress: number; // 0..1 during 0.85s celebration
  hintCell: { r: number; c: number; ttl: number } | null;
  hoverCell: { r: number; c: number } | null;
  waiting: CritterProfile;
  friend: CritterProfile;
  biome: CritterlinkWorldBiome;
  mood: CritterMood;
  lastMoodChangeAt: number;
  runStartedAtMs: number;
  sanctuary: SanctuarySave;
  board: { x: number; y: number; size: number; tile: number; gap: number };
  particles: Particle[];
  pollen: PollenMote[];
  celebrateRing: number;
}

const state: State = {
  islands: CRITTERLINK_ISLANDS,
  islandIndex: 0,
  mode: 'practice',
  size: 3,
  source: { r: 0, c: 0, dir: 3 },
  relay: { r: 2, c: 2 },
  par: 4,
  solutionRots: null,
  grid: [],
  energized: [],
  energizedCount: 0,
  totalConduits: 0,
  connectedToRelay: false,
  allConnected: false,
  moves: 0,
  history: [],
  won: false,
  reunionProgress: 0,
  hintCell: null,
  hoverCell: null,
  waiting: CRITTERLINK_CRITTERS[0]!,
  friend: CRITTERLINK_CRITTERS[1]!,
  biome: getCritterlinkWorldForIndex(0),
  mood: 'stranded',
  lastMoodChangeAt: 0,
  runStartedAtMs: Date.now(),
  sanctuary: loadSanctuary(),
  board: { x: 0, y: 0, size: 300, tile: 80, gap: 10 },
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

function initPollen(): void {
  state.pollen = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 97) % 1000 / 1000,
    y: (i * 53) % 1000 / 1000,
    r: 1.6 + (i % 4) * 0.9,
    speedX: 0.008 + (i % 5) * 0.003,
    speedY: -0.006 - (i % 3) * 0.003,
    phase: i * 1.13,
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

function computeFluxAndMood(): { deltaEnergized: number; isSolved: boolean } {
  const prevEnergized = state.energizedCount;
  const res = computeCritterlinkPaths(state.grid, state.source, state.relay);
  state.energized = res.energized;
  state.energizedCount = res.energizedCount;
  state.totalConduits = res.totalConduits;
  state.connectedToRelay = res.connectedToRelay;
  state.allConnected = res.allConduitsEnergized;

  const ratio = state.totalConduits > 0 ? state.energizedCount / state.totalConduits : 0;
  const nextMood = computeCritterMood(ratio, state.energizedCount > 0, res.isSolved);
  if (nextMood !== state.mood) {
    state.mood = nextMood;
    state.lastMoodChangeAt = animTime;
  }

  return {
    deltaEnergized: state.energizedCount - prevEnergized,
    isSolved: res.isSolved,
  };
}

function loadIsland(idx: number, mode: 'practice' | 'daily' = 'practice'): void {
  if (winModalTimer !== null) {
    window.clearTimeout(winModalTimer);
    winModalTimer = null;
  }
  const safeIdx = Math.max(0, Math.min(state.islands.length - 1, idx));
  const spec = state.islands[safeIdx]!;
  state.islandIndex = safeIdx;
  state.mode = mode;
  state.size = spec.size;
  state.source = { ...spec.source };
  state.relay = { ...spec.relay };
  state.solutionRots = spec.solutionRots ? spec.solutionRots.map((row) => [...row]) : null;
  state.par = spec.par;
  state.moves = 0;
  state.history = [];
  state.won = false;
  state.reunionProgress = 0;
  state.hintCell = null;
  state.celebrateRing = 0;
  state.particles = [];
  state.runStartedAtMs = Date.now();

  const pair = getCritterPairForIsland(spec.id);
  state.waiting = pair.waiting;
  state.friend = pair.friend;
  state.biome = getCritterlinkWorldForIndex(safeIdx);

  state.grid = spec.tiles.map((row, r) =>
    row.map((tile, c) => ({
      r,
      c,
      kind: tile.kind,
      rot: tile.rot,
      visRot: tile.rot * (Math.PI / 2),
      locked: tile.locked,
      pulse: 0,
      elev: 0,
    })),
  );

  if (state.solutionRots) {
    const bakedPar = getCritterlinkBakedDistance(state.grid, state.solutionRots);
    if (bakedPar > 0) state.par = bakedPar;
  }

  state.energizedCount = 0;
  state.mood = 'stranded';
  computeFluxAndMood();

  const winModal = document.getElementById('winModal');
  winModal?.classList.add('hidden');
  winModal?.classList.remove('flex');

  void startTrackedGameRun('critterlink', mode);
  resizeCanvas();
  updateHUD();
}

function updateHUD(): void {
  const spec = state.islands[state.islandIndex];
  if (!spec) return;
  const islandName = getCritterlinkIslandName(spec.id);
  const modePrefix = state.mode === 'daily' ? 'Daily • ' : '';
  const sub = document.getElementById('levelSubtitle');
  if (sub) sub.textContent = `${modePrefix}Island ${spec.id} • ${islandName} (${state.biome.name})`;

  const mv = document.getElementById('movesDisplay');
  if (mv) mv.textContent = String(state.moves);
  const par = document.getElementById('parDisplay');
  if (par) par.textContent = String(state.par);

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = state.history.length === 0 || state.won;

  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (sel && sel.value !== String(state.islandIndex)) {
    sel.value = String(state.islandIndex);
  }

  const sCount = document.getElementById('sanctuaryCount');
  if (sCount) sCount.textContent = `${state.sanctuary.rescuedIds.length}/${CRITTERLINK_CRITTERS.length}`;
}

function populateIslandSelect(): void {
  const sel = document.getElementById('islandSelect') as HTMLSelectElement | null;
  if (!sel) return;
  sel.innerHTML = '';
  for (let i = 0; i < state.islands.length; i++) {
    const spec = state.islands[i]!;
    const cleared = state.sanctuary.clearedIslands.includes(spec.id) ? ' ✓' : '';
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `${spec.id}. ${getCritterlinkIslandName(spec.id)} (${spec.size}×${spec.size})${cleared}`;
    if (i === state.islandIndex) opt.selected = true;
    sel.appendChild(opt);
  }
}

function spawnPetalBurst(gridR: number, gridC: number, colors: string[], count: number, hearts = false): void {
  const cx = state.board.x + gridC * (state.board.tile + state.board.gap) + state.board.tile * 0.5;
  const cy = state.board.y + gridR * (state.board.tile + state.board.gap) + state.board.tile * 0.5;
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = 48 + Math.random() * 140;
    state.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 36,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length]!,
      alpha: 1,
      decay: 0.65 + Math.random() * 0.45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 7,
      shape: hearts && i % 3 === 0 ? 'heart' : i % 2 === 0 ? 'petal' : 'spark',
    });
  }
}

function rotateTile(r: number, c: number): void {
  if (state.won) return;
  const cell = state.grid[r]?.[c];
  if (!cell || cell.locked || cell.kind === 'locked') return;

  sfx.unlock();
  sfx.playTap();
  state.history.push({ r, c, prevRot: cell.rot });
  cell.rot = (cell.rot + 1) % 4;
  cell.pulse = 1;
  cell.elev = 1;
  state.moves += 1;
  state.hintCell = null;

  const { deltaEnergized, isSolved } = computeFluxAndMood();

  if (isSolved) {
    state.won = true;
    state.reunionProgress = 0;
    state.celebrateRing = 1;
    sfx.playReunion();
    showToast('FRIENDS REUNITED! ♥');
    spawnPetalBurst(state.source.r, state.source.c, ['#FFD166', '#FF7E67', '#FFF7E8', '#52B788'], 20, true);
    spawnPetalBurst(state.relay.r, state.relay.c, ['#FFD166', '#FF7E67', '#B79CED', '#FFF7E8'], 28, true);

    const spec = state.islands[state.islandIndex]!;
    const elapsedSeconds = Math.max(1, Math.round((Date.now() - state.runStartedAtMs) / 1000));
    const score = computeCritterlinkScore(state.moves, state.par, elapsedSeconds);
    const utcDateKey = new Date().toISOString().slice(0, 10);

    const newlyRescued: string[] = [];
    for (const critter of [state.waiting, state.friend]) {
      if (!state.sanctuary.rescuedIds.includes(critter.id)) {
        state.sanctuary.rescuedIds.push(critter.id);
        newlyRescued.push(critter.name);
      }
    }
    if (!state.sanctuary.clearedIslands.includes(spec.id)) {
      state.sanctuary.clearedIslands.push(spec.id);
    }
    saveSanctuary(state.sanctuary);
    populateIslandSelect();

    void reportGameScore({
      gameId: 'critterlink',
      rawScore: score,
      won: true,
      mode: state.mode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `critterlink-${state.mode}-${utcDateKey}-i${spec.id}-${state.runStartedAtMs}`,
    });

    updateHUD();
    winModalTimer = window.setTimeout(() => showWinModal(score, newlyRescued), 850);
    return;
  }

  if (deltaEnergized >= 3) {
    sfx.playBloomChime(deltaEnergized);
    showToast(`+${deltaEnergized} BLOOM!`);
    spawnPetalBurst(r, c, [state.biome.pollenColor, '#FFF7E8', '#52B788', '#FF9E64'], 14, false);
  } else if (state.connectedToRelay && !state.allConnected) {
    const remaining = state.totalConduits - state.energizedCount;
    showToast(`${remaining} Island${remaining > 1 ? 's' : ''} Unlit`);
  }

  updateHUD();
}

function undoMove(): void {
  if (state.won || state.history.length === 0) return;
  const last = state.history.pop()!;
  const cell = state.grid[last.r]?.[last.c];
  if (cell) {
    cell.rot = last.prevRot;
    cell.pulse = 0.7;
  }
  state.moves = Math.max(0, state.moves - 1);
  state.hintCell = null;
  computeFluxAndMood();
  sfx.playTap();
  updateHUD();
}

function showHint(): void {
  if (state.won) return;
  // Strictly O(N²) zero-runtime-solver baked hint!
  const step: CritterlinkStep | null = state.solutionRots
    ? getCritterlinkBakedHint(state.grid, state.source, state.relay, state.solutionRots)
    : null;
  if (!step) {
    showToast('Try rotating an unlit tile!');
    return;
  }
  sfx.playHint();
  state.hintCell = { r: step.r, c: step.c, ttl: 2.6 };
  const cell = state.grid[step.r]?.[step.c];
  if (cell) {
    cell.pulse = 1;
    cell.elev = 0.9;
  }
  spawnPetalBurst(step.r, step.c, ['#FFD166', '#FFF7E8'], 8, false);
}

function drawCritterPreview(canvasEl: HTMLCanvasElement | null, critter: CritterProfile, frameIdx: 0 | 1 | 2 | 3): void {
  if (!canvasEl) return;
  const cctx = canvasEl.getContext('2d');
  if (!cctx) return;
  cctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  const sheet = sheetCache.get(critter.sheetUrl);
  const frame = sheet?.ready ? sheet.frames[frameIdx] : null;
  if (frame) {
    const pad = 6;
    const size = Math.min(canvasEl.width, canvasEl.height) - pad * 2;
    cctx.drawImage(frame, pad, pad, size, size);
  }
}

function showWinModal(score: number, newlyRescued: string[]): void {
  const spec = state.islands[state.islandIndex]!;
  const modal = document.getElementById('winModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const normalized = Math.min(1000, Math.round((score / 1800) * 1000));
  const stars =
    state.moves <= state.par ? 5 : state.moves <= state.par + 2 ? 4 : state.moves <= state.par + 5 ? 3 : 2;

  const title = document.getElementById('winTitle');
  if (title) title.textContent = `${state.waiting.name} & ${state.friend.name} Reunited!`;
  const sub = document.getElementById('winSubtitle');
  if (sub) sub.textContent = `Island ${spec.id} • ${getCritterlinkIslandName(spec.id)} (${state.biome.name})`;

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

  const mv = document.getElementById('winMoves');
  if (mv) mv.textContent = String(state.moves);
  const pr = document.getElementById('winPar');
  if (pr) pr.textContent = String(state.par);
  const sc = document.getElementById('winScore');
  if (sc) sc.textContent = String(normalized);

  drawCritterPreview(document.getElementById('winWaitingCanvas') as HTMLCanvasElement | null, state.waiting, 3);
  drawCritterPreview(document.getElementById('winFriendCanvas') as HTMLCanvasElement | null, state.friend, 3);
}

function openSanctuaryModal(): void {
  const modal = document.getElementById('sanctuaryModal');
  const grid = document.getElementById('sanctuaryGrid');
  const sub = document.getElementById('sanctuarySubtitle');
  if (!modal || !grid) return;

  if (sub) {
    sub.textContent = `${state.sanctuary.rescuedIds.length} of ${CRITTERLINK_CRITTERS.length} friends safe • ${state.sanctuary.clearedIslands.length}/${state.islands.length} islands bridged`;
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
    if (!unlocked) {
      cv.style.filter = 'grayscale(0.9) opacity(0.55)';
    }

    const name = document.createElement('div');
    name.className = 'cl-display text-sm font-extrabold text-[#2F4838]';
    name.textContent = unlocked ? critter.name : '???';

    const sp = document.createElement('div');
    sp.className = 'text-[10px] font-bold uppercase tracking-wider text-[#5C7A66]';
    sp.textContent = unlocked ? critter.species : 'Waiting on island';

    const trait = document.createElement('div');
    trait.className = 'text-[11px] text-[#4E6957] mt-1 leading-snug';
    trait.textContent = unlocked ? critter.trait : 'Complete an island reunion to unlock';

    card.append(cv, name, sp, trait);
    grid.appendChild(card);
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  cssW = Math.max(200, Math.floor(rect.width));
  cssH = Math.max(240, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const insets = getHudSafeInsets(true);
  const availW = cssW - insets.safeLeft - insets.safeRight;
  const availH = cssH - insets.safeTop - insets.safeBottom;

  // Reserve modest headroom for source/goal critter islands & thought bubbles
  const isNarrow = cssW < 560;
  const critterPad = isNarrow ? 54 : 68;
  const maxBoardW = Math.min(availW - critterPad * 1.4, 540);
  const maxBoardH = Math.min(availH - (isNarrow ? 48 : 36), 540);
  const boardSize = Math.max(168, Math.floor(Math.min(maxBoardW, maxBoardH)));

  const gap = Math.max(5, Math.min(11, Math.floor(boardSize * 0.022)));
  const tile = (boardSize - gap * (state.size - 1)) / state.size;
  const actualBoard = tile * state.size + gap * (state.size - 1);

  state.board = {
    x: Math.floor((cssW - actualBoard) * 0.5),
    y: Math.floor(insets.safeTop + (availH - actualBoard) * 0.5),
    size: actualBoard,
    tile,
    gap,
  };
}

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
    ctx.globalAlpha = 0.88;
    ctx.drawImage(backdropImg, (cssW - dw) * 0.5, (cssH - dh) * 0.5, dw, dh);
    ctx.restore();

    ctx.fillStyle = b.overlayTint;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  // Soft sunlit center glow behind the floating board so tiles read cleanly
  const glow = ctx.createRadialGradient(
    cssW * 0.5,
    state.board.y + state.board.size * 0.5,
    state.board.size * 0.12,
    cssW * 0.5,
    state.board.y + state.board.size * 0.5,
    state.board.size * 0.88,
  );
  glow.addColorStop(0, 'rgba(255, 250, 232, 0.56)');
  glow.addColorStop(1, 'rgba(255, 250, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, cssW, cssH);

  // Drifting golden pollen motes
  for (const m of state.pollen) {
    const px = ((m.x + animTime * m.speedX) % 1 + 1) % 1 * cssW;
    const py = ((m.y + animTime * m.speedY) % 1 + 1) % 1 * cssH;
    const alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(animTime * 1.9 + m.phase));
    ctx.fillStyle = b.pollenColor;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(px, py, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMushroomObstacle(x: number, y: number, tile: number): void {
  const cx = x + tile * 0.5;
  const cy = y + tile * 0.54;
  // Soft shadow on moss
  ctx.fillStyle = 'rgba(47, 72, 56, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + tile * 0.18, tile * 0.26, tile * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.fillStyle = '#FFF3DC';
  roundedRect(cx - tile * 0.11, cy - tile * 0.02, tile * 0.22, tile * 0.2, tile * 0.08);
  ctx.fill();

  // Toadstool cap
  ctx.fillStyle = '#E86F5A';
  ctx.beginPath();
  ctx.ellipse(cx, cy - tile * 0.02, tile * 0.26, tile * 0.17, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F79D8A';
  ctx.beginPath();
  ctx.ellipse(cx - tile * 0.05, cy - tile * 0.07, tile * 0.11, tile * 0.06, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Polka dots (separate paths so Canvas never draws connecting fill bridges)
  ctx.fillStyle = '#FFF7E8';
  for (const [dx, dy, dr] of [
    [-0.12, -0.06, 0.036],
    [0.05, -0.11, 0.038],
    [0.14, -0.05, 0.028],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx + tile * dx, cy + tile * dy, tile * dr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPathOnTile(
  cell: VisualCell,
  cx: number,
  cy: number,
  half: number,
  lit: boolean,
): void {
  const dirs = getCritterlinkConnectors(cell.kind, 0);
  if (dirs.length === 0) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(cell.visRot);

  const arm = half + 3;
  const baseW = Math.max(8, half * 0.44);
  const coreW = Math.max(4, half * 0.22);

  // Soft outer sunlit halo (no shadowBlur!)
  if (lit) {
    ctx.strokeStyle = state.biome.pathGlow;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = baseW + 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const d of dirs) {
      const ang = (d - 1) * (Math.PI / 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * arm, Math.sin(ang) * arm);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Wood / stone border edge
  ctx.strokeStyle = lit ? '#8B5A12' : '#7D7063';
  ctx.lineWidth = baseW + 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const d of dirs) {
    const ang = (d - 1) * (Math.PI / 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * arm, Math.sin(ang) * arm);
  }
  ctx.stroke();

  // Main stepping-stone path
  ctx.strokeStyle = lit ? state.biome.pathLit : state.biome.pathDry;
  ctx.lineWidth = baseW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const d of dirs) {
    const ang = (d - 1) * (Math.PI / 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * arm, Math.sin(ang) * arm);
  }
  ctx.stroke();

  // Center luminous stepping bead / pebble highlight
  ctx.strokeStyle = lit ? '#FFF7D6' : '#E2D8CE';
  ctx.lineWidth = coreW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const d of dirs) {
    const ang = (d - 1) * (Math.PI / 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * (arm * 0.88), Math.sin(ang) * (arm * 0.88));
  }
  ctx.stroke();

  // Traveling sunlit petal/firefly pulse when energized
  if (lit) {
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i]!;
      const ang = (d - 1) * (Math.PI / 2);
      const t = (animTime * 1.15 + i * 0.37 + cell.r * 0.21 + cell.c * 0.13) % 1;
      const px = Math.cos(ang) * (arm * t);
      const py = Math.sin(ang) * (arm * t);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.9;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.2, half * 0.085), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Center stepping stone cap
  ctx.fillStyle = lit ? '#FFF3C4' : '#D4C8BC';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(4, half * 0.18), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSpeechBubble(x: number, y: number, mood: CritterMood): void {
  const glyph = mood === 'celebrating' ? '♥' : mood === 'excited' ? '!' : mood === 'hopeful' ? '♪' : '?';
  const color = mood === 'celebrating' ? '#FF5C77' : mood === 'excited' ? '#F59E0B' : mood === 'hopeful' ? '#3B9A6E' : '#6A7B70';
  const bob = Math.sin(animTime * 3.8) * 2.5;
  const bx = x;
  const by = y + bob;

  ctx.save();
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = 'rgba(124, 179, 122, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, bx, by + 0.5);
  ctx.restore();
}

function drawCritterAt(
  critter: CritterProfile,
  x: number,
  y: number,
  spriteSize: number,
  mood: CritterMood,
  isSource: boolean,
): void {
  // Floating mini woodland perch
  ctx.fillStyle = 'rgba(47, 72, 56, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + spriteSize * 0.36, spriteSize * 0.42, spriteSize * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  const perchColor = isSource ? '#A9DFBF' : '#FFE394';
  const perchEdge = isSource ? '#529A6E' : '#C98A23';
  ctx.fillStyle = perchEdge;
  ctx.beginPath();
  ctx.ellipse(x, y + spriteSize * 0.31, spriteSize * 0.4, spriteSize * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = perchColor;
  ctx.beginPath();
  ctx.ellipse(x, y + spriteSize * 0.25, spriteSize * 0.4, spriteSize * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  const sheet = sheetCache.get(critter.sheetUrl);
  const frameIdx = critterMoodToFrameIndex(mood);
  const frame = sheet?.ready ? sheet.frames[frameIdx] : null;

  const happyBounce =
    mood === 'celebrating'
      ? Math.abs(Math.sin(animTime * 9)) * -14
      : mood === 'excited'
        ? Math.abs(Math.sin(animTime * 6)) * -6
        : Math.sin(animTime * 2.5 + (isSource ? 0 : 1.5)) * 2.5;
  const breath = 1 + Math.sin(animTime * 3.1 + (isSource ? 0 : 1.8)) * 0.035;
  const squashX = 1 / Math.sqrt(breath);

  ctx.save();
  ctx.translate(x, y + spriteSize * 0.26 + happyBounce);
  ctx.scale(squashX, breath);
  if (frame) {
    ctx.drawImage(frame, -spriteSize * 0.5, -spriteSize * 0.92, spriteSize, spriteSize);
  } else {
    // Fallback cozy circle silhouette while JPEG decodes
    ctx.fillStyle = critter.accentHex;
    ctx.beginPath();
    ctx.arc(0, -spriteSize * 0.35, spriteSize * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawSpeechBubble(x + spriteSize * 0.28, y - spriteSize * 0.52 + happyBounce, mood);
}

function drawHeartShape(x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.35);
  ctx.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.55, y - r, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.55, y - r, x + r, y - r * 0.4, x, y + r * 0.35);
  ctx.closePath();
}

function drawBoardAndCritters(): void {
  const { x: bx, y: by, size: bsize, tile, gap } = state.board;
  const step = tile + gap;
  const radius = Math.max(10, tile * 0.2);

  // Soft diorama base tray shadow & mossy wooden frame
  const pad = Math.max(10, tile * 0.14);
  roundedRect(bx - pad, by - pad + 10, bsize + pad * 2, bsize + pad * 2, radius + 10);
  ctx.fillStyle = 'rgba(47, 72, 56, 0.22)';
  ctx.fill();

  roundedRect(bx - pad, by - pad + 5, bsize + pad * 2, bsize + pad * 2, radius + 10);
  ctx.fillStyle = '#6C9B68';
  ctx.fill();

  roundedRect(bx - pad, by - pad, bsize + pad * 2, bsize + pad * 2, radius + 10);
  ctx.fillStyle = 'rgba(244, 250, 236, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(124, 179, 122, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Celebration expanding sunlit ring
  if (state.celebrateRing > 0) {
    const prog = 1 - state.celebrateRing;
    ctx.save();
    ctx.strokeStyle = '#FFD166';
    ctx.globalAlpha = state.celebrateRing * 0.8;
    ctx.lineWidth = 8 * state.celebrateRing + 2;
    ctx.beginPath();
    ctx.arc(bx + bsize * 0.5, by + bsize * 0.5, bsize * 0.25 + prog * bsize * 0.58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Tiles
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      const cell = state.grid[r]![c]!;
      const tx = bx + c * step;
      const ty = by + r * step - cell.elev * 4;
      const lit = state.energized[r]?.[c] ?? false;
      const isHint = state.hintCell?.r === r && state.hintCell?.c === c;
      const isHover = state.hoverCell?.r === r && state.hoverCell?.c === c && !cell.locked && !state.won;

      // Floating island side bevel
      roundedRect(tx, ty + 6, tile, tile, radius);
      ctx.fillStyle = lit ? '#84B86E' : state.biome.islandSide;
      ctx.fill();

      // Mossy top face
      roundedRect(tx, ty, tile, tile, radius);
      ctx.fillStyle = lit ? state.biome.islandConnectedTop : state.biome.islandTop;
      ctx.fill();

      // Inner sunlit rim highlight
      ctx.strokeStyle = isHint
        ? '#F59E0B'
        : isHover
          ? '#FF9E64'
          : lit
            ? '#B6E099'
            : 'rgba(124, 179, 122, 0.35)';
      ctx.lineWidth = isHint ? 3.5 : isHover ? 2.5 : 1.5;
      ctx.stroke();

      // Subtle grass corner tufts on mossy islands
      ctx.fillStyle = lit ? '#9CD381' : '#A9CDA4';
      ctx.beginPath();
      ctx.arc(tx + 9, ty + 9, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx + tile - 10, ty + tile - 10, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (cell.kind === 'locked') {
        drawMushroomObstacle(tx, ty, tile);
      } else {
        drawPathOnTile(cell, tx + tile * 0.5, ty + tile * 0.5, tile * 0.5, lit);
      }

      // Source & Goal corner pin badges on board tiles
      if (r === state.source.r && c === state.source.c) {
        ctx.fillStyle = '#52B788';
        ctx.beginPath();
        ctx.arc(tx + 12, ty + 12, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (r === state.relay.r && c === state.relay.c) {
        ctx.fillStyle = state.connectedToRelay ? '#FFD166' : '#F5B73B';
        ctx.beginPath();
        ctx.arc(tx + tile - 12, ty + tile - 12, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFDF8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Gentle animated pulse ring on hinted tile
      if (isHint) {
        const pulse = 0.5 + 0.5 * Math.sin(animTime * 8);
        ctx.save();
        ctx.strokeStyle = '#FFD166';
        ctx.globalAlpha = 0.45 + 0.5 * pulse;
        ctx.lineWidth = 3;
        roundedRect(tx - 3, ty - 3, tile + 6, tile + 6, radius + 3);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Living Stranded Critters perched outside Source & Goal edges
  const spriteSize = Math.max(54, Math.min(92, tile * 0.96));
  const srcY = by + state.source.r * step + tile * 0.5;
  const relY = by + state.relay.r * step + tile * 0.5;

  const isNarrow = cssW < 560;
  const waitBaseX = isNarrow
    ? Math.max(spriteSize * 0.52, bx - pad * 0.35)
    : Math.max(spriteSize * 0.65, bx - pad - spriteSize * 0.56);
  const waitBaseY = Math.max(108, Math.min(cssH - 125, srcY));

  const friendBaseX = isNarrow
    ? Math.min(cssW - spriteSize * 0.52, bx + bsize + pad * 0.35)
    : Math.min(cssW - spriteSize * 0.65, bx + bsize + pad + spriteSize * 0.56);
  const friendBaseY = Math.max(108, Math.min(cssH - 125, relY));

  // Reunion glide toward center when solved!
  const meetT = state.won ? Math.min(1, state.reunionProgress) : 0;
  const ease = 1 - Math.pow(1 - meetT, 3);
  const midX = bx + bsize * 0.5;
  const midY = by + bsize * 0.5 + 8;

  const wDrawX = waitBaseX + (midX - spriteSize * 0.34 - waitBaseX) * ease;
  const wDrawY = waitBaseY + (midY - waitBaseY) * ease;
  const fDrawX = friendBaseX + (midX + spriteSize * 0.34 - friendBaseX) * ease;
  const fDrawY = friendBaseY + (midY - friendBaseY) * ease;

  drawCritterAt(state.waiting, wDrawX, wDrawY, spriteSize, state.mood, true);
  drawCritterAt(state.friend, fDrawX, fDrawY, spriteSize, state.mood, false);

  // Subtle floating particles (petals, hearts, sparks)
  for (const p of state.particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    if (p.shape === 'heart') {
      drawHeartShape(0, 0, p.size);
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
}

function tick(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += dt;

  // Smooth rotational interpolation (shortest angle forward)
  for (const row of state.grid) {
    for (const cell of row) {
      const target = cell.rot * (Math.PI / 2);
      let diff = target - cell.visRot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cell.visRot += diff * Math.min(1, dt * 16);
      cell.elev = Math.max(0, cell.elev - dt * 5.2);
      cell.pulse = Math.max(0, cell.pulse - dt * 2.4);
    }
  }

  if (state.hintCell) {
    state.hintCell.ttl -= dt;
    if (state.hintCell.ttl <= 0) state.hintCell = null;
  }

  if (state.won && state.reunionProgress < 1) {
    state.reunionProgress = Math.min(1, state.reunionProgress + dt / 0.78);
  }
  if (state.celebrateRing > 0) {
    state.celebrateRing = Math.max(0, state.celebrateRing - dt * 1.15);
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

  drawBackdrop();
  drawBoardAndCritters();
  requestAnimationFrame(tick);
}

function hitTestTile(clientX: number, clientY: number): { r: number; c: number } | null {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const { x: bx, y: by, tile, gap } = state.board;
  const step = tile + gap;
  const c = Math.floor((x - bx) / step);
  const r = Math.floor((y - by) / step);
  if (r < 0 || c < 0 || r >= state.size || c >= state.size) return null;
  const localX = x - (bx + c * step);
  const localY = y - (by + r * step);
  if (localX > tile || localY > tile) return null;
  return { r, c };
}

function bindEvents(): void {
  canvas.addEventListener('pointermove', (e) => {
    state.hoverCell = hitTestTile(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', () => {
    state.hoverCell = null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const hit = hitTestTile(e.clientX, e.clientY);
    if (hit) rotateTile(hit.r, hit.c);
  });

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);
  document.getElementById('hintBtn')?.addEventListener('click', showHint);
  document.getElementById('resetBtn')?.addEventListener('click', () => loadIsland(state.islandIndex, state.mode));
  document.getElementById('dailyBtn')?.addEventListener('click', () => {
    const dailyIdx = getDailyCritterlinkIslandIndex(new Date().toISOString().slice(0, 10));
    loadIsland(dailyIdx, 'daily');
  });
  document.getElementById('islandSelect')?.addEventListener('change', (e) => {
    const val = Number((e.target as HTMLSelectElement).value);
    if (Number.isFinite(val)) loadIsland(val, 'practice');
  });

  document.getElementById('sanctuaryBtn')?.addEventListener('click', openSanctuaryModal);
  document.getElementById('openSanctuaryFromWinBtn')?.addEventListener('click', () => {
    document.getElementById('winModal')?.classList.add('hidden');
    document.getElementById('winModal')?.classList.remove('flex');
    openSanctuaryModal();
  });
  document.getElementById('closeSanctuaryBtn')?.addEventListener('click', () => {
    document.getElementById('sanctuaryModal')?.classList.add('hidden');
    document.getElementById('sanctuaryModal')?.classList.remove('flex');
  });

  document.getElementById('nextIslandBtn')?.addEventListener('click', () => {
    loadIsland((state.islandIndex + 1) % state.islands.length, 'practice');
  });
  document.getElementById('replayBtn')?.addEventListener('click', () => {
    loadIsland(state.islandIndex, state.mode);
  });
  document.getElementById('shareBtn')?.addEventListener('click', () => {
    const spec = state.islands[state.islandIndex]!;
    const txt = `Critterlink Island #${spec.id} (${getCritterlinkIslandName(spec.id)}) — Reunited ${state.waiting.name} & ${state.friend.name} in ${state.moves}/${state.par} moves! https://play.gamepad.win/puzzles/critterlink`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(txt).then(() => showToast('Reunion link copied!'));
    } else {
      showToast('Share ready!');
    }
  });

  const trackSelect = document.getElementById('trackSelect') as HTMLSelectElement | null;
  if (trackSelect) {
    trackSelect.innerHTML = '';
    for (const tr of COSMIC_TRACK_PLAYLIST) {
      const opt = document.createElement('option');
      opt.value = tr.id;
      opt.textContent = tr.name;
      if (tr.id === cosmicPlaylist.getCurrentTrackId()) opt.selected = true;
      trackSelect.appendChild(opt);
    }
    trackSelect.addEventListener('change', () => {
      cosmicPlaylist.setTrack(trackSelect.value as CosmicSynthTrack['id']);
      if (!sfx.muted) cosmicPlaylist.start();
    });
  }

  const muteBtn = document.getElementById('muteBtn');
  const muteLabel = document.getElementById('muteLabel');
  muteBtn?.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    if (muteLabel) muteLabel.textContent = sfx.muted ? 'Sound Off' : 'Sound On';
    if (sfx.muted) cosmicPlaylist.stop();
    else cosmicPlaylist.start();
  });

  window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
    cosmicPlaylist.syncWithAudioSettings();
  });

  window.addEventListener('resize', resizeCanvas);
  bindFullscreenButton(document.getElementById('fullscreenBtn') as HTMLButtonElement | null);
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
    secondaryMetric: { label: 'Par', selector: '#parDisplay' },
    hideLegacySelectors: ['#clLegacyControls'],
    menuSelectors: ['#dailyBtn', '#islandSelect', '#sanctuaryBtn', '#resetBtn', '#fullscreenBtn'],
    settingsSelectors: ['#trackSelect', '#muteBtn'],
    toolSelectors: ['#undoBtn', '#hintBtn'],
    statusSelector: '#levelSubtitle',
    stageSelector: '#canvasWrapper',
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'daily') {
    const dailyIdx = getDailyCritterlinkIslandIndex(new Date().toISOString().slice(0, 10));
    loadIsland(dailyIdx, 'daily');
  } else {
    const rawIsland = Number(params.get('island'));
    const startIdx = Number.isFinite(rawIsland) && rawIsland >= 1 ? rawIsland - 1 : 0;
    loadIsland(startIdx, 'practice');
  }

  // Re-run safe viewport sizing after HUD v2 sets `data-hud-v2="active"`
  window.setTimeout(resizeCanvas, 20);
  lastFrameMs = performance.now();
  requestAnimationFrame(tick);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
