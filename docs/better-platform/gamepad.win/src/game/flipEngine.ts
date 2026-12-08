import { soundEngine } from './audio';
import { FlipBiome, FlipLevel, generateFlipLevel } from './levelGenerator';
import { getDailyNumber, getTodayUTCDateString, hashString } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface FlipHudSnapshot {
  score: number;
  level: number;
  totalDailyLevels: number;
  distance: number;
  coins: number;
  shieldActive: boolean;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface FlipEngineCallbacks {
  onHudUpdate: (hud: FlipHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface FlipCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const DAILY_LEVEL_COUNT = 5;

const BIOME_THEMES: Record<
  FlipBiome,
  { bgTop: string; bgBot: string; rail: string; accent: string; glow: string; grid: string }
> = {
  neon_loft: {
    bgTop: '#070D1D',
    bgBot: '#0F1B35',
    rail: '#1E293B',
    accent: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.25)',
    grid: 'rgba(56, 189, 248, 0.08)',
  },
  cyber_lab: {
    bgTop: '#0B081D',
    bgBot: '#181038',
    rail: '#241B4B',
    accent: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.25)',
    grid: 'rgba(167, 139, 250, 0.08)',
  },
  magma_foundry: {
    bgTop: '#16090B',
    bgBot: '#291114',
    rail: '#3A191C',
    accent: '#FB7185',
    glow: 'rgba(251, 113, 133, 0.25)',
    grid: 'rgba(251, 113, 133, 0.08)',
  },
  mint_station: {
    bgTop: '#051514',
    bgBot: '#0A2724',
    rail: '#133A35',
    accent: '#34D399',
    glow: 'rgba(52, 211, 153, 0.25)',
    grid: 'rgba(52, 211, 153, 0.08)',
  },
};

const RUNNER_PALETTES: Record<string, { body: string; visor: string; trail: string }> = {
  volt: { body: '#38BDF8', visor: '#F8FAFC', trail: '#7DD3FC' },
  cyber: { body: '#A78BFA', visor: '#34D399', trail: '#C4B5FD' },
  magma: { body: '#FB7185', visor: '#FDE047', trail: '#FDA4AF' },
  phantom: { body: '#E2E8F0', visor: '#22D3EE', trail: '#94A3B8' },
};

export class FlipStickEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: FlipEngineCallbacks;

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

  private runnerSkin = 'volt';
  private levelIndex = 1;
  private levelData!: FlipLevel;

  // Player physics in logical world coordinates
  private playerX = 120;
  private playerY = 478;
  private playerVy = 0;
  private gravityDir: 1 | -1 = 1; // 1 = down (floor), -1 = up (ceiling)
  private grounded = true;
  private squash = 1;
  private speedBoostTimer = 0;
  private shieldHits = 0;
  private shieldTimer = 0;
  private invulnTimer = 0;

  private score = 0;
  private totalDistance = 0;
  private coinsCollected = 0;
  private flipsCount = 0;
  private flipLog: string[] = [];
  private boostUsed = false;
  private reviveUsed = false;

  private trail: Array<{ x: number; y: number; alpha: number }> = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: FlipCallout[] = [];
  private elapsed = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private stageBannerTimer = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: FlipEngineCallbacks, initialRunnerSkin = 'volt') {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Flip & Stick');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.runnerSkin = initialRunnerSkin;
    this.levelData = generateFlipLevel(hashString(`flip-preview:${this.dailyDate}`), 1);
    this.playerY = this.levelData.bottomY - 16;
    this.resize();
    this.startLoop();
  }

  public setRunnerSkin(skin: string): void {
    this.runnerSkin = RUNNER_PALETTES[skin] ? skin : 'volt';
  }

  public resize(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect?.width ?? window.innerWidth));
    const h = Math.max(480, Math.floor(rect?.height ?? window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewWidth = w;
    this.viewHeight = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public startRun(mode: GameMode, duel?: DuelChallenge | null): void {
    this.mode = mode;
    this.duelChallenge = duel ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (mode === 'daily') {
      this.seed = hashString(`gamepad-win:${this.dailyDate}:flip`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.levelIndex = 1;
    this.score = 0;
    this.totalDistance = 0;
    this.coinsCollected = 0;
    this.flipsCount = 0;
    this.flipLog = [];
    this.boostUsed = false;
    this.reviveUsed = false;
    this.shieldHits = 0;
    this.shieldTimer = 0;
    this.invulnTimer = 0;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];

    this.loadStage(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  private loadStage(stageNum: number): void {
    this.levelIndex = stageNum;
    this.levelData = generateFlipLevel(this.seed, stageNum);
    this.playerX = 120;
    this.gravityDir = 1;
    this.playerY = this.levelData.bottomY - 16;
    this.playerVy = 0;
    this.grounded = true;
    this.squash = 1;
    this.speedBoostTimer = 0;
    this.trail = [];
    this.stageBannerTimer = 1.65;
    this.callouts.push({
      x: this.playerX + 60,
      y: (this.levelData.topY + this.levelData.bottomY) * 0.5 - 24,
      vy: -18,
      text: `STAGE ${stageNum}`,
      color: BIOME_THEMES[this.levelData.biome].accent,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  public pause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    }
  }

  public resume(): void {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
  }

  public returnToMenu(): void {
    this.state = 'TITLE_MENU';
    this.levelData = generateFlipLevel(hashString(`flip-preview:${this.dailyDate}`), 1);
    this.playerX = 120;
    this.playerY = this.levelData.bottomY - 16;
  }

  public flipGravity(): void {
    if (this.state !== 'PLAYING') return;
    this.gravityDir = this.gravityDir === 1 ? -1 : 1;
    this.grounded = false;
    this.playerVy = this.gravityDir * 1240;
    this.squash = 1.35;
    this.flipsCount += 1;
    if (this.flipLog.length < 18) {
      this.flipLog.push('⚡');
    }
    soundEngine.playFlipGravity(this.gravityDir === -1);

    const palette = RUNNER_PALETTES[this.runnerSkin] ?? RUNNER_PALETTES.volt;
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(angle) * spd - 40,
        vy: Math.sin(angle) * spd,
        life: 0.35,
        maxLife: 0.35,
        size: 3 + Math.random() * 2,
        color: palette.trail,
        glow: true,
      });
    }
    this.emitHud();
  }

  public applyEndlessShieldBoost(): boolean {
    if (this.mode !== 'endless' || this.state !== 'PLAYING' || this.boostUsed) return false;
    this.boostUsed = true;
    this.shieldHits = 1;
    this.shieldTimer = 8.0;
    this.shockwaves.push({
      x: this.playerX,
      y: this.playerY,
      radius: 10,
      maxRadius: 72,
      life: 0.45,
      maxLife: 0.45,
      color: '#38BDF8',
    });
    this.callouts.push({
      x: this.playerX,
      y: this.playerY - 36,
      vy: -32,
      text: 'PHASE SHIELD!',
      color: '#38BDF8',
      life: 1.1,
      maxLife: 1.1,
    });
    this.emitHud();
    return true;
  }

  public reviveRun(): void {
    if (this.mode !== 'endless' || this.reviveUsed || this.state !== 'GAME_OVER') return;
    this.reviveUsed = true;
    this.invulnTimer = 2.4;
    this.gravityDir = 1;
    this.playerY = this.levelData.bottomY - 16;
    this.playerVy = 0;
    this.grounded = true;
    // Clear hazards right on top of player so respawn is 100% fair
    for (const obs of this.levelData.obstacles) {
      if (obs.kind !== 'boost' && Math.abs(obs.x - this.playerX) < 120) {
        obs.x -= 220;
      }
    }
    this.state = 'PLAYING';
    this.lastTimestamp = performance.now();
    this.callouts.push({
      x: this.playerX,
      y: this.playerY - 40,
      vy: -30,
      text: 'REVIVED!',
      color: '#34D399',
      life: 1.1,
      maxLife: 1.1,
    });
    this.emitHud();
  }

  public getState(): GameState {
    return this.state;
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public destroy(): void {
    this.stopLoop();
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private emitHud(): void {
    if (this.duelChallenge && !this.duelBeatNotified && this.score > this.duelChallenge.targetScore) {
      this.duelBeatNotified = true;
    }
    this.callbacks.onHudUpdate({
      score: Math.round(this.score),
      level: this.levelIndex,
      totalDailyLevels: DAILY_LEVEL_COUNT,
      distance: Math.round(this.totalDistance),
      coins: this.coinsCollected,
      shieldActive: this.shieldHits > 0 || this.shieldTimer > 0 || this.invulnTimer > 0,
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    if (this.state === 'TITLE_MENU') {
      // Gentle attract runner animation
      this.playerX = (this.playerX + 190 * dt) % (this.levelData.length - 300);
      if (this.playerX < 100) this.playerX = 120;
      return;
    }

    if (this.state !== 'PLAYING') return;

    if (this.stageBannerTimer > 0) this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.shieldTimer <= 0) this.shieldHits = 0;
    }
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);

    const speedMult = this.speedBoostTimer > 0 ? 1.32 : 1.0;
    const vx = this.levelData.speed * speedMult;
    const dx = vx * dt;
    this.playerX += dx;
    this.totalDistance += dx * 0.1;
    this.score += dx * 0.085;

    // Vertical gravity snap
    if (!this.grounded) {
      this.playerVy += this.gravityDir * 2800 * dt;
      this.playerY += this.playerVy * dt;
      if (this.gravityDir === 1 && this.playerY >= this.levelData.bottomY - 16) {
        this.playerY = this.levelData.bottomY - 16;
        this.playerVy = 0;
        this.grounded = true;
        this.squash = 0.72;
      } else if (this.gravityDir === -1 && this.playerY <= this.levelData.topY + 16) {
        this.playerY = this.levelData.topY + 16;
        this.playerVy = 0;
        this.grounded = true;
        this.squash = 0.72;
      }
    }
    this.squash += (1 - this.squash) * Math.min(1, dt * 14);

    // Trail
    this.trail.unshift({ x: this.playerX, y: this.playerY, alpha: 0.9 });
    if (this.trail.length > 16) this.trail.pop();
    for (const pt of this.trail) {
      pt.alpha *= 0.88;
    }

    // Coins
    const px = this.playerX;
    const py = this.playerY;
    const pr = 13;
    for (const coin of this.levelData.coins) {
      if (coin.collected) continue;
      if (Math.hypot(px - coin.x, py - coin.y) < pr + 13) {
        coin.collected = true;
        this.coinsCollected += 1;
        this.score += 30;
        if (this.flipLog.length < 18) this.flipLog.push('🪙');
        soundEngine.playFlipCoin();
        this.callouts.push({
          x: coin.x,
          y: coin.y - 16,
          vy: -36,
          text: '+30',
          color: '#FDE047',
          life: 0.6,
          maxLife: 0.6,
        });
      }
    }

    // Obstacles
    for (const obs of this.levelData.obstacles) {
      let ox = obs.x;
      let oy = obs.y;
      if (obs.kind === 'vacuum' && obs.patrolRange) {
        ox += Math.sin(this.elapsed * (obs.patrolSpeed ?? 2) + (obs.patrolPhase ?? 0)) * obs.patrolRange;
      } else if (obs.kind === 'saw' && obs.patrolRange) {
        oy += Math.sin(this.elapsed * (obs.patrolSpeed ?? 2.2) + (obs.patrolPhase ?? 0)) * obs.patrolRange;
      }

      if (obs.kind === 'laser' && obs.pulsePeriod) {
        const phase = ((this.elapsed + (obs.pulseOffset ?? 0)) % obs.pulsePeriod) / obs.pulsePeriod;
        if (phase > 0.62) continue; // Laser off window!
      }

      const halfW = obs.w * 0.5;
      if (obs.kind === 'boost') {
        if (px + pr > ox - halfW && px - pr < ox + halfW && py + pr > oy && py - pr < oy + obs.h) {
          if (this.speedBoostTimer <= 0.1) {
            this.speedBoostTimer = 1.4;
            this.score += 65;
            soundEngine.playFlipCoin();
            this.callouts.push({
              x: ox,
              y: oy - 24,
              vy: -35,
              text: 'TURBO +65',
              color: '#34D399',
              life: 0.85,
              maxLife: 0.85,
            });
          }
        }
        continue;
      }

      let hit = false;
      if (obs.kind === 'saw') {
        hit = Math.hypot(px - ox, py - oy) < pr + obs.w * 0.42;
      } else {
        const closestX = Math.max(ox - halfW + 4, Math.min(px, ox + halfW - 4));
        const closestY = Math.max(oy + 4, Math.min(py, oy + obs.h - 4));
        hit = Math.hypot(px - closestX, py - closestY) < pr;
      }

      if (hit) {
        if (this.invulnTimer > 0) continue;
        if (this.shieldHits > 0 || this.shieldTimer > 0) {
          this.shieldHits = 0;
          this.shieldTimer = 0;
          this.invulnTimer = 1.25;
          this.shakeTime = 0.22;
          this.shakeIntensity = 6;
          this.shockwaves.push({
            x: px,
            y: py,
            radius: 12,
            maxRadius: 88,
            life: 0.4,
            maxLife: 0.4,
            color: '#38BDF8',
          });
          this.callouts.push({
            x: px,
            y: py - 30,
            vy: -40,
            text: 'SHIELD SAVED!',
            color: '#38BDF8',
            life: 0.9,
            maxLife: 0.9,
          });
          this.emitHud();
          continue;
        }

        // Crash!
        this.triggerCrash(obs.kind === 'vacuum' ? '🤖' : '💥');
        return;
      }
    }

    // Update particles, shockwaves, callouts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    // Check portal finish
    if (this.playerX >= this.levelData.length) {
      this.score += 220 + this.levelIndex * 35;
      if (this.flipLog.length < 18) this.flipLog.push('🏁');
      soundEngine.playSignalSolved();
      if (this.mode === 'daily' && this.levelIndex >= DAILY_LEVEL_COUNT) {
        this.score += 300;
        this.finishRun('complete');
        return;
      }
      this.loadStage(this.levelIndex + 1);
    }

    this.emitHud();
  }

  private triggerCrash(emoji: string): void {
    soundEngine.playCrash();
    this.shakeTime = 0.35;
    this.shakeIntensity = 9;
    if (this.flipLog.length < 18) this.flipLog.push(emoji);
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 220;
      this.particles.push({
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55,
        maxLife: 0.55,
        size: 3 + Math.random() * 4,
        color: '#FB7185',
        glow: true,
      });
    }
    this.finishRun('collision');
  }

  private finishRun(reason: 'collision' | 'complete'): void {
    this.state = 'GAME_OVER';
    const finalScore = Math.round(this.score);
    this.callbacks.onGameOver({
      game: 'flip',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: finalScore,
      planetsReached: this.levelIndex,
      perfectSnaps: this.coinsCollected,
      grazes: 0,
      maxStreak: this.levelIndex,
      flightLog: [],
      failureReason: reason === 'complete' ? 'complete' : 'overrun',
      flipLevel: this.levelIndex,
      flipDistance: Math.round(this.totalDistance),
      flipFlips: this.flipsCount,
      flipLog: this.flipLog.slice(0, 12),
      summaryNote:
        reason === 'complete'
          ? `Cleared all ${DAILY_LEVEL_COUNT} Flip & Stick stages with ${this.coinsCollected} coins.`
          : `Reached Stage ${this.levelIndex} (${Math.round(this.totalDistance)}m) across ${this.flipsCount} flips.`,
      canRevive: this.mode === 'endless' && !this.reviveUsed && reason !== 'complete',
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.viewWidth;
    const h = this.viewHeight;
    const theme = BIOME_THEMES[this.levelData.biome];

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Scale logical corridor height (topY=74..bottomY=506 -> span 432) cleanly to viewport
    const corridorSpan = 580;
    const scale = Math.min(w / 460, h / corridorSpan);
    const offsetY = (h - corridorSpan * scale) * 0.5;
    const camX = this.playerX - Math.min(w / scale * 0.28, 130);

    ctx.save();
    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }
    ctx.translate(0, offsetY);
    ctx.scale(scale, scale);

    const viewLogicalW = w / scale;

    // Parallax blueprint grid inside corridor
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    const gridSpacing = 70;
    const startGridX = Math.floor(camX / gridSpacing) * gridSpacing;
    for (let gx = startGridX; gx < camX + viewLogicalW + gridSpacing; gx += gridSpacing) {
      const sx = gx - camX;
      ctx.beginPath();
      ctx.moveTo(sx, this.levelData.topY);
      ctx.lineTo(sx, this.levelData.bottomY);
      ctx.stroke();
    }
    for (let gy = this.levelData.topY + 72; gy < this.levelData.bottomY; gy += 72) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(viewLogicalW, gy);
      ctx.stroke();
    }

    // Ceiling & floor rails
    ctx.fillStyle = theme.rail;
    ctx.fillRect(0, this.levelData.topY - 26, viewLogicalW, 26);
    ctx.fillRect(0, this.levelData.bottomY, viewLogicalW, 26);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, this.levelData.topY);
    ctx.lineTo(viewLogicalW, this.levelData.topY);
    ctx.moveTo(0, this.levelData.bottomY);
    ctx.lineTo(viewLogicalW, this.levelData.bottomY);
    ctx.stroke();

    // Finish portal gate
    const portalScreenX = this.levelData.length - camX;
    if (portalScreenX > -60 && portalScreenX < viewLogicalW + 80) {
      const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 5);
      ctx.save();
      ctx.fillStyle = `rgba(52, 211, 153, ${0.18 * pulse})`;
      ctx.fillRect(portalScreenX - 18, this.levelData.topY, 36, this.levelData.bottomY - this.levelData.topY);
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(portalScreenX, this.levelData.topY);
      ctx.lineTo(portalScreenX, this.levelData.bottomY);
      ctx.stroke();
      ctx.fillStyle = '#ECFDF5';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PORTAL', portalScreenX, (this.levelData.topY + this.levelData.bottomY) * 0.5);
      ctx.restore();
    }

    // Coins
    for (const coin of this.levelData.coins) {
      if (coin.collected) continue;
      const cx = coin.x - camX;
      if (cx < -30 || cx > viewLogicalW + 30) continue;
      const bob = Math.sin(this.elapsed * 5 + coin.id) * 3;
      ctx.save();
      ctx.translate(cx, coin.y + bob);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#713F12';
      ctx.fillRect(-2, -4, 4, 8);
      ctx.restore();
    }

    // Obstacles
    for (const obs of this.levelData.obstacles) {
      let ox = obs.x;
      let oy = obs.y;
      if (obs.kind === 'vacuum' && obs.patrolRange) {
        ox += Math.sin(this.elapsed * (obs.patrolSpeed ?? 2) + (obs.patrolPhase ?? 0)) * obs.patrolRange;
      } else if (obs.kind === 'saw' && obs.patrolRange) {
        oy += Math.sin(this.elapsed * (obs.patrolSpeed ?? 2.2) + (obs.patrolPhase ?? 0)) * obs.patrolRange;
      }

      const sx = ox - camX;
      if (sx < -90 || sx > viewLogicalW + 90) continue;

      if (obs.kind === 'spike') {
        const count = Math.max(1, Math.round((obs.w - 10) / 34));
        const spikeW = obs.w / count;
        ctx.fillStyle = '#FB7185';
        ctx.strokeStyle = '#FFE4E6';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < count; i++) {
          const x0 = sx - obs.w * 0.5 + i * spikeW;
          ctx.beginPath();
          if (obs.side === 'floor') {
            ctx.moveTo(x0, oy + obs.h);
            ctx.lineTo(x0 + spikeW * 0.5, oy);
            ctx.lineTo(x0 + spikeW, oy + obs.h);
          } else {
            ctx.moveTo(x0, oy);
            ctx.lineTo(x0 + spikeW * 0.5, oy + obs.h);
            ctx.lineTo(x0 + spikeW, oy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (obs.kind === 'vacuum') {
        // Quirky patrolling robot vacuum!
        ctx.save();
        ctx.translate(sx, oy + obs.h * 0.5);
        if (obs.side === 'ceiling') ctx.scale(1, -1);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(-obs.w * 0.5, -obs.h * 0.4, obs.w, obs.h * 0.85, 12);
        ctx.fill();
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Blinking anger LED + bumper glow
        const blink = Math.sin(this.elapsed * 8 + obs.id) > 0;
        ctx.fillStyle = blink ? '#F43F5E' : '#FBBF24';
        ctx.beginPath();
        ctx.arc(0, -obs.h * 0.12, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Spinning sweeper wheel
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(-obs.w * 0.28, obs.h * 0.35, 6, 0, Math.PI * 2);
        ctx.arc(obs.w * 0.28, obs.h * 0.35, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (obs.kind === 'saw') {
        ctx.save();
        ctx.translate(sx, oy);
        ctx.rotate(this.elapsed * 6.5);
        ctx.fillStyle = '#E11D48';
        for (let t = 0; t < 8; t++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(14, -4);
          ctx.lineTo(24, 0);
          ctx.lineTo(14, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (obs.kind === 'laser') {
        const period = obs.pulsePeriod ?? 2.2;
        const phase = ((this.elapsed + (obs.pulseOffset ?? 0)) % period) / period;
        const active = phase <= 0.62;
        ctx.save();
        if (active) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
          ctx.fillRect(sx - 10, oy, 20, obs.h);
          ctx.fillStyle = '#FB7185';
          ctx.fillRect(sx - 4, oy, 8, obs.h);
        } else {
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(sx, oy);
          ctx.lineTo(sx, oy + obs.h);
          ctx.stroke();
        }
        ctx.restore();
      } else if (obs.kind === 'boost') {
        ctx.fillStyle = '#10B981';
        ctx.fillRect(sx - obs.w * 0.5, oy, obs.w, obs.h);
        ctx.fillStyle = '#A7F3D0';
        ctx.fillRect(sx - obs.w * 0.35, oy + 3, obs.w * 0.7, 4);
      }
    }

    // Runner trail
    const palette = RUNNER_PALETTES[this.runnerSkin] ?? RUNNER_PALETTES.volt;
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const tx = t.x - camX;
      ctx.fillStyle = palette.trail;
      ctx.globalAlpha = t.alpha * 0.35;
      const r = Math.max(3, 11 - i * 0.55);
      ctx.beginPath();
      ctx.arc(tx, t.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player character
    const px = this.playerX - camX;
    const py = this.playerY;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(2 - this.squash, this.squash);
    if (this.invulnTimer > 0 && Math.floor(this.elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Shield bubble
    if (this.shieldHits > 0 || this.shieldTimer > 0 || this.invulnTimer > 0) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Body + visor + little stride legs
    const stride = this.grounded ? Math.sin(this.elapsed * 22) * 5 : 4;
    ctx.strokeStyle = palette.body;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 8 * this.gravityDir);
    ctx.lineTo(-4 - stride, 15 * this.gravityDir);
    ctx.moveTo(4, 8 * this.gravityDir);
    ctx.lineTo(4 + stride, 15 * this.gravityDir);
    ctx.stroke();

    ctx.fillStyle = palette.body;
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 7);
    ctx.fill();

    // Visor
    ctx.fillStyle = palette.visor;
    ctx.beginPath();
    ctx.roundRect(1, -6 * this.gravityDir - 3, 10, 6, 3);
    ctx.fill();
    ctx.restore();

    // Shockwaves & particles
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = sw.life / sw.maxLife;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x - camX, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / c.maxLife);
      ctx.fillStyle = c.color;
      ctx.font = '800 15px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x - camX, c.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
