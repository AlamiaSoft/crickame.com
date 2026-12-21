import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  WOODLAND_CLIFF_TEX_URL,
  WOODLAND_TRAIL_BOAT_URL,
  WOODLAND_TRAIL_CRITTERS,
  WOODLAND_TRAIL_HEROES,
  WOODLAND_TRAIL_STAGES,
  WOODLAND_TRAIL_WORLDS,
  createInitialSideScrollerState,
  getDailyWoodlandTrailStageIndex,
  getPlatformBoundsAtTime,
  getWoodlandCritterById,
  getWoodlandHeroById,
  getWoodlandWorldById,
  stepSideScrollerPhysics,
  type SideScrollerEvent,
  type SideScrollerHeroProfile,
  type SideScrollerPhysicsInput,
  type SideScrollerRuntimeState,
  type SideScrollerStageSpec,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { bindFullscreenButton } from '../services/fullscreen';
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

// ---------------------------------------------------------------------------
// Self-contained Chroma-Key + Valley-Aware 4-Column Sheet Slicer
// ---------------------------------------------------------------------------

function keyMagentaAndDespill(data: Uint8ClampedArray, w: number, h: number): void {
  const tol = 62;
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
    const rad = Math.round(w * 0.06);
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

function keySingleProp(img: HTMLImageElement): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const work = document.createElement('canvas');
  work.width = w; work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) return null;
  wctx.drawImage(img, 0, 0, w, h);
  const imgData = wctx.getImageData(0, 0, w, h);
  keyMagentaAndDespill(imgData.data, w, h);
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
  playSpring() { this.unlock(); this.tone(280, 0.12, 0.05); this.tone(560, 0.22, 0.05, 0.05, 'sine'); }
  playCollect(isChick: boolean) {
    this.unlock();
    if (isChick) { this.tone(523.25, 0.15, 0.05, 0, 'sine'); this.tone(783.99, 0.22, 0.05, 0.07, 'triangle'); }
    else { this.tone(this.notes[Math.floor(Math.random() * 5) + 2]!, 0.14, 0.045, 0, 'sine'); }
  }
  playCheckpoint() { this.unlock(); this.tone(392, 0.18, 0.045, 0, 'sine'); this.tone(523.25, 0.26, 0.045, 0.08, 'sine'); }
  playRespawn() { this.unlock(); this.tone(240, 0.16, 0.045, 0, 'triangle'); this.tone(180, 0.2, 0.035, 0.08, 'sine'); }
  playGoal() {
    this.unlock();
    [0, 2, 4, 5, 7].forEach((n, i) => this.tone(this.notes[n]!, 0.34, 0.055, i * 0.075, i % 2 === 0 ? 'triangle' : 'sine'));
  }
}

const audio = new TrailAudio();

// ---------------------------------------------------------------------------
// Assets & State
// ---------------------------------------------------------------------------

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const wrapper = document.getElementById('canvasWrapper') as HTMLElement;

const sheetCache = new Map<string, SlicedSheet>();
const backdropCache = new Map<string, HTMLImageElement>();
let boatCanvas: HTMLCanvasElement | null = null;
let cliffPattern: CanvasPattern | null = null;

