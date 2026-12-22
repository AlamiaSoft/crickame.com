import seededMagnetRaw from './seededMagnetLevels.json';
import type {
  DailyLeaderboardEntry,
  MagnetLevelDef,
  MagnetObstacle,
  MagnetProgress,
  FieldOrbSpec,
  MagnetTargetSpec,
  Polarity,
} from './magnetTypes';

const STORAGE_KEY = 'magnet_slingshot_progress_v1';

export const MAGNET_WORLD_W = 1000;
export const MAGNET_WORLD_H = 620;

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const HANDCRAFTED_MAGNET_LEVELS: MagnetLevelDef[] = [
  {
    id: 'mag-1',
    index: 1,
    name: 'Curved Attraction',
    subtitle: 'Opposite poles pull your shot around the barrier',
    parMoves: 1,
    maxMoves: 4,
    launcher: { x: 130, y: 310 },
    defaultPolarity: 'north',
    obstacles: [{ kind: 'wall', x: 470, y: 170, w: 32, h: 280 }],
    fieldOrbs: [
      { x: 500, y: 110, polarity: 'south', anchored: true, strength: 1.35, radius: 24 },
      { x: 640, y: 230, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 790, y: 310, polarity: 'neutral', radius: 24 },
      { x: 760, y: 430, polarity: 'south', radius: 22 },
    ],
    hint: 'Fire North (+) above the wall — the South (-) anchor bends your orb into the chain!',
  },
  {
    id: 'mag-2',
    index: 2,
    name: 'Repulsion Slingshot',
    subtitle: 'Same polarity pushes orbs apart into a twin split',
    parMoves: 1,
    maxMoves: 4,
    launcher: { x: 130, y: 310 },
    defaultPolarity: 'south',
    obstacles: [
      { kind: 'hazard_pit', x: 500, y: 310, r: 58 },
    ],
    fieldOrbs: [
      { x: 495, y: 185, polarity: 'south', anchored: false, radius: 20 },
      { x: 495, y: 435, polarity: 'south', anchored: false, radius: 20 },
    ],
    targets: [
      { x: 810, y: 170, polarity: 'north', radius: 24 },
      { x: 810, y: 450, polarity: 'north', radius: 24 },
    ],
    hint: 'Use South (-) to skim between the two South orbs and fling both into the targets!',
  },
  {
    id: 'mag-3',
    index: 3,
    name: 'Void Corridor',
    subtitle: 'Thread between twin gravity pits using a magnetic curve',
    parMoves: 2,
    maxMoves: 5,
    launcher: { x: 120, y: 480 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'hazard_pit', x: 420, y: 390, r: 54 },
      { kind: 'hazard_pit', x: 600, y: 210, r: 54 },
      { kind: 'bumper', x: 410, y: 145, r: 24 },
    ],
    fieldOrbs: [
      { x: 520, y: 310, polarity: 'south', anchored: true, strength: 1.25, radius: 24 },
      { x: 705, y: 360, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 830, y: 165, polarity: 'neutral', radius: 23 },
      { x: 830, y: 470, polarity: 'south', radius: 23 },
    ],
    hint: 'Hook around the lower void pit or bank off the upper bumper to kick the field orb.',
  },
  {
    id: 'mag-4',
    index: 4,
    name: 'Triple Domino',
    subtitle: 'Trigger a 3-orb magnetic chain reaction for a Mega Clear',
    parMoves: 1,
    maxMoves: 4,
    launcher: { x: 130, y: 310 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'wall', x: 350, y: 120, w: 28, h: 120 },
      { kind: 'wall', x: 350, y: 380, w: 28, h: 120 },
    ],
    fieldOrbs: [
      { x: 520, y: 310, polarity: 'south', anchored: false, radius: 20 },
      { x: 640, y: 225, polarity: 'north', anchored: false, radius: 20 },
      { x: 640, y: 395, polarity: 'north', anchored: false, radius: 20 },
    ],
    targets: [
      { x: 835, y: 145, polarity: 'neutral', radius: 23 },
      { x: 860, y: 310, polarity: 'neutral', radius: 23 },
      { x: 835, y: 475, polarity: 'neutral', radius: 23 },
    ],
    hint: 'Drive straight through the gap into the central South orb — watch all 3 scatter!',
  },
  {
    id: 'mag-5',
    index: 5,
    name: 'Bipolar Pinch',
    subtitle: 'Alternate polarity to bend left or right through the gate',
    parMoves: 2,
    maxMoves: 5,
    launcher: { x: 125, y: 310 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'wall', x: 540, y: 215, w: 30, h: 190 },
      { kind: 'hazard_pit', x: 350, y: 310, r: 46 },
    ],
    fieldOrbs: [
      { x: 460, y: 120, polarity: 'south', anchored: true, strength: 1.45, radius: 24 },
      { x: 460, y: 500, polarity: 'north', anchored: true, strength: 1.45, radius: 24 },
      { x: 700, y: 200, polarity: 'north', anchored: false, radius: 19 },
      { x: 700, y: 420, polarity: 'south', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 850, y: 200, polarity: 'south', radius: 22 },
      { x: 850, y: 420, polarity: 'north', radius: 22 },
      { x: 730, y: 310, polarity: 'neutral', radius: 22 },
    ],
    hint: 'Flip polarity with Space: North curves high, South curves low around the center wall!',
  },
  {
    id: 'mag-6',
    index: 6,
    name: 'Pinball Dipole',
    subtitle: 'Combine elastic bumpers with magnetic slingshot arcs',
    parMoves: 2,
    maxMoves: 5,
    launcher: { x: 125, y: 510 },
    defaultPolarity: 'south',
    obstacles: [
      { kind: 'bumper', x: 360, y: 220, r: 28 },
      { kind: 'bumper', x: 560, y: 420, r: 28 },
      { kind: 'bumper', x: 650, y: 170, r: 26 },
      { kind: 'hazard_pit', x: 480, y: 310, r: 44 },
    ],
    fieldOrbs: [
      { x: 740, y: 310, polarity: 'north', anchored: false, radius: 20 },
      { x: 820, y: 210, polarity: 'south', anchored: false, radius: 18 },
    ],
    targets: [
      { x: 855, y: 120, polarity: 'neutral', radius: 22 },
      { x: 875, y: 330, polarity: 'south', radius: 22 },
      { x: 820, y: 500, polarity: 'north', radius: 22 },
    ],
    hint: 'Ricochet off the top-left bumper to whip past the pit and scatter the right cluster.',
  },
  {
    id: 'mag-7',
    index: 7,
    name: 'Orbital Vault',
    subtitle: 'Wrap your shot behind a reinforced blast bunker',
    parMoves: 2,
    maxMoves: 5,
    launcher: { x: 125, y: 310 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'wall', x: 640, y: 150, w: 30, h: 320 },
      { kind: 'wall', x: 640, y: 150, w: 170, h: 28 },
      { kind: 'hazard_pit', x: 430, y: 495, r: 48 },
    ],
    fieldOrbs: [
      { x: 760, y: 490, polarity: 'south', anchored: true, strength: 1.55, radius: 25 },
      { x: 750, y: 320, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 745, y: 225, polarity: 'south', radius: 22 },
      { x: 850, y: 320, polarity: 'neutral', radius: 22 },
      { x: 850, y: 440, polarity: 'north', radius: 22 },
    ],
    hint: 'Shoot low-right with North (+) — the bottom-right South anchor whips your shot UP inside the vault!',
  },
  {
    id: 'mag-8',
    index: 8,
    name: 'Gravity Gauntlet',
    subtitle: 'Thread a narrow corridor of void pits and opposing poles',
    parMoves: 2,
    maxMoves: 6,
    launcher: { x: 120, y: 310 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'hazard_pit', x: 350, y: 165, r: 52 },
      { kind: 'hazard_pit', x: 350, y: 455, r: 52 },
      { kind: 'hazard_pit', x: 580, y: 310, r: 50 },
    ],
    fieldOrbs: [
      { x: 470, y: 310, polarity: 'south', anchored: false, radius: 20 },
      { x: 710, y: 175, polarity: 'north', anchored: false, radius: 19 },
      { x: 710, y: 445, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 865, y: 150, polarity: 'south', radius: 22 },
      { x: 865, y: 310, polarity: 'neutral', radius: 22 },
      { x: 865, y: 470, polarity: 'south', radius: 22 },
    ],
    hint: 'Clip the middle orb slightly off-center to launch it over or under the center void pit.',
  },
  {
    id: 'mag-9',
    index: 9,
    name: 'Twin Reactor',
    subtitle: 'Four targets guarded by dual magnets and bounce pins',
    parMoves: 2,
    maxMoves: 6,
    launcher: { x: 120, y: 310 },
    defaultPolarity: 'south',
    obstacles: [
      { kind: 'wall', x: 455, y: 255, w: 30, h: 110 },
      { kind: 'bumper', x: 605, y: 130, r: 26 },
      { kind: 'bumper', x: 605, y: 490, r: 26 },
      { kind: 'hazard_pit', x: 720, y: 310, r: 44 },
    ],
    fieldOrbs: [
      { x: 360, y: 145, polarity: 'north', anchored: true, strength: 1.3, radius: 23 },
      { x: 360, y: 475, polarity: 'south', anchored: true, strength: 1.3, radius: 23 },
      { x: 645, y: 235, polarity: 'south', anchored: false, radius: 19 },
      { x: 645, y: 385, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 860, y: 145, polarity: 'neutral', radius: 21 },
      { x: 870, y: 265, polarity: 'north', radius: 21 },
      { x: 870, y: 360, polarity: 'south', radius: 21 },
      { x: 860, y: 480, polarity: 'neutral', radius: 21 },
    ],
    hint: 'Curve around the center divider into the floating orbs to detonate both upper and lower flanks.',
  },
  {
    id: 'mag-10',
    index: 10,
    name: 'Supercollider Finale',
    subtitle: 'Five targets, four chain orbs — master the Mega Clear',
    parMoves: 2,
    maxMoves: 6,
    launcher: { x: 120, y: 310 },
    defaultPolarity: 'north',
    obstacles: [
      { kind: 'hazard_pit', x: 340, y: 310, r: 45 },
      { kind: 'wall', x: 525, y: 95, w: 28, h: 135 },
      { kind: 'wall', x: 525, y: 390, w: 28, h: 135 },
      { kind: 'bumper', x: 660, y: 310, r: 26 },
    ],
    fieldOrbs: [
      { x: 450, y: 180, polarity: 'south', anchored: false, radius: 19 },
      { x: 450, y: 440, polarity: 'south', anchored: false, radius: 19 },
      { x: 750, y: 215, polarity: 'north', anchored: false, radius: 19 },
      { x: 750, y: 405, polarity: 'north', anchored: false, radius: 19 },
    ],
    targets: [
      { x: 650, y: 130, polarity: 'neutral', radius: 21 },
      { x: 870, y: 155, polarity: 'south', radius: 21 },
      { x: 885, y: 310, polarity: 'neutral', radius: 22 },
      { x: 870, y: 465, polarity: 'south', radius: 21 },
      { x: 650, y: 490, polarity: 'neutral', radius: 21 },
    ],
    hint: 'Slingshot around the central pit into the top or bottom South orb to ignite the entire collider!',
  },
];

