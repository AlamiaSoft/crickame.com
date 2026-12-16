import { createRng, hashSeed, type Rng } from '../prng';
import { evaluateBehaviorRules } from './behavior-rules';
import { validateCapabilityGraph } from './capability-registry';
import { GridPathPuzzleRuntime } from './grid-puzzle-sim';
import { getMechanicPlugin } from './plugin-registry';
import { SideScrollerRuntime } from './side-scroller-sim';
import type {
  BehaviorRuleNode,
  GamePackageV2,
  MechanicPlugin,
  StudioHeadlessBotResult,
  StudioSimulationEvent,
  StudioSimulationInput,
  StudioSimulationInternalState,
  StudioSimulationSnapshot,
  StudioSlidingBar,
} from './types';

export const FIXED_DT = 1 / 60;

interface ResolvedSimConfig {
  viewportWidth: number;
  viewportHeight: number;
  clampMarginPx: number;
  floorSpacingPx: number;
  lookAheadRatio: number;
  gravity: number;
  jumpVelocity: number;
  maxFallSpeed: number;
  horizontalSpeed: number;
  coyoteMs: number;
  jumpBufferMs: number;
  fastDropVelocity: number;
  allowHorizontalNudge: boolean;
  heroWidth: number;
  heroHeight: number;
  hasSlidingBars: boolean;
  alternateSides: boolean;
  baseBarWidth: number;
  minBarWidth: number;
  baseBarSpeed: number;
  maxBarSpeed: number;
  speedStepPerFloor: number;
  barHeight: number;
  minReactionWindowMs: number;
  rideFraction: number;
  sideDragImpulse: number;
  tumbleSpinDegPerSec: number;
  edgeClawSaveWindowMs: number;
  edgeClawMarginPx: number;
  centerZoneRatio: number;
  baseLandingPoints: number;
  perfectBonusPoints: number;
  maxMultiplier: number;
  feverThreshold: number;
  summitBars: number;
  stageBonusPoints: number;
  endlessAfterSummit: boolean;
  difficultyScalePerStage: number;
  noviceReactionMs: number;
  skilledReactionMs: number;
  autoJumpLeadPx: number;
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

function buildConfig(
  pkg: GamePackageV2,
  stage: number,
  overrideWidth?: number,
  overrideHeight?: number
): ResolvedSimConfig {
  const graph = validateCapabilityGraph(pkg.spec.capabilities);
  const p = graph.resolvedParams;
  const worldKey = p['world.vertical_climb_camera']
    ? 'world.vertical_climb_camera'
    : 'world.arena_bounds';
  const stageScale = Math.pow(
    readNum(p, 'progression.summit_tower_campaign', 'difficultyScalePerStage', 1.12),
    Math.max(0, stage - 1)
  );

  return {
    viewportWidth: overrideWidth ?? readNum(p, worldKey, 'viewportWidth', 390),
    viewportHeight: overrideHeight ?? readNum(p, worldKey, 'viewportHeight', 720),
    clampMarginPx: readNum(p, worldKey, 'clampMarginPx', 16),
    floorSpacingPx: readNum(p, 'world.vertical_climb_camera', 'floorSpacingPx', 24),
    lookAheadRatio: readNum(p, 'world.vertical_climb_camera', 'lookAheadRatio', 0.34),
    gravity: readNum(p, 'physics.platformer_2d', 'gravity', 1650),
    jumpVelocity: readNum(p, 'physics.platformer_2d', 'jumpVelocity', 520),
    maxFallSpeed: readNum(p, 'physics.platformer_2d', 'maxFallSpeed', 920),
    horizontalSpeed: readNum(p, 'physics.platformer_2d', 'horizontalSpeed', 220),
    coyoteMs: readNum(p, 'controls.tap_jump_fast_drop', 'coyoteMs', 110),
    jumpBufferMs: readNum(p, 'controls.tap_jump_fast_drop', 'jumpBufferMs', 120),
    fastDropVelocity: readNum(p, 'controls.tap_jump_fast_drop', 'fastDropVelocity', 860),
    allowHorizontalNudge: readBool(p, 'controls.tap_jump_fast_drop', 'allowHorizontalNudge', true),
    heroWidth: readNum(p, 'actors.sprite_sheet_hero', 'widthPx', 44),
    heroHeight: readNum(p, 'actors.sprite_sheet_hero', 'heightPx', 44),
    hasSlidingBars: Boolean(p['behaviors.sliding_bar_spawner']),
    alternateSides: readBool(p, 'behaviors.sliding_bar_spawner', 'alternateSides', true),
    baseBarWidth: readNum(p, 'behaviors.sliding_bar_spawner', 'baseBarWidth', 164),
    minBarWidth: readNum(p, 'behaviors.sliding_bar_spawner', 'minBarWidth', 86),
    baseBarSpeed: readNum(p, 'behaviors.sliding_bar_spawner', 'baseSpeed', 130) * stageScale,
    maxBarSpeed: readNum(p, 'behaviors.sliding_bar_spawner', 'maxSpeed', 300) * stageScale,
    speedStepPerFloor: readNum(p, 'behaviors.sliding_bar_spawner', 'speedStepPerFloor', 9),
    barHeight: readNum(p, 'behaviors.sliding_bar_spawner', 'barHeight', 20),
    minReactionWindowMs: readNum(p, 'behaviors.sliding_bar_spawner', 'minReactionWindowMs', 280),
    rideFraction: readNum(p, 'behaviors.platform_carry_and_knockoff', 'rideFraction', 0.75),
    sideDragImpulse: readNum(p, 'behaviors.platform_carry_and_knockoff', 'sideDragImpulse', 240),
    tumbleSpinDegPerSec: readNum(p, 'behaviors.platform_carry_and_knockoff', 'tumbleSpinDegPerSec', 540),
    edgeClawSaveWindowMs: readNum(p, 'behaviors.platform_carry_and_knockoff', 'edgeClawSaveWindowMs', 180),
    edgeClawMarginPx: readNum(p, 'behaviors.platform_carry_and_knockoff', 'edgeClawMarginPx', 14),
    centerZoneRatio: readNum(p, 'rules.precision_landing_combo', 'centerZoneRatio', 0.28),
    baseLandingPoints: readNum(p, 'rules.precision_landing_combo', 'baseLandingPoints', 100),
    perfectBonusPoints: readNum(p, 'rules.precision_landing_combo', 'perfectBonusPoints', 150),
    maxMultiplier: readNum(p, 'rules.precision_landing_combo', 'maxMultiplier', 5),
    feverThreshold: readNum(p, 'rules.precision_landing_combo', 'feverThreshold', 4),
    summitBars: Math.max(
      1,
      Math.round(readNum(p, 'progression.summit_tower_campaign', 'summitBars', 12))
    ),
    stageBonusPoints: readNum(p, 'progression.summit_tower_campaign', 'stageBonusPoints', 500),
    endlessAfterSummit: readBool(p, 'progression.summit_tower_campaign', 'endlessAfterSummit', false),
    difficultyScalePerStage: readNum(
      p,
      'progression.summit_tower_campaign',
      'difficultyScalePerStage',
      1.12
    ),
    noviceReactionMs: readNum(p, 'intelligence.copilot_bot', 'noviceReactionMs', 310),
    skilledReactionMs: readNum(p, 'intelligence.copilot_bot', 'skilledReactionMs', 150),
    autoJumpLeadPx: readNum(p, 'intelligence.copilot_bot', 'autoJumpLeadPx', 26),
  };
}

export class StudioSimulation {
  private readonly cfg: ResolvedSimConfig;
  private readonly rng: Rng;
  private readonly rules: readonly BehaviorRuleNode[];
  private readonly plugins: readonly MechanicPlugin[];
  private readonly state: StudioSimulationInternalState;
  private readonly sideScroller: SideScrollerRuntime | null = null;
  private readonly gridPuzzle: GridPathPuzzleRuntime | null = null;
  private recentEvents: StudioSimulationEvent[] = [];

