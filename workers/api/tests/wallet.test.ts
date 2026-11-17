import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetMemoryWalletStore } from '../src/wallet';

describe('Player Credits Wallet & Atomic Play Authorization (P1)', () => {
  const testPlayerId = 'player_wallet_test_001';

  beforeEach(() => {
    resetMemoryWalletStore();
  });

  it('hydrates player wallet into GET /api/session in a single edge call', async () => {
    const res = await app.request(`/api/session?playerId=${testPlayerId}`, {
      headers: { 'X-Player-ID': testPlayerId }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.player).toBeDefined();
    expect(data.player.wallet).toBeDefined();
    expect(data.player.wallet.balance).toBe(0);
    expect(data.player.wallet.lifetimeEarned).toBe(0);
    expect(data.player.wallet.lifetimeSpent).toBe(0);
  });

  it('initializes and returns wallet via GET /api/wallet', async () => {
    const res = await app.request('/api/wallet', {
      headers: { 'X-Player-ID': testPlayerId }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.wallet).toBeDefined();
    expect(data.wallet.balance).toBe(0);
  });

  it('authorizes daily ranked challenges as 100% free with zero credit deductions', async () => {
    const res = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': testPlayerId
      },
      body: JSON.stringify({
        gameId: 'number-steps',
        mode: 'daily'
      })
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.authorized).toBe(true);
    expect(data.mode).toBe('daily');
    expect(data.creditsDeducted).toBe(0);
    expect(data.reason).toBe('FREE_PLAY');
  });

  it('enforces 3 free practice plays per day before requiring credits', async () => {
    const play1 = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ gameId: 'number-steps', mode: 'practice' })
    });
    expect(play1.status).toBe(200);
    const data1 = await play1.json() as any;
    expect(data1.authorized).toBe(true);
    expect(data1.creditsDeducted).toBe(0);
    expect(data1.freePracticeRemainingToday).toBe(2);

    const play2 = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ gameId: 'number-steps', mode: 'practice' })
    });
    expect(play2.status).toBe(200);
    const data2 = await play2.json() as any;
    expect(data2.freePracticeRemainingToday).toBe(1);

    const play3 = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ gameId: 'number-steps', mode: 'practice' })
    });
    expect(play3.status).toBe(200);
    const data3 = await play3.json() as any;
    expect(data3.freePracticeRemainingToday).toBe(0);

    // 4th practice play: free allowance exhausted & zero wallet balance -> 402
    const play4 = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ gameId: 'number-steps', mode: 'practice' })
    });
    expect(play4.status).toBe(402);
    const data4 = await play4.json() as any;
    expect(data4.authorized).toBe(false);
    expect(data4.reason).toBe('INSUFFICIENT_CREDITS');
    expect(data4.cost).toBe(5);
  });

  it('grants credits and respects idempotency keys', async () => {
    const idempotencyKey = 'grant_key_xyz_123';

    // 1. Initial grant
    const grant1 = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        amount: 50,
        reason: 'promotion',
        idempotencyKey
      })
    });
    expect(grant1.status).toBe(200);
    const data1 = await grant1.json() as any;
    expect(data1.success).toBe(true);
    expect(data1.wallet.balance).toBe(50);
    expect(data1.idempotent).toBe(false);

    // 2. Duplicate grant with same idempotency key
    const grant2 = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        amount: 50,
        reason: 'promotion',
        idempotencyKey
      })
    });
    expect(grant2.status).toBe(200);
    const data2 = await grant2.json() as any;
    expect(data2.idempotent).toBe(true);
    expect(data2.wallet.balance).toBe(50); // Balance NOT doubled!
  });

  it('atomically debits 5 credits for paid practice play when funds are available', async () => {
    // 1. Grant 20 credits
    await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ amount: 20, reason: 'test_topup' })
    });

    // 2. Exhaust 3 free practice plays
    for (let i = 0; i < 3; i++) {
      await app.request('/api/wallet/authorize-play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
        body: JSON.stringify({ gameId: 'target-six', mode: 'practice' })
      });
    }

    // 3. 4th play should debit 5 credits atomically
    const paidPlayIdempotency = 'paid_play_tx_999';
    const paidRes = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        gameId: 'target-six',
        mode: 'practice',
        idempotencyKey: paidPlayIdempotency
      })
    });
    expect(paidRes.status).toBe(200);
    const paidData = await paidRes.json() as any;
    expect(paidData.authorized).toBe(true);
    expect(paidData.creditsDeducted).toBe(5);
    expect(paidData.balanceRemaining).toBe(15);
    expect(paidData.reason).toBe('CREDITS_DEBITED');

    // 4. Repeated call with same idempotency key must not debit again
    const repeatRes = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        gameId: 'target-six',
        mode: 'practice',
        idempotencyKey: paidPlayIdempotency
      })
    });
    expect(repeatRes.status).toBe(200);
    const repeatData = await repeatRes.json() as any;
    expect(repeatData.balanceRemaining).toBe(15); // Stays at 15
  });

  it('supports game slug routing via POST /api/games/:slug/authorize-play', async () => {
    const res = await app.request('/api/games/number-steps/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ mode: 'daily' })
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.authorized).toBe(true);
    expect(data.gameId).toBe('number-steps');
  });

  it('returns practice usage metrics via GET /api/wallet/practice-usage', async () => {
    const res = await app.request(`/api/wallet/practice-usage?gameId=gridlock`, {
      headers: { 'X-Player-ID': testPlayerId }
    });

    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.gameId).toBe('gridlock');
    expect(data.freePlaysUsed).toBeDefined();
    expect(data.freePracticeLimit).toBe(3);
    expect(data.freePracticeRemainingToday).toBeDefined();
  });
});
