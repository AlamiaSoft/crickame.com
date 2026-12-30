import { createRng, hashSeed, type Rng } from '../prng';
import { evaluateBehaviorRules } from './behavior-rules';
import { validateCapabilityGraph } from './capability-registry';
import { getMechanicPlugin } from './plugin-registry';
import { getDefaultBackdropForDriver, resolveScenePalette } from './scene-ir';
import { resolveEffectiveWorldSpec, worldSpecToLegacyBackdrop } from './world-spec';
import type {
  BehaviorRuleNode,
  GamePackageV2,
  MechanicPlugin,
  StudioDriverFairnessResult,
  StudioHeadlessBotResult,
  StudioSceneIR,
  StudioSceneNode,
  StudioScenePalette,
  StudioSimulationEvent,
  StudioSimulationInput,
  StudioSimulationInternalState,
  StudioSimulationOptions,
  StudioSimulationSnapshot,
  StudioWorldBackdrop,
  StudioWorldDriver,
  StudioWorldRuntimeInstance,
  StudioWorldSpec,
} from './types';

const SIM_DT = 1 / 60;

type OrbitAnchorKind = 'anchor' | 'unstable' | 'drifter' | 'booster';
type OrbitAnchorStyle = 'planets' | 'grapple_hooks' | 'nebula_cores';

interface OrbitAnchor {
  index: number;
  baseX: number;
  x: number;
  y: number;
  kind: OrbitAnchorKind;
  coreRadius: number;
  orbitRadius: number;
  captureRadius: number;
  angularSpeed: number;
  dir: 1 | -1;
  driftAmp: number;
  driftFreq: number;
  driftPhase: number;
  collapseDuration: number;
  collapseElapsed: number;
  visited: boolean;
}

interface ResolvedOrbitConfig {
  viewportWidth: number;
  viewportHeight: number;
  targetAnchors: number;
  verticalSpacingPx: number;
  horizontalSpreadPx: number;
  anchorStyle: OrbitAnchorStyle;
  showHeroSprite: boolean;
  orbitSpeedRad: number;
  launchSpeedPx: number;
  captureRadiusPx: number;
  unstableNovaRatio: number;
  drifterRatio: number;
  novaFuseSec: number;
  magnetAssist: number;
  stageScale: number;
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

function readAnchorStyle(
  map: Record<string, Record<string, number | boolean | string>>
): OrbitAnchorStyle {
  const raw = String(map['world.orbital_slingshot']?.anchorStyle ?? 'planets');
  if (raw === 'grapple_hooks' || raw === 'nebula_cores' || raw === 'planets') return raw;
  return 'planets';
}

function buildOrbitConfig(
  pkg: GamePackageV2,
  stage: number,
  overrideWidth?: number,
  overrideHeight?: number
): ResolvedOrbitConfig {
  const graph = validateCapabilityGraph(pkg.spec.capabilities);
  const p = graph.resolvedParams;
  const stageScale = Math.pow(
    readNum(p, 'progression.summit_tower_campaign', 'difficultyScalePerStage', 1.1),
    Math.max(0, stage - 1)
  );
  return {
    viewportWidth: overrideWidth ?? readNum(p, 'world.orbital_slingshot', 'viewportWidth', 390),
    viewportHeight: overrideHeight ?? readNum(p, 'world.orbital_slingshot', 'viewportHeight', 720),
    targetAnchors: Math.max(
      5,
      Math.round(readNum(p, 'world.orbital_slingshot', 'targetAnchors', 12))
    ),
    verticalSpacingPx: readNum(p, 'world.orbital_slingshot', 'verticalSpacingPx', 162),
    horizontalSpreadPx: readNum(p, 'world.orbital_slingshot', 'horizontalSpreadPx', 86),
    anchorStyle: readAnchorStyle(p),
    showHeroSprite: readBool(p, 'world.orbital_slingshot', 'showHeroSprite', false),
    orbitSpeedRad: readNum(p, 'physics.orbital_slingshot', 'orbitSpeedRad', 2.6) * stageScale,
    launchSpeedPx: readNum(p, 'physics.orbital_slingshot', 'launchSpeedPx', 430),
    captureRadiusPx: readNum(p, 'physics.orbital_slingshot', 'captureRadiusPx', 56),
    unstableNovaRatio: readNum(p, 'physics.orbital_slingshot', 'unstableNovaRatio', 0.28),
    drifterRatio: readNum(p, 'physics.orbital_slingshot', 'drifterRatio', 0.2),
    novaFuseSec: readNum(p, 'physics.orbital_slingshot', 'novaFuseSec', 3.6),
    magnetAssist: readNum(p, 'physics.orbital_slingshot', 'magnetAssist', 0.35),
    stageScale,
  };
}

export class OrbitalSlingshotRuntime implements StudioWorldRuntimeInstance {
  private readonly cfg: ResolvedOrbitConfig;
  private readonly rng: Rng;
  private readonly rules: readonly BehaviorRuleNode[];
  private readonly plugins: readonly MechanicPlugin[];
  private readonly customPalette?: Partial<StudioScenePalette>;
  private readonly customBackdrop?: StudioWorldBackdrop;
  private readonly customWorld?: StudioWorldSpec;
  private readonly state: StudioSimulationInternalState;
  private readonly anchors: OrbitAnchor[] = [];
  private cometMode: 'ORBITING' | 'FLYING' = 'ORBITING';
  private anchorIndex = 0;
  private launchAnchorIndex = 0;
  private cometAngle = -Math.PI / 2;
  private cometTrail: Array<{ x: number; y: number }> = [];
  private jumpHeldPrev = false;
  private recentEvents: StudioSimulationEvent[] = [];