  constructor(
    pkg: GamePackageV2,
    options?: {
      seed?: string;
      stage?: number;
      viewportWidth?: number;
      viewportHeight?: number;
    }
  ) {
    const graphCheck = validateCapabilityGraph(pkg.spec.capabilities);
    if (graphCheck.resolvedParams['world.grid_path_board']) {
      this.gridPuzzle = new GridPathPuzzleRuntime(pkg, options);
    } else if (graphCheck.resolvedParams['world.side_scroll_tilemap']) {
      this.sideScroller = new SideScrollerRuntime(pkg, options);
    }

    const stage = Math.max(1, Math.round(options?.stage ?? 1));
    this.cfg = buildConfig(pkg, stage, options?.viewportWidth, options?.viewportHeight);
    this.rng = createRng(options?.seed ?? `${pkg.slug}:stage-${stage}`);
    this.rules = pkg.spec.behaviorRules ?? [];
    this.plugins = (pkg.spec.plugins ?? [])
      .map((ref) => getMechanicPlugin(ref.pluginId))
      .filter((p): p is MechanicPlugin => Boolean(p));

    const groundY = this.cfg.viewportHeight - 110;
    const baseFloor: StudioSlidingBar = {
      id: 1,
      floorIndex: 0,
      x: this.cfg.clampMarginPx,
      y: groundY,
      width: Math.max(120, this.cfg.viewportWidth - this.cfg.clampMarginPx * 2),
      height: 24,
      vx: 0,
      direction: 1,
      landed: true,
      perfectZoneWidth: 0,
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
      summitTargetBars: this.cfg.summitBars,
      feverActive: false,
      feverRemainingTicks: 0,
      shieldCount: 0,
      viewportWidth: this.cfg.viewportWidth,
      viewportHeight: this.cfg.viewportHeight,
      cameraY: 0,
      hero: {
        x: this.cfg.viewportWidth / 2,
        y: groundY - this.cfg.heroHeight / 2,
        vx: 0,
        vy: 0,
        width: this.cfg.heroWidth,
        height: this.cfg.heroHeight,
        state: 'idle',
        facing: 1,
        clawTimerMs: 0,
        tumbleAngleDeg: 0,
        onBarId: baseFloor.id,
      },
      coyoteRemainingMs: this.cfg.coyoteMs,
      jumpBufferRemainingMs: 0,
      bars: [baseFloor],
      events: [],
      cues: [],
      outOfBoundsCount: 0,
      minObservedReactionMs: Number.POSITIVE_INFINITY,
      nextBarId: 2,
    };

    if (this.cfg.hasSlidingBars) {
      this.spawnBarForFloor(1);
    }
  }

