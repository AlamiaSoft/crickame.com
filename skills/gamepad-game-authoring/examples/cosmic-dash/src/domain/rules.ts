import {
  CosmicConfig,
  CosmicState,
  CosmicCommand,
  Asteroid,
  EnergyCrystal,
  Particle,
  CosmicGameEvent,
} from './types';
import { SeededPRNG } from './prng';

export const DEFAULT_CONFIG: CosmicConfig = {
  seed: 12345,
  difficulty: 'medium',
  arenaWidth: 640,
  arenaHeight: 480,
  maxLives: 3,
  targetScore: 2500,
};

export function createInitialState(config: CosmicConfig = DEFAULT_CONFIG): CosmicState {
  return {
    tickCount: 0,
    elapsedSeconds: 0,
    score: 0,
    crystalsCollected: 0,
    comboMultiplier: 1,
    comboTimer: 0,
    lives: config.maxLives,
    isGameOver: false,
    isVictory: false,
    ship: {
      x: config.arenaWidth / 2,
      y: config.arenaHeight - 80,
      vx: 0,
      vy: 0,
      radius: 16,
      shieldActive: false,
      shieldEnergy: 100,
      maxShieldEnergy: 100,
      invincibleTimer: 0,
    },
    asteroids: [],
    crystals: [],
    particles: [],
    nearMissCount: 0,
    events: [],
  };
}

let entityIdCounter = 1;

export function applyCommand(
  state: CosmicState,
  command: CosmicCommand,
  config: CosmicConfig = DEFAULT_CONFIG,
  prng: SeededPRNG = new SeededPRNG(config.seed + state.tickCount)
): CosmicState {
  if (command.type === 'RESET') {
    entityIdCounter = 1;
    return createInitialState({
      ...config,
      seed: command.seed ?? config.seed,
    });
  }

  if (state.isGameOver || state.isVictory) {
    return state;
  }

  // Clone shallow state
  const next: CosmicState = {
    ...state,
    ship: { ...state.ship },
    asteroids: [...state.asteroids],
    crystals: [...state.crystals],
    particles: [...state.particles],
    events: [],
  };

  if (command.type === 'MOVE_TARGET') {
    // Steer smoothly towards target
    const targetX = Math.max(next.ship.radius, Math.min(config.arenaWidth - next.ship.radius, command.targetX));
    const targetY = command.targetY !== undefined
      ? Math.max(next.ship.radius, Math.min(config.arenaHeight - next.ship.radius, command.targetY))
      : next.ship.y;

    next.ship.vx = (targetX - next.ship.x) * 0.25;
    next.ship.vy = (targetY - next.ship.y) * 0.25;
    next.ship.x += next.ship.vx;
    next.ship.y += next.ship.vy;
    return next;
  }

  if (command.type === 'MOVE_DELTA') {
    next.ship.x = Math.max(next.ship.radius, Math.min(config.arenaWidth - next.ship.radius, next.ship.x + command.dx));
    next.ship.y = Math.max(next.ship.radius, Math.min(config.arenaHeight - next.ship.radius, next.ship.y + command.dy));
    return next;
  }

  if (command.type === 'TRIGGER_SHIELD') {
    if (command.active && next.ship.shieldEnergy > 10) {
      next.ship.shieldActive = true;
    } else {
      next.ship.shieldActive = false;
    }
    return next;
  }

  if (command.type === 'TICK') {
    const dt = Math.min(command.dt, 0.1); // clamp frame delta
    return updatePhysics(next, dt, config, prng);
  }

  return next;
}

