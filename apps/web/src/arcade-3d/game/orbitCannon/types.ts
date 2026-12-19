export type OrbitMode = 'campaign' | 'daily' | 'endless';
export type OrbitPhase = 'ready' | 'playing' | 'settling' | 'victory' | 'defeat';
export type OrbitCameraPreset = 'hero' | 'high' | 'low';

export type BlockKind = 'target' | 'stone' | 'core';
export type ProjectileKind = 'cannonball' | 'laser';

export type BlockPaletteKey = 'cyan' | 'amber' | 'magenta' | 'emerald' | 'violet';

export const BLOCK_COLORS: Record<BlockPaletteKey, number> = {
  cyan: 0x00e5ff,
  amber: 0xffb020,
  magenta: 0xf43f8e,
  emerald: 0x10e898,
  violet: 0x9b6dff,
};

export const BLOCK_HEX_STR: Record<BlockPaletteKey, string> = {
  cyan: '#00e5ff',
  amber: '#ffb020',
  magenta: '#f43f8e',
  emerald: '#10e898',
  violet: '#9b6dff',
};

export interface RingLayerSpec {
  /** Number of arc-segment blocks around the ring */
  count: number;
  /** Ring centerline radius from tower axis */
  radius: number;
  /** Block height (Y thickness) */
  height: number;
  /** Radial thickness (depth of block) */
  depth: number;
  /** Optional angular offset in radians */
  angleOffset?: number;
  /** Optional gap fraction (0.04–0.2) between adjacent blocks */
  gapRatio?: number;
  /**
   * Pattern of block types around the ring (wraps via modulo):
   * 'T' = colored target, 'S' = stone shield, 'C' = plasma core, '.' = empty gap
   */
  pattern: string;
  /** Color palette key(s) for target blocks on this ring */
  colors: BlockPaletteKey[];
}

export interface OrbitTowerStage {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  tip: string;
  ammo: number;
  parAmmo: number; // Unused ammo >= ammo - parAmmo earns 3 stars
  pedestalRadius: number;
  /** Base rotation speed in rad/s */
  rotationSpeed: number;
  /** Optional sinusoidal speed modulation amplitude */
  rotationPulseAmp?: number;
  rotationPulseFreq?: number;
  /** Optional reverse direction oscillation */
  oscillateReverse?: boolean;
  rings: RingLayerSpec[];
}

export interface BlockState {
  id: number;
  kind: BlockKind;
  colorKey: BlockPaletteKey;
  colorHex: number;
  // World position
  x: number;
  y: number;
  z: number;
  // Linear velocity
  vx: number;
  vy: number;
  vz: number;
  // Orientation quaternion
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  // Angular velocity
  wx: number;
  wy: number;
  wz: number;
  // Half extents in local block frame (hx = tangential half-width, hy = half-height, hz = radial half-depth)
  hx: number;
  hy: number;
  hz: number;
  mass: number;
  /** Local cylindrical anchor while settled on rotating pedestal */
  settled: boolean;
  localRadius: number;
  localAngle: number;
  layerIndex: number;
  /** Hit flash timer (seconds) for impact highlight */
  hitFlash: number;
  /** Stone crack / damage level (0..1) */
  damage: number;
  /** Whether already fallen into water/void or shattered */
  cleared: boolean;
  shattered: boolean;
  /** Which shot ID last hit/pushed this block for combo attribution */
  lastShotId: number;
}

export interface ProjectileState {
  id: number;
  shotId: number;
  kind: ProjectileKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  charge: number; // 0..1
  overcharged?: boolean;
  age: number;
  maxAge: number;
  alive: boolean;
  bounces: number;
  pierceRemaining: number;
  hitBlockIds: Set<number>;
  /** Trail positions (flattened x,y,z history) */
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface WaterRipple {
  id: number;
  x: number;
  z: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  colorHex: number;
}

export interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  age: number;
  maxAge: number;
  colorHex: number;
  kind: 'spark' | 'shard' | 'splash' | 'laser' | 'confetti';
  gravity: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  x: number; // World X
  y: number; // World Y
  z: number; // World Z
  age: number;
  maxAge: number;
  scale: number;
}

export interface LaserBeamEffect {
  id: number;
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ey: number;
  ez: number;
  age: number;
  maxAge: number;
  overcharged?: boolean;
}

export type OutcomeCameraVariant =
  | 'orbit_crane'
  | 'splash_sweep'
  | 'spiral_hero'
  | 'defeat_pullback'
  | 'defeat_drift';

export interface OutcomeCinematic {
  kind: 'victory' | 'defeat';
  variant: OutcomeCameraVariant;
  elapsed: number;
  focusX: number;
  focusY: number;
  focusZ: number;
}

export interface ShotComboSummary {
  shotId: number;
  drops: number;
  points: number;
  stonePierced: number;
}

export interface OrbitHudSnapshot {
  phase: OrbitPhase;
  mode: OrbitMode;
  stageIndex: number;
  stageId: string;
  stageName: string;
  stageSubtitle: string;
  stageTip: string;
  endlessWave: number;
  score: number;
  bestScore: number;
  stageScore: number;
  ammo: number;
  maxAmmo: number;
  targetsRemaining: number;
  targetsTotal: number;
  stonesRemaining: number;
  stonesPierced: number;
  isCharging: boolean;
  chargeRatio: number; // 0..1
  laserReady: boolean;
  perfectCharge: boolean;
  activeCombo: number;
  bestShotCombo: number;
  cleanSweepBonus: number;
  starsEarned: number;
  settlingTimer: number;
  rotationSpeed: number;
  outcomeCinematic: OutcomeCinematic | null;
}

export interface OrbitRenderSnapshot {
  phase: OrbitPhase;
  pedestalAngle: number;
  pedestalRadius: number;
  towerHeight: number;
  cannonPos: { x: number; y: number; z: number };
  aimTarget: { x: number; y: number; z: number };
  aimYaw: number;
  aimPitch: number;
  recoil: number; // 0..1
  muzzleFlash: number; // 0..1
  isCharging: boolean;
  chargeRatio: number; // 0..1
  laserReady: boolean;
  perfectCharge: boolean;
  screenShake: number;
  blocks: BlockState[];
  projectiles: ProjectileState[];
  ripples: WaterRipple[];
  particles: ParticleState[];
  laserBeams: LaserBeamEffect[];
  callouts: FloatingCallout[];
  outcomeCinematic: OutcomeCinematic | null;
  time: number;
}

export interface OrbitSaveProfile {
  bestScore: number;
  bestEndlessWave: number;
  bestShotCombo: number;
  unlockedStage: number; // 0-based highest unlocked index
  starsByStage: Record<string, number>;
  dailyBestDate: string;
  dailyBestScore: number;
}
