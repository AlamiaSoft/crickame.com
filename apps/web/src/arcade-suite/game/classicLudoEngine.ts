import { soundEngine } from './audio';
import { ClassicLudoUgcData } from './arcadeUgc';
import { getDailyNumber, getTodayUTCDateString, hashString, mulberry32 } from './prng';
import { ClassicLudoFormat, DuelChallenge, GameMode, GameState, Particle, RunStats, Shockwave } from './types';

export type SeatIndex = 0 | 1 | 2 | 3; // 0=Red (BL), 1=Green (TL), 2=Yellow (TR), 3=Blue (BR)

export interface ClassicLudoMatchConfig {
  format: ClassicLudoFormat;
  seatControllers: Record<SeatIndex, 'human' | 'bot'>;
}

export interface ClassicLudoHudSnapshot {
  score: number;
  format: ClassicLudoFormat;
  activeSeat: SeatIndex;
  activeSeatLabel: string;
  activeSeatColor: string;
  isHumanTurn: boolean;
  diceValue: number | null;
  phase: 'ROLL' | 'SELECT_PAWN' | 'MOVING' | 'BOT_THINK';
  homeCounts: [number, number, number, number];
  captures: number;
  turns: number;
  loadedSixReady: boolean;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface ClassicLudoCallbacks {
  onHudUpdate: (hud: ClassicLudoHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

interface Token {
  id: number;
  seat: SeatIndex;
  slot: 0 | 1 | 2 | 3;
  /** -1 = yard, 0..50 = outer 52-tile loop from seat start, 51..55 = home stretch, 56 = finished home */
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

const BOARD_X = 24;
const BOARD_Y = 92;
const BOARD_SIZE = 372;
const CELL = BOARD_SIZE / 15; // 24.8px per cell

const ROLL_DECK_X = 56;
const ROLL_DECK_Y = 486;
const ROLL_DECK_W = 308;
const ROLL_DECK_H = 66;

const SEAT_META: Record<
  SeatIndex,
  {
    name: string;
    color: string;
    yardColor: string;
    light: string;
    dark: string;
    sheen: string;
    labelInk: string;
    startIdx: number;
  }
> = {
  0: {
    name: 'Red',
    color: '#D9383A',
    yardColor: '#C92E32',
    light: '#FDE8E8',
    dark: '#7F1D1D',
    sheen: '#F87171',
    labelInk: '#FFFFFF',
    startIdx: 0,
  },
  1: {
    name: 'Green',
    color: '#168A53',
    yardColor: '#137A49',
    light: '#DCFCE7',
    dark: '#064E3B',
    sheen: '#4ADE80',
    labelInk: '#FFFFFF',
    startIdx: 13,
  },
  2: {
    name: 'Yellow',
    color: '#EAB308',
    yardColor: '#DDA408',
    light: '#FEF9C3',
    dark: '#854D0E',
    sheen: '#FDE047',
    labelInk: '#422006',
    startIdx: 26,
  },
  3: {
    name: 'Blue',
    color: '#2563EB',
    yardColor: '#1E54D4',
    light: '#DBEAFE',
    dark: '#1E3A8A',
    sheen: '#60A5FA',
    labelInk: '#FFFFFF',
    startIdx: 39,
  },
};

// Classic 52-cell clockwise outer track on 15x15 Ludo grid (col 0..14, row 0..14)
const OUTER_TRACK: Array<{ col: number; row: number }> = [
  // 0..4: Bottom arm left col up (Red starts at 0 = (6,13))
  { col: 6, row: 13 },
  { col: 6, row: 12 },
  { col: 6, row: 11 },
  { col: 6, row: 10 },
  { col: 6, row: 9 },
  // 5..10: Left arm bottom row left
  { col: 5, row: 8 },
  { col: 4, row: 8 },
  { col: 3, row: 8 },
  { col: 2, row: 8 },
  { col: 1, row: 8 },
  { col: 0, row: 8 },
  // 11: Left middle entry
  { col: 0, row: 7 },
  // 12..17: Left arm top row right (Green starts at 13 = (1,6))
  { col: 0, row: 6 },
  { col: 1, row: 6 },
  { col: 2, row: 6 },
  { col: 3, row: 6 },
  { col: 4, row: 6 },
  { col: 5, row: 6 },
  // 18..23: Top arm left col up
  { col: 6, row: 5 },
  { col: 6, row: 4 },
  { col: 6, row: 3 },
  { col: 6, row: 2 },
  { col: 6, row: 1 },
  { col: 6, row: 0 },
  // 24: Top middle entry
  { col: 7, row: 0 },
  // 25..30: Top arm right col down (Yellow starts at 26 = (8,1))
  { col: 8, row: 0 },
  { col: 8, row: 1 },
  { col: 8, row: 2 },
  { col: 8, row: 3 },
  { col: 8, row: 4 },
  { col: 8, row: 5 },
  // 31..36: Right arm top row right
  { col: 9, row: 6 },
  { col: 10, row: 6 },
  { col: 11, row: 6 },
  { col: 12, row: 6 },
  { col: 13, row: 6 },
  { col: 14, row: 6 },
  // 37: Right middle entry
  { col: 14, row: 7 },
  // 38..43: Right arm bottom row left (Blue starts at 39 = (13,8))
  { col: 14, row: 8 },
  { col: 13, row: 8 },
  { col: 12, row: 8 },
  { col: 11, row: 8 },
  { col: 10, row: 8 },
  { col: 9, row: 8 },
  // 44..49: Bottom arm right col down
  { col: 8, row: 9 },
  { col: 8, row: 10 },
  { col: 8, row: 11 },
  { col: 8, row: 12 },
  { col: 8, row: 13 },
  { col: 8, row: 14 },
  // 50..51: Bottom middle entry & bottom-left corner
  { col: 7, row: 14 },
  { col: 6, row: 14 },
];

const HOME_COLUMNS: Record<SeatIndex, Array<{ col: number; row: number }>> = {
  0: [
    { col: 7, row: 13 },
    { col: 7, row: 12 },
    { col: 7, row: 11 },
    { col: 7, row: 10 },
    { col: 7, row: 9 },
  ],
  1: [
    { col: 1, row: 7 },
    { col: 2, row: 7 },
    { col: 3, row: 7 },
    { col: 4, row: 7 },
    { col: 5, row: 7 },
  ],
  2: [
    { col: 7, row: 1 },
    { col: 7, row: 2 },
    { col: 7, row: 3 },
    { col: 7, row: 4 },
    { col: 7, row: 5 },
  ],
  3: [
    { col: 13, row: 7 },
    { col: 12, row: 7 },
    { col: 11, row: 7 },
    { col: 10, row: 7 },
    { col: 9, row: 7 },
  ],
};

// 8 classic Safe Star squares: 4 starts + 4 mid-arm stars
const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const STAR_INDICES = new Set([8, 21, 34, 47]);
const EXTRA_STAR_INDICES = new Set([4, 17, 30, 43]);

interface BoardThemePalette {
  bgTop: string;
  bgBottom: string;
  frame: string;
  rail: string;
  trim: string;
  tile: string;
  altTile: string;
  starTile: string;
  starColor: string;
  courtyard: string;
  courtyardBorder: string;
  line: string;
}

const BOARD_THEMES: Record<string, BoardThemePalette> = {
  royal_parchment: {
    bgTop: '#0E172A',
    bgBottom: '#060A14',
    frame: '#2B1B12',
    rail: '#6E4934',
    trim: '#D4A553',
    tile: '#FAF5EA',
    altTile: '#F1E8D8',
    starTile: '#F4DFB6',
    starColor: '#B45309',
    courtyard: '#FFFDF8',
    courtyardBorder: '#E5DBC8',
    line: '#D6C9B6',
  },
  midnight_velvet: {
    bgTop: '#0B1428',
    bgBottom: '#050814',
    frame: '#0F172A',
    rail: '#3B4D6B',
    trim: '#38BDF8',
    tile: '#16233B',
    altTile: '#1C2C49',
    starTile: '#293956',
    starColor: '#FBBF24',
    courtyard: '#0E1729',
    courtyardBorder: '#2C3F63',
    line: '#2B3D5E',
  },
  emerald_club: {
    bgTop: '#062019',
    bgBottom: '#030F0C',
    frame: '#073126',
    rail: '#148F64',
    trim: '#F59E0B',
    tile: '#F0FBF6',
    altTile: '#E0F4EA',
    starTile: '#FDECC8',
    starColor: '#B45309',
    courtyard: '#FBFFFD',
    courtyardBorder: '#BCE3CF',
    line: '#B6DBC7',
  },
  imperial_gold: {
    bgTop: '#1D140B',
    bgBottom: '#080503',
    frame: '#26180C',
    rail: '#B45309',
    trim: '#FACC15',
    tile: '#FEFBE9',
    altTile: '#F9F0C8',
    starTile: '#FDE68A',
    starColor: '#92400E',
    courtyard: '#FFFDF5',
    courtyardBorder: '#E7D5A4',
    line: '#E2CE98',
  },
};

export function createDefaultClassicLudoConfig(format: ClassicLudoFormat = '4p'): ClassicLudoMatchConfig {
  return {
    format,
    seatControllers: {
      0: 'human',
      1: 'bot',
      2: 'bot',
      3: 'bot',
    },
  };
}

export class ClassicLudoEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: ClassicLudoCallbacks;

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

  private boardTheme = 'royal_parchment';
  private config: ClassicLudoMatchConfig = createDefaultClassicLudoConfig('4p');
  private activeSeats: SeatIndex[] = [0, 1, 2, 3];
  private turnOrderIdx = 0;
  private tokens: Token[] = [];

  private phase: ClassicLudoHudSnapshot['phase'] = 'ROLL';
  private diceValue: number | null = null;
  private diceRollAnimTimer = 0;
  private consecutiveSixes = 0;
  private legalTokenIds: number[] = [];

  private movingToken: Token | null = null;
  private hopsRemaining = 0;
  private hopTimer = 0;
  private botThinkTimer = 0;

  // Match telemetry
  private score = 0;
  private captures = 0;
  private turns = 0;
  private logIcons: string[] = [];
  private loadedSixReady = false;
  private boostUsed = false;
  private reviveUsed = false;

  private elapsed = 0;
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private callouts: Callout[] = [];

  private houseRules: ClassicLudoUgcData | null = null;
  private seatCaptures: Record<SeatIndex, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  private customVerifyMode = false;
  private onVerifiedCallback: ((turns: number) => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: ClassicLudoCallbacks,
    initialTheme = 'royal_parchment'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context for Classic Ludo');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.setBoardTheme(initialTheme);
    this.setupBoard();
    this.resize();
    this.startLoop();
  }

  public setBoardTheme(theme: string): void {
    this.boardTheme = BOARD_THEMES[theme] ? theme : 'royal_parchment';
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

  public startRun(
    mode: GameMode,
    duel?: DuelChallenge | null,
    matchConfig?: ClassicLudoMatchConfig
  ): void {
    this.mode = mode;
    this.duelChallenge = duel ?? null;
    this.duelBeatNotified = false;
    this.dailyDate = getTodayUTCDateString();
    this.dailyNumber = getDailyNumber(this.dailyDate);

    if (matchConfig) {
      this.config = {
        format: matchConfig.format,
        seatControllers: { ...matchConfig.seatControllers },
      };
    } else if (duel?.variant) {
      this.config = createDefaultClassicLudoConfig(duel.variant);
    } else if (mode === 'duel') {
      this.config = createDefaultClassicLudoConfig('1v1');
    } else {
      this.config = createDefaultClassicLudoConfig(this.config.format);
    }

    if (mode === 'daily') {
      this.seed = hashString(`gamepad-win:${this.dailyDate}:classic_ludo`);
    } else if (mode === 'duel' && duel) {
      this.seed = duel.seed;
    } else {
      this.seed = (Date.now() ^ Math.floor(Math.random() * 1_000_000)) >>> 0;
    }

    this.rng = mulberry32(this.seed);
    this.score = 0;
    this.captures = 0;
    this.turns = 0;
    this.logIcons = [];
    this.loadedSixReady = false;
    this.boostUsed = false;
    this.reviveUsed = false;
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.houseRules = null;
    this.seatCaptures = { 0: 0, 1: 0, 2: 0, 3: 0 };
    this.customVerifyMode = false;
    this.onVerifiedCallback = null;

    this.setupBoard();
    this.state = 'PLAYING';
    this.emitHud();
  }

  public startCustomPreset(
    preset: ClassicLudoUgcData,
    options?: { title?: string; verifyMode?: boolean; onVerified?: (turns: number) => void }
  ): void {
    const matchConfig = createDefaultClassicLudoConfig(preset.format);
    this.startRun('endless', null, matchConfig);
    this.houseRules = { ...preset };
    this.customVerifyMode = !!options?.verifyMode;
    this.onVerifiedCallback = options?.onVerified ?? null;
    this.setupBoard();
    this.state = 'PLAYING';
    if (options?.title) {
      this.addCallout(LOGICAL_W * 0.5, BOARD_Y + 26, options.title.toUpperCase(), '#38BDF8');
    }
    this.emitHud();
  }

  private setupBoard(): void {
    if (this.config.format === '1v1') {
      this.activeSeats = [0, 2];
    } else if (this.config.format === '3p') {
      this.activeSeats = [0, 1, 2];
    } else {
      this.activeSeats = [0, 1, 2, 3];
    }

    this.turnOrderIdx = 0;
    this.diceValue = null;
    this.diceRollAnimTimer = 0;
    this.consecutiveSixes = 0;
    this.legalTokenIds = [];
    this.movingToken = null;
    this.hopsRemaining = 0;
    this.seatCaptures = { 0: 0, 1: 0, 2: 0, 3: 0 };

    const tokenCount = this.houseRules?.fastMode ? 2 : 4;
    const tokens: Token[] = [];
    let id = 1;
    for (const seat of this.activeSeats) {
      for (let slot = 0; slot < tokenCount; slot++) {
        tokens.push({
          id: id++,
          seat,
          slot: slot as 0 | 1 | 2 | 3,
          progress: this.houseRules?.preDeployedPawn && slot === 0 ? 0 : -1,
        });
      }
    }
    this.tokens = tokens;

    const firstSeat = this.activeSeats[0];
    if (this.config.seatControllers[firstSeat] === 'bot') {
      this.phase = 'BOT_THINK';
      this.botThinkTimer = this.houseRules?.fastMode ? 0.22 : 0.55;
    } else {
      this.phase = 'ROLL';
    }
  }

  private getActiveSeat(): SeatIndex {
    return this.activeSeats[this.turnOrderIdx % this.activeSeats.length];
  }

  private getSeatLabel(seat: SeatIndex): string {
    const base = SEAT_META[seat].name;
    if (this.config.format === '2v2') {
      if (seat === 0) return 'You (Red)';
      if (seat === 2) return this.config.seatControllers[2] === 'human' ? 'Partner (Yellow)' : 'Partner Bot';
      return this.config.seatControllers[seat] === 'human' ? `${base} (P${seat + 1})` : `${base} Bot`;
    }
    if (seat === 0) return 'You (Red)';
    return this.config.seatControllers[seat] === 'human' ? `${base} Friend` : `${base} Bot`;
  }

  private isFriendly(a: SeatIndex, b: SeatIndex): boolean {
    if (a === b) return true;
    if (this.config.format === '2v2') {
      return a % 2 === b % 2; // Team A: 0+2, Team B: 1+3
    }
    return false;
  }

  private isPlayerTeamSeat(seat: SeatIndex): boolean {
    if (this.config.format === '2v2') {
      return seat === 0 || seat === 2;
    }
    return seat === 0;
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
    this.loadedSixReady = true;
    this.turnOrderIdx = 0;
    this.phase = this.config.seatControllers[0] === 'bot' ? 'BOT_THINK' : 'ROLL';
    this.state = 'PLAYING';
    this.addCallout(LOGICAL_W * 0.5, BOARD_Y + BOARD_SIZE * 0.5, 'SECOND WIND · LUCKY 6!', '#34D399');
    this.emitHud();
  }

  public applyEndlessLoadedSix(): void {
    if (this.mode !== 'endless' || this.boostUsed) return;
    this.boostUsed = true;
    this.loadedSixReady = true;
    this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 14, 'NEXT ROLL GUARANTEED 6!', '#38BDF8');
    this.emitHud();
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    if (this.state !== 'PLAYING') return;
    const activeSeat = this.getActiveSeat();
    if (this.config.seatControllers[activeSeat] !== 'human') return;

    const pt = this.toLogical(clientX, clientY);

    if (this.phase === 'ROLL') {
      if (
        pt.x >= ROLL_DECK_X &&
        pt.x <= ROLL_DECK_X + ROLL_DECK_W &&
        pt.y >= ROLL_DECK_Y - 8 &&
        pt.y <= ROLL_DECK_Y + ROLL_DECK_H + 10
      ) {
        this.performRoll();
      }
      return;
    }

    if (this.phase === 'SELECT_PAWN') {
      let bestId: number | null = null;
      let bestDist = 28;
      for (const id of this.legalTokenIds) {
        const tok = this.tokens.find((t) => t.id === id);
        if (!tok) continue;
        const pos = this.getTokenCenter(tok);
        const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestId = id;
        }
      }
      if (bestId !== null) {
        const chosen = this.tokens.find((t) => t.id === bestId);
        if (chosen) {
          this.executeTokenMove(chosen);
        }
      }
    }
  }

  public handleSpaceAction(): void {
    if (this.state !== 'PLAYING') return;
    const activeSeat = this.getActiveSeat();
    if (this.config.seatControllers[activeSeat] !== 'human') return;

    if (this.phase === 'ROLL') {
      this.performRoll();
    } else if (this.phase === 'SELECT_PAWN' && this.legalTokenIds.length >= 1) {
      const tok = this.tokens.find((t) => t.id === this.legalTokenIds[0]);
      if (tok) {
        this.executeTokenMove(tok);
      }
    }
  }

  private isSafeTrackIdx(idx: number): boolean {
    if (SAFE_TRACK_INDICES.has(idx)) return true;
    return !!(this.houseRules?.extraSafeStars && EXTRA_STAR_INDICES.has(idx));
  }

  private isStarTrackIdx(idx: number): boolean {
    if (STAR_INDICES.has(idx)) return true;
    return !!(this.houseRules?.extraSafeStars && EXTRA_STAR_INDICES.has(idx));
  }

  private canSeatEnterHome(seat: SeatIndex): boolean {
    if (!this.houseRules?.captureRequiredToHome) return true;
    if (this.config.format === '2v2') {
      const partner = ((seat + 2) % 4) as SeatIndex;
      return this.seatCaptures[seat] + this.seatCaptures[partner] > 0;
    }
    return this.seatCaptures[seat] > 0;
  }

  private performRoll(): void {
    const activeSeat = this.getActiveSeat();
    if (this.config.seatControllers[activeSeat] === 'human') {
      this.turns += 1;
    }

    let roll: number;
    if (this.isPlayerTeamSeat(activeSeat) && this.loadedSixReady) {
      roll = 6;
      this.loadedSixReady = false;
    } else if (this.houseRules?.doubleDice && this.config.seatControllers[activeSeat] === 'human') {
      const r1 = 1 + Math.floor(this.rng() * 6);
      const r2 = 1 + Math.floor(this.rng() * 6);
      roll = Math.max(r1, r2);
      this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 30, `TWIN DIE: ${r1} & ${r2} → ${roll}`, '#38BDF8');
    } else {
      roll = 1 + Math.floor(this.rng() * 6);
    }

    this.diceValue = roll;
    this.diceRollAnimTimer = 0.22;
    soundEngine.playTick();

    if (roll === 6) {
      this.consecutiveSixes += 1;
      if (this.consecutiveSixes >= 3) {
        this.addCallout(LOGICAL_W * 0.5, BOARD_Y + BOARD_SIZE * 0.5, 'THREE 6s · TURN PASSES!', '#FB7185');
        this.consecutiveSixes = 0;
        this.advanceTurn();
        return;
      }
    } else {
      this.consecutiveSixes = 0;
    }

    const legal = this.getLegalTokens(activeSeat, roll);
    if (legal.length === 0) {
      this.addCallout(
        LOGICAL_W * 0.5,
        ROLL_DECK_Y - 12,
        `ROLLED ${roll} · NO LEGAL MOVE`,
        '#94A3B8'
      );
      this.advanceTurn();
      return;
    }

    this.legalTokenIds = legal.map((t) => t.id);

    if (this.config.seatControllers[activeSeat] === 'bot') {
      this.phase = 'BOT_THINK';
      this.botThinkTimer = this.houseRules?.fastMode ? 0.18 : 0.45;
    } else if (legal.length === 1) {
      // Single legal move auto-plays cleanly after a brief beat
      this.executeTokenMove(legal[0]);
    } else {
      this.phase = 'SELECT_PAWN';
    }
    this.emitHud();
  }

  private getLegalTokens(seat: SeatIndex, roll: number): Token[] {
    const homeUnlocked = this.canSeatEnterHome(seat);
    return this.tokens.filter((t) => {
      if (t.seat !== seat) return false;
      if (t.progress === 56) return false;
      if (t.progress === -1) return roll === 6;
      if (!homeUnlocked && t.progress <= 50 && t.progress + roll > 50) return false;
      return t.progress + roll <= 56;
    });
  }

  private toGlobalTrackIdx(seat: SeatIndex, progress: number): number | null {
    if (progress < 0 || progress > 50) return null;
    return (SEAT_META[seat].startIdx + progress) % 52;
  }

  private executeTokenMove(token: Token): void {
    const roll = this.diceValue ?? 1;
    this.legalTokenIds = [];

    if (token.progress === -1) {
      token.progress = 0;
      if (this.isPlayerTeamSeat(token.seat)) {
        this.score += 25;
      }
      const pos = this.getTokenCenter(token);
      this.spawnSparks(pos.x, pos.y, SEAT_META[token.seat].color, 10);
      this.addCallout(pos.x, pos.y - 14, 'DEPLOYED!', SEAT_META[token.seat].color);
      soundEngine.playSnap(true, 1);
      this.finishTokenLanding(token, true);
      return;
    }

    this.movingToken = token;
    this.hopsRemaining = roll;
    this.hopTimer = this.houseRules?.fastMode ? 0.04 : 0.08;
    this.phase = 'MOVING';
    this.emitHud();
  }

  private finishTokenLanding(token: Token, wasUnlock: boolean): void {
    const roll = this.diceValue ?? 1;
    let bonusRoll = roll === 6;

    // Home arrival check
    if (token.progress === 56) {
      bonusRoll = true;
      if (this.isPlayerTeamSeat(token.seat)) {
        this.score += 180;
        this.logIcons.push('👑');
        if (this.logIcons.length > 14) this.logIcons.shift();
      }
      const pos = this.getTokenCenter(token);
      this.spawnSparks(pos.x, pos.y, '#FACC15', 16);
      this.shockwaves.push({
        x: pos.x,
        y: pos.y,
        radius: 6,
        maxRadius: 40,
        life: 0.35,
        maxLife: 0.35,
        color: '#FACC15',
      });
      this.addCallout(pos.x, pos.y - 16, 'TOKEN HOME! +180', '#FACC15');
      soundEngine.playSignalSolved();
      this.checkDuelProgress();
    } else if (!wasUnlock && token.progress <= 50) {
      // Check opponent capture on non-safe squares
      const globalIdx = this.toGlobalTrackIdx(token.seat, token.progress);
      if (globalIdx !== null && !this.isSafeTrackIdx(globalIdx)) {
        const victims = this.tokens.filter(
          (other) =>
            !this.isFriendly(other.seat, token.seat) &&
            other.progress >= 0 &&
            other.progress <= 50 &&
            this.toGlobalTrackIdx(other.seat, other.progress) === globalIdx
        );

        // In traditional Ludo, a stack of 2+ same-color tokens on one square cannot be captured unless matched,
        // and capturing a single exposed opponent returns them to yard + grants a bonus roll!
        if (victims.length === 1) {
          const victim = victims[0];
          victim.progress = -1;
          bonusRoll = true;
          this.seatCaptures[token.seat] += 1;
          if (this.isPlayerTeamSeat(token.seat)) {
            this.captures += 1;
            this.score += 110;
            this.logIcons.push('⚔️');
            if (this.logIcons.length > 14) this.logIcons.shift();
          }
          const pos = this.getTokenCenter(token);
          this.spawnSparks(pos.x, pos.y, '#FB7185', 18);
          this.shockwaves.push({
            x: pos.x,
            y: pos.y,
            radius: 6,
            maxRadius: 42,
            life: 0.32,
            maxLife: 0.32,
            color: '#FB7185',
          });
          this.addCallout(pos.x, pos.y - 18, 'CAPTURED! BONUS ROLL', '#34D399');
          soundEngine.playGolfSink(true);
          this.checkDuelProgress();
        }
      } else if (globalIdx !== null && this.isStarTrackIdx(globalIdx)) {
        const pos = this.getTokenCenter(token);
        this.addCallout(pos.x, pos.y - 12, 'SAFE ★', '#FACC15');
      }
    }

    // Check match victory condition (Individual or 2v2 Team)
    const winner = this.checkWinner();
    if (winner) {
      const playerWon = winner === 'teamA' || winner === 'seat0';
      if (playerWon) {
        this.score += 650;
        this.logIcons.push('🏆');
        soundEngine.playSignalSolved();
        this.addCallout(
          LOGICAL_W * 0.5,
          BOARD_Y + BOARD_SIZE * 0.5,
          this.config.format === '2v2' ? 'TEAM VICTORY! +650' : 'GRAND VICTORY! +650',
          '#34D399'
        );
        if (this.customVerifyMode && this.onVerifiedCallback) {
          this.state = 'PAUSED';
          this.onVerifiedCallback(this.turns);
          return;
        }
      } else {
        soundEngine.playCrash();
        this.addCallout(
          LOGICAL_W * 0.5,
          BOARD_Y + BOARD_SIZE * 0.5,
          `${winner.toUpperCase()} WINS!`,
          '#FB7185'
        );
      }
      this.checkDuelProgress();
      this.finishRun(playerWon);
      return;
    }

    // Keep turn on bonus roll (unless this seat already sent all pawns home)
    const activeSeat = this.getActiveSeat();
    const activeHasMovesLeft = this.tokens.some((t) => t.seat === activeSeat && t.progress < 56);
    if (bonusRoll && activeHasMovesLeft) {
      if (this.config.seatControllers[activeSeat] === 'bot') {
        this.phase = 'BOT_THINK';
        this.botThinkTimer = this.houseRules?.fastMode ? 0.2 : 0.5;
      } else {
        this.phase = 'ROLL';
      }
      this.addCallout(LOGICAL_W * 0.5, ROLL_DECK_Y - 12, 'BONUS ROLL!', '#38BDF8');
      this.emitHud();
      return;
    }

    this.advanceTurn();
  }

  private checkWinner(): string | null {
    if (this.config.format === '2v2') {
      const teamADone = this.tokens
        .filter((t) => t.seat === 0 || t.seat === 2)
        .every((t) => t.progress === 56);
      if (teamADone) return 'teamA';
      const teamBDone = this.tokens
        .filter((t) => t.seat === 1 || t.seat === 3)
        .every((t) => t.progress === 56);
      if (teamBDone) return 'Team B';
      return null;
    }

    for (const seat of this.activeSeats) {
      const allHome = this.tokens.filter((t) => t.seat === seat).every((t) => t.progress === 56);
      if (allHome) {
        return seat === 0 ? 'seat0' : SEAT_META[seat].name;
      }
    }
    return null;
  }

  private advanceTurn(): void {
    this.consecutiveSixes = 0;
    this.legalTokenIds = [];

    // Advance to next active seat that still has tokens not yet at Home
    for (let step = 1; step <= this.activeSeats.length; step++) {
      const nextIdx = (this.turnOrderIdx + step) % this.activeSeats.length;
      const seat = this.activeSeats[nextIdx];
      const hasUnfinished = this.tokens.some((t) => t.seat === seat && t.progress < 56);
      if (hasUnfinished) {
        this.turnOrderIdx = nextIdx;
        this.phase = this.config.seatControllers[seat] === 'bot' ? 'BOT_THINK' : 'ROLL';
        if (this.phase === 'BOT_THINK') {
          this.botThinkTimer = this.houseRules?.fastMode ? 0.22 : 0.55;
        }
        this.emitHud();
        return;
      }
    }
    this.emitHud();
  }

  private chooseBotToken(seat: SeatIndex, roll: number): Token | null {
    const legal = this.getLegalTokens(seat, roll);
    if (legal.length === 0) return null;

    let bestToken = legal[0];
    let bestScore = -Infinity;

    for (const tok of legal) {
      let val = 0;
      if (tok.progress === -1) {
        val += 85;
      } else {
        const nextProg = tok.progress + roll;
        if (nextProg === 56) val += 150;
        else if (nextProg >= 51 && tok.progress < 51) val += 75;

        const nextGlobal = this.toGlobalTrackIdx(seat, nextProg);
        if (nextGlobal !== null) {
          if (this.isSafeTrackIdx(nextGlobal)) val += 42;
          else {
            const victims = this.tokens.filter(
              (o) =>
                !this.isFriendly(o.seat, seat) &&
                o.progress >= 0 &&
                o.progress <= 50 &&
                this.toGlobalTrackIdx(o.seat, o.progress) === nextGlobal
            );
            if (victims.length === 1) val += this.canSeatEnterHome(seat) ? 120 : 220;
          }
        }

        // Slight urgency to escape threats behind current position
        const curGlobal = this.toGlobalTrackIdx(seat, tok.progress);
        if (curGlobal !== null && !this.isSafeTrackIdx(curGlobal)) {
          const threatened = this.tokens.some((o) => {
            if (this.isFriendly(o.seat, seat) || o.progress < 0 || o.progress > 50) return false;
            const og = this.toGlobalTrackIdx(o.seat, o.progress);
            if (og === null) return false;
            const gap = (curGlobal - og + 52) % 52;
            return gap >= 1 && gap <= 6;
          });
          if (threatened) val += 35;
        }

        val += nextProg * 0.55;
      }

      if (val > bestScore) {
        bestScore = val;
        bestToken = tok;
      }
    }
    return bestToken;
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
      this.addCallout(LOGICAL_W * 0.5, 68, 'PASSED RIVAL SCORE!', '#FACC15');
    }
  }

