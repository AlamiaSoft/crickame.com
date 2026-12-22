import type { RicochetLevelDef } from './ricochetTypes';
import seededLevelsRaw from './seededRicochetLevels.json';

/**
 * 15 handcrafted geometric ricochet arenas.
 * Arena geometry & visual theme shift every 5 levels:
 * - Levels 1-5: Steel Vault (clean orthogonal & angled steel ricochets)
 * - Levels 6-10: Prism Mirrors (45-degree mirror deflectors & tight corridors)
 * - Levels 11-15: Cyber Chamber (moving steel gates & patrolling targets)
 */
const HANDCRAFTED_RICOCHET_LEVELS: RicochetLevelDef[] = [
  // === LEVELS 1-5: STEEL VAULT ===
  {
    id: 1,
    name: 'First Bank Shot',
    biome: 'steel_vault',
    biomeLabel: 'Steel Vault',
    shooter: { x: 0.14, y: 0.78 },
    maxShots: 3,
    maxBounces: 5,
    hint: 'Bounce off the top wall to drop behind the steel bulkhead in one shot.',
    walls: [{ x1: 0.48, y1: 0.42, x2: 0.48, y2: 0.94, kind: 'steel' }],
    targets: [
      { x: 0.34, y: 0.32 },
      { x: 0.76, y: 0.66 },
    ],
  },
  {
    id: 2,
    name: 'Twin Corridor',
    biome: 'steel_vault',
    biomeLabel: 'Steel Vault',
    shooter: { x: 0.12, y: 0.5 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Thread the upper bank to sweep all three targets in a crisp zig-zag.',
    walls: [
      { x1: 0.38, y1: 0.06, x2: 0.38, y2: 0.56, kind: 'steel' },
      { x1: 0.66, y1: 0.44, x2: 0.66, y2: 0.94, kind: 'steel' },
    ],
    targets: [
      { x: 0.28, y: 0.8 },
      { x: 0.52, y: 0.25 },
      { x: 0.83, y: 0.74 },
    ],
  },
  {
    id: 3,
    name: 'The Box Trap',
    biome: 'steel_vault',
    biomeLabel: 'Steel Vault',
    shooter: { x: 0.15, y: 0.82 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Fire high into the open side of the vault box so the bullet pinballs inside.',
    walls: [
      { x1: 0.54, y1: 0.28, x2: 0.88, y2: 0.28, kind: 'steel' },
      { x1: 0.54, y1: 0.72, x2: 0.88, y2: 0.72, kind: 'steel' },
      { x1: 0.88, y1: 0.28, x2: 0.88, y2: 0.72, kind: 'steel' },
    ],
    targets: [
      { x: 0.67, y: 0.4 },
      { x: 0.79, y: 0.52 },
      { x: 0.66, y: 0.62 },
    ],
  },
  {
    id: 4,
    name: 'V-Deflector',
    biome: 'steel_vault',
    biomeLabel: 'Steel Vault',
    shooter: { x: 0.5, y: 0.86 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Use the angled steel V-plates to whip shots into both upper alcoves.',
    walls: [
      { x1: 0.26, y1: 0.48, x2: 0.44, y2: 0.62, kind: 'steel' },
      { x1: 0.74, y1: 0.48, x2: 0.56, y2: 0.62, kind: 'steel' },
      { x1: 0.5, y1: 0.06, x2: 0.5, y2: 0.34, kind: 'steel' },
    ],
    targets: [
      { x: 0.22, y: 0.24 },
      { x: 0.78, y: 0.24 },
      { x: 0.5, y: 0.46 },
    ],
  },
  {
    id: 5,
    name: 'Vault Gauntlet',
    biome: 'steel_vault',
    biomeLabel: 'Steel Vault',
    shooter: { x: 0.12, y: 0.2 },
    maxShots: 3,
    maxBounces: 7,
    hint: 'A single shallow angle skips down the entire staggered hallway!',
    walls: [
      { x1: 0.3, y1: 0.06, x2: 0.3, y2: 0.64, kind: 'steel' },
      { x1: 0.54, y1: 0.36, x2: 0.54, y2: 0.94, kind: 'steel' },
      { x1: 0.78, y1: 0.06, x2: 0.78, y2: 0.64, kind: 'steel' },
    ],
    targets: [
      { x: 0.21, y: 0.82 },
      { x: 0.42, y: 0.22 },
      { x: 0.66, y: 0.8 },
      { x: 0.88, y: 0.22 },
    ],
  },

  // === LEVELS 6-10: PRISM MIRRORS ===
  {
    id: 6,
    name: 'Diamond Prism',
    biome: 'prism_mirrors',
    biomeLabel: 'Prism Mirrors',
    shooter: { x: 0.12, y: 0.5 },
    maxShots: 3,
    maxBounces: 7,
    hint: '45-degree prism mirrors redirect your shot cleanly around the central core.',
    walls: [
      { x1: 0.42, y1: 0.36, x2: 0.58, y2: 0.36, kind: 'prism' },
      { x1: 0.58, y1: 0.36, x2: 0.58, y2: 0.64, kind: 'prism' },
      { x1: 0.58, y1: 0.64, x2: 0.42, y2: 0.64, kind: 'prism' },
      { x1: 0.42, y1: 0.64, x2: 0.42, y2: 0.36, kind: 'prism' },
      { x1: 0.78, y1: 0.14, x2: 0.9, y2: 0.26, kind: 'prism' },
      { x1: 0.78, y1: 0.86, x2: 0.9, y2: 0.74, kind: 'prism' },
    ],
    targets: [
      { x: 0.5, y: 0.18 },
      { x: 0.82, y: 0.5 },
      { x: 0.5, y: 0.82 },
    ],
  },
  {
    id: 7,
    name: 'Periscope Alley',
    biome: 'prism_mirrors',
    biomeLabel: 'Prism Mirrors',
    shooter: { x: 0.14, y: 0.84 },
    maxShots: 3,
    maxBounces: 7,
    hint: 'Fire straight up at the top-left 45° mirror to sweep the upper gallery!',
    walls: [
      { x1: 0.08, y1: 0.24, x2: 0.24, y2: 0.08, kind: 'prism' },
      { x1: 0.76, y1: 0.08, x2: 0.92, y2: 0.24, kind: 'prism' },
      { x1: 0.26, y1: 0.34, x2: 0.74, y2: 0.34, kind: 'steel' },
      { x1: 0.26, y1: 0.66, x2: 0.74, y2: 0.66, kind: 'steel' },
    ],
    targets: [
      { x: 0.42, y: 0.19 },
      { x: 0.62, y: 0.19 },
      { x: 0.84, y: 0.54 },
      { x: 0.84, y: 0.78 },
    ],
  },
  {
    id: 8,
    name: 'Crossed Mirrors',
    biome: 'prism_mirrors',
    biomeLabel: 'Prism Mirrors',
    shooter: { x: 0.5, y: 0.88 },
    maxShots: 3,
    maxBounces: 7,
    hint: 'Clip the side prism mirrors to criss-cross the entire hall.',
    walls: [
      { x1: 0.1, y1: 0.35, x2: 0.22, y2: 0.52, kind: 'prism' },
      { x1: 0.9, y1: 0.35, x2: 0.78, y2: 0.52, kind: 'prism' },
      { x1: 0.38, y1: 0.52, x2: 0.62, y2: 0.52, kind: 'steel' },
    ],
    targets: [
      { x: 0.24, y: 0.22 },
      { x: 0.5, y: 0.22 },
      { x: 0.76, y: 0.22 },
      { x: 0.24, y: 0.74 },
    ],
  },
  {
    id: 9,
    name: 'Pinball Chamber',
    biome: 'prism_mirrors',
    biomeLabel: 'Prism Mirrors',
    shooter: { x: 0.14, y: 0.18 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Four corner prism bevels turn the room into an endless octagon loop.',
    walls: [
      { x1: 0.82, y1: 0.06, x2: 0.94, y2: 0.2, kind: 'prism' },
      { x1: 0.94, y1: 0.8, x2: 0.82, y2: 0.94, kind: 'prism' },
      { x1: 0.18, y1: 0.94, x2: 0.06, y2: 0.8, kind: 'prism' },
      { x1: 0.38, y1: 0.36, x2: 0.62, y2: 0.64, kind: 'steel' },
    ],
    targets: [
      { x: 0.72, y: 0.22 },
      { x: 0.78, y: 0.76 },
      { x: 0.26, y: 0.76 },
      { x: 0.3, y: 0.52 },
    ],
  },
  {
    id: 10,
    name: 'Prism Nexus',
    biome: 'prism_mirrors',
    biomeLabel: 'Prism Mirrors',
    shooter: { x: 0.12, y: 0.5 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Use the twin angled baffles to weave through the center ring.',
    walls: [
      { x1: 0.32, y1: 0.18, x2: 0.44, y2: 0.34, kind: 'prism' },
      { x1: 0.32, y1: 0.82, x2: 0.44, y2: 0.66, kind: 'prism' },
      { x1: 0.68, y1: 0.18, x2: 0.56, y2: 0.34, kind: 'prism' },
      { x1: 0.68, y1: 0.82, x2: 0.56, y2: 0.66, kind: 'prism' },
    ],
    targets: [
      { x: 0.5, y: 0.15 },
      { x: 0.5, y: 0.5 },
      { x: 0.5, y: 0.85 },
      { x: 0.84, y: 0.3 },
      { x: 0.84, y: 0.7 },
    ],
  },

  // === LEVELS 11-15: CYBER CHAMBER ===
  {
    id: 11,
    name: 'Sliding Bulkhead',
    biome: 'cyber_chamber',
    biomeLabel: 'Cyber Chamber',
    shooter: { x: 0.13, y: 0.5 },
    maxShots: 3,
    maxBounces: 7,
    hint: 'Time your shot as the sliding bulkhead clears the upper lane!',
    walls: [
      {
        x1: 0.46,
        y1: 0.26,
        x2: 0.46,
        y2: 0.58,
        kind: 'moving',
        moveDy: 0.22,
        moveSpeed: 1.5,
        movePhase: 0,
      },
      { x1: 0.72, y1: 0.08, x2: 0.9, y2: 0.24, kind: 'prism' },
    ],
    targets: [
      { x: 0.64, y: 0.28 },
      { x: 0.82, y: 0.58 },
      { x: 0.62, y: 0.82 },
    ],
  },
  {
    id: 12,
    name: 'Sentinel Patrol',
    biome: 'cyber_chamber',
    biomeLabel: 'Cyber Chamber',
    shooter: { x: 0.14, y: 0.82 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Lead the patrolling targets or bank off the ceiling right into their path.',
    walls: [
      { x1: 0.36, y1: 0.48, x2: 0.64, y2: 0.48, kind: 'steel' },
      { x1: 0.76, y1: 0.1, x2: 0.92, y2: 0.26, kind: 'prism' },
    ],
    targets: [
      { x: 0.5, y: 0.24, patrolDx: 0.16, patrolSpeed: 1.4 },
      { x: 0.5, y: 0.74, patrolDx: 0.14, patrolSpeed: -1.6 },
      { x: 0.82, y: 0.6 },
    ],
  },
  {
    id: 13,
    name: 'Twin Pistons',
    biome: 'cyber_chamber',
    biomeLabel: 'Cyber Chamber',
    shooter: { x: 0.12, y: 0.5 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Sync your laser line between the counter-moving cyber pistons.',
    walls: [
      {
        x1: 0.38,
        y1: 0.2,
        x2: 0.38,
        y2: 0.52,
        kind: 'moving',
        moveDy: 0.18,
        moveSpeed: 1.8,
        movePhase: 0,
      },
      {
        x1: 0.64,
        y1: 0.48,
        x2: 0.64,
        y2: 0.8,
        kind: 'moving',
        moveDy: 0.18,
        moveSpeed: 1.8,
        movePhase: Math.PI,
      },
    ],
    targets: [
      { x: 0.51, y: 0.24 },
      { x: 0.51, y: 0.76 },
      { x: 0.84, y: 0.3 },
      { x: 0.84, y: 0.7 },
    ],
  },
  {
    id: 14,
    name: 'Laser Labyrinth',
    biome: 'cyber_chamber',
    biomeLabel: 'Cyber Chamber',
    shooter: { x: 0.14, y: 0.2 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Bounce off the prism bevels while the center barrier opens the exit.',
    walls: [
      { x1: 0.34, y1: 0.06, x2: 0.34, y2: 0.54, kind: 'steel' },
      {
        x1: 0.56,
        y1: 0.36,
        x2: 0.56,
        y2: 0.68,
        kind: 'moving',
        moveDy: 0.18,
        moveSpeed: 1.6,
        movePhase: 0.7,
      },
      { x1: 0.8, y1: 0.12, x2: 0.92, y2: 0.26, kind: 'prism' },
      { x1: 0.8, y1: 0.88, x2: 0.92, y2: 0.74, kind: 'prism' },
    ],
    targets: [
      { x: 0.22, y: 0.78 },
      { x: 0.46, y: 0.24 },
      { x: 0.76, y: 0.48, patrolDy: 0.16, patrolSpeed: 1.5 },
      { x: 0.76, y: 0.82 },
    ],
  },
  {
    id: 15,
    name: 'Omega Trick Shot',
    biome: 'cyber_chamber',
    biomeLabel: 'Cyber Chamber',
    shooter: { x: 0.5, y: 0.88 },
    maxShots: 3,
    maxBounces: 9,
    hint: 'Master ricochet finale: clear all 5 targets across moving gates & prisms!',
    walls: [
      { x1: 0.08, y1: 0.24, x2: 0.22, y2: 0.08, kind: 'prism' },
      { x1: 0.92, y1: 0.24, x2: 0.78, y2: 0.08, kind: 'prism' },
      {
        x1: 0.34,
        y1: 0.52,
        x2: 0.66,
        y2: 0.52,
        kind: 'moving',
        moveDx: 0.12,
        moveSpeed: 1.55,
        movePhase: 0,
      },
    ],
    targets: [
      { x: 0.24, y: 0.28 },
      { x: 0.5, y: 0.22, patrolDx: 0.14, patrolSpeed: 1.7 },
      { x: 0.76, y: 0.28 },
      { x: 0.2, y: 0.72 },
      { x: 0.8, y: 0.72 },
    ],
  },
];

const SEEDED_EXTRA = (seededLevelsRaw as RicochetLevelDef[]).filter(
  (l) => l.id > HANDCRAFTED_RICOCHET_LEVELS.length
);

export const RICOCHET_LEVELS: RicochetLevelDef[] = [
  ...HANDCRAFTED_RICOCHET_LEVELS,
  ...SEEDED_EXTRA,
];

const STORAGE_KEY = 'ricochet_sniper_progress_v1';

export function loadRicochetProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        highestUnlocked: RICOCHET_LEVELS.length,
        bestStars: {} as Record<number, number>,
        oneShotClears: 0,
      };
    }
    const parsed = JSON.parse(raw) as {
      highestUnlocked?: number;
      bestStars?: Record<number, number>;
      oneShotClears?: number;
    };
    return {
      highestUnlocked: Math.max(RICOCHET_LEVELS.length, parsed.highestUnlocked ?? RICOCHET_LEVELS.length),
      bestStars: parsed.bestStars ?? {},
      oneShotClears: parsed.oneShotClears ?? 0,
    };
  } catch {
    return {
      highestUnlocked: RICOCHET_LEVELS.length,
      bestStars: {} as Record<number, number>,
      oneShotClears: 0,
    };
  }
}

export function recordRicochetClear(
  levelId: number,
  stars: number,
  isOneShot: boolean
) {
  const prev = loadRicochetProgress();
  const next = {
    highestUnlocked: Math.max(prev.highestUnlocked, levelId + 1),
    bestStars: {
      ...prev.bestStars,
      [levelId]: Math.max(prev.bestStars[levelId] ?? 0, stars),
    },
    oneShotClears: prev.oneShotClears + (isOneShot ? 1 : 0),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
