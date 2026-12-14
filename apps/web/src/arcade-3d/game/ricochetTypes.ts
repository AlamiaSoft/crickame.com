export type HeistMode = 'CAMPAIGN' | 'DAILY';

export type HeistPhase = 'TITLE' | 'AIMING' | 'IN_FLIGHT' | 'VAULT_CLEAR' | 'VAULT_FAILED';

export type DifficultyMode = 'STANDARD' | 'CHILL';

export type VaultWorldTheme =
  | 'MUSEUM'
  | 'PINBALL'
  | 'PRISM_LAB'
  | 'PENTHOUSE'
  | 'CRYSTAL_CITADEL'
  | 'OBSIDIAN_SANCTUM';

export type PuckSkinId =
  | 'PIP'
  | 'GOLDEN_CUE'
  | 'DISCO'
  | 'COMET_CAT'
  | 'STAR_NINJA'
  | 'RAINBOW';

export interface PuckSkinMeta {
  id: PuckSkinId;
  name: string;
  tagline: string;
  starsRequired: number;
  bodyColor: string;
  accentColor: string;
  trailColors: string[];
}

export interface Vec2 {
  x: number;
  y: number;
}

export type WallKind = 'STEEL' | 'MIRROR' | 'GLASS' | 'LASER_GATE';

export interface VaultWall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: WallKind;
  broken?: boolean;
  /** For LASER_GATE walls, matches the switchId that disables them */
  gateId?: string;
  active?: boolean;
  flash?: number;
}

export interface VaultSwitch {
  id: string;
  x: number;
  y: number;
  r: number;
  gateId: string;
  triggered: boolean;
  pulse: number;
}

export interface VaultPortal {
  id: string;
  x: number;
  y: number;
  r: number;
  pairId: string;
  color: string;
  cooldown: number;
}

/** Springy pinball bumper — deflects & boosts without spending a bounce */
export interface VaultBumper {
  id: string;
  x: number;
  y: number;
  r: number;
  color: string;
  pulse: number;
}

/** Crystal prism — splits 1 puck into twin pucks flying at +/- 18 degrees */
export interface VaultSplitter {
  id: string;
  x: number;
  y: number;
  r: number;
  used: boolean;
  pulse: number;
}

/** Gravity / magnet orb — smoothly curves passing pucks around corners */
export interface VaultMagnet {
  id: string;
  x: number;
  y: number;
  r: number;
  pullRadius: number;
  strength: number;
  pulse: number;
}

export interface VaultTarget {
  id: string;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  kind: 'SENTINEL' | 'CORE';
  alive: boolean;
  patrolAxis?: 'X' | 'Y';
  patrolRange?: number;
  patrolSpeed?: number;
  patrolPhase?: number;
  hitFlash?: number;
}

export interface VaultGem {
  id: string;
  x: number;
  y: number;
  r: number;
  collected: boolean;
}

export interface VaultDefinition {
  index: number;
  name: string;
  subtitle: string;
  seedLabel: string;
  worldTheme: VaultWorldTheme;
  /** Virtual coordinate space is always 960 x 600 for crisp scaling on any screen */
  width: number;
  height: number;
  launcher: Vec2;
  maxPucks: number;
  maxBounces: number;
  walls: VaultWall[];
  switches: VaultSwitch[];
  portals: VaultPortal[];
  bumpers: VaultBumper[];
  splitters: VaultSplitter[];
  magnets: VaultMagnet[];
  targets: VaultTarget[];
  gems: VaultGem[];
}

export interface PuckState {
  id: number;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  bouncesLeft: number;
  bouncesUsed: number;
  killsThisShot: number;
  glassBrokenThisShot: number;
  portalJumpsThisShot: number;
  bumperHitsThisShot: number;
  magnetCurvedThisShot: boolean;
  fromSplitter: boolean;
  trail: { x: number; y: number; color: string }[];
  portalCooldown: number;
  bumperCooldown: number;
  magnetDwell: number;
}

export interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  life: number;
  decay: number;
  shape: 'TRI' | 'DOT' | 'LINE' | 'STAR' | 'CONFETTI';
}

export interface ShockwaveRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lineWidth: number;
  life: number;
}

export interface CalloutPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  scale?: number;
}

export interface RicochetPlayerProfile {
  bestScore: number;
  starsByVault: Record<number, number>;
  dailyStreak: number;
  lastDailyDate: string | null;
  selectedSkin: PuckSkinId;
  difficulty: DifficultyMode;
}
