import type { Context } from 'hono';
import type { Env } from './db';

const DEFAULT_DEV_ADMIN_KEY = 'crickiq-admin-secret-2026';

const ALLOWED_CORS_ORIGINS = new Set([
  'https://play.gamepad.win',
  'https://gamepad.win',
  'https://www.gamepad.win',
  'https://cards.gamepad.win',
  'https://getaway.gamepad.win',
  'https://platformadmin.gamepad.win',
  'https://admin.gamepad.win',
  'https://staging.gamepad.win',
  'https://gamepad-staging.amr-shah.workers.dev',
]);

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

/**
 * Constant-time string comparison resistant to timing side-channels.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    const av = i < ab.length ? ab[i]! : 0;
    const bv = i < bb.length ? bb[i]! : 0;
    diff |= av ^ bv;
  }
  return diff === 0 && ab.length > 0;
}

/**
 * Extract admin credential from Authorization Bearer header or X-Admin-Key header.
 */
export function extractAdminToken(c: Context): string {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const xAdminKey = c.req.header('X-Admin-Key');
  if (xAdminKey) {
    return xAdminKey.trim();
  }
  return '';
}

/**
 * Resolve configured admin secret. Production environments MUST fail closed if ADMIN_KEY is unset.
 */
export function getConfiguredAdminKey(env?: Env): string | null {
  const configured = (env?.ADMIN_KEY || env?.ADMIN_TOKEN || '').trim();
  if (configured.length > 0) {
    return configured;
  }
  if (env?.ENVIRONMENT === 'production') {
    return null;
  }
  return DEFAULT_DEV_ADMIN_KEY;
}

/**
 * Verify admin token in request headers against configured admin secret.
 */
export function isAdminAuthorized(c: Context<{ Bindings: Env }>): boolean {
  const configuredKey = getConfiguredAdminKey(c.env);
  if (!configuredKey) {
    return false;
  }
  const token = extractAdminToken(c);
  if (!token) {
    return false;
  }
  return timingSafeEqual(token, configuredKey);
}

/**
 * Strict CORS origin allowlist for credentialed requests across GAMEPAD.win properties.
 * Rejects arbitrary external origins instead of reflecting them or returning '*'.
 */
export function resolveAllowedCorsOrigin(origin: string | undefined, env?: Env): string | null {
  if (!origin) {
    return null;
  }

  const trimmed = origin.trim();
  if (ALLOWED_CORS_ORIGINS.has(trimmed)) {
    return trimmed;
  }

  if (env?.WEB_APP_URL) {
    try {
      const configuredOrigin = new URL(env.WEB_APP_URL).origin;
      if (trimmed === configuredOrigin) {
        return trimmed;
      }
    } catch {
      // Ignore invalid WEB_APP_URL
    }
  }

  if (env?.ENVIRONMENT !== 'production' && LOCAL_DEV_ORIGIN_RE.test(trimmed)) {
    return trimmed;
  }

  return null;
}
