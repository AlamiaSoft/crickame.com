import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  type CosmicSynthTrack,
  GRIDLOCK_ISO_LEVELS,
  type GridlockIsoBlock,
  type GridlockIsoBlockType,
  type GridlockIsoMove,
  type GridlockIsoValidMove,
  computeGridlockIsoScore,
  getDailyGridlockIsoLevelIndex,
  getGridlockIsoBakedHint,
  getGridlockIsoValidMoves,
} from '@crickiq/game-engine';
import {
  hitTestFloorCell,
  hitTestIsoBlocks,
  normalizeCanvasPointer,
  sortBlocksBackToFront,
} from './gridlock-hit-test';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { isFeedAttractMode } from '../services/feed-embed';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'gridlock',
      backHref: '/puzzles',
      primaryMetric: { label: 'Moves', selector: '#moveCountDisplay' },
      secondaryMetric: { label: 'Par', selector: '#parCountDisplay' },
      menuSelectors: ['#resetBtn', '#fullscreenBtn', '#levelPills'],
      settingsSelectors: ['#trackSelect', '#muteBtn'],
      toolSelectors: ['#undoBtn', '#hintBtn'],
      statusSelector: '#levelSubtitle',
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

let activeStudioProject = hydrateActiveStudioProject('gridlock', (hydrated) => {
  activeStudioProject = hydrated;
  studioWorldOverride = resolveWorldSpecOverride(hydrated);
  applyDomThemeOverride(hydrated);
  mountStudioRemixBanner(hydrated, '/puzzles/gridlock');
});
let studioWorldOverride = resolveWorldSpecOverride(activeStudioProject);
let attractMode = isFeedAttractMode();
if (activeStudioProject) {
  applyDomThemeOverride(activeStudioProject);
  mountStudioRemixBanner(activeStudioProject, '/puzzles/gridlock');
}

interface VisualBlock extends GridlockIsoBlock {
  visR: number;
  visC: number;
  liftZ: number;
}

interface HistoryMove {
  blockId: string;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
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

interface AmbientStar {
  rx: number;
  ry: number;
  size: number;
  color: string;
  type: 'star4' | 'tri' | 'dot';
  phase: number;
  rot?: number;
}

interface BlockStyle {
  top: string;
  topLight: string;
  left: string;
  right: string;
  edge: string;
  glow: string;
}

const BLOCK_STYLES: Record<GridlockIsoBlockType, BlockStyle> = {
  key: {
    top: '#38e8ff',
    topLight: '#b5fbff',
    left: '#0284c7',
    right: '#1e3a8a',
    edge: '#e0fcff',
    glow: 'rgba(56, 232, 255, 0.55)',
  },
  royal: {
    top: '#2563eb',
    topLight: '#60a5fa',
    left: '#1d4ed8',
    right: '#172554',
    edge: '#93c5fd',
    glow: 'rgba(59, 130, 246, 0.3)',
  },
  violet: {
    top: '#9333ea',
    topLight: '#c084fc',
    left: '#7e22ce',
    right: '#3b0764',
    edge: '#e9d5ff',
    glow: 'rgba(168, 85, 247, 0.3)',
  },
  cyan: {
    top: '#0891b2',
    topLight: '#22d3ee',
    left: '#0e7490',
    right: '#083344',
    edge: '#a5f3fc',
    glow: 'rgba(34, 211, 238, 0.25)',
  },
  amber: {
    top: '#d97706',
    topLight: '#fbbf24',
    left: '#b45309',
    right: '#451a03',
    edge: '#fef3c7',
    glow: 'rgba(251, 191, 36, 0.3)',
  },
};

class GridlockSoundFX {
  private ctx: AudioContext | null = null;
  muted = false;

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore blocked audio context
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
    this.playTone(520, 'sine', 0.09, 0.07);
  }

  playSlide(steps = 1): void {
    this.playTone(280 + steps * 45, 'triangle', 0.14, 0.1);
  }

  playOptimalMove(steps = 1): void {
    this.playTone(440 + steps * 40, 'triangle', 0.14, 0.09, 0);
    this.playTone(659.25 + steps * 40, 'sine', 0.18, 0.08, 0.05);
  }

  playOffPathMove(): void {
    this.playTone(310, 'sine', 0.14, 0.08, 0);
    this.playTone(275, 'sine', 0.16, 0.07, 0.05);
  }

  playBlocked(): void {
    this.playTone(155, 'sawtooth', 0.11, 0.075, 0);
    this.playTone(118, 'triangle', 0.13, 0.08, 0.04);
  }

  playHint(): void {
    this.playTone(587.33, 'sine', 0.22, 0.09, 0);
    this.playTone(880, 'sine', 0.28, 0.09, 0.09);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 'triangle', 0.28, 0.11, idx * 0.08);
    });
  }
}

const sfx = new GridlockSoundFX();

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const utcDateKey = new Date().toISOString().slice(0, 10);
const dailyLevelIndex = getDailyGridlockIsoLevelIndex(utcDateKey);

const state = {
  levelIndex: dailyLevelIndex,
  mode: 'daily' as 'daily' | 'practice',
  completedLevels: new Set<number>(),
  gridSize: 3,
  exit: { r: 2, c: 2 },
  blocks: [] as VisualBlock[],
  history: [] as HistoryMove[],
  moves: 0,
  par: 8,
  runStartedAtMs: Date.now(),
  selectedBlockId: 'key',
  hoveredBlockId: null as string | null,
  validMoves: [] as GridlockIsoValidMove[],
  drag: {
    active: false,
    blockId: null as string | null,
    startX: 0,
    startY: 0,
    origR: 0,
    origC: 0,
    previewR: 0,
    previewC: 0,
    blockedTriggered: false,
  },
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
  won: false,
  hintActive: false,
  hintMove: null as GridlockIsoMove | null,
  hintIsUndo: false,
};

const iso = {
  originX: 0,
  originY: 0,
  tileW: 96,
  tileH: 52,
  blockH: 42,
  boardBaseH: 18,
};

