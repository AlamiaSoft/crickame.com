# AI Sub-Agent Prompt: Interactive Music, Melody Bubbles & Virtual Piano

> **How to use this prompt:**
> Copy this entire markdown document directly into Claude (Claude Code, Claude Cloud Agent, or Claude.ai chat). 
> It is **100% self-contained**. The agent does not need access to the broader codebase or external files—all required contracts, Web Audio formulas, song metadata, and type schemas are provided below.

---

```markdown
# TASK BRIEF: Authoring GamePad Audio Engine, Virtual Piano & Melody Bubbles

## Role & Context
You are an expert Game & Audio Systems Engineer authoring self-contained, high-performance TypeScript modules for the **GAMEPAD.win** web platform.

Your code must be **100% portable and zero-dependency**:
- Do NOT import third-party audio packages (no Howler, Tone.js, soundfonts, Pixi, or React).
- Use native browser **Web Audio API** (`AudioContext`, `OscillatorNode`, `GainNode`, `BiquadFilterNode`).
- Code must run safely in both browser environments and headless/SSR environments (guarding `window`, `document`, and `AudioContext`).
- Write complete, robust, production-ready code with **zero placeholders, zero `// TODO` comments, and full TypeScript typing**.

---

## Deliverables Summary

You will generate four complete modules:
1. `packages/game-engine/src/audio/song-catalog.ts`: Typed database of 15 iconic songs (5 Kids, 5 Cross-Over, 5 Adult/Lofi) with exact note frequencies, durations, and drum grooves.
2. `packages/game-engine/src/juice/drums.ts`: Procedural Web Audio drum synthesizer (Kick, Snare, Hi-hat, Shaker) + adaptive clock scheduler.
3. `packages/game-engine/src/games/virtual-piano/`: 2–3 Octave responsive piano engine supporting multi-touch glissando, desktop QWERTY bindings, dual skins (Kids Rainbow vs. Adult Studio Ivory), guided falling notes mode, and Vitest test suite.
4. `packages/game-engine/src/games/melody-bubbles/`: Upward-floating rhythm bubble game with guaranteed melody progression, timing ring accuracy scoring, and Vitest test suite.

---

## Detailed Specifications & Source Templates

### MODULE 1: Song Catalog (`packages/game-engine/src/audio/song-catalog.ts`)

#### Requirements:
- Represent notes with pitch names, octaves, frequencies in Hz (A4 = 440 Hz), and durations in rhythmic beat units (1 = quarter note, 0.5 = eighth note, 2 = half note).
- Provide 15 complete, accurate song transcriptions across 3 audience tiers:
  - **Kids (5)**: *Twinkle Twinkle Little Star*, *Old MacDonald*, *The Wheels on the Bus*, *Row Row Row Your Boat*, *Mary Had a Little Lamb*.
  - **Cross-Over (5)**: *The Ants Go Marching*, *Ode to Joy*, *Happy Birthday*, *Bella Ciao*, *Canon in D*.
  - **Adults / Zen Lofi (5)**: *Für Elise*, *Gymnopédie No. 1*, *Clair de Lune*, *Scarborough Fair*, *Autumn Leaves (Lofi Standard)*.
- Each song includes:
  - `id`: string
  - `title`: string
  - `audience`: `'kids' | 'crossover' | 'adult'`
  - `bpm`: number
  - `timeSignature`: `[number, number]` (e.g. `[4, 4]` or `[3, 4]`)
  - `drumGroove`: `'nursery_bounce' | 'cadence_march' | 'folk_swing' | 'lofi_acoustic' | 'gentle_waltz'`
  - `notes`: `Array<{ note: string; freq: number; durationBeats: number; lyric?: string }>`

```typescript
// Core Types to include in song-catalog.ts:
export type AudienceCategory = 'kids' | 'crossover' | 'adult';
export type DrumGrooveType = 'nursery_bounce' | 'cadence_march' | 'folk_swing' | 'lofi_acoustic' | 'gentle_waltz';

export interface MelodyNote {
  note: string;         // e.g. "C4", "G4", "A4"
  freq: number;         // e.g. 261.63, 392.00, 440.00
  durationBeats: number;// 1 = quarter, 0.5 = eighth, 2 = half
  lyric?: string;       // e.g. "Twin-", "kle", "lit-"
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
```

---

### MODULE 2: Procedural Drum Synthesizer (`packages/game-engine/src/juice/drums.ts`)

