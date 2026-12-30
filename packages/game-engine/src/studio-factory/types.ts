import type { GameSpecV1 } from '../creator-studio/gameSpec';

export type CapabilityCategory =
  | 'world'
  | 'physics'
  | 'controls'
  | 'actors'
  | 'behaviors'
  | 'rules'
  | 'progression'
  | 'presentation'
  | 'audio'
  | 'intelligence';

export type CapabilityRenderAdapter = 'canvas2d' | 'three3d';

export interface CapabilityParamSpec {
  key: string;
  type: 'number' | 'boolean' | 'string' | 'enum';
  description: string;
  defaultValue: number | boolean | string;
  min?: number;
  max?: number;
  step?: number;
  enumValues?: readonly string[];
  recommendedRange?: readonly [number, number];
}

export interface CapabilityDefinition {
  id: string;
  version: string;
  category: CapabilityCategory;
  title: string;
  description: string;
  parameters: readonly CapabilityParamSpec[];
  requires: readonly string[];
  compatibleWith: readonly string[];
  conflictsWith: readonly string[];
  eventsEmitted: readonly string[];
  eventsHandled: readonly string[];
  renderAdapters: readonly CapabilityRenderAdapter[];
  examples: readonly {
    title: string;
    summary: string;
    params: Record<string, number | boolean | string>;
  }[];
  testCoverage: {
    unitTests: boolean;
    headlessSimulationTested: boolean;
    lastVerifiedAt: string;
  };
}

export interface CapabilityBinding {
  capabilityId: string;
  versionRange?: string;
  params?: Record<string, number | boolean | string>;
}

export interface CapabilityGraphValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  resolvedParams: Record<string, Record<string, number | boolean | string>>;
}

export type BehaviorRuleConditionOp = 'lt' | 'lte' | 'eq' | 'gte' | 'gt';

export type BehaviorRuleActionType =
  | 'add_score'
  | 'increment_combo'
  | 'reset_combo'
  | 'emit_cue'
  | 'grant_shield'
  | 'trigger_fever';

export interface BehaviorRuleAction {
  type: BehaviorRuleActionType;
  params: Record<string, number | string | boolean>;
}

export interface BehaviorRuleNode {
  id: string;
  trigger: string;
  condition?: {
    metric: string;
    op: BehaviorRuleConditionOp;
    value: number | string | boolean;
  };
  actions: readonly BehaviorRuleAction[];
}

export interface BehaviorRuleEffect {
  ruleId: string;
  type: BehaviorRuleActionType;
  params: Record<string, number | string | boolean>;
}

export interface MechanicPluginRef {
  pluginId: string;
  version: string;
  justification: string;
  promotionCandidateCapabilityId?: string;
}

export interface StudioHeroStateSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  state: StudioHeroState;
  facing: -1 | 1;
  clawTimerMs: number;
  tumbleAngleDeg: number;
  onBarId: number | null;
}

export type StudioHeroState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wall_slide'
  | 'dash'
  | 'claw_hang'
  | 'tumble'
  | 'hurt'
  | 'celebrate';

export type StudioGridCommand =
  | { type: 'STEP'; cell: number }
  | { type: 'CUT'; cell: number }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'HINT' };

export type StudioGridThemeVariant =
  | 'circuit_amber'
  | 'star_trail'
  | 'frost_prism'
  | 'bot_meadow';

export interface StudioGridPuzzleSnapshot {
  rows: number;
  cols: number;
  numbers: readonly number[];
  walls: readonly [number, number][];
  path: readonly number[];
  solutionLength: number;
  uniqueSolutionVerified: boolean;
  nextCheckpoint: number;
  totalCheckpoints: number;
  hintsUsed: number;
  maxHints: number;
  moveCount: number;
  stuckMessage: string | null;
  stuckCells: readonly number[];
  themeVariant: StudioGridThemeVariant;
  showHeroToken: boolean;
  allowUndo: boolean;
  allowCutBacktrack: boolean;
  coverageRatio: number;
  minCoverageRatio: number;
}

export interface StudioSimulationInput {
  jumpPressed?: boolean;
  jumpHeld?: boolean;
  fastDropPressed?: boolean;
  dashPressed?: boolean;
  nudgeX?: number;
  gridCommand?: StudioGridCommand;
}

export interface StudioSlidingBar {
  id: number;
  floorIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  direction: -1 | 1;
  landed: boolean;
  perfectZoneWidth: number;
}

export type StudioPlatformKind = 'ground' | 'static' | 'moving' | 'bouncy' | 'crumbling';

