import type { BrickItBrick, BrickItConfig, BrickKind, BrickShape } from './types';

export const BRICKIT_TOTAL_LEVELS = 40;

export const DEFAULT_BRICKIT_CONFIG: BrickItConfig = {
  worldWidth: 1000,
  worldHeight: 620,
  lives: 5,
  baseSpeed: 470,
  totalLevels: BRICKIT_TOTAL_LEVELS,
};

/**
 * Pixel-Art Bitmap Grammar (12 columns per row):
 *   '.' = empty
 *   '1' = normal rect (1 HP)
 *   '2' = bonus rect (2 HP)
 *   '3' = gold armored rect (3 HP)
 *   'o' = circle bumper orb (1 HP, true circular bounce)
 *   'd' = diamond crystal (1 HP, 45° diagonal bounce)
 *   'W' = wide 2-col armored bar (pair 'WW' merges into 1 wide brick, 2 HP)
 *   'N' = magic Nova (radial shockwave + 3.5s Pierce Overdrive)
 *   'P' = magic Prism (physics redirect toward densest cluster + Twin Ball split)
 *   'B' = magic Beam (horizontal row laser clear)
 *   'L' = Pad Reward (unlocks 2 flanking Wing Pads with 6 catches)
 */
const HANDCRAFTED_STAGES: ReadonlyArray<{ name: string; rows: string[] }> = [
  // Stage 1: Neon Heart (18 bricks — crisp, joyful onboarding!)
  {
    name: 'Neon Heart',
    rows: [
      '..11....11..',
      '.o..1..1..o.',
      '..1..PP..1..',
      '...11..11...',
      '.....11.....',
    ],
  },
  // Stage 2: Starlight Crest (18 bricks)
  {
    name: 'Starlight Crest',
    rows: [
      '.....dd.....',
      '...d1..1d...',
      '..11.NL.11..',
      '...d1..1d...',
      '.....11.....',
    ],
  },
  // Stage 3: Pixel Invader (23 bricks)
  {
    name: 'Pixel Invader',
    rows: [
      '..1......1..',
      '...111111...',
      '..1o.BB.o1..',
      '.11..11..11.',
      '..1..WW..1..',
    ],
  },
  // Stage 4: Cyber Rocket (~26 bricks)
  {
    name: 'Cyber Rocket',
    rows: [
      '.....dd.....',
      '....1oo1....',
      '...12PP21...',
      '..111NN111..',
      '.1..1WW1..1.',
    ],
  },
  // Stage 5: Lightning Bolt (~26 bricks)
  {
    name: 'Lightning Bolt',
    rows: [
      '......1111..',
      '.....12dd...',
      '....1B221...',
      '...12L..1...',
      '..111111....',
    ],
  },
  // Stage 6: Cosmic Crown (~30 bricks)
  {
    name: 'Cosmic Crown',
    rows: [
      '.d...dd...d.',
      '.11..11..11.',
      '.121oPPo121.',
      '.1222WW2221.',
      '..211LL112..',
    ],
  },
  // Stage 7: Cat Face (~32 bricks)
  {
    name: 'Cat Face',
    rows: [
      '.11......11.',
      '.1211111121.',
      '.1o21dd12o1.',
      '.1111NN1111.',
      '..122WW221..',
    ],
  },
  // Stage 8: Crescent Moon (~28 bricks)
  {
    name: 'Crescent Moon',
    rows: [
      '....1111d...',
      '...1221.....',
      '..1oPP1.....',
      '..12B21.....',
      '...1221dL...',
      '....1111....',
    ],
  },
  // Stage 9: Arcade Pad (~34 bricks)
  {
    name: 'Arcade Pad',
    rows: [
      '..WW....WW..',
      '.1111111111.',
      '.1o12PP21d1.',
      '.1121BB1211.',
      '..221LL122..',
    ],
  },
  // Stage 10: Diamond Vault (~36 bricks)
  {
    name: 'Diamond Vault',
    rows: [
      '.....33.....',
      '...d2112d...',
      '..21oNNo12..',
      '.1122PP2211.',
      '..21dLLd12..',
      '...d2112d...',
    ],
  },
  // Stage 11: Twin Citadels (~40 bricks)
  {
    name: 'Twin Citadels',
    rows: [
      '22WW....WW22',
      '1331.dd.1331',
      '1o112BB211o1',
      '12211NN11221',
      '1111.LL.1111',
      '..222WW222..',
    ],
  },
  // Stage 12: Galaxy Shield (~40 bricks)
  {
    name: 'Galaxy Shield',
    rows: [
      '.3322WW2233.',
      '.211oPPo112.',
      '.2123dd3212.',
      '..212NN212..',
      '...11BB11...',
      '....dLLd....',
    ],
  },
  // Stage 13: Solar Phoenix (~44 bricks)
  {
    name: 'Solar Phoenix',
    rows: [
      '3d..1oo1..d3',
      '322.2PP2.223',
      '23323WW32332',
      '12321NN12321',
      '.1221BB1221.',
      '..11.LL.11..',
    ],
  },
  // Stage 14: Hyper Matrix (~46 bricks)
  {
    name: 'Hyper Matrix',
    rows: [
      '3.2.3WW3.2.3',
      '.2.o.PP.o.2.',
      '1.3.1NN1.3.1',
      '.3.d.BB.d.3.',
      '2.2.3LL3.2.2',
      '11112WW21111',
    ],
  },
  // Stage 15: Omega Citadel (~52 bricks)
  {
    name: 'Omega Citadel',
    rows: [
      '3333.dd.3333',
      '32233PP33223',
      '32o32WW23o23',
      '22233NN33222',
      '21d22BB22d12',
      '32222LL22223',
    ],
  },
];

