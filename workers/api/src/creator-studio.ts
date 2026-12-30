import { Hono, type Context } from 'hono';
import {
  ASSET_BACKEND_OPTIONS,
  FACTORY_CATALOG_PACKAGES,
  GAME_SPEC_PRESETS,
  STUDIO_ENTITY_REGISTRY,
  STUDIO_FX_REGISTRY,
  STUDIO_PROJECT_CATALOG,
  STUDIO_SPRITE_LIBRARY,
  STUDIO_UI_REGISTRY,
  STUDIO_VISUAL_IDENTITIES,
  STUDIO_WORLD_REGISTRY,
  SYSTEM_ARCADE_ASSETS,
  VISUAL_ASSET_RECIPES,
  certifyGamePackage,
  compileVisualAssetPrompt,
  designDeterministicFxFromPrompt,
  designDeterministicUiThemeFromPrompt,
  forkGamePackageV2,
  generateGameSpecId,
  getActivePassesFromGrants,
  getFactoryPackageBySlug,
  getStudioProjectById,
  getStudioWorldPresetById,
  getVisualIdentityByGameId,
  isValidSlug,
  listStudioProjects,
  listStudioSprites,
  listStudioWorldPresets,
  proposeProjectSlotEditFromPrompt,
  resolveStudioAiDailyLimits,
  sanitizeStudioWorldSpec,
  slugifyName,
  v1WorldPayloadToWorldSpec,
  validateAndNormalizeArcadeAsset,
  validateAndNormalizeGamePackageV2,
  validateAndNormalizeGameSpec,
  verifyAndRepairGameSpec,
  worldSpecToV1WorldPayload,
  type ArcadeAssetRecord,
  type ArcadeGameRecord,
  type GamePackageV2,
  type GameSpecEnvironment,
  type GameSpecMechanic,
  type GameVisualIdentitySpec,
  type PlayerEntitlementGrantDTO,
  type StudioProjectManifest,
  type StudioRegistryKind,
  type StudioSpriteEntry,
  type StudioSpriteRole,
  type StudioWorldBackdrop,
  type StudioWorldDirectorMode,
  type StudioWorldSpec,
  type TemplateKind,
  type VisualAssetRecipeKind,
  type WizardBrief,
  type WorldAssetPayload,
} from '@crickiq/game-engine';
import type { Env } from './db/types';
import {
  getConfiguredAdminKey,
  isAdminAuthorized,
  timingSafeEqual,
} from './security';
import { resolveVerifiedPlayer } from './session-auth';
import { invalidateStudioGamesFeedCache } from './feed';
import {
  fetchJuiceKitComponentIndex,
  fetchJuiceKitTemplateIndex,
  fetchProtectedTemplateManifest,
  planJuiceKitBlueprintServer,
  resolveJuiceKitOrigin,
} from './juicekit';
import {
  generateGameSpecWithActiveProvider,
  generateSpriteSheetImageWithActiveProvider,
  generateWorldBackdropWithActiveProvider,
  getPublicAiConfig,
  suggestWizardOptionsWithActiveProvider,
  testProviderConnection,
  updateAiConfig,
} from './studio-ai';

const MAX_BODY_BYTES = 65536;
const MAX_SPRITE_BINARY_BYTES = 320 * 1024;
const MAX_SPRITE_JSON_BYTES = 480 * 1024;

interface GameRow {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  mechanic: string;
  environment: string;
  template_kind: TemplateKind;
  visibility: 'public' | 'unlisted';
  spec_json: string;
  parent_game_id: string | null;
  play_count: number;
  remix_count: number;
  created_at: number;
  updated_at: number;
}

interface AssetRow {
  id: string;
  slug: string;
  asset_type: 'world' | 'actor' | 'audio' | 'rule';
  name: string;
  description: string;
  author_name: string;
  template_kind: TemplateKind;
  payload_json: string;
  parent_asset_id: string | null;
  usage_count: number;
  created_at: number;
  updated_at: number;
}

interface CloudStudioProjectRecord {
  id: string;
  slug: string;
  baseGameId: string;
  title: string;
  author: string;
  kind: string;
  visibility: StudioVisibility;
  revision: number;
  parentProjectId: string | null;
  manifest: StudioProjectManifest;
  changesSummary: string;
  createdAt: number;
  updatedAt: number;
}

interface CloudStudioRevisionRecord {
  id: string;
  projectId: string;
  revision: number;
  label: string;
  manifest: StudioProjectManifest;
  author: string;
  createdAt: number;
}

interface CloudAssetVersionRecord {
  id: string;
  registry: StudioRegistryKind;
  assetId: string;
  version: number;
  name: string;
  sourceGameId: string;
  author: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

// In-memory store fallback when running tests without D1
const memoryGames = new Map<string, ArcadeGameRecord>();
type StudioVisibility = 'private' | 'friends' | 'unlisted' | 'public';

interface MemoryFactoryMeta {
  visibility: StudioVisibility;
  authorPlayerId: string | null;
  playCount: number;
  remixCount: number;
  createdAt: number;
  updatedAt: number;
}

const memoryFactoryPackages = new Map<string, GamePackageV2>();
const memoryFactoryMeta = new Map<string, MemoryFactoryMeta>();
const memoryAssets = new Map<string, ArcadeAssetRecord>();
const memorySprites = new Map<string, { contentType: string; bytes: Uint8Array }>();
const memoryAiDailyUsage = new Map<string, number>();
const memoryStudioProjects = new Map<string, CloudStudioProjectRecord>();
const memoryStudioProjectRevisions = new Map<string, CloudStudioRevisionRecord[]>();
const memoryStudioAssetVersions = new Map<string, CloudAssetVersionRecord[]>();
let memorySeeded = false;

function ensureMemorySeeded(): void {
  if (memorySeeded) return;
  memorySeeded = true;
  const now = 1740000000000;
  for (const preset of GAME_SPEC_PRESETS) {
    const clean = preset.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    const slug = `system-${clean || preset.id}`;
    memoryGames.set(slug, {
      id: preset.id,
      slug,
      title: preset.title,
      author: 'System',
      mechanic: preset.mechanic,
      environment: preset.visuals.environment,
      templateKind: 'system',
      parentGameId: null,
      visibility: 'public',
      playCount: 0,
      remixCount: 0,
      createdAt: now,
      updatedAt: now,
      spec: preset,
    });
  }
  for (const asset of SYSTEM_ARCADE_ASSETS) {
    memoryAssets.set(asset.slug, { ...asset });
  }
}

export function resetMemoryStudioStore(): void {
  memoryGames.clear();
  memoryFactoryPackages.clear();
  memoryFactoryMeta.clear();
  memoryAssets.clear();
  memorySprites.clear();
  memoryAiDailyUsage.clear();
  memoryStudioProjects.clear();
  memoryStudioProjectRevisions.clear();
  memoryStudioAssetVersions.clear();
  memorySeeded = false;
  ensureMemorySeeded();
}

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function resolveCallerAiIdentity(c: Context<{ Bindings: Env }>): Promise<{
  playerId: string;
  isAdmin: boolean;
  isSignedIn: boolean;
  activePasses: string[];
}> {
  if (isAdminAuthorized(c)) {
    return { playerId: 'admin', isAdmin: true, isSignedIn: true, activePasses: ['vip_all_access'] };
  }

  const verified = await resolveVerifiedPlayer(c);
  if (!verified.ok) {
    return { playerId: 'guest', isAdmin: false, isSignedIn: false, activePasses: [] };
  }

  const isSignedIn = verified.session.auth === 'google';
  let activePasses: string[] = [];
  if (isSignedIn && c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        "SELECT pass_id AS passId, status, expires_at AS expiresAt, revoked_at AS revokedAt FROM player_entitlement_grants WHERE player_id = ? AND status = 'active'"
      )
        .bind(verified.session.playerId)
        .all<Pick<PlayerEntitlementGrantDTO, 'passId' | 'status' | 'expiresAt' | 'revokedAt'>>();
      activePasses = getActivePassesFromGrants(results);
    } catch {
      activePasses = [];
    }
  }
  return {
    playerId: verified.session.playerId,
    isAdmin: false,
    isSignedIn,
    activePasses,
  };
}

async function readDailyAiUsageCount(
  c: Context<{ Bindings: Env }>,
  playerId: string,
  utcDate: string,
  kind: 'sprite' | 'draft'
): Promise<number> {
  if (playerId === 'admin') return 0;
  if (c.env?.DB) {
    try {
      const row = await c.env.DB.prepare(
        'SELECT used_count FROM studio_ai_daily_usage WHERE player_id = ? AND utc_date = ? AND kind = ?'
      )
        .bind(playerId, utcDate, kind)
        .first<{ used_count: number }>();
      return Number(row?.used_count) || 0;
    } catch {
      // Fallback if 0031 migration is not yet applied
    }
  }
  return memoryAiDailyUsage.get(`${playerId}:${utcDate}:${kind}`) ?? 0;
}

async function incrementDailyAiUsage(
  c: Context<{ Bindings: Env }>,
  playerId: string,
  utcDate: string,
  kind: 'sprite' | 'draft'
): Promise<number> {
  if (playerId === 'admin') return 0;
  const now = Date.now();
  if (c.env?.DB) {
    try {
      await c.env.DB.prepare(
        `INSERT INTO studio_ai_daily_usage (player_id, utc_date, kind, used_count, updated_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(player_id, utc_date, kind) DO UPDATE SET
           used_count = studio_ai_daily_usage.used_count + 1,
           updated_at = excluded.updated_at`
      )
        .bind(playerId, utcDate, kind, now)
        .run();
      return readDailyAiUsageCount(c, playerId, utcDate, kind);
    } catch {
      // Fallback
    }
  }
  const key = `${playerId}:${utcDate}:${kind}`;
  const next = (memoryAiDailyUsage.get(key) ?? 0) + 1;
  memoryAiDailyUsage.set(key, next);
  return next;
}

async function getFullAiQuotaSnapshot(c: Context<{ Bindings: Env }>) {
  const identity = await resolveCallerAiIdentity(c);
  const utcDate = getTodayUtcDate();
  const limits = resolveStudioAiDailyLimits({
    isSignedIn: identity.isSignedIn,
    activePasses: identity.activePasses,
    isAdmin: identity.isAdmin,
  });
  const [spriteUsed, draftUsed] = await Promise.all([
    readDailyAiUsageCount(c, identity.playerId, utcDate, 'sprite'),
    readDailyAiUsageCount(c, identity.playerId, utcDate, 'draft'),
  ]);
  return {
    tier: limits.tier,
    utcDate,
    requiresSignIn: !identity.isSignedIn,
    hasCreatorPass: limits.tier === 'creator_pass' || limits.tier === 'admin',
    creatorPassPriceCoins: 400,
    sprites: {
      used: spriteUsed,
      limit: limits.spritesPerDay,
      remaining: Math.max(0, limits.spritesPerDay - spriteUsed),
    },
    drafts: {
      used: draftUsed,
      limit: limits.draftsPerDay,
      remaining: Math.max(0, limits.draftsPerDay - draftUsed),
    },
  };
}

async function readJsonBody(c: Context, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const text = await c.req.text();
  if (text.length > maxBytes) {
    throw new Error(`Payload exceeds ${Math.round(maxBytes / 1024)} KB limit.`);
  }
  const parsed = text ? JSON.parse(text) : {};
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Expected JSON object body.');
  }
  return parsed as Record<string, unknown>;
}

function mapGameRow(row: GameRow): ArcadeGameRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    author: row.author_name,
    mechanic: row.mechanic as ArcadeGameRecord['mechanic'],
    environment: row.environment as ArcadeGameRecord['environment'],
    templateKind: row.template_kind,
    parentGameId: row.parent_game_id,
    visibility: row.visibility,
    playCount: Number(row.play_count) || 0,
    remixCount: Number(row.remix_count) || 0,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    spec: validateAndNormalizeGameSpec(JSON.parse(row.spec_json)),
  };
}

function mapAssetRow(row: AssetRow): ArcadeAssetRecord {
  return validateAndNormalizeArcadeAsset({
    id: row.id,
    slug: row.slug,
    assetType: row.asset_type,
    name: row.name,
    description: row.description,
    author: row.author_name,
    templateKind: row.template_kind,
    parentAssetId: row.parent_asset_id,
    usageCount: Number(row.usage_count) || 0,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    payload: JSON.parse(row.payload_json),
  });
}

function kindOrder(k: TemplateKind): number {
  return k === 'system' ? 0 : k === 'community' ? 1 : 2;
}

export const creatorStudioRouter = new Hono<{ Bindings: Env }>();

// ==================== Visual Identity & Prompt Recipe Endpoints ====================
creatorStudioRouter.get('/visual-identities', (c) => {
  return c.json({
    identities: STUDIO_VISUAL_IDENTITIES,
    recipes: VISUAL_ASSET_RECIPES,
    backends: ASSET_BACKEND_OPTIONS,
  });
});

creatorStudioRouter.post('/visual-identities/compile-prompt', async (c) => {
  try {
    const body = await readJsonBody(c);
    const gameId = typeof body.gameId === 'string' ? body.gameId.trim().toLowerCase() : '';
    const recipeRaw = typeof body.recipe === 'string' ? body.recipe.trim() : 'expression_strip';
    const validRecipes = VISUAL_ASSET_RECIPES.map((r) => r.kind);
    const recipe: VisualAssetRecipeKind = validRecipes.includes(recipeRaw as VisualAssetRecipeKind)
      ? (recipeRaw as VisualAssetRecipeKind)
      : 'expression_strip';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    if (!subject) {
      return c.json({ error: 'subject is required' }, 400);
    }

    const customIdentity =
      body.identity && typeof body.identity === 'object'
        ? (body.identity as GameVisualIdentitySpec)
        : null;
    const identity =
      (gameId ? getVisualIdentityByGameId(gameId) : undefined) ??
      (customIdentity && customIdentity.title && customIdentity.palette ? customIdentity : undefined);

    if (!identity) {
      return c.json({ error: `Unknown visual identity gameId "${gameId}"` }, 404);
    }

    const compiled = compileVisualAssetPrompt({
      identity,
      recipe,
      subject,
      frameCount: typeof body.frameCount === 'number' ? body.frameCount : undefined,
      expressions: Array.isArray(body.expressions)
        ? body.expressions.filter((e): e is string => typeof e === 'string')
        : undefined,
      chromaKeyBg: typeof body.chromaKeyBg === 'boolean' ? body.chromaKeyBg : undefined,
      extraNotes: typeof body.extraNotes === 'string' ? body.extraNotes : undefined,
    });
    return c.json(compiled);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Prompt compilation failed.';
    return c.json({ error: message }, 400);
  }
});

// ==================== AI Builder Endpoints ====================
creatorStudioRouter.get('/ai/config', async (c) => {
  const cfg = await getPublicAiConfig(c.env);
  return c.json({
    provider: cfg.provider,
    model: cfg.model,
    keyConfigured: cfg.keyConfigured,
    apiKeyEnvVar: cfg.apiKeyEnvVar,
  });
});

creatorStudioRouter.get('/ai/quota', async (c) => {
  return c.json(await getFullAiQuotaSnapshot(c));
});