const SEEDED_MAGNET_EXTRA = (seededMagnetRaw as MagnetLevelDef[]).filter(
  (l) => l.index > HANDCRAFTED_MAGNET_LEVELS.length
);

export const MAGNET_LEVELS: MagnetLevelDef[] = [
  ...HANDCRAFTED_MAGNET_LEVELS,
  ...SEEDED_MAGNET_EXTRA,
];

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

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buildDailyMagnetLevel(dateKey: string = getTodayDateKey()): MagnetLevelDef {
  const rng = mulberry32(hashDateKey(`magnet-daily-${dateKey}`));
  const obstacles: MagnetObstacle[] = [];
  const fieldOrbs: FieldOrbSpec[] = [];
  const targets: MagnetTargetSpec[] = [];

  const launcherY = 200 + Math.round(rng() * 220);
  const pattern = Math.floor(rng() * 3);

  if (pattern === 0) {
    obstacles.push({ kind: 'wall', x: 460 + Math.round(rng() * 70), y: 185, w: 30, h: 250 });
    obstacles.push({ kind: 'hazard_pit', x: 350, y: launcherY > 310 ? 175 : 445, r: 46 });
    obstacles.push({ kind: 'bumper', x: 660, y: 140 + Math.round(rng() * 340), r: 25 });
  } else if (pattern === 1) {
    obstacles.push({ kind: 'hazard_pit', x: 420, y: 200, r: 48 });
    obstacles.push({ kind: 'hazard_pit', x: 540, y: 420, r: 48 });
    obstacles.push({ kind: 'bumper', x: 475, y: 310, r: 26 });
  } else {
    obstacles.push({ kind: 'wall', x: 510, y: 95, w: 28, h: 155 });
    obstacles.push({ kind: 'wall', x: 510, y: 370, w: 28, h: 155 });
    obstacles.push({ kind: 'hazard_pit', x: 365, y: 310, r: 44 });
  }

  // Anchored deflector magnet
  fieldOrbs.push({
    x: 470 + Math.round(rng() * 110),
    y: rng() > 0.5 ? 115 : 505,
    polarity: rng() > 0.5 ? 'south' : 'north',
    anchored: true,
    strength: 1.4,
    radius: 24,
  });

  // 3 mobile chain orbs
  for (let i = 0; i < 3; i++) {
    const ox = 580 + Math.round(rng() * 145);
    const oy = 155 + i * 155 + Math.round((rng() - 0.5) * 45);
    fieldOrbs.push({
      x: ox,
      y: Math.max(105, Math.min(515, oy)),
      polarity: (i + (rng() > 0.5 ? 1 : 0)) % 2 === 0 ? 'north' : 'south',
      anchored: false,
      radius: 19,
    });
  }

  // 4 targets on the right zone
  const targetCount = 4;
  for (let i = 0; i < targetCount; i++) {
    const tx = 785 + Math.round(rng() * 95);
    const ty = 120 + i * 125 + Math.round((rng() - 0.5) * 35);
    const pol: Polarity | 'neutral' =
      i % 3 === 0 ? 'neutral' : i % 3 === 1 ? 'north' : 'south';
    targets.push({
      x: tx,
      y: Math.max(95, Math.min(525, ty)),
      polarity: pol,
      radius: 22,
    });
  }

  // Deterministic separation pass so coils, obstacles, and target orbs never overlap
  for (let pass = 0; pass < 4; pass++) {
    for (const orb of fieldOrbs) {
      if (orb.anchored) continue;
      const orbR = orb.radius ?? 19;
      for (const obs of obstacles) {
        if (obs.kind === 'wall' && obs.w !== undefined && obs.h !== undefined) {
          const cx = Math.max(obs.x, Math.min(obs.x + obs.w, orb.x));
          const cy = Math.max(obs.y, Math.min(obs.y + obs.h, orb.y));
          const dx = orb.x - cx;
          const dy = orb.y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < orbR + 24) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            orb.x += nx * (orbR + 24 - dist);
            orb.y += ny * (orbR + 24 - dist);
          }
        } else if (obs.r !== undefined) {
          const minDist = orbR + obs.r + 24;
          const dx = orb.x - obs.x;
          const dy = orb.y - obs.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            orb.x += nx * (minDist - dist);
            orb.y += ny * (minDist - dist);
          }
        }
      }
      orb.x = Math.max(545, Math.min(735, orb.x));
      orb.y = Math.max(105, Math.min(515, orb.y));
    }

    for (const target of targets) {
      const tR = target.radius ?? 22;
      for (const orb of fieldOrbs) {
        const orbR = orb.radius ?? 19;
        const minDist = orbR + tR + 36;
        const dx = target.x - orb.x;
        const dy = target.y - orb.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          target.x += nx * (minDist - dist);
          target.y += ny * (minDist - dist);
        }
      }
      for (const obs of obstacles) {
        if (obs.r !== undefined) {
          const minDist = obs.r + tR + 24;
          const dx = target.x - obs.x;
          const dy = target.y - obs.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const ny = dist > 0.001 ? dy / dist : 0;
            target.x += nx * (minDist - dist);
            target.y += ny * (minDist - dist);
          }
        }
      }
      target.x = Math.max(760, Math.min(910, target.x));
      target.y = Math.max(95, Math.min(525, target.y));
    }
  }

  return {
    id: `daily-${dateKey}`,
    index: 0,
    name: `Daily Collider ${dateKey}`,
    subtitle: 'Seeded daily puzzle — compete for the fewest moves',
    isDaily: true,
    dailyDate: dateKey,
    parMoves: 2,
    maxMoves: 6,
    launcher: { x: 120, y: launcherY },
    defaultPolarity: rng() > 0.5 ? 'north' : 'south',
    obstacles,
    fieldOrbs,
    targets,
    hint: 'Every player gets today’s exact layout — beat Par (2 moves) to top the move-count board!',
  };
}

