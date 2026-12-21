export type MelaPhase =
  | 'STALL_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_CLEAR'
  | 'OUT_OF_PELLETS';

export type BoardTargetKind =
  | 'balloon'
  | 'gold_balloon'
  | 'pin'
  | 'rocket'
  | 'duck'
  | 'robot'
  | 'cap'
  | 'bell';

export type TargetMotionKind = 'pinned' | 'pendulum' | 'wheel';

export interface BoardTarget {
  id: number;
  kind: BoardTargetKind;
  /** Normalized position inside the wooden board rect (0..1, 0..1) */
  bx: number;
  by: number;
  /** Live rendered normalized coordinates after pendulum/wheel motion */
  x: number;
  y: number;
  radius: number; // px at scale 1
  color: string;
  accentColor: string;
  hp: number;
  maxHp: number;
  motion: TargetMotionKind;
  motionPhase: number;
  motionAmp: number;
  motionSpeed: number;
  /** For wheel motion: center and normalized orbit radius */
  wheelCx?: number;
  wheelCy?: number;
  wheelR?: number;
  wheelAngle?: number;
  hitFlash: number;
  popped: boolean;
  /** Decorative shelf line drawn underneath standing plastic toys */
  hasShelf?: boolean;
}

export interface FallingToy {
  id: number;
  kind: BoardTargetKind;
  x: number; // canvas px
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
  accentColor: string;
  scale: number;
  life: number;
}

export interface PelletHole {
  bx: number; // normalized inside board 0..1
  by: number;
  isHit: boolean;
}

export interface MelaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  gravity: number;
  kind: 'latex' | 'spark' | 'wood' | 'confetti';
}

export interface MelaCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MelaPrizeDef {
  id: string;
  name: string;
  tier: 'classic' | 'grand';
  valueLabel: string;
  description: string;
  accentHex: string;
}

export interface BoardTargetSpec {
  kind: BoardTargetKind;
  bx: number;
  by: number;
  motion: TargetMotionKind;
  colorIndex?: number;
  variant?: boolean;
  motionAmp?: number;
  motionSpeed?: number;
  motionPhase?: number;
  wheelCx?: number;
  wheelCy?: number;
  wheelR?: number;
  wheelAngle?: number;
  hasShelf?: boolean;
}

export interface BoardTierDef {
  id: number;
  chapter: number;
  chapterName: string;
  name: string;
  subtitle: string;
  formationLabel: string;
  feeTokens: 5 | 10;
  pellets: number;
  clearTokens: number;
  prizeId: string;
  difficultyLabel: string;
  hasSpinnerWheel?: boolean;
  wheelCenterY?: number;
  wheelOrbitR?: number;
  wheelSpeed?: number;
  breezeStrength: number;
  layoutKind:
    | 'gali_classic'
    | 'bazaar_evening'
    | 'toy_rack'
    | 'pendulum_stall'
    | 'charkha_wheel'
    | 'grand_mela'
    | 'seeded';
  targetSpecs: BoardTargetSpec[];
}

export interface SeededMelaBoardsFile {
  game: 'melashot';
  seed: string;
  generatedAt: string;
  count: number;
  boards: BoardTierDef[];
}

export interface MelaProfile {
  version: number;
  tokens: number;
  totalClears: number;
  totalTargetsHit: number;
  bestScore: number;
  unlockedPrizes: string[];
  boardClears: Record<number, number>;
}

export interface MelaHudSnapshot {
  phase: MelaPhase;
  boardId: number;
  boardName: string;
  feeTokens: 5 | 10;
  clearTokens: number;
  pelletsLeft: number;
  pelletsMax: number;
  targetsRemaining: number;
  targetsTotal: number;
  score: number;
  streak: number;
  shotsFired: number;
  shotsHit: number;
  bonusTokensEarned: number;
  steadyRatio: number; // 0..1 how steady the rifle aim is
  reloading: boolean;
  extraPelletsUsed: boolean;
  fullClear: boolean;
  wonPrize: MelaPrizeDef | null;
  prizeWasNew: boolean;
  payoutTokens: number;
  bannerText: string | null;
}
