import { describe, it, expect } from 'vitest';
import app from '../src/index';
import { ensurePlayer, getPlayerByGoogleSub, linkGoogleAccount, memoryStore } from '../src/db';
import { SEED_PUZZLES } from '@crickiq/content';

describe('CrickIQ Cloudflare Workers API', () => {
  it('responds with 200 on /health', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.app).toBe('CrickIQ API');
  });

  it('never leaks answers or aliases on GET /api/puzzles/daily', async () => {
    const res = await app.request('/api/puzzles/daily', {
      headers: { 'X-Player-ID': 'test_player_1' }
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();

    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('question');
    expect(body).toHaveProperty('category');
    expect(body).toHaveProperty('revealedHints');

    // Strict security assertion: answer fields must NOT exist!
    expect(body.correct_answer).toBeUndefined();
    expect(body.correctAnswer).toBeUndefined();
    expect(body.accepted_variants).toBeUndefined();
    expect(body.acceptedVariants).toBeUndefined();
  });

  it('rejects guess submissions missing X-Player-ID', async () => {
    const res = await app.request('/api/puzzles/crickiq-2026-11-12/attempts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess: 'Sachin Tendulkar' })
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Missing X-Player-ID');
  });

  it('evaluates guesses, unlocks progressive hints, and reveals answer only on terminal win', async () => {
    const playerId = `test_player_${Date.now()}`;

    // 1. Incorrect guess: unlocks Hint 1
    const res1 = await app.request('/api/puzzles/crickiq-2026-11-12/attempts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId
      },
      body: JSON.stringify({ guess: 'Ricky Ponting' })
    });
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.isCorrect).toBe(false);
    expect(body1.attemptsUsed).toBe(1);
    expect(body1.attemptsLeft).toBe(5);
    expect(body1.unlockedHint).toBeDefined();
    expect(body1.unlockedHint.order).toBe(1);
    expect(body1.terminalResult).toBeUndefined();

    // 2. Correct guess: triggers terminal win and discloses answer & explanation
    const res2 = await app.request('/api/puzzles/crickiq-2026-11-12/attempts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId
      },
      body: JSON.stringify({ guess: 'Sachin Tendulkar' })
    });
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.isCorrect).toBe(true);
    expect(body2.terminalResult).toBeDefined();
    expect(body2.terminalResult.status).toBe('WON');
    expect(body2.terminalResult.correctAnswer).toBe('Sachin Tendulkar');
    expect(body2.terminalResult.score).toBeGreaterThan(0);
    expect(body2.terminalResult.shareGrid).toContain('🟩');
  });

  it('searches cricketers via /api/players/search', async () => {
    const res = await app.request('/api/players/search?q=Babar');
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.results).toBeInstanceOf(Array);
    expect(body.results.length).toBeGreaterThan(0);
    expect(body.results[0].name).toBe('Babar Azam');
  });

  it('updates player nickname and language via PATCH /api/players/:id', async () => {
    const playerId = 'player_patch_test';
    const sessionRes = await app.request(`/api/session?playerId=${playerId}`);
    const sessionData: any = await sessionRes.json();
    const res = await app.request(`/api/players/${playerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': sessionData.sessionToken },
      body: JSON.stringify({ nickname: 'LahoreQalandar', preferredLanguage: 'ur' })
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.nickname).toBe('LahoreQalandar');
    expect(body.preferredLanguage).toBe('ur');

    // Confirm via stats
    const statsRes = await app.request(`/api/players/${playerId}/stats`);
    const stats: any = await statsRes.json();
    expect(stats.nickname).toBe('LahoreQalandar');
    expect(stats.preferredLanguage).toBe('ur');
  });

  it('retrieves weekly competition leaderboard with configurable prizes flag via /api/competitions/weekly', async () => {
    const res = await app.request('/api/competitions/weekly', {
      headers: { 'X-Player-ID': 'test_player_weekly' }
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.competition).toBeDefined();
    expect(body.competition.prizesEnabled).toBe(false);
    expect(body.competition.rewardsType).toBe('HONORS_AND_BADGES');
    expect(body.competition.prizes).toHaveLength(3);
    expect(body.leaderboard.length).toBeGreaterThan(0);
    expect(body.personal).toBeDefined();
    expect(body.personal.percentile).toBeDefined();
  });

  it('strictly blocks access, attempts, and concedes on future unreleased puzzles (Answer Secrecy)', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]!;
    const futurePuzzleId = 'crickiq-future-' + tomorrow;
    memoryStore.customPuzzles.set(futurePuzzleId, {
      ...SEED_PUZZLES[0]!,
      id: futurePuzzleId,
      scheduled_date: tomorrow,
      status: 'scheduled',
    });

    try {
      // 1. GET future puzzle must return 403 Forbidden
      const getRes = await app.request(`/api/puzzles/${futurePuzzleId}`);
      expect(getRes.status).toBe(403);
      const getBody: any = await getRes.json();
      expect(getBody.error).toContain('not been released yet');

      // 2. POST attempt on future puzzle must return 403 Forbidden
      const attemptRes = await app.request(`/api/puzzles/${futurePuzzleId}/attempts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': 'attacker_player_1'
        },
        body: JSON.stringify({ guess: 'Muttiah Muralitharan' })
      });
      expect(attemptRes.status).toBe(403);

      // 3. POST concede on future puzzle must return 403 Forbidden (preventing answer extraction)
      const concedeRes = await app.request(`/api/puzzles/${futurePuzzleId}/concede`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': 'attacker_player_1'
        },
        body: JSON.stringify({ timeTakenSeconds: 1 })
      });
      expect(concedeRes.status).toBe(403);
    } finally {
      memoryStore.customPuzzles.delete(futurePuzzleId);
    }
  });

  it('manages 1v1 Friend Duels with full edge-case integrity (self-play, duplicates, ties)', async () => {
    const creatorId = 'duel_creator_42';
    const opponentId = 'duel_opponent_99';
    const puzzleId = 'crickiq-2026-11-12';

    // 1. Create Challenge
    const createRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({
        puzzleId,
        score: 500,
        attempts: 2
      })
    });
    expect(createRes.status).toBe(200);
    const challenge: any = await createRes.json();
    expect(challenge.code).toBeDefined();
    expect(challenge.status).toBe('waiting');
    expect(challenge.creatorScore).toBe(500);

    // 2. Creator attempting to play their own challenge is rejected
    const selfPlayRes = await app.request(`/api/challenges/${challenge.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({ score: 600, attempts: 1 })
    });
    expect(selfPlayRes.status).toBe(400);
    const selfPlayBody: any = await selfPlayRes.json();
    expect(selfPlayBody.error).toContain('cannot compete against yourself');

    // 3. Opponent plays and achieves identical score & attempts -> Tie
    const tieRes = await app.request(`/api/challenges/${challenge.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': opponentId
      },
      body: JSON.stringify({ score: 500, attempts: 2 })
    });
    expect(tieRes.status).toBe(200);
    const resolved: any = await tieRes.json();
    expect(resolved.status).toBe('completed');
    expect(resolved.winnerId).toBe('tie');

    // 4. Duplicate submission on completed challenge is rejected
    const dupRes = await app.request(`/api/challenges/${challenge.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'third_party_player'
      },
      body: JSON.stringify({ score: 600, attempts: 1 })
    });
    expect(dupRes.status).toBe(400);
    const dupBody: any = await dupRes.json();
    expect(dupBody.error).toContain('already been completed');
  });

  it('concedes puzzle cleanly via POST /api/puzzles/:id/concede', async () => {
    const playerId = `concede_player_${Date.now()}`;
    const res = await app.request('/api/puzzles/crickiq-2026-11-12/concede', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId
      },
      body: JSON.stringify({ timeTakenSeconds: 45 })
    });
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.terminalResult).toBeDefined();
    expect(body.terminalResult.status).toBe('LOST');
    expect(body.terminalResult.correctAnswer).toBe('Sachin Tendulkar');
    expect(body.terminalResult.score).toBe(0);
  });

  describe('Admin Operations Console & Auth Gateway (ADM-1)', () => {
    const VALID_ADMIN_KEY = 'crickiq-admin-secret-2026';

    it('blocks unauthenticated requests to /api/admin/overview with 401 Unauthorized', async () => {
      const res = await app.request('/api/admin/overview');
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toContain('Unauthorized');
    });

    it('blocks requests with invalid admin token with 401 Unauthorized', async () => {
      const res = await app.request('/api/admin/overview', {
        headers: {
          Authorization: 'Bearer invalid_wrong_token_12345'
        }
      });
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toContain('Unauthorized');
    });

    it('allows requests with valid admin Bearer token to /api/admin/overview and returns real metrics', async () => {
      const res = await app.request('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${VALID_ADMIN_KEY}`
        }
      });
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body).toHaveProperty('totalInventory');
      expect(body).toHaveProperty('verifiedCoverageDays');
      expect(body).toHaveProperty('queueHealth');
      expect(typeof body.verifiedCoverageDays).toBe('number');
      expect(body.totalInventory).toBeGreaterThan(0);
    });

    it('supports authentication via X-Admin-Key header', async () => {
      const res = await app.request('/api/admin/overview', {
        headers: {
          'X-Admin-Key': VALID_ADMIN_KEY
        }
      });
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body.totalInventory).toBeGreaterThan(0);
    });

    it('verifies admin token via POST /api/admin/auth/verify', async () => {
      // 1. Invalid token
      const failRes = await app.request('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'wrong_secret' })
      });
      expect(failRes.status).toBe(401);
      const failBody: any = await failRes.json();
      expect(failBody.authenticated).toBe(false);

      // 2. Valid token in body
      const passRes = await app.request('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: VALID_ADMIN_KEY })
      });
      expect(passRes.status).toBe(200);
      const passBody: any = await passRes.json();
      expect(passBody.authenticated).toBe(true);
      expect(passBody.role).toBe('admin');
      expect(['admin@crickiq.internal', 'amr.shah@gmail.com']).toContain(passBody.user);
    });

    it('returns full puzzle list with admin metadata on GET /api/admin/puzzles', async () => {
      const res = await app.request('/api/admin/puzzles', {
        headers: {
          Authorization: `Bearer ${VALID_ADMIN_KEY}`
        }
      });
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body).toHaveProperty('puzzles');
      expect(Array.isArray(body.puzzles)).toBe(true);
      expect(body.puzzles.length).toBeGreaterThan(0);
      // Admin sees correct_answer and progressive hints
      const first = body.puzzles[0];
      expect(first).toHaveProperty('correct_answer');
      expect(first).toHaveProperty('progressive_hints');
    });

    it('triggers queue replenishment via POST /api/admin/replenish and records audit log', async () => {
      const res = await app.request('/api/admin/replenish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${VALID_ADMIN_KEY}`
        },
        body: JSON.stringify({
          triggerType: 'manual_admin',
          triggeredBy: 'lead_editor@crickiq.internal'
        })
      });
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body.status).toBe('success');
      expect(body).toHaveProperty('verifiedCoverageDays');
      expect(body).toHaveProperty('durationMs');
      expect(body).toHaveProperty('logId');
      expect(body).toHaveProperty('message');
    });

    it('blocks unauthenticated GET /api/admin/logs with 401 Unauthorized', async () => {
      const res = await app.request('/api/admin/logs');
      expect(res.status).toBe(401);
    });

    it('returns recorded pipeline logs on GET /api/admin/logs for authenticated admin', async () => {
      const res = await app.request('/api/admin/logs?limit=10', {
        headers: {
          Authorization: `Bearer ${VALID_ADMIN_KEY}`
        }
      });
      expect(res.status).toBe(200);
      const body: any = await res.json();
      expect(body).toHaveProperty('logs');
      expect(Array.isArray(body.logs)).toBe(true);
      expect(body.logs.length).toBeGreaterThan(0);
      const latest = body.logs[0];
      expect(latest).toHaveProperty('id');
      expect(latest).toHaveProperty('trigger_type');
      expect(latest).toHaveProperty('status');
      expect(latest).toHaveProperty('verified_coverage_days');
      expect(latest).toHaveProperty('duration_ms');
      expect(latest).toHaveProperty('triggered_by');
    });

    describe('Editorial Content Management & Rescheduling (ADM-4)', () => {
      it('fetches single puzzle via GET /api/admin/puzzles/:id', async () => {
        const res = await app.request('/api/admin/puzzles/crickiq-2026-11-12', {
          headers: { Authorization: `Bearer ${VALID_ADMIN_KEY}` }
        });
        expect(res.status).toBe(200);
        const body: any = await res.json();
        expect(body.id).toBe('crickiq-2026-11-12');
        expect(body.correct_answer).toBe('Sachin Tendulkar');
        expect(Array.isArray(body.progressive_hints)).toBe(true);
      });

      it('creates a new wicket via POST /api/admin/puzzles', async () => {
        const newPuzzle = {
          scheduled_date: '2026-12-31',
          category: 'captain',
          difficulty: 'hard',
          question: 'I captained Australia through an era of unrivaled dominance winning consecutive World Cups undefeated.',
          correct_answer: 'Ricky Ponting',
          accepted_variants: ['Ponting', 'Punter'],
          progressive_hints: [
            { order: 1, text: 'I made my Test debut at the WACA in 1995.' },
            { order: 2, text: 'I scored 140 not out in the 2003 World Cup Final against India.' }
          ],
          explanation: 'Ricky Ponting is the most successful captain in international cricket history.',
          source_notes: 'Wisden Captaincy Records',
          status: 'scheduled'
        };

        const res = await app.request('/api/admin/puzzles', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${VALID_ADMIN_KEY}`
          },
          body: JSON.stringify(newPuzzle)
        });

        expect(res.status).toBe(201);
        const body: any = await res.json();
        expect(body.id).toBe('crickiq-2026-12-31');
        expect(body.correct_answer).toBe('Ricky Ponting');
        expect(body.progressive_hints.length).toBe(2);
      });

      it('rejects creating a puzzle on an already scheduled date with conflict message', async () => {
        const duplicateDatePuzzle = {
          scheduled_date: '2026-12-31', // Already created above
          category: 'bowler',
          difficulty: 'medium',
          question: 'Test question',
          correct_answer: 'Shane Warne'
        };

        const res = await app.request('/api/admin/puzzles', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${VALID_ADMIN_KEY}`
          },
          body: JSON.stringify(duplicateDatePuzzle)
        });

        expect(res.status).toBe(400);
        const body: any = await res.json();
        expect(body.error).toContain('already scheduled');
      });

      it('updates existing puzzle via PATCH /api/admin/puzzles/:id', async () => {
        const res = await app.request('/api/admin/puzzles/crickiq-2026-12-31', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${VALID_ADMIN_KEY}`
          },
          body: JSON.stringify({
            difficulty: 'easy',
            explanation: 'Updated historical explanation for Ricky Ponting.',
            progressive_hints: [
              { order: 1, text: 'Updated clue #1' },
              { order: 2, text: 'Updated clue #2' },
              { order: 3, text: 'Updated clue #3' }
            ]
          })
        });

        expect(res.status).toBe(200);
        const body: any = await res.json();
        expect(body.difficulty).toBe('easy');
        expect(body.explanation).toContain('Updated historical explanation');
        expect(body.progressive_hints.length).toBe(3);
      });

      it('reschedules puzzle via POST /api/admin/puzzles/:id/reschedule', async () => {
        const res = await app.request('/api/admin/puzzles/crickiq-2026-12-31/reschedule', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${VALID_ADMIN_KEY}`
          },
          body: JSON.stringify({ newDate: '2027-01-01' })
        });

        expect(res.status).toBe(200);
        const body: any = await res.json();
        expect(body.scheduled_date).toBe('2027-01-01');
      });
    });
  });

  describe('Anonymous-First Identity & Google Identity Schema (AUTH-1)', () => {
    it('creates anonymous player by default with isAnonymous: true and null googleSub', async () => {
      const anonId = `anon_${Date.now()}`;
      const player = await ensurePlayer(anonId);
      expect(player.id).toBe(anonId);
      expect(player.isAnonymous).toBe(true);
      expect(player.googleSub).toBeNull();
      expect(player.email).toBeNull();
      expect(player.linkedAt).toBeNull();

      // Verify stats API exposes identity fields
      const res = await app.request(`/api/players/${anonId}/stats`);
      expect(res.status).toBe(200);
      const stats: any = await res.json();
      expect(stats.playerId).toBe(anonId);
      expect(stats.isAnonymous).toBe(true);
      expect(stats.googleSub).toBeNull();
    });

    it('links Google identity while preserving internal playerId primary key', async () => {
      const playerId = `player_to_link_${Date.now()}`;
      const googleSub = `google_sub_${Date.now()}`;
      const email = 'cricketer@gmail.com';
      const avatarUrl = 'https://lh3.googleusercontent.com/a/avatar123';

      const linked = await linkGoogleAccount(playerId, {
        googleSub,
        email,
        avatarUrl,
        nickname: 'ShahidAfridiFan'
      });

      expect(linked.id).toBe(playerId); // Invariant: internal playerId preserved!
      expect(linked.googleSub).toBe(googleSub);
      expect(linked.email).toBe(email);
      expect(linked.avatarUrl).toBe(avatarUrl);
      expect(linked.isAnonymous).toBe(false);
      expect(linked.linkedAt).toBeDefined();

      // Lookup by Google Sub
      const lookup = await getPlayerByGoogleSub(googleSub);
      expect(lookup).toBeDefined();
      expect(lookup?.id).toBe(playerId);
      expect(lookup?.isAnonymous).toBe(false);
    });

    it('handles cross-device recovery: returns existing linked player when googleSub matches', async () => {
      const primaryPlayerId = `primary_device_${Date.now()}`;
      const secondDeviceId = `second_device_${Date.now()}`;
      const sharedGoogleSub = `google_user_shared_${Date.now()}`;

      // 1. Link on primary device
      await linkGoogleAccount(primaryPlayerId, {
        googleSub: sharedGoogleSub,
        email: 'shared@gmail.com'
      });

      // 2. Second device attempts to link the same Google account
      const recovered = await linkGoogleAccount(secondDeviceId, {
        googleSub: sharedGoogleSub,
        email: 'shared@gmail.com'
      });

      // Must return primary device's playerId so client seamlessly recovers history
      expect(recovered.id).toBe(primaryPlayerId);
      expect(recovered.googleSub).toBe(sharedGoogleSub);
    });
  });

  describe('Google OAuth Token Verification & Account Linking API (AUTH-2)', () => {
    it('rejects missing credential with 400 Bad Request', async () => {
      const res = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: 'player_123' })
      });
      expect(res.status).toBe(400);
      const data: any = await res.json();
      expect(data.error).toContain('credential is required');
    });

    it('rejects missing playerId with 400 Bad Request', async () => {
      const res = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: 'mock_google_token_123' })
      });
      expect(res.status).toBe(400);
      const data: any = await res.json();
      expect(data.error).toContain('playerId is required');
    });

    it('rejects invalid or expired Google credential with 401 Unauthorized', async () => {
      const resInvalid = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential: 'mock_invalid_token',
          playerId: 'player_123'
        })
      });
      expect(resInvalid.status).toBe(401);

      const resExpired = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential: 'mock_expired_token',
          playerId: 'player_123'
        })
      });
      expect(resExpired.status).toBe(401);
    });

    it('Scenario A (New Link): verifies token and links anonymous player to Google identity', async () => {
      const anonPlayerId = `anon_user_${Date.now()}`;
      const googleSub = `sub_a_${Date.now()}`;
      const email = 'wasimakram@example.com';
      const name = 'Wasim Akram';
      const avatar = 'https://lh3.googleusercontent.com/wasim.jpg';
      const credential = `mock_google_token_${googleSub}:${email}:${name}:${avatar}`;

      const res = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential,
          playerId: anonPlayerId
        })
      });

      expect(res.status).toBe(200);
      const data: any = await res.json();
      expect(data.success).toBe(true);
      expect(data.recovered).toBe(false);
      expect(data.player.id).toBe(anonPlayerId); // Preserved internal primary key!
      expect(data.player.isAnonymous).toBe(false);
      expect(data.player.googleSub).toBe(googleSub);
      expect(data.player.email).toBe(email);
      expect(data.player.nickname).toBe(name);
      expect(data.player.avatarUrl).toBe(avatar);
      expect(data.stats).toBeDefined();
      expect(data.stats.playerId).toBe(anonPlayerId);
    });

    it('Scenario B (Device Recovery): returns existing primary player profile and stats when signing in on second device', async () => {
      const primaryPlayerId = `device_a_player_${Date.now()}`;
      const secondDeviceAnonId = `device_b_anon_${Date.now()}`;
      const googleSub = `sub_b_${Date.now()}`;
      const email = 'brianlara@example.com';
      const name = 'Brian Lara';
      const credential = `mock_google_token_${googleSub}:${email}:${name}`;

      // 1. Device A links Google account
      const firstRes = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential,
          playerId: primaryPlayerId
        })
      });
      expect(firstRes.status).toBe(200);

      // 2. Device B (new anonymous device) signs in with the same Google account
      const recoverRes = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credential,
          playerId: secondDeviceAnonId
        })
      });

      expect(recoverRes.status).toBe(200);
      const recoverData: any = await recoverRes.json();
      expect(recoverData.success).toBe(true);
      expect(recoverData.recovered).toBe(true); // Device B adopts primary account!
      expect(recoverData.player.id).toBe(primaryPlayerId);
      expect(recoverData.player.googleSub).toBe(googleSub);
      expect(recoverData.stats.playerId).toBe(primaryPlayerId);
    });

    it('Scenario C (Conflict Handling): preserves solved gameplay progress during cross-device account adoption', async () => {
      const primaryPlayerId = `primary_dev_${Date.now()}`;
      const secondPlayerId = `second_dev_${Date.now()}`;
      const googleSub = `sub_c_${Date.now()}`;
      const credential = `mock_google_token_${googleSub}:imran@example.com:ImranKhan`;

      // 1. Primary device links Google
      await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, playerId: primaryPlayerId })
      });

      // 2. Second device plays today's daily puzzle as anonymous player
      const dailyRes = await app.request('/api/puzzles/daily');
      const dailyData: any = await dailyRes.json();

      const attemptRes = await app.request(`/api/puzzles/${dailyData.id}/attempts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': secondPlayerId
        },
        body: JSON.stringify({
          guess: 'Babar Azam',
          timeTakenSeconds: 15
        })
      });
      expect(attemptRes.status).toBe(200);

      // 3. Second device now signs in with Google
      const linkRes = await app.request('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, playerId: secondPlayerId })
      });

      expect(linkRes.status).toBe(200);
      const linkData: any = await linkRes.json();
      expect(linkData.recovered).toBe(true);
      expect(linkData.player.id).toBe(primaryPlayerId);
      // Historical stats and continuity preserved
      expect(linkData.stats.playerId).toBe(primaryPlayerId);
    });
  });

  describe('CrickIQ Analytics & Owner Intelligence API', () => {
    const VALID_ADMIN_KEY = 'crickiq-admin-secret-2026';
    it('records single analytics event via POST /api/analytics/events', async () => {
      const res = await app.request('/api/analytics/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': 'test_analytics_player'
        },
        body: JSON.stringify({
          event_name: 'game_viewed',
          puzzle_id: 'puzzle_today',
          payload: { referrer: 'direct', platform: 'mobile_web' }
        })
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data).toHaveProperty('id');
    });

    it('rejects analytics event with missing event_name', async () => {
      const res = await app.request('/api/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player_id: 'p1' })
      });
      expect(res.status).toBe(400);
    });

    it('records batch of events via POST /api/analytics/events', async () => {
      const res = await app.request('/api/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: [
            { event_name: 'game_started', player_id: 'p1', puzzle_id: 'pz1' },
            { event_name: 'guess_submitted', player_id: 'p1', puzzle_id: 'pz1', payload: { attempt: 1 } },
            { event_name: 'pwa_install_prompt_accepted', player_id: 'p1' }
          ]
        })
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.count).toBe(3);
    });

    it('verifies admin login with email amr.shah@gmail.com and key', async () => {
      const res = await app.request('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'amr.shah@gmail.com',
          key: VALID_ADMIN_KEY
        })
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.authenticated).toBe(true);
      expect(data.role).toBe('admin');
      expect(data.user).toBe('amr.shah@gmail.com');
    });

    it('blocks unauthenticated GET /api/admin/analytics with 401', async () => {
      const res = await app.request('/api/admin/analytics');
      expect(res.status).toBe(401);
    });

    it('returns comprehensive intelligence on GET /api/admin/analytics with admin token', async () => {
      const res = await app.request('/api/admin/analytics', {
        headers: {
          Authorization: `Bearer ${VALID_ADMIN_KEY}`
        }
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty('kpis');
      expect(data.kpis).toHaveProperty('dau');
      expect(data.kpis).toHaveProperty('completionRate');
      expect(data).toHaveProperty('funnel');
      expect(data.funnel).toHaveProperty('views');
      expect(data.funnel).toHaveProperty('starts');
      expect(data.funnel).toHaveProperty('completions');
      expect(data).toHaveProperty('retention');
      expect(data).toHaveProperty('pwa');
      expect(data.pwa).toHaveProperty('installPromptsAccepted');
      expect(data).toHaveProperty('monetization');
      expect(data.monetization.status).toBe('Pre-Monetization / Active Development');
    });
  });
});
