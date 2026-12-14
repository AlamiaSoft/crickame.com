export type StackMode = 'TOWERS' | 'ENDLESS';

export type StackPhase = 'READY' | 'PLAYING' | 'COLLAPSED' | 'VICTORY';

export type BlockMaterial = 'CYAN' | 'AMBER' | 'ICE' | 'GOLD' | 'MAGNET' | 'VELVET';

export interface StackBlockSpec {
  /** Horizontal center offset relative to tower center (0) */
  x: number;
  /** Block width in board coordinates */
  w: number;
  material: BlockMaterial;
}

export interface StackLayerSpec {
  blocks: StackBlockSpec[];
}

export interface StackTowerDef {
  index: number;
  name: string;
  subtitle: string;
  tip: string;
  layers: StackLayerSpec[];
}

export interface StackBlock {
  id: number;
  /** Logical floor index from bottom (0 = resting on pedestal) */
  row: number;
  /** Horizontal offset from tower centerline when stacked */
  x: number;
  w: number;
  h: number;
  material: BlockMaterial;
  mass: number;
  friction: number;
  state: 'STACKED' | 'SNAPPING' | 'TUMBLING';
  /** World coordinates used when SNAPPING or TUMBLING, and updated each frame for hit-testing */
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  snapDir: -1 | 1;
  flash: number;
  alpha: number;
}

export interface StackSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  square?: boolean;
}

export interface StackCallout {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface CrownState {
  /** World X/Y & angle (tracks top of tower while intact, full rigid-body during collapse) */
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  wobble: number;
  detached: boolean;
  landedOnPedestal: boolean;
  sparklePhase: number;
}

export interface StackProfile {
  bestScore: number;
  bestEndlessFloors: number;
  bestCombo: number;
  totalClutchSaves: number;
  starsByTower: Record<number, number>;
}

/** Compact visual snapshot stored in a 4-second circular buffer for instant Highlight Replay & Video Export */
export interface HighlightBlockSnap {
  wx: number;
  wy: number;
  w: number;
  h: number;
  angle: number;
  material: BlockMaterial;
  state: 'STACKED' | 'SNAPPING' | 'TUMBLING';
  flash: number;
  alpha: number;
}

export interface HighlightAudioCue {
  kind: 'SNAP' | 'DROP' | 'CLUTCH_SAVE' | 'MAGNET' | 'COLLAPSE' | 'VICTORY';
  param?: number;
  material?: BlockMaterial;
}

export interface HighlightFrame {
  blocks: HighlightBlockSnap[];
  crown: {
    wx: number;
    wy: number;
    angle: number;
    landedOnPedestal: boolean;
  };
  sparks: { x: number; y: number; size: number; color: string; alpha: number; square?: boolean }[];
  callouts: { x: number; y: number; text: string; subtext?: string; color: string; alpha: number; scale: number }[];
  cameraY: number;
  leanRatio: number;
  slowMoActive: boolean;
  combo: number;
  score: number;
  floorsCleared: number;
  audioCue?: HighlightAudioCue;
}
