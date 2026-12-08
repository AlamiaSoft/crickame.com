import { hashString, mulberry32 } from './prng';
import { generateSignalBoard, SignalBoard } from './signalGenerator';
import { GameId } from './types';

// ---------------------------------------------------------------------------
// Flip & Stick Level Types & Generator
// ---------------------------------------------------------------------------

export type FlipBiome = 'neon_loft' | 'cyber_lab' | 'magma_foundry' | 'mint_station';

export interface FlipObstacle {
  id: number;
  kind: 'spike' | 'vacuum' | 'saw' | 'laser' | 'boost';
  side: 'floor' | 'ceiling' | 'mid';
  x: number;
  y: number;
  w: number;
  h: number;
  patrolRange?: number;
  patrolSpeed?: number;
  patrolPhase?: number;
  pulsePeriod?: number;
  pulseOffset?: number;
}

export interface FlipCoin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export interface FlipLevel {
  stageIndex: number;
  seed: number;
  biome: FlipBiome;
  topY: number;
  bottomY: number;
  length: number;
  speed: number;
  obstacles: FlipObstacle[];
  coins: FlipCoin[];
}

const FLIP_BIOMES: FlipBiome[] = ['neon_loft', 'cyber_lab', 'magma_foundry', 'mint_station'];

export function generateFlipLevel(seed: number, stageIndex: number): FlipLevel {
  const levelSeed = (seed ^ Math.imul(stageIndex + 11, 2654435761)) >>> 0;
  const rng = mulberry32(levelSeed);

  const topY = 74;
  const bottomY = 506;
  const midY = (topY + bottomY) * 0.5;
  const biome = FLIP_BIOMES[(stageIndex - 1 + Math.floor(rng() * 2)) % FLIP_BIOMES.length];

  const difficulty = Math.min(1, (stageIndex - 1) / 14);
  const speed = Math.round(270 + difficulty * 215);
  const length = Math.round(1950 + Math.min(1900, (stageIndex - 1) * 185));

  const obstacles: FlipObstacle[] = [];
  const coins: FlipCoin[] = [];
  let nextObstacleId = 1;
  let nextCoinId = 1;

  // Minimum safe horizontal window so player always has time to flip between lanes
  const minGap = Math.max(155, Math.round(speed * 0.46));
  let cursorX = 430;
  let safeSide: 'floor' | 'ceiling' = 'floor';

  while (cursorX < length - 300) {
    const stepGap = minGap + Math.round(rng() * (95 - difficulty * 35));
    const hazardSide: 'floor' | 'ceiling' = rng() < 0.72 ? (safeSide === 'floor' ? 'ceiling' : 'floor') : safeSide;
    // Flip safeSide whenever we threaten the current safe side
    if (hazardSide === safeSide) {
      safeSide = safeSide === 'floor' ? 'ceiling' : 'floor';
    }

    const roll = rng();
    if (stageIndex >= 2 && roll < 0.24) {
      // Mid-corridor floating saw drone: both floor & ceiling lanes are safe!
      const offset = (rng() * 2 - 1) * 65;
      obstacles.push({
        id: nextObstacleId++,
        kind: 'saw',
        side: 'mid',
        x: cursorX,
        y: midY + offset,
        w: 44,
        h: 44,
        patrolRange: stageIndex >= 4 ? 46 : 0,
        patrolSpeed: 2.2 + rng() * 1.1,
        patrolPhase: rng() * Math.PI * 2,
      });
      // Arc of coins on both or chosen safe lane
      const coinY = safeSide === 'floor' ? bottomY - 40 : topY + 40;
      for (let i = -1; i <= 1; i++) {
        coins.push({ id: nextCoinId++, x: cursorX + i * 34, y: coinY, collected: false });
      }
    } else if (stageIndex >= 3 && roll < 0.44) {
      // Robot vacuum patrolling along floor or ceiling
      const w = 58;
      const h = 32;
      const y = hazardSide === 'floor' ? bottomY - h : topY;
      obstacles.push({
        id: nextObstacleId++,
        kind: 'vacuum',
        side: hazardSide,
        x: cursorX,
        y,
        w,
        h,
        patrolRange: 42 + rng() * 44,
        patrolSpeed: 1.7 + difficulty * 1.4,
        patrolPhase: rng() * Math.PI * 2,
      });
      // Place coins in the opposite clear lane
      const clearY = hazardSide === 'floor' ? topY + 42 : bottomY - 42;
      for (let i = 0; i < 3; i++) {
        coins.push({ id: nextCoinId++, x: cursorX + (i - 1) * 32, y: clearY, collected: false });
      }
    } else if (stageIndex >= 4 && roll < 0.62) {
      // Laser barrier protruding from floor or ceiling (with subtle pulse telegraph)
      const h = 150 + Math.round(rng() * 45);
      const y = hazardSide === 'floor' ? bottomY - h : topY;
      obstacles.push({
        id: nextObstacleId++,
        kind: 'laser',
        side: hazardSide,
        x: cursorX,
        y,
        w: 18,
        h,
        pulsePeriod: 2.3 - difficulty * 0.45,
        pulseOffset: rng() * 2.0,
      });
      const clearY = hazardSide === 'floor' ? topY + 44 : bottomY - 44;
      coins.push({ id: nextCoinId++, x: cursorX, y: clearY, collected: false });
      coins.push({ id: nextCoinId++, x: cursorX + 36, y: clearY, collected: false });
    } else {
      // Classic spike cluster
      const spikeCount = 1 + (rng() < 0.35 + difficulty * 0.3 ? 1 : 0);
      const w = spikeCount * 34 + 10;
      const h = 38 + Math.round(rng() * 10);
      const y = hazardSide === 'floor' ? bottomY - h : topY;
      obstacles.push({
        id: nextObstacleId++,
        kind: 'spike',
        side: hazardSide,
        x: cursorX,
        y,
        w,
        h,
      });
      // Diagonal transition coin trail leading into the safe lane
      const fromY = hazardSide === 'floor' ? bottomY - 76 : topY + 76;
      const toY = hazardSide === 'floor' ? topY + 44 : bottomY - 44;
      for (let i = 0; i < 3; i++) {
        const t = i / 2;
        coins.push({
          id: nextCoinId++,
          x: cursorX - 50 + i * 38,
          y: fromY + (toY - fromY) * t,
          collected: false,
        });
      }
    }

    // Occasional safe-lane boost pad
    if (rng() < 0.18 && cursorX + 90 < length - 320) {
      const clearSide = hazardSide === 'floor' ? 'ceiling' : 'floor';
      obstacles.push({
        id: nextObstacleId++,
        kind: 'boost',
        side: clearSide,
        x: cursorX + 18,
        y: clearSide === 'floor' ? bottomY - 12 : topY,
        w: 72,
        h: 12,
      });
    }

    cursorX += stepGap;
  }

  return {
    stageIndex,
    seed: levelSeed,
    biome,
    topY,
    bottomY,
    length,
    speed,
    obstacles,
    coins,
  };
}

