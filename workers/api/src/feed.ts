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
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import {
  canonicalizeGameId,
  getAllFeedEligibleGames,
  getGameOrientationPolicy,
  isKidsIsolatedGame,
} from '@crickiq/game-engine';
import {
  normalizeHashtag,
  type FeedGameCardDTO,
  type FeedPreviewMode,
  type FeedResponseDTO,
  type FeedTab,
  type FeedTagSummaryDTO,
  type FeedTelemetryEventType,
  type GameCommentDTO,
} from '@crickiq/shared';
import type { Env } from './db';
import { isAdminAuthorized } from './security';
import { resolveVerifiedPlayer } from './session-auth';
import { loadPublishedCartridges } from './cartridges';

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

interface MemClipRecord {
  ext: 'webm' | 'mp4';
  contentType: string;
  bytes: Uint8Array;
  etag: string;
}

interface ClipIndexEntry {
  ext: 'webm' | 'mp4';
  etag: string;
}

const CLIP_INDEX_TTL_MS = 60_000;
const GLOBAL_COUNTS_TTL_MS = 30_000;
const STUDIO_GAMES_TTL_MS = 30_000;
const MAX_CLIP_UPLOAD_BYTES = 4 * 1024 * 1024;
const memClips = new Map<string, MemClipRecord>(); // gameId -> MemClipRecord
let clipIndexCache: { expiresAt: number; map: Map<string, ClipIndexEntry> } | null = null;
let globalCountsCache: {
  expiresAt: number;
  likesCount: Map<string, number>;
  bookmarksCount: Map<string, number>;
  commentsCount: Map<string, number>;
  playsCount: Map<string, number>;
} | null = null;
let studioGamesCache: { expiresAt: number; items: FeedGameCardDTO[] } | null = null;

export function invalidateFeedClipIndexCache(): void {
  clipIndexCache = null;
}

export function invalidateGlobalFeedCountsCache(): void {
  globalCountsCache = null;
}

function makeClipEtag(bytes: Uint8Array): string {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(bytes.byteLength / 256));
  for (let i = 0; i < bytes.byteLength; i += step) {
    h ^= bytes[i]!;
    h = Math.imul(h, 16777619);
  }
  h ^= bytes.byteLength;
  return `${(h >>> 0).toString(16).padStart(8, '0')}${bytes.byteLength.toString(16)}`;
}

function cleanEtag(raw: string | undefined): string {
  return (raw || 'v1').replace(/^"+|"+$/g, '');
}

function buildPreviewClipUrl(
  origin: string,
  slug: string,
  ext: 'webm' | 'mp4',
  etag: string,
  publicBase?: string
): string {
  const ver = encodeURIComponent(cleanEtag(etag).slice(0, 8) || '1');
  if (publicBase && publicBase.trim().length > 0) {
    return `${publicBase.trim().replace(/\/+$/, '')}/clips/${encodeURIComponent(slug)}.${ext}?v=${ver}`;
  }
  return `${origin}/api/feed/clips/${encodeURIComponent(slug)}.${ext}?v=${ver}`;
}

async function listAvailableFeedClips(bucket?: R2Bucket): Promise<Map<string, ClipIndexEntry>> {
  if (!bucket) {
    const out = new Map<string, ClipIndexEntry>();
    for (const [slug, rec] of memClips.entries()) {
      out.set(slug, { ext: rec.ext, etag: rec.etag });
    }
    return out;
  }

  const now = Date.now();
  if (clipIndexCache && clipIndexCache.expiresAt > now) {
    return clipIndexCache.map;
  }

  const out = new Map<string, ClipIndexEntry>();
  try {
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const listed = await bucket.list({ prefix: 'clips/', limit: 500, cursor });
      for (const obj of listed.objects || []) {
        const match = /^clips\/([a-z0-9_-]{2,64})\.(webm|mp4)$/i.exec(obj.key);
        if (!match) continue;
        const slug = canonicalizeGameId(match[1]!.toLowerCase());
        const ext = match[2]!.toLowerCase() as 'webm' | 'mp4';
        if (isKidsIsolatedGame(slug)) continue;
        // Prefer mp4 over webm only if both happen to exist
        if (!out.has(slug) || ext === 'mp4') {
          out.set(slug, { ext, etag: cleanEtag(obj.etag || obj.httpEtag) });
        }
      }
      if (!listed.truncated || !listed.cursor) break;
      cursor = listed.cursor;
    }
    clipIndexCache = { expiresAt: now + CLIP_INDEX_TTL_MS, map: out };
  } catch (err) {
    console.error('[Feed] R2 clip list failed:', err);
  }
  return out;
}

function parseByteRange(
  headerVal: string | undefined,
  totalSize: number
): { start: number; end: number } | 'invalid' | null {
  if (!headerVal) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(headerVal.trim());
  if (!match) return 'invalid';
  const rawStart = match[1];
  const rawEnd = match[2];
  if (rawStart === '' && rawEnd === '') return 'invalid';

  if (rawStart === '') {
    const suffix = Number.parseInt(rawEnd!, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid';
    const start = Math.max(0, totalSize - suffix);
    return { start, end: totalSize - 1 };
  }

  const start = Number.parseInt(rawStart!, 10);
  const end = rawEnd === '' ? totalSize - 1 : Math.min(totalSize - 1, Number.parseInt(rawEnd!, 10));
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalSize || end < start) {
    return 'invalid';
  }
  return { start, end };
}

