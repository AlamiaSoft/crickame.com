import {
  adultSound,
  AUDIO_SETTINGS_EVENT,
  COSMIC_TRACK_PLAYLIST,
  cosmicPlaylist,
} from '@crickiq/game-engine';
import { getGameIconSvg } from '../assets/game-icons';
import { bindFullscreenButton } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveWorldSpecOverride,
} from '../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../services/world-backdrop-2d';

let studioWorldOverride = resolveWorldSpecOverride(null);
if (typeof window !== 'undefined') {
  const applyLudoStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/board/ludo-arena');
    }
  };
  applyLudoStudio(hydrateActiveStudioProject('ludo-arena', applyLudoStudio));
}

type ModeId = 'classic4' | 'duel1v1' | 'turbo';
type RoomTypeId = 'bots' | 'public' | 'private' | 'watch';
type ViewModeId = 'iso3d' | 'flat';
type Phase = 'roll' | 'rolling' | 'select' | 'moving' | 'over';
type ArrowDir = 'right' | 'down' | 'left' | 'up';

interface HouseSpec {
  id: number;
  name: string;
  colorName: string;
  light: string;
  main: string;
  vivid: string;
  dark: string;
  deep: string;
  startOffset: number;
  yardCoords: ReadonlyArray<readonly [number, number]>;
  homeStretch: ReadonlyArray<readonly [number, number]>;
}

interface PawnState {
  id: string;
  idx: number;
  step: number;
}

interface PlayerState {
  id: number;
  name: string;
  isBot: boolean;
  pawns: PawnState[];
}

interface PawnCoord {
  r: number;
  c: number;
  zone: 'yard' | 'track' | 'home' | 'crown';
  trackIdx?: number;
}

interface MovingAnim {
  player: PlayerState;
  pawn: PawnState;
  fromStep: number;
  toStep: number;
  stepsDone: number;
  totalSteps: number;
  progress: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
}

interface FloatingEmoji {
  emoji: string;
  x: number;
  y: number;
  vy: number;
  age: number;
  life: number;
}

interface BoardTheme {
  id: string;
  name: string;
  deck: string;
  cellA: string;
  cellB: string;
  cellBorder: string;
  starColor: string;
  rim: string;
}

function getEl<T extends Element>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as unknown as T;
}

// Synced Ludo Arena SFX + Platform Audio Settings
class LudoAudio {
  private ctx: AudioContext | null = null;
  public musicOn = false;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore blocked audio context
    }
  }

  public tone(
    freq: number,
    type: OscillatorType = 'sine',
    duration = 0.14,
    volume = 0.085,
    delay = 0,
  ): void {
    if (adultSound.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public nextTrack(): string {
    if (adultSound.isMuted()) {
      adultSound.setMuted(false);
    }
    this.musicOn = true;
    cosmicPlaylist.nextTrack();
    cosmicPlaylist.start();
    const id = cosmicPlaylist.getCurrentTrackId();
    const match = COSMIC_TRACK_PLAYLIST.find((t) => t.id === id);
    return match?.name ?? 'Cosmic Lounge';
  }

  public toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicOn) {
      if (adultSound.isMuted()) adultSound.setMuted(false);
      this.unlock();
      cosmicPlaylist.start();
    } else {
      cosmicPlaylist.stop();
    }
    return this.musicOn;
  }

  public playDiceShake(): void {
    for (let i = 0; i < 4; i += 1) {
      this.tone(320 + i * 65, 'triangle', 0.045, 0.06, i * 0.045);
    }
  }

  public playDiceSix(): void {
    this.tone(523.25, 'triangle', 0.14, 0.09, 0);
    this.tone(783.99, 'sine', 0.18, 0.09, 0.05);
    this.tone(1046.5, 'sine', 0.22, 0.08, 0.1);
  }

  public playHop(stepIdx = 0): void {
    this.tone(440 + Math.min(240, stepIdx * 32), 'sine', 0.065, 0.075, 0);
  }

  public playCapture(): void {
    this.tone(240, 'sawtooth', 0.16, 0.1, 0);
    this.tone(659.25, 'triangle', 0.2, 0.09, 0.06);
    this.tone(880, 'sine', 0.24, 0.09, 0.12);
  }

  public playHomeGoal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 'triangle', 0.28, 0.1, i * 0.075));
  }

  public playEmojiPop(): void {
    this.tone(680, 'sine', 0.07, 0.055, 0);
    this.tone(990, 'sine', 0.09, 0.05, 0.03);
  }
}

const sfx = new LudoAudio();

function haptic(pattern: number | number[] = 12): void {
  try {
    if (navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibrate
  }
}

const OUTER_TRACK: ReadonlyArray<readonly [number, number]> = [
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
];

const SAFE_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

const PLAYER_HOUSES: readonly HouseSpec[] = [
  {
    id: 0,
    name: 'You',
    colorName: 'Cyan',
    light: '#a5f3fc',
    main: '#06b6d4',
    vivid: '#2BE4FF',
    dark: '#0e7490',
    deep: '#164e63',
    startOffset: 0,
    yardCoords: [[10.75, 1.75], [10.75, 3.65], [12.65, 1.75], [12.65, 3.65]],
    homeStretch: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  },
  {
    id: 1,
    name: 'Bot West',
    colorName: 'Rose',
    light: '#fecdd3',
    main: '#f43f5e',
    vivid: '#fb7185',
    dark: '#be123c',
    deep: '#881337',
    startOffset: 13,
    yardCoords: [[1.75, 1.75], [1.75, 3.65], [3.65, 1.75], [3.65, 3.65]],
    homeStretch: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  },
  {
    id: 2,
    name: 'Bot North',
    colorName: 'Amber',
    light: '#fef08a',
    main: '#f59e0b',
    vivid: '#FFB81C',
    dark: '#b45309',
    deep: '#78350f',
    startOffset: 26,
    yardCoords: [[1.75, 10.75], [1.75, 12.65], [3.65, 10.75], [3.65, 12.65]],
    homeStretch: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  },
  {
    id: 3,
    name: 'Bot East',
    colorName: 'Violet',
    light: '#f3e8ff',
    main: '#a855f7',
    vivid: '#c084fc',
    dark: '#7e22ce',
    deep: '#581c87',
    startOffset: 39,
    yardCoords: [[10.75, 10.75], [10.75, 12.65], [12.65, 10.75], [12.65, 12.65]],
    homeStretch: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  },
];

const BOARD_THEMES: readonly BoardTheme[] = [
  { id: 'gamepad', name: 'GAMEPAD Pearl', deck: '#1e293b', cellA: '#f1f5f9', cellB: '#e2e8f0', cellBorder: 'rgba(148, 163, 184, 0.55)', starColor: '#0284c7', rim: '#2BE4FF' },
  { id: 'obsidian', name: 'Midnight Frost', deck: '#162036', cellA: '#cbd5e1', cellB: '#94a3b8', cellBorder: 'rgba(30, 41, 59, 0.45)', starColor: '#7e22ce', rim: '#B24BF3' },
  { id: 'ivory', name: 'Royal Ivory', deck: '#291d18', cellA: '#fffbeb', cellB: '#fef3c7', cellBorder: 'rgba(217, 119, 6, 0.32)', starColor: '#d97706', rim: '#FFB81C' },
];

const PAWN_STYLES: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'gamepad3d', name: 'GAMEPAD Jewel' },
  { id: 'classic3d', name: 'Classic 3D Got' },
  { id: 'royal3d', name: 'Royal Crown' },
];

const QUICK_EMOJIS = ['😂', '🔥', '😱', '👏', '👑', '💀'] as const;

const MODES: ReadonlyArray<{ id: ModeId; label: string; pawns: number; seats: readonly number[] }> = [
  { id: 'classic4', label: 'Classic 4P', pawns: 4, seats: [0, 1, 2, 3] },
  { id: 'duel1v1', label: '1v1 Duel', pawns: 4, seats: [0, 2] },
  { id: 'turbo', label: 'Turbo (2)', pawns: 2, seats: [0, 1, 2, 3] },
];

const ROOM_MODES: ReadonlyArray<{ id: RoomTypeId; label: string }> = [
  { id: 'bots', label: 'vs Bots' },
  { id: 'public', label: 'Public' },
  { id: 'private', label: 'Private' },
  { id: 'watch', label: 'Watch' },
];

const VIEW_MODES: ReadonlyArray<{ id: ViewModeId; label: string }> = [
  { id: 'iso3d', label: 'Isometric 3D' },
  { id: 'flat', label: 'Flat 2D' },
];

const canvas = getEl<HTMLCanvasElement>('gameCanvas');
const ctx = canvas.getContext('2d')!;
const scoreSyncMount = getEl<HTMLDivElement>('scoreSyncMount');

