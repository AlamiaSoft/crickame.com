/**
 * GAMEPAD.win — Concrete Hellfire Stage Generator (OOP)
 *
 * Extends the reusable AbstractStageGenerator framework with Hellfire Rider's
 * 5 World Profiles, encounter weights, procedural stage objectives, and
 * Strategy-pattern IStageModifiers—zero hardcoded individual stage tables!
 */

import {
  AbstractStageGenerator,
  DifficultyCurve,
  type IStageModifier,
  type StageBlueprint,
  type StageObjective,
  type StageObjectiveTemplate,
  type WorldProfile,
} from '@crickiq/game-engine';
import type { HellfireWorldId } from './hellfireWorlds';

export type HellfireEncounterKind =
  | 'rival_biker_charge'
  | 'leaper_ambush'
  | 'raider_pack'
  | 'stunt_chasm_ring'
  | 'grapple_sky_wraith'
  | 'glass_breach_blitz'
  | 'geyser_gauntlet'
  | 'barricade_biker_combo';

export type HellfireStageBlueprint = StageBlueprint<HellfireWorldId, HellfireEncounterKind>;

const OBJECTIVE_POOL: Record<string, StageObjectiveTemplate> = {
  smashes: {
    id: 'obj_smashes',
    metricKey: 'smashes',
    baseTarget: 6,
    perStageScale: 2,
    formatLabel: (t) => `Smash ${t} Enemies`,
  },
  flips: {
    id: 'obj_flips',
    metricKey: 'flips',
    baseTarget: 3,
    perStageScale: 1,
    formatLabel: (t) => `Land ${t} Backflip${t > 1 ? 's' : ''}`,
  },
  grazes: {
    id: 'obj_grazes',
    metricKey: 'grazes',
    baseTarget: 3,
    perStageScale: 1,
    formatLabel: (t) => `${t} Close-Call Grazes`,
  },
  rings: {
    id: 'obj_rings',
    metricKey: 'rings',
    baseTarget: 4,
    perStageScale: 1,
    formatLabel: (t) => `Clear ${t} Fire Rings`,
  },
  orbs: {
    id: 'obj_orbs',
    metricKey: 'orbs',
    baseTarget: 14,
    perStageScale: 4,
    formatLabel: (t) => `Collect ${t} Soul Embers`,
  },
};

/**
 * Strategy Modifier 1: Escalates enemy biker & leaper encounter weights on
 * intense stages (Stage 2+) so every stage feels noticeably more dynamic.
 */
class EnemyEscalationModifier implements IStageModifier<HellfireWorldId, HellfireEncounterKind> {
  public readonly id = 'hellfire-enemy-escalation';

  public apply(
    blueprint: HellfireStageBlueprint,
    _profile: WorldProfile<HellfireWorldId, HellfireEncounterKind>,
  ): HellfireStageBlueprint {
    const weights = { ...blueprint.encounterWeights };
    if (blueprint.stageIndex >= 2) {
      weights.rival_biker_charge = (weights.rival_biker_charge ?? 0) + 1.1;
      weights.leaper_ambush = (weights.leaper_ambush ?? 0) + 1.0;
      weights.raider_pack = (weights.raider_pack ?? 0) + 0.85;
    }
    if (blueprint.hasBoss) {
      // During Boss arenas, give extra grapple/ramp opportunities to charge Penance!
      weights.grapple_sky_wraith = (weights.grapple_sky_wraith ?? 0) + 1.2;
      weights.stunt_chasm_ring = (weights.stunt_chasm_ring ?? 0) + 0.8;
    }
    return {
      ...blueprint,
      encounterWeights: weights,
    };
  }
}

/**
 * Strategy Modifier 2: Gives Boss finale stages slightly wider spacing so
 * deflecting boss fireballs + dodging leaping enemies stays readable & fair.
 */
class BossFairSpacingModifier implements IStageModifier<HellfireWorldId, HellfireEncounterKind> {
  public readonly id = 'hellfire-boss-fair-spacing';

  public apply(blueprint: HellfireStageBlueprint): HellfireStageBlueprint {
    if (!blueprint.hasBoss) return blueprint;
    return {
      ...blueprint,
      spawnGapScale: Number(Math.min(1.12, blueprint.spawnGapScale + 0.14).toFixed(3)),
    };
  }
}

export class HellfireStageGenerator extends AbstractStageGenerator<HellfireWorldId, HellfireEncounterKind> {
  constructor() {
    super({
      defaultStagesPerWorld: 3,
      curve: new DifficultyCurve({
        distanceGrowthPerStage: 0.14,
        speedGrowthPerStage: 0.05,
        gapShrinkPerStage: 0.048,
        minGapScale: 0.72,
      }),
    });

    this.registerDefaultWorlds();
    this.addModifier(new EnemyEscalationModifier());
    this.addModifier(new BossFairSpacingModifier());
  }