// ---------------------------------------------------------------------------
// Pocket Golf Level Types & Generator
// ---------------------------------------------------------------------------

export type GolfBiome = 'midnight_links' | 'neon_putting' | 'solar_dunes' | 'glacier_park';

export interface GolfWall {
  x: number;
  y: number;
  w: number;
  h: number;
  axis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface GolfRail {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  bounciness?: number;
}

export interface GolfBumper {
  x: number;
  y: number;
  r: number;
  boost: number;
}

export interface GolfZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'sand' | 'boost';
  dirX?: number;
  dirY?: number;
}

export interface GolfPortal {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  color: string;
}

export interface GolfLevel {
  holeIndex: number;
  seed: number;
  biome: GolfBiome;
  par: number;
  bounds: { x: number; y: number; w: number; h: number };
  tee: { x: number; y: number };
  cup: { x: number; y: number; r: number };
  walls: GolfWall[];
  rails: GolfRail[];
  bumpers: GolfBumper[];
  zones: GolfZone[];
  portals: GolfPortal[];
}

const GOLF_BIOMES: GolfBiome[] = ['midnight_links', 'neon_putting', 'solar_dunes', 'glacier_park'];

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const b = c1 / c2;
  return Math.hypot(px - (x1 + b * vx), py - (y1 + b * vy));
}

function segmentHitsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  pad: number
): boolean {
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (x >= rx - pad && x <= rx + rw + pad && y >= ry - pad && y <= ry + rh + pad) {
      return true;
    }
  }
  return false;
}

function isHoleReachable(level: GolfLevel): boolean {
  const { bounds, tee, cup, walls, bumpers, portals } = level;
  const ballR = 9.5;
  const stepDt = 1 / 60;

  // Try 48 radial angles x 2 power levels (plus portal targets if any) to confirm solvability
  for (let pass = 0; pass < 2; pass++) {
    const speed = pass === 0 ? 780 : 1040;
    for (let a = 0; a < 48; a++) {
      const ang = -Math.PI + (a / 48) * Math.PI * 2;
      let x = tee.x;
      let y = tee.y;
      let vx = Math.cos(ang) * speed;
      let vy = Math.sin(ang) * speed;
      let portalCooldown = 0;

      for (let step = 0; step < 190; step++) {
        x += vx * stepDt;
        y += vy * stepDt;
        vx *= 0.986;
        vy *= 0.986;
        if (portalCooldown > 0) portalCooldown -= stepDt;

        // Bounds bounce
        if (x - ballR < bounds.x) {
          x = bounds.x + ballR;
          vx = Math.abs(vx) * 0.85;
        } else if (x + ballR > bounds.x + bounds.w) {
          x = bounds.x + bounds.w - ballR;
          vx = -Math.abs(vx) * 0.85;
        }
        if (y - ballR < bounds.y) {
          y = bounds.y + ballR;
          vy = Math.abs(vy) * 0.85;
        } else if (y + ballR > bounds.y + bounds.h) {
          y = bounds.y + bounds.h - ballR;
          vy = -Math.abs(vy) * 0.85;
        }

        // Static wall collisions (skip moving gates for static reachability check)
        for (const w of walls) {
          if (w.moveRange && w.moveRange > 0) continue;
          const cx = Math.max(w.x, Math.min(x, w.x + w.w));
          const cy = Math.max(w.y, Math.min(y, w.y + w.h));
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < ballR && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            x += nx * (ballR - dist);
            y += ny * (ballR - dist);
            const dot = vx * nx + vy * ny;
            if (dot < 0) {
              vx = (vx - 2 * dot * nx) * 0.84;
              vy = (vy - 2 * dot * ny) * 0.84;
            }
          }
        }

        for (const b of bumpers) {
          const dx = x - b.x;
          const dy = y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < ballR + b.r && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            x = b.x + nx * (ballR + b.r + 1);
            y = b.y + ny * (ballR + b.r + 1);
            const outSpeed = Math.max(Math.hypot(vx, vy) * b.boost, 360);
            vx = nx * outSpeed;
            vy = ny * outSpeed;
          }
        }

        if (portalCooldown <= 0) {
          for (const p of portals) {
            if (Math.hypot(x - p.ax, y - p.ay) < p.r) {
              x = p.bx;
              y = p.by;
              portalCooldown = 0.45;
              break;
            }
            if (Math.hypot(x - p.bx, y - p.by) < p.r) {
              x = p.ax;
              y = p.ay;
              portalCooldown = 0.45;
              break;
            }
          }
        }

        if (Math.hypot(x - cup.x, y - cup.y) <= cup.r + 2) {
          return true;
        }
        if (Math.hypot(vx, vy) < 16) break;
      }
    }
  }

  // Fallback check: clear corridor around rails
  return !walls.some(
    (w) => !w.moveRange && segmentHitsRect(tee.x, tee.y, cup.x, cup.y, w.x, w.y, w.w, w.h, 8)
  );
}

