/**
 * GAMEPAD Universal Runtime Brand Skin Applier (Layer 4)
 *
 * Hydrates active platform brand skin synchronously from localStorage (zero flash)
 * and silently syncs with `GET /api/session` (`gamepad-session-updated` event).
 *
 * Safety Invariants:
 * - Marketing site pages (/landing, /privacy, /terms, apex gamepad.win) are UNTOUCHED.
 * - Kids Zone pages (/kids, /piano, /bubbles, /learn) remain isolated when `isolateKids` is enabled.
 * - Yields to /labs live skin injector when previewed inside the /labs iframe.
 */

import type { PlatformBrandSkinsDTO } from '@crickiq/shared';
import {
  buildGoogleFontsUrl,
  compileSkinCss,
  normalizeSkinConfig,
  SKIN_PRESETS,
  type SkinConfig,
} from '../labs/skin-engine';

export const LOCAL_PREVIEW_SKIN_KEY = 'gamepad_brand_local_preview_v1';
export const PUBLISHED_SKINS_CACHE_KEY = 'gamepad_brand_published_cache_v1';
export const PLAYER_THEME_MODE_KEY = 'gamepad_theme_mode_v1';

const MARKETING_PATHS = new Set(['/landing', '/landing.html', '/privacy', '/privacy.html', '/terms', '/terms.html']);
const KIDS_PATH_PREFIXES = ['/kids', '/piano', '/bubbles', '/learn'];
const PRESERVED_GAME_UI_PATHS = new Set([
  '/gridlock',
  '/gridlock.html',
  '/puzzles/gridlock',
  '/puzzles/gridlock.html',
  '/circuit-run',
  '/circuit-run.html',
  '/puzzles/circuit-run',
  '/puzzles/circuit-run.html',
  '/sweepit',
  '/sweepit.html',
  '/puzzles/sweepit',
  '/puzzles/sweepit.html',
  '/minefield',
  '/minefield.html',
  '/puzzles/minefield',
  '/puzzles/minefield.html',
]);

export function isPreservedGameUiRoute(pathname: string): boolean {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return PRESERVED_GAME_UI_PATHS.has(normalized);
}

function isMarketingRoute(pathname: string, hostname: string): boolean {
  const host = hostname.toLowerCase();
  if ((host === 'gamepad.win' || host === 'www.gamepad.win') && (pathname === '/' || pathname === '')) {
    return true;
  }
  return MARKETING_PATHS.has(pathname.toLowerCase());
}

