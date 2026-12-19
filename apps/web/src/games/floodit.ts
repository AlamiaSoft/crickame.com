import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  type CosmicSynthTrack,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'floodit',
      backHref: '/puzzles',
      primaryMetric: { label: 'Moves', selector: '#movesDisplay' },
      menuSelectors: ['#replaySameBtn', '#newBoardBtn', '#fullscreenBtn', '#tierPills'],
      settingsSelectors: ['#trackSelect', '#musicBtn', '#muteBtn', '#patternBtn'],
      toolSelectors: ['#undoBtn', '#hintBtn'],
      statusSelector: '#statusBadge',
      stageSelector: '#canvasWrapper',
    });
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(mountHud, 0));
  } else {
    setTimeout(mountHud, 0);
  }
}
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveWorldSpecOverride,
} from '../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../services/world-backdrop-2d';

let studioWorldOverride = resolveWorldSpecOverride(null);
if (typeof window !== 'undefined') {
  const applyFloodStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/puzzles/floodit');
    }
  };
  applyFloodStudio(hydrateActiveStudioProject('floodit', applyFloodStudio));
}

type ShapeKind = 'diamond' | 'circle' | 'triangle' | 'star' | 'square' | 'plus';

interface SpectrumSwatch {
  id: number;
  name: string;
  emoji: string;
  shape: ShapeKind;
  topLight: string;
  top: string;
  skirtTop: string;
  skirtBot: string;
  glow: string;
}

interface TierConfig {
  id: number;
  label: string;
  name: string;
  size: number;
  colors: number;
  maxMoves: number;
  daily: boolean;
}

interface FloodCell {
  r: number;
  c: number;
  color: number;
  prevColor: number;
  morph: number;
  waveDelay: number;
  inTerritory: boolean;
  elev: number;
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

class FloodAudio {
  private ctx: AudioContext | null = null;
  muted = false;
  musicOn = false;

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore blocked audio context
    }
  }

  private tone(freq: number, type: OscillatorType = 'sine', duration = 0.14, volume = 0.085, delay = 0): void {
    if (this.muted || adultSound.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Non-fatal
    }
  }

  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicOn && !adultSound.isMuted()) {
      this.unlock();
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
    return this.musicOn;
  }

  playSelect(): void {
    this.tone(540, 'sine', 0.08, 0.065, 0);
  }

  playFlood(gainedCount: number, streak = 1): void {
    const pitchLift = Math.min(180, (streak - 1) * 35);
    if (gainedCount >= 6) {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((f, idx) => {
        this.tone(f + pitchLift, 'sine', 0.18, 0.085, idx * 0.03);
      });
    } else if (gainedCount >= 1) {
      this.tone(420 + gainedCount * 24 + pitchLift, 'sine', 0.15, 0.085, 0);
      this.tone(630 + gainedCount * 24 + pitchLift, 'triangle', 0.18, 0.07, 0.038);
    } else {
      this.tone(295, 'sine', 0.12, 0.065, 0);
      this.tone(262, 'sine', 0.14, 0.055, 0.045);
    }
  }

  playBlocked(): void {
    this.tone(160, 'sawtooth', 0.1, 0.065, 0);
    this.tone(122, 'triangle', 0.12, 0.07, 0.04);
  }

  playHint(): void {
    this.tone(587.33, 'sine', 0.18, 0.08, 0);
    this.tone(880, 'triangle', 0.24, 0.08, 0.08);
  }

  playFail(): void {
    this.tone(220, 'sawtooth', 0.24, 0.085, 0);
    this.tone(164.81, 'triangle', 0.32, 0.095, 0.09);
  }

  playWin(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, idx) => {
      this.tone(f, 'triangle', 0.34, 0.1, idx * 0.075);
    });
  }
}

const sfx = new FloodAudio();