creatorStudioRouter.post('/ai/suggest', async (c) => {
  try {
    const body = await readJsonBody(c);
    const worldId =
      typeof body.worldId === 'string'
        ? (body.worldId as GameSpecEnvironment | 'custom')
        : 'ocean';
    const customWorld =
      typeof body.customWorld === 'string' ? body.customWorld.trim().slice(0, 120) : undefined;
    const mechanic =
      typeof body.mechanic === 'string' ? (body.mechanic as GameSpecMechanic) : undefined;
    const hero = typeof body.hero === 'string' ? body.hero.trim().slice(0, 60) : undefined;

    const suggestions = await suggestWizardOptionsWithActiveProvider(c.env, {
      worldId,
      customWorld,
      mechanic,
      hero,
    });
    return c.json(suggestions);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Suggestion generation failed.';
    return c.json({ error: message }, 502);
  }
});

creatorStudioRouter.post('/ai/generate', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const wizardBrief =
      body.wizardBrief && typeof body.wizardBrief === 'object'
        ? (body.wizardBrief as WizardBrief)
        : null;
    const author = typeof body.author === 'string' ? body.author.trim().slice(0, 24) : 'Player';
    const currentSpec =
      body.currentSpec && typeof body.currentSpec === 'object'
        ? validateAndNormalizeGameSpec(body.currentSpec, author)
        : null;

    if (!wizardBrief && (prompt.length < 3 || prompt.length > 800)) {
      return c.json({ error: 'Prompt must be between 3 and 800 characters.' }, 400);
    }

    const aiCfg = await getPublicAiConfig(c.env);
    const identity = await resolveCallerAiIdentity(c);
    const utcDate = getTodayUtcDate();
    const limits = resolveStudioAiDailyLimits({
      isSignedIn: identity.isSignedIn,
      activePasses: identity.activePasses,
      isAdmin: identity.isAdmin,
    });
    if (aiCfg.keyConfigured) {
      const used = await readDailyAiUsageCount(c, identity.playerId, utcDate, 'draft');
      if (used >= limits.draftsPerDay) {
        return c.json(
          {
            error: identity.isSignedIn
              ? `Daily AI draft limit (${limits.draftsPerDay}/day) reached. Upgrade to Creator Pass for 30 AI drafts/day.`
              : 'Sign in with Google for more AI game drafts.',
            requiresSignIn: !identity.isSignedIn,
            requiresUpgrade: identity.isSignedIn && limits.tier === 'free',
          },
          identity.isSignedIn ? 429 : 401
        );
      }
    }

    const result = await generateGameSpecWithActiveProvider(c.env, {
      prompt,
      wizardBrief,
      author,
      currentSpec,
    });
    if (aiCfg.keyConfigured) {
      await incrementDailyAiUsage(c, identity.playerId, utcDate, 'draft');
    }
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI generation failed.';
    const status = message.includes('not configured') ? 503 : 502;
    return c.json({ error: message }, status);
  }
});

creatorStudioRouter.post('/ai/world', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 500) {
      return c.json({ error: 'World prompt must be between 3 and 500 characters.' }, 400);
    }

    const aiCfg = await getPublicAiConfig(c.env);
    const identity = await resolveCallerAiIdentity(c);
    const utcDate = getTodayUtcDate();
    const limits = resolveStudioAiDailyLimits({
      isSignedIn: identity.isSignedIn,
      activePasses: identity.activePasses,
      isAdmin: identity.isAdmin,
    });

    if (aiCfg.keyConfigured) {
      const used = await readDailyAiUsageCount(c, identity.playerId, utcDate, 'draft');
      if (used >= limits.draftsPerDay) {
        return c.json(
          {
            error: identity.isSignedIn
              ? `Daily AI world/draft limit (${limits.draftsPerDay}/day) reached. Upgrade to Creator Pass for 30/day.`
              : 'Sign in with Google for more AI world generations.',
            requiresSignIn: !identity.isSignedIn,
            requiresUpgrade: identity.isSignedIn && limits.tier === 'free',
          },
          identity.isSignedIn ? 429 : 401
        );
      }
    }

    const result = await generateWorldBackdropWithActiveProvider(c.env, {
      prompt,
      mode:
        body.mode === 'create' || body.mode === 'modify' || body.mode === 'transform'
          ? (body.mode as StudioWorldDirectorMode)
          : undefined,
      driverId: typeof body.driverId === 'string' ? body.driverId : undefined,
      currentWorld: body.currentWorld ? sanitizeStudioWorldSpec(body.currentWorld) : undefined,
      currentBackdrop:
        body.currentBackdrop && typeof body.currentBackdrop === 'object'
          ? (body.currentBackdrop as StudioWorldBackdrop)
          : undefined,
      currentPalette:
        body.currentPalette && typeof body.currentPalette === 'object'
          ? (body.currentPalette as Record<string, string>)
          : undefined,
      recentEdits: Array.isArray(body.recentEdits)
        ? body.recentEdits.filter((x): x is string => typeof x === 'string').slice(0, 6)
        : undefined,
    });
    if (aiCfg.keyConfigured && result.source === 'ai') {
      await incrementDailyAiUsage(c, identity.playerId, utcDate, 'draft');
    }
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'World synthesis failed.';
    return c.json({ error: message }, 400);
  }
});

// ==================== Studio Admin AI Auth & Config ====================
creatorStudioRouter.get('/admin/auth/status', (c) => {
  return c.json({
    mode: 'env',
    authenticated: isAdminAuthorized(c),
  });
});

creatorStudioRouter.post('/admin/auth/login', async (c) => {
  try {
    const body = await readJsonBody(c);
    const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    const configured = getConfiguredAdminKey(c.env);
    if (!configured || !passcode || !timingSafeEqual(passcode, configured)) {
      return c.json({ error: 'Invalid admin passcode.' }, 401);
    }
    return c.json({ token: configured });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Invalid request.' }, 400);
  }
});

creatorStudioRouter.post('/admin/auth/logout', (c) => {
  return c.json({ ok: true });
});

creatorStudioRouter.get('/admin/ai-config', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Admin sign-in required.' }, 401);
  }
  return c.json(await getPublicAiConfig(c.env));
});

creatorStudioRouter.post('/admin/ai-config', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Admin sign-in required.' }, 401);
  }
  try {
    const body = await readJsonBody(c);
    await updateAiConfig(c.env, {
      provider: body.provider,
      model: body.model,
      baseUrl: body.baseUrl,
      apiKeyEnvVar: body.apiKeyEnvVar,
    });
    return c.json(await getPublicAiConfig(c.env));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid provider settings.';
    return c.json({ error: message }, 400);
  }
});

creatorStudioRouter.post('/admin/ai-config/test', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Admin sign-in required.' }, 401);
  }
  try {
    const body = await readJsonBody(c);
    const result = await testProviderConnection(c.env, body);
    return c.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Connection test failed.';
    return c.json({ error: message }, 502);
  }
});

// ==================== /api/studio/games ====================
creatorStudioRouter.get('/games', async (c) => {
  const kind = c.req.query('kind') ?? 'all';
  const mechanic = c.req.query('mechanic') ?? '';
  const q = (c.req.query('q') ?? '').trim().toLowerCase();

  if (c.env?.DB) {
    try {
      const where: string[] = ["visibility = 'public'", 'schema_version <= 2'];
      const binds: unknown[] = [];

      if (kind === 'system' || kind === 'community' || kind === 'user') {
        where.push('template_kind = ?');
        binds.push(kind);
      }
      if (mechanic && /^[a-z_]{3,24}$/.test(mechanic)) {
        where.push('mechanic = ?');
        binds.push(mechanic);
      }
      if (q) {
        where.push('(LOWER(title) LIKE ? OR LOWER(author_name) LIKE ?)');
        binds.push(`%${q}%`, `%${q}%`);
      }

      const sql = `SELECT * FROM arcade_games WHERE ${where.join(' AND ')} ORDER BY CASE template_kind WHEN 'system' THEN 0 WHEN 'community' THEN 1 ELSE 2 END, updated_at DESC LIMIT 80`;
      const { results } = await c.env.DB.prepare(sql).bind(...binds).all<GameRow>();
      return c.json({ games: results.map(mapGameRow) });
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : 'Failed to list games.' }, 500);
    }
  }

  ensureMemorySeeded();
  let list = Array.from(memoryGames.values()).filter((g) => g.visibility === 'public');
  if (kind === 'system' || kind === 'community' || kind === 'user') {
    list = list.filter((g) => g.templateKind === kind);
  }
  if (mechanic && /^[a-z_]{3,24}$/.test(mechanic)) {
    list = list.filter((g) => g.mechanic === mechanic);
  }
  if (q) {
    list = list.filter(
      (g) => g.title.toLowerCase().includes(q) || g.author.toLowerCase().includes(q)
    );
  }
  list.sort((a, b) => kindOrder(a.templateKind) - kindOrder(b.templateKind) || b.updatedAt - a.updatedAt);
  return c.json({ games: list.slice(0, 80) });
});

