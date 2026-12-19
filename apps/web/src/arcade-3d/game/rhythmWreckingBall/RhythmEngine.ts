import { rhythmAudio } from './RhythmAudio';
import {
  generateDailyTrack,
  generateEndlessTrack,
  getTodayKey,
  loadRhythmProfile,
  RHYTHM_TRACKS,
  saveRhythmProfile,
} from './tracks';
import {
  BallShotKind,
  BeatRating,
  BELT_START_X,
  BELT_Y,
  DANGER_X,
  DebrisParticleFx,
  GoldCoinFx,
  MAX_SHIELDS,
  RhythmBallRuntime,
  RhythmCalloutFx,
  RhythmHudSnapshot,
  RhythmMode,
  RhythmPhase,
  RhythmRenderSnapshot,
  RhythmSaveProfile,
  ShockRingFx,
  StackBlockRuntime,
  StackBlockStyle,
  TrackSpec,
  TURRET_X,
  TURRET_Y,
  WORLD_H,
  WORLD_W,
} from './types';

const GRAVITY = 860;
const FIXED_DT = 1 / 120;
const EQ_COUNT = 14;

const STYLE_STATS: Record<
  StackBlockStyle,
  { hp: number; mass: number; points: number; color: string; armored?: boolean }
> = {
  cyan: { hp: 36, mass: 1.0, points: 110, color: '#22d3ee' },
  amber: { hp: 44, mass: 1.15, points: 130, color: '#f59e0b' },
  violet: { hp: 54, mass: 1.35, points: 160, color: '#c084fc' },
  basalt: { hp: 92, mass: 2.3, points: 210, color: '#64748b' },
  armored: { hp: 108, mass: 3.1, points: 320, color: '#fbbf24', armored: true },
  bass_core: { hp: 32, mass: 0.95, points: 300, color: '#facc15' },
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class RhythmEngine {
  private mode: RhythmMode = 'tracks';
  private phase: RhythmPhase = 'ready';
  private track: TrackSpec = RHYTHM_TRACKS[0];
  private trackIndex = 0;
  private profile: RhythmSaveProfile = loadRhythmProfile();

  // Beat clock
  private songTime = 0;
  private lastEighthIndex = -1;
  private lastQuarterBeatFired = -1;
  private manualFiredQuarterIndex = -1;
  private beatPulse = 0;
  private downbeatPulse = 0;
  private beltOffset = 0;
  private eqBars: number[] = Array(EQ_COUNT).fill(0.18);

  // Turret aiming
  private aimAngle = -0.26; // radians pointing right & slightly upward
  private turretRecoil = 0;

  // Waves & score
  private waveCurrent = 0;
  private nextWaveBeat = 1;
  private nextStackId = 1;
  private nextBlockId = 1;
  private nextBallId = 1;
  private nextCoinId = 1;
  private nextCalloutId = 1;
  private coinChimeCounter = 0;

  private shields = MAX_SHIELDS;
  private score = 0;
  private goldCoins = 0;
  private beatStreak = 0;
  private bestStreakThisRun = 0;
  private comboMeter = 0; // 0..100
  private shockwavesFired = 0;
  private blocksToppled = 0;
  private lastRating: BeatRating | '' = '';
  private lastRatingSeq = 0;
  private outcomeBanner = '';

  // Entities
  private blocks: StackBlockRuntime[] = [];
  private balls: RhythmBallRuntime[] = [];
  private shockRings: ShockRingFx[] = [];
  private coins: GoldCoinFx[] = [];
  private particles: DebrisParticleFx[] = [];
  private callouts: RhythmCalloutFx[] = [];

  // FX
  private time = 0;
  private accumulator = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashAlpha = 0;
  private flashColor = '#ffffff';
  private dangerFlash = 0;
  private clearHoldTimer = 0;
  private hitStopTimer = 0;
  private lastArmorHintTime = -10;

  private onHudChange?: (hud: RhythmHudSnapshot) => void;
  private hudEmitAccum = 0;

  constructor(onHudChange?: (hud: RhythmHudSnapshot) => void) {
    this.onHudChange = onHudChange;
    this.loadTrack(0, false);
  }

  public getProfile(): RhythmSaveProfile {
    return { ...this.profile };
  }

  public loadTrack(index: number, autoStart = false): void {
    const safeIdx = clamp(index, 0, RHYTHM_TRACKS.length - 1);
    this.mode = 'tracks';
    this.trackIndex = safeIdx;
    this.setupTrack(RHYTHM_TRACKS[safeIdx], autoStart);
  }

  public loadDaily(autoStart = false): void {
    this.mode = 'daily';
    this.trackIndex = 0;
    this.setupTrack(generateDailyTrack(), autoStart);
  }

  public loadEndless(autoStart = false): void {
    this.mode = 'endless';
    this.trackIndex = 0;
    this.setupTrack(generateEndlessTrack(), autoStart);
  }

  public restart(autoStart = true): void {
    this.setupTrack(this.track, autoStart);
  }

  public nextTrack(): void {
    if (this.mode === 'tracks') {
      const next = (this.trackIndex + 1) % RHYTHM_TRACKS.length;
      this.loadTrack(next, true);
    } else {
      this.restart(true);
    }
  }

  private setupTrack(spec: TrackSpec, autoStart: boolean): void {
    this.track = spec;
    this.phase = autoStart ? 'playing' : 'ready';
    this.songTime = 0;
    this.lastEighthIndex = -1;
    this.lastQuarterBeatFired = -1;
    this.manualFiredQuarterIndex = -1;
    this.beatPulse = 0;
    this.downbeatPulse = 0;
    this.beltOffset = 0;
    this.eqBars = Array(EQ_COUNT).fill(0.18);
    this.aimAngle = -0.24;
    this.turretRecoil = 0;

    this.waveCurrent = 0;
    this.nextWaveBeat = 1;
    this.nextStackId = 1;
    this.nextBlockId = 1;
    this.nextBallId = 1;
    this.nextCoinId = 1;
    this.nextCalloutId = 1;

    this.shields = MAX_SHIELDS;
    this.score = 0;
    this.goldCoins = 0;
    this.beatStreak = 0;
    this.bestStreakThisRun = 0;
    this.comboMeter = 0;
    this.shockwavesFired = 0;
    this.blocksToppled = 0;
    this.lastRating = '';
    this.outcomeBanner = '';

    this.blocks = [];
    this.balls = [];
    this.shockRings = [];
    this.coins = [];
    this.particles = [];
    this.callouts = [];
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.dangerFlash = 0;
    this.clearHoldTimer = 0;
    this.hitStopTimer = 0;
    this.lastArmorHintTime = -10;

    // Seed an opening showcase stack already rolling on the belt for immediate visual presence!
    this.spawnWaveStack(1, 1060);
    this.waveCurrent = 1;
    this.nextWaveBeat = this.track.beatsPerWave;

    if (autoStart) {
      rhythmAudio.unlock();
    }
    this.emitHud();
  }

  public startTrack(): void {
    rhythmAudio.unlock();
    if (this.phase === 'ready' || this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    } else if (this.phase === 'victory' || this.phase === 'defeat') {
      this.restart(true);
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    } else if (this.phase === 'paused') {
      rhythmAudio.unlock();
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public toggleMute(): boolean {
    const muted = rhythmAudio.toggleMute();
    this.emitHud();
    return muted;
  }

  // ---- Aiming & Rhythm Input ----

  public setAimTowards(worldX: number, worldY: number): void {
    const dx = Math.max(40, worldX - TURRET_X);
    const dy = worldY - TURRET_Y;
    this.aimAngle = clamp(Math.atan2(dy, dx), -0.92, 0.24);
  }

  public adjustAim(deltaRad: number): void {
    this.aimAngle = clamp(this.aimAngle + deltaRad, -0.92, 0.24);
  }

  /**
   * Player taps/clicks/presses Space to fire on the beat!
   * Hitting the Downbeat (Beat 1 of any 4-beat bar) launches a SUPER-HEAVY SHOCKWAVE BALL!
   */
  public triggerRhythmFire(worldX?: number, worldY?: number): void {
    if (worldX !== undefined && worldY !== undefined) {
      this.setAimTowards(worldX, worldY);
    }

    rhythmAudio.unlock();
    if (this.phase === 'ready') {
      this.phase = 'playing';
      this.emitHud();
      return;
    }
    if (this.phase !== 'playing') return;

    const beatDur = 60 / this.track.bpm;
    const totalBeats = this.songTime / beatDur;
    const nearestBeatIdx = Math.round(totalBeats);
    const beatDeltaSec = Math.abs(totalBeats - nearestBeatIdx) * beatDur;

    // Prevent double-tapping the exact same beat window
    if (nearestBeatIdx === this.manualFiredQuarterIndex) {
      return;
    }

    const nearestBeatInBar = ((nearestBeatIdx % 4) + 4) % 4;
    const downbeatWindow = 0.175;
    const syncWindow = 0.155;

    if (nearestBeatInBar === 0 && beatDeltaSec <= downbeatWindow) {
      // DOWNBEAT HIT! Super-heavy shockwave wrecking ball!
      this.manualFiredQuarterIndex = nearestBeatIdx;
      this.lastQuarterBeatFired = Math.max(this.lastQuarterBeatFired, nearestBeatIdx);
      this.beatStreak += 2;
      this.bestStreakThisRun = Math.max(this.bestStreakThisRun, this.beatStreak);
      this.comboMeter = clamp(this.comboMeter + 30, 0, 100);
      this.shockwavesFired++;
      this.setRating('DOWNBEAT SHOCKWAVE!');

      this.fireBall('shockwave');
      this.addShake(11);
      this.flashColor = '#facc15';
      this.flashAlpha = 0.18;
      this.spawnCallout(
        TURRET_X + 120,
        TURRET_Y - 70,
        'DOWNBEAT SHOCKWAVE!',
        `STREAK ×${this.beatStreak}`,
        '#facc15',
        1.15
      );
    } else if (beatDeltaSec <= syncWindow) {
      // ON-BEAT SYNC HIT (Beats 2, 3, or 4)
      this.manualFiredQuarterIndex = nearestBeatIdx;
      this.lastQuarterBeatFired = Math.max(this.lastQuarterBeatFired, nearestBeatIdx);
      this.beatStreak += 1;
      this.bestStreakThisRun = Math.max(this.bestStreakThisRun, this.beatStreak);
      this.comboMeter = clamp(this.comboMeter + 17, 0, 100);
      this.setRating(beatDeltaSec <= 0.075 ? 'PERFECT BEAT' : 'GOOD SYNC');

      this.fireBall('synced');
      this.spawnCallout(
        TURRET_X + 105,
        TURRET_Y - 62,
        beatDeltaSec <= 0.075 ? 'PERFECT BEAT!' : 'GOOD SYNC!',
        `STREAK ×${this.beatStreak}`,
        '#38bdf8',
        0.95
      );
    } else {
      // OFF-BEAT TAP — gentle streak penalty, still fires a light shot
      this.beatStreak = Math.floor(this.beatStreak * 0.4);
      this.comboMeter = Math.max(0, this.comboMeter - 16);
      this.setRating('OFF-BEAT');
      this.fireBall('auto');
      this.spawnCallout(
        TURRET_X + 95,
        TURRET_Y - 56,
        'OFF-BEAT',
        'WAIT FOR PULSE',
        '#fb7185',
        0.82
      );
    }

    this.emitHud();
  }

  private setRating(rating: BeatRating): void {
    this.lastRating = rating;
    this.lastRatingSeq++;
  }

  private isGoldRush(): boolean {
    return this.beatStreak >= 3 || this.comboMeter >= 65;
  }

  private getCoinMultiplier(): number {
    if (this.beatStreak >= 12) return 5;
    if (this.beatStreak >= 8) return 4;
    if (this.beatStreak >= 5) return 3;
    if (this.isGoldRush()) return 2;
    return 1;
  }

  private fireBall(kind: BallShotKind): void {
    const barrelLen = 68;
    const muzzleX = TURRET_X + Math.cos(this.aimAngle) * barrelLen;
    const muzzleY = TURRET_Y + Math.sin(this.aimAngle) * barrelLen;

    const speed = kind === 'shockwave' ? 1120 : kind === 'synced' ? 1020 : 860;
    const radius = kind === 'shockwave' ? 31 : kind === 'synced' ? 17 : 8.5;
    const mass = kind === 'shockwave' ? 6.2 : kind === 'synced' ? 2.3 : 0.45;

    this.balls.push({
      id: this.nextBallId++,
      kind,
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(this.aimAngle) * speed,
      vy: Math.sin(this.aimAngle) * speed,
      radius,
      mass,
      age: 0,
      active: true,
      shockwaveTriggered: false,
      trail: [{ x: muzzleX, y: muzzleY }],
    });

    this.turretRecoil = kind === 'shockwave' ? 1 : kind === 'synced' ? 0.65 : 0.42;

    if (kind === 'shockwave') {
      rhythmAudio.playShockwaveLaunch();
      this.shockRings.push({
        x: muzzleX,
        y: muzzleY,
        radius: 16,
        maxRadius: 115,
        color: '#facc15',
        alpha: 0.95,
        lineWidth: 5,
        delay: 0,
      });
      this.spawnDebris(muzzleX, muzzleY, '#facc15', 14);
      this.spawnDebris(muzzleX, muzzleY, '#f43f5e', 10);
    } else if (kind === 'synced') {
      rhythmAudio.playSyncedShot(this.beatStreak);
      this.spawnDebris(muzzleX, muzzleY, '#38bdf8', 8);
    } else {
      rhythmAudio.playTurretAutoShot();
      this.spawnDebris(muzzleX, muzzleY, '#94a3b8', 5);
    }
  }

  // ---- Main Loop ----

  public update(dtSec: number): void {
    const clamped = Math.min(dtSec, 0.05);
    this.time += clamped;

    if (this.phase === 'playing') {
      this.accumulator += clamped;
      while (this.accumulator >= FIXED_DT) {
        this.fixedStep(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    } else {
      // Gentle idle equalizer animation on ready/overlay screens
      for (let i = 0; i < EQ_COUNT; i++) {
        this.eqBars[i] = 0.14 + Math.abs(Math.sin(this.time * 2.8 + i * 0.5)) * 0.24;
      }
    }

    this.hudEmitAccum += clamped;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private fixedStep(dt: number): void {
    this.songTime += dt;
    const beatDur = 60 / this.track.bpm;
    const eighthDur = beatDur * 0.5;

    // Pulse & recoil decays
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4.2);
    this.downbeatPulse = Math.max(0, this.downbeatPulse - dt * 2.8);
    this.turretRecoil = Math.max(0, this.turretRecoil - dt * 5.2);
    this.dangerFlash = Math.max(0, this.dangerFlash - dt * 2.6);

    if (this.shakeMag > 0.1) {
      this.shakeMag *= Math.pow(0.014, dt);
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.5);
    }

    // Gentle combo meter decay if player stops syncing beats
    if (this.comboMeter > 0) {
      this.comboMeter = Math.max(0, this.comboMeter - dt * 3.8);
      if (this.comboMeter <= 0 && this.beatStreak > 0) {
        this.beatStreak = Math.max(0, this.beatStreak - 1);
      }
    }

    // Decay equalizer bars
    for (let i = 0; i < EQ_COUNT; i++) {
      this.eqBars[i] = Math.max(0.12, this.eqBars[i] - dt * 2.1);
    }

    // 1. Trigger Musical Eighth-Note Steps & Auto-Firing Quarter Beats (always stays locked to audio clock!)
    const curEighth = Math.floor(this.songTime / eighthDur);
    if (curEighth > this.lastEighthIndex) {
      this.lastEighthIndex = curEighth;
      this.onEighthStep(curEighth);
    }

    // Crisp impact hit-stop pauses physics briefly on monumental Downbeat Shockwaves while keeping audio locked
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // 2. Conveyor Belt movement with late-wave surge for rising urgency!
    const waveSurge =
      this.mode === 'endless'
        ? 1 + Math.min(0.62, (this.waveCurrent - 1) * 0.032)
        : 1 + clamp((this.waveCurrent - 1) / Math.max(1, this.track.totalWaves - 1), 0, 1) * 0.24;
    const beltSpeed = this.track.beltSpeed * waveSurge;
    this.beltOffset = (this.beltOffset + beltSpeed * dt) % 48;

    // 3. Step Balls, Conveyor Blocks, Physics, Coins & FX
    this.stepBalls(dt);
    this.stepBlocks(dt, beltSpeed);
    this.stepCoinsAndFx(dt);
    this.evaluateWaveVictory(dt);
  }

  private onEighthStep(eighthIdx: number): void {
    const isQuarter = eighthIdx % 2 === 0;
    const quarterIdx = Math.floor(eighthIdx / 2);
    const beatInBar = quarterIdx % 4;

    // Play synth drum & bass groove step
    rhythmAudio.playGrooveStep(this.track, eighthIdx, this.isGoldRush());

    // Animate equalizer bars to the groove!
    for (let i = 0; i < EQ_COUNT; i++) {
      const centerWeight = 1 - Math.abs(i - EQ_COUNT * 0.45) / (EQ_COUNT * 0.65);
      const kickBoost = isQuarter ? (beatInBar === 0 ? 0.85 : 0.55) : 0.28;
      this.eqBars[i] = clamp(
        Math.max(this.eqBars[i], 0.22 + kickBoost * centerWeight * (0.65 + Math.random() * 0.45)),
        0.15,
        1
      );
    }

    if (isQuarter) {
      this.beatPulse = 1;
      if (beatInBar === 0) {
        this.downbeatPulse = 1;
      }

      // Automatic beat-synced turret firing (unless player already fired a manual synced/shockwave shot for this beat!)
      if (quarterIdx > this.lastQuarterBeatFired && quarterIdx !== this.manualFiredQuarterIndex) {
        this.lastQuarterBeatFired = quarterIdx;
        this.fireBall('auto');
      }

      // Spawn incoming conveyor stacks on beat schedule
      if (
        quarterIdx >= this.nextWaveBeat &&
        (this.mode === 'endless' || this.waveCurrent < this.track.totalWaves)
      ) {
        this.waveCurrent++;
        this.spawnWaveStack(this.waveCurrent, 1215);
        this.nextWaveBeat = quarterIdx + this.track.beatsPerWave;
      }
    }
  }

  private spawnWaveStack(waveNum: number, baseX: number): void {
    const stackId = this.nextStackId++;
    const pattern = (waveNum - 1) % 5;

    const add = (
      dx: number,
      bottomOffset: number,
      w: number,
      h: number,
      style: StackBlockStyle
    ) => {
      const stats = STYLE_STATS[style];
      this.blocks.push({
        id: this.nextBlockId++,
        stackId,
        x: baseX + dx,
        y: BELT_Y - bottomOffset - h * 0.5,
        w,
        h,
        vx: 0,
        vy: 0,
        angle: 0,
        angVel: 0,
        style,
        hp: stats.hp,
        maxHp: stats.hp,
        mass: stats.mass,
        onBelt: true,
        toppled: false,
        armored: Boolean(stats.armored),
        shockGlow: 0,
        hitFlash: 0,
        destroyed: false,
      });
    };

    if (pattern === 0) {
      // Armored Base Equalizer Stack
      add(-28, 0, 52, 46, 'armored');
      add(28, 0, 52, 46, 'armored');
      add(0, 46, 114, 24, 'cyan');
      add(-26, 70, 44, 52, 'violet');
      add(26, 70, 44, 52, 'amber');
      add(0, 122, 100, 24, 'cyan');
      add(0, 146, 44, 44, 'bass_core');
    } else if (pattern === 1) {
      // Armored Front Shield Wall protecting stacked prisms behind
      add(-46, 0, 34, 96, 'armored');
      add(12, 0, 54, 44, 'amber');
      add(12, 44, 54, 44, 'cyan');
      add(12, 88, 54, 44, 'violet');
      add(-14, 132, 112, 24, 'amber');
      add(-14, 156, 44, 44, 'bass_core');
    } else if (pattern === 2) {
      // Armored Pyramid Showcase
      add(-56, 0, 52, 46, 'armored');
      add(0, 0, 52, 46, 'basalt');
      add(56, 0, 52, 46, 'armored');
      add(-28, 46, 52, 46, 'violet');
      add(28, 46, 52, 46, 'violet');
      add(0, 92, 54, 46, 'amber');
      add(0, 138, 44, 44, 'bass_core');
    } else if (pattern === 3) {
      // Twin Armored Columns
      [-42, 42].forEach((ox, idx) => {
        add(ox, 0, 50, 46, 'armored');
        add(ox, 46, 46, 44, idx === 0 ? 'cyan' : 'amber');
        add(ox, 90, 46, 44, 'violet');
        add(ox, 134, 42, 42, idx === 0 ? 'amber' : 'bass_core');
      });
      add(0, 178, 124, 22, 'cyan');
    } else {
      // Grand Armored Bass Fortress
      add(-54, 0, 46, 54, 'armored');
      add(0, 0, 54, 54, 'armored');
      add(54, 0, 46, 54, 'basalt');
      add(0, 54, 156, 24, 'amber');
      add(-36, 78, 48, 52, 'cyan');
      add(36, 78, 48, 52, 'cyan');
      add(0, 130, 124, 24, 'violet');
      add(-26, 154, 40, 40, 'bass_core');
      add(26, 154, 40, 40, 'bass_core');
    }
  }

  private stepBalls(dt: number): void {
    for (const ball of this.balls) {
      if (!ball.active) continue;
      ball.age += dt;

      // Light gravity arc so aiming feels snappy and direct
      ball.vy += GRAVITY * (ball.kind === 'shockwave' ? 0.42 : 0.56) * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      const last = ball.trail[ball.trail.length - 1];
      if (!last || Math.hypot(ball.x - last.x, ball.y - last.y) > 10) {
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > (ball.kind === 'shockwave' ? 24 : 14)) {
          ball.trail.shift();
        }
      }

      // Belt bounce
      if (ball.y + ball.radius >= BELT_Y && ball.x >= BELT_START_X) {
        ball.y = BELT_Y - ball.radius;
        ball.vy = -Math.abs(ball.vy) * 0.45;
        ball.vx *= 0.85;
        if (ball.kind === 'shockwave' && !ball.shockwaveTriggered) {
          this.triggerShockwaveRings(ball.x, ball.y, -1);
          ball.shockwaveTriggered = true;
        }
      }

      if (ball.x > WORLD_W + 90 || ball.y > WORLD_H + 90 || ball.age > 3.6) {
        ball.active = false;
        continue;
      }

      // Check block collisions
      for (const b of this.blocks) {
        if (b.destroyed) continue;
        if (this.circleHitsBlock(ball.x, ball.y, ball.radius, b)) {
          this.resolveBallBlockHit(ball, b);
          if (!ball.active) break;
        }
      }
    }

    if (this.balls.length > 26) {
      this.balls = this.balls.filter((b) => b.active);
    }
  }

  private circleHitsBlock(cx: number, cy: number, r: number, b: StackBlockRuntime): boolean {
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const dx = cx - b.x;
    const dy = cy - b.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = b.w * 0.5;
    const hh = b.h * 0.5;
    const clX = clamp(lx, -hw, hw);
    const clY = clamp(ly, -hh, hh);
    const distX = lx - clX;
    const distY = ly - clY;
    return distX * distX + distY * distY <= r * r;
  }

  private resolveBallBlockHit(ball: RhythmBallRuntime, b: StackBlockRuntime): void {
    // Light auto-pulse shots deflect harmlessly off Armored ◆ blocks!
    if (ball.kind === 'auto' && b.armored) {
      b.hitFlash = 0.55;
      this.damageBlock(b, 2, false);
      rhythmAudio.playArmorDeflect();
      this.spawnDebris(ball.x, ball.y, '#fbbf24', 5);
      // Ricochet pellet visibly away
      ball.vx = -Math.abs(ball.vx) * 0.45;
      ball.vy = -190 - Math.random() * 90;
      ball.active = false;
      if (this.time - this.lastArmorHintTime > 3.2) {
        this.lastArmorHintTime = this.time;
        this.spawnCallout(
          b.x,
          b.y - 38,
          'ARMORED ◆',
          'TAP ON BEAT OR DOWNBEAT!',
          '#fbbf24',
          0.86
        );
      }
      return;
    }

    // Light auto-pulse only chips fragile blocks gently without insta-toppling heavy basalt
    if (ball.kind === 'auto') {
      b.hitFlash = 0.65;
      if (b.style === 'basalt') {
        this.damageBlock(b, 6, false);
        this.spawnDebris(ball.x, ball.y, '#94a3b8', 4);
      } else {
        this.damageBlock(b, 12, false);
        this.spawnDebris(ball.x, ball.y, STYLE_STATS[b.style].color, 4);
      }
      ball.active = false;
      return;
    }

    // Beat-Synced (Beats 2-4) & Downbeat Shockwave (Beat 1) pack REAL punch!
    const dmg =
      ball.kind === 'shockwave'
        ? 165
        : b.armored
          ? 74 // Synced beat hits cleanly crack armored plating!
          : 56;
    b.onBelt = false;
    b.toppled = true;
    b.hitFlash = 1;

    const push = (ball.mass / (b.mass + ball.mass)) * (ball.kind === 'shockwave' ? 1.2 : 0.78);
    b.vx += ball.vx * push + 95;
    b.vy += ball.vy * push - (ball.kind === 'shockwave' ? 200 : 110);
    b.angVel += (Math.random() - 0.5) * (ball.kind === 'shockwave' ? 11 : 6);

    this.damageBlock(b, dmg, ball.kind === 'shockwave');

    // SUPER-HEAVY DOWNBEAT SHOCKWAVE: 48ms impact hit-stop + concentric shock rings through ENTIRE stack!
    if (ball.kind === 'shockwave' && !ball.shockwaveTriggered) {
      ball.shockwaveTriggered = true;
      this.hitStopTimer = 0.048;
      this.triggerShockwaveRings(ball.x, ball.y, b.stackId);
      // Shockwave ball plows straight through!
      ball.vx *= 0.84;
      ball.vy *= 0.86;
    } else if (ball.kind === 'shockwave') {
      ball.vx *= 0.92;
    } else {
      // Beat-synced ball keeps going briefly if it shattered the block
      if (b.destroyed) {
        ball.vx *= 0.76;
        ball.vy *= 0.76;
      } else {
        ball.active = false;
      }
    }
  }

  private triggerShockwaveRings(cx: number, cy: number, targetStackId: number): void {
    rhythmAudio.playShockRingImpact();
    this.addShake(15);
    this.flashColor = '#38bdf8';
    this.flashAlpha = 0.2;

    // 3 cascading concentric shockwave rings
    this.shockRings.push(
      {
        x: cx,
        y: cy,
        radius: 18,
        maxRadius: 270,
        color: '#facc15',
        alpha: 1,
        lineWidth: 7,
        delay: 0,
      },
      {
        x: cx,
        y: cy,
        radius: 14,
        maxRadius: 245,
        color: '#38bdf8',
        alpha: 0.95,
        lineWidth: 5,
        delay: 0.06,
      },
      {
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: 215,
        color: '#e879f9',
        alpha: 0.9,
        lineWidth: 4,
        delay: 0.12,
      }
    );

    // Send shockwave force through the ENTIRE connected stack + nearby blocks!
    let hitCount = 0;
    for (const blk of this.blocks) {
      if (blk.destroyed) continue;
      const dist = Math.hypot(blk.x - cx, blk.y - cy);
      const inSameStack = targetStackId > 0 && blk.stackId === targetStackId;
      if (!inSameStack && dist > 235) continue;

      hitCount++;
      blk.onBelt = false;
      blk.toppled = true;
      blk.shockGlow = 1;
      blk.hitFlash = 1;

      const falloff = inSameStack ? 1.0 : clamp(1 - dist / 245, 0.35, 1.0);
      const dx = blk.x - cx;
      const dy = blk.y - cy;
      const len = Math.hypot(dx, dy) || 1;

      blk.vx += ((dx / len) * 340 + 260) * falloff;
      blk.vy += ((dy / len) * 240 - 290) * falloff;
      blk.angVel += (Math.random() > 0.5 ? 1 : -1) * (5.5 + Math.random() * 5) * falloff;

      this.damageBlock(blk, blk.armored ? 125 * falloff : 98 * falloff, true);
    }

    if (hitCount >= 3) {
      this.spawnCallout(
        cx,
        cy - 54,
        `STACK SHOCK ×${hitCount}!`,
        this.isGoldRush() ? 'GOLD RUSH CONVERSION!' : 'SHOCKWAVE CLEAR',
        '#38bdf8',
        1.15
      );
    }
  }

  private stepBlocks(dt: number, beltSpeed: number): void {
    // Check if any onBelt block lost its support below it
    for (const b of this.blocks) {
      if (b.destroyed || !b.onBelt) continue;
      const bottom = b.y + b.h * 0.5;
      if (bottom >= BELT_Y - 4) continue;

      let hasSupport = false;
      for (const other of this.blocks) {
        if (other.destroyed || other.id === b.id || !other.onBelt) continue;
        const otherTop = other.y - other.h * 0.5;
        const horizOverlap =
          Math.min(b.x + b.w * 0.48, other.x + other.w * 0.48) -
          Math.max(b.x - b.w * 0.48, other.x - other.w * 0.48);
        if (Math.abs(bottom - otherTop) < 10 && horizOverlap > 5) {
          hasSupport = true;
          break;
        }
      }
      if (!hasSupport) {
        b.onBelt = false;
        b.toppled = true;
      }
    }

    // Update each block
    for (const b of this.blocks) {
      if (b.destroyed) continue;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      if (b.shockGlow > 0) b.shockGlow = Math.max(0, b.shockGlow - dt * 2.2);

      if (b.onBelt) {
        b.x -= beltSpeed * dt;
        // Check if intact stack crossed the turret's red laser danger line!
        if (b.x - b.w * 0.5 <= DANGER_X) {
          this.handleDangerBreach(b.stackId);
          break;
        }
        continue;
      }

      // Free-falling / knocked-off block physics
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;

      // Once a toppled block drops to belt level or launches off the right side, convert it!
      if (b.y > BELT_Y + 8 || b.x > WORLD_W - 12 || b.y > WORLD_H + 30) {
        this.finalizeFallenBlock(b, false);
        continue;
      }

      // Knock into neighboring on-belt blocks to create satisfying domino topples
      for (const other of this.blocks) {
        if (other.destroyed || other.id === b.id || !other.onBelt) continue;
        const overlapX = (b.w + other.w) * 0.46 - Math.abs(b.x - other.x);
        const overlapY = (b.h + other.h) * 0.46 - Math.abs(b.y - other.y);
        if (overlapX > 0 && overlapY > 0 && Math.hypot(b.vx, b.vy) > 130) {
          other.onBelt = false;
          other.toppled = true;
          other.vx += b.vx * 0.42;
          other.vy += b.vy * 0.35 - 70;
          other.angVel += (Math.random() - 0.5) * 4;
        }
      }
    }

    // Cleanup destroyed blocks periodically
    if (this.blocks.length > 90) {
      this.blocks = this.blocks.filter((b) => !b.destroyed);
    }
  }

  private damageBlock(b: StackBlockRuntime, amount: number, fromShockwave: boolean): void {
    if (b.destroyed) return;
    b.hp -= amount;
    if (b.hp <= 0) {
      this.finalizeFallenBlock(b, fromShockwave);
    }
  }

  private finalizeFallenBlock(b: StackBlockRuntime, fromShockwave: boolean): void {
    if (b.destroyed) return;
    b.destroyed = true;
    this.blocksToppled++;

    const stats = STYLE_STATS[b.style];
    const mult = this.getCoinMultiplier();
    const goldActive = this.isGoldRush() || fromShockwave;

    // Score points
    const pts = Math.round(stats.points * mult);
    this.score += pts;

    // Debris burst
    this.spawnDebris(b.x, b.y, goldActive ? '#facc15' : stats.color, 9);

    // Beat streak transforms every fallen block into high-value spinning GOLD COINS!
    if (goldActive || this.beatStreak >= 1) {
      const coinCount =
        this.isGoldRush()
          ? Math.min(5, 1 + mult + (b.style === 'bass_core' ? 2 : 0))
          : b.style === 'bass_core'
            ? 2
            : 1;
      const valueEach = this.isGoldRush() ? 25 * mult : 15;

      for (let i = 0; i < coinCount; i++) {
        this.coins.push({
          id: this.nextCoinId++,
          x: clamp(b.x, 80, WORLD_W - 40) + (Math.random() - 0.5) * 26,
          y: clamp(b.y, 80, BELT_Y - 12) + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 220,
          vy: -160 - Math.random() * 190,
          spin: Math.random() * Math.PI * 2,
          value: valueEach,
          age: 0,
          maxAge: 0.72 + Math.random() * 0.25,
          collected: false,
        });
      }
      rhythmAudio.playGoldCoin(this.coinChimeCounter++);
    }
  }

  private handleDangerBreach(breachStackId: number): void {
    this.shields = Math.max(0, this.shields - 1);
    this.beatStreak = 0;
    this.comboMeter = Math.max(0, this.comboMeter - 40);
    this.dangerFlash = 1;
    this.addShake(14);
    rhythmAudio.playShieldHit();

    // Repulse/clear the breaching stack so player gets breathing room
    for (const b of this.blocks) {
      if (!b.destroyed && (b.stackId === breachStackId || b.x < DANGER_X + 120)) {
        b.destroyed = true;
        this.spawnDebris(b.x, b.y, '#fb7185', 10);
      }
    }

    this.spawnCallout(
      DANGER_X + 60,
      BELT_Y - 140,
      'SHIELD BREACH!',
      `${this.shields} SHIELDS LEFT`,
      '#fb7185',
      1.15
    );

    if (this.shields <= 0) {
      this.finishDefeat();
    }
    this.emitHud();
  }

  private stepCoinsAndFx(dt: number): void {
    // Spinning Gold Coins arc cleanly into the top-right coin bank
    const bankX = WORLD_W * 0.56;
    const bankY = 34;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      c.spin += dt * 13;

      if (c.age < 0.28) {
        c.vy += GRAVITY * 0.45 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      } else {
        // Magnetic glide into coin vault
        const pull = clamp((c.age - 0.28) / 0.42, 0, 1);
        const ease = pull * pull;
        c.x += (bankX - c.x) * (0.14 + ease * 0.28);
        c.y += (bankY - c.y) * (0.14 + ease * 0.28);
      }

      if (c.age >= c.maxAge || Math.hypot(c.x - bankX, c.y - bankY) < 28) {
        this.goldCoins += c.value;
        this.score += c.value * 2;
        this.coins.splice(i, 1);
      }
    }

    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const sr = this.shockRings[i];
      if (sr.delay > 0) {
        sr.delay -= dt;
        continue;
      }
      sr.radius += dt * 680;
      sr.alpha -= dt * 2.2;
      if (sr.alpha <= 0 || sr.radius >= sr.maxRadius) {
        this.shockRings.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += GRAVITY * 0.65 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.angle += pt.angVel * dt;
      pt.alpha = clamp(pt.life / pt.maxLife, 0, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.y -= dt * 42;
      if (c.age >= c.maxAge) {
        this.callouts.splice(i, 1);
      }
    }
  }

  private evaluateWaveVictory(dt: number): void {
    if (this.mode === 'endless') return;
    const anyLiveBlock = this.blocks.some((b) => !b.destroyed);
    if (this.waveCurrent >= this.track.totalWaves && !anyLiveBlock) {
      this.clearHoldTimer += dt;
      if (this.clearHoldTimer >= 0.75) {
        this.finishVictory();
      }
    } else {
      this.clearHoldTimer = 0;
    }
  }

  private finishVictory(): void {
    if (this.phase === 'victory') return;
    this.phase = 'victory';
    // Shield bonus
    this.score += this.shields * 750;
    const stars = this.computeStars();
    this.outcomeBanner =
      stars === 3
        ? 'PLATINUM GROOVE CLEAR!'
        : stars === 2
          ? 'GOLDEN BEAT VICTORY!'
          : 'TRACK CLEARED!';
    rhythmAudio.playVictory();
    this.persistProgress(stars);
    this.emitHud();
  }

  private finishDefeat(): void {
    if (this.phase === 'defeat') return;
    this.phase = 'defeat';
    this.outcomeBanner =
      this.mode === 'endless'
        ? `ENDLESS JAM · WAVE ${this.waveCurrent}`
        : 'CONVEYOR OVERRUN';
    rhythmAudio.playDefeat();
    this.persistProgress(0);
    this.emitHud();
  }

  private persistProgress(stars: number): void {
    if (stars > (this.profile.starsByTrack[this.track.id] ?? 0)) {
      this.profile.starsByTrack[this.track.id] = stars;
    }
    if (this.score > (this.profile.bestScoreByTrack[this.track.id] ?? 0)) {
      this.profile.bestScoreByTrack[this.track.id] = this.score;
    }
    if (this.score > this.profile.bestOverallScore) {
      this.profile.bestOverallScore = this.score;
    }
    this.profile.totalGoldCoins += this.goldCoins;
    if (this.bestStreakThisRun > this.profile.bestStreakEver) {
      this.profile.bestStreakEver = this.bestStreakThisRun;
    }
    if (this.mode === 'daily' && stars > 0) {
      this.profile.dailyCompletedDate = getTodayKey();
      if (this.score > this.profile.dailyBestScore) {
        this.profile.dailyBestScore = this.score;
      }
    }
    if (this.mode === 'endless' && this.waveCurrent > this.profile.bestEndlessWave) {
      this.profile.bestEndlessWave = this.waveCurrent;
    }
    saveRhythmProfile(this.profile);
  }

  private computeStars(): number {
    const [s1, s2, s3] = this.track.starThresholds;
    if (this.score >= s3) return 3;
    if (this.score >= s2) return 2;
    if (this.score >= s1 || this.phase === 'victory') return 1;
    return 0;
  }

  private spawnDebris(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 280;
      const life = 0.3 + Math.random() * 0.35;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: 4 + Math.random() * 5,
        angle: Math.random() * Math.PI * 2,
        angVel: (Math.random() - 0.5) * 12,
        color,
        alpha: 1,
        life,
        maxLife: life,
      });
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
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
      y: clamp(y, 90, BELT_Y - 50),
      text,
      subtext,
      color,
      age: 0,
      maxAge: 1.05,
      scale,
    });
    if (this.callouts.length > 14) this.callouts.shift();
  }

  private addShake(mag: number): void {
    this.shakeMag = Math.min(18, Math.max(this.shakeMag, mag));
  }

  public getHudSnapshot(): RhythmHudSnapshot {
    const beatDur = 60 / this.track.bpm;
    const totalBeats = this.songTime / beatDur;
    const beatInBar = Math.floor(totalBeats) % 4;
    const beatPhase = totalBeats - Math.floor(totalBeats);
    const barProgress = (totalBeats % 4) / 4; // 0 right on Beat 1, approaches 1 just before next Beat 1

    return {
      mode: this.mode,
      phase: this.phase,
      trackId: this.track.id,
      trackIndex: this.trackIndex,
      trackCount: RHYTHM_TRACKS.length,
      trackTitle: this.track.title,
      trackSubtitle: this.track.subtitle,
      bpm: this.track.bpm,
      waveCurrent: this.waveCurrent,
      waveTotal: this.track.totalWaves,
      shields: this.shields,
      maxShields: MAX_SHIELDS,
      score: this.score,
      goldCoins: this.goldCoins,
      bestScore: Math.max(this.profile.bestScoreByTrack[this.track.id] ?? 0, this.score),
      starsEarned: this.computeStars(),
      starThresholds: this.track.starThresholds,
      beatStreak: this.beatStreak,
      bestStreakThisRun: this.bestStreakThisRun,
      comboMeter: Math.round(this.comboMeter),
      goldRushActive: this.isGoldRush(),
      coinMultiplier: this.getCoinMultiplier(),
      shockwavesFired: this.shockwavesFired,
      blocksToppled: this.blocksToppled,
      beatInBar,
      beatPhase,
      nextDownbeatProgress: barProgress,
      lastRating: this.lastRating,
      lastRatingSeq: this.lastRatingSeq,
      muted: rhythmAudio.isMuted(),
      outcomeBanner: this.outcomeBanner,
    };
  }

  public getRenderSnapshot(): RhythmRenderSnapshot {
    const beatDur = 60 / this.track.bpm;
    const totalBeats = this.songTime / beatDur;
    return {
      phase: this.phase,
      time: this.time,
      aimAngle: this.aimAngle,
      turretRecoil: this.turretRecoil,
      beatInBar: Math.floor(totalBeats) % 4,
      beatPhase: totalBeats - Math.floor(totalBeats),
      beatPulse: this.beatPulse,
      downbeatPulse: this.downbeatPulse,
      beltOffset: this.beltOffset,
      goldRushActive: this.isGoldRush(),
      comboMeter: this.comboMeter,
      beatStreak: this.beatStreak,
      eqBars: this.eqBars,
      blocks: this.blocks,
      balls: this.balls,
      shockRings: this.shockRings,
      coins: this.coins,
      particles: this.particles,
      callouts: this.callouts,
      dangerFlash: this.dangerFlash,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      flashAlpha: this.flashAlpha,
      flashColor: this.flashColor,
    };
  }

  private emitHud(): void {
    if (this.onHudChange) {
      this.onHudChange(this.getHudSnapshot());
    }
  }
}
