import seededRaw from './seededPlatformerLevels.json';
import type {
  PlatformerLevelDef,
  PlatformerProgress,
} from './platformerTypes';

const HANDCRAFTED_STAGES: PlatformerLevelDef[] = [
  {
    id: 1,
    name: "Milo's Kitchen Raid",
    chapterLabel: 'Ch.1 · Kitchen Counters',
    worldWidth: 1620,
    worldHeight: 760,
    spawn: { x: 100, y: 594 },
    exit: { x: 1470, y: 640 },
    parTimeSec: 22,
    hint: 'Throw your boomerang right through the steel grate bars! Its Golden Return Magnet scoops the Key straight back to Milo to unlock the Exit Vault.',
    platforms: [
      { x: -40, y: 0, w: 40, h: 880, kind: 'solid' },
      { x: 0, y: 640, w: 1620, h: 160, kind: 'solid' },
      { x: 1620, y: 0, w: 40, h: 880, kind: 'solid' },
      // Mid counter shelf
      { x: 350, y: 525, w: 190, h: 22, kind: 'oneway' },
      // Locked Steel Grate Pantry Vault holding the Golden Key!
      { x: 760, y: 460, w: 220, h: 24, kind: 'solid' },
      { x: 760, y: 484, w: 20, h: 156, kind: 'grate' },
      { x: 960, y: 484, w: 20, h: 156, kind: 'grate' },
      // Stepping ledge before exit
      { x: 1120, y: 530, w: 160, h: 22, kind: 'oneway' },
    ],
    movingPlatforms: [],
    spikes: [],
    enemies: [
      {
        x: 520,
        y: 612,
        kind: 'scout',
        patrolMinX: 380,
        patrolMaxX: 700,
        speed: 78,
        facing: -1,
      },
      {
        x: 870,
        y: 432,
        kind: 'scout',
        patrolMinX: 785,
        patrolMaxX: 955,
        speed: 84,
        facing: -1,
      },
    ],
    collectibles: [
      { x: 405, y: 486, kind: 'coin' },
      { x: 480, y: 486, kind: 'coin' },
      // Golden Key locked behind boomerang-permeable grates!
      { x: 870, y: 576, kind: 'key' },
      { x: 830, y: 576, kind: 'coin' },
      { x: 910, y: 576, kind: 'coin' },
      { x: 1200, y: 492, kind: 'coin' },
    ],
  },
  {
    id: 2,
    name: 'Hover-Pogo & Tin-Can Backstab',
    chapterLabel: 'Ch.1 · Kitchen Counters',
    worldWidth: 1840,
    worldHeight: 760,
    spawn: { x: 96, y: 594 },
    exit: { x: 1690, y: 640 },
    parTimeSec: 26,
    hint: 'Hold Throw (or tap Hover) to spin your boomerang in mid-air and BOUNCE off it to reach high shelves! Tin-Can Shield Mice (ARM) break on Golden Return Backstabs.',
    platforms: [
      { x: -40, y: 0, w: 40, h: 880, kind: 'solid' },
      { x: 0, y: 640, w: 1840, h: 160, kind: 'solid' },
      { x: 1840, y: 0, w: 40, h: 880, kind: 'solid' },
      // High Pantry Shelf designed for Hover-Pogo!
      { x: 470, y: 410, w: 230, h: 24, kind: 'oneway' },
      // Optional side step
      { x: 310, y: 530, w: 110, h: 20, kind: 'oneway' },
      // Tin-Can Shield Arena upper walkway
      { x: 930, y: 500, w: 320, h: 22, kind: 'oneway' },
      // Grate key pocket near ceiling
      { x: 1320, y: 440, w: 180, h: 24, kind: 'solid' },
      { x: 1320, y: 464, w: 20, h: 176, kind: 'grate' },
    ],
    movingPlatforms: [],
    spikes: [{ x: 750, y: 616, w: 96, h: 24 }],
    enemies: [
      {
        x: 1110,
        y: 612,
        kind: 'shield',
        patrolMinX: 900,
        patrolMaxX: 1270,
        speed: 74,
        facing: -1,
      },
      {
        x: 1090,
        y: 472,
        kind: 'scout',
        patrolMinX: 955,
        patrolMaxX: 1225,
        speed: 88,
        facing: 1,
      },
    ],
    collectibles: [
      { x: 540, y: 370, kind: 'coin' },
      { x: 590, y: 365, kind: 'key' },
      { x: 640, y: 370, kind: 'coin' },
      { x: 1090, y: 430, kind: 'coin' },
      { x: 1410, y: 576, kind: 'coin' },
      { x: 1455, y: 576, kind: 'coin' },
    ],
  },
  {
    id: 3,
    name: 'Zip-Recall Chasm',
    chapterLabel: 'Ch.1 · Kitchen Counters',
    worldWidth: 1980,
    worldHeight: 760,
    spawn: { x: 96, y: 594 },
    exit: { x: 1830, y: 640 },
    parTimeSec: 28,
    hint: 'Throw your boomerang across the wide Spike Chasm, then tap Zip (Shift / E / Right-Click) to warp straight onto it mid-air!',
    platforms: [
      { x: -40, y: 0, w: 40, h: 880, kind: 'solid' },
      { x: 0, y: 640, w: 420, h: 160, kind: 'solid' },
      // Wide Spike Chasm 1
      { x: 420, y: 710, w: 320, h: 90, kind: 'solid' },
      // Center island
      { x: 740, y: 640, w: 380, h: 160, kind: 'solid' },
      { x: 840, y: 495, w: 180, h: 22, kind: 'oneway' },
      // Wide Spike Chasm 2 with grate vault hovering overhead!
      { x: 1120, y: 710, w: 320, h: 90, kind: 'solid' },
      { x: 1180, y: 420, w: 190, h: 22, kind: 'solid' },
      { x: 1180, y: 442, w: 20, h: 110, kind: 'grate' },
      { x: 1350, y: 442, w: 20, h: 110, kind: 'grate' },
      // Final Exit Terrace
      { x: 1440, y: 640, w: 540, h: 160, kind: 'solid' },
      { x: 1980, y: 0, w: 40, h: 880, kind: 'solid' },
    ],
    movingPlatforms: [
      {
        x: 528,
        y: 590,
        w: 104,
        h: 20,
        dx: 62,
        dy: 0,
        speed: 1.35,
        phase: 0,
      },
    ],
    spikes: [
      { x: 428, y: 686, w: 304, h: 24 },
      { x: 1128, y: 686, w: 304, h: 24 },
    ],
    enemies: [
      {
        x: 930,
        y: 612,
        kind: 'shield',
        patrolMinX: 770,
        patrolMaxX: 1090,
        speed: 78,
        facing: -1,
      },
      {
        x: 1600,
        y: 612,
        kind: 'jumper',
        patrolMinX: 1470,
        patrolMaxX: 1740,
        speed: 88,
        facing: -1,
      },
    ],
    collectibles: [
      { x: 530, y: 500, kind: 'coin' },
      { x: 630, y: 500, kind: 'coin' },
      { x: 930, y: 452, kind: 'coin' },
      { x: 1275, y: 505, kind: 'key' },
      { x: 1560, y: 585, kind: 'coin' },
      { x: 1640, y: 585, kind: 'coin' },
    ],
  },
];

