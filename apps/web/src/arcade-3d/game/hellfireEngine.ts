/**
 * GAMEPAD.win — Hellfire Rider Production 60fps Canvas 2D Arcade Engine
 *
 * Features:
 * - 5 Distinct Worlds: Midnight Highway, Obsidian Skyscraper, Brimstone Bridge,
 *   Cursed Catacombs, and Hell's Citadel (with live Demon Warden Boss battle!)
 * - 3 Play Variations: Daily Seed, World Select Campaign (Sector Clears + Stars), Endless Hellride
 * - 4 Iconic Chopper Skins (Classic Hellcycle, Blue-Flame Ghost, Spectral Reaper, Solar Overlord)
 * - Articulated Hellfire Chain Whip + Overhead Grapple Slingshots + Boss Strikes
 * - Cursed Stunt Ramps, Rings of Fire, Mid-Air 360° Backflips, Near-Miss Grazes, Soul Embers & Penance Overdrive
 */

import { drawLuminousEnergyPath, drawLuminousStarFlare } from './hellfireLuminous';
import {
  BaseEnemyEntity,
  StageObjectiveTracker,
  type StageObjective,
} from './stageGenerator';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './stageGenerator';
import { hellfireSound as soundEngine } from './hellfireAudio';
import { HellfireEnemyFactory } from './hellfireEnemies';
import {
  hellfireStageGenerator,
  type HellfireStageBlueprint,
} from './hellfireStageGenerator';
import {
  getHellfireBikeSkin,
  getHellfireWorld,
  getNextHellfireWorld,
  type HellfireBikeSkinId,
  type HellfireWorldId,
} from './hellfireWorlds';
import {
  BIKE_SPRITE_METRICS,
  computeWorldMorphState,
  getHellfireSpriteBank,
  type HellfireSpriteBank,
} from './hellfireSprites';

export type HellfireMode = 'daily' | 'campaign' | 'endless';
export type HellfireStatus = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SECTOR_CLEAR' | 'GAME_OVER';

export interface HellfireHudSnapshot {
  status: HellfireStatus;
  mode: HellfireMode;
  worldId: HellfireWorldId;
  worldName: string;
  worldEmoji: string;
  worldsVisited: HellfireWorldId[];
  stageId: string;
  stageCode: string;
  stageTitle: string;
  stageIndex: number;
  stagesPerWorld: number;
  objectives: StageObjective[];
  sectorProgressPct: number; // 0..100 within current stage
  skinId: HellfireBikeSkinId;
  helmetEquipped: boolean;
  score: number;
  distanceM: number;
  speedKmh: number;
  combo: number;
  shields: number;
  maxShields: number;
  infernoPct: number; // 0..100
  overdriveActive: boolean;
  penanceReady: boolean;
  flipsTotal: number;
  smashesTotal: number;
  ringsTotal: number;
  grazesTotal: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossesDefeated: number;
  bestScore: number;
  isNewBest: boolean;
  starsEarned: number;
  dailyNumber: number;
  dailyDate: string;
  calloutText: string;
  challengeTarget: number | null;
  challengeBeaten: boolean;
}

export interface HellfireSavedStats {
  bestScore: number;
  bestDistanceM: number;
  totalFlips: number;
  totalSmashes: number;
  bossesDefeated: number;
  selectedSkin: HellfireBikeSkinId;
  helmetEquipped: boolean;
  worldStars: Partial<Record<HellfireWorldId, number>>;
  stageStars: Record<string, number>;
  dailyBestScores: Record<string, number>;
}

const STORAGE_KEY = 'gpad_hellfire_rider_stats_v2';
const MAX_PARTICLES = 56; // Strict <60 mobile GPU headroom cap

export function loadHellfireStats(): HellfireSavedStats {
  const fallback: HellfireSavedStats = {
    bestScore: 0,
    bestDistanceM: 0,
    totalFlips: 0,
    totalSmashes: 0,
    bossesDefeated: 0,
    selectedSkin: 'classic',
    helmetEquipped: true,
    worldStars: {},
    stageStars: {},
    dailyBestScores: {},
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('gpad_hellfire_rider_stats_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HellfireSavedStats> & { bestFlips?: number };
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestDistanceM: typeof parsed.bestDistanceM === 'number' ? parsed.bestDistanceM : 0,
      totalFlips: typeof parsed.totalFlips === 'number' ? parsed.totalFlips : (parsed.bestFlips ?? 0),
      totalSmashes: typeof parsed.totalSmashes === 'number' ? parsed.totalSmashes : 0,
      bossesDefeated: typeof parsed.bossesDefeated === 'number' ? parsed.bossesDefeated : 0,
      selectedSkin: parsed.selectedSkin ?? 'classic',
      helmetEquipped: typeof parsed.helmetEquipped === 'boolean' ? parsed.helmetEquipped : true,
      worldStars: parsed.worldStars && typeof parsed.worldStars === 'object' ? parsed.worldStars : {},
      stageStars: parsed.stageStars && typeof parsed.stageStars === 'object' ? parsed.stageStars : {},
      dailyBestScores: parsed.dailyBestScores && typeof parsed.dailyBestScores === 'object' ? parsed.dailyBestScores : {},
    };
  } catch {
    return fallback;
  }
}

export function saveHellfireStats(stats: HellfireSavedStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    if (stats.bestScore > 0) {
      window.localStorage.setItem('gamepad_hellfire_best', String(Math.floor(stats.bestScore)));
    }
  } catch {
    /* ignore storage quota errors */
  }
}

type EntityKind =
  | 'barricade'
  | 'wraith'
  | 'ramp'
  | 'ring'
  | 'hook'
  | 'chasm'
  | 'glass_wall'
  | 'geyser'
  | 'soul_orb'
  | 'fireball';

interface WorldEntity {
  id: number;
  kind: EntityKind;
  x: number;
  y: number; // height offset above ground (0 = on ground)
  w: number;
  h: number;
  alive: boolean;
  triggered: boolean;
  grazed: boolean;
  phase: number;
  vx?: number;
  vy?: number;
}

interface DemonBoss {
  active: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  hurtFlash: number;
  phase: number;
}

interface FireParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ember' | 'star' | 'shard';
}

