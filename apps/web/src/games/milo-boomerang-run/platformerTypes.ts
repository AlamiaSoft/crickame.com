import type {
  TrickshotCastId,
  TrickshotWorldId,
} from '../trickshot-core/worldCastCatalog';

export type PlatformerPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'STAGE_FAILED';

export type BoomerangFlightState =
  | 'READY'
  | 'OUTBOUND'
  | 'HOVERING'
  | 'RETURNING';

export type PlatformerThrowMode = 'arc' | 'orbit' | 'lob';

export interface PlatformRectDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'solid' | 'oneway' | 'grate';
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  speed: number;
  phase?: number;
}

export interface SpikeZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformerEnemyKind = 'scout' | 'shield' | 'jumper';

export interface PlatformerEnemyDef {
  x: number;
  y: number;
  kind: PlatformerEnemyKind;
  patrolMinX: number;
  patrolMaxX: number;
  speed?: number;
  facing?: 1 | -1;
}

export interface CollectibleDef {
  x: number;
  y: number;
  kind: 'coin' | 'key';
}

export interface PlatformerLevelDef {
  id: number;
  name: string;
  chapterLabel: string;
  worldWidth: number;
  worldHeight: number;
  spawn: { x: number; y: number };
  exit: { x: number; y: number };
  parTimeSec: number;
  hint: string;
  platforms: PlatformRectDef[];
  movingPlatforms: MovingPlatformDef[];
  spikes: SpikeZoneDef[];
  enemies: PlatformerEnemyDef[];
  collectibles: CollectibleDef[];
}

export interface PlatformerProgress {
  bestStars: Record<number, number>;
  bestTimes: Record<number, number>;
  goldMedals: number;
  clearedCount: number;
}

export interface PlatformerHudSnapshot {
  phase: PlatformerPhase;
  worldId: TrickshotWorldId;
  castId: TrickshotCastId;
  levelId: number;
  levelName: string;
  chapterLabel: string;
  hint: string;
  hp: number;
  maxHp: number;
  keysCollected: number;
  keysTotal: number;
  coinsCollected: number;
  coinsTotal: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  score: number;
  elapsedSec: number;
  parTimeSec: number;
  catchStreak: number;
  bestCatchStreak: number;
  boomerangState: BoomerangFlightState;
  throwMode: PlatformerThrowMode;
  hoverRatio: number;
  zipReady: boolean;
  earnedStars: number;
  gotGoldTime: boolean;
  hasNextLevel: boolean;
  totalLevels: number;
  bannerText: string | null;
}

export interface PlatformerClearPayload {
  levelId: number;
  stars: number;
  elapsedSec: number;
  gotGoldTime: boolean;
}
