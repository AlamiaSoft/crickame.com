import { soundEngine } from '../arcade-pack/soundEngine';
import { buildBoardTargets, getPrizeById, MELA_BOARDS } from './boards';
import { getBoardRect, renderMelaFrame, type BoardRect } from './melaRenderer';
import type {
  BoardTarget,
  BoardTierDef,
  FallingToy,
  MelaCallout,
  MelaHudSnapshot,
  MelaParticle,
  MelaPhase,
  MelaPrizeDef,
  PelletHole,
} from './types';

export interface MelaRoundCompletePayload {
  boardId: number;
  fullClear: boolean;
  targetsHit: number;
  score: number;
  payoutTokens: number;
  prizeId: string | null;
}

export class MelaShotEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: MelaHudSnapshot) => void;
  private onRoundComplete: (
    payload: MelaRoundCompletePayload
  ) => { prizeWasNew: boolean };

  private width = 960;
  private height = 640;
  private rafId = 0;
  private lastTimestamp = 0;
  private time = 0;
  private destroyed = false;

  private phase: MelaPhase = 'STALL_MENU';
  private board: BoardTierDef = MELA_BOARDS[0];
  private targets: BoardTarget[] = [];
  private fallingToys: FallingToy[] = [];
  private pelletHoles: PelletHole[] = [];
  private particles: MelaParticle[] = [];
  private callouts: MelaCallout[] = [];
  private nextFallingId = 1;

  private pelletsLeft = 12;
  private pelletsMax = 12;
  private score = 0;
  private streak = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private bonusTokensEarned = 0;
  private extraPelletsUsed = false;
  private roundFinalized = false;
  private fullClear = false;
  private wonPrize: MelaPrizeDef | null = null;
  private prizeWasNew = false;
  private payoutTokens = 0;

  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Rifle aiming, gentle realistic sway & reload physics
  private aimX = 480;
  private aimY = 300;
  private lastAimX = 480;
  private lastAimY = 300;
  private sightX = 480;
  private sightY = 300;
  private steadyRatio = 0.5;
  private recoil = 0;
  private reloadTimer = 0;
  private readonly reloadDuration = 0.27;
  private muzzleFlash = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private wheelAngle = 0;
  private boardRect: BoardRect = getBoardRect(960, 640);

  private hudSyncAccumulator = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: MelaHudSnapshot) => void,
    onRoundComplete: (
      payload: MelaRoundCompletePayload
    ) => { prizeWasNew: boolean }
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Mela Shot');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.onRoundComplete = onRoundComplete;

    this.handleResize();
    this.targets = buildBoardTargets(this.board);
    this.aimX = this.width * 0.5;
    this.aimY = this.height * 0.45;
    this.sightX = this.aimX;
    this.sightY = this.aimY;

    this.bindEvents();
    this.emitHud();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.boardRect = getBoardRect(this.width, this.height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.aimX = e.clientX - rect.left;
    this.aimY = e.clientY - rect.top;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    soundEngine.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // On touch tap, immediately center the sight on tap with tiny natural sway
    // On mouse click, use the live iron-sight bead so steady breathing aim matters!
    this.aimX = px;
    this.aimY = py;
    if (e.pointerType === 'touch') {
      const swayAmt = 2.5;
      this.sightX = px + Math.sin(this.time * 2.1) * swayAmt;
      this.sightY = py + Math.cos(this.time * 3.1) * swayAmt * 0.7;
    } else {
      this.updateSightPosition();
    }

    this.fireAirRifle();
  };

  public previewBoard(boardId: number) {
    const found = MELA_BOARDS.find((b) => b.id === boardId) ?? MELA_BOARDS[0];
    this.board = found;
    this.targets = buildBoardTargets(this.board);
    this.pelletHoles = [];
    this.fallingToys = [];
    this.particles = [];
    this.callouts = [];
    this.wheelAngle = 0;
    this.emitHud();
  }

  public startBoard(boardId: number) {
    soundEngine.unlock();
    soundEngine.startMusic();
    const found = MELA_BOARDS.find((b) => b.id === boardId) ?? MELA_BOARDS[0];
    this.board = found;
    this.targets = buildBoardTargets(this.board);
    this.fallingToys = [];
    this.pelletHoles = [];
    this.particles = [];
    this.callouts = [];

    this.pelletsMax = found.pellets;
    this.pelletsLeft = found.pellets;
    this.score = 0;
    this.streak = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.bonusTokensEarned = 0;
    this.extraPelletsUsed = false;
    this.roundFinalized = false;
    this.fullClear = false;
    this.wonPrize = null;
    this.prizeWasNew = false;
    this.payoutTokens = 0;
    this.reloadTimer = 0;
    this.recoil = 0;
    this.muzzleFlash = 0;
    this.wheelAngle = 0;
    this.steadyRatio = 0.65;

    this.phase = 'PLAYING';
    this.bannerText = `${found.name} · Clear all ${this.targets.length} targets!`;
    this.bannerTimer = 2.2;
    this.emitHud();
  }

  public grantExtraPellets(count: number) {
    if (this.phase !== 'OUT_OF_PELLETS') return;
    this.pelletsLeft += count;
    this.pelletsMax += count;
    this.extraPelletsUsed = true;
    this.phase = 'PLAYING';
    this.bannerText = `+${count} Extra Pellets Loaded!`;
    this.bannerTimer = 1.9;
    soundEngine.playMelaBell();
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public finalizePartialIfPending() {
    if (this.phase === 'OUT_OF_PELLETS' && !this.roundFinalized) {
      this.roundFinalized = true;
      const consolationTokens =
        Math.floor(this.shotsHit / 4) + this.bonusTokensEarned;
      this.payoutTokens = consolationTokens;
      this.onRoundComplete({
        boardId: this.board.id,
        fullClear: false,
        targetsHit: this.shotsHit,
        score: this.score,
        payoutTokens: consolationTokens,
        prizeId: null,
      });
    }
  }

  public returnToStall() {
    this.finalizePartialIfPending();
    this.phase = 'STALL_MENU';
    this.bannerText = null;
    this.targets = buildBoardTargets(this.board);
    this.pelletHoles = [];
    this.fallingToys = [];
    this.particles = [];
    this.callouts = [];
    this.emitHud();
  }

  private fireAirRifle() {
    if (this.reloadTimer > 0 || this.pelletsLeft <= 0) return;

    this.pelletsLeft -= 1;
    this.shotsFired += 1;
    this.reloadTimer = this.reloadDuration;
    this.recoil = 1;
    this.muzzleFlash = 1;
    this.shakeTimer = 0.1;
    this.shakeIntensity = 3.5;

    soundEngine.playAirRifleShot();

    const rect = this.boardRect;
    const sx = this.sightX;
    const sy = this.sightY;

    // Check closest unpopped target within generous crisp hitbox
    let hitTarget: BoardTarget | null = null;
    let bestDist = Infinity;

    for (const t of this.targets) {
      if (t.popped) continue;
      const tx = rect.x + t.x * rect.w;
      const ty = rect.y + t.y * rect.h;
      const dist = Math.hypot(sx - tx, sy - ty);
      const hitR = (t.radius + 7.5) * rect.scale;
      if (dist <= hitR && dist < bestDist) {
        bestDist = dist;
        hitTarget = t;
      }
    }

    const insideBoard =
      sx >= rect.x &&
      sx <= rect.x + rect.w &&
      sy >= rect.y &&
      sy <= rect.y + rect.h;

    if (hitTarget) {
      this.resolveTargetHit(hitTarget, sx, sy, rect);
      if (insideBoard) {
        this.pelletHoles.push({
          bx: (sx - rect.x) / rect.w,
          by: (sy - rect.y) / rect.h,
          isHit: true,
        });
      }
    } else {
      this.streak = 0;
      if (insideBoard) {
        this.pelletHoles.push({
          bx: (sx - rect.x) / rect.w,
          by: (sy - rect.y) / rect.h,
          isHit: false,
        });
        this.spawnWoodSplinters(sx, sy);
        soundEngine.playWoodThud();
      }
    }

    // Check Full Board Clearance or Out of Pellets
    const remaining = this.targets.filter((t) => !t.popped).length;
    if (remaining === 0) {
      this.completeFullClear();
    } else if (this.pelletsLeft <= 0) {
      this.phase = 'OUT_OF_PELLETS';
      this.payoutTokens =
        Math.floor(this.shotsHit / 4) + this.bonusTokensEarned;
    }

    this.emitHud();
  }

  private resolveTargetHit(
    target: BoardTarget,
    hitX: number,
    hitY: number,
    rect: BoardRect
  ) {
    target.popped = true;
    target.hitFlash = 1;
    this.shotsHit += 1;
    this.streak += 1;

    const tx = rect.x + target.x * rect.w;
    const ty = rect.y + target.y * rect.h;
    const streakBonus = Math.min(5, this.streak - 1) * 25;

    if (target.kind === 'balloon' || target.kind === 'gold_balloon') {
      soundEngine.playBalloonPop();
      this.spawnLatexBurst(tx, ty, target.color, target.accentColor);
      const pts = (target.kind === 'gold_balloon' ? 250 : 100) + streakBonus;
      this.score += pts;

      if (target.kind === 'gold_balloon') {
        this.bonusTokensEarned += 3;
        this.pelletsLeft += 2;
        this.pelletsMax += 2;
        soundEngine.playMelaBell();
        this.addCallout(tx, ty - 14, '+3 TOKENS · +2 PELLETS!', '#FACC15', 1.12);
      } else {
        this.addCallout(
          tx,
          ty - 10,
          this.streak >= 3 ? `POP! ×${this.streak}` : 'POP!',
          '#FEF3C7',
          1
        );
      }
    } else if (
      target.kind === 'pin' ||
      target.kind === 'rocket' ||
      target.kind === 'duck' ||
      target.kind === 'robot'
    ) {
      soundEngine.playPlasticSnap();
      this.spawnSparks(tx, ty, target.accentColor, 10);
      this.spawnFallingToy(target, tx, ty, hitX, rect.scale);
      const pts =
        (target.kind === 'robot' || target.kind === 'rocket' ? 180 : 150) +
        streakBonus;
      this.score += pts;
      const label =
        target.kind === 'pin'
          ? 'PIN DOWN!'
          : target.kind === 'rocket'
            ? 'ROCKET HIT!'
            : target.kind === 'duck'
              ? 'QUACK SMASH!'
              : 'ROBOT KNOCKED!';
      this.addCallout(tx, ty - 12, label, '#38BDF8', 1.05);
    } else if (target.kind === 'cap') {
      soundEngine.playTinDing();
      this.spawnSparks(tx, ty, '#F8FAFC', 12);
      this.spawnFallingToy(target, tx, ty, hitX, rect.scale);
      this.score += 175 + streakBonus;
      this.addCallout(tx, ty - 12, 'PING! CAP!', '#FCA5A5', 1.05);
    } else if (target.kind === 'bell') {
      soundEngine.playMelaBell();
      this.spawnSparks(tx, ty, '#FDE047', 16);
      this.pelletsLeft += 1;
      this.pelletsMax += 1;
      this.score += 200 + streakBonus;
      this.addCallout(tx, ty - 14, 'DING! +1 PELLET', '#FDE047', 1.12);
    }
  }

  private completeFullClear() {
    this.phase = 'ROUND_CLEAR';
    this.fullClear = true;
    this.roundFinalized = true;

    const sparePelletBonus = this.pelletsLeft * 60;
    this.score += 500 + sparePelletBonus;

    const totalTokens = this.board.clearTokens + this.bonusTokensEarned;
    this.payoutTokens = totalTokens;
    const prize = getPrizeById(this.board.prizeId);
    this.wonPrize = prize;

    const { prizeWasNew } = this.onRoundComplete({
      boardId: this.board.id,
      fullClear: true,
      targetsHit: this.shotsHit,
      score: this.score,
      payoutTokens: totalTokens,
      prizeId: prize.id,
    });
    this.prizeWasNew = prizeWasNew;

    soundEngine.playMelaBell();
    soundEngine.playWaveClear();
    this.spawnCelebrationConfetti();
  }

  private spawnFallingToy(
    target: BoardTarget,
    tx: number,
    ty: number,
    hitX: number,
    scale: number
  ) {
    const pushDir = tx >= hitX ? 1 : -1;
    this.fallingToys.push({
      id: this.nextFallingId++,
      kind: target.kind,
      x: tx,
      y: ty,
      vx: pushDir * (75 + Math.random() * 95),
      vy: -150 - Math.random() * 90,
      rot: 0,
      vrot: pushDir * (5.5 + Math.random() * 5),
      color: target.color,
      accentColor: target.accentColor,
      scale,
      life: 1.5,
    });
  }

  private spawnLatexBurst(x: number, y: number, main: string, accent: string) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 3.5 + Math.random() * 4.5,
        color: i % 3 === 0 ? accent : main,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        gravity: 340,
        kind: 'latex',
      });
    }
  }

  private spawnWoodSplinters(x: number, y: number) {
    const colors = ['#D6A673', '#9A6334', '#5C3417'];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        size: 2.8 + Math.random() * 3,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 12,
        life: 0.38 + Math.random() * 0.25,
        maxLife: 0.63,
        gravity: 440,
        kind: 'wood',
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 175;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 30,
        size: 2.2 + Math.random() * 2.5,
        color,
        rot: 0,
        vrot: 0,
        life: 0.32 + Math.random() * 0.22,
        maxLife: 0.54,
        gravity: 260,
        kind: 'spark',
      });
    }
  }

  private spawnCelebrationConfetti() {
    const colors = ['#F59E0B', '#FACC15', '#EF4444', '#EC4899', '#10B981', '#FEF3C7'];
    const cx = this.boardRect.x + this.boardRect.w * 0.5;
    const cy = this.boardRect.y + this.boardRect.h * 0.35;
    for (let i = 0; i < 65; i++) {
      const a = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
      const spd = 140 + Math.random() * 320;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * this.boardRect.w * 0.6,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 4 + Math.random() * 4.5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        life: 1.6 + Math.random() * 1.1,
        maxLife: 2.7,
        gravity: 240,
        kind: 'confetti',
      });
    }
  }

  private addCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ) {
    this.callouts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  private updateSightPosition() {
    // Gentle realistic air-rifle breathing drift that tightens cleanly as player holds steady
    const swayAmp = (6.8 - this.steadyRatio * 5.2) * this.boardRect.scale;
    const swayX = Math.sin(this.time * 1.75) * swayAmp;
    const swayY = Math.sin(this.time * 3.15) * swayAmp * 0.65;
    this.sightX = this.aimX + swayX;
    this.sightY = this.aimY + swayY;
  }

  private step(dt: number) {
    this.time += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
    }
    if (this.recoil > 0) {
      this.recoil = Math.max(0, this.recoil - dt * 5.8);
    }
    if (this.muzzleFlash > 0) {
      this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 8.5);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Track hand steadiness
    const moveSpeed = Math.hypot(this.aimX - this.lastAimX, this.aimY - this.lastAimY) / Math.max(0.008, dt);
    this.lastAimX = this.aimX;
    this.lastAimY = this.aimY;

    if (moveSpeed < 160) {
      this.steadyRatio = Math.min(1, this.steadyRatio + dt * 1.8);
    } else {
      this.steadyRatio = Math.max(0.15, this.steadyRatio - dt * 1.35);
    }
    this.updateSightPosition();

    // Update target motion (pendulums, evening breeze, spinning wheel)
    if (this.board.hasSpinnerWheel) {
      const wheelDir =
        this.board.wheelSpeed ??
        (this.board.layoutKind === 'grand_mela' ? -0.95 : 0.82);
      this.wheelAngle += wheelDir * dt;
    }

    for (const t of this.targets) {
      if (t.popped) continue;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt * 6);

      if (t.motion === 'wheel' && t.wheelCx != null && t.wheelCy != null && t.wheelR != null) {
        const angle = (t.wheelAngle ?? 0) + this.wheelAngle;
        const aspect = this.boardRect.w / Math.max(1, this.boardRect.h);
        t.x = t.wheelCx + Math.cos(angle) * (t.wheelR / aspect) * 1.15;
        t.y = t.wheelCy + Math.sin(angle) * t.wheelR * 1.15;
      } else if (t.motion === 'pendulum') {
        const swing = Math.sin(this.time * t.motionSpeed + t.motionPhase);
        t.x = t.bx + swing * t.motionAmp;
        t.y = t.by + Math.abs(swing) * t.motionAmp * 0.18;
      } else if (t.kind === 'balloon' || t.kind === 'gold_balloon') {
        // Gentle evening breeze quiver on pinned balloons
        const breeze = this.board.breezeStrength * 0.006;
        t.x = t.bx + Math.sin(this.time * t.motionSpeed + t.motionPhase) * breeze;
        t.y = t.by + Math.cos(this.time * (t.motionSpeed * 0.8) + t.motionPhase) * breeze * 0.6;
      }
    }

    // Update falling knocked-off plastic toys
    for (let i = this.fallingToys.length - 1; i >= 0; i--) {
      const ft = this.fallingToys[i];
      ft.vy += 680 * dt;
      ft.x += ft.vx * dt;
      ft.y += ft.vy * dt;
      ft.rot += ft.vrot * dt;
      ft.life -= dt;
      if (ft.life <= 0 || ft.y > this.height + 80) {
        this.fallingToys.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 42 * dt;
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    // Throttled HUD sync for steadyRatio & reload state during play
    this.hudSyncAccumulator += dt;
    if (this.phase === 'PLAYING' && this.hudSyncAccumulator >= 0.08) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private emitHud() {
    const remaining = this.targets.filter((t) => !t.popped).length;
    this.onHudUpdate({
      phase: this.phase,
      boardId: this.board.id,
      boardName: this.board.name,
      feeTokens: this.board.feeTokens,
      clearTokens: this.board.clearTokens,
      pelletsLeft: this.pelletsLeft,
      pelletsMax: this.pelletsMax,
      targetsRemaining: remaining,
      targetsTotal: this.targets.length,
      score: this.score,
      streak: this.streak,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      bonusTokensEarned: this.bonusTokensEarned,
      steadyRatio: this.steadyRatio,
      reloading: this.reloadTimer > 0.03,
      extraPelletsUsed: this.extraPelletsUsed,
      fullClear: this.fullClear,
      wonPrize: this.wonPrize,
      prizeWasNew: this.prizeWasNew,
      payoutTokens: this.payoutTokens,
      bannerText: this.bannerText,
    });
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (this.phase !== 'PAUSED') {
      this.step(dt);
    }

    const shakeMag = this.shakeTimer > 0 ? this.shakeIntensity * (this.shakeTimer / 0.1) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    this.boardRect = renderMelaFrame(this.ctx, this.width, this.height, {
      time: this.time,
      board: this.board,
      targets: this.targets,
      fallingToys: this.fallingToys,
      pelletHoles: this.pelletHoles,
      particles: this.particles,
      callouts: this.callouts,
      sightX: this.phase === 'STALL_MENU' ? this.width * 0.5 : this.sightX,
      sightY: this.phase === 'STALL_MENU' ? this.height * 0.45 : this.sightY,
      showSight: this.phase === 'PLAYING',
      steadyRatio: this.steadyRatio,
      recoil: this.recoil,
      reloadProgress:
        this.reloadDuration > 0 ? this.reloadTimer / this.reloadDuration : 0,
      muzzleFlash: this.muzzleFlash,
      shakeX,
      shakeY,
      wheelAngle: this.wheelAngle,
      isPreview: this.phase === 'STALL_MENU',
    });

    this.rafId = requestAnimationFrame(this.loop);
  };
}
