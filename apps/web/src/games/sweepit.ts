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
      gameId: 'sweepit',
      backHref: '/puzzles',
      primaryMetric: { label: 'Time', selector: '#timerDisplay' },
      menuSelectors: ['#resetBtn', '#fullscreenBtn', '#difficultyPills'],
      settingsSelectors: ['#trackSelect', '#muteBtn'],
      toolSelectors: ['#modeToggleBtn', '#hintBtn'],
      statusSelector: '#modeSubtitle',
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
  const applySweepStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/puzzles/sweepit');
    }
  };
  applySweepStudio(hydrateActiveStudioProject('sweepit', applySweepStudio));
}

interface MaterialTokens {
  topLight: string;
  top: string;
  left: string;
  right: string;
  edge: string;
  glow: string;
}

interface DifficultyPreset {
  id: number;
  label: string;
  name: string;
  size: number;
  mines: number;
  parTime: number;
  daily?: boolean;
}

interface SweepCell {
  r: number;
  c: number;
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  exploded: boolean;
  count: number;
  visH: number;
  waveDelay: number;
}

interface AmbientStar {
  rx: number;
  ry: number;
  size: number;
  color: string;
  type: 'diamond' | 'beacon' | 'dot';
  phase: number;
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

const BRAND_MATERIALS: Record<'cyanHero' | 'royal' | 'sky' | 'violet' | 'amber' | 'crimson', MaterialTokens> = {
  cyanHero: {
    topLight: '#7ceeff',
    top: '#2ee5ff',
    left: '#0284c7',
    right: '#1e3a8a',
    edge: '#e0f2fe',
    glow: 'rgba(56, 232, 255, 0.55)',
  },
  royal: {
    topLight: '#7ea6ff',
    top: '#4f86f7',
    left: '#2563eb',
    right: '#172554',
    edge: '#bfdbfe',
    glow: 'rgba(96, 165, 250, 0.25)',
  },
  sky: {
    topLight: '#8ef3ff',
    top: '#38d9f5',
    left: '#0284c7',
    right: '#0c4a6e',
    edge: '#cffafe',
    glow: 'rgba(56, 189, 248, 0.25)',
  },
  violet: {
    topLight: '#e88cff',
    top: '#c850f2',
    left: '#7e22ce',
    right: '#3b0764',
    edge: '#f5d0fe',
    glow: 'rgba(192, 132, 252, 0.28)',
  },
  amber: {
    topLight: '#ffe074',
    top: '#fbbf24',
    left: '#d97706',
    right: '#78350f',
    edge: '#fef3c7',
    glow: 'rgba(251, 191, 36, 0.30)',
  },
  crimson: {
    topLight: '#fda4af',
    top: '#f43f5e',
    left: '#be123c',
    right: '#4c0519',
    edge: '#ffe4e6',
    glow: 'rgba(244, 63, 94, 0.55)',
  },
};

const NUMBER_COLORS: Record<number, string> = {
  1: '#38e8ff',
  2: '#34d399',
  3: '#fbbf24',
  4: '#c084fc',
  5: '#fb7185',
  6: '#f472b6',
  7: '#fde047',
  8: '#ffffff',
};

const DIFFICULTIES: readonly DifficultyPreset[] = [
  { id: 0, label: '8×8', name: 'Beginner', size: 8, mines: 10, parTime: 45 },
  { id: 1, label: '10×10', name: 'Commander', size: 10, mines: 18, parTime: 95 },
  { id: 2, label: '12×12', name: 'Cosmic', size: 12, mines: 28, parTime: 160 },
  { id: 3, label: 'Daily', name: 'Daily Sector', size: 9, mines: 14, parTime: 70, daily: true },
];

class SweepAudio {
  private ctx: AudioContext | null = null;
  muted = false;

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
      // Ignore blocked audio
    }
  }

  private playTone(freq: number, type: OscillatorType = 'sine', duration = 0.12, volume = 0.09, delay = 0): void {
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

  playSelect(): void {
    this.playTone(520, 'sine', 0.08, 0.07);
  }

  playReveal(cascadeCount = 1): void {
    if (cascadeCount > 1) {
      const steps = Math.min(6, Math.ceil(cascadeCount / 3));
      for (let i = 0; i < steps; i++) {
        this.playTone(440 + i * 75, 'triangle', 0.14, 0.085, i * 0.035);
      }
    } else {
      this.playTone(440, 'triangle', 0.12, 0.085, 0);
      this.playTone(659.25, 'sine', 0.15, 0.07, 0.03);
    }
  }

  playFlag(placed: boolean): void {
    if (placed) {
      this.playTone(620, 'sine', 0.1, 0.085, 0);
      this.playTone(830, 'triangle', 0.12, 0.075, 0.04);
    } else {
      this.playTone(460, 'sine', 0.1, 0.075, 0);
    }
  }

  playHint(): void {
    this.playTone(587.33, 'sine', 0.2, 0.09, 0);
    this.playTone(880, 'sine', 0.26, 0.09, 0.08);
  }

  playDetonate(): void {
    this.playTone(155, 'sawtooth', 0.28, 0.12, 0);
    this.playTone(95, 'triangle', 0.36, 0.14, 0.05);
  }

  playWin(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 'triangle', 0.34, 0.11, idx * 0.09);
    });
  }
}

const sfx = new SweepAudio();

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const utcDateKey = new Date().toISOString().slice(0, 10);

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const state = {
  diffIndex: 3, // Launch Daily Sector by default
  completedDiffs: new Set<number>(),
  gridSize: 9,
  totalMines: 14,
  runStartedAtMs: Date.now(),
  cells: [] as SweepCell[][],
  firstClickDone: false,
  gameOver: false,
  won: false,
  inputMode: 'dig' as 'dig' | 'flag',
  elapsedSeconds: 0,
  timerInterval: null as ReturnType<typeof setInterval> | null,
  hoveredCell: null as { r: number; c: number } | null,
  hintCell: null as { r: number; c: number } | null,
  longPressTimer: null as ReturnType<typeof setTimeout> | null,
  longPressTriggered: false,
  pointerDownPos: null as { x: number; y: number } | null,
  orbitFX: {
    outerAngle: 0,
    innerAngle: 0,
    spinBoost: 0,
    flashType: null as 'optimal' | 'suboptimal' | 'blocked' | 'win' | null,
    flashTimer: 0,
    flashDuration: 0.5,
    shakeTimer: 0,
    shakeMagnitude: 0,
    shockwaves: [] as { progress: number; color: string }[],
    collisionSpark: null as { r: number; c: number; timer: number } | null,
  },
  feedbackPillTimer: null as ReturnType<typeof setTimeout> | null,
  particles: [] as Particle[],
  ambientStars: [] as AmbientStar[],
  time: 0,
};

