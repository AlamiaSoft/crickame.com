import type { GamePackageV2 } from '@crickiq/game-engine';
import { getApiBaseUrl, getPlayerId } from './storage';

export type StudioVisibility = 'private' | 'friends' | 'unlisted' | 'public';

export interface StudioRemixSummary {
  slug: string;
  title: string;
  authorDisplay: string;
  visibility: StudioVisibility;
  parentSlug: string | null;
  playCount: number;
  remixCount: number;
  createdAt: number;
  updatedAt: number;
  playUrl: string;
  feedUrl: string | null;
  package?: GamePackageV2;
}

export interface StudioProjectSummary {
  id: string;
  slug: string;
  baseGameId: string;
  title: string;
  visibility: string;
  revision: number;
  updatedAt: number;
}

const LOCAL_REMIXES_KEY = 'gamepad_my_remixes_v1';
const MAX_LOCAL_REMIXES = 50;

export function getStudioAuthHeaders(includeJson = false): Record<string, string> {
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

interface LocalRemixRecord {
  slug: string;
  title: string;
  parentSlug: string | null;
  visibility: StudioVisibility;
  savedAt: number;
}

function readLocalRemixes(): LocalRemixRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_REMIXES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalRemixRecord =>
        Boolean(item && typeof item.slug === 'string' && item.slug.trim().length > 0)
    );
  } catch {
    return [];
  }
}

export function recordLocalPublishedRemix(entry: {
  slug: string;
  title: string;
  parentSlug?: string | null;
  visibility: StudioVisibility;
}): void {
  if (typeof localStorage === 'undefined') return;
  const cleaned = entry.slug.trim().toLowerCase();
  if (!cleaned) return;
  const existing = readLocalRemixes().filter((r) => r.slug !== cleaned);
  const next: LocalRemixRecord[] = [
    {
      slug: cleaned,
      title: entry.title,
      parentSlug: entry.parentSlug ?? null,
      visibility: entry.visibility,
      savedAt: Date.now(),
    },
    ...existing,
  ].slice(0, MAX_LOCAL_REMIXES);
  try {
    localStorage.setItem(LOCAL_REMIXES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function listLocalPublishedRemixSlugs(): string[] {
  return readLocalRemixes().map((r) => r.slug);
}

export function removeLocalPublishedRemix(slug: string): void {
  if (typeof localStorage === 'undefined') return;
  const cleaned = slug.trim().toLowerCase();
  const next = readLocalRemixes().filter((r) => r.slug !== cleaned);
  try {
    localStorage.setItem(LOCAL_REMIXES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export function buildAbsolutePlayUrl(slug: string): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://play.gamepad.win';
  return `${origin}/arcade/play/${encodeURIComponent(slug)}`;
}

export function buildAbsoluteFeedUrl(slug: string): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://play.gamepad.win';
  return `${origin}/?g=${encodeURIComponent(slug)}`;
}

export async function shareOrCopyUrl(params: {
  title: string;
  text?: string;
  url: string;
  preferCopy?: boolean;
}): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && !params.preferCopy && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'failed';
      }
      // Fall through to clipboard copy
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(params.url);
      return 'copied';
    } catch {
      // Fall through
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = params.url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }
  return 'failed';
}

export async function fetchMyStudioCreations(): Promise<{
  playerId: string | null;
  remixes: StudioRemixSummary[];
  projects: StudioProjectSummary[];
}> {
  const slugs = listLocalPublishedRemixSlugs();
  const qs = slugs.length > 0 ? `?slugs=${encodeURIComponent(slugs.join(','))}` : '';
  const res = await fetch(`${getApiBaseUrl()}/api/studio/my-creations${qs}`, {
    method: 'GET',
    credentials: 'include',
    headers: getStudioAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to load your creations (${res.status})`);
  }
  const data = (await res.json()) as {
    playerId?: string | null;
    remixes?: StudioRemixSummary[];
    projects?: StudioProjectSummary[];
  };
  return {
    playerId: data.playerId ?? null,
    remixes: Array.isArray(data.remixes) ? data.remixes : [],
    projects: Array.isArray(data.projects) ? data.projects : [],
  };
}

export async function updateFactoryRemix(
  slug: string,
  patch: { visibility?: StudioVisibility; title?: string }
): Promise<{
  updated: boolean;
  slug: string;
  title: string;
  visibility: StudioVisibility;
  playUrl: string;
  feedUrl: string | null;
}> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(slug)}`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: getStudioAuthHeaders(true),
      body: JSON.stringify(patch),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    updated?: boolean;
    slug?: string;
    title?: string;
    visibility?: StudioVisibility;
    playUrl?: string;
    feedUrl?: string | null;
    error?: string;
  };
  if (!res.ok || !data.updated) {
    throw new Error(data.error || `Failed to update remix (${res.status})`);
  }
  recordLocalPublishedRemix({
    slug: data.slug || slug,
    title: data.title || patch.title || slug,
    visibility: data.visibility || patch.visibility || 'private',
  });
  return {
    updated: true,
    slug: data.slug || slug,
    title: data.title || slug,
    visibility: data.visibility || 'private',
    playUrl: data.playUrl || `/arcade/play/${slug}`,
    feedUrl: data.feedUrl ?? null,
  };
}

export async function deleteFactoryRemix(slug: string): Promise<void> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(slug)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: getStudioAuthHeaders(),
    }
  );
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Failed to delete remix (${res.status})`);
  }
  removeLocalPublishedRemix(slug);
}

export async function fetchPublicRemixes(parentSlug: string): Promise<{
  parentSlug: string;
  total: number;
  remixes: StudioRemixSummary[];
}> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(parentSlug)}/remixes`,
    {
      method: 'GET',
      credentials: 'include',
      headers: getStudioAuthHeaders(),
    }
  );
  if (!res.ok) {
    return { parentSlug, total: 0, remixes: [] };
  }
  const data = (await res.json()) as {
    parentSlug?: string;
    total?: number;
    remixes?: StudioRemixSummary[];
  };
  return {
    parentSlug: data.parentSlug || parentSlug,
    total: Number(data.total || 0),
    remixes: Array.isArray(data.remixes) ? data.remixes : [],
  };
}
