import { describe, expect, it } from 'vitest';
import {
  BonusModeTracker,
  createInactiveBonusSnapshot,
} from '../src/games/arcade-pack/bonusMode';

describe('BonusModeTracker (reusable arcade-pack kit)', () => {
  it('activates cleanly at exact quota without pausing or double-counting activation hit', () => {
    const tracker = new BonusModeTracker();
    tracker.reset(14, 30);

    for (let i = 1; i <= 13; i++) {
      const res = tracker.recordProgress(i, 10);
      expect(res.justActivated).toBe(false);
      expect(res.isBonusHit).toBe(false);
      expect(res.scoreMultiplier).toBe(1);
    }
    expect(tracker.snapshot().active).toBe(false);

    const activate = tracker.recordProgress(14, 20);
    expect(activate.justActivated).toBe(true);
    expect(activate.isBonusHit).toBe(false);
    expect(activate.scoreMultiplier).toBe(1);

    const snap = tracker.snapshot();
    expect(snap.active).toBe(true);
    expect(snap.bonusKills).toBe(0);
    expect(snap.bonusCoins).toBe(0);
    expect(snap.toastRemainingSec).toBeCloseTo(2.6, 4);
    expect(snap.celebrationPulse).toBeCloseTo(1, 4);
    expect(snap.remainingSec).toBeCloseTo(10, 4);
    expect(snap.timeProgress).toBeCloseTo(1, 4);
  });

  it('applies 1.5x score multiplier and +5 bonus coins capped at 100 on overkill hits', () => {
    const tracker = new BonusModeTracker();
    tracker.reset(5, 25);

    tracker.recordProgress(5, 10);
    const firstBonus = tracker.recordProgress(6, 11);
    expect(firstBonus.justActivated).toBe(false);
    expect(firstBonus.isBonusHit).toBe(true);
    expect(firstBonus.scoreMultiplier).toBe(1.5);
    expect(firstBonus.bonusKills).toBe(1);
    expect(tracker.snapshot().bonusCoins).toBe(5);

    for (let i = 7; i <= 35; i++) {
      tracker.recordProgress(i, 12);
    }
    expect(tracker.snapshot().bonusKills).toBe(30);
    expect(tracker.snapshot().bonusCoins).toBe(100);
  });

  it('never activates when quota is 0 (e.g. boss stages)', () => {
    const tracker = new BonusModeTracker();
    tracker.reset(0, 60);

    const res = tracker.recordProgress(25, 15);
    expect(res.justActivated).toBe(false);
    expect(res.isBonusHit).toBe(false);
    expect(tracker.snapshot().active).toBe(false);
  });

  it('decays toast/celebration pulse and drains bar smoothly via tick()', () => {
    const tracker = new BonusModeTracker();
    tracker.reset(10, 30);

    tracker.recordProgress(10, 20);
    tracker.tick(0.625, 25, true);

    const mid = tracker.snapshot();
    expect(mid.toastRemainingSec).toBeCloseTo(1.975, 3);
    expect(mid.celebrationPulse).toBeCloseTo(0.5, 3);
    expect(mid.remainingSec).toBeCloseTo(5, 3);
    expect(mid.timeProgress).toBeCloseTo(0.5, 3);
    expect(mid.allWavesSpawned).toBe(true);

    tracker.tick(5, 32, true);
    const end = tracker.snapshot();
    expect(end.toastRemainingSec).toBe(0);
    expect(end.celebrationPulse).toBe(0);
    expect(end.remainingSec).toBe(0);
    expect(end.timeProgress).toBe(0);
  });

  it('resets state cleanly across stages and supports inactive helper', () => {
    const tracker = new BonusModeTracker();
    tracker.reset(2, 10);
    tracker.recordProgress(2, 4);
    tracker.recordProgress(3, 5);
    expect(tracker.snapshot().active).toBe(true);

    tracker.reset(14, 28);
    expect(tracker.snapshot()).toMatchObject({
      active: false,
      bonusKills: 0,
      bonusCoins: 0,
      toastRemainingSec: 0,
      celebrationPulse: 0,
    });
    expect(createInactiveBonusSnapshot().active).toBe(false);
  });
});
