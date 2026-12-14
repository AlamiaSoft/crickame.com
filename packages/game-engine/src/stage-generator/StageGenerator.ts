/**
 * Reusable Procedural Stage Generator, Difficulty Curve & Objective Tracker
 *
 * Uses Template Method + Strategy (IStageModifier) OOP patterns so any game
 * can deterministically generate escalating stages across worlds without
 * hardcoding individual levels.
 */

import { hashSeed, mulberry32 } from '../prng';
import type {
  IStageModifier,
  StageBlueprint,
  StageDifficultyTier,
  StageGenerationOptions,
  StageObjective,
  StageObjectiveTemplate,
  WorldProfile,
} from './types';

export class DifficultyCurve {
  private readonly distanceGrowthPerStage: number;
  private readonly speedGrowthPerStage: number;
  private readonly gapShrinkPerStage: number;
  private readonly minGapScale: number;

  constructor(config?: {
    distanceGrowthPerStage?: number;
    speedGrowthPerStage?: number;
    gapShrinkPerStage?: number;
    minGapScale?: number;
  }) {
    this.distanceGrowthPerStage = config?.distanceGrowthPerStage ?? 0.14;
    this.speedGrowthPerStage = config?.speedGrowthPerStage ?? 0.055;
    this.gapShrinkPerStage = config?.gapShrinkPerStage ?? 0.055;
    this.minGapScale = config?.minGapScale ?? 0.7;
  }

  public computeGlobalIndex(worldOrder: number, stageIndex: number, stagesPerWorld: number, lapIndex = 0): number {
    return lapIndex * (stagesPerWorld * 5) + (worldOrder - 1) * stagesPerWorld + (stageIndex - 1);
  }

  public computeTargetDistance(baseDistance: number, stageIndex: number, isBossStage: boolean): number {
    const scale = 1 + (stageIndex - 1) * this.distanceGrowthPerStage + (isBossStage ? 0.12 : 0);
    return Math.round((baseDistance * scale) / 10) * 10;
  }

  public computeSpeedMultiplier(baseSpeedMult: number, globalIndex: number): number {
    return Number((baseSpeedMult + Math.min(0.45, globalIndex * this.speedGrowthPerStage * 0.45)).toFixed(3));
  }

  public computeSpawnGapScale(globalIndex: number): number {
    return Number(Math.max(this.minGapScale, 1 - globalIndex * this.gapShrinkPerStage * 0.42).toFixed(3));
  }

  public computeEnemyAggression(globalIndex: number): number {
    return Number(Math.min(1.85, 0.9 + globalIndex * 0.065).toFixed(2));
  }

  public classifyTier(stageIndex: number, stagesPerWorld: number, hasBoss: boolean): StageDifficultyTier {
    if (hasBoss) return 'boss';
    if (stageIndex <= 1) return 'intro';
    if (stageIndex >= stagesPerWorld - 1) return 'intense';
    return 'standard';
  }
}

export class StageObjectiveTracker {
  private objectives: StageObjective[];

  constructor(objectives: ReadonlyArray<StageObjective>) {
    this.objectives = objectives.map((o) => ({ ...o }));
  }

  public recordDelta(metricKey: string, delta = 1): StageObjective[] {
    const newlyCompleted: StageObjective[] = [];
    for (const obj of this.objectives) {
      if (obj.metricKey !== metricKey || obj.completed) continue;
      obj.currentValue = Math.min(obj.targetValue, obj.currentValue + delta);
      if (obj.currentValue >= obj.targetValue) {
        obj.completed = true;
        newlyCompleted.push({ ...obj });
      }
    }
    return newlyCompleted;
  }

  public setMetric(metricKey: string, value: number): StageObjective[] {
    const newlyCompleted: StageObjective[] = [];
    for (const obj of this.objectives) {
      if (obj.metricKey !== metricKey || obj.completed) continue;
      obj.currentValue = Math.min(obj.targetValue, Math.max(obj.currentValue, value));
      if (obj.currentValue >= obj.targetValue) {
        obj.completed = true;
        newlyCompleted.push({ ...obj });
      }
    }
    return newlyCompleted;
  }

