import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
  PRISM_PULSE_TIERS,
  computePrismPulseScore,
  generatePrismPulseBoard,
  generatePrismPulseDuelCode,
  getPrismPulseDailySeed,
  solvePrismPulseGF2,
  togglePrismPulseCross,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { getHudSafeInsets } from '../components/hud/responsive-stage';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'prism-pulse',
      backHref: '/puzzles',
      primaryMetric: { label: 'Moves', selector: '#movesDisplay' },
      secondaryMetric: { label: 'Par', selector: '#parDisplay' },
      menuSelectors: ['#resetBtn', '#duelBtn', '#fullscreenBtn', '#tierPills'],
      settingsSelectors: ['#trackBtn', '#muteBtn', '#shapesBtn'],
      toolSelectors: ['#undoBtn', '#hintBtn'],
      statusSelector: '#modeTag',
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
  const applyPrismStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/puzzles/prism-pulse');
    }
  };
  applyPrismStudio(hydrateActiveStudioProject('prism-pulse', applyPrismStudio));
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
}

interface CrossPulse {
  r: number;
  c: number;
  t: number;
}

class PrismAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore blocked audio context
    }
  }

  playTone(freq: number, type: OscillatorType, dur: number, vol: number, delay = 0): void {
    if (this.muted || adultSound.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Non-fatal
    }
  }

  playCascade(litDelta: number): void {
    const tr = cosmicPlaylist.getState().track;
    const root = (tr.scale[2] ?? 196) * 2;
    if (litDelta > 0) {
      this.playTone(root, 'triangle', 0.13, 0.09);
      this.playTone(root * 1.25, 'sine', 0.16, 0.07, 0.035);
    } else {
      this.playTone(root * 0.9, 'sine', 0.11, 0.065);
    }
  }

  playLineLock(): void {
    this.playTone(523.25, 'sine', 0.18, 0.085);
    this.playTone(659.25, 'sine', 0.22, 0.085, 0.05);
    this.playTone(783.99, 'triangle', 0.28, 0.08, 0.1);
  }

  playHint(): void {
    this.playTone(880, 'sine', 0.14, 0.08);
    this.playTone(1174.66, 'sine', 0.2, 0.075, 0.06);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      this.playTone(f, idx % 2 === 0 ? 'triangle' : 'sine', 0.36, 0.11, idx * 0.07);
    });
  }
}

const sfx = new PrismAudio();

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLDivElement;

const urlParams = new URLSearchParams(window.location.search);
const urlDuel = urlParams.get('duel');

let currentTierIdx = urlDuel ? 1 : 3; // Launch on Daily UTC unless duel URL is present
let activeSeed = urlDuel || getPrismPulseDailySeed();
let grid: number[] = [];
let initialGrid: number[] = [];
let cellLift: number[] = [];
let history: number[][] = [];
let parMoves = 5;
let moves = 0;
let hintsUsed = 0;
let runStartedAtMs = Date.now();
let won = false;
let shapesAssist = false;
let hintCell: { r: number; c: number; idx: number; expiresAt: number } | null = null;
let lastTapOrigin: { r: number; c: number; time: number } | null = null;
let completedLines = new Set<string>();

const pulses: CrossPulse[] = [];
const sparks: SparkParticle[] = [];
const stars = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 73) % 100) / 100,
  y: ((i * 41 + 17) % 100) / 100,
  size: 0.9 + (i % 3) * 0.55,
  phase: i * 0.6,
}));

let boardMetrics = { x: 0, y: 0, size: 0, n: 5, step: 0, cellSize: 0 };

function computeCompletedLineKeys(arr: readonly number[], n: number): Set<string> {
  const set = new Set<string>();
  for (let r = 0; r < n; r++) {
    let rowOk = true;
    for (let c = 0; c < n; c++) {
      if (!arr[r * n + c]) {
        rowOk = false;
        break;
      }
    }
    if (rowOk) set.add(`r-${r}`);
  }
  for (let c = 0; c < n; c++) {
    let colOk = true;
    for (let r = 0; r < n; r++) {
      if (!arr[r * n + c]) {
        colOk = false;
        break;
      }
    }
    if (colOk) set.add(`c-${c}`);
  }
  return set;
}

