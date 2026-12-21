import type {
  BlockKind,
  BlockPlacement,
  BlockShape,
  SplashLevelDef,
  SplashTheme,
  TableDynamicKind,
  TableStyle,
} from './types';

export const TOTAL_SPLASH_STAGES = 12000;

export const BIOME_META: Record<SplashTheme, { name: string; unlockStage: number }> = {
  sunlit_courtyard: { name: 'Sunlit Courtyard', unlockStage: 1 },
  tropical_pier: { name: 'Tropical Harbor', unlockStage: 11 },
  alpine_glacier: { name: 'Alpine Glacier', unlockStage: 21 },
  sunset_rooftop: { name: 'Sunset Rooftop', unlockStage: 36 },
  bamboo_garden: { name: 'Bamboo Mist Garden', unlockStage: 51 },
  volcanic_caldera: { name: 'Volcanic Caldera', unlockStage: 71 },
  neon_skydock: { name: 'Neon Sky-Dock', unlockStage: 96 },
  starlight_oasis: { name: 'Starlight Oasis', unlockStage: 121 },
};

export const TABLE_META: Record<
  TableStyle,
  { name: string; dynamicKind: TableDynamicKind; unlockStage: number; halfX: number }
> = {
  oak_table: { name: 'Compact Oak Table', dynamicKind: 'static', unlockStage: 1, halfX: 3.1 },
  bistro_round: { name: 'Round Bistro Table', dynamicKind: 'static', unlockStage: 11, halfX: 2.7 },
  hex_pavilion: { name: 'Hex Pavilion Table', dynamicKind: 'static', unlockStage: 21, halfX: 2.85 },
  harbor_bench: { name: 'Harbor Bench', dynamicKind: 'static', unlockStage: 31, halfX: 3.1 },
  twin_pier: { name: 'Twin Pier Split', dynamicKind: 'static', unlockStage: 41, halfX: 3.1 },
  turntable_lazy: { name: 'Turntable Deck', dynamicKind: 'turntable', unlockStage: 51, halfX: 2.8 },
  seesaw_plank: { name: 'Seesaw Plank', dynamicKind: 'seesaw', unlockStage: 71, halfX: 3.1 },
  slider_barge: { name: 'Slider Barge', dynamicKind: 'slider', unlockStage: 96, halfX: 2.9 },
  crystal_banquet: { name: 'Crystal Banquet', dynamicKind: 'static', unlockStage: 111, halfX: 3.2 },
  royal_pedestal: { name: 'Royal Pedestal', dynamicKind: 'static', unlockStage: 131, halfX: 3.3 },
};

const ALL_THEMES: SplashTheme[] = Object.keys(BIOME_META) as SplashTheme[];
const ALL_TABLES: TableStyle[] = Object.keys(TABLE_META) as TableStyle[];

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length]!;
}

/**
 * Progressive material pools — light/easy first, steadily mixing in heavier & armored materials.
 */
export function getUnlockedMaterials(stageId: number): BlockKind[] {
  if (stageId <= 10) return ['balsa', 'glass', 'fruit'];
  if (stageId <= 25) return ['balsa', 'glass', 'fruit', 'wood', 'ice'];
  if (stageId <= 50) return ['balsa', 'glass', 'fruit', 'wood', 'ice', 'brick', 'rubber'];
  if (stageId <= 85) return ['balsa', 'glass', 'fruit', 'wood', 'ice', 'brick', 'rubber', 'stone'];
  return ['balsa', 'glass', 'fruit', 'wood', 'ice', 'brick', 'rubber', 'stone', 'steel'];
}

export function getUnlockedShapes(stageId: number): BlockShape[] {
  if (stageId <= 15) return ['box'];
  if (stageId <= 35) return ['box', 'cylinder'];
  if (stageId <= 60) return ['box', 'cylinder', 'sphere'];
  return ['box', 'cylinder', 'sphere', 'wedge'];
}

