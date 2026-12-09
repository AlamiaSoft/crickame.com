import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import {
  grantPlatformPassEntitlement,
  resetMemoryWalletStore,
  revokePlatformPassEntitlement,
} from '../src/wallet';
import { hasPlatformPerk } from '@crickiq/game-engine';
import { signPlayerSessionToken } from '../src/session-auth';
import { resetRateLimiter } from '../src/rate-limit';

describe('Player Credits Wallet & Atomic Play Authorization (P1)', () => {
  const testPlayerId = 'player_wallet_test_001';
  const adminHeaders = { 'X-Admin-Key': 'crickiq-admin-secret-2026' };

  beforeEach(() => {
    resetMemoryWalletStore();
    resetRateLimiter();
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

  it('authorizes unlimited practice mode as 100% free (SOT v2 Free Practice Policy)', async () => {
    for (let i = 0; i < 5; i++) {
      const play = await app.request('/api/wallet/authorize-play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
        body: JSON.stringify({ gameId: 'number-steps', mode: 'practice' })
      });
      expect(play.status).toBe(200);
      const data = await play.json() as any;
      expect(data.authorized).toBe(true);
      expect(data.creditsDeducted).toBe(0);
      expect(data.reason).toBe('FREE_PLAY');
    }
  });

  it('grants credits and respects idempotency keys', async () => {
    const idempotencyKey = 'grant_key_xyz_123';

    // 1. Initial grant
    const grant1 = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId, ...adminHeaders },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId, ...adminHeaders },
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
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId, ...adminHeaders },
      body: JSON.stringify({ amount: 20, reason: 'test_topup' })
    });

    // 2. Explicit paid coin debit (e.g., hint/cosmetic unlock with cost = 5) debits atomically
    const paidPlayIdempotency = 'paid_play_tx_999';
    const paidRes = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        gameId: 'target-six',
        mode: 'practice',
        cost: 5,
        idempotencyKey: paidPlayIdempotency
      })
    });
    expect(paidRes.status).toBe(200);
    const paidData = await paidRes.json() as any;
    expect(paidData.authorized).toBe(true);
    expect(paidData.creditsDeducted).toBe(5);
    expect(paidData.balanceRemaining).toBe(15);
    expect(paidData.reason).toBe('CREDITS_DEBITED');

    // 3. Repeated call with same idempotency key must not debit again
    const repeatRes = await app.request('/api/wallet/authorize-play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({
        gameId: 'target-six',
        mode: 'practice',
        cost: 5,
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
    expect(data.freePracticeLimit).toBeGreaterThan(0);
    expect(data.freePracticeRemainingToday).toBeDefined();
  });

  it('grants +75 Coins via POST /api/wallet/reward-drop and spends via POST /api/wallet/spend with entitlement persistence', async () => {
    const shopPlayer = 'player_shop_sync_001';
    const shopToken = (await signPlayerSessionToken(shopPlayer, 'guest'))!;

    // 1. Grant two spotlight coin drops (+150 total) using single-use signed nonces
    const start1 = await app.request('/api/wallet/reward-drop/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({})
    });
    expect(start1.status).toBe(200);
    const { rewardNonce: nonce1 } = (await start1.json()) as any;

    const drop1 = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({ rewardNonce: nonce1 })
    });
    expect(drop1.status).toBe(200);
    const d1 = await drop1.json() as any;
    expect(d1.ok).toBe(true);
    expect(d1.amount).toBe(75);
    expect(d1.wallet.balance).toBe(75);

    const start2 = await app.request('/api/wallet/reward-drop/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({})
    });
    expect(start2.status).toBe(200);
    const { rewardNonce: nonce2 } = (await start2.json()) as any;

    const drop2 = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({ rewardNonce: nonce2 })
    });
    expect(drop2.status).toBe(200);
    const d2 = await drop2.json() as any;
    expect(d2.wallet.balance).toBe(150);

    // 2. Unlock Neon Katana (140 Coins) -> balance becomes 10
    const buyRes = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({
        amount: 140,
        reason: 'shop_cosmetic_unlock',
        referenceId: 'slice:katana',
        unlockCosmetic: { game: 'slice', itemId: 'katana' }
      })
    });
    expect(buyRes.status).toBe(200);
    const buyData = await buyRes.json() as any;
    expect(buyData.ok).toBe(true);
    expect(buyData.wallet.balance).toBe(10);
    expect(buyData.entitlements.unlockedCosmetics.slice).toContain('katana');
    expect(buyData.entitlements.equippedCosmetics.slice).toBe('katana');

    // 3. Insufficient funds for Ad-Free Pass (500 Coins) -> 402
    const passRes = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({
        amount: 500,
        reason: 'shop_ad_free_creator_pass',
        unlockAdFreePass: true
      })
    });
    expect(passRes.status).toBe(402);
    const passData = await passRes.json() as any;
    expect(passData.ok).toBe(false);
    expect(passData.error).toBe('insufficient_coins');

    // 4. Equip back to default chef blade
    const equipRes = await app.request('/api/wallet/equip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': shopPlayer, 'X-Session-Token': shopToken },
      body: JSON.stringify({ game: 'slice', itemId: 'chef' })
    });
    expect(equipRes.status).toBe(200);
    const equipData = await equipRes.json() as any;
    expect(equipData.entitlements.equippedCosmetics.slice).toBe('chef');

    // 5. Verify GET /api/session returns hydrated wallet & entitlements
    const sessionRes = await app.request(`/api/session?playerId=${shopPlayer}`, {
      headers: { 'X-Player-ID': shopPlayer }
    });
    expect(sessionRes.status).toBe(200);
    const sessionData = await sessionRes.json() as any;
    expect(sessionData.player.wallet.balance).toBe(10);
    expect(sessionData.player.entitlements.unlockedCosmetics.slice).toContain('katana');
    expect(sessionData.player.entitlements.equippedCosmetics.slice).toBe('chef');
  });

  it('enforces server-validated Coin-Funded Pass prices, perk isolation, bundle idempotency, expiry, and revocation', async () => {
    const passPlayer = 'player_pass_audit_001';
    const passToken = (await signPlayerSessionToken(passPlayer, 'guest'))!;

    // Seed 1,500 Coins
    await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': passPlayer, ...adminHeaders },
      body: JSON.stringify({ amount: 1500, reason: 'test_seed' })
    });

    // 1. Purchase coin_booster with forged client amount: 1 -> server MUST charge 300
    const boosterRes = await app.request('/api/wallet/purchase-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': passPlayer, 'X-Session-Token': passToken },
      body: JSON.stringify({ passId: 'coin_booster', amount: 1, idempotencyKey: 'pass_cb_1' })
    });
    expect(boosterRes.status).toBe(200);
    const booster = await boosterRes.json() as any;
    expect(booster.ok).toBe(true);
    expect(booster.wallet.balance).toBe(1200); // 1500 - 300
    expect(booster.entitlements.activePasses).toContain('coin_booster');
    // Ad revenue protection: coin_booster MUST NOT disable ads or grant UGC
    expect(booster.entitlements.adFreePass).toBe(false);
    expect(hasPlatformPerk(booster.entitlements.activePasses, 'ad_free')).toBe(false);
    expect(hasPlatformPerk(booster.entitlements.activePasses, 'unlimited_ugc')).toBe(false);
    expect(hasPlatformPerk(booster.entitlements.activePasses, 'booster_coin_cap')).toBe(true);

    // 2. Duplicate purchase of coin_booster is idempotent (0 extra charge)
    const dupRes = await app.request('/api/wallet/purchase-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': passPlayer, 'X-Session-Token': passToken },
      body: JSON.stringify({ passId: 'coin_booster', idempotencyKey: 'pass_cb_2' })
    });
    expect(dupRes.status).toBe(200);
    const dup = await dupRes.json() as any;
    expect(dup.alreadyProcessed).toBe(true);
    expect(dup.wallet.balance).toBe(1200);

    // 3. Purchase VIP bundle (1,100 Coins -> balance becomes 100)
    const vipRes = await app.request('/api/wallet/purchase-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': passPlayer, 'X-Session-Token': passToken },
      body: JSON.stringify({ passId: 'vip_all_access', idempotencyKey: 'pass_vip_1' })
    });
    expect(vipRes.status).toBe(200);
    const vip = await vipRes.json() as any;
    expect(vip.wallet.balance).toBe(100);
    expect(vip.entitlements.adFreePass).toBe(true);
    expect(hasPlatformPerk(vip.entitlements.activePasses, 'unlimited_ugc')).toBe(true);
    expect(hasPlatformPerk(vip.entitlements.activePasses, 'vip_badge')).toBe(true);

    // 4. Attempting to buy creator_pass when covered by VIP is idempotent (no double-charge)
    const coveredRes = await app.request('/api/wallet/purchase-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': passPlayer, 'X-Session-Token': passToken },
      body: JSON.stringify({ passId: 'creator_pass' })
    });
    expect(coveredRes.status).toBe(200);
    const covered = await coveredRes.json() as any;
    expect(covered.alreadyProcessed).toBe(true);
    expect(covered.wallet.balance).toBe(100);

    // 5. Revocation immediately removes perks
    await revokePlatformPassEntitlement(passPlayer, 'vip_all_access', 'test_refund');
    const entAfterRevoke = await app.request(`/api/wallet/entitlements?playerId=${passPlayer}`, {
      headers: { 'X-Player-ID': passPlayer }
    });
    const entData = await entAfterRevoke.json() as any;
    expect(entData.entitlements.activePasses).not.toContain('vip_all_access');
    expect(entData.entitlements.adFreePass).toBe(false);

    // 6. Expired subscription grant does not activate perks
    const expiredPlayer = 'player_pass_expired_01';
    await grantPlatformPassEntitlement({
      playerId: expiredPlayer,
      passId: 'ad_free',
      grantType: 'subscription',
      expiresAt: '2020-01-01T00:00:00.000Z',
    });
    const expRes = await app.request(`/api/wallet/entitlements?playerId=${expiredPlayer}`, {
      headers: { 'X-Player-ID': expiredPlayer }
    });
    const expData = await expRes.json() as any;
    expect(expData.entitlements.activePasses).toEqual([]);
    expect(expData.entitlements.adFreePass).toBe(false);
  });

  it('persists new Board & Ricochet cosmetics (44-item catalog) via POST /api/wallet/spend and GET /api/session', async () => {
    const cosmeticPlayer = 'player_board_cosmetics_01';
    const cosmeticToken = (await signPlayerSessionToken(cosmeticPlayer, 'guest'))!;

    await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': cosmeticPlayer, ...adminHeaders },
      body: JSON.stringify({ amount: 600, reason: 'test_seed' })
    });

    const buyLudo = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': cosmeticPlayer, 'X-Session-Token': cosmeticToken },
      body: JSON.stringify({
        amount: 320,
        reason: 'shop_cosmetic_unlock',
        referenceId: 'classic_ludo:imperial_gold',
        unlockCosmetic: { game: 'classic_ludo', itemId: 'imperial_gold' }
      })
    });
    expect(buyLudo.status).toBe(200);
    const ludoData = await buyLudo.json() as any;
    expect(ludoData.ok).toBe(true);
    expect(ludoData.wallet.balance).toBe(280);
    expect(ludoData.entitlements.unlockedCosmetics.classic_ludo).toContain('imperial_gold');
    expect(ludoData.entitlements.equippedCosmetics.classic_ludo).toBe('imperial_gold');

    const buyCarrom = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': cosmeticPlayer, 'X-Session-Token': cosmeticToken },
      body: JSON.stringify({
        amount: 240,
        reason: 'shop_cosmetic_unlock',
        referenceId: 'carrom:gold_crown',
        unlockCosmetic: { game: 'carrom', itemId: 'gold_crown' }
      })
    });
    expect(buyCarrom.status).toBe(200);
    const carromData = await buyCarrom.json() as any;
    expect(carromData.entitlements.equippedCosmetics.carrom).toBe('gold_crown');

    const sessionRes = await app.request(`/api/session?playerId=${cosmeticPlayer}`, {
      headers: { 'X-Player-ID': cosmeticPlayer }
    });
    const sessionData = await sessionRes.json() as any;
    expect(sessionData.player.wallet.balance).toBe(40);
    expect(sessionData.player.entitlements.equippedCosmetics.classic_ludo).toBe('imperial_gold');
    expect(sessionData.player.entitlements.equippedCosmetics.carrom).toBe('gold_crown');
  });
});
