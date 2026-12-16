export const LOGICAL_WIDTH = 1100;
export const LOGICAL_HEIGHT = 680;
export const BALL_R = 13.5;

export type WindingType = 'CCW' | 'CW';

export interface PolygonDef {
  winding: WindingType;
  vertices: [number, number][];
}

export type PocketType = 'standard' | 'hazard';

export interface PocketDef {
  x: number;
  y: number;
  r: number;
  type: PocketType;
}

export interface BumperMechanic {
  type: 'bumper';
  id?: string;
  x: number;
  y: number;
  r: number;
  restitution: number;
}

export interface PortalMechanic {
  type: 'portal';
  id: string;
  x: number;
  y: number;
  r: number;
  targetId: string;
  color: string;
}

export interface BoostMechanic {
  type: 'boost';
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface GateMechanic {
  type: 'gate';
  id?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  allowDirX: number;
  allowDirY: number;
}

export interface BreakableMechanic {
  type: 'breakable';
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}

export interface MoverMechanic {
  type: 'mover';
  id?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  moveX: number;
  moveY: number;
  speed: number;
  phase: number;
}

export type MechanicDef =
  | BumperMechanic
  | PortalMechanic
  | BoostMechanic
  | GateMechanic
  | BreakableMechanic
  | MoverMechanic;

export interface BallInitDef {
  num: number;
  x: number;
  y: number;
}

export interface TableTheme {
  felt: string;
  rail: string;
  accent: string;
}

export type StageMode = 'puzzle_8ball' | 'classic_8ball' | 'pocket_golf';

export type TableVisualStyle = 'gamepad_neon' | 'classic_club';

export type TableBaizePresetId =
  | 'gamepad_teal'
  | 'obsidian_carbon'
  | 'midnight_cobalt'
  | 'neon_emerald'
  | 'ultraviolet'
  | 'crimson_velvet'
  | 'stage_auto';

export interface TableBaizePreset {
  id: TableBaizePresetId;
  name: string;
  /** Override felt color (null means use each stage's native theme.felt) */
  felt: string | null;
  /** Subtle swatch preview color for UI */
  swatch: string;
  /** Subtle baize nap/micro-weave highlight tint */
  weaveTint: string;
  /** Overhead lamp tint over the cloth */
  lampTint: string;
}

export const TABLE_BAIZE_PRESETS: TableBaizePreset[] = [
  {
    id: 'gamepad_teal',
    name: 'Cyber Teal',
    felt: '#0c3b4a',
    swatch: '#0e4c5e',
    weaveTint: 'rgba(0, 240, 255, 0.045)',
    lampTint: 'rgba(0, 240, 255, 0.13)',
  },
  {
    id: 'obsidian_carbon',
    name: 'Obsidian',
    felt: '#111827',
    swatch: '#182235',
    weaveTint: 'rgba(56, 189, 248, 0.04)',
    lampTint: 'rgba(148, 163, 184, 0.11)',
  },
  {
    id: 'midnight_cobalt',
    name: 'Neon Cobalt',
    felt: '#13285e',
    swatch: '#1d3c8c',
    weaveTint: 'rgba(56, 189, 248, 0.048)',
    lampTint: 'rgba(56, 189, 248, 0.13)',
  },
  {
    id: 'neon_emerald',
    name: 'Pro Emerald',
    felt: '#0b4433',
    swatch: '#0f5c45',
    weaveTint: 'rgba(52, 211, 153, 0.042)',
    lampTint: 'rgba(52, 211, 153, 0.11)',
  },
  {
    id: 'ultraviolet',
    name: 'Synth Violet',
    felt: '#27144b',
    swatch: '#3a1f6e',
    weaveTint: 'rgba(236, 72, 153, 0.045)',
    lampTint: 'rgba(192, 132, 252, 0.13)',
  },
  {
    id: 'crimson_velvet',
    name: 'Velvet Ruby',
    felt: '#42122b',
    swatch: '#631b40',
    weaveTint: 'rgba(244, 63, 94, 0.045)',
    lampTint: 'rgba(251, 113, 133, 0.12)',
  },
  {
    id: 'stage_auto',
    name: 'Stage Auto',
    felt: null,
    swatch: '#14532d',
    weaveTint: 'rgba(0, 240, 255, 0.032)',
    lampTint: 'rgba(0, 240, 255, 0.11)',
  },
];

export function resolveTableBaize(
  baizeId: TableBaizePresetId,
  stageFelt: string
): { felt: string; weaveTint: string; lampTint: string } {
  const preset = TABLE_BAIZE_PRESETS.find((p) => p.id === baizeId) ?? TABLE_BAIZE_PRESETS[0];
  return {
    felt: preset.felt ?? stageFelt,
    weaveTint: preset.weaveTint,
    lampTint: preset.lampTint,
  };
}

export type VictoryCameraVariant =
  | 'hero_orbit'
  | 'sky_crane'
  | 'dolly_pan'
  | 'pocket_spiral';

export type DefeatCameraVariant =
  | 'slow_pullback'
  | 'dutch_drop'
  | 'table_drift';

export interface OutcomeCinematic {
  kind: 'win' | 'loss';
  variant: VictoryCameraVariant | DefeatCameraVariant;
  /** Elapsed real-time seconds since win/loss triggered */
  elapsed: number;
  /** Logical table coordinates of the winning pocket or foul/last spot */
  focusX: number;
  focusY: number;
  headline: string;
  subline: string;
  accentColor: string;
  stars: number;
}

export type PocketGolfStyle = 'direct' | 'carom';

export interface GolfHoleMeta {
  letter: string;
  holeNum: number;
  seed: number;
  golfStyle: PocketGolfStyle;
  arcadeObstacles: boolean;
  teePos: { x: number; y: number };
}

export interface StageDefinition {
  stageId: number;
  title: string;
  world: string;
  mode: StageMode;
  parShots: number;
  starThresholds: [number, number, number];
  theme: TableTheme;
  playablePolygons: PolygonDef[];
  pockets: PocketDef[];
  mechanics: MechanicDef[];
  balls: BallInitDef[];
  hint?: string;
  /** Optional explicit max shot budget (defaults to parShots + 3 for puzzle stages) */
  maxShots?: number;
  /** Optional Pocket Golf hole metadata (tee marker, hole number, golf rule variant) */
  golfMeta?: GolfHoleMeta;
}

export interface CushionSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Unit normal pointing INTO the playable felt */
  nx: number;
  ny: number;
  length: number;
  isIsland: boolean;
}

