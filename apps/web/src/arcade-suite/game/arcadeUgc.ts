import {
  generateHordeLevel,
  generateRicochetLevel,
  HordeBiome,
  HordeObstacle,
  RicochetTarget,
  RicochetWall,
  TOTAL_HORDE_ARCHETYPES,
} from './levelGenerator';
import { createPlanetGenerator } from './prng';
import { ClassicLudoFormat, GameId, PlanetKind } from './types';

export type UgcGameId =
  | 'ricochet'
  | 'horde'
  | 'carrom'
  | 'orbit'
  | 'slice'
  | 'classic_ludo'
  | 'ludo'
  | 'merge'
  | 'stack';

export const TIER1_SPATIAL_GAMES: UgcGameId[] = ['ricochet', 'horde'];
export const TIER2_PHYSICS_GAMES: UgcGameId[] = ['carrom', 'orbit', 'slice'];
export const TIER3_RULES_GAMES: UgcGameId[] = ['classic_ludo', 'ludo', 'merge', 'stack'];

export function isSpatialUgcGame(game: UgcGameId): boolean {
  return (
    game === 'ricochet' ||
    game === 'horde' ||
    game === 'carrom' ||
    game === 'orbit' ||
    game === 'slice'
  );
}

export interface RicochetUgcData {
  emitterX: number;
  maxShots: number;
  walls: Array<Pick<RicochetWall, 'x' | 'y' | 'w' | 'h' | 'kind'>>;
  targets: Array<Pick<RicochetTarget, 'x' | 'y' | 'r' | 'kind'>>;
}

export interface HordeUgcData {
  biome: HordeBiome;
  targetKills: number;
  speedScale: number;
  hpScale: number;
  hasBoss: boolean;
  obstacles: HordeObstacle[];
}

export interface CarromUgcDisc {
  kind: 'white' | 'dark' | 'queen';
  x: number;
  y: number;
}

export interface CarromUgcData {
  maxShots: number;
  discs: CarromUgcDisc[];
}

export interface OrbitUgcPlanet {
  x: number;
  y: number;
  kind: PlanetKind;
  orbitRadius: number;
  dir: 1 | -1;
}

export interface OrbitUgcData {
  planets: OrbitUgcPlanet[];
}

export interface SliceUgcData {
  shapeName: string;
  targetPct: number;
  rotSpeed: number;
  vertices: Array<{ x: number; y: number }>;
}

export interface LudoHouseRules {
  preDeployedPawn: boolean;
  doubleDice: boolean;
  extraSafeStars: boolean;
  captureRequiredToHome: boolean;
  fastMode: boolean;
}

export interface ClassicLudoUgcData extends LudoHouseRules {
  format: ClassicLudoFormat;
}

export type TurboLudoUgcData = LudoHouseRules;

export interface MergeUgcData {
  gravityScale: number;
  bounceScale: number;
  clutterCount: number;
  maxStarterTier: number;
  targetScore: number;
}

export interface StackUgcData {
  baseWidth: number;
  speedScale: number;
  crushThreshold: number;
  targetFloors: number;
}

export type ArcadeUgcDataMap = {
  ricochet: RicochetUgcData;
  horde: HordeUgcData;
  carrom: CarromUgcData;
  orbit: OrbitUgcData;
  slice: SliceUgcData;
  classic_ludo: ClassicLudoUgcData;
  ludo: TurboLudoUgcData;
  merge: MergeUgcData;
  stack: StackUgcData;
};

export type ArcadeUgcCreation<G extends UgcGameId = UgcGameId> = {
  v: 1;
  id: string;
  game: G;
  title: string;
  author: string;
  verified: boolean;
  verifiedMetric?: number;
  createdAt: number;
  data: ArcadeUgcDataMap[G];
};

const STORAGE_KEY = 'gamepad_win_arcade_ugc_v1';
const MAX_SAVED_CREATIONS = 60;