const iso = {
  originX: 0,
  originY: 0,
  tileW: 64,
  tileH: 46,
  blockH: 18,
  revealedH: 3.5,
  boardBaseH: 11,
};

function initAmbientStars(): void {
  state.ambientStars = [
    { rx: -1.32, ry: -0.72, size: 7.5, color: '#38e8ff', type: 'diamond', phase: 0.3 },
    { rx: 1.32, ry: -0.72, size: 7.5, color: '#a855f7', type: 'diamond', phase: 1.5 },
    { rx: 1.32, ry: 0.72, size: 7.5, color: '#fbbf24', type: 'diamond', phase: 2.7 },
    { rx: -1.32, ry: 0.72, size: 7.5, color: '#38bdf8', type: 'diamond', phase: 3.9 },
    { rx: 0.0, ry: -1.16, size: 5.0, color: '#67e8f9', type: 'beacon', phase: 0.9 },
    { rx: 0.0, ry: 1.16, size: 5.0, color: '#c084fc', type: 'beacon', phase: 2.2 },
    { rx: -1.55, ry: 0.0, size: 4.5, color: '#fde047', type: 'dot', phase: 1.1 },
    { rx: 1.55, ry: 0.0, size: 4.5, color: '#34d399', type: 'dot', phase: 3.1 },
  ];
}

function renderDifficultyPills(): void {
  const container = document.getElementById('difficultyPills');
  if (!container) return;
  container.innerHTML = '';
  DIFFICULTIES.forEach((d, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const active = idx === state.diffIndex;
    const done = state.completedDiffs.has(idx);
    btn.className = `btn-pill px-2.5 h-8 rounded-xl text-xs font-extrabold flex items-center justify-center border cursor-pointer ${
      active
        ? d.daily
          ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-amber-200 shadow-md shadow-amber-500/30'
          : 'bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 border-cyan-200 shadow-md shadow-cyan-500/30'
        : done
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
        : 'bg-slate-900/80 text-slate-300 border-slate-700/70 hover:border-slate-500'
    }`;
    btn.textContent = d.label;
    btn.title = `${d.name} (${d.size}×${d.size}, ${d.mines} Mines)`;
    btn.addEventListener('click', () => {
      sfx.playSelect();
      startSector(idx);
    });
    container.appendChild(btn);
  });
}

function stopTimer(): void {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function startTimer(): void {
  stopTimer();
  state.timerInterval = setInterval(() => {
    if (!state.gameOver && !state.won && state.firstClickDone) {
      state.elapsedSeconds = Math.min(999, state.elapsedSeconds + 1);
      const timerEl = document.getElementById('timerDisplay');
      if (timerEl) timerEl.textContent = String(state.elapsedSeconds).padStart(3, '0');
    }
  }, 1000);
}

function startSector(diffIdx: number): void {
  const preset = DIFFICULTIES[diffIdx] ?? DIFFICULTIES[0]!;
  state.diffIndex = diffIdx;
  state.gridSize = preset.size;
  state.totalMines = preset.mines;
  state.runStartedAtMs = Date.now();
  state.firstClickDone = false;
  state.gameOver = false;
  state.won = false;
  state.elapsedSeconds = 0;
  state.hintCell = null;
  state.hoveredCell = null;
  stopTimer();

  state.orbitFX.flashType = null;
  state.orbitFX.flashTimer = 0;
  state.orbitFX.shakeTimer = 0;
  state.orbitFX.spinBoost = 0;
  state.orbitFX.shockwaves = [];
  state.orbitFX.collisionSpark = null;
  hideFeedbackPill();

  state.cells = Array.from({ length: preset.size }, (_, r) =>
    Array.from({ length: preset.size }, (_, c) => ({
      r,
      c,
      mine: false,
      revealed: false,
      flagged: false,
      exploded: false,
      count: 0,
      visH: 1,
      waveDelay: 0,
    })),
  );

  const modal = document.getElementById('endModal');
  modal?.classList.add('hidden');
  modal?.classList.remove('flex');

  void startTrackedGameRun('sweepit', preset.daily ? 'daily' : 'practice');
  renderDifficultyPills();
  resizeCanvas();
  updateHUD();
}

function forEachNeighbor(r: number, c: number, fn: (nr: number, nc: number) => void): void {
  const N = state.gridSize;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
        fn(nr, nc);
      }
    }
  }
}

function placeMinesSafely(safeR: number, safeC: number): void {
  const N = state.gridSize;
  const candidates: { r: number; c: number }[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push({ r, c });
    }
  }

  const preset = DIFFICULTIES[state.diffIndex];
  const rng = preset?.daily ? createSeededRng(`SWEEPIT-${utcDateKey}-${safeR}-${safeC}`) : Math.random;

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i]!;
    candidates[i] = candidates[j]!;
    candidates[j] = tmp;
  }

  for (let i = 0; i < Math.min(state.totalMines, candidates.length); i++) {
    const pos = candidates[i];
    if (pos) {
      const cell = state.cells[pos.r]?.[pos.c];
      if (cell) cell.mine = true;
    }
  }

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = state.cells[r]?.[c];
      if (!cell || cell.mine) continue;
      let count = 0;
      forEachNeighbor(r, c, (nr, nc) => {
        if (state.cells[nr]?.[nc]?.mine) count++;
      });
      cell.count = count;
    }
  }
}

function updateHUD(): void {
  const preset = DIFFICULTIES[state.diffIndex] ?? DIFFICULTIES[0]!;
  const sub = document.getElementById('modeSubtitle');
  if (sub) sub.textContent = `${preset.name} • ${preset.size}×${preset.size} Sector (${preset.mines} Mines)`;

  let flaggedCount = 0;
  for (let r = 0; r < state.gridSize; r++) {
    for (let c = 0; c < state.gridSize; c++) {
      if (state.cells[r]?.[c]?.flagged) flaggedCount++;
    }
  }
  const remaining = state.totalMines - flaggedCount;
  const minesEl = document.getElementById('minesLeftDisplay');
  if (minesEl) minesEl.textContent = String(remaining);
  const timerEl = document.getElementById('timerDisplay');
  if (timerEl) timerEl.textContent = String(state.elapsedSeconds).padStart(3, '0');

  const badge = document.getElementById('statusBadge');
  if (badge) {
    if (state.won) {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Sector Cleared`;
    } else if (state.gameOver) {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> Core Breached`;
    } else if (!state.firstClickDone) {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span> First Click Safe`;
    } else {
      badge.className =
        'inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-400/30';
      badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span> Scanning Sector`;
    }
  }

  const objEl = document.getElementById('objectiveText');
  if (!objEl) return;
  if (state.won || state.gameOver) {
    objEl.innerHTML = `<span class="${
      state.won ? 'text-emerald-300' : 'text-rose-300'
    } font-bold">${state.won ? 'Sector Swept!' : 'Core Breached'}</span> • <button id="reopenEndBtn" type="button" class="underline text-cyan-300 font-bold hover:text-white ml-1 cursor-pointer bg-transparent border-0 p-0">Summary</button>`;
    document.getElementById('reopenEndBtn')?.addEventListener('click', () => showEndModal(state.won));
  } else if (state.hintCell) {
    objEl.innerHTML = `<span class="text-amber-300 font-semibold">Hint:</span> Tap the <strong class="text-white">golden highlighted</strong> safe tile`;
  } else {
    objEl.innerHTML = `Clear all <strong class="text-cyan-300">Safe Tiles</strong> &amp; pin <strong class="text-amber-300">Mines</strong>`;
  }
}