  constructor(pkg: GamePackageV2, options?: StudioSimulationOptions) {
    const stage = Math.max(1, Math.round(options?.stage ?? 1));
    this.cfg = buildOrbitConfig(pkg, stage, options?.viewportWidth, options?.viewportHeight);
    this.rng = createRng(options?.seed ?? `${pkg.slug}:orbit:stage-${stage}`);
    this.rules = pkg.spec.behaviorRules ?? [];
    this.plugins = (pkg.spec.plugins ?? [])
      .map((ref) => getMechanicPlugin(ref.pluginId))
      .filter((p): p is MechanicPlugin => Boolean(p));
    this.customPalette = pkg.spec.assets.customPalette;
    this.customBackdrop = pkg.spec.assets.backdrop;
    this.customWorld = pkg.spec.assets.world;

    const baseGroundY = this.cfg.viewportHeight - 140;
    const captureR = this.cfg.captureRadiusPx;
    const safeMinX = captureR + 28;
    const safeMaxX = Math.max(safeMinX + 20, this.cfg.viewportWidth - captureR - 28);
    const centerX = this.cfg.viewportWidth / 2;
    const effectiveSpread = Math.min(
      this.cfg.horizontalSpreadPx,
      Math.max(20, (safeMaxX - safeMinX) * 0.45)
    );

    for (let i = 0; i <= this.cfg.targetAnchors; i++) {
      const y = baseGroundY - i * this.cfg.verticalSpacingPx;
      const offset =
        i === 0 || i === this.cfg.targetAnchors
          ? 0
          : (this.rng.next() * 2 - 1) * effectiveSpread;
      const rawX = Math.max(safeMinX, Math.min(safeMaxX, centerX + offset));

      let kind: OrbitAnchorKind = 'anchor';
      if (i > 0 && i < this.cfg.targetAnchors) {
        const roll = this.rng.next();
        if (roll < this.cfg.unstableNovaRatio) kind = 'unstable';
        else if (roll < this.cfg.unstableNovaRatio + this.cfg.drifterRatio) kind = 'drifter';
        else if (roll > 0.85) kind = 'booster';
      }

      const driftAmp = kind === 'drifter' ? Math.min(26, (safeMaxX - safeMinX) * 0.14) : 0;
      const baseX = Math.max(safeMinX + driftAmp, Math.min(safeMaxX - driftAmp, rawX));
      const coreR = kind === 'booster' ? 14 : 16;
      const orbitR = Math.min(captureR - 14, coreR + 22);

      this.anchors.push({
        index: i,
        baseX,
        x: baseX,
        y,
        kind,
        coreRadius: coreR,
        orbitRadius: orbitR,
        captureRadius: captureR,
        angularSpeed: this.cfg.orbitSpeedRad * (0.9 + this.rng.next() * 0.25),
        dir: i % 2 === 0 ? 1 : -1,
        driftAmp,
        driftFreq: 1.4 + this.rng.next() * 0.6,
        driftPhase: this.rng.next() * Math.PI * 2,
        collapseDuration: this.cfg.novaFuseSec,
        collapseElapsed: 0,
        visited: i === 0,
      });
    }

    const a0 = this.anchors[0]!;
    const startX = a0.x + Math.cos(this.cometAngle) * a0.orbitRadius;
    const startY = a0.y + Math.sin(this.cometAngle) * a0.orbitRadius;

    this.state = {
      tick: 0,
      elapsedSec: 0,
      status: 'PLAYING',
      stage,
      score: 0,
      combo: 1,
      maxCombo: 1,
      perfectLandings: 0,
      barsCleared: 0,
      summitTargetBars: this.cfg.targetAnchors,
      feverActive: false,
      feverRemainingTicks: 0,
      shieldCount: 0,
      viewportWidth: this.cfg.viewportWidth,
      viewportHeight: this.cfg.viewportHeight,
      cameraY: 0,
      hero: {
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        width: 28,
        height: 28,
        state: 'idle',
        facing: 1,
        clawTimerMs: 0,
        tumbleAngleDeg: 0,
        onBarId: 0,
      },
      coyoteRemainingMs: 0,
      jumpBufferRemainingMs: 0,
      bars: [],
      events: [],
      cues: [],
      outOfBoundsCount: 0,
      minObservedReactionMs: Math.round((Math.PI / Math.max(1, this.cfg.orbitSpeedRad)) * 500),
      nextBarId: 1,
      worldMode: 'orbital_slingshot',
    };
  }

