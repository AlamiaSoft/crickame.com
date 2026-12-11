/**
 * GAMEPAD Labs — Permanent Experimental Workbench
 * Houses Live Game & Page Skin Studio (preview all real games/pages with any skin + live token sliders),
 * side-by-side UI/UX Concept Variants (A, B, C), a Game-Feel & Procedural Audio Lab, and Experiments Registry.
 */

import {
  BODY_FONTS,
  buildGoogleFontsUrl,
  CARD_BG_PRESETS,
  compileSkinCss,
  darkenHex,
  DISPLAY_FONTS,
  loadCustomSkins,
  MONO_FONTS,
  PREVIEW_TARGETS,
  saveCustomSkin,
  SKIN_PRESETS,
  type BackdropStyle,
  BOARD_FRAME_VARIANTS,
  type BoardFrameStyle,
  type CardFillStyle,
  type CardMotifStyle,
  type CardPatternStyle,
  type CoverArtStyle,
  type GameCellStyle,
  type GameIconStyle,
  type JuicePreset,
  type NavActiveStyle,
  type NavDockStyle,
  type SkinConfig,
  type TapSfxMode,
  type ThemePolicy,
  type UiDensity,
} from './skin-engine';
import {
  cachePublishedSkins,
  getLocalPreviewSkin,
  setLocalPreviewSkin,
} from '../services/brand-skin';
import { getApiBaseUrl } from '../services/storage';
import {
  hydrateIconStageAuditCanvases,
  renderIconStageAuditHtml,
  type IconAuditDomainFilter,
  type IconAuditTheme,
} from './icon-stage-harness';

type LabModule = 'live' | 'icon-audit' | 'uiux' | 'juice' | 'experiments';
type VariantId = 'A' | 'B' | 'C';
type FrameMode = 'full' | 'tablet' | 'phone';
type VcSurface = 'obsidian' | 'daylight';
type JuiceTier = 'small' | 'medium' | 'large';

interface LabState {
  module: LabModule;
  variant: VariantId;
  frame: FrameMode;
  vcSurface: VcSurface;
  auditFilter: IconAuditDomainFilter;
  auditTheme: IconAuditTheme;
  sfxEnabled: boolean;
  shakeEnabled: boolean;
  reduceMotion: boolean;
  focusAudit: boolean;
  screenStack: string[];
  activeCategory: string;
  // Live Game & Page Skin Studio state
  liveTargetPath: string;
  liveSkinId: string;
  liveSkin: SkinConfig;
  customSkins: SkinConfig[];
  compareOriginal: boolean;
  sidebarOpen: boolean;
  // Interactive 3x3 micro-puzzle state
  boardOrder: number[];
  nextTarget: number;
  score: number;
  moves: number;
  mistakes: number;
  streak: number;
  coins: number;
  solved: boolean;
  lastFocusTrigger: HTMLElement | null;
}

const initialPreset: SkinConfig = { ...SKIN_PRESETS['gamepad-luminous-os-dark']! };

const state: LabState = {
  module: 'live',
  variant: 'C',
  frame: 'full',
  vcSurface: 'obsidian',
  auditFilter: 'all',
  auditTheme: 'dark',
  sfxEnabled: true,
  shakeEnabled: true,
  reduceMotion: false,
  focusAudit: false,
  screenStack: ['Hub'],
  activeCategory: 'all',
  liveTargetPath: '/',
  liveSkinId: initialPreset.id,
  liveSkin: initialPreset,
  customSkins: loadCustomSkins(),
  compareOriginal: false,
  sidebarOpen: true,
  boardOrder: [4, 1, 7, 9, 2, 5, 3, 8, 6],
  nextTarget: 1,
  score: 0,
  moves: 0,
  mistakes: 0,
  streak: 5,
  coins: 240,
  solved: false,
  lastFocusTrigger: null,
};

// =========================================================================
// PROCEDURAL WEB AUDIO SYNTHESIZER (gamepad-studio / game-feel inspired)
// =========================================================================
let audioCtx: AudioContext | null = null;

function ensureAudio(): AudioContext | null {
  if (!state.sfxEnabled) return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSfx(preset: 'click' | 'tactile' | 'step' | 'error' | 'combo' | 'victory'): void {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + delay + dur);
    gain.gain.setValueAtTime(vol, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur);
  };

  if (preset === 'click') {
    tone(620, 420, 0.045, 'triangle', 0.11);
  } else if (preset === 'tactile') {
    // Crisp mechanical gamepad button thock
    tone(260, 110, 0.04, 'triangle', 0.18, 0);
    tone(1100, 650, 0.025, 'sine', 0.08, 0.01);
  } else if (preset === 'step') {
    const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const freq = scale[(state.nextTarget - 2 + scale.length) % scale.length] ?? 523.25;
    tone(freq, freq * 1.08, 0.12, 'triangle', 0.16);
  } else if (preset === 'error') {
    tone(185, 110, 0.14, 'sawtooth', 0.14);
    tone(145, 92, 0.14, 'square', 0.08, 0.05);
  } else if (preset === 'combo') {
    tone(523.25, 659.25, 0.11, 'sine', 0.16, 0);
    tone(659.25, 987.77, 0.14, 'triangle', 0.15, 0.07);
  } else if (preset === 'victory') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      tone(f, f * 1.01, 0.24, 'triangle', 0.16, idx * 0.085);
    });
  }
}

// =========================================================================
// TRAUMA² SCREEN SHAKE + HIT-STOP + CANVAS CONFETTI (awesome-gamedev game-feel)
// =========================================================================
let trauma = 0;
let shakeRafId: number | null = null;
let lastShakeTime = performance.now();

function addTrauma(amount: number): void {
  if (!state.shakeEnabled || state.reduceMotion) return;
  trauma = Math.min(1, trauma + amount);
  if (shakeRafId === null) {
    lastShakeTime = performance.now();
    shakeRafId = requestAnimationFrame(tickShake);
  }
}

function tickShake(now: number): void {
  const dt = Math.min((now - lastShakeTime) / 1000, 0.05);
  lastShakeTime = now;
  const target = document.getElementById('lab-shake-target');
  if (!target) {
    shakeRafId = null;
    return;
  }

  if (trauma <= 0.005 || !state.shakeEnabled || state.reduceMotion) {
    trauma = 0;
    target.style.transform = '';
    shakeRafId = null;
    return;
  }

  const shake = trauma * trauma;
  const maxOffset = 10;
  const ox = (Math.random() * 2 - 1) * maxOffset * shake;
  const oy = (Math.random() * 2 - 1) * maxOffset * shake;
  const rot = (Math.random() * 2 - 1) * 0.7 * shake;
  target.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
  trauma = Math.max(0, trauma - 2.6 * dt);
  shakeRafId = requestAnimationFrame(tickShake);
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
}

let confettiParticles: ConfettiParticle[] = [];
let confettiRaf: number | null = null;

function spawnConfetti(count = 54): void {
  if (state.reduceMotion) return;
  const canvas = document.getElementById('lab-confetti-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width));
  canvas.height = Math.max(1, Math.floor(rect.height));

  const colors = ['#FFC857', '#4C8DFF', '#FF5A5F', '#38E58D', '#A78BFA', '#06D6E0'];
  const originX = canvas.width * 0.5;
  const originY = Math.min(canvas.height * 0.38, 280);

  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.15;
    const speed = 170 + Math.random() * 340;
    confettiParticles.push({
      x: originX + (Math.random() - 0.5) * 60,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 90,
      size: 5 + Math.random() * 5,
      color: colors[i % colors.length] ?? '#FFC857',
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 10,
      life: 1.2 + Math.random() * 0.6,
    });
  }

  if (confettiRaf === null) {
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        confettiRaf = null;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const alive: ConfettiParticle[] = [];
      for (const p of confettiParticles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.vy += 680 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.restore();
        alive.push(p);
      }
      confettiParticles = alive;
      if (alive.length > 0) {
        confettiRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRaf = null;
      }
    };
    confettiRaf = requestAnimationFrame(step);
  }
}

function spawnFloatingTag(anchorEl: HTMLElement | null, text: string, color = '#FFC857'): void {
  if (!anchorEl || state.reduceMotion) return;
  const shakeTarget = document.getElementById('lab-shake-target');
  if (!shakeTarget) return;
  const hostRect = shakeTarget.getBoundingClientRect();
  const elRect = anchorEl.getBoundingClientRect();
  const tag = document.createElement('div');
  tag.className = 'floating-score-tag';
  tag.textContent = text;
  tag.style.color = color;
  tag.style.left = `${elRect.left - hostRect.left + elRect.width * 0.5 - 24}px`;
  tag.style.top = `${elRect.top - hostRect.top - 6}px`;
  shakeTarget.appendChild(tag);
  setTimeout(() => tag.remove(), 750);
}

function fireJuiceTier(tier: JuiceTier, anchorEl?: HTMLElement | null, label?: string): void {
  if (tier === 'small') {
    playSfx(state.variant === 'C' ? 'tactile' : 'step');
    addTrauma(0.16);
    if (anchorEl && !state.reduceMotion) {
      anchorEl.classList.remove('anim-pop');
      void anchorEl.offsetWidth;
      anchorEl.classList.add('anim-pop');
    }
    if (label) spawnFloatingTag(anchorEl ?? null, label, '#8DF0B0');
  } else if (tier === 'medium') {
    playSfx('error');
    addTrauma(0.42);
    if (anchorEl && !state.reduceMotion) {
      anchorEl.classList.remove('anim-wobble');
      void anchorEl.offsetWidth;
      anchorEl.classList.add('anim-wobble');
    }
    if (label) spawnFloatingTag(anchorEl ?? null, label, '#FF5A5F');
  } else {
    playSfx('victory');
    addTrauma(0.75);
    spawnConfetti(56);
    if (label) spawnFloatingTag(anchorEl ?? null, label, '#FFC857');
  }
}

// =========================================================================
// SCREEN STACK & FOCUS TRAP MANAGER (awesome-gamedev game-ui-ux)
// =========================================================================
function updateStackBadge(): void {
  const el = document.getElementById('lab-stack-indicator');
  if (el) {
    el.textContent = `Stack: [${state.screenStack.join(' → ')}]`;
  }
}

function pushScreen(name: string, trigger?: HTMLElement | null): void {
  if (trigger) state.lastFocusTrigger = trigger;
  if (!state.screenStack.includes(name)) {
    state.screenStack.push(name);
  }
  updateStackBadge();
  renderCurrentView();

  // Focus first interactive element inside modal (game-ui-ux rule #5)
  requestAnimationFrame(() => {
    const modal = document.querySelector<HTMLElement>('[data-lab-modal="true"]');
    if (modal) {
      const firstBtn = modal.querySelector<HTMLElement>('button, [href], [tabindex="0"]');
      firstBtn?.focus();
    }
  });
}

function popScreen(): void {
  if (state.screenStack.length > 1) {
    state.screenStack.pop();
    updateStackBadge();
    renderCurrentView();
    // Restore focus to opener (game-ui-ux rule #6)
    if (state.lastFocusTrigger) {
      const triggerId = state.lastFocusTrigger.id;
      requestAnimationFrame(() => {
        if (triggerId) {
          document.getElementById(triggerId)?.focus();
        }
      });
    }
  }
}

