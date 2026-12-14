export type DominoMode = 'PUZZLE' | 'DAILY' | 'SANDBOX';

export type DominoPhase = 'TITLE' | 'PREP' | 'RUNNING' | 'COMPLETE' | 'PARTIAL';

export type SoundsetId = 'MARIMBA' | 'CRYSTAL' | 'KALIMBA';

export type DominoThemeId = 'WALNUT' | 'ICE' | 'NEON' | 'SAKURA' | 'CANDY';

export type MelodyId =
  | 'PENTATONIC'
  | 'ODE_TO_JOY'
  | 'TWINKLE'
  | 'CANON'
  | 'SYNTH_ARP'
  | 'WALTZ';

export type PixelArtId =
  | 'HEART'
  | 'BOLT'
  | 'NOTE'
  | 'STAR'
  | 'DIAMOND'
  | 'MOON'
  | 'ROCKET'
  | 'CROWN'
  | 'BUTTERFLY'
  | 'CAT'
  | 'SUN'
  | 'TROPHY';

export type SandboxTool = 'DRAW' | 'FEVER' | 'BELL' | 'DEFLECTOR' | 'SPLITTER' | 'ERASE';

export interface DominoPiece {
  id: string;
  x: number;
  y: number;
  /** Direction (radians) this domino prefers to tip toward */
  angle: number;
  /** 0 = upright, 0..1 = tipping smoothly, 1 = fallen flat */
  fall: number;
  falling: boolean;
  /** Actual direction it was pushed */
  fallAngle: number;
  /** Musical scale step index */
  noteIndex: number;
  color: 'AMBER' | 'TEAL' | 'GOLD' | 'ROSE';
  /** Starter domino triggers the whole chain when Spark is pressed */
  isStarter?: boolean;
  /** Special iridescent Rainbow Fever tile triggers a turbo harmony surge! */
  isFever?: boolean;
  /** Placed by the player during Prep or Sandbox */
  playerPlaced?: boolean;
  /** True once this piece has already propagated its push & played its chime */
  triggeredNext?: boolean;
}

export interface MarbleLauncher {
  id: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  autoStart?: boolean;
  triggered: boolean;
  pulse: number;
}

export interface ActiveMarble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  active: boolean;
  life: number;
  trail: { x: number; y: number }[];
  deflectorCooldown: number;
}

export interface BrassDeflector {
  id: string;
  x: number;
  y: number;
  length: number;
  angle: number;
  rotatable: boolean;
  pulse: number;
}

export interface ChimeBell {
  id: string;
  x: number;
  y: number;
  r: number;
  chordIndex: number;
  rung: boolean;
  pulse: number;
  triggersLauncherId?: string;
}

/** 1-to-3 Fan Prism Splitter: when hit, fires 3 synchronized shockwaves along its fan prongs! */
export interface DominoSplitter {
  id: string;
  x: number;
  y: number;
  /** Fan output angles in radians */
  angles: number[];
  triggered: boolean;
  pulse: number;
}

/** Spring Jump Pad: launches an airborne luminous orb in a 3D parabolic arc over tracks onto targetX/targetY */
export interface SpringJumpPad {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  triggered: boolean;
  pulse: number;
}

export interface AirborneJumper {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  color: string;
  landed: boolean;
}

export interface BridgeHintZone {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DominoLevelDef {
  index: number;
  name: string;
  subtitle: string;
  melody: MelodyId;
  melodyLabel: string;
  pixelArt: PixelArtId;
  pixelArtLabel: string;
  bridgeBudget: number;
  dominoes: DominoPiece[];
  launchers: MarbleLauncher[];
  deflectors: BrassDeflector[];
  bells: ChimeBell[];
  splitters: DominoSplitter[];
  jumpPads: SpringJumpPad[];
  hints: BridgeHintZone[];
  /** Optional deterministic seed code for procedural / Daily boards */
  seedCode?: string;
  isDaily?: boolean;
  isProcedural?: boolean;
}

export interface SoundRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

export interface SparkNoteParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  glyph?: string;
}

export interface DominoProfile {
  bestScore: number;
  starsByLevel: Record<number, number>;
  minimalistByLevel: Record<number, boolean>;
  soundset: SoundsetId;
  themeId: DominoThemeId;
  dailyCompletedDate?: string;
  dailyStreak?: number;
  endlessCleared?: number;
}