export function generateGolfLevel(seed: number, holeIndex: number): GolfLevel {
  const holeSeed = (seed ^ Math.imul(holeIndex + 37, 2246822519)) >>> 0;
  const bounds = { x: 24, y: 84, w: 372, h: 492 };
  const biome = GOLF_BIOMES[(holeIndex - 1) % GOLF_BIOMES.length];
  const cupRadius = Math.max(15, 19 - Math.min(4, Math.floor((holeIndex - 1) / 8)));

  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = mulberry32((holeSeed + attempt * 9973) >>> 0);
    const walls: GolfWall[] = [];
    const rails: GolfRail[] = [];
    const bumpers: GolfBumper[] = [];
    const zones: GolfZone[] = [];
    const portals: GolfPortal[] = [];

    const archetype = (holeIndex + attempt) % 6;
    let teeX = bounds.x + bounds.w * (0.22 + rng() * 0.56);
    const teeY = bounds.y + bounds.h - 56;
    let cupX = bounds.x + bounds.w * (0.22 + rng() * 0.56);
    const cupY = bounds.y + 62 + rng() * 28;
    let par = holeIndex <= 2 ? 2 : 3;

    // Corner deflector rails add crisp trickshot rebounds
    if (rng() < 0.72) {
      const cornerSize = 44 + Math.round(rng() * 18);
      if (rng() < 0.5) {
        rails.push({ x1: bounds.x, y1: bounds.y + cornerSize, x2: bounds.x + cornerSize, y2: bounds.y, bounciness: 0.92 });
      }
      if (rng() < 0.5) {
        rails.push({
          x1: bounds.x + bounds.w - cornerSize,
          y1: bounds.y,
          x2: bounds.x + bounds.w,
          y2: bounds.y + cornerSize,
          bounciness: 0.92,
        });
      }
    }

    if (archetype === 0) {
      // Split center island + side corridors
      const wallW = 132 + Math.round(rng() * 38);
      const wallH = 22;
      const wallX = bounds.x + (bounds.w - wallW) * 0.5 + (rng() - 0.5) * 44;
      const wallY = bounds.y + bounds.h * (0.44 + rng() * 0.1);
      walls.push({ x: wallX, y: wallY, w: wallW, h: wallH });

      if (holeIndex >= 2) {
        bumpers.push({
          x: wallX > bounds.x + 120 ? bounds.x + 62 : bounds.x + bounds.w - 62,
          y: wallY - 72,
          r: 17,
          boost: 1.15,
        });
      }
    } else if (archetype === 1) {
      // Staggered S-chicane baffles
      par = 3;
      teeX = bounds.x + 68 + rng() * 36;
      cupX = bounds.x + bounds.w - 68 - rng() * 36;
      const barW = 205 + Math.round(rng() * 34);
      walls.push({ x: bounds.x, y: bounds.y + bounds.h * 0.62, w: barW, h: 20 });
      walls.push({ x: bounds.x + bounds.w - barW, y: bounds.y + bounds.h * 0.34, w: barW, h: 20 });
      if (rng() < 0.65) {
        zones.push({
          x: bounds.x + bounds.w * 0.38,
          y: bounds.y + bounds.h * 0.45,
          w: 76,
          h: 44,
          kind: 'sand',
        });
      }
    } else if (archetype === 2) {
      // Pinball bumper garden
      const count = 3 + Math.min(3, Math.floor(holeIndex / 3));
      for (let i = 0; i < count; i++) {
        const bx = bounds.x + 68 + rng() * (bounds.w - 136);
        const by = bounds.y + 150 + rng() * (bounds.h - 260);
        if (Math.hypot(bx - teeX, by - teeY) > 70 && Math.hypot(bx - cupX, by - cupY) > 70) {
          bumpers.push({ x: bx, y: by, r: 16 + Math.round(rng() * 5), boost: 1.18 });
        }
      }
      if (holeIndex >= 3) {
        zones.push({
          x: bounds.x + bounds.w * 0.5 - 30,
          y: bounds.y + bounds.h * 0.56,
          w: 60,
          h: 82,
          kind: 'boost',
          dirX: 0,
          dirY: -1,
        });
      }
    } else if (archetype === 3) {
      // Angled bank-shot corridor + pocket cup
      par = 3;
      const pocketLeft = rng() < 0.5;
      cupX = pocketLeft ? bounds.x + 56 : bounds.x + bounds.w - 56;
      teeX = pocketLeft ? bounds.x + bounds.w - 72 : bounds.x + 72;
      walls.push({
        x: pocketLeft ? bounds.x + 128 : bounds.x + bounds.w - 224,
        y: bounds.y + 146,
        w: 96,
        h: 20,
      });
      rails.push({
        x1: pocketLeft ? bounds.x + bounds.w - 92 : bounds.x,
        y1: bounds.y + 190,
        x2: pocketLeft ? bounds.x + bounds.w : bounds.x + 92,
        y2: bounds.y + 282,
        bounciness: 0.94,
      });
    } else if (archetype === 4) {
      // Warp portal shortcut + split barrier
      par = holeIndex >= 5 ? 3 : 2;
      walls.push({
        x: bounds.x + 42,
        y: bounds.y + bounds.h * 0.48,
        w: bounds.w - 84,
        h: 22,
      });
      if (holeIndex >= 2) {
        const leftEntry = rng() < 0.5;
        portals.push({
          ax: leftEntry ? bounds.x + 64 : bounds.x + bounds.w - 64,
          ay: bounds.y + bounds.h * 0.68,
          bx: leftEntry ? bounds.x + bounds.w - 76 : bounds.x + 76,
          by: bounds.y + 142,
          r: 18,
          color: '#A78BFA',
        });
      } else {
        // Keep side gaps wide open on early holes
        walls[0].x += 34;
        walls[0].w -= 68;
      }
    } else {
      // Moving patrol gate + diagonal speed ramp
      par = 3;
      walls.push({
        x: bounds.x + bounds.w * 0.5 - 52,
        y: bounds.y + bounds.h * 0.45,
        w: 104,
        h: 20,
        axis: 'x',
        moveRange: 88,
        moveSpeed: 1.45 + Math.min(1.2, holeIndex * 0.08),
        movePhase: rng() * Math.PI * 2,
      });
      zones.push({
        x: bounds.x + 48 + rng() * (bounds.w - 160),
        y: bounds.y + bounds.h * 0.65,
        w: 64,
        h: 46,
        kind: 'sand',
      });
    }

    // Check rails don't overlap tee or cup
    const teeTooClose = rails.some((r) => pointToSegmentDist(teeX, teeY, r.x1, r.y1, r.x2, r.y2) < 34);
    const cupTooClose = rails.some((r) => pointToSegmentDist(cupX, cupY, r.x1, r.y1, r.x2, r.y2) < 36);
    if (teeTooClose || cupTooClose) continue;

    const candidate: GolfLevel = {
      holeIndex,
      seed: holeSeed,
      biome,
      par,
      bounds,
      tee: { x: teeX, y: teeY },
      cup: { x: cupX, y: cupY, r: cupRadius },
      walls,
      rails,
      bumpers,
      zones,
      portals,
    };

    if (isHoleReachable(candidate)) {
      return candidate;
    }
  }

  // Guaranteed open bank-shot fallback hole
  return {
    holeIndex,
    seed: holeSeed,
    biome,
    par: 2,
    bounds,
    tee: { x: bounds.x + bounds.w * 0.5, y: bounds.y + bounds.h - 56 },
    cup: { x: bounds.x + bounds.w * 0.5, y: bounds.y + 68, r: cupRadius },
    walls: [{ x: bounds.x + bounds.w * 0.5 - 58, y: bounds.y + bounds.h * 0.48, w: 116, h: 20 }],
    rails: [],
    bumpers: [{ x: bounds.x + 68, y: bounds.y + bounds.h * 0.48, r: 16, boost: 1.15 }],
    zones: [],
    portals: [],
  };
}

