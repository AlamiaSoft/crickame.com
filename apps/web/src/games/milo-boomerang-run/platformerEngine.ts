import { soundEngine } from '../arcade-pack/soundEngine';
import {
  getCastDef,
  getWorldDef,
  loadWorldCastPrefs,
  saveWorldCastPrefs,
  type TrickshotCastId,
  type TrickshotWorldId,
} from '../trickshot-core/worldCastCatalog';
import {
  renderCollectibleItem,
  renderExitVault,
  renderHazardSpikes,
  renderPlatform25D,
  renderPlatformerBoomerang,
  renderPlatformerEnemy,
  renderPlatformerHero,
  renderPlatformerParallax,
} from './platformerArt';
import { PLATFORMER_LEVELS } from './platformerLevels';
import type {
  BoomerangFlightState,
  PlatformerClearPayload,
  PlatformerEnemyKind,
  PlatformerHudSnapshot,
  PlatformerLevelDef,
  PlatformerPhase,
  PlatformerThrowMode,
} from './platformerTypes';

interface LiveMovingPlatform {
  bx: number;
  by: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  speed: number;
  phase: number;
}

interface LiveEnemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PlatformerEnemyKind;
  patrolMinX: number;
  patrolMaxX: number;
  speed: number;
  facing: 1 | -1;
  jumpTimer: number;
  alive: boolean;
  hitFlash: number;
}

interface LiveCollectible {
  id: number;
  x: number;
  y: number;
  kind: 'coin' | 'key';
  collected: boolean;
  magnetized: boolean;
}