export function resetMemoryFeedSocialStore(): void {
  memLikes.clear();
  memBookmarks.clear();
  memFollows.clear();
  memComments.clear();
  memReports.clear();
  memPlays.clear();
  memPlayerPlays.clear();
  memClips.clear();
  invalidateFeedClipIndexCache();
  invalidateGlobalFeedCountsCache();
  studioGamesCache = null;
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
      const now = Date.now();
      let globals = globalCountsCache && globalCountsCache.expiresAt > now ? globalCountsCache : null;

      if (!globals) {
        const batchResults = await db.batch([
          db.prepare(`SELECT game_id, COUNT(*) AS cnt FROM game_likes GROUP BY game_id`),
          db.prepare(`SELECT game_id, COUNT(*) AS cnt FROM game_bookmarks GROUP BY game_id`),
          db.prepare(
            `SELECT game_id, COUNT(*) AS cnt FROM game_comments WHERE status = 'published' GROUP BY game_id`
          ),
          db.prepare(
            `SELECT game_id, COUNT(*) AS cnt FROM game_feed_events WHERE event_type = 'play_start' GROUP BY game_id`
          ),
          db.prepare(`SELECT game_id, COUNT(*) AS cnt FROM player_score_records GROUP BY game_id`),
        ]);

        const likesCount = new Map<string, number>();
        const bookmarksCount = new Map<string, number>();
        const commentsCount = new Map<string, number>();
        const playsCount = new Map<string, number>();

        for (const r of ((batchResults[0]?.results as any[]) || [])) {
          const gid = canonicalizeGameId(r.game_id);
          likesCount.set(gid, (likesCount.get(gid) || 0) + Number(r.cnt || 0));
        }
        for (const r of ((batchResults[1]?.results as any[]) || [])) {
          const gid = canonicalizeGameId(r.game_id);
          bookmarksCount.set(gid, (bookmarksCount.get(gid) || 0) + Number(r.cnt || 0));
        }
        for (const r of ((batchResults[2]?.results as any[]) || [])) {
          const gid = canonicalizeGameId(r.game_id);
          commentsCount.set(gid, (commentsCount.get(gid) || 0) + Number(r.cnt || 0));
        }
        for (const r of ((batchResults[3]?.results as any[]) || [])) {
          const gid = canonicalizeGameId(r.game_id);
          playsCount.set(gid, (playsCount.get(gid) || 0) + Number(r.cnt || 0));
        }
        for (const r of ((batchResults[4]?.results as any[]) || [])) {
          const gid = canonicalizeGameId(r.game_id);
          playsCount.set(gid, (playsCount.get(gid) || 0) + Number(r.cnt || 0));
        }

        globals = {
          expiresAt: now + GLOBAL_COUNTS_TTL_MS,
          likesCount,
          bookmarksCount,
          commentsCount,
          playsCount,
        };
        globalCountsCache = globals;
      }

      agg.likesCount = globals.likesCount;
      agg.bookmarksCount = globals.bookmarksCount;
      agg.commentsCount = globals.commentsCount;
      agg.playsCount = globals.playsCount;

      if (viewerId) {
        const viewerResults = await db.batch([
          db.prepare(`SELECT game_id FROM game_likes WHERE player_id = ?`).bind(viewerId),
          db.prepare(`SELECT game_id FROM game_bookmarks WHERE player_id = ?`).bind(viewerId),
          db.prepare(`SELECT creator_handle FROM creator_follows WHERE follower_player_id = ?`).bind(viewerId),
          db.prepare(`SELECT game_id FROM game_reports WHERE reporter_player_id = ?`).bind(viewerId),
          db
            .prepare(
              `SELECT DISTINCT game_id FROM game_feed_events WHERE player_id = ? AND event_type = 'play_start'`
            )
            .bind(viewerId),
        ]);
        for (const r of ((viewerResults[0]?.results as any[]) || []))
          agg.likedIds.add(canonicalizeGameId(r.game_id));
        for (const r of ((viewerResults[1]?.results as any[]) || []))
          agg.bookmarkedIds.add(canonicalizeGameId(r.game_id));
        for (const r of ((viewerResults[2]?.results as any[]) || []))
          agg.followedHandles.add(r.creator_handle);
        for (const r of ((viewerResults[3]?.results as any[]) || []))
          agg.reportedIds.add(canonicalizeGameId(r.game_id));
        for (const r of ((viewerResults[4]?.results as any[]) || []))
          agg.playedIds.add(canonicalizeGameId(r.game_id));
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

export function invalidateStudioGamesFeedCache(): void {
  studioGamesCache = null;
}

interface FeedArcadeGameRow {
  id: string;
  slug: string;
  title: string;
  author_name: string | null;
  author_player_id?: string | null;
  mechanic: string | null;
  environment: string | null;
  template_kind: string | null;
  visibility: string | null;
  schema_version: number | null;
  spec_json: string | null;
  parent_game_id: string | null;
  play_count: number | null;
  remix_count: number | null;
  created_at: number | null;
  updated_at: number | null;
}

function normalizeParentSlug(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/^pkg-/, '');
  return cleaned || null;
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim());
}

