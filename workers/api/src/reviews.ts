/**
 * Game Ratings, Reviews & Catalog Popularity Metrics Service
 *
 * - Aggregates live play counts (from player_score_records) & ratings (from game_reviews) in 1 batch
 * - Google-Auth-gated review creation/upsert (1 review per player per game)
 * - Supports optional "Post anonymously" display flag (`is_anonymous_display = 1`) hiding name & avatar publicly
 * - Keeps Kids Zone games (piano, bubbles) strictly isolated from user reviews
 */

import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import { canonicalizeGameId, isKidsIsolatedGame } from '@crickiq/game-engine';
import { ensurePlayer, getPlayerAuthStatus, type Env } from './db';

export interface CatalogGameMetric {
  playsCount: number;
  ratingsCount: number;
  avgRating: number;
  weightedScore: number;
}

export interface ReviewBreakdown {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface GameReviewSummary {
  avgRating: number;
  ratingsCount: number;
  breakdown: ReviewBreakdown;
}

export interface PublicGameReviewDTO {
  id: string;
  gameId: string;
  rating: number;
  reviewText: string | null;
  authorName: string;
  avatarUrl: string | null;
  isAnonymous: boolean;
  isMine: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MemReviewRecord {
  id: string;
  gameId: string;
  playerId: string;
  authorName: string;
  avatarUrl: string | null;
  rating: number;
  reviewText: string | null;
  isAnonymous: boolean;
  status: 'published' | 'hidden';
  createdAt: string;
  updatedAt: string;
}

const memoryReviews = new Map<string, MemReviewRecord>();

export function resetMemoryReviewsStore(): void {
  memoryReviews.clear();
}

function emptyBreakdown(): ReviewBreakdown {
  return { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
}

function computeWeightedScore(ratingsCount: number, avgRating: number): number {
  if (ratingsCount <= 0 || avgRating <= 0) return 0;
  const m = 3;
  const prior = 4.2;
  return Number((((ratingsCount / (ratingsCount + m)) * avgRating) + ((m / (ratingsCount + m)) * prior)).toFixed(3));
}

function sanitizeReviewText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const stripped = raw
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
  return stripped.length > 0 ? stripped : null;
}

/**
 * Single batched endpoint returning play counts and ratings across all games.
 */
export async function getCatalogMetrics(db?: D1Database): Promise<Record<string, CatalogGameMetric>> {
  const result: Record<string, CatalogGameMetric> = {};

  if (db) {
    try {
      const [playsRows, reviewRows] = await Promise.all([
        db.prepare(
          `SELECT game_id, COUNT(*) AS playsCount
           FROM player_score_records
           GROUP BY game_id`
        ).all<{ game_id: string; playsCount: number }>(),
        db.prepare(
          `SELECT game_id, COUNT(*) AS ratingsCount, AVG(rating) AS avgRating
           FROM game_reviews
           WHERE status = 'published'
           GROUP BY game_id`
        ).all<{ game_id: string; ratingsCount: number; avgRating: number }>(),
      ]);

      for (const r of playsRows.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        const existing = result[gid] || { playsCount: 0, ratingsCount: 0, avgRating: 0, weightedScore: 0 };
        existing.playsCount += Number(r.playsCount || 0);
        result[gid] = existing;
      }

      for (const r of reviewRows.results || []) {
        const gid = canonicalizeGameId(r.game_id);
        const cnt = Number(r.ratingsCount || 0);
        const avg = Number(Number(r.avgRating || 0).toFixed(2));
        const existing = result[gid] || { playsCount: 0, ratingsCount: 0, avgRating: 0, weightedScore: 0 };
        existing.ratingsCount = cnt;
        existing.avgRating = avg;
        existing.weightedScore = computeWeightedScore(cnt, avg);
        result[gid] = existing;
      }

      return result;
    } catch (err) {
      console.error('[Reviews] Failed to load catalog metrics from D1:', err);
      return result;
    }
  }

  // Memory fallback
  const grouped = new Map<string, { sum: number; count: number }>();
  for (const rec of memoryReviews.values()) {
    if (rec.status !== 'published') continue;
    const g = grouped.get(rec.gameId) || { sum: 0, count: 0 };
    g.sum += rec.rating;
    g.count += 1;
    grouped.set(rec.gameId, g);
  }
  for (const [gid, stats] of grouped.entries()) {
    const avg = Number((stats.sum / stats.count).toFixed(2));
    result[gid] = {
      playsCount: 0,
      ratingsCount: stats.count,
      avgRating: avg,
      weightedScore: computeWeightedScore(stats.count, avg),
    };
  }
  return result;
}

/**
 * Fetches star summary, published reviews (with strict anonymity masking), and caller's own review.
 */
export async function getGameReviews(
  params: {
    gameId: string;
    requesterPlayerId?: string;
    sort?: 'recent' | 'highest' | 'lowest';
    limit?: number;
  },
  db?: D1Database
): Promise<{
  gameId: string;
  reviewsDisabled: boolean;
  reason?: string;
  summary: GameReviewSummary;
  reviews: PublicGameReviewDTO[];
  myReview: PublicGameReviewDTO | null;
}> {
  const gameId = canonicalizeGameId(params.gameId);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const requester = params.requesterPlayerId || '';

  if (isKidsIsolatedGame(gameId) || gameId === 'kids-zone' || gameId === 'kids') {
    return {
      gameId,
      reviewsDisabled: true,
      reason: 'KIDS_COPPA_ISOLATED',
      summary: { avgRating: 0, ratingsCount: 0, breakdown: emptyBreakdown() },
      reviews: [],
      myReview: null,
    };
  }

  if (db) {
    try {
      const orderClause =
        params.sort === 'highest'
          ? 'r.rating DESC, r.updated_at DESC'
          : params.sort === 'lowest'
          ? 'r.rating ASC, r.updated_at DESC'
          : 'r.updated_at DESC';

      const [summaryRows, reviewRows] = await Promise.all([
        db.prepare(
          `SELECT rating, COUNT(*) AS cnt
           FROM game_reviews
           WHERE game_id = ? AND status = 'published'
           GROUP BY rating`
        ).bind(gameId).all<{ rating: number; cnt: number }>(),
        db.prepare(
          `SELECT r.id, r.game_id, r.player_id, r.rating, r.review_text,
                  r.is_anonymous_display, r.created_at, r.updated_at,
                  pl.nickname, pl.avatar_url
           FROM game_reviews r
           LEFT JOIN players pl ON pl.id = r.player_id
           WHERE r.game_id = ? AND r.status = 'published'
           ORDER BY ${orderClause}
           LIMIT ?`
        ).bind(gameId, limit).all<any>(),
      ]);

      const breakdown = emptyBreakdown();
      let total = 0;
      let weightedSum = 0;
      for (const s of summaryRows.results || []) {
        const star = Number(s.rating) as 1 | 2 | 3 | 4 | 5;
        const cnt = Number(s.cnt || 0);
        if (star >= 1 && star <= 5) {
          breakdown[star] = cnt;
          total += cnt;
          weightedSum += star * cnt;
        }
      }

      const avgRating = total > 0 ? Number((weightedSum / total).toFixed(2)) : 0;
      let myReview: PublicGameReviewDTO | null = null;

      const reviews: PublicGameReviewDTO[] = (reviewRows.results || []).map((r: any) => {
        const isAnonymous = Boolean(r.is_anonymous_display);
        const isMine = Boolean(requester && r.player_id === requester);
        const dto: PublicGameReviewDTO = {
          id: r.id,
          gameId: r.game_id,
          rating: Number(r.rating),
          reviewText: r.review_text || null,
          authorName: isAnonymous ? 'Anonymous Player' : (r.nickname || 'Player'),
          avatarUrl: isAnonymous ? null : (r.avatar_url || null),
          isAnonymous,
          isMine,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        };
        if (isMine) myReview = dto;
        return dto;
      });

      if (!myReview && requester) {
        const mine = await db.prepare(
          `SELECT r.id, r.game_id, r.rating, r.review_text, r.is_anonymous_display, r.created_at, r.updated_at,
                  pl.nickname, pl.avatar_url
           FROM game_reviews r
           LEFT JOIN players pl ON pl.id = r.player_id
           WHERE r.game_id = ? AND r.player_id = ? LIMIT 1`
        ).bind(gameId, requester).first<any>();
        if (mine) {
          const isAnon = Boolean(mine.is_anonymous_display);
          myReview = {
            id: mine.id,
            gameId: mine.game_id,
            rating: Number(mine.rating),
            reviewText: mine.review_text || null,
            authorName: isAnon ? 'Anonymous Player' : (mine.nickname || 'Player'),
            avatarUrl: isAnon ? null : (mine.avatar_url || null),
            isAnonymous: isAnon,
            isMine: true,
            createdAt: mine.created_at,
            updatedAt: mine.updated_at,
          };
        }
      }

      return {
        gameId,
        reviewsDisabled: false,
        summary: { avgRating, ratingsCount: total, breakdown },
        reviews,
        myReview,
      };
    } catch (err) {
      console.error('[Reviews] Failed to load reviews from D1:', err);
    }
  }

  // Memory fallback
  const matching = Array.from(memoryReviews.values()).filter(
    (r) => r.gameId === gameId && r.status === 'published'
  );
  matching.sort((a, b) => {
    if (params.sort === 'highest') return b.rating - a.rating || b.updatedAt.localeCompare(a.updatedAt);
    if (params.sort === 'lowest') return a.rating - b.rating || b.updatedAt.localeCompare(a.updatedAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const breakdown = emptyBreakdown();
  let sum = 0;
  for (const r of matching) {
    const s = r.rating as 1 | 2 | 3 | 4 | 5;
    breakdown[s] += 1;
    sum += r.rating;
  }
  const avgRating = matching.length > 0 ? Number((sum / matching.length).toFixed(2)) : 0;

  let myReview: PublicGameReviewDTO | null = null;
  const reviews: PublicGameReviewDTO[] = matching.slice(0, limit).map((r) => {
    const isMine = Boolean(requester && r.playerId === requester);
    const dto: PublicGameReviewDTO = {
      id: r.id,
      gameId: r.gameId,
      rating: r.rating,
      reviewText: r.reviewText,
      authorName: r.isAnonymous ? 'Anonymous Player' : r.authorName,
      avatarUrl: r.isAnonymous ? null : r.avatarUrl,
      isAnonymous: r.isAnonymous,
      isMine,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
    if (isMine) myReview = dto;
    return dto;
  });

  return {
    gameId,
    reviewsDisabled: false,
    summary: { avgRating, ratingsCount: matching.length, breakdown },
    reviews,
    myReview,
  };
}

/**
 * Upserts a Google-authenticated player's rating & optional review for a game.
 * When `postAnonymously` is true, public reads mask name & avatar while keeping 1-per-player anti-spam enforcement.
 */
export async function upsertGameReview(
  input: {
    gameId: string;
    playerId: string;
    rating: number;
    reviewText?: unknown;
    postAnonymously?: boolean;
  },
  db?: D1Database
): Promise<{
  ok: boolean;
  status: number;
  requiresAuth?: boolean;
  error?: string;
  review?: PublicGameReviewDTO;
  summary?: GameReviewSummary;
}> {
  const gameId = canonicalizeGameId(input.gameId);

  if (isKidsIsolatedGame(gameId) || gameId === 'kids-zone' || gameId === 'kids') {
    return { ok: false, status: 403, error: 'KIDS_REVIEWS_DISABLED' };
  }

  const authStatus = await getPlayerAuthStatus(input.playerId, db);
  if (!authStatus.isGoogleAuthenticated) {
    return {
      ok: false,
      status: 401,
      requiresAuth: true,
      error: 'SIGN_IN_REQUIRED',
    };
  }

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return { ok: false, status: 400, error: 'rating must be an integer between 1 and 5.' };
  }

  const sanitizedText = sanitizeReviewText(input.reviewText);
  const isAnon = Boolean(input.postAnonymously);
  const now = new Date().toISOString();
  const reviewId = `rev_${crypto.randomUUID()}`;

  if (db) {
    await ensurePlayer(input.playerId, db);
    await db.prepare(`
      INSERT INTO game_reviews (
        id, game_id, player_id, rating, review_text, is_anonymous_display, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?)
      ON CONFLICT(game_id, player_id) DO UPDATE SET
        rating = excluded.rating,
        review_text = excluded.review_text,
        is_anonymous_display = excluded.is_anonymous_display,
        status = 'published',
        updated_at = excluded.updated_at
    `).bind(reviewId, gameId, input.playerId, input.rating, sanitizedText, isAnon ? 1 : 0, now, now).run();
  } else {
    const key = `${gameId}:${input.playerId}`;
    const existing = memoryReviews.get(key);
    memoryReviews.set(key, {
      id: existing?.id || reviewId,
      gameId,
      playerId: input.playerId,
      authorName: authStatus.nickname || 'Player',
      avatarUrl: null,
      rating: input.rating,
      reviewText: sanitizedText,
      isAnonymous: isAnon,
      status: 'published',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
  }

  const loaded = await getGameReviews({ gameId, requesterPlayerId: input.playerId }, db);
  return {
    ok: true,
    status: 200,
    review: loaded.myReview ?? undefined,
    summary: loaded.summary,
  };
}

export const catalogRouter = new Hono<{ Bindings: Env }>();

catalogRouter.get('/metrics', async (c) => {
  const metrics = await getCatalogMetrics(c.env?.DB);
  return c.json({ metrics });
});