export interface StudioPlatform {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: StudioPlatformKind;
  vx: number;
  minX?: number;
  maxX?: number;
  bounceVelocity?: number;
  crumbleTicksLeft?: number;
  collapsed?: boolean;
}

export interface StudioEnemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
  spriteId?: string;
}

export interface StudioCollectible {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'gem' | 'key';
  points: number;
  collected: boolean;
}

export interface StudioHazard {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'spike';
}

export interface StudioCheckpoint {
  x: number;
  y: number;
  width: number;
  height: number;
  activated: boolean;
}

export interface StudioGoalGate {
  x: number;
  y: number;
  width: number;
  height: number;
  requiresKey: boolean;
}

export interface StudioSimulationEvent {
  type: string;
  tick: number;
  payload?: Record<string, number | string | boolean>;
}

export type StudioControlProfile =
  | 'tap_jump'
  | 'side_platformer'
  | 'grid_puzzle'
  | 'one_tap_action';

export interface StudioScenePalette {
  bgTop: string;
  bgBottom: string;
  surface: string;
  primary: string;
  accent: string;
  danger: string;
  text?: string;
}

export interface StudioSceneCamera {
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  tilt3D?: number;
  zoom?: number;
  showTowerRails?: boolean;
}

export interface StudioSceneHitGrid {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  rows: number;
  cols: number;
  cellSize: number;
}

export interface StudioSlotStyleOverride {
  skin?: string;
  textureUrl?: string;
  color?: string;
  accentColor?: string;
  scale?: number;
  label?: string;
  visible?: boolean;
}

export type StudioSceneNode =
  | {
      kind: 'box';
      id: string;
      slotId?: string;
      x: number;
      y: number;
      width: number;
      height: number;
      color: string;
      colorBottom?: string;
      radius?: number;
      glow?: number;
      highlightTop?: boolean;
      z?: number;
      depth3D?: number;
      elevation3D?: number;
    }
  | {
      kind: 'circle';
      id: string;
      slotId?: string;
      x: number;
      y: number;
      radius: number;
      color: string;
      glow?: number;
      label?: string;
      labelColor?: string;
      z?: number;
      spin3D?: number;
      shape3D?: 'sphere' | 'cylinder' | 'octahedron';
    }
  | {
      kind: 'ring';
      id: string;
      slotId?: string;
      x: number;
      y: number;
      radius: number;
      color: string;
      lineWidth?: number;
      glow?: number;
      tilt3D?: number;
      rotationZ?: number;
      z?: number;
    }
  | {
      kind: 'polyline';
      id: string;
      slotId?: string;
      points: readonly { x: number; y: number }[];
      color: string;
      width: number;
      innerColor?: string;
      glow?: number;
      z?: number;
    }
  | {
      kind: 'polygon';
      id: string;
      slotId?: string;
      x: number;
      y: number;
      points: readonly { x: number; y: number }[];
      color: string;
      glow?: number;
      z?: number;
      shape3D?: 'cone';
    }
  | {
      kind: 'sprite';
      id: string;
      slotId?: string;
      sheetRole: 'hero' | 'enemy' | 'collectible';
      x: number;
      y: number;
      width: number;
      height: number;
      frame: number;
      facing?: -1 | 1;
      rotationDeg?: number;
      opacity?: number;
      fallbackColor?: string;
      z?: number;
    }
  | {
      kind: 'text';
      id: string;
      slotId?: string;
      x: number;
      y: number;
      text: string;
      color: string;
      fontSize?: number;
      align?: 'left' | 'center' | 'right';
      z?: number;
    };

export type StudioBackdropParticleShape =
  | 'star'
  | 'orb'
  | 'rain'
  | 'snow'
  | 'ember'
  | 'bubble'
  | 'leaf'
  | 'spark';

export type StudioBackdropParticleMotion = 'twinkle' | 'fall' | 'rise' | 'drift' | 'orbit';

export type StudioWorldDepthBand = 'far' | 'mid' | 'near';

export interface StudioBackdropParticleLayer {
  id: string;
  shape: StudioBackdropParticleShape;
  motion: StudioBackdropParticleMotion;
  density: number;
  speed: number;
  size: number;
  color: string;
  parallax: number;
  depthBand?: StudioWorldDepthBand;
  visible?: boolean;
}

export type StudioBackdropWashKind =
  | 'nebula'
  | 'galaxy_swirl'
  | 'aurora'
  | 'light_rays'
  | 'clouds'
  | 'fog_band';

