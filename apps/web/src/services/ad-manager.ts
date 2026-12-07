/**
 * GAMEPAD Platform Ad Manager (D1 Live-Config Driven, COPPA / GDPR-K Safe, Zero-CLS)
 *
 * Reads live configuration from `GET /api/config/ads` (managed from platformadmin.gamepad.win)
 * so ads can be paused, resumed, switched across providers, or updated with zero code deploys.
 *
 * Immutable Child-Safety Invariants:
 * - Kids Zone (/kids, /kids/*, /learn, /piano, /bubbles, /number-steps) is ALWAYS 100% ad-free
 *   (no banners AND no popunder scripts ever injected, regardless of remote config).
 * - Legal/compliance & internal routes (/privacy, /terms, /labs, /ui-sandbox, /offline, /404) never load ads.
 * - Banners mount inside isolated per-slot iframes (`srcdoc`) so Adsterra's global `atOptions` never collides.
 * - Supports `?ads_debug=1` for visual placement auditing and `?ads_live=1` to force live scripts on localhost.
 */

import type {
  AdProviderType,
  AdSenseSettingsDTO,
  AdsterraBannerUnitDTO,
  AdsterraSettingsDTO,
  AdSurfaceSettingsDTO,
  PlatformAdConfigDTO,
  PopunderMode,
} from '@crickiq/shared';
import { getApiBaseUrl } from './storage';

export type AdProvider = AdProviderType;
export type AdPlacement = 'hub-bottom' | 'arena-footer' | 'arena-sidebar';
export type AdFormat = 'leaderboard' | 'rectangle';
export type AdsterraBannerUnit = AdsterraBannerUnitDTO;

export interface AdsterraConfig extends AdsterraSettingsDTO {
  popunderOnArenas?: boolean;
}

export interface GamepadAdsConfig {
  enabled: boolean;
  provider: AdProvider;
  surfaces: AdSurfaceSettingsDTO;
  popunderMode: PopunderMode;
  disabledGames: string[];
  clientId?: string;
  slots?: Partial<Record<AdPlacement, string>>;
  scriptUrl?: string;
  adsterra?: AdsterraConfig;
  adsense?: AdSenseSettingsDTO;
  version?: string;
}

declare global {
  interface Window {
    GAMEPAD_ADS_CONFIG?: Partial<GamepadAdsConfig>;
    adsbygoogle?: unknown[];
  }
}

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

export const DISALLOWED_AD_PREFIXES = [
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

const HUB_ROUTES = new Set([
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
  '/stats',
  '/stats.html',
  '/duels',
  '/duels.html',
]);

const CACHE_KEY = 'gp_live_ad_config_v1';
const CACHE_TTL_MS = 45_000;

let remoteConfig: PlatformAdConfigDTO | null = null;
let remoteFetchPromise: Promise<PlatformAdConfigDTO | null> | null = null;

function normalizePathname(pathname?: string): string {
  const raw =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  return raw.toLowerCase().replace(/\/+$/, '') || '/';
}

export function isHubRoute(pathname?: string): boolean {
  return HUB_ROUTES.has(normalizePathname(pathname));
}

export function extractGameSlugFromPath(pathname?: string): string | null {
  const norm = normalizePathname(pathname).replace(/\.html$/, '');
  if (HUB_ROUTES.has(norm) || norm === '/') return null;
  const segments = norm.split('/').filter(Boolean);
  if (!segments.length) return null;
  return segments[segments.length - 1] || null;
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
 * Evaluates whether banner ads are permitted on the current route based on
 * COPPA guard + live admin surface toggles + per-game exclusion list.
 */
export function isAdAllowedOnRoute(
  cfg: GamepadAdsConfig,
  pathname?: string
): boolean {
  if (!isAdEligibleRoute(pathname)) return false;
  if (!cfg.enabled || cfg.provider === 'none') return false;

  const isHub = isHubRoute(pathname);
  if (isHub && !cfg.surfaces.playHubs) return false;
  if (!isHub && !cfg.surfaces.playArenas) return false;

  const slug = extractGameSlugFromPath(pathname);
  if (slug && cfg.disabledGames.includes(slug)) {
    return false;
  }
  return true;
}

/**
 * Popunder route guard: strictly blocked on all Kids/legal routes and disabled games,
 * respects admin `popunderMode` ('off' | 'hubs' | 'all').
 */
export function isPopunderEligibleRoute(
  pathname?: string,
  mode: PopunderMode | boolean = 'hubs',
  disabledGames: string[] = []
): boolean {
  if (!isAdEligibleRoute(pathname)) return false;

  const resolvedMode: PopunderMode =
    typeof mode === 'boolean' ? (mode ? 'all' : 'hubs') : mode;

  if (resolvedMode === 'off') return false;

  const slug = extractGameSlugFromPath(pathname);
  if (slug && disabledGames.includes(slug)) return false;

  if (resolvedMode === 'all') return true;
  return isHubRoute(pathname);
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

function readCachedRemoteConfig(): PlatformAdConfigDTO | null {
  if (remoteConfig) return remoteConfig;
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: PlatformAdConfigDTO; expiresAt: number };
    if (parsed && parsed.data && parsed.expiresAt > Date.now()) {
      remoteConfig = parsed.data;
      return remoteConfig;
    }
  } catch {
    /* ignore storage errors */
  }
  return null;
}

export function setRemoteAdConfigForTesting(cfg: PlatformAdConfigDTO | null): void {
  remoteConfig = cfg;
  remoteFetchPromise = null;
}

/**
 * Fetches live ad config from `GET /api/config/ads` (deduped once per page load).
 * Fires `gamepad-ads-config-updated` when loaded so mounted `<gamepad-ad-slot>` elements react immediately.
 */
export function hydrateRemoteAdConfig(): Promise<PlatformAdConfigDTO | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (!isAdEligibleRoute()) {
    return Promise.resolve(null);
  }

  const cached = readCachedRemoteConfig();
  if (cached) {
    return Promise.resolve(cached);
  }

  if (remoteFetchPromise) return remoteFetchPromise;

  const apiBase = getApiBaseUrl();
  remoteFetchPromise = fetch(`${apiBase}/api/config/ads`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as PlatformAdConfigDTO;
      if (!data || typeof data !== 'object') return null;
      remoteConfig = data;
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ data, expiresAt: Date.now() + CACHE_TTL_MS })
        );
      } catch {
        /* ignore quota */
      }
      window.dispatchEvent(new CustomEvent('gamepad-ads-config-updated', { detail: data }));
      return data;
    })
    .catch(() => null);

  return remoteFetchPromise;
}

