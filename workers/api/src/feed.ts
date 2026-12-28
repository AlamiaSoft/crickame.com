/**
 * TikTok-Style Vertical Feed & Social API Service
 *
 * - GET  /api/feed                  Ranked vertical feed (for-you | following | trending)
 * - POST /api/feed/event            Feed telemetry (impression | play_start | complete)
 * - POST /api/social/like           Toggle game like
 * - POST /api/social/bookmark       Toggle game bookmark
 * - POST /api/social/follow         Toggle creator follow
 * - GET  /api/social/comments/:id   List published comments for a game
 * - POST /api/social/comments/:id   Create sanitized comment (blocked in Kids-Safe mode)
 * - POST /api/social/report         Report & hide game from viewer's feed
 */

import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import {
  canonicalizeGameId,
  getAllFeedEligibleGames,
  getGameOrientationPolicy,
  isKidsIsolatedGame,
} from '@crickiq/game-engine';
import type {
  FeedGameCardDTO,
  FeedResponseDTO,
  FeedTab,
  FeedTelemetryEventType,
  GameCommentDTO,
} from '@crickiq/shared';
import type { Env } from './db';
import { resolveVerifiedPlayer } from './session-auth';

interface MemComment {
  id: string;
  gameId: string;
  playerId: string;
  authorName: string;
  authorHandle: string;
  avatarUrl: string | null;
  text: string;
  status: 'published' | 'hidden';
  createdAt: string;
}

interface MemReport {
  id: string;
  gameId: string;
  reporterPlayerId: string;
  reason: string;
  details: string | null;
  createdAt: string;
}

const memLikes = new Map<string, Set<string>>(); // gameId -> Set<playerId>
const memBookmarks = new Map<string, Set<string>>(); // gameId -> Set<playerId>
const memFollows = new Map<string, Set<string>>(); // creatorHandle -> Set<playerId>
const memComments = new Map<string, MemComment[]>(); // gameId -> MemComment[]
const memReports = new Map<string, MemReport>(); // `${gameId}:${playerId}` -> MemReport
const memPlays = new Map<string, number>(); // gameId -> play_start count
const memPlayerPlays = new Map<string, Set<string>>(); // playerId -> Set<gameId>

export function resetMemoryFeedSocialStore(): void {
  memLikes.clear();
  memBookmarks.clear();
  memFollows.clear();
  memComments.clear();
  memReports.clear();
  memPlays.clear();
  memPlayerPlays.clear();
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function normalizeHandle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '');
  if (cleaned.length < 2 || cleaned.length > 32) return null;
  return `@${cleaned}`;
}

function sanitizeCommentText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const stripped = raw
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length === 0 || stripped.length > 240) return null;
  return stripped;
}

function sanitizeDetails(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const stripped = raw
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
  return stripped.length > 0 ? stripped : null;
}

function normalizeGameSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,64}$/.test(trimmed)) return null;
  return canonicalizeGameId(trimmed);
}

function isKidsSafeRequest(c: { req: { header: (k: string) => string | undefined } }): boolean {
  const hdr = c.req.header('X-Kids-Safe');
  return hdr === '1' || hdr === 'true';
}

function isBlockedKidsGame(gameId: string): boolean {
  return isKidsIsolatedGame(gameId);
}

async function resolveViewerId(c: {
  env?: Env;
  req: { header: (k: string) => string | undefined };
}): Promise<string | null> {
  try {
    const verified = await resolveVerifiedPlayer(c as any);
    if (verified.ok && verified.session?.playerId) return verified.session.playerId;
  } catch {
    // Fall back to explicit X-Player-ID for anonymous guest interactions
  }
  const headerId = (c.req.header('X-Player-ID') || '').trim();
  if (/^[a-zA-Z0-9_-]{4,80}$/.test(headerId)) return headerId;
  return null;
}

