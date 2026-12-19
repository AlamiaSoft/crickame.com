import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  applyCosmicDashCommand,
  createInitialCosmicDashState,
  DEFAULT_COSMIC_DASH_CONFIG,
  generateCosmicDashShareGrid,
  getSectorConfig,
  type CosmicConfig,
  type CosmicState,
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import { reportGameScore } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'cosmic-dash',
      backHref: '/arcade',
      menuSelectors: ['#btn-open-directives', '#btn-share-run', '#btn-fullscreen-toggle'],
      settingsSelectors: ['#btn-audio-toggle'],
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
  resolveFxColorOverride,
  resolveWorldSpecOverride,
} from '../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../services/world-backdrop-2d';

let studioWorldOverride = resolveWorldSpecOverride(null);
let studioFxOverride = resolveFxColorOverride(null);
if (typeof window !== 'undefined') {
  const applyCosmicStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    studioFxOverride = resolveFxColorOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/cosmic-dash');
    }
  };
  applyCosmicStudio(hydrateActiveStudioProject('cosmic-dash', applyCosmicStudio));
}

// Central Web Audio Synthesizer (synced with global adultSound mute state)
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType = 'sine', volume = 0.2) {
  if (adultSound.isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(10, freqEnd), now + duration);

  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration);
}

const viewport = document.getElementById('cosmic-arena-viewport') as HTMLElement | null;
const canvas = document.getElementById('cosmic-game-canvas') as HTMLCanvasElement;
if (!canvas) throw new Error('#cosmic-game-canvas element not found');

const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D canvas context unavailable');

const config: CosmicConfig = {
  ...DEFAULT_COSMIC_DASH_CONFIG,
  arenaWidth: 480,
  arenaHeight: 720,
  totalSectors: 35,
};

let state: CosmicState = createInitialCosmicDashState(config, false); // Start at start screen

// Starfield background
interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  brightness: number;
}
const stars: Star[] = [];

function initStars() {
  stars.length = 0;
  for (let i = 0; i < 90; i++) {
    stars.push({
      x: Math.random() * config.arenaWidth,
      y: Math.random() * config.arenaHeight,
      speed: Math.random() * 60 + 20,
      size: Math.random() * 1.8 + 0.6,
      brightness: Math.random() * 0.7 + 0.3,
    });
  }
}
initStars();

// Responsive Canvas Resizing for Maximum Play Stage
function resizeCanvas() {
  const rect = viewport ? viewport.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
  const w = rect.width || window.innerWidth;
  const h = rect.height || window.innerHeight;
  const isPortrait = h > w;

  if (isPortrait) {
    // Mobile portrait: fixed coordinate width of 480, height dynamically matches physical aspect ratio
    config.arenaWidth = 480;
    config.arenaHeight = Math.max(640, Math.min(1080, Math.round(480 * (h / w))));
  } else {
    // Desktop / horizontal: maintain clean arcade proportions fitting full screen height
    config.arenaHeight = 640;
    config.arenaWidth = Math.max(480, Math.min(800, Math.round(640 * (w / h))));
  }

  canvas.width = config.arenaWidth;
  canvas.height = config.arenaHeight;

  initStars();

  if (state.ship) {
    state.ship.x = Math.max(state.ship.radius, Math.min(config.arenaWidth - state.ship.radius, state.ship.x));
    state.ship.y = Math.max(state.ship.radius, Math.min(config.arenaHeight - state.ship.radius, state.ship.y));
  }
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);
resizeCanvas();

let pulseTimer = 0;

// Directives Modal Logic
const directivesModal = document.getElementById('modal-directives') as HTMLElement | null;
const openDirectivesBtn = document.getElementById('btn-open-directives') as HTMLButtonElement | null;
const closeDirectivesBtn = document.getElementById('btn-close-directives') as HTMLButtonElement | null;
const ackDirectivesBtn = document.getElementById('btn-ack-directives') as HTMLButtonElement | null;

