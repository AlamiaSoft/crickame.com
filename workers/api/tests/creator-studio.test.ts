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

  it('stores and serves compressed sprite atlases, enforces 320 KB limit, and fails closed 503 on unconfigured AI sprite key', async () => {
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

    const oversizedB64 = 'A'.repeat(450 * 1024);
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
        visibility: 'public',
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

  it('persists Phase 3 studio projects, immutable revisions & rollbacks, immutable asset versions, and Phase 4 /ai/project-edit + /ai/fx + /ai/ui-theme', async () => {
    // 1. Fetch Orbit Snap baseline
    const baselineRes = await app.request('/api/studio/projects/game:orbit-snap');
    expect(baselineRes.status).toBe(200);
    const baselineData = (await baselineRes.json()) as {
      isBaseline: boolean;
      project: { projectId: string; baseGameId: string; slots: Array<{ slotId: string; defaultRef: unknown }> };
    };
    expect(baselineData.isBaseline).toBe(true);
    expect(baselineData.project.baseGameId).toBe('orbit-snap');

    // 2. Baseline overwrite attempt is rejected (403)
    const hijackRes = await app.request('/api/studio/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'game:orbit-snap',
        manifest: baselineData.project,
      }),
    });
    expect(hijackRes.status).toBe(403);

    // 3. AI Director project edit proposal
    const aiEditRes = await app.request('/api/studio/ai/project-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: 'game:orbit-snap',
        prompt: 'Fiery volcanic cosmos with emerald ember trails and neon UI theme',
      }),
    });
    expect(aiEditRes.status).toBe(200);
    const aiEdit = (await aiEditRes.json()) as {
      appliedSlots: string[];
      manifest: Record<string, unknown>;
      willChange: string[];
    };
    expect(aiEdit.appliedSlots).toContain('world.backdrop');
    expect(aiEdit.appliedSlots).toContain('fx.gameplay');

    // 4. Save revision v1 and v2, then rollback to v1 (creating v3 without deleting v2)
    const saveV1Res = await app.request('/api/studio/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'orbit-volcano-test',
        title: 'Orbit Volcano Remix',
        author: 'Phase3Tester',
        changesSummary: 'Initial volcano slot remix',
        manifest: aiEdit.manifest,
      }),
    });
    expect(saveV1Res.status).toBe(201);
    const saveV1 = (await saveV1Res.json()) as {
      saved: boolean;
      slug: string;
      revision: number;
      remixUrl: string;
    };
    expect(saveV1.saved).toBe(true);
    expect(saveV1.revision).toBe(1);
    expect(saveV1.remixUrl).toBe('/arcade/orbit-snap?studioProject=orbit-volcano-test');

    const saveV2Res = await app.request('/api/studio/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'orbit-volcano-test',
        title: 'Orbit Volcano v2',
        author: 'Phase3Tester',
        changesSummary: 'Second snapshot edit',
        manifest: { ...aiEdit.manifest, title: 'Orbit Volcano v2' },
      }),
    });
    expect(saveV2Res.status).toBe(201);
    const saveV2 = (await saveV2Res.json()) as { revision: number };
    expect(saveV2.revision).toBe(2);

    const rollbackRes = await app.request('/api/studio/projects/orbit-volcano-test/rollback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision: 1, author: 'Phase3Tester' }),
    });
    expect(rollbackRes.status).toBe(200);
    const rollbackData = (await rollbackRes.json()) as {
      rolledBack: boolean;
      revision: number;
      restoredFrom: number;
      project: { title: string };
    };
    expect(rollbackData.rolledBack).toBe(true);
    expect(rollbackData.revision).toBe(3);
    expect(rollbackData.restoredFrom).toBe(1);

    const getCloudRes = await app.request('/api/studio/projects/orbit-volcano-test');
    expect(getCloudRes.status).toBe(200);
    const cloudData = (await getCloudRes.json()) as {
      revision: number;
      revisions: Array<{ revision: number }>;
    };
    expect(cloudData.revision).toBe(3);
    expect(cloudData.revisions).toHaveLength(3);

    // 5. Immutable asset registry versioning
    const pubV2 = await app.request('/api/studio/registries/fx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetId: 'fx-orbit-flame-comet',
        name: 'Emerald Flame Comet',
        sourceGameId: 'orbit-snap',
        payload: { primaryColor: '#34D399', secondaryColor: '#A7F3D0' },
      }),
    });
    expect(pubV2.status).toBe(201);
    const v2Json = (await pubV2.json()) as { version: number };
    expect(v2Json.version).toBe(2);

    const pubV3 = await app.request('/api/studio/registries/fx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetId: 'fx-orbit-flame-comet',
        name: 'Emerald Flame Comet Plus',
        sourceGameId: 'orbit-snap',
        payload: { primaryColor: '#10B981', secondaryColor: '#D1FAE5' },
      }),
    });
    expect(pubV3.status).toBe(201);
    const v3Json = (await pubV3.json()) as { version: number };
    expect(v3Json.version).toBe(3);

    // 6. AI FX and UI Theme routes
    const fxRes = await app.request('/api/studio/ai/fx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Sakura blossom impact ripple' }),
    });
    expect(fxRes.status).toBe(200);

    const uiRes = await app.request('/api/studio/ai/ui-theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Daylight paper HUD with cobalt cyan' }),
    });
    expect(uiRes.status).toBe(200);
  });

  it('enforces arcade_games PK, UNIQUE(slug), FK(parent_game_id), 3-tier visibility, ownership, remixes, and Feed discovery', async () => {
    interface StoredArcadeRow {
      id: string;
      slug: string;
      title: string;
      author_name: string;
      author_player_id: string | null;
      mechanic: string;
      environment: string;
      template_kind: string;
      visibility: string;
      schema_version: number;
      spec_json: string;
      parent_game_id: string | null;
      play_count: number;
      remix_count: number;
      created_at: number;
      updated_at: number;
    }

    const rowsById = new Map<string, StoredArcadeRow>();
    const rowsBySlug = new Map<string, StoredArcadeRow>();

    const strictMockDb = {
      async batch(stmts: Array<{ all: () => Promise<unknown> }>) {
        return Promise.all(stmts.map((s) => s.all()));
      },
      prepare(sql: string) {
        const normalized = sql.replace(/\s+/g, ' ').trim();
        let params: unknown[] = [];
        const stmt = {
          bind(...values: unknown[]) {
            params = values;
            return stmt;
          },
          async first<T>() {
            if (normalized.startsWith('SELECT id FROM arcade_games WHERE id = ?')) {
              const row = rowsById.get(String(params[0]));
              return (row ? { id: row.id } : null) as T | null;
            }
            if (normalized.startsWith('SELECT id FROM arcade_games WHERE slug = ? OR id = ?')) {
              const row = rowsBySlug.get(String(params[0])) ?? rowsById.get(String(params[1]));
              return (row ? { id: row.id } : null) as T | null;
            }
            if (
              normalized.startsWith(
                'SELECT id, template_kind FROM arcade_games WHERE slug = ? OR id = ?'
              )
            ) {
              const row = rowsBySlug.get(String(params[0])) ?? rowsById.get(String(params[1]));
              return (row ? { id: row.id, template_kind: row.template_kind } : null) as T | null;
            }
            if (normalized.startsWith('SELECT template_kind FROM arcade_games WHERE slug = ?')) {
              const row = rowsBySlug.get(String(params[0]));
              return (row ? { template_kind: row.template_kind } : null) as T | null;
            }
            if (
              normalized.includes('FROM arcade_games WHERE slug = ? AND schema_version = 3')
            ) {
              const row = rowsBySlug.get(String(params[0]));
              return (row && row.schema_version === 3 ? row : null) as T | null;
            }
            if (
              normalized.startsWith(
                'SELECT spec_json FROM arcade_games WHERE slug = ? AND schema_version = 3'
              )
            ) {
              const row = rowsBySlug.get(String(params[0]));
              return (row && row.schema_version === 3
                ? { spec_json: row.spec_json }
                : null) as T | null;
            }
            return null;
          },
          async all<T>() {
            if (normalized.includes('FROM arcade_games') && normalized.includes('author_player_id = ?')) {
              const ownerId = String(params[0]);
              const results = [...rowsById.values()].filter(
                (r) => r.template_kind !== 'system' && r.author_player_id === ownerId
              );
              return { results: results as T[] };
            }
            if (
              normalized.includes('FROM arcade_games') &&
              normalized.includes("visibility = 'public'")
            ) {
              const results = [...rowsById.values()].filter(
                (r) =>
                  r.visibility === 'public' &&
                  (!normalized.includes("template_kind != 'system'") ||
                    r.template_kind !== 'system') &&
                  (!normalized.includes('schema_version = 3') || r.schema_version === 3)
              );
              return { results: results as T[] };
            }
            return { results: [] as T[] };
          },
          async run() {
            if (normalized.startsWith('INSERT INTO arcade_games')) {
              const [
                id,
                slug,
                title,
                author_name,
                author_player_id,
                environment,
                template_kind,
                visibility,
                spec_json,
                parent_game_id,
                created_at,
                updated_at,
              ] = params as [
                string,
                string,
                string,
                string,
                string | null,
                string,
                string,
                string,
                string,
                string | null,
                number,
                number,
              ];
              if (rowsById.has(id)) {
                throw new Error('D1_ERROR: UNIQUE constraint failed: arcade_games.id');
              }
              if (rowsBySlug.has(slug)) {
                throw new Error('D1_ERROR: UNIQUE constraint failed: arcade_games.slug');
              }
              if (parent_game_id !== null && !rowsById.has(parent_game_id)) {
                throw new Error('D1_ERROR: FOREIGN KEY constraint failed');
              }
              const row: StoredArcadeRow = {
                id,
                slug,
                title,
                author_name,
                author_player_id,
                mechanic: 'factory_v2',
                environment,
                template_kind,
                visibility,
                schema_version: 3,
                spec_json,
                parent_game_id,
                play_count: 0,
                remix_count: 0,
                created_at,
                updated_at,
              };
              rowsById.set(id, row);
              rowsBySlug.set(slug, row);
              return { success: true, meta: { changes: 1 } };
            }
            if (normalized.startsWith('UPDATE arcade_games SET title = ?, author_name = ?')) {
              const [
                title,
                author_name,
                author_player_id,
                environment,
                template_kind,
                visibility,
                spec_json,
                updated_at,
                id,
              ] = params as [
                string,
                string,
                string | null,
                string,
                string,
                string,
                string,
                number,
                string,
              ];
              const row = rowsById.get(id);
              if (row) {
                row.title = title;
                row.author_name = author_name;
                row.author_player_id = row.author_player_id ?? author_player_id;
                row.environment = environment;
                row.template_kind = template_kind;
                row.visibility = visibility;
                row.spec_json = spec_json;
                row.updated_at = updated_at;
              }
              return { success: true, meta: { changes: row ? 1 : 0 } };
            }
            if (normalized.startsWith('UPDATE arcade_games SET title = ?, visibility = ?')) {
              const [title, visibility, spec_json, viewerId, updated_at, id] = params as [
                string,
                string,
                string,
                string | null,
                number,
                string,
              ];
              const row = rowsById.get(id);
              if (row) {
                row.title = title;
                row.visibility = visibility;
                row.spec_json = spec_json;
                row.author_player_id = row.author_player_id ?? viewerId;
                row.updated_at = updated_at;
              }
              return { success: true, meta: { changes: row ? 1 : 0 } };
            }
            if (normalized.startsWith('UPDATE arcade_games SET remix_count = remix_count + 1')) {
              const row = rowsById.get(String(params[0]));
              if (row) row.remix_count += 1;
              return { success: true, meta: { changes: row ? 1 : 0 } };
            }
            if (normalized.startsWith('DELETE FROM arcade_games WHERE id = ?')) {
              const id = String(params[0]);
              const row = rowsById.get(id);
              if (row) {
                rowsById.delete(id);
                rowsBySlug.delete(row.slug);
              }
              return { success: true, meta: { changes: row ? 1 : 0 } };
            }
            return { success: true, meta: { changes: 0 } };
          },
        };
        return stmt;
      },
    };

    const env = { DB: strictMockDb as unknown as D1Database };
    const ownerHeaders = {
      'Content-Type': 'application/json',
      'X-Player-ID': 'creator_owner_001',
      'CF-Connecting-IP': '198.51.100.10',
    };
    const otherHeaders = {
      'Content-Type': 'application/json',
      'X-Player-ID': 'other_viewer_999',
      'CF-Connecting-IP': '198.51.100.11',
    };

    // 1. Remix code-only built-in catalog package (defaults to PRIVATE & stamps owner)
    const firstRes = await app.request(
      '/api/studio/factory/packages/cat-jump/remix',
      {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({
          title: 'Cat Jump Remix',
          authorDisplay: 'StrictD1Tester',
        }),
      },
      env
    );
    expect(firstRes.status).toBe(201);
    const firstData = (await firstRes.json()) as {
      remixed: boolean;
      slug: string;
      visibility: string;
      package: { packageId: string; provenance: { parentPackageId: string | null } };
    };
    expect(firstData.remixed).toBe(true);
    expect(firstData.visibility).toBe('private');
    expect(firstData.package.provenance.parentPackageId).toBe('pkg-cat-jump');
    expect(rowsBySlug.get(firstData.slug)?.parent_game_id).toBeNull();
    expect(rowsBySlug.get(firstData.slug)?.author_player_id).toBe('creator_owner_001');

    // Non-owner blocked from PRIVATE remix (403); owner allowed (200)
    const blockedGet = await app.request(
      `/api/studio/factory/packages/${firstData.slug}`,
      { headers: otherHeaders },
      env
    );
    expect(blockedGet.status).toBe(403);

    const getFirstRes = await app.request(
      `/api/studio/factory/packages/${firstData.slug}`,
      { headers: ownerHeaders },
      env
    );
    expect(getFirstRes.status).toBe(200);
    const getFirstData = (await getFirstRes.json()) as {
      source: string;
      visibility: string;
      isOwner: boolean;
      package: { slug: string };
    };
    expect(getFirstData.source).toBe('d1');
    expect(getFirstData.visibility).toBe('private');
    expect(getFirstData.isOwner).toBe(true);

    // Non-owner cannot PATCH or DELETE
    const deniedPatch = await app.request(
      `/api/studio/factory/packages/${firstData.slug}`,
      {
        method: 'PATCH',
        headers: otherHeaders,
        body: JSON.stringify({ visibility: 'public' }),
      },
      env
    );
    expect(deniedPatch.status).toBe(403);

    const deniedDelete = await app.request(
      `/api/studio/factory/packages/${firstData.slug}`,
      { method: 'DELETE', headers: otherHeaders },
      env
    );
    expect(deniedDelete.status).toBe(403);

    // Owner flips PRIVATE -> PUBLIC
    const patchRes = await app.request(
      `/api/studio/factory/packages/${firstData.slug}`,
      {
        method: 'PATCH',
        headers: ownerHeaders,
        body: JSON.stringify({ visibility: 'public' }),
      },
      env
    );
    expect(patchRes.status).toBe(200);
    expect(rowsBySlug.get(firstData.slug)?.visibility).toBe('public');

    // 2. Second remix with the exact same title generates a unique slug & stays FRIENDS
    const secondRes = await app.request(
      '/api/studio/factory/packages/cat-jump/remix',
      {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({
          title: 'Cat Jump Remix',
          authorDisplay: 'StrictD1Tester',
          visibility: 'friends',
        }),
      },
      env
    );
    expect(secondRes.status).toBe(201);
    const secondData = (await secondRes.json()) as { slug: string; visibility: string };
    expect(secondData.slug).not.toBe(firstData.slug);
    expect(secondData.visibility).toBe('friends');

    // Public remixes list of cat-jump ONLY returns public remix (excludes friends)
    const publicRemixesRes = await app.request(
      '/api/studio/factory/packages/cat-jump/remixes',
      undefined,
      env
    );
    expect(publicRemixesRes.status).toBe(200);
    const publicRemixesData = (await publicRemixesRes.json()) as {
      total: number;
      remixes: Array<{ slug: string }>;
    };
    expect(publicRemixesData.total).toBe(1);
    expect(publicRemixesData.remixes[0]?.slug).toBe(firstData.slug);

    // /api/studio/my-creations returns BOTH public and friends remixes for owner
    const mineRes = await app.request(
      '/api/studio/my-creations',
      { headers: ownerHeaders },
      env
    );
    expect(mineRes.status).toBe(200);
    const mineData = (await mineRes.json()) as { remixes: Array<{ slug: string }> };
    expect(mineData.remixes.length).toBe(2);

    // Feed integration: ?remixedFrom=cat-jump returns public remix; ?mine=1 returns both
    const feedRemixesRes = await app.request(
      '/api/feed?remixedFrom=cat-jump',
      { headers: otherHeaders },
      env
    );
    expect(feedRemixesRes.status).toBe(200);
    const feedRemixesData = (await feedRemixesRes.json()) as {
      total: number;
      items: Array<{ id: string; remixedFromId?: string | null }>;
    };
    expect(feedRemixesData.total).toBe(1);
    expect(feedRemixesData.items[0]?.id).toBe(firstData.slug);
    expect(feedRemixesData.items[0]?.remixedFromId).toBe('cat-jump');

    const feedMineRes = await app.request('/api/feed?mine=1', { headers: ownerHeaders }, env);
    expect(feedMineRes.status).toBe(200);
    const feedMineData = (await feedMineRes.json()) as { total: number };
    expect(feedMineData.total).toBe(2);

    // 3. Remixing a D1-stored remix sets parent_game_id and increments parent remix_count
    const childRes = await app.request(
      `/api/studio/factory/packages/${firstData.slug}/remix`,
      {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({
          title: 'Cat Jump Child Remix',
          authorDisplay: 'StrictD1Tester',
        }),
      },
      env
    );
    expect(childRes.status).toBe(201);
    const childData = (await childRes.json()) as { slug: string };
    expect(rowsBySlug.get(childData.slug)?.parent_game_id).toBe(firstData.package.packageId);
    expect(rowsBySlug.get(firstData.slug)?.remix_count).toBe(1);

    // 4. Direct POST /factory/packages with non-D1 parentPackageId succeeds and re-save updates in place
    const pkgToSave = {
      ...firstData.package,
      packageId: 'pkg-cat-jump-direct-save',
      slug: 'cat-jump-direct-save',
      spec: {
        ...(firstData.package as { spec: Record<string, unknown> }).spec,
        id: 'cat-jump-direct-save',
        title: 'Cat Jump Direct Save',
      },
    };
    const saveRes1 = await app.request(
      '/api/studio/factory/packages',
      {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({ pkg: pkgToSave }),
      },
      env
    );
    expect(saveRes1.status).toBe(201);
    expect(rowsBySlug.get('cat-jump-direct-save')?.parent_game_id).toBeNull();
    expect(rowsBySlug.get('cat-jump-direct-save')?.visibility).toBe('private');

    const saveRes2 = await app.request(
      '/api/studio/factory/packages',
      {
        method: 'POST',
        headers: ownerHeaders,
        body: JSON.stringify({
          pkg: {
            ...pkgToSave,
            spec: { ...pkgToSave.spec, title: 'Cat Jump Direct Save v2' },
          },
          visibility: 'public',
        }),
      },
      env
    );
    expect(saveRes2.status).toBe(201);
    expect(rowsBySlug.get('cat-jump-direct-save')?.title).toBe('Cat Jump Direct Save v2');
    expect(rowsBySlug.get('cat-jump-direct-save')?.visibility).toBe('public');

    // 5. Owner deletes remix cleanly
    const delRes = await app.request(
      `/api/studio/factory/packages/${childData.slug}`,
      { method: 'DELETE', headers: ownerHeaders },
      env
    );
    expect(delRes.status).toBe(200);
    expect(rowsBySlug.has(childData.slug)).toBe(false);
  });
});
