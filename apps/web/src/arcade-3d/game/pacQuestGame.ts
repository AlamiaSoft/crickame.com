export type PacPhase = 'START' | 'PLAYING' | 'CHAPTER_CLEAR' | 'GAME_OVER';
export type Dir = 'NONE' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface PacQuestHud {
  phase: PacPhase;
  chapter: number;
  chapterName: string;
  chapterTwist: string;
  score: number;
  bestScore: number;
  lives: number;
  pelletsLeft: number;
  totalPellets: number;
  overdriveSec: number;
  turboSec: number;
  freezeSec: number;
  hasKey: boolean;
  needsKey: boolean;
  ghostCombo: number;
  statusNote: string;
  sfxOn: boolean;
}

interface ChapterBlueprint {
  name: string;
  twist: string;
  wallStroke: string;
  wallFill: string;
  pelletColor: string;
  grid: string[]; // 21 rows x 19 cols
}

type GhostMode = 'HOUSE' | 'ACTIVE' | 'FRIGHTENED' | 'EATEN';

interface Phantom {
  id: number;
  name: string;
  personality: 'BLITZ' | 'FLANK' | 'ORBIT' | 'DRIFT';
  color: string;
  accent: string;
  x: number;
  y: number;
  dir: Dir;
  mode: GhostMode;
  releaseTimer: number;
  homeCol: number;
  homeRow: number;
  scatterCol: number;
  scatterRow: number;
  lastTileKey: string;
}

interface BonusRelic {
  col: number;
  row: number;
  label: string;
  points: number;
  color: string;
  timer: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Callout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const COLS = 19;
const ROWS = 21;

const CHAPTERS: ChapterBlueprint[] = [
  {
    name: 'Neon Arcade Plaza',
    twist: 'Classic warp tunnels & 4 Overdrive Power Crystals',
    wallStroke: '#22d3ee',
    wallFill: '#0c1b33',
    pelletColor: '#fde68a',
    grid: [
      '###################',
      '#O.......#.......O#',
      '#.##.###.#.###.##.#',
      '#.................#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '####.### # ###.####',
      '   #.#       #.#   ',
      '####.# ##-## #.####',
      'T   .  #GGG#  .   T',
      '####.# ##### #.####',
      '   #.#       #.#   ',
      '####.# ##### #.####',
      '#........#........#',
      '#.##.###.#.###.##.#',
      '#O.#.....P.....#.O#',
      '##.#.#.#####.#.#.##',
      '#....#...#...#....#',
      '#.######.#.######.#',
      '#.................#',
      '###################',
    ],
  },
  {
    name: 'Prism Boost Vault',
    twist: 'Step on cyan Boost Pads for 2.4s Turbo Speed!',
    wallStroke: '#a855f7',
    wallFill: '#1a1036',
    pelletColor: '#67e8f9',
    grid: [
      '###################',
      '#O...B...#...B...O#',
      '#.###.##.#.##.###.#',
      '#.................#',
      '#.##.#.#####.#.##.#',
      '#..B.#...#...#.B..#',
      '####.### # ###.####',
      '   #.#       #.#   ',
      '####.# ##-## #.####',
      'T  B.  #GGG#  .B  T',
      '####.# ##### #.####',
      '   #.#       #.#   ',
      '####.# ##### #.####',
      '#........#........#',
      '#.###.##.#.##.###.#',
      '#O...B...P...B...O#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '#.###.##.#.##.###.#',
      '#.................#',
      '###################',
    ],
  },
  {
    name: 'Laser Gate Labyrinth',
    twist: 'Grab the Gold Key to unlock the Mega-Pellet Vault!',
    wallStroke: '#10b981',
    wallFill: '#0a2622',
    pelletColor: '#a7f3d0',
    grid: [
      '###################',
      '#O.......K.......O#',
      '#.##.#########.##.#',
      '#....#MMMMMMM#....#',
      '#.##.#D#####D#.##.#',
      '#....#...#...#....#',
      '####.### # ###.####',
      '   #.#       #.#   ',
      '####.# ##-## #.####',
      'T   .  #GGG#  .   T',
      '####.# ##### #.####',
      '   #.#       #.#   ',
      '####.# ##### #.####',
      '#........#........#',
      '#.##.###.#.###.##.#',
      '#O.#.....P.....#.O#',
      '##.#.#.#####.#.#.##',
      '#..B.#...#...#.B..#',
      '#.######.#.######.#',
      '#.................#',
      '###################',
    ],
  },
  {
    name: 'Cryo Reactor',
    twist: 'Dual warp tunnels & Cryo Shards that freeze Phantoms!',
    wallStroke: '#38bdf8',
    wallFill: '#0c233a',
    pelletColor: '#bae6fd',
    grid: [
      '###################',
      '#O...F...#...F...O#',
      '#.##.###.#.###.##.#',
      'T........B........T',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '####.### # ###.####',
      '   #.#       #.#   ',
      '####.# ##-## #.####',
      'T   .  #GGG#  .   T',
      '####.# ##### #.####',
      '   #.#       #.#   ',
      '####.# ##### #.####',
      '#........F........#',
      '#.##.###.#.###.##.#',
      '#O.#.....P.....#.O#',
      '##.#.#.#####.#.#.##',
      '#..B.#...#...#.B..#',
      '#.######.#.######.#',
      '#.................#',
      '###################',
    ],
  },
];

const DIR_VEC: Record<Dir, { dx: number; dy: number }> = {
  NONE: { dx: 0, dy: 0 },
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  NONE: 'NONE',
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

const ALL_DIRS: Dir[] = ['UP', 'LEFT', 'DOWN', 'RIGHT'];

export class PacQuestEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHud: (hud: PacQuestHud) => void;
  private rafId = 0;
  private lastTs = 0;

  private vw = 960;
  private vh = 680;
  private boardX = 200;
  private boardY = 70;
  private tile = 26;

  private phase: PacPhase = 'START';
  private chapter = 1;
  private blueprint: ChapterBlueprint = CHAPTERS[0];
  private grid: string[][] = [];
  private totalPellets = 0;
  private pelletsLeft = 0;
  private score = 0;
  private bestScore = 0;
  private lives = 3;
  private sfxOn = true;
  private audioCtx: AudioContext | null = null;
  private wakaToggle = false;

  // Player state (grid coordinates, center of tile (c,r) is (c+0.5, r+0.5))
  private px = 9.5;
  private py = 15.5;
  private pSpawnCol = 9;
  private pSpawnRow = 15;
  private pDir: Dir = 'LEFT';
  private pDesiredDir: Dir = 'LEFT';
  private mouthPhase = 0;
  private invulnTimer = 0;
  private hitStopTimer = 0;

  // Adventure powers
  private overdriveTimer = 0;
  private turboTimer = 0;
  private freezeTimer = 0;
  private hasKey = false;
  private needsKey = false;
  private ghostCombo = 0;
  private scatterTimer = 0;
  private relic: BonusRelic | null = null;
  private relicSpawnedHalf = false;

  private phantoms: Phantom[] = [];
  private sparks: Spark[] = [];
  private callouts: Callout[] = [];
  private statusNote = 'Eat all energy pellets · Grab corner crystals to chomp Phantoms!';

  // End-of-chapter / caught visual hold
  private pendingState: 'NONE' | 'RESPAWN' | 'CHAPTER_CLEAR' | 'GAME_OVER' = 'NONE';
  private pendingTimer = 0;
  private bannerText = '';
  private bannerSub = '';
  private hudThrottle = 0;

  // Touch swipe tracking
  private swipeStart: { id: number; x: number; y: number } | null = null;

  constructor(canvas: HTMLCanvasElement, onHud: (hud: PacQuestHud) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.onHud = onHud;

    try {
      const saved = Number(localStorage.getItem('gamepad_pac_quest_best') || '0');
      if (Number.isFinite(saved)) this.bestScore = saved;
    } catch {
      // ignore
    }

    this.loadChapter(1, true);
    this.handleResize();

    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerUp);

    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
  }

