import { elementAudio } from './ElementAudio';
import {
  CAMPAIGN_STAGES,
  generateDailyStage,
  generateEndlessStage,
  getTodayKey,
  loadElementProfile,
  saveElementProfile,
} from './stages';
import {
  AimPreview,
  BlockMaterial,
  BlockRuntime,
  ChainStepEvent,
  ChainStepKind,
  ElementHudSnapshot,
  ElementMode,
  ElementPhase,
  ElementRenderSnapshot,
  ElementSaveProfile,
  ElementStageSpec,
  FloatingCalloutFx,
  GROUND_Y,
  MagnetTetherFx,
  MAX_PULL,
  ORB_SPECS,
  OrbElement,
  ParticleFx,
  ProjectileRuntime,
  ShockwaveFx,
  SLING_X,
  SLING_Y,
  WORLD_H,
  WORLD_W,
} from './types';

const GRAVITY = 880;
const FIXED_DT = 1 / 120;
const LAUNCH_SPEED_SCALE = 8.45;
const FEVER_DURATION = 7.5;
const FEVER_CHAIN_GOAL = 3;

const MATERIAL_STATS: Record<
  BlockMaterial,
  { hp: number; mass: number; points: number; friction: number; restitution: number }
> = {
  wood: { hp: 66, mass: 1.35, points: 140, friction: 0.55, restitution: 0.14 },
  glass: { hp: 38, mass: 0.85, points: 170, friction: 0.35, restitution: 0.1 },
  ice: { hp: 50, mass: 1.0, points: 160, friction: 0.18, restitution: 0.12 },
  metal: { hp: 175, mass: 2.9, points: 240, friction: 0.48, restitution: 0.18 },
  tnt: { hp: 28, mass: 1.15, points: 260, friction: 0.52, restitution: 0.14 },
  stone: { hp: 145, mass: 3.4, points: 220, friction: 0.62, restitution: 0.1 },
  target: { hp: 36, mass: 1.05, points: 600, friction: 0.45, restitution: 0.22 },
};

