import type { BrickItBrick, BrickItConfig, BrickKind } from './types';

export const DEFAULT_BRICKIT_CONFIG: BrickItConfig = {
  worldWidth: 1000,
  worldHeight: 620,
  lives: 5,
  baseSpeed: 470,
  totalLevels: 5,
};

/**
 * 5 handcrafted BrickIt arcade layouts:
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
];

export function buildBrickItLevel(level: number, config: BrickItConfig = DEFAULT_BRICKIT_CONFIG): BrickItBrick[] {
  const idx = Math.max(0, Math.min(LEVEL_PATTERNS.length - 1, level - 1));
  const pattern = LEVEL_PATTERNS[idx]!;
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
