import { describe, expect, it } from 'vitest';
import {
  CANONICAL_BADGES,
  evaluatePlatformBadges,
  type PlayerCareerInput
} from '../src/badges';

describe('Modernized GAMEPAD.win Honor Badges Engine', () => {
  it('defines the 10 canonical platform & flagship badges', () => {
    expect(CANONICAL_BADGES).toHaveLength(10);
    const ids = CANONICAL_BADGES.map((b) => b.id);
    expect(ids).toContain('hat_trick');
    expect(ids).toContain('walking_cricinfo');
    expect(ids).toContain('banter_champion');
    expect(ids).toContain('night_watchman');
    expect(ids).toContain('century_club');
    expect(ids).toContain('subcontinent_pro');
    expect(ids).toContain('daily_regular');
    expect(ids).toContain('grand_slam_architect');
    expect(ids).toContain('grand_slam_streak');
    expect(ids).toContain('four_corners');
  });

  it('evaluates unlocked state correctly for achieved milestones', () => {
    const input: PlayerCareerInput = {
      cricketStreak: 3,
      cricketTotalPlayed: 100,
      cricketTotalWins: 25,
      cricketGuessDistribution: { 1: 1 },
      cricketDuelsWon: 15,
      platformStreaks: {
        platformStreak: { current: 3, max: 3, lastCompletedDate: '2026-11-16' },
        grandSlamStreak: { current: 2, max: 2, lastGrandSlamDate: '2026-11-16' },
        grandSlamDaysCount: 4
      },
      perGameWins: {
        crickiq: 5,
        gridlock: 5,
        minefield: 5,
        codebreak: 5
      }
    };

    const badges = evaluatePlatformBadges(input);

    const dailyRegular = badges.find((b) => b.id === 'daily_regular');
    expect(dailyRegular?.unlocked).toBe(true);
    expect(dailyRegular?.progress).toBe(3);

    const gsArchitect = badges.find((b) => b.id === 'grand_slam_architect');
    expect(gsArchitect?.unlocked).toBe(true);
    expect(gsArchitect?.progress).toBe(1);

    const gsStreak = badges.find((b) => b.id === 'grand_slam_streak');
    expect(gsStreak?.unlocked).toBe(true);
    expect(gsStreak?.progress).toBe(2);

    const hatTrick = badges.find((b) => b.id === 'hat_trick');
    expect(hatTrick?.unlocked).toBe(true);
    expect(hatTrick?.progress).toBe(3);

    const banter = badges.find((b) => b.id === 'banter_champion');
    expect(banter?.unlocked).toBe(true);
    expect(banter?.progress).toBe(15);

    const fourCorners = badges.find((b) => b.id === 'four_corners');
    expect(fourCorners?.unlocked).toBe(true);
    expect(fourCorners?.progress).toBe(20);
  });

  it('evaluates locked state for fresh player', () => {
    const input: PlayerCareerInput = {
      cricketStreak: 0,
      cricketTotalPlayed: 0,
      cricketTotalWins: 0,
      cricketGuessDistribution: {},
      cricketDuelsWon: 0,
      platformStreaks: {
        platformStreak: { current: 0, max: 0 },
        grandSlamStreak: { current: 0, max: 0 },
        grandSlamDaysCount: 0
      },
      perGameWins: {}
    };

    const badges = evaluatePlatformBadges(input);
    const unlocked = badges.filter((b) => b.unlocked);
    expect(unlocked).toHaveLength(0);
    badges.forEach((b) => {
      expect(b.progress).toBe(0);
    });
  });
});
