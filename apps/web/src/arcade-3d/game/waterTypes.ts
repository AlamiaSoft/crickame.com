export type WaterPhase = 'START' | 'PLAYING' | 'LEVEL_CLEAR' | 'GAME_OVER';

export type FailReason = 'NONE' | 'TIME_UP' | 'PEARLS_LOST';

export type WaterCartridge =
  | 'REMIX'
  | 'PINBALL'
  | 'RINGS'
  | 'HOOPS'
  | 'CLIMB'
  | 'REEF_RUN'
  | 'DAILY';

export type ShellTheme = 'CRYSTAL_ARCADE' | 'RETRO_TOYBOX' | 'ABYSS_GLOW';

export type CameraMode = 'FIXED' | 'VERTICAL_SCROLL' | 'HORIZONTAL_SCROLL';

export type PieceKind = 'BALL' | 'RING' | 'PEARL' | 'SUB';

export type GoalType =
  | 'POCKETS'      // Fill all pinball scoring pockets / vaults
  | 'RINGS'        // Thread target number of rings onto pegs
  | 'HOOPS'        // Sink target number of swishes through aqua hoops
  | 'CLIMB_VAULT'  // Vertical scrolling water platformer to top Crown Vault
  | 'REEF_FINISH'  // Horizontal scrolling water platformer to Finish Airlock
  | 'HYBRID';      // Mixed arcade challenge

export type PieceColorKey = 'coral' | 'amber' | 'cyan' | 'emerald' | 'violet' | 'rose';

export interface WaterPiece {
  id: number;
  isHero?: boolean; // Tracked by scrolling camera in Vertical Climb / Horizontal Reef Run
  kind: PieceKind;
  color: PieceColorKey;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  angularVel: number;
  gravityScale: number;
  seatedPegId: number | null;
  lockedPocketId: number | null;
  hoopCooldown: number;
  invulnTimer: number; // Brief grace period after taking urchin/crab hit
  trail: { x: number; y: number; alpha: number }[];
  flash: number;
}

export interface SolidLedge {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
  color: string;
}

export interface PinballBumper {
  id: number;
  x: number;
  y: number;
  r: number;
  color: string;
  points: number;
  pulse: number;
}

export interface ScorePocket {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  isVault: boolean;
  filledByPieceId: number | null;
  pulse: number;
  alignGlow: number;
}

export interface RingPeg {
  id: number;
  x: number;
  baseY: number;
  tipY: number;
  angle: number;
  moveAmp: number;
  moveSpeed: number;
  baseX: number;
  color: string;
  stackedPieceIds: number[];
  pulse: number;
  alignGlow: number;
}

export interface AquaHoop {
  id: number;
  x: number;
  y: number;
  baseX: number;
  rimWidth: number;
  side: 'LEFT' | 'RIGHT' | 'CENTER';
  moveAmp: number;
  moveSpeed: number;
  swishes: number;
  netWave: number;
  pulse: number;
  alignGlow: number;
}

export interface OneWayFlap {
  id: number;
  xLeft: number;
  xRight: number;
  y: number;
  hingeSide: 'LEFT' | 'RIGHT';
  openAngle: number;
  color: string;
}

export interface PressureSwitch {
  id: number;
  x: number;
  y: number;
  w: number;
  linkedGateId: number;
  pressed: boolean;
  latched: boolean;
  holdTime: number;
  color: string;
}

export interface SluiceGate {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  vertical?: boolean; // Vertical airlock door in Horizontal Reef Run!
  openProgress: number;
  isOpen: boolean;
  color: string;
}

export interface WaterWheel {
  id: number;
  x: number;
  y: number;
  r: number;
  angle: number;
  angularVel: number;
  color: string;
}

export interface CrossCurrent {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: 1 | -1;
  strength: number;
  phase: number;
}

export interface AquaSeesaw {
  id: number;
  x: number;
  y: number;
  halfLen: number;
  angle: number;
  angularVel: number;
  color: string;
}

export interface BonusBubble {
  id: number;
  x: number;
  y: number;
  baseY: number;
  r: number;
  collected: boolean;
  phase: number;
}

// ============================================================================
// LIVING AQUATIC CREATURES & HAZARDS
// ============================================================================

export type SeaCreatureKind = 'MINI_FISH' | 'PUFFER' | 'JELLY' | 'CRAB';

export interface SeaCreature {
  id: number;
  kind: SeaCreatureKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  patrolMinX: number;
  patrolMaxX: number;
  r: number;
  facing: 1 | -1;
  color: string;
  accent: string;
  phase: number;
  inflate: number; // 0..1 for Pufferfish rhythmic inflation
  bounceAnim: number;
  fleeTimer: number;
}

export type HazardKind = 'URCHIN' | 'DRAIN';

export interface AquaHazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  r: number;
  phase: number;
  pulse: number;
}

export interface WaterBubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  decay: number;
  color?: string;
  isConfetti?: boolean;
  rot?: number;
  vRot?: number;
}

export interface RippleRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
}

export interface WaterLevelBoard {
  level: number;
  title: string;
  subtitle: string;
  boardKindLabel: string;
  cameraMode: CameraMode;
  tankW: number;
  tankH: number;
  goalType: GoalType;
  goalTarget: number;
  goalLabel: string;
  timeLimitSec: number;
  parTimeSec: number;
  maxLives: number;
  waterTintTop: string;
  waterTintBottom: string;
  pieces: WaterPiece[];
  ledges: SolidLedge[];
  bumpers: PinballBumper[];
  pockets: ScorePocket[];
  pegs: RingPeg[];
  hoops: AquaHoop[];
  flaps: OneWayFlap[];
  switches: PressureSwitch[];
  gates: SluiceGate[];
  wheels: WaterWheel[];
  currents: CrossCurrent[];
  seesaws: AquaSeesaw[];
  bonuses: BonusBubble[];
  creatures: SeaCreature[];
  hazards: AquaHazard[];
  spawnPoint: { x: number; y: number };
}

export interface WaterHudSnapshot {
  phase: WaterPhase;
  failReason: FailReason;
  cartridge: WaterCartridge;
  theme: ShellTheme;
  cameraMode: CameraMode;
  level: number;
  boardTitle: string;
  boardKindLabel: string;
  goalLabel: string;
  goalProgress: number;
  goalTarget: number;
  score: number;
  bestScore: number;
  highestLevel: number;
  comboCount: number;
  timeRemainingSec: number;
  timeLimitSec: number;
  levelTimeSec: number;
  parTimeSec: number;
  lives: number;
  maxLives: number;
  levelStars: number;
  bonusesCollected: number;
  bonusesTotal: number;
  leftJetActive: boolean;
  rightJetActive: boolean;
  sloshCooldown: number;
  gateStatus: 'NONE' | 'LOCKED' | 'OPEN';
  musicOn: boolean;
  sfxOn: boolean;
  trackId: string;
  trackName: string;
  dailyDate: string;
  dailyStreak: number;
  shareText: string;
}