function resolveDisplayAuthor(c: {
  req: { header: (k: string) => string | undefined };
}, playerId: string): { authorName: string; authorHandle: string } {
  const rawNick = (c.req.header('X-Player-Nickname') || '').trim();
  const safeName = rawNick
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 32);
  const authorName = safeName || 'Player';
  const slug = safeName
    ? safeName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18)
    : playerId.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(-8);
  const authorHandle = `@${slug || 'player'}`;
  return { authorName, authorHandle };
}

interface FeedAggregation {
  likesCount: Map<string, number>;
  bookmarksCount: Map<string, number>;
  commentsCount: Map<string, number>;
  playsCount: Map<string, number>;
  likedIds: Set<string>;
  bookmarkedIds: Set<string>;
  followedHandles: Set<string>;
  reportedIds: Set<string>;
  playedIds: Set<string>;
}

async function loadFeedAggregation(
  db: D1Database | undefined,
  viewerId: string | null
): Promise<FeedAggregation> {
  const agg: FeedAggregation = {
    likesCount: new Map(),
    bookmarksCount: new Map(),
    commentsCount: new Map(),
    playsCount: new Map(),
    likedIds: new Set(),
    bookmarkedIds: new Set(),
    followedHandles: new Set(),
    reportedIds: new Set(),
    playedIds: new Set(),
  };

  if (db) {
    try {
      const queries: Array<Promise<any>> = [
        db
          .prepare(`SELECT game_id, COUNT(*) AS cnt FROM game_likes GROUP BY game_id`)
          .all<{ game_id: string; cnt: number }>(),
        db
          .prepare(`SELECT game_id, COUNT(*) AS cnt FROM game_bookmarks GROUP BY game_id`)
          .all<{ game_id: string; cnt: number }>(),
        db
          .prepare(
            `SELECT game_id, COUNT(*) AS cnt FROM game_comments WHERE status = 'published' GROUP BY game_id`
          )
          .all<{ game_id: string; cnt: number }>(),
        db
          .prepare(
            `SELECT game_id, COUNT(*) AS cnt FROM game_feed_events WHERE event_type = 'play_start' GROUP BY game_id`
          )
          .all<{ game_id: string; cnt: number }>(),
        db
          .prepare(`SELECT game_id, COUNT(*) AS cnt FROM player_score_records GROUP BY game_id`)
          .all<{ game_id: string; cnt: number }>(),
      ];

      if (viewerId) {
        queries.push(
          db
            .prepare(`SELECT game_id FROM game_likes WHERE player_id = ?`)
            .bind(viewerId)
            .all<{ game_id: string }>(),
          db
            .prepare(`SELECT game_id FROM game_bookmarks WHERE player_id = ?`)
            .bind(viewerId)
            .all<{ game_id: string }>(),
          db
            .prepare(`SELECT creator_handle FROM creator_follows WHERE follower_player_id = ?`)
            .bind(viewerId)
            .all<{ creator_handle: string }>(),
          db
            .prepare(`SELECT game_id FROM game_reports WHERE reporter_player_id = ?`)
            .bind(viewerId)
            .all<{ game_id: string }>(),
          db
            .prepare(
              `SELECT DISTINCT game_id FROM game_feed_events WHERE player_id = ? AND event_type = 'play_start'`
            )
            .bind(viewerId)
            .all<{ game_id: string }>()
        );
      }

      const results = await Promise.all(queries);

      for (const r of results[0]?.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        agg.likesCount.set(gid, (agg.likesCount.get(gid) || 0) + Number(r.cnt || 0));
      }
      for (const r of results[1]?.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        agg.bookmarksCount.set(gid, (agg.bookmarksCount.get(gid) || 0) + Number(r.cnt || 0));
      }
      for (const r of results[2]?.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        agg.commentsCount.set(gid, (agg.commentsCount.get(gid) || 0) + Number(r.cnt || 0));
      }
      for (const r of results[3]?.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        agg.playsCount.set(gid, (agg.playsCount.get(gid) || 0) + Number(r.cnt || 0));
      }
      for (const r of results[4]?.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        agg.playsCount.set(gid, (agg.playsCount.get(gid) || 0) + Number(r.cnt || 0));
      }

      if (viewerId) {
        for (const r of results[5]?.results || []) agg.likedIds.add(canonicalizeGameId(r.game_id));
        for (const r of results[6]?.results || [])
          agg.bookmarkedIds.add(canonicalizeGameId(r.game_id));
        for (const r of results[7]?.results || []) agg.followedHandles.add(r.creator_handle);
        for (const r of results[8]?.results || [])
          agg.reportedIds.add(canonicalizeGameId(r.game_id));
        for (const r of results[9]?.results || []) agg.playedIds.add(canonicalizeGameId(r.game_id));
      }
      return agg;
    } catch (err) {
      console.error('[Feed] D1 aggregation failed (falling back to empty metrics):', err);
      return agg;
    }
  }

  // Memory fallback
  for (const [gid, set] of memLikes.entries()) {
    agg.likesCount.set(gid, set.size);
    if (viewerId && set.has(viewerId)) agg.likedIds.add(gid);
  }
  for (const [gid, set] of memBookmarks.entries()) {
    agg.bookmarksCount.set(gid, set.size);
    if (viewerId && set.has(viewerId)) agg.bookmarkedIds.add(gid);
  }
  for (const [gid, list] of memComments.entries()) {
    agg.commentsCount.set(
      gid,
      list.filter((c) => c.status === 'published').length
    );
  }
  for (const [gid, cnt] of memPlays.entries()) {
    agg.playsCount.set(gid, cnt);
  }
  if (viewerId) {
    for (const [handle, set] of memFollows.entries()) {
      if (set.has(viewerId)) agg.followedHandles.add(handle);
    }
    for (const rep of memReports.values()) {
      if (rep.reporterPlayerId === viewerId) agg.reportedIds.add(rep.gameId);
    }
    const played = memPlayerPlays.get(viewerId);
    if (played) {
      for (const gid of played) agg.playedIds.add(gid);
    }
  }
  return agg;
}

