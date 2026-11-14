import { describe, expect, it } from 'vitest';
import { computePlatformStreaks, type DailyGameCompletionFact } from '../src/platform-streaks';
import { evaluatePlatformBadges } from '../src/badges';

const ACTIVE_GAMES = ['crickiq', 'gridlock', 'minefield', 'codebreak'];

describe('Platform Streaks & Grand Slam Aggregator', () => {
  it('increments platform streak when at least 1 game is solved per UTC date', () => {
    const facts: DailyGameCompletionFact[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-10', won: true, score: 700, durationSeconds: 60 },
      { gameId: 'minefield', challengeDate: '2026-11-11', won: true, score: 650, durationSeconds: 45 },
      { gameId: 'crickiq', challengeDate: '2026-11-12', won: true, score: 600, durationSeconds: 80 }
    ];

    const res = computePlatformStreaks(facts, ACTIVE_GAMES, '2026-11-12');
    expect(res.platformStreak.current).toBe(3);
    expect(res.platformStreak.max).toBe(3);
    expect(res.grandSlamStreak.current).toBe(0);
    expect(res.today.completedCount).toBe(1);
    expect(res.today.isGrandSlam).toBe(false);
  });

  it('increments Grand Slam streak only when all 4 distinct games are solved on the same UTC date', () => {
    const day1: DailyGameCompletionFact[] = [
      { gameId: 'crickiq', challengeDate: '2026-11-11', won: true, score: 600, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-11', won: true, score: 700, durationSeconds: 50 },
      { gameId: 'minefield', challengeDate: '2026-11-11', won: true, score: 650, durationSeconds: 40 },
      { gameId: 'codebreak', challengeDate: '2026-11-11', won: true, score: 680, durationSeconds: 55 }
    ];

    const day2: DailyGameCompletionFact[] = [
      { gameId: 'crickiq', challengeDate: '2026-11-12', won: true, score: 620, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 690, durationSeconds: 45 },
      { gameId: 'minefield', challengeDate: '2026-11-12', won: true, score: 640, durationSeconds: 50 },
      { gameId: 'codebreak', challengeDate: '2026-11-12', won: true, score: 670, durationSeconds: 55 }
    ];

    const res = computePlatformStreaks([...day1, ...day2], ACTIVE_GAMES, '2026-11-12');
    expect(res.platformStreak.current).toBe(2);
    expect(res.grandSlamStreak.current).toBe(2);
    expect(res.grandSlamStreak.max).toBe(2);
    expect(res.today.isGrandSlam).toBe(true);
    expect(res.today.wonCount).toBe(4);
  });

  it('awards platform streak but NOT grand slam when only 3 games are solved', () => {
    const day: DailyGameCompletionFact[] = [
      { gameId: 'crickiq', challengeDate: '2026-11-12', won: true, score: 600, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 700, durationSeconds: 50 },
      { gameId: 'minefield', challengeDate: '2026-11-12', won: true, score: 650, durationSeconds: 40 }
    ];

    const res = computePlatformStreaks(day, ACTIVE_GAMES, '2026-11-12');
    expect(res.platformStreak.current).toBe(1);
    expect(res.grandSlamStreak.current).toBe(0);
    expect(res.today.completedCount).toBe(3);
    expect(res.today.isGrandSlam).toBe(false);
  });

  it('breaks streak when a UTC calendar date is missed', () => {
    const facts: DailyGameCompletionFact[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-09', won: true, score: 700, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-10', won: true, score: 700, durationSeconds: 60 },
      // 2026-11-11 skipped
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 700, durationSeconds: 60 }
    ];

    const res = computePlatformStreaks(facts, ACTIVE_GAMES, '2026-11-12');
    expect(res.platformStreak.current).toBe(1);
    expect(res.platformStreak.max).toBe(2);
  });

  it('is idempotent: duplicate submissions on the same date do not inflate streaks', () => {
    const facts: DailyGameCompletionFact[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 700, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 700, durationSeconds: 60 },
      { gameId: 'gridlock', challengeDate: '2026-11-12', won: true, score: 700, durationSeconds: 60 }
    ];

    const res = computePlatformStreaks(facts, ACTIVE_GAMES, '2026-11-12');
    expect(res.platformStreak.current).toBe(1);
    expect(res.today.completedCount).toBe(1);
  });
});