function mapArcadeGameRowToFeedCard(row: FeedArcadeGameRow): FeedGameCardDTO | null {
  const slug = (row.slug || row.id || '').trim().toLowerCase();
  if (!slug || isKidsIsolatedGame(slug)) return null;

  let parsed: {
    provenance?: { parentPackageId?: string | null };
    spec?: {
      tagline?: string;
      assets?: { customPalette?: { skyTop?: string; skyBottom?: string } };
    };
  } | null = null;
  if (row.spec_json) {
    try {
      parsed = JSON.parse(row.spec_json);
    } catch {
      parsed = null;
    }
  }

  const author = (row.author_name || 'Creator').trim();
  const handle = normalizeHandle(author) || '@creator';
  const parentSlug =
    normalizeParentSlug(parsed?.provenance?.parentPackageId) ??
    normalizeParentSlug(row.parent_game_id);

  const tagline = typeof parsed?.spec?.tagline === 'string' ? parsed.spec.tagline.trim() : '';
  const shortDescription =
    tagline ||
    (parentSlug
      ? `Remixed from ${parentSlug} by ${author}.`
      : 'Community-built instant game created in Studio.');

  const pal = parsed?.spec?.assets?.customPalette;
  const gradient: [string, string] =
    isHexColor(pal?.skyTop) && isHexColor(pal?.skyBottom)
      ? [pal.skyTop, pal.skyBottom]
      : ['#1D4ED8', '#0EA5E9'];

  const ugcTags = extractNormalizedTags(
    ['remix', 'community', 'studio', parentSlug || '', row.environment || ''],
    shortDescription
  );

  const visRaw = (row.visibility || 'private').toLowerCase();
  const visibility: 'private' | 'friends' | 'unlisted' | 'public' =
    visRaw === 'public' || visRaw === 'friends' || visRaw === 'unlisted' ? visRaw : 'private';

  return {
    id: slug,
    name: row.title || slug,
    category: 'arcade',
    subgenre: parentSlug ? 'Remix' : 'Creator Studio',
    metaLabel: parentSlug ? 'REMIX' : 'STUDIO',
    shortDescription,
    route: `/arcade/play/${encodeURIComponent(slug)}`,
    iconKey: 'studio',
    gradient,
    orientationPolicy: 'adaptive',
    previewMode: 'poster',
    previewVideoUrl: null,
    previewAudioIncluded: false,
    creatorHandle: handle,
    creatorName: author,
    source: 'ugc',
    remixedFromId: parentSlug,
    visibility,
    version: Number(row.schema_version || 3),
    stats: {
      plays: Number(row.play_count || 0),
      likes: 0,
      bookmarks: 0,
      comments: 0,
      remixes: Number(row.remix_count || 0),
    },
    viewer: { liked: false, bookmarked: false, following: false },
    feedRankScore: 0,
    tags: ugcTags,
  };
}

async function loadPublicStudioGames(db?: D1Database): Promise<FeedGameCardDTO[]> {
  if (!db) return [];
  const now = Date.now();
  if (studioGamesCache && studioGamesCache.expiresAt > now) {
    return studioGamesCache.items;
  }
  try {
    const res = await db
      .prepare(
        `SELECT id, slug, title, author_name, author_player_id, mechanic, environment,
                template_kind, visibility, schema_version, spec_json, parent_game_id,
                play_count, remix_count, created_at, updated_at
         FROM arcade_games
         WHERE visibility = 'public' AND template_kind != 'system'
         ORDER BY updated_at DESC
         LIMIT 80`
      )
      .all<FeedArcadeGameRow>();

    const out: FeedGameCardDTO[] = [];
    for (const row of res.results || []) {
      const card = mapArcadeGameRowToFeedCard(row);
      if (card) out.push(card);
    }
    studioGamesCache = { expiresAt: now + STUDIO_GAMES_TTL_MS, items: out };
    return out;
  } catch (err) {
    console.error('[Feed] loadPublicStudioGames failed:', err);
    return [];
  }
}