function hapticPulse(pattern: number | number[] = 12): void {
  try {
    if (navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration denial
  }
}

const SPECTRUM: readonly SpectrumSwatch[] = [
  {
    id: 0,
    name: 'Electric Cyan',
    emoji: '🟦',
    shape: 'diamond',
    topLight: '#7ceeff',
    top: '#2BE4FF',
    skirtTop: '#0284c7',
    skirtBot: '#0c4a6e',
    glow: 'rgba(43, 228, 255, 0.5)',
  },
  {
    id: 1,
    name: 'Royal Cobalt',
    emoji: '🔷',
    shape: 'circle',
    topLight: '#8bb0ff',
    top: '#3B82F6',
    skirtTop: '#1D6EFF',
    skirtBot: '#172554',
    glow: 'rgba(59, 130, 246, 0.45)',
  },
  {
    id: 2,
    name: 'Cosmic Violet',
    emoji: '🟪',
    shape: 'triangle',
    topLight: '#e88cff',
    top: '#B24BF3',
    skirtTop: '#7e22ce',
    skirtBot: '#3b0764',
    glow: 'rgba(178, 75, 243, 0.48)',
  },
  {
    id: 3,
    name: 'Solar Amber',
    emoji: '🟨',
    shape: 'star',
    topLight: '#ffe074',
    top: '#FFB81C',
    skirtTop: '#d97706',
    skirtBot: '#78350f',
    glow: 'rgba(255, 184, 28, 0.48)',
  },
  {
    id: 4,
    name: 'Nebula Emerald',
    emoji: '🟩',
    shape: 'square',
    topLight: '#6ee7b7',
    top: '#10B981',
    skirtTop: '#047857',
    skirtBot: '#064e3b',
    glow: 'rgba(16, 185, 129, 0.45)',
  },
  {
    id: 5,
    name: 'Plasma Rose',
    emoji: '🟥',
    shape: 'plus',
    topLight: '#fda4af',
    top: '#F43F5E',
    skirtTop: '#be123c',
    skirtBot: '#4c0519',
    glow: 'rgba(244, 63, 94, 0.48)',
  },
];

const TIERS: readonly TierConfig[] = [
  { id: 0, label: '8×8', name: 'Prism Pool', size: 8, colors: 5, maxMoves: 15, daily: false },
  { id: 1, label: '10×10', name: 'Chroma Core', size: 10, colors: 6, maxMoves: 20, daily: false },
  { id: 2, label: '12×12', name: 'Nova Cascade', size: 12, colors: 6, maxMoves: 24, daily: false },
  { id: 3, label: 'Daily', name: 'Daily Spectrum', size: 10, colors: 6, maxMoves: 19, daily: true },
];

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTodaySeedKey(): string {
  const isoDay = new Date().toISOString().slice(0, 10);
  return `FLOODIT-${isoDay}`;
}

function getTerritoryMask(colorMatrix: number[][]): {
  inTerritory: boolean[][];
  distMap: number[][];
  count: number;
  total: number;
} {
  const N = colorMatrix.length;
  const inTerritory = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const distMap = Array.from({ length: N }, () => Array<number>(N).fill(-1));
  const targetColor = colorMatrix[0]?.[0] ?? 0;

  const queue: { r: number; c: number; dist: number }[] = [{ r: 0, c: 0, dist: 0 }];
  if (inTerritory[0] && distMap[0]) {
    inTerritory[0][0] = true;
    distMap[0][0] = 0;
  }
  let count = 0;

  const dirs: [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (!curr) break;
    count++;
    for (const [dr, dc] of dirs) {
      const nr = curr.r + dr;
      const nc = curr.c + dc;
      const tRow = inTerritory[nr];
      const cRow = colorMatrix[nr];
      const dRow = distMap[nr];
      if (nr >= 0 && nr < N && nc >= 0 && nc < N && tRow && !tRow[nc] && cRow && dRow) {
        if (cRow[nc] === targetColor) {
          tRow[nc] = true;
          dRow[nc] = curr.dist + 1;
          queue.push({ r: nr, c: nc, dist: curr.dist + 1 });
        }
      }
    }
  }

  return { inTerritory, distMap, count, total: N * N };
}

function simulateFloodMatrix(matrix: number[][], newColor: number): number[][] {
  const N = matrix.length;
  const copy = matrix.map((row) => row.slice());
  const { inTerritory } = getTerritoryMask(copy);
  for (let r = 0; r < N; r++) {
    const tRow = inTerritory[r];
    const cRow = copy[r];
    if (!tRow || !cRow) continue;
    for (let c = 0; c < N; c++) {
      if (tRow[c]) {
        cRow[c] = newColor;
      }
    }
  }
  return copy;
}

function evaluateBestColorMove(matrix: number[][], numColors: number): { color: number; gain: number } {
  const currentColor = matrix[0]?.[0] ?? 0;
  const baseMask = getTerritoryMask(matrix);
  let bestColor = -1;
  let bestScore = -1;

  for (let c1 = 0; c1 < numColors; c1++) {
    if (c1 === currentColor) continue;
    const next1 = simulateFloodMatrix(matrix, c1);
    const mask1 = getTerritoryMask(next1);
    const gain1 = mask1.count - baseMask.count;

    if (mask1.count === mask1.total) {
      return { color: c1, gain: gain1 };
    }

    let bestGain2 = 0;
    for (let c2 = 0; c2 < numColors; c2++) {
      if (c2 === c1) continue;
      const next2 = simulateFloodMatrix(next1, c2);
      const mask2 = getTerritoryMask(next2);
      const gain2 = mask2.count - mask1.count;
      if (gain2 > bestGain2) bestGain2 = gain2;
    }

    const totalScore = gain1 * 1.45 + bestGain2;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestColor = c1;
    }
  }

  if (bestColor === -1) {
    bestColor = (currentColor + 1) % numColors;
  }
  const preview = simulateFloodMatrix(matrix, bestColor);
  const previewMask = getTerritoryMask(preview);
  return { color: bestColor, gain: previewMask.count - baseMask.count };
}

function solveFullGreedy(initialMatrix: number[][], numColors: number, limit: number): number {
  let sim = initialMatrix.map((row) => row.slice());
  let steps = 0;
  while (steps <= limit + 2) {
    const mask = getTerritoryMask(sim);
    if (mask.count === mask.total) return steps;
    const move = evaluateBestColorMove(sim, numColors);
    sim = simulateFloodMatrix(sim, move.color);
    steps++;
  }
  return Infinity;
}

function generateVerifiedMatrix(
  size: number,
  numColors: number,
  maxMoves: number,
  rngFn: () => number = Math.random,
): number[][] {
  for (let attempt = 0; attempt < 30; attempt++) {
    const mat = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => Math.floor(rngFn() * numColors)),
    );
    const initMask = getTerritoryMask(mat);
    if (initMask.count > size * 1.6) continue;

    const needed = solveFullGreedy(mat, numColors, maxMoves);
    if (needed <= maxMoves) {
      return mat;
    }
  }
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => Math.floor(((r + c) * 0.65 + rngFn() * numColors) % numColors)),
  );
}

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const state = {
  tierIndex: 3, // Launch on Daily Spectrum by default
  completedTiers: new Set<number>(),
  gridSize: 10,
  numColors: 6,
  maxMoves: 19,
  initialMatrix: [] as number[][],
  grid: [] as FloodCell[][],
  territoryCount: 1,
  totalCells: 100,
  moves: 0,
  runStartedAtMs: Date.now(),
  moveLog: [] as number[],
  surgeStreak: 0,
  history: [] as number[][][],
  won: false,
  failed: false,
  patternAssist: false,
  hoveredCell: null as { r: number; c: number } | null,
  hintColor: null as number | null,
  prismFX: {
    auroraPhase: 0,
    flashType: null as 'optimal' | 'suboptimal' | 'blocked' | 'win' | null,
    flashTimer: 0,
    flashDuration: 0.5,
    shakeTimer: 0,
    shakeMagnitude: 0,
    waveSquares: [] as { progress: number; color: string }[],
    spark: null as { r: number; c: number; timer: number } | null,
    colorRatios: [0.2, 0.2, 0.2, 0.2, 0.2, 0] as number[],
  },
  feedbackTimer: null as ReturnType<typeof setTimeout> | null,
  toastTimer: null as ReturnType<typeof setTimeout> | null,
  particles: [] as Particle[],
  time: 0,
};

const boardGeo = {
  originX: 0,
  originY: 0,
  cellSize: 48,
  gap: 5,
  boardPx: 420,
};

function showToast(msg: string): void {
  const toast = document.getElementById('toastBanner');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2000);
}

