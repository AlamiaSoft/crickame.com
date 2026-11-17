import { describe, expect, it } from 'vitest';
import app from '../src/index';

describe('Multi-Game 1v1 Duels (Phase 06 Step 4)', () => {
  it('creates and retrieves a multi-game duel for GridLock with tailored share text', async () => {
    const creatorId = 'player_grid_creator_123';

    const createRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({
        gameId: 'gridlock',
        challengeDate: '2026-11-14',
        score: 950,
        attempts: 1
      })
    });

    expect(createRes.status).toBe(200);
    const duel = await createRes.json() as any;
    expect(duel.code).toBeDefined();
    expect(duel.code.startsWith('ch_')).toBe(true);
    expect(duel.gameId).toBe('gridlock');
    expect(duel.creatorId).toBe(creatorId);
    expect(duel.status).toBe('waiting');
    expect(duel.shareUrl).toContain(duel.code);
    expect(duel.shareText).toContain('GridLock');

    // Retrieve by code
    const getRes = await app.request(`/api/challenges/${duel.code}`);
    expect(getRes.status).toBe(200);
    const retrieved = await getRes.json() as any;
    expect(retrieved.code).toBe(duel.code);
    expect(retrieved.gameId).toBe('gridlock');
    expect(retrieved.creatorScore).toBe(950);
  });

  it('prevents a player from competing against themselves (anti-farming)', async () => {
    const creatorId = 'player_same_person_456';

    const createRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({
        gameId: 'minefield',
        score: 800,
        attempts: 1
      })
    });

    const duel = await createRes.json() as any;

    // Self play attempt
    const playRes = await app.request(`/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({
        score: 900,
        attempts: 1
      })
    });

    expect(playRes.status).toBe(400);
    const err = await playRes.json() as any;
    expect(err.error).toContain('cannot compete against yourself');
  });

  it('resolves opponent turn and awards victory using deterministic comparison rules', async () => {
    const creatorId = 'player_challenger_A';
    const opponentId = 'player_defender_B';

    // Creator scores 750
    const createRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': creatorId
      },
      body: JSON.stringify({
        gameId: 'codebreak',
        score: 750,
        attempts: 4
      })
    });
    const duel = await createRes.json() as any;

    // Opponent plays with higher score 850
    const playRes = await app.request(`/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': opponentId
      },
      body: JSON.stringify({
        score: 850,
        attempts: 3
      })
    });

    expect(playRes.status).toBe(200);
    const resolved = await playRes.json() as any;
    expect(resolved.status).toBe('completed');
    expect(resolved.winnerId).toBe(opponentId);
    expect(resolved.opponentScore).toBe(850);

    // Replay attempt on completed duel MUST fail
    const replayRes = await app.request(`/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'player_third_party'
      },
      body: JSON.stringify({
        score: 900,
        attempts: 1
      })
    });
    expect(replayRes.status).toBe(400);
  });

  it('preserves backward compatibility for legacy CrickIQ challenge payloads', async () => {
    const legacyCreator = 'player_legacy_crickiq';

    const createRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': legacyCreator
      },
      body: JSON.stringify({
        puzzleId: 'p_20261114_01',
        score: 650,
        attempts: 2
      })
    });

    expect(createRes.status).toBe(200);
    const duel = await createRes.json() as any;
    expect(duel.code).toBeDefined();
    expect(duel.gameId).toBe('crickiq');
    expect(duel.creatorScore).toBe(650);
  });

  it('handles 1v1 Ghost Replay Matchmaking (POST /api/matchmaking/find)', async () => {
    const seekerId = 'player_ghost_seeker_999';

    // 1. Initial lookup when no opponent for a distinct game exists
    const findEmptyRes = await app.request('/api/matchmaking/find', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': seekerId
      },
      body: JSON.stringify({ gameId: 'minefield' })
    });
    expect(findEmptyRes.status).toBe(200);
    const emptyJson = await findEmptyRes.json() as any;
    // Status can be no_opponents_yet or matched if another test seeded
    expect(['matched', 'no_opponents_yet']).toContain(emptyJson.status);

    // 2. Seed a verified duel from an actual rival
    const rivalId = 'player_verified_rival_777';
    const seedRes = await app.request('/api/challenges', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': rivalId
      },
      body: JSON.stringify({
        gameId: 'codebreak',
        challengeDate: '2026-11-17',
        score: 920,
        attempts: 2
      })
    });
    expect(seedRes.status).toBe(200);

    // 3. Seeker searches for codebreak rival
    const findMatchRes = await app.request('/api/matchmaking/find', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': seekerId
      },
      body: JSON.stringify({ gameId: 'codebreak' })
    });
    expect(findMatchRes.status).toBe(200);
    const matchJson = await findMatchRes.json() as any;
    expect(matchJson.status).toBe('matched');
    expect(matchJson.opponent).toBeDefined();
    expect(matchJson.opponent.player_id).toBe(rivalId);
    expect(matchJson.opponent.score).toBe(920);
    expect(matchJson.duel_code).toBeDefined();

    // 4. Rival searching for codebreak will NOT match against themselves
    const selfRes = await app.request('/api/matchmaking/find', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': rivalId
      },
      body: JSON.stringify({ gameId: 'codebreak' })
    });
    expect(selfRes.status).toBe(200);
    const selfJson = await selfRes.json() as any;
    if (selfJson.status === 'matched') {
      expect(selfJson.opponent.player_id).not.toBe(rivalId);
    }

    // 5. Deduplication check: repeated call from seeker returns the same duel_code
    const repeatRes = await app.request('/api/matchmaking/find', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': seekerId
      },
      body: JSON.stringify({ gameId: 'codebreak' })
    });
    expect(repeatRes.status).toBe(200);
    const repeatJson = await repeatRes.json() as any;
    expect(repeatJson.status).toBe('matched');
    expect(repeatJson.duel_code).toBe(matchJson.duel_code);
  });

  it('supports player-owned achievement sync and retrieval (POST /api/kids/awards/sync)', async () => {
    const kidId = 'player_little_learner_101';

    // 1. Sync batch of awards
    const syncRes = await app.request('/api/kids/awards/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': kidId
      },
      body: JSON.stringify({
        awardIds: ['unicorn_sparkle', 'tweety_pip'],
        sourceGame: 'learn'
      })
    });

    expect(syncRes.status).toBe(200);
    const syncData = await syncRes.json() as any;
    expect(syncData.synced).toEqual(['unicorn_sparkle', 'tweety_pip']);
    expect(syncData.allAwards).toContain('unicorn_sparkle');
    expect(syncData.allAwards).toContain('tweety_pip');

    // 2. Retrieve persistent achievements
    const getRes = await app.request(`/api/players/${kidId}/achievements`);
    expect(getRes.status).toBe(200);
    const getData = await getRes.json() as any;
    expect(getData.playerId).toBe(kidId);
    expect(getData.achievements.length).toBe(2);
    expect(getData.achievements.some((a: any) => a.awardId === 'unicorn_sparkle')).toBe(true);

    // 3. Central session state inclusion
    const sessionRes = await app.request('/api/session', {
      headers: { 'X-Player-ID': kidId }
    });
    expect(sessionRes.status).toBe(200);
    const sessionData = await sessionRes.json() as any;
    expect(sessionData.player.achievements).toBeDefined();
    expect(sessionData.player.achievements.length).toBe(2);
  });
});
