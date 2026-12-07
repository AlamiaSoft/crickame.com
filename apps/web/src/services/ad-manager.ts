/**
 * GAMEPAD Platform Ad Manager (COPPA / GDPR-K Safe, Zero-CLS, Adsterra Live + Network-Agnostic)
 *
 * Enforces hard child-safety boundaries:
 * - Kids Zone (/kids, /kids/*, /learn, /piano, /bubbles, /number-steps) is ALWAYS 100% ad-free
 *   (no banners AND no popunder scripts ever injected).
 * - Legal/compliance & internal routes (/privacy, /terms, /labs, /ui-sandbox, /offline, /404) never load ads.
 * - Popunder is restricted to adult hub/discovery routes by default so active gameplay canvases are never hijacked.
 * - Banners mount inside isolated per-slot iframes (`srcdoc`) so Adsterra's global `atOptions` never collides.
 * - Supports `?ads_debug=1` for visual placement auditing and `?ads_live=1` to force live scripts on localhost.
 */

export type AdProvider = 'none' | 'adsense' | 'adsterra' | 'monetag' | 'custom';

export type AdPlacement = 'hub-bottom' | 'arena-footer' | 'arena-sidebar';

export type AdFormat = 'leaderboard' | 'rectangle';

export interface AdsterraBannerUnit {
  key: string;
  src: string;
  width: number;
  height: number;
}

export interface AdsterraConfig {
  siteId: string;
  banner728x90?: AdsterraBannerUnit;
  banner320x50?: AdsterraBannerUnit;
  banner300x250?: AdsterraBannerUnit;
  popunderSrc?: string;
  popunderOnArenas?: boolean;
}

export interface GamepadAdsConfig {
  enabled: boolean;
  provider: AdProvider;
  clientId?: string;
  slots?: Partial<Record<AdPlacement, string>>;
  scriptUrl?: string;
  adsterra?: AdsterraConfig;
}

declare global {
  interface Window {
    GAMEPAD_ADS_CONFIG?: Partial<GamepadAdsConfig>;
    adsbygoogle?: unknown[];
  }
}

/**
 * Default live Adsterra publisher configuration for gamepad.win (Website ID: 6260796).
 * Can be overridden at runtime via `window.GAMEPAD_ADS_CONFIG`.
 */
export const DEFAULT_ADSTERRA_CONFIG: AdsterraConfig = {
  siteId: '6260796',
  banner728x90: {
    key: '73229f088a89da77ea47b313cb5c73b9',
    src: 'https://bauval.org/22/73229f088a89da77ea47b313cb5c73b9',
    width: 728,
    height: 90,
  },
  banner320x50: {
    key: '16918e7c712ba4bf37d3bbcf3555d22c',
    src: 'https://bauval.org/22/16918e7c712ba4bf37d3bbcf3555d22c',
    width: 320,
    height: 50,
  },
  banner300x250: {
    key: 'd24a002d69774270ebd05bcb66a1c52f',
    src: 'https://bauval.org/22/d24a002d69774270ebd05bcb66a1c52f',
    width: 300,
    height: 250,
  },
  popunderSrc: 'https://abscloud.org/1/213e34da3fc54a52ad6f724af4ec2917',
  popunderOnArenas: false,
};

const DISALLOWED_AD_PREFIXES = [
  '/kids',
  '/learn',
  '/piano',
  '/bubbles',
  '/number-steps',
  '/privacy',
  '/terms',
  '/labs',
  '/ui-sandbox',
  '/offline',
  '/404',
];

const POPUNDER_HUB_ROUTES = new Set([
  '/',
  '/index.html',
  '/puzzles',
  '/puzzles.html',
  '/cards',
  '/cards.html',
  '/arcade',
  '/arcade.html',
  '/ranks',
  '/ranks.html',
  '/games',
  '/games.html',
]);

function normalizePathname(pathname?: string): string {
  const raw =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  return raw.toLowerCase().replace(/\/+$/, '') || '/';
}

/**
 * Hard COPPA & Compliance route guard.
 * Returns false on all Kids Zone, legal, and internal workbench routes.
 */