export function getAdsConfig(): GamepadAdsConfig {
  const globalCfg =
    typeof window !== 'undefined' ? window.GAMEPAD_ADS_CONFIG : undefined;
  const live = readCachedRemoteConfig();

  const provider: AdProvider = globalCfg?.provider ?? live?.provider ?? 'none';
  const enabled =
    globalCfg?.enabled !== undefined
      ? Boolean(globalCfg.enabled && provider !== 'none')
      : Boolean(live?.enabled && provider !== 'none');

  const surfaces: AdSurfaceSettingsDTO = {
    playHubs: globalCfg?.surfaces?.playHubs ?? live?.surfaces?.playHubs ?? true,
    playArenas: globalCfg?.surfaces?.playArenas ?? live?.surfaces?.playArenas ?? true,
    arcadeSubdomain: globalCfg?.surfaces?.arcadeSubdomain ?? live?.surfaces?.arcadeSubdomain ?? true,
  };

  const popunderMode: PopunderMode =
    globalCfg?.popunderMode ?? live?.popunderMode ?? 'hubs';

  const disabledGames = globalCfg?.disabledGames ?? live?.disabledGames ?? [];

  const adsterra: AdsterraConfig = {
    ...DEFAULT_ADSTERRA_CONFIG,
    ...(live?.adsterra ?? {}),
    ...(globalCfg?.adsterra ?? {}),
  };

  const adsense: AdSenseSettingsDTO = {
    clientId: globalCfg?.clientId ?? globalCfg?.adsense?.clientId ?? live?.adsense?.clientId ?? '',
    slots: {
      ...(live?.adsense?.slots ?? {}),
      ...(globalCfg?.adsense?.slots ?? {}),
      ...(globalCfg?.slots ?? {}),
    },
  };

  return {
    enabled,
    provider,
    surfaces,
    popunderMode,
    disabledGames,
    clientId: adsense.clientId,
    slots: adsense.slots,
    scriptUrl: globalCfg?.scriptUrl ?? live?.customScriptUrl ?? '',
    adsterra,
    adsense,
    version: live?.version,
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
  if (!isAdAllowedOnRoute(cfg, pathname)) return false;

  if (cfg.provider === 'adsterra') {
    const popSrc = cfg.adsterra?.popunderSrc;
    if (!popSrc || popunderInjected) return popunderInjected;
    if (!isPopunderEligibleRoute(pathname, cfg.popunderMode, cfg.disabledGames)) return false;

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
