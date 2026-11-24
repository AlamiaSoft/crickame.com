export type PianoSkinId = 'kids_rainbow' | 'adult_studio';

export type PitchClass =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export interface PianoKeyDefinition {
  id: string;             // Canonical note string e.g. "C3", "F#4"
  note: string;           // Canonical note string e.g. "C3", "F#4"
  pitchClass: PitchClass;
  octave: number;
  midi: number;
  freq: number;           // Rounded to 2 decimal places
  isBlack: boolean;
  whiteKeyIndex: number;  // Index among white keys (or preceding white key for black keys)
  leftPercent: number;    // 0..100 horizontal offset percentage
  widthPercent: number;   // 0..100 key width percentage
  keyboardBinding?: string;
  solfege?: string;
  animalEmoji?: string;
  animalName?: string;
}

export interface PianoKeyColors {
  idleBackground: string;
  activeBackground: string;
  targetBackground: string;
  textColor: string;
  borderColor: string;
}

export interface PianoSkinDefinition {
  id: PianoSkinId;
  label: string;
  housingBackground: string;
  housingBorder: string;
  accentColor: string;
  showAnimalIcons: boolean;
  showSolfege: boolean;
  octaveMarkerColor: string;
  getKeyColors: (key: PianoKeyDefinition) => PianoKeyColors;
}

export type GuidedJudgement = 'perfect' | 'great' | 'late' | 'miss';

export interface GuidedFallingNote {
  index: number;
  note: string;
  midi: number;
  freq: number;
  lyric?: string;
  startTimeSec: number;
  durationSec: number;
  endTimeSec: number;
  hit: boolean;
  missed: boolean;
  judgement?: GuidedJudgement;
  /** Normalized vertical position for falling visual (0 = top of lookahead, 1 = hit line) */
  yProgress: number;
  /** Normalized height proportion relative to lookahead window */
  heightProgress: number;
}

export interface GuidedHitResult {
  matched: boolean;
  judgement?: GuidedJudgement;
  pointsAwarded: number;
  noteIndex?: number;
  expectedNotes: string[];
}

export interface GuidedModeSnapshot {
  songId: string;
  songTitle: string;
  playing: boolean;
  paused: boolean;
  waitMode: boolean;
  completed: boolean;
  elapsedSec: number;
  totalDurationSec: number;
  score: number;
  streak: number;
  maxStreak: number;
  hitsCount: number;
  totalNotes: number;
  targetNotes: string[];
  visibleNotes: GuidedFallingNote[];
  currentLyric: string;
}