function updateInputModeUI(): void {
  const btn = document.getElementById('modeToggleBtn');
  const digIcon = document.getElementById('digModeIcon');
  const flagIcon = document.getElementById('flagModeIcon');
  const label = document.getElementById('modeToggleLabel');
  if (!btn || !digIcon || !flagIcon || !label) return;

  if (state.inputMode === 'dig') {
    btn.className =
      'btn-pill flex-1 sm:flex-initial sm:min-w-[118px] px-3 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500/25 to-blue-600/25 hover:from-cyan-500/35 hover:to-blue-600/35 border border-cyan-400/50 text-xs sm:text-sm font-bold text-cyan-200 flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/10 cursor-pointer';
    digIcon.classList.remove('hidden');
    flagIcon.classList.add('hidden');
    label.textContent = 'Mode: Dig';
  } else {
    btn.className =
      'btn-pill flex-1 sm:flex-initial sm:min-w-[118px] px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/25 to-orange-500/25 hover:from-amber-500/35 hover:to-orange-500/35 border border-amber-400/50 text-xs sm:text-sm font-bold text-amber-200 flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/10 cursor-pointer';
    digIcon.classList.add('hidden');
    flagIcon.classList.remove('hidden');
    label.textContent = 'Mode: Pin';
  }
}

function showFeedbackPill(type: 'optimal' | 'suboptimal' | 'blocked', text: string): void {
  const pill = document.getElementById('feedbackPill');
  if (!pill) return;
  if (state.feedbackPillTimer) clearTimeout(state.feedbackPillTimer);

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

  state.feedbackPillTimer = setTimeout(() => {
    hideFeedbackPill();
  }, 1500);
}

function hideFeedbackPill(): void {
  const pill = document.getElementById('feedbackPill');
  if (!pill) return;
  pill.classList.add('hidden');
  pill.classList.remove('inline-flex');
}

function triggerOrbitReaction(
  type: 'optimal' | 'suboptimal' | 'blocked' | 'win',
  opts: { label?: string; sparkR?: number; sparkC?: number } = {},
): void {
  const fx = state.orbitFX;
  fx.flashType = type;

  if (type === 'optimal') {
    fx.flashDuration = 0.55;
    fx.flashTimer = 0.55;
    fx.spinBoost = 3.6;
    fx.shockwaves.push({ progress: 0, color: '#34d399' });
    showFeedbackPill('optimal', opts.label || 'Sector Clear +');
  } else if (type === 'suboptimal') {
    fx.flashDuration = 0.42;
    fx.flashTimer = 0.42;
    fx.spinBoost = 1.4;
    showFeedbackPill('suboptimal', opts.label || 'Pin Toggled');
  } else if (type === 'blocked') {
    fx.flashDuration = 0.65;
    fx.flashTimer = 0.65;
    fx.shakeTimer = 0.36;
    fx.shakeMagnitude = 9.5;
    if (typeof opts.sparkR === 'number' && typeof opts.sparkC === 'number') {
      fx.collisionSpark = { r: opts.sparkR, c: opts.sparkC, timer: 0.55 };
      spawnBurst(opts.sparkR, opts.sparkC, '#f43f5e', 18);
      spawnBurst(opts.sparkR, opts.sparkC, '#fbbf24', 10);
    }
    showFeedbackPill('blocked', opts.label || 'Mine Detonated!');
  } else if (type === 'win') {
    fx.flashDuration = 2.4;
    fx.flashTimer = 2.4;
    fx.spinBoost = 6.5;
    fx.shockwaves.push({ progress: 0, color: '#38e8ff' });
    fx.shockwaves.push({ progress: -0.22, color: '#fbbf24' });
    showFeedbackPill('optimal', 'Sector Swept!');
  }
}

function toggleFlag(r: number, c: number): void {
  if (state.gameOver || state.won) return;
  const cell = state.cells[r]?.[c];
  if (!cell || cell.revealed) return;

  cell.flagged = !cell.flagged;
  if (state.hintCell && state.hintCell.r === r && state.hintCell.c === c) {
    state.hintCell = null;
  }
  sfx.playFlag(cell.flagged);
  triggerOrbitReaction('suboptimal', { label: cell.flagged ? 'Mine Pinned' : 'Pin Removed' });
  spawnBurst(r + 0.5, c + 0.5, cell.flagged ? '#2ee5ff' : '#fbbf24', 8);
  updateHUD();
}

