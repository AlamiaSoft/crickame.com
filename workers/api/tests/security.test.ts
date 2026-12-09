import { beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import app from '../src/index';
import { resetMemoryWalletStore } from '../src/wallet';

describe('API P0 Security Controls (T1.1 — Wallet Grant & Strict CORS)', () => {
  const playerId = 'player_security_audit_01';

  beforeEach(() => {
    resetMemoryWalletStore();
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
});
