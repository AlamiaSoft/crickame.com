import { soundEngine } from '../arcade-pack/soundEngine';
import { RICOCHET_LEVELS } from './ricochetLevels';
import type {
  RicochetHudSnapshot,
  RicochetLevelDef,
  RicochetPhase,
} from './ricochetTypes';

interface LiveWall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'steel' | 'prism' | 'moving' | 'border';
}

interface LiveTarget {
  id: number;
  bx: number;
  by: number;
  x: number;
  y: number;
  radius: number;
  patrolDx: number;
  patrolDy: number;
  patrolSpeed: number;
  alive: boolean;
  hitFlash: number;
}

interface ActiveBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bouncesLeft: number;
  bouncesMade: number;
  killsThisShot: number;
  trail: Array<{ x: number; y: number }>;
  alive: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ArenaRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RicochetClearPayload {
  levelId: number;
  stars: number;
  isOneShot: boolean;
}

interface ReplayShotRecord {
  angle: number;
  startTime: number;
}

const BIOME_PALETTES = {
  steel_vault: {
    bgTop: '#0B1220',
    bgBot: '#131C30',
    arenaFill: '#111A2E',
    grid: 'rgba(148, 163, 184, 0.08)',
    border: '#38BDF8',
    wall: '#64748B',
    prism: '#22D3EE',
    accent: '#F97316',
  },
  prism_mirrors: {
    bgTop: '#120C24',
    bgBot: '#1E1136',
    arenaFill: '#170E2B',
    grid: 'rgba(192, 132, 252, 0.09)',
    border: '#A855F7',
    wall: '#6366F1',
    prism: '#38BDF8',
    accent: '#EC4899',
  },
  cyber_chamber: {
    bgTop: '#07171A',
    bgBot: '#0D262B',
    arenaFill: '#0A1F24',
    grid: 'rgba(45, 212, 191, 0.08)',
    border: '#14B8A6',
    wall: '#334155',
    prism: '#2DD4BF',
    accent: '#FACC15',
  },
};