#### Requirements:
Synthesizes percussive sounds using mathematical Web Audio nodes (no audio files):
1. **Kick**: Sine wave oscillator rapidly swept downwards from 130 Hz to 35 Hz in 0.08s with exponential gain decay.
2. **Snare**: Bandpass-filtered white noise burst (1000 Hz) mixed with an 180 Hz triangle body transient (0.12s decay).
3. **Hi-Hat / Shaker**: Highpass-filtered white noise buffer (7000 Hz) with an ultra-fast exponential decay (0.04s for closed hat, 0.08s for shaker).
4. **Rim / Pop**: Quick 450 Hz resonant pop for clicks and bubble pops.
5. **Sequencer Clock**:
   - `start(groove: DrumGrooveType, bpm: number)`: Runs a rhythmic loop using Web Audio `ctx.currentTime` lookahead scheduling.
   - `stop()`: Halts drum loop cleanly.
   - `setVolume(v: number)` and `toggleMute()`.
   - `trigger(instrument: 'kick' | 'snare' | 'hihat' | 'shaker' | 'pop')`: Direct manual trigger for game events.

---

### MODULE 3: Virtual Piano Engine (`packages/game-engine/src/games/virtual-piano/`)

#### Key Features:
1. **Octave Generation (2 to 3 Octaves)**:
   - Generate keys from a configurable start note (default `C3` to `B4` for 2 octaves, or `C3` to `B5` for 3 octaves).
   - Accurately calculate white and black key positions, widths, and black key offsets.
   - Shift octave up/down (`shiftOctave(delta: number)`).
2. **Polyphonic Audio Synthesizer**:
   - Generates authentic acoustic piano tone by combining:
     - Fundamental sine/triangle wave.
     - 2nd and 3rd harmonics (1st overtone at 2x freq, 2nd overtone at 3x freq) with fast initial attack (0.005s) and gentle acoustic string decay (1.2s).
3. **Multi-Touch & Glissando**:
   - Pointer events handle touch drag across keys (glissando) without re-triggering the same note repeatedly on jitter.
4. **Desktop Keyboard Bindings**:
   - Lower octave: `Z, S, X, D, C, V, G, B, H, N, J, M`
   - Upper octave: `Q, 2, W, 3, E, R, 5, T, 6, Y, 7, U`
5. **Dual Visual Skins**:
   - `kids_rainbow`: Keys colored by solfège (Red, Orange, Yellow, Green, Cyan, Blue, Violet) + animal emojis (C = 🐱 Cat, D = 🐶 Dog, E = 🐘 Elephant, F = 🐸 Frog, G = 🦒 Giraffe, A = 🐊 Alligator, B = 🐻 Bear).
   - `adult_studio`: High-contrast ivory & polished ebony with gold octave accents.
6. **Guided Play-Along Mode (Falling Notes / Synthesia)**:
   - Takes a `SongDefinition` from the catalog.
   - Tracks incoming notes, highlights the target key, and detects correct/late hits.
7. **Unit Tests (`virtual-piano.test.ts`)**:
   - Test key frequency calculations (e.g. A4 == 440 Hz).
   - Test octave shifting boundaries.
   - Test note press state and polyphonic trigger without errors.

---

### MODULE 4: Melody Bubbles Game (`packages/game-engine/src/games/melody-bubbles/`)

#### Key Features:
1. **Game State & Physics**:
   - Bubbles spawn at the bottom of the screen and float upwards with randomized gentle sinusoidal horizontal sway.
   - Spawn interval is tied to the current song's BPM.
   - Maximum 6 simultaneous active bubbles on screen.
2. **The "Melody Guarantee" Mechanic**:
   - When any bubble is popped, it plays the **next note in the active song sequence**.
   - No discordance or screeching on miss—the tune stays intact.
3. **Kids Mode vs. Adult Mode**:
   - **Kids Mode**:
     - Large colorful bubbles with numbers (1, 2, 3...) or star icons.
     - Never penalizes the child; bubbles gently float off without penalty.
     - Confetti / star particles emit on pop.
   - **Adult Mode (Harmonic Drift)**:
     - Translucent glass orbs.
     - A concentric timing ring shrinks around the orb, reaching the orb perimeter exactly on the musical beat.
     - Scoring:
       - **Perfect** (within ±45ms of beat): 100 points + harmonic chime shimmer.
       - **Great** (within ±90ms): 50 points.
       - **Early / Late**: 20 points.
     - Streak combo counter (combos above 10x trigger background ambient pad).
4. **Unit Tests (`melody-bubbles.test.ts`)**:
   - Test step-by-step melody advancement.
   - Test score calculation based on timing deviation.
   - Test song completion state.

---

## Instructions for Claude

1. Write out each file in full with clear file path headings.
2. Do not use external libraries. Use standard TypeScript + Web Audio.
3. Ensure all mathematical frequencies are rounded to 2 decimal places.
4. Ensure code safely handles headless Node/Vitest environments (e.g. checking `typeof window !== 'undefined'`).
```
