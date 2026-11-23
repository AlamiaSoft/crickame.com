/**
 * Resolves REST API and WebSocket URLs cleanly for both:
 * 1) Same-origin full-stack deployments (local dev / Cloud Run / single Worker)
 * 2) Split deployments where the static SPA is hosted on Cloudflare Pages
 *    with a custom domain and points at a separate backend origin via VITE_SERVER_URL.
 */
function getConfiguredServerUrl(): string {
  const raw =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_SERVER_URL === 'string'
      ? import.meta.env.VITE_SERVER_URL.trim()
      : '';
  return raw.replace(/\/+$/, '');
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getConfiguredServerUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function getWebSocketUrl(): string {
  const base = getConfiguredServerUrl();
  if (base) {
    if (base.startsWith('https://')) {
      return `wss://${base.slice('https://'.length)}/ws`;
    }
    if (base.startsWith('http://')) {
      return `ws://${base.slice('http://'.length)}/ws`;
    }
    if (base.startsWith('wss://') || base.startsWith('ws://')) {
      return `${base}/ws`;
    }
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}
