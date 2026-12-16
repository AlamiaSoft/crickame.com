import { ballMatchesGroup, PoolPhysicsEngine } from './PhysicsEngine';
import { pointToSegmentDistSq } from './TableCompiler';
import { BALL_R, CueSpin, PhysicsBall } from './types';

export interface AIShotDecision {
  angle: number;
  power: number;
  spin: CueSpin;
}

function isPathClear(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  balls: PhysicsBall[],
  ignoreNums: Set<number>,
  engine: PoolPhysicsEngine
): boolean {
  const minClearSq = (BALL_R * 2.02) ** 2;
  for (const b of balls) {
    if (b.pocketed || ignoreNums.has(b.num)) continue;
    const res = pointToSegmentDistSq(b.x, b.y, x1, y1, x2, y2);
    if (res.distSq < minClearSq) return false;
  }
  // Check cushion walls / interior islands
  for (const seg of engine.compiled.segments) {
    const midX = (seg.x1 + seg.x2) * 0.5;
    const midY = (seg.y1 + seg.y2) * 0.5;
    // Quick segment-segment intersection check
    if (segmentsIntersect(x1, y1, x2, y2, seg.x1, seg.y1, seg.x2, seg.y2)) {
      // Allow if near pocket mouth
      let nearPocket = false;
      for (const p of engine.compiled.pockets) {
        if (Math.hypot(midX - p.x, midY - p.y) < p.r * 1.4) {
          nearPocket = true;
          break;
        }
      }
      if (!nearPocket) return false;
    }
  }
  return true;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (ry - py) * (qx - px) > (qy - py) * (rx - px);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

/**
 * Evaluates all legal target balls & standard pockets to pick an intelligent Classic 8-Ball AI shot.
 */
export function computeAIShot(engine: PoolPhysicsEngine): AIShotDecision {
  const cue = engine.getCueBall();
  if (!cue) {
    return { angle: 0, power: 0.55, spin: { x: 0, y: 0 } };
  }

  const cs = engine.classicState;
  const myGroup = cs ? (cs.currentPlayer === 1 ? cs.player1Group : cs.player2Group) : null;

  const activeObjs = engine.balls.filter((b) => !b.pocketed && b.num !== 0);
  const myNonEight = activeObjs.filter((b) =>
    b.num !== 8 && (myGroup ? ballMatchesGroup(b.num, myGroup) : true)
  );
  const targets = myNonEight.length > 0 ? myNonEight : activeObjs.filter((b) => b.num === 8);

  const standardPockets = engine.compiled.pockets.filter((p) => p.type === 'standard');

  // Break shot: strong straight break into rack
  if (cs?.isBreakShot && targets.length > 5) {
    const lead = targets[0];
    const angle = Math.atan2(lead.y - cue.y, lead.x - cue.x) + (Math.random() - 0.5) * 0.03;
    return { angle, power: 0.92, spin: { x: 0, y: 0.25 } };
  }

  let bestScore = -Infinity;
  let bestDecision: AIShotDecision | null = null;

  for (const ball of targets) {
    for (const pocket of standardPockets) {
      const toPocketX = pocket.x - ball.x;
      const toPocketY = pocket.y - ball.y;
      const distBallPocket = Math.hypot(toPocketX, toPocketY);
      if (distBallPocket < 1) continue;

      const uPx = toPocketX / distBallPocket;
      const uPy = toPocketY / distBallPocket;

      // Ghost ball position directly opposite pocket behind target ball
      const ghostX = ball.x - uPx * (BALL_R * 2);
      const ghostY = ball.y - uPy * (BALL_R * 2);

      const toGhostX = ghostX - cue.x;
      const toGhostY = ghostY - cue.y;
      const distCueGhost = Math.hypot(toGhostX, toGhostY);
      if (distCueGhost < 1) continue;

      const uCx = toGhostX / distCueGhost;
      const uCy = toGhostY / distCueGhost;

      // Alignment dot product (1.0 = straight-in shot, <=0.18 = impossible thin cut)
      const cutCos = uCx * uPx + uCy * uPy;
      if (cutCos < 0.22) continue;

      const ignore = new Set<number>([0, ball.num]);
      const clear1 = isPathClear(cue.x, cue.y, ghostX, ghostY, engine.balls, ignore, engine);
      const clear2 = isPathClear(ball.x, ball.y, pocket.x, pocket.y, engine.balls, ignore, engine);
      if (!clear1 || !clear2) continue;

      const score = cutCos * 120 - distCueGhost * 0.09 - distBallPocket * 0.11;
      if (score > bestScore) {
        bestScore = score;
        // Slight human-like realism jitter (±0.012 rad)
        const angle = Math.atan2(toGhostY, toGhostX) + (Math.random() - 0.5) * 0.016;
        const neededPower = Math.min(
          0.92,
          Math.max(0.32, (distCueGhost + distBallPocket) / 860 + (1 - cutCos) * 0.25)
        );
        bestDecision = {
          angle,
          power: neededPower,
          spin: { x: 0, y: cutCos > 0.85 ? 0.15 : 0 },
        };
      }
    }
  }

  if (bestDecision) return bestDecision;

  // Fallback: safely strike the nearest legal target ball cleanly
  const nearest = targets.sort(
    (a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y)
  )[0];
  if (nearest) {
    const angle = Math.atan2(nearest.y - cue.y, nearest.x - cue.x);
    return { angle, power: 0.52, spin: { x: 0, y: 0 } };
  }

  return { angle: 0, power: 0.5, spin: { x: 0, y: 0 } };
}