async function loadPublicStudioGames(db?: D1Database): Promise<FeedGameCardDTO[]> {
  if (!db) return [];
  try {
    const res = await db
      .prepare(
        `SELECT id, slug, title, description, genre, author_name, plays_count, version, remixed_from_id
         FROM arcade_games
         WHERE visibility = 'public'
         ORDER BY updated_at DESC
         LIMIT 50`
      )
      .all<{
        id: string;
        slug: string;
        title: string;
        description: string | null;
        genre: string | null;
        author_name: string | null;
        plays_count: number | null;
        version: number | null;
        remixed_from_id: string | null;
      }>();

    const out: FeedGameCardDTO[] = [];
    for (const row of res.results || []) {
      const slug = (row.slug || row.id || '').trim().toLowerCase();
      if (!slug || isKidsIsolatedGame(slug)) continue;
      const author = (row.author_name || 'Creator').trim();
      const handle = normalizeHandle(author) || '@creator';
      out.push({
        id: slug,
        name: row.title || slug,
        category: 'arcade',
        subgenre: row.genre || 'Creator Studio',
        metaLabel: 'UGC',
        shortDescription: row.description || 'Community-built instant game created in Studio.',
        route: `/arcade/play/${encodeURIComponent(slug)}`,
        iconKey: 'studio',
        gradient: ['#1D4ED8', '#0EA5E9'],
        orientationPolicy: 'adaptive',
        previewMode: 'live-attract',
        creatorHandle: handle,
        creatorName: author,
        source: 'ugc',
        remixedFromId: row.remixed_from_id ?? null,
        version: Number(row.version || 1),
        stats: {
          plays: Number(row.plays_count || 0),
          likes: 0,
          bookmarks: 0,
          comments: 0,
          remixes: 0,
        },
        viewer: { liked: false, bookmarked: false, following: false },
        feedRankScore: 0,
        tags: ['ugc', 'community'],
      });
    }
    return out;
  } catch {
    return [];
  }
}

export const feedRouter = new Hono<{ Bindings: Env }>();
export const socialRouter = new Hono<{ Bindings: Env }>();

