import { soundEngine } from './audio';
import { getHordeSprites, HordeSpriteAtlas } from './hordeSprites';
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

const ARENA_HALF = 460;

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
  private pHp = 5;
  private pMaxHp = 5;
  private invulnTimer = 0;
  private moveSpeed = 190;
  private magnetRadius = 92;

  // Progression & weapons
  private score = 0;
  private kills = 0;
  private level = 1;
  private xp = 0;
  private xpNext = 8;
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
  private killedBy: Enemy['kind'] = 'swarmer';
  private gameOverTimer = -1;
  private hullSkin = 'amber';
  private reviveUsed = false;
  private boostUsed = false;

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
    this.pHp = 5;
    this.pMaxHp = 5;
    this.invulnTimer = 0;
    this.moveSpeed = 195;
    this.magnetRadius = 96;

    this.score = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 7;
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

    this.state = 'PLAYING';

    // Spawn an opening cluster so action starts immediately
    for (let i = 0; i < 5; i++) {
      this.spawnEnemy('swarmer');
    }
    this.emitHud();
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
    this.pointerId = id;
    this.joyOriginX = clientX;
    this.joyOriginY = clientY;
    this.joyCurrX = clientX;
    this.joyCurrY = clientY;
    this.joyActive = true;
  }

  handlePointerMove(id: number, clientX: number, clientY: number) {
    if (this.pointerId !== id || !this.joyActive) return;
    this.joyCurrX = clientX;
    this.joyCurrY = clientY;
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
    this.wave = 1 + Math.floor(this.elapsed / 12);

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

    const bound = ARENA_HALF - 16;
    this.px = Math.max(-bound, Math.min(bound, this.px));
    this.py = Math.max(-bound, Math.min(bound, this.py));
  }

  private updateSpawning(dt: number) {
    // Boss spawn every 2 waves
    if (this.wave >= 2 && this.wave % 2 === 0 && !this.bossSpawnedWaves.has(this.wave)) {
      this.bossSpawnedWaves.add(this.wave);
      this.spawnEnemy('boss');
      this.addCallout(this.px, this.py - 38, `WAVE ${this.wave} BOSS`, '#FB7185');
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 75) {
      const baseInterval = Math.max(0.28, 1.05 - this.wave * 0.085);
      this.spawnTimer = baseInterval;

      const packSize = 1 + Math.floor(this.wave * 0.45);
      for (let i = 0; i < packSize; i++) {
        const roll = this.rng();
        if (this.wave >= 3 && roll > 0.8) {
          this.spawnEnemy('dasher');
        } else if (this.wave >= 2 && roll > 0.56) {
          this.spawnEnemy('brute');
        } else {
          this.spawnEnemy('swarmer');
        }
      }
    }
  }

  private spawnEnemy(kind: Enemy['kind']) {
    const angle = this.rng() * Math.PI * 2;
    const dist = 260 + this.rng() * 110;
    const x = Math.max(-ARENA_HALF + 20, Math.min(ARENA_HALF - 20, this.px + Math.cos(angle) * dist));
    const y = Math.max(-ARENA_HALF + 20, Math.min(ARENA_HALF - 20, this.py + Math.sin(angle) * dist));

    const waveHpScale = 1 + (this.wave - 1) * 0.25;

    if (kind === 'boss') {
      const hp = Math.round(18 * waveHpScale);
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
        speed: 62 + this.wave * 2,
        xpValue: 10,
        scoreValue: 250,
        hitFlash: 0,
      });
      return;
    }

    if (kind === 'brute') {
      const hp = Math.round(4 * waveHpScale);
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
        speed: 68 + this.wave * 2.5,
        xpValue: 3,
        scoreValue: 45,
        hitFlash: 0,
      });
      return;
    }

    if (kind === 'dasher') {
      const hp = Math.round(2 * waveHpScale);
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
        speed: 92,
        xpValue: 2,
        scoreValue: 35,
        hitFlash: 0,
        dashState: 'approach',
        dashTimer: 0.5,
      });
      return;
    }

    const hp = Math.max(1, Math.round(1.2 * waveHpScale));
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
      speed: 98 + this.wave * 4,
      xpValue: 1,
      scoreValue: 20,
      hitFlash: 0,
    });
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
    if (!nearest || bestDist > 420) return;

    const overclockLvl = this.upgradeLevels.overclock ?? 0;
    const rateMultiplier = Math.pow(1.22, overclockLvl);
    this.fireCooldown = Math.max(0.11, 0.44 / rateMultiplier);

    const barrelCount = 1 + (this.upgradeLevels.twin_barrel ?? 0);
    const pierceLvl = this.upgradeLevels.pierce ?? 0;
    const baseAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
    const spreadStep = 0.14;

    for (let i = 0; i < barrelCount; i++) {
      const offset = (i - (barrelCount - 1) / 2) * spreadStep;
      const a = baseAngle + offset;
      const speed = 470;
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

      if (pr.life <= 0 || Math.abs(pr.x) > ARENA_HALF + 20 || Math.abs(pr.y) > ARENA_HALF + 20) {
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
        this.shakeTime = 0.25;
        this.shakeIntensity = 6;
        this.addCallout(e.x, e.y - 18, `+${e.scoreValue}`, '#FBBF24');
        // Magnetize all active gems on boss kill
        for (const g of this.gems) g.magnetized = true;
      }
    }
  }

  private updateEnemies(dt: number) {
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

      if (dist <= e.radius + 11 && this.invulnTimer <= 0) {
        this.pHp -= 1;
        this.invulnTimer = 0.9;
        this.shakeTime = 0.25;
        this.shakeIntensity = 7;
        this.spawnParticles(this.px, this.py, 16, '#FB7185', 160);
        soundEngine.playHordeDamage();

        // Push nearby enemies back for fair breathing room
        for (const other of this.enemies) {
          const odx = other.x - this.px;
          const ody = other.y - this.py;
          const od = Math.hypot(odx, ody) || 1;
          if (od < 105) {
            other.x += (odx / od) * 45;
            other.y += (ody / od) * 45;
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
          this.xpNext = Math.round(this.xpNext * 1.38 + 4);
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

  private finishRun() {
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
      failureReason: 'overrun',
      waveReached: this.wave,
      kills: this.kills,
      levelReached: this.level,
      survivedSeconds: Math.round(this.elapsed),
      upgradesPicked: [...this.upgradesPicked],
      summaryNote: `Overrun by ${killerLabel} at Wave ${this.wave}`,
      canRevive: this.mode === 'endless' && !this.reviveUsed,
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
      survivedSeconds: Math.floor(this.elapsed),
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private render() {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#060914';
    ctx.fillRect(0, 0, w, h);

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

    // Arena subtle tactical grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    const gridStep = 60;
    for (let gx = -ARENA_HALF; gx <= ARENA_HALF; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, -ARENA_HALF);
      ctx.lineTo(gx, ARENA_HALF);
      ctx.stroke();
    }
    for (let gy = -ARENA_HALF; gy <= ARENA_HALF; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(-ARENA_HALF, gy);
      ctx.lineTo(ARENA_HALF, gy);
      ctx.stroke();
    }

    // Arena border
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-ARENA_HALF, -ARENA_HALF, ARENA_HALF * 2, ARENA_HALF * 2);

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
}
