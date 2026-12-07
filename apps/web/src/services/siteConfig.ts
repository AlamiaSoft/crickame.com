/**
 * Resolves the public canonical GAMEPAD Play web app URL.
 * Guarantees share links always use `gamepad.win` / `play.gamepad.win`
 * and never leak legacy `workers.dev`, `pages.dev`, or `crickame.com` hosts.
 */
const LEGACY_HOST_RE = /(workers\.dev|pages\.dev|amr-shah|crickame|gamespad-win)/i;

function isAllowedPublicOrigin(url: string): boolean {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  if (LEGACY_HOST_RE.test(url)) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return host === 'gamepad.win' || host.endsWith('.gamepad.win');
  } catch {
    return false;
  }
}

export function getSiteUrl(): string {
  const envUrl =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SITE_URL) ||
    (typeof window !== 'undefined' && (window as any).GAMEPAD_CONFIG?.SITE_URL);

  if (typeof envUrl === 'string' && isAllowedPublicOrigin(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }

  if (
    typeof window !== 'undefined' &&
    window.location?.origin &&
    isAllowedPublicOrigin(window.location.origin)
  ) {
    return window.location.origin.replace(/\/+$/, '');
  }

  return 'https://play.gamepad.win';
}
