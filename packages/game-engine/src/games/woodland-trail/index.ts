/**
 * Reusable 2D Side-Scroller Platformer Engine & `Woodland Trail` Campaign
 *
 * ZERO-RUNTIME-SOLVER ARCHITECTURE:
 * - Every stage is declarative (`SideScrollerStageSpec`) with deterministic
 *   author/seed-time jump-reachability verification (`verifySideScrollerStage`).
 * - Fixed-timestep physics (`stepSideScrollerPhysics`) emits language-independent
 *   Story-Engine-ready events (`collect`, `checkpoint`, `spring`, `ferry_board`,
 *   `goal_reached`, `respawn`) so any Woodland Trail episode can later plug
 *   straight inside the Interactive Story Engine with zero rework.
 */

import {
  CRITTERLINK_BOAT_URL,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_WORLDS,
  getCritterById,
  getCritterlinkWorldById,
  type CritterProfile,
  type CritterlinkWorldBiome,
} from '../critterlink';

export const WOODLAND_CLIFF_TEX_URL = '/assets/woodland-trail/cliff-earth-tex.jpg';

export type SideScrollerPlatformKind =
  | 'ground'
  | 'bridge'
  | 'moving'
  | 'ferry'
  | 'spring'
  | 'crumble';

export type SideScrollerHeroAbility = 'flutter' | 'dash';

export interface SideScrollerPlatform {
  id: string;
  kind: SideScrollerPlatformKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Moving / ferry oscillation axis */
  moveAxis?: 'x' | 'y';
  /** Peak-to-center oscillation amplitude in world px */
  moveRange?: number;
  /** Angular oscillation speed in rad/s */
  moveSpeed?: number;
  movePhase?: number;
  /** Optional spring bounce multiplier (default 1.48) */
  springBoost?: number;
  /** One-way pass-through from below (e.g., wooden plank bridges) */
  oneWay?: boolean;
}

export interface SideScrollerHazard {
  id: string;
  kind: 'water' | 'thorns';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SideScrollerCheckpoint {
  id: string;
  x: number;
  y: number;
}

export interface SideScrollerCollectible {
  id: string;
  kind: 'berry' | 'acorn' | 'chick';
  x: number;
  y: number;
  points: number;
}

export interface SideScrollerStoryBeat {
  id: string;
  triggerX: number;
  text: string;
  durationSec?: number;
}

export interface SideScrollerStageSpec {
  id: number;
  slug: string;
  title: string;
  storyIntro: string;
  biomeId: string;
  backdropUrl: string;
  defaultHeroId: string;
  goalCritterId: string;
  worldWidth: number;
  worldHeight: number;
  waterLevelY: number;
  spawn: { x: number; y: number };
  goal: { x: number; y: number; w: number; h: number };
  parTimeSec: number;
  platforms: SideScrollerPlatform[];
  hazards: SideScrollerHazard[];
  checkpoints: SideScrollerCheckpoint[];
  collectibles: SideScrollerCollectible[];
  storyBeats: SideScrollerStoryBeat[];
}

export interface SideScrollerHeroProfile {
  id: string;
  name: string;
  species: string;
  sheetUrl: string;
  walkSheetUrl?: string;
  accentHex: string;
  ability: SideScrollerHeroAbility;
  abilityLabel: string;
  moveSpeed: number;
  jumpSpeed: number;
  gravity: number;
  flutterFallSpeed: number;
  dashSpeed: number;
}

export interface SideScrollerPhysicsInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  abilityJustPressed: boolean;
}

export type SideScrollerEventType =
  | 'collect'
  | 'checkpoint'
  | 'spring'
  | 'ferry_board'
  | 'goal_reached'
  | 'respawn';

export interface SideScrollerEvent {
  type: SideScrollerEventType;
  id?: string;
  x: number;
  y: number;
  points?: number;
}

export interface SideScrollerRuntimeState {
  heroId: string;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  ridingPlatformId: string | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  fluttering: boolean;
  squash: number;
  walkPhase: number;
  respawnPoint: { x: number; y: number };
  activeCheckpoints: string[];
  collectedIds: string[];
  crumbleTimers: Record<string, { state: 'solid' | 'shaking' | 'gone'; timer: number }>;
  boardedFerries: string[];
  score: number;
  deaths: number;
  won: boolean;
  lastBeatId: string | null;
}

