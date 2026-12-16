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
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle';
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
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle';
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
  worldMode?: 'vertical_climb' | 'side_scroll' | 'grid_puzzle';
  distanceReachedPx?: number;
  collectiblesCollected?: number;
  enemiesDefeated?: number;
  goalReached?: boolean;
  puzzleSolved?: boolean;
  uniqueSolutionVerified?: boolean;
  movesTaken?: number;
}
