import { BonusModeTracker } from '../arcade-pack/bonusMode';
import { clamp, lerp } from '../arcade-pack/math';
import { soundEngine } from '../arcade-pack/soundEngine';
import { computeTurretStatsFromWorkshop } from './profileStore';
import { getTurretAnchor, getUiScale, renderTurretFrame } from './turretRenderer';
import type {
  ActiveBoss,
  BeamEffect,
  BlastEffect,
  CloudOrStar,
  EnemyProjectile,
  FloatingCallout,
  FormationKind,
  InteractiveHazard,
  RankGrade,
  StageDefinition,
  SupplyCrate,
  TargetBehavior,
  TurretHudSnapshot,
  TurretParticle,
  TurretPhase,
  TurretShell,
  TurretSpawnHelpers,
  TurretTarget,
  WeaponBuff,
  WorkshopLevels,
  WorldPack,
} from './types';

export interface StageCompletionPayload {
  worldId: WorldPack['id'];
  stageId: number;
  stars: number;
  score: number;
  rank: RankGrade;
  coins: number;
}

/** Shortest distance from point (px, py) to line segment (x1, y1)-(x2, y2). */
function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { dist: number; ix: number; iy: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - x1, py - y1), ix: x1, iy: y1, t: 0 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const ix = x1 + t * dx;
  const iy = y1 + t * dy;
  return { dist: Math.hypot(px - ix, py - iy), ix, iy, t };
}

