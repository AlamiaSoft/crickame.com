import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isBrowserFullscreenAllowed,
  isNativeCapacitor,
  resolveAppHref,
  resolveIframeTargetOrigin,
} from '../src/services/native-routes';
import { buildFeedIframeUrl } from '../src/feed/feed-bridge';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('native-routes (Capacitor Android WebView)', () => {
  it('leaves web URLs untouched when not in Capacitor', () => {
    expect(resolveAppHref('/puzzles/gridlock', false)).toBe('/puzzles/gridlock');
    expect(resolveAppHref('/arcade/woodland-trail', false)).toBe('/arcade/woodland-trail');
    expect(resolveAppHref('/studio?remix=cat-jump', false)).toBe('/studio?remix=cat-jump');
    expect(resolveAppHref('/games/aegis-drift/', false)).toBe('/games/aegis-drift/');
    expect(resolveAppHref('https://cards.gamepad.win', false)).toBe('https://cards.gamepad.win');
  });

  it('maps clean platform and game routes to physical .html files in native mode', () => {
    expect(resolveAppHref('/puzzles/gridlock', true)).toBe('/gridlock.html');
    expect(resolveAppHref('/arcade/woodland-trail', true)).toBe('/woodland-trail.html');
    expect(resolveAppHref('/categories', true)).toBe('/categories.html');
    expect(resolveAppHref('/ranks', true)).toBe('/ranks.html');
    expect(resolveAppHref('/hub', true)).toBe('/hub.html');
    expect(resolveAppHref('/kids', true)).toBe('/kids.html');
    expect(resolveAppHref('/stats', true)).toBe('/stats.html');
    expect(resolveAppHref('/', true)).toBe('/index.html');

    // Multi-route arcade-play.html entries
    expect(resolveAppHref('/studio?remix=cat-jump', true)).toBe(
      '/arcade-play.html?remix=cat-jump&studio=1'
    );
    expect(resolveAppHref('/arcade/cat-jump', true)).toBe(
      '/arcade-play.html?factory=cat-jump&play=1'
    );
    expect(resolveAppHref('/arcade/slice-balance', true)).toBe(
      '/arcade-play.html?routeGame=%2Farcade%2Fslice-balance'
    );
  });

  it('keeps bundled /games/* local and only rewrites unbundled R2 cartridges to play.gamepad.win', () => {
    expect(resolveAppHref('/games/aegis-drift/', true)).toBe('/games/aegis-drift/index.html');
    expect(resolveAppHref('/games/frost-bros', true)).toBe('/games/frost-bros/index.html');
    expect(resolveAppHref('/games/neon-drift/', true)).toBe(
      'https://play.gamepad.win/games/neon-drift/index.html'
    );
    expect(resolveAppHref('/games/sling-knight/', true)).toBe(
      'https://play.gamepad.win/games/sling-knight/index.html'
    );
  });

  it('detects native mode via window.__JUICEKIT_ANDROID__ and updates iframe URLs, targetOrigin, and fullscreen policy', () => {
    vi.stubGlobal('window', {
      __JUICEKIT_ANDROID__: { simulated: true, isNative: true, platform: 'android' },
      location: { origin: 'https://localhost', protocol: 'https:', href: 'https://localhost/index.html' },
    });

    expect(isNativeCapacitor()).toBe(true);
    expect(isBrowserFullscreenAllowed()).toBe(false);
    expect(buildFeedIframeUrl('/puzzles/gridlock', { autoplay: true })).toBe(
      '/gridlock.html?feed=1&embed=1&autoplay=1'
    );
    expect(buildFeedIframeUrl('/games/aegis-drift/', { autoplay: true, attract: true })).toBe(
      '/games/aegis-drift/index.html?feed=1&embed=1&autoplay=1&attract=1'
    );
    expect(buildFeedIframeUrl('/games/neon-drift/', { autoplay: true })).toBe(
      'https://play.gamepad.win/games/neon-drift/index.html?feed=1&embed=1&autoplay=1'
    );
    expect(resolveIframeTargetOrigin('https://play.gamepad.win/games/neon-drift/index.html')).toBe('*');
  });

  it('computes exact targetOrigin and allows fullscreen in regular browsers', () => {
    vi.stubGlobal('window', {
      location: { origin: 'https://play.gamepad.win', protocol: 'https:', href: 'https://play.gamepad.win/' },
    });

    expect(isNativeCapacitor()).toBe(false);
    expect(isBrowserFullscreenAllowed()).toBe(true);
    expect(resolveIframeTargetOrigin('/puzzles/gridlock?feed=1')).toBe('https://play.gamepad.win');
    expect(resolveIframeTargetOrigin('https://cards.gamepad.win/bhaabi')).toBe(
      'https://cards.gamepad.win'
    );
  });
});
