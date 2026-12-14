import {
  createPolyTable,
  minDistToEdges,
  pointInPolygon,
  PolyShapeKind,
  PolyTable,
} from './polyArena';
import {
  AbstractStageGenerator,
  DifficultyCurve,
  getDailyNumber,
  getTodayUTCDateString,
  hashString,
  mulberry32,
  StageBlueprint,
  StageObjective,
  StageObjectiveTemplate,
  WorldProfile,
} from './stageGenerator';

export const PRISM_VAULT_W = 600;
export const PRISM_VAULT_H = 660;
export const PRISM_ARENA = { x: 24, y: 24, w: 552, h: 612 } as const;

export type PrismWorldId =
  | 'SAPPHIRE_ATRIUM'
  | 'SOLAR_FOUNDRY'
  | 'EMERALD_CONDUIT'
  | 'OBSIDIAN_CITADEL';

export type PrismEncounterKind =
  | 'STANDARD'
  | 'RICOCHET_LAB'
  | 'NOVA_SANCTUM'
  | 'APEX_VAULT';

export type PrismKind = 'CRYSTAL' | 'NOVA' | 'ARMOR' | 'SPLITTER' | 'BOSS';

export type PrismFormationKind =
  | 'ARCH'
  | 'DIAMOND_CORE'
  | 'TWIN_SPIRES'
  | 'CHEVRON'
  | 'RING_CROWN'
  | 'FORTRESS';

export type PrismGameMode = 'CAMPAIGN' | 'DAILY' | 'ENDLESS';

export interface PrismWorldTheme {
  id: PrismWorldId;
  name: string;
  tagline: string;
  floorInnerHex: string;
  floorOuterHex: string;
  gridRgba: string;
  railHex: string;
  railEmissiveHex: string;
  accentHex: string;
  secondaryHex: string;
  drainHex: string;
  bgHex: number;
  fogHex: number;
  keyLightHex: number;
  rimLightHex: number;
  backdropAccentHex: number;
  preferredShapes: PolyShapeKind[];
}

export interface PrismPlacementSpec {
  id: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  sides: number;
  kind: PrismKind;
  rot: number;
}

export interface PrismVaultPayload {
  stageNum: number;
  worldIndex: number;
  subStage: number;
  stageCode: string;
  polyKind: PolyShapeKind;
  poly: PolyTable;
  formation: PrismFormationKind;
  formationLabel: string;
  prisms: PrismPlacementSpec[];
  maxShots: number;
  parShots: number;
  theme: PrismWorldTheme;
  isBossVault: boolean;
  dailyDate?: string;
  dailyNumber?: number;
}

export interface PrismVaultBlueprint {
  readonly base: StageBlueprint<PrismWorldId, PrismEncounterKind>;
  readonly seed: number;
  readonly title: string;
  readonly subtitle: string;
  readonly objectives: StageObjective[];
  readonly payload: PrismVaultPayload;
}

