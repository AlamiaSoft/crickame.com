import type { Context } from 'hono';
import { getPlayerAuthStatus, type Env } from './db';
import { timingSafeEqual } from './security';

export const SESSION_COOKIE_NAME = 'gp_session';
const DEFAULT_DEV_SESSION_SECRET = 'gamepad-dev-session-secret-2026';
const DEFAULT_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

export type SessionAuthLevel = 'google' | 'guest';

export interface VerifiedSession {
  playerId: string;
  auth: SessionAuthLevel;
  iat: number;
  exp: number;
}

export interface RewardNoncePayload {
  jti: string;
  sub: string;
  iat: number;
  exp: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array | null {
  if (!b64u || !/^[A-Za-z0-9_-]+$/.test(b64u)) return null;
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  try {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function getSessionSigningSecret(env?: Env): string | null {
  const configured = (env?.SESSION_SECRET || env?.ADMIN_KEY || env?.ADMIN_TOKEN || '').trim();
  if (configured.length > 0) {
    return configured;
  }
  if (env?.ENVIRONMENT === 'production') {
    return null;
  }
  return DEFAULT_DEV_SESSION_SECRET;
}

async function computeHmacSignature(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return bytesToBase64Url(new Uint8Array(sigBuf));
}

export async function signPlayerSessionToken(
  playerId: string,
  auth: SessionAuthLevel,
  env?: Env,
  ttlSeconds: number = DEFAULT_SESSION_TTL_SECONDS
): Promise<string | null> {
  if (!PLAYER_ID_RE.test(playerId)) return null;
  const secret = getSessionSigningSecret(env);
  if (!secret) return null;

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: playerId,
    auth,
    iat: now,
    exp: now + Math.max(60, Math.floor(ttlSeconds)),
  };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const unsigned = `gp1.${payloadB64}`;
  const sigB64 = await computeHmacSignature(unsigned, secret);
  return `${unsigned}.${sigB64}`;
}

export async function verifyPlayerSessionToken(
  token: string | undefined | null,
  env?: Env
): Promise<VerifiedSession | null> {
  if (!token || typeof token !== 'string') return null;
  const secret = getSessionSigningSecret(env);
  if (!secret) return null;

  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'gp1') return null;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = await computeHmacSignature(`gp1.${payloadB64}`, secret);
  if (!timingSafeEqual(sigB64, expectedSig)) return null;

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      sub?: unknown;
      auth?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.sub !== 'string' ||
      !PLAYER_ID_RE.test(parsed.sub) ||
      (parsed.auth !== 'google' && parsed.auth !== 'guest') ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) return null;
    return {
      playerId: parsed.sub,
      auth: parsed.auth,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function extractSessionTokenFromRequest(c: Context): string {
  const headerToken = c.req.header('X-Session-Token');
  if (headerToken && headerToken.trim()) {
    return headerToken.trim();
  }

  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer gp1.')) {
    return authHeader.slice(7).trim();
  }

  const cookieHeader = c.req.header('Cookie') || '';
  if (cookieHeader) {
    const pairs = cookieHeader.split(';');
    for (const pair of pairs) {
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      if (name === SESSION_COOKIE_NAME) {
        const val = pair.slice(eqIdx + 1).trim();
        try {
          return decodeURIComponent(val);
        } catch {
          return val;
        }
      }
    }
  }

  return '';
}

export function setSessionCookie(c: Context<{ Bindings: Env }>, token: string): void {
  const isProd = c.env?.ENVIRONMENT === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${DEFAULT_SESSION_TTL_SECONDS}`,
  ];
  if (isProd) {
    parts.push('Secure');
    parts.push('Domain=.gamepad.win');
  }
  c.header('Set-Cookie', parts.join('; '), { append: true });
}

export function clearSessionCookie(c: Context<{ Bindings: Env }>): void {
  const isProd = c.env?.ENVIRONMENT === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) {
    parts.push('Secure');
    parts.push('Domain=.gamepad.win');
  }
  c.header('Set-Cookie', parts.join('; '), { append: true });
}

export async function resolveVerifiedPlayer(
  c: Context<{ Bindings: Env }>,
  options: { requireGoogle?: boolean; targetPlayerId?: string } = {}
): Promise<
  | { ok: true; session: VerifiedSession }
  | { ok: false; status: 401; error: string; requiresAuth: boolean }
> {
  const token = extractSessionTokenFromRequest(c);
  const session = await verifyPlayerSessionToken(token, c.env);
  if (!session) {
    return {
      ok: false,
      status: 401,
      error: 'SESSION_AUTH_REQUIRED',
      requiresAuth: true,
    };
  }

  const headerPlayerId = (c.req.header('X-Player-ID') || '').trim();
  if (headerPlayerId && headerPlayerId !== session.playerId) {
    return {
      ok: false,
      status: 401,
      error: 'SESSION_PLAYER_MISMATCH',
      requiresAuth: true,
    };
  }

  if (options.targetPlayerId && options.targetPlayerId !== session.playerId) {
    return {
      ok: false,
      status: 401,
      error: 'SESSION_PLAYER_MISMATCH',
      requiresAuth: true,
    };
  }

  if (options.requireGoogle && session.auth !== 'google') {
    return {
      ok: false,
      status: 401,
      error: 'SIGN_IN_REQUIRED',
      requiresAuth: true,
    };
  }

  // Prevent a guest token from ever acting on an account already linked to Google
  const authStatus = await getPlayerAuthStatus(session.playerId, c.env?.DB);
  if (authStatus.isGoogleAuthenticated && session.auth !== 'google') {
    return {
      ok: false,
      status: 401,
      error: 'SIGN_IN_REQUIRED',
      requiresAuth: true,
    };
  }

  return { ok: true, session };
}

/**
 * Signed single-use nonce (`gpn1.`) bound to a verified player for rewarded ad coin drops (`T1.4`).
 */
export async function signRewardDropNonce(
  playerId: string,
  env?: Env,
  ttlSeconds: number = 300
): Promise<string | null> {
  if (!PLAYER_ID_RE.test(playerId)) return null;
  const secret = getSessionSigningSecret(env);
  if (!secret) return null;

  const now = Math.floor(Date.now() / 1000);
  const payload: RewardNoncePayload = {
    jti: crypto.randomUUID(),
    sub: playerId,
    iat: now,
    exp: now + Math.max(30, Math.floor(ttlSeconds)),
  };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const unsigned = `gpn1.${payloadB64}`;
  const sigB64 = await computeHmacSignature(unsigned, secret);
  return `${unsigned}.${sigB64}`;
}

export async function verifyRewardDropNonce(
  nonce: unknown,
  expectedPlayerId: string,
  env?: Env
): Promise<{ ok: true; jti: string } | { ok: false; error: string }> {
  if (typeof nonce !== 'string' || !nonce.trim()) {
    return { ok: false, error: 'invalid_reward_nonce' };
  }
  const secret = getSessionSigningSecret(env);
  if (!secret) {
    return { ok: false, error: 'invalid_reward_nonce' };
  }

  const parts = nonce.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'gpn1') {
    return { ok: false, error: 'invalid_reward_nonce' };
  }
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { ok: false, error: 'invalid_reward_nonce' };
  }

  const expectedSig = await computeHmacSignature(`gpn1.${payloadB64}`, secret);
  if (!timingSafeEqual(sigB64, expectedSig)) {
    return { ok: false, error: 'invalid_reward_nonce' };
  }

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) {
    return { ok: false, error: 'invalid_reward_nonce' };
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<RewardNoncePayload>;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.jti !== 'string' ||
      parsed.jti.length < 8 ||
      typeof parsed.sub !== 'string' ||
      parsed.sub !== expectedPlayerId ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= now
    ) {
      return { ok: false, error: 'invalid_reward_nonce' };
    }
    return { ok: true, jti: parsed.jti };
  } catch {
    return { ok: false, error: 'invalid_reward_nonce' };
  }
}

export interface RunTokenPayload {
  jti: string;
  sub: string;
  game: string;
  mode: string;
  iat: number;
  exp: number;
}

const MAX_CONSUMED_RUN_JTIS = 5000;
const consumedRunJtis = new Map<string, number>();

export function resetRunTokenStore(): void {
  consumedRunJtis.clear();
}

/**
 * Issue a signed short-lived `gpr1.` run attestation token when a gameplay run starts (`S14.1`).
 */
export async function signRunToken(
  playerId: string,
  gameId: string,
  mode: string,
  env?: Env,
  ttlSeconds: number = 7200
): Promise<{ token: string; startedAt: number } | null> {
  if (!PLAYER_ID_RE.test(playerId) || !gameId) return null;
  const secret = getSessionSigningSecret(env);
  if (!secret) return null;

  const now = Math.floor(Date.now() / 1000);
  const payload: RunTokenPayload = {
    jti: crypto.randomUUID(),
    sub: playerId,
    game: gameId,
    mode: mode || 'daily',
    iat: now,
    exp: now + Math.max(60, Math.floor(ttlSeconds)),
  };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const unsigned = `gpr1.${payloadB64}`;
  const sigB64 = await computeHmacSignature(unsigned, secret);
  return { token: `${unsigned}.${sigB64}`, startedAt: now };
}

export async function verifyRunToken(
  token: unknown,
  env?: Env
): Promise<{ ok: true; payload: RunTokenPayload } | { ok: false; error: string }> {
  if (typeof token !== 'string' || !token.trim()) {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }
  const secret = getSessionSigningSecret(env);
  if (!secret) {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'gpr1') {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }

  const expectedSig = await computeHmacSignature(`gpr1.${payloadB64}`, secret);
  if (!timingSafeEqual(sigB64, expectedSig)) {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<RunTokenPayload>;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.jti !== 'string' ||
      parsed.jti.length < 8 ||
      typeof parsed.sub !== 'string' ||
      !PLAYER_ID_RE.test(parsed.sub) ||
      typeof parsed.game !== 'string' ||
      !parsed.game ||
      typeof parsed.mode !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= now
    ) {
      return { ok: false, error: 'INVALID_RUN_TOKEN' };
    }
    return { ok: true, payload: parsed as RunTokenPayload };
  } catch {
    return { ok: false, error: 'INVALID_RUN_TOKEN' };
  }
}

export function consumeRunTokenJti(jti: string, expSeconds: number): boolean {
  const now = Math.floor(Date.now() / 1000);
  if (consumedRunJtis.has(jti)) {
    return false;
  }
  if (consumedRunJtis.size > MAX_CONSUMED_RUN_JTIS) {
    for (const [k, exp] of consumedRunJtis.entries()) {
      if (exp <= now) {
        consumedRunJtis.delete(k);
      }
      if (consumedRunJtis.size <= Math.floor(MAX_CONSUMED_RUN_JTIS * 0.75)) break;
    }
  }
  consumedRunJtis.set(jti, expSeconds);
  return true;
}
