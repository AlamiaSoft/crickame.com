import { createRng, hashSeed, type Rng } from '../prng';
import { evaluateBehaviorRules } from './behavior-rules';
import { validateCapabilityGraph } from './capability-registry';
import { getMechanicPlugin } from './plugin-registry';
import { buildSideScrollerSceneIR } from './scene-ir';
import type {
  BehaviorRuleNode,
  GamePackageV2,
  MechanicPlugin,
  StudioCheckpoint,
  StudioCollectible,
  StudioEnemy,
  StudioGoalGate,
  StudioHazard,
  StudioHeadlessBotResult,
  StudioPlatform,
  StudioScenePalette,
  StudioSimulationEvent,
  StudioSimulationInput,
  StudioSimulationInternalState,
  StudioSimulationOptions,
  StudioSimulationSnapshot,
  StudioWorldBackdrop,
  StudioWorldRuntimeInstance,
  StudioWorldSpec,
} from './types';

const SIM_DT = 1 / 60;

interface ResolvedSideScrollerConfig {
  viewportWidth: number;
  viewportHeight: number;
  stageLengthPx: number;
  groundHeightPx: number;
  platformCount: number;
  gapFrequency: number;
  maxGapWidthPx: number;
  movingPlatformRatio: number;
  hazardCount: number;
  cameraLeadX: number;
  gravity: number;
  jumpVelocity: number;
  maxFallSpeed: number;
  horizontalSpeed: number;
  coyoteMs: number;
  jumpBufferMs: number;
  maxAirJumps: number;
  allowWallJump: boolean;
  allowDash: boolean;
  dashSpeedPx: number;
  stompBounceVelocity: number;
  heroWidth: number;
  heroHeight: number;
  enemyCount: number;
  patrolSpeed: number;
  stompable: boolean;
  stompPoints: number;
  heroLives: number;
  invulnMs: number;
  collectibleCount: number;
  collectiblePoints: number;
  requireKeyForGoal: boolean;
  goalBonusPoints: number;
  checkpointEnabled: boolean;
  maxMultiplier: number;
  difficultyScalePerStage: number;
  noviceReactionMs: number;
  skilledReactionMs: number;
}