function drawShapeGlyph(cx: number, cy: number, r: number, shape: ShapeKind, color = 'rgba(255,255,255,0.88)'): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.6, r * 0.22);
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - r * 0.78);
    ctx.lineTo(cx + r * 0.78, cy);
    ctx.lineTo(cx, cy + r * 0.78);
    ctx.lineTo(cx - r * 0.78, cy);
    ctx.closePath();
    ctx.stroke();
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, cy - r * 0.75);
    ctx.lineTo(cx + r * 0.75, cy + r * 0.6);
    ctx.lineTo(cx - r * 0.75, cy + r * 0.6);
    ctx.closePath();
    ctx.stroke();
  } else if (shape === 'square') {
    ctx.rect(cx - r * 0.58, cy - r * 0.58, r * 1.16, r * 1.16);
    ctx.stroke();
  } else if (shape === 'plus') {
    ctx.moveTo(cx, cy - r * 0.72);
    ctx.lineTo(cx, cy + r * 0.72);
    ctx.moveTo(cx - r * 0.72, cy);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.stroke();
  } else {
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r * 0.8 : r * 0.32;
      const ang = (i * Math.PI) / 4;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderTierPills(): void {
  const container = document.getElementById('tierPills');
  if (!container) return;
  container.innerHTML = '';
  TIERS.forEach((tier, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = idx === state.tierIndex;
    const done = state.completedTiers.has(idx);
    btn.className = `btn-pill px-2.5 h-8 rounded-xl text-xs font-extrabold flex items-center justify-center border cursor-pointer ${
      active
        ? tier.daily
          ? 'bg-gradient-to-br from-[#FFB81C] to-[#F43F5E] text-slate-950 border-amber-200 shadow-md shadow-amber-500/30'
          : 'bg-gradient-to-br from-[#2BE4FF] to-[#1D6EFF] text-slate-950 border-cyan-200 shadow-md shadow-cyan-500/30'
        : done
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
        : 'bg-slate-900/80 text-slate-300 border-slate-700/70 hover:border-slate-500'
    }`;
    btn.textContent = tier.label;
    btn.title = `${tier.name} (${tier.size}×${tier.size}, ${tier.maxMoves} Moves)`;
    btn.addEventListener('click', () => {
      sfx.playSelect();
      startTier(idx, true);
    });
    container.appendChild(btn);
  });
}

function renderPaletteDock(): void {
  const dock = document.getElementById('paletteDock');
  if (!dock) return;
  dock.innerHTML = '';
  const activeTerritoryColor = state.grid[0]?.[0]?.color ?? 0;
  const shapeLabels: Record<ShapeKind, string> = {
    diamond: '◆',
    circle: '●',
    triangle: '▲',
    star: '★',
    square: '■',
    plus: '✚',
  };

  for (let i = 0; i < state.numColors; i++) {
    const swatch = SPECTRUM[i];
    if (!swatch) continue;
    const isCurrent = i === activeTerritoryColor;
    const isHinted = state.hintColor === i && !state.won && !state.failed;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = state.won || state.failed;
    btn.setAttribute('aria-label', swatch.name);
    btn.title = isCurrent ? `${swatch.name} (Current Territory)` : `Flood with ${swatch.name}`;

    btn.className = `swatch-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center border-2 cursor-pointer ${
      isCurrent ? 'active-swatch border-white/40' : isHinted ? 'border-[#FFB81C] scale-110' : 'border-white/25'
    }`;
    btn.style.background = `linear-gradient(145deg, ${swatch.topLight} 0%, ${swatch.top} 55%, ${swatch.skirtTop} 100%)`;
    btn.style.boxShadow = isCurrent
      ? 'none'
      : isHinted
      ? `0 0 20px #FFB81C, 0 6px 16px ${swatch.glow}`
      : `0 6px 16px ${swatch.glow}`;

    if (isCurrent) {
      btn.innerHTML = `<span class="w-2.5 h-2.5 rounded-full bg-white shadow"></span>`;
    } else if (isHinted) {
      btn.innerHTML = `<span class="w-3 h-3 rounded-full bg-white animate-ping"></span>`;
    } else if (state.patternAssist) {
      btn.innerHTML = `<span class="text-white font-black text-base drop-shadow">${shapeLabels[swatch.shape]}</span>`;
    } else {
      btn.innerHTML = `<span class="w-2 h-2 rounded-full bg-white/45"></span>`;
    }

    btn.addEventListener('click', () => {
      sfx.unlock();
      cosmicPlaylist.resumeIfEnabled();
      applyFloodColor(i);
    });

    dock.appendChild(btn);
  }
}

function recomputeColorRatios(): void {
  const counts = [0, 0, 0, 0, 0, 0];
  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const col = row[c]?.color ?? 0;
      counts[col] = (counts[col] ?? 0) + 1;
    }
  }
  const total = Math.max(1, state.totalCells);
  state.prismFX.colorRatios = counts.map((cnt) => cnt / total);
}

function startTier(tierIdx: number, freshBoard = true): void {
  const tier = TIERS[tierIdx];
  if (!tier) return;
  state.tierIndex = tierIdx;
  state.gridSize = tier.size;
  state.numColors = tier.colors;
  state.maxMoves = tier.maxMoves;
  state.moves = 0;
  state.runStartedAtMs = Date.now();
  state.moveLog = [];
  state.surgeStreak = 0;
  state.history = [];
  state.won = false;
  state.failed = false;
  state.hintColor = null;
  state.hoveredCell = null;

  state.prismFX.flashType = null;
  state.prismFX.flashTimer = 0;
  state.prismFX.shakeTimer = 0;
  state.prismFX.waveSquares = [];
  state.prismFX.spark = null;
  hideFeedbackPill();

  if (tier.daily) {
    const seededRng = createSeededRng(getTodaySeedKey());
    state.initialMatrix = generateVerifiedMatrix(tier.size, tier.colors, tier.maxMoves, seededRng);
  } else if (freshBoard || state.initialMatrix.length !== tier.size) {
    state.initialMatrix = generateVerifiedMatrix(tier.size, tier.colors, tier.maxMoves, Math.random);
  }

  const mask = getTerritoryMask(state.initialMatrix);
  state.territoryCount = mask.count;
  state.totalCells = mask.total;

  state.grid = state.initialMatrix.map((row, r) =>
    row.map((colIdx, c) => {
      const inTerr = Boolean(mask.inTerritory[r]?.[c]);
      return {
        r,
        c,
        color: colIdx,
        prevColor: colIdx,
        morph: 1,
        waveDelay: 0,
        inTerritory: inTerr,
        elev: inTerr ? 1 : 0,
      };
    }),
  );

  recomputeColorRatios();

  const endModal = document.getElementById('endModal');
  endModal?.classList.add('hidden');
  endModal?.classList.remove('flex');

  void startTrackedGameRun('floodit', tier.daily ? 'daily' : 'practice');
  renderTierPills();
  renderPaletteDock();
  resizeCanvas();
  updateHUD();
}

function getRawMatrix(): number[][] {
  return state.grid.map((row) => row.map((cell) => cell.color));
}