export function getUgcStudioMeta(game: UgcGameId): {
  studioTitle: string;
  badge: string;
  verifyRule: string;
  metricLabel: string;
} {
  switch (game) {
    case 'ricochet':
      return {
        studioTitle: 'Ricochet Puzzle Maker',
        badge: 'Tier 1 · Tactical Puzzle',
        verifyRule: 'Clear every target within your shot limit to verify.',
        metricLabel: 'shots',
      };
    case 'horde':
      return {
        studioTitle: 'Tiny Horde Sector Architect',
        badge: 'Tier 1 · Arena Survival',
        verifyRule: 'Reach your kill quota & defeat any boss to verify.',
        metricLabel: 'kills',
      };
    case 'carrom':
      return {
        studioTitle: 'Carrom Trickshot Maker',
        badge: 'Tier 2 · Trickshot Board',
        verifyRule: 'Pot all white pieces (+ Queen if placed) within shots.',
        metricLabel: 'shots',
      };
    case 'orbit':
      return {
        studioTitle: 'Orbit Constellation Editor',
        badge: 'Tier 2 · Slingshot Chain',
        verifyRule: 'Snap cleanly onto the final planet to verify.',
        metricLabel: 'pts',
      };
    case 'slice':
      return {
        studioTitle: 'Slice Shape Studio',
        badge: 'Tier 2 · Precision Geometry',
        verifyRule: 'Land a Close, Sharp, or Perfect slice on your shape.',
        metricLabel: '% err',
      };
    case 'classic_ludo':
      return {
        studioTitle: 'Classic Ludo House Rules Lab',
        badge: 'Tier 3 · Rule Mutators',
        verifyRule: 'Win a match with these House Rules to stamp Verified.',
        metricLabel: 'turns',
      };
    case 'ludo':
      return {
        studioTitle: 'Turbo Ludo House Rules Lab',
        badge: 'Tier 3 · Fast Rule Mutators',
        verifyRule: 'Win a round with these House Rules to stamp Verified.',
        metricLabel: 'turns',
      };
    case 'merge':
      return {
        studioTitle: 'Snack Drop Challenge Designer',
        badge: 'Tier 3 · Gravity & Clutter',
        verifyRule: 'Hit your Target Score before the jar overflows.',
        metricLabel: 'pts',
      };
    case 'stack':
      return {
        studioTitle: 'Stack & Crush Challenge Designer',
        badge: 'Tier 3 · Tower Physics',
        verifyRule: 'Reach your Target Floors goal to verify.',
        metricLabel: 'floors',
      };
  }
}

export function isSupportedUgcGame(game: GameId): game is UgcGameId {
  return game !== 'flip' && game !== 'golf';
}