const seededList = seededRaw as PlatformerLevelDef[];
export const PLATFORMER_LEVELS: PlatformerLevelDef[] = [
  ...HANDCRAFTED_STAGES,
  ...seededList.slice(HANDCRAFTED_STAGES.length).map((lvl, idx) => ({
    ...lvl,
    id: HANDCRAFTED_STAGES.length + idx + 1,
  })),
];

const STORAGE_KEY = 'boomerang_platformer_progress_v1';

export function loadPlatformerProgress(): PlatformerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PlatformerProgress>;
      const bestStars = p.bestStars ?? {};
      const bestTimes = p.bestTimes ?? {};
      return {
        bestStars,
        bestTimes,
        goldMedals: p.goldMedals ?? 0,
        clearedCount: Object.keys(bestStars).length,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { bestStars: {}, bestTimes: {}, goldMedals: 0, clearedCount: 0 };
}

export function recordPlatformerClear(
  levelId: number,
  stars: number,
  elapsedSec: number,
  gotGoldTime: boolean
): PlatformerProgress {
  const prev = loadPlatformerProgress();
  const prevStars = prev.bestStars[levelId] ?? 0;
  const prevTime = prev.bestTimes[levelId];
  const bestStars = {
    ...prev.bestStars,
    [levelId]: Math.max(prevStars, stars),
  };
  const bestTimes = {
    ...prev.bestTimes,
    [levelId]:
      typeof prevTime === 'number'
        ? Math.min(prevTime, elapsedSec)
        : elapsedSec,
  };
  const next: PlatformerProgress = {
    bestStars,
    bestTimes,
    goldMedals:
      prev.goldMedals + (gotGoldTime && (typeof prevTime !== 'number' || prevTime > elapsedSec) ? 1 : 0),
    clearedCount: Object.keys(bestStars).length,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
