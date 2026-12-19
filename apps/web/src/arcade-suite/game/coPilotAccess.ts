import { useEffect, useState } from 'react';

export const COPILOT_ACCESS_EVENT = 'gamepad-copilot-access-changed';

const DEV_OR_ADMIN_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  'platformadmin.gamepad.win',
  'admin.gamepad.win',
]);

let runtimeAdminToken: string | null = null;

/**
 * Syncs an authenticated Admin session token from Creator Studio / Admin modal
 * into the Co-Pilot access guard and notifies active UI hooks.
 */
export function setRuntimeAdminSessionToken(token: string | null): void {
  const normalized = token && token.trim().length > 0 ? token.trim() : null;
  if (runtimeAdminToken === normalized) return;
  runtimeAdminToken = normalized;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COPILOT_ACCESS_EVENT));
  }
}

function readStoredAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const sess = window.sessionStorage?.getItem('gamepad_admin_token');
    if (sess && sess.trim().length > 0) return sess.trim();
  } catch {
    // ignore storage restrictions
  }
  try {
    const local = window.localStorage?.getItem('crickiq_admin_key');
    if (local && local.trim().length > 0) return local.trim();
  } catch {
    // ignore storage restrictions
  }
  return null;
}

/**
 * Strict Dev / Admin-Only authorization check for Co-Pilot & auto-play bots.
 *
 * Returns `false` for all regular players on production (`play.gamepad.win`,
 * `gamepad.win`, `*.workers.dev`) so players can never hand games to bots.
 */
export function isCoPilotAuthorized(overrides?: {
  isDev?: boolean;
  hostname?: string;
  adminToken?: string | null;
}): boolean {
  const isDev =
    overrides?.isDev !== undefined
      ? overrides.isDev
      : Boolean((import.meta as unknown as { env?: { DEV?: boolean } })?.env?.DEV);
  if (isDev) return true;

  const hostname = (
    overrides?.hostname !== undefined
      ? overrides.hostname
      : typeof window !== 'undefined'
        ? window.location.hostname
        : ''
  ).toLowerCase();
  if (DEV_OR_ADMIN_HOSTS.has(hostname)) return true;

  const token =
    overrides?.adminToken !== undefined
      ? overrides.adminToken
      : runtimeAdminToken ?? readStoredAdminToken();
  return Boolean(token && token.trim().length > 0);
}

/**
 * Reactive React hook tracking whether the current user/environment is
 * authorized to view and run Co-Pilot / Bot playtesters.
 */
export function useCoPilotAuthorized(): boolean {
  const [authorized, setAuthorized] = useState<boolean>(() => isCoPilotAuthorized());

  useEffect(() => {
    const sync = () => setAuthorized(isCoPilotAuthorized());
    sync();
    window.addEventListener(COPILOT_ACCESS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(COPILOT_ACCESS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return authorized;
}
