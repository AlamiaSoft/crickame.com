import type {
  ArenaRect,
  BeamColor,
  BoomerangArcStyle,
  Vec2,
} from './trickshotTypes';

export interface LiveWallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'steel' | 'mirror' | 'moving' | 'wood' | 'border';
  wallIndex?: number;
}

export interface LivePortalGate {
  pairId: string;
  side: 'A' | 'B';
  label: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  color: string;
}

export interface LivePrismNode {
  id: number;
  x: number;
  y: number;
  radius: number;
  outputs: Array<{ color: BeamColor; angleOffsetDeg: number }>;
  spinOffset: number;
}

export interface LiveBumperNode {
  id: number;
  x: number;
  y: number;
  radius: number;
  boostMult: number;
  color: string;
  hitPulse: number;
}

export interface RaySegmentHit {
  t: number;
  point: Vec2;
  nx: number;
  ny: number;
  wall: LiveWallSegment;
}

export function computeArenaRect(
  viewportW: number,
  viewportH: number
): ArenaRect {
  const topPad = Math.max(76, viewportH * 0.13);
  const botPad = Math.max(74, viewportH * 0.125);
  const sidePad = Math.max(20, viewportW * 0.055);
  const availW = Math.max(280, viewportW - sidePad * 2);
  const availH = Math.max(220, viewportH - topPad - botPad);
  const aspect = 1.62;
  let w = availW;
  let h = w / aspect;
  if (h > availH) {
    h = availH;
    w = h * aspect;
  }
  w = Math.min(w, 940);
  h = w / aspect;
  return {
    x: (viewportW - w) * 0.5,
    y: topPad + (availH - h) * 0.45,
    w,
    h,
  };
}

/**
 * Ray-segment intersection: ray P(t) = origin + dir * t (t > 0.001)
 * returns earliest hit along the segment list, along with outward unit normal facing incoming ray.
 */
export function raycastWalls(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  walls: LiveWallSegment[],
  maxDist = 2600
): RaySegmentHit | null {
  let bestT = maxDist;
  let bestHit: RaySegmentHit | null = null;

  for (const w of walls) {
    const sx = w.x2 - w.x1;
    const sy = w.y2 - w.y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-7) continue;

    const qpx = w.x1 - ox;
    const qpy = w.y1 - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t > 0.5 && t < bestT && u >= -0.002 && u <= 1.002) {
      const len = Math.hypot(sx, sy) || 1;
      let nx = -sy / len;
      let ny = sx / len;
      if (nx * dx + ny * dy > 0) {
        nx = -nx;
        ny = -ny;
      }
      bestT = t;
      bestHit = {
        t,
        point: { x: ox + dx * t, y: oy + dy * t },
        nx,
        ny,
        wall: w,
      };
    }
  }

  return bestHit;
}

/**
 * Ray-circle intersection returning nearest positive t > minT (or null).
 */
export function raycastCircle(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  r: number,
  maxDist = 2600
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) * 0.5;
  if (t1 > 1.5 && t1 < maxDist) return t1;
  return null;
}

/**
 * Reflect a direction vector (dx, dy) across unit normal (nx, ny).
 */
export function reflectVec(
  dx: number,
  dy: number,
  nx: number,
  ny: number
): Vec2 {
  const dot = dx * nx + dy * ny;
  return {
    x: dx - 2 * dot * nx,
    y: dy - 2 * dot * ny,
  };
}

/**
 * Shortest distance from point (px, py) to segment (x1,y1)-(x2,y2), plus closest point & unit normal.
 */
export function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { dist: number; cx: number; cy: number; nx: number; ny: number } {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const lenSq = sx * sx + sy * sy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * sx + (py - y1) * sy) / lenSq));
  const cx = x1 + sx * t;
  const cy = y1 + sy * t;
  const vx = px - cx;
  const vy = py - cy;
  const dist = Math.hypot(vx, vy);
  if (dist > 1e-5) {
    return { dist, cx, cy, nx: vx / dist, ny: vy / dist };
  }
  const len = Math.sqrt(lenSq);
  return { dist: 0, cx, cy, nx: -sy / len, ny: sx / len };
}