export class ModularTurretEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private world: WorldPack;
  private workshop: WorkshopLevels;
  private onHudUpdate: (snapshot: TurretHudSnapshot) => void;
  private onStageComplete: (payload: StageCompletionPayload) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private width = 1;
  private height = 1;
  private dpr = 1;

  private phase: TurretPhase = 'CAMPAIGN_HUB';
  private time = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;

  private currentStage: StageDefinition;
  private stageElapsed = 0;
  private nextBeatIdx = 0;

  private score = 0;
  private hp = 5;
  private maxHp = 5;

  private ammo = 6;
  private maxAmmo = 6;
  private ammoReloadProgress = 0;
  private reloadDuration = 0.42;
  private blastRadiusMult = 1.0;
  private feverGainMult = 1.0;
  private feverDuration = 7.0;

  private streak = 0;
  private maxStreak = 0;
  private fever = 0;
  private feverActive = false;
  private feverTimer = 0;

  private activeWeapon: WeaponBuff = 'standard';
  private weaponTimer = 0;

  private shotsFired = 0;
  private shotsHit = 0;
  private chainBlasts = 0;
  private targetsDown = 0;
  private bonusTracker = new BonusModeTracker();
  private bonusOriginX = 0;
  private bonusOriginY = 0;
  private reviveUsed = false;
  private failReason: 'shields' | 'quota' | null = null;

  private stageBanner: string | null = null;
  private stageBannerSub: string | null = null;
  private stageBannerTimer = 0;

  private earnedStars = 0;
  private earnedRank: RankGrade = 'B';
  private earnedCoins = 0;
  private doubleCoinsClaimed = false;

  private targets: TurretTarget[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private hazards: InteractiveHazard[] = [];
  private boss: ActiveBoss | null = null;
  private shells: TurretShell[] = [];
  private beams: BeamEffect[] = [];
  private crates: SupplyCrate[] = [];
  private blasts: BlastEffect[] = [];
  private particles: TurretParticle[] = [];
  private callouts: FloatingCallout[] = [];
  private skyProps: CloudOrStar[] = [];
  private nextId = 1;

  private turretAngle = -Math.PI * 0.5;
  private targetTurretAngle = -Math.PI * 0.5;
  private pointerHeld = false;
  private holdFireCooldown = 0;
  private recoilLeft = 0;
  private recoilRight = 0;
  private muzzleFlash = 0;
  private muzzleSide: -1 | 1 = -1;
  private parallaxX = 0;
  private targetParallaxX = 0;
  private towerFlash = 0;

  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private lastHudEmit = 0;

  constructor(
    canvas: HTMLCanvasElement,
    world: WorldPack,
    workshop: WorkshopLevels,
    onHudUpdate: (snapshot: TurretHudSnapshot) => void,
    onStageComplete: (payload: StageCompletionPayload) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.world = world;
    this.workshop = workshop;
    this.onHudUpdate = onHudUpdate;
    this.onStageComplete = onStageComplete;
    this.currentStage = world.stages[0];

    this.applyWorkshopStats(workshop);
    this.initSkyProps();
    this.spawnHubShowcase();
    this.resize();
    this.bindEvents();
    this.emitHud(true);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public applyWorkshopStats(workshop: WorkshopLevels) {
    this.workshop = workshop;
    const computed = computeTurretStatsFromWorkshop(workshop, this.world.rules);
    this.blastRadiusMult = computed.blastRadiusMult;
    this.maxAmmo = computed.maxAmmo;
    this.reloadDuration = computed.reloadDuration;
    this.feverGainMult = computed.feverGainMult;
    this.feverDuration = computed.feverDurationSec;
    if (this.phase === 'CAMPAIGN_HUB') {
      this.ammo = this.maxAmmo;
    }
    this.emitHud(true);
  }

  public setWorld(world: WorldPack) {
    this.world = world;
    this.currentStage = world.stages[0];
    this.phase = 'CAMPAIGN_HUB';
    this.pointerHeld = false;
    this.clearPlayEntities();
    this.initSkyProps();
    this.spawnHubShowcase();
    this.emitHud(true);
  }

  public startStage(stageId: number) {
    const stage = this.world.stages.find((s) => s.id === stageId) ?? this.world.stages[0];
    this.currentStage = stage;
    this.applyWorkshopStats(this.workshop);

    soundEngine.unlock();
    soundEngine.startMusic();

    this.clearPlayEntities();
    this.stageElapsed = 0;
    this.nextBeatIdx = 0;
    this.score = 0;
    this.maxHp = stage.dynamics?.shieldLimit ?? this.world.rules.defaultMaxHp ?? 5;
    this.hp = this.maxHp;
    this.ammo = this.maxAmmo;
    this.ammoReloadProgress = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.fever = 0;
    this.feverActive = false;
    this.feverTimer = 0;
    const startWep = stage.dynamics?.startingWeapon;
    this.activeWeapon = startWep && startWep !== 'standard' ? startWep : 'standard';
    this.weaponTimer = startWep && startWep !== 'standard' ? 11.0 : 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.chainBlasts = 0;
    this.targetsDown = 0;
    this.bonusTracker.reset(
      stage.isBossStage ? 0 : (stage.quotaTargets ?? 0),
      stage.durationSec
    );
    this.bonusOriginX = 0;
    this.bonusOriginY = 0;
    this.reviveUsed = false;
    this.failReason = null;
    this.doubleCoinsClaimed = false;
    this.slowMoTimer = 0;
    this.pointerHeld = false;
    this.holdFireCooldown = 0;

    this.stageBanner = `Stage ${stage.id} · ${stage.name}`;
    const mutator = stage.dynamics?.mutatorName;
    this.stageBannerSub = stage.quotaTargets
      ? `${mutator ? `${mutator} · ` : ''}Quota ${stage.quotaTargets}`
      : mutator
        ? `${mutator} · ${stage.biomeTag ?? ''}`
        : stage.subtitle;
    this.stageBannerTimer = 2.6;

    if (stage.isBossStage && stage.boss) {
      this.spawnBoss(stage.boss);
    }

    this.phase = 'PLAYING';
    this.emitHud(true);
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.pointerHeld = false;
      this.phase = 'PAUSED';
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public returnToHub() {
    this.pointerHeld = false;
    this.phase = 'CAMPAIGN_HUB';
    this.clearPlayEntities();
    this.spawnHubShowcase();
    this.emitHud(true);
  }

  public declineRevive() {
    if (this.phase !== 'REVIVE_OFFER') return;
    this.pointerHeld = false;
    this.phase = 'GAME_OVER';
    soundEngine.playGameOver();
    this.emitHud(true);
  }

  public completeRevive() {
    if (this.phase !== 'REVIVE_OFFER') return;
    this.reviveUsed = true;
    const wasQuota = this.failReason === 'quota';
    this.failReason = null;
    this.hp = Math.max(this.hp, Math.min(this.maxHp, 3));
    this.ammo = this.maxAmmo;
    this.enemyProjectiles = [];

    const turret = getTurretAnchor(this.width, this.height);
    this.blasts.push({
      x: turret.x,
      y: turret.y - 40,
      radius: 40,
      maxRadius: Math.max(this.width, this.height) * 0.65,
      color: 'rgba(56, 189, 248, 0.7)',
      innerColor: '#E0F2FE',
      life: 0.45,
      maxLife: 0.45,
    });

    if (wasQuota) {
      // Grant +12s overtime and spawn fresh targets so player can finish the quota!
      this.stageElapsed = Math.max(0, this.currentStage.durationSec - 12);
      this.executeFormation(this.world.rules.defaultFormation, 5, 1);
      this.executeFormation('parabolic_arc', 4, -1);
      this.executeFormation('bomber_escort', 3, 1);
      this.addCallout(this.width * 0.5, this.height * 0.42, 'OVERTIME! +12s', '#7DD3FC', 1.3);
    } else {
      this.targets = this.targets.filter((t) => t.behavior === 'civilian');
      this.addCallout(this.width * 0.5, this.height * 0.42, 'SECOND WIND! +3 HP', '#7DD3FC', 1.3);
    }

    soundEngine.playFeverStart();
    this.phase = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.emitHud(true);
  }

  public markDoubleCoinsClaimed() {
    if (this.doubleCoinsClaimed) return;
    this.doubleCoinsClaimed = true;
    this.earnedCoins *= 2;
    this.emitHud(true);
  }

  private clearPlayEntities() {
    this.targets = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.boss = null;
    this.shells = [];
    this.beams = [];
    this.crates = [];
    this.blasts = [];
    this.particles = [];
    this.callouts = [];
  }

  private initSkyProps() {
    const spec = this.world.rules.skyPropSpec;
    this.skyProps = Array.from({ length: spec.count }, (_, i) => ({
      x: i / spec.count + Math.random() * (1 / spec.count),
      y: spec.minY + Math.random() * (spec.maxY - spec.minY),
      w: 0.18 + Math.random() * 0.16,
      h: 0.055 + Math.random() * 0.04,
      speed: spec.minSpeed + Math.random() * (spec.maxSpeed - spec.minSpeed),
      depth: 0.45 + (i % 3) * 0.24,
      alpha: 0.11 + Math.random() * 0.12,
    }));
  }

  private spawnHubShowcase() {
    this.targets = [];
    const showcase = this.world.rules.showcaseBehaviors;
    for (let i = 0; i < 4; i++) {
      const beh = showcase.length > 0 ? showcase[i % showcase.length] : this.world.rules.escortBehavior;
      this.spawnTarget(
        beh,
        0.18 + i * 0.2,
        0.22 + (i % 2) * 0.09,
        1,
        0.78 + (i % 2) * 0.15
      );
    }
    this.spawnTarget('bomber', 0.72, 0.34, -1, 0.94);
  }

  private spawnBoss(bp: NonNullable<StageDefinition['boss']>) {
    const offsets =
      bp.kind === 'dreadnought'
        ? [
            { x: -66, y: 12 },
            { x: 0, y: 24 },
            { x: 66, y: 12 },
          ]
        : [
            { x: -68, y: 4 },
            { x: 0, y: 15 },
            { x: 68, y: 4 },
          ];

    this.boss = {
      blueprint: bp,
      x: 0.5,
      y: 0.22,
      vx: 0.095,
      age: 0,
      attackTimer: 2.2,
      enraged: false,
      defeated: false,
      parts: bp.partNames.map((name, idx) => ({
        id: `part-${idx}`,
        name,
        offsetX: offsets[idx]?.x ?? 0,
        offsetY: offsets[idx]?.y ?? 10,
        radius: 26,
        hp: bp.partHp,
        maxHp: bp.partHp,
        destroyed: false,
        flashTimer: 0,
      })),
    };
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private handleResize = () => this.resize();

  private resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    this.width = Math.max(320, rect ? rect.width : window.innerWidth);
    this.height = Math.max(320, rect ? rect.height : window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    }
  };

  private updateAimFromClient(clientX: number, clientY: number, snapAngle: boolean) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const turret = getTurretAnchor(this.width, this.height);
    const clampedY = Math.min(y, turret.y - 20);
    const angle = Math.atan2(clampedY - turret.y, x - turret.x);
    this.targetTurretAngle = clamp(angle, -Math.PI + 0.16, -0.16);
    if (snapAngle) {
      this.turretAngle = this.targetTurretAngle;
    }
    this.targetParallaxX = clamp((x / this.width - 0.5) * 2, -1, 1);
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING' && this.phase !== 'CAMPAIGN_HUB') return;
    this.updateAimFromClient(e.clientX, e.clientY, false);
  };

  private handlePointerUp = () => {
    this.pointerHeld = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    this.updateAimFromClient(e.clientX, e.clientY, true);
    this.pointerHeld = true;
    this.fireAlongAngle(this.turretAngle);
    this.holdFireCooldown = this.feverActive ? 0.135 : 0.23;
  };

  /**
   * Fires along the turret's line of aim:
   * - Standard / Frost / Spread launch velocity-driven ballistic shells that travel
   *   across the sky until physically hitting a target, bomb, hazard, crate, or boss.
   * - Rail fires a full-screen piercing beam along the aim ray.
   */
  private fireAlongAngle(angle: number) {
    if (!this.feverActive && this.ammo <= 0) {
      soundEngine.playAimTick(0.2);
      return;
    }

    if (!this.feverActive) {
      this.ammo = Math.max(0, this.ammo - 1);
    }

    this.shotsFired += 1;
    this.muzzleSide = this.muzzleSide === -1 ? 1 : -1;
    if (this.muzzleSide === -1) this.recoilLeft = 1;
    else this.recoilRight = 1;
    this.muzzleFlash = 1;

    const turret = getTurretAnchor(this.width, this.height);
    const uiScale = getUiScale(this.width, this.height);
    const muzzleDist = 44 * uiScale;
    const muzzleX = turret.x + Math.cos(angle) * muzzleDist;
    const muzzleY = turret.y + Math.sin(angle) * muzzleDist;

    this.spawnParticles(muzzleX, muzzleY, '#E2E8F0', 4, 55, 'smoke');

    const weapon = this.activeWeapon;
    soundEngine.playTurretFire(weapon, this.feverActive);

    if (weapon === 'rail') {
      const rayLen = Math.hypot(this.width, this.height) * 1.25;
      const endX = muzzleX + Math.cos(angle) * rayLen;
      const endY = muzzleY + Math.sin(angle) * rayLen;
      this.beams.push({
        x1: muzzleX,
        y1: muzzleY,
        x2: endX,
        y2: endY,
        life: 0.2,
        maxLife: 0.2,
        color: this.feverActive ? '#FDE047' : '#38BDF8',
      });
      this.resolveRailBeam(muzzleX, muzzleY, endX, endY, uiScale);
      this.addShake(4.2);
      this.emitHud(true);
      return;
    }

    const speed =
      (this.feverActive ? 1420 : weapon === 'frost' ? 1080 : 1260) * uiScale;
    const impactBlast =
      (this.feverActive ? 54 : weapon === 'frost' ? 50 : 34) * uiScale * this.blastRadiusMult;
    const shellR = (this.feverActive ? 9 : 7.5) * uiScale;

    if (weapon === 'spread') {
      const angles = [angle - 0.16, angle, angle + 0.16];
      for (const a of angles) {
        this.shells.push({
          id: this.nextId++,
          x: muzzleX,
          y: muzzleY,
          prevX: muzzleX,
          prevY: muzzleY,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: shellR * 0.9,
          blastRadius: impactBlast * 0.85,
          weapon,
          fever: this.feverActive,
        });
      }
    } else {
      this.shells.push({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        prevX: muzzleX,
        prevY: muzzleY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: shellR,
        blastRadius: impactBlast,
        weapon,
        fever: this.feverActive,
      });
    }

    this.addShake(this.feverActive ? 3.2 : 1.9);
    this.emitHud(true);
  }

  /** Piercing railgun hits every entity along the full line-of-aim ray. */
  private resolveRailBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    uiScale: number
  ) {
    const beamHalfWidth = 22 * uiScale;
    let hits = 0;
    let hitCivilian = false;

    // 1. Enemy projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      const d = distPointToSegment(ep.x, ep.y, x1, y1, x2, y2);
      if (d.dist <= beamHalfWidth + ep.radius) {
        this.interceptEnemyProjectile(ep);
        this.enemyProjectiles.splice(i, 1);
        hits += 1;
      }
    }

    // 2. Supply crates
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      const cx = c.x * this.width;
      const cy = c.y * this.height;
      const d = distPointToSegment(cx, cy, x1, y1, x2, y2);
      if (d.dist <= beamHalfWidth + c.radius * uiScale) {
        this.claimCrate(c);
        this.crates.splice(i, 1);
        hits += 1;
      }
    }

    // 3. Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      const hx = hz.x * this.width;
      const hy = hz.y * this.height;
      const d = distPointToSegment(hx, hy, x1, y1, x2, y2);
      if (d.dist <= beamHalfWidth + hz.radius * uiScale) {
        this.triggerInteractiveHazard(hz, hx, hy, uiScale);
        this.hazards.splice(i, 1);
        hits += 1;
      }
    }

    // 4. Boss parts
    if (this.boss && !this.boss.defeated) {
      const bossX = this.boss.x * this.width;
      const bossY = this.boss.y * this.height;
      for (const part of this.boss.parts) {
        if (part.destroyed) continue;
        const px = bossX + part.offsetX * uiScale;
        const py = bossY + part.offsetY * uiScale;
        const d = distPointToSegment(px, py, x1, y1, x2, y2);
        if (d.dist <= beamHalfWidth + part.radius * uiScale) {
          this.damageBossPart(part, px, py, bossX, bossY, 2, uiScale);
          hits += 1;
        }
      }
    }

    // 5. Targets
    const payloadsToBlast: { x: number; y: number }[] = [];
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const sx = t.x * this.width;
      const sy = t.y * this.height;
      const d = distPointToSegment(sx, sy, x1, y1, x2, y2);
      if (d.dist <= beamHalfWidth + t.radius * t.depth * uiScale) {
        if (t.behavior === 'civilian') {
          hitCivilian = true;
          this.penalizeCivilian(sx, sy);
          this.targets.splice(i, 1);
          continue;
        }
        hits += 1;
        if (t.behavior === 'bomber' && t.hasPayload) {
          payloadsToBlast.push({ x: sx, y: sy + 16 * uiScale });
        }
        if (t.behavior === 'splitter') {
          this.splitMeteor(t);
        }
        this.destroyTarget(t, sx, sy, false);
        this.targets.splice(i, 1);
      }
    }

    for (const p of payloadsToBlast) {
      this.triggerChainExplosion(p.x, p.y, uiScale);
    }

    this.finalizeShotOutcome(hits, hitCivilian, (x1 + x2) * 0.5, Math.min(y1, y2) + 120);
  }

  /**
   * Swept collision check for a fast-moving ballistic shell along (prevX,prevY)->(x,y).
   * Returns the earliest hit point (ix, iy) along the shell's travel segment, or null.
   */
  private findEarliestShellHit(
    sh: TurretShell,
    uiScale: number
  ): { ix: number; iy: number; t: number } | null {
    let best: { ix: number; iy: number; t: number } | null = null;
    const consider = (res: { dist: number; ix: number; iy: number; t: number }, hitR: number) => {
      if (res.dist <= hitR && (!best || res.t < best.t)) {
        best = { ix: res.ix, iy: res.iy, t: res.t };
      }
    };

    // 1. Interceptable Enemy Projectiles
    for (const ep of this.enemyProjectiles) {
      const res = distPointToSegment(ep.x, ep.y, sh.prevX, sh.prevY, sh.x, sh.y);
      consider(res, sh.radius + ep.radius + 8 * uiScale);
    }

    // 2. Supply Crates
    for (const c of this.crates) {
      const res = distPointToSegment(c.x * this.width, c.y * this.height, sh.prevX, sh.prevY, sh.x, sh.y);
      consider(res, sh.radius + c.radius * uiScale);
    }

    // 3. Interactive Hazards
    for (const hz of this.hazards) {
      const res = distPointToSegment(hz.x * this.width, hz.y * this.height, sh.prevX, sh.prevY, sh.x, sh.y);
      consider(res, sh.radius + hz.radius * uiScale);
    }

    // 4. Boss Weakpoints
    if (this.boss && !this.boss.defeated) {
      const bossX = this.boss.x * this.width;
      const bossY = this.boss.y * this.height;
      for (const part of this.boss.parts) {
        if (part.destroyed) continue;
        const px = bossX + part.offsetX * uiScale;
        const py = bossY + part.offsetY * uiScale;
        const res = distPointToSegment(px, py, sh.prevX, sh.prevY, sh.x, sh.y);
        consider(res, sh.radius + part.radius * uiScale);
      }
    }

    // 5. Targets & Bomber Payloads
    for (const t of this.targets) {
      const sx = t.x * this.width;
      const sy = t.y * this.height;
      const hitR = sh.radius + t.radius * t.depth * uiScale;
      const res = distPointToSegment(sx, sy, sh.prevX, sh.prevY, sh.x, sh.y);
      consider(res, hitR);

      if (t.behavior === 'bomber' && t.hasPayload) {
        const resPay = distPointToSegment(
          sx,
          sy + 22 * t.depth * uiScale,
          sh.prevX,
          sh.prevY,
          sh.x,
          sh.y
        );
        consider(resPay, sh.radius + 16 * t.depth * uiScale);
      }
    }

    return best;
  }

  /** Compact impact detonation triggered ONLY when a ballistic shell physically hits something. */
  private detonateImpact(
    bx: number,
    by: number,
    blastRadius: number,
    weapon: WeaponBuff,
    fever: boolean
  ) {
    const pal = this.world.rules.blastPalette;
    const color = fever
      ? pal.feverOuter
      : weapon === 'frost'
        ? 'rgba(56, 189, 248, 0.85)'
        : pal.outer;
    const innerColor = fever
      ? pal.feverInner
      : weapon === 'frost'
        ? '#E0F2FE'
        : pal.inner;

    this.blasts.push({
      x: bx,
      y: by,
      radius: blastRadius * 0.25,
      maxRadius: blastRadius,
      color,
      innerColor,
      life: 0.22,
      maxLife: 0.22,
    });
    this.spawnParticles(bx, by, innerColor, 7, 130, 'spark');

    const uiScale = getUiScale(this.width, this.height);
    let hitsThisBlast = 0;
    let hitCivilian = false;

    // 1. Interceptable Enemy Projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      if (Math.hypot(ep.x - bx, ep.y - by) <= blastRadius + ep.radius + 8 * uiScale) {
        this.interceptEnemyProjectile(ep);
        this.enemyProjectiles.splice(i, 1);
        hitsThisBlast += 1;
      }
    }

    // 2. Supply Crates
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (Math.hypot(c.x * this.width - bx, c.y * this.height - by) <= blastRadius + c.radius * uiScale) {
        this.claimCrate(c);
        this.crates.splice(i, 1);
        hitsThisBlast += 1;
      }
    }

    // 3. Interactive Sky Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      const hx = hz.x * this.width;
      const hy = hz.y * this.height;
      if (Math.hypot(hx - bx, hy - by) <= blastRadius + hz.radius * uiScale) {
        this.triggerInteractiveHazard(hz, hx, hy, uiScale);
        this.hazards.splice(i, 1);
        hitsThisBlast += 1;
      }
    }

    // 4. Multi-Part Boss Weakpoints
    if (this.boss && !this.boss.defeated) {
      const bossX = this.boss.x * this.width;
      const bossY = this.boss.y * this.height;
      for (const part of this.boss.parts) {
        if (part.destroyed) continue;
        const px = bossX + part.offsetX * uiScale;
        const py = bossY + part.offsetY * uiScale;
        if (Math.hypot(px - bx, py - by) <= blastRadius + part.radius * uiScale) {
          const dmg = fever ? 2 : 1;
          this.damageBossPart(part, px, py, bossX, bossY, dmg, uiScale);
          hitsThisBlast += 1;
          break;
        }
      }
    }

    // 5. Flying Targets
    const payloadsToBlast: { x: number; y: number }[] = [];
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const sx = t.x * this.width;
      const sy = t.y * this.height;
      const hitR = blastRadius + t.radius * t.depth * uiScale;
      const payloadDist =
        t.behavior === 'bomber' && t.hasPayload
          ? Math.hypot(sx - bx, sy + 22 * t.depth * uiScale - by)
          : Infinity;

      if (Math.hypot(sx - bx, sy - by) <= hitR || payloadDist <= hitR) {
        if (t.behavior === 'civilian') {
          hitCivilian = true;
          this.penalizeCivilian(sx, sy);
          this.targets.splice(i, 1);
          continue;
        }

        hitsThisBlast += 1;

        if (t.behavior === 'dive' && t.diving && t.y > 0.56) {
          this.slowMoTimer = 0.24;
          this.score += 250;
          this.addCallout(sx, sy - 26, 'CLUTCH SAVE! +250', '#7DD3FC', 1.22);
        }

        if (weapon === 'frost') {
          t.chilledTimer = 3.2;
        }

        if (t.behavior === 'armored' && t.armorIntact && !fever) {
          t.armorIntact = false;
          t.flashTimer = 0.16;
          t.hp = 1;
          soundEngine.playShieldClang();
          this.spawnParticles(sx, sy, '#E2E8F0', 10, 160, 'spark');
          this.addCallout(sx, sy - 16, 'SHIELD BROKEN!', '#7DD3FC', 0.95);
          continue;
        }

        if (t.behavior === 'bomber' && t.hasPayload) {
          payloadsToBlast.push({ x: sx, y: sy + 16 * uiScale });
        }

        if (t.behavior === 'splitter') {
          this.splitMeteor(t);
        }

        this.destroyTarget(t, sx, sy, false);
        this.targets.splice(i, 1);
      }
    }

    for (const p of payloadsToBlast) {
      this.triggerChainExplosion(p.x, p.y, uiScale);
    }

    this.finalizeShotOutcome(hitsThisBlast, hitCivilian, bx, by);
  }

  private damageBossPart(
    part: ActiveBoss['parts'][number],
    px: number,
    py: number,
    bossX: number,
    bossY: number,
    dmg: number,
    uiScale: number
  ) {
    if (!this.boss) return;
    part.hp = Math.max(0, part.hp - dmg);
    part.flashTimer = 0.14;
    this.score += 120;
    this.spawnParticles(px, py, '#FDE047', 10, 160, 'spark');

    if (part.hp <= 0) {
      part.destroyed = true;
      this.score += 650;
      this.slowMoTimer = 0.26;
      this.addShake(11);
      soundEngine.playBossShatter();
      this.blasts.push({
        x: px,
        y: py,
        radius: 24,
        maxRadius: 112 * uiScale,
        color: 'rgba(249, 115, 22, 0.9)',
        innerColor: '#FEF08A',
        life: 0.42,
        maxLife: 0.42,
      });
      this.addCallout(px, py - 24, `${part.name.toUpperCase()} DOWN!`, '#FDE047', 1.25);

      if (this.boss.parts.every((pt) => pt.destroyed)) {
        this.defeatBoss(bossX, bossY, uiScale);
        return;
      }
    }

    // Trigger Phase 2 Enrage when total HP <= 45% or <= 1 intact part remains!
    if (!this.boss.enraged) {
      const totalMax = this.boss.parts.reduce((a, p) => a + p.maxHp, 0);
      const totalCurr = this.boss.parts.reduce((a, p) => a + p.hp, 0);
      const intact = this.boss.parts.filter((p) => !p.destroyed).length;
      if ((totalMax > 0 && totalCurr / totalMax <= 0.45) || intact <= 1) {
        this.boss.enraged = true;
        this.boss.vx *= 1.55;
        this.boss.attackTimer = Math.min(this.boss.attackTimer, 1.1);
        this.addShake(10);
        soundEngine.playFeverStart();
        this.addCallout(bossX, bossY - 46 * uiScale, 'PHASE 2 · ENRAGED!', '#F87171', 1.35);
      }
    }
  }

  private interceptEnemyProjectile(ep: EnemyProjectile) {
    this.score += 120;
    this.addFever(8 * this.feverGainMult);
    this.spawnParticles(ep.x, ep.y, '#7DD3FC', 10, 145, 'spark');
    this.blasts.push({
      x: ep.x,
      y: ep.y,
      radius: 8,
      maxRadius: 34,
      color: 'rgba(56, 189, 248, 0.85)',
      innerColor: '#FFFFFF',
      life: 0.2,
      maxLife: 0.2,
    });
    this.addCallout(ep.x, ep.y - 14, 'INTERCEPT +120', '#7DD3FC', 0.96);
  }

  private penalizeCivilian(sx: number, sy: number) {
    this.streak = 0;
    this.fever = Math.max(0, this.fever - 16);
    soundEngine.playDovePenalty();
    this.spawnParticles(sx, sy, '#F8FAFC', 10, 110, 'feather');
    this.addCallout(sx, sy - 14, `SPARE ${this.world.civilianLabel.toUpperCase()}!`, '#FCA5A5', 1.0);
  }

  private finalizeShotOutcome(
    hitsThisBlast: number,
    hitCivilian: boolean,
    bx: number,
    by: number
  ) {
    if (hitsThisBlast > 0 && !hitCivilian) {
      this.shotsHit += 1;
      this.streak += hitsThisBlast;
      if (this.streak > this.maxStreak) this.maxStreak = this.streak;

      if (!this.feverActive) {
        this.ammo = Math.min(this.maxAmmo, this.ammo + 1);
      }
      soundEngine.playAirburstPop(hitsThisBlast, this.streak);

      if (hitsThisBlast >= 2) {
        const multiBonus = hitsThisBlast * 125;
        this.score += multiBonus;
        const tag =
          hitsThisBlast >= 4
            ? `WIPEOUT! +${multiBonus}`
            : hitsThisBlast === 3
              ? `TRIPLE! +${multiBonus}`
              : `DOUBLE! +${multiBonus}`;
        this.addCallout(bx, by - 22, tag, '#FDE047', 1.2);
        this.hitstopTimer = 0.036;
        if (hitsThisBlast >= 4) this.slowMoTimer = 0.24;
        this.addShake(5.5);
      }

      this.addFever((hitsThisBlast * 8 + (hitsThisBlast >= 2 ? 7 : 0)) * this.feverGainMult);
    } else if (!hitCivilian) {
      this.streak = 0;
      soundEngine.playAirburstPop(0, 0);
    }

    this.emitHud(true);
  }

  private splitMeteor(parent: TurretTarget) {
    soundEngine.playMeteorSplit();
    const count = 2 + (Math.random() < 0.45 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) * 0.5) * 0.16;
      this.targets.push({
        id: this.nextId++,
        behavior: 'splitter_child',
        x: clamp(parent.x + spread * 0.15, 0.06, 0.94),
        y: clamp(parent.y, 0.08, 0.62),
        vx: parent.vx * 0.65 + spread,
        vy: -0.06 - Math.random() * 0.06,
        gravity: 0.22,
        depth: parent.depth,
        radius: 17,
        hp: 1,
        maxHp: 1,
        armorIntact: false,
        animPhase: 0,
        animSpeed: 0,
        sineAmp: 0,
        sineFreq: 0,
        baseY: parent.y,
        age: 0,
        diving: false,
        diveTelegraph: 0,
        zigzagTimer: 0,
        fireTimer: 99,
        hasPayload: false,
        flashTimer: 0.1,
        chilledTimer: parent.chilledTimer,
        facing: parent.facing,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
      });
    }
  }

  private triggerInteractiveHazard(hz: InteractiveHazard, hx: number, hy: number, uiScale: number) {
    this.chainBlasts += 1;
    soundEngine.playLightningChain();
    this.addShake(9);
    this.slowMoTimer = 0.22;

    const beamColor = hz.kind === 'storm_cloud' ? '#FDE047' : '#818CF8';
    const label = hz.kind === 'storm_cloud' ? 'LIGHTNING CHAIN!' : 'EMP CASCADE!';
    this.addCallout(hx, hy - 22, label, beamColor, 1.25);

    this.blasts.push({
      x: hx,
      y: hy,
      radius: 25,
      maxRadius: 120 * uiScale,
      color: hz.kind === 'storm_cloud' ? 'rgba(56, 189, 248, 0.8)' : 'rgba(129, 140, 248, 0.85)',
      innerColor: '#FFFFFF',
      life: 0.36,
      maxLife: 0.36,
    });

    const hostiles = this.targets
      .map((t, idx) => ({
        t,
        idx,
        dist: Math.hypot(t.x * this.width - hx, t.y * this.height - hy),
      }))
      .filter((item) => item.t.behavior !== 'civilian' && item.dist < 280 * uiScale)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 5);

    const removeIds = new Set<number>();
    for (const h of hostiles) {
      const tx = h.t.x * this.width;
      const ty = h.t.y * this.height;
      this.beams.push({
        x1: hx,
        y1: hy,
        x2: tx,
        y2: ty,
        life: 0.28,
        maxLife: 0.28,
        color: beamColor,
        jagged: true,
      });
      this.destroyTarget(h.t, tx, ty, true);
      removeIds.add(h.t.id);
    }
    this.targets = this.targets.filter((t) => !removeIds.has(t.id));
  }

  private triggerChainExplosion(kx: number, ky: number, uiScale: number) {
    this.chainBlasts += 1;
    const blastR = 148 * uiScale;
    soundEngine.playExplosion();
    this.addShake(10);
    this.hitstopTimer = 0.05;

    this.blasts.push({
      x: kx,
      y: ky,
      radius: blastR * 0.2,
      maxRadius: blastR,
      color: this.world.rules.blastPalette.chainOuter,
      innerColor: this.world.rules.blastPalette.chainInner,
      life: 0.42,
      maxLife: 0.42,
    });
    this.spawnParticles(kx, ky, '#FB923C', 20, 240, 'spark');
    this.spawnParticles(kx, ky, '#CBD5E1', 10, 170, 'shard');
    this.addCallout(kx, ky - 26, this.world.chainLabel, '#FDBA74', 1.28);

    // Chain blast also clears nearby enemy projectiles!
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      if (Math.hypot(ep.x - kx, ep.y - ky) <= blastR) {
        this.interceptEnemyProjectile(ep);
        this.enemyProjectiles.splice(i, 1);
      }
    }

    const chained: { x: number; y: number }[] = [];
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (t.behavior === 'civilian') continue;
      const sx = t.x * this.width;
      const sy = t.y * this.height;
      if (Math.hypot(sx - kx, sy - ky) <= blastR) {
        if (t.behavior === 'bomber' && t.hasPayload) {
          chained.push({ x: sx, y: sy + 14 * uiScale });
        }
        this.destroyTarget(t, sx, sy, true);
        this.targets.splice(i, 1);
      }
    }

    for (const next of chained) {
      this.triggerChainExplosion(next.x, next.y, uiScale);
    }
  }

  private defeatBoss(bx: number, by: number, uiScale: number) {
    if (!this.boss || this.boss.defeated) return;
    this.boss.defeated = true;
    this.score += 1800;
    this.slowMoTimer = 0.45;
    this.addShake(14);
    soundEngine.playBossShatter();

    for (let i = 0; i < 4; i++) {
      this.blasts.push({
        x: bx + (Math.random() - 0.5) * 120 * uiScale,
        y: by + (Math.random() - 0.5) * 50 * uiScale,
        radius: 30,
        maxRadius: 140 * uiScale,
        color: 'rgba(249, 115, 22, 0.92)',
        innerColor: '#FEF9C3',
        life: 0.55,
        maxLife: 0.55,
      });
    }
    this.spawnParticles(bx, by, '#FDE047', 34, 260, 'spark');
    this.spawnParticles(bx, by, '#94A3B8', 18, 200, 'shard');
    this.addCallout(bx, by - 32, `${this.boss.blueprint.name.toUpperCase()} DEFEATED!`, '#FDE047', 1.38);

    this.targets = [];
    this.enemyProjectiles = [];
    window.setTimeout(() => {
      if (this.phase === 'PLAYING') {
        this.completeCurrentStage();
      }
    }, 950);
  }

  private destroyTarget(t: TurretTarget, sx: number, sy: number, fromChain: boolean) {
    this.targetsDown += 1;
    const bonusEvent = this.bonusTracker.recordProgress(
      this.targetsDown,
      this.stageElapsed
    );
    const depthBonus = t.depth < 0.76 ? 1.35 : 1.0;
    const base =
      t.behavior === 'golden'
        ? 450
        : t.behavior === 'bomber'
          ? 220
          : t.behavior === 'armored'
            ? 210
            : t.behavior === 'splitter'
              ? 180
              : t.behavior === 'dive' || t.behavior === 'zigzag'
                ? 165
                : 110;

    const mult = Math.min(8, 1 + Math.floor(this.streak / 3)) * (this.feverActive ? 2 : 1);
    const pts = Math.round(base * depthBonus * mult * bonusEvent.scoreMultiplier);
    this.score += pts;

    const particleKind = this.world.rules.particleKind;
    const particleCol =
      t.behavior === 'golden'
        ? '#FDE047'
        : t.behavior === 'dive'
          ? '#DC2626'
          : this.world.rules.particleColor;

    this.spawnParticles(sx, sy, particleCol, t.behavior === 'golden' ? 16 : 9, 135, particleKind);

    if (bonusEvent.justActivated) {
      this.bonusOriginX = sx;
      this.bonusOriginY = sy;
      soundEngine.playBonusModeStart();
      this.spawnParticles(sx, sy, '#FDE047', 18, 200, 'spark');
      this.spawnParticles(sx, sy, '#34D399', 10, 170, 'spark');
      const turret = getTurretAnchor(this.width, this.height);
      this.spawnParticles(turret.x, turret.y - 26, '#FBBF24', 10, 165, 'spark');
      this.addShake(3.5);
      this.addCallout(sx, sy - 24, 'QUOTA MET! BONUS MODE!', '#FDE047', 1.22);
    } else if (bonusEvent.isBonusHit) {
      soundEngine.playBonusKillTick(bonusEvent.bonusKills);
      this.spawnParticles(sx, sy, '#FDE047', 4, 115, 'spark');
    }

    if (t.behavior === 'golden') {
      this.addFever(32 * this.feverGainMult);
      this.addCallout(
        sx,
        sy - 14,
        bonusEvent.isBonusHit ? `BONUS GOLDEN +${pts}` : `GOLDEN +${pts}`,
        '#FDE047',
        1.2
      );
    } else if (fromChain) {
      this.addCallout(
        sx,
        sy - 10,
        bonusEvent.isBonusHit ? `BONUS CHAIN +${pts}` : `CHAIN +${pts}`,
        bonusEvent.isBonusHit ? '#FDE047' : '#FDBA74',
        1.0
      );
    } else if (bonusEvent.isBonusHit) {
      this.addCallout(sx, sy - 10, `BONUS +${pts}`, '#FDE047', 0.98);
    } else if (depthBonus > 1.2) {
      this.addCallout(sx, sy - 10, `LONG SHOT +${pts}`, '#7DD3FC', 0.95);
    } else {
      this.addCallout(sx, sy - 8, `+${pts}`, '#F8FAFC', 0.9);
    }
  }

  private claimCrate(crate: SupplyCrate) {
    this.activeWeapon = crate.buff;
    this.weaponTimer = 9.5;
    this.ammo = this.maxAmmo;
    soundEngine.playPickup(true);
    const sx = crate.x * this.width;
    const sy = crate.y * this.height;
    const name =
      crate.buff === 'spread'
        ? 'SPREAD FLAK!'
        : crate.buff === 'frost'
          ? 'FROST BURST!'
          : 'PIERCING RAIL!';
    this.spawnParticles(sx, sy, '#7DD3FC', 14, 150, 'spark');
    this.addCallout(sx, sy - 16, name, '#7DD3FC', 1.22);
  }

  private addFever(amount: number) {
    if (this.feverActive) return;
    this.fever = Math.min(100, this.fever + amount);
    if (this.fever >= 100) {
      this.feverActive = true;
      this.feverTimer = this.feverDuration;
      this.ammo = this.maxAmmo;
      soundEngine.playFeverStart();
      this.addCallout(this.width * 0.5, this.height * 0.34, 'OVERCLOCK FEVER!', '#FDE047', 1.42);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        this.spawnTarget(
          'golden',
          dir === 1 ? -0.05 - i * 0.08 : 1.05 + i * 0.08,
          0.2 + i * 0.07,
          dir,
          0.8
        );
      }
    }
  }

  // --- Enemy Counter-Fire Spawners ---

  private spawnEnemyProjectile(
    kind: EnemyProjectile['kind'],
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    speedPx: number
  ) {
    const uiScale = getUiScale(this.width, this.height);
    const dx = targetX - startX;
    const dy = targetY - startY;
    const d = Math.hypot(dx, dy) || 1;
    const vx = (dx / d) * speedPx * uiScale;
    const vy = (dy / d) * speedPx * uiScale;

    this.enemyProjectiles.push({
      id: this.nextId++,
      kind,
      x: startX,
      y: startY,
      vx,
      vy,
      radius: (kind === 'bomb' ? 12 : kind === 'missile' ? 11 : 10) * uiScale,
      rot: Math.atan2(vy, vx),
    });
  }

  // --- Choreographed Encounter Formations ---

  private executeFormation(formation: FormationKind, count = 3, dir: 1 | -1 = 1) {
    const startX = dir === 1 ? -0.06 : 1.06;

    const gravMult = this.currentStage.dynamics?.gravityMult ?? 1.0;
    const speedMult = this.currentStage.dynamics?.enemySpeedMult ?? 1.0;

    if (this.world.rules.customFormationHandler) {
      const helpers: TurretSpawnHelpers = {
        spawnTarget: (behavior, x, y, d, depth) => this.spawnTarget(behavior, x, y, d, depth),
        spawnHazard: (kind, x, y, vx) => {
          this.hazards.push({
            id: this.nextId++,
            kind,
            x,
            y,
            vx,
            radius: 30,
            chargePhase: Math.random() * Math.PI * 2,
            triggered: false,
          });
        },
        spawnCrate: (buff, x) => {
          this.crates.push({
            id: this.nextId++,
            x,
            y: -0.06,
            vy: 0.075,
            swayPhase: Math.random() * Math.PI * 2,
            buff,
            radius: 26,
          });
        },
        width: this.width,
        height: this.height,
        gravityMult: gravMult,
        speedMult,
      };
      if (this.world.rules.customFormationHandler(formation, count, dir, helpers)) {
        return;
      }
    }

    if (formation === 'v_flock') {
      const baseY = 0.16 + Math.random() * 0.28;
      const depth = 0.74 + Math.random() * 0.28;
      for (let i = 0; i < count; i++) {
        const ox = -dir * i * 0.056;
        const oy = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.042;
        this.spawnTarget('flock', startX + ox, clamp(baseY + oy, 0.11, 0.54), dir, depth);
      }
    } else if (formation === 'parabolic_arc') {
      for (let i = 0; i < count; i++) {
        const delaySpread = i * 0.08;
        const t = this.spawnTarget(
          'parabolic',
          dir === 1 ? -0.04 - delaySpread : 1.04 + delaySpread,
          0.62 - i * 0.03,
          dir,
          0.86 + (i % 2) * 0.14
        );
        t.vx = dir * (0.24 + Math.random() * 0.06) * (this.currentStage.dynamics?.enemySpeedMult ?? 1);
        t.vy = -(0.35 + Math.random() * 0.08) * Math.sqrt(gravMult);
        t.gravity = 0.28 * gravMult;
      }
    } else if (formation === 'bomber_escort') {
      const y = 0.19 + Math.random() * 0.22;
      this.spawnTarget('bomber', startX, y, dir, 0.94);
      const escortType: TargetBehavior = this.world.rules.escortBehavior;
      this.spawnTarget(escortType, startX - dir * 0.07, y - 0.055, dir, 0.9);
      this.spawnTarget(escortType, startX - dir * 0.07, y + 0.055, dir, 0.9);
    } else if (formation === 'dive_squad') {
      for (let i = 0; i < count; i++) {
        this.spawnTarget('dive', startX - dir * i * 0.09, 0.14 + i * 0.05, dir, 1.0);
      }
    } else if (formation === 'armored_pair') {
      this.spawnTarget('armored', startX, 0.24, dir, 0.96);
      this.spawnTarget('armored', startX - dir * 0.1, 0.36, dir, 0.9);
    } else if (formation === 'civilian_mix') {
      this.spawnTarget('civilian', startX, 0.26, dir, 0.9);
      this.spawnTarget('civilian', startX - dir * 0.11, 0.34, dir, 0.88);
      this.spawnTarget('flock', startX - dir * 0.05, 0.18, dir, 0.82);
      this.spawnTarget('armored', dir === 1 ? 1.06 : -0.06, 0.3, dir === 1 ? -1 : 1, 0.96);
    } else if (formation === 'golden_streak') {
      this.spawnTarget('golden', startX, 0.18 + Math.random() * 0.16, dir, 0.72);
    } else if (formation === 'meteor_shower') {
      for (let i = 0; i < count; i++) {
        const m = this.spawnTarget(
          'splitter',
          startX - dir * i * 0.1,
          0.12 + i * 0.07,
          dir,
          0.95
        );
        m.vx = dir * (0.12 + Math.random() * 0.04);
        m.vy = 0.065 + Math.random() * 0.03;
      }
    } else if (formation === 'zigzag_patrol') {
      for (let i = 0; i < count; i++) {
        this.spawnTarget('zigzag', startX - dir * i * 0.08, 0.18 + (i % 3) * 0.1, dir, 0.92);
      }
    } else if (formation === 'hazard_spawn') {
      this.hazards.push({
        id: this.nextId++,
        kind: this.world.rules.hazardKind,
        x: dir === 1 ? -0.06 : 1.06,
        y: 0.24 + Math.random() * 0.2,
        vx: dir * 0.085,
        radius: 30,
        chargePhase: Math.random() * Math.PI * 2,
        triggered: false,
      });
    } else if (formation === 'crate_drop') {
      const buffs: Exclude<WeaponBuff, 'standard'>[] = ['spread', 'frost', 'rail'];
      this.crates.push({
        id: this.nextId++,
        x: 0.2 + Math.random() * 0.6,
        y: -0.06,
        vy: 0.075,
        swayPhase: Math.random() * Math.PI * 2,
        buff: buffs[Math.floor(Math.random() * buffs.length)],
        radius: 26,
      });
    }
  }

  private spawnTarget(
    behavior: TargetBehavior,
    x: number,
    y: number,
    dir: 1 | -1,
    depth: number
  ): TurretTarget {
    // Logarithmic scaling keeps stages 1..120+ progressively intense yet balanced
    const logScale = 1 + Math.log2(1 + (this.currentStage.id - 1) * 0.25) * 0.075;
    const dynSpeed = this.currentStage.dynamics?.enemySpeedMult ?? 1.0;
    const dynFire = this.currentStage.dynamics?.enemyFireRateMult ?? 1.0;
    const stageScale = logScale * dynSpeed;
    let baseVx = 0.185;
    let radius = 23;
    let hp = 1;
    let animSpeed = 11;
    let sineAmp = 0.024;
    let fireTimer = 99;

    if (behavior === 'dive') {
      baseVx = 0.21;
      radius = 24;
      animSpeed = 13;
    } else if (behavior === 'bomber') {
      baseVx = 0.12;
      radius = 29;
      animSpeed = 7.5;
      sineAmp = 0.012;
      fireTimer = (1.6 + Math.random() * 1.1) / dynFire;
    } else if (behavior === 'armored') {
      baseVx = 0.145;
      radius = 26;
      hp = 2;
      animSpeed = 9.5;
    } else if (behavior === 'golden') {
      baseVx = 0.28;
      radius = 23;
      animSpeed = 15;
      sineAmp = 0.036;
    } else if (behavior === 'civilian') {
      baseVx = 0.135;
      radius = 19;
    } else if (behavior === 'splitter') {
      baseVx = 0.13;
      radius = 26;
      sineAmp = 0;
    } else if (behavior === 'zigzag') {
      baseVx = 0.195;
      radius = 23;
      sineAmp = 0;
      fireTimer = (1.8 + Math.random() * 1.1) / dynFire;
    } else if (behavior === 'parabolic') {
      radius = 23;
      sineAmp = 0;
    }

    const target: TurretTarget = {
      id: this.nextId++,
      behavior,
      x,
      y,
      vx: dir * baseVx * stageScale * (0.78 + depth * 0.32),
      vy: 0,
      gravity: 0,
      depth,
      radius,
      hp,
      maxHp: hp,
      armorIntact: behavior === 'armored',
      animPhase: Math.random() * Math.PI * 2,
      animSpeed,
      sineAmp,
      sineFreq: 2.3 + Math.random() * 1.2,
      baseY: y,
      age: 0,
      diving: false,
      diveTelegraph: 0,
      zigzagTimer: 0.75 + Math.random() * 0.4,
      fireTimer,
      hasPayload: behavior === 'bomber',
      flashTimer: 0,
      chilledTimer: 0,
      facing: dir,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 4,
    };
    this.targets.push(target);
    return target;
  }

  // --- Main Loop ---

  private loop = (timestamp: number) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    this.time += rawDt;

    for (const sp of this.skyProps) {
      sp.x += sp.speed * rawDt;
      if (sp.x > 1.25) sp.x = -0.25;
    }

    if (this.phase === 'PLAYING') {
      this.updatePlaying(rawDt);
    } else if (this.phase === 'CAMPAIGN_HUB') {
      this.updateHubShowcase(rawDt);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateHubShowcase(dt: number) {
    this.turretAngle = -Math.PI * 0.5 + Math.sin(this.time * 0.8) * 0.35;
    this.parallaxX = Math.sin(this.time * 0.6) * 0.3;
    for (const t of this.targets) {
      t.age += dt;
      t.animPhase += dt * t.animSpeed;
      t.rot += t.vrot * dt;
      t.x += t.vx * dt * 0.6;
      t.y = t.baseY + Math.sin(t.age * t.sineFreq) * t.sineAmp;
      if (t.facing === 1 && t.x > 1.12) t.x = -0.12;
      if (t.facing === -1 && t.x < -0.12) t.x = 1.12;
    }
  }

  private updatePlaying(rawDt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateShake(rawDt);
      return;
    }

    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = rawDt * 0.35;
    }

    this.stageElapsed += dt;
    this.bonusTracker.tick(
      rawDt,
      this.stageElapsed,
      this.nextBeatIdx >= this.currentStage.beats.length
    );
    this.turretAngle = lerp(this.turretAngle, this.targetTurretAngle, Math.min(1, rawDt * 22));
    this.parallaxX = lerp(this.parallaxX, this.targetParallaxX, Math.min(1, rawDt * 4));
    this.recoilLeft = Math.max(0, this.recoilLeft - rawDt * 6.5);
    this.recoilRight = Math.max(0, this.recoilRight - rawDt * 6.5);
    this.muzzleFlash = Math.max(0, this.muzzleFlash - rawDt * 14);
    this.towerFlash = Math.max(0, this.towerFlash - rawDt * 4);

    // Hold-to-track auto-fire on rhythm
    if (this.pointerHeld) {
      this.holdFireCooldown -= rawDt;
      if (this.holdFireCooldown <= 0 && (this.feverActive || this.ammo > 0)) {
        this.fireAlongAngle(this.turretAngle);
        this.holdFireCooldown = this.feverActive ? 0.135 : 0.23;
      }
    }

    if (this.stageBannerTimer > 0) {
      this.stageBannerTimer -= rawDt;
      if (this.stageBannerTimer <= 0) {
        this.stageBanner = null;
        this.stageBannerSub = null;
      }
    }

    // Ammo reload
    if (this.ammo < this.maxAmmo) {
      this.ammoReloadProgress += dt / this.reloadDuration;
      if (this.ammoReloadProgress >= 1) {
        this.ammo += 1;
        this.ammoReloadProgress = this.ammo < this.maxAmmo ? this.ammoReloadProgress - 1 : 0;
      }
    } else {
      this.ammoReloadProgress = 0;
    }

    if (this.activeWeapon !== 'standard') {
      this.weaponTimer -= dt;
      if (this.weaponTimer <= 0) {
        this.activeWeapon = 'standard';
        this.weaponTimer = 0;
      }
    }

    if (this.feverActive) {
      this.feverTimer -= dt;
      this.fever = Math.max(0, (this.feverTimer / this.feverDuration) * 100);
      if (this.feverTimer <= 0) {
        this.feverActive = false;
        this.fever = 0;
      }
    }

    // Fire Choreographed Encounter Beats
    while (
      this.nextBeatIdx < this.currentStage.beats.length &&
      this.stageElapsed >= this.currentStage.beats[this.nextBeatIdx].atSec
    ) {
      const beat = this.currentStage.beats[this.nextBeatIdx++];
      this.executeFormation(beat.formation, beat.count ?? 3, beat.dir ?? (Math.random() < 0.5 ? 1 : -1));
    }

    const turret = getTurretAnchor(this.width, this.height);
    const uiScale = getUiScale(this.width, this.height);

    // Update Active Boss
    if (this.boss && !this.boss.defeated) {
      this.boss.age += dt;
      this.boss.x += this.boss.vx * dt;
      if (this.boss.x > 0.78) {
        this.boss.x = 0.78;
        this.boss.vx = -Math.abs(this.boss.vx);
      } else if (this.boss.x < 0.22) {
        this.boss.x = 0.22;
        this.boss.vx = Math.abs(this.boss.vx);
      }
      this.boss.y = 0.21 + Math.sin(this.boss.age * (this.boss.enraged ? 2.4 : 1.4)) * 0.032;

      for (const part of this.boss.parts) {
        if (part.flashTimer > 0) part.flashTimer -= dt;
      }

      // Boss launches interceptable missile/plasma salvos + dive escorts!
      this.boss.attackTimer -= dt;
      if (this.boss.attackTimer <= 0) {
        const interval = this.boss.blueprint.attackIntervalSec * (this.boss.enraged ? 0.62 : 1.0);
        this.boss.attackTimer = interval;

        const bx = this.boss.x * this.width;
        const by = this.boss.y * this.height + 24 * uiScale;
        const projKind = this.boss.blueprint.kind === 'dreadnought' ? 'missile' : 'plasma';
        const salvoCount = this.boss.enraged ? 3 : 2;
        for (let k = 0; k < salvoCount; k++) {
          const offsetX = (k - (salvoCount - 1) * 0.5) * 68 * uiScale;
          const aimSpread = (k - (salvoCount - 1) * 0.5) * 75 * uiScale;
          this.spawnEnemyProjectile(
            projKind,
            bx + offsetX,
            by,
            turret.x + aimSpread,
            turret.y - 10,
            this.boss.enraged ? 215 : 175
          );
        }

        if (Math.random() < (this.boss.enraged ? 0.72 : 0.45)) {
          const d = this.spawnTarget(
            'dive',
            this.boss.x,
            this.boss.y + 0.06,
            this.boss.vx >= 0 ? 1 : -1,
            1.0
          );
          d.diveTelegraph = 0.95;
        }
      }
    }

    // Update Hazards
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.x += hz.vx * dt;
      if (hz.x < -0.15 || hz.x > 1.15) this.hazards.splice(i, 1);
    }

    // Update True Line-of-Aim Shells with Swept Collision Detection
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.prevX = sh.x;
      sh.prevY = sh.y;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      const hit = this.findEarliestShellHit(sh, uiScale);
      if (hit) {
        this.shells.splice(i, 1);
        this.detonateImpact(hit.ix, hit.iy, sh.blastRadius, sh.weapon, sh.fever);
        continue;
      }

      if (
        sh.x < -48 ||
        sh.x > this.width + 48 ||
        sh.y < -48 ||
        sh.y > this.height + 48
      ) {
        this.shells.splice(i, 1);
        if (sh.weapon !== 'spread') {
          this.streak = 0;
        }
      }
    }

    // Update Interceptable Enemy Projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      if (ep.kind === 'bomb') {
        ep.vy += 120 * uiScale * dt;
      }
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.rot = Math.atan2(ep.vy, ep.vx);

      if (ep.y >= turret.y - 16) {
        this.enemyProjectiles.splice(i, 1);
        this.damageBastion(1, clamp(ep.x, 40, this.width - 40), turret.y - 14);
        if (this.phase !== 'PLAYING') return;
        continue;
      }
      if (ep.x < -60 || ep.x > this.width + 60 || ep.y < -60) {
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // Update Crates
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      c.y += c.vy * dt;
      c.x += Math.sin(this.time * 2.2 + c.swayPhase) * 0.025 * dt;
      if (c.y > 0.86) this.crates.splice(i, 1);
    }

    // Update Targets
    const wind = this.currentStage.windStrength ?? 0;

    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const slowMult = t.chilledTimer > 0 ? 0.45 : 1.0;
      if (t.chilledTimer > 0) t.chilledTimer -= dt;
      if (t.flashTimer > 0) t.flashTimer -= dt;

      t.age += dt * slowMult;
      t.animPhase += dt * t.animSpeed * slowMult;
      t.rot += t.vrot * dt * slowMult;

      // Enemy Counter-Fire from Bombers and Zigzag UFOs
      const fireRateMult = this.currentStage.dynamics?.enemyFireRateMult ?? 1.0;
      if ((t.behavior === 'bomber' || t.behavior === 'zigzag') && t.x > 0.16 && t.x < 0.84) {
        t.fireTimer -= dt * slowMult;
        if (t.fireTimer <= 0) {
          if (t.behavior === 'bomber') {
            t.fireTimer = 3.1 / fireRateMult;
            this.spawnEnemyProjectile(
              'bomb',
              t.x * this.width,
              t.y * this.height + 22 * uiScale,
              turret.x + (Math.random() - 0.5) * 90 * uiScale,
              turret.y - 10,
              145 * Math.min(1.25, fireRateMult)
            );
          } else {
            t.fireTimer = 2.35 / fireRateMult;
            this.spawnEnemyProjectile(
              'plasma',
              t.x * this.width,
              t.y * this.height + 10 * uiScale,
              turret.x + (Math.random() - 0.5) * 60 * uiScale,
              turret.y - 12,
              195 * Math.min(1.25, fireRateMult)
            );
          }
        }
      }

      if (t.behavior === 'dive' && !t.diving && t.diveTelegraph <= 0) {
        if (t.x > 0.18 && t.x < 0.82 && t.age > 0.65) {
          t.diveTelegraph = 0.95;
        }
      }

      if (t.diveTelegraph > 0) {
        t.diveTelegraph -= dt * slowMult;
        t.x += t.vx * dt * 0.25 * slowMult;
        if (t.diveTelegraph <= 0) {
          t.diving = true;
          const dx = turret.x / this.width - t.x;
          const dy = (turret.y - 16) / this.height - t.y;
          const d = Math.hypot(dx, dy) || 1;
          t.vx = (dx / d) * 0.58;
          t.vy = (dy / d) * 0.58;
        }
      } else if (t.diving) {
        t.x += t.vx * dt * slowMult;
        t.y += t.vy * dt * slowMult;
        if (t.y >= (turret.y - 18) / this.height) {
          this.damageBastion(1, t.x * this.width, turret.y - 14);
          this.targets.splice(i, 1);
          if (this.phase !== 'PLAYING') return;
          continue;
        }
      } else if (t.behavior === 'parabolic' || t.behavior === 'splitter_child') {
        t.vy += t.gravity * dt * slowMult;
        t.x += (t.vx + wind) * dt * slowMult;
        t.y += t.vy * dt * slowMult;
        if (t.behavior === 'splitter_child' && t.y >= (turret.y - 20) / this.height) {
          this.damageBastion(1, clamp(t.x * this.width, 40, this.width - 40), turret.y - 14);
          this.targets.splice(i, 1);
          if (this.phase !== 'PLAYING') return;
          continue;
        }
        if (t.y > 0.9 || t.x < -0.18 || t.x > 1.18) {
          this.targets.splice(i, 1);
          continue;
        }
      } else if (t.behavior === 'zigzag') {
        t.zigzagTimer -= dt * slowMult;
        if (t.zigzagTimer <= 0) {
          t.zigzagTimer = 0.65 + Math.random() * 0.45;
          t.vy = (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.08);
        }
        t.x += t.vx * dt * slowMult;
        t.y = clamp(t.y + t.vy * dt * slowMult, 0.12, 0.58);
        if ((t.facing === 1 && t.x > 1.16) || (t.facing === -1 && t.x < -0.16)) {
          this.targets.splice(i, 1);
          continue;
        }
      } else {
        t.x += (t.vx + wind * 0.5) * dt * slowMult;
        if (t.behavior === 'splitter') {
          t.y += t.vy * dt * slowMult;
          if (t.y >= (turret.y - 20) / this.height) {
            this.damageBastion(1, clamp(t.x * this.width, 40, this.width - 40), turret.y - 14);
            this.targets.splice(i, 1);
            if (this.phase !== 'PLAYING') return;
            continue;
          }
        } else {
          t.y = t.baseY + Math.sin(t.age * t.sineFreq) * t.sineAmp;
        }

        if (t.behavior === 'golden' && Math.random() < 0.35) {
          this.spawnParticles(t.x * this.width, t.y * this.height, '#FEF08A', 1, 35, 'spark');
        }

        if ((t.facing === 1 && t.x > 1.16) || (t.facing === -1 && t.x < -0.16) || t.y > 0.85) {
          if (t.behavior === 'bomber' && t.hasPayload) {
            this.damageBastion(1, turret.x, turret.y - 16);
            if (this.phase !== 'PLAYING') return;
          }
          this.targets.splice(i, 1);
          continue;
        }
      }
    }

    // Update FX
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= rawDt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      this.blasts[i].life -= rawDt;
      if (this.blasts[i].life <= 0) this.blasts.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= rawDt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * rawDt;
      p.x += p.vx * rawDt;
      p.y += p.vy * rawDt;
      p.rot += p.vrot * rawDt;
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= rawDt;
      c.y -= 34 * rawDt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    // Check Non-Boss Stage Completion or Quota Failure
    if (!this.currentStage.isBossStage && this.nextBeatIdx >= this.currentStage.beats.length) {
      const quota = this.currentStage.quotaTargets ?? 0;
      const activeHostiles = this.targets.filter((t) => t.behavior !== 'civilian').length;
      const activeThreats = activeHostiles + this.enemyProjectiles.length;

      if (quota > 0 && this.targetsDown >= quota && (activeThreats === 0 || this.stageElapsed >= this.currentStage.durationSec)) {
        this.completeCurrentStage();
        return;
      }

      if (activeThreats === 0 || this.stageElapsed >= this.currentStage.durationSec + 2.5) {
        if (quota === 0 || this.targetsDown >= quota) {
          this.completeCurrentStage();
        } else {
          this.failStage('quota');
        }
        return;
      }
    }

    this.updateShake(rawDt);
    this.emitHud(false);
  }

  private failStage(reason: 'shields' | 'quota') {
    if (this.phase !== 'PLAYING') return;
    this.pointerHeld = false;
    this.failReason = reason;
    if (!this.reviveUsed) {
      this.phase = 'REVIVE_OFFER';
    } else {
      this.phase = 'GAME_OVER';
      soundEngine.playGameOver();
    }
    this.emitHud(true);
  }

  private completeCurrentStage() {
    if (this.phase !== 'PLAYING') return;
    this.pointerHeld = false;

    const accuracy =
      this.shotsFired > 0 ? Math.min(1, this.shotsHit / this.shotsFired) : 0.6;
    let stars = 1;
    if (this.hp >= 3) stars = 2;
    if (this.hp >= 4 && (this.currentStage.isBossStage || accuracy >= 0.58)) stars = 3;

    let rank: RankGrade = 'B';
    if (stars === 3 && accuracy >= 0.72 && this.maxStreak >= 6) rank = 'S+';
    else if (stars === 3) rank = 'S';
    else if (stars === 2) rank = 'A';
    else if (accuracy < 0.38) rank = 'C';

    const bonusSnap = this.bonusTracker.snapshot();
    const coins =
      this.currentStage.baseCoins +
      stars * 25 +
      this.chainBlasts * 15 +
      bonusSnap.bonusCoins;
    this.earnedStars = stars;
    this.earnedRank = rank;
    this.earnedCoins = coins;
    this.phase = 'STAGE_CLEAR';

    soundEngine.playWaveClear();
    this.onStageComplete({
      worldId: this.world.id,
      stageId: this.currentStage.id,
      stars,
      score: this.score,
      rank,
      coins,
    });
    this.emitHud(true);
  }

  private damageBastion(amt: number, hitX: number, hitY: number) {
    this.hp = Math.max(0, this.hp - amt);
    this.towerFlash = 1;
    this.streak = 0;
    this.addShake(11);
    soundEngine.playPlayerHurt();
    this.spawnParticles(hitX, hitY, '#F87171', 14, 170, 'shard');
    this.addCallout(hitX, hitY - 24, 'BASTION HIT! -1 HP', '#FCA5A5', 1.15);

    if (this.hp <= 0) {
      this.failStage('shields');
      return;
    }
    this.emitHud(true);
  }

  private updateShake(dt: number) {
    if (this.shakeMag > 0.05) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag *= Math.pow(0.0015, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private addShake(mag: number) {
    this.shakeMag = Math.min(14, Math.max(this.shakeMag, mag));
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    kind: TurretParticle['kind']
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const maxLife = kind === 'feather' ? 0.65 + Math.random() * 0.45 : 0.28 + Math.random() * 0.24;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === 'feather' ? 35 : 0),
        size: kind === 'smoke' ? 5 + Math.random() * 4 : 2.5 + Math.random() * 2.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: maxLife,
        maxLife,
        gravity: kind === 'feather' ? 95 : kind === 'smoke' ? -30 : 280,
        kind,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string, scale = 1) {
    this.callouts.push({
      x: clamp(x, 76, this.width - 76),
      y: clamp(y, 68, this.height - 92),
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private emitHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 80) return;
    this.lastHudEmit = now;

    let bossHpRatio = 0;
    if (this.boss) {
      const totalMax = this.boss.parts.reduce((acc, p) => acc + p.maxHp, 0);
      const totalCurr = this.boss.parts.reduce((acc, p) => acc + p.hp, 0);
      bossHpRatio = totalMax > 0 ? clamp(totalCurr / totalMax, 0, 1) : 0;
    }

    const quota = this.currentStage.quotaTargets ?? 0;
    const stageProgress = this.currentStage.isBossStage
      ? 1 - bossHpRatio
      : quota > 0
        ? clamp(this.targetsDown / quota, 0, 1)
        : clamp(this.stageElapsed / this.currentStage.durationSec, 0, 1);

    this.onHudUpdate({
      worldId: this.world.id,
      worldTitle: this.world.title,
      phase: this.phase,
      stageId: this.currentStage.id,
      stageName: this.currentStage.name,
      stageSubtitle: this.currentStage.subtitle,
      stageProgress,
      quotaTargets: quota,
      isBossStage: Boolean(this.currentStage.isBossStage),
      bossName: this.boss?.blueprint.name ?? null,
      bossHpRatio,
      bossEnraged: Boolean(this.boss?.enraged),
      score: this.score,
      hp: this.hp,
      maxHp: this.maxHp,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      ammoReloadProgress: clamp(this.ammoReloadProgress, 0, 1),
      streak: this.streak,
      maxStreak: this.maxStreak,
      fever: Math.round(this.fever),
      feverActive: this.feverActive,
      activeWeapon: this.activeWeapon,
      weaponRemaining: Math.max(0, this.weaponTimer),
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      chainBlasts: this.chainBlasts,
      targetsDown: this.targetsDown,
      bonusMode: this.bonusTracker.snapshot(),
      reviveAvailable: !this.reviveUsed,
      failReason: this.failReason,
      stageBanner: this.stageBanner,
      stageBannerSub: this.stageBannerSub,
      earnedStars: this.earnedStars,
      earnedRank: this.earnedRank,
      earnedCoins: this.earnedCoins,
      doubleCoinsClaimed: this.doubleCoinsClaimed,
      hasNextStage: this.currentStage.id < this.world.stages.length,
    });
  }

  private render() {
    const bonusSnap = this.bonusTracker.snapshot();
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    renderTurretFrame(this.ctx, this.width, this.height, {
      world: this.world,
      paletteTint: this.currentStage.dynamics?.paletteTint,
      targets: this.targets,
      enemyProjectiles: this.enemyProjectiles,
      hazards: this.hazards,
      boss: this.boss,
      shells: this.shells,
      beams: this.beams,
      crates: this.crates,
      blasts: this.blasts,
      particles: this.particles,
      callouts: this.callouts,
      skyProps: this.skyProps,
      turretAngle: this.turretAngle,
      aimSightActive: this.phase === 'PLAYING' && this.pointerHeld,
      recoilLeft: this.recoilLeft,
      recoilRight: this.recoilRight,
      muzzleFlash: this.muzzleFlash,
      muzzleSide: this.muzzleSide,
      parallaxX: this.parallaxX,
      ammo: this.ammo,
      maxAmmo: this.maxAmmo,
      ammoReloadProgress: this.ammoReloadProgress,
      feverActive: this.feverActive,
      bonusActive: bonusSnap.active,
      bonusCelebrationPulse: bonusSnap.celebrationPulse,
      bonusOriginX: this.bonusOriginX,
      bonusOriginY: this.bonusOriginY,
      activeWeapon: this.activeWeapon,
      towerFlash: this.towerFlash,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      time: this.time,
    });
    this.ctx.restore();
  }
}
