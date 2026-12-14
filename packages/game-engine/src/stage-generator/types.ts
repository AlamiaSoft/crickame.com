/**
 * Reusable Procedural Stage Generation Framework — Core Contracts
 *
 * Game-agnostic TypeScript interfaces designed so any arcade game
 * (runners, shooters, platformers, puzzle campaigns) can plug in its
 * own world profiles, encounter types, modifiers, and objectives without
 * hardcoding individual stages.
 */

export type StageDifficultyTier = 'intro' | 'standard' | 'intense' | 'boss';

export interface StageObjective {
  readonly id: string;
  readonly label: string;
  readonly metricKey: string;
  readonly targetValue: number;
  currentValue: number;
  completed: boolean;
}

export interface StageObjectiveTemplate {
  readonly id: string;
  readonly metricKey: string;
  readonly baseTarget: number;
  readonly perStageScale: number;
  readonly formatLabel: (target: number) => string;
}

export interface WorldProfile<TWorldId extends string, TEncounterKind extends string> {
  readonly id: TWorldId;
  readonly order: number; // 1-based world index
  readonly name: string;
  readonly shortName: string;
  readonly baseDistance: number;
  readonly baseSpeedMultiplier: number;
  readonly baseEncounterWeights: Readonly<Record<TEncounterKind, number>>;
  readonly titleAdjectives: readonly string[];
  readonly titleNouns: readonly string[];
  readonly bossName: string;
  readonly baseBossHp: number;
}

export interface StageBlueprint<TWorldId extends string, TEncounterKind extends string> {
  readonly stageId: string; // e.g. "highway-2"
  readonly stageCode: string; // e.g. "1-2"
  readonly worldId: TWorldId;
  readonly worldOrder: number;
  readonly stageIndex: number; // 1-based within world
  readonly stagesPerWorld: number;
  readonly title: string;
  readonly subtitle: string;
  readonly seed: number;
  readonly difficulty: StageDifficultyTier;
  readonly targetDistance: number;
  readonly speedMultiplier: number;
  readonly spawnGapScale: number; // < 1 means denser encounters
  readonly enemyAggression: number; // 0.8 .. 1.8
  readonly hasBoss: boolean;
  readonly bossName: string;
  readonly bossHp: number;
  readonly encounterWeights: Record<TEncounterKind, number>;
  readonly objectives: StageObjective[];
}

export interface StageGenerationOptions {
  readonly stagesPerWorld?: number;
  readonly lapIndex?: number;
  readonly seedSalt?: string;
  readonly forceBoss?: boolean;
}

export interface IStageModifier<TWorldId extends string, TEncounterKind extends string> {
  readonly id: string;
  apply(
    blueprint: StageBlueprint<TWorldId, TEncounterKind>,
    profile: WorldProfile<TWorldId, TEncounterKind>,
    rng: () => number,
  ): StageBlueprint<TWorldId, TEncounterKind>;
}

export interface BoundingBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface EntityUpdateContext {
  readonly dt: number;
  readonly scrollDx: number;
  readonly groundY: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly playerSpeed: number;
  readonly difficultyScale: number;
}
