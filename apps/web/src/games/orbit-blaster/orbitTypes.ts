export type OrbitPhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export interface OrbitProgress {
  bestStage: number;
  bestScore: number;
  totalNearMisses: number;
  bossesShattered: number;
}

export interface OrbitHudSnapshot {
  phase: OrbitPhase;
  stage: number;
  isBossStage: boolean;
  bossName: string | null;
  coreHp: number;
  coreMaxHp: number;
  score: number;
  bestScore: number;
  nearMissCount: number;
  streak: number;
  reverseWarning: boolean;
  bannerText: string | null;
}