export interface PreviewBeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: BeamColor;
  overcharged: boolean;
}

/**
 * Reusable live laser sightline tracer supporting walls, crystal prism splits, AND wormhole portal jumps!
 */
export function traceSightlinePreview(params: {
  originX: number;
  originY: number;
  angle: number;
  walls: LiveWallSegment[];
  prisms: LivePrismNode[];
  portals: LivePortalGate[];
  bumpers?: LiveBumperNode[];
  maxBounces: number;
  initialColor?: BeamColor;
}): PreviewBeamSegment[] {
  const segments: PreviewBeamSegment[] = [];
  const queue: Array<{
    ox: number;
    oy: number;
    dx: number;
    dy: number;
    color: BeamColor;
    bouncesLeft: number;
    overcharged: boolean;
    depth: number;
    ignorePrismId?: number;
    ignorePortalKey?: string;
  }> = [
    {
      ox: params.originX,
      oy: params.originY,
      dx: Math.cos(params.angle),
      dy: Math.sin(params.angle),
      color: params.initialColor ?? 'white',
      bouncesLeft: params.maxBounces,
      overcharged: false,
      depth: 0,
    },
  ];

  const MAX_SEGMENTS = 18;

  while (queue.length > 0 && segments.length < MAX_SEGMENTS) {
    const ray = queue.shift()!;
    if (ray.bouncesLeft < 0 || ray.depth > 6) continue;

    const wallHit = raycastWalls(ray.ox, ray.oy, ray.dx, ray.dy, params.walls);
    let bestDist = wallHit ? wallHit.t : 1800;
    let hitType: 'wall' | 'prism' | 'portal' | 'bumper' = 'wall';
    let hitPrism: LivePrismNode | null = null;
    let hitPortal: LivePortalGate | null = null;
    let hitBumper: LiveBumperNode | null = null;

    // Check Prisms (only split white beams)
    if (ray.color === 'white') {
      for (const p of params.prisms) {
        if (p.id === ray.ignorePrismId) continue;
        const t = raycastCircle(
          ray.ox,
          ray.oy,
          ray.dx,
          ray.dy,
          p.x,
          p.y,
          p.radius,
          bestDist
        );
        if (t !== null && t < bestDist) {
          bestDist = t;
          hitType = 'prism';
          hitPrism = p;
          hitPortal = null;
          hitBumper = null;
        }
      }
    }

    // Check Portals
    for (const g of params.portals) {
      const key = `${g.pairId}_${g.side}`;
      if (key === ray.ignorePortalKey) continue;
      const t = raycastCircle(
        ray.ox,
        ray.oy,
        ray.dx,
        ray.dy,
        g.x,
        g.y,
        g.radius,
        bestDist
      );
      if (t !== null && t < bestDist) {
        bestDist = t;
        hitType = 'portal';
        hitPortal = g;
        hitPrism = null;
        hitBumper = null;
      }
    }

    // Check Pinball Bumpers
    if (params.bumpers) {
      for (const b of params.bumpers) {
        const t = raycastCircle(
          ray.ox,
          ray.oy,
          ray.dx,
          ray.dy,
          b.x,
          b.y,
          b.radius + 4,
          bestDist
        );
        if (t !== null && t < bestDist) {
          bestDist = t;
          hitType = 'bumper';
          hitBumper = b;
          hitPrism = null;
          hitPortal = null;
        }
      }
    }

    const ex = ray.ox + ray.dx * bestDist;
    const ey = ray.oy + ray.dy * bestDist;

    segments.push({
      x1: ray.ox,
      y1: ray.oy,
      x2: ex,
      y2: ey,
      color: ray.color,
      overcharged: ray.overcharged,
    });

    if (hitType === 'prism' && hitPrism) {
      const baseAngle = Math.atan2(ray.dy, ray.dx);
      for (const out of hitPrism.outputs) {
        const a =
          baseAngle + (out.angleOffsetDeg * Math.PI) / 180 + hitPrism.spinOffset;
        queue.push({
          ox: hitPrism.x + Math.cos(a) * (hitPrism.radius + 3),
          oy: hitPrism.y + Math.sin(a) * (hitPrism.radius + 3),
          dx: Math.cos(a),
          dy: Math.sin(a),
          color: out.color,
          bouncesLeft: Math.min(2, ray.bouncesLeft),
          overcharged: ray.overcharged,
          depth: ray.depth + 1,
          ignorePrismId: hitPrism.id,
        });
      }
    } else if (hitType === 'portal' && hitPortal) {
      const exitGate = params.portals.find(
        (g) => g.pairId === hitPortal!.pairId && g.side !== hitPortal!.side
      );
      if (exitGate) {
        // Preserve relative angle offset between incoming vector and entry normal, applied to exit normal
        const inAngle = Math.atan2(-ray.dy, -ray.dx);
        const entryNormalAngle = Math.atan2(hitPortal.ny, hitPortal.nx);
        const rel = inAngle - entryNormalAngle;
        const exitAngle = Math.atan2(exitGate.ny, exitGate.nx) - rel;
        const edx = Math.cos(exitAngle);
        const edy = Math.sin(exitAngle);
        queue.push({
          ox: exitGate.x + edx * (exitGate.radius + 4),
          oy: exitGate.y + edy * (exitGate.radius + 4),
          dx: edx,
          dy: edy,
          color: ray.color,
          bouncesLeft: ray.bouncesLeft,
          overcharged: true,
          depth: ray.depth + 1,
          ignorePortalKey: `${exitGate.pairId}_${exitGate.side}`,
        });
      }
    } else if (hitType === 'bumper' && hitBumper && ray.bouncesLeft > 0) {
      const nx = (ex - hitBumper.x) / (Math.hypot(ex - hitBumper.x, ey - hitBumper.y) || 1);
      const ny = (ey - hitBumper.y) / (Math.hypot(ex - hitBumper.x, ey - hitBumper.y) || 1);
      const refl = reflectVec(ray.dx, ray.dy, nx, ny);
      const rLen = Math.hypot(refl.x, refl.y) || 1;
      queue.push({
        ox: ex + nx * 2.5,
        oy: ey + ny * 2.5,
        dx: refl.x / rLen,
        dy: refl.y / rLen,
        color: 'gold',
        bouncesLeft: ray.bouncesLeft - 1,
        overcharged: true,
        depth: ray.depth + 1,
      });
    } else if (wallHit && ray.bouncesLeft > 0) {
      const refl = reflectVec(ray.dx, ray.dy, wallHit.nx, wallHit.ny);
      queue.push({
        ox: wallHit.point.x + wallHit.nx * 1.5,
        oy: wallHit.point.y + wallHit.ny * 1.5,
        dx: refl.x,
        dy: refl.y,
        color: ray.color,
        bouncesLeft: ray.bouncesLeft - 1,
        overcharged: ray.overcharged,
        depth: ray.depth + 1,
      });
    }
  }

  return segments;
}