function initAmbientStars(): void {
  state.ambientStars = [
    { rx: -1.45, ry: -0.78, size: 11, color: '#60a5fa', type: 'star4', phase: 0.2 },
    { rx: -1.72, ry: -0.25, size: 9, color: '#38bdf8', type: 'tri', phase: 1.4, rot: -0.4 },
    { rx: 1.42, ry: -0.95, size: 17, color: '#facc15', type: 'star4', phase: 0.9 },
    { rx: 0.88, ry: -1.25, size: 5, color: '#fde047', type: 'dot', phase: 2.1 },
    { rx: 1.78, ry: -0.45, size: 10, color: '#e879f9', type: 'tri', phase: 1.8, rot: 0.5 },
    { rx: 1.62, ry: 0.72, size: 6, color: '#f472b6', type: 'dot', phase: 0.6 },
    { rx: -1.35, ry: 0.85, size: 7, color: '#38e8ff', type: 'star4', phase: 2.7 },
  ];
}

function renderLevelPills(): void {
  const container = document.getElementById('levelPills');
  if (!container) return;
  container.innerHTML = '';

  const dailyBtn = document.createElement('button');
  dailyBtn.type = 'button';
  const isDaily = state.mode === 'daily';
  dailyBtn.className = `btn-pill h-8 px-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 border cursor-pointer shrink-0 ${
    isDaily
      ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 border-amber-200 shadow-md shadow-amber-500/25'
      : 'bg-slate-900/80 text-amber-300 border-amber-500/30 hover:border-amber-400/60'
  }`;
  dailyBtn.textContent = 'Daily';
  dailyBtn.title = `Today's Daily Puzzle (${utcDateKey})`;
  dailyBtn.addEventListener('click', () => {
    sfx.playSelect();
    loadLevel(dailyLevelIndex, 'daily');
    resizeCanvas();
  });
  container.appendChild(dailyBtn);

  const select = document.createElement('select');
  select.id = 'levelSelect';
  select.setAttribute('aria-label', 'Select GridLock level');
  select.className =
    'h-8 px-2.5 rounded-xl text-[11px] font-bold bg-slate-900/90 text-slate-100 border border-slate-700/80 hover:border-cyan-400/60 focus:outline-none focus:border-cyan-400 cursor-pointer max-w-[180px]';
  GRIDLOCK_ISO_LEVELS.forEach((lvl, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    const doneMark = state.completedLevels.has(idx) ? '✓ ' : '';
    opt.textContent = `${doneMark}${lvl.id}. ${lvl.name} (${lvl.size}×${lvl.size})`;
    opt.selected = idx === state.levelIndex;
    select.appendChild(opt);
  });
  select.addEventListener('change', () => {
    const nextIdx = Number(select.value);
    if (Number.isFinite(nextIdx) && nextIdx >= 0 && nextIdx < GRIDLOCK_ISO_LEVELS.length) {
      sfx.playSelect();
      loadLevel(nextIdx, 'practice');
      resizeCanvas();
    }
  });
  container.appendChild(select);
}

function loadLevel(idx: number, mode: 'daily' | 'practice' = state.mode): void {
  const lvl = GRIDLOCK_ISO_LEVELS[idx];
  if (!lvl) return;
  state.levelIndex = idx;
  state.mode = mode;
  // Zero-solver verification: trust seed-time baked solution[]
  const isValid = Array.isArray(lvl.solution) && lvl.solution.length > 0;
  state.gridSize = lvl.size;
  state.exit = { r: lvl.exit.r, c: lvl.exit.c };
  state.par = lvl.par;
  state.moves = 0;
  state.history = [];
  state.won = false;
  state.runStartedAtMs = Date.now();
  state.hintActive = false;
  state.hintMove = null;
  state.hintIsUndo = false;
  state.selectedBlockId = 'key';
  state.drag.active = false;
  state.drag.blockedTriggered = false;
  state.orbitFX.flashType = null;
  state.orbitFX.flashTimer = 0;
  state.orbitFX.shakeTimer = 0;
  state.orbitFX.spinBoost = 0;
  state.orbitFX.shockwaves = [];
  state.orbitFX.collisionSpark = null;
  hideMoveFeedbackPill();

  state.blocks = lvl.blocks.map((b) => ({
    ...b,
    visR: b.r,
    visC: b.c,
    liftZ: b.type === 'key' ? 28 : 0,
  }));

  const winModal = document.getElementById('winModal');
  winModal?.classList.add('hidden');
  winModal?.classList.remove('flex');

  void startTrackedGameRun('gridlock', mode);
  computeValidMoves();
  renderLevelPills();
  updateHUD(isValid);
}

function updateHUD(isValid = true): void {
  const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
  if (!lvl) return;
  const modeTag = state.mode === 'daily' ? 'Daily • ' : '';
  const sub = document.getElementById('levelSubtitle');
  if (sub) sub.textContent = `${modeTag}Level ${lvl.id} • ${lvl.name} (${lvl.size}×${lvl.size})`;
  const mv = document.getElementById('moveCountDisplay');
  if (mv) mv.textContent = String(state.moves);
  const parEl = document.getElementById('parCountDisplay');
  if (parEl) parEl.textContent = String(state.par);

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = state.history.length === 0 || state.won;

  const badge = document.getElementById('verifiedBadge');
  if (badge) {
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${isValid ? 'bg-emerald-400' : 'bg-amber-400'}"></span> ${isValid ? 'Verified' : 'Custom'} • Par ${lvl.par}`;
  }

  const objEl = document.getElementById('objectiveText');
  if (!objEl) return;

  if (state.won) {
    objEl.innerHTML = `<span class="text-emerald-300 font-bold">Grid Unlocked!</span> Inspecting 3D board • <button id="reopenWinBtn" type="button" class="underline text-cyan-300 font-bold hover:text-white ml-1 cursor-pointer bg-transparent border-0 p-0">Summary</button>`;
    document.getElementById('reopenWinBtn')?.addEventListener('click', () => {
      const modal = document.getElementById('winModal');
      modal?.classList.remove('hidden');
      modal?.classList.add('flex');
    });
  } else if (state.hintActive && state.hintMove) {
    const b = state.blocks.find((item) => item.id === state.hintMove!.blockId);
    const label = b ? b.type.charAt(0).toUpperCase() + b.type.slice(1) : 'highlighted';
    if (state.hintIsUndo) {
      objEl.innerHTML = `<span class="text-amber-300 font-semibold">Off-path — Undo:</span> Slide <strong class="text-white">${label}</strong> back to the golden ring`;
    } else {
      objEl.innerHTML = `<span class="text-amber-300 font-semibold">Hint:</span> Slide <strong class="text-white">${label}</strong> block to the golden ring`;
    }
  } else {
    objEl.innerHTML = `Slide the <strong class="text-cyan-300">Key Cube</strong> onto the glowing <strong class="text-amber-300">Exit Pad</strong>`;
  }
}