export interface JawKnuckle {
  x: number;
  y: number;
  r: number;
}

export interface CompiledTable {
  outerPolygons: [number, number][][];
  holePolygons: [number, number][][];
  segments: CushionSegment[];
  knuckles: JawKnuckle[];
  pockets: PocketDef[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export interface PhysicsBall {
  num: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Side spin English (-1..1) */
  spinX: number;
  /** Top/back spin Follow/Draw (-1..1) */
  spinY: number;
  pocketed: boolean;
  pocketType?: PocketType;
  /** 0..1 drop animation progress into pocket */
  fallingT: number;
  pocketX?: number;
  pocketY?: number;
  portalCooldown: number;
  /** Accumulated rolling quaternion [x, y, z, w] for 3D visual rotation */
  quat: [number, number, number, number];
  /** Tracks whether cue ball already had its first object-ball impact on current shot */
  firstHitApplied?: boolean;
}

export interface RuntimeBreakable {
  index: number;
  def: BreakableMechanic;
  hp: number;
  maxHp: number;
  hitFlash: number;
  hitCooldown: number;
}

export interface RuntimeBumper {
  index: number;
  def: BumperMechanic;
  flash: number;
}

export interface RuntimeMover {
  index: number;
  def: MoverMechanic;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  vx: number;
  vy: number;
}

export interface RuntimeGate {
  index: number;
  def: GateMechanic;
  nx: number;
  ny: number;
  pulse: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'shard' | 'ring' | 'smoke';
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface CueSpin {
  /** -1 (Left English) to +1 (Right English) */
  x: number;
  /** -1 (Backspin / Draw) to +1 (Topspin / Follow) */
  y: number;
}

export interface AimRaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'primary' | 'bounce1' | 'bounce2' | 'portal_out';
}

export interface AimPreview {
  segments: AimRaySegment[];
  ghostBall: { x: number; y: number } | null;
  targetBallNum: number | null;
  targetDeflect: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    alignQuality: 'pocket' | 'hazard' | 'neutral';
  } | null;
  cueDeflect: { x1: number; y1: number; x2: number; y2: number } | null;
  hitKind: 'ball' | 'cushion' | 'bumper' | 'breakable' | 'pocket' | 'portal' | 'none';
}

export type PoolEvent =
  | { type: 'cue_hit'; power: number }
  | { type: 'ball_ball'; speed: number; a: number; b: number }
  | { type: 'cushion'; speed: number; x: number; y: number }
  | { type: 'bumper'; speed: number; x: number; y: number }
  | { type: 'portal'; x: number; y: number; color: string }
  | { type: 'boost'; x: number; y: number }
  | { type: 'gate_pass'; x: number; y: number }
  | { type: 'gate_block'; x: number; y: number }
  | { type: 'breakable_hit'; x: number; y: number; shattered: boolean }
  | { type: 'pocket'; ballNum: number; pocketType: PocketType; x: number; y: number };

export type BallGroup = 'solids' | 'stripes' | null;

export type ClassicOpponent = 'ai' | '2p';

export type ControlScheme = 'pullbar' | 'slingshot';

export type PlayPhase =
  | 'aiming'
  | 'shooting'
  | 'ball_in_hand'
  | 'ai_thinking'
  | 'stage_clear'
  | 'stage_failed'
  | 'match_over';

export interface ClassicRulesState {
  opponent: ClassicOpponent;
  currentPlayer: 1 | 2;
  player1Group: BallGroup;
  player2Group: BallGroup;
  isBreakShot: boolean;
  winner: 1 | 2 | null;
  winReason: string;
  lastNotice: string;
}

export interface BoosterInventory {
  extendedAim: number;
  magnetPocket: number;
  undoShot: number;
}

export interface ActiveBoosters {
  extendedAim: boolean;
  magnetPocket: boolean;
}

export interface ShotSnapshot {
  balls: PhysicsBall[];
  breakableHps: number[];
  shotsTaken: number;
  shotsRemaining: number;
  classicState: ClassicRulesState | null;
}

export interface RecordedShot {
  preShot: ShotSnapshot;
  angle: number;
  power: number;
  spin: CueSpin;
  boosters: ActiveBoosters;
}

export interface TrickShotBadge {
  label: string;
  points: number;
  color: string;
}

export interface CushionRipple {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface RenderSnapshot {
  stage: StageDefinition;
  compiled: CompiledTable;
  balls: PhysicsBall[];
  bumpers: RuntimeBumper[];
  breakables: RuntimeBreakable[];
  movers: RuntimeMover[];
  gates: RuntimeGate[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  cushionRipples: CushionRipple[];
  elapsed: number;
  phase: PlayPhase;
  aimAngle: number;
  aimPower: number;
  isDraggingAim: boolean;
  spin: CueSpin;
  aimPreview: AimPreview | null;
  activeBoosters: ActiveBoosters;
  ballInHandPos: { x: number; y: number; valid: boolean } | null;
  classicState: ClassicRulesState | null;
  shotsRemaining: number;
  shotsTaken: number;
  /** 0..1 animated cue-stick lunge follow-through right after striking */
  strikeAnimT: number;
  strikeAngle: number;
  strikeCuePos: { x: number; y: number } | null;
  /** Subtle screen shake intensity decaying to 0 */
  cameraShake: number;
  /** Slow-motion Legend Cam focus point when active */
  slowMoFocus: { x: number; y: number; intensity: number } | null;
  /** Active cue skin ID */
  cueSkinId: string;
  /** Whether viewport is compact (mobile/tablet) so world details yield to stage area */
  compactViewport: boolean;
  /** Table aesthetic preset: GAMEPAD Neon (card-art brand style) or Classic Club */
  tableVisualStyle: TableVisualStyle;
  /** Active Table Baize (cloth felt) preset */
  tableBaizeId: TableBaizePresetId;
  /** Active win/loss cinematic camera & celebration state */
  outcomeCinematic: OutcomeCinematic | null;
}

export interface StageProgressRecord {
  stars: number;
  bestShots: number;
}

export interface GolfDailyRecord {
  totalDiff: number;
  aces: number;
  completed: boolean;
}

export interface StudioVisualSettings {
  /** 0..1 Neon glow intensity (HDR LED boost & bloom strength) */
  neonGlow: number;
  /** 0..1 Glow softness / blur spread (low = crisp tight neon, high = soft halo) */
  glowBlur: number;
  /** 0.7..1.4 Overall 3D studio exposure & key lighting */
  lighting: number;
  /** 0..1 Cyan/magenta rim lighting & arcade floor glow spill */
  neonRim: number;
}

export const DEFAULT_STUDIO_SETTINGS: StudioVisualSettings = {
  neonGlow: 0.42,
  glowBlur: 0.22,
  lighting: 1.06,
  neonRim: 0.55,
};

export interface PoolSaveData {
  stages: Record<number, StageProgressRecord>;
  unlockedUpTo: number;
  totalScore: number;
  dailyCompletedDates: string[];
  dailyStreak: number;
  customStages: StageDefinition[];
  muted: boolean;
  selectedCueId: string;
  controlScheme: ControlScheme;
  tableVisualStyle: TableVisualStyle;
  tableBaizeId: TableBaizePresetId;
  studioSettings: StudioVisualSettings;
  golfBestStreak: number;
  golfTotalAces: number;
  golfDailyScores: Record<string, GolfDailyRecord>;
}

export type Camera3DMode = 'overhead' | 'cue' | 'iso';

export interface BallStyle {
  num: number;
  color: string;
  stripe: boolean;
  labelColor: string;
}

export const BALL_STYLES: Record<number, BallStyle> = {
  0: { num: 0, color: '#f8fafc', stripe: false, labelColor: '#0f172a' },
  1: { num: 1, color: '#eab308', stripe: false, labelColor: '#0f172a' },
  2: { num: 2, color: '#2563eb', stripe: false, labelColor: '#0f172a' },
  3: { num: 3, color: '#dc2626', stripe: false, labelColor: '#0f172a' },
  4: { num: 4, color: '#7c3aed', stripe: false, labelColor: '#0f172a' },
  5: { num: 5, color: '#f97316', stripe: false, labelColor: '#0f172a' },
  6: { num: 6, color: '#16a34a', stripe: false, labelColor: '#0f172a' },
  7: { num: 7, color: '#991b1b', stripe: false, labelColor: '#0f172a' },
  8: { num: 8, color: '#111827', stripe: false, labelColor: '#0f172a' },
  9: { num: 9, color: '#eab308', stripe: true, labelColor: '#0f172a' },
  10: { num: 10, color: '#2563eb', stripe: true, labelColor: '#0f172a' },
  11: { num: 11, color: '#dc2626', stripe: true, labelColor: '#0f172a' },
  12: { num: 12, color: '#7c3aed', stripe: true, labelColor: '#0f172a' },
  13: { num: 13, color: '#f97316', stripe: true, labelColor: '#0f172a' },
  14: { num: 14, color: '#16a34a', stripe: true, labelColor: '#0f172a' },
  15: { num: 15, color: '#991b1b', stripe: true, labelColor: '#0f172a' },
};

export const TABLE_THEME_PRESETS: Array<{ name: string; theme: TableTheme }> = [
  { name: 'Tournament Emerald', theme: { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' } },
  { name: 'Royal Sapphire', theme: { felt: '#1e3a8a', rail: '#334155', accent: '#38bdf8' } },
  { name: 'Amethyst Club', theme: { felt: '#065f46', rail: '#4c1d95', accent: '#a78bfa' } },
  { name: 'Arcade Magenta', theme: { felt: '#701a75', rail: '#1e293b', accent: '#f43f5e' } },
  { name: 'Deep Teal Walnut', theme: { felt: '#0f766e', rail: '#3f2e21', accent: '#fbbf24' } },
  { name: 'Portal Indigo', theme: { felt: '#312e81', rail: '#1e1b4b', accent: '#38bdf8' } },
  { name: 'Glacier Vault', theme: { felt: '#0c4a6e', rail: '#334155', accent: '#7dd3fc' } },
  { name: 'Obsidian Copper', theme: { felt: '#1e293b', rail: '#7c2d12', accent: '#10b981' } },
  { name: 'Velvet Crimson', theme: { felt: '#3f1d2e', rail: '#1f2937', accent: '#fb7185' } },
];
