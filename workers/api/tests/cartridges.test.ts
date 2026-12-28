import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetMemoryCartridgeStore } from '../src/cartridges';
import { resetMemoryFeedSocialStore } from '../src/feed';

describe('Option B — Zero-Deploy R2 Cartridge Hosting & D1 Registry', () => {
  const env = { ADMIN_KEY: 'cartridge-admin-secret-999' };
  const adminHeaders = { 'X-Admin-Key': 'cartridge-admin-secret-999' };

  beforeEach(() => {
    resetMemoryCartridgeStore();
    resetMemoryFeedSocialStore();
  });

  it('rejects unauthorized writes (401), Kids slugs (403), and path traversal (400)', async () => {
    const unauthPut = await app.request(
      '/api/cartridges/test-zero/v/1/index.html',
      { method: 'PUT', headers: { 'Content-Type': 'text/html' }, body: '<h1>Hi</h1>' },
      env
    );
    expect(unauthPut.status).toBe(401);

    const kidsPut = await app.request(
      '/api/cartridges/piano/v/1/index.html',
      { method: 'PUT', headers: { ...adminHeaders, 'Content-Type': 'text/html' }, body: '<h1>No</h1>' },
      env
    );
    expect(kidsPut.status).toBe(403);

    const traversal = await app.request(
      '/api/cartridges/test-zero/v/1/%2e%2e/secret.txt',
      { method: 'PUT', headers: { ...adminHeaders, 'Content-Type': 'text/plain' }, body: 'bad' },
      env
    );
    expect(traversal.status).toBe(400);
  });

  it('publishes v1, serves HTML with bridge injection + immutable assets, surfaces in /api/feed, supports v2 rollback and unpublish', async () => {
    // 1. Upload v1 index.html and asset
    const putHtml1 = await app.request(
      '/api/cartridges/star-drift/v/1/index.html',
      {
        method: 'PUT',
        headers: { ...adminHeaders, 'Content-Type': 'text/html; charset=utf-8' },
        body: '<!doctype html><html><head><title>Star Drift v1</title></head><body>V1</body></html>',
      },
      env
    );
    expect(putHtml1.status).toBe(200);

    const putJs1 = await app.request(
      '/api/cartridges/star-drift/v/1/assets/app.js',
      {
        method: 'PUT',
        headers: { ...adminHeaders, 'Content-Type': 'application/javascript' },
        body: 'console.log("v1");',
      },
      env
    );
    expect(putJs1.status).toBe(200);

    // 2. Publish v1
    const pub1 = await app.request(
      '/api/cartridges/star-drift/publish',
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: 1,
          fileCount: 2,
          totalBytes: 120,
          manifest: {
            manifestVersion: '1.0',
            id: 'star-drift',
            name: 'Star Drift',
            category: 'arcade',
            subgenre: 'Zero-Deploy Demo',
            metaLabel: 'Instant',
            shortDescription: 'Uploaded without redeploying the worker.',
            gradient: ['#0EA5E9', '#6366F1'],
            orientationPolicy: 'adaptive',
          },
        }),
      },
      env
    );
    expect(pub1.status).toBe(200);
    expect(await pub1.json()).toMatchObject({ ok: true, id: 'star-drift', activeVersion: 1 });

    // 3. Appears immediately in /api/cartridges and /api/feed
    const listRes = await app.request('/api/cartridges');
    const list = (await listRes.json()) as any;
    expect(list.total).toBe(1);
    expect(list.cartridges[0].id).toBe('star-drift');

    const feedRes = await app.request('/api/feed?tab=for-you&game=star-drift&limit=5');
    const feed = (await feedRes.json()) as any;
    expect(feed.items[0].id).toBe('star-drift');
    expect(feed.items[0].name).toBe('Star Drift');
    expect(feed.items[0].route).toBe('/games/star-drift/');

    // 4. Serves HTML with auto-injected bridge & immutable JS asset
    const serveHtml1 = await app.request('/api/cartridges/serve/star-drift/');
    expect(serveHtml1.status).toBe(200);
    expect(serveHtml1.headers.get('X-Cartridge-Version')).toBe('1');
    const html1Text = await serveHtml1.text();
    expect(html1Text).toContain('Star Drift v1');
    expect(html1Text).toContain('/kit/gamepad-cartridge-bridge.js');

    const serveJs1 = await app.request('/api/cartridges/serve/star-drift/assets/app.js');
    expect(serveJs1.status).toBe(200);
    expect(serveJs1.headers.get('Cache-Control')).toContain('immutable');
    expect(await serveJs1.text()).toBe('console.log("v1");');

    // 5. Publish v2 & rollback to v1
    await app.request(
      '/api/cartridges/star-drift/v/2/index.html',
      {
        method: 'PUT',
        headers: { ...adminHeaders, 'Content-Type': 'text/html' },
        body: '<html><head></head><body>V2</body></html>',
      },
      env
    );
    await app.request(
      '/api/cartridges/star-drift/publish',
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 2, manifest: { id: 'star-drift', name: 'Star Drift' } }),
      },
      env
    );
    expect(await (await app.request('/api/cartridges/serve/star-drift/')).text()).toContain('V2');

    const rb = await app.request(
      '/api/cartridges/star-drift/rollback',
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1 }),
      },
      env
    );
    expect(rb.status).toBe(200);
    expect(await (await app.request('/api/cartridges/serve/star-drift/')).text()).toContain('V1');

    // 6. Unpublish removes from /api/cartridges & /serve
    const del = await app.request('/api/cartridges/star-drift', { method: 'DELETE', headers: adminHeaders }, env);
    expect(del.status).toBe(200);
    expect((await app.request('/api/cartridges/serve/star-drift/')).status).toBe(404);
    expect(((await (await app.request('/api/cartridges')).json()) as any).total).toBe(0);
  });

  it('supports multi-game pack host hidden from feed with child entries routing to ?game=<slug>', async () => {
    await app.request(
      '/api/cartridges/arcade-pack/v/1/index.html',
      {
        method: 'PUT',
        headers: { ...adminHeaders, 'Content-Type': 'text/html' },
        body: '<html><head></head><body>Pack</body></html>',
      },
      env
    );
    const pubPack = await app.request(
      '/api/cartridges/arcade-pack/publish',
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: 1,
          manifest: { id: 'arcade-pack', name: 'Arcade Pack', featuredInFeed: false },
        }),
      },
      env
    );
    expect(pubPack.status).toBe(200);

    const pubChild = await app.request(
      '/api/cartridges/blink-katana/publish',
      {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: 1,
          manifest: {
            id: 'blink-katana',
            name: 'Blink Katana',
            category: 'arcade',
            route: '/games/arcade-pack/?game=blink-katana&feedGameId=blink-katana',
            featuredInFeed: true,
          },
        }),
      },
      env
    );
    expect(pubChild.status).toBe(200);

    const feedRes = await app.request('/api/feed?tab=for-you&limit=100');
    const feed = (await feedRes.json()) as any;
    expect(feed.items.some((i: any) => i.id === 'arcade-pack')).toBe(false);
    const child = feed.items.find((i: any) => i.id === 'blink-katana');
    expect(child).toBeDefined();
    expect(child.route).toBe('/games/arcade-pack/?game=blink-katana&feedGameId=blink-katana');
  });
});
