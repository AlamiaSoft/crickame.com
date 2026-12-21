export type SplashPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'OUT_OF_AMMO';

export type SplashTheme =
  | 'sunlit_courtyard'
  | 'tropical_pier'
  | 'alpine_glacier';

export type TableStyle =
  | 'oak_table'
  | 'bistro_round'
  | 'harbor_bench'
  | 'crystal_banquet'
  | 'royal_pedestal';

export type SplashAimMode = 'tap' | 'slingshot';

export type BlockKind =
  | 'wood'
  | 'glass'
  | 'ice'
  | 'stone'
  | 'fruit'
  | 'tnt'
  | 'duck'
  | 'jar_target';

export type AmmoKind = 'iron' | 'bomb';

export type CameraPreset = 'aim' | 'side' | 'overview';

export interface BlockPlacement {
  kind: BlockKind;
  x: number;
  y: number; // bottom resting height above tabletop (0 = sits flush on table top)
  z: number;
  w: number;
  h: number;
  d: number;
  rotY?: number;
}

export interface SplashLevelDef {
  id: number;
  name: string;
  subtitle: string;
  theme: SplashTheme;
  tableStyle: TableStyle;
  tableName: string;
  ammo: number;
  bombAmmo: number; // explosive splash balls available
  threeStarAmmoLeft: number; // remaining shots needed for 3 stars
  hint: string;
  blocks: BlockPlacement[];
}

export interface SplashLevelRecord {
  stars: number; // 0..3
  bestScore: number;
}

export interface SplashProgress {
  version: number;
  unlockedLevel: number; // 1..8
  aimMode: SplashAimMode;
  records: Record<number, SplashLevelRecord>;
}

export interface SplashHudSnapshot {
  phase: SplashPhase;
  levelId: number;
  levelName: string;
  levelSubtitle: string;
  levelHint: string;
  theme: SplashTheme;
  tableStyle: TableStyle;
  tableName: string;
  aimMode: SplashAimMode;
  score: number;
  targetsTotal: number;
  targetsRemaining: number;
  ammoRemaining: number;
  ammoMax: number;
  bombAmmoRemaining: number;
  selectedAmmo: AmmoKind;
  yawDeg: number;
  pitchDeg: number;
  powerPct: number;
  cameraPreset: CameraPreset;
  isAiming: boolean;
  shotInFlight: boolean;
  chainCount: number;
  earnedStars: number;
  hasNextLevel: boolean;
  extraAmmoUsed: boolean;
  bannerText: string | null;
}