function updateHUD(): void {
  const tier = TIERS[state.tierIndex];
  if (!tier) return;
  const dailySuffix = tier.daily ? ` • ${getTodaySeedKey()}` : '';
  const sub = document.getElementById('tierSubtitle');
  if (sub) sub.textContent = `${tier.name} • ${tier.size}×${tier.size} Grid (${tier.maxMoves} Moves)${dailySuffix}`;

  const movesLeft = state.maxMoves - state.moves;
  const movesDisplay = document.getElementById('movesDisplay');
  if (movesDisplay) {
    movesDisplay.textContent = `${state.moves} / ${state.maxMoves}`;
    movesDisplay.className = `gp-mono-metric text-sm sm:text-base font-extrabold ${
      movesLeft <= 3 && !state.won ? 'text-rose-400' : 'text-[#FFB81C]'
    }`;
  }

  const pct = Math.round((state.territoryCount / Math.max(1, state.totalCells)) * 100);
  const cov = document.getElementById('coverageDisplay');
  if (cov) cov.textContent = `${pct}%`;

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = state.history.length === 0 || state.won || state.failed;

  const badge = document.getElementById('statusBadge');
  if (badge) {
    if (state.won) {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Spectrum Unified`;
    } else if (state.failed) {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> Budget Exhausted`;
    } else {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/15 text-[#2BE4FF] border border-cyan-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-[#2BE4FF]"></span> ${movesLeft} Move${movesLeft === 1 ? '' : 's'} Left`;
    }
  }

  const objEl = document.getElementById('objectiveText');
  if (!objEl) return;
  if (state.won || state.failed) {
    objEl.innerHTML = `<span class="${
      state.won ? 'text-emerald-300' : 'text-rose-300'
    } font-bold">${state.won ? '100% Unified!' : 'Out of Moves'}</span> • <button id="reopenEndBtn" type="button" class="underline text-[#2BE4FF] font-bold hover:text-white ml-1 cursor-pointer bg-transparent border-0 p-0">Summary</button>`;
    document.getElementById('reopenEndBtn')?.addEventListener('click', () => showEndModal(state.won));
  } else if (state.hintColor !== null) {
    const swatch = SPECTRUM[state.hintColor];
    if (swatch) {
      objEl.innerHTML = `<span class="text-[#FFB81C] font-semibold">Hint:</span> Flood with <strong class="text-white">${swatch.name}</strong>`;
    }
  } else {
    objEl.innerHTML = `Tap a <strong class="text-[#2BE4FF]">Color Swatch</strong> or <strong class="text-[#FFB81C]">Board Tile</strong> to flood`;
  }
}

function showFeedbackPill(type: 'optimal' | 'suboptimal' | 'blocked', text: string): void {
  const pill = document.getElementById('feedbackPill');
  if (!pill) return;
  if (state.feedbackTimer) clearTimeout(state.feedbackTimer);

  pill.classList.remove(
    'hidden',
    'bg-emerald-500/20',
    'text-emerald-300',
    'border-emerald-400/40',
    'bg-amber-500/20',
    'text-amber-300',
    'border-amber-400/40',
    'bg-rose-500/20',
    'text-rose-300',
    'border-rose-400/40',
  );
  pill.classList.add('inline-flex');

  if (type === 'optimal') {
    pill.classList.add('bg-emerald-500/20', 'text-emerald-300', 'border-emerald-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${text}`;
  } else if (type === 'suboptimal') {
    pill.classList.add('bg-amber-500/20', 'text-amber-300', 'border-amber-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> ${text}`;
  } else {
    pill.classList.add('bg-rose-500/20', 'text-rose-300', 'border-rose-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> ${text}`;
  }

  state.feedbackTimer = setTimeout(() => {
    hideFeedbackPill();
  }, 1450);
}

function hideFeedbackPill(): void {
  const pill = document.getElementById('feedbackPill');
  if (!pill) return;
  pill.classList.add('hidden');
  pill.classList.remove('inline-flex');
}

function triggerPrismReaction(
  type: 'optimal' | 'suboptimal' | 'blocked' | 'win',
  opts: { color?: string; label?: string; r?: number; c?: number } = {},
): void {
  const fx = state.prismFX;
  fx.flashType = type;

  if (type === 'optimal') {
    fx.flashDuration = 0.52;
    fx.flashTimer = 0.52;
    fx.waveSquares.push({ progress: 0, color: opts.color || '#34d399' });
    showFeedbackPill('optimal', opts.label || 'Wave Surge +');
  } else if (type === 'suboptimal') {
    fx.flashDuration = 0.42;
    fx.flashTimer = 0.42;
    showFeedbackPill('suboptimal', opts.label || '0 Tiles Absorbed');
  } else if (type === 'blocked') {
    fx.flashDuration = 0.44;
    fx.flashTimer = 0.44;
    fx.shakeTimer = 0.34;
    fx.shakeMagnitude = 8.5;
    if (typeof opts.r === 'number' && typeof opts.c === 'number') {
      fx.spark = { r: opts.r, c: opts.c, timer: 0.42 };
      spawnBurst(opts.r + 0.5, opts.c + 0.5, '#f43f5e', 10);
    }
    sfx.playBlocked();
    hapticPulse([25, 30, 25]);
    showFeedbackPill('blocked', opts.label || 'Already Active');
  } else if (type === 'win') {
    fx.flashDuration = 2.2;
    fx.flashTimer = 2.2;
    fx.waveSquares.push({ progress: 0, color: '#2BE4FF' });
    fx.waveSquares.push({ progress: -0.22, color: '#FFB81C' });
    showFeedbackPill('optimal', '100% Unified!');
  }
}

function applyFloodColor(newColor: number, hitCell: { r: number; c: number } | null = null): void {
  if (state.won || state.failed) return;
  if (newColor < 0 || newColor >= state.numColors) return;

  const currentColor = state.grid[0]?.[0]?.color ?? 0;
  if (newColor === currentColor) {
    triggerPrismReaction('blocked', {
      r: hitCell ? hitCell.r : 0,
      c: hitCell ? hitCell.c : 0,
      label: 'Already Active',
    });
    return;
  }

  const prevMatrix = getRawMatrix();
  state.history.push(prevMatrix);
  state.moveLog.push(newColor);

  const prevCount = state.territoryCount;
  const swatch = SPECTRUM[newColor] ?? SPECTRUM[0]!;

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (cell && cell.inTerritory) {
        cell.prevColor = cell.color;
        cell.color = newColor;
        cell.morph = 0;
        cell.waveDelay = (r + c) * 0.014;
      }
    }
  }

  const nextMat = getRawMatrix();
  const nextMask = getTerritoryMask(nextMat);
  const gained = nextMask.count - prevCount;

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    const mRow = nextMask.inTerritory[r];
    const dRow = nextMask.distMap[r];
    if (!row || !mRow || !dRow) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (!cell) continue;
      const wasIn = cell.inTerritory;
      const nowIn = Boolean(mRow[c]);
      cell.inTerritory = nowIn;
      if (!wasIn && nowIn) {
        cell.prevColor = cell.color;
        cell.morph = 0.25;
        cell.waveDelay = Math.min(0.32, (dRow[c] ?? 0) * 0.022);
      }
    }
  }

  state.territoryCount = nextMask.count;
  state.moves += 1;
  state.hintColor = null;
  recomputeColorRatios();

  const burstTarget = hitCell || { r: 0, c: 0 };
  spawnBurst(burstTarget.r + 0.5, burstTarget.c + 0.5, swatch.top, Math.min(22, 8 + gained * 2));

  const tier = TIERS[state.tierIndex] ?? TIERS[0]!;
  const runMode: 'daily' | 'practice' = tier.daily ? 'daily' : 'practice';
  const elapsedSeconds = Math.max(1, Math.round((Date.now() - state.runStartedAtMs) / 1000));

  if (state.territoryCount === state.totalCells) {
    state.won = true;
    state.completedTiers.add(state.tierIndex);
    renderTierPills();
    renderPaletteDock();
    updateHUD();
    sfx.playWin();
    hapticPulse([20, 40, 35]);
    triggerPrismReaction('win');
    spawnBurst(state.gridSize * 0.5, state.gridSize * 0.5, '#2BE4FF', 26);
    spawnBurst(state.gridSize * 0.5, state.gridSize * 0.5, '#FFB81C', 22);

    const remaining = Math.max(0, state.maxMoves - state.moves);
    const rawScore = Math.min(1400, Math.round(780 + remaining * 45 + Math.max(0, 180 - elapsedSeconds)));
    void reportGameScore({
      gameId: 'floodit',
      rawScore,
      won: true,
      mode: runMode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `floodit-${runMode}-${getTodaySeedKey()}-t${state.tierIndex}-${state.runStartedAtMs}`,
      mountEl: document.getElementById('endScoreReport'),
    });

    setTimeout(() => showEndModal(true), 1200);
    return;
  }

  if (state.moves >= state.maxMoves) {
    state.failed = true;
    renderPaletteDock();
    updateHUD();
    sfx.playFail();
    triggerPrismReaction('blocked', { r: 0, c: 0, label: 'Out of Moves!' });

    const coveragePct = Math.round((state.territoryCount / Math.max(1, state.totalCells)) * 100);
    void reportGameScore({
      gameId: 'floodit',
      rawScore: Math.max(60, coveragePct * 4),
      won: false,
      mode: runMode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `floodit-${runMode}-${getTodaySeedKey()}-t${state.tierIndex}-${state.runStartedAtMs}`,
      mountEl: document.getElementById('endScoreReport'),
    });

    setTimeout(() => showEndModal(false), 1100);
    return;
  }

  if (gained >= 5) {
    state.surgeStreak += 1;
  } else if (gained > 0) {
    state.surgeStreak = 1;
  } else {
    state.surgeStreak = 0;
  }

  sfx.playFlood(gained, state.surgeStreak);
  hapticPulse(12);

  if (gained > 0) {
    const label = state.surgeStreak >= 2 ? `Mega Surge ×${state.surgeStreak} (+${gained})` : `Absorbed +${gained}`;
    triggerPrismReaction('optimal', {
      color: swatch.top,
      label,
    });
  } else {
    triggerPrismReaction('suboptimal', {
      label: '0 Tiles Absorbed',
    });
  }

  renderPaletteDock();
  updateHUD();
}