getEl<HTMLDivElement>('gameIconMount').innerHTML = getGameIconSvg('ludo-arena');
bindFullscreenButton(document.getElementById('fullscreenBtn'), {
  targetEl: document.documentElement,
});

const state = {
  mode: 'classic4' as ModeId,
  viewMode: 'iso3d' as ViewModeId,
  isoTilt: 0.56,
  roomType: 'bots' as RoomTypeId,
  roomCode: 'LUDO-4821',
  boardThemeIdx: 0,
  pawnStyleIdx: 0,
  credits: 500,
  players: [] as PlayerState[],
  turnOrderIdx: 0,
  diceValue: 6,
  consecutiveSixes: 0,
  phase: 'roll' as Phase,
  movablePawns: [] as PawnState[],
  movingAnim: null as MovingAnim | null,
  botTimer: null as number | null,
  toastTimer: null as number | null,
  calloutTimer: null as number | null,
  floatingEmojis: [] as FloatingEmoji[],
  particles: [] as Particle[],
  time: 0,
  matchStartMs: Date.now(),
  matchSeq: 0,
  capturesByUser: 0,
};

const iso = {
  w: 420,
  h: 640,
  originX: 0,
  originY: 0,
  tileW: 36,
  tileH: 20,
  flatCell: 28,
  boardBaseH: 14,
  yardH: 7,
  tileZ: 1.5,
};

function getHouse(id: number): HouseSpec {
  return PLAYER_HOUSES[id] ?? PLAYER_HOUSES[0]!;
}

function getCurrentPlayer(): PlayerState {
  return state.players[state.turnOrderIdx] ?? state.players[0]!;
}

function showToast(msg: string): void {
  const toast = document.getElementById('toastBanner');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  if (state.toastTimer !== null) window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2000);
}

