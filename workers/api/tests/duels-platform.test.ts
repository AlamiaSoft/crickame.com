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
});
