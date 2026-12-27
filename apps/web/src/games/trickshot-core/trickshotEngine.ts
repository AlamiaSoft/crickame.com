import { soundEngine } from '../arcade-pack/soundEngine';
import { CanvasClipRecorder } from './clipRecorder';
import {
  BEAM_BADGE,
  BEAM_HEX,
  BOOMERANG_ARC_PROFILES,
  closestPointOnSegment,
  computeArenaRect,
  createBoomerangKinematics,
  raycastWalls,
  reflectVec,
  stepBoomerangMotion,
  traceBoomerangPreview,
  traceSightlinePreview,
  type BoomerangKinematics,
  type LiveBumperNode,
  type LivePortalGate,
  type LivePrismNode,
  type LiveWallSegment,
} from './trickshotGeometry';
import { TRICKSHOT_LEVELS_BY_GAME } from './trickshotLevels';
import type {
  ArenaRect,
  BeamColor,
  BoomerangArcStyle,
  PortalPlacementMode,
  TrickshotClearPayload,
  TrickshotGameId,
  TrickshotHudSnapshot,
  TrickshotLevelDef,
  TrickshotPhase,
  Vec2,
} from './trickshotTypes';
import {
  getCastDef,
  getWorldDef,
  loadWorldCastPrefs,
  saveWorldCastPrefs,
  type TrickshotCastId,
  type TrickshotWorldId,
} from './worldCastCatalog';
import {
  renderCastHero,
  renderCastProjectile,
  renderCastTarget,
  renderWorldArenaSurface,
  renderWorldOuterBackdrop,
  renderWorldWall,
} from './worldCastRenderer';

interface LiveTarget {
  id: number;
  bx: number;
  by: number;
  x: number;
  y: number;
  radius: number;
  colorLock: BeamColor;
  armored: boolean;
  requiredPower: number;
  sonarReveal: number;
  patrolDx: number;
  patrolDy: number;
  patrolSpeed: number;
  alive: boolean;
  hitFlash: number;
}

interface ActiveProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BeamColor;
  overcharged: boolean;
  escalationLevel: number;
  bumperCooldown: number;
  bouncesLeft: number;
  bouncesMade: number;
  portalJumps: number;
  portalCooldown: number;
  prismIgnoreId: number;
  boomerang?: BoomerangKinematics;
  alive: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface SonarWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  color: string;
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

interface CustomPortalOverride {
  xNorm: number;
  yNorm: number;
  nx: number;
  ny: number;
}

interface ReplayRedirectEvent {
  kind: 'hit' | 'manual';
  flightTime: number;
  angle: number;
}

interface ReplayRecord {
  angle: number;
  startTime: number;
  redirects: ReplayRedirectEvent[];
  reachFactor?: number;
  curveDir?: 1 | -1;
  arcStyle?: BoomerangArcStyle;
  customPortals?: Partial<Record<'A' | 'B', CustomPortalOverride>>;
  bladeSplitTime?: number;
}

const GAME_VISUAL_THEMES: Record<
  TrickshotGameId,
  {
    bgTop: string;
    bgBot: string;
    arenaFill: string;
    grid: string;
    border: string;
    wall: string;
    mirror: string;
    accent: string;
    shotSpeed: number;
  }
> = {
  whistle: {
    bgTop: '#160B12',
    bgBot: '#240F1C',
    arenaFill: '#1B0D16',
    grid: 'rgba(251, 113, 133, 0.08)',
    border: '#FB7185',
    wall: '#64748B',
    mirror: '#F472B6',
    accent: '#FACC15',
    shotSpeed: 840,
  },
  prism: {
    bgTop: '#0B0F24',
    bgBot: '#151234',
    arenaFill: '#101028',
    grid: 'rgba(167, 139, 250, 0.085)',
    border: '#A855F7',
    wall: '#475569',
    mirror: '#38BDF8',
    accent: '#F8FAFC',
    shotSpeed: 920,
  },
  portal: {
    bgTop: '#07131D',
    bgBot: '#0B1F2E',
    arenaFill: '#091824',
    grid: 'rgba(34, 211, 238, 0.085)',
    border: '#22D3EE',
    wall: '#64748B',
    mirror: '#38BDF8',
    accent: '#F97316',
    shotSpeed: 890,
  },
  boomerang: {
    bgTop: '#161108',
    bgBot: '#241B0D',
    arenaFill: '#1B140A',
    grid: 'rgba(251, 191, 36, 0.08)',
    border: '#F59E0B',
    wall: '#64748B',
    mirror: '#38BDF8',
    accent: '#FACC15',
    shotSpeed: 760,
  },
  pinball: {
    bgTop: '#160A24',
    bgBot: '#24103B',
    arenaFill: '#1B0C2E',
    grid: 'rgba(250, 204, 21, 0.085)',
    border: '#FACC15',
    wall: '#64748B',
    mirror: '#F472B6',
    accent: '#FACC15',
    shotSpeed: 840,
  },
  sonar: {
    bgTop: '#020912',
    bgBot: '#041422',
    arenaFill: '#030D17',
    grid: 'rgba(34, 211, 238, 0.06)',
    border: '#22D3EE',
    wall: '#38BDF8',
    mirror: '#67E8F9',
    accent: '#22D3EE',
    shotSpeed: 900,
  },
  bladeboomerang: {
    bgTop: '#1A0B0E',
    bgBot: '#291115',
    arenaFill: '#1E0D11',
    grid: 'rgba(251, 113, 133, 0.085)',
    border: '#F43F5E',
    wall: '#64748B',
    mirror: '#38BDF8',
    accent: '#FB7185',
    shotSpeed: 790,
  },
};

const REDIRECT_DURATION = 4.2;

