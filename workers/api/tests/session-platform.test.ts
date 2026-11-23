import { describe, expect, it } from 'vitest';
import app from '../src/index';

describe('GET /api/session Platform & Career Aggregation', () => {
  it('returns additive platform streaks, today progress, career summary, and 10 badges', async () => {
    const res = await app.request('/api/session', {
      method: 'GET',
      headers: {
        'X-Player-ID': 'test_player_phase06_step2'
      }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;

    // 1. Backward compatibility: legacy session keys intact
    expect(data.todayWicket).toBeDefined();
    expect(data.player).toBeDefined();
    expect(data.player.streak).toBeDefined();
    expect(data.player.stats).toBeDefined();
    expect(data.leaderboard).toBeDefined();

    // 2. Additive Platform namespace
    expect(data.platform).toBeDefined();
    expect(data.platform.today).toBeDefined();
    expect(data.platform.today.gamesTotal).toBeGreaterThanOrEqual(7);
    expect(data.platform.today.totalEligible).toBeGreaterThanOrEqual(7);
    expect(typeof data.platform.today.gamesCompleted).toBe('number');
    expect(typeof data.platform.today.completedCount).toBe('number');
    expect(typeof data.platform.today.isGrandSlam).toBe('boolean');

    expect(data.platform.streaks).toBeDefined();
    expect(data.platform.streaks.platformDaily).toBeDefined();
    expect(typeof data.platform.streaks.platformDaily.current).toBe('number');
    expect(typeof data.platform.streaks.platformDaily.max).toBe('number');

    expect(data.platform.streaks.grandSlam).toBeDefined();
    expect(typeof data.platform.streaks.grandSlam.current).toBe('number');
    expect(typeof data.platform.streaks.grandSlam.max).toBe('number');

    expect(data.platform.career).toBeDefined();
    expect(data.platform.career.crickiq).toBeDefined();
    expect(data.platform.career.gridlock).toBeDefined();
    expect(data.platform.career.minefield).toBeDefined();
    expect(data.platform.career.codebreak).toBeDefined();
    expect(data.platform.career['target-six']).toBeDefined();
    expect(data.platform.career['word-ladder-duel']).toBeDefined();
    expect(data.platform.career['daily-flip']).toBeDefined();
    expect(data.platform.career['number-steps']).toBeDefined();

    // 3. Exactly 10 badges (6 cricket + 4 platform)
    expect(data.player.badges).toHaveLength(10);
    const badgeIds = data.player.badges.map((b: any) => b.id);
    expect(badgeIds).toContain('hat_trick');
    expect(badgeIds).toContain('daily_regular');
    expect(badgeIds).toContain('grand_slam_architect');
    expect(badgeIds).toContain('grand_slam_streak');
    expect(badgeIds).toContain('four_corners');
  });
});
