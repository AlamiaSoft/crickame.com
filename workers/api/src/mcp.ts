import { Hono, type Context } from 'hono';
import {
  ASSET_BACKEND_OPTIONS,
  COSMIC_DESIGN_SYSTEM_TOKENS,
  GAME_CATALOG,
  STUDIO_ENTITY_REGISTRY,
  STUDIO_FX_REGISTRY,
  STUDIO_UI_REGISTRY,
  STUDIO_VISUAL_IDENTITIES,
  STUDIO_WORLD_REGISTRY,
  VISUAL_ASSET_RECIPES,
  certifyGamePackage,
  compileVisualAssetPrompt,
  createGamePackageV2,
  createStudioSimulation,
  designDeterministicFxFromPrompt,
  designDeterministicJourneyFromPrompt,
  designDeterministicUiThemeFromPrompt,
  forkGamePackageV2,
  generateVerifiedCritterlinkStage,
  generateVerifiedWoodlandTrailStage,
  getDeterministicSuggestions,
  getStudioCapability,
  getStudioSpriteById,
  getVisualIdentityByGameId,
  listStudioCapabilities,
  listStudioSprites,
  patchProjectSlot,
  resolveStudioWorldDriver,
  sanitizeStudioWorldSpec,
  searchStudioRegistries,
  validateAndNormalizeArcadeAsset,
  validateAndNormalizeGamePackageV2,
  validateAndNormalizeGameSpec,
  verifyAndRepairGameSpec,
  verifyCritterlinkStage,
  verifySideScrollerStage,
  type CapabilityBinding,
  type CapabilityCategory,
  type CapabilityRenderAdapter,
  type CritterlinkJourneyAxis,
  type CritterlinkTransitionKind,
  type GameSpecEnvironment,
  type GameSpecMechanic,
  type GameSpecV2,
  type StudioProjectManifest,
  type StudioRegistryKind,
  type StudioWorldBackdrop,
  type StudioWorldDirectorMode,
  type VisualAssetRecipeKind,
} from '@crickiq/game-engine';
import { creatorStudioRouter } from './creator-studio';
import { getAdminAnalytics, getPwaMetrics } from './db';
import type { Env } from './db/types';
import { getConfiguredAdminKey, isAdminAuthorized } from './security';
import {
  generateWorldBackdropWithActiveProvider,
  getPublicAiConfig,
  suggestWizardOptionsWithActiveProvider,
} from './studio-ai';
import { saveVerifiedJourneyStory } from './ugc';
import {
  fetchJuiceKitTemplateIndex,
  planJuiceKitBlueprintServer,
  resolveJuiceKitOrigin,
} from './juicekit';

interface McpToolDef {
  name: string;
  description: string;
  scope: 'creator' | 'admin';
  inputSchema: Record<string, unknown>;
}

const MCP_PROTOCOL_VERSION = '2025-03-26';

