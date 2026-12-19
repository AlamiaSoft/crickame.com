import { HordeUgcData } from './arcadeUgc';
import { soundEngine } from './audio';
import { getHordeSprites, HordeSpriteAtlas } from './hordeSprites';
import {
  generateHordeLevel,
  HordeBiome,
  HordeLevel,
  TOTAL_HORDE_ARCHETYPES,
} from './levelGenerator';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import {
  DuelChallenge,
  FloatingCallout,
  GameMode,
  GameState,
  HordeUpgradeOption,
  Particle,
  RunStats,
  Shockwave,
} from './types';

export interface HordeHudSnapshot {
  score: number;
  hp: number;
  maxHp: number;
  level: number;
  xpRatio: number;
  wave: number;
  kills: number;
  sectorKills: number;
  sectorTargetKills: number;
  sectorName: string;
  totalArchetypes: number;
  survivedSeconds: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface HordeCallbacks {
  onHudUpdate: (hud: HordeHudSnapshot) => void;
  onLevelUp: (options: HordeUpgradeOption[]) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Enemy {
  id: number;
  kind: 'swarmer' | 'brute' | 'dasher' | 'boss';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  xpValue: number;
  scoreValue: number;
  hitFlash: number;
  dashState?: 'approach' | 'charge' | 'dash';
  dashTimer?: number;
  dashDirX?: number;
  dashDirY?: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  hitIds: Set<number>;
  life: number;
  color: string;
}

interface XpGem {
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
}

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

const UPGRADE_CATALOG: Array<Omit<HordeUpgradeOption, 'level'>> = [
  { id: 'twin_barrel', title: 'Twin Barrel', description: '+1 projectile per shot', accent: '#F59E0B' },
  { id: 'overclock', title: 'Overclock', description: '+22% fire rate', accent: '#38BDF8' },
  { id: 'orbit_blades', title: 'Orbit Blades', description: '+1 spinning plasma shield', accent: '#A78BFA' },
  { id: 'chain_arc', title: 'Chain Arc', description: 'Shots zap nearby foes', accent: '#22D3EE' },
  { id: 'pierce', title: 'Piercing Core', description: 'Shots pass through +1 foe', accent: '#FB7185' },
  { id: 'nova_pulse', title: 'Nova Pulse', description: 'Periodic knockback blast', accent: '#10B981' },
  { id: 'thrusters', title: 'Thrusters', description: '+16% speed & magnet range', accent: '#FBBF24' },
  { id: 'vitality', title: 'Hull Repair', description: '+1 max HP & heal 2 HP', accent: '#34D399' },
];

const HORDE_BIOME_PALETTE: Record<
  HordeBiome,
  { bg: string; grid: string; border: string; ring: string; pillar: string; beacon: string }
> = {
  orbital_dock: {
    bg: '#060914',
    grid: 'rgba(148, 163, 184, 0.055)',
    border: 'rgba(56, 189, 248, 0.30)',
    ring: 'rgba(56, 189, 248, 0.09)',
    pillar: '#334155',
    beacon: '#38BDF8',
  },
  nebula_rift: {
    bg: '#0B0718',
    grid: 'rgba(167, 139, 250, 0.065)',
    border: 'rgba(167, 139, 250, 0.34)',
    ring: 'rgba(167, 139, 250, 0.1)',
    pillar: '#3B2F63',
    beacon: '#C084FC',
  },
  magma_core: {
    bg: '#130709',
    grid: 'rgba(251, 113, 133, 0.06)',
    border: 'rgba(249, 115, 22, 0.36)',
    ring: 'rgba(251, 113, 133, 0.1)',
    pillar: '#4A2525',
    beacon: '#F97316',
  },
  cryo_sector: {
    bg: '#051018',
    grid: 'rgba(34, 211, 238, 0.06)',
    border: 'rgba(45, 212, 191, 0.34)',
    ring: 'rgba(34, 211, 238, 0.09)',
    pillar: '#1E3A4C',
    beacon: '#2DD4BF',
  },
};

export class TinyHordeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: HordeCallbacks;
  private sprites: HordeSpriteAtlas;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private dpr = 1;
  private viewWidth = 390;
  private viewHeight = 844;

  private state: GameState = 'PLAYING';
  private mode: GameMode = 'endless';
  private seed = 1;
  private rng: () => number = mulberry32(1);
  private dailyDate = getTodayUTCDateString();
  private dailyNumber = getDailyNumber(this.dailyDate);
  private duelChallenge: DuelChallenge | null = null;
  private duelBeatNotified = false;

  // Player state
  private px = 0;
  private py = 0;
  private pAngle = -Math.PI / 2;
  private pMoving = false;
  private pHp = 6;
  private pMaxHp = 6;
  private invulnTimer = 0;
  private moveSpeed = 215;
  private magnetRadius = 104;

  // Progression & sectors
  private score = 0;
  private kills = 0;
  private sectorKills = 0;
  private sectorBossSpawned = false;
  private sectorBossDefeated = false;
  private currentLevel: HordeLevel = generateHordeLevel(1, 1);
  private level = 1;
  private xp = 0;
  private xpNext = 6;
  private wave = 1;
  private elapsed = 0;
  private spawnTimer = 0;
  private nextEnemyId = 1;
  private bossSpawnedWaves = new Set<number>();

  private upgradeLevels: Record<string, number> = {};
  private upgradesPicked: string[] = [];
  private fireCooldown = 0;
  private novaTimer = 0;
  private bladeAngle = 0;
  private bladeHitCooldowns = new Map<number, number>();

  // Entities
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private gems: XpGem[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private arcs: LightningArc[] = [];
  private callouts: FloatingCallout[] = [];
  private nextCalloutId = 1;

  // Camera & Juice
  private camX = 0;
  private camY = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;

  // Environmental polish (parallax stars, nebulas, space props)
  private bgStars = Array.from({ length: 85 }, (_, i) => ({
    x: ((i * 197 + 41) % 1400) - 700,
    y: ((i * 263 + 83) % 1400) - 700,
    size: 0.9 + (i % 3) * 0.6,
    parallax: 0.2 + (i % 4) * 0.12,
    phase: i * 0.8,
  }));
  private bgNebulas = [
    { x: -240, y: -210, r: 260, color: 'rgba(56, 189, 248, 0.08)' },
    { x: 250, y: 180, r: 290, color: 'rgba(139, 92, 246, 0.08)' },
    { x: -160, y: 270, r: 220, color: 'rgba(16, 185, 129, 0.06)' },
  ];
  private spaceProps = Array.from({ length: 14 }, (_, i) => {
    const ang = (i / 14) * Math.PI * 2;
    const dist = i % 2 === 0 ? 310 + (i % 3) * 55 : 535 + (i % 3) * 35;
    return {
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist,
      size: 16 + (i % 4) * 9,
      rot: i * 0.7,
      spin: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 3) * 0.06),
      kind: i % 3 === 0 ? ('panel' as const) : ('asteroid' as const),
    };
  });
  private killedBy: Enemy['kind'] = 'swarmer';
  private gameOverTimer = -1;
  private hullSkin = 'amber';
  private reviveUsed = false;
  private boostUsed = false;

