export type CosmicDifficulty = 'easy' | 'medium' | 'hard';

export type CosmicPhase = 'START' | 'PLAYING' | 'SECTOR_CLEAR' | 'GAME_OVER' | 'VICTORY';

export interface SectorConfig {
  sector: number;
  name: string;
  targetScore: number;
  speedMultiplier: number;
  spawnRate: number;
  description: string;
}

export const SECTORS: SectorConfig[] = [
  // Tier 1: Easy (Sectors 1-5) — Calibration & Thruster Training
  { sector: 1, name: 'Asteroid Outskirts', targetScore: 3000, speedMultiplier: 1.00, spawnRate: 0.028, description: 'Calibrate thrusters and dodge scout debris' },
  { sector: 2, name: 'The Kuiper Belt', targetScore: 6500, speedMultiplier: 1.10, spawnRate: 0.031, description: 'Navigating outer solar debris fields' },
  { sector: 3, name: 'Solar Flare Corridor', targetScore: 10500, speedMultiplier: 1.20, spawnRate: 0.034, description: 'Thermal particle stream and glowing crystals' },
  { sector: 4, name: 'Nebula Storm Cluster', targetScore: 15000, speedMultiplier: 1.30, spawnRate: 0.037, description: 'Dense ionized cloud with drifting rock fragments' },
  { sector: 5, name: 'Deep Core Horizon', targetScore: 20000, speedMultiplier: 1.40, spawnRate: 0.040, description: 'Outer barrier transition to deep interstellar void' },
];

// Curated astronomical zone names across the 4 difficulty tiers
const TIER_2_NAMES = [
  'Pulsar Gamma Alley',
  'Orion Dark Rift',
  'Kepler Debris Ring',
  'Centauri Ion Stream',
  'Magnetar Vortex',
  'Vega Dust Shoals',
  'Helix Radiation Gate',
  'Perseus Nova Trench',
  'Cygnus Particle Veil',
  'Taurus Plasma Breach',
];

const TIER_3_NAMES = [
  'Supernova Shockwave',
  'Chrono-Warp Anomaly',
  'Dark Matter Chasm',
  'Quasar Flare Expanse',
  'Singularity Event Margin',
  'Hyper-Cosmic Abyss',
  'Graviton Shear Rift',
  'Antimatter Cascade',
  'Accretion Disk Fringe',
  'Void Phantom Corridor',
];

const TIER_4_NAMES = [
  'Omega Singularity Core',
  'Chronos Collapse Trench',
  'Primordial Chaos Verge',
  'Entropy Null Horizon',
  'Ragnarok Hyper-Corridor',
  'Dark Singularity Heart',
  'Hyperspace Warp Rift',
  'Quantum Void Abyss',
  'Dimensional Boundary',
  'Galactic Omega Apex',
];

/**
 * Procedural Sector Generator conforming to the 35-sector 4-tier campaign:
 * - Tier 1: Sectors 1-5 (Easy, speed 1.00x - 1.40x, spawn 0.028 - 0.040)
 * - Tier 2: Sectors 6-15 (Medium, speed 1.45x - 2.10x, spawn 0.042 - 0.065)
 * - Tier 3: Sectors 16-25 (Hard, speed 2.15x - 2.85x, spawn 0.068 - 0.095)
 * - Tier 4: Sectors 26-35 (Extreme, speed 2.90x - 3.50x, spawn 0.100 - 0.135)
 */
