import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import { hasPlatformPerk, verifyCritterlinkStage } from '@crickiq/game-engine';
import type { Env } from './db';
import { resolveVerifiedPlayer } from './session-auth';
import { getActivePlayerPasses } from './wallet';

export const FREE_CLOUD_UGC_LIMIT = 2;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const ALLOWED_UGC_GAME_IDS = new Set([
  'golf',
  'ricochet',
  'horde',
  'carrom',
  'orbit',
  'slice',
  'classic_ludo',
  'ludo',
  'merge',
  'stack',
  'critterlink',
]);

export interface CloudUgcLevelDTO {
  id: string;
  playerId: string;
  gameId: string;
  title: string;
  authorName: string;
  payload: Record<string, unknown>;
  verified: boolean;
  verifiedMetric: number | null;
  isPublic: boolean;
  playsCount: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
}

const memoryUgcLevels = new Map<string, CloudUgcLevelDTO>();

export function resetMemoryUgcStore(): void {
  memoryUgcLevels.clear();
}

function rowToDto(r: any): CloudUgcLevelDTO {
  let payload: Record<string, unknown> = {};
  try {
    payload = typeof r.payload_json === 'string' ? JSON.parse(r.payload_json) : (r.payload_json || {});
  } catch {
    payload = {};
  }
  return {
    id: String(r.id),
    playerId: String(r.player_id),
    gameId: String(r.game_id),
    title: String(r.title || 'Untitled Creation'),
    authorName: String(r.author_name || 'Creator'),
    payload,
    verified: Boolean(r.verified),
    verifiedMetric: r.verified_metric !== null && r.verified_metric !== undefined ? Number(r.verified_metric) : null,
    isPublic: Boolean(r.is_public),
    playsCount: Number(r.plays_count || 0),
    likesCount: Number(r.likes_count || 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function listCommunityUgcLevels(
  options: { gameId?: string; limit?: number } = {},
  db?: D1Database
): Promise<CloudUgcLevelDTO[]> {
  const limit = Math.max(1, Math.min(50, options.limit || 24));
  const gameFilter = options.gameId && ALLOWED_UGC_GAME_IDS.has(options.gameId) ? options.gameId : null;

  if (db) {
    try {
      const sql = gameFilter
        ? `SELECT id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
                  is_public, plays_count, likes_count, created_at, updated_at
           FROM ugc_levels
           WHERE is_public = 1 AND game_id = ?
           ORDER BY plays_count DESC, updated_at DESC
           LIMIT ?`
        : `SELECT id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
                  is_public, plays_count, likes_count, created_at, updated_at
           FROM ugc_levels
           WHERE is_public = 1
           ORDER BY plays_count DESC, updated_at DESC
           LIMIT ?`;
      const stmt = gameFilter ? db.prepare(sql).bind(gameFilter, limit) : db.prepare(sql).bind(limit);
      const res = await stmt.all<any>();
      return (res.results || []).map(rowToDto);
    } catch (err) {
      console.error('[UGC] Failed to list community levels from D1:', err);
    }
  }

  return Array.from(memoryUgcLevels.values())
    .filter((lvl) => lvl.isPublic && (!gameFilter || lvl.gameId === gameFilter))
    .sort((a, b) => b.playsCount - a.playsCount || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export async function listPlayerCloudUgcLevels(
  playerId: string,
  db?: D1Database
): Promise<CloudUgcLevelDTO[]> {
  if (db) {
    try {
      const res = await db
        .prepare(
          `SELECT id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
                  is_public, plays_count, likes_count, created_at, updated_at
           FROM ugc_levels
           WHERE player_id = ?
           ORDER BY updated_at DESC
           LIMIT 100`
        )
        .bind(playerId)
        .all<any>();
      return (res.results || []).map(rowToDto);
    } catch (err) {
      console.error('[UGC] Failed to list player levels from D1:', err);
    }
  }

  return Array.from(memoryUgcLevels.values())
    .filter((lvl) => lvl.playerId === playerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 100);
}

export const ugcRouter = new Hono<{ Bindings: Env }>();

// GET /api/ugc/community - Browse public verified community levels (zero auth required)
ugcRouter.get('/community', async (c) => {
  const game = (c.req.query('game') || '').trim().toLowerCase();
  const limit = Number(c.req.query('limit') || 24);
  const levels = await listCommunityUgcLevels({ gameId: game || undefined, limit }, c.env?.DB);
  return c.json({
    levels: levels.map((lvl) => ({
      id: lvl.id,
      gameId: lvl.gameId,
      title: lvl.title,
      authorName: lvl.authorName,
      payload: lvl.payload,
      verified: lvl.verified,
      verifiedMetric: lvl.verifiedMetric,
      playsCount: lvl.playsCount,
      likesCount: lvl.likesCount,
      updatedAt: lvl.updatedAt,
    })),
  });
});

// GET /api/ugc/mine - Authenticated player's cloud-synced Creator Studio levels
ugcRouter.get('/mine', async (c) => {
  const auth = await resolveVerifiedPlayer(c, { requireGoogle: true });
  if (!auth.ok) {
    return c.json({ error: auth.error, requiresAuth: auth.requiresAuth }, auth.status);
  }
  const levels = await listPlayerCloudUgcLevels(auth.session.playerId, c.env?.DB);
  return c.json({ levels });
});

// POST /api/ugc/levels - Upsert a Creator Studio level (free cap = 2, Creator Pass = unlimited + public gallery)
ugcRouter.post('/levels', async (c) => {
  const auth = await resolveVerifiedPlayer(c, { requireGoogle: true });
  if (!auth.ok) {
    return c.json({ error: auth.error, requiresAuth: auth.requiresAuth }, auth.status);
  }

  const playerId = auth.session.playerId;
  const db = c.env?.DB;
  const body = await c.req.json().catch(() => ({}));

  const rawGameId = String(body.gameId || '').trim().toLowerCase();
  if (!ALLOWED_UGC_GAME_IDS.has(rawGameId)) {
    return c.json({ error: 'Unsupported Creator Studio gameId.' }, 400);
  }

  const title = String(body.title || '').trim().slice(0, 40);
  if (!title) {
    return c.json({ error: 'title is required.' }, 400);
  }

  if (!body.payload || typeof body.payload !== 'object') {
    return c.json({ error: 'payload object is required.' }, 400);
  }

  const payloadJson = JSON.stringify(body.payload);
  if (payloadJson.length > MAX_PAYLOAD_BYTES) {
    return c.json({ error: 'Level payload exceeds 64 KB limit.' }, 400);
  }

  const isPublic = Boolean(body.isPublic);
  const activePasses = await getActivePlayerPasses(playerId, db);
  const hasUnlimitedCreator = hasPlatformPerk(activePasses, 'unlimited_ugc');

  if (isPublic && !hasUnlimitedCreator) {
    return c.json(
      {
        error: 'CREATOR_PASS_REQUIRED',
        message: 'Unlock Creator Pass or GamePad VIP to publish levels to the public Community Gallery.',
      },
      403
    );
  }

  const rawId = String(body.id || '').trim();
  const levelId =
    /^[a-zA-Z0-9_-]{6,80}$/.test(rawId)
      ? rawId
      : `ugc_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const authorName = String(body.authorName || 'Creator').trim().slice(0, 24) || 'Creator';
  let verified = Boolean(body.verified);
  let verifiedMetric =
    typeof body.verifiedMetric === 'number' && Number.isFinite(body.verifiedMetric)
      ? body.verifiedMetric
      : null;

  if (rawGameId === 'critterlink') {
    const check = verifyCritterlinkStage(body.payload);
    if (!check.valid) {
      return c.json(
        { error: 'INVALID_JOURNEY_STORY', details: check.errors },
        400,
      );
    }
    verified = true;
    verifiedMetric = check.totalPar;
  }
  const now = new Date().toISOString();

  const existingLevels = await listPlayerCloudUgcLevels(playerId, db);
  const existing = existingLevels.find((l) => l.id === levelId);
  if (!existing && !hasUnlimitedCreator && existingLevels.length >= FREE_CLOUD_UGC_LIMIT) {
    return c.json(
      {
        error: 'CREATOR_PASS_REQUIRED',
        limit: FREE_CLOUD_UGC_LIMIT,
        message: 'Free accounts can sync up to 2 Creator Studio levels. Unlock Creator Pass for unlimited cloud storage!',
      },
      403
    );
  }

  const dto: CloudUgcLevelDTO = {
    id: levelId,
    playerId,
    gameId: rawGameId,
    title,
    authorName,
    payload: body.payload as Record<string, unknown>,
    verified,
    verifiedMetric,
    isPublic,
    playsCount: existing?.playsCount ?? 0,
    likesCount: existing?.likesCount ?? 0,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  if (db) {
    await db
      .prepare(
        `INSERT INTO ugc_levels (
           id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
           is_public, plays_count, likes_count, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           author_name = excluded.author_name,
           payload_json = excluded.payload_json,
           verified = excluded.verified,
           verified_metric = excluded.verified_metric,
           is_public = excluded.is_public,
           updated_at = excluded.updated_at
         WHERE ugc_levels.player_id = excluded.player_id`
      )
      .bind(
        dto.id,
        dto.playerId,
        dto.gameId,
        dto.title,
        dto.authorName,
        payloadJson,
        dto.verified ? 1 : 0,
        dto.verifiedMetric,
        dto.isPublic ? 1 : 0,
        dto.playsCount,
        dto.likesCount,
        dto.createdAt,
        dto.updatedAt
      )
      .run();
  } else {
    memoryUgcLevels.set(dto.id, dto);
  }

  return c.json({ ok: true, level: dto });
});

// GET /api/ugc/levels/:id - Fetch a single public (or owned) Creator Studio level/story
ugcRouter.get('/levels/:id', async (c) => {
  const levelId = c.req.param('id');
  const db = c.env?.DB;
  if (db) {
    try {
      const row = await db
        .prepare(
          `SELECT id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
                  is_public, plays_count, likes_count, created_at, updated_at
           FROM ugc_levels WHERE id = ? AND is_public = 1 LIMIT 1`
        )
        .bind(levelId)
        .first<any>();
      if (!row) return c.json({ error: 'Story not found.' }, 404);
      return c.json({ level: rowToDto(row) });
    } catch (err) {
      console.error('[UGC] Failed to read level by id:', err);
    }
  }
  const existing = memoryUgcLevels.get(levelId);
  if (!existing || !existing.isPublic) {
    return c.json({ error: 'Story not found.' }, 404);
  }
  return c.json({ level: existing });
});

export async function saveVerifiedJourneyStory(opts: {
  playerId: string;
  authorName: string;
  title: string;
  payload: Record<string, unknown>;
  isPublic?: boolean;
  db?: D1Database;
}): Promise<CloudUgcLevelDTO> {
  const check = verifyCritterlinkStage(opts.payload);
  if (!check.valid) {
    throw new Error(`Invalid journey story: ${check.errors.join('; ')}`);
  }
  const now = new Date().toISOString();
  const id = `ugc_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const dto: CloudUgcLevelDTO = {
    id,
    playerId: opts.playerId,
    gameId: 'critterlink',
    title: opts.title.trim().slice(0, 40) || 'Woodland Journey',
    authorName: opts.authorName.trim().slice(0, 24) || 'AI Director',
    payload: opts.payload,
    verified: true,
    verifiedMetric: check.totalPar,
    isPublic: opts.isPublic ?? true,
    playsCount: 0,
    likesCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  if (opts.db) {
    await opts.db
      .prepare(
        `INSERT INTO ugc_levels (
           id, player_id, game_id, title, author_name, payload_json, verified, verified_metric,
           is_public, plays_count, likes_count, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        dto.id,
        dto.playerId,
        dto.gameId,
        dto.title,
        dto.authorName,
        JSON.stringify(dto.payload),
        1,
        dto.verifiedMetric,
        dto.isPublic ? 1 : 0,
        0,
        0,
        dto.createdAt,
        dto.updatedAt,
      )
      .run();
  } else {
    memoryUgcLevels.set(dto.id, dto);
  }
  return dto;
}

// DELETE /api/ugc/levels/:id - Delete an owned cloud-synced level
ugcRouter.delete('/levels/:id', async (c) => {
  const auth = await resolveVerifiedPlayer(c, { requireGoogle: true });
  if (!auth.ok) {
    return c.json({ error: auth.error, requiresAuth: auth.requiresAuth }, auth.status);
  }

  const levelId = c.req.param('id');
  const db = c.env?.DB;

  if (db) {
    const res = await db
      .prepare('DELETE FROM ugc_levels WHERE id = ? AND player_id = ?')
      .bind(levelId, auth.session.playerId)
      .run();
    if (!res.meta?.changes) {
      return c.json({ error: 'Level not found or not owned by you.' }, 404);
    }
    return c.json({ ok: true, deletedId: levelId });
  }

  const existing = memoryUgcLevels.get(levelId);
  if (!existing || existing.playerId !== auth.session.playerId) {
    return c.json({ error: 'Level not found or not owned by you.' }, 404);
  }
  memoryUgcLevels.delete(levelId);
  return c.json({ ok: true, deletedId: levelId });
});

// POST /api/ugc/levels/:id/play - Increment play counter for a Community Gallery level
ugcRouter.post('/levels/:id/play', async (c) => {
  const levelId = c.req.param('id');
  const db = c.env?.DB;

  if (db) {
    await db
      .prepare('UPDATE ugc_levels SET plays_count = plays_count + 1 WHERE id = ? AND is_public = 1')
      .bind(levelId)
      .run();
    return c.json({ ok: true });
  }

  const existing = memoryUgcLevels.get(levelId);
  if (existing && existing.isPublic) {
    existing.playsCount += 1;
  }
  return c.json({ ok: true });
});