function revealCell(r: number, c: number): void {
  if (state.gameOver || state.won) return;
  const cell = state.cells[r]?.[c];
  if (!cell) return;

  if (cell.revealed && cell.count > 0) {
    let adjFlags = 0;
    const hiddenNeighbors: SweepCell[] = [];
    forEachNeighbor(r, c, (nr, nc) => {
      const nCell = state.cells[nr]?.[nc];
      if (!nCell) return;
      if (nCell.flagged) adjFlags++;
      else if (!nCell.revealed) hiddenNeighbors.push(nCell);
    });
    if (adjFlags === cell.count && hiddenNeighbors.length > 0) {
      for (const hn of hiddenNeighbors) {
        revealCell(hn.r, hn.c);
        if (state.gameOver) return;
      }
    }
    return;
  }

  if (cell.revealed || cell.flagged) return;

  if (!state.firstClickDone) {
    state.firstClickDone = true;
    placeMinesSafely(r, c);
    startTimer();
  }

  state.hintCell = null;

  const preset = DIFFICULTIES[state.diffIndex] ?? DIFFICULTIES[0]!;
  const mode: 'daily' | 'practice' = preset.daily ? 'daily' : 'practice';

  if (cell.mine) {
    cell.revealed = true;
    cell.exploded = true;
    state.gameOver = true;
    stopTimer();

    for (let rr = 0; rr < state.gridSize; rr++) {
      for (let cc = 0; cc < state.gridSize; cc++) {
        const cur = state.cells[rr]?.[cc];
        if (cur?.mine) cur.revealed = true;
      }
    }

    sfx.playDetonate();
    triggerOrbitReaction('blocked', {
      sparkR: r + 0.5,
      sparkC: c + 0.5,
      label: 'Mine Detonated!',
    });
    updateHUD();

    const safeTotal = preset.size * preset.size - preset.mines;
    let safeCleared = 0;
    for (let rr = 0; rr < preset.size; rr++) {
      for (let cc = 0; cc < preset.size; cc++) {
        const cur = state.cells[rr]?.[cc];
        if (cur && !cur.mine && cur.revealed) safeCleared++;
      }
    }
    void reportGameScore({
      gameId: 'sweepit',
      rawScore: Math.max(40, Math.round((safeCleared / Math.max(1, safeTotal)) * 450)),
      won: false,
      mode,
      durationSeconds: Math.max(1, state.elapsedSeconds),
      idempotencyKey: `sweepit-${mode}-${utcDateKey}-d${state.diffIndex}-${state.runStartedAtMs}`,
      mountEl: document.getElementById('endScoreReport'),
    });

    setTimeout(() => showEndModal(false), 680);
    return;
  }

  const queue: { r: number; c: number; dist: number }[] = [{ r, c, dist: 0 }];
  let revealedCount = 0;

  while (queue.length > 0) {
    const curr = queue.shift();
    if (!curr) break;
    const target = state.cells[curr.r]?.[curr.c];
    if (!target || target.revealed || target.flagged || target.mine) continue;

    target.revealed = true;
    target.waveDelay = curr.dist * 0.035;
    revealedCount++;

    if (target.count === 0) {
      forEachNeighbor(curr.r, curr.c, (nr, nc) => {
        const nb = state.cells[nr]?.[nc];
        if (nb && !nb.revealed && !nb.flagged && !nb.mine) {
          queue.push({ r: nr, c: nc, dist: curr.dist + 1 });
        }
      });
    }
  }

  if (revealedCount > 0) {
    sfx.playReveal(revealedCount);
    spawnBurst(r + 0.5, c + 0.5, revealedCount > 1 ? '#34d399' : '#38e8ff', Math.min(18, 6 + revealedCount));
    if (revealedCount > 1) {
      triggerOrbitReaction('optimal', { label: `Cascade +${revealedCount}` });
    } else {
      triggerOrbitReaction('optimal', { label: 'Tile Cleared' });
    }
  }

  updateHUD();
  checkVictory();
}

function checkVictory(): void {
  const N = state.gridSize;
  let safeRemaining = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = state.cells[r]?.[c];
      if (cell && !cell.mine && !cell.revealed) safeRemaining++;
    }
  }

  if (safeRemaining === 0) {
    state.won = true;
    state.completedDiffs.add(state.diffIndex);
    stopTimer();

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cell = state.cells[r]?.[c];
        if (cell?.mine) cell.flagged = true;
      }
    }

    renderDifficultyPills();
    updateHUD();
    sfx.playWin();
    triggerOrbitReaction('win');
    spawnBurst(N * 0.5, N * 0.5, '#38e8ff', 28);
    spawnBurst(N * 0.5, N * 0.5, '#fbbf24', 24);

    const preset = DIFFICULTIES[state.diffIndex] ?? DIFFICULTIES[0]!;
    const mode: 'daily' | 'practice' = preset.daily ? 'daily' : 'practice';
    const timeBonus = Math.max(0, 400 - Math.max(0, state.elapsedSeconds - Math.round(preset.parTime * 0.5)) * 3);
    const rawScore = Math.min(1100, Math.round(700 + timeBonus));
    void reportGameScore({
      gameId: 'sweepit',
      rawScore,
      won: true,
      mode,
      durationSeconds: Math.max(1, state.elapsedSeconds),
      idempotencyKey: `sweepit-${mode}-${utcDateKey}-d${state.diffIndex}-${state.runStartedAtMs}`,
      mountEl: document.getElementById('endScoreReport'),
    });

    setTimeout(() => showEndModal(true), 600);
  }
}

function findSmartSafeHint(): { r: number; c: number } | null {
  const N = state.gridSize;
  if (!state.firstClickDone) {
    const mid = Math.floor(N / 2);
    return { r: mid, c: mid };
  }

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = state.cells[r]?.[c];
      if (!cell || !cell.revealed || cell.count === 0) continue;
      let flags = 0;
      const unrevealedSafe: { r: number; c: number }[] = [];
      forEachNeighbor(r, c, (nr, nc) => {
        const nb = state.cells[nr]?.[nc];
        if (!nb) return;
        if (nb.flagged) flags++;
        else if (!nb.revealed && !nb.mine) unrevealedSafe.push({ r: nr, c: nc });
      });
      if (flags === cell.count && unrevealedSafe[0]) {
        return unrevealedSafe[0];
      }
    }
  }

  const frontierSafe: { r: number; c: number }[] = [];
  const anySafe: { r: number; c: number }[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = state.cells[r]?.[c];
      if (!cell || cell.revealed || cell.mine || cell.flagged) continue;
      anySafe.push({ r, c });
      let touchesRevealed = false;
      forEachNeighbor(r, c, (nr, nc) => {
        if (state.cells[nr]?.[nc]?.revealed) touchesRevealed = true;
      });
      if (touchesRevealed) frontierSafe.push({ r, c });
    }
  }

  if (frontierSafe.length > 0) {
    return frontierSafe[Math.floor(Math.random() * frontierSafe.length)] ?? null;
  }
  if (anySafe.length > 0) {
    return anySafe[Math.floor(Math.random() * anySafe.length)] ?? null;
  }
  return null;
}

