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
});