creatorStudioRouter.post('/games', async (c) => {
  try {
    const body = await readJsonBody(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';
    const requestedKind = body.templateKind;
    let templateKind: TemplateKind = requestedKind === 'community' ? 'community' : 'user';
    const isAdmin = isAdminAuthorized(c);

    if (requestedKind === 'system') {
      if (!isAdmin) {
        return c.json({ error: 'Admin authorization required for system templates.' }, 403);
      }
      templateKind = 'system';
    }

    const rawSpec = body.spec ?? body;
    const normalized = validateAndNormalizeGameSpec(rawSpec, author);
    const verified = verifyAndRepairGameSpec(normalized);
    const now = Date.now();
    const rawSlug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    const slug = isValidSlug(rawSlug) ? rawSlug : slugifyName(verified.spec.title, 'game');
    const visibility: 'public' | 'unlisted' = body.visibility === 'unlisted' ? 'unlisted' : 'public';
    const id = verified.spec.id || generateGameSpecId();
    const finalSpec = { ...verified.spec, id };
    const specJson = JSON.stringify(finalSpec);

    if (c.env?.DB) {
      const existing = await c.env.DB.prepare('SELECT id, template_kind FROM arcade_games WHERE slug = ?')
        .bind(slug)
        .first<{ id: string; template_kind: TemplateKind }>();

      if (existing && existing.template_kind === 'system' && !isAdmin) {
        return c.json({ error: 'System templates cannot be overwritten without admin access.' }, 403);
      }

      const targetId = existing ? existing.id : id;
      if (existing) {
        await c.env.DB.prepare(
          `UPDATE arcade_games
           SET title = ?, author_name = ?, mechanic = ?, environment = ?, template_kind = ?, visibility = ?, spec_json = ?, updated_at = ?
           WHERE id = ?`
        )
          .bind(
            finalSpec.title,
            author,
            finalSpec.mechanic,
            finalSpec.visuals.environment,
            templateKind,
            visibility,
            specJson,
            now,
            targetId
          )
          .run();
      } else {
        await c.env.DB.prepare(
          `INSERT INTO arcade_games
           (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 2, ?, NULL, 0, 0, ?, ?)`
        )
          .bind(
            targetId,
            slug,
            finalSpec.title,
            author,
            finalSpec.mechanic,
            finalSpec.visuals.environment,
            templateKind,
            visibility,
            specJson,
            now,
            now
          )
          .run();
      }

      const verRow = await c.env.DB.prepare(
        'SELECT COALESCE(MAX(version_num), 0) AS max_ver FROM arcade_game_versions WHERE game_id = ?'
      )
        .bind(targetId)
        .first<{ max_ver: number }>();
      const nextVer = (Number(verRow?.max_ver) || 0) + 1;
      const summary =
        typeof body.promptSummary === 'string' ? body.promptSummary.trim().slice(0, 120) : '';

      await c.env.DB.prepare(
        `INSERT INTO arcade_game_versions (id, game_id, version_num, spec_json, prompt_summary, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
        .bind(`${targetId}_v${nextVer}`, targetId, nextVer, specJson, summary, now)
        .run();

      const saved = await c.env.DB.prepare('SELECT * FROM arcade_games WHERE id = ?')
        .bind(targetId)
        .first<GameRow>();

      return c.json(
        {
          game: saved ? mapGameRow(saved) : null,
          verifiedChecks: verified.checks,
        },
        existing ? 200 : 201
      );
    }

    ensureMemorySeeded();
    const existing = memoryGames.get(slug);
    if (existing && existing.templateKind === 'system' && !isAdmin) {
      return c.json({ error: 'System templates cannot be overwritten without admin access.' }, 403);
    }
    const saved: ArcadeGameRecord = {
      id: existing ? existing.id : id,
      slug,
      title: finalSpec.title,
      author,
      mechanic: finalSpec.mechanic,
      environment: finalSpec.visuals.environment,
      templateKind,
      parentGameId: existing?.parentGameId ?? null,
      visibility,
      playCount: existing?.playCount ?? 0,
      remixCount: existing?.remixCount ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      spec: finalSpec,
    };
    memoryGames.set(slug, saved);
    return c.json({ game: saved, verifiedChecks: verified.checks }, existing ? 200 : 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Could not save game.' }, 400);
  }
});

creatorStudioRouter.get('/games/:slug', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid game slug.' }, 400);
  }
  if (c.env?.DB) {
    const row = await c.env.DB.prepare('SELECT * FROM arcade_games WHERE slug = ?')
      .bind(slug)
      .first<GameRow>();
    if (!row) return c.json({ error: 'Game not found.' }, 404);
    return c.json({ game: mapGameRow(row) });
  }
  ensureMemorySeeded();
  const game = memoryGames.get(slug);
  if (!game) return c.json({ error: 'Game not found.' }, 404);
  return c.json({ game });
});

creatorStudioRouter.post('/games/:slug/play', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid game slug.' }, 400);
  }
  if (c.env?.DB) {
    await c.env.DB.prepare('UPDATE arcade_games SET play_count = play_count + 1 WHERE slug = ?')
      .bind(slug)
      .run();
    return c.json({ ok: true });
  }
  ensureMemorySeeded();
  const game = memoryGames.get(slug);
  if (game) game.playCount += 1;
  return c.json({ ok: true });
});

creatorStudioRouter.post('/games/:slug/remix', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid game slug.' }, 400);
  }
  try {
    const body = await readJsonBody(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';

    if (c.env?.DB) {
      const parent = await c.env.DB.prepare('SELECT * FROM arcade_games WHERE slug = ?')
        .bind(slug)
        .first<GameRow>();
      if (!parent) return c.json({ error: 'Source game not found.' }, 404);

      const parentSpec = validateAndNormalizeGameSpec(JSON.parse(parent.spec_json));
      const newId = generateGameSpecId();
      const remixTitle = `${parentSpec.title} Remix`.slice(0, 32);
      const newSlug = slugifyName(remixTitle, 'remix');
      const remixSpec = validateAndNormalizeGameSpec(
        { ...parentSpec, id: newId, title: remixTitle, author, createdAt: Date.now() },
        author
      );
      const now = Date.now();

      await c.env.DB.prepare(
        `INSERT INTO arcade_games
         (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'user', 'public', 2, ?, ?, 0, 0, ?, ?)`
      )
        .bind(
          newId,
          newSlug,
          remixSpec.title,
          author,
          remixSpec.mechanic,
          remixSpec.visuals.environment,
          JSON.stringify(remixSpec),
          parent.id,
          now,
          now
        )
        .run();

      await c.env.DB.prepare('UPDATE arcade_games SET remix_count = remix_count + 1 WHERE id = ?')
        .bind(parent.id)
        .run();

      const created = await c.env.DB.prepare('SELECT * FROM arcade_games WHERE id = ?')
        .bind(newId)
        .first<GameRow>();
      return c.json({ game: created ? mapGameRow(created) : null }, 201);
    }

    ensureMemorySeeded();
    const parent = memoryGames.get(slug);
    if (!parent) return c.json({ error: 'Source game not found.' }, 404);
    const newId = generateGameSpecId();
    const remixTitle = `${parent.spec.title} Remix`.slice(0, 32);
    const newSlug = slugifyName(remixTitle, 'remix');
    const remixSpec = validateAndNormalizeGameSpec(
      { ...parent.spec, id: newId, title: remixTitle, author, createdAt: Date.now() },
      author
    );
    const now = Date.now();
    const created: ArcadeGameRecord = {
      id: newId,
      slug: newSlug,
      title: remixSpec.title,
      author,
      mechanic: remixSpec.mechanic,
      environment: remixSpec.visuals.environment,
      templateKind: 'user',
      parentGameId: parent.id,
      visibility: 'public',
      playCount: 0,
      remixCount: 0,
      createdAt: now,
      updatedAt: now,
      spec: remixSpec,
    };
    parent.remixCount += 1;
    memoryGames.set(newSlug, created);
    return c.json({ game: created }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Remix failed.' }, 400);
  }
});

creatorStudioRouter.delete('/games/:slug', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid game slug.' }, 400);
  }
  const isAdmin = isAdminAuthorized(c);

  if (c.env?.DB) {
    const row = await c.env.DB.prepare('SELECT id, template_kind FROM arcade_games WHERE slug = ?')
      .bind(slug)
      .first<{ id: string; template_kind: TemplateKind }>();
    if (!row) return c.json({ error: 'Game not found.' }, 404);
    if (row.template_kind === 'system' && !isAdmin) {
      return c.json({ error: 'Admin authorization required to delete system templates.' }, 403);
    }
    await c.env.DB.prepare('DELETE FROM arcade_games WHERE id = ?').bind(row.id).run();
    return c.json({ ok: true });
  }

  ensureMemorySeeded();
  const game = memoryGames.get(slug);
  if (!game) return c.json({ error: 'Game not found.' }, 404);
  if (game.templateKind === 'system' && !isAdmin) {
    return c.json({ error: 'Admin authorization required to delete system templates.' }, 403);
  }
  memoryGames.delete(slug);
  return c.json({ ok: true });
});

// ==================== /api/studio/assets ====================
creatorStudioRouter.get('/assets', async (c) => {
  const type = c.req.query('type') ?? 'all';
  const kind = c.req.query('kind') ?? 'all';

  if (c.env?.DB) {
    const where: string[] = ['1 = 1'];
    const binds: unknown[] = [];
    if (type === 'world' || type === 'actor' || type === 'audio' || type === 'rule') {
      where.push('asset_type = ?');
      binds.push(type);
    }
    if (kind === 'system' || kind === 'community' || kind === 'user') {
      where.push('template_kind = ?');
      binds.push(kind);
    }
    const sql = `SELECT * FROM arcade_assets WHERE ${where.join(' AND ')} ORDER BY CASE template_kind WHEN 'system' THEN 0 WHEN 'community' THEN 1 ELSE 2 END, updated_at DESC LIMIT 100`;
    const { results } = await c.env.DB.prepare(sql).bind(...binds).all<AssetRow>();
    return c.json({ assets: results.map(mapAssetRow) });
  }

  ensureMemorySeeded();
  let list = Array.from(memoryAssets.values());
  if (type === 'world' || type === 'actor' || type === 'audio' || type === 'rule') {
    list = list.filter((a) => a.assetType === type);
  }
  if (kind === 'system' || kind === 'community' || kind === 'user') {
    list = list.filter((a) => a.templateKind === kind);
  }
  list.sort((a, b) => kindOrder(a.templateKind) - kindOrder(b.templateKind) || b.updatedAt - a.updatedAt);
  return c.json({ assets: list.slice(0, 100) });
});

creatorStudioRouter.post('/assets', async (c) => {
  try {
    const body = await readJsonBody(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';
    const asset = validateAndNormalizeArcadeAsset(body.asset ?? body, author);
    const isAdmin = isAdminAuthorized(c);
    if (asset.templateKind === 'system' && !isAdmin) {
      return c.json({ error: 'Admin authorization required for system assets.' }, 403);
    }

    if (c.env?.DB) {
      const existingAsset = await c.env.DB.prepare(
        'SELECT id, template_kind FROM arcade_assets WHERE slug = ?'
      )
        .bind(asset.slug)
        .first<{ id: string; template_kind: TemplateKind }>();
      if (existingAsset && existingAsset.template_kind === 'system' && !isAdmin) {
        return c.json({ error: 'System assets cannot be overwritten without admin access.' }, 403);
      }

      const now = Date.now();
      await c.env.DB.prepare(
        `INSERT INTO arcade_assets
         (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      )
        .bind(
          asset.id,
          asset.slug,
          asset.assetType,
          asset.name,
          asset.description,
          asset.author,
          asset.templateKind,
          JSON.stringify(asset.payload),
          asset.parentAssetId ?? null,
          now,
          now
        )
        .run();

      const saved = await c.env.DB.prepare('SELECT * FROM arcade_assets WHERE slug = ?')
        .bind(asset.slug)
        .first<AssetRow>();
      return c.json({ asset: saved ? mapAssetRow(saved) : asset }, 201);
    }

    ensureMemorySeeded();
    const existing = memoryAssets.get(asset.slug);
    if (existing && existing.templateKind === 'system' && !isAdmin) {
      return c.json({ error: 'System assets cannot be overwritten without admin access.' }, 403);
    }
    const now = Date.now();
    const saved: ArcadeAssetRecord = {
      ...asset,
      id: existing ? existing.id : asset.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    memoryAssets.set(saved.slug, saved);
    return c.json({ asset: saved }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Could not save asset.' }, 400);
  }
});

creatorStudioRouter.post('/assets/:slug/remix', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid asset slug.' }, 400);
  }
  try {
    const body = await readJsonBody(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';

    if (c.env?.DB) {
      const parent = await c.env.DB.prepare('SELECT * FROM arcade_assets WHERE slug = ?')
        .bind(slug)
        .first<AssetRow>();
      if (!parent) return c.json({ error: 'Asset not found.' }, 404);

      const forked = validateAndNormalizeArcadeAsset(
        {
          assetType: parent.asset_type,
          name: `${parent.name} Remix`,
          description: parent.description,
          author,
          templateKind: 'user',
          parentAssetId: parent.id,
          payload: JSON.parse(parent.payload_json),
        },
        author
      );
      const now = Date.now();
      await c.env.DB.prepare(
        `INSERT INTO arcade_assets
         (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'user', ?, ?, 0, ?, ?)`
      )
        .bind(
          forked.id,
          forked.slug,
          forked.assetType,
          forked.name,
          forked.description,
          forked.author,
          JSON.stringify(forked.payload),
          parent.id,
          now,
          now
        )
        .run();

      await c.env.DB.prepare('UPDATE arcade_assets SET usage_count = usage_count + 1 WHERE id = ?')
        .bind(parent.id)
        .run();
      return c.json({ asset: forked }, 201);
    }

    ensureMemorySeeded();
    const parent = memoryAssets.get(slug);
    if (!parent) return c.json({ error: 'Asset not found.' }, 404);
    const forked = validateAndNormalizeArcadeAsset(
      {
        assetType: parent.assetType,
        name: `${parent.name} Remix`,
        description: parent.description,
        author,
        templateKind: 'user',
        parentAssetId: parent.id,
        payload: parent.payload,
      },
      author
    );
    parent.usageCount += 1;
    memoryAssets.set(forked.slug, forked);
    return c.json({ asset: forked }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Asset remix failed.' }, 400);
  }
});

creatorStudioRouter.delete('/assets/:slug', async (c) => {
  const slug = c.req.param('slug').toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid asset slug.' }, 400);
  }
  const isAdmin = isAdminAuthorized(c);

  if (c.env?.DB) {
    const row = await c.env.DB.prepare('SELECT id, template_kind FROM arcade_assets WHERE slug = ?')
      .bind(slug)
      .first<{ id: string; template_kind: TemplateKind }>();
    if (!row) return c.json({ error: 'Asset not found.' }, 404);
    if (row.template_kind === 'system' && !isAdmin) {
      return c.json({ error: 'Admin authorization required to delete system assets.' }, 403);
    }
    await c.env.DB.prepare('DELETE FROM arcade_assets WHERE id = ?').bind(row.id).run();
    return c.json({ ok: true });
  }

  ensureMemorySeeded();
  const asset = memoryAssets.get(slug);
  if (!asset) return c.json({ error: 'Asset not found.' }, 404);
  if (asset.templateKind === 'system' && !isAdmin) {
    return c.json({ error: 'Admin authorization required to delete system assets.' }, 403);
  }
  memoryAssets.delete(slug);
  return c.json({ ok: true });
});

// ==================== /api/studio/ai/sprite & /api/studio/sprites ====================
function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function encodeBytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin);
}

creatorStudioRouter.post('/ai/sprite', async (c) => {
  try {
    const body = await readJsonBody(c, 1_800_000);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 300) {
      return c.json({ error: 'Sprite prompt must be between 3 and 300 characters.' }, 400);
    }
    const style = typeof body.style === 'string' ? body.style : 'pixel';
    const frameCount =
      typeof body.frameCount === 'number' && Number.isFinite(body.frameCount)
        ? body.frameCount
        : 4;
    const referenceImageDataUrl =
      typeof body.referenceImageDataUrl === 'string' ? body.referenceImageDataUrl : undefined;

    const aiCfg = await getPublicAiConfig(c.env);
    if (!aiCfg.keyConfigured) {
      return c.json(
        { error: `AI sprite generation is not configured on this worker (missing ${aiCfg.apiKeyEnvVar}).` },
        503
      );
    }

    const identity = await resolveCallerAiIdentity(c);
    const utcDate = getTodayUtcDate();
    const limits = resolveStudioAiDailyLimits({
      isSignedIn: identity.isSignedIn,
      activePasses: identity.activePasses,
      isAdmin: identity.isAdmin,
    });
    if (!identity.isSignedIn) {
      return c.json(
        {
          error: 'Sign in with Google to generate custom AI sprites (2/day free, 20/day with Creator Pass).',
          requiresSignIn: true,
        },
        401
      );
    }
    const used = await readDailyAiUsageCount(c, identity.playerId, utcDate, 'sprite');
    if (used >= limits.spritesPerDay) {
      return c.json(
        {
          error: `Daily AI sprite limit (${limits.spritesPerDay}/day) reached. Unlock Creator Pass (400 Coins) for 20 AI sprites/day!`,
          requiresUpgrade: limits.tier === 'free',
        },
        429
      );
    }

    const result = await generateSpriteSheetImageWithActiveProvider(c.env, {
      prompt,
      style,
      frameCount,
      referenceImageDataUrl,
    });
    const nextUsed = await incrementDailyAiUsage(c, identity.playerId, utcDate, 'sprite');
    return c.json({
      ...result,
      quota: {
        tier: limits.tier,
        used: nextUsed,
        limit: limits.spritesPerDay,
        remaining: Math.max(0, limits.spritesPerDay - nextUsed),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI sprite generation failed.';
    const status = message.includes('not configured') ? 503 : 502;
    return c.json({ error: message }, status);
  }
});

creatorStudioRouter.post('/sprites', async (c) => {
  try {
    const body = await readJsonBody(c, MAX_SPRITE_JSON_BYTES);
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = dataUrl.match(/^data:(image\/(?:webp|png));base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return c.json({ error: 'Expected base64 image/webp or image/png dataUrl.' }, 400);
    }
    const contentType = match[1]!.toLowerCase();
    const ext = contentType === 'image/png' ? 'png' : 'webp';
    const b64 = match[2]!;
    const bytes = decodeBase64ToBytes(b64);
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_SPRITE_BINARY_BYTES) {
      return c.json({ error: 'Sprite image must be non-empty and under 128 KB.' }, 400);
    }

    const width =
      typeof body.width === 'number' && Number.isFinite(body.width)
        ? Math.max(16, Math.min(2048, Math.round(body.width)))
        : 64;
    const height =
      typeof body.height === 'number' && Number.isFinite(body.height)
        ? Math.max(16, Math.min(512, Math.round(body.height)))
        : 64;
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';

    const rand = Math.random().toString(36).slice(2, 8);
    const id = `spr_${Date.now().toString(36)}_${rand}`;
    const filename = `${id}.${ext}`;
    const url = `/api/studio/sprites/${filename}`;

    if (c.env?.STUDIO_ASSETS) {
      await c.env.STUDIO_ASSETS.put(`sprites/${filename}`, bytes, {
        httpMetadata: {
          contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      return c.json({ id, url, byteSize: bytes.byteLength, storage: 'r2' }, 201);
    }

    if (c.env?.DB) {
      await c.env.DB.prepare(
        `INSERT INTO arcade_sprite_blobs (id, content_type, data_base64, byte_size, width, height, author_name, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(id, contentType, b64, bytes.byteLength, width, height, author, Date.now())
        .run();
      return c.json({ id, url, byteSize: bytes.byteLength, storage: 'd1' }, 201);
    }

    memorySprites.set(id, { contentType, bytes });
    return c.json({ id, url, byteSize: bytes.byteLength, storage: 'memory' }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Sprite upload failed.' }, 400);
  }
});

creatorStudioRouter.get('/sprites/:file', async (c) => {
  const file = c.req.param('file');
  const match = file.match(/^([a-z0-9_-]{4,48})\.(webp|png)$/i);
  if (!match) {
    return c.json({ error: 'Invalid sprite filename.' }, 400);
  }
  const id = match[1]!;
  const ext = match[2]!.toLowerCase();

  if (c.env?.STUDIO_ASSETS) {
    const obj = await c.env.STUDIO_ASSETS.get(`sprites/${id}.${ext}`);
    if (obj) {
      const headers = new Headers();
      obj.writeHttpMetadata(headers as unknown as Parameters<typeof obj.writeHttpMetadata>[0]);
      if (!headers.get('Content-Type')) {
        headers.set('Content-Type', ext === 'png' ? 'image/png' : 'image/webp');
      }
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(obj.body as unknown as BodyInit, { headers });
    }
  }

  if (c.env?.DB) {
    try {
      const row = await c.env.DB.prepare(
        'SELECT content_type, data_base64 FROM arcade_sprite_blobs WHERE id = ?'
      )
        .bind(id)
        .first<{ content_type: string; data_base64: string }>();
      if (row) {
        const bytes = decodeBase64ToBytes(row.data_base64);
        return new Response(bytes.slice().buffer, {
          status: 200,
          headers: {
            'Content-Type': row.content_type || (ext === 'png' ? 'image/png' : 'image/webp'),
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    } catch {
      // Ignore if test DB doesn't include arcade_sprite_blobs
    }
  }

  const mem = memorySprites.get(id);
  if (mem) {
    return new Response(mem.bytes.slice().buffer, {
      status: 200,
      headers: {
        'Content-Type': mem.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  return c.json({ error: 'Sprite not found.' }, 404);
});

// ==================== /api/studio/factory ====================
creatorStudioRouter.get('/factory/sprites', async (c) => {
  const roleParam = c.req.query('role')?.trim().toLowerCase();
  const role: StudioSpriteRole | undefined =
    roleParam === 'hero' ||
    roleParam === 'enemy' ||
    roleParam === 'collectible' ||
    roleParam === 'prop'
      ? roleParam
      : undefined;
  const query = c.req.query('q') ?? undefined;

  const extraSprites: StudioSpriteEntry[] = [];
  const collectAsset = (rec: ArcadeAssetRecord) => {
    if (rec.assetType !== 'actor') return;
    const payload = rec.payload as {
      role?: string;
      sprite?: string;
      spriteSheet?: { atlasUrl?: string; frameW?: number; frameH?: number; frames?: unknown[]; fps?: number };
    };
    const sheet = payload.spriteSheet;
    if (!sheet?.atlasUrl) return;
    const cols = Math.max(1, Math.min(8, Math.round((sheet.frames?.length ?? 4) > 4 ? 4 : sheet.frames?.length ?? 4)));
    const rows = Math.max(1, Math.ceil((sheet.frames?.length ?? cols) / cols));
    extraSprites.push({
      id: rec.id,
      slug: rec.slug,
      name: rec.name,
      role: payload.role === 'enemy' ? 'enemy' : 'hero',
      description: rec.description || 'Creator actor sprite sheet',
      tags: ['studio', rec.templateKind],
      atlasUrl: sheet.atlasUrl,
      cols,
      rows,
      frameW: sheet.frameW ?? 64,
      frameH: sheet.frameH ?? 64,
      fps: sheet.fps ?? 8,
      animations: { idle: [0, 1], move: [0, Math.max(0, cols - 1)] },
      author: rec.author,
      source: rec.templateKind === 'system' ? 'builtin' : rec.templateKind,
    });
  };

  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        "SELECT * FROM arcade_assets WHERE asset_type = 'actor' ORDER BY updated_at DESC LIMIT 60"
      ).all<AssetRow>();
      for (const row of results) {
        try {
          collectAsset(mapAssetRow(row));
        } catch {
          // Ignore malformed asset rows
        }
      }
    } catch {
      // Fallback to built-in STUDIO_SPRITE_LIBRARY
    }
  } else {
    ensureMemorySeeded();
    for (const asset of memoryAssets.values()) {
      collectAsset(asset);
    }
  }

  const sprites = listStudioSprites({ role, query }, extraSprites);
  return c.json({ total: sprites.length, sprites: sprites.length > 0 ? sprites : STUDIO_SPRITE_LIBRARY });
});

// ==================== /api/studio/worlds (Reusable World Library) ====================
interface NormalizedWorldItem {
  slug: string;
  name: string;
  description: string;
  summary: string;
  biomeId: string;
  templateKind: TemplateKind;
  author: string;
  usageCount: number;
  updatedAt: number;
  worldSpec: StudioWorldSpec;
}

function assetRecordToWorldItem(rec: ArcadeAssetRecord): NormalizedWorldItem | null {
  if (rec.assetType !== 'world') return null;
  const p = rec.payload as WorldAssetPayload;
  const spec = v1WorldPayloadToWorldSpec(p, rec.name);
  return {
    slug: rec.slug,
    name: rec.name,
    description: rec.description,
    summary: spec.summary || rec.description,
    biomeId: spec.environment.biomeId,
    templateKind: rec.templateKind,
    author: rec.author,
    usageCount: rec.usageCount,
    updatedAt: rec.updatedAt,
    worldSpec: spec,
  };
}

creatorStudioRouter.get('/worlds', async (c) => {
  const biome = c.req.query('biome')?.trim().toLowerCase() ?? 'all';
  const kind = c.req.query('kind')?.trim().toLowerCase() ?? 'all';
  const q = c.req.query('q')?.trim().toLowerCase() ?? '';

  const bySlug = new Map<string, NormalizedWorldItem>();
  for (const preset of listStudioWorldPresets()) {
    bySlug.set(preset.id, {
      slug: preset.id,
      name: preset.name,
      description: preset.summary ?? '',
      summary: preset.summary ?? '',
      biomeId: preset.environment.biomeId,
      templateKind: 'system',
      author: 'GamePad Studio',
      usageCount: 0,
      updatedAt: 0,
      worldSpec: preset,
    });
  }

  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        "SELECT * FROM arcade_assets WHERE asset_type = 'world' ORDER BY CASE template_kind WHEN 'system' THEN 0 WHEN 'community' THEN 1 ELSE 2 END, updated_at DESC LIMIT 80"
      ).all<AssetRow>();
      for (const row of results) {
        try {
          const item = assetRecordToWorldItem(mapAssetRow(row));
          if (item) bySlug.set(item.slug, item);
        } catch {
          // Ignore malformed row
        }
      }
    } catch {
      // Fallback gracefully when table is unavailable
    }
  } else {
    ensureMemorySeeded();
    for (const asset of memoryAssets.values()) {
      const item = assetRecordToWorldItem(asset);
      if (item) bySlug.set(item.slug, item);
    }
  }

  let list = Array.from(bySlug.values());
  if (biome && biome !== 'all') {
    list = list.filter((w) => w.biomeId.toLowerCase() === biome);
  }
  if (kind === 'system' || kind === 'community' || kind === 'user') {
    list = list.filter((w) => w.templateKind === kind);
  }
  if (q) {
    list = list.filter((w) =>
      `${w.name} ${w.slug} ${w.biomeId} ${w.description}`.toLowerCase().includes(q)
    );
  }

  return c.json({ total: list.length, worlds: list });
});

creatorStudioRouter.get('/worlds/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  const preset = getStudioWorldPresetById(slug);
  if (preset) {
    return c.json({
      world: {
        slug: preset.id,
        name: preset.name,
        description: preset.summary ?? '',
        summary: preset.summary ?? '',
        biomeId: preset.environment.biomeId,
        templateKind: 'system',
        author: 'GamePad Studio',
        usageCount: 0,
        updatedAt: 0,
        worldSpec: preset,
      },
    });
  }

  if (c.env?.DB) {
    const row = await c.env.DB.prepare(
      "SELECT * FROM arcade_assets WHERE slug = ? AND asset_type = 'world'"
    )
      .bind(slug)
      .first<AssetRow>();
    if (!row) return c.json({ error: 'World not found.' }, 404);
    const item = assetRecordToWorldItem(mapAssetRow(row));
    return item ? c.json({ world: item }) : c.json({ error: 'Invalid world record.' }, 500);
  }

  ensureMemorySeeded();
  const mem = memoryAssets.get(slug);
  const item = mem ? assetRecordToWorldItem(mem) : null;
  if (!item) return c.json({ error: 'World not found.' }, 404);
  return c.json({ world: item });
});

creatorStudioRouter.post('/worlds', async (c) => {
  try {
    const body = await readJsonBody(c);
    const worldSpec = sanitizeStudioWorldSpec(body.worldSpec ?? body.world ?? body.spec);
    if (!worldSpec) {
      return c.json({ error: 'Valid StudioWorldSpec payload is required (<= 32 KB).' }, 400);
    }
    const isAdmin = isAdminAuthorized(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';
    const rawKind = body.templateKind === 'system' && isAdmin
      ? 'system'
      : body.templateKind === 'community'
        ? 'community'
        : 'user';
    const name =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 40)
        : worldSpec.name;
    const rawSlug =
      typeof body.slug === 'string' && isValidSlug(body.slug.trim().toLowerCase())
        ? body.slug.trim().toLowerCase()
        : undefined;

    if (rawSlug && getStudioWorldPresetById(rawSlug) && !isAdmin) {
      return c.json({ error: 'Cannot overwrite built-in canonical world preset.' }, 403);
    }

    const asset = validateAndNormalizeArcadeAsset(
      {
        assetType: 'world',
        slug: rawSlug,
        name,
        description:
          typeof body.description === 'string'
            ? body.description.trim().slice(0, 140)
            : worldSpec.summary ?? `${worldSpec.environment.biomeId} world`,
        author,
        templateKind: rawKind,
        payload: worldSpecToV1WorldPayload(worldSpec),
      },
      author
    );

    if (c.env?.DB) {
      const existing = await c.env.DB.prepare(
        'SELECT id, template_kind FROM arcade_assets WHERE slug = ?'
      )
        .bind(asset.slug)
        .first<{ id: string; template_kind: TemplateKind }>();
      if (existing && existing.template_kind === 'system' && !isAdmin) {
        return c.json({ error: 'System worlds cannot be overwritten without admin access.' }, 403);
      }
      const now = Date.now();
      await c.env.DB.prepare(
        `INSERT INTO arcade_assets
         (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at)
         VALUES (?, ?, 'world', ?, ?, ?, ?, ?, NULL, 0, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      )
        .bind(
          asset.id,
          asset.slug,
          asset.name,
          asset.description,
          asset.author,
          asset.templateKind,
          JSON.stringify(asset.payload),
          now,
          now
        )
        .run();
    } else {
      ensureMemorySeeded();
      const existing = memoryAssets.get(asset.slug);
      if (existing && existing.templateKind === 'system' && !isAdmin) {
        return c.json({ error: 'System worlds cannot be overwritten without admin access.' }, 403);
      }
      memoryAssets.set(asset.slug, asset);
    }

    return c.json({ saved: true, world: assetRecordToWorldItem(asset) }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Could not save world.' }, 400);
  }
});

creatorStudioRouter.post('/worlds/:slug/remix', async (c) => {
  const sourceSlug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(sourceSlug)) {
    return c.json({ error: 'Invalid world slug.' }, 400);
  }
  try {
    const body = await readJsonBody(c);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 28)
        : 'Player';

    let baseWorld: StudioWorldSpec | undefined = getStudioWorldPresetById(sourceSlug);
    let parentAssetId: string | null = null;
    let sourceName = baseWorld?.name ?? 'World';

    if (!baseWorld) {
      if (c.env?.DB) {
        const row = await c.env.DB.prepare(
          "SELECT * FROM arcade_assets WHERE slug = ? AND asset_type = 'world'"
        )
          .bind(sourceSlug)
          .first<AssetRow>();
        if (row) {
          const item = assetRecordToWorldItem(mapAssetRow(row));
          if (item) {
            baseWorld = item.worldSpec;
            parentAssetId = row.id;
            sourceName = row.name;
          }
        }
      } else {
        ensureMemorySeeded();
        const mem = memoryAssets.get(sourceSlug);
        const item = mem ? assetRecordToWorldItem(mem) : null;
        if (item && mem) {
          baseWorld = item.worldSpec;
          parentAssetId = mem.id;
          sourceName = mem.name;
        }
      }
    }

    if (!baseWorld) {
      return c.json({ error: 'Source world not found.' }, 404);
    }

    const overrideSpec = body.worldSpec ? sanitizeStudioWorldSpec(body.worldSpec) : undefined;
    const nextName =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 40)
        : `${sourceName} Remix`.slice(0, 40);
    const forkedSpec = sanitizeStudioWorldSpec({
      ...(overrideSpec ?? baseWorld),
      id: slugifyName(nextName, 'world'),
      name: nextName,
    })!;

    const forkedAsset = validateAndNormalizeArcadeAsset(
      {
        assetType: 'world',
        name: nextName,
        description: forkedSpec.summary ?? `Remix of ${sourceName}`,
        author,
        templateKind: 'user',
        parentAssetId,
        payload: worldSpecToV1WorldPayload(forkedSpec),
      },
      author
    );

    if (c.env?.DB) {
      const now = Date.now();
      await c.env.DB.prepare(
        `INSERT INTO arcade_assets
         (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at)
         VALUES (?, ?, 'world', ?, ?, ?, 'user', ?, ?, 0, ?, ?)`
      )
        .bind(
          forkedAsset.id,
          forkedAsset.slug,
          forkedAsset.name,
          forkedAsset.description,
          forkedAsset.author,
          JSON.stringify(forkedAsset.payload),
          parentAssetId,
          now,
          now
        )
        .run();
      if (parentAssetId) {
        await c.env.DB.prepare('UPDATE arcade_assets SET usage_count = usage_count + 1 WHERE id = ?')
          .bind(parentAssetId)
          .run();
      }
    } else {
      ensureMemorySeeded();
      memoryAssets.set(forkedAsset.slug, forkedAsset);
    }

    return c.json({ remixed: true, world: assetRecordToWorldItem(forkedAsset) }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'World remix failed.' }, 400);
  }
});

const CREATOR_PLAYER_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

function normalizeStudioVisibility(
  raw: unknown,
  fallback: StudioVisibility = 'private'
): StudioVisibility {
  if (typeof raw !== 'string') return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'private' || v === 'friends' || v === 'unlisted' || v === 'public') {
    return v;
  }
  return fallback;
}

async function resolveCreatorPlayerId(c: Context<{ Bindings: Env }>): Promise<string | null> {
  try {
    const verified = await resolveVerifiedPlayer(c);
    if (verified.ok && verified.session?.playerId) return verified.session.playerId;
  } catch {
    // Fall through to header fallback
  }
  const headerId = c.req.header('x-player-id')?.trim();
  if (headerId && CREATOR_PLAYER_ID_RE.test(headerId)) {
    return headerId;
  }
  return null;
}

function normalizeHandleKey(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9]+/g, '');
}