// Global keyboard focus trap & Esc pop for modals (game-ui-ux)
document.addEventListener('keydown', (e) => {
  const modal = document.querySelector<HTMLElement>('[data-lab-modal="true"]');
  if (!modal) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    playSfx('click');
    popScreen();
    return;
  }

  // Enforce focus trap in Variant B and Variant C (Variant A intentionally shows standard non-trapped baseline)
  if (e.key === 'Tab' && (state.variant === 'B' || state.variant === 'C')) {
    const focusables = Array.from(
      modal.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, [tabindex="0"]')
    );
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

// =========================================================================
// MICRO-PUZZLE INTERACTION (Shared across all 3 variants for fair comparison)
// =========================================================================
function resetMicroPuzzle(): void {
  // Deterministic shuffle with visual variety
  const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  state.boardOrder = pool;
  state.nextTarget = 1;
  state.score = 0;
  state.moves = 0;
  state.mistakes = 0;
  state.solved = false;
  if (state.screenStack[state.screenStack.length - 1] === 'ResultModal') {
    state.screenStack.pop();
    updateStackBadge();
  }
  playSfx(state.variant === 'C' ? 'tactile' : 'click');
  renderCurrentView();
}

function handleCellTap(val: number, cellEl: HTMLElement): void {
  if (state.solved) return;
  state.moves += 1;

  if (val === state.nextTarget) {
    state.nextTarget += 1;
    const pts = 100 + (state.nextTarget - 2) * 25;
    state.score += pts;

    if (state.variant === 'A') {
      // Baseline Variant A: simple audio/pop, no trauma shake
      playSfx('step');
    } else {
      fireJuiceTier('small', cellEl, `+${pts}`);
    }

    if (state.nextTarget > 9) {
      state.solved = true;
      state.streak += 1;
      state.coins += 25;
      const delayMs = state.variant === 'A' ? 120 : 180;
      if (state.variant !== 'A') {
        fireJuiceTier('large', cellEl, 'SOLVED! +25');
      } else {
        playSfx('victory');
      }
      setTimeout(() => {
        pushScreen('ResultModal', cellEl);
      }, delayMs);
    } else {
      renderCurrentView();
    }
  } else {
    state.mistakes += 1;
    if (state.variant === 'A') {
      playSfx('error');
      cellEl.classList.add('anim-wobble');
      setTimeout(() => cellEl.classList.remove('anim-wobble'), 240);
    } else {
      fireJuiceTier('medium', cellEl, `Find ${state.nextTarget}!`);
    }
    const statusEl = document.getElementById('lab-arena-live-status');
    if (statusEl) {
      statusEl.textContent = `Tap ${state.nextTarget} next (not ${val}).`;
    }
  }
}

// =========================================================================
// SAMPLE CATALOG DATA (Real GamePad titles, zero invented leaderboard names)
// =========================================================================
const SAMPLE_GAMES = [
  { id: 'gridlock', title: 'GridLock', category: 'puzzles', tag: 'Puzzles · 4 min', c1: '#4C8DFF', c2: '#1E3A8A', spine: '#4785FF', icon: 'grid_on', badge: 'DAILY' },
  { id: 'bhaabi', title: 'Bhaabi Table', category: 'cards', tag: 'Cards · Live 4P', c1: '#FF5A5F', c2: '#9F1239', spine: '#FF4D5A', icon: 'style', badge: 'LIVE' },
  { id: 'cosmic-dash', title: 'Cosmic Dash', category: 'arcade', tag: 'Arcade · 35 Sectors', c1: '#06B6D4', c2: '#1E3A8A', spine: '#06D6E0', icon: 'rocket_launch', badge: 'NEW' },
  { id: 'word-ladder', title: 'Word Ladder', category: 'puzzles', tag: 'Words · 3 min', c1: '#A78BFA', c2: '#5B21B6', spine: '#A78BFA', icon: 'spellcheck', badge: '2 MIN' },
  { id: 'daily-flip', title: 'Daily Flip', category: 'puzzles', tag: 'Memory · 2 min', c1: '#FFC857', c2: '#D97706', spine: '#FFC83D', icon: 'flip', badge: 'DAILY' },
  { id: 'kids', title: 'Kids Zone', category: 'kids', tag: 'Ages 4–12 · Safe', c1: '#FFA94D', c2: '#C2410C', spine: '#FFA94D', icon: 'child_care', badge: 'SAFE' },
];

// =========================================================================
// VARIANT SPEC SUMMARIES
// =========================================================================
const VARIANT_SPECS: Record<VariantId, { badge: string; title: string; detail: string }> = {
  A: {
    badge: 'Variant A · Baseline',
    title: 'Current GamePad Redesign (gamepad-game-designer + gamepad-ui-components)',
    detail: 'Midnight Navy (#0B1020 / #141B33), flat dark cards, standard bottom bar, simple modal without focus trap or trauma shake.',
  },
  B: {
    badge: 'Variant B · Standardized Hybrid',
    title: 'GamePad Visuals + awesome-gamedev (game-ui-ux & game-feel) + Studio SFX',
    detail: 'Same #0B1020 identity upgraded with strict modal focus trapping (Tab/Esc), distinct keyboard focus rings, safe-area insets, event-driven HUD & tiered trauma² juice.',
  },
  C: {
    badge: 'Variant C · New Platform OS',
    title: 'Tactile Arcade-Console (Obsidian Velvet + Daylight Paper + 3D Push-Buttons)',
    detail: 'Nintendo Switch × Apple Arcade × NYT Games feel: physical 3D beveled buttons, sculpted Game Cartridges, floating glass pill dock, dual Dark/Daylight surfaces, full game-ui-ux + game-feel.',
  },
};

// =========================================================================
// RENDER VARIANT A & B (Midnight Navy Family — A=Baseline, B=Hybrid)
// =========================================================================
function renderVariantAB(isHybrid: boolean): string {
  const games = state.activeCategory === 'all'
    ? SAMPLE_GAMES
    : SAMPLE_GAMES.filter((g) => g.category === state.activeCategory);

  const modalTop = state.screenStack[state.screenStack.length - 1];
  const strictClass = isHybrid ? 'strict-focus' : '';
  const safePad = isHybrid && state.frame === 'phone' ? 'px-4 pt-3 pb-24' : 'px-4 sm:px-6 pt-4 pb-24';

  return `
    <div class="bg-[#0B1020] text-[#F1F4FF] min-h-[740px] flex flex-col relative ${strictClass}">
      <!-- TopBar -->
      <header class="sticky top-0 z-20 h-16 px-4 sm:px-6 flex items-center justify-between bg-[#0B1020]/90 backdrop-blur-md border-b border-white/5">
        <div class="flex items-center gap-2.5">
          <span class="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4C8DFF] to-[#7928E8] flex items-center justify-center shadow-lg">
            <span class="material-symbols-outlined text-white text-[18px]">sports_esports</span>
          </span>
          <span class="font-['Space_Grotesk'] font-bold text-lg tracking-tight">GamePad<span class="text-[#4C8DFF]">.win</span></span>
          ${isHybrid ? `<span class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-300">EVENT-DRIVEN HUD</span>` : ''}
        </div>
        <div class="flex items-center gap-2">
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141B33] border border-white/10 text-xs font-['Space_Grotesk'] font-bold">
            <span class="text-[#FFC857] anim-flick inline-block">🔥</span>
            <span id="hud-streak">${state.streak}</span>
          </div>
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141B33] border border-white/10 text-xs font-['Space_Grotesk'] font-bold">
            <span class="w-2.5 h-2.5 rounded-full bg-[#FFC857]"></span>
            <span id="hud-coins">${state.coins}</span>
          </div>
          <button id="btn-open-settings" type="button" class="w-11 h-11 rounded-full bg-[#1A2240] border border-white/10 flex items-center justify-center hover:bg-[#232D52] transition-colors" aria-label="Player Settings">
            <span class="material-symbols-outlined text-[20px] text-[#B4BEE0]">tune</span>
          </button>
        </div>
      </header>

      <div class="flex-1 max-w-5xl w-full mx-auto ${safePad} space-y-6">
        <!-- Live Interactive Split: Daily Hero + Playable Micro-Arena -->
        <section class="grid grid-cols-1 ${state.frame === 'phone' ? '' : 'md:grid-cols-12'} gap-4 anim-rise">
          <!-- Hero Daily Card -->
          <div class="${state.frame === 'phone' ? '' : 'md:col-span-6'} rounded-[20px] bg-gradient-to-br from-[#141B33] to-[#1A2240] border border-[#2B3763] p-5 flex flex-col justify-between gap-4 shadow-xl">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFC857]/15 text-[#FFC857] text-[11px] font-bold font-['Space_Grotesk'] mb-2">
                  <span class="material-symbols-outlined text-[14px]">today</span>
                  TODAY'S FEATURED DAILY
                </div>
                <h1 class="font-['Space_Grotesk'] font-bold text-2xl leading-tight text-[#F1F4FF]">
                  GridLock Sprint
                </h1>
                <p class="text-sm text-[#B4BEE0] mt-1">
                  Tap numbers 1 → 9 in sequence to feel ${isHybrid ? 'hybrid focus, safe-area & trauma² juice.' : 'the current GamePad Redesign baseline.'}
                </p>
              </div>
              <div class="shrink-0 w-14 h-14 rounded-2xl bg-[#0B1020] border border-white/10 flex flex-col items-center justify-center">
                <span class="font-['Space_Grotesk'] font-bold text-base text-[#8DF0B0]">${Math.min(9, state.nextTarget - 1)}/9</span>
                <span class="text-[9px] font-mono text-[#B4BEE0]">DONE</span>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <button id="btn-preview-result" type="button" class="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[#FFC857] hover:brightness-105 text-[#171203] font-['Space_Grotesk'] font-bold text-sm transition-transform active:scale-[0.97]">
                Preview Result Modal
              </button>
              <button id="btn-reset-puzzle" type="button" class="min-h-[44px] px-4 py-2.5 rounded-full bg-[#1A2240] border border-[#354478] hover:bg-[#232F59] text-[#F1F4FF] font-['Space_Grotesk'] font-semibold text-sm transition-transform active:scale-[0.97]">
                Shuffle
              </button>
            </div>
          </div>

          <!-- Playable 3x3 Micro-Arena -->
          <div class="${state.frame === 'phone' ? '' : 'md:col-span-6'} rounded-[20px] bg-[#141B33] border border-white/10 p-4 sm:p-5 flex flex-col gap-3">
            <div class="flex items-center justify-between text-xs">
              <div class="flex items-center gap-2">
                <span class="font-['Space_Grotesk'] font-bold text-[#4C8DFF]">NEXT: ${state.solved ? 'DONE!' : state.nextTarget}</span>
                <span class="text-[#B4BEE0]">· Score <strong class="text-white font-['Space_Grotesk']">${state.score}</strong></span>
              </div>
              <span class="font-mono text-[11px] text-[#B4BEE0]">Moves: ${state.moves}</span>
            </div>

            <div class="grid grid-cols-3 gap-2.5 max-w-[270px] w-full mx-auto">
              ${state.boardOrder.map((n) => {
                const isDone = n < state.nextTarget;
                const isHint = isHybrid && n === state.nextTarget;
                return `
                  <button
                    type="button"
                    data-cell="${n}"
                    aria-label="Cell number ${n}"
                    class="h-16 rounded-[14px] font-['Space_Grotesk'] font-bold text-xl transition-all active:scale-95 ${
                      isDone
                        ? 'bg-[#8DF0B0]/20 border border-[#8DF0B0]/60 text-[#8DF0B0]'
                        : isHint
                          ? 'bg-[#1A2240] border-2 border-[#4C8DFF] text-white shadow-[0_0_16px_rgba(76,141,255,0.28)]'
                          : 'bg-[#1A2240] border border-white/10 text-[#F1F4FF] hover:border-[#4C8DFF]/60'
                    }"
                  >
                    ${n}
                  </button>
                `;
              }).join('')}
            </div>

            <div id="lab-arena-live-status" aria-live="polite" class="text-center text-xs text-[#B4BEE0] min-h-[18px]">
              ${state.solved ? 'Solved! Celebrate on the Result screen.' : `Tap tile ${state.nextTarget} — tap any wrong tile to test error feedback.`}
            </div>
          </div>
        </section>

        <!-- Category Chips -->
        <section class="flex items-center gap-2 overflow-x-auto pb-1">
          ${['all', 'cards', 'puzzles', 'arcade', 'kids'].map((cat) => `
            <button
              type="button"
              data-cat="${cat}"
              class="min-h-[40px] px-4 rounded-full text-xs font-['Space_Grotesk'] font-bold capitalize transition-all active:scale-95 ${
                state.activeCategory === cat
                  ? 'bg-[#4C8DFF] text-white shadow-lg shadow-blue-600/30'
                  : 'bg-[#141B33] text-[#B4BEE0] border border-white/10 hover:text-white'
              }"
            >
              ${cat === 'all' ? 'All Games' : cat}
            </button>
          `).join('')}
        </section>

        <!-- Game Tiles Grid -->
        <section class="grid grid-cols-2 ${state.frame === 'phone' ? '' : 'sm:grid-cols-3'} gap-3 sm:gap-4">
          ${games.map((g, i) => `
            <button
              type="button"
              data-tile-demo="${g.id}"
              style="animation-delay:${i * 45}ms"
              class="anim-rise text-left rounded-[20px] bg-[#141B33] border border-white/10 overflow-hidden hover:border-white/25 transition-all active:scale-[0.97] group"
            >
              <div class="h-24 relative p-3 flex flex-col justify-between overflow-hidden" style="background:linear-gradient(135deg, ${g.c1}, ${g.c2})">
                <div class="w-20 h-20 rounded-full bg-white/15 absolute -right-5 -bottom-6"></div>
                <span class="self-start px-2 py-0.5 rounded-full bg-black/35 text-[10px] font-['Space_Grotesk'] font-bold text-white flex items-center gap-1">
                  ${g.badge === 'LIVE' ? '<span class="w-1.5 h-1.5 rounded-full bg-[#FF5A5F] anim-pulse-dot"></span>' : ''}
                  ${g.badge}
                </span>
                <span class="material-symbols-outlined text-white/95 text-[28px] relative z-10">${g.icon}</span>
              </div>
              <div class="p-3">
                <div class="font-['Space_Grotesk'] font-bold text-sm text-[#F1F4FF] truncate" title="${g.title}">${g.title}</div>
                <div class="text-xs text-[#B4BEE0] mt-0.5">${g.tag}</div>
              </div>
            </button>
          `).join('')}
        </section>

        <!-- Weekly Ranks Snapshot (Zero Invented Data Invariant) -->
        <section class="rounded-[20px] bg-[#141B33] border border-white/10 p-4 sm:p-5">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-['Space_Grotesk'] font-bold text-base text-[#F1F4FF]">Weekly Ranks Snapshot</h2>
            <span class="text-xs font-semibold text-[#8FB4FF]">Live API Ready</span>
          </div>
          <div class="space-y-2 text-xs">
            <div class="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#1A2240] border border-white/5">
              <div class="flex items-center gap-2.5">
                <span class="w-6 h-6 rounded-full bg-[#FFC857]/20 text-[#FFC857] font-['Space_Grotesk'] font-bold flex items-center justify-center">1</span>
                <span class="font-semibold text-white">You (Active Session)</span>
              </div>
              <span class="font-['Space_Grotesk'] font-bold text-[#FFC857]">${(980 + state.score).toLocaleString()} pts</span>
            </div>
            <div class="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#0B1020]/60 border border-white/5">
              <div class="flex items-center gap-2.5">
                <span class="w-6 h-6 rounded-full bg-white/10 text-[#B4BEE0] font-['Space_Grotesk'] font-bold flex items-center justify-center">2</span>
                <span class="text-[#B4BEE0]">Awaiting Solves · Open Slot</span>
              </div>
              <span class="font-mono text-[#B4BEE0]">— pts</span>
            </div>
          </div>
        </section>
      </div>

      <!-- Bottom Nav -->
      <nav class="sticky bottom-0 z-20 h-[70px] bg-[#0F1530]/95 backdrop-blur-md border-t border-[#1F2850] px-2 flex items-center justify-around">
        ${[
          { id: 'home', icon: 'home', label: 'Home', active: true },
          { id: 'cards', icon: 'style', label: 'Cards', active: false },
          { id: 'puzzles', icon: 'extension', label: 'Puzzles', active: false },
          { id: 'arcade', icon: 'rocket_launch', label: 'Arcade', active: false },
          { id: 'kids', icon: 'child_care', label: 'Kids', active: false },
          { id: 'ranks', icon: 'emoji_events', label: 'Ranks', active: false },
        ].map((tab) => `
          <button type="button" data-nav-demo="${tab.id}" class="flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] rounded-xl px-2 ${tab.active ? 'text-[#4C8DFF]' : 'text-[#B4BEE0] hover:text-white'}">
            <span class="material-symbols-outlined text-[20px]">${tab.icon}</span>
            <span class="text-[10px] font-['Space_Grotesk'] font-bold">${tab.label}</span>
          </button>
        `).join('')}
      </nav>

      ${modalTop === 'ResultModal' ? renderModalAB('result', isHybrid) : ''}
      ${modalTop === 'SettingsModal' ? renderModalAB('settings', isHybrid) : ''}
    </div>
  `;
}

function renderModalAB(kind: 'result' | 'settings', isHybrid: boolean): string {
  if (kind === 'settings') {
    return `
      <div data-lab-modal="true" role="dialog" aria-modal="true" aria-label="Player Settings" class="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="w-full max-w-sm rounded-[22px] bg-[#141B33] border border-[#324070] p-5 space-y-4 shadow-2xl anim-rise">
          <div class="flex items-center justify-between">
            <h3 class="font-['Space_Grotesk'] font-bold text-lg text-white">Display &amp; Feel Settings</h3>
            <button data-close-modal="true" type="button" class="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-white" aria-label="Close Settings">
              <span class="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
          <p class="text-xs text-[#B4BEE0]">
            ${isHybrid ? 'Focus is strictly trapped inside this modal (press Tab / Shift+Tab). Press Esc to pop the screen stack and restore focus.' : 'Standard baseline modal without screen-stack focus trap.'}
          </p>
          <div class="space-y-2 text-xs">
            <button data-modal-toggle="sfx" type="button" class="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1A2240] border border-white/10 flex items-center justify-between text-white">
              <span>Procedural SFX</span>
              <span class="font-mono text-[#8DF0B0]">${state.sfxEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button data-modal-toggle="shake" type="button" class="w-full min-h-[44px] px-3.5 rounded-xl bg-[#1A2240] border border-white/10 flex items-center justify-between text-white">
              <span>Screen Shake (Trauma²)</span>
              <span class="font-mono text-[#8DF0B0]">${state.shakeEnabled ? '100%' : 'OFF'}</span>
            </button>
          </div>
          <button data-close-modal="true" type="button" class="w-full min-h-[44px] rounded-full bg-[#4C8DFF] text-white font-['Space_Grotesk'] font-bold text-sm">
            Done
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div data-lab-modal="true" role="dialog" aria-modal="true" aria-label="Puzzle Result" class="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="w-full max-w-sm rounded-[24px] bg-[#141B33] border border-[#324070] p-6 text-center space-y-4 shadow-2xl anim-rise">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8DF0B0]/15 text-[#8DF0B0] text-xs font-['Space_Grotesk'] font-bold">
          <span class="material-symbols-outlined text-[15px]">verified</span>
          DAILY COMPLETED
        </div>
        <h3 class="font-['Space_Grotesk'] font-bold text-3xl text-white">Solved!</h3>
        <div class="grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded-xl bg-[#1A2240]">
            <div class="font-['Space_Grotesk'] font-bold text-lg text-[#FFC857]">${Math.max(1250, state.score)}</div>
            <div class="text-[10px] text-[#B4BEE0]">SCORE</div>
          </div>
          <div class="p-2.5 rounded-xl bg-[#1A2240]">
            <div class="font-['Space_Grotesk'] font-bold text-lg text-white">${Math.max(9, state.moves)}</div>
            <div class="text-[10px] text-[#B4BEE0]">MOVES</div>
          </div>
          <div class="p-2.5 rounded-xl bg-[#1A2240]">
            <div class="font-['Space_Grotesk'] font-bold text-lg text-[#8DF0B0]">+25</div>
            <div class="text-[10px] text-[#B4BEE0]">COINS</div>
          </div>
        </div>
        <div class="space-y-2 pt-1">
          <button id="btn-modal-play-again" type="button" class="w-full min-h-[46px] rounded-full bg-[#FFC857] text-[#171203] font-['Space_Grotesk'] font-bold text-sm">
            Next Daily Game
          </button>
          <button data-close-modal="true" type="button" class="w-full min-h-[44px] rounded-full border-2 border-[#4C8DFF] text-[#8FB4FF] font-['Space_Grotesk'] font-bold text-sm">
            Back to Hub
          </button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// RENDER VARIANT C — BRAND-NEW "TACTILE ARCADE-CONSOLE OS" FOR GAMEPAD.WIN
// =========================================================================
function renderVariantC(): string {
  const isDay = state.vcSurface === 'daylight';
  const games = state.activeCategory === 'all'
    ? SAMPLE_GAMES
    : SAMPLE_GAMES.filter((g) => g.category === state.activeCategory);
  const modalTop = state.screenStack[state.screenStack.length - 1];

  return `
    <div class="vc-root ${isDay ? 'vc-daylight' : ''} strict-focus min-h-[760px] flex flex-col relative pb-24">
      <!-- Console Top Bar (Clean, Tactile, Uncluttered) -->
      <header class="sticky top-0 z-20 px-4 sm:px-6 py-3 flex items-center justify-between border-b" style="background:var(--vc-dock-bg); backdrop-filter:blur(16px); border-color:var(--vc-border);">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center font-['Space_Grotesk'] font-bold text-white" style="background:linear-gradient(135deg,#FF4D5A,#4785FF); box-shadow:0 3px 0 rgba(0,0,0,0.35);">
            <span class="material-symbols-outlined text-[20px]">stadia_controller</span>
          </div>
          <div>
            <div class="font-['Space_Grotesk'] font-bold text-base leading-none tracking-tight">GAMEPAD<span style="color:var(--vc-cobalt)">.win</span></div>
            <div class="text-[10px] font-mono tracking-wider uppercase mt-0.5" style="color:var(--vc-muted)">Play Console</div>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <!-- Tactile Streak Chip -->
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-['Space_Grotesk'] font-bold text-xs border" style="background:var(--vc-surface); border-color:var(--vc-border); box-shadow:0 3px 0 var(--vc-border);">
            <span class="anim-flick inline-block">🔥</span>
            <span>${state.streak}d</span>
          </div>
          <!-- Tactile Coins Chip -->
          <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-['Space_Grotesk'] font-bold text-xs border" style="background:var(--vc-surface); border-color:var(--vc-border); box-shadow:0 3px 0 var(--vc-border);">
            <span class="w-2.5 h-2.5 rounded-full" style="background:var(--vc-gold)"></span>
            <span>${state.coins}</span>
          </div>
          <button id="btn-open-settings" type="button" class="vc-push-btn vc-push-surface !min-h-[38px] !w-[38px] !p-0 !rounded-xl" aria-label="Console Settings">
            <span class="material-symbols-outlined text-[18px]">tune</span>
          </button>
        </div>
      </header>

      <div class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 space-y-6">
        <!-- HERO: Daily Ritual Pass + Instant Playable Micro-Console -->
        <section class="grid grid-cols-1 ${state.frame === 'phone' ? '' : 'md:grid-cols-12'} gap-4 anim-rise">
          <!-- Daily Pass Card -->
          <div class="${state.frame === 'phone' ? '' : 'md:col-span-6'} vc-card p-5 flex flex-col justify-between gap-4 relative overflow-hidden">
            <div class="absolute -right-10 -top-10 w-36 h-36 rounded-full opacity-15 pointer-events-none" style="background:radial-gradient(circle, var(--vc-gold), transparent 70%)"></div>

            <div class="space-y-2.5 relative z-10">
              <div class="flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-['Space_Grotesk'] font-bold tracking-wide uppercase" style="background:var(--vc-surface-2); color:var(--vc-gold); border:1px solid var(--vc-border);">
                  <span class="material-symbols-outlined text-[14px]">bolt</span>
                  DAILY PASS · 2 OF 8 DONE
                </span>
                <span class="font-mono text-[11px]" style="color:var(--vc-muted)">UTC 11:14 left</span>
              </div>

              <h1 class="font-['Space_Grotesk'] font-bold text-2xl sm:text-3xl tracking-tight leading-tight">
                Pick up &amp; play in 2 seconds.
              </h1>
              <p class="text-sm leading-relaxed" style="color:var(--vc-muted)">
                Tactile 3D push-buttons, clean obsidian/daylight contrast so game art pops, and instant sound + juice on every tap.
              </p>

              <!-- Daily Progress Pips (Visual, Zero Text Clutter) -->
              <div class="flex items-center gap-1.5 pt-1" aria-label="Daily challenges progress">
                ${[1,2,3,4,5,6,7,8].map((i) => `
                  <span class="h-2 flex-1 rounded-full" style="background:${i <= 2 ? 'var(--vc-mint)' : i === 3 ? 'var(--vc-gold)' : 'var(--vc-surface-2)'}"></span>
                `).join('')}
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2.5 pt-1">
              <button id="btn-preview-result" type="button" class="vc-push-btn vc-push-gold flex-1 px-5 text-sm">
                <span class="material-symbols-outlined text-[18px]">play_arrow</span>
                PREVIEW CELEBRATION
              </button>
              <button id="btn-reset-puzzle" type="button" class="vc-push-btn vc-push-surface px-4 text-sm">
                <span class="material-symbols-outlined text-[18px]">shuffle</span>
                NEW BOARD
              </button>
            </div>
          </div>

          <!-- Tactile Instant-Play Pad -->
          <div class="${state.frame === 'phone' ? '' : 'md:col-span-6'} vc-card p-5 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-lg text-[11px] font-['Space_Grotesk'] font-bold" style="background:var(--vc-cobalt); color:#fff;">
                  TARGET: ${state.solved ? 'WIN' : state.nextTarget}
                </span>
                <span class="font-['Space_Grotesk'] font-bold text-sm">
                  ${state.score} <span class="text-xs font-normal" style="color:var(--vc-muted)">pts</span>
                </span>
              </div>
              <span class="text-[11px] font-mono" style="color:var(--vc-muted)">Tap 1 → 9</span>
            </div>

            <div class="grid grid-cols-3 gap-2.5 max-w-[276px] w-full mx-auto py-1">
              ${state.boardOrder.map((n) => {
                const isDone = n < state.nextTarget;
                const isHint = n === state.nextTarget;
                return `
                  <button
                    type="button"
                    data-cell="${n}"
                    aria-label="Tactile cell ${n}"
                    class="vc-tile-cell h-16 ${isDone ? 'is-solved' : ''}"
                    style="${isHint && !isDone ? 'border-color:var(--vc-cobalt); box-shadow:0 4px 0 var(--vc-cobalt-lip);' : ''}"
                  >
                    ${n}
                  </button>
                `;
              }).join('')}
            </div>

            <div id="lab-arena-live-status" aria-live="polite" class="text-center text-xs font-medium min-h-[18px]" style="color:var(--vc-muted)">
              ${state.solved ? 'Clean clear! Click Celebration or New Board.' : `Press tile ${state.nextTarget} — feel the 3D key depression & mechanical click.`}
            </div>
          </div>
        </section>

        <!-- Category Rail (Tactile Filter Tabs) -->
        <section class="flex items-center gap-2 overflow-x-auto pb-1">
          ${[
            { id: 'all', label: 'All Cartridges', dot: 'var(--vc-text)' },
            { id: 'cards', label: 'Cards Lounge', dot: 'var(--vc-coral)' },
            { id: 'puzzles', label: 'Daily Puzzles', dot: 'var(--vc-cobalt)' },
            { id: 'arcade', label: '60 FPS Arcade', dot: 'var(--vc-cyan)' },
            { id: 'kids', label: 'Kids Safe', dot: '#FFA94D' },
          ].map((cat) => {
            const active = state.activeCategory === cat.id;
            return `
              <button
                type="button"
                data-cat="${cat.id}"
                class="vc-push-btn !min-h-[40px] !px-3.5 !rounded-xl text-xs ${active ? 'vc-push-cobalt' : 'vc-push-surface'}"
              >
                <span class="w-2 h-2 rounded-full" style="background:${active ? '#FFFFFF' : cat.dot}"></span>
                ${cat.label}
              </button>
            `;
          }).join('')}
        </section>

        <!-- GAME CARTRIDGE SHELF (Sculpted Console Cartridges with Colored Spines) -->
        <section>
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-['Space_Grotesk'] font-bold text-base tracking-tight">Game Cartridges</h2>
            <span class="text-xs font-mono" style="color:var(--vc-muted)">${games.length} READY TO LAUNCH</span>
          </div>
          <div class="grid grid-cols-2 ${state.frame === 'phone' ? '' : 'sm:grid-cols-3'} gap-3.5">
            ${games.map((g, i) => `
              <button
                type="button"
                data-tile-demo="${g.id}"
                style="animation-delay:${i * 40}ms"
                class="vc-cartridge anim-rise text-left overflow-hidden flex flex-col"
              >
                <!-- Colored Category Spine Bar -->
                <div class="h-2 w-full" style="background:${g.spine}"></div>
                <div class="p-3.5 flex flex-col gap-3 flex-1">
                  <div class="flex items-start justify-between">
                    <div class="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-md" style="background:linear-gradient(135deg, ${g.c1}, ${g.c2})">
                      <span class="material-symbols-outlined text-[22px]">${g.icon}</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold flex items-center gap-1" style="background:var(--vc-surface-2); color:var(--vc-text); border:1px solid var(--vc-border);">
                      ${g.badge === 'LIVE' ? '<span class="w-1.5 h-1.5 rounded-full bg-[#FF4D5A] anim-pulse-dot"></span>' : ''}
                      ${g.badge}
                    </span>
                  </div>
                  <div>
                    <div class="font-['Space_Grotesk'] font-bold text-sm leading-snug">${g.title}</div>
                    <div class="text-[11px] mt-0.5" style="color:var(--vc-muted)">${g.tag}</div>
                  </div>
                </div>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- Live Social Strip: Multiplayer Table + Weekly Podium -->
        <section class="grid grid-cols-1 ${state.frame === 'phone' ? '' : 'md:grid-cols-2'} gap-4">
          <!-- Play With Friends Card -->
          <div class="vc-card p-4 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-white" style="background:linear-gradient(135deg,#FF4D5A,#A61B29); box-shadow:0 4px 0 #6E0D17;">
                <span class="material-symbols-outlined text-[24px]">groups</span>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-[#FF4D5A] anim-pulse-dot"></span>
                  <span class="text-[11px] font-mono font-bold uppercase" style="color:var(--vc-coral)">Bhaabi Live Lounge</span>
                </div>
                <div class="font-['Space_Grotesk'] font-bold text-sm truncate">Create or join a 4-seat table</div>
              </div>
            </div>
            <button data-tile-demo="bhaabi" type="button" class="vc-push-btn vc-push-coral !min-h-[40px] px-4 text-xs shrink-0">
              JOIN
            </button>
          </div>

          <!-- Clean Weekly Ranks Card -->
          <div class="vc-card p-4 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center" style="background:var(--vc-surface-2); border:1.5px solid var(--vc-border);">
                <span class="material-symbols-outlined text-[24px]" style="color:var(--vc-gold)">emoji_events</span>
              </div>
              <div class="min-w-0">
                <div class="text-[11px] font-mono uppercase" style="color:var(--vc-muted)">Weekly Blitz · Real Standings</div>
                <div class="font-['Space_Grotesk'] font-bold text-sm truncate">You: ${(980 + state.score).toLocaleString()} pts · Open Podium</div>
              </div>
            </div>
            <button data-tile-demo="ranks" type="button" class="vc-push-btn vc-push-surface !min-h-[40px] px-3.5 text-xs shrink-0">
              RANKS
            </button>
          </div>
        </section>
      </div>

      <!-- DETACHED FLOATING GLASS PILL NAVIGATION DOCK -->
      <div class="sticky bottom-3 z-30 px-3 flex justify-center pointer-events-none mt-6">
        <nav class="vc-floating-dock pointer-events-auto px-2 py-1.5 flex items-center gap-1" aria-label="Console Navigation">
          ${[
            { id: 'home', icon: 'home', label: 'Home', active: true },
            { id: 'cards', icon: 'style', label: 'Cards', active: false },
            { id: 'puzzles', icon: 'extension', label: 'Puzzles', active: false },
            { id: 'arcade', icon: 'rocket_launch', label: 'Arcade', active: false },
            { id: 'kids', icon: 'child_care', label: 'Kids', active: false },
            { id: 'ranks', icon: 'emoji_events', label: 'Ranks', active: false },
          ].map((tab) => `
            <button
              type="button"
              data-nav-demo="${tab.id}"
              class="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-full font-['Space_Grotesk'] font-bold text-xs transition-all active:scale-95"
              style="${tab.active ? 'background:var(--vc-cobalt); color:#fff; box-shadow:0 3px 12px rgba(71,133,255,0.4);' : 'color:var(--vc-muted);'}"
            >
              <span class="material-symbols-outlined text-[19px]">${tab.icon}</span>
              <span class="${tab.active || state.frame !== 'phone' ? 'inline' : 'hidden sm:inline'}">${tab.label}</span>
            </button>
          `).join('')}
        </nav>
      </div>

      ${modalTop === 'ResultModal' ? renderModalC('result') : ''}
      ${modalTop === 'SettingsModal' ? renderModalC('settings') : ''}
    </div>
  `;
}

function renderModalC(kind: 'result' | 'settings'): string {
  if (kind === 'settings') {
    return `
      <div data-lab-modal="true" role="dialog" aria-modal="true" aria-label="Console Settings" class="absolute inset-0 z-40 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
        <div class="vc-card w-full max-w-sm p-5 space-y-4 anim-rise">
          <div class="flex items-center justify-between">
            <h3 class="font-['Space_Grotesk'] font-bold text-lg">Console Preferences</h3>
            <button data-close-modal="true" type="button" class="vc-push-btn vc-push-surface !min-h-[36px] !w-[36px] !p-0 !rounded-xl" aria-label="Close">
              <span class="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
          <div class="space-y-2.5 text-xs">
            <button data-modal-toggle="surface" type="button" class="vc-push-btn vc-push-surface w-full justify-between px-4 text-xs">
              <span>Surface Theme</span>
              <span class="font-mono uppercase" style="color:var(--vc-cobalt)">${state.vcSurface}</span>
            </button>
            <button data-modal-toggle="sfx" type="button" class="vc-push-btn vc-push-surface w-full justify-between px-4 text-xs">
              <span>Mechanical SFX</span>
              <span class="font-mono" style="color:var(--vc-mint)">${state.sfxEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button data-modal-toggle="shake" type="button" class="vc-push-btn vc-push-surface w-full justify-between px-4 text-xs">
              <span>Trauma² Shake</span>
              <span class="font-mono" style="color:var(--vc-mint)">${state.shakeEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <button data-close-modal="true" type="button" class="vc-push-btn vc-push-cobalt w-full text-sm">
            SAVE &amp; RETURN
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div data-lab-modal="true" role="dialog" aria-modal="true" aria-label="Victory Celebration" class="absolute inset-0 z-40 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div class="vc-card w-full max-w-sm p-6 text-center space-y-4 anim-rise">
        <div class="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl shadow-lg" style="background:var(--vc-gold); box-shadow:0 5px 0 var(--vc-gold-lip);">
          🏆
        </div>
        <div>
          <div class="text-[11px] font-mono uppercase tracking-wider" style="color:var(--vc-mint)">Clean Sweep · 3 Stars</div>
          <h3 class="font-['Space_Grotesk'] font-bold text-3xl mt-1">Stage Cleared!</h3>
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <div class="p-3 rounded-2xl border" style="background:var(--vc-surface-2); border-color:var(--vc-border);">
            <div class="font-['Space_Grotesk'] font-bold text-lg" style="color:var(--vc-gold)">${Math.max(1250, state.score)}</div>
            <div class="text-[10px] font-mono" style="color:var(--vc-muted)">SCORE</div>
          </div>
          <div class="p-3 rounded-2xl border" style="background:var(--vc-surface-2); border-color:var(--vc-border);">
            <div class="font-['Space_Grotesk'] font-bold text-lg">${state.streak}d 🔥</div>
            <div class="text-[10px] font-mono" style="color:var(--vc-muted)">STREAK</div>
          </div>
          <div class="p-3 rounded-2xl border" style="background:var(--vc-surface-2); border-color:var(--vc-border);">
            <div class="font-['Space_Grotesk'] font-bold text-lg" style="color:var(--vc-mint)">+25</div>
            <div class="text-[10px] font-mono" style="color:var(--vc-muted)">COINS</div>
          </div>
        </div>
        <div class="space-y-2.5 pt-1">
          <button id="btn-modal-play-again" type="button" class="vc-push-btn vc-push-gold w-full text-sm">
            NEXT DAILY GAME →
          </button>
          <button data-close-modal="true" type="button" class="vc-push-btn vc-push-surface w-full text-sm">
            BACK TO CONSOLE
          </button>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// MODULE 2: JUICE & PROCEDURAL AUDIO LAB (awesome-gamedev + gamepad-studio)
// =========================================================================
function renderJuiceLab(): string {
  return `
    <div class="bg-[#0B1020] text-[#F1F4FF] min-h-[720px] p-5 sm:p-8 space-y-6">
      <div class="max-w-4xl mx-auto space-y-6">
        <div>
          <span class="text-xs font-mono uppercase tracking-wider text-cyan-400">awesome-gamedev (game-feel) + gamepad-studio (procedural-sfx)</span>
          <h1 class="font-['Space_Grotesk'] font-bold text-2xl sm:text-3xl mt-1">Juice Tiers &amp; Procedural Audio Bench</h1>
          <p class="text-sm text-[#B4BEE0] mt-1">Test standardized interaction feedback tiers before locking them into the platform Design System.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button type="button" data-fire-juice="small" class="p-5 rounded-2xl bg-[#141B33] border border-emerald-400/30 hover:border-emerald-400 text-left space-y-2 transition-all active:scale-95">
            <div class="font-mono text-xs text-emerald-300">TIER 1 · SMALL</div>
            <div class="font-['Space_Grotesk'] font-bold text-lg text-white">Tile Tap / Pickup</div>
            <p class="text-xs text-[#B4BEE0]">Trauma 0.16 · Overshoot pop · Crisp pitch-scaled chime.</p>
          </button>
          <button type="button" data-fire-juice="medium" class="p-5 rounded-2xl bg-[#141B33] border border-rose-400/30 hover:border-rose-400 text-left space-y-2 transition-all active:scale-95">
            <div class="font-mono text-xs text-rose-300">TIER 2 · MEDIUM</div>
            <div class="font-['Space_Grotesk'] font-bold text-lg text-white">Wrong Move / Hit</div>
            <p class="text-xs text-[#B4BEE0]">Trauma 0.42 · Horizontal wobble · Low sawtooth thud.</p>
          </button>
          <button type="button" data-fire-juice="large" class="p-5 rounded-2xl bg-[#141B33] border border-amber-400/30 hover:border-amber-400 text-left space-y-2 transition-all active:scale-95">
            <div class="font-mono text-xs text-amber-300">TIER 3 · LARGE</div>
            <div class="font-['Space_Grotesk'] font-bold text-lg text-white">Victory / Jackpot</div>
            <p class="text-xs text-[#B4BEE0]">Trauma 0.75 · 56-particle confetti · 4-note major fanfare.</p>
          </button>
        </div>

        <div class="p-5 rounded-2xl bg-[#141B33] border border-white/10 space-y-3">
          <h2 class="font-['Space_Grotesk'] font-bold text-base">Web Audio Procedural SFX Presets (Zero Audio Files)</h2>
          <div class="flex flex-wrap gap-2.5">
            ${(['click', 'tactile', 'step', 'combo', 'error', 'victory'] as const).map((p) => `
              <button type="button" data-play-sfx="${p}" class="min-h-[42px] px-4 rounded-xl bg-[#1A2240] border border-white/10 hover:border-cyan-400/60 font-mono text-xs uppercase text-white active:scale-95 transition-all">
                ▶ ${p}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// MODULE 3: EXTENSIBLE EXPERIMENTS REGISTRY (Future Sandbox Home)
// =========================================================================
function renderExperimentsRegistry(): string {
  const slots = [
    { title: 'Live Game & Page Skin Studio', status: 'ACTIVE', desc: 'Preview all 26 live GamePad pages & games with configurable skins, Dark/Light mode, borders, 2D uplift, and token export.', action: 'live' },
    { title: 'UI/UX Concept Variants (A/B/C)', status: 'ACTIVE', desc: 'Compare Variant A (Baseline), Variant B (Hybrid), and Variant C (Tactile Arcade-Console) side by side.', action: 'uiux' },
    { title: 'Game-Feel & Audio Lab', status: 'ACTIVE', desc: 'Interactive trauma² shake, overshoot pops, confetti, and procedural SFX bench.', action: 'juice' },
    { title: 'Multiplayer & Bot Pacing Bench', status: 'READY SLOT', desc: 'Simulate 4-player Bhaabi room latency, bot turn pacing, and reconnect states.', action: null },
  ];

  return `
    <div class="bg-[#0B1020] text-[#F1F4FF] min-h-[720px] p-5 sm:p-8">
      <div class="max-w-4xl mx-auto space-y-6">
        <div>
          <span class="text-xs font-mono uppercase tracking-wider text-emerald-400">Permanent R&amp;D Workbench · /labs</span>
          <h1 class="font-['Space_Grotesk'] font-bold text-2xl sm:text-3xl mt-1">GAMEPAD Experimental Modules</h1>
          <p class="text-sm text-[#B4BEE0] mt-1">This permanent workbench houses live UI/UX skin previews, game-feel experiments, and future gameplay R&amp;D without polluting production hubs.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${slots.map((s) => `
            <div class="p-5 rounded-2xl bg-[#141B33] border border-white/10 flex flex-col justify-between gap-4">
              <div>
                <span class="inline-block px-2 py-0.5 rounded font-mono text-[10px] ${s.status === 'ACTIVE' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30' : 'bg-white/5 text-slate-400 border border-white/10'}">${s.status}</span>
                <h2 class="font-['Space_Grotesk'] font-bold text-lg mt-2 text-white">${s.title}</h2>
                <p class="text-xs text-[#B4BEE0] mt-1 leading-relaxed">${s.desc}</p>
              </div>
              ${s.action ? `<button type="button" data-open-module="${s.action}" class="self-start min-h-[40px] px-4 rounded-xl bg-[#4C8DFF] text-white font-['Space_Grotesk'] font-bold text-xs">Open Module →</button>` : `<span class="text-[11px] font-mono text-slate-500">Reserved for upcoming experiments</span>`}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// LIVE GAME & PAGE SKIN STUDIO ENGINE (Zero-Reload Same-Origin Injector)
// =========================================================================
let liveIframeEl: HTMLIFrameElement | null = null;

function getAllSkins(): SkinConfig[] {
  return [...Object.values(SKIN_PRESETS), ...state.customSkins];
}

function applySkinToLiveIframe(): void {
  if (!liveIframeEl) return;
  try {
    const doc = liveIframeEl.contentDocument;
    if (!doc || !doc.head) return;

    const existing = doc.getElementById('gamepad-labs-skin');
    const existingFonts = doc.getElementById('gamepad-labs-fonts');
    if (state.compareOriginal || state.liveSkinId === 'none') {
      existing?.remove();
      existingFonts?.remove();
      doc.documentElement.classList.toggle('dark', true);
      return;
    }

    // Load selected Google Fonts dynamically into iframe
    const fontsHref = buildGoogleFontsUrl(state.liveSkin);
    let fontLink = existingFonts as HTMLLinkElement | null;
    if (!fontLink) {
      fontLink = doc.createElement('link');
      fontLink.id = 'gamepad-labs-fonts';
      fontLink.rel = 'stylesheet';
      doc.head.appendChild(fontLink);
    }
    if (fontLink.href !== fontsHref) {
      fontLink.href = fontsHref;
    }

    let styleEl = existing as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.id = 'gamepad-labs-skin';
      doc.head.appendChild(styleEl);
    }

    styleEl.textContent = compileSkinCss(state.liveSkin);
    doc.documentElement.classList.toggle('dark', state.liveSkin.mode === 'dark');

    // Also mirror reduce-motion & focus-audit into the live iframe
    let a11yStyle = doc.getElementById('gamepad-labs-a11y') as HTMLStyleElement | null;
    if (!a11yStyle) {
      a11yStyle = doc.createElement('style');
      a11yStyle.id = 'gamepad-labs-a11y';
      doc.head.appendChild(a11yStyle);
    }
    a11yStyle.textContent = `
      ${state.reduceMotion ? '*, *::before, *::after { animation: none !important; transition-duration: 0.01ms !important; }' : ''}
      ${state.focusAudit ? 'button, a, [tabindex="0"] { outline: 1.5px dashed rgba(141, 240, 176, 0.7) !important; outline-offset: 2px !important; }' : ''}
    `;
  } catch {
    // Ignore cross-origin edge cases
  }
}

function ensureLiveIframeMounted(mount: HTMLElement): void {
  const existing = mount.querySelector<HTMLIFrameElement>('#live-preview-iframe');
  if (existing) {
    liveIframeEl = existing;
    if (existing.dataset.targetPath !== state.liveTargetPath) {
      existing.dataset.targetPath = state.liveTargetPath;
      existing.src = state.liveTargetPath;
    } else {
      applySkinToLiveIframe();
    }
    return;
  }

  mount.innerHTML = `
    <div class="w-full h-[80vh] min-h-[760px] bg-[#070910] relative">
      <iframe
        id="live-preview-iframe"
        title="GAMEPAD Live Page & Game Preview"
        src="${state.liveTargetPath}"
        data-target-path="${state.liveTargetPath}"
        class="w-full h-full border-0 block bg-[#0B1020]"
      ></iframe>
    </div>
  `;

  liveIframeEl = mount.querySelector<HTMLIFrameElement>('#live-preview-iframe');
  liveIframeEl?.addEventListener('load', () => {
    try {
      const loc = liveIframeEl?.contentWindow?.location;
      if (loc && loc.pathname) {
        const fullPath = loc.pathname + (loc.search || '');
        state.liveTargetPath = fullPath;
        if (liveIframeEl) liveIframeEl.dataset.targetPath = fullPath;
        syncLiveDropdowns();
        updateLiveSpecBanner();
      }
    } catch {
      // ignore
    }
    applySkinToLiveIframe();
  });
}

function populateLiveDropdowns(): void {
  const targetSelect = document.getElementById('live-target-select') as HTMLSelectElement | null;
  if (targetSelect) {
    const groups = Array.from(new Set(PREVIEW_TARGETS.map((t) => t.group)));
    targetSelect.innerHTML = groups
      .map((grp) => {
        const items = PREVIEW_TARGETS.filter((t) => t.group === grp);
        return `<optgroup label="${grp}">${items
          .map((item) => `<option value="${item.path}">${item.label}</option>`)
          .join('')}</optgroup>`;
      })
      .join('');
    targetSelect.value = state.liveTargetPath;
  }

  const skinSelect = document.getElementById('live-skin-select') as HTMLSelectElement | null;
  if (skinSelect) {
    const builtInOpts = Object.values(SKIN_PRESETS)
      .map((s) => `<option value="${s.id}">${s.name}</option>`)
      .join('');
    const customOpts = state.customSkins.length > 0
      ? `<optgroup label="Saved Custom Skins">${state.customSkins
          .map((s) => `<option value="${s.id}">★ ${s.name}</option>`)
          .join('')}</optgroup>`
      : '';
    skinSelect.innerHTML = `
      <option value="none">Original (Unmodified)</option>
      <optgroup label="Built-In Presets">${builtInOpts}</optgroup>
      ${customOpts}
    `;
    skinSelect.value = state.liveSkinId;
  }

  // Populate Typography dropdowns once
  const fillSelect = (id: string, options: readonly string[], current: string) => {
    const sel = document.getElementById(id) as HTMLSelectElement | null;
    if (!sel) return;
    if (sel.options.length === 0) {
      sel.innerHTML = options.map((f) => `<option value="${f}">${f}</option>`).join('');
    }
    sel.value = current;
  };
  fillSelect('ctrl-font-display', DISPLAY_FONTS, state.liveSkin.displayFont);
  fillSelect('ctrl-font-body', BODY_FONTS, state.liveSkin.bodyFont);
  fillSelect('ctrl-font-mono', MONO_FONTS, state.liveSkin.monoFont);

  // Populate Card Background Texture preset dropdown once
  const bgPresetSel = document.getElementById('ctrl-card-bg-preset') as HTMLSelectElement | null;
  if (bgPresetSel && bgPresetSel.options.length === 0) {
    bgPresetSel.innerHTML = CARD_BG_PRESETS.map((p) => `<option value="${p.id}">${p.label}</option>`).join('') +
      `<option value="custom">Custom Image URL</option>`;
  }

  const quickPills = document.getElementById('live-quick-pills');
  if (quickPills) {
    const quickIds = ['home', 'ranks', 'stats', 'duels', 'puzzles', 'gridlock', 'daily-flip', 'courtyard-craft', 'cosmic-dash', 'bhaabi'];
    quickPills.innerHTML = quickIds
      .map((id) => PREVIEW_TARGETS.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .map((t) => {
        const active = state.liveTargetPath === t.path;
        return `<button type="button" data-quick-target="${t.path}" class="px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
          active
            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
            : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
        }">${t.label.replace(/\s*\([^)]*\)/, '')}</button>`;
      })
      .join('');

    quickPills.querySelectorAll<HTMLButtonElement>('[data-quick-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.quickTarget;
        if (!target) return;
        state.liveTargetPath = target;
        playSfx('click');
        syncLiveDropdowns();
        renderCurrentView();
      });
    });
  }
}

function syncLiveDropdowns(): void {
  const targetSelect = document.getElementById('live-target-select') as HTMLSelectElement | null;
  if (targetSelect) {
    const matched = PREVIEW_TARGETS.find((t) => t.path === state.liveTargetPath);
    if (matched) targetSelect.value = matched.path;
  }

  const openLink = document.getElementById('btn-open-target-tab') as HTMLAnchorElement | null;
  if (openLink) {
    openLink.href = state.liveTargetPath;
  }

  document.querySelectorAll<HTMLButtonElement>('[data-quick-target]').forEach((btn) => {
    const active = btn.dataset.quickTarget === state.liveTargetPath;
    btn.className = `px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
      active
        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
    }`;
  });
}

function syncSkinControlsUI(): void {
  const s = state.liveSkin;
  const setVal = (id: string, val: string) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.value = val;
  };
  const setText = (id: string, text: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  const setChecked = (id: string, checked: boolean) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (el) el.checked = checked;
  };

  setVal('ctrl-bg', s.bg);
  setVal('ctrl-surface', s.surface);
  setVal('ctrl-surface2', s.surface2);
  setVal('ctrl-border', s.border);
  setVal('ctrl-accent', s.accent);
  setVal('ctrl-gold', s.gold);

  // Category Accents
  setVal('ctrl-accent-cards', s.accentCards);
  setVal('ctrl-accent-puzzles', s.accentPuzzles);
  setVal('ctrl-accent-arcade', s.accentArcade);
  setVal('ctrl-accent-words', s.accentWords);
  setVal('ctrl-accent-kids', s.accentKids);
  setVal('ctrl-accent-success', s.accentSuccess);

  // Page Backdrop & Atmosphere
  setVal('ctrl-backdrop-style', s.backdropStyle);
  setVal('ctrl-backdrop-glow', s.backdropGlowColor);
  setVal('ctrl-backdrop-strength', String(s.backdropGlowStrength));
  setText('val-backdrop-strength', `${s.backdropGlowStrength}%`);

  // Cards & Game Covers
  setVal('ctrl-card-style', s.cardStyle);
  setVal('ctrl-card-pattern', s.cardPattern);
  setVal('ctrl-card-grad-end', s.cardGradEnd);
  setVal('ctrl-card-grad-angle', String(s.cardGradAngle));
  setText('val-card-grad-angle', `${s.cardGradAngle}°`);
  setVal('ctrl-card-bg-opacity', String(s.cardBgOpacity));
  setText('val-card-bg-opacity', `${s.cardBgOpacity}%`);
  setVal('ctrl-cover-style', s.coverStyle);
  setVal('ctrl-card-motif-style', s.cardMotifStyle);
  setVal('ctrl-game-icon-style', s.gameIconStyle);

  // In-Game 3D Cells & Boards
  setVal('ctrl-game-cell-style', s.gameCellStyle);
  setVal('ctrl-board-frame-style', s.boardFrameStyle);
  setVal('ctrl-board-well', String(s.boardWellDepth));
  setText('val-board-well', `${s.boardWellDepth}%`);

  const matchedBgPreset = CARD_BG_PRESETS.find((p) => p.url === s.cardBgImage);
  setVal('ctrl-card-bg-preset', matchedBgPreset ? matchedBgPreset.id : 'custom');
  const urlInput = document.getElementById('ctrl-card-bg-url') as HTMLInputElement | null;
  if (urlInput && document.activeElement !== urlInput) {
    urlInput.value = s.cardBgImage.startsWith('data:image/svg+xml') ? '' : s.cardBgImage;
  }

  setVal('ctrl-font-display', s.displayFont);
  setVal('ctrl-font-body', s.bodyFont);
  setVal('ctrl-font-mono', s.monoFont);
  setVal('ctrl-font-scale', String(s.fontScale));
  setText('val-font-scale', `${s.fontScale}%`);
  setVal('ctrl-heading-weight', String(s.headingWeight));
  setText('val-heading-weight', String(s.headingWeight));
  setVal('ctrl-heading-tracking', String(s.headingTracking));
  setText('val-heading-tracking', `${(s.headingTracking / 100).toFixed(2)}em`);

  setVal('ctrl-uplift', String(s.uplift2d));
  setText('val-uplift', `${s.uplift2d}px`);

  setVal('ctrl-radius-card', String(s.radiusCard));
  setText('val-radius-card', `${s.radiusCard}px`);

  setVal('ctrl-radius-btn', String(Math.min(32, s.radiusButton)));
  setText('val-radius-btn', s.radiusButton >= 32 ? 'Pill' : `${s.radiusButton}px`);

  setVal('ctrl-border-w', String(s.borderWidth));
  setText('val-border-w', `${s.borderWidth}px`);

  setVal('ctrl-shadow', String(s.shadowStrength));
  setText('val-shadow', `${s.shadowStrength}%`);

  // Density, Juice, Nav & Policy
  setVal('ctrl-density', s.density);
  setVal('ctrl-min-touch', String(s.minTouchPx));
  setVal('ctrl-juice-tier', s.juiceTier);
  setVal('ctrl-tap-sfx', s.tapSfx);
  setVal('ctrl-nav-style', s.navStyle);
  setVal('ctrl-nav-active', s.navActiveStyle);
  setVal('ctrl-header-blur', String(s.headerBlur));
  setText('val-header-blur', `${s.headerBlur}px`);
  setVal('ctrl-theme-policy', s.themePolicy);

  setChecked('ctrl-isolate-kids', s.isolateKids);
  setChecked('ctrl-strict-focus', s.strictFocus);

  const clearLocalBtn = document.getElementById('btn-clear-local');
  if (clearLocalBtn) {
    clearLocalBtn.classList.toggle('hidden', !getLocalPreviewSkin());
  }

  const modeLabel = document.getElementById('live-mode-label');
  if (modeLabel) {
    modeLabel.textContent = s.mode === 'light' ? 'Light Mode' : 'Dark Mode';
  }

  const compareBtn = document.getElementById('btn-compare-original');
  if (compareBtn) {
    compareBtn.classList.toggle('is-active-amber', state.compareOriginal);
    compareBtn.setAttribute('aria-pressed', String(state.compareOriginal));
    compareBtn.innerHTML = `<span class="material-symbols-outlined text-[15px]">compare</span> ${state.compareOriginal ? 'Showing Original' : 'Show Original'}`;
  }

  const sidebarBtn = document.getElementById('btn-toggle-sidebar');
  if (sidebarBtn) {
    sidebarBtn.classList.toggle('is-active', state.sidebarOpen);
    sidebarBtn.setAttribute('aria-pressed', String(state.sidebarOpen));
  }
}

function updateLiveSpecBanner(): void {
  const specSummary = document.getElementById('lab-spec-summary');
  const stackEl = document.getElementById('lab-stack-indicator');
  if (!specSummary) return;

  const targetMeta = PREVIEW_TARGETS.find((t) => t.path === state.liveTargetPath);
  const skinLabel = state.compareOriginal || state.liveSkinId === 'none'
    ? 'Original (Unmodified)'
    : `${state.liveSkin.name} · ${state.liveSkin.mode.toUpperCase()} · ${state.liveSkin.uplift2d}px uplift`;

  specSummary.innerHTML = `
    <span class="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">LIVE PREVIEW</span>
    <strong class="text-white">${targetMeta ? targetMeta.label : state.liveTargetPath}</strong>
    <span class="text-slate-400">with</span>
    <span class="text-amber-300 font-semibold">${skinLabel}</span>
  `;

  if (stackEl) {
    stackEl.textContent = `Route: ${state.liveTargetPath}`;
  }
}

function showExportToast(msg: string): void {
  const el = document.getElementById('skin-export-toast');
  if (!el) return;
  el.textContent = msg;
  setTimeout(() => {
    if (el.textContent === msg) el.textContent = '';
  }, 2400);
}

// =========================================================================
// MAIN RENDER & EVENT WIRING
// =========================================================================
function renderCurrentView(): void {
  const mount = document.getElementById('lab-mount');
  const frameEl = document.getElementById('lab-viewport-frame');
  const notchEl = document.getElementById('phone-notch-bar');
  const liveBar = document.getElementById('live-studio-bar');
  const liveSidebar = document.getElementById('live-skin-sidebar');
  const variantBar = document.getElementById('uiux-variant-bar');
  const vcSurfaceControls = document.getElementById('vc-surface-controls');
  const specSummary = document.getElementById('lab-spec-summary');

  if (!mount || !frameEl) return;

  // Sync frame classes
  frameEl.classList.toggle('frame-phone', state.frame === 'phone');
  frameEl.classList.toggle('frame-tablet', state.frame === 'tablet');
  document.body.classList.toggle('reduce-motion', state.reduceMotion);
  mount.classList.toggle('focus-audit-mode', state.focusAudit);

  // Sync phone notch colors with active module/skin
  if (notchEl) {
    const isDay = state.module === 'live'
      ? (!state.compareOriginal && state.liveSkinId !== 'none' && state.liveSkin.mode === 'light')
      : (state.module === 'uiux' && state.variant === 'C' && state.vcSurface === 'daylight');
    notchEl.style.background = state.module === 'live' && !state.compareOriginal && state.liveSkinId !== 'none'
      ? state.liveSkin.bg
      : (isDay ? '#F4F2EC' : (state.variant === 'C' ? '#0D0E12' : '#0B1020'));
    notchEl.style.color = isDay ? '#14161F' : '#FFFFFF';
  }

  // Sub-bar & sidebar visibility
  if (liveBar) liveBar.classList.toggle('hidden', state.module !== 'live');
  if (liveSidebar) liveSidebar.classList.toggle('hidden', state.module !== 'live' || !state.sidebarOpen);
  if (variantBar) variantBar.classList.toggle('hidden', state.module !== 'uiux');
  if (vcSurfaceControls) vcSurfaceControls.classList.toggle('hidden', state.variant !== 'C');

  // Render Active Module
  if (state.module === 'live') {
    updateLiveSpecBanner();
    ensureLiveIframeMounted(mount);
    return;
  }

  // Clear live iframe reference when leaving Live Studio
  liveIframeEl = null;

  // Update Spec Banner for non-live modules
  if (specSummary) {
    if (state.module === 'icon-audit') {
      specSummary.innerHTML = `<span class="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">Icon vs. Stage Audit</span> <strong class="text-white">Luminous Design System Verification</strong> <span class="text-slate-400 hidden xl:inline">— Compare official 3D SVG icons side-by-side against live outline-free stage primitives.</span>`;
    } else if (state.module === 'uiux') {
      const spec = VARIANT_SPECS[state.variant];
      specSummary.innerHTML = `
        <span class="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">${spec.badge}</span>
        <strong class="text-white">${spec.title}</strong>
        <span class="text-slate-400 hidden xl:inline">— ${spec.detail}</span>
      `;
    } else if (state.module === 'juice') {
      specSummary.innerHTML = `<span class="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-cyan-400/15 text-cyan-300">Juice &amp; Audio Lab</span> <span>Test trauma² shake, overshoot pops, confetti, and procedural SFX tiers.</span>`;
    } else {
      specSummary.innerHTML = `<span class="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-emerald-400/15 text-emerald-300">Experiments Registry</span> <span>Permanent home for UI/UX, audio, and gameplay R&amp;D modules.</span>`;
    }
  }
  updateStackBadge();

  if (state.module === 'icon-audit') {
    mount.innerHTML = renderIconStageAuditHtml({
      filter: state.auditFilter,
      theme: state.auditTheme,
    });
    hydrateIconStageAuditCanvases(mount);
  } else if (state.module === 'uiux') {
    if (state.variant === 'A') mount.innerHTML = renderVariantAB(false);
    else if (state.variant === 'B') mount.innerHTML = renderVariantAB(true);
    else mount.innerHTML = renderVariantC();
  } else if (state.module === 'juice') {
    mount.innerHTML = renderJuiceLab();
  } else {
    mount.innerHTML = renderExperimentsRegistry();
  }

  bindMountEvents(mount);
}

function bindMountEvents(mount: HTMLElement): void {
  // Micro-puzzle cells
  mount.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.cell);
      handleCellTap(val, btn);
    });
  });

  // Category filter buttons
  mount.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeCategory = btn.dataset.cat || 'all';
      playSfx(state.variant === 'C' ? 'tactile' : 'click');
      renderCurrentView();
    });
  });

  // Demo tile taps
  mount.querySelectorAll<HTMLButtonElement>('[data-tile-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fireJuiceTier('small', btn, 'LAUNCH!');
    });
  });

  // Nav taps
  mount.querySelectorAll<HTMLButtonElement>('[data-nav-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx(state.variant === 'C' ? 'tactile' : 'click');
    });
  });

  // Reset puzzle
  mount.querySelector('#btn-reset-puzzle')?.addEventListener('click', () => resetMicroPuzzle());

  // Open modals
  const previewResultBtn = mount.querySelector<HTMLElement>('#btn-preview-result');
  previewResultBtn?.addEventListener('click', () => {
    if (state.variant !== 'A') fireJuiceTier('large', previewResultBtn, 'CELEBRATE!');
    else playSfx('victory');
    pushScreen('ResultModal', previewResultBtn);
  });

  const openSettingsBtn = mount.querySelector<HTMLElement>('#btn-open-settings');
  openSettingsBtn?.addEventListener('click', () => {
    playSfx(state.variant === 'C' ? 'tactile' : 'click');
    pushScreen('SettingsModal', openSettingsBtn);
  });

  // Close modals
  mount.querySelectorAll<HTMLElement>('[data-close-modal="true"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx(state.variant === 'C' ? 'tactile' : 'click');
      popScreen();
    });
  });

  // Modal Play Again
  mount.querySelector('#btn-modal-play-again')?.addEventListener('click', () => {
    resetMicroPuzzle();
  });

  // Modal preference toggles
  mount.querySelectorAll<HTMLElement>('[data-modal-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.modalToggle;
      if (k === 'sfx') state.sfxEnabled = !state.sfxEnabled;
      if (k === 'shake') state.shakeEnabled = !state.shakeEnabled;
      if (k === 'surface') state.vcSurface = state.vcSurface === 'obsidian' ? 'daylight' : 'obsidian';
      syncTopbarControls();
      playSfx('tactile');
      renderCurrentView();
    });
  });

  // Juice Lab triggers
  mount.querySelectorAll<HTMLElement>('[data-fire-juice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = btn.dataset.fireJuice as JuiceTier;
      fireJuiceTier(tier, btn, tier.toUpperCase());
    });
  });

  mount.querySelectorAll<HTMLElement>('[data-play-sfx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.playSfx as Parameters<typeof playSfx>[0];
      playSfx(preset);
    });
  });

  // Experiments open module buttons
  mount.querySelectorAll<HTMLElement>('[data-open-module]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.module = (btn.dataset.openModule as LabModule) || 'live';
      syncTopbarControls();
      renderCurrentView();
    });
  });

  // Icon vs. Stage Audit filter & theme toggles
  mount.querySelectorAll<HTMLButtonElement>('[data-audit-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.auditFilter = (btn.dataset.auditFilter as IconAuditDomainFilter) || 'all';
      playSfx('click');
      renderCurrentView();
    });
  });

  mount.querySelectorAll<HTMLButtonElement>('[data-audit-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.auditTheme = (btn.dataset.auditTheme as IconAuditTheme) || 'dark';
      playSfx('tactile');
      renderCurrentView();
    });
  });
}