function startGame(tierIdx: number, explicitSeed: string | null = null): void {
  const tier = PRISM_PULSE_TIERS[tierIdx] ?? PRISM_PULSE_TIERS[1]!;
  currentTierIdx = tier.id;
  if (explicitSeed) {
    activeSeed = explicitSeed;
  } else if (tier.daily) {
    activeSeed = getPrismPulseDailySeed();
  } else {
    activeSeed = `FREE-${tier.size}X${tier.size}-${Date.now().toString(36)}-${Math.floor(Math.random() * 9999)}`;
  }

  const gen = generatePrismPulseBoard(tier, activeSeed);
  initialGrid = gen.initialGrid.slice();
  grid = gen.initialGrid.slice();
  cellLift = grid.map((v) => (v ? 1 : 0));
  parMoves = gen.par;
  history = [];
  moves = 0;
  hintsUsed = 0;
  runStartedAtMs = Date.now();
  won = false;
  hintCell = null;
  lastTapOrigin = null;
  completedLines = computeCompletedLineKeys(grid, tier.size);

  const modal = document.getElementById('winModal');
  modal?.classList.add('hidden');
  modal?.classList.remove('flex');
  document.getElementById('returnModalBtn')?.classList.add('hidden');

  const mode: 'daily' | 'practice' = tier.daily ? 'daily' : 'practice';
  void startTrackedGameRun('prism-pulse', mode);

  syncHud();
  renderTierPills();
}

function resetBoard(): void {
  const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
  grid = initialGrid.slice();
  cellLift = grid.map((v) => (v ? 1 : 0));
  history = [];
  moves = 0;
  runStartedAtMs = Date.now();
  won = false;
  hintCell = null;
  lastTapOrigin = null;
  completedLines = computeCompletedLineKeys(grid, tier.size);
  const modal = document.getElementById('winModal');
  modal?.classList.add('hidden');
  modal?.classList.remove('flex');
  document.getElementById('returnModalBtn')?.classList.add('hidden');
  syncHud();
}

function syncHud(): void {
  const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
  const total = tier.size * tier.size;
  const litCount = grid.reduce((s, v) => s + v, 0);
  const pct = total > 0 ? litCount / total : 0;

  const intensityTier = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
  cosmicPlaylist.setIntensityTier(intensityTier);

  const mv = document.getElementById('movesDisplay');
  if (mv) mv.textContent = String(moves);
  const litEl = document.getElementById('litDisplay');
  if (litEl) litEl.textContent = `${litCount}/${total}`;
  const parEl = document.getElementById('parDisplay');
  if (parEl) parEl.textContent = String(parMoves);
  const undoBtn = document.getElementById('undoBtn') as HTMLButtonElement | null;
  if (undoBtn) undoBtn.disabled = history.length === 0 || won;
  const intBadge = document.getElementById('intensityBadge');
  if (intBadge) intBadge.textContent = `♪ Tier ${intensityTier}`;

  const duelLabel = activeSeed.startsWith('DUEL-') ? ` • ⚔️ ${activeSeed}` : tier.daily ? ` • ${activeSeed}` : '';
  const sub = document.getElementById('tierSubtitle');
  if (sub) sub.textContent = `${tier.size}×${tier.size} ${tier.name}${duelLabel}`;

  const badge = document.getElementById('modeTag');
  if (badge) {
    badge.innerHTML = tier.daily
      ? '<span class="w-1.5 h-1.5 rounded-full bg-[#FFB81C]"></span> Daily UTC'
      : activeSeed.startsWith('DUEL-')
      ? '<span class="w-1.5 h-1.5 rounded-full bg-[#B24BF3]"></span> 1v1 Seeded Duel'
      : '<span class="w-1.5 h-1.5 rounded-full bg-[#2BE4FF]"></span> Optical Matrix';
  }
}

function spawnSparksAtCell(r: number, c: number, color: string, count = 10): void {
  const { x, y, step, cellSize } = boardMetrics;
  const cx = x + c * step + cellSize * 0.5;
  const cy = y + r * step + cellSize * 0.5;
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 140;
    sparks.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      color,
      life: 0.45 + Math.random() * 0.25,
      size: 2.2 + Math.random() * 2.5,
    });
  }
}