export const PRISM_WORLD_THEMES: Record<PrismWorldId, PrismWorldTheme> = {
  SAPPHIRE_ATRIUM: {
    id: 'SAPPHIRE_ATRIUM',
    name: 'Sapphire Atrium',
    tagline: 'Crystalline bank acoustics & clean geometric facets',
    floorInnerHex: '#0f1c38',
    floorOuterHex: '#080e1e',
    gridRgba: 'rgba(56, 189, 248, 0.08)',
    railHex: '#22d3ee',
    railEmissiveHex: '#0891b2',
    accentHex: '#38bdf8',
    secondaryHex: '#a78bfa',
    drainHex: '#fb7185',
    bgHex: 0x050914,
    fogHex: 0x050914,
    keyLightHex: 0xd8f3ff,
    rimLightHex: 0x38bdf8,
    backdropAccentHex: 0x0284c7,
    preferredShapes: ['OCTAGON', 'HEXAGON', 'SHIELD'],
  },
  SOLAR_FOUNDRY: {
    id: 'SOLAR_FOUNDRY',
    name: 'Solar Foundry',
    tagline: 'Volatile Nova prisms & tight diamond deflection rails',
    floorInnerHex: '#24150e',
    floorOuterHex: '#100908',
    gridRgba: 'rgba(251, 191, 36, 0.08)',
    railHex: '#fbbf24',
    railEmissiveHex: '#d97706',
    accentHex: '#f59e0b',
    secondaryHex: '#fb7185',
    drainHex: '#f43f5e',
    bgHex: 0x0f0806,
    fogHex: 0x0f0806,
    keyLightHex: 0xffedd5,
    rimLightHex: 0xf59e0b,
    backdropAccentHex: 0xd97706,
    preferredShapes: ['DIAMOND_CUT', 'HOURGLASS', 'HEXAGON'],
  },
  EMERALD_CONDUIT: {
    id: 'EMERALD_CONDUIT',
    name: 'Emerald Conduit',
    tagline: 'Multi-orb Splitter cascades & high-speed paddle rallies',
    floorInnerHex: '#0a2220',
    floorOuterHex: '#051112',
    gridRgba: 'rgba(52, 211, 153, 0.08)',
    railHex: '#34d399',
    railEmissiveHex: '#059669',
    accentHex: '#10b981',
    secondaryHex: '#22d3ee',
    drainHex: '#fb7185',
    bgHex: 0x040f10,
    fogHex: 0x040f10,
    keyLightHex: 0xd1fae5,
    rimLightHex: 0x10b981,
    backdropAccentHex: 0x059669,
    preferredShapes: ['HOURGLASS', 'SHIELD', 'OCTAGON'],
  },
  OBSIDIAN_CITADEL: {
    id: 'OBSIDIAN_CITADEL',
    name: 'Obsidian Citadel',
    tagline: 'Armored crystal bastions & Apex Core sanctums',
    floorInnerHex: '#1b1130',
    floorOuterHex: '#0a0715',
    gridRgba: 'rgba(192, 132, 252, 0.085)',
    railHex: '#c084fc',
    railEmissiveHex: '#9333ea',
    accentHex: '#a855f7',
    secondaryHex: '#f472b6',
    drainHex: '#f43f5e',
    bgHex: 0x090612,
    fogHex: 0x090612,
    keyLightHex: 0xf3e8ff,
    rimLightHex: 0xc084fc,
    backdropAccentHex: 0x7e22ce,
    preferredShapes: ['CLASSIC_BEVEL', 'DIAMOND_CUT', 'OCTAGON'],
  },
};

export const PRISM_WORLD_ORDER: PrismWorldId[] = [
  'SAPPHIRE_ATRIUM',
  'SOLAR_FOUNDRY',
  'EMERALD_CONDUIT',
  'OBSIDIAN_CITADEL',
];

const FORMATION_LABELS: Record<PrismFormationKind, string> = {
  ARCH: 'Cathedral Arch',
  DIAMOND_CORE: 'Diamond Core',
  TWIN_SPIRES: 'Twin Spires',
  CHEVRON: 'Deflector Chevron',
  RING_CROWN: 'Orbital Crown',
  FORTRESS: 'Crystal Citadel',
};

export const ALL_PRISM_SHAPES: PolyShapeKind[] = [
  'OCTAGON',
  'HEXAGON',
  'DIAMOND_CUT',
  'HOURGLASS',
  'SHIELD',
  'CLASSIC_BEVEL',
];

interface CuratedVaultRecipe {
  title: string;
  subtitle: string;
  world: PrismWorldId;
  shape: PolyShapeKind;
  formation: PrismFormationKind;
  encounter: PrismEncounterKind;
  maxShots: number;
  parShots: number;
  baseHp: number;
}

