import { getApiBaseUrl } from '../../services/storage';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { soundEngine } from './audio';
import {
  type GameSpecEnemyBehavior,
  type GameSpecHazardSprite,
  type GameSpecPlayerSprite,
  type GameSpecPowerUpKind,
  type GameSpecRuleEffect,
  type GameSpecRuleTrigger,
  type GameSpecTargetSprite,
  type GameSpecV1,
  POWERUP_META,
  RULE_EFFECT_META,
  type SpriteSheetConfig,
  type VectorRigPart,
} from './gameSpec';
import { type GeneratedMaze, generateSeededMaze } from './gameSpecVerifier';
import { mulberry32 } from './prng';

export interface ActiveBuffHudItem {
  id: GameSpecPowerUpKind;
  label: string;
  shortTag: string;
  remainingSec: number;
  color: string;
}

export interface GameSpecHudSnapshot {
  score: number;
  lives: number;
  maxLives: number;
  streak: number;
  wave: number;
  progressRatio: number;
  timeRemainingSec: number | null;
  status: 'PLAYING' | 'PAUSED' | 'WON' | 'LOST';
  hasInteracted: boolean;
  nitroRatio?: number;
  speedKmh?: number;
  hasKey?: boolean;
  needsKey?: boolean;
  activeBuffs?: ActiveBuffHudItem[];
}

export interface GameSpecBotState {
  mechanic: GameSpecV1['mechanic'];
  width: number;
  height: number;
  status: 'PLAYING' | 'PAUSED' | 'WON' | 'LOST';
  score: number;
  lives: number;
  wave: number;
  player: { x: number; y: number; vx: number; vy: number; r: number; onGround: boolean };
  laneIndex: number;
  laneCount: number;
  roadSteerNorm: number;
  roadCenterX: number;
  nitroCharge: number;
  maze: {
    size: number;
    walls: number[][];
    cell: { c: number; r: number };
    goal: { c: number; r: number };
    keyCell: { c: number; r: number } | null;
    hasKey: boolean;
    moveT: number;
    originX: number;
    originY: number;
    cellSize: number;
  } | null;
  platforms: Array<{ x: number; y: number; w: number; h: number; isGoal?: boolean }>;
  entities: Array<{
    kind: Entity['kind'];
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    w?: number;
    gapY?: number;
    gapH?: number;
    laneOffset?: number;
    isSecondary?: boolean;
    powerUpKind?: GameSpecPowerUpKind;
  }>;
  activeBuffCount: number;
}

interface Entity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  kind: 'target' | 'hazard' | 'bullet' | 'brick' | 'gate' | 'ball' | 'goal' | 'key' | 'powerup';
  w?: number;
  h?: number;
  gapY?: number;
  gapH?: number;
  scored?: boolean;
  color?: string;
  phase?: number;
  amp?: number;
  freq?: number;
  baseY?: number;
  laneOffset?: number; // -0.75..0.75 for road_racer
  patrolMinX?: number;
  patrolMaxX?: number;
  powerUpKind?: GameSpecPowerUpKind;
  isSecondaryEnemy?: boolean;
  enemyBehavior?: GameSpecEnemyBehavior;
  aiTimer?: number;
  nearMissed?: boolean;
  isEnemyProjectile?: boolean;
}

interface PlatformBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface MazePatrol {
  c: number;
  r: number;
  fromC: number;
  fromR: number;
  toC: number;
  toR: number;
  progress: number;
  dir: [number, number];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Callout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface BgProp {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  layer: number;
}

/**
 * Unified, deterministic, 60fps HTML5 Canvas 2D runtime that executes any
 * validated GameSpec across 10 arcade genres (including tile_maze, road_racer,
 * platformer, and sky_dodge) with Safe Vector-Rig sprites & parallax worlds.
 */
export class GameSpecRuntime {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private spec: GameSpecV1;
  private onHud: (hud: GameSpecHudSnapshot) => void;
  private onFinish?: (hud: GameSpecHudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private width = 400;
  private height = 600;
  private dpr = 1;

  private rng: () => number;
  private status: 'PLAYING' | 'PAUSED' | 'WON' | 'LOST' = 'PLAYING';
  private score = 0;
  private lives = 3;
  private streak = 0;
  private wave = 1;
  private elapsed = 0;
  private animTime = 0;
  private hasInteracted = false;

  // Player state
  private px = 200;
  private py = 450;
  private prevPy = 450;
  private pvx = 0;
  private pvy = 0;
  private playerTilt = 0;
  private playerFacing = 1;
  private laneIndex = 1;
  private laneCount = 4;
  private invulnTimer = 0;
  private fireTimer = 0;
  private spawnTargetTimer = 0;
  private spawnHazardTimer = 0;
  private shakeTimer = 0;
  private spawnCount = 0;

  // Virtual touch controls (for platformer / road_racer / maze D-pad)
  private virtualMoveX = 0;
  private virtualActionHeld = false;

  // Tile Maze state
  private maze: GeneratedMaze | null = null;
  private mazeCell = { c: 1, r: 1 };
  private mazeFrom = { c: 1, r: 1 };
  private mazeTo = { c: 1, r: 1 };
  private mazeMoveT = 1;
  private mazeQueuedDir: [number, number] | null = null;
  private mazeHasKey = false;
  private mazePickups: Array<{ c: number; r: number }> = [];
  private mazePatrols: MazePatrol[] = [];
  private mazeTrail: Array<{ c: number; r: number }> = [];

  // Road Racer state
  private raceDist = 0;
  private roadSteerNorm = 0; // -1..1 across road width
  private nitroCharge = 1; // 0..1
  private nitroActive = false;
  private currentSpeedKmh = 140;

  // Platformer state
  private platforms: PlatformBox[] = [];
  private onGround = false;
  private coyoteTimer = 0;
  private jumpsUsed = 0;

  // Pointer / Slingshot / Swipe state
  private pointerActive = false;
  private pointerX = 200;
  private pointerY = 450;
  private dragStartX = 0;
  private dragStartY = 0;
  private keys = new Set<string>();

  private entities: Entity[] = [];
  private particles: Particle[] = [];
  private callouts: Callout[] = [];
  private bgProps: BgProp[] = [];
  private lastHudPush = 0;

  private audioEnabled = true;
  private timeScale = 1;

  // Milestone 3: Declarative Rule Engine, Active Buffs, Power-Ups & Secondary Enemy state
  private shieldCharges = 0;
  private magnetTimer = 0;
  private slowMoTimer = 0;
  private freezeTimer = 0;
  private speedSurgeTimer = 0;
  private ruleCooldowns = new Map<string, number>();
  private ruleTickTimers = new Map<string, number>();
  private collectCount = 0;
  private nearMissCount = 0;
  private damageCount = 0;
  private powerUpSpawnTimer = 5.5;
  private secondaryEnemySpawnTimer = 4.5;
  private activeRuleToast: { text: string; color: string; life: number } | null = null;
  private spriteImageCache = new Map<string, HTMLImageElement>();
  private visualSettings: PlatformVisualSettings = getPlatformVisualSettings();
  private unsubscribeVisualSettings: (() => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    spec: GameSpecV1,
    onHud: (hud: GameSpecHudSnapshot) => void,
    onFinish?: (hud: GameSpecHudSnapshot) => void,
    options?: { audioEnabled?: boolean }
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for GameSpecRuntime');
    }
    this.ctx = ctx;
    this.spec = spec;
    this.onHud = onHud;
    this.onFinish = onFinish;
    this.audioEnabled = options?.audioEnabled ?? true;
    this.rng = mulberry32(spec.seed);
    this.unsubscribeVisualSettings = subscribePlatformVisualSettings((next) => {
      this.visualSettings = next;
    });
    soundEngine.configureWorldAudio(
      this.spec.visuals.environment,
      this.spec.mechanic,
      this.spec.audio
    );
    this.resize();
    this.reset();
  }

  public setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    if (!enabled) {
      soundEngine.stopWorldMusic();
    } else if (this.status === 'PLAYING' && this.hasInteracted) {
      this.ensureMusicStarted();
    }
  }

  private ensureMusicStarted(): void {
    if (!this.audioEnabled || this.status !== 'PLAYING') return;
    soundEngine.configureWorldAudio(
      this.spec.visuals.environment,
      this.spec.mechanic,
      this.spec.audio
    );
    soundEngine.startWorldMusic(Math.max(1, Math.min(5, this.streak + 1)));
  }

  public setSpec(spec: GameSpecV1): void {
    const prevMechanic = this.spec.mechanic;
    this.spec = spec;
    soundEngine.configureWorldAudio(
      this.spec.visuals.environment,
      this.spec.mechanic,
      this.spec.audio
    );
    if (prevMechanic !== spec.mechanic) {
      this.reset();
    } else {
      this.reset();
    }
  }

  public setVirtualMoveX(dir: -1 | 0 | 1): void {
    this.virtualMoveX = dir;
    if (dir !== 0) {
      this.hasInteracted = true;
      this.playerFacing = dir;
      this.ensureMusicStarted();
    }
  }

  public setVirtualAction(active: boolean): void {
    this.virtualActionHeld = active;
    if (active) {
      this.hasInteracted = true;
      this.ensureMusicStarted();
      if (this.spec.mechanic === 'platformer') {
        this.attemptPlatformJump();
      } else if (this.spec.mechanic === 'tap_fly') {
        this.pvy = -Math.max(280, this.spec.physics.gravity * 0.4);
        soundEngine.playWorldFlap();
      }
    }
  }

  public triggerMazeDirection(dx: number, dy: number): void {
    if (this.status !== 'PLAYING' || this.spec.mechanic !== 'tile_maze') return;
    soundEngine.unlock();
    this.hasInteracted = true;
    this.ensureMusicStarted();
    this.mazeQueuedDir = [dx, dy];
    if (dx !== 0) this.playerFacing = dx > 0 ? 1 : -1;
    if (this.mazeMoveT >= 1) {
      this.tryStartMazeStep(dx, dy);
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public getHudSnapshot(): GameSpecHudSnapshot {
    return this.buildHudSnapshot();
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.5, Math.min(2.5, scale));
  }

  public moveToLocal(x: number, y: number): void {
    if (this.status !== 'PLAYING') return;
    this.hasInteracted = true;
    this.pointerActive = true;
    this.pointerX = Math.max(12, Math.min(this.width - 12, x));
    this.pointerY = Math.max(12, Math.min(this.height - 12, y));
  }

  public triggerLaneShift(delta: -1 | 1): void {
    if (this.status !== 'PLAYING' || this.spec.mechanic !== 'lane_runner') return;
    this.hasInteracted = true;
    const next = Math.max(0, Math.min(this.laneCount - 1, this.laneIndex + delta));
    if (next !== this.laneIndex) {
      this.laneIndex = next;
      soundEngine.playWorldStep();
    }
  }

  public fireTargetFlickAt(tx: number, ty: number): void {
    if (this.status !== 'PLAYING' || this.spec.mechanic !== 'target_flick') return;
    this.hasInteracted = true;
    const dx = tx - this.px;
    const dy = ty - this.py;
    const mag = Math.hypot(dx, dy) || 1;
    const speed = 640;
    this.entities.push({
      x: this.px,
      y: this.py - 6,
      vx: (dx / mag) * speed,
      vy: (dy / mag) * speed,
      r: 8,
      hp: 3,
      kind: 'bullet',
      color: this.spec.theme.accent,
    });
    if (this.audioEnabled) soundEngine.playWorldStep();
  }

  public getBotState(): GameSpecBotState {
    const mazeMetrics = this.maze ? this.getMazeMetrics() : null;
    const activeBuffCount =
      (this.shieldCharges > 0 ? 1 : 0) +
      (this.magnetTimer > 0 ? 1 : 0) +
      (this.slowMoTimer > 0 ? 1 : 0) +
      (this.freezeTimer > 0 ? 1 : 0) +
      (this.speedSurgeTimer > 0 ? 1 : 0);

    return {
      mechanic: this.spec.mechanic,
      width: this.width,
      height: this.height,
      status: this.status,
      score: this.score,
      lives: this.lives,
      wave: this.wave,
      player: {
        x: this.px,
        y: this.py,
        vx: this.pvx,
        vy: this.pvy,
        r: this.spec.player.size,
        onGround: this.onGround,
      },
      laneIndex: this.laneIndex,
      laneCount: this.laneCount,
      roadSteerNorm: this.roadSteerNorm,
      roadCenterX: this.spec.mechanic === 'road_racer' ? this.roadCenterAtY(this.py) : this.width * 0.5,
      nitroCharge: this.nitroCharge,
      maze:
        this.maze && mazeMetrics
          ? {
              size: this.maze.size,
              walls: this.maze.walls,
              cell: { ...this.mazeCell },
              goal: { ...this.maze.goal },
              keyCell: this.maze.keyCell ? { ...this.maze.keyCell } : null,
              hasKey: this.mazeHasKey,
              moveT: this.mazeMoveT,
              originX: mazeMetrics.originX,
              originY: mazeMetrics.originY,
              cellSize: mazeMetrics.cellSize,
            }
          : null,
      platforms: this.platforms.map((p) => ({
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
      })),
      entities: this.entities.map((e) => ({
        kind: e.kind,
        x: e.x,
        y: e.y,
        vx: e.vx,
        vy: e.vy,
        r: e.r,
        w: e.w,
        gapY: e.gapY,
        gapH: e.gapH,
        laneOffset: e.laneOffset,
        isSecondary: e.isSecondaryEnemy,
        powerUpKind: e.powerUpKind,
      })),
      activeBuffCount,
    };
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect() ?? this.canvas.getBoundingClientRect();
    this.width = Math.max(280, Math.floor(rect.width || 400));
    this.height = Math.max(280, Math.floor(rect.height || 520));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.spec.mechanic === 'platformer' && this.platforms.length > 0) {
      this.buildPlatformerStage(this.wave);
    } else {
      this.px = Math.max(24, Math.min(this.width - 24, this.px));
      this.py = Math.max(24, Math.min(this.height - 24, this.py));
    }
  }

  private initBackgroundProps(): void {
    const bgRng = mulberry32(this.spec.seed ^ 0x9e3779b9);
    const env = this.spec.visuals.environment;
    const count = env === 'space' ? 48 : env === 'ocean' ? 24 : env === 'volcano' ? 28 : 12;
    this.bgProps = [];
    for (let i = 0; i < count; i++) {
      const layer = i % 3;
      this.bgProps.push({
        x: bgRng() * Math.max(420, this.width),
        y: bgRng() * Math.max(420, this.height),
        size:
          env === 'sky' || env === 'jungle' || env === 'desert' || env === 'meadow'
            ? 24 + bgRng() * 44
            : env === 'space'
            ? 1 + bgRng() * 2.4
            : 3 + bgRng() * 7,
        speed: 14 + layer * 16 + bgRng() * 14,
        alpha: 0.22 + layer * 0.2 + bgRng() * 0.2,
        layer,
      });
    }
  }

  private setupMazeStage(stage: number): void {
    const generated = generateSeededMaze(this.spec.seed, this.spec.abilities.mazeSize, {
      includeKey: this.spec.abilities.mazeKeys,
      includePatrols: this.spec.abilities.patrolEnemies,
      stage,
    });
    this.maze = generated;
    this.mazeCell = { ...generated.start };
    this.mazeFrom = { ...generated.start };
    this.mazeTo = { ...generated.start };
    this.mazeMoveT = 1;
    this.mazeQueuedDir = null;
    this.mazeHasKey = !generated.keyCell;
    this.mazePickups = generated.pickups.map((p) => ({ ...p }));
    this.mazeTrail = [{ ...generated.start }];
    this.mazePatrols = generated.patrolSpawns.map((sp) => ({
      c: sp.c,
      r: sp.r,
      fromC: sp.c,
      fromR: sp.r,
      toC: sp.c,
      toR: sp.r,
      progress: 1,
      dir: [1, 0],
    }));
  }