function showDirectives(show: boolean) {
  if (!directivesModal) return;
  if (show) {
    directivesModal.classList.remove('hidden');
  } else {
    directivesModal.classList.add('hidden');
  }
}

openDirectivesBtn?.addEventListener('click', () => showDirectives(true));
closeDirectivesBtn?.addEventListener('click', () => showDirectives(false));
ackDirectivesBtn?.addEventListener('click', () => showDirectives(false));
directivesModal?.addEventListener('click', (e) => {
  if (e.target === directivesModal) showDirectives(false);
});

// Standardized Fullscreen Toggle (Native + Pseudo-Fullscreen fallback + F hotkey)
const fullscreenBtn = document.getElementById('btn-fullscreen-toggle') as HTMLButtonElement | null;
bindFullscreenButton(fullscreenBtn, {
  onToggle: () => adultSound.playUiTap(),
});

// Input tracking
let pointerX = config.arenaWidth / 2;
let pointerY = config.arenaHeight - 80;
const keys: Record<string, boolean> = {};
let lastPhase = state.phase;
let phaseCooldownUntil = 0;

function handleAction(clientX?: number, clientY?: number) {
  if (performance.now() < phaseCooldownUntil) {
    return;
  }

  if (state.phase === 'START') {
    if (clientX !== undefined && clientY !== undefined) {
      const rect = canvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * config.arenaWidth;
      const py = ((clientY - rect.top) / rect.height) * config.arenaHeight;
      const w = config.arenaWidth;
      const h = config.arenaHeight;
      // Directives button check: w/2 - 120 to w/2 + 120, y: h/2 + 80 to h/2 + 130
      if (px >= w / 2 - 120 && px <= w / 2 + 120 && py >= h / 2 + 80 && py <= h / 2 + 130) {
        showDirectives(true);
        return;
      }
    }
    state = applyCosmicDashCommand(state, { type: 'START_GAME' }, config);
    playTone(330, 880, 0.25, 'triangle', 0.25);
  } else if (state.phase === 'SECTOR_CLEAR') {
    state = applyCosmicDashCommand(state, { type: 'NEXT_SECTOR' }, config);
    playTone(440, 1174, 0.3, 'sine', 0.25);
  } else if (state.phase === 'GAME_OVER' || state.phase === 'VICTORY') {
    state = applyCosmicDashCommand(state, { type: 'RESET', seed: Date.now() }, config);
    playTone(300, 600, 0.2, 'triangle', 0.2);
  } else if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TRIGGER_SHIELD', active: true }, config);
    playTone(320, 750, 0.15, 'sine', 0.15);
  }
}

function handlePointer(clientX: number, clientY: number) {
  const rect = canvas.getBoundingClientRect();
  pointerX = ((clientX - rect.left) / rect.width) * config.arenaWidth;
  pointerY = ((clientY - rect.top) / rect.height) * config.arenaHeight;

  if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, {
      type: 'MOVE_TARGET',
      targetX: pointerX,
      targetY: pointerY,
    }, config);
  }
}

canvas.addEventListener('mousemove', (e) => {
  handlePointer(e.clientX, e.clientY);
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) {
    handleAction(e.clientX, e.clientY);
  }
});