export interface StudioBackdropWashLayer {
  id: string;
  kind: StudioBackdropWashKind;
  color: string;
  secondaryColor: string;
  intensity: number;
  scale: number;
  driftSpeed: number;
  depthBand?: StudioWorldDepthBand;
  visible?: boolean;
}

export type StudioWorldBiomeId =
  | 'ocean'
  | 'meadow'
  | 'city'
  | 'sky'
  | 'jungle'
  | 'space'
  | 'volcano'
  | 'desert'
  | 'custom';

export type StudioWorldTimeOfDay = 'dawn' | 'day' | 'sunset' | 'dusk' | 'night';

export type StudioWorldSurfaceFinish = 'luminous' | 'daylight' | 'matte' | 'glossy' | 'metallic';

export type StudioWorldGroundSurface =
  | 'none'
  | 'grass'
  | 'sand'
  | 'basalt'
  | 'asphalt'
  | 'coral'
  | 'grid';

export type StudioWorldWeatherKind = 'clear' | 'rain' | 'snow' | 'embers' | 'mist' | 'bubbles';

export type StudioWorldLandmarkKind =
  | 'floating_islands'
  | 'planet_rings'
  | 'city_skyline'
  | 'mountains'
  | 'forest'
  | 'coral_reef'
  | 'volcano_peaks'
  | 'pyramids'
  | 'waterfalls'
  | 'clouds_bank'
  | 'grid_floor';

export type StudioBackdropHorizonKind =
  | 'none'
  | 'planet_rings'
  | 'city_skyline'
  | 'mountains'
  | 'forest'
  | 'grid_floor';

export interface StudioBackdropHorizon {
  kind: StudioBackdropHorizonKind;
  color: string;
  opacity: number;
  parallax: number;
}

export interface StudioWorldLandmark {
  id: string;
  kind: StudioWorldLandmarkKind;
  color: string;
  accentColor?: string;
  scale: number;
  opacity: number;
  parallax: number;
  depthBand: StudioWorldDepthBand;
  visible?: boolean;
}

export interface StudioWorldEnvironment {
  biomeId: StudioWorldBiomeId;
  skyTop: string;
  skyMid?: string;
  skyBottom: string;
  horizonRatio: number;
  groundSurface: StudioWorldGroundSurface;
  groundColor?: string;
  waterLevel?: number;
  waterColor?: string;
}

export interface StudioWorldAtmosphere {
  washes: readonly StudioBackdropWashLayer[];
  fogDensity: number;
  fogColor: string;
  weather: StudioWorldWeatherKind;
}

export interface StudioWorldLighting {
  timeOfDay: StudioWorldTimeOfDay;
  ambientColor: string;
  ambientIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  glowMultiplier: number;
}

export interface StudioWorldSpec {
  schemaVersion: 1;
  id: string;
  name: string;
  summary?: string;
  tags?: readonly string[];
  environment: StudioWorldEnvironment;
  atmosphere: StudioWorldAtmosphere;
  particles: readonly StudioBackdropParticleLayer[];
  lighting: StudioWorldLighting;
  landmarks: readonly StudioWorldLandmark[];
  layerOrder: readonly string[];
  palette: StudioScenePalette;
  surfaceFinish: StudioWorldSurfaceFinish;
}

export type StudioWorldDirectorMode = 'create' | 'modify' | 'transform';

export interface StudioWorldBackdrop {
  themeLabel?: string;
  particles: readonly StudioBackdropParticleLayer[];
  washes: readonly StudioBackdropWashLayer[];
  horizon?: StudioBackdropHorizon;
}

export interface StudioSceneIR {
  camera: StudioSceneCamera;
  palette: StudioScenePalette;
  backdrop?: StudioWorldBackdrop;
  world?: StudioWorldSpec;
  nodes: readonly StudioSceneNode[];
  hitGrid?: StudioSceneHitGrid;
  hudSubtitle?: string;
  bannerMessage?: string | null;
}