// ============================================================================
// GET /api/feed — Ranked vertical instant-play feed
// ============================================================================
feedRouter.get('/', async (c) => {
  const tabRaw = (c.req.query('tab') || 'for-you').toLowerCase();
  const tab: FeedTab =
    tabRaw === 'following' || tabRaw === 'trending' ? tabRaw : 'for-you';
  const cursorRaw = Number.parseInt(c.req.query('cursor') || '0', 10);
  const cursor = Number.isFinite(cursorRaw) && cursorRaw >= 0 ? cursorRaw : 0;
  const limitRaw = Number.parseInt(c.req.query('limit') || '15', 10);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(50, limitRaw)) : 15;
  const pinnedSlug = normalizeGameSlug(c.req.query('game'));
  const categoryFilter = (c.req.query('category') || '').trim().toLowerCase();
  const kidsSafe = isKidsSafeRequest(c);

  const viewerId = await resolveViewerId(c);
  const [agg, ugcCards] = await Promise.all([
    loadFeedAggregation(c.env?.DB, viewerId),
    loadPublicStudioGames(c.env?.DB),
  ]);

  const seedItems = getAllFeedEligibleGames();
  const cards: Array<FeedGameCardDTO & { _curatedRank: number; _engagement: number }> = [];
  const seenIds = new Set<string>();

  for (const item of seedItems) {
    const id = item.id;
    if (seenIds.has(id) || isBlockedKidsGame(id)) continue;
    if (agg.reportedIds.has(id)) continue;
    if (categoryFilter && item.entry.category !== categoryFilter) continue;
    seenIds.add(id);

    const likes = agg.likesCount.get(id) || 0;
    const bookmarks = agg.bookmarksCount.get(id) || 0;
    const comments = agg.commentsCount.get(id) || 0;
    const plays = agg.playsCount.get(id) || 0;
    const engagement = likes * 4 + plays * 1.5 + comments * 5 + bookmarks * 3;
    const following = agg.followedHandles.has(item.creatorHandle);
    const curatedBoost = item.isCuratedLaunch
      ? Math.max(4, 32 - item.curatedRank)
      : 2;
    const liveAttractBoost = item.previewMode === 'live-attract' ? 40 : 0;
    const unplayedBonus = agg.playedIds.has(id) ? 0 : 6;
    const forYouScore =
      curatedBoost + liveAttractBoost + Math.min(40, engagement * 0.6) + (following ? 25 : 0) + unplayedBonus;

    cards.push({
      id,
      name: item.entry.name,
      category: item.entry.category,
      subgenre: item.entry.subgenre,
      metaLabel: item.entry.metaLabel,
      shortDescription: item.entry.shortDescription,
      route: item.entry.route,
      iconKey: item.entry.iconKey,
      gradient: item.entry.gradient,
      orientationPolicy: item.entry.orientationPolicy ?? getGameOrientationPolicy(id),
      previewMode: item.previewMode,
      creatorHandle: item.creatorHandle,
      creatorName: item.creatorName,
      source: 'official',
      remixedFromId: null,
      version: 1,
      stats: { plays, likes, bookmarks, comments, remixes: 0 },
      viewer: {
        liked: agg.likedIds.has(id),
        bookmarked: agg.bookmarkedIds.has(id),
        following,
      },
      feedRankScore: Number(
        (tab === 'trending' ? engagement : forYouScore).toFixed(2)
      ),
      tags: item.tags,
      _curatedRank: item.curatedRank,
      _engagement: engagement,
    });
  }

  // Merge published Creator Studio V2 games
  let ugcRank = seedItems.length;
  for (const ugc of ugcCards) {
    if (seenIds.has(ugc.id) || isBlockedKidsGame(ugc.id)) continue;
    if (agg.reportedIds.has(ugc.id)) continue;
    if (categoryFilter && ugc.category !== categoryFilter) continue;
    seenIds.add(ugc.id);

    const likes = agg.likesCount.get(ugc.id) || 0;
    const bookmarks = agg.bookmarksCount.get(ugc.id) || 0;
    const comments = agg.commentsCount.get(ugc.id) || 0;
    const plays = ugc.stats.plays + (agg.playsCount.get(ugc.id) || 0);
    const engagement = likes * 4 + plays * 1.5 + comments * 5 + bookmarks * 3;
    const following = agg.followedHandles.has(ugc.creatorHandle);
    const liveAttractBoost = ugc.previewMode === 'live-attract' ? 40 : 0;
    const forYouScore = 10 + liveAttractBoost + Math.min(40, engagement * 0.6) + (following ? 25 : 0);

    cards.push({
      ...ugc,
      stats: { plays, likes, bookmarks, comments, remixes: 0 },
      viewer: {
        liked: agg.likedIds.has(ugc.id),
        bookmarked: agg.bookmarkedIds.has(ugc.id),
        following,
      },
      feedRankScore: Number(
        (tab === 'trending' ? engagement : forYouScore).toFixed(2)
      ),
      _curatedRank: ugcRank++,
      _engagement: engagement,
    });
  }

  let ranked = cards;
  if (tab === 'following') {
    ranked = cards.filter((c) => c.viewer.following);
    ranked.sort((a, b) => b._engagement - a._engagement || a._curatedRank - b._curatedRank);
  } else if (tab === 'trending') {
    ranked.sort((a, b) => b._engagement - a._engagement || a._curatedRank - b._curatedRank);
  } else {
    ranked.sort(
      (a, b) => b.feedRankScore - a.feedRankScore || a._curatedRank - b._curatedRank
    );
  }

  // Deep-link pinning: place `?game=<slug>` at index 0 when eligible and not hidden
  if (pinnedSlug && !isBlockedKidsGame(pinnedSlug) && !agg.reportedIds.has(pinnedSlug)) {
    const pinnedIdx = ranked.findIndex((item) => item.id === pinnedSlug);
    if (pinnedIdx > 0) {
      const [pinned] = ranked.splice(pinnedIdx, 1);
      if (pinned) ranked.unshift(pinned);
    } else if (pinnedIdx === -1 && tab === 'following') {
      const fromAll = cards.find((item) => item.id === pinnedSlug);
      if (fromAll) ranked.unshift(fromAll);
    }
  }

  const total = ranked.length;
  const page = ranked.slice(cursor, cursor + limit).map(({ _curatedRank, _engagement, ...dto }) => dto);
  const nextCursor = cursor + page.length < total ? cursor + page.length : null;

  const payload: FeedResponseDTO = {
    tab,
    items: page,
    total,
    nextCursor,
    kidsSafe,
  };
  return c.json(payload);
});

