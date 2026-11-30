import {
  applyCosmicDashCommand,
  createInitialCosmicDashState,
  DEFAULT_COSMIC_DASH_CONFIG,
  generateCosmicDashShareGrid,
  getSectorConfig,
  type CosmicConfig,
  type CosmicState,
} from '@crickiq/game-engine';

// Central Web Audio Synthesizer
let audioCtx: AudioContext | null = null;
let isMuted = false;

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
  if (isMuted) return;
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

const canvas = document.getElementById('cosmic-game-canvas') as HTMLCanvasElement;
if (!canvas) throw new Error('#cosmic-game-canvas element not found');

const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D canvas context unavailable');

const config: CosmicConfig = {
  ...DEFAULT_COSMIC_DASH_CONFIG,
  arenaWidth: 640,
  arenaHeight: 480,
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
for (let i = 0; i < 90; i++) {
  stars.push({
    x: Math.random() * config.arenaWidth,
    y: Math.random() * config.arenaHeight,
    speed: Math.random() * 60 + 20,
    size: Math.random() * 1.8 + 0.6,
    brightness: Math.random() * 0.7 + 0.3,
  });
}

let pulseTimer = 0;

// Input tracking
let pointerX = config.arenaWidth / 2;
let pointerY = config.arenaHeight - 80;
const keys: Record<string, boolean> = {};

function handleAction() {
  if (state.phase === 'START') {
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
    handleAction();
  }
});

