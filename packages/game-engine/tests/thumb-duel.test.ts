import { describe, expect, it } from 'vitest';
import {
  buildThumbDuelShareText,
  buildThumbDuelShareUrl,
  computeThumbDuelAverageMs,
  computeThumbDuelScore,
  createThumbDuelRng,
  getThumbDuelRank,
  parseThumbDuelChallengeParams,
  planThumbDuelRound,
} from '../src/games/thumb-duel';

describe('Thumb Duel domain engine', () => {
  it('generates identical deterministic sequences for identical seeds', () => {
    const rngA = createThumbDuelRng(424242);
    const rngB = createThumbDuelRng(424242);

    const plansA = [0, 1, 2, 3, 4, 5].map((s) => planThumbDuelRound(s, rngA));
    const plansB = [0, 1, 2, 3, 4, 5].map((s) => planThumbDuelRound(s, rngB));

    expect(plansA).toEqual(plansB);
  });

  it('never schedules fake-outs on streak 0 and clamps maxWindowMs at >= 420ms', () => {
    const rng = createThumbDuelRng(1337);
    for (let i = 0; i < 20; i++) {
      const firstRound = planThumbDuelRound(0, rng);
      expect(firstRound.hasFakeout).toBe(false);
      expect(firstRound.decoy).toBeNull();
      expect(firstRound.postFakeDelayMs).toBe(0);
    }

    const highStreakRound = planThumbDuelRound(15, rng);
    expect(highStreakRound.speedFactor).toBe(0.45);
    expect(highStreakRound.maxWindowMs).toBeGreaterThanOrEqual(420);
  });

  it('produces fake-outs and decoy metadata on higher streaks', () => {
    const rng = createThumbDuelRng(99);
    let sawFakeout = false;
    for (let i = 0; i < 25; i++) {
      const plan = planThumbDuelRound(6, rng);
      if (plan.hasFakeout) {
        sawFakeout = true;
        expect(plan.decoy).not.toBeNull();
        expect(plan.decoy?.text.length).toBeGreaterThan(0);
        expect(plan.postFakeDelayMs).toBeGreaterThan(0);
      }
    }
    expect(sawFakeout).toBe(true);
  });

  it('computes averages, scores, and reflex ranks accurately', () => {
    expect(computeThumbDuelAverageMs([])).toBe(0);
    expect(computeThumbDuelAverageMs([200, 240, 260])).toBe(233);

    expect(computeThumbDuelScore(0, [])).toBe(0);
    expect(computeThumbDuelScore(3, [220, 240, 260])).toBeGreaterThan(computeThumbDuelScore(1, [350]));
    expect(computeThumbDuelScore(10, new Array(10).fill(180))).toBeGreaterThan(2500);

    expect(getThumbDuelRank(195, 11)).toBe('⚡ Cyber Ninja');
    expect(getThumbDuelRank(240, 7)).toBe('🐆 Apex Predator');
    expect(getThumbDuelRank(310, 4)).toBe('🎯 Sharp Shooter');
    expect(getThumbDuelRank(350, 2)).toBe('🐢 Sleepy Thumb');
  });

  it('parses and builds seeded challenge URLs safely', () => {
    expect(parseThumbDuelChallengeParams('?seed=51234&streak=7&ms=215')).toEqual({
      seed: 51234,
      rivalStreak: 7,
      rivalMs: 215,
    });
    expect(parseThumbDuelChallengeParams('?seed=abc&streak=-2&ms=0')).toEqual({
      seed: null,
      rivalStreak: null,
      rivalMs: null,
    });

    const url = buildThumbDuelShareUrl('https://play.gamepad.win/arcade/thumb-duel?foo=1', 51234, 7, 215);
    expect(url).toBe('https://play.gamepad.win/arcade/thumb-duel?seed=51234&streak=7&ms=215');

    const text = buildThumbDuelShareText(url, 7, 215);
    expect(text).toContain('7-streak (215ms avg)');
    expect(text).toContain(url);
  });
});
