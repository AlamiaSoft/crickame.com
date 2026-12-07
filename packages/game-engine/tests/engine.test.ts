import { describe, it, expect } from 'vitest';
import {
  isGuessCorrect,
  normalizeText,
  calculateScore,
  calculateNextStreak,
  generateShareGrid,
  calculateWeeklyPoints,
  compareWeeklyRanks,
  calculatePercentile,
  type WeeklyLeaderboardEntry
} from '../src';

describe('Text Normalization & Guess Matching', () => {
  it('normalizes accents, spaces, and casing', () => {
    expect(normalizeText('  Virat   Kohlī  ')).toBe('virat kohli');
    expect(normalizeText("Rashid Khan-Arman")).toBe('rashid khanarman');
  });

  it('normalizes Urdu Nastaliq script and diacritics', () => {
    // Alif variants, yeh variants, kaf variants, tashkeel
    expect(normalizeText('بَابَر أَعْظَم')).toBe('بابر اعظم');
    expect(normalizeText('سَچِن تَنْڈُولکَر')).toBe('سچن تنڈولکر');
    // Arabic kaf (ك) normalized to Urdu kaf (ک)
    expect(normalizeText('كِرِكِٹ')).toBe('کرکٹ');
  });

  it('normalizes Hindi Devanagari script and nuktas', () => {
    // Nukta removal: क़ -> क
    expect(normalizeText('विराट् कोहली')).toBe('विराट् कोहली');
    expect(normalizeText('क़ासिम')).toBe('कासिम');
    // Chandrabindu to anusvara
    expect(normalizeText('हँसना')).toBe('हंसना');
  });

  it('matches exact and alias variants', () => {
    const canonical = 'AB de Villiers';
    const aliases = ['de villiers', 'abd', 'ab de villiers'];

    expect(isGuessCorrect('abd', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('AB de Villiers', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('  ab de villiers  ', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('steve smith', canonical, aliases)).toBe(false);
  });

  it('matches multilingual aliases in Urdu and Hindi', () => {
    const canonical = 'Babar Azam';
    const aliases = ['babar', 'بابر اعظم', 'बाबर आजम'];

    expect(isGuessCorrect('بابر اعظم', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('بَابَر أَعْظَم', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('बाबर आजम', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('babar', canonical, aliases)).toBe(true);
  });

  it('allows 1 character typo tolerance on long names (>= 7 chars)', () => {
    expect(isGuessCorrect('Muralitharn', 'Muralitharan', ['muthiah muralitharan'])).toBe(true);
    expect(isGuessCorrect('Babarr', 'Babar Azam', ['babar'])).toBe(false); // Babar is < 7 chars
  });
});

describe('Weekly Competition Scoring & Tie-Breakers', () => {
  it('calculates points from 100 on ball 1 down to 50 on ball 6', () => {
    expect(calculateWeeklyPoints(1, true)).toBe(100);
    expect(calculateWeeklyPoints(2, true)).toBe(90);
    expect(calculateWeeklyPoints(3, true)).toBe(80);
    expect(calculateWeeklyPoints(4, true)).toBe(70);
    expect(calculateWeeklyPoints(5, true)).toBe(60);
    expect(calculateWeeklyPoints(6, true)).toBe(50);
    expect(calculateWeeklyPoints(6, false)).toBe(0);
    expect(calculateWeeklyPoints(7, true)).toBe(0);
  });

  it('breaks ties deterministically in order of score, solved count, attempts, speed, timestamp', () => {
    const p1: WeeklyLeaderboardEntry = {
      playerId: 'p1',
      nickname: 'Alpha',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 12,
      totalTimeSeconds: 240,
      lastSolvedAt: '2026-11-12T10:00:00Z'
    };
    const p2: WeeklyLeaderboardEntry = {
      playerId: 'p2',
      nickname: 'Beta',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 14, // more attempts -> lower rank
      totalTimeSeconds: 200,
      lastSolvedAt: '2026-11-12T09:00:00Z'
    };
    const p3: WeeklyLeaderboardEntry = {
      playerId: 'p3',
      nickname: 'Gamma',
      totalScore: 650, // lower score
      puzzlesSolved: 7,
      totalAttempts: 10,
      totalTimeSeconds: 150,
      lastSolvedAt: '2026-11-12T08:00:00Z'
    };

    const sorted = [p3, p2, p1].sort(compareWeeklyRanks);
    expect(sorted[0]!.playerId).toBe('p1');
    expect(sorted[1]!.playerId).toBe('p2');
    expect(sorted[2]!.playerId).toBe('p3');
  });

  it('breaks ties on speed (level 4) and server timestamp (level 5) when earlier levels match', () => {
    // Both have 700 pts, 7 solved, 12 attempts
    const pFast: WeeklyLeaderboardEntry = {
      playerId: 'fast',
      nickname: 'FastPlayer',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 12,
      totalTimeSeconds: 150, // faster
      lastSolvedAt: '2026-11-12T12:00:00Z'
    };
    const pSlow: WeeklyLeaderboardEntry = {
      playerId: 'slow',
      nickname: 'SlowPlayer',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 12,
      totalTimeSeconds: 180, // slower
      lastSolvedAt: '2026-11-12T10:00:00Z'
    };
    expect([pSlow, pFast].sort(compareWeeklyRanks)[0]!.playerId).toBe('fast');

    // Both have 700 pts, 7 solved, 12 attempts, 150 seconds
    const pEarly: WeeklyLeaderboardEntry = {
      playerId: 'early',
      nickname: 'EarlyPlayer',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 12,
      totalTimeSeconds: 150,
      lastSolvedAt: '2026-11-12T08:00:00Z' // achieved earlier
    };
    const pLate: WeeklyLeaderboardEntry = {
      playerId: 'late',
      nickname: 'LatePlayer',
      totalScore: 700,
      puzzlesSolved: 7,
      totalAttempts: 12,
      totalTimeSeconds: 150,
      lastSolvedAt: '2026-11-12T09:00:00Z' // achieved later
    };
    expect([pLate, pEarly].sort(compareWeeklyRanks)[0]!.playerId).toBe('early');
  });

  it('calculates percentile cleanly', () => {
    expect(calculatePercentile(1, 100)).toBe(1);
    expect(calculatePercentile(4, 100)).toBe(4);
    expect(calculatePercentile(142, 3500)).toBe(5);
    expect(calculatePercentile(50, 100)).toBe(50);
  });
});

describe('Scoring Logic', () => {
  it('awards higher points for earlier attempts', () => {
    const score1 = calculateScore(1, 45);
    const score2 = calculateScore(2, 45);
    const score6 = calculateScore(6, 45);
    const scoreFailed = calculateScore(7, 45);

    expect(score1).toBeGreaterThan(score2);
    expect(score2).toBeGreaterThan(score6);
    expect(scoreFailed).toBe(0);
  });

  it('adds speed bonus for fast finishes', () => {
    const fastScore = calculateScore(1, 10);
    const slowScore = calculateScore(1, 75);
    expect(fastScore).toBeGreaterThan(slowScore);
  });
});

describe('Streak Calculation', () => {
  it('increments streak on consecutive daily wins', () => {
    const result = calculateNextStreak({
      lastPlayedDate: '2026-11-10',
      currentPlayDate: '2026-11-11',
      won: true,
      currentStreak: 4,
      maxStreak: 4,
      totalGamesPlayed: 5,
      totalWins: 4
    });

    expect(result.currentStreak).toBe(5);
    expect(result.maxStreak).toBe(5);
    expect(result.totalWins).toBe(5);
  });

  it('resets streak to 0 on loss', () => {
    const result = calculateNextStreak({
      lastPlayedDate: '2026-11-10',
      currentPlayDate: '2026-11-11',
      won: false,
      currentStreak: 10,
      maxStreak: 10,
      totalGamesPlayed: 10,
      totalWins: 10
    });

    expect(result.currentStreak).toBe(0);
    expect(result.maxStreak).toBe(10);
  });

  it('resets streak to 1 if a day was skipped between wins', () => {
    const result = calculateNextStreak({
      lastPlayedDate: '2026-11-08',
      currentPlayDate: '2026-11-11',
      won: true,
      currentStreak: 5,
      maxStreak: 5,
      totalGamesPlayed: 5,
      totalWins: 5
    });

    expect(result.currentStreak).toBe(1);
    expect(result.maxStreak).toBe(5);
  });
});

describe('Share Grid Generation', () => {
  it('formats spoiler-free emoji share text', () => {
    const grid = generateShareGrid({
      puzzleIdOrNumber: 42,
      attempts: [{ isCorrect: false }, { isCorrect: false }, { isCorrect: true }],
      streakDays: 7
    });

    expect(grid).toContain('CrickIQ #42 🏏 3/6');
    expect(grid).toContain('🟥🟥🟩');
    expect(grid).toContain('🔥 Streak: 7 days');
    expect(grid).toContain('https://play.gamepad.win');
  });
});
