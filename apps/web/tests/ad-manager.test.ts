import { describe, it, expect } from 'vitest';
import {
  getAdsConfig,
  isAdEligibleRoute,
  isAdsDebugMode,
} from '../src/services/ad-manager';

describe('GAMEPAD Ad Manager (COPPA / GDPR-K Safe)', () => {
  it('strictly blocks ads across all Kids Zone, legal, and internal routes', () => {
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
      expect(isAdEligibleRoute(route), `Expected ${route} to block ads`).toBe(false);
    }
  });

  it('allows ads on adult hubs and game arenas', () => {
    const allowedRoutes = [
      '/',
      '/puzzles',
      '/cards',
      '/arcade',
      '/ranks',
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

    for (const route of allowedRoutes) {
      expect(isAdEligibleRoute(route), `Expected ${route} to allow ads`).toBe(true);
    }
  });

  it('detects ?ads_debug=1 query parameter accurately', () => {
    expect(isAdsDebugMode('?ads_debug=1')).toBe(true);
    expect(isAdsDebugMode('?foo=bar&ads_debug=1')).toBe(true);
    expect(isAdsDebugMode('?ads_debug=0')).toBe(false);
    expect(isAdsDebugMode('')).toBe(false);
  });

  it('defaults to disabled / collapsed when no live network config is set', () => {
    const cfg = getAdsConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.provider).toBe('none');
  });
});