export const BEAM_HEX: Record<BeamColor, string> = {
  white: '#F8FAFC',
  red: '#FB7185',
  cyan: '#22D3EE',
  gold: '#FACC15',
};

export const BEAM_BADGE: Record<BeamColor, string> = {
  white: 'W',
  red: 'R',
  cyan: 'C',
  gold: 'G',
};

export interface BoomerangArcProfile {
  curvePower: number;
  curveExp: number;
  forwardEfficiency: number;
}

export const BOOMERANG_ARC_PROFILES: Record<
  BoomerangArcStyle,
  BoomerangArcProfile
> = {
  narrow: {
    curvePower: 0.93,
    curveExp: 4.5,
    forwardEfficiency: 0.72,
  },
  normal: {
    curvePower: 0.85,
    curveExp: 3.3,
    forwardEfficiency: 0.65,
  },
  wide: {
    curvePower: 0.62,
    curveExp: 2.1,
    forwardEfficiency: 0.56,
  },
};

export interface BoomerangKinematics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  originX: number;
  originY: number;
  curveDir: 1 | -1;
  arcStyle: BoomerangArcStyle;
  curvePower: number;
  curveExp: number;
  flightTime: number;
  apexTime: number;
  baseSpeed: number;
  turnRate: number;
  returning: boolean;
  bouncesLeft: number;
  bouncesMade: number;
  shreddedWallIds: number[];
  alive: boolean;
  caught: boolean;
}

