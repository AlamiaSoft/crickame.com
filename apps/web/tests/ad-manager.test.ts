import { describe, it, expect } from 'vitest';
import {
  buildAdsterraBannerSrcdoc,
  DEFAULT_ADSTERRA_CONFIG,
  getAdsConfig,
  isAdEligibleRoute,
  isAdsDebugMode,
  isLocalDevHost,
  isPopunderEligibleRoute,
  selectAdsterraUnit,
} from '../src/services/ad-manager';

describe('GAMEPAD Ad Manager (COPPA / GDPR-K Safe + Adsterra)', () => {
  it('strictly blocks both banners and popunder across all Kids Zone, legal, and internal routes', () => {
    const blockedRoutes = [
      '/kids',
      '/kids/',
      '/kids.html',
      '/kids/number-steps',
      '/kids/piano',
      '/kids/bubbles',
      '/learn',
      '/learn.html',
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

    for (const route of blockedRoutes) {
      expect(isAdEligibleRoute(route), `Expected ${route} to block banners`).toBe(false);
      expect(isPopunderEligibleRoute(route, false), `Expected ${route} to block popunder`).toBe(false);
      expect(isPopunderEligibleRoute(route, true), `Expected ${route} to block popunder even if arenas enabled`).toBe(false);
    }
  });

  it('allows banners on adult hubs & arenas, and scopes popunder to adult hubs by default', () => {
    const adultHubs = ['/', '/puzzles', '/cards', '/arcade', '/ranks', '/games'];
    for (const route of adultHubs) {
      expect(isAdEligibleRoute(route)).toBe(true);
      expect(isPopunderEligibleRoute(route, false)).toBe(true);
    }

    const adultArenas = [
      '/arcade/brickit',
      '/brickit',
      '/puzzles/floodit',
      '/floodit',
      '/puzzles/sweepit',
      '/sweepit',
      '/puzzles/minefield',
      '/puzzles/gridlock',
      '/cosmic-dash',
    ];
    for (const route of adultArenas) {
      expect(isAdEligibleRoute(route)).toBe(true);
      expect(isPopunderEligibleRoute(route, false)).toBe(false);
      expect(isPopunderEligibleRoute(route, true)).toBe(true);
    }
  });

  it('detects ?ads_debug=1 and localhost dev hosts accurately', () => {
    expect(isAdsDebugMode('?ads_debug=1')).toBe(true);
    expect(isAdsDebugMode('?foo=bar&ads_debug=1')).toBe(true);
    expect(isAdsDebugMode('?ads_debug=0')).toBe(false);
    expect(isAdsDebugMode('')).toBe(false);

    expect(isLocalDevHost('localhost')).toBe(true);
    expect(isLocalDevHost('127.0.0.1')).toBe(true);
    expect(isLocalDevHost('play.gamepad.win')).toBe(false);
    expect(isLocalDevHost('arcade.gamepad.win')).toBe(false);
  });

  it('keeps Adsterra paused by default until clean mainstream-only units are active, while preserving unit config & srcdoc builder', () => {
    const cfg = getAdsConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.provider).toBe('none');
    expect(cfg.adsterra?.siteId).toBe('6260796');

    const desktopLeaderboard = selectAdsterraUnit('leaderboard', 1280, cfg.adsterra);
    expect(desktopLeaderboard?.width).toBe(728);
    expect(desktopLeaderboard?.height).toBe(90);
    expect(desktopLeaderboard?.key).toBe('73229f088a89da77ea47b313cb5c73b9');

    const mobileBanner = selectAdsterraUnit('leaderboard', 390, cfg.adsterra);
    expect(mobileBanner?.width).toBe(320);
    expect(mobileBanner?.height).toBe(50);
    expect(mobileBanner?.key).toBe('16918e7c712ba4bf37d3bbcf3555d22c');

    const sidebarRect = selectAdsterraUnit('rectangle', 1280, cfg.adsterra);
    expect(sidebarRect?.width).toBe(300);
    expect(sidebarRect?.height).toBe(250);
    expect(sidebarRect?.key).toBe('d24a002d69774270ebd05bcb66a1c52f');

    const html = buildAdsterraBannerSrcdoc(DEFAULT_ADSTERRA_CONFIG.banner728x90!);
    expect(html).toContain('73229f088a89da77ea47b313cb5c73b9');
    expect(html).toContain('https://bauval.org/22/73229f088a89da77ea47b313cb5c73b9');
    expect(html).toContain('data-cfasync="false"');
  });
});