export function isAdEligibleRoute(pathname?: string): boolean {
  const normalized = normalizePathname(pathname);

  if (
    typeof document !== 'undefined' &&
    document.documentElement?.dataset?.audience === 'kids'
  ) {
    return false;
  }

  for (const prefix of DISALLOWED_AD_PREFIXES) {
    if (
      normalized === prefix ||
      normalized === `${prefix}.html` ||
      normalized.startsWith(`${prefix}/`)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Popunder route guard: strictly blocked on all Kids/legal routes,
 * and scoped to adult discovery hubs by default so gameplay taps aren't hijacked.
 */
export function isPopunderEligibleRoute(
  pathname?: string,
  allowOnArenas = false
): boolean {
  if (!isAdEligibleRoute(pathname)) return false;
  if (allowOnArenas) return true;
  return POPUNDER_HUB_ROUTES.has(normalizePathname(pathname));
}

export function isLocalDevHost(hostname?: string): boolean {
  const host = (
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  ).toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.endsWith('.local');
}

export function isAdsDebugMode(search?: string): boolean {
  const query =
    search ??
    (typeof window !== 'undefined' ? window.location.search : '');
  try {
    return new URLSearchParams(query).get('ads_debug') === '1';
  } catch {
    return false;
  }
}

export function isAdsLiveForced(search?: string): boolean {
  const query =
    search ??
    (typeof window !== 'undefined' ? window.location.search : '');
  try {
    return new URLSearchParams(query).get('ads_live') === '1';
  } catch {
    return false;
  }
}

export function getAdsConfig(): GamepadAdsConfig {
  const globalCfg =
    typeof window !== 'undefined' ? window.GAMEPAD_ADS_CONFIG : undefined;

  const provider: AdProvider = globalCfg?.provider ?? 'adsterra';
  const enabled =
    globalCfg?.enabled !== undefined
      ? Boolean(globalCfg.enabled && provider !== 'none')
      : provider === 'adsterra';

  const adsterra: AdsterraConfig = {
    ...DEFAULT_ADSTERRA_CONFIG,
    ...(globalCfg?.adsterra ?? {}),
  };

  return {
    enabled,
    provider,
    clientId: globalCfg?.clientId ?? '',
    slots: globalCfg?.slots ?? {},
    scriptUrl: globalCfg?.scriptUrl,
    adsterra,
  };
}

/**
 * Selects the appropriate Adsterra banner unit for a slot format and viewport width.
 */
export function selectAdsterraUnit(
  format: AdFormat,
  viewportWidth: number,
  adsterra?: AdsterraConfig
): AdsterraBannerUnit | null {
  const cfg = adsterra ?? DEFAULT_ADSTERRA_CONFIG;
  if (format === 'rectangle') {
    return cfg.banner300x250 ?? null;
  }
  return viewportWidth >= 768
    ? (cfg.banner728x90 ?? cfg.banner320x50 ?? null)
    : (cfg.banner320x50 ?? cfg.banner728x90 ?? null);
}

/**
 * Builds an isolated HTML document (`srcdoc`) for a single Adsterra banner unit,
 * preventing global `atOptions` collisions across multiple placements on the same page.
 */
export function buildAdsterraBannerSrcdoc(unit: AdsterraBannerUnit): string {
  const safeKey = unit.key.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeSrc = unit.src.replace(/"/g, '&quot;');
  return [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8">',
    '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;}</style>',
    '</head><body>',
    '<script>',
    `atOptions={'key':'${safeKey}','format':'iframe','height':${unit.height},'width':${unit.width},'params':{}};`,
    '</script>',
    `<script data-cfasync="false" src="${safeSrc}"></script>`,
    '</body></html>',
  ].join('');
}

let sdkInjected = false;
let popunderInjected = false;

/**
 * Lazily injects the configured ad network script (AdSense SDK or Adsterra Popunder)
 * once per page load on eligible adult routes (never on Kids Zone or localhost unless forced).
 */
export function ensureAdNetworkLoaded(pathname?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (!isAdEligibleRoute(pathname)) return false;
  if (isLocalDevHost() && !isAdsLiveForced()) return false;

  const cfg = getAdsConfig();
  if (!cfg.enabled || cfg.provider === 'none') return false;

  if (cfg.provider === 'adsterra') {
    const popSrc = cfg.adsterra?.popunderSrc;
    const allowOnArenas = Boolean(cfg.adsterra?.popunderOnArenas);
    if (!popSrc || popunderInjected) return popunderInjected;
    if (!isPopunderEligibleRoute(pathname, allowOnArenas)) return false;

    popunderInjected = true;
    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.src = popSrc;
    script.dataset.gamepadAds = 'adsterra-popunder';
    document.head.appendChild(script);
    return true;
  }

  if (sdkInjected) return true;

  let src = cfg.scriptUrl || '';
  if (!src && cfg.provider === 'adsense' && cfg.clientId) {
    src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cfg.clientId)}`;
  }
  if (!src) return false;

  sdkInjected = true;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = src;
  script.dataset.gamepadAds = cfg.provider;
  document.head.appendChild(script);
  return true;
}