export function getUnlockedThemes(stageId: number): SplashTheme[] {
  return ALL_THEMES.filter((t) => stageId >= BIOME_META[t].unlockStage);
}

export function getUnlockedTables(stageId: number): TableStyle[] {
  return ALL_TABLES.filter((t) => stageId >= TABLE_META[t].unlockStage);
}

const ARCH_NAMES = [
  'Duck Pagoda',
  'Domino Vault',
  'Twin Tower',
  'Crystal Arch',
  'Bumper Keep',
  'Terrace Citadel',
  'Split Bridge',
  'Bounty Stack',
];

const CENTER_Z = -7.6;

/**
 * Curated compact Stages 1–6 (light balsa/glass -> wood/ice intro) with lush 14–18 block density.
 */
const CURATED_INTRO: SplashLevelDef[] = [
  {
    id: 1,
    chapter: 1,
    name: 'Balsa Courtyard',
    subtitle: 'Featherlight balsa & glass pillars full of ducks',
    theme: 'sunlit_courtyard',
    biomeName: BIOME_META.sunlit_courtyard.name,
    tableStyle: 'oak_table',
    tableName: TABLE_META.oak_table.name,
    dynamicKind: 'static',
    ammo: 5,
    bombAmmo: 1,
    threeStarAmmoLeft: 3,
    hint: 'Aim low at the balsa or glass legs to topple the whole compact tower!',
    blocks: [
      { kind: 'glass', x: -1.9, y: 0, z: CENTER_Z, w: 0.45, h: 1.5, d: 0.85 },
      { kind: 'balsa', x: -0.65, y: 0, z: CENTER_Z, w: 0.45, h: 1.5, d: 0.85 },
      { kind: 'balsa', x: 0.65, y: 0, z: CENTER_Z, w: 0.45, h: 1.5, d: 0.85 },
      { kind: 'glass', x: 1.9, y: 0, z: CENTER_Z, w: 0.45, h: 1.5, d: 0.85 },
      { kind: 'fruit', x: -1.28, y: 0, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 },
      { kind: 'fruit', x: 1.28, y: 0, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 },
      { kind: 'balsa', x: -1.28, y: 1.5, z: CENTER_Z, w: 1.95, h: 0.3, d: 0.9 },
      { kind: 'balsa', x: 1.28, y: 1.5, z: CENTER_Z, w: 1.95, h: 0.3, d: 0.9 },
      { kind: 'duck', x: -1.4, y: 1.8, z: CENTER_Z, w: 0.82, h: 0.82, d: 0.82 },
      { kind: 'duck', x: 1.4, y: 1.8, z: CENTER_Z, w: 0.82, h: 0.82, d: 0.82 },
      { kind: 'glass', x: -0.65, y: 1.8, z: CENTER_Z, w: 0.4, h: 1.35, d: 0.8 },
      { kind: 'glass', x: 0.65, y: 1.8, z: CENTER_Z, w: 0.4, h: 1.35, d: 0.8 },
      { kind: 'balsa', x: 0, y: 3.15, z: CENTER_Z, w: 2.0, h: 0.3, d: 0.85 },
      { kind: 'jar_target', x: 0, y: 3.45, z: CENTER_Z, w: 0.75, h: 0.9, d: 0.75 },
    ],
  },
  {
    id: 2,
    chapter: 1,
    name: 'Splash Shelf Stack',
    subtitle: 'Chain fruit crates & glass bays for a 1-shot sweep',
    theme: 'sunlit_courtyard',
    biomeName: BIOME_META.sunlit_courtyard.name,
    tableStyle: 'oak_table',
    tableName: TABLE_META.oak_table.name,
    dynamicKind: 'static',
    ammo: 5,
    bombAmmo: 1,
    threeStarAmmoLeft: 3,
    hint: 'Strike the central TNT crate to shatter every shelf at once!',
    blocks: [
      { kind: 'balsa', x: -2.0, y: 0, z: CENTER_Z, w: 0.42, h: 1.45, d: 0.85 },
      { kind: 'glass', x: -0.9, y: 0, z: CENTER_Z, w: 0.42, h: 1.45, d: 0.85 },
      { kind: 'tnt', x: 0, y: 0, z: CENTER_Z, w: 0.85, h: 1.05, d: 0.85 },
      { kind: 'glass', x: 0.9, y: 0, z: CENTER_Z, w: 0.42, h: 1.45, d: 0.85 },
      { kind: 'balsa', x: 2.0, y: 0, z: CENTER_Z, w: 0.42, h: 1.45, d: 0.85 },
      { kind: 'glass', x: -1.45, y: 1.45, z: CENTER_Z, w: 1.7, h: 0.28, d: 0.9 },
      { kind: 'glass', x: 1.45, y: 1.45, z: CENTER_Z, w: 1.7, h: 0.28, d: 0.9 },
      { kind: 'jar_target', x: -1.5, y: 1.73, z: CENTER_Z, w: 0.72, h: 0.88, d: 0.72 },
      { kind: 'jar_target', x: 1.5, y: 1.73, z: CENTER_Z, w: 0.72, h: 0.88, d: 0.72 },
      { kind: 'balsa', x: -0.75, y: 1.73, z: CENTER_Z, w: 0.36, h: 1.2, d: 0.8 },
      { kind: 'balsa', x: 0.75, y: 1.73, z: CENTER_Z, w: 0.36, h: 1.2, d: 0.8 },
      { kind: 'fruit', x: 0, y: 1.73, z: CENTER_Z, w: 0.75, h: 0.75, d: 0.75 },
      { kind: 'balsa', x: 0, y: 2.93, z: CENTER_Z, w: 2.1, h: 0.28, d: 0.85 },
      { kind: 'duck', x: -0.45, y: 3.21, z: CENTER_Z, w: 0.78, h: 0.78, d: 0.78 },
      { kind: 'duck', x: 0.45, y: 3.21, z: CENTER_Z, w: 0.78, h: 0.78, d: 0.78 },
    ],
  },
];

