import type { TrickshotCastId, TrickshotWorldId } from './worldCastCatalog';

export type TrickshotGameId =
  | 'whistle'
  | 'prism'
  | 'portal'
  | 'boomerang'
  | 'bladeboomerang'
  | 'pinball'
  | 'sonar';

export type PortalPlacementMode = 'shoot' | 'placeA' | 'placeB';
export type BoomerangArcStyle = 'narrow' | 'normal' | 'wide';

export type TrickshotPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'REPLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'STAGE_FAILED';

export type BeamColor = 'white' | 'red' | 'cyan' | 'gold';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ArenaRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TrickshotWallDef {
  x1: number; // normalized 0..1
  y1: number;
  x2: number;
  y2: number;
  kind?: 'steel' | 'mirror' | 'moving' | 'wood';
  moveDx?: number;
  moveDy?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface TrickshotTargetDef {
  x: number; // normalized 0..1
  y: number;
  radius?: number;
  /** Prism Break: target only shatters when hit by matching color (or white/any if omitted) */
  colorLock?: BeamColor;
  /** Portal Bankshot / Boomerang: requires overcharged or return-sweep hit to crack armor */
  armored?: boolean;
  /** Pinball Escalator: minimum escalation power level required to shatter (1..3) */
  requiredPower?: number;
  patrolDx?: number;
  patrolDy?: number;
  patrolSpeed?: number;
}

export interface TrickshotPrismDef {
  x: number; // normalized 0..1
  y: number;
  radius?: number;
  /** Output split colors & spread angles (degrees relative to incoming heading) */
  outputs: Array<{ color: BeamColor; angleOffsetDeg: number }>;
  /** Optional slow rotation speed (rad/s) for dynamic prisms */
  spinSpeed?: number;
}

export interface TrickshotPortalPairDef {
  id: string;
  label: string; // 'A' | 'B'
  ax: number; // Portal A center (normalized 0..1)
  ay: number;
  aAngleDeg: number; // Outward normal direction in degrees
  bx: number; // Portal B center (normalized 0..1)
  by: number;
  bAngleDeg: number;
  radius?: number; // normalized width half-span
  colorA: string;
  colorB: string;
  /** Optional rail motion for Portal B */
  moveBDx?: number;
  moveBDy?: number;
  moveBSpeed?: number;
}

export interface TrickshotBumperDef {
  x: number; // normalized 0..1
  y: number;
  radius?: number; // normalized
  boostMult?: number;
  color?: string;
}

export interface TrickshotLevelDef {
  id: number;
  gameId: TrickshotGameId;
  name: string;
  chapterLabel: string;
  shooter: Vec2;
  maxShots: number;
  maxBounces: number;
  /** Whistle Arrow: max mid-flight redirects allowed per arrow */
  maxRedirects?: number;
  /** Boomerang: suggested initial curve direction (1 = clockwise/right, -1 = counter-clockwise/left) */
  defaultCurveDir?: 1 | -1;
  /** Sonar Sniper: number of active sonar scan pings allowed per stage */
  sonarPings?: number;
  hint: string;
  walls: TrickshotWallDef[];
  targets: TrickshotTargetDef[];
  prisms?: TrickshotPrismDef[];
  portals?: TrickshotPortalPairDef[];
  bumpers?: TrickshotBumperDef[];
}

export interface TrickshotProgress {
  bestStars: Record<number, number>;
  oneShotClears: number;
  clearedCount: number;
}

export interface TrickshotHudSnapshot {
  gameId: TrickshotGameId;
  worldId: TrickshotWorldId;
  castId: TrickshotCastId;
  phase: TrickshotPhase;
  levelId: number;
  levelName: string;
  chapterLabel: string;
  hint: string;
  shotsLeft: number;
  maxShots: number;
  targetsRemaining: number;
  targetsTotal: number;
  lastShotBounces: number;
  lastShotKills: number;
  /** Whistle Arrow live redirect prompt */
  redirectActive: boolean;
  redirectTimeRatio: number; // 0..1
  redirectsLeft: number;
  whistleChainCount: number;
  whistleCanTrigger: boolean;
  /** Prism Break / Portal Bankshot live indicators */
  activeBeamsCount: number;
  portalJumpsMade: number;
  portalMode: PortalPlacementMode;
  customPortalsActive: boolean;
  /** Boomerang & Blade Boomerang live controls & telemetry */
  boomerangCurveDir: 1 | -1;
  boomerangArcStyle: BoomerangArcStyle;
  boomerangReturning: boolean;
  catchesMade: number;
  bladeSplitAvailable: boolean;
  bladeSplitsUsed: number;
  woodWallsShredded: number;
  /** Pinball Escalator live power & bumper stats */
  escalationLevel: number;
  bumpersHit: number;
  /** Sonar Sniper live ping controls */
  sonarPingsLeft: number;
  sonarMaxPings: number;
  earnedStars: number;
  isOneShotClear: boolean;
  canReplay: boolean;
  isRecordingClip: boolean;
  slowMoActive: boolean;
  hasNextLevel: boolean;
  totalLevels: number;
  bannerText: string | null;
}

export interface TrickshotClearPayload {
  gameId: TrickshotGameId;
  levelId: number;
  stars: number;
  isOneShot: boolean;
}
