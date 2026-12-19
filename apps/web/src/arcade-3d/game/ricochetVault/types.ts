export const VAULT_W = 1280;
export const VAULT_H = 720;
export const VAULT_WALL = 28;
export const FLOOR_Y = VAULT_H - VAULT_WALL;
export const CEIL_Y = VAULT_WALL;
export const LEFT_X = VAULT_WALL;
export const RIGHT_X = VAULT_W - VAULT_WALL;

export const BALLS_PER_STAGE = 3;

export type VaultMode = 'campaign' | 'daily' | 'endless';
export type VaultPhase = 'aiming' | 'flying' | 'settling' | 'victory' | 'defeat';

export type BumperAccent = 'cyan' | 'amber' | 'magenta' | 'emerald';
export type PieceKind = 'glass' | 'crystal' | 'target';

export interface GrowthTierSpec {
  tier: number;
  label: string;
  radius: number;
  mass: number;
  coreColor: string;
  glowColor: string;
  ringColor: string;
}

/**
 * Every wall/bumper bounce doubles mass (1x -> 2x -> 4x -> 8x Wrecking Ball)
 * and dramatically scales the ball diameter from tiny marble to giant wrecking ball.
 */
export const BALL_GROWTH_TIERS: GrowthTierSpec[] = [
  {
    tier: 0,
    label: '1× Marble',
    radius: 12,
    mass: 1,
    coreColor: '#b8f9ff',
    glowColor: '#00e5ff',
    ringColor: '#38bdf8',
  },
  {
    tier: 1,
    label: '2× Heavy',
    radius: 21,
    mass: 2,
    coreColor: '#fef08a',
    glowColor: '#f59e0b',
    ringColor: '#fbbf24',
  },
  {
    tier: 2,
    label: '4× Crusher',
    radius: 32,
    mass: 4,
    coreColor: '#fbcfe8',
    glowColor: '#f43f8e',
    ringColor: '#fb7185',
  },
  {
    tier: 3,
    label: '8× WRECKING BALL',
    radius: 46,
    mass: 8,
    coreColor: '#ffffff',
    glowColor: '#00f0ff',
    ringColor: '#ff9d2e',
  },
];

export interface SteelWallSpec {
  /** Center X */
  x: number;
  /** Center Y */
  y: number;
  w: number;
  h: number;
  /** Rotation angle in radians */
  angle?: number;
}

export interface AngledBumperSpec {
  /** Center X */
  x: number;
  /** Center Y */
  y: number;
  length: number;
  thickness?: number;
  /** Rotation angle in radians */
  angle: number;
  accent?: BumperAccent;
  /** Extra spring boost multiplier (default 1.06) */
  boost?: number;
}

export interface StackPieceSpec {
  kind: PieceKind;
  /** Center X */
  x: number;
  /** Center Y */
  y: number;
  w: number;
  h: number;
  /** Optional override HP */
  hp?: number;
}

export interface VaultStageSpec {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  tip: string;
  launcher: { x: number; y: number };
  /** Kinetic damage thresholds for [1-star, 2-star, 3-star] */
  starThresholds: [number, number, number];
  steelWalls: SteelWallSpec[];
  bumpers: AngledBumperSpec[];
  pieces: StackPieceSpec[];
}

export interface BumperRuntime extends AngledBumperSpec {
  id: number;
  thickness: number;
  accent: BumperAccent;
  boost: number;
  hitFlash: number;
}

export interface SteelWallRuntime extends SteelWallSpec {
  id: number;
  angle: number;
  hitFlash: number;
}

export interface StackPieceRuntime {
  id: number;
  kind: PieceKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  hp: number;
  maxHp: number;
  mass: number;
  settled: boolean;
  hitFlash: number;
  destroyed: boolean;
}

export interface VaultBallRuntime {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  visualRadius: number;
  mass: number;
  bounceCount: number;
  growthTier: number; // 0..3
  active: boolean;
  age: number;
  stillTime: number;
  lastWallBounceTime: number;
  spin: number;
  growthFlash: number;
  trail: Array<{ x: number; y: number; r: number; tier: number }>;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  age: number;
  maxAge: number;
  lineWidth: number;
}

export interface GlassShardFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  vAngle: number;
  color: string;
  age: number;
  maxAge: number;
  kind: 'glass' | 'spark' | 'target' | 'confetti';
}

export interface VaultCalloutFx {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  x: number;
  y: number;
  age: number;
  maxAge: number;
  scale: number;
}

export interface TrajectoryPreview {
  points: Array<{ x: number; y: number; tier: number }>;
  bounces: Array<{ x: number; y: number; tier: number; radius: number }>;
}

export interface VaultHudSnapshot {
  phase: VaultPhase;
  mode: VaultMode;
  stageIndex: number;
  stageId: string;
  stageName: string;
  stageSubtitle: string;
  stageTip: string;
  endlessWave: number;
  ballsLeft: number;
  maxBalls: number;
  targetsRemaining: number;
  targetsTotal: number;
  glassRemaining: number;
  glassTotal: number;
  kineticDamage: number;
  totalRunDamage: number;
  bestDamage: number;
  starThresholds: [number, number, number];
  liveStars: number;
  starsEarned: number;
  currentTier: number;
  currentBounces: number;
  maxTierReached: number;
  isAimingDrag: boolean;
  aimPower: number; // 0..1
  canSkipRoll: boolean;
}

export interface VaultRenderSnapshot {
  phase: VaultPhase;
  launcher: { x: number; y: number };
  aimAngle: number;
  aimPower: number;
  isAimingDrag: boolean;
  trajectory: TrajectoryPreview | null;
  steelWalls: SteelWallRuntime[];
  bumpers: BumperRuntime[];
  pieces: StackPieceRuntime[];
  ball: VaultBallRuntime | null;
  shockwaves: ShockwaveFx[];
  shards: GlassShardFx[];
  callouts: VaultCalloutFx[];
  screenShake: number;
  hitStop: number;
  outcomeElapsed: number;
  time: number;
}

export interface VaultSaveProfile {
  bestScore: number;
  bestSingleVaultDamage: number;
  bestEndlessWave: number;
  unlockedStage: number;
  starsByStage: Record<string, number>;
  dailyBestDate: string;
  dailyBestScore: number;
}