function syncTopbarControls(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-module]').forEach((b) => {
    const active = b.dataset.module === state.module;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach((b) => {
    const active = b.dataset.variant === state.variant;
    b.classList.toggle('is-active', active && state.variant !== 'C');
    b.classList.toggle('is-active-amber', active && state.variant === 'C');
    b.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-frame]').forEach((b) => {
    const active = b.dataset.frame === state.frame;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-vc-surface]').forEach((b) => {
    const active = b.dataset.vcSurface === state.vcSurface;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-pressed', String(active));
  });

  const sfxBtn = document.getElementById('toggle-sfx');
  if (sfxBtn) {
    sfxBtn.classList.toggle('is-active-emerald', state.sfxEnabled);
    sfxBtn.setAttribute('aria-pressed', String(state.sfxEnabled));
  }
  const shakeBtn = document.getElementById('toggle-shake');
  if (shakeBtn) {
    shakeBtn.classList.toggle('is-active-emerald', state.shakeEnabled);
    shakeBtn.setAttribute('aria-pressed', String(state.shakeEnabled));
  }
  const motionBtn = document.getElementById('toggle-motion');
  if (motionBtn) {
    motionBtn.classList.toggle('is-active-amber', state.reduceMotion);
    motionBtn.setAttribute('aria-pressed', String(state.reduceMotion));
  }
  const focusBtn = document.getElementById('toggle-focus-audit');
  if (focusBtn) {
    focusBtn.classList.toggle('is-active-amber', state.focusAudit);
    focusBtn.setAttribute('aria-pressed', String(state.focusAudit));
  }
}