const CAMPAIGN_RECIPES: CuratedVaultRecipe[] = [
  // World 1: Sapphire Atrium
  {
    title: 'First Refraction',
    subtitle: 'Bank off the upper octagonal bevels for instant 2× charge',
    world: 'SAPPHIRE_ATRIUM',
    shape: 'OCTAGON',
    formation: 'ARCH',
    encounter: 'STANDARD',
    maxShots: 8,
    parShots: 4,
    baseHp: 2,
  },
  {
    title: 'Hexagonal Mirror',
    subtitle: 'Thread the side walls to ignite the twin Splitter relays',
    world: 'SAPPHIRE_ATRIUM',
    shape: 'HEXAGON',
    formation: 'TWIN_SPIRES',
    encounter: 'RICOCHET_LAB',
    maxShots: 8,
    parShots: 4,
    baseHp: 2,
  },
  {
    title: 'Atrium Sovereign',
    subtitle: 'World 1 Finale · Shatter the Sapphire Apex Core',
    world: 'SAPPHIRE_ATRIUM',
    shape: 'SHIELD',
    formation: 'RING_CROWN',
    encounter: 'APEX_VAULT',
    maxShots: 9,
    parShots: 5,
    baseHp: 3,
  },
  // World 2: Solar Foundry
  {
    title: 'Amber Kiln',
    subtitle: 'Chain Nova prisms inside the razor-angled Diamond Cut',
    world: 'SOLAR_FOUNDRY',
    shape: 'DIAMOND_CUT',
    formation: 'DIAMOND_CORE',
    encounter: 'NOVA_SANCTUM',
    maxShots: 8,
    parShots: 4,
    baseHp: 3,
  },
  {
    title: 'Pinch Crucible',
    subtitle: 'Use the Hourglass waist for rapid double-bank combos',
    world: 'SOLAR_FOUNDRY',
    shape: 'HOURGLASS',
    formation: 'CHEVRON',
    encounter: 'RICOCHET_LAB',
    maxShots: 9,
    parShots: 5,
    baseHp: 3,
  },
  {
    title: 'Helios Reactor',
    subtitle: 'World 2 Finale · Detonate the Solar Apex Core',
    world: 'SOLAR_FOUNDRY',
    shape: 'HEXAGON',
    formation: 'FORTRESS',
    encounter: 'APEX_VAULT',
    maxShots: 10,
    parShots: 5,
    baseHp: 4,
  },
  // World 3: Emerald Conduit
  {
    title: 'Cascade Relay',
    subtitle: 'Multiply orbs across the Hourglass chamber and rally',
    world: 'EMERALD_CONDUIT',
    shape: 'HOURGLASS',
    formation: 'TWIN_SPIRES',
    encounter: 'STANDARD',
    maxShots: 9,
    parShots: 5,
    baseHp: 4,
  },
  {
    title: 'Jade Pavilion',
    subtitle: 'Precision upper-rail shots pierce behind Armored guards',
    world: 'EMERALD_CONDUIT',
    shape: 'SHIELD',
    formation: 'ARCH',
    encounter: 'RICOCHET_LAB',
    maxShots: 9,
    parShots: 5,
    baseHp: 4,
  },
  {
    title: 'Veridian Nexus',
    subtitle: 'World 3 Finale · Fracture the Emerald Apex Core',
    world: 'EMERALD_CONDUIT',
    shape: 'OCTAGON',
    formation: 'RING_CROWN',
    encounter: 'APEX_VAULT',
    maxShots: 10,
    parShots: 6,
    baseHp: 5,
  },
  // World 4: Obsidian Citadel
  {
    title: 'Obsidian Rampart',
    subtitle: 'Heavy Armored shields fall fast to 3× and 4× charged banks',
    world: 'OBSIDIAN_CITADEL',
    shape: 'CLASSIC_BEVEL',
    formation: 'FORTRESS',
    encounter: 'NOVA_SANCTUM',
    maxShots: 10,
    parShots: 5,
    baseHp: 5,
  },
  {
    title: 'Void Refractor',
    subtitle: 'High-angle Diamond flanks unlock the inner Splitter vault',
    world: 'OBSIDIAN_CITADEL',
    shape: 'DIAMOND_CUT',
    formation: 'CHEVRON',
    encounter: 'RICOCHET_LAB',
    maxShots: 10,
    parShots: 6,
    baseHp: 5,
  },
  {
    title: 'Crown of Prisms',
    subtitle: 'Final Citadel Vault · Conquer the Obsidian Apex Sovereign',
    world: 'OBSIDIAN_CITADEL',
    shape: 'OCTAGON',
    formation: 'DIAMOND_CORE',
    encounter: 'APEX_VAULT',
    maxShots: 11,
    parShots: 6,
    baseHp: 6,
  },
];

export const PRISM_CAMPAIGN_COUNT = CAMPAIGN_RECIPES.length;

