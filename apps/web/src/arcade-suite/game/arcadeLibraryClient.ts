/**
 * Typed HTTP Client for the Games & Modular Assets Library API
 *
 * Talks to `/api/games/*` and `/api/assets/*` — served by Express in local dev
 * and by Cloudflare Workers + D1 in production with the exact same JSON contract.
 */
import { getApiBaseUrl } from '../../services/storage';
import type {
  ArcadeAssetRecord,
  ArcadeAssetType,
  ArcadeGameRecord,
  TemplateKind,
} from './arcadeAssets';
import type { GameSpecV1 } from './gameSpec';

export function buildShortGameShareUrl(slug: string): string {
  const clean = slug.trim().toLowerCase();
  if (typeof window === 'undefined') return `/studio?game=${encodeURIComponent(clean)}`;
  const url = new URL('/studio', window.location.origin);
  url.searchParams.set('game', clean);
  return url.toString();
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchCloudGames(filters?: {
  kind?: 'all' | TemplateKind;
  mechanic?: string;
  q?: string;
}): Promise<ArcadeGameRecord[]> {
  const params = new URLSearchParams();
  if (filters?.kind && filters.kind !== 'all') params.set('kind', filters.kind);
  if (filters?.mechanic) params.set('mechanic', filters.mechanic);
  if (filters?.q) params.set('q', filters.q);
  const qs = params.toString();
  const res = await fetch(`${getApiBaseUrl()}/api/studio/games${qs ? `?${qs}` : ''}`, {
    credentials: 'include',
  });
  const data = await parseApiJson<{ games: ArcadeGameRecord[] }>(res);
  return Array.isArray(data.games) ? data.games : [];
}

export async function fetchGameBySlug(slug: string): Promise<ArcadeGameRecord | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const res = await fetch(`${getApiBaseUrl()}/api/studio/games/${encodeURIComponent(clean)}`, {
    credentials: 'include',
  });
  if (res.status === 404) return null;
  const data = await parseApiJson<{ game: ArcadeGameRecord }>(res);
  return data.game ?? null;
}

export async function saveCloudGame(input: {
  spec: GameSpecV1;
  slug?: string;
  author?: string;
  templateKind?: 'user' | 'community';
  promptSummary?: string;
}): Promise<{ game: ArcadeGameRecord; shareUrl: string }> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/games`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      spec: input.spec,
      slug: input.slug,
      author: input.author ?? input.spec.author,
      templateKind: input.templateKind ?? 'user',
      promptSummary: input.promptSummary ?? '',
    }),
  });
  const data = await parseApiJson<{ game: ArcadeGameRecord }>(res);
  return {
    game: data.game,
    shareUrl: buildShortGameShareUrl(data.game.slug),
  };
}

export async function remixCloudGame(slug: string, author = 'Player'): Promise<ArcadeGameRecord> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/studio/games/${encodeURIComponent(slug)}/remix`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author }),
    }
  );
  const data = await parseApiJson<{ game: ArcadeGameRecord }>(res);
  return data.game;
}

export async function recordGamePlay(slug: string): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/api/studio/games/${encodeURIComponent(slug)}/play`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Non-critical telemetry
  }
}

export async function deleteCloudGame(slug: string): Promise<void> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/games/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseApiJson<{ ok: boolean }>(res);
}

export async function fetchCloudAssets(filters?: {
  type?: 'all' | ArcadeAssetType;
  kind?: 'all' | TemplateKind;
}): Promise<ArcadeAssetRecord[]> {
  const params = new URLSearchParams();
  if (filters?.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters?.kind && filters.kind !== 'all') params.set('kind', filters.kind);
  const qs = params.toString();
  const res = await fetch(`${getApiBaseUrl()}/api/studio/assets${qs ? `?${qs}` : ''}`, {
    credentials: 'include',
  });
  const data = await parseApiJson<{ assets: ArcadeAssetRecord[] }>(res);
  return Array.isArray(data.assets) ? data.assets : [];
}

export async function saveCloudAsset(
  asset: ArcadeAssetRecord,
  author?: string
): Promise<ArcadeAssetRecord> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/assets`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      asset,
      author: author ?? asset.author,
    }),
  });
  const data = await parseApiJson<{ asset: ArcadeAssetRecord }>(res);
  return data.asset;
}

export async function remixCloudAsset(slug: string, author = 'Player'): Promise<ArcadeAssetRecord> {
  const res = await fetch(
    `${getApiBaseUrl()}/api/studio/assets/${encodeURIComponent(slug)}/remix`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author }),
    }
  );
  const data = await parseApiJson<{ asset: ArcadeAssetRecord }>(res);
  return data.asset;
}

export async function deleteCloudAsset(slug: string): Promise<void> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/assets/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseApiJson<{ ok: boolean }>(res);
}

export async function uploadStudioSpriteAtlas(params: {
  dataUrl: string;
  width: number;
  height: number;
  author?: string;
}): Promise<{ id: string; url: string; byteSize: number; storage: string }> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/sprites`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseApiJson<{ id: string; url: string; byteSize: number; storage: string }>(res);
}

export async function generateAiSpriteStrip(params: {
  prompt: string;
  style?: 'pixel' | 'vector' | 'chibi' | 'cosmic3d';
  frameCount?: number;
  referenceImageDataUrl?: string;
}): Promise<{ dataUrl: string; provider: string; frameCount: number }> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/sprite`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseApiJson<{ dataUrl: string; provider: string; frameCount: number }>(res);
}