function readNum(
  map: Record<string, Record<string, number | boolean | string>>,
  capId: string,
  key: string,
  fallback: number
): number {
  const val = map[capId]?.[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function readBool(
  map: Record<string, Record<string, number | boolean | string>>,
  capId: string,
  key: string,
  fallback: boolean
): boolean {
  const val = map[capId]?.[key];
  return typeof val === 'boolean' ? val : fallback;
}

function buildSideScrollerConfig(
  pkg: GamePackageV2,
  stage: number,
  overrideWidth?: number,
  overrideHeight?: number
): ResolvedSideScrollerConfig {
  const graph = validateCapabilityGraph(pkg.spec.capabilities);
  const p = graph.resolvedParams;
  const stageScale = Math.pow(
    readNum(p, 'progression.summit_tower_campaign', 'difficultyScalePerStage', 1.12),
    Math.max(0, stage - 1)
  );

  return {
    viewportWidth: overrideWidth ?? readNum(p, 'world.side_scroll_tilemap', 'viewportWidth', 720),
    viewportHeight: overrideHeight ?? readNum(p, 'world.side_scroll_tilemap', 'viewportHeight', 420),
    stageLengthPx: readNum(p, 'world.side_scroll_tilemap', 'stageLengthPx', 2400),
    groundHeightPx: readNum(p, 'world.side_scroll_tilemap', 'groundHeightPx', 76),
    platformCount: Math.round(readNum(p, 'world.side_scroll_tilemap', 'platformCount', 10)),
    gapFrequency: readNum(p, 'world.side_scroll_tilemap', 'gapFrequency', 0.35),
    maxGapWidthPx: readNum(p, 'world.side_scroll_tilemap', 'maxGapWidthPx', 110),
    movingPlatformRatio: readNum(p, 'world.side_scroll_tilemap', 'movingPlatformRatio', 0.25),
    hazardCount: Math.round(readNum(p, 'world.side_scroll_tilemap', 'hazardCount', 4)),
    cameraLeadX: readNum(p, 'world.side_scroll_tilemap', 'cameraLeadX', 0.32),
    gravity: readNum(p, 'physics.platformer_2d', 'gravity', 1500),
    jumpVelocity: readNum(p, 'physics.platformer_2d', 'jumpVelocity', 560),
    maxFallSpeed: readNum(p, 'physics.platformer_2d', 'maxFallSpeed', 920),
    horizontalSpeed: readNum(p, 'physics.platformer_2d', 'horizontalSpeed', 240),
    coyoteMs: readNum(p, 'controls.platformer_moveset', 'coyoteMs', 120),
    jumpBufferMs: readNum(p, 'controls.platformer_moveset', 'jumpBufferMs', 130),
    maxAirJumps: Math.round(readNum(p, 'controls.platformer_moveset', 'maxAirJumps', 1)),
    allowWallJump: readBool(p, 'controls.platformer_moveset', 'allowWallJump', true),
    allowDash: readBool(p, 'controls.platformer_moveset', 'allowDash', false),
    dashSpeedPx: readNum(p, 'controls.platformer_moveset', 'dashSpeedPx', 480),
    stompBounceVelocity: readNum(p, 'controls.platformer_moveset', 'stompBounceVelocity', 440),
    heroWidth: readNum(p, 'actors.sprite_sheet_hero', 'widthPx', 42),
    heroHeight: readNum(p, 'actors.sprite_sheet_hero', 'heightPx', 42),
    enemyCount: p['actors.patrol_enemy']
      ? Math.round(readNum(p, 'actors.patrol_enemy', 'enemyCount', 6))
      : 0,
    patrolSpeed: readNum(p, 'actors.patrol_enemy', 'patrolSpeed', 88) * stageScale,
    stompable: readBool(p, 'actors.patrol_enemy', 'stompable', true),
    stompPoints: readNum(p, 'actors.patrol_enemy', 'stompPoints', 150),
    heroLives: p['actors.patrol_enemy']
      ? Math.round(readNum(p, 'actors.patrol_enemy', 'heroLives', 3))
      : 3,
    invulnMs: readNum(p, 'actors.patrol_enemy', 'invulnMs', 1100),
    collectibleCount: p['actors.collectibles_and_goal']
      ? Math.round(readNum(p, 'actors.collectibles_and_goal', 'collectibleCount', 14))
      : 10,
    collectiblePoints: readNum(p, 'actors.collectibles_and_goal', 'collectiblePoints', 50),
    requireKeyForGoal: readBool(p, 'actors.collectibles_and_goal', 'requireKeyForGoal', false),
    goalBonusPoints: readNum(p, 'actors.collectibles_and_goal', 'goalBonusPoints', 500),
    checkpointEnabled: readBool(p, 'actors.collectibles_and_goal', 'checkpointEnabled', true),
    maxMultiplier: readNum(p, 'rules.precision_landing_combo', 'maxMultiplier', 5),
    difficultyScalePerStage: readNum(
      p,
      'progression.summit_tower_campaign',
      'difficultyScalePerStage',
      1.12
    ),
    noviceReactionMs: readNum(p, 'intelligence.copilot_bot', 'noviceReactionMs', 310),
    skilledReactionMs: readNum(p, 'intelligence.copilot_bot', 'skilledReactionMs', 150),
  };
}

export class SideScrollerRuntime implements StudioWorldRuntimeInstance {
  private readonly cfg: ResolvedSideScrollerConfig;
  private readonly rng: Rng;
  private readonly rules: readonly BehaviorRuleNode[];
  private readonly plugins: readonly MechanicPlugin[];
  private readonly customPalette?: Partial<StudioScenePalette>;
  private readonly customBackdrop?: StudioWorldBackdrop;
  private readonly customWorld?: StudioWorldSpec;
  private readonly state: StudioSimulationInternalState;
  private readonly groundY: number;
  private dashTicksLeft = 0;
  private dashCooldownTicks = 0;
  private jumpHeldPrev = false;
  private dashPressedPrev = false;
  private wallTouchDir: -1 | 0 | 1 = 0;
  private recentEvents: StudioSimulationEvent[] = [];

  constructor(pkg: GamePackageV2, options?: StudioSimulationOptions) {
    const stage = Math.max(1, Math.round(options?.stage ?? 1));
    this.cfg = buildSideScrollerConfig(pkg, stage, options?.viewportWidth, options?.viewportHeight);
    this.rng = createRng(options?.seed ?? `${pkg.slug}:side:stage-${stage}`);
    this.rules = pkg.spec.behaviorRules ?? [];
    this.plugins = (pkg.spec.plugins ?? [])
      .map((ref) => getMechanicPlugin(ref.pluginId))
      .filter((p): p is MechanicPlugin => Boolean(p));
    this.customPalette = pkg.spec.assets.customPalette;
    this.customBackdrop = pkg.spec.assets.backdrop;
    this.customWorld = pkg.spec.assets.world;

    this.groundY = this.cfg.viewportHeight - this.cfg.groundHeightPx;
    const platforms: StudioPlatform[] = [];
    const groundSpans: StudioPlatform[] = [];
    const hazards: StudioHazard[] = [];
    const enemies: StudioEnemy[] = [];
    const collectibles: StudioCollectible[] = [];

    let nextId = 1;

    // 1. Build ground slabs separated by physically clearable gaps
    const airtimeSec = (2 * this.cfg.jumpVelocity) / Math.max(200, this.cfg.gravity);
    const singleJumpReachPx = this.cfg.horizontalSpeed * airtimeSec;
    const safeMaxGap = Math.max(
      48,
      Math.min(this.cfg.maxGapWidthPx, Math.floor(singleJumpReachPx * 0.6))
    );

    const spawnSafeEnd = Math.min(360, Math.round(this.cfg.stageLengthPx * 0.22));
    const goalSafeStart = Math.max(spawnSafeEnd + 200, this.cfg.stageLengthPx - 320);

    const firstGround: StudioPlatform = {
      id: nextId++,
      x: 0,
      y: this.groundY,
      width: spawnSafeEnd,
      height: this.cfg.groundHeightPx + 40,
      kind: 'ground',
      vx: 0,
    };
    platforms.push(firstGround);
    groundSpans.push(firstGround);

    let cursorX = spawnSafeEnd;
    let slabIdx = 0;
    while (cursorX < goalSafeStart) {
      const insertGap =
        this.cfg.gapFrequency > 0 &&
        (slabIdx === 0 || this.rng.next() < this.cfg.gapFrequency);
      if (insertGap) {
        const gapW = Math.round(safeMaxGap * (0.65 + 0.35 * this.rng.next()));
        if (cursorX + gapW + 180 < goalSafeStart) {
          cursorX += gapW;
        }
      }
      const slabW = Math.min(
        goalSafeStart - cursorX,
        Math.round(240 + this.rng.next() * 140)
      );
      if (slabW < 90) break;
      const slab: StudioPlatform = {
        id: nextId++,
        x: cursorX,
        y: this.groundY,
        width: slabW,
        height: this.cfg.groundHeightPx + 40,
        kind: 'ground',
        vx: 0,
      };
      platforms.push(slab);
      groundSpans.push(slab);
      cursorX += slabW;
      slabIdx += 1;
    }

    const finalGround: StudioPlatform = {
      id: nextId++,
      x: cursorX,
      y: this.groundY,
      width: Math.max(280, this.cfg.stageLengthPx - cursorX),
      height: this.cfg.groundHeightPx + 40,
      kind: 'ground',
      vx: 0,
    };
    platforms.push(finalGround);
    groundSpans.push(finalGround);

    // 2. Elevated static / moving / bouncy platforms
    const usableCorridor = Math.max(400, goalSafeStart - 280);
    const maxJumpHeight =
      (this.cfg.jumpVelocity * this.cfg.jumpVelocity) / (2 * Math.max(200, this.cfg.gravity));
    const maxStepUp = Math.min(96, Math.max(54, Math.floor(maxJumpHeight * 0.72)));

    const elevatedPlatforms: StudioPlatform[] = [];
    for (let i = 0; i < this.cfg.platformCount; i++) {
      const t = (i + 0.5) / Math.max(1, this.cfg.platformCount);
      const baseX = Math.round(280 + t * usableCorridor);
      const width = Math.round(96 + this.rng.next() * 44);
      const elev = Math.round(maxStepUp * (0.68 + 0.32 * (i % 2)));
      const y = Math.max(88, this.groundY - elev);

      const isMoving =
        this.cfg.movingPlatformRatio > 0 && this.rng.next() < this.cfg.movingPlatformRatio;
      const isBouncy = !isMoving && i % 4 === 2;
      const kind: StudioPlatform['kind'] = isMoving ? 'moving' : isBouncy ? 'bouncy' : 'static';
      const travel = isMoving ? 56 : 0;
      const minX = Math.max(200, baseX - travel);
      const maxX = Math.min(goalSafeStart - width - 30, baseX + travel);

      const plat: StudioPlatform = {
        id: nextId++,
        x: Math.max(minX, Math.min(maxX, baseX - Math.round(width / 2))),
        y,
        width,
        height: 18,
        kind,
        vx: isMoving ? (i % 2 === 0 ? 54 : -54) : 0,
        ...(isMoving ? { minX, maxX } : {}),
        ...(isBouncy ? { bounceVelocity: Math.round(this.cfg.jumpVelocity * 1.32) } : {}),
      };
      platforms.push(plat);
      elevatedPlatforms.push(plat);
    }

    // 3. Spikes placed safely in the center of wide ground slabs
    const safeSpikeSlabs = groundSpans.filter(
      (s) => s.x >= 340 && s.x + s.width <= goalSafeStart - 40 && s.width >= 230
    );
    let spikesPlaced = 0;
    for (let i = 0; i < this.cfg.hazardCount && safeSpikeSlabs.length > 0; i++) {
      const slab = safeSpikeSlabs[i % safeSpikeSlabs.length]!;
      const spikeX = Math.round(slab.x + slab.width * 0.5 - 14);
      if (hazards.some((h) => Math.abs(h.x - spikeX) < 190)) continue;
      hazards.push({
        id: nextId++,
        x: spikeX,
        y: this.groundY - 16,
        width: 28,
        height: 16,
        kind: 'spike',
      });
      spikesPlaced += 1;
      if (spikesPlaced >= this.cfg.hazardCount) break;
    }

    // 4. Midpoint Checkpoint
    let checkpoint: StudioCheckpoint | null = null;
    if (this.cfg.checkpointEnabled) {
      const midX = this.cfg.stageLengthPx * 0.5;
      const midSlab =
        groundSpans.find((s) => midX >= s.x + 24 && midX <= s.x + s.width - 24) ??
        groundSpans[Math.floor(groundSpans.length / 2)]!;
      const cpX = Math.round(midSlab.x + midSlab.width * 0.35);
      checkpoint = {
        x: cpX,
        y: this.groundY - 52,
        width: 24,
        height: 52,
        activated: false,
      };
    }

    // 5. Patrol Enemies placed away from hero spawn & spikes
    const enemyHostPlatforms: StudioPlatform[] = [
      ...groundSpans.filter((s) => s.x >= 360 && s.x + s.width <= goalSafeStart),
      ...elevatedPlatforms.filter((p) => p.kind === 'static' && p.width >= 100),
    ];
    for (let i = 0; i < this.cfg.enemyCount && enemyHostPlatforms.length > 0; i++) {
      const host = enemyHostPlatforms[(i * 2) % enemyHostPlatforms.length]!;
      const minX = host.x + 16;
      const maxX = host.x + host.width - 46;
      if (maxX - minX < 36) continue;

      let spawnX = Math.round(minX + (maxX - minX) * ((i % 2 === 0 ? 0.65 : 0.35)));
      // Keep away from spikes on the same X band
      if (
        host.kind === 'ground' &&
        hazards.some((h) => Math.abs(h.x - spawnX) < 76)
      ) {
        spawnX = Math.round(minX + 18);
        if (hazards.some((h) => Math.abs(h.x - spawnX) < 60)) continue;
      }

      enemies.push({
        id: nextId++,
        x: spawnX,
        y: host.y - 26,
        width: 30,
        height: 26,
        vx: (i % 2 === 0 ? -1 : 1) * this.cfg.patrolSpeed,
        minX,
        maxX,
        alive: true,
        spriteId: 'slime-patroller',
      });
    }

    // 6. Collectibles (and Golden Key when requireKeyForGoal is enabled)
    if (this.cfg.requireKeyForGoal) {
      const keyX = Math.round(this.cfg.stageLengthPx * 0.62);
      const keyPlat =
        groundSpans.find((s) => keyX >= s.x + 20 && keyX <= s.x + s.width - 20) ??
        groundSpans[Math.floor(groundSpans.length * 0.65)]!;
      collectibles.push({
        id: nextId++,
        x: Math.round(keyPlat.x + keyPlat.width * 0.5),
        y: this.groundY - 46,
        radius: 13,
        kind: 'key',
        points: this.cfg.collectiblePoints * 2,
        collected: false,
      });
    }

    for (let i = 0; i < this.cfg.collectibleCount; i++) {
      const plat = elevatedPlatforms[i % Math.max(1, elevatedPlatforms.length)];
      if (plat && i % 2 === 0) {
        collectibles.push({
          id: nextId++,
          x: Math.round(plat.x + plat.width * (0.3 + 0.4 * ((i % 3) / 2))),
          y: plat.y - 28,
          radius: 11,
          kind: 'gem',
          points: this.cfg.collectiblePoints,
          collected: false,
        });
      } else {
        const cx = Math.round(
          220 + ((i + 0.5) / Math.max(1, this.cfg.collectibleCount)) * (goalSafeStart - 160)
        );
        collectibles.push({
          id: nextId++,
          x: cx,
          y: this.groundY - (i % 3 === 0 ? 78 : 42),
          radius: 11,
          kind: 'gem',
          points: this.cfg.collectiblePoints,
          collected: false,
        });
      }
    }

    // 7. Goal Portal
    const goal: StudioGoalGate = {
      x: this.cfg.stageLengthPx - 130,
      y: this.groundY - 64,
      width: 44,
      height: 64,
      requiresKey: this.cfg.requireKeyForGoal,
    };

    this.state = {
      tick: 0,
      elapsedSec: 0,
      status: 'PLAYING',
      stage,
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfectLandings: 0,
      barsCleared: 0,
      summitTargetBars: collectibles.length,
      feverActive: false,
      feverRemainingTicks: 0,
      shieldCount: 0,
      viewportWidth: this.cfg.viewportWidth,
      viewportHeight: this.cfg.viewportHeight,
      cameraY: 0,
      hero: {
        x: 80,
        y: this.groundY - this.cfg.heroHeight / 2,
        vx: 0,
        vy: 0,
        width: this.cfg.heroWidth,
        height: this.cfg.heroHeight,
        state: 'idle',
        facing: 1,
        clawTimerMs: 0,
        tumbleAngleDeg: 0,
        onBarId: firstGround.id,
      },
      coyoteRemainingMs: this.cfg.coyoteMs,
      jumpBufferRemainingMs: 0,
      bars: [],
      events: [],
      cues: [],
      outOfBoundsCount: 0,
      minObservedReactionMs: 320,
      nextBarId: nextId,
      worldMode: 'side_scroll',
      cameraX: 0,
      stageLengthPx: this.cfg.stageLengthPx,
      lives: this.cfg.heroLives,
      maxLives: this.cfg.heroLives,
      invulnMs: 0,
      collectiblesCollected: 0,
      collectiblesTotal: collectibles.length,
      enemiesDefeated: 0,
      airJumpsRemaining: this.cfg.maxAirJumps,
      hasKey: !this.cfg.requireKeyForGoal,
      platforms,
      enemies,
      collectibles,
      hazards,
      checkpoint,
      goal,
    };
  }

  private emit(type: string, payload?: Record<string, number | string | boolean>): void {
    this.state.events.push({ type, tick: this.state.tick, payload });
  }

  private damageHero(knockDir: -1 | 1): void {
    if ((this.state.invulnMs ?? 0) > 0) return;

    if (this.state.shieldCount > 0) {
      this.state.shieldCount -= 1;
      this.state.invulnMs = Math.round(this.cfg.invulnMs * 0.6);
      this.state.hero.vy = -this.cfg.jumpVelocity * 0.55;
      this.state.hero.onBarId = null;
      this.emit('actor.shield_absorbed');
      return;
    }

    const nextLives = Math.max(0, (this.state.lives ?? 1) - 1);
    this.state.lives = nextLives;
    this.state.combo = 0;
    this.state.invulnMs = this.cfg.invulnMs;
    this.state.hero.vx = knockDir * 160;
    this.state.hero.vy = -Math.round(this.cfg.jumpVelocity * 0.52);
    this.state.hero.onBarId = null;
    this.state.hero.state = 'hurt';
    this.emit('actor.hero_damaged', { livesRemaining: nextLives });

    if (nextLives <= 0) {
      this.state.status = 'LOST';
    }
  }

  public step(input: StudioSimulationInput = {}, dt = SIM_DT): StudioSimulationSnapshot {
    if (this.state.status !== 'PLAYING') {
      return this.getSnapshot();
    }

    this.state.tick += 1;
    this.state.elapsedSec = Number((this.state.tick * dt).toFixed(4));
    this.state.events = [];
    this.state.cues = [];

    for (const plugin of this.plugins) {
      plugin.onBeforeStep?.(this.state, dt);
    }

    const dtMs = dt * 1000;
    const hero = this.state.hero;
    const platforms = this.state.platforms ?? [];
    const enemies = this.state.enemies ?? [];
    const collectibles = this.state.collectibles ?? [];
    const hazards = this.state.hazards ?? [];

    if ((this.state.invulnMs ?? 0) > 0) {
      this.state.invulnMs = Math.max(0, (this.state.invulnMs ?? 0) - dtMs);
    }
    if (this.state.feverRemainingTicks > 0) {
      this.state.feverRemainingTicks -= 1;
      this.state.feverActive = this.state.feverRemainingTicks > 0;
    }
    if (this.dashCooldownTicks > 0) this.dashCooldownTicks -= 1;

    // 1. Move moving platforms
    for (const plat of platforms) {
      if (plat.kind !== 'moving' || plat.vx === 0) continue;
      plat.x += plat.vx * dt;
      if (plat.minX !== undefined && plat.x <= plat.minX) {
        plat.x = plat.minX;
        plat.vx = Math.abs(plat.vx);
      } else if (plat.maxX !== undefined && plat.x >= plat.maxX) {
        plat.x = plat.maxX;
        plat.vx = -Math.abs(plat.vx);
      }
      if (hero.onBarId === plat.id) {
        hero.x += plat.vx * dt;
      }
    }

    // 2. Move patrol enemies
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      enemy.x += enemy.vx * dt;
      if (enemy.x <= enemy.minX) {
        enemy.x = enemy.minX;
        enemy.vx = Math.abs(enemy.vx);
      } else if (enemy.x >= enemy.maxX) {
        enemy.x = enemy.maxX;
        enemy.vx = -Math.abs(enemy.vx);
      }
    }

    // 3. Input edge triggers (supports both tap-per-tick and held boolean)
    const jumpHeldNow = Boolean(input.jumpPressed || input.jumpHeld);
    const jumpTriggered = Boolean(input.jumpPressed && !this.jumpHeldPrev);
    this.jumpHeldPrev = Boolean(input.jumpHeld && jumpHeldNow);

    if (jumpTriggered || (input.jumpPressed && !input.jumpHeld)) {
      this.state.jumpBufferRemainingMs = this.cfg.jumpBufferMs;
    } else {
      this.state.jumpBufferRemainingMs = Math.max(0, this.state.jumpBufferRemainingMs - dtMs);
    }

    const dashTriggered = Boolean(input.dashPressed && !this.dashPressedPrev);
    this.dashPressedPrev = Boolean(input.dashPressed);
    if (
      dashTriggered &&
      this.cfg.allowDash &&
      this.dashCooldownTicks <= 0 &&
      this.dashTicksLeft <= 0
    ) {
      this.dashTicksLeft = 9;
      this.dashCooldownTicks = 32;
      this.emit('controls.dash_requested');
    }

    // Grounded check & coyote reset
    const standingPlat =
      hero.onBarId !== null ? platforms.find((p) => p.id === hero.onBarId) : undefined;
    if (standingPlat) {
      const overlapStanding =
        hero.x + hero.width * 0.36 >= standingPlat.x &&
        hero.x - hero.width * 0.36 <= standingPlat.x + standingPlat.width;
      if (overlapStanding) {
        this.state.coyoteRemainingMs = this.cfg.coyoteMs;
        this.state.airJumpsRemaining = this.cfg.maxAirJumps;
      } else {
        hero.onBarId = null;
        this.state.coyoteRemainingMs = Math.max(0, this.state.coyoteRemainingMs - dtMs);
      }
    } else {
      this.state.coyoteRemainingMs = Math.max(0, this.state.coyoteRemainingMs - dtMs);
    }

    // 4. Jump execution: Ground/Coyote -> Wall Jump -> Air Double Jump
    if (this.state.jumpBufferRemainingMs > 0) {
      if (this.state.coyoteRemainingMs > 0) {
        hero.vy = -this.cfg.jumpVelocity;
        hero.onBarId = null;
        hero.state = 'jump';
        this.state.coyoteRemainingMs = 0;
        this.state.jumpBufferRemainingMs = 0;
        this.emit('controls.jump_requested');
      } else if (this.cfg.allowWallJump && this.wallTouchDir !== 0) {
        hero.vy = -this.cfg.jumpVelocity * 0.92;
        hero.vx = -this.wallTouchDir * this.cfg.horizontalSpeed * 0.85;
        hero.facing = this.wallTouchDir > 0 ? -1 : 1;
        hero.state = 'jump';
        this.state.jumpBufferRemainingMs = 0;
        this.wallTouchDir = 0;
        this.emit('controls.wall_jump_requested');
      } else if ((this.state.airJumpsRemaining ?? 0) > 0) {
        this.state.airJumpsRemaining = Math.max(0, (this.state.airJumpsRemaining ?? 1) - 1);
        hero.vy = -this.cfg.jumpVelocity * 0.9;
        hero.onBarId = null;
        hero.state = 'jump';
        this.state.jumpBufferRemainingMs = 0;
        this.emit('controls.air_jump_requested');
      }
    }

    // 5. Horizontal steering & dash
    const nudge =
      typeof input.nudgeX === 'number' && Number.isFinite(input.nudgeX)
        ? Math.max(-1, Math.min(1, input.nudgeX))
        : 0;

    if (this.dashTicksLeft > 0) {
      this.dashTicksLeft -= 1;
      hero.vx = hero.facing * this.cfg.dashSpeedPx;
      hero.vy = Math.min(hero.vy, 20);
      hero.state = 'dash';
    } else {
      const targetVx = nudge * this.cfg.horizontalSpeed;
      hero.vx = hero.vx * 0.25 + targetVx * 0.75;
      if (Math.abs(hero.vx) < 4 && nudge === 0) hero.vx = 0;
      if (nudge !== 0) hero.facing = nudge > 0 ? 1 : -1;
    }

    // 6. Vertical gravity & fast-drop
    const prevBottom = hero.y + hero.height / 2;
    if (hero.onBarId === null && this.dashTicksLeft <= 0) {
      if (input.fastDropPressed && hero.vy > -120) {
        hero.vy = Math.max(hero.vy, 720);
      }
      const grav =
        this.wallTouchDir !== 0 && hero.vy > 0 ? this.cfg.gravity * 0.45 : this.cfg.gravity;
      hero.vy = Math.min(
        this.wallTouchDir !== 0 ? 160 : this.cfg.maxFallSpeed,
        hero.vy + grav * dt
      );
    }

    hero.x += hero.vx * dt;
    hero.y += hero.vy * dt;

    // Horizontal stage clamping (0 .. stageLengthPx)
    const halfW = hero.width / 2;
    const minStageX = halfW + 8;
    const maxStageX = this.cfg.stageLengthPx - halfW - 8;
    if (hero.x < minStageX) {
      hero.x = minStageX;
      hero.vx = Math.max(0, hero.vx);
    } else if (hero.x > maxStageX) {
      hero.x = maxStageX;
      hero.vx = Math.min(0, hero.vx);
    }
    if (hero.x - halfW < 0 || hero.x + halfW > this.cfg.stageLengthPx) {
      this.state.outOfBoundsCount += 1;
    }

    // 7. Platform landings & wall slide detection
    const currBottom = hero.y + hero.height / 2;
    const currTop = hero.y - hero.height / 2;
    const heroLeft = hero.x - hero.width * 0.36;
    const heroRight = hero.x + hero.width * 0.36;
    this.wallTouchDir = 0;

    for (const plat of platforms) {
      if (plat.collapsed) continue;
      const platLeft = plat.x;
      const platRight = plat.x + plat.width;
      const platTop = plat.y;
      const platBottom = plat.y + plat.height;

      const overlapX = heroRight > platLeft && heroLeft < platRight;
      if (overlapX && hero.vy >= 0 && prevBottom <= platTop + 12 && currBottom >= platTop) {
        if (plat.kind === 'bouncy') {
          hero.y = platTop - hero.height / 2;
          hero.vy = -(plat.bounceVelocity ?? this.cfg.jumpVelocity * 1.32);
          hero.onBarId = null;
          hero.state = 'jump';
          this.state.airJumpsRemaining = this.cfg.maxAirJumps;
          this.emit('controls.jump_requested');
        } else {
          hero.y = platTop - hero.height / 2;
          hero.vy = 0;
          hero.onBarId = plat.id;
          this.state.airJumpsRemaining = this.cfg.maxAirJumps;
        }
        break;
      }

      // Wall slide against tall static/ground sides while falling
      if (
        this.cfg.allowWallJump &&
        hero.onBarId === null &&
        plat.height >= 24 &&
        currBottom > platTop + 8 &&
        currTop < platBottom - 6
      ) {
        if (heroRight >= platLeft - 2 && heroLeft < platLeft && nudge > 0) {
          hero.x = platLeft - hero.width * 0.36;
          this.wallTouchDir = 1;
        } else if (heroLeft <= platRight + 2 && heroRight > platRight && nudge < 0) {
        hero.x = platRight + hero.width * 0.36;
          this.wallTouchDir = -1;
        }
      }
    }

    // Resolve hero visual state
    if ((this.state.invulnMs ?? 0) > this.cfg.invulnMs - 260) {
      hero.state = 'hurt';
    } else if (this.dashTicksLeft > 0) {
      hero.state = 'dash';
    } else if (this.wallTouchDir !== 0 && hero.vy > 0) {
      hero.state = 'wall_slide';
    } else if (hero.onBarId !== null) {
      hero.state = Math.abs(hero.vx) > 20 ? 'run' : 'idle';
    } else if (hero.vy < 0) {
      hero.state = 'jump';
    } else {
      hero.state = 'fall';
    }

    // 8. Enemy collisions (top stomp vs side damage)
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const eLeft = enemy.x;
      const eRight = enemy.x + enemy.width;
      const eTop = enemy.y;
      const eBottom = enemy.y + enemy.height;

      const hitX = hero.x + halfW * 0.72 > eLeft && hero.x - halfW * 0.72 < eRight;
      const hitY = hero.y + hero.height * 0.48 > eTop && currTop < eBottom;
      if (!hitX || !hitY) continue;

      const isTopStomp =
        this.cfg.stompable &&
        hero.vy > 0 &&
        prevBottom <= eTop + enemy.height * 0.62;
      if (isTopStomp) {
        enemy.alive = false;
        hero.vy = -this.cfg.stompBounceVelocity;
        hero.onBarId = null;
        hero.state = 'jump';
        this.state.airJumpsRemaining = this.cfg.maxAirJumps;
        this.state.enemiesDefeated = (this.state.enemiesDefeated ?? 0) + 1;
        this.state.combo = Math.min(this.cfg.maxMultiplier, this.state.combo + 1);
        this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        const pts = this.cfg.stompPoints * Math.max(1, this.state.combo);
        this.state.score += pts;
        this.emit('actor.enemy_stomped', { enemyId: enemy.id, points: pts, combo: this.state.combo });
      } else {
        this.damageHero(hero.x < enemy.x + enemy.width / 2 ? -1 : 1);
      }
    }

    // 9. Hazard spikes
    for (const haz of hazards) {
      const hitX = hero.x + halfW * 0.55 > haz.x + 3 && hero.x - halfW * 0.55 < haz.x + haz.width - 3;
      const hitY = hero.y + hero.height * 0.45 > haz.y + 4 && currTop < haz.y + haz.height;
      if (hitX && hitY) {
        this.damageHero(hero.facing >= 0 ? -1 : 1);
        break;
      }
    }

    // 10. Collectibles & Key
    for (const item of collectibles) {
      if (item.collected) continue;
      const dx = hero.x - item.x;
      const dy = hero.y - item.y;
      const grabR = item.radius + hero.width * 0.48;
      if (dx * dx + dy * dy <= grabR * grabR) {
        item.collected = true;
        this.state.collectiblesCollected = (this.state.collectiblesCollected ?? 0) + 1;
        this.state.barsCleared = this.state.collectiblesCollected;
        this.state.score += item.points;
        if (item.kind === 'key') {
          this.state.hasKey = true;
          this.emit('actor.key_picked', { points: item.points });
        } else {
          this.emit('actor.collectible_picked', { points: item.points });
        }
      }
    }

    // 11. Checkpoint
    const cp = this.state.checkpoint;
    if (cp && !cp.activated) {
      if (
        Math.abs(hero.x - (cp.x + cp.width / 2)) < hero.width * 0.7 &&
        Math.abs(hero.y - (cp.y + cp.height / 2)) < hero.height + 24
      ) {
        cp.activated = true;
        this.emit('world.checkpoint_reached');
      }
    }

    // 12. Goal Gate
    const goal = this.state.goal;
    if (goal) {
      const touchGoal =
        hero.x + halfW > goal.x &&
        hero.x - halfW < goal.x + goal.width &&
        hero.y + hero.height / 2 > goal.y &&
        hero.y - hero.height / 2 < goal.y + goal.height;
      if (touchGoal && (!goal.requiresKey || this.state.hasKey)) {
        this.state.score += this.cfg.goalBonusPoints;
        this.state.status = 'WON';
        hero.state = 'celebrate';
        this.emit('world.goal_reached', { bonus: this.cfg.goalBonusPoints });
      }
    }

    // 13. Pit Fall -> Respawn at Checkpoint/Start or Lose on final life
    if (hero.y - hero.height / 2 > this.cfg.viewportHeight + 60) {
      const nextLives = Math.max(0, (this.state.lives ?? 1) - 1);
      this.state.lives = nextLives;
      this.state.combo = 0;
      if (nextLives <= 0) {
        this.state.status = 'LOST';
        this.emit('actor.fell_out');
      } else {
        const respawnX = cp?.activated ? cp.x : 80;
        hero.x = respawnX;
        hero.y = this.groundY - hero.height / 2 - 4;
        hero.vx = 0;
        hero.vy = 0;
        hero.onBarId = null;
        this.state.invulnMs = this.cfg.invulnMs;
        this.emit('world.pit_respawn', { livesRemaining: nextLives });
      }
    }

    // 14. Horizontal Camera Follow
    const maxCamX = Math.max(0, this.cfg.stageLengthPx - this.cfg.viewportWidth);
    const targetCamX = Math.max(
      0,
      Math.min(maxCamX, hero.x - this.cfg.viewportWidth * this.cfg.cameraLeadX)
    );
    const prevCamX = this.state.cameraX ?? 0;
    this.state.cameraX = Number((prevCamX + (targetCamX - prevCamX) * 0.2).toFixed(2));

    // 15. Evaluate Level-2 Behavior Rules
    if (this.rules.length > 0 && this.state.events.length > 0) {
      const effects = evaluateBehaviorRules(
        this.state.events,
        {
          score: this.state.score,
          combo: this.state.combo,
          barsCleared: this.state.barsCleared,
          stage: this.state.stage,
          shieldCount: this.state.shieldCount,
        },
        this.rules
      );
      for (const eff of effects) {
        if (eff.type === 'add_score') {
          this.state.score += Math.max(0, Math.round(Number(eff.params.points) || 0));
        } else if (eff.type === 'increment_combo') {
          this.state.combo = Math.min(this.cfg.maxMultiplier, this.state.combo + 1);
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        } else if (eff.type === 'reset_combo') {
          this.state.combo = 0;
        } else if (eff.type === 'emit_cue') {
          this.state.cues.push(String(eff.params.cue || 'cue'));
        } else if (eff.type === 'grant_shield') {
          this.state.shieldCount += Math.max(1, Math.round(Number(eff.params.count) || 1));
        } else if (eff.type === 'trigger_fever') {
          this.state.feverActive = true;
          this.state.feverRemainingTicks = Math.max(60, Math.round(Number(eff.params.ticks) || 180));
        }
      }
    }

    for (const plugin of this.plugins) {
      plugin.onAfterStep?.(this.state, dt);
    }

    if (this.state.events.length > 0) {
      this.recentEvents = [...this.recentEvents, ...this.state.events].slice(-24);
    }

    return this.getSnapshot();
  }

  public getReplayHash(): string {
    const raw = [
      this.state.tick,
      this.state.status,
      this.state.score,
      this.state.collectiblesCollected ?? 0,
      this.state.enemiesDefeated ?? 0,
      Math.round(this.state.hero.x * 10),
      Math.round(this.state.hero.y * 10),
    ].join(':');
    return hashSeed(raw).toString(16).padStart(8, '0');
  }

  public getSnapshot(): StudioSimulationSnapshot {
    const snap: StudioSimulationSnapshot = {
      tick: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      stage: this.state.stage,
      score: this.state.score,
      combo: this.state.combo,
      maxCombo: this.state.maxCombo,
      perfectLandings: this.state.perfectLandings,
      barsCleared: this.state.barsCleared,
      summitTargetBars: this.state.summitTargetBars,
      feverActive: this.state.feverActive,
      shieldCount: this.state.shieldCount,
      viewportWidth: this.state.viewportWidth,
      viewportHeight: this.state.viewportHeight,
      cameraY: this.state.cameraY,
      hero: { ...this.state.hero },
      bars: [],
      recentEvents: this.recentEvents,
      cues: [...this.state.cues],
      worldMode: 'side_scroll',
      driverId: 'side_scroll',
      controlProfile: 'side_platformer',
      cameraX: this.state.cameraX ?? 0,
      stageLengthPx: this.state.stageLengthPx ?? this.cfg.stageLengthPx,
      lives: this.state.lives ?? 3,
      maxLives: this.state.maxLives ?? 3,
      invulnMs: Math.round(this.state.invulnMs ?? 0),
      collectiblesCollected: this.state.collectiblesCollected ?? 0,
      collectiblesTotal: this.state.collectiblesTotal ?? 0,
      enemiesDefeated: this.state.enemiesDefeated ?? 0,
      airJumpsRemaining: this.state.airJumpsRemaining ?? 0,
      hasKey: Boolean(this.state.hasKey),
      platforms: (this.state.platforms ?? []).map((p) => ({ ...p })),
      enemies: (this.state.enemies ?? []).map((e) => ({ ...e })),
      collectibles: (this.state.collectibles ?? []).map((c) => ({ ...c })),
      hazards: (this.state.hazards ?? []).map((h) => ({ ...h })),
      checkpoint: this.state.checkpoint ? { ...this.state.checkpoint } : null,
      goal: this.state.goal ? { ...this.state.goal } : null,
    };
    snap.scene = buildSideScrollerSceneIR(
      snap,
      this.customPalette,
      this.customBackdrop,
      this.customWorld
    );
    return snap;
  }

  public getCoPilotInput(skillTier: 'novice' | 'skilled' = 'skilled'): StudioSimulationInput {
    return computeSideScrollerBotInput(this.getSnapshot(), skillTier);
  }

  public runHeadlessBot(
    durationSec = 60,
    skillTier: 'novice' | 'skilled' = 'skilled'
  ): StudioHeadlessBotResult {
    const totalTicks = Math.max(60, Math.round(durationSec / SIM_DT));
    let nanDetected = false;

    for (let t = 0; t < totalTicks && this.state.status === 'PLAYING'; t++) {
      const snap = this.getSnapshot();
      const input = computeSideScrollerBotInput(snap, skillTier);
      this.step(input, SIM_DT);

      if (
        !Number.isFinite(this.state.hero.x) ||
        !Number.isFinite(this.state.hero.y) ||
        !Number.isFinite(this.state.score)
      ) {
        nanDetected = true;
        break;
      }
    }

    const failureReasons: string[] = [];
    if (nanDetected) failureReasons.push('NaN detected in side-scroller simulation state.');
    if (this.state.outOfBoundsCount > 0) {
      failureReasons.push(`Hero left stage bounds ${this.state.outOfBoundsCount} times.`);
    }

    return {
      ticks: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      score: this.state.score,
      barsCleared: this.state.barsCleared,
      maxCombo: this.state.maxCombo,
      perfectLandings: this.state.perfectLandings,
      minObservedReactionMs: this.state.minObservedReactionMs,
      outOfBoundsCount: this.state.outOfBoundsCount,
      nanDetected,
      replayHash: this.getReplayHash(),
      failureReasons,
      worldMode: 'side_scroll',
      distanceReachedPx: Math.round(this.state.hero.x),
      collectiblesCollected: this.state.collectiblesCollected ?? 0,
      enemiesDefeated: this.state.enemiesDefeated ?? 0,
      goalReached: this.state.status === 'WON',
    };
  }
}

