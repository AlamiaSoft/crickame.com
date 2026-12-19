export type BrickKind = 'normal' | 'bonus' | 'gold' | 'nova' | 'prism' | 'beam' | 'pad';

export type BrickShape = 'rect' | 'diamond' | 'circle' | 'wide';

export interface BrickItBrick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: BrickKind;
  shape: BrickShape;
  hp: number;
  maxHp: number;
  alive: boolean;
  colorIndex: number;
}

export interface BrickItBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  attached: boolean;
}

export interface BrickItPaddle {
  x: number; // center x in logical world units
  y: number;
  width: number;
  height: number;
}

export interface BrickItWingPads {
  charges: number;
  maxCharges: number;
  width: number;
  offsetX: number;
}

export interface BrickItBeamFlash {
  y: number;
  color: string;
  ttl: number;
}

export interface BrickItConfig {
  worldWidth: number;
  worldHeight: number;
  lives: number;
  baseSpeed: number;
  totalLevels: number;
}

export type BrickItPhase = 'READY' | 'PLAYING' | 'LEVEL_CLEAR' | 'GAME_OVER' | 'VICTORY';

export interface BrickItHitEvent {
  type:
    | 'brick'
    | 'brick_break'
    | 'paddle'
    | 'wall'
    | 'life_lost'
    | 'level_clear'
    | 'victory'
    | 'game_over'
    | 'magic_nova'
    | 'magic_prism'
    | 'magic_beam'
    | 'wing_pad_unlock'
    | 'wing_pad_bounce';
  x?: number;
  y?: number;
  points?: number;
  combo?: number;
  chainCount?: number;
  rowY?: number;
}

export interface BrickItState {
  phase: BrickItPhase;
  level: number;
  stageName: string;
  score: number;
  lives: number;
  combo: number;
  maxCombo: number;
  bricksBroken: number;
  bricksRemaining: number;
  elapsedSeconds: number;
  paddle: BrickItPaddle;
  ball: BrickItBall;
  extraBalls: BrickItBall[];
  pierceTimer: number;
  wingPads: BrickItWingPads;
  melodyIndex: number;
  bricks: BrickItBrick[];
  lastEvents: BrickItHitEvent[];
}

export type BrickItCommand =
  | { type: 'LAUNCH' }
  | { type: 'SET_PADDLE_X'; x: number }
  | { type: 'MOVE_PADDLE'; dir: -1 | 0 | 1; dt: number }
  | { type: 'TICK'; dt: number }
  | { type: 'NEXT_LEVEL' }
  | { type: 'SET_LEVEL'; level: number }
  | { type: 'RESTART' };
