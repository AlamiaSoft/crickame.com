/**
 * Standalone Universal Co-Pilot Playtester & Pluggable Game Adapters
 *
 * Works across ALL games on the platform:
 *  - All 10 GameSpec AI-built genres (via createGameSpecCoPilotAdapter)
 *  - All 11 built-in classic arcade games (via createBuiltinArcadeCoPilotAdapter)
 *
 * Drives the real live canvas in real time so creators can watch the bot play,
 * spot edge cases or stuck states, and take over immediately with keyboard, mouse,
 * or touch whenever the bot needs human assistance.
 */
import type { ArcadeEngineRefs } from './engineMount';
import { getEngineRegistryEntry } from './engineRegistry';
import type { GameSpecBotState, GameSpecRuntime } from './gameSpecEngine';
import type { GameId } from './types';

export type CoPilotIntent =
  | 'navigate'
  | 'dodge'
  | 'collect'
  | 'aim'
  | 'tap'
  | 'idle';

export interface CoPilotTelemetry {
  score: number;
  status: 'PLAYING' | 'PAUSED' | 'LEVEL_UP' | 'WON' | 'LOST';
  lives?: number;
  stageLabel?: string;
  buffCount?: number;
}

const HORDE_UPGRADE_PRIORITY: readonly string[] = [
  'twin_barrel',
  'overclock',
  'chain_arc',
  'orbit_blades',
  'pierce',
  'nova_pulse',
  'thrusters',
  'vitality',
];

/**
 * Picks the highest-value TinyHorde level-up reward option for the dev/admin Co-Pilot.
 * Prioritizes `vitality` (Hull Repair) when HP is low (<= 45%).
 */
export function pickBestHordeUpgradeId(
  optionIds: readonly string[],
  lowHp: boolean,
): string | null {
  if (optionIds.length === 0) return null;
  if (lowHp && optionIds.includes('vitality')) return 'vitality';
  for (const preferred of HORDE_UPGRADE_PRIORITY) {
    if (optionIds.includes(preferred)) return preferred;
  }
  return optionIds[0] ?? null;
}

export interface CoPilotDecision {
  actionLabel: string;
  intent: CoPilotIntent;
  acted: boolean;
  /** Normalized [0..1] target cursor position over the canvas for live visual overlay */
  cursorNorm?: { x: number; y: number };
  /** Optional normalized [0..1] drag origin to draw live aim/swipe vectors */
  dragFromNorm?: { x: number; y: number };
}

export interface CoPilotAdapter {
  id: string;
  title: string;
  inputModel: string;
  supportsSpeedToggle?: boolean;
  getTelemetry: () => CoPilotTelemetry;
  step: (dtSec: number) => CoPilotDecision;
  setTimeScale?: (scale: number) => void;
  releaseInputs?: () => void;
  reset: () => void;
}

/**
 * Computes shortest-path next cardinal move in a tile maze using BFS.
 */
function bfsNextMazeStep(
  walls: number[][],
  size: number,
  from: { c: number; r: number },
  target: { c: number; r: number }
): [number, number] | null {
  if (from.c === target.c && from.r === target.r) return null;
  const visited = new Set<string>([`${from.c},${from.r}`]);
  const queue: Array<{ c: number; r: number; firstDir: [number, number] | null }> = [
    { c: from.c, r: from.r, firstDir: null },
  ];
  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dc, dr] of dirs) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (nc < 0 || nr < 0 || nc >= size || nr >= size) continue;
      if (walls[nr]?.[nc] !== 0) continue;
      const key = `${nc},${nr}`;
      if (visited.has(key)) continue;
      visited.add(key);
      const firstDir = cur.firstDir ?? [dc, dr];
      if (nc === target.c && nr === target.r) {
        return firstDir;
      }
      queue.push({ c: nc, r: nr, firstDir });
    }
  }
  return null;
}

/**
 * Smart Co-Pilot adapter for ANY GameSpecV1 game running in GameSpecRuntime
 * (Game Studio live stage OR fullscreen GameSpecPlayOverlay).
 */