// ---------------------------------------------------------------------------
// Cross-Game Year-Round Level Pack Generator (365+ Days Across All 8 Games)
// ---------------------------------------------------------------------------

export interface GenericStageSpec {
  game: GameId;
  stageIndex: number;
  seed: number;
  difficulty: number;
  biomeIndex: number;
  modifier: string;
}

export interface YearDayLevelPack {
  dayIndex: number;
  date: string;
  flip: FlipLevel[];
  golf: GolfLevel[];
  signal: Array<{ stageNumber: number; parMoves: number; size: number }>;
  orbit: GenericStageSpec[];
  horde: GenericStageSpec[];
  stack: GenericStageSpec[];
  merge: GenericStageSpec[];
  slice: GenericStageSpec[];
}

const MODIFIERS: Record<GameId, string[]> = {
  orbit: ['standard', 'tight_orbits', 'high_spin', 'drifter_belt', 'unstable_core'],
  horde: ['swarm', 'fast_runners', 'armored_elite', 'crossfire', 'boss_surge'],
  signal: ['mirrors', 'splitter_fork', 'elbow_maze', 'decoy_grid', 'dual_receiver'],
  stack: ['calm_wind', 'narrow_slab', 'tempo_surge', 'ice_slide', 'turbo_drop'],
  merge: ['classic_mix', 'tall_drops', 'heavy_bouncers', 'combo_fever', 'tight_rim'],
  slice: ['halves', 'asymmetric', 'rotating', 'multi_tier', 'precision_30'],
  flip: ['neon_loft', 'cyber_lab', 'magma_foundry', 'mint_station'],
  golf: ['midnight_links', 'neon_putting', 'solar_dunes', 'glacier_park'],
};