function undoMove(): void {
  if (state.history.length === 0 || state.won || state.failed) return;
  const prevMat = state.history.pop();
  if (!prevMat) return;
  state.moveLog.pop();
  state.surgeStreak = 0;
  const mask = getTerritoryMask(prevMat);
  state.territoryCount = mask.count;
  state.moves = Math.max(0, state.moves - 1);
  state.hintColor = null;

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    const pRow = prevMat[r];
    const mRow = mask.inTerritory[r];
    if (!row || !pRow || !mRow) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      const prevCol = pRow[c] ?? 0;
      if (!cell) continue;
      cell.color = prevCol;
      cell.prevColor = prevCol;
      cell.morph = 1;
      cell.waveDelay = 0;
      cell.inTerritory = Boolean(mRow[c]);
    }
  }

  recomputeColorRatios();
  sfx.playSelect();
  renderPaletteDock();
  updateHUD();
}

function showEndModal(isWin: boolean): void {
  const tier = TIERS[state.tierIndex] ?? TIERS[0]!;
  const modal = document.getElementById('endModal');
  const card = document.getElementById('endCard');
  const badge = document.getElementById('endBadge');
  const title = document.getElementById('endTitle');
  const subtitle = document.getElementById('endSubtitle');
  const starContainer = document.getElementById('endStars');
  const nextBtn = document.getElementById('modalNextBtn');
  const endMoves = document.getElementById('endMoves');
  const endUnified = document.getElementById('endUnified');

  if (subtitle) subtitle.textContent = `${tier.name} • ${tier.size}×${tier.size} Grid`;
  if (endMoves) endMoves.textContent = `${state.moves} / ${state.maxMoves}`;
  const pct = Math.round((state.territoryCount / Math.max(1, state.totalCells)) * 100);
  if (endUnified) endUnified.textContent = `${pct}%`;

  if (starContainer) starContainer.innerHTML = '';

  if (isWin) {
    if (card) {
      card.className =
        'glass-panel rounded-3xl max-w-sm w-full p-6 text-center border border-cyan-400/35 shadow-2xl shadow-cyan-500/20';
    }
    if (badge) {
      badge.className =
        'inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-900/90 border border-cyan-400/35 mb-3 shadow-lg shadow-cyan-500/30 overflow-hidden';
    }
    if (title) {
      title.className =
        'gp-display-title text-2xl font-extrabold bg-gradient-to-r from-[#2BE4FF] via-white to-[#FFB81C] bg-clip-text text-transparent m-0';
      title.textContent = 'Spectrum Unified!';
    }

    const remaining = state.maxMoves - state.moves;
    let stars = 1;
    if (remaining >= 2) stars = 3;
    else if (remaining >= 1) stars = 2;

    if (starContainer) {
      for (let i = 1; i <= 3; i++) {
        const earned = i <= stars;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute(
          'class',
          `w-9 h-9 ${earned ? 'text-[#FFB81C] drop-shadow-[0_0_10px_rgba(255,184,28,0.65)]' : 'text-slate-700'}`,
        );
        svg.setAttribute('fill', 'currentColor');
        svg.innerHTML =
          '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>';
        starContainer.appendChild(svg);
      }
    }
    if (nextBtn) nextBtn.textContent = state.tierIndex < TIERS.length - 1 ? 'Next Tier' : 'New Pool';
  } else {
    if (card) {
      card.className =
        'glass-panel rounded-3xl max-w-sm w-full p-6 text-center border border-rose-400/35 shadow-2xl shadow-rose-500/20';
    }
    if (badge) {
      badge.className =
        'inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-700 mb-3 shadow-lg shadow-rose-500/30 overflow-hidden';
    }
    if (title) {
      title.className =
        'gp-display-title text-2xl font-extrabold bg-gradient-to-r from-rose-300 via-pink-200 to-amber-200 bg-clip-text text-transparent m-0';
      title.textContent = 'Budget Exhausted!';
    }

    if (starContainer) {
      for (let i = 1; i <= 3; i++) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('class', 'w-9 h-9 text-slate-700');
        svg.setAttribute('fill', 'currentColor');
        svg.innerHTML =
          '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>';
        starContainer.appendChild(svg);
      }
    }
    if (nextBtn) nextBtn.textContent = 'Fresh Grid';
  }

  modal?.classList.remove('hidden');
  modal?.classList.add('flex');
}

