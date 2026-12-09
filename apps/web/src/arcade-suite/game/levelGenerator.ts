import { hashString, mulberry32 } from './prng';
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

  const minGap = Math.max(155, Math.round(speed * 0.46));
  let cursorX = 430;
  let safeSide: 'floor' | 'ceiling' = 'floor';

  while (cursorX < length - 300) {
    const stepGap = minGap + Math.round(rng() * (95 - difficulty * 35));
    const hazardSide: 'floor' | 'ceiling' = rng() < 0.72 ? (safeSide === 'floor' ? 'ceiling' : 'floor') : safeSide;
    if (hazardSide === safeSide) {
      safeSide = safeSide === 'floor' ? 'ceiling' : 'floor';
    }

    const roll = rng();
    if (stageIndex >= 2 && roll < 0.24) {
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
      const coinY = safeSide === 'floor' ? bottomY - 40 : topY + 40;
      for (let i = -1; i <= 1; i++) {
        coins.push({ id: nextCoinId++, x: cursorX + i * 34, y: coinY, collected: false });
      }
    } else if (stageIndex >= 3 && roll < 0.44) {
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
      const clearY = hazardSide === 'floor' ? topY + 42 : bottomY - 42;
      for (let i = 0; i < 3; i++) {
        coins.push({ id: nextCoinId++, x: cursorX + (i - 1) * 32, y: clearY, collected: false });
      }
    } else if (stageIndex >= 4 && roll < 0.62) {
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
// Pocket Golf Level Types & 36+ Archetype Generator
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
  kind: 'sand' | 'boost' | 'water' | 'ice';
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

export interface GolfSpinner {
  x: number;
  y: number;
  len: number;
  speed: number;
  phase?: number;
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
  spinners?: GolfSpinner[];
  setupName?: string;
}

export const TOTAL_GOLF_ARCHETYPES = 36;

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
  const { bounds, tee, cup, walls, rails, bumpers, zones, portals } = level;
  const ballR = 9.5;
  const stepDt = 1 / 60;

  for (let pass = 0; pass < 2; pass++) {
    const speed = pass === 0 ? 780 : 1060;
    for (let a = 0; a < 48; a++) {
      const ang = -Math.PI + (a / 48) * Math.PI * 2;
      let x = tee.x;
      let y = tee.y;
      let vx = Math.cos(ang) * speed;
      let vy = Math.sin(ang) * speed;
      let portalCooldown = 0;
      let sunk = false;

      for (let step = 0; step < 210; step++) {
        x += vx * stepDt;
        y += vy * stepDt;

        let friction = 0.988;
        let drowned = false;
        for (const z of zones) {
          if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
            if (z.kind === 'water') {
              drowned = true;
              break;
            } else if (z.kind === 'sand') {
              friction = 0.945;
            } else if (z.kind === 'ice') {
              friction = 0.997;
            } else if (z.kind === 'boost') {
              vx += (z.dirX ?? 0) * 620 * stepDt;
              vy += (z.dirY ?? -1) * 620 * stepDt;
            }
          }
        }
        if (drowned) break;

        vx *= friction;
        vy *= friction;
        if (portalCooldown > 0) portalCooldown -= stepDt;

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
              vx = (vx - 2 * dot * nx) * 0.85;
              vy = (vy - 2 * dot * ny) * 0.85;
            }
          }
        }

        for (const r of rails) {
          const rx = r.x2 - r.x1;
          const ry = r.y2 - r.y1;
          const lenSq = rx * rx + ry * ry;
          if (lenSq <= 0.001) continue;
          const t = Math.max(0, Math.min(1, ((x - r.x1) * rx + (y - r.y1) * ry) / lenSq));
          const cx = r.x1 + t * rx;
          const cy = r.y1 + t * ry;
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < ballR + 3 && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            x += nx * (ballR + 3 - dist);
            y += ny * (ballR + 3 - dist);
            const dot = vx * nx + vy * ny;
            if (dot < 0) {
              const bounce = r.bounciness ?? 0.92;
              vx = (vx - 2 * dot * nx) * bounce;
              vy = (vy - 2 * dot * ny) * bounce;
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
            const outSpeed = Math.max(Math.hypot(vx, vy) * b.boost, 380);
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

        if (Math.hypot(x - cup.x, y - cup.y) <= cup.r + 3) {
          sunk = true;
          break;
        }
        if (Math.hypot(vx, vy) < 16) break;
      }

      if (sunk) return true;
    }
  }

  return !walls.some(
    (w) => !w.moveRange && segmentHitsRect(tee.x, tee.y, cup.x, cup.y, w.x, w.y, w.w, w.h, 8)
  );
}

