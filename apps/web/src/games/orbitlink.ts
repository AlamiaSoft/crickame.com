import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  type CosmicSynthTrack,
  ORBITLINK_CIRCUITS,
  ORBITLINK_DIRS,
  type OrbitlinkCircuitSpec,
  type OrbitlinkRotationStep,
  type OrbitlinkTileKind,
  computeOrbitlinkFlux,
  computeOrbitlinkScore,
  getDailyOrbitlinkCircuitIndex,
  getOrbitlinkBakedDistance,
  getOrbitlinkBakedHint,
  getOrbitlinkConnectors,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'orbitlink',
      backHref: '/puzzles',
      primaryMetric: { label: 'Moves', selector: '#movesDisplay' },
      secondaryMetric: { label: 'Par', selector: '#parDisplay' },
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

let studioWorldOverride = resolveWorldSpecOverride(null);
if (typeof window !== 'undefined') {
  const applyOrbitlinkStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/puzzles/orbitlink');
    }
  };
  applyOrbitlinkStudio(hydrateActiveStudioProject('orbitlink', applyOrbitlinkStudio));
}

interface VisualCell {
  r: number;
  c: number;
  kind: OrbitlinkTileKind;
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
}

interface AmbientNode {
  angle: number;
  distRatio: number;
  radius: number;
  color: string;
  kind: 'diamond' | 'dot';
  phase: number;
}

class OrbitAudio {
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
      // Ignore audio block
    }
  }

  private play(freq: number, type: OscillatorType = 'sine', duration = 0.12, volume = 0.08, delay = 0): void {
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

  playRotate(): void {
    this.play(510, 'sine', 0.08, 0.06, 0);
  }

  playProgress(): void {
    this.play(440, 'triangle', 0.12, 0.075, 0);
    this.play(660, 'sine', 0.16, 0.07, 0.045);
  }

  playDrift(): void {
    this.play(320, 'sine', 0.11, 0.06, 0);
  }

  playLocked(): void {
    this.play(150, 'sawtooth', 0.11, 0.07, 0);
    this.play(115, 'triangle', 0.13, 0.075, 0.04);
  }

  playHint(): void {
    this.play(587.33, 'sine', 0.2, 0.08, 0);
    this.play(880, 'sine', 0.25, 0.08, 0.08);
  }

  playWin(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      this.play(n, 'triangle', 0.28, 0.1, idx * 0.08);
    });
  }
}

const sfx = new OrbitAudio();

const DIR_ANGLES = ORBITLINK_DIRS.map((d) => ({ ...d, angle: Math.atan2(d.dr, d.dc) }));

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const utcDateKey = new Date().toISOString().slice(0, 10);
const dailyCircuitIndex = getDailyOrbitlinkCircuitIndex(utcDateKey);

const state = {
  circuits: [...ORBITLINK_CIRCUITS] as OrbitlinkCircuitSpec[],
  levelIndex: dailyCircuitIndex,
  mode: 'daily' as 'daily' | 'practice',
  completedLevels: new Set<number>(),
  gridSize: 3,
  source: { r: 0, c: 0, dir: 3 },
  relay: { r: 2, c: 2 },
  par: 4,
  solutionRots: null as number[][] | null,
  runStartedAtMs: Date.now(),
  grid: [] as VisualCell[][],
  energized: [] as boolean[][],
  energizedCount: 0,
  totalConduits: 0,
  history: [] as HistoryStep[],
  moves: 0,
  won: false,
  hoveredCell: null as { r: number; c: number } | null,
  hintMove: null as OrbitlinkRotationStep | null,
  orbitFX: {
    ringAngle: 0,
    ringSpeedBoost: 0,
    flashType: null as 'optimal' | 'suboptimal' | 'blocked' | 'win' | null,
    flashTimer: 0,
    flashDuration: 0.45,
    shakeTimer: 0,
    shakeMagnitude: 0,
    shockwaves: [] as { progress: number; color: string }[],
    spark: null as { r: number; c: number; timer: number } | null,
  },
  feedbackTimer: null as ReturnType<typeof setTimeout> | null,
  particles: [] as Particle[],
  ambientNodes: [] as AmbientNode[],
  bgStars: [] as { x: number; y: number; r: number; speed: number; phase: number; color: string }[],
  floatingToast: null as { text: string; color: string; ttl: number; maxTtl: number } | null,
  time: 0,
};

interface SectorBiome {
  name: string;
  bgInner: string;
  bgOuter: string;
  nebulaA: string;
  nebulaB: string;
  accent: string;
}

const SECTOR_BIOMES: readonly SectorBiome[] = [
  {
    name: 'Sapphire Nebula',
    bgInner: '#0e1d3d',
    bgOuter: '#050814',
    nebulaA: 'rgba(43, 228, 255, ',
    nebulaB: 'rgba(29, 110, 255, ',
    accent: '#2BE4FF',
  },
  {
    name: 'Violet Pulsar',
    bgInner: '#1e1038',
    bgOuter: '#060412',
    nebulaA: 'rgba(178, 75, 243, ',
    nebulaB: 'rgba(99, 102, 241, ',
    accent: '#C084FC',
  },
  {
    name: 'Emerald Aurora',
    bgInner: '#0a2529',
    bgOuter: '#040a10',
    nebulaA: 'rgba(52, 211, 153, ',
    nebulaB: 'rgba(43, 228, 255, ',
    accent: '#34D399',
  },
  {
    name: 'Solar Gold Core',
    bgInner: '#291a0d',
    bgOuter: '#09060d',
    nebulaA: 'rgba(255, 184, 28, ',
    nebulaB: 'rgba(244, 63, 94, ',
    accent: '#FFB81C',
  },
];