export function buildSeededDailyLeaderboard(
  dateKey: string,
  playerEntries: DailyLeaderboardEntry[]
): DailyLeaderboardEntry[] {
  const rng = mulberry32(hashDateKey(`lb-${dateKey}`));
  const rivalNames = ['FluxPilot', 'GaussArc', 'PolarityX', 'TeslaSpin', 'CoreCurve'];
  const benchmarks: DailyLeaderboardEntry[] = [
    {
      id: `bench-1-${dateKey}`,
      name: rivalNames[Math.floor(rng() * rivalNames.length)],
      moves: 1,
      score: 3650 + Math.floor(rng() * 250),
      date: dateKey,
    },
    {
      id: `bench-2-${dateKey}`,
      name: 'DipoleAce',
      moves: 2,
      score: 2920 + Math.floor(rng() * 180),
      date: dateKey,
    },
    {
      id: `bench-3-${dateKey}`,
      name: 'OrbitCurve',
      moves: 3,
      score: 2240 + Math.floor(rng() * 160),
      date: dateKey,
    },
    {
      id: `bench-4-${dateKey}`,
      name: 'Slingshot99',
      moves: 4,
      score: 1680 + Math.floor(rng() * 140),
      date: dateKey,
    },
  ];

  const merged = [...benchmarks, ...playerEntries];
  merged.sort((a, b) => {
    if (a.moves !== b.moves) return a.moves - b.moves;
    return b.score - a.score;
  });
  return merged.slice(0, 8);
}

