import { OrbitUgcData } from './arcadeUgc';
import { soundEngine } from './audio';
import { createPlanetGenerator, getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import {
  Comet,
  DuelChallenge,
  FlightEventEmoji,
  FloatingCallout,
  GameMode,
  GameState,
  Particle,
  Planet,
  RunStats,
  Shockwave,
  Star,
} from './types';

export interface HudSnapshot {
  score: number;
  streak: number;
  planetsReached: number;
  perfectSnaps: number;
  grazes: number;
  currentPlanetKind: Planet['kind'];
  unstableRatio: number | null;
  boostUsed: boolean;
  magnetCharges: number;
  duelBeatNotified: boolean;
}

interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

export class OrbitSnapEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private dpr = 1;
  private viewWidth = 390;
  private viewHeight = 844;

  private state: GameState = 'TITLE_MENU';
  private mode: GameMode = 'daily';
  private seed = 1;
  private dailyDate = getTodayUTCDateString();
  private dailyNumber = getDailyNumber(this.dailyDate);
  private duelChallenge: DuelChallenge | null = null;
  private duelBeatNotified = false;

  private generator: ReturnType<typeof createPlanetGenerator> | null = null;
  private planets: Planet[] = [];
  private comet!: Comet;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: FloatingCallout[] = [];
  private stars: Star[] = [];
  private nextCalloutId = 1;

  private score = 0;
  private streak = 1;
  private maxStreak = 1;
  private planetsReached = 0;
  private perfectSnaps = 0;
  private grazes = 0;
  private flightLog: FlightEventEmoji[] = [];

  private camX = 0;
  private camY = -120;
  private camZoom = 1;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private hitStopTime = 0;
  private gameOverTimer = -1;
  private failureReason: 'drift' | 'collapse' | 'complete' = 'drift';
  private elapsedTotal = 0;
  private lastTickSecond = -1;
  private trailEmitAccum = 0;
  private trailSkin = 'streak';
  private reviveUsed = false;
  private boostUsed = false;
  private magnetCharges = 0;

  private customConstellation: OrbitUgcData | null = null;
  private customTitle = '';
  private customVerifyMode = false;
  private onVerifiedCallback: ((score: number) => void) | null = null;

  private getStreakPalette(streak: number, boosted = false): { hex: string; rgb: string; core: string } {
    if (boosted) {
      return { hex: '#FDE047', rgb: '253, 224, 71', core: '#FFFFFF' };
    }
    if (this.trailSkin === 'solar') {
      return streak >= 4
        ? { hex: '#F43F5E', rgb: '244, 63, 94', core: '#FFF1F2' }
        : { hex: '#FB923C', rgb: '251, 146, 60', core: '#FFFBEB' };
    }
    if (this.trailSkin === 'aurora') {
      return streak >= 4
        ? { hex: '#2DD4BF', rgb: '45, 212, 191', core: '#ECFEFF' }
        : { hex: '#34D399', rgb: '52, 211, 153', core: '#ECFDF5' };
    }
    if (this.trailSkin === 'void') {
      return streak >= 4
        ? { hex: '#E879F9', rgb: '232, 121, 249', core: '#FAF5FF' }
        : { hex: '#A855F7', rgb: '168, 85, 247', core: '#F5F3FF' };
    }
    if (streak <= 1) return { hex: '#F59E0B', rgb: '245, 158, 11', core: '#FFFBEB' };
    if (streak === 2) return { hex: '#FBBF24', rgb: '251, 191, 36', core: '#FFFBEB' };
    if (streak === 3) return { hex: '#10B981', rgb: '16, 185, 129', core: '#ECFDF5' };
    if (streak === 4) return { hex: '#38BDF8', rgb: '56, 189, 248', core: '#F0F9FF' };
    if (streak === 5) return { hex: '#60A5FA', rgb: '96, 165, 250', core: '#EFF6FF' };
    if (streak === 6) return { hex: '#A78BFA', rgb: '167, 139, 250', core: '#F5F3FF' };
    if (streak === 7) return { hex: '#FB7185', rgb: '251, 113, 133', core: '#FFF1F2' };
    return { hex: '#FDE047', rgb: '253, 224, 71', core: '#FFFFFF' };
  }

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks, initialTrailSkin = 'streak') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.trailSkin = initialTrailSkin;

    this.initStars();
    this.setupDemoScene();
    this.resize();
  }

  setTrailSkin(skin: string) {
    this.trailSkin = skin;
  }

  private initStars() {
    this.stars = [];
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: (Math.random() - 0.5) * 1600,
        y: (Math.random() - 0.5) * 2000,
        size: 0.7 + Math.random() * 1.7,
        parallax: 0.12 + Math.random() * 0.35,
        alpha: 0.22 + Math.random() * 0.6,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = Math.max(320, rect.width || window.innerWidth);
    this.viewHeight = Math.max(480, rect.height || window.innerHeight);

    this.canvas.width = Math.round(this.viewWidth * this.dpr);
    this.canvas.height = Math.round(this.viewHeight * this.dpr);
  }

  setMode(mode: GameMode) {
    this.mode = mode;
  }

  getState(): GameState {
    return this.state;
  }

  setupDemoScene() {
    this.state = 'TITLE_MENU';
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    const seed = hashString(`orbit-snap-demo-${this.dailyDate}`);
    this.generator = createPlanetGenerator(seed);
    this.planets = [];
    let prev: Planet | null = null;
    for (let i = 0; i < 8; i++) {
      const p = this.generator.generateNext(prev, i);
      this.planets.push(p);
      prev = p;
    }

    const startPlanet = this.planets[0];
    this.comet = {
      x: startPlanet.x + startPlanet.orbitRadius,
      y: startPlanet.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI * 0.35,
      visualRadius: 7.5,
      mode: 'ORBITING',
      planetIndex: 0,
      launchPlanetIndex: 0,
      flightTime: 0,
      targetOrbitSettle: 0,
      trail: [],
      boostedFlight: false,
      trackingPlanetIndex: null,
      closestDist: Infinity,
    };
    this.camX = 0;
    this.camY = -120;
    this.camZoom = 1;
    this.streak = 1;
    this.trailEmitAccum = 0;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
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
      this.seed = hashString(`orbit-snap-daily-${this.dailyDate}`);
    } else {
      const randMix = Math.floor(Math.random() * 0xffffffff);
      this.seed = (Date.now() ^ Math.imul(randMix, 2654435761)) >>> 0;
    }

    this.generator = createPlanetGenerator(this.seed);
    this.planets = [];
    let prev: Planet | null = null;
    for (let i = 0; i < 14; i++) {
      const p = this.generator.generateNext(prev, i);
      this.planets.push(p);
      prev = p;
    }

    const startPlanet = this.planets[0];
    const startAngle = -Math.PI + mulberry32(this.seed ^ 0x9e3779b9)() * Math.PI * 2;
    this.comet = {
      x: startPlanet.x + Math.cos(startAngle) * startPlanet.orbitRadius,
      y: startPlanet.y + Math.sin(startAngle) * startPlanet.orbitRadius,
      vx: 0,
      vy: 0,
      angle: startAngle,
      visualRadius: 7.5,
      mode: 'ORBITING',
      planetIndex: 0,
      launchPlanetIndex: 0,
      flightTime: 0,
      targetOrbitSettle: 0,
      trail: [],
      boostedFlight: false,
      trackingPlanetIndex: null,
      closestDist: Infinity,
    };

    this.score = 0;
    this.streak = 1;
    this.maxStreak = 1;
    this.planetsReached = 0;
    this.perfectSnaps = 0;
    this.grazes = 0;
    this.flightLog = ['🌕'];
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.hitStopTime = 0;
    this.shakeTime = 0;
    this.gameOverTimer = -1;
    this.lastTickSecond = -1;
    this.trailEmitAccum = 0;

    this.camX = startPlanet.x * 0.45;
    this.camY = -115;
    this.camZoom = 1;
    this.reviveUsed = false;
    this.boostUsed = false;
    this.magnetCharges = 0;
    this.customConstellation = null;
    this.customTitle = '';
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;
    this.state = 'PLAYING';
    this.emitHud();
    soundEngine.startOrbitMusic(1);
  }

  startCustomConstellation(
    constellation: OrbitUgcData,
    options?: {
      title?: string;
      verifyMode?: boolean;
      onVerified?: (score: number) => void;
    }
  ) {
    const palettes: Record<Planet['kind'], { primary: string; ring: string }> = {
      anchor: { primary: '#60A5FA', ring: '#38BDF8' },
      spinner: { primary: '#FBBF24', ring: '#F59E0B' },
      drifter: { primary: '#A78BFA', ring: '#818CF8' },
      unstable: { primary: '#FB7185', ring: '#F43F5E' },
      booster: { primary: '#FDE047', ring: '#F59E0B' },
    };

    this.mode = 'daily';
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);
    this.duelChallenge = null;
    this.duelBeatNotified = false;
    this.seed = 5050;
    this.generator = null;

    this.customConstellation = JSON.parse(JSON.stringify(constellation)) as OrbitUgcData;
    this.customTitle = options?.title ?? 'Custom Constellation';
    this.customVerifyMode = Boolean(options?.verifyMode);
    this.onVerifiedCallback = options?.onVerified ?? null;

    this.planets = this.customConstellation.planets.map((cp, index) => {
      const pal = palettes[cp.kind];
      const orbitRadius = Math.max(36, Math.min(68, cp.orbitRadius));
      const captureRadius = orbitRadius + 24;
      const grazeRadius = captureRadius + 34;
      return {
        index,
        baseX: cp.x,
        baseY: cp.y,
        x: cp.x,
        y: cp.y,
        kind: index === 0 ? 'anchor' : cp.kind,
        coreRadius: cp.kind === 'spinner' ? 14 : 18,
        orbitRadius,
        captureRadius,
        grazeRadius,
        angularSpeed: cp.kind === 'spinner' ? 2.45 : 1.9,
        dir: cp.dir,
        driftAmp: cp.kind === 'drifter' ? 38 : 0,
        driftFreq: cp.kind === 'drifter' ? 1.2 : 0,
        driftPhase: index * 0.8,
        collapseDuration: cp.kind === 'unstable' ? 2.3 : 0,
        collapseElapsed: 0,
        visited: index === 0,
        grazed: false,
        wasInGrazeZone: false,
        colorPrimary: pal.primary,
        colorRing: pal.ring,
      };
    });

    const startPlanet = this.planets[0];
    this.comet = {
      x: startPlanet.x + startPlanet.orbitRadius,
      y: startPlanet.y,
      vx: 0,
      vy: 0,
      angle: 0,
      visualRadius: 7.5,
      mode: 'ORBITING',
      planetIndex: 0,
      launchPlanetIndex: 0,
      flightTime: 0,
      targetOrbitSettle: 0,
      trail: [],
      boostedFlight: false,
      trackingPlanetIndex: null,
      closestDist: Infinity,
    };

    this.score = 0;
    this.streak = 1;
    this.maxStreak = 1;
    this.planetsReached = 0;
    this.perfectSnaps = 0;
    this.grazes = 0;
    this.flightLog = ['🌕'];
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.hitStopTime = 0;
    this.shakeTime = 0;
    this.gameOverTimer = -1;
    this.lastTickSecond = -1;
    this.trailEmitAccum = 0;
    this.camX = startPlanet.x * 0.45;
    this.camY = startPlanet.y - 115;
    this.camZoom = 1;
    this.reviveUsed = true;
    this.boostUsed = false;
    this.magnetCharges = 0;
    this.state = 'PLAYING';
    this.emitHud();
    soundEngine.startOrbitMusic(1);
  }

  pause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      soundEngine.pauseOrbitMusic();
    }
  }

  resume() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
      soundEngine.resumeOrbitMusic();
    }
  }

  triggerAction() {
    if (this.state !== 'PLAYING') return;
    if (this.gameOverTimer >= 0) return;
    if (this.comet.mode !== 'ORBITING') return;

    const planet = this.planets[this.comet.planetIndex];
    if (!planet) return;

    const tx = -planet.dir * Math.sin(this.comet.angle);
    const ty = planet.dir * Math.cos(this.comet.angle);

    const speedScaling = Math.min(75, this.planetsReached * 2.1);
    const baseSpeed = 395 + speedScaling;
    const isBoosted = planet.kind === 'booster';
    const launchSpeed = baseSpeed * (isBoosted ? 1.42 : 1.0);

    this.comet.mode = 'FLYING';
    this.comet.launchPlanetIndex = planet.index;
    this.comet.flightTime = 0;
    this.comet.vx = tx * launchSpeed;
    this.comet.vy = ty * launchSpeed;
    this.comet.boostedFlight = isBoosted;
    this.comet.trackingPlanetIndex = null;
    this.comet.closestDist = Infinity;
    this.lastTickSecond = -1;

    const launchPalette = this.getStreakPalette(this.streak, isBoosted);
    this.spawnParticles(
      this.comet.x,
      this.comet.y,
      isBoosted ? 16 : 8,
      launchPalette.hex,
      110,
      launchPalette.rgb,
      true
    );

    soundEngine.startOrbitMusic(this.streak);
    soundEngine.playLaunch(isBoosted);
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
    soundEngine.stopOrbitMusic();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private update(dt: number) {
    if (this.state === 'PAUSED') return;

    this.elapsedTotal += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.hitStopTime > 0) {
      this.hitStopTime = Math.max(0, this.hitStopTime - dt);
      this.updateEffects(dt * 0.25);
      return;
    }

    // Update drifting planets
    for (const p of this.planets) {
      if (p.kind === 'drifter') {
        p.x = p.baseX + Math.sin(this.elapsedTotal * p.driftFreq + p.driftPhase) * p.driftAmp;
      }
    }

    if (this.state === 'TITLE_MENU') {
      const p0 = this.planets[0];
      if (p0) {
        this.comet.angle += p0.dir * p0.angularSpeed * 0.72 * dt;
        this.comet.x = p0.x + Math.cos(this.comet.angle) * p0.orbitRadius;
        this.comet.y = p0.y + Math.sin(this.comet.angle) * p0.orbitRadius;
        this.pushTrailPoint(false);
        const demoTx = -p0.dir * Math.sin(this.comet.angle);
        const demoTy = p0.dir * Math.cos(this.comet.angle);
        this.emitTrailParticles(dt, demoTx, demoTy, false);
      }
      this.updateEffects(dt);
      return;
    }

    if (this.state === 'GAME_OVER') {
      this.updateEffects(dt);
      return;
    }

    // Death slow-mo countdown before presenting Game Over modal
    if (this.gameOverTimer >= 0) {
      this.gameOverTimer -= dt;
      this.updateEffects(dt * 0.45);
      if (this.gameOverTimer <= 0) {
        this.finishRun();
      }
      return;
    }

    // Ensure plenty of planets generated ahead of comet (skip when playing custom constellation)
    if (!this.customConstellation) {
      while (this.planets.length > 0 && this.planets[this.planets.length - 1].baseY > this.comet.y - 950) {
        if (!this.generator) break;
        const last = this.planets[this.planets.length - 1];
        this.planets.push(this.generator.generateNext(last, last.index + 1));
      }
    }

    if (this.comet.mode === 'ORBITING') {
      this.updateOrbiting(dt);
    } else {
      this.updateFlying(dt);
    }

    this.updateCamera(dt);
    this.updateEffects(dt);
    this.emitHud();
  }

  private updateOrbiting(dt: number) {
    const planet = this.planets[this.comet.planetIndex];
    if (!planet) return;

    this.comet.angle += planet.dir * planet.angularSpeed * dt;
    this.comet.targetOrbitSettle = Math.max(0, this.comet.targetOrbitSettle - dt * 5.5);

    const targetX = planet.x + Math.cos(this.comet.angle) * planet.orbitRadius;
    const targetY = planet.y + Math.sin(this.comet.angle) * planet.orbitRadius;

    if (this.comet.targetOrbitSettle > 0) {
      const blend = 1 - Math.pow(0.001, dt);
      this.comet.x += (targetX - this.comet.x) * blend;
      this.comet.y += (targetY - this.comet.y) * blend;
    } else {
      this.comet.x = targetX;
      this.comet.y = targetY;
    }

    this.pushTrailPoint(planet.kind === 'booster');
    const orbTx = -planet.dir * Math.sin(this.comet.angle);
    const orbTy = planet.dir * Math.cos(this.comet.angle);
    this.emitTrailParticles(dt, orbTx, orbTy, planet.kind === 'booster');

    if (planet.kind === 'unstable' && planet.collapseDuration > 0) {
      planet.collapseElapsed += dt;
      const remaining = planet.collapseDuration - planet.collapseElapsed;
      if (remaining <= 1.2 && remaining > 0) {
        const tickBucket = Math.ceil(remaining * 3);
        if (tickBucket !== this.lastTickSecond) {
          this.lastTickSecond = tickBucket;
          soundEngine.playTick();
        }
      }
      if (planet.collapseElapsed >= planet.collapseDuration) {
        this.triggerCrash('collapse', planet.x, planet.y);
      }
    }
  }

  private updateFlying(dt: number) {
    this.comet.flightTime += dt;
    this.comet.x += this.comet.vx * dt;
    this.comet.y += this.comet.vy * dt;
    this.pushTrailPoint(this.comet.boostedFlight);

    const speed = Math.hypot(this.comet.vx, this.comet.vy) || 1;
    const ux = this.comet.vx / speed;
    const uy = this.comet.vy / speed;
    this.emitTrailParticles(dt, ux, uy, this.comet.boostedFlight);

    // Check nearby planets for capture or near-miss graze
    const minSearchIdx = Math.max(0, this.comet.launchPlanetIndex - 1);
    for (let i = minSearchIdx; i < this.planets.length; i++) {
      const target = this.planets[i];
      if (target.index === this.comet.launchPlanetIndex && this.comet.flightTime < 0.24) {
        continue;
      }
      if (target.visited && target.index <= this.comet.launchPlanetIndex) {
        continue;
      }

      const dx = this.comet.x - target.x;
      const dy = this.comet.y - target.y;
      const dist = Math.hypot(dx, dy);

      const effectiveCaptureR = this.magnetCharges > 0 ? target.captureRadius * 1.24 : target.captureRadius;

      // Graze detection on unvisited planets
      if (!target.visited && !target.grazed) {
        if (dist <= target.grazeRadius && dist > effectiveCaptureR) {
          target.wasInGrazeZone = true;
        } else if (target.wasInGrazeZone && dist > target.grazeRadius) {
          // Exited graze zone without getting captured — pending graze reward on next landing!
          target.grazed = true;
          target.wasInGrazeZone = false;
          this.awardGraze(target);
        }
      }

      // Gravity well tracking
      if (dist <= effectiveCaptureR) {
        if (this.comet.trackingPlanetIndex === null) {
          this.comet.trackingPlanetIndex = target.index;
          this.comet.closestDist = dist;
        }
      }

      if (this.comet.trackingPlanetIndex === target.index) {
        this.comet.closestDist = Math.min(this.comet.closestDist, dist);

        // Mild magnetic pull inside capture ring for tactile responsiveness
        const pullStrength = (this.magnetCharges > 0 ? 310 : 210) * dt;
        const invDist = 1 / (dist || 1);
        this.comet.vx -= dx * invDist * pullStrength;
        this.comet.vy -= dy * invDist * pullStrength;

        const radialVel = (dx * this.comet.vx + dy * this.comet.vy) * invDist;
        const shouldSnap =
          dist <= target.orbitRadius + 4 ||
          (radialVel >= 0 && this.comet.closestDist <= effectiveCaptureR);

        if (shouldSnap) {
          // Determine entry quality using perpendicular miss distance relative to incoming ray
          const perpDist = Math.abs((target.x - this.comet.x) * uy - (target.y - this.comet.y) * ux);
          const perfectThreshold = target.orbitRadius * 0.68;
          const isPerfect = perpDist <= perfectThreshold || this.comet.closestDist <= target.orbitRadius * 0.72;
          this.captureCometOnPlanet(target, isPerfect);
          return;
        }
      }
    }

    // Out-of-bounds checks
    const floorPlanet = this.planets[this.comet.launchPlanetIndex] ?? this.planets[0];
    const floorY = floorPlanet ? floorPlanet.y : 0;
    if (
      Math.abs(this.comet.x) > 315 ||
      this.comet.y > floorY + 340 ||
      this.comet.flightTime > 2.8
    ) {
      this.triggerCrash('drift', this.comet.x, this.comet.y);
    }
  }

  private awardGraze(target: Planet) {
    this.grazes += 1;
    const bonus = 150 * this.streak;
    this.score += bonus;
    this.flightLog.push('🔥');
    soundEngine.playGraze();

    this.shockwaves.push({
      x: target.x,
      y: target.y,
      radius: target.captureRadius,
      maxRadius: target.grazeRadius + 24,
      life: 0.36,
      maxLife: 0.36,
      color: '#38BDF8',
    });

    this.addCallout(target.x, target.y - target.captureRadius - 12, `GRAZE +${bonus}`, '#38BDF8');
    this.spawnParticles(this.comet.x, this.comet.y, 12, '#38BDF8', 130);
  }

  private captureCometOnPlanet(target: Planet, isPerfect: boolean) {
    const skippedCount = Math.max(0, target.index - this.comet.launchPlanetIndex - 1);
    target.visited = true;
    target.wasInGrazeZone = false;

    const dx = this.comet.x - target.x;
    const dy = this.comet.y - target.y;
    const entryAngle = Math.atan2(dy, dx);

    // Match orbital direction to incoming angular momentum so motion feels continuous
    const cross = dx * this.comet.vy - dy * this.comet.vx;
    target.dir = cross >= 0 ? 1 : -1;

    this.comet.mode = 'ORBITING';
    this.comet.planetIndex = target.index;
    this.comet.angle = entryAngle;
    this.comet.targetOrbitSettle = 1;
    this.comet.trackingPlanetIndex = null;
    this.comet.boostedFlight = false;
    this.lastTickSecond = -1;
    if (this.magnetCharges > 0) {
      this.magnetCharges -= 1;
    }

    const stepAdvance = Math.max(1, target.index - this.planetsReached);
    this.planetsReached = Math.max(this.planetsReached, target.index);

    if (isPerfect) {
      this.perfectSnaps += 1;
      this.streak = Math.min(8, this.streak + 1);
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      this.hitStopTime = 0.036;
      this.shakeTime = 0.14;
      this.shakeIntensity = 4.5;
      this.flightLog.push('🎯');
    } else {
      this.streak = 1;
      this.shakeTime = 0.08;
      this.shakeIntensity = 2;
      this.flightLog.push(target.kind === 'booster' ? '⚡' : '🌕');
    }

    const basePoints = isPerfect ? 120 : 60;
    const skipBonus = skippedCount > 0 ? skippedCount * 100 : 0;
    const totalPoints = (basePoints + skipBonus) * this.streak;
    this.score += totalPoints;

    const color = isPerfect ? '#10B981' : target.kind === 'booster' ? '#FDE047' : '#F59E0B';
    const label = isPerfect
      ? `PERFECT x${this.streak}`
      : skippedCount > 0
      ? `SKIP +${totalPoints}`
      : `+${totalPoints}`;

    this.addCallout(
      target.x,
      target.y - target.orbitRadius - 14,
      label,
      color,
      isPerfect ? `+${totalPoints}` : stepAdvance > 1 ? `${skippedCount} skipped` : undefined
    );

    this.shockwaves.push({
      x: target.x,
      y: target.y,
      radius: target.coreRadius,
      maxRadius: target.captureRadius + (isPerfect ? 26 : 6),
      life: isPerfect ? 0.42 : 0.28,
      maxLife: isPerfect ? 0.42 : 0.28,
      color,
    });

    this.spawnParticles(
      this.comet.x,
      this.comet.y,
      isPerfect ? 22 : 10,
      color,
      isPerfect ? 170 : 95
    );

    soundEngine.playSnap(isPerfect, this.streak);
    soundEngine.setOrbitMusicIntensity(this.streak);
    this.checkDuelTarget();

    if (this.customConstellation && target.index >= this.planets.length - 1) {
      this.score += 500;
      soundEngine.playSignalSolved();
      if (this.customVerifyMode && this.onVerifiedCallback) {
        this.state = 'PAUSED';
        this.onVerifiedCallback(this.score);
        return;
      }
      this.failureReason = 'complete';
      this.finishRun();
    }
  }

  private checkDuelTarget() {
    if (
      this.duelChallenge &&
      !this.duelBeatNotified &&
      this.score > this.duelChallenge.targetScore
    ) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.addCallout(this.comet.x, this.comet.y - 42, 'TARGET BEATEN!', '#10B981');
    }
  }

  private triggerCrash(reason: 'drift' | 'collapse', x: number, y: number) {
    if (this.gameOverTimer >= 0) return;
    this.failureReason = reason;
    this.gameOverTimer = 0.48;
    this.shakeTime = 0.32;
    this.shakeIntensity = 9;
    this.flightLog.push('💥');

    this.spawnParticles(x, y, 36, '#FB7185', 220);
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius: 110,
      life: 0.45,
      maxLife: 0.45,
      color: '#FB7185',
    });

    soundEngine.playCrash();
  }

  reviveRun(): boolean {
    if (this.mode !== 'endless' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.gameOverTimer = -1;
    this.state = 'PLAYING';
    soundEngine.startOrbitMusic(this.streak);

    const safeIdx = Math.max(0, Math.min(this.planets.length - 1, this.planetsReached));
    const safePlanet = this.planets[safeIdx];
    if (safePlanet) {
      if (safePlanet.kind === 'unstable') {
        safePlanet.collapseElapsed = 0;
        safePlanet.kind = 'anchor';
      }
      this.comet.mode = 'ORBITING';
      this.comet.planetIndex = safePlanet.index;
      this.comet.launchPlanetIndex = safePlanet.index;
      this.comet.angle = -Math.PI * 0.5;
      this.comet.x = safePlanet.x;
      this.comet.y = safePlanet.y - safePlanet.orbitRadius;
      this.comet.vx = 0;
      this.comet.vy = 0;
      this.comet.trail = [];
      this.comet.trackingPlanetIndex = null;
      this.comet.boostedFlight = false;
      this.camX = safePlanet.x * 0.28;
      this.camY = safePlanet.y - 125;
      this.camZoom = 1;
      this.addCallout(safePlanet.x, safePlanet.y - safePlanet.orbitRadius - 24, 'ORBIT RESCUE!', '#38BDF8');
    }
    soundEngine.playSnap(true, Math.max(2, this.streak));
    this.emitHud();
    return true;
  }

  applyEndlessMagnetBoost(): boolean {
    if (this.mode !== 'endless' || this.boostUsed || this.state !== 'PLAYING' || this.gameOverTimer >= 0) {
      return false;
    }
    this.boostUsed = true;
    this.magnetCharges = 3;
    const p = this.planets[this.comet.planetIndex];
    if (p) {
      this.addCallout(p.x, p.y - p.orbitRadius - 22, 'GRAVITY MAGNET (3)', '#22D3EE');
    }
    soundEngine.playSignalReceiverLit();
    this.emitHud();
    return true;
  }

  private finishRun() {
    this.state = 'GAME_OVER';
    this.gameOverTimer = -1;
    const summaryNote =
      this.failureReason === 'complete'
        ? `Cleared ${this.customTitle || 'Custom Constellation'} (${this.planets.length} planets)!`
        : this.failureReason === 'collapse'
        ? `Planet ${this.comet.planetIndex} collapsed right under you`
        : this.planetsReached === 0
        ? 'Yeeted off Planet 0 on the very first tap'
        : `Drifted past Planet ${this.planetsReached + 1} into deep space`;

    this.callbacks.onGameOver({
      game: 'orbit',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: this.planetsReached,
      perfectSnaps: this.perfectSnaps,
      grazes: this.grazes,
      maxStreak: this.maxStreak,
      flightLog: [...this.flightLog],
      summaryNote,
      canRevive: !this.customConstellation && this.mode === 'endless' && !this.reviveUsed,
      isNewBest: false,
      failureReason: this.failureReason,
      duelChallenge: this.duelChallenge,
    });
  }

  private updateCamera(dt: number) {
    const activePlanet = this.planets[this.comet.planetIndex];
    const targetCamX =
      this.comet.mode === 'FLYING'
        ? this.comet.x * 0.35
        : (activePlanet?.x ?? 0) * 0.28;

    const lookAheadY = this.comet.mode === 'FLYING' ? -150 : -125;
    const targetCamY = this.comet.y + lookAheadY;

    const targetZoom = this.comet.mode === 'FLYING' ? (this.comet.boostedFlight ? 0.88 : 0.94) : 1.0;

    const smooth = 1 - Math.pow(0.002, dt);
    this.camX += (targetCamX - this.camX) * smooth;
    this.camY += (targetCamY - this.camY) * smooth;
    this.camZoom += (targetZoom - this.camZoom) * smooth;
  }

  private pushTrailPoint(boosted: boolean) {
    const palette = this.getStreakPalette(this.streak, boosted);
    const maxTrailLen = 24 + Math.min(20, (this.streak - 1) * 3);
    this.comet.trail.unshift({
      x: this.comet.x,
      y: this.comet.y,
      alpha: 1,
      boosted,
      rgb: palette.rgb,
    });
    while (this.comet.trail.length > maxTrailLen) {
      this.comet.trail.pop();
    }
  }

  private emitTrailParticles(dt: number, dirX: number, dirY: number, boosted: boolean) {
    const isFlying = this.comet.mode === 'FLYING';
    const interval = isFlying
      ? Math.max(0.011, 0.022 - this.streak * 0.0014)
      : Math.max(0.024, 0.048 - this.streak * 0.003);

    this.trailEmitAccum += dt;
    const palette = this.getStreakPalette(this.streak, boosted);
    const perpX = -dirY;
    const perpY = dirX;

    let emitted = 0;
    while (this.trailEmitAccum >= interval && emitted < 3) {
      this.trailEmitAccum -= interval;
      emitted += 1;

      const spread = (Math.random() - 0.5) * (isFlying ? 46 : 28);
      const backSpeed = (isFlying ? 55 : 24) + Math.random() * 35 + this.streak * 4;
      const life = (isFlying ? 0.34 : 0.26) + Math.random() * 0.22 + Math.min(0.16, this.streak * 0.02);
      const size = 1.6 + Math.random() * 1.9 + Math.min(1.4, (this.streak - 1) * 0.18);

      // On max streak (>= 8), occasionally mix cyan/rose prismatic sparks into the gold plasma
      let particleColor = palette.hex;
      let particleRgb = palette.rgb;
      if (this.streak >= 8 && Math.random() < 0.35) {
        const prism = Math.random() < 0.5
          ? { hex: '#38BDF8', rgb: '56, 189, 248' }
          : { hex: '#FB7185', rgb: '251, 113, 133' };
        particleColor = prism.hex;
        particleRgb = prism.rgb;
      }

      this.particles.push({
        x: this.comet.x - dirX * 4 + (Math.random() - 0.5) * 3,
        y: this.comet.y - dirY * 4 + (Math.random() - 0.5) * 3,
        vx: -dirX * backSpeed + perpX * spread,
        vy: -dirY * backSpeed + perpY * spread,
        life,
        maxLife: life,
        size,
        color: particleColor,
        rgb: particleRgb,
        glow: true,
      });
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    maxSpeed: number,
    rgb?: string,
    glow = false
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.25 + Math.random() * 0.75) * maxSpeed;
      const life = 0.28 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.8,
        color,
        rgb,
        glow,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string, subtext?: string) {
    this.callouts.push({
      id: this.nextCalloutId++,
      x,
      y,
      vy: -38,
      text,
      subtext,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private updateEffects(dt: number) {
    const trailLen = Math.max(1, this.comet.trail.length);
    for (let i = 0; i < this.comet.trail.length; i++) {
      this.comet.trail[i].alpha = Math.max(0, 1 - i / trailLen);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life) / sw.maxLife;
      sw.radius = sw.radius + (sw.maxRadius - sw.radius) * Math.min(1, dt * 8 + t * 0.15);
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private emitHud() {
    const planet = this.planets[this.comet.planetIndex];
    const unstableRatio =
      this.comet.mode === 'ORBITING' && planet?.kind === 'unstable' && planet.collapseDuration > 0
        ? Math.max(0, 1 - planet.collapseElapsed / planet.collapseDuration)
        : null;

    this.callbacks.onHudUpdate({
      score: this.score,
      streak: this.streak,
      planetsReached: this.planetsReached,
      perfectSnaps: this.perfectSnaps,
      grazes: this.grazes,
      currentPlanetKind: planet?.kind ?? 'anchor',
      unstableRatio,
      boostUsed: this.boostUsed,
      magnetCharges: this.magnetCharges,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private getWorldScale(): number {
    const baseScale = Math.min(this.viewHeight / 720, Math.max(this.viewWidth / 460, 0.78));
    return baseScale * this.camZoom;
  }

  private render() {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Deep cosmos gradient background
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.32, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    bgGrad.addColorStop(0, '#0E172E');
    bgGrad.addColorStop(0.55, '#080D1C');
    bgGrad.addColorStop(1, '#040710');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Parallax starfield
    for (const s of this.stars) {
      const sx = (((s.x - this.camX * s.parallax) % 1600) + 1600) % 1600 - 800 + w * 0.5;
      const sy = (((s.y - this.camY * s.parallax) % 1400) + 1400) % 1400 - 700 + h * 0.5;
      if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;

      const twinkle = 0.72 + 0.28 * Math.sin(this.elapsedTotal * 1.9 + s.twinklePhase);
      ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Apply camera transform
    const scale = this.getWorldScale();
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    ctx.save();
    ctx.translate(w * 0.5 + shakeX, h * 0.54 + shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-this.camX, -this.camY);

    // Render boundary corridor guides (subtle faint vertical rails at ±300)
    if (this.state === 'PLAYING') {
      const topY = this.camY - h / scale;
      const botY = this.camY + h / scale;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 12]);
      ctx.beginPath();
      ctx.moveTo(-300, topY);
      ctx.lineTo(-300, botY);
      ctx.moveTo(300, topY);
      ctx.lineTo(300, botY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Render planets within view window
    const visibleTop = this.camY - (h / scale) * 0.75;
    const visibleBottom = this.camY + (h / scale) * 0.75;

    for (const p of this.planets) {
      if (p.y < visibleTop - 140 || p.y > visibleBottom + 140) continue;
      this.renderPlanet(ctx, p);
    }

    // Render shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Render comet trajectory hint & comet itself (unless shattered)
    if (this.gameOverTimer < 0) {
      this.renderComet(ctx);
    }

    // Render particles (additive luminous glow pass for trail embers)
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const r = pt.size * (0.45 + alpha * 0.65);
      ctx.save();
      if (pt.glow && pt.rgb) {
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 3.1);
        halo.addColorStop(0, `rgba(${pt.rgb}, ${(alpha * 0.72).toFixed(3)})`);
        halo.addColorStop(0.45, `rgba(${pt.rgb}, ${(alpha * 0.24).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${pt.rgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Render world-space floating callouts
    for (const c of this.callouts) {
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 14px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.subtext) {
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(c.subtext, c.x, c.y + 15);
      }
      ctx.restore();
    }

    ctx.restore();

    // Horizontal edge danger vignette when flying near bounds
    if (this.state === 'PLAYING' && this.comet.mode === 'FLYING' && Math.abs(this.comet.x) > 215) {
      const ratio = Math.min(1, (Math.abs(this.comet.x) - 215) / 100);
      const isLeft = this.comet.x < 0;
      const edgeGrad = ctx.createLinearGradient(isLeft ? 0 : w, 0, isLeft ? 70 : w - 70, 0);
      edgeGrad.addColorStop(0, `rgba(251, 113, 133, ${(ratio * 0.35).toFixed(3)})`);
      edgeGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(isLeft ? 0 : w - 70, 0, 70, h);
    }

    ctx.restore();
  }

  private renderPlanet(ctx: CanvasRenderingContext2D, p: Planet) {
    const isCurrent = this.comet.planetIndex === p.index && this.comet.mode === 'ORBITING';

    // Drifter oscillation rail
    if (p.kind === 'drifter') {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.baseX - p.driftAmp, p.baseY);
      ctx.lineTo(p.baseX + p.driftAmp, p.baseY);
      ctx.stroke();
    }

    // Outer capture ring for unvisited targets
    if (!p.visited) {
      ctx.save();
      const displayCaptureR = this.magnetCharges > 0 ? p.captureRadius * 1.24 : p.captureRadius;
      ctx.strokeStyle = this.magnetCharges > 0
        ? 'rgba(34, 211, 238, 0.48)'
        : p.wasInGrazeZone
        ? 'rgba(56, 189, 248, 0.55)'
        : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = this.magnetCharges > 0 ? 1.8 : 1.25;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, displayCaptureR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle inner sweet-spot ring for Perfect Snap clarity
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.orbitRadius * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active orbit ring
    ctx.strokeStyle = isCurrent
      ? 'rgba(245, 158, 11, 0.45)'
      : p.visited
      ? 'rgba(100, 116, 139, 0.16)'
      : `${p.colorRing}55`;
    ctx.lineWidth = isCurrent ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Unstable countdown arc
    if (p.kind === 'unstable' && isCurrent && p.collapseDuration > 0) {
      const remainingRatio = Math.max(0, 1 - p.collapseElapsed / p.collapseDuration);
      ctx.strokeStyle = remainingRatio < 0.35 ? '#F43F5E' : '#FB7185';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(
        p.x,
        p.y,
        p.orbitRadius + 7,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * remainingRatio
      );
      ctx.stroke();
    }

    // Booster rotating chevron arcs
    if (p.kind === 'booster') {
      const spin = this.elapsedTotal * 2.4 * p.dir;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.coreRadius + 7, spin, spin + 1.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.coreRadius + 7, spin + Math.PI, spin + Math.PI + 1.1);
      ctx.stroke();
    }

    // Planet glow halo
    const glow = ctx.createRadialGradient(p.x, p.y, p.coreRadius * 0.2, p.x, p.y, p.coreRadius * 2.2);
    glow.addColorStop(0, `${p.colorPrimary}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.coreRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Planet core sphere with subtle shaded highlight
    const sphereGrad = ctx.createRadialGradient(
      p.x - p.coreRadius * 0.32,
      p.y - p.coreRadius * 0.32,
      p.coreRadius * 0.15,
      p.x,
      p.y,
      p.coreRadius
    );
    sphereGrad.addColorStop(0, '#FFFFFF');
    sphereGrad.addColorStop(0.28, p.colorPrimary);
    sphereGrad.addColorStop(1, '#0F172A');

    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.coreRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle planet index label on unvisited or current target
    if (p.index > 0 && (!p.visited || isCurrent)) {
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillText(String(p.index), p.x, p.y + 0.5);
    }
  }

  private renderComet(ctx: CanvasRenderingContext2D) {
    const activePlanet = this.planets[this.comet.planetIndex];
    const isBoosted =
      this.comet.mode === 'FLYING'
        ? this.comet.boostedFlight
        : activePlanet?.kind === 'booster';
    const palette = this.getStreakPalette(this.streak, isBoosted);

    // Tangent launch aim guide while orbiting (with Planet 0 lock-on onboarding cue)
    if (this.comet.mode === 'ORBITING' && this.state === 'PLAYING' && activePlanet) {
      const tx = -activePlanet.dir * Math.sin(this.comet.angle);
      const ty = activePlanet.dir * Math.cos(this.comet.angle);
      let isAimedAtNext = false;
      const nextPlanet = this.planets[this.comet.planetIndex + 1];
      if (this.planetsReached === 0 && nextPlanet) {
        const dx = nextPlanet.x - this.comet.x;
        const dy = nextPlanet.y - this.comet.y;
        const proj = dx * tx + dy * ty;
        if (proj > 0) {
          const perp = Math.abs(dx * -ty + dy * tx);
          isAimedAtNext = perp <= nextPlanet.captureRadius * 0.88;
        }
      }

      const rayLen = activePlanet.kind === 'booster' ? 140 : isAimedAtNext ? 150 : 105;
      const rayRgb = isAimedAtNext ? '52, 211, 153' : palette.rgb;

      const rayGrad = ctx.createLinearGradient(
        this.comet.x,
        this.comet.y,
        this.comet.x + tx * rayLen,
        this.comet.y + ty * rayLen
      );
      rayGrad.addColorStop(0, `rgba(${rayRgb}, 0.85)`);
      rayGrad.addColorStop(1, `rgba(${rayRgb}, 0)`);

      ctx.save();
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = isAimedAtNext ? 2.6 : 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(this.comet.x, this.comet.y);
      ctx.lineTo(this.comet.x + tx * rayLen, this.comet.y + ty * rayLen);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isAimedAtNext && nextPlanet) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.82)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(nextPlanet.x, nextPlanet.y, nextPlanet.captureRadius + 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '800 11px "Outfit", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#6EE7B7';
        ctx.fillText('TAP!', this.comet.x, this.comet.y - 16);
      }
      ctx.restore();
    }

    // Comet glowing ribbon trail (outer additive aura + crisp inner core)
    if (this.comet.trail.length > 1) {
      const widthBoost = 1 + Math.min(0.45, (this.streak - 1) * 0.06);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < this.comet.trail.length - 1; i++) {
        const curr = this.comet.trail[i];
        const next = this.comet.trail[i + 1];

        // Soft luminous outer aura
        ctx.strokeStyle = `rgba(${curr.rgb}, ${(curr.alpha * (curr.boosted ? 0.36 : 0.28)).toFixed(3)})`;
        ctx.lineWidth = Math.max(2.2, this.comet.visualRadius * 2.5 * widthBoost * curr.alpha);
        ctx.beginPath();
        ctx.moveTo(curr.x, curr.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();

        // Bright inner plasma filament
        ctx.strokeStyle = `rgba(${curr.rgb}, ${(curr.alpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.0, this.comet.visualRadius * 1.05 * curr.alpha);
        ctx.beginPath();
        ctx.moveTo(curr.x, curr.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Comet outer bloom tinted by active streak
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloomRadius = this.comet.visualRadius * (2.8 + Math.min(1.0, (this.streak - 1) * 0.14));
    const bloom = ctx.createRadialGradient(
      this.comet.x,
      this.comet.y,
      1,
      this.comet.x,
      this.comet.y,
      bloomRadius
    );
    bloom.addColorStop(0, `rgba(${palette.rgb}, 0.92)`);
    bloom.addColorStop(0.5, `rgba(${palette.rgb}, 0.28)`);
    bloom.addColorStop(1, `rgba(${palette.rgb}, 0)`);
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(this.comet.x, this.comet.y, bloomRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Comet crisp hot core
    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.arc(this.comet.x, this.comet.y, this.comet.visualRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}
