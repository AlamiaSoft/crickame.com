import fs from 'node:fs';
import path from 'node:path';
import type {
  FieldOrbSpec,
  MagnetLevelDef,
  MagnetObstacle,
  MagnetTargetSpec,
  Polarity,
} from '../src/magnetsling/magnetTypes';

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

const PREFIXES = [
  'Dipole',
  'Gauss',
  'Tesla',
  'Flux',
  'Polar',
  'Quantum',
  'Vortex',
  'Arc',
  'Magneto',
  'Dynamo',
];
const SUFFIXES = [
  'Curve',
  'Slingshot',
  'Corridor',
  'Domino',
  'Pinch',
  'Vault',
  'Reactor',
  'Collider',
  'Gauntlet',
  'Split',
];

function buildMagnetStage(index: number, rng: () => number): MagnetLevelDef {
  const tier = Math.floor((index - 1) / 15);
  const pattern = (index - 1) % 5;
  const obstacles: MagnetObstacle[] = [];
  const fieldOrbs: FieldOrbSpec[] = [];
  const targets: MagnetTargetSpec[] = [];

  const launcherY = 165 + Math.round(rng() * 290);
  const defaultPolarity: Polarity = index % 2 === 0 ? 'south' : 'north';

  if (pattern === 0) {
    // Central wall + curved magnet anchor
    const wx = 430 + Math.round(rng() * 110);
    obstacles.push({ kind: 'wall', x: wx, y: 155 + Math.round(rng() * 70), w: 30, h: 255 });
    if (tier >= 2) {
      obstacles.push({ kind: 'hazard_pit', x: 330, y: launcherY > 310 ? 170 : 450, r: 44 });
    }
    fieldOrbs.push({
      x: wx + 15,
      y: rng() > 0.5 ? 105 : 515,
      polarity: defaultPolarity === 'north' ? 'south' : 'north',
      anchored: true,
      strength: 1.4,
      radius: 24,
    });
  } else if (pattern === 1) {
    // Twin void pits + elastic bumper
    obstacles.push({ kind: 'hazard_pit', x: 400 + Math.round(rng() * 50), y: 185, r: 48 });
    obstacles.push({ kind: 'hazard_pit', x: 520 + Math.round(rng() * 60), y: 435, r: 48 });
    obstacles.push({ kind: 'bumper', x: 470, y: 310, r: 26 });
  } else if (pattern === 2) {
    // Dual gate walls with center gap + chain cluster
    const wx = 385 + Math.round(rng() * 80);
    obstacles.push({ kind: 'wall', x: wx, y: 90, w: 28, h: 155 });
    obstacles.push({ kind: 'wall', x: wx, y: 375, w: 28, h: 155 });
    if (tier >= 1) {
      obstacles.push({ kind: 'bumper', x: 640, y: 145 + Math.round(rng() * 330), r: 24 });
    }
  } else if (pattern === 3) {
    // Pinball bumpers & gravity well
    obstacles.push({ kind: 'bumper', x: 375, y: 175, r: 26 });
    obstacles.push({ kind: 'bumper', x: 375, y: 445, r: 26 });
    obstacles.push({ kind: 'hazard_pit', x: 530, y: 310, r: 46 });
    fieldOrbs.push({
      x: 530,
      y: 120,
      polarity: 'south',
      anchored: true,
      strength: 1.35,
      radius: 23,
    });
    fieldOrbs.push({
      x: 530,
      y: 500,
      polarity: 'north',
      anchored: true,
      strength: 1.35,
      radius: 23,
    });
  } else {
    // Vault bunker with whip-around magnet
    obstacles.push({ kind: 'wall', x: 615, y: 150, w: 28, h: 310 });
    obstacles.push({ kind: 'wall', x: 615, y: 150, w: 165, h: 26 });
    obstacles.push({ kind: 'hazard_pit', x: 410, y: 470, r: 44 });
    fieldOrbs.push({
      x: 740,
      y: 495,
      polarity: defaultPolarity === 'north' ? 'south' : 'north',
      anchored: true,
      strength: 1.5,
      radius: 24,
    });
  }

  // Add 2 to 4 dynamic chain field orbs
  const mobileCount = Math.min(4, 2 + Math.floor(tier / 2));
  for (let i = 0; i < mobileCount; i++) {
    const ox = 540 + Math.round(rng() * 190);
    const oy = 125 + Math.round(((i + 0.5) / mobileCount) * 370 + (rng() - 0.5) * 40);
    fieldOrbs.push({
      x: ox,
      y: Math.max(95, Math.min(525, oy)),
      polarity: (i + index) % 2 === 0 ? 'north' : 'south',
      anchored: false,
      radius: 19,
    });
  }

  // Add 2 to 5 targets on right half
  const targetCount = Math.min(5, 2 + Math.floor(index / 28) + (rng() > 0.5 ? 1 : 0));
  for (let t = 0; t < targetCount; t++) {
    const tx = 765 + Math.round(rng() * 135);
    const ty = 100 + Math.round(((t + 0.5) / targetCount) * 420 + (rng() - 0.5) * 35);
    const pol: Polarity | 'neutral' =
      t % 3 === 0 ? 'neutral' : t % 3 === 1 ? 'north' : 'south';
    targets.push({
      x: tx,
      y: Math.max(88, Math.min(532, ty)),
      polarity: pol,
      radius: 22,
    });
  }

  const parMoves = targetCount <= 2 ? 1 : 2;
  const maxMoves = parMoves + 3;
  const name = `${PREFIXES[(index - 1) % PREFIXES.length]} ${SUFFIXES[Math.floor((index - 1) / 3) % SUFFIXES.length]}`;

  return {
    id: `mag-${index}`,
    index,
    name,
    subtitle: `Sector ${Math.ceil(index / 10)} · ${targets.length} targets`,
    parMoves,
    maxMoves,
    launcher: { x: 120, y: launcherY },
    defaultPolarity,
    obstacles,
    fieldOrbs,
    targets,
    hint: 'Toggle North (+)/South (−) with Space to bend your shot into chain collisions!',
  };
}

const argCount = process.argv.find((a) => a.startsWith('--count='));
const count = Math.max(101, Number(argCount?.split('=')[1] ?? 120));
const rng = mulberry32(441188);

const levels: MagnetLevelDef[] = [];
for (let i = 1; i <= count; i++) {
  levels.push(buildMagnetStage(i, rng));
}

const outPath = path.resolve(process.cwd(), 'apps/web/src/games/magnet-slingshot/seededMagnetLevels.json');
fs.writeFileSync(outPath, JSON.stringify(levels, null, 2));
console.log(`Seeded ${levels.length} unique Magnet Slingshot stages -> ${outPath}`);
