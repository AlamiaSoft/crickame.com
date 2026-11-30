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
  { sector: 1, name: 'Asteroid Outskirts', targetScore: 4000, speedMultiplier: 1.0, spawnRate: 0.032, description: 'Calibrate thrusters and dodge scout debris' },
  { sector: 2, name: 'The Kuiper Belt', targetScore: 9500, speedMultiplier: 1.25, spawnRate: 0.044, description: 'Navigating dense tumbling asteroid fields' },
  { sector: 3, name: 'Solar Flare Corridor', targetScore: 16500, speedMultiplier: 1.55, spawnRate: 0.056, description: 'High-velocity debris and magnetic crystals' },
  { sector: 4, name: 'Nebula Storm Cluster', targetScore: 25000, speedMultiplier: 1.85, spawnRate: 0.070, description: 'Extreme collision density and turbulent void' },
  { sector: 5, name: 'Deep Core Event Horizon', targetScore: 35000, speedMultiplier: 2.20, spawnRate: 0.085, description: 'Final hyperspace acceleration to safety' },
];

/**
 * Procedural Sector Generator for dynamic, infinite or extended sector campaigns.
 * Generates custom sector names, escalating hazard speeds, spawn rates, and progressive target scores.
 */
export function generateProceduralSector(sectorNumber: number): SectorConfig {
  if (sectorNumber <= SECTORS.length && sectorNumber >= 1) {
    return SECTORS[sectorNumber - 1]!;
  }

  const proceduralZones = [
    'Pulsar Gamma Alley',
    'Orion Dark Rift',
    'Supernova Shockwave',
    'Singularity Event Margin',
    'Hyper-Cosmic Void',
    'Chrono-Warp Anomaly',
    'Dark Matter Chasm',
    'Quasar Flare Expanse',
  ];

  const nameIndex = (sectorNumber - 6) % proceduralZones.length;
  const cycle = Math.floor((sectorNumber - 6) / proceduralZones.length) + 1;
  const zoneName = proceduralZones[nameIndex] ?? 'Deep Void';
  const name = cycle > 1 ? `${zoneName} Tier ${cycle}` : zoneName;

  // Progressive target score curve: base 35k at sector 5, then +10k + (sector - 5) * 2.5k per stage
  let targetScore = 35000;
  for (let s = 6; s <= sectorNumber; s++) {
    targetScore += 10000 + (s - 5) * 2500;
  }

  const speedMultiplier = Math.min(3.2, 2.2 + (sectorNumber - 5) * 0.15);
  const spawnRate = Math.min(0.12, 0.085 + (sectorNumber - 5) * 0.007);

  return {
    sector: sectorNumber,
    name,
    targetScore,
    speedMultiplier,
    spawnRate,
    description: `Procedural Sector ${sectorNumber}: Velocity ×${speedMultiplier.toFixed(2)}, Hazard Density ×${(spawnRate / 0.032).toFixed(1)}`,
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