function canManageFactoryRow(
  c: Context<{ Bindings: Env }>,
  row: { author_player_id?: string | null; author_name?: string | null; template_kind?: string | null },
  viewerId: string | null
): boolean {
  if (isAdminAuthorized(c)) return true;
  if (row.template_kind === 'system') return false;
  if (row.author_player_id) {
    return Boolean(viewerId && viewerId === row.author_player_id);
  }
  const headerNick = normalizeHandleKey(c.req.header('x-player-nickname'));
  const rowAuthor = normalizeHandleKey(row.author_name);
  return Boolean(headerNick && rowAuthor && headerNick === rowAuthor);
}

function extractParentSlugFromPackage(
  pkg: GamePackageV2 | null | undefined,
  dbParentGameId?: string | null
): string | null {
  const raw = pkg?.provenance?.parentPackageId || dbParentGameId || '';
  const cleaned = raw.trim().toLowerCase().replace(/^pkg-/, '');
  return cleaned || null;
}

async function resolveExistingParentGameId(
  db: D1Database,
  candidateParentId: string | null | undefined
): Promise<string | null> {
  if (!candidateParentId) return null;
  const row = await db
    .prepare('SELECT id FROM arcade_games WHERE id = ?')
    .bind(candidateParentId)
    .first<{ id: string }>();
  return row?.id ?? null;
}

interface FactoryDbRow {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  author_player_id?: string | null;
  template_kind: string;
  visibility: string;
  spec_json: string;
  parent_game_id: string | null;
  play_count: number;
  remix_count: number;
  created_at: number;
  updated_at: number;
}