function copyShareableRecap(): void {
  const tier = TIERS[state.tierIndex] ?? TIERS[0]!;
  const pct = Math.round((state.territoryCount / Math.max(1, state.totalCells)) * 100);
  const emojis = state.moveLog.map((c) => SPECTRUM[c]?.emoji ?? '🟦').join('');
  const header = tier.daily ? `FLOODIT ${getTodaySeedKey()}` : `FLOODIT • ${tier.name} (${tier.label})`;
  const text = `${header}\n${state.won ? '✨ Unified' : '⚡'} ${pct}% in ${state.moves}/${state.maxMoves} moves!\n${emojis}\nhttps://play.gamepad.win/puzzles/floodit`;

  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text);
    showToast('Result copied! Ready to paste & share');
  } else {
    showToast('Score summary ready');
  }
}

function resizeCanvas(): void {
  const wrapper = document.getElementById('canvasWrapper');
  if (!wrapper) return;
  const rect = wrapper.getBoundingClientRect();
  const w = Math.max(280, rect.width || window.innerWidth);
  const h = Math.max(220, rect.height || window.innerHeight * 0.62);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const insets = getHudSafeInsets(true);
  const safeBottom = Math.max(insets.safeBottom, 92);
  const safeW = Math.max(220, w - insets.safeLeft - insets.safeRight);
  const safeH = Math.max(180, h - insets.safeTop - safeBottom);
  const minDim = Math.min(safeW, safeH);
  const N = state.gridSize;
  boardGeo.gap = Math.max(3, Math.min(7, minDim * 0.011));
  const maxBoard = minDim * 0.9;
  boardGeo.cellSize = Math.max(18, Math.min(62, (maxBoard - boardGeo.gap * (N - 1)) / N));
  boardGeo.boardPx = boardGeo.cellSize * N + boardGeo.gap * (N - 1);
  boardGeo.originX = insets.safeLeft + (safeW - boardGeo.boardPx) * 0.5;
  boardGeo.originY = insets.safeTop + (safeH - boardGeo.boardPx) * 0.5;
}

function cellCenter(r: number, c: number): { x: number; y: number } {
  const step = boardGeo.cellSize + boardGeo.gap;
  return {
    x: boardGeo.originX + c * step + boardGeo.cellSize * 0.5,
    y: boardGeo.originY + r * step + boardGeo.cellSize * 0.5,
  };
}

function screenToCell(sx: number, sy: number): { r: number; c: number } | null {
  const step = boardGeo.cellSize + boardGeo.gap;
  const relX = sx - boardGeo.originX;
  const relY = sy - boardGeo.originY;
  if (relX < 0 || relY < 0 || relX > boardGeo.boardPx || relY > boardGeo.boardPx) return null;
  const c = Math.floor(relX / step);
  const r = Math.floor(relY / step);
  if (r < 0 || r >= state.gridSize || c < 0 || c >= state.gridSize) return null;
  return { r, c };
}

function spawnBurst(gr: number, gc: number, color: string, count = 12): void {
  const step = boardGeo.cellSize + boardGeo.gap;
  const px = boardGeo.originX + gc * step - boardGeo.gap * 0.5;
  const py = boardGeo.originY + gr * step - boardGeo.gap * 0.5;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1.2 + Math.random() * 3.0;
    state.particles.push({
      x: px,
      y: py,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2.0 + Math.random() * 2.4,
      color,
      alpha: 1,
      decay: 0.028 + Math.random() * 0.015,
    });
  }
}

