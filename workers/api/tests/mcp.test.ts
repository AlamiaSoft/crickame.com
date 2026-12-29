import { beforeEach, describe, expect, it } from 'vitest';
import { GAME_SPEC_PRESETS } from '@crickiq/game-engine';
import app from '../src/index';
import { resetMemoryStudioStore } from '../src/creator-studio';

async function callMcpRpc(body: unknown, headers: Record<string, string> = {}) {
  return app.request('/api/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('Security-First GAMEPAD Platform MCP (/api/mcp)', () => {
  beforeEach(() => {
    resetMemoryStudioStore();
  });

  it('implements initialize and scopes tools/list strictly by admin auth', async () => {
    const initRes = await callMcpRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(initRes.status).toBe(200);
    const initData = (await initRes.json()) as {
      result: { protocolVersion: string; serverInfo: { name: string } };
    };
    expect(initData.result.serverInfo.name).toBe('gamepad-platform');

    const creatorListRes = await callMcpRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    expect(creatorListRes.status).toBe(200);
    const creatorList = (await creatorListRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    const creatorNames = creatorList.result.tools.map((t) => t.name);
    expect(creatorNames).toHaveLength(40);
    expect(creatorNames).toContain('studio_list_juicekit_templates');
    expect(creatorNames).toContain('studio_plan_juicekit_blueprint');
    expect(creatorNames).toContain('studio_design_journey_stage');
    expect(creatorNames).toContain('studio_design_platformer_stage');
    expect(creatorNames).toContain('studio_verify_platformer_stage');
    expect(creatorNames).toContain('studio_verify_journey_stage');
    expect(creatorNames).toContain('studio_publish_journey_story');
    expect(creatorNames).toContain('studio_list_visual_identities');
    expect(creatorNames).toContain('studio_compile_asset_prompt');
    expect(creatorNames).toContain('studio_list_projects');
    expect(creatorNames).toContain('studio_inspect_project');
    expect(creatorNames).toContain('studio_search_registry');
    expect(creatorNames).toContain('studio_patch_project_slot');
    expect(creatorNames).toContain('studio_design_fx');
    expect(creatorNames).toContain('studio_design_ui_theme');
    expect(creatorNames).toContain('studio_design_world');
    expect(creatorNames).toContain('studio_list_worlds');
    expect(creatorNames).toContain('studio_save_world');
    expect(creatorNames).toContain('studio_apply_world_to_package');
    expect(creatorNames).toContain('studio_get_design_system');
    expect(creatorNames).toContain('studio_list_capabilities');
    expect(creatorNames).toContain('studio_compose_game');
    expect(creatorNames).toContain('studio_certify_game');
    expect(creatorNames).toContain('studio_simulate_playtest');
    expect(creatorNames).toContain('studio_analyze_difficulty');
    expect(creatorNames).toContain('studio_list_sprites');
    expect(creatorNames).toContain('studio_inspect_sprite');
    expect(creatorNames).toContain('studio_generate_sprite');
    expect(creatorNames).toContain('studio_save_factory_package');
    expect(creatorNames.some((n) => n.startsWith('admin_'))).toBe(false);
    expect(creatorNames).not.toContain('studio_promote_to_catalog');

    const adminListRes = await callMcpRpc(
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
      { Authorization: 'Bearer crickiq-admin-secret-2026' }
    );
    expect(adminListRes.status).toBe(200);
    const adminList = (await adminListRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(adminList.result.tools).toHaveLength(44);
    expect(adminList.result.tools.some((t) => t.name === 'studio_promote_to_catalog')).toBe(true);
    expect(adminList.result.tools.some((t) => t.name === 'admin_platform_health')).toBe(true);

    const dsRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: { name: 'studio_get_design_system', arguments: {} },
    });
    expect(dsRes.status).toBe(200);
    const dsJson = (await dsRes.json()) as { result: { content: Array<{ text: string }> } };
    const dsPayload = JSON.parse(dsJson.result.content[0]!.text) as {
      palette: { electricCyan: string; bgVoid: string };
      verticals: Record<string, unknown>;
    };
    expect(dsPayload.palette.electricCyan).toBe('#2BE4FF');
    expect(dsPayload.palette.bgVoid).toBe('#07090F');
    expect(Object.keys(dsPayload.verticals)).toEqual(['puzzles', 'arcade', 'tabletop', 'kids']);
  });

  it('blocks unauthenticated admin tool execution and prevents creator system-template escalation', async () => {
    const unauthAdminCall = await callMcpRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'admin_platform_health', arguments: {} },
    });
    expect(unauthAdminCall.status).toBe(200);
    const unauthJson = (await unauthAdminCall.json()) as { error?: { code: number } };
    expect(unauthJson.error?.code).toBe(-32001);

    // Attempt to save a 'system' game as unauthenticated creator -> clamped to 'user'
    const baseSpec = GAME_SPEC_PRESETS[0]!;
    const escalatedRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'studio_save_game',
        arguments: {
          templateKind: 'system',
          author: 'CreatorUser',
          spec: { ...baseSpec, id: 'mcp_user_maze_1', title: 'Walking Goat Maze' },
        },
      },
    });
    const escalatedJson = (await escalatedRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const saved = JSON.parse(escalatedJson.result.content[0]!.text) as {
      game: { templateKind: string };
    };
    expect(saved.game.templateKind).toBe('user');

    // Attempt to overwrite existing system slug as non-admin -> rejected cleanly
    const overwriteSystemRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'studio_save_game',
        arguments: {
          slug: 'system-duckling-nest-maze',
          spec: { ...baseSpec, title: 'Hijacked Maze' },
        },
      },
    });
    const overwriteJson = (await overwriteSystemRes.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(overwriteJson.result.isError).toBe(true);
  });

  it('verifies GameSpecs and uploads sprites cleanly via creator MCP tools', async () => {
    const verifyRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'studio_verify_gamespec',
        arguments: {
          author: 'GoatBuilder',
          spec: {
            title: 'Goat Meadow Hopper',
            mechanic: 'tile_maze',
            visuals: { environment: 'meadow' },
          },
        },
      },
    });
    const verifyJson = (await verifyRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const parsedVerify = JSON.parse(verifyJson.result.content[0]!.text) as {
      passed: boolean;
      checks: string[];
    };
    expect(parsedVerify.passed).toBe(true);
    expect(parsedVerify.checks[0]).toContain('BFS verified');

    const uploadRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: {
        name: 'studio_upload_sprite',
        arguments: {
          dataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
          width: 64,
          height: 64,
          author: 'GoatArtist',
        },
      },
    });
    const uploadJson = (await uploadRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const uploaded = JSON.parse(uploadJson.result.content[0]!.text) as { url: string };
    expect(uploaded.url).toMatch(/^\/api\/studio\/sprites\/spr_/);

    const fetchSprite = await app.request(uploaded.url);
    expect(fetchSprite.status).toBe(200);
  });

  it('discovers Factory capabilities, composes GamePackageV2, and runs 8-gate certification via MCP', async () => {
    const listCapRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: {
        name: 'studio_list_capabilities',
        arguments: { category: 'behaviors' },
      },
    });
    const listCapJson = (await listCapRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const listedCaps = JSON.parse(listCapJson.result.content[0]!.text) as {
      total: number;
      capabilities: Array<{ id: string }>;
    };
    expect(listedCaps.total).toBeGreaterThanOrEqual(2);
    expect(listedCaps.capabilities.some((c) => c.id === 'behaviors.sliding_bar_spawner')).toBe(true);

    const inspectRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: {
        name: 'studio_inspect_capability',
        arguments: { id: 'behaviors.sliding_bar_spawner' },
      },
    });
    const inspectJson = (await inspectRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const inspected = JSON.parse(inspectJson.result.content[0]!.text) as {
      capability: { id: string; parameters: Array<{ key: string }> };
    };
    expect(inspected.capability.id).toBe('behaviors.sliding_bar_spawner');
    expect(inspected.capability.parameters.some((p) => p.key === 'minReactionWindowMs')).toBe(true);

    const composeRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: {
        name: 'studio_compose_game',
        arguments: {
          title: 'MCP Cat Tower',
          author: 'FactoryBot',
          capabilities: [
            { capabilityId: 'world.vertical_climb_camera' },
            { capabilityId: 'physics.platformer_2d' },
            { capabilityId: 'controls.tap_jump_fast_drop' },
            { capabilityId: 'actors.sprite_sheet_hero', params: { spriteId: 'cat-climber' } },
            { capabilityId: 'behaviors.sliding_bar_spawner' },
            { capabilityId: 'behaviors.platform_carry_and_knockoff' },
            { capabilityId: 'rules.precision_landing_combo' },
            { capabilityId: 'progression.summit_tower_campaign', params: { summitBars: 6 } },
            { capabilityId: 'presentation.luminous_vertical_stage' },
            { capabilityId: 'audio.adaptive_tempo_synth' },
            { capabilityId: 'intelligence.copilot_bot' },
          ],
        },
      },
    });
    const composeJson = (await composeRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const composed = JSON.parse(composeJson.result.content[0]!.text) as {
      valid: boolean;
      errors: string[];
      package: Record<string, unknown>;
    };
    expect(composed.valid).toBe(true);
    expect(composed.errors).toEqual([]);

    const certifyRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: {
        name: 'studio_certify_game',
        arguments: { pkg: composed.package },
      },
    });
    const certifyJson = (await certifyRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const certified = JSON.parse(certifyJson.result.content[0]!.text) as {
      report: { certified: boolean; score: number; checks: Array<{ gateId: string; passed: boolean }> };
    };
    expect(certified.report.certified).toBe(true);
    expect(certified.report.score).toBe(100);
    expect(certified.report.checks).toHaveLength(8);

    // Phase 3: studio_simulate_playtest & studio_analyze_difficulty
    const simRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 13,
      method: 'tools/call',
      params: {
        name: 'studio_simulate_playtest',
        arguments: { pkg: composed.package, durationSec: 30, skillTier: 'skilled' },
      },
    });
    const simData = JSON.parse(
      ((await simRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { result: { barsCleared: number; nanDetected: boolean } };
    expect(simData.result.nanDetected).toBe(false);
    expect(simData.result.barsCleared).toBeGreaterThanOrEqual(2);

    const diffRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 14,
      method: 'tools/call',
      params: {
        name: 'studio_analyze_difficulty',
        arguments: { pkg: composed.package },
      },
    });
    const diffData = JSON.parse(
      ((await diffRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { skilledStage1: { barsCleared: number }; noviceStage1: { score: number } };
    expect(diffData.skilledStage1.barsCleared).toBeGreaterThanOrEqual(2);
    expect(diffData.noviceStage1.score).toBeGreaterThanOrEqual(0);

    // Phase 4: studio_promote_to_catalog blocks unauth & rejects uncertified packages, publishes certified ones
    const unauthPromote = await callMcpRpc({
      jsonrpc: '2.0',
      id: 15,
      method: 'tools/call',
      params: {
        name: 'studio_promote_to_catalog',
        arguments: { pkg: composed.package },
      },
    });
    expect(((await unauthPromote.json()) as { error?: { code: number } }).error?.code).toBe(-32001);

    const promoRes = await callMcpRpc(
      {
        jsonrpc: '2.0',
        id: 16,
        method: 'tools/call',
        params: {
          name: 'studio_promote_to_catalog',
          arguments: { pkg: composed.package },
        },
      },
      { Authorization: 'Bearer crickiq-admin-secret-2026' }
    );
    const promoData = JSON.parse(
      ((await promoRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { promoted: boolean; slug: string; playUrl: string };
    expect(promoData.promoted).toBe(true);
    expect(promoData.playUrl).toBe(`/arcade/play/${promoData.slug}`);

    const fetchPromoted = await app.request(`/api/studio/factory/packages/${promoData.slug}`);
    expect(fetchPromoted.status).toBe(200);
    const fetchedJson = (await fetchPromoted.json()) as { package: { slug: string } };
    expect(fetchedJson.package.slug).toBe(promoData.slug);

    // Unified Sprite MCP discovery & inspection
    const listSprRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 17,
      method: 'tools/call',
      params: { name: 'studio_list_sprites', arguments: { role: 'hero' } },
    });
    const listSpr = JSON.parse(
      ((await listSprRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { sprites: Array<{ slug: string }> };
    expect(listSpr.sprites.some((s) => s.slug === 'cat-climber')).toBe(true);

    const inspectSprRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 18,
      method: 'tools/call',
      params: { name: 'studio_inspect_sprite', arguments: { id: 'cat-climber' } },
    });
    const inspectedSpr = JSON.parse(
      ((await inspectSprRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { under150KbBudget: boolean; sheetDimensionsPx: string };
    expect(inspectedSpr.under150KbBudget).toBe(true);
    expect(inspectedSpr.sheetDimensionsPx).toBe('512x256');
  });

  it('allows an unauthenticated creator agent to compose, certify, and save a side-scroller platformer via studio_save_factory_package', async () => {
    const sideComposeRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 21,
      method: 'tools/call',
      params: {
        name: 'studio_compose_game',
        arguments: {
          title: 'MCP Astro Hop',
          slug: 'mcp-astro-hop',
          orientation: 'landscape',
          capabilities: [
            {
              capabilityId: 'world.side_scroll_tilemap',
              params: { stageLengthPx: 1800, maxGapWidthPx: 96, hazardCount: 3 },
            },
            {
              capabilityId: 'physics.platformer_2d',
              params: { gravity: 1500, jumpVelocity: 580, horizontalSpeed: 240 },
            },
            { capabilityId: 'controls.platformer_moveset', params: { maxAirJumps: 1 } },
            { capabilityId: 'actors.sprite_sheet_hero', params: { spriteId: 'astro-fox' } },
            { capabilityId: 'actors.patrol_enemy', params: { enemyCount: 4 } },
            { capabilityId: 'actors.collectibles_and_goal', params: { collectibleCount: 10 } },
            { capabilityId: 'presentation.luminous_vertical_stage', params: { subscribeGlobalVisualSettings: true } },
            { capabilityId: 'audio.adaptive_tempo_synth', params: { useEarSafeMasterBus: true, masterCeiling: 0.85 } },
          ],
          assets: {
            heroSpriteId: 'astro-fox',
            spriteSheetUrls: {
              hero: '/assets/sprites/astro-fox.svg',
              enemy: '/assets/sprites/slime-patroller.svg',
              collectible: '/assets/sprites/star-gem.svg',
            },
            paletteId: 'cosmic-sapphire',
          },
          author: 'AgentBuilder',
        },
      },
    });
    const composed = JSON.parse(
      ((await sideComposeRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { valid: boolean; package: Record<string, unknown> };
    expect(composed.valid).toBe(true);

    const saveRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 22,
      method: 'tools/call',
      params: {
        name: 'studio_save_factory_package',
        arguments: { pkg: composed.package },
      },
    });
    const saved = JSON.parse(
      ((await saveRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { saved: boolean; slug: string; playUrl: string; package: { tier: string } };
    expect(saved.saved).toBe(true);
    expect(saved.playUrl).toBe('/arcade/play/mcp-astro-hop');
    expect(saved.package.tier).toBe('community');

    const getRes = await app.request('/api/studio/factory/packages/mcp-astro-hop');
    expect(getRes.status).toBe(200);

    // Creator cannot overwrite built-in system cat-jump via studio_save_factory_package
    const hijackedPkg = {
      ...composed.package,
      slug: 'cat-jump',
    };
    const blockedRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 23,
      method: 'tools/call',
      params: {
        name: 'studio_save_factory_package',
        arguments: { pkg: hijackedPkg },
      },
    });
    const blockedJson = (await blockedRes.json()) as { result?: { isError?: boolean } };
    expect(blockedJson.result?.isError).toBe(true);
  });

  it('proves end-to-end MCP agent creation, certification, and persistence of a remixed grid puzzle game', async () => {
    const composeRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 30,
      method: 'tools/call',
      params: {
        name: 'studio_compose_game',
        arguments: {
          title: 'Frost Prism',
          slug: 'frost-prism-puzzle',
          archetype: 'puzzle',
          orientation: 'portrait',
          capabilities: [
            {
              capabilityId: 'world.grid_path_board',
              params: {
                gridSize: 5,
                waypointCount: 6,
                wallCount: 5,
                themeVariant: 'frost_prism',
                showHeroToken: true,
              },
            },
            {
              capabilityId: 'controls.grid_trace_input',
              params: { allowDragTrace: true, allowUndo: true, maxHints: 3 },
            },
            {
              capabilityId: 'intelligence.grid_path_solver',
              params: { enforceUniqueSolution: true, maxSolverNodes: 40000, botStepDelayTicks: 4 },
            },
            {
              capabilityId: 'presentation.luminous_vertical_stage',
              params: { subscribeGlobalVisualSettings: true },
            },
            {
              capabilityId: 'audio.adaptive_tempo_synth',
              params: { useEarSafeMasterBus: true, masterCeiling: 0.85 },
            },
          ],
          assets: {
            heroSpriteId: 'cat-climber',
            spriteSheetUrls: { hero: '/assets/sprites/cat-climber.png' },
            paletteId: 'cosmic-sapphire',
          },
          author: 'McpPuzzleAgent',
        },
      },
    });
    const composed = JSON.parse(
      ((await composeRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { valid: boolean; package: Record<string, unknown> };
    expect(composed.valid).toBe(true);

    const diffRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: {
        name: 'studio_analyze_difficulty',
        arguments: { pkg: composed.package, seed: 'frost-prism-check' },
      },
    });
    const diff = JSON.parse(
      ((await diffRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { skilledStage1: { worldMode: string; puzzleSolved: boolean } };
    expect(diff.skilledStage1.worldMode).toBe('grid_puzzle');
    expect(diff.skilledStage1.puzzleSolved).toBe(true);

    const certRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 32,
      method: 'tools/call',
      params: {
        name: 'studio_certify_game',
        arguments: { pkg: composed.package },
      },
    });
    const cert = JSON.parse(
      ((await certRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { report: { certified: boolean; score: number } };
    expect(cert.report.certified).toBe(true);
    expect(cert.report.score).toBe(100);

    const saveRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 33,
      method: 'tools/call',
      params: {
        name: 'studio_save_factory_package',
        arguments: { pkg: composed.package },
      },
    });
    const saved = JSON.parse(
      ((await saveRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { saved: boolean; playUrl: string };
    expect(saved.saved).toBe(true);
    expect(saved.playUrl).toBe('/arcade/play/frost-prism-puzzle');

    const getRes = await app.request('/api/studio/factory/packages/frost-prism-puzzle');
    expect(getRes.status).toBe(200);
  });

  it('proves an AI agent can compose, certify, and save a new orbital slingshot game (nebula-slingshot) via /api/mcp with zero core edits', async () => {
    const composeRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 40,
      method: 'tools/call',
      params: {
        name: 'studio_compose_game',
        arguments: {
          title: 'Nebula Slingshot',
          slug: 'nebula-slingshot',
          archetype: 'arcade',
          orientation: 'portrait',
          capabilities: [
            {
              capabilityId: 'world.orbital_slingshot',
              params: {
                targetAnchors: 8,
                anchorStyle: 'nebula_cores',
                showHeroSprite: true,
              },
            },
            {
              capabilityId: 'physics.orbital_slingshot',
              params: { orbitSpeedRad: 2.8, launchSpeedPx: 460, captureRadiusPx: 58 },
            },
            { capabilityId: 'presentation.luminous_vertical_stage', params: { subscribeGlobalVisualSettings: true } },
            { capabilityId: 'audio.adaptive_tempo_synth', params: { useEarSafeMasterBus: true, masterCeiling: 0.85 } },
          ],
          assets: {
            heroSpriteId: 'astro-fox',
            spriteSheetUrls: { hero: '/assets/sprites/astro-fox.svg' },
            paletteId: 'nebula-custom',
            customPalette: { primary: '#E879F9', accent: '#2BE4FF' },
          },
          author: 'McpOrbitAgent',
        },
      },
    });
    const composed = JSON.parse(
      ((await composeRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { valid: boolean; package: Record<string, unknown> };
    expect(composed.valid).toBe(true);

    const certRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 41,
      method: 'tools/call',
      params: {
        name: 'studio_certify_game',
        arguments: { pkg: composed.package },
      },
    });
    const cert = JSON.parse(
      ((await certRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { report: { certified: boolean; score: number } };
    expect(cert.report.certified).toBe(true);
    expect(cert.report.score).toBe(100);

    const saveRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 42,
      method: 'tools/call',
      params: {
        name: 'studio_save_factory_package',
        arguments: { pkg: composed.package },
      },
    });
    const saved = JSON.parse(
      ((await saveRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { saved: boolean; playUrl: string };
    expect(saved.saved).toBe(true);
    expect(saved.playUrl).toBe('/arcade/play/nebula-slingshot');

    const getRes = await app.request('/api/studio/factory/packages/nebula-slingshot');
    expect(getRes.status).toBe(200);

    const designWorldRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 43,
      method: 'tools/call',
      params: {
        name: 'studio_design_world',
        arguments: {
          prompt: 'Deep galaxy with dense stars and golden aurora',
          driverId: 'orbital_slingshot',
        },
      },
    });
    const designedWorld = JSON.parse(
      ((await designWorldRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { backdrop: { particles: Array<{ shape: string }> } };
    expect(designedWorld.backdrop.particles.length).toBeGreaterThanOrEqual(1);
  });

  it('supports World Studio MCP workflow: list -> design (create/modify/transform) -> save -> apply onto GamePackageV2', async () => {
    const listRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 50,
      method: 'tools/call',
      params: { name: 'studio_list_worlds', arguments: {} },
    });
    const listPayload = JSON.parse(
      ((await listRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { worlds: Array<{ biomeId: string }> };
    expect(listPayload.worlds.length).toBeGreaterThanOrEqual(8);

    const createRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 51,
      method: 'tools/call',
      params: {
        name: 'studio_design_world',
        arguments: {
          mode: 'create',
          prompt: 'Desert canyon at sunset with sandstone pyramids',
        },
      },
    });
    const created = JSON.parse(
      ((await createRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { mode: string; worldSpec: Record<string, unknown> };
    expect(created.mode).toBe('create');

    const modifyRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 52,
      method: 'tools/call',
      params: {
        name: 'studio_design_world',
        arguments: {
          mode: 'modify',
          prompt: 'add drifting dusk mist and neon glow',
          currentWorld: created.worldSpec,
          recentEdits: ['Created desert canyon'],
        },
      },
    });
    const modified = JSON.parse(
      ((await modifyRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { mode: string; changes: string[]; worldSpec: Record<string, unknown> };
    expect(modified.mode).toBe('modify');
    expect(modified.changes.length).toBeGreaterThanOrEqual(1);

    const saveWorldRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 53,
      method: 'tools/call',
      params: {
        name: 'studio_save_world',
        arguments: {
          name: 'Mcp Dusk Canyon',
          slug: 'mcp-dusk-canyon',
          author: 'McpWorldAgent',
          worldSpec: modified.worldSpec,
        },
      },
    });
    const savedWorld = JSON.parse(
      ((await saveWorldRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { saved: boolean; world: { slug: string } };
    expect(savedWorld.saved).toBe(true);
    expect(savedWorld.world.slug).toBe('mcp-dusk-canyon');

    const hijackRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 54,
      method: 'tools/call',
      params: {
        name: 'studio_save_world',
        arguments: {
          slug: 'ocean',
          worldSpec: modified.worldSpec,
        },
      },
    });
    const hijackJson = (await hijackRes.json()) as {
      result?: { isError?: boolean; content?: Array<{ text: string }> };
    };
    expect(hijackJson.result?.isError).toBe(true);
    expect(hijackJson.result?.content?.[0]?.text).toContain(
      'Cannot overwrite built-in canonical world preset'
    );

    const catPkgRes = await app.request('/api/studio/factory/packages/cat-jump');
    expect(catPkgRes.status).toBe(200);
    const { package: catPkg } = (await catPkgRes.json()) as { package: Record<string, unknown> };

    const applyRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 55,
      method: 'tools/call',
      params: {
        name: 'studio_apply_world_to_package',
        arguments: {
          pkg: catPkg,
          worldSlug: 'mcp-dusk-canyon',
        },
      },
    });
    const applied = JSON.parse(
      ((await applyRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as {
      valid: boolean;
      report: { certified: boolean; score: number };
      package: { spec: { assets: { worldAssetSlug?: string; world?: { environment: { biomeId: string } } } } };
    };
    expect(applied.valid).toBe(true);
    expect(applied.report.certified).toBe(true);
    expect(applied.package.spec.assets.worldAssetSlug).toBe('mcp-dusk-canyon');
    expect(applied.package.spec.assets.world?.environment.biomeId).toBeTruthy();
  });

  it('supports Phase 4 project-aware Unified Studio MCP tools (list/inspect/search/patch_slot/design_fx/design_ui_theme)', async () => {
    const projListRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 60,
      method: 'tools/call',
      params: { name: 'studio_list_projects', arguments: { editability: 'adapted_editable' } },
    });
    const projList = JSON.parse(
      ((await projListRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { projects: Array<{ baseGameId: string }> };
    expect(projList.projects.some((p) => p.baseGameId === 'orbit-snap')).toBe(true);

    const inspectRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 61,
      method: 'tools/call',
      params: { name: 'studio_inspect_project', arguments: { projectId: 'game:orbit-snap' } },
    });
    const inspected = JSON.parse(
      ((await inspectRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { isBaseline: boolean; project: { slots: Array<{ slotId: string }> } };
    expect(inspected.isBaseline).toBe(true);
    expect(inspected.project.slots.some((s) => s.slotId === 'world.backdrop')).toBe(true);

    const regRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 62,
      method: 'tools/call',
      params: { name: 'studio_search_registry', arguments: { registry: 'world', query: 'hellfire' } },
    });
    const regPayload = JSON.parse(
      ((await regRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { items: Array<{ id: string }> };
    expect(regPayload.items.some((w) => w.id === 'hellfire-highway')).toBe(true);

    const patchRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 63,
      method: 'tools/call',
      params: {
        name: 'studio_patch_project_slot',
        arguments: {
          projectId: 'game:orbit-snap',
          slotId: 'world.backdrop',
          registry: 'world',
          assetId: 'hellfire-highway',
          saveToCloud: true,
          slug: 'mcp-orbit-hellfire',
          title: 'Orbit Snap Midnight Highway',
          author: 'McpPhase4Agent',
        },
      },
    });
    const patched = JSON.parse(
      ((await patchRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { patched: boolean; savedToCloud: boolean; remixUrl: string };
    expect(patched.patched).toBe(true);
    expect(patched.savedToCloud).toBe(true);
    expect(patched.remixUrl).toBe('/arcade/orbit-snap?studioProject=mcp-orbit-hellfire');

    // Locked reference_only slot fails safely via MCP
    const blockedRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 64,
      method: 'tools/call',
      params: {
        name: 'studio_patch_project_slot',
        arguments: {
          projectId: 'game:orbit-snap',
          slotId: 'entity.primary',
          registry: 'entity',
          assetId: 'sprite-astro-fox',
        },
      },
    });
    const blockedJson = (await blockedRes.json()) as { result?: { isError?: boolean } };
    expect(blockedJson.result?.isError).toBe(true);

    const fxRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 65,
      method: 'tools/call',
      params: { name: 'studio_design_fx', arguments: { prompt: 'Emerald neon comet trail' } },
    });
    const fxPayload = JSON.parse(
      ((await fxRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { fx: { primaryColor: string } };
    expect(fxPayload.fx.primaryColor).toBe('#34D399');

    const uiRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 66,
      method: 'tools/call',
      params: { name: 'studio_design_ui_theme', arguments: { prompt: 'Solar gold daylight paper HUD' } },
    });
    const uiPayload = JSON.parse(
      ((await uiRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as { uiTheme: { tokens: { bgVoid: string; primary: string } } };
    expect(uiPayload.uiTheme.tokens.bgVoid).toBe('#F6F8FC');
    expect(uiPayload.uiTheme.tokens.primary).toBe('#F59E0B');

    // Batch generation of N verified multi-zone vertical Critterlink stages in one MCP call
    const batchRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 67,
      method: 'tools/call',
      params: {
        name: 'studio_design_journey_stage',
        arguments: {
          count: 3,
          zoneCount: 4,
          journeyAxis: 'vertical',
          title: 'Summit Trail',
        },
      },
    });
    const batchPayload = JSON.parse(
      ((await batchRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as {
      count: number;
      allValid: boolean;
      stages: Array<{ zones: unknown[]; journeyAxis: string }>;
    };
    expect(batchPayload.count).toBe(3);
    expect(batchPayload.allValid).toBe(true);
    expect(batchPayload.stages).toHaveLength(3);
    for (const st of batchPayload.stages) {
      expect(st.zones).toHaveLength(4);
      expect(st.journeyAxis).toBe('vertical');
    }

    // Batch generation of N verified Woodland Trail side-scroller stages
    const platRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 68,
      method: 'tools/call',
      params: {
        name: 'studio_design_platformer_stage',
        arguments: {
          count: 3,
          biomeId: 'blossom-canopy',
          includeFerry: true,
          title: 'Petal Run',
        },
      },
    });
    const platPayload = JSON.parse(
      ((await platRes.json()) as { result: { content: Array<{ text: string }> } }).result.content[0]!.text
    ) as {
      count: number;
      allValid: boolean;
      stages: Array<{ biomeId: string; platforms: Array<{ kind: string }> }>;
    };
    expect(platPayload.count).toBe(3);
    expect(platPayload.allValid).toBe(true);
    expect(platPayload.stages).toHaveLength(3);
    for (const ps of platPayload.stages) {
      expect(ps.biomeId).toBe('blossom-canopy');
      expect(ps.platforms.some((p) => p.kind === 'ferry')).toBe(true);
    }
  });
});