  private registerDefaultWorlds(): void {
    this.registerWorld({
      id: 'highway',
      order: 1,
      name: 'Midnight Highway',
      shortName: 'Highway',
      baseDistance: 1520,
      baseSpeedMultiplier: 1.0,
      bossName: 'Highway Warden',
      baseBossHp: 4,
      titleAdjectives: ['Blazing', 'Midnight', 'Scorched', 'Turbo', 'Ashen'],
      titleNouns: ['Freeway', 'Outlaw Run', 'Canyon Dash', 'Biker Blitz', 'Inferno Mile'],
      baseEncounterWeights: {
        rival_biker_charge: 2.6,
        leaper_ambush: 2.0,
        raider_pack: 1.1,
        stunt_chasm_ring: 2.2,
        grapple_sky_wraith: 1.4,
        glass_breach_blitz: 0,
        geyser_gauntlet: 0,
        barricade_biker_combo: 1.8,
      },
    });

    this.registerWorld({
      id: 'skyscraper',
      order: 2,
      name: 'Obsidian Skyscraper',
      shortName: 'Skyscraper',
      baseDistance: 1480,
      baseSpeedMultiplier: 1.07,
      bossName: 'Skyline Warden',
      baseBossHp: 4,
      titleAdjectives: ['Vertical', 'Shattered', 'Neon', 'Obsidian', 'Glass'],
      titleNouns: ['Ascent', 'Curtain Wall', 'Spire Leap', 'Rooftop Raid', 'Drop Zone'],
      baseEncounterWeights: {
        rival_biker_charge: 1.3,
        leaper_ambush: 1.9,
        raider_pack: 1.8,
        stunt_chasm_ring: 1.0,
        grapple_sky_wraith: 2.4,
        glass_breach_blitz: 2.8,
        geyser_gauntlet: 0,
        barricade_biker_combo: 0.7,
      },
    });

    this.registerWorld({
      id: 'bridge',
      order: 3,
      name: 'Brimstone Bridge',
      shortName: 'Bridge',
      baseDistance: 1640,
      baseSpeedMultiplier: 1.13,
      bossName: 'Magma Warden',
      baseBossHp: 5,
      titleAdjectives: ['Molten', 'Brimstone', 'Iron', 'Erupting', 'Searing'],
      titleNouns: ['Span', 'Suspension', 'Overpass', 'Lava Run', 'Geyser Crossing'],
      baseEncounterWeights: {
        rival_biker_charge: 2.1,
        leaper_ambush: 2.1,
        raider_pack: 1.4,
        stunt_chasm_ring: 2.1,
        grapple_sky_wraith: 1.6,
        glass_breach_blitz: 0,
        geyser_gauntlet: 2.8,
        barricade_biker_combo: 1.2,
      },
    });

    this.registerWorld({
      id: 'cemetery',
      order: 4,
      name: 'Cursed Catacombs',
      shortName: 'Catacombs',
      baseDistance: 1720,
      baseSpeedMultiplier: 1.19,
      bossName: 'Crypt Warden',
      baseBossHp: 5,
      titleAdjectives: ['Spectral', 'Cursed', 'Phantom', 'Haunted', 'Graveyard'],
      titleNouns: ['Crypts', 'Soul Hunt', 'Wraith Ambush', 'Mausoleum', 'Bone Trail'],
      baseEncounterWeights: {
        rival_biker_charge: 1.5,
        leaper_ambush: 2.7,
        raider_pack: 2.5,
        stunt_chasm_ring: 1.3,
        grapple_sky_wraith: 2.2,
        glass_breach_blitz: 0,
        geyser_gauntlet: 0.6,
        barricade_biker_combo: 1.8,
      },
    });

    this.registerWorld({
      id: 'citadel',
      order: 5,
      name: "Hell's Citadel",
      shortName: 'Citadel',
      baseDistance: 1860,
      baseSpeedMultiplier: 1.24,
      bossName: 'Demon Overlord',
      baseBossHp: 6,
      titleAdjectives: ['Infernal', 'Volcanic', 'Doomsday', 'Abyssal', 'Obsidian'],
      titleNouns: ['Citadel', 'Throne Road', 'Brimstone Gate', 'Reckoning', 'Hellgate'],
      baseEncounterWeights: {
        rival_biker_charge: 2.4,
        leaper_ambush: 2.5,
        raider_pack: 2.2,
        stunt_chasm_ring: 1.7,
        grapple_sky_wraith: 2.0,
        glass_breach_blitz: 0.6,
        geyser_gauntlet: 1.8,
        barricade_biker_combo: 1.7,
      },
    });
  }

  protected override buildStageObjectives(
    profile: WorldProfile<HellfireWorldId, HellfireEncounterKind>,
    stageIndex: number,
    _stagesPerWorld: number,
    hasBoss: boolean,
    rng: () => number,
  ): StageObjective[] {
    if (hasBoss) {
      return [
        {
          id: 'obj_boss',
          metricKey: 'boss_defeated',
          targetValue: 1,
          currentValue: 0,
          completed: false,
          label: `Banish ${profile.bossName}`,
        },
        this.instantiateObjective(OBJECTIVE_POOL.smashes!, profile.order, Math.max(1, stageIndex - 1)),
      ];
    }

    const keys = ['smashes', 'flips', 'grazes', 'rings', 'orbs'] as const;
    const firstIdx = Math.floor(rng() * keys.length);
    const secondIdx = (firstIdx + 1 + Math.floor(rng() * (keys.length - 1))) % keys.length;
    const firstKey = keys[firstIdx] ?? 'smashes';
    const secondKey = keys[secondIdx] ?? 'flips';
    const primary = this.instantiateObjective(OBJECTIVE_POOL[firstKey]!, profile.order, stageIndex);
    const secondary = this.instantiateObjective(OBJECTIVE_POOL[secondKey]!, profile.order, stageIndex);

    return stageIndex === 1 ? [primary] : [primary, secondary];
  }
}

export const hellfireStageGenerator = new HellfireStageGenerator();
