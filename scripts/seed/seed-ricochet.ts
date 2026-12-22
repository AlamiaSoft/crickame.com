import fs from 'node:fs';
import path from 'node:path';
import type {
  RicochetBiome,
  RicochetLevelDef,
  SniperTargetDef,
  WallSegment,
} from '../src/ricochet/ricochetTypes';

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

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const BIOMES: Array<{ id: RicochetBiome; label: string; adjectives: string[] }> = [
  {
    id: 'steel_vault',
    label: 'Steel Vault',
    adjectives: ['Iron', 'Bunker', 'Vault', 'Rivet', 'Titanium', 'Forge'],
  },
  {
    id: 'prism_mirrors',
    label: 'Prism Mirrors',
    adjectives: ['Crystal', 'Refract', 'Prism', 'Spectrum', 'Diamond', 'Laser'],
  },
  {
    id: 'cyber_chamber',
    label: 'Cyber Chamber',
    adjectives: ['Neon', 'Vector', 'Matrix', 'Pulse', 'Quantum', 'Apex'],
  },
];

const NOUNS = [
  'Bankshot',
  'Corridor',
  'Crossfire',
  'Ricochet',
  'Gauntlet',
  'Chevron',
  'Baffle',
  'Mirage',
  'Gatehouse',
  'Labyrinth',
  'Pinball',
  'Vortex',
];