interface LiveBoomerang {
  state: BoomerangFlightState;
  mode: PlatformerThrowMode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  originX: number;
  originY: number;
  curveSign: 1 | -1;
  flightTime: number;
  apexTime: number;
  baseSpeed: number;
  turnRate: number;
  orbitAngle: number;
  orbitRadiusX: number;
  orbitRadiusY: number;
  orbitRevsDone: number;
  distTraveled: number;
  maxRange: number;
  hoverTimer: number;
  hoverMax: number;
  trail: Array<{ x: number; y: number }>;
  pogoCooldown: number;
  caughtOnce: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ZipGhost {
  x: number;
  y: number;
  life: number;
}

export type TouchAction = 'left' | 'right' | 'jump';

const PLAYER_HALF_W = 13;
const PLAYER_HALF_H = 20;
const GRAVITY = 1480;
const MOVE_SPEED = 325;
const JUMP_VEL = -565;
const POGO_VEL = -655;
const HOVER_DURATION = 2.45;
const BOOMERANG_SPEED = 780;
const BOOMERANG_RETURN_SPEED = 880;
const BOOMERANG_RANGE = 590;
const LOB_GRAVITY = 760;

export class RangPlatformerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: PlatformerHudSnapshot) => void;
  private onStageClear: (payload: PlatformerClearPayload) => void;

  private worldId: TrickshotWorldId;
  private castId: TrickshotCastId;
  private width = 960;
  private height = 640;
  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;
  private attractMode = false;
  private attractTimer = 0;
  private attractJumpTimer = 0;
  private attractJumpHold = 0;
  private attractThrowTimer = 0;

  private phase: PlatformerPhase = 'LEVEL_SELECT';
  private level: PlatformerLevelDef = PLATFORMER_LEVELS[0];

  // Player state
  private px = 100;
  private py = 590;
  private pvx = 0;
  private pvy = 0;
  private facing: 1 | -1 = 1;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private wallSlideDir: -1 | 0 | 1 = 0;
  private hp = 3;
  private maxHp = 3;
  private invulnTimer = 0;
  private zipReady = true;
  private catchStreak = 0;
  private bestCatchStreak = 0;
  private boostTimer = 0;

  // Boomerang state
  private throwMode: PlatformerThrowMode = 'arc';
  private rang: LiveBoomerang = {
    state: 'READY',
    mode: 'arc',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    originX: 0,
    originY: 0,
    curveSign: 1,
    flightTime: 0,
    apexTime: 0.72,
    baseSpeed: BOOMERANG_SPEED,
    turnRate: 4.1,
    orbitAngle: 0,
    orbitRadiusX: 210,
    orbitRadiusY: 145,
    orbitRevsDone: 0,
    distTraveled: 0,
    maxRange: BOOMERANG_RANGE,
    hoverTimer: 0,
    hoverMax: HOVER_DURATION,
    trail: [],
    pogoCooldown: 0,
    caughtOnce: false,
  };

  // World entities
  private movingPlatforms: LiveMovingPlatform[] = [];
  private enemies: LiveEnemy[] = [];
  private collectibles: LiveCollectible[] = [];
  private sparks: Spark[] = [];
  private texts: FloatingText[] = [];
  private zipGhosts: ZipGhost[] = [];

  // Stage metrics
  private score = 0;
  private elapsedSec = 0;
  private earnedStars = 0;
  private gotGoldTime = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private shakeTimer = 0;

  // Camera
  private camX = 0;
  private camY = 0;
  private viewScale = 1;

  // Input state
  private keys = new Set<string>();
  private touchState: Record<TouchAction, boolean> = {
    left: false,
    right: false,
    jump: false,
  };
  private pointerScreenX = 480;
  private pointerScreenY = 300;
  private pointerActive = false;
  private throwHoldActive = false;
  private throwHoldTime = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: PlatformerHudSnapshot) => void,
    onStageClear: (payload: PlatformerClearPayload) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Platformer 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    this.onStageClear = onStageClear;

    const prefs = loadWorldCastPrefs();
    this.worldId = prefs.worldId;
    this.castId = prefs.castId;

    this.handleResize();
    this.loadLevelData(PLATFORMER_LEVELS[0]);
    this.bindEvents();
    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setWorld(worldId: TrickshotWorldId, pairDefaultCast = true): void {
    this.worldId = worldId;
    if (pairDefaultCast) {
      this.castId = getWorldDef(worldId).defaultCastId;
    }
    saveWorldCastPrefs({ worldId: this.worldId, castId: this.castId });
    const w = getWorldDef(this.worldId);
    const c = getCastDef(this.castId);
    this.showBanner(`${w.name} · ${c.name}`, 1.6);
    this.emitHud();
  }

  public setCast(castId: TrickshotCastId): void {
    this.castId = castId;
    saveWorldCastPrefs({ worldId: this.worldId, castId: this.castId });
    const c = getCastDef(this.castId);
    this.showBanner(`Cast: ${c.name}`, 1.5);
    this.emitHud();
  }

  public previewLevel(levelId: number): void {
    const def =
      PLATFORMER_LEVELS.find((l) => l.id === levelId) ?? PLATFORMER_LEVELS[0];
    this.loadLevelData(def);
    this.phase = 'LEVEL_SELECT';
    this.emitHud();
  }

  public setAttractMode(active: boolean): void {
    this.attractMode = active;
    this.attractTimer = 0;
    this.attractJumpTimer = 0;
    this.attractJumpHold = 0;
    this.attractThrowTimer = 0;
    if (active) {
      this.startLevel(1);
      this.bannerText = null;
      this.bannerTimer = 0;
      this.setTouchInput('right', true);
    } else {
      this.setTouchInput('right', false);
      this.setTouchInput('jump', false);
    }
  }

  public startLevel(levelId: number): void {
    soundEngine.unlock();
    const def =
      PLATFORMER_LEVELS.find((l) => l.id === levelId) ?? PLATFORMER_LEVELS[0];
    this.loadLevelData(def);
    this.phase = 'PLAYING';
    this.showBanner(`Stage ${def.id} · ${def.name}`, 2.0);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.keys.clear();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public returnLevelSelect(): void {
    this.phase = 'LEVEL_SELECT';
    this.keys.clear();
    this.loadLevelData(this.level);
    this.emitHud();
  }

  public setTouchInput(action: TouchAction, active: boolean): void {
    if (action === 'jump' && active && !this.touchState.jump) {
      this.jumpBufferTimer = 0.14;
    }
    if (action === 'jump' && !active && this.pvy < -220) {
      this.pvy *= 0.62;
    }
    this.touchState[action] = active;
  }

  public setThrowMode(mode: PlatformerThrowMode): void {
    if (this.throwMode === mode) return;
    this.throwMode = mode;
    const label =
      mode === 'orbit'
        ? 'Orbital Halo — 360° Sweeping Orbit'
        : mode === 'lob'
          ? 'Projectile Lob — High Parabolic Arc'
          : 'Wide Arc — Sweeping Teardrop Curve';
    this.showBanner(label, 1.3);
    this.emitHud();
  }

  public cycleThrowMode(step: 1 | -1 = 1, clamp = false): void {
    const order: PlatformerThrowMode[] = ['arc', 'orbit', 'lob'];
    const idx = order.indexOf(this.throwMode);
    const nextIdx = clamp
      ? Math.max(0, Math.min(order.length - 1, idx + step))
      : (idx + step + order.length) % order.length;
    this.setThrowMode(order[nextIdx]);
  }

  public triggerThrowOrRecall(): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (this.rang.state === 'READY') {
      const aimAngle = this.facing === 1 ? -0.06 : Math.PI + 0.06;
      this.throwBoomerang(aimAngle);
    } else if (this.rang.state === 'OUTBOUND' || this.rang.state === 'HOVERING') {
      this.startBoomerangReturn();
    }
  }

  public triggerHoverLock(): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (this.rang.state === 'READY') {
      // Quick short toss straight ahead & immediately hover for instant Pogo!
      const angle = this.facing === 1 ? -0.18 : Math.PI + 0.18;
      this.throwBoomerang(angle, 165);
    } else if (this.rang.state === 'OUTBOUND' || this.rang.state === 'RETURNING') {
      this.enterBoomerangHover();
    }
  }

  public triggerZipRecall(): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    this.performZipRecall();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Keep crisp 2.5D scale so 760px world fits comfortably on both mobile & 1440px desktop
    this.viewScale = Math.max(0.68, Math.min(1.18, this.height / 740));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
      return;
    }
    if (k === 'r') {
      if (this.phase === 'PLAYING' || this.phase === 'STAGE_FAILED') {
        this.startLevel(this.level.id);
      }
      return;
    }
    if (this.phase !== 'PLAYING') return;

    if (
      k === ' ' ||
      k === 'arrowup' ||
      k === 'arrowdown' ||
      k === 'arrowleft' ||
      k === 'arrowright'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keys.has(k);
    this.keys.add(k);

    if (!wasDown) {
      if (k === 'w' || k === 'arrowup' || k === ' ') {
        this.jumpBufferTimer = 0.14;
        soundEngine.unlock();
      } else if (k === 'j' || k === 'f' || k === 'z') {
        soundEngine.unlock();
        if (this.rang.state === 'READY') {
          let aimAngle = this.facing === 1 ? -0.05 : Math.PI + 0.05;
          if (this.keys.has('w') || this.keys.has('arrowup')) {
            aimAngle = this.facing === 1 ? -0.58 : Math.PI + 0.58;
          }
          this.throwBoomerang(aimAngle);
          this.throwHoldActive = true;
          this.throwHoldTime = 0;
        } else if (
          this.rang.state === 'OUTBOUND' ||
          this.rang.state === 'HOVERING'
        ) {
          this.startBoomerangReturn();
        }
      } else if (k === 'k' || k === 'x') {
        this.triggerHoverLock();
      } else if (k === 'shift' || k === 'e') {
        this.performZipRecall();
      } else if (k === '1') {
        this.setThrowMode('arc');
      } else if (k === '2') {
        this.setThrowMode('orbit');
      } else if (k === '3') {
        this.setThrowMode('lob');
      } else if (k === 'q') {
        this.cycleThrowMode(1, false);
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase === 'PLAYING' && Math.abs(e.deltaY) >= 4) {
      e.preventDefault();
      this.cycleThrowMode(e.deltaY > 0 ? 1 : -1, true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if ((k === 'w' || k === 'arrowup' || k === ' ') && this.pvy < -220) {
      this.pvy *= 0.62;
    }
    if (k === 'j' || k === 'f' || k === 'z') {
      this.throwHoldActive = false;
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.phase === 'PLAYING') {
      e.preventDefault();
      this.performZipRecall();
    }
  };

  private screenToWorld(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      wx: this.camX + sx / this.viewScale,
      wy: this.camY + sy / this.viewScale,
      sx,
      sy,
    };
  }

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerScreenX = e.clientX - rect.left;
    this.pointerScreenY = e.clientY - rect.top;
    this.pointerActive = true;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (e.button === 2) {
      this.performZipRecall();
      return;
    }

    const pt = this.screenToWorld(e.clientX, e.clientY);
    this.pointerScreenX = pt.sx;
    this.pointerScreenY = pt.sy;
    this.pointerActive = true;

    if (this.rang.state === 'READY') {
      const angle = Math.atan2(pt.wy - (this.py - 4), pt.wx - this.px);
      this.facing = Math.cos(angle) >= 0 ? 1 : -1;
      const clickDist = Math.hypot(pt.wx - this.px, pt.wy - (this.py - 4));
      this.throwBoomerang(
        angle,
        Math.max(195, Math.min(BOOMERANG_RANGE, clickDist * 1.08))
      );
      this.throwHoldActive = true;
      this.throwHoldTime = 0;
    } else if (this.rang.state === 'OUTBOUND') {
      // Tap again while outbound to lock Hover-Pogo right on the spot!
      this.enterBoomerangHover();
    } else if (this.rang.state === 'HOVERING') {
      // Tap while hovering to snap back with Golden Return Magnet!
      this.startBoomerangReturn();
    }
  };

  private handlePointerUp = () => {
    this.throwHoldActive = false;
  };

  private loadLevelData(def: PlatformerLevelDef) {
    this.level = def;
    this.px = def.spawn.x;
    this.py = def.spawn.y;
    this.pvx = 0;
    this.pvy = 0;
    this.facing = 1;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.wallSlideDir = 0;
    this.hp = this.maxHp;
    this.invulnTimer = 0;
    this.zipReady = true;
    this.catchStreak = 0;
    this.bestCatchStreak = 0;
    this.boostTimer = 0;
    this.score = 0;
    this.elapsedSec = 0;
    this.earnedStars = 0;
    this.gotGoldTime = false;
    this.sparks = [];
    this.texts = [];
    this.zipGhosts = [];

    this.rang = {
      state: 'READY',
      mode: this.throwMode,
      x: this.px,
      y: this.py,
      vx: 0,
      vy: 0,
      originX: this.px,
      originY: this.py - 4,
      curveSign: 1,
      flightTime: 0,
      apexTime: 0.72,
      baseSpeed: BOOMERANG_SPEED,
      turnRate: 4.1,
      orbitAngle: 0,
      orbitRadiusX: 210,
      orbitRadiusY: 145,
      orbitRevsDone: 0,
      distTraveled: 0,
      maxRange: BOOMERANG_RANGE,
      hoverTimer: 0,
      hoverMax: HOVER_DURATION,
      trail: [],
      pogoCooldown: 0,
      caughtOnce: false,
    };

    this.movingPlatforms = def.movingPlatforms.map((m) => ({
      bx: m.x,
      by: m.y,
      x: m.x,
      y: m.y,
      prevX: m.x,
      prevY: m.y,
      w: m.w,
      h: m.h,
      dx: m.dx,
      dy: m.dy,
      speed: m.speed,
      phase: m.phase ?? 0,
    }));

    this.enemies = def.enemies.map((e, idx) => ({
      id: idx + 1,
      x: e.x,
      y: e.y,
      vx: (e.facing ?? -1) * (e.speed ?? 80),
      vy: 0,
      kind: e.kind,
      patrolMinX: e.patrolMinX,
      patrolMaxX: e.patrolMaxX,
      speed: e.speed ?? 80,
      facing: e.facing ?? -1,
      jumpTimer: 1.0 + (idx % 3) * 0.4,
      alive: true,
      hitFlash: 0,
    }));

    this.collectibles = def.collectibles.map((c, idx) => ({
      id: idx + 1,
      x: c.x,
      y: c.y,
      kind: c.kind,
      collected: false,
      magnetized: false,
    }));

    this.camX = 0;
    this.camY = Math.max(0, def.worldHeight - this.height / this.viewScale);
  }

  private throwBoomerang(angle: number, customRange?: number) {
    const mode = this.throwMode;
    const spd = this.boostTimer > 0 ? BOOMERANG_SPEED * 1.18 : BOOMERANG_SPEED;
    const range = Math.max(170, Math.min(BOOMERANG_RANGE, customRange ?? BOOMERANG_RANGE * 0.86));
    const dirSign: 1 | -1 = Math.cos(angle) >= 0 ? 1 : -1;

    this.rang.state = 'OUTBOUND';
    this.rang.mode = mode;
    this.rang.originX = this.px;
    this.rang.originY = this.py - 4;
    this.rang.curveSign = dirSign;
    this.rang.flightTime = 0;
    this.rang.distTraveled = 0;
    this.rang.maxRange = range;
    this.rang.baseSpeed = spd;
    this.rang.hoverTimer = 0;
    this.rang.pogoCooldown = 0;
    this.rang.orbitRevsDone = 0;

    if (mode === 'orbit') {
      // Wide elliptical orbital halo tracking Milo dynamically
      const rx = Math.max(170, Math.min(285, range * 0.62));
      this.rang.orbitRadiusX = rx;
      this.rang.orbitRadiusY = rx * 0.66;
      this.rang.orbitAngle = angle;
      this.rang.apexTime = 1.65;
      this.rang.turnRate = 5.4;
      this.rang.x = this.px + Math.cos(angle) * 26;
      this.rang.y = this.py - 6 + Math.sin(angle) * 26;
      this.rang.vx = Math.cos(angle) * spd;
      this.rang.vy = Math.sin(angle) * spd;
    } else if (mode === 'lob') {
      // High ballistic parabolic projectile arc that clears tall obstacles & shields
      const lobSpd = spd * 1.06;
      this.rang.apexTime = Math.max(0.42, Math.min(1.08, range / (lobSpd * 0.72)));
      this.rang.turnRate = 3.2;
      this.rang.x = this.px + Math.cos(angle) * 20;
      this.rang.y = this.py - 8 + Math.sin(angle) * 20;
      this.rang.vx = Math.cos(angle) * lobSpd;
      this.rang.vy = Math.sin(angle) * lobSpd - 265;
    } else {
      // Wide sweeping teardrop boomerang arc (arches gracefully over cover, sweeps low on return!)
      const launchAngle = angle - dirSign * 0.25;
      const apexTime = Math.max(0.38, Math.min(1.12, range / (spd * 0.68)));
      this.rang.apexTime = apexTime;
      this.rang.turnRate = (Math.PI * 0.94) / apexTime;
      this.rang.x = this.px + Math.cos(launchAngle) * 20;
      this.rang.y = this.py - 6 + Math.sin(launchAngle) * 20;
      this.rang.vx = Math.cos(launchAngle) * spd * 1.06;
      this.rang.vy = Math.sin(launchAngle) * spd * 1.06;
    }

    this.rang.trail = [{ x: this.px, y: this.py - 4 }];
    soundEngine.playAirRifleShot();
    this.spawnSparks(
      this.rang.x,
      this.rang.y,
      mode === 'orbit' ? '#C084FC' : '#FB923C',
      10
    );
    this.emitHud();
  }

  private enterBoomerangHover() {
    if (this.rang.state === 'HOVERING' || this.rang.state === 'READY') return;
    this.rang.state = 'HOVERING';
    this.rang.vx = 0;
    this.rang.vy = 0;
    this.rang.hoverTimer = this.rang.hoverMax;
    soundEngine.playTinDing();
    this.spawnSparks(this.rang.x, this.rang.y, '#38BDF8', 12);
    this.texts.push({
      x: this.rang.x,
      y: this.rang.y - 24,
      text: 'HOVER POGO!',
      color: '#38BDF8',
      life: 0.85,
      maxLife: 0.85,
    });
    this.emitHud();
  }

  private startBoomerangReturn() {
    if (this.rang.state === 'RETURNING' || this.rang.state === 'READY') return;
    this.rang.state = 'RETURNING';
    soundEngine.playTinDing();
    this.spawnSparks(this.rang.x, this.rang.y, '#FACC15', 10);
    this.emitHud();
  }

  private performZipRecall() {
    if (this.rang.state === 'READY' || !this.zipReady) return;

    // Create electric afterimage trail along the zip path!
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      this.zipGhosts.push({
        x: this.px + (this.rang.x - this.px) * f,
        y: this.py + (this.rang.y - this.py) * f,
        life: 0.28 - f * 0.08,
      });
    }

    // Clamp target destination gently if boomerang is inside a grate/thin ceiling
    const targetX = Math.max(
      24,
      Math.min(this.level.worldWidth - 24, this.rang.x)
    );
    const targetY = Math.max(40, Math.min(this.level.worldHeight - 40, this.rang.y));

    // Only teleport if destination isn't deeply embedded inside a solid block/grate
    const blocked = this.level.platforms.some(
      (p) =>
        (p.kind ?? 'solid') !== 'oneway' &&
        targetX + PLAYER_HALF_W > p.x + 2 &&
        targetX - PLAYER_HALF_W < p.x + p.w - 2 &&
        targetY + PLAYER_HALF_H > p.y + 2 &&
        targetY - PLAYER_HALF_H < p.y + p.h - 2
    );

    if (blocked) {
      this.showBanner('Zip blocked by wall/grate — pull boomerang clear first!', 1.2);
      this.startBoomerangReturn();
      return;
    }

    this.px = targetX;
    this.py = targetY;
    this.pvy = -340; // Crisp graceful aerial hop out of the zip!
    this.pvx = this.facing * 180;
    this.zipReady = false;
    this.rang.state = 'READY';
    this.rang.trail = [];
    this.catchStreak += 1;
    this.bestCatchStreak = Math.max(this.bestCatchStreak, this.catchStreak);
    this.boostTimer = 2.0;
    this.shakeTimer = 0.1;

    soundEngine.playMelaBell();
    this.spawnSparks(this.px, this.py, '#38BDF8', 20);
    this.texts.push({
      x: this.px,
      y: this.py - 30,
      text: 'ZIP-RECALL!',
      color: '#38BDF8',
      life: 0.9,
      maxLife: 0.9,
    });
    this.emitHud();
  }

  private showBanner(text: string, duration = 1.8) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 230;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: 2.2 + Math.random() * 3.2,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
      });
    }
  }

  private loop = (ts: number) => {
    if (this.destroyed) return;
    const rawDt = Math.min(0.033, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.update(rawDt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.phase === 'PAUSED') return;
    this.time += dt;

    if (this.attractMode) {
      this.attractTimer += dt;
      this.attractJumpTimer += dt;
      this.attractThrowTimer += dt;
      if (this.phase === 'PLAYING') {
        this.setTouchInput('right', true);
        if (this.attractJumpTimer >= 1.4) {
          this.attractJumpTimer = 0;
          this.attractJumpHold = 0.18;
          this.setTouchInput('jump', true);
        } else if (this.attractJumpHold > 0) {
          this.attractJumpHold = Math.max(0, this.attractJumpHold - dt);
          if (this.attractJumpHold === 0) {
            this.setTouchInput('jump', false);
          }
        }
        if (this.attractThrowTimer >= 1.6) {
          this.attractThrowTimer = 0;
          this.triggerThrowOrRecall();
        }
      }
      if (this.phase !== 'PLAYING' || this.attractTimer >= 7.5) {
        this.startLevel(1);
        this.bannerText = null;
        this.bannerTimer = 0;
        this.attractTimer = 0;
        this.attractJumpTimer = 0;
        this.attractJumpHold = 0;
        this.attractThrowTimer = 0;
        this.setTouchInput('right', true);
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Move platforms continuously (also nice in LEVEL_SELECT preview!)
    for (const mp of this.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      const osc = Math.sin(this.time * mp.speed + mp.phase);
      mp.x = mp.bx + mp.dx * osc;
      mp.y = mp.by + mp.dy * osc;
    }

    if (this.phase !== 'PLAYING') {
      this.updateCamera(dt);
      this.updateFx(dt);
      return;
    }

    this.elapsedSec += dt;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.rang.pogoCooldown > 0) {
      this.rang.pogoCooldown = Math.max(0, this.rang.pogoCooldown - dt);
    }

    // Hold-Throw triggers Hover-Pogo automatically once boomerang flies a bit!
    if (this.throwHoldActive && this.rang.state === 'OUTBOUND') {
      this.throwHoldTime += dt;
      if (this.throwHoldTime >= 0.22 && this.rang.distTraveled >= 90) {
        this.enterBoomerangHover();
        this.throwHoldActive = false;
      }
    }

    // 1. Player horizontal input
    const moveLeft =
      this.keys.has('a') || this.keys.has('arrowleft') || this.touchState.left;
    const moveRight =
      this.keys.has('d') || this.keys.has('arrowright') || this.touchState.right;
    const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    if (dir !== 0) {
      this.facing = dir > 0 ? 1 : -1;
      const accel = this.grounded ? 2600 : 1850;
      const targetVx = dir * MOVE_SPEED;
      if (this.pvx < targetVx) {
        this.pvx = Math.min(targetVx, this.pvx + accel * dt);
      } else {
        this.pvx = Math.max(targetVx, this.pvx - accel * dt);
      }
    } else {
      const decel = this.grounded ? 2400 : 820;
      if (Math.abs(this.pvx) <= decel * dt) this.pvx = 0;
      else this.pvx -= Math.sign(this.pvx) * decel * dt;
    }

    // 2. Coyote time & Jump buffer
    if (this.grounded) {
      this.coyoteTimer = 0.12;
      this.zipReady = true;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.pvy = JUMP_VEL;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        soundEngine.playWoodThud();
        this.spawnSparks(this.px, this.py + PLAYER_HALF_H, '#FDE68A', 6);
      } else if (this.wallSlideDir !== 0) {
        // Crisp Wall-Jump!
        this.pvy = JUMP_VEL * 0.94;
        this.pvx = -this.wallSlideDir * MOVE_SPEED * 1.05;
        this.facing = (-this.wallSlideDir) as 1 | -1;
        this.wallSlideDir = 0;
        this.jumpBufferTimer = 0;
        this.zipReady = true;
        soundEngine.playWoodThud();
        this.spawnSparks(this.px, this.py, '#FDE68A', 8);
      }
    }

    // 3. Gravity & Wall-slide clamp
    this.pvy += GRAVITY * dt;
    if (this.wallSlideDir !== 0 && this.pvy > 190) {
      this.pvy = 190;
    }
    this.pvy = Math.min(820, this.pvy);

    // 4. Move Player & Resolve Collisions (solid + oneway + grates + moving platforms)
    this.moveAndCollidePlayer(dt);

    // 5. Update Boomerang (Outbound -> Hover-Pogo -> Golden Return Magnet!)
    this.updateBoomerang(dt);

    // 6. Update Enemies & Combat
    this.updateEnemies(dt);

    // 7. Update Collectibles (Direct Pickup + Golden Return Magnet Pull!)
    this.updateCollectibles(dt);

    // 8. Hazard Spikes & Pit Respawn
    for (const sp of this.level.spikes) {
      if (
        this.px + PLAYER_HALF_W - 4 > sp.x &&
        this.px - PLAYER_HALF_W + 4 < sp.x + sp.w &&
        this.py + PLAYER_HALF_H > sp.y + 4 &&
        this.py - PLAYER_HALF_H < sp.y + sp.h
      ) {
        this.damagePlayer('SPIKE HIT!');
        break;
      }
    }
    if (this.py > this.level.worldHeight + 90) {
      this.damagePlayer('FELL!');
    }

    // 9. Exit Vault Check
    const keysLeft = this.collectibles.filter(
      (c) => c.kind === 'key' && !c.collected
    ).length;
    if (
      keysLeft === 0 &&
      Math.hypot(this.px - this.level.exit.x, this.py - (this.level.exit.y - 36)) < 44
    ) {
      this.completeStage();
      return;
    }

    this.updateCamera(dt);
    this.updateFx(dt);
    this.emitHud();
  }

  private moveAndCollidePlayer(dt: number) {
    // Horizontal movement
    this.px += this.pvx * dt;
    this.wallSlideDir = 0;

    for (const p of this.level.platforms) {
      if ((p.kind ?? 'solid') === 'oneway') continue;
      if (
        this.px + PLAYER_HALF_W > p.x &&
        this.px - PLAYER_HALF_W < p.x + p.w &&
        this.py + PLAYER_HALF_H > p.y + 2 &&
        this.py - PLAYER_HALF_H < p.y + p.h - 2
      ) {
        if (this.pvx > 0) {
          this.px = p.x - PLAYER_HALF_W;
          if (!this.grounded && (p.kind ?? 'solid') === 'solid') {
            this.wallSlideDir = 1;
          }
        } else if (this.pvx < 0) {
          this.px = p.x + p.w + PLAYER_HALF_W;
          if (!this.grounded && (p.kind ?? 'solid') === 'solid') {
            this.wallSlideDir = -1;
          }
        }
        this.pvx = 0;
      }
    }

    // Vertical movement
    const prevBottom = this.py + PLAYER_HALF_H;
    this.py += this.pvy * dt;
    this.grounded = false;

    for (const p of this.level.platforms) {
      const kind = p.kind ?? 'solid';
      const overlapX =
        this.px + PLAYER_HALF_W - 2 > p.x &&
        this.px - PLAYER_HALF_W + 2 < p.x + p.w;
      if (!overlapX) continue;

      if (kind === 'oneway') {
        if (
          this.pvy >= 0 &&
          prevBottom <= p.y + 8 &&
          this.py + PLAYER_HALF_H >= p.y
        ) {
          this.py = p.y - PLAYER_HALF_H;
          this.pvy = 0;
          this.grounded = true;
        }
      } else {
        if (
          this.py + PLAYER_HALF_H > p.y &&
          this.py - PLAYER_HALF_H < p.y + p.h
        ) {
          if (this.pvy > 0) {
            this.py = p.y - PLAYER_HALF_H;
            this.pvy = 0;
            this.grounded = true;
          } else if (this.pvy < 0) {
            this.py = p.y + p.h + PLAYER_HALF_H;
            this.pvy = 0;
          }
        }
      }
    }

    // Moving platforms (carry player smoothly!)
    for (const mp of this.movingPlatforms) {
      const overlapX =
        this.px + PLAYER_HALF_W - 2 > mp.x &&
        this.px - PLAYER_HALF_W + 2 < mp.x + mp.w;
      if (
        overlapX &&
        this.pvy >= 0 &&
        prevBottom <= mp.prevY + 12 &&
        this.py + PLAYER_HALF_H >= mp.y
      ) {
        this.py = mp.y - PLAYER_HALF_H;
        this.px += mp.x - mp.prevX;
        this.pvy = 0;
        this.grounded = true;
      }
    }
  }

  private updateBoomerang(dt: number) {
    const r = this.rang;
    if (r.state === 'READY') return;

    if (r.state === 'OUTBOUND') {
      r.flightTime += dt;

      if (r.mode === 'orbit') {
        // Dynamic wide elliptical orbit tracking Milo smoothly as he moves & jumps!
        const expand = Math.min(1, r.flightTime / 0.16);
        const easeExpand = 1 - Math.pow(1 - expand, 3);
        const dAng = r.curveSign * r.turnRate * dt;
        r.orbitAngle += dAng;
        r.orbitRevsDone += Math.abs(dAng) / (Math.PI * 2);

        const prevX = r.x;
        const prevY = r.y;
        const targetX =
          this.px + Math.cos(r.orbitAngle) * r.orbitRadiusX * easeExpand;
        const targetY =
          this.py - 10 + Math.sin(r.orbitAngle) * r.orbitRadiusY * easeExpand;
        r.x = targetX;
        r.y = targetY;
        r.vx = (r.x - prevX) / Math.max(0.001, dt);
        r.vy = (r.y - prevY) / Math.max(0.001, dt);
        r.distTraveled += Math.hypot(r.x - prevX, r.y - prevY);

        if (r.orbitRevsDone >= 1.45) {
          if (this.throwHoldActive) {
            this.enterBoomerangHover();
          } else {
            this.startBoomerangReturn();
          }
        }
      } else if (r.mode === 'lob') {
        // Ballistic gravity-curved parabolic projectile trajectory!
        r.vy += LOB_GRAVITY * dt;
        const stepX = r.vx * dt;
        const stepY = r.vy * dt;
        r.x += stepX;
        r.y += stepY;
        r.distTraveled += Math.hypot(stepX, stepY);

        // Solid walls bounce/trigger curved return — GRATES let boomerang slice through!
        for (const p of this.level.platforms) {
          const kind = p.kind ?? 'solid';
          if (kind !== 'solid') continue;
          if (
            r.x + 11 > p.x &&
            r.x - 11 < p.x + p.w &&
            r.y + 11 > p.y &&
            r.y - 11 < p.y + p.h
          ) {
            this.spawnSparks(r.x, r.y, '#FACC15', 12);
            soundEngine.playWoodThud();
            this.startBoomerangReturn();
            break;
          }
        }

        if (r.state === 'OUTBOUND' && r.flightTime >= r.apexTime) {
          if (this.throwHoldActive) {
            this.enterBoomerangHover();
          } else {
            this.startBoomerangReturn();
          }
        }
      } else {
        // Wide sweeping teardrop boomerang curve (never a straight line!)
        const apexFrac = Math.min(1, r.flightTime / r.apexTime);
        const curvePower = 0.78;
        const curveExp = 2.8;
        const turnWeight =
          1 -
          curvePower +
          curvePower * (curveExp + 1) * Math.pow(apexFrac, curveExp);
        let heading = Math.atan2(r.vy, r.vx);
        heading += r.curveSign * r.turnRate * turnWeight * dt;

        const speedMult = 1.06 - 0.2 * Math.pow(apexFrac, 2.2);
        const spd = r.baseSpeed * speedMult;
        r.vx = Math.cos(heading) * spd;
        r.vy = Math.sin(heading) * spd;

        const stepX = r.vx * dt;
        const stepY = r.vy * dt;
        r.x += stepX;
        r.y += stepY;
        r.distTraveled += Math.hypot(stepX, stepY);

        // Solid walls trigger curved return — GRATES let the boomerang fly RIGHT THROUGH!
        for (const p of this.level.platforms) {
          const kind = p.kind ?? 'solid';
          if (kind !== 'solid') continue;
          if (
            r.x + 11 > p.x &&
            r.x - 11 < p.x + p.w &&
            r.y + 11 > p.y &&
            r.y - 11 < p.y + p.h
          ) {
            this.spawnSparks(r.x, r.y, '#FACC15', 12);
            soundEngine.playWoodThud();
            this.startBoomerangReturn();
            break;
          }
        }

        if (r.state === 'OUTBOUND' && r.flightTime >= r.apexTime * 0.92) {
          if (this.throwHoldActive) {
            this.enterBoomerangHover();
          } else {
            this.startBoomerangReturn();
          }
        }
      }
    } else if (r.state === 'HOVERING') {
      r.hoverTimer = Math.max(0, r.hoverTimer - dt);
      if (r.hoverTimer <= 0) {
        this.startBoomerangReturn();
      }
    } else if (r.state === 'RETURNING') {
      // Sweeping curved aerodynamic homing return back to Milo's hands!
      const dx = this.px - r.x;
      const dy = this.py - 6 - r.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toHome = Math.atan2(dy, dx);
      let heading =
        Math.hypot(r.vx, r.vy) > 40 ? Math.atan2(r.vy, r.vx) : toHome;
      let diff = toHome - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const swirlFade = Math.min(1, dist / 150);
      const steer = Math.max(-7.5 * dt, Math.min(7.5 * dt, diff * 7.2 * dt));
      heading += steer + r.curveSign * 0.72 * swirlFade * dt;

      const retSpeed = BOOMERANG_RETURN_SPEED + Math.min(180, dist * 0.22);
      r.vx = Math.cos(heading) * retSpeed;
      r.vy = Math.sin(heading) * retSpeed;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      if (dist <= 34) {
        r.state = 'READY';
        r.trail = [];
        this.catchStreak += 1;
        this.bestCatchStreak = Math.max(this.bestCatchStreak, this.catchStreak);
        if (!this.grounded) {
          // Mid-air clean catch bonus!
          this.zipReady = true;
          this.boostTimer = 2.4;
          this.score += 50;
          this.texts.push({
            x: this.px,
            y: this.py - 32,
            text: `AIR CATCH ×${this.catchStreak}!`,
            color: '#4ADE80',
            life: 0.9,
            maxLife: 0.9,
          });
        }
        soundEngine.playTinDing();
        this.spawnSparks(this.px, this.py - 4, '#FACC15', 10);
        return;
      }
    }

    // HOVER-POGO BOUNCE CHECK! Jump onto your wider spinning boomerang anytime!
    if (
      (r.state === 'HOVERING' || r.state === 'OUTBOUND' || r.state === 'RETURNING') &&
      r.pogoCooldown <= 0 &&
      this.pvy > -40
    ) {
      const dx = Math.abs(this.px - r.x);
      const dy = this.py + PLAYER_HALF_H - r.y;
      if (dx <= 40 && dy >= -14 && dy <= 28) {
        this.pvy = POGO_VEL;
        this.grounded = false;
        this.zipReady = true;
        r.pogoCooldown = 0.24;
        if (r.state === 'HOVERING') {
          r.hoverTimer = Math.max(r.hoverTimer, 0.55);
        }
        this.score += 75;
        soundEngine.playMelaBell();
        this.spawnSparks(r.x, r.y, '#38BDF8', 18);
        this.texts.push({
          x: r.x,
          y: r.y - 26,
          text: 'POGO BOOST!',
          color: '#38BDF8',
          life: 0.85,
          maxLife: 0.85,
        });
      }
    }

    r.trail.push({ x: r.x, y: r.y });
    if (r.trail.length > 28) r.trail.shift();
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Patrol movement
      e.x += e.vx * dt;
      if (e.x <= e.patrolMinX) {
        e.x = e.patrolMinX;
        e.facing = 1;
        e.vx = Math.abs(e.speed);
      } else if (e.x >= e.patrolMaxX) {
        e.x = e.patrolMaxX;
        e.facing = -1;
        e.vx = -Math.abs(e.speed);
      }

      // Jumper hop cycle
      if (e.kind === 'jumper') {
        e.jumpTimer -= dt;
        if (e.jumpTimer <= 0 && e.vy === 0) {
          e.vy = -340;
          e.jumpTimer = 1.65;
        }
        if (e.vy !== 0) {
          const baseY = this.level.enemies[e.id - 1]?.y ?? e.y;
          e.vy += 1000 * dt;
          e.y += e.vy * dt;
          if (e.y >= baseY) {
            e.y = baseY;
            e.vy = 0;
          }
        }
      }

      // Wider Boomerang hit check!
      if (this.rang.state !== 'READY') {
        const d = Math.hypot(this.rang.x - e.x, this.rang.y - e.y);
        if (d <= 36) {
          const isReturnPower =
            this.rang.state === 'RETURNING' ||
            (this.rang.mode === 'orbit' && this.rang.orbitRevsDone >= 0.45);
          const hitFromBehind =
            (e.facing === 1 && this.rang.x < e.x) ||
            (e.facing === -1 && this.rang.x > e.x);

          if (e.kind === 'shield' && !isReturnPower && !hitFromBehind) {
            // Frontal Tin-Can Shield blocks outbound throw!
            e.hitFlash = 0.8;
            soundEngine.playWoodThud();
            this.spawnSparks(e.x + e.facing * 14, e.y, '#CBD5E1', 12);
            this.texts.push({
              x: e.x,
              y: e.y - 34,
              text: 'SHIELD! BACKSTAB ON RETURN',
              color: '#FACC15',
              life: 1.0,
              maxLife: 1.0,
            });
            this.startBoomerangReturn();
          } else {
            e.alive = false;
            const bonus = e.kind === 'shield' ? 250 : 120;
            this.score += bonus;
            this.shakeTimer = 0.14;
            soundEngine.playBalloonPop();
            this.spawnSparks(e.x, e.y, isReturnPower ? '#FACC15' : '#FB7185', 22);
            const castCall = getCastDef(this.castId).killCallout;
            this.texts.push({
              x: e.x,
              y: e.y - 26,
              text: e.kind === 'shield' ? 'BACKSTAB! +250' : `${castCall} +120`,
              color: isReturnPower ? '#FACC15' : '#FB7185',
              life: 0.95,
              maxLife: 0.95,
            });
            continue;
          }
        }
      }

      // Player contact (stomp from above vs damage)
      const pdx = Math.abs(this.px - e.x);
      const pdy = this.py - e.y;
      if (pdx < 24 && Math.abs(pdy) < 28) {
        if (this.pvy > 40 && pdy < -8 && e.kind !== 'shield') {
          // Stomp bounce!
          e.alive = false;
          this.pvy = -440;
          this.zipReady = true;
          this.score += 100;
          soundEngine.playBalloonPop();
          this.spawnSparks(e.x, e.y, '#FB923C', 16);
          this.texts.push({
            x: e.x,
            y: e.y - 24,
            text: 'STOMP! +100',
            color: '#FDE047',
            life: 0.85,
            maxLife: 0.85,
          });
        } else {
          this.damagePlayer(e.kind === 'shield' ? 'TIN-CAN BASH!' : 'OUCH!');
        }
      }
    }
  }

  private updateCollectibles(dt: number) {
    const r = this.rang;
    const magnetActive =
      r.state === 'RETURNING' ||
      r.state === 'HOVERING' ||
      (r.state === 'OUTBOUND' && r.mode === 'orbit' && r.orbitRevsDone >= 0.35);

    for (const c of this.collectibles) {
      if (c.collected) continue;

      // Return-Magnet pulls Keys & Cheese/Coins through grates straight to boomerang & Milo!
      if (magnetActive) {
        const dRang = Math.hypot(r.x - c.x, r.y - c.y);
        if (dRang <= 128) {
          c.magnetized = true;
        }
      } else if (r.state === 'OUTBOUND') {
        const dRang = Math.hypot(r.x - c.x, r.y - c.y);
        if (dRang <= 42) {
          c.magnetized = true;
        }
      }

      if (c.magnetized) {
        const targetX = r.state !== 'READY' ? r.x : this.px;
        const targetY = r.state !== 'READY' ? r.y : this.py - 6;
        const dx = targetX - c.x;
        const dy = targetY - c.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pullSpd = 880;
        c.x += (dx / dist) * Math.min(dist, pullSpd * dt);
        c.y += (dy / dist) * Math.min(dist, pullSpd * dt);
      }

      // Collected when reaching Milo!
      const dPlayer = Math.hypot(this.px - c.x, this.py - c.y);
      if (dPlayer <= 30) {
        c.collected = true;
        if (c.kind === 'key') {
          this.score += 300;
          soundEngine.playMelaBell();
          this.spawnSparks(this.px, this.py - 10, '#FACC15', 22);
          const remainingKeys = this.collectibles.filter(
            (x) => x.kind === 'key' && !x.collected
          ).length;
          this.texts.push({
            x: this.px,
            y: this.py - 34,
            text: remainingKeys === 0 ? 'EXIT UNLOCKED!' : 'KEY FETCHED!',
            color: '#FACC15',
            life: 1.15,
            maxLife: 1.15,
          });
          if (remainingKeys === 0) {
            this.showBanner('Exit Vault Unlocked — Race to the Door!', 2.2);
          }
        } else {
          this.score += 50;
          soundEngine.playTinDing();
          this.spawnSparks(c.x, c.y, '#FDE047', 8);
        }
      }
    }
  }

  private damagePlayer(label: string) {
    if (this.invulnTimer > 0) return;
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = 1.4;
    this.catchStreak = 0;
    this.shakeTimer = 0.22;
    soundEngine.playPlasticSnap();
    this.spawnSparks(this.px, this.py, '#FB7185', 16);
    this.texts.push({
      x: this.px,
      y: this.py - 28,
      text: label,
      color: '#FB7185',
      life: 0.9,
      maxLife: 0.9,
    });

    if (this.hp <= 0) {
      this.phase = 'STAGE_FAILED';
      this.emitHud();
      return;
    }

    // Gentle safe respawn hop if player fell into pit or spikes
    if (this.py > this.level.worldHeight - 40) {
      this.px = this.level.spawn.x;
      this.py = this.level.spawn.y;
      this.pvx = 0;
      this.pvy = 0;
      this.rang.state = 'READY';
    } else {
      this.pvy = -380;
      this.pvx = -this.facing * 220;
    }
    this.emitHud();
  }

  private completeStage() {
    this.phase = 'STAGE_CLEAR';
    this.gotGoldTime = this.elapsedSec <= this.level.parTimeSec;
    const coinsTotal = this.collectibles.filter((c) => c.kind === 'coin').length;
    const coinsGot = this.collectibles.filter(
      (c) => c.kind === 'coin' && c.collected
    ).length;
    const allCoins = coinsTotal === 0 || coinsGot >= coinsTotal;
    this.earnedStars =
      this.gotGoldTime && (this.hp === this.maxHp || allCoins)
        ? 3
        : this.gotGoldTime || this.hp >= 2
          ? 2
          : 1;
    soundEngine.playMelaBell();
    if (!this.attractMode) {
      this.onStageClear({
        levelId: this.level.id,
        stars: this.earnedStars,
        elapsedSec: Math.round(this.elapsedSec * 10) / 10,
        gotGoldTime: this.gotGoldTime,
      });
    }
    this.emitHud();
  }

  private updateCamera(dt: number) {
    const viewW = this.width / this.viewScale;
    const viewH = this.height / this.viewScale;
    const lookAhead = this.phase === 'PLAYING' ? this.facing * 90 : 120;
    const targetX = Math.max(
      0,
      Math.min(
        Math.max(0, this.level.worldWidth - viewW),
        this.px - viewW * 0.42 + lookAhead
      )
    );
    const targetY = Math.max(
      0,
      Math.min(
        Math.max(0, this.level.worldHeight - viewH + 36),
        this.py - viewH * 0.56
      )
    );
    const lerp = Math.min(1, dt * 6.5);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;
  }

  private updateFx(dt: number) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.93;
      sp.vy *= 0.93;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.life -= dt;
      ft.y -= 34 * dt;
      if (ft.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.zipGhosts.length - 1; i >= 0; i--) {
      this.zipGhosts[i].life -= dt;
      if (this.zipGhosts[i].life <= 0) this.zipGhosts.splice(i, 1);
    }
  }

  private render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // 1. Multi-layer 2.5D parallax background
    renderPlatformerParallax(ctx, w, h, this.camX, this.worldId, this.time);

    ctx.save();
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 8 : 0;
    ctx.scale(this.viewScale, this.viewScale);
    ctx.translate(-this.camX + shakeX, -this.camY + shakeY);

    // 2. Static 2.5D Platforms, Shelves & Boomerang-Permeable Grates
    for (const p of this.level.platforms) {
      renderPlatform25D(ctx, p.x, p.y, p.w, p.h, p.kind ?? 'solid', this.worldId);
    }

    // 3. Moving Platforms + Subtle Rail Track
    for (const mp of this.movingPlatforms) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mp.bx - mp.dx + mp.w * 0.5, mp.by - mp.dy + mp.h * 0.5);
      ctx.lineTo(mp.bx + mp.dx + mp.w * 0.5, mp.by + mp.dy + mp.h * 0.5);
      ctx.stroke();
      ctx.restore();
      renderPlatform25D(ctx, mp.x, mp.y, mp.w, mp.h, 'oneway', this.worldId);
    }

    // 4. Hazard Spikes
    for (const sp of this.level.spikes) {
      renderHazardSpikes(ctx, sp.x, sp.y, sp.w, sp.h, this.worldId);
    }

    // 5. Exit Vault Door
    const keysLeft = this.collectibles.filter(
      (c) => c.kind === 'key' && !c.collected
    ).length;
    renderExitVault(
      ctx,
      this.level.exit.x,
      this.level.exit.y,
      keysLeft === 0,
      keysLeft,
      this.time
    );

    // 6. Keys & Cheese/Coins
    for (const c of this.collectibles) {
      if (c.collected) continue;
      renderCollectibleItem(
        ctx,
        c.x,
        c.y,
        c.kind,
        this.castId,
        c.magnetized,
        this.time
      );
    }

    // 7. Live curved / orbital / parabolic trajectory preview when Boomerang is ready!
    if (
      this.phase === 'PLAYING' &&
      this.rang.state === 'READY' &&
      this.pointerActive
    ) {
      this.renderBoomerangAimPreview(ctx);
    }

    // 8. Zip-Recall Electric Afterimages
    for (const g of this.zipGhosts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, g.life / 0.28) * 0.55;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Enemies (Cheese Syndicate Scout, Tin-Can Shield, Jumper)
    for (const e of this.enemies) {
      if (!e.alive) continue;
      renderPlatformerEnemy(
        ctx,
        e.x,
        e.y,
        e.facing,
        e.kind,
        e.hitFlash,
        this.castId,
        this.time
      );
    }

    // 10. Hero (Milo & selectable casts)
    renderPlatformerHero(
      ctx,
      this.px,
      this.py,
      this.facing,
      this.pvx,
      this.pvy,
      this.grounded,
      this.rang.state === 'READY',
      this.invulnTimer,
      this.castId,
      this.worldId,
      this.time
    );

    // 11. Active Spinning Boomerang (Hover-Pogo ring + Return Magnet / Orbital aura)
    if (this.rang.state !== 'READY') {
      renderPlatformerBoomerang(
        ctx,
        this.rang.x,
        this.rang.y,
        this.rang.state,
        this.rang.hoverMax > 0 ? this.rang.hoverTimer / this.rang.hoverMax : 0,
        this.rang.trail,
        this.castId,
        this.time,
        this.rang.mode === 'orbit' && this.rang.state === 'OUTBOUND'
      );
    }

    // 12. Sparks & Floating Callouts
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const ft of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderBoomerangAimPreview(ctx: CanvasRenderingContext2D) {
    const wx = this.camX + this.pointerScreenX / this.viewScale;
    const wy = this.camY + this.pointerScreenY / this.viewScale;
    const dx = wx - this.px;
    const dy = wy - (this.py - 4);
    const angle = Math.atan2(dy, dx);
    const clickDist = Math.hypot(dx, dy);
    const range = Math.max(195, Math.min(BOOMERANG_RANGE, clickDist * 1.08));
    const dirSign: 1 | -1 = Math.cos(angle) >= 0 ? 1 : -1;
    const spd = this.boostTimer > 0 ? BOOMERANG_SPEED * 1.18 : BOOMERANG_SPEED;

    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -this.time * 46;
    ctx.lineCap = 'round';

    if (this.throwMode === 'orbit') {
      const rx = Math.max(170, Math.min(285, range * 0.62));
      const ry = rx * 0.66;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(this.px, this.py - 10, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Starting orbital marker dot on the ellipse rim
      const sx = this.px + Math.cos(angle) * rx;
      const sy = this.py - 10 + Math.sin(angle) * ry;
      ctx.setLineDash([]);
      ctx.fillStyle = '#C084FC';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Simulate WYSIWYG curved outbound + curved golden return for 'arc' or 'lob'
    const simDt = 0.012;
    let simX = this.px;
    let simY = this.py - 6;
    let simVx = 0;
    let simVy = 0;
    let apexTime = 0.7;
    let turnRate = 4;

    if (this.throwMode === 'lob') {
      const lobSpd = spd * 1.06;
      apexTime = Math.max(0.42, Math.min(1.08, range / (lobSpd * 0.72)));
      simX = this.px + Math.cos(angle) * 20;
      simY = this.py - 8 + Math.sin(angle) * 20;
      simVx = Math.cos(angle) * lobSpd;
      simVy = Math.sin(angle) * lobSpd - 265;
    } else {
      const launchAngle = angle - dirSign * 0.25;
      apexTime = Math.max(0.38, Math.min(1.12, range / (spd * 0.68)));
      turnRate = (Math.PI * 0.94) / apexTime;
      simX = this.px + Math.cos(launchAngle) * 20;
      simY = this.py - 6 + Math.sin(launchAngle) * 20;
      simVx = Math.cos(launchAngle) * spd * 1.06;
      simVy = Math.sin(launchAngle) * spd * 1.06;
    }

    const pts: Array<{ x: number; y: number; returning: boolean }> = [
      { x: this.px, y: this.py - 6, returning: false },
      { x: simX, y: simY, returning: false },
    ];
    let returning = false;
    let t = 0;
    let apexPt: { x: number; y: number } | null = null;
    let maxDistSq = -1;

    for (let i = 0; i < 160; i++) {
      t += simDt;
      if (!returning) {
        if (this.throwMode === 'lob') {
          simVy += LOB_GRAVITY * simDt;
        } else {
          const apexFrac = Math.min(1, t / apexTime);
          const turnWeight = 0.22 + 0.78 * 3.8 * Math.pow(apexFrac, 2.8);
          let heading = Math.atan2(simVy, simVx);
          heading += dirSign * turnRate * turnWeight * simDt;
          const curSpd = spd * (1.06 - 0.2 * Math.pow(apexFrac, 2.2));
          simVx = Math.cos(heading) * curSpd;
          simVy = Math.sin(heading) * curSpd;
        }
        simX += simVx * simDt;
        simY += simVy * simDt;

        // Check solid wall hit during outbound preview
        let hitSolid = false;
        for (const p of this.level.platforms) {
          if ((p.kind ?? 'solid') !== 'solid') continue;
          if (
            simX + 11 > p.x &&
            simX - 11 < p.x + p.w &&
            simY + 11 > p.y &&
            simY - 11 < p.y + p.h
          ) {
            hitSolid = true;
            break;
          }
        }
        if (
          hitSolid ||
          t >= (this.throwMode === 'lob' ? apexTime : apexTime * 0.92)
        ) {
          returning = true;
        }
      } else {
        const rdx = this.px - simX;
        const rdy = this.py - 6 - simY;
        const dist = Math.hypot(rdx, rdy) || 1;
        if (dist <= 34) {
          pts.push({ x: this.px, y: this.py - 6, returning: true });
          break;
        }
        const toHome = Math.atan2(rdy, rdx);
        let heading =
          Math.hypot(simVx, simVy) > 40 ? Math.atan2(simVy, simVx) : toHome;
        let diff = toHome - heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const swirlFade = Math.min(1, dist / 150);
        const steer = Math.max(-7.5 * simDt, Math.min(7.5 * simDt, diff * 7.2 * simDt));
        heading += steer + dirSign * 0.72 * swirlFade * simDt;
        const retSpeed = BOOMERANG_RETURN_SPEED + Math.min(180, dist * 0.22);
        simVx = Math.cos(heading) * retSpeed;
        simVy = Math.sin(heading) * retSpeed;
        simX += simVx * simDt;
        simY += simVy * simDt;
      }

      const dSq = (simX - this.px) ** 2 + (simY - (this.py - 6)) ** 2;
      if (dSq > maxDistSq) {
        maxDistSq = dSq;
        apexPt = { x: simX, y: simY };
      }
      if (i % 2 === 0) {
        pts.push({ x: simX, y: simY, returning });
      }
    }

    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      ctx.strokeStyle = p1.returning
        ? 'rgba(250, 204, 21, 0.78)'
        : this.throwMode === 'lob'
          ? 'rgba(56, 189, 248, 0.74)'
          : 'rgba(251, 146, 60, 0.76)';
      ctx.lineWidth = p1.returning ? 2.8 : 2.3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    if (apexPt) {
      ctx.setLineDash([]);
      ctx.translate(apexPt.x, apexPt.y);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeRect(-4, -4, 8, 8);
    }
    ctx.restore();
  }

  private emitHud() {
    const keysTotal = this.collectibles.filter((c) => c.kind === 'key').length;
    const keysCollected = this.collectibles.filter(
      (c) => c.kind === 'key' && c.collected
    ).length;
    const coinsTotal = this.collectibles.filter((c) => c.kind === 'coin').length;
    const coinsCollected = this.collectibles.filter(
      (c) => c.kind === 'coin' && c.collected
    ).length;
    const enemiesRemaining = this.enemies.filter((e) => e.alive).length;

    this.onHudUpdate({
      phase: this.phase,
      worldId: this.worldId,
      castId: this.castId,
      levelId: this.level.id,
      levelName: this.level.name,
      chapterLabel: this.level.chapterLabel,
      hint: this.level.hint,
      hp: this.hp,
      maxHp: this.maxHp,
      keysCollected,
      keysTotal,
      coinsCollected,
      coinsTotal,
      enemiesRemaining,
      enemiesTotal: this.enemies.length,
      score: this.score,
      elapsedSec: this.elapsedSec,
      parTimeSec: this.level.parTimeSec,
      catchStreak: this.catchStreak,
      bestCatchStreak: this.bestCatchStreak,
      boomerangState: this.rang.state,
      throwMode: this.throwMode,
      hoverRatio:
        this.rang.state === 'HOVERING'
          ? Math.max(0, this.rang.hoverTimer / this.rang.hoverMax)
          : 0,
      zipReady: this.zipReady,
      earnedStars: this.earnedStars,
      gotGoldTime: this.gotGoldTime,
      hasNextLevel: this.level.id < PLATFORMER_LEVELS.length,
      totalLevels: PLATFORMER_LEVELS.length,
      bannerText: this.bannerText,
    });
  }
}
