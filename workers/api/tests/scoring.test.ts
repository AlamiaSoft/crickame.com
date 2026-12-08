import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetMemoryScoringStore } from '../src/scoring';
import { resetMemoryWalletStore } from '../src/wallet';

describe('Centralized Scoring API — Google Auth Gate, 5-Star SOT, Coins & Leaderboards', () => {
  const guestId = 'player_guest_unlinked_01';
  const authedId = 'player_google_authed_01';

  beforeEach(() => {
    resetMemoryScoringStore();
    resetMemoryWalletStore();
  });

  async function linkGoogleAccountForTest(playerId: string, sub: string, name: string) {
    const res = await app.request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId },
      body: JSON.stringify({
        playerId,
        credential: `mock_google_token_${sub}:${sub}@example.com:${name}`,
      }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.success).toBe(true);
    return data.player.id as string;
  }

  it('refuses to persist scores, Coins, or XP for unauthenticated guest players and signals requiresAuth', async () => {
    const res = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': guestId },
      body: JSON.stringify({
        gameId: 'gridlock',
        rawScore: 960,
        won: true,
        mode: 'daily',
        durationSeconds: 42,
      }),
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.persisted).toBe(false);
    expect(data.requiresAuth).toBe(true);
    expect(data.reason).toBe('SIGN_IN_TO_SAVE_SCORES');
    expect(data.evaluation.canonicalScore).toBe(960);
    expect(data.evaluation.stars).toBe(5);
    expect(data.coinsAwarded).toBe(0);
    expect(data.xpAwarded).toBe(0);

    // Guest should NOT appear on Weekly XP leaderboard
    const xpRes = await app.request('/api/scores/weekly-xp');
    const xpData = (await xpRes.json()) as any;
    expect(xpData.entries.find((e: any) => e.playerId === guestId)).toBeUndefined();
  });

  it('persists scores, awards unified Coins + Weekly XP + 3-Game Daily Sweep Bonus for Google-authenticated players', async () => {
    const linkedId = await linkGoogleAccountForTest(authedId, 'sub_sot_tester_1', 'Amina Khan');

    // Daily Puzzle 1: GridLock 5-star (950 -> 40 Coins, 125 XP)
    const r1 = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId },
      body: JSON.stringify({
        gameId: 'gridlock',
        rawScore: 950,
        won: true,
        mode: 'daily',
        durationSeconds: 30,
        idempotencyKey: 'daily_test_1',
      }),
    });
    const d1 = (await r1.json()) as any;
    expect(d1.persisted).toBe(true);
    expect(d1.requiresAuth).toBe(false);
    expect(d1.evaluation.stars).toBe(5);
    expect(d1.coinsAwarded).toBe(40);
    expect(d1.xpAwarded).toBe(125);
    expect(d1.sweepBonusAwarded).toBe(false);

    // Duplicate idempotency key does NOT double-award Coins or XP
    const r1Dup = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId },
      body: JSON.stringify({
        gameId: 'gridlock',
        rawScore: 950,
        won: true,
        mode: 'daily',
        durationSeconds: 30,
        idempotencyKey: 'daily_test_1',
      }),
    });
    const d1Dup = (await r1Dup.json()) as any;
    expect(d1Dup.idempotent).toBe(true);

    // Daily Puzzle 2: FloodIt (won, 1000 raw -> normalized 714 -> 3 stars -> 25 Coins, 100 XP)
    const r2 = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId },
      body: JSON.stringify({
        gameId: 'floodit',
        rawScore: 1000,
        won: true,
        mode: 'daily',
        durationSeconds: 45,
        idempotencyKey: 'daily_test_2',
      }),
    });
    const d2 = (await r2.json()) as any;
    expect(d2.persisted).toBe(true);
    expect(d2.coinsAwarded).toBe(25);
    expect(d2.xpAwarded).toBe(100);
    expect(d2.sweepBonusAwarded).toBe(false);

    // Daily Puzzle 3: SweepIt (1100 -> 1000 canonical -> 5 stars + 3-game Sweep Bonus! 40+50=90 Coins, 125+100=225 XP)
    const r3 = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId },
      body: JSON.stringify({
        gameId: 'sweepit',
        rawScore: 1100,
        won: true,
        mode: 'daily',
        durationSeconds: 50,
        idempotencyKey: 'daily_test_3',
      }),
    });
    const d3 = (await r3.json()) as any;
    expect(d3.persisted).toBe(true);
    expect(d3.sweepBonusAwarded).toBe(true);
    expect(d3.coinsAwarded).toBe(90);
    expect(d3.xpAwarded).toBe(225);

    // Arcade Run: Galaxy Invaders (12,500 -> 5 stars -> 15 Coins, 75 XP)
    const rArcade = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId },
      body: JSON.stringify({
        gameId: 'galaxy-invaders',
        rawScore: 12500,
        won: true,
        mode: 'arcade',
        durationSeconds: 180,
        idempotencyKey: 'arcade_gi_1',
      }),
    });
    const dArcade = (await rArcade.json()) as any;
    expect(dArcade.persisted).toBe(true);
    expect(dArcade.evaluation.canonicalScore).toBe(12500);
    expect(dArcade.evaluation.stars).toBe(5);
    expect(dArcade.isNewBest).toBe(true);

    // Verify Arcade Leaderboard via canonical GET /api/leaderboard?timeframe=arcade&game=galaxy-invaders
    const lbArcadeRes = await app.request('/api/leaderboard?timeframe=arcade&game=galaxy-invaders');
    const lbArcade = (await lbArcadeRes.json()) as any;
    expect(lbArcade.entries).toHaveLength(1);
    expect(lbArcade.entries[0].score).toBe(12500);
    expect(lbArcade.entries[0].stars).toBe(5);

    // Verify Weekly All-Stars XP via canonical GET /api/leaderboard?timeframe=weekly&game=all
    const lbXpRes = await app.request('/api/leaderboard?timeframe=weekly&game=all', {
      headers: { 'X-Player-ID': linkedId },
    });
    const lbXp = (await lbXpRes.json()) as any;
    expect(lbXp.entries).toHaveLength(1);
    expect(lbXp.entries[0].totalXp).toBe(125 + 100 + 225 + 75);
  });

  it('keeps Kids Zone games isolated with 5-star evaluation, 0 Coins, 0 XP, and no auth prompt', async () => {
    const res = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': guestId },
      body: JSON.stringify({
        gameId: 'piano',
        rawScore: 1600,
        won: true,
      }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.persisted).toBe(false);
    expect(data.requiresAuth).toBe(false);
    expect(data.reason).toBe('KIDS_LOCAL_ONLY');
    expect(data.evaluation.stars).toBe(5);
    expect(data.coinsAwarded).toBe(0);
    expect(data.xpAwarded).toBe(0);
  });

  it('serves and updates live Google Auth config via Admin API without exposing secrets', async () => {
    const putRes = await app.request('/api/admin/auth-config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Key': 'crickiq-admin-secret-2026',
      },
      body: JSON.stringify({
        googleAuthEnabled: true,
        googleClientId: '1234567890-test.apps.googleusercontent.com',
        requireGoogleAuthForScores: true,
        updatedBy: 'test-admin',
      }),
    });
    expect(putRes.status).toBe(200);
    const putData = (await putRes.json()) as any;
    expect(putData.authConfig.googleClientId).toBe('1234567890-test.apps.googleusercontent.com');

    const pubRes = await app.request('/api/auth/config');
    expect(pubRes.status).toBe(200);
    const pubData = (await pubRes.json()) as any;
    expect(pubData.googleClientId).toBe('1234567890-test.apps.googleusercontent.com');
    expect(pubData.googleAuthEnabled).toBe(true);
    expect(pubData.requireGoogleAuthForScores).toBe(true);
    expect(pubData.googleClientSecret).toBeUndefined();
  });
});
