import { Hono, type Context } from 'hono';
import {
  COSMIC_DESIGN_SYSTEM_TOKENS,
  GAME_CATALOG,
  getDeterministicSuggestions,
  validateAndNormalizeArcadeAsset,
  validateAndNormalizeGameSpec,
  verifyAndRepairGameSpec,
  type GameSpecEnvironment,
  type GameSpecMechanic,
} from '@crickiq/game-engine';
import { creatorStudioRouter } from './creator-studio';
import { getAdminAnalytics, getPwaMetrics } from './db';
import type { Env } from './db/types';
import { getConfiguredAdminKey, isAdminAuthorized } from './security';
import { getPublicAiConfig, suggestWizardOptionsWithActiveProvider } from './studio-ai';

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
    name: 'studio_get_design_system',
    description: 'Returns the authoritative GAMEPAD.win Cosmic Obsidian & Isometric 3D Luminous Design System tokens, 4-vertical anti-clone rules, and sprite art direction.',
    scope: 'creator',
    inputSchema: {
      type: 'object',
      properties: {},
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

      case 'studio_get_design_system': {
        payload = COSMIC_DESIGN_SYSTEM_TOKENS;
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