describe('Platform Badges & Trophy Room Evaluator', () => {
  it('evaluates exactly 10 badges (6 cricket + 4 platform)', () => {
    const mockStreaks = computePlatformStreaks([], ACTIVE_GAMES, '2026-11-12');
    const badges = evaluatePlatformBadges({
      cricketStreak: 0,
      cricketTotalPlayed: 0,
      cricketTotalWins: 0,
      cricketGuessDistribution: {},
      cricketDuelsWon: 0,
      platformStreaks: mockStreaks,
      perGameWins: {}
    });

    expect(badges).toHaveLength(10);
    const platformBadges = badges.filter((b) => b.category === 'platform');
    expect(platformBadges).toHaveLength(4);
    expect(platformBadges.map((b) => b.id)).toEqual([
      'daily_regular',
      'grand_slam_architect',
      'grand_slam_streak',
      'four_corners'
    ]);
  });

  it('unlocks Daily Regular when platform streak >= 3', () => {
    const facts: DailyGameCompletionFact[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-10', won: true, score: 700, durationSeconds: 60 },
      { gameId: 'minefield', challengeDate: '2026-11-11', won: true, score: 650, durationSeconds: 45 },
      { gameId: 'crickiq', challengeDate: '2026-11-12', won: true, score: 600, durationSeconds: 80 }
    ];
    const streaks = computePlatformStreaks(facts, ACTIVE_GAMES, '2026-11-12');
    const badges = evaluatePlatformBadges({
      cricketStreak: 1,
      cricketTotalPlayed: 1,
      cricketTotalWins: 1,
      cricketGuessDistribution: { 1: 1 },
      cricketDuelsWon: 0,
      platformStreaks: streaks,
      perGameWins: { crickiq: 1, gridlock: 1, minefield: 1 }
    });

    const dailyRegular = badges.find((b) => b.id === 'daily_regular');
    expect(dailyRegular?.unlocked).toBe(true);
    expect(dailyRegular?.progress).toBe(3);
  });

  it('unlocks Grand Slam Architect and Streak with multi-day full solves', () => {
    const days = ['2026-11-11', '2026-11-12'];
    const facts: DailyGameCompletionFact[] = [];
    days.forEach((date) => {
      ACTIVE_GAMES.forEach((gameId) => {
        facts.push({ gameId, challengeDate: date, won: true, score: 700, durationSeconds: 50 });
      });
    });

    const streaks = computePlatformStreaks(facts, ACTIVE_GAMES, '2026-11-12');
    const badges = evaluatePlatformBadges({
      cricketStreak: 2,
      cricketTotalPlayed: 2,
      cricketTotalWins: 2,
      cricketGuessDistribution: {},
      cricketDuelsWon: 0,
      platformStreaks: streaks,
      perGameWins: { crickiq: 2, gridlock: 2, minefield: 2, codebreak: 2 }
    });

    const architect = badges.find((b) => b.id === 'grand_slam_architect');
    expect(architect?.unlocked).toBe(true);

    const grandSlamStreak = badges.find((b) => b.id === 'grand_slam_streak');
    expect(grandSlamStreak?.unlocked).toBe(true);
  });

  it('unlocks Four Corners only when all 4 games reach >= 5 wins', () => {
    const mockStreaks = computePlatformStreaks([], ACTIVE_GAMES, '2026-11-12');
    const badgePartial = evaluatePlatformBadges({
      cricketStreak: 5,
      cricketTotalPlayed: 10,
      cricketTotalWins: 5,
      cricketGuessDistribution: {},
      cricketDuelsWon: 0,
      platformStreaks: mockStreaks,
      perGameWins: { crickiq: 5, gridlock: 5, minefield: 5, codebreak: 4 } // codebreak is 4, needs 5
    });
    expect(badgePartial.find((b) => b.id === 'four_corners')?.unlocked).toBe(false);

    const badgeComplete = evaluatePlatformBadges({
      cricketStreak: 5,
      cricketTotalPlayed: 10,
      cricketTotalWins: 5,
      cricketGuessDistribution: {},
      cricketDuelsWon: 0,
      platformStreaks: mockStreaks,
      perGameWins: { crickiq: 5, gridlock: 5, minefield: 5, codebreak: 5 }
    });
    expect(badgeComplete.find((b) => b.id === 'four_corners')?.unlocked).toBe(true);
  });
});
