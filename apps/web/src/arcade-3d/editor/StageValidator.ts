import {
  compileTable,
  computeSignedArea,
  pointInPlayableTable,
  pointToSegmentDistSq,
} from '../game/pool/TableCompiler';
import { BALL_R, StageDefinition } from '../game/pool/types';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
  point?: { x: number; y: number };
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  normalizedStage: StageDefinition;
}

const MIN_CORRIDOR_WIDTH = BALL_R * 3.5; // ~47.25px

/**
 * Automatically normalizes polygon winding (CCW outer, CW interior holes) and validates
 * corridor width, entity containment, rule completeness, and portal pairing.
 */
export function validateStage(stage: StageDefinition): ValidationResult {
  const issues: ValidationIssue[] = [];

  // Deep clone & normalize winding
  const normalizedStage: StageDefinition = {
    ...stage,
    theme: { ...stage.theme },
    starThresholds: [...stage.starThresholds] as [number, number, number],
    playablePolygons: stage.playablePolygons.map((poly) => {
      const verts = poly.vertices.map(([x, y]): [number, number] => [Math.round(x), Math.round(y)]);
      if (verts.length >= 3) {
        const area = computeSignedArea(verts);
        if (poly.winding === 'CCW' && area < 0) verts.reverse();
        if (poly.winding === 'CW' && area > 0) verts.reverse();
      }
      return { winding: poly.winding, vertices: verts };
    }),
    pockets: stage.pockets.map((p) => ({ ...p })),
    mechanics: stage.mechanics.map((m) => ({ ...m })),
    balls: stage.balls.map((b) => ({ ...b })),
  };

  // 1. Check outer polygon existence
  const outerPolys = normalizedStage.playablePolygons.filter(
    (p) => p.winding === 'CCW' && p.vertices.length >= 3
  );
  if (outerPolys.length === 0) {
    issues.push({
      severity: 'error',
      message: 'Draw at least one outer table boundary polygon (CCW).',
    });
    return { valid: false, issues, normalizedStage };
  }

  const compiled = compileTable(normalizedStage);

  // 2. Minimum Corridor Width Check: CW island vertex vs outer wall segments
  for (const hole of compiled.holePolygons) {
    for (const [hx, hy] of hole) {
      let minDist = Infinity;
      for (const outer of compiled.outerPolygons) {
        for (let i = 0; i < outer.length; i += 1) {
          const [ax, ay] = outer[i];
          const [bx, by] = outer[(i + 1) % outer.length];
          const d = Math.sqrt(pointToSegmentDistSq(hx, hy, ax, ay, bx, by).distSq);
          if (d < minDist) minDist = d;
        }
      }
      if (minDist < MIN_CORRIDOR_WIDTH) {
        issues.push({
          severity: 'warning',
          message: `Narrow corridor (${Math.round(minDist)}px < ${Math.round(MIN_CORRIDOR_WIDTH)}px) near island vertex (${Math.round(hx)}, ${Math.round(hy)}).`,
          point: { x: hx, y: hy },
        });
      }
    }
  }

  // 3. Entity Containment Check (balls & pockets inside CCW and outside CW)
  for (const ball of normalizedStage.balls) {
    if (!pointInPlayableTable(ball.x, ball.y, compiled)) {
      issues.push({
        severity: 'error',
        message: `Ball #${ball.num === 0 ? 'Cue' : ball.num} lies outside the playable felt.`,
        point: { x: ball.x, y: ball.y },
      });
    }
  }

  for (let i = 0; i < normalizedStage.pockets.length; i += 1) {
    const p = normalizedStage.pockets[i];
    // Pockets sit on cushion edges/corners, so allow within pocket.r * 1.15 of an outer segment or inside felt
    let nearPlayable = pointInPlayableTable(p.x, p.y, compiled);
    if (!nearPlayable) {
      for (const outer of compiled.outerPolygons) {
        for (let k = 0; k < outer.length; k += 1) {
          const [ax, ay] = outer[k];
          const [bx, by] = outer[(k + 1) % outer.length];
          const d = Math.sqrt(pointToSegmentDistSq(p.x, p.y, ax, ay, bx, by).distSq);
          if (d <= p.r * 1.15) {
            nearPlayable = true;
            break;
          }
        }
        if (nearPlayable) break;
      }
    }
    if (!nearPlayable) {
      issues.push({
        severity: 'warning',
        message: `Pocket #${i + 1} is far outside the table perimeter.`,
        point: { x: p.x, y: p.y },
      });
    }
  }

  // 4. Rule Completeness Check
  const cueBalls = normalizedStage.balls.filter((b) => b.num === 0);
  if (cueBalls.length === 0) {
    issues.push({ severity: 'error', message: 'Place a Cue Ball (0) on the table.' });
  } else if (cueBalls.length > 1) {
    issues.push({ severity: 'error', message: 'Only one Cue Ball (0) is allowed.' });
  }

  const standardPockets = normalizedStage.pockets.filter((p) => p.type === 'standard');
  if (standardPockets.length === 0) {
    issues.push({ severity: 'error', message: 'Place at least one Standard Pocket.' });
  }

  const eightBalls = normalizedStage.balls.filter((b) => b.num === 8);
  if (normalizedStage.mode === 'puzzle_8ball' && eightBalls.length === 0) {
    issues.push({
      severity: 'error',
      message: 'Puzzle 8-Ball stages require an 8-Ball (#8) to pocket last.',
    });
  }
  if (eightBalls.length > 1) {
    issues.push({ severity: 'error', message: 'Only one 8-Ball (#8) is allowed.' });
  }

  const objectBalls = normalizedStage.balls.filter((b) => b.num !== 0);
  if (objectBalls.length === 0) {
    issues.push({ severity: 'error', message: 'Place at least one object ball.' });
  }

  // 5. Portal Pairing Check
  const portals = normalizedStage.mechanics.filter((m) => m.type === 'portal');
  const portalIds = new Set(portals.map((p) => (p.type === 'portal' ? p.id : '')));
  for (const p of portals) {
    if (p.type !== 'portal') continue;
    if (!portalIds.has(p.targetId)) {
      issues.push({
        severity: 'error',
        message: `Portal "${p.id}" references missing target "${p.targetId}".`,
        point: { x: p.x, y: p.y },
      });
    }
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  return { valid: !hasErrors, issues, normalizedStage };
}