  public getSnapshot(): StageObjective[] {
    return this.objectives.map((o) => ({ ...o }));
  }

  public getCompletedCount(): number {
    return this.objectives.filter((o) => o.completed).length;
  }

  public areAllCompleted(): boolean {
    return this.objectives.length > 0 && this.objectives.every((o) => o.completed);
  }
}

export abstract class AbstractStageGenerator<TWorldId extends string, TEncounterKind extends string> {
  protected readonly worlds = new Map<TWorldId, WorldProfile<TWorldId, TEncounterKind>>();
  protected readonly modifiers: Array<IStageModifier<TWorldId, TEncounterKind>> = [];
  protected readonly curve: DifficultyCurve;
  protected readonly defaultStagesPerWorld: number;

  constructor(options?: { curve?: DifficultyCurve; defaultStagesPerWorld?: number }) {
    this.curve = options?.curve ?? new DifficultyCurve();
    this.defaultStagesPerWorld = options?.defaultStagesPerWorld ?? 3;
  }

  public registerWorld(profile: WorldProfile<TWorldId, TEncounterKind>): this {
    this.worlds.set(profile.id, profile);
    return this;
  }

  public addModifier(modifier: IStageModifier<TWorldId, TEncounterKind>): this {
    this.modifiers.push(modifier);
    return this;
  }

  public getWorldProfile(worldId: TWorldId): WorldProfile<TWorldId, TEncounterKind> {
    const found = this.worlds.get(worldId);
    if (!found) {
      const first = this.worlds.values().next().value;
      if (!first) {
        throw new Error(`No worlds registered in StageGenerator for "${worldId}"`);
      }
      return first;
    }
    return found;
  }

  public getRegisteredWorlds(): WorldProfile<TWorldId, TEncounterKind>[] {
    return Array.from(this.worlds.values()).sort((a, b) => a.order - b.order);
  }

  /**
   * Template Method: Deterministically generates a StageBlueprint for any
   * (worldId, stageIndex) pair without hardcoding individual stage tables.
   */
  public generateStage(
    worldId: TWorldId,
    stageIndex: number,
    options?: StageGenerationOptions,
  ): StageBlueprint<TWorldId, TEncounterKind> {
    const profile = this.getWorldProfile(worldId);
    const stagesPerWorld = Math.max(1, options?.stagesPerWorld ?? this.defaultStagesPerWorld);
    const clampedStage = Math.max(1, Math.floor(stageIndex));
    const lapIndex = Math.max(0, options?.lapIndex ?? 0);
    const salt = options?.seedSalt ?? 'campaign-v1';

    const seed = hashSeed(`stage:${profile.id}:${clampedStage}:lap${lapIndex}:${salt}`);
    const rng = mulberry32(seed);

    const globalIndex = this.curve.computeGlobalIndex(profile.order, clampedStage, stagesPerWorld, lapIndex);
    const hasBoss = options?.forceBoss ?? this.shouldSpawnBoss(profile, clampedStage, stagesPerWorld);
    const difficulty = this.curve.classifyTier(clampedStage, stagesPerWorld, hasBoss);

    const adj = profile.titleAdjectives[Math.floor(rng() * profile.titleAdjectives.length)] ?? 'Blazing';
    const noun = profile.titleNouns[Math.floor(rng() * profile.titleNouns.length)] ?? 'Gauntlet';
    const title = hasBoss ? `${profile.bossName} Showdown` : `${adj} ${noun}`;

    const encounterWeights = this.computeEncounterWeights(profile, clampedStage, stagesPerWorld, rng);
    const objectives = this.buildStageObjectives(profile, clampedStage, stagesPerWorld, hasBoss, rng);

    let blueprint: StageBlueprint<TWorldId, TEncounterKind> = {
      stageId: `${profile.id}-${clampedStage}`,
      stageCode: `${profile.order}-${clampedStage}`,
      worldId: profile.id,
      worldOrder: profile.order,
      stageIndex: clampedStage,
      stagesPerWorld,
      title,
      subtitle: this.buildSubtitle(profile, difficulty, hasBoss),
      seed,
      difficulty,
      targetDistance: this.curve.computeTargetDistance(profile.baseDistance, clampedStage, hasBoss),
      speedMultiplier: this.curve.computeSpeedMultiplier(profile.baseSpeedMultiplier, globalIndex),
      spawnGapScale: this.curve.computeSpawnGapScale(globalIndex),
      enemyAggression: this.curve.computeEnemyAggression(globalIndex),
      hasBoss,
      bossName: profile.bossName,
      bossHp: hasBoss ? Math.max(2, profile.baseBossHp + lapIndex) : 0,
      encounterWeights,
      objectives,
    };

    for (const modifier of this.modifiers) {
      blueprint = modifier.apply(blueprint, profile, rng);
    }

    return blueprint;
  }

