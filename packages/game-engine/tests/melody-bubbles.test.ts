import { describe, expect, it } from 'vitest';
import { getSongById } from '../src/audio/song-catalog';
import {
  evaluateBubbleTiming,
  MAX_ACTIVE_BUBBLES,
  MelodyBubblesEngine,
} from '../src/games/melody-bubbles';

describe('MelodyBubblesEngine', () => {
  it('enforces the Melody Guarantee by playing sequential song notes on every pop', () => {
    const song = getSongById('twinkle-twinkle')!;
    const engine = new MelodyBubblesEngine({ mode: 'kids', song });
    engine.start();

    const playedSequence: string[] = [];
    for (let i = 0; i < 6; i++) {
      let snap = engine.getSnapshot();
      if (snap.bubbles.length === 0) {
        engine.spawnBubble();
        snap = engine.getSnapshot();
      }
      const targetBubble = snap.bubbles[0];
      const res = engine.popBubble(targetBubble.id);
      expect(res.popped).toBe(true);
      expect(res.noteIndex).toBe(i);
      playedSequence.push(res.playedNote!.note);
    }

    expect(playedSequence).toEqual(['C4', 'C4', 'G4', 'G4', 'A4', 'A4']);
  });

  it('caps active bubbles at 6 simultaneous bubbles on screen', () => {
    const song = getSongById('ode-to-joy')!;
    const engine = new MelodyBubblesEngine({ mode: 'kids', song });
    engine.start();

    for (let i = 0; i < 15; i++) {
      engine.update(0.6);
    }

    const snap = engine.getSnapshot();
    expect(snap.bubbles.length).toBeLessThanOrEqual(MAX_ACTIVE_BUBBLES);
    expect(snap.bubbles.length).toBe(MAX_ACTIVE_BUBBLES);
  });

  it('calculates Adult Harmonic Drift scores accurately (Perfect <= 45ms, Great <= 90ms, Early/Late > 90ms)', () => {
    expect(evaluateBubbleTiming(0)).toEqual({ judgement: 'perfect', points: 100 });
    expect(evaluateBubbleTiming(45)).toEqual({ judgement: 'perfect', points: 100 });
    expect(evaluateBubbleTiming(46)).toEqual({ judgement: 'great', points: 50 });
    expect(evaluateBubbleTiming(90)).toEqual({ judgement: 'great', points: 50 });
    expect(evaluateBubbleTiming(91)).toEqual({ judgement: 'early_late', points: 20 });

    const song = getSongById('autumn-leaves')!;
    const engine = new MelodyBubblesEngine({ mode: 'adult', song });
    engine.start();

    // Advance exactly to the first bubble's targetBeatTimeSec
    const leadSec = engine.getApproachLeadSec();
    const steps = 20;
    for (let i = 0; i < steps; i++) {
      engine.update(leadSec / steps);
    }

    const firstBubble = engine.getSnapshot().bubbles[0];
    expect(firstBubble.ringScale).toBeCloseTo(1, 1);

    const popResult = engine.popBubble(firstBubble.id);
    expect(popResult.judgement).toBe('perfect');
    expect(popResult.pointsAwarded).toBe(100);
    expect(popResult.combo).toBe(1);
  });

  it('activates ambient pad when Adult mode streak exceeds 10x', () => {
    const song = getSongById('canon-in-d')!;
    const engine = new MelodyBubblesEngine({ mode: 'adult', song });
    engine.start();

    for (let i = 0; i < 11; i++) {
      let snap = engine.getSnapshot();
      if (snap.bubbles.length === 0) {
        engine.spawnBubble();
        snap = engine.getSnapshot();
      }
      const target = snap.bubbles[0];
      const deltaNeeded = Math.max(0, target.targetBeatTimeSec - snap.elapsedSec);
      const chunks = Math.max(1, Math.ceil(deltaNeeded / 0.1));
      for (let c = 0; c < chunks; c++) {
        engine.update(deltaNeeded / chunks);
      }

      const currentBubble = engine
        .getSnapshot()
        .bubbles.find((b) => b.id === target.id);
      expect(currentBubble).toBeDefined();
      const result = engine.popBubble(currentBubble!.id);
      expect(result.judgement).toBe('perfect');
      if (i === 10) {
        expect(result.combo).toBe(11);
        expect(result.ambientPadTriggered).toBe(true);
      }
    }

    expect(engine.getSnapshot().ambientPadActive).toBe(true);
  });

  it('never penalizes Kids mode when bubbles float off screen and emits particles on pop', () => {
    const song = getSongById('mary-had-a-little-lamb')!;
    const engine = new MelodyBubblesEngine({ mode: 'kids', song });
    engine.start();

    // Pop 1 bubble to build combo & spawn particles
    const first = engine.getSnapshot().bubbles[0];
    engine.popBubble(first.id);
    expect(engine.getSnapshot().particles.length).toBeGreaterThan(0);
    expect(engine.getSnapshot().combo).toBe(1);

    // Let new bubbles float completely off the top
    for (let i = 0; i < 50; i++) {
      engine.update(0.2);
    }
    expect(engine.getSnapshot().combo).toBe(1);
  });

  it('transitions to completed state when the final note of the song is popped', () => {
    const song = getSongById('twinkle-twinkle')!;
    const engine = new MelodyBubblesEngine({ mode: 'kids', song });
    engine.start();

    for (let i = 0; i < song.notes.length; i++) {
      const b = engine.getSnapshot().bubbles[0] ?? engine.spawnBubble()!;
      const res = engine.popBubble(b.id);
      if (i === song.notes.length - 1) {
        expect(res.songCompleted).toBe(true);
      } else {
        expect(res.songCompleted).toBe(false);
      }
    }

    const finalSnap = engine.getSnapshot();
    expect(finalSnap.completed).toBe(true);
    expect(finalSnap.running).toBe(false);
    expect(finalSnap.notesPlayedCount).toBe(song.notes.length);
  });
});