const CHAIN_META: Record<ChainStepKind, { label: string; accent: string }> = {
  FIRE_IGNITE: { label: 'Fire Ignites Wood', accent: '#ff7b29' },
  WOOD_BURN: { label: 'Timber Collapse', accent: '#f97316' },
  ICE_SHATTER: { label: 'Cryo Shatters Glass', accent: '#38bdf8' },
  MAGNET_IMPLODE: { label: 'Magnet Implodes Steel', accent: '#c084fc' },
  THERMAL_SHOCK: { label: 'Thermal Shock!', accent: '#38bdf8' },
  TNT_BLAST: { label: 'TNT Detonation', accent: '#f43f5e' },
  FALLING_STONE: { label: 'Falling Stone', accent: '#94a3b8' },
  COLLAPSE_CRUSH: { label: 'Tower Crush', accent: '#fbbf24' },
  CORE_SMASH: { label: 'Core Shattered', accent: '#facc15' },
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class ElementEngine {
  private mode: ElementMode = 'campaign';
  private phase: ElementPhase = 'aiming';
  private stage: ElementStageSpec = CAMPAIGN_STAGES[0];
  private stageIndex = 0;
  private endlessWave = 1;
  private profile: ElementSaveProfile = loadElementProfile();

  private selectedElement: OrbElement = 'fire';
  private ammoLeft = 4;
  private ammoTotal = 4;
  private score = 0;
  private initialBlockCount = 0;
  private coresTotal = 0;

  private blocks: BlockRuntime[] = [];
  private projectiles: ProjectileRuntime[] = [];
  private particles: ParticleFx[] = [];
  private shockwaves: ShockwaveFx[] = [];
  private tethers: MagnetTetherFx[] = [];
  private callouts: FloatingCalloutFx[] = [];

  private nextBlockId = 1;
  private nextProjId = 1;
  private nextCalloutId = 1;
  private currentShotId = 0;

  private chainSteps: ChainStepEvent[] = [];
  private chainStepKinds = new Set<ChainStepKind>();
  private maxChainThisStage = 0;
  private feverActive = false;
  private feverTimeLeft = 0;
  private feverTriggers = 0;
  private feverUnlockedForShot = false;
  private rapidFireCooldown = 0;

  // Aiming state
  private dragging = false;
  private pullX = SLING_X - 78;
  private pullY = SLING_Y + 34;
  private keyboardAngle = -0.58; // radians (up-right)
  private keyboardPower = 0.78;
  private aimPreview: AimPreview = {
    active: false,
    pullX: SLING_X,
    pullY: SLING_Y,
    power: 0,
    points: [],
  };

  // Settling & end timers
  private settleTimer = 0;
  private time = 0;
  private accumulator = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashAlpha = 0;
  private flashColor = '#ffffff';
  private outcomeBanner = '';
  private slowMoTimer = 0;

  private onHudChange?: (hud: ElementHudSnapshot) => void;
  private hudEmitAccum = 0;

  constructor(onHudChange?: (hud: ElementHudSnapshot) => void) {
    this.onHudChange = onHudChange;
    this.loadCampaignStage(0);
  }

  public getProfile(): ElementSaveProfile {
    return { ...this.profile };
  }

  public setOnHudChange(cb: (hud: ElementHudSnapshot) => void): void {
    this.onHudChange = cb;
    this.emitHud();
  }

  public loadCampaignStage(index: number): void {
    const safeIdx = clamp(index, 0, CAMPAIGN_STAGES.length - 1);
    this.mode = 'campaign';
    this.stageIndex = safeIdx;
    this.loadStage(CAMPAIGN_STAGES[safeIdx]);
  }

  public loadDailyStage(): void {
    this.mode = 'daily';
    this.stageIndex = 0;
    this.loadStage(generateDailyStage());
  }

  public loadEndlessWave(wave = 1): void {
    this.mode = 'endless';
    this.endlessWave = Math.max(1, wave);
    this.stageIndex = this.endlessWave - 1;
    this.loadStage(generateEndlessStage(this.endlessWave));
  }

  public restartStage(): void {
    if (this.mode === 'campaign') {
      this.loadCampaignStage(this.stageIndex);
    } else if (this.mode === 'daily') {
      this.loadDailyStage();
    } else {
      this.loadEndlessWave(this.endlessWave);
    }
  }

  public nextStage(): void {
    if (this.mode === 'campaign') {
      if (this.stageIndex + 1 < CAMPAIGN_STAGES.length) {
        this.loadCampaignStage(this.stageIndex + 1);
      } else {
        this.loadCampaignStage(0);
      }
    } else if (this.mode === 'endless') {
      this.loadEndlessWave(this.endlessWave + 1);
    } else {
      this.loadDailyStage();
    }
  }

  private loadStage(spec: ElementStageSpec): void {
    this.stage = spec;
    this.phase = 'aiming';
    this.ammoTotal = spec.ammo;
    this.ammoLeft = spec.ammo;
    this.selectedElement = spec.recommendedOrder[0] ?? 'fire';
    this.score = 0;
    this.blocks = [];
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.tethers = [];
    this.callouts = [];
    this.nextBlockId = 1;
    this.nextProjId = 1;
    this.currentShotId = 0;
    this.chainSteps = [];
    this.chainStepKinds.clear();
    this.maxChainThisStage = 0;
    this.feverActive = false;
    this.feverTimeLeft = 0;
    this.feverTriggers = 0;
    this.feverUnlockedForShot = false;
    this.rapidFireCooldown = 0;
    this.settleTimer = 0;
    this.dragging = false;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.outcomeBanner = '';

    for (const bp of spec.blocks) {
      const stats = MATERIAL_STATS[bp.material];
      this.blocks.push({
        id: this.nextBlockId++,
        x: bp.x,
        y: bp.y,
        w: bp.w,
        h: bp.h,
        vx: 0,
        vy: 0,
        angle: bp.angle ?? 0,
        angVel: 0,
        material: bp.material,
        hp: stats.hp,
        maxHp: stats.hp,
        mass: stats.mass,
        awake: false,
        destroyed: false,
        burning: false,
        burnTimer: 0,
        burnSpreadCooldown: 0.35,
        heatedTimer: 0,
        frozen: false,
        freezeTimer: 0,
        magnetized: 0,
        fuseTimer: 0,
        hitFlash: 0,
        initialY: bp.y,
        fellDistance: 0,
        causedByShotId: 0,
      });
    }

    this.initialBlockCount = this.blocks.length;
    this.coresTotal = this.blocks.filter((b) => b.material === 'target').length;
    this.updateAimFromKeyboard(false);
    this.emitHud();
  }

  public selectElement(element: OrbElement): void {
    if (this.selectedElement === element) return;
    this.selectedElement = element;
    const idx = element === 'fire' ? 0 : element === 'ice' ? 1 : 2;
    elementAudio.playSelectElement(idx);
    this.emitHud();
  }

  public toggleMute(): boolean {
    const muted = elementAudio.toggleMute();
    this.emitHud();
    return muted;
  }

  public canAimNow(): boolean {
    if (this.phase === 'victory' || this.phase === 'defeat') return false;
    if (this.feverActive) {
      return this.rapidFireCooldown <= 0;
    }
    return this.phase === 'aiming' && this.ammoLeft > 0;
  }

  // ---- Pointer Slingshot Controls ----

  public beginDrag(worldX: number, worldY: number): void {
    // Tapping while an orb is flying triggers its mid-air burst (Fire Airburst, Ice Flash-Freeze, Magnet Singularity)!
    if (!this.feverActive && this.triggerMidairAbility()) {
      return;
    }
    if (!this.canAimNow()) return;

    // Allow dragging anywhere on the left half or near the slingshot
    if (worldX > 660 && !this.feverActive) return;

    this.dragging = true;
    this.updateDrag(worldX, worldY);
  }

  public updateDrag(worldX: number, worldY: number): void {
    if (!this.dragging) return;
    let dx = worldX - SLING_X;
    let dy = worldY - SLING_Y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL) {
      dx = (dx / dist) * MAX_PULL;
      dy = (dy / dist) * MAX_PULL;
    }
    // Keep pull mostly behind/below or around sling without going into ground
    this.pullX = SLING_X + dx;
    this.pullY = Math.min(GROUND_Y - 22, SLING_Y + dy);

    const launchVx = (SLING_X - this.pullX) * LAUNCH_SPEED_SCALE;
    const launchVy = (SLING_Y - this.pullY) * LAUNCH_SPEED_SCALE;
    const power = clamp(Math.hypot(SLING_X - this.pullX, SLING_Y - this.pullY) / MAX_PULL, 0, 1);

    this.aimPreview = {
      active: power > 0.08,
      pullX: this.pullX,
      pullY: this.pullY,
      power,
      points: this.computeTrajectory(SLING_X, SLING_Y, launchVx, launchVy),
    };
  }

  public releaseDrag(): void {
    if (!this.dragging) return;
    this.dragging = false;

    const dx = SLING_X - this.pullX;
    const dy = SLING_Y - this.pullY;
    const pullDist = Math.hypot(dx, dy);
    this.aimPreview.active = false;

    if (pullDist < 16) return;

    const vx = dx * LAUNCH_SPEED_SCALE;
    const vy = dy * LAUNCH_SPEED_SCALE;
    this.fireOrb(vx, vy);
  }

  public cancelDrag(): void {
    this.dragging = false;
    this.aimPreview.active = false;
  }

  // ---- Keyboard / Gamepad Controls ----

  public adjustAim(dAngle: number, dPower: number): void {
    if (!this.canAimNow()) return;
    this.keyboardAngle = clamp(this.keyboardAngle + dAngle, -1.28, -0.05);
    this.keyboardPower = clamp(this.keyboardPower + dPower, 0.25, 1.0);
    this.updateAimFromKeyboard(true);
  }

  private updateAimFromKeyboard(showPreview: boolean): void {
    const pullDist = this.keyboardPower * MAX_PULL;
    const px = SLING_X - Math.cos(this.keyboardAngle) * pullDist;
    const py = SLING_Y - Math.sin(this.keyboardAngle) * pullDist;
    this.pullX = px;
    this.pullY = Math.min(GROUND_Y - 22, py);
    const vx = (SLING_X - this.pullX) * LAUNCH_SPEED_SCALE;
    const vy = (SLING_Y - this.pullY) * LAUNCH_SPEED_SCALE;
    this.aimPreview = {
      active: showPreview && this.canAimNow(),
      pullX: this.pullX,
      pullY: this.pullY,
      power: this.keyboardPower,
      points: showPreview ? this.computeTrajectory(SLING_X, SLING_Y, vx, vy) : [],
    };
  }

  public fireFromKeyboardOrTrigger(): void {
    if (this.triggerMidairAbility()) return;
    if (!this.canAimNow()) return;
    this.updateAimFromKeyboard(false);
    const vx = (SLING_X - this.pullX) * LAUNCH_SPEED_SCALE;
    const vy = (SLING_Y - this.pullY) * LAUNCH_SPEED_SCALE;
    this.fireOrb(vx, vy);
  }

  /** Mid-air tap ability for ALL 3 orbs: Fire Airburst, Ice Flash-Freeze, or Magnet Singularity */
  public triggerMidairAbility(): boolean {
    for (const p of this.projectiles) {
      if (p.active && !p.triggered && p.age > 0.14) {
        if (p.element === 'magnet') {
          this.activateMagnetSingularity(p);
        } else if (p.element === 'fire') {
          this.triggerOrbPayload(p, null, true);
          p.active = false;
        } else {
          this.triggerOrbPayload(p, null, true);
          p.active = false;
        }
        this.emitHud();
        return true;
      }
    }
    return false;
  }

  public triggerMidairMagnet(): boolean {
    return this.triggerMidairAbility();
  }

  public skipSettling(): void {
    if (this.phase !== 'active') return;
    // Settle projectiles quickly if player wants next shot
    for (const p of this.projectiles) {
      if (!p.magnetActive) p.active = false;
    }
    this.settleTimer = 1.1;
  }

  private computeTrajectory(
    x0: number,
    y0: number,
    vx: number,
    vy: number
  ): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [];
    const dt = 0.048;
    for (let i = 1; i <= 20; i++) {
      const t = i * dt;
      const x = x0 + vx * t;
      const y = y0 + vy * t + 0.5 * GRAVITY * t * t;
      if (y > GROUND_Y || x > WORLD_W + 20 || x < 0) break;
      pts.push({ x, y });
    }
    return pts;
  }

  private fireOrb(vx: number, vy: number): void {
    if (!this.canAimNow()) return;

    const isFeverShot = this.feverActive;
    if (!isFeverShot) {
      this.ammoLeft = Math.max(0, this.ammoLeft - 1);
      // Fresh chain tracker on each normal shot
      this.currentShotId++;
      this.chainSteps = [];
      this.chainStepKinds.clear();
      this.feverUnlockedForShot = false;
    } else {
      this.rapidFireCooldown = 0.22;
    }

    const spec = ORB_SPECS[this.selectedElement];
    const proj: ProjectileRuntime = {
      id: this.nextProjId++,
      shotId: this.currentShotId,
      element: this.selectedElement,
      x: SLING_X,
      y: SLING_Y,
      vx,
      vy,
      radius: spec.radius,
      mass: spec.mass * (isFeverShot ? 1.25 : 1),
      age: 0,
      active: true,
      triggered: false,
      magnetActive: false,
      magnetTimer: 0,
      magnetMaxTime: isFeverShot ? 1.45 : 1.25,
      trail: [{ x: SLING_X, y: SLING_Y }],
      feverShot: isFeverShot,
    };

    this.projectiles.push(proj);
    this.phase = 'active';
    this.settleTimer = 0;

    elementAudio.playLaunch(this.selectedElement, isFeverShot);
    this.spawnBurst(SLING_X, SLING_Y, spec.color, 10, 'spark');
    this.emitHud();
  }

  // ---- Main Loop ----

  public update(dtSec: number): void {
    const clamped = Math.min(dtSec, 0.05);
    let effectiveDt = clamped;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - clamped);
      effectiveDt = clamped * 0.28;
    }
    this.time += effectiveDt;
    this.accumulator += effectiveDt;

    while (this.accumulator >= FIXED_DT) {
      this.fixedStep(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.hudEmitAccum += clamped;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private fixedStep(dt: number): void {
    // Fever timer
    if (this.feverActive) {
      this.feverTimeLeft = Math.max(0, this.feverTimeLeft - dt);
      if (this.feverTimeLeft <= 0) {
        this.feverActive = false;
        this.emitHud();
      }
    }
    if (this.rapidFireCooldown > 0) {
      this.rapidFireCooldown = Math.max(0, this.rapidFireCooldown - dt);
    }

    // Screen shake & flash decay
    if (this.shakeMag > 0.1) {
      this.shakeMag *= Math.pow(0.015, dt);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
    }

    // Clear tethers for this frame
    this.tethers.length = 0;

    // 1. Update Projectiles
    this.stepProjectiles(dt);

    // 2. Update Elemental Status Effects (fire spread, TNT fuses, frost)
    this.stepElementalStatuses(dt);

    // 3. Support Wakeup & Tower Block Physics
    this.checkUnsupportedBlocks();
    this.stepBlocks(dt);

    // 4. Visual FX
    this.stepFx(dt);

    // 5. Phase / Win / Loss evaluation
    if (this.phase === 'active') {
      this.evaluateRoundProgress(dt);
    }
  }

  private stepProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.age += dt;

      if (p.magnetActive) {
        p.magnetTimer -= dt;
        // Hover with gentle deceleration while pulling steel girders inward
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        p.x += p.vx * dt;
        p.y = Math.min(GROUND_Y - p.radius - 4, p.y + p.vy * dt);

        this.applyMagnetPull(p, dt);

        if (p.magnetTimer <= 0) {
          // Final implosion pop
          this.shockwaves.push({
            x: p.x,
            y: p.y,
            radius: 18,
            maxRadius: 120,
            color: '#22d3ee',
            alpha: 0.75,
            lineWidth: 4,
            kind: 'magnet',
          });
          this.spawnBurst(p.x, p.y, '#c084fc', 16, 'spark');
          p.active = false;
        }
        continue;
      }

      // Normal flight
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Trail sampling
      const last = p.trail[p.trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 9) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 26) p.trail.shift();
      }

      // Ambient trail sparks
      if (Math.random() < 0.45) {
        const spec = ORB_SPECS[p.element];
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 10,
          y: p.y + (Math.random() - 0.5) * 10,
          vx: -p.vx * 0.08 + (Math.random() - 0.5) * 45,
          vy: -p.vy * 0.08 + (Math.random() - 0.5) * 45,
          size: p.element === 'fire' ? 5 : 4,
          angle: Math.random() * Math.PI * 2,
          angVel: (Math.random() - 0.5) * 6,
          color: Math.random() > 0.5 ? spec.color : spec.glow,
          alpha: 0.85,
          life: 0.28,
          maxLife: 0.28,
          shape: p.element === 'fire' ? 'ember' : p.element === 'ice' ? 'frost' : 'spark',
          gravityScale: p.element === 'fire' ? -0.2 : 0.1,
        });
      }

      // Ground bounce
      if (p.y + p.radius >= GROUND_Y) {
        p.y = GROUND_Y - p.radius;
        if (!p.triggered) {
          this.triggerOrbPayload(p, null);
        }
        p.vy = -p.vy * 0.42;
        p.vx *= 0.78;
        if (Math.abs(p.vy) < 60 && Math.abs(p.vx) < 65) {
          p.active = false;
        }
      }

      // Out of bounds
      if (p.x > WORLD_W + 90 || p.x < -90 || p.age > 5.5) {
        p.active = false;
        continue;
      }

      // Block collisions
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        if (this.circleHitsBlock(p.x, p.y, p.radius, b)) {
          this.resolveProjectileBlockHit(p, b);
          if (!p.active || p.magnetActive) break;
        }
      }
    }

    // Prune inactive projectiles
    if (this.projectiles.length > 16) {
      this.projectiles = this.projectiles.filter((p) => p.active);
    }
  }

  private circleHitsBlock(cx: number, cy: number, r: number, b: BlockRuntime): boolean {
    // Transform circle center into block local frame
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const dx = cx - b.x;
    const dy = cy - b.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    const closestX = clamp(lx, -hw, hw);
    const closestY = clamp(ly, -hh, hh);
    const distX = lx - closestX;
    const distY = ly - closestY;
    return distX * distX + distY * distY <= r * r;
  }

  private resolveProjectileBlockHit(p: ProjectileRuntime, b: BlockRuntime): void {
    const speed = Math.hypot(p.vx, p.vy);
    // Weak-spot material affinity makes picking the right orb genuinely tactical!
    let affinity = 1.0;
    if (p.element === 'fire' && (b.material === 'metal' || b.material === 'stone')) {
      affinity = 0.42;
    } else if (p.element === 'ice' && (b.material === 'wood' || b.material === 'metal')) {
      affinity = 0.48;
    } else if (p.element === 'magnet' && b.material === 'wood') {
      affinity = 0.65;
    }
    const impactDamage = (speed * 0.055 + 20) * p.mass * affinity;
    this.wakeBlock(b, p.shotId);

    // Push block along projectile velocity
    const pushScale = (p.mass / (b.mass + p.mass)) * (affinity < 0.6 ? 0.48 : 0.76);
    b.vx += p.vx * pushScale;
    b.vy += p.vy * pushScale * 0.65;
    b.angVel += ((p.y - b.y) * p.vx - (p.x - b.x) * p.vy) * 0.0001;

    elementAudio.playImpact(b.material, clamp(speed / 700, 0.2, 1));
    this.damageBlock(b, impactDamage, p.shotId, 'direct');

    // Trigger elemental twist on first contact!
    if (!p.triggered) {
      this.triggerOrbPayload(p, b, false);
    }

    // If magnet activated, it anchors right here
    if (p.magnetActive) return;

    // Deflect orb slightly (Fire & Ice plow partially through weak shattered blocks)
    if (b.destroyed) {
      p.vx *= 0.74;
      p.vy *= 0.78;
    } else {
      const nx = p.x - b.x;
      const ny = p.y - b.y;
      const len = Math.hypot(nx, ny) || 1;
      const ux = nx / len;
      const uy = ny / len;
      const dot = p.vx * ux + p.vy * uy;
      if (dot < 0) {
        p.vx -= 1.45 * dot * ux;
        p.vy -= 1.45 * dot * uy;
      }
      p.vx *= 0.65;
      p.vy *= 0.65;
      p.x += ux * 6;
      p.y += uy * 6;
    }
  }

  private triggerOrbPayload(
    p: ProjectileRuntime,
    hitBlock: BlockRuntime | null,
    isMidairBurst = false
  ): void {
    p.triggered = true;
    const feverBoost = p.feverShot ? 1.25 : 1.0;

    if (p.element === 'fire') {
      const radius = (isMidairBurst ? 172 : 134) * feverBoost;
      elementAudio.playFireIgnite();
      this.addShake(isMidairBurst ? 9 : 7);
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 14,
        maxRadius: radius,
        color: '#ff7b29',
        alpha: 0.92,
        lineWidth: 5,
        kind: 'fire',
      });
      this.spawnBurst(p.x, p.y, '#ff6b1a', isMidairBurst ? 30 : 22, 'ember');
      this.spawnBurst(p.x, p.y, '#fbbf24', 14, 'spark');
      if (isMidairBurst) {
        this.spawnCallout(p.x, p.y - 26, 'AIRBURST EMBER!', 'WIDE IGNITION', '#ff7b29', 0.95);
      }

      let ignitedWood = false;
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        // Mid-air Fire Airburst also rains embers downward onto structures directly beneath!
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.hypot(dx, dy);
        const inRainCone = isMidairBurst && dy > 0 && dy < 245 && Math.abs(dx) < 120;
        if (dist <= radius + Math.max(b.w, b.h) * 0.45 || inRainCone) {
          this.wakeBlock(b, p.shotId);
          if (b.material === 'wood') {
            this.igniteWood(b, p.shotId);
            this.damageBlock(b, 26, p.shotId, 'fire');
            ignitedWood = true;
          } else if (b.material === 'tnt') {
            this.armTnt(b, p.shotId, 0.18);
          } else if (b.material === 'ice') {
            this.damageBlock(b, 58, p.shotId, 'fire');
          } else if (b.material === 'stone') {
            // Fire + Frozen Stone = THERMAL SHOCK!
            if (b.frozen) {
              this.triggerThermalShock(b, p.shotId);
            } else {
              b.heatedTimer = 6.5;
            }
          } else if (b.material === 'target') {
            this.damageBlock(b, 30, p.shotId, 'fire');
          }
        }
      }
      if (ignitedWood || hitBlock?.material === 'wood') {
        this.registerChainStep('FIRE_IGNITE', p.x, p.y - 24);
      }
    } else if (p.element === 'ice') {
      const radius = (isMidairBurst ? 205 : 175) * feverBoost;
      elementAudio.playIceShatter();
      this.addShake(isMidairBurst ? 10 : 8);
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 16,
        maxRadius: radius,
        color: '#38bdf8',
        alpha: 0.95,
        lineWidth: 5,
        kind: 'ice',
      });
      this.spawnBurst(p.x, p.y, '#7dd3fc', isMidairBurst ? 32 : 26, 'frost');
      if (isMidairBurst) {
        this.spawnCallout(p.x, p.y - 26, 'FLASH-FREEZE!', 'CANOPY SHATTER', '#38bdf8', 0.95);
      }

      const shatteredGlass: BlockRuntime[] = [];
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        const dist = Math.hypot(b.x - p.x, b.y - p.y);
        if (dist <= radius + Math.max(b.w, b.h) * 0.45) {
          this.wakeBlock(b, p.shotId);
          if (b.material === 'stone' && b.heatedTimer > 0) {
            // Ice + Superheated Stone = THERMAL SHOCK!
            this.triggerThermalShock(b, p.shotId);
            continue;
          }
          b.frozen = true;
          b.freezeTimer = 6.0;
          if (b.material === 'glass') {
            shatteredGlass.push(b);
            this.damageBlock(b, 999, p.shotId, 'ice');
          } else if (b.material === 'ice') {
            this.damageBlock(b, 85, p.shotId, 'ice');
          } else if (b.material === 'target') {
            this.damageBlock(b, 32, p.shotId, 'ice');
          }
        }
      }

      // Cascade shatter to touching glass blocks outside primary ring!
      if (shatteredGlass.length > 0) {
        for (const sg of shatteredGlass) {
          for (const other of this.blocks) {
            if (other.destroyed || other.material !== 'glass') continue;
            const d = Math.hypot(other.x - sg.x, other.y - sg.y);
            if (d < Math.max(sg.w, sg.h) + Math.max(other.w, other.h) + 22) {
              other.frozen = true;
              this.damageBlock(other, 999, p.shotId, 'ice');
            }
          }
        }
        this.registerChainStep('ICE_SHATTER', p.x, p.y - 24);
      }
    } else if (p.element === 'magnet') {
      this.activateMagnetSingularity(p);
    }
  }

  private triggerThermalShock(b: BlockRuntime, shotId: number): void {
    b.heatedTimer = 0;
    b.frozen = false;
    elementAudio.playIceShatter();
    this.addShake(11);
    this.slowMoTimer = Math.max(this.slowMoTimer, 0.08);
    this.shockwaves.push(
      {
        x: b.x,
        y: b.y,
        radius: 12,
        maxRadius: 115,
        color: '#38bdf8',
        alpha: 0.95,
        lineWidth: 5,
        kind: 'ice',
      },
      {
        x: b.x,
        y: b.y,
        radius: 8,
        maxRadius: 85,
        color: '#ff7b29',
        alpha: 0.9,
        lineWidth: 4,
        kind: 'fire',
      }
    );
    this.spawnBurst(b.x, b.y, '#7dd3fc', 14, 'frost');
    this.spawnBurst(b.x, b.y, '#ff7b29', 14, 'ember');
    this.spawnCallout(b.x, b.y - 28, 'THERMAL SHOCK!', 'STONE SHATTERED', '#38bdf8', 1.1);
    this.registerChainStep('THERMAL_SHOCK', b.x, b.y - 24);
    this.damageBlock(b, 180, shotId, 'ice');
  }

  private activateMagnetSingularity(p: ProjectileRuntime): void {
    p.triggered = true;
    p.magnetActive = true;
    p.magnetTimer = p.magnetMaxTime;
    p.vx *= 0.12;
    p.vy *= 0.12;

    elementAudio.playMagnetPulse();
    this.addShake(9);
    this.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: 270 * (p.feverShot ? 1.2 : 1),
      color: '#a855f7',
      alpha: 0.9,
      lineWidth: 5,
      kind: 'magnet',
    });

    // Check if any metal girders are within magnetic range to register step
    const radius = 295 * (p.feverShot ? 1.25 : 1);
    let pulledMetal = false;
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      if (b.material === 'metal' && Math.hypot(b.x - p.x, b.y - p.y) <= radius) {
        this.wakeBlock(b, p.shotId);
        pulledMetal = true;
      }
    }
    if (pulledMetal) {
      this.registerChainStep('MAGNET_IMPLODE', p.x, p.y - 26);
    }
  }

  private applyMagnetPull(p: ProjectileRuntime, dt: number): void {
    const radius = 300 * (p.feverShot ? 1.25 : 1);
    const pullStrength = 1750 * (p.feverShot ? 1.2 : 1);

    // Wake blocks near the singularity
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;

      if (b.material === 'metal') {
        this.wakeBlock(b, p.shotId);
        b.magnetized = 0.25;
        const ux = dx / (dist || 1);
        const uy = dy / (dist || 1);
        const falloff = clamp(1 - dist / radius, 0.25, 1.0);
        // Violent inward implosion force on steel girders
        b.vx += ux * pullStrength * falloff * dt;
        b.vy += uy * pullStrength * falloff * dt;
        // Torque twists vertical girders inward so upper floors collapse!
        b.angVel += (ux * (b.h > b.w ? 2.4 : 0.8)) * falloff * dt;

        this.tethers.push({
          fromX: p.x,
          fromY: p.y,
          toX: b.x,
          toY: b.y,
          intensity: falloff,
        });

        // Imploding steel slamming into center damages itself slightly & triggers TNT nearby
        if (dist < 64) {
          this.damageBlock(b, 55 * dt, p.shotId, 'magnet');
        }
      } else if (dist < 130 && (b.material === 'tnt' || b.material === 'target')) {
        this.wakeBlock(b, p.shotId);
      }
    }

    // Periodic ambient magnet ring
    if (Math.random() < 0.08) {
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 165,
        maxRadius: 22,
        color: '#c084fc',
        alpha: 0.45,
        lineWidth: 2.5,
        kind: 'magnet',
      });
    }
  }

  private igniteWood(b: BlockRuntime, shotId: number): void {
    if (b.material !== 'wood' || b.destroyed) return;
    if (!b.burning) {
      b.burning = true;
      b.burnTimer = 0;
      b.burnSpreadCooldown = 0.34;
      b.causedByShotId = shotId;
    }
  }

  private armTnt(b: BlockRuntime, shotId: number, delay = 0.22): void {
    if (b.material !== 'tnt' || b.destroyed) return;
    if (b.fuseTimer <= 0) {
      b.fuseTimer = delay;
      b.causedByShotId = shotId;
      this.wakeBlock(b, shotId);
    }
  }

  private detonateTnt(tnt: BlockRuntime): void {
    if (tnt.destroyed) return;
    tnt.destroyed = true;
    const shotId = tnt.causedByShotId || this.currentShotId;
    const radius = 210 * (this.feverActive ? 1.18 : 1.0);

    elementAudio.playTntExplosion();
    this.addShake(16);
    this.flashColor = '#ff7b29';
    this.flashAlpha = 0.22;

    this.awardPoints(MATERIAL_STATS.tnt.points, tnt.x, tnt.y, '#fb7185');
    this.registerChainStep('TNT_BLAST', tnt.x, tnt.y - 30);

    this.shockwaves.push({
      x: tnt.x,
      y: tnt.y,
      radius: 18,
      maxRadius: radius,
      color: '#ff4d4f',
      alpha: 1,
      lineWidth: 8,
      kind: 'tnt',
    });
    this.spawnBurst(tnt.x, tnt.y, '#ff6b1a', 28, 'ember');
    this.spawnBurst(tnt.x, tnt.y, '#fde047', 18, 'spark');
    this.spawnBurst(tnt.x, tnt.y, '#475569', 14, 'smoke');

    for (const b of this.blocks) {
      if (b.destroyed || b.id === tnt.id) continue;
      const dx = b.x - tnt.x;
      const dy = b.y - tnt.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + Math.max(b.w, b.h) * 0.4) {
        this.wakeBlock(b, shotId);
        const falloff = clamp(1 - dist / (radius + 30), 0.18, 1.0);
        const ux = dx / (dist || 1);
        const uy = (dy - 24) / (dist || 1);
        const blastForce = (620 / Math.sqrt(b.mass)) * falloff;
        b.vx += ux * blastForce;
        b.vy += uy * blastForce - 110 * falloff;
        b.angVel += (Math.random() - 0.5) * 6 * falloff;

        if (b.material === 'tnt') {
          this.armTnt(b, shotId, 0.14);
        } else {
          if (b.material === 'wood') {
            this.igniteWood(b, shotId);
          }
          const dmg = (b.material === 'stone' || b.material === 'metal' ? 88 : 130) * falloff;
          this.damageBlock(b, dmg, shotId, 'tnt');
        }
      }
    }
  }

  private stepElementalStatuses(dt: number): void {
    for (const b of this.blocks) {
      if (b.destroyed) continue;

      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
      if (b.magnetized > 0) b.magnetized = Math.max(0, b.magnetized - dt * 3.0);
      if (b.heatedTimer > 0) b.heatedTimer = Math.max(0, b.heatedTimer - dt);
      if (b.freezeTimer > 0) {
        b.freezeTimer -= dt;
        if (b.freezeTimer <= 0) b.frozen = false;
      }

      // TNT fuse countdown
      if (b.material === 'tnt' && b.fuseTimer > 0) {
        b.fuseTimer -= dt;
        if (Math.random() < 0.5) {
          this.particles.push({
            x: b.x + (Math.random() - 0.5) * 16,
            y: b.y - b.h * 0.5,
            vx: (Math.random() - 0.5) * 90,
            vy: -60 - Math.random() * 80,
            size: 4,
            angle: 0,
            angVel: 0,
            color: '#fde047',
            alpha: 1,
            life: 0.22,
            maxLife: 0.22,
            shape: 'spark',
            gravityScale: 0.2,
          });
        }
        if (b.fuseTimer <= 0) {
          this.detonateTnt(b);
          continue;
        }
      }

      // Wood fire burning & spreading
      if (b.burning && b.material === 'wood') {
        b.burnTimer += dt;
        b.burnSpreadCooldown -= dt;

        // Rising flame embers
        if (Math.random() < 0.26) {
          this.particles.push({
            x: b.x + (Math.random() - 0.5) * b.w * 0.85,
            y: b.y + (Math.random() - 0.5) * b.h * 0.85,
            vx: (Math.random() - 0.5) * 35,
            vy: -55 - Math.random() * 65,
            size: 4 + Math.random() * 3.5,
            angle: Math.random() * Math.PI,
            angVel: (Math.random() - 0.5) * 4,
            color: Math.random() > 0.35 ? '#ff7b29' : '#fde047',
            alpha: 0.9,
            life: 0.42,
            maxLife: 0.42,
            shape: 'ember',
            gravityScale: -0.25,
          });
        }

        // Fire spread to adjacent wood or TNT
        if (b.burnSpreadCooldown <= 0) {
          b.burnSpreadCooldown = 0.34;
          for (const other of this.blocks) {
            if (other.destroyed || other.id === b.id) continue;
            const gapX = Math.abs(other.x - b.x) - (other.w + b.w) * 0.5;
            const gapY = Math.abs(other.y - b.y) - (other.h + b.h) * 0.5;
            if (gapX < 34 && gapY < 34) {
              if (other.material === 'wood' && !other.burning) {
                this.igniteWood(other, b.causedByShotId || this.currentShotId);
              } else if (other.material === 'tnt' && other.fuseTimer <= 0) {
                this.armTnt(other, b.causedByShotId || this.currentShotId, 0.24);
              } else if (other.material === 'ice') {
                this.damageBlock(other, 20, b.causedByShotId || this.currentShotId, 'fire');
              }
            }
          }
        }

        // Burn damage collapses the wooden beam!
        this.damageBlock(b, 38 * dt, b.causedByShotId || this.currentShotId, 'burn');
      }
    }
  }

  /** Wakes up unsupported or asymmetrically unbalanced beams with true domino topple torque! */
  private checkUnsupportedBlocks(): void {
    for (const b of this.blocks) {
      if (b.destroyed || b.awake) continue;
      const bottom = b.y + b.h * 0.5;
      if (bottom >= GROUND_Y - 4) continue;

      let leftSupported = false;
      let rightSupported = false;
      let anySupport = false;

      for (const other of this.blocks) {
        if (other.destroyed || other.id === b.id) continue;
        const otherTop = other.y - other.h * 0.5;
        const verticalTouch = Math.abs(bottom - otherTop) < 9;
        const overlapStart = Math.max(b.x - b.w * 0.48, other.x - other.w * 0.48);
        const overlapEnd = Math.min(b.x + b.w * 0.48, other.x + other.w * 0.48);
        if (verticalTouch && overlapEnd - overlapStart > 6 && !other.awake) {
          anySupport = true;
          const mid = (overlapStart + overlapEnd) * 0.5;
          if (mid <= b.x + 8) leftSupported = true;
          if (mid >= b.x - 8) rightSupported = true;
        }
      }

      if (!anySupport) {
        b.awake = true;
        b.causedByShotId = this.currentShotId;
      } else if (b.w >= 90 && leftSupported !== rightSupported) {
        // Wide lintel lost ONE pillar leg -> dramatic domino lean & sideways topple!
        b.awake = true;
        b.causedByShotId = this.currentShotId;
        const tipDir = leftSupported ? 1 : -1; // tip toward missing support
        b.angVel += tipDir * 1.45;
        b.vx += tipDir * 52;
        this.wakeBlock(b, this.currentShotId);
      }
    }
  }

  private wakeBlock(b: BlockRuntime, shotId: number): void {
    if (b.awake) return;
    b.awake = true;
    b.causedByShotId = shotId;
    // Cascade wake to blocks directly resting on top of this one
    const top = b.y - b.h * 0.5;
    for (const other of this.blocks) {
      if (other.destroyed || other.awake || other.id === b.id) continue;
      const otherBottom = other.y + other.h * 0.5;
      const horizOverlap =
        Math.min(b.x + b.w * 0.5, other.x + other.w * 0.5) -
        Math.max(b.x - b.w * 0.5, other.x - other.w * 0.5);
      if (Math.abs(otherBottom - top) < 10 && horizOverlap > 4) {
        this.wakeBlock(other, shotId);
      }
    }
  }

  private stepBlocks(dt: number): void {
    // Integrate awake blocks
    for (const b of this.blocks) {
      if (b.destroyed || !b.awake) continue;

      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;

      // Track fall distance for Falling Stone & Collapse chain reactions
      if (b.y > b.initialY) {
        b.fellDistance = Math.max(b.fellDistance, b.y - b.initialY);
      }

      // Mild air damping
      b.vx *= Math.pow(0.86, dt);
      b.angVel *= Math.pow(0.45, dt);

      // Compute rotated vertical half-extent for ground contact
      const absC = Math.abs(Math.cos(b.angle));
      const absS = Math.abs(Math.sin(b.angle));
      const halfH = b.w * 0.5 * absS + b.h * 0.5 * absC;
      const halfW = b.w * 0.5 * absC + b.h * 0.5 * absS;

      if (b.y + halfH >= GROUND_Y) {
        const impactVy = b.vy;
        b.y = GROUND_Y - halfH;
        const stats = MATERIAL_STATS[b.material];
        b.vy = -b.vy * stats.restitution;
        b.vx *= 1 - stats.friction * 0.16;
        b.angVel *= 0.82;

        // Gently settle angle toward nearest 90° increment on ground
        const nearestRight = Math.round(b.angle / (Math.PI * 0.5)) * (Math.PI * 0.5);
        b.angle += (nearestRight - b.angle) * clamp(dt * 5.5, 0, 0.25);

        if (impactVy > 155) {
          const groundDmg = (impactVy - 135) * (b.frozen ? 0.36 : 0.22);
          elementAudio.playImpact(b.material, clamp(impactVy / 520, 0.15, 0.9));
          if (b.material === 'stone' && b.fellDistance > 42) {
            this.registerChainStep('FALLING_STONE', b.x, b.y - 20);
          }
          if (b.material === 'tnt' && impactVy > 220) {
            this.armTnt(b, b.causedByShotId || this.currentShotId, 0.12);
          } else {
            this.damageBlock(b, groundDmg, b.causedByShotId || this.currentShotId, 'fall');
          }
        }
      }

      // Arena side bounds — knocking a target completely off right edge destroys it!
      if (b.x - halfW < 340) {
        b.x = 340 + halfW;
        b.vx = Math.abs(b.vx) * 0.4;
      }
      if (b.x > WORLD_W + 70 || b.y > WORLD_H + 90) {
        this.damageBlock(b, 9999, b.causedByShotId || this.currentShotId, 'fall');
      }
    }

    // Block-vs-Block collisions & crush transfer
    const count = this.blocks.length;
    for (let i = 0; i < count; i++) {
      const a = this.blocks[i];
      if (a.destroyed) continue;
      for (let j = i + 1; j < count; j++) {
        const b = this.blocks[j];
        if (b.destroyed) continue;
        if (!a.awake && !b.awake) continue;

        const aAbsC = Math.abs(Math.cos(a.angle));
        const aAbsS = Math.abs(Math.sin(a.angle));
        const aHW = a.w * 0.5 * aAbsC + a.h * 0.5 * aAbsS;
        const aHH = a.w * 0.5 * aAbsS + a.h * 0.5 * aAbsC;

        const bAbsC = Math.abs(Math.cos(b.angle));
        const bAbsS = Math.abs(Math.sin(b.angle));
        const bHW = b.w * 0.5 * bAbsC + b.h * 0.5 * bAbsS;
        const bHH = b.w * 0.5 * bAbsS + b.h * 0.5 * bAbsC;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const overlapX = aHW + bHW - Math.abs(dx);
        const overlapY = aHH + bHH - Math.abs(dy);

        if (overlapX <= 0 || overlapY <= 0) continue;

        // Relative velocity
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const relSpeed = Math.hypot(rvx, rvy);

        // Separate along minimum penetration axis
        let nx = 0;
        let ny = 0;
        let pen = 0;
        if (overlapX < overlapY) {
          nx = dx >= 0 ? 1 : -1;
          pen = overlapX;
        } else {
          ny = dy >= 0 ? 1 : -1;
          pen = overlapY;
        }

        const totalMass = a.mass + b.mass;
        const aShare = a.awake ? (b.awake ? b.mass / totalMass : 1) : 0;
        const bShare = b.awake ? (a.awake ? a.mass / totalMass : 1) : 0;

        a.x -= nx * pen * aShare;
        a.y -= ny * pen * aShare;
        b.x += nx * pen * bShare;
        b.y += ny * pen * bShare;

        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const impulse = -(1.18 * velAlongNormal) / (1 / a.mass + 1 / b.mass);
          if (a.awake) {
            a.vx -= (impulse / a.mass) * nx;
            a.vy -= (impulse / a.mass) * ny;
            a.angVel += (nx * rvy - ny * rvx) * 0.0022;
          }
          if (b.awake) {
            b.vx += (impulse / b.mass) * nx;
            b.vy += (impulse / b.mass) * ny;
            b.angVel -= (nx * rvy - ny * rvx) * 0.0022;
          }

          // Wake sleeping block on solid knock
          if (relSpeed > 65) {
            const shotId = a.causedByShotId || b.causedByShotId || this.currentShotId;
            if (!a.awake) this.wakeBlock(a, shotId);
            if (!b.awake) this.wakeBlock(b, shotId);
          }

          // Heavy collision / Falling Stone crush!
          if (relSpeed > 118) {
            const shotId = a.causedByShotId || b.causedByShotId || this.currentShotId;
            const crushA = (relSpeed - 95) * 0.2 * (b.mass / a.mass) * (a.frozen ? 1.65 : 1);
            const crushB = (relSpeed - 95) * 0.2 * (a.mass / b.mass) * (b.frozen ? 1.65 : 1);

            const stoneFell =
              (a.material === 'stone' && a.fellDistance > 36 && a.vy > 85) ||
              (b.material === 'stone' && b.fellDistance > 36 && b.vy > 85);
            if (stoneFell) {
              this.registerChainStep('FALLING_STONE', (a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 24);
            } else if (relSpeed > 185 && (a.fellDistance > 30 || b.fellDistance > 30)) {
              this.registerChainStep('COLLAPSE_CRUSH', (a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - 24);
            }

            if (a.material === 'tnt' && (crushA > 14 || stoneFell)) {
              this.armTnt(a, shotId, 0.14);
            } else {
              this.damageBlock(a, crushA, shotId, 'crush');
            }

            if (b.material === 'tnt' && (crushB > 14 || stoneFell)) {
              this.armTnt(b, shotId, 0.14);
            } else {
              this.damageBlock(b, crushB, shotId, 'crush');
            }
          }
        }
      }
    }
  }

  private damageBlock(
    b: BlockRuntime,
    amount: number,
    shotId: number,
    source: 'direct' | 'fire' | 'burn' | 'ice' | 'magnet' | 'tnt' | 'fall' | 'crush'
  ): void {
    if (b.destroyed || amount <= 0) return;

    if (b.material === 'tnt') {
      if (amount >= 16 || source === 'fire' || source === 'tnt') {
        this.armTnt(b, shotId, source === 'tnt' ? 0.13 : 0.2);
      }
      return;
    }

    b.hp -= amount;
    b.hitFlash = 1;
    b.causedByShotId = shotId;

    if (b.hp <= 0) {
      b.destroyed = true;
      const stats = MATERIAL_STATS[b.material];
      this.awardPoints(stats.points, b.x, b.y, this.materialColor(b.material));

      // Debris burst
      const shape =
        b.material === 'glass' || b.material === 'ice'
          ? 'frost'
          : b.material === 'wood' && b.burning
            ? 'ember'
            : 'shard';
      this.spawnBurst(b.x, b.y, this.materialColor(b.material), b.material === 'target' ? 22 : 12, shape);

      if (b.material === 'wood' && source === 'burn') {
        this.registerChainStep('WOOD_BURN', b.x, b.y - 20);
      }
      if (b.material === 'target') {
        elementAudio.playCoreSmash();
        this.addShake(8);
        this.registerChainStep('CORE_SMASH', b.x, b.y - 24);
        this.shockwaves.push({
          x: b.x,
          y: b.y,
          radius: 10,
          maxRadius: 96,
          color: '#facc15',
          alpha: 0.9,
          lineWidth: 4,
          kind: 'fever',
        });
      }
    }
  }

  private registerChainStep(kind: ChainStepKind, fxX: number, fxY: number): void {
    if (this.chainStepKinds.has(kind)) return;
    this.chainStepKinds.add(kind);
    const meta = CHAIN_META[kind];
    this.chainSteps.push({
      kind,
      label: meta.label,
      accent: meta.accent,
      timestamp: this.time,
    });

    const stepNum = this.chainSteps.length;
    this.maxChainThisStage = Math.max(this.maxChainThisStage, stepNum);
    if (this.maxChainThisStage > this.profile.maxChainEver) {
      this.profile.maxChainEver = this.maxChainThisStage;
    }

    elementAudio.playChainStep(stepNum);

    // Bonus points for chaining reactions
    if (stepNum >= 2) {
      this.awardPoints(stepNum * 250, fxX, fxY - 12, meta.accent, `CHAIN ×${stepNum}`);
    }

    // 3-step chain reaction unlocks FEVER MODE with rapid-fire shots!
    if (stepNum >= FEVER_CHAIN_GOAL && !this.feverUnlockedForShot) {
      this.feverUnlockedForShot = true;
      this.feverActive = true;
      this.feverTimeLeft = FEVER_DURATION;
      this.feverTriggers++;
      this.rapidFireCooldown = 0;

      elementAudio.playFeverUnlock();
      this.addShake(11);
      this.slowMoTimer = 0.14;
      this.flashColor = '#facc15';
      this.flashAlpha = 0.24;
      this.shockwaves.push({
        x: SLING_X,
        y: SLING_Y,
        radius: 20,
        maxRadius: 240,
        color: '#facc15',
        alpha: 0.95,
        lineWidth: 6,
        kind: 'fever',
      });
      this.spawnCallout(
        WORLD_W * 0.5,
        175,
        'FEVER MODE UNLOCKED!',
        'RAPID-FIRE FREE SHOTS · 2× SCORE',
        '#facc15',
        1.35
      );
    } else if (stepNum > FEVER_CHAIN_GOAL && this.feverActive) {
      this.feverTimeLeft = Math.min(9.0, this.feverTimeLeft + 1.0);
    }

    this.emitHud();
  }

  private awardPoints(
    base: number,
    x: number,
    y: number,
    color: string,
    subtext?: string
  ): void {
    const mult = this.feverActive ? 2 : 1;
    const total = Math.round(base * mult);
    this.score += total;
    this.spawnCallout(
      x,
      y,
      `+${total}`,
      subtext ?? (this.feverActive ? '2× FEVER' : undefined),
      color,
      subtext ? 1.05 : 0.85
    );
  }

  private spawnCallout(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string,
    scale = 1
  ): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      x: clamp(x, 120, WORLD_W - 120),
      y: clamp(y, 90, GROUND_Y - 40),
      text,
      subtext,
      color,
      age: 0,
      maxAge: 1.25,
      scale,
    });
    if (this.callouts.length > 18) this.callouts.shift();
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: ParticleFx['shape']
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 290;
      const maxLife = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: shape === 'smoke' ? 10 + Math.random() * 10 : 4 + Math.random() * 6,
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 10,
        color,
        alpha: 1,
        life: maxLife,
        maxLife,
        shape,
        gravityScale: shape === 'smoke' ? -0.18 : shape === 'ember' ? -0.1 : 0.72,
      });
    }
    if (this.particles.length > 340) {
      this.particles.splice(0, this.particles.length - 340);
    }
  }

  private stepFx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += GRAVITY * pt.gravityScale * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.angle += pt.angVel * dt;
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      const dir = sw.maxRadius >= sw.radius ? 1 : -1;
      sw.radius += dir * dt * 520;
      sw.alpha -= dt * 2.1;
      if (sw.alpha <= 0 || (dir > 0 && sw.radius >= sw.maxRadius) || (dir < 0 && sw.radius <= sw.maxRadius)) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.y -= dt * 36;
      if (c.age >= c.maxAge) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private evaluateRoundProgress(dt: number): void {
    const coresLeft = this.blocks.filter((b) => !b.destroyed && b.material === 'target').length;
    const anyProjActive = this.projectiles.some((p) => p.active);
    const anyHazardActive = this.blocks.some(
      (b) => !b.destroyed && (b.burning || b.fuseTimer > 0)
    );
    const maxBlockSpeed = this.blocks.reduce((acc, b) => {
      if (b.destroyed || !b.awake) return acc;
      return Math.max(acc, Math.hypot(b.vx, b.vy));
    }, 0);

    // Victory check once all golden cores are destroyed and dust settles briefly
    if (coresLeft === 0) {
      this.settleTimer += dt;
      if (this.settleTimer >= 0.85) {
        this.completeStageVictory();
      }
      return;
    }

    // While Fever Mode is active, player can always keep firing rapidly!
    if (this.feverActive) {
      this.settleTimer = 0;
      return;
    }

    if (!anyProjActive && !anyHazardActive && maxBlockSpeed < 34) {
      this.settleTimer += dt;
      if (this.settleTimer >= 0.65) {
        if (this.ammoLeft > 0) {
          this.phase = 'aiming';
          this.settleTimer = 0;
          this.emitHud();
        } else {
          this.completeStageDefeat();
        }
      }
    } else {
      this.settleTimer = 0;
    }
  }

  private completeStageVictory(): void {
    if (this.phase === 'victory') return;
    this.phase = 'victory';
    this.feverActive = false;

    // Unused ammo clean-sweep bonus
    const unusedBonus = this.ammoLeft * 650;
    if (unusedBonus > 0) {
      this.score += unusedBonus;
    }

    const stars = this.computeStars();
    const banners = [
      'TOWER TOPPLED!',
      'CHAIN REACTION MASTER!',
      'ELEMENTAL ANNIHILATION!',
    ];
    this.outcomeBanner = banners[Math.min(2, Math.max(0, stars - 1))];
    elementAudio.playVictory();

    // Persist profile
    const prevStars = this.profile.starsByStage[this.stage.id] ?? 0;
    if (stars > prevStars) this.profile.starsByStage[this.stage.id] = stars;
    const prevBest = this.profile.bestScoreByStage[this.stage.id] ?? 0;
    if (this.score > prevBest) this.profile.bestScoreByStage[this.stage.id] = this.score;
    if (this.score > this.profile.bestOverallScore) {
      this.profile.bestOverallScore = this.score;
    }
    if (this.mode === 'campaign' && this.stageIndex + 1 > this.profile.unlockedStage) {
      this.profile.unlockedStage = Math.min(CAMPAIGN_STAGES.length - 1, this.stageIndex + 1);
    }
    if (this.mode === 'daily') {
      this.profile.dailyCompletedDate = getTodayKey();
      if (this.score > this.profile.dailyBestScore) this.profile.dailyBestScore = this.score;
    }
    if (this.mode === 'endless' && this.endlessWave + 1 > this.profile.bestEndlessWave) {
      this.profile.bestEndlessWave = this.endlessWave + 1;
    }
    saveElementProfile(this.profile);
    this.emitHud();
  }

  private completeStageDefeat(): void {
    if (this.phase === 'defeat') return;
    this.phase = 'defeat';
    this.feverActive = false;
    this.outcomeBanner = 'OUT OF ORBS — CORES STANDING';
    elementAudio.playDefeat();
    this.emitHud();
  }

  private computeStars(): number {
    const [s1, s2, s3] = this.stage.starThresholds;
    if (this.score >= s3) return 3;
    if (this.score >= s2) return 2;
    if (this.score >= s1 || this.phase === 'victory') return 1;
    return 0;
  }

  private materialColor(mat: BlockMaterial): string {
    switch (mat) {
      case 'wood':
        return '#d98a42';
      case 'glass':
        return '#7dd3fc';
      case 'ice':
        return '#bae6fd';
      case 'metal':
        return '#94a3b8';
      case 'tnt':
        return '#f43f5e';
      case 'stone':
        return '#64748b';
      case 'target':
        return '#facc15';
    }
  }

  private addShake(amount: number): void {
    this.shakeMag = Math.min(20, Math.max(this.shakeMag, amount));
  }

  public getHudSnapshot(): ElementHudSnapshot {
    const aliveBlocks = this.blocks.filter((b) => !b.destroyed).length;
    const coresRemaining = this.blocks.filter(
      (b) => !b.destroyed && b.material === 'target'
    ).length;
    const destructionPct =
      this.initialBlockCount > 0
        ? Math.round(((this.initialBlockCount - aliveBlocks) / this.initialBlockCount) * 100)
        : 0;

    return {
      mode: this.mode,
      phase: this.phase,
      stageId: this.stage.id,
      stageIndex: this.stageIndex,
      stageCount: CAMPAIGN_STAGES.length,
      stageName: this.stage.name,
      stageSubtitle: this.stage.subtitle,
      stageHint: this.stage.hint,
      selectedElement: this.selectedElement,
      ammoLeft: this.ammoLeft,
      ammoTotal: this.ammoTotal,
      score: this.score,
      bestScore: Math.max(
        this.profile.bestScoreByStage[this.stage.id] ?? 0,
        this.score
      ),
      starsEarned: this.computeStars(),
      starThresholds: this.stage.starThresholds,
      coresRemaining,
      coresTotal: this.coresTotal,
      destructionPct,
      chainSteps: [...this.chainSteps],
      maxChainThisStage: this.maxChainThisStage,
      feverActive: this.feverActive,
      feverTimeLeft: this.feverTimeLeft,
      feverDuration: FEVER_DURATION,
      feverTriggers: this.feverTriggers,
      canTriggerMagnetMidair: this.projectiles.some(
        (p) => p.active && p.element === 'magnet' && !p.triggered && p.age > 0.14
      ),
      midairAbilityOrb:
        this.projectiles.find((p) => p.active && !p.triggered && p.age > 0.14)?.element ?? null,
      activeProjectileCount: this.projectiles.filter((p) => p.active).length,
      endlessWave: this.endlessWave,
      muted: elementAudio.isMuted(),
      outcomeBanner: this.outcomeBanner,
    };
  }

  public getRenderSnapshot(): ElementRenderSnapshot {
    return {
      stageName: this.stage.name,
      phase: this.phase,
      selectedElement: this.selectedElement,
      ammoLeft: this.ammoLeft,
      aim: this.aimPreview,
      blocks: this.blocks,
      projectiles: this.projectiles,
      particles: this.particles,
      shockwaves: this.shockwaves,
      tethers: this.tethers,
      callouts: this.callouts,
      feverActive: this.feverActive,
      feverTimeLeft: this.feverTimeLeft,
      feverDuration: FEVER_DURATION,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      flashAlpha: this.flashAlpha,
      flashColor: this.flashColor,
      time: this.time,
    };
  }

  private emitHud(): void {
    if (this.onHudChange) {
      this.onHudChange(this.getHudSnapshot());
    }
  }
}
