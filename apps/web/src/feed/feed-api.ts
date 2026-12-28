/**
 * Feed & Social API Client
 *
 * Talks to Cloudflare Workers `/api/feed`, `/api/social/*`, and `/api/scores/leaderboard`.
 * Falls back cleanly to curated offline metadata with ZERO synthetic counters when offline.
 */

import {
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
import { getApiBaseUrl, getPlayerId } from '../services/storage';

export interface FeedLeaderboardEntry {
  rank: number;
  nickname: string;
  score: number;
  durationSeconds?: number;
}

function buildHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const playerId = getPlayerId();
  if (playerId) {
    headers['X-Player-ID'] = playerId;
  }
  if (typeof localStorage !== 'undefined') {
    const token = localStorage.getItem('gamepad_session_token');
    if (token) headers['X-Session-Token'] = token;
    const nick =
      localStorage.getItem('gamepad_player_nickname') ||
      localStorage.getItem('crickiq_player_nickname');
    if (nick && nick.trim()) {
      headers['X-Player-Nickname'] = nick.trim();
    }
  }
  return headers;
}

export function buildOfflineFallbackFeed(
  tab: FeedTab,
  pinnedGameSlug?: string | null
): FeedResponseDTO {
  if (tab === 'following') {
    return {
      tab,
      items: [],
      total: 0,
      nextCursor: null,
      kidsSafe: false,
    };
  }

  const eligible = getAllFeedEligibleGames();
  const items: FeedGameCardDTO[] = [];
  for (const item of eligible) {
    if (item.entry.category === 'kids' || isKidsIsolatedGame(item.id)) continue;
    items.push({
      id: item.id,
      name: item.entry.name,
      category: item.entry.category,
      subgenre: item.entry.subgenre,
      metaLabel: item.entry.metaLabel,
      shortDescription: item.entry.shortDescription,
      route: item.entry.route,
      iconKey: item.entry.iconKey,
      gradient: item.entry.gradient,
      orientationPolicy: item.entry.orientationPolicy ?? getGameOrientationPolicy(item.id),
      previewMode: item.previewMode,
      previewVideoUrl: null,
      previewAudioIncluded: false,
      creatorHandle: item.creatorHandle,
      creatorName: item.creatorName,
      source: 'official',
      remixedFromId: null,
      version: 1,
      stats: {
        plays: 0,
        likes: 0,
        bookmarks: 0,
        comments: 0,
        remixes: 0,
      },
      viewer: {
        liked: false,
        bookmarked: false,
        following: false,
      },
      feedRankScore: item.isCuratedLaunch ? Math.max(4, 32 - item.curatedRank) : 2,
      tags: item.tags,
    });
  }

  const normalizedPin = typeof pinnedGameSlug === 'string' ? pinnedGameSlug.trim().toLowerCase() : '';
  if (normalizedPin && !isKidsIsolatedGame(normalizedPin)) {
    const idx = items.findIndex((item) => item.id === normalizedPin);
    if (idx > 0) {
      const [pinned] = items.splice(idx, 1);
      if (pinned) items.unshift(pinned);
    }
  }

  return {
    tab,
    items,
    total: items.length,
    nextCursor: null,
    kidsSafe: false,
  };
}

export async function fetchFeed(params: {
  tab: FeedTab;
  cursor?: number;
  limit?: number;
  game?: string | null;
  category?: string | null;
}): Promise<{ data: FeedResponseDTO; offline: boolean }> {
  const qs = new URLSearchParams();
  qs.set('tab', params.tab);
  if (typeof params.cursor === 'number' && params.cursor > 0) {
    qs.set('cursor', String(params.cursor));
  }
  qs.set('limit', String(params.limit ?? 15));
  if (params.game) qs.set('game', params.game);
  if (params.category) qs.set('category', params.category);

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/feed?${qs.toString()}`, {
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as FeedResponseDTO;
    if (!data || !Array.isArray(data.items)) {
      throw new Error('Invalid feed payload');
    }
    return { data, offline: false };
  } catch {
    const fallback = buildOfflineFallbackFeed(params.tab, params.game);
    return { data: fallback, offline: true };
  }
}

export async function recordFeedEvent(
  gameId: string,
  eventType: FeedTelemetryEventType,
  durationSec?: number
): Promise<void> {
  if (!gameId || isKidsIsolatedGame(gameId)) return;
  try {
    await fetch(`${getApiBaseUrl()}/api/feed/event`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({
        gameId,
        eventType,
        durationSec: typeof durationSec === 'number' ? Math.max(0, Math.round(durationSec)) : 0,
      }),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function toggleGameLike(
  gameId: string
): Promise<{ ok: boolean; liked?: boolean; likesCount?: number }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/social/like`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ gameId }),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; liked: boolean; likesCount: number };
  } catch {
    return { ok: false };
  }
}

export async function toggleGameBookmark(
  gameId: string
): Promise<{ ok: boolean; bookmarked?: boolean; bookmarksCount?: number }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/social/bookmark`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ gameId }),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; bookmarked: boolean; bookmarksCount: number };
  } catch {
    return { ok: false };
  }
}

export async function toggleCreatorFollow(
  creatorHandle: string
): Promise<{ ok: boolean; following?: boolean; followersCount?: number }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/social/follow`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ creatorHandle }),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; following: boolean; followersCount: number };
  } catch {
    return { ok: false };
  }
}

export async function fetchGameComments(gameId: string): Promise<GameCommentDTO[]> {
  try {
    const res = await fetch(
      `${getApiBaseUrl()}/api/social/comments/${encodeURIComponent(gameId)}`,
      {
        credentials: 'include',
        headers: buildHeaders(false),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { comments?: GameCommentDTO[] };
    return Array.isArray(data.comments) ? data.comments : [];
  } catch {
    return [];
  }
}

export async function postGameComment(
  gameId: string,
  text: string
): Promise<{ ok: boolean; comment?: GameCommentDTO; commentsCount?: number; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBaseUrl()}/api/social/comments/${encodeURIComponent(gameId)}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ text }),
      }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      comment?: GameCommentDTO;
      commentsCount?: number;
      error?: string;
    };
    if (!res.ok) return { ok: false, error: data.error || 'Could not post comment' };
    return {
      ok: true,
      comment: data.comment,
      commentsCount: data.commentsCount,
    };
  } catch {
    return { ok: false, error: 'Network error posting comment' };
  }
}

export async function reportGame(
  gameId: string,
  reason: string,
  details?: string
): Promise<{ ok: boolean; hidden?: boolean }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/social/report`, {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ gameId, reason, details }),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as { ok: boolean; hidden: boolean };
  } catch {
    return { ok: false };
  }
}

export async function fetchGameLeaderboard(
  gameId: string,
  category: string
): Promise<FeedLeaderboardEntry[]> {
  const timeframe = category === 'arcade' ? 'arcade' : 'weekly';
  try {
    const res = await fetch(
      `${getApiBaseUrl()}/api/scores/leaderboard?game=${encodeURIComponent(gameId)}&timeframe=${timeframe}`,
      {
        credentials: 'include',
        headers: buildHeaders(false),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { entries?: any[] };
    if (!Array.isArray(data.entries)) return [];
    return data.entries.map((entry, idx) => ({
      rank: typeof entry.rank === 'number' ? entry.rank : idx + 1,
      nickname: typeof entry.nickname === 'string' && entry.nickname.trim() ? entry.nickname : 'Player',
      score: Number(entry.score ?? entry.totalScore ?? 0),
      durationSeconds:
        typeof entry.durationSeconds === 'number' ? entry.durationSeconds : undefined,
    }));
  } catch {
    return [];
  }
}