export interface StudioSimulationSnapshot {
  tick: number;
  elapsedSec: number;
  status: 'PLAYING' | 'WON' | 'LOST';
  stage: number;
  score: number;
  combo: number;
  maxCombo: number;
  perfectLandings: number;
  barsCleared: number;
  summitTargetBars: number;
  feverActive: boolean;
  shieldCount: number;
  viewportWidth: number;
  viewportHeight: number;
  cameraY: number;
  hero: StudioHeroStateSnapshot;
  bars: readonly StudioSlidingBar[];
  recentEvents: readonly StudioSimulationEvent[];
  cues: readonly string[];
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle' | (string & {});
  driverId?: string;
  controlProfile?: StudioControlProfile;
  scene?: StudioSceneIR;
  cameraX?: number;
  stageLengthPx?: number;
  lives?: number;
  maxLives?: number;
  invulnMs?: number;
  collectiblesCollected?: number;
  collectiblesTotal?: number;
  enemiesDefeated?: number;
  airJumpsRemaining?: number;
  hasKey?: boolean;
  platforms?: readonly StudioPlatform[];
  enemies?: readonly StudioEnemy[];
  collectibles?: readonly StudioCollectible[];
  hazards?: readonly StudioHazard[];
  checkpoint?: StudioCheckpoint | null;
  goal?: StudioGoalGate | null;
  gridPuzzle?: StudioGridPuzzleSnapshot | null;
}

export interface StudioSimulationInternalState {
  tick: number;
  elapsedSec: number;
  status: 'PLAYING' | 'WON' | 'LOST';
  stage: number;
  score: number;
  combo: number;
  maxCombo: number;
  perfectLandings: number;
  barsCleared: number;
  summitTargetBars: number;
  feverActive: boolean;
  feverRemainingTicks: number;
  shieldCount: number;
  viewportWidth: number;
  viewportHeight: number;
  cameraY: number;
  hero: StudioHeroStateSnapshot;
  coyoteRemainingMs: number;
  jumpBufferRemainingMs: number;
  bars: StudioSlidingBar[];
  events: StudioSimulationEvent[];
  cues: string[];
  outOfBoundsCount: number;
  minObservedReactionMs: number;
  nextBarId: number;
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle' | (string & {});
  cameraX?: number;
  stageLengthPx?: number;
  lives?: number;
  maxLives?: number;
  invulnMs?: number;
  collectiblesCollected?: number;
  collectiblesTotal?: number;
  enemiesDefeated?: number;
  airJumpsRemaining?: number;
  hasKey?: boolean;
  platforms?: StudioPlatform[];
  enemies?: StudioEnemy[];
  collectibles?: StudioCollectible[];
  hazards?: StudioHazard[];
  checkpoint?: StudioCheckpoint | null;
  goal?: StudioGoalGate | null;
  gridPuzzle?: StudioGridPuzzleSnapshot | null;
}

export interface MechanicPlugin {
  id: string;
  version: string;
  description: string;
  onBeforeStep?: (state: StudioSimulationInternalState, dt: number) => void;
  onAfterStep?: (state: StudioSimulationInternalState, dt: number) => void;
}

export type CreationTier = 'factory_official' | 'creator_remix' | 'community';
export type CreationSource = 'ai_mcp' | 'studio_ui' | 'hybrid';

export type StudioPlatformSkin =
  | 'default'
  | 'mario_brick'
  | 'meadow_grass'
  | 'timber_plank'
  | 'ice_crystal'
  | 'neon_glass'
  | 'steel_girder';

export type StudioAnchorSkin =
  | 'default'
  | 'gas_giant'
  | 'crater_moon'
  | 'paper_lantern'
  | 'crystal_star'
  | 'candy_world'
  | 'magma_core';

export type StudioOrbiterSkin =
  | 'default'
  | 'comet_glow'
  | 'mini_rocket'
  | 'star_drone'
  | 'plasma_orb'
  | 'hero_sprite';

export type StudioBoardSkin =
  | 'default'
  | 'circuit_neon'
  | 'stone_ruins'
  | 'meadow_tiles'
  | 'frost_glass';

export interface GameSpecV2 {
  schemaVersion: 3;
  id: string;
  title: string;
  archetype: 'arcade' | 'puzzle' | 'board' | 'cards' | 'kids';
  orientation: 'portrait' | 'landscape' | 'adaptive';
  capabilities: readonly CapabilityBinding[];
  behaviorRules: readonly BehaviorRuleNode[];
  plugins?: readonly MechanicPluginRef[];
  assets: {
    heroSpriteId?: string;
    spriteSheetUrls: Record<string, string>;
    paletteId: string;
    customPalette?: Partial<StudioScenePalette>;
    backdrop?: StudioWorldBackdrop;
    world?: StudioWorldSpec;
    worldAssetSlug?: string;
    backgroundImageUrl?: string;
    objectScales?: Record<string, number>;
    objectLabels?: Record<string, string>;
    audioPack?: string;
    musicTrackId?: string;
    platformSkin?: StudioPlatformSkin;
    platformTextureUrl?: string;
    anchorSkin?: StudioAnchorSkin;
    anchorTextureUrl?: string;
    orbiterSkin?: StudioOrbiterSkin;
    orbiterTrailColor?: string;
    boardSkin?: StudioBoardSkin;
    disableAtmosphere?: boolean;
    slotStyles?: Record<string, StudioSlotStyleOverride>;
  };
  audio: {
    profileId: string;
    enableAdaptiveTempo: boolean;
    targetLufs: number;
  };
  progression: {
    mode: 'summit_stages' | 'endless' | 'timed';
    stageGeneratorSeed?: string;
    supportsDailySeed: boolean;
    supportsDuelSeed: boolean;
  };
  scoring: {
    starThresholds: readonly [number, number, number, number, number];
    maxValidRawScore: number;
    maxScorePerSecond: number;
  };
  legacyV1?: GameSpecV1;
}