function mapFactoryRowToSummary(
  row: FactoryDbRow,
  pkg: GamePackageV2 | null,
  fallbackParentSlug?: string | null
) {
  const visibility = normalizeStudioVisibility(row.visibility, 'private');
  const parentSlug = fallbackParentSlug ?? extractParentSlugFromPackage(pkg, row.parent_game_id);
  return {
    slug: row.slug,
    title: row.title,
    authorDisplay: pkg?.provenance?.authorDisplay || row.author_name || 'Creator',
    visibility,
    parentSlug,
    playCount: Number(row.play_count || 0),
    remixCount: Number(row.remix_count || 0),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
    playUrl: `/arcade/play/${row.slug}`,
    feedUrl: visibility === 'public' ? `/?g=${row.slug}` : null,
    ...(pkg ? { package: pkg } : {}),
  };
}

async function upsertFactoryPackageRow(
  db: D1Database,
  pkg: GamePackageV2,
  templateKind: 'system' | 'community',
  visibility: StudioVisibility,
  parentGameId: string | null,
  authorPlayerId: string | null,
  now: number
): Promise<void> {
  const existing = await db
    .prepare('SELECT id FROM arcade_games WHERE slug = ? OR id = ?')
    .bind(pkg.slug, pkg.packageId)
    .first<{ id: string }>();

  const specJson = JSON.stringify(pkg);
  if (existing) {
    await db
      .prepare(
        `UPDATE arcade_games
         SET title = ?,
             author_name = ?,
             author_player_id = COALESCE(author_player_id, ?),
             environment = ?,
             template_kind = ?,
             visibility = ?,
             schema_version = 3,
             spec_json = ?,
             updated_at = ?
         WHERE id = ?`
      )
      .bind(
        pkg.spec.title,
        pkg.provenance.authorDisplay,
        authorPlayerId,
        pkg.spec.assets.paletteId,
        templateKind,
        visibility,
        specJson,
        now,
        existing.id
      )
      .run();
    return;
  }

  await db
    .prepare(
      `INSERT INTO arcade_games
       (id, slug, title, author_name, author_player_id, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'factory_v2', ?, ?, ?, 3, ?, ?, 0, 0, ?, ?)`
    )
    .bind(
      pkg.packageId,
      pkg.slug,
      pkg.spec.title,
      pkg.provenance.authorDisplay,
      authorPlayerId,
      pkg.spec.assets.paletteId,
      templateKind,
      visibility,
      specJson,
      parentGameId,
      pkg.provenance.createdAt || now,
      now
    )
    .run();
}

async function resolveUniqueFactoryRemixSlug(
  baseSlug: string,
  explicitSlug: boolean,
  db?: D1Database
): Promise<string> {
  const isTaken = async (slug: string): Promise<{ taken: boolean; isSystem: boolean }> => {
    if (getFactoryPackageBySlug(slug)) {
      return { taken: true, isSystem: true };
    }
    if (db) {
      const existing = await db
        .prepare('SELECT id, template_kind FROM arcade_games WHERE slug = ? OR id = ?')
        .bind(slug, `pkg-${slug}`)
        .first<{ id: string; template_kind: string }>();
      if (existing) {
        return { taken: true, isSystem: existing.template_kind === 'system' };
      }
      return { taken: false, isSystem: false };
    }
    return { taken: memoryFactoryPackages.has(slug), isSystem: false };
  };

  const initial = await isTaken(baseSlug);
  if (!initial.taken || (explicitSlug && !initial.isSystem)) {
    return baseSlug;
  }

  const trimmedBase = baseSlug.slice(0, 41).replace(/-+$/g, '') || 'remix';
  for (let i = 0; i < 8; i++) {
    const suffix = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
    const candidate = `${trimmedBase}-${suffix}`;
    if (!isValidSlug(candidate)) continue;
    const status = await isTaken(candidate);
    if (!status.taken) return candidate;
  }
  return `${trimmedBase.slice(0, 36)}-${Date.now().toString(36).slice(-6)}`;
}

creatorStudioRouter.get('/factory/packages', async (c) => {
  const bySlug = new Map<string, GamePackageV2>();
  for (const builtIn of FACTORY_CATALOG_PACKAGES) {
    bySlug.set(builtIn.slug, builtIn);
  }
  const publicRemixCounts: Record<string, number> = {};

  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        "SELECT spec_json, parent_game_id FROM arcade_games WHERE schema_version = 3 AND visibility = 'public' ORDER BY updated_at DESC LIMIT 80"
      ).all<{ spec_json: string; parent_game_id: string | null }>();
      for (const row of results) {
        try {
          const parsed = validateAndNormalizeGamePackageV2(JSON.parse(row.spec_json));
          bySlug.set(parsed.pkg.slug, parsed.pkg);
          const pSlug = extractParentSlugFromPackage(parsed.pkg, row.parent_game_id);
          if (pSlug) {
            publicRemixCounts[pSlug] = (publicRemixCounts[pSlug] || 0) + 1;
          }
        } catch {
          // Ignore malformed legacy rows
        }
      }
    } catch {
      // Fallback to built-in catalog if D1 schema is unavailable in unit tests
    }
  } else {
    for (const [slug, pkg] of memoryFactoryPackages.entries()) {
      const meta = memoryFactoryMeta.get(slug);
      if (meta && meta.visibility !== 'public') continue;
      bySlug.set(slug, pkg);
      const pSlug = extractParentSlugFromPackage(pkg);
      if (pSlug) {
        publicRemixCounts[pSlug] = (publicRemixCounts[pSlug] || 0) + 1;
      }
    }
  }

  return c.json({ packages: Array.from(bySlug.values()), publicRemixCounts });
});