export function generateUgcId(): string {
  return `ugc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function computeConvexHull(pts: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const unique: Array<{ x: number; y: number }> = [];
  for (const p of pts) {
    if (!unique.some((u) => Math.hypot(u.x - p.x, u.y - p.y) < 6)) {
      unique.push({ x: Math.round(p.x), y: Math.round(p.y) });
    }
  }
  if (unique.length < 3) return unique;

  const sorted = [...unique].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));
  const cross = (o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Array<{ x: number; y: number }> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Array<{ x: number; y: number }> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

export function createStarterUgc<G extends UgcGameId>(
  game: G,
  author = 'Player'
): ArcadeUgcCreation<G> {
  const cleanAuthor = author.trim().slice(0, 18) || 'Player';
  const base = {
    v: 1 as const,
    id: generateUgcId(),
    game,
    author: cleanAuthor,
    verified: false,
    createdAt: Date.now(),
  };

  if (game === 'ricochet') {
    return {
      ...base,
      title: 'Neon Bank Bunker',
      data: {
        emitterX: 210,
        maxShots: 4,
        walls: [
          { x: 110, y: 268, w: 200, h: 18, kind: 'steel' },
          { x: 162, y: 344, w: 96, h: 14, kind: 'glass' },
        ],
        targets: [
          { x: 124, y: 175, r: 18, kind: 'bot' },
          { x: 296, y: 175, r: 18, kind: 'bot' },
          { x: 210, y: 210, r: 16, kind: 'barrel' },
        ],
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'horde') {
    return {
      ...base,
      title: 'Crossfire Bastion',
      data: {
        biome: 'nebula_rift',
        targetKills: 20,
        speedScale: 1.05,
        hpScale: 1.0,
        hasBoss: true,
        obstacles: [
          { x: -180, y: -165, r: 24, kind: 'pillar' },
          { x: 180, y: -165, r: 24, kind: 'pillar' },
          { x: -180, y: 165, r: 24, kind: 'pillar' },
          { x: 180, y: 165, r: 24, kind: 'pillar' },
          { x: 0, y: -230, r: 18, kind: 'beacon' },
        ],
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'carrom') {
    return {
      ...base,
      title: 'Pocket Corner Split',
      data: {
        maxShots: 6,
        discs: [
          { kind: 'queen', x: 210, y: 278 },
          { kind: 'white', x: 112, y: 182 },
          { kind: 'white', x: 308, y: 182 },
          { kind: 'white', x: 210, y: 242 },
          { kind: 'dark', x: 174, y: 278 },
          { kind: 'dark', x: 246, y: 278 },
        ],
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'orbit') {
    return {
      ...base,
      title: 'Twin Booster Hop',
      data: {
        planets: [
          { x: 0, y: 0, kind: 'anchor', orbitRadius: 50, dir: 1 },
          { x: -64, y: -175, kind: 'spinner', orbitRadius: 46, dir: -1 },
          { x: 74, y: -355, kind: 'booster', orbitRadius: 48, dir: 1 },
          { x: -45, y: -560, kind: 'drifter', orbitRadius: 44, dir: -1 },
          { x: 42, y: -745, kind: 'unstable', orbitRadius: 46, dir: 1 },
          { x: 0, y: -935, kind: 'anchor', orbitRadius: 52, dir: 1 },
        ],
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'slice') {
    return {
      ...base,
      title: 'Octagon Scale Test',
      data: {
        shapeName: 'Crafted Hexagon',
        targetPct: 40,
        rotSpeed: 0.25,
        vertices: [
          { x: -68, y: -52 },
          { x: 48, y: -74 },
          { x: 96, y: -8 },
          { x: 72, y: 74 },
          { x: -34, y: 84 },
          { x: -94, y: 20 },
        ],
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'classic_ludo') {
    return {
      ...base,
      title: 'Express Twin-Die Clash',
      data: {
        format: '4p',
        preDeployedPawn: true,
        doubleDice: true,
        extraSafeStars: true,
        captureRequiredToHome: false,
        fastMode: true,
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'ludo') {
    return {
      ...base,
      title: 'Blitz Capture Rules',
      data: {
        preDeployedPawn: true,
        doubleDice: true,
        extraSafeStars: false,
        captureRequiredToHome: true,
        fastMode: true,
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'merge') {
    return {
      ...base,
      title: 'Bouncy Fruit Jam',
      data: {
        gravityScale: 1.15,
        bounceScale: 1.65,
        clutterCount: 3,
        maxStarterTier: 3,
        targetScore: 1200,
      },
    } as ArcadeUgcCreation<G>;
  }

  return {
    ...base,
    title: 'Hyper Slim Tower',
    data: {
      baseWidth: 160,
      speedScale: 1.2,
      crushThreshold: 3,
      targetFloors: 12,
    },
  } as ArcadeUgcCreation<G>;
}

const RANDOM_TITLE_WORDS: Record<
  UgcGameId,
  { adjs: string[]; nouns: string[] }
> = {
  ricochet: {
    adjs: ['Prism', 'Cobalt', 'Neon', 'Glass', 'Turbo', 'Crimson', 'Volt'],
    nouns: ['Bunker', 'Corridor', 'Chamber', 'Vault', 'Split', 'Bank'],
  },
  horde: {
    adjs: ['Orbital', 'Solar', 'Cryo', 'Omega', 'Nova', 'Apex'],
    nouns: ['Sector', 'Bastion', 'Outpost', 'Citadel', 'Relay', 'Trench'],
  },
  carrom: {
    adjs: ['Royal', 'Corner', 'Velvet', 'Diamond', 'Sharp', 'Grand'],
    nouns: ['Split', 'Bank', 'Cluster', 'Break', 'Gambit', 'Pocket'],
  },
  orbit: {
    adjs: ['Lunar', 'Drift', 'Pulse', 'Aether', 'Star', 'Vortex'],
    nouns: ['Chain', 'Leap', 'Belt', 'Arc', 'Relay', 'Slingshot'],
  },
  slice: {
    adjs: ['Razor', 'Facet', 'Crystal', 'Prime', 'Golden', 'Spinning'],
    nouns: ['Prism', 'Shard', 'Slab', 'Cut', 'Wedge', 'Gem'],
  },
  classic_ludo: {
    adjs: ['Royal', 'Grand', 'Express', 'Blitz', 'Chaos', 'Imperial'],
    nouns: ['Clash', 'Derby', 'Rules', 'Gauntlet', 'Table', 'Rally'],
  },
  ludo: {
    adjs: ['Hyper', 'Twin-Die', 'Sprint', 'Nitro', 'Wild', 'Dash'],
    nouns: ['Sprint', 'Blitz', 'Track', 'Clash', 'Race', 'Rush'],
  },
  merge: {
    adjs: ['Bouncy', 'Heavy', 'Sugar', 'Gravity', 'Frenzy', 'Chaos'],
    nouns: ['Jar', 'Drop', 'Mix', 'Crush', 'Jam', 'Overflow'],
  },
  stack: {
    adjs: ['Skyline', 'Razor', 'Titan', 'Tempo', 'Laser', 'Slim'],
    nouns: ['Spire', 'Tower', 'Drop', 'Stack', 'Peak', 'Climb'],
  },
};

function pickRandomTitle(game: UgcGameId): string {
  const pool = RANDOM_TITLE_WORDS[game];
  const adj = pool.adjs[Math.floor(Math.random() * pool.adjs.length)];
  const noun = pool.nouns[Math.floor(Math.random() * pool.nouns.length)];
  return `${adj} ${noun}`.slice(0, 28);
}

export function generateRandomUgc<G extends UgcGameId>(
  game: G,
  author = 'Player'
): ArcadeUgcCreation<G> {
  const cleanAuthor = author.trim().slice(0, 18) || 'Player';
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const base = {
    v: 1 as const,
    id: generateUgcId(),
    game,
    author: cleanAuthor,
    verified: false,
    createdAt: Date.now(),
  };

  if (game === 'ricochet') {
    const stageIndex = 1 + Math.floor(Math.random() * 18);
    const lvl = generateRicochetLevel(seed, stageIndex);
    return {
      ...base,
      title: pickRandomTitle('ricochet'),
      data: {
        emitterX: Math.max(56, Math.min(364, Math.round(lvl.emitter.x))),
        maxShots: Math.max(2, Math.min(8, lvl.maxShots + (Math.random() < 0.35 ? 1 : 0))),
        walls: lvl.walls.slice(0, 10).map((w) => ({
          x: Math.round(w.x),
          y: Math.round(w.y),
          w: Math.round(w.w),
          h: Math.round(w.h),
          kind: w.kind,
        })),
        targets: lvl.targets.slice(0, 10).map((t) => ({
          x: Math.round(t.x),
          y: Math.round(t.y),
          r: Math.round(t.r),
          kind: t.kind,
        })),
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'horde') {
    const levelIndex = 1 + Math.floor(Math.random() * TOTAL_HORDE_ARCHETYPES);
    const lvl = generateHordeLevel(seed, levelIndex);
    const obstacles = lvl.obstacles
      .filter((o) => Math.abs(o.x) <= 420 && Math.abs(o.y) <= 420)
      .slice(0, 14);
    const targetKills = Math.max(10, Math.min(40, Math.round(lvl.targetKills / 2) * 2));
    return {
      ...base,
      title: lvl.sectorName.slice(0, 28) || pickRandomTitle('horde'),
      data: {
        biome: lvl.biome,
        targetKills,
        speedScale: lvl.speedScale,
        hpScale: Number((1 + Math.min(0.4, (lvl.swarmerHp - 1) * 0.15)).toFixed(2)),
        hasBoss: lvl.hasBoss || Math.random() < 0.4,
        obstacles,
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'carrom') {
    const discs: CarromUgcDisc[] = [];
    const whiteCount = 4 + Math.floor(Math.random() * 4);
    const darkCount = 2 + Math.floor(Math.random() * 4);
    const includeQueen = Math.random() < 0.75;

    const tryPlace = (kind: CarromUgcDisc['kind'], minX: number, maxX: number, minY: number, maxY: number) => {
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = Math.round(minX + Math.random() * (maxX - minX));
        const y = Math.round(minY + Math.random() * (maxY - minY));
        if (discs.every((d) => Math.hypot(d.x - x, d.y - y) >= 28)) {
          discs.push({ kind, x, y });
          return;
        }
      }
    };

    if (includeQueen) {
      tryPlace('queen', 160, 260, 210, 305);
    }
    for (let i = 0; i < whiteCount; i++) {
      tryPlace('white', 88, 332, 152, 340);
    }
    for (let i = 0; i < darkCount; i++) {
      tryPlace('dark', 88, 332, 152, 340);
    }

    return {
      ...base,
      title: pickRandomTitle('carrom'),
      data: {
        maxShots: Math.max(4, Math.min(10, whiteCount + 2)),
        discs,
      },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'orbit') {
    const gen = createPlanetGenerator(seed);
    const desiredCount = 5 + Math.floor(Math.random() * 4); // 5..8 planets
    const planets: OrbitUgcPlanet[] = [];
    let prev = gen.generateNext(null, 0);
    planets.push({
      x: Math.max(-110, Math.min(110, Math.round(prev.baseX))),
      y: 0,
      kind: 'anchor',
      orbitRadius: Math.max(42, Math.min(60, Math.round(prev.orbitRadius / 2) * 2)),
      dir: prev.dir,
    });

    for (let i = 1; i < desiredCount; i++) {
      const next = gen.generateNext(prev, i);
      const y = Math.round(next.baseY);
      if (y < -1050 && planets.length >= 4) break;
      const clampedY = Math.max(-1050, Math.min(planets[planets.length - 1].y - 125, y));
      const orbitRadius = Math.max(36, Math.min(64, Math.round(next.orbitRadius / 2) * 2));
      planets.push({
        x: Math.max(-155, Math.min(155, Math.round(next.baseX))),
        y: clampedY,
        kind: next.kind,
        orbitRadius,
        dir: next.dir,
      });
      prev = next;
    }

    return {
      ...base,
      title: pickRandomTitle('orbit'),
      data: { planets },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'slice') {
    const count = 5 + Math.floor(Math.random() * 4);
    const baseAngle = Math.random() * Math.PI * 2;
    const rawVerts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * (Math.PI / count) * 0.65;
      const r = 64 + Math.random() * 42;
      rawVerts.push({
        x: Math.round(Math.cos(a) * r),
        y: Math.round(Math.sin(a) * r),
      });
    }
    const hull = computeConvexHull(rawVerts);
    const vertices =
      hull.length >= 3
        ? hull
        : [
            { x: -72, y: -56 },
            { x: 64, y: -74 },
            { x: 96, y: 12 },
            { x: 42, y: 84 },
            { x: -84, y: 46 },
          ];
    const targetChoices = [25, 30, 35, 40, 45, 50, 55, 60, 65];
    const targetPct = targetChoices[Math.floor(Math.random() * targetChoices.length)];
    const rotSpeed = Number((Math.floor(Math.random() * 13) * 0.05).toFixed(2));
    const title = pickRandomTitle('slice');
    return {
      ...base,
      title,
      data: {
        shapeName: title,
        targetPct,
        rotSpeed,
        vertices,
      },
    } as ArcadeUgcCreation<G>;
  }

  const pickRuleSet = (minActive: number, maxActive: number): LudoHouseRules => {
    const keys: Array<keyof LudoHouseRules> = [
      'preDeployedPawn',
      'doubleDice',
      'extraSafeStars',
      'captureRequiredToHome',
      'fastMode',
    ];
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    const activeCount = minActive + Math.floor(Math.random() * (maxActive - minActive + 1));
    const active = new Set(keys.slice(0, activeCount));
    return {
      preDeployedPawn: active.has('preDeployedPawn'),
      doubleDice: active.has('doubleDice'),
      extraSafeStars: active.has('extraSafeStars'),
      captureRequiredToHome: active.has('captureRequiredToHome'),
      fastMode: active.has('fastMode'),
    };
  };

  if (game === 'classic_ludo') {
    const formats: ClassicLudoFormat[] = ['1v1', '3p', '4p', '2v2'];
    const format = formats[Math.floor(Math.random() * formats.length)];
    const rules = pickRuleSet(2, 4);
    return {
      ...base,
      title: pickRandomTitle('classic_ludo'),
      data: { format, ...rules },
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'ludo') {
    return {
      ...base,
      title: pickRandomTitle('ludo'),
      data: pickRuleSet(2, 3),
    } as ArcadeUgcCreation<G>;
  }

  if (game === 'merge') {
    const gravityScale = Number((0.8 + Math.floor(Math.random() * 9) * 0.1).toFixed(1));
    const bounceScale = Number((0.65 + Math.floor(Math.random() * 10) * 0.15).toFixed(2));
    const clutterCount = Math.floor(Math.random() * 6);
    const maxStarterTier = 2 + Math.floor(Math.random() * 4);
    const maxSteps = clutterCount >= 4 ? 4 : 8; // 800..1400 or 800..2200
    const targetScore = 800 + Math.floor(Math.random() * maxSteps) * 200;
    return {
      ...base,
      title: pickRandomTitle('merge'),
      data: {
        gravityScale,
        bounceScale,
        clutterCount,
        maxStarterTier,
        targetScore,
      },
    } as ArcadeUgcCreation<G>;
  }

  // stack
  const baseWidth = 110 + Math.floor(Math.random() * 12) * 10; // 110..220
  const maxSpeedSteps = baseWidth <= 130 ? 8 : 13; // 0.85..1.20 if narrow, else 0.85..1.45
  const speedScale = Number((0.85 + Math.floor(Math.random() * maxSpeedSteps) * 0.05).toFixed(2));
  const crushThreshold = 2 + Math.floor(Math.random() * 4);
  const targetFloors = 8 + Math.floor(Math.random() * 8) * 2;
  return {
    ...base,
    title: pickRandomTitle('stack'),
    data: {
      baseWidth,
      speedScale,
      crushThreshold,
      targetFloors,
    },
  } as ArcadeUgcCreation<G>;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (norm.length % 4)) % 4;
  const padded = norm + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

const VALID_GAMES: Set<string> = new Set([
  'ricochet',
  'horde',
  'carrom',
  'orbit',
  'slice',
  'classic_ludo',
  'ludo',
  'merge',
  'stack',
]);

export function encodeArcadeUgcParam(creation: ArcadeUgcCreation): string {
  const payload: ArcadeUgcCreation = {
    ...creation,
    v: 1,
    title: (creation.title || 'Custom Creation').trim().slice(0, 28) || 'Custom Creation',
    author: (creation.author || 'Player').trim().slice(0, 18) || 'Player',
  };
  return toBase64Url(JSON.stringify(payload));
}

export function buildArcadeUgcShareUrl(creation: ArcadeUgcCreation): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('ugc', encodeArcadeUgcParam(creation));
  return url.toString();
}

export function decodeArcadeUgcFromUrl(): ArcadeUgcCreation | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('ugc');
    if (!raw) return null;
    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<ArcadeUgcCreation>;
    if (!parsed || parsed.v !== 1 || !parsed.game || !VALID_GAMES.has(parsed.game) || !parsed.data) {
      return null;
    }
    return {
      v: 1,
      id: typeof parsed.id === 'string' ? parsed.id : generateUgcId(),
      game: parsed.game,
      title: typeof parsed.title === 'string' ? parsed.title.slice(0, 28) : 'Shared Creation',
      author: typeof parsed.author === 'string' ? parsed.author.slice(0, 18) : 'Creator',
      verified: Boolean(parsed.verified),
      verifiedMetric: typeof parsed.verifiedMetric === 'number' ? parsed.verifiedMetric : undefined,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      data: parsed.data as ArcadeUgcDataMap[UgcGameId],
    };
  } catch {
    return null;
  }
}

export function clearArcadeUgcQueryParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('ugc')) {
      url.searchParams.delete('ugc');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore
  }
}

export function loadMyArcadeCreations(): ArcadeUgcCreation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ArcadeUgcCreation =>
        Boolean(item && typeof item.id === 'string' && typeof item.game === 'string' && VALID_GAMES.has(item.game) && item.data)
    );
  } catch {
    return [];
  }
}

export function saveMyArcadeCreation(creation: ArcadeUgcCreation): ArcadeUgcCreation[] {
  const existing = loadMyArcadeCreations();
  const idx = existing.findIndex((c) => c.id === creation.id);
  const copy = JSON.parse(JSON.stringify(creation)) as ArcadeUgcCreation;
  if (idx >= 0) {
    existing[idx] = copy;
  } else {
    existing.unshift(copy);
  }
  const trimmed = existing.slice(0, MAX_SAVED_CREATIONS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
  return trimmed;
}

export function deleteMyArcadeCreation(id: string): ArcadeUgcCreation[] {
  const filtered = loadMyArcadeCreations().filter((c) => c.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
  return filtered;
}