const MCP_TOOLS: McpToolDef[] = [
  {
    name: 'platform_game_catalog',
    description: 'Lists canonical GAMEPAD.win platform games, categories, routes, and short descriptions.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description: 'Optional filter: puzzles, arcade, board, cards, kids',
        },
      },
    },
  },
  {
    name: 'studio_list_games',
    description: 'Lists Creator Studio templates and community/user games.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'all | system | community | user' },
        mechanic: { type: 'string' },
        q: { type: 'string' },
      },
    },
  },
  {
    name: 'studio_get_game',
    description: 'Fetches a single Creator Studio game specification by slug.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string' } },
      required: ['slug'],
    },
  },
  {
    name: 'studio_verify_gamespec',
    description: 'Normalizes and runs the 50ms playability verifier (BFS maze solvability, jump reach, fairness bounds) on any draft GameSpec.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        spec: { type: 'object' },
        author: { type: 'string' },
      },
      required: ['spec'],
    },
  },
  {
    name: 'studio_save_game',
    description: 'Validates, verifies playability, and saves a user/community game into Creator Studio D1 storage (never overwrites system templates).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        spec: { type: 'object' },
        slug: { type: 'string' },
        author: { type: 'string' },
        templateKind: { type: 'string', description: 'user or community' },
        promptSummary: { type: 'string' },
      },
      required: ['spec'],
    },
  },
  {
    name: 'studio_remix_game',
    description: 'Forks an existing Creator Studio game by slug into a new remix.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        author: { type: 'string' },
      },
      required: ['slug'],
    },
  },
  {
    name: 'studio_list_assets',
    description: 'Lists modular Creator Studio assets (world, actor, audio, rule).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', description: 'all | world | actor | audio | rule' },
        kind: { type: 'string', description: 'all | system | community | user' },
      },
    },
  },
  {
    name: 'studio_save_asset',
    description: 'Validates and saves a modular Creator Studio asset (world, actor, audio, or rule) as user or community.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        asset: { type: 'object' },
        author: { type: 'string' },
      },
      required: ['asset'],
    },
  },
  {
    name: 'studio_upload_sprite',
    description: 'Uploads a compact <= 128 KB base64 image/webp or image/png sprite atlas to R2/D1 and returns its immutable sprite URL.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        dataUrl: { type: 'string', description: 'data:image/webp;base64,... or data:image/png;base64,...' },
        width: { type: 'number' },
        height: { type: 'number' },
        author: { type: 'string' },
      },
      required: ['dataUrl'],
    },
  },
  {
    name: 'studio_suggest_world',
    description: 'Returns coherent world-matched hero, enemy, goal, and twist options for Creator Studio.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        worldId: { type: 'string' },
        customWorld: { type: 'string' },
        mechanic: { type: 'string' },
        hero: { type: 'string' },
      },
      required: ['worldId'],
    },
  },
  {
    name: 'studio_design_world',
    description:
      'Creates, modifies, or transforms a canonical composable StudioWorldSpec (environment, atmosphere, particles, lighting, landmarks, palette) using natural language in 2D and Three.js 3D.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', description: 'create | modify | transform' },
        prompt: { type: 'string' },
        driverId: { type: 'string' },
        currentWorld: { type: 'object' },
        currentBackdrop: { type: 'object' },
        currentPalette: { type: 'object' },
        recentEdits: { type: 'array' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'studio_list_worlds',
    description:
      'Lists reusable StudioWorldSpec environments (all 8 canonical biomes + showcase presets + saved D1 community/user worlds) filterable by biome, kind, or query.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        biome: { type: 'string' },
        kind: { type: 'string', description: 'all | system | community | user' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'studio_save_world',
    description:
      'Validates and persists a reusable StudioWorldSpec into Creator Studio D1 storage (never overwrites system worlds unless admin).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        slug: { type: 'string' },
        templateKind: { type: 'string', description: 'user | community' },
        author: { type: 'string' },
        worldSpec: { type: 'object' },
      },
      required: ['worldSpec'],
    },
  },
  {
    name: 'studio_apply_world_to_package',
    description:
      'Binds a saved/preset world (worldSlug) or inline StudioWorldSpec onto a GamePackageV2 and returns the updated certified package.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        worldSlug: { type: 'string' },
        worldSpec: { type: 'object' },
      },
      required: ['pkg'],
    },
  },
  {
    name: 'studio_get_design_system',
    description: 'Returns the authoritative GAMEPAD.win Cosmic Obsidian & Isometric 3D Luminous Design System tokens, 4-vertical anti-clone rules, and sprite art direction.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'studio_list_capabilities',
    description: 'Discovers composable Game Factory capabilities across world, physics, controls, actors, behaviors, rules, progression, presentation, audio, and intelligence.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        renderAdapter: { type: 'string', description: 'canvas2d | three3d' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'studio_inspect_capability',
    description: 'Returns detailed parameter constraints, dependency edges, emitted events, and examples for a single Game Factory capability.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    name: 'studio_compose_game',
    description: 'Composes a validated, versioned GamePackageV2 (GameSpecV2 schema v3) from capability bindings and declarative Level-2 behavior rules.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        slug: { type: 'string' },
        archetype: { type: 'string' },
        orientation: { type: 'string' },
        capabilities: { type: 'array' },
        behaviorRules: { type: 'array' },
        assets: { type: 'object' },
        audio: { type: 'object' },
        progression: { type: 'object' },
        scoring: { type: 'object' },
        author: { type: 'string' },
      },
      required: ['title', 'capabilities'],
    },
  },
  {
    name: 'studio_certify_game',
    description: 'Runs all 8 automated Game Factory quality & certification gates (schema, 60s headless determinism, fairness, responsive viewports, visual settings, budgets, audio, scoring) on a GamePackageV2.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        assetByteSizes: { type: 'object' },
      },
      required: ['pkg'],
    },
  },
  {
    name: 'studio_simulate_playtest',
    description: 'Runs a deterministic seeded headless CoPilot bot simulation on a GamePackageV2 for a requested duration and skill tier (novice | skilled).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        durationSec: { type: 'number' },
        skillTier: { type: 'string', description: 'novice | skilled' },
        seed: { type: 'string' },
      },
      required: ['pkg'],
    },
  },
  {
    name: 'studio_analyze_difficulty',
    description: 'Runs novice vs skilled headless bots across Stages 1 and 2 of a GamePackageV2 and returns comparative fairness/difficulty curve diagnostics.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        seed: { type: 'string' },
      },
      required: ['pkg'],
    },
  },
  {
    name: 'studio_list_sprites',
    description: 'Lists unified Studio animated sprite sheets (Cat Climber + uploaded actor atlases) filterable by role (hero | enemy | collectible | prop) or query.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        role: { type: 'string' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'studio_inspect_sprite',
    description: 'Inspects detailed animation states, grid layout, frame size, and 150 KB budget compliance for a Studio sprite by id or slug.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    name: 'studio_generate_sprite',
    description: 'Generates a sprite sheet via configured AI image provider (subject to Creator Pass / daily quota unless admin authorized).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        style: { type: 'string', description: 'pixel | vector | chibi | cosmic3d' },
        frameCount: { type: 'number' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'studio_save_factory_package',
    description: 'Creator-safe persistence for a certified GamePackageV2 (side-scroller or tower climber) to /arcade/play/<slug>. Never overwrites official system packages.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        assetByteSizes: { type: 'object' },
      },
      required: ['pkg'],
    },
  },
  {
    name: 'studio_list_projects',
    description:
      'Lists all Unified Studio projects (52 catalog/Factory baselines + saved cloud remixes), filterable by editability, category, renderer, or query.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        editability: {
          type: 'string',
          description: 'all | native_editable | adapted_editable | reference_only',
        },
        category: { type: 'string' },
        renderer: { type: 'string', description: 'all | 2d | 3d | dom | dual' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'studio_inspect_project',
    description:
      'Inspects a Unified Studio project (by projectId, baseGameId, or cloud remix slug), returning its declared visual slots, pinned snapshots, and revision timeline.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'studio_search_registry',
    description:
      'Searches Unified Studio asset registries across worlds, entities, materials, fx, and ui_theme.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        registry: {
          type: 'string',
          description: 'all | world | entity | material | fx | ui_theme',
        },
        query: { type: 'string' },
      },
      required: ['registry'],
    },
  },
  {
    name: 'studio_patch_project_slot',
    description:
      'Non-destructively binds an asset from Studio registries into a project visual slot (fails cleanly if slot is reference_only). Optionally persists as a versioned cloud remix via saveToCloud=true.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        slotId: { type: 'string' },
        registry: { type: 'string', description: 'world | entity | material | fx | ui_theme' },
        assetId: { type: 'string' },
        version: { type: 'number' },
        saveToCloud: { type: 'boolean' },
        title: { type: 'string' },
        slug: { type: 'string' },
        author: { type: 'string' },
      },
      required: ['projectId', 'slotId', 'registry', 'assetId'],
    },
  },
  {
    name: 'studio_design_fx',
    description:
      'Synthesizes or tunes a StudioFxPreset (ambient or gameplay particle/trail/burst profile) from a natural language prompt.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        baseFxId: { type: 'string' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'studio_design_ui_theme',
    description:
      'Synthesizes or tunes a StudioUiThemeSpec (surface mode, palette accents, Arcade Glow lighting & backdrop blur tokens) from a natural language prompt.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        baseUiId: { type: 'string' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'studio_list_visual_identities',
    description:
      'Lists Game Visual Studio Art Bibles (per-game visual identities like Critterlink, OrbitLink, BrickIt, Cat Jump), asset prompt recipes, and local GPU / cloud generation backends.',
    scope: 'creator',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'studio_compile_asset_prompt',
    description:
      'Compiles a style-consistent positive/negative asset prompt + GTX 1080 Ti (11 GB Pascal FP16) ComfyUI workflow settings for any game Visual Identity and asset recipe.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        gameId: { type: 'string', description: 'e.g. critterlink, orbitlink, brickit, cat-jump' },
        recipe: {
          type: 'string',
          description:
            'concept_board | character_reference | expression_strip | pose_strip | environment_tile | world_backdrop | fx_strip | ui_badge',
        },
        subject: { type: 'string' },
        frameCount: { type: 'number' },
        expressions: { type: 'array', items: { type: 'string' } },
        extraNotes: { type: 'string' },
      },
      required: ['gameId', 'recipe', 'subject'],
    },
  },
  {
    name: 'studio_design_journey_stage',
    description:
      'AI / Game Director tool: creates a verified multi-zone Critterlink journey stage (1–3 zones with meadow paths, brook wooden bridges, waypoints, and riverboat ferry crossings) from either a natural-language `prompt` or structured options.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Optional natural-language story prompt' },
        title: { type: 'string' },
        storyIntro: { type: 'string' },
        act: { type: 'number' },
        biomeId: { type: 'string' },
        travelerId: { type: 'string' },
        destinationId: { type: 'string' },
        zoneCount: { type: 'number' },
        gridSize: { type: 'number' },
        includeBrook: { type: 'boolean' },
        waypointCount: { type: 'number' },
        transitionKind: { type: 'string', description: 'ferry | bridge' },
        journeyAxis: { type: 'string', description: 'horizontal | vertical' },
        count: { type: 'number', description: 'Optional batch size (1–20, default 1) to generate N verified stages in one call' },
        seed: { type: 'number' },
      },
    },
  },
  {
    name: 'studio_verify_journey_stage',
    description:
      'Validates any declarative CritterlinkStageSpec (verifies schema, baked solutionRots solvability across every zone, walk path connectivity, and par > 0).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        stage: { type: 'object' },
      },
      required: ['stage'],
    },
  },
  {
    name: 'studio_publish_journey_story',
    description:
      'Verifies and saves a Critterlink multi-zone journey story to the UGC store, returning a shareable playable URL (`/puzzles/critterlink?story=<id>`).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        stage: { type: 'object' },
        authorName: { type: 'string' },
        isPublic: { type: 'boolean' },
      },
      required: ['stage'],
    },
  },
  {
    name: 'studio_design_platformer_stage',
    description:
      'Creates 1–20 verified declarative SideScrollerStageSpec levels (horizontal long meadows with thorns/wide ferries/river-climbing crabs OR vertical climbing ascents with monkeys/squirrels/red pandas, plus dynamic time-of-day lighting).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        storyIntro: { type: 'string' },
        biomeId: { type: 'string' },
        heroId: { type: 'string' },
        goalCritterId: { type: 'string' },
        chapter: { type: 'number', description: 'Campaign chapter 1–4' },
        scrollAxis: { type: 'string', description: 'horizontal | vertical | mixed' },
        timeOfDay: { type: 'string', description: 'dawn | day | golden_hour | twilight | night' },
        segments: { type: 'number', description: 'Number of trail segments (7–13 horizontal, 11–18 vertical)' },
        includeFerry: { type: 'boolean' },
        wideRiver: { type: 'boolean' },
        includeSprings: { type: 'boolean' },
        includeMoving: { type: 'boolean' },
        includeCrumble: { type: 'boolean' },
        includeThorns: { type: 'boolean' },
        includeEnemies: { type: 'boolean' },
        count: { type: 'number', description: 'Optional batch size (1–20, default 1)' },
        seed: { type: 'number' },
      },
    },
  },
  {
    name: 'studio_verify_platformer_stage',
    description:
      'Validates any declarative SideScrollerStageSpec (verifies spawn/goal, jump/spring/ferry reachability gaps, and parTimeSec > 0).',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        stage: { type: 'object' },
      },
      required: ['stage'],
    },
  },
  // --- Admin-Scoped Tools (omitted from unauthenticated tools/list; enforced -32001 on call) ---
  {
    name: 'admin_platform_health',
    description: 'Admin-only: returns platform overview, D1/D7 retention funnel, and PWA install telemetry.',
    scope: 'admin',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'admin_studio_promote_system',
    description: 'Admin-only: promotes a validated GameSpec or modular ArcadeAsset as a curated system template.',
    scope: 'admin',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'game | asset' },
        slug: { type: 'string' },
        payload: { type: 'object' },
      },
      required: ['target', 'payload'],
    },
  },
  {
    name: 'admin_ai_config_get',
    description: 'Admin-only: reads non-secret active AI provider/model configuration and keyConfigured status.',
    scope: 'admin',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'studio_list_juicekit_templates',
    description: 'Lists JuiceKit 0.1.2 composable templates (14 KAPLAY games, 5 pure-TS systems, 4 GEC v1.1 starters) with optional tier/kind filter.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        tier: { type: 'string', description: 'Optional: free | pro' },
        kind: { type: 'string', description: 'Optional: game | system | starter' },
      },
    },
  },
  {
    name: 'studio_plan_juicekit_blueprint',
    description: 'Plans a JuiceKit 0.1.2 GameBlueprint from a plain-English pitch, returning selected template, systems, components, preview URL, CLI command, and clarifying questions.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        title: { type: 'string' },
        gameId: { type: 'string' },
        freeOnly: { type: 'boolean' },
        answers: { type: 'object' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'studio_promote_to_catalog',
    description: 'Admin-only: enforces 8-gate certification on a GamePackageV2 and publishes it to D1 + live dynamic host route /arcade/play/<slug>.',
    scope: 'admin',
    inputSchema: {
      type: 'object',
      properties: {
        pkg: { type: 'object' },
        assetByteSizes: { type: 'object' },
      },
      required: ['pkg'],
    },
  },
];

