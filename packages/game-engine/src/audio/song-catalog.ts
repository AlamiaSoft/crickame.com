export type AudienceCategory = 'kids' | 'crossover' | 'adult';
export type DrumGrooveType =
  | 'nursery_bounce'
  | 'cadence_march'
  | 'folk_swing'
  | 'lofi_acoustic'
  | 'gentle_waltz';

export interface MelodyNote {
  note: string;          // e.g. "C4", "G4", "A4", "F#4", "Bb4"
  freq: number;          // Frequency in Hz rounded to 2 decimal places (A4 = 440.00)
  durationBeats: number; // 1 = quarter, 0.5 = eighth, 2 = half
  lyric?: string;        // Optional syllable or lyric cue
}

export interface SongDefinition {
  id: string;
  title: string;
  audience: AudienceCategory;
  bpm: number;
  timeSignature: [number, number];
  drumGroove: DrumGrooveType;
  notes: MelodyNote[];
}

const SEMITONE_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  'E#': 5,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
  'B#': 0,
};

export function roundFreq(hz: number): number {
  return Math.round(hz * 100) / 100;
}

/**
 * Converts scientific pitch notation (e.g. "A4", "C#4", "Bb3") to MIDI note number.
 * C4 = 60, A4 = 69.
 */
export function noteNameToMidi(note: string): number {
  const match = /^([A-G](?:#|b)?)(-?\d+)$/.exec(note.trim());
  if (!match) {
    throw new Error(`Invalid note name: "${note}"`);
  }
  const pitch = match[1]!;
  const octaveStr = match[2]!;
  const semitone = SEMITONE_OFFSETS[pitch];
  if (semitone === undefined) {
    throw new Error(`Unknown pitch class: "${pitch}" in "${note}"`);
  }
  const octave = parseInt(octaveStr, 10);
  // Handle B# and Cb octave edge adjustments cleanly
  let octaveAdjust = 0;
  if (pitch === 'B#') octaveAdjust = 1;
  if (pitch === 'Cb') octaveAdjust = -1;
  return (octave + 1 + octaveAdjust) * 12 + semitone;
}

/**
 * Converts a MIDI note number to frequency in Hz (A4 = 440.00 Hz), rounded to 2 decimals.
 */
export function midiToFrequency(midi: number): number {
  return roundFreq(440 * Math.pow(2, (midi - 69) / 12));
}

/**
 * Converts scientific pitch notation (e.g. "A4") to frequency in Hz rounded to 2 decimals.
 */
export function noteToFrequency(note: string): number {
  return midiToFrequency(noteNameToMidi(note));
}

function n(note: string, durationBeats: number, lyric?: string): MelodyNote {
  const entry: MelodyNote = {
    note,
    freq: noteToFrequency(note),
    durationBeats,
  };
  if (lyric !== undefined) {
    entry.lyric = lyric;
  }
  return entry;
}

export const SONG_CATALOG: readonly SongDefinition[] = [
  // =========================================================================
  // KIDS (5)
  // =========================================================================
  {
    id: 'twinkle-twinkle',
    title: 'Twinkle Twinkle Little Star',
    audience: 'kids',
    bpm: 100,
    timeSignature: [4, 4],
    drumGroove: 'nursery_bounce',
    notes: [
      n('C4', 1, 'Twin-'), n('C4', 1, 'kle'), n('G4', 1, 'twin-'), n('G4', 1, 'kle'),
      n('A4', 1, 'lit-'), n('A4', 1, 'tle'), n('G4', 2, 'star,'),
      n('F4', 1, 'how'), n('F4', 1, 'I'), n('E4', 1, 'won-'), n('E4', 1, 'der'),
      n('D4', 1, 'what'), n('D4', 1, 'you'), n('C4', 2, 'are!'),
      n('G4', 1, 'Up'), n('G4', 1, 'a-'), n('F4', 1, 'bove'), n('F4', 1, 'the'),
      n('E4', 1, 'world'), n('E4', 1, 'so'), n('D4', 2, 'high,'),
      n('G4', 1, 'like'), n('G4', 1, 'a'), n('F4', 1, 'dia-'), n('F4', 1, 'mond'),
      n('E4', 1, 'in'), n('E4', 1, 'the'), n('D4', 2, 'sky.'),
      n('C4', 1, 'Twin-'), n('C4', 1, 'kle'), n('G4', 1, 'twin-'), n('G4', 1, 'kle'),
      n('A4', 1, 'lit-'), n('A4', 1, 'tle'), n('G4', 2, 'star,'),
      n('F4', 1, 'how'), n('F4', 1, 'I'), n('E4', 1, 'won-'), n('E4', 1, 'der'),
      n('D4', 1, 'what'), n('D4', 1, 'you'), n('C4', 2, 'are!'),
    ],
  },
  {
    id: 'old-macdonald',
    title: 'Old MacDonald Had a Farm',
    audience: 'kids',
    bpm: 108,
    timeSignature: [4, 4],
    drumGroove: 'nursery_bounce',
    notes: [
      n('G4', 1, 'Old'), n('G4', 1, 'Mac-'), n('G4', 1, 'Don-'), n('D4', 1, 'ald'),
      n('E4', 1, 'had'), n('E4', 1, 'a'), n('D4', 2, 'farm,'),
      n('B4', 1, 'E-'), n('B4', 1, 'I-'), n('A4', 1, 'E-'), n('A4', 1, 'I-'),
      n('G4', 2, 'O!'),
      n('D4', 1, 'And'), n('G4', 1, 'on'), n('G4', 1, 'that'), n('G4', 1, 'farm'),
      n('D4', 1, 'he'), n('E4', 1, 'had'), n('E4', 1, 'a'), n('D4', 1, 'cow,'),
      n('B4', 1, 'E-'), n('B4', 1, 'I-'), n('A4', 1, 'E-'), n('A4', 1, 'I-'),
      n('G4', 2, 'O!'),
      n('D4', 0.5, 'With'), n('D4', 0.5, 'a'), n('G4', 1, 'moo'), n('G4', 1, 'moo'), n('G4', 1, 'here,'),
      n('D4', 0.5, 'and'), n('D4', 0.5, 'a'), n('G4', 1, 'moo'), n('G4', 1, 'moo'), n('G4', 1, 'there,'),
      n('G4', 0.5, 'here'), n('G4', 0.5, 'a'), n('G4', 1, 'moo,'),
      n('G4', 0.5, 'there'), n('G4', 0.5, 'a'), n('G4', 1, 'moo,'),
      n('G4', 0.5, 'ev-'), n('G4', 0.5, 'ery-'), n('G4', 0.5, 'where'), n('G4', 0.5, 'a'), n('G4', 1, 'moo'), n('G4', 1, 'moo!'),
      n('G4', 1, 'Old'), n('G4', 1, 'Mac-'), n('G4', 1, 'Don-'), n('D4', 1, 'ald'),
      n('E4', 1, 'had'), n('E4', 1, 'a'), n('D4', 2, 'farm,'),
      n('B4', 1, 'E-'), n('B4', 1, 'I-'), n('A4', 1, 'E-'), n('A4', 1, 'I-'),
      n('G4', 3, 'O!'),
    ],
  },
  {
    id: 'wheels-on-the-bus',
    title: 'The Wheels on the Bus',
    audience: 'kids',
    bpm: 112,
    timeSignature: [4, 4],
    drumGroove: 'nursery_bounce',
    notes: [
      n('C4', 1, 'The'), n('F4', 1, 'wheels'), n('F4', 0.5, 'on'), n('F4', 0.5, 'the'), n('F4', 1, 'bus'),
      n('A4', 1, 'go'), n('C5', 1, 'round'), n('A4', 1, 'and'), n('F4', 2, 'round,'),
      n('G4', 1, 'round'), n('E4', 1, 'and'), n('C4', 2, 'round,'),
      n('A4', 1, 'round'), n('F4', 1, 'and'), n('C4', 2, 'round.'),
      n('C4', 1, 'The'), n('F4', 1, 'wheels'), n('F4', 0.5, 'on'), n('F4', 0.5, 'the'), n('F4', 1, 'bus'),
      n('A4', 1, 'go'), n('C5', 1, 'round'), n('A4', 1, 'and'), n('F4', 2, 'round,'),
      n('G4', 1, 'all'), n('C4', 1, 'through'), n('C4', 1, 'the'), n('F4', 3, 'town!'),
    ],
  },
  {
    id: 'row-your-boat',
    title: 'Row Row Row Your Boat',
    audience: 'kids',
    bpm: 96,
    timeSignature: [3, 4],
    drumGroove: 'gentle_waltz',
    notes: [
      n('C4', 1.5, 'Row,'), n('C4', 1.5, 'row,'),
      n('C4', 1, 'row'), n('D4', 0.5, 'your'), n('E4', 1.5, 'boat,'),
      n('E4', 1, 'gent-'), n('D4', 0.5, 'ly'), n('E4', 1, 'down'), n('F4', 0.5, 'the'), n('G4', 3, 'stream.'),
      n('C5', 0.5, 'Mer-'), n('C5', 0.5, 'ri-'), n('C5', 0.5, 'ly,'),
      n('G4', 0.5, 'mer-'), n('G4', 0.5, 'ri-'), n('G4', 0.5, 'ly,'),
      n('E4', 0.5, 'mer-'), n('E4', 0.5, 'ri-'), n('E4', 0.5, 'ly,'),
      n('C4', 0.5, 'mer-'), n('C4', 0.5, 'ri-'), n('C4', 0.5, 'ly,'),
      n('G4', 1, 'life'), n('F4', 0.5, 'is'), n('E4', 1, 'but'), n('D4', 0.5, 'a'), n('C4', 3, 'dream.'),
    ],
  },
  {
    id: 'mary-had-a-little-lamb',
    title: 'Mary Had a Little Lamb',
    audience: 'kids',
    bpm: 105,
    timeSignature: [4, 4],
    drumGroove: 'nursery_bounce',
    notes: [
      n('E4', 1, 'Ma-'), n('D4', 1, 'ry'), n('C4', 1, 'had'), n('D4', 1, 'a'),
      n('E4', 1, 'lit-'), n('E4', 1, 'tle'), n('E4', 2, 'lamb,'),
      n('D4', 1, 'lit-'), n('D4', 1, 'tle'), n('D4', 2, 'lamb,'),
      n('E4', 1, 'lit-'), n('G4', 1, 'tle'), n('G4', 2, 'lamb.'),
      n('E4', 1, 'Ma-'), n('D4', 1, 'ry'), n('C4', 1, 'had'), n('D4', 1, 'a'),
      n('E4', 1, 'lit-'), n('E4', 1, 'tle'), n('E4', 1, 'lamb,'), n('E4', 1, 'its'),
      n('D4', 1, 'fleece'), n('D4', 1, 'was'), n('E4', 1, 'white'), n('D4', 1, 'as'), n('C4', 4, 'snow.'),
    ],
  },

  // =========================================================================
  // CROSS-OVER (5)
  // =========================================================================
  {
    id: 'ants-go-marching',
    title: 'The Ants Go Marching',
    audience: 'crossover',
    bpm: 116,
    timeSignature: [4, 4],
    drumGroove: 'cadence_march',
    notes: [
      n('D4', 0.5, 'The'), n('G4', 1, 'ants'), n('G4', 0.5, 'go'), n('G4', 1, 'march-'), n('G4', 1, 'ing'),
      n('A4', 1, 'one'), n('B4', 0.5, 'by'), n('A4', 0.5, 'one,'),
      n('G4', 1, 'hur-'), n('E4', 1, 'rah,'), n('D4', 2, 'hur-rah!'),
      n('D4', 0.5, 'The'), n('G4', 1, 'ants'), n('G4', 0.5, 'go'), n('G4', 1, 'march-'), n('G4', 1, 'ing'),
      n('A4', 1, 'one'), n('B4', 0.5, 'by'), n('A4', 0.5, 'one,'),
      n('G4', 1, 'hur-'), n('B4', 1, 'rah,'), n('D5', 2, 'hur-rah!'),
      n('G4', 0.5, 'The'), n('B4', 1, 'ants'), n('B4', 0.5, 'go'), n('B4', 1, 'march-'), n('B4', 1, 'ing'),
      n('D5', 1, 'one'), n('C5', 0.5, 'by'), n('B4', 0.5, 'one,'),
      n('A4', 1, 'the'), n('A4', 1, 'lit-'), n('A4', 0.5, 'tle'), n('A4', 0.5, 'one'), n('A4', 1, 'stops'),
      n('G4', 0.5, 'to'), n('F#4', 0.5, 'suck'), n('E4', 1, 'his'), n('D4', 1, 'thumb,'),
      n('G4', 0.5, 'and'), n('G4', 0.5, 'they'), n('A4', 1, 'all'), n('B4', 1, 'go'),
      n('C5', 1, 'march-'), n('B4', 0.5, 'ing'), n('A4', 0.5, 'down'),
      n('G4', 1, 'to'), n('E4', 1, 'the'), n('D4', 1, 'ground,'),
      n('G4', 0.5, 'to'), n('A4', 0.5, 'get'), n('B4', 1, 'out'), n('A4', 1, 'of'), n('G4', 2, 'rain.'),
    ],
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    audience: 'crossover',
    bpm: 114,
    timeSignature: [4, 4],
    drumGroove: 'cadence_march',
    notes: [
      n('E4', 1, 'Joy-'), n('E4', 1, 'ful,'), n('F4', 1, 'joy-'), n('G4', 1, 'ful,'),
      n('G4', 1, 'we'), n('F4', 1, 'a-'), n('E4', 1, 'dore'), n('D4', 1, 'Thee,'),
      n('C4', 1, 'God'), n('C4', 1, 'of'), n('D4', 1, 'glo-'), n('E4', 1, 'ry,'),
      n('E4', 1.5, 'Lord'), n('D4', 0.5, 'of'), n('D4', 2, 'love.'),
      n('E4', 1, 'Hearts'), n('E4', 1, 'un-'), n('F4', 1, 'fold'), n('G4', 1, 'like'),
      n('G4', 1, 'flow-'), n('F4', 1, 'ers'), n('E4', 1, 'be-'), n('D4', 1, 'fore'),
      n('C4', 1, 'Thee,'), n('C4', 1, 'o-'), n('D4', 1, 'pen-'), n('E4', 1, 'ing'),
      n('D4', 1.5, 'to'), n('C4', 0.5, 'the'), n('C4', 2, 'sun.'),
      n('D4', 1), n('D4', 1), n('E4', 1), n('C4', 1),
      n('D4', 1), n('E4', 0.5), n('F4', 0.5), n('E4', 1), n('C4', 1),
      n('D4', 1), n('E4', 0.5), n('F4', 0.5), n('E4', 1), n('D4', 1),
      n('C4', 1), n('D4', 1), n('G3', 2),
      n('E4', 1), n('E4', 1), n('F4', 1), n('G4', 1),
      n('G4', 1), n('F4', 1), n('E4', 1), n('D4', 1),
      n('C4', 1), n('C4', 1), n('D4', 1), n('E4', 1),
      n('D4', 1.5), n('C4', 0.5), n('C4', 2),
    ],
  },
  {
    id: 'happy-birthday',
    title: 'Happy Birthday',
    audience: 'crossover',
    bpm: 96,
    timeSignature: [3, 4],
    drumGroove: 'gentle_waltz',
    notes: [
      n('C4', 0.75, 'Hap-'), n('C4', 0.25, 'py'), n('D4', 1, 'birth-'), n('C4', 1, 'day'), n('F4', 1, 'to'), n('E4', 2, 'you,'),
      n('C4', 0.75, 'hap-'), n('C4', 0.25, 'py'), n('D4', 1, 'birth-'), n('C4', 1, 'day'), n('G4', 1, 'to'), n('F4', 2, 'you,'),
      n('C4', 0.75, 'hap-'), n('C4', 0.25, 'py'), n('C5', 1, 'birth-'), n('A4', 1, 'day'), n('F4', 1, 'dear'), n('E4', 1, 'friend,'), n('D4', 2, '...'),
      n('Bb4', 0.75, 'hap-'), n('Bb4', 0.25, 'py'), n('A4', 1, 'birth-'), n('F4', 1, 'day'), n('G4', 1, 'to'), n('F4', 2, 'you!'),
    ],
  },
  {
    id: 'bella-ciao',
    title: 'Bella Ciao',
    audience: 'crossover',
    bpm: 120,
    timeSignature: [4, 4],
    drumGroove: 'cadence_march',
    notes: [
      n('E4', 0.5, 'U-'), n('A4', 0.5, 'na'), n('B4', 0.5, 'mat-'), n('C5', 1, 'ti-'), n('A4', 1.5, 'na'),
      n('E4', 0.5, 'mi'), n('A4', 0.5, 'son'), n('B4', 0.5, 'sve-'), n('C5', 1, 'glia-'), n('A4', 1.5, 'to,'),
      n('E4', 0.5, 'o'), n('A4', 0.5, 'bel-'), n('B4', 0.5, 'la'), n('C5', 1, 'ciao,'),
      n('B4', 0.5, 'bel-'), n('A4', 0.5, 'la'), n('C5', 1, 'ciao,'),
      n('B4', 0.5, 'bel-'), n('A4', 0.5, 'la'), n('E5', 1, 'ciao,'), n('E5', 1, 'ciao,'), n('E5', 1, 'ciao!'),
      n('D5', 0.5, 'U-'), n('E5', 0.5, 'na'), n('F5', 0.5, 'mat-'), n('F5', 1.5, 'ti-'), n('F5', 1, 'na'),
      n('F5', 0.5, 'mi'), n('E5', 0.5, 'son'), n('D5', 0.5, 'sve-'), n('F5', 1, 'glia-'), n('E5', 1.5, 'to'),
      n('D5', 0.5, 'e'), n('C5', 0.5, 'ho'), n('B4', 0.5, 'tro-'), n('E5', 1, 'va-'), n('B4', 1, 'to'),
      n('C5', 1, 'l\'in-'), n('B4', 1, 'va-'), n('A4', 2, 'sor.'),
    ],
  },
  {
    id: 'canon-in-d',
    title: 'Canon in D',
    audience: 'crossover',
    bpm: 84,
    timeSignature: [4, 4],
    drumGroove: 'folk_swing',
    notes: [
      n('F#5', 2), n('E5', 2), n('D5', 2), n('C#5', 2),
      n('B4', 2), n('A4', 2), n('B4', 2), n('C#5', 2),
      n('D5', 1), n('F#5', 1), n('A5', 1), n('G5', 1),
      n('F#5', 1), n('D5', 1), n('F#5', 1), n('E5', 1),
      n('D5', 1), n('B4', 1), n('D5', 1), n('A5', 1),
      n('G5', 1), n('B5', 1), n('A5', 1), n('G5', 1),
      n('F#5', 0.5), n('D5', 0.5), n('E5', 0.5), n('C#5', 0.5),
      n('D5', 0.5), n('F#5', 0.5), n('A5', 0.5), n('A4', 0.5),
      n('B4', 0.5), n('G4', 0.5), n('A4', 0.5), n('F#4', 0.5),
      n('G4', 0.5), n('D5', 0.5), n('C#5', 1), n('D5', 2),
    ],
  },

  // =========================================================================
  // ADULTS / ZEN LOFI (5)
  // =========================================================================
  {
    id: 'fur-elise',
    title: 'Für Elise',
    audience: 'adult',
    bpm: 104,
    timeSignature: [3, 4],
    drumGroove: 'gentle_waltz',
    notes: [
      n('E5', 0.5), n('D#5', 0.5), n('E5', 0.5), n('D#5', 0.5), n('E5', 0.5), n('B4', 0.5),
      n('D5', 0.5), n('C5', 0.5), n('A4', 1.5),
      n('C4', 0.5), n('E4', 0.5), n('A4', 0.5), n('B4', 1.5),
      n('E4', 0.5), n('G#4', 0.5), n('B4', 0.5), n('C5', 1.5),
      n('E4', 0.5), n('E5', 0.5), n('D#5', 0.5), n('E5', 0.5), n('D#5', 0.5), n('E5', 0.5),
      n('B4', 0.5), n('D5', 0.5), n('C5', 0.5), n('A4', 1.5),
      n('C4', 0.5), n('E4', 0.5), n('A4', 0.5), n('B4', 1.5),
      n('E4', 0.5), n('C5', 0.5), n('B4', 0.5), n('A4', 2),
    ],
  },
  {
    id: 'gymnopedie-1',
    title: 'Gymnopédie No. 1',
    audience: 'adult',
    bpm: 72,
    timeSignature: [3, 4],
    drumGroove: 'gentle_waltz',
    notes: [
      n('F#5', 1), n('A5', 1), n('G5', 1),
      n('F#5', 1), n('C#5', 1), n('B4', 1),
      n('C#5', 1), n('D5', 1), n('A4', 2),
      n('F#4', 3),
      n('F#5', 1), n('A5', 1), n('G5', 1),
      n('F#5', 1), n('C#5', 1), n('B4', 1),
      n('C#5', 1), n('D5', 1), n('A4', 2),
      n('C#5', 3),
      n('F#5', 3),
      n('E4', 1), n('F#4', 1), n('G4', 1),
      n('A4', 1), n('C#5', 1), n('D5', 1),
      n('E5', 1), n('D5', 1), n('B4', 2),
      n('G4', 3),
    ],
  },
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune',
    audience: 'adult',
    bpm: 66,
    timeSignature: [3, 4],
    drumGroove: 'lofi_acoustic',
    notes: [
      n('F5', 1.5), n('Db5', 1.5),
      n('Eb5', 0.5), n('F5', 0.5), n('Eb5', 2),
      n('Db5', 0.5), n('Eb5', 0.5), n('Db5', 1), n('F5', 1),
      n('Db5', 2), n('C5', 1),
      n('Bb4', 0.5), n('C5', 0.5), n('Bb4', 2),
      n('Ab4', 0.5), n('Bb4', 0.5), n('Ab4', 1), n('C5', 1),
      n('Ab4', 2), n('Gb4', 1),
      n('F4', 0.5), n('Gb4', 0.5), n('F4', 2),
      n('Eb4', 1), n('F4', 1), n('Ab4', 1),
      n('Db5', 3),
    ],
  },
  {
    id: 'scarborough-fair',
    title: 'Scarborough Fair',
    audience: 'adult',
    bpm: 88,
    timeSignature: [3, 4],
    drumGroove: 'folk_swing',
    notes: [
      n('D4', 2, 'Are'), n('D4', 1, 'you'),
      n('A4', 2, 'go-'), n('A4', 1, 'ing'),
      n('E4', 1.5, 'to'), n('F4', 0.5, 'Scar-'), n('E4', 1, 'bo-'), n('D4', 3, 'rough'),
      n('A4', 1, 'Fair?'), n('C5', 1, 'Pars-'), n('D5', 1, 'ley,'),
      n('C5', 1, 'sage,'), n('A4', 1, 'rose-'), n('B4', 1, 'ma-'), n('G4', 1, 'ry'), n('A4', 2, 'and'),
      n('D5', 2, 'thyme.'), n('D5', 1, 'Re-'),
      n('D5', 1.5, 'mem-'), n('C5', 0.5, 'ber'), n('A4', 1, 'me'),
      n('A4', 1, 'to'), n('G4', 1, 'one'), n('F4', 1, 'who'), n('E4', 1, 'lives'), n('D4', 2, 'there,'),
      n('D4', 1, 'she'), n('A4', 1, 'once'), n('G4', 1, 'was'),
      n('F4', 1, 'a'), n('E4', 1, 'true'), n('C4', 1, 'love'), n('D4', 3, 'of mine.'),
    ],
  },
  {
    id: 'autumn-leaves',
    title: 'Autumn Leaves (Lofi Standard)',
    audience: 'adult',
    bpm: 82,
    timeSignature: [4, 4],
    drumGroove: 'lofi_acoustic',
    notes: [
      n('G4', 0.5, 'The'), n('A4', 0.5, 'fall-'), n('Bb4', 0.5, 'ing'), n('Eb5', 2.5, 'leaves'),
      n('F4', 0.5, 'drift'), n('G4', 0.5, 'by'), n('A4', 0.5, 'the'), n('D5', 2.5, 'win-'),
      n('Eb4', 0.5, 'dow,'), n('F4', 0.5, 'the'), n('G4', 0.5, 'au-'), n('C5', 2.5, 'tumn'),
      n('D4', 0.5, 'leaves'), n('E4', 0.5, 'of'), n('F#4', 0.5, 'red'), n('B4', 2.5, 'and gold.'),
      n('G4', 0.5, 'I'), n('A4', 0.5, 'see'), n('Bb4', 0.5, 'your'), n('Eb5', 2.5, 'lips,'),
      n('F4', 0.5, 'the'), n('G4', 0.5, 'sum-'), n('A4', 0.5, 'mer'), n('D5', 2.5, 'kis-'),
      n('Eb4', 0.5, 'ses,'), n('F4', 0.5, 'the'), n('G4', 0.5, 'sun-'), n('C5', 2.5, 'burned'),
      n('D4', 0.5, 'hands'), n('E4', 0.5, 'I'), n('F#4', 0.5, 'used'), n('G4', 2.5, 'to hold.'),
    ],
  },
] as const;

export function getAllSongs(): SongDefinition[] {
  return [...SONG_CATALOG];
}

export function getSongsByAudience(audience: AudienceCategory): SongDefinition[] {
  return SONG_CATALOG.filter((song) => song.audience === audience);
}

export function getSongById(id: string): SongDefinition | undefined {
  return SONG_CATALOG.find((song) => song.id === id);
}
