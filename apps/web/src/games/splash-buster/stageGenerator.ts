import type {
  BlockKind,
  BlockPlacement,
  BlockShape,
  ObstacleKind,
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
  elevator_lift: { name: 'Vertical Lift Deck', dynamicKind: 'elevator', unlockStage: 45, halfX: 2.9 },
  turntable_lazy: { name: 'Turntable Deck', dynamicKind: 'turntable', unlockStage: 51, halfX: 2.8 },
  seesaw_plank: { name: 'Seesaw Plank', dynamicKind: 'seesaw', unlockStage: 71, halfX: 3.1 },
  slider_barge: { name: 'Slider Barge', dynamicKind: 'slider', unlockStage: 91, halfX: 2.9 },
  crystal_banquet: { name: 'Crystal Banquet', dynamicKind: 'static', unlockStage: 111, halfX: 3.2 },
  royal_pedestal: { name: 'Royal Pedestal', dynamicKind: 'static', unlockStage: 131, halfX: 3.3 },
};

export const OBSTACLE_META: Record<ObstacleKind, { name: string; unlockStage: number }> = {
  none: { name: 'Clear Lane', unlockStage: 1 },
  fan_blocker: { name: 'Spinning Fan Blocker', unlockStage: 56 },
  pendulum_guard: { name: 'Pendulum Guard', unlockStage: 76 },
  crosswind_turbine: { name: 'Crosswind Turbine', unlockStage: 96 },
  gate_lifter: { name: 'Rising Blast Gate', unlockStage: 116 },
};

const ALL_THEMES: SplashTheme[] = Object.keys(BIOME_META) as SplashTheme[];
const ALL_TABLES: TableStyle[] = Object.keys(TABLE_META) as TableStyle[];
const ALL_OBSTACLES: ObstacleKind[] = Object.keys(OBSTACLE_META) as ObstacleKind[];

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

export function getUnlockedObstacles(stageId: number): ObstacleKind[] {
  return ALL_OBSTACLES.filter((o) => stageId >= OBSTACLE_META[o].unlockStage);
}

const ARCH_NAMES = [
  'Duck Pagoda',
  'Domino Vault',
  'Twin Spires',
  'Tall Skyscraper',
  'Bumper Keep',
  'Dense Monolith',
  'Split Bridge',
  'Cube Fortress',
  'Crystal Arch',
  'Bounty Stack',
];

const CENTER_Z = -7.6;

/**
 * Curated Stages 1–3 showcasing dense rectangular wall, tall vertical spire & 3D square cube fortress.
 */