// ============================================================================
// POST /api/feed/event — Record impression, play_start, or complete
// ============================================================================
feedRouter.post('/event', async (c) => {
  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const gameId = normalizeGameSlug(body.gameId);
  const eventTypeRaw = String(body.eventType || '');
  const validEvents: ReadonlySet<string> = new Set<FeedTelemetryEventType>([
    'impression',
    'play_start',
    'complete',
  ]);
  if (!gameId || !validEvents.has(eventTypeRaw)) {
    return c.json({ error: 'Valid gameId and eventType required' }, 400);
  }
  if (isBlockedKidsGame(gameId)) {
    return c.json({ error: 'Kids-isolated games are excluded from feed telemetry' }, 403);
  }

  const durationRaw = Number(body.durationSec ?? 0);
  const durationSec = Number.isFinite(durationRaw)
    ? Math.max(0, Math.min(3600, Math.round(durationRaw)))
    : 0;
  const viewerId = await resolveViewerId(c);

  if (c.env?.DB) {
    try {
      await c.env.DB.prepare(
        `INSERT INTO game_feed_events (id, game_id, player_id, event_type, duration_sec)
         VALUES (?, ?, ?, ?, ?)`
      )
        .bind(makeId('fev'), gameId, viewerId, eventTypeRaw, durationSec)
        .run();
      return c.json({ ok: true, gameId, eventType: eventTypeRaw });
    } catch (err) {
      console.error('[Feed] Failed to record event in D1:', err);
      return c.json({ error: 'Failed to record event' }, 500);
    }
  }

  if (eventTypeRaw === 'play_start') {
    memPlays.set(gameId, (memPlays.get(gameId) || 0) + 1);
    if (viewerId) {
      const set = memPlayerPlays.get(viewerId) ?? new Set<string>();
      set.add(gameId);
      memPlayerPlays.set(viewerId, set);
    }
  }
  return c.json({ ok: true, gameId, eventType: eventTypeRaw });
});

