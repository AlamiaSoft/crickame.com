import fs from 'node:fs';
import path from 'node:path';

export interface SeededOrbitRing {
  radiusFactor: number;
  thickness: number;
  baseSpeed: number;
  direction: 1 | -1;
  pattern: 'steady' | 'stutter' | 'reverse_trap';
  reverseInterval: number;
  color: string;
  arcCount: number;
  arcSpanRad: number;
}

export interface SeededOrbitStage {
  stage: number;
  name: string;
  isBossStage: boolean;
  bossName: string | null;
  coreHp: number;
  turretSpeed: number;
  rings: SeededOrbitRing[];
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

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

const BOSS_NAMES = [
  'Aegis Prime',
  'Chronos Gyro',
  'Vortex Citadel',
  'Eclipse Warden',
  'Hyperion Core',
  'Nova Leviathan',
  'Singularity Crown',
  'Helios Bastion',
  'Obsidian Halo',
  'Omega Reactor',
  'Polaris Dreadnought',
  'Infinity Sentinel',
];

const RING_COLORS = ['#38BDF8', '#A855F7', '#F43F5E', '#F59E0B', '#2DD4BF'];

function buildOrbitStage(stage: number, rng: () => number): SeededOrbitStage {
  const isBoss = stage % 10 === 0;
  const tier = Math.floor((stage - 1) / 10);
  const bossName = isBoss ? BOSS_NAMES[(stage / 10 - 1) % BOSS_NAMES.length] : null;
  const coreHp = isBoss ? 14 + tier * 2 : Math.min(18, 7 + Math.floor(stage * 0.45));
  const ringCount = isBoss ? 3 : stage >= 25 ? 3 : stage >= 4 ? 2 : 1;

  const rings: SeededOrbitRing[] = [];
  for (let i = 0; i < ringCount; i++) {
    const radiusFactor = r2(0.42 + i * 0.17);
    const baseSpeed = r2(1.05 + tier * 0.14 + i * 0.28 + rng() * 0.32);
    const direction: 1 | -1 = (i + stage) % 2 === 0 ? 1 : -1;
    let pattern: 'steady' | 'stutter' | 'reverse_trap' = 'steady';
    if (isBoss && i === 1) pattern = 'reverse_trap';
    else if (stage >= 6 && (stage + i) % 3 === 0) pattern = 'reverse_trap';
    else if (stage >= 3 && (stage + i) % 2 === 0) pattern = 'stutter';

    const arcCount = isBoss
      ? i === 0
        ? 3
        : 2
      : Math.min(4, 2 + (stage >= 15 && i === 0 ? 1 : 0) + (rng() > 0.65 ? 1 : 0));
    const maxTotalSpan = Math.PI * (isBoss ? 1.25 : 1.05 + Math.min(0.25, tier * 0.025));
    const arcSpanRad = r2(maxTotalSpan / arcCount);

    rings.push({
      radiusFactor,
      thickness: isBoss && i === 0 ? 15 : 13,
      baseSpeed,
      direction,
      pattern,
      reverseInterval: r2(2.6 + rng() * 1.4),
      color: isBoss ? '#F43F5E' : RING_COLORS[(stage + i) % RING_COLORS.length],
      arcCount,
      arcSpanRad,
    });
  }

  return {
    stage,
    name: isBoss ? `BOSS: ${bossName}` : `Sector ${Math.ceil(stage / 10)} · Orbit ${stage}`,
    isBossStage: isBoss,
    bossName,
    coreHp,
    turretSpeed: r2(1.18 + Math.min(0.85, tier * 0.08)),
    rings,
  };
}

const argCount = process.argv.find((a) => a.startsWith('--count='));
const count = Math.max(101, Number(argCount?.split('=')[1] ?? 120));
const rng = mulberry32(773311);

const stages: SeededOrbitStage[] = [];
for (let s = 1; s <= count; s++) {
  stages.push(buildOrbitStage(s, rng));
}

const outPath = path.resolve(process.cwd(), 'apps/web/src/games/orbit-blaster/seededOrbitStages.json');
fs.writeFileSync(outPath, JSON.stringify(stages, null, 2));
console.log(`Seeded ${stages.length} unique Orbit Blaster stages -> ${outPath}`);