export function generateGolfLevel(seed: number, holeIndex: number): GolfLevel {
  const holeSeed = (seed ^ Math.imul(holeIndex + 37, 2246822519)) >>> 0;
  const bounds = { x: 24, y: 84, w: 372, h: 492 };
  const bx = bounds.x;
  const by = bounds.y;
  const bw = bounds.w;
  const bh = bounds.h;
  const cx = bx + bw * 0.5;
  const cy = by + bh * 0.5;
  const cupRadius = Math.max(15, 19 - Math.min(4, Math.floor((holeIndex - 1) / 8)));
  const baseSelector = (holeSeed + holeIndex * 13) % TOTAL_GOLF_ARCHETYPES;

  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = mulberry32((holeSeed + attempt * 9973) >>> 0);
    const biome = GOLF_BIOMES[(holeIndex - 1 + Math.floor(rng() * 4)) % GOLF_BIOMES.length];
    const walls: GolfWall[] = [];
    const rails: GolfRail[] = [];
    const bumpers: GolfBumper[] = [];
    const zones: GolfZone[] = [];
    const portals: GolfPortal[] = [];
    const spinners: GolfSpinner[] = [];

    const archetype = (baseSelector + attempt * 5) % TOTAL_GOLF_ARCHETYPES;
    let teeX = bx + bw * (0.24 + rng() * 0.52);
    let teeY = by + bh - 54;
    let cupX = bx + bw * (0.24 + rng() * 0.52);
    let cupY = by + 62 + rng() * 24;
    let par = holeIndex <= 2 ? 2 : 3;
    let setupName = `Hole ${holeIndex}`;

    switch (archetype) {
      case 0: {
        setupName = 'Split Center Island';
        walls.push({ x: cx - 72, y: cy - 12, w: 144, h: 22 });
        bumpers.push({ x: rng() < 0.5 ? bx + 62 : bx + bw - 62, y: cy - 78, r: 17, boost: 1.16 });
        break;
      }
      case 1: {
        setupName = 'S-Chicane Baffles';
        par = 3;
        teeX = bx + 66;
        cupX = bx + bw - 66;
        walls.push({ x: bx, y: by + bh * 0.64, w: 224, h: 20 });
        walls.push({ x: bx + bw - 224, y: by + bh * 0.34, w: 224, h: 20 });
        zones.push({ x: cx - 38, y: cy - 22, w: 76, h: 44, kind: 'sand' });
        break;
      }
      case 2: {
        setupName = 'Pinball Garden';
        for (let i = 0; i < 5; i++) {
          bumpers.push({
            x: bx + 68 + ((i * 79 + Math.round(rng() * 40)) % (bw - 136)),
            y: by + 150 + i * 54,
            r: 16,
            boost: 1.18,
          });
        }
        zones.push({ x: cx - 28, y: by + bh * 0.58, w: 56, h: 78, kind: 'boost', dirX: 0, dirY: -1 });
        break;
      }
      case 3: {
        setupName = 'Corner Pocket Bank';
        par = 3;
        const leftCup = rng() < 0.5;
        cupX = leftCup ? bx + 54 : bx + bw - 54;
        teeX = leftCup ? bx + bw - 68 : bx + 68;
        walls.push({ x: leftCup ? bx + 124 : bx + bw - 220, y: by + 148, w: 96, h: 20 });
        rails.push({
          x1: leftCup ? bx + bw - 92 : bx,
          y1: by + 188,
          x2: leftCup ? bx + bw : bx + 92,
          y2: by + 280,
          bounciness: 0.94,
        });
        break;
      }
      case 4: {
        setupName = 'Warp Gate Barrier';
        walls.push({ x: bx + 44, y: cy - 10, w: bw - 88, h: 22 });
        portals.push({
          ax: bx + 64,
          ay: by + bh * 0.68,
          bx: bx + bw - 74,
          by: by + 140,
          r: 18,
          color: '#A78BFA',
        });
        break;
      }
      case 5: {
        setupName = 'Moving Sentinel Gate';
        par = 3;
        walls.push({ x: cx - 54, y: cy - 20, w: 108, h: 20, axis: 'x', moveRange: 92, moveSpeed: 1.6, movePhase: 0 });
        zones.push({ x: bx + 54, y: by + bh * 0.65, w: 66, h: 46, kind: 'sand' });
        zones.push({ x: bx + bw - 120, y: by + bh * 0.65, w: 66, h: 46, kind: 'sand' });
        break;
      }
      case 6: {
        setupName = 'Twin Mirror Funnel';
        rails.push({ x1: bx, y1: by + 230, x2: cx - 44, y2: by + 150, bounciness: 0.94 });
        rails.push({ x1: bx + bw, y1: by + 230, x2: cx + 44, y2: by + 150, bounciness: 0.94 });
        bumpers.push({ x: cx, y: by + 280, r: 18, boost: 1.15 });
        break;
      }
      case 7: {
        setupName = 'Windmill Crossroads';
        par = 3;
        teeX = cx;
        cupX = cx;
        spinners.push({ x: cx, y: cy, len: 74, speed: 1.8, phase: 0 });
        walls.push({ x: bx, y: cy - 10, w: 72, h: 20 });
        walls.push({ x: bx + bw - 72, y: cy - 10, w: 72, h: 20 });
        break;
      }
      case 8: {
        setupName = 'Diamond Fortress';
        par = 3;
        cupX = cx;
        cupY = by + 115;
        rails.push({ x1: cx - 86, y1: by + 125, x2: cx - 22, y2: by + 64, bounciness: 0.92 });
        rails.push({ x1: cx + 86, y1: by + 125, x2: cx + 22, y2: by + 64, bounciness: 0.92 });
        walls.push({ x: cx - 76, y: by + 184, w: 152, h: 18 });
        break;
      }
      case 9: {
        setupName = 'Double Portal Relay';
        par = 3;
        walls.push({ x: bx, y: by + bh * 0.62, w: bw, h: 18 });
        walls.push({ x: bx + 84, y: by + bh * 0.34, w: bw - 168, h: 18 });
        portals.push({ ax: bx + 64, ay: by + bh * 0.78, bx: bx + bw - 68, by: by + bh * 0.48, r: 18, color: '#A78BFA' });
        portals.push({ ax: bx + 68, ay: by + bh * 0.48, bx: cx, by: by + 122, r: 18, color: '#38BDF8' });
        break;
      }
      case 10: {
        setupName = 'Turbo Boost Alley';
        teeX = cx;
        cupX = cx;
        walls.push({ x: cx - 96, y: by + 160, w: 20, h: 220 });
        walls.push({ x: cx + 76, y: by + 160, w: 20, h: 220 });
        zones.push({ x: cx - 28, y: by + 230, w: 56, h: 120, kind: 'boost', dirX: 0, dirY: -1 });
        bumpers.push({ x: cx, y: by + 195, r: 16, boost: 1.18 });
        break;
      }
      case 11: {
        setupName = 'Hourglass Pinch';
        rails.push({ x1: bx, y1: by + 180, x2: cx - 54, y2: cy, bounciness: 0.94 });
        rails.push({ x1: cx - 54, y1: cy, x2: bx, y2: by + 330, bounciness: 0.94 });
        rails.push({ x1: bx + bw, y1: by + 180, x2: cx + 54, y2: cy, bounciness: 0.94 });
        rails.push({ x1: cx + 54, y1: cy, x2: bx + bw, y2: by + 330, bounciness: 0.94 });
        bumpers.push({ x: cx, y: cy - 60, r: 15, boost: 1.15 });
        break;
      }
      case 12: {
        setupName = 'Twin Patrol Gates';
        par = 3;
        walls.push({ x: cx - 50, y: by + bh * 0.36, w: 100, h: 18, axis: 'x', moveRange: 88, moveSpeed: 1.5, movePhase: 0 });
        walls.push({ x: cx - 50, y: by + bh * 0.62, w: 100, h: 18, axis: 'x', moveRange: 88, moveSpeed: 1.5, movePhase: Math.PI });
        break;
      }
      case 13: {
        setupName = 'Sand Moat Island';
        par = 3;
        cupX = cx;
        cupY = by + 126;
        zones.push({ x: cx - 120, y: by + 84, w: 66, h: 96, kind: 'sand' });
        zones.push({ x: cx + 54, y: by + 84, w: 66, h: 96, kind: 'sand' });
        walls.push({ x: cx - 44, y: by + 230, w: 88, h: 18 });
        break;
      }
      case 14: {
        setupName = 'Ricochet Backboard';
        cupX = bx + bw - 74;
        cupY = by + 150;
        teeX = bx + 74;
        walls.push({ x: cx - 16, y: by + 84, w: 20, h: 210 });
        rails.push({ x1: bx + bw - 76, y1: by, x2: bx + bw, y2: by + 76, bounciness: 0.96 });
        rails.push({ x1: bx, y1: by + 76, x2: bx + 76, y2: by, bounciness: 0.96 });
        break;
      }
      case 15: {
        setupName = 'Bumper Diamond Lattice';
        par = 3;
        const pts = [
          [cx, cy - 82],
          [cx - 64, cy - 16],
          [cx + 64, cy - 16],
          [cx - 64, cy + 56],
          [cx + 64, cy + 56],
        ];
        for (const [px, py] of pts) {
          bumpers.push({ x: px, y: py, r: 17, boost: 1.2 });
        }
        break;
      }
      case 16: {
        setupName = 'Glacier Ice Runway';
        teeX = bx + 68;
        cupX = bx + bw - 68;
        zones.push({ x: bx + 36, y: by + 130, w: bw - 72, h: 220, kind: 'ice' });
        rails.push({ x1: bx, y1: by + 110, x2: bx + 110, y2: by, bounciness: 0.94 });
        walls.push({ x: cx - 14, y: by + 180, w: 28, h: 120 });
        break;
      }
      case 17: {
        setupName = 'Four-Pillar Slalom';
        par = 3;
        walls.push({ x: bx + 72, y: by + 170, w: 24, h: 110 });
        walls.push({ x: bx + bw - 96, y: by + 170, w: 24, h: 110 });
        walls.push({ x: cx - 12, y: by + 270, w: 24, h: 120 });
        zones.push({ x: cx - 32, y: by + 110, w: 64, h: 48, kind: 'sand' });
        break;
      }
      case 18: {
        setupName = 'Twin Side Windmills';
        par = 3;
        spinners.push({ x: bx + 104, y: cy, len: 58, speed: 1.9, phase: 0 });
        spinners.push({ x: bx + bw - 104, y: cy, len: 58, speed: -1.9, phase: 1.2 });
        zones.push({ x: cx - 26, y: cy - 38, w: 52, h: 76, kind: 'boost', dirX: 0, dirY: -1 });
        break;
      }
      case 19: {
        setupName = 'Zig-Zag Rail Stairs';
        par = 3;
        rails.push({ x1: bx, y1: by + 350, x2: cx + 38, y2: by + 290, bounciness: 0.94 });
        rails.push({ x1: bx + bw, y1: by + 260, x2: cx - 38, y2: by + 200, bounciness: 0.94 });
        rails.push({ x1: bx, y1: by + 170, x2: cx + 22, y2: by + 115, bounciness: 0.94 });
        break;
      }
      case 20: {
        setupName = 'Water Creek Bridge';
        par = 3;
        teeX = cx;
        cupX = cx;
        zones.push({ x: bx + 16, y: cy - 28, w: 122, h: 56, kind: 'water' });
        zones.push({ x: bx + bw - 138, y: cy - 28, w: 122, h: 56, kind: 'water' });
        zones.push({ x: cx - 28, y: cy - 28, w: 56, h: 56, kind: 'boost', dirX: 0, dirY: -1 });
        bumpers.push({ x: cx - 64, y: by + 132, r: 16, boost: 1.15 });
        bumpers.push({ x: cx + 64, y: by + 132, r: 16, boost: 1.15 });
        break;
      }
      case 21: {
        setupName = 'Diagonal Canyon Bank';
        teeX = bx + 64;
        cupX = bx + bw - 64;
        rails.push({ x1: bx + 120, y1: by + bh - 80, x2: bx + bw - 70, y2: by + 130, bounciness: 0.95 });
        zones.push({ x: bx + 44, y: by + 136, w: 72, h: 64, kind: 'sand' });
        break;
      }
      case 22: {
        setupName = 'Boxed Cup Alcove';
        par = 3;
        cupX = cx;
        cupY = by + 128;
        walls.push({ x: cx - 72, y: by + 176, w: 144, h: 18 });
        walls.push({ x: cx - 72, y: by + 96, w: 18, h: 80 });
        walls.push({ x: cx + 54, y: by + 96, w: 18, h: 80 });
        rails.push({ x1: bx, y1: by + 84, x2: bx + 84, y2: by, bounciness: 0.94 });
        rails.push({ x1: bx + bw - 84, y1: by, x2: bx + bw, y2: by + 84, bounciness: 0.94 });
        break;
      }
      case 23: {
        setupName = 'Orbital Bumper Ring';
        par = 3;
        cupX = cx;
        cupY = by + 152;
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.5;
          if (Math.abs(Math.sin(ang) - 1) < 0.2) continue;
          bumpers.push({ x: cupX + Math.cos(ang) * 76, y: cupY + Math.sin(ang) * 76, r: 15, boost: 1.15 });
        }
        break;
      }
      case 24: {
        setupName = 'Crosswind Boosts';
        teeX = bx + 66;
        cupX = bx + bw - 66;
        zones.push({ x: bx + 48, y: cy + 36, w: 120, h: 48, kind: 'boost', dirX: 1, dirY: -0.4 });
        zones.push({ x: bx + bw - 168, y: by + 150, w: 120, h: 48, kind: 'boost', dirX: -0.4, dirY: -1 });
        walls.push({ x: cx - 10, y: by + 190, w: 20, h: 140 });
        break;
      }
      case 25: {
        setupName = 'Twin Bunker Gate';
        walls.push({ x: bx + 46, y: cy - 10, w: 96, h: 20 });
        walls.push({ x: bx + bw - 142, y: cy - 10, w: 96, h: 20 });
        zones.push({ x: cx - 36, y: cy + 28, w: 72, h: 48, kind: 'sand' });
        bumpers.push({ x: cx, y: cy - 72, r: 17, boost: 1.18 });
        break;
      }
      case 26: {
        setupName = 'Split-Fork Choice';
        par = 3;
        teeX = cx;
        cupX = cx;
        walls.push({ x: cx - 12, y: by + 150, w: 24, h: 220 });
        zones.push({ x: bx + 54, y: by + 220, w: 56, h: 86, kind: 'boost', dirX: 0, dirY: -1 });
        zones.push({ x: bx + bw - 110, y: by + 220, w: 68, h: 68, kind: 'sand' });
        spinners.push({ x: bx + 84, y: by + 148, len: 48, speed: 2.1, phase: 0 });
        break;
      }
      case 27: {
        setupName = 'Vertical Elevator Wall';
        par = 3;
        walls.push({ x: cx - 14, y: cy - 48, w: 28, h: 96, axis: 'y', moveRange: 84, moveSpeed: 1.5, movePhase: 0 });
        rails.push({ x1: bx, y1: by + 150, x2: bx + 90, y2: by + 80, bounciness: 0.94 });
        rails.push({ x1: bx + bw, y1: by + 150, x2: bx + bw - 90, y2: by + 80, bounciness: 0.94 });
        break;
      }
      case 28: {
        setupName = 'Corner Chute & Spinner';
        par = 3;
        teeX = bx + 64;
        cupX = bx + bw - 64;
        cupY = by + 76;
        spinners.push({ x: cx, y: cy + 20, len: 68, speed: -1.75, phase: 0.4 });
        zones.push({ x: bx + bw - 102, y: by + 144, w: 72, h: 52, kind: 'ice' });
        break;
      }
      case 29: {
        setupName = 'Three-Tier Cascades';
        par = 4;
        walls.push({ x: bx, y: by + 360, w: bw - 100, h: 18 });
        walls.push({ x: bx + 100, y: by + 260, w: bw - 100, h: 18 });
        walls.push({ x: bx, y: by + 160, w: bw - 100, h: 18 });
        zones.push({ x: bx + bw - 80, y: by + 290, w: 52, h: 64, kind: 'boost', dirX: 0, dirY: -1 });
        break;
      }
      case 30: {
        setupName = 'Water Island & Portal';
        par = 3;
        zones.push({ x: bx + 36, y: cy - 30, w: bw - 72, h: 60, kind: 'water' });
        portals.push({ ax: cx, ay: by + bh - 125, bx: cx, by: by + 135, r: 19, color: '#A78BFA' });
        bumpers.push({ x: bx + 78, y: by + 135, r: 17, boost: 1.16 });
        bumpers.push({ x: bx + bw - 78, y: by + 135, r: 17, boost: 1.16 });
        break;
      }
      case 31: {
        setupName = 'Ice Slalom & Pond';
        par = 3;
        zones.push({ x: bx + 30, y: by + 120, w: bw - 60, h: 260, kind: 'ice' });
        zones.push({ x: cx - 50, y: by + 190, w: 100, h: 52, kind: 'water' });
        bumpers.push({ x: bx + 72, y: by + 216, r: 16, boost: 1.16 });
        bumpers.push({ x: bx + bw - 72, y: by + 216, r: 16, boost: 1.16 });
        break;
      }
      case 32: {
        setupName = 'Fortress Keyhole';
        par = 3;
        walls.push({ x: bx, y: by + 170, w: 136, h: 20 });
        walls.push({ x: bx + bw - 136, y: by + 170, w: 136, h: 20 });
        walls.push({ x: cx - 44, y: by + 230, w: 88, h: 18, axis: 'x', moveRange: 80, moveSpeed: 1.7, movePhase: 0 });
        break;
      }
      case 33: {
        setupName = 'X-Rail Crossfire';
        par = 3;
        rails.push({ x1: bx + 56, y1: cy - 90, x2: bx + 132, y2: cy - 18, bounciness: 0.94 });
        rails.push({ x1: bx + bw - 56, y1: cy - 90, x2: bx + bw - 132, y2: cy - 18, bounciness: 0.94 });
        walls.push({ x: cx - 48, y: cy + 38, w: 96, h: 18, axis: 'x', moveRange: 76, moveSpeed: 1.5, movePhase: 0 });
        break;
      }
      case 34: {
        setupName = 'Precision Corner Nest';
        par = 3;
        cupX = bx + bw - 52;
        cupY = by + 56;
        teeX = bx + 58;
        walls.push({ x: bx + bw - 130, y: by + 108, w: 130, h: 18 });
        rails.push({ x1: bx, y1: by + 120, x2: bx + 104, y2: by, bounciness: 0.96 });
        zones.push({ x: cx - 42, y: by + 210, w: 84, h: 52, kind: 'sand' });
        break;
      }
      default: {
        setupName = 'Grand Championship Finale';
        par = 4;
        spinners.push({ x: cx, y: cy + 10, len: 68, speed: 1.85, phase: 0 });
        portals.push({ ax: bx + 64, ay: by + bh - 120, bx: bx + bw - 68, by: by + 135, r: 18, color: '#A78BFA' });
        zones.push({ x: cx - 28, y: by + 125, w: 56, h: 66, kind: 'boost', dirX: 0, dirY: -1 });
        bumpers.push({ x: bx + 78, y: cy - 70, r: 16, boost: 1.18 });
        bumpers.push({ x: bx + bw - 78, y: cy - 70, r: 16, boost: 1.18 });
        break;
      }
    }

    const teeTooClose = rails.some((r) => pointToSegmentDist(teeX, teeY, r.x1, r.y1, r.x2, r.y2) < 32);
    const cupTooClose = rails.some((r) => pointToSegmentDist(cupX, cupY, r.x1, r.y1, r.x2, r.y2) < 34);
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
      spinners,
      setupName,
    };

    if (isHoleReachable(candidate)) {
      return candidate;
    }
  }

  return {
    holeIndex,
    seed: holeSeed,
    biome: GOLF_BIOMES[(holeIndex - 1) % GOLF_BIOMES.length],
    par: 2,
    bounds,
    tee: { x: cx, y: by + bh - 56 },
    cup: { x: cx, y: by + 68, r: cupRadius },
    walls: [{ x: cx - 58, y: cy - 10, w: 116, h: 20 }],
    rails: [],
    bumpers: [{ x: bx + 68, y: cy, r: 16, boost: 1.15 }],
    zones: [],
    portals: [],
    spinners: [],
    setupName: 'Classic Center Guard',
  };
}

