export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 636;
export const SLING_X = 212;
export const SLING_Y = 516;
export const MAX_PULL = 132;

export type ElementMode = 'campaign' | 'daily' | 'endless';
export type ElementPhase = 'aiming' | 'active' | 'victory' | 'defeat';

export type OrbElement = 'fire' | 'ice' | 'magnet';

export type BlockMaterial =
  | 'wood'
  | 'glass'
  | 'ice'
  | 'metal'
  | 'tnt'
  | 'stone'
  | 'target';

export type ChainStepKind =
  | 'FIRE_IGNITE'
  | 'WOOD_BURN'
  | 'ICE_SHATTER'
  | 'MAGNET_IMPLODE'
  | 'THERMAL_SHOCK'
  | 'TNT_BLAST'
  | 'FALLING_STONE'
  | 'COLLAPSE_CRUSH'
  | 'CORE_SMASH';

export interface ChainStepEvent {
  kind: ChainStepKind;
  label: string;
  accent: string;
  timestamp: number;
}

export interface OrbSpec {
  id: OrbElement;
  name: string;
  shortName: string;
  hotkey: string;
  hint: string;
  color: string;
  glow: string;
  radius: number;
  mass: number;
}

export const ORB_SPECS: Record<OrbElement, OrbSpec> = {
  fire: {
    id: 'fire',
    name: 'Fireball',
    shortName: 'Fire',
    hotkey: '1',
    hint: 'Ignites wood supports & detonates TNT',
    color: '#ff6b1a',
    glow: '#ffb703',
    radius: 17,
    mass: 1.15,
  },
  ice: {
    id: 'ice',
    name: 'Cryo Orb',
    shortName: 'Ice',
    hotkey: '2',
    hint: 'Freezes & shatters brittle glass + ice',
    color: '#38bdf8',
    glow: '#7dd3fc',
    radius: 17,
    mass: 1.05,
  },
  magnet: {
    id: 'magnet',
    name: 'Magnet Orb',
    shortName: 'Magnet',
    hotkey: '3',
    hint: 'Pulls metal girders inward to implode towers',
    color: '#a855f7',
    glow: '#22d3ee',
    radius: 18,
    mass: 1.35,
  },
};

export interface BlockBlueprint {
  x: number;
  y: number;
  w: number;
  h: number;
  material: BlockMaterial;
  angle?: number;
}

export interface ElementStageSpec {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  hint: string;
  recommendedOrder: OrbElement[];
  ammo: number;
  starThresholds: [number, number, number];
  blocks: BlockBlueprint[];
}

export interface BlockRuntime {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  material: BlockMaterial;
  hp: number;
  maxHp: number;
  mass: number;
  awake: boolean;
  destroyed: boolean;
  /** Fire burning state */
  burning: boolean;
  burnTimer: number;
  burnSpreadCooldown: number;
  /** Superheated timer on stone/metal (enables Fire+Ice Thermal Shock!) */
  heatedTimer: number;
  /** Cryo frozen brittle state */
  frozen: boolean;
  freezeTimer: number;
  /** Magnet pull highlight */
  magnetized: number;
  /** TNT armed fuse countdown */
  fuseTimer: number;
  /** Visual hit flash */
  hitFlash: number;
  /** Tracks whether this block has fallen enough to count as a falling-stone/collapse event */
  initialY: number;
  fellDistance: number;
  causedByShotId: number;
}

export interface ProjectileRuntime {
  id: number;
  shotId: number;
  element: OrbElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  age: number;
  active: boolean;
  /** Whether elemental payload already triggered */
  triggered: boolean;
  /** Magnet vortex anchor state */
  magnetActive: boolean;
  magnetTimer: number;
  magnetMaxTime: number;
  /** Trail points */
  trail: Array<{ x: number; y: number }>;
  feverShot: boolean;
}

export interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  angVel: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'shard' | 'ember' | 'smoke' | 'spark' | 'frost';
  gravityScale: number;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
  kind: 'fire' | 'ice' | 'magnet' | 'tnt' | 'fever';
}

export interface MagnetTetherFx {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  intensity: number;
}

export interface FloatingCalloutFx {
  id: number;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface AimPreview {
  active: boolean;
  pullX: number;
  pullY: number;
  power: number;
  points: Array<{ x: number; y: number }>;
}

export interface ElementHudSnapshot {
  mode: ElementMode;
  phase: ElementPhase;
  stageId: string;
  stageIndex: number;
  stageCount: number;
  stageName: string;
  stageSubtitle: string;
  stageHint: string;
  selectedElement: OrbElement;
  ammoLeft: number;
  ammoTotal: number;
  score: number;
  bestScore: number;
  starsEarned: number;
  starThresholds: [number, number, number];
  coresRemaining: number;
  coresTotal: number;
  destructionPct: number;
  /** Live chain reaction sequence for the current cascade */
  chainSteps: ChainStepEvent[];
  maxChainThisStage: number;
  /** Fever mode rapid-fire status */
  feverActive: boolean;
  feverTimeLeft: number;
  feverDuration: number;
  feverTriggers: number;
  /** Whether an untriggered elemental orb is flying so player can trigger its mid-air burst */
  canTriggerMagnetMidair: boolean;
  midairAbilityOrb: OrbElement | null;
  activeProjectileCount: number;
  endlessWave: number;
  muted: boolean;
  outcomeBanner: string;
}

export interface ElementRenderSnapshot {
  stageName: string;
  phase: ElementPhase;
  selectedElement: OrbElement;
  ammoLeft: number;
  aim: AimPreview;
  blocks: BlockRuntime[];
  projectiles: ProjectileRuntime[];
  particles: ParticleFx[];
  shockwaves: ShockwaveFx[];
  tethers: MagnetTetherFx[];
  callouts: FloatingCalloutFx[];
  feverActive: boolean;
  feverTimeLeft: number;
  feverDuration: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
  time: number;
}

export interface ElementSaveProfile {
  unlockedStage: number;
  starsByStage: Record<string, number>;
  bestScoreByStage: Record<string, number>;
  bestOverallScore: number;
  bestEndlessWave: number;
  maxChainEver: number;
  dailyCompletedDate: string;
  dailyBestScore: number;
}