function computeValidMoves(): void {
  const blk = state.blocks.find((b) => b.id === state.selectedBlockId);
  state.validMoves = getGridlockIsoValidMoves(state.gridSize, state.blocks, blk);
}

function showMoveFeedbackPill(type: 'optimal' | 'suboptimal' | 'blocked', text: string): void {
  const pill = document.getElementById('moveFeedbackPill');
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
    hideMoveFeedbackPill();
  }, 1500);
}

function hideMoveFeedbackPill(): void {
  const pill = document.getElementById('moveFeedbackPill');
  if (!pill) return;
  pill.classList.add('hidden');
  pill.classList.remove('inline-flex');
}

function triggerOrbitReaction(
  type: 'optimal' | 'suboptimal' | 'blocked' | 'win',
  opts: { dirSign?: number; sparkR?: number; sparkC?: number; reason?: string } = {},
): void {
  const fx = state.orbitFX;
  fx.flashType = type;

  if (type === 'optimal') {
    fx.flashDuration = 0.55;
    fx.flashTimer = 0.55;
    fx.spinBoost = (opts.dirSign || 1) * 3.6;
    fx.shockwaves.push({ progress: 0, color: '#34d399' });
    showMoveFeedbackPill('optimal', 'Optimal Path +');
  } else if (type === 'suboptimal') {
    fx.flashDuration = 0.45;
    fx.flashTimer = 0.45;
    fx.spinBoost = (opts.dirSign || -1) * 1.4;
    showMoveFeedbackPill('suboptimal', 'Off-Par Drift');
  } else if (type === 'blocked') {
    fx.flashDuration = 0.42;
    fx.flashTimer = 0.42;
    fx.shakeTimer = 0.34;
    fx.shakeMagnitude = 8.5;
    if (typeof opts.sparkR === 'number' && typeof opts.sparkC === 'number') {
      fx.collisionSpark = { r: opts.sparkR, c: opts.sparkC, timer: 0.45 };
      spawnBurst(opts.sparkR, opts.sparkC, '#fb7185', 9);
    }
    sfx.playBlocked();
    showMoveFeedbackPill('blocked', opts.reason || 'Blocked');
  } else if (type === 'win') {
    fx.flashDuration = 2.4;
    fx.flashTimer = 2.4;
    fx.spinBoost = 6.5;
    fx.shockwaves.push({ progress: 0, color: '#38e8ff' });
    fx.shockwaves.push({ progress: -0.22, color: '#fbbf24' });
    showMoveFeedbackPill('optimal', 'Grid Unlocked!');
  }
}

function executeMove(blockId: string, newR: number, newC: number): boolean {
  const blk = state.blocks.find((b) => b.id === blockId);
  if (!blk) return false;
  if (blk.r === newR && blk.c === newC) return false;

  const legal = getGridlockIsoValidMoves(state.gridSize, state.blocks, blk);
  const match = legal.find((m) => m.r === newR && m.c === newC);
  if (!match) {
    triggerOrbitReaction('blocked', {
      sparkR: blk.r + blk.h * 0.5,
      sparkC: blk.c + blk.w * 0.5,
      reason: 'Blocked',
    });
    return false;
  }

  const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
  if (!lvl) return false;
  const beforeHint = getGridlockIsoBakedHint(lvl, state.blocks, state.history);
  const distBefore = beforeHint.onPathDistance;

  state.history.push({
    blockId: blk.id,
    fromR: blk.r,
    fromC: blk.c,
    toR: newR,
    toC: newC,
  });

  const dirSign = newR - blk.r + (newC - blk.c) >= 0 ? 1 : -1;
  blk.r = newR;
  blk.c = newC;
  state.moves += 1;
  state.hintActive = false;
  state.hintMove = null;
  state.hintIsUndo = false;

  const afterHint = getGridlockIsoBakedHint(lvl, state.blocks, state.history);
  const distAfter = afterHint.onPathDistance;
  const isWinMove = blk.type === 'key' && blk.r === state.exit.r && blk.c === state.exit.c;

  if (!isWinMove) {
    const improved =
      distBefore !== null && distAfter !== null
        ? distAfter < distBefore
        : distAfter !== null && distBefore === null;
    if (improved) {
      sfx.playOptimalMove(match.steps);
      triggerOrbitReaction('optimal', { dirSign });
      spawnBurst(newR + blk.h * 0.5, newC + blk.w * 0.5, '#34d399', 12);
    } else if (distAfter !== null) {
      sfx.playSlide(match.steps);
      spawnBurst(newR + blk.h * 0.5, newC + blk.w * 0.5, '#38bdf8', 6);
    } else {
      sfx.playOffPathMove();
      triggerOrbitReaction('suboptimal', { dirSign });
      spawnBurst(newR + blk.h * 0.5, newC + blk.w * 0.5, '#fbbf24', 8);
    }
  }

  computeValidMoves();
  updateHUD();
  checkWinCondition();
  return true;
}

function undoMove(): void {
  if (state.history.length === 0 || state.won) return;
  const last = state.history.pop()!;
  const blk = state.blocks.find((b) => b.id === last.blockId);
  if (blk) {
    blk.r = last.fromR;
    blk.c = last.fromC;
    state.selectedBlockId = blk.id;
  }
  state.moves = Math.max(0, state.moves - 1);
  state.hintActive = false;
  state.hintMove = null;
  state.hintIsUndo = false;
  sfx.playSlide(1);
  computeValidMoves();
  updateHUD();
}

function checkWinCondition(): void {
  const keyBlk = state.blocks.find((b) => b.type === 'key');
  if (!keyBlk) return;
  if (keyBlk.r === state.exit.r && keyBlk.c === state.exit.c) {
    state.won = true;
    state.completedLevels.add(state.levelIndex);
    renderLevelPills();
    updateHUD();
    sfx.playWin();
    triggerOrbitReaction('win');
    spawnBurst(state.exit.r + 0.5, state.exit.c + 0.5, '#38e8ff', 28);
    spawnBurst(state.exit.r + 0.5, state.exit.c + 0.5, '#fbbf24', 22);

    const elapsedSeconds = Math.max(1, Math.round((Date.now() - state.runStartedAtMs) / 1000));
    const score = computeGridlockIsoScore(state.moves, state.par, elapsedSeconds);
    if (attractMode) {
      return;
    }
    const mountEl = document.getElementById('winScoreReport');
    void reportGameScore({
      gameId: 'gridlock',
      rawScore: score,
      won: true,
      mode: state.mode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `gridlock-${state.mode}-${utcDateKey}-l${state.levelIndex}-${state.runStartedAtMs}`,
      mountEl,
    });

    setTimeout(() => showWinModal(score), 520);
  }
}

