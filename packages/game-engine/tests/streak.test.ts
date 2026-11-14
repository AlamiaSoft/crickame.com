import { describe, expect, it } from 'vitest';
import {
  calculateStreakFromDates,
  calculateTwoTierStreaks,
  type DailyGameCompletionFact
} from '../src';

describe('Streak & Two-Tier Streak Engine', () => {
  describe('calculateStreakFromDates', () => {
    it('returns zero for empty dates', () => {
      const res = calculateStreakFromDates([], '2026-11-14');
      expect(res.currentStreak).toBe(0);
      expect(res.maxStreak).toBe(0);
      expect(res.playedToday).toBe(false);
    });

    it('calculates 1 for a single solve today', () => {
      const res = calculateStreakFromDates(['2026-11-14'], '2026-11-14');
      expect(res.currentStreak).toBe(1);
      expect(res.maxStreak).toBe(1);
      expect(res.playedToday).toBe(true);
    });

    it('retains active streak if played yesterday but not today', () => {
      const res = calculateStreakFromDates(['2026-11-12', '2026-11-13'], '2026-11-14');
      expect(res.currentStreak).toBe(2);
      expect(res.maxStreak).toBe(2);
      expect(res.playedToday).toBe(false);
    });

    it('resets current streak to zero if yesterday was missed', () => {
      const res = calculateStreakFromDates(['2026-11-10', '2026-11-11', '2026-11-12'], '2026-11-14');
      expect(res.currentStreak).toBe(0);
      expect(res.maxStreak).toBe(3);
      expect(res.playedToday).toBe(false);
    });

    it('deduplicates multiple plays on the same date without inflating streak', () => {
      const res = calculateStreakFromDates(
        ['2026-11-13', '2026-11-13', '2026-11-14', '2026-11-14'],
        '2026-11-14'
      );
      expect(res.currentStreak).toBe(2);
      expect(res.maxStreak).toBe(2);
    });
  });

  describe('calculateTwoTierStreaks', () => {
    const today = '2026-11-14';

    it('increments platform streak when 1 game is solved, but not Grand Slam streak', () => {
      const facts: DailyGameCompletionFact[] = [
        { gameId: 'crickiq', challengeDate: '2026-11-14', won: true },
        { gameId: 'gridlock', challengeDate: '2026-11-14', won: false }
      ];

      const res = calculateTwoTierStreaks(facts, today);
      expect(res.platformDaily.currentStreak).toBe(1);
      expect(res.platformDaily.playedToday).toBe(true);
      expect(res.grandSlam.currentStreak).toBe(0);
      expect(res.grandSlam.completedToday).toBe(false);
    });

    it('increments both platform and Grand Slam streak when all 4 games are solved', () => {
      const facts: DailyGameCompletionFact[] = [
        { gameId: 'crickiq', challengeDate: '2026-11-14', won: true },
        { gameId: 'gridlock', challengeDate: '2026-11-14', won: true },
        { gameId: 'minefield', challengeDate: '2026-11-14', won: true },
        { gameId: 'codebreak', challengeDate: '2026-11-14', won: true }
      ];

      const res = calculateTwoTierStreaks(facts, today);
      expect(res.platformDaily.currentStreak).toBe(1);
      expect(res.grandSlam.currentStreak).toBe(1);
      expect(res.grandSlam.completedToday).toBe(true);
      expect(res.grandSlam.grandSlamDatesCount).toBe(1);
    });

    it('handles multi-day consecutive sequences correctly', () => {
      const facts: DailyGameCompletionFact[] = [
        // Day 1 (yesterday) - all 4 solved
        { gameId: 'crickiq', challengeDate: '2026-11-13', won: true },
        { gameId: 'gridlock', challengeDate: '2026-11-13', won: true },
        { gameId: 'minefield', challengeDate: '2026-11-13', won: true },
        { gameId: 'codebreak', challengeDate: '2026-11-13', won: true },
        // Day 2 (today) - only 3 solved
        { gameId: 'crickiq', challengeDate: '2026-11-14', won: true },
        { gameId: 'gridlock', challengeDate: '2026-11-14', won: true },
        { gameId: 'minefield', challengeDate: '2026-11-14', won: true }
      ];

      const res = calculateTwoTierStreaks(facts, today);
      // Platform streak is 2 (played both yesterday and today)
      expect(res.platformDaily.currentStreak).toBe(2);
      // Grand Slam streak is 1 (completed yesterday, not completed today yet)
      expect(res.grandSlam.currentStreak).toBe(1);
      expect(res.grandSlam.completedToday).toBe(false);
    });
  });
});
