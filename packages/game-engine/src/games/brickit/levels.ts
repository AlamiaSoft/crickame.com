import type { BrickItBrick, BrickItConfig, BrickKind } from './types';

export const BRICKIT_TOTAL_LEVELS = 15;

export const DEFAULT_BRICKIT_CONFIG: BrickItConfig = {
  worldWidth: 1000,
  worldHeight: 620,
  lives: 5,
  baseSpeed: 470,
  totalLevels: BRICKIT_TOTAL_LEVELS,
};

/**
 * 15 handcrafted BrickIt arcade layouts:
 * '.' = empty, '1' = normal (1 HP), '2' = bonus (2 HP), '3' = gold armored (3 HP)
 */
const LEVEL_PATTERNS: string[][] = [
  // Level 1: Classic Neon Wall
  [
    '111111111111',
    '121121121121',
    '111111111111',
    '112113311211',
    '111111111111',
  ],
  // Level 2: Twin Citadels
  [
    '2222..2222..',
    '1331..1331..',
    '111122111122',
    '122111122111',
    '1111..1111..',
    '..22222222..',
  ],
  // Level 3: Diamond Prism
  [
    '.....33.....',
    '....2112....',
    '...213312...',
    '..11211211..',
    '...213312...',
    '....2112....',
  ],
  // Level 4: Cyber Chevron
  [
    '31111..11113',
    '.2111111112.',
    '..23111132..',
    '...212212...',
    '..11133111..',
    '.1211111121.',
  ],
  // Level 5: Gold Fortress
  [
    '333222222333',
    '311123321113',
    '212211112212',
    '213122221312',
    '111113311111',
    '221122221122',
  ],
  // Level 6: Triple Pillars
  [
    '33..33..33..',
    '22..22..22..',
    '112211221122',
    '112211221122',
    '22..22..22..',
    '111111111111',
  ],
  // Level 7: Orbital Rings
  [
    '..23333332..',
    '.21..11..12.',
    '21..3333..12',
    '21..3223..12',
    '.21..11..12.',
    '..22222222..',
  ],
  // Level 8: Sawtooth Wave
  [
    '31..31..31..',
    '231.231.231.',
    '123112311231',
    '.123.123.123',
    '..12..12..12',
    '111111111111',
  ],
  // Level 9: Mirror Bridges
  [
    '322111111223',
    '3..223322..3',
    '211111111112',
    '211111111112',
    '3..223322..3',
    '322111111223',
  ],
  // Level 10: Hyper Checker
  [
    '3.2.3.2.3.2.',
    '.2.3.2.3.2.3',
    '1.3.1.3.1.3.',
    '.3.1.3.1.3.1',
    '2.2.3.3.2.2.',
    '111122221111',
  ],
  // Level 11: Cascade Stairs
  [
    '333333333333',
    '.2222222222.',
    '..31111113..',
    '...221122...',
    '....1331....',
    '...112211...',
  ],
  // Level 12: Crosshair Matrix
  [
    '2211.33.1122',
    '211..22..112',
    '332233332233',
    '332233332233',
    '211..22..112',
    '2211.33.1122',
  ],
  // Level 13: Solar Wings
  [
    '322..11..223',
    '3322.22.2233',
    '233233332332',
    '123212212321',
    '112211112211',
    '.111.33.111.',
  ],
  // Level 14: Vault Core
  [
    '333333333333',
    '322222222223',
    '32.333333.23',
    '32.311113.23',
    '322222222223',
    '111223322111',
  ],
  // Level 15: Omega Citadel
  [
    '3333.33.3333',
    '322333333223',
    '323322223323',
    '222333333222',
    '211223322112',
    '322222222223',
  ],
];

const BRICKIT_STAGE_NAMES = [
  'Classic Neon Wall',
  'Twin Citadels',
  'Diamond Prism',
  'Cyber Chevron',
  'Gold Fortress',
  'Triple Pillars',
  'Orbital Rings',
  'Sawtooth Wave',
  'Mirror Bridges',
  'Hyper Checker',
  'Cascade Stairs',
  'Crosshair Matrix',
  'Solar Wings',
  'Vault Core',
  'Omega Citadel',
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

/**
 * Generates a deterministic, symmetric, playable BrickIt stage payload for D1 seeding.
 */
export function generateBrickItStagePayload(stageNumber: number, seed: number): {
  name: string;
  rows: string[];
  brickCount: number;
  goldCount: number;
} {
  if (stageNumber >= 1 && stageNumber <= LEVEL_PATTERNS.length) {
    const rows = LEVEL_PATTERNS[stageNumber - 1]!;
    let brickCount = 0;
    let goldCount = 0;
    for (const r of rows) {
      for (const ch of r) {
        if (ch !== '.') brickCount++;
        if (ch === '3') goldCount++;
      }
    }
    return {
      name: BRICKIT_STAGE_NAMES[stageNumber - 1] ?? `Stage ${stageNumber}`,
      rows: [...rows],
      brickCount,
      goldCount,
    };
  }

  const rng = mulberry32(seed ^ Math.imul(stageNumber, 2654435761));
  const rowCount = 6;
  const halfCols = 6;
  const rows: string[] = [];
  let brickCount = 0;
  let goldCount = 0;
  for (let r = 0; r < rowCount; r++) {
    let half = '';
    for (let c = 0; c < halfCols; c++) {
      const roll = rng();
      if (roll < 0.16 && r > 0 && r < rowCount - 1) {
        half += '.';
      } else if (roll > 0.78) {
        half += '3';
        goldCount += 2;
        brickCount += 2;
      } else if (roll > 0.48) {
        half += '2';
        brickCount += 2;
      } else {
        half += '1';
        brickCount += 2;
      }
    }
    rows.push(half + half.split('').reverse().join(''));
  }
  return {
    name: `Sector ${stageNumber} Array`,
    rows,
    brickCount,
    goldCount,
  };
}

export function buildBrickItLevel(level: number, config: BrickItConfig = DEFAULT_BRICKIT_CONFIG): BrickItBrick[] {
  const safeIdx = (((level - 1) % LEVEL_PATTERNS.length) + LEVEL_PATTERNS.length) % LEVEL_PATTERNS.length;
  const pattern = LEVEL_PATTERNS[safeIdx]!;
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
      const kind: BrickKind = ch === '3' ? 'gold' : ch === '2' ? 'bonus' : 'normal';
      const hp = kind === 'gold' ? 3 : kind === 'bonus' ? 2 : 1;
      bricks.push({
        id: id++,
        row: r,
        col: c,
        x: sidePad + c * (brickW + gapX),
        y: topPad + r * (brickH + gapY),
        width: brickW,
        height: brickH,
        kind,
        hp,
        maxHp: hp,
        alive: true,
        colorIndex: r % 6,
      });
    }
  }

  return bricks;
}