export function createBoomerangKinematics(params: {
  originX: number;
  originY: number;
  angle: number;
  reachFactor: number; // 0.24..1.02 (normalized to arenaWidth)
  curveDir: 1 | -1;
  arcStyle?: BoomerangArcStyle;
  arenaWidth: number;
  maxBounces: number;
}): BoomerangKinematics {
  const arcStyle: BoomerangArcStyle = params.arcStyle ?? 'normal';
  const profile = BOOMERANG_ARC_PROFILES[arcStyle];
  const reach = Math.max(0.24, Math.min(1.02, params.reachFactor));
  const targetReachPx = Math.max(
    params.arenaWidth * 0.22,
    Math.min(params.arenaWidth * 0.98, reach * params.arenaWidth)
  );
  const baseSpeed = Math.max(460, params.arenaWidth * (0.78 + reach * 0.34));
  const apexTime = Math.max(
    0.34,
    Math.min(1.52, targetReachPx / (baseSpeed * profile.forwardEfficiency))
  );
  const turnRate = (Math.PI * 0.94) / apexTime;

  return {
    x: params.originX + Math.cos(params.angle) * 18,
    y: params.originY + Math.sin(params.angle) * 18,
    vx: Math.cos(params.angle) * baseSpeed * 1.06,
    vy: Math.sin(params.angle) * baseSpeed * 1.06,
    originX: params.originX,
    originY: params.originY,
    curveDir: params.curveDir,
    arcStyle,
    curvePower: profile.curvePower,
    curveExp: profile.curveExp,
    flightTime: 0,
    apexTime,
    baseSpeed,
    turnRate,
    returning: false,
    bouncesLeft: params.maxBounces,
    bouncesMade: 0,
    shreddedWallIds: [],
    alive: true,
    caught: false,
  };
}

/**
 * Shared elongated teardrop boomerang step used identically by both the live dotted
 * curve preview and the real flying boomerang — guaranteeing 100% WYSIWYG aiming precision
 * and strict containment inside the playable arena boundaries.
 */
