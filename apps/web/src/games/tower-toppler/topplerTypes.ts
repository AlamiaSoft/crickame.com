export type TopplerPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'OUT_OF_AMMO';

export type TopplerAimMode = 'tap' | 'slingshot';

export type ProjectileSkinId = 'iron' | 'bowling' | 'tnt_crate' | 'black_hole';

export type BlockColorTag = 'crimson' | 'cyan' | 'amber' | 'violet' | 'steel';

export type TableMotionMode =
  | 'cw'
  | 'ccw'
  | 'still'
  | 'vertical_bob'
  | 'reverse_spin'
  | 'bob_and_spin';

export interface ProjectileSkinDef {
  id: ProjectileSkinId;
  name: string;
  tagline: string;
  unlockClears: number;
  mass: number;
  radius: number;
  accentHex: string;
}

export interface TowerBlockSpec {
  /** Local offset relative to turntable center (0, 0, -7.2) */
  lx: number;
  ly: number; // bottom height above pedestal surface (0 = flush on pedestal)
  lz: number;
  w: number;
  h: number;
  d: number;
  color: BlockColorTag;
  isWeakPoint?: boolean;
}

export interface TopplerLevelDef {
  id: number;
  name: string;
  subtitle: string;
  ammo: number;
  tableMotion: TableMotionMode;
  tableMotionLabel: string;
  spinSpeed: number; // rad/s magnitude
  reverseSpinInterval?: number; // seconds before reversing rotation
  bobAmplitude?: number; // meters up/down
  bobSpeed?: number; // rad/s vertical oscillation
  targetLineY: number; // every block center must drop below this height!
  hint: string;
  blocks: TowerBlockSpec[];
}

export interface TopplerProgress {
  clearsCount: number;
  bestStars: Record<number, number>;
  selectedSkin: ProjectileSkinId;
  aimMode: TopplerAimMode;
}

export interface TopplerHudSnapshot {
  phase: TopplerPhase;
  levelId: number;
  levelName: string;
  levelSubtitle: string;
  tableMotion: TableMotionMode;
  tableMotionLabel: string;
  hint: string;
  aimMode: TopplerAimMode;
  selectedSkin: ProjectileSkinId;
  ammoLeft: number;
  ammoMax: number;
  blocksAboveLine: number;
  blocksTotal: number;
  weakPointsLeft: number;
  score: number;
  chainBonusCount: number;
  earnedStars: number;
  hasNextLevel: boolean;
  bannerText: string | null;
}