const CURATED_INTRO: SplashLevelDef[] = [
  {
    id: 1,
    chapter: 1,
    name: 'Balsa Wall',
    subtitle: 'Clear every block off the table with your Cricket Ball!',
    theme: 'sunlit_courtyard',
    biomeName: BIOME_META.sunlit_courtyard.name,
    tableStyle: 'oak_table',
    tableName: TABLE_META.oak_table.name,
    dynamicKind: 'static',
    obstacleKind: 'none',
    ammo: 8,
    ironAmmo: 0,
    bombAmmo: 1,
    threeStarAmmoLeft: 3,
    hint: 'Aim low at corner balsa or glass blocks — clear 100% of the table to win!',
    blocks: [
      // Dense 4×3 compact rectangular wall + 2 ducks + 1 jar target = 15 objects
      { kind: 'balsa', x: -1.425, y: 0, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'glass', x: -0.475, y: 0, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'glass', x: 0.475, y: 0, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'balsa', x: 1.425, y: 0, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'fruit', x: -1.425, y: 0.78, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'balsa', x: -0.475, y: 0.78, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'balsa', x: 0.475, y: 0.78, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'fruit', x: 1.425, y: 0.78, z: CENTER_Z, w: 0.9, h: 0.78, d: 0.85 },
      { kind: 'glass', x: -1.425, y: 1.56, z: CENTER_Z, w: 0.9, h: 0.74, d: 0.85 },
      { kind: 'balsa', x: -0.475, y: 1.56, z: CENTER_Z, w: 0.9, h: 0.74, d: 0.85 },
      { kind: 'balsa', x: 0.475, y: 1.56, z: CENTER_Z, w: 0.9, h: 0.74, d: 0.85 },
      { kind: 'glass', x: 1.425, y: 1.56, z: CENTER_Z, w: 0.9, h: 0.74, d: 0.85 },
      { kind: 'duck', x: -1.0, y: 2.3, z: CENTER_Z, w: 0.76, h: 0.76, d: 0.76 },
      { kind: 'jar_target', x: 0, y: 2.3, z: CENTER_Z, w: 0.72, h: 0.88, d: 0.72 },
      { kind: 'duck', x: 1.0, y: 2.3, z: CENTER_Z, w: 0.76, h: 0.76, d: 0.76 },
    ],
  },
  {
    id: 2,
    chapter: 1,
    name: 'Tall Spire Stack',
    subtitle: '4-tier vertical skyscraper with a TNT core',
    theme: 'sunlit_courtyard',
    biomeName: BIOME_META.sunlit_courtyard.name,
    tableStyle: 'oak_table',
    tableName: TABLE_META.oak_table.name,
    dynamicKind: 'static',
    obstacleKind: 'none',
    ammo: 8,
    ironAmmo: 0,
    bombAmmo: 1,
    threeStarAmmoLeft: 3,
    hint: 'Topple the lower glass legs or strike the central TNT to bring the tall spire down!',
    blocks: [
      { kind: 'balsa', x: -1.3, y: 0, z: CENTER_Z, w: 0.44, h: 1.25, d: 0.9 },
      { kind: 'tnt', x: 0, y: 0, z: CENTER_Z, w: 0.82, h: 1.02, d: 0.82 },
      { kind: 'balsa', x: 1.3, y: 0, z: CENTER_Z, w: 0.44, h: 1.25, d: 0.9 },
      { kind: 'glass', x: 0, y: 1.25, z: CENTER_Z, w: 3.1, h: 0.28, d: 0.92 },
      { kind: 'glass', x: -1.05, y: 1.53, z: CENTER_Z, w: 0.42, h: 1.15, d: 0.86 },
      { kind: 'fruit', x: 0, y: 1.53, z: CENTER_Z, w: 0.76, h: 0.76, d: 0.76 },
      { kind: 'glass', x: 1.05, y: 1.53, z: CENTER_Z, w: 0.42, h: 1.15, d: 0.86 },
      { kind: 'balsa', x: 0, y: 2.68, z: CENTER_Z, w: 2.6, h: 0.28, d: 0.88 },
      { kind: 'balsa', x: -0.78, y: 2.96, z: CENTER_Z, w: 0.4, h: 1.05, d: 0.82 },
      { kind: 'duck', x: 0, y: 2.96, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 },
      { kind: 'balsa', x: 0.78, y: 2.96, z: CENTER_Z, w: 0.4, h: 1.05, d: 0.82 },
      { kind: 'glass', x: 0, y: 4.01, z: CENTER_Z, w: 2.0, h: 0.26, d: 0.82 },
      { kind: 'jar_target', x: -0.46, y: 4.27, z: CENTER_Z, w: 0.68, h: 0.84, d: 0.68 },
      { kind: 'duck', x: 0.46, y: 4.27, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 },
    ],
  },
  {
    id: 3,
    chapter: 1,
    name: 'Cube Matrix',
    subtitle: 'Dense 3×3×2 square block fortress — knock every cube off!',
    theme: 'sunlit_courtyard',
    biomeName: BIOME_META.sunlit_courtyard.name,
    tableStyle: 'oak_table',
    tableName: TABLE_META.oak_table.name,
    dynamicKind: 'static',
    obstacleKind: 'none',
    ammo: 9,
    ironAmmo: 0,
    bombAmmo: 1,
    threeStarAmmoLeft: 3,
    hint: 'Bounce shots cleanly into the cube seams to scatter both front and rear rows!',
    blocks: (() => {
      const out: BlockPlacement[] = [];
      const matOrder: BlockKind[] = ['balsa', 'glass', 'fruit'];
      for (let row = 0; row < 2; row++) {
        const z = CENTER_Z + (row === 0 ? 0.5 : -0.5);
        for (let y = 0; y < 3; y++) {
          for (let x = -1; x <= 1; x++) {
            const isCrownDuck = row === 0 && y === 2 && x === 0;
            const isRearJar = row === 1 && y === 2 && x === 0;
            out.push({
              kind: isCrownDuck ? 'duck' : isRearJar ? 'jar_target' : matOrder[(x + 1 + y + row) % 3]!,
              x: x * 0.86,
              y: y * 0.82,
              z,
              w: 0.8,
              h: 0.8,
              d: 0.8,
            });
          }
        }
      }
      return out;
    })(),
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

  if (archIndex === 3) {
    // Tall Skyscraper (4–5 vertical tiers up to y ~ 5.2)
    let y = 0;
    const tiers = stageId >= 40 ? 5 : 4;
    for (let t = 0; t < tiers; t++) {
      const span = Math.max(0.75, 1.45 - t * 0.16);
      const colH = t === 0 ? 1.18 : 0.98;
      blocks.push({ kind: t === 0 ? pickSupport() : pickBeam(), shape: pickPillarShape(), x: -span, y, z: CENTER_Z, w: 0.42, h: colH, d: 0.88 });
      blocks.push({ kind: t === 0 ? pickSupport() : pickBeam(), shape: pickPillarShape(), x: span, y, z: CENTER_Z, w: 0.42, h: colH, d: 0.88 });
      if (t === 0) {
        blocks.push({ kind: 'tnt', x: 0, y, z: CENTER_Z, w: 0.78, h: 0.96, d: 0.78 });
      } else if (t === tiers - 1) {
        blocks.push({ kind: 'duck', x: 0, y, z: CENTER_Z, w: 0.72, h: 0.72, d: 0.72 });
      } else {
        blocks.push({ kind: t % 2 === 1 ? 'jar_target' : 'fruit', x: 0, y, z: CENTER_Z, w: 0.7, h: 0.78, d: 0.7 });
      }
      y += colH;
      blocks.push({ kind: pickBeam(), x: 0, y, z: CENTER_Z, w: span * 2 + 0.56, h: 0.24, d: 0.88 });
      y += 0.24;
    }
    blocks.push({ kind: 'duck', x: 0, y, z: CENTER_Z, w: 0.74, h: 0.74, d: 0.74 });
    return blocks;
  }

  if (archIndex === 5) {
    // Dense Rectangular Monolith Wall (4×4 or 5×3 packed block wall)
    const cols = tableHalfX >= 3.0 ? 5 : 4;
    const rows = stageId >= 30 ? 4 : 3;
    const bw = 0.82;
    const bh = 0.74;
    const gapX = 0.05;
    const totalW = cols * bw + (cols - 1) * gapX;
    const startX = -totalW * 0.5 + bw * 0.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isCenterTnt = r === 1 && c === Math.floor(cols / 2) && rng() < 0.7;
        const isTopTarget = r === rows - 1 && (c === 1 || c === cols - 2);
        blocks.push({
          kind: isCenterTnt
            ? 'tnt'
            : isTopTarget
              ? (c % 2 === 0 ? 'duck' : 'jar_target')
              : r === 0
                ? pickSupport()
                : r === 1
                  ? pickBeam()
                  : pick(rng, materials),
          x: startX + c * (bw + gapX),
          y: r * bh,
          z: CENTER_Z,
          w: bw,
          h: bh,
          d: 0.84,
        });
      }
    }
    return blocks;
  }

  if (archIndex === 7) {
    // Dense 3D Square Cube Fortress (3×3×2 or 4×3×2 cube grid)
    const cols = tableHalfX >= 3.1 && stageId >= 45 ? 4 : 3;
    const rows = 3;
    const size = 0.78;
    const gap = 0.06;
    const totalW = cols * size + (cols - 1) * gap;
    const startX = -totalW * 0.5 + size * 0.5;
    for (let depth = 0; depth < 2; depth++) {
      const z = CENTER_Z + (depth === 0 ? 0.48 : -0.48);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isTarget = r === rows - 1 && c === Math.floor(cols / 2);
          blocks.push({
            kind: isTarget
              ? (depth === 0 ? 'duck' : 'jar_target')
              : depth === 0 && r === 0 && c === 0 && materials.includes('brick')
                ? pickShield()
                : pick(rng, r === 0 ? lightMats : materials),
            x: startX + c * (size + gap),
            y: r * size,
            z,
            w: size,
            h: size,
            d: size,
          });
        }
      }
    }
    return blocks;
  }

  if (archIndex === 6) {
    // Twin-Pier / Dual Tall Spires with Central Gap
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

  // Cycle newly unlocked theme/table/obstacle immediately on milestone stages
  let theme: SplashTheme = pick(rng, unlockedThemes);
  let tableStyle: TableStyle = pick(rng, unlockedTables);
  for (const t of unlockedThemes) {
    if (BIOME_META[t].unlockStage === id) theme = t;
  }
  for (const tbl of unlockedTables) {
    if (TABLE_META[tbl].unlockStage === id) tableStyle = tbl;
  }

  const unlockedObstacles = getUnlockedObstacles(id);
  let obstacleKind: ObstacleKind = 'none';
  for (const obs of unlockedObstacles) {
    if (obs !== 'none' && OBSTACLE_META[obs].unlockStage === id) {
      obstacleKind = obs;
    }
  }
  if (obstacleKind === 'none' && unlockedObstacles.length > 1 && rng() < 0.55) {
    const activePool = unlockedObstacles.filter((o) => o !== 'none');
    obstacleKind = pick(rng, activePool);
  }

  const windForceX =
    obstacleKind === 'crosswind_turbine'
      ? (rng() < 0.5 ? -1 : 1) * (3.2 + Math.round(rng() * 18) / 10)
      : 0;
  const obstacleSpeed =
    obstacleKind === 'fan_blocker'
      ? 1.15 + rng() * 0.55
      : obstacleKind === 'pendulum_guard'
        ? 1.25 + rng() * 0.5
        : obstacleKind === 'gate_lifter'
          ? 1.05 + rng() * 0.45
          : 2.4;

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
  const ammo = Math.max(
    7,
    Math.min(12, Math.ceil(blocks.length / 2.2) + (obstacleKind !== 'none' ? 1 : 0))
  );
  const ironAmmo = id < 16 ? 0 : id <= 55 ? 1 : 2;
  const bombAmmo = id <= 25 ? 1 : id <= 90 ? 2 : 3;
  const matLabel = unlockedMats.slice(-2).map((m) => m[0]!.toUpperCase() + m.slice(1)).join(' & ');
  const obsSuffix = obstacleKind !== 'none' ? ` · ${OBSTACLE_META[obstacleKind].name}` : '';

  return {
    id,
    chapter,
    name: `${ARCH_NAMES[archIndex]} #${id}`,
    subtitle: `${biomeInfo.name} · ${matLabel}${obsSuffix}`,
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
          : tableInfo.dynamicKind === 'elevator'
            ? 0.9 + rng() * 0.35
            : 0.45,
    obstacleKind,
    obstacleSpeed,
    windForceX,
    ammo,
    ironAmmo,
    bombAmmo,
    threeStarAmmoLeft: Math.max(2, Math.floor(ammo * 0.35)),
    hint:
      obstacleKind === 'fan_blocker'
        ? 'Time your Cricket Ball cleanly between the spinning fan blades!'
        : obstacleKind === 'pendulum_guard'
          ? 'Wait for the swinging shield to clear the lane — clear every block!'
          : obstacleKind === 'crosswind_turbine'
            ? `Compensate for the ${windForceX > 0 ? 'rightward' : 'leftward'} crosswind drift!`
            : obstacleKind === 'gate_lifter'
              ? 'Fire over or wait for the rising blast gate to drop!'
              : tableInfo.dynamicKind === 'elevator'
                ? 'Track the rising hydraulic lift deck and knock every block off!'
                : tableInfo.dynamicKind === 'turntable'
                  ? 'Time your shot on the spinning deck — clear the whole table!'
                  : tableInfo.dynamicKind === 'seesaw'
                    ? 'Unbalance one side of the seesaw to slide the stack off!'
                    : tableInfo.dynamicKind === 'slider'
                      ? 'Lead your aim slightly ahead of the sliding barge!'
                      : 'Aim at weak lower corners or TNT — clear 100% of the table!',
    blocks,
  };
}

export function getSplashStage(stageNumber: number): SplashLevelDef {
  return generateSplashStage(stageNumber);
}