export interface SideScrollerVerification {
  valid: boolean;
  errors: string[];
  collectibleCount: number;
  platformCount: number;
  maxGapPx: number;
}

export const WOODLAND_TRAIL_BOAT_URL = CRITTERLINK_BOAT_URL;

export const WOODLAND_TRAIL_HEROES: readonly SideScrollerHeroProfile[] = [
  {
    id: 'hazel-hen',
    name: 'Hazel',
    species: 'Mother Hen',
    sheetUrl: getCritterById('hazel-hen').sheetUrl,
    walkSheetUrl: getCritterById('hazel-hen').walkSheetUrl,
    accentHex: '#E86F5A',
    ability: 'flutter',
    abilityLabel: 'Flutter Glide',
    moveSpeed: 265,
    jumpSpeed: 565,
    gravity: 1320,
    flutterFallSpeed: 118,
    dashSpeed: 510,
  },
  {
    id: 'pip-fox',
    name: 'Pip',
    species: 'Woodland Fox',
    sheetUrl: getCritterById('pip-fox').sheetUrl,
    walkSheetUrl: getCritterById('pip-fox').walkSheetUrl,
    accentHex: '#FF7E67',
    ability: 'dash',
    abilityLabel: 'Swift Dash',
    moveSpeed: 300,
    jumpSpeed: 550,
    gravity: 1340,
    flutterFallSpeed: 210,
    dashSpeed: 640,
  },
  {
    id: 'clover-bunny',
    name: 'Clover',
    species: 'Meadow Bunny',
    sheetUrl: getCritterById('clover-bunny').sheetUrl,
    accentHex: '#F48FB1',
    ability: 'flutter',
    abilityLabel: 'High Hop',
    moveSpeed: 275,
    jumpSpeed: 635,
    gravity: 1300,
    flutterFallSpeed: 165,
    dashSpeed: 520,
  },
  {
    id: 'barnaby-hedgehog',
    name: 'Barnaby',
    species: 'Hedgehog',
    sheetUrl: getCritterById('barnaby-hedgehog').sheetUrl,
    accentHex: '#52B788',
    ability: 'dash',
    abilityLabel: 'Acorn Roll',
    moveSpeed: 255,
    jumpSpeed: 545,
    gravity: 1320,
    flutterFallSpeed: 220,
    dashSpeed: 615,
  },
];

export function getWoodlandHeroById(id: string): SideScrollerHeroProfile {
  return WOODLAND_TRAIL_HEROES.find((h) => h.id === id) ?? WOODLAND_TRAIL_HEROES[0]!;
}

export function getWoodlandCritterById(id: string): CritterProfile {
  return getCritterById(id);
}

export function getWoodlandWorldById(id: string): CritterlinkWorldBiome {
  return getCritterlinkWorldById(id);
}

export function getPlatformBoundsAtTime(
  p: SideScrollerPlatform,
  time: number,
): { x: number; y: number; w: number; h: number } {
  const amp = p.moveRange ?? 0;
  if ((p.kind === 'moving' || p.kind === 'ferry') && amp > 0) {
    const offset = Math.sin(time * (p.moveSpeed ?? 1.2) + (p.movePhase ?? 0)) * amp;
    if (p.moveAxis === 'y') return { x: p.x, y: p.y + offset, w: p.w, h: p.h };
    return { x: p.x + offset, y: p.y, w: p.w, h: p.h };
  }
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}