export function createGameSpecCoPilotAdapter(
  getRuntime: () => GameSpecRuntime | null,
  title: string
): CoPilotAdapter {
  let actionCooldown = 0;
  let lastLaneDecisionAt = 0;
  let elapsedLocal = 0;

  return {
    id: `gamespec:${title}`,
    title,
    inputModel: 'gamespec',
    supportsSpeedToggle: true,
    getTelemetry: () => {
      const rt = getRuntime();
      if (!rt) return { score: 0, status: 'PAUSED' };
      const snap = rt.getHudSnapshot();
      return {
        score: snap.score,
        status: snap.status,
        lives: snap.lives,
        stageLabel: `W${snap.wave}`,
        buffCount: snap.activeBuffs?.length ?? 0,
      };
    },
    setTimeScale: (scale: number) => {
      getRuntime()?.setTimeScale(scale);
    },
    releaseInputs: () => {
      const rt = getRuntime();
      if (!rt) return;
      rt.setVirtualMoveX(0);
      rt.setVirtualAction(false);
    },
    reset: () => {
      actionCooldown = 0;
      elapsedLocal = 0;
      getRuntime()?.reset();
    },
    step: (dtSec: number): CoPilotDecision => {
      const rt = getRuntime();
      if (!rt) {
        return { actionLabel: 'Waiting for stage', intent: 'idle', acted: false };
      }
      const s: GameSpecBotState = rt.getBotState();
      if (s.status !== 'PLAYING') {
        rt.setVirtualMoveX(0);
        rt.setVirtualAction(false);
        return {
          actionLabel: s.status === 'WON' ? 'Stage cleared' : s.status === 'LOST' ? 'Run ended' : 'Paused',
          intent: 'idle',
          acted: false,
        };
      }

      elapsedLocal += dtSec;
      actionCooldown = Math.max(0, actionCooldown - dtSec);
      const w = Math.max(1, s.width);
      const h = Math.max(1, s.height);

      // 1. TILE MAZE — live BFS navigation to key then goal
      if (s.mechanic === 'tile_maze' && s.maze) {
        const dest = !s.maze.hasKey && s.maze.keyCell ? s.maze.keyCell : s.maze.goal;
        const dir = bfsNextMazeStep(s.maze.walls, s.maze.size, s.maze.cell, dest);
        if (dir && s.maze.moveT >= 0.85 && actionCooldown <= 0) {
          rt.triggerMazeDirection(dir[0], dir[1]);
          actionCooldown = 0.12;
          const nextX = s.maze.originX + (s.maze.cell.c + dir[0] + 0.5) * s.maze.cellSize;
          const nextY = s.maze.originY + (s.maze.cell.r + dir[1] + 0.5) * s.maze.cellSize;
          return {
            actionLabel: !s.maze.hasKey && s.maze.keyCell ? 'Pathing to key' : 'Pathing to goal',
            intent: 'navigate',
            acted: true,
            cursorNorm: { x: nextX / w, y: nextY / h },
          };
        }
        const curX = s.maze.originX + (s.maze.cell.c + 0.5) * s.maze.cellSize;
        const curY = s.maze.originY + (s.maze.cell.r + 0.5) * s.maze.cellSize;
        return {
          actionLabel: 'Navigating maze',
          intent: 'navigate',
          acted: false,
          cursorNorm: { x: curX / w, y: curY / h },
        };
      }

      // 2. ROAD RACER — lane-aware obstacle avoidance + Nitro on open highway
      if (s.mechanic === 'road_racer') {
        const hazardsAhead = s.entities.filter(
          (e) => e.kind === 'hazard' && e.y < s.player.y + 30 && e.y > s.player.y - 260
        );
        const candidates = [-0.68, -0.22, 0.22, 0.68];
        let bestLane = 0;
        let bestScore = -1e9;
        for (const lane of candidates) {
          let score = -Math.abs(lane - s.roadSteerNorm) * 0.35;
          for (const hz of hazardsAhead) {
            const hzLane = hz.laneOffset ?? 0;
            const distLane = Math.abs(hzLane - lane);
            const distY = Math.max(20, s.player.y - hz.y);
            if (distLane < 0.44) {
              score -= (320 / distY) * (0.48 - distLane) * 18;
            }
          }
          for (const e of s.entities) {
            if ((e.kind === 'target' || e.kind === 'powerup') && e.y < s.player.y + 20 && e.y > s.player.y - 220) {
              const eLane = e.laneOffset ?? 0;
              if (Math.abs(eLane - lane) < 0.36) {
                score += e.kind === 'powerup' ? 6 : 3.5;
              }
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestLane = lane;
          }
        }

        const diff = bestLane - s.roadSteerNorm;
        const steer: -1 | 0 | 1 = diff < -0.09 ? -1 : diff > 0.09 ? 1 : 0;
        rt.setVirtualMoveX(steer);

        const clearAhead = !hazardsAhead.some(
          (hz) => Math.abs((hz.laneOffset ?? 0) - s.roadSteerNorm) < 0.36 && s.player.y - hz.y < 180
        );
        const useNitro = clearAhead && s.nitroCharge > 0.35;
        rt.setVirtualAction(useNitro);

        const targetX = s.roadCenterX + bestLane * (w * 0.34);
        return {
          actionLabel: useNitro ? 'Nitro surge' : steer !== 0 ? 'Dodging traffic' : 'Holding clean lane',
          intent: steer !== 0 ? 'dodge' : 'navigate',
          acted: steer !== 0 || useNitro,
          cursorNorm: { x: Math.max(0.08, Math.min(0.92, targetX / w)), y: (s.player.y - 45) / h },
        };
      }

      // 3. PLATFORMER — climb ledges toward goal flag & hop hazards
      if (s.mechanic === 'platformer') {
        const goalPlat = s.platforms.find((p) => p.isGoal) ?? s.platforms[s.platforms.length - 1];
        const nextUpper = s.platforms
          .filter((p) => p.y < s.player.y - 12 && p.y > s.player.y - 150)
          .sort((a, b) => Math.hypot(a.x + a.w * 0.5 - s.player.x, a.y - s.player.y) - Math.hypot(b.x + b.w * 0.5 - s.player.x, b.y - s.player.y))[0];
        const targetPlat = nextUpper ?? goalPlat;
        const targetX = targetPlat ? targetPlat.x + targetPlat.w * 0.5 : w * 0.5;
        const dx = targetX - s.player.x;
        const move: -1 | 0 | 1 = dx < -14 ? -1 : dx > 14 ? 1 : 0;
        rt.setVirtualMoveX(move);

        const nearHazard = s.entities.some(
          (e) => e.kind === 'hazard' && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 76
        );
        const wantsJump =
          actionCooldown <= 0 &&
          ((targetPlat && targetPlat.y < s.player.y - 26 && Math.abs(dx) < 130) || nearHazard);
        if (wantsJump) {
          rt.setVirtualAction(true);
          actionCooldown = 0.42;
        } else {
          rt.setVirtualAction(false);
        }

        return {
          actionLabel: wantsJump ? 'Jumping ledge' : 'Advancing to flag',
          intent: wantsJump ? 'dodge' : 'navigate',
          acted: wantsJump || move !== 0,
          cursorNorm: {
            x: Math.max(0.06, Math.min(0.94, targetX / w)),
            y: Math.max(0.08, Math.min(0.92, (targetPlat?.y ?? s.player.y - 40) / h)),
          },
        };
      }

      // 4. TAP FLY — thread upcoming gate gaps
      if (s.mechanic === 'tap_fly') {
        const gate = s.entities
          .filter((e) => e.kind === 'gate' && e.x + (e.w ?? 44) * 0.5 > s.player.x - 10)
          .sort((a, b) => a.x - b.x)[0];
        const aimY = gate ? (gate.gapY ?? h * 0.35) + (gate.gapH ?? 140) * 0.56 : h * 0.48;
        const shouldFlap = s.player.y > aimY + 10 && s.player.vy > -35 && actionCooldown <= 0;
        if (shouldFlap) {
          rt.setVirtualAction(true);
          actionCooldown = 0.2;
        } else {
          rt.setVirtualAction(false);
        }
        return {
          actionLabel: shouldFlap ? 'Flap through gap' : 'Gliding on line',
          intent: shouldFlap ? 'tap' : 'navigate',
          acted: shouldFlap,
          cursorNorm: { x: (gate ? Math.min(w - 20, gate.x) : s.player.x + 80) / w, y: aimY / h },
        };
      }

      // 5. LANE RUNNER — pick safest highest-value lane
      if (s.mechanic === 'lane_runner') {
        const laneWidth = (w - 48) / s.laneCount;
        const laneCenter = (idx: number) => 24 + (idx + 0.5) * laneWidth;
        let bestLane = s.laneIndex;
        let bestScore = -1e9;
        for (let idx = 0; idx < s.laneCount; idx++) {
          const lx = laneCenter(idx);
          let score = -Math.abs(idx - s.laneIndex) * 0.4;
          for (const e of s.entities) {
            if (Math.abs(e.x - lx) > laneWidth * 0.45) continue;
            const dy = s.player.y - e.y;
            if (dy < -25 || dy > 290) continue;
            if (e.kind === 'hazard') {
              score -= 420 / Math.max(24, dy);
            } else if (e.kind === 'powerup') {
              score += 7;
            } else if (e.kind === 'target') {
              score += 4;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestLane = idx;
          }
        }
        let acted = false;
        if (bestLane !== s.laneIndex && elapsedLocal - lastLaneDecisionAt > 0.18) {
          rt.triggerLaneShift(bestLane > s.laneIndex ? 1 : -1);
          lastLaneDecisionAt = elapsedLocal;
          acted = true;
        }
        return {
          actionLabel: acted ? `Shift to lane ${bestLane + 1}` : `Holding lane ${s.laneIndex + 1}`,
          intent: acted ? 'dodge' : 'navigate',
          acted,
          cursorNorm: { x: laneCenter(bestLane) / w, y: (s.player.y - 30) / h },
        };
      }

      // 6. BRICK BREAKER — track ball X smoothly
      if (s.mechanic === 'brick_breaker') {
        const ball = s.entities.find((e) => e.kind === 'ball');
        const targetX = ball ? ball.x + ball.vx * 0.08 : w * 0.5;
        rt.moveToLocal(targetX, s.player.y);
        return {
          actionLabel: ball ? 'Tracking ball bounce' : 'Centering paddle',
          intent: 'navigate',
          acted: Boolean(ball),
          cursorNorm: { x: Math.max(0.06, Math.min(0.94, targetX / w)), y: s.player.y / h },
        };
      }

      // 7. TARGET FLICK — lead moving targets & fire ricochet shots
      if (s.mechanic === 'target_flick') {
        const target = s.entities
          .filter((e) => e.kind === 'target')
          .sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
        if (target && actionCooldown <= 0) {
          const leadX = Math.max(24, Math.min(w - 24, target.x + target.vx * 0.24));
          const leadY = Math.max(24, Math.min(h - 100, target.y + target.vy * 0.24));
          rt.fireTargetFlickAt(leadX, leadY);
          actionCooldown = 0.52;
          return {
            actionLabel: 'Firing aimed shot',
            intent: 'aim',
            acted: true,
            dragFromNorm: { x: s.player.x / w, y: s.player.y / h },
            cursorNorm: { x: leadX / w, y: leadY / h },
          };
        }
        return {
          actionLabel: 'Lining up target',
          intent: 'aim',
          acted: false,
          dragFromNorm: { x: s.player.x / w, y: s.player.y / h },
          cursorNorm: target ? { x: target.x / w, y: target.y / h } : { x: 0.5, y: 0.35 },
        };
      }

      // 8. SKY DODGE / DODGE COLLECT / ARENA SHOOTER — potential-field dodge + collect
      const powerups = s.entities.filter((e) => e.kind === 'powerup');
      const targets = s.entities.filter((e) => e.kind === 'target');
      const hazards = s.entities.filter((e) => e.kind === 'hazard');

      const desiredGoal =
        powerups.sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0] ??
        targets.sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];

      let aimX = s.mechanic === 'sky_dodge' ? s.player.x : desiredGoal ? desiredGoal.x : w * 0.5;
      let aimY = desiredGoal ? desiredGoal.y : h * 0.52;
      let dodging = false;

      for (const hz of hazards) {
        const dx = s.player.x - hz.x;
        const dy = s.player.y - hz.y;
        const dist = Math.hypot(dx, dy);
        const dangerRadius = s.mechanic === 'sky_dodge' ? 135 : 118;
        if (dist < dangerRadius && dist > 0.1) {
          dodging = true;
          const push = ((dangerRadius - dist) / dangerRadius) * 145;
          if (s.mechanic !== 'sky_dodge') {
            aimX += (dx / dist) * push;
          }
          aimY += (dy / dist) * push;
        }
      }

      aimX = Math.max(28, Math.min(w - 28, aimX));
      aimY = Math.max(36, Math.min(h - 36, aimY));
      rt.moveToLocal(aimX, aimY);

      return {
        actionLabel: dodging
          ? 'Evading hazard'
          : desiredGoal?.kind === 'powerup'
          ? 'Grabbing power-up'
          : desiredGoal
          ? 'Collecting orb'
          : 'Patrolling arena',
        intent: dodging ? 'dodge' : desiredGoal ? 'collect' : 'navigate',
        acted: true,
        cursorNorm: { x: aimX / w, y: aimY / h },
      };
    },
  };
}