// ---------------------------------------------------------------------------
// Ricochet Shot Level Types & Generator
// ---------------------------------------------------------------------------

export interface RicochetTarget {
  id: number;
  x: number;
  y: number;
  r: number;
  kind: 'bot' | 'barrel' | 'armored';
  hp: number;
}

export interface RicochetWall {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'steel' | 'glass';
  broken?: boolean;
}

export interface RicochetLevel {
  stageIndex: number;
  seed: number;
  bounds: { x: number; y: number; w: number; h: number };
  emitter: { x: number; y: number };
  maxShots: number;
  maxBounces: number;
  walls: RicochetWall[];
  targets: RicochetTarget[];
}

export function generateRicochetLevel(seed: number, stageIndex: number): RicochetLevel {
  const stageSeed = (seed ^ Math.imul(stageIndex + 53, 2654435761)) >>> 0;
  const rng = mulberry32(stageSeed);
  const bounds = { x: 24, y: 84, w: 372, h: 492 };
  const bx = bounds.x;
  const by = bounds.y;
  const bw = bounds.w;
  const bh = bounds.h;

  const emitter = {
    x: bx + bw * (0.28 + rng() * 0.44),
    y: by + bh - 34,
  };

  const walls: RicochetWall[] = [];
  const targets: RicochetTarget[] = [];
  let nextId = 1;

  const pattern = (stageIndex + Math.floor(rng() * 6)) % 6;

  if (pattern === 0) {
    // Central bunker shield — bank off left/right wall
    walls.push({ x: bx + 92, y: by + 190, w: bw - 184, h: 20, kind: 'steel' });
    targets.push({ id: nextId++, x: bx + bw * 0.35, y: by + 110, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.65, y: by + 110, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5, y: by + 148, r: 16, kind: 'barrel', hp: 1 });
  } else if (pattern === 1) {
    // Twin shelves + glass window
    walls.push({ x: bx, y: by + 230, w: 145, h: 18, kind: 'steel' });
    walls.push({ x: bx + bw - 145, y: by + 165, w: 145, h: 18, kind: 'steel' });
    walls.push({ x: bx + 148, y: by + 290, w: 76, h: 14, kind: 'glass' });
    targets.push({ id: nextId++, x: bx + 68, y: by + 150, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 68, y: by + 95, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5, y: by + 125, r: 16, kind: 'barrel', hp: 1 });
  } else if (pattern === 2) {
    // Corridor gallery with explosive barrels
    walls.push({ x: bx + 116, y: by + 120, w: 18, h: 210, kind: 'steel' });
    walls.push({ x: bx + bw - 134, y: by + 120, w: 18, h: 210, kind: 'steel' });
    targets.push({ id: nextId++, x: bx + 62, y: by + 145, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 62, y: by + 145, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5, y: by + 112, r: 19, kind: stageIndex >= 3 ? 'armored' : 'bot', hp: stageIndex >= 3 ? 2 : 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5, y: by + 162, r: 16, kind: 'barrel', hp: 1 });
  } else if (pattern === 3) {
    // Dual diagonal staggered blocks
    walls.push({ x: bx + 54, y: by + 156, w: 112, h: 18, kind: 'steel' });
    walls.push({ x: bx + bw - 166, y: by + 262, w: 112, h: 18, kind: 'steel' });
    targets.push({ id: nextId++, x: bx + 98, y: by + 98, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 74, y: by + 188, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 74, y: by + 98, r: 16, kind: 'barrel', hp: 1 });
  } else if (pattern === 4) {
    // Glass Fortress
    walls.push({ x: bx + 84, y: by + 195, w: bw - 168, h: 16, kind: 'glass' });
    walls.push({ x: bx + 74, y: by + 84, w: 18, h: 115, kind: 'steel' });
    walls.push({ x: bx + bw - 92, y: by + 84, w: 18, h: 115, kind: 'steel' });
    targets.push({ id: nextId++, x: bx + bw * 0.5 - 48, y: by + 126, r: 17, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5 + 48, y: by + 126, r: 17, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw * 0.5, y: by + 158, r: 16, kind: 'barrel', hp: 1 });
    if (stageIndex >= 2) {
      targets.push({ id: nextId++, x: bx + 38, y: by + 125, r: 17, kind: 'bot', hp: 1 });
    }
  } else {
    // Crossbar Sniper Grid
    walls.push({ x: bx + bw * 0.5 - 10, y: by + 115, w: 20, h: 160, kind: 'steel' });
    walls.push({ x: bx + 44, y: by + 275, w: 92, h: 16, kind: 'glass' });
    walls.push({ x: bx + bw - 136, y: by + 275, w: 92, h: 16, kind: 'glass' });
    targets.push({ id: nextId++, x: bx + 78, y: by + 130, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 78, y: by + 130, r: 18, kind: 'bot', hp: 1 });
    targets.push({ id: nextId++, x: bx + 78, y: by + 205, r: 16, kind: 'barrel', hp: 1 });
    targets.push({ id: nextId++, x: bx + bw - 78, y: by + 205, r: 17, kind: 'bot', hp: 1 });
  }

  return {
    stageIndex,
    seed: stageSeed,
    bounds,
    emitter,
    maxShots: stageIndex >= 4 ? 4 : 3,
    maxBounces: 7,
    walls,
    targets,
  };
}

