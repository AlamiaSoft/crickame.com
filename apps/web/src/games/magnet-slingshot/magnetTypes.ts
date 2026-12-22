export type MagnetPhase =
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'OUT_OF_MOVES';

export type Polarity = 'north' | 'south';

export type ObstacleKind = 'wall' | 'hazard_pit' | 'bumper';

export interface MagnetObstacle {
  kind: ObstacleKind;
  /** Logical world coords in 1000 x 620 arena */
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
}

export interface FieldOrbSpec {
  x: number;
  y: number;
  polarity: Polarity;
  /** Fixed anchor magnets don't move; dynamic orbs can be slingshotted into targets */
  anchored?: boolean;
  strength?: number;
  radius?: number;
}

export interface MagnetTargetSpec {
  x: number;
  y: number;
  polarity?: Polarity | 'neutral';
  radius?: number;
}

export interface MagnetLevelDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  isDaily?: boolean;
  dailyDate?: string;
  parMoves: number;
  maxMoves: number;
  launcher: { x: number; y: number };
  defaultPolarity: Polarity;
  obstacles: MagnetObstacle[];
  fieldOrbs: FieldOrbSpec[];
  targets: MagnetTargetSpec[];
  hint: string;
}

export interface DailyLeaderboardEntry {
  id: string;
  name: string;
  moves: number;
  score: number;
  date: string;
  isPlayer?: boolean;
}

export interface MagnetProgress {
  bestMoves: Record<string, number>;
  dailyEntries: Record<string, DailyLeaderboardEntry[]>;
  megaClears: number;
  totalTargetsCleared: number;
}

export interface MagnetHudSnapshot {
  phase: MagnetPhase;
  levelId: string;
  levelIndex: number;
  levelName: string;
  levelSubtitle: string;
  isDaily: boolean;
  dailyDate: string;
  hint: string;
  polarity: Polarity;
  movesUsed: number;
  parMoves: number;
  maxMoves: number;
  targetsRemaining: number;
  targetsTotal: number;
  shotInFlight: boolean;
  lastChainCount: number;
  wasMegaClear: boolean;
  score: number;
  starsEarned: number;
  progress: MagnetProgress;
  leaderboard: DailyLeaderboardEntry[];
}