async function loadMyStudioGames(
  db: D1Database | undefined,
  viewerId: string | null,
  extraSlugs: string[]
): Promise<FeedGameCardDTO[]> {
  if (!db) return [];
  try {
    const safeSlugs = extraSlugs
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[a-z0-9][a-z0-9-]{1,47}$/.test(s))
      .slice(0, 40);

    if (!viewerId && safeSlugs.length === 0) return [];

    let res: D1Result<FeedArcadeGameRow>;
    if (viewerId && safeSlugs.length > 0) {
      const placeholders = safeSlugs.map(() => '?').join(', ');
      res = await db
        .prepare(
          `SELECT id, slug, title, author_name, author_player_id, mechanic, environment,
                  template_kind, visibility, schema_version, spec_json, parent_game_id,
                  play_count, remix_count, created_at, updated_at
           FROM arcade_games
           WHERE template_kind != 'system'
             AND (author_player_id = ? OR (author_player_id IS NULL AND slug IN (${placeholders})))
           ORDER BY updated_at DESC
           LIMIT 80`
        )
        .bind(viewerId, ...safeSlugs)
        .all<FeedArcadeGameRow>();
    } else if (viewerId) {
      res = await db
        .prepare(
          `SELECT id, slug, title, author_name, author_player_id, mechanic, environment,
                  template_kind, visibility, schema_version, spec_json, parent_game_id,
                  play_count, remix_count, created_at, updated_at
           FROM arcade_games
           WHERE template_kind != 'system' AND author_player_id = ?
           ORDER BY updated_at DESC
           LIMIT 80`
        )
        .bind(viewerId)
        .all<FeedArcadeGameRow>();
    } else {
      const placeholders = safeSlugs.map(() => '?').join(', ');
      res = await db
        .prepare(
          `SELECT id, slug, title, author_name, author_player_id, mechanic, environment,
                  template_kind, visibility, schema_version, spec_json, parent_game_id,
                  play_count, remix_count, created_at, updated_at
           FROM arcade_games
           WHERE template_kind != 'system' AND author_player_id IS NULL AND slug IN (${placeholders})
           ORDER BY updated_at DESC
           LIMIT 80`
        )
        .bind(...safeSlugs)
        .all<FeedArcadeGameRow>();
    }

    const out: FeedGameCardDTO[] = [];
    for (const row of res.results || []) {
      const card = mapArcadeGameRowToFeedCard(row);
      if (card) out.push(card);
    }
    return out;
  } catch (err) {
    console.error('[Feed] loadMyStudioGames failed:', err);
    return [];
  }
}

