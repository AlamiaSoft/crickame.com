export type RicochetPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'REPLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'STAGE_FAILED';

export type RicochetBiome = 'steel_vault' | 'prism_mirrors' | 'cyber_chamber';

export interface WallSegment {
  x1: number; // normalized arena coordinates (0..1)
  y1: number;
  x2: number;
  y2: number;
  kind?: 'steel' | 'prism' | 'moving';
  /** Optional oscillation for moving barriers */
  moveDx?: number;
  moveDy?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface SniperTargetDef {
  x: number; // normalized 0..1
  y: number;
  radius?: number;
  patrolDx?: number;
  patrolDy?: number;
  patrolSpeed?: number;
}

export interface RicochetLevelDef {
  id: number;
  name: string;
  biome: RicochetBiome;
  biomeLabel: string;
  shooter: { x: number; y: number };
  maxShots: number;
  maxBounces: number;
  hint: string;
  walls: WallSegment[];
  targets: SniperTargetDef[];
}

export interface RicochetProgress {
  highestUnlocked: number;
  bestStars: Record<number, number>;
  oneShotClears: number;
}

export interface RicochetHudSnapshot {
  phase: RicochetPhase;
  levelId: number;
  levelName: string;
  biome: RicochetBiome;
  biomeLabel: string;
  hint: string;
  shotsLeft: number;
  maxShots: number;
  targetsRemaining: number;
  targetsTotal: number;
  lastShotBounces: number;
  lastShotKills: number;
  earnedStars: number;
  isOneShotClear: boolean;
  canReplay: boolean;
  isRecordingClip: boolean;
  slowMoActive: boolean;
  hasNextLevel: boolean;
  totalLevels: number;
  bannerText: string | null;
}