function updatePhysics(
  state: CosmicState,
  dt: number,
  config: CosmicConfig,
  prng: SeededPRNG
): CosmicState {
  const next = { ...state };
  next.tickCount++;
  next.elapsedSeconds += dt;

  // 1. Passive survival score (10 pts / sec)
  next.score += Math.floor(10 * dt);

  // 2. Shield logic & energy drainage
  if (next.ship.shieldActive) {
    next.ship.shieldEnergy = Math.max(0, next.ship.shieldEnergy - 25 * dt);
    if (next.ship.shieldEnergy <= 0) {
      next.ship.shieldActive = false;
    }
  } else {
    // Passive slow shield recharge
    next.ship.shieldEnergy = Math.min(next.ship.maxShieldEnergy, next.ship.shieldEnergy + 8 * dt);
  }

  // 3. Invincibility timer
  if (next.ship.invincibleTimer > 0) {
    next.ship.invincibleTimer = Math.max(0, next.ship.invincibleTimer - dt);
  }

  // 4. Combo timer
  if (next.comboTimer > 0) {
    next.comboTimer -= dt;
    if (next.comboTimer <= 0) {
      next.comboMultiplier = 1;
    }
  }

  // 5. Spawn Asteroids
  // Difficulty speed multiplier
  const speedMult = config.difficulty === 'hard' ? 1.4 : config.difficulty === 'easy' ? 0.75 : 1.0;
  const spawnRate = config.difficulty === 'hard' ? 0.05 : config.difficulty === 'easy' ? 0.02 : 0.035;

  if (prng.next() < spawnRate) {
    const radius = prng.nextInt(12, 34);
    const shapePoints: number[] = [];
    const numPoints = 8;
    for (let i = 0; i < numPoints; i++) {
      shapePoints.push(prng.nextFloat(0.7, 1.25));
    }

    const asteroid: Asteroid = {
      id: entityIdCounter++,
      x: prng.nextFloat(radius, config.arenaWidth - radius),
      y: -radius - 10,
      vx: prng.nextFloat(-30, 30),
      vy: prng.nextFloat(80, 200) * speedMult,
      radius,
      rotation: prng.nextFloat(0, Math.PI * 2),
      rotationSpeed: prng.nextFloat(-2.5, 2.5),
      shapePoints,
    };
    next.asteroids.push(asteroid);
  }

  // 6. Spawn Energy Crystals
  if (prng.next() < 0.018) {
    const crystal: EnergyCrystal = {
      id: entityIdCounter++,
      x: prng.nextFloat(30, config.arenaWidth - 30),
      y: -20,
      vy: prng.nextFloat(90, 150),
      radius: 12,
      hue: prng.nextInt(40, 60), // Golden yellow
    };
    next.crystals.push(crystal);
  }

  // 7. Update Asteroids & check collisions
  const survivingAsteroids: Asteroid[] = [];
  for (const ast of next.asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rotation += ast.rotationSpeed * dt;

    // Check bounds
    if (ast.y > config.arenaHeight + ast.radius + 20) {
      continue; // out of screen
    }

    const dist = Math.hypot(ast.x - next.ship.x, ast.y - next.ship.y);
    const hitDist = ast.radius + next.ship.radius;

    // Collision check
    if (dist < hitDist) {
      if (next.ship.shieldActive) {
        // Shield deflection!
        next.score += 50 * next.comboMultiplier;
        spawnSparks(next.particles, ast.x, ast.y, '#38bdf8', 14);
        next.events.push({
          type: 'SHIELD_DEFLECT',
          x: ast.x,
          y: ast.y,
          scoreGained: 50 * next.comboMultiplier,
        });
        continue; // destroy asteroid
      } else if (next.ship.invincibleTimer > 0) {
        // Pass through during invulnerability
        survivingAsteroids.push(ast);
        continue;
      } else {
        // Hull damage!
        next.lives--;
        next.comboMultiplier = 1;
        next.ship.invincibleTimer = 2.0; // 2s recovery
        spawnSparks(next.particles, next.ship.x, next.ship.y, '#ef4444', 25);
        next.events.push({
          type: 'SHIP_HIT',
          x: next.ship.x,
          y: next.ship.y,
          message: `Hull breached! Lives remaining: ${next.lives}`,
        });

        if (next.lives <= 0) {
          next.isGameOver = true;
          next.events.push({ type: 'GAME_OVER' });
        }
        continue; // destroy asteroid
      }
    } else if (dist < hitDist * 1.8 && !next.ship.shieldActive) {
      // Near miss bonus!
      next.nearMissCount++;
      next.score += 20 * next.comboMultiplier;
      next.events.push({
        type: 'NEAR_MISS',
        x: next.ship.x,
        y: next.ship.y,
        scoreGained: 20 * next.comboMultiplier,
      });
    }

    survivingAsteroids.push(ast);
  }
  next.asteroids = survivingAsteroids;

  // 8. Update Crystals & check collections
  const survivingCrystals: EnergyCrystal[] = [];
  for (const cry of next.crystals) {
    cry.y += cry.vy * dt;

    if (cry.y > config.arenaHeight + 20) {
      continue;
    }

    const dist = Math.hypot(cry.x - next.ship.x, cry.y - next.ship.y);
    if (dist < cry.radius + next.ship.radius) {
      // Collected!
      next.crystalsCollected++;
      next.comboMultiplier = Math.min(10, next.comboMultiplier + 1);
      next.comboTimer = 3.5; // combo sustains for 3.5s
      const pts = 100 * next.comboMultiplier;
      next.score += pts;
      next.ship.shieldEnergy = Math.min(next.ship.maxShieldEnergy, next.ship.shieldEnergy + 20);

      spawnSparks(next.particles, cry.x, cry.y, '#facc15', 16);
      next.events.push({
        type: 'CRYSTAL_COLLECTED',
        x: cry.x,
        y: cry.y,
        scoreGained: pts,
      });
      continue;
    }
    survivingCrystals.push(cry);
  }
  next.crystals = survivingCrystals;

  // 9. Update Particles
  const survivingParticles: Particle[] = [];
  for (const p of next.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life > 0) {
      survivingParticles.push(p);
    }
  }
  next.particles = survivingParticles;

  // 10. Check Victory condition (target score reached)
  if (config.targetScore > 0 && next.score >= config.targetScore && !next.isGameOver) {
    next.isVictory = true;
    next.events.push({ type: 'VICTORY', scoreGained: next.score });
  }

  return next;
}

function spawnSparks(particles: Particle[], x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 140 + 30;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: Math.random() * 0.4 + 0.2,
      maxLife: 0.6,
      color,
      size: Math.random() * 3 + 1.5,
    });
  }
}