// ============================================================================
// POST /api/social/like — Toggle game like
// ============================================================================
socialRouter.post('/like', async (c) => {
  const viewerId = await resolveViewerId(c);
  if (!viewerId) return c.json({ error: 'Player identifier required' }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const gameId = normalizeGameSlug(body.gameId);
  if (!gameId) return c.json({ error: 'Valid gameId required' }, 400);
  if (isBlockedKidsGame(gameId)) {
    return c.json({ error: 'Social actions are disabled for Kids Safe Play games' }, 403);
  }

  if (c.env?.DB) {
    try {
      const existing = await c.env.DB.prepare(
        `SELECT id FROM game_likes WHERE game_id = ? AND player_id = ?`
      )
        .bind(gameId, viewerId)
        .first<{ id: string }>();

      let liked: boolean;
      if (existing) {
        await c.env.DB.prepare(`DELETE FROM game_likes WHERE id = ?`).bind(existing.id).run();
        liked = false;
      } else {
        await c.env.DB.prepare(
          `INSERT INTO game_likes (id, game_id, player_id) VALUES (?, ?, ?)`
        )
          .bind(makeId('glk'), gameId, viewerId)
          .run();
        liked = true;
      }

      const cntRow = await c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM game_likes WHERE game_id = ?`
      )
        .bind(gameId)
        .first<{ cnt: number }>();

      return c.json({ ok: true, gameId, liked, likesCount: Number(cntRow?.cnt || 0) });
    } catch (err) {
      console.error('[Social] Like toggle failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  const set = memLikes.get(gameId) ?? new Set<string>();
  let liked: boolean;
  if (set.has(viewerId)) {
    set.delete(viewerId);
    liked = false;
  } else {
    set.add(viewerId);
    liked = true;
  }
  memLikes.set(gameId, set);
  return c.json({ ok: true, gameId, liked, likesCount: set.size });
});

// ============================================================================
// POST /api/social/bookmark — Toggle game bookmark
// ============================================================================
socialRouter.post('/bookmark', async (c) => {
  const viewerId = await resolveViewerId(c);
  if (!viewerId) return c.json({ error: 'Player identifier required' }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const gameId = normalizeGameSlug(body.gameId);
  if (!gameId) return c.json({ error: 'Valid gameId required' }, 400);
  if (isBlockedKidsGame(gameId)) {
    return c.json({ error: 'Social actions are disabled for Kids Safe Play games' }, 403);
  }

  if (c.env?.DB) {
    try {
      const existing = await c.env.DB.prepare(
        `SELECT id FROM game_bookmarks WHERE game_id = ? AND player_id = ?`
      )
        .bind(gameId, viewerId)
        .first<{ id: string }>();

      let bookmarked: boolean;
      if (existing) {
        await c.env.DB.prepare(`DELETE FROM game_bookmarks WHERE id = ?`).bind(existing.id).run();
        bookmarked = false;
      } else {
        await c.env.DB.prepare(
          `INSERT INTO game_bookmarks (id, game_id, player_id) VALUES (?, ?, ?)`
        )
          .bind(makeId('gbm'), gameId, viewerId)
          .run();
        bookmarked = true;
      }

      const cntRow = await c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM game_bookmarks WHERE game_id = ?`
      )
        .bind(gameId)
        .first<{ cnt: number }>();

      return c.json({ ok: true, gameId, bookmarked, bookmarksCount: Number(cntRow?.cnt || 0) });
    } catch (err) {
      console.error('[Social] Bookmark toggle failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  const set = memBookmarks.get(gameId) ?? new Set<string>();
  let bookmarked: boolean;
  if (set.has(viewerId)) {
    set.delete(viewerId);
    bookmarked = false;
  } else {
    set.add(viewerId);
    bookmarked = true;
  }
  memBookmarks.set(gameId, set);
  return c.json({ ok: true, gameId, bookmarked, bookmarksCount: set.size });
});

// ============================================================================
// POST /api/social/follow — Toggle creator follow
// ============================================================================
socialRouter.post('/follow', async (c) => {
  const viewerId = await resolveViewerId(c);
  if (!viewerId) return c.json({ error: 'Player identifier required' }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const creatorHandle = normalizeHandle(body.creatorHandle);
  if (!creatorHandle) return c.json({ error: 'Valid creatorHandle required' }, 400);

  if (c.env?.DB) {
    try {
      const existing = await c.env.DB.prepare(
        `SELECT id FROM creator_follows WHERE creator_handle = ? AND follower_player_id = ?`
      )
        .bind(creatorHandle, viewerId)
        .first<{ id: string }>();

      let following: boolean;
      if (existing) {
        await c.env.DB.prepare(`DELETE FROM creator_follows WHERE id = ?`).bind(existing.id).run();
        following = false;
      } else {
        await c.env.DB.prepare(
          `INSERT INTO creator_follows (id, creator_handle, follower_player_id) VALUES (?, ?, ?)`
        )
          .bind(makeId('cfl'), creatorHandle, viewerId)
          .run();
        following = true;
      }

      const cntRow = await c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM creator_follows WHERE creator_handle = ?`
      )
        .bind(creatorHandle)
        .first<{ cnt: number }>();

      return c.json({
        ok: true,
        creatorHandle,
        following,
        followersCount: Number(cntRow?.cnt || 0),
      });
    } catch (err) {
      console.error('[Social] Follow toggle failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  const set = memFollows.get(creatorHandle) ?? new Set<string>();
  let following: boolean;
  if (set.has(viewerId)) {
    set.delete(viewerId);
    following = false;
  } else {
    set.add(viewerId);
    following = true;
  }
  memFollows.set(creatorHandle, set);
  return c.json({ ok: true, creatorHandle, following, followersCount: set.size });
});

// ============================================================================
// GET /api/social/comments/:gameId — List published comments
// ============================================================================
socialRouter.get('/comments/:gameId', async (c) => {
  const gameId = normalizeGameSlug(c.req.param('gameId'));
  if (!gameId) return c.json({ error: 'Valid gameId required' }, 400);
  if (isBlockedKidsGame(gameId)) {
    return c.json({ error: 'Comments are disabled for Kids Safe Play games' }, 403);
  }
  const viewerId = await resolveViewerId(c);

  if (c.env?.DB) {
    try {
      const res = await c.env.DB.prepare(
        `SELECT id, game_id, player_id, author_name, author_handle, avatar_url, comment_text, created_at
         FROM game_comments
         WHERE game_id = ? AND status = 'published'
         ORDER BY created_at DESC
         LIMIT 50`
      )
        .bind(gameId)
        .all<{
          id: string;
          game_id: string;
          player_id: string;
          author_name: string;
          author_handle: string;
          avatar_url: string | null;
          comment_text: string;
          created_at: string;
        }>();

      const comments: GameCommentDTO[] = (res.results || []).map((r) => ({
        id: r.id,
        gameId: r.game_id,
        authorName: r.author_name,
        authorHandle: r.author_handle,
        avatarUrl: r.avatar_url,
        text: r.comment_text,
        isMine: Boolean(viewerId && r.player_id === viewerId),
        createdAt: r.created_at,
      }));
      return c.json({ gameId, comments, total: comments.length });
    } catch (err) {
      console.error('[Social] Comments read failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  const list = (memComments.get(gameId) || []).filter((cm) => cm.status === 'published');
  const comments: GameCommentDTO[] = list.map((cm) => ({
    id: cm.id,
    gameId: cm.gameId,
    authorName: cm.authorName,
    authorHandle: cm.authorHandle,
    avatarUrl: cm.avatarUrl,
    text: cm.text,
    isMine: Boolean(viewerId && cm.playerId === viewerId),
    createdAt: cm.createdAt,
  }));
  return c.json({ gameId, comments, total: comments.length });
});

// ============================================================================
// POST /api/social/comments/:gameId — Create sanitized comment
// ============================================================================
socialRouter.post('/comments/:gameId', async (c) => {
  if (isKidsSafeRequest(c)) {
    return c.json({ error: 'Comments are disabled in Kids Safe Mode' }, 403);
  }
  const gameId = normalizeGameSlug(c.req.param('gameId'));
  if (!gameId) return c.json({ error: 'Valid gameId required' }, 400);
  if (isBlockedKidsGame(gameId)) {
    return c.json({ error: 'Comments are disabled for Kids Safe Play games' }, 403);
  }
  const viewerId = await resolveViewerId(c);
  if (!viewerId) return c.json({ error: 'Player identifier required' }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const text = sanitizeCommentText(body.text);
  if (!text) {
    return c.json({ error: 'Comment text must be between 1 and 240 characters' }, 400);
  }

  const { authorName, authorHandle } = resolveDisplayAuthor(c, viewerId);
  const id = makeId('gcm');
  const createdAt = new Date().toISOString();

  if (c.env?.DB) {
    try {
      await c.env.DB.prepare(
        `INSERT INTO game_comments (id, game_id, player_id, author_name, author_handle, avatar_url, comment_text, status, created_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, 'published', ?)`
      )
        .bind(id, gameId, viewerId, authorName, authorHandle, text, createdAt)
        .run();

      const cntRow = await c.env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM game_comments WHERE game_id = ? AND status = 'published'`
      )
        .bind(gameId)
        .first<{ cnt: number }>();

      const comment: GameCommentDTO = {
        id,
        gameId,
        authorName,
        authorHandle,
        avatarUrl: null,
        text,
        isMine: true,
        createdAt,
      };
      return c.json({ ok: true, comment, commentsCount: Number(cntRow?.cnt || 0) });
    } catch (err) {
      console.error('[Social] Comment insert failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  const list = memComments.get(gameId) ?? [];
  const rec: MemComment = {
    id,
    gameId,
    playerId: viewerId,
    authorName,
    authorHandle,
    avatarUrl: null,
    text,
    status: 'published',
    createdAt,
  };
  list.unshift(rec);
  memComments.set(gameId, list);
  const comment: GameCommentDTO = {
    id,
    gameId,
    authorName,
    authorHandle,
    avatarUrl: null,
    text,
    isMine: true,
    createdAt,
  };
  return c.json({ ok: true, comment, commentsCount: list.length });
});

// ============================================================================
// POST /api/social/report — Report & hide game for viewer
// ============================================================================
socialRouter.post('/report', async (c) => {
  const viewerId = await resolveViewerId(c);
  if (!viewerId) return c.json({ error: 'Player identifier required' }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const gameId = normalizeGameSlug(body.gameId);
  if (!gameId) return c.json({ error: 'Valid gameId required' }, 400);

  const reasonRaw = typeof body.reason === 'string' ? body.reason.trim().toLowerCase() : 'inappropriate';
  const reason = /^[a-z0-9_-]{2,40}$/.test(reasonRaw) ? reasonRaw : 'inappropriate';
  const details = sanitizeDetails(body.details);

  if (c.env?.DB) {
    try {
      await c.env.DB.prepare(
        `INSERT OR IGNORE INTO game_reports (id, game_id, reporter_player_id, reason, details, status)
         VALUES (?, ?, ?, ?, ?, 'open')`
      )
        .bind(makeId('grp'), gameId, viewerId, reason, details)
        .run();
      return c.json({ ok: true, gameId, hidden: true });
    } catch (err) {
      console.error('[Social] Report failed:', err);
      return c.json({ error: 'Database error' }, 500);
    }
  }

  memReports.set(`${gameId}:${viewerId}`, {
    id: makeId('grp'),
    gameId,
    reporterPlayerId: viewerId,
    reason,
    details,
    createdAt: new Date().toISOString(),
  });
  return c.json({ ok: true, gameId, hidden: true });
});
