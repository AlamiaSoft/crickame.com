import { describe, expect, it } from 'vitest';
import {
  calculateDailyGrandSlam,
  compareGrandSlamRankings,
  normalizeScore,
  MAX_GAME_SCORE,
  MAX_GRAND_SLAM_SCORE,
  type RawGameResult
} from '../src/grand-slam';

describe('Daily Grand Slam Normalization & Scoring', () => {
  it('normalizes max scores to 700 per game', () => {
    expect(normalizeScore('crickiq', 650, true)).toBe(700);
    expect(normalizeScore('gridlock', 1000, true)).toBe(700);
    expect(normalizeScore('minefield', 1000, true)).toBe(700);
    expect(normalizeScore('codebreak', 1000, true)).toBe(700);
  });

  it('normalizes lost or zero scores to 0', () => {
    expect(normalizeScore('crickiq', 0, false)).toBe(0);
    expect(normalizeScore('gridlock', 800, false)).toBe(0);
    expect(normalizeScore('minefield', 0, true)).toBe(0);
  });

  it('calculates full Grand Slam score (cap 3,000) when all 4 games are solved', () => {
    const results: RawGameResult[] = [
      { gameId: 'crickiq', challengeDate: '2026-11-14', won: true, rawScore: 650, durationSeconds: 40, completedAt: '2026-11-14T10:00:00Z' },
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:15:00Z' },
      { gameId: 'minefield', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 60, completedAt: '2026-11-14T10:30:00Z' },
      { gameId: 'codebreak', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 55, completedAt: '2026-11-14T10:45:00Z' }
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(4);
    expect(summary.isGrandSlam).toBe(true);
    expect(summary.totalGameScore).toBe(2800);
    expect(summary.bonusScore).toBe(200);
    expect(summary.totalGrandSlamScore).toBe(MAX_GRAND_SLAM_SCORE);
    expect(summary.totalDurationSeconds).toBe(205);
    expect(summary.lastSolvedAt).toBe('2026-11-14T10:45:00Z');
  });

  it('awards 0 bonus and lower total when only 3 games are solved', () => {
    const results: RawGameResult[] = [
      { gameId: 'crickiq', challengeDate: '2026-11-14', won: true, rawScore: 650, durationSeconds: 40, completedAt: '2026-11-14T10:00:00Z' },
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:15:00Z' },
      { gameId: 'minefield', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 60, completedAt: '2026-11-14T10:30:00Z' }
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(3);
    expect(summary.isGrandSlam).toBe(false);
    expect(summary.totalGameScore).toBe(2100);
    expect(summary.bonusScore).toBe(0);
    expect(summary.totalGrandSlamScore).toBe(2100);
  });

  it('deduplicates multiple submissions for the same game on the same date', () => {
    const results: RawGameResult[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 800, durationSeconds: 60, completedAt: '2026-11-14T10:00:00Z' },
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:10:00Z' }
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(1);
    expect(summary.gameScores['gridlock']?.rawScore).toBe(1000);
    expect(summary.totalGrandSlamScore).toBe(700);
  });

  describe('Deterministic Tie-Breaker Ordering', () => {
    const baseSummary = {
      playerId: 'p1',
      nickname: 'Player',
      challengeDate: '2026-11-14',
      gamesSolvedCount: 4,
      isGrandSlam: true,
      gameScores: {},
      totalGameScore: 2800,
      bonusScore: 200,
      totalGrandSlamScore: 3000,
      totalDurationSeconds: 200,
      lastSolvedAt: '2026-11-14T12:00:00Z'
    };

    it('ranks higher totalGrandSlamScore first', () => {
      const a = { ...baseSummary, playerId: 'a', totalGrandSlamScore: 3000 };
      const b = { ...baseSummary, playerId: 'b', totalGrandSlamScore: 2800 };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
      expect(compareGrandSlamRankings(b, a)).toBeGreaterThan(0);
    });

    it('breaks ties by gamesSolvedCount DESC', () => {
      const a = { ...baseSummary, playerId: 'a', totalGrandSlamScore: 2100, gamesSolvedCount: 4 };
      const b = { ...baseSummary, playerId: 'b', totalGrandSlamScore: 2100, gamesSolvedCount: 3 };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
    });

    it('breaks ties by totalDurationSeconds ASC', () => {
      const a = { ...baseSummary, playerId: 'a', totalDurationSeconds: 150 };
      const b = { ...baseSummary, playerId: 'b', totalDurationSeconds: 180 };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
    });

    it('breaks ties by lastSolvedAt ASC (earlier finish)', () => {
      const a = { ...baseSummary, playerId: 'a', lastSolvedAt: '2026-11-14T11:00:00Z' };
      const b = { ...baseSummary, playerId: 'b', lastSolvedAt: '2026-11-14T11:30:00Z' };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
    });

    it('breaks ties deterministically by playerId ASC when all metrics are identical', () => {
      const a = { ...baseSummary, playerId: 'player_alpha' };
      const b = { ...baseSummary, playerId: 'player_beta' };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
    });
  });
});
