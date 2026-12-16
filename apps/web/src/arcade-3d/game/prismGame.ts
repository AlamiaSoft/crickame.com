import {
  PolyShapeKind,
  PolyTable,
  raycastPolyBank,
  resolveCirclePolyWalls,
  Vec2,
} from './polyArena';
import {
  ALL_PRISM_SHAPES,
  generatePrismVault,
  PRISM_ARENA,
  PRISM_VAULT_H,
  PRISM_VAULT_W,
  PrismGameMode,
  PrismKind,
  PrismPlacementSpec,
  PrismVaultBlueprint,
  PrismWorldTheme,
} from './prismStageGenerator';
import { StageObjective, StageObjectiveTracker } from './stageGenerator';

export type PrismPhase = 'START' | 'PLAYING' | 'STAGE_CLEAR' | 'GAME_OVER';
export type PrismRenderMode = '3d' | '2d';

export interface PrismHud {
  phase: PrismPhase;
  mode: PrismGameMode;
  stage: number;
  stageCode: string;
  vaultTitle: string;
  vaultSubtitle: string;
  worldName: string;
  worldAccentHex: string;
  shapeLabel: string;
  formationLabel: string;
  isBossVault: boolean;
  score: number;
  bestScore: number;
  shotsLeft: number;
  maxShots: number;
  parShots: number;
  prismsLeft: number;
  totalPrisms: number;
  bankMultiplier: number;
  comboCount: number;
  paddleSaves: number;
  statusNote: string;
  sfxOn: boolean;
  objectives: StageObjective[];
  hasReplay: boolean;
  isReplaying: boolean;
  replayBadge: string;
  clearedStars: number;
  bestBankThisStage: number;
}

export interface CrystalPrism {
  id: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  sides: number;
  kind: PrismKind;
  hitFlash: number;
  rot: number;
}

export interface EnergyOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  banks: number;
  alive: boolean;
  trail: Vec2[];
}

export interface Shard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface Callout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface PrismVolleyRecording {
  vaultSeed: number;
  stageCode: string;
  vaultTitle: string;
  prismsSnapshot: CrystalPrism[];
  cueX: number;
  cueY: number;
  shotAngle: number;
  pendingCount: number;
  paddleStartX: number;
  paddleSamples: Array<{ t: number; x: number }>;
  maxBank: number;
  prismsShattered: number;
  clearedVault: boolean;
}

export interface Prism3DSimState {
  vaultRevision: number;
  poly: PolyTable;
  theme: PrismWorldTheme;
  prisms: readonly CrystalPrism[];
  orbs: readonly EnergyOrb[];
  shards: readonly Shard[];
  rings: readonly ShockRing[];
  paddleX: number;
  paddleY: number;
  paddleW: number;
  paddleH: number;
  paddleFlash: number;
  cueX: number;
  cueY: number;
  canShoot: boolean;
  dragging: boolean;
  aimPower: number;
  aimPreviewPoints: readonly Vec2[];
  aimBankCount: number;
  slowMoFactor: number;
  slowMoFocus: Vec2 | null;
  shakeX: number;
  shakeY: number;
  elapsed: number;
  phase: PrismPhase;
  isReplaying: boolean;
}

const CLEARED_STAGES_KEY = 'gamepad_prism_cleared_v2';
const BEST_SCORE_KEY = 'gamepad_prism_best';