window.addEventListener('mouseup', () => {
  if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

canvas.addEventListener('touchstart', (e) => {
  if (e.touches[0]) {
    handleAction(e.touches[0].clientX, e.touches[0].clientY);
    handlePointer(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (e.touches[0]) handlePointer(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });

canvas.addEventListener('touchend', () => {
  if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    handleAction();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space' && state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

// Sound Toggle Button (synced with global adultSound)
const audioBtn = document.getElementById('btn-audio-toggle') as HTMLButtonElement | null;
function syncCosmicAudioUi() {
  if (!audioBtn) return;
  const muted = adultSound.isMuted();
  audioBtn.innerHTML = muted
    ? '<span class="material-symbols-outlined text-[18px]">volume_off</span>'
    : '<span class="material-symbols-outlined text-[18px]">volume_up</span>';
  audioBtn.title = muted ? 'Sound OFF' : 'Sound ON';
  audioBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
}
syncCosmicAudioUi();
window.addEventListener(AUDIO_SETTINGS_EVENT, syncCosmicAudioUi);
audioBtn?.addEventListener('click', () => {
  adultSound.setMuted(!adultSound.isMuted());
  syncCosmicAudioUi();
});

// Share Run Button
const shareBtn = document.getElementById('btn-share-run') as HTMLButtonElement | null;
shareBtn?.addEventListener('click', async () => {
  const shareUrl = `${getSiteUrl()}/cosmic-dash`;
  const shareText = generateCosmicDashShareGrid(state, { url: shareUrl });
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Cosmic Dash — GAMEPAD.win',
        text: shareText,
        url: shareUrl,
      });
      return;
    } catch {}
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(shareText);
    alert('Run score copied to clipboard!');
  }
});

// Main 60 FPS Render & Physics Loop
let lastTime = performance.now();

function render(dt: number) {
  pulseTimer += dt * 4;
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  // Background
  if (studioWorldOverride) {
    const elapsed = performance.now() * 0.001;
    renderStudioWorldSpec2D(ctx!, w, h, studioWorldOverride, elapsed, elapsed * 14, 0);
  } else {
    ctx!.fillStyle = '#050814';
    ctx!.fillRect(0, 0, w, h);

    const grad = ctx!.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(15, 23, 50, 0.6)');
    grad.addColorStop(1, 'rgba(5, 8, 20, 0.95)');
    ctx!.fillStyle = grad;
    ctx!.fillRect(0, 0, w, h);
  }

  // Starfield
  for (const star of stars) {
    star.y += star.speed * dt;
    if (star.y > h) {
      star.y = 0;
      star.x = Math.random() * w;
    }
    ctx!.fillStyle = studioFxOverride?.primary
      ? studioFxOverride.primary
      : `rgba(224, 242, 254, ${star.brightness})`;
    ctx!.beginPath();
    ctx!.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx!.fill();
  }

  // Start Screen
  if (state.phase === 'START') {
    renderStartScreen();
    return;
  }

  // Asteroids
  for (const ast of state.asteroids) {
    ctx!.save();
    ctx!.translate(ast.x, ast.y);
    ctx!.rotate(ast.rotation);

    ctx!.fillStyle = '#1e293b';
    ctx!.strokeStyle = '#64748b';
    ctx!.lineWidth = 2;

    ctx!.beginPath();
    const points = ast.shapePoints;
    const angleStep = (Math.PI * 2) / points.length;
    for (let i = 0; i < points.length; i++) {
      const rad = ast.radius * (points[i] ?? 1);
      const a = i * angleStep;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx!.moveTo(px, py);
      else ctx!.lineTo(px, py);
    }
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();

    // Crater details
    ctx!.fillStyle = '#0f172a';
    ctx!.beginPath();
    ctx!.arc(ast.radius * 0.3, ast.radius * 0.2, ast.radius * 0.22, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.restore();
  }

  // Crystals
  for (const cry of state.crystals) {
    ctx!.save();
    ctx!.translate(cry.x, cry.y);

    const spin = pulseTimer * 2;
    ctx!.rotate(spin);

    const size = cry.radius;
    ctx!.fillStyle = '#fbbf24';
    ctx!.shadowColor = '#f59e0b';
    ctx!.shadowBlur = 10;

    ctx!.beginPath();
    ctx!.moveTo(0, -size);
    ctx!.lineTo(size * 0.75, 0);
    ctx!.lineTo(0, size);
    ctx!.lineTo(-size * 0.75, 0);
    ctx!.closePath();
    ctx!.fill();

    ctx!.fillStyle = '#ffffff';
    ctx!.beginPath();
    ctx!.arc(0, 0, size * 0.3, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.shadowBlur = 0;
    ctx!.restore();
  }

  // Particles
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx!.fillStyle = p.color.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
    ctx!.beginPath();
    ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx!.fill();
  }

  // Ship
  if (state.lives > 0 && !state.isGameOver) {
    const ship = state.ship;
    ctx!.save();
    ctx!.translate(ship.x, ship.y);

    // Thruster trail
    const flameLen = 14 + Math.sin(pulseTimer * 8) * 6;
    ctx!.fillStyle = '#38bdf8';
    ctx!.beginPath();
    ctx!.moveTo(-6, 12);
    ctx!.lineTo(6, 12);
    ctx!.lineTo(0, 12 + flameLen);
    ctx!.closePath();
    ctx!.fill();

    // Hull
    ctx!.fillStyle = '#0284c7';
    ctx!.strokeStyle = '#38bdf8';
    ctx!.lineWidth = 2;

    ctx!.beginPath();
    ctx!.moveTo(0, -ship.radius - 2);
    ctx!.lineTo(ship.radius, ship.radius);
    ctx!.lineTo(0, ship.radius * 0.6);
    ctx!.lineTo(-ship.radius, ship.radius);
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();

    // Cockpit
    ctx!.fillStyle = '#ffffff';
    ctx!.beginPath();
    ctx!.arc(0, -2, 4, 0, Math.PI * 2);
    ctx!.fill();

    // Force Shield Bubble
    if (ship.shieldActive) {
      ctx!.strokeStyle = '#38bdf8';
      ctx!.lineWidth = 3;
      ctx!.shadowColor = '#38bdf8';
      ctx!.shadowBlur = 15;

      ctx!.beginPath();
      ctx!.arc(0, 0, ship.radius + 10, 0, Math.PI * 2);
      ctx!.stroke();

      ctx!.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx!.fill();
      ctx!.shadowBlur = 0;
    }

    ctx!.restore();
  }

  // HUD & Sector Overlays
  renderHUD();

  if (state.phase === 'SECTOR_CLEAR') renderSectorClear();
  else if (state.phase === 'GAME_OVER') renderGameOver();
  else if (state.phase === 'VICTORY') renderVictory();
}

function renderStartScreen() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';

  // Platform Tag
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('🚀 GAMEPAD.WIN ARCADE ARENA', w / 2, h / 2 - 130);

  // Main Title
  ctx!.fillStyle = '#f8fafc';
  ctx!.font = 'bold 42px "Space Grotesk", system-ui, sans-serif';
  ctx!.shadowColor = 'rgba(56, 189, 248, 0.6)';
  ctx!.shadowBlur = 20;
  ctx!.fillText('COSMIC DASH', w / 2, h / 2 - 80);
  ctx!.shadowBlur = 0;

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText('Navigate across 35 progressive sectors spanning 4 hazard tiers', w / 2, h / 2 - 45);

  // High score pill
  ctx!.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx!.strokeStyle = '#1e293b';
  ctx!.lineWidth = 1;
  ctx!.fillRect(w / 2 - 110, h / 2 - 25, 220, 32);
  ctx!.strokeRect(w / 2 - 110, h / 2 - 25, 220, 32);

  ctx!.fillStyle = '#f59e0b';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`🏆 BEST RUN: ${state.highScore.toLocaleString()} PTS`, w / 2, h / 2 - 4);

  // Launch Button (Pulse)
  const btnPulse = Math.sin(pulseTimer * 2) * 3;
  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 130, h / 2 + 25 - btnPulse / 2, 260, 48 + btnPulse);
  ctx!.strokeStyle = '#38bdf8';
  ctx!.lineWidth = 2;
  ctx!.strokeRect(w / 2 - 130, h / 2 + 25 - btnPulse / 2, 260, 48 + btnPulse);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 17px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('🚀 LAUNCH MISSION', w / 2, h / 2 + 55);

  // Directives Trigger Button
  ctx!.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx!.fillRect(w / 2 - 120, h / 2 + 90, 240, 36);
  ctx!.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx!.lineWidth = 1;
  ctx!.strokeRect(w / 2 - 120, h / 2 + 90, 240, 36);

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('📖 MISSION DIRECTIVES & RULES', w / 2, h / 2 + 113);
}

function renderHUD() {
  const w = config.arenaWidth;
  const sector = getSectorConfig(state.currentSector);

  // Top Safe Spacing for Floating Top Bar
  const hudY = 56;
  ctx!.fillStyle = 'rgba(5, 8, 22, 0.88)';
  ctx!.fillRect(0, hudY, w, 56);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 11px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`SECTOR ${state.currentSector} / ${state.totalSectors}: ${sector.name.toUpperCase()}`, w / 2, hudY + 16);

  const targetPrev = state.sectorScoreStart;
  const targetCurr = sector.targetScore;
  const sectorProgress = Math.max(0, Math.min(1, (state.score - targetPrev) / (targetCurr - targetPrev)));

  const trackWidth = 140;
  const trackHeight = 5;
  const trackX = w / 2 - trackWidth / 2;
  const trackY = hudY + 23;

  ctx!.fillStyle = '#1e293b';
  ctx!.fillRect(trackX, trackY, trackWidth, trackHeight);
  ctx!.fillStyle = '#38bdf8';
  ctx!.fillRect(trackX, trackY, trackWidth * sectorProgress, trackHeight);
  ctx!.strokeStyle = '#475569';
  ctx!.lineWidth = 1;
  ctx!.strokeRect(trackX, trackY, trackWidth, trackHeight);

  // Sector Target Subtitle
  ctx!.fillStyle = '#64748b';
  ctx!.font = '8px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`GOAL: ${targetCurr.toLocaleString()} PTS (${Math.round(sectorProgress * 100)}%)`, w / 2, hudY + 36);

  // Score
  ctx!.textAlign = 'left';
  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 18px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`${state.score.toLocaleString()}`, 16, hudY + 28);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '9px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText('TOTAL SCORE', 16, hudY + 42);

  // Combo
  if (state.comboMultiplier > 1) {
    ctx!.fillStyle = '#f59e0b';
    ctx!.font = 'bold 13px "Space Grotesk", system-ui, sans-serif';
    ctx!.fillText(`⚡ x${state.comboMultiplier}`, 105, hudY + 28);
  }

  // Lives
  let hearts = '';
  for (let i = 0; i < 3; i++) {
    hearts += i < state.lives ? '❤️ ' : '🖤 ';
  }
  ctx!.textAlign = 'center';
  ctx!.font = '12px system-ui, sans-serif';
  ctx!.fillText(hearts.trim(), w / 2, hudY + 50);

  // Shield Bar
  const barWidth = 75;
  const barHeight = 7;
  const barX = w - barWidth - 16;
  const barY = hudY + 22;

  ctx!.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx!.fillRect(barX, barY, barWidth, barHeight);

  const shieldPct = Math.max(0, state.ship.shieldEnergy / state.ship.maxShieldEnergy);
  ctx!.fillStyle = shieldPct > 0.25 ? '#38bdf8' : '#ef4444';
  ctx!.fillRect(barX, barY, barWidth * shieldPct, barHeight);

  ctx!.strokeStyle = '#475569';
  ctx!.lineWidth = 1;
  ctx!.strokeRect(barX, barY, barWidth, barHeight);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '9px "Space Grotesk", system-ui, sans-serif';
  ctx!.textAlign = 'right';
  ctx!.fillText('SHIELD', w - 16, hudY + 42);
}