function isKidsRoute(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return KIDS_PATH_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`) || p.startsWith(`${prefix}.`));
}

function isInsideLabsIframe(): boolean {
  try {
    if (window.self === window.top) return false;
    const topPath = window.top?.location?.pathname || '';
    return topPath.includes('/labs') || topPath.includes('/ui-sandbox');
  } catch {
    return false;
  }
}

export function getLocalPreviewSkin(): SkinConfig | null {
  try {
    const raw = localStorage.getItem(LOCAL_PREVIEW_SKIN_KEY);
    if (!raw) return null;
    return normalizeSkinConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function setLocalPreviewSkin(skin: SkinConfig | null): void {
  try {
    if (!skin) {
      localStorage.removeItem(LOCAL_PREVIEW_SKIN_KEY);
    } else {
      localStorage.setItem(LOCAL_PREVIEW_SKIN_KEY, JSON.stringify(normalizeSkinConfig(skin)));
    }
  } catch {
    // ignore storage errors
  }
}

export function getCachedPublishedSkins(): PlatformBrandSkinsDTO | null {
  try {
    const raw = localStorage.getItem(PUBLISHED_SKINS_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PlatformBrandSkinsDTO;
  } catch {
    return null;
  }
}

export function cachePublishedSkins(data: PlatformBrandSkinsDTO | null): void {
  try {
    if (!data) {
      localStorage.removeItem(PUBLISHED_SKINS_CACHE_KEY);
    } else {
      localStorage.setItem(PUBLISHED_SKINS_CACHE_KEY, JSON.stringify(data));
    }
  } catch {
    // ignore
  }
}

export function getPreferredThemeMode(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(PLAYER_THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function togglePlayerThemeMode(): 'dark' | 'light' {
  const next = getPreferredThemeMode() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(PLAYER_THEME_MODE_KEY, next);
  } catch {
    // ignore
  }
  applyActivePlatformBrandSkin();
  return next;
}

export function resolveActiveBrandSkin(): SkinConfig | null {
  const localPreview = getLocalPreviewSkin();
  const published = getCachedPublishedSkins();
  const preferredMode = getPreferredThemeMode();

  // 1. Local browser preview from /labs takes highest priority for this browser only
  if (localPreview) {
    if (localPreview.themePolicy === 'player-toggle' && localPreview.mode !== preferredMode) {
      // Allow toggling between local preview and its opposite Dark/Light counterpart
      const counterPreset = preferredMode === 'light'
        ? SKIN_PRESETS['gamepad-luminous-os-light']!
        : SKIN_PRESETS['gamepad-luminous-os-dark']!;
      return normalizeSkinConfig({
        ...localPreview,
        mode: preferredMode,
        bg: counterPreset.bg,
        surface: counterPreset.surface,
        surface2: counterPreset.surface2,
        border: counterPreset.border,
        text: counterPreset.text,
        muted: counterPreset.muted,
        cardGradEnd: counterPreset.cardGradEnd,
      });
    }
    return localPreview;
  }

  // 2. Published D1 brand skins from API / session store
  if (published) {
    const darkRec = published.activeDark?.config ? normalizeSkinConfig(published.activeDark.config) : null;
    const lightRec = published.activeLight?.config ? normalizeSkinConfig(published.activeLight.config) : null;
    const defaultRec = published.activeDefault?.config ? normalizeSkinConfig(published.activeDefault.config) : null;

    const primary = defaultRec || darkRec || lightRec;
    if (primary) {
      if (primary.themePolicy === 'force-light') return lightRec || primary;
      if (primary.themePolicy === 'force-dark') return darkRec || primary;
      if (primary.themePolicy === 'system' && typeof window !== 'undefined' && window.matchMedia) {
        const sysLight = window.matchMedia('(prefers-color-scheme: light)').matches;
        return sysLight ? (lightRec || primary) : (darkRec || primary);
      }
      // player-toggle policy
      if (preferredMode === 'light') {
        return lightRec || (primary.mode === 'light' ? primary : SKIN_PRESETS['gamepad-luminous-os-light']!);
      }
      return darkRec || (primary.mode === 'dark' ? primary : SKIN_PRESETS['gamepad-luminous-os-dark']!);
    }
  }

  // 3. Canonical GAMEPAD Standard Skin default (SSOT: docs/design/VISUAL-DIRECTION.md)
  return preferredMode === 'light'
    ? SKIN_PRESETS['gamepad-luminous-os-light']!
    : SKIN_PRESETS['gamepad-luminous-os-dark']!;
}

let activeAppliedSkin: SkinConfig | null = null;

export function getActiveAppliedSkin(): SkinConfig | null {
  return activeAppliedSkin;
}

export function applyActivePlatformBrandSkin(): SkinConfig | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const pathname = window.location.pathname || '/';
  const hostname = window.location.hostname || '';

  // Never override /labs itself, marketing site pages, preserved puzzle arenas (GridLock / Circuit Run), or pages inside the /labs preview iframe
  if (
    pathname.startsWith('/labs') ||
    pathname.startsWith('/ui-sandbox') ||
    isMarketingRoute(pathname, hostname) ||
    isPreservedGameUiRoute(pathname) ||
    isInsideLabsIframe()
  ) {
    document.getElementById('gamepad-platform-brand-skin')?.remove();
    document.getElementById('gamepad-platform-brand-fonts')?.remove();
    return null;
  }

  const skin = resolveActiveBrandSkin();
  const existingStyle = document.getElementById('gamepad-platform-brand-skin');
  const existingFonts = document.getElementById('gamepad-platform-brand-fonts');

  // Respect Kids Zone visual isolation when enabled
  if (!skin || (skin.isolateKids && isKidsRoute(pathname))) {
    existingStyle?.remove();
    existingFonts?.remove();
    activeAppliedSkin = null;
    window.dispatchEvent(new CustomEvent('gamepad-brand-skin-updated', { detail: null }));
    return null;
  }

  // Inject Google Fonts dynamically
  const fontsHref = buildGoogleFontsUrl(skin);
  let fontLink = existingFonts as HTMLLinkElement | null;
  if (!fontLink) {
    fontLink = document.createElement('link');
    fontLink.id = 'gamepad-platform-brand-fonts';
    fontLink.rel = 'stylesheet';
    document.head.appendChild(fontLink);
  }
  if (fontLink.href !== fontsHref) {
    fontLink.href = fontsHref;
  }

  // Inject compiled brand CSS
  let styleEl = existingStyle as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'gamepad-platform-brand-skin';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = compileSkinCss(skin);
  document.documentElement.classList.toggle('dark', skin.mode === 'dark');
  document.documentElement.dataset.gamepadSkin = skin.id;
  document.documentElement.dataset.gamepadMode = skin.mode;

  activeAppliedSkin = skin;
  window.dispatchEvent(new CustomEvent('gamepad-brand-skin-updated', { detail: skin }));
  return skin;
}

let bootRegistered = false;

export function bootPlatformBrandSkin(): void {
  if (typeof window === 'undefined' || bootRegistered) return;
  bootRegistered = true;

  // 1. Synchronous boot apply from localStorage cache (zero flash)
  applyActivePlatformBrandSkin();

  // 2. Hydrate from consolidated GET /api/session event (Rule 3 Minimal-API invariant)
  window.addEventListener('gamepad-session-updated', (e: Event) => {
    const detail = (e as CustomEvent).detail;
    const brandSkins = detail?.brandSkins as PlatformBrandSkinsDTO | undefined;
    if (brandSkins) {
      cachePublishedSkins(brandSkins);
      applyActivePlatformBrandSkin();
    }
  });

  // 3. Cross-tab sync when /labs applies or resets a local/global skin
  window.addEventListener('storage', (e: StorageEvent) => {
    if (
      e.key === LOCAL_PREVIEW_SKIN_KEY ||
      e.key === PUBLISHED_SKINS_CACHE_KEY ||
      e.key === PLAYER_THEME_MODE_KEY
    ) {
      applyActivePlatformBrandSkin();
    }
  });
}