  private emit(type: string, payload?: Record<string, number | string | boolean>): void {
    this.state.events.push({ type, tick: this.state.tick, payload });
  }

  private computeAimMetrics(anchor: OrbitAnchor, target: OrbitAnchor | undefined) {
    const tx = -anchor.dir * Math.sin(this.cometAngle);
    const ty = anchor.dir * Math.cos(this.cometAngle);
    if (!target) {
      return { tx, ty, aligned: false, perpDist: 999, forwardDist: 140 };
    }
    const dx = target.x - this.state.hero.x;
    const dy = target.y - this.state.hero.y;
    const proj = dx * tx + dy * ty;
    const perpDist = Math.abs(dx * ty - dy * tx);
    const aligned = proj > 0 && perpDist <= target.captureRadius * 0.78;
    return { tx, ty, aligned, perpDist, forwardDist: Math.max(110, Math.min(230, proj)) };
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

    if (this.state.feverRemainingTicks > 0) {
      this.state.feverRemainingTicks -= 1;
      this.state.feverActive = this.state.feverRemainingTicks > 0;
    }

    // Drift moving anchors horizontally inside safe bounds
    for (const a of this.anchors) {
      if (a.kind === 'drifter') {
        a.x = a.baseX + Math.sin(this.state.elapsedSec * a.driftFreq + a.driftPhase) * a.driftAmp;
      }
    }

    const hero = this.state.hero;
    const jumpTriggered = Boolean(input.jumpPressed && !this.jumpHeldPrev);
    this.jumpHeldPrev = Boolean(input.jumpPressed);

    const currAnchor = this.anchors[this.anchorIndex]!;

    if (this.cometMode === 'ORBITING') {
      this.cometAngle += currAnchor.dir * currAnchor.angularSpeed * dt;
      hero.x = currAnchor.x + Math.cos(this.cometAngle) * currAnchor.orbitRadius;
      hero.y = currAnchor.y + Math.sin(this.cometAngle) * currAnchor.orbitRadius;
      hero.facing = currAnchor.dir > 0 ? 1 : -1;
      hero.state = 'idle';

      // Unstable Nova countdown fuse (after leaving start anchor)
      if (currAnchor.kind === 'unstable' && currAnchor.index > 0) {
        currAnchor.collapseElapsed += dt;
        if (currAnchor.collapseElapsed >= currAnchor.collapseDuration) {
          this.state.status = 'LOST';
          hero.state = 'tumble';
          this.emit('actor.fell_out', { reason: 'nova_collapse' });
        }
      }

      if (this.state.status === 'PLAYING' && jumpTriggered) {
        const tx = -currAnchor.dir * Math.sin(this.cometAngle);
        const ty = currAnchor.dir * Math.cos(this.cometAngle);
        const launchSpeed =
          this.cfg.launchSpeedPx * (currAnchor.kind === 'booster' ? 1.38 : 1.0);
        this.cometMode = 'FLYING';
        this.launchAnchorIndex = currAnchor.index;
        hero.vx = tx * launchSpeed;
        hero.vy = ty * launchSpeed;
        hero.onBarId = null;
        hero.state = 'jump';
        this.emit('controls.jump_requested', { anchorIndex: currAnchor.index });
      }
    } else {
      // Flying in space between anchors
      hero.x += hero.vx * dt;
      hero.y += hero.vy * dt;
      hero.state = 'jump';

      // Optional gentle magnet assist toward closest ahead anchor
      const nextTarget = this.anchors[this.launchAnchorIndex + 1];
      if (nextTarget && this.cfg.magnetAssist > 0) {
        const dx = nextTarget.x - hero.x;
        const dy = nextTarget.y - hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d <= nextTarget.captureRadius * 1.45) {
          const pull = this.cfg.magnetAssist * 320 * dt;
          hero.vx += (dx / d) * pull;
          hero.vy += (dy / d) * pull;
        }
      }

      // Check capture by any anchor ahead of launch anchor
      let captured: OrbitAnchor | undefined;
      for (let idx = this.launchAnchorIndex + 1; idx < this.anchors.length; idx++) {
        const cand = this.anchors[idx]!;
        const d = Math.hypot(cand.x - hero.x, cand.y - hero.y);
        if (d <= cand.captureRadius) {
          captured = cand;
          break;
        }
      }

      if (captured) {
        this.cometMode = 'ORBITING';
        this.anchorIndex = captured.index;
        captured.visited = true;
        this.cometAngle = Math.atan2(hero.y - captured.y, hero.x - captured.x);
        hero.vx = 0;
        hero.vy = 0;
        hero.onBarId = captured.index;

        this.state.barsCleared = Math.max(this.state.barsCleared, captured.index);

        // Snap grading by radial alignment quality
        const missOffset = Math.abs(Math.hypot(hero.x - captured.x, hero.y - captured.y) - captured.orbitRadius);
        const isPerfect = missOffset <= 18;
        if (isPerfect) {
          this.state.combo = Math.min(8, this.state.combo + 1);
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
          this.state.perfectLandings += 1;
          const pts = 150 * this.state.combo;
          this.state.score += pts;
          this.emit('rules.perfect_landing', { anchorIndex: captured.index, combo: this.state.combo, gain: pts });
        } else {
          this.state.combo = 1;
          this.state.score += 100;
          this.emit('actor.landed_on_platform', { anchorIndex: captured.index });
        }

        if (captured.index >= this.cfg.targetAnchors) {
          this.state.score += 500;
          this.state.status = 'WON';
          hero.state = 'celebrate';
          this.emit('progression.summit_reached', { stage: this.state.stage, bonus: 500 });
        }
      } else {
        // Off-screen cosmic drift triggers crisp end of run
        const topAnchor = this.anchors[this.launchAnchorIndex + 1] ?? currAnchor;
        if (
          hero.x < -12 ||
          hero.x > this.cfg.viewportWidth + 12 ||
          hero.y < topAnchor.y - 340 ||
          hero.y > this.state.cameraY + this.cfg.viewportHeight + 120
        ) {
          this.state.status = 'LOST';
          hero.state = 'tumble';
          this.emit('actor.fell_out', { reason: 'drift' });
        }
      }
    }

