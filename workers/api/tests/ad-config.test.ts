import { describe, it, expect, beforeEach } from 'vitest';
import app from '../src/index';
import { clearMemoryAdConfig } from '../src/ad-config';

const ADMIN_ENV = { ADMIN_KEY: 'test-admin-key-2026' } as any;

describe('Platform Live Ads Configuration API (D1-backed Kill-Switch & Unit Manager)', () => {
  beforeEach(() => {
    clearMemoryAdConfig();
  });

  it('returns default paused Adsterra 6260796 config on GET /api/config/ads and plain text on /api/config/ads.txt', async () => {
    const res = await app.request('/api/config/ads', {}, ADMIN_ENV);
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.enabled).toBe(false);
    expect(data.provider).toBe('adsterra');
    expect(data.adsterra.siteId).toBe('6260796');
    expect(data.adsterra.banner728x90.key).toBe('73229f088a89da77ea47b313cb5c73b9');
    expect(data.surfaces).toEqual({ playHubs: true, playArenas: true, arcadeSubdomain: true });

    const txtRes = await app.request('/api/config/ads.txt', {}, ADMIN_ENV);
    expect(txtRes.status).toBe(200);
    expect(txtRes.headers.get('content-type')).toContain('text/plain');
    expect(await txtRes.text()).toContain('GAMEPAD.win');
  });

  it('rejects unauthenticated requests to /api/admin/ads* with 401', async () => {
    const getRes = await app.request('/api/admin/ads', {}, ADMIN_ENV);
    expect(getRes.status).toBe(401);

    const putRes = await app.request(
      '/api/admin/ads',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: true }),
      },
      ADMIN_ENV
    );
    expect(putRes.status).toBe(401);

    const pauseRes = await app.request('/api/admin/ads/pause', { method: 'POST' }, ADMIN_ENV);
    expect(pauseRes.status).toBe(401);
  });

  it('supports 1-click resume/pause kill-switch and full unit/surface/ads.txt updates when authenticated', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-admin-key-2026',
    };

    // 1. Resume ads with 1-click endpoint
    const resumeRes = await app.request(
      '/api/admin/ads/resume',
      { method: 'POST', headers: authHeaders, body: JSON.stringify({ updatedBy: 'amr@gamepad.win' }) },
      ADMIN_ENV
    );
    expect(resumeRes.status).toBe(200);
    const resumed = (await resumeRes.json()) as any;
    expect(resumed.ok).toBe(true);
    expect(resumed.adConfig.enabled).toBe(true);

    // 2. Update unit keys, surfaces, popunder mode, disabledGames, and ads.txt
    const updateRes = await app.request(
      '/api/admin/ads',
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          enabled: true,
          provider: 'adsterra',
          popunderMode: 'off',
          surfaces: { playHubs: true, playArenas: false, arcadeSubdomain: true },
          disabledGames: ['sweepit', 'brickit'],
          adsterra: {
            banner728x90: {
              key: 'newclean111122223333444455556666',
              src: 'https://bauval.org/22/newclean111122223333444455556666',
              width: 728,
              height: 90,
            },
          },
          adsTxt: 'adsterra.com, 6260796, DIRECT',
        }),
      },
      ADMIN_ENV
    );
    expect(updateRes.status).toBe(200);
    const updated = (await updateRes.json()) as any;
    expect(updated.adConfig.popunderMode).toBe('off');
    expect(updated.adConfig.surfaces.playArenas).toBe(false);
    expect(updated.adConfig.disabledGames).toEqual(['sweepit', 'brickit']);
    expect(updated.adConfig.adsterra.banner728x90.key).toBe('newclean111122223333444455556666');

    // Public ads.txt reflects updated value
    const txtRes = await app.request('/api/config/ads.txt', {}, ADMIN_ENV);
    expect(await txtRes.text()).toBe('adsterra.com, 6260796, DIRECT');

    // 3. Instant 1-click pause
    const pauseRes = await app.request(
      '/api/admin/ads/pause',
      { method: 'POST', headers: authHeaders, body: JSON.stringify({ notes: 'Paused for review' }) },
      ADMIN_ENV
    );
    expect(pauseRes.status).toBe(200);
    const paused = (await pauseRes.json()) as any;
    expect(paused.adConfig.enabled).toBe(false);
    expect(paused.adConfig.notes).toBe('Paused for review');
  });

  it('rejects invalid provider or malformed script URLs with 400', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-admin-key-2026',
    };

    const badProvider = await app.request(
      '/api/admin/ads',
      { method: 'PUT', headers: authHeaders, body: JSON.stringify({ provider: 'bogus-net' }) },
      ADMIN_ENV
    );
    expect(badProvider.status).toBe(400);

    const badUrl = await app.request(
      '/api/admin/ads',
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          adsterra: { popunderSrc: 'javascript:alert(1)' },
        }),
      },
      ADMIN_ENV
    );
    expect(badUrl.status).toBe(400);
  });
});
