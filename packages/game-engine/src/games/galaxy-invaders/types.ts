export type InvaderKind = 'scout' | 'striker' | 'diver' | 'tank' | 'commander';

export type WeaponKind = 'laser' | 'twin' | 'spread' | 'overdrive';

export type PowerUpKind = 'twin' | 'spread' | 'overdrive' | 'shield';

export type GalaxyInvadersPhase =
  | 'READY'
  | 'PLAYING'
  | 'WAVE_CLEAR'
  | 'BOSS_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export interface GalaxyInvadersConfig {
  worldWidth: number;
  worldHeight: number;
  lives: number;
  maxLives: number;
  campaignWaves: number;
  seed: number;
  mode: 'campaign' | 'endless';
}

export interface PlayerShip {
  x: number;
  y: number;
  width: number;
  height: number;
  weapon: WeaponKind;
  weaponTimer: number;
  fireCooldown: number;
  burstCooldown: number;
  invulnerableTimer: number;
  firing: boolean;
}

export interface InvaderEntity {
  id: number;
  kind: InvaderKind;
  row: number;
  col: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  points: number;
  alive: boolean;
  /** Adaptive dive-bomber state */
  diving: boolean;
  divePhase: number;
  diveOriginX: number;
  diveOriginY: number;
  diveTargetX: number;
}

export interface BossEntity {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  minionTimer: number;
  phase: 1 | 2;
  alive: boolean;
}

export interface ShieldBlock {
  id: number;
  bunkerIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
}

export interface Projectile {
  id: number;
  from: 'player' | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
}

export interface PowerUpDrop {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  vy: number;
  radius: number;
}

export interface UfoEntity {
  x: number;
  y: number;
  vx: number;
  width: number;
  height: number;
  points: number;
  alive: boolean;
}

export interface GalaxyInvadersEvent {
  type:
    | 'shoot'
    | 'burst'
    | 'invader_hit'
    | 'invader_kill'
    | 'boss_hit'
    | 'boss_kill'
    | 'ufo_kill'
    | 'powerup'
    | 'player_hit'
    | 'wave_clear'
    | 'boss_clear'
    | 'victory'
    | 'game_over';
  x?: number;
  y?: number;
  points?: number;
  label?: string;
}

export interface GalaxyInvadersState {
  phase: GalaxyInvadersPhase;
  wave: number;
  endlessUnlocked: boolean;
  inEndless: boolean;
  score: number;
  lives: number;
  combo: number;
  maxCombo: number;
  comboTimer: number;
  kills: number;
  elapsedSeconds: number;
  rngState: number;
  nextEntityId: number;
  formationDir: -1 | 1;
  formationOffsetX: number;
  formationOffsetY: number;
  enemyFireTimer: number;
  diveTimer: number;
  ufoTimer: number;
  player: PlayerShip;
  invaders: InvaderEntity[];
  boss: BossEntity | null;
  shields: ShieldBlock[];
  projectiles: Projectile[];
  powerUps: PowerUpDrop[];
  ufo: UfoEntity | null;
  lastEvents: GalaxyInvadersEvent[];
}

export type GalaxyInvadersCommand =
  | { type: 'START' }
  | { type: 'SET_PLAYER_X'; x: number; firing?: boolean }
  | { type: 'MOVE_PLAYER'; dir: -1 | 0 | 1; dt: number; firing?: boolean }
  | { type: 'SET_FIRING'; firing: boolean }
  | { type: 'BURST' }
  | { type: 'TICK'; dt: number }
  | { type: 'NEXT_WAVE' }
  | { type: 'CONTINUE_ENDLESS' }
  | { type: 'FINISH_CAMPAIGN' }
  | { type: 'RESTART' };