function renderSectorClear() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;
  const clearedSector = getSectorConfig(state.currentSector);
  const nextSector = getSectorConfig(state.currentSector + 1);

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('✨ CORRIDOR COMPLETED', w / 2, h / 2 - 95);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 30px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`SECTOR ${state.currentSector} CLEARED!`, w / 2, h / 2 - 58);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Navigated ${clearedSector.name}`, w / 2, h / 2 - 30);

  ctx!.fillStyle = 'rgba(56, 189, 248, 0.1)';
  ctx!.strokeStyle = 'rgba(56, 189, 248, 0.3)';
  ctx!.lineWidth = 1;
  ctx!.fillRect(w / 2 - 145, h / 2 - 10, 290, 68);
  ctx!.strokeRect(w / 2 - 145, h / 2 - 10, 290, 68);

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 11px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`REPAIR +1 LIFE • SHIELD FULLY RECHARGED`, w / 2, h / 2 + 12);
  ctx!.fillStyle = '#fbbf24';
  ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`CUMULATIVE SCORE: ${state.score.toLocaleString()} PTS`, w / 2, h / 2 + 32);
  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '11px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Up Next: Sector ${state.currentSector + 1} (${nextSector.name})`, w / 2, h / 2 + 48);

  const btnPulse = Math.sin(pulseTimer * 3) * 2;
  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 120, h / 2 + 80 - btnPulse / 2, 240, 44 + btnPulse);
  ctx!.strokeStyle = '#38bdf8';
  ctx!.lineWidth = 2;
  ctx!.strokeRect(w / 2 - 120, h / 2 + 80 - btnPulse / 2, 240, 44 + btnPulse);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('ENTER NEXT SECTOR ⏩', w / 2, h / 2 + 107);
}