const PROCEDURAL_STAGE_NAMES = [
  'Photon Crest',
  'Prism Wing',
  'Comet Spire',
  'Orbit Crown',
  'Pulse Emblem',
  'Nova Totem',
  'Cyber Moth',
  'Vector Owl',
  'Quasar Arch',
  'Helix Kite',
  'Nebula Mask',
  'Ion Beetle',
  'Solar Lotus',
  'Apex Shield',
  'Drift Falcon',
  'Chrono Gate',
  'Aurora Blade',
  'Zenith Gem',
  'Aether Moth',
  'Star Relic',
  'Titan Helm',
  'Vortex Seal',
  'Corona Wing',
  'Eclipse Core',
  'Supernova Citadel',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function charToKindAndShape(ch: string): { kind: BrickKind; shape: BrickShape; hp: number } | null {
  switch (ch) {
    case '1':
      return { kind: 'normal', shape: 'rect', hp: 1 };
    case '2':
      return { kind: 'bonus', shape: 'rect', hp: 2 };
    case '3':
      return { kind: 'gold', shape: 'rect', hp: 3 };
    case 'o':
      return { kind: 'normal', shape: 'circle', hp: 1 };
    case 'd':
      return { kind: 'bonus', shape: 'diamond', hp: 1 };
    case 'N':
      return { kind: 'nova', shape: 'circle', hp: 1 };
    case 'P':
      return { kind: 'prism', shape: 'diamond', hp: 1 };
    case 'B':
      return { kind: 'beam', shape: 'rect', hp: 1 };
    case 'L':
      return { kind: 'pad', shape: 'rect', hp: 1 };
    default:
      return null;
  }
}

export function getBrickItStageMeta(level: number): {
  level: number;
  name: string;
  difficulty: 'easy' | 'normal' | 'hard' | 'master';
} {
  const safeLevel = Math.max(1, Math.floor(level));
  const difficulty: 'easy' | 'normal' | 'hard' | 'master' =
    safeLevel <= 3 ? 'easy' : safeLevel <= 10 ? 'normal' : safeLevel <= 22 ? 'hard' : 'master';
  if (safeLevel <= HANDCRAFTED_STAGES.length) {
    return {
      level: safeLevel,
      name: HANDCRAFTED_STAGES[safeLevel - 1]!.name,
      difficulty,
    };
  }
  const idx = (safeLevel - HANDCRAFTED_STAGES.length - 1) % PROCEDURAL_STAGE_NAMES.length;
  return {
    level: safeLevel,
    name: PROCEDURAL_STAGE_NAMES[idx] ?? `Sector ${safeLevel}`,
    difficulty,
  };
}

/**
 * Generates a deterministic, symmetric pixel-art BrickIt stage payload for
 * pre-seeded stages 16..40 and unlimited daily D1/cron seeding.
 */
export function generateBrickItStagePayload(
  stageNumber: number,
  seed: number,
): {
  name: string;
  rows: string[];
  brickCount: number;
  goldCount: number;
  magicCount: number;
} {
  const safeNum = Math.max(1, Math.floor(stageNumber));
  if (safeNum <= HANDCRAFTED_STAGES.length) {
    const stage = HANDCRAFTED_STAGES[safeNum - 1]!;
    let brickCount = 0;
    let goldCount = 0;
    let magicCount = 0;
    for (const r of stage.rows) {
      for (let c = 0; c < r.length; c++) {
        const ch = r[c]!;
        if (ch === '.') continue;
        if (ch === 'W' && r[c + 1] === 'W') {
          brickCount++;
          c++;
          continue;
        }
        brickCount++;
        if (ch === '3') goldCount++;
        if (ch === 'N' || ch === 'P' || ch === 'B' || ch === 'L') magicCount++;
      }
    }
    return { name: stage.name, rows: [...stage.rows], brickCount, goldCount, magicCount };
  }

  const rng = mulberry32(seed ^ Math.imul(safeNum, 2654435761));
  const progress = Math.min(1, (safeNum - 16) / 24);
  const rowCount = safeNum <= 26 ? 5 : 6;
  const halfCols = 6;
  const fillThreshold = 0.52 + progress * 0.18;
  const grid: string[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const half: string[] = [];
    for (let c = 0; c < halfCols; c++) {
      // Sculpt outer corners slightly so each generated stage forms a silhouette bitmap
      const edgeBias = r === 0 && c === 0 ? -0.25 : c === halfCols - 1 ? 0.12 : 0;
      const roll = rng();
      if (roll > fillThreshold + edgeBias) {
        half.push('.');
      } else {
        const kindRoll = rng();
        if (kindRoll > 0.8 - progress * 0.12) {
          half.push('3');
        } else if (kindRoll > 0.52) {
          half.push('2');
        } else if (kindRoll > 0.36) {
          half.push('o');
        } else if (kindRoll > 0.22) {
          half.push('d');
        } else {
          half.push('1');
        }
      }
    }
    grid.push([...half, ...[...half].reverse()]);
  }

  // Embed a wide armored centerpiece bar on odd mid rows
  const wideRow = Math.min(rowCount - 1, 1 + (safeNum % 2));
  grid[wideRow]![5] = 'W';
  grid[wideRow]![6] = 'W';

  // Embed 2 magic bricks symmetrically near center + 1 Wing Pad reward brick
  const magicPool = ['N', 'P', 'B'] as const;
  const magicChar = magicPool[safeNum % magicPool.length]!;
  const altMagic = magicPool[(safeNum + 1) % magicPool.length]!;
  const mRow = Math.min(rowCount - 2, Math.max(1, Math.floor(rowCount / 2)));
  grid[mRow]![4] = magicChar;
  grid[mRow]![7] = magicChar;
  grid[Math.max(0, mRow - 1)]![2] = altMagic;
  grid[Math.max(0, mRow - 1)]![9] = altMagic;
  grid[rowCount - 1]![5] = 'L';

  const rows = grid.map((r) => r.join(''));
  let brickCount = 0;
  let goldCount = 0;
  let magicCount = 0;
  for (const r of rows) {
    for (let c = 0; c < r.length; c++) {
      const ch = r[c]!;
      if (ch === '.') continue;
      if (ch === 'W' && r[c + 1] === 'W') {
        brickCount++;
        c++;
        continue;
      }
      brickCount++;
      if (ch === '3') goldCount++;
      if (ch === 'N' || ch === 'P' || ch === 'B' || ch === 'L') magicCount++;
    }
  }

  return {
    name: getBrickItStageMeta(safeNum).name,
    rows,
    brickCount,
    goldCount,
    magicCount,
  };
}

export function buildBrickItLevel(level: number, config: BrickItConfig = DEFAULT_BRICKIT_CONFIG): BrickItBrick[] {
  const safeLevel = Math.max(1, Math.floor(level));
  const pattern =
    safeLevel <= HANDCRAFTED_STAGES.length
      ? HANDCRAFTED_STAGES[safeLevel - 1]!.rows
      : generateBrickItStagePayload(safeLevel, 20261219 + safeLevel * 197).rows;

  const cols = pattern[0]?.length ?? 12;
  const sidePad = 42;
  const topPad = 68;
  const gapX = 8;
  const gapY = 8;
  const usableW = config.worldWidth - sidePad * 2 - gapX * (cols - 1);
  const brickW = usableW / cols;
  const brickH = 28;

  const bricks: BrickItBrick[] = [];
  let id = 1;

  for (let r = 0; r < pattern.length; r++) {
    const rowStr = pattern[r]!;
    for (let c = 0; c < rowStr.length; c++) {
      const ch = rowStr[c];
      if (!ch || ch === '.') continue;

      // Pair 'WW' merges into one chunky wide 2-column brick
      if (ch === 'W' && rowStr[c + 1] === 'W') {
        bricks.push({
          id: id++,
          row: r,
          col: c,
          x: sidePad + c * (brickW + gapX),
          y: topPad + r * (brickH + gapY),
          width: brickW * 2 + gapX,
          height: brickH,
          kind: 'bonus',
          shape: 'wide',
          hp: 2,
          maxHp: 2,
          alive: true,
          colorIndex: (r + c) % 6,
        });
        c++; // consume second 'W'
        continue;
      }

      const spec = charToKindAndShape(ch);
      if (!spec) continue;
      bricks.push({
        id: id++,
        row: r,
        col: c,
        x: sidePad + c * (brickW + gapX),
        y: topPad + r * (brickH + gapY),
        width: brickW,
        height: brickH,
        kind: spec.kind,
        shape: spec.shape,
        hp: spec.hp,
        maxHp: spec.hp,
        alive: true,
        colorIndex: r % 6,
      });
    }
  }

  return bricks;
}