function updateAndDrawParticles(): void {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    if (!p) continue;
    p.x += p.vx;
    p.y += p.vy;
    p.alpha -= p.decay;
    if (p.alpha <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRoundRect(x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawTeardropPin(cx: number, cy: number, r: number, color = '#ffffff'): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.35, r, Math.PI * 0.82, Math.PI * 2.18, false);
  ctx.lineTo(cx, cy + r * 1.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLiquidPrismFrame(): void {
  const pad = Math.max(8, boardGeo.gap * 1.6);
  const bx = boardGeo.originX - pad;
  const by = boardGeo.originY - pad;
  const bw = boardGeo.boardPx + pad * 2;
  const bh = boardGeo.boardPx + pad * 2;
  const cx = bx + bw * 0.5;
  const cy = by + bh * 0.5;
  const fx = state.prismFX;

  const rootColor = state.grid[0]?.[0]?.color ?? 0;
  const activeSwatch = SPECTRUM[rootColor] ?? SPECTRUM[0]!;
  const flashRatio = fx.flashDuration > 0 ? Math.max(0, fx.flashTimer / fx.flashDuration) : 0;

  ctx.save();
  const washR = bw * (0.85 + 0.03 * Math.sin(state.time * 2.0));
  const wash = ctx.createRadialGradient(cx, cy, bw * 0.15, cx, cy, washR);
  wash.addColorStop(
    0,
    flashRatio > 0 && fx.flashType === 'blocked'
      ? 'rgba(244, 63, 94, 0.2)'
      : activeSwatch.glow.replace('0.5', '0.18'),
  );
  wash.addColorStop(0.65, 'rgba(29, 110, 255, 0.08)');
  wash.addColorStop(1, 'rgba(7, 9, 15, 0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(cx, cy, washR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (const sw of fx.waveSquares) {
    if (sw.progress < 0) continue;
    const grow = sw.progress * Math.max(26, bw * 0.16);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, (1 - sw.progress) * 0.72);
    ctx.lineWidth = Math.max(2, (1 - sw.progress) * 4.5);
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = 14;
    drawRoundRect(bx - grow, by - grow, bw + grow * 2, bh + grow * 2, 22 + grow * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  const barW = Math.max(6, Math.min(10, bw * 0.022));
  const barGap = Math.max(10, bw * 0.032);
  const barH = bh * 0.86;
  const barY = by + (bh - barH) * 0.5;

  [bx - barGap - barW, bx + bw + barGap].forEach((barX, sideIdx) => {
    ctx.save();
    drawRoundRect(barX, barY, barW, barH, barW * 0.5);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle =
      flashRatio > 0 && fx.flashType === 'blocked' ? 'rgba(244, 63, 94, 0.65)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    drawRoundRect(barX + 1, barY + 1, barW - 2, barH - 2, (barW - 2) * 0.5);
    ctx.clip();

    let cursorY = barY + barH;
    for (let i = 0; i < state.numColors; i++) {
      const colorIdx = sideIdx === 0 ? i : state.numColors - 1 - i;
      const ratio = fx.colorRatios[colorIdx] || 0;
      const segH = ratio * barH;
      if (segH > 0.5) {
        cursorY -= segH;
        const sw = SPECTRUM[colorIdx] ?? SPECTRUM[0]!;
        ctx.fillStyle = sw.top;
        ctx.fillRect(barX, cursorY, barW, segH + 0.5);
      }
    }
    ctx.restore();
  });

  const pct = state.territoryCount / Math.max(1, state.totalCells);
  const crownW = bw * 0.72;
  const crownH = 5;
  const crownX = cx - crownW * 0.5;
  [by - barGap - crownH, by + bh + barGap].forEach((crownY) => {
    ctx.save();
    drawRoundRect(crownX, crownY, crownW, crownH, 3);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();

    if (pct > 0) {
      drawRoundRect(crownX, crownY, Math.max(6, crownW * pct), crownH, 3);
      ctx.fillStyle = flashRatio > 0 && fx.flashType === 'blocked' ? '#f43f5e' : activeSwatch.top;
      ctx.shadowColor = activeSwatch.top;
      ctx.shadowBlur = 10;
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawBoardTray(): void {
  const pad = Math.max(7, boardGeo.gap * 1.6);
  const bx = boardGeo.originX - pad;
  const by = boardGeo.originY - pad;
  const bw = boardGeo.boardPx + pad * 2;
  const bh = boardGeo.boardPx + pad * 2;

  const activeSwatch = SPECTRUM[state.grid[0]?.[0]?.color ?? 0] ?? SPECTRUM[0]!;

  ctx.save();
  drawRoundRect(bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(13, 19, 34, 0.94)';
  ctx.fill();
  ctx.strokeStyle = activeSwatch.top;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawTile(cell: FloodCell): void {
  const { r, c } = cell;
  const step = boardGeo.cellSize + boardGeo.gap;
  const baseX = boardGeo.originX + c * step;
  const baseY = boardGeo.originY + r * step;
  const w = boardGeo.cellSize;
  const h = boardGeo.cellSize;
  const rad = Math.max(5, w * 0.16);

  const swatch = SPECTRUM[cell.color] ?? SPECTRUM[0]!;
  const isOrigin = r === 0 && c === 0;
  const isHovered =
    !state.won && !state.failed && state.hoveredCell !== null && state.hoveredCell.r === r && state.hoveredCell.c === c;
  const isHinted =
    !state.won && !state.failed && state.hintColor !== null && cell.color === state.hintColor && !cell.inTerritory;

  const liftPx = cell.elev * Math.max(3.5, w * 0.11);
  const x = baseX;
  const y = baseY - liftPx;

  ctx.save();

  if (liftPx > 0.35) {
    ctx.save();
    drawRoundRect(baseX + 0.5, baseY + 2, w - 1, h, rad);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fill();
    ctx.restore();

    const skirtGrad = ctx.createLinearGradient(x, y + h - rad, x + w, baseY + h);
    skirtGrad.addColorStop(0, swatch.skirtTop);
    skirtGrad.addColorStop(1, swatch.skirtBot);
    drawRoundRect(x, y + rad * 0.45, w, h + liftPx - rad * 0.45, rad);
    ctx.fillStyle = skirtGrad;
    ctx.fill();
  }

  drawRoundRect(x, y, w, h, rad);
  const topGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (cell.inTerritory) {
    topGrad.addColorStop(0, swatch.topLight);
    topGrad.addColorStop(1, swatch.top);
  } else {
    topGrad.addColorStop(0, swatch.top);
    topGrad.addColorStop(1, swatch.skirtTop);
  }
  ctx.fillStyle = topGrad;
  ctx.fill();

  if (isHinted) {
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 6.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.7 + pulse * 0.3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (cell.inTerritory) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (isHovered) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (cell.inTerritory) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    drawRoundRect(x + 2, y + 2, w - 4, h * 0.36, Math.max(3, rad - 2));
    ctx.fill();
  }

  if (state.patternAssist && !isOrigin) {
    drawShapeGlyph(x + w * 0.5, y + h * 0.5, w * 0.25, swatch.shape, 'rgba(255, 255, 255, 0.85)');
  }

  if (isOrigin) {
    const cx = x + w * 0.5;
    const cy = y + h * 0.48;
    drawTeardropPin(cx, cy, Math.max(4, w * 0.16), '#ffffff');
  }

  ctx.restore();
}

function renderLoop(): void {
  const dt = 0.016;
  state.time += dt;

  const fx = state.prismFX;
  fx.auroraPhase += dt;

  if (fx.flashTimer > 0) {
    fx.flashTimer = Math.max(0, fx.flashTimer - dt);
    if (fx.flashTimer === 0) fx.flashType = null;
  }
  if (fx.shakeTimer > 0) {
    fx.shakeTimer = Math.max(0, fx.shakeTimer - dt);
  }
  for (let i = fx.waveSquares.length - 1; i >= 0; i--) {
    const sw = fx.waveSquares[i];
    if (!sw) continue;
    sw.progress += dt * 1.75;
    if (sw.progress >= 1) {
      fx.waveSquares.splice(i, 1);
    }
  }
  if (fx.spark) {
    fx.spark.timer -= dt;
    if (fx.spark.timer <= 0) fx.spark = null;
  }

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (!cell) continue;
      if (cell.waveDelay > 0) {
        cell.waveDelay = Math.max(0, cell.waveDelay - dt);
      } else {
        const targetElev = cell.inTerritory ? 1 : 0;
        cell.elev += (targetElev - cell.elev) * 0.24;
      }
    }
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const logicalW = canvas.width / dpr;
  const logicalH = canvas.height / dpr;
  ctx.clearRect(0, 0, logicalW, logicalH);

  if (studioWorldOverride) {
    renderStudioWorldSpec2D(ctx, logicalW, logicalH, studioWorldOverride, state.time, state.time * 12, 0);
  }

  ctx.save();
  if (fx.shakeTimer > 0) {
    const decay = fx.shakeTimer / 0.34;
    const sx = Math.sin(state.time * 68) * fx.shakeMagnitude * decay;
    const sy = Math.cos(state.time * 54) * (fx.shakeMagnitude * 0.35) * decay;
    ctx.translate(sx, sy);
  }

  drawLiquidPrismFrame();
  drawBoardTray();

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (cell) drawTile(cell);
    }
  }

  if (fx.spark) {
    const pt = cellCenter(fx.spark.r, fx.spark.c);
    const ratio = Math.max(0, fx.spark.timer / 0.42);
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (1 - ratio) * 22 + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  updateAndDrawParticles();
  ctx.restore();

  requestAnimationFrame(renderLoop);
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  state.hoveredCell = screenToCell(e.clientX - rect.left, e.clientY - rect.top);
});

canvas.addEventListener('pointerleave', () => {
  state.hoveredCell = null;
});

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  cosmicPlaylist.resumeIfEnabled();
  if (state.won || state.failed) return;
  const rect = canvas.getBoundingClientRect();
  const hit = screenToCell(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  const clickedColor = state.grid[hit.r]?.[hit.c]?.color;
  if (clickedColor !== undefined) {
    applyFloodColor(clickedColor, hit);
  }
});

function syncSoundUI(): void {
  const muted = sfx.muted || adultSound.isMuted();
  document.getElementById('soundOnIcon')?.classList.toggle('hidden', muted);
  document.getElementById('soundOffIcon')?.classList.toggle('hidden', !muted);
}

function initPlaylistControls(): void {
  const trackSelect = document.getElementById('trackSelect') as HTMLSelectElement | null;
  if (trackSelect) {
    trackSelect.innerHTML = '';
    COSMIC_TRACK_PLAYLIST.forEach((tr) => {
      const opt = document.createElement('option');
      opt.value = tr.id;
      opt.textContent = tr.name;
      if (tr.id === cosmicPlaylist.getCurrentTrackId()) opt.selected = true;
      trackSelect.appendChild(opt);
    });
    trackSelect.addEventListener('change', () => {
      cosmicPlaylist.setTrack(trackSelect.value as CosmicSynthTrack['id']);
      if (sfx.musicOn && !adultSound.isMuted() && !sfx.muted) {
        cosmicPlaylist.start();
      }
    });
  }
  syncSoundUI();
  window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
    syncSoundUI();
    cosmicPlaylist.syncWithAudioSettings();
  });
}

function bootApp(): void {
  const iconSvg = getGameIconSvg('floodit');
  const brandIcon = document.getElementById('gameBrandIcon');
  if (brandIcon) brandIcon.innerHTML = iconSvg;
  const endBadge = document.getElementById('endBadge');
  if (endBadge) endBadge.innerHTML = iconSvg;

  bindFullscreenButton(document.getElementById('fullscreenBtn'), { targetEl: document.documentElement });
  initPlaylistControls();

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);

  document.getElementById('replaySameBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    startTier(state.tierIndex, false);
  });

  document.getElementById('newBoardBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    if (TIERS[state.tierIndex]?.daily) {
      startTier(0, true);
    } else {
      startTier(state.tierIndex, true);
    }
  });

  document.getElementById('hintBtn')?.addEventListener('click', () => {
    if (state.won || state.failed) return;
    const res = evaluateBestColorMove(getRawMatrix(), state.numColors);
    if (res && res.color !== -1) {
      state.hintColor = res.color;
      sfx.playHint();
      renderPaletteDock();
      updateHUD();
    }
  });

  document.getElementById('patternBtn')?.addEventListener('click', () => {
    state.patternAssist = !state.patternAssist;
    const btn = document.getElementById('patternBtn');
    btn?.classList.toggle('border-purple-400', state.patternAssist);
    btn?.classList.toggle('bg-purple-500/25', state.patternAssist);
    sfx.playSelect();
    renderPaletteDock();
    showToast(state.patternAssist ? 'All-Age Shape Patterns ON' : 'Shape Patterns OFF');
  });

  document.getElementById('musicBtn')?.addEventListener('click', () => {
    if (adultSound.isMuted()) {
      adultSound.setMuted(false);
      sfx.muted = false;
      syncSoundUI();
    }
    const active = sfx.toggleMusic();
    const btn = document.getElementById('musicBtn');
    const icon = document.getElementById('musicIcon');
    btn?.classList.toggle('border-cyan-400', active);
    btn?.classList.toggle('bg-cyan-500/20', active);
    icon?.classList.toggle('text-[#2BE4FF]', active);
    icon?.classList.toggle('text-slate-400', !active);
    showToast(active ? 'Cosmic Soundtrack ON' : 'Background Music OFF');
  });

  document.getElementById('muteBtn')?.addEventListener('click', () => {
    const nextEnabled = adultSound.isMuted();
    sfx.muted = !nextEnabled;
    adultSound.setMuted(!nextEnabled);
    syncSoundUI();
    if (nextEnabled) {
      sfx.playSelect();
      if (sfx.musicOn) cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
  });

  document.getElementById('shareScoreBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    copyShareableRecap();
  });

  document.getElementById('modalRetryBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    startTier(state.tierIndex, false);
  });

  document.getElementById('modalNextBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    if (state.won) {
      const nextIdx = (state.tierIndex + 1) % TIERS.length;
      startTier(nextIdx, true);
    } else {
      startTier(state.tierIndex, true);
    }
  });

  document.getElementById('inspectBoardBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    const modal = document.getElementById('endModal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    updateHUD();
  });

  window.addEventListener('resize', resizeCanvas);
  const canvasWrapper = document.getElementById('canvasWrapper');
  if (canvasWrapper && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resizeCanvas()).observe(canvasWrapper);
  }

  startTier(3, true);
  requestAnimationFrame(renderLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}
