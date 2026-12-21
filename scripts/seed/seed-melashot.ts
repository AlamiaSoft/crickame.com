import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  BoardTargetKind,
  BoardTargetSpec,
  BoardTierDef,
  SeededMelaBoardsFile,
} from '../../apps/web/src/games/melashot/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Deterministic PRNG (Mulberry32 seeded by FNV-1a string hash)
function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string) {
  let a = hashSeed(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseArgs(argv: string[], defaultCount: number, defaultSeed: string) {
  let count = defaultCount;
  let seed = defaultSeed;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--count' && argv[i + 1]) {
      const parsed = Number.parseInt(argv[++i], 10);
      if (Number.isFinite(parsed) && parsed > 0) count = parsed;
    } else if (arg.startsWith('--count=')) {
      const parsed = Number.parseInt(arg.slice('--count='.length), 10);
      if (Number.isFinite(parsed) && parsed > 0) count = parsed;
    } else if (arg === '--seed' && argv[i + 1]) {
      seed = argv[++i];
    } else if (arg.startsWith('--seed=')) {
      seed = arg.slice('--seed='.length);
    }
  }
  return { count, seed };
}

const CHAPTER_THEMES = [
  { name: 'Corner Fair Alley', prizeId: 'brass_whistle' },
  { name: 'Toy Rack Row', prizeId: 'kancha_jar' },
  { name: 'Breezy String Gallery', prizeId: 'rocket_pack' },
  { name: 'Twin Shelf Arcade', prizeId: 'brass_whistle' },
  { name: 'Spinner Pavilion', prizeId: 'charkhi_spool' },
  { name: 'Dusk Carnival Rush', prizeId: 'kancha_jar' },
  { name: 'Pendulum Gauntlet', prizeId: 'windup_jeep' },
  { name: 'Turbo Wheel Showcase', prizeId: 'charkhi_spool' },
  { name: 'Grand Fair Masters', prizeId: 'windup_jeep' },
  { name: 'Championship Jackpot', prizeId: 'mela_trophy' },
];

const ADJECTIVES = [
  'Lantern',
  'Marigold',
  'Twilight',
  'Golden',
  'Festive',
  'Midnight',
  'Carnival',
  'Starlight',
  'Velvet',
  'Breezy',
  'Crimson',
  'Amber',
  'Sparkling',
  'Grand',
  'Lucky',
  'Vintage',
  'Dazzling',
  'Painted',
  'Royal',
  'Neon',
];

const NOUNS = [
  'Board',
  'Gallery',
  'Rack',
  'Stall',
  'Booth',
  'Showcase',
  'Pavilion',
  'Arch',
  'Wheel',
  'Arcade',
  'Lane',
  'Ring',
  'Shelf',
  'Stage',
  'Jackpot',
];

type FormationArchetype =
  | 'classic_rows'
  | 'double_shelf'
  | 'arch_gallery'
  | 'diamond_rack'
  | 'pendulum_curtain'
  | 'spinner_classic'
  | 'spinner_double_shelf'
  | 'pyramid_shelf'
  | 'crossfire_caps'
  | 'twin_towers'
  | 'rocket_salvo'
  | 'grand_jackpot';

const FORMATION_LABELS: Record<FormationArchetype, string> = {
  classic_rows: 'Balloon Row & Toy Shelf',
  double_shelf: 'Twin Toy Shelves',
  arch_gallery: 'Rainbow Arch',
  diamond_rack: 'Diamond Cluster',
  pendulum_curtain: 'Swinging Curtain',
  spinner_classic: 'Spinner Wheel',
  spinner_double_shelf: 'Wheel & Lower Shelf',
  pyramid_shelf: 'Carnival Pyramid',
  crossfire_caps: 'Cap & Bell Pendulums',
  twin_towers: 'Side Toy Towers',
  rocket_salvo: 'Rocket & Robot Rack',
  grand_jackpot: 'Grand Medley',
};