function showCallout(type: 'good' | 'warn' | 'bad', text: string): void {
  const pill = document.getElementById('calloutPill');
  if (!pill) return;
  if (state.calloutTimer !== null) window.clearTimeout(state.calloutTimer);

  pill.classList.remove(
    'hidden',
    'bg-emerald-500/20', 'text-emerald-300', 'border-emerald-400/40',
    'bg-amber-500/20', 'text-amber-300', 'border-amber-400/40',
    'bg-rose-500/20', 'text-rose-300', 'border-rose-400/40',
  );
  pill.classList.add('inline-flex');

  if (type === 'good') {
    pill.classList.add('bg-emerald-500/20', 'text-emerald-300', 'border-emerald-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> ${text}`;
  } else if (type === 'warn') {
    pill.classList.add('bg-amber-500/20', 'text-amber-300', 'border-amber-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> ${text}`;
  } else {
    pill.classList.add('bg-rose-500/20', 'text-rose-300', 'border-rose-400/40');
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> ${text}`;
  }

  state.calloutTimer = window.setTimeout(() => {
    pill.classList.add('hidden');
    pill.classList.remove('inline-flex');
  }, 1800);
}

function getPawnGridCoord(player: PlayerState, pawn: { idx: number; step: number }): PawnCoord {
  const house = getHouse(player.id);
  if (pawn.step === -1) {
    const yc = house.yardCoords[pawn.idx] ?? house.yardCoords[0]!;
    return { r: yc[0] + 0.5, c: yc[1] + 0.5, zone: 'yard' };
  }
  if (pawn.step <= 50) {
    const trackIdx = (house.startOffset + pawn.step) % 52;
    const sq = OUTER_TRACK[trackIdx] ?? OUTER_TRACK[0]!;
    return { r: sq[0] + 0.5, c: sq[1] + 0.5, zone: 'track', trackIdx };
  }
  if (pawn.step <= 56) {
    const hIdx = pawn.step - 51;
    const sq = house.homeStretch[hIdx] ?? house.homeStretch[house.homeStretch.length - 1]!;
    return { r: sq[0] + 0.5, c: sq[1] + 0.5, zone: pawn.step === 56 ? 'crown' : 'home' };
  }
  const crownOffsets: ReadonlyArray<readonly [number, number]> = [
    [7.78, 7.25], [7.78, 7.75], [8.12, 7.35], [8.12, 7.65],
  ];
  const base = crownOffsets[pawn.idx % 4]!;
  return { r: base[0], c: base[1], zone: 'crown' };
}

function getMovablePawns(player: PlayerState, roll: number): PawnState[] {
  const movable: PawnState[] = [];
  for (const pawn of player.pawns) {
    if (pawn.step === -1) {
      if (roll === 6) movable.push(pawn);
    } else if (pawn.step >= 0 && pawn.step + roll <= 56) {
      movable.push(pawn);
    }
  }
  return movable;
}

function chooseBestBotPawn(player: PlayerState, movable: PawnState[], roll: number): PawnState {
  let best = movable[0]!;
  let bestScore = -999;
  const ownStart = getHouse(player.id).startOffset;

  for (const p of movable) {
    let score = p.step;
    if (p.step === -1 && roll === 6) score += 45;
    const nextStep = p.step === -1 ? 0 : p.step + roll;
    if (nextStep === 56) score += 80;
    if (nextStep <= 50) {
      const tIdx = (ownStart + nextStep) % 52;
      if (SAFE_INDICES.has(tIdx)) score += 22;
      for (const opp of state.players) {
        if (opp.id === player.id) continue;
        const oppStart = getHouse(opp.id).startOffset;
        for (const op of opp.pawns) {
          if (op.step >= 0 && op.step <= 50) {
            const oIdx = (oppStart + op.step) % 52;
            if (oIdx === tIdx && !SAFE_INDICES.has(tIdx)) {
              score += 65;
            }
          }
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function gridToScreen(r: number, c: number, z = 0): { x: number; y: number } {
  if (state.viewMode === 'flat') {
    return {
      x: iso.originX + (c - 7.5) * iso.flatCell,
      y: iso.originY + (r - 7.5) * iso.flatCell - z * 0.45,
    };
  }
  return {
    x: iso.originX + (c - r) * (iso.tileW * 0.5),
    y: iso.originY + (r + c) * (iso.tileH * 0.5) - z,
  };
}

function spawnBurst(x: number, y: number, color: string, count = 12): void {
  for (let i = 0; i < count; i += 1) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const spd = 45 + Math.random() * 140;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: 2.2 + Math.random() * 2.5,
      color,
      alpha: 1,
      decay: 1.7,
    });
  }
}

function initMatch(modeId: ModeId = state.mode): void {
  if (state.botTimer !== null) {
    window.clearTimeout(state.botTimer);
    state.botTimer = null;
  }
  state.mode = modeId;
  const modeCfg = MODES.find((m) => m.id === modeId) ?? MODES[0]!;

  const names =
    state.roomType === 'public'
      ? ['You', 'Amina_PK', 'Zain99', 'Sara_W']
      : state.roomType === 'private'
        ? ['You', 'Bilal (Guest)', 'Hira (Host)', 'Omar']
        : state.roomType === 'watch'
          ? ['South AI', 'West AI', 'North AI', 'East AI']
          : ['You', 'Bot West', 'Bot North', 'Bot East'];

  state.players = modeCfg.seats.map((seatId) => ({
    id: seatId,
    name: names[seatId] ?? `Seat ${seatId + 1}`,
    isBot: state.roomType === 'watch' ? true : seatId !== 0,
    pawns: Array.from({ length: modeCfg.pawns }, (_, idx) => ({
      id: `${seatId}-${idx}`,
      idx,
      step: -1,
    })),
  }));

  state.turnOrderIdx = 0;
  state.diceValue = 6;
  state.consecutiveSixes = 0;
  state.phase = 'roll';
  state.movablePawns = [];
  state.movingAnim = null;
  state.capturesByUser = 0;
  state.matchStartMs = Date.now();
  state.matchSeq += 1;
  scoreSyncMount.innerHTML = '';

  const modal = getEl<HTMLDivElement>('endModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');

  renderSettingsPickers();
  updateHUD();

  if (state.roomType !== 'watch') {
    void startTrackedGameRun('ludo-arena', 'match');
  }

  if (getCurrentPlayer().isBot) {
    scheduleBotAction(650);
  }
}

function scheduleBotAction(delayMs: number): void {
  if (state.botTimer !== null) window.clearTimeout(state.botTimer);
  state.botTimer = window.setTimeout(() => {
    if (state.phase === 'roll' && getCurrentPlayer().isBot) {
      rollDice();
    }
  }, delayMs);
}

function advanceTurn(keepSamePlayer: boolean): void {
  if (!keepSamePlayer) {
    state.turnOrderIdx = (state.turnOrderIdx + 1) % state.players.length;
    state.consecutiveSixes = 0;
  }
  state.phase = 'roll';
  state.movablePawns = [];
  updateHUD();

  if (getCurrentPlayer().isBot) {
    scheduleBotAction(580);
  }
}

function rollDice(): void {
  sfx.unlock();
  if (state.phase !== 'roll') return;
  const cur = getCurrentPlayer();

  state.phase = 'rolling';
  sfx.playDiceShake();
  if (!cur.isBot) haptic(14);
  updateHUD();

  window.setTimeout(() => {
    const val = 1 + Math.floor(Math.random() * 6);
    state.diceValue = val;
    if (val === 6) {
      state.consecutiveSixes += 1;
      sfx.playDiceSix();
    } else {
      state.consecutiveSixes = 0;
    }

    if (state.consecutiveSixes >= 3) {
      state.consecutiveSixes = 0;
      showCallout('bad', `${cur.name} rolled three 6s — Turn skipped!`);
      advanceTurn(false);
      return;
    }

    const movable = getMovablePawns(cur, val);
    state.movablePawns = movable;

    if (movable.length === 0) {
      showCallout('warn', `${cur.name} rolled ${val} — No valid move`);
      window.setTimeout(() => advanceTurn(false), 680);
      return;
    }

    state.phase = 'select';
    updateHUD();

    if (cur.isBot) {
      const pick = chooseBestBotPawn(cur, movable, val);
      window.setTimeout(() => executePawnMove(cur, pick), 420);
    } else if (movable.length === 1 && movable[0]) {
      window.setTimeout(() => executePawnMove(cur, movable[0]!), 260);
    } else {
      showCallout('good', `Rolled ${val}! Tap a glowing got`);
    }
  }, 360);
}

function executePawnMove(player: PlayerState, pawn: PawnState): void {
  if (state.phase !== 'select') return;
  state.phase = 'moving';
  state.movablePawns = [];

  const startStep = pawn.step;
  const targetStep = startStep === -1 ? 0 : startStep + state.diceValue;
  const totalSteps = startStep === -1 ? 1 : state.diceValue;

  state.movingAnim = {
    player,
    pawn,
    fromStep: startStep,
    toStep: targetStep,
    stepsDone: 0,
    totalSteps,
    progress: 0,
  };
  updateHUD();
}

function finishPawnMove(player: PlayerState, pawn: PawnState): void {
  let bonusRoll = state.diceValue === 6;
  const house = getHouse(player.id);

  if (pawn.step === 56) {
    bonusRoll = true;
    sfx.playHomeGoal();
    showCallout('good', `${player.name} scored a Home Crown! +Bonus Roll`);
    const pt = gridToScreen(7.5, 7.5, iso.yardH);
    spawnBurst(pt.x, pt.y, house.vivid, 22);
  } else if (pawn.step >= 0 && pawn.step <= 50) {
    const trackIdx = (house.startOffset + pawn.step) % 52;
    if (!SAFE_INDICES.has(trackIdx)) {
      for (const opp of state.players) {
        if (opp.id === player.id) continue;
        const oppHouse = getHouse(opp.id);
        const victims = opp.pawns.filter(
          (op) => op.step >= 0 && op.step <= 50 && (oppHouse.startOffset + op.step) % 52 === trackIdx,
        );
        if (victims.length === 1 && victims[0]) {
          victims[0].step = -1;
          bonusRoll = true;
          if (player.id === 0) state.capturesByUser += 1;
          sfx.playCapture();
          haptic([25, 35, 25]);
          showCallout('bad', `${player.name} captured ${opp.name}'s got! +Bonus Roll`);
          const sq = OUTER_TRACK[trackIdx] ?? OUTER_TRACK[0]!;
          const pt = gridToScreen(sq[0] + 0.5, sq[1] + 0.5, iso.tileZ);
          spawnBurst(pt.x, pt.y, '#F43F5E', 20);
        }
      }
    }
  }

  const allHome = player.pawns.every((p) => p.step === 56);
  if (allHome) {
    state.phase = 'over';
    const won = player.id === 0 && state.roomType !== 'watch';
    state.credits = Math.max(50, state.credits + (won ? 200 : -50));
    updateHUD();

    getEl<HTMLElement>('endTitle').textContent = won ? 'Crown Victory!' : `${player.name} Wins!`;
    getEl<HTMLElement>('endSubtitle').textContent = won
      ? 'All your gots reached the Home Crown!'
      : `${player.name} completed the race first.`;
    const out = getEl<HTMLElement>('endOutcome');
    out.textContent = won ? '+200 Credits' : '-50 Credits';
    out.className = `mono-num text-base font-extrabold ${won ? 'text-emerald-300' : 'text-rose-400'}`;
    getEl<HTMLElement>('endCredits').textContent = String(state.credits);

    if (state.roomType !== 'watch') {
      const user = state.players[0];
      const homeCount = user ? user.pawns.filter((p) => p.step === 56).length : 0;
      const rawScore = won
        ? 950 + state.capturesByUser * 60 + (state.mode === 'turbo' ? 120 : 200)
        : Math.max(80, homeCount * 150 + state.capturesByUser * 40);
      const durationSeconds = Math.max(5, Math.round((Date.now() - state.matchStartMs) / 1000));
      void reportGameScore({
        gameId: 'ludo-arena',
        rawScore,
        won,
        mode: 'match',
        durationSeconds,
        idempotencyKey: `ludo-arena-${state.mode}-${state.matchSeq}-${Date.now()}`,
        mountEl: scoreSyncMount,
      });
    }

    window.setTimeout(() => {
      const modal = getEl<HTMLDivElement>('endModal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }, 650);
    return;
  }

  advanceTurn(bonusRoll);
}

function updateHUD(): void {
  const user = state.players[0];
  const homeCount = user ? user.pawns.filter((p) => p.step === 56).length : 0;
  const totalPawns = user ? user.pawns.length : 4;
  getEl<HTMLElement>('homeProgressDisplay').textContent = `${homeCount}/${totalPawns}`;
  getEl<HTMLElement>('creditsDisplay').textContent = String(state.credits);

  const qBtn = document.getElementById('quickViewBtn');
  if (qBtn) {
    qBtn.textContent = state.viewMode === 'iso3d' ? '3D Iso' : 'Flat 2D';
  }

  const cur = getCurrentPlayer();
  const sub = getEl<HTMLElement>('subtitleText');
  const rollBtn = getEl<HTMLButtonElement>('rollDiceBtn');
  const rollLabel = getEl<HTMLElement>('rollBtnLabel');

  if (state.phase === 'over') {
    sub.textContent = 'Match Complete • Arena Rewards Synced';
    rollBtn.disabled = true;
  } else if (cur.isBot) {
    sub.textContent = `Turn: ${cur.name} (${getHouse(cur.id).colorName})`;
    rollBtn.disabled = true;
    rollLabel.textContent = `${cur.name}...`;
  } else {
    rollBtn.disabled = state.phase !== 'roll';
    rollLabel.textContent = state.phase === 'roll' ? 'Roll Dice' : `Rolled ${state.diceValue}`;
    sub.textContent =
      state.phase === 'roll'
        ? 'Your Turn • Tap Die or Roll Dice'
        : state.phase === 'select'
          ? `Rolled ${state.diceValue} • Select a glowing got`
          : 'Moving got...';
  }
}

function drawRoundRect(x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawIsoPrism(
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  zBot: number,
  zTop: number,
  colors: { topLight?: string; top: string; left: string; right: string; deep?: string },
  strokeColor: string | null = null,
  strokeW = 1,
): void {
  if (state.viewMode === 'flat') {
    const tl = gridToScreen(r0, c0, zTop);
    const br = gridToScreen(r1, c1, zTop);
    const w = br.x - tl.x;
    const h = br.y - tl.y;
    const rad = Math.max(8, Math.min(18, w * 0.14));

    if (zTop > zBot) {
      drawRoundRect(tl.x + 2, tl.y + 4, w, h, rad);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
      ctx.fill();
    }

    const tGrad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
    tGrad.addColorStop(0, colors.topLight || colors.top);
    tGrad.addColorStop(1, colors.top);
    drawRoundRect(tl.x, tl.y, w, h, rad);
    ctx.fillStyle = tGrad;
    ctx.fill();

    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
    }
    return;
  }

  const bRight = gridToScreen(r0, c1, zBot);
  const bBottom = gridToScreen(r1, c1, zBot);
  const bLeft = gridToScreen(r1, c0, zBot);

  const tTop = gridToScreen(r0, c0, zTop);
  const tRight = gridToScreen(r0, c1, zTop);
  const tBottom = gridToScreen(r1, c1, zTop);
  const tLeft = gridToScreen(r1, c0, zTop);

  const lGrad = ctx.createLinearGradient(tLeft.x, tLeft.y, bBottom.x, bBottom.y);
  lGrad.addColorStop(0, colors.left);
  lGrad.addColorStop(1, colors.right);
  ctx.fillStyle = lGrad;
  ctx.beginPath();
  ctx.moveTo(tLeft.x, tLeft.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bLeft.x, bLeft.y);
  ctx.closePath();
  ctx.fill();

  const rGrad = ctx.createLinearGradient(tBottom.x, tBottom.y, bRight.x, bRight.y);
  rGrad.addColorStop(0, colors.right);
  rGrad.addColorStop(1, colors.deep || '#0f172a');
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.moveTo(tBottom.x, tBottom.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.closePath();
  ctx.fill();

  const tGrad = ctx.createLinearGradient(tTop.x, tTop.y, tBottom.x, tBottom.y);
  tGrad.addColorStop(0, colors.topLight || colors.top);
  tGrad.addColorStop(1, colors.top);
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(tTop.x, tTop.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tBottom.x, tBottom.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fill();

  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawIsoTileDiamond(
  r: number,
  c: number,
  z: number,
  fill: string,
  stroke: string | null,
  lineW = 0.9,
): void {
  const inset = 0.065;
  if (state.viewMode === 'flat') {
    const tl = gridToScreen(r + inset, c + inset, z);
    const br = gridToScreen(r + 1 - inset, c + 1 - inset, z);
    const w = br.x - tl.x;
    const h = br.y - tl.y;
    const rad = Math.max(4, w * 0.22);
    drawRoundRect(tl.x, tl.y, w, h, rad);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }
    return;
  }

  const t0 = gridToScreen(r + inset, c + inset, z);
  const t1 = gridToScreen(r + inset, c + 1 - inset, z);
  const t2 = gridToScreen(r + 1 - inset, c + 1 - inset, z);
  const t3 = gridToScreen(r + 1 - inset, c + inset, z);

  ctx.beginPath();
  ctx.moveTo(t0.x, t0.y);
  ctx.lineTo(t1.x, t1.y);
  ctx.lineTo(t2.x, t2.y);
  ctx.lineTo(t3.x, t3.y);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

function drawIsoStar(r: number, c: number, z: number, radScale: number, color: string): void {
  const center = gridToScreen(r + 0.5, c + 0.5, z);
  ctx.save();
  ctx.translate(center.x, center.y);
  if (state.viewMode === 'iso3d') {
    ctx.transform(1, iso.tileH / iso.tileW, -1, iso.tileH / iso.tileW, 0, 0);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  const baseSpan = state.viewMode === 'flat' ? iso.flatCell * 1.15 : iso.tileW;
  const rad = baseSpan * radScale;
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 === 0 ? rad : rad * 0.44;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawIsoDirectionalArrow(
  r: number,
  c: number,
  z: number,
  dir: ArrowDir,
  color: string,
): void {
  const center = gridToScreen(r + 0.5, c + 0.5, z);
  ctx.save();
  ctx.translate(center.x, center.y);
  if (state.viewMode === 'iso3d') {
    ctx.transform(1, iso.tileH / iso.tileW, -1, iso.tileH / iso.tileW, 0, 0);
  }
  const angles: Record<ArrowDir, number> = {
    right: 0,
    down: Math.PI / 2,
    left: Math.PI,
    up: -Math.PI / 2,
  };
  ctx.rotate(angles[dir]);
  const baseSpan = state.viewMode === 'flat' ? iso.flatCell * 1.1 : iso.tileW;
  const s = baseSpan * 0.28;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(s * 0.65, 0);
  ctx.lineTo(-s * 0.3, -s * 0.48);
  ctx.lineTo(-s * 0.12, 0);
  ctx.lineTo(-s * 0.3, s * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPawnToken(
  coord: PawnCoord,
  zBase: number,
  house: HouseSpec,
  highlight = false,
  hopOffset = 0,
  stackScale = 1,
): void {
  const styleId = PAWN_STYLES[state.pawnStyleIdx]?.id ?? 'gamepad3d';
  const isFlat = state.viewMode === 'flat';
  const bounce = highlight ? (isFlat ? 3 : 4 + Math.abs(Math.sin(state.time * 5.8)) * 5) : 0;
  const liftZ = zBase + bounce + hopOffset * 16;
  const groundPt = gridToScreen(coord.r, coord.c, zBase);
  const pt = gridToScreen(coord.r, coord.c, liftZ);
  const unitW = isFlat ? iso.flatCell * 1.15 : iso.tileW;
  const r = Math.max(10, unitW * 0.33) * stackScale;

  ctx.save();

  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(groundPt.x, groundPt.y + (isFlat ? 2 : 1), r * 0.96, r * (isFlat ? 0.96 : 0.55), 0, 0, Math.PI * 2);
  ctx.fill();

  if (highlight) {
    const pulse = 1.14 + 0.24 * Math.sin(state.time * 7);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = house.vivid;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y, r * pulse * 1.15, r * pulse * (isFlat ? 1.15 : 0.68), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  if (styleId === 'gamepad3d') {
    if (!isFlat) {
      const halfSpan = 0.28 * stackScale;
      const cubeH = r * 1.05;
      drawIsoPrism(
        coord.r - halfSpan,
        coord.c - halfSpan,
        coord.r + halfSpan,
        coord.c + halfSpan,
        liftZ,
        liftZ + cubeH,
        {
          topLight: '#ffffff',
          top: house.vivid,
          left: house.main,
          right: house.dark,
          deep: house.deep,
        },
        '#ffffff',
        highlight ? 2.4 : 1.6,
      );
      const topCenter = gridToScreen(coord.r, coord.c, liftZ + cubeH);
      ctx.fillStyle = house.deep;
      ctx.beginPath();
      ctx.ellipse(topCenter.x, topCenter.y, r * 0.58, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      const pr = r * 0.32;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(topCenter.x, topCenter.y - pr * 0.25, pr, Math.PI * 0.82, Math.PI * 2.18, false);
      ctx.lineTo(topCenter.x, topCenter.y + pr * 1.05);
      ctx.closePath();
      ctx.fill();
    } else {
      const discGrad = ctx.createRadialGradient(pt.x - r * 0.3, pt.y - r * 0.3, r * 0.1, pt.x, pt.y, r);
      discGrad.addColorStop(0, '#ffffff');
      discGrad.addColorStop(0.45, house.vivid);
      discGrad.addColorStop(1, house.dark);
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = highlight ? 2.8 : 2.0;
      ctx.stroke();

      ctx.fillStyle = house.deep;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 0.54, 0, Math.PI * 2);
      ctx.fill();

      const pr = r * 0.34;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - pr * 0.24, pr, Math.PI * 0.82, Math.PI * 2.18, false);
      ctx.lineTo(pt.x, pt.y + pr * 1.08);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const baseGrad = ctx.createLinearGradient(pt.x - r, pt.y, pt.x + r, pt.y);
    baseGrad.addColorStop(0, house.dark);
    baseGrad.addColorStop(0.4, house.vivid);
    baseGrad.addColorStop(1, house.main);

    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, r * 0.9, r * (isFlat ? 0.9 : 0.48), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const neckY = pt.y - (isFlat ? r * 0.35 : r * 0.92);
    if (!isFlat) {
      const coneGrad = ctx.createLinearGradient(pt.x - r * 0.75, pt.y, pt.x + r * 0.75, neckY);
      coneGrad.addColorStop(0, house.dark);
      coneGrad.addColorStop(0.35, house.light);
      coneGrad.addColorStop(0.7, house.vivid);
      coneGrad.addColorStop(1, house.main);

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(pt.x - r * 0.74, pt.y - r * 0.04);
      ctx.quadraticCurveTo(pt.x - r * 0.42, pt.y - r * 0.48, pt.x - r * 0.32, neckY);
      ctx.lineTo(pt.x + r * 0.32, neckY);
      ctx.quadraticCurveTo(pt.x + r * 0.42, pt.y - r * 0.48, pt.x + r * 0.74, pt.y - r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const headY = isFlat ? pt.y : neckY - r * 0.38;
    const headR = r * (isFlat ? 0.62 : 0.56);
    const headGrad = ctx.createRadialGradient(pt.x - headR * 0.35, headY - headR * 0.35, headR * 0.1, pt.x, headY, headR);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.38, house.light);
    headGrad.addColorStop(0.8, house.vivid);
    headGrad.addColorStop(1, house.dark);

    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(pt.x, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = highlight ? 2.2 : 1.5;
    ctx.stroke();

    if (styleId === 'royal3d') {
      ctx.fillStyle = '#FFB81C';
      ctx.beginPath();
      ctx.arc(pt.x, headY - (isFlat ? 0 : headR * 0.9), headR * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function draw3DDice(cx: number, cy: number, size: number, value: number, rolling: boolean): void {
  const cur = getCurrentPlayer();
  const house = getHouse(cur.id);
  const canClick = !cur.isBot && state.phase === 'roll';
  const dispVal = rolling ? 1 + (Math.floor(state.time * 24) % 6) : value;

  ctx.save();
  ctx.translate(cx, cy);
  if (rolling) {
    ctx.rotate(Math.sin(state.time * 38) * 0.34);
    const s = 1 + 0.14 * Math.sin(state.time * 45);
    ctx.scale(s, s);
  } else if (canClick) {
    const s = 1 + 0.06 * Math.sin(state.time * 4.5);
    ctx.scale(s, s);
  }

  const isFlat = state.viewMode === 'flat';
  if (isFlat) {
    const s = size * 0.92;
    const hs = s * 0.5;
    drawRoundRect(-hs + 2, -hs + 4, s, s, 10);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fill();

    const dGrad = ctx.createLinearGradient(-hs, -hs, hs, hs);
    dGrad.addColorStop(0, '#ffffff');
    dGrad.addColorStop(1, '#e2e8f0');
    drawRoundRect(-hs, -hs, s, s, 10);
    ctx.fillStyle = dGrad;
    ctx.fill();

    ctx.strokeStyle = canClick ? house.vivid : '#94a3b8';
    ctx.lineWidth = canClick ? 2.6 : 1.5;
    ctx.stroke();

    const pOff = s * 0.24;
    const pipMap: Record<number, ReadonlyArray<readonly [number, number]>> = {
      1: [[0, 0]],
      2: [[-pOff, -pOff], [pOff, pOff]],
      3: [[-pOff, -pOff], [0, 0], [pOff, pOff]],
      4: [[-pOff, -pOff], [pOff, -pOff], [-pOff, pOff], [pOff, pOff]],
      5: [[-pOff, -pOff], [pOff, -pOff], [0, 0], [-pOff, pOff], [pOff, pOff]],
      6: [[-pOff, -pOff], [pOff, -pOff], [-pOff, 0], [pOff, 0], [-pOff, pOff], [pOff, pOff]],
    };
    ctx.fillStyle = dispVal === 6 ? '#e11d48' : '#0f172a';
    for (const [px, py] of pipMap[dispVal] ?? pipMap[6]!) {
      ctx.beginPath();
      ctx.arc(px, py, s * 0.095, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const s = size * 0.54;
  const isoH = s * state.isoTilt;
  const dH = s * 0.78;

  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.beginPath();
  ctx.ellipse(0, dH * 0.55, s * 1.12, isoH * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(-s, -dH * 0.35);
  ctx.lineTo(0, isoH - dH * 0.35);
  ctx.lineTo(0, isoH + dH * 0.45);
  ctx.lineTo(-s, dH * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(0, isoH - dH * 0.35);
  ctx.lineTo(s, -dH * 0.35);
  ctx.lineTo(s, dH * 0.45);
  ctx.lineTo(0, isoH + dH * 0.45);
  ctx.closePath();
  ctx.fill();

  const topGrad = ctx.createLinearGradient(-s, -isoH, s, isoH);
  topGrad.addColorStop(0, '#ffffff');
  topGrad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(0, -isoH - dH * 0.35);
  ctx.lineTo(s, -dH * 0.35);
  ctx.lineTo(0, isoH - dH * 0.35);
  ctx.lineTo(-s, -dH * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = canClick ? house.vivid : '#ffffff';
  ctx.lineWidth = canClick ? 2.4 : 1.5;
  if (canClick) {
    ctx.shadowColor = house.vivid;
    ctx.shadowBlur = 14;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  const pOff = s * 0.42;
  const pipMap: Record<number, ReadonlyArray<readonly [number, number]>> = {
    1: [[0, 0]],
    2: [[-pOff, -pOff], [pOff, pOff]],
    3: [[-pOff, -pOff], [0, 0], [pOff, pOff]],
    4: [[-pOff, -pOff], [pOff, -pOff], [-pOff, pOff], [pOff, pOff]],
    5: [[-pOff, -pOff], [pOff, -pOff], [0, 0], [-pOff, pOff], [pOff, pOff]],
    6: [[-pOff, -pOff], [pOff, -pOff], [-pOff, 0], [pOff, 0], [-pOff, pOff], [pOff, pOff]],
  };

  ctx.save();
  ctx.translate(0, -dH * 0.35);
  ctx.transform(1, isoH / s, -1, isoH / s, 0, 0);
  const pips = pipMap[dispVal] ?? pipMap[6]!;
  ctx.fillStyle = dispVal === 6 ? '#e11d48' : '#0f172a';
  for (const [px, py] of pips) {
    ctx.beginPath();
    ctx.arc(px, py, s * 0.145, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function sendSeatEmoji(seatId: number, emoji: string): void {
  const anchors = [
    gridToScreen(15.6, 7.5, 0),
    gridToScreen(7.5, -0.8, 0),
    gridToScreen(-0.8, 7.5, 0),
    gridToScreen(7.5, 15.8, 0),
  ];
  const anchor = anchors[seatId] ?? anchors[0]!;
  state.floatingEmojis.push({
    emoji,
    x: anchor.x + (Math.random() - 0.5) * 20,
    y: anchor.y - 16,
    vy: -34,
    age: 0,
    life: 1.85,
  });
  sfx.playEmojiPop();
}

function renderLoop(): void {
  const dt = 0.016;
  state.time += dt;

  if (state.movingAnim) {
    const anim = state.movingAnim;
    anim.progress += dt * 7.2;
    if (anim.progress >= 1) {
      anim.progress = 0;
      anim.stepsDone += 1;
      anim.pawn.step = anim.fromStep === -1 ? 0 : anim.fromStep + anim.stepsDone;
      sfx.playHop(anim.stepsDone);
      if (anim.stepsDone >= anim.totalSteps) {
        const donePlayer = anim.player;
        const donePawn = anim.pawn;
        state.movingAnim = null;
        finishPawnMove(donePlayer, donePawn);
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    if (!p) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.alpha -= p.decay * dt;
    if (p.alpha <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.floatingEmojis.length - 1; i >= 0; i -= 1) {
    const em = state.floatingEmojis[i];
    if (!em) continue;
    em.y += em.vy * dt;
    em.age += dt;
    if (em.age >= em.life) state.floatingEmojis.splice(i, 1);
  }

  const w = iso.w;
  const h = iso.h;
  ctx.clearRect(0, 0, w, h);

  if (studioWorldOverride) {
    const elapsed = performance.now() * 0.001;
    renderStudioWorldSpec2D(ctx, w, h, studioWorldOverride, elapsed, elapsed * 10, 0);
  }

  const theme = BOARD_THEMES[state.boardThemeIdx] ?? BOARD_THEMES[0]!;
  const pad = 0.36;

  // Ambient aura
  const centerPt = gridToScreen(7.5, 7.5, 0);
  const auraR = Math.min(w, h) * 0.52;
  const aura = ctx.createRadialGradient(centerPt.x, centerPt.y, auraR * 0.15, centerPt.x, centerPt.y, auraR);
  aura.addColorStop(0, 'rgba(43, 228, 255, 0.14)');
  aura.addColorStop(0.55, 'rgba(178, 75, 243, 0.08)');
  aura.addColorStop(1, 'rgba(7, 9, 15, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(centerPt.x, centerPt.y, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Master board plinth
  const pTop = gridToScreen(-pad, -pad, 0);
  const pRight = gridToScreen(-pad, 15 + pad, 0);
  const pBottom = gridToScreen(15 + pad, 15 + pad, 0);
  const pLeft = gridToScreen(15 + pad, -pad, 0);

  if (state.viewMode === 'flat') {
    const bw = pBottom.x - pTop.x;
    const bh = pBottom.y - pTop.y;
    ctx.save();
    drawRoundRect(pTop.x + 2, pTop.y + 8, bw, bh, 22);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fill();

    drawRoundRect(pTop.x, pTop.y, bw, bh, 22);
    ctx.fillStyle = theme.deck;
    ctx.fill();
    ctx.strokeStyle = theme.rim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  } else {
    const bLeft = gridToScreen(15 + pad, -pad, -iso.boardBaseH);
    const bBottom = gridToScreen(15 + pad, 15 + pad, -iso.boardBaseH);
    const bRight = gridToScreen(-pad, 15 + pad, -iso.boardBaseH);

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.beginPath();
    ctx.moveTo(bLeft.x, bLeft.y + 10);
    ctx.lineTo(bBottom.x, bBottom.y + 14);
    ctx.lineTo(bRight.x, bRight.y + 10);
    ctx.lineTo(pTop.x, pTop.y + 8);
    ctx.closePath();
    ctx.fill();

    const leftGrad = ctx.createLinearGradient(pLeft.x, pLeft.y, bBottom.x, bBottom.y);
    leftGrad.addColorStop(0, '#2BE4FF');
    leftGrad.addColorStop(1, '#1D6EFF');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(pLeft.x, pLeft.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(bBottom.x, bBottom.y);
    ctx.lineTo(bLeft.x, bLeft.y);
    ctx.closePath();
    ctx.fill();

    const rightGrad = ctx.createLinearGradient(pBottom.x, pBottom.y, bRight.x, bRight.y);
    rightGrad.addColorStop(0, '#4f46e5');
    rightGrad.addColorStop(1, '#B24BF3');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(pBottom.x, pBottom.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(bRight.x, bRight.y);
    ctx.lineTo(bBottom.x, bBottom.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.deck;
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // 15x15 track squares
  for (let r = 0; r < 15; r += 1) {
    for (let c = 0; c < 15; c += 1) {
      if ((r < 6 && c < 6) || (r < 6 && c > 8) || (r > 8 && c < 6) || (r > 8 && c > 8)) continue;
      if (r >= 6 && r <= 8 && c >= 6 && c <= 8) continue;

      let fill = (r + c) % 2 === 0 ? theme.cellA : theme.cellB;
      let stroke = theme.cellBorder;
      let arrowDir: ArrowDir | null = null;

      if ((c === 7 && r >= 9 && r <= 13) || (r === 13 && c === 6)) {
        fill = getHouse(0).main;
        stroke = '#ffffff';
      } else if ((r === 7 && c >= 1 && c <= 5) || (r === 6 && c === 1)) {
        fill = getHouse(1).main;
        stroke = '#ffffff';
      } else if ((c === 7 && r >= 1 && r <= 5) || (r === 1 && c === 8)) {
        fill = getHouse(2).main;
        stroke = '#ffffff';
      } else if ((r === 7 && c >= 9 && c <= 13) || (r === 8 && c === 13)) {
        fill = getHouse(3).main;
        stroke = '#ffffff';
      }

      if (r === 14 && c === 7) arrowDir = 'up';
      else if (r === 7 && c === 0) arrowDir = 'right';
      else if (r === 0 && c === 7) arrowDir = 'down';
      else if (r === 7 && c === 14) arrowDir = 'left';

      drawIsoTileDiamond(r, c, iso.tileZ, fill, stroke, 1.0);

      if (arrowDir) {
        const arrowCol =
          arrowDir === 'up'
            ? getHouse(0).dark
            : arrowDir === 'right'
              ? getHouse(1).dark
              : arrowDir === 'down'
                ? getHouse(2).dark
                : getHouse(3).dark;
        drawIsoDirectionalArrow(r, c, iso.tileZ + 0.5, arrowDir, arrowCol);
      }

      const trackIdx = OUTER_TRACK.findIndex((sq) => sq[0] === r && sq[1] === c);
      if (trackIdx !== -1 && SAFE_INDICES.has(trackIdx)) {
        const isStartSq = trackIdx % 13 === 0;
        drawIsoStar(r, c, iso.tileZ + 0.5, 0.25, isStartSq ? '#ffffff' : theme.starColor);
      }
    }
  }

  // Four elevated corner yards
  const yards = [
    { house: getHouse(0), r0: 9.12, c0: 0.12 },
    { house: getHouse(1), r0: 0.12, c0: 0.12 },
    { house: getHouse(2), r0: 0.12, c0: 9.12 },
    { house: getHouse(3), r0: 9.12, c0: 9.12 },
  ];

  for (const { house, r0, c0 } of yards) {
    const yw = 5.76;
    const isActiveTurn = state.phase !== 'over' && getCurrentPlayer().id === house.id;
    const yTopZ = iso.yardH + (isActiveTurn ? 2.5 : 0);

    drawIsoPrism(
      r0,
      c0,
      r0 + yw,
      c0 + yw,
      0,
      yTopZ,
      {
        topLight: house.light,
        top: house.main,
        left: house.dark,
        right: house.deep,
        deep: '#0f172a',
      },
      isActiveTurn ? '#ffffff' : 'rgba(255,255,255,0.55)',
      isActiveTurn ? 2.2 : 1.2,
    );

    const inPad = 0.85;
    if (state.viewMode === 'flat') {
      const tl = gridToScreen(r0 + inPad, c0 + inPad, yTopZ + 0.4);
      const br = gridToScreen(r0 + yw - inPad, c0 + yw - inPad, yTopZ + 0.4);
      drawRoundRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y, 14);
      ctx.fillStyle = theme.cellA;
      ctx.fill();
      ctx.strokeStyle = house.main;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      const ic0 = gridToScreen(r0 + inPad, c0 + inPad, yTopZ + 0.4);
      const ic1 = gridToScreen(r0 + inPad, c0 + yw - inPad, yTopZ + 0.4);
      const ic2 = gridToScreen(r0 + yw - inPad, c0 + yw - inPad, yTopZ + 0.4);
      const ic3 = gridToScreen(r0 + yw - inPad, c0 + inPad, yTopZ + 0.4);

      ctx.beginPath();
      ctx.moveTo(ic0.x, ic0.y);
      ctx.lineTo(ic1.x, ic1.y);
      ctx.lineTo(ic2.x, ic2.y);
      ctx.lineTo(ic3.x, ic3.y);
      ctx.closePath();
      ctx.fillStyle = theme.cellA;
      ctx.fill();
      ctx.strokeStyle = house.main;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    for (const [sr, sc] of house.yardCoords) {
      const pt = gridToScreen(sr + 0.5, sc + 0.5, yTopZ + 0.8);
      const isFlat = state.viewMode === 'flat';
      const rxSock = (isFlat ? iso.flatCell * 1.15 : iso.tileW) * 0.36;
      const rySock = isFlat ? rxSock : iso.tileH * 0.36;

      ctx.fillStyle = house.deep;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 1.5, rxSock * 1.14, rySock * 1.14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = house.vivid;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rxSock * 0.86, rySock * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  // Center 3x3 Home Crown Dais
  const crownZ = iso.yardH * 0.75;
  drawIsoPrism(
    6.08,
    6.08,
    8.92,
    8.92,
    0,
    crownZ,
    {
      topLight: '#1e293b',
      top: '#0f172a',
      left: '#1D6EFF',
      right: '#7e22ce',
      deep: '#050811',
    },
    '#FFB81C',
    1.8,
  );

  const hc0 = gridToScreen(6.1, 6.1, crownZ + 0.4);
  const hc1 = gridToScreen(6.1, 8.9, crownZ + 0.4);
  const hc2 = gridToScreen(8.9, 8.9, crownZ + 0.4);
  const hc3 = gridToScreen(8.9, 6.1, crownZ + 0.4);
  const hMid = gridToScreen(7.5, 7.5, crownZ + 0.4);

  const crownTriangles = [
    { house: getHouse(0), pts: [hc3, hc2, hMid] as const },
    { house: getHouse(1), pts: [hc0, hc3, hMid] as const },
    { house: getHouse(2), pts: [hc0, hc1, hMid] as const },
    { house: getHouse(3), pts: [hc1, hc2, hMid] as const },
  ];
  for (const { house, pts } of crownTriangles) {
    ctx.fillStyle = house.vivid;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Render All Gots (Depth Sorted + Cluster Offsets)
  const movableIds = new Set(
    state.phase === 'select' && !getCurrentPlayer().isBot
      ? state.movablePawns.map((p) => p.id)
      : [],
  );

  interface RenderItem {
    house: HouseSpec;
    coord: PawnCoord;
    baseZ: number;
    hop: number;
    highlight: boolean;
    stackScale: number;
  }

  const cellGroups = new Map<string, RenderItem[]>();
  const renderList: RenderItem[] = [];

  for (const player of state.players) {
    const house = getHouse(player.id);
    for (const pawn of player.pawns) {
      let coord = getPawnGridCoord(player, pawn);
      let hop = 0;

      if (state.movingAnim && state.movingAnim.pawn.id === pawn.id) {
        const anim = state.movingAnim;
        const curStep = anim.fromStep === -1 ? -1 : anim.fromStep + anim.stepsDone;
        const nextStep = anim.fromStep === -1 ? 0 : curStep + 1;
        const cA = getPawnGridCoord(player, { idx: pawn.idx, step: curStep });
        const cB = getPawnGridCoord(player, { idx: pawn.idx, step: nextStep });
        coord = {
          r: cA.r + (cB.r - cA.r) * anim.progress,
          c: cA.c + (cB.c - cA.c) * anim.progress,
          zone: cB.zone,
        };
        hop = Math.sin(anim.progress * Math.PI);
      }

      const baseZ =
        coord.zone === 'yard' ? iso.yardH + 1 : coord.zone === 'crown' ? crownZ + 1 : iso.tileZ + 1;

      const item: RenderItem = {
        house,
        coord,
        baseZ,
        hop,
        highlight: movableIds.has(pawn.id),
        stackScale: 1,
      };
      renderList.push(item);

      if (hop === 0 && (coord.zone === 'track' || coord.zone === 'home')) {
        const key = `${Math.round(coord.r * 10)},${Math.round(coord.c * 10)}`;
        const group = cellGroups.get(key) ?? [];
        group.push(item);
        cellGroups.set(key, group);
      }
    }
  }

  const clusterOffsets: ReadonlyArray<readonly [number, number]> = [
    [-0.18, -0.18],
    [0.18, 0.18],
    [-0.18, 0.18],
    [0.18, -0.18],
  ];
  cellGroups.forEach((group) => {
    if (group.length > 1) {
      group.forEach((item, idx) => {
        const off = clusterOffsets[idx % clusterOffsets.length]!;
        item.coord = {
          ...item.coord,
          r: item.coord.r + off[0],
          c: item.coord.c + off[1],
        };
        item.stackScale = 0.78;
      });
    }
  });

  renderList.sort((a, b) => {
    const depthA = state.viewMode === 'flat' ? a.coord.r : a.coord.r + a.coord.c;
    const depthB = state.viewMode === 'flat' ? b.coord.r : b.coord.r + b.coord.c;
    if (Math.abs(depthA - depthB) > 0.05) return depthA - depthB;
    return a.baseZ - b.baseZ;
  });

  for (const item of renderList) {
    drawPawnToken(item.coord, item.baseZ, item.house, item.highlight, item.hop, item.stackScale);
  }

  // Center 3D Dice
  const dicePt = gridToScreen(7.5, 7.5, crownZ + 12);
  const diceSize = state.viewMode === 'flat' ? Math.max(28, iso.flatCell * 1.35) : Math.max(30, iso.tileW * 1.18);
  draw3DDice(dicePt.x, dicePt.y, diceSize, state.diceValue, state.phase === 'rolling');

  // Corner telemetry pill anchors
  const cornerAnchors =
    state.viewMode === 'flat'
      ? [
          { seatId: 0, pt: gridToScreen(15.7, 3.0, 0) },
          { seatId: 1, pt: gridToScreen(-0.7, 3.0, 0) },
          { seatId: 2, pt: gridToScreen(-0.7, 12.0, 0) },
          { seatId: 3, pt: gridToScreen(15.7, 12.0, 0) },
        ]
      : [
          { seatId: 0, pt: gridToScreen(15.6, 7.5, 0) },
          { seatId: 1, pt: gridToScreen(7.5, -0.8, 0) },
          { seatId: 2, pt: gridToScreen(-0.8, 7.5, 0) },
          { seatId: 3, pt: gridToScreen(7.5, 15.8, 0) },
        ];

  for (const { seatId, pt } of cornerAnchors) {
    const house = getHouse(seatId);
    const player = state.players.find((p) => p.id === seatId);
    const isTurn = state.phase !== 'over' && getCurrentPlayer().id === seatId;
    const pillW = Math.max(66, Math.min(92, w * 0.14));
    const pillH = 22;

    ctx.save();
    drawRoundRect(pt.x - pillW * 0.5, pt.y - pillH * 0.5, pillW, pillH, 10);
    ctx.fillStyle = isTurn ? house.dark : 'rgba(13, 19, 34, 0.85)';
    ctx.fill();
    ctx.strokeStyle = isTurn ? '#ffffff' : house.main;
    ctx.lineWidth = isTurn ? 1.8 : 1.0;
    ctx.stroke();

    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player ? player.name : house.colorName, pt.x, pt.y);
    ctx.restore();
  }

  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const em of state.floatingEmojis) {
    const alpha = Math.max(0, 1 - em.age / em.life);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(em.emoji, em.x, em.y);
    ctx.restore();
  }

  requestAnimationFrame(renderLoop);
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (state.phase === 'over') return;
  const cur = getCurrentPlayer();
  if (cur.isBot) return;

  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  if (state.phase === 'roll') {
    const crownZ = iso.yardH * 0.75;
    const dicePt = gridToScreen(7.5, 7.5, crownZ + 12);
    if (Math.hypot(sx - dicePt.x, sy - dicePt.y) <= Math.max(36, iso.tileW * 1.1)) {
      rollDice();
      return;
    }
  }

  if (state.phase === 'select') {
    for (const pawn of state.movablePawns) {
      const coord = getPawnGridCoord(cur, pawn);
      const baseZ = coord.zone === 'yard' ? iso.yardH + 1 : iso.tileZ + 1;
      const pt = gridToScreen(coord.r, coord.c, baseZ + 6);
      if (Math.hypot(sx - pt.x, sy - pt.y) <= Math.max(24, iso.tileW * 0.55)) {
        executePawnMove(cur, pawn);
        return;
      }
    }
  }
});

function renderEmojiBar(): void {
  const bar = document.getElementById('emojiBar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const em of QUICK_EMOJIS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-pill w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-sm flex items-center justify-center border-0 cursor-pointer';
    btn.textContent = em;
    btn.addEventListener('click', () => {
      sfx.unlock();
      sendSeatEmoji(0, em);
    });
    bar.appendChild(btn);
  }
}

function renderSettingsPickers(): void {
  const mWrap = document.getElementById('modePills');
  if (mWrap) {
    mWrap.innerHTML = '';
    for (const m of MODES) {
      const active = state.mode === m.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-pill px-2.5 h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center border cursor-pointer ${
        active
          ? 'bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] text-slate-950 border-cyan-200'
          : 'bg-slate-800 text-slate-300 border-slate-600/60 hover:border-slate-400'
      }`;
      btn.textContent = m.label;
      btn.addEventListener('click', () => {
        sfx.playHop(1);
        initMatch(m.id);
      });
      mWrap.appendChild(btn);
    }
  }

  const rWrap = document.getElementById('roomPills');
  if (rWrap) {
    rWrap.innerHTML = '';
    for (const rm of ROOM_MODES) {
      const active = state.roomType === rm.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-pill px-2 h-7 rounded-xl text-[11px] font-bold flex items-center justify-center border cursor-pointer ${
        active
          ? 'bg-purple-500/25 text-purple-200 border-purple-400/60'
          : 'bg-slate-800 text-slate-400 border-slate-700/60 hover:text-slate-200'
      }`;
      btn.textContent = rm.label;
      btn.addEventListener('click', () => {
        sfx.playHop(1);
        state.roomType = rm.id;
        if (rm.id === 'private') {
          state.roomCode = `LUDO-${Math.floor(1000 + Math.random() * 9000)}`;
          showToast(`Private Room #${state.roomCode} created!`);
        } else if (rm.id === 'watch') {
          showToast('Spectating AI Match as Guest');
        }
        const codeBtn = document.getElementById('roomCodeBtn');
        const codeLabel = document.getElementById('roomCodeLabel');
        if (codeBtn && codeLabel) {
          if (rm.id !== 'bots') {
            codeBtn.classList.remove('hidden');
            codeBtn.classList.add('inline-flex');
            codeLabel.textContent = `#${state.roomCode}`;
          } else {
            codeBtn.classList.add('hidden');
            codeBtn.classList.remove('inline-flex');
          }
        }
        initMatch(state.mode);
      });
      rWrap.appendChild(btn);
    }
  }

  const vWrap = document.getElementById('viewModePills');
  if (vWrap) {
    vWrap.innerHTML = '';
    for (const vm of VIEW_MODES) {
      const active = state.viewMode === vm.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-pill px-2.5 h-7 rounded-xl text-[11px] font-extrabold flex items-center justify-center border cursor-pointer ${
        active
          ? 'bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] text-slate-950 border-cyan-200'
          : 'bg-slate-800 text-slate-300 border-slate-600/60 hover:border-slate-400'
      }`;
      btn.textContent = vm.label;
      btn.addEventListener('click', () => {
        sfx.playHop(1);
        state.viewMode = vm.id;
        resizeCanvas();
        renderSettingsPickers();
        updateHUD();
        showToast(`View: ${vm.label}`);
      });
      vWrap.appendChild(btn);
    }
  }

  const tiltRow = document.getElementById('tiltControlRow');
  if (tiltRow) {
    tiltRow.style.opacity = state.viewMode === 'iso3d' ? '1' : '0.42';
    tiltRow.style.pointerEvents = state.viewMode === 'iso3d' ? 'auto' : 'none';
  }

  const bWrap = document.getElementById('boardThemeCards');
  if (bWrap) {
    bWrap.innerHTML = '';
    BOARD_THEMES.forEach((b, idx) => {
      const active = state.boardThemeIdx === idx;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-pill p-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
        active
          ? 'bg-cyan-500/20 border-[#2BE4FF] text-white'
          : 'bg-slate-800/80 border-slate-700/70 text-slate-300 hover:border-slate-500'
      }`;
      btn.innerHTML = `<span class="w-3.5 h-3.5 rounded-full flex-shrink-0 border border-white/40" style="background:${b.rim}"></span><span class="font-bold truncate text-xs">${b.name}</span>`;
      btn.addEventListener('click', () => {
        sfx.playHop(1);
        state.boardThemeIdx = idx;
        renderSettingsPickers();
        showToast(`Board: ${b.name}`);
      });
      bWrap.appendChild(btn);
    });
  }

  const pWrap = document.getElementById('pawnStyleCards');
  if (pWrap) {
    pWrap.innerHTML = '';
    PAWN_STYLES.forEach((ps, idx) => {
      const active = state.pawnStyleIdx === idx;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn-pill p-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
        active
          ? 'bg-amber-500/20 border-[#FFB81C] text-white'
          : 'bg-slate-800/80 border-slate-700/70 text-slate-300 hover:border-slate-500'
      }`;
      btn.innerHTML = `<span class="w-3.5 h-3.5 rounded-full flex-shrink-0 bg-gradient-to-br from-[#2BE4FF] to-[#B24BF3]"></span><span class="font-bold truncate text-xs">${ps.name}</span>`;
      btn.addEventListener('click', () => {
        sfx.playHop(1);
        state.pawnStyleIdx = idx;
        renderSettingsPickers();
        showToast(`Gots: ${ps.name}`);
      });
      pWrap.appendChild(btn);
    });
  }
}

function syncAudioUi(): void {
  const muted = adultSound.isMuted();
  getEl<HTMLElement>('soundOnIcon').classList.toggle('hidden', muted);
  getEl<HTMLElement>('soundOffIcon').classList.toggle('hidden', !muted);
  const trackId = cosmicPlaylist.getCurrentTrackId();
  const track = COSMIC_TRACK_PLAYLIST.find((t) => t.id === trackId) ?? COSMIC_TRACK_PLAYLIST[0];
  if (track) {
    getEl<HTMLElement>('trackNameLabel').textContent = track.name;
  }
}

getEl<HTMLButtonElement>('quickViewBtn').addEventListener('click', () => {
  sfx.playHop(1);
  state.viewMode = state.viewMode === 'iso3d' ? 'flat' : 'iso3d';
  resizeCanvas();
  renderSettingsPickers();
  updateHUD();
  showToast(`View: ${state.viewMode === 'iso3d' ? 'Isometric 3D' : 'Flat 2D'}`);
});

getEl<HTMLButtonElement>('rollDiceBtn').addEventListener('click', rollDice);

getEl<HTMLButtonElement>('newMatchBtn').addEventListener('click', () => {
  sfx.playHop(1);
  initMatch(state.mode);
});

getEl<HTMLButtonElement>('settingsBtn').addEventListener('click', () => {
  sfx.playHop(1);
  renderSettingsPickers();
  const modal = getEl<HTMLDivElement>('settingsModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
});

const tiltSlider = document.getElementById('tiltSlider') as HTMLInputElement | null;
if (tiltSlider) {
  tiltSlider.addEventListener('input', (e) => {
    const val = Number((e.target as HTMLInputElement).value) || 56;
    state.isoTilt = val / 100;
    getEl<HTMLElement>('tiltValueLabel').textContent = `${val}%`;
    resizeCanvas();
  });
}

const closeSettings = () => {
  sfx.playHop(1);
  const modal = getEl<HTMLDivElement>('settingsModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};
getEl<HTMLButtonElement>('closeSettingsBtn').addEventListener('click', closeSettings);
getEl<HTMLButtonElement>('doneSettingsBtn').addEventListener('click', closeSettings);

getEl<HTMLButtonElement>('rulesBtn').addEventListener('click', () => {
  sfx.playHop(1);
  const modal = getEl<HTMLDivElement>('rulesModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
});

getEl<HTMLButtonElement>('closeRulesBtn').addEventListener('click', () => {
  sfx.playHop(1);
  const modal = getEl<HTMLDivElement>('rulesModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
});

getEl<HTMLButtonElement>('trackBtn').addEventListener('click', () => {
  sfx.playHop(1);
  const nextTitle = sfx.nextTrack();
  getEl<HTMLElement>('trackNameLabel').textContent = nextTitle;
  const btn = getEl<HTMLButtonElement>('musicBtn');
  const icon = getEl<SVGElement>('musicIcon');
  btn.classList.add('border-cyan-400', 'bg-cyan-500/20');
  icon.classList.add('text-[#2BE4FF]');
  icon.classList.remove('text-slate-400');
  showToast(`Track: ${nextTitle}`);
});

getEl<HTMLButtonElement>('musicBtn').addEventListener('click', () => {
  const active = sfx.toggleMusic();
  const btn = getEl<HTMLButtonElement>('musicBtn');
  const icon = getEl<SVGElement>('musicIcon');
  btn.classList.toggle('border-cyan-400', active);
  btn.classList.toggle('bg-cyan-500/20', active);
  icon.classList.toggle('text-[#2BE4FF]', active);
  icon.classList.toggle('text-slate-400', !active);
  syncAudioUi();
  showToast(active ? `${getEl<HTMLElement>('trackNameLabel').textContent} ON` : 'Music OFF');
});

getEl<HTMLButtonElement>('muteBtn').addEventListener('click', () => {
  adultSound.setMuted(!adultSound.isMuted());
  syncAudioUi();
  if (!adultSound.isMuted()) sfx.playHop(1);
});

getEl<HTMLButtonElement>('modalReplayBtn').addEventListener('click', () => {
  sfx.playHop(1);
  initMatch(state.mode);
});

getEl<HTMLButtonElement>('modalShareBtn').addEventListener('click', () => {
  sfx.playHop(1);
  const text = `GAMEPAD.win • Ludo Arena 3D (${state.mode}) — Room #${state.roomCode} at ${window.location.origin}/board/ludo-arena`;
  void navigator.clipboard?.writeText(text).then(() => {
    showToast('Match invite copied to clipboard!');
  });
});

window.addEventListener(AUDIO_SETTINGS_EVENT, syncAudioUi);
window.addEventListener('resize', resizeCanvas);

function resizeCanvas(): void {
  const wrapper = document.getElementById('canvasWrapper');
  if (!wrapper) return;
  const rect = wrapper.getBoundingClientRect();
  iso.w = Math.max(280, rect.width || window.innerWidth);
  iso.h = Math.max(260, rect.height || window.innerHeight * 0.78);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(iso.w * dpr);
  canvas.height = Math.floor(iso.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (state.viewMode === 'flat') {
    const boardSide = Math.min(iso.w - 40, iso.h - 46);
    iso.flatCell = Math.max(16, boardSide / 15.8);
    iso.tileW = iso.flatCell * 1.15;
    iso.tileH = iso.flatCell * 1.15;
    iso.boardBaseH = 0;
    iso.yardH = 2;
    iso.tileZ = 0;
    iso.originX = iso.w * 0.5;
    iso.originY = iso.h * 0.5;
  } else {
    const tilt = state.isoTilt;
    const scaleW = (iso.w - 40) / 15.8;
    const scaleH = (iso.h - 46) / (15.8 * tilt);
    iso.tileW = Math.max(20, Math.min(54, Math.min(scaleW, scaleH)));
    iso.tileH = iso.tileW * tilt;
    iso.flatCell = iso.tileW * 0.85;
    iso.boardBaseH = Math.max(10, iso.tileW * 0.34);
    iso.yardH = Math.max(5, iso.tileW * 0.16);
    iso.tileZ = Math.max(1.2, iso.tileW * 0.04);

    iso.originX = iso.w * 0.5;
    iso.originY = iso.h * 0.5 - 7.5 * iso.tileH + iso.boardBaseH * 0.35;
  }
}

resizeCanvas();
renderEmojiBar();
syncAudioUi();
initMatch('classic4');
requestAnimationFrame(renderLoop);