function pickItem<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function makeCandidateGrid(
  formation: PrismFormationKind,
  cx: number,
  topY: number,
  spanX: number,
  spanY: number,
  density: number
): Array<{ x: number; y: number; role: 'CORE' | 'RING' | 'GUARD' | 'FLANK' }> {
  const pts: Array<{ x: number; y: number; role: 'CORE' | 'RING' | 'GUARD' | 'FLANK' }> = [];

  switch (formation) {
    case 'ARCH': {
      const rings = 3;
      for (let r = 0; r < rings; r++) {
        const count = 5 + r * 2;
        const radX = spanX * (0.28 + r * 0.24);
        const radY = spanY * (0.24 + r * 0.22);
        const baseCy = topY + spanY * 0.78;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.5 : i / (count - 1);
          const ang = Math.PI + t * Math.PI;
          pts.push({
            x: cx + Math.cos(ang) * radX,
            y: baseCy + Math.sin(ang) * radY,
            role: r === 0 && i === Math.floor(count / 2) ? 'CORE' : r === 2 ? 'GUARD' : 'RING',
          });
        }
      }
      pts.push({ x: cx, y: topY + spanY * 0.58, role: 'CORE' });
      break;
    }

    case 'DIAMOND_CORE': {
      const cy = topY + spanY * 0.48;
      pts.push({ x: cx, y: cy, role: 'CORE' });
      const inner = 6;
      for (let i = 0; i < inner; i++) {
        const ang = (Math.PI * 2 * i) / inner - Math.PI / 2;
        pts.push({
          x: cx + Math.cos(ang) * spanX * 0.28,
          y: cy + Math.sin(ang) * spanY * 0.24,
          role: 'RING',
        });
      }
      const outer = 10 + Math.round(density * 2);
      for (let i = 0; i < outer; i++) {
        const ang = (Math.PI * 2 * i) / outer - Math.PI / 2;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const norm = Math.abs(c) + Math.abs(s) || 1;
        pts.push({
          x: cx + (c / norm) * spanX * 0.78,
          y: cy + (s / norm) * spanY * 0.56,
          role: i % 2 === 0 ? 'GUARD' : 'FLANK',
        });
      }
      break;
    }

    case 'TWIN_SPIRES': {
      const rows = 4 + (density > 0.55 ? 1 : 0);
      const colOffsets = [-0.46, -0.25, 0.25, 0.46];
      for (let r = 0; r < rows; r++) {
        const y = topY + spanY * (0.1 + (r / Math.max(1, rows - 1)) * 0.78);
        for (const co of colOffsets) {
          pts.push({
            x: cx + co * spanX,
            y,
            role: Math.abs(co) < 0.3 && r === 1 ? 'RING' : r === rows - 1 ? 'GUARD' : 'FLANK',
          });
        }
      }
      pts.push({ x: cx, y: topY + spanY * 0.14, role: 'CORE' });
      pts.push({ x: cx, y: topY + spanY * 0.38, role: 'RING' });
      break;
    }

    case 'CHEVRON': {
      const layers = 3;
      for (let l = 0; l < layers; l++) {
        const halfSteps = 3;
        const apexY = topY + spanY * (0.24 + l * 0.24);
        pts.push({ x: cx, y: apexY, role: l === 0 ? 'CORE' : 'RING' });
        for (let s = 1; s <= halfSteps; s++) {
          const dx = s * spanX * 0.24;
          const dy = -s * spanY * 0.08 + l * 14;
          pts.push({ x: cx - dx, y: apexY + dy, role: l === 2 ? 'GUARD' : 'FLANK' });
          pts.push({ x: cx + dx, y: apexY + dy, role: l === 2 ? 'GUARD' : 'FLANK' });
        }
      }
      break;
    }

    case 'RING_CROWN': {
      const cy = topY + spanY * 0.48;
      pts.push({ x: cx, y: cy, role: 'CORE' });
      const innerCount = 6;
      for (let i = 0; i < innerCount; i++) {
        const ang = (Math.PI * 2 * i) / innerCount;
        pts.push({
          x: cx + Math.cos(ang) * spanX * 0.31,
          y: cy + Math.sin(ang) * spanY * 0.27,
          role: 'RING',
        });
      }
      const outerCount = 12;
      for (let i = 0; i < outerCount; i++) {
        const ang = (Math.PI * 2 * i) / outerCount + Math.PI / 12;
        pts.push({
          x: cx + Math.cos(ang) * spanX * 0.62,
          y: cy + Math.sin(ang) * spanY * 0.48,
          role: i % 3 === 0 ? 'GUARD' : 'FLANK',
        });
      }
      break;
    }

    case 'FORTRESS': {
      pts.push({ x: cx, y: topY + spanY * 0.22, role: 'CORE' });
      pts.push({ x: cx - spanX * 0.24, y: topY + spanY * 0.22, role: 'RING' });
      pts.push({ x: cx + spanX * 0.24, y: topY + spanY * 0.22, role: 'RING' });

      const midCols = 5;
      for (let c = 0; c < midCols; c++) {
        const t = (c / (midCols - 1)) * 2 - 1;
        pts.push({
          x: cx + t * spanX * 0.56,
          y: topY + spanY * 0.5,
          role: Math.abs(t) < 0.35 ? 'RING' : 'FLANK',
        });
      }

      const frontCols = 6;
      for (let c = 0; c < frontCols; c++) {
        const t = (c / (frontCols - 1)) * 2 - 1;
        pts.push({
          x: cx + t * spanX * 0.66,
          y: topY + spanY * 0.78,
          role: 'GUARD',
        });
      }
      break;
    }
  }

  return pts;
}

