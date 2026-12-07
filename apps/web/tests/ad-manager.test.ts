import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildAdsterraBannerSrcdoc,
  DEFAULT_ADSTERRA_CONFIG,
  getAdsConfig,
  isAdAllowedOnRoute,
  isAdEligibleRoute,
  isAdsDebugMode,
  isLocalDevHost,
  isPopunderEligibleRoute,
  selectAdsterraUnit,
  setRemoteAdConfigForTesting,
} from '../src/services/ad-manager';

describe('GAMEPAD Ad Manager (D1 Live Config + COPPA Airgap)', () => {
  beforeEach(() => {
    setRemoteAdConfigForTesting(null);
  });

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
      expect(isPopunderEligibleRoute(route, 'hubs'), `Expected ${route} to block popunder`).toBe(false);
      expect(isPopunderEligibleRoute(route, 'all'), `Expected ${route} to block popunder even if mode=all`).toBe(false);
    }
  });

  it('honors live admin surface toggles, popunderMode, and per-game exclusions', () => {
    setRemoteAdConfigForTesting({
      version: 'live:adsterra:test',
      enabled: true,
      provider: 'adsterra',
      surfaces: { playHubs: true, playArenas: true, arcadeSubdomain: true },
      popunderMode: 'hubs',
      disabledGames: ['sweepit'],
      adsterra: DEFAULT_ADSTERRA_CONFIG,
      adsense: { clientId: '', slots: {} },
      adsTxt: '',
      updatedBy: 'admin',
      updatedAt: '2026-12-07T00:00:00Z',
    });

    const cfg = getAdsConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.provider).toBe('adsterra');

    expect(isAdAllowedOnRoute(cfg, '/puzzles')).toBe(true);
    expect(isAdAllowedOnRoute(cfg, '/puzzles/floodit')).toBe(true);
    expect(isAdAllowedOnRoute(cfg, '/puzzles/sweepit')).toBe(false);
    expect(isAdAllowedOnRoute(cfg, '/kids')).toBe(false);

    expect(isPopunderEligibleRoute('/puzzles', cfg.popunderMode, cfg.disabledGames)).toBe(true);
    expect(isPopunderEligibleRoute('/puzzles/floodit', cfg.popunderMode, cfg.disabledGames)).toBe(false);
    expect(isPopunderEligibleRoute('/puzzles', 'off', cfg.disabledGames)).toBe(false);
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

  it('defaults to paused until remote live config resolves, while exposing unit selection & srcdoc builder', () => {
    const cfg = getAdsConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.provider).toBe('none');
    expect(cfg.adsterra?.siteId).toBe('6260796');

    const desktopLeaderboard = selectAdsterraUnit('leaderboard', 1280, cfg.adsterra);
    expect(desktopLeaderboard?.width).toBe(728);
    expect(desktopLeaderboard?.height).toBe(90);

    const mobileBanner = selectAdsterraUnit('leaderboard', 390, cfg.adsterra);
    expect(mobileBanner?.width).toBe(320);
    expect(mobileBanner?.height).toBe(50);

    const sidebarRect = selectAdsterraUnit('rectangle', 1280, cfg.adsterra);
    expect(sidebarRect?.width).toBe(300);
    expect(sidebarRect?.height).toBe(250);

    const html = buildAdsterraBannerSrcdoc(DEFAULT_ADSTERRA_CONFIG.banner728x90!);
    expect(html).toContain('73229f088a89da77ea47b313cb5c73b9');
    expect(html).toContain('https://bauval.org/22/73229f088a89da77ea47b313cb5c73b9');
    expect(html).toContain('data-cfasync="false"');
  });
});