    // Update comet ribbon trail
    this.cometTrail.push({ x: hero.x, y: hero.y });
    if (this.cometTrail.length > 18) this.cometTrail.shift();

    // Smooth vertical camera follow anchored to active anchor / flight height
    const camRefY =
      this.cometMode === 'ORBITING'
        ? this.anchors[this.anchorIndex]!.y
        : Math.min(hero.y, this.anchors[this.anchorIndex]!.y);
    const targetCamY = camRefY - this.cfg.viewportHeight * 0.72;
    this.state.cameraY += (targetCamY - this.state.cameraY) * 0.16;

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
          this.state.combo = Math.min(8, this.state.combo + 1);
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        } else if (eff.type === 'reset_combo') {
          this.state.combo = 1;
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
      this.state.barsCleared,
      this.anchorIndex,
      Math.round(this.state.hero.x * 10),
      Math.round(this.state.hero.y * 10),
    ].join(':');
    return hashSeed(raw).toString(16).padStart(8, '0');
  }

  private buildSceneIR(snap: StudioSimulationSnapshot): StudioSceneIR {
    const defaultPal: StudioScenePalette =
      this.cfg.anchorStyle === 'grapple_hooks'
        ? {
            bgTop: snap.feverActive ? '#1A1336' : '#0B1B2B',
            bgBottom: '#060D17',
            surface: '#132A40',
            primary: '#34D399',
            accent: '#FBBF24',
            danger: '#F43F5E',
            text: '#FFFFFF',
          }
        : this.cfg.anchorStyle === 'nebula_cores'
          ? {
              bgTop: '#160B2E',
              bgBottom: '#070615',
              surface: '#241547',
              primary: '#E879F9',
              accent: '#2BE4FF',
              danger: '#FB7185',
              text: '#FFFFFF',
            }
          : {
              bgTop: snap.feverActive ? '#180E38' : '#070E24',
              bgBottom: '#050814',
              surface: '#122042',
              primary: '#2BE4FF',
              accent: '#FACC15',
              danger: '#FB7185',
              text: '#FFFFFF',
            };

    const palette = resolveScenePalette(
      defaultPal,
      this.customWorld && !this.customPalette ? this.customWorld.palette : this.customPalette
    );
    const nodes: StudioSceneNode[] = [];
    const currAnchor = this.anchors[this.anchorIndex]!;
    const nextAnchor = this.anchors[this.anchorIndex + 1];

    // Summit Beacon at top anchor
    const topAnchor = this.anchors[this.anchors.length - 1]!;
    nodes.push({
      kind: 'ring',
      id: 'orbit-summit-ring',
      slotId: 'goal',
      x: topAnchor.x,
      y: topAnchor.y,
      radius: topAnchor.captureRadius + 10,
      color: palette.accent,
      lineWidth: 3.5,
      glow: 0.9,
      rotationZ: snap.elapsedSec * 1.6,
      z: 0.1,
    });
    nodes.push({
      kind: 'text',
      id: 'orbit-summit-label',
      slotId: 'goal',
      x: topAnchor.x,
      y: topAnchor.y - topAnchor.captureRadius - 14,
      text: '★ SUMMIT ★',
      color: palette.accent,
      fontSize: 11,
      align: 'center',
      z: 0.2,
    });

    // Visible anchors around camera window
    for (const a of this.anchors) {
      if (a.y < snap.cameraY - 120 || a.y > snap.cameraY + snap.viewportHeight + 120) continue;

      const coreColor =
        a.index === this.cfg.targetAnchors
          ? palette.accent
          : a.kind === 'unstable'
            ? palette.danger
            : a.kind === 'booster'
              ? '#A855F7'
              : a.visited
                ? '#38BDF8'
                : palette.primary;

      // Capture zone ring
      nodes.push({
        kind: 'ring',
        id: `anchor-ring-${a.index}`,
        slotId: 'obstacle',
        x: a.x,
        y: a.y,
        radius: a.captureRadius,
        color: a.index === this.anchorIndex + 1 ? '#34D399' : palette.surface,
        lineWidth: a.index === this.anchorIndex + 1 ? 2 : 1.2,
        glow: a.index === this.anchorIndex + 1 ? 0.5 : 0.1,
        z: 0,
      });

      // Nova countdown fuse ring when active on an unstable planet
      if (a.kind === 'unstable' && a.index === this.anchorIndex && a.index > 0) {
        const remainRatio = Math.max(0.15, 1 - a.collapseElapsed / Math.max(0.1, a.collapseDuration));
        nodes.push({
          kind: 'ring',
          id: `anchor-fuse-${a.index}`,
          slotId: 'obstacle',
          x: a.x,
          y: a.y,
          radius: a.captureRadius * remainRatio,
          color: palette.danger,
          lineWidth: 3.5,
          glow: 0.9,
          z: 0.15,
        });
      }

      // Anchor core
      nodes.push({
        kind: 'circle',
        id: `anchor-core-${a.index}`,
        slotId: 'obstacle',
        x: a.x,
        y: a.y,
        radius: a.coreRadius,
        color: coreColor,
        glow: a.visited ? 0.45 : 0.75,
        shape3D: a.kind === 'booster' ? 'octahedron' : 'cylinder',
        spin3D: snap.elapsedSec * 1.8,
        z: 0.25,
      });
    }

    // Tangent aim ray while orbiting
    if (this.cometMode === 'ORBITING' && currAnchor) {
      const aim = this.computeAimMetrics(currAnchor, nextAnchor);
      nodes.push({
        kind: 'polyline',
        id: 'orbit-aim-ray',
        slotId: 'aim_ray',
        points: [
          { x: snap.hero.x, y: snap.hero.y },
          { x: snap.hero.x + aim.tx * aim.forwardDist, y: snap.hero.y + aim.ty * aim.forwardDist },
        ],
        color: aim.aligned ? '#34D399' : '#64748B',
        width: aim.aligned ? 3.5 : 2,
        glow: aim.aligned ? 0.9 : 0.15,
        z: 0.35,
      });
    }

    // Comet trail ribbon
    if (this.cometTrail.length >= 2) {
      nodes.push({
        kind: 'polyline',
        id: 'comet-trail',
        slotId: 'hero',
        points: this.cometTrail,
        color: this.cometMode === 'FLYING' ? palette.primary : palette.accent,
        innerColor: '#FFFFFF',
        width: this.cometMode === 'FLYING' ? 6 : 4,
        glow: 0.75,
        z: 0.4,
      });
    }

    // Traveler: animated Hero Sprite or glowing Comet Orb
    if (this.cfg.showHeroSprite) {
      nodes.push({
        kind: 'sprite',
        id: 'hero',
        slotId: 'hero',
        sheetRole: 'hero',
        x: snap.hero.x,
        y: snap.hero.y,
        width: 38,
        height: 38,
        frame: this.cometMode === 'FLYING' ? 2 : Math.floor(snap.elapsedSec * 7) % 2,
        facing: snap.hero.facing,
        fallbackColor: palette.accent,
        z: 0.95,
      });
    } else {
      nodes.push({
        kind: 'circle',
        id: 'comet-orb',
        slotId: 'hero',
        x: snap.hero.x,
        y: snap.hero.y,
        radius: 10,
        color: '#FFFFFF',
        glow: 0.95,
        shape3D: 'octahedron',
        spin3D: snap.elapsedSec * 5,
        z: 0.95,
      });
    }

    return {
      camera: {
        x: 0,
        y: snap.cameraY,
        viewportWidth: snap.viewportWidth,
        viewportHeight: snap.viewportHeight,
        showTowerRails: false,
      },
      palette,
      backdrop:
        this.customBackdrop ??
        (this.customWorld
          ? worldSpecToLegacyBackdrop(this.customWorld)
          : getDefaultBackdropForDriver('orbital_slingshot')),
      world: resolveEffectiveWorldSpec({
        world: this.customWorld,
        backdrop: this.customBackdrop,
        customPalette: this.customPalette,
        driverId: 'orbital_slingshot',
      }),
      nodes,
      hudSubtitle: `Stage ${snap.stage} • Anchor ${snap.barsCleared}/${snap.summitTargetBars}`,
    };
  }

  public getSnapshot(): StudioSimulationSnapshot {
    const snap: StudioSimulationSnapshot = {
      worldMode: 'orbital_slingshot',
      driverId: 'orbital_slingshot',
      controlProfile: 'one_tap_action',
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
      bars: [],
      recentEvents: this.recentEvents,
      cues: [...this.state.cues],
    };
    snap.scene = this.buildSceneIR(snap);
    return snap;
  }

  public getCoPilotInput(skillTier: 'novice' | 'skilled' = 'skilled'): StudioSimulationInput | undefined {
    if (this.cometMode !== 'ORBITING' || this.state.status !== 'PLAYING') {
      return undefined;
    }
    const currAnchor = this.anchors[this.anchorIndex];
    const nextAnchor = this.anchors[this.anchorIndex + 1];
    if (!currAnchor || !nextAnchor) return undefined;

    const tx = -currAnchor.dir * Math.sin(this.cometAngle);
    const ty = currAnchor.dir * Math.cos(this.cometAngle);
    const dist = Math.hypot(nextAnchor.x - this.state.hero.x, nextAnchor.y - this.state.hero.y);
    const launchSpeed = this.cfg.launchSpeedPx * (currAnchor.kind === 'booster' ? 1.38 : 1.0);
    const flightSec = dist / Math.max(120, launchSpeed);

    // Lead drifting targets by estimated flight time
    const predTargetX =
      nextAnchor.kind === 'drifter'
        ? nextAnchor.baseX +
          Math.sin((this.state.elapsedSec + flightSec) * nextAnchor.driftFreq + nextAnchor.driftPhase) *
            nextAnchor.driftAmp
        : nextAnchor.x;

    const dx = predTargetX - this.state.hero.x;
    const dy = nextAnchor.y - this.state.hero.y;
    const proj = dx * tx + dy * ty;
    const perp = Math.abs(dx * ty - dy * tx);

    const tol =
      skillTier === 'skilled'
        ? nextAnchor.captureRadius * 0.34
        : nextAnchor.captureRadius * 0.6;
    if (proj > 0 && perp <= tol) {
      if (skillTier === 'skilled' || this.state.tick % 4 === 0) {
        return { jumpPressed: true };
      }
    }
    return undefined;
  }

  public runHeadlessBot(
    durationSec = 60,
    skillTier: 'novice' | 'skilled' = 'skilled'
  ): StudioHeadlessBotResult {
    const totalTicks = Math.max(60, Math.round(durationSec / SIM_DT));
    let nanDetected = false;

    for (let t = 0; t < totalTicks && this.state.status === 'PLAYING'; t++) {
      const botInput = this.getCoPilotInput(skillTier);
      this.step(botInput ?? {}, SIM_DT);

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
    if (nanDetected) failureReasons.push('NaN detected in orbital slingshot state.');

    return {
      worldMode: 'orbital_slingshot',
      ticks: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      score: this.state.score,
      barsCleared: this.state.barsCleared,
      maxCombo: this.state.maxCombo,
      perfectLandings: this.state.perfectLandings,
      minObservedReactionMs: this.state.minObservedReactionMs,
      outOfBoundsCount: 0,
      nanDetected,
      replayHash: this.getReplayHash(),
      failureReasons,
      goalReached: this.state.status === 'WON',
    };
  }
}

