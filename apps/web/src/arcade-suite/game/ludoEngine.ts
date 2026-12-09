import { soundEngine } from './audio';
import { LudoHouseRules } from './arcadeUgc';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export interface LudoHudSnapshot {
  score: number;
  round: number;
  turn: 'player' | 'bot';
  diceValue: number | null;
  phase: 'ROLL' | 'SELECT_PAWN' | 'MOVING' | 'BOT_THINK';
  playerHome: number;
  botHome: number;
  captures: number;
  turns: number;
  loadedSixReady: boolean;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface LudoEngineCallbacks {
  onHudUpdate: (hud: LudoHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Pawn {
  id: number;
  owner: 'player' | 'bot';
  /** -1 = yard, 0..27 = main perimeter steps from start, 28..31 = home lane, 32 = crown home */
  progress: number;
}

interface Callout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const LOGICAL_W = 420;
const LOGICAL_H = 640;

const BOARD_X = 28;
const BOARD_Y = 104;
const BOARD_SIZE = 364;
const CELL = BOARD_SIZE / 8; // 45.5

// 28-tile clockwise perimeter starting bottom-left (col 0, row 7)
const TRACK_COORDS: Array<{ col: number; row: number }> = [
  // Up left column (col 0, rows 7 -> 0)
  { col: 0, row: 7 },
  { col: 0, row: 6 },
  { col: 0, row: 5 },
  { col: 0, row: 4 },
  { col: 0, row: 3 },
  { col: 0, row: 2 },
  { col: 0, row: 1 },
  { col: 0, row: 0 },
  // Right top row (row 0, cols 1 -> 7)
  { col: 1, row: 0 },
  { col: 2, row: 0 },
  { col: 3, row: 0 },
  { col: 4, row: 0 },
  { col: 5, row: 0 },
  { col: 6, row: 0 },
  { col: 7, row: 0 },
  // Down right column (col 7, rows 1 -> 7)
  { col: 7, row: 1 },
  { col: 7, row: 2 },
  { col: 7, row: 3 },
  { col: 7, row: 4 },
  { col: 7, row: 5 },
  { col: 7, row: 6 },
  { col: 7, row: 7 },
  // Left bottom row (row 7, cols 6 -> 1)
  { col: 6, row: 7 },
  { col: 5, row: 7 },
  { col: 4, row: 7 },
  { col: 3, row: 7 },
  { col: 2, row: 7 },
  { col: 1, row: 7 },
];

const SAFE_TRACK_INDICES = new Set([0, 7, 14, 21]);
const EXTRA_TURBO_STARS = new Set([3, 10, 17, 24]);
const PLAYER_START_TRACK = 0;
const BOT_START_TRACK = 14;

const ROLL_DECK_X = 64;
const ROLL_DECK_Y = 492;
const ROLL_DECK_W = 292;
const ROLL_DECK_H = 68;

const PAWN_SKINS: Record<string, { main: string; rim: string; lane: string }> = {
  cyan_royal: { main: '#38BDF8', rim: '#E0F2FE', lane: 'rgba(56, 189, 248, 0.25)' },
  emerald_crest: { main: '#34D399', rim: '#D1FAE5', lane: 'rgba(52, 211, 153, 0.25)' },
  rose_ruby: { main: '#FB7185', rim: '#FFE4E6', lane: 'rgba(251, 113, 133, 0.25)' },
  solar_gold: { main: '#FACC15', rim: '#FEF9C3', lane: 'rgba(250, 204, 21, 0.25)' },
};

export class LudoEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: LudoEngineCallbacks;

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
  private rng = mulberry32(1);

  private pawnSkin = 'cyan_royal';
  private pawns: Pawn[] = [];
  private round = 1;
  private turn: 'player' | 'bot' = 'player';
  private phase: LudoHudSnapshot['phase'] = 'ROLL';
  private diceValue: number | null = null;
  private consecutiveSixes = 0;
  private legalPawnIds: number[] = [];

  // Hop animation state
  private movingPawn: Pawn | null = null;
  private hopsRemaining = 0;
  private hopTimer = 0;
  private botThinkTimer = 0;

  // Telemetry
  private score = 0;
  private matchesWon = 0;
  private captures = 0;
  private turns = 0;
  private ludoLog: string[] = [];
  private loadedSixReady = false;
  private boostUsed = false;
  private reviveUsed = false;

  private elapsed = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: Callout[] = [];

  private houseRules: LudoHouseRules | null = null;
  private playerCaptures = 0;
  private botCaptures = 0;
  private customVerifyMode = false;
  private onVerifiedCallback: ((turns: number) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: LudoEngineCallbacks,
    initialSkin = 'cyan_royal'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Turbo Ludo');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.setPawnSkin(initialSkin);
    this.resetBoard(1);
    this.resize();
    this.startLoop();
  }

  public setPawnSkin(skin: string): void {
    this.pawnSkin = PAWN_SKINS[skin] ? skin : 'cyan_royal';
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

  private getTransform() {
    const scale = Math.min(this.viewWidth / LOGICAL_W, this.viewHeight / LOGICAL_H);
    const offsetX = (this.viewWidth - LOGICAL_W * scale) * 0.5;
    const offsetY = (this.viewHeight - LOGICAL_H * scale) * 0.5;
    return { scale, offsetX, offsetY };
  }

  private toLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = this.getTransform();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  public startRun(mode: GameMode, duel?: DuelChallenge | null): void {
    this.mode = mode;
    this.duelChallenge = duel ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (mode === 'daily') {
      this.seed = hashString(`gamepad-win:${this.dailyDate}:ludo`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.rng = mulberry32(this.seed);
    this.score = 0;
    this.matchesWon = 0;
    this.captures = 0;
    this.turns = 0;
    this.ludoLog = [];
    this.loadedSixReady = false;
    this.boostUsed = false;
    this.reviveUsed = false;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.houseRules = null;
    this.playerCaptures = 0;
    this.botCaptures = 0;
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.resetBoard(1);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public startCustomPreset(
    rules: LudoHouseRules,
    options?: { title?: string; verifyMode?: boolean; onVerified?: (turns: number) => void }
  ): void {
    this.startRun('daily');
    this.houseRules = { ...rules };
    this.customVerifyMode = !!options?.verifyMode;
    this.onVerifiedCallback = options?.onVerified ?? null;
    this.resetBoard(1);
    if (options?.title) {
      this.addCallout(LOGICAL_W * 0.5, BOARD_Y + 26, options.title.toUpperCase(), '#38BDF8');
    }
    this.emitHud();
  }

  private resetBoard(roundNum: number): void {
    this.round = roundNum;
    this.turn = 'player';
    this.phase = 'ROLL';
    this.diceValue = null;
    this.consecutiveSixes = 0;
    this.legalPawnIds = [];
    this.movingPawn = null;
    this.hopsRemaining = 0;
    this.playerCaptures = 0;
    this.botCaptures = 0;
    const secondStart = this.houseRules
      ? this.houseRules.preDeployedPawn
        ? 0
        : -1
      : -1;
    const firstStart = this.houseRules && !this.houseRules.preDeployedPawn ? -1 : 0;
    this.pawns = [
      { id: 1, owner: 'player', progress: firstStart },
      { id: 2, owner: 'player', progress: secondStart },
      { id: 3, owner: 'bot', progress: firstStart },
      { id: 4, owner: 'bot', progress: secondStart },
    ];
  }

  public pause(): void {
    if (this.state === 'PLAYING') this.state = 'PAUSED';
  }

  public resume(): void {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.lastTimestamp = performance.now();
    }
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

  public reviveRun(): void {
    if (this.mode !== 'endless' || this.reviveUsed) return;
    this.reviveUsed = true;
    // Send bot's non-finished lead pawn back 6 tiles and give player Loaded 6!
    const botLead = this.pawns
      .filter((p) => p.owner === 'bot' && p.progress > 0 && p.progress < 32)
      .sort((a, b) => b.progress - a.progress)[0];
    if (botLead) {
      botLead.progress = Math.max(0, botLead.progress - 6);
    } else {
      const botDone = this.pawns.find((p) => p.owner === 'bot' && p.progress === 32);
      if (botDone) botDone.progress = 26;
    }
    this.turn = 'player';
    this.phase = 'ROLL';
    this.loadedSixReady = true;
    this.state = 'PLAYING';
    this.addCallout(LOGICAL_W * 0.5, BOARD_Y + BOARD_SIZE * 0.5, 'MERCY REWIND + 6!', '#34D399');
    this.emitHud();
  }

  public applyEndlessLoadedSixBoost(): void {
    if (this.mode !== 'endless' || this.boostUsed) return;
    this.boostUsed = true;
    this.loadedSixReady = true;
    this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 14, 'LOADED 6 READY!', '#FACC15');
    this.emitHud();
  }

  public triggerAction(): void {
    if (this.state !== 'PLAYING') return;
    if (this.turn === 'player' && this.phase === 'ROLL') {
      this.rollDiceFor('player');
    } else if (this.turn === 'player' && this.phase === 'SELECT_PAWN' && this.legalPawnIds.length > 0) {
      const bestId = this.pickBestPawnId('player', this.diceValue ?? 1);
      if (bestId !== null) this.beginPawnMove(bestId);
    }
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING' || this.turn !== 'player') return;
    const pt = this.toLogical(clientX, clientY);

    if (this.phase === 'ROLL') {
      // Tapping roll deck or board triggers dice roll
      this.rollDiceFor('player');
      return;
    }

    if (this.phase === 'SELECT_PAWN') {
      // Check legal pawn taps
      for (const id of this.legalPawnIds) {
        const pawn = this.pawns.find((p) => p.id === id);
        if (!pawn) continue;
        const pos = this.getPawnXY(pawn);
        if (Math.hypot(pt.x - pos.x, pt.y - pos.y) <= 28) {
          this.beginPawnMove(id);
          return;
        }
      }
      // Convenience: if only 1 legal pawn, tapping roll deck confirms it
      if (
        this.legalPawnIds.length === 1 &&
        pt.y >= ROLL_DECK_Y - 10 &&
        pt.y <= ROLL_DECK_Y + ROLL_DECK_H + 10
      ) {
        this.beginPawnMove(this.legalPawnIds[0]);
      }
    }
  }

  private getTrackIndex(owner: 'player' | 'bot', progress: number): number | null {
    if (progress < 0 || progress > 27) return null;
    const start = owner === 'player' ? PLAYER_START_TRACK : BOT_START_TRACK;
    return (start + progress) % 28;
  }

  private isSafeTrackIdx(idx: number): boolean {
    if (SAFE_TRACK_INDICES.has(idx)) return true;
    return !!(this.houseRules?.extraSafeStars && EXTRA_TURBO_STARS.has(idx));
  }

  private canEnterHome(owner: 'player' | 'bot'): boolean {
    if (!this.houseRules?.captureRequiredToHome) return true;
    return owner === 'player' ? this.playerCaptures > 0 : this.botCaptures > 0;
  }

  private getLegalPawnIds(owner: 'player' | 'bot', roll: number): number[] {
    const ids: number[] = [];
    const homeOpen = this.canEnterHome(owner);
    for (const p of this.pawns) {
      if (p.owner !== owner || p.progress >= 32) continue;
      if (p.progress === -1) {
        if (roll === 6) ids.push(p.id);
      } else if (!homeOpen && p.progress <= 27 && p.progress + roll > 27) {
        continue;
      } else if (p.progress + roll <= 32) {
        ids.push(p.id);
      }
    }
    return ids;
  }

  private rollDiceFor(owner: 'player' | 'bot'): void {
    let roll = 1 + Math.floor(this.rng() * 6);
    if (owner === 'player' && this.loadedSixReady) {
      roll = 6;
      this.loadedSixReady = false;
    } else if (owner === 'player' && this.houseRules?.doubleDice) {
      const r1 = 1 + Math.floor(this.rng() * 6);
      const r2 = 1 + Math.floor(this.rng() * 6);
      roll = Math.max(r1, r2);
      this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 28, `TWIN DIE: ${r1} & ${r2} → ${roll}`, '#38BDF8');
    }

    this.diceValue = roll;
    if (owner === 'player') this.turns += 1;

    soundEngine.playLaunch(roll === 6);
    if (roll === 6) {
      this.consecutiveSixes += 1;
      if (this.consecutiveSixes >= 3) {
        this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 14, 'TRIPLE 6 FORFEIT!', '#FB7185');
        this.passTurn();
        return;
      }
    } else {
      this.consecutiveSixes = 0;
    }

    const legal = this.getLegalPawnIds(owner, roll);
    this.legalPawnIds = legal;

    if (legal.length === 0) {
      this.addCallout(
        LOGICAL_W * 0.5,
        ROLL_DECK_Y - 12,
        owner === 'player' ? `ROLLED ${roll} · NO MOVE` : `BOT ROLLED ${roll} · PASS`,
        '#94A3B8'
      );
      this.passTurn();
      return;
    }

    if (owner === 'player') {
      if (legal.length === 1) {
        this.beginPawnMove(legal[0]);
      } else {
        this.phase = 'SELECT_PAWN';
        this.emitHud();
      }
    } else {
      this.phase = 'BOT_THINK';
      this.botThinkTimer = this.houseRules?.fastMode ? 0.18 : 0.42;
      this.emitHud();
    }
  }

  private pickBestPawnId(owner: 'player' | 'bot', roll: number): number | null {
    const legal = this.getLegalPawnIds(owner, roll);
    if (legal.length === 0) return null;
    const opp: 'player' | 'bot' = owner === 'player' ? 'bot' : 'player';

    let bestId = legal[0];
    let bestWeight = -Infinity;

    for (const id of legal) {
      const p = this.pawns.find((x) => x.id === id)!;
      const targetProgress = p.progress === -1 ? 0 : p.progress + roll;
      let weight = targetProgress;

      if (targetProgress === 32) weight += 400; // Crown home
      if (p.progress === -1) weight += 120; // Exit yard

      const destTrack = this.getTrackIndex(owner, targetProgress);
      if (destTrack !== null) {
        if (this.isSafeTrackIdx(destTrack)) weight += 75;
        const canCapture = this.pawns.some(
          (o) =>
            o.owner === opp &&
            !this.isSafeTrackIdx(destTrack) &&
            this.getTrackIndex(opp, o.progress) === destTrack
        );
        if (canCapture) weight += this.canEnterHome(owner) ? 320 : 480;
      }

      if (weight > bestWeight) {
        bestWeight = weight;
        bestId = id;
      }
    }
    return bestId;
  }

  private beginPawnMove(pawnId: number): void {
    const pawn = this.pawns.find((p) => p.id === pawnId);
    if (!pawn || this.diceValue === null) return;

    this.legalPawnIds = [];
    if (pawn.progress === -1) {
      pawn.progress = 0;
      if (pawn.owner === 'player') {
        this.score += 30;
        this.checkDuelProgress();
      }
      soundEngine.playTick();
      const pos = this.getPawnXY(pawn);
      this.spawnSparks(pos.x, pos.y, '#38BDF8', 10);
      this.finishPawnStepResolution(pawn);
      return;
    }

    this.movingPawn = pawn;
    this.hopsRemaining = this.diceValue;
    this.hopTimer = this.houseRules?.fastMode ? 0.04 : 0.08;
    this.phase = 'MOVING';
    this.emitHud();
  }

  private finishPawnStepResolution(pawn: Pawn): void {
    const owner = pawn.owner;
    const opp: 'player' | 'bot' = owner === 'player' ? 'bot' : 'player';
    let bonusRoll = this.diceValue === 6;
    const pos = this.getPawnXY(pawn);

    if (owner === 'player' && pawn.progress > 0 && pawn.progress <= 32) {
      this.score += (this.diceValue ?? 0) * 6;
    }

    // Crown Home arrival
    if (pawn.progress === 32) {
      bonusRoll = true;
      soundEngine.playGolfSink(true);
      this.shockwaves.push({
        x: pos.x,
        y: pos.y,
        radius: 6,
        maxRadius: 46,
        life: 0.34,
        maxLife: 0.34,
        color: owner === 'player' ? '#38BDF8' : '#F59E0B',
      });
      if (owner === 'player') {
        this.score += 280;
        this.ludoLog.push('👑');
        this.addCallout(pos.x, pos.y - 16, 'CROWN HOME +280!', '#34D399');
      } else {
        this.addCallout(pos.x, pos.y - 16, 'BOT CROWN!', '#F59E0B');
      }
    } else {
      // Check Capture
      const trackIdx = this.getTrackIndex(owner, pawn.progress);
      if (trackIdx !== null) {
        if (owner === 'player' && this.isSafeTrackIdx(trackIdx)) {
          this.score += 25;
        }
        if (!this.isSafeTrackIdx(trackIdx)) {
          for (const foe of this.pawns) {
            if (foe.owner === opp && this.getTrackIndex(opp, foe.progress) === trackIdx) {
              foe.progress = -1;
              bonusRoll = true;
              soundEngine.playHordePop(true);
              this.spawnSparks(pos.x, pos.y, '#FB7185', 18);
              if (owner === 'player') {
                this.playerCaptures += 1;
                this.captures += 1;
                this.score += 160;
                this.ludoLog.push('⚔️');
                this.addCallout(pos.x, pos.y - 16, 'CAPTURED +160!', '#FB7185');
              } else {
                this.botCaptures += 1;
                this.addCallout(pos.x, pos.y - 16, 'BOT CAPTURED YOU!', '#FB7185');
              }
            }
          }
        }
      }
    }

    this.checkDuelProgress();

    // Check Match Win
    const playerHome = this.pawns.filter((p) => p.owner === 'player' && p.progress === 32).length;
    const botHome = this.pawns.filter((p) => p.owner === 'bot' && p.progress === 32).length;

    if (playerHome >= 2) {
      this.matchesWon += 1;
      const winBonus = 550;
      this.score += winBonus;
      this.ludoLog.push('🏆');
      if (this.ludoLog.length > 12) this.ludoLog.shift();
      soundEngine.playSignalSolved();
      this.checkDuelProgress();

      if (this.customVerifyMode && this.onVerifiedCallback) {
        this.state = 'PAUSED';
        this.onVerifiedCallback(this.turns);
        return;
      }

      if (this.mode === 'endless' && !this.houseRules) {
        this.addCallout(LOGICAL_W * 0.5, BOARD_Y + BOARD_SIZE * 0.5, `MATCH WON +${winBonus}!`, '#34D399');
        this.resetBoard(this.round + 1);
        this.emitHud();
        return;
      }
      this.finishRun('complete', false);
      return;
    }

    if (botHome >= 2) {
      soundEngine.playCrash();
      this.finishRun('overrun', this.mode === 'endless' && !this.reviveUsed && !this.houseRules);
      return;
    }

    if (bonusRoll) {
      this.phase = owner === 'player' ? 'ROLL' : 'BOT_THINK';
      if (owner === 'bot') {
        this.botThinkTimer = this.houseRules?.fastMode ? 0.2 : 0.45;
      } else {
        this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 12, 'BONUS ROLL!', '#FACC15');
      }
      this.emitHud();
      return;
    }

    this.passTurn();
  }

  private passTurn(): void {
    this.turn = this.turn === 'player' ? 'bot' : 'player';
    this.consecutiveSixes = 0;
    if (this.turn === 'player') {
      this.phase = 'ROLL';
    } else {
      this.phase = 'BOT_THINK';
      this.diceValue = null;
      this.botThinkTimer = this.houseRules?.fastMode ? 0.2 : 0.48;
    }
    this.emitHud();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsed += dt;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) this.shockwaves.splice(i, 1);
      else s.radius = 6 + (s.maxRadius - 6) * (1 - s.life / s.maxLife);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.state !== 'PLAYING') return;

    if (this.phase === 'MOVING' && this.movingPawn) {
      this.hopTimer -= dt;
      if (this.hopTimer <= 0) {
        this.movingPawn.progress += 1;
        this.hopsRemaining -= 1;
        soundEngine.playTick();
        if (this.hopsRemaining <= 0) {
          const finishedPawn = this.movingPawn;
          this.movingPawn = null;
          this.finishPawnStepResolution(finishedPawn);
        } else {
          this.hopTimer = this.houseRules?.fastMode ? 0.04 : 0.085;
        }
      }
      return;
    }

    if (this.turn === 'bot' && this.phase === 'BOT_THINK') {
      this.botThinkTimer -= dt;
      if (this.botThinkTimer <= 0) {
        if (this.diceValue === null || this.legalPawnIds.length === 0) {
          this.rollDiceFor('bot');
        } else {
          const id = this.pickBestPawnId('bot', this.diceValue);
          if (id !== null) this.beginPawnMove(id);
          else this.passTurn();
        }
      }
    }
  }

  private getCellCenter(col: number, row: number): { x: number; y: number } {
    return {
      x: BOARD_X + (col + 0.5) * CELL,
      y: BOARD_Y + (row + 0.5) * CELL,
    };
  }

  private getPawnXY(pawn: Pawn): { x: number; y: number } {
    if (pawn.progress === -1) {
      // Yard slots inside center inner quadrant
      const offset = pawn.id % 2 === 0 ? -24 : 24;
      return pawn.owner === 'player'
        ? { x: BOARD_X + BOARD_SIZE * 0.28 + offset, y: BOARD_Y + BOARD_SIZE * 0.72 }
        : { x: BOARD_X + BOARD_SIZE * 0.72 + offset, y: BOARD_Y + BOARD_SIZE * 0.28 };
    }

    if (pawn.progress <= 27) {
      const idx = this.getTrackIndex(pawn.owner, pawn.progress)!;
      const cell = TRACK_COORDS[idx];
      const base = this.getCellCenter(cell.col, cell.row);
      // Slight offset if friendly/enemy pawn shares the same cell
      const peers = this.pawns.filter(
        (other) =>
          other !== pawn &&
          other.progress >= 0 &&
          other.progress <= 27 &&
          this.getTrackIndex(other.owner, other.progress) === idx
      );
      if (peers.length > 0) {
        const shift = pawn.id % 2 === 0 ? -7 : 7;
        return { x: base.x + shift, y: base.y - shift * 0.6 };
      }
      return base;
    }

    if (pawn.progress <= 31) {
      const step = pawn.progress - 27; // 1..4
      return pawn.owner === 'player'
        ? { x: BOARD_X + (1.2 + step * 0.62) * CELL, y: BOARD_Y + (6.8 - step * 0.62) * CELL }
        : { x: BOARD_X + (6.8 - step * 0.62) * CELL, y: BOARD_Y + (1.2 + step * 0.62) * CELL };
    }

    // Center Crown Finish (progress === 32)
    const cx = BOARD_X + BOARD_SIZE * 0.5;
    const cy = BOARD_Y + BOARD_SIZE * 0.5;
    const shift = pawn.id % 2 === 0 ? -12 : 12;
    return pawn.owner === 'player' ? { x: cx + shift, y: cy + 12 } : { x: cx + shift, y: cy - 12 };
  }

  private checkDuelProgress(): void {
    if (
      this.mode === 'duel' &&
      this.duelChallenge &&
      !this.duelBeatNotified &&
      this.score > this.duelChallenge.targetScore
    ) {
      this.duelBeatNotified = true;
      soundEngine.playDuelWin();
      this.addCallout(LOGICAL_W * 0.5, 76, 'PASSED RIVAL SCORE!', '#FACC15');
    }
  }

  private finishRun(reason: RunStats['failureReason'], canRevive: boolean): void {
    this.state = 'GAME_OVER';
    this.callbacks.onGameOver({
      game: 'ludo',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: this.matchesWon,
      perfectSnaps: this.captures,
      grazes: this.turns,
      maxStreak: this.round,
      flightLog: [],
      failureReason: reason,
      ludoMatchesWon: this.matchesWon,
      ludoCaptures: this.captures,
      ludoTurns: this.turns,
      ludoLog: [...this.ludoLog],
      canRevive,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 160;
      const life = 0.25 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.2,
        color,
      });
    }
  }

  private addCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, vy: -30, text, color, life: 0.95, maxLife: 0.95 });
  }

  private emitHud(): void {
    const playerHome = this.pawns.filter((p) => p.owner === 'player' && p.progress === 32).length;
    const botHome = this.pawns.filter((p) => p.owner === 'bot' && p.progress === 32).length;
    this.callbacks.onHudUpdate({
      score: this.score,
      round: this.round,
      turn: this.turn,
      diceValue: this.diceValue,
      phase: this.phase,
      playerHome,
      botHome,
      captures: this.captures,
      turns: this.turns,
      loadedSixReady: this.loadedSixReady,
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#060914';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const { scale, offsetX, offsetY } = this.getTransform();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const skin = PAWN_SKINS[this.pawnSkin] ?? PAWN_SKINS.cyan_royal;

    // Board Backing Card with tabletop warmth
    const halo = ctx.createRadialGradient(
      BOARD_X + BOARD_SIZE * 0.5,
      BOARD_Y + BOARD_SIZE * 0.5,
      20,
      BOARD_X + BOARD_SIZE * 0.5,
      BOARD_Y + BOARD_SIZE * 0.5,
      BOARD_SIZE * 0.72
    );
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, BOARD_Y - 30, LOGICAL_W, BOARD_SIZE + 60);

    ctx.fillStyle = '#0F182E';
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(BOARD_X - 8, BOARD_Y - 8, BOARD_SIZE + 16, BOARD_SIZE + 16, 18);
    ctx.fill();
    ctx.stroke();

    // Inner Board Courtyard
    ctx.fillStyle = '#121E38';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(BOARD_X + CELL, BOARD_Y + CELL, CELL * 6, CELL * 6, 10);
    ctx.fill();
    ctx.stroke();

    // Player & Bot Yard Pads
    ctx.fillStyle = skin.lane;
    ctx.strokeStyle = skin.main;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(BOARD_X + BOARD_SIZE * 0.17, BOARD_Y + BOARD_SIZE * 0.65, 84, 46, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(234, 179, 8, 0.22)';
    ctx.strokeStyle = '#EAB308';
    ctx.beginPath();
    ctx.roundRect(BOARD_X + BOARD_SIZE * 0.59, BOARD_Y + BOARD_SIZE * 0.21, 84, 46, 10);
    ctx.fill();
    ctx.stroke();

    // Center Finish Crown Medallion
    const cx = BOARD_X + BOARD_SIZE * 0.5;
    const cy = BOARD_Y + BOARD_SIZE * 0.5;
    ctx.fillStyle = '#19253F';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', cx, cy + 1);

    // Home Stretch Diagonal Stepping Stones (4 each)
    for (let step = 1; step <= 4; step++) {
      const px = BOARD_X + (1.2 + step * 0.62) * CELL;
      const py = BOARD_Y + (6.8 - step * 0.62) * CELL;
      ctx.fillStyle = skin.lane;
      ctx.strokeStyle = skin.main;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const bx = BOARD_X + (6.8 - step * 0.62) * CELL;
      const by = BOARD_Y + (1.2 + step * 0.62) * CELL;
      ctx.fillStyle = 'rgba(234, 179, 8, 0.22)';
      ctx.strokeStyle = '#EAB308';
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 28 Perimeter Track Tiles
    for (let i = 0; i < TRACK_COORDS.length; i++) {
      const { col, row } = TRACK_COORDS[i];
      const tx = BOARD_X + col * CELL + 2;
      const ty = BOARD_Y + row * CELL + 2;
      const size = CELL - 4;

      if (i === PLAYER_START_TRACK) {
        ctx.fillStyle = skin.lane;
        ctx.strokeStyle = skin.main;
      } else if (i === BOT_START_TRACK) {
        ctx.fillStyle = 'rgba(234, 179, 8, 0.26)';
        ctx.strokeStyle = '#EAB308';
      } else if (this.isSafeTrackIdx(i)) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#182542' : '#1D2C4D';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      }

      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(tx, ty, size, size, 8);
      ctx.fill();
      ctx.stroke();

      if (this.isSafeTrackIdx(i)) {
        ctx.fillStyle = i === PLAYER_START_TRACK ? skin.main : i === BOT_START_TRACK ? '#FACC15' : '#FBBF24';
        ctx.font = '700 13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', tx + size * 0.5, ty + size * 0.5 + 1);
      }
    }

    // Destination ghost rings for legal selectable pawns
    if (this.phase === 'SELECT_PAWN' && this.diceValue !== null) {
      for (const id of this.legalPawnIds) {
        const pawn = this.pawns.find((p) => p.id === id);
        if (!pawn) continue;
        const previewPawn: Pawn = {
          ...pawn,
          progress: pawn.progress === -1 ? 0 : pawn.progress + this.diceValue,
        };
        const dest = this.getPawnXY(previewPawn);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(dest.x, dest.y, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Pawns
    for (const pawn of this.pawns) {
      const pos = this.getPawnXY(pawn);
      const isLegal = this.phase === 'SELECT_PAWN' && this.legalPawnIds.includes(pawn.id);

      if (isLegal) {
        const pulse = 1 + Math.sin(this.elapsed * 8) * 0.12;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 19 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.arc(pos.x + 1, pos.y + 2.5, 13.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pawn.owner === 'player' ? skin.main : '#EAB308';
      ctx.strokeStyle = pawn.owner === 'player' ? skin.rim : '#FEF9C3';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090D16';
      ctx.font = '700 10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pawn.owner === 'player' ? 'P' : 'B', pos.x, pos.y + 0.5);
    }

    // Bottom Tactile Roll Die Pad
    const canRoll = this.turn === 'player' && this.phase === 'ROLL';
    ctx.fillStyle = canRoll ? 'rgba(56, 189, 248, 0.16)' : '#0D1426';
    ctx.strokeStyle = canRoll ? skin.main : 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ROLL_DECK_X, ROLL_DECK_Y, ROLL_DECK_W, ROLL_DECK_H, 16);
    ctx.fill();
    ctx.stroke();

    // Die Face Icon on Left
    const dieX = ROLL_DECK_X + 16;
    const dieY = ROLL_DECK_Y + 12;
    const dieS = 44;
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = this.turn === 'player' ? skin.main : '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(dieX, dieY, dieS, dieS, 10);
    ctx.fill();
    ctx.stroke();

    this.drawDicePips(ctx, dieX, dieY, dieS, this.diceValue ?? 6, this.turn === 'player' ? '#0F172A' : '#B45309');

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 15px Space Grotesk, Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label =
      this.turn === 'bot'
        ? 'BOT TURN...'
        : this.phase === 'SELECT_PAWN'
        ? `TAP A GLOWING PAWN (+${this.diceValue})`
        : this.loadedSixReady
        ? 'TAP TO ROLL LOADED 6!'
        : 'TAP OR SPACE TO ROLL DIE';
    ctx.fillText(label, dieX + dieS + 16, ROLL_DECK_Y + ROLL_DECK_H * 0.5);

    // Shockwaves, Particles & Callouts
    for (const s of this.shockwaves) {
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / (c.maxLife * 0.45));
      ctx.fillStyle = c.color;
      ctx.font = '700 14px Space Grotesk, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDicePips(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    value: number,
    color: string
  ): void {
    const q1 = x + size * 0.28;
    const q2 = x + size * 0.5;
    const q3 = x + size * 0.72;
    const r1 = y + size * 0.28;
    const r2 = y + size * 0.5;
    const r3 = y + size * 0.72;

    const pips: Array<[number, number]> = [];
    if (value === 1) pips.push([q2, r2]);
    else if (value === 2) pips.push([q1, r1], [q3, r3]);
    else if (value === 3) pips.push([q1, r1], [q2, r2], [q3, r3]);
    else if (value === 4) pips.push([q1, r1], [q3, r1], [q1, r3], [q3, r3]);
    else if (value === 5) pips.push([q1, r1], [q3, r1], [q2, r2], [q1, r3], [q3, r3]);
    else pips.push([q1, r1], [q3, r1], [q1, r2], [q3, r2], [q1, r3], [q3, r3]);

    ctx.fillStyle = color;
    for (const [px, py] of pips) {
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