const SHELF_TOYS: BoardTargetKind[] = ['pin', 'rocket', 'duck', 'robot'];

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function buildFormation(
  stageId: number,
  chapter: number,
  archetype: FormationArchetype,
  rng: () => number
): {
  specs: BoardTargetSpec[];
  hasSpinnerWheel: boolean;
  wheelCenterY?: number;
  wheelOrbitR?: number;
  wheelSpeed?: number;
  subtitle: string;
} {
  const specs: BoardTargetSpec[] = [];
  const diff = (stageId - 1) / 99; // 0..1 progression
  const swingScale = 0.042 + diff * 0.032;
  const speedScale = 1.65 + diff * 1.05;

  const pushBalloon = (
    bx: number,
    by: number,
    gold = false,
    pendulum = false
  ) => {
    specs.push({
      kind: gold ? 'gold_balloon' : 'balloon',
      bx: round3(clamp(bx, 0.1, 0.9)),
      by: round3(clamp(by, 0.15, 0.85)),
      motion: pendulum ? 'pendulum' : 'pinned',
      colorIndex: Math.floor(rng() * 6),
      motionAmp: round3(pendulum ? swingScale * (0.85 + rng() * 0.35) : 0.008),
      motionSpeed: round3(
        pendulum ? speedScale * (0.88 + rng() * 0.28) : 1.9 + rng() * 0.6
      ),
      motionPhase: round3(rng() * Math.PI * 2),
    });
  };

  const pushShelfToy = (
    kind: BoardTargetKind,
    bx: number,
    by: number,
    variant?: boolean
  ) => {
    specs.push({
      kind,
      bx: round3(clamp(bx, 0.11, 0.89)),
      by: round3(clamp(by, 0.22, 0.84)),
      motion: 'pinned',
      variant: variant ?? rng() > 0.5,
      hasShelf: true,
    });
  };

  const pushCap = (bx: number, by: number, swinging = true) => {
    specs.push({
      kind: 'cap',
      bx: round3(clamp(bx, 0.12, 0.88)),
      by: round3(clamp(by, 0.17, 0.78)),
      motion: swinging ? 'pendulum' : 'pinned',
      motionAmp: round3(swinging ? swingScale * (0.95 + rng() * 0.35) : 0.01),
      motionSpeed: round3(
        swinging ? speedScale * (1.05 + rng() * 0.3) : 1.5
      ),
      motionPhase: round3(rng() * Math.PI * 2),
    });
  };

  const pushBell = (bx: number, by: number) => {
    specs.push({
      kind: 'bell',
      bx: round3(clamp(bx, 0.12, 0.88)),
      by: round3(clamp(by, 0.16, 0.74)),
      motion: 'pendulum',
      motionAmp: round3(0.028 + diff * 0.018),
      motionSpeed: round3(1.85 + rng() * 0.5),
      motionPhase: round3(rng() * Math.PI * 2),
    });
  };

  const pushWheelBalloons = (
    cx: number,
    cy: number,
    orbitR: number,
    spokeCount: number,
    goldEvery: number
  ) => {
    // Center star target
    pushBalloon(cx, cy, true, false);
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const isGold = goldEvery > 0 && i % goldEvery === 0 && i > 0;
      specs.push({
        kind: isGold ? 'gold_balloon' : 'balloon',
        bx: round3(cx),
        by: round3(cy),
        motion: 'wheel',
        colorIndex: (i + Math.floor(rng() * 6)) % 6,
        wheelCx: round3(cx),
        wheelCy: round3(cy),
        wheelR: round3(orbitR),
        wheelAngle: round3(angle),
      });
    }
  };

  const pickToyMix = (count: number): BoardTargetKind[] => {
    const primary = pick(SHELF_TOYS, rng);
    const secondary = pick(
      SHELF_TOYS.filter((t) => t !== primary),
      rng
    );
    const out: BoardTargetKind[] = [];
    for (let i = 0; i < count; i++) {
      out.push(i % 2 === 0 ? primary : secondary);
    }
    return out;
  };

  let hasSpinnerWheel = false;
  let wheelCenterY: number | undefined;
  let wheelOrbitR: number | undefined;
  let wheelSpeed: number | undefined;
  let subtitle = 'Pop every balloon and clear the plastic shelf toys';

  if (archetype === 'classic_rows') {
    const topCount = chapter <= 2 ? 5 : 6;
    const toyCount = chapter <= 2 ? 4 : 5;
    const goldIdx = Math.floor(topCount / 2);
    const swingTop = chapter >= 3 && rng() > 0.45;
    const yTop = 0.21 + rng() * 0.05;
    for (let i = 0; i < topCount; i++) {
      const bx = 0.14 + (i / Math.max(1, topCount - 1)) * 0.72;
      pushBalloon(bx, yTop + (i % 2 === 0 ? 0 : 0.03), i === goldIdx, swingTop);
    }
    if (chapter >= 2 && rng() > 0.35) {
      pushCap(0.24, 0.48, true);
      pushBell(0.5, 0.47);
      pushCap(0.76, 0.48, true);
    }
    const toys = pickToyMix(toyCount);
    const yShelf = 0.75 + rng() * 0.05;
    for (let i = 0; i < toyCount; i++) {
      const bx = 0.16 + (i / Math.max(1, toyCount - 1)) * 0.68;
      pushShelfToy(toys[i], bx, yShelf, i % 2 === 1);
    }
    subtitle = swingTop
      ? 'Swaying balloons above a stocked plastic toy shelf'
      : 'Pinned carnival balloons paired with a classic plastic toy shelf';
  } else if (archetype === 'double_shelf') {
    const upperCount = 4;
    const lowerCount = chapter >= 4 ? 5 : 4;
    const upperToys = pickToyMix(upperCount);
    const lowerToys = pickToyMix(lowerCount);
    for (let i = 0; i < upperCount; i++) {
      const bx = 0.17 + (i / (upperCount - 1)) * 0.66;
      pushShelfToy(upperToys[i], bx, 0.26, i % 2 === 0);
    }
    const midCount = chapter >= 5 ? 5 : 3;
    for (let i = 0; i < midCount; i++) {
      const bx = 0.16 + (i / Math.max(1, midCount - 1)) * 0.68;
      pushBalloon(
        bx,
        0.52,
        i === Math.floor(midCount / 2),
        chapter >= 4 && i % 2 === 0
      );
    }
    for (let i = 0; i < lowerCount; i++) {
      const bx = 0.15 + (i / (lowerCount - 1)) * 0.7;
      pushShelfToy(lowerToys[i], bx, 0.8, i % 2 === 1);
    }
    subtitle = 'Dual wooden toy racks divided by a vibrant balloon ribbon';
  } else if (archetype === 'arch_gallery') {
    const archCount = chapter >= 5 ? 7 : 6;
    const swingArch = chapter >= 4 && rng() > 0.5;
    for (let i = 0; i < archCount; i++) {
      const t = i / (archCount - 1);
      const bx = 0.13 + t * 0.74;
      const by = 0.42 - Math.sin(t * Math.PI) * 0.22;
      pushBalloon(bx, by, i === Math.floor(archCount / 2), swingArch);
    }
    pushBell(0.5, 0.48);
    const toyCount = chapter >= 6 ? 5 : 4;
    const toys = pickToyMix(toyCount);
    for (let i = 0; i < toyCount; i++) {
      const bx = 0.18 + (i / (toyCount - 1)) * 0.64;
      pushShelfToy(toys[i], bx, 0.79, i % 2 === 0);
    }
    subtitle = 'Rainbow balloon arch framing a brass bell and plastic toy shelf';
  } else if (archetype === 'diamond_rack') {
    // Center diamond of balloons + side ledges of toys
    pushBalloon(0.5, 0.2, false, false);
    pushBalloon(0.38, 0.36, false, chapter >= 4);
    pushBalloon(0.62, 0.36, false, chapter >= 4);
    pushBalloon(0.5, 0.5, true, false);
    pushBalloon(0.38, 0.64, false, chapter >= 5);
    pushBalloon(0.62, 0.64, false, chapter >= 5);
    pushBalloon(0.5, 0.8, false, false);

    const sideA = pick(SHELF_TOYS, rng);
    const sideB = pick(
      SHELF_TOYS.filter((t) => t !== sideA),
      rng
    );
    pushShelfToy(sideA, 0.15, 0.3, false);
    pushShelfToy(sideB, 0.15, 0.72, true);
    pushShelfToy(sideA, 0.85, 0.3, true);
    pushShelfToy(sideB, 0.85, 0.72, false);
    if (chapter >= 5) {
      pushCap(0.27, 0.5, true);
      pushCap(0.73, 0.5, true);
    }
    subtitle = 'Center balloon diamond guarded by twin side-ledge plastic toys';
  } else if (archetype === 'pendulum_curtain') {
    const topBalloons = chapter >= 6 ? 6 : 5;
    for (let i = 0; i < topBalloons; i++) {
      const bx = 0.14 + (i / (topBalloons - 1)) * 0.72;
      pushBalloon(bx, 0.24, i === Math.floor(topBalloons / 2), true);
    }
    pushCap(0.18, 0.52, true);
    pushBell(0.39, 0.51);
    pushBell(0.61, 0.51);
    pushCap(0.82, 0.52, true);
    const toyCount = chapter >= 7 ? 5 : 4;
    const toys = pickToyMix(toyCount);
    for (let i = 0; i < toyCount; i++) {
      const bx = 0.16 + (i / (toyCount - 1)) * 0.68;
      pushShelfToy(toys[i], bx, 0.81, i % 2 === 1);
    }
    subtitle = 'Swaying twine balloons, swinging bottle caps & double brass bells';
  } else if (archetype === 'spinner_classic') {
    hasSpinnerWheel = true;
    wheelCenterY = 0.46;
    wheelOrbitR = 0.23;
    const dir = rng() > 0.5 ? 1 : -1;
    wheelSpeed = round3(dir * (0.72 + diff * 0.62));
    const spokes = chapter >= 7 ? 7 : 6;
    pushWheelBalloons(0.5, wheelCenterY, wheelOrbitR, spokes, chapter >= 8 ? 3 : 0);

    const cornerA = pick(SHELF_TOYS, rng);
    const cornerB = pick(
      SHELF_TOYS.filter((t) => t !== cornerA),
      rng
    );
    pushShelfToy(cornerA, 0.13, 0.26, false);
    pushShelfToy(cornerA, 0.87, 0.26, true);
    pushShelfToy(cornerB, 0.13, 0.79, false);
    pushShelfToy(cornerB, 0.87, 0.79, true);
    pushBell(0.31, 0.82);
    pushBell(0.69, 0.82);
    subtitle = 'Rotating wooden wheel orbiting a star balloon with corner toys';
  } else if (archetype === 'spinner_double_shelf') {
    hasSpinnerWheel = true;
    wheelCenterY = 0.37;
    wheelOrbitR = 0.2;
    const dir = rng() > 0.5 ? 1 : -1;
    wheelSpeed = round3(dir * (0.78 + diff * 0.68));
    pushWheelBalloons(0.5, wheelCenterY, wheelOrbitR, 6, 3);

    pushCap(0.16, 0.36, true);
    pushCap(0.84, 0.36, true);

    const toys = pickToyMix(5);
    for (let i = 0; i < 5; i++) {
      pushShelfToy(toys[i], 0.14 + i * 0.18, 0.81, i % 2 === 0);
    }
    subtitle = 'High-mounted spinner wheel above a full 5-toy carnival ledge';
  } else if (archetype === 'pyramid_shelf') {
    // Top apex star + 3-balloon tier + 5-toy base shelf
    pushBalloon(0.5, 0.19, true, chapter >= 5);
    pushBalloon(0.35, 0.35, false, chapter >= 4);
    pushBell(0.5, 0.36);
    pushBalloon(0.65, 0.35, false, chapter >= 4);
    pushBalloon(0.22, 0.53, false, chapter >= 6);
    pushCap(0.4, 0.53, true);
    pushCap(0.6, 0.53, true);
    pushBalloon(0.78, 0.53, false, chapter >= 6);
    const toys = pickToyMix(5);
    for (let i = 0; i < 5; i++) {
      pushShelfToy(toys[i], 0.14 + i * 0.18, 0.81, i % 2 === 1);
    }
    subtitle = 'Three-tier pyramid topped by a golden star balloon';
  } else if (archetype === 'crossfire_caps') {
    // Precision gallery of swinging bottle caps, bells, and spaced balloons
    for (let i = 0; i < 4; i++) {
      pushBalloon(0.18 + i * 0.213, 0.22, i === 1 || i === 2, true);
    }
    for (let i = 0; i < 5; i++) {
      const bx = 0.15 + i * 0.175;
      if (i === 2) pushBell(bx, 0.49);
      else pushCap(bx, 0.5, true);
    }
    const toys = pickToyMix(4);
    for (let i = 0; i < 4; i++) {
      pushShelfToy(toys[i], 0.19 + i * 0.206, 0.8, i % 2 === 0);
    }
    subtitle = 'Tight swinging bottle-cap gauntlet with bonus brass bell';
  } else if (archetype === 'twin_towers') {
    // Stacked left & right shelf toys + vertical swinging balloon spine
    const leftToys = pickToyMix(3);
    const rightToys = pickToyMix(3);
    const ys = [0.25, 0.52, 0.79];
    for (let i = 0; i < 3; i++) {
      pushShelfToy(leftToys[i], 0.15, ys[i], i % 2 === 0);
      pushShelfToy(rightToys[i], 0.85, ys[i], i % 2 === 1);
    }
    pushBalloon(0.37, 0.24, false, true);
    pushBalloon(0.63, 0.24, false, true);
    pushBalloon(0.5, 0.46, true, false);
    pushCap(0.36, 0.54, true);
    pushCap(0.64, 0.54, true);
    pushBell(0.5, 0.74);
    subtitle = 'Twin vertical plastic toy towers framing swaying center targets';
  } else if (archetype === 'rocket_salvo') {
    // Rockets & robots showcase with orbiting balloons or high bells
    for (let i = 0; i < 4; i++) {
      pushShelfToy(i % 2 === 0 ? 'rocket' : 'robot', 0.18 + i * 0.21, 0.28, i >= 2);
    }
    for (let i = 0; i < 5; i++) {
      pushBalloon(0.14 + i * 0.18, 0.54, i === 2, chapter >= 5);
    }
    for (let i = 0; i < 4; i++) {
      pushShelfToy(i % 2 === 0 ? 'pin' : 'duck', 0.18 + i * 0.21, 0.81, i % 2 === 1);
    }
    subtitle = 'Space rockets, retro robots, pins & ducks across twin shelves';
  } else {
    // grand_jackpot
    hasSpinnerWheel = true;
    wheelCenterY = 0.45;
    wheelOrbitR = 0.22;
    const dir = stageId % 2 === 0 ? -1 : 1;
    wheelSpeed = round3(dir * (0.9 + diff * 0.65));
    const spokes = chapter >= 9 ? 7 : 6;
    pushWheelBalloons(0.5, wheelCenterY, wheelOrbitR, spokes, 3);

    pushBell(0.13, 0.21);
    pushCap(0.28, 0.2, true);
    pushCap(0.72, 0.2, true);
    pushBell(0.87, 0.21);

    const toys: BoardTargetKind[] = ['pin', 'robot', 'duck', 'rocket', 'pin'];
    for (let i = 0; i < toys.length; i++) {
      pushShelfToy(toys[i], 0.14 + i * 0.18, 0.81, (i + stageId) % 2 === 0);
    }
    subtitle =
      'Full championship board: spinner wheel, swinging caps, bells & 5-toy shelf';
  }

  return {
    specs,
    hasSpinnerWheel,
    wheelCenterY,
    wheelOrbitR,
    wheelSpeed,
    subtitle,
  };
}

