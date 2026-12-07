/**
 * GAMEPAD Platform Ad Manager (COPPA / GDPR-K Safe, Zero-CLS, Network-Agnostic)
 *
 * Enforces hard child-safety boundaries:
 * - Kids Zone (/kids, /kids/*, /learn, /piano, /bubbles, /number-steps) is ALWAYS 100% ad-free.
 * - Legal/compliance & internal routes (/privacy, /terms, /labs, /ui-sandbox, /offline, /404) never load ads.
 * - Zero pre-roll or mid-game interruptions: supports clean banner & sidebar placements only.
 * - Collapses cleanly in production until a live ad network config is provided; supports `?ads_debug=1`
 *   for visual placement auditing.
 */

export type AdProvider = 'none' | 'adsense' | 'adsterra' | 'monetag' | 'custom';

export type AdPlacement = 'hub-bottom' | 'arena-footer' | 'arena-sidebar';

export type AdFormat = 'leaderboard' | 'rectangle';

export interface GamepadAdsConfig {
  enabled: boolean;
  provider: AdProvider;
  clientId?: string;
  slots?: Partial<Record<AdPlacement, string>>;
  scriptUrl?: string;
}

declare global {
  interface Window {
    GAMEPAD_ADS_CONFIG?: Partial<GamepadAdsConfig>;
    adsbygoogle?: unknown[];
  }
}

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

/**
 * Hard COPPA & Compliance route guard.
 * Returns false on all Kids Zone, legal, and internal workbench routes.
 */
export function isAdEligibleRoute(pathname?: string): boolean {
  const raw =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  const normalized = raw.toLowerCase().replace(/\/+$/, '') || '/';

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

export function getAdsConfig(): GamepadAdsConfig {
  const globalCfg =
    typeof window !== 'undefined' ? window.GAMEPAD_ADS_CONFIG : undefined;
  return {
    enabled: Boolean(globalCfg?.enabled && globalCfg?.provider && globalCfg.provider !== 'none'),
    provider: globalCfg?.provider ?? 'none',
    clientId: globalCfg?.clientId ?? '',
    slots: globalCfg?.slots ?? {},
    scriptUrl: globalCfg?.scriptUrl,
  };
}

let sdkInjected = false;

/**
 * Lazily injects the configured ad network script once per page load on eligible adult routes.
 */
export function ensureAdNetworkLoaded(pathname?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (!isAdEligibleRoute(pathname)) return false;

  const cfg = getAdsConfig();
  if (!cfg.enabled || cfg.provider === 'none') return false;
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
