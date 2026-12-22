import fs from 'node:fs';
import path from 'node:path';
import type {
  BlockColorTag,
  TableMotionMode,
  TopplerLevelDef,
  TowerBlockSpec,
} from '../src/towertoppler/topplerTypes';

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

const COLORS: BlockColorTag[] = ['crimson', 'cyan', 'amber', 'violet'];

const TABLE_MOTIONS: Array<{
  mode: TableMotionMode;
  label: string;
  hint: string;
}> = [
  {
    mode: 'cw',
    label: 'Clockwise Spin',
    hint: 'Lead the clockwise-spinning weak point to detonate the stack!',
  },
  {
    mode: 'ccw',
    label: 'Anti-Clockwise Spin',
    hint: 'Counter-rotating turntable! Time your heavy ball into the glowing core.',
  },
  {
    mode: 'still',
    label: 'Still Pedestal',
    hint: 'Stationary precision stack — pick off support pillars and color-match cores.',
  },
  {
    mode: 'vertical_bob',
    label: 'Elevator Lift',
    hint: 'The platform rises and falls! Catch the weak-point cluster at the crest.',
  },
  {
    mode: 'reverse_spin',
    label: 'Reverse-Spin Deck',
    hint: 'Turntable flips CW/CCW mid-stage! Wait for the pause before striking.',
  },
  {
    mode: 'bob_and_spin',
    label: 'Spinning Elevator',
    hint: 'Double hazard: rotating AND bobbing vertically! Use TNT or Black Hole skins.',
  },
];

const TOWER_NAMES = [
  'Prism Spire',
  'Twin Bastion',
  'Helix Citadel',
  'Domino Crown',
  'Reactor Core',
  'Ziggurat Vault',
  'Crossbeam Keep',
  'Obsidian Obelisk',
  'Dynamo Tower',
  'Monolith Ring',
];

function buildTowerBlocks(template: number, rng: () => number, tier: number): TowerBlockSpec[] {
  const blocks: TowerBlockSpec[] = [];
  const primary = COLORS[Math.floor(rng() * COLORS.length)];
  const secondary = COLORS[(COLORS.indexOf(primary) + 1 + Math.floor(rng() * 3)) % COLORS.length];
  const stories = Math.min(5, 3 + Math.floor(tier / 3));

  if (template === 0) {
    // Square 4-pillar pagoda with central weak-point core
    let y = 0;
    for (let s = 0; s < stories; s++) {
      const spread = Math.max(0.75, 1.35 - s * 0.16);
      const col = s % 2 === 0 ? primary : secondary;
      const steel = s === 0 && tier >= 3;
      const pColor: BlockColorTag = steel ? 'steel' : col;
      blocks.push({ lx: -spread, ly: r2(y), lz: -spread, w: 0.65, h: 1.0, d: 0.65, color: pColor });
      blocks.push({ lx: spread, ly: r2(y), lz: -spread, w: 0.65, h: 1.0, d: 0.65, color: pColor });
      blocks.push({ lx: -spread, ly: r2(y), lz: spread, w: 0.65, h: 1.0, d: 0.65, color: pColor });
      blocks.push({ lx: spread, ly: r2(y), lz: spread, w: 0.65, h: 1.0, d: 0.65, color: pColor });
      if (s === 0 || s === stories - 1) {
        blocks.push({
          lx: 0,
          ly: r2(y),
          lz: 0,
          w: 0.85,
          h: 0.9,
          d: 0.85,
          color: col,
          isWeakPoint: true,
        });
      }
      y += 1.0;
      const slabW = r2(spread * 2 + 0.85);
      blocks.push({ lx: 0, ly: r2(y), lz: 0, w: slabW, h: 0.32, d: slabW, color: col });
      y += 0.32;
    }
  } else if (template === 1) {
    // Twin bridge towers linked by weak-point keystone
    for (const side of [-1.45, 1.45]) {
      let y = 0;
      for (let s = 0; s < stories; s++) {
        const col = s % 2 === 0 ? primary : secondary;
        blocks.push({ lx: side, ly: r2(y), lz: -0.65, w: 0.72, h: 0.95, d: 0.72, color: col });
        blocks.push({ lx: side, ly: r2(y), lz: 0.65, w: 0.72, h: 0.95, d: 0.72, color: col });
        y += 0.95;
        blocks.push({ lx: side, ly: r2(y), lz: 0, w: 1.05, h: 0.3, d: 2.0, color: col });
        y += 0.3;
      }
    }
    blocks.push({
      lx: 0,
      ly: 1.25,
      lz: 0,
      w: 2.3,
      h: 0.35,
      d: 1.0,
      color: primary,
    });
    blocks.push({
      lx: 0,
      ly: 1.6,
      lz: 0,
      w: 0.95,
      h: 0.95,
      d: 0.95,
      color: primary,
      isWeakPoint: true,
    });
    blocks.push({
      lx: 0,
      ly: 0,
      lz: 0,
      w: 0.85,
      h: 1.25,
      d: 0.85,
      color: secondary,
      isWeakPoint: true,
    });
  } else if (template === 2) {
    // Hexagonal ring fortress with central explosive core
    const radius = 1.65;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      const lx = r2(Math.cos(ang) * radius);
      const lz = r2(Math.sin(ang) * radius);
      const col = i % 2 === 0 ? primary : secondary;
      blocks.push({ lx, ly: 0, lz, w: 0.72, h: 1.15, d: 0.72, color: col });
      blocks.push({ lx, ly: 1.15, lz, w: 0.68, h: 1.0, d: 0.68, color: secondary });
    }
    blocks.push({ lx: 0, ly: 0, lz: 0, w: 1.0, h: 1.05, d: 1.0, color: primary, isWeakPoint: true });
    blocks.push({ lx: 0, ly: 1.05, lz: 0, w: 1.0, h: 1.05, d: 1.0, color: secondary, isWeakPoint: true });
    blocks.push({ lx: 0, ly: 2.15, lz: 0, w: 2.8, h: 0.34, d: 2.8, color: primary });
    blocks.push({ lx: 0, ly: 2.49, lz: 0, w: 0.95, h: 1.0, d: 0.95, color: primary, isWeakPoint: true });
  } else if (template === 3) {
    // Stepped pyramid stack
    let y = 0;
    const layers = Math.min(4, 3 + (tier >= 4 ? 1 : 0));
    for (let l = 0; l < layers; l++) {
      const count = layers - l;
      const span = (count - 1) * 0.95;
      const col = l % 2 === 0 ? primary : secondary;
      for (let i = 0; i < count; i++) {
        const lx = r2(-span * 0.5 + i * 0.95);
        const isWeak = l === 1 && i === Math.floor(count / 2);
        blocks.push({
          lx,
          ly: r2(y),
          lz: 0,
          w: 0.82,
          h: 0.92,
          d: 1.25,
          color: col,
          isWeakPoint: isWeak,
        });
      }
      y += 0.92;
      if (l < layers - 1) {
        blocks.push({
          lx: 0,
          ly: r2(y),
          lz: 0,
          w: r2(count * 0.95),
          h: 0.28,
          d: 1.35,
          color: col,
        });
        y += 0.28;
      }
    }
  } else {
    // Crossbeam Jenga-style alternating stack
    let y = 0;
    for (let s = 0; s < stories + 1; s++) {
      const col = s % 2 === 0 ? primary : secondary;
      const alongX = s % 2 === 0;
      for (const offset of [-0.92, 0, 0.92]) {
        const isWeak = offset === 0 && (s === 1 || s === stories - 1);
        blocks.push({
          lx: alongX ? 0 : offset,
          ly: r2(y),
          lz: alongX ? offset : 0,
          w: alongX ? 2.55 : 0.72,
          h: 0.78,
          d: alongX ? 0.72 : 2.55,
          color: s === 0 && offset !== 0 && tier >= 4 ? 'steel' : col,
          isWeakPoint: isWeak,
        });
      }
      y += 0.78;
    }
  }

  return blocks;
}