export function stepBoomerangMotion(
  state: BoomerangKinematics,
  dt: number,
  walls: LiveWallSegment[],
  shredWood = false,
  arena?: ArenaRect
): {
  bouncedWall: LiveWallSegment | null;
  bouncePoint: Vec2 | null;
  justEnteredReturn: boolean;
  shreddedWallIndices: number[];
} {
  let bouncedWall: LiveWallSegment | null = null;
  let bouncePoint: Vec2 | null = null;
  let justEnteredReturn = false;
  const shreddedWallIndices: number[] = [];

  if (!state.alive) {
    return { bouncedWall, bouncePoint, justEnteredReturn, shreddedWallIndices };
  }

  state.flightTime += dt;
  const maxLife = state.apexTime * 2.85 + 0.35;
  if (state.flightTime >= maxLife) {
    state.alive = false;
    return { bouncedWall, bouncePoint, justEnteredReturn, shreddedWallIndices };
  }

  const apexFrac = state.flightTime / state.apexTime;

  // Trigger golden Return Sweep right as boomerang rounds its far apex
  if (!state.returning && apexFrac >= 0.92) {
    state.returning = true;
    justEnteredReturn = true;
  }

  // Current heading & elongated teardrop aerodynamic turning
  let heading = Math.atan2(state.vy, state.vx);
  if (!state.returning) {
    const u = Math.min(1, apexFrac);
    // Unit-integral weight function: sleek deep outbound leg -> crisp bend at far apex
    const turnWeight =
      1 -
      state.curvePower +
      state.curvePower * (state.curveExp + 1) * Math.pow(u, state.curveExp);
    heading += state.curveDir * state.turnRate * turnWeight * dt;
  } else {
    // Homing aerodynamic sweep smoothly curves back into hero's hands
    const distHome = Math.hypot(
      state.originX - state.x,
      state.originY - state.y
    );
    const toHome = Math.atan2(
      state.originY - state.y,
      state.originX - state.x
    );
    let diff = toHome - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const steerCap = Math.max(state.turnRate * 1.55, 4.2) * dt;
    const steer = Math.max(-steerCap, Math.min(steerCap, diff * 4.5 * dt));
    const curveFade = Math.min(1, distHome / 140);
    heading += steer + state.curveDir * state.turnRate * 0.08 * curveFade * dt;
  }

  // Boomerang speed profile: fast deep outbound launch, crisp apex hang, whip-fast return!
  const speedMult =
    apexFrac < 0.92
      ? 1.06 - 0.21 * Math.pow(apexFrac / 0.92, 2.2)
      : 0.85 + Math.min(0.38, (apexFrac - 0.92) * 0.42);
  const spd = state.baseSpeed * speedMult;
  state.vx = Math.cos(heading) * spd;
  state.vy = Math.sin(heading) * spd;

  const prevX = state.x;
  const prevY = state.y;
  const nextX = prevX + state.vx * dt;
  const nextY = prevY + state.vy * dt;
  const stepDist = Math.hypot(nextX - prevX, nextY - prevY);

  // 1. Check wood walls crossed along the step first (shredding gives +reach boost)
  if (shredWood) {
    for (const w of walls) {
      if (w.kind !== 'wood') continue;
      const hitEnd = closestPointOnSegment(nextX, nextY, w.x1, w.y1, w.x2, w.y2);
      const hitMid = closestPointOnSegment(
        (prevX + nextX) * 0.5,
        (prevY + nextY) * 0.5,
        w.x1,
        w.y1,
        w.x2,
        w.y2
      );
      if (hitEnd.dist <= 8 || hitMid.dist <= 8) {
        if (
          typeof w.wallIndex === 'number' &&
          !state.shreddedWallIds.includes(w.wallIndex)
        ) {
          state.shreddedWallIds.push(w.wallIndex);
          shreddedWallIndices.push(w.wallIndex);
          state.apexTime = Math.min(1.82, state.apexTime + 0.1);
          state.baseSpeed = Math.min(1380, state.baseSpeed * 1.05);
          state.turnRate = (Math.PI * 0.94) / state.apexTime;
        }
      }
    }
  }

  // 2. Swept raycast against solid walls to make tunneling mathematically impossible
  const solidWalls = shredWood
    ? walls.filter((w) => w.kind !== 'wood')
    : walls;

  let reflected = false;
  if (stepDist > 1e-4) {
    const swept = raycastWalls(
      prevX,
      prevY,
      (nextX - prevX) / stepDist,
      (nextY - prevY) / stepDist,
      solidWalls,
      stepDist + 7.5
    );
    if (swept) {
      if (state.bouncesLeft <= 0) {
        state.x = swept.point.x;
        state.y = swept.point.y;
        state.alive = false;
        return {
          bouncedWall: swept.wall,
          bouncePoint: swept.point,
          justEnteredReturn,
          shreddedWallIndices,
        };
      }
      const r = reflectVec(state.vx, state.vy, swept.nx, swept.ny);
      state.vx = r.x;
      state.vy = r.y;
      state.x = swept.point.x + swept.nx * 8.2;
      state.y = swept.point.y + swept.ny * 8.2;
      state.bouncesLeft -= 1;
      state.bouncesMade += 1;
      bouncedWall = swept.wall;
      bouncePoint = swept.point;
      reflected = true;
    }
  }

  if (!reflected) {
    state.x = nextX;
    state.y = nextY;

    // Grazing proximity reflection check for solid walls
    for (const w of solidWalls) {
      const hit = closestPointOnSegment(state.x, state.y, w.x1, w.y1, w.x2, w.y2);
      if (hit.dist <= 7.5) {
        const dot = state.vx * hit.nx + state.vy * hit.ny;
        if (dot < 0) {
          if (state.bouncesLeft <= 0) {
            state.x = hit.cx;
            state.y = hit.cy;
            state.alive = false;
            return {
              bouncedWall: w,
              bouncePoint: { x: hit.cx, y: hit.cy },
              justEnteredReturn,
              shreddedWallIndices,
            };
          }
          const r = reflectVec(state.vx, state.vy, hit.nx, hit.ny);
          state.vx = r.x;
          state.vy = r.y;
          state.x = hit.cx + hit.nx * 8.2;
          state.y = hit.cy + hit.ny * 8.2;
          state.bouncesLeft -= 1;
          state.bouncesMade += 1;
          bouncedWall = w;
          bouncePoint = { x: hit.cx, y: hit.cy };
          break;
        }
      }
    }
  }

  // 3. Hard playable-arena boundary guard (strictly prevents any escape outside the stage)
  if (arena) {
    const pad = 8;
    const minX = arena.x + pad;
    const maxX = arena.x + arena.w - pad;
    const minY = arena.y + pad;
    const maxY = arena.y + arena.h - pad;
    let clamped = false;
    if (state.x < minX) {
      state.x = minX;
      if (state.vx < 0) state.vx = -state.vx;
      clamped = true;
    } else if (state.x > maxX) {
      state.x = maxX;
      if (state.vx > 0) state.vx = -state.vx;
      clamped = true;
    }
    if (state.y < minY) {
      state.y = minY;
      if (state.vy < 0) state.vy = -state.vy;
      clamped = true;
    } else if (state.y > maxY) {
      state.y = maxY;
      if (state.vy > 0) state.vy = -state.vy;
      clamped = true;
    }
    if (clamped && !bouncedWall) {
      if (state.bouncesLeft <= 0) {
        state.alive = false;
      } else {
        state.bouncesLeft -= 1;
        state.bouncesMade += 1;
        bouncePoint = { x: state.x, y: state.y };
      }
    }
  }

  // Clean catch back at hero!
  if (state.returning && state.flightTime > state.apexTime * 1.06) {
    const distHome = Math.hypot(
      state.x - state.originX,
      state.y - state.originY
    );
    if (distHome <= 28) {
      state.caught = true;
      state.alive = false;
    }
  }

  return { bouncedWall, bouncePoint, justEnteredReturn, shreddedWallIndices };
}