function chooseArchetypeForStage(
  stageId: number,
  chapter: number,
  rng: () => number
): FormationArchetype {
  // Hand-curated milestone stages + chapter pools so difficulty ramps smoothly
  if (stageId === 1) return 'classic_rows';
  if (stageId === 2) return 'arch_gallery';
  if (stageId === 3) return 'double_shelf';
  if (stageId % 10 === 0) {
    return chapter >= 5 ? 'grand_jackpot' : 'spinner_classic';
  }

  const chapterPools: Record<number, FormationArchetype[]> = {
    1: ['classic_rows', 'arch_gallery', 'double_shelf', 'diamond_rack'],
    2: ['double_shelf', 'rocket_salvo', 'pyramid_shelf', 'classic_rows'],
    3: ['pendulum_curtain', 'crossfire_caps', 'arch_gallery', 'twin_towers'],
    4: ['double_shelf', 'diamond_rack', 'twin_towers', 'rocket_salvo', 'pyramid_shelf'],
    5: ['spinner_classic', 'spinner_double_shelf', 'pendulum_curtain', 'arch_gallery'],
    6: ['pendulum_curtain', 'crossfire_caps', 'spinner_double_shelf', 'rocket_salvo'],
    7: ['pendulum_curtain', 'crossfire_caps', 'twin_towers', 'spinner_classic'],
    8: ['spinner_classic', 'spinner_double_shelf', 'grand_jackpot', 'pyramid_shelf'],
    9: ['grand_jackpot', 'spinner_double_shelf', 'crossfire_caps', 'twin_towers'],
    10: ['grand_jackpot', 'spinner_classic', 'pendulum_curtain', 'rocket_salvo'],
  };

  const pool = chapterPools[chapter] ?? chapterPools[10];
  return pick(pool, rng);
}