function buildTowerBlueprint(
  rng: () => number,
  archIndex: number,
  stageId: number,
  tableHalfX: number,
  materials: BlockKind[],
  shapes: BlockShape[]
): BlockPlacement[] {
  const blocks: BlockPlacement[] = [];
  const lightMats = materials.filter((m) => m === 'balsa' || m === 'glass' || m === 'fruit' || m === 'ice');
  const midMats = materials.filter((m) => m === 'wood' || m === 'brick' || m === 'rubber' || m === 'ice');
  const heavyMats = materials.filter((m) => m === 'stone' || m === 'steel' || m === 'brick');

  const pickSupport = () => pick(rng, stageId <= 10 ? lightMats : materials);
  const pickBeam = () => pick(rng, midMats.length > 0 ? midMats : materials);
  const pickShield = () => pick(rng, heavyMats.length > 0 ? heavyMats : materials);
  const pickPillarShape = (): BlockShape =>
    shapes.includes('cylinder') && rng() < 0.45 ? 'cylinder' : 'box';
  const pickCapShape = (): BlockShape =>
    shapes.includes('wedge') && rng() < 0.55
      ? 'wedge'
      : shapes.includes('sphere') && rng() < 0.4
        ? 'sphere'
        : 'box';

  const maxSpan = Math.min(2.6, tableHalfX - 0.55);
  const bays = archIndex === 6 ? 2 : stageId >= 40 && rng() < 0.5 ? 3 : 2;

  if (archIndex === 1 && stageId >= 4) {
    // Domino-to-TNT Cascade
    const dominoCount = 4;
    const step = (maxSpan * 1.45) / dominoCount;
    for (let i = 0; i < dominoCount; i++) {
      blocks.push({
        kind: i % 2 === 0 ? pickSupport() : pickBeam(),
        shape: 'box',
        x: -maxSpan * 0.9 + i * step,
        y: 0,
        z: CENTER_Z,
        w: 0.34,
        h: 1.85,
        d: 0.92,
      });
    }
    blocks.push({ kind: 'tnt', x: maxSpan * 0.55, y: 0, z: CENTER_Z, w: 0.86, h: 1.05, d: 0.86 });
    blocks.push({ kind: pickShield(), x: maxSpan * 0.55, y: 1.05, z: CENTER_Z, w: 1.25, h: 0.3, d: 0.95 });
    blocks.push({ kind: 'duck', x: maxSpan * 0.55, y: 1.35, z: CENTER_Z, w: 0.8, h: 0.8, d: 0.8 });
    // Rear compact shelf packed with targets
    blocks.push({ kind: pickSupport(), x: -1.1, y: 0, z: CENTER_Z - 1.15, w: 0.45, h: 1.35, d: 0.78 });
    blocks.push({ kind: pickSupport(), x: 0.2, y: 0, z: CENTER_Z - 1.15, w: 0.45, h: 1.35, d: 0.78 });
    blocks.push({ kind: pickBeam(), x: -0.45, y: 1.35, z: CENTER_Z - 1.15, w: 1.9, h: 0.3, d: 0.85 });
    blocks.push({ kind: 'jar_target', x: -0.9, y: 1.65, z: CENTER_Z - 1.15, w: 0.7, h: 0.85, d: 0.7 });
    blocks.push({ kind: 'duck', x: 0.05, y: 1.65, z: CENTER_Z - 1.15, w: 0.76, h: 0.76, d: 0.76 });
    if (shapes.includes('sphere')) {
      blocks.push({ kind: pickShield(), shape: 'sphere', x: -0.45, y: 2.55, z: CENTER_Z - 1.15, w: 0.7, h: 0.7, d: 0.7 });
    }
    return blocks;
  }

  if (archIndex === 6) {
    // Twin-Pier / Dual Compact Towers with Central Gap
    const centers = [-1.95, 1.95];
    for (const cx of centers) {
      blocks.push({ kind: pickSupport(), shape: pickPillarShape(), x: cx - 0.68, y: 0, z: CENTER_Z, w: 0.44, h: 1.45, d: 0.85 });
      blocks.push({ kind: pickSupport(), shape: pickPillarShape(), x: cx + 0.68, y: 0, z: CENTER_Z, w: 0.44, h: 1.45, d: 0.85 });
      blocks.push({ kind: 'fruit', x: cx, y: 0, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 });
      blocks.push({ kind: pickBeam(), x: cx, y: 1.45, z: CENTER_Z, w: 1.95, h: 0.3, d: 0.9 });
      blocks.push({ kind: rng() < 0.5 ? 'duck' : 'jar_target', x: cx - 0.42, y: 1.75, z: CENTER_Z, w: 0.74, h: 0.82, d: 0.74 });
      blocks.push({ kind: pickSupport(), x: cx + 0.48, y: 1.75, z: CENTER_Z, w: 0.44, h: 1.15, d: 0.8 });
      blocks.push({ kind: pickBeam(), x: cx, y: 2.9, z: CENTER_Z, w: 1.55, h: 0.28, d: 0.82 });
      blocks.push({ kind: 'duck', x: cx, y: 3.18, z: CENTER_Z, w: 0.76, h: 0.76, d: 0.76 });
    }
    return blocks;
  }

  // General Multi-Tier Compact Pagoda / Fortress / Bunker (16–24 tightly packed blocks)
  const colPositions: number[] = [];
  if (bays === 2) {
    colPositions.push(-1.85, -0.65, 0.65, 1.85);
  } else {
    colPositions.push(-2.25, -1.12, 0, 1.12, 2.25);
  }

  const tier1H = 1.35 + (archIndex % 3) * 0.14;
  for (let i = 0; i < colPositions.length; i++) {
    const isOuter = i === 0 || i === colPositions.length - 1;
    const mat = isOuter && stageId >= 26 && archIndex === 5 ? pickShield() : pickSupport();
    blocks.push({
      kind: mat,
      shape: pickPillarShape(),
      x: colPositions[i]!,
      y: 0,
      z: CENTER_Z,
      w: 0.46,
      h: tier1H,
      d: 0.88,
    });
  }

  // Fill lower bays with TNT / targets / crates / rubber bumpers
  for (let i = 0; i < colPositions.length - 1; i++) {
    const midX = (colPositions[i]! + colPositions[i + 1]!) * 0.5;
    const isMid = i === Math.floor((colPositions.length - 1) / 2);
    if (isMid && rng() < 0.78) {
      blocks.push({ kind: 'tnt', x: midX, y: 0, z: CENTER_Z, w: 0.76, h: 0.96, d: 0.76 });
    } else if (materials.includes('rubber') && i === 0 && archIndex === 4) {
      blocks.push({ kind: 'rubber', shape: 'cylinder', x: midX, y: 0, z: CENTER_Z + 0.12, w: 0.7, h: 0.9, d: 0.7 });
    } else {
      blocks.push({ kind: i % 2 === 0 ? 'fruit' : 'jar_target', x: midX, y: 0, z: CENTER_Z, w: 0.68, h: 0.82, d: 0.68 });
    }
  }

  // Tier 1 lintel beams
  let yCursor = tier1H;
  if (bays === 2) {
    blocks.push({ kind: pickBeam(), x: -1.25, y: yCursor, z: CENTER_Z, w: 1.9, h: 0.3, d: 0.94 });
    blocks.push({ kind: pickBeam(), x: 1.25, y: yCursor, z: CENTER_Z, w: 1.9, h: 0.3, d: 0.94 });
  } else {
    blocks.push({ kind: pickBeam(), x: -1.68, y: yCursor, z: CENTER_Z, w: 1.85, h: 0.3, d: 0.94 });
    blocks.push({ kind: pickBeam(), x: 0, y: yCursor, z: CENTER_Z, w: 1.5, h: 0.3, d: 0.94 });
    blocks.push({ kind: pickBeam(), x: 1.68, y: yCursor, z: CENTER_Z, w: 1.85, h: 0.3, d: 0.94 });
  }
  yCursor += 0.3;

  // Tier 2 narrower compact core
  const tier2H = 1.22;
  const tier2Cols = [-1.45, -0.45, 0.45, 1.45];
  for (let i = 0; i < tier2Cols.length; i++) {
    blocks.push({
      kind: i === 1 || i === 2 ? pickSupport() : pickBeam(),
      shape: pickPillarShape(),
      x: tier2Cols[i]!,
      y: yCursor,
      z: CENTER_Z,
      w: 0.42,
      h: tier2H,
      d: 0.84,
    });
  }
  // Ducks tucked cleanly between tier 2 walls
  blocks.push({ kind: 'duck', x: -0.95, y: yCursor, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 });
  blocks.push({ kind: 'duck', x: 0.95, y: yCursor, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 });
  if (stageId >= 15) {
    blocks.push({ kind: 'jar_target', x: 0, y: yCursor, z: CENTER_Z, w: 0.42, h: 0.78, d: 0.42 });
  }

  yCursor += tier2H;
  blocks.push({ kind: stageId >= 51 ? pickShield() : pickBeam(), x: -0.85, y: yCursor, z: CENTER_Z, w: 1.65, h: 0.28, d: 0.88 });
  blocks.push({ kind: stageId >= 51 ? pickShield() : pickBeam(), x: 0.85, y: yCursor, z: CENTER_Z, w: 1.65, h: 0.28, d: 0.88 });
  yCursor += 0.28;

  // Tier 3 crown target + optional boulder/wedge roof ornament
  blocks.push({ kind: 'duck', x: 0, y: yCursor, z: CENTER_Z, w: 0.8, h: 0.8, d: 0.8 });
  const capShape = pickCapShape();
  if (capShape !== 'box' || stageId >= 20) {
    blocks.push({
      kind: stageId >= 86 ? 'steel' : pickSupport(),
      shape: capShape,
      x: -1.15,
      y: yCursor,
      z: CENTER_Z,
      w: 0.62,
      h: 0.58,
      d: 0.62,
    });
    blocks.push({
      kind: stageId >= 86 ? 'steel' : pickSupport(),
      shape: capShape,
      x: 1.15,
      y: yCursor,
      z: CENTER_Z,
      w: 0.62,
      h: 0.58,
      d: 0.62,
    });
  }

  // Optional rear shield line / depth accent on denser high-tier stages
  if (stageId >= 26 && tableHalfX >= 2.8) {
    blocks.push({
      kind: stageId >= 86 ? 'steel' : 'brick',
      x: 0,
      y: 0,
      z: CENTER_Z + 1.15,
      w: 1.35,
      h: 0.85,
      d: 0.55,
    });
  }

  return blocks;
}