function applyTap(r: number, c: number): void {
  if (won) return;
  const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
  const n = tier.size;
  const beforeLit = grid.reduce((s, v) => s + v, 0);

  history.push(grid.slice());
  togglePrismPulseCross(grid, n, r, c);
  moves++;
  hintCell = null;
  lastTapOrigin = { r, c, time: performance.now() };

  const afterLit = grid.reduce((s, v) => s + v, 0);
  const nextLines = computeCompletedLineKeys(grid, n);
  let newLineCompleted = false;
  nextLines.forEach((k) => {
    if (!completedLines.has(k)) newLineCompleted = true;
  });
  completedLines = nextLines;

  pulses.push({ r, c, t: 0 });
  spawnSparksAtCell(r, c, afterLit >= beforeLit ? '#2BE4FF' : '#B24BF3', 10);

  if (afterLit === n * n) {
    won = true;
    sfx.playVictory();
    for (let i = 0; i < n; i++) {
      spawnSparksAtCell(i, i, '#34D399', 8);
    }

    const elapsedSeconds = Math.max(1, Math.round((Date.now() - runStartedAtMs) / 1000));
    const mode: 'daily' | 'practice' = tier.daily ? 'daily' : 'practice';
    const rawScore = computePrismPulseScore(moves, parMoves, hintsUsed, elapsedSeconds);
    void reportGameScore({
      gameId: 'prism-pulse',
      rawScore,
      won: true,
      mode,
      durationSeconds: elapsedSeconds,
      idempotencyKey: `prism-pulse-${mode}-${activeSeed}-${runStartedAtMs}`,
      mountEl: document.getElementById('winScoreReport'),
    });

    setTimeout(openVictoryModal, 420);
  } else if (newLineCompleted) {
    sfx.playLineLock();
  } else {
    sfx.playCascade(afterLit - beforeLit);
  }

  syncHud();
}

function openVictoryModal(): void {
  const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
  const starsCount = moves <= parMoves ? 3 : moves <= parMoves + 3 ? 2 : 1;
  const starsStr = '★ '.repeat(starsCount).trim() + (starsCount < 3 ? ' ' + '☆ '.repeat(3 - starsCount).trim() : '');

  const sum = document.getElementById('winSummary');
  if (sum) sum.textContent = `All ${tier.size * tier.size} optical cells energized on ${tier.name}.`;
  const stars = document.getElementById('winStars');
  if (stars) stars.textContent = starsStr.trim();
  const mv = document.getElementById('winMoves');
  if (mv) mv.textContent = String(moves);
  const parEl = document.getElementById('winPar');
  if (parEl) parEl.textContent = String(parMoves);
  const hintsEl = document.getElementById('winHints');
  if (hintsEl) hintsEl.textContent = String(hintsUsed);

  const modal = document.getElementById('winModal');
  modal?.classList.remove('hidden');
  modal?.classList.add('flex');
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawRoundedRect(x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w * 0.45, h * 0.45);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function drawFacetedPinIcon(cx: number, cy: number, size: number, fill: string): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.56);
  ctx.lineTo(cx + size * 0.48, cy);
  ctx.lineTo(cx, cy + size * 0.56);
  ctx.lineTo(cx - size * 0.48, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.56);
  ctx.lineTo(cx + size * 0.48, cy);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

