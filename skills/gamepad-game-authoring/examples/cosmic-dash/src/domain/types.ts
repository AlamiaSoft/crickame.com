export type CosmicDifficulty = 'easy' | 'medium' | 'hard';

export interface CosmicConfig {
  seed: number;
  difficulty: CosmicDifficulty;
  arenaWidth: number;
  arenaHeight: number;
  maxLives: number;
  targetScore: number;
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
  shapePoints: number[]; // Radial offsets for rugged polygonal asteroid outline
}

export interface EnergyCrystal {
  id: number;
  x: number;
  y: number;
  vy: number;
  radius: number;
  hue: number;
}

export interface Particle {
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
  tickCount: number;
  elapsedSeconds: number;
  score: number;
  crystalsCollected: number;
  comboMultiplier: number;
  comboTimer: number;
  lives: number;
  isGameOver: boolean;
  isVictory: boolean;
  ship: Ship;
  asteroids: Asteroid[];
  crystals: EnergyCrystal[];
  particles: Particle[];
  nearMissCount: number;
  events: CosmicGameEvent[];
}

export type CosmicGameEventType =
  | 'CRYSTAL_COLLECTED'
  | 'SHIELD_DEFLECT'
  | 'SHIP_HIT'
  | 'NEAR_MISS'
  | 'GAME_OVER'
  | 'VICTORY';

export interface CosmicGameEvent {
  type: CosmicGameEventType;
  x?: number;
  y?: number;
  scoreGained?: number;
  message?: string;
}

export type CosmicCommand =
  | { type: 'MOVE_TARGET'; targetX: number; targetY?: number }
  | { type: 'MOVE_DELTA'; dx: number; dy: number }
  | { type: 'TRIGGER_SHIELD'; active: boolean }
  | { type: 'TICK'; dt: number }
  | { type: 'RESET'; seed?: number };