export function generateSplashStage(stageNumber: number): SplashLevelDef {
  const id = Math.max(1, Math.min(TOTAL_SPLASH_STAGES, Math.floor(stageNumber)));
  if (id <= CURATED_INTRO.length) {
    return CURATED_INTRO[id - 1]!;
  }

  const rng = mulberry32(hashSeed(`splash-v2-stage-${id}`));
  const unlockedThemes = getUnlockedThemes(id);
  const unlockedTables = getUnlockedTables(id);
  const unlockedMats = getUnlockedMaterials(id);
  const unlockedShapes = getUnlockedShapes(id);

  // Cycle newly unlocked theme/table immediately on milestone stages
  let theme: SplashTheme = pick(rng, unlockedThemes);
  let tableStyle: TableStyle = pick(rng, unlockedTables);
  for (const t of unlockedThemes) {
    if (BIOME_META[t].unlockStage === id) theme = t;
  }
  for (const tbl of unlockedTables) {
    if (TABLE_META[tbl].unlockStage === id) tableStyle = tbl;
  }

  const archIndex = tableStyle === 'twin_pier' ? 6 : Math.floor(rng() * ARCH_NAMES.length);
  const tableInfo = TABLE_META[tableStyle];
  const biomeInfo = BIOME_META[theme];

  const blocks = buildTowerBlueprint(
    rng,
    archIndex,
    id,
    tableInfo.halfX,
    unlockedMats,
    unlockedShapes
  );

  const chapter = Math.ceil(id / 10);
  const ammo = id <= 15 ? 5 : id <= 60 ? 6 : 7;
  const bombAmmo = id <= 25 ? 1 : id <= 90 ? 2 : 3;
  const matLabel = unlockedMats.slice(-2).map((m) => m[0]!.toUpperCase() + m.slice(1)).join(' & ');

  return {
    id,
    chapter,
    name: `${ARCH_NAMES[archIndex]} #${id}`,
    subtitle: `${biomeInfo.name} · ${matLabel}`,
    theme,
    biomeName: biomeInfo.name,
    tableStyle,
    tableName: tableInfo.name,
    dynamicKind: tableInfo.dynamicKind,
    dynamicSpeed:
      tableInfo.dynamicKind === 'turntable'
        ? 0.28 + rng() * 0.22
        : tableInfo.dynamicKind === 'slider'
          ? 0.55 + rng() * 0.35
          : 0.45,
    ammo,
    bombAmmo,
    threeStarAmmoLeft: Math.max(2, ammo - 3),
    hint:
      tableInfo.dynamicKind === 'turntable'
        ? 'Time your shot on the spinning deck — hit fragile supports at their base!'
        : tableInfo.dynamicKind === 'seesaw'
          ? 'Unbalance one side of the seesaw to slide targets off the edge!'
          : tableInfo.dynamicKind === 'slider'
            ? 'Lead your aim slightly ahead of the sliding barge!'
            : 'Target weak lower corners or TNT to topple heavier materials.',
    blocks,
  };
}

export function getSplashStage(stageNumber: number): SplashLevelDef {
  return generateSplashStage(stageNumber);
}