let lastFrameTs = performance.now();
function renderFrame(ts: number): void {
  const dt = Math.min(0.05, Math.max(0.004, (ts - lastFrameTs) / 1000));
  lastFrameTs = ts;

  const w = wrapper.clientWidth;
  const h = wrapper.clientHeight;
  if (w <= 0 || h <= 0) {
    requestAnimationFrame(renderFrame);
    return;
  }

  ctx.clearRect(0, 0, w, h);

  if (studioWorldOverride) {
    const elapsed = ts * 0.001;
    renderStudioWorldSpec2D(ctx, w, h, studioWorldOverride, elapsed, elapsed * 10, 0);
  }

  for (const st of stars) {
    const alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(ts * 0.0018 + st.phase));
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x * w, st.y * h, st.size, 0, Math.PI * 2);
    ctx.fill();
  }

  const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
  const n = tier.size;

  const insets = getHudSafeInsets(true);
  const safeH = Math.max(180, h - insets.safeTop - insets.safeBottom);
  const railPad = Math.max(24, Math.min(42, Math.min(w, safeH) * 0.075));
  const maxBoard = Math.min(w - railPad * 2, safeH - railPad * 2, 540);
  const boardSize = Math.max(180, maxBoard);
  const bx = (w - boardSize) * 0.5;
  const by = insets.safeTop + (safeH - boardSize) * 0.5;
  const innerPad = Math.max(10, boardSize * 0.036);
  const innerSize = boardSize - innerPad * 2;
  const gap = Math.max(6, innerSize * 0.025);
  const cellSize = (innerSize - gap * (n - 1)) / n;
  const step = cellSize + gap;
  const gx0 = bx + innerPad;
  const gy0 = by + innerPad;

  boardMetrics = { x: gx0, y: gy0, size: innerSize, n, step, cellSize };

  const frameOuterPad = 14;
  const fx = bx - frameOuterPad;
  const fy = by - frameOuterPad;
  const fSize = boardSize + frameOuterPad * 2;

  ctx.save();
  const rimGrad = ctx.createLinearGradient(fx, fy, fx + fSize, fy + fSize);
  if (won) {
    rimGrad.addColorStop(0, 'rgba(52, 211, 153, 0.85)');
    rimGrad.addColorStop(0.5, 'rgba(43, 228, 255, 0.75)');
    rimGrad.addColorStop(1, 'rgba(255, 184, 28, 0.75)');
  } else {
    rimGrad.addColorStop(0, 'rgba(43, 228, 255, 0.55)');
    rimGrad.addColorStop(0.5, 'rgba(29, 110, 255, 0.35)');
    rimGrad.addColorStop(1, 'rgba(178, 75, 243, 0.55)');
  }
  drawRoundedRect(fx, fy, fSize, fSize, 26);
  ctx.fillStyle = 'rgba(9, 14, 28, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rimGrad;
  ctx.stroke();

  drawRoundedRect(bx, by, boardSize, boardSize, 18);
  ctx.fillStyle = 'rgba(7, 10, 20, 0.92)';
  ctx.fill();
  ctx.restore();

  const corners: readonly [number, number][] = [
    [fx + 10, fy + 10],
    [fx + fSize - 10, fy + 10],
    [fx + fSize - 10, fy + fSize - 10],
    [fx + 10, fy + fSize - 10],
  ];
  for (const [cx, cy] of corners) {
    drawFacetedPinIcon(cx, cy, 10, won ? '#34D399' : '#2BE4FF');
  }

  for (let r = 0; r < n; r++) {
    const rowLocked = completedLines.has(`r-${r}`);
    const cy = gy0 + r * step + cellSize * 0.5;
    const pipColor = rowLocked ? '#34D399' : 'rgba(148, 163, 184, 0.35)';
    const pipW = 4;
    const pipH = Math.max(12, cellSize * 0.42);
    ctx.save();
    if (rowLocked) {
      ctx.shadowColor = 'rgba(52, 211, 153, 0.6)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx0, cy);
      ctx.lineTo(gx0 + innerSize, cy);
      ctx.stroke();
    }
    ctx.fillStyle = pipColor;
    drawRoundedRect(fx + 5, cy - pipH * 0.5, pipW, pipH, 2);
    ctx.fill();
    drawRoundedRect(fx + fSize - 9, cy - pipH * 0.5, pipW, pipH, 2);
    ctx.fill();
    ctx.restore();
  }

  for (let c = 0; c < n; c++) {
    const colLocked = completedLines.has(`c-${c}`);
    const cx = gx0 + c * step + cellSize * 0.5;
    const pipColor = colLocked ? '#34D399' : 'rgba(148, 163, 184, 0.35)';
    const pipW = Math.max(12, cellSize * 0.42);
    const pipH = 4;
    ctx.save();
    if (colLocked) {
      ctx.shadowColor = 'rgba(52, 211, 153, 0.6)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, gy0);
      ctx.lineTo(cx, gy0 + innerSize);
      ctx.stroke();
    }
    ctx.fillStyle = pipColor;
    drawRoundedRect(cx - pipW * 0.5, fy + 5, pipW, pipH, 2);
    ctx.fill();
    drawRoundedRect(cx - pipW * 0.5, fy + fSize - 9, pipW, pipH, 2);
    ctx.fill();
    ctx.restore();
  }

  const maxLift = Math.max(7, cellSize * 0.14);
  const radius = Math.max(8, cellSize * 0.18);

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      const target = grid[idx] ? 1 : 0;
      const speed = 10;
      const curLift = cellLift[idx] ?? 0;
      let nextLift = curLift + (target - curLift) * Math.min(1, dt * speed);
      if (Math.abs(target - nextLift) < 0.005) nextLift = target;
      cellLift[idx] = nextLift;

      const x = gx0 + c * step;
      const y = gy0 + r * step;

      ctx.save();
      drawRoundedRect(x, y, cellSize, cellSize, radius);
      const wellGrad = ctx.createLinearGradient(x, y, x, y + cellSize);
      wellGrad.addColorStop(0, '#090F22');
      wellGrad.addColorStop(1, '#111A36');
      ctx.fillStyle = wellGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (nextLift < 0.18) {
        ctx.strokeStyle = 'rgba(124, 238, 255, 0.22)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x + cellSize * 0.5, y + cellSize * 0.5, shapesAssist ? cellSize * 0.18 : cellSize * 0.11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      const lift = cellLift[idx] ?? 0;
      if (lift <= 0.02) continue;

      const x = gx0 + c * step;
      const baseY = gy0 + r * step;
      const liftPx = maxLift * lift;
      const topY = baseY - liftPx;
      const lineLocked = completedLines.has(`r-${r}`) || completedLines.has(`c-${c}`);

      const topLight = won || lineLocked ? '#6EE7B7' : '#7CEEFF';
      const topBody = won || lineLocked ? '#10B981' : '#2BE4FF';
      const faceBot = won || lineLocked ? '#047857' : '#1D6EFF';
      const skirtTop = won || lineLocked ? '#065F46' : '#1645B8';
      const skirtBot = won || lineLocked ? '#022C22' : '#0B1D52';
      const glowCol = won || lineLocked ? 'rgba(52, 211, 153, 0.38)' : 'rgba(43, 228, 255, 0.35)';

      ctx.save();
      drawRoundedRect(x + 2, baseY + 3, cellSize - 4, cellSize - 2, radius);
      ctx.fillStyle = `rgba(2, 6, 20, ${(0.55 * lift).toFixed(2)})`;
      ctx.fill();

      const skirtGrad = ctx.createLinearGradient(x, topY + cellSize - 4, x, baseY + cellSize);
      skirtGrad.addColorStop(0, skirtTop);
      skirtGrad.addColorStop(1, skirtBot);
      drawRoundedRect(x, topY + liftPx * 0.35, cellSize, cellSize - liftPx * 0.35 + liftPx, radius);
      ctx.fillStyle = skirtGrad;
      ctx.fill();

      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 12 * lift;
      const topGrad = ctx.createLinearGradient(x, topY, x, topY + cellSize);
      topGrad.addColorStop(0, topLight);
      topGrad.addColorStop(0.42, topBody);
      topGrad.addColorStop(1, faceBot);
      drawRoundedRect(x, topY, cellSize, cellSize, radius);
      ctx.fillStyle = topGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const glyphSize = cellSize * (shapesAssist ? 0.34 : 0.28);
      const isRecentOrigin =
        lastTapOrigin !== null && lastTapOrigin.r === r && lastTapOrigin.c === c && ts - lastTapOrigin.time < 1200;
      drawFacetedPinIcon(
        x + cellSize * 0.5,
        topY + cellSize * 0.5,
        glyphSize,
        isRecentOrigin ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)',
      );
      ctx.restore();
    }
  }

  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    if (!p) continue;
    p.t += dt * 2.6;
    if (p.t >= 1) {
      pulses.splice(i, 1);
      continue;
    }
    const alpha = (1 - p.t) * 0.55;
    const cx = gx0 + p.c * step + cellSize * 0.5;
    const cy = gy0 + p.r * step + cellSize * 0.5;
    const reach = step * (0.6 + p.t * 0.85);
    ctx.save();
    ctx.strokeStyle = `rgba(124, 238, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 3 * (1 - p.t) + 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - reach, cy);
    ctx.lineTo(cx + reach, cy);
    ctx.moveTo(cx, cy - reach);
    ctx.lineTo(cx, cy + reach);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    if (!sp) continue;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vx *= 0.94;
    sp.vy *= 0.94;
    sp.life -= dt;
    if (sp.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (hintCell && !won) {
    if (ts > hintCell.expiresAt) {
      hintCell = null;
    } else {
      const x = gx0 + hintCell.c * step;
      const liftOffset = maxLift * (cellLift[hintCell.idx] || 0);
      const y = gy0 + hintCell.r * step - liftOffset;
      const pulse = 0.55 + 0.45 * Math.sin(ts * 0.01);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 184, 28, ${pulse.toFixed(2)})`;
      ctx.shadowColor = 'rgba(255, 184, 28, 0.85)';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      drawRoundedRect(x - 2, y - 2, cellSize + 4, cellSize + 4, radius + 2);
      ctx.stroke();

      ctx.fillStyle = '#FFE074';
      ctx.font = `bold ${Math.max(12, Math.round(cellSize * 0.28))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', x + cellSize * 0.5, y + cellSize * 0.22);
      ctx.restore();
    }
  }

  requestAnimationFrame(renderFrame);
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  cosmicPlaylist.resumeIfEnabled();
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const { x, y, n, step, cellSize } = boardMetrics;

  const c = Math.floor((px - x) / step);
  const r = Math.floor((py - y) / step);
  if (r < 0 || r >= n || c < 0 || c >= n) return;

  const relX = px - (x + c * step);
  const relY = py - (y + r * step);
  if (relX >= -2 && relX <= cellSize + 2 && relY >= -14 && relY <= cellSize + 4) {
    applyTap(r, c);
  }
});

function renderTierPills(): void {
  const host = document.getElementById('tierPills');
  if (!host) return;
  host.innerHTML = '';
  PRISM_PULSE_TIERS.forEach((t, idx) => {
    const active = idx === currentTierIdx;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = active
      ? 'btn-pill px-2.5 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] text-[#050814] shadow-md shadow-cyan-500/20 cursor-pointer'
      : 'btn-pill px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/60 cursor-pointer';
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      sfx.unlock();
      cosmicPlaylist.resumeIfEnabled();
      startGame(idx);
    });
    host.appendChild(btn);
  });
}

function syncSoundUI(): void {
  const muted = sfx.muted || adultSound.isMuted();
  document.getElementById('soundOnIcon')?.classList.toggle('hidden', muted);
  document.getElementById('soundOffIcon')?.classList.toggle('hidden', !muted);
}

function bootGame(): void {
  const iconSvg = getGameIconSvg('prism-pulse');
  const brand = document.getElementById('gameBrandIcon');
  if (brand) brand.innerHTML = iconSvg;
  const winBrand = document.getElementById('winBrandIcon');
  if (winBrand) winBrand.innerHTML = iconSvg;

  bindFullscreenButton(document.getElementById('fullscreenBtn'), { targetEl: document.documentElement });
  syncSoundUI();

  const trackLabel = document.getElementById('trackLabel');
  const initialTrack = COSMIC_TRACK_PLAYLIST.find((t) => t.id === cosmicPlaylist.getCurrentTrackId());
  if (trackLabel && initialTrack) trackLabel.textContent = initialTrack.name;

  window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
    syncSoundUI();
    cosmicPlaylist.syncWithAudioSettings();
  });

  document.getElementById('undoBtn')?.addEventListener('click', () => {
    if (history.length === 0 || won) return;
    sfx.unlock();
    const prev = history.pop();
    if (!prev) return;
    grid = prev;
    moves = Math.max(0, moves - 1);
    const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
    completedLines = computeCompletedLineKeys(grid, tier.size);
    hintCell = null;
    sfx.playTone(340, 'sine', 0.08, 0.06);
    syncHud();
  });

  document.getElementById('resetBtn')?.addEventListener('click', () => {
    sfx.unlock();
    resetBoard();
  });

  document.getElementById('hintBtn')?.addEventListener('click', () => {
    if (won) return;
    const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
    const solution = solvePrismPulseGF2(grid, tier.size);
    const first = solution[0];
    if (first) {
      hintsUsed++;
      hintCell = { ...first, expiresAt: performance.now() + 4500 };
      sfx.playHint();
    }
  });

  document.getElementById('shapesBtn')?.addEventListener('click', (e) => {
    shapesAssist = !shapesAssist;
    const btn = e.currentTarget as HTMLElement;
    btn.setAttribute('aria-pressed', String(shapesAssist));
    btn.classList.toggle('border-cyan-400/60', shapesAssist);
    btn.classList.toggle('text-[#2BE4FF]', shapesAssist);
  });

  document.getElementById('trackBtn')?.addEventListener('click', () => {
    const next = cosmicPlaylist.nextTrack();
    if (trackLabel) trackLabel.textContent = next.name;
    if (!adultSound.isMuted() && !sfx.muted) {
      cosmicPlaylist.start(next.id);
    }
  });

  document.getElementById('muteBtn')?.addEventListener('click', () => {
    const nextEnabled = adultSound.isMuted();
    sfx.muted = !nextEnabled;
    adultSound.setMuted(!nextEnabled);
    syncSoundUI();
    if (nextEnabled) {
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
  });

  document.getElementById('duelBtn')?.addEventListener('click', async () => {
    const duelCode = generatePrismPulseDuelCode();
    startGame(1, duelCode);
    const base = window.location.href.split('?')[0] || 'https://play.gamepad.win/puzzles/prism-pulse';
    const url = new URL(base);
    url.searchParams.set('duel', duelCode);
    try {
      await navigator.clipboard.writeText(
        `⚔️ I challenged you on Prism Pulse (${duelCode})! Same optical grid, Par ${parMoves}:\n${url.toString()}`,
      );
      const btn = document.getElementById('duelBtn');
      if (btn) {
        btn.innerHTML = '<span>✅</span><span>Duel Copied!</span>';
        setTimeout(() => {
          btn.innerHTML = '<span>⚔️</span><span>1v1 Duel</span>';
        }, 2200);
      }
    } catch {
      // Clipboard optional
    }
  });

  document.getElementById('inspectBtn')?.addEventListener('click', () => {
    const modal = document.getElementById('winModal');
    modal?.classList.add('hidden');
    modal?.classList.remove('flex');
    document.getElementById('returnModalBtn')?.classList.remove('hidden');
  });

  document.getElementById('returnModalBtn')?.addEventListener('click', () => {
    openVictoryModal();
    document.getElementById('returnModalBtn')?.classList.add('hidden');
  });

  document.getElementById('nextBoardBtn')?.addEventListener('click', () => {
    startGame(currentTierIdx);
  });

  document.getElementById('copyRecapBtn')?.addEventListener('click', async () => {
    const tier = PRISM_PULSE_TIERS[currentTierIdx] ?? PRISM_PULSE_TIERS[1]!;
    const starsCount = moves <= parMoves ? 3 : moves <= parMoves + 3 ? 2 : 1;
    const n = tier.size;
    const rows = Array.from({ length: n }, () => '🟦'.repeat(n));
    const shareUrl = activeSeed.startsWith('DUEL-')
      ? (() => {
          const u = new URL(window.location.href.split('?')[0] || 'https://play.gamepad.win/puzzles/prism-pulse');
          u.searchParams.set('duel', activeSeed);
          return u.toString();
        })()
      : 'https://play.gamepad.win/puzzles/prism-pulse';
    const text = `GAMEPAD.win — Prism Pulse (${tier.label})\n${'★'.repeat(starsCount)}${'☆'.repeat(3 - starsCount)} • ${moves}/${parMoves} Moves\n${rows.join('\n')}\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      const btn = document.getElementById('copyRecapBtn');
      if (btn) {
        btn.textContent = '✅ Recap Copied!';
        setTimeout(() => {
          btn.textContent = '📲 Copy Share Recap';
        }, 2200);
      }
    } catch {
      // Clipboard optional
    }
  });

  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => resizeCanvas()).observe(wrapper);
  }
  resizeCanvas();
  startGame(currentTierIdx, urlDuel || null);
  requestAnimationFrame(renderFrame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootGame);
} else {
  bootGame();
}