  public startGame(): void {
    this.unlockAudio();
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartGame(): void {
    this.unlockAudio();
    this.score = 0;
    this.lives = 3;
    this.loadChapter(1, true);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartChapter(): void {
    this.unlockAudio();
    if (this.lives <= 0) this.lives = 3;
    this.loadChapter(this.chapter, false);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public nextChapter(): void {
    this.unlockAudio();
    this.chapter += 1;
    this.loadChapter(this.chapter, false);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public selectChapter(ch: number): void {
    this.unlockAudio();
    this.chapter = Math.max(1, ch);
    this.lives = 3;
    this.loadChapter(this.chapter, false);
    if (this.phase !== 'START') this.phase = 'PLAYING';
    this.emitHud();
  }

  public setDirection(dir: Dir): void {
    if (dir === 'NONE') return;
    this.pDesiredDir = dir;
    if (this.phase === 'PLAYING') this.unlockAudio();
  }

  public toggleSfx(): void {
    this.sfxOn = !this.sfxOn;
    this.emitHud();
  }

  private unlockAudio(): void {
    if (!this.sfxOn) return;
    try {
      if (!this.audioCtx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx) this.audioCtx = new Ctx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
    } catch {
      // ignore
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08
  ): void {
    if (!this.sfxOn || !this.audioCtx) return;
    try {
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, endFreq), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // ignore
    }
  }

  private handleResize = (): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.vw * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.vh * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topSafe = 68;
    const bottomSafe = 24;
    const padX = 16;
    const availW = Math.max(260, this.vw - padX * 2);
    const availH = Math.max(280, this.vh - topSafe - bottomSafe);
    this.tile = Math.floor(Math.min(availW / COLS, availH / ROWS));
    this.tile = Math.max(13, Math.min(34, this.tile));
    const bw = this.tile * COLS;
    const bh = this.tile * ROWS;
    this.boardX = Math.round((this.vw - bw) / 2);
    this.boardY = Math.round(topSafe + (availH - bh) / 2);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'PLAYING') return;
    this.unlockAudio();
    this.swipeStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.swipeStart || this.swipeStart.id !== e.pointerId) return;
    const dx = e.clientX - this.swipeStart.x;
    const dy = e.clientY - this.swipeStart.y;
    if (Math.hypot(dx, dy) >= 20) {
      if (Math.abs(dx) > Math.abs(dy)) {
        this.pDesiredDir = dx > 0 ? 'RIGHT' : 'LEFT';
      } else {
        this.pDesiredDir = dy > 0 ? 'DOWN' : 'UP';
      }
      // Re-anchor so continuous fluid swiping turns smoothly without lifting finger!
      this.swipeStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.swipeStart && this.swipeStart.id === e.pointerId) {
      this.swipeStart = null;
    }
  };

  private loadChapter(chapter: number, resetScore: boolean): void {
    this.chapter = chapter;
    if (resetScore) this.score = 0;
    this.blueprint = CHAPTERS[(chapter - 1) % CHAPTERS.length];
    this.grid = this.blueprint.grid.map((row) => row.split(''));

    this.totalPellets = 0;
    this.hasKey = false;
    this.needsKey = false;
    this.overdriveTimer = 0;
    this.turboTimer = 0;
    this.freezeTimer = 0;
    this.ghostCombo = 0;
    this.scatterTimer = 0;
    this.relic = null;
    this.relicSpawnedHalf = false;
    this.sparks = [];
    this.callouts = [];
    this.pendingState = 'NONE';
    this.pendingTimer = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.statusNote = this.blueprint.twist;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = this.grid[r][c];
        if (ch === '.' || ch === 'O' || ch === 'M') {
          this.totalPellets += 1;
        } else if (ch === 'K') {
          this.needsKey = true;
        } else if (ch === 'P') {
          this.pSpawnCol = c;
          this.pSpawnRow = r;
          this.grid[r][c] = ' ';
        }
      }
    }
    this.pelletsLeft = this.totalPellets;
    this.resetPositions();
  }

  private resetPositions(): void {
    this.px = this.pSpawnCol + 0.5;
    this.py = this.pSpawnRow + 0.5;
    this.pDir = 'LEFT';
    this.pDesiredDir = 'LEFT';
    this.invulnTimer = 1.6;
    this.overdriveTimer = 0;
    this.turboTimer = 0;
    this.freezeTimer = 0;

    this.phantoms = [
      {
        id: 0,
        name: 'BLITZ',
        personality: 'BLITZ',
        color: '#f43f5e',
        accent: '#fda4af',
        x: 9.5,
        y: 7.5,
        dir: 'LEFT',
        mode: 'ACTIVE',
        releaseTimer: 0,
        homeCol: 9,
        homeRow: 9,
        scatterCol: 17,
        scatterRow: 1,
        lastTileKey: '',
      },
      {
        id: 1,
        name: 'FLANK',
        personality: 'FLANK',
        color: '#06b6d4',
        accent: '#a5f3fc',
        x: 8.5,
        y: 9.5,
        dir: 'UP',
        mode: 'HOUSE',
        releaseTimer: 2.2,
        homeCol: 8,
        homeRow: 9,
        scatterCol: 1,
        scatterRow: 1,
        lastTileKey: '',
      },
      {
        id: 2,
        name: 'ORBIT',
        personality: 'ORBIT',
        color: '#a855f7',
        accent: '#e9d5ff',
        x: 9.5,
        y: 9.5,
        dir: 'UP',
        mode: 'HOUSE',
        releaseTimer: 4.8,
        homeCol: 9,
        homeRow: 9,
        scatterCol: 17,
        scatterRow: 19,
        lastTileKey: '',
      },
      {
        id: 3,
        name: 'DRIFT',
        personality: 'DRIFT',
        color: '#f59e0b',
        accent: '#fde68a',
        x: 10.5,
        y: 9.5,
        dir: 'UP',
        mode: 'HOUSE',
        releaseTimer: 7.5,
        homeCol: 10,
        homeRow: 9,
        scatterCol: 1,
        scatterRow: 19,
        lastTileKey: '',
      },
    ];
  }

  private isWalkableForPlayer(col: number, row: number): boolean {
    if (row < 0 || row >= ROWS) return false;
    // Allow warp tunnel exit on tunnel rows
    if (col < 0 || col >= COLS) {
      return this.grid[row][0] === 'T' || this.grid[row][COLS - 1] === 'T';
    }
    const ch = this.grid[row][col];
    if (ch === '#' || ch === '-' || ch === 'G') return false;
    if (ch === 'D' && !this.hasKey) return false;
    return true;
  }

  private isWalkableForGhost(col: number, row: number, allowDoor: boolean): boolean {
    if (row < 0 || row >= ROWS) return false;
    if (col < 0 || col >= COLS) {
      return this.grid[row][0] === 'T' || this.grid[row][COLS - 1] === 'T';
    }
    const ch = this.grid[row][col];
    if (ch === '#') return false;
    if (ch === 'D' && !this.hasKey) return false;
    if (ch === '-' && !allowDoor) return false;
    return true;
  }

  private addScore(pts: number): void {
    this.score += pts;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem('gamepad_pac_quest_best', String(this.bestScore));
      } catch {
        // ignore
      }
    }
  }

  private tileToScreen(gx: number, gy: number): { sx: number; sy: number } {
    return {
      sx: this.boardX + gx * this.tile,
      sy: this.boardY + gy * this.tile,
    };
  }

  private addCallout(gx: number, gy: number, text: string, color: string): void {
    const { sx, sy } = this.tileToScreen(gx, gy);
    this.callouts.push({ x: sx, y: sy, text, color, life: 1.0, maxLife: 1.0 });
  }

  private spawnSparks(gx: number, gy: number, color: string, count = 10): void {
    const { sx, sy } = this.tileToScreen(gx, gy);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const sp = 55 + Math.random() * 140;
      this.sparks.push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.2 + Math.random() * 2.5,
        color,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
      });
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.033, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.25, dt);
      s.vy *= Math.pow(0.25, dt);
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y -= 28 * dt;
      c.life -= dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    if (this.phase !== 'PLAYING') return;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      return;
    }

    if (this.pendingState !== 'NONE') {
      this.pendingTimer -= dt;
      if (this.pendingTimer <= 0) {
        const next = this.pendingState;
        this.pendingState = 'NONE';
        this.bannerText = '';
        this.bannerSub = '';
        if (next === 'RESPAWN') {
          this.resetPositions();
        } else if (next === 'CHAPTER_CLEAR') {
          this.phase = 'CHAPTER_CLEAR';
        } else if (next === 'GAME_OVER') {
          this.phase = 'GAME_OVER';
        }
        this.emitHud();
      }
      return;
    }

    // Adventure timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      if (this.overdriveTimer <= 0) {
        this.ghostCombo = 0;
        for (const g of this.phantoms) {
          if (g.mode === 'FRIGHTENED') g.mode = 'ACTIVE';
        }
      }
    }

    this.scatterTimer = (this.scatterTimer + dt) % 21;

    // Bonus Cyber Relic spawns once half the maze is eaten
    if (!this.relicSpawnedHalf && this.pelletsLeft <= Math.floor(this.totalPellets * 0.55)) {
      this.relicSpawnedHalf = true;
      const relics = [
        { label: 'CYBER CHERRY', points: 300, color: '#fb7185' },
        { label: 'PRISM GEM', points: 500, color: '#38bdf8' },
        { label: 'NOVA CROWN', points: 750, color: '#fbbf24' },
        { label: 'CRYO CORE', points: 1000, color: '#a78bfa' },
      ];
      const pick = relics[(this.chapter - 1) % relics.length];
      this.relic = {
        col: 9,
        row: 11,
        label: pick.label,
        points: pick.points,
        color: pick.color,
        timer: 12,
      };
      this.addCallout(9.5, 11.5, `${pick.label} SPAWNED!`, pick.color);
    }
    if (this.relic) {
      this.relic.timer -= dt;
      if (this.relic.timer <= 0) this.relic = null;
    }

    this.updatePlayer(dt);
    this.updatePhantoms(dt);
    this.checkCollisions();

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number): void {
    const baseSpeed = 5.4 + Math.min(1.4, (this.chapter - 1) * 0.22);
    const speed = baseSpeed * (this.turboTimer > 0 ? 1.42 : 1.0);
    this.mouthPhase += dt * (this.turboTimer > 0 ? 18 : 13);

    // Instant 180-degree reversal along corridors
    if (this.pDesiredDir !== 'NONE' && this.pDesiredDir === OPPOSITE[this.pDir]) {
      this.pDir = this.pDesiredDir;
    }

    const col = Math.floor(this.px);
    const row = Math.floor(this.py);
    const cx = col + 0.5;
    const cy = row + 0.5;
    const distCenter = Math.hypot(this.px - cx, this.py - cy);

    // Corner-buffered turning near tile center
    if (this.pDesiredDir !== 'NONE' && this.pDesiredDir !== this.pDir && distCenter <= 0.24) {
      const dv = DIR_VEC[this.pDesiredDir];
      if (this.isWalkableForPlayer(col + dv.dx, row + dv.dy)) {
        this.px = cx;
        this.py = cy;
        this.pDir = this.pDesiredDir;
      }
    }

    const vec = DIR_VEC[this.pDir];
    if (vec.dx !== 0 || vec.dy !== 0) {
      const nextX = this.px + vec.dx * speed * dt;
      const nextY = this.py + vec.dy * speed * dt;
      const aheadCol = col + vec.dx;
      const aheadRow = row + vec.dy;

      // Check if trying to move past current tile center into a blocked tile
      const crossingCenter =
        (vec.dx > 0 && nextX > cx) ||
        (vec.dx < 0 && nextX < cx) ||
        (vec.dy > 0 && nextY > cy) ||
        (vec.dy < 0 && nextY < cy);

      if (crossingCenter && !this.isWalkableForPlayer(aheadCol, aheadRow)) {
        this.px = cx;
        this.py = cy;
      } else {
        this.px = nextX;
        this.py = nextY;
        // Gently keep centered on perpendicular axis
        if (vec.dx !== 0) this.py += (cy - this.py) * Math.min(1, dt * 18);
        if (vec.dy !== 0) this.px += (cx - this.px) * Math.min(1, dt * 18);
      }
    }

    // Horizontal warp tunnel wrap
    if (this.px < 0.1) {
      this.px = COLS - 0.2;
      this.playTone(300, 620, 0.1, 'sine', 0.08);
    } else if (this.px > COLS - 0.1) {
      this.px = 0.2;
      this.playTone(300, 620, 0.1, 'sine', 0.08);
    }

    // Interact with current tile items
    const curCol = Math.max(0, Math.min(COLS - 1, Math.floor(this.px)));
    const curRow = Math.max(0, Math.min(ROWS - 1, Math.floor(this.py)));
    const cell = this.grid[curRow][curCol];

    if (cell === '.' || cell === 'M') {
      this.grid[curRow][curCol] = ' ';
      this.pelletsLeft -= 1;
      const pts = cell === 'M' ? 40 : 10;
      this.addScore(pts);
      this.wakaToggle = !this.wakaToggle;
      this.playTone(this.wakaToggle ? 310 : 420, this.wakaToggle ? 420 : 310, 0.055, 'triangle', 0.055);
      if (cell === 'M') {
        this.spawnSparks(curCol + 0.5, curRow + 0.5, '#fbbf24', 6);
      }
    } else if (cell === 'O') {
      this.grid[curRow][curCol] = ' ';
      this.pelletsLeft -= 1;
      this.addScore(50);
      this.overdriveTimer = Math.max(4.5, 7.6 - (this.chapter - 1) * 0.45);
      this.ghostCombo = 0;
      for (const g of this.phantoms) {
        if (g.mode === 'ACTIVE') {
          g.mode = 'FRIGHTENED';
          g.dir = OPPOSITE[g.dir] !== 'NONE' ? OPPOSITE[g.dir] : g.dir;
          g.lastTileKey = '';
        }
      }
      this.addCallout(curCol + 0.5, curRow + 0.5, 'OVERDRIVE CHOMP!', '#22d3ee');
      this.spawnSparks(curCol + 0.5, curRow + 0.5, '#22d3ee', 14);
      this.playTone(360, 880, 0.22, 'sine', 0.12);
      this.emitHud();
    } else if (cell === 'B') {
      this.grid[curRow][curCol] = ' ';
      this.turboTimer = 2.4;
      this.addScore(60);
      this.addCallout(curCol + 0.5, curRow + 0.5, 'TURBO BOOST!', '#38bdf8');
      this.spawnSparks(curCol + 0.5, curRow + 0.5, '#38bdf8', 10);
      this.playTone(460, 920, 0.16, 'triangle', 0.1);
      this.emitHud();
    } else if (cell === 'F') {
      this.grid[curRow][curCol] = ' ';
      this.freezeTimer = 4.6;
      this.addScore(80);
      this.addCallout(curCol + 0.5, curRow + 0.5, 'CRYO FREEZE!', '#bae6fd');
      this.spawnSparks(curCol + 0.5, curRow + 0.5, '#bae6fd', 12);
      this.playTone(720, 320, 0.2, 'sine', 0.11);
      this.emitHud();
    } else if (cell === 'K') {
      this.grid[curRow][curCol] = ' ';
      this.hasKey = true;
      this.addScore(150);
      this.addCallout(curCol + 0.5, curRow + 0.5, 'VAULT GATES OPEN!', '#34d399');
      this.spawnSparks(curCol + 0.5, curRow + 0.5, '#fbbf24', 14);
      this.playTone(520, 1040, 0.24, 'triangle', 0.12);
      this.emitHud();
    }

    // Collect bonus relic
    if (this.relic && Math.hypot(this.px - (this.relic.col + 0.5), this.py - (this.relic.row + 0.5)) < 0.65) {
      this.addScore(this.relic.points);
      this.addCallout(this.relic.col + 0.5, this.relic.row + 0.5, `+${this.relic.points} ${this.relic.label}!`, this.relic.color);
      this.spawnSparks(this.relic.col + 0.5, this.relic.row + 0.5, this.relic.color, 14);
      this.playTone(580, 1120, 0.22, 'sine', 0.12);
      this.relic = null;
      this.emitHud();
    }

    // Chapter cleared!
    if (this.pelletsLeft <= 0) {
      const bonus = 400 + this.chapter * 150;
      this.addScore(bonus);
      this.pendingState = 'CHAPTER_CLEAR';
      this.pendingTimer = 1.05;
      this.bannerText = `CHAPTER ${this.chapter} CLEARED!`;
      this.bannerSub = `${this.blueprint.name} completed · +${bonus} bonus`;
      this.statusNote = `Cleared ${this.blueprint.name}! Next adventure chapter unlocked.`;
      this.playTone(523, 1046, 0.34, 'triangle', 0.14);
      this.emitHud();
    }
  }

  private updatePhantoms(dt: number): void {
    const isScatter = this.scatterTimer < 5.0;
    const baseSpeed = 4.35 + Math.min(1.4, (this.chapter - 1) * 0.24);
    const blitz = this.phantoms[0];

    for (const g of this.phantoms) {
      if (g.mode === 'HOUSE') {
        g.releaseTimer -= dt;
        // Bob gently inside house until release
        if (g.releaseTimer <= 0) {
          // Move smoothly to door x = 9.5 then up to row 7.5
          if (Math.abs(g.x - 9.5) > 0.08) {
            g.x += Math.sign(9.5 - g.x) * 3.5 * dt;
          } else {
            g.x = 9.5;
            g.y -= 3.5 * dt;
            if (g.y <= 7.5) {
              g.y = 7.5;
              g.mode = this.overdriveTimer > 0 ? 'FRIGHTENED' : 'ACTIVE';
              g.dir = g.id % 2 === 0 ? 'LEFT' : 'RIGHT';
              g.lastTileKey = '';
            }
          }
        }
        continue;
      }

      let spd = baseSpeed;
      if (g.mode === 'EATEN') spd = baseSpeed * 1.9;
      else if (g.mode === 'FRIGHTENED') spd = baseSpeed * 0.58;
      if (this.freezeTimer > 0 && g.mode !== 'EATEN') spd *= 0.52;

      const col = Math.floor(g.x);
      const row = Math.floor(g.y);
      const cx = col + 0.5;
      const cy = row + 0.5;
      const tileKey = `${col},${row}`;

      // When eaten eyes reach Ghost House entrance, respawn cleanly
      if (g.mode === 'EATEN' && Math.hypot(g.x - 9.5, g.y - 7.5) < 0.35) {
        g.x = 9.5;
        g.y = 9.5;
        g.mode = 'HOUSE';
        g.releaseTimer = 1.6;
        g.lastTileKey = '';
        continue;
      }

      // Decide turn once per tile center
      if (g.lastTileKey !== tileKey && Math.hypot(g.x - cx, g.y - cy) <= 0.18) {
        g.x = cx;
        g.y = cy;
        g.lastTileKey = tileKey;

        const candidates: Dir[] = [];
        const allowDoor = g.mode === 'EATEN';
        for (const d of ALL_DIRS) {
          if (d === OPPOSITE[g.dir]) continue;
          const v = DIR_VEC[d];
          if (this.isWalkableForGhost(col + v.dx, row + v.dy, allowDoor)) {
            candidates.push(d);
          }
        }
        if (candidates.length === 0) {
          candidates.push(OPPOSITE[g.dir] !== 'NONE' ? OPPOSITE[g.dir] : 'LEFT');
        }

        if (g.mode === 'FRIGHTENED') {
          g.dir = candidates[Math.floor(Math.random() * candidates.length)];
        } else {
          const target = this.getGhostTarget(g, isScatter, blitz);
          let bestDir = candidates[0];
          let bestDist = Infinity;
          for (const d of candidates) {
            const v = DIR_VEC[d];
            const dist = Math.hypot(col + v.dx - target.col, row + v.dy - target.row);
            if (dist < bestDist) {
              bestDist = dist;
              bestDir = d;
            }
          }
          g.dir = bestDir;
        }
      }

      const v = DIR_VEC[g.dir];
      const nx = g.x + v.dx * spd * dt;
      const ny = g.y + v.dy * spd * dt;

      if (!this.isWalkableForGhost(col + v.dx, row + v.dy, g.mode === 'EATEN')) {
        const blocking =
          (v.dx > 0 && nx > cx) ||
          (v.dx < 0 && nx < cx) ||
          (v.dy > 0 && ny > cy) ||
          (v.dy < 0 && ny < cy);
        if (blocking) {
          g.x = cx;
          g.y = cy;
          g.lastTileKey = '';
        } else {
          g.x = nx;
          g.y = ny;
        }
      } else {
        g.x = nx;
        g.y = ny;
      }

      // Warp wrap
      if (g.x < 0.1) g.x = COLS - 0.2;
      else if (g.x > COLS - 0.1) g.x = 0.2;
    }
  }

  private getGhostTarget(
    g: Phantom,
    isScatter: boolean,
    blitz: Phantom
  ): { col: number; row: number } {
    if (g.mode === 'EATEN') return { col: 9, row: 7 };
    if (isScatter) return { col: g.scatterCol, row: g.scatterRow };

    const pCol = Math.floor(this.px);
    const pRow = Math.floor(this.py);
    const pv = DIR_VEC[this.pDir];

    if (g.personality === 'BLITZ') {
      return { col: pCol, row: pRow };
    }
    if (g.personality === 'FLANK') {
      return { col: pCol + pv.dx * 4, row: pRow + pv.dy * 4 };
    }
    if (g.personality === 'ORBIT') {
      const aheadCol = pCol + pv.dx * 2;
      const aheadRow = pRow + pv.dy * 2;
      return {
        col: aheadCol + (aheadCol - Math.floor(blitz.x)),
        row: aheadRow + (aheadRow - Math.floor(blitz.y)),
      };
    }
    // DRIFT: chases until close, then peels back to scatter corner
    const dist = Math.hypot(g.x - this.px, g.y - this.py);
    return dist > 6 ? { col: pCol, row: pRow } : { col: g.scatterCol, row: g.scatterRow };
  }

  private checkCollisions(): void {
    for (const g of this.phantoms) {
      if (g.mode === 'HOUSE' || g.mode === 'EATEN') continue;
      const dist = Math.hypot(g.x - this.px, g.y - this.py);
      if (dist < 0.68) {
        if (g.mode === 'FRIGHTENED') {
          g.mode = 'EATEN';
          g.lastTileKey = '';
          this.ghostCombo = Math.min(4, this.ghostCombo + 1);
          const pts = 200 * Math.pow(2, this.ghostCombo - 1);
          this.addScore(pts);
          this.hitStopTimer = 0.08;
          this.addCallout(g.x, g.y, `CHOMPED! +${pts}`, '#fbbf24');
          this.spawnSparks(g.x, g.y, '#67e8f9', 14);
          this.playTone(420 + this.ghostCombo * 120, 960, 0.16, 'square', 0.1);
          this.emitHud();
        } else if (this.invulnTimer <= 0) {
          this.lives -= 1;
          this.spawnSparks(this.px, this.py, '#fb7185', 18);
          this.playTone(300, 75, 0.34, 'sawtooth', 0.12);

          if (this.lives <= 0) {
            this.pendingState = 'GAME_OVER';
            this.pendingTimer = 1.05;
            this.bannerText = 'GAME OVER';
            this.bannerSub = `Caught by ${g.name} on Chapter ${this.chapter}`;
            this.statusNote = `Caught by ${g.name} with ${this.pelletsLeft} pellets left in ${this.blueprint.name}.`;
          } else {
            this.pendingState = 'RESPAWN';
            this.pendingTimer = 0.9;
            this.bannerText = `CAUGHT BY ${g.name}!`;
            this.bannerSub = `${this.lives} ${this.lives === 1 ? 'life' : 'lives'} remaining — respawning`;
            this.statusNote = `${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left · Watch for corner ambushes!`;
          }
          this.emitHud();
          return;
        }
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#070910';
    ctx.fillRect(0, 0, this.vw, this.vh);

    const t = this.tile;
    const bw = COLS * t;
    const bh = ROWS * t;

    // Subtle arcade cabinet frame around the maze
    ctx.fillStyle = '#090d18';
    ctx.beginPath();
    ctx.roundRect(this.boardX - 8, this.boardY - 8, bw + 16, bh + 16, 16);
    ctx.fill();
    ctx.strokeStyle = this.overdriveTimer > 0 ? 'rgba(34, 211, 238, 0.65)' : 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const now = performance.now() * 0.005;

    // 1. Draw maze walls, doors, warp portals, pellets, and adventure items
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = this.grid[r][c];
        const x = this.boardX + c * t;
        const y = this.boardY + r * t;
        const cx = x + t * 0.5;
        const cy = y + t * 0.5;

        if (ch === '#') {
          ctx.fillStyle = this.blueprint.wallFill;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, y + 1.5, t - 3, t - 3, Math.max(3, t * 0.22));
          ctx.fill();
          ctx.strokeStyle = this.blueprint.wallStroke;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (ch === '-') {
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 2, cy);
          ctx.lineTo(x + t - 2, cy);
          ctx.stroke();
        } else if (ch === 'D' && !this.hasKey) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x + 2, cy);
          ctx.lineTo(x + t - 2, cy);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (ch === 'T') {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === '.') {
          ctx.fillStyle = this.blueprint.pelletColor;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, t * 0.13), 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'M') {
          ctx.fillStyle = '#fbbf24';
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(Math.PI / 4);
          const s = t * 0.24;
          ctx.fillRect(-s, -s, s * 2, s * 2);
          ctx.restore();
        } else if (ch === 'O') {
          const pulse = 1 + Math.sin(now * 1.4) * 0.16;
          ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.42 * pulse, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.28 * pulse, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'B') {
          // Cyan Speed Boost Pad chevron
          ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
          ctx.beginPath();
          ctx.roundRect(x + 3, y + 3, t - 6, t - 6, 4);
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - t * 0.18, cy - t * 0.16);
          ctx.lineTo(cx + t * 0.14, cy);
          ctx.lineTo(cx - t * 0.18, cy + t * 0.16);
          ctx.stroke();
        } else if (ch === 'F') {
          // Cryo Freeze Shard
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.moveTo(cx, cy - t * 0.34);
          ctx.lineTo(cx + t * 0.24, cy);
          ctx.lineTo(cx, cy + t * 0.34);
          ctx.lineTo(cx - t * 0.24, cy);
          ctx.closePath();
          ctx.fill();
        } else if (ch === 'K') {
          // Golden Key Relic
          const bob = Math.sin(now) * 2;
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx - t * 0.12, cy + bob, t * 0.16, 0, Math.PI * 2);
          ctx.moveTo(cx + t * 0.04, cy + bob);
          ctx.lineTo(cx + t * 0.3, cy + bob);
          ctx.moveTo(cx + t * 0.22, cy + bob);
          ctx.lineTo(cx + t * 0.22, cy + bob + t * 0.14);
          ctx.stroke();
        }
      }
    }

    // 2. Bonus Cyber Relic
    if (this.relic) {
      const { sx, sy } = this.tileToScreen(this.relic.col + 0.5, this.relic.row + 0.5);
      const bob = Math.sin(now * 1.6) * 2.5;
      ctx.save();
      ctx.fillStyle = this.relic.color;
      ctx.beginPath();
      ctx.arc(sx, sy + bob, t * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw Golden Neon Chomper Hero
    this.drawPlayer(ctx);

    // 4. Draw 4 Neon Phantoms
    for (const g of this.phantoms) {
      this.drawPhantom(ctx, g, now);
    }

    // 5. Sparks & Floating Callouts
    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0.5, s.r), 0, Math.PI * 2);
      ctx.fill();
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

    // 6. On-canvas dramatic status banner during respawn / chapter clear / game over hold
    if (this.pendingState !== 'NONE' && this.bannerText) {
      ctx.save();
      const cx = this.boardX + bw * 0.5;
      const cy = this.boardY + bh * 0.5;
      ctx.fillStyle = 'rgba(7, 9, 16, 0.88)';
      ctx.beginPath();
      ctx.roundRect(cx - 165, cy - 38, 330, 76, 16);
      ctx.fill();
      ctx.strokeStyle =
        this.pendingState === 'CHAPTER_CLEAR'
          ? '#34d399'
          : this.pendingState === 'RESPAWN'
            ? '#fbbf24'
            : '#fb7185';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle =
        this.pendingState === 'CHAPTER_CLEAR'
          ? '#6ee7b7'
          : this.pendingState === 'RESPAWN'
            ? '#fde68a'
            : '#fda4af';
      ctx.font = '900 20px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, cx, cy - 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
      ctx.fillText(this.bannerSub, cx, cy + 19);
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const { sx, sy } = this.tileToScreen(this.px, this.py);
    const r = this.tile * 0.43;

    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 12) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    } else {
      ctx.save();
    }

    // Glow aura when Turbo or Overdrive is active
    if (this.turboTimer > 0 || this.overdriveTimer > 0) {
      ctx.fillStyle = this.turboTimer > 0 ? 'rgba(56, 189, 248, 0.3)' : 'rgba(251, 191, 36, 0.28)';
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

    let angle = 0;
    if (this.pDir === 'LEFT') angle = Math.PI;
    else if (this.pDir === 'UP') angle = -Math.PI / 2;
    else if (this.pDir === 'DOWN') angle = Math.PI / 2;

    const mouth = 0.14 + Math.abs(Math.sin(this.mouthPhase)) * 0.42;

    ctx.translate(sx, sy);
    ctx.rotate(angle);
    ctx.fillStyle = this.turboTimer > 0 ? '#38bdf8' : '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, mouth, Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp eye
    ctx.fillStyle = '#070910';
    ctx.beginPath();
    ctx.arc(r * 0.14, -r * 0.46, Math.max(1.5, r * 0.15), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPhantom(ctx: CanvasRenderingContext2D, g: Phantom, now: number): void {
    const { sx, sy } = this.tileToScreen(g.x, g.y);
    const r = this.tile * 0.43;

    ctx.save();
    ctx.translate(sx, sy);

    if (g.mode !== 'EATEN') {
      const flashingEnd =
        g.mode === 'FRIGHTENED' && this.overdriveTimer < 2.0 && Math.floor(this.overdriveTimer * 8) % 2 === 0;
      const bodyColor =
        g.mode === 'FRIGHTENED'
          ? flashingEnd
            ? '#e2e8f0'
            : '#2563eb'
          : this.freezeTimer > 0
            ? '#7dd3fc'
            : g.color;

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r, Math.PI, 0);
      ctx.lineTo(r, r * 0.85);
      // Wavy neon skirt
      const wave = Math.sin(now * 2 + g.id) * 1.5;
      ctx.lineTo(r * 0.5, r * 0.58 + wave);
      ctx.lineTo(0, r * 0.85 - wave);
      ctx.lineTo(-r * 0.5, r * 0.58 + wave);
      ctx.lineTo(-r, r * 0.85);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = g.mode === 'FRIGHTENED' ? '#93c5fd' : g.accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Expressive eyes looking in movement direction
    const v = DIR_VEC[g.dir];
    const ex = v.dx * r * 0.14;
    const ey = v.dy * r * 0.14;
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(side * r * 0.34, -r * 0.14, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = g.mode === 'FRIGHTENED' ? '#f43f5e' : '#070910';
      ctx.beginPath();
      ctx.arc(side * r * 0.34 + ex, -r * 0.14 + ey, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private emitHud(): void {
    this.onHud({
      phase: this.phase,
      chapter: this.chapter,
      chapterName: this.blueprint.name,
      chapterTwist: this.blueprint.twist,
      score: this.score,
      bestScore: this.bestScore,
      lives: this.lives,
      pelletsLeft: this.pelletsLeft,
      totalPellets: this.totalPellets,
      overdriveSec: this.overdriveTimer,
      turboSec: this.turboTimer,
      freezeSec: this.freezeTimer,
      hasKey: this.hasKey,
      needsKey: this.needsKey,
      ghostCombo: this.ghostCombo,
      statusNote: this.statusNote,
      sfxOn: this.sfxOn,
    });
  }
}