function extractNormalizedTags(rawTags: readonly string[], textForHashtags = ''): string[] {
  const inlineMatches = textForHashtags ? textForHashtags.match(/#[a-zA-Z0-9][a-zA-Z0-9-]{1,27}/g) || [] : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of [...rawTags, ...inlineMatches]) {
    const normalized = normalizeHashtag(raw);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

function computePopularTags(items: readonly FeedGameCardDTO[]): FeedTagSummaryDTO[] {
  const tally = new Map<string, { count: number; totalPlays: number }>();
  for (const item of items) {
    const seen = new Set<string>();
    for (const raw of item.tags) {
      const t = normalizeHashtag(raw);
      if (!t || t === 'featured' || seen.has(t)) continue;
      seen.add(t);
      const prev = tally.get(t) || { count: 0, totalPlays: 0 };
      prev.count += 1;
      prev.totalPlays += item.stats.plays;
      tally.set(t, prev);
    }
  }
  return Array.from(tally.entries())
    .map(([tag, stat]) => ({ tag, count: stat.count, totalPlays: stat.totalPlays }))
    .sort((a, b) => b.count - a.count || b.totalPlays - a.totalPlays || a.tag.localeCompare(b.tag))
    .slice(0, 24);
}

function scoreFeedSearchMatch(item: FeedGameCardDTO, tokens: string[]): number {
  const idLower = item.id.toLowerCase();
  const nameLower = item.name.toLowerCase();
  const subLower = item.subgenre.toLowerCase();
  const catLower = item.category.toLowerCase();
  const metaLower = item.metaLabel.toLowerCase();
  const creatorLower = `${item.creatorHandle} ${item.creatorName}`.toLowerCase();
  const descLower = item.shortDescription.toLowerCase();
  const normTags = item.tags.map((t) => normalizeHashtag(t));

  let totalScore = 0;
  for (const token of tokens) {
    let matched = false;
    if (idLower === token || nameLower === token) {
      totalScore += 100;
      matched = true;
    } else if (nameLower.startsWith(token)) {
      totalScore += 65;
      matched = true;
    } else if (nameLower.includes(token) || idLower.includes(token)) {
      totalScore += 45;
      matched = true;
    }
    if (normTags.includes(token)) {
      totalScore += 55;
      matched = true;
    } else if (normTags.some((t) => t.includes(token))) {
      totalScore += 30;
      matched = true;
    }
    if (creatorLower.includes(token)) {
      totalScore += 35;
      matched = true;
    }
    if (subLower.includes(token) || catLower.includes(token) || metaLower.includes(token)) {
      totalScore += 28;
      matched = true;
    }
    if (descLower.includes(token)) {
      totalScore += 15;
      matched = true;
    }
    if (!matched) return -1;
  }
  return totalScore;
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
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, limitRaw)) : 15;
  const pinnedSlug = normalizeGameSlug(c.req.query('game'));
  const categoryFilter = (c.req.query('category') || '').trim().toLowerCase();
  const qRaw = (c.req.query('q') || '').trim().slice(0, 80);
  const tagFilter = normalizeHashtag(c.req.query('tag') || '');
  const creatorRaw = (c.req.query('creator') || '').trim().toLowerCase();
  const creatorFilter = creatorRaw
    ? creatorRaw.startsWith('@')
      ? creatorRaw
      : `@${creatorRaw}`
    : '';
  const savedOnly = c.req.query('saved') === '1' || c.req.query('saved') === 'true';
  const mineOnly = c.req.query('mine') === '1' || c.req.query('mine') === 'true';
  const mineSlugsRaw = (c.req.query('slugs') || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z0-9][a-z0-9-]{1,47}$/.test(s))
    .slice(0, 40);
  const remixedFromFilter = normalizeGameSlug(c.req.query('remixedFrom'));
  const modeRaw = (c.req.query('mode') || '').trim().toLowerCase();
  const modeFilter = modeRaw === 'live' || modeRaw === 'video' || modeRaw === 'playable' ? modeRaw : '';
  const includeTags =
    cursor === 0 || c.req.query('includeTags') === '1' || c.req.query('includeTags') === 'true';
  const kidsSafe = isKidsSafeRequest(c);

  const viewerId = await resolveViewerId(c);

  if (mineOnly) {
    const [agg, myCards] = await Promise.all([
      loadFeedAggregation(c.env?.DB, viewerId),
      loadMyStudioGames(c.env?.DB, viewerId, mineSlugsRaw),
    ]);
    let items: FeedGameCardDTO[] = myCards.map((ugc) => ({
      ...ugc,
      stats: {
        plays: ugc.stats.plays + (agg.playsCount.get(ugc.id) || 0),
        likes: agg.likesCount.get(ugc.id) || 0,
        bookmarks: agg.bookmarksCount.get(ugc.id) || 0,
        comments: agg.commentsCount.get(ugc.id) || 0,
        remixes: ugc.stats.remixes,
      },
      viewer: {
        liked: agg.likedIds.has(ugc.id),
        bookmarked: agg.bookmarkedIds.has(ugc.id),
        following: agg.followedHandles.has(ugc.creatorHandle),
      },
    }));
    if (qRaw) {
      const tokens = qRaw
        .split(/\s+/)
        .map((t) => t.replace(/^#+/, '').toLowerCase())
        .filter(Boolean);
      if (tokens.length > 0) {
        items = items.filter((item) => scoreFeedSearchMatch(item, tokens) >= 0);
      }
    }
    const total = items.length;
    const page = items.slice(cursor, cursor + limit);
    const nextCursor = cursor + page.length < total ? cursor + page.length : null;
    return c.json<FeedResponseDTO>({
      tab,
      items: page,
      total,
      nextCursor,
      kidsSafe,
    });
  }

  const requestOrigin = new URL(c.req.url).origin;
  const [agg, ugcCards, clipIndex, publishedCartridges] = await Promise.all([
    loadFeedAggregation(c.env?.DB, viewerId),
    loadPublicStudioGames(c.env?.DB),
    listAvailableFeedClips(c.env?.FEED_CLIPS),
    loadPublishedCartridges(c.env?.DB),
  ]);

  const seedItems = getAllFeedEligibleGames();
  const cards: Array<
    FeedGameCardDTO & { _curatedRank: number; _engagement: number; _previewTier: 0 | 1 | 2 }
  > = [];
  const seenIds = new Set<string>();

  for (const item of seedItems) {
    const id = item.id;
    if (seenIds.has(id) || isBlockedKidsGame(id)) continue;
    if (agg.reportedIds.has(id)) continue;
    if (categoryFilter && item.entry.category !== categoryFilter) continue;
    seenIds.add(id);

    const clip = clipIndex.get(id);
    const previewMode: FeedPreviewMode =
      item.previewMode === 'live-attract'
        ? 'live-attract'
        : clip
          ? 'video-clip'
          : 'poster';
    const previewVideoUrl = clip
      ? buildPreviewClipUrl(requestOrigin, id, clip.ext, clip.etag, c.env?.FEED_CLIPS_PUBLIC_URL)
      : null;

    const likes = agg.likesCount.get(id) || 0;
    const bookmarks = agg.bookmarksCount.get(id) || 0;
    const comments = agg.commentsCount.get(id) || 0;
    const plays = agg.playsCount.get(id) || 0;
    const engagement = likes * 4 + plays * 1.5 + comments * 5 + bookmarks * 3;
    const following = agg.followedHandles.has(item.creatorHandle);
    const curatedBoost = item.isCuratedLaunch
      ? Math.max(4, 32 - item.curatedRank)
      : 2;
    const liveAttractBoost =
      previewMode === 'live-attract' ? 40 : previewMode === 'video-clip' ? 20 : 0;
    const showcaseBoost = item.entry.route.startsWith('/games/') ? 12 : 0;
    const unplayedBonus = agg.playedIds.has(id) ? 0 : 6;
    const forYouScore =
      curatedBoost +
      showcaseBoost +
      liveAttractBoost +
      Math.min(40, engagement * 0.6) +
      (following ? 25 : 0) +
      unplayedBonus;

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
      previewMode,
      previewVideoUrl,
      previewAudioIncluded: Boolean(clip),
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
      _previewTier: previewMode === 'live-attract' ? 0 : previewMode === 'video-clip' ? 1 : 2,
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
      _previewTier: ugc.previewMode === 'live-attract' ? 0 : ugc.previewMode === 'video-clip' ? 1 : 2,
    });
  }

  // Merge zero-deploy R2/D1 published cartridges (Option B)
  for (const cart of publishedCartridges) {
    if (isBlockedKidsGame(cart.id)) continue;
    if (cart.manifest.featuredInFeed === false) continue;
    if (agg.reportedIds.has(cart.id)) continue;
    if (categoryFilter && cart.category !== categoryFilter) continue;

    const existing = cards.find((item) => item.id === cart.id);
    if (existing) {
      // Zero-deploy metadata override for an already-seeded cartridge
      existing.name = cart.name;
      existing.shortDescription = cart.shortDescription;
      existing.subgenre = cart.subgenre;
      existing.metaLabel = cart.metaLabel;
      existing.gradient = cart.gradient;
      existing.iconKey = cart.iconPath;
      existing.route = cart.manifest.route || existing.route;
      existing.orientationPolicy = cart.orientationPolicy;
      existing.creatorHandle = cart.creatorHandle;
      existing.creatorName = cart.creatorName;
      existing.version = cart.activeVersion;
      continue;
    }
    if (seenIds.has(cart.id)) continue;
    seenIds.add(cart.id);

    const clip = clipIndex.get(cart.id);
    const previewMode: FeedPreviewMode = clip ? 'video-clip' : 'poster';
    const previewVideoUrl = clip
      ? buildPreviewClipUrl(requestOrigin, cart.id, clip.ext, clip.etag, c.env?.FEED_CLIPS_PUBLIC_URL)
      : null;

    const likes = agg.likesCount.get(cart.id) || 0;
    const bookmarks = agg.bookmarksCount.get(cart.id) || 0;
    const comments = agg.commentsCount.get(cart.id) || 0;
    const plays = agg.playsCount.get(cart.id) || 0;
    const engagement = likes * 4 + plays * 1.5 + comments * 5 + bookmarks * 3;
    const following = agg.followedHandles.has(cart.creatorHandle);
    const clipBoost = previewMode === 'video-clip' ? 20 : 0;
    const cartRoute = cart.manifest.route || `/games/${cart.id}/`;
    const showcaseBoost = cartRoute.startsWith('/games/') ? 12 : 0;
    const forYouScore =
      18 + showcaseBoost + clipBoost + Math.min(40, engagement * 0.6) + (following ? 25 : 0);

    cards.push({
      id: cart.id,
      name: cart.name,
      category: cart.category,
      subgenre: cart.subgenre,
      metaLabel: cart.metaLabel,
      shortDescription: cart.shortDescription,
      route: cartRoute,
      iconKey: cart.iconPath,
      gradient: cart.gradient,
      orientationPolicy: cart.orientationPolicy,
      previewMode,
      previewVideoUrl,
      previewAudioIncluded: Boolean(clip),
      creatorHandle: cart.creatorHandle,
      creatorName: cart.creatorName,
      source: 'official',
      remixedFromId: null,
      version: cart.activeVersion,
      stats: { plays, likes, bookmarks, comments, remixes: 0 },
      viewer: {
        liked: agg.likedIds.has(cart.id),
        bookmarked: agg.bookmarkedIds.has(cart.id),
        following,
      },
      feedRankScore: Number((tab === 'trending' ? engagement : forYouScore).toFixed(2)),
      tags: extractNormalizedTags(cart.manifest.tags || [cart.category, 'cartridge'], cart.shortDescription),
      _curatedRank: ugcRank++,
      _engagement: engagement,
      _previewTier: previewMode === 'video-clip' ? 1 : 2,
    });
  }

  // Count public remixes per parent slug so every original game displays its live remix count
  const publicRemixCounts = new Map<string, number>();
  for (const ugc of ugcCards) {
    const pSlug = ugc.remixedFromId?.trim().toLowerCase();
    if (pSlug) {
      publicRemixCounts.set(pSlug, (publicRemixCounts.get(pSlug) || 0) + 1);
    }
  }
  for (const card of cards) {
    const derived = publicRemixCounts.get(card.id) || 0;
    if (derived > 0) {
      card.stats.remixes = Math.max(card.stats.remixes || 0, derived);
    }
  }

  // Compute trending #hashtags across all COPPA-safe, non-reported games before applying search/tag filters
  const popularTags = includeTags ? computePopularTags(cards) : undefined;

  let ranked = cards;
  if (tab === 'following') {
    ranked = ranked.filter((c) => c.viewer.following);
    ranked.sort((a, b) => b._engagement - a._engagement || a._curatedRank - b._curatedRank);
  } else if (tab === 'trending') {
    ranked.sort((a, b) => b._engagement - a._engagement || a._curatedRank - b._curatedRank);
  } else {
    ranked.sort(
      (a, b) =>
        a._previewTier - b._previewTier ||
        b.feedRankScore - a.feedRankScore ||
        a._curatedRank - b._curatedRank
    );
  }

  if (savedOnly) {
    ranked = ranked.filter((item) => item.viewer.bookmarked);
  }
  if (remixedFromFilter) {
    ranked = ranked.filter((item) => item.remixedFromId?.toLowerCase() === remixedFromFilter);
  }
  if (creatorFilter) {
    ranked = ranked.filter((item) => item.creatorHandle.toLowerCase() === creatorFilter);
  }
  if (tagFilter) {
    ranked = ranked.filter((item) => item.tags.some((t) => normalizeHashtag(t) === tagFilter));
  }
  if (modeFilter === 'live') {
    ranked = ranked.filter((item) => item.previewMode === 'live-attract');
  } else if (modeFilter === 'video') {
    ranked = ranked.filter((item) => item.previewMode === 'video-clip');
  } else if (modeFilter === 'playable') {
    ranked = ranked.filter((item) => item.previewMode !== 'poster');
  }
  if (qRaw) {
    const tokens = qRaw
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, '').toLowerCase())
      .filter(Boolean);
    if (tokens.length > 0) {
      const scored = ranked
        .map((item) => ({ item, score: scoreFeedSearchMatch(item, tokens) }))
        .filter((entry) => entry.score >= 0)
        .sort(
          (a, b) =>
            b.score - a.score ||
            a.item._previewTier - b.item._previewTier ||
            b.item.feedRankScore - a.item.feedRankScore ||
            a.item._curatedRank - b.item._curatedRank
        );
      ranked = scored.map((entry) => entry.item);
    }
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
  const page = ranked
    .slice(cursor, cursor + limit)
    .map(({ _curatedRank, _engagement, _previewTier, ...dto }) => dto);
  const nextCursor = cursor + page.length < total ? cursor + page.length : null;

  const payload: FeedResponseDTO = {
    tab,
    items: page,
    total,
    nextCursor,
    kidsSafe,
    ...(popularTags ? { popularTags } : {}),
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
      if (eventTypeRaw === 'play_start') {
        invalidateGlobalFeedCountsCache();
      }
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
// R2 Preview Video+Audio Clips — GET/HEAD/PUT/DELETE /api/feed/clips/*
// ============================================================================
async function serveFeedClip(
  c: {
    env?: Env;
    executionCtx?: { waitUntil: (promise: Promise<unknown>) => void };
    req: { param: (k: string) => string; header: (k: string) => string | undefined; raw: Request };
  },
  isHead: boolean
): Promise<Response> {
  const filename = (c.req.param('filename') || '').trim();
  const match = /^([a-z0-9_-]{2,64})\.(webm|mp4)$/i.exec(filename);
  if (!match) {
    return new Response(JSON.stringify({ error: 'Invalid clip filename' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const slug = normalizeGameSlug(match[1]!);
  const ext = match[2]!.toLowerCase() as 'webm' | 'mp4';
  if (!slug) {
    return new Response(JSON.stringify({ error: 'Invalid game slug' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (isBlockedKidsGame(slug)) {
    return new Response(JSON.stringify({ error: 'Kids-isolated games are excluded from feed clips' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const contentType = ext === 'mp4' ? 'video/mp4' : 'video/webm';
  const key = `clips/${slug}.${ext}`;
  const rangeHeader = c.req.header('Range');
  const hasVersion = new URL(c.req.raw.url).searchParams.has('v');
  const cacheControl = hasVersion
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=604800';
  const edgeCache: Cache | null =
    typeof caches !== 'undefined' && (caches as any).default
      ? ((caches as any).default as Cache)
      : null;

  if (c.env?.FEED_CLIPS) {
    if (isHead) {
      const head = await c.env.FEED_CLIPS.head(key);
      if (!head) return new Response(null, { status: 404 });
      return new Response(null, {
        status: 200,
        headers: {
          'Content-Type': head.httpMetadata?.contentType || contentType,
          'Content-Length': String(head.size),
          'Accept-Ranges': 'bytes',
          ETag: `"${cleanEtag(head.etag || head.httpEtag)}"`,
          'Cache-Control': cacheControl,
          'Cross-Origin-Resource-Policy': 'cross-origin',
        },
      });
    }

    // Try Cloudflare Edge Cache first (serves both 200 and 206 Range slices directly from PoP!)
    if (edgeCache) {
      try {
        const cached = await edgeCache.match(c.req.raw);
        if (cached) return cached;
      } catch {
        // Ignore edge cache read failures
      }
    }

    // Single-pass R2 GET (eliminates sequential .head() + .get() double round-trip)
    const obj = await c.env.FEED_CLIPS.get(key);
    if (!obj || !obj.body) return new Response(null, { status: 404 });

    const bytes = new Uint8Array(await obj.arrayBuffer());
    const fullHeaders = new Headers({
      'Content-Type': obj.httpMetadata?.contentType || contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(bytes.byteLength),
      ETag: `"${cleanEtag(obj.etag || obj.httpEtag)}"`,
      'Cache-Control': cacheControl,
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });

    // Populate Edge Cache with the canonical 200 OK object (never cache 206 directly)
    if (edgeCache) {
      try {
        const cacheReq = new Request(c.req.raw.url, { method: 'GET' });
        const cacheRes = new Response(bytes.slice(), { status: 200, headers: fullHeaders });
        const putPromise = edgeCache.put(cacheReq, cacheRes).catch(() => {});
        if (c.executionCtx && typeof c.executionCtx.waitUntil === 'function') {
          c.executionCtx.waitUntil(putPromise);
        } else {
          void putPromise;
        }
      } catch {
        // Ignore edge cache write failures
      }
    }

    if (rangeHeader) {
      const parsed = parseByteRange(rangeHeader, bytes.byteLength);
      if (parsed === 'invalid') {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${bytes.byteLength}` },
        });
      }
      if (parsed) {
        const slice = bytes.subarray(parsed.start, parsed.end + 1);
        const rangeHeaders = new Headers(fullHeaders);
        rangeHeaders.set('Content-Length', String(slice.byteLength));
        rangeHeaders.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${bytes.byteLength}`);
        return new Response(slice, { status: 206, headers: rangeHeaders });
      }
    }

    return new Response(bytes, { status: 200, headers: fullHeaders });
  }

  // Memory fallback (local tests without R2 binding)
  const mem = memClips.get(slug);
  if (!mem || mem.ext !== ext) {
    return new Response(null, { status: 404 });
  }
  const baseHeaders = new Headers({
    'Content-Type': mem.contentType,
    'Accept-Ranges': 'bytes',
    ETag: `"${mem.etag}"`,
    'Cache-Control': 'public, max-age=604800',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  if (isHead) {
    baseHeaders.set('Content-Length', String(mem.bytes.byteLength));
    return new Response(null, { status: 200, headers: baseHeaders });
  }
  if (rangeHeader) {
    const parsed = parseByteRange(rangeHeader, mem.bytes.byteLength);
    if (parsed === 'invalid') {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${mem.bytes.byteLength}` },
      });
    }
    if (parsed) {
      const slice = mem.bytes.slice(parsed.start, parsed.end + 1);
      baseHeaders.set('Content-Length', String(slice.byteLength));
      baseHeaders.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${mem.bytes.byteLength}`);
      return new Response(slice, { status: 206, headers: baseHeaders });
    }
  }
  baseHeaders.set('Content-Length', String(mem.bytes.byteLength));
  return new Response(mem.bytes.slice(), { status: 200, headers: baseHeaders });
}

feedRouter.get('/clips/:filename', (c) => serveFeedClip(c, false));
feedRouter.on('HEAD', '/clips/:filename', (c) => serveFeedClip(c, true));

feedRouter.put('/clips/:slug', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const slug = normalizeGameSlug(c.req.param('slug'));
  if (!slug) {
    return c.json({ error: 'Valid game slug required' }, 400);
  }
  if (isBlockedKidsGame(slug)) {
    return c.json({ error: 'Kids-isolated games are excluded from feed clips' }, 403);
  }

  const rawType = (c.req.header('Content-Type') || '').split(';')[0]!.trim().toLowerCase();
  if (rawType !== 'video/webm' && rawType !== 'video/mp4') {
    return c.json({ error: 'Content-Type must be video/webm or video/mp4' }, 415);
  }
  const ext: 'webm' | 'mp4' = rawType === 'video/mp4' ? 'mp4' : 'webm';
  const altExt: 'webm' | 'mp4' = ext === 'mp4' ? 'webm' : 'mp4';

  const buf = await c.req.arrayBuffer();
  if (buf.byteLength <= 0 || buf.byteLength > MAX_CLIP_UPLOAD_BYTES) {
    return c.json({ error: `Clip size must be between 1 byte and ${MAX_CLIP_UPLOAD_BYTES} bytes` }, 413);
  }
  const bytes = new Uint8Array(buf);
  const etag = makeClipEtag(bytes);
  const key = `clips/${slug}.${ext}`;

  if (c.env?.FEED_CLIPS) {
    await c.env.FEED_CLIPS.put(key, bytes, {
      httpMetadata: {
        contentType: rawType,
        cacheControl: 'public, max-age=604800',
      },
    });
    await c.env.FEED_CLIPS.delete(`clips/${slug}.${altExt}`).catch(() => {});
  } else {
    memClips.set(slug, { ext, contentType: rawType, bytes, etag });
  }
  invalidateFeedClipIndexCache();

  const requestOrigin = new URL(c.req.url).origin;
  const previewVideoUrl = buildPreviewClipUrl(
    requestOrigin,
    slug,
    ext,
    etag,
    c.env?.FEED_CLIPS_PUBLIC_URL
  );
  return c.json({ ok: true, slug, key, size: bytes.byteLength, contentType: rawType, previewVideoUrl });
});

feedRouter.delete('/clips/:slug', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const slug = normalizeGameSlug(c.req.param('slug'));
  if (!slug) {
    return c.json({ error: 'Valid game slug required' }, 400);
  }
  if (c.env?.FEED_CLIPS) {
    await Promise.all([
      c.env.FEED_CLIPS.delete(`clips/${slug}.webm`).catch(() => {}),
      c.env.FEED_CLIPS.delete(`clips/${slug}.mp4`).catch(() => {}),
    ]);
  } else {
    memClips.delete(slug);
  }
  invalidateFeedClipIndexCache();
  return c.json({ ok: true, slug });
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
      invalidateGlobalFeedCountsCache();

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
      invalidateGlobalFeedCountsCache();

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
      invalidateGlobalFeedCountsCache();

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
