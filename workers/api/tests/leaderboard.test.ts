import { describe, expect, it } from 'vitest';
import app from '../src/index';

describe('GET /api/leaderboard', () => {
  it('returns Daily Grand Slam leaderboard when game=all', async () => {
    const res = await app.request('/api/leaderboard?game=all', {
      method: 'GET',
      headers: { 'X-Player-ID': 'test_player_leaderboard' }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.game).toBe('all');
    expect(data.title).toBe('Daily Grand Slam');
    expect(data.maxScoreCap).toBe(5100);
    expect(data.gamesTotal).toBeGreaterThanOrEqual(7);
    expect(Array.isArray(data.entries)).toBe(true);
    expect(data.personal).toBeDefined();
  });

  it('returns CrickIQ specific leaderboard when game=crickiq', async () => {
    const res = await app.request('/api/leaderboard?game=crickiq', {
      method: 'GET'
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.game).toBe('crickiq');
    expect(Array.isArray(data.entries)).toBe(true);
  });

  it('returns individual game leaderboard when game=gridlock', async () => {
    const res = await app.request('/api/leaderboard?game=gridlock', {
      method: 'GET'
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.game).toBe('gridlock');
    expect(Array.isArray(data.entries)).toBe(true);
  });

  it('returns Weekly Championship leaderboard when timeframe=weekly', async () => {
    const res = await app.request('/api/leaderboard?game=all&timeframe=weekly', {
      method: 'GET',
      headers: { 'X-Player-ID': 'test_player_leaderboard' }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.timeframe).toBe('weekly');
    expect(data.game).toBe('all');
    expect(data.title).toContain('Weekly');
    expect(Array.isArray(data.entries)).toBe(true);
    expect(Array.isArray(data.podium)).toBe(true);
  });

  it('returns All-Time leaderboard when timeframe=alltime', async () => {
    const res = await app.request('/api/leaderboard?game=all&timeframe=alltime', {
      method: 'GET',
      headers: { 'X-Player-ID': 'test_player_leaderboard' }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.timeframe).toBe('alltime');
    expect(Array.isArray(data.entries)).toBe(true);
  });
});