// =========================================================================
// WIRE LIVE SKIN STUDIO CONTROLS (Real-Time Zero-Reload)
// =========================================================================
function bindLiveStudioControls(): void {
  const targetSelect = document.getElementById('live-target-select') as HTMLSelectElement | null;
  targetSelect?.addEventListener('change', () => {
    state.liveTargetPath = targetSelect.value;
    playSfx('click');
    syncLiveDropdowns();
    renderCurrentView();
  });

  const skinSelect = document.getElementById('live-skin-select') as HTMLSelectElement | null;
  skinSelect?.addEventListener('change', () => {
    const id = skinSelect.value;
    state.liveSkinId = id;
    state.compareOriginal = id === 'none';
    const found = getAllSkins().find((s) => s.id === id);
    if (found) {
      state.liveSkin = { ...found };
    }
    syncSkinControlsUI();
    updateLiveSpecBanner();
    applySkinToLiveIframe();
    playSfx('tactile');
  });

  document.getElementById('btn-toggle-sidebar')?.addEventListener('click', () => {
    state.sidebarOpen = !state.sidebarOpen;
    syncSkinControlsUI();
    renderCurrentView();
  });

  document.getElementById('btn-compare-original')?.addEventListener('click', () => {
    state.compareOriginal = !state.compareOriginal;
    syncSkinControlsUI();
    updateLiveSpecBanner();
    applySkinToLiveIframe();
    playSfx('click');
  });

  // Flip Dark/Light also adjusts default cardGradEnd cleanly
  document.getElementById('btn-live-flip-mode')?.addEventListener('click', () => {
    const nextMode = state.liveSkin.mode === 'dark' ? 'light' : 'dark';
    const base = nextMode === 'light'
      ? SKIN_PRESETS['gamepad-luminous-os-light']!
      : SKIN_PRESETS['gamepad-luminous-os-dark']!;
    state.liveSkin = {
      ...state.liveSkin,
      mode: nextMode,
      bg: base.bg,
      surface: base.surface,
      surface2: base.surface2,
      border: base.border,
      text: base.text,
      muted: base.muted,
      cardGradEnd: base.cardGradEnd,
    };
    state.compareOriginal = false;
    if (state.liveSkinId === 'none') state.liveSkinId = base.id;
    syncSkinControlsUI();
    updateLiveSpecBanner();
    applySkinToLiveIframe();
    playSfx('tactile');
  });

  document.getElementById('btn-reset-skin')?.addEventListener('click', () => {
    const preset = getAllSkins().find((s) => s.id === state.liveSkinId) ?? SKIN_PRESETS['gamepad-luminous-os-dark']!;
    state.liveSkin = { ...preset };
    state.compareOriginal = false;
    syncSkinControlsUI();
    updateLiveSpecBanner();
    applySkinToLiveIframe();
    playSfx('click');
  });

  const onLiveTweak = (patch: Partial<SkinConfig>) => {
    state.liveSkin = { ...state.liveSkin, ...patch };
    state.compareOriginal = false;
    if (state.liveSkinId === 'none') state.liveSkinId = state.liveSkin.id;
    syncSkinControlsUI();
    updateLiveSpecBanner();
    applySkinToLiveIframe();
  };

  // Color pickers (auto-recompute darkened 3D bevel lips for Accent & Gold CTA)
  const colorBindings: Array<[string, keyof SkinConfig]> = [
    ['ctrl-bg', 'bg'],
    ['ctrl-surface', 'surface'],
    ['ctrl-surface2', 'surface2'],
    ['ctrl-border', 'border'],
    ['ctrl-accent', 'accent'],
    ['ctrl-gold', 'gold'],
  ];
  for (const [id, key] of colorBindings) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value;
      const patch: Partial<SkinConfig> = { [key]: val } as Partial<SkinConfig>;
      if (key === 'gold') patch.goldLip = darkenHex(val, 0.65);
      if (key === 'accent') patch.accentLip = darkenHex(val, 0.65);
      onLiveTweak(patch);
    });
  }

  // Cards & Game Covers controls
  document.getElementById('ctrl-card-style')?.addEventListener('change', (e) => {
    onLiveTweak({ cardStyle: (e.target as HTMLSelectElement).value as CardFillStyle });
    playSfx('click');
  });
  document.getElementById('ctrl-card-pattern')?.addEventListener('change', (e) => {
    onLiveTweak({ cardPattern: (e.target as HTMLSelectElement).value as CardPatternStyle });
    playSfx('click');
  });
  document.getElementById('ctrl-card-grad-end')?.addEventListener('input', (e) => {
    onLiveTweak({ cardGradEnd: (e.target as HTMLInputElement).value, cardStyle: 'gradient' });
  });
  document.getElementById('ctrl-card-grad-angle')?.addEventListener('input', (e) => {
    onLiveTweak({ cardGradAngle: Number((e.target as HTMLInputElement).value), cardStyle: 'gradient' });
  });
  document.getElementById('ctrl-card-bg-preset')?.addEventListener('change', (e) => {
    const presetId = (e.target as HTMLSelectElement).value;
    const found = CARD_BG_PRESETS.find((p) => p.id === presetId);
    if (found) {
      onLiveTweak({ cardBgImage: found.url });
      playSfx('tactile');
    }
  });
  document.getElementById('ctrl-card-bg-url')?.addEventListener('input', (e) => {
    const url = (e.target as HTMLInputElement).value.trim();
    onLiveTweak({ cardBgImage: url });
  });
  document.getElementById('ctrl-card-bg-opacity')?.addEventListener('input', (e) => {
    onLiveTweak({ cardBgOpacity: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-cover-style')?.addEventListener('change', (e) => {
    onLiveTweak({ coverStyle: (e.target as HTMLSelectElement).value as CoverArtStyle });
    playSfx('click');
  });
  document.getElementById('ctrl-card-motif-style')?.addEventListener('change', (e) => {
    onLiveTweak({ cardMotifStyle: (e.target as HTMLSelectElement).value as CardMotifStyle });
    playSfx('tactile');
  });
  document.getElementById('ctrl-game-icon-style')?.addEventListener('change', (e) => {
    onLiveTweak({ gameIconStyle: (e.target as HTMLSelectElement).value as GameIconStyle });
    playSfx('tactile');
  });

  // Typography controls
  document.getElementById('ctrl-font-display')?.addEventListener('change', (e) => {
    onLiveTweak({ displayFont: (e.target as HTMLSelectElement).value });
    playSfx('click');
  });
  document.getElementById('ctrl-font-body')?.addEventListener('change', (e) => {
    onLiveTweak({ bodyFont: (e.target as HTMLSelectElement).value });
    playSfx('click');
  });
  document.getElementById('ctrl-font-mono')?.addEventListener('change', (e) => {
    onLiveTweak({ monoFont: (e.target as HTMLSelectElement).value });
    playSfx('click');
  });
  document.getElementById('ctrl-font-scale')?.addEventListener('input', (e) => {
    onLiveTweak({ fontScale: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-heading-weight')?.addEventListener('input', (e) => {
    onLiveTweak({ headingWeight: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-heading-tracking')?.addEventListener('input', (e) => {
    onLiveTweak({ headingTracking: Number((e.target as HTMLInputElement).value) });
  });

  // Sliders
  document.getElementById('ctrl-uplift')?.addEventListener('input', (e) => {
    onLiveTweak({ uplift2d: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-radius-card')?.addEventListener('input', (e) => {
    onLiveTweak({ radiusCard: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-radius-btn')?.addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    onLiveTweak({ radiusButton: v >= 32 ? 999 : v });
  });
  document.getElementById('ctrl-border-w')?.addEventListener('input', (e) => {
    onLiveTweak({ borderWidth: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-shadow')?.addEventListener('input', (e) => {
    onLiveTweak({ shadowStrength: Number((e.target as HTMLInputElement).value) });
  });

  // Category Accents
  const catColors: Array<[string, keyof SkinConfig]> = [
    ['ctrl-accent-cards', 'accentCards'],
    ['ctrl-accent-puzzles', 'accentPuzzles'],
    ['ctrl-accent-arcade', 'accentArcade'],
    ['ctrl-accent-words', 'accentWords'],
    ['ctrl-accent-kids', 'accentKids'],
    ['ctrl-accent-success', 'accentSuccess'],
  ];
  for (const [id, key] of catColors) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      onLiveTweak({ [key]: (e.target as HTMLInputElement).value } as Partial<SkinConfig>);
    });
  }

  // Page Backdrop & Atmosphere
  document.getElementById('ctrl-backdrop-style')?.addEventListener('change', (e) => {
    onLiveTweak({ backdropStyle: (e.target as HTMLSelectElement).value as BackdropStyle });
    playSfx('click');
  });
  document.getElementById('ctrl-backdrop-glow')?.addEventListener('input', (e) => {
    onLiveTweak({ backdropGlowColor: (e.target as HTMLInputElement).value });
  });
  document.getElementById('ctrl-backdrop-strength')?.addEventListener('input', (e) => {
    onLiveTweak({ backdropGlowStrength: Number((e.target as HTMLInputElement).value) });
  });

  // In-Game 3D Cells & Boards
  document.getElementById('ctrl-game-cell-style')?.addEventListener('change', (e) => {
    onLiveTweak({ gameCellStyle: (e.target as HTMLSelectElement).value as GameCellStyle });
    playSfx('tactile');
  });
  document.getElementById('ctrl-board-frame-style')?.addEventListener('change', (e) => {
    onLiveTweak({ boardFrameStyle: (e.target as HTMLSelectElement).value as BoardFrameStyle });
    playSfx('tactile');
  });
  document.getElementById('btn-shuffle-board-frame')?.addEventListener('click', () => {
    const sel = document.getElementById('ctrl-board-frame-style') as HTMLSelectElement | null;
    const current = sel?.value;
    const others = BOARD_FRAME_VARIANTS.filter((v) => v !== current);
    const next = others[Math.floor(Math.random() * others.length)] ?? 'chamfered-sapphire';
    if (sel) sel.value = next;
    onLiveTweak({ boardFrameStyle: next });
    playSfx('tactile');
  });
  document.getElementById('ctrl-board-well')?.addEventListener('input', (e) => {
    onLiveTweak({ boardWellDepth: Number((e.target as HTMLInputElement).value) });
  });

  // Density, Juice, Nav & Policy
  document.getElementById('ctrl-density')?.addEventListener('change', (e) => {
    onLiveTweak({ density: (e.target as HTMLSelectElement).value as UiDensity });
  });
  document.getElementById('ctrl-min-touch')?.addEventListener('change', (e) => {
    const px = Number((e.target as HTMLSelectElement).value) === 48 ? 48 : 44;
    onLiveTweak({ minTouchPx: px });
  });
  document.getElementById('ctrl-juice-tier')?.addEventListener('change', (e) => {
    onLiveTweak({ juiceTier: (e.target as HTMLSelectElement).value as JuicePreset });
  });
  document.getElementById('ctrl-tap-sfx')?.addEventListener('change', (e) => {
    onLiveTweak({ tapSfx: (e.target as HTMLSelectElement).value as TapSfxMode });
  });
  document.getElementById('ctrl-nav-style')?.addEventListener('change', (e) => {
    const navStyle = (e.target as HTMLSelectElement).value as NavDockStyle;
    onLiveTweak({ navStyle, floatingDock: navStyle === 'floating-pill' });
    playSfx('tactile');
  });
  document.getElementById('ctrl-nav-active')?.addEventListener('change', (e) => {
    onLiveTweak({ navActiveStyle: (e.target as HTMLSelectElement).value as NavActiveStyle });
  });
  document.getElementById('ctrl-header-blur')?.addEventListener('input', (e) => {
    onLiveTweak({ headerBlur: Number((e.target as HTMLInputElement).value) });
  });
  document.getElementById('ctrl-theme-policy')?.addEventListener('change', (e) => {
    onLiveTweak({ themePolicy: (e.target as HTMLSelectElement).value as ThemePolicy });
  });
  document.getElementById('ctrl-isolate-kids')?.addEventListener('change', (e) => {
    onLiveTweak({ isolateKids: (e.target as HTMLInputElement).checked });
    playSfx('click');
  });
  document.getElementById('ctrl-strict-focus')?.addEventListener('change', (e) => {
    onLiveTweak({ strictFocus: (e.target as HTMLInputElement).checked });
    playSfx('click');
  });

  // Apply Locally across all real tabs in this browser
  document.getElementById('btn-apply-local')?.addEventListener('click', () => {
    setLocalPreviewSkin(state.liveSkin);
    syncSkinControlsUI();
    playSfx('combo');
    showExportToast('Applied locally! Open any GamePad tab (/, /ranks, /puzzles/gridlock) to inspect.');
  });

  document.getElementById('btn-clear-local')?.addEventListener('click', () => {
    setLocalPreviewSkin(null);
    syncSkinControlsUI();
    playSfx('click');
    showExportToast('Cleared local browser override.');
  });

  // Admin-Guarded Platform-Wide Publish Modal
  const adminModal = document.getElementById('modal-admin-apply');
  const adminNameInput = document.getElementById('admin-skin-name') as HTMLInputElement | null;
  const adminSlotSelect = document.getElementById('admin-skin-slot') as HTMLSelectElement | null;
  const adminPwdInput = document.getElementById('admin-password-input') as HTMLInputElement | null;
  const adminConfirmCheck = document.getElementById('admin-confirm-check') as HTMLInputElement | null;
  const adminSummaryEl = document.getElementById('admin-skin-summary');
  const adminStatusEl = document.getElementById('admin-apply-status');

  const closeAdminModal = () => {
    adminModal?.classList.add('hidden');
    if (adminPwdInput) adminPwdInput.value = '';
    if (adminConfirmCheck) adminConfirmCheck.checked = false;
  };

  document.getElementById('btn-open-admin-publish')?.addEventListener('click', () => {
    const s = state.liveSkin;
    if (adminNameInput) adminNameInput.value = s.name;
    if (adminSlotSelect) adminSlotSelect.value = s.mode === 'light' ? 'light' : 'default';
    if (adminStatusEl) adminStatusEl.textContent = '';
    if (adminSummaryEl) {
      adminSummaryEl.innerHTML = `
        <div><span class="text-slate-400">Mode &amp; Policy:</span> ${s.mode.toUpperCase()} · ${s.themePolicy}</div>
        <div><span class="text-slate-400">Fonts:</span> ${s.displayFont} / ${s.bodyFont} (${s.fontScale}%)</div>
        <div><span class="text-slate-400">Cards &amp; 3D Cells:</span> ${s.cardStyle} · ${s.gameCellStyle} · ${s.uplift2d}px lip</div>
        <div><span class="text-slate-400">Kids Isolation:</span> ${s.isolateKids ? 'PROTECTED (Safe Theme)' : 'INHERITS BRAND'}</div>
      `;
    }
    adminModal?.classList.remove('hidden');
    adminPwdInput?.focus();
    playSfx('tactile');
  });

  document.getElementById('btn-close-admin-modal')?.addEventListener('click', closeAdminModal);
  document.getElementById('btn-cancel-admin-modal')?.addEventListener('click', closeAdminModal);

  const setAdminStatus = (msg: string, isErr = false) => {
    if (!adminStatusEl) return;
    adminStatusEl.textContent = msg;
    adminStatusEl.className = `text-[11px] font-mono min-h-[16px] ${isErr ? 'text-rose-400' : 'text-emerald-300'}`;
  };

  document.getElementById('btn-confirm-admin-publish')?.addEventListener('click', async () => {
    const password = (adminPwdInput?.value || '').trim();
    const confirmed = Boolean(adminConfirmCheck?.checked);
    const name = (adminNameInput?.value || state.liveSkin.name || 'Custom Brand Skin').trim();
    const slot = (adminSlotSelect?.value || 'default') as 'default' | 'dark' | 'light';

    if (!password) {
      setAdminStatus('Error: Admin password is required.', true);
      playSfx('error');
      adminPwdInput?.focus();
      return;
    }
    if (!confirmed) {
      setAdminStatus('Error: Please check the live publish confirmation box.', true);
      playSfx('error');
      return;
    }

    setAdminStatus('Verifying admin password & publishing skin...');
    try {
      const apiBase = getApiBaseUrl();
      const skinToPublish: SkinConfig = {
        ...state.liveSkin,
        id: `brand_${slot}_${Date.now()}`,
        name,
      };
      const res = await fetch(`${apiBase}/api/admin/brand-skin/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': password,
        },
        body: JSON.stringify({
          id: skinToPublish.id,
          name,
          slot,
          config: skinToPublish,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminStatus(data.error || `Publish rejected (HTTP ${res.status})`, true);
        playSfx('error');
        return;
      }

      // Save preset locally, cache published state & clear local-only override so tabs reflect live D1 state
      state.customSkins = saveCustomSkin(skinToPublish);
      if (data.brandSkins) {
        cachePublishedSkins(data.brandSkins);
      }
      setLocalPreviewSkin(null);
      populateLiveDropdowns();
      syncSkinControlsUI();
      playSfx('victory');
      setAdminStatus(`Published "${name}" to [${slot}] slot! Active platform-wide.`);
      setTimeout(closeAdminModal, 1400);
    } catch (err) {
      setAdminStatus(`Network error reaching API worker: ${err instanceof Error ? err.message : 'Unavailable'}`, true);
      playSfx('error');
    }
  });

  document.getElementById('btn-admin-revert-default')?.addEventListener('click', async () => {
    const password = (adminPwdInput?.value || '').trim();
    if (!password) {
      setAdminStatus('Enter admin password first to revert live platform skin.', true);
      playSfx('error');
      adminPwdInput?.focus();
      return;
    }
    setAdminStatus('Reverting platform skin to factory default...');
    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/admin/brand-skin/reset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': password,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminStatus(data.error || `Revert rejected (HTTP ${res.status})`, true);
        playSfx('error');
        return;
      }
      if (data.brandSkins) cachePublishedSkins(data.brandSkins);
      setLocalPreviewSkin(null);
      syncSkinControlsUI();
      playSfx('tactile');
      setAdminStatus('Reverted! Platform restored to factory default styling.');
      setTimeout(closeAdminModal, 1400);
    } catch (err) {
      setAdminStatus(`Network error reaching API worker: ${err instanceof Error ? err.message : 'Unavailable'}`, true);
      playSfx('error');
    }
  });

  // Save custom skin
  document.getElementById('btn-save-skin')?.addEventListener('click', () => {
    const input = document.getElementById('input-custom-skin-name') as HTMLInputElement | null;
    const rawName = (input?.value || '').trim();
    const name = rawName || `Custom Skin (${state.liveSkin.mode})`;
    const id = `custom-${Date.now()}`;
    const saved: SkinConfig = { ...state.liveSkin, id, name };
    state.customSkins = saveCustomSkin(saved);
    state.liveSkinId = id;
    state.liveSkin = saved;
    if (input) input.value = '';
    populateLiveDropdowns();
    syncSkinControlsUI();
    updateLiveSpecBanner();
    playSfx('combo');
    showExportToast(`Saved "${name}" to Lab presets!`);
  });

  // Copy CSS Tokens
  document.getElementById('btn-copy-css')?.addEventListener('click', async () => {
    const css = compileSkinCss(state.liveSkin);
    await navigator.clipboard?.writeText(css);
    playSfx('click');
    showExportToast('Copied compiled CSS skin to clipboard!');
  });

  // Copy Skin JSON
  document.getElementById('btn-copy-json')?.addEventListener('click', async () => {
    const json = JSON.stringify(state.liveSkin, null, 2);
    await navigator.clipboard?.writeText(json);
    playSfx('click');
    showExportToast('Copied SkinConfig JSON to clipboard!');
  });
}

// =========================================================================
// BOOT TOPBAR LISTENERS
// =========================================================================
document.querySelectorAll<HTMLButtonElement>('[data-module]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.module = (btn.dataset.module as LabModule) || 'live';
    state.screenStack = ['Hub'];
    updateStackBadge();
    syncTopbarControls();
    playSfx('click');
    renderCurrentView();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.variant = (btn.dataset.variant as VariantId) || 'C';
    state.screenStack = ['Hub'];
    updateStackBadge();
    syncTopbarControls();
    playSfx(state.variant === 'C' ? 'tactile' : 'click');
    renderCurrentView();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-frame]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.frame = (btn.dataset.frame as FrameMode) || 'full';
    syncTopbarControls();
    playSfx('click');
    renderCurrentView();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-vc-surface]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.vcSurface = (btn.dataset.vcSurface as VcSurface) || 'obsidian';
    syncTopbarControls();
    playSfx('tactile');
    renderCurrentView();
  });
});

document.getElementById('toggle-sfx')?.addEventListener('click', () => {
  state.sfxEnabled = !state.sfxEnabled;
  syncTopbarControls();
  if (state.sfxEnabled) playSfx('tactile');
});

document.getElementById('toggle-shake')?.addEventListener('click', () => {
  state.shakeEnabled = !state.shakeEnabled;
  syncTopbarControls();
  if (state.shakeEnabled) addTrauma(0.25);
});

document.getElementById('toggle-motion')?.addEventListener('click', () => {
  state.reduceMotion = !state.reduceMotion;
  syncTopbarControls();
  renderCurrentView();
  applySkinToLiveIframe();
});

document.getElementById('toggle-focus-audit')?.addEventListener('click', () => {
  state.focusAudit = !state.focusAudit;
  syncTopbarControls();
  renderCurrentView();
  applySkinToLiveIframe();
});

// Initial boot
populateLiveDropdowns();
bindLiveStudioControls();
syncSkinControlsUI();
syncTopbarControls();
updateStackBadge();
renderCurrentView();
