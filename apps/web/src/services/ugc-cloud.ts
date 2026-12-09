import { getApiBaseUrl, getPlayerId } from './storage';

export interface CommunityUgcLevelDTO {
  id: string;
  gameId: string;
  title: string;
  authorName: string;
  payload: Record<string, unknown>;
  verified: boolean;
  verifiedMetric: number | null;
  playsCount: number;
  likesCount: number;
  updatedAt: string;
}

function getAuthHeaders(): Record<string, string> {
  const playerId =
    (typeof localStorage !== 'undefined' &&
      (localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id'))) ||
    getPlayerId();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Player-ID': playerId,
  };
  if (typeof localStorage !== 'undefined') {
    const token = localStorage.getItem('gamepad_session_token');
    if (token) headers['X-Session-Token'] = token;
  }
  return headers;
}

function isSignedIn(): boolean {
  return typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('crickiq_google_sub'));
}

export async function fetchCommunityUgcLevels(
  gameId?: string,
  limit = 24
): Promise<CommunityUgcLevelDTO[]> {
  try {
    const qs = new URLSearchParams();
    if (gameId) qs.set('game', gameId);
    qs.set('limit', String(limit));
    const res = await fetch(`${getApiBaseUrl()}/api/ugc/community?${qs.toString()}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { levels?: CommunityUgcLevelDTO[] };
    return Array.isArray(data.levels) ? data.levels : [];
  } catch {
    return [];
  }
}

export async function fetchMyCloudUgc(): Promise<CommunityUgcLevelDTO[]> {
  if (!isSignedIn()) return [];
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/ugc/mine`, {
      credentials: 'include',
      headers: getAuthHeaders(),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { levels?: CommunityUgcLevelDTO[] };
    return Array.isArray(data.levels) ? data.levels : [];
  } catch {
    return [];
  }
}

export async function saveCloudUgcLevel(input: {
  id: string;
  gameId: string;
  title: string;
  authorName: string;
  payload: Record<string, unknown>;
  verified?: boolean;
  verifiedMetric?: number;
  isPublic?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isSignedIn()) return { ok: false, error: 'SIGN_IN_REQUIRED' };
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/ugc/levels`, {
      method: 'POST',
      credentials: 'include',
      headers: getAuthHeaders(),
      body: JSON.stringify(input),
    });
    if (res.ok) return { ok: true };
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: err.error || 'SAVE_FAILED' };
  } catch {
    return { ok: false, error: 'NETWORK_ERROR' };
  }
}

export async function deleteCloudUgcLevel(id: string): Promise<void> {
  if (!isSignedIn()) return;
  try {
    await fetch(`${getApiBaseUrl()}/api/ugc/levels/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(),
    });
  } catch {
    // Non-blocking cleanup
  }
}

export async function recordCommunityUgcPlay(id: string): Promise<void> {
  try {
    await fetch(`${getApiBaseUrl()}/api/ugc/levels/${encodeURIComponent(id)}/play`, {
      method: 'POST',
    });
  } catch {
    // Best-effort counter
  }
}
