import { beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import app from '../src/index';
import { resetMemoryWalletStore } from '../src/wallet';
import { signPlayerSessionToken } from '../src/session-auth';
import { resetRateLimiter } from '../src/rate-limit';

describe('API P0 Security Controls (T1.1 — Wallet Grant & Strict CORS)', () => {
  const playerId = 'player_security_audit_01';

  beforeEach(() => {
    resetMemoryWalletStore();
    resetRateLimiter();
  });

  it('blocks unauthenticated POST /api/wallet/grant with 401 and does not mint coins', async () => {
    const res = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId,
      },
      body: JSON.stringify({ amount: 9999, reason: 'exploit_attempt' }),
    });

    expect(res.status).toBe(401);

    const walletRes = await app.request('/api/wallet', {
      headers: { 'X-Player-ID': playerId },
    });
    const walletData = (await walletRes.json()) as any;
    expect(walletData.wallet.balance).toBe(0);
  });

  it('rejects wrong X-Admin-Key on POST /api/wallet/grant with 401', async () => {
    const res = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId,
        'X-Admin-Key': 'wrong-admin-secret',
      },
      body: JSON.stringify({ amount: 500, reason: 'forged_admin' }),
    });

    expect(res.status).toBe(401);
  });

  it('fails closed in production when ADMIN_KEY env is missing (rejects dev fallback)', async () => {
    const res = await app.request(
      '/api/wallet/grant',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': playerId,
          'X-Admin-Key': 'crickiq-admin-secret-2026',
        },
        body: JSON.stringify({ amount: 500, reason: 'prod_fallback_check' }),
      },
      { ENVIRONMENT: 'production' }
    );

    expect(res.status).toBe(401);
  });

  it('allows valid admin token on POST /api/wallet/grant and caps grant amount at 100000', async () => {
    const overLimit = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId,
        'X-Admin-Key': 'crickiq-admin-secret-2026',
      },
      body: JSON.stringify({ amount: 100001, reason: 'excessive_grant' }),
    });
    expect(overLimit.status).toBe(400);

    const okRes = await app.request('/api/wallet/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId,
        'X-Admin-Key': 'crickiq-admin-secret-2026',
      },
      body: JSON.stringify({ amount: 250, reason: 'support_compensation' }),
    });
    expect(okRes.status).toBe(200);
    const data = (await okRes.json()) as any;
    expect(data.success).toBe(true);
    expect(data.wallet.balance).toBe(250);
  });

  it('allows credentialed CORS for canonical GAMEPAD.win origins and rejects unknown domains', async () => {
    for (const allowedOrigin of [
      'https://play.gamepad.win',
      'https://cards.gamepad.win',
      'https://platformadmin.gamepad.win',
    ]) {
      const okRes = await app.request('/health', {
        headers: { Origin: allowedOrigin },
      });
      expect(okRes.headers.get('Access-Control-Allow-Origin')).toBe(allowedOrigin);
      expect(okRes.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    }

    const evilRes = await app.request('/health', {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    expect(evilRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('blocks localhost CORS in production while allowing it in local development', async () => {
    const devRes = await app.request('/health', {
      headers: { Origin: 'http://localhost:3000' },
    });
    expect(devRes.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');

    const prodRes = await app.request(
      '/health',
      {
        headers: { Origin: 'http://localhost:3000' },
      },
      { ENVIRONMENT: 'production' }
    );
    expect(prodRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('keeps plaintext ADMIN_KEY and SESSION_SECRET out of committed wrangler configs (T1.2)', () => {
    const apiWrangler = fs.readFileSync(path.resolve(__dirname, '../wrangler.toml'), 'utf8');
    const webWrangler = fs.readFileSync(path.resolve(__dirname, '../../../apps/web/wrangler.jsonc'), 'utf8');

    expect(apiWrangler).not.toMatch(/\b(ADMIN_KEY|SESSION_SECRET)\b\s*[:=]/);
    expect(webWrangler).not.toMatch(/"(ADMIN_KEY|SESSION_SECRET)"\s*:/);
  });

  it('rejects unsigned or forged X-Player-ID on wallet, profile, and review mutations (T1.3)', async () => {
    const victimId = 'victim_player_001';

    for (const [method, url, body] of [
      ['POST', '/api/wallet/spend', { amount: 10, reason: 'spoof' }],
      ['POST', '/api/wallet/purchase-pass', { passId: 'ad_free' }],
      ['POST', '/api/wallet/equip', { game: 'slice', itemId: 'chef' }],
      ['POST', '/api/games/classic-ludo/reviews', { rating: 1, reviewText: 'spoofed' }],
      ['PATCH', `/api/players/${victimId}`, { nickname: 'Hacked' }],
    ] as const) {
      const res = await app.request(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': victimId,
        },
        body: JSON.stringify(body),
      });
      expect(res.status, `${method} ${url} must reject unsigned X-Player-ID`).toBe(401);
    }
  });

  it('prevents impersonation of Google-linked accounts across /api/session and /api/scores/record (T1.3)', async () => {
    const victimId = 'google_victim_sec_01';
    const loginRes = await app.request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': victimId },
      body: JSON.stringify({
        playerId: victimId,
        credential: 'mock_google_token_sub_victim_sec_01:victim@example.com:VictimPlayer',
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginData = (await loginRes.json()) as any;
    expect(typeof loginData.sessionToken).toBe('string');
    const setCookie = loginRes.headers.get('Set-Cookie') || '';
    expect(setCookie).toContain('gp_session=');
    expect(setCookie).toContain('HttpOnly');

    // 1. Unauthenticated /api/session targeting Google account MUST NOT mint token, set cookie, or leak email
    const probeSession = await app.request(`/api/session?playerId=${victimId}`, {
      headers: { 'X-Player-ID': victimId },
    });
    expect(probeSession.status).toBe(200);
    const probeData = (await probeSession.json()) as any;
    expect(probeData.sessionToken).toBeUndefined();
    expect(probeData.sessionAuthRequired).toBe(true);
    expect(probeData.player.email).toBeNull();
    expect(probeSession.headers.get('Set-Cookie')).toBeNull();

    // 2. Spoofed /api/scores/record targeting Google account without signed Google token MUST return 401
    const spoofScore = await app.request('/api/scores/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': victimId },
      body: JSON.stringify({ gameId: 'orbit-snap', rawScore: 9000, won: true, mode: 'arcade' }),
    });
    expect(spoofScore.status).toBe(401);

    // 3. Tampered signature or cross-player token mismatch MUST return 401
    const tamperedToken = loginData.sessionToken.slice(0, -4) + 'AAAA';
    const tamperedRes = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': victimId,
        'X-Session-Token': tamperedToken,
      },
      body: JSON.stringify({ amount: 10, reason: 'tamper' }),
    });
    expect(tamperedRes.status).toBe(401);

    const otherToken = (await signPlayerSessionToken('other_player_009', 'google'))!;
    const mismatchRes = await app.request('/api/wallet/spend', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': victimId,
        'X-Session-Token': otherToken,
      },
      body: JSON.stringify({ amount: 10, reason: 'mismatch' }),
    });
    expect(mismatchRes.status).toBe(401);

    // 4. Cookie-based authentication from Set-Cookie works end-to-end
    const cookieOnlyReview = await app.request('/api/games/classic-ludo/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `gp_session=${encodeURIComponent(loginData.sessionToken)}`,
      },
      body: JSON.stringify({ rating: 5, reviewText: 'Authenticated via HttpOnly cookie!' }),
    });
    expect(cookieOnlyReview.status).toBe(200);
  });

  it('requires single-use signed nonces on POST /api/wallet/reward-drop and rejects replays (T1.4)', async () => {
    const pid = 'player_nonce_guard_01';
    const token = (await signPlayerSessionToken(pid, 'guest'))!;
    const otherToken = (await signPlayerSessionToken('player_nonce_other_02', 'guest'))!;

    // 1. Missing nonce -> 400
    const missingRes = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({}),
    });
    expect(missingRes.status).toBe(400);

    // 2. Nonce minted for player B cannot be used by player A -> 400
    const startOther = await app.request('/api/wallet/reward-drop/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': otherToken },
      body: JSON.stringify({}),
    });
    const { rewardNonce: foreignNonce } = (await startOther.json()) as any;
    const crossRes = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({ rewardNonce: foreignNonce }),
    });
    expect(crossRes.status).toBe(400);

    // 3. Valid single-use nonce succeeds once, second replay returns 409 and does not double-credit
    const startRes = await app.request('/api/wallet/reward-drop/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({}),
    });
    const { rewardNonce } = (await startRes.json()) as any;

    const firstDrop = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({ rewardNonce }),
    });
    expect(firstDrop.status).toBe(200);
    const firstData = (await firstDrop.json()) as any;
    expect(firstData.wallet.balance).toBe(75);

    const replayDrop = await app.request('/api/wallet/reward-drop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
      body: JSON.stringify({ rewardNonce }),
    });
    expect(replayDrop.status).toBe(409);

    const walletRes = await app.request(`/api/wallet?playerId=${pid}`);
    const walletData = (await walletRes.json()) as any;
    expect(walletData.wallet.balance).toBe(75);
  });

  it('enforces edge sliding-window rate limits with 429 and Retry-After headers (T1.4)', async () => {
    const loginRes = await app.request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.42' },
      body: JSON.stringify({
        playerId: 'player_ratelimit_01',
        credential: 'mock_google_token_sub_rl_01:rl@example.com:RateLimitTester',
      }),
    });
    const { sessionToken } = (await loginRes.json()) as any;

    // Review endpoint allows 10 POSTs / 60s per IP; 11th must return 429
    let lastStatus = 200;
    let retryAfter: string | null = null;
    for (let i = 0; i < 11; i++) {
      const res = await app.request('/api/games/classic-ludo/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '198.51.100.42',
          'X-Session-Token': sessionToken,
        },
        body: JSON.stringify({ rating: 5, reviewText: `Attempt ${i}` }),
      });
      lastStatus = res.status;
      retryAfter = res.headers.get('Retry-After');
    }
    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });
});