  public generateWorldStages(
    worldId: TWorldId,
    stagesPerWorld = this.defaultStagesPerWorld,
    seedSalt?: string,
  ): StageBlueprint<TWorldId, TEncounterKind>[] {
    const stages: StageBlueprint<TWorldId, TEncounterKind>[] = [];
    for (let i = 1; i <= stagesPerWorld; i += 1) {
      stages.push(this.generateStage(worldId, i, { stagesPerWorld, seedSalt }));
    }
    return stages;
  }

  /**
   * Utility for weighted encounter picking using a StageBlueprint's weights.
   */
  public pickWeightedEncounter(
    blueprint: StageBlueprint<TWorldId, TEncounterKind>,
    rng: () => number,
  ): TEncounterKind {
    const entries = Object.entries(blueprint.encounterWeights) as Array<[TEncounterKind, number]>;
    if (entries.length === 0) {
      throw new Error(`No encounter weights defined for stage "${blueprint.stageId}"`);
    }
    const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
    if (total <= 0) {
      return entries[0]![0];
    }
    let roll = rng() * total;
    for (const [kind, weight] of entries) {
      const w = Math.max(0, weight);
      if (roll < w) return kind;
      roll -= w;
    }
    return entries[entries.length - 1]![0];
  }

  protected shouldSpawnBoss(
    _profile: WorldProfile<TWorldId, TEncounterKind>,
    stageIndex: number,
    stagesPerWorld: number,
  ): boolean {
    return stageIndex >= stagesPerWorld;
  }

  protected computeEncounterWeights(
    profile: WorldProfile<TWorldId, TEncounterKind>,
    _stageIndex: number,
    _stagesPerWorld: number,
    _rng: () => number,
  ): Record<TEncounterKind, number> {
    return { ...profile.baseEncounterWeights };
  }

  protected buildSubtitle(
    profile: WorldProfile<TWorldId, TEncounterKind>,
    difficulty: StageDifficultyTier,
    hasBoss: boolean,
  ): string {
    if (hasBoss) return `Defeat ${profile.bossName} to conquer ${profile.shortName}`;
    if (difficulty === 'intro') return `Ignition run through ${profile.name}`;
    if (difficulty === 'intense') return `High-speed ambush & stunt gauntlet`;
    return `Escalating hazards across ${profile.name}`;
  }

  protected instantiateObjective(
    template: StageObjectiveTemplate,
    worldOrder: number,
    stageIndex: number,
  ): StageObjective {
    const targetValue = Math.max(1, Math.round(template.baseTarget + (worldOrder - 1) * template.perStageScale + (stageIndex - 1) * template.perStageScale));
    return {
      id: template.id,
      metricKey: template.metricKey,
      targetValue,
      currentValue: 0,
      completed: false,
      label: template.formatLabel(targetValue),
    };
  }

  protected abstract buildStageObjectives(
    profile: WorldProfile<TWorldId, TEncounterKind>,
    stageIndex: number,
    stagesPerWorld: number,
    hasBoss: boolean,
    rng: () => number,
  ): StageObjective[];
}