function buildLevel(id: number, rng: () => number): TopplerLevelDef {
  const tier = Math.floor((id - 1) / 15);
  const motionSpec = TABLE_MOTIONS[(id - 1) % TABLE_MOTIONS.length];
  const template = (id - 1) % 5;
  const blocks = buildTowerBlocks(template, rng, tier);

  const baseSpeed = r2(0.38 + Math.min(0.85, tier * 0.09 + rng() * 0.16));
  const spinSpeed =
    motionSpec.mode === 'still' || motionSpec.mode === 'vertical_bob'
      ? 0
      : baseSpeed;

  const bobAmplitude =
    motionSpec.mode === 'vertical_bob' || motionSpec.mode === 'bob_and_spin'
      ? r2(0.55 + Math.min(0.55, tier * 0.06 + rng() * 0.2))
      : undefined;
  const bobSpeed =
    bobAmplitude !== undefined ? r2(1.25 + Math.min(1.1, tier * 0.1 + rng() * 0.35)) : undefined;

  const reverseSpinInterval =
    motionSpec.mode === 'reverse_spin' ? r2(3.6 - Math.min(1.4, tier * 0.15)) : undefined;

  const name = `${TOWER_NAMES[(id - 1) % TOWER_NAMES.length]} ${Math.ceil(id / 10)}`;
  const ammo = Math.max(4, Math.min(7, 6 - Math.floor(tier / 4)));

  return {
    id,
    name,
    subtitle: `${motionSpec.label} · ${blocks.length} blocks`,
    ammo,
    tableMotion: motionSpec.mode,
    tableMotionLabel: motionSpec.label,
    spinSpeed,
    reverseSpinInterval,
    bobAmplitude,
    bobSpeed,
    targetLineY: 0.65,
    hint: motionSpec.hint,
    blocks,
  };
}

const argCount = process.argv.find((a) => a.startsWith('--count='));
const count = Math.max(101, Number(argCount?.split('=')[1] ?? 120));
const rng = mulberry32(991042);

const levels: TopplerLevelDef[] = [];
for (let i = 1; i <= count; i++) {
  levels.push(buildLevel(i, rng));
}

const outPath = path.resolve(process.cwd(), 'apps/web/src/games/tower-toppler/seededTopplerLevels.json');
fs.writeFileSync(outPath, JSON.stringify(levels, null, 2));
console.log(`Seeded ${levels.length} unique Tower Toppler stages -> ${outPath}`);