function preloadAssets(): void {
  for (const w of WOODLAND_TRAIL_WORLDS) {
    if (backdropCache.has(w.backdropUrl)) continue;
    const im = new Image(); im.src = w.backdropUrl; backdropCache.set(w.backdropUrl, im);
  }
  const boat = new Image();
  boat.onload = () => { boatCanvas = keySingleProp(boat); };
  boat.src = WOODLAND_TRAIL_BOAT_URL;

  const cliff = new Image();
  cliff.onload = () => {
    const w = cliff.naturalWidth || 256;
    const h = cliff.naturalHeight || 256;
    const tile = document.createElement('canvas');
    tile.width = w * 2;
    tile.height = h * 2;
    const tc = tile.getContext('2d');
    if (tc) {
      tc.drawImage(cliff, 0, 0, w, h);
      tc.save(); tc.translate(w * 2, 0); tc.scale(-1, 1); tc.drawImage(cliff, 0, 0, w, h); tc.restore();
      tc.save(); tc.translate(0, h * 2); tc.scale(1, -1); tc.drawImage(cliff, 0, 0, w, h); tc.restore();
      tc.save(); tc.translate(w * 2, h * 2); tc.scale(-1, -1); tc.drawImage(cliff, 0, 0, w, h); tc.restore();
      cliffPattern = ctx.createPattern(tile, 'repeat');
    } else {
      cliffPattern = ctx.createPattern(cliff, 'repeat');
    }
  };
  cliff.src = WOODLAND_CLIFF_TEX_URL;

  const urls = new Set<string>();
  for (const c of WOODLAND_TRAIL_CRITTERS) {
    urls.add(c.sheetUrl);
    if (c.walkSheetUrl) urls.add(c.walkSheetUrl);
  }
  for (const u of urls) {
    if (sheetCache.has(u)) continue;
    sheetCache.set(u, { frames: [], ready: false });
    const im = new Image();
    im.onload = () => sheetCache.set(u, sliceSheet(im));
    im.src = u;
  }
}

let stageIdx = 0;
let mode: 'practice' | 'daily' = 'practice';
let stage: SideScrollerStageSpec = WOODLAND_TRAIL_STAGES[0]!;
let hero: SideScrollerHeroProfile = getWoodlandHeroById(stage.defaultHeroId);
let sim: SideScrollerRuntimeState = createInitialSideScrollerState(stage, hero.id);
let particles: Particle[] = [];
let cssW = 1280, cssH = 720, viewScale = 1, camX = 0, animTime = 0;
let lastFrameMs = performance.now(), accumulator = 0;
let beatTimer = 0, winTimer: number | null = null;
let runStartedAtMs = Date.now();
let touchPref: 'auto' | 'on' | 'off' = 'auto';
let dismissedPortrait = false;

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
  for (let i = 0; i < count; i++) {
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
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || cssW < 860;
  const show = touchPref === 'on' || (touchPref === 'auto' && isTouch);
  el.classList.toggle('show', show);
  const lbl = document.getElementById('touchToggleLabel');
  if (lbl) lbl.textContent = `Touch Controls: ${touchPref[0]!.toUpperCase()}${touchPref.slice(1)}`;
  const abBtn = document.getElementById('touchAbility');
  if (abBtn) abBtn.textContent = hero.ability === 'dash' ? 'Dash' : 'Glide';
  const abTool = document.getElementById('abilityToolBtn');
  if (abTool) abTool.textContent = hero.abilityLabel;
}

function updateOrientationPrompt(): void {
  const prompt = document.getElementById('orientationPrompt');
  if (!prompt) return;
  const needRotate = Math.min(cssW, cssH) < 560 && cssH > cssW * 1.05 && !dismissedPortrait;
  prompt.classList.toggle('hidden', !needRotate);
  prompt.classList.toggle('flex', needRotate);
}