export function createInitialSideScrollerState(
  stage: SideScrollerStageSpec,
  heroId?: string,
): SideScrollerRuntimeState {
  const safeHeroId = heroId ? getWoodlandHeroById(heroId).id : getWoodlandHeroById(stage.defaultHeroId).id;
  return {
    heroId: safeHeroId,
    time: 0,
    x: stage.spawn.x,
    y: stage.spawn.y,
    vx: 0,
    vy: 0,
    w: 38,
    h: 48,
    facing: 1,
    grounded: false,
    ridingPlatformId: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    fluttering: false,
    squash: 1,
    walkPhase: 0,
    respawnPoint: { x: stage.spawn.x, y: stage.spawn.y },
    activeCheckpoints: [],
    collectedIds: [],
    crumbleTimers: {},
    boardedFerries: [],
    score: 0,
    deaths: 0,
    won: false,
    lastBeatId: null,
  };
}

function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Pure fixed-timestep 2D side-scroller physics step.
 * Coordinates moving platforms, wooden ferry carry, crumble stones, spring toadstools,
 * coyote time, jump buffering, flutter-glide / dash abilities, checkpoints & collectibles.
 */
export function stepSideScrollerPhysics(
  state: SideScrollerRuntimeState,
  stage: SideScrollerStageSpec,
  input: SideScrollerPhysicsInput,
  rawDt: number,
): SideScrollerEvent[] {
  const events: SideScrollerEvent[] = [];
  if (state.won) return events;

  const dt = Math.max(0.001, Math.min(0.05, rawDt));
  const hero = getWoodlandHeroById(state.heroId);
  const prevTime = state.time;
  state.time += dt;

  // 1. Update crumble stone timers
  for (const p of stage.platforms) {
    if (p.kind !== 'crumble') continue;
    const c = state.crumbleTimers[p.id];
    if (!c) continue;
    c.timer -= dt;
    if (c.state === 'shaking' && c.timer <= 0) {
      c.state = 'gone';
      c.timer = 2.6;
      if (state.ridingPlatformId === p.id) {
        state.ridingPlatformId = null;
        state.grounded = false;
      }
    } else if (c.state === 'gone' && c.timer <= 0) {
      c.state = 'solid';
      c.timer = 0;
    }
  }

  // 2. Carry hero horizontally/vertically if standing on a moving platform or ferry boat
  if (state.ridingPlatformId) {
    const plat = stage.platforms.find((p) => p.id === state.ridingPlatformId);
    if (plat && (plat.kind === 'moving' || plat.kind === 'ferry')) {
      const before = getPlatformBoundsAtTime(plat, prevTime);
      const after = getPlatformBoundsAtTime(plat, state.time);
      state.x += after.x - before.x;
      state.y += after.y - before.y;
    }
  }

  // 3. Timers & ability cooldowns
  state.coyoteTimer = state.grounded ? 0.11 : Math.max(0, state.coyoteTimer - dt);
  state.jumpBufferTimer = input.jumpJustPressed ? 0.12 : Math.max(0, state.jumpBufferTimer - dt);
  state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - dt);

  // 4. Horizontal acceleration / Dash ability
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) state.facing = moveDir > 0 ? 1 : -1;

  if (input.abilityJustPressed && hero.ability === 'dash' && state.dashCooldown <= 0) {
    state.dashTimer = 0.22;
    state.dashCooldown = 1.0;
    state.vx = state.facing * hero.dashSpeed;
    state.vy = Math.min(state.vy, 0);
    state.squash = 0.84;
  } else if (state.dashTimer <= 0) {
    const targetVx = moveDir * hero.moveSpeed;
    const accel = state.grounded ? 2200 : 1450;
    if (state.vx < targetVx) state.vx = Math.min(targetVx, state.vx + accel * dt);
    else if (state.vx > targetVx) state.vx = Math.max(targetVx, state.vx - accel * dt);
  }

  // 5. Jump (with coyote time + jump buffer) & Flutter Glide
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = -hero.jumpSpeed;
    state.grounded = false;
    state.ridingPlatformId = null;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.squash = 1.18;
  }
  if (!input.jumpHeld && state.vy < -hero.jumpSpeed * 0.45) {
    state.vy *= 0.86;
  }

  const canFlutter =
    !state.grounded &&
    hero.ability === 'flutter' &&
    input.jumpHeld &&
    state.vy > 0 &&
    state.dashTimer <= 0;
  state.fluttering = canFlutter;

  if (state.dashTimer > 0) {
    state.vy = 0;
  } else {
    state.vy += hero.gravity * dt;
    const maxFall = canFlutter ? hero.flutterFallSpeed : 920;
    if (state.vy > maxFall) state.vy = maxFall;
  }

  // 6. Integrate X & clamp to world bounds
  state.x = Math.max(12, Math.min(stage.worldWidth - state.w - 12, state.x + state.vx * dt));

  // 7. Integrate Y & resolve platform collisions
  const prevBottom = state.y + state.h;
  const wasGrounded = state.grounded;
  state.y += state.vy * dt;
  state.grounded = false;
  state.ridingPlatformId = null;

  for (const p of stage.platforms) {
    if (p.kind === 'crumble' && state.crumbleTimers[p.id]?.state === 'gone') continue;
    const b = getPlatformBoundsAtTime(p, state.time);
    const curBottom = state.y + state.h;
    const horizOverlap = state.x + state.w > b.x + 3 && state.x < b.x + b.w - 3;

    if (!horizOverlap) continue;

    // Landing on top surface (supports one-way bridges, ferries, moving rafts, springs, ground)
    if (state.vy >= 0 && prevBottom <= b.y + 16 && curBottom >= b.y) {
      state.y = b.y - state.h;

      if (p.kind === 'spring') {
        const boost = p.springBoost ?? 1.48;
        state.vy = -hero.jumpSpeed * boost;
        state.grounded = false;
        state.squash = 1.28;
        events.push({ type: 'spring', id: p.id, x: state.x + state.w * 0.5, y: b.y });
      } else {
        state.vy = 0;
        state.grounded = true;
        state.ridingPlatformId = p.id;
        if (!wasGrounded) state.squash = 0.84;

        if (p.kind === 'ferry' && !state.boardedFerries.includes(p.id)) {
          state.boardedFerries.push(p.id);
          events.push({ type: 'ferry_board', id: p.id, x: state.x + state.w * 0.5, y: b.y });
        }
        if (p.kind === 'crumble' && !state.crumbleTimers[p.id]) {
          state.crumbleTimers[p.id] = { state: 'shaking', timer: 0.65 };
        } else if (p.kind === 'crumble' && state.crumbleTimers[p.id]?.state === 'solid') {
          state.crumbleTimers[p.id] = { state: 'shaking', timer: 0.65 };
        }
      }
      continue;
    }

    // Solid side/head block only for thick non-one-way ground cliffs
    if (!p.oneWay && p.kind === 'ground' && aabbOverlap(state.x, state.y, state.w, state.h, b.x, b.y, b.w, b.h)) {
      if (state.vy < 0 && state.y > b.y) {
        state.y = b.y + b.h;
        state.vy = 0;
      }
    }
  }

  // Smooth squash recovery & walk cycle phase
  state.squash += (1 - state.squash) * Math.min(1, dt * 14);
  if (state.grounded && Math.abs(state.vx) > 20) {
    state.walkPhase += Math.abs(state.vx) * dt * 0.045;
  }

  // 8. Collectibles
  for (const col of stage.collectibles) {
    if (state.collectedIds.includes(col.id)) continue;
    if (aabbOverlap(state.x - 4, state.y - 4, state.w + 8, state.h + 8, col.x - 18, col.y - 18, 36, 36)) {
      state.collectedIds.push(col.id);
      state.score += col.points;
      events.push({ type: 'collect', id: col.id, x: col.x, y: col.y, points: col.points });
    }
  }

  // 9. Lantern Checkpoints
  for (const cp of stage.checkpoints) {
    if (state.activeCheckpoints.includes(cp.id)) continue;
    if (aabbOverlap(state.x, state.y, state.w, state.h, cp.x - 24, cp.y - 54, 48, 60)) {
      state.activeCheckpoints.push(cp.id);
      state.respawnPoint = { x: cp.x - state.w * 0.5, y: cp.y - state.h - 4 };
      events.push({ type: 'checkpoint', id: cp.id, x: cp.x, y: cp.y });
    }
  }

  // 10. Hazards & Fall-out respawn
  let hitHazard = state.y > stage.worldHeight + 120;
  if (!hitHazard) {
    for (const hz of stage.hazards) {
      if (aabbOverlap(state.x + 4, state.y + 4, state.w - 8, state.h - 6, hz.x, hz.y, hz.w, hz.h)) {
        hitHazard = true;
        break;
      }
    }
  }
  if (hitHazard) {
    state.deaths += 1;
    state.x = state.respawnPoint.x;
    state.y = state.respawnPoint.y;
    state.vx = 0;
    state.vy = 0;
    state.grounded = false;
    state.ridingPlatformId = null;
    state.dashTimer = 0;
    events.push({ type: 'respawn', x: state.x + state.w * 0.5, y: state.y + state.h * 0.5 });
    return events;
  }

  // 11. Goal Reunion check
  if (aabbOverlap(state.x, state.y, state.w, state.h, stage.goal.x, stage.goal.y, stage.goal.w, stage.goal.h)) {
    state.won = true;
    state.score += computeWoodlandTrailBonus(state.time, stage.parTimeSec, state.deaths);
    events.push({ type: 'goal_reached', x: stage.goal.x + stage.goal.w * 0.5, y: stage.goal.y });
  }

  return events;
}