export class RicochetSniperEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: RicochetHudSnapshot) => void;
  private onStageClear: (payload: RicochetClearPayload) => void;

  private width = 960;
  private height = 640;
  private arena: ArenaRect = { x: 80, y: 80, w: 800, h: 480 };
  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private destroyed = false;

  private phase: RicochetPhase = 'LEVEL_SELECT';
  private level: RicochetLevelDef = RICOCHET_LEVELS[0];
  private targets: LiveTarget[] = [];
  private bullet: ActiveBullet | null = null;
  private sparks: Spark[] = [];
  private texts: FloatingText[] = [];

  private shotsLeft = 3;
  private lastShotBounces = 0;
  private lastShotKills = 0;
  private earnedStars = 0;
  private isOneShotClear = false;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Aim & cinematic slow-motion camera
  private aimAngle = -0.5;
  private isAiming = false;
  private slowMoTimer = 0;
  private camZoom = 1;
  private camFocusX = 480;
  private camFocusY = 320;
  private shakeTimer = 0;

  // Replay & video clip recording for trick shots!
  private lastWinningShot: ReplayShotRecord | null = null;
  private pendingClearTimer = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecordingClip = false;
  private shareClipOnFinish = false;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snap: RicochetHudSnapshot) => void,
    onStageClear: (payload: RicochetClearPayload) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not init Ricochet Sniper 2D context');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    this.onStageClear = onStageClear;

    this.handleResize();
    this.loadLevelData(RICOCHET_LEVELS[0]);
    this.bindEvents();
    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topPad = Math.max(76, this.height * 0.13);
    const botPad = Math.max(70, this.height * 0.12);
    const sidePad = Math.max(20, this.width * 0.06);
    const availW = Math.max(280, this.width - sidePad * 2);
    const availH = Math.max(220, this.height - topPad - botPad);
    const aspect = 1.62;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    w = Math.min(w, 920);
    h = w / aspect;
    this.arena = {
      x: (this.width - w) * 0.5,
      y: topPad + (availH - h) * 0.45,
      w,
      h,
    };
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (this.phase === 'PLAYING' || this.phase === 'STAGE_FAILED') {
        this.startLevel(this.level.id);
      }
    }
  };

  private updateAimFromClient(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    this.aimAngle = Math.atan2(py - sy, px - sx);
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING' || this.bullet?.alive) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    soundEngine.unlock();
    this.isAiming = true;
    this.updateAimFromClient(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (this.isAiming || e.pointerType === 'mouse') {
      this.updateAimFromClient(e.clientX, e.clientY);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isAiming || this.phase !== 'PLAYING') return;
    this.isAiming = false;
    this.updateAimFromClient(e.clientX, e.clientY);
    this.fireBullet(this.aimAngle, false);
  };

  private loadLevelData(def: RicochetLevelDef) {
    this.level = def;
    this.targets = def.targets.map((t, i) => ({
      id: i + 1,
      bx: t.x,
      by: t.y,
      x: t.x,
      y: t.y,
      radius: t.radius ?? 17,
      patrolDx: t.patrolDx ?? 0,
      patrolDy: t.patrolDy ?? 0,
      patrolSpeed: t.patrolSpeed ?? 0,
      alive: true,
      hitFlash: 0,
    }));
    this.bullet = null;
    this.sparks = [];
    this.texts = [];
    this.shotsLeft = def.maxShots;
    this.lastShotBounces = 0;
    this.lastShotKills = 0;
    this.earnedStars = 0;
    this.isOneShotClear = false;
    this.slowMoTimer = 0;
    this.pendingClearTimer = 0;
    this.camZoom = 1;
    const sx = this.arena.x + def.shooter.x * this.arena.w;
    const sy = this.arena.y + def.shooter.y * this.arena.h;
    const t0 = def.targets[0];
    if (t0) {
      const tx = this.arena.x + t0.x * this.arena.w;
      const ty = this.arena.y + t0.y * this.arena.h;
      this.aimAngle = Math.atan2(ty - sy, tx - sx);
    }
  }

  public previewLevel(levelId: number) {
    const found =
      RICOCHET_LEVELS.find((l) => l.id === levelId) ?? RICOCHET_LEVELS[0];
    this.loadLevelData(found);
    this.phase = 'LEVEL_SELECT';
    this.emitHud();
  }

  public startLevel(levelId: number) {
    soundEngine.unlock();
    soundEngine.startMusic();
    const found =
      RICOCHET_LEVELS.find((l) => l.id === levelId) ?? RICOCHET_LEVELS[0];
    this.loadLevelData(found);
    this.lastWinningShot = null;
    this.phase = 'PLAYING';
    this.bannerText = `Stage ${found.id}: ${found.name}`;
    this.bannerTimer = 2.0;
    this.emitHud();
  }

  public replayWinningShot() {
    if (!this.lastWinningShot) return;
    const saved = this.lastWinningShot;
    this.loadLevelData(this.level);
    this.time = saved.startTime;
    this.phase = 'REPLAYING';
    this.bannerText = this.isRecordingClip
      ? 'RECORDING SLOW-MO CLIP...'
      : 'TRICK SHOT REPLAY · 0.5x';
    this.bannerTimer = 2.6;
    this.fireBullet(saved.angle, true);
    this.emitHud();
  }

  public recordWinningShotClip(shareWithFriend = false) {
    if (!this.lastWinningShot || this.isRecordingClip) return;
    this.shareClipOnFinish = shareWithFriend;

    const canRecord =
      typeof MediaRecorder !== 'undefined' &&
      typeof this.canvas.captureStream === 'function';

    if (!canRecord) {
      // Fallback: download PNG card + share text
      const dataUrl = this.exportReplayCard();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `ricochet-stage-${this.level.id}-trickshot.png`;
      link.click();
      if (shareWithFriend) {
        this.copyShareSummary();
      }
      return;
    }

    try {
      const stream = this.canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      this.recordedChunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, {
          type: mimeType || 'video/webm',
        });
        this.isRecordingClip = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        void this.deliverRecordedClip(blob, this.shareClipOnFinish);
        this.emitHud();
      };

      this.mediaRecorder = recorder;
      this.isRecordingClip = true;
      recorder.start();
      this.replayWinningShot();
    } catch {
      this.isRecordingClip = false;
      this.mediaRecorder = null;
      const dataUrl = this.exportReplayCard();
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `ricochet-stage-${this.level.id}-trickshot.png`;
      link.click();
      this.emitHud();
    }
  }

  private async deliverRecordedClip(blob: Blob, tryShare: boolean) {
    const filename = `ricochet-stage-${this.level.id}-trickshot.webm`;
    const summary = `I cleared Ricochet Sniper Stage ${this.level.id} (${this.level.name}) with a ${this.lastShotBounces}-bounce trick shot!`;

    if (tryShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const file = new File([blob], filename, { type: blob.type || 'video/webm' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Ricochet Sniper · Stage ${this.level.id} Trick Shot`,
            text: summary,
            files: [file],
          });
          return;
        }
      } catch {
        // User cancelled or file sharing unsupported — fall through to download + copy
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);

    if (tryShare) {
      this.copyShareSummary();
    }
  }

  private copyShareSummary() {
    const summary = `I cleared Ricochet Sniper Stage ${this.level.id} (${this.level.name}) with a ${this.lastShotBounces}-bounce trick shot!`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
  }

  private finishRecordingIfActive() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        this.isRecordingClip = false;
        this.mediaRecorder = null;
      }
    }
  }

  public exportReplayCard(): string {
    return this.canvas.toDataURL('image/png');
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTs = performance.now();
      this.emitHud();
    }
  }

  public returnLevelSelect() {
    this.phase = 'LEVEL_SELECT';
    this.loadLevelData(this.level);
    this.emitHud();
  }

  private getLiveWalls(t: number): LiveWall[] {
    const { x, y, w, h } = this.arena;
    const walls: LiveWall[] = [
      { x1: x, y1: y, x2: x + w, y2: y, kind: 'border' },
      { x1: x + w, y1: y, x2: x + w, y2: y + h, kind: 'border' },
      { x1: x + w, y1: y + h, x2: x, y2: y + h, kind: 'border' },
      { x1: x, y1: y + h, x2: x, y2: y, kind: 'border' },
    ];
    for (const seg of this.level.walls) {
      const osc = seg.moveSpeed
        ? Math.sin(t * seg.moveSpeed + (seg.movePhase ?? 0))
        : 0;
      const ox = (seg.moveDx ?? 0) * osc * w;
      const oy = (seg.moveDy ?? 0) * osc * h;
      walls.push({
        x1: x + seg.x1 * w + ox,
        y1: y + seg.y1 * h + oy,
        x2: x + seg.x2 * w + ox,
        y2: y + seg.y2 * h + oy,
        kind: seg.kind ?? 'steel',
      });
    }
    return walls;
  }

  private fireBullet(angle: number, isReplay: boolean) {
    if (!isReplay) {
      if (this.shotsLeft <= 0 || this.bullet?.alive) return;
      this.shotsLeft -= 1;
      this.lastWinningShot = { angle, startTime: this.time };
    }

    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    const speed = Math.max(760, this.arena.w * 1.18);

    this.bullet = {
      x: sx + Math.cos(angle) * 18,
      y: sy + Math.sin(angle) * 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      bouncesLeft: this.level.maxBounces,
      bouncesMade: 0,
      killsThisShot: 0,
      trail: [{ x: sx, y: sy }],
      alive: true,
    };

    soundEngine.playAirRifleShot();
    this.shakeTimer = 0.08;
    this.spawnSparks(sx + Math.cos(angle) * 18, sy + Math.sin(angle) * 18, '#FACC15', 10);
    this.emitHud();
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 260;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 2 + Math.random() * 3,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  private raycastSegment(
    ox: number,
    oy: number,
    dx: number,
    dy: number,
    wall: LiveWall
  ): { t: number; nx: number; ny: number } | null {
    const vx = wall.x2 - wall.x1;
    const vy = wall.y2 - wall.y1;
    const denom = dx * vy - dy * vx;
    if (Math.abs(denom) < 1e-6) return null;
    const qpx = wall.x1 - ox;
    const qpy = wall.y1 - oy;
    const t = (qpx * vy - qpy * vx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 0.0001 && u >= -0.002 && u <= 1.002) {
      const len = Math.hypot(vx, vy) || 1;
      let nx = -vy / len;
      let ny = vx / len;
      if (dx * nx + dy * ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      return { t, nx, ny };
    }
    return null;
  }

  private computeLaserPreview(walls: LiveWall[]): Array<{ x: number; y: number }> {
    const sx = this.arena.x + this.level.shooter.x * this.arena.w;
    const sy = this.arena.y + this.level.shooter.y * this.arena.h;
    const pts: Array<{ x: number; y: number }> = [{ x: sx, y: sy }];
    let ox = sx;
    let oy = sy;
    let dx = Math.cos(this.aimAngle);
    let dy = Math.sin(this.aimAngle);

    const previewBounces = Math.min(4, this.level.maxBounces);
    for (let b = 0; b <= previewBounces; b++) {
      let bestT = Infinity;
      let bestNx = 0;
      let bestNy = 0;
      for (const wall of walls) {
        const hit = this.raycastSegment(ox, oy, dx, dy, wall);
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          bestNx = hit.nx;
          bestNy = hit.ny;
        }
      }
      if (!Number.isFinite(bestT)) break;
      const hx = ox + dx * bestT;
      const hy = oy + dy * bestT;
      pts.push({ x: hx, y: hy });
      const dot = dx * bestNx + dy * bestNy;
      dx = dx - 2 * dot * bestNx;
      dy = dy - 2 * dot * bestNy;
      ox = hx + bestNx * 0.5;
      oy = hy + bestNy * 0.5;
    }
    return pts;
  }

  private step(rawDt: number) {
    // Cinematic slow-motion when on final target or replaying!
    let timeScale = 1;
    if (this.pendingClearTimer > 0) {
      this.pendingClearTimer = Math.max(0, this.pendingClearTimer - rawDt);
      timeScale = 0.2;
      if (this.pendingClearTimer === 0) {
        if (this.bullet) this.bullet.alive = false;
        this.handleAllTargetsCleared();
      }
    } else if (this.phase === 'REPLAYING') {
      timeScale = this.slowMoTimer > 0 ? 0.24 : 0.58;
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      }
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      timeScale = 0.24;
    }
    const dt = rawDt * timeScale;
    this.time += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);
      if (this.bannerTimer === 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    }

    // Smooth camera zoom-in during slow-mo final kill!
    const targetZoom = this.slowMoTimer > 0 || this.pendingClearTimer > 0 ? 1.42 : 1;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, rawDt * 6.5);

    // Update patrolling targets
    for (const t of this.targets) {
      if (!t.alive) continue;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - rawDt * 5);
      if (t.patrolSpeed !== 0) {
        const osc = Math.sin(this.time * t.patrolSpeed);
        t.x = t.bx + t.patrolDx * osc;
        t.y = t.by + t.patrolDy * osc;
      }
    }

    // Substepped ricochet bullet physics (zero tunneling!)
    const walls = this.getLiveWalls(this.time);
    if (this.bullet && this.bullet.alive) {
      const b = this.bullet;
      const substeps = 5;
      const subDt = dt / substeps;
      const scale = Math.max(0.7, Math.min(1.15, this.arena.w / 780));

      for (let s = 0; s < substeps && b.alive; s++) {
        const moveX = b.vx * subDt;
        const moveY = b.vy * subDt;
        const segLen = Math.hypot(moveX, moveY);
        if (segLen < 1e-5) continue;
        const dx = moveX / segLen;
        const dy = moveY / segLen;

        // Check wall reflection
        let bestT = segLen;
        let hitWall: LiveWall | null = null;
        let bestNx = 0;
        let bestNy = 0;
        for (const w of walls) {
          const hit = this.raycastSegment(b.x, b.y, dx, dy, w);
          if (hit && hit.t <= bestT) {
            bestT = hit.t;
            hitWall = w;
            bestNx = hit.nx;
            bestNy = hit.ny;
          }
        }

        b.x += dx * bestT;
        b.y += dy * bestT;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 42) b.trail.shift();

        // Check target eliminations along bullet position
        for (const t of this.targets) {
          if (!t.alive) continue;
          const tx = this.arena.x + t.x * this.arena.w;
          const ty = this.arena.y + t.y * this.arena.h;
          const dist = Math.hypot(b.x - tx, b.y - ty);
          const hitR = (t.radius + 7) * scale;

          // Trigger dramatic slow-mo zoom right as bullet closes in on the FINAL target!
          const aliveCount = this.targets.filter((x) => x.alive).length;
          if (
            aliveCount === 1 &&
            b.bouncesMade >= 1 &&
            dist < hitR * 3.4 &&
            this.slowMoTimer <= 0 &&
            this.phase === 'PLAYING'
          ) {
            this.slowMoTimer = 0.72;
            this.camFocusX = tx;
            this.camFocusY = ty;
            this.emitHud();
          }

          if (dist <= hitR) {
            t.alive = false;
            b.killsThisShot += 1;
            this.lastShotKills = b.killsThisShot;
            this.lastShotBounces = b.bouncesMade;
            this.shakeTimer = 0.14;
            soundEngine.playPlasticSnap();
            this.spawnSparks(tx, ty, '#F43F5E', 22);
            this.spawnSparks(tx, ty, '#FACC15', 10);
            const label =
              b.bouncesMade >= 3
                ? `TRICK ×${b.bouncesMade}!`
                : b.bouncesMade >= 1
                  ? `RICOCHET ×${b.bouncesMade}`
                  : 'DIRECT HIT';
            this.texts.push({
              x: tx,
              y: ty - 14,
              text: label,
              color: b.bouncesMade >= 2 ? '#FACC15' : '#38BDF8',
              life: 1.0,
              maxLife: 1.0,
            });

            if (this.targets.every((x) => !x.alive)) {
              // Let the full slow-mo kill cam play out dramatically before showing Stage Clear!
              this.slowMoTimer = 2.2;
              this.pendingClearTimer = this.phase === 'REPLAYING' ? 1.7 : 2.2;
              this.camFocusX = tx;
              this.camFocusY = ty;
              this.bannerText =
                this.phase === 'REPLAYING'
                  ? 'FINAL KILL SLOW-MO!'
                  : `FINAL RICOCHET · ${b.bouncesMade} BOUNCES!`;
              this.bannerTimer = 2.1;
              this.emitHud();
              break;
            }
          }
        }

        if (hitWall && b.alive) {
          if (b.bouncesLeft <= 0) {
            b.alive = false;
            this.spawnSparks(b.x, b.y, '#94A3B8', 10);
            soundEngine.playWoodThud();
            this.handleBulletFinished();
          } else {
            b.bouncesLeft -= 1;
            b.bouncesMade += 1;
            this.lastShotBounces = b.bouncesMade;
            const dot = b.vx * bestNx + b.vy * bestNy;
            b.vx = b.vx - 2 * dot * bestNx;
            b.vy = b.vy - 2 * dot * bestNy;
            b.x += bestNx * 1.5;
            b.y += bestNy * 1.5;
            soundEngine.playTinDing();
            this.spawnSparks(
              b.x,
              b.y,
              hitWall.kind === 'prism' ? '#22D3EE' : '#FACC15',
              11
            );
          }
        }
      }
    }

    // Update sparks & texts
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx * rawDt;
      p.y += p.vy * rawDt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= rawDt;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.y -= 36 * rawDt;
      f.life -= rawDt;
      if (f.life <= 0) this.texts.splice(i, 1);
    }
  }

  private handleAllTargetsCleared() {
    if (this.phase === 'REPLAYING') {
      this.finishRecordingIfActive();
      this.phase = 'STAGE_CLEAR';
      this.emitHud();
      return;
    }
    const shotsUsed = this.level.maxShots - this.shotsLeft;
    this.isOneShotClear = shotsUsed === 1;
    this.earnedStars = shotsUsed === 1 ? 3 : shotsUsed === 2 ? 2 : 1;
    this.phase = 'STAGE_CLEAR';
    soundEngine.playWaveClear();
    this.onStageClear({
      levelId: this.level.id,
      stars: this.earnedStars,
      isOneShot: this.isOneShotClear,
    });
    this.emitHud();
  }

  private handleBulletFinished() {
    if (this.pendingClearTimer > 0) return;
    if (this.phase === 'REPLAYING') {
      this.finishRecordingIfActive();
      this.phase = 'STAGE_CLEAR';
      this.emitHud();
      return;
    }
    const remaining = this.targets.filter((t) => t.alive).length;
    if (remaining > 0 && this.shotsLeft <= 0) {
      this.phase = 'STAGE_FAILED';
    }
    this.emitHud();
  }

  private render() {
    const ctx = this.ctx;
    const pal = BIOME_PALETTES[this.level.biome];
    const { x, y, w, h } = this.arena;
    const scale = Math.max(0.7, Math.min(1.15, w / 780));

    // Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, pal.bgTop);
    bg.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    // Apply slow-mo zoom around dramatic kill focus
    if (this.camZoom > 1.005) {
      ctx.translate(this.width * 0.5, this.height * 0.5);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camFocusX, -this.camFocusY);
    }
    if (this.shakeTimer > 0) {
      const m = 4.5 * (this.shakeTimer / 0.14);
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    // Arena floor & tactical grid
    ctx.fillStyle = pal.arenaFill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.clip();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    const gridStep = 40 * scale;
    for (let gx = x; gx <= x + w; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }
    for (let gy = y; gy <= y + h; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Arena steel border
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.stroke();

    const walls = this.getLiveWalls(this.time);

    // Laser sight preview during aiming/playing
    if (this.phase === 'PLAYING' && !this.bullet?.alive) {
      const pts = this.computeLaserPreview(walls);
      if (pts.length > 1) {
        ctx.save();
        ctx.setLineDash([7, 6]);
        for (let i = 0; i < pts.length - 1; i++) {
          const alpha = Math.max(0.18, 0.85 - i * 0.16);
          ctx.strokeStyle =
            i === 0
              ? `rgba(244, 63, 94, ${alpha})`
              : `rgba(56, 189, 248, ${alpha})`;
          ctx.lineWidth = i === 0 ? 2.4 : 1.9;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();

          if (i > 0) {
            ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.beginPath();
            ctx.arc(pts[i].x, pts[i].y, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // Draw interior walls, prism mirrors, and moving gates
    for (const wall of walls) {
      if (wall.kind === 'border') continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle =
        wall.kind === 'prism'
          ? pal.prism
          : wall.kind === 'moving'
            ? '#FACC15'
            : pal.wall;
      ctx.lineWidth = wall.kind === 'prism' ? 8 * scale : 10 * scale;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw live sniper targets
    for (const t of this.targets) {
      if (!t.alive) continue;
      const tx = x + t.x * w;
      const ty = y + t.y * h;
      const r = t.radius * scale;

      // Outer pulsing lock-on ring
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, r + 5, 0, Math.PI * 2);
      ctx.stroke();

      // Target bullseye body
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(tx, ty, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(tx, ty, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(tx, ty, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw sniper turret at shooter anchor
    const sx = x + this.level.shooter.x * w;
    const sy = y + this.level.shooter.y * h;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.aimAngle);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long sniper barrel
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(6 * scale, -4 * scale, 22 * scale, 8 * scale, 3);
    ctx.fill();
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(24 * scale, -2 * scale, 5 * scale, 4 * scale);
    ctx.restore();

    // Draw active ricochet bullet + glowing ribbon trail
    if (this.bullet && this.bullet.trail.length > 1) {
      const b = this.bullet;
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4 * scale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < b.trail.length; i++) {
        const pt = b.trail[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      if (b.alive) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Sparks
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating trick-shot callouts
    for (const f of this.texts) {
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.5);
      ctx.font = `800 ${Math.round(14 * scale)}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Cinematic vignette during slow-mo kill cam
    if (this.slowMoTimer > 0) {
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.25,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.65
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(244, 63, 94, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private emitHud() {
    this.onHudUpdate({
      phase: this.phase,
      levelId: this.level.id,
      levelName: this.level.name,
      biome: this.level.biome,
      biomeLabel: this.level.biomeLabel,
      hint: this.level.hint,
      shotsLeft: this.shotsLeft,
      maxShots: this.level.maxShots,
      targetsRemaining: this.targets.filter((t) => t.alive).length,
      targetsTotal: this.targets.length,
      lastShotBounces: this.lastShotBounces,
      lastShotKills: this.lastShotKills,
      earnedStars: this.earnedStars,
      isOneShotClear: this.isOneShotClear,
      canReplay: Boolean(this.lastWinningShot),
      isRecordingClip: this.isRecordingClip,
      slowMoActive: this.slowMoTimer > 0 || this.pendingClearTimer > 0,
      hasNextLevel: this.level.id < RICOCHET_LEVELS.length,
      totalLevels: RICOCHET_LEVELS.length,
      bannerText: this.bannerText,
    });
  }

  private loop = (now: number) => {
    if (this.destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    if (this.phase !== 'PAUSED') {
      this.step(dt);
    }
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };
}