function showEndModal(isWin: boolean): void {
  const preset = DIFFICULTIES[state.diffIndex] ?? DIFFICULTIES[0]!;
  const modal = document.getElementById('endModal');
  const card = document.getElementById('endModalCard');
  const iconBadge = document.getElementById('endIconBadge');
  const title = document.getElementById('endTitle');
  const subtitle = document.getElementById('endSubtitle');
  const starContainer = document.getElementById('endStars');
  const nextBtn = document.getElementById('nextSectorBtn');

  if (subtitle) subtitle.textContent = `${preset.name} • ${preset.size}×${preset.size} Sector`;
  const endTime = document.getElementById('endTime');
  if (endTime) endTime.textContent = `${String(state.elapsedSeconds).padStart(3, '0')}s`;

  const safeTotal = preset.size * preset.size - preset.mines;
  let safeCleared = 0;
  for (let r = 0; r < preset.size; r++) {
    for (let c = 0; c < preset.size; c++) {
      const cell = state.cells[r]?.[c];
      if (cell && !cell.mine && cell.revealed) safeCleared++;
    }
  }
  const pct = Math.round((safeCleared / Math.max(1, safeTotal)) * 100);
  const endCleared = document.getElementById('endCleared');
  if (endCleared) endCleared.textContent = `${pct}%`;

  if (starContainer) starContainer.innerHTML = '';
  if (isWin) {
    if (card) {
      card.className =
        'glass-panel rounded-3xl max-w-sm w-full p-6 text-center border border-cyan-400/30 shadow-2xl shadow-cyan-500/20 transform transition-all';
    }
    if (iconBadge) {
      iconBadge.className =
        'inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-900/90 border border-cyan-400/35 mb-3 shadow-lg shadow-cyan-500/30 overflow-hidden';
    }
    if (title) {
      title.className =
        'gp-display-title text-2xl font-extrabold bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-transparent m-0';
      title.textContent = 'Sector Swept!';
    }

    let stars = 1;
    if (state.elapsedSeconds <= preset.parTime) stars = 3;
    else if (state.elapsedSeconds <= Math.round(preset.parTime * 1.5)) stars = 2;

    if (starContainer) {
      for (let i = 1; i <= 3; i++) {
        const earned = i <= stars;
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute(
          'class',
          `w-9 h-9 ${earned ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.65)]' : 'text-slate-700'}`,
        );
        svg.setAttribute('fill', 'currentColor');
        svg.innerHTML =
          '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>';
        starContainer.appendChild(svg);
      }
    }
    if (nextBtn) nextBtn.textContent = state.diffIndex < DIFFICULTIES.length - 1 ? 'Next Sector' : 'Cosmic Replay';
  } else {
    if (card) {
      card.className =
        'glass-panel rounded-3xl max-w-sm w-full p-6 text-center border border-rose-400/35 shadow-2xl shadow-rose-500/20 transform transition-all';
    }
    if (iconBadge) {
      iconBadge.className =
        'inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-purple-700 mb-3 shadow-lg shadow-rose-500/30 overflow-hidden';
    }
    if (title) {
      title.className =
        'gp-display-title text-2xl font-extrabold bg-gradient-to-r from-rose-300 via-pink-200 to-amber-200 bg-clip-text text-transparent m-0';
      title.textContent = 'Core Breached!';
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
    if (nextBtn) nextBtn.textContent = 'Next Sector';
  }

  modal?.classList.remove('hidden');
  modal?.classList.add('flex');
}

function resizeCanvas(): void {
  const wrapper = document.getElementById('canvasWrapper');
  if (!wrapper) return;
  const rect = wrapper.getBoundingClientRect();
  const w = Math.max(300, rect.width || window.innerWidth);
  const h = Math.max(260, rect.height || window.innerHeight * 0.72);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const insets = getHudSafeInsets(true);
  const safeW = Math.max(240, w - insets.safeLeft - insets.safeRight);
  const safeH = Math.max(200, h - insets.safeTop - insets.safeBottom);
  const minDim = Math.min(safeW, safeH * 1.04);
  const scaleFactor = minDim / (state.gridSize * 1.38 + 1.8);
  iso.tileW = Math.max(30, Math.min(76, scaleFactor * 1.38));
  iso.tileH = iso.tileW * 0.72;
  iso.blockH = iso.tileW * 0.28;
  iso.revealedH = iso.tileW * 0.055;
  iso.boardBaseH = iso.tileW * 0.14;

  iso.originX = insets.safeLeft + safeW * 0.5;
  iso.originY = insets.safeTop + safeH * 0.5 - state.gridSize * iso.tileH * 0.45;
}

function gridToScreen(r: number, c: number, z = 0): { x: number; y: number } {
  const x = iso.originX + (r - c) * (iso.tileW * 0.5);
  const y = iso.originY + (r + c) * (iso.tileH * 0.5) - z;
  return { x, y };
}

function screenToGrid(sx: number, sy: number, z = 0): { r: number; c: number } {
  const dx = sx - iso.originX;
  const dy = sy + z - iso.originY;
  const r = (dx / (iso.tileW * 0.5) + dy / (iso.tileH * 0.5)) * 0.5;
  const c = (dy / (iso.tileH * 0.5) - dx / (iso.tileW * 0.5)) * 0.5;
  return { r, c };
}

function spawnBurst(gr: number, gc: number, color: string, count = 12): void {
  const pos = gridToScreen(gr, gc, iso.blockH * 0.65);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1.2 + Math.random() * 2.8;
    state.particles.push({
      x: pos.x,
      y: pos.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.85,
      size: 2.2 + Math.random() * 2.6,
      color,
      alpha: 1,
      decay: 0.025 + Math.random() * 0.015,
    });
  }
}