creatorStudioRouter.get('/factory/packages/:slug/remixes', async (c) => {
  const parentSlug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(parentSlug)) {
    return c.json({ error: 'Invalid package slug.' }, 400);
  }

  const remixes: ReturnType<typeof mapFactoryRowToSummary>[] = [];
  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
                spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
         FROM arcade_games
         WHERE schema_version = 3 AND visibility = 'public' AND template_kind != 'system'
         ORDER BY updated_at DESC
         LIMIT 100`
      ).all<FactoryDbRow>();
      for (const row of results) {
        try {
          const parsed = validateAndNormalizeGamePackageV2(JSON.parse(row.spec_json)).pkg;
          const pSlug = extractParentSlugFromPackage(parsed, row.parent_game_id);
          if (pSlug === parentSlug) {
            remixes.push(mapFactoryRowToSummary(row, parsed, parentSlug));
          }
        } catch {
          // Ignore malformed rows
        }
      }
    } catch (err) {
      console.error('[Studio] Failed to list public remixes:', err);
    }
  } else {
    for (const [slug, pkg] of memoryFactoryPackages.entries()) {
      const meta = memoryFactoryMeta.get(slug);
      const visibility = meta?.visibility ?? 'private';
      if (visibility !== 'public') continue;
      const pSlug = extractParentSlugFromPackage(pkg);
      if (pSlug === parentSlug) {
        remixes.push({
          slug,
          title: pkg.spec.title,
          authorDisplay: pkg.provenance.authorDisplay,
          visibility: 'public',
          parentSlug,
          playCount: meta?.playCount ?? 0,
          remixCount: meta?.remixCount ?? 0,
          createdAt: meta?.createdAt ?? pkg.provenance.createdAt,
          updatedAt: meta?.updatedAt ?? pkg.provenance.updatedAt,
          playUrl: `/arcade/play/${slug}`,
          feedUrl: `/?g=${slug}`,
          package: pkg,
        });
      }
    }
  }

  return c.json({ parentSlug, total: remixes.length, remixes });
});

creatorStudioRouter.get('/factory/packages/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid package slug.' }, 400);
  }

  const builtIn = getFactoryPackageBySlug(slug);
  if (builtIn) {
    return c.json({
      package: builtIn,
      source: 'builtin',
      visibility: 'public',
      isOwner: isAdminAuthorized(c),
      parentSlug: null,
      playCount: 0,
      remixCount: 0,
    });
  }

  const viewerId = await resolveCreatorPlayerId(c);

  if (c.env?.DB) {
    const row = await c.env.DB.prepare(
      `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
              spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
       FROM arcade_games
       WHERE slug = ? AND schema_version = 3`
    )
      .bind(slug)
      .first<FactoryDbRow>();
    if (row) {
      const visibility = normalizeStudioVisibility(row.visibility, 'public');
      const isOwner = canManageFactoryRow(c, row, viewerId);
      if (visibility === 'private' && !isOwner) {
        return c.json(
          {
            error:
              'This remix is private. Only its creator can play it until they switch visibility to Friends or Public.',
            visibility: 'private',
          },
          403
        );
      }
      const normalized = validateAndNormalizeGamePackageV2(JSON.parse(row.spec_json));
      return c.json({
        package: normalized.pkg,
        source: 'd1',
        visibility,
        isOwner,
        parentSlug: extractParentSlugFromPackage(normalized.pkg, row.parent_game_id),
        playCount: Number(row.play_count || 0),
        remixCount: Number(row.remix_count || 0),
      });
    }
  } else {
    const mem = memoryFactoryPackages.get(slug);
    if (mem) {
      const meta = memoryFactoryMeta.get(slug);
      const visibility = meta?.visibility ?? 'private';
      const isOwner = canManageFactoryRow(
        c,
        {
          author_player_id: meta?.authorPlayerId ?? null,
          author_name: mem.provenance.authorDisplay,
          template_kind: 'community',
        },
        viewerId
      );
      if (visibility === 'private' && !isOwner) {
        return c.json(
          {
            error:
              'This remix is private. Only its creator can play it until they switch visibility to Friends or Public.',
            visibility: 'private',
          },
          403
        );
      }
      return c.json({
        package: mem,
        source: 'memory',
        visibility,
        isOwner,
        parentSlug: extractParentSlugFromPackage(mem),
        playCount: meta?.playCount ?? 0,
        remixCount: meta?.remixCount ?? 0,
      });
    }
  }

  return c.json({ error: 'Factory package not found.' }, 404);
});

creatorStudioRouter.patch('/factory/packages/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid package slug.' }, 400);
  }
  if (getFactoryPackageBySlug(slug)) {
    return c.json({ error: 'Cannot modify official built-in packages.' }, 403);
  }

  const viewerId = await resolveCreatorPlayerId(c);
  const body = await readJsonBody(c);
  const now = Date.now();

  if (c.env?.DB) {
    const row = await c.env.DB.prepare(
      `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
              spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
       FROM arcade_games
       WHERE slug = ? AND schema_version = 3`
    )
      .bind(slug)
      .first<FactoryDbRow>();
    if (!row) {
      return c.json({ error: 'Factory package not found.' }, 404);
    }
    if (!canManageFactoryRow(c, row, viewerId)) {
      return c.json({ error: 'Only the creator can update this remix.' }, 403);
    }

    const nextVisibility =
      body.visibility !== undefined
        ? normalizeStudioVisibility(body.visibility, normalizeStudioVisibility(row.visibility, 'private'))
        : normalizeStudioVisibility(row.visibility, 'private');

    let nextTitle = row.title;
    let nextSpecJson = row.spec_json;
    if (typeof body.title === 'string' && body.title.trim()) {
      nextTitle = body.title.trim().slice(0, 48);
      try {
        const parsed = JSON.parse(row.spec_json) as GamePackageV2;
        parsed.spec.title = nextTitle;
        parsed.provenance.updatedAt = now;
        nextSpecJson = JSON.stringify(parsed);
      } catch {
        // Keep existing spec_json if unparseable
      }
    }

    await c.env.DB.prepare(
      `UPDATE arcade_games
       SET title = ?,
           visibility = ?,
           spec_json = ?,
           author_player_id = COALESCE(author_player_id, ?),
           updated_at = ?
       WHERE id = ?`
    )
      .bind(nextTitle, nextVisibility, nextSpecJson, viewerId, now, row.id)
      .run();

    invalidateStudioGamesFeedCache();
    return c.json({
      updated: true,
      slug: row.slug,
      title: nextTitle,
      visibility: nextVisibility,
      playUrl: `/arcade/play/${row.slug}`,
      feedUrl: nextVisibility === 'public' ? `/?g=${row.slug}` : null,
      updatedAt: now,
    });
  }

  const mem = memoryFactoryPackages.get(slug);
  const meta = memoryFactoryMeta.get(slug);
  if (!mem || !meta) {
    return c.json({ error: 'Factory package not found.' }, 404);
  }
  if (
    !canManageFactoryRow(
      c,
      {
        author_player_id: meta.authorPlayerId,
        author_name: mem.provenance.authorDisplay,
        template_kind: 'community',
      },
      viewerId
    )
  ) {
    return c.json({ error: 'Only the creator can update this remix.' }, 403);
  }

  const nextVisibility =
    body.visibility !== undefined
      ? normalizeStudioVisibility(body.visibility, meta.visibility)
      : meta.visibility;
  const nextTitle =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 48)
      : mem.spec.title;
  mem.spec.title = nextTitle;
  mem.provenance.updatedAt = now;
  meta.visibility = nextVisibility;
  meta.updatedAt = now;
  if (!meta.authorPlayerId && viewerId) meta.authorPlayerId = viewerId;
  invalidateStudioGamesFeedCache();

  return c.json({
    updated: true,
    slug,
    title: nextTitle,
    visibility: nextVisibility,
    playUrl: `/arcade/play/${slug}`,
    feedUrl: nextVisibility === 'public' ? `/?g=${slug}` : null,
    updatedAt: now,
  });
});

creatorStudioRouter.delete('/factory/packages/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid package slug.' }, 400);
  }
  if (getFactoryPackageBySlug(slug)) {
    return c.json({ error: 'Cannot delete official built-in packages.' }, 403);
  }

  const viewerId = await resolveCreatorPlayerId(c);

  if (c.env?.DB) {
    const row = await c.env.DB.prepare(
      `SELECT id, slug, author_name, author_player_id, template_kind
       FROM arcade_games
       WHERE slug = ? AND schema_version = 3`
    )
      .bind(slug)
      .first<{
        id: string;
        slug: string;
        author_name: string;
        author_player_id: string | null;
        template_kind: string;
      }>();
    if (!row) {
      return c.json({ error: 'Factory package not found.' }, 404);
    }
    if (!canManageFactoryRow(c, row, viewerId)) {
      return c.json({ error: 'Only the creator can delete this remix.' }, 403);
    }
    await c.env.DB.prepare('DELETE FROM arcade_games WHERE id = ?').bind(row.id).run();
    invalidateStudioGamesFeedCache();
    return c.json({ deleted: true, slug });
  }

  const mem = memoryFactoryPackages.get(slug);
  const meta = memoryFactoryMeta.get(slug);
  if (!mem || !meta) {
    return c.json({ error: 'Factory package not found.' }, 404);
  }
  if (
    !canManageFactoryRow(
      c,
      {
        author_player_id: meta.authorPlayerId,
        author_name: mem.provenance.authorDisplay,
        template_kind: 'community',
      },
      viewerId
    )
  ) {
    return c.json({ error: 'Only the creator can delete this remix.' }, 403);
  }
  memoryFactoryPackages.delete(slug);
  memoryFactoryMeta.delete(slug);
  invalidateStudioGamesFeedCache();
  return c.json({ deleted: true, slug });
});

creatorStudioRouter.get('/my-creations', async (c) => {
  const viewerId = await resolveCreatorPlayerId(c);
  const fallbackSlugs = (c.req.query('slugs') || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => isValidSlug(s))
    .slice(0, 40);

  const remixes: ReturnType<typeof mapFactoryRowToSummary>[] = [];
  const projects: Array<{
    id: string;
    slug: string;
    baseGameId: string;
    title: string;
    visibility: string;
    revision: number;
    updatedAt: number;
  }> = [];

  if (c.env?.DB) {
    if (viewerId || fallbackSlugs.length > 0) {
      try {
        let res: D1Result<FactoryDbRow>;
        if (viewerId && fallbackSlugs.length > 0) {
          const placeholders = fallbackSlugs.map(() => '?').join(', ');
          res = await c.env.DB.prepare(
            `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
                    spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
             FROM arcade_games
             WHERE schema_version = 3
               AND template_kind != 'system'
               AND (author_player_id = ? OR (author_player_id IS NULL AND slug IN (${placeholders})))
             ORDER BY updated_at DESC
             LIMIT 80`
          )
            .bind(viewerId, ...fallbackSlugs)
            .all<FactoryDbRow>();
        } else if (viewerId) {
          res = await c.env.DB.prepare(
            `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
                    spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
             FROM arcade_games
             WHERE schema_version = 3 AND template_kind != 'system' AND author_player_id = ?
             ORDER BY updated_at DESC
             LIMIT 80`
          )
            .bind(viewerId)
            .all<FactoryDbRow>();
        } else {
          const placeholders = fallbackSlugs.map(() => '?').join(', ');
          res = await c.env.DB.prepare(
            `SELECT id, slug, title, author_name, author_player_id, template_kind, visibility,
                    spec_json, parent_game_id, play_count, remix_count, created_at, updated_at
             FROM arcade_games
             WHERE schema_version = 3 AND template_kind != 'system' AND author_player_id IS NULL AND slug IN (${placeholders})
             ORDER BY updated_at DESC
             LIMIT 80`
          )
            .bind(...fallbackSlugs)
            .all<FactoryDbRow>();
        }

        for (const row of res.results || []) {
          let pkg: GamePackageV2 | null = null;
          try {
            pkg = validateAndNormalizeGamePackageV2(JSON.parse(row.spec_json)).pkg;
          } catch {
            pkg = null;
          }
          remixes.push(mapFactoryRowToSummary(row, pkg));
        }
      } catch (err) {
        console.error('[Studio] my-creations arcade_games query failed:', err);
      }
    }

    if (viewerId) {
      try {
        const projRes = await c.env.DB.prepare(
          `SELECT id, slug, base_game_id, title, visibility, revision, updated_at
           FROM studio_projects
           WHERE author_player_id = ?
           ORDER BY updated_at DESC
           LIMIT 50`
        )
          .bind(viewerId)
          .all<{
            id: string;
            slug: string;
            base_game_id: string;
            title: string;
            visibility: string;
            revision: number;
            updated_at: number;
          }>();
        for (const row of projRes.results || []) {
          projects.push({
            id: row.id,
            slug: row.slug,
            baseGameId: row.base_game_id,
            title: row.title,
            visibility: row.visibility,
            revision: Number(row.revision || 1),
            updatedAt: Number(row.updated_at || 0),
          });
        }
      } catch {
        // studio_projects table/column may not exist in older mocks
      }
    }
  } else {
    for (const [slug, pkg] of memoryFactoryPackages.entries()) {
      const meta = memoryFactoryMeta.get(slug);
      const matchesOwner =
        (viewerId && meta?.authorPlayerId === viewerId) ||
        (!meta?.authorPlayerId && fallbackSlugs.includes(slug));
      if (!matchesOwner) continue;
      remixes.push({
        slug,
        title: pkg.spec.title,
        authorDisplay: pkg.provenance.authorDisplay,
        visibility: meta?.visibility ?? 'private',
        parentSlug: extractParentSlugFromPackage(pkg),
        playCount: meta?.playCount ?? 0,
        remixCount: meta?.remixCount ?? 0,
        createdAt: meta?.createdAt ?? pkg.provenance.createdAt,
        updatedAt: meta?.updatedAt ?? pkg.provenance.updatedAt,
        playUrl: `/arcade/play/${slug}`,
        feedUrl: meta?.visibility === 'public' ? `/?g=${slug}` : null,
        package: pkg,
      });
    }
    remixes.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  return c.json({
    playerId: viewerId,
    remixes,
    projects,
  });
});

creatorStudioRouter.post('/factory/promote', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Admin authorization required to promote Factory games.' }, 401);
  }

  try {
    const body = await readJsonBody(c);
    const rawPkg = body.pkg ?? body.package ?? body;
    const assetByteSizes =
      body.assetByteSizes && typeof body.assetByteSizes === 'object'
        ? (body.assetByteSizes as Record<string, number>)
        : undefined;

    const { pkg, errors } = validateAndNormalizeGamePackageV2(rawPkg);
    if (errors.length > 0) {
      return c.json({ error: errors.join('; '), errors }, 400);
    }

    const report = certifyGamePackage(pkg, { assetByteSizes });
    if (!report.certified) {
      return c.json(
        {
          error: 'Certification failed; package cannot be promoted until all blocker gates pass.',
          report,
        },
        422
      );
    }

    const now = Date.now();
    const promotedPkg: GamePackageV2 = {
      ...pkg,
      tier: 'factory_official',
      certification: report,
      provenance: {
        ...pkg.provenance,
        updatedAt: now,
      },
    };
    const playUrl = `/arcade/play/${promotedPkg.slug}`;

    if (c.env?.DB) {
      await upsertFactoryPackageRow(c.env.DB, promotedPkg, 'system', 'public', null, null, now);
    } else {
      memoryFactoryPackages.set(promotedPkg.slug, promotedPkg);
      memoryFactoryMeta.set(promotedPkg.slug, {
        visibility: 'public',
        authorPlayerId: null,
        playCount: 0,
        remixCount: 0,
        createdAt: promotedPkg.provenance.createdAt || now,
        updatedAt: now,
      });
    }
    invalidateStudioGamesFeedCache();

    return c.json(
      {
        promoted: true,
        slug: promotedPkg.slug,
        playUrl,
        report,
        package: promotedPkg,
      },
      201
    );
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Promotion failed.' }, 400);
  }
});

// Safe creator-accessible save & provenance-preserving remix for GamePackageV2
creatorStudioRouter.post('/factory/packages', async (c) => {
  try {
    const body = await readJsonBody(c, MAX_SPRITE_JSON_BYTES);
    const rawPkg = body.pkg ?? body.package ?? body;
    const assetByteSizes =
      body.assetByteSizes && typeof body.assetByteSizes === 'object'
        ? (body.assetByteSizes as Record<string, number>)
        : undefined;

    const { pkg, errors } = validateAndNormalizeGamePackageV2(rawPkg);
    if (errors.length > 0) {
      return c.json({ error: errors.join('; '), errors }, 400);
    }

    if (getFactoryPackageBySlug(pkg.slug)) {
      return c.json(
        { error: `Cannot overwrite official built-in package "${pkg.slug}"; remix it instead.` },
        403
      );
    }

    const report = certifyGamePackage(pkg, { assetByteSizes });
    if (!report.certified) {
      return c.json({ error: 'Certification failed', report }, 422);
    }

    const now = Date.now();
    const isAdmin = isAdminAuthorized(c);
    const visibility = normalizeStudioVisibility(body.visibility, 'private');
    const authorPlayerId = await resolveCreatorPlayerId(c);
    const clampedTier = isAdmin
      ? pkg.tier
      : pkg.tier === 'creator_remix'
        ? 'creator_remix'
        : 'community';

    const savedPkg: GamePackageV2 = {
      ...pkg,
      tier: clampedTier,
      certification: report,
      provenance: { ...pkg.provenance, updatedAt: now },
    };

    if (c.env?.DB) {
      const existing = await c.env.DB.prepare(
        'SELECT template_kind FROM arcade_games WHERE slug = ?'
      )
        .bind(savedPkg.slug)
        .first<{ template_kind: string }>();
      if (existing?.template_kind === 'system' && !isAdmin) {
        return c.json({ error: 'Cannot overwrite system package.' }, 403);
      }

      const dbParentGameId = await resolveExistingParentGameId(
        c.env.DB,
        savedPkg.provenance.parentPackageId
      );
      await upsertFactoryPackageRow(
        c.env.DB,
        savedPkg,
        'community',
        visibility,
        dbParentGameId,
        authorPlayerId,
        now
      );
    } else {
      memoryFactoryPackages.set(savedPkg.slug, savedPkg);
      memoryFactoryMeta.set(savedPkg.slug, {
        visibility,
        authorPlayerId,
        playCount: 0,
        remixCount: 0,
        createdAt: savedPkg.provenance.createdAt || now,
        updatedAt: now,
      });
    }
    invalidateStudioGamesFeedCache();

    return c.json(
      {
        saved: true,
        slug: savedPkg.slug,
        visibility,
        playUrl: `/arcade/play/${savedPkg.slug}`,
        feedUrl: visibility === 'public' ? `/?g=${savedPkg.slug}` : null,
        report,
        package: savedPkg,
      },
      201
    );
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Save failed.' }, 400);
  }
});

creatorStudioRouter.post('/factory/packages/:slug/remix', async (c) => {
  const parentSlug = c.req.param('slug').trim().toLowerCase();
  if (!isValidSlug(parentSlug)) {
    return c.json({ error: 'Invalid parent package slug.' }, 400);
  }

  let parentPkg: GamePackageV2 | undefined = getFactoryPackageBySlug(parentSlug);
  if (!parentPkg) {
    if (c.env?.DB) {
      const row = await c.env.DB.prepare(
        'SELECT spec_json FROM arcade_games WHERE slug = ? AND schema_version = 3'
      )
        .bind(parentSlug)
        .first<{ spec_json: string }>();
      if (row) {
        parentPkg = validateAndNormalizeGamePackageV2(JSON.parse(row.spec_json)).pkg;
      }
    } else {
      parentPkg = memoryFactoryPackages.get(parentSlug);
    }
  }

  if (!parentPkg) {
    return c.json({ error: 'Parent Factory package not found.' }, 404);
  }

  try {
    const body = await readJsonBody(c, MAX_SPRITE_JSON_BYTES);
    const customSheets =
      body.spriteSheetUrls && typeof body.spriteSheetUrls === 'object'
        ? (body.spriteSheetUrls as Record<string, string>)
        : undefined;
    const customPalette =
      body.customPalette === null
        ? null
        : body.customPalette && typeof body.customPalette === 'object'
          ? (body.customPalette as Record<string, string>)
          : undefined;
    const backdrop =
      body.backdrop === null
        ? null
        : body.backdrop && typeof body.backdrop === 'object'
          ? (body.backdrop as StudioWorldBackdrop)
          : undefined;
    const world =
      body.world === null
        ? null
        : body.world && typeof body.world === 'object'
          ? sanitizeStudioWorldSpec(body.world)
          : undefined;
    const worldAssetSlug =
      body.worldAssetSlug === null
        ? null
        : typeof body.worldAssetSlug === 'string' && body.worldAssetSlug.trim()
          ? body.worldAssetSlug.trim().slice(0, 64)
          : undefined;
    const backgroundImageUrl =
      body.backgroundImageUrl === null
        ? null
        : typeof body.backgroundImageUrl === 'string' && body.backgroundImageUrl.trim()
          ? body.backgroundImageUrl.trim()
          : undefined;
    const objectScales =
      body.objectScales === null
        ? null
        : body.objectScales && typeof body.objectScales === 'object'
          ? (body.objectScales as Record<string, number>)
          : undefined;
    const objectLabels =
      body.objectLabels === null
        ? null
        : body.objectLabels && typeof body.objectLabels === 'object'
          ? (body.objectLabels as Record<string, string>)
          : undefined;
    const audioPack =
      body.audioPack === null
        ? null
        : typeof body.audioPack === 'string' && body.audioPack.trim()
          ? body.audioPack.trim().slice(0, 32)
          : undefined;
    const musicTrackId =
      body.musicTrackId === null
        ? null
        : typeof body.musicTrackId === 'string' && body.musicTrackId.trim()
          ? body.musicTrackId.trim().slice(0, 48)
          : undefined;
    const optStrOrNull = (val: unknown, maxLen: number): string | null | undefined => {
      if (val === null) return null;
      if (typeof val === 'string' && val.trim()) return val.trim().slice(0, maxLen);
      return undefined;
    };
    const platformSkin = optStrOrNull(body.platformSkin, 32) as
      | GamePackageV2['spec']['assets']['platformSkin']
      | null
      | undefined;
    const platformTextureUrl = optStrOrNull(body.platformTextureUrl, 360_000);
    const anchorSkin = optStrOrNull(body.anchorSkin, 32) as
      | GamePackageV2['spec']['assets']['anchorSkin']
      | null
      | undefined;
    const anchorTextureUrl = optStrOrNull(body.anchorTextureUrl, 360_000);
    const orbiterSkin = optStrOrNull(body.orbiterSkin, 32) as
      | GamePackageV2['spec']['assets']['orbiterSkin']
      | null
      | undefined;
    const orbiterTrailColor = optStrOrNull(body.orbiterTrailColor, 16);
    const boardSkin = optStrOrNull(body.boardSkin, 32) as
      | GamePackageV2['spec']['assets']['boardSkin']
      | null
      | undefined;
    const disableAtmosphere =
      body.disableAtmosphere === null
        ? null
        : typeof body.disableAtmosphere === 'boolean'
          ? body.disableAtmosphere
          : undefined;
    const slotStyles =
      body.slotStyles === null
        ? null
        : body.slotStyles && typeof body.slotStyles === 'object'
          ? (body.slotStyles as GamePackageV2['spec']['assets']['slotStyles'])
          : undefined;
    const forked = forkGamePackageV2(parentPkg, {
      title: typeof body.title === 'string' ? body.title : undefined,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      authorId: typeof body.authorId === 'string' ? body.authorId : undefined,
      authorDisplay: typeof body.authorDisplay === 'string' ? body.authorDisplay : 'Remixer',
      createdWith: 'studio_ui',
      patchCapabilities: Array.isArray(body.patchCapabilities) ? body.patchCapabilities : undefined,
      behaviorRules: Array.isArray(body.behaviorRules) ? body.behaviorRules : undefined,
      customPalette,
      backdrop,
      world,
      worldAssetSlug,
      spriteSheetUrls: customSheets,
      backgroundImageUrl,
      objectScales,
      objectLabels,
      audioPack,
      musicTrackId,
      platformSkin,
      platformTextureUrl,
      anchorSkin,
      anchorTextureUrl,
      orbiterSkin,
      orbiterTrailColor,
      boardSkin,
      disableAtmosphere,
      slotStyles,
    });

    if (forked.errors.length > 0) {
      return c.json({ error: forked.errors.join('; '), errors: forked.errors }, 400);
    }

    const candidatePkg = forked.pkg;

    const report = certifyGamePackage(candidatePkg);
    if (!report.certified) {
      return c.json({ error: 'Certification failed', report }, 422);
    }

    const now = Date.now();
    const visibility = normalizeStudioVisibility(body.visibility, 'private');
    const authorPlayerId = await resolveCreatorPlayerId(c);
    const explicitSlug = typeof body.slug === 'string' && body.slug.trim().length > 0;
    const uniqueSlug = await resolveUniqueFactoryRemixSlug(
      candidatePkg.slug,
      explicitSlug,
      c.env?.DB
    );
    const savedRemix: GamePackageV2 = {
      ...candidatePkg,
      slug: uniqueSlug,
      packageId: `pkg-${uniqueSlug}`,
      spec: { ...candidatePkg.spec, id: uniqueSlug },
      tier: 'creator_remix',
      certification: report,
      provenance: { ...candidatePkg.provenance, updatedAt: now },
    };

    if (c.env?.DB) {
      const dbParentGameId = await resolveExistingParentGameId(
        c.env.DB,
        savedRemix.provenance.parentPackageId
      );
      await upsertFactoryPackageRow(
        c.env.DB,
        savedRemix,
        'community',
        visibility,
        dbParentGameId,
        authorPlayerId,
        now
      );
      if (dbParentGameId) {
        await c.env.DB.prepare('UPDATE arcade_games SET remix_count = remix_count + 1 WHERE id = ?')
          .bind(dbParentGameId)
          .run();
      }
    } else {
      memoryFactoryPackages.set(savedRemix.slug, savedRemix);
      memoryFactoryMeta.set(savedRemix.slug, {
        visibility,
        authorPlayerId,
        playCount: 0,
        remixCount: 0,
        createdAt: savedRemix.provenance.createdAt || now,
        updatedAt: now,
      });
    }
    invalidateStudioGamesFeedCache();

    return c.json(
      {
        remixed: true,
        slug: savedRemix.slug,
        visibility,
        playUrl: `/arcade/play/${savedRemix.slug}`,
        feedUrl: visibility === 'public' ? `/?g=${savedRemix.slug}` : null,
        report,
        package: savedRemix,
      },
      201
    );
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Remix failed.' }, 400);
  }
});

// ==================== Phase 3 & 4: /api/studio/projects, /registries, /ai/project-edit ====================
const VALID_REGISTRIES = new Set<StudioRegistryKind>([
  'world',
  'entity',
  'material',
  'fx',
  'ui_theme',
]);

interface StudioProjectRow {
  id: string;
  slug: string;
  base_game_id: string;
  title: string;
  author_name: string;
  kind: string;
  visibility: 'public' | 'unlisted';
  revision: number;
  parent_project_id: string | null;
  manifest_json: string;
  changes_summary: string;
  created_at: number;
  updated_at: number;
}

interface StudioRevisionRow {
  id: string;
  project_id: string;
  revision: number;
  label: string;
  manifest_json: string;
  author_name: string;
  created_at: number;
}

interface StudioAssetVersionRow {
  id: string;
  registry: StudioRegistryKind;
  asset_id: string;
  version: number;
  name: string;
  source_game_id: string;
  author_name: string;
  payload_json: string;
  created_at: number;
}

function mapCloudProjectRow(row: StudioProjectRow): CloudStudioProjectRecord {
  return {
    id: row.id,
    slug: row.slug,
    baseGameId: row.base_game_id,
    title: row.title,
    author: row.author_name,
    kind: row.kind,
    visibility: row.visibility === 'unlisted' ? 'unlisted' : 'public',
    revision: Number(row.revision) || 1,
    parentProjectId: row.parent_project_id,
    manifest: JSON.parse(row.manifest_json) as StudioProjectManifest,
    changesSummary: row.changes_summary || '',
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function mapCloudRevisionRow(row: StudioRevisionRow): CloudStudioRevisionRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    revision: Number(row.revision) || 1,
    label: row.label,
    manifest: JSON.parse(row.manifest_json) as StudioProjectManifest,
    author: row.author_name,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function mapCloudAssetVersionRow(row: StudioAssetVersionRow): CloudAssetVersionRecord {
  return {
    id: row.id,
    registry: row.registry,
    assetId: row.asset_id,
    version: Number(row.version) || 1,
    name: row.name,
    sourceGameId: row.source_game_id,
    author: row.author_name,
    payload: JSON.parse(row.payload_json) as Record<string, unknown>,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function sanitizeManifestForCloud(
  raw: unknown,
  author: string,
  titleOverride?: string
): StudioProjectManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('manifest object is required.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    throw new Error('manifest.schemaVersion must be 1.');
  }
  if (typeof obj.baseGameId !== 'string' || !obj.baseGameId.trim()) {
    throw new Error('manifest.baseGameId is required.');
  }
  if (!Array.isArray(obj.slots) || obj.slots.length === 0) {
    throw new Error('manifest.slots must be a non-empty array.');
  }

  const baseGameId = obj.baseGameId.trim().slice(0, 48);
  const title = (
    titleOverride?.trim() ||
    (typeof obj.title === 'string' && obj.title.trim()) ||
    baseGameId
  ).slice(0, 64);

  const baseline = getStudioProjectById(baseGameId);
  const rawProv =
    obj.provenance && typeof obj.provenance === 'object'
      ? (obj.provenance as Record<string, unknown>)
      : {};

  return {
    schemaVersion: 1,
    projectId: typeof obj.projectId === 'string' ? obj.projectId.trim().slice(0, 64) : `cloud:${baseGameId}`,
    baseGameId,
    kind:
      obj.kind === 'factory_v2' || obj.kind === 'studio_v1' || obj.kind === 'adapted_native'
        ? obj.kind
        : baseline?.kind ?? 'adapted_native',
    title,
    category:
      typeof obj.category === 'string' && obj.category.trim()
        ? (obj.category.trim() as StudioProjectManifest['category'])
        : baseline?.category ?? 'arcade',
    subgenre:
      typeof obj.subgenre === 'string' && obj.subgenre.trim()
        ? obj.subgenre.trim().slice(0, 48)
        : baseline?.subgenre ?? 'Studio Remix',
    route:
      typeof obj.route === 'string' && obj.route.trim()
        ? obj.route.trim().slice(0, 120)
        : baseline?.route ?? `/arcade/${baseGameId}`,
    iconKey:
      typeof obj.iconKey === 'string' && obj.iconKey.trim()
        ? obj.iconKey.trim().slice(0, 48)
        : baseline?.iconKey ?? baseGameId,
    gradient:
      Array.isArray(obj.gradient) && obj.gradient.length >= 2
        ? [String(obj.gradient[0]), String(obj.gradient[1])]
        : baseline?.gradient ?? ['#2BE4FF', '#9B83FF'],
    rendererFamily:
      obj.rendererFamily === 'factory_dual' ||
      obj.rendererFamily === 'canvas2d' ||
      obj.rendererFamily === 'three3d' ||
      obj.rendererFamily === 'dom_svg'
        ? obj.rendererFamily
        : baseline?.rendererFamily ?? 'canvas2d',
    editability:
      obj.editability === 'native_editable' ||
      obj.editability === 'adapted_editable' ||
      obj.editability === 'reference_only'
        ? obj.editability
        : baseline?.editability ?? 'adapted_editable',
    provenance: {
      sourceGameId:
        typeof rawProv.sourceGameId === 'string' && rawProv.sourceGameId.trim()
          ? rawProv.sourceGameId.trim()
          : baseGameId,
      parentProjectId:
        typeof rawProv.parentProjectId === 'string' && rawProv.parentProjectId.trim()
          ? rawProv.parentProjectId.trim()
          : baseline?.projectId,
      author,
      isOfficialBaseline: false,
      pilotWave:
        rawProv.pilotWave === 'mvp_pilot' ||
        rawProv.pilotWave === 'wave_a' ||
        rawProv.pilotWave === 'wave_b' ||
        rawProv.pilotWave === 'wave_c' ||
        rawProv.pilotWave === 'factory_native'
          ? rawProv.pilotWave
          : baseline?.provenance.pilotWave ?? 'mvp_pilot',
    },
    slots: obj.slots as StudioProjectManifest['slots'],
    pinnedSnapshots:
      obj.pinnedSnapshots && typeof obj.pinnedSnapshots === 'object'
        ? (obj.pinnedSnapshots as Record<string, unknown>)
        : {},
    summary:
      typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim().slice(0, 220)
        : baseline?.summary ?? `${title} Studio Remix`,
  };
}

creatorStudioRouter.get('/projects', async (c) => {
  const baseGameId = c.req.query('baseGameId')?.trim().toLowerCase() ?? '';
  const editability = c.req.query('editability')?.trim().toLowerCase() ?? 'all';
  const renderer = c.req.query('renderer')?.trim().toLowerCase() ?? 'all';
  const category = c.req.query('category')?.trim().toLowerCase() ?? 'all';
  const query = c.req.query('q')?.trim().toLowerCase() ?? '';

  const baselines = listStudioProjects({
    editability: editability === 'all' ? undefined : editability,
    renderer: renderer === 'all' ? undefined : renderer,
    category: category === 'all' ? undefined : category,
    query: query || undefined,
  }).filter((p) => !baseGameId || p.baseGameId.toLowerCase() === baseGameId);

  let cloudList: CloudStudioProjectRecord[] = [];
  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM studio_projects ORDER BY updated_at DESC LIMIT 80'
      ).all<StudioProjectRow>();
      cloudList = results.map((r) => mapCloudProjectRow(r));
    } catch {
      cloudList = [];
    }
  } else {
    cloudList = Array.from(memoryStudioProjects.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
  }

  const filteredCloud = cloudList.filter((cp) => {
    if (baseGameId && cp.baseGameId.toLowerCase() !== baseGameId) return false;
    if (editability !== 'all' && cp.manifest.editability !== editability) return false;
    if (category !== 'all' && cp.manifest.category !== category) return false;
    if (query) {
      const hay = `${cp.title} ${cp.slug} ${cp.baseGameId} ${cp.author}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return c.json({
    total: baselines.length + filteredCloud.length,
    projects: baselines,
    cloudProjects: filteredCloud,
  });
});