function getCurrentBiome(): SectorBiome {
  const idx = Math.floor(Math.max(0, state.levelIndex) / 10) % SECTOR_BIOMES.length;
  return SECTOR_BIOMES[idx]!;
}

function initBgStars(): void {
  const palette = ['#e0f2fe', '#7ceeff', '#c4b5fd', '#fde68a', '#ffffff'];
  state.bgStars = Array.from({ length: 42 }, (_, i) => ({
    x: ((i * 73 + 17) % 100) / 100,
    y: ((i * 41 + 29) % 100) / 100,
    r: 0.9 + (i % 4) * 0.55,
    speed: 0.004 + (i % 5) * 0.0022,
    phase: i * 0.7,
    color: palette[i % palette.length]!,
  }));
}

function drawReactiveBiomeBackdrop(w: number, h: number): void {
  const biome = getCurrentBiome();
  const fluxRatio =
    state.totalConduits > 0 ? Math.min(1, state.energizedCount / state.totalConduits) : 0;
  const bloom = state.won ? 1.35 : 0.45 + fluxRatio * 0.75;

  const baseGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.08, w * 0.5, h * 0.45, Math.max(w, h) * 0.78);
  baseGrad.addColorStop(0, biome.bgInner);
  baseGrad.addColorStop(1, biome.bgOuter);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Two soft drifting nebula washes that brighten dynamically as flux rises
  const driftA = Math.sin(state.time * 0.25) * w * 0.06;
  const driftB = Math.cos(state.time * 0.22) * h * 0.05;
  const radA = Math.max(w, h) * (0.34 + fluxRatio * 0.14);
  const nebA = ctx.createRadialGradient(w * 0.28 + driftA, h * 0.34 + driftB, 10, w * 0.28 + driftA, h * 0.34 + driftB, radA);
  nebA.addColorStop(0, `${biome.nebulaA}${(0.16 * bloom).toFixed(3)})`);
  nebA.addColorStop(1, `${biome.nebulaA}0)`);
  ctx.fillStyle = nebA;
  ctx.fillRect(0, 0, w, h);

  const radB = Math.max(w, h) * (0.32 + fluxRatio * 0.12);
  const nebB = ctx.createRadialGradient(w * 0.74 - driftA, h * 0.66 - driftB, 10, w * 0.74 - driftA, h * 0.66 - driftB, radB);
  nebB.addColorStop(0, `${biome.nebulaB}${(0.15 * bloom).toFixed(3)})`);
  nebB.addColorStop(1, `${biome.nebulaB}0)`);
  ctx.fillStyle = nebB;
  ctx.fillRect(0, 0, w, h);

  // Parallax twinkling starfield (zero shadowBlur)
  for (const st of state.bgStars) {
    const sy = ((st.y + state.time * st.speed) % 1) * h;
    const sx = st.x * w;
    const twinkle = 0.42 + 0.58 * Math.sin(state.time * (1.8 + st.r) + st.phase);
    ctx.globalAlpha = twinkle * (0.45 + fluxRatio * 0.45);
    ctx.fillStyle = st.color;
    ctx.beginPath();
    ctx.arc(sx, sy, st.r * (state.won ? 1.35 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const boardGeo = {
  originX: 0,
  originY: 0,
  cellSize: 82,
  gap: 8,
  boardPx: 260,
};

function initAmbientNodes(): void {
  state.ambientNodes = [
    { angle: -0.78, distRatio: 1.24, radius: 6, color: '#2BE4FF', kind: 'diamond', phase: 0.2 },
    { angle: 0.78, distRatio: 1.24, radius: 6, color: '#B24BF3', kind: 'diamond', phase: 1.4 },
    { angle: 2.35, distRatio: 1.24, radius: 6, color: '#FFB81C', kind: 'diamond', phase: 2.5 },
    { angle: -2.35, distRatio: 1.24, radius: 6, color: '#1D6EFF', kind: 'diamond', phase: 3.7 },
    { angle: 0.0, distRatio: 1.32, radius: 4, color: '#67e8f9', kind: 'dot', phase: 0.8 },
    { angle: 1.57, distRatio: 1.32, radius: 4, color: '#c084fc', kind: 'dot', phase: 2.1 },
    { angle: 3.14, distRatio: 1.32, radius: 4, color: '#fde047', kind: 'dot', phase: 3.3 },
    { angle: -1.57, distRatio: 1.32, radius: 4, color: '#34d399', kind: 'dot', phase: 4.4 },
  ];
}

function renderLevelPills(): void {
  const container = document.getElementById('levelPills');
  if (!container) return;
  container.innerHTML = '';

  const dailyBtn = document.createElement('button');
  dailyBtn.type = 'button';
  const isDaily = state.mode === 'daily';
  dailyBtn.className = `btn-pill h-7 px-2.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 border cursor-pointer shrink-0 ${
    isDaily
      ? 'bg-gradient-to-br from-cyan-400 to-blue-500 text-slate-950 border-cyan-200 shadow-md shadow-cyan-500/25'
      : 'bg-[#18224A] text-[#7CEEFF] border-[#28376B] hover:border-[#2BE4FF]/60'
  }`;
  dailyBtn.textContent = 'Daily';
  dailyBtn.title = `Today's Daily Circuit (${utcDateKey})`;
  dailyBtn.addEventListener('click', () => {
    sfx.playRotate();
    loadCircuit(dailyCircuitIndex, 'daily');
  });
  container.appendChild(dailyBtn);

  // Compact dropdown scales cleanly to 20–100+ circuits inside HUD v2 `i` bar on mobile
  const select = document.createElement('select');
  select.id = 'circuitSelect';
  select.setAttribute('aria-label', 'Select circuit');
  select.className =
    'btn-pill h-7 px-2 rounded-lg text-[11px] font-bold bg-[#18224A] text-[#F8FAFF] border border-[#28376B] outline-none cursor-pointer max-w-[175px]';
  state.circuits.forEach((lvl, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    const done = state.completedLevels.has(idx) ? ' ✓' : '';
    opt.textContent = `#${lvl.id} ${lvl.name} (${lvl.size}×${lvl.size})${done}`;
    if (idx === state.levelIndex && state.mode === 'practice') opt.selected = true;
    select.appendChild(opt);
  });
  if (state.mode === 'daily') {
    select.value = String(state.levelIndex);
  }
  select.addEventListener('change', () => {
    const nextIdx = Number(select.value);
    if (Number.isInteger(nextIdx) && nextIdx >= 0 && nextIdx < state.circuits.length) {
      sfx.playRotate();
      loadCircuit(nextIdx, 'practice');
    }
  });
  container.appendChild(select);
}

function loadCircuit(idx: number, mode: 'daily' | 'practice' = state.mode): void {
  const lvl = state.circuits[idx];
  if (!lvl) return;
  state.levelIndex = idx;
  state.mode = mode;
  state.gridSize = lvl.size;
  state.source = { ...lvl.source };
  state.relay = { ...lvl.relay };
  state.par = lvl.par;
  state.solutionRots = lvl.solutionRots ? lvl.solutionRots.map((r) => r.slice()) : null;
  state.moves = 0;
  state.runStartedAtMs = Date.now();
  state.history = [];
  state.won = false;
  state.hintMove = null;
  state.hoveredCell = null;

  state.orbitFX.flashType = null;
  state.orbitFX.flashTimer = 0;
  state.orbitFX.shakeTimer = 0;
  state.orbitFX.ringSpeedBoost = 0;
  state.orbitFX.shockwaves = [];
  state.orbitFX.spark = null;
  hideFeedbackPill();

  state.grid = lvl.tiles.map((row, r) =>
    row.map((cell, c) => ({
      r,
      c,
      kind: cell.kind,
      rot: cell.rot % 4,
      visRot: cell.rot % 4,
      locked: Boolean(cell.locked),
      pulse: 0,
      elev: 0,
    })),
  );

  const status = computeOrbitlinkFlux(state.grid, state.source, state.relay);
  state.energized = status.energized;
  state.energizedCount = status.energizedCount;
  state.totalConduits = status.totalConduits;
  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (cell) cell.elev = state.energized[r]?.[c] ? 1 : 0;
    }
  }

  // Zero-solver O(N²) par verification from seed-time baked solutionRots
  if (state.solutionRots) {
    const bakedPar = getOrbitlinkBakedDistance(state.grid, state.solutionRots);
    if (bakedPar > 0) state.par = bakedPar;
  }

  const winModal = document.getElementById('winModal');
  winModal?.classList.add('hidden');
  winModal?.classList.remove('flex');

  void startTrackedGameRun('orbitlink', mode);
  renderLevelPills();
  resizeCanvas();
  updateHUD();
}

function updateHUD(): void {
  const lvl = state.circuits[state.levelIndex];
  if (!lvl) return;
  const modeTag = state.mode === 'daily' ? 'Daily • ' : '';
  const sub = document.getElementById('levelSubtitle');
  if (sub) sub.textContent = `${modeTag}Circuit ${lvl.id} • ${lvl.name} (${lvl.size}×${lvl.size})`;
  const mv = document.getElementById('movesDisplay');
  if (mv) mv.textContent = String(state.moves);
  const fx = document.getElementById('fluxDisplay');
  if (fx) fx.textContent = `${state.energizedCount}/${state.totalConduits}`;
  const par = document.getElementById('parDisplay');
  if (par) par.textContent = String(state.par);

  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = state.history.length === 0 || state.won;

  const badge = document.getElementById('circuitBadge');
  if (badge) {
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> 100% Full Flux • Par ${state.par}`;
  }

  const objEl = document.getElementById('objectiveText');
  if (!objEl) return;
  if (state.won) {
    objEl.innerHTML = `<span class="text-emerald-300 font-bold">100% Flux Linked!</span> Inspecting active 2.5D grid • <button id="reopenWinBtn" type="button" class="underline text-[#2BE4FF] font-bold hover:text-white ml-1 cursor-pointer bg-transparent border-0 p-0">Summary</button>`;
    document.getElementById('reopenWinBtn')?.addEventListener('click', () => {
      const modal = document.getElementById('winModal');
      modal?.classList.remove('hidden');
      modal?.classList.add('flex');
    });
  } else if (state.hintMove) {
    objEl.innerHTML = `<span class="text-[#FFB81C] font-semibold">Hint:</span> Tap the <strong class="text-white">golden-ringed</strong> conduit to rotate`;
  } else {
    objEl.innerHTML = `Energize <strong class="text-[#2BE4FF]">ALL Conduits</strong> &amp; link the <strong class="text-[#FFB81C]">Amber Relay</strong>`;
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

function triggerOrbitFeedback(
  type: 'optimal' | 'suboptimal' | 'blocked' | 'win',
  opts: { label?: string; r?: number; c?: number } = {},
): void {
  const fx = state.orbitFX;
  fx.flashType = type;

  if (type === 'optimal') {
    fx.flashDuration = 0.5;
    fx.flashTimer = 0.5;
    fx.ringSpeedBoost = 3.4;
    fx.shockwaves.push({ progress: 0, color: '#34d399' });
    showFeedbackPill('optimal', opts.label || 'Flux Linked +');
  } else if (type === 'suboptimal') {
    fx.flashDuration = 0.42;
    fx.flashTimer = 0.42;
    fx.ringSpeedBoost = 1.3;
    showFeedbackPill('suboptimal', opts.label || 'Route Shift');
  } else if (type === 'blocked') {
    fx.flashDuration = 0.42;
    fx.flashTimer = 0.42;
    fx.shakeTimer = 0.34;
    fx.shakeMagnitude = 8.5;
    if (typeof opts.r === 'number' && typeof opts.c === 'number') {
      fx.spark = { r: opts.r, c: opts.c, timer: 0.42 };
      spawnBurst(opts.r + 0.5, opts.c + 0.5, '#f43f5e', 10);
    }
    sfx.playLocked();
    showFeedbackPill('blocked', opts.label || 'Node Locked');
  } else if (type === 'win') {
    fx.flashDuration = 2.2;
    fx.flashTimer = 2.2;
    fx.ringSpeedBoost = 6.2;
    fx.shockwaves.push({ progress: 0, color: '#2BE4FF' });
    fx.shockwaves.push({ progress: -0.2, color: '#FFB81C' });
    showFeedbackPill('optimal', '100% Flux Linked!');
  }
}

function rotateCell(r: number, c: number): void {
  if (state.won) return;
  const cell = state.grid[r]?.[c];
  if (!cell) return;

  if (cell.locked || cell.kind === 'locked') {
    triggerOrbitFeedback('blocked', { r, c, label: 'Node Locked' });
    return;
  }

  // Instant O(N²) pre-move evaluation (zero runtime solver!)
  const beforeDist = state.solutionRots ? getOrbitlinkBakedDistance(state.grid, state.solutionRots) : null;
  const beforeEnergized = state.energizedCount;
  const prevEnergizedGrid = state.energized.map((row) => row.slice());

  state.history.push({ r, c, prevRot: cell.rot });
  cell.rot = (cell.rot + 1) % 4;
  cell.pulse = 1.0;
  state.moves += 1;
  state.hintMove = null;

  const status = computeOrbitlinkFlux(state.grid, state.source, state.relay);
  state.energized = status.energized;
  state.energizedCount = status.energizedCount;
  state.totalConduits = status.totalConduits;

  // Staggered ripple pulse on newly energized tiles
  const newlyLit: Array<{ r: number; c: number }> = [];
  for (let rr = 0; rr < state.gridSize; rr++) {
    for (let cc = 0; cc < state.gridSize; cc++) {
      if (status.energized[rr]?.[cc] && !prevEnergizedGrid[rr]?.[cc]) {
        newlyLit.push({ r: rr, c: cc });
        const target = state.grid[rr]?.[cc];
        if (target) target.pulse = Math.min(1.0, 0.72 + Math.hypot(rr - r, cc - c) * 0.08);
      }
    }
  }
  const deltaEnergized = status.energizedCount - beforeEnergized;

  if (status.isSolved) {
    state.won = true;
    state.completedLevels.add(state.levelIndex);
    renderLevelPills();
    sfx.playWin();
    if (!sfx.muted && !adultSound.isMuted()) {
      adultSound.playMelodyPhrase([0, 2, 4, 5, 7, 8], 0.065);
    }
    triggerOrbitFeedback('win');
    state.orbitFX.shockwaves.push({ progress: 0, color: '#2BE4FF' });
    state.orbitFX.shockwaves.push({ progress: -0.18, color: '#FFB81C' });
    state.orbitFX.shockwaves.push({ progress: -0.36, color: '#FFFFFF' });
    state.floatingToast = { text: 'RELAY IGNITED!', color: '#FFB81C', ttl: 1.5, maxTtl: 1.5 };
    spawnBurst(state.relay.r + 0.5, state.relay.c + 0.5, '#2BE4FF', 22);
    spawnBurst(state.relay.r + 0.5, state.relay.c + 0.5, '#FFB81C', 24);
    spawnBurst(state.source.r + 0.5, state.source.c + 0.5, '#67E8F9', 14);
    updateHUD();

    const elapsedSeconds = Math.max(1, Math.round((Date.now() - state.runStartedAtMs) / 1000));
    const score = computeOrbitlinkScore(state.moves, state.par, elapsedSeconds);
    void reportGameScore({
      gameId: 'orbitlink',
      rawScore: score,
      won: true,
      mode: state.mode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `orbitlink-${state.mode}-${utcDateKey}-c${state.levelIndex}-${state.runStartedAtMs}`,
      mountEl: document.getElementById('winScoreReport'),
    });

    setTimeout(() => showWinModal(score), 750);
    return;
  }

  if (status.connectedToRelay && !status.allConduitsEnergized) {
    sfx.playProgress();
    const remaining = status.totalConduits - status.energizedCount;
    triggerOrbitFeedback('suboptimal', {
      label: `${remaining} Conduit${remaining > 1 ? 's' : ''} Unlit`,
    });
    updateHUD();
    return;
  }

  // Multi-Tile Chain Surge celebration + synced ascending melody!
  if (deltaEnergized >= 3) {
    const chordSteps = [0, 2, 3, 5, 7, 8].slice(0, Math.min(6, deltaEnergized));
    if (!sfx.muted && !adultSound.isMuted()) {
      adultSound.playMelodyPhrase(chordSteps, 0.055);
    } else {
      sfx.playProgress();
    }
    state.orbitFX.shockwaves.push({ progress: 0, color: '#2BE4FF' });
    state.floatingToast = { text: `+${deltaEnergized} SURGE!`, color: '#2BE4FF', ttl: 1.05, maxTtl: 1.05 };
    triggerOrbitFeedback('optimal', { label: `Chain Surge +${deltaEnergized}!` });
    for (const pt of newlyLit.slice(0, 6)) {
      spawnBurst(pt.r + 0.5, pt.c + 0.5, '#2BE4FF', 5);
    }
    updateHUD();
    return;
  }

  const afterDist = state.solutionRots ? getOrbitlinkBakedDistance(state.grid, state.solutionRots) : null;
  const improved =
    beforeDist !== null && afterDist !== null
      ? afterDist < beforeDist
      : status.energizedCount > beforeEnergized;
  if (improved) {
    sfx.playProgress();
    triggerOrbitFeedback('optimal', { label: 'Flux Linked +' });
    spawnBurst(r + 0.5, c + 0.5, '#34d399', 10);
  } else {
    sfx.playDrift();
    triggerOrbitFeedback('suboptimal', { label: 'Route Shift' });
  }

  updateHUD();
}

function undoMove(): void {
  if (state.history.length === 0 || state.won) return;
  const last = state.history.pop();
  if (!last) return;
  const cell = state.grid[last.r]?.[last.c];
  if (cell) {
    cell.rot = last.prevRot;
    cell.pulse = 0.8;
  }
  state.moves = Math.max(0, state.moves - 1);
  state.hintMove = null;

  const status = computeOrbitlinkFlux(state.grid, state.source, state.relay);
  state.energized = status.energized;
  state.energizedCount = status.energizedCount;
  state.totalConduits = status.totalConduits;

  sfx.playRotate();
  updateHUD();
}

function showWinModal(score: number): void {
  const lvl = state.circuits[state.levelIndex];
  if (!lvl) return;
  const sub = document.getElementById('winSubtitle');
  if (sub) sub.textContent = `${state.mode === 'daily' ? 'Daily • ' : ''}Circuit ${lvl.id} • ${lvl.name}`;
  const mv = document.getElementById('winMoves');
  if (mv) mv.textContent = String(state.moves);
  const parEl = document.getElementById('winPar');
  if (parEl) parEl.textContent = String(state.par);
  const scEl = document.getElementById('winScore');
  if (scEl) scEl.textContent = String(score);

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
        `w-9 h-9 ${earned ? 'text-[#FFB81C] drop-shadow-[0_0_10px_rgba(255,184,28,0.65)]' : 'text-slate-700'}`,
      );
      svg.setAttribute('fill', 'currentColor');
      svg.innerHTML =
        '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>';
      starContainer.appendChild(svg);
    }
  }

  const nextBtn = document.getElementById('nextBtn');
  if (nextBtn) {
    nextBtn.textContent = state.levelIndex < state.circuits.length - 1 ? 'Next Circuit' : 'Play Again';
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
  const safeW = Math.max(220, w - insets.safeLeft - insets.safeRight);
  const safeH = Math.max(180, h - insets.safeTop - insets.safeBottom);
  const minDim = Math.min(safeW, safeH);
  const N = state.gridSize;
  boardGeo.gap = Math.max(6, Math.min(12, minDim * 0.016));
  const maxBoard = minDim * 0.84;
  boardGeo.cellSize = Math.max(40, Math.min(104, (maxBoard - boardGeo.gap * (N - 1)) / N));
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
  const inCellX = relX - c * step;
  const inCellY = relY - r * step;
  if (inCellX > boardGeo.cellSize || inCellY > boardGeo.cellSize) return null;
  return { r, c };
}

function spawnBurst(gr: number, gc: number, color: string, count = 12): void {
  const step = boardGeo.cellSize + boardGeo.gap;
  const px = boardGeo.originX + gc * step - boardGeo.gap * 0.5;
  const py = boardGeo.originY + gr * step - boardGeo.gap * 0.5;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 1.2 + Math.random() * 2.8;
    state.particles.push({
      x: px,
      y: py,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2.2 + Math.random() * 2.4,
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
    ctx.globalAlpha = Math.max(0, p.alpha * 0.28);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = Math.max(0, p.alpha);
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
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.25, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.35, r, Math.PI * 0.82, Math.PI * 2.18, false);
  ctx.lineTo(cx, cy + r * 1.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlanarOrbitalFrame(): void {
  const cx = boardGeo.originX + boardGeo.boardPx * 0.5;
  const cy = boardGeo.originY + boardGeo.boardPx * 0.5;
  const baseRadius = boardGeo.boardPx * 0.76;
  const fx = state.orbitFX;

  const breathe = 1 + 0.015 * Math.sin(state.time * 2.1);
  const flashRatio = fx.flashDuration > 0 ? Math.max(0, fx.flashTimer / fx.flashDuration) : 0;

  let c1 = '#2BE4FF';
  let c2 = '#B24BF3';
  let c3 = '#FFB81C';

  if (flashRatio > 0) {
    if (fx.flashType === 'optimal') {
      c1 = '#34d399';
      c2 = '#2BE4FF';
      c3 = '#6ee7b7';
    } else if (fx.flashType === 'suboptimal') {
      c1 = '#FFB81C';
      c2 = '#f59e0b';
      c3 = '#fde047';
    } else if (fx.flashType === 'blocked') {
      c1 = '#f43f5e';
      c2 = '#d946ef';
      c3 = '#fb7185';
    } else if (fx.flashType === 'win') {
      c1 = '#2BE4FF';
      c2 = '#34d399';
      c3 = '#FFB81C';
    }
  }

  ctx.save();
  ctx.translate(cx, cy);

  const glow = ctx.createRadialGradient(0, 0, baseRadius * 0.3, 0, 0, baseRadius * 1.25 * breathe);
  glow.addColorStop(
    0,
    flashRatio > 0 && fx.flashType === 'blocked' ? 'rgba(244, 63, 94, 0.15)' : 'rgba(43, 228, 255, 0.1)',
  );
  glow.addColorStop(0.65, 'rgba(178, 75, 243, 0.07)');
  glow.addColorStop(1, 'rgba(7, 9, 15, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius * 1.25 * breathe, 0, Math.PI * 2);
  ctx.fill();

  for (const sw of fx.shockwaves) {
    if (sw.progress < 0) continue;
    const r = baseRadius * (1 + sw.progress * 0.24);
    const baseA = Math.max(0, (1 - sw.progress) * 0.72);
    const lw = Math.max(2, (1 - sw.progress) * 4.5);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = baseA * 0.28;
    ctx.lineWidth = lw * 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = baseA;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(fx.ringAngle);
  const ringR = baseRadius * breathe;
  const ringWidth = Math.max(4, boardGeo.cellSize * 0.065 + flashRatio * 2);
  const segSpan = (Math.PI * 2) / 3 - 0.28;
  const segColors = [c1, c2, c3] as const;

  for (let i = 0; i < 3; i++) {
    const startA = i * ((Math.PI * 2) / 3);
    const col = segColors[i] ?? '#2BE4FF';
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    // Fast double-stroke additive glow (zero Gaussian shadowBlur overhead)
    ctx.globalAlpha = 0.24 + flashRatio * 0.16;
    ctx.lineWidth = ringWidth * 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, startA, startA + segSpan);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = ringWidth;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, startA, startA + segSpan);
    ctx.stroke();
  }
  ctx.restore();

  for (const node of state.ambientNodes) {
    const ang = node.angle + fx.ringAngle * 0.65;
    const dist = baseRadius * node.distRatio * breathe;
    const nx = Math.cos(ang) * dist;
    const ny = Math.sin(ang) * dist;
    const pulse = 0.8 + 0.2 * Math.sin(state.time * 2.5 + node.phase);
    const col = flashRatio > 0.25 ? c1 : node.color;

    ctx.save();
    ctx.fillStyle = col;
    if (node.kind === 'diamond') {
      const rad = node.radius * pulse;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(nx, ny, rad * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(nx, ny - rad);
      ctx.lineTo(nx + rad, ny);
      ctx.lineTo(nx, ny + rad);
      ctx.lineTo(nx - rad, ny);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(nx, ny, node.radius * pulse * 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(nx, ny, node.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawPlanarBoard(): void {
  const pad = Math.max(8, boardGeo.gap * 1.4);
  const bx = boardGeo.originX - pad;
  const by = boardGeo.originY - pad;
  const bw = boardGeo.boardPx + pad * 2;
  const bh = boardGeo.boardPx + pad * 2;

  ctx.save();
  drawRoundRect(bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(13, 19, 34, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(43, 228, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const srcCenter = cellCenter(state.source.r, state.source.c);
  const srcDir = DIR_ANGLES[state.source.dir] ?? DIR_ANGLES[3]!;
  const entryX = srcCenter.x + Math.cos(srcDir.angle) * (boardGeo.cellSize * 0.65);
  const entryY = srcCenter.y + Math.sin(srcDir.angle) * (boardGeo.cellSize * 0.65);
  ctx.strokeStyle = '#2BE4FF';
  ctx.lineCap = 'round';
  const entryW = Math.max(4, boardGeo.cellSize * 0.085);
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = entryW * 2.6;
  ctx.beginPath();
  ctx.moveTo(entryX, entryY);
  ctx.lineTo(srcCenter.x, srcCenter.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = entryW;
  ctx.beginPath();
  ctx.moveTo(entryX, entryY);
  ctx.lineTo(srcCenter.x, srcCenter.y);
  ctx.stroke();

  ctx.restore();
}

function drawPlanarCell(cell: VisualCell): void {
  const { r, c } = cell;
  const step = boardGeo.cellSize + boardGeo.gap;
  const baseX = boardGeo.originX + c * step;
  const baseY = boardGeo.originY + r * step;
  const w = boardGeo.cellSize;
  const h = boardGeo.cellSize;
  const rad = Math.max(8, w * 0.14);

  const isEnergized = Boolean(state.energized[r]?.[c]);
  const isSource = state.source.r === r && state.source.c === c;
  const isRelay = state.relay.r === r && state.relay.c === c;
  const isHovered = !state.won && state.hoveredCell !== null && state.hoveredCell.r === r && state.hoveredCell.c === c;
  const isHinted = !state.won && state.hintMove !== null && state.hintMove.r === r && state.hintMove.c === c;

  const liftPx = cell.elev * Math.max(5, w * 0.11);
  const x = baseX;
  const y = baseY - liftPx;
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;

  ctx.save();

  if (liftPx > 0.4) {
    ctx.save();
    drawRoundRect(baseX + 1, baseY + 3, w - 2, h, rad);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fill();
    ctx.restore();

    const skirtGrad = ctx.createLinearGradient(x, y + h - rad, x + w, baseY + h);
    if (isRelay && state.won) {
      skirtGrad.addColorStop(0, '#d97706');
      skirtGrad.addColorStop(1, '#78350f');
    } else {
      skirtGrad.addColorStop(0, '#0284c7');
      skirtGrad.addColorStop(0.55, '#1D6EFF');
      skirtGrad.addColorStop(1, '#1e3a8a');
    }
    drawRoundRect(x, y + rad * 0.5, w, h + liftPx - rad * 0.5, rad);
    ctx.fillStyle = skirtGrad;
    ctx.fill();
  }

  drawRoundRect(x, y, w, h, rad);
  if (isRelay) {
    const relayGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    relayGrad.addColorStop(0, state.won ? 'rgba(255, 184, 28, 0.36)' : 'rgba(255, 184, 28, 0.16)');
    relayGrad.addColorStop(1, 'rgba(120, 53, 15, 0.35)');
    ctx.fillStyle = relayGrad;
  } else if (cell.locked) {
    ctx.fillStyle = 'rgba(30, 27, 58, 0.92)';
  } else if (isEnergized) {
    const topGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    topGrad.addColorStop(0, 'rgba(18, 62, 99, 0.98)');
    topGrad.addColorStop(1, 'rgba(13, 36, 68, 0.98)');
    ctx.fillStyle = topGrad;
  } else {
    ctx.fillStyle = 'rgba(21, 30, 48, 0.9)';
  }
  ctx.fill();

  ctx.strokeStyle = isHinted
    ? '#FFB81C'
    : isRelay
    ? '#FFB81C'
    : isEnergized
    ? '#67e8f9'
    : isHovered
    ? 'rgba(255, 255, 255, 0.45)'
    : 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = isHinted || isRelay ? 2.4 : isEnergized ? 2.0 : 1.2;
  ctx.stroke();

  if (!cell.locked && cell.kind !== 'locked') {
    const conns = getOrbitlinkConnectors(cell.kind, 0);
    const traceColor = isEnergized ? '#2BE4FF' : '#64748b';
    const traceWidth = Math.max(4, w * 0.095);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cell.visRot * (Math.PI / 2));
    if (cell.pulse > 0.01) {
      const s = 1 + cell.pulse * 0.08;
      ctx.scale(s, s);
    }

    ctx.strokeStyle = traceColor;
    ctx.lineCap = 'round';

    const drawConduitArms = () => {
      for (const d of conns) {
        const dirObj = DIR_ANGLES[((d % 4) + 4) % 4];
        if (!dirObj) continue;
        const ang = dirObj.angle;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * (w * 0.42), Math.sin(ang) * (h * 0.42));
        ctx.stroke();
      }
    };

    if (isEnergized) {
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = traceWidth * 2.5;
      drawConduitArms();
      ctx.globalAlpha = 1;
    }
    ctx.lineWidth = traceWidth;
    drawConduitArms();

    ctx.fillStyle = isEnergized ? '#ffffff' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3.5, w * 0.085), 0, Math.PI * 2);
    ctx.fill();

    // Live flowing photon pulses traveling along energized conduits
    if (isEnergized) {
      const flowSpeed = state.won ? 2.4 : 1.45;
      const beadT = ((state.time * flowSpeed + (r + c) * 0.35) % 1 + 1) % 1;
      for (const d of conns) {
        const dirObj = DIR_ANGLES[((d % 4) + 4) % 4];
        if (!dirObj) continue;
        const dist = beadT * (w * 0.42);
        const px = Math.cos(dirObj.angle) * dist;
        const py = Math.sin(dirObj.angle) * dist;
        ctx.globalAlpha = 0.36;
        ctx.fillStyle = state.won ? '#FFB81C' : '#2BE4FF';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3.2, w * 0.068), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.8, w * 0.032), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#B24BF3';
    ctx.lineWidth = 2;
    const rLock = w * 0.18;
    ctx.beginPath();
    ctx.moveTo(-rLock, -rLock);
    ctx.lineTo(rLock, rLock);
    ctx.moveTo(rLock, -rLock);
    ctx.lineTo(-rLock, rLock);
    ctx.stroke();
    ctx.restore();
  }

  if (isSource) {
    drawTeardropPin(cx, cy - w * 0.04, Math.max(5, w * 0.13), '#ffffff');
  }

  if (isRelay) {
    const fluxRatio = state.totalConduits > 0 ? state.energizedCount / state.totalConduits : 0;
    const nearWin = fluxRatio >= 0.82 && !state.won;
    const pulseRate = state.won ? 10 : nearWin ? 8.5 : 4.5;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * pulseRate);
    ctx.save();
    ctx.strokeStyle = '#FFB81C';
    ctx.globalAlpha = pulse * (nearWin ? 0.42 : 0.26);
    ctx.lineWidth = nearWin ? 8.5 : 6.5;
    ctx.beginPath();
    ctx.arc(cx, cy, w * (nearWin ? 0.27 : 0.24), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Near-win tension: subtle golden sparks converging onto the Relay
    if (nearWin) {
      for (let i = 0; i < 4; i++) {
        const ang = state.time * 3.2 + i * (Math.PI * 0.5);
        const inward = (1 - ((state.time * 1.4 + i * 0.25) % 1)) * (w * 0.42);
        const sx = cx + Math.cos(ang) * (w * 0.14 + inward);
        const sy = cy + Math.sin(ang) * (w * 0.14 + inward);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2, w * 0.036), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (isHinted) {
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 6.5);
    ctx.save();
    ctx.strokeStyle = '#FFB81C';
    ctx.globalAlpha = (0.55 + pulse * 0.45) * 0.28;
    ctx.lineWidth = 7.5;
    drawRoundRect(x + 3, y + 3, w - 6, h - 6, Math.max(6, w * 0.12));
    ctx.stroke();
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function renderLoop(): void {
  const dt = 0.016;
  state.time += dt;

  const fx = state.orbitFX;
  fx.ringAngle += (0.22 + fx.ringSpeedBoost) * dt;
  fx.ringSpeedBoost *= 0.92;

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
      const targetAngle = cell.rot * (Math.PI / 2);
      const curAngle = cell.visRot * (Math.PI / 2);
      let diff = targetAngle - curAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      cell.visRot = (curAngle + diff * 0.32) / (Math.PI / 2);
      cell.pulse = Math.max(0, cell.pulse - dt * 3.5);

      const isEnergized = Boolean(state.energized[r]?.[c]);
      const targetElev = isEnergized ? 1 : 0;
      cell.elev += (targetElev - cell.elev) * 0.24;
    }
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const logicalW = canvas.width / dpr;
  const logicalH = canvas.height / dpr;
  ctx.clearRect(0, 0, logicalW, logicalH);

  if (studioWorldOverride) {
    renderStudioWorldSpec2D(ctx, logicalW, logicalH, studioWorldOverride, state.time, state.time * 12, 0);
  } else {
    drawReactiveBiomeBackdrop(logicalW, logicalH);
  }

  ctx.save();
  if (fx.shakeTimer > 0) {
    const decay = fx.shakeTimer / 0.34;
    const sx = Math.sin(state.time * 68) * fx.shakeMagnitude * decay;
    const sy = Math.cos(state.time * 54) * (fx.shakeMagnitude * 0.35) * decay;
    ctx.translate(sx, sy);
  }

  drawPlanarOrbitalFrame();
  drawPlanarBoard();

  for (let r = 0; r < state.gridSize; r++) {
    const row = state.grid[r];
    if (!row) continue;
    for (let c = 0; c < state.gridSize; c++) {
      const cell = row[c];
      if (cell) drawPlanarCell(cell);
    }
  }

  if (fx.spark) {
    const pt = cellCenter(fx.spark.r, fx.spark.c);
    const ratio = Math.max(0, fx.spark.timer / 0.42);
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (1 - ratio) * 24 + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  updateAndDrawParticles();

  if (state.floatingToast) {
    state.floatingToast.ttl -= dt;
    if (state.floatingToast.ttl <= 0) {
      state.floatingToast = null;
    } else {
      const progress = 1 - state.floatingToast.ttl / state.floatingToast.maxTtl;
      const alpha = progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.15) / 0.85);
      const tx = boardGeo.originX + boardGeo.boardPx * 0.5;
      const ty = boardGeo.originY + boardGeo.boardPx * 0.24 - progress * 34;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 22px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(5, 8, 20, 0.82)';
      ctx.fillText(state.floatingToast.text, tx, ty + 2);
      ctx.fillStyle = state.floatingToast.color;
      ctx.fillText(state.floatingToast.text, tx, ty);
      ctx.restore();
    }
  }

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
  if (state.won) return;
  const rect = canvas.getBoundingClientRect();
  const hit = screenToCell(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  rotateCell(hit.r, hit.c);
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

function bootApp(): void {
  const iconSvg = getGameIconSvg('orbitlink');
  const brandIcon = document.getElementById('gameBrandIcon');
  if (brandIcon) brandIcon.innerHTML = iconSvg;
  const winBrandIcon = document.getElementById('winBrandIcon');
  if (winBrandIcon) winBrandIcon.innerHTML = iconSvg;

  bindFullscreenButton(document.getElementById('fullscreenBtn'), { targetEl: document.documentElement });
  initPlaylistControls();

  document.getElementById('undoBtn')?.addEventListener('click', undoMove);

  document.getElementById('resetBtn')?.addEventListener('click', () => {
    sfx.playRotate();
    loadCircuit(state.levelIndex, state.mode);
  });

  document.getElementById('hintBtn')?.addEventListener('click', () => {
    if (state.won) return;
    const step = getOrbitlinkBakedHint(state.grid, state.source, state.relay, state.solutionRots);
    if (step) {
      state.hintMove = step;
      sfx.playHint();
      updateHUD();
    } else {
      triggerOrbitFeedback('suboptimal', { label: 'Try Undo' });
    }
  });

  document.getElementById('muteBtn')?.addEventListener('click', () => {
    const nextEnabled = adultSound.isMuted();
    sfx.muted = !nextEnabled;
    adultSound.setMuted(!nextEnabled);
    syncSoundUI();
    if (nextEnabled) {
      sfx.playRotate();
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
  });

  document.getElementById('shareBtn')?.addEventListener('click', () => {
    const lvl = state.circuits[state.levelIndex];
    if (!lvl) return;
    const stars = state.moves <= state.par ? '★★★' : state.moves <= state.par + 2 ? '★★☆' : '★☆☆';
    const text = `GAMEPAD.win Orbitlink (${lvl.name} ${lvl.size}×${lvl.size}) ${stars}\nMoves: ${state.moves}/${state.par} Par • 100% Flux Linked\nhttps://play.gamepad.win/puzzles/orbitlink`;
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

  document.getElementById('replayBtn')?.addEventListener('click', () => {
    sfx.playRotate();
    loadCircuit(state.levelIndex, state.mode);
  });

  document.getElementById('nextBtn')?.addEventListener('click', () => {
    sfx.playRotate();
    const nextIdx = (state.levelIndex + 1) % state.circuits.length;
    loadCircuit(nextIdx, 'practice');
  });

  document.getElementById('viewBoardBtn')?.addEventListener('click', () => {
    sfx.playRotate();
    const modal = document.getElementById('winModal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    updateHUD();
  });

  window.addEventListener('resize', resizeCanvas);
  const canvasWrapper = document.getElementById('canvasWrapper');
  if (canvasWrapper && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resizeCanvas()).observe(canvasWrapper);
  }

  initAmbientNodes();
  initBgStars();
  loadCircuit(dailyCircuitIndex, 'daily');
  requestAnimationFrame(renderLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}