  private buildPlatformerStage(stage: number): void {
    const rng = mulberry32((this.spec.seed ^ (stage * 11939)) >>> 0);
    const groundY = this.height - 28;
    const platH = 14;
    const tiers = 5;
    const usableH = Math.max(180, groundY - 78);
    const stepY = usableH / tiers;

    this.platforms = [{ x: 0, y: groundY, w: this.width, h: 28 }];
    this.entities = [];

    let lastCenterX = this.width * 0.5;
    for (let i = 1; i <= tiers; i++) {
      const y = groundY - i * stepY;
      const pw = Math.max(92, Math.min(165, this.width * 0.34));
      const shift = (i % 2 === 0 ? -1 : 1) * (this.width * 0.22 + rng() * this.width * 0.08);
      let cx = lastCenterX + shift;
      cx = Math.max(pw * 0.5 + 14, Math.min(this.width - pw * 0.5 - 14, cx));
      lastCenterX = cx;

      const px = cx - pw * 0.5;
      this.platforms.push({ x: px, y, w: pw, h: platH });

      // Add a collectible above each non-top platform
      if (i < tiers) {
        this.entities.push({
          x: cx,
          y: y - 24,
          vx: 0,
          vy: 0,
          r: 12,
          hp: 1,
          kind: 'target',
          color: this.spec.theme.targetColor,
        });
      }

      // Add patrolling ground enemy on mid platforms
      if (this.spec.abilities.patrolEnemies && (i === 2 || (stage >= 2 && i === 4))) {
        this.entities.push({
          x: cx,
          y: y - 14,
          vx: (68 + stage * 14) * (rng() > 0.5 ? 1 : -1),
          vy: 0,
          r: 13,
          hp: 1,
          kind: 'hazard',
          color: this.spec.theme.hazardColor,
          patrolMinX: px + 14,
          patrolMaxX: px + pw - 14,
        });
      }

      // Goal flag on top platform
      if (i === tiers) {
        this.entities.push({
          x: cx,
          y: y - 22,
          vx: 0,
          vy: 0,
          r: 18,
          hp: 1,
          kind: 'goal',
          color: this.spec.theme.accent,
        });
      }
    }

    this.px = Math.max(36, this.width * 0.16);
    this.py = groundY - this.spec.player.size;
    this.pvx = 0;
    this.pvy = 0;
    this.onGround = true;
    this.jumpsUsed = 0;
  }

