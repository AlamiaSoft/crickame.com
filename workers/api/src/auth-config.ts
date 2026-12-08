/**
 * Platform Google Auth & Score-Persistence Configuration Service (D1 + 30s Edge Cache)
 *
 * Single runtime source of truth managed live from Platform Admin (`/api/admin/auth-config`):
 * - `googleAuthEnabled`: master toggle for Google Sign-In across play.gamepad.win
 * - `googleClientId`: OAuth 2.0 Web Client ID (falls back to Cloudflare Worker env `GOOGLE_CLIENT_ID`)
 * - `requireGoogleAuthForScores`: enforces Google sign-in to persist scores, Coins & Leaderboards
 *
 * Note: `GOOGLE_CLIENT_SECRET` is NEVER stored in D1 or returned publicly — it remains encrypted
 * exclusively in Cloudflare Worker Secrets (and gitignored local `.env` / `.dev.vars`).
 */

import type { D1Database } from '@cloudflare/workers-types';
import { PLATFORM_SCORING_CONFIG } from '@crickiq/game-engine';

export interface PlatformAuthConfigDTO {
  googleAuthEnabled: boolean;
  googleClientId: string;
  requireGoogleAuthForScores: boolean;
  hasClientSecret?: boolean;
  updatedBy: string;
  updatedAt: string;
}

const CACHE_TTL_MS = 30_000;
let cachedConfig: { data: PlatformAuthConfigDTO; loadedAt: number } | null = null;
let memoryConfig: PlatformAuthConfigDTO | null = null;

export function invalidatePlatformAuthConfigCache(): void {
  cachedConfig = null;
}

export function resetMemoryPlatformAuthConfig(): void {
  cachedConfig = null;
  memoryConfig = null;
}

function defaultAuthConfig(env?: any): PlatformAuthConfigDTO {
  return {
    googleAuthEnabled: true,
    googleClientId: String(env?.GOOGLE_CLIENT_ID || '').trim(),
    requireGoogleAuthForScores: PLATFORM_SCORING_CONFIG.REQUIRE_GOOGLE_AUTH_FOR_PERSISTENCE,
    updatedBy: 'env_default',
    updatedAt: new Date().toISOString(),
  };
}

export async function getPlatformAuthConfig(
  db?: D1Database,
  env?: any,
  options?: { bypassCache?: boolean; includeSecretStatus?: boolean }
): Promise<PlatformAuthConfigDTO> {
  const now = Date.now();
  if (!options?.bypassCache && cachedConfig && now - cachedConfig.loadedAt < CACHE_TTL_MS) {
    const out = { ...cachedConfig.data };
    if (options?.includeSecretStatus) {
      out.hasClientSecret = Boolean(env?.GOOGLE_CLIENT_SECRET);
    }
    return out;
  }

  let resolved = defaultAuthConfig(env);

  if (db) {
    try {
      const row = await db
        .prepare(
          'SELECT google_auth_enabled, google_client_id, require_google_auth_for_scores, updated_by, updated_at FROM platform_auth_config WHERE id = ? LIMIT 1'
        )
        .bind('default')
        .first<{
          google_auth_enabled: number;
          google_client_id: string | null;
          require_google_auth_for_scores: number;
          updated_by: string | null;
          updated_at: string | null;
        }>();

      if (row) {
        const dbClientId = (row.google_client_id || '').trim();
        resolved = {
          googleAuthEnabled: row.google_auth_enabled !== 0,
          googleClientId: dbClientId || String(env?.GOOGLE_CLIENT_ID || '').trim(),
          requireGoogleAuthForScores: row.require_google_auth_for_scores !== 0,
          updatedBy: row.updated_by || 'admin',
          updatedAt: row.updated_at || new Date().toISOString(),
        };
      }
    } catch (err) {
      console.warn('[AuthConfig] Falling back to env defaults:', err);
    }
  } else if (memoryConfig) {
    resolved = {
      ...memoryConfig,
      googleClientId: memoryConfig.googleClientId || String(env?.GOOGLE_CLIENT_ID || '').trim(),
    };
  }

  cachedConfig = { data: resolved, loadedAt: now };

  const out = { ...resolved };
  if (options?.includeSecretStatus) {
    out.hasClientSecret = Boolean(env?.GOOGLE_CLIENT_SECRET);
  }
  return out;
}

export async function updatePlatformAuthConfig(
  db: D1Database | undefined,
  env: any,
  patch: Partial<{
    googleAuthEnabled: boolean;
    googleClientId: string;
    requireGoogleAuthForScores: boolean;
    updatedBy: string;
  }>
): Promise<PlatformAuthConfigDTO> {
  const current = await getPlatformAuthConfig(db, env, { bypassCache: true });

  let nextClientId = current.googleClientId;
  if (typeof patch.googleClientId === 'string') {
    const trimmed = patch.googleClientId.trim();
    if (trimmed && !/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(trimmed)) {
      throw new Error('Google Client ID must end with .apps.googleusercontent.com');
    }
    nextClientId = trimmed;
  }

  const next: PlatformAuthConfigDTO = {
    googleAuthEnabled:
      typeof patch.googleAuthEnabled === 'boolean'
        ? patch.googleAuthEnabled
        : current.googleAuthEnabled,
    googleClientId: nextClientId,
    requireGoogleAuthForScores:
      typeof patch.requireGoogleAuthForScores === 'boolean'
        ? patch.requireGoogleAuthForScores
        : current.requireGoogleAuthForScores,
    updatedBy: typeof patch.updatedBy === 'string' && patch.updatedBy.trim() ? patch.updatedBy.trim() : 'admin',
    updatedAt: new Date().toISOString(),
  };

  if (db) {
    await db
      .prepare(
        `INSERT INTO platform_auth_config (
           id, google_auth_enabled, google_client_id, require_google_auth_for_scores, updated_by, updated_at
         ) VALUES ('default', ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           google_auth_enabled = excluded.google_auth_enabled,
           google_client_id = excluded.google_client_id,
           require_google_auth_for_scores = excluded.require_google_auth_for_scores,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`
      )
      .bind(
        next.googleAuthEnabled ? 1 : 0,
        next.googleClientId,
        next.requireGoogleAuthForScores ? 1 : 0,
        next.updatedBy,
        next.updatedAt
      )
      .run();
  } else {
    memoryConfig = next;
  }

  invalidatePlatformAuthConfigCache();
  return {
    ...next,
    hasClientSecret: Boolean(env?.GOOGLE_CLIENT_SECRET),
  };
}