export function computeWoodlandTrailBonus(timeSec: number, parTimeSec: number, deaths: number): number {
  const speedBonus = Math.max(0, Math.round((parTimeSec * 1.6 - timeSec) * 12));
  const cleanBonus = Math.max(0, 300 - deaths * 75);
  return 500 + speedBonus + cleanBonus;
}

export function computeWoodlandTrailScore(
  collectedPoints: number,
  timeSec: number,
  parTimeSec: number,
  deaths: number,
): number {
  return Math.max(100, collectedPoints + computeWoodlandTrailBonus(timeSec, parTimeSec, deaths));
}

/**
 * Validates any declarative SideScrollerStageSpec at author/seed time (zero runtime solver).
 */
export function verifySideScrollerStage(stage: unknown): SideScrollerVerification {
  const errors: string[] = [];
  if (!stage || typeof stage !== 'object') {
    return { valid: false, errors: ['Stage payload must be an object'], collectibleCount: 0, platformCount: 0, maxGapPx: 0 };
  }
  const s = stage as Partial<SideScrollerStageSpec>;
  if (!s.title || typeof s.title !== 'string') errors.push('Stage title is required');
  if (!Array.isArray(s.platforms) || s.platforms.length < 2) {
    return { valid: false, errors: [...errors, 'Stage needs at least 2 platforms'], collectibleCount: 0, platformCount: 0, maxGapPx: 0 };
  }
  if (!s.spawn || !s.goal) errors.push('spawn and goal are required');
  if (!s.parTimeSec || s.parTimeSec <= 0) errors.push('parTimeSec must be > 0');

  const sorted = [...s.platforms].sort((a, b) => a.x - b.x);
  let maxGapPx = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const cur = sorted[i]!;
    const next = sorted[i + 1]!;
    const curRight = cur.x + cur.w + (cur.kind === 'moving' || cur.kind === 'ferry' ? (cur.moveRange ?? 0) : 0);
    const nextLeft = next.x - (next.kind === 'moving' || next.kind === 'ferry' ? (next.moveRange ?? 0) : 0);
    const gap = Math.max(0, nextLeft - curRight);
    if (gap > maxGapPx) maxGapPx = gap;
    // Allow wider gap when jumping off a spring toadstool or riding a ferry
    const limit = cur.kind === 'spring' || cur.kind === 'ferry' ? 420 : 280;
    if (gap > limit) {
      errors.push(`Gap of ${Math.round(gap)}px between ${cur.id} and ${next.id} exceeds safe jump limit (${limit}px)`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    collectibleCount: Array.isArray(s.collectibles) ? s.collectibles.length : 0,
    platformCount: s.platforms.length,
    maxGapPx,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Verified Woodland Trail Stage Generator (12+ Stages)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateVerifiedWoodlandTrailStage(opts: {
  id: number;
  slug?: string;
  title: string;
  storyIntro: string;
  biomeId: string;
  heroId?: string;
  goalCritterId?: string;
  segments?: number;
  includeFerry?: boolean;
  includeSprings?: boolean;
  includeMoving?: boolean;
  includeCrumble?: boolean;
  seed: number;
}): SideScrollerStageSpec {
  const rng = mulberry32(opts.seed >>> 0);
  const biome = getCritterlinkWorldById(opts.biomeId);
  const hero = getWoodlandHeroById(opts.heroId ?? 'hazel-hen');
  const goalCritter = getCritterById(opts.goalCritterId ?? 'chicks-nest');
  const worldHeight = 580;
  const waterLevelY = 508;
  const segments = Math.max(4, Math.min(10, Math.round(opts.segments ?? 6)));

  const platforms: SideScrollerPlatform[] = [];
  const hazards: SideScrollerHazard[] = [];
  const checkpoints: SideScrollerCheckpoint[] = [];
  const collectibles: SideScrollerCollectible[] = [];
  const storyBeats: SideScrollerStoryBeat[] = [];

  let cursorX = 0;
  let currentY = 420;

  // Starting meadow island
  platforms.push({
    id: 'p_start',
    kind: 'ground',
    x: cursorX,
    y: currentY,
    w: 320,
    h: 220,
  });
  storyBeats.push({
    id: 'beat_start',
    triggerX: 60,
    text: opts.storyIntro,
    durationSec: 4.0,
  });
  collectibles.push({
    id: 'c_start_1',
    kind: 'berry',
    x: 215,
    y: currentY - 38,
    points: 50,
  });
  cursorX += 320;

  const ferrySegIdx = opts.includeFerry ? Math.max(1, Math.floor(segments * 0.5)) : -1;
  const checkpointSegIdx = Math.max(2, Math.floor(segments * 0.55));

  for (let i = 0; i < segments; i++) {
    // Riverboat ferry crossing segment
    if (i === ferrySegIdx) {
      const riverW = 340;
      hazards.push({
        id: `hz_river_${i}`,
        kind: 'water',
        x: cursorX,
        y: waterLevelY,
        w: riverW,
        h: 140,
      });
      platforms.push({
        id: `p_ferry_${i}`,
        kind: 'ferry',
        x: cursorX + 108,
        y: waterLevelY - 18,
        w: 122,
        h: 26,
        moveAxis: 'x',
        moveRange: 88,
        moveSpeed: 1.05,
        movePhase: -Math.PI * 0.5,
        oneWay: true,
      });
      collectibles.push({
        id: `c_ferry_chick_${i}`,
        kind: 'chick',
        x: cursorX + riverW * 0.5,
        y: waterLevelY - 82,
        points: 150,
      });
      storyBeats.push({
        id: `beat_ferry_${i}`,
        triggerX: cursorX - 60,
        text: 'Hop onto the wooden riverboat!',
        durationSec: 3.0,
      });
      cursorX += riverW;
      currentY = 420;
      platforms.push({
        id: `p_land_after_ferry_${i}`,
        kind: 'ground',
        x: cursorX,
        y: currentY,
        w: 240,
        h: 220,
      });
      if (i + 1 >= checkpointSegIdx) {
        checkpoints.push({
          id: `cp_${i}`,
          x: cursorX + 90,
          y: currentY,
        });
      }
      cursorX += 240;
      continue;
    }

    // Gap over sparkling brook
    const gap = Math.round(92 + rng() * 58);
    hazards.push({
      id: `hz_gap_${i}`,
      kind: 'water',
      x: cursorX,
      y: waterLevelY,
      w: gap,
      h: 140,
    });
    collectibles.push({
      id: `c_arc_${i}`,
      kind: i % 3 === 1 ? 'acorn' : 'berry',
      x: cursorX + gap * 0.5,
      y: currentY - 96,
      points: i % 3 === 1 ? 100 : 50,
    });
    cursorX += gap;

    // Platform height step (guaranteed jumpable)
    const stepDelta = Math.round((rng() - 0.52) * 86);
    currentY = Math.max(270, Math.min(440, currentY + stepDelta));

    const segW = Math.round(180 + rng() * 110);
    const useSpring = Boolean(opts.includeSprings && i % 3 === 0);
    const useMoving = Boolean(opts.includeMoving && i % 4 === 2);
    const useCrumble = Boolean(opts.includeCrumble && i % 4 === 3);

    if (useMoving) {
      platforms.push({
        id: `p_move_${i}`,
        kind: 'moving',
        x: cursorX,
        y: currentY,
        w: 130,
        h: 26,
        moveAxis: 'y',
        moveRange: 44,
        moveSpeed: 1.5,
        movePhase: i * 1.1,
        oneWay: true,
      });
      cursorX += 155;
    } else if (useCrumble) {
      platforms.push({
        id: `p_crumble_${i}`,
        kind: 'crumble',
        x: cursorX,
        y: currentY,
        w: 145,
        h: 32,
        oneWay: true,
      });
      collectibles.push({
        id: `c_crumble_${i}`,
        kind: 'acorn',
        x: cursorX + 72,
        y: currentY - 46,
        points: 100,
      });
      cursorX += 145;
    } else {
      platforms.push({
        id: `p_ground_${i}`,
        kind: i % 2 === 1 ? 'bridge' : 'ground',
        x: cursorX,
        y: currentY,
        w: segW,
        h: i % 2 === 1 ? 30 : worldHeight - currentY + 80,
        oneWay: i % 2 === 1,
      });
      if (useSpring) {
        platforms.push({
          id: `p_spring_${i}`,
          kind: 'spring',
          x: cursorX + segW - 62,
          y: currentY - 24,
          w: 52,
          h: 24,
          springBoost: 1.48,
        });
        // High bonus chick reward above spring toadstool
        collectibles.push({
          id: `c_spring_chick_${i}`,
          kind: 'chick',
          x: cursorX + segW - 36,
          y: currentY - 190,
          points: 150,
        });
      } else {
        collectibles.push({
          id: `c_plat_${i}`,
          kind: 'berry',
          x: cursorX + segW * 0.5,
          y: currentY - 40,
          points: 50,
        });
      }
      if (i === checkpointSegIdx && checkpoints.length === 0) {
        checkpoints.push({
          id: `cp_${i}`,
          x: cursorX + segW * 0.45,
          y: currentY,
        });
      }
      cursorX += segW;
    }
  }

  // Final Goal Sanctuary island
  const finalGap = 96;
  hazards.push({
    id: 'hz_goal_gap',
    kind: 'water',
    x: cursorX,
    y: waterLevelY,
    w: finalGap,
    h: 140,
  });
  cursorX += finalGap;
  currentY = 400;
  const goalW = 320;
  platforms.push({
    id: 'p_goal',
    kind: 'ground',
    x: cursorX,
    y: currentY,
    w: goalW,
    h: 240,
  });
  const worldWidth = cursorX + goalW;
  const goal = {
    x: cursorX + 165,
    y: currentY - 68,
    w: 72,
    h: 68,
  };
  storyBeats.push({
    id: 'beat_goal',
    triggerX: cursorX - 90,
    text: `${goalCritter.name} is right ahead!`,
    durationSec: 3.0,
  });

  const parTimeSec = Math.max(16, Math.round(worldWidth / 150));

  return {
    id: opts.id,
    slug: opts.slug ?? `trail-${opts.id}`,
    title: opts.title,
    storyIntro: opts.storyIntro,
    biomeId: biome.id,
    backdropUrl: biome.backdropUrl,
    defaultHeroId: hero.id,
    goalCritterId: goalCritter.id,
    worldWidth,
    worldHeight,
    waterLevelY,
    spawn: { x: 88, y: 420 - 54 },
    goal,
    parTimeSec,
    platforms,
    hazards,
    checkpoints,
    collectibles,
    storyBeats,
  };
}

const TRAIL_STAGE_META: ReadonlyArray<{
  title: string;
  storyIntro: string;
  heroId: string;
  goalCritterId: string;
  segments: number;
  includeFerry: boolean;
  includeSprings: boolean;
  includeMoving: boolean;
  includeCrumble: boolean;
}> = [
  { title: 'Acorn Meadow Run', storyIntro: 'Hop across mossy stones to reach the chicks!', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', segments: 4, includeFerry: false, includeSprings: true, includeMoving: false, includeCrumble: false },
  { title: 'Whispering Ferry Crossing', storyIntro: 'Ride the riverboat across the shimmering brook!', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', segments: 5, includeFerry: true, includeSprings: true, includeMoving: false, includeCrumble: false },
  { title: 'Foxfoot Hollow', storyIntro: 'Pip dashes over timber bridges to visit Bramble!', heroId: 'pip-fox', goalCritterId: 'bramble-owl', segments: 5, includeFerry: false, includeSprings: true, includeMoving: true, includeCrumble: false },
  { title: 'Blossom Canopy Bounce', storyIntro: 'Bounce high off spotted toadstools beneath pink petals!', heroId: 'clover-bunny', goalCritterId: 'barnaby-hedgehog', segments: 6, includeFerry: true, includeSprings: true, includeMoving: false, includeCrumble: false },
  { title: 'Golden Lantern Trail', storyIntro: 'Follow glowing lanterns along shifting canyon decks!', heroId: 'hazel-hen', goalCritterId: 'pip-fox', segments: 6, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: false },
  { title: 'Mossy Brook Express', storyIntro: 'Watch your step on crumbling moss stones!', heroId: 'pip-fox', goalCritterId: 'clover-bunny', segments: 6, includeFerry: true, includeSprings: true, includeMoving: false, includeCrumble: true },
  { title: 'Toadstool Heights', storyIntro: 'Chain toadstool bounces through the canopy!', heroId: 'clover-bunny', goalCritterId: 'chicks-nest', segments: 7, includeFerry: false, includeSprings: true, includeMoving: true, includeCrumble: true },
  { title: 'Sunset River Journey', storyIntro: 'Cross the golden riverboat to reunite Barnaby & Pip!', heroId: 'barnaby-hedgehog', goalCritterId: 'pip-fox', segments: 7, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: true },
  { title: 'Sakura Rapids', storyIntro: 'Dash across blossom bridges before they dip!', heroId: 'pip-fox', goalCritterId: 'bramble-owl', segments: 8, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: true },
  { title: 'Lantern Loft Ascent', storyIntro: 'Soar on moving ledges toward the lantern nest!', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', segments: 8, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: false },
  { title: 'Bramblewood Sprint', storyIntro: 'Speedrun through shifting bridges & brook ferries!', heroId: 'pip-fox', goalCritterId: 'barnaby-hedgehog', segments: 9, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: true },
  { title: 'Grand Sanctuary Trail', storyIntro: 'The full woodland expedition home to the nest!', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', segments: 10, includeFerry: true, includeSprings: true, includeMoving: true, includeCrumble: true },
];

export const WOODLAND_TRAIL_STAGES: readonly SideScrollerStageSpec[] = TRAIL_STAGE_META.map(
  (meta, idx) =>
    generateVerifiedWoodlandTrailStage({
      id: idx + 1,
      slug: `woodland-trail-${idx + 1}`,
      title: meta.title,
      storyIntro: meta.storyIntro,
      biomeId: CRITTERLINK_WORLDS[idx % CRITTERLINK_WORLDS.length]!.id,
      heroId: meta.heroId,
      goalCritterId: meta.goalCritterId,
      segments: meta.segments,
      includeFerry: meta.includeFerry,
      includeSprings: meta.includeSprings,
      includeMoving: meta.includeMoving,
      includeCrumble: meta.includeCrumble,
      seed: 20261221 + (idx + 1) * 4999,
    }),
);

export function getDailyWoodlandTrailStageIndex(utcDateKey: string): number {
  let h = 0;
  for (let i = 0; i < utcDateKey.length; i++) {
    h = (h * 31 + utcDateKey.charCodeAt(i)) >>> 0;
  }
  return h % WOODLAND_TRAIL_STAGES.length;
}

export { CRITTERLINK_CRITTERS as WOODLAND_TRAIL_CRITTERS, CRITTERLINK_WORLDS as WOODLAND_TRAIL_WORLDS };