// ---------------------------------------------------------------------------
// Tiny Horde Sector / Level Generator (45 Distinct Archetypes + Endless)
// ---------------------------------------------------------------------------

export type HordeBiome = 'orbital_dock' | 'nebula_rift' | 'magma_core' | 'cryo_sector';

export interface HordeObstacle {
  x: number;
  y: number;
  r: number;
  kind: 'pillar' | 'beacon';
}

export interface HordeLevel {
  levelIndex: number;
  seed: number;
  sectorName: string;
  biome: HordeBiome;
  arenaHalf: number;
  targetKills: number;
  hasBoss: boolean;
  bossHp: number;
  spawnInterval: number;
  packSize: number;
  swarmerHp: number;
  bruteHp: number;
  dasherHp: number;
  bruteChance: number;
  dasherChance: number;
  speedScale: number;
  obstacles: HordeObstacle[];
}

export const TOTAL_HORDE_ARCHETYPES = 45;

const HORDE_BIOMES: HordeBiome[] = ['orbital_dock', 'nebula_rift', 'magma_core', 'cryo_sector'];

const HORDE_SECTOR_NAMES: string[] = [
  'Docking Ring Alpha',
  'Beacon Relay Zero',
  'Ion Drift Outpost',
  'Scrapyard Perimeter',
  'Twin Pylon Crossing',
  'Cobalt Debris Field',
  'Nebula Listening Post',
  'Solar Flare Trench',
  'Cryo Valve Station',
  'Obsidian Foundry',
  'Orbital Silo Nine',
  'Pulse Spine Corridor',
  'Shattered Moonbelt',
  'Magma Conduit Gate',
  'Dread Core Vanguard',
  'Tri-Star Bastion',
  'Glacier Array Delta',
  'Vortex Pier Seven',
  'Aegis Bunker Grid',
  'Rift Harvester Yard',
  'Plasma Spire Plaza',
  'Aurora Drydock',
  'Cinder Reactor Rim',
  'Permafrost Relay',
  'Sentinel Crossroad',
  'Starlight Gauntlet',
  'Molten Crucible',
  'Cryo Vault Approach',
  'Hyperion Turret Ring',
  'Titan Dreadnought Deck',
  'Comet Tail Alley',
  'Magnetar Well',
  'Subzero Cargo Bay',
  'Inferno Conveyor',
  'Void Beacon Matrix',
  'Nova Breach Sector',
  'Shattered Core Ring',
  'Frostbite Monolith',
  'Volcanic Riftway',
  'Omega Nexus Gate',
  'Eclipse Citadel',
  'Supernova Rim',
  'Absolute Zero Abyss',
  'Crimson Swarm Hive',
  'Galactic Apex Core',
];