export interface BoomerangPreviewPoint {
  x: number;
  y: number;
  returning: boolean;
}

export function traceBoomerangPreview(params: {
  originX: number;
  originY: number;
  angle: number;
  reachFactor: number;
  curveDir: 1 | -1;
  arcStyle?: BoomerangArcStyle;
  arenaWidth: number;
  arena?: ArenaRect;
  maxBounces: number;
  walls: LiveWallSegment[];
  shredWood?: boolean;
}): {
  points: BoomerangPreviewPoint[];
  apexPoint: Vec2 | null;
  willCatch: boolean;
} {
  const sim = createBoomerangKinematics(params);
  const points: BoomerangPreviewPoint[] = [
    { x: params.originX, y: params.originY, returning: false },
  ];
  const stepDt = 0.005;
  const maxSteps = 820;
  let maxDistSq = -1;
  let apexPoint: Vec2 | null = null;

  for (let i = 0; i < maxSteps && sim.alive; i++) {
    stepBoomerangMotion(
      sim,
      stepDt,
      params.walls,
      Boolean(params.shredWood),
      params.arena
    );
    const dx = sim.x - params.originX;
    const dy = sim.y - params.originY;
    const dSq = dx * dx + dy * dy;
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      apexPoint = { x: sim.x, y: sim.y };
    }
    if (i % 5 === 0 || !sim.alive) {
      points.push({ x: sim.x, y: sim.y, returning: sim.returning });
    }
  }

  return { points, apexPoint, willCatch: sim.caught };
}

