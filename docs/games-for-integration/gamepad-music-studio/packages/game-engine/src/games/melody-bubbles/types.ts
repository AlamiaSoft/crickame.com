import type { MelodyNote, SongDefinition } from '../../audio/song-catalog';

export type MelodyBubblesMode = 'kids' | 'adult';

export type BubbleTimingJudgement = 'perfect' | 'great' | 'early_late';

export interface ActiveBubble {
  id: number;
  /** Normalized horizontal position 0.08..0.92 */
  x: number;
  /** Normalized vertical position (1.06 bottom -> -0.12 top) */
  y: number;
  baseX: number;
  radiusNorm: number;
  speedPerSec: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  ageSec: number;
  /** Color hex for Kids mode or glass tint */
  color: string;
  /** 1-based badge number or star icon hint for Kids mode */
  displayNumber: number;
  iconType: 'number' | 'star';
  /** Adult Mode (Harmonic Drift): time when concentric ring meets orb perimeter */
  targetBeatTimeSec: number;
  /** Current concentric ring scale (>= 1.0 before beat, 1.0 on beat, < 1.0 after) */
  ringScale: number;
}

export interface BubbleParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  shape: 'confetti' | 'star' | 'ripple';
  lifeSec: number;
  maxLifeSec: number;
}

export interface BubblePopResult {
  popped: boolean;
  bubbleId: number;
  playedNote?: MelodyNote;
  noteIndex: number;
  judgement?: BubbleTimingJudgement;
  timingDeltaMs?: number;
  pointsAwarded: number;
  combo: number;
  ambientPadTriggered: boolean;
  songCompleted: boolean;
}

export interface MelodyBubblesSnapshot {
  mode: MelodyBubblesMode;
  songId: string;
  songTitle: string;
  running: boolean;
  paused: boolean;
  completed: boolean;
  elapsedSec: number;
  score: number;
  combo: number;
  maxCombo: number;
  ambientPadActive: boolean;
  notesPlayedCount: number;
  totalNotesCount: number;
  nextExpectedNote?: MelodyNote;
  lastPlayedNote?: MelodyNote;
  lastJudgement?: BubbleTimingJudgement;
  lastTimingDeltaMs?: number;
  bubbles: ActiveBubble[];
  particles: BubbleParticle[];
}

export interface MelodyBubblesOptions {
  mode?: MelodyBubblesMode;
  song?: SongDefinition;
  maxActiveBubbles?: number;
  audioContext?: AudioContext | null;
}
