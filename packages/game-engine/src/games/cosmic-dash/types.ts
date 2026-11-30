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
  { sector: 1, name: 'Asteroid Outskirts', targetScore: 2000, speedMultiplier: 1.0, spawnRate: 0.03, description: 'Calibrate thrusters and dodge scout debris' },
  { sector: 2, name: 'The Kuiper Belt', targetScore: 5000, speedMultiplier: 1.25, spawnRate: 0.042, description: 'Navigating dense tumbling asteroid fields' },
  { sector: 3, name: 'Solar Flare Corridor', targetScore: 9000, speedMultiplier: 1.55, spawnRate: 0.054, description: 'High-velocity debris and magnetic crystals' },
  { sector: 4, name: 'Nebula Storm Cluster', targetScore: 14000, speedMultiplier: 1.85, spawnRate: 0.068, description: 'Extreme collision density and turbulent void' },
  { sector: 5, name: 'Deep Core Event Horizon', targetScore: 20000, speedMultiplier: 2.25, spawnRate: 0.085, description: 'Final hyperspace acceleration to safety' },
];

export interface CosmicConfig {
  seed: number;
  difficulty: CosmicDifficulty;
  arenaWidth: number;
  arenaHeight: number;
  maxLives: number;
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