  private floorY(floorIndex: number): number {
    const baseGround = this.cfg.viewportHeight - 110;
    return baseGround - floorIndex * this.cfg.floorSpacingPx;
  }

  private spawnBarForFloor(floorIndex: number): void {
    const progress = Math.min(1, floorIndex / Math.max(1, this.cfg.summitBars));
    const width = Math.max(
      this.cfg.minBarWidth,
      Math.round(this.cfg.baseBarWidth - progress * (this.cfg.baseBarWidth - this.cfg.minBarWidth) * 0.75)
    );
    const unclampedSpeed = Math.min(
      this.cfg.maxBarSpeed,
      this.cfg.baseBarSpeed + (floorIndex - 1) * this.cfg.speedStepPerFloor
    );

    // Guarantee reaction window before reaching playfield center
    const centerDistPx = Math.max(90, this.cfg.viewportWidth / 2 - this.cfg.clampMarginPx);
    const maxSafeSpeed = (centerDistPx / Math.max(120, this.cfg.minReactionWindowMs)) * 1000;
    const speed = Math.min(unclampedSpeed, maxSafeSpeed);

    const direction: -1 | 1 = this.cfg.alternateSides
      ? floorIndex % 2 === 1
        ? 1
        : -1
      : this.rng.next() < 0.5
        ? 1
        : -1;

    const startX =
      direction === 1
        ? -Math.round(width * 0.45)
        : Math.round(this.cfg.viewportWidth - width * 0.55);

    const bar: StudioSlidingBar = {
      id: this.state.nextBarId++,
      floorIndex,
      x: startX,
      y: this.floorY(floorIndex),
      width,
      height: this.cfg.barHeight,
      vx: speed * direction,
      direction,
      landed: false,
      perfectZoneWidth: Math.round(width * this.cfg.centerZoneRatio),
    };

    const observedMs = Math.round((centerDistPx / Math.max(1, speed)) * 1000);
    if (observedMs < this.state.minObservedReactionMs) {
      this.state.minObservedReactionMs = observedMs;
    }

    this.state.bars.push(bar);
    this.emit('behavior.bar_spawned', { floorIndex, speed, width });

    // Trim old off-screen landed floors to keep snapshot light
    if (this.state.bars.length > 8) {
      this.state.bars = this.state.bars.slice(-8);
    }
  }