/**
 * Shared CoPilot Bot for both headless certification and live Studio Preview.
 */
export function computeSideScrollerBotInput(
  snapshot: StudioSimulationSnapshot,
  skillTier: 'novice' | 'skilled' = 'skilled'
): StudioSimulationInput {
  const hero = snapshot.hero;
  const platforms = snapshot.platforms ?? [];
  const hazards = snapshot.hazards ?? [];
  const enemies = snapshot.enemies ?? [];
  const collectibles = snapshot.collectibles ?? [];
  const lookAhead = skillTier === 'skilled' ? 56 : 36;
  const grounded = hero.onBarId !== null;

  let jumpPressed = false;
  let nudgeX = 1;

  // Seek key first if goal is locked
  const uncollectedKey = !snapshot.hasKey
    ? collectibles.find((c) => !c.collected && c.kind === 'key')
    : undefined;
  const targetX = uncollectedKey ? uncollectedKey.x : snapshot.goal?.x ?? hero.x + 200;
  if (targetX < hero.x - 16) {
    nudgeX = -1;
  }

  // 1. Edge / pit jump before walking off ground slab
  if (grounded) {
    const standing = platforms.find((p) => p.id === hero.onBarId);
    if (standing) {
      const nearRightEdge =
        nudgeX > 0 && hero.x + hero.width * 0.4 >= standing.x + standing.width - lookAhead * 0.45;
      const nearLeftEdge =
        nudgeX < 0 && hero.x - hero.width * 0.4 <= standing.x + lookAhead * 0.45;
      if (nearRightEdge || nearLeftEdge) {
        jumpPressed = true;
      }
    }
  }

  // 2. Proactive jump over spikes and ground-level enemies
  const dangerAhead = hazards.some(
    (h) =>
      (nudgeX > 0 ? h.x - hero.x > 6 && h.x - hero.x < lookAhead : hero.x - (h.x + h.width) > 6 && hero.x - (h.x + h.width) < lookAhead) &&
      Math.abs(h.y - (hero.y + hero.height / 2)) < 48
  );
  const enemyAhead = enemies.some(
    (e) =>
      e.alive &&
      (nudgeX > 0 ? e.x - hero.x > 4 && e.x - hero.x < lookAhead + 12 : hero.x - (e.x + e.width) > 4 && hero.x - (e.x + e.width) < lookAhead + 12) &&
      Math.abs(e.y + e.height / 2 - hero.y) < 42
  );

  if (grounded && (dangerAhead || enemyAhead)) {
    if (skillTier === 'skilled' || snapshot.tick % 3 !== 0) {
      jumpPressed = true;
    }
  }

  // 3. Collect high key or elevated gem nearby
  if (
    grounded &&
    uncollectedKey &&
    Math.abs(uncollectedKey.x - hero.x) < 44 &&
    uncollectedKey.y < hero.y - 14
  ) {
    jumpPressed = true;
  }

  // 4. Midair safety double-jump if descending over a gap or directly onto a spike
  if (!grounded && hero.vy > 35 && (snapshot.airJumpsRemaining ?? 0) > 0) {
    const groundLevel = snapshot.viewportHeight - 96;
    const probeX = hero.x + nudgeX * 14;
    const solidBelow = platforms.some(
      (p) => !p.collapsed && probeX >= p.x + 4 && probeX <= p.x + p.width - 4 && p.y >= hero.y
    );
    const overSpike = hazards.some(
      (h) => Math.abs(probeX - (h.x + h.width / 2)) < 26 && hero.y + hero.height / 2 > h.y - 36
    );
    if ((!solidBelow && hero.y + hero.height / 2 > groundLevel) || overSpike) {
      jumpPressed = true;
    }
  }

  return { jumpPressed, nudgeX };
}