  private finishRun(playerWon: boolean): void {
    this.state = 'GAME_OVER';
    const playerTokensHome = this.tokens.filter((t) => this.isPlayerTeamSeat(t.seat) && t.progress === 56).length;
    this.callbacks.onGameOver({
      game: 'classic_ludo',
      mode: this.mode,
      seed: this.seed,
      dailyNumber: this.dailyNumber,
      dailyDate: this.dailyDate,
      score: this.score,
      planetsReached: playerTokensHome,
      perfectSnaps: this.captures,
      grazes: 0,
      maxStreak: playerWon ? 1 : 0,
      flightLog: [],
      failureReason: playerWon ? 'complete' : 'overrun',
      classicLudoFormat: this.config.format,
      classicLudoWon: playerWon,
      classicLudoTokensHome: playerTokensHome,
      classicLudoCaptures: this.captures,
      classicLudoTurns: this.turns,
      classicLudoLog: [...this.logIcons],
      summaryNote: playerWon
        ? `Won ${this.config.format.toUpperCase()} match in ${this.turns} rolls`
        : `${playerTokensHome} tokens Home in ${this.config.format.toUpperCase()} match`,
      canRevive: false,
      isNewBest: false,
      duelChallenge: this.duelChallenge,
    });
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
    if (this.diceRollAnimTimer > 0) this.diceRollAnimTimer = Math.max(0, this.diceRollAnimTimer - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
      else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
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

    if (this.phase === 'MOVING' && this.movingToken) {
      this.hopTimer -= dt;
      if (this.hopTimer <= 0) {
        this.movingToken.progress += 1;
        this.hopsRemaining -= 1;
        soundEngine.playTick();

        if (this.hopsRemaining <= 0) {
          const landed = this.movingToken;
          this.movingToken = null;
          this.finishTokenLanding(landed, false);
        } else {
          this.hopTimer = this.houseRules?.fastMode ? 0.045 : 0.095;
        }
      }
      return;
    }

    if (this.phase === 'BOT_THINK') {
      this.botThinkTimer -= dt;
      if (this.botThinkTimer <= 0) {
        const seat = this.getActiveSeat();
        if (this.legalTokenIds.length === 0) {
          this.performRoll();
        } else {
          const chosen = this.chooseBotToken(seat, this.diceValue ?? 1);
          if (chosen) {
            this.executeTokenMove(chosen);
          } else {
            this.advanceTurn();
          }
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

  private getYardSlotCenter(seat: SeatIndex, slot: 0 | 1 | 2 | 3): { x: number; y: number } {
    // 6x6 corner yard base origin (col, row)
    const originCol = seat === 0 || seat === 1 ? 0 : 9;
    const originRow = seat === 1 || seat === 2 ? 0 : 9;
    const dx = slot % 2 === 0 ? 1.8 : 4.2;
    const dy = slot < 2 ? 1.8 : 4.2;
    return {
      x: BOARD_X + (originCol + dx) * CELL,
      y: BOARD_Y + (originRow + dy) * CELL,
    };
  }

  private getBaseTokenCenter(token: Token): { x: number; y: number } {
    if (token.progress === -1) {
      return this.getYardSlotCenter(token.seat, token.slot);
    }
    if (token.progress <= 50) {
      const gIdx = this.toGlobalTrackIdx(token.seat, token.progress)!;
      const cell = OUTER_TRACK[gIdx];
      return this.getCellCenter(cell.col, cell.row);
    }
    if (token.progress <= 55) {
      const lane = HOME_COLUMNS[token.seat][token.progress - 51];
      return this.getCellCenter(lane.col, lane.row);
    }
    // Inside Home triangle
    const cx = BOARD_X + 7.5 * CELL;
    const cy = BOARD_Y + 7.5 * CELL;
    const offsets: Record<SeatIndex, { dx: number; dy: number }> = {
      0: { dx: 0, dy: 1.05 * CELL },
      1: { dx: -1.05 * CELL, dy: 0 },
      2: { dx: 0, dy: -1.05 * CELL },
      3: { dx: 1.05 * CELL, dy: 0 },
    };
    return { x: cx + offsets[token.seat].dx, y: cy + offsets[token.seat].dy };
  }

  private getTokenCenter(token: Token): { x: number; y: number } {
    const base = this.getBaseTokenCenter(token);
    if (token.progress < 0) return base;

    // Group tokens sharing the same board key so stacked tokens spread cleanly
    const key =
      token.progress === 56
        ? `home_${token.seat}`
        : token.progress >= 51
        ? `lane_${token.seat}_${token.progress}`
        : `track_${this.toGlobalTrackIdx(token.seat, token.progress)}`;

    const siblings = this.tokens.filter((t) => {
      if (t.progress < 0) return false;
      const k =
        t.progress === 56
          ? `home_${t.seat}`
          : t.progress >= 51
          ? `lane_${t.seat}_${t.progress}`
          : `track_${this.toGlobalTrackIdx(t.seat, t.progress)}`;
      return k === key;
    });

    if (siblings.length <= 1) return base;
    const idx = siblings.findIndex((t) => t.id === token.id);
    const angle = (idx / siblings.length) * Math.PI * 2 - Math.PI / 4;
    const spread = siblings.length === 2 ? 4.8 : 6.2;
    return {
      x: base.x + Math.cos(angle) * spread,
      y: base.y + Math.sin(angle) * spread,
    };
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 165;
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
    this.callouts.push({ x, y, vy: -26, text, color, life: 1.05, maxLife: 1.05 });
  }

  private emitHud(): void {
    const activeSeat = this.getActiveSeat();
    const homeCounts: [number, number, number, number] = [
      this.tokens.filter((t) => t.seat === 0 && t.progress === 56).length,
      this.tokens.filter((t) => t.seat === 1 && t.progress === 56).length,
      this.tokens.filter((t) => t.seat === 2 && t.progress === 56).length,
      this.tokens.filter((t) => t.seat === 3 && t.progress === 56).length,
    ];
    this.callbacks.onHudUpdate({
      score: this.score,
      format: this.config.format,
      activeSeat,
      activeSeatLabel: this.getSeatLabel(activeSeat),
      activeSeatColor: SEAT_META[activeSeat].color,
      isHumanTurn: this.config.seatControllers[activeSeat] === 'human',
      diceValue: this.diceValue,
      phase: this.phase,
      homeCounts,
      captures: this.captures,
      turns: this.turns,
      loadedSixReady: this.loadedSixReady,
      boostUsed: this.boostUsed,
      duelBeatNotified: this.duelBeatNotified,
    });
  }

  private drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      else ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    const theme = BOARD_THEMES[this.boardTheme] ?? BOARD_THEMES.royal_parchment;
    const activeSeat = this.getActiveSeat();

    // Rich ambient tabletop backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.viewHeight);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const { scale, offsetX, offsetY } = this.getTransform();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle tabletop glow behind board
    const halo = ctx.createRadialGradient(
      BOARD_X + BOARD_SIZE * 0.5,
      BOARD_Y + BOARD_SIZE * 0.5,
      30,
      BOARD_X + BOARD_SIZE * 0.5,
      BOARD_Y + BOARD_SIZE * 0.5,
      BOARD_SIZE * 0.72
    );
    halo.addColorStop(0, 'rgba(212, 165, 83, 0.14)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, BOARD_Y - 36, LOGICAL_W, BOARD_SIZE + 72);

    // Outer wooden/slate cabinet frame with drop shadow & metallic trim
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = theme.frame;
    ctx.strokeStyle = theme.rail;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(BOARD_X - 11, BOARD_Y - 11, BOARD_SIZE + 22, BOARD_SIZE + 22, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = theme.trim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(BOARD_X - 5, BOARD_Y - 5, BOARD_SIZE + 10, BOARD_SIZE + 10, 12);
    ctx.stroke();

    // Board base
    ctx.fillStyle = theme.tile;
    ctx.beginPath();
    ctx.roundRect(BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 8);
    ctx.fill();

    // Draw 52 outer track tiles with alternating linen rhythm & highlighted star sanctuaries
    for (let i = 0; i < OUTER_TRACK.length; i++) {
      const cell = OUTER_TRACK[i];
      const x = BOARD_X + cell.col * CELL;
      const y = BOARD_Y + cell.row * CELL;

      let fill = i % 2 === 0 ? theme.tile : theme.altTile;
      let startSeat: SeatIndex | null = null;
      if (i === 0) startSeat = 0;
      else if (i === 13) startSeat = 1;
      else if (i === 26) startSeat = 2;
      else if (i === 39) startSeat = 3;

      if (startSeat !== null) {
        fill = SEAT_META[startSeat].color;
      } else if (this.isStarTrackIdx(i)) {
        fill = theme.starTile;
      }

      ctx.fillStyle = fill;
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeRect(x, y, CELL, CELL);

      if (this.isStarTrackIdx(i)) {
        this.drawStar(ctx, x + CELL * 0.5, y + CELL * 0.5, CELL * 0.34, theme.starColor);
      } else if (startSeat !== null) {
        this.drawStar(
          ctx,
          x + CELL * 0.5,
          y + CELL * 0.5,
          CELL * 0.31,
          SEAT_META[startSeat].labelInk
        );
      }
    }

    // Draw 4 Colored Home Stretch Columns
    for (const seat of [0, 1, 2, 3] as SeatIndex[]) {
      const isSeatInMatch = this.activeSeats.includes(seat);
      const meta = SEAT_META[seat];
      for (let step = 0; step < HOME_COLUMNS[seat].length; step++) {
        const cell = HOME_COLUMNS[seat][step];
        const x = BOARD_X + cell.col * CELL;
        const y = BOARD_Y + cell.row * CELL;
        ctx.fillStyle = isSeatInMatch ? meta.color : 'rgba(148,163,184,0.22)';
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 1;
        ctx.fillRect(x, y, CELL, CELL);
        ctx.strokeRect(x, y, CELL, CELL);

        if (isSeatInMatch) {
          ctx.fillStyle = seat === 2 ? 'rgba(66,32,6,0.28)' : 'rgba(255,255,255,0.32)';
          ctx.beginPath();
          ctx.arc(x + CELL * 0.5, y + CELL * 0.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw 4 6x6 Corner Yards with recessed inner courtyards
    for (const seat of [0, 1, 2, 3] as SeatIndex[]) {
      const originCol = seat === 0 || seat === 1 ? 0 : 9;
      const originRow = seat === 1 || seat === 2 ? 0 : 9;
      const yx = BOARD_X + originCol * CELL;
      const yy = BOARD_Y + originRow * CELL;
      const ys = CELL * 6;
      const active = seat === activeSeat;
      const inMatch = this.activeSeats.includes(seat);
      const meta = SEAT_META[seat];

      const yardGrad = ctx.createLinearGradient(yx, yy, yx, yy + ys);
      if (inMatch) {
        yardGrad.addColorStop(0, meta.color);
        yardGrad.addColorStop(1, meta.yardColor);
      } else {
        yardGrad.addColorStop(0, '#334155');
        yardGrad.addColorStop(1, '#1E293B');
      }

      ctx.globalAlpha = inMatch ? 1 : 0.4;
      ctx.fillStyle = yardGrad;
      ctx.fillRect(yx, yy, ys, ys);

      ctx.strokeStyle = active ? '#FFFFFF' : 'rgba(15, 23, 42, 0.4)';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeRect(yx + 1, yy + 1, ys - 2, ys - 2);

      // Inner courtyard box
      const pad = CELL * 0.85;
      ctx.fillStyle = theme.courtyard;
      ctx.strokeStyle = theme.courtyardBorder;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(yx + pad, yy + pad, ys - pad * 2, ys - pad * 2, 12);
      ctx.fill();
      ctx.stroke();

      // 4 circular token wells
      for (let s = 0; s < 4; s++) {
        const sc = this.getYardSlotCenter(seat, s as 0 | 1 | 2 | 3);
        ctx.fillStyle = meta.light;
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, CELL * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, CELL * 0.42, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Corner seat tag
      ctx.fillStyle = inMatch ? meta.labelInk : '#CBD5E1';
      ctx.font = '700 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      const labelY = seat === 1 || seat === 2 ? yy + 13.5 : yy + ys - 5.5;
      const seatTag = !inMatch
        ? 'EMPTY'
        : this.config.format === '2v2'
        ? `${seat % 2 === 0 ? 'TEAM A' : 'TEAM B'} · ${this.config.seatControllers[seat] === 'human' ? 'YOU' : 'BOT'}`
        : seat === 0
        ? 'YOU'
        : this.config.seatControllers[seat] === 'human'
        ? 'FRIEND'
        : 'BOT';
      ctx.fillText(seatTag, yx + ys * 0.5, labelY);
      ctx.globalAlpha = 1;
    }

    // Center 3x3 Home Crown Triangles
    const hx = BOARD_X + 6 * CELL;
    const hy = BOARD_Y + 6 * CELL;
    const hs = 3 * CELL;
    const hcx = hx + hs * 0.5;
    const hcy = hy + hs * 0.5;

    const triangles: Array<{ seat: SeatIndex; pts: [[number, number], [number, number]] }> = [
      { seat: 0, pts: [[hx, hy + hs], [hx + hs, hy + hs]] }, // Bottom
      { seat: 1, pts: [[hx, hy], [hx, hy + hs]] }, // Left
      { seat: 2, pts: [[hx, hy], [hx + hs, hy]] }, // Top
      { seat: 3, pts: [[hx + hs, hy], [hx + hs, hy + hs]] }, // Right
    ];

    for (const tri of triangles) {
      ctx.fillStyle = this.activeSeats.includes(tri.seat)
        ? SEAT_META[tri.seat].color
        : '#475569';
      ctx.strokeStyle = theme.courtyard;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hcx, hcy);
      ctx.lineTo(tri.pts[0][0], tri.pts[0][1]);
      ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Center Crown medallion
    ctx.fillStyle = '#1E140E';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(hcx, hcy, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', hcx, hcy + 4);

    // Draw all tokens (non-legal first, legal pulsing on top)
    const sortedTokens = [...this.tokens].sort((a, b) => {
      const al = this.legalTokenIds.includes(a.id) ? 1 : 0;
      const bl = this.legalTokenIds.includes(b.id) ? 1 : 0;
      return al - bl;
    });

    for (const tok of sortedTokens) {
      const pos = this.getTokenCenter(tok);
      const isLegal = this.legalTokenIds.includes(tok.id);
      const radius = tok.progress === -1 ? 9.8 : 8.5;
      const meta = SEAT_META[tok.seat];

      if (isLegal && this.phase === 'SELECT_PAWN') {
        const pulse = 13 + Math.sin(this.elapsed * 9) * 2.5;
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.arc(pos.x + 1, pos.y + 2.2, radius + 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Tactile 3D token body
      const dome = ctx.createRadialGradient(
        pos.x - radius * 0.3,
        pos.y - radius * 0.35,
        radius * 0.12,
        pos.x,
        pos.y,
        radius
      );
      dome.addColorStop(0, meta.sheen);
      dome.addColorStop(0.65, meta.color);
      dome.addColorStop(1, meta.dark);

      ctx.fillStyle = dome;
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner jewel ring + highlight
      ctx.strokeStyle = meta.light;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius * 0.48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(pos.x - radius * 0.25, pos.y - radius * 0.28, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interactive Dice & Turn Deck
    const isHuman = this.config.seatControllers[activeSeat] === 'human';
    const activeMeta = SEAT_META[activeSeat];
    ctx.fillStyle = '#0D1426';
    ctx.strokeStyle =
      this.phase === 'ROLL' && isHuman ? activeMeta.sheen : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ROLL_DECK_X, ROLL_DECK_Y, ROLL_DECK_W, ROLL_DECK_H, 16);
    ctx.fill();
    ctx.stroke();

    // Die box
    const dieSize = 44;
    const dieX = ROLL_DECK_X + 16;
    const dieY = ROLL_DECK_Y + (ROLL_DECK_H - dieSize) * 0.5;
    ctx.fillStyle = this.loadedSixReady ? '#FEF08A' : '#FFFDF8';
    ctx.strokeStyle = activeMeta.sheen;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(dieX, dieY, dieSize, dieSize, 10);
    ctx.fill();
    ctx.stroke();

    const shownDie =
      this.diceRollAnimTimer > 0
        ? (Math.floor(this.elapsed * 28) % 6) + 1
        : this.diceValue ?? 6;
    this.drawDiePips(ctx, dieX, dieY, dieSize, shownDie, '#0F172A');

    ctx.textAlign = 'left';
    ctx.fillStyle = activeMeta.sheen;
    ctx.font = '700 12px Inter, sans-serif';
    const turnTag =
      this.config.format === '2v2'
        ? `${this.getSeatLabel(activeSeat)} · ${activeSeat % 2 === 0 ? 'Team A' : 'Team B'}`
        : this.getSeatLabel(activeSeat);
    ctx.fillText(turnTag, dieX + dieSize + 14, ROLL_DECK_Y + 26);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 13px Space Grotesk, Inter, sans-serif';
    const statusText = !isHuman
      ? 'Thinking...'
      : this.phase === 'ROLL'
      ? this.loadedSixReady
        ? 'Tap to Roll Lucky 6!'
        : 'Tap to Roll Die (or Space)'
      : this.phase === 'SELECT_PAWN'
      ? `Rolled ${this.diceValue} · Tap Highlighted Token`
      : 'Moving Token...';
    ctx.fillText(statusText, dieX + dieSize + 14, ROLL_DECK_Y + 47);

    // Shockwaves, Particles, Callouts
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
      ctx.font = '700 13px Space Grotesk, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDiePips(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    val: number,
    color: string
  ): void {
    const c = size * 0.5;
    const o = size * 0.27;
    const r = 3.8;
    const map: Record<number, Array<[number, number]>> = {
      1: [[c, c]],
      2: [[o, o], [size - o, size - o]],
      3: [[o, o], [c, c], [size - o, size - o]],
      4: [[o, o], [size - o, o], [o, size - o], [size - o, size - o]],
      5: [[o, o], [size - o, o], [c, c], [o, size - o], [size - o, size - o]],
      6: [[o, o], [size - o, o], [o, c], [size - o, c], [o, size - o], [size - o, size - o]],
    };
    ctx.fillStyle = color;
    for (const [px, py] of map[val] ?? map[1]) {
      ctx.beginPath();
      ctx.arc(x + px, y + py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
