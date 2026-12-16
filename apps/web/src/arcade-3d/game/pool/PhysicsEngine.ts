import { compileTable, findNearestSafeSpot, pointToSegmentDistSq } from './TableCompiler';
import { getCueSkinById } from './cues';
import { getGolfScoreLabel } from './letterTables';
import {
  ActiveBoosters,
  AimPreview,
  AimRaySegment,
  BALL_R,
  BallGroup,
  ClassicOpponent,
  ClassicRulesState,
  CompiledTable,
  CueSpin,
  CushionRipple,
  DefeatCameraVariant,
  FloatingText,
  OutcomeCinematic,
  Particle,
  PhysicsBall,
  PlayPhase,
  PoolEvent,
  PortalMechanic,
  RecordedShot,
  RenderSnapshot,
  RuntimeBreakable,
  RuntimeBumper,
  RuntimeGate,
  RuntimeMover,
  ShotSnapshot,
  StageDefinition,
  TableBaizePresetId,
  TableVisualStyle,
  TrickShotBadge,
  VictoryCameraVariant,
} from './types';

const SUB_STEPS = 10;
const FIXED_DT = 1 / 60;
const SUB_DT = FIXED_DT / SUB_STEPS;
const MAX_SHOT_SPEED = 1120;
const MIN_SHOT_SPEED = 140;
const STOP_SPEED = 7.5;
const BALL_RESTITUTION = 0.95;
const CUSHION_RESTITUTION = 0.83;
const ROLLING_DECEL = 165; // linear felt deceleration px/s^2
const LINEAR_DRAG = 0.42; // gentle exponential damping

const VICTORY_CAMERA_VARIANTS: VictoryCameraVariant[] = [
  'hero_orbit',
  'sky_crane',
  'dolly_pan',
  'pocket_spiral',
];
const DEFEAT_CAMERA_VARIANTS: DefeatCameraVariant[] = [
  'slow_pullback',
  'dutch_drop',
  'table_drift',
];
let victoryVariantSeq = Math.floor(Math.random() * VICTORY_CAMERA_VARIANTS.length);
let defeatVariantSeq = Math.floor(Math.random() * DEFEAT_CAMERA_VARIANTS.length);

function multiplyQuat(
  a: [number, number, number, number],
  b: [number, number, number, number]
): [number, number, number, number] {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  const x = aw * bx + ax * bw + ay * bz - az * by;
  const y = aw * by - ax * bz + ay * bw + az * bx;
  const z = aw * bz + ax * by - ay * bx + az * bw;
  const w = aw * bw - ax * bx - ay * by - az * bz;
  const invLen = 1 / Math.max(1e-8, Math.hypot(x, y, z, w));
  return [x * invLen, y * invLen, z * invLen, w * invLen];
}

function rollBallQuat(
  quat: [number, number, number, number],
  dx: number,
  dy: number
): [number, number, number, number] {
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) return quat;
  // In 3D world space: logical X -> +X, logical Y -> +Z, up is +Y.
  // Rolling along (dx, 0, dy) rotates around axis (dy, 0, -dx) normalized.
  const angle = dist / BALL_R;
  const half = angle * 0.5;
  const s = Math.sin(half) / dist;
  const dq: [number, number, number, number] = [dy * s, 0, -dx * s, Math.cos(half)];
  return multiplyQuat(dq, quat);
}

export function isSolidBall(num: number): boolean {
  return num >= 1 && num <= 7;
}

export function isStripeBall(num: number): boolean {
  return num >= 9 && num <= 15;
}

export function ballMatchesGroup(num: number, group: BallGroup): boolean {
  if (group === 'solids') return isSolidBall(num);
  if (group === 'stripes') return isStripeBall(num);
  return false;
}

export interface TurnOutcome {
  status: 'continue' | 'stage_clear' | 'stage_failed' | 'match_over';
  stars?: number;
  reason?: string;
  foul?: boolean;
  pocketedBalls: number[];
  trickBadges?: TrickShotBadge[];
  trickBonus?: number;
  isReplay?: boolean;
}

export class PoolPhysicsEngine {
  public stage: StageDefinition;
  public compiled: CompiledTable;
  public balls: PhysicsBall[] = [];
  public bumpers: RuntimeBumper[] = [];
  public portals: PortalMechanic[] = [];
  public portalMap: Map<string, PortalMechanic> = new Map();
  public breakables: RuntimeBreakable[] = [];
  public movers: RuntimeMover[] = [];
  public gates: RuntimeGate[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public cushionRipples: CushionRipple[] = [];

  public elapsed = 0;
  public phase: PlayPhase = 'aiming';
  public shotsTaken = 0;
  public shotsRemaining = 6;
  public maxShots = 6;

  public aimAngle = 0;
  public aimPower = 0;
  public isDraggingAim = false;
  public spin: CueSpin = { x: 0, y: 0 };
  public activeBoosters: ActiveBoosters = { extendedAim: false, magnetPocket: false };
  public ballInHandPos: { x: number; y: number; valid: boolean } | null = null;
  public classicState: ClassicRulesState | null = null;

  public lastTurnOutcome: TurnOutcome | null = null;
  public undoStack: ShotSnapshot[] = [];
  public lastRecordedShot: RecordedShot | null = null;
  public isReplaying = false;

  public cueSkinId = 'gamepad_pulse';
  public compactViewport = false;
  public tableVisualStyle: TableVisualStyle = 'gamepad_neon';
  public tableBaizeId: TableBaizePresetId = 'gamepad_teal';
  public outcomeCinematic: OutcomeCinematic | null = null;

  // Juice, strike animation, and automatic Slow-Mo Legend Cam state
  private strikeAnimT = 0;
  private strikeAngle = 0;
  private strikeCuePos: { x: number; y: number } | null = null;
  private cameraShake = 0;
  private slowMoFocus: { x: number; y: number; intensity: number } | null = null;
  private slowMoTimeScale = 1;
  private slowMoRemaining = 0;
  private slowMoTriggeredThisShot = false;
  private replaySlowMo = false;
  private lastRecordedElapsed = 0;
  private lastPocketSpot: { x: number; y: number } | null = null;
  private celebrationWaveTimer = 0;
  private celebrationWavesLeft = 0;

  // Per-shot tracking for 8-ball, puzzle rules & trick-shot medals
  private shotPocketed: Array<{ num: number; pocketType: 'standard' | 'hazard' }> = [];
  private shotFirstObjectHit: number | null = null;
  private shotHitRail = false;
  private shotCushionHits = 0;
  private shotPortalsUsed = 0;
  private shotBumpersHit = 0;
  private shotBreakablesShattered = 0;
  private ballUsedPortal: Set<number> = new Set();
  private ballUsedBumper: Set<number> = new Set();
  private ballHitCushion: Set<number> = new Set();
  private cueStartPos: { x: number; y: number } = { x: 260, y: 340 };
  private preShotCuePos: { x: number; y: number } = { x: 260, y: 340 };
  private accumulator = 0;
  private boostCooldowns: Map<number, number> = new Map();
  private onEvent?: (ev: PoolEvent) => void;
  private onTurnResolved?: (outcome: TurnOutcome) => void;

  constructor(
    stage: StageDefinition,
    opts?: {
      classicOpponent?: ClassicOpponent;
      onEvent?: (ev: PoolEvent) => void;
      onTurnResolved?: (outcome: TurnOutcome) => void;
    }
  ) {
    this.stage = stage;
    this.compiled = compileTable(stage);
    this.onEvent = opts?.onEvent;
    this.onTurnResolved = opts?.onTurnResolved;
    this.loadStage(stage, opts?.classicOpponent);
  }

  public setCallbacks(
    onEvent?: (ev: PoolEvent) => void,
    onTurnResolved?: (outcome: TurnOutcome) => void
  ): void {
    this.onEvent = onEvent;
    this.onTurnResolved = onTurnResolved;
  }

  public loadStage(stage: StageDefinition, classicOpponent?: ClassicOpponent): void {
    this.stage = stage;
    this.compiled = compileTable(stage);
    this.elapsed = 0;
    this.accumulator = 0;
    this.shotsTaken = 0;
    this.maxShots = stage.maxShots ?? stage.parShots + 3;
    this.shotsRemaining = this.maxShots;
    this.particles = [];
    this.floatingTexts = [];
    this.cushionRipples = [];
    this.undoStack = [];
    this.lastRecordedShot = null;
    this.isReplaying = false;
    this.replaySlowMo = false;
    this.strikeAnimT = 0;
    this.strikeCuePos = null;
    this.cameraShake = 0;
    this.slowMoFocus = null;
    this.slowMoTimeScale = 1;
    this.slowMoRemaining = 0;
    this.slowMoTriggeredThisShot = false;
    this.outcomeCinematic = null;
    this.lastPocketSpot = null;
    this.celebrationWaveTimer = 0;
    this.celebrationWavesLeft = 0;
    this.boostCooldowns.clear();
    this.activeBoosters = { extendedAim: false, magnetPocket: false };
    this.lastTurnOutcome = null;
    this.ballInHandPos = null;
    this.spin = { x: 0, y: 0 };
    this.aimPower = 0;
    this.isDraggingAim = false;

    this.balls = stage.balls.map((b) => ({
      num: b.num,
      x: b.x,
      y: b.y,
      vx: 0,
      vy: 0,
      spinX: 0,
      spinY: 0,
      pocketed: false,
      fallingT: 0,
      portalCooldown: 0,
      quat: [0, 0, 0, 1],
    }));

    const cue = this.getCueBall();
    if (cue) {
      this.cueStartPos = { x: cue.x, y: cue.y };
      this.preShotCuePos = { x: cue.x, y: cue.y };
      // Point initial aim toward the nearest object ball (or Target Cup in Direct Pocket Golf)
      const nearest = this.balls
        .filter((b) => b.num !== 0 && !b.pocketed)
        .sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y))[0];
      if (nearest) {
        this.aimAngle = Math.atan2(nearest.y - cue.y, nearest.x - cue.x);
      } else {
        const cup = this.compiled.pockets.find((p) => p.type === 'standard');
        this.aimAngle = cup ? Math.atan2(cup.y - cue.y, cup.x - cue.x) : 0;
      }
    }

