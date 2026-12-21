export type SplashPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'OUT_OF_AMMO';

export type SplashTheme =
  | 'sunlit_courtyard'
  | 'tropical_pier'
  | 'alpine_glacier'
  | 'sunset_rooftop'
  | 'bamboo_garden'
  | 'volcanic_caldera'
  | 'neon_skydock'
  | 'starlight_oasis';

export type TableStyle =
  | 'oak_table'
  | 'bistro_round'
  | 'hex_pavilion'
  | 'harbor_bench'
  | 'twin_pier'
  | 'turntable_lazy'
  | 'seesaw_plank'
  | 'slider_barge'
  | 'crystal_banquet'
  | 'royal_pedestal';

export type TableDynamicKind = 'static' | 'turntable' | 'seesaw' | 'slider';

export type BlockShape = 'box' | 'cylinder' | 'sphere' | 'wedge';

export type SplashAimMode = 'tap' | 'slingshot';

export type BlockKind =
  | 'balsa'
  | 'glass'
  | 'fruit'
  | 'wood'
  | 'ice'
  | 'brick'
  | 'rubber'
  | 'stone'
  | 'steel'
  | 'tnt'
  | 'duck'
  | 'jar_target';

export type AmmoKind = 'iron' | 'bomb';

export type CameraPreset = 'aim' | 'side' | 'overview';

export interface BlockPlacement {
  kind: BlockKind;
  shape?: BlockShape;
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
  chapter?: number;
  name: string;
  subtitle: string;
  theme: SplashTheme;
  biomeName?: string;
  tableStyle: TableStyle;
  tableName: string;
  dynamicKind?: TableDynamicKind;
  dynamicSpeed?: number;
  ammo: number;
  bombAmmo: number;
  threeStarAmmoLeft: number;
  hint: string;
  blocks: BlockPlacement[];
}

export interface SplashLevelRecord {
  stars: number; // 0..3
  bestScore: number;
}

export interface SplashProgress {
  version: number;
  unlockedLevel: number; // 1..12000
  aimMode: SplashAimMode;
  records: Record<number, SplashLevelRecord>;
}

export interface SplashHudSnapshot {
  phase: SplashPhase;
  levelId: number;
  totalStages: number;
  levelName: string;
  levelSubtitle: string;
  levelHint: string;
  theme: SplashTheme;
  biomeName: string;
  tableStyle: TableStyle;
  tableName: string;
  dynamicKind: TableDynamicKind;
  materialTags: string[];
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
