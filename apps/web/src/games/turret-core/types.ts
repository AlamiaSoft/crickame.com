import type { BonusModeSnapshot } from '../arcade-pack/bonusMode';

export type TurretWorldId = string;

export type TurretPhase =
  | 'CAMPAIGN_HUB'
  | 'PLAYING'
  | 'PAUSED'
  | 'REVIVE_OFFER'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export type WeaponBuff = 'standard' | 'spread' | 'frost' | 'rail';

export type RankGrade = 'C' | 'B' | 'A' | 'S' | 'S+';

export type TargetBehavior =
  | 'flock'
  | 'parabolic'
  | 'dive'
  | 'bomber'
  | 'armored'
  | 'golden'
  | 'civilian'
  | 'splitter'
  | 'splitter_child'
  | 'zigzag';

export type FormationKind =
  | 'v_flock'
  | 'parabolic_arc'
  | 'bomber_escort'
  | 'dive_squad'
  | 'armored_pair'
  | 'civilian_mix'
  | 'golden_streak'
  | 'meteor_shower'
  | 'zigzag_patrol'
  | 'hazard_spawn'
  | 'crate_drop';

export interface EncounterBeat {
  atSec: number;
  formation: FormationKind;
  count?: number;
  dir?: 1 | -1;
}

export interface BossBlueprint {
  name: string;
  subtitle: string;
  kind: 'dreadnought' | 'mothership';
  partNames: string[];
  partHp: number;
  attackIntervalSec: number;
}

export interface StageDynamics {
  mutatorName: string;
  enemySpeedMult?: number;
  enemyFireRateMult?: number;
  gravityMult?: number;
  startingWeapon?: WeaponBuff;
  shieldLimit?: number;
  paletteTint?: string;
}

export interface StageDefinition {
  id: number;
  chapter?: number;
  biomeTag?: string;
  name: string;
  subtitle: string;
  objectiveLabel: string;
  durationSec: number;
  quotaTargets?: number;
  isBossStage?: boolean;
  boss?: BossBlueprint;
  windStrength?: number;
  dynamics?: StageDynamics;
  baseCoins: number;
  beats: EncounterBeat[];
}

export interface WorkshopLevels {
  radiusLv: number; // 0..4
  ammoLv: number; // 0..4
  reloadLv: number; // 0..4
  feverLv: number; // 0..4
}

export interface WorkshopUpgradeMeta {
  key: keyof WorkshopLevels;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  perLevelLabel: string;
}

export interface TurretSpawnHelpers {
  spawnTarget: (
    behavior: TargetBehavior,
    x: number,
    y: number,
    dir: 1 | -1,
    depth: number
  ) => TurretTarget;
  spawnHazard: (kind: InteractiveHazard['kind'], x: number, y: number, vx: number) => void;
  spawnCrate: (buff: Exclude<WeaponBuff, 'standard'>, x: number) => void;
  width: number;
  height: number;
  gravityMult: number;
  speedMult: number;
}

export interface TurretWorldRules {
  defaultFormation: FormationKind;
  escortBehavior: TargetBehavior;
  hazardKind: InteractiveHazard['kind'];
  particleKind: TurretParticle['kind'];
  particleColor: string;
  blastPalette: {
    outer: string;
    inner: string;
    feverOuter: string;
    feverInner: string;
    chainOuter: string;
    chainInner: string;
  };
  skyPropSpec: {
    count: number;
    minY: number;
    maxY: number;
    minSpeed: number;
    maxSpeed: number;
    kind: 'clouds' | 'stars';
  };
  showcaseBehaviors: TargetBehavior[];
  enemySummaryLabels?: Partial<Record<FormationKind, string>>;
  workshopUpgrades?: WorkshopUpgradeMeta[];
  defaultMaxHp?: number;
  defaultMaxAmmo?: number;
  defaultReloadDuration?: number;
  customFormationHandler?: (
    formation: FormationKind,
    count: number | undefined,
    dir: 1 | -1,
    helpers: TurretSpawnHelpers
  ) => boolean;
}

