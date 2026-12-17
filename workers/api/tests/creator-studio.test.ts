import { beforeEach, describe, expect, it } from 'vitest';
import { GAME_SPEC_PRESETS } from '@crickiq/game-engine';
import app from '../src/index';
import { resetMemoryStudioStore } from '../src/creator-studio';

describe('Creator Studio V2 API (/api/studio)', () => {
  beforeEach(() => {
    resetMemoryStudioStore();
  });

  it('lists the 4 seeded system games and protects system templates from non-admin mutations', async () => {
    const listRes = await app.request('/api/studio/games?kind=system');
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { games: Array<{ slug: string; templateKind: string }> };
    expect(listData.games).toHaveLength(4);
    expect(listData.games.every((g) => g.templateKind === 'system')).toBe(true);

    const createSystemRes = await app.request('/api/studio/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spec: GAME_SPEC_PRESETS[0],
        templateKind: 'system',
        author: 'Intruder',
      }),
    });
    expect(createSystemRes.status).toBe(403);

    const deleteSystemRes = await app.request('/api/studio/games/system-duckling-nest-maze', {
      method: 'DELETE',
    });
    expect(deleteSystemRes.status).toBe(403);
  });

  it('supports user game creation, lookup, play telemetry, remixing, and deletion', async () => {
    const baseSpec = GAME_SPEC_PRESETS[0]!;
    const createRes = await app.request('/api/studio/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author: 'StudioTester',
        templateKind: 'user',
        spec: {
          ...baseSpec,
          id: 'test_studio_maze_1',
          title: 'Coral Cavern Maze',
        },
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      game: { slug: string; title: string; playCount: number; remixCount: number };
      verifiedChecks: string[];
    };
    expect(created.game.slug).toMatch(/^coral-cavern-maze/);
    expect(created.verifiedChecks.length).toBeGreaterThan(0);

    const playRes = await app.request(`/api/studio/games/${created.game.slug}/play`, {
      method: 'POST',
    });
    expect(playRes.status).toBe(200);

    const remixRes = await app.request(`/api/studio/games/${created.game.slug}/remix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author: 'Remixer' }),
    });
    expect(remixRes.status).toBe(201);
    const remixed = (await remixRes.json()) as { game: { slug: string; parentGameId: string } };
    expect(remixed.game.slug).toContain('coral-cavern-maze-remix');

    const getRes = await app.request(`/api/studio/games/${created.game.slug}`);
    expect(getRes.status).toBe(200);
    const fetched = (await getRes.json()) as { game: { playCount: number; remixCount: number } };
    expect(fetched.game.playCount).toBe(1);
    expect(fetched.game.remixCount).toBe(1);

    const delRes = await app.request(`/api/studio/games/${created.game.slug}`, {
      method: 'DELETE',
    });
    expect(delRes.status).toBe(200);
  });

  it('lists seeded modular assets, enforces admin-only system assets, and remixes user assets', async () => {
    const worldRes = await app.request('/api/studio/assets?type=world&kind=system');
    expect(worldRes.status).toBe(200);
    const worldData = (await worldRes.json()) as { assets: Array<{ assetType: string }> };
    expect(worldData.assets.length).toBeGreaterThanOrEqual(2);
    expect(worldData.assets.every((a) => a.assetType === 'world')).toBe(true);

    const sysBlockRes = await app.request('/api/studio/assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetType: 'world',
        name: 'Forbidden System World',
        templateKind: 'system',
        payload: { environment: 'ocean', bgTop: '#0B2F52', bgBottom: '#071D35', accent: '#22D3EE', gridOpacity: 0, style: 'daylight', atmosphere: 'bubbles' },
      }),
    });
    expect(sysBlockRes.status).toBe(403);

    const saveRes = await app.request('/api/studio/assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author: 'SoundCrafter',
        asset: {
          assetType: 'audio',
          name: 'Emerald Synth Loop',
          templateKind: 'user',
          payload: { musicProfile: 'city_synthwave', tempoScale: 1.05, sfxIntensity: 'arcade', synthWave: 'sawtooth' },
        },
      }),
    });
    expect(saveRes.status).toBe(201);
    const saved = (await saveRes.json()) as { asset: { slug: string } };

    const remixRes = await app.request(`/api/studio/assets/${saved.asset.slug}/remix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author: 'SecondArtist' }),
    });
    expect(remixRes.status).toBe(201);
  });

  it('exposes AI config/suggest and gates admin AI config behind admin auth', async () => {
    const cfgRes = await app.request('/api/studio/ai/config');
    expect(cfgRes.status).toBe(200);
    const cfg = (await cfgRes.json()) as { provider: string; model: string; keyConfigured: boolean };
    expect(cfg.provider).toBe('gemini');
    expect(typeof cfg.keyConfigured).toBe('boolean');

    const suggestRes = await app.request('/api/studio/ai/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ worldId: 'ocean', mechanic: 'sky_dodge' }),
    });
    expect(suggestRes.status).toBe(200);
    const suggestData = (await suggestRes.json()) as { heroes: string[]; enemies: string[] };
    expect(suggestData.heroes.length).toBeGreaterThanOrEqual(3);
    expect(suggestData.enemies.length).toBeGreaterThanOrEqual(3);

    const unauthAdmin = await app.request('/api/studio/admin/ai-config');
    expect(unauthAdmin.status).toBe(401);

    const authAdmin = await app.request('/api/studio/admin/ai-config', {
      headers: { Authorization: 'Bearer crickiq-admin-secret-2026' },
    });
    expect(authAdmin.status).toBe(200);
  });

  it('stores and serves compressed sprite atlases, enforces 128 KB limit, and fails closed 503 on unconfigured AI sprite key', async () => {
    const sampleBytes = 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const uploadRes = await app.request('/api/studio/sprites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: `data:image/webp;base64,${sampleBytes}`,
        width: 128,
        height: 64,
        author: 'PixelArtist',
      }),
    });
    expect(uploadRes.status).toBe(201);
    const uploaded = (await uploadRes.json()) as { id: string; url: string; byteSize: number; storage: string };
    expect(uploaded.url).toMatch(/^\/api\/studio\/sprites\/spr_[a-z0-9_]+\.webp$/);
    expect(uploaded.byteSize).toBeGreaterThan(0);

    const fetchRes = await app.request(uploaded.url);
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.headers.get('Content-Type')).toBe('image/webp');
    expect(fetchRes.headers.get('Cache-Control')).toContain('immutable');

    const oversizedB64 = 'A'.repeat(180 * 1024);
    const tooLargeRes = await app.request('/api/studio/sprites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: `data:image/webp;base64,${oversizedB64}`,
        width: 512,
        height: 128,
      }),
    });
    expect(tooLargeRes.status).toBe(400);

    const aiSpriteRes = await app.request('/api/studio/ai/sprite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'cyber ninja knight',
        style: 'pixel',
        frameCount: 4,
      }),
    });
    expect(aiSpriteRes.status).toBe(503);
  });

  it('supports creator-safe Factory V2 remixing with provenance and 8-gate certification', async () => {
    const listRes = await app.request('/api/studio/factory/packages');
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { packages: Array<{ slug: string }> };
    expect(listData.packages.some((p) => p.slug === 'cat-jump')).toBe(true);

    const remixRes = await app.request('/api/studio/factory/packages/cat-jump/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Turbo Alley Cat',
        authorDisplay: 'RemixCreator',
        patchCapabilities: [
          { capabilityId: 'progression.summit_tower_campaign', params: { summitBars: 8 } },
        ],
      }),
    });
    expect(remixRes.status).toBe(201);
    const remixed = (await remixRes.json()) as {
      remixed: boolean;
      slug: string;
      playUrl: string;
      package: {
        tier: string;
        provenance: { parentPackageId: string | null };
        certification?: { certified: boolean; score: number };
      };
    };
    expect(remixed.remixed).toBe(true);
    expect(remixed.playUrl).toBe(`/arcade/play/${remixed.slug}`);
    expect(remixed.package.tier).toBe('creator_remix');
    expect(remixed.package.provenance.parentPackageId).toBe('pkg-cat-jump');
    expect(remixed.package.certification?.certified).toBe(true);
    expect(remixed.package.certification?.score).toBe(100);

    // Rejects uncertified remix attempts (reaction window < 220ms)
    const unsafeRemixRes = await app.request('/api/studio/factory/packages/cat-jump/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Impossible Cat',
        patchCapabilities: [
          { capabilityId: 'behaviors.sliding_bar_spawner', params: { minReactionWindowMs: 120, baseSpeed: 350 } },
        ],
      }),
    });
    expect(unsafeRemixRes.status).toBe(422);

    // Persists custom behaviorRules + customPalette through remix and re-fetch
    const styledRemixRes = await app.request('/api/studio/factory/packages/cat-jump/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Amber Rule Cat',
        slug: 'amber-rule-cat',
        behaviorRules: [
          {
            id: 'rule-perfect-100',
            trigger: 'rules.perfect_landing',
            condition: { metric: 'combo', op: 'gte', value: 2 },
            actions: [{ type: 'add_score', params: { points: 100 } }],
          },
        ],
        customPalette: {
          primary: '#FFB81C',
          accent: '#FDE047',
        },
      }),
    });
    expect(styledRemixRes.status).toBe(201);
    const styledData = (await styledRemixRes.json()) as {
      slug: string;
      package: {
        spec: {
          behaviorRules: Array<{ id: string }>;
          assets: { customPalette?: { primary?: string } };
        };
      };
    };
    expect(styledData.package.spec.behaviorRules.map((r) => r.id)).toEqual(['rule-perfect-100']);
    expect(styledData.package.spec.assets.customPalette?.primary).toBe('#FFB81C');

    const fetchedStyledRes = await app.request(`/api/studio/factory/packages/${styledData.slug}`);
    expect(fetchedStyledRes.status).toBe(200);
    const fetchedStyled = (await fetchedStyledRes.json()) as {
      package: {
        spec: {
          behaviorRules: Array<{ id: string }>;
          assets: { customPalette?: { primary?: string } };
        };
      };
    };
    expect(fetchedStyled.package.spec.behaviorRules.map((r) => r.id)).toEqual(['rule-perfect-100']);
    expect(fetchedStyled.package.spec.assets.customPalette?.primary).toBe('#FFB81C');

    // Rejects malicious script payload inside behaviorRules
    const unsafeRuleRes = await app.request('/api/studio/factory/packages/cat-jump/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Bad Script Cat',
        behaviorRules: [
          {
            id: 'evil',
            trigger: 'javascript:alert(1)',
            actions: [{ type: 'add_score', params: { points: 10 } }],
          },
        ],
      }),
    });
    expect(unsafeRuleRes.status).toBe(400);
  });

  it('exposes unified /factory/sprites (with Cat Climber) and /ai/quota tier limits', async () => {
    const spritesRes = await app.request('/api/studio/factory/sprites?role=hero');
    expect(spritesRes.status).toBe(200);
    const spritesData = (await spritesRes.json()) as {
      total: number;
      sprites: Array<{ slug: string; atlasUrl: string }>;
    };
    expect(spritesData.total).toBeGreaterThanOrEqual(1);
    expect(spritesData.sprites.some((s) => s.slug === 'cat-climber')).toBe(true);

    const guestQuotaRes = await app.request('/api/studio/ai/quota');
    expect(guestQuotaRes.status).toBe(200);
    const guestQuota = (await guestQuotaRes.json()) as {
      tier: string;
      requiresSignIn: boolean;
      sprites: { limit: number; remaining: number };
    };
    expect(guestQuota.tier).toBe('guest');
    expect(guestQuota.requiresSignIn).toBe(true);
    expect(guestQuota.sprites.limit).toBe(0);

    const adminQuotaRes = await app.request('/api/studio/ai/quota', {
      headers: { Authorization: 'Bearer crickiq-admin-secret-2026' },
    });
    expect(adminQuotaRes.status).toBe(200);
    const adminQuota = (await adminQuotaRes.json()) as { tier: string; hasCreatorPass: boolean };
    expect(adminQuota.tier).toBe('admin');
    expect(adminQuota.hasCreatorPass).toBe(true);
  });

  it('synthesizes & refines worlds via /ai/world and persists backdrop through /factory/packages/:slug/remix', async () => {
    const genWorldRes = await app.request('/api/studio/ai/world', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Neon rain cyber city rooftop with glowing grid floor',
        driverId: 'vertical_climb',
      }),
    });
    expect(genWorldRes.status).toBe(200);
    const worldData = (await genWorldRes.json()) as {
      themeLabel: string;
      palette: { primary?: string };
      backdrop: {
        particles: Array<{ shape: string }>;
        horizon?: { kind: string };
      };
    };
    expect(worldData.backdrop.particles.some((p) => p.shape === 'rain')).toBe(true);
    expect(worldData.backdrop.horizon?.kind).toBe('grid_floor');

    const remixWorldRes = await app.request('/api/studio/factory/packages/orbit-snap-studio/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Nebula Galaxy Orbit',
        slug: 'nebula-galaxy-orbit',
        customPalette: worldData.palette,
        backdrop: worldData.backdrop,
      }),
    });
    expect(remixWorldRes.status).toBe(201);
    const remixed = (await remixWorldRes.json()) as {
      package: { spec: { assets: { backdrop?: { horizon?: { kind: string } } } } };
    };
    expect(remixed.package.spec.assets.backdrop?.horizon?.kind).toBe('grid_floor');
  });

  it('lists all 8 canonical worlds, persists user worlds cleanly, protects system presets, and runs 3-mode /api/studio/ai/world', async () => {
    const listRes = await app.request('/api/studio/worlds');
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as {
      total: number;
      worlds: Array<{
        slug: string;
        biomeId: string;
        templateKind: string;
        worldSpec: { id: string; environment: { biomeId: string } };
      }>;
    };
    const biomes = new Set(listData.worlds.map((w) => w.biomeId));
    for (const requiredBiome of ['ocean', 'meadow', 'city', 'sky', 'jungle', 'space', 'volcano', 'desert']) {
      expect(biomes.has(requiredBiome)).toBe(true);
    }

    const oceanFilterRes = await app.request('/api/studio/worlds?biome=ocean');
    expect(oceanFilterRes.status).toBe(200);
    const oceanData = (await oceanFilterRes.json()) as { worlds: Array<{ biomeId: string }> };
    expect(oceanData.worlds.length).toBeGreaterThanOrEqual(1);
    expect(oceanData.worlds.every((w) => w.biomeId === 'ocean')).toBe(true);

    const createDirRes = await app.request('/api/studio/ai/world', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'create',
        prompt: 'Sunlit coral reef bay with crystal ripples and bubbles',
      }),
    });
    expect(createDirRes.status).toBe(200);
    const createdWorld = (await createDirRes.json()) as {
      mode: string;
      changes: string[];
      worldSpec: { id: string; name: string; environment: { biomeId: string }; landmarks: Array<{ kind: string }> };
      palette: { primary: string };
      backdrop: { particles: Array<{ shape: string }> };
    };
    expect(createdWorld.mode).toBe('create');
    expect(createdWorld.worldSpec.environment.biomeId).toBe('ocean');
    expect(createdWorld.palette.primary).toBeTruthy();

    const modifyDirRes = await app.request('/api/studio/ai/world', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'modify',
        prompt: 'add cascading waterfalls and sunset glow',
        currentWorld: createdWorld.worldSpec,
        recentEdits: ['Created coral bay'],
      }),
    });
    expect(modifyDirRes.status).toBe(200);
    const modifiedWorld = (await modifyDirRes.json()) as typeof createdWorld;
    expect(modifiedWorld.mode).toBe('modify');
    expect(modifiedWorld.changes.length).toBeGreaterThanOrEqual(1);
    expect(modifiedWorld.worldSpec.landmarks.some((l) => l.kind === 'waterfalls')).toBe(true);

    const transformDirRes = await app.request('/api/studio/ai/world', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'transform',
        prompt: 'Deep cosmic space nebula with planet rings',
        currentWorld: modifiedWorld.worldSpec,
      }),
    });
    expect(transformDirRes.status).toBe(200);
    const transformedWorld = (await transformDirRes.json()) as typeof createdWorld;
    expect(transformedWorld.mode).toBe('transform');
    expect(transformedWorld.worldSpec.environment.biomeId).toBe('space');

    const saveRes = await app.request('/api/studio/worlds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Emerald Nebula Vault',
        slug: 'emerald-nebula-vault',
        author: 'WorldTester',
        worldSpec: transformedWorld.worldSpec,
      }),
    });
    expect(saveRes.status).toBe(201);
    const saved = (await saveRes.json()) as { saved: boolean; world: { slug: string } };
    expect(saved.saved).toBe(true);
    expect(saved.world.slug).toBe('emerald-nebula-vault');

    const overwritePresetRes = await app.request('/api/studio/worlds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'ocean',
        name: 'Hijack Ocean',
        worldSpec: transformedWorld.worldSpec,
      }),
    });
    expect(overwritePresetRes.status).toBe(403);

    const remixWorldRes = await app.request('/api/studio/worlds/ocean/remix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Tidal Abyss',
        author: 'WorldTester',
      }),
    });
    expect(remixWorldRes.status).toBe(201);
    const remixedWorld = (await remixWorldRes.json()) as { remixed: boolean; world: { slug: string; templateKind: string } };
    expect(remixedWorld.remixed).toBe(true);
    expect(remixedWorld.world.templateKind).toBe('user');
  });
});