/**
 * Universal Co-Pilot Adapter for ALL 11 built-in platform games
 * (Orbit Snap, Tiny Horde, Ricochet Shot, Stack & Crush, Snack Drop,
 * Slice & Balance, Flip & Stick, Pocket Golf, Carrom Strike, Turbo Ludo, Classic Ludo).
 */
export function createBuiltinArcadeCoPilotAdapter(params: {
  activeGame: GameId;
  refs: ArcadeEngineRefs;
  getCanvas: () => HTMLCanvasElement | null;
  getTelemetry: () => CoPilotTelemetry;
  onReset: () => void;
}): CoPilotAdapter {
  const { activeGame, refs, getCanvas, getTelemetry, onReset } = params;
  const entry = getEngineRegistryEntry(activeGame);

  let timer = 0;
  let upgradePickTimer = 0;
  let cycleIndex = 0;
  let hordePointerDown = false;
  let dragPhase: {
    elapsed: number;
    duration: number;
    fromNorm: { x: number; y: number };
    toNorm: { x: number; y: number };
  } | null = null;

  const toClient = (nx: number, ny: number): { cx: number; cy: number } | null => {
    const canvas = getCanvas();
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      cx: rect.left + nx * rect.width,
      cy: rect.top + ny * rect.height,
    };
  };

  const releaseAll = () => {
    if (hordePointerDown) {
      refs.horde.current?.handlePointerUp(9001);
      hordePointerDown = false;
    }
    if (dragPhase) {
      const endPt = toClient(dragPhase.toNorm.x, dragPhase.toNorm.y);
      if (endPt) {
        if (activeGame === 'golf') refs.golf.current?.handlePointerUp(endPt.cx, endPt.cy);
        if (activeGame === 'ricochet') refs.ricochet.current?.handlePointerUp(endPt.cx, endPt.cy);
        if (activeGame === 'carrom') refs.carrom.current?.handlePointerUp(endPt.cx, endPt.cy);
        if (activeGame === 'slice') refs.slice.current?.handlePointerUp(9002, endPt.cx, endPt.cy);
        if (activeGame === 'merge') refs.merge.current?.handlePointerUp(9003, endPt.cx);
      }
      dragPhase = null;
    }
  };

  return {
    id: `builtin:${activeGame}`,
    title: entry.title,
    inputModel: entry.inputModel,
    supportsSpeedToggle: false,
    getTelemetry,
    releaseInputs: releaseAll,
    reset: () => {
      releaseAll();
      timer = 0;
      upgradePickTimer = 0;
      cycleIndex = 0;
      onReset();
    },
    step: (dtSec: number): CoPilotDecision => {
      const telemetry = getTelemetry();

      // TinyHorde Level-Up reward dialog: automatically pick the best upgrade card!
      if (activeGame === 'horde' && telemetry.status === 'LEVEL_UP') {
        releaseAll();
        upgradePickTimer += dtSec;
        if (upgradePickTimer >= 0.42) {
          upgradePickTimer = 0;
          const snap = refs.horde.current?.getBotSnapshot?.();
          const lowHp = Boolean(snap && snap.maxHp > 0 && snap.hp / snap.maxHp <= 0.45);
          if (typeof document !== 'undefined') {
            const buttons = Array.from(
              document.querySelectorAll<HTMLButtonElement>('[data-horde-upgrade-option]'),
            );
            if (buttons.length > 0) {
              const ids = buttons.map((b) => b.dataset.hordeUpgradeOption || '').filter(Boolean);
              const bestId = pickBestHordeUpgradeId(ids, lowHp);
              const chosen =
                buttons.find((b) => b.dataset.hordeUpgradeOption === bestId) ?? buttons[0]!;
              const label = bestId || 'upgrade';
              chosen.click();
              return {
                actionLabel: `Picked reward: ${label}`,
                intent: 'collect',
                acted: true,
                cursorNorm: { x: 0.5, y: 0.52 },
              };
            }
          }
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', bubbles: true }));
          }
          return {
            actionLabel: 'Picked reward #1',
            intent: 'collect',
            acted: true,
            cursorNorm: { x: 0.5, y: 0.52 },
          };
        }
        return {
          actionLabel: 'Selecting reward...',
          intent: 'collect',
          acted: false,
          cursorNorm: { x: 0.5, y: 0.52 },
        };
      }
      upgradePickTimer = 0;

      if (telemetry.status !== 'PLAYING') {
        releaseAll();
        return {
          actionLabel: telemetry.status === 'PAUSED' ? 'Paused' : 'Run ended',
          intent: 'idle',
          acted: false,
        };
      }

      timer += dtSec;

      // 1. TAP GAMES (Orbit Snap, Stack & Crush, Flip & Stick)
      if (entry.inputModel === 'tap') {
        const interval = activeGame === 'stack' ? 0.68 : activeGame === 'flip' ? 0.74 : 0.92;
        if (timer >= interval) {
          timer = 0;
          cycleIndex += 1;
          if (activeGame === 'orbit') refs.orbit.current?.triggerAction();
          if (activeGame === 'stack') refs.stack.current?.triggerDrop();
          if (activeGame === 'flip') refs.flip.current?.flipGravity();
          return {
            actionLabel:
              activeGame === 'orbit'
                ? 'Launch slingshot'
                : activeGame === 'stack'
                ? 'Drop slab'
                : 'Flip gravity',
            intent: 'tap',
            acted: true,
            cursorNorm: { x: 0.5, y: 0.55 },
          };
        }
        return {
          actionLabel: 'Timing next tap',
          intent: 'idle',
          acted: false,
          cursorNorm: { x: 0.5, y: 0.55 },
        };
      }

      // 2. DRAG JOYSTICK (Tiny Horde — smart XP gem attraction + enemy kiting potential field)
      if (entry.inputModel === 'drag_joystick') {
        const snap = refs.horde.current?.getBotSnapshot?.();
        let dirX = Math.cos(timer * 1.35);
        let dirY = Math.sin(timer * 2.7) * 0.72;
        let label = 'Kiting horde wave';
        let intent: CoPilotIntent = 'dodge';

        if (snap && (snap.gems.length > 0 || snap.enemies.length > 0)) {
          let steerX = 0;
          let steerY = 0;

          // Pull toward nearest XP gem
          let nearestGem: { x: number; y: number; dist: number } | null = null;
          for (const g of snap.gems) {
            const dx = g.x - snap.playerX;
            const dy = g.y - snap.playerY;
            const d = Math.hypot(dx, dy);
            if (!nearestGem || d < nearestGem.dist) {
              nearestGem = { x: g.x, y: g.y, dist: d };
            }
          }
          if (nearestGem && nearestGem.dist > 4) {
            steerX += ((nearestGem.x - snap.playerX) / nearestGem.dist) * 1.1;
            steerY += ((nearestGem.y - snap.playerY) / nearestGem.dist) * 1.1;
            label = 'Collecting XP gem';
            intent = 'collect';
          }

          // Strongly repel from nearby enemies within 135px
          let evading = false;
          for (const e of snap.enemies) {
            const dx = snap.playerX - e.x;
            const dy = snap.playerY - e.y;
            const d = Math.hypot(dx, dy);
            const dangerR = 135 + e.radius;
            if (d < dangerR && d > 0.1) {
              const weight = ((dangerR - d) / dangerR) * 2.8;
              steerX += (dx / d) * weight;
              steerY += (dy / d) * weight;
              evading = true;
            }
          }
          if (evading) {
            label = 'Evading horde';
            intent = 'dodge';
          }

          const mag = Math.hypot(steerX, steerY);
          if (mag > 0.08) {
            dirX = steerX / mag;
            dirY = steerY / mag;
          }
        }

        const nx = Math.max(0.16, Math.min(0.84, 0.5 + dirX * 0.22));
        const ny = Math.max(0.2, Math.min(0.86, 0.56 + dirY * 0.18));
        const pt = toClient(nx, ny);
        if (pt) {
          if (!hordePointerDown) {
            const center = toClient(0.5, 0.56)!;
            refs.horde.current?.handlePointerDown(9001, center.cx, center.cy);
            hordePointerDown = true;
          }
          refs.horde.current?.handlePointerMove(9001, pt.cx, pt.cy);
        }
        return {
          actionLabel: label,
          intent,
          acted: true,
          dragFromNorm: { x: 0.5, y: 0.56 },
          cursorNorm: { x: nx, y: ny },
        };
      }

      // 3. BOARD TAP (Turbo Ludo & Classic Ludo — invoke direct roll/move actions reliably)
      if (entry.inputModel === 'board_tap') {
        if (timer >= 0.85) {
          timer = 0;
          cycleIndex += 1;
          if (activeGame === 'ludo') {
            refs.ludo.current?.triggerAction();
            return {
              actionLabel: 'Rolling / moving token',
              intent: 'tap',
              acted: true,
              cursorNorm: { x: 0.5, y: 0.86 },
            };
          }
          if (activeGame === 'classic_ludo') {
            refs.classic_ludo.current?.handleSpaceAction();
            return {
              actionLabel: 'Rolling / advancing piece',
              intent: 'tap',
              acted: true,
              cursorNorm: { x: 0.5, y: 0.86 },
            };
          }
          const tapPoints = [
            { x: 0.5, y: 0.88, label: 'Rolling die' },
            { x: 0.28, y: 0.72, label: 'Selecting token' },
            { x: 0.5, y: 0.5, label: 'Advancing token' },
            { x: 0.72, y: 0.72, label: 'Checking move' },
          ];
          const pick = tapPoints[cycleIndex % tapPoints.length]!;
          return {
            actionLabel: pick.label,
            intent: 'tap',
            acted: true,
            cursorNorm: { x: pick.x, y: pick.y },
          };
        }
        return {
          actionLabel: 'Watching board turn',
          intent: 'idle',
          acted: false,
          cursorNorm: { x: 0.5, y: 0.84 },
        };
      }

      // 4. SWIPE (Slice & Balance — visible cut line across center shape)
      if (entry.inputModel === 'swipe') {
        if (!dragPhase && timer >= 1.25) {
          timer = 0;
          const horizontal = cycleIndex % 2 === 0;
          const offset = ((cycleIndex % 3) - 1) * 0.06;
          cycleIndex += 1;
          const fromNorm = horizontal ? { x: 0.22, y: 0.48 + offset } : { x: 0.5 + offset, y: 0.25 };
          const toNorm = horizontal ? { x: 0.78, y: 0.52 - offset } : { x: 0.5 - offset, y: 0.72 };
          const startPt = toClient(fromNorm.x, fromNorm.y);
          if (startPt) {
            refs.slice.current?.handlePointerDown(9002, startPt.cx, startPt.cy);
            dragPhase = { elapsed: 0, duration: 0.28, fromNorm, toNorm };
          }
        }
        if (dragPhase) {
          dragPhase.elapsed += dtSec;
          const t = Math.min(1, dragPhase.elapsed / dragPhase.duration);
          const curX = dragPhase.fromNorm.x + (dragPhase.toNorm.x - dragPhase.fromNorm.x) * t;
          const curY = dragPhase.fromNorm.y + (dragPhase.toNorm.y - dragPhase.fromNorm.y) * t;
          const pt = toClient(curX, curY);
          if (pt) {
            refs.slice.current?.handlePointerMove(9002, pt.cx, pt.cy);
            if (t >= 1) {
              refs.slice.current?.handlePointerUp(9002, pt.cx, pt.cy);
              const done = { from: dragPhase.fromNorm, to: dragPhase.toNorm };
              dragPhase = null;
              return {
                actionLabel: 'Executed slice cut',
                intent: 'aim',
                acted: true,
                dragFromNorm: done.from,
                cursorNorm: done.to,
              };
            }
          }
          return {
            actionLabel: 'Swiping blade',
            intent: 'aim',
            acted: false,
            dragFromNorm: dragPhase.fromNorm,
            cursorNorm: { x: curX, y: curY },
          };
        }
        return { actionLabel: 'Measuring balance', intent: 'idle', acted: false };
      }

      // 5. DRAG AIM (Snack Drop, Pocket Golf, Ricochet Shot, Carrom Strike)
      if (!dragPhase && timer >= (activeGame === 'merge' ? 0.85 : 1.4)) {
        timer = 0;
        const angles = [-0.55, -0.18, 0.24, 0.52, -0.35];
        const ang = angles[cycleIndex % angles.length]!;
        cycleIndex += 1;
        const fromNorm =
          activeGame === 'merge'
            ? { x: 0.24 + ((cycleIndex * 0.19) % 0.52), y: 0.2 }
            : activeGame === 'carrom'
            ? { x: 0.5, y: 0.52 }
            : { x: 0.5, y: 0.62 };
        const toNorm =
          activeGame === 'merge'
            ? { x: 0.22 + (((cycleIndex + 1) * 0.21) % 0.56), y: 0.2 }
            : {
                x: Math.max(0.15, Math.min(0.85, fromNorm.x + Math.sin(ang) * 0.22)),
                y: Math.max(0.18, Math.min(0.88, fromNorm.y + 0.16)),
              };
        const startPt = toClient(fromNorm.x, fromNorm.y);
        if (startPt) {
          if (activeGame === 'merge') refs.merge.current?.handlePointerDown(9003, startPt.cx);
          if (activeGame === 'golf') refs.golf.current?.handlePointerDown(startPt.cx, startPt.cy);
          if (activeGame === 'ricochet') refs.ricochet.current?.handlePointerDown(startPt.cx, startPt.cy);
          if (activeGame === 'carrom') refs.carrom.current?.handlePointerDown(startPt.cx, startPt.cy);
          dragPhase = { elapsed: 0, duration: 0.36, fromNorm, toNorm };
        }
      }

      if (dragPhase) {
        dragPhase.elapsed += dtSec;
        const t = Math.min(1, dragPhase.elapsed / dragPhase.duration);
        const curX = dragPhase.fromNorm.x + (dragPhase.toNorm.x - dragPhase.fromNorm.x) * t;
        const curY = dragPhase.fromNorm.y + (dragPhase.toNorm.y - dragPhase.fromNorm.y) * t;
        const pt = toClient(curX, curY);
        if (pt) {
          if (activeGame === 'merge') refs.merge.current?.handlePointerMove(9003, pt.cx);
          if (activeGame === 'golf') refs.golf.current?.handlePointerMove(pt.cx, pt.cy);
          if (activeGame === 'ricochet') refs.ricochet.current?.handlePointerMove(pt.cx, pt.cy);
          if (activeGame === 'carrom') refs.carrom.current?.handlePointerMove(pt.cx, pt.cy);
          if (t >= 1) {
            if (activeGame === 'merge') refs.merge.current?.handlePointerUp(9003, pt.cx);
            if (activeGame === 'golf') refs.golf.current?.handlePointerUp(pt.cx, pt.cy);
            if (activeGame === 'ricochet') refs.ricochet.current?.handlePointerUp(pt.cx, pt.cy);
            if (activeGame === 'carrom') refs.carrom.current?.handlePointerUp(pt.cx, pt.cy);
            const done = { from: dragPhase.fromNorm, to: dragPhase.toNorm };
            dragPhase = null;
            return {
              actionLabel: activeGame === 'merge' ? 'Dropped treat' : 'Released aimed shot',
              intent: 'aim',
              acted: true,
              dragFromNorm: done.from,
              cursorNorm: done.to,
            };
          }
        }
        return {
          actionLabel: activeGame === 'merge' ? 'Positioning drop' : 'Aiming pullback',
          intent: 'aim',
          acted: false,
          dragFromNorm: dragPhase.fromNorm,
          cursorNorm: { x: curX, y: curY },
        };
      }

      return { actionLabel: 'Observing physics', intent: 'idle', acted: false };
    },
  };
}