export interface TurretWorldRendererTheme {
  preset: 'alpine_dusk' | 'orbital_starfall' | 'custom';
  accentTone: 'orange' | 'sky' | 'emerald' | 'violet' | 'amber';
  turretBaseColor: string;
  turretStrokeColor: string;
  accentColor: string;
  railColor: string;
  aimSightColor: string;
  drawBackdrop?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    skyProps: CloudOrStar[],
    parallaxX: number,
    feverActive: boolean,
    time: number
  ) => void;
  drawTarget?: (
    ctx: CanvasRenderingContext2D,
    target: TurretTarget,
    width: number,
    height: number,
    uiScale: number,
    turret: { x: number; y: number },
    time: number
  ) => boolean;
  drawShell?: (
    ctx: CanvasRenderingContext2D,
    shell: TurretShell,
    uiScale: number
  ) => boolean;
  drawSupplyCrate?: (
    ctx: CanvasRenderingContext2D,
    crate: SupplyCrate,
    width: number,
    height: number,
    uiScale: number,
    time: number
  ) => boolean;
  drawTurret?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    turret: { x: number; y: number },
    turretAngle: number,
    recoilLeft: number,
    recoilRight: number,
    muzzleFlash: number,
    muzzleSide: -1 | 1,
    ammo: number,
    maxAmmo: number,
    ammoReloadProgress: number,
    feverActive: boolean,
    activeWeapon: WeaponBuff,
    towerFlash: number,
    uiScale: number
  ) => boolean;
}

export interface WorldPack {
  id: TurretWorldId;
  title: string;
  tagline: string;
  backdropStyle: 'alpine_dusk' | 'orbital_starfall' | 'custom';
  hazardLabel: string;
  civilianLabel: string;
  chainLabel: string;
  seedTag?: string;
  stages: StageDefinition[];
  rules: TurretWorldRules;
  rendererTheme: TurretWorldRendererTheme;
}

export type TurretWorldPack = WorldPack;

export interface TurretTarget {
  id: number;
  behavior: TargetBehavior;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  depth: number;
  radius: number;
  hp: number;
  maxHp: number;
  armorIntact: boolean;
  animPhase: number;
  animSpeed: number;
  sineAmp: number;
  sineFreq: number;
  baseY: number;
  age: number;
  diving: boolean;
  diveTelegraph: number;
  zigzagTimer: number;
  fireTimer: number;
  hasPayload: boolean;
  flashTimer: number;
  chilledTimer: number;
  facing: 1 | -1;
  rot: number;
  vrot: number;
}

export interface EnemyProjectile {
  id: number;
  kind: 'bomb' | 'plasma' | 'missile';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
}

export interface InteractiveHazard {
  id: number;
  kind: 'storm_cloud' | 'emp_relay';
  x: number;
  y: number;
  vx: number;
  radius: number;
  chargePhase: number;
  triggered: boolean;
}

export interface BossPart {
  id: string;
  name: string;
  offsetX: number;
  offsetY: number;
  radius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  flashTimer: number;
}

export interface ActiveBoss {
  blueprint: BossBlueprint;
  x: number;
  y: number;
  vx: number;
  age: number;
  attackTimer: number;
  enraged: boolean;
  parts: BossPart[];
  defeated: boolean;
}

export interface TurretShell {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  blastRadius: number;
  weapon: WeaponBuff;
  fever: boolean;
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
  jagged?: boolean;
}

export interface SupplyCrate {
  id: number;
  x: number;
  y: number;
  vy: number;
  swayPhase: number;
  buff: Exclude<WeaponBuff, 'standard'>;
  radius: number;
}

export interface BlastEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  innerColor: string;
  life: number;
  maxLife: number;
}

export interface TurretParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'feather' | 'spark' | 'smoke' | 'shard';
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface CloudOrStar {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  depth: number;
  alpha: number;
}

export interface StageRecord {
  stars: number;
  bestScore: number;
  bestRank: RankGrade | null;
}

export interface PlayerProfile {
  version: number;
  coins: number;
  unlockedStage: number;
  stageRecords: Record<number, StageRecord>;
  workshop: WorkshopLevels;
}

export interface TurretHudSnapshot {
  worldId: TurretWorldId;
  worldTitle: string;
  phase: TurretPhase;
  stageId: number;
  stageName: string;
  stageSubtitle: string;
  stageProgress: number;
  quotaTargets: number;
  isBossStage: boolean;
  bossName: string | null;
  bossHpRatio: number;
  bossEnraged: boolean;
  score: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  ammoReloadProgress: number;
  streak: number;
  maxStreak: number;
  fever: number;
  feverActive: boolean;
  activeWeapon: WeaponBuff;
  weaponRemaining: number;
  shotsFired: number;
  shotsHit: number;
  chainBlasts: number;
  targetsDown: number;
  bonusMode: BonusModeSnapshot;
  reviveAvailable: boolean;
  failReason: 'shields' | 'quota' | null;
  stageBanner: string | null;
  stageBannerSub: string | null;
  earnedStars: number;
  earnedRank: RankGrade;
  earnedCoins: number;
  doubleCoinsClaimed: boolean;
  hasNextStage: boolean;
}