  public reset(): void {
    this.rng = mulberry32(this.spec.seed);
    this.status = 'PLAYING';
    this.score = 0;
    this.lives = this.spec.player.lives;
    this.streak = 0;
    this.wave = 1;
    this.elapsed = 0;
    this.hasInteracted = false;
    this.invulnTimer = 0;
    this.fireTimer = 0;
    this.spawnTargetTimer = 0.4;
    this.spawnHazardTimer = 0.7;
    this.shakeTimer = 0;
    this.spawnCount = 0;
    this.playerTilt = 0;
    this.playerFacing = 1;
    this.virtualMoveX = 0;
    this.virtualActionHeld = false;
    this.entities = [];
    this.particles = [];
    this.callouts = [];
    this.pointerActive = false;

    this.raceDist = 0;
    this.roadSteerNorm = 0;
    this.nitroCharge = 1;
    this.nitroActive = false;
    this.currentSpeedKmh = 140;

    // Reset Milestone 3 Rule Engine, Power-Up & Secondary Enemy timers
    this.shieldCharges = 0;
    this.magnetTimer = 0;
    this.slowMoTimer = 0;
    this.freezeTimer = 0;
    this.speedSurgeTimer = 0;
    this.ruleCooldowns.clear();
    this.ruleTickTimers.clear();
    this.collectCount = 0;
    this.nearMissCount = 0;
    this.damageCount = 0;
    this.powerUpSpawnTimer = Math.min(5.5, (this.spec.powerups?.spawnIntervalSec ?? 11) * 0.55);
    this.secondaryEnemySpawnTimer = 3.8;
    this.activeRuleToast = null;

    this.initBackgroundProps();

    const m = this.spec.mechanic;
    if (m === 'tile_maze') {
      this.setupMazeStage(1);
    } else if (m === 'road_racer') {
      this.px = this.width * 0.5;
      this.py = this.height - 82;
      this.roadSteerNorm = 0;
      // Scenic starter rival ahead
      this.entities.push({
        x: this.width * 0.5,
        y: this.height * 0.25,
        vx: 0,
        vy: 150,
        r: 18,
        hp: 1,
        kind: 'hazard',
        laneOffset: 0.42,
        scored: false,
        color: this.spec.theme.hazardColor,
      });
    } else if (m === 'platformer') {
      this.buildPlatformerStage(1);
    } else if (m === 'brick_breaker') {
      this.px = this.width * 0.5;
      this.py = this.height - 46;
      this.spawnBrickFormation();
      this.spawnBall();
    } else if (m === 'lane_runner') {
      this.laneCount = 4;
      this.laneIndex = 1;
      this.px = this.laneX(this.laneIndex);
      this.py = this.height - 76;
    } else if (m === 'sky_dodge' || m === 'tap_fly') {
      this.px = Math.max(68, this.width * 0.24);
      this.py = this.height * 0.46;
      this.pvy = 0;
      if (m === 'sky_dodge') {
        this.entities.push({
          x: this.width * 0.76,
          y: this.height * 0.32,
          vx: -115,
          vy: 0,
          r: 13,
          hp: 1,
          kind: 'target',
          color: this.spec.theme.targetColor,
          phase: 0,
          baseY: this.height * 0.32,
          amp: 14,
          freq: 2.2,
        });
        this.entities.push({
          x: this.width * 0.92,
          y: this.height * 0.62,
          vx: -165,
          vy: 0,
          r: 18,
          hp: 1,
          kind: 'hazard',
          color: this.spec.theme.hazardColor,
          phase: 1.4,
          baseY: this.height * 0.62,
          amp: 24,
          freq: 2.0,
        });
      }
    } else if (m === 'target_flick') {
      this.px = this.width * 0.5;
      this.py = this.height - 68;
      this.spawnFlickTargets(5);
    } else if (m === 'arena_shooter') {
      this.px = this.width * 0.5;
      this.py = this.height * 0.68;
    } else {
      this.px = this.width * 0.5;
      this.py = this.height * 0.72;
      this.spawnTarget();
    }

    this.prevPy = this.py;
    this.pointerX = this.px;
    this.pointerY = this.py;
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      soundEngine.pauseWorldMusic();
      this.pushHud(true);
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
      this.lastTime = performance.now();
      if (this.audioEnabled) soundEngine.resumeWorldMusic();
      this.pushHud(true);
    }
  }

  public getStatus(): GameSpecHudSnapshot['status'] {
    return this.status;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (this.status === 'PLAYING') {
        const substeps = this.timeScale > 1.35 ? 2 : 1;
        const scaledDt = (dt * this.timeScale) / substeps;
        for (let s = 0; s < substeps; s++) {
          if (this.status === 'PLAYING') this.update(scaledDt);
        }
      }
      this.render();
      this.rafId = window.requestAnimationFrame(step);
    };
    this.rafId = window.requestAnimationFrame(step);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unsubscribeVisualSettings?.();
    this.unsubscribeVisualSettings = null;
    soundEngine.stopWorldMusic();
  }

  private toLocal(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.status === 'WON' || this.status === 'LOST') {
      this.reset();
      return;
    }
    if (this.status !== 'PLAYING') return;
    soundEngine.unlock();
    this.hasInteracted = true;
    this.ensureMusicStarted();
    const pt = this.toLocal(clientX, clientY);
    this.pointerActive = true;
    this.pointerX = pt.x;
    this.pointerY = pt.y;
    this.dragStartX = pt.x;
    this.dragStartY = pt.y;

    const m = this.spec.mechanic;
    if (m === 'tap_fly') {
      this.pvy = -Math.max(280, this.spec.physics.gravity * 0.4);
      this.burst(this.px - 8, this.py + 6, this.spec.theme.accent, 6);
      soundEngine.playWorldFlap();
    } else if (m === 'lane_runner') {
      if (pt.x < this.width * 0.5) {
        this.laneIndex = Math.max(0, this.laneIndex - 1);
      } else {
        this.laneIndex = Math.min(this.laneCount - 1, this.laneIndex + 1);
      }
      soundEngine.playWorldStep();
    } else if (m === 'platformer') {
      if (pt.y < this.py - 28) {
        this.attemptPlatformJump();
      }
    }
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.pointerActive || this.status !== 'PLAYING') return;
    const pt = this.toLocal(clientX, clientY);
    this.pointerX = pt.x;
    this.pointerY = pt.y;

    if (this.spec.mechanic === 'tile_maze') {
      const dx = pt.x - this.dragStartX;
      const dy = pt.y - this.dragStartY;
      if (Math.hypot(dx, dy) >= 22) {
        if (Math.abs(dx) > Math.abs(dy)) {
          this.triggerMazeDirection(dx > 0 ? 1 : -1, 0);
        } else {
          this.triggerMazeDirection(0, dy > 0 ? 1 : -1);
        }
        this.dragStartX = pt.x;
        this.dragStartY = pt.y;
      }
    }
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    if (!this.pointerActive) return;
    const pt = this.toLocal(clientX, clientY);
    this.pointerActive = false;

    if (this.status === 'PLAYING' && this.spec.mechanic === 'tile_maze') {
      // Tap-to-step relative to player position if user tapped instead of swiped
      const moved = Math.hypot(pt.x - this.dragStartX, pt.y - this.dragStartY);
      if (moved < 14) {
        const dx = pt.x - this.px;
        const dy = pt.y - this.py;
        if (Math.hypot(dx, dy) > 10) {
          if (Math.abs(dx) > Math.abs(dy)) {
            this.triggerMazeDirection(dx > 0 ? 1 : -1, 0);
          } else {
            this.triggerMazeDirection(0, dy > 0 ? 1 : -1);
          }
        }
      }
    } else if (this.status === 'PLAYING' && this.spec.mechanic === 'target_flick') {
      const dx = this.dragStartX - pt.x;
      const dy = this.dragStartY - pt.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const power = Math.min(1, dist / 140) * 620 * this.spec.physics.speedScale;
        const angle = Math.atan2(dy, dx);
        this.entities.push({
          x: this.px,
          y: this.py,
          vx: Math.cos(angle) * power,
          vy: Math.sin(angle) * power,
          r: 8,
          hp: 3,
          kind: 'bullet',
          color: this.spec.theme.playerColor,
        });
        soundEngine.playWorldBounce();
      }
    }
  }

  public handleKeyDown(code: string): void {
    this.keys.add(code);
    if (this.status !== 'PLAYING') return;
    this.hasInteracted = true;
    this.ensureMusicStarted();

    const m = this.spec.mechanic;
    if (m === 'tile_maze') {
      if (code === 'ArrowUp' || code === 'KeyW') this.triggerMazeDirection(0, -1);
      else if (code === 'ArrowDown' || code === 'KeyS') this.triggerMazeDirection(0, 1);
      else if (code === 'ArrowLeft' || code === 'KeyA') this.triggerMazeDirection(-1, 0);
      else if (code === 'ArrowRight' || code === 'KeyD') this.triggerMazeDirection(1, 0);
    } else if (m === 'platformer') {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        this.attemptPlatformJump();
      }
    } else if (m === 'tap_fly' && (code === 'Space' || code === 'ArrowUp' || code === 'KeyW')) {
      this.pvy = -Math.max(280, this.spec.physics.gravity * 0.4);
      this.burst(this.px - 8, this.py + 6, this.spec.theme.accent, 6);
      soundEngine.playWorldFlap();
    } else if (m === 'lane_runner') {
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.laneIndex = Math.max(0, this.laneIndex - 1);
        soundEngine.playWorldStep();
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.laneIndex = Math.min(this.laneCount - 1, this.laneIndex + 1);
        soundEngine.playWorldStep();
      }
    }
  }

  public handleKeyUp(code: string): void {
    this.keys.delete(code);
  }

  private attemptPlatformJump(): void {
    const maxJumps = this.spec.abilities.doubleJump ? 2 : 1;
    if (this.onGround || this.coyoteTimer > 0) {
      this.pvy = -Math.sqrt(2 * Math.max(900, this.spec.physics.gravity) * 124);
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpsUsed = 1;
      this.burst(this.px, this.py + this.spec.player.size, '#FFFFFF', 5);
      soundEngine.playWorldJump(false);
    } else if (this.jumpsUsed < maxJumps) {
      this.pvy = -Math.sqrt(2 * Math.max(900, this.spec.physics.gravity) * 112);
      this.jumpsUsed += 1;
      this.burst(this.px, this.py + this.spec.player.size, this.spec.theme.accent, 7);
      soundEngine.playWorldJump(true);
    }
  }

  private laneX(index: number): number {
    const pad = Math.min(48, this.width * 0.12);
    const usable = this.width - pad * 2;
    const step = usable / this.laneCount;
    return pad + step * (index + 0.5);
  }

  private getMazeMetrics(): { cellSize: number; originX: number; originY: number } {
    const size = this.maze?.size ?? 9;
    const pad = 16;
    const cellSize = Math.floor(Math.min(this.width - pad * 2, this.height - pad * 2) / size);
    const boardW = cellSize * size;
    const boardH = cellSize * size;
    return {
      cellSize: Math.max(16, cellSize),
      originX: Math.floor((this.width - boardW) * 0.5),
      originY: Math.floor((this.height - boardH) * 0.5),
    };
  }

  private tryStartMazeStep(dx: number, dy: number): boolean {
    if (!this.maze) return false;
    const nc = this.mazeCell.c + dx;
    const nr = this.mazeCell.r + dy;
    if (
      nc >= 0 &&
      nc < this.maze.size &&
      nr >= 0 &&
      nr < this.maze.size &&
      this.maze.walls[nr][nc] === 0
    ) {
      this.mazeFrom = { ...this.mazeCell };
      this.mazeTo = { c: nc, r: nr };
      this.mazeMoveT = 0;
      if (dx !== 0) this.playerFacing = dx > 0 ? 1 : -1;
      soundEngine.playWorldStep();
      return true;
    }
    return false;
  }

  private roadCenterAtY(y: number): number {
    const curve =
      Math.sin((this.raceDist + (this.height - y) * 0.85) * 0.0055) * Math.min(54, this.width * 0.14) +
      Math.cos((this.raceDist + (this.height - y) * 0.85) * 0.0023) * Math.min(24, this.width * 0.06);
    return this.width * 0.5 + curve;
  }

  private roadHalfWidth(): number {
    return Math.max(92, Math.min(175, this.width * 0.34));
  }

  private spawnBrickFormation(): void {
    const cols = Math.max(5, Math.min(8, Math.floor((this.width - 40) / 56)));
    const rows = 4 + Math.min(2, this.wave - 1);
    const gap = 6;
    const totalW = this.width - 36;
    const bw = (totalW - gap * (cols - 1)) / cols;
    const bh = 20;
    const startX = 18;
    const startY = 32;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.entities.push({
          x: startX + c * (bw + gap) + bw * 0.5,
          y: startY + r * (bh + gap) + bh * 0.5,
          vx: 0,
          vy: 0,
          r: bh * 0.5,
          w: bw,
          h: bh,
          hp: r === 0 && this.wave > 1 ? 2 : 1,
          kind: 'brick',
          color: r % 2 === 0 ? this.spec.theme.targetColor : this.spec.theme.accent,
        });
      }
    }
  }

  private spawnBall(): void {
    const speed = Math.max(260, this.spec.spawner.hazardSpeed * 1.15) * this.spec.physics.speedScale;
    const angle = -Math.PI * 0.5 + (this.rng() - 0.5) * 0.7;
    this.entities.push({
      x: this.px,
      y: this.py - 22,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 8,
      hp: 1,
      kind: 'ball',
      color: '#FFFFFF',
    });
  }

  private spawnTarget(): void {
    const margin = 32;
    this.entities.push({
      x: margin + this.rng() * (this.width - margin * 2),
      y: margin + this.rng() * (this.height * 0.7 - margin),
      vx: (this.rng() - 0.5) * 40,
      vy: (this.rng() - 0.5) * 40,
      r: 13,
      hp: 1,
      kind: 'target',
      color: this.spec.theme.targetColor,
    });
  }

  private spawnFlickTargets(count: number): void {
    for (let i = 0; i < count; i++) {
      const margin = 42;
      this.entities.push({
        x: margin + this.rng() * (this.width - margin * 2),
        y: 44 + this.rng() * (this.height * 0.48),
        vx: (this.rng() - 0.5) * (70 + this.wave * 18) * this.spec.physics.speedScale,
        vy: 0,
        r: 16,
        hp: 1,
        kind: 'target',
        color: this.spec.theme.targetColor,
      });
    }
  }

  private burst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 50 + this.rng() * 170;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.45,
        maxLife: 0.45,
        size: 2.5 + this.rng() * 3.5,
        color,
      });
    }
  }

  private addScore(points: number, x: number, y: number): void {
    this.streak += 1;
    this.collectCount += 1;
    if (!this.nitroActive) {
      soundEngine.setWorldMusicIntensity(Math.max(1, Math.min(5, this.streak + 1)));
    }
    const bonus = this.streak > 1 ? (this.streak - 1) * this.spec.scoring.streakBonus : 0;
    const gained = points + bonus;
    this.score += gained;
    this.callouts.push({
      x,
      y,
      vy: -42,
      text: `+${gained}`,
      color: this.spec.theme.targetColor,
      life: 0.75,
    });

    this.evaluateRules('on_collect');
    this.evaluateRules('on_streak');

    if (
      this.spec.mechanic !== 'tile_maze' &&
      this.spec.mechanic !== 'platformer' &&
      this.spec.mechanic !== 'road_racer'
    ) {
      const nextWave = Math.floor(this.score / 700) + 1;
      if (nextWave > this.wave) {
        this.wave = nextWave;
      }
    }

    if (this.spec.scoring.winScore > 0 && this.score >= this.spec.scoring.winScore) {
      this.finish('WON');
    }
  }

  private takeDamage(x: number, y: number): void {
    if (this.invulnTimer > 0 || !this.hasInteracted) return;

    // Active Shield buff absorbs the hit cleanly!
    if (this.shieldCharges > 0) {
      this.shieldCharges -= 1;
      this.invulnTimer = 0.95;
      this.shakeTimer = 0.14;
      this.burst(x, y, '#22D3EE', 16);
      soundEngine.playWorldKey();
      this.callouts.push({
        x,
        y: y - 22,
        vy: -46,
        text: 'SHIELD BLOCK!',
        color: '#22D3EE',
        life: 0.95,
      });
      return;
    }

    this.lives = Math.max(0, this.lives - 1);
    this.streak = 0;
    this.damageCount += 1;
    this.invulnTimer = 1.15;
    this.shakeTimer = 0.22;
    this.burst(x, y, this.spec.theme.hazardColor, 14);
    soundEngine.setWorldMusicIntensity(1);
    soundEngine.playWorldDamage(this.lives <= 0);
    if (this.lives > 0) {
      this.evaluateRules('on_damage');
    } else {
      this.finish('LOST');
    }
  }

  private activateRuleOrPowerUpEffect(
    effect: GameSpecRuleEffect,
    durationSec: number,
    bannerText: string
  ): void {
    const meta = RULE_EFFECT_META[effect];
    if (effect === 'freeze_hazards') {
      this.freezeTimer = Math.max(this.freezeTimer, durationSec);
      this.burst(this.px, this.py, '#7DD3FC', 14);
      soundEngine.playWorldKey();
    } else if (effect === 'grant_shield') {
      this.shieldCharges = Math.min(2, this.shieldCharges + 1);
      this.burst(this.px, this.py, '#22D3EE', 14);
      soundEngine.playWorldKey();
    } else if (effect === 'speed_surge') {
      this.speedSurgeTimer = Math.max(this.speedSurgeTimer, durationSec);
      this.burst(this.px, this.py, '#FACC15', 14);
      soundEngine.playWorldNitro();
    } else if (effect === 'magnet_pull') {
      this.magnetTimer = Math.max(this.magnetTimer, durationSec);
      this.burst(this.px, this.py, '#C084FC', 14);
      soundEngine.playWorldKey();
    } else if (effect === 'slow_mo') {
      this.slowMoTimer = Math.max(this.slowMoTimer, durationSec);
      this.burst(this.px, this.py, '#818CF8', 12);
      soundEngine.playWorldCollect(3);
    } else if (effect === 'score_burst') {
      this.score += 250;
      this.burst(this.px, this.py, '#34D399', 16);
      soundEngine.playWorldStageClear(false);
    }

    this.callouts.push({
      x: this.px,
      y: Math.max(28, this.py - 28),
      vy: -36,
      text: meta.label.toUpperCase() + '!',
      color: meta.color,
      life: 1.0,
    });
    this.activeRuleToast = { text: bannerText, color: meta.color, life: 2.0 };
  }

  private evaluateRules(trigger: GameSpecRuleTrigger): void {
    const rules = this.spec.rules;
    if (!rules || rules.length === 0) return;

    for (const rule of rules) {
      if (rule.when !== trigger) continue;
      if ((this.ruleCooldowns.get(rule.id) ?? 0) > 0) continue;

      let matched = false;
      if (trigger === 'on_streak') {
        matched = this.streak > 0 && this.streak % rule.threshold === 0;
      } else if (trigger === 'on_collect') {
        matched = this.collectCount > 0 && this.collectCount % rule.threshold === 0;
      } else if (trigger === 'on_near_miss') {
        matched = this.nearMissCount > 0 && this.nearMissCount % rule.threshold === 0;
      } else if (trigger === 'on_damage') {
        matched = this.damageCount > 0 && this.damageCount % rule.threshold === 0;
      }

      if (matched) {
        this.ruleCooldowns.set(rule.id, rule.cooldownSec);
        this.activateRuleOrPowerUpEffect(rule.effect, rule.durationSec, rule.label);
      }
    }
  }

  private mapPowerUpToEffect(kind: GameSpecPowerUpKind): GameSpecRuleEffect {
    switch (kind) {
      case 'shield':
        return 'grant_shield';
      case 'magnet':
        return 'magnet_pull';
      case 'slow_mo':
        return 'slow_mo';
      case 'freeze':
        return 'freeze_hazards';
      case 'speed_surge':
      default:
        return 'speed_surge';
    }
  }

  private updateRulesPowerUpsAndSecondary(dt: number, hazardDt: number): void {
    // 1. Tick active buff timers & toast
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.speedSurgeTimer > 0) this.speedSurgeTimer = Math.max(0, this.speedSurgeTimer - dt);
    if (this.activeRuleToast) {
      this.activeRuleToast.life -= dt;
      if (this.activeRuleToast.life <= 0) this.activeRuleToast = null;
    }

    // 2. Tick rule cooldowns & interval rules ('every_n_sec')
    for (const [id, cd] of this.ruleCooldowns.entries()) {
      if (cd - dt <= 0) this.ruleCooldowns.delete(id);
      else this.ruleCooldowns.set(id, cd - dt);
    }
    if (this.spec.rules && this.spec.rules.length > 0) {
      for (const rule of this.spec.rules) {
        if (rule.when !== 'every_n_sec') continue;
        if ((this.ruleCooldowns.get(rule.id) ?? 0) > 0) continue;
        const nextT = (this.ruleTickTimers.get(rule.id) ?? 0) + dt;
        if (nextT >= rule.threshold) {
          this.ruleTickTimers.set(rule.id, 0);
          this.ruleCooldowns.set(rule.id, rule.cooldownSec);
          this.activateRuleOrPowerUpEffect(rule.effect, rule.durationSec, rule.label);
        } else {
          this.ruleTickTimers.set(rule.id, nextT);
        }
      }
    }

    // 3. Magnet Pull: draw nearby targets smoothly toward hero
    if (this.magnetTimer > 0) {
      for (const e of this.entities) {
        if (e.kind !== 'target') continue;
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && dist < 240) {
          const pull = 360 * dt;
          e.x += (dx / dist) * pull;
          e.y += (dy / dist) * pull;
        }
      }
    }

    // 4. Spawnable Power-Ups
    const puCfg = this.spec.powerups;
    if (puCfg?.enabled && puCfg.types.length > 0) {
      const existingPowerUps = this.entities.filter((e) => e.kind === 'powerup').length;
      this.powerUpSpawnTimer -= dt;
      if (existingPowerUps < 2 && this.powerUpSpawnTimer <= 0) {
        const chosen = puCfg.types[Math.floor(this.rng() * puCfg.types.length)];
        const m = this.spec.mechanic;
        let sx = 40 + this.rng() * Math.max(80, this.width - 80);
        let sy = 46 + this.rng() * Math.max(80, this.height - 110);
        let vx = 0;
        let vy = 0;

        if (m === 'tile_maze' && this.maze) {
          const { cellSize, originX, originY } = this.getMazeMetrics();
          const openCells: Array<{ c: number; r: number }> = [];
          for (let r = 1; r < this.maze.size - 1; r++) {
            for (let c = 1; c < this.maze.size - 1; c++) {
              if (this.maze.walls[r][c] === 0 && (c !== this.mazeCell.c || r !== this.mazeCell.r)) {
                openCells.push({ c, r });
              }
            }
          }
          if (openCells.length > 0) {
            const pick = openCells[Math.floor(this.rng() * openCells.length)];
            sx = originX + (pick.c + 0.5) * cellSize;
            sy = originY + (pick.r + 0.5) * cellSize;
          }
        } else if (m === 'sky_dodge' || m === 'tap_fly') {
          sx = this.width + 24;
          sy = 48 + this.rng() * Math.max(80, this.height - 96);
          vx = -115;
        } else if (m === 'road_racer') {
          const laneOffset = (this.rng() - 0.5) * 1.1;
          sx = this.roadCenterAtY(24) + laneOffset * (this.width * 0.25);
          sy = -16;
          vy = 155;
        } else if (m === 'dodge_collect' || m === 'lane_runner') {
          sy = -16;
          vy = 110;
        }

        this.entities.push({
          x: sx,
          y: sy,
          vx,
          vy,
          r: 15,
          hp: 1,
          kind: 'powerup',
          powerUpKind: chosen,
          color: POWERUP_META[chosen].color,
          phase: this.rng() * Math.PI * 2,
        });
        this.powerUpSpawnTimer = puCfg.spawnIntervalSec;
      }
    }

    // Update & collect floating Power-Ups
    const pr = this.spec.player.size;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.kind !== 'powerup') continue;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.phase = (e.phase ?? 0) + dt * 4;

      if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r + 6) {
        const pKind = e.powerUpKind ?? 'shield';
        const dur = this.spec.powerups?.durationSec ?? 5.5;
        this.activateRuleOrPowerUpEffect(
          this.mapPowerUpToEffect(pKind),
          dur,
          `${POWERUP_META[pKind].label} Power-Up`
        );
        this.entities.splice(i, 1);
        continue;
      }
      if (e.x < -48 || e.y > this.height + 48) {
        this.entities.splice(i, 1);
      }
    }

    // 5. Secondary Enemy Archetype Spawner & Behavior AI
    const sec = this.spec.secondaryEnemy;
    const m = this.spec.mechanic;
    if (
      sec?.enabled &&
      m !== 'tile_maze' &&
      m !== 'brick_breaker' &&
      m !== 'target_flick' &&
      m !== 'road_racer'
    ) {
      const secCount = this.entities.filter((e) => e.isSecondaryEnemy).length;
      const maxSec = Math.max(1, Math.round(this.spec.spawner.maxHazards * sec.spawnShare));
      this.secondaryEnemySpawnTimer -= hazardDt;
      if (secCount < maxSec && this.secondaryEnemySpawnTimer <= 0) {
        const speed = this.spec.spawner.hazardSpeed * sec.speedScale * this.spec.physics.speedScale;
        const fromRight = m === 'sky_dodge' || m === 'tap_fly' || this.rng() > 0.5;
        const sx = fromRight ? this.width + 24 : 36 + this.rng() * Math.max(60, this.width - 72);
        const sy = fromRight ? 44 + this.rng() * Math.max(60, this.height - 88) : -20;
        const dx = this.px - sx;
        const dy = this.py - sy;
        const dist = Math.max(1, Math.hypot(dx, dy));

        this.entities.push({
          x: sx,
          y: sy,
          vx: sec.behavior === 'bouncer' ? (fromRight ? -speed * 0.78 : speed * 0.72) : (dx / dist) * speed * 0.72,
          vy: sec.behavior === 'bouncer' ? (this.rng() > 0.5 ? 1 : -1) * speed * 0.65 : (dy / dist) * speed * 0.72,
          r: 17,
          hp: 1,
          kind: 'hazard',
          isSecondaryEnemy: true,
          enemyBehavior: sec.behavior,
          aiTimer: 1.2 + this.rng() * 0.8,
          color: sec.color,
          phase: this.rng() * Math.PI * 2,
        });
        this.secondaryEnemySpawnTimer = Math.max(
          2.2,
          (1.6 / Math.max(0.4, this.spec.spawner.hazardRate)) / Math.max(0.2, sec.spawnShare)
        );
      }
    }

    // Apply bespoke AI behaviors to Secondary Enemies + Near-Miss detection across all hazards
    const newEnemyProjectiles: Entity[] = [];
    for (const e of this.entities) {
      if (e.kind !== 'hazard') continue;

      // Near-miss rule evaluation
      const distToPlayer = Math.hypot(e.x - this.px, e.y - this.py);
      if (
        !e.nearMissed &&
        distToPlayer > pr + e.r + 3 &&
        distToPlayer < pr + e.r + 36 &&
        this.invulnTimer <= 0
      ) {
        e.nearMissed = true;
        this.nearMissCount += 1;
        this.score += 20;
        this.callouts.push({
          x: this.px,
          y: this.py - 18,
          vy: -32,
          text: 'CLOSE +20',
          color: '#38BDF8',
          life: 0.55,
        });
        this.evaluateRules('on_near_miss');
      }

      if (!e.isSecondaryEnemy || !sec?.enabled || hazardDt <= 0) continue;
      const baseSpd = this.spec.spawner.hazardSpeed * sec.speedScale * this.spec.physics.speedScale;

      if (e.enemyBehavior === 'chaser') {
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const desiredVx = (dx / dist) * baseSpd * 0.78;
        const desiredVy = (dy / dist) * baseSpd * 0.78;
        e.vx += (desiredVx - e.vx) * Math.min(1, hazardDt * 2.2);
        e.vy += (desiredVy - e.vy) * Math.min(1, hazardDt * 2.2);
      } else if (e.enemyBehavior === 'bouncer') {
        if (e.x < 18 && e.vx < 0) e.vx = Math.abs(e.vx);
        if (e.x > this.width - 18 && e.vx > 0) e.vx = -Math.abs(e.vx);
        if (e.y < 18 && e.vy < 0) e.vy = Math.abs(e.vy);
        if (e.y > this.height - 18 && e.vy > 0) e.vy = -Math.abs(e.vy);
      } else if (e.enemyBehavior === 'ambush') {
        e.aiTimer = (e.aiTimer ?? 1.2) - hazardDt;
        if (e.aiTimer <= 0) {
          const dx = this.px - e.x;
          const dy = this.py - e.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          e.vx = (dx / dist) * baseSpd * 1.45;
          e.vy = (dy / dist) * baseSpd * 1.45;
          e.aiTimer = 1.9;
        } else if (e.aiTimer > 1.25) {
          // Brief deceleration after lunge
          e.vx *= Math.pow(0.92, hazardDt * 60);
          e.vy *= Math.pow(0.92, hazardDt * 60);
        }
      } else if (e.enemyBehavior === 'sniper') {
        e.vx *= Math.pow(0.96, hazardDt * 60);
        e.vy = Math.sin(this.animTime * 2.4 + (e.phase ?? 0)) * 55;
        e.aiTimer = (e.aiTimer ?? 1.6) - hazardDt;
        if (e.aiTimer <= 0 && e.x > 20 && e.x < this.width - 20 && e.y > 20 && e.y < this.height - 20) {
          const dx = this.px - e.x;
          const dy = this.py - e.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          newEnemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: (dx / dist) * Math.min(260, baseSpd * 1.15),
            vy: (dy / dist) * Math.min(260, baseSpd * 1.15),
            r: 7,
            hp: 1,
            kind: 'hazard',
            isEnemyProjectile: true,
            color: sec.secondaryColor,
          });
          e.aiTimer = 2.4;
        }
      } else if (e.enemyBehavior === 'patrol') {
        e.phase = (e.phase ?? 0) + hazardDt * 3.2;
        e.vy = Math.cos(e.phase) * baseSpd * 0.65;
      }
    }
    if (newEnemyProjectiles.length > 0) {
      this.entities.push(...newEnemyProjectiles);
    }
  }

  private finish(outcome: 'WON' | 'LOST'): void {
    this.status = outcome;
    soundEngine.stopWorldMusic();
    if (outcome === 'WON') {
      soundEngine.playWorldStageClear(true);
    }
    this.pushHud(true);
    this.onFinish?.(this.buildHudSnapshot());
  }

  private updateBackground(dt: number): void {
    const env = this.spec.visuals.environment;
    const isSideScroll = this.spec.mechanic === 'sky_dodge' || this.spec.mechanic === 'tap_fly';
    for (const p of this.bgProps) {
      if (env === 'ocean' || env === 'volcano') {
        p.y -= p.speed * dt;
        p.x += Math.sin(this.animTime * 1.5 + p.size) * 10 * dt;
        if (p.y < -20) {
          p.y = this.height + 20;
          p.x = this.rng() * this.width;
        }
      } else if (isSideScroll || env === 'sky' || env === 'jungle' || env === 'desert' || env === 'meadow') {
        p.x -= p.speed * dt;
        if (p.x < -p.size * 2) {
          p.x = this.width + p.size * 1.6;
          p.y = 24 + this.rng() * (this.height * 0.75);
        }
      } else {
        p.y += p.speed * dt;
        if (p.y > this.height + 10) {
          p.y = -10;
          p.x = this.rng() * this.width;
        }
      }
    }
  }

  private update(dt: number): void {
    this.animTime += dt;
    this.updateBackground(dt);

    if (!this.hasInteracted) {
      const m = this.spec.mechanic;
      if (m === 'sky_dodge' || m === 'tap_fly') {
        this.py = this.height * 0.46 + Math.sin(this.animTime * 3.4) * 12;
        this.playerTilt = Math.cos(this.animTime * 3.4) * 0.14;
      } else if (m === 'tile_maze' && this.maze) {
        const { cellSize, originX, originY } = this.getMazeMetrics();
        this.px = originX + (this.mazeCell.c + 0.5) * cellSize;
        this.py = originY + (this.mazeCell.r + 0.5) * cellSize;
      } else if (m === 'road_racer') {
        this.px = this.roadCenterAtY(this.py);
      }
      this.pushHud(false);
      return;
    }

    this.elapsed += dt;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.spec.scoring.timeLimitSec > 0 && this.elapsed >= this.spec.scoring.timeLimitSec) {
      this.finish('WON');
      return;
    }

    this.prevPy = this.py;

    const hazardDt = this.freezeTimer > 0 ? 0 : this.slowMoTimer > 0 ? dt * 0.45 : dt;
    const simDt = this.speedSurgeTimer > 0 ? dt * 1.32 : dt;

    // Snapshot hazard & patrol states before mechanic update so Freeze / Slow-Mo apply universally
    const hazardSnapshots =
      this.freezeTimer > 0 || this.slowMoTimer > 0
        ? new Map<Entity, { x: number; y: number }>(
            this.entities
              .filter((e) => e.kind === 'hazard' || e.kind === 'gate')
              .map((e) => [e, { x: e.x, y: e.y }])
          )
        : null;
    const patrolSnapshots =
      this.freezeTimer > 0 || this.slowMoTimer > 0
        ? this.mazePatrols.map((p) => ({
            c: p.c,
            r: p.r,
            fromC: p.fromC,
            fromR: p.fromR,
            toC: p.toC,
            toR: p.toR,
            progress: p.progress,
          }))
        : null;

    const m = this.spec.mechanic;
    if (m === 'tile_maze') {
      this.updateTileMaze(simDt);
    } else if (m === 'road_racer') {
      this.updateRoadRacer(simDt);
    } else if (m === 'platformer') {
      this.updatePlatformer(simDt);
    } else if (m === 'sky_dodge') {
      this.updateSkyDodge(simDt);
    } else if (m === 'dodge_collect') {
      this.updateDodgeCollect(simDt);
    } else if (m === 'lane_runner') {
      this.updateLaneRunner(simDt);
    } else if (m === 'brick_breaker') {
      this.updateBrickBreaker(simDt);
    } else if (m === 'arena_shooter') {
      this.updateArenaShooter(simDt);
    } else if (m === 'tap_fly') {
      this.updateTapFly(simDt);
    } else if (m === 'target_flick') {
      this.updateTargetFlick(simDt);
    }

    // Apply universal Freeze (0×) or Slow-Mo (0.45×) to hazards & maze patrols
    if (hazardSnapshots) {
      const scale = this.freezeTimer > 0 ? 0 : 0.45;
      for (const [ent, prev] of hazardSnapshots.entries()) {
        ent.x = prev.x + (ent.x - prev.x) * scale;
        ent.y = prev.y + (ent.y - prev.y) * scale;
      }
    }
    if (patrolSnapshots) {
      if (this.freezeTimer > 0) {
        for (let i = 0; i < Math.min(patrolSnapshots.length, this.mazePatrols.length); i++) {
          Object.assign(this.mazePatrols[i], patrolSnapshots[i]);
        }
      } else if (this.slowMoTimer > 0) {
        for (let i = 0; i < Math.min(patrolSnapshots.length, this.mazePatrols.length); i++) {
          const cur = this.mazePatrols[i];
          const prev = patrolSnapshots[i];
          if (cur.toC === prev.toC && cur.toR === prev.toR) {
            cur.progress = prev.progress + (cur.progress - prev.progress) * 0.45;
          }
        }
      }
    }

    this.updateRulesPowerUpsAndSecondary(dt, hazardDt);

    if (m !== 'road_racer') {
      const vyApprox = (this.py - this.prevPy) / Math.max(0.008, dt);
      const targetTilt = Math.max(-0.42, Math.min(0.42, vyApprox * 0.0014));
      this.playerTilt += (targetTilt - this.playerTilt) * Math.min(1, dt * 12);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    this.pushHud(false);
  }

  /**
   * 1. Tile Maze & Puzzle (e.g. Little Duck -> Cozy Nest)
   */
  private updateTileMaze(dt: number): void {
    if (!this.maze) return;
    const { cellSize, originX, originY } = this.getMazeMetrics();

    // Continuous keyboard hold stepping
    let heldDir: [number, number] | null = null;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) heldDir = [0, -1];
    else if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) heldDir = [0, 1];
    else if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) heldDir = [-1, 0];
    else if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) heldDir = [1, 0];

    const stepSpeed = 7.2 * this.spec.physics.speedScale;
    if (this.mazeMoveT < 1) {
      this.mazeMoveT = Math.min(1, this.mazeMoveT + stepSpeed * dt);
      if (this.mazeMoveT >= 1) {
        this.mazeCell = { ...this.mazeTo };
        if (
          !this.mazeTrail.some((t) => t.c === this.mazeCell.c && t.r === this.mazeCell.r)
        ) {
          this.mazeTrail.push({ ...this.mazeCell });
        }

        // Check Key pickup
        if (
          this.maze.keyCell &&
          !this.mazeHasKey &&
          this.mazeCell.c === this.maze.keyCell.c &&
          this.mazeCell.r === this.maze.keyCell.r
        ) {
          this.mazeHasKey = true;
          const kx = originX + (this.mazeCell.c + 0.5) * cellSize;
          const ky = originY + (this.mazeCell.r + 0.5) * cellSize;
          this.burst(kx, ky, '#FACC15', 14);
          soundEngine.playWorldKey();
          this.addScore(200, kx, ky);
        }

        // Check Pickups
        for (let i = this.mazePickups.length - 1; i >= 0; i--) {
          const p = this.mazePickups[i];
          if (p.c === this.mazeCell.c && p.r === this.mazeCell.r) {
            const px = originX + (p.c + 0.5) * cellSize;
            const py = originY + (p.r + 0.5) * cellSize;
            this.burst(px, py, this.spec.theme.targetColor, 10);
            soundEngine.playWorldCollect(this.streak + 1);
            this.addScore(this.spec.scoring.targetPoints, px, py);
            this.mazePickups.splice(i, 1);
          }
        }

        // Check Goal (Nest / Flag)
        if (this.mazeCell.c === this.maze.goal.c && this.mazeCell.r === this.maze.goal.r) {
          if (this.mazeHasKey) {
            const gx = originX + (this.maze.goal.c + 0.5) * cellSize;
            const gy = originY + (this.maze.goal.r + 0.5) * cellSize;
            this.burst(gx, gy, this.spec.theme.accent, 18);
            this.addScore(400, gx, gy);
            if (this.wave >= 3) {
              this.finish('WON');
              return;
            }
            soundEngine.playWorldStageClear(false);
            this.wave += 1;
            this.setupMazeStage(this.wave);
            return;
          } else {
            const gx = originX + (this.maze.goal.c + 0.5) * cellSize;
            const gy = originY + (this.maze.goal.r + 0.5) * cellSize;
            this.callouts.push({
              x: gx,
              y: gy - 12,
              vy: -30,
              text: 'Need Key!',
              color: '#FACC15',
              life: 0.9,
            });
          }
        }
      }
    }

    if (this.mazeMoveT >= 1) {
      const next = this.mazeQueuedDir ?? heldDir;
      if (next) {
        this.mazeQueuedDir = null;
        this.tryStartMazeStep(next[0], next[1]);
      }
    }

    const interpC = this.mazeFrom.c + (this.mazeTo.c - this.mazeFrom.c) * this.mazeMoveT;
    const interpR = this.mazeFrom.r + (this.mazeTo.r - this.mazeFrom.r) * this.mazeMoveT;
    this.px = originX + (interpC + 0.5) * cellSize;
    this.py = originY + (interpR + 0.5) * cellSize;

    // Update patrolling maze enemies
    const patrolSpeed = 2.1 * this.spec.physics.speedScale;
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const pat of this.mazePatrols) {
      pat.progress += patrolSpeed * dt;
      if (pat.progress >= 1) {
        pat.c = pat.toC;
        pat.r = pat.toR;
        pat.fromC = pat.c;
        pat.fromR = pat.r;
        pat.progress = 0;

        // Prefer continuing forward, else pick any valid open neighbor
        const valid = dirs.filter(([dx, dy]) => {
          const nc = pat.c + dx;
          const nr = pat.r + dy;
          return (
            nc > 0 &&
            nc < this.maze!.size - 1 &&
            nr > 0 &&
            nr < this.maze!.size - 1 &&
            this.maze!.walls[nr][nc] === 0
          );
        });
        const nonReverse = valid.filter(([dx, dy]) => !(dx === -pat.dir[0] && dy === -pat.dir[1]));
        const pool = nonReverse.length > 0 ? nonReverse : valid;
        if (pool.length > 0) {
          const chosen = pool[Math.floor(this.rng() * pool.length)];
          pat.dir = chosen;
          pat.toC = pat.c + chosen[0];
          pat.toR = pat.r + chosen[1];
        }
      }

      const pc = pat.fromC + (pat.toC - pat.fromC) * pat.progress;
      const pr = pat.fromR + (pat.toR - pat.fromR) * pat.progress;
      const ex = originX + (pc + 0.5) * cellSize;
      const ey = originY + (pr + 0.5) * cellSize;
      if (Math.hypot(ex - this.px, ey - this.py) < cellSize * 0.56) {
        this.takeDamage(this.px, this.py);
        // Push hero safely back to start cell on hit
        this.mazeCell = { ...this.maze.start };
        this.mazeFrom = { ...this.maze.start };
        this.mazeTo = { ...this.maze.start };
        this.mazeMoveT = 1;
      }
    }
  }

  /**
   * 2. 2D Road Racer (Need-for-Speed style: curves, drift steering, nitro boost, police/traffic, finish line)
   */
  private updateRoadRacer(dt: number): void {
    const wantsNitro =
      this.spec.abilities.nitroBoost &&
      (this.keys.has('Space') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('KeyW') ||
        this.virtualActionHeld);

    const wasNitro = this.nitroActive;
    if (wantsNitro && this.nitroCharge > 0.08) {
      this.nitroActive = true;
      if (!wasNitro) {
        soundEngine.playWorldNitro();
      }
      soundEngine.setWorldMusicIntensity(5);
      this.nitroCharge = Math.max(0, this.nitroCharge - dt * 0.48);
      if (this.rng() < 0.6) {
        this.burst(this.px, this.py + 22, '#38BDF8', 2);
      }
    } else {
      this.nitroActive = false;
      if (wasNitro) {
        soundEngine.setWorldMusicIntensity(Math.max(2, Math.min(4, this.streak + 1)));
      }
      this.nitroCharge = Math.min(1, this.nitroCharge + dt * 0.14);
    }

    const baseRoadSpeed = (290 + this.wave * 24) * this.spec.physics.speedScale;
    const activeRoadSpeed = this.nitroActive ? baseRoadSpeed * 1.65 : baseRoadSpeed;
    this.currentSpeedKmh = Math.round((activeRoadSpeed / 290) * 168);

    this.raceDist += activeRoadSpeed * dt * 0.35;
    if (this.raceDist >= this.spec.abilities.raceDistance) {
      this.addScore(500, this.px, this.py - 20);
      this.finish('WON');
      return;
    }

    // Continuous smooth steering
    let steer = this.virtualMoveX;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) steer -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) steer += 1;

    const roadCenter = this.roadCenterAtY(this.py);
    const halfW = this.roadHalfWidth();

    if (steer !== 0) {
      this.roadSteerNorm += steer * 1.95 * dt;
    } else if (this.pointerActive) {
      const targetNorm = Math.max(-0.82, Math.min(0.82, (this.pointerX - roadCenter) / halfW));
      this.roadSteerNorm += (targetNorm - this.roadSteerNorm) * Math.min(1, dt * 11);
    }
    this.roadSteerNorm = Math.max(-0.84, Math.min(0.84, this.roadSteerNorm));

    const prevPx = this.px;
    this.px = roadCenter + this.roadSteerNorm * halfW;
    this.py = this.height - 82;
    const vxApprox = (this.px - prevPx) / Math.max(0.01, dt);
    this.playerTilt = Math.max(-0.28, Math.min(0.28, vxApprox * 0.0009));

    // Spawn rival cars / police & nitro bolts
    this.spawnHazardTimer -= dt;
    if (this.spawnHazardTimer <= 0) {
      const lanes = [-0.58, 0, 0.58];
      const laneOffset = lanes[Math.floor(this.rng() * lanes.length)];
      this.entities.push({
        x: this.roadCenterAtY(-36) + laneOffset * halfW,
        y: -36,
        vx: 0,
        vy: activeRoadSpeed * (0.48 + this.rng() * 0.25),
        r: 18,
        hp: 1,
        kind: 'hazard',
        laneOffset,
        scored: false,
        color: this.spec.theme.hazardColor,
      });

      if (this.rng() < 0.55) {
        const boltLane = lanes.filter((l) => l !== laneOffset)[Math.floor(this.rng() * 2)];
        this.entities.push({
          x: this.roadCenterAtY(-36) + boltLane * halfW,
          y: -36,
          vx: 0,
          vy: activeRoadSpeed * 0.88,
          r: 12,
          hp: 1,
          kind: 'target',
          laneOffset: boltLane,
          color: this.spec.theme.targetColor,
        });
      }
      this.spawnHazardTimer = Math.max(0.38, 1.05 / this.spec.spawner.hazardRate);
    }

    const pr = this.spec.player.size;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.y += (this.nitroActive ? e.vy * 1.45 : e.vy) * dt;
      e.x = this.roadCenterAtY(e.y) + (e.laneOffset ?? 0) * halfW;

      if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r - 3) {
        if (e.kind === 'target') {
          this.nitroCharge = Math.min(1, this.nitroCharge + 0.38);
          this.burst(e.x, e.y, this.spec.theme.targetColor, 10);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
          this.entities.splice(i, 1);
          continue;
        } else {
          this.entities.splice(i, 1);
          this.takeDamage(this.px, this.py);
          continue;
        }
      }

      if (e.kind === 'hazard' && !e.scored && e.y > this.py + pr) {
        e.scored = true;
        this.score += 35;
      }

      if (e.y > this.height + 50) {
        this.entities.splice(i, 1);
      }
    }
  }

  /**
   * 3. Platformer Jump (Solid ledges, coyote time, double jump, stomping foes, Goal Flag)
   */
  private updatePlatformer(dt: number): void {
    const moveSpeed = this.spec.player.speed * 0.82;
    let ix = this.virtualMoveX;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) ix -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) ix += 1;

    if (ix === 0 && this.pointerActive) {
      const dx = this.pointerX - this.px;
      if (Math.abs(dx) > 14) ix = dx > 0 ? 1 : -1;
    }

    if (ix !== 0) this.playerFacing = ix > 0 ? 1 : -1;
    this.pvx = ix * moveSpeed;

    const grav = Math.max(880, this.spec.physics.gravity || 1150);
    this.pvy = Math.min(720, this.pvy + grav * dt);

    const prevBottom = this.py + this.spec.player.size;
    this.px += this.pvx * dt;
    this.py += this.pvy * dt;

    const r = this.spec.player.size;
    this.px = Math.max(r + 6, Math.min(this.width - r - 6, this.px));

    this.onGround = false;
    for (const p of this.platforms) {
      const nextBottom = this.py + r;
      if (
        this.pvy >= 0 &&
        prevBottom <= p.y + 8 &&
        nextBottom >= p.y &&
        this.px + r * 0.65 >= p.x &&
        this.px - r * 0.65 <= p.x + p.w
      ) {
        this.py = p.y - r;
        this.pvy = 0;
        this.onGround = true;
        this.coyoteTimer = 0.11;
        this.jumpsUsed = 0;
        break;
      }
    }
    if (!this.onGround && this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.kind === 'hazard') {
        e.x += e.vx * dt;
        if (e.patrolMinX !== undefined && e.x < e.patrolMinX) {
          e.x = e.patrolMinX;
          e.vx = Math.abs(e.vx);
        } else if (e.patrolMaxX !== undefined && e.x > e.patrolMaxX) {
          e.x = e.patrolMaxX;
          e.vx = -Math.abs(e.vx);
        }

        if (Math.hypot(e.x - this.px, e.y - this.py) < r + e.r - 3) {
          // Classic platformer stomp from above!
          if (this.pvy > 40 && this.py < e.y - 4) {
            this.pvy = -380;
            this.burst(e.x, e.y, this.spec.theme.hazardColor, 12);
            soundEngine.playWorldStomp();
            this.addScore(150, e.x, e.y);
            this.entities.splice(i, 1);
          } else {
            this.takeDamage(this.px, this.py);
          }
          continue;
        }
      } else if (e.kind === 'target') {
        if (Math.hypot(e.x - this.px, e.y - this.py) < r + e.r + 3) {
          this.burst(e.x, e.y, this.spec.theme.targetColor, 10);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
          this.entities.splice(i, 1);
          continue;
        }
      } else if (e.kind === 'goal') {
        if (Math.hypot(e.x - this.px, e.y - this.py) < r + e.r + 4) {
          this.burst(e.x, e.y, this.spec.theme.accent, 18);
          this.addScore(400, e.x, e.y);
          if (this.wave >= 3) {
            this.finish('WON');
            return;
          }
          soundEngine.playWorldStageClear(false);
          this.wave += 1;
          this.buildPlatformerStage(this.wave);
          return;
        }
      }
    }
  }

  private moveFreePlayer(dt: number, maxRightRatio = 1): void {
    const speed = this.spec.player.speed;
    let ix = this.virtualMoveX;
    let iy = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) ix -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) ix += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) iy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      this.px += (ix / len) * speed * dt;
      this.py += (iy / len) * speed * dt;
    } else if (this.pointerActive) {
      const dx = this.pointerX - this.px;
      const dy = this.pointerY - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const step = Math.min(dist, speed * 1.55 * dt);
        this.px += (dx / dist) * step;
        this.py += (dy / dist) * step;
      }
    }

    const r = this.spec.player.size;
    const maxX = Math.max(r + 24, this.width * maxRightRatio - r - 8);
    this.px = Math.max(r + 10, Math.min(maxX, this.px));
    this.py = Math.max(r + 12, Math.min(this.height - r - 12, this.py));
  }

  private updateSkyDodge(dt: number): void {
    this.moveFreePlayer(dt, 0.72);

    this.spawnTargetTimer -= dt;
    const targets = this.entities.filter((e) => e.kind === 'target');
    if (targets.length < 3 && this.spawnTargetTimer <= 0) {
      const baseY = 44 + this.rng() * Math.max(80, this.height - 88);
      const speed = (145 + this.rng() * 55) * this.spec.physics.speedScale;
      this.entities.push({
        x: this.width + 24,
        y: baseY,
        baseY,
        vx: -speed,
        vy: 0,
        r: 13,
        hp: 1,
        kind: 'target',
        color: this.spec.theme.targetColor,
        phase: this.rng() * Math.PI * 2,
        amp: 14 + this.rng() * 14,
        freq: 2.2 + this.rng() * 1.2,
      });
      this.spawnTargetTimer = Math.max(0.55, 1.35 / this.spec.spawner.targetRate);
    }

    this.spawnHazardTimer -= dt;
    const hazards = this.entities.filter((e) => e.kind === 'hazard');
    if (hazards.length < this.spec.spawner.maxHazards && this.spawnHazardTimer <= 0) {
      const speed =
        this.spec.spawner.hazardSpeed *
        this.spec.physics.speedScale *
        (0.92 + this.rng() * 0.32) *
        (1 + (this.wave - 1) * 0.08);
      const aimAtPlayer = this.rng() < 0.38;
      const baseY = aimAtPlayer
        ? Math.max(38, Math.min(this.height - 38, this.py + (this.rng() - 0.5) * 80))
        : 38 + this.rng() * Math.max(80, this.height - 76);
      const swoops = this.spec.spawner.pattern === 'waves' || this.rng() < 0.55;

      this.entities.push({
        x: this.width + 32,
        y: baseY,
        baseY,
        vx: -speed,
        vy: 0,
        r: 16 + this.rng() * 6,
        hp: 1,
        kind: 'hazard',
        scored: false,
        color: this.spec.theme.hazardColor,
        phase: this.rng() * Math.PI * 2,
        amp: swoops ? 22 + this.rng() * 34 : 6,
        freq: 1.8 + this.rng() * 1.6,
      });
      this.spawnHazardTimer = Math.max(
        0.34,
        1.05 / (this.spec.spawner.hazardRate * (1 + (this.wave - 1) * 0.08))
      );
    }

    const pr = this.spec.player.size * 0.85;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.x += e.vx * dt;
      if (e.baseY !== undefined && e.amp !== undefined && e.freq !== undefined) {
        e.phase = (e.phase ?? 0) + e.freq * dt;
        const nextY = e.baseY + Math.sin(e.phase) * e.amp;
        e.vy = (nextY - e.y) / Math.max(0.01, dt);
        e.y = Math.max(24, Math.min(this.height - 24, nextY));
      } else {
        e.y += e.vy * dt;
      }

      if (e.kind === 'target') {
        if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r + 4) {
          this.burst(e.x, e.y, this.spec.theme.targetColor, 10);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
          this.entities.splice(i, 1);
          continue;
        }
        if (e.x < -36) this.entities.splice(i, 1);
      } else if (e.kind === 'hazard') {
        if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r - 4) {
          this.entities.splice(i, 1);
          this.takeDamage(this.px, this.py);
          continue;
        }
        if (!e.scored && e.x + e.r < this.px - pr) {
          e.scored = true;
          this.score += 15;
        }
        if (e.x < -48) this.entities.splice(i, 1);
      }
    }
  }

  private updateDodgeCollect(dt: number): void {
    this.moveFreePlayer(dt);

    const targets = this.entities.filter((e) => e.kind === 'target');
    this.spawnTargetTimer -= dt;
    if (targets.length < 3 && this.spawnTargetTimer <= 0) {
      this.spawnTarget();
      this.spawnTargetTimer = 1 / this.spec.spawner.targetRate;
    }

    const hazards = this.entities.filter((e) => e.kind === 'hazard');
    this.spawnHazardTimer -= dt;
    if (hazards.length < this.spec.spawner.maxHazards && this.spawnHazardTimer <= 0) {
      const speed = this.spec.spawner.hazardSpeed * this.spec.physics.speedScale * (1 + (this.wave - 1) * 0.08);
      const fromSide = this.spec.spawner.pattern === 'radial' && this.rng() > 0.5;
      if (fromSide) {
        const left = this.rng() > 0.5;
        this.entities.push({
          x: left ? -16 : this.width + 16,
          y: 28 + this.rng() * (this.height - 56),
          vx: (left ? 1 : -1) * speed,
          vy: (this.rng() - 0.5) * 55,
          r: 13 + this.rng() * 6,
          hp: 1,
          kind: 'hazard',
          color: this.spec.theme.hazardColor,
        });
      } else {
        this.entities.push({
          x: 20 + this.rng() * (this.width - 40),
          y: -18,
          vx: (this.rng() - 0.5) * 45,
          vy: speed,
          r: 13 + this.rng() * 7,
          hp: 1,
          kind: 'hazard',
          color: this.spec.theme.hazardColor,
        });
      }
      this.spawnHazardTimer = Math.max(0.24, 1 / (this.spec.spawner.hazardRate * (1 + (this.wave - 1) * 0.08)));
    }

    const pr = this.spec.player.size * 0.9;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.kind === 'target') {
        if (e.x < 20 || e.x > this.width - 20) e.vx *= -1;
        if (e.y < 20 || e.y > this.height - 20) e.vy *= -1;
        if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r) {
          this.burst(e.x, e.y, this.spec.theme.targetColor, 10);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
          this.entities.splice(i, 1);
        }
      } else if (e.kind === 'hazard') {
        if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r - 3) {
          this.entities.splice(i, 1);
          this.takeDamage(this.px, this.py);
          continue;
        }
        if (e.y > this.height + 36 || e.x < -40 || e.x > this.width + 40) {
          this.entities.splice(i, 1);
        }
      }
    }
  }

  private updateLaneRunner(dt: number): void {
    const targetX = this.laneX(this.laneIndex);
    this.px += (targetX - this.px) * Math.min(1, dt * 16);
    this.py = this.height - 76;

    this.spawnHazardTimer -= dt;
    if (this.spawnHazardTimer <= 0) {
      const speed = (this.spec.spawner.hazardSpeed + 50) * this.spec.physics.speedScale * (1 + (this.wave - 1) * 0.07);
      const blockedLane = Math.floor(this.rng() * this.laneCount);
      const coinLane = (blockedLane + 1 + Math.floor(this.rng() * (this.laneCount - 1))) % this.laneCount;

      this.entities.push({
        x: this.laneX(blockedLane),
        y: -26,
        vx: 0,
        vy: speed,
        r: 18,
        hp: 1,
        kind: 'hazard',
        color: this.spec.theme.hazardColor,
      });

      if (this.rng() < 0.72) {
        this.entities.push({
          x: this.laneX(coinLane),
          y: -26,
          vx: 0,
          vy: speed,
          r: 12,
          hp: 1,
          kind: 'target',
          color: this.spec.theme.targetColor,
        });
      }
      this.spawnHazardTimer = Math.max(0.28, 0.85 / this.spec.spawner.hazardRate);
    }

    const pr = this.spec.player.size;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.y += e.vy * dt;
      if (Math.hypot(e.x - this.px, e.y - this.py) < pr + e.r - 2) {
        if (e.kind === 'target') {
          this.burst(e.x, e.y, this.spec.theme.targetColor, 8);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
        } else {
          this.takeDamage(this.px, this.py);
        }
        this.entities.splice(i, 1);
        continue;
      }
      if (e.y > this.height + 40) {
        if (e.kind === 'hazard') this.score += 10;
        this.entities.splice(i, 1);
      }
    }
  }

  private updateBrickBreaker(dt: number): void {
    const paddleW = Math.max(78, this.spec.player.size * 4.4);
    const paddleH = 14;
    this.py = this.height - 44;

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      this.px -= this.spec.player.speed * 1.3 * dt;
    }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      this.px += this.spec.player.speed * 1.3 * dt;
    }
    if (this.pointerActive) {
      this.px += (this.pointerX - this.px) * Math.min(1, dt * 18);
    }
    this.px = Math.max(paddleW * 0.5 + 8, Math.min(this.width - paddleW * 0.5 - 8, this.px));

    const balls = this.entities.filter((e) => e.kind === 'ball');
    if (balls.length === 0) this.spawnBall();

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const b = this.entities[i];
      if (b.kind !== 'ball') continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r < 0) {
        b.x = b.r;
        b.vx = Math.abs(b.vx);
      } else if (b.x + b.r > this.width) {
        b.x = this.width - b.r;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y - b.r < 0) {
        b.y = b.r;
        b.vy = Math.abs(b.vy);
      }

      if (
        b.vy > 0 &&
        b.y + b.r >= this.py - paddleH * 0.5 &&
        b.y - b.r <= this.py + paddleH * 0.5 &&
        Math.abs(b.x - this.px) <= paddleW * 0.5 + b.r
      ) {
        const hitNorm = (b.x - this.px) / (paddleW * 0.5);
        const speed = Math.min(540, Math.hypot(b.vx, b.vy) * 1.02);
        const angle = -Math.PI * 0.5 + hitNorm * 1.05;
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.y = this.py - paddleH * 0.5 - b.r;
        this.streak = 0;
        soundEngine.playWorldBounce();
      }

      for (let j = this.entities.length - 1; j >= 0; j--) {
        const br = this.entities[j];
        if (br.kind !== 'brick') continue;
        const hw = (br.w ?? 40) * 0.5;
        const hh = (br.h ?? 18) * 0.5;
        if (Math.abs(b.x - br.x) < hw + b.r && Math.abs(b.y - br.y) < hh + b.r) {
          const dx = Math.abs(b.x - br.x) - hw;
          const dy = Math.abs(b.y - br.y) - hh;
          if (dx > dy) b.vx *= -1;
          else b.vy *= -1;
          br.hp -= 1;
          this.burst(br.x, br.y, br.color ?? this.spec.theme.targetColor, 8);
          if (br.hp <= 0) {
            soundEngine.playWorldCollect(this.streak + 1);
            this.addScore(this.spec.scoring.targetPoints, br.x, br.y);
            this.entities.splice(j, 1);
            if (j < i) i--;
          }
          break;
        }
      }

      if (b.y - b.r > this.height + 16) {
        this.entities.splice(i, 1);
        this.takeDamage(this.px, this.py);
        if (this.status === 'PLAYING') this.spawnBall();
      }
    }

    if (this.status === 'PLAYING' && !this.entities.some((e) => e.kind === 'brick')) {
      this.wave += 1;
      this.spawnBrickFormation();
    }
  }

  private updateArenaShooter(dt: number): void {
    this.moveFreePlayer(dt);

    const enemies = this.entities.filter((e) => e.kind === 'hazard');
    this.spawnHazardTimer -= dt;
    if (enemies.length < this.spec.spawner.maxHazards && this.spawnHazardTimer <= 0) {
      const edge = Math.floor(this.rng() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) {
        x = this.rng() * this.width;
        y = -18;
      } else if (edge === 1) {
        x = this.width + 18;
        y = this.rng() * this.height;
      } else if (edge === 2) {
        x = this.rng() * this.width;
        y = this.height + 18;
      } else {
        x = -18;
        y = this.rng() * this.height;
      }
      this.entities.push({
        x,
        y,
        vx: 0,
        vy: 0,
        r: 14 + this.rng() * 5,
        hp: this.wave > 2 && this.rng() < 0.25 ? 2 : 1,
        kind: 'hazard',
        color: this.spec.theme.hazardColor,
      });
      this.spawnHazardTimer = Math.max(0.26, 1 / (this.spec.spawner.hazardRate * (1 + (this.wave - 1) * 0.1)));
    }

    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && enemies.length > 0) {
      let nearest = enemies[0];
      let bestD = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      const angle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
      this.entities.push({
        x: this.px,
        y: this.py,
        vx: Math.cos(angle) * 520,
        vy: Math.sin(angle) * 520,
        r: 5,
        hp: 1,
        kind: 'bullet',
        color: this.spec.theme.accent,
      });
      this.fireTimer = 0.28 / this.spec.physics.speedScale;
    }

    const enemySpeed = this.spec.spawner.hazardSpeed * 0.7 * this.spec.physics.speedScale * (1 + (this.wave - 1) * 0.06);
    const pr = this.spec.player.size;

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.kind === 'bullet') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < -20 || e.x > this.width + 20 || e.y < -20 || e.y > this.height + 20) {
          this.entities.splice(i, 1);
          continue;
        }
        for (let j = this.entities.length - 1; j >= 0; j--) {
          const foe = this.entities[j];
          if (foe.kind !== 'hazard') continue;
          if (Math.hypot(e.x - foe.x, e.y - foe.y) < e.r + foe.r) {
            foe.hp -= 1;
            this.entities.splice(i, 1);
            if (foe.hp <= 0) {
              this.burst(foe.x, foe.y, this.spec.theme.hazardColor, 10);
              soundEngine.playWorldCollect(this.streak + 1);
              this.addScore(this.spec.scoring.targetPoints, foe.x, foe.y);
              this.entities.splice(j > i ? j - 1 : j, 1);
            }
            break;
          }
        }
      } else if (e.kind === 'hazard') {
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx = (dx / d) * enemySpeed;
        e.vy = (dy / d) * enemySpeed;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (d < pr + e.r - 3) {
          this.entities.splice(i, 1);
          this.takeDamage(this.px, this.py);
        }
      }
    }
  }

  private updateTapFly(dt: number): void {
    const grav = Math.max(450, this.spec.physics.gravity);
    this.pvy += grav * dt;
    this.py += this.pvy * dt;

    const r = this.spec.player.size * 0.85;
    if (this.py < r + 6) {
      this.py = r + 6;
      this.pvy = 0;
    } else if (this.py > this.height - r - 6) {
      this.py = this.height - r - 6;
      this.pvy = -220;
      this.takeDamage(this.px, this.py);
    }

    const hazardMode = this.spec.visuals.hazardMode;

    if (hazardMode !== 'gates') {
      this.spawnTargetTimer -= dt;
      if (this.spawnTargetTimer <= 0) {
        const baseY = 50 + this.rng() * Math.max(80, this.height - 100);
        this.entities.push({
          x: this.width + 24,
          y: baseY,
          baseY,
          vx: -this.spec.spawner.hazardSpeed * 0.8 * this.spec.physics.speedScale,
          vy: 0,
          r: 13,
          hp: 1,
          kind: 'target',
          color: this.spec.theme.targetColor,
          phase: this.rng() * Math.PI * 2,
          amp: 14,
          freq: 2.2,
        });
        this.spawnTargetTimer = Math.max(0.75, 1.8 / this.spec.spawner.targetRate);
      }
    }

    this.spawnHazardTimer -= dt;
    if (this.spawnHazardTimer <= 0) {
      this.spawnCount += 1;
      const speed = this.spec.spawner.hazardSpeed * this.spec.physics.speedScale;
      const spawnEnemy =
        hazardMode === 'enemies' || (hazardMode === 'mixed' && this.spawnCount % 2 === 0);

      if (spawnEnemy) {
        const baseY = 44 + this.rng() * Math.max(80, this.height - 88);
        this.entities.push({
          x: this.width + 32,
          y: baseY,
          baseY,
          vx: -speed * (1.02 + this.rng() * 0.25),
          vy: 0,
          r: 17 + this.rng() * 5,
          hp: 1,
          kind: 'hazard',
          scored: false,
          color: this.spec.theme.hazardColor,
          phase: this.rng() * Math.PI * 2,
          amp: 20 + this.rng() * 24,
          freq: 2.0 + this.rng() * 1.2,
        });
        this.spawnHazardTimer = Math.max(0.55, 1.35 / this.spec.spawner.hazardRate);
      } else {
        const gapH = Math.max(120, Math.min(190, this.height * 0.35 - (this.wave - 1) * 5));
        const gapY = 72 + this.rng() * Math.max(60, this.height - gapH - 144);
        this.entities.push({
          x: this.width + 36,
          y: 0,
          vx: -speed,
          vy: 0,
          r: 22,
          w: 44,
          gapY,
          gapH,
          hp: 1,
          kind: 'gate',
          scored: false,
          color: this.spec.theme.hazardColor,
        });
        this.spawnHazardTimer = Math.max(1.05, 1.85 / this.spec.spawner.hazardRate);
      }
    }

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.x += e.vx * dt;

      if (e.kind === 'gate') {
        const gw = e.w ?? 44;
        const gapY = e.gapY ?? this.height * 0.35;
        const gapH = e.gapH ?? 140;

        if (!e.scored && e.x + gw * 0.5 < this.px) {
          e.scored = true;
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, this.px, this.py - 18);
        }

        if (Math.abs(this.px - e.x) < gw * 0.5 + r - 3) {
          if (this.py - r < gapY || this.py + r > gapY + gapH) {
            this.takeDamage(this.px, this.py);
          }
        }
        if (e.x < -gw) this.entities.splice(i, 1);
      } else if (e.kind === 'hazard') {
        if (e.baseY !== undefined && e.amp !== undefined && e.freq !== undefined) {
          e.phase = (e.phase ?? 0) + e.freq * dt;
          e.y = Math.max(24, Math.min(this.height - 24, e.baseY + Math.sin(e.phase) * e.amp));
        }
        if (Math.hypot(e.x - this.px, e.y - this.py) < r + e.r - 4) {
          this.entities.splice(i, 1);
          this.takeDamage(this.px, this.py);
          continue;
        }
        if (!e.scored && e.x + e.r < this.px - r) {
          e.scored = true;
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(Math.round(this.spec.scoring.targetPoints * 0.5), this.px, this.py - 16);
        }
        if (e.x < -48) this.entities.splice(i, 1);
      } else if (e.kind === 'target') {
        if (e.baseY !== undefined && e.amp !== undefined && e.freq !== undefined) {
          e.phase = (e.phase ?? 0) + e.freq * dt;
          e.y = Math.max(24, Math.min(this.height - 24, e.baseY + Math.sin(e.phase) * e.amp));
        }
        if (Math.hypot(e.x - this.px, e.y - this.py) < r + e.r + 4) {
          this.burst(e.x, e.y, this.spec.theme.targetColor, 10);
          soundEngine.playWorldCollect(this.streak + 1);
          this.addScore(this.spec.scoring.targetPoints, e.x, e.y);
          this.entities.splice(i, 1);
          continue;
        }
        if (e.x < -36) this.entities.splice(i, 1);
      }
    }
  }

  private updateTargetFlick(dt: number): void {
    this.px = this.width * 0.5;
    this.py = this.height - 64;

    if (!this.entities.some((e) => e.kind === 'target')) {
      this.wave += 1;
      this.spawnFlickTargets(5 + Math.min(3, this.wave - 1));
    }

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.kind === 'target') {
        if (e.x < 28 || e.x > this.width - 28) e.vx *= -1;
      } else if (e.kind === 'bullet') {
        if (e.x < e.r || e.x > this.width - e.r) {
          e.vx *= -1;
          e.x = Math.max(e.r, Math.min(this.width - e.r, e.x));
          e.hp -= 1;
        }
        if (e.y < e.r) {
          e.vy = Math.abs(e.vy);
          e.y = e.r;
          e.hp -= 1;
        }
        if (e.hp < 0 || e.y > this.height + 24) {
          this.entities.splice(i, 1);
          continue;
        }

        for (let j = this.entities.length - 1; j >= 0; j--) {
          const tgt = this.entities[j];
          if (tgt.kind !== 'target') continue;
          if (Math.hypot(e.x - tgt.x, e.y - tgt.y) < e.r + tgt.r) {
            this.burst(tgt.x, tgt.y, this.spec.theme.targetColor, 12);
            soundEngine.playWorldCollect(this.streak + 1);
            this.addScore(this.spec.scoring.targetPoints, tgt.x, tgt.y);
            this.entities.splice(j, 1);
            if (j < i) i--;
            break;
          }
        }
      }
    }
  }

  private getOrLoadSpriteImage(atlasUrl: string): HTMLImageElement | null {
    const resolved = atlasUrl.startsWith('/api/') ? `${getApiBaseUrl()}${atlasUrl}` : atlasUrl;
    let img = this.spriteImageCache.get(resolved);
    if (!img && typeof Image !== 'undefined') {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = resolved;
      this.spriteImageCache.set(resolved, img);
    }
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  private drawSpriteSheet(
    sheet: SpriteSheetConfig | undefined,
    x: number,
    y: number,
    r: number,
    flipX = false,
    phaseOffset = 0
  ): boolean {
    if (!sheet || sheet.frames.length === 0) return false;
    const img = this.getOrLoadSpriteImage(sheet.atlasUrl);
    if (!img) return false;

    const fps = Math.max(1, sheet.fps || 8);
    const frameIdx =
      Math.floor((this.animTime + phaseOffset) * fps) % sheet.frames.length;
    const frame = sheet.frames[frameIdx] ?? sheet.frames[0]!;

    const drawSize = r * 2.55;
    const scale = drawSize / Math.max(frame.w, frame.h);
    const dw = frame.w * scale;
    const dh = frame.h * scale;
    const ax = frame.anchorX ?? 0.5;
    const ay = frame.anchorY ?? 0.5;

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = !sheet.pixelated;
    ctx.drawImage(
      img,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      -dw * ax,
      -dh * (ay > 0.7 ? 0.65 : ay),
      dw,
      dh
    );
    ctx.restore();
    return true;
  }

  /**
   * Renders safe AI-authored VectorRigPart[] primitives with live animation hooks.
   */
  private drawVectorRig(parts: VectorRigPart[], x: number, y: number, r: number, flipX = false): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.rotate(this.playerTilt * 0.5);

    for (const part of parts) {
      ctx.save();
      let ox = part.x * r;
      let oy = part.y * r;
      let rot = part.rot ?? 0;
      let scale = 1;

      if (part.anim === 'flap') {
        rot += Math.sin(this.animTime * 14) * 0.45;
      } else if (part.anim === 'wag') {
        rot += Math.sin(this.animTime * 12) * 0.35;
      } else if (part.anim === 'bob') {
        oy += Math.sin(this.animTime * 6) * r * 0.1;
      } else if (part.anim === 'spin') {
        rot += this.animTime * 4;
      } else if (part.anim === 'pulse') {
        scale = 1 + Math.sin(this.animTime * 6) * 0.12;
      }

      ctx.translate(ox, oy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.fillStyle = part.color;

      const pw = part.w * r;
      const ph = part.h * r;
      if (part.type === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, pw * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.type === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(0, 0, pw * 0.5, ph * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.type === 'rect') {
        ctx.beginPath();
        ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, Math.min(6, pw * 0.25));
        ctx.fill();
      } else if (part.type === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(0, -ph * 0.5);
        ctx.lineTo(pw * 0.5, ph * 0.5);
        ctx.lineTo(-pw * 0.5, ph * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (part.type === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const rad = i % 2 === 0 ? pw * 0.5 : pw * 0.22;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private renderEnvironment(): void {
    const ctx = this.ctx;
    const { theme, visuals } = this.spec;
    const env = visuals.environment;

    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (env === 'meadow') {
      // Soft meadow grass & warm sunlight dapples
      const glow = ctx.createRadialGradient(this.width * 0.2, this.height * 0.12, 10, this.width * 0.2, this.height * 0.12, 160);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, this.width, this.height);
      for (const p of this.bgProps) {
        ctx.fillStyle = `rgba(254, 249, 195, ${p.alpha * 0.25})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, p.size * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (env === 'city') {
      // City night skyline silhouettes along sides
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      const bW = 36;
      for (let x = 0; x < this.width; x += bW + 8) {
        const bh = 42 + ((x * 37) % 72);
        ctx.fillRect(x, this.height - bh, bW, bh);
      }
      // Subtle neon horizon glow
      const glow = ctx.createLinearGradient(0, 0, 0, this.height * 0.35);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, this.width, this.height * 0.35);
    } else if (env === 'sky' || env === 'jungle' || env === 'desert') {
      const sunX = this.width * 0.82;
      const sunY = this.height * 0.16;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 72);
      sunGrad.addColorStop(0, 'rgba(255, 250, 214, 0.92)');
      sunGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.35)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
      ctx.fill();

      for (const p of this.bgProps) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.7, p.alpha * 0.85)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.42, 0, Math.PI * 2);
        ctx.arc(p.x + p.size * 0.36, p.y - p.size * 0.12, p.size * 0.36, 0, Math.PI * 2);
        ctx.arc(p.x + p.size * 0.72, p.y, p.size * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }

      const hillColor =
        env === 'jungle'
          ? 'rgba(14, 92, 54, 0.55)'
          : env === 'desert'
          ? 'rgba(180, 83, 9, 0.45)'
          : 'rgba(34, 139, 94, 0.34)';
      const hillBack =
        env === 'jungle'
          ? 'rgba(22, 128, 74, 0.32)'
          : env === 'desert'
          ? 'rgba(217, 119, 6, 0.32)'
          : 'rgba(56, 161, 130, 0.22)';

      this.drawRollingHills(hillBack, this.height * 0.84, 24, 0.011, this.animTime * 22);
      this.drawRollingHills(hillColor, this.height * 0.91, 18, 0.017, this.animTime * 46);
    } else if (env === 'ocean') {
      ctx.save();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.06)';
      for (let i = 0; i < 4; i++) {
        const rx = ((i * 130 + this.animTime * 12) % (this.width + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + 46, 0);
        ctx.lineTo(rx + 120, this.height);
        ctx.lineTo(rx + 40, this.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      for (const p of this.bgProps) {
        ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha * 0.65})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
      this.drawRollingHills('rgba(4, 30, 48, 0.6)', this.height * 0.92, 16, 0.02, this.animTime * 35);
    } else if (env === 'space') {
      for (const p of this.bgProps) {
        const twinkle = 0.55 + 0.45 * Math.sin(this.animTime * 3 + p.x);
        ctx.fillStyle = `rgba(241, 245, 249, ${p.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (env === 'volcano') {
      const lavaGlow = ctx.createLinearGradient(0, this.height * 0.72, 0, this.height);
      lavaGlow.addColorStop(0, 'rgba(239, 68, 68, 0)');
      lavaGlow.addColorStop(1, 'rgba(249, 115, 22, 0.42)');
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(0, this.height * 0.72, this.width, this.height * 0.28);

      for (const p of this.bgProps) {
        ctx.fillStyle = `rgba(253, 186, 116, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawRollingHills('rgba(32, 9, 12, 0.75)', this.height * 0.9, 26, 0.022, this.animTime * 32);
    } else if (theme.gridOpacity > 0.01) {
      ctx.strokeStyle = `rgba(255,255,255,${theme.gridOpacity * 0.5})`;
      ctx.lineWidth = 1;
      const spacing = 44;
      const shiftY = (this.animTime * 28) % spacing;
      for (let x = spacing; x < this.width; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }
      for (let y = shiftY; y < this.height; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }
    }

    if (this.spec.mechanic === 'lane_runner') {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 12]);
      ctx.lineDashOffset = -this.animTime * 120;
      const pad = Math.min(48, this.width * 0.12);
      const step = (this.width - pad * 2) / this.laneCount;
      for (let i = 0; i <= this.laneCount; i++) {
        const lx = pad + step * i;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, this.height);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  private renderCurvedRoad(): void {
    const ctx = this.ctx;
    const halfW = this.roadHalfWidth();
    const step = 14;

    // Asphalt body polygon
    ctx.beginPath();
    for (let y = 0; y <= this.height + step; y += step) {
      const cx = this.roadCenterAtY(y);
      if (y === 0) ctx.moveTo(cx - halfW, y);
      else ctx.lineTo(cx - halfW, y);
    }
    for (let y = this.height + step; y >= 0; y -= step) {
      const cx = this.roadCenterAtY(y);
      ctx.lineTo(cx + halfW, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#1E2436';
    ctx.fill();

    // Alternating racing curbs along both shoulders
    const curbLen = 28;
    const scrollPx = (this.raceDist * 2.8) % (curbLen * 2);
    for (let y = -curbLen * 2 + scrollPx; y < this.height + curbLen; y += curbLen) {
      const idx = Math.floor((y - scrollPx) / curbLen);
      const isAlt = idx % 2 === 0;
      const cx1 = this.roadCenterAtY(y);
      const cx2 = this.roadCenterAtY(y + curbLen);

      ctx.strokeStyle = isAlt ? this.spec.theme.accent : '#F8FAFC';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx1 - halfW, y);
      ctx.lineTo(cx2 - halfW, y + curbLen);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx1 + halfW, y);
      ctx.lineTo(cx2 + halfW, y + curbLen);
      ctx.stroke();
    }

    // Inner lane dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -(this.raceDist * 2.8);
    for (const laneF of [-0.33, 0.33]) {
      ctx.beginPath();
      for (let y = 0; y <= this.height; y += step) {
        const lx = this.roadCenterAtY(y) + laneF * halfW;
        if (y === 0) ctx.moveTo(lx, y);
        else ctx.lineTo(lx, y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Checkered finish line approaching!
    const remainingM = this.spec.abilities.raceDistance - this.raceDist;
    if (remainingM < 180) {
      const finishY = this.py - remainingM * 2.6;
      if (finishY > -20 && finishY < this.height + 20) {
        const cx = this.roadCenterAtY(finishY);
        const squares = 10;
        const sqW = (halfW * 2) / squares;
        for (let s = 0; s < squares; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#FFFFFF' : '#0F172A';
          ctx.fillRect(cx - halfW + s * sqW, finishY - 8, sqW, 8);
          ctx.fillStyle = s % 2 === 0 ? '#0F172A' : '#FFFFFF';
          ctx.fillRect(cx - halfW + s * sqW, finishY, sqW, 8);
        }
      }
    }

    // Nitro speed lines
    if (this.nitroActive) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const lx = i < 4 ? 14 + i * 16 : this.width - 14 - (i - 4) * 16;
        const ly = ((this.animTime * 900 + i * 110) % (this.height + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 42);
        ctx.stroke();
      }
    }
  }

  private renderMazeBoard(): void {
    if (!this.maze) return;
    const ctx = this.ctx;
    const { cellSize, originX, originY } = this.getMazeMetrics();
    const env = this.spec.visuals.environment;

    const pathColor =
      env === 'meadow'
        ? '#D9F99D'
        : env === 'ocean'
        ? '#0E4C6E'
        : env === 'desert'
        ? '#FEF3C7'
        : '#111A30';
    const wallColor =
      env === 'meadow'
        ? '#166534'
        : env === 'ocean'
        ? '#155E75'
        : env === 'desert'
        ? '#B45309'
        : '#1E293B';
    const wallHighlight =
      env === 'meadow'
        ? '#22C55E'
        : env === 'ocean'
        ? '#38BDF8'
        : env === 'desert'
        ? '#F59E0B'
        : this.spec.theme.accent;

    // Board floor
    ctx.fillStyle = pathColor;
    ctx.beginPath();
    ctx.roundRect(
      originX,
      originY,
      this.maze.size * cellSize,
      this.maze.size * cellSize,
      12
    );
    ctx.fill();

    // Breadcrumb trail
    for (const t of this.mazeTrail) {
      const tx = originX + (t.c + 0.5) * cellSize;
      const ty = originY + (t.r + 0.5) * cellSize;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.beginPath();
      ctx.arc(tx, ty, cellSize * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walls
    for (let r = 0; r < this.maze.size; r++) {
      for (let c = 0; c < this.maze.size; c++) {
        if (this.maze.walls[r][c] === 1) {
          const wx = originX + c * cellSize;
          const wy = originY + r * cellSize;
          ctx.fillStyle = wallColor;
          ctx.beginPath();
          ctx.roundRect(wx + 1, wy + 1, cellSize - 2, cellSize - 2, 5);
          ctx.fill();
          ctx.fillStyle = wallHighlight;
          ctx.globalAlpha = 0.25;
          ctx.fillRect(wx + 3, wy + 3, cellSize - 6, Math.max(3, cellSize * 0.18));
          ctx.globalAlpha = 1;
        }
      }
    }

    // Key
    if (this.maze.keyCell && !this.mazeHasKey) {
      const kx = originX + (this.maze.keyCell.c + 0.5) * cellSize;
      const ky = originY + (this.maze.keyCell.r + 0.5) * cellSize;
      this.drawTargetSprite('key', { x: kx, y: ky, vx: 0, vy: 0, r: cellSize * 0.34, hp: 1, kind: 'key' }, '#FACC15');
    }

    // Pickups
    for (const p of this.mazePickups) {
      const px = originX + (p.c + 0.5) * cellSize;
      const py = originY + (p.r + 0.5) * cellSize;
      if (this.spec.visuals.targetRig) {
        this.drawVectorRig(this.spec.visuals.targetRig, px, py, cellSize * 0.32);
      } else {
        this.drawTargetSprite(
          this.spec.visuals.targetSprite,
          { x: px, y: py, vx: 0, vy: 0, r: cellSize * 0.3, hp: 1, kind: 'target' },
          this.spec.theme.targetColor
        );
      }
    }

    // Goal (Nest / Flag)
    const gx = originX + (this.maze.goal.c + 0.5) * cellSize;
    const gy = originY + (this.maze.goal.r + 0.5) * cellSize;
    ctx.save();
    ctx.globalAlpha = this.mazeHasKey ? 1 : 0.45;
    if (this.spec.visuals.goalRig) {
      this.drawVectorRig(this.spec.visuals.goalRig, gx, gy, cellSize * 0.42);
    } else {
      this.drawTargetSprite(
        this.spec.visuals.goalSprite ?? 'nest',
        { x: gx, y: gy, vx: 0, vy: 0, r: cellSize * 0.4, hp: 1, kind: 'goal' },
        this.spec.theme.accent
      );
    }
    ctx.restore();

    // Patrolling enemies
    for (const pat of this.mazePatrols) {
      const pc = pat.fromC + (pat.toC - pat.fromC) * pat.progress;
      const pr = pat.fromR + (pat.toR - pat.fromR) * pat.progress;
      const ex = originX + (pc + 0.5) * cellSize;
      const ey = originY + (pr + 0.5) * cellSize;
      if (
        this.drawSpriteSheet(
          this.spec.visuals.hazardSpriteSheet,
          ex,
          ey,
          cellSize * 0.4,
          pat.dir[0] < 0,
          pc + pr
        )
      ) {
        continue;
      }
      if (this.spec.visuals.hazardRig) {
        this.drawVectorRig(this.spec.visuals.hazardRig, ex, ey, cellSize * 0.36);
      } else {
        this.drawHazardSprite(
          this.spec.visuals.hazardSprite,
          { x: ex, y: ey, vx: pat.dir[0] * 40, vy: pat.dir[1] * 40, r: cellSize * 0.34, hp: 1, kind: 'hazard' },
          this.spec.theme.hazardColor,
          this.spec.visuals.hazardSecondaryColor
        );
      }
    }
  }

  private renderPlatforms(): void {
    const ctx = this.ctx;
    const env = this.spec.visuals.environment;
    const topColor =
      env === 'meadow' || env === 'jungle' || env === 'sky'
        ? '#22C55E'
        : env === 'volcano'
        ? '#F97316'
        : this.spec.theme.accent;
    const bodyColor =
      env === 'meadow' || env === 'jungle' || env === 'sky'
        ? '#78350F'
        : '#1E293B';

    for (const p of this.platforms) {
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 6);
      ctx.fill();
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, Math.min(6, p.h * 0.45), [6, 6, 2, 2]);
      ctx.fill();
    }
  }

  private drawRollingHills(
    fill: string,
    baseY: number,
    amp: number,
    freq: number,
    offset: number
  ): void {
    const ctx = this.ctx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let x = 0; x <= this.width + 24; x += 24) {
      const y = baseY + Math.sin((x + offset) * freq) * amp + Math.cos((x + offset) * freq * 0.5) * (amp * 0.45);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();
    ctx.fill();
  }

  private drawPlayerSprite(
    sprite: GameSpecPlayerSprite,
    x: number,
    y: number,
    r: number,
    primary: string,
    secondary: string,
    accent: string
  ): void {
    if (
      this.drawSpriteSheet(
        this.spec.visuals.playerSpriteSheet,
        x,
        y,
        r,
        this.playerFacing < 0
      )
    ) {
      return;
    }
    if (this.spec.visuals.playerRig) {
      this.drawVectorRig(this.spec.visuals.playerRig, x, y, r, this.playerFacing < 0);
      return;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (this.spec.mechanic === 'tile_maze' || this.spec.mechanic === 'platformer') {
      if (this.playerFacing < 0) ctx.scale(-1, 1);
    }

    const flap = Math.sin(this.animTime * 15) * 0.55;

    if (sprite === 'duck') {
      const waddle = Math.sin(this.animTime * 11) * 0.1;
      ctx.rotate(waddle);
      // Rounded yellow duck body
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.08, r * 0.22, r * 0.85, r * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cute tail tuft
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.12);
      ctx.lineTo(-r * 1.18, -r * 0.16);
      ctx.lineTo(-r * 0.65, r * 0.45);
      ctx.closePath();
      ctx.fill();
      // Head
      ctx.beginPath();
      ctx.arc(r * 0.42, -r * 0.36, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      // Little flapping wing
      ctx.save();
      ctx.rotate(flap * 0.35);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, r * 0.24, r * 0.48, r * 0.28, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Orange duck bill
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(r * 0.96, -r * 0.26, r * 0.34, r * 0.18, 0.08, 0, Math.PI * 2);
      ctx.fill();
      // Eye
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(r * 0.56, -r * 0.44, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.6, -r * 0.48, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'starfish') {
      ctx.rotate(Math.sin(this.animTime * 4) * 0.18);
      ctx.fillStyle = primary;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 1.12 : r * 0.48;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      // Texture dots + happy eyes
      ctx.fillStyle = secondary;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.06, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.06, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'paddle') {
      const pw = Math.max(78, r * 4.4);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, -7, pw, 14, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.roundRect(-pw * 0.35, -4, pw * 0.7, 3, 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'parrot' || sprite === 'bird') {
      ctx.rotate(this.playerTilt);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.1);
      ctx.lineTo(-r * 1.65, -r * 0.2);
      ctx.lineTo(-r * 1.45, r * 0.32);
      ctx.lineTo(-r * 1.7, r * 0.58);
      ctx.lineTo(-r * 0.45, r * 0.48);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.translate(-r * 0.1, -r * 0.1);
      ctx.rotate(-0.45 - flap * 0.7);
      ctx.fillStyle = sprite === 'parrot' ? accent : secondary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, -r * 0.55, r * 0.42, r * 0.82, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.02, r * 0.72, -0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(r * 0.56, -r * 0.38, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      if (sprite === 'parrot') {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.moveTo(r * 0.3, -r * 0.82);
        ctx.quadraticCurveTo(r * 0.05, -r * 1.32, r * 0.58, -r * 0.96);
        ctx.quadraticCurveTo(r * 0.52, -r * 1.28, r * 0.82, -r * 0.82);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(-r * 0.05, r * 0.02);
      ctx.rotate(flap);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, r * 0.15, r * 0.68, r * 0.36, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, r * 0.18, r * 0.36, r * 0.18, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      if (sprite === 'parrot') {
        ctx.moveTo(r * 0.96, -r * 0.54);
        ctx.quadraticCurveTo(r * 1.56, -r * 0.42, r * 1.34, 0.08 * r);
        ctx.quadraticCurveTo(r * 1.12, -r * 0.18, r * 0.92, -r * 0.16);
      } else {
        ctx.moveTo(r * 0.98, -r * 0.48);
        ctx.lineTo(r * 1.52, -r * 0.28);
        ctx.lineTo(r * 0.95, -r * 0.14);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.68, -r * 0.44, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(r * 0.74, -r * 0.44, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'dragon') {
      ctx.rotate(this.playerTilt);
      ctx.save();
      ctx.rotate(-0.3 + flap * 0.85);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 1.1, -r * 1.2);
      ctx.lineTo(-r * 0.15, -r * 0.85);
      ctx.lineTo(r * 0.2, -r * 1.15);
      ctx.lineTo(r * 0.35, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 1.6, r * 0.1);
      ctx.quadraticCurveTo(-r * 0.7, -r * 0.4, r * 0.9, -r * 0.2);
      ctx.quadraticCurveTo(r * 1.35, 0, r * 0.9, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.6, r * 0.6, -r * 1.6, r * 0.1);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(r * 0.72, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'jet' || sprite === 'rocket' || sprite === 'ship') {
      const side = this.spec.mechanic === 'sky_dodge' || this.spec.mechanic === 'tap_fly';
      if (side) ctx.rotate(this.playerTilt);
      else ctx.rotate(-Math.PI * 0.5);

      const flame = r * (0.65 + 0.28 * Math.sin(this.animTime * 28));
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.3);
      ctx.lineTo(-r * 0.8 - flame, 0);
      ctx.lineTo(-r * 0.8, r * 0.3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(r * 0.1, 0);
      ctx.lineTo(-r * 0.9, -r * 1.05);
      ctx.lineTo(-r * 0.9, r * 1.05);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(r * 1.25, 0);
      ctx.quadraticCurveTo(r * 0.2, -r * 0.55, -r * 0.95, -r * 0.4);
      ctx.lineTo(-r * 0.95, r * 0.4);
      ctx.quadraticCurveTo(r * 0.2, r * 0.55, r * 1.25, 0);
      ctx.fill();

      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.ellipse(r * 0.35, 0, r * 0.34, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'fish') {
      ctx.rotate(this.playerTilt);
      const wag = Math.sin(this.animTime * 14) * r * 0.25;
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0);
      ctx.lineTo(-r * 1.45, -r * 0.6 + wag);
      ctx.lineTo(-r * 1.45, r * 0.6 + wag);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.5, -r * 0.16, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(r * 0.55, -r * 0.16, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'car') {
      ctx.rotate(this.playerTilt);
      // Nitro flame if boosting
      if (this.nitroActive) {
        const fl = r * (0.9 + 0.35 * Math.sin(this.animTime * 38));
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, r * 1.05);
        ctx.lineTo(-r * 0.25, r * 1.05 + fl);
        ctx.lineTo(-r * 0.08, r * 1.05);
        ctx.moveTo(r * 0.08, r * 1.05);
        ctx.lineTo(r * 0.25, r * 1.05 + fl);
        ctx.lineTo(r * 0.42, r * 1.05);
        ctx.fill();
      }
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-r * 0.94, -r * 0.78, r * 0.3, r * 0.5);
      ctx.fillRect(r * 0.64, -r * 0.78, r * 0.3, r * 0.5);
      ctx.fillRect(-r * 0.94, r * 0.28, r * 0.3, r * 0.5);
      ctx.fillRect(r * 0.64, r * 0.28, r * 0.3, r * 0.5);

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 1.15, r * 1.56, r * 2.3, 8);
      ctx.fill();

      // Racing stripe
      ctx.fillStyle = secondary;
      ctx.fillRect(-r * 0.12, -r * 1.12, r * 0.24, r * 2.24);

      // Tinted windshield
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.52, -r * 0.48, r * 1.04, r * 0.72, 4);
      ctx.fill();

      // Headlights
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-r * 0.6, -r * 1.15, r * 0.3, r * 0.16);
      ctx.fillRect(r * 0.3, -r * 1.15, r * 0.3, r * 0.16);
      ctx.restore();
      return;
    }

    if (sprite === 'hero' || sprite === 'wizard') {
      const flutter = Math.sin(this.animTime * 14) * r * 0.22;
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.1);
      ctx.lineTo(-r * 1.35, -r * 0.4 + flutter);
      ctx.lineTo(-r * 1.25, r * 0.55 - flutter);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.fill();

      if (sprite === 'wizard') {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, -r * 0.5);
        ctx.lineTo(r * 0.65, -r * 0.5);
        ctx.lineTo(0, -r * 1.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.15, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'cube') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(-r, -r, r * 2, r * 2, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private drawHazardSprite(
    sprite: GameSpecHazardSprite,
    e: Entity,
    primary: string,
    secondary: string
  ): void {
    if (
      this.drawSpriteSheet(
        this.spec.visuals.hazardSpriteSheet,
        e.x,
        e.y,
        e.r,
        e.vx > 20,
        e.phase ?? 0
      )
    ) {
      return;
    }
    if (this.spec.visuals.hazardRig) {
      this.drawVectorRig(this.spec.visuals.hazardRig, e.x, e.y, e.r, e.vx > 20);
      return;
    }

    const ctx = this.ctx;
    const r = e.r;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flap = Math.sin(this.animTime * 11 + (e.phase ?? 0)) * 0.55;

    if (sprite === 'octopus') {
      // Wiggling tentacles
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(3, r * 0.24);
      ctx.lineCap = 'round';
      for (let t = -2; t <= 2; t++) {
        const wave = Math.sin(this.animTime * 8 + t * 1.3) * r * 0.28;
        ctx.beginPath();
        ctx.moveTo(t * r * 0.28, r * 0.2);
        ctx.quadraticCurveTo(t * r * 0.42 + wave, r * 0.72, t * r * 0.36 - wave, r * 1.15);
        ctx.stroke();
      }
      // Mantle head
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-r * 0.26, -r * 0.1, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.26, -r * 0.1, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.1, r * 0.09, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.1, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'police') {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(-r * 0.8, -r * 1.1, r * 1.6, r * 2.2, 7);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-r * 0.78, -r * 0.35, r * 1.56, r * 0.72);
      // Flashing red/blue siren bar
      const flash = Math.floor(this.animTime * 10) % 2 === 0;
      ctx.fillStyle = flash ? '#EF4444' : '#3B82F6';
      ctx.fillRect(-r * 0.48, -r * 0.16, r * 0.45, r * 0.26);
      ctx.fillStyle = flash ? '#3B82F6' : '#EF4444';
      ctx.fillRect(r * 0.03, -r * 0.16, r * 0.45, r * 0.26);
      ctx.restore();
      return;
    }

    if (sprite === 'eagle') {
      if (e.vx > 20) ctx.scale(-1, 1);
      ctx.save();
      ctx.translate(r * 0.1, -r * 0.15);
      ctx.rotate(0.45 + flap * 0.75);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.4, -r * 1.55, r * 1.35, -r * 1.05);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.35, 0, r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(r * 0.65, 0);
      ctx.lineTo(r * 1.55, -r * 0.38);
      ctx.lineTo(r * 1.45, r * 0.38);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.62, 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(-r * 0.62, -r * 0.25, r * 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(r * 0.08, r * 0.05);
      ctx.rotate(-flap * 0.9);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(r * 0.2, r * 0.22, r * 0.85, r * 0.36, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, -r * 0.36);
      ctx.quadraticCurveTo(-r * 1.62, -r * 0.28, -r * 1.42, r * 0.14);
      ctx.quadraticCurveTo(-r * 1.2, -r * 0.12, -r * 0.98, -r * 0.08);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-r * 0.74, -r * 0.3, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-r * 0.78, -r * 0.3, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'shark') {
      if (e.vx > 20) ctx.scale(-1, 1);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.45);
      ctx.lineTo(r * 0.3, -r * 1.15);
      ctx.lineTo(r * 0.5, -r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.95, 0);
      ctx.lineTo(r * 1.65, -r * 0.6);
      ctx.lineTo(r * 1.65, r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.15, r * 0.24, r * 0.8, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-r * 0.72, -r * 0.12, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'missile') {
      const ang = Math.atan2(e.vy, e.vx);
      ctx.rotate(ang);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.28);
      ctx.lineTo(-r * 1.6, 0);
      ctx.lineTo(-r * 0.9, r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(-r * 0.95, -r * 0.36, r * 1.75, r * 0.72, 6);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(r * 0.75, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'meteor' || sprite === 'fireball') {
      ctx.rotate(this.animTime * 2.5 + (e.phase ?? 0));
      ctx.fillStyle = primary;
      ctx.beginPath();
      const sides = 7;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const rad = r * (i % 2 === 0 ? 1.05 : 0.78);
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.15, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'ghost') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.85, Math.PI, 0);
      ctx.lineTo(r * 0.85, r * 0.85);
      ctx.lineTo(r * 0.35, r * 0.55);
      ctx.lineTo(0, r * 0.85);
      ctx.lineTo(-r * 0.35, r * 0.55);
      ctx.lineTo(-r * 0.85, r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'car') {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(-r * 0.8, -r * 1.05, r * 1.6, r * 2.1, 7);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.roundRect(-r * 0.52, -r * 0.25, r * 1.04, r * 0.72, 4);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.lineTo(r * 1.05, 0);
    ctx.lineTo(0, r * 1.05);
    ctx.lineTo(-r * 1.05, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawTargetSprite(
    sprite: GameSpecTargetSprite,
    e: Entity,
    color: string
  ): void {
    const ctx = this.ctx;
    const r = e.r;
    const pulse = 1 + Math.sin(this.animTime * 6 + e.x * 0.05) * 0.08;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(pulse, pulse);

    if (sprite === 'nest') {
      // Cozy woven bird/duck nest with warm eggs
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 1.05, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.05, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.08, r * 0.26, r * 0.32, -0.2, 0, Math.PI * 2);
      ctx.ellipse(r * 0.24, -r * 0.06, r * 0.26, r * 0.32, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'flag') {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, r * 0.95);
      ctx.lineTo(-r * 0.35, -r * 0.95);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, -r * 0.92);
      ctx.lineTo(r * 0.92, -r * 0.52);
      ctx.lineTo(-r * 0.32, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'key') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-r * 0.35, 0, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.02, 0);
      ctx.lineTo(r * 0.85, 0);
      ctx.lineTo(r * 0.85, r * 0.35);
      ctx.moveTo(r * 0.52, 0);
      ctx.lineTo(r * 0.52, r * 0.28);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sprite === 'fruit') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.15, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(r * 0.25, -r * 0.82, r * 0.42, r * 0.22, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'feather') {
      ctx.rotate(-0.45);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, 0);
      ctx.lineTo(r * 0.9, 0);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sprite === 'star') {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 1.05 : r * 0.48;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'gem') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, -r * 0.15);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.85, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (sprite === 'bolt') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r);
      ctx.lineTo(-r * 0.6, r * 0.08);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.2, r);
      ctx.lineTo(r * 0.6, -r * 0.1);
      ctx.lineTo(0, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (sprite === 'ring') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private renderCustomAtmosphere(): void {
    const mode = this.spec.visuals.biomeAtmosphere;
    if (!mode || mode === 'default' || mode === 'clear') return;
    const ctx = this.ctx;
    const t = this.animTime;
    const w = this.width;
    const h = this.height;
    const accent = this.spec.theme.accent;

    ctx.save();
    if (mode === 'neon_grid') {
      const horizonY = h * 0.56;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const y = horizonY + Math.pow(i / 8, 1.65) * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const cols = 10;
      for (let c = -cols; c <= cols; c++) {
        const bottomX = w * 0.5 + (c / cols) * w * 1.45;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + (c / cols) * w * 0.16, horizonY);
        ctx.lineTo(bottomX, h);
        ctx.stroke();
      }
    } else if (mode === 'stars') {
      ctx.fillStyle = '#F8FAFC';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 97 + t * (6 + (i % 4) * 4)) % (w + 20)) - 10;
        const sy = (i * 53) % h;
        const twinkle = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.2 + i * 1.3));
        ctx.globalAlpha = twinkle;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3 === 0 ? 2.1 : 1.2), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'bubbles') {
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 22; i++) {
        const bx = ((i * 73) % w) + Math.sin(t * 1.6 + i) * 14;
        const by = h - (((t * (28 + (i % 5) * 9) + i * 47) % (h + 40)) - 20);
        const br = 3 + (i % 4) * 2.4;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (mode === 'embers') {
      for (let i = 0; i < 28; i++) {
        const ex = ((i * 61) % w) + Math.sin(t * 2.4 + i) * 18;
        const ey = h - (((t * (42 + (i % 5) * 12) + i * 51) % (h + 40)) - 20);
        ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 5 + i);
        ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FACC15';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'snow') {
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 34; i++) {
        const fx = ((i * 83) % w) + Math.sin(t * 1.4 + i) * 16;
        const fy = ((t * (26 + (i % 4) * 10) + i * 39) % (h + 24)) - 12;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'petals') {
      for (let i = 0; i < 24; i++) {
        const px = ((i * 89 + t * 24) % (w + 30)) - 15;
        const py = ((t * (22 + (i % 4) * 8) + i * 43) % (h + 30)) - 15;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * 1.5 + i);
        ctx.globalAlpha = 0.58;
        ctx.fillStyle = i % 2 === 0 ? '#FDA4AF' : '#FDE047';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (mode === 'rain') {
      ctx.strokeStyle = '#93C5FD';
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 59 - t * 60) % (w + 40) + w + 40) % (w + 40) - 20;
        const ry = ((t * (320 + (i % 4) * 45) + i * 37) % (h + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 14);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    const { theme, visuals } = this.spec;

    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = (this.shakeTimer / 0.22) * 5;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    this.renderEnvironment();
    this.renderCustomAtmosphere();

    const neonAlpha = Math.min(0.45, Math.max(0.05, this.visualSettings.studio.neonRim * 0.35));
    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = neonAlpha;
    ctx.lineWidth = 2 + this.visualSettings.studio.neonGlow * 3;
    ctx.strokeRect(2, 2, this.width - 4, this.height - 4);
    ctx.restore();

    if (this.spec.mechanic === 'tile_maze') {
      this.renderMazeBoard();
    } else if (this.spec.mechanic === 'road_racer') {
      this.renderCurvedRoad();
    } else if (this.spec.mechanic === 'platformer') {
      this.renderPlatforms();
    }

    if (this.spec.mechanic === 'target_flick' && this.pointerActive) {
      const dx = this.dragStartX - this.pointerX;
      const dy = this.dragStartY - this.pointerY;
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(this.px, this.py);
      ctx.lineTo(this.px + dx * 1.4, this.py + dy * 1.4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Entities
    for (const e of this.entities) {
      if (e.kind === 'gate') {
        const gw = e.w ?? 44;
        const gapY = e.gapY ?? 150;
        const gapH = e.gapH ?? 140;
        ctx.fillStyle = e.color ?? theme.hazardColor;
        ctx.beginPath();
        ctx.roundRect(e.x - gw * 0.5, -8, gw, gapY + 8, [0, 0, 8, 8]);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(e.x - gw * 0.5, gapY + gapH, gw, this.height - (gapY + gapH) + 8, [8, 8, 0, 0]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(e.x - gw * 0.5 - 3, gapY - 10, gw + 6, 8);
        ctx.fillRect(e.x - gw * 0.5 - 3, gapY + gapH + 2, gw + 6, 8);
      } else if (e.kind === 'brick') {
        const w = e.w ?? 40;
        const h = e.h ?? 18;
        ctx.fillStyle = e.color ?? theme.targetColor;
        ctx.beginPath();
        ctx.roundRect(e.x - w * 0.5, e.y - h * 0.5, w, h, 5);
        ctx.fill();
        if (e.hp > 1) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else if (e.kind === 'goal') {
        if (visuals.goalRig) {
          this.drawVectorRig(visuals.goalRig, e.x, e.y, e.r);
        } else {
          this.drawTargetSprite(visuals.goalSprite ?? 'flag', e, e.color ?? theme.accent);
        }
      } else if (e.kind === 'target') {
        if (visuals.targetRig) {
          this.drawVectorRig(visuals.targetRig, e.x, e.y, e.r);
        } else {
          this.drawTargetSprite(visuals.targetSprite, e, e.color ?? theme.targetColor);
        }
      } else if (e.kind === 'powerup') {
        const pKind = e.powerUpKind ?? 'shield';
        const pMeta = POWERUP_META[pKind];
        const pulse = 1 + Math.sin(this.animTime * 7 + (e.phase ?? 0)) * 0.12;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.scale(pulse, pulse);
        // Outer glowing ring
        ctx.strokeStyle = pMeta.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 3, 0, Math.PI * 2);
        ctx.stroke();
        // Dark crisp core
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pMeta.color;
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
        // Crisp 3-letter icon tag
        ctx.fillStyle = pMeta.color;
        ctx.font = '800 9px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pMeta.shortTag, 0, 0.5);
        ctx.restore();
      } else if (e.kind === 'hazard') {
        if (e.isEnemyProjectile) {
          ctx.save();
          ctx.fillStyle = e.color ?? '#FDE047';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        } else if (e.isSecondaryEnemy && this.spec.secondaryEnemy) {
          const sec = this.spec.secondaryEnemy;
          // Distinct elite ring under secondary enemy
          ctx.save();
          ctx.strokeStyle = sec.secondaryColor;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          if (sec.rig) {
            this.drawVectorRig(sec.rig, e.x, e.y, e.r, e.vx > 20);
          } else {
            this.drawHazardSprite(sec.sprite, e, sec.color, sec.secondaryColor);
          }
        } else {
          this.drawHazardSprite(
            visuals.hazardSprite,
            e,
            e.color ?? theme.hazardColor,
            visuals.hazardSecondaryColor
          );
        }
        // Crystalline freeze overlay when Freeze Foes buff is active
        if (this.freezeTimer > 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = e.color ?? '#FFFFFF';
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active Player Aura Effects (Magnet, Speed Surge, Shield)
    const drawR =
      this.spec.mechanic === 'tile_maze'
        ? Math.max(11, this.getMazeMetrics().cellSize * 0.38)
        : this.spec.player.size;
    if (this.magnetTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(this.px, this.py, drawR + 24 + Math.sin(this.animTime * 8) * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this.speedSurgeTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.arc(this.px, this.py, drawR + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player
    const blinkSkip = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0;
    if (!blinkSkip) {
      this.drawPlayerSprite(
        visuals.playerSprite,
        this.px,
        this.py,
        drawR,
        theme.playerColor,
        visuals.playerSecondaryColor,
        theme.accent
      );
      if (this.shieldCharges > 0) {
        ctx.save();
        ctx.strokeStyle = '#22D3EE';
        ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(this.px, this.py, drawR + 7 + Math.sin(this.animTime * 6) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Subtle Slow-Mo edge tint
    if (this.slowMoTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.45)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, this.width - 6, this.height - 6);
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Score callouts
    ctx.font = '800 13px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.max(0, c.life / 0.75);
      ctx.fillStyle = '#0F172A';
      ctx.fillText(c.text, c.x + 1, c.y + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.globalAlpha = 1;

    // Subtle rule trigger banner at top of canvas
    if (this.activeRuleToast) {
      const alpha = Math.min(1, this.activeRuleToast.life * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 11px ui-monospace, SFMono-Regular, monospace';
      const label = this.activeRuleToast.text;
      const tw = ctx.measureText(label).width + 20;
      const bx = (this.width - tw) * 0.5;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
      ctx.strokeStyle = this.activeRuleToast.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(bx, 10, tw, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.activeRuleToast.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, this.width * 0.5, 22);
      ctx.restore();
    }

    ctx.restore();
  }

  private buildHudSnapshot(): GameSpecHudSnapshot {
    const winScore = this.spec.scoring.winScore;
    const timeLimit = this.spec.scoring.timeLimitSec;
    let progressRatio = 0;
    if (this.spec.mechanic === 'road_racer') {
      progressRatio = Math.min(1, this.raceDist / Math.max(100, this.spec.abilities.raceDistance));
    } else if (this.spec.mechanic === 'tile_maze' || this.spec.mechanic === 'platformer') {
      progressRatio = Math.min(1, (this.wave - 1) / 3);
    } else if (winScore > 0) {
      progressRatio = Math.min(1, this.score / winScore);
    }

    const activeBuffs: ActiveBuffHudItem[] = [];
    if (this.shieldCharges > 0) {
      activeBuffs.push({
        id: 'shield',
        label: `Shield ×${this.shieldCharges}`,
        shortTag: `SHD×${this.shieldCharges}`,
        remainingSec: this.shieldCharges,
        color: POWERUP_META.shield.color,
      });
    }
    if (this.freezeTimer > 0) {
      activeBuffs.push({
        id: 'freeze',
        label: 'Freeze',
        shortTag: `ICE ${Math.ceil(this.freezeTimer)}s`,
        remainingSec: Math.ceil(this.freezeTimer),
        color: POWERUP_META.freeze.color,
      });
    }
    if (this.magnetTimer > 0) {
      activeBuffs.push({
        id: 'magnet',
        label: 'Magnet',
        shortTag: `MAG ${Math.ceil(this.magnetTimer)}s`,
        remainingSec: Math.ceil(this.magnetTimer),
        color: POWERUP_META.magnet.color,
      });
    }
    if (this.slowMoTimer > 0) {
      activeBuffs.push({
        id: 'slow_mo',
        label: 'Slow-Mo',
        shortTag: `SLO ${Math.ceil(this.slowMoTimer)}s`,
        remainingSec: Math.ceil(this.slowMoTimer),
        color: POWERUP_META.slow_mo.color,
      });
    }
    if (this.speedSurgeTimer > 0) {
      activeBuffs.push({
        id: 'speed_surge',
        label: 'Surge',
        shortTag: `SPD ${Math.ceil(this.speedSurgeTimer)}s`,
        remainingSec: Math.ceil(this.speedSurgeTimer),
        color: POWERUP_META.speed_surge.color,
      });
    }

    return {
      score: this.score,
      lives: this.lives,
      maxLives: this.spec.player.lives,
      streak: this.streak,
      wave: this.wave,
      progressRatio,
      timeRemainingSec: timeLimit > 0 ? Math.max(0, Math.ceil(timeLimit - this.elapsed)) : null,
      status: this.status,
      hasInteracted: this.hasInteracted,
      nitroRatio: this.spec.mechanic === 'road_racer' ? this.nitroCharge : undefined,
      speedKmh: this.spec.mechanic === 'road_racer' ? this.currentSpeedKmh : undefined,
      hasKey: this.spec.mechanic === 'tile_maze' ? this.mazeHasKey : undefined,
      needsKey: this.spec.mechanic === 'tile_maze' ? Boolean(this.maze?.keyCell) : undefined,
      activeBuffs,
    };
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 75) return;
    this.lastHudPush = now;
    this.onHud(this.buildHudSnapshot());
  }
}
