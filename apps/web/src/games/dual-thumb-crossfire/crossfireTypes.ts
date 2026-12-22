export type CrossfirePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export interface SeededCrossfireChart {
  id: number;
  name: string;
  chapter: number;
  startBpm: number;
  peakBpm: number;
  targetClears: number;
  heavyChance: number;
  sprinterChance: number;
  doubleBeatChance: number;
  tagline: string;
}

export interface CrossfireStats {
  bestScore: number;
  bestCombo: number;
  peakBpm: number;
  totalDeadCenters: number;
  runsPlayed: number;
}

export interface CrossfireHudSnapshot {
  phase: CrossfirePhase;
  stageId: number | null;
  stageName: string;
  targetClears: number;
  hasNextStage: boolean;
  score: number;
  bestScore: number;
  hp: number;
  maxHp: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  bpm: number;
  wave: number;
  enemiesCleared: number;
  deadCenters: number;
  offCenterClashes: number;
  missedClashes: number;
  feverCharge: number; // 0..100
  feverActive: boolean;
  lastCallout: string;
  panicHeadline: string;
  stats: CrossfireStats;
}