function resizeCanvas(): void {
  const rect = wrapper.getBoundingClientRect();
  cssW = Math.max(200, Math.floor(rect.width));
  cssH = Math.max(200, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewScale = Math.max(0.55, Math.min(1.45, cssH / stage.worldHeight));
  syncTouchVisibility();
  updateOrientationPrompt();
}

function loadStage(idx: number, nextMode: 'practice' | 'daily' = 'practice', heroOverride?: string): void {
  if (winTimer !== null) { window.clearTimeout(winTimer); winTimer = null; }
  stageIdx = Math.max(0, Math.min(WOODLAND_TRAIL_STAGES.length - 1, idx));
  mode = nextMode;
  stage = WOODLAND_TRAIL_STAGES[stageIdx]!;
  hero = getWoodlandHeroById(heroOverride ?? stage.defaultHeroId);
  sim = createInitialSideScrollerState(stage, hero.id);
  particles = [];
  camX = 0;
  runStartedAtMs = Date.now();
  keys.jumpQueued = false;
  keys.abilityQueued = false;

  document.getElementById('winModal')?.classList.add('hidden');
  document.getElementById('winModal')?.classList.remove('flex');
  resizeCanvas();
  syncSelects();
  updateHud();
  showBeat(stage.storyIntro, 3.4);
  void startTrackedGameRun('woodland-trail', mode);
}

function syncSelects(): void {
  const ss = document.getElementById('stageSelect') as HTMLSelectElement | null;
  if (ss) ss.value = String(stageIdx);
  const hs = document.getElementById('heroSelect') as HTMLSelectElement | null;
  if (hs) hs.value = hero.id;
}

function updateHud(): void {
  const sc = document.getElementById('scoreDisplay');
  if (sc) sc.textContent = String(sim.score);
  const it = document.getElementById('itemsDisplay');
  if (it) it.textContent = `${sim.collectedIds.length}/${stage.collectibles.length}`;
  const sub = document.getElementById('stageSubtitle');
  if (sub) sub.textContent = `${stage.id}. ${stage.title}`;
}

function handleEvents(events: SideScrollerEvent[]): void {
  for (const ev of events) {
    if (ev.type === 'collect') {
      audio.playCollect((ev.points ?? 0) >= 150);
      burst(ev.x, ev.y, ['#FFD166', '#FFF7E8', '#FF9E64'], 10);
      updateHud();
    } else if (ev.type === 'spring') {
      audio.playSpring();
      burst(ev.x, ev.y, ['#E86F5A', '#FFD166', '#FFF7E8'], 12);
    } else if (ev.type === 'checkpoint') {
      audio.playCheckpoint();
      burst(ev.x, ev.y - 24, ['#FFD166', '#96D881'], 14);
      showBeat('Lantern checkpoint lit!', 2.2);
    } else if (ev.type === 'ferry_board') {
      showBeat('All aboard the wooden ferry!', 2.2);
    } else if (ev.type === 'respawn') {
      audio.playRespawn();
      burst(ev.x, ev.y, ['#67C6D9', '#FFFFFF'], 10);
    } else if (ev.type === 'goal_reached') {
      audio.playGoal();
      burst(ev.x, ev.y, ['#FFD166', '#FF7E67', '#96D881', '#FFF7E8'], 28);
      showBeat('Reunited! ♥', 2.8);
      updateHud();
      const utcDateKey = new Date().toISOString().slice(0, 10);
      void reportGameScore({
        gameId: 'woodland-trail',
        rawScore: sim.score,
        won: true,
        mode,
        durationSeconds: Math.max(1, Math.round((Date.now() - runStartedAtMs) / 1000)),
        idempotencyKey: `woodland-trail-${mode}-${utcDateKey}-s${stage.id}-${runStartedAtMs}`,
      });
      winTimer = window.setTimeout(showWinModal, 850);
    }
  }
}

function drawPreview(el: HTMLCanvasElement | null, sheetUrl: string, frameIdx: number): void {
  if (!el) return;
  const cctx = el.getContext('2d');
  if (!cctx) return;
  cctx.clearRect(0, 0, el.width, el.height);
  const f = sheetCache.get(sheetUrl)?.frames[frameIdx];
  if (f) cctx.drawImage(f, 4, 4, el.width - 8, el.height - 8);
}

function showWinModal(): void {
  const modal = document.getElementById('winModal');
  if (!modal) return;
  const goalCritter = getWoodlandCritterById(stage.goalCritterId);
  (document.getElementById('winTitle') as HTMLElement).textContent = `${hero.name} & ${goalCritter.name} Reunited!`;
  (document.getElementById('winSubtitle') as HTMLElement).textContent = `${stage.id}. ${stage.title}`;
  (document.getElementById('winTime') as HTMLElement).textContent = `${sim.time.toFixed(1)}s`;
  (document.getElementById('winItems') as HTMLElement).textContent = `${sim.collectedIds.length}/${stage.collectibles.length}`;
  (document.getElementById('winScore') as HTMLElement).textContent = String(sim.score);
  drawPreview(document.getElementById('winHeroCanvas') as HTMLCanvasElement | null, hero.sheetUrl, 3);
  drawPreview(document.getElementById('winGoalCanvas') as HTMLCanvasElement | null, goalCritter.sheetUrl, 3);
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

// ---------------------------------------------------------------------------
// Multi-Layer Parallax & Modular Painted Stage Renderer
// ---------------------------------------------------------------------------

function render(): void {
  const biome = getWoodlandWorldById(stage.biomeId);
  const worldVisW = cssW / viewScale;
  const sky = ctx.createLinearGradient(0, 0, 0, cssH);
  sky.addColorStop(0, biome.skyTop);
  sky.addColorStop(1, biome.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cssW, cssH);

  // Layer 0: Far painted 16:9 biome backdrop (0.14x parallax)
  const bg = backdropCache.get(stage.backdropUrl);
  if (bg && bg.complete && bg.naturalWidth > 0) {
    const sc = Math.max(cssW / bg.naturalWidth, cssH / bg.naturalHeight) * 1.12;
    const dw = bg.naturalWidth * sc, dh = bg.naturalHeight * sc;
    const px = -((camX * 0.14) % Math.max(120, dw * 0.45));
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(bg, px, (cssH - dh) * 0.5, dw, dh);
    if (px + dw < cssW) ctx.drawImage(bg, px + dw - 2, (cssH - dh) * 0.5, dw, dh);
    ctx.restore();
    ctx.fillStyle = biome.overlayTint;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  // Layer 1: Soft rolling mid-ground hills (0.36x parallax)
  ctx.fillStyle = 'rgba(130, 186, 134, 0.34)';
  ctx.beginPath();
  ctx.moveTo(0, cssH);
  for (let x = 0; x <= cssW + 40; x += 40) {
    const wx = x + camX * 0.36;
    const hy = cssH * 0.72 + Math.sin(wx * 0.004) * 34 + Math.cos(wx * 0.009) * 18;
    ctx.lineTo(x, hy);
  }
  ctx.lineTo(cssW, cssH);
  ctx.closePath();
  ctx.fill();

  // Transform into playable world coordinates (Layer 2)
  ctx.save();
  ctx.scale(viewScale, viewScale);
  ctx.translate(-camX, 0);

  // Continuous sparkling river/stream band tucked behind foreground cliffs
  if (stage.hazards.length > 0) {
    const waterY = Math.min(...stage.hazards.map((h) => h.y));
    const waterBottom = Math.max(stage.worldHeight + 120, waterY + 260);
    const wxStart = camX - 60;
    const wxEnd = camX + worldVisW + 60;
    const wg = ctx.createLinearGradient(0, waterY, 0, waterBottom);
    wg.addColorStop(0, biome.waterTop);
    wg.addColorStop(1, biome.waterDeep);
    ctx.fillStyle = wg;
    ctx.fillRect(wxStart, waterY, wxEnd - wxStart, waterBottom - waterY);
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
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

  // Modular Foreground Platforms
  for (const p of stage.platforms) {
    const cs = sim.crumbleTimers[p.id];
    if (p.kind === 'crumble' && cs?.state === 'gone') continue;
    const b = getPlatformBoundsAtTime(p, sim.time);
    if (b.x + b.w < camX - 100 || b.x > camX + worldVisW + 100) continue;
    const shakeX = cs?.state === 'shaking' ? Math.sin(animTime * 55) * 3.5 : 0;
    const px = b.x + shakeX;

    if (p.kind === 'ground') {
      // Tactile earth body tiled seamlessly with mirrored GTX 1080 Ti cliff-earth-tex.jpg
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px, b.y + 10, b.w, b.h + 120, [14, 14, 0, 0]);
      ctx.clip();
      ctx.fillStyle = biome.islandSide;
      ctx.fillRect(px, b.y + 10, b.w, b.h + 120);
      if (cliffPattern) {
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = cliffPattern;
        ctx.fillRect(px, b.y + 10, b.w, b.h + 120);
        ctx.globalAlpha = 1;
      }
      const cg = ctx.createLinearGradient(0, b.y + 10, 0, b.y + b.h + 40);
      cg.addColorStop(0, 'rgba(54, 34, 18, 0.36)');
      cg.addColorStop(0.28, 'rgba(72, 48, 30, 0.14)');
      cg.addColorStop(1, 'rgba(42, 26, 14, 0.42)');
      ctx.fillStyle = cg;
      ctx.fillRect(px, b.y + 10, b.w, b.h + 120);
      ctx.restore();
      // Overhanging mossy grass cap
      ctx.fillStyle = biome.islandSide;
      ctx.beginPath(); ctx.roundRect(px - 4, b.y + 6, b.w + 8, 24, 12); ctx.fill();
      ctx.fillStyle = biome.islandTop;
      ctx.beginPath(); ctx.roundRect(px - 6, b.y - 2, b.w + 12, 22, 11); ctx.fill();
      ctx.fillStyle = biome.islandConnectedTop;
      ctx.beginPath(); ctx.roundRect(px + 2, b.y - 2, b.w - 4, 10, 6); ctx.fill();
    } else if (p.kind === 'bridge' || p.kind === 'moving') {
      ctx.fillStyle = '#6D4316';
      ctx.beginPath(); ctx.roundRect(px, b.y + 6, b.w, b.h - 2, 8); ctx.fill();
      ctx.fillStyle = p.kind === 'moving' ? '#D69A52' : '#BA854F';
      ctx.beginPath(); ctx.roundRect(px, b.y, b.w, b.h - 6, 8); ctx.fill();
      ctx.fillStyle = '#8E572A';
      for (let lx = px + 14; lx < px + b.w - 8; lx += 22) {
        ctx.fillRect(lx, b.y + 2, 3, b.h - 10);
      }
    } else if (p.kind === 'crumble') {
      ctx.fillStyle = cs?.state === 'shaking' ? '#A8947E' : '#8A7B69';
      ctx.beginPath(); ctx.roundRect(px, b.y + 4, b.w, b.h, 10); ctx.fill();
      ctx.fillStyle = cs?.state === 'shaking' ? '#E3B98A' : '#B7C79E';
      ctx.beginPath(); ctx.roundRect(px, b.y, b.w, 12, 6); ctx.fill();
    } else if (p.kind === 'spring') {
      // Bouncy spotted red toadstool pad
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
      // Hand-painted wooden ferry boat
      const bob = Math.sin(animTime * 4.5) * 2.5;
      if (boatCanvas) {
        const ratio = boatCanvas.height / Math.max(1, boatCanvas.width);
        const bw = b.w + 38, bh = bw * ratio;
        ctx.drawImage(boatCanvas, px - 19, b.y - bh * 0.52 + 8 + bob, bw, bh);
      } else {
        ctx.fillStyle = '#9C6635';
        ctx.beginPath(); ctx.roundRect(px, b.y, b.w, b.h, 10); ctx.fill();
      }
    }
  }

  // Lantern Checkpoints
  for (const cp of stage.checkpoints) {
    const lit = sim.activeCheckpoints.includes(cp.id);
    ctx.fillStyle = '#6D482A';
    ctx.fillRect(cp.x - 3, cp.y - 50, 6, 50);
    ctx.fillStyle = lit ? '#FFD166' : '#DCE6DC';
    ctx.beginPath(); ctx.arc(cp.x, cp.y - 52, 10, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
      ctx.beginPath(); ctx.arc(cp.x, cp.y - 52, 22 + Math.sin(animTime * 5) * 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Collectibles
  for (const col of stage.collectibles) {
    if (sim.collectedIds.includes(col.id)) continue;
    const cy = col.y + Math.sin(animTime * 4 + col.x * 0.04) * 5;
    if (col.kind === 'chick') {
      const f = sheetCache.get(getWoodlandCritterById('chicks-nest').sheetUrl)?.frames[3];
      if (f) ctx.drawImage(f, col.x - 22, cy - 22, 44, 44);
    } else {
      ctx.fillStyle = col.kind === 'acorn' ? '#FFD166' : '#FF7E67';
      ctx.beginPath(); ctx.arc(col.x, cy, col.kind === 'acorn' ? 11 : 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col.kind === 'acorn' ? '#8E572A' : '#52B788';
      ctx.beginPath(); ctx.ellipse(col.x, cy - 8, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Waiting Goal Friend
  const goalCritter = getWoodlandCritterById(stage.goalCritterId);
  const gf = sheetCache.get(goalCritter.sheetUrl)?.frames[sim.won ? 3 : 2];
  const gBounce = Math.abs(Math.sin(animTime * (sim.won ? 10 : 4))) * (sim.won ? 14 : 4);
  if (gf) ctx.drawImage(gf, stage.goal.x - 8, stage.goal.y - 12 - gBounce, 88, 88);

  // Hero Sprite (uses real 4-frame walk-cycle sheet when available!)
  const running = sim.grounded && Math.abs(sim.vx) > 25;
  const walkSheet = hero.walkSheetUrl ? sheetCache.get(hero.walkSheetUrl) : undefined;
  let heroFrame: HTMLCanvasElement | undefined;
  if (running && walkSheet?.ready) {
    heroFrame = walkSheet.frames[Math.floor(sim.walkPhase) % 4];
  } else {
    const expr = sim.won ? 3 : !sim.grounded ? 2 : running ? 2 : 1;
    heroFrame = sheetCache.get(hero.sheetUrl)?.frames[expr];
  }
  const hx = sim.x + sim.w * 0.5;
  const hy = sim.y + sim.h;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale((1 / Math.sqrt(Math.max(0.7, sim.squash))) * sim.facing, sim.squash);
  if (sim.fluttering) ctx.rotate(Math.sin(animTime * 22) * 0.12);
  if (heroFrame) ctx.drawImage(heroFrame, -36, -68, 72, 72);
  ctx.restore();

  // Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Fixed-Timestep Loop & Input
// ---------------------------------------------------------------------------

function tick(nowMs: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  animTime += dt;
  accumulator += dt;

  const fixedStep = 1 / 60;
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

  // Trigger declarative story beats on horizontal progress
  for (const beat of stage.storyBeats) {
    if (sim.x >= beat.triggerX && sim.lastBeatId !== beat.id && beat.id !== 'beat_start') {
      sim.lastBeatId = beat.id;
      showBeat(beat.text, beat.durationSec ?? 3.0);
    }
  }

  // Smooth look-ahead side-scrolling camera clamped to world bounds
  const worldVisW = cssW / viewScale;
  const targetCamX = Math.max(
    0,
    Math.min(Math.max(0, stage.worldWidth - worldVisW), sim.x + sim.facing * 95 - worldVisW * 0.42),
  );
  camX += (targetCamX - camX) * Math.min(1, dt * 6.5);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!;
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    p.alpha -= p.decay * dt;
    if (p.alpha <= 0) particles.splice(i, 1);
  }

  render();
  requestAnimationFrame(tick);
}

function bindHold(id: string, onDown: () => void, onUp: () => void): void {
  const btn = document.getElementById(id);
  if (!btn) return;
  const down = (e: Event) => { e.preventDefault(); audio.unlock(); btn.classList.add('pressed'); onDown(); };
  const up = () => { btn.classList.remove('pressed'); onUp(); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
}

function bindEvents(): void {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!keys.jumpHeld) keys.jumpQueued = true;
      keys.jumpHeld = true;
      audio.unlock();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
      keys.abilityQueued = true;
      audio.unlock();
    } else if (e.code === 'KeyR') {
      loadStage(stageIdx, mode, hero.id);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.jumpHeld = false;
  });

  bindHold('touchLeft', () => { keys.left = true; }, () => { keys.left = false; });
  bindHold('touchRight', () => { keys.right = true; }, () => { keys.right = false; });
  bindHold('touchJump', () => { keys.jumpQueued = true; keys.jumpHeld = true; }, () => { keys.jumpHeld = false; });
  bindHold('touchAbility', () => { keys.abilityQueued = true; }, () => {});

  document.getElementById('stageSelect')?.addEventListener('change', (e) => {
    const i = Number((e.target as HTMLSelectElement).value);
    if (Number.isFinite(i)) loadStage(i, 'practice');
  });
  document.getElementById('heroSelect')?.addEventListener('change', (e) => {
    const hId = (e.target as HTMLSelectElement).value;
    hero = getWoodlandHeroById(hId);
    sim.heroId = hero.id;
    syncTouchVisibility();
    showBeat(`${hero.name}: ${hero.abilityLabel}!`, 2.0);
  });
  document.getElementById('dailyBtn')?.addEventListener('click', () => {
    loadStage(getDailyWoodlandTrailStageIndex(new Date().toISOString().slice(0, 10)), 'daily');
  });
  document.getElementById('resetBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));
  document.getElementById('restartToolBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));
  document.getElementById('abilityToolBtn')?.addEventListener('click', () => { keys.abilityQueued = true; audio.unlock(); });
  document.getElementById('nextStageBtn')?.addEventListener('click', () => loadStage((stageIdx + 1) % WOODLAND_TRAIL_STAGES.length, 'practice'));
  document.getElementById('replayBtn')?.addEventListener('click', () => loadStage(stageIdx, mode, hero.id));

  document.getElementById('muteBtn')?.addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    const lbl = document.getElementById('muteLabel');
    if (lbl) lbl.textContent = audio.isMuted() ? 'Woodland Audio: Off' : 'Woodland Audio: On';
  });
  document.getElementById('touchToggleBtn')?.addEventListener('click', () => {
    touchPref = touchPref === 'auto' ? 'on' : touchPref === 'on' ? 'off' : 'auto';
    syncTouchVisibility();
  });
  window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
    audio.sync();
    const lbl = document.getElementById('muteLabel');
    if (lbl) lbl.textContent = audio.isMuted() ? 'Woodland Audio: Off' : 'Woodland Audio: On';
  });

  document.getElementById('enterLandscapeBtn')?.addEventListener('click', () => {
    dismissedPortrait = true;
    const el = document.documentElement;
    if (el.requestFullscreen) {
      void el.requestFullscreen().then(() => {
        (screen.orientation as { lock?: (o: string) => Promise<void> })?.lock?.('landscape').catch(() => {});
      }).catch(() => {});
    }
    updateOrientationPrompt();
  });
  document.getElementById('continuePortraitBtn')?.addEventListener('click', () => {
    dismissedPortrait = true;
    updateOrientationPrompt();
  });

  window.addEventListener('resize', resizeCanvas);
  bindFullscreenButton(document.getElementById('fullscreenBtn') as HTMLButtonElement | null);
}

function bootstrap(): void {
  const iconEl = document.getElementById('gameBrandIcon');
  if (iconEl) iconEl.innerHTML = getGameIconSvg('woodland-trail');

  const ss = document.getElementById('stageSelect') as HTMLSelectElement | null;
  if (ss) {
    ss.innerHTML = WOODLAND_TRAIL_STAGES.map((s, i) => `<option value="${i}">${s.id}. ${s.title}</option>`).join('');
  }
  const hs = document.getElementById('heroSelect') as HTMLSelectElement | null;
  if (hs) {
    hs.innerHTML = WOODLAND_TRAIL_HEROES.map((h) => `<option value="${h.id}">${h.name} (${h.abilityLabel})</option>`).join('');
  }

  preloadAssets();
  bindEvents();
  mountDomStandardHud({
    gameId: 'woodland-trail',
    orientationPolicy: 'landscape',
    backHref: '/arcade',
    primaryMetric: { label: 'Score', selector: '#scoreDisplay' },
    secondaryMetric: { label: 'Items', selector: '#itemsDisplay' },
    hideLegacySelectors: ['#wtLegacyControls'],
    menuSelectors: ['#dailyBtn', '#stageSelect', '#heroSelect', '#resetBtn', '#fullscreenBtn'],
    settingsSelectors: ['#muteBtn', '#touchToggleBtn'],
    toolSelectors: ['#restartToolBtn', '#abilityToolBtn'],
    statusSelector: '#stageSubtitle',
    stageSelector: '#canvasWrapper',
  });

  const params = new URLSearchParams(window.location.search);
  const rawStage = Number(params.get('stage'));
  const startIdx = Number.isFinite(rawStage) && rawStage >= 1 ? Math.min(WOODLAND_TRAIL_STAGES.length - 1, rawStage - 1) : 0;
  loadStage(params.get('mode') === 'daily' ? getDailyWoodlandTrailStageIndex(new Date().toISOString().slice(0, 10)) : startIdx, params.get('mode') === 'daily' ? 'daily' : 'practice');
  lastFrameMs = performance.now();
  requestAnimationFrame(tick);
}

if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', bootstrap);
else bootstrap();