export type CertificationGateId =
  | 'schema_compatibility'
  | 'headless_determinism'
  | 'fairness_difficulty'
  | 'responsive_viewport'
  | 'visual_brand_alignment'
  | 'asset_bundle_budget'
  | 'audio_mastering'
  | 'scoring_security';

export interface CertificationCheckResult {
  gateId: CertificationGateId;
  passed: boolean;
  severity: 'blocker' | 'warning';
  metrics: Record<string, number | string | boolean>;
  findings: readonly string[];
}

export interface CertificationReport {
  packageId: string;
  packageVersion: string;
  certified: boolean;
  score: number;
  certifiedAt: string;
  checks: readonly CertificationCheckResult[];
}

export interface GamePackageV2 {
  packageId: string;
  slug: string;
  version: string;
  tier: CreationTier;
  provenance: {
    parentPackageId: string | null;
    parentVersion: string | null;
    authorId: string;
    authorDisplay: string;
    createdWith: CreationSource;
    createdAt: number;
    updatedAt: number;
  };
  spec: GameSpecV2;
  certification?: CertificationReport;
}

export interface StudioHeadlessBotResult {
  ticks: number;
  elapsedSec: number;
  status: 'PLAYING' | 'WON' | 'LOST';
  score: number;
  barsCleared: number;
  maxCombo: number;
  perfectLandings: number;
  minObservedReactionMs: number;
  outOfBoundsCount: number;
  nanDetected: boolean;
  replayHash: string;
  failureReasons: string[];
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle' | (string & {});
  distanceReachedPx?: number;
  collectiblesCollected?: number;
  enemiesDefeated?: number;
  goalReached?: boolean;
  puzzleSolved?: boolean;
  uniqueSolutionVerified?: boolean;
  movesTaken?: number;
}

export interface StudioSimulationOptions {
  seed?: string;
  stage?: number;
  viewportWidth?: number;
  viewportHeight?: number;
}

export interface StudioWorldRuntimeInstance {
  step: (input?: StudioSimulationInput, dt?: number) => StudioSimulationSnapshot;
  getSnapshot: () => StudioSimulationSnapshot;
  getReplayHash: () => string;
  runHeadlessBot: (durationSec?: number, skillTier?: 'novice' | 'skilled') => StudioHeadlessBotResult;
  getCoPilotInput?: (skillTier?: 'novice' | 'skilled') => StudioSimulationInput | undefined;
}

export interface StudioDriverFairnessResult {
  findings: string[];
  metrics: Record<string, number | string | boolean>;
  passSummary: string;
}

export interface StudioWorldDriver {
  id: string;
  title: string;
  capabilityId: string;
  controlProfile: StudioControlProfile;
  aspectRatio: string;
  maxWidthClass?: string;
  maxStageHeightClass?: string;
  supportsSpriteViewer?: boolean;
  readyCopy: {
    description: string;
    ctaLabel: string;
    lostTitle: string;
  };
  matches: (
    pkg: GamePackageV2,
    resolvedParams: Record<string, Record<string, number | boolean | string>>
  ) => boolean;
  createRuntime: (pkg: GamePackageV2, options?: StudioSimulationOptions) => StudioWorldRuntimeInstance;
  evaluateFairness: (
    pkg: GamePackageV2,
    resolvedParams: Record<string, Record<string, number | boolean | string>>,
    skilledRes: StudioHeadlessBotResult,
    noviceRes: StudioHeadlessBotResult
  ) => StudioDriverFairnessResult;
  getDifficultyAdvice: (
    skilledStage1: StudioHeadlessBotResult,
    noviceStage1: StudioHeadlessBotResult
  ) => string[];
}