export function generateHordeLevel(seed: number, levelIndex: number): HordeLevel {
  const lvl = Math.max(1, Math.floor(levelIndex));
  const levelSeed = (seed ^ Math.imul(lvl + 71, 2654435761)) >>> 0;
  const rng = mulberry32(levelSeed);

  const archetypeIndex = (lvl - 1) % TOTAL_HORDE_ARCHETYPES;
  const cycle = Math.floor((lvl - 1) / TOTAL_HORDE_ARCHETYPES);
  const sectorName =
    cycle === 0
      ? HORDE_SECTOR_NAMES[archetypeIndex]
      : `${HORDE_SECTOR_NAMES[archetypeIndex]} Mk.${cycle + 1}`;
  const biome = HORDE_BIOMES[(archetypeIndex + Math.floor(rng() * 2)) % HORDE_BIOMES.length];

  const arenaHalf = Math.min(620, 520 + (archetypeIndex % 5) * 22);
  const targetKills = Math.min(85, 11 + Math.round(lvl * 1.35));
  const hasBoss = lvl >= 3 && (lvl % 3 === 0 || lvl % 5 === 0);
  const bossHp = 16 + Math.max(0, lvl - 3) * 5;

  const spawnInterval = Math.max(0.32, Number((1.12 - (lvl - 1) * 0.024).toFixed(3)));
  const packSize = Math.min(5, 1 + Math.floor((lvl - 1) / 5));

  const swarmerHp = 1 + Math.floor((lvl - 1) / 6);
  const bruteHp = 3 + Math.floor((lvl - 1) * 0.45);
  const dasherHp = 2 + Math.floor((lvl - 1) * 0.25);

  const bruteChance = lvl >= 2 ? Math.min(0.32, 0.14 + lvl * 0.008) : 0;
  const dasherChance = lvl >= 3 ? Math.min(0.28, 0.1 + lvl * 0.007) : 0;
  const speedScale = Number((1 + Math.min(0.55, (lvl - 1) * 0.015)).toFixed(3));

  // Generate deterministic arena cover pillars & tactical beacons per archetype
  const obstacles: HordeObstacle[] = [];
  const layoutPattern = archetypeIndex % 9;
  const addSafe = (x: number, y: number, r: number, kind: HordeObstacle['kind']) => {
    if (Math.hypot(x, y) < 125) return; // keep center spawn clear
    if (Math.abs(x) > arenaHalf - 70 || Math.abs(y) > arenaHalf - 70) return;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 52)) return;
    obstacles.push({ x: Math.round(x), y: Math.round(y), r, kind });
  };

  if (layoutPattern === 0) {
    // 4-corner tactical pillars
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        addSafe(sx * 185, sy * 185, 24, 'pillar');
      }
    }
  } else if (layoutPattern === 1) {
    // Diamond beacon + outer pillars
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      addSafe(Math.cos(a) * 195, Math.sin(a) * 195, 20, i % 2 === 0 ? 'beacon' : 'pillar');
    }
  } else if (layoutPattern === 2) {
    // Hexagonal orbital ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      addSafe(Math.cos(a) * 235, Math.sin(a) * 235, 22, i % 3 === 0 ? 'beacon' : 'pillar');
    }
  } else if (layoutPattern === 3) {
    // Twin trench gates
    for (const sy of [-150, 150]) {
      addSafe(-210, sy, 26, 'pillar');
      addSafe(210, sy, 26, 'pillar');
    }
    addSafe(0, -290, 18, 'beacon');
    addSafe(0, 290, 18, 'beacon');
  } else if (layoutPattern === 4) {
    // Staggered slalom columns
    for (let i = -1; i <= 1; i++) {
      addSafe(i * 190, i % 2 === 0 ? -160 : 160, 25, 'pillar');
      addSafe(i * 190, i % 2 === 0 ? 190 : -190, 20, 'beacon');
    }
  } else if (layoutPattern === 5) {
    // Inner sanctuary ring + outer corner bunkers
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addSafe(Math.cos(a) * 165, Math.sin(a) * 165, 20, 'pillar');
      addSafe(Math.cos(a) * 340, Math.sin(a) * 340, 28, 'pillar');
    }
  } else if (layoutPattern === 6) {
    // Crosswind asteroid cluster
    const count = 7 + (archetypeIndex % 3);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = 155 + rng() * (arenaHalf - 240);
      addSafe(Math.cos(a) * d, Math.sin(a) * d, 19 + Math.round(rng() * 10), i % 3 === 0 ? 'beacon' : 'pillar');
    }
  } else if (layoutPattern === 7) {
    // Twin parallel lane barriers
    for (const sx of [-195, 195]) {
      for (const sy of [-240, 0, 240]) {
        addSafe(sx, sy, 23, sy === 0 ? 'beacon' : 'pillar');
      }
    }
  } else {
    // Crown Citadel octagram
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addSafe(Math.cos(a) * 265, Math.sin(a) * 265, i % 2 === 0 ? 24 : 18, i % 2 === 0 ? 'pillar' : 'beacon');
    }
  }

  return {
    levelIndex: lvl,
    seed: levelSeed,
    sectorName,
    biome,
    arenaHalf,
    targetKills,
    hasBoss,
    bossHp,
    spawnInterval,
    packSize,
    swarmerHp,
    bruteHp,
    dasherHp,
    bruteChance,
    dasherChance,
    speedScale,
    obstacles,
  };
}

