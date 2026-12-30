import { resolveHtmlFileForPath } from '../routes';

export const BUNDLED_LOCAL_GAME_SLUGS = new Set([
  'aegis-drift',
  'frost-bros',
  'honeycomb-harvest',
  'juice-runner',
  'picnic-march',
  'sunburst-hop',
]);

const ARCADE_SUITE_PLAY_ROUTES = new Set([
  '/arcade/slice-balance',
  '/slice-balance',
  '/arcade/snack-drop',
  '/snack-drop',
  '/arcade/tiny-horde',
  '/tiny-horde',
  '/arcade/stack-crush',
  '/stack-crush',
  '/arcade/flip-stick',
  '/flip-stick',
  '/arcade/pocket-golf',
  '/pocket-golf',
  '/arcade/ricochet-shot',
  '/ricochet-shot',
  '/board/carrom-strike',
  '/arcade/carrom-strike',
  '/carrom-strike',
  '/board/turbo-ludo',
  '/arcade/turbo-ludo',
  '/turbo-ludo',
  '/board/classic-ludo',
  '/arcade/classic-ludo',
  '/classic-ludo',
]);

const REMOTE_WEB_ORIGIN = 'https://play.gamepad.win';

export function isNativeCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    __JUICEKIT_ANDROID__?: unknown;
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  if (Boolean(w.__JUICEKIT_ANDROID__)) return true;
  if (window.location?.protocol === 'capacitor:') return true;
  if (window.location?.origin === 'https://localhost') return true;
  try {
    if (typeof w.Capacitor?.isNativePlatform === 'function' && w.Capacitor.isNativePlatform()) {
      return true;
    }
  } catch {
    // Ignore Capacitor bridge inspection errors
  }
  return false;
}

export function isBrowserFullscreenAllowed(): boolean {
  return !isNativeCapacitor();
}

export function resolveAppHref(route: string, forceNative?: boolean): string {
  if (typeof route !== 'string') return route;
  const trimmed = route.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return route;
  }

  const native = forceNative ?? isNativeCapacitor();
  if (!native) {
    return route;
  }

  const hashIdx = trimmed.indexOf('#');
  const hash = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;

  const queryIdx = withoutHash.indexOf('?');
  const pathPart = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const queryPart = queryIdx >= 0 ? withoutHash.slice(queryIdx + 1) : '';
  const normPath = (pathPart.length > 1 ? pathPart.replace(/\/+$/, '') : pathPart).toLowerCase();

  // 1. Drop-in cartridge routes (/games/<slug>...)
  const gameMatch = /^\/games\/([a-z0-9_-]+)(?:\/(.*))?$/i.exec(pathPart);
  if (gameMatch) {
    const slug = gameMatch[1]!.toLowerCase();
    const rest = gameMatch[2] ? gameMatch[2].replace(/^\/+/, '') : 'index.html';
    const qs = queryPart ? `?${queryPart}` : '';
    if (BUNDLED_LOCAL_GAME_SLUGS.has(slug)) {
      return `/games/${slug}/${rest}${qs}${hash}`;
    }
    return `${REMOTE_WEB_ORIGIN}/games/${slug}/${rest}${qs}${hash}`;
  }

  // 2. Multi-route arcade-play.html entries (Studio, Cat Jump, Factory V2, Arcade Suite)
  if (normPath === '/studio' || normPath === '/workshop' || normPath === '/creator') {
    const params = new URLSearchParams(queryPart);
    params.set('studio', '1');
    return `/arcade-play.html?${params.toString()}${hash}`;
  }

  if (normPath === '/arcade/cat-jump' || normPath === '/cat-jump') {
    const params = new URLSearchParams(queryPart);
    params.set('factory', 'cat-jump');
    params.set('play', '1');
    return `/arcade-play.html?${params.toString()}${hash}`;
  }

  const dynFactoryMatch = /^\/arcade\/play\/([a-z0-9][a-z0-9-]{1,47})$/i.exec(normPath);
  if (dynFactoryMatch) {
    const params = new URLSearchParams(queryPart);
    params.set('factory', dynFactoryMatch[1]!.toLowerCase());
    params.set('play', '1');
    return `/arcade-play.html?${params.toString()}${hash}`;
  }

  if (ARCADE_SUITE_PLAY_ROUTES.has(normPath)) {
    const params = new URLSearchParams(queryPart);
    params.set('routeGame', normPath);
    return `/arcade-play.html?${params.toString()}${hash}`;
  }

  // 3. Standard platform HTML entries (/puzzles/gridlock -> /gridlock.html, /ranks -> /ranks.html, etc.)
  const htmlFile = resolveHtmlFileForPath(normPath);
  if (htmlFile) {
    const qs = queryPart ? `?${queryPart}` : '';
    return `/${htmlFile}${qs}${hash}`;
  }

  // 4. Already pointing to an explicit .html file or static asset
  if (normPath.endsWith('.html')) {
    return route;
  }

  // 5. Fallback for unmapped clean routes so Capacitor never loops back to /index.html
  return `${REMOTE_WEB_ORIGIN}${trimmed}`;
}

export function resolveIframeTargetOrigin(iframeUrl: string): string {
  if (isNativeCapacitor()) return '*';
  try {
    if (typeof window !== 'undefined' && window.location?.href) {
      return new URL(iframeUrl, window.location.href).origin;
    }
  } catch {
    // Fall back to wildcard origin
  }
  return '*';
}