export class PrismBreakEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: PrismHud) => void;
  private rafId = 0;
  private lastTs = 0;
  private elapsed = 0;

  private renderMode: PrismRenderMode = '3d';
  private vw = 960;
  private vh = 640;
  private viewScale = 1;
  private viewOffX = 0;
  private viewOffY = 0;

  private mode: PrismGameMode = 'CAMPAIGN';
  private stage = 1;
  private shapeOverrideIndex: number | null = null;
  private currentBlueprint!: PrismVaultBlueprint;
  private poly!: PolyTable;
  private vaultRevision = 0;
  private drainMinX = 140;
  private drainMaxX = 460;

  private phase: PrismPhase = 'START';
  private score = 0;
  private bestScore = 0;
  private shotsLeft = 9;
  private maxShots = 9;
  private bankMultiplier = 1;
  private bestBankThisStage = 1;
  private comboCount = 0;
  private paddleSaves = 0;
  private statusNote = 'Drag to bank off polygon rails · Slide paddle to rally orbs';
  private sfxOn = true;

  private audioCtx: AudioContext | null = null;
  private audioBus: GainNode | null = null;
  private audioDest: MediaStreamAudioDestinationNode | null = null;

  private objectiveTracker: StageObjectiveTracker | null = null;
  private clearedStages = new Set<number>();

  private prisms: CrystalPrism[] = [];
  private totalPrisms = 0;
  private orbs: EnergyOrb[] = [];
  private nextOrbId = 1;
  private shards: Shard[] = [];
  private rings: ShockRing[] = [];
  private callouts: Callout[] = [];

  private paddleX = PRISM_VAULT_W * 0.5;
  private paddleY = PRISM_ARENA.y + PRISM_ARENA.h - 24;
  private paddleW = 108;
  private paddleH = 12;
  private paddleLeftHeld = false;
  private paddleRightHeld = false;
  private paddleFlash = 0;

  private cueX = PRISM_VAULT_W * 0.5;
  private cueY = PRISM_ARENA.y + PRISM_ARENA.h - 54;
  private dragging = false;
  private dragPointerId = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragDist = 0;
  private aimVx = 0;
  private aimVy = -1;
  private aimPower = 0;
  private aimPreviewPoints: Vec2[] = [];
  private aimBankCount = 0;

  private pendingShots = 0;
  private pendingTimer = 0;
  private shotAngle = -Math.PI / 2;

  private slowMoTimer = 0;
  private slowMoFactor = 1;
  private slowMoFocus: Vec2 | null = null;
  private shakeTimer = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;

  private pendingEnd: 'NONE' | 'STAGE_CLEAR' | 'GAME_OVER' = 'NONE';
  private endDelayTimer = 0;
  private bannerText = '';
  private bannerSub = '';

  // Deterministic Volley Replay state
  private activeRecording: PrismVolleyRecording | null = null;
  private recordingClock = 0;
  private recordingSampleAccum = 0;
  private lastVolley: PrismVolleyRecording | null = null;
  private bestVolley: PrismVolleyRecording | null = null;
  private isReplaying = false;
  private replayData: PrismVolleyRecording | null = null;
  private replayClock = 0;
  private replayOnFinish: (() => void) | null = null;
  private preReplayPhase: PrismPhase = 'STAGE_CLEAR';
  private preReplayPrisms: CrystalPrism[] = [];
  private preReplayPaddleX = PRISM_VAULT_W * 0.5;

  private hudEmitAccum = 0;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: PrismHud) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.onHud = onHud;

    try {
      const saved = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      if (Number.isFinite(saved)) this.bestScore = saved;
      const clearedRaw = localStorage.getItem(CLEARED_STAGES_KEY);
      if (clearedRaw) {
        const parsed = JSON.parse(clearedRaw) as number[];
        if (Array.isArray(parsed)) {
          parsed.forEach((n) => {
            if (Number.isFinite(n)) this.clearedStages.add(n);
          });
        }
      }
    } catch {
      // ignore storage errors
    }

    this.handleResize();
    this.buildStage(1, 'CAMPAIGN');

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.addEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.addEventListener('pointercancel', this.onCanvasPointerUp);

    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.removeEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.removeEventListener('pointerup', this.onCanvasPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onCanvasPointerUp);
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
      this.audioBus = null;
      this.audioDest = null;
    }
  }

  public setRenderMode(mode: PrismRenderMode): void {
    this.renderMode = mode;
    if (mode === '2d') {
      this.handleResize();
      this.render2D();
    }
  }

  public getAudioStream(): MediaStream | null {
    this.unlockAudio();
    return this.audioDest ? this.audioDest.stream : null;
  }

  public getClearedStages(): number[] {
    return Array.from(this.clearedStages);
  }

  public startGame(): void {
    this.unlockAudio();
    this.stopReplay();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartStage(): void {
    this.unlockAudio();
    this.stopReplay();
    this.buildStage(this.stage, this.mode);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public nextStage(): void {
    this.unlockAudio();
    this.stopReplay();
    this.shapeOverrideIndex = null;
    if (this.mode === 'DAILY') {
      this.mode = 'CAMPAIGN';
      this.buildStage(1, 'CAMPAIGN');
    } else {
      this.buildStage(this.stage + 1, this.mode);
    }
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public selectStage(stageNum: number, mode: PrismGameMode = 'CAMPAIGN'): void {
    this.unlockAudio();
    this.stopReplay();
    this.shapeOverrideIndex = null;
    this.buildStage(Math.max(1, stageNum), mode);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public startDailyVault(): void {
    this.selectStage(1, 'DAILY');
  }

  public startEndlessFrom(stageNum = 13): void {
    this.selectStage(Math.max(13, stageNum), 'ENDLESS');
  }

  public randomizeShape(): void {
    this.unlockAudio();
    this.stopReplay();
    const currentKind = this.poly?.kind ?? 'OCTAGON';
    const currentIdx = ALL_PRISM_SHAPES.indexOf(currentKind);
    this.shapeOverrideIndex = (currentIdx + 1) % ALL_PRISM_SHAPES.length;
    this.buildStage(this.stage, this.mode);
    if (this.phase !== 'START') this.phase = 'PLAYING';
    this.statusNote = `Vault morphed to ${this.poly.label}`;
    this.emitHud();
  }

  public toggleSfx(): boolean {
    this.sfxOn = !this.sfxOn;
    this.emitHud();
    return this.sfxOn;
  }

  public setPaddleInput(left: boolean, right: boolean): void {
    this.paddleLeftHeld = left;
    this.paddleRightHeld = right;
  }

  public quickLaunchOrb(): void {
    this.unlockAudio();
    if (this.isReplaying) return;
    if (this.phase === 'START') {
      this.startGame();
      return;
    }
    if (this.phase === 'STAGE_CLEAR') {
      this.nextStage();
      return;
    }
    if (this.phase === 'GAME_OVER') {
      this.restartStage();
      return;
    }
    if (!this.canShoot()) return;
    // Slight bank angle toward the upper rails for lively keyboard/gamepad play
    const offset = ((this.maxShots - this.shotsLeft) % 2 === 0 ? 1 : -1) * 0.28;
    const angle = -Math.PI / 2 + offset;
    this.launchVolley(angle);
  }

  public startReplay(onFinished?: () => void): boolean {
    const rec = this.bestVolley ?? this.lastVolley;
    if (!rec) return false;
    this.unlockAudio();

    if (!this.isReplaying) {
      this.preReplayPhase = this.phase;
      this.preReplayPrisms = this.prisms.map((p) => ({ ...p }));
      this.preReplayPaddleX = this.paddleX;
    }

    this.isReplaying = true;
    this.replayData = rec;
    this.replayClock = 0;
    this.replayOnFinish = onFinished ?? null;

    this.orbs = [];
    this.shards = [];
    this.rings = [];
    this.callouts = [];
    this.dragging = false;
    this.aimPreviewPoints = [];
    this.pendingEnd = 'NONE';
    this.slowMoTimer = 0;
    this.slowMoFactor = 1;
    this.slowMoFocus = null;

    this.prisms = rec.prismsSnapshot.map((p) => ({ ...p, hitFlash: 0 }));
    this.cueX = rec.cueX;
    this.cueY = rec.cueY;
    this.paddleX = rec.paddleStartX;
    this.shotAngle = rec.shotAngle;
    this.pendingShots = rec.pendingCount;
    this.pendingTimer = 0;
    this.bankMultiplier = 1;
    this.comboCount = 0;
    this.statusNote = `Replaying ${rec.stageCode} · ${rec.maxBank >= 2 ? `Bank ×${rec.maxBank}` : 'Highlight Volley'}`;
    this.emitHud();
    return true;
  }

  public stopReplay(): void {
    if (!this.isReplaying) return;
    const cb = this.replayOnFinish;
    this.replayOnFinish = null;
    this.isReplaying = false;
    this.replayData = null;
    this.orbs = [];
    this.pendingShots = 0;
    this.slowMoTimer = 0;
    this.slowMoFactor = 1;
    this.slowMoFocus = null;
    this.prisms = this.preReplayPrisms.map((p) => ({ ...p }));
    this.paddleX = this.preReplayPaddleX;
    this.phase = this.preReplayPhase;
    this.statusNote = 'Replay complete';
    this.emitHud();
    if (cb) cb();
  }

  public get3DSnapshot(): Prism3DSimState {
    return {
      vaultRevision: this.vaultRevision,
      poly: this.poly,
      theme: this.currentBlueprint.payload.theme,
      prisms: this.prisms,
      orbs: this.orbs,
      shards: this.shards,
      rings: this.rings,
      paddleX: this.paddleX,
      paddleY: this.paddleY,
      paddleW: this.paddleW,
      paddleH: this.paddleH,
      paddleFlash: this.paddleFlash,
      cueX: this.cueX,
      cueY: this.cueY,
      canShoot: this.canShoot(),
      dragging: this.dragging && this.dragDist >= 16 && this.aimPower > 0.14,
      aimPower: this.aimPower,
      aimPreviewPoints: this.aimPreviewPoints,
      aimBankCount: this.aimBankCount,
      slowMoFactor: this.slowMoFactor,
      slowMoFocus: this.slowMoFocus,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      elapsed: this.elapsed,
      phase: this.phase,
      isReplaying: this.isReplaying,
    };
  }

  public handleVaultPointerDown(vx: number, vy: number, pointerId: number): void {
    this.unlockAudio();
    if (this.isReplaying) return;
    if (this.phase === 'START') {
      this.startGame();
      return;
    }
    if (this.phase !== 'PLAYING' || this.pendingEnd !== 'NONE') return;

    if (this.orbs.length > 0 || this.pendingShots > 0) {
      this.setPaddleTarget(vx);
      return;
    }

    this.dragging = true;
    this.dragPointerId = pointerId;
    this.dragStartX = vx;
    this.dragStartY = vy;
    this.dragDist = 0;
    this.aimPower = 0;
    this.aimPreviewPoints = [];
    this.aimBankCount = 0;
    this.setPaddleTarget(vx);
  }

  public handleVaultPointerMove(vx: number, vy: number, pointerId: number): void {
    if (this.isReplaying) return;
    if (this.phase !== 'PLAYING') return;

    if (this.orbs.length > 0 || this.pendingShots > 0 || !this.dragging) {
      this.setPaddleTarget(vx);
    }

    if (!this.dragging || (this.dragPointerId !== -1 && pointerId !== this.dragPointerId)) return;

    const dx = this.dragStartX - vx;
    const dy = this.dragStartY - vy;
    const rawDist = Math.hypot(dx, dy);
    this.dragDist = rawDist;

    let ax = dx;
    let ay = dy;
    if (ay > -14) {
      // Allow forward point-to-aim when dragging above the cue orb
      ax = vx - this.cueX;
      ay = vy - this.cueY;
    }
    const len = Math.hypot(ax, ay) || 1;
    this.aimVx = ax / len;
    this.aimVy = Math.min(-0.18, ay / len);
    const normLen = Math.hypot(this.aimVx, this.aimVy) || 1;
    this.aimVx /= normLen;
    this.aimVy /= normLen;
    this.aimPower = Math.min(1, Math.max(0.18, rawDist / 135));

    if (this.dragDist >= 16 && this.aimPower > 0.14) {
      const path = raycastPolyBank(
        this.cueX,
        this.cueY,
        this.aimVx,
        this.aimVy,
        this.poly.edges,
        740,
        2
      );
      this.aimPreviewPoints = path.points;
      this.aimBankCount = path.bankCount;
    } else {
      this.aimPreviewPoints = [];
      this.aimBankCount = 0;
    }
  }

  public handleVaultPointerUp(pointerId: number): void {
    if (!this.dragging || (this.dragPointerId !== -1 && pointerId !== this.dragPointerId)) return;
    this.dragging = false;
    this.dragPointerId = -1;
    const wasValidShot =
      this.phase === 'PLAYING' &&
      this.canShoot() &&
      this.dragDist >= 16 &&
      this.aimPower > 0.14;
    this.aimPreviewPoints = [];
    this.aimBankCount = 0;

    if (wasValidShot) {
      const angle = Math.atan2(this.aimVy, this.aimVx);
      this.launchVolley(angle);
    }
  }

  private launchVolley(angle: number): void {
    const volleyCount = 2 + Math.min(2, Math.floor((this.stage - 1) / 3));

    // Snapshot exact vault state for deterministic highlight replay
    this.activeRecording = {
      vaultSeed: this.currentBlueprint.seed,
      stageCode: this.currentBlueprint.payload.stageCode,
      vaultTitle: this.currentBlueprint.title,
      prismsSnapshot: this.prisms.map((p) => ({ ...p, hitFlash: 0 })),
      cueX: this.cueX,
      cueY: this.cueY,
      shotAngle: angle,
      pendingCount: volleyCount,
      paddleStartX: this.paddleX,
      paddleSamples: [{ t: 0, x: this.paddleX }],
      maxBank: 1,
      prismsShattered: 0,
      clearedVault: false,
    };
    this.recordingClock = 0;
    this.recordingSampleAccum = 0;

    this.shotsLeft = Math.max(0, this.shotsLeft - 1);
    this.shotAngle = angle;
    this.pendingShots = volleyCount;
    this.pendingTimer = 0;
    this.bankMultiplier = 1;
    this.comboCount = 0;
    this.statusNote = 'Volley away · Slide paddle to rally returning orbs';
    this.playTone(540, 0.08, 'triangle', 0.09);
    this.emitHud();
  }

  private buildStage(stageNum: number, mode: PrismGameMode): void {
    this.mode = mode;
    this.stage = stageNum;

    const shapeOverride: PolyShapeKind | undefined =
      this.shapeOverrideIndex !== null
        ? ALL_PRISM_SHAPES[this.shapeOverrideIndex % ALL_PRISM_SHAPES.length]
        : undefined;

    this.currentBlueprint = generatePrismVault(mode, stageNum, shapeOverride);
    this.poly = this.currentBlueprint.payload.poly;
    this.vaultRevision += 1;

    this.updateDrainBounds();
    this.objectiveTracker = new StageObjectiveTracker(this.currentBlueprint.objectives);

    this.prisms = this.currentBlueprint.payload.prisms.map((spec: PrismPlacementSpec) => ({
      ...spec,
      hitFlash: 0,
    }));
    this.totalPrisms = this.prisms.length;
    this.maxShots = this.currentBlueprint.payload.maxShots;
    this.shotsLeft = this.maxShots;
    this.bankMultiplier = 1;
    this.bestBankThisStage = 1;
    this.comboCount = 0;
    this.paddleSaves = 0;

    this.orbs = [];
    this.shards = [];
    this.rings = [];
    this.callouts = [];
    this.pendingShots = 0;
    this.dragging = false;
    this.aimPreviewPoints = [];
    this.aimBankCount = 0;
    this.pendingEnd = 'NONE';
    this.endDelayTimer = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.slowMoTimer = 0;
    this.slowMoFactor = 1;
    this.slowMoFocus = null;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.shakeX = 0;
    this.shakeY = 0;

    this.activeRecording = null;
    this.lastVolley = null;
    this.bestVolley = null;

    this.paddleY = PRISM_ARENA.y + PRISM_ARENA.h - 24;
    this.paddleX = (this.drainMinX + this.drainMaxX) * 0.5;
    this.cueX = this.paddleX;
    this.cueY = PRISM_ARENA.y + PRISM_ARENA.h - 54;
    this.statusNote = `${this.currentBlueprint.payload.stageCode} · ${this.currentBlueprint.title} — ${this.poly.label}`;
  }

  private updateDrainBounds(): void {
    const drain = this.poly.edges.find((e) => e.isDrain);
    if (drain) {
      this.drainMinX = Math.min(drain.a.x, drain.b.x);
      this.drainMaxX = Math.max(drain.a.x, drain.b.x);
    } else {
      this.drainMinX = PRISM_ARENA.x + 86;
      this.drainMaxX = PRISM_ARENA.x + PRISM_ARENA.w - 86;
    }
    this.paddleW = Math.max(82, Math.min(118, (this.drainMaxX - this.drainMinX) * 0.36));
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.canvas.width = Math.floor(this.vw * dpr);
    this.canvas.height = Math.floor(this.vh * dpr);
    this.canvas.style.width = `${this.vw}px`;
    this.canvas.style.height = `${this.vh}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const availW = Math.max(280, this.vw - 24);
    const availH = Math.max(320, this.vh - 96);
    this.viewScale = Math.min(availW / PRISM_VAULT_W, availH / PRISM_VAULT_H);
    this.viewOffX = (this.vw - PRISM_VAULT_W * this.viewScale) * 0.5;
    this.viewOffY = 60 + (availH - PRISM_VAULT_H * this.viewScale) * 0.5;
  };

  private screenToVault2D(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewOffX) / this.viewScale,
      y: (sy - this.viewOffY) / this.viewScale,
    };
  }

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (this.renderMode !== '2d') return;
    const pt = this.screenToVault2D(e.clientX, e.clientY);
    this.handleVaultPointerDown(pt.x, pt.y, e.pointerId);
    if (this.dragging) {
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  private onCanvasPointerMove = (e: PointerEvent): void => {
    if (this.renderMode !== '2d') return;
    const pt = this.screenToVault2D(e.clientX, e.clientY);
    this.handleVaultPointerMove(pt.x, pt.y, e.pointerId);
  };

  private onCanvasPointerUp = (e: PointerEvent): void => {
    if (this.renderMode !== '2d') return;
    this.handleVaultPointerUp(e.pointerId);
  };

  private setPaddleTarget(targetX: number): void {
    const half = this.paddleW * 0.5;
    this.paddleX = Math.max(this.drainMinX + half, Math.min(this.drainMaxX - half, targetX));
    if (this.canShoot()) {
      this.cueX = this.paddleX;
    }
  }

  private canShoot(): boolean {
    return (
      !this.isReplaying &&
      this.phase === 'PLAYING' &&
      this.pendingEnd === 'NONE' &&
      this.orbs.length === 0 &&
      this.pendingShots === 0 &&
      this.shotsLeft > 0
    );
  }

  private unlockAudio(): void {
    if (!this.audioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        try {
          this.audioCtx = new AudioCtor();
          this.audioBus = this.audioCtx.createGain();
          this.audioBus.gain.value = 0.9;
          this.audioBus.connect(this.audioCtx.destination);
          if (typeof this.audioCtx.createMediaStreamDestination === 'function') {
            this.audioDest = this.audioCtx.createMediaStreamDestination();
            this.audioBus.connect(this.audioDest);
          }
        } catch {
          this.audioCtx = null;
        }
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
  }

  private playTone(freq: number, dur = 0.08, type: OscillatorType = 'triangle', vol = 0.08): void {
    if (!this.sfxOn || !this.audioCtx || !this.audioBus) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.audioBus);
    osc.start(now);
    osc.stop(now + dur);
  }

  private triggerSlowMo(duration: number, factor: number, focus: Vec2 | null): void {
    if (duration > this.slowMoTimer || factor < this.slowMoFactor) {
      this.slowMoTimer = Math.max(this.slowMoTimer, duration);
      this.slowMoFactor = Math.min(this.slowMoFactor, factor);
      this.slowMoFocus = focus ? { ...focus } : null;
    }
  }

  private triggerShake(duration: number, mag: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private loop = (ts: number): void => {
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update(rawDt);
    if (this.renderMode === '2d') {
      this.render2D();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    // Slow-motion bullet-cam decay
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      if (this.slowMoTimer <= 0) {
        this.slowMoFactor = 1;
        this.slowMoFocus = null;
      }
    }
    const dt = rawDt * this.slowMoFactor;

    // Micro camera shake
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
      const decay = this.shakeTimer > 0 ? this.shakeMag * Math.min(1, this.shakeTimer * 4) : 0;
      this.shakeX = (Math.random() - 0.5) * 2 * decay;
      this.shakeY = (Math.random() - 0.5) * 2 * decay;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Delayed clear / fail banner transition
    if (!this.isReplaying && this.pendingEnd !== 'NONE') {
      this.endDelayTimer -= rawDt;
      this.updateEffects(dt);
      if (this.endDelayTimer <= 0) {
        this.phase = this.pendingEnd;
        this.pendingEnd = 'NONE';
        this.emitHud();
      }
      return;
    }

    // Paddle movement (player or deterministic replay)
    if (this.isReplaying && this.replayData) {
      this.replayClock += dt;
      this.paddleX = this.sampleReplayPaddleX(this.replayData, this.replayClock);
    } else if (this.phase === 'PLAYING') {
      const move = (this.paddleRightHeld ? 1 : 0) - (this.paddleLeftHeld ? 1 : 0);
      if (move !== 0) {
        this.setPaddleTarget(this.paddleX + move * 470 * rawDt);
      }
    }

    if (this.paddleFlash > 0) this.paddleFlash = Math.max(0, this.paddleFlash - rawDt * 4);

    // Record paddle trajectory during an active volley
    if (!this.isReplaying && this.activeRecording && (this.orbs.length > 0 || this.pendingShots > 0)) {
      this.recordingClock += dt;
      this.recordingSampleAccum += dt;
      if (this.recordingSampleAccum >= 0.033) {
        this.recordingSampleAccum = 0;
        this.activeRecording.paddleSamples.push({ t: this.recordingClock, x: this.paddleX });
      }
    }

    // Launch staggered orbs in the active volley
    if (this.pendingShots > 0) {
      this.pendingTimer -= dt;
      if (this.pendingTimer <= 0) {
        this.pendingTimer = 0.085;
        this.pendingShots -= 1;
        const speed = 640;
        this.orbs.push({
          id: this.nextOrbId++,
          x: this.cueX,
          y: this.cueY,
          vx: Math.cos(this.shotAngle) * speed,
          vy: Math.sin(this.shotAngle) * speed,
          r: 8.5,
          banks: 0,
          alive: true,
          trail: [],
        });
      }
    }

    // Sub-stepped orb & polygon physics
    const subSteps = 3;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.stepOrbs(subDt);
    }

    // Remove drained orbs
    const hadOrbs = this.orbs.length > 0;
    this.orbs = this.orbs.filter((o) => o.alive);

    // Check replay completion
    if (this.isReplaying && this.orbs.length === 0 && this.pendingShots === 0 && this.replayClock > 0.25) {
      this.stopReplay();
      return;
    }

    // Check normal volley completion
    if (!this.isReplaying && hadOrbs && this.orbs.length === 0 && this.pendingShots === 0) {
      this.finalizeActiveRecording(this.prisms.length === 0);

      if (this.prisms.length > 0 && this.shotsLeft <= 0 && this.phase === 'PLAYING') {
        this.pendingEnd = 'GAME_OVER';
        this.endDelayTimer = 1.15;
        this.bannerText = 'OUT OF VOLLEYS';
        this.bannerSub = `${this.prisms.length} crystal${this.prisms.length === 1 ? '' : 's'} remaining · Try angled banks`;
        this.playTone(185, 0.26, 'sawtooth', 0.09);
      } else if (this.prisms.length > 0) {
        this.cueX = this.paddleX;
        this.statusNote = 'Line up your next bank shot off the polygon walls';
      }
      this.emitHud();
    }

    // Rotate prisms gently
    for (const p of this.prisms) {
      p.rot += dt * (p.kind === 'BOSS' ? 0.55 : p.kind === 'NOVA' ? 0.72 : 0.28);
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - rawDt * 5);
    }

    this.updateEffects(dt);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.12 && (this.orbs.length > 0 || this.isReplaying)) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private sampleReplayPaddleX(rec: PrismVolleyRecording, t: number): number {
    const samples = rec.paddleSamples;
    if (samples.length === 0) return rec.paddleStartX;
    if (t <= samples[0].t) return samples[0].x;
    const last = samples[samples.length - 1];
    if (t >= last.t) return last.x;
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].t >= t) {
        const a = samples[i - 1];
        const b = samples[i];
        const frac = (t - a.t) / Math.max(0.0001, b.t - a.t);
        return a.x + (b.x - a.x) * frac;
      }
    }
    return last.x;
  }

  private finalizeActiveRecording(clearedVault: boolean): void {
    if (!this.activeRecording) return;
    this.activeRecording.clearedVault = clearedVault;
    this.lastVolley = this.activeRecording;

    const quality = (r: PrismVolleyRecording) =>
      (r.clearedVault ? 1000 : 0) + r.prismsShattered * 30 + r.maxBank * 25;

    if (!this.bestVolley || quality(this.activeRecording) >= quality(this.bestVolley)) {
      this.bestVolley = this.activeRecording;
    }
    this.activeRecording = null;
  }

  private stepOrbs(dt: number): void {
    for (const orb of this.orbs) {
      if (!orb.alive) continue;

      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      if (Math.abs(orb.vy) < 95) {
        orb.vy = orb.vy >= 0 ? 115 : -115;
      }

      if (orb.trail.length === 0 || Math.hypot(orb.x - orb.trail[orb.trail.length - 1].x, orb.y - orb.trail[orb.trail.length - 1].y) > 4.5) {
        orb.trail.push({ x: orb.x, y: orb.y });
        if (orb.trail.length > 16) orb.trail.shift();
      }

      // 1. Bottom Energy Deflector Paddle
      if (
        orb.vy > 0 &&
        orb.y + orb.r >= this.paddleY - this.paddleH * 0.5 &&
        orb.y - orb.r <= this.paddleY + this.paddleH * 0.5 + 8 &&
        Math.abs(orb.x - this.paddleX) <= this.paddleW * 0.5 + orb.r
      ) {
        const rel = Math.max(-1, Math.min(1, (orb.x - this.paddleX) / (this.paddleW * 0.5)));
        const speed = Math.min(790, Math.hypot(orb.vx, orb.vy) * 1.035);
        const bounceAng = -Math.PI / 2 + rel * 0.92;
        orb.vx = Math.cos(bounceAng) * speed;
        orb.vy = Math.sin(bounceAng) * speed;
        orb.y = this.paddleY - this.paddleH * 0.5 - orb.r - 1;
        orb.banks = Math.min(4, orb.banks + 1);
        this.paddleFlash = 1;

        if (!this.isReplaying) {
          this.paddleSaves += 1;
          this.objectiveTracker?.recordDelta('paddle_saves', 1);
          this.addScore(80 * Math.max(1, orb.banks));
          this.statusNote = `Paddle Rally ×${orb.banks}!`;
        }
        this.bankMultiplier = Math.max(this.bankMultiplier, orb.banks);
        this.bestBankThisStage = Math.max(this.bestBankThisStage, orb.banks);
        if (this.activeRecording) {
          this.activeRecording.maxBank = Math.max(this.activeRecording.maxBank, orb.banks);
        }

        this.spawnRing(orb.x, this.paddleY, 64, '#34d399');
        this.spawnCallout(orb.x, this.paddleY - 16, `RALLY ×${orb.banks}!`, '#6ee7b7');
        this.playTone(620 + orb.banks * 75, 0.08, 'triangle', 0.1);
      }

      // 2. Arbitrary Polygon Table Walls
      const wallHit = resolveCirclePolyWalls(orb, this.poly.edges, 0.99);
      if (wallHit.hit) {
        if (wallHit.isDrain) {
          orb.alive = false;
          continue;
        } else {
          orb.banks = Math.min(4, orb.banks + 1);
          this.bankMultiplier = Math.max(this.bankMultiplier, orb.banks);
          this.bestBankThisStage = Math.max(this.bestBankThisStage, orb.banks);
          if (this.activeRecording) {
            this.activeRecording.maxBank = Math.max(this.activeRecording.maxBank, orb.banks);
          }
          const col = orb.banks >= 3 ? '#fbbf24' : orb.banks === 2 ? '#c084fc' : '#22d3ee';
          this.spawnRing(wallHit.hitX, wallHit.hitY, 44, col);
          if (orb.banks >= 2) {
            this.spawnCallout(wallHit.hitX, wallHit.hitY, `BANK ×${orb.banks}`, col);
          }
          this.playTone(300 + orb.banks * 88, 0.06, 'sine', 0.075);
        }
      }

      // 3. Crystal Prisms
      for (let i = this.prisms.length - 1; i >= 0; i--) {
        const p = this.prisms[i];
        const dx = orb.x - p.x;
        const dy = orb.y - p.y;
        const dist = Math.hypot(dx, dy);
        const minDist = orb.r + p.r;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 0;
          const ny = dist > 0.001 ? dy / dist : -1;
          orb.x = p.x + nx * (minDist + 0.5);
          orb.y = p.y + ny * (minDist + 0.5);
          const vn = orb.vx * nx + orb.vy * ny;
          if (vn < 0) {
            orb.vx -= 2 * vn * nx;
            orb.vy -= 2 * vn * ny;
          }

          const dmg = Math.max(1, orb.banks);
          if (!this.isReplaying && orb.banks >= 2) {
            this.objectiveTracker?.recordDelta('bank_hits', 1);
          }
          this.damagePrism(p, dmg, orb);
          break;
        }
      }
    }
  }

  private damagePrism(p: CrystalPrism, dmg: number, sourceOrb: EnergyOrb): void {
    p.hp -= dmg;
    p.hitFlash = 1;
    this.comboCount += 1;

    const noteScale = [440, 494, 523, 587, 659, 740, 880, 988];
    const freq = noteScale[this.comboCount % noteScale.length];
    this.playTone(freq, 0.085, 'triangle', 0.09);

    if (!this.isReplaying) {
      this.addScore(55 * dmg * Math.min(4, 1 + Math.floor(this.comboCount / 4)));
    }
    this.spawnShards(p.x, p.y, p.kind === 'BOSS' ? '#f472b6' : p.kind === 'NOVA' ? '#fbbf24' : '#38bdf8', 7);

    if (p.hp <= 0) {
      this.shatterPrism(p, sourceOrb);
    } else if (dmg >= 2) {
      this.spawnCallout(p.x, p.y - p.r - 4, `-${dmg} BANK!`, '#fbbf24');
    }
  }

  private shatterPrism(p: CrystalPrism, sourceOrb: EnergyOrb): void {
    const idx = this.prisms.indexOf(p);
    if (idx < 0) return;
    this.prisms.splice(idx, 1);

    if (this.activeRecording) {
      this.activeRecording.prismsShattered += 1;
    }

    const isLastPrism = this.prisms.length === 0;
    const burstColor =
      p.kind === 'BOSS'
        ? '#f472b6'
        : p.kind === 'NOVA'
          ? '#fbbf24'
          : p.kind === 'SPLITTER'
            ? '#34d399'
            : p.kind === 'ARMOR'
              ? '#c084fc'
              : '#38bdf8';

    this.spawnShards(p.x, p.y, burstColor, p.kind === 'BOSS' ? 30 : 16);
    this.spawnRing(p.x, p.y, p.kind === 'BOSS' ? 190 : p.kind === 'NOVA' ? 145 : 74, burstColor);
    this.triggerShake(p.kind === 'BOSS' ? 0.32 : 0.14, p.kind === 'BOSS' ? 9 : 4);

    if (!this.isReplaying) {
      this.objectiveTracker?.recordDelta('clear_prisms', 1);
      this.addScore(p.kind === 'BOSS' ? 900 : p.kind === 'NOVA' ? 320 : 180);
    }

    if (isLastPrism || p.kind === 'BOSS') {
      this.triggerSlowMo(p.kind === 'BOSS' ? 0.65 : 0.52, 0.28, { x: p.x, y: p.y });
    }

    if (p.kind === 'NOVA' || p.kind === 'BOSS') {
      const blastRadius = p.kind === 'BOSS' ? 185 : 132;
      const blastDmg = p.kind === 'BOSS' ? 4 : 3;
      if (!this.isReplaying) {
        this.objectiveTracker?.recordDelta('nova_chains', 1);
      }
      this.spawnCallout(p.x, p.y, p.kind === 'BOSS' ? 'APEX SHATTER!' : 'NOVA BLAST!', burstColor);
      this.playTone(p.kind === 'BOSS' ? 140 : 190, 0.24, 'sawtooth', 0.1);
      const nearby = this.prisms.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) <= blastRadius);
      for (const n of nearby) {
        this.damagePrism(n, blastDmg, sourceOrb);
      }
    } else if (p.kind === 'SPLITTER' && this.orbs.length < 9) {
      const speed = Math.hypot(sourceOrb.vx, sourceOrb.vy) || 640;
      const baseAng = Math.atan2(sourceOrb.vy, sourceOrb.vx);
      for (const delta of [-0.36, 0.36]) {
        this.orbs.push({
          id: this.nextOrbId++,
          x: p.x,
          y: p.y,
          vx: Math.cos(baseAng + delta) * speed,
          vy: Math.sin(baseAng + delta) * speed,
          r: 8,
          banks: Math.max(1, sourceOrb.banks),
          alive: true,
          trail: [],
        });
      }
      this.spawnCallout(p.x, p.y, 'SPLIT ×2!', '#6ee7b7');
      this.playTone(790, 0.12, 'sine', 0.1);
    }

    // Check Stage Clear
    if (!this.isReplaying && this.prisms.length === 0 && this.pendingEnd === 'NONE') {
      this.finalizeActiveRecording(true);
      const bonus = this.shotsLeft * 250 + this.paddleSaves * 120;
      this.addScore(bonus);
      this.markStageCleared(this.stage);
      this.pendingEnd = 'STAGE_CLEAR';
      this.endDelayTimer = 1.25;
      this.bannerText = `${this.currentBlueprint.payload.stageCode} SHATTERED!`;
      this.bannerSub = `+${bonus} Efficiency & Rally Bonus`;
      this.statusNote = `${this.currentBlueprint.title} shattered!`;
      this.playTone(523, 0.11, 'triangle', 0.1);
      setTimeout(() => this.playTone(659, 0.12, 'triangle', 0.1), 85);
      setTimeout(() => this.playTone(784, 0.18, 'triangle', 0.11), 175);
      this.emitHud();
    }
  }

  private markStageCleared(stageNum: number): void {
    if (this.mode !== 'CAMPAIGN') return;
    this.clearedStages.add(stageNum);
    try {
      localStorage.setItem(CLEARED_STAGES_KEY, JSON.stringify(Array.from(this.clearedStages)));
    } catch {
      // ignore
    }
  }

  private addScore(points: number): void {
    this.score += Math.round(points);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z = Math.max(0, s.z + s.vz * dt);
      s.vz -= 420 * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.life -= dt;
      if (s.life <= 0) this.shards.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 8.5);
      r.alpha -= dt * 2.1;
      if (r.alpha <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 28 * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private spawnRing(x: number, y: number, maxR: number, color: string): void {
    this.rings.push({ x, y, r: 8, maxR, color, alpha: 0.92 });
  }

  private spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  private spawnShards(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 230;
      this.shards.push({
        x,
        y,
        z: 6 + Math.random() * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 110 + Math.random() * 170,
        size: 3.5 + Math.random() * 4.5,
        color,
        life: 0.5 + Math.random() * 0.34,
        maxLife: 0.84,
      });
    }
  }

  private computeClearedStars(): number {
    const used = Math.max(1, this.maxShots - this.shotsLeft);
    const par = this.currentBlueprint.payload.parShots;
    if (used <= par) return 3;
    if (used <= par + 2) return 2;
    return 1;
  }

  private render2D(): void {
    const ctx = this.ctx;
    const theme = this.currentBlueprint.payload.theme;
    ctx.fillStyle = '#070910';
    ctx.fillRect(0, 0, this.vw, this.vh);

    ctx.save();
    ctx.translate(this.viewOffX + this.shakeX, this.viewOffY + this.shakeY);
    ctx.scale(this.viewScale, this.viewScale);

    const a = PRISM_ARENA;
    const verts = this.poly.verts;

    // 1. Polygon vault interior
    ctx.save();
    ctx.beginPath();
    verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
    ctx.closePath();

    const bgGrad = ctx.createLinearGradient(a.x, a.y, a.x, a.y + a.h);
    bgGrad.addColorStop(0, theme.floorInnerHex);
    bgGrad.addColorStop(1, theme.floorOuterHex);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.clip();
    ctx.strokeStyle = theme.gridRgba;
    ctx.lineWidth = 1;
    for (let gx = a.x + 36; gx < a.x + a.w; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, a.y);
      ctx.lineTo(gx, a.y + a.h);
      ctx.stroke();
    }
    for (let gy = a.y + 36; gy < a.y + a.h; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(a.x, gy);
      ctx.lineTo(a.x + a.w, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Polygon walls
    for (const e of this.poly.edges) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      if (e.isDrain) {
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = theme.drainHex;
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = theme.railHex;
        ctx.lineWidth = 3.5;
      }
      ctx.stroke();
      ctx.restore();
    }

    for (const v of verts) {
      ctx.fillStyle = theme.accentHex;
      ctx.beginPath();
      ctx.arc(v.x, v.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Multi-bounce aiming preview
    if (this.dragging && this.aimPreviewPoints.length >= 2 && this.canShoot()) {
      const colors = ['rgba(34, 211, 238, 0.9)', 'rgba(251, 191, 36, 0.92)', 'rgba(192, 132, 252, 0.92)'];
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2.6;
      for (let i = 0; i < this.aimPreviewPoints.length - 1; i++) {
        ctx.strokeStyle = colors[Math.min(colors.length - 1, i)];
        ctx.beginPath();
        ctx.moveTo(this.aimPreviewPoints[i].x, this.aimPreviewPoints[i].y);
        ctx.lineTo(this.aimPreviewPoints[i + 1].x, this.aimPreviewPoints[i + 1].y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (this.aimBankCount >= 1) {
        const bp = this.aimPreviewPoints[1];
        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`BANK ×${this.aimBankCount + 1}`, bp.x, bp.y - 10);
      }
      ctx.restore();
    }

    // 4. Prisms
    for (const p of this.prisms) {
      this.drawPrism2D(ctx, p);
    }

    // 5. Shock rings
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.alpha);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, Math.max(0.5, rg.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Sculpted Launch Pad / Energy Deflector Paddle
    ctx.save();
    const px = this.paddleX - this.paddleW * 0.5;
    const py = this.paddleY - this.paddleH * 0.5;
    const bodyGrad = ctx.createLinearGradient(px, py, px, py + this.paddleH);
    bodyGrad.addColorStop(0, '#334155');
    bodyGrad.addColorStop(0.5, '#1e293b');
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(px, py - 1, this.paddleW, this.paddleH + 2, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Glowing front plasma bumper rail
    const railGlow = this.paddleFlash > 0.2 ? '#6ee7b7' : theme.railHex;
    const railGrad = ctx.createLinearGradient(px + 10, py, px + this.paddleW - 10, py);
    railGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    railGrad.addColorStop(0.5, this.paddleFlash > 0.2 ? '#ffffff' : railGlow);
    railGrad.addColorStop(1, 'rgba(56, 189, 248, 0.45)');
    ctx.fillStyle = railGrad;
    ctx.beginPath();
    ctx.roundRect(px + 10, py - 2, this.paddleW - 20, 5, 3);
    ctx.fill();

    // Twin round emitter end-caps
    for (const capX of [px + 5, px + this.paddleW - 5]) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(capX, this.paddleY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = railGlow;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();

    // 7. Cue orb
    if (this.canShoot()) {
      ctx.save();
      ctx.fillStyle = theme.railHex;
      ctx.beginPath();
      ctx.arc(this.cueX, this.cueY, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.cueX, this.cueY, 17, 0, Math.PI * 2);
      ctx.stroke();
      if (!this.dragging) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Drag to bank off polygon rails · Slide paddle to rally', PRISM_VAULT_W * 0.5, this.cueY - 26);
      }
      ctx.restore();
    }

    // 8. Orbs & trails
    for (const orb of this.orbs) {
      const color = orb.banks >= 3 ? '#fbbf24' : orb.banks === 2 ? '#c084fc' : '#22d3ee';
      for (let i = 0; i < orb.trail.length; i++) {
        const pt = orb.trail[i];
        const frac = (i + 1) / orb.trail.length;
        ctx.fillStyle = color;
        ctx.globalAlpha = frac * 0.42;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, orb.r * frac * 0.85), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 9. Shards & callouts
    for (const s of this.shards) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.life * 8);
      ctx.fillRect(-s.size * 0.5, -s.size * 0.5, s.size, s.size);
      ctx.restore();
    }

    for (const c of this.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, c.life / c.maxLife);
      ctx.fillStyle = c.color;
      ctx.font = '800 12px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    if (this.pendingEnd !== 'NONE' && this.bannerText) {
      ctx.save();
      const cx = PRISM_VAULT_W * 0.5;
      const cy = PRISM_VAULT_H * 0.5;
      ctx.fillStyle = 'rgba(7, 9, 16, 0.9)';
      ctx.beginPath();
      ctx.roundRect(cx - 190, cy - 40, 380, 80, 16);
      ctx.fill();
      ctx.strokeStyle = this.pendingEnd === 'STAGE_CLEAR' ? '#34d399' : '#fb7185';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = this.pendingEnd === 'STAGE_CLEAR' ? '#6ee7b7' : '#fda4af';
      ctx.font = '900 20px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, cx, cy - 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
      ctx.fillText(this.bannerSub, cx, cy + 20);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawPrism2D(ctx: CanvasRenderingContext2D, p: CrystalPrism): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    const stroke =
      p.kind === 'BOSS'
        ? '#fb7185'
        : p.kind === 'NOVA'
          ? '#fbbf24'
          : p.kind === 'SPLITTER'
            ? '#34d399'
            : p.kind === 'ARMOR'
              ? '#c084fc'
              : '#38bdf8';

    const innerTone =
      p.hitFlash > 0.2
        ? '#ffffff'
        : p.kind === 'BOSS'
          ? 'rgba(251, 113, 133, 0.52)'
          : p.kind === 'NOVA'
            ? 'rgba(251, 191, 36, 0.45)'
            : p.kind === 'SPLITTER'
              ? 'rgba(52, 211, 153, 0.44)'
              : p.kind === 'ARMOR'
                ? 'rgba(192, 132, 252, 0.46)'
                : 'rgba(56, 189, 248, 0.42)';

    const outerTone =
      p.hitFlash > 0.2
        ? '#f8fafc'
        : p.kind === 'BOSS'
          ? 'rgba(159, 18, 57, 0.72)'
          : p.kind === 'NOVA'
            ? 'rgba(146, 64, 14, 0.65)'
            : p.kind === 'SPLITTER'
              ? 'rgba(6, 78, 59, 0.68)'
              : p.kind === 'ARMOR'
                ? 'rgba(88, 28, 135, 0.72)'
                : 'rgba(7, 89, 133, 0.65)';

    const grad = ctx.createRadialGradient(-p.r * 0.25, -p.r * 0.25, p.r * 0.1, 0, 0, p.r);
    grad.addColorStop(0, innerTone);
    grad.addColorStop(1, outerTone);

    const outerVerts: Array<{ x: number; y: number }> = [];
    const innerVerts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < p.sides; i++) {
      const ang = (Math.PI * 2 * i) / p.sides;
      outerVerts.push({ x: Math.cos(ang) * p.r, y: Math.sin(ang) * p.r });
      innerVerts.push({ x: Math.cos(ang) * p.r * 0.56, y: Math.sin(ang) * p.r * 0.56 });
    }

    // Outer cut-gem body
    ctx.beginPath();
    outerVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = p.kind === 'BOSS' ? 3 : 2.2;
    ctx.stroke();

    // Facet spoke cut-lines & polished inner crown table
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < p.sides; i++) {
      ctx.beginPath();
      ctx.moveTo(outerVerts[i].x, outerVerts[i].y);
      ctx.lineTo(innerVerts[i].x, innerVerts[i].y);
      ctx.stroke();
    }
    ctx.beginPath();
    innerVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.stroke();

    ctx.rotate(-p.rot);
    ctx.fillStyle = '#ffffff';
    ctx.font = p.kind === 'BOSS' ? '900 14px JetBrains Mono, monospace' : '800 12px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      p.kind === 'BOSS'
        ? `◆${p.hp}`
        : p.kind === 'NOVA'
          ? `★${p.hp}`
          : p.kind === 'SPLITTER'
            ? `+${p.hp}`
            : String(p.hp);
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  private emitHud(): void {
    const bp = this.currentBlueprint;
    const activeReplay = this.bestVolley ?? this.lastVolley;
    const replayBadge = activeReplay
      ? activeReplay.clearedVault
        ? `Clear Shot · Bank ×${activeReplay.maxBank}`
        : `${activeReplay.prismsShattered} Shatters · Bank ×${activeReplay.maxBank}`
      : '';

    this.onHud({
      phase: this.phase,
      mode: this.mode,
      stage: this.stage,
      stageCode: bp?.payload.stageCode ?? '1-1',
      vaultTitle: bp?.title ?? 'Prism Vault',
      vaultSubtitle: bp?.subtitle ?? '',
      worldName: bp?.payload.theme.name ?? 'Sapphire Atrium',
      worldAccentHex: bp?.payload.theme.accentHex ?? '#38bdf8',
      shapeLabel: this.poly?.label ?? 'Octagon Vault',
      formationLabel: bp?.payload.formationLabel ?? 'Cathedral Arch',
      isBossVault: bp?.payload.isBossVault ?? false,
      score: this.score,
      bestScore: this.bestScore,
      shotsLeft: this.shotsLeft,
      maxShots: this.maxShots,
      parShots: bp?.payload.parShots ?? 5,
      prismsLeft: this.prisms.length,
      totalPrisms: this.totalPrisms,
      bankMultiplier: this.bankMultiplier,
      comboCount: this.comboCount,
      paddleSaves: this.paddleSaves,
      statusNote: this.statusNote,
      sfxOn: this.sfxOn,
      objectives: this.objectiveTracker ? this.objectiveTracker.getSnapshot() : [],
      hasReplay: Boolean(activeReplay),
      isReplaying: this.isReplaying,
      replayBadge,
      clearedStars: this.computeClearedStars(),
      bestBankThisStage: this.bestBankThisStage,
    });
  }
}