// ---------------------------------------------------------------------------
// Cross-Game Year-Round Level Pack Generator (365+ Days Across All 10 Games)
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
  ricochet: RicochetLevel[];
  horde: HordeLevel[];
  orbit: GenericStageSpec[];
  stack: GenericStageSpec[];
  merge: GenericStageSpec[];
  slice: GenericStageSpec[];
  carrom: GenericStageSpec[];
  ludo: GenericStageSpec[];
  classic_ludo: GenericStageSpec[];
}

const MODIFIERS: Record<GameId, string[]> = {
  orbit: ['standard', 'tight_orbits', 'high_spin', 'drifter_belt', 'unstable_core'],
  horde: ['swarm', 'fast_runners', 'armored_elite', 'crossfire', 'boss_surge'],
  ricochet: ['bunker', 'glass_fortress', 'barrel_chain', 'gallery', 'crossbar'],
  stack: ['calm_wind', 'narrow_slab', 'tempo_surge', 'ice_slide', 'turbo_drop'],
  merge: ['classic_mix', 'tall_drops', 'heavy_bouncers', 'combo_fever', 'tight_rim'],
  slice: ['halves', 'asymmetric', 'rotating', 'multi_tier', 'precision_30'],
  flip: ['neon_loft', 'cyber_lab', 'magma_foundry', 'mint_station'],
  golf: ['midnight_links', 'neon_putting', 'solar_dunes', 'glacier_park'],
  carrom: ['classic_cluster', 'diamond_split', 'queen_rush', 'corner_pockets', 'duo_duel'],
  ludo: ['sprint_track', 'capture_fever', 'star_sanctuary', 'crown_race', 'bot_clash'],
  classic_ludo: ['1v1_royal', '3p_free_for_all', '4p_grand_board', '2v2_team_clash', 'star_safe_race'],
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
  const ricochetSeed = getDailyGameSeed(dateStr, 'ricochet');
  const hordeSeed = getDailyGameSeed(dateStr, 'horde');

  const flip: FlipLevel[] = [];
  const golf: GolfLevel[] = [];
  const ricochet: RicochetLevel[] = [];
  const horde: HordeLevel[] = [];
  const orbit: GenericStageSpec[] = [];
  const stack: GenericStageSpec[] = [];
  const merge: GenericStageSpec[] = [];
  const slice: GenericStageSpec[] = [];
  const carrom: GenericStageSpec[] = [];
  const ludo: GenericStageSpec[] = [];
  const classic_ludo: GenericStageSpec[] = [];

  for (let s = 1; s <= stagesPerGame; s++) {
    flip.push(generateFlipLevel(flipSeed, s));
    golf.push(generateGolfLevel(golfSeed, s));
    ricochet.push(generateRicochetLevel(ricochetSeed, s));
    horde.push(generateHordeLevel(hordeSeed, s));
    orbit.push(generateStageSpecForGame('orbit', getDailyGameSeed(dateStr, 'orbit'), s));
    stack.push(generateStageSpecForGame('stack', getDailyGameSeed(dateStr, 'stack'), s));
    merge.push(generateStageSpecForGame('merge', getDailyGameSeed(dateStr, 'merge'), s));
    slice.push(generateStageSpecForGame('slice', getDailyGameSeed(dateStr, 'slice'), s));
    carrom.push(generateStageSpecForGame('carrom', getDailyGameSeed(dateStr, 'carrom'), s));
    ludo.push(generateStageSpecForGame('ludo', getDailyGameSeed(dateStr, 'ludo'), s));
    classic_ludo.push(generateStageSpecForGame('classic_ludo', getDailyGameSeed(dateStr, 'classic_ludo'), s));
  }

  return { dayIndex, date: dateStr, flip, golf, ricochet, horde, orbit, stack, merge, slice, carrom, ludo, classic_ludo };
}

export function generateYearLevelPack(days = 365, startYear = 2026, stagesPerGame = 5): YearDayLevelPack[] {
  const packs: YearDayLevelPack[] = [];
  for (let d = 0; d < days; d++) {
    const dateStr = getDateStringFromDayOffset(startYear, d);
    packs.push(generateDayLevelPack(dateStr, d + 1, stagesPerGame));
  }
  return packs;
}
