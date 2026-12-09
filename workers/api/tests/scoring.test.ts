import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/index';
import { resetMemoryScoringStore } from '../src/scoring';
import { resetRunTokenStore } from '../src/session-auth';
import { grantPlatformPassEntitlement, resetMemoryWalletStore } from '../src/wallet';

describe('Centralized Scoring API — Google Auth Gate, 5-Star SOT, Coins & Leaderboards', () => {
  const guestId = 'player_guest_unlinked_01';
  const authedId = 'player_google_authed_01';

  beforeEach(() => {
    vi.useRealTimers();
    resetMemoryScoringStore();
    resetMemoryWalletStore();
    resetRunTokenStore();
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
    expect(typeof data.sessionToken).toBe('string');
    return { playerId: data.player.id as string, token: data.sessionToken as string };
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
    const { playerId: linkedId, token } = await linkGoogleAccountForTest(authedId, 'sub_sot_tester_1', 'Amina Khan');

    // Daily Puzzle 1: GridLock 5-star (950 -> 40 Coins, 125 XP)
    const r1 = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId, 'X-Session-Token': token },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId, 'X-Session-Token': token },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId, 'X-Session-Token': token },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId, 'X-Session-Token': token },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': linkedId, 'X-Session-Token': token },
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

  it('enforces star-scaled arcade coins, atomic 5-run cap under concurrency, duplicate idempotency, booster multiplier (non-ranked only), and score validation', async () => {
    const { playerId: arcadePlayer, token: arcadeToken } = await linkGoogleAccountForTest(
      'player_arcade_econ_001',
      'google_sub_arcade_econ_001',
      'ArcadeTester'
    );

    // 1. Reject fabricated / impossible raw score (game-specific bound for slice-balance is 50,000)
    const badRes = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': arcadePlayer, 'X-Session-Token': arcadeToken },
      body: JSON.stringify({
        gameId: 'slice-balance',
        rawScore: 999999,
        won: true,
        mode: 'arcade',
        idempotencyKey: 'bad_score_1',
      }),
    });
    const badData = (await badRes.json()) as any;
    expect(badData.persisted).toBe(false);
    expect(badData.reason).toBe('SCORE_EXCEEDS_GAME_UPPER_BOUND');
    expect(badData.coinsAwarded).toBe(0);

    // 2. Concurrent submissions (8 simultaneous 5-star arcade runs) -> exactly 5 rewarded (50 Coins each = 250), 3 hit cap
    const concurrentReqs = Array.from({ length: 8 }, (_, idx) =>
      app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': arcadePlayer, 'X-Session-Token': arcadeToken },
        body: JSON.stringify({
          gameId: 'orbit-snap',
          rawScore: 12000, // 5 stars -> 50 Coins
          won: true,
          mode: 'arcade',
          challengeDate: '2020-01-01', // forged client date must be ignored
          idempotencyKey: `conc_run_${idx}`,
        }),
      }).then((r) => r.json() as Promise<any>)
    );
    const results = await Promise.all(concurrentReqs);
    const rewarded = results.filter((r) => r.coinsAwarded > 0);
    const capped = results.filter((r) => r.coinCapReached === true && r.coinsAwarded === 0);
    expect(rewarded.length).toBe(5);
    expect(capped.length).toBe(3);
    expect(rewarded.every((r) => r.coinsAwarded === 50)).toBe(true);

    // 3. Duplicate submission with same idempotencyKey grants 0 extra coins
    const dupRes = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': arcadePlayer, 'X-Session-Token': arcadeToken },
      body: JSON.stringify({
        gameId: 'orbit-snap',
        rawScore: 12000,
        won: true,
        mode: 'arcade',
        idempotencyKey: 'conc_run_0',
      }),
    });
    const dupData = (await dupRes.json()) as any;
    expect(dupData.idempotent).toBe(true);

    // 4. Grant Coin Booster -> lifts cap to 20 & applies 1.25x multiplier on non-ranked arcade run (50 * 1.25 = 63)
    await grantPlatformPassEntitlement({
      playerId: arcadePlayer,
      passId: 'coin_booster',
      grantType: 'coin_unlock',
    });

    const boostedRes = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': arcadePlayer, 'X-Session-Token': arcadeToken },
      body: JSON.stringify({
        gameId: 'snack-drop',
        rawScore: 12000, // 5 stars -> 50 * 1.25 = 63 Coins
        won: true,
        mode: 'arcade',
        idempotencyKey: 'boosted_run_6',
      }),
    });
    const boosted = (await boostedRes.json()) as any;
    expect(boosted.persisted).toBe(true);
    expect(boosted.coinsAwarded).toBe(63);
    expect(boosted.evaluation.coinMultiplierApplied).toBe(1.25);
    expect(boosted.evaluation.canonicalScore).toBe(12000); // score unaffected by pass
    expect(boosted.dailyRewardCap).toBe(20);

    // 5. Ranked submission MUST NOT receive coin multiplier (stays 50 Coins, multiplier = 1)
    const rankedRes = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': arcadePlayer, 'X-Session-Token': arcadeToken },
      body: JSON.stringify({
        gameId: 'snack-drop',
        rawScore: 12000,
        won: true,
        mode: 'arcade',
        isRanked: true,
        idempotencyKey: 'ranked_run_7',
      }),
    });
    const ranked = (await rankedRes.json()) as any;
    expect(ranked.coinsAwarded).toBe(50);
    expect(ranked.evaluation.coinMultiplierApplied).toBe(1);
  });

  it('scores Ricochet Shot, Carrom Strike, Turbo Ludo, and Classic Ludo with calibrated stars, score bounds, and arcade leaderboards', async () => {
    const { playerId: boardPlayer, token: boardToken } = await linkGoogleAccountForTest(
      'player_board_scores_01',
      'google_sub_board_scores_01',
      'BoardMaster'
    );

    const cases = [
      { gameId: 'ricochet-shot', rawScore: 3400, expectedStars: 4 },
      { gameId: 'carrom-strike', rawScore: 2500, expectedStars: 4 },
      { gameId: 'turbo-ludo', rawScore: 3700, expectedStars: 5 },
      { gameId: 'classic-ludo', rawScore: 4200, expectedStars: 5 },
    ];

    for (const c of cases) {
      const res = await app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': boardPlayer, 'X-Session-Token': boardToken },
        body: JSON.stringify({
          gameId: c.gameId,
          rawScore: c.rawScore,
          won: true,
          mode: 'arcade',
          idempotencyKey: `board_case_${c.gameId}`,
        }),
      });
      const data = (await res.json()) as any;
      expect(data.persisted).toBe(true);
      expect(data.evaluation.archetype).toBe('arcade');
      expect(data.evaluation.stars).toBe(c.expectedStars);

      const lbRes = await app.request(`/api/leaderboard?timeframe=arcade&game=${c.gameId}`);
      const lb = (await lbRes.json()) as any;
      expect(lb.entries.length).toBe(1);
      expect(lb.entries[0].score).toBe(c.rawScore);
    }

    // Score exceeding MAX_VALID_RAW_SCORES (100,000 for classic-ludo) is rejected
    const badRes = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': boardPlayer, 'X-Session-Token': boardToken },
      body: JSON.stringify({
        gameId: 'classic-ludo',
        rawScore: 500000,
        won: true,
        mode: 'arcade',
        idempotencyKey: 'board_bad_score',
      }),
    });
    const badData = (await badRes.json()) as any;
    expect(badData.persisted).toBe(false);
    expect(badData.reason).toBe('SCORE_EXCEEDS_GAME_UPPER_BOUND');
  });

  it('attests runs with signed single-use gpr1. runToken, clamps server duration, and blocks replay/speed-hack (S14.1)', async () => {
    const { playerId, token } = await linkGoogleAccountForTest(
      'player_anticheat_01',
      'google_sub_anticheat_01',
      'FairRunner'
    );

    vi.useFakeTimers();
    try {
      const startMs = new Date('2026-12-09T12:00:00Z').getTime();
      vi.setSystemTime(startMs);

      // 1. Start run -> receive signed gpr1. runToken
      const startRes = await app.request('/api/scores/run/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({ gameId: 'orbit-snap', mode: 'arcade' }),
      });
      expect(startRes.status).toBe(200);
      const startData = (await startRes.json()) as any;
      expect(typeof startData.runToken).toBe('string');
      expect(startData.runToken.startsWith('gpr1.')).toBe(true);

      // 2. Immediate (<2s) 5-star ceiling score with that runToken -> 422 IMPLAUSIBLE_RUN_DURATION
      const fastRes = await app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({
          gameId: 'orbit-snap',
          rawScore: 15000,
          won: true,
          mode: 'arcade',
          runToken: startData.runToken,
          idempotencyKey: 'fast_cheat_1',
        }),
      });
      expect(fastRes.status).toBe(422);
      const fastData = (await fastRes.json()) as any;
      expect(fastData.error).toBe('IMPLAUSIBLE_RUN_DURATION');

      // 3. Advance clock +12s -> valid attested run succeeds (runAttested: true)
      vi.setSystemTime(startMs + 12_000);
      const validRes = await app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({
          gameId: 'orbit-snap',
          rawScore: 15000,
          won: true,
          mode: 'arcade',
          durationSeconds: 0,
          runToken: startData.runToken,
          idempotencyKey: 'valid_attested_1',
        }),
      });
      expect(validRes.status).toBe(200);
      const validData = (await validRes.json()) as any;
      expect(validData.persisted).toBe(true);
      expect(validData.runAttested).toBe(true);

      // 4. Replay of the same single-use runToken -> 409 RUN_TOKEN_REPLAYED
      const replayRes = await app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({
          gameId: 'orbit-snap',
          rawScore: 15000,
          won: true,
          mode: 'arcade',
          runToken: startData.runToken,
          idempotencyKey: 'replay_attested_1',
        }),
      });
      expect(replayRes.status).toBe(409);
      const replayData = (await replayRes.json()) as any;
      expect(replayData.error).toBe('RUN_TOKEN_REPLAYED');

      // 5. Wrong-game or tampered runToken -> 400 INVALID_RUN_TOKEN
      const wrongGameRes = await app.request('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({
          gameId: 'stack-crush',
          rawScore: 500,
          won: true,
          mode: 'arcade',
          runToken: startData.runToken,
          idempotencyKey: 'wrong_game_1',
        }),
      });
      expect(wrongGameRes.status).toBe(400);
      const wrongGameData = (await wrongGameRes.json()) as any;
      expect(wrongGameData.error).toBe('INVALID_RUN_TOKEN');
    } finally {
      vi.useRealTimers();
    }
  });
});
