import fs from 'node:fs';
import path from 'node:path';

export interface SeededCrossfireChart {
  id: number;
  name: string;
  chapter: number;
  startBpm: number;
  peakBpm: number;
  targetClears: number;
  heavyChance: number;
  sprinterChance: number;
  doubleBeatChance: number;
  tagline: string;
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

const TRACK_ADJ = [
  'Pulse',
  'Neon',
  'Hyper',
  'Synth',
  'Laser',
  'Turbo',
  'Solar',
  'Apex',
  'Cyber',
  'Sonic',
  'Nova',
  'Voltage',
];
const TRACK_NOUN = [
  'Clash',
  'Cadence',
  'Overdrive',
  'Crossfire',
  'Tempo',
  'Rhythm',
  'Sync',
  'Rush',
  'Beatdrop',
  'Frenzy',
];

function buildChart(id: number, rng: () => number): SeededCrossfireChart {
  const chapter = Math.ceil(id / 10);
  const startBpm = Math.min(165, 94 + Math.floor((id - 1) * 0.58) + Math.floor(rng() * 5));
  const peakBpm = Math.min(195, startBpm + 18 + Math.floor(rng() * 14));
  const targetClears = 14 + Math.floor(chapter * 2.5) + (id % 5 === 0 ? 6 : 0);
  const heavyChance = r2(Math.min(0.42, 0.1 + chapter * 0.025 + rng() * 0.05));
  const sprinterChance = r2(Math.min(0.38, (id >= 4 ? 0.08 : 0) + chapter * 0.022 + rng() * 0.05));
  const doubleBeatChance = r2(Math.min(0.45, (id >= 8 ? 0.1 : 0) + chapter * 0.028));

  const name = `${TRACK_ADJ[(id - 1) % TRACK_ADJ.length]} ${TRACK_NOUN[Math.floor((id - 1) / 2) % TRACK_NOUN.length]} ${id}`;
  const tagline =
    id % 10 === 0
      ? `Boss Track · ${startBpm}→${peakBpm} BPM Panic Drop!`
      : `${startBpm}→${peakBpm} BPM · Clear ${targetClears} drones`;

  return {
    id,
    name,
    chapter,
    startBpm,
    peakBpm,
    targetClears,
    heavyChance,
    sprinterChance,
    doubleBeatChance,
    tagline,
  };
}

const argCount = process.argv.find((a) => a.startsWith('--count='));
const count = Math.max(101, Number(argCount?.split('=')[1] ?? 120));
const rng = mulberry32(558822);

const charts: SeededCrossfireChart[] = [];
for (let i = 1; i <= count; i++) {
  charts.push(buildChart(i, rng));
}

const outPath = path.resolve(process.cwd(), 'apps/web/src/games/dual-thumb-crossfire/seededCrossfireCharts.json');
fs.writeFileSync(outPath, JSON.stringify(charts, null, 2));
console.log(`Seeded ${charts.length} unique Dual-Thumb Crossfire tracks -> ${outPath}`);
