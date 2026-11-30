import {
  CosmicConfig,
  CosmicState,
  CosmicCommand,
  Asteroid,
  EnergyCrystal,
  CosmicParticle,
  SECTORS,
  SectorConfig,
  generateProceduralSector,
} from './types';
import { SeededPRNG } from './prng';

export const DEFAULT_CONFIG: CosmicConfig = {
  seed: 12345,
  difficulty: 'medium',
  arenaWidth: 640,
  arenaHeight: 480,
  maxLives: 3,
  totalSectors: 35,
};

export function getSectorConfig(sectorNumber: number): SectorConfig {
  if (sectorNumber <= SECTORS.length && sectorNumber >= 1) {
    return SECTORS[sectorNumber - 1]!;
  }
  return generateProceduralSector(sectorNumber);
}

export function createInitialState(
  config: CosmicConfig = DEFAULT_CONFIG,
  startImmediate = false
): CosmicState {
  const totalSectors = config.totalSectors ?? SECTORS.length;
  return {
    phase: startImmediate ? 'PLAYING' : 'START',
    tickCount: 0,
    elapsedSeconds: 0,
    score: 0,
    highScore: 0,
    currentSector: 1,
    totalSectors,
    sectorScoreStart: 0,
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
    const initial = createInitialState(
      { ...config, seed: command.seed ?? config.seed },
      true
    );
    initial.highScore = Math.max(state.highScore, state.score);
    return initial;
  }

  if (command.type === 'START_GAME') {
    entityIdCounter = 1;
    const next = createInitialState(config, true);
    next.highScore = Math.max(state.highScore, state.score);
    if (command.difficulty) {
      config.difficulty = command.difficulty;
    }
    return next;
  }

  if (command.type === 'NEXT_SECTOR') {
    if (state.phase !== 'SECTOR_CLEAR') return state;
    const nextSector = state.currentSector + 1;
    if (nextSector > state.totalSectors) {
      return {
        ...state,
        phase: 'VICTORY',
        isVictory: true,
        events: [{ type: 'VICTORY', scoreGained: state.score }],
      };
    }

    const next: CosmicState = {
      ...state,
      phase: 'PLAYING',
      currentSector: nextSector,
      sectorScoreStart: state.score,
      asteroids: [], // Breather reset
      crystals: [],
      lives: Math.min(config.maxLives, state.lives + 1), // Bonus life
      ship: {
        ...state.ship,
        x: config.arenaWidth / 2,
        y: config.arenaHeight - 80,
        shieldEnergy: state.ship.maxShieldEnergy, // Full recharge
        shieldActive: false,
        invincibleTimer: 1.5, // 1.5s grace period on jump
      },
      events: [],
    };
    return next;
  }

  if (state.phase !== 'PLAYING') {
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
    const dt = Math.min(command.dt, 0.1);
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

  const sector = getSectorConfig(next.currentSector);

  // 1. Passive survival score (15 pts / sec)
  next.score += Math.floor(15 * dt);
  if (next.score > next.highScore) {
    next.highScore = next.score;
  }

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

  // 5. Spawn Asteroids (scales with sector speed & spawn rate)
  const diffMult = config.difficulty === 'hard' ? 1.3 : config.difficulty === 'easy' ? 0.8 : 1.0;
  const effectiveSpawnRate = sector.spawnRate * diffMult;
  const effectiveSpeedMult = sector.speedMultiplier * diffMult;

  if (prng.next() < effectiveSpawnRate) {
    const radius = prng.nextInt(12, 34);
    const shapePoints: number[] = [];
    for (let i = 0; i < 8; i++) {
      shapePoints.push(prng.nextFloat(0.7, 1.25));
    }

    const asteroid: Asteroid = {
      id: entityIdCounter++,
      x: prng.nextFloat(radius, config.arenaWidth - radius),
      y: -radius - 10,
      vx: prng.nextFloat(-35, 35),
      vy: prng.nextFloat(85, 205) * effectiveSpeedMult,
      radius,
      rotation: prng.nextFloat(0, Math.PI * 2),
      rotationSpeed: prng.nextFloat(-2.8, 2.8),
      shapePoints,
    };
    next.asteroids.push(asteroid);
  }

  // 6. Spawn Energy Crystals
  if (prng.next() < 0.02) {
    const crystal: EnergyCrystal = {
      id: entityIdCounter++,
      x: prng.nextFloat(30, config.arenaWidth - 30),
      y: -20,
      vy: prng.nextFloat(90, 150) * effectiveSpeedMult,
      radius: 12,
      hue: prng.nextInt(40, 60),
    };
    next.crystals.push(crystal);
  }

  // 7. Update Asteroids & check collisions
  const survivingAsteroids: Asteroid[] = [];
  for (const ast of next.asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rotation += ast.rotationSpeed * dt;

    if (ast.y > config.arenaHeight + ast.radius + 20) {
      continue;
    }

    const dist = Math.hypot(ast.x - next.ship.x, ast.y - next.ship.y);
    const hitDist = ast.radius + next.ship.radius;

    if (dist < hitDist) {
      if (next.ship.shieldActive) {
        // Shield deflection!
        const bonus = 60 * next.comboMultiplier;
        next.score += bonus;
        spawnSparks(next.particles, ast.x, ast.y, '#38bdf8', 16);
        next.events.push({
          type: 'SHIELD_DEFLECT',
          x: ast.x,
          y: ast.y,
          scoreGained: bonus,
        });
        continue;
      } else if (next.ship.invincibleTimer > 0) {
        survivingAsteroids.push(ast);
        continue;
      } else {
        // Hull damage!
        next.lives--;
        next.comboMultiplier = 1;
        next.ship.invincibleTimer = 2.0;
        spawnSparks(next.particles, next.ship.x, next.ship.y, '#ef4444', 28);
        next.events.push({
          type: 'SHIP_HIT',
          x: next.ship.x,
          y: next.ship.y,
          message: `Hull breach! Lives: ${next.lives}`,
        });

        if (next.lives <= 0) {
          next.isGameOver = true;
          next.phase = 'GAME_OVER';
          next.events.push({ type: 'GAME_OVER' });
        }
        continue;
      }
    } else if (dist < hitDist * 1.8 && !next.ship.shieldActive) {
      // Near miss bonus!
      next.nearMissCount++;
      const bonus = 25 * next.comboMultiplier;
      next.score += bonus;
      next.events.push({
        type: 'NEAR_MISS',
        x: next.ship.x,
        y: next.ship.y,
        scoreGained: bonus,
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
      next.crystalsCollected++;
      next.comboMultiplier = Math.min(10, next.comboMultiplier + 1);
      next.comboTimer = 3.5;
      const pts = 120 * next.comboMultiplier;
      next.score += pts;
      next.ship.shieldEnergy = Math.min(next.ship.maxShieldEnergy, next.ship.shieldEnergy + 20);

      spawnSparks(next.particles, cry.x, cry.y, '#facc15', 18);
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
  const survivingParticles: CosmicParticle[] = [];
  for (const p of next.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life > 0) {
      survivingParticles.push(p);
    }
  }
  next.particles = survivingParticles;

  // 10. Check Sector Clearance (SCORE ACCUMULATES, DOES NOT RESET!)
  if (!next.isGameOver && next.score >= sector.targetScore) {
    if (next.currentSector < next.totalSectors) {
      // Sector Cleared!
      const clearBonus = 500 * next.comboMultiplier;
      next.score += clearBonus;
      next.phase = 'SECTOR_CLEAR';
      next.events.push({
        type: 'SECTOR_CLEARED',
        sector: next.currentSector,
        scoreGained: clearBonus,
        message: `Sector ${next.currentSector} cleared! Bonus +${clearBonus} pts!`,
      });
    } else {
      // Final sector cleared -> Galactic Victory!
      next.isVictory = true;
      next.phase = 'VICTORY';
      next.events.push({ type: 'VICTORY', scoreGained: next.score });
    }
  }

  return next;
}

function spawnSparks(particles: CosmicParticle[], x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 150 + 40;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: Math.random() * 0.45 + 0.2,
      maxLife: 0.65,
      color,
      size: Math.random() * 3 + 1.5,
    });
  }
}