const BANK_OBJECTIVE: StageObjectiveTemplate = {
  id: 'bank_hits',
  metricKey: 'bank_hits',
  baseTarget: 2,
  perStageScale: 0.6,
  formatLabel: (t) => `Land ${t} Bank ×2+ Hits`,
};

const NOVA_OBJECTIVE: StageObjectiveTemplate = {
  id: 'nova_chains',
  metricKey: 'nova_chains',
  baseTarget: 1,
  perStageScale: 0.35,
  formatLabel: (t) => `Trigger ${t} Nova Blast${t === 1 ? '' : 's'}`,
};

const RALLY_OBJECTIVE: StageObjectiveTemplate = {
  id: 'paddle_saves',
  metricKey: 'paddle_saves',
  baseTarget: 2,
  perStageScale: 0.35,
  formatLabel: (t) => `Make ${t} Paddle Rallies`,
};

class PrismStageGeneratorImpl extends AbstractStageGenerator<
  PrismWorldId,
  PrismEncounterKind
> {
  constructor() {
    super({
      curve: new DifficultyCurve({
        distanceGrowthPerStage: 0.12,
        speedGrowthPerStage: 0.04,
        gapShrinkPerStage: 0.04,
        minGapScale: 0.72,
      }),
      defaultStagesPerWorld: 3,
    });

    const profiles: Array<WorldProfile<PrismWorldId, PrismEncounterKind>> = [
      {
        id: 'SAPPHIRE_ATRIUM',
        order: 1,
        name: 'Sapphire Atrium',
        shortName: 'Atrium',
        baseDistance: 100,
        baseSpeedMultiplier: 1.0,
        baseEncounterWeights: {
          STANDARD: 4,
          RICOCHET_LAB: 4,
          NOVA_SANCTUM: 2,
          APEX_VAULT: 1,
        },
        titleAdjectives: ['Sapphire', 'Crystalline', 'Prismatic', 'Azure'],
        titleNouns: ['Vault', 'Atrium', 'Mirror', 'Chamber'],
        bossName: 'Atrium Sovereign',
        baseBossHp: 9,
      },
      {
        id: 'SOLAR_FOUNDRY',
        order: 2,
        name: 'Solar Foundry',
        shortName: 'Foundry',
        baseDistance: 120,
        baseSpeedMultiplier: 1.06,
        baseEncounterWeights: {
          STANDARD: 2,
          RICOCHET_LAB: 3,
          NOVA_SANCTUM: 5,
          APEX_VAULT: 1,
        },
        titleAdjectives: ['Solar', 'Amber', 'Radiant', 'Molten'],
        titleNouns: ['Kiln', 'Crucible', 'Reactor', 'Foundry'],
        bossName: 'Helios Reactor',
        baseBossHp: 12,
      },
      {
        id: 'EMERALD_CONDUIT',
        order: 3,
        name: 'Emerald Conduit',
        shortName: 'Conduit',
        baseDistance: 140,
        baseSpeedMultiplier: 1.12,
        baseEncounterWeights: {
          STANDARD: 3,
          RICOCHET_LAB: 4,
          NOVA_SANCTUM: 3,
          APEX_VAULT: 1,
        },
        titleAdjectives: ['Emerald', 'Veridian', 'Jade', 'Cascade'],
        titleNouns: ['Conduit', 'Relay', 'Pavilion', 'Nexus'],
        bossName: 'Veridian Nexus',
        baseBossHp: 15,
      },
      {
        id: 'OBSIDIAN_CITADEL',
        order: 4,
        name: 'Obsidian Citadel',
        shortName: 'Citadel',
        baseDistance: 160,
        baseSpeedMultiplier: 1.18,
        baseEncounterWeights: {
          STANDARD: 2,
          RICOCHET_LAB: 4,
          NOVA_SANCTUM: 4,
          APEX_VAULT: 2,
        },
        titleAdjectives: ['Obsidian', 'Void', 'Astral', 'Sovereign'],
        titleNouns: ['Rampart', 'Bastion', 'Citadel', 'Sanctum'],
        bossName: 'Obsidian Sovereign',
        baseBossHp: 18,
      },
    ];

    for (const p of profiles) {
      this.registerWorld(p);
    }
  }

  protected override buildStageObjectives(
    profile: WorldProfile<PrismWorldId, PrismEncounterKind>,
    stageIndex: number,
    _stagesPerWorld: number,
    hasBoss: boolean,
    rng: () => number
  ): StageObjective[] {
    const bonusTemplate = hasBoss
      ? RALLY_OBJECTIVE
      : rng() < 0.55
        ? BANK_OBJECTIVE
        : NOVA_OBJECTIVE;
    return [this.instantiateObjective(bonusTemplate, profile.order, stageIndex)];
  }

  public generateVault(
    mode: PrismGameMode,
    stageNum: number,
    shapeOverride?: PolyShapeKind
  ): PrismVaultBlueprint {
    const safeStage = Math.max(1, Math.floor(stageNum));
    const isCurated = mode === 'CAMPAIGN' && safeStage <= CAMPAIGN_RECIPES.length;
    const recipe = isCurated ? CAMPAIGN_RECIPES[safeStage - 1] : null;

    let worldId: PrismWorldId;
    let subStage: number;
    let lapIndex = 0;
    let seedSalt = 'prism-v2';
    let dailyDate: string | undefined;
    let dailyNumber: number | undefined;

    if (mode === 'DAILY') {
      dailyDate = getTodayUTCDateString();
      dailyNumber = getDailyNumber(dailyDate);
      const dailyRng = mulberry32(hashString(`prism-daily:${dailyDate}`));
      worldId = pickItem(PRISM_WORLD_ORDER, dailyRng);
      subStage = 1 + Math.floor(dailyRng() * 3);
      seedSalt = `daily-${dailyDate}`;
    } else if (recipe) {
      worldId = recipe.world;
      subStage = ((safeStage - 1) % 3) + 1;
    } else {
      const zeroIdx = safeStage - 1;
      const worldSlot = Math.floor(zeroIdx / 3) % PRISM_WORLD_ORDER.length;
      worldId = PRISM_WORLD_ORDER[worldSlot];
      subStage = (zeroIdx % 3) + 1;
      lapIndex = Math.floor(zeroIdx / (PRISM_WORLD_ORDER.length * 3));
      seedSalt = `endless-${safeStage}`;
    }

    const base = this.generateStage(worldId, subStage, {
      stagesPerWorld: 3,
      lapIndex,
      seedSalt,
      forceBoss: recipe ? recipe.encounter === 'APEX_VAULT' : undefined,
    });

    const rng = mulberry32(base.seed ^ 0x51a7);
    const theme = PRISM_WORLD_THEMES[worldId];
    const worldIndex = PRISM_WORLD_ORDER.indexOf(worldId) + 1;
    const encounter: PrismEncounterKind =
      recipe?.encounter ??
      (base.hasBoss ? 'APEX_VAULT' : this.pickWeightedEncounter(base, rng));

    const stageCode =
      mode === 'DAILY' && dailyNumber !== undefined
        ? `D-${dailyNumber}`
        : mode === 'ENDLESS'
          ? `E-${safeStage}`
          : `${worldIndex}-${subStage}`;

    const polyKind: PolyShapeKind =
      shapeOverride ?? recipe?.shape ?? pickItem(theme.preferredShapes, rng);

    const formations: PrismFormationKind[] = [
      'ARCH',
      'DIAMOND_CORE',
      'TWIN_SPIRES',
      'CHEVRON',
      'RING_CROWN',
      'FORTRESS',
    ];
    const formation: PrismFormationKind = recipe?.formation ?? pickItem(formations, rng);
    const isBossVault = encounter === 'APEX_VAULT' || base.hasBoss;

    const poly = createPolyTable(
      polyKind,
      {
        x: PRISM_ARENA.x,
        y: PRISM_ARENA.y,
        w: PRISM_ARENA.w,
        h: PRISM_ARENA.h,
      },
      base.seed ^ 0x3317,
      true
    );

    const cx = PRISM_ARENA.x + PRISM_ARENA.w * 0.5;
    const topY = PRISM_ARENA.y + 62;
    const spanX = PRISM_ARENA.w * 0.44;
    const spanY = PRISM_ARENA.h * 0.54;
    const maxAllowedY = PRISM_ARENA.y + PRISM_ARENA.h - 158;
    const density = Math.min(1, 0.35 + safeStage * 0.05);

    const rawCandidates = makeCandidateGrid(formation, cx, topY, spanX, spanY, density);
    const baseHp = recipe?.baseHp ?? Math.round(2 + (worldIndex - 1) * 1.1 + lapIndex * 2 + subStage * 0.5);

    const prisms: PrismPlacementSpec[] = [];
    let nextId = 1;
    let placedBoss = false;
    let novaCount = 0;
    let splitterCount = 0;

    for (const pt of rawCandidates) {
      if (pt.y > maxAllowedY) continue;

      let kind: PrismKind = 'CRYSTAL';
      let r = 20;
      let sides = 6;
      let hp = baseHp + (rng() < 0.45 ? 1 : 0);

      if (isBossVault && pt.role === 'CORE' && !placedBoss) {
        kind = 'BOSS';
        r = 30;
        sides = 8;
        hp = Math.max(9, base.bossHp || baseHp * 3 + 2);
        placedBoss = true;
      } else if (
        pt.role === 'CORE' ||
        (encounter === 'NOVA_SANCTUM' && pt.role === 'RING' && novaCount < 3)
      ) {
        kind = 'NOVA';
        r = 21;
        sides = 5;
        hp = Math.max(2, baseHp + 1);
        novaCount += 1;
      } else if (pt.role === 'RING' && splitterCount < 2 && rng() < 0.45) {
        kind = 'SPLITTER';
        r = 19;
        sides = 3;
        hp = Math.max(1, Math.round(baseHp * 0.8));
        splitterCount += 1;
      } else if (
        pt.role === 'GUARD' &&
        (safeStage >= 3 || isBossVault) &&
        rng() < 0.48
      ) {
        kind = 'ARMOR';
        r = 21;
        sides = 8;
        hp = baseHp + 2;
      } else {
        const roll = rng();
        if (roll < 0.14 && novaCount < 3) {
          kind = 'NOVA';
          r = 21;
          sides = 5;
          hp = baseHp + 1;
          novaCount += 1;
        } else if (roll < 0.28 && splitterCount < 3) {
          kind = 'SPLITTER';
          r = 19;
          sides = 3;
          hp = Math.max(1, baseHp - 1);
          splitterCount += 1;
        } else if (roll < 0.44 && safeStage >= 3) {
          kind = 'ARMOR';
          r = 21;
          sides = 8;
          hp = baseHp + 2;
        } else {
          kind = 'CRYSTAL';
          r = 19;
          sides = rng() < 0.5 ? 4 : 6;
        }
      }

      if (!pointInPolygon(pt.x, pt.y, poly.verts)) continue;
      if (minDistToEdges(pt.x, pt.y, poly.edges) < r + 14) continue;
      if (
        prisms.some(
          (existing) => Math.hypot(existing.x - pt.x, existing.y - pt.y) < existing.r + r + 8
        )
      ) {
        continue;
      }

      prisms.push({
        id: nextId++,
        x: pt.x,
        y: pt.y,
        r,
        hp,
        maxHp: hp,
        sides,
        kind,
        rot: rng() * Math.PI * 2,
      });
    }

    if (isBossVault && !placedBoss) {
      const bossHp = Math.max(9, base.bossHp || baseHp * 3 + 2);
      prisms.unshift({
        id: nextId++,
        x: cx,
        y: PRISM_ARENA.y + 175,
        r: 30,
        hp: bossHp,
        maxHp: bossHp,
        sides: 8,
        kind: 'BOSS',
        rot: 0,
      });
    }

    if (novaCount === 0 && prisms.length >= 4) {
      const target = prisms.find((p) => p.kind === 'CRYSTAL');
      if (target) {
        target.kind = 'NOVA';
        target.sides = 5;
        target.r = 21;
      }
    }
    if (splitterCount === 0 && prisms.length >= 5) {
      const target = [...prisms].reverse().find((p) => p.kind === 'CRYSTAL');
      if (target) {
        target.kind = 'SPLITTER';
        target.sides = 3;
        target.r = 19;
      }
    }

    const maxShots = recipe?.maxShots ?? Math.min(12, 8 + Math.floor(safeStage * 0.25));
    const parShots = recipe?.parShots ?? Math.max(4, Math.floor(maxShots * 0.55));

    const title =
      mode === 'DAILY' && dailyNumber !== undefined
        ? `Daily Vault #${dailyNumber}`
        : recipe?.title ?? base.title;
    const subtitle =
      mode === 'DAILY' && dailyDate
        ? `${dailyDate} · ${poly.label} · ${FORMATION_LABELS[formation]}`
        : recipe?.subtitle ?? `${poly.label} · ${FORMATION_LABELS[formation]}`;

    const clearObjective: StageObjective = {
      id: 'clear_prisms',
      metricKey: 'clear_prisms',
      label: isBossVault ? 'Shatter Apex Core & Vault' : 'Shatter All Prisms',
      targetValue: prisms.length,
      currentValue: 0,
      completed: false,
    };
    const objectives = [clearObjective, ...base.objectives];

    return {
      base,
      seed: base.seed,
      title,
      subtitle,
      objectives,
      payload: {
        stageNum: safeStage,
        worldIndex,
        subStage,
        stageCode,
        polyKind,
        poly,
        formation,
        formationLabel: FORMATION_LABELS[formation],
        prisms,
        maxShots,
        parShots,
        theme,
        isBossVault,
        dailyDate,
        dailyNumber,
      },
    };
  }
}