    // Build runtime mechanics
    this.bumpers = [];
    this.portals = [];
    this.portalMap.clear();
    this.breakables = [];
    this.movers = [];
    this.gates = [];

    stage.mechanics.forEach((m, index) => {
      if (m.type === 'bumper') {
        this.bumpers.push({ index, def: m, flash: 0 });
      } else if (m.type === 'portal') {
        this.portals.push(m);
        this.portalMap.set(m.id, m);
      } else if (m.type === 'breakable') {
        this.breakables.push({
          index,
          def: m,
          hp: m.hp,
          maxHp: m.hp,
          hitFlash: 0,
          hitCooldown: 0,
        });
      } else if (m.type === 'mover') {
        this.movers.push({
          index,
          def: m,
          x1: m.x1,
          y1: m.y1,
          x2: m.x2,
          y2: m.y2,
          vx: 0,
          vy: 0,
        });
      } else if (m.type === 'gate') {
        const len = Math.hypot(m.allowDirX, m.allowDirY) || 1;
        this.gates.push({
          index,
          def: m,
          nx: m.allowDirX / len,
          ny: m.allowDirY / len,
          pulse: 0,
        });
      }
    });

    this.updateMovers(0);

    if (stage.mode === 'classic_8ball') {
      this.classicState = {
        opponent: classicOpponent ?? 'ai',
        currentPlayer: 1,
        player1Group: null,
        player2Group: null,
        isBreakShot: true,
        winner: null,
        winReason: '',
        lastNotice: 'Player 1 breaks — table is open',
      };
    } else {
      this.classicState = null;
    }

