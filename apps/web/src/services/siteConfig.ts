/**
 * Resolves the public web app URL dynamically from environment variables or runtime location.
 * Priority:
 * 1. import.meta.env.VITE_SITE_URL
 * 2. window.GAMEPAD_CONFIG.SITE_URL
 * 3. window.location.origin
 * 4. Fallback: https://play.gamepad.win
 */
export function getSiteUrl(): string {
  const envUrl = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SITE_URL)
    || (typeof window !== 'undefined' && (window as any).GAMEPAD_CONFIG?.SITE_URL);

  if (typeof envUrl === 'string' && envUrl.startsWith('http')) {
    return envUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin.startsWith('http')) {
    return window.location.origin.replace(/\/+$/, '');
  }

  return 'https://play.gamepad.win';
}