  private customSector: HordeUgcData | null = null;
  private customTitle = '';
  private customVerifyMode = false;
  private onVerifiedCallback: ((kills: number) => void) | null = null;

  // Input state (Keyboard + Virtual Thumbstick)
  private keys = new Set<string>();
  private pointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyCurrX = 0;
  private joyCurrY = 0;
  private joyActive = false;

  constructor(canvas: HTMLCanvasElement, callbacks: HordeCallbacks, initialHull = 'amber') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.hullSkin = initialHull;
    this.sprites = getHordeSprites();
    this.resize();
  }

  setHullSkin(skin: string) {
    this.hullSkin = skin;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(320, rect.width || window.innerWidth);
    this.viewHeight = Math.max(480, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.viewWidth * this.dpr);
    this.canvas.height = Math.round(this.viewHeight * this.dpr);
  }

  getState(): GameState {
    return this.state;
  }

  startNewRun(mode: GameMode, duelChallenge?: DuelChallenge | null) {
    this.mode = mode;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.duelChallenge = duelChallenge ?? null;
    this.duelBeatNotified = false;

    if (duelChallenge) {
      this.seed = duelChallenge.seed;
    } else if (mode === 'daily') {
      this.seed = hashString(`tiny-horde-daily-${this.dailyDate}`);
    } else {
      this.seed = Math.floor(100000 + Math.random() * 899999999);
    }

    this.rng = mulberry32(this.seed);
    this.px = 0;
    this.py = 0;
    this.pAngle = -Math.PI / 2;
    this.pHp = 6;
    this.pMaxHp = 6;
    this.invulnTimer = 0;
    this.moveSpeed = 215;
    this.magnetRadius = 104;

    this.score = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 6;
    this.wave = 1;
    this.elapsed = 0;
    this.spawnTimer = 0.25;
    this.nextEnemyId = 1;
    this.bossSpawnedWaves.clear();

    this.upgradeLevels = {};
    this.upgradesPicked = [];
    this.fireCooldown = 0.2;
    this.novaTimer = 3.2;
    this.bladeAngle = 0;
    this.bladeHitCooldowns.clear();

    this.enemies = [];
    this.projectiles = [];
    this.gems = [];
    this.particles = [];
    this.shockwaves = [];
    this.arcs = [];
    this.callouts = [];
    this.camX = 0;
    this.camY = 0;
    this.shakeTime = 0;
    this.gameOverTimer = -1;
    this.reviveUsed = false;
    this.boostUsed = false;
    this.joyActive = false;
    this.pointerId = null;
    this.customSector = null;
    this.customTitle = '';
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.state = 'PLAYING';
    this.loadSector(1, true);
    this.emitHud();
  }

  public startCustomSector(
    sector: HordeUgcData,
    options?: {
      title?: string;
      verifyMode?: boolean;
      onVerified?: (kills: number) => void;
    }
  ): void {
    this.mode = 'daily';
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.duelChallenge = null;
    this.duelBeatNotified = false;
    this.seed = 9090;

    this.customSector = JSON.parse(JSON.stringify(sector)) as HordeUgcData;
    this.customTitle = options?.title ?? 'Custom Sector';
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.rng = mulberry32(this.seed);
    this.px = 0;
    this.py = 0;
    this.pAngle = -Math.PI / 2;
    this.pHp = 6;
    this.pMaxHp = 6;
    this.invulnTimer = 0;
    this.moveSpeed = 215;
    this.magnetRadius = 104;

    this.score = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 6;
    this.wave = 1;
    this.elapsed = 0;
    this.spawnTimer = 0.25;
    this.nextEnemyId = 1;
    this.bossSpawnedWaves.clear();

    this.upgradeLevels = {};
    this.upgradesPicked = [];
    this.fireCooldown = 0.2;
    this.novaTimer = 3.2;
    this.bladeAngle = 0;
    this.bladeHitCooldowns.clear();

    this.enemies = [];
    this.projectiles = [];
    this.gems = [];
    this.particles = [];
    this.shockwaves = [];
    this.arcs = [];
    this.callouts = [];
    this.camX = 0;
    this.camY = 0;
    this.shakeTime = 0;
    this.gameOverTimer = -1;
    this.reviveUsed = true;
    this.boostUsed = false;
    this.joyActive = false;
    this.pointerId = null;

    this.state = 'PLAYING';
    this.loadSector(1, true);
    this.emitHud();
  }

  private buildCustomLevel(sector: HordeUgcData): HordeLevel {
    const hpMult = Math.max(0.6, Math.min(2.2, sector.hpScale || 1));
    return {
      levelIndex: 1,
      seed: 9090,
      sectorName: this.customTitle || 'Custom Sector',
      biome: sector.biome,
      arenaHalf: 540,
      targetKills: Math.max(8, Math.min(50, sector.targetKills)),
      hasBoss: sector.hasBoss,
      bossHp: Math.max(10, Math.round(18 * hpMult)),
      spawnInterval: 0.92,
      packSize: 2,
      swarmerHp: Math.max(1, Math.round(1 * hpMult)),
      bruteHp: Math.max(2, Math.round(3 * hpMult)),
      dasherHp: Math.max(1, Math.round(2 * hpMult)),
      bruteChance: 0.2,
      dasherChance: 0.16,
      speedScale: Math.max(0.7, Math.min(1.6, sector.speedScale || 1)),
      obstacles: sector.obstacles.map((o) => ({ ...o })),
    };
  }

  private loadSector(sectorNum: number, initialRun = false) {
    this.wave = sectorNum;
    this.currentLevel = this.customSector
      ? this.buildCustomLevel(this.customSector)
      : generateHordeLevel(this.seed, sectorNum);
    this.sectorKills = 0;
    this.sectorBossSpawned = false;
    this.sectorBossDefeated = !this.currentLevel.hasBoss;
    this.spawnTimer = 0.25;

    const limit = this.currentLevel.arenaHalf - 20;
    this.px = Math.max(-limit, Math.min(limit, this.px));
    this.py = Math.max(-limit, Math.min(limit, this.py));

    // Push player clear of any pillar spawned on their position
    for (const obs of this.currentLevel.obstacles) {
      if (obs.kind !== 'pillar') continue;
      const dx = this.px - obs.x;
      const dy = this.py - obs.y;
      const dist = Math.hypot(dx, dy) || 1;
      const minD = obs.r + 16;
      if (dist < minD) {
        this.px = obs.x + (dx / dist) * minD;
        this.py = obs.y + (dy / dist) * minD;
      }
    }

    if (!initialRun) {
      // Gently clear point-blank foes during sector transition
      for (const e of this.enemies) {
        const dx = e.x - this.px;
        const dy = e.y - this.py;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 175) {
          e.x = Math.max(-limit, Math.min(limit, this.px + (dx / d) * 195));
          e.y = Math.max(-limit, Math.min(limit, this.py + (dy / d) * 195));
        }
      }
    }

    const openingCount = Math.min(6, 3 + Math.floor(sectorNum / 4));
    for (let i = 0; i < openingCount; i++) {
      this.spawnEnemy('swarmer');
    }

    this.addCallout(
      this.px,
      this.py - 34,
      `SECTOR ${sectorNum} · ${this.currentLevel.sectorName.toUpperCase()}`,
      '#38BDF8'
    );
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.joyActive = false;
      this.pointerId = null;
    }
  }

  resume() {
    if (this.state === 'PAUSED' || this.state === 'LEVEL_UP') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  applyUpgrade(upgradeId: string) {
    if (this.state !== 'LEVEL_UP') return;
    const prev = this.upgradeLevels[upgradeId] ?? 0;
    this.upgradeLevels[upgradeId] = prev + 1;
    this.upgradesPicked.push(upgradeId);

    if (upgradeId === 'thrusters') {
      this.moveSpeed *= 1.16;
      this.magnetRadius *= 1.38;
    } else if (upgradeId === 'vitality') {
      this.pMaxHp += 1;
      this.pHp = Math.min(this.pMaxHp, this.pHp + 2);
    }

    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 14,
      maxRadius: 110,
      life: 0.35,
      maxLife: 0.35,
      color: '#38BDF8',
    });

    this.state = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  handleKeyDown(code: string) {
    this.keys.add(code);
  }

  handleKeyUp(code: string) {
    this.keys.delete(code);
  }

  handlePointerDown(id: number, clientX: number, clientY: number) {
    if (this.state !== 'PLAYING') return;
    if (this.pointerId !== null) return;
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    this.pointerId = id;
    this.joyOriginX = localX;
    this.joyOriginY = localY;
    this.joyCurrX = localX;
    this.joyCurrY = localY;
    this.joyActive = true;
  }

  handlePointerMove(id: number, clientX: number, clientY: number) {
    if (this.pointerId !== id || !this.joyActive) return;
    const rect = this.canvas.getBoundingClientRect();
    this.joyCurrX = clientX - rect.left;
    this.joyCurrY = clientY - rect.top;
  }

  handlePointerUp(id: number) {
    if (this.pointerId === id) {
      this.pointerId = null;
      this.joyActive = false;
    }
  }

  startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private update(dt: number) {
    if (this.state === 'PAUSED' || this.state === 'LEVEL_UP' || this.state === 'GAME_OVER') {
      return;
    }

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.gameOverTimer >= 0) {
      this.gameOverTimer -= dt;
      this.updateEffects(dt * 0.45);
      if (this.gameOverTimer <= 0) {
        this.finishRun();
      }
      return;
    }

    this.elapsed += dt;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    // Check duel target surpassed mid-run
    if (
      this.duelChallenge &&
      !this.duelBeatNotified &&
      this.score > this.duelChallenge.targetScore
    ) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.addCallout(this.px, this.py - 32, 'TARGET BEATEN!', '#10B981');
    }

    this.updateMovement(dt);
    this.updateSpawning(dt);
    this.updateAutoFire(dt);
    this.updateBladesAndNova(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateGems(dt);
    this.updateEffects(dt);

    // Smooth camera follow
    const smooth = 1 - Math.pow(0.0015, dt);
    this.camX += (this.px - this.camX) * smooth;
    this.camY += (this.py - this.camY) * smooth;

    this.emitHud();
  }

  private updateMovement(dt: number) {
    let mx = 0;
    let my = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    if (this.joyActive) {
      const dx = this.joyCurrX - this.joyOriginX;
      const dy = this.joyCurrY - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const mag = Math.min(1, dist / 46);
        mx += (dx / dist) * mag;
        my += (dy / dist) * mag;
      }
    }

    const mag = Math.hypot(mx, my);
    this.pMoving = mag > 0.01;
    if (this.pMoving) {
      const clampedMag = Math.min(1, mag);
      const nx = mx / mag;
      const ny = my / mag;
      this.px += nx * this.moveSpeed * clampedMag * dt;
      this.py += ny * this.moveSpeed * clampedMag * dt;
      this.pAngle = Math.atan2(ny, nx);
    }

    const bound = this.currentLevel.arenaHalf - 16;
    this.px = Math.max(-bound, Math.min(bound, this.px));
    this.py = Math.max(-bound, Math.min(bound, this.py));

    // Resolve player collisions with sector pillars
    for (const obs of this.currentLevel.obstacles) {
      if (obs.kind !== 'pillar') continue;
      const dx = this.px - obs.x;
      const dy = this.py - obs.y;
      const d = Math.hypot(dx, dy) || 1;
      const minD = obs.r + 12;
      if (d < minD) {
        this.px = obs.x + (dx / d) * minD;
        this.py = obs.y + (dy / d) * minD;
      }
    }
  }

  private updateSpawning(dt: number) {
    // Spawn Sector Boss once halfway through a Boss sector's kill quota
    if (
      this.currentLevel.hasBoss &&
      !this.sectorBossSpawned &&
      this.sectorKills >= Math.floor(this.currentLevel.targetKills * 0.45)
    ) {
      this.sectorBossSpawned = true;
      this.bossSpawnedWaves.add(this.wave);
      this.spawnEnemy('boss');
      this.addCallout(this.px, this.py - 38, `SECTOR ${this.wave} BOSS`, '#FB7185');
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 75) {
      this.spawnTimer = this.currentLevel.spawnInterval;

      for (let i = 0; i < this.currentLevel.packSize; i++) {
        const roll = this.rng();
        if (roll < this.currentLevel.dasherChance) {
          this.spawnEnemy('dasher');
        } else if (roll < this.currentLevel.dasherChance + this.currentLevel.bruteChance) {
          this.spawnEnemy('brute');
        } else {
          this.spawnEnemy('swarmer');
        }
      }
    }
  }

  private pickSafeSpawnPoint(): { x: number; y: number } {
    const limit = this.currentLevel.arenaHalf - 24;
    const minSafeDist = 225;

    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = this.rng() * Math.PI * 2;
      const dist = 265 + this.rng() * 115;
      const cx = Math.max(-limit, Math.min(limit, this.px + Math.cos(angle) * dist));
      const cy = Math.max(-limit, Math.min(limit, this.py + Math.sin(angle) * dist));
      if (Math.hypot(cx - this.px, cy - this.py) >= minSafeDist) {
        return { x: cx, y: cy };
      }
    }

    // Fallback: spawn toward the opposite side of the arena from the player
    const awayX = this.px >= 0 ? -1 : 1;
    const awayY = this.py >= 0 ? -1 : 1;
    return {
      x: Math.max(-limit, Math.min(limit, this.px + awayX * 260)),
      y: Math.max(-limit, Math.min(limit, this.py + awayY * 260)),
    };
  }

  private spawnEnemy(kind: Enemy['kind']) {
    const { x, y } = this.pickSafeSpawnPoint();
    const spdScale = this.currentLevel.speedScale;

    if (kind === 'boss') {
      const hp = this.currentLevel.bossHp;
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: 'boss',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 24,
        hp,
        maxHp: hp,
        speed: Math.round(62 * spdScale),
        xpValue: 12,
        scoreValue: 250,
        hitFlash: 0,
      });
      return;
    }

    if (kind === 'brute') {
      const hp = this.currentLevel.bruteHp;
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: 'brute',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 15,
        hp,
        maxHp: hp,
        speed: Math.round(67 * spdScale),
        xpValue: 3,
        scoreValue: 45,
        hitFlash: 0,
      });
      return;
    }

    if (kind === 'dasher') {
      const hp = this.currentLevel.dasherHp;
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: 'dasher',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 11,
        hp,
        maxHp: hp,
        speed: Math.round(90 * spdScale),
        xpValue: 2,
        scoreValue: 35,
        hitFlash: 0,
        dashState: 'approach',
        dashTimer: 0.55,
      });
      return;
    }

    const hp = this.currentLevel.swarmerHp;
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: 'swarmer',
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 10,
      hp,
      maxHp: hp,
      speed: Math.round(94 * spdScale),
      xpValue: 1,
      scoreValue: 20,
      hitFlash: 0,
    });
  }

  private isInsideBeaconAura(): boolean {
    return this.currentLevel.obstacles.some(
      (obs) => obs.kind === 'beacon' && Math.hypot(obs.x - this.px, obs.y - this.py) <= obs.r + 56
    );
  }

  private updateAutoFire(dt: number) {
    this.fireCooldown -= dt;
    if (this.fireCooldown > 0 || this.enemies.length === 0) return;

    // Find closest enemy
    let nearest: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < bestDist) {
        bestDist = d;
        nearest = e;
      }
    }
    if (!nearest || bestDist > 440) return;

    const overclockLvl = this.upgradeLevels.overclock ?? 0;
    const beaconBonus = this.isInsideBeaconAura() ? 1.25 : 1;
    const rateMultiplier = Math.pow(1.22, overclockLvl) * beaconBonus;
    this.fireCooldown = Math.max(0.1, 0.36 / rateMultiplier);

    const barrelCount = 1 + (this.upgradeLevels.twin_barrel ?? 0);
    const pierceLvl = this.upgradeLevels.pierce ?? 0;
    const baseAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
    const spreadStep = 0.14;

    for (let i = 0; i < barrelCount; i++) {
      const offset = (i - (barrelCount - 1) / 2) * spreadStep;
      const a = baseAngle + offset;
      const speed = 540;
      this.projectiles.push({
        x: this.px + Math.cos(a) * 12,
        y: this.py + Math.sin(a) * 12,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 4.5,
        damage: 1,
        pierceLeft: pierceLvl,
        hitIds: new Set<number>(),
        life: 1.05,
        color: barrelCount > 1 ? '#FBBF24' : '#38BDF8',
      });
    }

    soundEngine.playHordeShot();
  }

  private updateBladesAndNova(dt: number) {
    const bladeCount = this.upgradeLevels.orbit_blades ?? 0;
    if (bladeCount > 0) {
      this.bladeAngle += 4.2 * dt;
      for (const [eid, cd] of this.bladeHitCooldowns.entries()) {
        if (cd - dt <= 0) this.bladeHitCooldowns.delete(eid);
        else this.bladeHitCooldowns.set(eid, cd - dt);
      }

      const orbitR = 52;
      for (let b = 0; b < bladeCount; b++) {
        const a = this.bladeAngle + (b * Math.PI * 2) / bladeCount;
        const bx = this.px + Math.cos(a) * orbitR;
        const by = this.py + Math.sin(a) * orbitR;

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (this.bladeHitCooldowns.has(e.id)) continue;
          if (Math.hypot(e.x - bx, e.y - by) <= e.radius + 11) {
            this.bladeHitCooldowns.set(e.id, 0.35);
            this.damageEnemy(e, 2, Math.cos(a) * 110, Math.sin(a) * 110);
          }
        }
      }
    }

    const novaLvl = this.upgradeLevels.nova_pulse ?? 0;
    if (novaLvl > 0) {
      this.novaTimer -= dt;
      if (this.novaTimer <= 0) {
        this.novaTimer = Math.max(1.8, 3.6 - novaLvl * 0.45);
        const blastR = 110 + novaLvl * 24;
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 16,
          maxRadius: blastR,
          life: 0.35,
          maxLife: 0.35,
          color: '#10B981',
        });

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const dx = e.x - this.px;
          const dy = e.y - this.py;
          const d = Math.hypot(dx, dy) || 1;
          if (d <= blastR) {
            this.damageEnemy(e, 1 + novaLvl, (dx / d) * 240, (dy / d) * 240);
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    const chainLvl = this.upgradeLevels.chain_arc ?? 0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      if (
        pr.life <= 0 ||
        Math.abs(pr.x) > this.currentLevel.arenaHalf + 20 ||
        Math.abs(pr.y) > this.currentLevel.arenaHalf + 20
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let removed = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (pr.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          pr.hitIds.add(e.id);
          const sp = Math.hypot(pr.vx, pr.vy) || 1;
          this.damageEnemy(e, pr.damage, (pr.vx / sp) * 75, (pr.vy / sp) * 75);

          if (chainLvl > 0) {
            this.triggerChainLightning(e, chainLvl);
          }

          if (pr.pierceLeft > 0) {
            pr.pierceLeft -= 1;
          } else {
            this.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;
    }
  }

  private triggerChainLightning(sourceEnemy: Enemy, chainLvl: number) {
    let jumps = Math.min(3, chainLvl);
    let lastX = sourceEnemy.x;
    let lastY = sourceEnemy.y;
    const visited = new Set<number>([sourceEnemy.id]);

    for (let j = 0; j < jumps; j++) {
      let best: Enemy | null = null;
      let bestDist = 115;
      for (const candidate of this.enemies) {
        if (visited.has(candidate.id)) continue;
        const d = Math.hypot(candidate.x - lastX, candidate.y - lastY);
        if (d < bestDist) {
          bestDist = d;
          best = candidate;
        }
      }
      if (!best) break;
      visited.add(best.id);
      this.arcs.push({
        x1: lastX,
        y1: lastY,
        x2: best.x,
        y2: best.y,
        life: 0.14,
        maxLife: 0.14,
      });
      lastX = best.x;
      lastY = best.y;
      this.damageEnemy(best, 1, 0, 0);
    }
  }

  private damageEnemy(e: Enemy, amount: number, knockX: number, knockY: number) {
    e.hp -= amount;
    e.hitFlash = 0.1;
    const resist = e.kind === 'boss' ? 0.2 : e.kind === 'brute' ? 0.45 : 1;
    e.x += knockX * resist * 0.08;
    e.y += knockY * resist * 0.08;

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
      }
      this.kills += 1;
      this.sectorKills += 1;
      this.score += e.scoreValue;

      const color =
        e.kind === 'boss'
          ? '#F43F5E'
          : e.kind === 'dasher'
          ? '#FBBF24'
          : e.kind === 'brute'
          ? '#818CF8'
          : '#FB7185';
      this.spawnParticles(e.x, e.y, e.kind === 'boss' ? 24 : 8, color, e.kind === 'boss' ? 180 : 105);
      soundEngine.playHordePop(e.kind === 'boss');

      this.gems.push({ x: e.x, y: e.y, value: e.xpValue, magnetized: e.kind === 'boss' });

      if (e.kind === 'boss') {
        this.sectorBossDefeated = true;
        this.shakeTime = 0.25;
        this.shakeIntensity = 6;
        if (this.pHp < this.pMaxHp) {
          this.pHp = Math.min(this.pMaxHp, this.pHp + 1);
          this.addCallout(e.x, e.y - 18, `+${e.scoreValue} · +1 HP`, '#34D399');
        } else {
          this.addCallout(e.x, e.y - 18, `+${e.scoreValue}`, '#FBBF24');
        }
        // Magnetize all active gems on boss kill
        for (const g of this.gems) g.magnetized = true;
      }

      // Check Sector Clear -> advance to next generated level
      if (
        this.sectorKills >= this.currentLevel.targetKills &&
        (!this.currentLevel.hasBoss || this.sectorBossDefeated)
      ) {
        const sectorBonus = 150 + this.wave * 35;
        this.score += sectorBonus;
        if (this.pHp < this.pMaxHp) {
          this.pHp = Math.min(this.pMaxHp, this.pHp + 1);
        }
        for (const g of this.gems) g.magnetized = true;
        this.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 18,
          maxRadius: 210,
          life: 0.45,
          maxLife: 0.45,
          color: '#34D399',
        });
        soundEngine.playSignalSolved();
        if (this.customVerifyMode && this.onVerifiedCallback) {
          this.state = 'PAUSED';
          this.onVerifiedCallback(this.kills);
          return;
        }
        if (this.customSector) {
          this.addCallout(this.px, this.py - 56, `SECTOR CLEARED +${sectorBonus}!`, '#34D399');
          this.finishRun('complete');
          return;
        }
        this.addCallout(this.px, this.py - 56, `SECTOR ${this.wave} CLEAR +${sectorBonus}!`, '#34D399');
        this.loadSector(this.wave + 1);
      }
    }
  }

  private updateEnemies(dt: number) {
    const limit = this.currentLevel.arenaHalf - 20;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (e.kind === 'dasher') {
        if (e.dashState === 'approach') {
          e.x += (dx / dist) * e.speed * dt;
          e.y += (dy / dist) * e.speed * dt;
          if (dist < 145) {
            e.dashState = 'charge';
            e.dashTimer = 0.55;
            e.dashDirX = dx / dist;
            e.dashDirY = dy / dist;
          }
        } else if (e.dashState === 'charge') {
          e.dashTimer = (e.dashTimer ?? 0) - dt;
          if ((e.dashTimer ?? 0) <= 0) {
            e.dashState = 'dash';
            e.dashTimer = 0.42;
          }
        } else {
          e.x += (e.dashDirX ?? 0) * 320 * dt;
          e.y += (e.dashDirY ?? 0) * 320 * dt;
          e.dashTimer = (e.dashTimer ?? 0) - dt;
          if ((e.dashTimer ?? 0) <= 0) {
            e.dashState = 'approach';
          }
        }
      } else {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }

      // Solid sector cover pillars deflect enemies smoothly
      for (const obs of this.currentLevel.obstacles) {
        if (obs.kind !== 'pillar') continue;
        const odx = e.x - obs.x;
        const ody = e.y - obs.y;
        const od = Math.hypot(odx, ody) || 1;
        const minD = obs.r + e.radius;
        if (od < minD) {
          e.x = obs.x + (odx / od) * minD;
          e.y = obs.y + (ody / od) * minD;
        }
      }

      if (dist <= e.radius + 11 && this.invulnTimer <= 0) {
        this.pHp -= 1;
        this.invulnTimer = 1.25;
        this.shakeTime = 0.25;
        this.shakeIntensity = 7;
        this.spawnParticles(this.px, this.py, 16, '#FB7185', 160);
        soundEngine.playHordeDamage();

        // Push nearby enemies back for fair breathing room
        for (const other of this.enemies) {
          const odx = other.x - this.px;
          const ody = other.y - this.py;
          const od = Math.hypot(odx, ody) || 1;
          if (od < 155) {
            other.x = Math.max(-limit, Math.min(limit, other.x + (odx / od) * 95));
            other.y = Math.max(-limit, Math.min(limit, other.y + (ody / od) * 95));
          }
        }

        if (this.pHp <= 0) {
          this.killedBy = e.kind;
          this.triggerGameOver();
          return;
        }
      }
    }
  }

  private updateGems(dt: number) {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.px - g.x;
      const dy = this.py - g.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist <= this.magnetRadius) {
        g.magnetized = true;
      }

      if (g.magnetized) {
        const pull = 340 * dt;
        g.x += (dx / dist) * pull;
        g.y += (dy / dist) * pull;
      }

      if (dist <= 16) {
        this.gems.splice(i, 1);
        this.xp += g.value;
        this.score += g.value * 5;
        soundEngine.playHordePickup();

        if (this.xp >= this.xpNext) {
          this.xp -= this.xpNext;
          this.level += 1;
          this.xpNext = Math.round(this.xpNext * 1.24 + 3);
          this.triggerLevelUp();
          return;
        }
      }
    }
  }

  private triggerLevelUp() {
    this.state = 'LEVEL_UP';
    this.joyActive = false;
    this.pointerId = null;
    soundEngine.playHordeLevelUp();

    // Pick 3 deterministic options from catalog using seeded rng
    const pool = [...UPGRADE_CATALOG];
    const picked: HordeUpgradeOption[] = [];
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(this.rng() * pool.length);
      const item = pool.splice(idx, 1)[0];
      picked.push({
        ...item,
        level: (this.upgradeLevels[item.id] ?? 0) + 1,
      });
    }
    this.emitHud();
    this.callbacks.onLevelUp(picked);
  }

  private triggerGameOver() {
    if (this.gameOverTimer >= 0) return;
    this.gameOverTimer = 0.45;
    this.joyActive = false;
    this.pointerId = null;
    this.spawnParticles(this.px, this.py, 32, '#FB7185', 200);
    soundEngine.playCrash();
  }

  reviveRun(): boolean {
    if (this.mode !== 'endless' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOverTimer = -1;
    this.state = 'PLAYING';
    this.pHp = Math.min(this.pMaxHp, 3);
    this.invulnTimer = 2.4;

    const blastR = 230;
    this.shockwaves.push({
      x: this.px,
      y: this.py,
      radius: 18,
      maxRadius: blastR,
      life: 0.45,
      maxLife: 0.45,
      color: '#38BDF8',
    });
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= blastR) {
        this.damageEnemy(e, 4, (dx / d) * 320, (dy / d) * 320);
      }
    }
    this.addCallout(this.px, this.py - 28, 'EMP REPAIR!', '#38BDF8');
    soundEngine.playHordeLevelUp();
    this.emitHud();
    return true;
  }

  applyEndlessStarterDraft(): boolean {
    if (this.mode !== 'endless' || this.boostUsed || this.state !== 'PLAYING') return false;
    this.boostUsed = true;
    this.triggerLevelUp();
    return true;
  }

  private finishRun(reason: RunStats['failureReason'] = 'overrun') {
    this.state = 'GAME_OVER';
    this.gameOverTimer = -1;
    const killerLabel =
      this.killedBy === 'boss'
        ? 'Dread Core'
        : this.killedBy === 'dasher'
        ? 'Dashers'
        : this.killedBy === 'brute'
        ? 'Brutes'
        : 'Swarmers';
    const summaryNote =
      reason === 'complete'
        ? `Cleared ${this.customTitle || 'Custom Sector'} with ${this.kills} kills!`
        : `Overrun by ${killerLabel} at Wave ${this.wave}`;
    this.callbacks.onGameOver({
      game: 'horde',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: 0,
      perfectSnaps: 0,
      grazes: 0,
      maxStreak: 1,
      flightLog: [],
      failureReason: reason,
      waveReached: this.wave,
      kills: this.kills,
      levelReached: this.level,
      survivedSeconds: Math.round(this.elapsed),
      upgradesPicked: [...this.upgradesPicked],
      summaryNote,
      canRevive: !this.customSector && this.mode === 'endless' && !this.reviveUsed,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private spawnParticles(x: number, y: number, count: number, color: string, maxSpeed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.25 + Math.random() * 0.75) * maxSpeed;
      const life = 0.22 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.4,
        color,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string) {
    this.callouts.push({
      id: this.nextCalloutId++,
      x,
      y,
      vy: -32,
      text,
      color,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  private updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life) / sw.maxLife;
      sw.radius = sw.radius + (sw.maxRadius - sw.radius) * Math.min(1, dt * 8 + t * 0.15);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      score: this.score,
      hp: Math.max(0, this.pHp),
      maxHp: this.pMaxHp,
      level: this.level,
      xpRatio: Math.min(1, this.xp / Math.max(1, this.xpNext)),
      wave: this.wave,
      kills: this.kills,
      sectorKills: this.sectorKills,
      sectorTargetKills: this.currentLevel.targetKills,
      sectorName: this.currentLevel.sectorName,
      totalArchetypes: TOTAL_HORDE_ARCHETYPES,
      survivedSeconds: Math.floor(this.elapsed),
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private render() {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;
    const palette = HORDE_BIOME_PALETTE[this.currentLevel.biome];
    const arenaHalf = this.currentLevel.arenaHalf;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle deep-space parallax stars across full viewport
    for (const st of this.bgStars) {
      const sx = ((st.x - this.camX * st.parallax) % w + w) % w;
      const sy = ((st.y - this.camY * st.parallax) % h + h) % h;
      const alpha = 0.22 + 0.35 * Math.sin(this.elapsed * 1.9 + st.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fill();
    }

    const scale = Math.min(w / 420, h / 660, 1.35);
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    ctx.save();
    ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camY);

    // Nebula washes anchored to arena sectors
    for (const neb of this.bgNebulas) {
      const grad = ctx.createRadialGradient(neb.x, neb.y, 12, neb.x, neb.y, neb.r);
      grad.addColorStop(0, neb.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating orbital asteroids & derelict station plates
    for (const prop of this.spaceProps) {
      ctx.save();
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.rot + this.elapsed * prop.spin);
      if (prop.kind === 'panel') {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-prop.size, -prop.size * 0.42, prop.size * 2, prop.size * 0.84);
        ctx.strokeRect(-prop.size, -prop.size * 0.42, prop.size * 2, prop.size * 0.84);
        ctx.beginPath();
        ctx.moveTo(0, -prop.size * 0.42);
        ctx.lineTo(0, prop.size * 0.42);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.36)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const r = prop.size * (k % 2 === 0 ? 1 : 0.72);
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Center command sector rings & diagonal tactical lanes
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 1.5;
    for (const rad of [120, 260, 400]) {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Arena subtle tactical grid
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    const gridStep = 60;
    for (let gx = -arenaHalf; gx <= arenaHalf; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, -arenaHalf);
      ctx.lineTo(gx, arenaHalf);
      ctx.stroke();
    }
    for (let gy = -arenaHalf; gy <= arenaHalf; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(-arenaHalf, gy);
      ctx.lineTo(arenaHalf, gy);
      ctx.stroke();
    }

    // Arena border & glowing perimeter corner pylons
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(-arenaHalf, -arenaHalf, arenaHalf * 2, arenaHalf * 2);
    for (const [bx, by] of [
      [-arenaHalf, -arenaHalf],
      [arenaHalf, -arenaHalf],
      [-arenaHalf, arenaHalf],
      [arenaHalf, arenaHalf],
    ]) {
      ctx.fillStyle = palette.border;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.beacon;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Sector Pillars & Fire-Rate Beacons
    for (const obs of this.currentLevel.obstacles) {
      if (obs.kind === 'beacon') {
        const auraR = obs.r + 56;
        const pulse = 0.14 + 0.08 * Math.sin(this.elapsed * 3.5);
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, auraR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = palette.beacon;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, auraR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = palette.beacon;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = palette.pillar;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // XP Gems
    for (const g of this.gems) {
      const gemSprite = g.value >= 3 ? this.sprites.gemLarge : this.sprites.gemSmall;
      const size = g.value >= 3 ? 16 : 12;
      if (gemSprite.complete && gemSprite.naturalWidth > 0) {
        ctx.drawImage(gemSprite, g.x - size * 0.5, g.y - size * 0.5, size, size);
      } else {
        ctx.fillStyle = g.value >= 3 ? '#34D399' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - 5);
        ctx.lineTo(g.x + 4, g.y);
        ctx.lineTo(g.x, g.y + 5);
        ctx.lineTo(g.x - 4, g.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Chain lightning arcs
    for (const arc of this.arcs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo((arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 14, (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 14);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Enemies
    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    // Orbiting plasma scythe blades
    const bladeCount = this.upgradeLevels.orbit_blades ?? 0;
    if (bladeCount > 0 && this.gameOverTimer < 0) {
      const orbitR = 52;
      for (let b = 0; b < bladeCount; b++) {
        const a = this.bladeAngle + (b * Math.PI * 2) / bladeCount;
        const bx = this.px + Math.cos(a) * orbitR;
        const by = this.py + Math.sin(a) * orbitR;
        if (this.sprites.blade.complete && this.sprites.blade.naturalWidth > 0) {
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(a + Math.PI * 0.5);
          ctx.drawImage(this.sprites.blade, -11, -11, 22, 22);
          ctx.restore();
        } else {
          ctx.fillStyle = '#A78BFA';
          ctx.beginPath();
          ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Projectiles (elongated plasma bolts)
    for (const pr of this.projectiles) {
      const angle = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(angle);
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr.radius * 1.65, pr.radius * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(1, 0, pr.radius * 0.9, pr.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player Guardian Starfighter
    if (this.gameOverTimer < 0) {
      const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.translate(this.px, this.py);
        ctx.rotate(this.pAngle);

        const hullColors: Record<string, { hex: string; rgba: string }> = {
          amber: { hex: '#F59E0B', rgba: '245, 158, 11' },
          cyan: { hex: '#38BDF8', rgba: '56, 189, 248' },
          crimson: { hex: '#FB7185', rgba: '251, 113, 133' },
          emerald: { hex: '#10B981', rgba: '16, 185, 129' },
        };
        const hull = hullColors[this.hullSkin] ?? hullColors.amber;

        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
        glow.addColorStop(0, `rgba(${hull.rgba}, 0.45)`);
        glow.addColorStop(1, `rgba(${hull.rgba}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();

        // Dynamic engine thruster flame when steering
        if (this.pMoving) {
          const flicker = 12 + Math.sin(this.elapsed * 42) * 3.5;
          ctx.fillStyle = hull.hex;
          ctx.beginPath();
          ctx.moveTo(-10, -4.5);
          ctx.lineTo(-10 - flicker, 0);
          ctx.lineTo(-10, 4.5);
          ctx.closePath();
          ctx.fill();
        }

        if (this.hullSkin === 'amber' && this.sprites.player.complete && this.sprites.player.naturalWidth > 0) {
          ctx.drawImage(this.sprites.player, -17, -17, 34, 34);
        } else {
          ctx.fillStyle = hull.hex;
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(-11, -10);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-11, 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(2, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // First-move zero-friction steering chevrons
      if (this.elapsed < 3.5 && !this.pMoving) {
        const pulse = 0.4 + 0.35 * Math.sin(this.elapsed * 5);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let d = 0; d < 4; d++) {
          const a = (d * Math.PI) / 2;
          const r = 34 + Math.sin(this.elapsed * 4) * 3;
          ctx.save();
          ctx.translate(this.px + Math.cos(a) * r, this.py + Math.sin(a) * r);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(-4, -5);
          ctx.lineTo(2, 0);
          ctx.lineTo(-4, 5);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Callouts
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.font = '700 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();

    // Virtual Thumbstick overlay in screen coords
    if (this.joyActive && this.state === 'PLAYING') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.joyOriginX, this.joyOriginY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const dx = this.joyCurrX - this.joyOriginX;
      const dy = this.joyCurrY - this.joyOriginY;
      const d = Math.hypot(dx, dy);
      const knobX = d > 44 ? this.joyOriginX + (dx / d) * 44 : this.joyCurrX;
      const knobY = d > 44 ? this.joyOriginY + (dy / d) * 44 : this.joyCurrY;

      ctx.fillStyle = 'rgba(245, 158, 11, 0.72)';
      ctx.beginPath();
      ctx.arc(knobX, knobY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
    if (e.kind === 'dasher' && e.dashState === 'charge') {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + (e.dashDirX ?? 0) * 140, e.y + (e.dashDirY ?? 0) * 140);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const flash = e.hitFlash > 0;
    const sprite =
      e.kind === 'boss'
        ? flash
          ? this.sprites.bossFlash
          : this.sprites.boss
        : e.kind === 'brute'
        ? flash
          ? this.sprites.bruteFlash
          : this.sprites.brute
        : e.kind === 'dasher'
        ? flash
          ? this.sprites.dasherFlash
          : this.sprites.dasher
        : flash
        ? this.sprites.swarmerFlash
        : this.sprites.swarmer;

    const angle =
      e.kind === 'boss'
        ? this.elapsed * 1.1
        : e.kind === 'dasher' && (e.dashState === 'charge' || e.dashState === 'dash')
        ? Math.atan2(e.dashDirY ?? 0, e.dashDirX ?? 1)
        : Math.atan2(this.py - e.y, this.px - e.x);

    const drawSize = e.radius * 2.5;
    if (sprite.complete && sprite.naturalWidth > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.fillStyle = flash ? '#FFFFFF' : '#FB7185';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (e.kind === 'boss') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (e.hp / e.maxHp));
      ctx.stroke();
    }
  }

  /** Lightweight read-only snapshot used strictly by the dev/admin Co-Pilot playtester. */
  public getBotSnapshot(): {
    state: GameState;
    viewWidth: number;
    viewHeight: number;
    playerX: number;
    playerY: number;
    hp: number;
    maxHp: number;
    enemies: Array<{ x: number; y: number; radius: number }>;
    gems: Array<{ x: number; y: number; value: number }>;
  } {
    return {
      state: this.state,
      viewWidth: this.viewWidth,
      viewHeight: this.viewHeight,
      playerX: this.px,
      playerY: this.py,
      hp: this.pHp,
      maxHp: this.pMaxHp,
      enemies: this.enemies.slice(0, 12).map((e) => ({ x: e.x, y: e.y, radius: e.radius })),
      gems: this.gems.slice(0, 16).map((g) => ({ x: g.x, y: g.y, value: g.value })),
    };
  }
}
