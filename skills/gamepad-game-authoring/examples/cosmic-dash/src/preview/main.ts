import {
  applyCommand,
  createInitialState,
  DEFAULT_CONFIG,
} from '../domain/rules';
import { CosmicConfig, CosmicState } from '../domain/types';
import {
  playCrystalPickup,
  playGameOver,
  playNearMiss,
  playShieldDeflect,
  playShipDamage,
} from './audio';
import { CosmicCanvasRenderer } from './renderer';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
if (!canvas) throw new Error('#game-canvas element not found');

const config: CosmicConfig = {
  ...DEFAULT_CONFIG,
  arenaWidth: canvas.width || 640,
  arenaHeight: canvas.height || 480,
};

let state: CosmicState = createInitialState(config);
const renderer = new CosmicCanvasRenderer(canvas);

// Mouse & Touch Controls
let isPointerDown = false;
let pointerX = config.arenaWidth / 2;
let pointerY = config.arenaHeight - 80;

function handlePointerMove(e: MouseEvent | TouchEvent) {
  const rect = canvas.getBoundingClientRect();
  const clientX = 'touches' in e && e.touches[0] ? e.touches[0].clientX : (e as MouseEvent).clientX;
  const clientY = 'touches' in e && e.touches[0] ? e.touches[0].clientY : (e as MouseEvent).clientY;

  pointerX = ((clientX - rect.left) / rect.width) * config.arenaWidth;
  pointerY = ((clientY - rect.top) / rect.height) * config.arenaHeight;

  if (isPointerDown || 'touches' in e) {
    state = applyCommand(state, {
      type: 'MOVE_TARGET',
      targetX: pointerX,
      targetY: pointerY,
    }, config);
  }
}

canvas.addEventListener('mousemove', (e) => {
  pointerX = ((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth) * config.arenaWidth;
  pointerY = ((e.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * config.arenaHeight;
  state = applyCommand(state, { type: 'MOVE_TARGET', targetX: pointerX, targetY: pointerY }, config);
});

canvas.addEventListener('mousedown', (e) => {
  isPointerDown = true;
  if (state.isGameOver || state.isVictory) {
    state = applyCommand(state, { type: 'RESET', seed: Date.now() }, config);
  } else {
    // Left click can pulse shield
    if (e.button === 0) {
      state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: true }, config);
    }
  }
});

window.addEventListener('mouseup', () => {
  isPointerDown = false;
  state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
});

canvas.addEventListener('touchstart', (e) => {
  isPointerDown = true;
  if (state.isGameOver || state.isVictory) {
    state = applyCommand(state, { type: 'RESET', seed: Date.now() }, config);
  } else {
    handlePointerMove(e);
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  handlePointerMove(e);
}, { passive: false });

canvas.addEventListener('touchend', () => {
  isPointerDown = false;
  state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
});

// Keyboard Controls
const keys: Record<string, boolean> = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: true }, config);
  }
  if ((state.isGameOver || state.isVictory) && (e.code === 'Enter' || e.code === 'Space')) {
    state = applyCommand(state, { type: 'RESET', seed: Date.now() }, config);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') {
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

// Main Loop
let lastTime = performance.now();

function gameLoop(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  // Process keyboard movement
  let dx = 0;
  let dy = 0;
  const speed = 280 * dt;
  if (keys['ArrowLeft'] || keys['KeyA']) dx -= speed;
  if (keys['ArrowRight'] || keys['KeyD']) dx += speed;
  if (keys['ArrowUp'] || keys['KeyW']) dy -= speed;
  if (keys['ArrowDown'] || keys['KeyS']) dy += speed;

  if (dx !== 0 || dy !== 0) {
    state = applyCommand(state, { type: 'MOVE_DELTA', dx, dy }, config);
  }

  // Tick physics
  state = applyCommand(state, { type: 'TICK', dt }, config);

  // Dispatch events to audio
  for (const event of state.events) {
    if (event.type === 'CRYSTAL_COLLECTED') playCrystalPickup();
    else if (event.type === 'SHIELD_DEFLECT') playShieldDeflect();
    else if (event.type === 'SHIP_HIT') playShipDamage();
    else if (event.type === 'NEAR_MISS') playNearMiss();
    else if (event.type === 'GAME_OVER') playGameOver();
  }

  // Render to canvas
  renderer.render(state, dt);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