export function generateProceduralSector(sectorNumber: number): SectorConfig {
  if (sectorNumber <= SECTORS.length && sectorNumber >= 1) {
    return SECTORS[sectorNumber - 1]!;
  }

  let name = `Void Sector ${sectorNumber}`;
  let speedMultiplier = 1.0;
  let spawnRate = 0.03;
  let targetScore = 20000;
  let tierLabel = 'Medium';

  if (sectorNumber <= 15) {
    // Tier 2: Medium (Sectors 6-15)
    tierLabel = 'Medium';
    const idx = (sectorNumber - 6) % TIER_2_NAMES.length;
    name = TIER_2_NAMES[idx] ?? `Interstellar Rift ${sectorNumber}`;
    const t = (sectorNumber - 5) / 10; // 0.1 to 1.0
    speedMultiplier = 1.40 + t * 0.70; // 1.47x to 2.10x
    spawnRate = 0.040 + t * 0.025; // 0.042 to 0.065
    // Target scores scale from 26k to 95k
    targetScore = 20000;
    for (let s = 6; s <= sectorNumber; s++) {
      targetScore += 5500 + (s - 5) * 400;
    }
  } else if (sectorNumber <= 25) {
    // Tier 3: Hard (Sectors 16-25)
    tierLabel = 'Hard';
    const idx = (sectorNumber - 16) % TIER_3_NAMES.length;
    name = TIER_3_NAMES[idx] ?? `High-Energy Breach ${sectorNumber}`;
    const t = (sectorNumber - 15) / 10; // 0.1 to 1.0
    speedMultiplier = 2.10 + t * 0.75; // 2.17x to 2.85x
    spawnRate = 0.065 + t * 0.030; // 0.068 to 0.095
    // Target scores scale from 105k to 215k
    targetScore = 95000;
    for (let s = 16; s <= sectorNumber; s++) {
      targetScore += 9500 + (s - 15) * 500;
    }
  } else {
    // Tier 4: Extreme / Nightmare (Sectors 26-35+)
    tierLabel = 'Extreme';
    const idx = (sectorNumber - 26) % TIER_4_NAMES.length;
    const cycle = Math.floor((sectorNumber - 26) / TIER_4_NAMES.length);
    const baseName = TIER_4_NAMES[idx] ?? `Omega Singularity ${sectorNumber}`;
    name = cycle > 0 ? `${baseName} (Tier ${cycle + 1})` : baseName;
    const t = Math.min(1.0, (sectorNumber - 25) / 10); // 0.1 to 1.0
    speedMultiplier = Math.min(3.50, 2.85 + t * 0.65); // 2.91x to 3.50x
    spawnRate = Math.min(0.135, 0.095 + t * 0.040); // 0.099 to 0.135
    // Target scores scale past 215k up to ~385k at S35
    targetScore = 215000;
    for (let s = 26; s <= sectorNumber; s++) {
      targetScore += 14000 + (s - 25) * 600;
    }
  }

  return {
    sector: sectorNumber,
    name,
    targetScore: Math.round(targetScore),
    speedMultiplier: Math.round(speedMultiplier * 100) / 100,
    spawnRate: Math.round(spawnRate * 1000) / 1000,
    description: `Sector ${sectorNumber} [${tierLabel}]: Velocity ×${speedMultiplier.toFixed(2)}, Hazard Density ×${(spawnRate / 0.028).toFixed(1)}`,
  };
}

export interface CosmicConfig {
  seed: number;
  difficulty: CosmicDifficulty;
  arenaWidth: number;
  arenaHeight: number;
  maxLives: number;
  totalSectors?: number;
}

export interface Ship {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  shieldActive: boolean;
  shieldEnergy: number;
  maxShieldEnergy: number;
  invincibleTimer: number;
}

export interface Asteroid {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  rotationSpeed: number;
  shapePoints: number[];
}

export interface EnergyCrystal {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
  hue: number;
}

export interface CosmicParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface CosmicState {
  phase: CosmicPhase;
  tickCount: number;
  elapsedSeconds: number;
  score: number;
  highScore: number;
  currentSector: number; // 1 to 5
  totalSectors: number;
  sectorScoreStart: number;
  crystalsCollected: number;
  comboMultiplier: number;
  comboTimer: number;
  lives: number;
  isGameOver: boolean;
  isVictory: boolean;
  ship: Ship;
  asteroids: Asteroid[];
  crystals: EnergyCrystal[];
  particles: CosmicParticle[];
  nearMissCount: number;
  events: CosmicGameEvent[];
}

export type CosmicGameEventType =
  | 'CRYSTAL_COLLECTED'
  | 'SHIELD_DEFLECT'
  | 'SHIP_HIT'
  | 'NEAR_MISS'
  | 'SECTOR_CLEARED'
  | 'GAME_OVER'
  | 'VICTORY';

export interface CosmicGameEvent {
  type: CosmicGameEventType;
  x?: number;
  y?: number;
  scoreGained?: number;
  message?: string;
  sector?: number;
}

export type CosmicCommand =
  | { type: 'START_GAME'; difficulty?: CosmicDifficulty }
  | { type: 'NEXT_SECTOR' }
  | { type: 'MOVE_TARGET'; targetX: number; targetY?: number }
  | { type: 'MOVE_DELTA'; dx: number; dy: number }
  | { type: 'TRIGGER_SHIELD'; active: boolean }
  | { type: 'TICK'; dt: number }
  | { type: 'RESET'; seed?: number };