function renderGameOver() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#ef4444';
  ctx!.font = 'bold 36px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('HULL DESTROYED', w / 2, h / 2 - 60);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 24px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`FINAL SCORE: ${state.score.toLocaleString()}`, w / 2, h / 2 - 15);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Reached Sector ${state.currentSector} / ${state.totalSectors} • ${state.crystalsCollected} Crystals`, w / 2, h / 2 + 15);

  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 100, h / 2 + 45, 200, 40);
  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('PLAY AGAIN', w / 2, h / 2 + 70);
}

function renderVictory() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 34px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('MISSION COMPLETE!', w / 2, h / 2 - 60);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 24px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`FINAL SCORE: ${state.score.toLocaleString()}`, w / 2, h / 2 - 15);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`All ${state.totalSectors} Deep Space Sectors Conquered! Galactic Champion! 🏆`, w / 2, h / 2 + 15);

  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 100, h / 2 + 45, 200, 40);
  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('PLAY AGAIN', w / 2, h / 2 + 70);
}

function loop(currentTime: number) {
  const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
  lastTime = currentTime;

  // Process keyboard motion
  let dx = 0;
  let dy = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) dx -= 360 * dt;
  if (keys['ArrowRight'] || keys['KeyD']) dx += 360 * dt;
  if (keys['ArrowUp'] || keys['KeyW']) dy -= 360 * dt;
  if (keys['ArrowDown'] || keys['KeyS']) dy += 360 * dt;

  if ((dx !== 0 || dy !== 0) && state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'MOVE_DELTA', dx, dy }, config);
  }

  // Engine Physics Tick
  if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TICK', dt }, config);

    // Audio SFX on events
    for (const ev of state.events) {
      if (ev.type === 'SHIELD_DEFLECT') {
        playTone(380, 150, 0.18, 'sawtooth', 0.25);
      } else if (ev.type === 'SHIP_HIT') {
        playTone(180, 60, 0.35, 'sawtooth', 0.3);
      } else if (ev.type === 'SECTOR_CLEARED') {
        playTone(523, 1046, 0.4, 'sine', 0.3);
      }
    }
  }

  // Track phase transitions to prevent immediate tap-through & report terminal runs via SOT
  if (state.phase !== lastPhase) {
    if (state.phase !== 'PLAYING') {
      phaseCooldownUntil = performance.now() + 650;
    }
    if ((state.phase === 'GAME_OVER' || state.phase === 'VICTORY') && state.score > 0) {
      void reportGameScore({
        gameId: 'cosmic-dash',
        rawScore: state.score,
        won: state.phase === 'VICTORY',
        mode: 'arcade',
        durationSeconds: Math.round(state.elapsedSeconds),
        showToastFallback: true,
      });
    }
    lastPhase = state.phase;
  }

  render(dt);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
