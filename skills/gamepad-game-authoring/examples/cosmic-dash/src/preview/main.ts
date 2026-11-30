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

let state: CosmicState = createInitialState(config, false); // Start at start screen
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

  if (state.phase === 'PLAYING') {
    state = applyCommand(state, {
      type: 'MOVE_TARGET',
      targetX: pointerX,
      targetY: pointerY,
    }, config);
  }
}

canvas.addEventListener('mousemove', (e) => {
  if (state.phase === 'PLAYING') {
    pointerX = ((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth) * config.arenaWidth;
    pointerY = ((e.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * config.arenaHeight;
    state = applyCommand(state, { type: 'MOVE_TARGET', targetX: pointerX, targetY: pointerY }, config);
  }
});

function handleActionTrigger() {
  if (state.phase === 'START') {
    state = applyCommand(state, { type: 'START_GAME' }, config);
  } else if (state.phase === 'SECTOR_CLEAR') {
    state = applyCommand(state, { type: 'NEXT_SECTOR' }, config);
  } else if (state.phase === 'GAME_OVER' || state.phase === 'VICTORY') {
    state = applyCommand(state, { type: 'RESET', seed: Date.now() }, config);
  } else if (state.phase === 'PLAYING') {
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: true }, config);
  }
}

canvas.addEventListener('mousedown', (e) => {
  isPointerDown = true;
  if (e.button === 0) {
    handleActionTrigger();
  }
});

window.addEventListener('mouseup', () => {
  isPointerDown = false;
  if (state.phase === 'PLAYING') {
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

canvas.addEventListener('touchstart', (e) => {
  isPointerDown = true;
  handleActionTrigger();
  handlePointerMove(e);
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();
  handlePointerMove(e);
}, { passive: false });

canvas.addEventListener('touchend', () => {
  isPointerDown = false;
  if (state.phase === 'PLAYING') {
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

// Keyboard Controls
const keys: Record<string, boolean> = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    handleActionTrigger();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space' && state.phase === 'PLAYING') {
    state = applyCommand(state, { type: 'TRIGGER_SHIELD', active: false }, config);
  }
});

// Main Loop
let lastTime = performance.now();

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
      state = applyCommand(state, { type: 'MOVE_DELTA', dx, dy }, config);
    }

    state = applyCommand(state, { type: 'TICK', dt }, config);

    for (const event of state.events) {
      if (event.type === 'CRYSTAL_COLLECTED') playCrystalPickup();
      else if (event.type === 'SHIELD_DEFLECT') playShieldDeflect();
      else if (event.type === 'SHIP_HIT') playShipDamage();
      else if (event.type === 'NEAR_MISS') playNearMiss();
      else if (event.type === 'SECTOR_CLEARED') playCrystalPickup();
      else if (event.type === 'GAME_OVER') playGameOver();
    }
  }

  renderer.render(state, dt);
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