    this.phase = 'aiming';
  }

  public getCueBall(): PhysicsBall | undefined {
    return this.balls.find((b) => b.num === 0);
  }

  public getRemainingObjectBalls(): PhysicsBall[] {
    return this.balls.filter((b) => b.num !== 0 && !b.pocketed);
  }

  public captureUndoSnapshot(): ShotSnapshot {
    return {
      balls: this.balls.map((b) => ({
        ...b,
        quat: [...b.quat] as [number, number, number, number],
      })),
      breakableHps: this.breakables.map((br) => br.hp),
      shotsTaken: this.shotsTaken,
      shotsRemaining: this.shotsRemaining,
      classicState: this.classicState ? { ...this.classicState } : null,
    };
  }

  public restoreLastShot(): boolean {
    const snap = this.undoStack.pop();
    if (!snap) return false;
    this.balls = snap.balls.map((b) => ({
      ...b,
      quat: [...b.quat] as [number, number, number, number],
    }));
    this.breakables.forEach((br, idx) => {
      br.hp = snap.breakableHps[idx] ?? br.maxHp;
      br.hitFlash = 0;
      br.hitCooldown = 0;
    });
    this.shotsTaken = snap.shotsTaken;
    this.shotsRemaining = snap.shotsRemaining;
    this.classicState = snap.classicState ? { ...snap.classicState } : null;
    this.phase = 'aiming';
    this.lastTurnOutcome = null;
    this.ballInHandPos = null;
    this.aimPower = 0;
    this.isDraggingAim = false;
    this.isReplaying = false;
    this.replaySlowMo = false;
    this.slowMoFocus = null;
    this.slowMoRemaining = 0;
    this.slowMoTimeScale = 1;
    this.strikeAnimT = 0;
    this.outcomeCinematic = null;
    this.celebrationWavesLeft = 0;
    this.spawnFloatingText(550, 120, 'SHOT UNDONE', '#38bdf8');
    return true;
  }

  public replayLastShot(slowMo = false): boolean {
    const rec = this.lastRecordedShot;
    if (!rec) return false;
    const snap = rec.preShot;
    this.balls = snap.balls.map((b) => ({
      ...b,
      quat: [...b.quat] as [number, number, number, number],
    }));
    this.breakables.forEach((br, idx) => {
      br.hp = snap.breakableHps[idx] ?? br.maxHp;
      br.hitFlash = 0;
      br.hitCooldown = 0;
    });
    this.elapsed = this.lastRecordedElapsed;
    this.updateMovers(this.elapsed);
    this.shotsTaken = snap.shotsTaken;
    this.shotsRemaining = snap.shotsRemaining;
    this.classicState = snap.classicState ? { ...snap.classicState } : null;
    this.activeBoosters = { ...rec.boosters };
    this.particles = [];
    this.floatingTexts = [];
    this.cushionRipples = [];
    this.phase = 'aiming';
    this.ballInHandPos = null;
    this.isReplaying = true;
    this.replaySlowMo = slowMo;
    return this.shoot(rec.angle, rec.power, rec.spin, { isReplay: true, slowMo });
  }

  public shoot(
    angle: number,
    power01: number,
    spin?: CueSpin,
    opts?: { isReplay?: boolean; slowMo?: boolean }
  ): boolean {
    if (this.phase !== 'aiming' && this.phase !== 'ai_thinking') return false;
    const cue = this.getCueBall();
    if (!cue || cue.pocketed) return false;

    const clampedPower = Math.max(0.06, Math.min(1, power01));
    const s = spin ?? this.spin;

    if (!opts?.isReplay) {
      const preShot = this.captureUndoSnapshot();
      this.undoStack.push(preShot);
      if (this.undoStack.length > 25) this.undoStack.shift();
      this.lastRecordedElapsed = this.elapsed;
      this.lastRecordedShot = {
        preShot: {
          balls: preShot.balls.map((b) => ({
            ...b,
            quat: [...b.quat] as [number, number, number, number],
          })),
          breakableHps: [...preShot.breakableHps],
          shotsTaken: preShot.shotsTaken,
          shotsRemaining: preShot.shotsRemaining,
          classicState: preShot.classicState ? { ...preShot.classicState } : null,
        },
        angle,
        power: clampedPower,
        spin: { x: s.x, y: s.y },
        boosters: { ...this.activeBoosters },
      };
      this.isReplaying = false;
      this.replaySlowMo = false;
    } else {
      this.isReplaying = true;
      this.replaySlowMo = Boolean(opts.slowMo);
    }

    const speed = MIN_SHOT_SPEED + clampedPower * (MAX_SHOT_SPEED - MIN_SHOT_SPEED);
    this.preShotCuePos = { x: cue.x, y: cue.y };
    cue.vx = Math.cos(angle) * speed;
    cue.vy = Math.sin(angle) * speed;
    cue.spinX = Math.max(-1, Math.min(1, s.x));
    cue.spinY = Math.max(-1, Math.min(1, s.y));
    cue.firstHitApplied = false;

    // Trigger 70ms snappy cue-stick lunge follow-through + chalk smoke puff
    this.strikeAnimT = 1;
    this.strikeAngle = angle;
    this.strikeCuePos = { x: cue.x, y: cue.y };
    const skin = getCueSkinById(this.cueSkinId);
    const puffX = cue.x - Math.cos(angle) * (BALL_R + 3);
    const puffY = cue.y - Math.sin(angle) * (BALL_R + 3);
    this.spawnChalkPuff(puffX, puffY, angle, skin.chalkColor, clampedPower);
    if (clampedPower > 0.62) {
      this.cameraShake = Math.max(this.cameraShake, (clampedPower - 0.55) * 8);
    }

    this.aimAngle = angle;
    this.aimPower = 0;
    this.isDraggingAim = false;
    this.phase = 'shooting';
    this.shotsTaken += 1;
    if (this.stage.mode === 'puzzle_8ball' || this.stage.mode === 'pocket_golf') {
      this.shotsRemaining = Math.max(0, this.shotsRemaining - 1);
    }

    this.shotPocketed = [];
    this.shotFirstObjectHit = null;
    this.shotHitRail = false;
    this.shotCushionHits = 0;
    this.shotPortalsUsed = 0;
    this.shotBumpersHit = 0;
    this.shotBreakablesShattered = 0;
    this.ballUsedPortal.clear();
    this.ballUsedBumper.clear();
    this.ballHitCushion.clear();
    this.slowMoTriggeredThisShot = false;
    this.slowMoRemaining = 0;
    this.slowMoFocus = null;
    this.outcomeCinematic = null;
    this.lastPocketSpot = null;
    this.celebrationWavesLeft = 0;
    this.lastTurnOutcome = null;

    this.onEvent?.({ type: 'cue_hit', power: clampedPower });
    return true;
  }

  public placeBallInHand(x: number, y: number): boolean {
    if (this.phase !== 'ball_in_hand') return false;
    const cue = this.getCueBall();
    if (!cue) return false;
    if (!this.isValidCuePlacement(x, y)) return false;

    cue.x = x;
    cue.y = y;
    cue.vx = 0;
    cue.vy = 0;
    cue.spinX = 0;
    cue.spinY = 0;
    cue.pocketed = false;
    cue.fallingT = 0;
    cue.pocketType = undefined;
    this.ballInHandPos = null;
    this.phase =
      this.classicState &&
      this.classicState.opponent === 'ai' &&
      this.classicState.currentPlayer === 2
        ? 'ai_thinking'
        : 'aiming';
    return true;
  }

  public isValidCuePlacement(x: number, y: number): boolean {
    const safe = findNearestSafeSpot(x, y, this.compiled, []);
    // Direct test: must be within 2px of requested spot
    const dxSafe = safe.x - x;
    const dySafe = safe.y - y;
    if (dxSafe * dxSafe + dySafe * dySafe > 4) return false;

    // Must not overlap any active ball
    const minBallSq = (BALL_R * 2.08) ** 2;
    for (const b of this.balls) {
      if (b.num === 0 || b.pocketed) continue;
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy < minBallSq) return false;
    }

    // Must not overlap bumpers or active breakables
    for (const bmp of this.bumpers) {
      const dx = x - bmp.def.x;
      const dy = y - bmp.def.y;
      const r = bmp.def.r + BALL_R + 3;
      if (dx * dx + dy * dy < r * r) return false;
    }
    for (const br of this.breakables) {
      if (br.hp <= 0) continue;
      if (
        Math.abs(x - br.def.x) < br.def.w * 0.5 + BALL_R + 2 &&
        Math.abs(y - br.def.y) < br.def.h * 0.5 + BALL_R + 2
      ) {
        return false;
      }
    }
    return true;
  }

  public step(dtSeconds: number): void {
    const rawDt = Math.min(0.05, Math.max(0, dtSeconds));

    // Real-time decay for camera shake, cue strike follow-through, and Legend Cam slow-mo
    if (this.strikeAnimT > 0) {
      this.strikeAnimT = Math.max(0, this.strikeAnimT - rawDt * 12.5);
    }
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - rawDt * 24);
    }

    if (this.phase === 'shooting') {
      this.updateSlowMoLegendCam(rawDt);
    } else {
      this.slowMoRemaining = 0;
      this.slowMoTimeScale += (1 - this.slowMoTimeScale) * Math.min(1, rawDt * 8);
      if (this.slowMoFocus) {
        this.slowMoFocus.intensity = Math.max(0, this.slowMoFocus.intensity - rawDt * 2.4);
        if (this.slowMoFocus.intensity <= 0.01) this.slowMoFocus = null;
      }
    }

    // Advance win/loss cinematic choreography and staggered celebration fireworks in real time
    if (this.outcomeCinematic) {
      this.outcomeCinematic.elapsed += rawDt;
      if (this.celebrationWavesLeft > 0) {
        this.celebrationWaveTimer -= rawDt;
        if (this.celebrationWaveTimer <= 0) {
          this.celebrationWavesLeft -= 1;
          this.celebrationWaveTimer = 0.42;
          const b = this.compiled.bounds;
          const fx =
            b.minX + 90 + Math.random() * Math.max(120, b.maxX - b.minX - 180);
          const fy =
            b.minY + 70 + Math.random() * Math.max(100, b.maxY - b.minY - 140);
          const palette = ['#00f0ff', '#ec4899', '#fbbf24', '#34d399', '#a78bfa'];
          const c1 = palette[this.celebrationWavesLeft % palette.length];
          const c2 = palette[(this.celebrationWavesLeft + 2) % palette.length];
          this.spawnBurst(fx, fy, c1, 20, 'shard');
          this.spawnBurst(fx, fy, c2, 10, 'ring');
        }
      }
    }

    const scaledDt = rawDt * (this.phase === 'shooting' ? this.slowMoTimeScale : 1);
    this.accumulator += scaledDt;

    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      this.stepFixedFrame();
    }
  }

  private updateSlowMoLegendCam(rawDt: number): void {
    const remainingObjects = this.balls.filter((b) => b.num !== 0 && !b.pocketed);

    const isDirectGolf =
      this.stage.mode === 'pocket_golf' && this.stage.golfMeta?.golfStyle === 'direct';
    const slowMoCandidates = isDirectGolf
      ? this.balls.filter((b) => !b.pocketed)
      : remainingObjects;

    if (!this.slowMoTriggeredThisShot && slowMoCandidates.length > 0) {
      for (const b of slowMoCandidates) {
        const spd = Math.hypot(b.vx, b.vy);
        if (spd < 65) continue;
        const isDramaticBall =
          isDirectGolf ||
          (b.num === 8 && remainingObjects.length === 1) ||
          ((this.stage.mode === 'puzzle_8ball' || this.stage.mode === 'pocket_golf') &&
            remainingObjects.length === 1) ||
          this.ballUsedPortal.has(b.num) ||
          this.ballUsedBumper.has(b.num);
        if (!isDramaticBall) continue;

        const ux = b.vx / spd;
        const uy = b.vy / spd;
        for (const p of this.compiled.pockets) {
          if (p.type !== 'standard') continue;
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 28 && dist < 135) {
            const dot = (dx / dist) * ux + (dy / dist) * uy;
            if (dot > 0.88) {
              this.slowMoTriggeredThisShot = true;
              this.slowMoRemaining = 0.88;
              this.slowMoFocus = { x: (b.x + p.x) * 0.5, y: (b.y + p.y) * 0.5, intensity: 1 };
              break;
            }
          }
        }
        if (this.slowMoTriggeredThisShot) break;
      }
    }

    if (this.slowMoRemaining > 0) {
      this.slowMoRemaining = Math.max(0, this.slowMoRemaining - rawDt);
      const targetScale = 0.34;
      this.slowMoTimeScale += (targetScale - this.slowMoTimeScale) * Math.min(1, rawDt * 9);
      if (this.slowMoFocus) {
        this.slowMoFocus.intensity = Math.min(1, this.slowMoRemaining / 0.32);
      }
    } else if (this.replaySlowMo) {
      this.slowMoTimeScale += (0.48 - this.slowMoTimeScale) * Math.min(1, rawDt * 8);
    } else {
      this.slowMoTimeScale += (1 - this.slowMoTimeScale) * Math.min(1, rawDt * 5.5);
      if (this.slowMoFocus) {
        this.slowMoFocus.intensity = Math.max(0, this.slowMoFocus.intensity - rawDt * 2.2);
        if (this.slowMoFocus.intensity <= 0.01) this.slowMoFocus = null;
      }
    }
  }

  private stepFixedFrame(): void {
    this.elapsed += FIXED_DT;

    // Decay visual timers
    for (const bmp of this.bumpers) {
      if (bmp.flash > 0) bmp.flash = Math.max(0, bmp.flash - FIXED_DT * 4.5);
    }
    for (const br of this.breakables) {
      if (br.hitFlash > 0) br.hitFlash = Math.max(0, br.hitFlash - FIXED_DT * 4);
      if (br.hitCooldown > 0) br.hitCooldown = Math.max(0, br.hitCooldown - FIXED_DT);
    }
    for (const g of this.gates) {
      if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - FIXED_DT * 3.5);
    }
    for (let i = this.cushionRipples.length - 1; i >= 0; i -= 1) {
      this.cushionRipples[i].life -= FIXED_DT;
      if (this.cushionRipples[i].life <= 0) {
        this.cushionRipples.splice(i, 1);
      }
    }

    // Update boost cooldowns
    for (const [ballNum, cd] of this.boostCooldowns.entries()) {
      if (cd - FIXED_DT <= 0) this.boostCooldowns.delete(ballNum);
      else this.boostCooldowns.set(ballNum, cd - FIXED_DT);
    }

    // Update particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= FIXED_DT;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * FIXED_DT;
      p.y += p.vy * FIXED_DT;
      if (p.shape === 'smoke') {
        p.vx *= 0.89;
        p.vy *= 0.89;
        p.size += FIXED_DT * 10;
      } else {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= FIXED_DT;
      ft.y -= 26 * FIXED_DT;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Animate falling pocketed balls
    for (const b of this.balls) {
      if (b.pocketed && b.fallingT < 1) {
        b.fallingT = Math.min(1, b.fallingT + FIXED_DT * 4.2);
        if (b.pocketX !== undefined && b.pocketY !== undefined) {
          b.x += (b.pocketX - b.x) * 0.25;
          b.y += (b.pocketY - b.y) * 0.25;
        }
      }
    }

    // Always animate movers so player can time their shot!
    if (this.phase !== 'shooting') {
      this.updateMovers(this.elapsed);
      return;
    }

    // 10x sub-stepped deterministic rigid-body simulation
    for (let stepIdx = 0; stepIdx < SUB_STEPS; stepIdx += 1) {
      const subTime = this.elapsed - FIXED_DT + (stepIdx + 1) * SUB_DT;
      this.updateMovers(subTime);
      this.stepPhysicsSub(SUB_DT);
    }

    // Check if all active balls have come to rest
    let anyMoving = false;
    for (const b of this.balls) {
      if (b.pocketed) {
        if (b.fallingT < 0.95) anyMoving = true;
        continue;
      }
      if (Math.hypot(b.vx, b.vy) > STOP_SPEED) {
        anyMoving = true;
      } else {
        b.vx = 0;
        b.vy = 0;
        b.spinX *= 0.7;
        b.spinY *= 0.7;
      }
    }

    if (!anyMoving) {
      this.resolveTurn();
    }
  }

  private updateMovers(timeSec: number): void {
    for (const m of this.movers) {
      const s = 0.5 + 0.5 * Math.sin(timeSec * m.def.speed + m.def.phase);
      const ds = 0.5 * m.def.speed * Math.cos(timeSec * m.def.speed + m.def.phase);
      m.x1 = m.def.x1 + m.def.moveX * s;
      m.y1 = m.def.y1 + m.def.moveY * s;
      m.x2 = m.def.x2 + m.def.moveX * s;
      m.y2 = m.def.y2 + m.def.moveY * s;
      m.vx = m.def.moveX * ds;
      m.vy = m.def.moveY * ds;
    }
  }

  private stepPhysicsSub(dt: number): void {
    const activeBalls = this.balls.filter((b) => !b.pocketed);

    // 1. Integrate positions, rolling quaternions, boost pads, and felt friction
    for (const b of activeBalls) {
      if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - dt);

      const dx = b.vx * dt;
      const dy = b.vy * dt;
      b.x += dx;
      b.y += dy;
      b.quat = rollBallQuat(b.quat, dx, dy);

      // Apply Boost Pads
      for (const m of this.stage.mechanics) {
        if (m.type !== 'boost') continue;
        if (
          b.x >= m.x &&
          b.x <= m.x + m.w &&
          b.y >= m.y &&
          b.y <= m.y + m.h
        ) {
          b.vx += (m.vx - b.vx) * Math.min(1, dt * 8.5) + m.vx * dt * 1.4;
          b.vy += (m.vy - b.vy) * Math.min(1, dt * 8.5) + m.vy * dt * 1.4;
          const speed = Math.hypot(b.vx, b.vy);
          if (speed > MAX_SHOT_SPEED * 1.25) {
            const sc = (MAX_SHOT_SPEED * 1.25) / speed;
            b.vx *= sc;
            b.vy *= sc;
          }
          if (!this.boostCooldowns.has(b.num)) {
            this.boostCooldowns.set(b.num, 0.25);
            this.onEvent?.({ type: 'boost', x: b.x, y: b.y });
            this.spawnBurst(b.x, b.y, '#fbbf24', 6, 'circle');
          }
        }
      }

      // Felt friction (exponential + linear rolling resistance)
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 0.01) {
        const expFactor = Math.exp(-LINEAR_DRAG * dt);
        let nextSpeed = speed * expFactor - ROLLING_DECEL * dt;
        if (nextSpeed <= 0) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const ratio = nextSpeed / speed;
          b.vx *= ratio;
          b.vy *= ratio;
        }
      }
      b.spinX *= Math.exp(-1.1 * dt);
      b.spinY *= Math.exp(-1.3 * dt);
    }

    // 2. Ball-vs-Ball collisions
    const minDist = BALL_R * 2;
    const minDistSq = minDist * minDist;
    for (let i = 0; i < activeBalls.length; i += 1) {
      const a = activeBalls[i];
      for (let j = i + 1; j < activeBalls.length; j += 1) {
        const b = activeBalls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDistSq || distSq < 1e-9) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;

        // Separate balls equally
        a.x -= nx * overlap * 0.505;
        a.y -= ny * overlap * 0.505;
        b.x += nx * overlap * 0.505;
        b.y += ny * overlap * 0.505;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn >= 0) continue;

        const impulse = (-(1 + BALL_RESTITUTION) * vn) * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Track cue ball first hit + apply Top/Back spin (Follow/Draw)
        if ((a.num === 0 || b.num === 0) && this.shotFirstObjectHit === null) {
          const cue = a.num === 0 ? a : b;
          const obj = a.num === 0 ? b : a;
          this.shotFirstObjectHit = obj.num;

          if (!cue.firstHitApplied && Math.abs(cue.spinY) > 0.05) {
            cue.firstHitApplied = true;
            // Direction from cue toward object ball at contact
            const dirX = a.num === 0 ? nx : -nx;
            const dirY = a.num === 0 ? ny : -ny;
            const impactSpeed = Math.abs(vn);
            // Follow pushes cue forward along impact normal; Draw pulls it backward
            const spinImpulse = cue.spinY * impactSpeed * 0.52;
            cue.vx += dirX * spinImpulse;
            cue.vy += dirY * spinImpulse;
            cue.spinY *= 0.25;
          }
        }

        const hitSpeed = Math.abs(vn);
        if (hitSpeed > 28) {
          this.onEvent?.({ type: 'ball_ball', speed: hitSpeed, a: a.num, b: b.num });
          if (hitSpeed > 290) {
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            this.spawnBurst(mx, my, '#fef08a', 5, 'circle');
            this.cameraShake = Math.max(this.cameraShake, Math.min(5.5, (hitSpeed - 260) / 140));
          }
        }
      }
    }

    // 3. Portals (check before walls so portals near rails trigger cleanly)
    for (const b of activeBalls) {
      if (b.portalCooldown > 0) continue;
      for (const p of this.portals) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const triggerR = p.r * 0.88;
        if (dx * dx + dy * dy <= triggerR * triggerR) {
          const target = this.portalMap.get(p.targetId);
          if (target) {
            const spd = Math.hypot(b.vx, b.vy);
            const ux = spd > 1 ? b.vx / spd : 1;
            const uy = spd > 1 ? b.vy / spd : 0;
            this.spawnBurst(p.x, p.y, p.color, 10, 'ring');
            b.x = target.x + ux * (target.r * 0.35);
            b.y = target.y + uy * (target.r * 0.35);
            b.portalCooldown = 0.32;
            this.shotPortalsUsed += 1;
            this.ballUsedPortal.add(b.num);
            this.spawnBurst(target.x, target.y, target.color, 12, 'circle');
            this.onEvent?.({ type: 'portal', x: target.x, y: target.y, color: target.color });
            break;
          }
        }
      }
    }

    // 4. Pockets (standard + hazard)
    const magnetMult = this.activeBoosters.magnetPocket ? 1.32 : 1.04;
    for (const b of activeBalls) {
      for (const pocket of this.compiled.pockets) {
        const dx = b.x - pocket.x;
        const dy = b.y - pocket.y;
        const capR =
          pocket.type === 'standard'
            ? pocket.r * magnetMult
            : pocket.r * 0.98;
        if (dx * dx + dy * dy <= capR * capR) {
          b.pocketed = true;
          b.pocketType = pocket.type;
          b.fallingT = 0;
          b.pocketX = pocket.x;
          b.pocketY = pocket.y;
          b.vx *= 0.25;
          b.vy *= 0.25;
          this.shotPocketed.push({ num: b.num, pocketType: pocket.type });
          this.lastPocketSpot = { x: pocket.x, y: pocket.y };
          this.onEvent?.({
            type: 'pocket',
            ballNum: b.num,
            pocketType: pocket.type,
            x: pocket.x,
            y: pocket.y,
          });
          const isDirectGolfCup =
            this.stage.mode === 'pocket_golf' &&
            this.stage.golfMeta?.golfStyle === 'direct' &&
            b.num === 0 &&
            pocket.type === 'standard';
          this.spawnBurst(
            pocket.x,
            pocket.y,
            pocket.type === 'hazard' ? '#ef4444' : isDirectGolfCup ? '#34d399' : '#38bdf8',
            isDirectGolfCup ? 22 : 14,
            'circle'
          );
          if (pocket.type === 'hazard') {
            this.spawnFloatingText(pocket.x, pocket.y - 14, 'HAZARD!', '#f43f5e');
          } else if (isDirectGolfCup) {
            this.spawnFloatingText(pocket.x, pocket.y - 14, 'CUPPED!', '#34d399');
          } else if (b.num === 0) {
            this.spawnFloatingText(pocket.x, pocket.y - 14, 'SCRATCH', '#fb7185');
          } else if (b.num === 8) {
            this.spawnFloatingText(pocket.x, pocket.y - 14, '8-BALL!', '#fbbf24');
          } else {
            this.spawnFloatingText(pocket.x, pocket.y - 14, `#${b.num} POTTED`, '#34d399');
          }
          break;
        }
      }
    }

    // 5. Cushion segments, jaw knuckles, bumpers, gates, breakables, movers
    for (const b of activeBalls) {
      if (b.pocketed) continue;

      // 5a. Cushion segments
      for (const seg of this.compiled.segments) {
        const res = pointToSegmentDistSq(b.x, b.y, seg.x1, seg.y1, seg.x2, seg.y2);
        if (res.distSq >= BALL_R * BALL_R) continue;

        const dist = Math.sqrt(res.distSq);
        let nx = seg.nx;
        let ny = seg.ny;
        if (dist > 1e-5) {
          const rx = (b.x - res.cx) / dist;
          const ry = (b.y - res.cy) / dist;
          // Prefer segment inward normal if ball center is on the playable side
          if (rx * seg.nx + ry * seg.ny > 0) {
            nx = rx;
            ny = ry;
          }
        }

        const pen = BALL_R - dist;
        b.x += nx * (pen + 0.05);
        b.y += ny * (pen + 0.05);

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const tx = -ny;
          const ty = nx;
          const vt = b.vx * tx + b.vy * ty;
          const newVn = -vn * CUSHION_RESTITUTION;
          // Side spin (English) imparts tangential kick along rail!
          const englishKick = b.spinX * Math.abs(vn) * 0.48;
          const newVt = vt * 0.96 + englishKick;
          b.vx = nx * newVn + tx * newVt;
          b.vy = ny * newVn + ty * newVt;
          b.spinX *= 0.45;
          this.shotHitRail = true;
          this.shotCushionHits += 1;
          this.ballHitCushion.add(b.num);
          if (Math.abs(vn) > 25) {
            this.cushionRipples.push({
              x: res.cx,
              y: res.cy,
              life: 0.32,
              maxLife: 0.32,
              color: this.stage.theme.accent,
            });
            if (this.cushionRipples.length > 14) this.cushionRipples.shift();
            this.onEvent?.({ type: 'cushion', speed: Math.abs(vn), x: res.cx, y: res.cy });
          }
        }
      }

      // 5b. Rounded jaw knuckles
      for (const kn of this.compiled.knuckles) {
        const dx = b.x - kn.x;
        const dy = b.y - kn.y;
        const minR = BALL_R + kn.r;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minR * minR || distSq < 1e-8) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        b.x += nx * (minR - dist + 0.05);
        b.y += ny * (minR - dist + 0.05);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + 0.78) * vn * nx;
          b.vy -= (1 + 0.78) * vn * ny;
          this.shotHitRail = true;
        }
      }

      // 5c. Pinball Bumpers
      for (const bmp of this.bumpers) {
        const dx = b.x - bmp.def.x;
        const dy = b.y - bmp.def.y;
        const minR = BALL_R + bmp.def.r;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minR * minR || distSq < 1e-8) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        b.x += nx * (minR - dist + 0.2);
        b.y += ny * (minR - dist + 0.2);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          const rest = Math.max(1.1, bmp.def.restitution || 1.25);
          b.vx -= (1 + rest) * vn * nx;
          b.vy -= (1 + rest) * vn * ny;
          // Ensure crisp pinball pop even on soft taps
          const newSpeed = Math.hypot(b.vx, b.vy);
          if (newSpeed < 300) {
            b.vx += nx * (300 - newSpeed);
            b.vy += ny * (300 - newSpeed);
          } else if (newSpeed > MAX_SHOT_SPEED * 1.25) {
            const sc = (MAX_SHOT_SPEED * 1.25) / newSpeed;
            b.vx *= sc;
            b.vy *= sc;
          }
          bmp.flash = 1;
          this.shotHitRail = true;
          this.shotBumpersHit += 1;
          this.ballUsedBumper.add(b.num);
          this.cameraShake = Math.max(this.cameraShake, 3.2);
          this.spawnBurst(bmp.def.x + nx * bmp.def.r, bmp.def.y + ny * bmp.def.r, '#f43f5e', 8, 'circle');
          this.onEvent?.({ type: 'bumper', speed: Math.abs(vn), x: bmp.def.x, y: bmp.def.y });
        }
      }

      // 5d. One-Way Gates
      for (const g of this.gates) {
        const res = pointToSegmentDistSq(b.x, b.y, g.def.x1, g.def.y1, g.def.x2, g.def.y2);
        const gateThick = 4;
        const minR = BALL_R + gateThick;
        if (res.distSq >= minR * minR) continue;
        const velDot = b.vx * g.nx + b.vy * g.ny;
        if (velDot > 0) {
          // Allowed direction: shimmer gate and let ball pass!
          if (g.pulse < 0.3) {
            g.pulse = 1;
            this.onEvent?.({ type: 'gate_pass', x: res.cx, y: res.cy });
          }
        } else {
          // Blocked direction: bounce cleanly off the opposite normal
          const dist = Math.sqrt(res.distSq);
          const nx = -g.nx;
          const ny = -g.ny;
          b.x += nx * (minR - dist + 0.2);
          b.y += ny * (minR - dist + 0.2);
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= (1 + CUSHION_RESTITUTION) * vn * nx;
            b.vy -= (1 + CUSHION_RESTITUTION) * vn * ny;
            g.pulse = 1;
            this.shotHitRail = true;
            this.onEvent?.({ type: 'gate_block', x: res.cx, y: res.cy });
          }
        }
      }

      // 5e. Breakable Ice / Crystal Blocks
      for (const br of this.breakables) {
        if (br.hp <= 0) continue;
        const hw = br.def.w * 0.5;
        const hh = br.def.h * 0.5;
        const closestX = Math.max(br.def.x - hw, Math.min(b.x, br.def.x + hw));
        const closestY = Math.max(br.def.y - hh, Math.min(b.y, br.def.y + hh));
        const dx = b.x - closestX;
        const dy = b.y - closestY;
        const distSq = dx * dx + dy * dy;
        if (distSq >= BALL_R * BALL_R) continue;

        let nx = 0;
        let ny = 0;
        let pen = 0;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          ny = dy / dist;
          pen = BALL_R - dist;
        } else {
          const penX = hw - Math.abs(b.x - br.def.x);
          const penY = hh - Math.abs(b.y - br.def.y);
          if (penX < penY) {
            nx = b.x >= br.def.x ? 1 : -1;
            pen = penX + BALL_R;
          } else {
            ny = b.y >= br.def.y ? 1 : -1;
            pen = penY + BALL_R;
          }
        }

        b.x += nx * (pen + 0.2);
        b.y += ny * (pen + 0.2);

        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + 0.85) * vn * nx;
          b.vy -= (1 + 0.85) * vn * ny;
          this.shotHitRail = true;
          if (br.hitCooldown <= 0) {
            br.hp -= 1;
            br.hitFlash = 1;
            br.hitCooldown = 0.08;
            const shattered = br.hp <= 0;
            this.onEvent?.({
              type: 'breakable_hit',
              x: br.def.x,
              y: br.def.y,
              shattered,
            });
            this.spawnBurst(
              br.def.x,
              br.def.y,
              '#7dd3fc',
              shattered ? 18 : 7,
              'shard'
            );
            if (shattered) {
              this.shotBreakablesShattered += 1;
              this.cameraShake = Math.max(this.cameraShake, 4.5);
              this.spawnFloatingText(br.def.x, br.def.y, 'SHATTERED!', '#7dd3fc');
            }
          }
        }
      }

      // 5f. Moving Pistons / Sweeper Bars (capsule of radius 7)
      for (const mv of this.movers) {
        const res = pointToSegmentDistSq(b.x, b.y, mv.x1, mv.y1, mv.x2, mv.y2);
        const capR = BALL_R + 7;
        if (res.distSq >= capR * capR) continue;
        const dist = Math.sqrt(res.distSq);
        let nx = 1;
        let ny = 0;
        if (dist > 1e-5) {
          nx = (b.x - res.cx) / dist;
          ny = (b.y - res.cy) / dist;
        }
        b.x += nx * (capR - dist + 0.2);
        b.y += ny * (capR - dist + 0.2);

        const rvx = b.vx - mv.vx;
        const rvy = b.vy - mv.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          b.vx -= (1 + 0.88) * vn * nx;
          b.vy -= (1 + 0.88) * vn * ny;
          this.shotHitRail = true;
          this.onEvent?.({ type: 'cushion', speed: Math.abs(vn) + 80, x: res.cx, y: res.cy });
        }
      }
    }
  }

  private evaluateTrickBadges(
    pocketedNums: number[],
    foul: boolean,
    clearedStage: boolean
  ): { badges: TrickShotBadge[]; bonus: number } {
    if (foul) return { badges: [], bonus: 0 };
    const pottedObjects = pocketedNums.filter((n) => n !== 0);
    if (pottedObjects.length === 0) return { badges: [], bonus: 0 };

    const badges: TrickShotBadge[] = [];
    if (clearedStage && this.shotsTaken === 1 && this.stage.balls.length >= 3) {
      badges.push({ label: '1-SHOT SWEEP', points: 500, color: '#fde047' });
    }
    if (pottedObjects.length >= 3) {
      badges.push({ label: 'TRIPLE SWEEP', points: 600, color: '#fbbf24' });
    } else if (pottedObjects.length === 2) {
      badges.push({ label: 'DOUBLE POT', points: 300, color: '#34d399' });
    }
    if (this.shotPortalsUsed > 0) {
      badges.push({ label: 'PORTAL SNIPE', points: 350, color: '#38bdf8' });
    }
    if (this.shotBumpersHit > 0) {
      badges.push({ label: 'BUMPER PINBALL', points: 300, color: '#f43f5e' });
    }
    if (this.shotBreakablesShattered > 0) {
      badges.push({ label: 'ICE BREAKER', points: 200, color: '#7dd3fc' });
    }
    const anyBanked =
      pottedObjects.some((n) => this.ballHitCushion.has(n)) || this.ballHitCushion.has(0);
    if (anyBanked && this.shotCushionHits >= 2) {
      badges.push({ label: 'DOUBLE BANK', points: 500, color: '#a78bfa' });
    } else if (anyBanked && this.shotCushionHits >= 1) {
      badges.push({ label: 'BANK SHOT', points: 250, color: '#fbbf24' });
    }

    const bonus = badges.reduce((sum, b) => sum + b.points, 0);
    if (badges.length > 0) {
      const top = badges[0];
      this.spawnFloatingText(550, 152, `${top.label} +${top.points}`, top.color);
    }
    return { badges, bonus };
  }

  private resolveTurn(): void {
    // One-turn boosters expire after shot resolves
    this.activeBoosters.magnetPocket = false;
    const wasReplay = this.isReplaying;
    this.isReplaying = false;
    this.replaySlowMo = false;

    const pocketedNums = this.shotPocketed.map((p) => p.num);
    const hazardFoul = this.shotPocketed.some((p) => p.pocketType === 'hazard');
    const cueScratched = this.shotPocketed.some((p) => p.num === 0);
    const eightPocketed = this.shotPocketed.some((p) => p.num === 8);

    if (this.stage.mode === 'classic_8ball' && this.classicState) {
      this.resolveClassic8BallTurn(pocketedNums, hazardFoul, cueScratched, eightPocketed, wasReplay);
      return;
    }

    // Direct Pocket Golf Mode (single striker ball directly into the glowing Target Cup!)
    if (this.stage.mode === 'pocket_golf' && this.stage.golfMeta?.golfStyle === 'direct') {
      const sunkCup = this.shotPocketed.some((p) => p.num === 0 && p.pocketType === 'standard');
      if (sunkCup) {
        const golf = getGolfScoreLabel(this.shotsTaken, this.stage.parShots);
        let stars = 1;
        if (this.shotsTaken <= this.stage.parShots) stars = 3;
        else if (this.shotsTaken <= this.stage.parShots + 1) stars = 2;

        const badges: TrickShotBadge[] = [];
        if (this.shotsTaken === 1) {
          badges.push({ label: 'HOLE-IN-ONE', points: 600, color: '#fbbf24' });
        } else if (golf.diff < 0) {
          badges.push({ label: golf.label, points: 350, color: golf.color });
        }
        if (this.shotBumpersHit > 0) {
          badges.push({ label: 'BUMPER PINBALL', points: 300, color: '#f43f5e' });
        }
        if (this.shotCushionHits >= 2) {
          badges.push({ label: 'DOUBLE BANK', points: 450, color: '#a78bfa' });
        } else if (this.shotCushionHits >= 1) {
          badges.push({ label: 'BANK SHOT', points: 250, color: '#00f0ff' });
        }
        const bonus = badges.reduce((s, b) => s + b.points, 0);
        const reason = `${golf.label} · ${this.shotsTaken} ${this.shotsTaken === 1 ? 'stroke' : 'strokes'} (Par ${this.stage.parShots})`;
        this.spawnFloatingText(550, 152, golf.label, golf.color);

        this.phase = 'stage_clear';
        this.triggerOutcomeCinematic('win', golf.label, reason, golf.color, stars);
        this.lastTurnOutcome = {
          status: 'stage_clear',
          stars,
          reason,
          pocketedBalls: pocketedNums,
          trickBadges: badges,
          trickBonus: bonus,
          isReplay: wasReplay,
        };
        this.onTurnResolved?.(this.lastTurnOutcome);
        return;
      }

      if (hazardFoul) {
        // Water-hazard penalty: return striker ball to pre-shot lie
        const cue = this.getCueBall();
        if (cue) {
          const spot = findNearestSafeSpot(
            this.preShotCuePos.x,
            this.preShotCuePos.y,
            this.compiled,
            []
          );
          cue.x = spot.x;
          cue.y = spot.y;
          cue.vx = 0;
          cue.vy = 0;
          cue.pocketed = false;
          cue.fallingT = 0;
          cue.pocketType = undefined;
        }
        this.spawnFloatingText(550, 145, 'HAZARD TRAP!', '#f43f5e');
      }

      if (this.shotsRemaining <= 0) {
        const reason = `Out of strokes (Max ${this.maxShots} · Par ${this.stage.parShots})`;
        this.phase = 'stage_failed';
        this.triggerOutcomeCinematic('loss', 'OUT OF STROKES', reason, '#f43f5e', 0);
        this.lastTurnOutcome = {
          status: 'stage_failed',
          foul: hazardFoul,
          reason,
          pocketedBalls: pocketedNums,
          isReplay: wasReplay,
        };
        this.onTurnResolved?.(this.lastTurnOutcome);
        return;
      }

      this.phase = 'aiming';
      this.lastTurnOutcome = {
        status: 'continue',
        foul: hazardFoul,
        reason: hazardFoul ? 'Hazard trap — ball returned to previous lie' : undefined,
        pocketedBalls: pocketedNums,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    // Puzzle 8-Ball Mode rules
    const remainingObjects = this.balls.filter((b) => b.num !== 0 && !b.pocketed);
    const remainingNonEight = remainingObjects.filter((b) => b.num !== 8);

    if (hazardFoul) {
      const reason = 'A ball dropped into a Hazard Skull Pocket!';
      this.phase = 'stage_failed';
      this.triggerOutcomeCinematic('loss', 'HAZARD FOUL!', reason, '#f43f5e', 0);
      this.lastTurnOutcome = {
        status: 'stage_failed',
        foul: true,
        reason,
        pocketedBalls: pocketedNums,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    if (eightPocketed && remainingNonEight.length > 0) {
      const reason = 'The 8-Ball must be pocketed LAST after clearing all object balls!';
      this.phase = 'stage_failed';
      this.triggerOutcomeCinematic('loss', 'EARLY 8-BALL FOUL', reason, '#f43f5e', 0);
      this.lastTurnOutcome = {
        status: 'stage_failed',
        foul: true,
        reason,
        pocketedBalls: pocketedNums,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    if (remainingObjects.length === 0 && !cueScratched) {
      // Stage Cleared! Compute stars based on parShots & shotsRemaining
      let stars = 1;
      if (this.shotsTaken <= this.stage.parShots) {
        stars = 3;
      } else if (this.shotsTaken <= this.stage.parShots + 1) {
        stars = 2;
      }
      const { badges, bonus } = this.evaluateTrickBadges(pocketedNums, false, true);
      const reason = `Cleared in ${this.shotsTaken} ${this.shotsTaken === 1 ? 'shot' : 'shots'} (Par ${this.stage.parShots})`;
      const headline =
        stars === 3 ? 'LEGENDARY CLEAR!' : stars === 2 ? 'GREAT CLEAR!' : 'STAGE CLEARED!';
      const accentColor = stars === 3 ? '#fbbf24' : '#00f0ff';
      this.phase = 'stage_clear';
      this.triggerOutcomeCinematic('win', headline, reason, accentColor, stars);
      this.lastTurnOutcome = {
        status: 'stage_clear',
        stars,
        reason,
        pocketedBalls: pocketedNums,
        trickBadges: badges,
        trickBonus: bonus,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    // Handle cue scratch in puzzle mode: respawn cue ball safely, or fail if 8-ball was potted on scratch
    if (cueScratched) {
      if (eightPocketed) {
        const reason = 'Cue ball scratched on the 8-Ball shot!';
        this.phase = 'stage_failed';
        this.triggerOutcomeCinematic('loss', '8-BALL SCRATCH', reason, '#f43f5e', 0);
        this.lastTurnOutcome = {
          status: 'stage_failed',
          foul: true,
          reason,
          pocketedBalls: pocketedNums,
          isReplay: wasReplay,
        };
        this.onTurnResolved?.(this.lastTurnOutcome);
        return;
      }
      const cue = this.getCueBall();
      if (cue) {
        const spot = findNearestSafeSpot(
          this.cueStartPos.x,
          this.cueStartPos.y,
          this.compiled,
          this.balls.filter((b) => b.num !== 0)
        );
        cue.x = spot.x;
        cue.y = spot.y;
        cue.vx = 0;
        cue.vy = 0;
        cue.pocketed = false;
        cue.fallingT = 0;
        cue.pocketType = undefined;
      }
    }

    if (this.shotsRemaining <= 0) {
      const reason = 'Out of shots! Try another angle or use Undo.';
      this.phase = 'stage_failed';
      this.triggerOutcomeCinematic('loss', 'OUT OF SHOTS', reason, '#f43f5e', 0);
      this.lastTurnOutcome = {
        status: 'stage_failed',
        foul: false,
        reason,
        pocketedBalls: pocketedNums,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    const { badges, bonus } = this.evaluateTrickBadges(pocketedNums, cueScratched, false);
    this.phase = 'aiming';
    this.lastTurnOutcome = {
      status: 'continue',
      foul: cueScratched,
      reason: cueScratched ? 'Scratch — cue ball respawned' : undefined,
      pocketedBalls: pocketedNums,
      trickBadges: badges,
      trickBonus: bonus,
      isReplay: wasReplay,
    };
    this.onTurnResolved?.(this.lastTurnOutcome);
  }

  private resolveClassic8BallTurn(
    pocketedNums: number[],
    hazardFoul: boolean,
    cueScratched: boolean,
    eightPocketed: boolean,
    wasReplay: boolean
  ): void {
    const cs = this.classicState!;
    const currentP = cs.currentPlayer;
    const otherP: 1 | 2 = currentP === 1 ? 2 : 1;
    const myGroup = currentP === 1 ? cs.player1Group : cs.player2Group;
    const currentLabel =
      currentP === 1 ? 'Player 1' : cs.opponent === 'ai' ? 'Legend Bot' : 'Player 2';
    const otherLabel =
      otherP === 1 ? 'Player 1' : cs.opponent === 'ai' ? 'Legend Bot' : 'Player 2';

    const myRemainingBeforeEight = this.balls.filter(
      (b) => !b.pocketed && b.num !== 0 && b.num !== 8 && (myGroup ? ballMatchesGroup(b.num, myGroup) : true)
    );

    // Check 8-ball potted
    if (eightPocketed) {
      const legalEight = myGroup !== null && myRemainingBeforeEight.length === 0 && !cueScratched && !hazardFoul;
      if (legalEight) {
        cs.winner = currentP;
        cs.winReason = `${currentLabel} sank the 8-Ball cleanly!`;
      } else {
        cs.winner = otherP;
        cs.winReason = cueScratched
          ? `${currentLabel} scratched on the 8-Ball — ${otherLabel} wins!`
          : `${currentLabel} sank the 8-Ball illegally — ${otherLabel} wins!`;
      }
      cs.lastNotice = cs.winReason;
      const { badges, bonus } = this.evaluateTrickBadges(pocketedNums, !legalEight, legalEight);
      const isPlayerVictory = cs.opponent === '2p' || cs.winner === 1;
      this.phase = 'match_over';
      this.triggerOutcomeCinematic(
        isPlayerVictory ? 'win' : 'loss',
        cs.winner === 1
          ? 'PLAYER 1 WINS!'
          : cs.opponent === 'ai'
            ? 'LEGEND BOT WINS'
            : 'PLAYER 2 WINS!',
        cs.winReason,
        isPlayerVictory ? '#fbbf24' : '#f43f5e',
        isPlayerVictory ? 3 : 0
      );
      this.lastTurnOutcome = {
        status: 'match_over',
        reason: cs.winReason,
        pocketedBalls: pocketedNums,
        trickBadges: badges,
        trickBonus: bonus,
        isReplay: wasReplay,
      };
      this.onTurnResolved?.(this.lastTurnOutcome);
      return;
    }

    // Detect fouls
    let foulReason = '';
    if (hazardFoul) {
      foulReason = 'Hazard pocket foul';
    } else if (cueScratched) {
      foulReason = 'Cue ball scratch';
    } else if (this.shotFirstObjectHit === null) {
      foulReason = 'No object ball contacted';
    } else if (myGroup !== null) {
      const needsEight = myRemainingBeforeEight.length === 0;
      if (needsEight && this.shotFirstObjectHit !== 8) {
        foulReason = 'Must hit the 8-Ball first';
      } else if (!needsEight && !ballMatchesGroup(this.shotFirstObjectHit, myGroup)) {
        foulReason = `Hit opponent's ball first`;
      }
    } else if (this.shotFirstObjectHit === 8 && !cs.isBreakShot) {
      foulReason = 'Hit 8-Ball on open table';
    }

    const legalNonEight = pocketedNums.filter((n) => n !== 0 && n !== 8);

    // Assign groups if open table and a legal non-8 ball was pocketed without foul (after break)
    let keepTurn = false;
    if (!foulReason && legalNonEight.length > 0) {
      if (cs.player1Group === null && !cs.isBreakShot) {
        const firstSolid = isSolidBall(legalNonEight[0]);
        const assigned: BallGroup = firstSolid ? 'solids' : 'stripes';
        const otherGroup: BallGroup = firstSolid ? 'stripes' : 'solids';
        if (currentP === 1) {
          cs.player1Group = assigned;
          cs.player2Group = otherGroup;
        } else {
          cs.player2Group = assigned;
          cs.player1Group = otherGroup;
        }
        cs.lastNotice = `${currentLabel} claimed ${assigned.toUpperCase()}!`;
        keepTurn = true;
      } else if (cs.player1Group === null && cs.isBreakShot) {
        cs.lastNotice = `${currentLabel} potted on the break — table still open!`;
        keepTurn = true;
      } else if (myGroup && legalNonEight.some((n) => ballMatchesGroup(n, myGroup))) {
        cs.lastNotice = `${currentLabel} potted ${myGroup} — shoot again!`;
        keepTurn = true;
      }
    }

    cs.isBreakShot = false;

    if (foulReason) {
      cs.currentPlayer = otherP;
      cs.lastNotice = `${foulReason}! ${otherLabel} has Ball in Hand.`;
      // Respawn cue ball if scratched
      const cue = this.getCueBall();
      if (cue && cue.pocketed) {
        const spot = findNearestSafeSpot(
          this.cueStartPos.x,
          this.cueStartPos.y,
          this.compiled,
          this.balls.filter((b) => b.num !== 0)
        );
        cue.x = spot.x;
        cue.y = spot.y;
        cue.vx = 0;
        cue.vy = 0;
        cue.pocketed = false;
        cue.fallingT = 0;
      }
      if (cs.opponent === 'ai' && cs.currentPlayer === 2) {
        // AI auto-places cue ball safely and thinks
        this.phase = 'ai_thinking';
      } else {
        const c = this.getCueBall();
        this.ballInHandPos = c ? { x: c.x, y: c.y, valid: true } : null;
        this.phase = 'ball_in_hand';
      }
    } else if (keepTurn) {
      this.phase =
        cs.opponent === 'ai' && cs.currentPlayer === 2 ? 'ai_thinking' : 'aiming';
    } else {
      cs.currentPlayer = otherP;
      cs.lastNotice = `${otherLabel}'s turn`;
      this.phase =
        cs.opponent === 'ai' && cs.currentPlayer === 2 ? 'ai_thinking' : 'aiming';
    }

    const { badges, bonus } = this.evaluateTrickBadges(pocketedNums, Boolean(foulReason), false);
    this.lastTurnOutcome = {
      status: 'continue',
      foul: Boolean(foulReason),
      reason: cs.lastNotice,
      pocketedBalls: pocketedNums,
      trickBadges: badges,
      trickBonus: bonus,
      isReplay: wasReplay,
    };
    this.onTurnResolved?.(this.lastTurnOutcome);
  }

  public computeAimPreview(angle: number, maxBounces?: number): AimPreview | null {
    const cue = this.getCueBall();
    if (!cue || cue.pocketed) return null;

    const bounceLimit = maxBounces ?? (this.activeBoosters.extendedAim ? 2 : 1);
    const segments: AimRaySegment[] = [];
    let ox = cue.x;
    let oy = cue.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);

    let ghostBall: { x: number; y: number } | null = null;
    let targetBallNum: number | null = null;
    let targetDeflect: AimPreview['targetDeflect'] = null;
    let cueDeflect: AimPreview['cueDeflect'] = null;
    let firstHitKind: AimPreview['hitKind'] = 'none';

    let bouncesDone = 0;
    let portalJumps = 0;

    for (let iter = 0; iter <= bounceLimit + 2; iter += 1) {
      const hit = this.sweepCircleRay(ox, oy, dx, dy, iter === 0);
      if (!hit) {
        segments.push({
          x1: ox,
          y1: oy,
          x2: ox + dx * 600,
          y2: oy + dy * 600,
          kind: bouncesDone === 0 ? 'primary' : bouncesDone === 1 ? 'bounce1' : 'bounce2',
        });
        break;
      }

      const kind: AimRaySegment['kind'] =
        portalJumps > 0 && bouncesDone === 0
          ? 'portal_out'
          : bouncesDone === 0
            ? 'primary'
            : bouncesDone === 1
              ? 'bounce1'
              : 'bounce2';

      segments.push({ x1: ox, y1: oy, x2: hit.cx, y2: hit.cy, kind });

      if (iter === 0) firstHitKind = hit.kind;

      if (hit.kind === 'ball' && hit.ball) {
        ghostBall = { x: hit.cx, y: hit.cy };
        targetBallNum = hit.ball.num;
        // Target ball travels along contact normal
        const tdx = hit.ball.x - hit.cx;
        const tdy = hit.ball.y - hit.cy;
        const tLen = Math.hypot(tdx, tdy) || 1;
        const tnx = tdx / tLen;
        const tny = tdy / tLen;
        const align = Math.max(0.15, dx * tnx + dy * tny);
        const guideLen = 148 * align + 58;
        const alignQuality = this.classifyTargetLine(hit.ball, tnx, tny);
        targetDeflect = {
          x1: hit.ball.x,
          y1: hit.ball.y,
          x2: hit.ball.x + tnx * guideLen,
          y2: hit.ball.y + tny * guideLen,
          alignQuality,
        };

        // Cue ball deflection tangent (modulated by top/back spin)
        const dot = dx * tnx + dy * tny;
        let cdx = dx - dot * tnx + this.spin.y * tnx * 0.45;
        let cdy = dy - dot * tny + this.spin.y * tny * 0.45;
        const cLen = Math.hypot(cdx, cdy);
        if (cLen > 0.05) {
          cdx /= cLen;
          cdy /= cLen;
          cueDeflect = {
            x1: hit.cx,
            y1: hit.cy,
            x2: hit.cx + cdx * 78,
            y2: hit.cy + cdy * 78,
          };
        }
        break;
      }

      if (hit.kind === 'portal' && hit.portal && portalJumps < 1) {
        const target = this.portalMap.get(hit.portal.targetId);
        if (target) {
          portalJumps += 1;
          ox = target.x + dx * (target.r * 0.45);
          oy = target.y + dy * (target.r * 0.45);
          continue;
        }
        break;
      }

      if (hit.kind === 'pocket') {
        ghostBall = { x: hit.cx, y: hit.cy };
        break;
      }

      if (
        (hit.kind === 'cushion' || hit.kind === 'bumper' || hit.kind === 'breakable') &&
        bouncesDone < bounceLimit
      ) {
        bouncesDone += 1;
        const dot = dx * hit.nx + dy * hit.ny;
        let rx = dx - 2 * dot * hit.nx;
        let ry = dy - 2 * dot * hit.ny;
        // Preview side English shift on first cushion bounce
        if (hit.kind === 'cushion' && Math.abs(this.spin.x) > 0.05) {
          const tx = -hit.ny;
          const ty = hit.nx;
          rx += tx * this.spin.x * 0.36;
          ry += ty * this.spin.x * 0.36;
          const rLen = Math.hypot(rx, ry) || 1;
          rx /= rLen;
          ry /= rLen;
        }
        ox = hit.cx + hit.nx * 0.5;
        oy = hit.cy + hit.ny * 0.5;
        dx = rx;
        dy = ry;
        continue;
      }

      break;
    }

    return {
      segments,
      ghostBall,
      targetBallNum,
      targetDeflect,
      cueDeflect,
      hitKind: firstHitKind,
    };
  }

  private sweepCircleRay(
    ox: number,
    oy: number,
    dx: number,
    dy: number,
    includePortals: boolean
  ): {
    t: number;
    cx: number;
    cy: number;
    nx: number;
    ny: number;
    kind: AimPreview['hitKind'];
    ball?: PhysicsBall;
    portal?: PortalMechanic;
  } | null {
    let bestT = 1600;
    let bestHit: {
      t: number;
      cx: number;
      cy: number;
      nx: number;
      ny: number;
      kind: AimPreview['hitKind'];
      ball?: PhysicsBall;
      portal?: PortalMechanic;
    } | null = null;

    const tryCircle = (
      cx: number,
      cy: number,
      rad: number,
      kind: AimPreview['hitKind'],
      ball?: PhysicsBall,
      portal?: PortalMechanic
    ) => {
      const fx = ox - cx;
      const fy = oy - cy;
      const b = 2 * (fx * dx + fy * dy);
      const c = fx * fx + fy * fy - rad * rad;
      const disc = b * b - 4 * c;
      if (disc < 0) return;
      const t = (-b - Math.sqrt(disc)) * 0.5;
      if (t > 1.5 && t < bestT) {
        const hx = ox + dx * t;
        const hy = oy + dy * t;
        const nl = Math.hypot(hx - cx, hy - cy) || 1;
        bestT = t;
        bestHit = {
          t,
          cx: hx,
          cy: hy,
          nx: (hx - cx) / nl,
          ny: (hy - cy) / nl,
          kind,
          ball,
          portal,
        };
      }
    };

    const trySegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      rad: number,
      kind: AimPreview['hitKind'],
      forcedNormal?: [number, number]
    ) => {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const segLen = Math.hypot(sx, sy);
      if (segLen < 1e-5) return;
      let nx = forcedNormal ? forcedNormal[0] : -sy / segLen;
      let ny = forcedNormal ? forcedNormal[1] : sx / segLen;

      // Test offset plane facing ray
      let denom = dx * nx + dy * ny;
      if (denom >= -1e-6) {
        if (forcedNormal) return;
        nx = -nx;
        ny = -ny;
        denom = dx * nx + dy * ny;
        if (denom >= -1e-6) return;
      }

      const distToLine = (ox - x1) * nx + (oy - y1) * ny;
      const t = (rad - distToLine) / denom;
      if (t > 0.5 && t < bestT) {
        const hx = ox + dx * t;
        const hy = oy + dy * t;
        const proj = ((hx - x1) * sx + (hy - y1) * sy) / (segLen * segLen);
        if (proj >= 0 && proj <= 1) {
          bestT = t;
          bestHit = { t, cx: hx, cy: hy, nx, ny, kind };
        }
      }
      // Also test endpoints as rounded caps
      tryCircle(x1, y1, rad, kind);
      tryCircle(x2, y2, rad, kind);
    };

    // 1. Object balls
    for (const ball of this.balls) {
      if (ball.num === 0 || ball.pocketed) continue;
      tryCircle(ball.x, ball.y, BALL_R * 2, 'ball', ball);
    }

    // 2. Portals
    if (includePortals) {
      for (const p of this.portals) {
        tryCircle(p.x, p.y, p.r * 0.85, 'portal', undefined, p);
      }
    }

    // 3. Pockets
    for (const pocket of this.compiled.pockets) {
      tryCircle(pocket.x, pocket.y, pocket.r * 0.92, 'pocket');
    }

    // 4. Cushion segments
    for (const seg of this.compiled.segments) {
      trySegment(seg.x1, seg.y1, seg.x2, seg.y2, BALL_R, 'cushion', [seg.nx, seg.ny]);
    }

    // 5. Bumpers
    for (const bmp of this.bumpers) {
      tryCircle(bmp.def.x, bmp.def.y, BALL_R + bmp.def.r, 'bumper');
    }

    // 6. Reverse-side gates
    for (const g of this.gates) {
      if (dx * g.nx + dy * g.ny < 0) {
        trySegment(g.def.x1, g.def.y1, g.def.x2, g.def.y2, BALL_R + 4, 'cushion', [-g.nx, -g.ny]);
      }
    }

    // 7. Breakable blocks
    for (const br of this.breakables) {
      if (br.hp <= 0) continue;
      const hw = br.def.w * 0.5;
      const hh = br.def.h * 0.5;
      const l = br.def.x - hw;
      const r = br.def.x + hw;
      const t = br.def.y - hh;
      const b = br.def.y + hh;
      trySegment(l, t, r, t, BALL_R, 'breakable', [0, -1]);
      trySegment(r, t, r, b, BALL_R, 'breakable', [1, 0]);
      trySegment(r, b, l, b, BALL_R, 'breakable', [0, 1]);
      trySegment(l, b, l, t, BALL_R, 'breakable', [-1, 0]);
    }

    // 8. Movers at their current instant position
    for (const mv of this.movers) {
      trySegment(mv.x1, mv.y1, mv.x2, mv.y2, BALL_R + 7, 'cushion');
    }

    return bestHit;
  }

  private classifyTargetLine(
    targetBall: PhysicsBall,
    dirX: number,
    dirY: number
  ): 'pocket' | 'hazard' | 'neutral' {
    // Check if extending targetBall along (dirX, dirY) reaches a pocket cleanly before any cushion or blocking ball
    let bestPocketT = 900;
    let bestPocketType: 'standard' | 'hazard' | null = null;
    for (const p of this.compiled.pockets) {
      const fx = targetBall.x - p.x;
      const fy = targetBall.y - p.y;
      const b = 2 * (fx * dirX + fy * dirY);
      const rad = p.r * 0.96;
      const c = fx * fx + fy * fy - rad * rad;
      const disc = b * b - 4 * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) * 0.5;
      if (t > 4 && t < bestPocketT) {
        bestPocketT = t;
        bestPocketType = p.type;
      }
    }
    if (!bestPocketType) return 'neutral';

    // Ensure no cushion segment or other ball blocks the path before bestPocketT
    const px = targetBall.x + dirX * bestPocketT;
    const py = targetBall.y + dirY * bestPocketT;
    for (const other of this.balls) {
      if (other.pocketed || other.num === 0 || other.num === targetBall.num) continue;
      const res = pointToSegmentDistSq(other.x, other.y, targetBall.x, targetBall.y, px, py);
      if (res.distSq < (BALL_R * 1.92) ** 2) return 'neutral';
    }
    for (const seg of this.compiled.segments) {
      // Quick midpoint/sample check against cushion segments
      const sx = seg.x2 - seg.x1;
      const sy = seg.y2 - seg.y1;
      const segLen = Math.hypot(sx, sy);
      if (segLen < 1) continue;
      const denom = dirX * seg.nx + dirY * seg.ny;
      if (denom >= -1e-5) continue;
      const distToLine = (targetBall.x - seg.x1) * seg.nx + (targetBall.y - seg.y1) * seg.ny;
      const t = (BALL_R - distToLine) / denom;
      if (t > 2 && t < bestPocketT - 6) {
        const hx = targetBall.x + dirX * t;
        const hy = targetBall.y + dirY * t;
        const proj = ((hx - seg.x1) * sx + (hy - seg.y1) * sy) / (segLen * segLen);
        if (proj >= 0 && proj <= 1) return 'neutral';
      }
    }
    return bestPocketType === 'hazard' ? 'hazard' : 'pocket';
  }

  private spawnChalkPuff(
    x: number,
    y: number,
    angle: number,
    color: string,
    power01: number
  ): void {
    const count = 4 + Math.round(power01 * 5);
    for (let i = 0; i < count; i += 1) {
      const spread = (Math.random() - 0.5) * 1.4;
      const a = angle + Math.PI + spread;
      const spd = 24 + Math.random() * 68 * (0.4 + power01);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
        size: 3.5 + Math.random() * 4,
        color,
        shape: 'smoke',
      });
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: Particle['shape']
  ): void {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = shape === 'ring' ? 30 + Math.random() * 60 : 75 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.65,
        size: shape === 'shard' ? 4 + Math.random() * 5 : 2.5 + Math.random() * 3.5,
        color,
        shape,
      });
    }
  }

  public spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  private triggerOutcomeCinematic(
    kind: 'win' | 'loss',
    headline: string,
    subline: string,
    accentColor: string,
    stars: number
  ): void {
    const b = this.compiled.bounds;
    const centerX = (b.minX + b.maxX) * 0.5;
    const centerY = (b.minY + b.maxY) * 0.5;
    const cue = this.getCueBall();
    const focus =
      this.lastPocketSpot ??
      (cue && !cue.pocketed ? { x: cue.x, y: cue.y } : { x: centerX, y: centerY });

    const variant =
      kind === 'win'
        ? VICTORY_CAMERA_VARIANTS[victoryVariantSeq++ % VICTORY_CAMERA_VARIANTS.length]
        : DEFEAT_CAMERA_VARIANTS[defeatVariantSeq++ % DEFEAT_CAMERA_VARIANTS.length];

    this.outcomeCinematic = {
      kind,
      variant,
      elapsed: 0,
      focusX: focus.x,
      focusY: focus.y,
      headline,
      subline,
      accentColor,
      stars,
    };

    if (kind === 'win') {
      this.spawnBurst(focus.x, focus.y, '#00f0ff', 24, 'shard');
      this.spawnBurst(focus.x, focus.y, '#fbbf24', 18, 'circle');
      this.spawnBurst(focus.x, focus.y, '#ec4899', 12, 'ring');
      this.celebrationWavesLeft = 5;
      this.celebrationWaveTimer = 0.28;
    } else {
      this.cameraShake = Math.max(this.cameraShake, 6.5);
      this.spawnBurst(focus.x, focus.y, '#f43f5e', 22, 'shard');
      this.spawnBurst(focus.x, focus.y, '#991b1b', 12, 'smoke');
      this.celebrationWavesLeft = 0;
    }
  }

  public getRenderSnapshot(): RenderSnapshot {
    const showAim = this.phase === 'aiming' || this.phase === 'ai_thinking';
    return {
      stage: this.stage,
      compiled: this.compiled,
      balls: this.balls,
      bumpers: this.bumpers,
      breakables: this.breakables,
      movers: this.movers,
      gates: this.gates,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      cushionRipples: this.cushionRipples,
      elapsed: this.elapsed,
      phase: this.phase,
      aimAngle: this.aimAngle,
      aimPower: this.aimPower,
      isDraggingAim: this.isDraggingAim,
      spin: this.spin,
      aimPreview: showAim ? this.computeAimPreview(this.aimAngle) : null,
      activeBoosters: this.activeBoosters,
      ballInHandPos: this.ballInHandPos,
      classicState: this.classicState,
      shotsRemaining: this.shotsRemaining,
      shotsTaken: this.shotsTaken,
      strikeAnimT: this.strikeAnimT,
      strikeAngle: this.strikeAngle,
      strikeCuePos: this.strikeCuePos,
      cameraShake: this.cameraShake,
      slowMoFocus: this.slowMoFocus ? { ...this.slowMoFocus } : null,
      cueSkinId: this.cueSkinId,
      compactViewport: this.compactViewport,
      tableVisualStyle: this.tableVisualStyle,
      tableBaizeId: this.tableBaizeId,
      outcomeCinematic: this.outcomeCinematic ? { ...this.outcomeCinematic } : null,
    };
  }
}