window.addEventListener('mouseup', () => {
  if (state.phase === 'PLAYING') {
    state = applyCosmicDashCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

canvas.addEventListener('touchstart', (e) => {
  handleAction();
  if (e.touches[0]) handlePointer(e.touches[0].clientX, e.touches[0].clientY);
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

// Sound Toggle Button
const audioBtn = document.getElementById('btn-audio-toggle') as HTMLButtonElement | null;
audioBtn?.addEventListener('click', () => {
  isMuted = !isMuted;
  if (audioBtn) {
    audioBtn.innerHTML = isMuted
      ? '<span class="material-symbols-outlined text-[16px]">volume_off</span> Sound OFF'
      : '<span class="material-symbols-outlined text-[16px]">volume_up</span> Sound ON';
  }
});

// Share Run Button
const shareBtn = document.getElementById('btn-share-run') as HTMLButtonElement | null;
shareBtn?.addEventListener('click', async () => {
  const shareText = generateCosmicDashShareGrid(state);
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Cosmic Dash — GAMEPAD.win',
        text: shareText,
        url: window.location.href,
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
  ctx!.fillStyle = '#050814';
  ctx!.fillRect(0, 0, w, h);

  const grad = ctx!.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.75);
  grad.addColorStop(0, 'rgba(15, 23, 50, 0.6)');
  grad.addColorStop(1, 'rgba(5, 8, 20, 0.95)');
  ctx!.fillStyle = grad;
  ctx!.fillRect(0, 0, w, h);

  // Starfield
  for (const star of stars) {
    star.y += star.speed * dt;
    if (star.y > h) {
      star.y = 0;
      star.x = Math.random() * w;
    }
    ctx!.fillStyle = `rgba(224, 242, 254, ${star.brightness})`;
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

    ctx!.fillStyle = '#0f172a';
    ctx!.beginPath();
    ctx!.arc(ast.radius * 0.25, -ast.radius * 0.2, ast.radius * 0.22, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.beginPath();
    ctx!.arc(-ast.radius * 0.3, ast.radius * 0.25, ast.radius * 0.16, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.restore();
  }

  // Energy Crystals
  for (const cry of state.crystals) {
    ctx!.save();
    ctx!.translate(cry.x, cry.y);

    const haloScale = Math.sin(pulseTimer * 1.5) * 3 + cry.radius + 4;
    const crystalGlow = ctx!.createRadialGradient(0, 0, 2, 0, 0, haloScale);
    crystalGlow.addColorStop(0, 'rgba(250, 204, 21, 0.8)');
    crystalGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx!.fillStyle = crystalGlow;
    ctx!.beginPath();
    ctx!.arc(0, 0, haloScale, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.fillStyle = '#fde047';
    ctx!.strokeStyle = '#ca8a04';
    ctx!.lineWidth = 1.5;
    ctx!.beginPath();
    ctx!.moveTo(0, -cry.radius);
    ctx!.lineTo(cry.radius * 0.8, 0);
    ctx!.lineTo(0, cry.radius);
    ctx!.lineTo(-cry.radius * 0.8, 0);
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();

    ctx!.fillStyle = '#ffffff';
    ctx!.beginPath();
    ctx!.arc(-2, -3, 2, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.restore();
  }

  // Particle Sparks
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx!.fillStyle = p.color;
    ctx!.globalAlpha = alpha;
    ctx!.beginPath();
    ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.globalAlpha = 1.0;
  }

  // Player Ship
  const ship = state.ship;
  ctx!.save();
  ctx!.translate(ship.x, ship.y);

  // Thruster flame
  const flicker = Math.random() * 8 + 14;
  ctx!.fillStyle = 'rgba(56, 189, 248, 0.85)';
  ctx!.beginPath();
  ctx!.moveTo(-ship.radius * 0.45, ship.radius * 0.7);
  ctx!.lineTo(0, ship.radius * 0.7 + flicker);
  ctx!.lineTo(ship.radius * 0.45, ship.radius * 0.7);
  ctx!.closePath();
  ctx!.fill();

  ctx!.fillStyle = '#ffffff';
  ctx!.beginPath();
  ctx!.moveTo(-ship.radius * 0.25, ship.radius * 0.7);
  ctx!.lineTo(0, ship.radius * 0.7 + flicker * 0.55);
  ctx!.lineTo(ship.radius * 0.25, ship.radius * 0.7);
  ctx!.closePath();
  ctx!.fill();

  const isFlashing = ship.invincibleTimer > 0 && Math.floor(ship.invincibleTimer * 12) % 2 === 0;
  if (!isFlashing) {
    ctx!.fillStyle = '#0284c7';
    ctx!.strokeStyle = '#38bdf8';
    ctx!.lineWidth = 2.5;

    ctx!.beginPath();
    ctx!.moveTo(0, -ship.radius * 1.3);
    ctx!.lineTo(ship.radius, ship.radius * 0.85);
    ctx!.lineTo(ship.radius * 0.35, ship.radius * 0.5);
    ctx!.lineTo(0, ship.radius * 0.7);
    ctx!.lineTo(-ship.radius * 0.35, ship.radius * 0.5);
    ctx!.lineTo(-ship.radius, ship.radius * 0.85);
    ctx!.closePath();
    ctx!.fill();
    ctx!.stroke();

    ctx!.fillStyle = '#e0f2fe';
    ctx!.beginPath();
    ctx!.ellipse(0, -ship.radius * 0.2, ship.radius * 0.3, ship.radius * 0.55, 0, 0, Math.PI * 2);
    ctx!.fill();
  }

  // Shield
  if (ship.shieldActive) {
    const shieldR = ship.radius * 1.65;
    const shieldPulse = Math.sin(pulseTimer * 3) * 2;
    const shieldGrad = ctx!.createRadialGradient(0, 0, shieldR * 0.6, 0, 0, shieldR + shieldPulse);
    shieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
    shieldGrad.addColorStop(0.85, 'rgba(56, 189, 248, 0.45)');
    shieldGrad.addColorStop(1, 'rgba(186, 230, 253, 0.9)');

    ctx!.fillStyle = shieldGrad;
    ctx!.strokeStyle = '#38bdf8';
    ctx!.lineWidth = 2;
    ctx!.beginPath();
    ctx!.arc(0, 0, shieldR + shieldPulse, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.stroke();
  }

  ctx!.restore();

  // Top HUD
  renderHUD();

  // Overlays
  if (state.phase === 'SECTOR_CLEAR') renderSectorClear();
  else if (state.phase === 'GAME_OVER') renderGameOver();
  else if (state.phase === 'VICTORY') renderVictory();
}

function renderStartScreen() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('🎮 GAMEPAD.WIN ARCADE ARENA', w / 2, h / 2 - 120);

  ctx!.fillStyle = '#f8fafc';
  ctx!.font = 'bold 40px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('COSMIC DASH', w / 2, h / 2 - 75);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '14px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText('Navigate across 5 deep space hazard sectors to reach safety', w / 2, h / 2 - 40);

  ctx!.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx!.strokeStyle = '#334155';
  ctx!.lineWidth = 1;
  ctx!.fillRect(w / 2 - 200, h / 2 - 15, 400, 75);
  ctx!.strokeRect(w / 2 - 200, h / 2 - 15, 400, 75);

  ctx!.fillStyle = '#cbd5e1';
  ctx!.font = '12px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText('🕹️ Steer: Mouse, Arrow Keys, or Touch Drag', w / 2, h / 2 + 10);
  ctx!.fillText('🛡️ Energy Shield: Hold SPACE or Click to vaporize asteroids', w / 2, h / 2 + 30);
  ctx!.fillText('💎 Crystals: Boost Score & Combo Multiplier (up to 10×)', w / 2, h / 2 + 50);

  const btnPulse = Math.sin(pulseTimer * 2) * 3;
  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 120, h / 2 + 125 - btnPulse / 2, 240, 44 + btnPulse);
  ctx!.strokeStyle = '#38bdf8';
  ctx!.lineWidth = 2;
  ctx!.strokeRect(w / 2 - 120, h / 2 + 125 - btnPulse / 2, 240, 44 + btnPulse);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 16px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('🚀 LAUNCH MISSION', w / 2, h / 2 + 152);
}

function renderHUD() {
  const w = config.arenaWidth;
  const sector = getSectorConfig(state.currentSector);

  ctx!.fillStyle = 'rgba(5, 8, 22, 0.85)';
  ctx!.fillRect(0, 0, w, 56);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 12px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`SECTOR ${state.currentSector} / ${state.totalSectors}: ${sector.name.toUpperCase()}`, w / 2, 20);

  const targetPrev = state.sectorScoreStart;
  const targetCurr = sector.targetScore;
  const sectorProgress = Math.max(0, Math.min(1, (state.score - targetPrev) / (targetCurr - targetPrev)));

  const trackWidth = 140;
  const trackHeight = 5;
  const trackX = w / 2 - trackWidth / 2;
  const trackY = 28;

  ctx!.fillStyle = '#1e293b';
  ctx!.fillRect(trackX, trackY, trackWidth, trackHeight);
  ctx!.fillStyle = '#38bdf8';
  ctx!.fillRect(trackX, trackY, trackWidth * sectorProgress, trackHeight);
  ctx!.strokeStyle = '#475569';
  ctx!.lineWidth = 1;
  ctx!.strokeRect(trackX, trackY, trackWidth, trackHeight);

  // Score
  ctx!.textAlign = 'left';
  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 20px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`${state.score.toLocaleString()}`, 16, 32);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '10px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText('SCORE', 16, 46);

  // Combo
  if (state.comboMultiplier > 1) {
    ctx!.fillStyle = '#f59e0b';
    ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
    ctx!.fillText(`⚡ x${state.comboMultiplier}`, 110, 32);
  }

  // Lives
  let hearts = '';
  for (let i = 0; i < 3; i++) {
    hearts += i < state.lives ? '❤️ ' : '🖤 ';
  }
  ctx!.font = '14px system-ui, sans-serif';
  ctx!.fillText(hearts.trim(), w / 2, 48);

  // Shield
  const barWidth = 85;
  const barHeight = 8;
  const barX = w - barWidth - 16;
  const barY = 24;

  ctx!.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx!.fillRect(barX, barY, barWidth, barHeight);

  const shieldPct = Math.max(0, state.ship.shieldEnergy / state.ship.maxShieldEnergy);
  ctx!.fillStyle = shieldPct > 0.25 ? '#38bdf8' : '#ef4444';
  ctx!.fillRect(barX, barY, barWidth * shieldPct, barHeight);

  ctx!.strokeStyle = '#475569';
  ctx!.lineWidth = 1;
  ctx!.strokeRect(barX, barY, barWidth, barHeight);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '10px "Space Grotesk", system-ui, sans-serif';
  ctx!.textAlign = 'right';
  ctx!.fillText(`SHIELD [SPACE]`, w - 16, 18);
}

function renderSectorClear() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;
  const cleared = getSectorConfig(state.currentSector);
  const nextSector = getSectorConfig(state.currentSector + 1);

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 14px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`SECTOR ${state.currentSector} OF 5 CLEARED!`, w / 2, h / 2 - 80);

  ctx!.fillStyle = '#facc15';
  ctx!.font = 'bold 30px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`${cleared.name.toUpperCase()} ESCAPED! 🌟`, w / 2, h / 2 - 40);

  ctx!.fillStyle = '#f8fafc';
  ctx!.font = '17px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Total Accumulated Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2);

  ctx!.fillStyle = '#22c55e';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`✓ Sector Bonus +500 pts | Hull Repaired (+1 Life) | Shield Recharged`, w / 2, h / 2 + 28);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Next: Sector ${state.currentSector + 1} — ${nextSector.name}`, w / 2, h / 2 + 65);

  ctx!.fillStyle = '#0284c7';
  ctx!.fillRect(w / 2 - 130, h / 2 + 95, 260, 44);
  ctx!.strokeStyle = '#38bdf8';
  ctx!.lineWidth = 2;
  ctx!.strokeRect(w / 2 - 130, h / 2 + 95, 260, 44);

  ctx!.fillStyle = '#ffffff';
  ctx!.font = 'bold 15px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('CONTINUE TO NEXT SECTOR ⏩', w / 2, h / 2 + 122);
}

function renderGameOver() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#ef4444';
  ctx!.font = 'bold 36px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('MISSION FAILED', w / 2, h / 2 - 60);

  ctx!.fillStyle = '#94a3b8';
  ctx!.font = '15px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Destroyed in Sector ${state.currentSector} / 5 (${getSectorConfig(state.currentSector).name})`, w / 2, h / 2 - 25);

  ctx!.fillStyle = '#f8fafc';
  ctx!.font = 'bold 22px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`Final Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2 + 10);

  ctx!.fillStyle = '#cbd5e1';
  ctx!.font = '13px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Crystals: ${state.crystalsCollected}  |  Near Misses: ${state.nearMissCount}  |  Survival: ${Math.floor(state.elapsedSeconds)}s`, w / 2, h / 2 + 40);

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 16px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('Tap or Click to Restart Mission 🚀', w / 2, h / 2 + 85);
}

function renderVictory() {
  const w = config.arenaWidth;
  const h = config.arenaHeight;

  ctx!.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx!.fillRect(0, 0, w, h);

  ctx!.textAlign = 'center';
  ctx!.fillStyle = '#22c55e';
  ctx!.font = 'bold 36px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('ALL 5 SECTORS CLEARED! 🌟', w / 2, h / 2 - 60);

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = '16px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('HYPERSPACE JUMP SUCCESSFUL — SECTOR SURVIVOR', w / 2, h / 2 - 25);

  ctx!.fillStyle = '#facc15';
  ctx!.font = 'bold 24px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText(`Grand Victory Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2 + 15);

  ctx!.fillStyle = '#cbd5e1';
  ctx!.font = '14px "Nunito Sans", system-ui, sans-serif';
  ctx!.fillText(`Crystals: ${state.crystalsCollected}  |  Near Misses: ${state.nearMissCount}  |  Time: ${Math.floor(state.elapsedSeconds)}s`, w / 2, h / 2 + 45);

  ctx!.fillStyle = '#38bdf8';
  ctx!.font = 'bold 16px "Space Grotesk", system-ui, sans-serif';
  ctx!.fillText('Tap or Click to Launch New Mission 🚀', w / 2, h / 2 + 90);
}

function gameLoop(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (state.phase === 'PLAYING') {
    let dx = 0;
    let dy = 0;
    const speed = 290 * dt;
    if (keys['ArrowLeft'] || keys['KeyA']) dx -= speed;
    if (keys['ArrowRight'] || keys['KeyD']) dx += speed;
    if (keys['ArrowUp'] || keys['KeyW']) dy -= speed;
    if (keys['ArrowDown'] || keys['KeyS']) dy += speed;

    if (dx !== 0 || dy !== 0) {
      state = applyCosmicDashCommand(state, { type: 'MOVE_DELTA', dx, dy }, config);
    }

    state = applyCosmicDashCommand(state, { type: 'TICK', dt }, config);

    for (const event of state.events) {
      if (event.type === 'CRYSTAL_COLLECTED') playTone(587, 1174, 0.18, 'triangle', 0.2);
      else if (event.type === 'SHIELD_DEFLECT') playTone(320, 750, 0.15, 'sine', 0.2);
      else if (event.type === 'SHIP_HIT') playTone(180, 40, 0.35, 'sawtooth', 0.35);
      else if (event.type === 'NEAR_MISS') playTone(440, 660, 0.1, 'sine', 0.1);
      else if (event.type === 'SECTOR_CLEARED') playTone(523, 1046, 0.35, 'sine', 0.25);
      else if (event.type === 'GAME_OVER') playTone(300, 80, 0.6, 'sawtooth', 0.4);
    }
  }

  render(dt);
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
