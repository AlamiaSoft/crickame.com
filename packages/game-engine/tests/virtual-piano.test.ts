import { describe, expect, it } from 'vitest';
import { getSongById } from '../src/audio/song-catalog';
import {
  generatePianoKeys,
  getPianoSkin,
  VirtualPianoEngine,
} from '../src/games/virtual-piano';

describe('VirtualPianoEngine', () => {
  it('calculates exact standard frequencies rounded to 2 decimals (A4 = 440 Hz, C4 = 261.63 Hz)', () => {
    const keys = generatePianoKeys(3, 2);
    expect(keys).toHaveLength(24);

    const a4 = keys.find((k) => k.note === 'A4');
    const c4 = keys.find((k) => k.note === 'C4');
    const c3 = keys.find((k) => k.note === 'C3');

    expect(a4?.freq).toBe(440);
    expect(c4?.freq).toBe(261.63);
    expect(c3?.freq).toBe(130.81);
  });

  it('generates 2 or 3 octaves with accurate white and black key layout geometry', () => {
    const twoOctaves = new VirtualPianoEngine({ startOctave: 3, octaveCount: 2 });
    expect(twoOctaves.getKeys()).toHaveLength(24);
    expect(twoOctaves.getWhiteKeys()).toHaveLength(14);
    expect(twoOctaves.getBlackKeys()).toHaveLength(10);

    const threeOctaves = new VirtualPianoEngine({ startOctave: 3, octaveCount: 3 });
    expect(threeOctaves.getKeys()).toHaveLength(36);
    expect(threeOctaves.getWhiteKeys()).toHaveLength(21);
    expect(threeOctaves.getBlackKeys()).toHaveLength(15);

    const whites = threeOctaves.getWhiteKeys();
    const totalWhiteWidth = whites.reduce((sum, k) => sum + k.widthPercent, 0);
    expect(totalWhiteWidth).toBeCloseTo(100, 4);
  });

  it('clamps octave shifting cleanly within safe boundaries', () => {
    const piano = new VirtualPianoEngine({ startOctave: 3, octaveCount: 2 });
    expect(piano.getStartOctave()).toBe(3);

    piano.shiftOctave(-10);
    expect(piano.getStartOctave()).toBe(1);
    expect(piano.getKeys()[0].note).toBe('C1');

    piano.shiftOctave(10);
    expect(piano.getStartOctave()).toBe(5);
    expect(piano.getKeys()[0].note).toBe('C5');
    expect(piano.getKeys()[23].note).toBe('B6');

    piano.setOctaveCount(3);
    expect(piano.getStartOctave()).toBe(4);
    expect(piano.getKeys()).toHaveLength(36);
  });

  it('tracks note press state and polyphonic triggers safely in headless Node', () => {
    const piano = new VirtualPianoEngine({ startOctave: 3, octaveCount: 2 });

    const p1 = piano.pressNote('C4');
    const p2 = piano.pressNote('E4');
    const p3 = piano.pressNote('G4');

    expect(p1?.key.note).toBe('C4');
    expect(p2?.key.note).toBe('E4');
    expect(p3?.key.note).toBe('G4');
    expect(piano.getActiveNotes().sort()).toEqual(['C4', 'E4', 'G4']);

    piano.releaseNote('E4');
    expect(piano.isNoteActive('E4')).toBe(false);
    expect(piano.isNoteActive('C4')).toBe(true);

    piano.releaseAll();
    expect(piano.getActiveNotes()).toHaveLength(0);
  });

  it('supports multi-touch and glissando drag without jitter re-triggering', () => {
    const piano = new VirtualPianoEngine({ startOctave: 3, octaveCount: 2 });

    const first = piano.pointerDown(1, 'C4');
    expect(first?.key.note).toBe('C4');

    // Jitter on the same key returns null (no re-trigger)
    const jitter = piano.pointerMove(1, 'C4');
    expect(jitter).toBeNull();

    // Dragging onto D4 releases C4 and triggers D4
    const glide = piano.pointerMove(1, 'D4');
    expect(glide?.key.note).toBe('D4');
    expect(piano.isNoteActive('C4')).toBe(false);
    expect(piano.isNoteActive('D4')).toBe(true);

    // Simultaneous second finger on G4
    const finger2 = piano.pointerDown(2, 'G4');
    expect(finger2?.key.note).toBe('G4');
    expect(piano.getActiveNotes().sort()).toEqual(['D4', 'G4']);

    piano.pointerUp(1);
    expect(piano.getActiveNotes()).toEqual(['G4']);
    piano.pointerUp(2);
    expect(piano.getActiveNotes()).toHaveLength(0);
  });

  it('maps lower and upper desktop QWERTY keyboard bindings correctly', () => {
    const piano = new VirtualPianoEngine({ startOctave: 3, octaveCount: 2 });

    const lowerC = piano.handleKeyDown('z');
    expect(lowerC?.key.note).toBe('C3');

    // Ignore key repeat events
    expect(piano.handleKeyDown('z', true)).toBeNull();

    const upperA = piano.handleKeyDown('y');
    expect(upperA?.key.note).toBe('A4');
    expect(upperA?.key.freq).toBe(440);

    piano.handleKeyUp('z');
    piano.handleKeyUp('y');
    expect(piano.getActiveNotes()).toHaveLength(0);
  });

  it('provides dual visual skins (kids_rainbow with animals & adult_studio)', () => {
    const kidsSkin = getPianoSkin('kids_rainbow');
    const adultSkin = getPianoSkin('adult_studio');
    const piano = new VirtualPianoEngine({ startOctave: 4, octaveCount: 2 });
    const c4 = piano.getKey('C4')!;

    expect(kidsSkin.showAnimalIcons).toBe(true);
    expect(c4.animalEmoji).toBe('🐱');
    expect(c4.solfege).toBe('Do');
    expect(kidsSkin.getKeyColors(c4).idleBackground).toBe('#EF4444');

    expect(adultSkin.showAnimalIcons).toBe(false);
    expect(adultSkin.getKeyColors(c4).idleBackground).toBe('#FAF7F0');
  });

  it('tracks guided falling notes and scores accurate target hits', () => {
    const song = getSongById('twinkle-twinkle')!;
    expect(song).toBeDefined();

    const piano = new VirtualPianoEngine({ startOctave: 4, octaveCount: 2 });
    piano.startGuidedSong(song, { waitMode: true });

    // Advance 0.8s lead-in so first note (C4) arrives at hit line
    const snap = piano.updateGuided(0.8);
    expect(snap?.targetNotes).toContain('C4');

    const hit1 = piano.pressNote('C4');
    expect(hit1?.guidedResult?.matched).toBe(true);
    expect(hit1?.guidedResult?.judgement).toBe('perfect');
    expect(hit1?.guidedResult?.pointsAwarded).toBe(100);
  });
});
