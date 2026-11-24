import {
  midiToFrequency,
  noteNameToMidi,
  type SongDefinition,
} from '../../audio/song-catalog';
import { GuidedPlayAlongController, type GuidedModeOptions } from './guided-mode';
import { getPianoSkin, KIDS_SOLFEGE_MAP } from './piano-skins';
import { PianoSynthesizer } from './piano-synth';
import type {
  GuidedHitResult,
  GuidedModeSnapshot,
  PianoKeyDefinition,
  PianoSkinDefinition,
  PianoSkinId,
  PitchClass,
} from './types';

const CHROMATIC_PITCHES: readonly PitchClass[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

const BLACK_KEY_SET = new Set<PitchClass>(['C#', 'D#', 'F#', 'G#', 'A#']);

const BLACK_KEY_OFFSET_RATIOS: Partial<Record<PitchClass, number>> = {
  'C#': -0.05,
  'D#': 0.05,
  'F#': -0.06,
  'G#': 0,
  'A#': 0.06,
};

export const LOWER_OCTAVE_KEYS = [
  'Z',
  'S',
  'X',
  'D',
  'C',
  'V',
  'G',
  'B',
  'H',
  'N',
  'J',
  'M',
] as const;

export const UPPER_OCTAVE_KEYS = [
  'Q',
  '2',
  'W',
  '3',
  'E',
  'R',
  '5',
  'T',
  '6',
  'Y',
  '7',
  'U',
] as const;

export interface VirtualPianoOptions {
  startOctave?: number; // Default 3 (C3)
  octaveCount?: 2 | 3;  // Default 2 (C3..B4)
  skin?: PianoSkinId;
  audioContext?: AudioContext | null;
}

export interface PianoPressEvent {
  key: PianoKeyDefinition;
  guidedResult?: GuidedHitResult;
}

/**
 * Generates an accurate 2-octave or 3-octave keyboard layout starting at `C{startOctave}`.
 */
export function generatePianoKeys(
  startOctave: number,
  octaveCount: 2 | 3
): PianoKeyDefinition[] {
  const totalSemitones = octaveCount * 12;
  const totalWhiteKeys = octaveCount * 7;
  const whiteWidthPercent = 100 / totalWhiteKeys;
  const blackWidthPercent = whiteWidthPercent * 0.62;

  const startMidi = noteNameToMidi(`C${startOctave}`);
  const keys: PianoKeyDefinition[] = [];
  let whiteCounter = 0;

  for (let i = 0; i < totalSemitones; i++) {
    const midi = startMidi + i;
    const semitone = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const pitchClass = CHROMATIC_PITCHES[semitone]!;
    const isBlack = BLACK_KEY_SET.has(pitchClass);
    const note = `${pitchClass}${octave}`;
    const freq = midiToFrequency(midi);

    let keyboardBinding: string | undefined;
    if (i < 12) {
      keyboardBinding = LOWER_OCTAVE_KEYS[i];
    } else if (i < 24) {
      keyboardBinding = UPPER_OCTAVE_KEYS[i - 12];
    }

    const solfegeInfo = !isBlack ? KIDS_SOLFEGE_MAP[pitchClass] : undefined;

    if (!isBlack) {
      const whiteKeyIndex = whiteCounter;
      const leftPercent = whiteKeyIndex * whiteWidthPercent;
      keys.push({
        id: note,
        note,
        pitchClass,
        octave,
        midi,
        freq,
        isBlack: false,
        whiteKeyIndex,
        leftPercent,
        widthPercent: whiteWidthPercent,
        keyboardBinding,
        solfege: solfegeInfo?.solfege,
        animalEmoji: solfegeInfo?.animalEmoji,
        animalName: solfegeInfo?.animalName,
      });
      whiteCounter += 1;
    } else {
      const precedingWhiteIndex = Math.max(0, whiteCounter - 1);
      const offsetRatio = BLACK_KEY_OFFSET_RATIOS[pitchClass] ?? 0;
      const boundary = (precedingWhiteIndex + 1) * whiteWidthPercent;
      const leftPercent =
        boundary - blackWidthPercent / 2 + offsetRatio * whiteWidthPercent;

      keys.push({
        id: note,
        note,
        pitchClass,
        octave,
        midi,
        freq,
        isBlack: true,
        whiteKeyIndex: precedingWhiteIndex,
        leftPercent,
        widthPercent: blackWidthPercent,
        keyboardBinding,
      });
    }
  }

  return keys;
}

export class VirtualPianoEngine {
  private startOctave: number;
  private octaveCount: 2 | 3;
  private skinId: PianoSkinId;
  private keys: PianoKeyDefinition[] = [];
  private keyById = new Map<string, PianoKeyDefinition>();
  private keyByBinding = new Map<string, PianoKeyDefinition>();

  private synth: PianoSynthesizer;
  private pointerNotes = new Map<number, string>(); // pointerId -> noteId
  private keyboardNotes = new Map<string, string>(); // normalized key -> noteId
  private manualNotes = new Set<string>();

  private guidedController: GuidedPlayAlongController | null = null;

  constructor(options: VirtualPianoOptions = {}) {
    this.octaveCount = options.octaveCount === 3 ? 3 : 2;
    this.startOctave = this.clampStartOctave(options.startOctave ?? 3);
    this.skinId = options.skin ?? 'adult_studio';
    this.synth = new PianoSynthesizer(options.audioContext);
    this.rebuildKeys();
  }

  private clampStartOctave(octave: number): number {
    const maxStart = 7 - this.octaveCount; // 2 octaves => max C5..B6; 3 octaves => max C4..B6
    return Math.max(1, Math.min(maxStart, Math.round(octave)));
  }

  private rebuildKeys(): void {
    this.keys = generatePianoKeys(this.startOctave, this.octaveCount);
    this.keyById.clear();
    this.keyByBinding.clear();

    for (const key of this.keys) {
      this.keyById.set(key.id, key);
      if (key.keyboardBinding) {
        this.keyByBinding.set(key.keyboardBinding.toUpperCase(), key);
      }
    }
  }

  public getKeys(): PianoKeyDefinition[] {
    return this.keys;
  }

  public getWhiteKeys(): PianoKeyDefinition[] {
    return this.keys.filter((k) => !k.isBlack);
  }

  public getBlackKeys(): PianoKeyDefinition[] {
    return this.keys.filter((k) => k.isBlack);
  }

  public getKey(noteId: string): PianoKeyDefinition | undefined {
    return this.keyById.get(noteId);
  }

  public getKeyForBinding(keyboardKey: string): PianoKeyDefinition | undefined {
    return this.keyByBinding.get(keyboardKey.toUpperCase());
  }

  public getStartOctave(): number {
    return this.startOctave;
  }

  public getOctaveCount(): 2 | 3 {
    return this.octaveCount;
  }

  public setOctaveCount(count: 2 | 3): void {
    this.releaseAll();
    this.octaveCount = count;
    this.startOctave = this.clampStartOctave(this.startOctave);
    this.rebuildKeys();
  }

  public shiftOctave(delta: number): number {
    const next = this.clampStartOctave(this.startOctave + delta);
    if (next !== this.startOctave) {
      this.releaseAll();
      this.startOctave = next;
      this.rebuildKeys();
    }
    return this.startOctave;
  }

  public setSkin(skinId: PianoSkinId): void {
    this.skinId = skinId;
  }

  public getSkinId(): PianoSkinId {
    return this.skinId;
  }

  public getSkin(): PianoSkinDefinition {
    return getPianoSkin(this.skinId);
  }

  public getSynthesizer(): PianoSynthesizer {
    return this.synth;
  }

  public attachAudioContext(ctx: AudioContext): void {
    this.synth.attachContext(ctx);
  }

  public setVolume(v: number): void {
    this.synth.setVolume(v);
  }

  public setMuted(muted: boolean): void {
    this.synth.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.synth.isMuted();
  }

  public getActiveNotes(): string[] {
    const active = new Set<string>();
    for (const note of this.pointerNotes.values()) active.add(note);
    for (const note of this.keyboardNotes.values()) active.add(note);
    for (const note of this.manualNotes) active.add(note);
    return Array.from(active);
  }

  public isNoteActive(noteId: string): boolean {
    if (this.manualNotes.has(noteId)) return true;
    for (const n of this.pointerNotes.values()) {
      if (n === noteId) return true;
    }
    for (const n of this.keyboardNotes.values()) {
      if (n === noteId) return true;
    }
    return false;
  }

  private isNoteHeldAnywhere(noteId: string): boolean {
    return this.isNoteActive(noteId);
  }

  public pressNote(noteId: string, velocity = 0.85): PianoPressEvent | null {
    const key = this.keyById.get(noteId);
    if (!key) return null;

    const alreadyHeld = this.isNoteHeldAnywhere(noteId);
    this.manualNotes.add(noteId);
    if (!alreadyHeld) {
      this.synth.noteOn(noteId, key.freq, velocity);
    }

    const guidedResult = this.guidedController
      ? this.guidedController.handleNoteHit(noteId)
      : undefined;

    return { key, guidedResult };
  }

  public releaseNote(noteId: string): void {
    if (!this.manualNotes.has(noteId)) return;
    this.manualNotes.delete(noteId);
    if (!this.isNoteHeldAnywhere(noteId)) {
      this.synth.noteOff(noteId);
    }
  }

  // =========================================================================
  // Multi-Touch & Glissando Pointer Handlers
  // =========================================================================

  public pointerDown(
    pointerId: number,
    noteId: string,
    velocity = 0.85
  ): PianoPressEvent | null {
    const key = this.keyById.get(noteId);
    if (!key) return null;

    const prevNote = this.pointerNotes.get(pointerId);
    if (prevNote === noteId) {
      return null;
    }

    this.pointerNotes.set(pointerId, noteId);

    if (prevNote && !this.isNoteHeldAnywhere(prevNote)) {
      this.synth.noteOff(prevNote);
    }

    this.synth.noteOn(noteId, key.freq, velocity);
    const guidedResult = this.guidedController
      ? this.guidedController.handleNoteHit(noteId)
      : undefined;

    return { key, guidedResult };
  }

  /**
   * Glissando handler: dragging across keys triggers the newly entered key
   * and releases the previous key without re-triggering on pointer jitter.
   */
  public pointerMove(
    pointerId: number,
    noteId: string | null,
    velocity = 0.82
  ): PianoPressEvent | null {
    if (!this.pointerNotes.has(pointerId)) {
      return null;
    }

    const prevNote = this.pointerNotes.get(pointerId);
    if (noteId === prevNote) {
      // Same key: ignore jitter
      return null;
    }

    if (!noteId || !this.keyById.has(noteId)) {
      this.pointerNotes.delete(pointerId);
      if (prevNote && !this.isNoteHeldAnywhere(prevNote)) {
        this.synth.noteOff(prevNote);
      }
      return null;
    }

    this.pointerNotes.set(pointerId, noteId);
    if (prevNote && !this.isNoteHeldAnywhere(prevNote)) {
      this.synth.noteOff(prevNote);
    }

    const key = this.keyById.get(noteId)!;
    this.synth.noteOn(noteId, key.freq, velocity);

    const guidedResult = this.guidedController
      ? this.guidedController.handleNoteHit(noteId)
      : undefined;

    return { key, guidedResult };
  }

  public pointerUp(pointerId: number): void {
    const prevNote = this.pointerNotes.get(pointerId);
    if (!prevNote) return;
    this.pointerNotes.delete(pointerId);
    if (!this.isNoteHeldAnywhere(prevNote)) {
      this.synth.noteOff(prevNote);
    }
  }

  public pointerCancel(pointerId: number): void {
    this.pointerUp(pointerId);
  }

  // =========================================================================
  // Desktop QWERTY Keyboard Handlers
  // =========================================================================

  public handleKeyDown(
    keyboardKey: string,
    isRepeat = false
  ): PianoPressEvent | null {
    if (isRepeat) return null;
    const normalized = keyboardKey.toUpperCase();
    const key = this.keyByBinding.get(normalized);
    if (!key) return null;

    if (this.keyboardNotes.has(normalized)) {
      return null;
    }

    const wasHeld = this.isNoteHeldAnywhere(key.id);
    this.keyboardNotes.set(normalized, key.id);
    if (!wasHeld) {
      this.synth.noteOn(key.id, key.freq, 0.85);
    }

    const guidedResult = this.guidedController
      ? this.guidedController.handleNoteHit(key.id)
      : undefined;

    return { key, guidedResult };
  }

  public handleKeyUp(keyboardKey: string): void {
    const normalized = keyboardKey.toUpperCase();
    const noteId = this.keyboardNotes.get(normalized);
    if (!noteId) return;
    this.keyboardNotes.delete(normalized);
    if (!this.isNoteHeldAnywhere(noteId)) {
      this.synth.noteOff(noteId);
    }
  }

  public releaseAll(): void {
    this.pointerNotes.clear();
    this.keyboardNotes.clear();
    this.manualNotes.clear();
    this.synth.stopAll();
  }

  // =========================================================================
  // Guided Play-Along Mode
  // =========================================================================

  public startGuidedSong(
    song: SongDefinition,
    options?: GuidedModeOptions
  ): GuidedModeSnapshot {
    this.guidedController = new GuidedPlayAlongController(song, options);
    this.guidedController.start();
    return this.guidedController.getSnapshot();
  }

  public getGuidedController(): GuidedPlayAlongController | null {
    return this.guidedController;
  }

  public updateGuided(deltaSec: number): GuidedModeSnapshot | null {
    if (!this.guidedController) return null;
    return this.guidedController.update(deltaSec);
  }

  public stopGuided(): void {
    if (this.guidedController) {
      this.guidedController.stop();
      this.guidedController = null;
    }
  }
}
