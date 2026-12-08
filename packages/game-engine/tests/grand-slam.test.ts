import { describe, expect, it } from 'vitest';
import {
  calculateDailyGrandSlam,
  compareGrandSlamRankings,
  normalizeScore,
  MAX_GAME_SCORE,
  GRAND_SLAM_BONUS,
  type RawGameResult,
} from '../src/grand-slam';

describe('Daily Grand Slam Normalization & Scoring (SOT v2: 0–1,000 + 3-Game Sweep)', () => {
  it('normalizes max puzzle scores cleanly to 1,000 per game', () => {
    expect(MAX_GAME_SCORE).toBe(1000);
    expect(normalizeScore('crickiq', 650, true)).toBe(1000);
    expect(normalizeScore('gridlock', 1000, true)).toBe(1000);
    expect(normalizeScore('minefield', 1000, true)).toBe(1000);
    expect(normalizeScore('codebreak', 1000, true)).toBe(1000);
    expect(normalizeScore('target-six', 1250, true)).toBe(1000);
    expect(normalizeScore('word-ladder-duel', 1000, true)).toBe(1000);
    expect(normalizeScore('daily-flip', 1000, true)).toBe(1000);
    expect(normalizeScore('number-steps', 1000, true)).toBe(1000);
    expect(normalizeScore('floodit', 1400, true)).toBe(1000);
    expect(normalizeScore('sweepit', 1100, true)).toBe(1000);
  });

  it('normalizes lost or zero scores to 0', () => {
    expect(normalizeScore('crickiq', 0, false)).toBe(0);
    expect(normalizeScore('gridlock', 800, false)).toBe(0);
    expect(normalizeScore('minefield', 0, true)).toBe(0);
  });

  it('awards +200 Grand Slam Sweep Bonus once 3+ distinct daily puzzles are solved', () => {
    const results: RawGameResult[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:15:00Z' },
      { gameId: 'sweepit', challengeDate: '2026-11-14', won: true, rawScore: 1100, durationSeconds: 60, completedAt: '2026-11-14T10:30:00Z' },
      { gameId: 'codebreak', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 55, completedAt: '2026-11-14T10:45:00Z' },
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(3);
    expect(summary.isGrandSlam).toBe(true);
    expect(summary.totalGameScore).toBe(3000);
    expect(summary.bonusScore).toBe(GRAND_SLAM_BONUS);
    expect(summary.totalGrandSlamScore).toBe(3200);
    expect(summary.gameScores['gridlock']?.stars).toBe(5);
    expect(summary.totalDurationSeconds).toBe(165);
    expect(summary.lastSolvedAt).toBe('2026-11-14T10:45:00Z');
  });

  it('awards 0 sweep bonus when only 2 games are solved', () => {
    const results: RawGameResult[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:15:00Z' },
      { gameId: 'codebreak', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 60, completedAt: '2026-11-14T10:30:00Z' },
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(2);
    expect(summary.isGrandSlam).toBe(false);
    expect(summary.totalGameScore).toBe(2000);
    expect(summary.bonusScore).toBe(0);
    expect(summary.totalGrandSlamScore).toBe(2000);
  });

  it('deduplicates multiple submissions for the same game on the same date', () => {
    const results: RawGameResult[] = [
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 800, durationSeconds: 60, completedAt: '2026-11-14T10:00:00Z' },
      { gameId: 'gridlock', challengeDate: '2026-11-14', won: true, rawScore: 1000, durationSeconds: 50, completedAt: '2026-11-14T10:10:00Z' },
    ];

    const summary = calculateDailyGrandSlam('player_1', 'Player One', '2026-11-14', results);
    expect(summary.gamesSolvedCount).toBe(1);
    expect(summary.gameScores['gridlock']?.rawScore).toBe(1000);
    expect(summary.totalGrandSlamScore).toBe(1000);
  });

  describe('Deterministic Tie-Breaker Ordering', () => {
    const baseSummary = {
      playerId: 'p1',
      nickname: 'Player',
      challengeDate: '2026-11-14',
      gamesSolvedCount: 3,
      isGrandSlam: true,
      gameScores: {},
      totalGameScore: 3000,
      bonusScore: 200,
      totalGrandSlamScore: 3200,
      totalDurationSeconds: 165,
      lastSolvedAt: '2026-11-14T12:00:00Z',
    };

    it('ranks higher totalGrandSlamScore first', () => {
      const a = { ...baseSummary, playerId: 'a', totalGrandSlamScore: 3200 };
      const b = { ...baseSummary, playerId: 'b', totalGrandSlamScore: 2900 };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);
      expect(compareGrandSlamRankings(b, a)).toBeGreaterThan(0);
    });

    it('breaks ties by gamesSolvedCount DESC, totalDurationSeconds ASC, lastSolvedAt ASC, playerId ASC', () => {
      const a = { ...baseSummary, playerId: 'a', gamesSolvedCount: 4 };
      const b = { ...baseSummary, playerId: 'b', gamesSolvedCount: 3 };
      expect(compareGrandSlamRankings(a, b)).toBeLessThan(0);

      const faster = { ...baseSummary, playerId: 'a', totalDurationSeconds: 120 };
      const slower = { ...baseSummary, playerId: 'b', totalDurationSeconds: 180 };
      expect(compareGrandSlamRankings(faster, slower)).toBeLessThan(0);
    });
  });
});
