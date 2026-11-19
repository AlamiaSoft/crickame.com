/**
 * Unified player identity & storage helper for GAMEPAD.win.
 * Seamlessly migrates legacy crickiq_ keys without losing player progress or streaks.
 */

export function getPlayerId(): string {
  let id = '';
  if (typeof localStorage !== 'undefined') {
    id = localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id') || '';
    if (!id) {
      id = 'player_' + crypto.randomUUID().replace(/-/g, '');
    }
    localStorage.setItem('gamepad_player_id', id);
    // Keep legacy key mirrored so older tabs continue to resolve the same identity
    localStorage.setItem('crickiq_player_id', id);
  }
  return id || 'player_guest';
}

export function getApiBaseUrl(): string {
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('gamepad_api_base') || localStorage.getItem('crickiq_api_base');
    if (stored && (stored.includes('workers.dev') || stored.includes('amr-shah') || stored.includes('gamespad-win'))) {
      localStorage.removeItem('gamepad_api_base');
      localStorage.removeItem('crickiq_api_base');
    } else if (stored && stored.startsWith('http')) {
      return stored;
    }
  }
  if (typeof window !== 'undefined') {
    const w = window as any;
    if (w.GAMEPAD_CONFIG?.API_BASE) {
      const base = String(w.GAMEPAD_CONFIG.API_BASE);
      if (!base.includes('workers.dev') && !base.includes('amr-shah')) return base;
    }
  }
  const metaEnvUrl = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_API_URL : undefined;
  if (metaEnvUrl && !metaEnvUrl.includes('workers.dev') && !metaEnvUrl.includes('amr-shah')) {
    return metaEnvUrl;
  }
  const isStaging = typeof window !== 'undefined' && (window.location.hostname.includes('staging') || window.location.hostname.includes('gamepad-staging'));
  return isStaging ? 'https://staging-api.gamepad.win' : 'https://api.gamepad.win';
}