export function loadMagnetProgress(): MagnetProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MagnetProgress>;
      return {
        bestMoves: parsed.bestMoves ?? {},
        dailyEntries: parsed.dailyEntries ?? {},
        megaClears: parsed.megaClears ?? 0,
        totalTargetsCleared: parsed.totalTargetsCleared ?? 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestMoves: {},
    dailyEntries: {},
    megaClears: 0,
    totalTargetsCleared: 0,
  };
}

export function recordMagnetClear(
  level: MagnetLevelDef,
  movesUsed: number,
  score: number,
  targetsCleared: number,
  wasMegaClear: boolean
): MagnetProgress {
  const prog = loadMagnetProgress();
  const prevBest = prog.bestMoves[level.id];
  if (prevBest === undefined || movesUsed < prevBest) {
    prog.bestMoves[level.id] = movesUsed;
  }
  prog.totalTargetsCleared += targetsCleared;
  if (wasMegaClear) {
    prog.megaClears += 1;
  }

  if (level.isDaily && level.dailyDate) {
    const list = prog.dailyEntries[level.dailyDate] ?? [];
    list.push({
      id: `you-${Date.now()}`,
      name: 'You',
      moves: movesUsed,
      score,
      date: level.dailyDate,
      isPlayer: true,
    });
    list.sort((a, b) => (a.moves !== b.moves ? a.moves - b.moves : b.score - a.score));
    prog.dailyEntries[level.dailyDate] = list.slice(0, 5);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
  } catch {
    // ignore storage errors
  }
  return prog;
}