  private emit(type: string, payload?: Record<string, number | string | boolean>): void {
    this.state.events.push({ type, tick: this.state.tick, payload });
  }

  private clampHeroHorizontally(): void {
    const halfW = this.state.hero.width / 2;
    const minX = this.cfg.clampMarginPx + halfW;
    const maxX = this.cfg.viewportWidth - this.cfg.clampMarginPx - halfW;
    if (this.state.hero.x < minX) {
      this.state.hero.x = minX;
    } else if (this.state.hero.x > maxX) {
      this.state.hero.x = maxX;
    }

    if (
      this.state.hero.x - halfW < 0 ||
      this.state.hero.x + halfW > this.state.viewportWidth
    ) {
      this.state.outOfBoundsCount += 1;
    }
  }

  public getCoPilotGridCommand() {
    return this.gridPuzzle?.getCoPilotNextCommand();
  }

  public step(input: StudioSimulationInput = {}, dt = FIXED_DT): StudioSimulationSnapshot {
    if (this.gridPuzzle) {
      return this.gridPuzzle.step(input, dt);
    }
    if (this.sideScroller) {
      return this.sideScroller.step(input, dt);
    }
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

    if (this.state.feverRemainingTicks > 0) {
      this.state.feverRemainingTicks -= 1;
      this.state.feverActive = this.state.feverRemainingTicks > 0;
    }

    // Move unlanded sliding bars and bounce once inside horizontal sweep corridor
    const minSweepX = -Math.round(this.cfg.baseBarWidth * 0.25);
    for (const bar of this.state.bars) {
      if (bar.landed || bar.vx === 0) continue;
      bar.x += bar.vx * dt;
      const maxSweepX =
        this.cfg.viewportWidth - Math.round(bar.width * 0.75);
      if (bar.vx < 0 && bar.x <= minSweepX) {
        bar.x = minSweepX;
        bar.vx = Math.abs(bar.vx);
        bar.direction = 1;
        this.emit('behavior.bar_bounced', { barId: bar.id, edge: 'left' });
      } else if (bar.vx > 0 && bar.x >= maxSweepX) {
        bar.x = maxSweepX;
        bar.vx = -Math.abs(bar.vx);
        bar.direction = -1;
        this.emit('behavior.bar_bounced', { barId: bar.id, edge: 'right' });
      }
    }

    // Input buffering & coyote timers
    if (input.jumpPressed) {
      this.state.jumpBufferRemainingMs = this.cfg.jumpBufferMs;
      this.emit('controls.jump_requested');
    } else {
      this.state.jumpBufferRemainingMs = Math.max(0, this.state.jumpBufferRemainingMs - dtMs);
    }

    const standingBar =
      hero.onBarId !== null ? this.state.bars.find((b) => b.id === hero.onBarId) : undefined;
    if (standingBar && hero.state === 'idle') {
      this.state.coyoteRemainingMs = this.cfg.coyoteMs;
      hero.x += standingBar.vx * this.cfg.rideFraction * dt;
    } else {
      this.state.coyoteRemainingMs = Math.max(0, this.state.coyoteRemainingMs - dtMs);
    }

    // Claw-hang state handling
    if (hero.state === 'claw_hang') {
      hero.clawTimerMs -= dtMs;
      if (this.state.jumpBufferRemainingMs > 0) {
        // Vault safely onto the bar
        this.state.jumpBufferRemainingMs = 0;
        hero.vy = -this.cfg.jumpVelocity * 0.86;
        hero.state = 'jump';
        hero.clawTimerMs = 0;
        this.emit('actor.claw_save');
      } else if (hero.clawTimerMs <= 0) {
        hero.state = 'fall';
        hero.clawTimerMs = 0;
      }
    }

    // Trigger jump from grounded, coyote, or buffered jump
    if (
      hero.state !== 'tumble' &&
      hero.state !== 'celebrate' &&
      this.state.jumpBufferRemainingMs > 0 &&
      this.state.coyoteRemainingMs > 0
    ) {
      hero.vy = -this.cfg.jumpVelocity;
      hero.onBarId = null;
      hero.state = 'jump';
      this.state.coyoteRemainingMs = 0;
      this.state.jumpBufferRemainingMs = 0;
    }

    // Fast drop in midair
    if (
      input.fastDropPressed &&
      hero.onBarId === null &&
      hero.state !== 'tumble' &&
      hero.state !== 'claw_hang'
    ) {
      hero.vy = Math.max(hero.vy, this.cfg.fastDropVelocity);
      hero.state = 'fall';
      this.emit('controls.fast_drop_requested');
    }

    // Optional horizontal nudge
    if (
      this.cfg.allowHorizontalNudge &&
      typeof input.nudgeX === 'number' &&
      Number.isFinite(input.nudgeX) &&
      hero.state !== 'tumble' &&
      hero.state !== 'claw_hang'
    ) {
      const clampedNudge = Math.max(-1, Math.min(1, input.nudgeX));
      hero.x += clampedNudge * this.cfg.horizontalSpeed * dt;
      if (clampedNudge !== 0) hero.facing = clampedNudge > 0 ? 1 : -1;
    }

    const prevBottom = hero.y + hero.height / 2;

    if (hero.onBarId === null && hero.state !== 'claw_hang' && hero.state !== 'celebrate') {
      hero.vy = Math.min(this.cfg.maxFallSpeed, hero.vy + this.cfg.gravity * dt);
      hero.x += hero.vx * dt;
      hero.y += hero.vy * dt;
      if (hero.state === 'tumble') {
        hero.tumbleAngleDeg = (hero.tumbleAngleDeg + this.cfg.tumbleSpinDegPerSec * dt) % 360;
      } else if (hero.vy > 0) {
        hero.state = 'fall';
      }
    }

    this.clampHeroHorizontally();

    // Collisions against active sliding & upper bars
    const currBottom = hero.y + hero.height / 2;
    const currTop = hero.y - hero.height / 2;
    const heroHalfW = hero.width / 2;

    if (hero.state !== 'tumble' && hero.state !== 'celebrate') {
      for (const bar of this.state.bars) {
        if (bar.id === hero.onBarId) continue;
        const barLeft = bar.x;
        const barRight = bar.x + bar.width;
        const barTop = bar.y;
        const barBottom = bar.y + bar.height;

        const overlapX = hero.x + heroHalfW * 0.72 > barLeft && hero.x - heroHalfW * 0.72 < barRight;
        if (!overlapX) continue;

        // 1. Clean top landing
        if (hero.vy >= 0 && prevBottom <= barTop + 8 && currBottom >= barTop) {
          const barCenter = barLeft + bar.width / 2;
          const distFromEdge = Math.min(
            Math.abs(hero.x - barLeft),
            Math.abs(barRight - hero.x)
          );
          const nearOuterCorner =
            this.cfg.edgeClawSaveWindowMs > 0 &&
            this.cfg.edgeClawMarginPx > 0 &&
            (hero.x < barLeft + this.cfg.edgeClawMarginPx * 0.35 ||
              hero.x > barRight - this.cfg.edgeClawMarginPx * 0.35);

          if (nearOuterCorner && !bar.landed) {
            hero.y = barTop + 4;
            hero.vx = 0;
            hero.vy = 0;
            hero.state = 'claw_hang';
            hero.clawTimerMs = this.cfg.edgeClawSaveWindowMs;
            this.emit('actor.state_changed', { state: 'claw_hang', distFromEdge });
            break;
          }

          hero.y = barTop - hero.height / 2;
          hero.vx = 0;
          hero.vy = 0;
          hero.onBarId = bar.id;
          hero.state = 'idle';

          if (!bar.landed && bar.floorIndex > 0) {
            bar.landed = true;
            bar.vx = 0;
            this.state.barsCleared += 1;

            const isPerfect =
              Math.abs(hero.x - barCenter) <= Math.max(8, bar.perfectZoneWidth / 2);
            if (isPerfect) {
              this.state.combo = Math.min(this.cfg.maxMultiplier, this.state.combo + 1);
              this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
              this.state.perfectLandings += 1;
              const gain =
                this.cfg.baseLandingPoints +
                this.cfg.perfectBonusPoints * Math.max(1, this.state.combo);
              this.state.score += gain;
              this.emit('rules.perfect_landing', {
                floorIndex: bar.floorIndex,
                combo: this.state.combo,
                gain,
              });
              if (this.state.combo >= this.cfg.feverThreshold) {
                this.state.feverActive = true;
                this.state.feverRemainingTicks = 180;
                this.emit('rules.fever_activated', { combo: this.state.combo });
              }
            } else {
              if (this.state.combo > 0) {
                this.emit('rules.combo_reset');
              }
              this.state.combo = 0;
              this.state.score += this.cfg.baseLandingPoints;
            }

            this.emit('actor.landed_on_platform', {
              floorIndex: bar.floorIndex,
              isPerfect,
            });

            if (
              !this.cfg.endlessAfterSummit &&
              this.state.barsCleared >= this.cfg.summitBars
            ) {
              this.state.score += this.cfg.stageBonusPoints;
              hero.state = 'celebrate';
              this.state.status = 'WON';
              this.emit('progression.summit_reached', {
                stage: this.state.stage,
                bonus: this.cfg.stageBonusPoints,
              });
            } else if (this.cfg.hasSlidingBars) {
              this.spawnBarForFloor(bar.floorIndex + 1);
            }
          }
          break;
        }

        // 2. Side knockoff hit when an active sliding bar sweeps into hero torso
        // (elevated one-way platforms allow rising through from below)
        const elevatedOneWayPassThrough =
          hero.vy < 0 && this.cfg.floorSpacingPx > this.cfg.barHeight + 4;
        if (
          !bar.landed &&
          !elevatedOneWayPassThrough &&
          currBottom > barTop + 6 &&
          currTop < barBottom - 2
        ) {
          if (this.state.shieldCount > 0) {
            this.state.shieldCount -= 1;
            hero.vy = -this.cfg.jumpVelocity * 0.72;
            hero.onBarId = null;
            hero.state = 'jump';
            this.emit('actor.shield_absorbed');
          } else {
            hero.onBarId = null;
            hero.vx = this.cfg.sideDragImpulse * bar.direction;
            hero.vy = -120;
            hero.state = 'tumble';
            this.emit('actor.side_knockoff', {
              floorIndex: bar.floorIndex,
              direction: bar.direction,
            });
          }
          break;
        }
      }
    }

    // Update smooth upward climb camera
    const targetCamY = Math.min(
      this.state.cameraY,
      hero.y - this.cfg.viewportHeight * (1 - this.cfg.lookAheadRatio)
    );
    this.state.cameraY += (targetCamY - this.state.cameraY) * 0.2;

    // Evaluate Level-2 Behavior Rules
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
          this.state.feverRemainingTicks = Math.max(
            60,
            Math.round(Number(eff.params.ticks) || 180)
          );
        }
      }
    }

    // Kill plane below visible tower floor
    const killPlaneY = this.state.cameraY + this.cfg.viewportHeight + 80;
    if (hero.y - hero.height / 2 > killPlaneY) {
      this.state.status = 'LOST';
      this.emit('actor.fell_out');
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
    if (this.gridPuzzle) {
      return this.gridPuzzle.getReplayHash();
    }
    if (this.sideScroller) {
      return this.sideScroller.getReplayHash();
    }
    const raw = [
      this.state.tick,
      this.state.status,
      this.state.score,
      this.state.barsCleared,
      this.state.maxCombo,
      this.state.perfectLandings,
      Math.round(this.state.hero.x * 10),
      Math.round(this.state.hero.y * 10),
    ].join(':');
    return hashSeed(raw).toString(16).padStart(8, '0');
  }

  public getSnapshot(): StudioSimulationSnapshot {
    if (this.gridPuzzle) {
      return this.gridPuzzle.getSnapshot();
    }
    if (this.sideScroller) {
      return this.sideScroller.getSnapshot();
    }
    return {
      worldMode: 'vertical_climb',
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
      cameraY: Number(this.state.cameraY.toFixed(2)),
      hero: { ...this.state.hero },
      bars: this.state.bars.map((b) => ({ ...b })),
      recentEvents: this.recentEvents,
      cues: [...this.state.cues],
    };
  }

  public runHeadlessBot(
    durationSec = 60,
    skillTier: 'novice' | 'skilled' = 'skilled'
  ): StudioHeadlessBotResult {
    if (this.gridPuzzle) {
      return this.gridPuzzle.runHeadlessBot(durationSec, skillTier);
    }
    if (this.sideScroller) {
      return this.sideScroller.runHeadlessBot(durationSec, skillTier);
    }
    const totalTicks = Math.max(60, Math.round(durationSec / FIXED_DT));
    const reactionDelayTicks = Math.max(
      1,
      Math.round(
        ((skillTier === 'novice' ? this.cfg.noviceReactionMs : this.cfg.skilledReactionMs) /
          1000) /
          FIXED_DT
      )
    );
    const leadTolerancePx =
      skillTier === 'novice' ? this.cfg.autoJumpLeadPx * 1.4 : this.cfg.autoJumpLeadPx;

    // Estimate ballistic landing time onto the next floor bar above
    const v0 = this.cfg.jumpVelocity;
    const disc = v0 * v0 - 2 * this.cfg.gravity * this.cfg.floorSpacingPx;
    const estLandingSec =
      disc > 0 ? (v0 + Math.sqrt(disc)) / this.cfg.gravity : v0 / this.cfg.gravity;

    let nanDetected = false;
    let queuedJumpTick = -1;

    for (let t = 0; t < totalTicks && this.state.status === 'PLAYING'; t++) {
      const hero = this.state.hero;
      const nextBar = this.state.bars.find((b) => !b.landed);
      let jumpPressed = false;
      let fastDropPressed = false;

      if (hero.state === 'claw_hang') {
        jumpPressed = true;
      } else if (nextBar && hero.onBarId !== null && queuedJumpTick < 0) {
        const leadingEdge = nextBar.vx >= 0 ? nextBar.x + nextBar.width : nextBar.x;
        const heroEdgeDist =
          nextBar.vx >= 0
            ? hero.x - hero.width * 0.45 - leadingEdge
            : leadingEdge - (hero.x + hero.width * 0.45);
        const predictedBarCenter = nextBar.x + nextBar.width / 2 + nextBar.vx * estLandingSec;
        const predictedError = Math.abs(predictedBarCenter - hero.x);

        // Jump either when leading edge is just outside hero toes OR center matches ballistic landing
        if (
          (heroEdgeDist >= 4 && heroEdgeDist <= leadTolerancePx + 18) ||
          predictedError <= nextBar.width * 0.22
        ) {
          queuedJumpTick =
            t + (skillTier === 'novice' ? Math.max(1, Math.floor(reactionDelayTicks * 0.35)) : 0);
        }
      }

      if (queuedJumpTick >= 0 && t >= queuedJumpTick) {
        jumpPressed = true;
        queuedJumpTick = -1;
      }

      // Trigger fast-drop once hero is safely above the upcoming bar center
      if (
        nextBar &&
        hero.onBarId === null &&
        hero.vy > 0 &&
        hero.y + hero.height / 2 < nextBar.y - 4 &&
        hero.x >= nextBar.x + 12 &&
        hero.x <= nextBar.x + nextBar.width - 12 &&
        skillTier === 'skilled'
      ) {
        fastDropPressed = true;
      }

      this.step({ jumpPressed, fastDropPressed });

      if (
        !Number.isFinite(this.state.hero.x) ||
        !Number.isFinite(this.state.hero.y) ||
        !Number.isFinite(this.state.score)
      ) {
        nanDetected = true;
        break;
      }
    }

    const minObs = Number.isFinite(this.state.minObservedReactionMs)
      ? this.state.minObservedReactionMs
      : this.cfg.minReactionWindowMs;
    const failureReasons: string[] = [];
    if (nanDetected) failureReasons.push('NaN detected in simulation state.');
    if (this.state.outOfBoundsCount > 0) {
      failureReasons.push(`Hero left viewport bounds ${this.state.outOfBoundsCount} times.`);
    }

    return {
      ticks: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      score: this.state.score,
      barsCleared: this.state.barsCleared,
      maxCombo: this.state.maxCombo,
      perfectLandings: this.state.perfectLandings,
      minObservedReactionMs: minObs,
      outOfBoundsCount: this.state.outOfBoundsCount,
      nanDetected,
      replayHash: this.getReplayHash(),
      failureReasons,
    };
  }
}

export function createStudioSimulation(
  pkg: GamePackageV2,
  options?: {
    seed?: string;
    stage?: number;
    viewportWidth?: number;
    viewportHeight?: number;
  }
): StudioSimulation {
  return new StudioSimulation(pkg, options);
}