function updateAndDrawParticles(): void {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    if (!p) continue;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.06;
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

function drawDiamondCrystal(x: number, y: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.72, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.72, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar4(x: number, y: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  const inner = r * 0.34;
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const ang = (i * Math.PI) / 4;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCosmicHalo(): void {
  const N = state.gridSize;
  const center = gridToScreen(N * 0.5, N * 0.5, 0);
  const rx = N * iso.tileW * 0.58;
  const ry = N * iso.tileH * 0.64;
  const fx = state.orbitFX;

  const breathe = 1 + 0.014 * Math.sin(state.time * 2.0);
  const flashRatio = fx.flashDuration > 0 ? Math.max(0, fx.flashTimer / fx.flashDuration) : 0;

  let primaryColor = '#38e8ff';
  let secondaryColor = '#a855f7';
  let accentColor = '#fbbf24';
  let sweepAlpha = 0.11;

  if (flashRatio > 0) {
    if (fx.flashType === 'optimal') {
      primaryColor = '#34d399';
      secondaryColor = '#38e8ff';
      accentColor = '#6ee7b7';
      sweepAlpha = 0.14 + 0.14 * flashRatio;
    } else if (fx.flashType === 'suboptimal') {
      primaryColor = '#fbbf24';
      secondaryColor = '#f59e0b';
      accentColor = '#fde047';
      sweepAlpha = 0.12 + 0.1 * flashRatio;
    } else if (fx.flashType === 'blocked') {
      primaryColor = '#f43f5e';
      secondaryColor = '#d946ef';
      accentColor = '#fb7185';
      sweepAlpha = 0.18 + 0.16 * flashRatio;
    } else if (fx.flashType === 'win') {
      primaryColor = '#38e8ff';
      secondaryColor = '#34d399';
      accentColor = '#fde047';
      sweepAlpha = 0.22;
    }
  }

  ctx.save();
  ctx.translate(center.x, center.y + iso.tileH * 0.08);

  const aura = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.24 * breathe);
  aura.addColorStop(
    0,
    flashRatio > 0 && fx.flashType === 'blocked' ? 'rgba(244, 63, 94, 0.16)' : 'rgba(56, 189, 248, 0.09)',
  );
  aura.addColorStop(
    0.6,
    flashRatio > 0 && fx.flashType === 'optimal' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(139, 92, 246, 0.07)',
  );
  aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.24 * breathe, ry * 1.24 * breathe, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(1, ry / rx);
  const sweepAngle = fx.outerAngle * 1.15;
  const beamSpan = 0.65;
  const radarGrad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.06 * breathe);
  radarGrad.addColorStop(0, 'rgba(56, 232, 255, 0)');
  radarGrad.addColorStop(0.65, flashRatio > 0 ? `${primaryColor}22` : `rgba(56, 232, 255, ${sweepAlpha})`);
  radarGrad.addColorStop(1, flashRatio > 0 ? `${secondaryColor}33` : 'rgba(168, 85, 247, 0.14)');

  ctx.fillStyle = radarGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, rx * 1.06 * breathe, sweepAngle - beamSpan, sweepAngle);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = primaryColor;
  ctx.globalAlpha = 0.32 + 0.35 * flashRatio;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(sweepAngle) * rx * 1.06 * breathe, Math.sin(sweepAngle) * rx * 1.06 * breathe);
  ctx.stroke();
  ctx.restore();

  for (const sw of fx.shockwaves) {
    if (sw.progress < 0) continue;
    const pad = 0.3 + sw.progress * 2.1;
    const cTop = gridToScreen(-pad, -pad, 0);
    const cRight = gridToScreen(N + pad, -pad, 0);
    const cBottom = gridToScreen(N + pad, N + pad, 0);
    const cLeft = gridToScreen(-pad, N + pad, 0);

    ctx.save();
    ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, (1 - sw.progress) * 0.72);
    ctx.lineWidth = Math.max(1.8, (1 - sw.progress) * 4.5);
    ctx.shadowColor = sw.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(cTop.x, cTop.y);
    ctx.lineTo(cRight.x, cRight.y);
    ctx.lineTo(cBottom.x, cBottom.y);
    ctx.lineTo(cLeft.x, cLeft.y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  const bracketOffset = 0.48 + 0.08 * Math.sin(state.time * 2.2) + 0.14 * flashRatio;
  const armLen = Math.max(1.1, N * 0.22);
  const corners = [
    { r: -bracketOffset, c: -bracketOffset, dr1: armLen, dc1: 0, dr2: 0, dc2: armLen, color: primaryColor },
    { r: N + bracketOffset, c: -bracketOffset, dr1: -armLen, dc1: 0, dr2: 0, dc2: armLen, color: secondaryColor },
    { r: N + bracketOffset, c: N + bracketOffset, dr1: -armLen, dc1: 0, dr2: 0, dc2: -armLen, color: accentColor },
    { r: -bracketOffset, c: N + bracketOffset, dr1: armLen, dc1: 0, dr2: 0, dc2: -armLen, color: primaryColor },
  ];

  ctx.save();
  ctx.setTransform(Math.min(window.devicePixelRatio || 1, 2), 0, 0, Math.min(window.devicePixelRatio || 1, 2), 0, 0);
  for (const br of corners) {
    const p0 = gridToScreen(br.r, br.c, 0);
    const p1 = gridToScreen(br.r + br.dr1, br.c + br.dc1, 0);
    const p2 = gridToScreen(br.r + br.dr2, br.c + br.dc2, 0);

    ctx.strokeStyle = flashRatio > 0.2 ? primaryColor : br.color;
    ctx.globalAlpha = 0.72 + 0.28 * flashRatio;
    ctx.lineWidth = Math.max(3, iso.tileW * 0.075);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = flashRatio > 0.2 ? primaryColor : br.color;
    ctx.shadowBlur = 14 + 10 * flashRatio;

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p0.x, p0.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.restore();

  for (const s of state.ambientStars) {
    const pulse = 0.78 + 0.22 * Math.sin(state.time * 2.4 + s.phase) + 0.2 * flashRatio;
    const floatY = Math.sin(state.time * 1.8 + s.phase) * 4.5;
    const sx = s.rx * (rx * 0.84);
    const sy = s.ry * (ry * 0.92) + floatY;
    const nodeColor =
      flashRatio > 0.25 && fx.flashType === 'blocked'
        ? '#fb7185'
        : flashRatio > 0.25 && fx.flashType === 'optimal'
        ? '#34d399'
        : s.color;

    if (s.type === 'diamond') {
      drawDiamondCrystal(sx, sy, s.size * pulse, nodeColor, 0.92);
    } else if (s.type === 'beacon') {
      ctx.save();
      ctx.strokeStyle = nodeColor;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.85;
      ctx.shadowColor = nodeColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = nodeColor;
      ctx.shadowColor = nodeColor;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawIsometricTray(): void {
  const N = state.gridSize;
  const pad = 0.18;
  const pTop = gridToScreen(-pad, -pad, 0);
  const pRight = gridToScreen(N + pad, -pad, 0);
  const pBottom = gridToScreen(N + pad, N + pad, 0);
  const pLeft = gridToScreen(-pad, N + pad, 0);

  const bLeft = gridToScreen(-pad, N + pad, -iso.boardBaseH);
  const bBottom = gridToScreen(N + pad, N + pad, -iso.boardBaseH);
  const bRight = gridToScreen(N + pad, -pad, -iso.boardBaseH);

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.beginPath();
  ctx.moveTo(bLeft.x, bLeft.y + 10);
  ctx.lineTo(bBottom.x, bBottom.y + 14);
  ctx.lineTo(bRight.x, bRight.y + 10);
  ctx.lineTo(pTop.x, pTop.y + 8);
  ctx.closePath();
  ctx.fill();

  const leftGrad = ctx.createLinearGradient(pLeft.x, pLeft.y, bBottom.x, bBottom.y);
  leftGrad.addColorStop(0, '#0ea5e9');
  leftGrad.addColorStop(1, '#3b82f6');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(pLeft.x, pLeft.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fill();

  const rightGrad = ctx.createLinearGradient(pBottom.x, pBottom.y, bRight.x, bRight.y);
  rightGrad.addColorStop(0, '#4f46e5');
  rightGrad.addColorStop(1, '#7e22ce');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(pBottom.x, pBottom.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pLeft.x, pLeft.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawMineBlock(r0: number, c0: number, r1: number, c1: number, exploded: boolean): void {
  const mat = BRAND_MATERIALS.crimson;
  const h = iso.blockH * (exploded ? 1.12 : 0.88);

  const bRight = gridToScreen(r1, c0, 0);
  const bBottom = gridToScreen(r1, c1, 0);
  const bLeft = gridToScreen(r0, c1, 0);

  const tTop = gridToScreen(r0, c0, h);
  const tRight = gridToScreen(r1, c0, h);
  const tBottom = gridToScreen(r1, c1, h);
  const tLeft = gridToScreen(r0, c1, h);

  ctx.save();
  ctx.fillStyle = mat.left;
  ctx.beginPath();
  ctx.moveTo(tLeft.x, tLeft.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = mat.right;
  ctx.beginPath();
  ctx.moveTo(tBottom.x, tBottom.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.closePath();
  ctx.fill();

  const topGrad = ctx.createLinearGradient(tTop.x, tTop.y, tBottom.x, tBottom.y);
  topGrad.addColorStop(0, mat.topLight);
  topGrad.addColorStop(1, mat.top);
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(tTop.x, tTop.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const cx = (tTop.x + tBottom.x) * 0.5;
  const cy = (tTop.y + tBottom.y) * 0.5;
  const coreR = iso.tileW * 0.14;
  drawStar4(cx, cy, coreR, '#ffffff', 0.96);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  drawStar4(0, 0, coreR * 0.78, '#fde047', 0.9);
  ctx.restore();

  ctx.restore();
}

function drawIsometricCell(cell: SweepCell): void {
  const { r, c } = cell;
  const gap = 0.055;
  const r0 = r + gap;
  const c0 = c + gap;
  const r1 = r + 1 - gap;
  const c1 = c + 1 - gap;

  const isHovered =
    !state.gameOver && !state.won && state.hoveredCell !== null && state.hoveredCell.r === r && state.hoveredCell.c === c;
  const isHinted =
    !state.gameOver && !state.won && state.hintCell !== null && state.hintCell.r === r && state.hintCell.c === c;

  let h = iso.revealedH + cell.visH * (iso.blockH - iso.revealedH);
  if (isHovered && !cell.revealed) {
    h += 4;
  }

  if (cell.revealed && cell.visH < 0.25) {
    const tTop = gridToScreen(r0, c0, iso.revealedH);
    const tRight = gridToScreen(r1, c0, iso.revealedH);
    const tBottom = gridToScreen(r1, c1, iso.revealedH);
    const tLeft = gridToScreen(r0, c1, iso.revealedH);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tTop.x, tTop.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(tBottom.x, tBottom.y);
    ctx.lineTo(tLeft.x, tLeft.y);
    ctx.closePath();

    if (cell.mine) {
      ctx.fillStyle = cell.exploded ? 'rgba(244, 63, 94, 0.45)' : 'rgba(190, 18, 60, 0.32)';
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawMineBlock(r0, c0, r1, c1, cell.exploded);
    } else {
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(30, 41, 59, 0.88)' : 'rgba(23, 33, 52, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isHovered && cell.count > 0 ? 'rgba(56, 232, 255, 0.45)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (cell.count > 0) {
        const center = gridToScreen(r + 0.5, c + 0.5, iso.revealedH + 1);
        const numColor = NUMBER_COLORS[cell.count] || '#ffffff';
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.transform(1, 0.72, -1, 0.72, 0, 0);
        ctx.font = `800 ${Math.max(12, Math.floor(iso.tileW * 0.34))}px "DM Mono", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = numColor;
        ctx.shadowColor = numColor;
        ctx.shadowBlur = 8;
        ctx.fillText(String(cell.count), 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    return;
  }

  let mat = BRAND_MATERIALS.royal;
  if (cell.flagged) {
    mat = BRAND_MATERIALS.cyanHero;
  } else if (isHinted) {
    mat = BRAND_MATERIALS.amber;
  }

  const bRight = gridToScreen(r1, c0, 0);
  const bBottom = gridToScreen(r1, c1, 0);
  const bLeft = gridToScreen(r0, c1, 0);

  const tTop = gridToScreen(r0, c0, h);
  const tRight = gridToScreen(r1, c0, h);
  const tBottom = gridToScreen(r1, c1, h);
  const tLeft = gridToScreen(r0, c1, h);

  ctx.save();

  const leftGrad = ctx.createLinearGradient(tLeft.x, tLeft.y, bBottom.x, bBottom.y);
  leftGrad.addColorStop(0, mat.left);
  leftGrad.addColorStop(1, mat.right);
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(tLeft.x, tLeft.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fill();

  const rightGrad = ctx.createLinearGradient(tBottom.x, tBottom.y, bRight.x, bRight.y);
  rightGrad.addColorStop(0, mat.right);
  rightGrad.addColorStop(1, '#091124');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(tBottom.x, tBottom.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.closePath();
  ctx.fill();

  const topGrad = ctx.createLinearGradient(tTop.x, tTop.y, tBottom.x, tBottom.y);
  topGrad.addColorStop(0, mat.topLight);
  topGrad.addColorStop(1, mat.top);
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(tTop.x, tTop.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isHinted ? '#fde047' : isHovered ? '#ffffff' : mat.edge;
  ctx.lineWidth = isHinted ? 2.6 : isHovered ? 2.0 : 1.1;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (cell.flagged) {
    const cx = (tTop.x + tBottom.x) * 0.5;
    const cy = (tTop.y + tBottom.y) * 0.5 - (2 + Math.sin(state.time * 4 + r + c) * 1.5);
    const pinR = iso.tileW * 0.115;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy - pinR * 0.38, pinR, Math.PI * 0.82, Math.PI * 2.18, false);
    ctx.lineTo(cx, cy + pinR * 1.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderLoop(): void {
  const dt = 0.016;
  state.time += dt;

  const fx = state.orbitFX;
  fx.outerAngle += (0.24 + fx.spinBoost) * dt;
  fx.innerAngle -= (0.38 + fx.spinBoost * 0.65) * dt;
  fx.spinBoost *= 0.92;

  if (fx.flashTimer > 0) {
    fx.flashTimer = Math.max(0, fx.flashTimer - dt);
    if (fx.flashTimer === 0) fx.flashType = null;
  }
  if (fx.shakeTimer > 0) {
    fx.shakeTimer = Math.max(0, fx.shakeTimer - dt);
  }
  for (let i = fx.shockwaves.length - 1; i >= 0; i--) {
    const sw = fx.shockwaves[i];
    if (!sw) continue;
    sw.progress += dt * 1.75;
    if (sw.progress >= 1) {
      fx.shockwaves.splice(i, 1);
    }
  }
  if (fx.collisionSpark) {
    fx.collisionSpark.timer -= dt;
    if (fx.collisionSpark.timer <= 0) fx.collisionSpark = null;
  }

  for (let r = 0; r < state.gridSize; r++) {
    for (let c = 0; c < state.gridSize; c++) {
      const cell = state.cells[r]?.[c];
      if (!cell) continue;
      if (cell.revealed) {
        if (cell.waveDelay > 0) {
          cell.waveDelay = Math.max(0, cell.waveDelay - dt);
        } else {
          cell.visH += (0 - cell.visH) * 0.28;
        }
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
    const decay = fx.shakeTimer / 0.36;
    const shakeX = Math.sin(state.time * 68) * fx.shakeMagnitude * decay;
    const shakeY = Math.cos(state.time * 54) * (fx.shakeMagnitude * 0.35) * decay;
    ctx.translate(shakeX, shakeY);
  }

  drawCosmicHalo();
  drawIsometricTray();

  for (let sum = 0; sum <= (state.gridSize - 1) * 2; sum++) {
    for (let r = 0; r < state.gridSize; r++) {
      const c = sum - r;
      if (c >= 0 && c < state.gridSize) {
        const cell = state.cells[r]?.[c];
        if (cell) drawIsometricCell(cell);
      }
    }
  }

  if (fx.collisionSpark) {
    const sp = gridToScreen(fx.collisionSpark.r, fx.collisionSpark.c, iso.blockH * 0.6);
    const ratio = Math.max(0, fx.collisionSpark.timer / 0.55);
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, (1 - ratio) * 32 + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  updateAndDrawParticles();

  ctx.restore();
  requestAnimationFrame(renderLoop);
}

function getPointerPos(evt: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: evt.clientX - rect.left,
    y: evt.clientY - rect.top,
  };
}

function hitTestCell(sx: number, sy: number): { r: number; c: number } | null {
  for (const zTest of [iso.blockH * 0.85, iso.revealedH]) {
    const g = screenToGrid(sx, sy, zTest);
    const r = Math.floor(g.r);
    const c = Math.floor(g.c);
    if (r >= 0 && r < state.gridSize && c >= 0 && c < state.gridSize) {
      return { r, c };
    }
  }
  return null;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  cosmicPlaylist.resumeIfEnabled();
  if (state.gameOver || state.won) return;

  const pos = getPointerPos(e);
  state.pointerDownPos = pos;
  state.longPressTriggered = false;

  const hit = hitTestCell(pos.x, pos.y);
  if (!hit) return;

  if (e.button === 2) {
    toggleFlag(hit.r, hit.c);
    return;
  }

  if (state.longPressTimer) clearTimeout(state.longPressTimer);
  state.longPressTimer = setTimeout(() => {
    state.longPressTriggered = true;
    toggleFlag(hit.r, hit.c);
  }, 360);
});

canvas.addEventListener('pointermove', (e) => {
  const pos = getPointerPos(e);
  if (state.pointerDownPos && state.longPressTimer) {
    if (Math.hypot(pos.x - state.pointerDownPos.x, pos.y - state.pointerDownPos.y) > 10) {
      clearTimeout(state.longPressTimer);
      state.longPressTimer = null;
    }
  }
  state.hoveredCell = hitTestCell(pos.x, pos.y);
});

canvas.addEventListener('pointerup', (e) => {
  if (state.longPressTimer) {
    clearTimeout(state.longPressTimer);
    state.longPressTimer = null;
  }
  if (state.gameOver || state.won || e.button === 2 || state.longPressTriggered) {
    state.pointerDownPos = null;
    return;
  }

  const pos = getPointerPos(e);
  const hit = hitTestCell(pos.x, pos.y);
  state.pointerDownPos = null;
  if (!hit) return;

  if (state.inputMode === 'flag') {
    toggleFlag(hit.r, hit.c);
  } else {
    revealCell(hit.r, hit.c);
  }
});

canvas.addEventListener('pointerleave', () => {
  state.hoveredCell = null;
  if (state.longPressTimer) {
    clearTimeout(state.longPressTimer);
    state.longPressTimer = null;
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
      if (!adultSound.isMuted() && !sfx.muted) {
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

function bootGame(): void {
  const iconSvg = getGameIconSvg('minefield');
  const brand = document.getElementById('gameBrandIcon');
  if (brand) brand.innerHTML = iconSvg;
  const endBadge = document.getElementById('endIconBadge');
  if (endBadge) endBadge.innerHTML = iconSvg;

  bindFullscreenButton(document.getElementById('fullscreenBtn'), { targetEl: document.documentElement });
  initPlaylistControls();

  document.getElementById('modeToggleBtn')?.addEventListener('click', () => {
    state.inputMode = state.inputMode === 'dig' ? 'flag' : 'dig';
    sfx.playSelect();
    updateInputModeUI();
  });

  document.getElementById('resetBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    startSector(state.diffIndex);
  });

  document.getElementById('hintBtn')?.addEventListener('click', () => {
    if (state.gameOver || state.won) return;
    const safe = findSmartSafeHint();
    if (safe) {
      state.hintCell = safe;
      sfx.playHint();
      updateHUD();
    }
  });

  document.getElementById('muteBtn')?.addEventListener('click', () => {
    const nextEnabled = adultSound.isMuted();
    sfx.muted = !nextEnabled;
    adultSound.setMuted(!nextEnabled);
    syncSoundUI();
    if (nextEnabled) {
      sfx.playSelect();
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
  });

  document.getElementById('inspectBoardBtn')?.addEventListener('click', () => {
    const modal = document.getElementById('endModal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    updateHUD();
  });

  document.getElementById('shareBtn')?.addEventListener('click', () => {
    const preset = DIFFICULTIES[state.diffIndex] ?? DIFFICULTIES[0]!;
    const text = `GAMEPAD.win SweepIt (${preset.name} ${preset.size}×${preset.size})\n${state.won ? 'Cleared' : 'Attempted'} in ${state.elapsedSeconds}s\nhttps://play.gamepad.win/puzzles/sweepit`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    const btn = document.getElementById('shareBtn');
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = prev || 'Share Recap';
      }, 1500);
    }
  });

  document.getElementById('replaySectorBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    startSector(state.diffIndex);
  });

  document.getElementById('nextSectorBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    const nextIdx = (state.diffIndex + 1) % DIFFICULTIES.length;
    startSector(nextIdx);
  });

  window.addEventListener('resize', resizeCanvas);
  const canvasWrapper = document.getElementById('canvasWrapper');
  if (canvasWrapper && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resizeCanvas()).observe(canvasWrapper);
  }

  initAmbientStars();
  updateInputModeUI();
  startSector(3);
  requestAnimationFrame(renderLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