function generateMelaBoards(count: number, seed: string): SeededMelaBoardsFile {
  const rng = createRng(seed);
  const usedNames = new Set<string>();
  const boards: BoardTierDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.min(10, Math.floor((id - 1) / 10) + 1);
    const chapterMeta = CHAPTER_THEMES[chapter - 1];
    const archetype = chooseArchetypeForStage(id, chapter, rng);

    const {
      specs,
      hasSpinnerWheel,
      wheelCenterY,
      wheelOrbitR,
      wheelSpeed,
      subtitle,
    } = buildFormation(id, chapter, archetype, rng);

    // Build a unique stage name
    let name: string;
    if (id === 1) {
      name = 'Corner Fair Opener';
    } else if (id === count) {
      name = 'Century Grand Jackpot';
    } else if (id % 10 === 0) {
      name = `${chapterMeta.name} Finale`;
    } else {
      let attempt = 0;
      do {
        const adj = ADJECTIVES[(id * 3 + Math.floor(rng() * ADJECTIVES.length) + attempt) % ADJECTIVES.length];
        const noun = NOUNS[(id * 5 + Math.floor(rng() * NOUNS.length) + attempt) % NOUNS.length];
        name = `${adj} ${noun}`;
        attempt++;
      } while (usedNames.has(name) && attempt < 25);
      if (usedNames.has(name)) {
        name = `${name} #${id}`;
      }
    }
    usedNames.add(name);

    const isGrandTier = chapter >= 5 || id % 10 === 0;
    const feeTokens: 5 | 10 = isGrandTier ? 10 : 5;

    // Fair pellet budget: generous in early chapters, sharper in late chapters
    const targetCount = specs.length;
    const bonusPelletSources =
      specs.filter((s) => s.kind === 'gold_balloon').length * 2 +
      specs.filter((s) => s.kind === 'bell').length;
    const sparePellets =
      chapter <= 2 ? 4 : chapter <= 5 ? 3 : chapter <= 8 ? 2 : 1;
    const pellets = Math.max(
      targetCount + 1,
      Math.min(24, targetCount + sparePellets - Math.floor(bonusPelletSources * 0.35))
    );

    const clearTokens = isGrandTier
      ? 26 + chapter * 2 + (id % 10 === 0 ? 8 : 0)
      : 14 + chapter * 2;

    const breezeStrength = round3(0.2 + ((id - 1) / Math.max(1, count - 1)) * 0.72);

    boards.push({
      id,
      chapter,
      chapterName: chapterMeta.name,
      name,
      subtitle,
      formationLabel: FORMATION_LABELS[archetype],
      feeTokens,
      pellets,
      clearTokens,
      prizeId: chapterMeta.prizeId,
      difficultyLabel:
        id % 10 === 0
          ? `Finale · ${feeTokens} Tokens`
          : isGrandTier
            ? `Grand · ${feeTokens} Tokens`
            : `Classic · ${feeTokens} Tokens`,
      hasSpinnerWheel,
      wheelCenterY,
      wheelOrbitR,
      wheelSpeed,
      breezeStrength,
      layoutKind: 'seeded',
      targetSpecs: specs,
    });
  }

  return {
    game: 'melashot',
    seed,
    generatedAt: new Date().toISOString(),
    count: boards.length,
    boards,
  };
}

const { count, seed } = parseArgs(
  process.argv.slice(2),
  100,
  'melashot-carnival-100-v1'
);

const output = generateMelaBoards(count, seed);
const targetPath = resolve(__dirname, '../../apps/web/src/games/melashot/seededMelaBoards.json');

mkdirSync(dirname(targetPath), { recursive: true });
writeFileSync(targetPath, `${JSON.stringify(output, null, 2)}\n`, 'utf-8');

const wheelCount = output.boards.filter((b) => b.hasSpinnerWheel).length;
const formations = new Set(output.boards.map((b) => b.formationLabel));

console.log(
  `[seed:melashot] Generated ${output.count} unique Mela Shot stages (${wheelCount} spinner-wheel boards, ${formations.size} formation archetypes) with seed "${output.seed}" -> ${targetPath}`
);