creatorStudioRouter.get('/projects/:idOrSlug', async (c) => {
  const idOrSlug = decodeURIComponent(c.req.param('idOrSlug')).trim().toLowerCase();
  if (!idOrSlug || idOrSlug.length > 96) {
    return c.json({ error: 'Invalid project identifier.' }, 400);
  }

  if (c.env?.DB) {
    try {
      const row = await c.env.DB.prepare(
        'SELECT * FROM studio_projects WHERE slug = ? OR id = ? LIMIT 1'
      )
        .bind(idOrSlug, idOrSlug)
        .first<StudioProjectRow>();
      if (row) {
        const mapped = mapCloudProjectRow(row);
        const { results } = await c.env.DB.prepare(
          'SELECT * FROM studio_project_revisions WHERE project_id = ? ORDER BY revision DESC LIMIT 30'
        )
          .bind(mapped.id)
          .all<StudioRevisionRow>();
        return c.json({
          project: mapped.manifest,
          slug: mapped.slug,
          revision: mapped.revision,
          isBaseline: false,
          cloudRecord: mapped,
          revisions: results.map(mapCloudRevisionRow),
        });
      }
    } catch {
      // Fall through cleanly to catalog lookup
    }
  } else {
    const cloud =
      memoryStudioProjects.get(idOrSlug) ??
      Array.from(memoryStudioProjects.values()).find((p) => p.id.toLowerCase() === idOrSlug);
    if (cloud) {
      const revs = [...(memoryStudioProjectRevisions.get(cloud.id) ?? [])].sort(
        (a, b) => b.revision - a.revision
      );
      return c.json({
        project: cloud.manifest,
        slug: cloud.slug,
        revision: cloud.revision,
        isBaseline: false,
        cloudRecord: cloud,
        revisions: revs,
      });
    }
  }

  const baseline = getStudioProjectById(idOrSlug);
  if (!baseline) {
    return c.json({ error: 'Studio project not found.' }, 404);
  }
  return c.json({
    project: baseline,
    slug: baseline.projectId,
    revision: 1,
    isBaseline: true,
    cloudRecord: null,
    revisions: [],
  });
});