function showWinModal(score: number): void {
  const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
  if (!lvl) return;
  const winSub = document.getElementById('winSubtitle');
  if (winSub) winSub.textContent = `${state.mode === 'daily' ? 'Daily • ' : ''}Level ${lvl.id} • ${lvl.name}`;
  const winMoves = document.getElementById('winMoves');
  if (winMoves) winMoves.textContent = String(state.moves);
  const winPar = document.getElementById('winPar');
  if (winPar) winPar.textContent = String(state.par);
  const winScore = document.getElementById('winScore');
  if (winScore) winScore.textContent = String(score);

  let stars = 1;
  if (state.moves <= state.par) stars = 3;
  else if (state.moves <= state.par + 2) stars = 2;

  const starContainer = document.getElementById('winStars');
  if (starContainer) {
    starContainer.innerHTML = '';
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

  const nextBtn = document.getElementById('nextLevelBtn');
  if (nextBtn) {
    nextBtn.textContent = state.levelIndex < GRIDLOCK_ISO_LEVELS.length - 1 ? 'Next Level' : 'Play Again';
  }

  const modal = document.getElementById('winModal');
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
  const fitW = safeW / (state.gridSize * 1.1 + 0.8);
  const fitH = safeH / (state.gridSize * 0.62 + 1.15);
  iso.tileW = Math.max(34, Math.min(112, Math.min(fitW, fitH)));
  iso.tileH = iso.tileW * 0.54;
  iso.blockH = iso.tileW * 0.44;
  iso.boardBaseH = iso.tileW * 0.19;

  iso.originX = insets.safeLeft + safeW * 0.5;
  iso.originY = insets.safeTop + safeH * 0.5 - state.gridSize * iso.tileH * 0.42;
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
  const pos = gridToScreen(gr, gc, iso.blockH * 0.6);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1.2 + Math.random() * 2.8;
    state.particles.push({
      x: pos.x,
      y: pos.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      size: 2.2 + Math.random() * 2.8,
      color,
      alpha: 1,
      decay: 0.024 + Math.random() * 0.015,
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
    ctx.globalAlpha = Math.max(0, p.alpha * 0.35);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawStar4(x: number, y: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.fillStyle = color;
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
  ctx.globalAlpha = alpha * 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.45, 1.45);
  ctx.translate(-x, -y);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.restore();
}

function drawCosmicHalo(): void {
  const center = gridToScreen(state.gridSize * 0.5, state.gridSize * 0.5, 0);
  const rx = state.gridSize * iso.tileW * 0.64;
  const ry = state.gridSize * iso.tileH * 0.88;
  const fx = state.orbitFX;

  const breathe = 1 + 0.018 * Math.sin(state.time * 2.2);
  const flashRatio = fx.flashDuration > 0 ? Math.max(0, fx.flashTimer / fx.flashDuration) : 0;

  let arc1Start = 'rgba(56, 232, 255, 0.78)';
  let arc1Mid = 'rgba(168, 85, 247, 0.82)';
  let arc2Start = 'rgba(56, 232, 255, 0.88)';
  let arc2Mid = 'rgba(168, 85, 247, 0.85)';
  let arc2End = 'rgba(251, 191, 36, 0.94)';
  let glowColor = '#a855f7';
  let glowBlur = 18;

  if (flashRatio > 0) {
    if (fx.flashType === 'optimal') {
      arc1Start = `rgba(52, 211, 153, ${0.75 + 0.25 * flashRatio})`;
      arc1Mid = `rgba(56, 232, 255, ${0.8 + 0.2 * flashRatio})`;
      arc2Start = `rgba(16, 185, 129, ${0.85 + 0.15 * flashRatio})`;
      arc2Mid = `rgba(52, 211, 153, ${0.85 + 0.15 * flashRatio})`;
      arc2End = `rgba(103, 232, 249, ${0.9 + 0.1 * flashRatio})`;
      glowColor = '#10b981';
      glowBlur = 24 + 14 * flashRatio;
    } else if (fx.flashType === 'suboptimal') {
      arc1Start = `rgba(251, 191, 36, ${0.72 + 0.25 * flashRatio})`;
      arc1Mid = `rgba(245, 158, 11, ${0.75 + 0.25 * flashRatio})`;
      arc2Start = `rgba(251, 191, 36, ${0.8 + 0.2 * flashRatio})`;
      arc2Mid = `rgba(217, 119, 6, ${0.8 + 0.2 * flashRatio})`;
      arc2End = `rgba(253, 224, 71, ${0.9 + 0.1 * flashRatio})`;
      glowColor = '#f59e0b';
      glowBlur = 22 + 8 * flashRatio;
    } else if (fx.flashType === 'blocked') {
      arc1Start = `rgba(244, 63, 94, ${0.8 + 0.2 * flashRatio})`;
      arc1Mid = `rgba(217, 70, 239, ${0.8 + 0.2 * flashRatio})`;
      arc2Start = `rgba(225, 29, 72, ${0.85 + 0.15 * flashRatio})`;
      arc2Mid = `rgba(244, 63, 94, ${0.85 + 0.15 * flashRatio})`;
      arc2End = `rgba(232, 121, 249, ${0.85 + 0.15 * flashRatio})`;
      glowColor = '#f43f5e';
      glowBlur = 26 + 12 * flashRatio;
    } else if (fx.flashType === 'win') {
      arc1Start = '#38e8ff';
      arc1Mid = '#fde047';
      arc2Start = '#34d399';
      arc2Mid = '#38e8ff';
      arc2End = '#fbbf24';
      glowColor = '#fde047';
      glowBlur = 32;
    }
  }

  ctx.save();
  ctx.translate(center.x, center.y + iso.tileH * 0.15);

  const aura = ctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx * 1.28 * breathe);
  aura.addColorStop(0, flashRatio > 0 && fx.flashType === 'blocked' ? 'rgba(244, 63, 94, 0.16)' : 'rgba(56, 189, 248, 0.11)');
  aura.addColorStop(0.55, flashRatio > 0 && fx.flashType === 'optimal' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(168, 85, 247, 0.08)');
  aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.28 * breathe, ry * 1.28 * breathe, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const sw of fx.shockwaves) {
    if (sw.progress < 0) continue;
    const swScale = 1 + sw.progress * 0.45;
    const swAlpha = Math.max(0, 1 - sw.progress);
    const lw = Math.max(2, (1 - sw.progress) * 5);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = swAlpha * 0.24;
    ctx.lineWidth = lw * 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * swScale, ry * swScale, -0.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = swAlpha * 0.78;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(-0.12 + fx.outerAngle);
  const outerRx = rx * breathe;
  const outerRy = ry * breathe;

  const topGrad = ctx.createLinearGradient(-outerRx, -outerRy * 0.3, outerRx, -outerRy * 0.2);
  topGrad.addColorStop(0, 'rgba(56, 232, 255, 0.05)');
  topGrad.addColorStop(0.3, arc1Start);
  topGrad.addColorStop(0.7, arc1Mid);
  topGrad.addColorStop(1, 'rgba(192, 132, 252, 0.08)');

  const topWidth = Math.max(7, iso.tileW * (0.12 + 0.025 * flashRatio));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, -outerRy * 0.06, outerRx, outerRy, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.save();
  ctx.strokeStyle = glowColor;
  ctx.globalAlpha = 0.22 + 0.1 * (glowBlur / 32);
  ctx.lineWidth = topWidth * 2.05;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = topGrad;
  ctx.lineWidth = topWidth;
  ctx.stroke();

  const botGrad = ctx.createLinearGradient(-outerRx, outerRy * 0.2, outerRx, 0);
  botGrad.addColorStop(0, arc2Start);
  botGrad.addColorStop(0.52, arc2Mid);
  botGrad.addColorStop(0.85, arc2End);
  botGrad.addColorStop(1, 'rgba(251, 191, 36, 0.1)');

  const botWidth = Math.max(8, iso.tileW * (0.14 + 0.03 * flashRatio));
  ctx.beginPath();
  ctx.ellipse(0, outerRy * 0.04, outerRx * 1.03, outerRy * 0.98, 0, Math.PI * 0.06, Math.PI * 0.94);
  ctx.save();
  ctx.strokeStyle = glowColor;
  ctx.globalAlpha = 0.24 + 0.1 * (glowBlur / 32);
  ctx.lineWidth = botWidth * 2.0;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = botGrad;
  ctx.lineWidth = botWidth;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(-0.12 + fx.innerAngle);
  const innerRx = rx * 0.91 * breathe;
  const innerRy = ry * 0.91 * breathe;
  ctx.strokeStyle = flashRatio > 0 ? glowColor : 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = Math.max(2, iso.tileW * 0.03);
  ctx.lineCap = 'round';
  ctx.setLineDash([innerRx * 0.42, innerRx * 0.55]);
  ctx.beginPath();
  ctx.ellipse(0, 0, innerRx, innerRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const starOrbitAngle = fx.outerAngle * 0.55;
  const cosA = Math.cos(starOrbitAngle);
  const sinA = Math.sin(starOrbitAngle);

  for (const s of state.ambientStars) {
    const pulse = 0.72 + 0.28 * Math.sin(state.time * 2.6 + s.phase) + 0.25 * flashRatio;
    const baseX = s.rx * (rx * 0.76);
    const baseY = s.ry * (ry * 0.82);
    const sx = baseX * cosA - baseY * sinA;
    const sy = baseX * sinA + baseY * cosA;
    const starColor =
      flashRatio > 0.25 && fx.flashType === 'blocked'
        ? '#fb7185'
        : flashRatio > 0.25 && fx.flashType === 'optimal'
        ? '#34d399'
        : s.color;

    if (s.type === 'star4') {
      drawStar4(sx, sy, s.size * pulse, starColor, 0.94);
    } else if (s.type === 'tri') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((s.rot || 0) + starOrbitAngle + Math.sin(state.time * 1.5 + s.phase) * 0.15);
      ctx.fillStyle = starColor;
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.86, s.size * 0.6);
      ctx.lineTo(-s.size * 0.86, s.size * 0.6);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.scale(1.5, 1.5);
      ctx.fill();
      ctx.restore();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = starColor;
      ctx.globalAlpha = 0.26;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * pulse * 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawIsometricBoard(): void {
  const N = state.gridSize;
  const pad = 0.14;
  const pTop = gridToScreen(-pad, -pad, 0);
  const pRight = gridToScreen(N + pad, -pad, 0);
  const pBottom = gridToScreen(N + pad, N + pad, 0);
  const pLeft = gridToScreen(-pad, N + pad, 0);

  const bLeft = gridToScreen(-pad, N + pad, -iso.boardBaseH);
  const bBottom = gridToScreen(N + pad, N + pad, -iso.boardBaseH);
  const bRight = gridToScreen(N + pad, -pad, -iso.boardBaseH);

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.68)';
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

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const inset = 0.06;
      const t0 = gridToScreen(r + inset, c + inset, 0.5);
      const t1 = gridToScreen(r + 1 - inset, c + inset, 0.5);
      const t2 = gridToScreen(r + 1 - inset, c + 1 - inset, 0.5);
      const t3 = gridToScreen(r + inset, c + 1 - inset, 0.5);

      const isExit = r === state.exit.r && c === state.exit.c;

      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.lineTo(t3.x, t3.y);
      ctx.closePath();

      if (isExit) {
        const pulse = 0.55 + 0.45 * Math.sin(state.time * 4.2);
        ctx.fillStyle = `rgba(251, 191, 36, ${0.22 + pulse * 0.16})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        const ec = gridToScreen(r + 0.5, c + 0.5, 1.5);
        const ew = iso.tileW * 0.22;
        const eh = iso.tileH * 0.22;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(ec.x, ec.y - eh);
        ctx.lineTo(ec.x + ew, ec.y);
        ctx.lineTo(ec.x, ec.y + eh);
        ctx.lineTo(ec.x - ew, ec.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(30, 41, 59, 0.85)' : 'rgba(23, 33, 52, 0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  if (!state.won && state.validMoves.length > 0) {
    const selBlk = state.blocks.find((b) => b.id === state.selectedBlockId);
    if (selBlk) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 5);
      for (const vm of state.validMoves) {
        const inset = 0.08;
        const d0 = gridToScreen(vm.r + inset, vm.c + inset, 1.2);
        const d1 = gridToScreen(vm.r + selBlk.h - inset, vm.c + inset, 1.2);
        const d2 = gridToScreen(vm.r + selBlk.h - inset, vm.c + selBlk.w - inset, 1.2);
        const d3 = gridToScreen(vm.r + inset, vm.c + selBlk.w - inset, 1.2);

        ctx.beginPath();
        ctx.moveTo(d0.x, d0.y);
        ctx.lineTo(d1.x, d1.y);
        ctx.lineTo(d2.x, d2.y);
        ctx.lineTo(d3.x, d3.y);
        ctx.closePath();

        ctx.fillStyle = `rgba(56, 232, 255, ${0.14 + pulse * 0.12})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(103, 232, 249, ${0.55 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  if (state.hintActive && state.hintMove && !state.won) {
    const hm = state.hintMove;
    const hBlk = state.blocks.find((b) => b.id === hm.blockId);
    if (hBlk) {
      const pulse = 0.55 + 0.45 * Math.sin(state.time * 6.5);
      const inset = 0.05;
      const d0 = gridToScreen(hm.toR + inset, hm.toC + inset, 1.8);
      const d1 = gridToScreen(hm.toR + hBlk.h - inset, hm.toC + inset, 1.8);
      const d2 = gridToScreen(hm.toR + hBlk.h - inset, hm.toC + hBlk.w - inset, 1.8);
      const d3 = gridToScreen(hm.toR + inset, hm.toC + hBlk.w - inset, 1.8);

      ctx.beginPath();
      ctx.moveTo(d0.x, d0.y);
      ctx.lineTo(d1.x, d1.y);
      ctx.lineTo(d2.x, d2.y);
      ctx.lineTo(d3.x, d3.y);
      ctx.closePath();

      ctx.fillStyle = `rgba(251, 191, 36, ${0.26 + pulse * 0.2})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawIsometricBlock(
  b: VisualBlock,
  isGhost = false,
  overrideR: number | null = null,
  overrideC: number | null = null,
): void {
  const r = overrideR !== null ? overrideR : b.visR;
  const c = overrideC !== null ? overrideC : b.visC;
  const zBase = isGhost ? 0 : b.liftZ;
  const h = iso.blockH;
  const gap = 0.045;
  const style = BLOCK_STYLES[b.type] || BLOCK_STYLES.cyan;

  const r0 = r + gap;
  const c0 = c + gap;
  const r1 = r + b.h - gap;
  const c1 = c + b.w - gap;

  const bRight = gridToScreen(r1, c0, zBase);
  const bBottom = gridToScreen(r1, c1, zBase);
  const bLeft = gridToScreen(r0, c1, zBase);

  const tTop = gridToScreen(r0, c0, zBase + h);
  const tRight = gridToScreen(r1, c0, zBase + h);
  const tBottom = gridToScreen(r1, c1, zBase + h);
  const tLeft = gridToScreen(r0, c1, zBase + h);

  ctx.save();
  if (isGhost) ctx.globalAlpha = 0.38;

  const isSelected = !isGhost && b.id === state.selectedBlockId;
  const isHovered = !isGhost && b.id === state.hoveredBlockId;
  const isHinted = !isGhost && state.hintActive && Boolean(state.hintMove) && b.id === state.hintMove?.blockId;

  if (!isGhost && b.type === 'key' && zBase > 2) {
    const beamGrad = ctx.createLinearGradient(tBottom.x, tBottom.y, bBottom.x, bBottom.y + zBase);
    beamGrad.addColorStop(0, 'rgba(56, 232, 255, 0.34)');
    beamGrad.addColorStop(1, 'rgba(56, 232, 255, 0.0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(bLeft.x, bLeft.y);
    ctx.lineTo(bBottom.x, bBottom.y);
    ctx.lineTo(bBottom.x, bBottom.y + zBase);
    ctx.lineTo(bLeft.x, bLeft.y + zBase);
    ctx.closePath();
    ctx.fill();
  }

  const leftGrad = ctx.createLinearGradient(tLeft.x, tLeft.y, bBottom.x, bBottom.y);
  leftGrad.addColorStop(0, style.left);
  leftGrad.addColorStop(1, style.right);
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(tLeft.x, tLeft.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fill();

  const rightGrad = ctx.createLinearGradient(tBottom.x, tBottom.y, bRight.x, bRight.y);
  rightGrad.addColorStop(0, style.right);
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
  topGrad.addColorStop(0, style.topLight);
  topGrad.addColorStop(1, style.top);
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(tTop.x, tTop.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isHinted ? '#fde047' : isSelected ? '#ffffff' : style.edge;
  ctx.lineWidth = isHinted ? 3 : isSelected ? 2.3 : isHovered ? 1.8 : 1.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (b.type === 'key') {
    const cx = (tTop.x + tBottom.x) * 0.5;
    const cy = (tTop.y + tBottom.y) * 0.5;
    const pinR = iso.tileW * 0.085;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, pinR * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy - pinR * 0.38, pinR, Math.PI * 0.82, Math.PI * 2.18, false);
    ctx.lineTo(cx, cy + pinR * 1.35);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (b.w === 2 || b.h === 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.4;
    if (b.w === 2) {
      const m1 = gridToScreen(r0, c + 1, zBase + h);
      const m2 = gridToScreen(r1, c + 1, zBase + h);
      ctx.beginPath();
      ctx.moveTo(m1.x, m1.y);
      ctx.lineTo(m2.x, m2.y);
      ctx.stroke();
    } else {
      const m1 = gridToScreen(r + 1, c0, zBase + h);
      const m2 = gridToScreen(r + 1, c1, zBase + h);
      ctx.beginPath();
      ctx.moveTo(m1.x, m1.y);
      ctx.lineTo(m2.x, m2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawHintArrow(): void {
  if (!state.hintActive || !state.hintMove || state.won) return;
  const hm = state.hintMove;
  const hBlk = state.blocks.find((b) => b.id === hm.blockId);
  if (!hBlk) return;

  const startPos = gridToScreen(
    hBlk.visR + hBlk.h * 0.5,
    hBlk.visC + hBlk.w * 0.5,
    hBlk.liftZ + iso.blockH + 12 + Math.sin(state.time * 6) * 4,
  );
  const endPos = gridToScreen(hm.toR + hBlk.h * 0.5, hm.toC + hBlk.w * 0.5, iso.blockH * 0.55);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startPos.x, startPos.y);
  ctx.lineTo(endPos.x, endPos.y);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  const angle = Math.atan2(endPos.y - startPos.y, endPos.x - startPos.x);
  const headLen = 11;
  ctx.beginPath();
  ctx.moveTo(endPos.x, endPos.y);
  ctx.lineTo(endPos.x - headLen * Math.cos(angle - 0.45), endPos.y - headLen * Math.sin(angle - 0.45));
  ctx.lineTo(endPos.x - headLen * Math.cos(angle + 0.45), endPos.y - headLen * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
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

  for (const b of state.blocks) {
    const targetR = state.drag.active && state.drag.blockId === b.id ? state.drag.previewR : b.r;
    const targetC = state.drag.active && state.drag.blockId === b.id ? state.drag.previewC : b.c;
    b.visR += (targetR - b.visR) * 0.28;
    b.visC += (targetC - b.visC) * 0.28;

    const targetLift =
      b.type === 'key' && state.moves === 0 && !state.drag.active
        ? 14 + Math.sin(state.time * 3.2) * 3.5
        : state.drag.active && state.drag.blockId === b.id
        ? 6
        : 0;
    b.liftZ += (targetLift - b.liftZ) * 0.16;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const logicalW = canvas.width / dpr;
  const logicalH = canvas.height / dpr;
  ctx.clearRect(0, 0, logicalW, logicalH);

  if (studioWorldOverride) {
    renderStudioWorldSpec2D(ctx, logicalW, logicalH, studioWorldOverride, state.time, 0, 0);
  }

  ctx.save();
  if (fx.shakeTimer > 0) {
    const decay = fx.shakeTimer / 0.34;
    const shakeX = Math.sin(state.time * 68) * fx.shakeMagnitude * decay;
    const shakeY = Math.cos(state.time * 54) * (fx.shakeMagnitude * 0.35) * decay;
    ctx.translate(shakeX, shakeY);
  }

  drawCosmicHalo();
  drawIsometricBoard();

  if (state.drag.active && state.drag.blockId) {
    const dragBlk = state.blocks.find((b) => b.id === state.drag.blockId);
    if (dragBlk && (dragBlk.r !== state.drag.previewR || dragBlk.c !== state.drag.previewC)) {
      drawIsometricBlock(dragBlk, true, state.drag.previewR, state.drag.previewC);
    }
  }

  const sortedBlocks = sortBlocksBackToFront(state.blocks);

  for (const b of sortedBlocks) {
    drawIsometricBlock(b, false);
  }

  if (fx.collisionSpark) {
    const sp = gridToScreen(fx.collisionSpark.r, fx.collisionSpark.c, iso.blockH * 0.55);
    const ratio = Math.max(0, fx.collisionSpark.timer / 0.45);
    const rad = (1 - ratio) * 24 + 6;
    ctx.save();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.32)';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  drawHintArrow();
  updateAndDrawParticles();

  ctx.restore();
  requestAnimationFrame(renderLoop);
}

function getPointerPos(evt: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return normalizeCanvasPointer(evt.clientX, evt.clientY, rect, canvas.width / dpr, canvas.height / dpr);
}

function hitTestBlock(sx: number, sy: number): VisualBlock | null {
  return hitTestIsoBlocks(state.blocks, iso, sx, sy);
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  cosmicPlaylist.resumeIfEnabled();
  if (state.won) return;

  const pos = getPointerPos(e);
  const hitBlk = hitTestBlock(pos.x, pos.y);

  if (hitBlk) {
    state.selectedBlockId = hitBlk.id;
    computeValidMoves();
    sfx.playSelect();

    state.drag.active = true;
    state.drag.blockId = hitBlk.id;
    state.drag.startX = pos.x;
    state.drag.startY = pos.y;
    state.drag.origR = hitBlk.r;
    state.drag.origC = hitBlk.c;
    state.drag.previewR = hitBlk.r;
    state.drag.previewC = hitBlk.c;
    state.drag.blockedTriggered = false;

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture failure
    }
    return;
  }

  const floorCell = hitTestFloorCell(iso, state.gridSize, pos.x, pos.y);
  const tapR = floorCell ? floorCell.r : -1;
  const tapC = floorCell ? floorCell.c : -1;
  const selBlk = state.blocks.find((b) => b.id === state.selectedBlockId);

  if (selBlk && floorCell) {
    if (state.validMoves.length > 0) {
      const dest = state.validMoves.find((vm) => tapR >= vm.r && tapR < vm.r + selBlk.h && tapC >= vm.c && tapC < vm.c + selBlk.w);
      if (dest) {
        executeMove(selBlk.id, dest.r, dest.c);
        return;
      }
    }
    const isSidewaysDomino = (selBlk.w > 1 && tapR !== selBlk.r) || (selBlk.h > 1 && tapC !== selBlk.c);
    triggerOrbitReaction('blocked', {
      sparkR: Math.min(state.gridSize - 0.2, Math.max(0.2, tapR + 0.5)),
      sparkC: Math.min(state.gridSize - 0.2, Math.max(0.2, tapC + 0.5)),
      reason: isSidewaysDomino ? 'Axis Locked' : 'Path Blocked',
    });
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pos = getPointerPos(e);

  if (!state.drag.active) {
    const hovered = hitTestBlock(pos.x, pos.y);
    state.hoveredBlockId = hovered ? hovered.id : null;
    canvas.style.cursor = hovered ? 'grab' : 'default';
    return;
  }

  const blk = state.blocks.find((b) => b.id === state.drag.blockId);
  if (!blk) return;

  const startGrid = screenToGrid(state.drag.startX, state.drag.startY, 0);
  const currGrid = screenToGrid(pos.x, pos.y, 0);
  const deltaR = currGrid.r - startGrid.r;
  const deltaC = currGrid.c - startGrid.c;
  const dragMagnitude = Math.hypot(deltaR, deltaC);

  const legal = getGridlockIsoValidMoves(state.gridSize, state.blocks, blk);
  if (legal.length === 0) {
    if (dragMagnitude > 0.42 && !state.drag.blockedTriggered) {
      state.drag.blockedTriggered = true;
      triggerOrbitReaction('blocked', {
        sparkR: blk.r + blk.h * 0.5 + Math.sign(deltaR) * 0.45,
        sparkC: blk.c + blk.w * 0.5 + Math.sign(deltaC) * 0.45,
        reason: 'Pinned Block',
      });
    }
    return;
  }

  if (dragMagnitude > 0.55 && !state.drag.blockedTriggered) {
    const isSidewaysDomino =
      (blk.w > 1 && Math.abs(deltaR) > 0.55 && Math.abs(deltaR) > Math.abs(deltaC) * 1.35) ||
      (blk.h > 1 && Math.abs(deltaC) > 0.55 && Math.abs(deltaC) > Math.abs(deltaR) * 1.35);

    if (isSidewaysDomino) {
      state.drag.blockedTriggered = true;
      triggerOrbitReaction('blocked', {
        sparkR: blk.r + blk.h * 0.5 + Math.sign(deltaR) * 0.4,
        sparkC: blk.c + blk.w * 0.5 + Math.sign(deltaC) * 0.4,
        reason: 'Axis Locked',
      });
    }
  }

  let bestR = state.drag.origR;
  let bestC = state.drag.origC;
  let bestDist = dragMagnitude;

  for (const m of legal) {
    const mdr = m.r - state.drag.origR;
    const mdc = m.c - state.drag.origC;
    const dist = Math.hypot(deltaR - mdr, deltaC - mdc);
    if (dist < bestDist) {
      bestDist = dist;
      bestR = m.r;
      bestC = m.c;
    }
  }

  if (
    dragMagnitude > 0.65 &&
    bestR === state.drag.origR &&
    bestC === state.drag.origC &&
    !state.drag.blockedTriggered
  ) {
    state.drag.blockedTriggered = true;
    triggerOrbitReaction('blocked', {
      sparkR: blk.r + blk.h * 0.5 + Math.sign(deltaR) * 0.45,
      sparkC: blk.c + blk.w * 0.5 + Math.sign(deltaC) * 0.45,
      reason: 'Path Blocked',
    });
  }

  state.drag.previewR = bestR;
  state.drag.previewC = bestC;
});

function finishDrag(e: PointerEvent): void {
  if (!state.drag.active) return;
  const { blockId, origR, origC, previewR, previewC } = state.drag;
  state.drag.active = false;
  state.drag.blockId = null;

  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    // Ignore release error
  }

  if (blockId && (previewR !== origR || previewC !== origC)) {
    executeMove(blockId, previewR, previewC);
  }
}

canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);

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
      opt.textContent = `${tr.name}`;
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
  const iconSvg = getGameIconSvg('gridlock');
  const brandIcon = document.getElementById('gameBrandIcon');
  if (brandIcon) brandIcon.innerHTML = iconSvg;
  const winIcon = document.getElementById('winBrandIcon');
  if (winIcon) winIcon.innerHTML = iconSvg;

  bindFullscreenButton(document.getElementById('fullscreenBtn'), { targetEl: document.documentElement });
  initPlaylistControls();

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);
  document.getElementById('resetBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    loadLevel(state.levelIndex, state.mode);
  });

  document.getElementById('hintBtn')?.addEventListener('click', () => {
    if (state.won) return;
    if (state.hintActive) {
      state.hintActive = false;
      state.hintMove = null;
      state.hintIsUndo = false;
      sfx.playSelect();
      updateHUD();
      return;
    }

    const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
    const baked = lvl ? getGridlockIsoBakedHint(lvl, state.blocks, state.history) : null;
    if (baked && baked.move) {
      state.hintActive = true;
      state.hintMove = baked.move;
      state.hintIsUndo = baked.isUndo;
      state.selectedBlockId = baked.move.blockId;
      computeValidMoves();
      sfx.playHint();
      updateHUD();
    } else if (state.history.length > 0) {
      const objEl = document.getElementById('objectiveText');
      if (objEl) {
        objEl.innerHTML = `<span class="text-amber-300 font-semibold">Off-path:</span> Tap <strong class="text-cyan-300">Undo</strong> to step back onto the optimal route`;
      }
      sfx.playSelect();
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
    const modal = document.getElementById('winModal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    updateHUD();
  });

  document.getElementById('shareWinBtn')?.addEventListener('click', () => {
    const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
    if (!lvl) return;
    const stars = state.moves <= state.par ? '★★★' : state.moves <= state.par + 2 ? '★★☆' : '★☆☆';
    const text = `GAMEPAD.win GridLock (${lvl.name} ${lvl.size}×${lvl.size}) ${stars}\nMoves: ${state.moves}/${state.par} Par\nhttps://play.gamepad.win/puzzles/gridlock`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    const btn = document.getElementById('shareWinBtn');
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = prev || 'Share Recap';
      }, 1500);
    }
  });

  document.getElementById('replayLevelBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    loadLevel(state.levelIndex, state.mode);
  });

  document.getElementById('nextLevelBtn')?.addEventListener('click', () => {
    sfx.playSelect();
    const nextIdx = (state.levelIndex + 1) % GRIDLOCK_ISO_LEVELS.length;
    loadLevel(nextIdx, 'practice');
    resizeCanvas();
  });

  window.addEventListener('resize', resizeCanvas);
  const canvasWrapper = document.getElementById('canvasWrapper');
  if (canvasWrapper && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resizeCanvas()).observe(canvasWrapper);
  }

  initAmbientStars();
  if (attractMode) {
    loadLevel(0, 'practice');
  } else {
    loadLevel(dailyLevelIndex, 'daily');
  }
  resizeCanvas();
  requestAnimationFrame(renderLoop);

  if (isFeedAttractMode()) {
    window.setInterval(() => {
      if (!attractMode) return;
      if (state.won) {
        const nextIdx = (state.levelIndex + 1) % Math.min(3, GRIDLOCK_ISO_LEVELS.length);
        loadLevel(nextIdx, 'practice');
        return;
      }
      const lvl = GRIDLOCK_ISO_LEVELS[state.levelIndex];
      if (!lvl) return;
      const baked = getGridlockIsoBakedHint(lvl, state.blocks, state.history);
      if (baked?.move) {
        executeMove(baked.move.blockId, baked.move.toR, baked.move.toC);
      }
    }, 750);
  }

  window.addEventListener('gp:feed-engaged-change', (ev: Event) => {
    const engaged = Boolean((ev as CustomEvent<{ engaged?: boolean }>).detail?.engaged);
    if (engaged) {
      attractMode = false;
      loadLevel(0, 'practice');
    } else if (isFeedAttractMode()) {
      attractMode = true;
      loadLevel(0, 'practice');
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