async function invokeStudioSubroute(
  env: Env,
  subPath: string,
  init: { method?: string; body?: unknown; adminToken?: string | null }
): Promise<{ status: number; data: Record<string, unknown> }> {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.adminToken) headers['Authorization'] = `Bearer ${init.adminToken}`;

  const req = new Request(`https://mcp.internal${subPath}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const res = await creatorStudioRouter.fetch(req, env);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

function jsonRpcResult(c: Context, id: unknown, result: unknown) {
  return c.json({ jsonrpc: '2.0', id: id ?? null, result });
}

function jsonRpcError(c: Context, id: unknown, code: number, message: string, httpStatus = 200) {
  return c.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, httpStatus as 200);
}

export const mcpRouter = new Hono<{ Bindings: Env }>();

mcpRouter.get('/', (c) => {
  const isAdmin = isAdminAuthorized(c);
  const visible = MCP_TOOLS.filter((t) => (t.scope === 'admin' ? isAdmin : true));
  return c.json({
    service: 'gamepad-platform-mcp',
    protocolVersion: MCP_PROTOCOL_VERSION,
    transport: 'streamable-http',
    scope: isAdmin ? 'admin' : 'creator',
    toolCount: visible.length,
    tools: visible.map((t) => t.name),
  });
});

mcpRouter.post('/', async (c) => {
  let reqBody: Record<string, unknown>;
  try {
    const raw = await c.req.text();
    if (raw.length > 260 * 1024) {
      return jsonRpcError(c, null, -32600, 'MCP request exceeds 260 KB limit.');
    }
    reqBody = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
  } catch {
    return jsonRpcError(c, null, -32700, 'Invalid JSON-RPC payload.');
  }

  const id = reqBody.id;
  const method = typeof reqBody.method === 'string' ? reqBody.method : '';
  const params =
    reqBody.params && typeof reqBody.params === 'object'
      ? (reqBody.params as Record<string, unknown>)
      : {};
  const isAdmin = isAdminAuthorized(c);

  if (method === 'initialize') {
    return jsonRpcResult(c, id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: {} },
      serverInfo: {
        name: 'gamepad-platform',
        version: '1.0.0',
      },
    });
  }

  if (method === 'notifications/initialized') {
    return jsonRpcResult(c, id, {});
  }

  if (method === 'ping') {
    return jsonRpcResult(c, id, { ok: true, scope: isAdmin ? 'admin' : 'creator' });
  }

  if (method === 'tools/list') {
    const tools = MCP_TOOLS.filter((t) => (t.scope === 'admin' ? isAdmin : true)).map(
      ({ name, description, inputSchema }) => ({ name, description, inputSchema })
    );
    return jsonRpcResult(c, id, { tools });
  }

  if (method !== 'tools/call') {
    return jsonRpcError(c, id, -32601, `Unknown MCP method "${method}".`);
  }

  const toolName = typeof params.name === 'string' ? params.name : '';
  const args =
    params.arguments && typeof params.arguments === 'object'
      ? (params.arguments as Record<string, unknown>)
      : {};

  const def = MCP_TOOLS.find((t) => t.name === toolName);
  if (!def) {
    return jsonRpcError(c, id, -32602, `Unknown tool "${toolName}".`);
  }
  if (def.scope === 'admin' && !isAdmin) {
    return jsonRpcError(c, id, -32001, `Unauthorized: "${toolName}" requires admin authorization.`);
  }

  try {
    let payload: unknown;

    switch (toolName) {
      case 'platform_game_catalog': {
        const category = typeof args.category === 'string' ? args.category : '';
        const list = category
          ? GAME_CATALOG.filter((g) => g.category === category)
          : GAME_CATALOG;
        payload = {
          total: list.length,
          games: list.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
            subgenre: g.subgenre,
            route: g.route,
            shortDescription: g.shortDescription,
          })),
        };
        break;
      }

      case 'studio_list_games': {
        const qs = new URLSearchParams();
        if (typeof args.kind === 'string') qs.set('kind', args.kind);
        if (typeof args.mechanic === 'string') qs.set('mechanic', args.mechanic);
        if (typeof args.q === 'string') qs.set('q', args.q);
        const res = await invokeStudioSubroute(
          c.env,
          `/games${qs.toString() ? `?${qs.toString()}` : ''}`,
          {}
        );
        if (res.status >= 400) throw new Error(String(res.data.error || 'Failed to list games'));
        payload = res.data;
        break;
      }

      case 'studio_get_game': {
        const slug = typeof args.slug === 'string' ? args.slug.trim().toLowerCase() : '';
        const res = await invokeStudioSubroute(c.env, `/games/${encodeURIComponent(slug)}`, {});
        if (res.status >= 400) throw new Error(String(res.data.error || 'Game not found'));
        payload = res.data;
        break;
      }

      case 'studio_verify_gamespec': {
        const author = typeof args.author === 'string' ? args.author.trim().slice(0, 24) : 'Creator';
        const normalized = validateAndNormalizeGameSpec(args.spec ?? {}, author);
        const verified = verifyAndRepairGameSpec(normalized);
        payload = { passed: verified.passed, checks: verified.checks, spec: verified.spec };
        break;
      }

      case 'studio_save_game': {
        // Strictly clamp non-admin saves to user/community & omit adminToken so system templates cannot be overwritten
        const kind = args.templateKind === 'community' ? 'community' : 'user';
        const res = await invokeStudioSubroute(c.env, '/games', {
          method: 'POST',
          adminToken: null,
          body: {
            spec: args.spec,
            slug: typeof args.slug === 'string' ? args.slug : undefined,
            author: typeof args.author === 'string' ? args.author : undefined,
            templateKind: kind,
            promptSummary: typeof args.promptSummary === 'string' ? args.promptSummary : '',
          },
        });
        if (res.status >= 400) throw new Error(String(res.data.error || 'Could not save game'));
        payload = res.data;
        break;
      }

      case 'studio_remix_game': {
        const slug = typeof args.slug === 'string' ? args.slug.trim().toLowerCase() : '';
        const res = await invokeStudioSubroute(
          c.env,
          `/games/${encodeURIComponent(slug)}/remix`,
          {
            method: 'POST',
            body: { author: typeof args.author === 'string' ? args.author : 'Creator' },
          }
        );
        if (res.status >= 400) throw new Error(String(res.data.error || 'Remix failed'));
        payload = res.data;
        break;
      }

      case 'studio_list_assets': {
        const qs = new URLSearchParams();
        if (typeof args.type === 'string') qs.set('type', args.type);
        if (typeof args.kind === 'string') qs.set('kind', args.kind);
        const res = await invokeStudioSubroute(
          c.env,
          `/assets${qs.toString() ? `?${qs.toString()}` : ''}`,
          {}
        );
        if (res.status >= 400) throw new Error(String(res.data.error || 'Failed to list assets'));
        payload = res.data;
        break;
      }

      case 'studio_save_asset': {
        const rawAsset =
          args.asset && typeof args.asset === 'object'
            ? { ...(args.asset as Record<string, unknown>) }
            : {};
        rawAsset.templateKind = rawAsset.templateKind === 'community' ? 'community' : 'user';
        const res = await invokeStudioSubroute(c.env, '/assets', {
          method: 'POST',
          adminToken: null,
          body: {
            asset: validateAndNormalizeArcadeAsset(rawAsset),
            author: typeof args.author === 'string' ? args.author : undefined,
          },
        });
        if (res.status >= 400) throw new Error(String(res.data.error || 'Could not save asset'));
        payload = res.data;
        break;
      }

      case 'studio_upload_sprite': {
        const res = await invokeStudioSubroute(c.env, '/sprites', {
          method: 'POST',
          body: {
            dataUrl: args.dataUrl,
            width: args.width,
            height: args.height,
            author: args.author,
          },
        });
        if (res.status >= 400) throw new Error(String(res.data.error || 'Sprite upload failed'));
        payload = res.data;
        break;
      }

      case 'studio_suggest_world': {
        const worldId =
          typeof args.worldId === 'string'
            ? (args.worldId as GameSpecEnvironment | 'custom')
            : 'ocean';
        const customWorld =
          typeof args.customWorld === 'string' ? args.customWorld : undefined;
        const mechanic =
          typeof args.mechanic === 'string' ? (args.mechanic as GameSpecMechanic) : undefined;
        const hero = typeof args.hero === 'string' ? args.hero : undefined;
        payload = c.env
          ? await suggestWizardOptionsWithActiveProvider(c.env, {
              worldId,
              customWorld,
              mechanic,
              hero,
            })
          : getDeterministicSuggestions({ worldId, customWorld, mechanic });
        break;
      }

      case 'studio_design_world': {
        const worldPrompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (worldPrompt.length < 3) {
          throw new Error('prompt (min 3 chars) is required.');
        }
        payload = await generateWorldBackdropWithActiveProvider(c.env, {
          prompt: worldPrompt,
          mode:
            args.mode === 'create' || args.mode === 'modify' || args.mode === 'transform'
              ? (args.mode as StudioWorldDirectorMode)
              : undefined,
          driverId: typeof args.driverId === 'string' ? args.driverId : undefined,
          currentWorld: args.currentWorld ? sanitizeStudioWorldSpec(args.currentWorld) : undefined,
          currentBackdrop:
            args.currentBackdrop && typeof args.currentBackdrop === 'object'
              ? (args.currentBackdrop as StudioWorldBackdrop)
              : undefined,
          currentPalette:
            args.currentPalette && typeof args.currentPalette === 'object'
              ? (args.currentPalette as Record<string, string>)
              : undefined,
          recentEdits: Array.isArray(args.recentEdits)
            ? args.recentEdits.filter((x): x is string => typeof x === 'string').slice(0, 6)
            : undefined,
        });
        break;
      }

      case 'studio_list_worlds': {
        const qs = new URLSearchParams();
        if (typeof args.biome === 'string') qs.set('biome', args.biome);
        if (typeof args.kind === 'string') qs.set('kind', args.kind);
        if (typeof args.query === 'string') qs.set('q', args.query);
        const res = await invokeStudioSubroute(
          c.env,
          `/worlds${qs.toString() ? `?${qs.toString()}` : ''}`,
          {}
        );
        if (res.status >= 400) throw new Error(String(res.data.error || 'Failed to list worlds'));
        payload = res.data;
        break;
      }

      case 'studio_save_world': {
        const adminKey = isAdmin ? getConfiguredAdminKey(c.env) : null;
        const res = await invokeStudioSubroute(c.env, '/worlds', {
          method: 'POST',
          adminToken: adminKey,
          body: {
            name: args.name,
            description: args.description,
            slug: args.slug,
            templateKind: args.templateKind === 'community' ? 'community' : 'user',
            author: args.author,
            worldSpec: args.worldSpec,
          },
        });
        if (res.status >= 400) throw new Error(String(res.data.error || 'Could not save world'));
        payload = res.data;
        break;
      }

      case 'studio_apply_world_to_package': {
        const normalized = validateAndNormalizeGamePackageV2(args.pkg ?? {});
        let chosenWorld = args.worldSpec ? sanitizeStudioWorldSpec(args.worldSpec) : undefined;
        let worldAssetSlug: string | undefined;

        if (!chosenWorld && typeof args.worldSlug === 'string' && args.worldSlug.trim()) {
          const slug = args.worldSlug.trim().toLowerCase();
          const res = await invokeStudioSubroute(
            c.env,
            `/worlds/${encodeURIComponent(slug)}`,
            {}
          );
          if (res.status >= 400 || !res.data.world) {
            throw new Error(`World "${slug}" not found.`);
          }
          const worldObj = res.data.world as { slug?: string; worldSpec?: unknown };
          chosenWorld = sanitizeStudioWorldSpec(worldObj.worldSpec);
          worldAssetSlug = worldObj.slug ?? slug;
        }
        if (!chosenWorld) {
          throw new Error('Provide a valid worldSlug or worldSpec.');
        }

        const updated = forkGamePackageV2(normalized.pkg, {
          title: normalized.pkg.spec.title,
          slug: normalized.pkg.slug,
          authorId: normalized.pkg.provenance.authorId,
          authorDisplay: normalized.pkg.provenance.authorDisplay,
          createdWith: 'ai_mcp',
          world: chosenWorld,
          worldAssetSlug,
        });
        const report = certifyGamePackage(updated.pkg);
        payload = {
          valid: updated.errors.length === 0,
          report,
          package: updated.pkg,
        };
        break;
      }

      case 'studio_get_design_system': {
        payload = COSMIC_DESIGN_SYSTEM_TOKENS;
        break;
      }

      case 'studio_list_capabilities': {
        const list = listStudioCapabilities({
          category:
            typeof args.category === 'string'
              ? (args.category.trim() as CapabilityCategory)
              : undefined,
          renderAdapter:
            args.renderAdapter === 'canvas2d' || args.renderAdapter === 'three3d'
              ? (args.renderAdapter as CapabilityRenderAdapter)
              : undefined,
          query: typeof args.query === 'string' ? args.query : undefined,
        });
        payload = {
          total: list.length,
          capabilities: list.map((cap) => ({
            id: cap.id,
            version: cap.version,
            category: cap.category,
            title: cap.title,
            description: cap.description,
            requires: cap.requires,
            conflictsWith: cap.conflictsWith,
            renderAdapters: cap.renderAdapters,
          })),
        };
        break;
      }

      case 'studio_inspect_capability': {
        const capId = typeof args.id === 'string' ? args.id.trim() : '';
        const capability = getStudioCapability(capId);
        if (!capability) {
          throw new Error(`Capability "${capId}" not found.`);
        }
        payload = { capability };
        break;
      }

      case 'studio_compose_game': {
        const title = typeof args.title === 'string' ? args.title : 'Composed Studio Game';
        const capabilities = Array.isArray(args.capabilities)
          ? (args.capabilities as CapabilityBinding[])
          : [];
        const composed = createGamePackageV2({
          title,
          slug: typeof args.slug === 'string' ? args.slug : undefined,
          archetype:
            typeof args.archetype === 'string'
              ? (args.archetype as GameSpecV2['archetype'])
              : undefined,
          orientation:
            typeof args.orientation === 'string'
              ? (args.orientation as GameSpecV2['orientation'])
              : undefined,
          capabilities,
          behaviorRules: Array.isArray(args.behaviorRules) ? args.behaviorRules : [],
          assets:
            args.assets && typeof args.assets === 'object'
              ? (args.assets as Partial<GameSpecV2['assets']>)
              : undefined,
          audio:
            args.audio && typeof args.audio === 'object'
              ? (args.audio as Partial<GameSpecV2['audio']>)
              : undefined,
          progression:
            args.progression && typeof args.progression === 'object'
              ? (args.progression as Partial<GameSpecV2['progression']>)
              : undefined,
          scoring:
            args.scoring && typeof args.scoring === 'object'
              ? (args.scoring as Partial<GameSpecV2['scoring']>)
              : undefined,
          authorDisplay: typeof args.author === 'string' ? args.author : 'Creator',
          createdWith: 'ai_mcp',
        });
        payload = {
          valid: composed.errors.length === 0,
          errors: composed.errors,
          warnings: composed.warnings,
          package: composed.pkg,
        };
        break;
      }

      case 'studio_certify_game': {
        const normalized = validateAndNormalizeGamePackageV2(args.pkg ?? {});
        const assetSizes =
          args.assetByteSizes && typeof args.assetByteSizes === 'object'
            ? (args.assetByteSizes as Record<string, number>)
            : undefined;
        const report = certifyGamePackage(normalized.pkg, { assetByteSizes: assetSizes });
        payload = {
          report,
          package: normalized.pkg,
        };
        break;
      }

      case 'studio_simulate_playtest': {
        const normalized = validateAndNormalizeGamePackageV2(args.pkg ?? {});
        const durationSec = Math.max(
          5,
          Math.min(120, Number(args.durationSec) || 45)
        );
        const skillTier = args.skillTier === 'novice' ? 'novice' : 'skilled';
        const seed =
          typeof args.seed === 'string' && args.seed.trim()
            ? args.seed.trim()
            : `${normalized.pkg.slug}:playtest`;
        const sim = createStudioSimulation(normalized.pkg, { seed });
        const result = sim.runHeadlessBot(durationSec, skillTier);
        payload = { slug: normalized.pkg.slug, skillTier, result };
        break;
      }

      case 'studio_analyze_difficulty': {
        const normalized = validateAndNormalizeGamePackageV2(args.pkg ?? {});
        const baseSeed =
          typeof args.seed === 'string' && args.seed.trim()
            ? args.seed.trim()
            : `${normalized.pkg.slug}:diff`;
        const noviceStage1 = createStudioSimulation(normalized.pkg, {
          seed: `${baseSeed}:n1`,
          stage: 1,
        }).runHeadlessBot(30, 'novice');
        const skilledStage1 = createStudioSimulation(normalized.pkg, {
          seed: `${baseSeed}:s1`,
          stage: 1,
        }).runHeadlessBot(45, 'skilled');
        const skilledStage2 = createStudioSimulation(normalized.pkg, {
          seed: `${baseSeed}:s2`,
          stage: 2,
        }).runHeadlessBot(45, 'skilled');

        const driver = resolveStudioWorldDriver(normalized.pkg);
        const recommendedAdjustments = driver.getDifficultyAdvice(
          skilledStage1,
          noviceStage1
        );
        payload = {
          slug: normalized.pkg.slug,
          noviceStage1,
          skilledStage1,
          skilledStage2,
          recommendedAdjustments,
        };
        break;
      }

      case 'studio_list_sprites': {
        const qs = new URLSearchParams();
        if (typeof args.role === 'string') qs.set('role', args.role);
        if (typeof args.query === 'string') qs.set('q', args.query);
        const res = await invokeStudioSubroute(
          c.env,
          `/factory/sprites${qs.toString() ? `?${qs.toString()}` : ''}`,
          {}
        );
        if (res.status >= 400) {
          payload = {
            total: listStudioSprites().length,
            sprites: listStudioSprites(),
          };
        } else {
          payload = res.data;
        }
        break;
      }

      case 'studio_inspect_sprite': {
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const sprite = getStudioSpriteById(id);
        if (!sprite) {
          throw new Error(`Sprite "${id}" not found.`);
        }
        const underBudget = sprite.byteSize === undefined || sprite.byteSize <= 150 * 1024;
        payload = {
          sprite,
          under150KbBudget: underBudget,
          sheetDimensionsPx: `${sprite.cols * sprite.frameW}x${sprite.rows * sprite.frameH}`,
        };
        break;
      }

      case 'studio_generate_sprite': {
        const adminKey = isAdmin ? getConfiguredAdminKey(c.env) : null;
        const res = await invokeStudioSubroute(c.env, '/ai/sprite', {
          method: 'POST',
          adminToken: adminKey,
          body: {
            prompt: args.prompt,
            style: typeof args.style === 'string' ? args.style : 'cosmic3d',
            frameCount: typeof args.frameCount === 'number' ? args.frameCount : 4,
          },
        });
        if (res.status >= 400) {
          throw new Error(String(res.data.error || 'Sprite generation failed'));
        }
        payload = res.data;
        break;
      }

      case 'studio_save_factory_package': {
        const adminKey = isAdmin ? getConfiguredAdminKey(c.env) : null;
        const res = await invokeStudioSubroute(c.env, '/factory/packages', {
          method: 'POST',
          adminToken: adminKey,
          body: {
            pkg: args.pkg,
            assetByteSizes: args.assetByteSizes,
          },
        });
        if (res.status >= 400) {
          throw new Error(String(res.data.error || 'Factory package save failed'));
        }
        payload = res.data;
        break;
      }

      case 'studio_list_projects': {
        const qs = new URLSearchParams();
        if (typeof args.editability === 'string') qs.set('editability', args.editability);
        if (typeof args.category === 'string') qs.set('category', args.category);
        if (typeof args.renderer === 'string') qs.set('renderer', args.renderer);
        if (typeof args.query === 'string') qs.set('q', args.query);
        const res = await invokeStudioSubroute(
          c.env,
          `/projects${qs.toString() ? `?${qs.toString()}` : ''}`,
          {}
        );
        if (res.status >= 400) {
          throw new Error(String(res.data.error || 'Failed to list projects'));
        }
        payload = res.data;
        break;
      }

      case 'studio_inspect_project': {
        const projectId = typeof args.projectId === 'string' ? args.projectId.trim() : '';
        if (!projectId) throw new Error('projectId is required.');
        const res = await invokeStudioSubroute(
          c.env,
          `/projects/${encodeURIComponent(projectId)}`,
          {}
        );
        if (res.status >= 400) {
          throw new Error(String(res.data.error || `Project "${projectId}" not found.`));
        }
        payload = res.data;
        break;
      }

      case 'studio_search_registry': {
        const reg =
          typeof args.registry === 'string' ? args.registry.trim().toLowerCase() : 'all';
        const q = typeof args.query === 'string' ? args.query.trim() : '';
        if (reg === 'all') {
          payload = { registry: 'all', ...searchStudioRegistries(q) };
        } else {
          const res = await invokeStudioSubroute(
            c.env,
            `/registries/${encodeURIComponent(reg)}${q ? `?q=${encodeURIComponent(q)}` : ''}`,
            {}
          );
          if (res.status >= 400) {
            throw new Error(String(res.data.error || `Invalid registry "${reg}"`));
          }
          payload = res.data;
        }
        break;
      }

      case 'studio_patch_project_slot': {
        const projectId = typeof args.projectId === 'string' ? args.projectId.trim() : '';
        const slotId = typeof args.slotId === 'string' ? args.slotId.trim() : '';
        const registry =
          typeof args.registry === 'string'
            ? (args.registry.trim().toLowerCase() as StudioRegistryKind)
            : ('' as StudioRegistryKind);
        const assetId = typeof args.assetId === 'string' ? args.assetId.trim() : '';
        if (!projectId || !slotId || !registry || !assetId) {
          throw new Error('projectId, slotId, registry, and assetId are required.');
        }

        const inspectRes = await invokeStudioSubroute(
          c.env,
          `/projects/${encodeURIComponent(projectId)}`,
          {}
        );
        if (inspectRes.status >= 400 || !inspectRes.data.project) {
          throw new Error(String(inspectRes.data.error || `Project "${projectId}" not found.`));
        }
        const currentManifest = inspectRes.data.project as StudioProjectManifest;

        let snapshot: unknown;
        let resolvedVersion =
          typeof args.version === 'number' && Number.isFinite(args.version) ? args.version : 1;

        if (registry === 'world') {
          const found = STUDIO_WORLD_REGISTRY.find((w) => w.id === assetId);
          snapshot = found?.worldSpec;
          resolvedVersion = found?.version ?? resolvedVersion;
        } else if (registry === 'entity' || registry === 'material') {
          const found = STUDIO_ENTITY_REGISTRY.find((e) => e.id === assetId);
          snapshot = found;
          resolvedVersion = found?.version ?? resolvedVersion;
        } else if (registry === 'fx') {
          const found = STUDIO_FX_REGISTRY.find((f) => f.id === assetId);
          snapshot = found;
          resolvedVersion = found?.version ?? resolvedVersion;
        } else if (registry === 'ui_theme') {
          const found = STUDIO_UI_REGISTRY.find((u) => u.id === assetId);
          snapshot = found;
          resolvedVersion = found?.version ?? resolvedVersion;
        }

        if (snapshot === undefined) {
          const regRes = await invokeStudioSubroute(
            c.env,
            `/registries/${encodeURIComponent(registry)}?q=${encodeURIComponent(assetId)}`,
            {}
          );
          const cloudList = Array.isArray(regRes.data.cloudVersions)
            ? (regRes.data.cloudVersions as Array<{
                assetId: string;
                version: number;
                payload: unknown;
              }>)
            : [];
          const cloudMatch = cloudList.find(
            (cItem) =>
              cItem.assetId === assetId &&
              (typeof args.version !== 'number' || cItem.version === args.version)
          );
          if (cloudMatch) {
            snapshot = cloudMatch.payload;
            resolvedVersion = cloudMatch.version;
          }
        }

        const author =
          typeof args.author === 'string' && args.author.trim() ? args.author.trim() : 'MCP Creator';
        const patched = patchProjectSlot(
          currentManifest,
          slotId,
          { registry, assetId, version: resolvedVersion },
          snapshot,
          author
        );
        if (!patched.ok) {
          throw new Error(patched.error || 'Could not patch project slot.');
        }

        let cloudResult: Record<string, unknown> | null = null;
        if (args.saveToCloud === true) {
          const saveRes = await invokeStudioSubroute(c.env, '/projects', {
            method: 'POST',
            body: {
              manifest: patched.manifest,
              title: typeof args.title === 'string' ? args.title : patched.manifest.title,
              slug: typeof args.slug === 'string' ? args.slug : undefined,
              author,
              changesSummary: patched.changes.join('; '),
            },
          });
          if (saveRes.status >= 400) {
            throw new Error(String(saveRes.data.error || 'Cloud project save failed.'));
          }
          cloudResult = saveRes.data;
        }

        payload = {
          patched: true,
          savedToCloud: Boolean(cloudResult),
          changes: patched.changes,
          manifest: cloudResult?.project ?? patched.manifest,
          ...(cloudResult
            ? {
                slug: cloudResult.slug,
                revision: cloudResult.revision,
                remixUrl: cloudResult.remixUrl,
              }
            : {}),
        };
        break;
      }

      case 'studio_design_fx': {
        const fxPrompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (fxPrompt.length < 3) throw new Error('prompt (min 3 chars) is required.');
        const baseFxId = typeof args.baseFxId === 'string' ? args.baseFxId.trim() : '';
        const baseFx = baseFxId ? STUDIO_FX_REGISTRY.find((f) => f.id === baseFxId) : undefined;
        payload = designDeterministicFxFromPrompt(fxPrompt, baseFx);
        break;
      }

      case 'studio_design_ui_theme': {
        const uiPrompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (uiPrompt.length < 3) throw new Error('prompt (min 3 chars) is required.');
        const baseUiId = typeof args.baseUiId === 'string' ? args.baseUiId.trim() : '';
        const baseUi = baseUiId ? STUDIO_UI_REGISTRY.find((u) => u.id === baseUiId) : undefined;
        payload = designDeterministicUiThemeFromPrompt(uiPrompt, baseUi);
        break;
      }

      case 'admin_platform_health': {
        const [analytics, pwa] = await Promise.all([
          getAdminAnalytics(c.env?.DB),
          getPwaMetrics(c.env?.DB),
        ]);
        payload = { analytics, pwa };
        break;
      }

      case 'admin_studio_promote_system': {
        const adminKey = getConfiguredAdminKey(c.env);
        const target = args.target === 'asset' ? 'asset' : 'game';
        const route = target === 'asset' ? '/assets' : '/games';
        const body =
          target === 'asset'
            ? {
                asset: {
                  ...(args.payload && typeof args.payload === 'object' ? args.payload : {}),
                  ...(typeof args.slug === 'string' ? { slug: args.slug } : {}),
                  templateKind: 'system',
                },
              }
            : {
                spec: args.payload,
                ...(typeof args.slug === 'string' ? { slug: args.slug } : {}),
                templateKind: 'system',
                author: 'System',
              };
        const res = await invokeStudioSubroute(c.env, route, {
          method: 'POST',
          adminToken: adminKey,
          body,
        });
        if (res.status >= 400) throw new Error(String(res.data.error || 'Promote failed'));
        payload = res.data;
        break;
      }

      case 'admin_ai_config_get': {
        const cfg = await getPublicAiConfig(c.env);
        payload = {
          provider: cfg.provider,
          model: cfg.model,
          baseUrl: cfg.baseUrl,
          apiKeyEnvVar: cfg.apiKeyEnvVar,
          keyConfigured: cfg.keyConfigured,
          allowedHosts: cfg.allowedHosts,
        };
        break;
      }

      case 'studio_list_visual_identities': {
        payload = {
          identities: STUDIO_VISUAL_IDENTITIES,
          recipes: VISUAL_ASSET_RECIPES,
          backends: ASSET_BACKEND_OPTIONS,
        };
        break;
      }

      case 'studio_compile_asset_prompt': {
        const gameId = String(args.gameId ?? '').trim().toLowerCase();
        const identity = getVisualIdentityByGameId(gameId);
        if (!identity) {
          throw new Error(`Unknown visual identity "${gameId}".`);
        }
        const subject = String(args.subject ?? '').trim();
        if (!subject) {
          throw new Error('subject is required.');
        }
        payload = compileVisualAssetPrompt({
          identity,
          recipe: String(args.recipe ?? 'expression_strip') as VisualAssetRecipeKind,
          subject,
          frameCount: typeof args.frameCount === 'number' ? args.frameCount : undefined,
          expressions: Array.isArray(args.expressions)
            ? args.expressions.filter((e): e is string => typeof e === 'string')
            : undefined,
          extraNotes: typeof args.extraNotes === 'string' ? args.extraNotes : undefined,
        });
        break;
      }

      case 'studio_design_journey_stage': {
        const seed = typeof args.seed === 'number' ? Math.abs(Math.floor(args.seed)) : 20261219;
        const batchCount =
          typeof args.count === 'number' && Number.isFinite(args.count)
            ? Math.max(1, Math.min(20, Math.round(args.count)))
            : 1;
        const buildOne = (idx: number) => {
          const itemSeed = seed + idx * 7919;
          if (typeof args.prompt === 'string' && args.prompt.trim().length > 0 && !args.title) {
            const designed = designDeterministicJourneyFromPrompt(args.prompt, itemSeed);
            return {
              ...designed,
              verification: verifyCritterlinkStage(designed.stage),
            };
          }
          const zc =
            typeof args.zoneCount === 'number' && Number.isFinite(args.zoneCount)
              ? Math.max(1, Math.min(12, Math.round(args.zoneCount)))
              : 1;
          const gs = args.gridSize === 5 ? 5 : args.gridSize === 3 ? 3 : 4;
          const act: 1 | 2 | 3 | 4 =
            args.act === 4 ? 4 : args.act === 3 ? 3 : args.act === 2 ? 2 : args.act === 1 ? 1 : zc === 3 ? 4 : zc === 2 ? 3 : 1;
          const trans: CritterlinkTransitionKind = args.transitionKind === 'bridge' ? 'bridge' : 'ferry';
          const axis: CritterlinkJourneyAxis = args.journeyAxis === 'vertical' ? 'vertical' : 'horizontal';
          const baseTitle = String(args.title || 'Woodland Story').slice(0, 42);
          const stage = generateVerifiedCritterlinkStage({
            id: ((itemSeed + idx) % 9000) + 100,
            title: batchCount > 1 ? `${baseTitle} #${idx + 1}`.slice(0, 48) : baseTitle,
            storyIntro: String(args.storyIntro || args.prompt || 'Connect the woodland path to reunite your friends!').slice(0, 140),
            act,
            biomeId: String(args.biomeId || 'sunlit-meadow'),
            journeyAxis: axis,
            travelerId: String(args.travelerId || 'hazel-hen'),
            destinationId: String(args.destinationId || 'chicks-nest'),
            zoneCount: zc,
            gridSize: gs,
            includeBrook: typeof args.includeBrook === 'boolean' ? args.includeBrook : act >= 2,
            waypointCount: typeof args.waypointCount === 'number' ? Math.max(0, Math.min(2, Math.floor(args.waypointCount))) : act >= 2 ? 1 : 0,
            transitionKind: trans,
            seed: itemSeed,
          });
          return {
            stage,
            verification: verifyCritterlinkStage(stage),
          };
        };

        if (batchCount === 1) {
          payload = buildOne(0);
        } else {
          const items = Array.from({ length: batchCount }, (_, i) => buildOne(i));
          payload = {
            count: batchCount,
            stages: items.map((x) => x.stage),
            verifications: items.map((x) => x.verification),
            allValid: items.every((x) => x.verification.valid),
          };
        }
        break;
      }

      case 'studio_verify_journey_stage': {
        payload = verifyCritterlinkStage(args.stage);
        break;
      }

      case 'studio_design_platformer_stage': {
        const seed = typeof args.seed === 'number' ? Math.abs(Math.floor(args.seed)) : 20261221;
        const batchCount =
          typeof args.count === 'number' && Number.isFinite(args.count)
            ? Math.max(1, Math.min(20, Math.round(args.count)))
            : 1;
        const buildOne = (idx: number) => {
          const itemSeed = seed + idx * 4999;
          const baseTitle = String(args.title || 'Woodland Trail').slice(0, 42);
          const scrollAxis =
            args.scrollAxis === 'vertical' || args.scrollAxis === 'mixed' ? args.scrollAxis : 'horizontal';
          const timeOfDay =
            args.timeOfDay === 'dawn' ||
            args.timeOfDay === 'day' ||
            args.timeOfDay === 'golden_hour' ||
            args.timeOfDay === 'twilight' ||
            args.timeOfDay === 'night'
              ? args.timeOfDay
              : undefined;
          const chapter =
            typeof args.chapter === 'number' && args.chapter >= 1 && args.chapter <= 4
              ? (Math.round(args.chapter) as 1 | 2 | 3 | 4)
              : undefined;
          const stage = generateVerifiedWoodlandTrailStage({
            id: ((itemSeed + idx) % 9000) + 100,
            chapter,
            scrollAxis,
            timeOfDay,
            title: batchCount > 1 ? `${baseTitle} #${idx + 1}`.slice(0, 48) : baseTitle,
            storyIntro: String(args.storyIntro || 'Hop across mossy cliffs & wooden riverboats!').slice(0, 140),
            biomeId: String(args.biomeId || (scrollAxis === 'vertical' ? 'ancient-banyan' : 'sunlit-meadow')),
            heroId: String(args.heroId || (scrollAxis === 'vertical' ? 'koko-monkey' : 'hazel-hen')),
            goalCritterId: String(args.goalCritterId || (scrollAxis === 'vertical' ? 'bramble-owl' : 'chicks-nest')),
            segments:
              typeof args.segments === 'number'
                ? Math.max(scrollAxis === 'vertical' ? 11 : 7, Math.min(scrollAxis === 'vertical' ? 18 : 13, Math.round(args.segments)))
                : scrollAxis === 'vertical'
                  ? 13
                  : 8,
            includeFerry: typeof args.includeFerry === 'boolean' ? args.includeFerry : scrollAxis !== 'vertical',
            wideRiver: typeof args.wideRiver === 'boolean' ? args.wideRiver : true,
            includeSprings: typeof args.includeSprings === 'boolean' ? args.includeSprings : true,
            includeMoving: typeof args.includeMoving === 'boolean' ? args.includeMoving : idx % 2 === 1,
            includeCrumble: typeof args.includeCrumble === 'boolean' ? args.includeCrumble : false,
            includeThorns: typeof args.includeThorns === 'boolean' ? args.includeThorns : scrollAxis !== 'vertical',
            includeEnemies: typeof args.includeEnemies === 'boolean' ? args.includeEnemies : true,
            seed: itemSeed,
          });
          return { stage, verification: verifySideScrollerStage(stage) };
        };
        if (batchCount === 1) {
          payload = buildOne(0);
        } else {
          const items = Array.from({ length: batchCount }, (_, i) => buildOne(i));
          payload = {
            count: batchCount,
            stages: items.map((x) => x.stage),
            verifications: items.map((x) => x.verification),
            allValid: items.every((x) => x.verification.valid),
          };
        }
        break;
      }

      case 'studio_verify_platformer_stage': {
        payload = verifySideScrollerStage(args.stage);
        break;
      }

      case 'studio_publish_journey_story': {
        const rawStage = args.stage as Record<string, unknown>;
        const verification = verifyCritterlinkStage(rawStage);
        if (!verification.valid) {
          throw new Error(`Journey stage failed verification: ${verification.errors.join('; ')}`);
        }
        const saved = await saveVerifiedJourneyStory({
          playerId: 'mcp_director',
          authorName: typeof args.authorName === 'string' ? args.authorName : 'AI Director',
          title: typeof rawStage?.title === 'string' ? rawStage.title : 'Woodland Journey',
          payload: rawStage,
          isPublic: typeof args.isPublic === 'boolean' ? args.isPublic : true,
          db: c.env?.DB,
        });
        payload = {
          id: saved.id,
          title: saved.title,
          verified: saved.verified,
          totalPar: saved.verifiedMetric,
          playUrl: `/puzzles/critterlink?story=${encodeURIComponent(saved.id)}`,
        };
        break;
      }

      case 'studio_list_juicekit_templates': {
        const origin = resolveJuiceKitOrigin(c.env?.JUICEKIT_API_ORIGIN);
        const all = await fetchJuiceKitTemplateIndex(origin);
        const tierFilter = typeof args.tier === 'string' ? args.tier.trim().toLowerCase() : '';
        const kindFilter = typeof args.kind === 'string' ? args.kind.trim().toLowerCase() : '';
        const templates = all.filter((t) => {
          if (tierFilter && t.tier !== tierFilter) return false;
          if (kindFilter && t.kind !== kindFilter) return false;
          return true;
        });
        payload = {
          origin,
          version: '0.1.2',
          total: templates.length,
          templates,
        };
        break;
      }

      case 'studio_plan_juicekit_blueprint': {
        const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : '';
        if (prompt.length < 3 || prompt.length > 1500) {
          throw new Error('prompt must be between 3 and 1500 characters.');
        }
        payload = planJuiceKitBlueprintServer({
          prompt,
          title: typeof args.title === 'string' ? args.title : undefined,
          gameId: typeof args.gameId === 'string' ? args.gameId : undefined,
          freeOnly: typeof args.freeOnly === 'boolean' ? args.freeOnly : undefined,
          answers:
            args.answers && typeof args.answers === 'object'
              ? (args.answers as Record<string, string | string[]>)
              : undefined,
          canUsePro: isAdmin,
          origin: c.env?.JUICEKIT_API_ORIGIN,
        });
        break;
      }

      case 'studio_promote_to_catalog': {
        const adminKey = getConfiguredAdminKey(c.env);
        const res = await invokeStudioSubroute(c.env, '/factory/promote', {
          method: 'POST',
          adminToken: adminKey,
          body: {
            pkg: args.pkg,
            assetByteSizes: args.assetByteSizes,
          },
        });
        if (res.status >= 400) {
          throw new Error(String(res.data.error || 'Factory promotion failed'));
        }
        payload = res.data;
        break;
      }

      default:
        return jsonRpcError(c, id, -32601, `Unhandled tool "${toolName}".`);
    }

    return jsonRpcResult(c, id, {
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    });
  } catch (err) {
    return jsonRpcResult(c, id, {
      isError: true,
      content: [
        {
          type: 'text',
          text: err instanceof Error ? err.message : 'Tool execution error',
        },
      ],
    });
  }
});