function buildStage(id: number, rng: () => number): RicochetLevelDef {
  // Biome shifts every 5 stages!
  const biomeIdx = Math.floor((id - 1) / 5) % BIOMES.length;
  const biome = BIOMES[biomeIdx];
  const tier = Math.floor((id - 1) / 15); // 0..7 escalating complexity

  const adj = biome.adjectives[Math.floor(rng() * biome.adjectives.length)];
  const noun = NOUNS[Math.floor(rng() * NOUNS.length)];
  const name = `${adj} ${noun}`;

  // Place shooter on left, bottom-left, or bottom-center
  const shooterMode = id % 3;
  const shooter =
    shooterMode === 0
      ? { x: 0.1, y: round3(0.42 + (rng() - 0.5) * 0.28) }
      : shooterMode === 1
      ? { x: round3(0.14 + rng() * 0.12), y: 0.84 }
      : { x: 0.5, y: 0.88 };

  const walls: WallSegment[] = [];
  const targets: SniperTargetDef[] = [];
  const layoutKind = (id - 1) % 6;
  const wallKind: 'steel' | 'prism' = biome.id === 'prism_mirrors' ? 'prism' : 'steel';

  if (layoutKind === 0) {
    // Center divider forcing roof or floor bank shot
    const xPos = round3(0.42 + (rng() - 0.5) * 0.14);
    const gapTop = rng() > 0.5;
    walls.push({
      x1: xPos,
      y1: gapTop ? 0.28 : 0.08,
      x2: xPos,
      y2: gapTop ? 0.92 : 0.72,
      kind: wallKind,
    });
    if (tier >= 1) {
      walls.push({
        x1: round3(xPos + 0.18),
        y1: gapTop ? 0.08 : 0.42,
        x2: round3(xPos + 0.18),
        y2: gapTop ? 0.52 : 0.92,
        kind: 'prism',
      });
    }
  } else if (layoutKind === 1) {
    // Angled 45-deg prism deflectors
    const shift = (rng() - 0.5) * 0.1;
    walls.push({
      x1: round3(0.32 + shift),
      y1: 0.18,
      x2: round3(0.5 + shift),
      y2: 0.36,
      kind: 'prism',
    });
    walls.push({
      x1: round3(0.68 - shift),
      y1: 0.78,
      x2: round3(0.84 - shift),
      y2: 0.6,
      kind: 'prism',
    });
    if (tier >= 2) {
      walls.push({
        x1: 0.46,
        y1: 0.55,
        x2: 0.46,
        y2: 0.82,
        kind: 'moving',
        moveDy: 0.1,
        moveSpeed: round3(1.1 + tier * 0.14),
        movePhase: round3(rng() * Math.PI * 2),
      });
    }
  } else if (layoutKind === 2) {
    // Zigzag twin baffles
    walls.push({ x1: 0.34, y1: 0.06, x2: 0.34, y2: round3(0.55 + rng() * 0.1), kind: wallKind });
    walls.push({ x1: 0.62, y1: round3(0.38 - rng() * 0.08), x2: 0.62, y2: 0.94, kind: wallKind });
    if (tier >= 1) {
      walls.push({
        x1: 0.46,
        y1: 0.22,
        x2: 0.54,
        y2: 0.14,
        kind: 'prism',
      });
    }
  } else if (layoutKind === 3) {
    // Horizontal shelves creating top/middle/bottom lanes
    walls.push({ x1: 0.24, y1: 0.36, x2: 0.72, y2: 0.36, kind: wallKind });
    walls.push({ x1: 0.32, y1: 0.66, x2: 0.82, y2: 0.66, kind: 'prism' });
  } else if (layoutKind === 4) {
    // Diamond chamber center
    const cx = 0.52;
    const cy = 0.48;
    const r = round3(0.11 + rng() * 0.04);
    walls.push({ x1: cx, y1: cy - r, x2: cx + r, y2: cy, kind: 'prism' });
    walls.push({ x1: cx + r, y1: cy, x2: cx, y2: cy + r, kind: 'prism' });
    walls.push({ x1: cx, y1: cy + r, x2: cx - r, y2: cy, kind: wallKind });
    walls.push({ x1: cx - r, y1: cy, x2: cx, y2: cy - r, kind: wallKind });
  } else {
    // Moving gatehouse + angled corner mirror
    walls.push({
      x1: 0.48,
      y1: 0.22,
      x2: 0.48,
      y2: 0.54,
      kind: 'moving',
      moveDy: 0.18,
      moveSpeed: round3(1.15 + Math.min(1.4, tier * 0.18)),
      movePhase: round3(rng() * Math.PI * 2),
    });
    walls.push({ x1: 0.78, y1: 0.12, x2: 0.92, y2: 0.26, kind: 'prism' });
    walls.push({ x1: 0.78, y1: 0.88, x2: 0.92, y2: 0.74, kind: 'prism' });
  }

  // Place 2 to 5 targets spaced cleanly away from shooter and walls
  const targetCount = Math.min(5, 2 + Math.floor(id / 22) + (rng() > 0.55 ? 1 : 0));
  for (let t = 0; t < targetCount; t++) {
    let tx = 0.75;
    let ty = 0.5;
    for (let attempt = 0; attempt < 25; attempt++) {
      const candX = round3(0.24 + rng() * 0.66);
      const candY = round3(0.14 + rng() * 0.7);
      if (Math.hypot(candX - shooter.x, candY - shooter.y) < 0.22) continue;
      const tooCloseTarget = targets.some((o) => Math.hypot(o.x - candX, o.y - candY) < 0.14);
      if (tooCloseTarget) continue;
      // Keep clear of wall centerpoints
      const nearWall = walls.some((w) => {
        const mx = (w.x1 + w.x2) * 0.5;
        const my = (w.y1 + w.y2) * 0.5;
        return Math.hypot(candX - mx, candY - my) < 0.08;
      });
      if (nearWall) continue;
      tx = candX;
      ty = candY;
      break;
    }

    const canPatrol = id >= 12 && t === targetCount - 1 && rng() > 0.45;
    const target: SniperTargetDef = {
      x: tx,
      y: ty,
      radius: 17,
    };
    if (canPatrol) {
      if (rng() > 0.5) {
        target.patrolDx = round3(0.06 + rng() * 0.06);
      } else {
        target.patrolDy = round3(0.06 + rng() * 0.06);
      }
      target.patrolSpeed = round3(1.1 + rng() * 0.8);
    }
    targets.push(target);
  }

  const maxBounces = Math.min(10, 5 + Math.floor(tier / 2));
  const hints = [
    'Bank off the outer frame to sweep multiple targets in a single ricochet!',
    'Use the cyan prism mirrors to thread past the central bunker.',
    'Time the moving baffle and watch the slow-mo kill cam!',
    'Line up a 1-shot multi-kill for 3 Stars and a trick-shot clip.',
  ];

  return {
    id,
    name,
    biome: biome.id,
    biomeLabel: biome.label,
    shooter,
    maxShots: 3,
    maxBounces,
    hint: hints[id % hints.length],
    walls,
    targets,
  };
}

const argCount = process.argv.find((a) => a.startsWith('--count='));
const count = Math.max(101, Number(argCount?.split('=')[1] ?? 120));
const rng = mulberry32(20261222);

const levels: RicochetLevelDef[] = [];
for (let i = 1; i <= count; i++) {
  levels.push(buildStage(i, rng));
}

const outPath = path.resolve(process.cwd(), 'apps/web/src/games/ricochet-sniper/seededRicochetLevels.json');
fs.writeFileSync(outPath, JSON.stringify(levels, null, 2));
console.log(`Seeded ${levels.length} unique Ricochet Sniper stages -> ${outPath}`);
