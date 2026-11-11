import { describe, it, expect } from 'vitest';
import {
  isGuessCorrect,
  normalizeText,
  calculateScore,
  calculateNextStreak,
  generateShareGrid
} from '../src';

describe('Text Normalization & Guess Matching', () => {
  it('normalizes accents, spaces, and casing', () => {
    expect(normalizeText('  Virat   Kohlī  ')).toBe('virat kohli');
    expect(normalizeText("Rashid Khan-Arman")).toBe('rashid khanarman');
  });

  it('matches exact and alias variants', () => {
    const canonical = 'AB de Villiers';
    const aliases = ['de villiers', 'abd', 'ab de villiers'];

    expect(isGuessCorrect('abd', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('AB de Villiers', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('  ab de villiers  ', canonical, aliases)).toBe(true);
    expect(isGuessCorrect('steve smith', canonical, aliases)).toBe(false);
  });

  it('allows 1 character typo tolerance on long names (>= 7 chars)', () => {
    expect(isGuessCorrect('Muralitharn', 'Muralitharan', ['muthiah muralitharan'])).toBe(true);
    expect(isGuessCorrect('Babarr', 'Babar Azam', ['babar'])).toBe(false); // Babar is < 7 chars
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
    expect(grid).toContain('https://crickame.com');
  });
});