interface FloatingBanner {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TrailPoint {
  x: number;
  y: number;
  overdrive: boolean;
  life: number;
}

interface PenanceBeam {
  targetX: number;
  targetY: number;
  life: number;
  maxLife: number;
}

export interface Hellfire3DEntitySnap {
  id: number;
  kind: EntityKind;
  x: number;
  y: number;
  w: number;
  h: number;
  phase: number;
  triggered: boolean;
}

export interface Hellfire3DEnemySnap {
  id: number;
  archetype: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  phase: number;
  accentColor: string;
}

export interface Hellfire3DParticleSnap {
  x: number;
  y: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ember' | 'star' | 'shard';
}

export interface Hellfire3DSnapshot {
  status: HellfireStatus;
  worldId: HellfireWorldId;
  skinId: HellfireBikeSkinId;
  helmetEquipped: boolean;
  width: number;
  height: number;
  groundY: number;
  worldScroll: number;
  elapsed: number;
  bikeX: number;
  bikeY: number;
  bikeVy: number;
  bikePitch: number;
  grounded: boolean;
  speed: number;
  wheelAngle: number;
  suspensionOffset: number;
  boostTimer: number;
  invulnTimer: number;
  overdriveTimer: number;
  penanceSlowMoTimer: number;
  shakeMag: number;
  shakeTime: number;
  chainTimer: number;
  chainDuration: number;
  chainGrappleTarget: { x: number; y: number } | null;
  boss: {
    active: boolean;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    hurtFlash: number;
    phase: number;
  };
  entities: Hellfire3DEntitySnap[];
  enemies: Hellfire3DEnemySnap[];
  particles: Hellfire3DParticleSnap[];
  penanceBeams: Array<{ targetX: number; targetY: number; life: number; maxLife: number }>;
  latestBanner: { text: string; color: string } | null;
}

export class HellfireRiderEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HellfireHudSnapshot) => void;

  private width = 960;
  private height = 540;
  private groundY = 420;
  private dpr = 1;

  private rafId: number | null = null;
  private lastTs = 0;
  private hudEmitAccum = 0;
  private reducedMotion = false;
  private render2DEnabled = true;

  // Game configuration, mode & OOP procedural stage blueprint
  private status: HellfireStatus = 'TITLE_MENU';
  private mode: HellfireMode = 'daily';
  private worldId: HellfireWorldId = 'highway';
  private stageIndex = 1;
  private readonly stagesPerWorld = 3;
  private currentStage: HellfireStageBlueprint = hellfireStageGenerator.generateStage('highway', 1);
  private objectiveTracker: StageObjectiveTracker = new StageObjectiveTracker(this.currentStage.objectives);
  private skinId: HellfireBikeSkinId = 'classic';
  private helmetEquipped = true;
  private sprites: HellfireSpriteBank = getHellfireSpriteBank();
  private worldsVisited: HellfireWorldId[] = ['highway'];
  private sectorDistanceM = 0;
  private lapIndex = 0;
  private zoneFlash = 0;
  private rng: () => number = mulberry32(1337);
  private nextEntityId = 1;
  private stats: HellfireSavedStats = loadHellfireStats();
  private challengeTarget: number | null = null;
  private challengeBeaten = false;

  // Score & run metrics
  private score = 0;
  private distanceM = 0;
  private combo = 1;
  private comboTimer = 0;
  private shields = 3;
  private readonly maxShields = 3;
  private inferno = 30; // 0..100
  private flipsTotal = 0;
  private smashesTotal = 0;
  private ringsTotal = 0;
  private grazesTotal = 0;
  private orbsTotal = 0;
  private bossesDefeatedRun = 0;
  private isNewBest = false;
  private calloutText = 'Jump ramps, hold mid-air to backflip, and whip your Hellfire Chain at rival bikers & leapers!';

  // Bike physics
  private bikeX = 210;
  private bikeY = 0;
  private bikeVy = 0;
  private bikePitch = 0;
  private airRotationAccum = 0;
  private airFlipsThisJump = 0;
  private grounded = true;
  private speed = 445;
  private boostTimer = 0;
  private invulnTimer = 0;
  private wheelAngle = 0;
  private suspensionOffset = 0;
  private enginePulse = 0;

  // Chain whip & grapple
  private chainTimer = 0;
  private chainCooldown = 0;
  private readonly chainDuration = 0.28;
  private chainGrappleTarget: { x: number; y: number } | null = null;

  // Penance Overdrive
  private penanceSlowMoTimer = 0;
  private overdriveTimer = 0;
  private penanceBeams: PenanceBeam[] = [];

  // World Boss (Stage 3 / Citadel Finale — descends dramatically mid-stage)
  private bossPending = false;
  private boss: DemonBoss = {
    active: false,
    x: 820,
    y: 165,
    hp: 4,
    maxHp: 4,
    attackCooldown: 1.8,
    hurtFlash: 0,
    phase: 0,
  };

  // Input flags
  private holdJump = false;
  private holdDive = false;

  // World, polymorphic enemies & FX
  private worldScroll = 0;
  private spawnCursorX = 680;
  private entities: WorldEntity[] = [];
  private enemies: BaseEnemyEntity[] = [];
  private particles: FireParticle[] = [];
  private tireTrail: TrailPoint[] = [];
  private banners: FloatingBanner[] = [];
  private shakeTime = 0;
  private shakeMag = 0;
  private ambientStars: Array<{ x: number; y: number; r: number; a: number }> = [];

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (hud: HellfireHudSnapshot) => void,
    options?: {
      initialMode?: HellfireMode;
      initialWorld?: HellfireWorldId;
      challengeTarget?: number | null;
    },
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize Hellfire Rider 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.mode = options?.initialMode ?? 'daily';
    this.worldId = options?.initialWorld ?? 'highway';
    this.skinId = this.stats.selectedSkin;
    this.helmetEquipped = this.stats.helmetEquipped;
    this.challengeTarget = options?.challengeTarget ?? null;

    const starRng = mulberry32(202607);
    for (let i = 0; i < 42; i += 1) {
      this.ambientStars.push({
        x: starRng(),
        y: starRng() * 0.52,
        r: 0.8 + starRng() * 1.5,
        a: 0.25 + starRng() * 0.65,
      });
    }

    this.resize();
    this.emitHud();
    this.startLoop();
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public setMode(mode: HellfireMode): void {
    this.mode = mode;
    if (mode === 'daily') {
      this.worldId = 'highway';
      this.stageIndex = 1;
      this.currentStage = hellfireStageGenerator.generateStage('highway', 1, {
        stagesPerWorld: this.stagesPerWorld,
        seedSalt: `daily-${getTodayUTCDateString()}`,
      });
      this.objectiveTracker = new StageObjectiveTracker(this.currentStage.objectives);
    }
    this.emitHud();
  }

  public setPreviewWorld(worldId: HellfireWorldId, stageIndex = 1): void {
    this.worldId = worldId;
    this.stageIndex = Math.max(1, Math.min(this.stagesPerWorld, stageIndex));
    this.currentStage = hellfireStageGenerator.generateStage(worldId, this.stageIndex, {
      stagesPerWorld: this.stagesPerWorld,
    });
    this.objectiveTracker = new StageObjectiveTracker(this.currentStage.objectives);
    this.emitHud();
  }

  public setBikeSkin(skinId: HellfireBikeSkinId): void {
    this.skinId = skinId;
    this.stats.selectedSkin = skinId;
    saveHellfireStats(this.stats);
    this.emitHud();
  }

  public setHelmetEquipped(equipped: boolean): void {
    this.helmetEquipped = equipped;
    this.stats.helmetEquipped = equipped;
    saveHellfireStats(this.stats);
    this.emitHud();
  }

  public getStatus(): HellfireStatus {
    return this.status;
  }

  public setRender2DEnabled(enabled: boolean): void {
    this.render2DEnabled = enabled;
    if (enabled) {
      this.resize();
      this.render();
    }
  }

  public getAudioStream(): MediaStream | null {
    return soundEngine.getAudioStream();
  }

  public get3DSnapshot(): Hellfire3DSnapshot {
    const activeEntities: Hellfire3DEntitySnap[] = [];
    for (let i = 0; i < this.entities.length; i += 1) {
      const e = this.entities[i];
      if (!e.alive) continue;
      activeEntities.push({
        id: e.id,
        kind: e.kind,
        x: e.x,
        y: e.y,
        w: e.w,
        h: e.h,
        phase: e.phase,
        triggered: e.triggered,
      });
    }

    const activeEnemies: Hellfire3DEnemySnap[] = [];
    for (let i = 0; i < this.enemies.length; i += 1) {
      const en = this.enemies[i];
      if (!en.alive) continue;
      activeEnemies.push({
        id: en.id,
        archetype: en.archetype,
        x: en.x,
        y: en.y,
        w: en.width,
        h: en.height,
        hp: en.hp,
        maxHp: en.maxHp,
        hitFlash: en.hitFlash,
        phase: en.phase,
        accentColor: en.accentColor,
      });
    }

    const activeParticles: Hellfire3DParticleSnap[] = [];
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      activeParticles.push({
        x: p.x,
        y: p.y,
        size: p.size,
        life: p.life,
        maxLife: p.maxLife,
        color: p.color,
        kind: p.kind,
      });
    }

    const topBanner = this.banners.length > 0 ? this.banners[this.banners.length - 1] : null;

    return {
      status: this.status,
      worldId: this.worldId,
      skinId: this.skinId,
      helmetEquipped: this.helmetEquipped,
      width: this.width,
      height: this.height,
      groundY: this.groundY,
      worldScroll: this.worldScroll,
      elapsed: this.enginePulse,
      bikeX: this.bikeX,
      bikeY: this.bikeY,
      bikeVy: this.bikeVy,
      bikePitch: this.bikePitch,
      grounded: this.grounded,
      speed: this.speed,
      wheelAngle: this.wheelAngle,
      suspensionOffset: this.suspensionOffset,
      boostTimer: this.boostTimer,
      invulnTimer: this.invulnTimer,
      overdriveTimer: this.overdriveTimer,
      penanceSlowMoTimer: this.penanceSlowMoTimer,
      shakeMag: this.shakeMag,
      shakeTime: this.shakeTime,
      chainTimer: this.chainTimer,
      chainDuration: this.chainDuration,
      chainGrappleTarget: this.chainGrappleTarget,
      boss: {
        active: this.boss.active,
        x: this.boss.x,
        y: this.boss.y,
        hp: this.boss.hp,
        maxHp: this.boss.maxHp,
        hurtFlash: this.boss.hurtFlash,
        phase: this.boss.phase,
      },
      entities: activeEntities,
      enemies: activeEnemies,
      particles: activeParticles,
      penanceBeams: this.penanceBeams,
      latestBanner: topBanner ? { text: topBanner.text, color: topBanner.color } : null,
    };
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(320, rect.height);
    const targetW = Math.floor(this.width * this.dpr);
    const targetH = Math.floor(this.height * this.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.groundY = Math.round(this.height * 0.8);
    this.bikeX = Math.max(105, Math.min(240, Math.round(this.width * 0.21)));
  }

  public startRun(mode?: HellfireMode, startWorldId?: HellfireWorldId, startStageIndex?: number): void {
    if (mode) this.mode = mode;
    const targetWorld =
      startWorldId ??
      (this.mode === 'daily' ? 'highway' : this.worldId);
    const targetStage =
      startStageIndex ??
      (this.mode === 'campaign' ? this.stageIndex : 1);

    this.worldId = targetWorld;
    this.stageIndex = Math.max(1, Math.min(this.stagesPerWorld, targetStage));
    this.worldsVisited = [targetWorld];
    this.lapIndex = 0;

    const today = getTodayUTCDateString();
    const seedSalt =
      this.mode === 'daily'
        ? `daily-${today}`
        : this.mode === 'campaign'
          ? 'campaign-v1'
          : `endless-${Date.now()}`;

    this.currentStage = hellfireStageGenerator.generateStage(this.worldId, this.stageIndex, {
      stagesPerWorld: this.stagesPerWorld,
      lapIndex: this.lapIndex,
      seedSalt,
      forceBoss: this.mode === 'campaign' ? undefined : this.worldId === 'citadel',
    });
    this.objectiveTracker = new StageObjectiveTracker(this.currentStage.objectives);

    const seed =
      this.mode === 'daily'
        ? hashString(`hellfire-rider-v3-${today}`)
        : this.mode === 'campaign'
          ? this.currentStage.seed ^ ((Date.now() & 0xffff) >>> 0)
          : (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.rng = mulberry32(seed);

    this.status = 'PLAYING';
    this.sectorDistanceM = 0;
    this.zoneFlash = 0;
    this.challengeBeaten = false;

    this.score = 0;
    this.distanceM = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.shields = this.maxShields;
    this.inferno = 30;
    this.flipsTotal = 0;
    this.smashesTotal = 0;
    this.ringsTotal = 0;
    this.grazesTotal = 0;
    this.orbsTotal = 0;
    this.bossesDefeatedRun = 0;
    this.isNewBest = false;

    this.calloutText = `Stage ${this.currentStage.stageCode} · ${this.currentStage.title} — ${this.currentStage.subtitle}`;

    this.bikeY = 0;
    this.bikeVy = 0;
    this.bikePitch = 0;
    this.airRotationAccum = 0;
    this.airFlipsThisJump = 0;
    this.grounded = true;
    this.speed = Math.round(445 * this.currentStage.speedMultiplier);
    this.boostTimer = 0.75;
    this.invulnTimer = 0.9;
    this.chainTimer = 0;
    this.chainCooldown = 0;
    this.chainGrappleTarget = null;
    this.penanceSlowMoTimer = 0;
    this.overdriveTimer = 0;
    this.penanceBeams = [];

    this.bossPending = this.currentStage.hasBoss;
    this.boss = {
      active: false,
      x: this.width - 115,
      y: 135,
      hp: Math.max(4, this.currentStage.bossHp),
      maxHp: Math.max(4, this.currentStage.bossHp),
      attackCooldown: 2.1,
      hurtFlash: 0,
      phase: 0,
    };

    this.holdJump = false;
    this.holdDive = false;
    this.worldScroll = 0;
    this.entities = [];
    this.enemies = [];
    this.particles = [];
    this.tireTrail = [];
    this.banners = [];
    this.spawnCursorX = this.width + 130;

    this.seedOpeningCourse();
    soundEngine.playHellfireRev(true);
    this.emitHud();
  }

  public advanceToNextCampaignWorld(): void {
    this.advanceToNextCampaignStage();
  }

  public advanceToNextCampaignStage(): void {
    if (this.stageIndex < this.stagesPerWorld) {
      this.startRun('campaign', this.worldId, this.stageIndex + 1);
    } else {
      const next = getNextHellfireWorld(this.worldId);
      this.startRun('campaign', next.id, 1);
    }
  }

  public pause(): void {
    if (this.status !== 'PLAYING') return;
    this.status = 'PAUSED';
    this.holdJump = false;
    this.holdDive = false;
    this.emitHud();
  }

  public resume(): void {
    if (this.status !== 'PAUSED') return;
    this.status = 'PLAYING';
    this.lastTs = performance.now();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.status = 'TITLE_MENU';
    this.holdJump = false;
    this.holdDive = false;
    this.emitHud();
  }

  public setJumpPressed(pressed: boolean): void {
    if (this.status !== 'PLAYING') return;
    if (pressed && !this.holdJump) {
      if (this.grounded) {
        this.launchJump(600);
        soundEngine.playHellfireRev(false);
      }
    }
    this.holdJump = pressed;
  }

  public setDivePressed(pressed: boolean): void {
    if (this.status !== 'PLAYING') return;
    this.holdDive = pressed;
    if (pressed && !this.grounded && this.bikeVy > -450) {
      this.bikeVy = -450;
    }
  }

  public triggerChainWhip(): void {
    if (this.status !== 'PLAYING') return;
    if (this.chainCooldown > 0) return;

    this.chainTimer = this.chainDuration;
    this.chainCooldown = 0.32;
    this.chainGrappleTarget = null;
    soundEngine.playHellfireChain();

    // 1. Check Boss Strike if Demon Warden is active and within range OR reflecting fireball
    if (this.boss.active && this.boss.hp > 0) {
      // Allow whipping fireballs back at the Warden for direct boss damage!
      const incomingBall = this.entities.find(
        (e) =>
          e.alive &&
          e.kind === 'fireball' &&
          e.x > this.bikeX - 10 &&
          e.x < this.bikeX + 260,
      );
      if (incomingBall) {
        incomingBall.alive = false;
        this.damageBoss(1, 'FIREBALL DEFLECTED!');
        this.chainGrappleTarget = { x: this.boss.x, y: this.groundY - this.boss.y };
        return;
      }
    }

    // 2. Check immediate overhead grapple hook latch
    const bikeScreenY = this.groundY - this.bikeY - 34;
    let bestHook: WorldEntity | null = null;
    let bestDist = 295;
    for (const ent of this.entities) {
      if (!ent.alive || ent.kind !== 'hook') continue;
      const hookScreenY = this.groundY - ent.y;
      const dx = ent.x - this.bikeX;
      const dy = hookScreenY - bikeScreenY;
      const dist = Math.hypot(dx, dy);
      if (dx > 18 && dx < 280 && dist < bestDist) {
        bestDist = dist;
        bestHook = ent;
      }
    }

    if (bestHook) {
      bestHook.triggered = true;
      bestHook.alive = false;
      this.chainGrappleTarget = { x: bestHook.x, y: this.groundY - bestHook.y };
      this.grounded = false;
      this.bikeVy = Math.max(590, this.bikeVy + 420);
      this.boostTimer = Math.max(this.boostTimer, 1.5);
      this.addScore(300, 'CHAIN GRAPPLE!', '#38F2FF', bestHook.x, this.groundY - bestHook.y);
      this.addInferno(16);
      this.bumpCombo();
      this.spawnBurst(bestHook.x, this.groundY - bestHook.y, 12, ['#38F2FF', '#FDE047', '#FFFFFF']);
      soundEngine.playHellfireStunt(this.combo + 1);
      this.calloutText = 'Chain Grapple slingshot! Hold Jump mid-air to backflip.';
    }
  }

  public triggerPenanceOverdrive(): void {
    if (this.status !== 'PLAYING') return;
    if (this.inferno < 100 || this.overdriveTimer > 0) return;

    this.inferno = 0;
    this.penanceSlowMoTimer = 0.82;
    this.overdriveTimer = 5.4;
    this.invulnTimer = Math.max(this.invulnTimer, 5.6);
    this.boostTimer = Math.max(this.boostTimer, 5.4);
    this.triggerShake(0.45, 11);
    soundEngine.playHellfirePenance();

    let blasted = 0;
    for (const ent of this.entities) {
      if (!ent.alive) continue;
      if (
        (ent.kind === 'barricade' ||
          ent.kind === 'wraith' ||
          ent.kind === 'glass_wall' ||
          ent.kind === 'fireball') &&
        ent.x > this.bikeX - 60 &&
        ent.x < this.width + 80
      ) {
        ent.alive = false;
        blasted += 1;
        const ty = this.groundY - ent.y - ent.h * 0.5;
        this.penanceBeams.push({ targetX: ent.x + ent.w * 0.5, targetY: ty, life: 0.72, maxLife: 0.72 });
        this.spawnBurst(ent.x + ent.w * 0.5, ty, 10, ['#FDE047', '#38F2FF', '#F43F5E']);
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (enemy.x > this.bikeX - 60 && enemy.x < this.width + 90) {
        const eb = enemy.getBounds(this.groundY);
        enemy.alive = false;
        blasted += 1;
        this.smashesTotal += 1;
        this.recordObjective('smashes', 1);
        const cx = enemy.x + enemy.width * 0.5;
        const cy = (eb.top + eb.bottom) * 0.5;
        this.penanceBeams.push({ targetX: cx, targetY: cy, life: 0.72, maxLife: 0.72 });
        this.spawnBurst(cx, cy, 10, ['#FDE047', '#38F2FF', enemy.accentColor]);
      }
    }

    // Penance Stare slams the active World Boss for 2 HP!
    if (this.boss.active && this.boss.hp > 0) {
      this.penanceBeams.push({
        targetX: this.boss.x,
        targetY: this.groundY - this.boss.y,
        life: 0.85,
        maxLife: 0.85,
      });
      this.damageBoss(2, 'PENANCE STARE HIT!');
    }

    const bonus = 400 + blasted * 180;
    this.addScore(bonus, 'PENANCE OVERDRIVE!', '#38F2FF', this.bikeX + 90, this.groundY - this.bikeY - 95);
    this.bumpCombo();
    this.calloutText = 'BLUE FLAME OVERDRIVE! Invulnerable + 2× score surge.';
    this.emitHud();
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private recordObjective(metricKey: string, delta = 1): void {
    const newlyDone = this.objectiveTracker.recordDelta(metricKey, delta);
    for (const obj of newlyDone) {
      this.addScore(
        350,
        `GOAL: ${obj.label.toUpperCase()}!`,
        '#34D399',
        this.bikeX + 80,
        this.groundY - this.bikeY - 108,
      );
      soundEngine.playHellfireStunt(6);
    }
  }

  private damageBoss(dmg: number, label: string): void {
    if (!this.boss.active || this.boss.hp <= 0) return;
    this.boss.hp = Math.max(0, this.boss.hp - dmg);
    this.boss.hurtFlash = 0.45;
    this.bumpCombo();
    this.addInferno(14);
    this.triggerShake(0.24, 8);
    this.spawnBurst(this.boss.x, this.groundY - this.boss.y, 14, ['#FDE047', '#F43F5E', '#38F2FF']);
    soundEngine.playHellfireSmash(false);

    if (this.boss.hp <= 0) {
      this.boss.active = false;
      this.bossesDefeatedRun += 1;
      this.recordObjective('boss_defeated', 1);
      this.shields = this.maxShields;
      this.boostTimer = Math.max(this.boostTimer, 2.2);
      this.addScore(
        1500,
        `${this.currentStage.bossName.toUpperCase()} BANISHED!`,
        '#FDE047',
        this.boss.x - 40,
        this.groundY - this.boss.y - 20,
      );
      soundEngine.playHellfirePenance();
      this.calloutText = `${this.currentStage.bossName} BANISHED! Shields restored +1,500 bonus!`;

      if (this.mode === 'campaign') {
        this.completeCampaignSector();
      } else {
        this.transitionWorld(getNextHellfireWorld(this.worldId).id);
      }
    } else {
      this.addScore(280, `${label} (${this.boss.hp} HP)`, '#FB7185', this.boss.x - 30, this.groundY - this.boss.y - 20);
    }
    this.emitHud();
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      this.update(rawDt);
      if (this.render2DEnabled) {
        this.render();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private spawnOrbArc(startX: number, baseH: number, peakH: number, count: number, stepX: number): void {
    for (let i = 0; i < count; i += 1) {
      const t = count <= 1 ? 0.5 : i / (count - 1);
      const arc = Math.sin(t * Math.PI) * (peakH - baseH);
      this.entities.push({
        id: this.nextEntityId++,
        kind: 'soul_orb',
        x: startX + i * stepX,
        y: baseH + arc,
        w: 22,
        h: 22,
        alive: true,
        triggered: false,
        grazed: false,
        phase: i * 0.5,
      });
    }
  }

  private seedOpeningCourse(): void {
    const base = this.width + 70;
    const agg = this.currentStage.enemyAggression;

    // Give every stage an immediate, readable, action-packed opening showcase!
    this.entities.push({
      id: this.nextEntityId++,
      kind: 'ramp',
      x: base + 40,
      y: 0,
      w: 112,
      h: 46,
      alive: true,
      triggered: false,
      grazed: false,
      phase: 0,
    });
    this.spawnOrbArc(base + 170, 115, 190, 3, 48);
    this.entities.push({
      id: this.nextEntityId++,
      kind: 'ring',
      x: base + 275,
      y: 138,
      w: 64,
      h: 96,
      alive: true,
      triggered: false,
      grazed: false,
      phase: 0,
    });

    // Spawn an immediate signature enemy (Rival Biker on odd stages, Leaper Stalker on even stages)
    const openerKind = this.stageIndex % 2 === 1 ? 'rival_biker' : 'leaper_demon';
    this.enemies.push(
      HellfireEnemyFactory.create({
        id: this.nextEntityId++,
        archetype: openerKind,
        x: base + 610,
        aggression: agg,
      }),
    );

    this.spawnCursorX = base + Math.round(920 * this.currentStage.spawnGapScale);
  }

  /**
   * Blueprint-driven procedural encounter spawner.
   * Uses HellfireStageGenerator.pickWeightedEncounter() + polymorphic EnemyFactory
   * instead of hardcoded per-level/per-world branches.
   */
  private spawnNextPattern(): void {
    const x = this.spawnCursorX;
    const gapScale = this.currentStage.spawnGapScale;
    const agg = this.currentStage.enemyAggression;
    const encounter = hellfireStageGenerator.pickWeightedEncounter(this.currentStage, this.rng);

    switch (encounter) {
      case 'rival_biker_charge': {
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: 'rival_biker',
            x: x + 40,
            aggression: agg,
          }),
        );
        this.spawnOrbArc(x + 10, 75, 145, 3, 46);
        if (this.rng() < 0.45 * agg) {
          this.enemies.push(
            HellfireEnemyFactory.create({
              id: this.nextEntityId++,
              archetype: 'rival_biker',
              x: x + 310,
              aggression: agg,
            }),
          );
          this.spawnCursorX = x + Math.round((610 + this.rng() * 110) * gapScale);
        } else {
          this.spawnCursorX = x + Math.round((470 + this.rng() * 110) * gapScale);
        }
        break;
      }

      case 'leaper_ambush': {
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: 'leaper_demon',
            x: x + 30,
            aggression: agg,
          }),
        );
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'ramp',
          x: x + 230,
          y: 0,
          w: 112,
          h: 46,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'ring',
          x: x + 440,
          y: 142,
          w: 64,
          h: 96,
          alive: true,
          triggered: false,
          grazed: false,
          phase: this.rng() * 6,
        });
        this.spawnCursorX = x + Math.round((640 + this.rng() * 120) * gapScale);
        break;
      }

      case 'raider_pack': {
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: 'chaser_rider',
            x: x + 20,
            aggression: agg,
          }),
        );
        this.spawnOrbArc(x + 120, 65, 130, 3, 44);
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: this.rng() < 0.5 ? 'wraith' : 'leaper_demon',
            x: x + 310,
            altitude: 58,
            aggression: agg,
          }),
        );
        this.spawnCursorX = x + Math.round((590 + this.rng() * 120) * gapScale);
        break;
      }

      case 'glass_breach_blitz': {
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'glass_wall',
          x,
          y: 0,
          w: 36,
          h: 82,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.spawnOrbArc(x + 85, 65, 135, 3, 45);
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: this.rng() < 0.55 ? 'chaser_rider' : 'wraith',
            x: x + 280,
            altitude: 52,
            aggression: agg,
          }),
        );
        this.spawnCursorX = x + Math.round((560 + this.rng() * 115) * gapScale);
        break;
      }

      case 'geyser_gauntlet': {
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'geyser',
          x,
          y: 0,
          w: 44,
          h: 118,
          alive: true,
          triggered: false,
          grazed: false,
          phase: this.rng() * 3,
        });
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'hook',
          x: x + 150,
          y: 210,
          w: 38,
          h: 38,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: this.rng() < 0.5 ? 'leaper_demon' : 'rival_biker',
            x: x + 340,
            aggression: agg,
          }),
        );
        this.spawnCursorX = x + Math.round((600 + this.rng() * 120) * gapScale);
        break;
      }

      case 'grapple_sky_wraith': {
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'barricade',
          x,
          y: 0,
          w: 44,
          h: 48,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'hook',
          x: x + 185,
          y: 205,
          w: 38,
          h: 38,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: 'wraith',
            x: x + 390,
            altitude: 72,
            aggression: agg,
          }),
        );
        this.spawnCursorX = x + Math.round((620 + this.rng() * 120) * gapScale);
        break;
      }

      case 'barricade_biker_combo': {
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'barricade',
          x,
          y: 0,
          w: 44,
          h: 50,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.spawnOrbArc(x + 95, 55, 110, 3, 44);
        this.enemies.push(
          HellfireEnemyFactory.create({
            id: this.nextEntityId++,
            archetype: 'rival_biker',
            x: x + 305,
            aggression: agg,
          }),
        );
        this.spawnCursorX = x + Math.round((580 + this.rng() * 120) * gapScale);
        break;
      }

      case 'stunt_chasm_ring':
      default: {
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'ramp',
          x,
          y: 0,
          w: 112,
          h: 46,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'chasm',
          x: x + 135,
          y: 0,
          w: 165,
          h: 24,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
        });
        this.spawnOrbArc(x + 150, 118, 192, 3, 48);
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'ring',
          x: x + 235,
          y: 138,
          w: 64,
          h: 96,
          alive: true,
          triggered: false,
          grazed: false,
          phase: this.rng() * 6,
        });
        this.spawnCursorX = x + Math.round((560 + this.rng() * 120) * gapScale);
        break;
      }
    }
  }

  private transitionWorld(nextId: HellfireWorldId): void {
    const prevWorld = this.worldId;
    this.worldId = nextId;
    this.sectorDistanceM = 0;
    this.zoneFlash = 1;
    if (!this.worldsVisited.includes(nextId)) {
      this.worldsVisited.push(nextId);
    }
    if (nextId === 'highway' && prevWorld === 'citadel') {
      this.lapIndex += 1;
    }

    const nextDef = getHellfireWorld(nextId);
    const nextStageIdx = this.mode === 'daily' || this.mode === 'endless' ? Math.min(this.stagesPerWorld, 1 + this.lapIndex) : this.stageIndex;
    this.currentStage = hellfireStageGenerator.generateStage(nextId, nextStageIdx, {
      stagesPerWorld: this.stagesPerWorld,
      lapIndex: this.lapIndex,
      seedSalt: this.mode === 'daily' ? `daily-${getTodayUTCDateString()}` : `endless-${this.lapIndex}`,
      forceBoss: nextDef.hasBoss,
    });
    this.objectiveTracker = new StageObjectiveTracker(this.currentStage.objectives);

    this.boostTimer = Math.max(this.boostTimer, 1.8);
    if (prevWorld === 'skyscraper') {
      this.launchJump(620);
    }

    this.bossPending = this.currentStage.hasBoss;
    this.boss = {
      active: false,
      x: this.width - 115,
      y: 135,
      hp: Math.max(4, this.currentStage.bossHp),
      maxHp: Math.max(4, this.currentStage.bossHp),
      attackCooldown: 1.8,
      hurtFlash: 0,
      phase: 0,
    };
    this.addScore(400, `${nextDef.name.toUpperCase()}!`, nextDef.accentHex, this.bikeX + 95, this.groundY - 125);
    this.calloutText = this.currentStage.hasBoss
      ? `${nextDef.name} — Fight through to summon ${this.currentStage.bossName}!`
      : `${nextDef.name} — ${this.currentStage.title}`;
    soundEngine.playHellfireStunt(this.combo + 1);
    this.emitHud();
  }

  private completeCampaignSector(): void {
    this.status = 'SECTOR_CLEAR';
    this.holdJump = false;
    this.holdDive = false;
    this.addScore(600, 'SECTOR CLEARED!', '#34D399', this.bikeX + 60, this.groundY - 120);
    soundEngine.playHellfirePenance();
    this.persistRunStats(true);
    this.emitHud();
  }

  private launchJump(vy: number): void {
    this.grounded = false;
    this.bikeVy = vy;
    this.airRotationAccum = 0;
    this.airFlipsThisJump = 0;
    this.bikePitch = -0.26;
    const skin = getHellfireBikeSkin(this.skinId);
    this.spawnBurst(this.bikeX - 24, this.groundY - 4, 8, [skin.cGold, skin.cMid, skin.cDeep]);
  }

  private update(rawDt: number): void {
    this.enginePulse += rawDt * 8;

    if (this.status === 'TITLE_MENU') {
      this.worldScroll += 240 * rawDt;
      this.wheelAngle += 10 * rawDt;
      this.suspensionOffset = Math.sin(this.enginePulse * 1.4) * 1.6;
      this.emitTireTrail(rawDt, 240);
      this.updateParticles(rawDt);
      return;
    }

    if (this.status !== 'PLAYING') {
      this.updateParticles(rawDt * 0.35);
      return;
    }

    let timeScale = 1;
    if (this.penanceSlowMoTimer > 0) {
      this.penanceSlowMoTimer = Math.max(0, this.penanceSlowMoTimer - rawDt);
      timeScale = 0.3;
    }
    const dt = rawDt * timeScale;

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - rawDt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - rawDt);
    if (this.chainTimer > 0) this.chainTimer = Math.max(0, this.chainTimer - rawDt);
    if (this.chainCooldown > 0) this.chainCooldown = Math.max(0, this.chainCooldown - rawDt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - rawDt);
    if (this.zoneFlash > 0) this.zoneFlash = Math.max(0, this.zoneFlash - rawDt * 1.8);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - rawDt);

    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    const baseSpeed =
      445 * this.currentStage.speedMultiplier +
      this.lapIndex * 55 +
      Math.min(220, this.distanceM * 0.1);
    const boostAdd = this.overdriveTimer > 0 ? 185 : this.boostTimer > 0 ? 125 : 0;
    const targetSpeed = baseSpeed + boostAdd;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 4.5);

    const dx = this.speed * dt;
    this.worldScroll += dx;
    this.wheelAngle += dx / 22;

    const deltaM = dx * 0.045;
    this.distanceM += deltaM;
    this.sectorDistanceM += deltaM;
    this.score += deltaM * (this.overdriveTimer > 0 ? 4.4 : 2.1) * (1 + (this.combo - 1) * 0.12);

    // Check Challenge Target beaten!
    if (this.challengeTarget !== null && !this.challengeBeaten && Math.round(this.score) > this.challengeTarget) {
      this.challengeBeaten = true;
      this.banners.push({
        x: this.bikeX + 60,
        y: this.groundY - this.bikeY - 110,
        text: 'CHALLENGE CRUSHED!',
        color: '#34D399',
        life: 1.4,
        maxLife: 1.4,
      });
      soundEngine.playHellfireStunt(7);
      this.calloutText = `You beat the ${this.challengeTarget.toLocaleString()} pt target! Keep pushing the record!`;
    }

    // Trigger climactic World Boss descent at 55% progress on Boss stages!
    if (this.bossPending && !this.boss.active && this.sectorDistanceM >= this.currentStage.targetDistance * 0.55) {
      this.bossPending = false;
      this.boss.active = true;
      this.boss.x = this.width - 110;
      this.boss.y = 140;
      this.boss.attackCooldown = 1.6;
      this.zoneFlash = 0.85;
      this.triggerShake(0.35, 9);
      this.addScore(
        350,
        `${this.currentStage.bossName.toUpperCase()} DESCENDS!`,
        '#FB7185',
        this.bikeX + 100,
        this.groundY - 130,
      );
      this.calloutText = `${this.currentStage.bossName} arrived! Whip fireballs back (Space) or unleash Penance!`;
      soundEngine.playHellfirePenance();
      this.emitHud();
    }

    // Procedural Stage / Sector Progression
    if (!this.boss.active && !this.bossPending && this.sectorDistanceM >= this.currentStage.targetDistance) {
      if (this.mode === 'campaign') {
        this.completeCampaignSector();
        return;
      }
      this.transitionWorld(getNextHellfireWorld(this.worldId).id);
    }

    // Demon Warden Boss AI (Hell's Citadel)
    if (this.boss.active && this.boss.hp > 0) {
      this.boss.phase += dt * 2.8;
      this.boss.x = this.width - 108 + Math.sin(this.boss.phase * 0.8) * 26;
      this.boss.y = 110 + Math.sin(this.boss.phase * 1.4) * 58;
      if (this.boss.hurtFlash > 0) {
        this.boss.hurtFlash = Math.max(0, this.boss.hurtFlash - rawDt);
      }
      this.boss.attackCooldown -= dt;
      if (this.boss.attackCooldown <= 0) {
        this.boss.attackCooldown = Math.max(1.35, 2.35 - this.lapIndex * 0.25);
        // Launch glowing Demon Fireball at Rider (whip with Chain to deflect back at Boss!)
        this.entities.push({
          id: this.nextEntityId++,
          kind: 'fireball',
          x: this.boss.x - 32,
          y: Math.max(24, this.boss.y - 10),
          w: 34,
          h: 34,
          alive: true,
          triggered: false,
          grazed: false,
          phase: 0,
          vx: -230,
        });
        soundEngine.playHellfireRev(false);
      }
    }

    // Bike vertical & backflip physics
    if (!this.grounded) {
      const gravity = this.holdDive ? 2250 : 1480;
      this.bikeVy -= gravity * dt;
      this.bikeY += this.bikeVy * dt;

      if (this.holdJump) {
        const flipRate = 7.7;
        this.bikePitch -= flipRate * dt;
        this.airRotationAccum += flipRate * dt;
        const completed = Math.floor(this.airRotationAccum / (Math.PI * 1.9));
        if (completed > this.airFlipsThisJump) {
          this.airFlipsThisJump = completed;
          this.flipsTotal += 1;
          this.recordObjective('flips', 1);
          this.bumpCombo();
          this.addInferno(18);
          this.addScore(
            300 * this.airFlipsThisJump,
            this.airFlipsThisJump > 1 ? `DOUBLE BACKFLIP ×${this.airFlipsThisJump}!` : 'HELLFIRE BACKFLIP!',
            '#FDE047',
            this.bikeX,
            this.groundY - this.bikeY - 82,
          );
          soundEngine.playHellfireStunt(this.combo);
          this.spawnBurst(this.bikeX, this.groundY - this.bikeY - 26, 12, ['#FDE047', '#FB923C', '#FFFFFF']);
        }
      } else {
        const normPitch = Math.atan2(Math.sin(this.bikePitch), Math.cos(this.bikePitch));
        this.bikePitch = normPitch * Math.pow(0.06, dt);
      }

      if (this.bikeY <= 0) {
        this.bikeY = 0;
        this.bikeVy = 0;
        this.grounded = true;

        const overChasm = this.entities.some(
          (e) => e.alive && e.kind === 'chasm' && this.bikeX > e.x + 14 && this.bikeX < e.x + e.w - 14,
        );
        if (overChasm && this.overdriveTimer <= 0) {
          this.handleDamage('Fell into Lava Chasm — launch off ramps or grapple!', true);
          this.bikeVy = 540;
          this.grounded = false;
        } else {
          const normAngle = Math.abs(Math.atan2(Math.sin(this.bikePitch), Math.cos(this.bikePitch)));
          if (normAngle > 2.05 && this.overdriveTimer <= 0 && this.invulnTimer <= 0) {
            this.bikePitch = 0;
            this.handleDamage('Rough upside-down landing! Release Jump before touchdown.', false);
          } else {
            this.bikePitch = 0;
            this.suspensionOffset = 7;
            if (this.airFlipsThisJump > 0) {
              this.boostTimer = Math.max(this.boostTimer, 1.55);
              this.addScore(160, 'CLEAN WHEELIE BOOST!', '#34D399', this.bikeX + 20, this.groundY - 72);
              soundEngine.playHellfireRev(true);
              this.spawnBurst(this.bikeX - 18, this.groundY - 4, 10, ['#34D399', '#FDE047', '#F97316']);
            }
          }
        }
        this.airFlipsThisJump = 0;
        this.airRotationAccum = 0;
      }
    } else {
      this.suspensionOffset += (Math.sin(this.enginePulse * 2.1) * 1.4 - this.suspensionOffset) * Math.min(1, dt * 16);
      const targetPitch = this.boostTimer > 0 ? -0.18 : 0;
      this.bikePitch += (targetPitch - this.bikePitch) * Math.min(1, dt * 10);

      const overChasm = this.entities.some(
        (e) => e.alive && e.kind === 'chasm' && this.bikeX > e.x + 22 && this.bikeX < e.x + e.w - 22,
      );
      if (overChasm) {
        if (this.overdriveTimer > 0) {
          this.launchJump(470);
        } else {
          this.handleDamage('Lava Chasm! Jump or use ramps to clear canyon gaps.', true);
          this.launchJump(525);
        }
      }
    }

    // Spawn & advance entities
    this.spawnCursorX -= dx;
    while (this.spawnCursorX < this.width + 420) {
      this.spawnNextPattern();
    }

    const bikeBox = {
      left: this.bikeX - 28,
      right: this.bikeX + 32,
      top: this.groundY - this.bikeY - 52,
      bottom: this.groundY - this.bikeY,
    };

    const chainActive = this.chainTimer > 0;
    const chainReach = {
      left: this.bikeX + 4,
      right: this.bikeX + 240,
      top: this.groundY - this.bikeY - 150,
      bottom: this.groundY - this.bikeY + 18,
    };

    for (const ent of this.entities) {
      ent.x -= dx;
      if (ent.vx) ent.x += ent.vx * dt;
      ent.phase += dt * 4.5;

      if (!ent.alive) continue;

      // Geyser eruption active cycle (pulses up/down smoothly so timing is fair & telegraphed)
      const geyserErupting = ent.kind === 'geyser' ? Math.sin(ent.phase * 0.72) > -0.15 : true;
      const effectiveH = ent.kind === 'geyser' ? (geyserErupting ? ent.h : 22) : ent.h;

      const entBox = {
        left: ent.x,
        right: ent.x + ent.w,
        top: this.groundY - ent.y - effectiveH,
        bottom: this.groundY - ent.y,
      };

      // 1. Chain whip smash / deflect
      if (
        chainActive &&
        (ent.kind === 'barricade' ||
          ent.kind === 'wraith' ||
          ent.kind === 'glass_wall' ||
          ent.kind === 'fireball') &&
        this.boxesOverlap(chainReach, entBox)
      ) {
        ent.alive = false;
        this.smashesTotal += 1;
        this.recordObjective('smashes', 1);
        this.bumpCombo();
        this.addInferno(ent.kind === 'wraith' ? 16 : 12);

        if (ent.kind === 'fireball' && this.boss.active) {
          this.damageBoss(1, 'FIREBALL DEFLECTED!');
          continue;
        }

        const isGlass = ent.kind === 'glass_wall';
        const pts = ent.kind === 'wraith' ? 220 : isGlass ? 180 : 150;
        const label = ent.kind === 'wraith' ? 'WRAITH SMASH!' : isGlass ? 'GLASS SHATTER!' : 'CHAIN SMASH!';
        const color = isGlass ? '#38F2FF' : '#FDE047';
        this.addScore(pts, label, color, ent.x + ent.w * 0.5, entBox.top + 10);
        this.spawnBurst(
          ent.x + ent.w * 0.5,
          entBox.top + effectiveH * 0.5,
          12,
          isGlass ? ['#38F2FF', '#E0F2FE', '#60A5FA'] : ['#FDE047', '#F97316', '#F43F5E'],
          isGlass ? 'shard' : 'star',
        );
        soundEngine.playHellfireSmash(isGlass);
        this.triggerShake(0.14, 5);
        continue;
      }

      // 2. Near-Miss Graze Bonus
      if (
        !ent.grazed &&
        (ent.kind === 'barricade' || ent.kind === 'wraith' || ent.kind === 'geyser' || ent.kind === 'fireball') &&
        entBox.right < bikeBox.left &&
        bikeBox.left - entBox.right < 26
      ) {
        const vertDist = Math.abs(bikeBox.bottom - entBox.top);
        if (vertDist < 54) {
          ent.grazed = true;
          this.grazesTotal += 1;
          this.recordObjective('grazes', 1);
          this.bumpCombo();
          this.addInferno(10);
          this.addScore(120, 'CLOSE CALL!', '#38F2FF', this.bikeX, bikeBox.top - 18);
          soundEngine.playHellfireStunt(Math.min(5, this.combo));
          this.spawnBurst(this.bikeX - 10, bikeBox.bottom - 10, 6, ['#38F2FF', '#FFFFFF']);
        }
      }

      // 3. Direct bike overlap
      if (!this.boxesOverlap(bikeBox, entBox)) continue;

      if (ent.kind === 'soul_orb') {
        ent.alive = false;
        this.orbsTotal += 1;
        this.recordObjective('orbs', 1);
        this.addInferno(7);
        this.addScore(65, 'SOUL EMBER', '#6EE7B7', ent.x, entBox.top);
        this.spawnBurst(ent.x + 10, entBox.top + 10, 5, ['#6EE7B7', '#38F2FF', '#FFFFFF']);
        soundEngine.playGridLockStep(this.combo + 2);
      } else if (ent.kind === 'ramp' && !ent.triggered && this.bikeY < 32) {
        ent.triggered = true;
        this.launchJump(695);
        this.boostTimer = Math.max(this.boostTimer, 0.95);
        this.addScore(100, 'STUNT LAUNCH!', '#FB923C', this.bikeX + 20, bikeBox.top - 12);
        soundEngine.playHellfireRev(true);
      } else if (ent.kind === 'ring' && !ent.triggered) {
        ent.triggered = true;
        this.ringsTotal += 1;
        this.recordObjective('rings', 1);
        this.bumpCombo();
        this.addInferno(20);
        this.boostTimer = Math.max(this.boostTimer, 1.35);
        this.addScore(250, 'RING OF FIRE!', '#FDE047', ent.x + ent.w * 0.5, entBox.top);
        this.spawnBurst(ent.x + ent.w * 0.5, entBox.top + ent.h * 0.5, 14, ['#FDE047', '#F97316', '#FFFFFF']);
        soundEngine.playHellfireStunt(this.combo);
      } else if (
        ent.kind === 'barricade' ||
        ent.kind === 'wraith' ||
        ent.kind === 'glass_wall' ||
        ent.kind === 'fireball' ||
        (ent.kind === 'geyser' && geyserErupting)
      ) {
        if (this.overdriveTimer > 0 || (ent.kind === 'glass_wall' && this.boostTimer > 0)) {
          ent.alive = false;
          this.smashesTotal += 1;
          this.recordObjective('smashes', 1);
          this.bumpCombo();
          const isGlass = ent.kind === 'glass_wall';
          this.addScore(
            isGlass ? 160 : 240,
            isGlass ? 'GLASS BREACH!' : 'OVERDRIVE SMASH!',
            '#38F2FF',
            ent.x + ent.w * 0.5,
            entBox.top,
          );
          this.spawnBurst(ent.x + ent.w * 0.5, entBox.top + effectiveH * 0.5, 10, ['#38F2FF', '#FDE047', '#FFFFFF'], 'shard');
          soundEngine.playHellfireSmash(isGlass);
          this.triggerShake(0.14, 5);
        } else {
          if (ent.kind !== 'geyser') ent.alive = false;
          const msg =
            ent.kind === 'geyser'
              ? 'Scorched by Lava Geyser! Jump or Grapple over eruptions.'
              : ent.kind === 'fireball'
                ? 'Hit by Warden Fireball! Whip Chain (Space) to deflect it back!'
                : ent.kind === 'wraith'
                  ? 'Wraith Rider hit! Whip Chain (Space) to smash demons.'
                  : 'Obstacle impact! Jump or Chain Whip to shatter barriers.';
          this.handleDamage(msg, false);
        }
      }
    }

    // Polymorphic OOP Enemy AI update, Chain Whip, Graze & Collision
    const enemyCtx = {
      dt,
      scrollDx: dx,
      groundY: this.groundY,
      playerX: this.bikeX,
      playerY: this.bikeY,
      playerSpeed: this.speed,
      difficultyScale: this.currentStage.enemyAggression,
    };

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.update(enemyCtx);
      const eb = enemy.getBounds(this.groundY);

      // 1. Chain Whip Strike
      if (chainActive && this.boxesOverlap(chainReach, eb)) {
        const defeated = enemy.takeDamage(1);
        if (defeated) {
          this.smashesTotal += 1;
          this.recordObjective('smashes', 1);
          this.bumpCombo();
          this.addInferno(enemy.infernoReward);
          this.addScore(
            enemy.scoreValue,
            enemy.getDefeatBanner(),
            enemy.accentColor,
            enemy.x + enemy.width * 0.5,
            eb.top + 6,
          );
          this.spawnBurst(
            enemy.x + enemy.width * 0.5,
            (eb.top + eb.bottom) * 0.5,
            13,
            ['#FDE047', enemy.accentColor, '#FFFFFF'],
            'star',
          );
          soundEngine.playHellfireSmash(false);
          this.triggerShake(0.16, 6);
        }
        continue;
      }

      // 2. Near-Miss Graze over/under enemy bikers & leaping stalkers
      if (!enemy.grazed && eb.right < bikeBox.left && bikeBox.left - eb.right < 32) {
        const vertGap = Math.min(Math.abs(bikeBox.bottom - eb.top), Math.abs(eb.bottom - bikeBox.top));
        if (vertGap < 68) {
          enemy.grazed = true;
          this.grazesTotal += 1;
          this.recordObjective('grazes', 1);
          this.bumpCombo();
          this.addInferno(12);
          this.addScore(150, 'CLOSE CALL!', '#38F2FF', this.bikeX, bikeBox.top - 18);
          soundEngine.playHellfireStunt(Math.min(6, this.combo));
          this.spawnBurst(this.bikeX - 10, bikeBox.bottom - 10, 6, ['#38F2FF', '#FFFFFF']);
        }
      }

      // 3. Direct Collision with Hero
      if (!this.boxesOverlap(bikeBox, eb)) continue;

      if (this.overdriveTimer > 0) {
        enemy.alive = false;
        this.smashesTotal += 1;
        this.recordObjective('smashes', 1);
        this.bumpCombo();
        this.addScore(
          enemy.scoreValue,
          'OVERDRIVE WRECK!',
          '#38F2FF',
          enemy.x + enemy.width * 0.5,
          eb.top,
        );
        this.spawnBurst(enemy.x + enemy.width * 0.5, (eb.top + eb.bottom) * 0.5, 12, ['#38F2FF', '#FDE047', '#FFFFFF']);
        soundEngine.playHellfireSmash(false);
        this.triggerShake(0.15, 5);
      } else {
        enemy.alive = false;
        this.handleDamage(enemy.damageReason, false);
      }
    }

    this.entities = this.entities.filter((e) => e.x + e.w > -140);
    this.enemies = this.enemies.filter((e) => e.alive && !e.isOffscreen(180));

    this.emitTireTrail(dt, this.speed);
    this.updateParticles(rawDt);

    for (const beam of this.penanceBeams) beam.life -= rawDt;
    this.penanceBeams = this.penanceBeams.filter((b) => b.life > 0);

    for (const banner of this.banners) {
      banner.y -= 42 * rawDt;
      banner.life -= rawDt;
    }
    this.banners = this.banners.filter((b) => b.life > 0);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private handleDamage(reason: string, forceBounce: boolean): void {
    if (this.invulnTimer > 0 && !forceBounce) return;

    this.shields -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.invulnTimer = 1.35;
    this.calloutText = reason;
    this.triggerShake(0.28, 9);
    this.spawnBurst(this.bikeX, this.groundY - this.bikeY - 26, 16, ['#F43F5E', '#FB923C', '#FDE047']);
    soundEngine.playHellfireCrash();

    if (this.shields <= 0) {
      this.finishRun();
    } else {
      this.banners.push({
        x: this.bikeX + 20,
        y: this.groundY - this.bikeY - 70,
        text: `SHIELD HIT (${this.shields} LEFT)`,
        color: '#FB7185',
        life: 0.95,
        maxLife: 0.95,
      });
      this.emitHud();
    }
  }

  private persistRunStats(sectorCleared: boolean): void {
    const finalScore = Math.round(this.score);
    const finalDist = Math.round(this.distanceM);
    const today = getTodayUTCDateString();

    if (finalScore > this.stats.bestScore) {
      this.stats.bestScore = finalScore;
      this.isNewBest = true;
    }
    if (finalDist > this.stats.bestDistanceM) {
      this.stats.bestDistanceM = finalDist;
    }
    this.stats.totalFlips += this.flipsTotal;
    this.stats.totalSmashes += this.smashesTotal;
    this.stats.bossesDefeated += this.bossesDefeatedRun;

    if (this.mode === 'daily') {
      const prevDaily = this.stats.dailyBestScores[today] ?? 0;
      if (finalScore > prevDaily) {
        this.stats.dailyBestScores[today] = finalScore;
      }
    }
    if (sectorCleared) {
      const stars = this.computeStars();
      const stageKey = this.currentStage.stageId;
      const prevStageStars = this.stats.stageStars[stageKey] ?? 0;
      this.stats.stageStars[stageKey] = Math.max(prevStageStars, stars);

      // Keep aggregate worldStars updated (max 3 per stage summed or best)
      let worldBest = 0;
      for (let i = 1; i <= this.stagesPerWorld; i += 1) {
        worldBest = Math.max(worldBest, this.stats.stageStars[`${this.worldId}-${i}`] ?? 0);
      }
      this.stats.worldStars[this.worldId] = Math.max(this.stats.worldStars[this.worldId] ?? 0, worldBest);
    }
    saveHellfireStats(this.stats);
  }

  private finishRun(): void {
    this.status = 'GAME_OVER';
    this.holdJump = false;
    this.holdDive = false;
    this.persistRunStats(false);
    this.emitHud();
  }

  private bumpCombo(): void {
    this.combo = Math.min(12, this.combo + 1);
    this.comboTimer = 4.4;
  }

  private addInferno(amount: number): void {
    if (this.overdriveTimer > 0) return;
    const wasReady = this.inferno >= 100;
    this.inferno = Math.min(100, this.inferno + amount);
    if (!wasReady && this.inferno >= 100) {
      this.calloutText = 'PENANCE READY! Press E / Shift (or tap Penance) for Blue Flame Overdrive!';
      this.banners.push({
        x: this.bikeX + 40,
        y: this.groundY - this.bikeY - 96,
        text: 'PENANCE READY!',
        color: '#38F2FF',
        life: 1.15,
        maxLife: 1.15,
      });
      soundEngine.playHellfireStunt(6);
    }
  }

  private addScore(basePoints: number, label: string, color: string, x: number, y: number): void {
    const mult = (this.overdriveTimer > 0 ? 2 : 1) * (1 + (this.combo - 1) * 0.2);
    const earned = Math.round(basePoints * mult);
    this.score += earned;
    this.banners.push({
      x,
      y,
      text: `${label} +${earned}`,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private triggerShake(duration: number, mag: number): void {
    if (this.reducedMotion) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private boxesOverlap(
    a: { left: number; right: number; top: number; bottom: number },
    b: { left: number; right: number; top: number; bottom: number },
  ): boolean {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  private emitTireTrail(dt: number, speedPx: number): void {
    const shift = speedPx * dt;
    for (const pt of this.tireTrail) {
      pt.x -= shift;
      pt.life -= dt * 2.1;
    }
    this.tireTrail = this.tireTrail.filter((p) => p.life > 0 && p.x > -40);

    const rearX = this.bikeX - 30;
    const rearY = this.groundY - this.bikeY - 3;
    const isOver = this.overdriveTimer > 0;
    this.tireTrail.push({ x: rearX, y: rearY, overdrive: isOver, life: 1 });
    if (this.tireTrail.length > 34) this.tireTrail.shift();

    if (!this.reducedMotion && this.particles.length < MAX_PARTICLES && Math.random() < 0.65) {
      const skin = getHellfireBikeSkin(this.skinId);
      this.particles.push({
        x: rearX + (Math.random() - 0.5) * 10,
        y: rearY - Math.random() * 8,
        vx: -speedPx * 0.35 - Math.random() * 90,
        vy: -25 - Math.random() * 65,
        size: 2.2 + Math.random() * 3.4,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
        color: isOver
          ? Math.random() < 0.5
            ? '#38F2FF'
            : '#E0F2FE'
          : Math.random() < 0.55
            ? skin.cGold
            : skin.cMid,
        kind: 'ember',
      });
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    palette: readonly string[],
    kind: FireParticle['kind'] = 'star',
  ): void {
    if (this.reducedMotion) return;
    const allowed = Math.min(count, MAX_PARTICLES - this.particles.length);
    for (let i = 0; i < allowed; i += 1) {
      const a = (Math.PI * 2 * i) / Math.max(1, allowed) + (Math.random() - 0.5) * 0.4;
      const spd = 85 + Math.random() * 195;
      const life = 0.38 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: kind === 'star' ? 5 + Math.random() * 6 : 3.5 + Math.random() * 4.5,
        life,
        maxLife: life,
        color: palette[i % palette.length],
        kind: i % 2 === 0 ? kind : 'ember',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'shard' ? 420 : -30) * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private computeStars(): number {
    const s = Math.round(this.score);
    if (this.objectiveTracker.areAllCompleted() || this.bossesDefeatedRun >= 1 || s >= 5200) return 3;
    if (this.objectiveTracker.getCompletedCount() >= 1 || s >= 2400) return 2;
    return 1;
  }

  private emitHud(): void {
    const wDef = getHellfireWorld(this.worldId);
    const today = getTodayUTCDateString();
    const sectorPct = Math.min(
      100,
      Math.round((this.sectorDistanceM / Math.max(1, this.currentStage.targetDistance)) * 100),
    );

    this.onHudUpdate({
      status: this.status,
      mode: this.mode,
      worldId: this.worldId,
      worldName: wDef.name,
      worldEmoji: wDef.emoji,
      worldsVisited: [...this.worldsVisited],
      stageId: this.currentStage.stageId,
      stageCode: this.currentStage.stageCode,
      stageTitle: this.currentStage.title,
      stageIndex: this.currentStage.stageIndex,
      stagesPerWorld: this.currentStage.stagesPerWorld,
      objectives: this.objectiveTracker.getSnapshot(),
      sectorProgressPct: sectorPct,
      skinId: this.skinId,
      helmetEquipped: this.helmetEquipped,
      score: Math.round(this.score),
      distanceM: Math.round(this.distanceM),
      speedKmh: Math.round(this.speed * 0.42),
      combo: this.combo,
      shields: this.shields,
      maxShields: this.maxShields,
      infernoPct: Math.round(this.inferno),
      overdriveActive: this.overdriveTimer > 0,
      penanceReady: this.inferno >= 100 && this.overdriveTimer <= 0,
      flipsTotal: this.flipsTotal,
      smashesTotal: this.smashesTotal,
      ringsTotal: this.ringsTotal,
      grazesTotal: this.grazesTotal,
      bossActive: this.boss.active && this.boss.hp > 0,
      bossName: this.currentStage.bossName,
      bossHp: this.boss.hp,
      bossMaxHp: this.boss.maxHp,
      bossesDefeated: this.bossesDefeatedRun,
      bestScore: Math.max(this.stats.bestScore, Math.round(this.score)),
      isNewBest: this.isNewBest,
      starsEarned: this.computeStars(),
      dailyNumber: getDailyNumber(today),
      dailyDate: today,
      calloutText: this.calloutText,
      challengeTarget: this.challengeTarget,
      challengeBeaten: this.challengeBeaten,
    });
  }

  // =========================================================================
  // RENDERING — 5 Distinct Luminous Worlds + Polymorphic Enemies + Hellcycle
  // =========================================================================

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    if (this.shakeTime > 0 && !this.reducedMotion) {
      const sx = (Math.random() - 0.5) * this.shakeMag * 2;
      const sy = (Math.random() - 0.5) * this.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    // 1. World-Specific Backdrop
    this.renderWorldBackdrop(ctx, w, h);

    // 2. Track Surface
    this.renderTrackSurface(ctx, w, h);

    // 3. Blazing Fire Tire Trail
    this.renderFireTireTrail(ctx);

    // 4. Track Props & Hazards (Chasms, Geysers, Ramps, Orbs, Barricades, Glass, Hooks, Fireballs, Rings)
    this.renderEntities(ctx);

    // 5. Polymorphic OOP Enemies (Rival Bikers, Leaper Stalkers, Spectral Raiders, Phantom Wraiths)
    for (const enemy of this.enemies) {
      if (enemy.alive) {
        enemy.render(ctx, this.groundY);
      }
    }

    // 6. Active World Boss (Stage 3 Warden Showdown / Citadel Overlord)
    if (this.boss.active && this.boss.hp > 0) {
      this.renderDemonBoss(ctx);
    }

    // 6. Penance Beams
    if (this.penanceBeams.length > 0) {
      this.renderPenanceBeams(ctx);
    }

    // 7. Articulated Hellfire Chain Whip
    if (this.chainTimer > 0) {
      this.renderHellfireChain(ctx);
    }

    // 8. THE ICONIC BIKE ("The Hellcycle") & Blazing Skull Rider
    this.renderIconicHellcycle(ctx);

    // 9. Additive Sparks, Glass Shards & 4-Point Star Flares
    this.renderParticles(ctx);

    // 10. Floating Score Callouts
    this.renderBanners(ctx);

    // 11. Overdrive / Slow-mo / Zone Transition Vignette
    if (this.overdriveTimer > 0) {
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      vg.addColorStop(0, 'rgba(56, 242, 255, 0)');
      vg.addColorStop(1, 'rgba(14, 165, 233, 0.22)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    } else if (this.penanceSlowMoTimer > 0) {
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.18, w * 0.5, h * 0.5, Math.max(w, h) * 0.6);
      vg.addColorStop(0, 'rgba(34, 197, 94, 0)');
      vg.addColorStop(1, 'rgba(220, 38, 38, 0.32)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      // Dramatic Spectral Hellfire Skull Helmet Apparition during Penance Stare!
      if (this.sprites.helmetReady && this.sprites.helmetRaw) {
        const t = Math.min(1, this.penanceSlowMoTimer / 0.82);
        const size = Math.min(w, h) * (0.48 + (1 - t) * 0.16);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.52;
        ctx.drawImage(
          this.sprites.helmetRaw,
          w * 0.5 - size * 0.5,
          h * 0.42 - size * 0.5,
          size,
          size,
        );
        ctx.restore();
      }
    }

    if (this.zoneFlash > 0) {
      ctx.fillStyle = `rgba(253, 224, 71, ${(this.zoneFlash * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  private renderWorldBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const wDef = getHellfireWorld(this.worldId);
    const sky = ctx.createLinearGradient(0, 0, 0, this.groundY);
    sky.addColorStop(0, wDef.skyStops[0]);
    sky.addColorStop(0.5, wDef.skyStops[1]);
    sky.addColorStop(0.82, wDef.skyStops[2]);
    sky.addColorStop(1, wDef.skyStops[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Multi-Landscape Slow-Drift Atmospheric Morphing (3 related vistas smoothly dissolving!)
    const morph = computeWorldMorphState(this.worldId, this.worldScroll);
    const curImg = this.sprites.bgImages[morph.currentKey] ?? this.sprites.worldBgs[this.worldId];
    const nextImg = this.sprites.bgImages[morph.nextKey];

    const drawVistaLayer = (
      img: HTMLImageElement,
      parallaxRate: number,
      alpha: number,
      phaseOffsetPx: number,
    ) => {
      if (alpha <= 0.002) return;
      const tileH = this.groundY + 34;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      // Generously wide panorama panels so vistas feel monumental & never visually loop tightly
      const tileW = Math.max(w * 1.36, Math.round(tileH * aspect * 1.08));
      const scroll = this.worldScroll * parallaxRate + phaseOffsetPx;
      const firstTile = Math.floor(scroll / tileW);
      const startX = -(scroll - firstTile * tileW);

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let idx = firstTile; ; idx += 1) {
        const drawX = startX + (idx - firstTile) * tileW;
        if (drawX > w + 4) break;
        const mirrored = (idx & 1) === 1;
        ctx.save();
        if (mirrored) {
          ctx.translate(drawX + tileW, -12);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, tileW + 2, tileH);
        } else {
          ctx.drawImage(img, drawX, -12, tileW + 2, tileH);
        }
        ctx.restore();
      }
      ctx.restore();
    };

    if (curImg && curImg.complete && curImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, this.groundY + 6);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Far-horizon slow majestic drift (~4.5× slower than before for epic scale!)
      // Identical rate & indexed phase ensure 0.0px jump when nextImg promotes to curImg
      const farRate = this.worldId === 'skyscraper' ? 0.034 : 0.028;
      const segOffsetA = morph.segmentIndex * 240;
      const segOffsetB = (morph.segmentIndex + 1) * 240;

      drawVistaLayer(curImg, farRate, 1, segOffsetA);

      if (morph.blend > 0.002 && nextImg && nextImg.complete && nextImg.naturalWidth > 0) {
        drawVistaLayer(nextImg, farRate, morph.blend, segOffsetB);
      }

      // Delicate atmospheric mist veil that breathes subtly during morph transitions
      const morphPulse = Math.sin(morph.blend * Math.PI);
      if (morphPulse > 0.01) {
        const veil = ctx.createLinearGradient(0, 0, 0, this.groundY);
        veil.addColorStop(0, `rgba(10, 8, 20, ${(morphPulse * 0.14).toFixed(3)})`);
        veil.addColorStop(0.65, `${wDef.accentHex}${Math.round(morphPulse * 24).toString(16).padStart(2, '0')}`);
        veil.addColorStop(1, `rgba(8, 7, 16, ${(morphPulse * 0.22).toFixed(3)})`);
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, w, this.groundY);
      }

      // Subtle top HUD readability vignette
      const topShade = ctx.createLinearGradient(0, 0, 0, this.groundY * 0.36);
      topShade.addColorStop(0, 'rgba(5, 6, 14, 0.52)');
      topShade.addColorStop(1, 'rgba(5, 6, 14, 0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(0, 0, w, this.groundY * 0.36);

      // Midground Misty Depth Silhouette Layer (0.11 speed bridges slow far vista & fast highway!)
      const midStep = 420;
      const midShift = (this.worldScroll * 0.11) % midStep;
      ctx.fillStyle = 'rgba(10, 9, 20, 0.36)';
      ctx.beginPath();
      ctx.moveTo(0, this.groundY + 4);
      for (let mx = -midStep; mx <= w + midStep; mx += midStep) {
        const bx = mx - midShift;
        if (this.worldId === 'skyscraper') {
          ctx.lineTo(bx + 20, this.groundY - 78);
          ctx.lineTo(bx + 76, this.groundY - 78);
          ctx.lineTo(bx + 82, this.groundY - 42);
          ctx.lineTo(bx + 150, this.groundY - 104);
          ctx.lineTo(bx + 205, this.groundY - 104);
          ctx.lineTo(bx + 215, this.groundY - 34);
          ctx.lineTo(bx + 290, this.groundY - 68);
          ctx.lineTo(bx + 356, this.groundY - 68);
          ctx.lineTo(bx + 375, this.groundY - 24);
          ctx.lineTo(bx + midStep, this.groundY - 24);
        } else {
          ctx.lineTo(bx + 55, this.groundY - 44);
          ctx.lineTo(bx + 115, this.groundY - 74);
          ctx.lineTo(bx + 168, this.groundY - 32);
          ctx.lineTo(bx + 245, this.groundY - 62);
          ctx.lineTo(bx + 320, this.groundY - 26);
          ctx.lineTo(bx + 382, this.groundY - 52);
          ctx.lineTo(bx + midStep, this.groundY - 20);
        }
      }
      ctx.lineTo(w, this.groundY + 4);
      ctx.closePath();
      ctx.fill();

      const horizonMist = ctx.createLinearGradient(0, this.groundY - 96, 0, this.groundY + 4);
      horizonMist.addColorStop(0, 'rgba(8, 8, 18, 0)');
      horizonMist.addColorStop(0.65, `${wDef.accentHex}24`);
      horizonMist.addColorStop(1, 'rgba(6, 7, 14, 0.8)');
      ctx.fillStyle = horizonMist;
      ctx.fillRect(0, this.groundY - 96, w, 100);

      // Foreground high-speed gothic highway lamp stanchions (carries the blistering speed sensation!)
      const postStep = this.worldId === 'bridge' ? 320 : 280;
      const postShift = (this.worldScroll * 0.5) % postStep;
      ctx.strokeStyle = 'rgba(15, 18, 30, 0.76)';
      ctx.lineWidth = 4;
      for (let px = -postStep; px <= w + postStep; px += postStep) {
        const xPos = px - postShift;
        ctx.beginPath();
        ctx.moveTo(xPos, this.groundY);
        ctx.lineTo(xPos, this.groundY - 68);
        ctx.stroke();

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lamp = ctx.createRadialGradient(xPos, this.groundY - 70, 1, xPos, this.groundY - 70, 16);
        lamp.addColorStop(0, '#FFFBEB');
        lamp.addColorStop(0.4, `${wDef.accentHex}99`);
        lamp.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lamp;
        ctx.beginPath();
        ctx.arc(xPos, this.groundY - 70, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    // Brief procedural fallback while landscape art decodes
    ctx.fillStyle = '#E2E8F0';
    for (const s of this.ambientStars) {
      ctx.globalAlpha = s.a;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private renderTrackSurface(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const wDef = getHellfireWorld(this.worldId);
    const roadH = h - this.groundY;

    // Glossy wet-obsidian asphalt roadbed inspired by the Hellfire Rider cover card
    const roadGrad = ctx.createLinearGradient(0, this.groundY, 0, h);
    if (this.worldId === 'skyscraper') {
      roadGrad.addColorStop(0, '#132448');
      roadGrad.addColorStop(0.18, '#0A132A');
      roadGrad.addColorStop(0.55, '#070C1B');
      roadGrad.addColorStop(1, '#03060E');
    } else if (this.worldId === 'bridge') {
      roadGrad.addColorStop(0, '#2B1519');
      roadGrad.addColorStop(0.24, '#140A0E');
      roadGrad.addColorStop(0.68, '#1B0B0D');
      roadGrad.addColorStop(1, '#4C140A');
    } else if (this.worldId === 'cemetery') {
      roadGrad.addColorStop(0, '#15242B');
      roadGrad.addColorStop(0.24, '#0B1219');
      roadGrad.addColorStop(1, '#04070C');
    } else {
      roadGrad.addColorStop(0, '#1C1726');
      roadGrad.addColorStop(0.22, '#0D0B14');
      roadGrad.addColorStop(0.68, '#08070F');
      roadGrad.addColorStop(1, '#040308');
    }
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, this.groundY, w, roadH);

    // Metallic elevated highway guardrail & glowing edge neon/molten trim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, this.groundY - 5, w, 4);
    ctx.fillStyle = wDef.trackEdgeHex;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(0, this.groundY - 1.5, w, 3);
    ctx.globalAlpha = 1;

    // Subtle reflective wet-asphalt sheen pool mirroring hero Hellfire light on the highway
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sheenColor = this.overdriveTimer > 0 ? '#38F2FF' : wDef.accentHex;
    const heroReflect = ctx.createRadialGradient(
      this.bikeX + 12,
      this.groundY + 18,
      6,
      this.bikeX + 12,
      this.groundY + 26,
      Math.max(115, 160 - this.bikeY * 0.4),
    );
    heroReflect.addColorStop(0, `${sheenColor}44`);
    heroReflect.addColorStop(0.55, `${sheenColor}18`);
    heroReflect.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = heroReflect;
    ctx.fillRect(0, this.groundY, w, roadH);
    ctx.restore();

    // High-speed reflective lane dashes
    const dashStep = 84;
    const offset = this.worldScroll % dashStep;
    ctx.fillStyle = `${wDef.trackEdgeHex}88`;
    for (let x = -dashStep; x < w + dashStep; x += dashStep) {
      ctx.fillRect(x - offset, this.groundY + Math.min(26, roadH * 0.28), 42, 3.5);
    }

    // Subtle lower bridge girder bevel line
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, this.groundY + Math.min(54, roadH * 0.58), w, 2);
  }

  private renderFireTireTrail(ctx: CanvasRenderingContext2D): void {
    if (this.tireTrail.length < 2) return;
    const skin = getHellfireBikeSkin(this.skinId);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < this.tireTrail.length; i += 1) {
      const prev = this.tireTrail[i - 1];
      const curr = this.tireTrail[i];
      const alpha = Math.max(0, curr.life);
      const flick = Math.sin(this.enginePulse * 2 + i * 0.9) * 2.5;

      ctx.strokeStyle = curr.overdrive ? '#38F2FF' : skin.cDeep;
      ctx.globalAlpha = alpha * 0.52;
      ctx.lineWidth = 14 * alpha + 3;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y + flick * 0.25);
      ctx.stroke();

      ctx.strokeStyle = curr.overdrive ? '#E0F2FE' : skin.cGold;
      ctx.globalAlpha = alpha * 0.88;
      ctx.lineWidth = 5.5 * alpha + 1.5;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private renderEntities(ctx: CanvasRenderingContext2D): void {
    for (const ent of this.entities) {
      if (!ent.alive) continue;
      const topY = this.groundY - ent.y - ent.h;

      if (ent.kind === 'soul_orb') {
        const cx = ent.x + ent.w * 0.5;
        const cy = topY + ent.h * 0.5 + Math.sin(ent.phase * 1.4) * 4;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 14);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.45, '#6EE7B7');
        g.addColorStop(1, 'rgba(56, 242, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'geyser') {
        const erupting = Math.sin(ent.phase * 0.72) > -0.15;
        // Glowing magma vent on road
        ctx.fillStyle = '#F97316';
        ctx.fillRect(ent.x, this.groundY - 5, ent.w, 8);
        if (erupting) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const colGrad = ctx.createLinearGradient(ent.x, this.groundY - ent.h, ent.x, this.groundY);
          colGrad.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
          colGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.82)');
          colGrad.addColorStop(1, 'rgba(220, 38, 38, 0.92)');
          ctx.fillStyle = colGrad;
          ctx.beginPath();
          ctx.roundRect(ent.x + 6, this.groundY - ent.h, ent.w - 12, ent.h, 14);
          ctx.fill();
          ctx.fillStyle = '#FFFBEB';
          ctx.beginPath();
          ctx.roundRect(ent.x + 15, this.groundY - ent.h + 10, ent.w - 30, ent.h - 10, 8);
          ctx.fill();
          ctx.restore();
        }
        continue;
      }

      if (ent.kind === 'fireball') {
        const cx = ent.x + ent.w * 0.5;
        const cy = topY + ent.h * 0.5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fg = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
        fg.addColorStop(0, '#FFFFFF');
        fg.addColorStop(0.4, '#FDE047');
        fg.addColorStop(0.75, '#F43F5E');
        fg.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'chasm') {
        ctx.fillStyle = '#04040A';
        ctx.fillRect(ent.x, this.groundY - 2, ent.w, this.height - this.groundY + 4);
        const lavaGrad = ctx.createLinearGradient(ent.x, this.groundY + 12, ent.x, this.groundY + 60);
        lavaGrad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
        lavaGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.88)');
        lavaGrad.addColorStop(1, 'rgba(185, 28, 28, 0.2)');
        ctx.fillStyle = lavaGrad;
        ctx.fillRect(ent.x + 4, this.groundY + 18, ent.w - 8, 36);
        continue;
      }

      if (ent.kind === 'ramp') {
        const grad = ctx.createLinearGradient(ent.x, topY, ent.x + ent.w, this.groundY);
        grad.addColorStop(0, '#FDE047');
        grad.addColorStop(0.5, '#F97316');
        grad.addColorStop(1, '#7C2D12');
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ent.x, this.groundY);
        ctx.lineTo(ent.x + ent.w, topY);
        ctx.lineTo(ent.x + ent.w, this.groundY);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ent.x, this.groundY);
        ctx.lineTo(ent.x + ent.w, topY);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'ring') {
        const cx = ent.x + ent.w * 0.5;
        const cy = topY + ent.h * 0.5;
        const rx = ent.w * 0.34;
        const ry = ent.h * 0.48;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ent.triggered ? 'rgba(52, 211, 153, 0.85)' : 'rgba(249, 115, 22, 0.65)';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = ent.triggered ? '#D1FAE5' : '#FEF08A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (!ent.triggered) {
          drawLuminousStarFlare(ctx, {
            x: cx,
            y: cy - ry,
            radius: 10 + Math.sin(ent.phase * 2) * 2.5,
            color: '#FDE047',
            alpha: 0.9,
          });
        }
        ctx.restore();
        continue;
      }

      if (ent.kind === 'hook') {
        const cx = ent.x + ent.w * 0.5;
        const cy = topY + ent.h * 0.5;
        const pulse = 1 + Math.sin(ent.phase * 2.2) * 0.14;
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 242, 255, 0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, cy - 12);
        ctx.stroke();
        ctx.strokeStyle = '#38F2FF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 16 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'glass_wall') {
        const gGrad = ctx.createLinearGradient(ent.x, topY, ent.x + ent.w, this.groundY);
        gGrad.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
        gGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
        gGrad.addColorStop(1, 'rgba(14, 116, 144, 0.72)');
        ctx.save();
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.roundRect(ent.x, topY, ent.w, ent.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'barricade') {
        const isTomb = this.worldId === 'cemetery';
        const bGrad = ctx.createLinearGradient(ent.x, topY, ent.x, this.groundY);
        bGrad.addColorStop(0, isTomb ? '#A78BFA' : '#FB7185');
        bGrad.addColorStop(0.32, isTomb ? '#4C1D95' : '#9F1239');
        bGrad.addColorStop(1, '#1E1124');
        ctx.save();
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.roundRect(ent.x, topY, ent.w, ent.h, isTomb ? [18, 18, 4, 4] : 8);
        ctx.fill();
        ctx.strokeStyle = isTomb ? 'rgba(196, 181, 253, 0.72)' : 'rgba(253, 164, 175, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = isTomb ? '#6EE7B7' : '#FDE047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ent.x + 11, topY + 12);
        ctx.lineTo(ent.x + ent.w - 11, topY + ent.h - 12);
        ctx.moveTo(ent.x + ent.w - 11, topY + 12);
        ctx.lineTo(ent.x + 11, topY + ent.h - 12);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      if (ent.kind === 'wraith') {
        const cx = ent.x + ent.w * 0.5;
        const cy = topY + ent.h * 0.5 + Math.sin(ent.phase) * 5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
        aura.addColorStop(0, 'rgba(244, 63, 94, 0.72)');
        aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.35)');
        aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = '#1E1032';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy + 4);
        ctx.lineTo(cx - 10, cy - 18);
        ctx.lineTo(cx, cy - 8);
        ctx.lineTo(cx + 14, cy - 20);
        ctx.lineTo(cx + 24, cy + 6);
        ctx.lineTo(cx, cy + 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDA4AF';
        ctx.beginPath();
        ctx.arc(cx - 7, cy - 1, 3, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy - 1, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private renderDemonBoss(ctx: CanvasRenderingContext2D): void {
    const bx = this.boss.x;
    const by = this.groundY - this.boss.y;
    const hurt = this.boss.hurtFlash > 0;
    const isCitadel = this.worldId === 'citadel';

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(bx, by, 18, bx, by, 108);
    aura.addColorStop(
      0,
      hurt
        ? 'rgba(255, 255, 255, 0.92)'
        : isCitadel
          ? 'rgba(244, 63, 94, 0.75)'
          : 'rgba(249, 115, 22, 0.7)',
    );
    aura.addColorStop(0.55, isCitadel ? 'rgba(249, 115, 22, 0.3)' : 'rgba(220, 38, 38, 0.24)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(bx, by, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(bx, by);

    const bossWarden = this.sprites.enemies.boss;
    const fallbackSprite = isCitadel ? this.sprites.helmetCrimson : this.sprites.helmetRaw;
    const activeBossArt = bossWarden ?? (this.sprites.helmetReady ? fallbackSprite : null);

    if (activeBossArt) {
      const pulse = 1 + Math.sin(this.boss.phase * 2.1) * 0.04;
      const tilt = Math.sin(this.boss.phase * 1.1) * 0.055;
      const size = (bossWarden ? 174 : 118) * pulse;
      ctx.save();
      ctx.rotate(tilt);
      ctx.drawImage(activeBossArt, -size * 0.5, -size * 0.54, size, size);
      if (hurt) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(activeBossArt, -size * 0.5, -size * 0.54, size, size);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = hurt ? '#FFFBEB' : '#1E081F';
      ctx.strokeStyle = hurt ? '#38F2FF' : '#FB7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Floating Boss HP segments right above Warden
    const segW = 18;
    const gap = 4;
    const totalW = this.boss.maxHp * segW + (this.boss.maxHp - 1) * gap;
    const startX = -totalW * 0.5;
    for (let i = 0; i < this.boss.maxHp; i += 1) {
      ctx.fillStyle = i < this.boss.hp ? (isCitadel ? '#F43F5E' : '#F97316') : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(startX + i * (segW + gap), -92, segW, 6.5, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderHellfireChain(ctx: CanvasRenderingContext2D): void {
    const progress = 1 - this.chainTimer / this.chainDuration;
    const originX = this.bikeX + 12;
    const originY = this.groundY - this.bikeY - 46;
    const skin = getHellfireBikeSkin(this.skinId);

    const points: Array<{ x: number; y: number }> = [];
    if (this.chainGrappleTarget) {
      const segs = 10;
      for (let i = 0; i <= segs; i += 1) {
        const t = i / segs;
        points.push({
          x: originX + (this.chainGrappleTarget.x - originX) * t,
          y: originY + (this.chainGrappleTarget.y - originY) * t + Math.sin(t * Math.PI) * 14 * (1 - progress),
        });
      }
    } else {
      const reach = 238 * Math.sin(Math.min(1, progress * 1.15) * Math.PI * 0.85);
      const swingAngle = -1.05 + progress * 1.72;
      const segs = 11;
      for (let i = 0; i <= segs; i += 1) {
        const t = i / segs;
        const curveAngle = swingAngle - (1 - t) * 0.55;
        const r = reach * t;
        points.push({
          x: originX + Math.cos(curveAngle) * r,
          y: originY + Math.sin(curveAngle) * r - Math.sin(t * Math.PI) * 24,
        });
      }
    }

    const isOver = this.overdriveTimer > 0;
    drawLuminousEnergyPath(ctx, {
      points,
      width: 7.5,
      coreColor: isOver ? '#38F2FF' : skin.cMid,
      glowColor: isOver ? 'rgba(56, 242, 255, 0.34)' : `${skin.cGold}5C`,
      filamentColor: '#FFFBEB',
    });

    ctx.save();
    ctx.strokeStyle = isOver ? '#E0F2FE' : skin.cGold;
    ctx.lineWidth = 2;
    for (let i = 1; i < points.length; i += 1) {
      const p = points[i];
      const prev = points[i - 1];
      const ang = Math.atan2(p.y - prev.y, p.x - prev.x);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const tip = points[points.length - 1];
    if (tip) {
      drawLuminousStarFlare(ctx, {
        x: tip.x,
        y: tip.y,
        radius: 15,
        color: isOver ? '#38F2FF' : skin.cGold,
        alpha: 0.95,
      });
    }
    ctx.restore();
  }

  private renderPenanceBeams(ctx: CanvasRenderingContext2D): void {
    const originX = this.bikeX + 6;
    const originY = this.groundY - this.bikeY - 62;
    for (const beam of this.penanceBeams) {
      const a = Math.max(0, beam.life / beam.maxLife);
      drawLuminousEnergyPath(ctx, {
        points: [
          { x: originX, y: originY },
          { x: beam.targetX, y: beam.targetY },
        ],
        width: 8 * a + 2,
        coreColor: '#FDE047',
        glowColor: `rgba(244, 63, 94, ${(a * 0.55).toFixed(3)})`,
        filamentColor: '#FFFFFF',
      });
    }
  }

  private renderIconicHellcycle(ctx: CanvasRenderingContext2D): void {
    const isOver = this.overdriveTimer > 0;
    const skin = getHellfireBikeSkin(this.skinId);
    const blinkHide = this.invulnTimer > 0 && !isOver && Math.floor(this.invulnTimer * 18) % 2 === 0;
    if (blinkHide) return;

    const cx = this.bikeX;
    const cy = this.groundY - this.bikeY + this.suspensionOffset;

    const cHot = isOver ? '#FFFFFF' : skin.cHot;
    const cGold = isOver ? '#A5F3FC' : skin.cGold;
    const cMid = isOver ? '#38F2FF' : skin.cMid;
    const cDeep = isOver ? '#1D4ED8' : skin.cDeep;

    ctx.save();
    ctx.translate(cx, cy - 20);
    ctx.rotate(this.bikePitch);

    // Volumetric Headlight Cone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const headGrad = ctx.createLinearGradient(44, -22, 235, -4);
    headGrad.addColorStop(0, `${cGold}66`);
    headGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(42, -26);
    ctx.lineTo(235, -56);
    ctx.lineTo(235, 22);
    ctx.lineTo(42, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Render User's Custom Hellfire Bike Artwork (+ optional Green Skull Helmet!)
    const customBikeSprite = isOver
      ? (this.sprites.bikeOverdrive ?? this.sprites.bikeBySkin[this.skinId])
      : this.sprites.bikeBySkin[this.skinId];

    if (this.sprites.bikeReady && customBikeSprite) {
      const spriteW = 158;
      const spriteH = 134;
      const drawX = -78;
      const drawY = 22 - spriteH * 0.91;

      // Ground contact hellfire glow beneath both fiery tires
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const underGlow = ctx.createRadialGradient(4, 18, 8, 4, 18, 66);
      underGlow.addColorStop(0, `${cGold}77`);
      underGlow.addColorStop(0.55, `${cMid}44`);
      underGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = underGlow;
      ctx.beginPath();
      ctx.ellipse(4, 18, 66, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Speed-reactive rear exhaust boost jet
      if (this.boostTimer > 0 || isOver) {
        const jetLen = 30 + Math.sin(this.enginePulse * 4.2) * 10;
        const jetGrad = ctx.createLinearGradient(-56, 2, -56 - jetLen, 2);
        jetGrad.addColorStop(0, cHot);
        jetGrad.addColorStop(0.45, cGold);
        jetGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(-54, -5);
        ctx.lineTo(-56 - jetLen, 2);
        ctx.lineTo(-54, 10);
        ctx.closePath();
        ctx.fill();
      }

      // Live rotating flame tongues licking off rear & front wheels
      const wheelSpots: Array<[number, number, number]> = [
        [-46, 5, 19],
        [44, 6, 20],
      ];
      for (const [wx, wy, wr] of wheelSpots) {
        for (let i = 0; i < 4; i += 1) {
          const ang = (Math.PI * 2 * i) / 4 + this.wheelAngle * 0.65;
          const fx = wx + Math.cos(ang) * wr;
          const fy = wy + Math.sin(ang) * wr;
          const tailLen = 9 + Math.sin(this.enginePulse * 2.5 + i * 1.6) * 4;
          ctx.fillStyle = i % 2 === 0 ? cGold : cMid;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(fx, fy - 2.6);
          ctx.lineTo(fx - tailLen, fy + Math.sin(i + this.enginePulse) * 2);
          ctx.lineTo(fx, fy + 2.6);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      // Draw crisp leveled Hellfire Bike & Rider artwork (border-free)
      ctx.drawImage(customBikeSprite, drawX, drawY, spriteW, spriteH);

      // Truly Rotating Front & Rear Wheels in 3/4 Perspective!
      const wheelSprite = isOver
        ? (this.sprites.wheelOverdrive ?? this.sprites.wheelBySkin[this.skinId])
        : this.sprites.wheelBySkin[this.skinId];
      if (wheelSprite) {
        const sx = spriteW / BIKE_SPRITE_METRICS.canvasW;
        const sy = spriteH / BIKE_SPRITE_METRICS.canvasH;

        const drawPerspectiveSpinWheel = (
          spec: { cx: number; cy: number; rimRx: number; rimRy: number; tireRx: number; tireRy: number },
          clipTopOnly: boolean,
        ) => {
          const wcx = drawX + spec.cx * sx;
          const wcy = drawY + spec.cy * sy;
          const rimRx = spec.rimRx * sx;
          const rimRy = spec.rimRy * sy;
          const tireRx = spec.tireRx * sx;
          const tireRy = spec.tireRy * sy;

          // 1. Spin extracted artwork rim + spokes inside perspective ellipse
          ctx.save();
          ctx.translate(wcx, wcy);
          if (clipTopOnly) {
            // Keep rear twin exhaust pipes visibly in front of the rear wheel bottom-right
            ctx.beginPath();
            ctx.rect(-tireRx - 4, -tireRy - 4, tireRx * 2 + 8, tireRy * 1.35 + 4);
            ctx.clip();
          }
          ctx.scale(rimRx / 44, rimRy / 44);
          ctx.rotate(this.wheelAngle);
          ctx.drawImage(wheelSprite, -44, -44, 88, 88);
          ctx.restore();

          // 2. Animated fiery tread lugs spinning around the outer tire rubber
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(wcx, wcy);
          const treadCount = 10;
          for (let i = 0; i < treadCount; i += 1) {
            const ang = this.wheelAngle + (Math.PI * 2 * i) / treadCount;
            const tx = Math.cos(ang) * (tireRx * 0.92);
            const ty = Math.sin(ang) * (tireRy * 0.92);
            if (clipTopOnly && ty > tireRy * 0.25 && tx > -2) continue;
            ctx.fillStyle = i % 2 === 0 ? cGold : cMid;
            ctx.globalAlpha = 0.65;
            ctx.beginPath();
            ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        };

        drawPerspectiveSpinWheel(BIKE_SPRITE_METRICS.rearWheel, true);
        drawPerspectiveSpinWheel(BIKE_SPRITE_METRICS.frontWheel, false);

        // Front axle flame flare so the raked fork leg stays anchored cleanly in front of the spinning hub
        const fx = drawX + (BIKE_SPRITE_METRICS.frontWheel.cx - 5) * sx;
        const fy = drawY + (BIKE_SPRITE_METRICS.frontWheel.cy - 3) * sy;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const hubGlow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 11);
        hubGlow.addColorStop(0, cHot);
        hubGlow.addColorStop(0.5, `${cGold}CC`);
        hubGlow.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = hubGlow;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Composite User's Green-Flame Hellfire Skull Helmet onto the Rider when equipped!
      if (this.helmetEquipped && this.sprites.helmetReady && this.sprites.helmetRaw) {
        const hx = drawX + spriteW * BIKE_SPRITE_METRICS.riderHead.nx;
        const hy = drawY + spriteH * BIKE_SPRITE_METRICS.riderHead.ny;
        const hSize = 38;
        const flameStretch = 16 + Math.min(20, this.speed * 0.025) + Math.sin(this.enginePulse * 3.1) * 3.5;

        // Wind-whipped toxic emerald hellfire mane streaming behind the helmet
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const hFlame = ctx.createLinearGradient(hx + 2, hy - 4, hx - flameStretch - 16, hy - 14);
        hFlame.addColorStop(0, isOver ? '#67F6FF' : '#A3E635');
        hFlame.addColorStop(0.5, isOver ? '#38F2FF' : '#22C55E');
        hFlame.addColorStop(1, 'rgba(21, 128, 61, 0)');
        ctx.fillStyle = hFlame;
        ctx.beginPath();
        ctx.moveTo(hx + 4, hy - 12);
        ctx.quadraticCurveTo(
          hx - 10,
          hy - 22,
          hx - flameStretch - 16,
          hy - 13 + Math.sin(this.enginePulse * 2.8) * 3.5,
        );
        ctx.quadraticCurveTo(
          hx - 14,
          hy - 4,
          hx - flameStretch - 8,
          hy - 1 + Math.cos(this.enginePulse * 3.3) * 2.5,
        );
        ctx.quadraticCurveTo(hx - 6, hy + 4, hx + 2, hy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crisp Skull Helmet sprite aligned over rider's collar
        ctx.drawImage(
          this.sprites.helmetRaw,
          hx - hSize * 0.46,
          hy - hSize * 0.58,
          hSize,
          hSize,
        );
      }

      // Overdrive cyan energy aura shimmer
      if (isOver) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(this.enginePulse * 3) * 0.08;
        ctx.drawImage(customBikeSprite, drawX, drawY, spriteW, spriteH);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    const drawBlazingWheel = (wx: number, wy: number, r: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fireHalo = ctx.createRadialGradient(wx, wy, r * 0.55, wx, wy, r * 1.65);
      fireHalo.addColorStop(0, 'rgba(0,0,0,0)');
      fireHalo.addColorStop(0.55, `${cMid}B5`);
      fireHalo.addColorStop(0.82, `${cDeep}5C`);
      fireHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fireHalo;
      ctx.beginPath();
      ctx.arc(wx, wy, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 6; i += 1) {
        const ang = (Math.PI * 2 * i) / 6 + this.enginePulse * 0.6;
        const fx = wx + Math.cos(ang) * (r + 2);
        const fy = wy + Math.sin(ang) * (r + 2);
        const tailLen = 9 + Math.sin(this.enginePulse * 2.4 + i * 1.7) * 4.5;
        ctx.fillStyle = i % 2 === 0 ? cGold : cMid;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 3);
        ctx.lineTo(fx - tailLen, fy + Math.sin(i + this.enginePulse) * 2);
        ctx.lineTo(fx, fy + 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#090D1A';
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = cMid;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(wx, wy, r - 1.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = cGold;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(wx, wy, r - 4.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.lineWidth = 1.4;
      for (let s = 0; s < 5; s += 1) {
        const a = this.wheelAngle + (Math.PI * 2 * s) / 5;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + Math.cos(a) * (r - 5), wy + Math.sin(a) * (r - 5));
        ctx.stroke();
      }

      ctx.fillStyle = cGold;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    };

    drawBlazingWheel(-32, 2, 18.5);
    drawBlazingWheel(42, 3, 17);

    // Dual Chrome Exhausts
    ctx.strokeStyle = skin.forkTint;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-42, 4);
    ctx.moveTo(2, -7);
    ctx.lineTo(-38, -2);
    ctx.stroke();

    if (this.boostTimer > 0 || isOver) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const jetLen = 24 + Math.sin(this.enginePulse * 4) * 9;
      ctx.fillStyle = cGold;
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(-42 - jetLen, 3);
      ctx.lineTo(-42, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Glowing V-Twin Engine
    const engGrad = ctx.createLinearGradient(-12, -16, 12, 4);
    engGrad.addColorStop(0, cGold);
    engGrad.addColorStop(0.55, cMid);
    engGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = engGrad;
    ctx.beginPath();
    ctx.roundRect(-14, -14, 24, 17, 4);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Sculpted Chopper Frame & Teardrop Tank
    const tankGrad = ctx.createLinearGradient(-22, -24, 22, -6);
    tankGrad.addColorStop(0, skin.tankTop);
    tankGrad.addColorStop(0.48, '#0F172A');
    tankGrad.addColorStop(1, cDeep);
    ctx.fillStyle = tankGrad;
    ctx.beginPath();
    ctx.moveTo(-36, -6);
    ctx.quadraticCurveTo(-18, -12, -6, -22);
    ctx.lineTo(18, -24);
    ctx.lineTo(24, -12);
    ctx.lineTo(-28, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = cGold;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Long Raked 42° Chopper Front Forks
    const forkGrad = ctx.createLinearGradient(16, -34, 42, 3);
    forkGrad.addColorStop(0, '#FFFFFF');
    forkGrad.addColorStop(0.5, skin.forkTint);
    forkGrad.addColorStop(1, '#475569');
    ctx.strokeStyle = forkGrad;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, -34);
    ctx.lineTo(42, 3);
    ctx.stroke();

    ctx.strokeStyle = cGold;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, -32);
    ctx.lineTo(44, 1);
    ctx.stroke();

    // Metallic Skull Prow Fairing
    ctx.fillStyle = skin.forkTint;
    ctx.beginPath();
    ctx.moveTo(22, -26);
    ctx.lineTo(38, -22);
    ctx.lineTo(35, -10);
    ctx.lineTo(24, -15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cHot;
    ctx.beginPath();
    ctx.arc(36, -17, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Ape-Hanger Bars
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(16, -34);
    ctx.lineTo(8, -42);
    ctx.stroke();

    // Rider Legs, Jacket & Arm
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(6, -8);
    ctx.lineTo(18, -2);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-18, -18);
    ctx.lineTo(-10, -44);
    ctx.lineTo(4, -44);
    ctx.lineTo(-2, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4, -40);
    ctx.lineTo(this.chainTimer > 0 ? 18 : 9, this.chainTimer > 0 ? -44 : -41);
    ctx.stroke();

    // Wind-Whipped Blazing Skull Flame Mane
    const skullX = -2;
    const skullY = -53;
    const flameStretch = 18 + Math.min(22, this.speed * 0.03) + Math.sin(this.enginePulse * 3) * 4;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const maneGrad = ctx.createLinearGradient(skullX + 6, skullY, skullX - flameStretch - 16, skullY - 12);
    maneGrad.addColorStop(0, cGold);
    maneGrad.addColorStop(0.45, cMid);
    maneGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = maneGrad;
    ctx.beginPath();
    ctx.moveTo(skullX + 6, skullY - 6);
    ctx.quadraticCurveTo(skullX - 8, skullY - 22, skullX - flameStretch - 14, skullY - 14 + Math.sin(this.enginePulse * 2.5) * 4);
    ctx.quadraticCurveTo(skullX - 14, skullY - 6, skullX - flameStretch - 8, skullY - 2 + Math.cos(this.enginePulse * 3.1) * 3);
    ctx.quadraticCurveTo(skullX - 10, skullY + 4, skullX + 2, skullY + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cGold;
    ctx.beginPath();
    ctx.moveTo(skullX + 4, skullY - 7);
    ctx.quadraticCurveTo(skullX - 6, skullY - 18, skullX - flameStretch * 0.62, skullY - 10 + Math.cos(this.enginePulse * 3.6) * 3);
    ctx.quadraticCurveTo(skullX - 6, skullY - 2, skullX + 2, skullY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sculpted Blazing Skull
    const skullGrad = ctx.createRadialGradient(skullX + 2, skullY - 2, 1.5, skullX, skullY, 10.5);
    skullGrad.addColorStop(0, '#FFFBEB');
    skullGrad.addColorStop(0.6, cGold);
    skullGrad.addColorStop(1, cMid);
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.arc(skullX, skullY, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(skullX - 3.5, skullY + 4.5, 8.5, 4.5);

    ctx.fillStyle = '#180804';
    ctx.beginPath();
    ctx.ellipse(skullX + 3.8, skullY - 0.5, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cHot;
    ctx.beginPath();
    ctx.arc(skullX + 4.2, skullY - 0.5, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'star') {
        drawLuminousStarFlare(ctx, {
          x: p.x,
          y: p.y,
          radius: p.size * (0.6 + alpha * 0.5),
          color: p.color,
          alpha,
        });
      } else if (p.kind === 'shard') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.size);
        ctx.lineTo(p.x + p.size * 0.7, p.y);
        ctx.lineTo(p.x, p.y + p.size);
        ctx.lineTo(p.x - p.size * 0.7, p.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private renderBanners(ctx: CanvasRenderingContext2D): void {
    if (this.banners.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 14px "Bricolage Grotesque", sans-serif';
    for (const b of this.banners) {
      const alpha = Math.min(1, (b.life / b.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5, 8, 22, 0.72)';
      ctx.fillText(b.text, b.x + 1.5, b.y + 1.5);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, b.x, b.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