export const ORBITAL_SLINGSHOT_DRIVER: StudioWorldDriver = {
  id: 'orbital_slingshot',
  title: 'Orbital Slingshot Chain',
  capabilityId: 'world.orbital_slingshot',
  controlProfile: 'one_tap_action',
  aspectRatio: '390/720',
  maxWidthClass: 'max-w-[460px]',
  maxStageHeightClass: 'max-h-[760px]',
  supportsSpriteViewer: true,
  readyCopy: {
    description:
      'Tap when the tangent aim ray turns Emerald Green to sling between anchors and climb to the Summit!',
    ctaLabel: 'Launch Comet',
    lostTitle: 'Drifted Off Course!',
  },
  matches: (_pkg, p) => Boolean(p['world.orbital_slingshot']),
  createRuntime: (pkg: GamePackageV2, options?: StudioSimulationOptions) =>
    new OrbitalSlingshotRuntime(pkg, options),
  evaluateFairness: (_pkg, p, skilledRes, noviceRes): StudioDriverFairnessResult => {
    const orbitSpeed = Number(p['physics.orbital_slingshot']?.orbitSpeedRad ?? 2.6);
    const novaFuseSec = Number(p['physics.orbital_slingshot']?.novaFuseSec ?? 3.6);
    const revolutionSec = (Math.PI * 2) / Math.max(0.5, orbitSpeed);
    const findings: string[] = [];

    if (novaFuseSec < revolutionSec * 0.85) {
      findings.push(
        `novaFuseSec (${novaFuseSec}s) is too short for a full orbit revolution (${revolutionSec.toFixed(1)}s).`
      );
    }
    if (skilledRes.barsCleared < 3) {
      findings.push(
        `Skilled slingshot bot only reached ${skilledRes.barsCleared} anchors (expected >= 3).`
      );
    }
    if (skilledRes.score <= 0) {
      findings.push('Orbital slingshot run scored 0 points.');
    }

    return {
      findings,
      metrics: {
        worldMode: 'orbital_slingshot',
        skilledAnchorsReached: skilledRes.barsCleared,
        skilledGoalReached: Boolean(skilledRes.goalReached),
        noviceAnchorsReached: noviceRes.barsCleared,
      },
      passSummary: `Orbital slingshot fairness passed (skilled cleared ${skilledRes.barsCleared} anchors).`,
    };
  },
  getDifficultyAdvice: (skilledStage1: StudioHeadlessBotResult) => {
    const advice: string[] = [];
    if (!skilledStage1.goalReached && skilledStage1.barsCleared < 5) {
      advice.push('Increase captureRadiusPx or novaFuseSec so Stage 1 snaps reliably.');
    }
    return advice;
  },
};
