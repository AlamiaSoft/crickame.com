import { describe, expect, it } from 'vitest';
import {
  PLATFORM_SCORING_CONFIG,
  calculatePlatformStars,
  evaluatePlatformScore,
  formatFiveStars,
  getGameArchetype,
  getUtcWeekKey,
  normalizePuzzleScoreTo1000,
} from '../src/scoring-sot';

describe('Centralized Platform Scoring SOT (v2 — 5-Star, 0-1000 Puzzles, Unified Coins & XP)', () => {
  it('enforces Free Practice and Google-Auth-gated persistence in SOT constants', () => {
    expect(PLATFORM_SCORING_CONFIG.MAX_STARS).toBe(5);
    expect(PLATFORM_SCORING_CONFIG.PUZZLE_MAX_SCORE).toBe(1000);
    expect(PLATFORM_SCORING_CONFIG.PRACTICE_IS_FREE).toBe(true);
    expect(PLATFORM_SCORING_CONFIG.PRACTICE_COIN_COST).toBe(0);
    expect(PLATFORM_SCORING_CONFIG.REQUIRE_GOOGLE_AUTH_FOR_PERSISTENCE).toBe(true);
  });

  it('maps puzzle scores onto the 0–5 star scale cleanly', () => {
    expect(calculatePlatformStars('gridlock', 0, false)).toBe(0);
    expect(calculatePlatformStars('gridlock', 120, true)).toBe(1);
    expect(calculatePlatformStars('gridlock', 400, true)).toBe(2);
    expect(calculatePlatformStars('gridlock', 600, true)).toBe(3);
    expect(calculatePlatformStars('gridlock', 820, true)).toBe(4);
    expect(calculatePlatformStars('gridlock', 950, true)).toBe(5);
    expect(formatFiveStars(4)).toBe('★★★★☆');
    expect(formatFiveStars(5)).toBe('★★★★★');
  });

  it('normalizes difficulty-scaled puzzles onto 0–1,000', () => {
    expect(normalizePuzzleScoreTo1000('merge-rush', 800, true, 'easy')).toBe(1000);
    expect(normalizePuzzleScoreTo1000('merge-rush', 2300, true, 'hard')).toBe(1000);
    expect(normalizePuzzleScoreTo1000('circuit-run', 1800, true, 'medium')).toBe(1000);
    expect(normalizePuzzleScoreTo1000('target-six', 1250, true)).toBe(1000);
  });

  it('awards daily puzzle Coins + 5-star bonus + Weekly XP', () => {
    const fiveStar = evaluatePlatformScore({
      gameId: 'gridlock',
      rawScore: 960,
      won: true,
      mode: 'daily',
    });
    expect(fiveStar.canonicalScore).toBe(960);
    expect(fiveStar.stars).toBe(5);
    expect(fiveStar.coinsEarned).toBe(40); // 25 + 15
    expect(fiveStar.xpEarned).toBe(125); // 100 + 25
    expect(fiveStar.qualifiesForGrandSlam).toBe(true);
    expect(fiveStar.requiresGoogleAuthToPersist).toBe(true);

    const fourStar = evaluatePlatformScore({
      gameId: 'gridlock',
      rawScore: 800,
      won: true,
      mode: 'daily',
    });
    expect(fourStar.stars).toBe(4);
    expect(fourStar.coinsEarned).toBe(25);
    expect(fourStar.xpEarned).toBe(100);
  });

  it('keeps arcade high scores unbounded and caps daily arcade Coin/XP farming', () => {
    expect(getGameArchetype('galaxy-invaders')).toBe('arcade');
    const run = evaluatePlatformScore({
      gameId: 'galaxy-invaders',
      rawScore: 14500,
      won: true,
      mode: 'arcade',
      rewardedRunsToday: 0,
    });
    expect(run.canonicalScore).toBe(14500);
    expect(run.stars).toBe(5);
    expect(run.coinsEarned).toBe(15);
    expect(run.xpEarned).toBe(75); // 50 + 25
    expect(run.qualifiesForArcadeLeaderboard).toBe(true);
    expect(run.qualifiesForGrandSlam).toBe(false);

    const cappedRun = evaluatePlatformScore({
      gameId: 'galaxy-invaders',
      rawScore: 14500,
      won: true,
      mode: 'arcade',
      rewardedRunsToday: 5,
    });
    expect(cappedRun.coinsEarned).toBe(0);
    expect(cappedRun.xpEarned).toBe(0);
  });

  it('keeps Kids Zone strictly COPPA-isolated (5 stars, 0 coins, 0 XP, no auth gate)', () => {
    const kidsRun = evaluatePlatformScore({
      gameId: 'piano',
      rawScore: 1600,
      won: true,
    });
    expect(kidsRun.archetype).toBe('kids');
    expect(kidsRun.stars).toBe(5);
    expect(kidsRun.coinsEarned).toBe(0);
    expect(kidsRun.xpEarned).toBe(0);
    expect(kidsRun.requiresGoogleAuthToPersist).toBe(false);
  });

  it('computes deterministic UTC ISO week keys', () => {
    expect(getUtcWeekKey(new Date('2026-12-08T00:00:00Z'))).toMatch(/^2026-W\d{2}$/);
  });
});