export const prismStageGenerator = new PrismStageGeneratorImpl();

export function generatePrismVault(
  mode: PrismGameMode,
  stageNum: number,
  shapeOverride?: PolyShapeKind
): PrismVaultBlueprint {
  return prismStageGenerator.generateVault(mode, stageNum, shapeOverride);
}

export interface PrismVaultSummary {
  stageNum: number;
  stageCode: string;
  title: string;
  subtitle: string;
  worldId: PrismWorldId;
  worldName: string;
  accentHex: string;
  shapeLabel: string;
  formationLabel: string;
  prismCount: number;
  maxShots: number;
  isBossVault: boolean;
}

export const PRISM_CAMPAIGN_CATALOG: PrismVaultSummary[] = Array.from(
  { length: PRISM_CAMPAIGN_COUNT },
  (_, idx) => {
    const bp = generatePrismVault('CAMPAIGN', idx + 1);
    return {
      stageNum: idx + 1,
      stageCode: bp.payload.stageCode,
      title: bp.title,
      subtitle: bp.subtitle,
      worldId: bp.base.worldId,
      worldName: bp.payload.theme.name,
      accentHex: bp.payload.theme.accentHex,
      shapeLabel: bp.payload.poly.label,
      formationLabel: bp.payload.formationLabel,
      prismCount: bp.payload.prisms.length,
      maxShots: bp.payload.maxShots,
      isBossVault: bp.payload.isBossVault,
    };
  }
);
