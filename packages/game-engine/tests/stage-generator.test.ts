import { describe, it, expect } from 'vitest';
import {
  AbstractStageGenerator,
  DifficultyCurve,
  StageObjectiveTracker,
  createRng,
  type IStageModifier,
  type StageBlueprint,
  type StageObjective,
  type WorldProfile,
} from '../src/index';

type TestWorld = 'alpha' | 'beta';
type TestEncounter = 'crate' | 'drone';

class TestStageGenerator extends AbstractStageGenerator<TestWorld, TestEncounter> {
  protected buildStageObjectives(
    profile: WorldProfile<TestWorld, TestEncounter>,
    stageIndex: number,
  ): StageObjective[] {
    return [
      this.instantiateObjective(
        {
          id: 'smash',
          metricKey: 'smashes',
          baseTarget: 3,
          perStageScale: 2,
          formatLabel: (t) => `Smash ${t} targets`,
        },
        profile.order,
        stageIndex,
      ),
    ];
  }
}

const ALPHA_PROFILE: WorldProfile<TestWorld, TestEncounter> = {
  id: 'alpha',
  order: 1,
  name: 'Alpha Sector',
  shortName: 'Alpha',
  baseDistance: 600,
  baseSpeedMultiplier: 1.0,
  baseEncounterWeights: { crate: 3, drone: 1 },
  titleAdjectives: ['Blazing'],
  titleNouns: ['Run'],
  bossName: 'Alpha Warden',
  baseBossHp: 4,
};

describe('OOP Stage Generator Framework', () => {
  it('computes monotonic DifficultyCurve scaling with spawn gap floor', () => {
    const curve = new DifficultyCurve();
    const g0 = curve.computeGlobalIndex(1, 1, 3, 0);
    const g5 = curve.computeGlobalIndex(2, 3, 3, 0);
    const g50 = curve.computeGlobalIndex(5, 3, 3, 3);

    expect(g0).toBe(0);
    expect(g5).toBe(5);
    expect(curve.computeTargetDistance(600, 1, false)).toBe(600);
    expect(curve.computeTargetDistance(600, 3, true)).toBeGreaterThan(600);
    expect(curve.computeSpeedMultiplier(1, g5)).toBeGreaterThan(curve.computeSpeedMultiplier(1, g0));
    expect(curve.computeSpawnGapScale(g50)).toBe(0.7);
  });

  it('tracks StageObjectiveTracker progress cleanly', () => {
    const tracker = new StageObjectiveTracker([
      {
        id: 'obj-1',
        label: 'Collect 5 rings',
        metricKey: 'rings',
        targetValue: 5,
        currentValue: 0,
        completed: false,
      },
    ]);

    expect(tracker.areAllCompleted()).toBe(false);
    expect(tracker.recordDelta('rings', 3)).toHaveLength(0);
    expect(tracker.getCompletedCount()).toBe(0);
    const completed = tracker.recordDelta('rings', 4);
    expect(completed).toHaveLength(1);
    expect(completed[0]?.currentValue).toBe(5);
    expect(tracker.areAllCompleted()).toBe(true);
  });

  it('generates deterministic blueprints and composes IStageModifier strategies', () => {
    const bonusModifier: IStageModifier<TestWorld, TestEncounter> = {
      id: 'double-drone',
      apply(blueprint): StageBlueprint<TestWorld, TestEncounter> {
        return {
          ...blueprint,
          encounterWeights: {
            ...blueprint.encounterWeights,
            drone: blueprint.encounterWeights.drone * 2,
          },
        };
      },
    };

    const gen = new TestStageGenerator().registerWorld(ALPHA_PROFILE).addModifier(bonusModifier);
    const s1a = gen.generateStage('alpha', 1);
    const s1b = gen.generateStage('alpha', 1);
    const s3 = gen.generateStage('alpha', 3);

    expect(s1a).toEqual(s1b);
    expect(s1a.hasBoss).toBe(false);
    expect(s1a.encounterWeights.drone).toBe(2);
    expect(s3.hasBoss).toBe(true);
    expect(s3.bossName).toBe('Alpha Warden');
    expect(s3.bossHp).toBe(4);

    const rng = createRng('enc-test').next;
    const picked = gen.pickWeightedEncounter(s3, rng);
    expect(['crate', 'drone']).toContain(picked);
  });
});
