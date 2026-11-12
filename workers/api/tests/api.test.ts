import { describe, it, expect } from 'vitest';
import app from '../src/index';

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
    const res = await app.request(`/api/players/${playerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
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
    // Tomorrow's puzzle is 2026-11-13
    const futurePuzzleId = 'crickiq-2026-11-13';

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
});
