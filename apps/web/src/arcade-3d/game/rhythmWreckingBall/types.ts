export const WORLD_W = 1280;
export const WORLD_H = 720;
export const BELT_Y = 582;
export const BELT_START_X = 304;
export const DANGER_X = 346;
export const TURRET_X = 172;
export const TURRET_Y = 448;
export const MAX_SHIELDS = 3;

export type RhythmMode = 'tracks' | 'daily' | 'endless';
export type RhythmPhase = 'ready' | 'playing' | 'paused' | 'victory' | 'defeat';

export type StackBlockStyle = 'cyan' | 'amber' | 'violet' | 'basalt' | 'armored' | 'bass_core';
export type BallShotKind = 'auto' | 'synced' | 'shockwave';
export type BeatRating = 'DOWNBEAT SHOCKWAVE!' | 'PERFECT BEAT' | 'GOOD SYNC' | 'OFF-BEAT';

export interface TrackSpec {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  bpm: number;
  beltSpeed: number;
  totalWaves: number;
  /** Beats between each incoming stacked formation */
  beatsPerWave: number;
  accentColor: string;
  /** MIDI root notes for a 4-bar upbeat bass/chord loop */
  bassNotes: number[];
  leadNotes: number[];
  starThresholds: [number, number, number];
}

export interface StackBlockRuntime {
  id: number;
  stackId: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  style: StackBlockStyle;
  hp: number;
  maxHp: number;
  mass: number;
  /** True while riding steadily on the conveyor belt */
  onBelt: boolean;
  /** True once knocked off / flying / falling — eligible for Gold Coin conversion */
  toppled: boolean;
  /** True when armored against light auto-pulse shots (requires on-beat or Downbeat Shockwave) */
  armored: boolean;
  /** Visual highlight when struck by shockwave ring */
  shockGlow: number;
  hitFlash: number;
  destroyed: boolean;
}

export interface RhythmBallRuntime {
  id: number;
  kind: BallShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  age: number;
  active: boolean;
  shockwaveTriggered: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface ShockRingFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
  delay: number;
}

export interface GoldCoinFx {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  value: number;
  age: number;
  maxAge: number;
  collected: boolean;
}

export interface DebrisParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  angVel: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface RhythmCalloutFx {
  id: number;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface RhythmHudSnapshot {
  mode: RhythmMode;
  phase: RhythmPhase;
  trackId: string;
  trackIndex: number;
  trackCount: number;
  trackTitle: string;
  trackSubtitle: string;
  bpm: number;
  waveCurrent: number;
  waveTotal: number;
  shields: number;
  maxShields: number;
  score: number;
  goldCoins: number;
  bestScore: number;
  starsEarned: number;
  starThresholds: [number, number, number];
  /** Beat streak & Gold Midas Combo Meter */
  beatStreak: number;
  bestStreakThisRun: number;
  comboMeter: number; // 0..100
  goldRushActive: boolean;
  coinMultiplier: number;
  shockwavesFired: number;
  blocksToppled: number;
  /** Live beat clock telemetry for beat highway UI */
  beatInBar: number; // 0 = DOWNBEAT, 1, 2, 3
  beatPhase: number; // 0..1 within current beat
  nextDownbeatProgress: number; // 0..1 toward next Beat 1
  lastRating: BeatRating | '';
  lastRatingSeq: number;
  muted: boolean;
  outcomeBanner: string;
}

export interface RhythmRenderSnapshot {
  phase: RhythmPhase;
  time: number;
  aimAngle: number;
  turretRecoil: number;
  beatInBar: number;
  beatPhase: number;
  beatPulse: number; // 1 -> 0 punch right on each beat
  downbeatPulse: number; // 1 -> 0 punch right on Beat 1
  beltOffset: number;
  goldRushActive: boolean;
  comboMeter: number;
  beatStreak: number;
  eqBars: number[];
  blocks: StackBlockRuntime[];
  balls: RhythmBallRuntime[];
  shockRings: ShockRingFx[];
  coins: GoldCoinFx[];
  particles: DebrisParticleFx[];
  callouts: RhythmCalloutFx[];
  dangerFlash: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
}

export interface RhythmSaveProfile {
  starsByTrack: Record<string, number>;
  bestScoreByTrack: Record<string, number>;
  bestOverallScore: number;
  totalGoldCoins: number;
  bestStreakEver: number;
  bestEndlessWave: number;
  dailyCompletedDate: string;
  dailyBestScore: number;
}