creatorStudioRouter.post('/projects', async (c) => {
  try {
    const body = await readJsonBody(c, MAX_BODY_BYTES);
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 32)
        : 'Creator';
    const rawManifest = body.manifest ?? body.project;
    const requestedSlug =
      typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';

    if (
      requestedSlug.startsWith('game:') ||
      requestedSlug.startsWith('factory:') ||
      (requestedSlug && getStudioProjectById(requestedSlug)?.provenance.isOfficialBaseline)
    ) {
      return c.json(
        { error: 'Official baseline projects are immutable; provide a remix slug or omit slug to fork.' },
        403
      );
    }

    const sanitized = sanitizeManifestForCloud(
      rawManifest,
      author,
      typeof body.title === 'string' ? body.title : undefined
    );
    const baselineMatch = STUDIO_PROJECT_CATALOG.find(
      (b) => b.projectId.toLowerCase() === requestedSlug
    );
    if (baselineMatch) {
      return c.json({ error: 'Cannot overwrite official baseline project.' }, 403);
    }

    const slug =
      requestedSlug && isValidSlug(requestedSlug)
        ? requestedSlug
        : slugifyName(`${sanitized.baseGameId}-${sanitized.title}`, 'remix');
    if (!isValidSlug(slug)) {
      return c.json({ error: 'Invalid remix slug.' }, 400);
    }

    const changesSummary =
      typeof body.changesSummary === 'string'
        ? body.changesSummary.trim().slice(0, 200)
        : sanitized.slots
            .filter((s) => s.activeRef)
            .map((s) => `${s.label} -> ${s.activeRef!.assetId}`)
            .join(' · ') || 'Studio remix snapshot';
    const visibility = normalizeStudioVisibility(body.visibility, 'private');
    const authorPlayerId = await resolveCreatorPlayerId(c);
    const now = Date.now();

    if (c.env?.DB) {
      const existing = await c.env.DB.prepare(
        'SELECT id, revision, created_at FROM studio_projects WHERE slug = ?'
      )
        .bind(slug)
        .first<{ id: string; revision: number; created_at: number }>();

      const projectId = existing?.id ?? `sprj_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const nextRevision = (Number(existing?.revision) || 0) + 1;
      const storedManifest: StudioProjectManifest = {
        ...sanitized,
        projectId: slug,
      };
      const manifestJson = JSON.stringify(storedManifest);
      const revId = `sprev_${projectId}_r${nextRevision}`;

      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO studio_projects
           (id, slug, base_game_id, title, author_name, author_player_id, kind, visibility, revision, parent_project_id, manifest_json, changes_summary, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(slug) DO UPDATE SET
             title = excluded.title,
             author_name = excluded.author_name,
             author_player_id = COALESCE(studio_projects.author_player_id, excluded.author_player_id),
             visibility = excluded.visibility,
             revision = excluded.revision,
             manifest_json = excluded.manifest_json,
             changes_summary = excluded.changes_summary,
             updated_at = excluded.updated_at`
        ).bind(
          projectId,
          slug,
          storedManifest.baseGameId,
          storedManifest.title,
          author,
          authorPlayerId,
          storedManifest.kind,
          visibility,
          nextRevision,
          storedManifest.provenance.parentProjectId ?? null,
          manifestJson,
          changesSummary,
          existing?.created_at ?? now,
          now
        ),
        c.env.DB.prepare(
          `INSERT INTO studio_project_revisions
           (id, project_id, revision, label, manifest_json, author_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          revId,
          projectId,
          nextRevision,
          changesSummary || `Revision v${nextRevision}`,
          manifestJson,
          author,
          now
        ),
      ]);

      return c.json(
        {
          saved: true,
          id: projectId,
          slug,
          revision: nextRevision,
          project: storedManifest,
          remixUrl: `${storedManifest.route}?studioProject=${encodeURIComponent(slug)}`,
        },
        201
      );
    }

    const existing = memoryStudioProjects.get(slug);
    const projectId =
      existing?.id ?? `sprj_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const nextRevision = (existing?.revision ?? 0) + 1;
    const storedManifest: StudioProjectManifest = {
      ...sanitized,
      projectId: slug,
    };

    const record: CloudStudioProjectRecord = {
      id: projectId,
      slug,
      baseGameId: storedManifest.baseGameId,
      title: storedManifest.title,
      author,
      kind: storedManifest.kind,
      visibility,
      revision: nextRevision,
      parentProjectId: storedManifest.provenance.parentProjectId ?? null,
      manifest: storedManifest,
      changesSummary,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    memoryStudioProjects.set(slug, record);
    const revs = memoryStudioProjectRevisions.get(projectId) ?? [];
    revs.push({
      id: `sprev_${projectId}_r${nextRevision}`,
      projectId,
      revision: nextRevision,
      label: changesSummary || `Revision v${nextRevision}`,
      manifest: storedManifest,
      author,
      createdAt: now,
    });
    memoryStudioProjectRevisions.set(projectId, revs);

    return c.json(
      {
        saved: true,
        id: projectId,
        slug,
        revision: nextRevision,
        project: storedManifest,
        remixUrl: `${storedManifest.route}?studioProject=${encodeURIComponent(slug)}`,
      },
      201
    );
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Project save failed.' }, 400);
  }
});

creatorStudioRouter.post('/projects/:slug/rollback', async (c) => {
  const slug = decodeURIComponent(c.req.param('slug')).trim().toLowerCase();
  if (!isValidSlug(slug)) {
    return c.json({ error: 'Invalid project slug.' }, 400);
  }
  try {
    const body = await readJsonBody(c);
    const targetRevision = Math.max(1, Math.floor(Number(body.revision) || 0));
    if (!targetRevision) {
      return c.json({ error: 'Valid target revision number is required.' }, 400);
    }
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 32)
        : 'Creator';
    const now = Date.now();

    if (c.env?.DB) {
      const current = await c.env.DB.prepare(
        'SELECT * FROM studio_projects WHERE slug = ?'
      )
        .bind(slug)
        .first<StudioProjectRow>();
      if (!current) return c.json({ error: 'Cloud project not found.' }, 404);

      const targetRow = await c.env.DB.prepare(
        'SELECT * FROM studio_project_revisions WHERE project_id = ? AND revision = ?'
      )
        .bind(current.id, targetRevision)
        .first<StudioRevisionRow>();
      if (!targetRow) return c.json({ error: `Revision v${targetRevision} not found.` }, 404);

      const nextRevision = Number(current.revision) + 1;
      const label = `Rollback to v${targetRevision}`;
      const revId = `sprev_${current.id}_r${nextRevision}`;

      await c.env.DB.batch([
        c.env.DB.prepare(
          'UPDATE studio_projects SET revision = ?, manifest_json = ?, changes_summary = ?, updated_at = ? WHERE id = ?'
        ).bind(nextRevision, targetRow.manifest_json, label, now, current.id),
        c.env.DB.prepare(
          `INSERT INTO studio_project_revisions
           (id, project_id, revision, label, manifest_json, author_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(revId, current.id, nextRevision, label, targetRow.manifest_json, author, now),
      ]);

      return c.json({
        rolledBack: true,
        slug,
        revision: nextRevision,
        restoredFrom: targetRevision,
        project: JSON.parse(targetRow.manifest_json) as StudioProjectManifest,
      });
    }

    const current = memoryStudioProjects.get(slug);
    if (!current) return c.json({ error: 'Cloud project not found.' }, 404);
    const revs = memoryStudioProjectRevisions.get(current.id) ?? [];
    const targetRev = revs.find((r) => r.revision === targetRevision);
    if (!targetRev) return c.json({ error: `Revision v${targetRevision} not found.` }, 404);

    const nextRevision = current.revision + 1;
    const label = `Rollback to v${targetRevision}`;
    const restoredManifest = JSON.parse(JSON.stringify(targetRev.manifest)) as StudioProjectManifest;
    current.revision = nextRevision;
    current.manifest = restoredManifest;
    current.changesSummary = label;
    current.updatedAt = now;
    revs.push({
      id: `sprev_${current.id}_r${nextRevision}`,
      projectId: current.id,
      revision: nextRevision,
      label,
      manifest: restoredManifest,
      author,
      createdAt: now,
    });

    return c.json({
      rolledBack: true,
      slug,
      revision: nextRevision,
      restoredFrom: targetRevision,
      project: restoredManifest,
    });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Rollback failed.' }, 400);
  }
});

function listBuiltinRegistryItems(kind: StudioRegistryKind) {
  switch (kind) {
    case 'world':
      return STUDIO_WORLD_REGISTRY;
    case 'entity':
      return STUDIO_ENTITY_REGISTRY.filter((e) => e.registry === 'entity');
    case 'material':
      return STUDIO_ENTITY_REGISTRY.filter((e) => e.registry === 'material');
    case 'fx':
      return STUDIO_FX_REGISTRY;
    case 'ui_theme':
      return STUDIO_UI_REGISTRY;
  }
}

creatorStudioRouter.get('/registries/:kind', async (c) => {
  const kind = c.req.param('kind').trim().toLowerCase() as StudioRegistryKind;
  if (!VALID_REGISTRIES.has(kind)) {
    return c.json({ error: 'Invalid registry kind. Use world, entity, material, fx, or ui_theme.' }, 400);
  }
  const q = c.req.query('q')?.trim().toLowerCase() ?? '';
  const builtins = listBuiltinRegistryItems(kind);

  let cloudVersions: CloudAssetVersionRecord[] = [];
  if (c.env?.DB) {
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM studio_asset_versions WHERE registry = ? ORDER BY created_at DESC, version DESC LIMIT 100'
      )
        .bind(kind)
        .all<StudioAssetVersionRow>();
      cloudVersions = results.map(mapCloudAssetVersionRow);
    } catch {
      cloudVersions = [];
    }
  } else {
    for (const [key, list] of memoryStudioAssetVersions.entries()) {
      if (key.startsWith(`${kind}:`)) {
        cloudVersions.push(...list);
      }
    }
    cloudVersions.sort((a, b) => b.version - a.version || b.createdAt - a.createdAt);
  }

  const filteredBuiltins = q
    ? builtins.filter((item) => JSON.stringify(item).toLowerCase().includes(q))
    : builtins;
  const filteredCloud = q
    ? cloudVersions.filter((item) =>
        `${item.name} ${item.assetId} ${item.sourceGameId} ${item.author}`.toLowerCase().includes(q)
      )
    : cloudVersions;

  return c.json({
    kind,
    total: filteredBuiltins.length + filteredCloud.length,
    builtinCount: filteredBuiltins.length,
    cloudVersions: filteredCloud,
    items: filteredBuiltins,
  });
});

creatorStudioRouter.post('/registries/:kind', async (c) => {
  const kind = c.req.param('kind').trim().toLowerCase() as StudioRegistryKind;
  if (!VALID_REGISTRIES.has(kind)) {
    return c.json({ error: 'Invalid registry kind. Use world, entity, material, fx, or ui_theme.' }, 400);
  }
  try {
    const body = await readJsonBody(c, 50_000);
    const rawAssetId = typeof body.assetId === 'string' ? body.assetId.trim().toLowerCase() : '';
    const assetId =
      rawAssetId && isValidSlug(rawAssetId)
        ? rawAssetId
        : slugifyName(rawAssetId || (typeof body.name === 'string' ? body.name : ''), 'asset');
    if (!isValidSlug(assetId)) {
      return c.json({ error: 'Valid assetId is required.' }, 400);
    }
    const name =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 64)
        : assetId;
    const sourceGameId =
      typeof body.sourceGameId === 'string' && body.sourceGameId.trim()
        ? body.sourceGameId.trim().slice(0, 48)
        : 'gamepad-studio';
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 32)
        : 'Creator';
    const payload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : null;
    if (!payload) {
      return c.json({ error: 'payload object is required.' }, 400);
    }

    const now = Date.now();
    const versionPayload = { ...payload };

    if (c.env?.DB) {
      const row = await c.env.DB.prepare(
        'SELECT MAX(version) AS max_ver FROM studio_asset_versions WHERE registry = ? AND asset_id = ?'
      )
        .bind(kind, assetId)
        .first<{ max_ver: number | null }>();
      const baseMax = row?.max_ver ? Number(row.max_ver) : 1;
      const nextVersion = baseMax + 1;
      const id = `sav_${kind}_${assetId}_v${nextVersion}_${now.toString(36)}`;
      versionPayload.version = nextVersion;

      await c.env.DB.prepare(
        `INSERT INTO studio_asset_versions
         (id, registry, asset_id, version, name, source_game_id, author_name, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          kind,
          assetId,
          nextVersion,
          name,
          sourceGameId,
          author,
          JSON.stringify(versionPayload),
          now
        )
        .run();

      const record: CloudAssetVersionRecord = {
        id,
        registry: kind,
        assetId,
        version: nextVersion,
        name,
        sourceGameId,
        author,
        payload: versionPayload,
        createdAt: now,
      };
      return c.json({ saved: true, registry: kind, assetId, version: nextVersion, record }, 201);
    }

    const memKey = `${kind}:${assetId}`;
    const existingList = memoryStudioAssetVersions.get(memKey) ?? [];
    const baseMax = existingList.reduce((max, r) => Math.max(max, r.version), 1);
    const nextVersion = baseMax + 1;
    versionPayload.version = nextVersion;
    const record: CloudAssetVersionRecord = {
      id: `sav_${kind}_${assetId}_v${nextVersion}_${now.toString(36)}`,
      registry: kind,
      assetId,
      version: nextVersion,
      name,
      sourceGameId,
      author,
      payload: versionPayload,
      createdAt: now,
    };
    memoryStudioAssetVersions.set(memKey, [record, ...existingList]);
    return c.json({ saved: true, registry: kind, assetId, version: nextVersion, record }, 201);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Asset version publish failed.' }, 400);
  }
});

creatorStudioRouter.post('/ai/project-edit', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 500) {
      return c.json({ error: 'Prompt must be between 3 and 500 characters.' }, 400);
    }
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    let manifest =
      body.manifest && typeof body.manifest === 'object'
        ? (body.manifest as StudioProjectManifest)
        : undefined;
    if (!manifest && projectId) {
      if (c.env?.DB) {
        try {
          const row = await c.env.DB.prepare(
            'SELECT manifest_json FROM studio_projects WHERE slug = ? OR id = ? LIMIT 1'
          )
            .bind(projectId.toLowerCase(), projectId.toLowerCase())
            .first<{ manifest_json: string }>();
          if (row) {
            manifest = JSON.parse(row.manifest_json) as StudioProjectManifest;
          }
        } catch {
          // fall back below
        }
      }
      if (!manifest) {
        manifest = getStudioProjectById(projectId);
      }
      if (!manifest) {
        const cloud = memoryStudioProjects.get(projectId.toLowerCase());
        if (cloud) manifest = cloud.manifest;
      }
    }
    if (!manifest) {
      return c.json({ error: 'Target project manifest or valid projectId is required.' }, 404);
    }
    const author =
      typeof body.author === 'string' && body.author.trim()
        ? body.author.trim().slice(0, 32)
        : 'AI Director';
    const proposal = proposeProjectSlotEditFromPrompt(manifest, prompt, author);
    return c.json({ source: 'ai_director', ...proposal });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Project AI proposal failed.' }, 400);
  }
});

creatorStudioRouter.post('/ai/fx', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 400) {
      return c.json({ error: 'Prompt must be between 3 and 400 characters.' }, 400);
    }
    const baseFxId = typeof body.baseFxId === 'string' ? body.baseFxId.trim() : '';
    const baseFx = baseFxId ? STUDIO_FX_REGISTRY.find((f) => f.id === baseFxId) : undefined;
    const result = designDeterministicFxFromPrompt(prompt, baseFx);
    return c.json({ source: 'ai_director', ...result });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'FX design failed.' }, 400);
  }
});

creatorStudioRouter.post('/ai/ui-theme', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 400) {
      return c.json({ error: 'Prompt must be between 3 and 400 characters.' }, 400);
    }
    const baseUiId = typeof body.baseUiId === 'string' ? body.baseUiId.trim() : '';
    const baseUi = baseUiId ? STUDIO_UI_REGISTRY.find((u) => u.id === baseUiId) : undefined;
    const result = designDeterministicUiThemeFromPrompt(prompt, baseUi);
    return c.json({ source: 'ai_director', ...result });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'UI theme design failed.' }, 400);
  }
});

// ============================================================================
// JuiceKit Pro 0.1.2 — 23-Template Library, Blueprint Planner & Protected Proxy
// ============================================================================
creatorStudioRouter.get('/juicekit/templates', async (c) => {
  const origin = resolveJuiceKitOrigin(c.env?.JUICEKIT_API_ORIGIN);
  const [quota, templates, components] = await Promise.all([
    getFullAiQuotaSnapshot(c),
    fetchJuiceKitTemplateIndex(origin),
    fetchJuiceKitComponentIndex(origin),
  ]);
  const freeCount = templates.filter((t) => t.tier === 'free').length;
  const proCount = templates.filter((t) => t.tier === 'pro').length;
  return c.json({
    origin,
    version: '0.1.2',
    total: templates.length,
    freeCount,
    proCount,
    canUseProTemplates: quota.hasCreatorPass,
    tier: quota.tier,
    templates,
    components,
  });
});

creatorStudioRouter.post('/juicekit/plan', async (c) => {
  try {
    const body = await readJsonBody(c);
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 3 || prompt.length > 1500) {
      return c.json({ error: 'Prompt must be between 3 and 1500 characters.' }, 400);
    }
    const quota = await getFullAiQuotaSnapshot(c);
    const origin = resolveJuiceKitOrigin(c.env?.JUICEKIT_API_ORIGIN);
    const result = planJuiceKitBlueprintServer({
      prompt,
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 80) : undefined,
      gameId: typeof body.gameId === 'string' ? body.gameId.trim().slice(0, 64) : undefined,
      freeOnly: Boolean(body.freeOnly),
      answers:
        body.answers && typeof body.answers === 'object'
          ? (body.answers as Record<string, string | string[]>)
          : undefined,
      canUsePro: quota.hasCreatorPass,
      origin,
    });
    return c.json(result);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Blueprint planning failed.' }, 400);
  }
});

creatorStudioRouter.get('/juicekit/templates/:id', async (c) => {
  const id = c.req.param('id') || '';
  const quota = await getFullAiQuotaSnapshot(c);
  const origin = resolveJuiceKitOrigin(c.env?.JUICEKIT_API_ORIGIN);
  const result = await fetchProtectedTemplateManifest({
    id,
    canUsePro: quota.hasCreatorPass,
    proKey: c.env?.JUICEKIT_PRO_KEY,
    origin,
  });
  return c.json(result.body, result.status as 200 | 400 | 403 | 404 | 502 | 503);
});

export { encodeBytesToBase64 };