export function getDateStringFromDayOffset(startYear: number, dayOffset: number): string {
  const d = new Date(Date.UTC(startYear, 0, 1 + dayOffset));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyGameSeed(dateStr: string, game: GameId): number {
  return hashString(`gamepad-win:${dateStr}:${game}`);
}

export function generateStageSpecForGame(game: GameId, seed: number, stageIndex: number): GenericStageSpec {
  const stageSeed = (seed ^ Math.imul(stageIndex + 17, 2654435761)) >>> 0;
  const rng = mulberry32(stageSeed);
  const mods = MODIFIERS[game];
  const modifier = mods[(stageIndex - 1 + Math.floor(rng() * mods.length)) % mods.length];
  return {
    game,
    stageIndex,
    seed: stageSeed,
    difficulty: Number(Math.min(1, 0.15 + (stageIndex - 1) * 0.12).toFixed(2)),
    biomeIndex: (stageIndex - 1) % 4,
    modifier,
  };
}

export function generateDayLevelPack(dateStr: string, dayIndex: number, stagesPerGame = 5): YearDayLevelPack {
  const flipSeed = getDailyGameSeed(dateStr, 'flip');
  const golfSeed = getDailyGameSeed(dateStr, 'golf');
  const signalSeed = getDailyGameSeed(dateStr, 'signal');

  const flip: FlipLevel[] = [];
  const golf: GolfLevel[] = [];
  const signal: Array<{ stageNumber: number; parMoves: number; size: number }> = [];
  const orbit: GenericStageSpec[] = [];
  const horde: GenericStageSpec[] = [];
  const stack: GenericStageSpec[] = [];
  const merge: GenericStageSpec[] = [];
  const slice: GenericStageSpec[] = [];

  for (let s = 1; s <= stagesPerGame; s++) {
    flip.push(generateFlipLevel(flipSeed, s));
    golf.push(generateGolfLevel(golfSeed, s));
    const board: SignalBoard = generateSignalBoard(signalSeed, s);
    signal.push({ stageNumber: board.stageNumber, parMoves: board.parMoves, size: board.size });
    orbit.push(generateStageSpecForGame('orbit', getDailyGameSeed(dateStr, 'orbit'), s));
    horde.push(generateStageSpecForGame('horde', getDailyGameSeed(dateStr, 'horde'), s));
    stack.push(generateStageSpecForGame('stack', getDailyGameSeed(dateStr, 'stack'), s));
    merge.push(generateStageSpecForGame('merge', getDailyGameSeed(dateStr, 'merge'), s));
    slice.push(generateStageSpecForGame('slice', getDailyGameSeed(dateStr, 'slice'), s));
  }

  return { dayIndex, date: dateStr, flip, golf, signal, orbit, horde, stack, merge, slice };
}

export function generateYearLevelPack(days = 365, startYear = 2026, stagesPerGame = 5): YearDayLevelPack[] {
  const packs: YearDayLevelPack[] = [];
  for (let d = 0; d < days; d++) {
    const dateStr = getDateStringFromDayOffset(startYear, d);
    packs.push(generateDayLevelPack(dateStr, d + 1, stagesPerGame));
  }
  return packs;
}