export class TrickshotPackEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private gameId: TrickshotGameId;
  private worldId: TrickshotWorldId;
  private castId: TrickshotCastId;
  private onHudUpdate: (snap: TrickshotHudSnapshot) => void;
  private onStageClear: (payload: TrickshotClearPayload) => void;

  private width = 960;
  private height = 640;
  private arena: ArenaRect = { x: 80, y: 80, w: 800, h: 480 };
  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;

  private phase: TrickshotPhase = 'LEVEL_SELECT';
  private level: TrickshotLevelDef;
  private targets: LiveTarget[] = [];
  private shots: ActiveProjectile[] = [];
  private sparks: Spark[] = [];
  private texts: FloatingText[] = [];
  private nextProjId = 1;

  private shotsLeft = 3;
  private lastShotBounces = 0;
  private lastShotKills = 0;
  private portalJumpsMade = 0;
  private earnedStars = 0;
  private isOneShotClear = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Whistle Arrow mid-flight redirect freeze & glowing ribbon state
  private redirectActive = false;
  private redirectTimer = 0;
  private redirectsLeft = 0;
  private redirectAngle = 0;
  private redirectProjId = -1;
  private redirectTriggerKind: 'hit' | 'manual' = 'manual';
  private redirectArmedForCommit = false;
  private whistleChainCount = 0;
  private whistleShotTime = 0;
  private whistleRibbon: Array<{ x: number; y: number; overcharged: boolean }> =
    [];
  private whistleTurnNodes: Array<{ x: number; y: number; overcharged: boolean }> =
    [];
  private currentShotRedirects: ReplayRedirectEvent[] = [];
  private replayRedirectIdx = 0;

  // Aim & smooth bounds-clamped cinematic camera
  private aimAngle = 0;
  private aimReach = 0.78;
  private boomerangCurveDir: 1 | -1 = 1;
  private boomerangArcStyle: BoomerangArcStyle = 'normal';
  private catchesMade = 0;
  private isAiming = false;
  private attractMode = false;
  private attractTimer = 0;
  private attractStageIdx = 0;
  private attractFired = false;
  private attractMidActionDone = false;
  private slowMoTimer = 0;
  private camZoom = 1;
  private camFocusX = 480;
  private camFocusY = 320;
  private camTargetX = 480;
  private camTargetY = 320;
  private shakeTimer = 0;

  // Pinball Escalator bumpers & escalation state
  private bumpers: LiveBumperNode[] = [];
  private escalationLevel = 1;
  private bumpersHit = 0;

  // Sonar Sniper echo-location state
  private sonarWaves: SonarWave[] = [];
  private sonarWallReveals: number[] = [];
  private sonarPingsLeft = 3;
  private sonarMaxPings = 3;

  // Portal Bankshot live wall-mounted Portal Gun overrides
  private portalMode: PortalPlacementMode = 'shoot';
  private customPortalOverrides: Partial<Record<'A' | 'B', CustomPortalOverride>> =
    {};

  // Blade Boomerang timber shredding & Twin-Blade Split state
  private destroyedWallIndices = new Set<number>();
  private bladeSplitUsedThisShot = false;
  private bladeSplitsUsedTotal = 0;
  private woodWallsShredded = 0;
  private replaySplitFlightTime: number | null = null;

  // Replay & video clip capture
  private lastWinningShot: ReplayRecord | null = null;
  private pendingClearTimer = 0;
  private clipRecorder = new CanvasClipRecorder();

  constructor(
    canvas: HTMLCanvasElement,
    gameId: TrickshotGameId,
    onHudUpdate: (snap: TrickshotHudSnapshot) => void,
    onStageClear: (payload: TrickshotClearPayload) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not init Trick-Shot 2D context');
    this.ctx = ctx;
    this.gameId = gameId;
    const prefs = loadWorldCastPrefs();
    this.worldId = prefs.worldId;
    this.castId = prefs.castId;
    this.onHudUpdate = onHudUpdate;
    this.onStageClear = onStageClear;
    this.level = TRICKSHOT_LEVELS_BY_GAME[gameId][0];

    this.handleResize();
    this.loadLevelData(this.level);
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

  public setGame(nextGameId: TrickshotGameId): void {
    if (this.gameId === nextGameId) return;
    this.clipRecorder.stop();
    this.gameId = nextGameId;
    this.phase = 'LEVEL_SELECT';
    this.lastWinningShot = null;
    const levels = TRICKSHOT_LEVELS_BY_GAME[nextGameId];
    this.loadLevelData(levels[0]);
    this.emitHud();
  }

  public toggleBoomerangCurve(): void {
    if (this.gameId !== 'boomerang' && this.gameId !== 'bladeboomerang') return;
    this.boomerangCurveDir = this.boomerangCurveDir === 1 ? -1 : 1;
    this.showBanner(
      this.boomerangCurveDir === 1 ? 'Curve Right ↻' : 'Curve Left ↺',
      1.1
    );
    this.emitHud();
  }

  public setBoomerangArcStyle(style: BoomerangArcStyle): void {
    if (this.gameId !== 'boomerang' && this.gameId !== 'bladeboomerang') return;
    if (this.boomerangArcStyle === style) return;
    this.boomerangArcStyle = style;
    const label =
      style === 'narrow'
        ? 'Narrow Arc — Deep Razor Slice'
        : style === 'wide'
          ? 'Wide Arc — Broad Cover Hook'
          : 'Normal Arc — Balanced Sweep';
    this.showBanner(label, 1.2);
    this.emitHud();
  }

  public cycleBoomerangArcStyle(step: 1 | -1 = 1, clamp = false): void {
    if (this.gameId !== 'boomerang' && this.gameId !== 'bladeboomerang') return;
    const order: BoomerangArcStyle[] = ['narrow', 'normal', 'wide'];
    const idx = order.indexOf(this.boomerangArcStyle);
    const nextIdx = clamp
      ? Math.max(0, Math.min(order.length - 1, idx + step))
      : (idx + step + order.length) % order.length;
    this.setBoomerangArcStyle(order[nextIdx]);
  }

  public setPortalMode(mode: PortalPlacementMode): void {
    if (this.gameId !== 'portal' || this.phase !== 'PLAYING') return;
    this.portalMode = mode;
    this.showBanner(
      mode === 'shoot'
        ? 'Portal Gun: Fire Mode'
        : mode === 'placeA'
          ? 'Aim Any Wall & Click to Mount Portal A'
          : 'Aim Any Wall & Click to Mount Portal B',
      1.5
    );
    this.emitHud();
  }

  public resetCustomPortals(): void {
    if (this.gameId !== 'portal') return;
    this.customPortalOverrides = {};
    this.portalMode = 'shoot';
    soundEngine.playWoodThud();
    this.showBanner('Portals Reset to Stage Defaults', 1.4);
    this.emitHud();
  }

  private cyclePortalMode(): void {
    if (this.gameId !== 'portal' || this.phase !== 'PLAYING') return;
    const next: PortalPlacementMode =
      this.portalMode === 'shoot'
        ? 'placeA'
        : this.portalMode === 'placeA'
          ? 'placeB'
          : 'shoot';
    this.setPortalMode(next);
  }

  private placeCustomPortalAtAim(side: 'A' | 'B'): void {
    const a = this.arena;
    const sx = a.x + this.level.shooter.x * a.w;
    const sy = a.y + this.level.shooter.y * a.h;
    const walls = this.getLiveWalls();
    const hit = raycastWalls(
      sx,
      sy,
      Math.cos(this.aimAngle),
      Math.sin(this.aimAngle),
      walls
    );
    if (!hit) return;

    const px = Math.max(
      a.x + 22,
      Math.min(a.x + a.w - 22, hit.point.x + hit.nx * 14)
    );
    const py = Math.max(
      a.y + 22,
      Math.min(a.y + a.h - 22, hit.point.y + hit.ny * 14)
    );

    this.customPortalOverrides[side] = {
      xNorm: (px - a.x) / a.w,
      yNorm: (py - a.y) / a.h,
      nx: hit.nx,
      ny: hit.ny,
    };
    this.portalMode = 'shoot';

    const color = side === 'A' ? '#F97316' : '#22D3EE';
    soundEngine.playTinDing();
    this.spawnSparks(px, py, color, 18);
    this.texts.push({
      x: px,
      y: py - 24,
      text: `PORTAL ${side} MOUNTED!`,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
    this.emitHud();
  }

  public triggerBladeSplit(intoArray?: ActiveProjectile[]): void {
    if (
      this.gameId !== 'bladeboomerang' ||
      this.bladeSplitUsedThisShot ||
      (this.phase !== 'PLAYING' && this.phase !== 'REPLAYING')
    ) {
      return;
    }
    const src = this.shots.find((s) => s.alive && Boolean(s.boomerang));
    if (!src || !src.boomerang) return;

    this.bladeSplitUsedThisShot = true;
    this.bladeSplitsUsedTotal += 1;
    const baseKin = src.boomerang;
    if (this.phase === 'PLAYING' && this.lastWinningShot) {
      this.lastWinningShot.bladeSplitTime = baseKin.flightTime;
    }

    src.alive = false;
    baseKin.alive = false;

    const baseHeading = Math.atan2(src.vy, src.vx);
    const curSpeed = Math.max(
      baseKin.baseSpeed * 1.15,
      Math.hypot(src.vx, src.vy) * 1.14
    );
    const spreadAngles = [-0.33, 0.33]; // ±19° deep twin razor fan
    const curveDirs: Array<1 | -1> = [-1, 1];
    const splitProfile = BOOMERANG_ARC_PROFILES.narrow;
    const splitApex = Math.max(0.74, baseKin.apexTime * 1.16);
    const splitTurnRate = (Math.PI * 0.94) / splitApex;
    const targetList = intoArray ?? this.shots;

    for (let i = 0; i < 2; i++) {
      const a = baseHeading + spreadAngles[i];
      const kin: BoomerangKinematics = {
        x: src.x + Math.cos(a) * 10,
        y: src.y + Math.sin(a) * 10,
        vx: Math.cos(a) * curSpeed,
        vy: Math.sin(a) * curSpeed,
        originX: baseKin.originX,
        originY: baseKin.originY,
        curveDir: curveDirs[i],
        arcStyle: 'narrow',
        curvePower: splitProfile.curvePower,
        curveExp: splitProfile.curveExp,
        flightTime: Math.min(baseKin.flightTime * 0.52, splitApex * 0.32),
        apexTime: splitApex,
        baseSpeed: curSpeed,
        turnRate: splitTurnRate,
        returning: false,
        bouncesLeft: Math.max(2, baseKin.bouncesLeft),
        bouncesMade: baseKin.bouncesMade,
        shreddedWallIds: [...baseKin.shreddedWallIds],
        alive: true,
        caught: false,
      };
      targetList.push({
        id: this.nextProjId++,
        x: kin.x,
        y: kin.y,
        vx: kin.vx,
        vy: kin.vy,
        color: 'gold',
        overcharged: true,
        escalationLevel: 2,
        bumperCooldown: 0,
        bouncesLeft: kin.bouncesLeft,
        bouncesMade: kin.bouncesMade,
        portalJumps: 0,
        portalCooldown: 0,
        prismIgnoreId: -1,
        boomerang: kin,
        alive: true,
        trail: [{ x: src.x, y: src.y }],
      });
    }

    soundEngine.playTinDing();
    soundEngine.playAirRifleShot();
    this.spawnSparks(src.x, src.y, '#FACC15', 14);
    this.spawnSparks(src.x, src.y, '#FB7185', 12);
    this.shakeTimer = Math.max(this.shakeTimer, 0.14);
    this.texts.push({
      x: src.x,
      y: src.y - 24,
      text: 'TWIN BLADE SPLIT!',
      color: '#FACC15',
      life: 0.95,
      maxLife: 0.95,
    });
    this.emitHud();
  }

  public triggerWhistleBend(): void {
    if (this.gameId !== 'whistle' || this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (this.redirectActive) {
      this.commitWhistleRedirect(this.redirectAngle);
      return;
    }
    if (this.redirectsLeft <= 0 || this.pendingClearTimer > 0) return;
    const proj = this.shots.find((s) => s.alive);
    if (!proj) return;
    this.enterWhistleRedirect(proj, 'manual');
  }

  public triggerSonarPing(): void {
    if (this.gameId !== 'sonar' || this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (this.sonarPingsLeft <= 0) {
      this.showBanner('Out of Pings — Bank Off Walls for Echoes!', 1.5);
      this.emitHud();
      return;
    }
    this.sonarPingsLeft -= 1;
    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    this.emitSonarWave(
      sx,
      sy,
      Math.hypot(this.arena.w, this.arena.h) * 1.08,
      '#22D3EE'
    );
    soundEngine.playTinDing();
    this.spawnSparks(sx, sy, '#22D3EE', 10);
    this.emitHud();
  }

  private emitSonarWave(
    x: number,
    y: number,
    maxRadius: number,
    color = '#22D3EE'
  ): void {
    this.sonarWaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      speed: 680,
      color,
    });
  }

  private get levels(): TrickshotLevelDef[] {
    return TRICKSHOT_LEVELS_BY_GAME[this.gameId];
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  public destroy() {
    this.destroyed = true;
    this.clipRecorder.stop();
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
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
    this.arena = computeArenaRect(this.width, this.height);
    // Instantly re-center camera on resize so viewport never drifts off-center
    this.camFocusX = this.width * 0.5;
    this.camFocusY = this.height * 0.5;
    this.camTargetX = this.width * 0.5;
    this.camTargetY = this.height * 0.5;
    if (this.targets.length > 0) {
      this.syncTargetBasePositions();
    }
  };

  private clampCameraFocus(
    tx: number,
    ty: number,
    zoom: number
  ): { x: number; y: number } {
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    if (zoom <= 1.005) return { x: cx, y: cy };
    const maxShiftX = ((this.width * (zoom - 1)) / (2 * zoom)) * 0.72;
    const maxShiftY = ((this.height * (zoom - 1)) / (2 * zoom)) * 0.72;
    return {
      x: Math.max(cx - maxShiftX, Math.min(cx + maxShiftX, tx)),
      y: Math.max(cy - maxShiftY, Math.min(cy + maxShiftY, ty)),
    };
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (this.phase === 'PLAYING' || this.phase === 'STAGE_FAILED') {
        this.startLevel(this.level.id);
      }
    } else if (this.phase === 'PLAYING' && this.gameId === 'portal') {
      if (e.key === '1') {
        this.setPortalMode('shoot');
      } else if (e.key === '2') {
        this.setPortalMode('placeA');
      } else if (e.key === '3') {
        this.setPortalMode('placeB');
      } else if (
        e.key === ' ' ||
        e.key === 'q' ||
        e.key === 'Q' ||
        e.key === 'e' ||
        e.key === 'E'
      ) {
        e.preventDefault();
        this.cyclePortalMode();
      }
    } else if (
      (e.key === ' ' ||
        e.key === 'q' ||
        e.key === 'Q' ||
        e.key === 'e' ||
        e.key === 'E') &&
      this.phase === 'PLAYING'
    ) {
      if (this.gameId === 'whistle') {
        e.preventDefault();
        this.triggerWhistleBend();
      } else if (this.gameId === 'boomerang') {
        e.preventDefault();
        this.toggleBoomerangCurve();
      } else if (this.gameId === 'bladeboomerang') {
        e.preventDefault();
        if (this.shots.some((s) => s.alive) && !this.bladeSplitUsedThisShot) {
          this.triggerBladeSplit();
        } else {
          this.toggleBoomerangCurve();
        }
      } else if (this.gameId === 'sonar') {
        e.preventDefault();
        this.triggerSonarPing();
      }
    } else if (
      this.phase === 'PLAYING' &&
      (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang')
    ) {
      if (e.key === '1') {
        this.setBoomerangArcStyle('narrow');
      } else if (e.key === '2') {
        this.setBoomerangArcStyle('normal');
      } else if (e.key === '3') {
        this.setBoomerangArcStyle('wide');
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        this.cycleBoomerangArcStyle(1, false);
      }
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (
      this.phase === 'PLAYING' &&
      (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang') &&
      !this.shots.some((s) => s.alive)
    ) {
      e.preventDefault();
      if (Math.abs(e.deltaY) >= 4) {
        this.cycleBoomerangArcStyle(e.deltaY > 0 ? 1 : -1, true);
      }
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.phase === 'PLAYING') {
      if (this.gameId === 'whistle') {
        e.preventDefault();
        this.triggerWhistleBend();
      } else if (this.gameId === 'boomerang') {
        e.preventDefault();
        this.toggleBoomerangCurve();
      } else if (this.gameId === 'bladeboomerang') {
        e.preventDefault();
        if (this.shots.some((s) => s.alive) && !this.bladeSplitUsedThisShot) {
          this.triggerBladeSplit();
        } else {
          this.toggleBoomerangCurve();
        }
      } else if (this.gameId === 'portal') {
        e.preventDefault();
        this.cyclePortalMode();
      } else if (this.gameId === 'sonar') {
        e.preventDefault();
        this.triggerSonarPing();
      }
    }
  };

  /**
   * Maps screen client coordinates into exact world coordinates by inverting the active camera transform.
   */
  private clientToWorld(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const z = this.camZoom || 1;
    return {
      x: (sx - this.width * 0.5) / z + this.camFocusX,
      y: (sy - this.height * 0.5) / z + this.camFocusY,
    };
  }

  private updateAimFromClient(clientX: number, clientY: number) {
    const pt = this.clientToWorld(clientX, clientY);
    if (this.redirectActive) {
      const proj = this.shots.find((s) => s.id === this.redirectProjId && s.alive);
      if (proj) {
        const dx = pt.x - proj.x;
        const dy = pt.y - proj.y;
        if (Math.hypot(dx, dy) > 8) {
          this.redirectAngle = Math.atan2(dy, dx);
        }
      }
      return;
    }
    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    this.aimAngle = Math.atan2(pt.y - sy, pt.x - sx);
    if (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang') {
      const dist = Math.hypot(pt.x - sx, pt.y - sy);
      this.aimReach = Math.max(0.24, Math.min(1.02, dist / this.arena.w));
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (
      e.button === 2 &&
      (this.gameId === 'whistle' ||
        this.gameId === 'boomerang' ||
        this.gameId === 'bladeboomerang' ||
        this.gameId === 'sonar' ||
        this.gameId === 'portal')
    ) {
      return;
    }
    soundEngine.unlock();

    // Whistle Arrow frozen redirect mode: ONLY rotate aim on deliberate click/drag!
    if (this.redirectActive) {
      this.isAiming = true;
      this.redirectArmedForCommit = true;
      this.updateAimFromClient(e.clientX, e.clientY);
      return;
    }

    // Whistle Arrow ON-DEMAND mid-flight freeze bend!
    if (
      this.gameId === 'whistle' &&
      this.shots.some((s) => s.alive) &&
      this.redirectsLeft > 0 &&
      this.pendingClearTimer <= 0
    ) {
      const proj = this.shots.find((s) => s.alive);
      if (proj) {
        this.enterWhistleRedirect(proj, 'manual');
      }
      return;
    }

    // Blade Boomerang mid-flight Twin-Blade Split on click/tap!
    if (
      this.gameId === 'bladeboomerang' &&
      this.shots.some((s) => s.alive) &&
      !this.bladeSplitUsedThisShot &&
      this.pendingClearTimer <= 0
    ) {
      this.triggerBladeSplit();
      return;
    }

    if (this.shots.some((s) => s.alive) || this.pendingClearTimer > 0) return;
    this.isAiming = true;
    this.updateAimFromClient(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    // CRITICAL: During Whistle Arrow freeze, NEVER hijack aim from passive cursor hover!
    if (this.redirectActive) {
      if (this.isAiming) {
        this.updateAimFromClient(e.clientX, e.clientY);
      }
      return;
    }
    if (this.isAiming || !this.shots.some((s) => s.alive)) {
      this.updateAimFromClient(e.clientX, e.clientY);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isAiming || this.phase !== 'PLAYING') return;
    this.isAiming = false;
    this.updateAimFromClient(e.clientX, e.clientY);

    if (this.redirectActive) {
      if (this.redirectArmedForCommit) {
        this.redirectArmedForCommit = false;
        this.commitWhistleRedirect(this.redirectAngle);
      }
      return;
    }

    // Portal Bankshot live Wall-Mounted Portal Gun placement!
    if (
      this.gameId === 'portal' &&
      this.portalMode !== 'shoot' &&
      !this.shots.some((s) => s.alive)
    ) {
      this.placeCustomPortalAtAim(this.portalMode === 'placeA' ? 'A' : 'B');
      return;
    }

    if (!this.shots.some((s) => s.alive) && this.shotsLeft > 0) {
      this.fireShot(this.aimAngle, false);
    }
  };

  public previewLevel(levelId: number): void {
    const def = this.levels.find((l) => l.id === levelId) ?? this.levels[0];
    this.loadLevelData(def);
    this.phase = 'LEVEL_SELECT';
    this.emitHud();
  }

  public setAttractMode(active: boolean): void {
    this.attractMode = active;
    this.attractTimer = 0;
    this.attractFired = false;
    this.attractMidActionDone = false;
    this.isAiming = false;
    if (active) {
      this.attractStageIdx = 0;
      const def = this.levels[0];
      this.loadLevelData(def);
      this.phase = 'PLAYING';
      this.shots = [];
      this.bannerText = null;
      this.bannerTimer = 0;
      this.emitHud();
    }
  }

  public startLevel(levelId: number): void {
    soundEngine.unlock();
    this.clipRecorder.stop();
    const def = this.levels.find((l) => l.id === levelId) ?? this.levels[0];
    this.loadLevelData(def);
    this.phase = 'PLAYING';
    this.lastWinningShot = null;
    if (this.gameId === 'sonar') {
      const sx = this.arena.x + def.shooter.x * this.arena.w;
      const sy = this.arena.y + def.shooter.y * this.arena.h;
      this.emitSonarWave(
        sx,
        sy,
        Math.hypot(this.arena.w, this.arena.h) * 1.08,
        '#22D3EE'
      );
      soundEngine.playTinDing();
    }
    this.showBanner(`Stage ${def.id} · ${def.name}`, 1.9);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public returnLevelSelect(): void {
    this.clipRecorder.stop();
    this.phase = 'LEVEL_SELECT';
    this.shots = [];
    this.redirectActive = false;
    this.pendingClearTimer = 0;
    this.slowMoTimer = 0;
    this.camZoom = 1;
    this.loadLevelData(this.level);
    this.emitHud();
  }

  public replayWinningShot(): void {
    if (!this.lastWinningShot) return;
    this.startReplayInternal();
  }

  public recordWinningShotClip(shareWithFriend: boolean): void {
    if (!this.lastWinningShot || this.clipRecorder.isRecording) return;
    const started = this.clipRecorder.start(this.canvas, {
      filePrefix: `${this.gameId}-stage-${this.level.id}-clip`,
      shareTitle: `${this.gameId.toUpperCase()} Stage ${this.level.id} (${this.level.name})`,
      shareWithFriend,
      onStatus: (msg) => {
        this.showBanner(msg, 2.5);
        this.emitHud();
      },
      onStateChange: () => {
        this.emitHud();
      },
    });
    if (started) {
      this.startReplayInternal();
    }
  }

  private startReplayInternal(): void {
    if (!this.lastWinningShot) return;
    const saved = this.lastWinningShot;
    this.loadLevelData(this.level);
    this.time = saved.startTime;
    this.phase = 'REPLAYING';
    this.replayRedirectIdx = 0;
    this.replaySplitFlightTime =
      typeof saved.bladeSplitTime === 'number' ? saved.bladeSplitTime : null;
    if (saved.customPortals) {
      this.customPortalOverrides = {
        ...(saved.customPortals.A ? { A: { ...saved.customPortals.A } } : {}),
        ...(saved.customPortals.B ? { B: { ...saved.customPortals.B } } : {}),
      };
    }
    this.showBanner(
      this.clipRecorder.isRecording
        ? 'Recording Slow-Mo Clip...'
        : 'Slow-Mo Trick Shot Replay',
      2.2
    );
    if (typeof saved.curveDir === 'number') {
      this.boomerangCurveDir = saved.curveDir;
    }
    if (saved.arcStyle) {
      this.boomerangArcStyle = saved.arcStyle;
    }
    if (typeof saved.reachFactor === 'number') {
      this.aimReach = saved.reachFactor;
    }
    this.fireShot(saved.angle, true);
    this.emitHud();
  }

  public exportReplayCard(): string {
    return this.canvas.toDataURL('image/png');
  }

  private loadLevelData(def: TrickshotLevelDef): void {
    this.level = def;
    this.shotsLeft = def.maxShots;
    this.shots = [];
    this.sparks = [];
    this.texts = [];
    this.lastShotBounces = 0;
    this.lastShotKills = 0;
    this.portalJumpsMade = 0;
    this.catchesMade = 0;
    this.escalationLevel = 1;
    this.bumpersHit = 0;
    this.sonarWaves = [];
    this.sonarWallReveals = def.walls.map(() => 0);
    this.sonarMaxPings = def.sonarPings ?? 3;
    this.sonarPingsLeft = this.sonarMaxPings;
    this.portalMode = 'shoot';
    this.customPortalOverrides = {};
    this.destroyedWallIndices.clear();
    this.bladeSplitUsedThisShot = false;
    this.bladeSplitsUsedTotal = 0;
    this.woodWallsShredded = 0;
    this.replaySplitFlightTime = null;
    this.boomerangCurveDir = def.defaultCurveDir ?? 1;
    this.boomerangArcStyle = 'normal';
    this.aimReach = 0.78;
    this.earnedStars = 0;
    this.isOneShotClear = false;
    this.slowMoTimer = 0;
    this.pendingClearTimer = 0;
    this.redirectActive = false;
    this.redirectTimer = 0;
    this.redirectArmedForCommit = false;
    this.redirectsLeft =
      this.gameId === 'whistle'
        ? Math.max(2, def.maxRedirects ?? 2)
        : (def.maxRedirects ?? 0);
    this.whistleChainCount = 0;
    this.whistleShotTime = 0;
    this.whistleRibbon = [];
    this.whistleTurnNodes = [];
    this.currentShotRedirects = [];
    this.camZoom = 1;
    this.camFocusX = this.width * 0.5;
    this.camFocusY = this.height * 0.5;
    this.camTargetX = this.width * 0.5;
    this.camTargetY = this.height * 0.5;

    const minDim = Math.min(this.arena.w, this.arena.h);
    this.bumpers = (def.bumpers ?? []).map((b, idx) => ({
      id: idx + 1,
      x: this.arena.x + b.x * this.arena.w,
      y: this.arena.y + b.y * this.arena.h,
      radius: Math.max(18, (b.radius ?? 0.04) * minDim),
      boostMult: b.boostMult ?? 1.25,
      color: b.color ?? '#FACC15',
      hitPulse: 0,
    }));

    this.targets = def.targets.map((t, idx) => ({
      id: idx + 1,
      bx: this.arena.x + t.x * this.arena.w,
      by: this.arena.y + t.y * this.arena.h,
      x: this.arena.x + t.x * this.arena.w,
      y: this.arena.y + t.y * this.arena.h,
      radius: Math.max(15, (t.radius ?? 0.03) * minDim),
      colorLock: t.colorLock ?? 'white',
      armored: Boolean(t.armored),
      requiredPower: t.requiredPower ?? 1,
      sonarReveal: 0,
      patrolDx: (t.patrolDx ?? 0) * this.arena.w,
      patrolDy: (t.patrolDy ?? 0) * this.arena.h,
      patrolSpeed: t.patrolSpeed ?? 1.2,
      alive: true,
      hitFlash: 0,
    }));

    // Aim cleanly toward first bumper, prism, portal, boomerang arc, or target
    const sx = this.arena.x + def.shooter.x * this.arena.w;
    const sy = this.arena.y + def.shooter.y * this.arena.h;
    if (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang') {
      this.aimAngle = this.boomerangCurveDir === 1 ? -0.26 : 0.26;
    } else if (this.gameId === 'pinball' && this.bumpers.length > 0) {
      const b0 = this.bumpers[0];
      this.aimAngle = Math.atan2(b0.y - sy, b0.x - sx) - 0.06;
    } else if (this.gameId === 'prism' && def.prisms && def.prisms.length > 0) {
      const px = this.arena.x + def.prisms[0].x * this.arena.w;
      const py = this.arena.y + def.prisms[0].y * this.arena.h;
      this.aimAngle = Math.atan2(py - sy, px - sx);
    } else if (this.gameId === 'portal' && def.portals && def.portals.length > 0) {
      const px = this.arena.x + def.portals[0].ax * this.arena.w;
      const py = this.arena.y + def.portals[0].ay * this.arena.h;
      this.aimAngle = Math.atan2(py - sy, px - sx);
    } else if (this.targets.length > 0) {
      this.aimAngle = Math.atan2(this.targets[0].y - sy, this.targets[0].x - sx);
    }
  }

  private syncTargetBasePositions() {
    const minDim = Math.min(this.arena.w, this.arena.h);
    this.targets.forEach((t, idx) => {
      const def = this.level.targets[idx];
      if (!def) return;
      t.bx = this.arena.x + def.x * this.arena.w;
      t.by = this.arena.y + def.y * this.arena.h;
      t.radius = Math.max(15, (def.radius ?? 0.03) * minDim);
      t.patrolDx = (def.patrolDx ?? 0) * this.arena.w;
      t.patrolDy = (def.patrolDy ?? 0) * this.arena.h;
    });
    this.bumpers.forEach((b, idx) => {
      const def = this.level.bumpers?.[idx];
      if (!def) return;
      b.x = this.arena.x + def.x * this.arena.w;
      b.y = this.arena.y + def.y * this.arena.h;
      b.radius = Math.max(18, (def.radius ?? 0.04) * minDim);
    });
  }

  private getLiveWalls(): LiveWallSegment[] {
    const a = this.arena;
    const out: LiveWallSegment[] = [
      { x1: a.x, y1: a.y, x2: a.x + a.w, y2: a.y, kind: 'border' },
      { x1: a.x + a.w, y1: a.y, x2: a.x + a.w, y2: a.y + a.h, kind: 'border' },
      { x1: a.x + a.w, y1: a.y + a.h, x2: a.x, y2: a.y + a.h, kind: 'border' },
      { x1: a.x, y1: a.y + a.h, x2: a.x, y2: a.y, kind: 'border' },
    ];

    for (let idx = 0; idx < this.level.walls.length; idx++) {
      if (this.destroyedWallIndices.has(idx)) continue;
      const w = this.level.walls[idx];
      let ox = 0;
      let oy = 0;
      if (w.moveDx || w.moveDy) {
        const s = Math.sin(this.time * (w.moveSpeed ?? 1.4) + (w.movePhase ?? 0));
        ox = (w.moveDx ?? 0) * a.w * s;
        oy = (w.moveDy ?? 0) * a.h * s;
      }
      out.push({
        x1: a.x + w.x1 * a.w + ox,
        y1: a.y + w.y1 * a.h + oy,
        x2: a.x + w.x2 * a.w + ox,
        y2: a.y + w.y2 * a.h + oy,
        kind: w.kind ?? 'steel',
        wallIndex: idx,
      });
    }
    return out;
  }

  private getLivePrisms(): LivePrismNode[] {
    if (!this.level.prisms) return [];
    const a = this.arena;
    const scale = Math.min(a.w, a.h);
    return this.level.prisms.map((p, idx) => ({
      id: idx + 1,
      x: a.x + p.x * a.w,
      y: a.y + p.y * a.h,
      radius: Math.max(18, (p.radius ?? 0.036) * scale),
      outputs: p.outputs,
      spinOffset: p.spinSpeed ? Math.sin(this.time * p.spinSpeed) * 0.22 : 0,
    }));
  }

  private getLivePortals(): LivePortalGate[] {
    if (!this.level.portals) return [];
    const a = this.arena;
    const scale = Math.min(a.w, a.h);
    const out: LivePortalGate[] = [];

    for (let pIdx = 0; pIdx < this.level.portals.length; pIdx++) {
      const p = this.level.portals[pIdx];
      const r = Math.max(20, (p.radius ?? 0.044) * scale);
      const aRad = (p.aAngleDeg * Math.PI) / 180;
      const bRad = (p.bAngleDeg * Math.PI) / 180;
      let bxOff = 0;
      let byOff = 0;
      if (p.moveBDx || p.moveBDy) {
        const osc = Math.sin(this.time * (p.moveBSpeed ?? 1.2));
        bxOff = (p.moveBDx ?? 0) * a.w * osc;
        byOff = (p.moveBDy ?? 0) * a.h * osc;
      }

      const ovA = pIdx === 0 ? this.customPortalOverrides.A : undefined;
      const ovB = pIdx === 0 ? this.customPortalOverrides.B : undefined;

      out.push({
        pairId: p.id,
        side: 'A',
        label: p.label,
        x: ovA ? a.x + ovA.xNorm * a.w : a.x + p.ax * a.w,
        y: ovA ? a.y + ovA.yNorm * a.h : a.y + p.ay * a.h,
        nx: ovA ? ovA.nx : Math.cos(aRad),
        ny: ovA ? ovA.ny : Math.sin(aRad),
        radius: r,
        color: p.colorA,
      });
      out.push({
        pairId: p.id,
        side: 'B',
        label: p.label,
        x: ovB ? a.x + ovB.xNorm * a.w : a.x + p.bx * a.w + bxOff,
        y: ovB ? a.y + ovB.yNorm * a.h : a.y + p.by * a.h + byOff,
        nx: ovB ? ovB.nx : Math.cos(bRad),
        ny: ovB ? ovB.ny : Math.sin(bRad),
        radius: r,
        color: p.colorB,
      });
    }
    return out;
  }

  private fireShot(angle: number, isReplay: boolean): void {
    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    const speed = GAME_VISUAL_THEMES[this.gameId].shotSpeed;

    if (!isReplay) {
      this.shotsLeft = Math.max(0, this.shotsLeft - 1);
      this.currentShotRedirects = [];
      const customPortals: Partial<Record<'A' | 'B', CustomPortalOverride>> = {};
      if (this.customPortalOverrides.A) {
        customPortals.A = { ...this.customPortalOverrides.A };
      }
      if (this.customPortalOverrides.B) {
        customPortals.B = { ...this.customPortalOverrides.B };
      }
      this.lastWinningShot = {
        angle,
        startTime: this.time,
        redirects: [],
        reachFactor: this.aimReach,
        curveDir: this.boomerangCurveDir,
        arcStyle: this.boomerangArcStyle,
        customPortals:
          customPortals.A || customPortals.B ? customPortals : undefined,
      };
    }

    this.lastShotBounces = 0;
    this.lastShotKills = 0;
    this.portalJumpsMade = 0;
    this.escalationLevel = 1;
    this.bumpersHit = 0;
    this.bladeSplitUsedThisShot = false;
    this.redirectsLeft =
      this.gameId === 'whistle'
        ? Math.max(2, this.level.maxRedirects ?? 2)
        : (this.level.maxRedirects ?? 0);
    this.redirectActive = false;
    this.redirectArmedForCommit = false;
    this.whistleChainCount = 0;
    this.whistleShotTime = 0;
    this.whistleRibbon =
      this.gameId === 'whistle' ? [{ x: sx, y: sy, overcharged: false }] : [];
    this.whistleTurnNodes = [];

    if (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang') {
      const kin = createBoomerangKinematics({
        originX: sx,
        originY: sy,
        angle,
        reachFactor: this.aimReach,
        curveDir: this.boomerangCurveDir,
        arcStyle: this.boomerangArcStyle,
        arenaWidth: this.arena.w,
        maxBounces: this.level.maxBounces,
      });
      this.shots = [
        {
          id: this.nextProjId++,
          x: kin.x,
          y: kin.y,
          vx: kin.vx,
          vy: kin.vy,
          color: this.gameId === 'bladeboomerang' ? 'red' : 'cyan',
          overcharged: false,
          escalationLevel: 1,
          bumperCooldown: 0,
          bouncesLeft: kin.bouncesLeft,
          bouncesMade: 0,
          portalJumps: 0,
          portalCooldown: 0,
          prismIgnoreId: -1,
          boomerang: kin,
          alive: true,
          trail: [{ x: sx, y: sy }],
        },
      ];
    } else {
      const initialColor: BeamColor =
        this.gameId === 'whistle'
          ? 'red'
          : this.gameId === 'sonar'
            ? 'cyan'
            : 'white';

      this.shots = [
        {
          id: this.nextProjId++,
          x: sx + Math.cos(angle) * 18,
          y: sy + Math.sin(angle) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: initialColor,
          overcharged: false,
          escalationLevel: 1,
          bumperCooldown: 0,
          bouncesLeft: this.level.maxBounces,
          bouncesMade: 0,
          portalJumps: 0,
          portalCooldown: 0,
          prismIgnoreId: -1,
          alive: true,
          trail: [{ x: sx, y: sy }],
        },
      ];
      if (this.gameId === 'sonar') {
        this.emitSonarWave(sx, sy, this.arena.w * 0.34, '#22D3EE');
      }
    }

    soundEngine.playAirRifleShot();
    this.spawnSparks(sx, sy, GAME_VISUAL_THEMES[this.gameId].accent, 10);
    this.emitHud();
  }

  private enterWhistleRedirect(
    proj: ActiveProjectile,
    triggerKind: 'hit' | 'manual'
  ): void {
    this.redirectActive = true;
    this.redirectTimer = REDIRECT_DURATION;
    this.redirectProjId = proj.id;
    this.redirectTriggerKind = triggerKind;
    this.redirectArmedForCommit = false;
    this.isAiming = false;
    this.redirectsLeft = Math.max(0, this.redirectsLeft - 1);

    // Keep natural incoming arrow momentum — NEVER auto-aim snap or hijack via mouse hover!
    this.redirectAngle = Math.atan2(proj.vy, proj.vx);

    soundEngine.playWhistlePause(this.whistleChainCount);
    this.spawnSparks(proj.x, proj.y, '#FACC15', 10);
    this.emitHud();
  }

  private commitWhistleRedirect(newAngle: number): void {
    const proj = this.shots.find((s) => s.id === this.redirectProjId && s.alive);
    this.redirectActive = false;
    this.redirectTimer = 0;
    this.redirectArmedForCommit = false;
    this.isAiming = false;
    if (!proj) return;

    this.whistleChainCount += 1;
    const baseSpd =
      Math.hypot(proj.vx, proj.vy) || GAME_VISUAL_THEMES.whistle.shotSpeed;
    const boostedSpd = Math.min(1140, baseSpd * 1.07);
    proj.vx = Math.cos(newAngle) * boostedSpd;
    proj.vy = Math.sin(newAngle) * boostedSpd;
    proj.bouncesLeft = Math.max(proj.bouncesLeft, 3);

    const becameOverdrive = this.whistleChainCount >= 2 && !proj.overcharged;
    if (this.whistleChainCount >= 2) {
      proj.overcharged = true;
      proj.color = 'gold';
    }

    this.whistleTurnNodes.push({
      x: proj.x,
      y: proj.y,
      overcharged: proj.overcharged,
    });
    this.whistleRibbon.push({
      x: proj.x,
      y: proj.y,
      overcharged: proj.overcharged,
    });

    if (this.phase === 'PLAYING') {
      this.currentShotRedirects.push({
        kind: this.redirectTriggerKind,
        flightTime: this.whistleShotTime,
        angle: newAngle,
      });
      if (this.lastWinningShot) {
        this.lastWinningShot.redirects = [...this.currentShotRedirects];
      }
    }

    this.spawnSparks(
      proj.x,
      proj.y,
      proj.overcharged ? '#FACC15' : '#FB7185',
      16
    );
    this.texts.push({
      x: proj.x,
      y: proj.y - 24,
      text: becameOverdrive
        ? 'WHISTLE OVERDRIVE!'
        : `WHISTLE ×${this.whistleChainCount}!`,
      color: proj.overcharged ? '#FACC15' : '#FDA4AF',
      life: 0.85,
      maxLife: 0.85,
    });
    soundEngine.playWhistleFlick(this.whistleChainCount);
    this.emitHud();
  }

  private showBanner(text: string, duration = 1.8) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 75 + Math.random() * 240;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: 2 + Math.random() * 3.5,
        life: 0.34 + Math.random() * 0.26,
        maxLife: 0.6,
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

  private update(rawDt: number) {
    if (this.phase === 'PAUSED') return;

    if (this.attractMode) {
      this.attractTimer += rawDt;
      const cycleLimit = Math.min(3, this.levels.length);
      if (this.phase === 'PLAYING') {
        if (!this.attractFired) {
          const sx = this.arena.x + this.level.shooter.x * this.arena.w;
          const sy = this.arena.y + this.level.shooter.y * this.arena.h;
          const target = this.targets.find((t) => t.alive) ?? this.targets[0];
          const baseAngle = target ? Math.atan2(target.y - sy, target.x - sx) : 0;
          this.aimAngle = baseAngle + Math.sin(this.attractTimer * 2.4) * 0.14;
          this.isAiming = true;
          if (this.attractTimer >= 0.85) {
            if (this.gameId === 'sonar') {
              this.triggerSonarPing();
            }
            this.isAiming = false;
            this.attractFired = true;
            this.fireShot(this.aimAngle, false);
          }
        } else if (!this.attractMidActionDone && this.shots.length > 0 && this.attractTimer >= 1.35) {
          if (this.gameId === 'bladeboomerang') {
            this.triggerBladeSplit();
            this.attractMidActionDone = true;
          } else if (this.gameId === 'whistle') {
            const target = this.targets.find((t) => t.alive);
            const proj = this.shots[0];
            if (target && proj) {
              const ang = Math.atan2(target.y - proj.y, target.x - proj.x);
              const spd = Math.hypot(proj.vx, proj.vy) || GAME_VISUAL_THEMES[this.gameId].shotSpeed;
              proj.vx = Math.cos(ang) * spd;
              proj.vy = Math.sin(ang) * spd;
              this.attractMidActionDone = true;
            }
          }
        }
      }
      if (
        this.attractTimer >= 3.8 ||
        (this.attractFired && this.shots.length === 0 && this.attractTimer >= 2.2) ||
        this.phase === 'STAGE_CLEAR' ||
        this.phase === 'STAGE_FAILED'
      ) {
        this.attractStageIdx = (this.attractStageIdx + 1) % Math.max(1, cycleLimit);
        this.loadLevelData(this.levels[this.attractStageIdx] ?? this.levels[0]);
        this.phase = 'PLAYING';
        this.shots = [];
        this.bannerText = null;
        this.bannerTimer = 0;
        this.attractTimer = 0;
        this.attractFired = false;
        this.attractMidActionDone = false;
        this.emitHud();
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    }

    // Handle Whistle Arrow Redirect Freeze countdown (stay at 1.0x full-arena framing so all targets stay visible!)
    if (this.redirectActive && this.phase === 'PLAYING') {
      const drainRate = this.isAiming ? 0.35 : 1.0;
      this.redirectTimer = Math.max(0, this.redirectTimer - rawDt * drainRate);
      // Smoothly keep camera centered at 1.0x during interactive aiming
      const lerp = Math.min(1, rawDt * 6);
      this.camZoom += (1.0 - this.camZoom) * lerp;
      this.camFocusX += (this.width * 0.5 - this.camFocusX) * lerp;
      this.camFocusY += (this.height * 0.5 - this.camFocusY) * lerp;

      if (this.redirectTimer <= 0) {
        this.commitWhistleRedirect(this.redirectAngle);
      } else {
        this.emitHud();
      }
      // Subtle spark drift during freeze
      this.updateFx(rawDt * 0.12);
      return;
    }

    // Determine time dilation
    let timeScale = 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      timeScale = 0.24;
    } else if (this.phase === 'REPLAYING') {
      timeScale = 0.56;
    }

    const dt = rawDt * timeScale;
    this.time += dt;

    // Smooth, bounds-clamped cinematic camera interpolation (only zooms on non-interactive Slow-Mo finale!)
    const targetZoom = this.slowMoTimer > 0 ? 1.22 : 1.0;
    const clampedTarget =
      this.slowMoTimer > 0
        ? this.clampCameraFocus(this.camTargetX, this.camTargetY, targetZoom)
        : { x: this.width * 0.5, y: this.height * 0.5 };
    const camLerp = Math.min(1, rawDt * 4.8);
    this.camZoom += (targetZoom - this.camZoom) * camLerp;
    this.camFocusX += (clampedTarget.x - this.camFocusX) * camLerp;
    this.camFocusY += (clampedTarget.y - this.camFocusY) * camLerp;

    // Update patrolling targets & sonar reveal fade
    for (const t of this.targets) {
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - rawDt * 4);
      if (t.sonarReveal > 0) {
        t.sonarReveal = Math.max(0, t.sonarReveal - rawDt * 0.34);
      }
      if (!t.alive) continue;
      if (t.patrolDx !== 0 || t.patrolDy !== 0) {
        const s = Math.sin(this.time * t.patrolSpeed);
        t.x = t.bx + t.patrolDx * s;
        t.y = t.by + t.patrolDy * s;
      }
    }

    // Decay Pinball bumper hit pulses
    for (const b of this.bumpers) {
      if (b.hitPulse > 0) {
        b.hitPulse = Math.max(0, b.hitPulse - rawDt * 3.8);
      }
    }

    // Pending slow-mo stage clear countdown (never cut off the final slow-mo!)
    if (this.pendingClearTimer > 0) {
      this.pendingClearTimer = Math.max(0, this.pendingClearTimer - rawDt);
      if (this.pendingClearTimer === 0) {
        if (this.phase === 'REPLAYING') {
          this.phase = 'STAGE_CLEAR';
          this.shots = [];
          if (this.clipRecorder.isRecording) this.clipRecorder.stop();
          this.emitHud();
        } else if (this.phase === 'PLAYING') {
          this.finalizeStageClear();
        }
      }
    }

    // Step all active projectiles
    const walls = this.getLiveWalls();
    const prisms = this.getLivePrisms();
    const portals = this.getLivePortals();
    const newlySpawned: ActiveProjectile[] = [];

    // Update Sonar Sniper waves & illuminate walls/targets swept by the wave front
    if (this.gameId === 'sonar') {
      const interiorWalls = walls.slice(4);
      for (let i = 0; i < this.sonarWallReveals.length; i++) {
        if (this.sonarWallReveals[i] > 0) {
          this.sonarWallReveals[i] = Math.max(
            0,
            this.sonarWallReveals[i] - rawDt * 0.32
          );
        }
      }
      for (let wi = this.sonarWaves.length - 1; wi >= 0; wi--) {
        const wave = this.sonarWaves[wi];
        const prevR = wave.radius;
        wave.radius += wave.speed * rawDt;

        for (const t of this.targets) {
          if (!t.alive) continue;
          const dist = Math.hypot(t.x - wave.x, t.y - wave.y);
          if (dist >= prevR - t.radius - 18 && dist <= wave.radius + t.radius + 18) {
            t.sonarReveal = 1;
          }
        }

        for (let i = 0; i < interiorWalls.length; i++) {
          const wl = interiorWalls[i];
          const closest = closestPointOnSegment(
            wave.x,
            wave.y,
            wl.x1,
            wl.y1,
            wl.x2,
            wl.y2
          );
          const farDist = Math.max(
            Math.hypot(wl.x1 - wave.x, wl.y1 - wave.y),
            Math.hypot(wl.x2 - wave.x, wl.y2 - wave.y)
          );
          if (closest.dist <= wave.radius + 18 && farDist >= prevR - 18) {
            this.sonarWallReveals[i] = 1;
          }
        }

        if (wave.radius >= wave.maxRadius) {
          this.sonarWaves.splice(wi, 1);
        }
      }
    }

    for (const proj of this.shots) {
      if (!proj.alive) continue;
      if (proj.portalCooldown > 0) {
        proj.portalCooldown = Math.max(0, proj.portalCooldown - dt);
      }

      const subSteps = 4;
      const subDt = dt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        if (!proj.alive) break;

        if (
          (this.gameId === 'boomerang' || this.gameId === 'bladeboomerang') &&
          proj.boomerang
        ) {
          // Replay deterministic Twin-Blade Split
          if (
            this.gameId === 'bladeboomerang' &&
            this.phase === 'REPLAYING' &&
            this.replaySplitFlightTime !== null &&
            !this.bladeSplitUsedThisShot &&
            proj.boomerang.flightTime >= this.replaySplitFlightTime
          ) {
            this.triggerBladeSplit(newlySpawned);
            break;
          }

          const stepRes = stepBoomerangMotion(
            proj.boomerang,
            subDt,
            walls,
            this.gameId === 'bladeboomerang',
            this.arena
          );
          proj.x = proj.boomerang.x;
          proj.y = proj.boomerang.y;
          proj.vx = proj.boomerang.vx;
          proj.vy = proj.boomerang.vy;
          proj.bouncesLeft = proj.boomerang.bouncesLeft;
          proj.bouncesMade = proj.boomerang.bouncesMade;
          this.lastShotBounces = Math.max(this.lastShotBounces, proj.bouncesMade);

          if (stepRes.shreddedWallIndices.length > 0) {
            for (const wIdx of stepRes.shreddedWallIndices) {
              if (!this.destroyedWallIndices.has(wIdx)) {
                this.destroyedWallIndices.add(wIdx);
                this.woodWallsShredded += 1;
                const wDef = this.level.walls[wIdx];
                const mx = wDef
                  ? this.arena.x + ((wDef.x1 + wDef.x2) * 0.5) * this.arena.w
                  : proj.x;
                const my = wDef
                  ? this.arena.y + ((wDef.y1 + wDef.y2) * 0.5) * this.arena.h
                  : proj.y;
                soundEngine.playPlasticSnap();
                this.spawnSparks(mx, my, '#D97706', 14);
                this.spawnSparks(mx, my, '#FDE68A', 8);
                this.shakeTimer = Math.max(this.shakeTimer, 0.11);
                this.texts.push({
                  x: mx,
                  y: my - 18,
                  text: 'TIMBER SHRED! +REACH',
                  color: '#FBBF24',
                  life: 0.95,
                  maxLife: 0.95,
                });
                this.emitHud();
              }
            }
          }

          if (stepRes.justEnteredReturn) {
            proj.overcharged = true;
            proj.color = 'gold';
            soundEngine.playTinDing();
            this.spawnSparks(proj.x, proj.y, '#FACC15', 14);
            this.texts.push({
              x: proj.x,
              y: proj.y - 22,
              text:
                this.gameId === 'bladeboomerang'
                  ? 'RAZOR RETURN!'
                  : 'RETURN POWER!',
              color: '#FACC15',
              life: 0.85,
              maxLife: 0.85,
            });
            this.emitHud();
          }

          if (stepRes.bouncedWall && stepRes.bouncePoint) {
            soundEngine.playWoodThud();
            if (
              this.gameId === 'bladeboomerang' &&
              stepRes.bouncedWall.kind === 'mirror' &&
              !proj.overcharged
            ) {
              proj.overcharged = true;
              proj.color = 'gold';
              soundEngine.playTinDing();
              this.spawnSparks(
                stepRes.bouncePoint.x,
                stepRes.bouncePoint.y,
                '#FACC15',
                16
              );
              this.texts.push({
                x: stepRes.bouncePoint.x,
                y: stepRes.bouncePoint.y - 20,
                text: 'RAZOR SHARPENED!',
                color: '#FACC15',
                life: 0.9,
                maxLife: 0.9,
              });
            } else {
              this.spawnSparks(
                stepRes.bouncePoint.x,
                stepRes.bouncePoint.y,
                stepRes.bouncedWall.kind === 'mirror' ? '#38BDF8' : '#FACC15',
                9
              );
            }
          }

          if (proj.boomerang.caught) {
            proj.alive = false;
            this.catchesMade += 1;
            soundEngine.playMelaBell();
            this.spawnSparks(proj.boomerang.originX, proj.boomerang.originY, '#FACC15', 18);
            const stillLeft = this.targets.filter((t) => t.alive).length;
            if (this.phase === 'PLAYING' && this.lastShotKills > 0 && stillLeft > 0) {
              this.shotsLeft = Math.min(this.level.maxShots, this.shotsLeft + 1);
              this.texts.push({
                x: proj.boomerang.originX,
                y: proj.boomerang.originY - 28,
                text: 'CLEAN CATCH! +1 THROW',
                color: '#4ADE80',
                life: 1.15,
                maxLife: 1.15,
              });
            } else {
              this.texts.push({
                x: proj.boomerang.originX,
                y: proj.boomerang.originY - 26,
                text: 'CAUGHT!',
                color: '#FACC15',
                life: 0.9,
                maxLife: 0.9,
              });
            }
            this.emitHud();
            break;
          }

          if (!proj.boomerang.alive) {
            proj.alive = false;
            break;
          }
        } else {
          if (this.gameId === 'whistle') {
            this.whistleShotTime += subDt;
            // Deterministic replay of manual mid-flight Whistle Bends
            if (this.phase === 'REPLAYING' && this.lastWinningShot) {
              const nextEvt =
                this.lastWinningShot.redirects[this.replayRedirectIdx];
              if (
                nextEvt &&
                nextEvt.kind === 'manual' &&
                this.whistleShotTime >= nextEvt.flightTime
              ) {
                this.replayRedirectIdx += 1;
                this.redirectProjId = proj.id;
                this.commitWhistleRedirect(nextEvt.angle);
              }
            }
          }
          proj.x += proj.vx * subDt;
          proj.y += proj.vy * subDt;

          // 1. Prism refraction split (Prism Break)
          if (this.gameId === 'prism' && proj.color === 'white') {
            for (const pr of prisms) {
              if (pr.id === proj.prismIgnoreId) continue;
              const d = Math.hypot(proj.x - pr.x, proj.y - pr.y);
              if (d <= pr.radius + 4) {
                proj.alive = false;
                const baseAngle = Math.atan2(proj.vy, proj.vx);
                const spd = Math.hypot(proj.vx, proj.vy);
                for (const out of pr.outputs) {
                  const a =
                    baseAngle +
                    (out.angleOffsetDeg * Math.PI) / 180 +
                    pr.spinOffset;
                  newlySpawned.push({
                    id: this.nextProjId++,
                    x: pr.x + Math.cos(a) * (pr.radius + 5),
                    y: pr.y + Math.sin(a) * (pr.radius + 5),
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    color: out.color,
                    overcharged: proj.overcharged,
                    escalationLevel: proj.escalationLevel,
                    bumperCooldown: 0,
                    bouncesLeft: Math.max(3, proj.bouncesLeft),
                    bouncesMade: proj.bouncesMade,
                    portalJumps: proj.portalJumps,
                    portalCooldown: 0,
                    prismIgnoreId: pr.id,
                    alive: true,
                    trail: [{ x: pr.x, y: pr.y }],
                  });
                }
                soundEngine.playTinDing();
                this.spawnSparks(pr.x, pr.y, '#F8FAFC', 18);
                this.texts.push({
                  x: pr.x,
                  y: pr.y - 24,
                  text: `SPECTRUM ×${pr.outputs.length}!`,
                  color: '#E0E7FF',
                  life: 0.85,
                  maxLife: 0.85,
                });
                break;
              }
            }
            if (!proj.alive) break;
          }

          // 2. Wormhole Portal teleport (Portal Bankshot)
          if (this.gameId === 'portal' && proj.portalCooldown <= 0) {
            for (const g of portals) {
              const d = Math.hypot(proj.x - g.x, proj.y - g.y);
              if (d <= g.radius) {
                const exitGate = portals.find(
                  (o) => o.pairId === g.pairId && o.side !== g.side
                );
                if (exitGate) {
                  const spd = Math.min(1220, Math.hypot(proj.vx, proj.vy) * 1.18);
                  const inAngle = Math.atan2(-proj.vy, -proj.vx);
                  const entryNormalAngle = Math.atan2(g.ny, g.nx);
                  const rel = inAngle - entryNormalAngle;
                  const exitAngle = Math.atan2(exitGate.ny, exitGate.nx) - rel;

                  this.spawnSparks(g.x, g.y, g.color, 14);
                  proj.x = exitGate.x + Math.cos(exitAngle) * (exitGate.radius + 6);
                  proj.y = exitGate.y + Math.sin(exitAngle) * (exitGate.radius + 6);
                  proj.vx = Math.cos(exitAngle) * spd;
                  proj.vy = Math.sin(exitAngle) * spd;
                  proj.overcharged = true;
                  proj.portalJumps += 1;
                  this.portalJumpsMade += 1;
                  proj.portalCooldown = 0.08;
                  proj.trail.push({ x: NaN, y: NaN }); // break trail across warp
                  proj.trail.push({ x: proj.x, y: proj.y });

                  soundEngine.playTinDing();
                  this.spawnSparks(exitGate.x, exitGate.y, exitGate.color, 18);
                  this.texts.push({
                    x: exitGate.x,
                    y: exitGate.y - 26,
                    text: 'WARP OVERCHARGE!',
                    color: exitGate.color,
                    life: 0.85,
                    maxLife: 0.85,
                  });
                  this.emitHud();
                  break;
                }
              }
            }
          }

          // 2.5 Pinball Escalator Bumper Ricochet & Speed Escalation
          if (proj.bumperCooldown > 0) {
            proj.bumperCooldown = Math.max(0, proj.bumperCooldown - subDt);
          }
          if (this.gameId === 'pinball' && proj.bumperCooldown <= 0) {
            for (const b of this.bumpers) {
              const d = Math.hypot(proj.x - b.x, proj.y - b.y);
              if (d <= b.radius + 6.5) {
                const nx = (proj.x - b.x) / (d || 1);
                const ny = (proj.y - b.y) / (d || 1);
                const dot = proj.vx * nx + proj.vy * ny;
                const ref =
                  dot < 0
                    ? reflectVec(proj.vx, proj.vy, nx, ny)
                    : { x: nx, y: ny };
                const refLen = Math.hypot(ref.x, ref.y) || 1;
                const nextSpd = Math.min(
                  1480,
                  Math.hypot(proj.vx, proj.vy) * b.boostMult
                );
                proj.vx = (ref.x / refLen) * nextSpd;
                proj.vy = (ref.y / refLen) * nextSpd;
                proj.x = b.x + nx * (b.radius + 7.5);
                proj.y = b.y + ny * (b.radius + 7.5);
                proj.escalationLevel = Math.min(4, proj.escalationLevel + 1);
                proj.overcharged = proj.escalationLevel >= 2;
                proj.color = proj.escalationLevel >= 3 ? 'gold' : 'cyan';
                proj.bouncesLeft = Math.min(12, proj.bouncesLeft + 1);
                proj.bouncesMade += 1;
                proj.bumperCooldown = 0.045;
                b.hitPulse = 1;
                this.lastShotBounces = Math.max(
                  this.lastShotBounces,
                  proj.bouncesMade
                );
                this.escalationLevel = Math.max(
                  this.escalationLevel,
                  proj.escalationLevel
                );
                this.bumpersHit += 1;
                this.shakeTimer = Math.max(this.shakeTimer, 0.11);

                soundEngine.playTinDing();
                this.spawnSparks(
                  b.x + nx * b.radius,
                  b.y + ny * b.radius,
                  b.color,
                  18
                );
                this.texts.push({
                  x: b.x,
                  y: b.y - b.radius - 14,
                  text:
                    proj.escalationLevel >= 3
                      ? `OVERDRIVE P${proj.escalationLevel}!`
                      : `POWER P${proj.escalationLevel}!`,
                  color: proj.escalationLevel >= 3 ? '#F472B6' : '#FACC15',
                  life: 0.9,
                  maxLife: 0.9,
                });
                this.emitHud();
                break;
              }
            }
          }

          // 3. Wall reflections
          for (const w of walls) {
            const hit = closestPointOnSegment(proj.x, proj.y, w.x1, w.y1, w.x2, w.y2);
            if (hit.dist <= 6) {
              const dot = proj.vx * hit.nx + proj.vy * hit.ny;
              if (dot < 0) {
                if (proj.bouncesLeft <= 0) {
                  proj.alive = false;
                  this.spawnSparks(proj.x, proj.y, BEAM_HEX[proj.color], 10);
                  break;
                }
                const r = reflectVec(proj.vx, proj.vy, hit.nx, hit.ny);
                proj.vx = r.x;
                proj.vy = r.y;
                proj.x = hit.cx + hit.nx * 6.6;
                proj.y = hit.cy + hit.ny * 6.6;
                proj.bouncesLeft -= 1;
                proj.bouncesMade += 1;
                this.lastShotBounces = Math.max(this.lastShotBounces, proj.bouncesMade);
                if (this.gameId === 'portal' && proj.bouncesMade >= 2) {
                  proj.overcharged = true;
                }
                if (this.gameId === 'pinball' && proj.bouncesMade % 2 === 0) {
                  const boosted = Math.min(1480, Math.hypot(proj.vx, proj.vy) * 1.12);
                  const cur = Math.hypot(proj.vx, proj.vy) || 1;
                  proj.vx = (proj.vx / cur) * boosted;
                  proj.vy = (proj.vy / cur) * boosted;
                  proj.escalationLevel = Math.min(4, proj.escalationLevel + 1);
                  proj.overcharged = proj.escalationLevel >= 2;
                  this.escalationLevel = Math.max(
                    this.escalationLevel,
                    proj.escalationLevel
                  );
                  this.emitHud();
                }
                if (this.gameId === 'sonar') {
                  this.emitSonarWave(
                    hit.cx,
                    hit.cy,
                    this.arena.w * 0.54,
                    '#38BDF8'
                  );
                }
                soundEngine.playWoodThud();
                this.spawnSparks(
                  hit.cx,
                  hit.cy,
                  this.gameId === 'sonar'
                    ? '#22D3EE'
                    : w.kind === 'mirror'
                      ? '#38BDF8'
                      : '#E2E8F0',
                  8
                );
              }
            }
          }
          if (!proj.alive) break;
        }

        // 4. Target hits!
        const hitPad =
          this.gameId === 'boomerang' || this.gameId === 'bladeboomerang'
            ? 11
            : 6;
        for (const t of this.targets) {
          if (!t.alive) continue;
          const d = Math.hypot(proj.x - t.x, proj.y - t.y);
          if (d <= t.radius + hitPad) {
            // Check Prism color lock
            if (
              this.gameId === 'prism' &&
              t.colorLock !== 'white' &&
              proj.color !== t.colorLock
            ) {
              // Deflect wrong-wavelength beam
              const nx = (proj.x - t.x) / (d || 1);
              const ny = (proj.y - t.y) / (d || 1);
              const r = reflectVec(proj.vx, proj.vy, nx, ny);
              proj.vx = r.x;
              proj.vy = r.y;
              proj.x = t.x + nx * (t.radius + 8);
              proj.y = t.y + ny * (t.radius + 8);
              t.hitFlash = 0.8;
              soundEngine.playWoodThud();
              this.texts.push({
                x: t.x,
                y: t.y - t.radius - 12,
                text: `NEEDS ${t.colorLock.toUpperCase()} (${BEAM_BADGE[t.colorLock]})`,
                color: BEAM_HEX[t.colorLock],
                life: 0.9,
                maxLife: 0.9,
              });
              continue;
            }

            // Check Whistle / Portal / Boomerang / Blade Boomerang Armor Lock
            if (
              (this.gameId === 'whistle' ||
                this.gameId === 'portal' ||
                this.gameId === 'boomerang' ||
                this.gameId === 'bladeboomerang') &&
              t.armored &&
              !proj.overcharged
            ) {
              const nx = (proj.x - t.x) / (d || 1);
              const ny = (proj.y - t.y) / (d || 1);
              const r = reflectVec(proj.vx, proj.vy, nx, ny);
              proj.vx = r.x;
              proj.vy = r.y;
              proj.x = t.x + nx * (t.radius + 9);
              proj.y = t.y + ny * (t.radius + 9);
              if (proj.boomerang) {
                proj.boomerang.x = proj.x;
                proj.boomerang.y = proj.y;
                proj.boomerang.vx = proj.vx;
                proj.boomerang.vy = proj.vy;
              }
              t.hitFlash = 0.8;
              soundEngine.playWoodThud();
              this.texts.push({
                x: t.x,
                y: t.y - t.radius - 12,
                text:
                  this.gameId === 'whistle'
                    ? 'ARMORED! 2× WHISTLE FIRST'
                    : this.gameId === 'bladeboomerang'
                      ? 'ARMORED! SPLIT OR RETURN'
                      : this.gameId === 'boomerang'
                        ? 'ARMORED! HIT ON RETURN'
                        : 'ARMORED! USE PORTAL',
                color: '#F97316',
                life: 0.95,
                maxLife: 0.95,
              });
              continue;
            }

            // Check Pinball Escalator Required Power Lock
            if (
              this.gameId === 'pinball' &&
              t.requiredPower > proj.escalationLevel
            ) {
              const nx = (proj.x - t.x) / (d || 1);
              const ny = (proj.y - t.y) / (d || 1);
              const r = reflectVec(proj.vx, proj.vy, nx, ny);
              proj.vx = r.x;
              proj.vy = r.y;
              proj.x = t.x + nx * (t.radius + 9);
              proj.y = t.y + ny * (t.radius + 9);
              t.hitFlash = 0.8;
              soundEngine.playWoodThud();
              this.texts.push({
                x: t.x,
                y: t.y - t.radius - 12,
                text: `NEED P${t.requiredPower}! HIT BUMPER`,
                color: '#FACC15',
                life: 0.95,
                maxLife: 0.95,
              });
              continue;
            }

            // Valid Kill!
            const wasBlindKill = this.gameId === 'sonar' && t.sonarReveal < 0.25;
            t.alive = false;
            this.lastShotKills += 1;
            const remaining = this.targets.filter((x) => x.alive).length;
            soundEngine.playBalloonPop();
            this.spawnSparks(
              t.x,
              t.y,
              t.colorLock !== 'white' ? BEAM_HEX[t.colorLock] : '#FB7185',
              22
            );
            if (this.gameId === 'sonar') {
              this.emitSonarWave(t.x, t.y, this.arena.w * 0.44, '#FACC15');
            }
            this.shakeTimer = 0.16;

            const castKill = getCastDef(this.castId).killCallout;
            const killText =
              remaining === 0
                ? 'FINAL HIT!'
                : this.gameId === 'whistle'
                  ? `CHAIN ×${this.lastShotKills}!`
                  : this.gameId === 'pinball' && t.requiredPower > 1
                    ? 'OVERDRIVE SMASH!'
                    : wasBlindKill
                      ? 'BLIND ECHO HIT!'
                      : this.gameId === 'bladeboomerang' && proj.overcharged
                        ? 'RAZOR SLICE!'
                        : this.gameId === 'boomerang' && proj.overcharged
                          ? 'BACKSTAB!'
                          : proj.overcharged
                            ? 'ARMOR CRACKED!'
                            : castKill;
            this.texts.push({
              x: t.x,
              y: t.y - 20,
              text: killText,
              color: remaining === 0 ? '#FACC15' : '#38BDF8',
              life: 1.0,
              maxLife: 1.0,
            });

            if (remaining === 0) {
              // Dramatic slow-motion kill cam finish (smooth clamped target, never snaps!)
              this.slowMoTimer = 1.9;
              this.pendingClearTimer = 2.0;
              this.camTargetX = t.x;
              this.camTargetY = t.y;
              soundEngine.playMelaBell();
              this.showBanner(
                this.phase === 'REPLAYING'
                  ? 'Slow-Mo Finale!'
                  : 'All Targets Cleared — Enjoy Slow-Mo!',
                2.0
              );
              this.emitHud();
            } else if (this.gameId === 'whistle') {
              // Kill refunds +1 Whistle Charge & triggers a clean manual redirect beat!
              const cap = Math.max(3, (this.level.maxRedirects ?? 2) + 2);
              this.redirectsLeft = Math.min(cap, this.redirectsLeft + 1);
              if (this.phase === 'REPLAYING' && this.lastWinningShot) {
                const nextEvt =
                  this.lastWinningShot.redirects[this.replayRedirectIdx];
                if (nextEvt && nextEvt.kind === 'hit') {
                  this.replayRedirectIdx += 1;
                  this.redirectProjId = proj.id;
                  this.commitWhistleRedirect(nextEvt.angle);
                }
              } else if (this.phase === 'PLAYING' && this.redirectsLeft > 0) {
                this.enterWhistleRedirect(proj, 'hit');
                break;
              }
            }
          }
        }
      }

      if (proj.alive) {
        proj.trail.push({ x: proj.x, y: proj.y });
        if (proj.trail.length > 34) proj.trail.shift();
        if (this.gameId === 'whistle') {
          this.whistleRibbon.push({
            x: proj.x,
            y: proj.y,
            overcharged: proj.overcharged,
          });
          if (this.whistleRibbon.length > 420) this.whistleRibbon.shift();
        }
      }
    }

    if (newlySpawned.length > 0) {
      this.shots.push(...newlySpawned);
    }

    // Check if all projectiles finished without clearing stage
    const anyAlive = this.shots.some((s) => s.alive);
    if (!anyAlive && this.shots.length > 0) {
      this.shots = [];
      const remaining = this.targets.filter((t) => t.alive).length;
      if (remaining > 0 && this.pendingClearTimer <= 0) {
        if (this.phase === 'REPLAYING') {
          this.phase = 'STAGE_CLEAR';
          if (this.clipRecorder.isRecording) this.clipRecorder.stop();
          this.emitHud();
        } else if (this.phase === 'PLAYING') {
          if (this.shotsLeft <= 0) {
            this.phase = 'STAGE_FAILED';
            soundEngine.playPlasticSnap();
            this.emitHud();
          } else {
            this.emitHud();
          }
        }
      }
    }

    this.updateFx(rawDt);
  }

  private updateFx(dt: number) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const ft = this.texts[i];
      ft.life -= dt;
      ft.y -= 36 * dt;
      if (ft.life <= 0) this.texts.splice(i, 1);
    }
  }

  private finalizeStageClear() {
    const usedShots = this.level.maxShots - this.shotsLeft;
    this.isOneShotClear = usedShots <= 1;
    this.earnedStars = this.isOneShotClear ? 3 : usedShots === 2 ? 2 : 1;
    this.phase = 'STAGE_CLEAR';
    this.shots = [];
    if (!this.attractMode) {
      this.onStageClear({
        gameId: this.gameId,
        levelId: this.level.id,
        stars: this.earnedStars,
        isOneShot: this.isOneShotClear,
      });
    }
    this.emitHud();
  }

  private render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const worldDef = getWorldDef(this.worldId);
    const a = this.arena;

    // 1. ALWAYS clear and paint screen-space outer world backdrop BEFORE camera pan/zoom/shake
    // so viewport borders never smear or duplicate previous frames!
    renderWorldOuterBackdrop(ctx, w, h, this.worldId, this.time);

    ctx.save();
    // 2. Smooth bounds-clamped camera transform + damped impact shake
    const shakeMag =
      this.shakeTimer > 0 ? Math.min(1, this.shakeTimer / 0.16) * 5.5 : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camFocusX, -this.camFocusY);

    // 3. Camera-space Arena floor & world surface
    renderWorldArenaSurface(ctx, a, this.worldId, this.time);

    // Sonar Sniper Stealth Darkness Shroud inside arena (clears during Slow-Mo Kill Cam & Replay!)
    const isStealthDark =
      this.gameId === 'sonar' &&
      this.phase === 'PLAYING' &&
      this.slowMoTimer <= 0;
    if (isStealthDark) {
      ctx.save();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.87)';
      ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.restore();
    }

    const walls = this.getLiveWalls();
    const prisms = this.getLivePrisms();
    const portals = this.getLivePortals();

    // Persistent glowing zigzag ribbon for Whistle Arrow (stays visible across turns & Slow-Mo Kill Cam!)
    if (this.gameId === 'whistle' && this.whistleRibbon.length > 1) {
      this.drawWhistleRibbon(ctx);
    }

    // Live Laser Sightline Preview (during aiming OR Whistle Redirect freeze!)
    if (this.phase === 'PLAYING') {
      if (this.redirectActive) {
        const proj = this.shots.find(
          (s) => s.id === this.redirectProjId && s.alive
        );
        if (proj) {
          // Subtle arena focus dim leaving all targets crisp & readable
          ctx.save();
          ctx.fillStyle = 'rgba(2, 6, 23, 0.24)';
          ctx.fillRect(a.x, a.y, a.w, a.h);
          ctx.restore();

          const segs = traceSightlinePreview({
            originX: proj.x,
            originY: proj.y,
            angle: this.redirectAngle,
            walls,
            prisms: [],
            portals: [],
            maxBounces: 2,
            initialColor: this.whistleChainCount >= 1 ? 'gold' : 'red',
          });
          this.drawPreviewSegments(ctx, segs, true);

          // Countdown & aim-handle reticle around frozen arrow
          const ratio = Math.max(0, this.redirectTimer / REDIRECT_DURATION);
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, 34, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = this.isAiming ? '#FDE047' : '#FACC15';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(
            proj.x,
            proj.y,
            34,
            -Math.PI * 0.5,
            -Math.PI * 0.5 + Math.PI * 2 * ratio
          );
          ctx.stroke();

          // Explicit directional chevron showing chosen aim vector
          const tipX = proj.x + Math.cos(this.redirectAngle) * 48;
          const tipY = proj.y + Math.sin(this.redirectAngle) * 48;
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (!this.shots.some((s) => s.alive) && this.pendingClearTimer <= 0) {
        const sx = a.x + this.level.shooter.x * a.w;
        const sy = a.y + this.level.shooter.y * a.h;
        if (this.gameId === 'portal' && this.portalMode !== 'shoot') {
          const hit = raycastWalls(
            sx,
            sy,
            Math.cos(this.aimAngle),
            Math.sin(this.aimAngle),
            walls
          );
          if (hit) {
            const side = this.portalMode === 'placeA' ? 'A' : 'B';
            const color = side === 'A' ? '#F97316' : '#22D3EE';
            const px = Math.max(
              a.x + 22,
              Math.min(a.x + a.w - 22, hit.point.x + hit.nx * 14)
            );
            const py = Math.max(
              a.y + 22,
              Math.min(a.y + a.h - 22, hit.point.y + hit.ny * 14)
            );
            ctx.save();
            ctx.setLineDash([7, 5]);
            ctx.lineDashOffset = -this.time * 48;
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.6;
            ctx.globalAlpha = 0.85;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(hit.point.x, hit.point.y);
            ctx.stroke();

            // Ghost wall-mounted portal ring & exit normal preview
            ctx.setLineDash([4, 4]);
            ctx.fillStyle = `${color}2E`;
            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(px, py, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(px + hit.nx * 12, py + hit.ny * 12);
            ctx.lineTo(px + hit.nx * 32, py + hit.ny * 32);
            ctx.stroke();

            ctx.fillStyle = '#F8FAFC';
            ctx.font = '800 12px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(side, px, py + 1);
            ctx.restore();
          }
        } else if (
          this.gameId === 'boomerang' ||
          this.gameId === 'bladeboomerang'
        ) {
          const preview = traceBoomerangPreview({
            originX: sx,
            originY: sy,
            angle: this.aimAngle,
            reachFactor: this.aimReach,
            curveDir: this.boomerangCurveDir,
            arcStyle: this.boomerangArcStyle,
            arenaWidth: a.w,
            arena: a,
            maxBounces: this.level.maxBounces,
            walls,
            shredWood: this.gameId === 'bladeboomerang',
          });
          this.drawBoomerangPreview(
            ctx,
            preview.points,
            preview.apexPoint,
            preview.willCatch,
            sx,
            sy
          );
        } else if (this.gameId === 'sonar') {
          // Subtle short muzzle laser stub in Sonar mode so stealth echo-location shines
          const stubLen = 112;
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = -this.time * 36;
          ctx.strokeStyle = '#22D3EE';
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(
            sx + Math.cos(this.aimAngle) * stubLen,
            sy + Math.sin(this.aimAngle) * stubLen
          );
          ctx.stroke();
          ctx.restore();
        } else {
          const segs = traceSightlinePreview({
            originX: sx,
            originY: sy,
            angle: this.aimAngle,
            walls,
            prisms: this.gameId === 'prism' ? prisms : [],
            portals: this.gameId === 'portal' ? portals : [],
            bumpers: this.gameId === 'pinball' ? this.bumpers : [],
            maxBounces: this.gameId === 'whistle' ? 2 : 3,
            initialColor: this.gameId === 'whistle' ? 'red' : 'white',
          });
          this.drawPreviewSegments(ctx, segs, false);
        }
      }
    }

    // World-Themed Arena Border & Interior Walls (echo-revealed in Sonar mode)
    for (let wi = 0; wi < walls.length; wi++) {
      const wl = walls[wi];
      if (isStealthDark && wl.kind !== 'border') {
        const rev = this.sonarWallReveals[wl.wallIndex ?? wi - 4] ?? 0;
        if (rev <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha = rev;
        renderWorldWall(ctx, wl, this.worldId);
        // Glowing sonar wireframe highlight on freshly pinged walls
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(wl.x1, wl.y1);
        ctx.lineTo(wl.x2, wl.y2);
        ctx.stroke();
        ctx.restore();
      } else {
        renderWorldWall(ctx, wl, this.worldId);
      }
    }

    // Draw Expanding Sonar Echo Rings (clipped cleanly to arena)
    if (this.gameId === 'sonar' && this.sonarWaves.length > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(a.x, a.y, a.w, a.h);
      ctx.clip();
      for (const wave of this.sonarWaves) {
        const lifeRatio = Math.max(0, 1 - wave.radius / wave.maxRadius);
        ctx.strokeStyle = wave.color;
        ctx.globalAlpha = lifeRatio * 0.85;
        ctx.lineWidth = 2.8;
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.globalAlpha = lifeRatio * 0.3;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, Math.max(0, wave.radius - 6), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw Pinball Escalator Bumpers
    if (this.gameId === 'pinball') {
      for (const b of this.bumpers) {
        this.drawBumper(ctx, b);
      }
    }

    // Draw Prisms (Prism Break)
    for (const pr of prisms) {
      this.drawPrism(ctx, pr);
    }

    // Draw Portals (Portal Bankshot)
    for (const g of portals) {
      this.drawPortal(ctx, g);
    }

    // Draw Cast Targets (Mice, UFOs, Blimps, Fireflies, Crabs, or Bullseyes)
    for (const t of this.targets) {
      if (!t.alive) continue;
      if (isStealthDark) {
        if (t.sonarReveal <= 0.03) continue;
        ctx.save();
        ctx.globalAlpha = t.sonarReveal;
        renderCastTarget(ctx, t, this.castId, this.gameId, this.time);
        // Radar ping lock ring on revealed stealth target
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius + 7 + (1 - t.sonarReveal) * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        renderCastTarget(ctx, t, this.castId, this.gameId, this.time);
      }
    }

    // Draw Cast Hero (Cat, Star Pilot, Falcon, Tree Frog, Octopus, or Sniper)
    const sx = a.x + this.level.shooter.x * a.w;
    const sy = a.y + this.level.shooter.y * a.h;
    renderCastHero(ctx, sx, sy, this.aimAngle, this.castId, worldDef.accent, this.time);

    // Draw Active Cast Projectiles & Trails
    for (const proj of this.shots) {
      if (!proj.alive) continue;
      renderCastProjectile(ctx, proj, this.castId, this.gameId, this.time);
    }

    // Sparks
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Callouts
    for (const ft of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Subtle slow-mo cinema letterbox frame
    if (this.slowMoTimer > 0) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.fillRect(0, 0, w, 24);
      ctx.fillRect(0, h - 24, w, 24);
    }
  }

  private drawWhistleRibbon(ctx: CanvasRenderingContext2D) {
    const pts = this.whistleRibbon;
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer glowing neon ribbon
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const frac = i / pts.length;
      ctx.strokeStyle = p1.overcharged ? '#FACC15' : '#FB7185';
      ctx.globalAlpha = 0.16 + frac * 0.26;
      ctx.lineWidth = p1.overcharged ? 8 : 6.5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      ctx.strokeStyle = p1.overcharged ? '#FEF08A' : '#FDA4AF';
      ctx.globalAlpha = 0.38 + frac * 0.52;
      ctx.lineWidth = p1.overcharged ? 2.6 : 2.1;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Crisp turn-node diamonds where each mid-flight whistle bend occurred
    ctx.globalAlpha = 0.95;
    for (const node of this.whistleTurnNodes) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = node.overcharged ? '#FACC15' : '#FB7185';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPreviewSegments(
    ctx: CanvasRenderingContext2D,
    segs: ReturnType<typeof traceSightlinePreview>,
    bright: boolean
  ) {
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -this.time * 42;
    for (const seg of segs) {
      ctx.strokeStyle = seg.overcharged
        ? '#FACC15'
        : BEAM_HEX[seg.color];
      ctx.globalAlpha = bright ? 0.85 : 0.62;
      ctx.lineWidth = seg.overcharged ? 3 : 2.2;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBoomerangPreview(
    ctx: CanvasRenderingContext2D,
    points: Array<{ x: number; y: number; returning: boolean }>,
    apexPoint: Vec2 | null,
    willCatch: boolean,
    sx: number,
    sy: number
  ) {
    if (points.length < 2) return;
    ctx.save();
    // Clip preview strictly inside the playable stage area
    ctx.beginPath();
    ctx.rect(
      this.arena.x + 2,
      this.arena.y + 2,
      this.arena.w - 4,
      this.arena.h - 4
    );
    ctx.clip();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -this.time * 48;
    ctx.lineCap = 'round';

    const outboundHex =
      this.gameId === 'bladeboomerang' ? '#FB7185' : '#38BDF8';
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      ctx.strokeStyle = p1.returning ? '#FACC15' : outboundHex;
      ctx.globalAlpha = p1.returning ? 0.85 : 0.72;
      ctx.lineWidth = p1.returning ? 3.1 : 2.4;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Highlight exact farthest Apex point with a crisp target diamond + outer ring
    const apexPt = apexPoint ?? points.find((p) => p.returning);
    if (apexPt) {
      ctx.save();
      ctx.setLineDash([]);
      ctx.translate(apexPt.x, apexPt.y);
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
      ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);
      ctx.restore();
    }

    // Highlight catch ring around hero when trajectory returns cleanly for +1 throw!
    if (willCatch) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#4ADE80';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawPrism(ctx: CanvasRenderingContext2D, pr: LivePrismNode) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(this.time * 0.4 + pr.spinOffset);

    // Crystal triangle prism
    ctx.fillStyle = 'rgba(224, 231, 255, 0.16)';
    ctx.strokeStyle = '#E0E7FF';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#A855F7';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const ang = (Math.PI * 2 * i) / 3 - Math.PI * 0.5;
      const px = Math.cos(ang) * pr.radius;
      const py = Math.sin(ang) * pr.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner chromatic core dots
    ctx.shadowBlur = 0;
    pr.outputs.forEach((o, idx) => {
      const a = (Math.PI * 2 * idx) / pr.outputs.length;
      ctx.fillStyle = BEAM_HEX[o.color];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawPortal(ctx: CanvasRenderingContext2D, g: LivePortalGate) {
    ctx.save();
    ctx.translate(g.x, g.y);

    // Swirling outer ring
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 4;
    ctx.shadowColor = g.color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `${g.color}28`;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Rotating dashed inner swirl
    ctx.save();
    ctx.rotate(this.time * (g.side === 'A' ? 2.4 : -2.4));
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, g.radius * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Exit normal arrow indicator
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(g.nx * g.radius * 0.55, g.ny * g.radius * 0.55);
    ctx.lineTo(g.nx * (g.radius + 11), g.ny * (g.radius + 11));
    ctx.stroke();

    // Explicit pair label (non-hue-only affordance)
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(g.label, 0, 1);

    ctx.restore();
  }

  private drawBumper(ctx: CanvasRenderingContext2D, b: LiveBumperNode) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const pulse = b.hitPulse;
    const drawR = b.radius * (1 + pulse * 0.16);

    // Expanding impact shockwave ring
    if (pulse > 0.02) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = pulse * 0.8;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + (1 - pulse) * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Outer neon bumper cushion
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 14 + pulse * 14;
    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner glowing dome cap
    ctx.shadowBlur = 0;
    const grad = ctx.createRadialGradient(
      -drawR * 0.25,
      -drawR * 0.25,
      2,
      0,
      0,
      drawR * 0.78
    );
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, b.color);
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, drawR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Explicit non-hue-only boost emblem
    ctx.fillStyle = '#020617';
    ctx.font = '900 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+P', 0, 0.5);

    ctx.restore();
  }

  private emitHud() {
    this.onHudUpdate({
      gameId: this.gameId,
      worldId: this.worldId,
      castId: this.castId,
      phase: this.phase,
      levelId: this.level.id,
      levelName: this.level.name,
      chapterLabel: this.level.chapterLabel,
      hint: this.level.hint,
      shotsLeft: this.shotsLeft,
      maxShots: this.level.maxShots,
      targetsRemaining: this.targets.filter((t) => t.alive).length,
      targetsTotal: this.targets.length,
      lastShotBounces: this.lastShotBounces,
      lastShotKills: this.lastShotKills,
      redirectActive: this.redirectActive,
      redirectTimeRatio: this.redirectActive
        ? Math.max(0, this.redirectTimer / REDIRECT_DURATION)
        : 0,
      redirectsLeft: this.redirectsLeft,
      whistleChainCount: this.whistleChainCount,
      whistleCanTrigger:
        this.gameId === 'whistle' &&
        this.phase === 'PLAYING' &&
        !this.redirectActive &&
        this.redirectsLeft > 0 &&
        this.pendingClearTimer <= 0 &&
        this.shots.some((s) => s.alive),
      activeBeamsCount: this.shots.filter((s) => s.alive).length,
      portalJumpsMade: this.portalJumpsMade,
      boomerangCurveDir: this.boomerangCurveDir,
      boomerangArcStyle: this.boomerangArcStyle,
      boomerangReturning: this.shots.some(
        (s) => s.alive && Boolean(s.boomerang?.returning)
      ),
      catchesMade: this.catchesMade,
      escalationLevel: this.escalationLevel,
      bumpersHit: this.bumpersHit,
      sonarPingsLeft: this.sonarPingsLeft,
      sonarMaxPings: this.sonarMaxPings,
      portalMode: this.portalMode,
      customPortalsActive: Boolean(
        this.customPortalOverrides.A || this.customPortalOverrides.B
      ),
      bladeSplitAvailable:
        this.gameId === 'bladeboomerang' &&
        this.phase === 'PLAYING' &&
        !this.bladeSplitUsedThisShot &&
        this.shots.some((s) => s.alive),
      bladeSplitsUsed: this.bladeSplitsUsedTotal,
      woodWallsShredded: this.woodWallsShredded,
      earnedStars: this.earnedStars,
      isOneShotClear: this.isOneShotClear,
      canReplay: Boolean(this.lastWinningShot),
      isRecordingClip: this.clipRecorder.isRecording,
      slowMoActive: this.slowMoTimer > 0,
      hasNextLevel: this.level.id < this.levels.length,
      totalLevels: this.levels.length,
      bannerText: this.bannerText,
    });
  }
}
