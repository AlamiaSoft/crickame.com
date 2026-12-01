import { describe, it, expect, beforeEach } from 'vitest';
import app from '../src/index';
import { clearMemoryBrandSkins } from '../src/brand-skins';

const ADMIN_KEY = 'crickiq-admin-secret-2026';

describe('Platform Brand Identity & Live Skin API', () => {
  beforeEach(() => {
    clearMemoryBrandSkins();
  });

  it('rejects unauthenticated apply and reset requests with 401', async () => {
    const res1 = await app.request('/api/admin/brand-skin/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unauthorized Skin', slot: 'default', config: { bg: '#000' } }),
    });
    expect(res1.status).toBe(401);

    const res2 = await app.request('/api/admin/brand-skin/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'wrong-password' },
      body: JSON.stringify({ name: 'Wrong Key Skin', slot: 'default', config: { bg: '#000' } }),
    });
    expect(res2.status).toBe(401);

    const res3 = await app.request('/api/admin/brand-skin/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'wrong-password' },
      body: JSON.stringify({}),
    });
    expect(res3.status).toBe(401);
  });

  it('applies, serves publicly, hydrates via /api/session, and resets with valid admin password', async () => {
    const applyRes = await app.request('/api/admin/brand-skin/apply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Key': ADMIN_KEY,
      },
      body: JSON.stringify({
        id: 'obsidian-v1',
        name: 'Obsidian Console',
        slot: 'dark',
        config: { id: 'obsidian-v1', mode: 'dark', bg: '#0D0E12', uplift2d: 4 },
      }),
    });
    expect(applyRes.status).toBe(200);
    const applied = (await applyRes.json()) as any;
    expect(applied.ok).toBe(true);
    expect(applied.brandSkins.activeDark.id).toBe('obsidian-v1');

    // Public read returns the active dark skin
    const getRes = await app.request('/api/brand-skin');
    expect(getRes.status).toBe(200);
    const pub = (await getRes.json()) as any;
    expect(pub.activeDark.name).toBe('Obsidian Console');

    // Consolidated /api/session includes brandSkins (zero waterfall)
    const sessionRes = await app.request('/api/session', {
      headers: { 'X-Player-ID': 'test_player_brand_001' },
    });
    expect(sessionRes.status).toBe(200);
    const sess = (await sessionRes.json()) as any;
    expect(sess.brandSkins.activeDark.id).toBe('obsidian-v1');

    // Admin reset reverts active slot cleanly
    const resetRes = await app.request('/api/admin/brand-skin/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
      body: JSON.stringify({ slot: 'dark' }),
    });
    expect(resetRes.status).toBe(200);
    const afterReset = (await resetRes.json()) as any;
    expect(afterReset.brandSkins.activeDark).toBeNull();
  });

  it('rejects malformed skin payload with 400', async () => {
    const res = await app.request('/api/admin/brand-skin/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
      body: JSON.stringify({ name: '', slot: 'default', config: null }),
    });
    expect(res.status).toBe(400);
  });
});
