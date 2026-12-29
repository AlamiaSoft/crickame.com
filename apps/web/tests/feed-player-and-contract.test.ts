import { describe, it, expect, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { GAME_CATALOG } from '@crickiq/game-engine';
import {
  FEED_CONTRACT_VERSION,
  GAMEPAD_HOST_SOURCE,
  JUICEKIT_FEED_SOURCE,
  isGameFeedEventMessage,
  isHostFeedMessage,
  normalizeHashtag,
} from '@crickiq/shared';
import { FeedEmbedController } from '../src/services/feed-embed';
import {
  buildFeedIframeUrl,
  createHostFeedMessage,
  FeedHostBridge,
  resolveFeedSlotRole,
  resolveIframeSandboxPolicy,
  shouldUseVideoClipPreview,
} from '../src/feed/feed-bridge';
import { buildOfflineFallbackFeed } from '../src/feed/feed-api';
import { resolveRemixTarget } from '../src/arcade-suite/game/remixHelper';

const WEB_ROOT = resolve(__dirname, '..');

function makeMockElement() {
  const attrs = new Map<string, string>();
  return {
    style: { touchAction: '' },
    setAttribute(k: string, v: string) {
      attrs.set(k, v);
    },
    getAttribute(k: string) {
      return attrs.get(k);
    },
  } as unknown as HTMLElement;
}

describe('Milestone 2 — FeedEmbedController, Host Bridge & Vertical Feed Contracts', () => {
  it('enforces gesture & scroll isolation in FeedEmbedController (AT-10)', () => {
    const el = makeMockElement();
    const sent: unknown[] = [];
    const onEngagedChange = vi.fn();
    const onMuteChange = vi.fn();
    const onKidsSafeChange = vi.fn();
    const onInsetsChange = vi.fn();
    const onPauseChange = vi.fn();

    const ctrl = new FeedEmbedController({
      gameId: 'whistle-arrow',
      feedMode: true,
      allowedHostOrigins: ['https://play.gamepad.win'],
      targetElement: el,
      onEngagedChange,
      onMuteChange,
      onKidsSafeChange,
      onInsetsChange,
      onPauseChange,
      postMessageFn: (msg) => sent.push(msg),
    });

    // Starts disengaged in feed mode: vertical swipes pass through
    expect(ctrl.isEngaged()).toBe(false);
    expect(el.getAttribute('data-feed-engaged')).toBe('false');
    expect(el.style.touchAction).toBe('pan-y');

    // Rejects wrong origin or wrong source
    expect(
      ctrl.handleHostMessage({
        origin: 'https://evil.example',
        data: createHostFeedMessage('feed:engage', {}),
      })
    ).toBe(false);
    expect(
      ctrl.handleHostMessage({
        origin: 'https://play.gamepad.win',
        data: { source: 'unknown', type: 'feed:engage' },
      })
    ).toBe(false);
    expect(ctrl.isEngaged()).toBe(false);

    // Accepts genuine feed:engage
    expect(
      ctrl.handleHostMessage({
        origin: 'https://play.gamepad.win',
        data: createHostFeedMessage('feed:engage', {}),
      })
    ).toBe(true);
    expect(ctrl.isEngaged()).toBe(true);
    expect(el.getAttribute('data-feed-engaged')).toBe('true');
    expect(el.style.touchAction).toBe('none');
    expect(onEngagedChange).toHaveBeenCalledWith(true);

    // Emits feed:engaged_ack aligned with contract v1.0
    const ack = sent[0] as any;
    expect(isGameFeedEventMessage(ack)).toBe(true);
    expect(ack.source).toBe(JUICEKIT_FEED_SOURCE);
    expect(ack.contractVersion).toBe(FEED_CONTRACT_VERSION);
    expect(ack.type).toBe('feed:engaged_ack');
    expect(ack.data).toEqual({ engaged: true, contractVersion: '1.0' });

    // Forwards mute, kids_mode, insets, pause, resume, disengage
    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:mute', { muted: true }),
    });
    expect(onMuteChange).toHaveBeenCalledWith(true);

    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:kids_mode', { kidsSafe: true }),
    });
    expect(onKidsSafeChange).toHaveBeenCalledWith(true);

    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:insets', { insets: { topPx: 44, adBottomPx: 0 } }),
    });
    expect(onInsetsChange).toHaveBeenCalledWith({ topPx: 44, adBottomPx: 0 });

    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:pause', {}),
    });
    expect(onPauseChange).toHaveBeenCalledWith(true);

    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:resume', {}),
    });
    expect(onPauseChange).toHaveBeenCalledWith(false);

    ctrl.handleHostMessage({
      origin: 'https://play.gamepad.win',
      data: createHostFeedMessage('feed:disengage', {}),
    });
    expect(ctrl.isEngaged()).toBe(false);
    expect(el.getAttribute('data-feed-engaged')).toBe('false');
    expect(el.style.touchAction).toBe('pan-y');
  });

  it('validates bidirectional messages in FeedHostBridge', () => {
    const mockWin = { postMessage: vi.fn() };
    const onReady = vi.fn();
    const onEngagedAck = vi.fn();
    const onScore = vi.fn();
    const onStageClear = vi.fn();
    const onGameOver = vi.fn();
    const onComplianceBlocked = vi.fn();

    const bridge = new FeedHostBridge({
      gameId: 'splash-buster',
      getTargetWindow: () => mockWin,
      targetOrigin: 'https://play.gamepad.win',
      onReady,
      onEngagedAck,
      onScore,
      onStageClear,
      onGameOver,
      onComplianceBlocked,
    });

    expect(bridge.engage()).toBe(true);
    const posted = mockWin.postMessage.mock.calls[0]?.[0];
    expect(isHostFeedMessage(posted)).toBe(true);
    expect(posted.source).toBe(GAMEPAD_HOST_SOURCE);
    expect(posted.type).toBe('feed:engage');

    // Ignores events from a different gameId
    expect(
      bridge.handleMessageEvent({
        source: mockWin,
        data: {
          source: 'juicekit',
          contractVersion: '1.0',
          gameId: 'other-game',
          type: 'score',
          data: { score: 999 },
        },
      })
    ).toBe(false);
    expect(onScore).not.toHaveBeenCalled();

    // Dispatches genuine events for this gameId
    expect(
      bridge.handleMessageEvent({
        source: mockWin,
        data: {
          source: 'juicekit',
          contractVersion: '1.0',
          gameId: 'splash-buster',
          type: 'ready',
          data: { capabilities: ['engage', 'mute'] },
        },
      })
    ).toBe(true);
    expect(onReady).toHaveBeenCalledWith(['engage', 'mute']);

    bridge.handleMessageEvent({
      source: mockWin,
      data: {
        source: 'juicekit',
        contractVersion: '1.0',
        gameId: 'splash-buster',
        type: 'feed:engaged_ack',
        data: { engaged: false },
      },
    });
    expect(onEngagedAck).toHaveBeenCalledWith(false, '1.0');

    bridge.handleMessageEvent({
      source: mockWin,
      data: {
        source: 'juicekit',
        contractVersion: '1.0',
        gameId: 'splash-buster',
        type: 'score',
        data: { score: 1250, stage: 2 },
      },
    });
    expect(onScore).toHaveBeenCalledWith(1250, 2);

    bridge.handleMessageEvent({
      source: mockWin,
      data: {
        source: 'juicekit',
        contractVersion: '1.0',
        gameId: 'splash-buster',
        type: 'stage_clear',
        data: { stage: 2, stars: 3, score: 1800 },
      },
    });
    expect(onStageClear).toHaveBeenCalledWith(2, 3, 1800);

    bridge.handleMessageEvent({
      source: mockWin,
      data: {
        source: 'juicekit',
        contractVersion: '1.0',
        gameId: 'splash-buster',
        type: 'game_over',
        data: { score: 420, stage: 3 },
      },
    });
    expect(onGameOver).toHaveBeenCalledWith(420, 3);

    bridge.handleMessageEvent({
      source: mockWin,
      data: {
        source: 'juicekit',
        contractVersion: '1.0',
        gameId: 'splash-buster',
        type: 'compliance:blocked',
        data: { reason: 'kids_safe' },
      },
    });
    expect(onComplianceBlocked).toHaveBeenCalledWith('kids_safe');
  });

  it('enforces adjacent preload / distant unmount memory budget (AT-11)', () => {
    expect(resolveFeedSlotRole(2, 2)).toBe('active');
    expect(resolveFeedSlotRole(1, 2)).toBe('adjacent');
    expect(resolveFeedSlotRole(3, 2)).toBe('adjacent');
    expect(resolveFeedSlotRole(0, 2)).toBe('unmounted');
    expect(resolveFeedSlotRole(4, 2)).toBe('unmounted');
  });

  it('sanitizes iframe URLs and applies sandbox policies', () => {
    expect(buildFeedIframeUrl('/arcade/whistle-arrow')).toBe('/arcade/whistle-arrow?feed=1&embed=1');
    expect(buildFeedIframeUrl('/arcade/whistle-arrow', { autoplay: true, attract: true })).toBe(
      '/arcade/whistle-arrow?feed=1&embed=1&autoplay=1&attract=1'
    );
    expect(buildFeedIframeUrl('/arcade/play/my-game?stage=2', { autoplay: true })).toBe(
      '/arcade/play/my-game?stage=2&feed=1&embed=1&autoplay=1'
    );
    expect(buildFeedIframeUrl('https://evil.com/x')).toBeNull();
    expect(buildFeedIframeUrl('//evil.com/x')).toBeNull();
    expect(buildFeedIframeUrl('javascript:alert(1)')).toBeNull();

    const officialSandbox = resolveIframeSandboxPolicy('official');
    const ugcSandbox = resolveIframeSandboxPolicy('ugc');
    expect(officialSandbox).toContain('allow-scripts');
    expect(officialSandbox).toContain('allow-same-origin');
    expect(ugcSandbox).toContain('allow-scripts');
    expect(ugcSandbox).toContain('allow-same-origin');
    expect(ugcSandbox).not.toContain('allow-popups');
  });

  it('keeps offline fallback COPPA-isolated with zero synthetic counts and supports deep-link pinning', () => {
    const feed = buildOfflineFallbackFeed('for-you', 'milo-boomerang-run');
    expect(feed.items.length).toBeGreaterThanOrEqual(25);
    expect(feed.items[0]?.id).toBe('milo-boomerang-run');

    const ids = new Set(feed.items.map((i) => i.id));
    expect(ids.has('piano')).toBe(false);
    expect(ids.has('bubbles')).toBe(false);
    expect(feed.items.every((i) => i.category !== 'kids')).toBe(true);
    expect(feed.items.every((i) => i.stats.likes === 0 && i.stats.plays === 0)).toBe(true);

    // Live-attract titles (21 official: 11 flagship + 10 arcade-suite Co-Pilot) appear ahead of static poster titles
    const unpinned = buildOfflineFallbackFeed('for-you');
    expect(unpinned.items.slice(0, 21).every((i) => i.previewMode === 'live-attract')).toBe(true);
    const skyburst = unpinned.items.find((i) => i.id === 'skyburst');
    expect(skyburst?.previewMode).toBe('poster');
    expect(unpinned.items.slice(21).every((i) => i.previewMode === 'poster')).toBe(true);

    expect(buildOfflineFallbackFeed('following').items).toEqual([]);
  });

  it('selects R2 video-clip preview & mobile 3D fast-path accurately', () => {
    expect(
      shouldUseVideoClipPreview(
        { id: 'skyburst', previewMode: 'video-clip', previewVideoUrl: 'https://api.gamepad.win/api/feed/clips/skyburst.webm' },
        false
      )
    ).toBe(true);
    expect(
      shouldUseVideoClipPreview(
        { id: 'skyburst', previewMode: 'video-clip', previewVideoUrl: 'https://api.gamepad.win/api/feed/clips/skyburst.webm' },
        true
      )
    ).toBe(true);
    expect(
      shouldUseVideoClipPreview({ id: 'orbit-snap', previewMode: 'poster', previewVideoUrl: null }, true)
    ).toBe(false);
    // Heavy 3D title keeps live-attract on desktop, uses clip fast-path on coarse mobile
    expect(
      shouldUseVideoClipPreview(
        { id: 'splash-buster', previewMode: 'live-attract', previewVideoUrl: 'https://api.gamepad.win/api/feed/clips/splash-buster.webm' },
        false
      )
    ).toBe(false);
    expect(
      shouldUseVideoClipPreview(
        { id: 'splash-buster', previewMode: 'live-attract', previewVideoUrl: 'https://api.gamepad.win/api/feed/clips/splash-buster.webm' },
        true
      )
    ).toBe(true);
    // Standard 2D live-attract stays live on both desktop and mobile even if a clip exists
    expect(
      shouldUseVideoClipPreview(
        { id: 'whistle-arrow', previewMode: 'live-attract', previewVideoUrl: 'https://api.gamepad.win/api/feed/clips/whistle-arrow.webm' },
        true
      )
    ).toBe(false);
  });

  it('registers all 6 JuiceKit showcase drop-in cartridges with valid manifests, icons, and bridge', () => {
    const slugs = [
      'aegis-drift',
      'frost-bros',
      'honeycomb-harvest',
      'juice-runner',
      'picnic-march',
      'sunburst-hop',
    ];
    for (const slug of slugs) {
      const entry = GAME_CATALOG.find((g) => g.id === slug);
      expect(entry).toBeDefined();
      expect(entry?.route).toBe(`/games/${slug}/`);
      expect(entry?.iconKey).toBe(`/games/${slug}/icon.svg`);
      expect(existsSync(resolve(WEB_ROOT, `public/games/${slug}/gamepad.manifest.json`))).toBe(true);
      expect(existsSync(resolve(WEB_ROOT, `public/games/${slug}/index.html`))).toBe(true);
      expect(existsSync(resolve(WEB_ROOT, `public/games/${slug}/icon.svg`))).toBe(true);
    }
    const bridge = readFileSync(resolve(WEB_ROOT, 'public/kit/gamepad-cartridge-bridge.js'), 'utf8');
    expect(bridge).toContain("const FEED_CONTRACT_VERSION = '1.0'");
    expect(bridge).toContain("source: JUICEKIT_SOURCE");
    expect(bridge).toContain("'feed:engage'");
    expect(bridge).toContain("'feed:mute'");
    expect(bridge).not.toMatch(/function announceReady\(\)\s*\{[^}]*setEngaged\(false\)/s);
  });

  it('wires FeedApp pagination without self-cancelling loadingMore effect and shows total count', () => {
    const src = readFileSync(resolve(WEB_ROOT, 'src/feed/FeedApp.tsx'), 'utf8');
    expect(src).toContain('const [totalCount, setTotalCount] = useState(');
    expect(src).toContain('setTotalCount(res.data.total);');
    expect(src).toContain('Math.max(totalCount, items.length)');
    expect(src).toContain('limit: 40');
    expect(src).toContain('loadingMoreRef.current');
    expect(src).not.toMatch(/loadingMore,\s*nextCursor/);
  });

  it('normalizes hashtags and filters offline fallback cleanly by search query and tag', () => {
    expect(normalizeHashtag('#Frost Bros!!')).toBe('frost-bros');
    expect(normalizeHashtag('  ###Trick_Shot  ')).toBe('trick-shot');

    const base = buildOfflineFallbackFeed('for-you');
    expect(Array.isArray(base.popularTags)).toBe(true);
    expect((base.popularTags?.length || 0)).toBeGreaterThan(0);
    expect(base.popularTags?.some((t) => t.tag === 'kids')).toBe(false);

    const frost = buildOfflineFallbackFeed('for-you', null, { q: 'frost' });
    expect(frost.items[0]?.id).toBe('frost-bros');

    const piano = buildOfflineFallbackFeed('for-you', null, { q: 'piano' });
    expect(piano.items.length).toBe(0);

    const tagged = buildOfflineFallbackFeed('for-you', null, { tag: 'trickshot' });
    expect(tagged.items.length).toBeGreaterThan(0);
    expect(tagged.items.every((g) => g.tags.includes('trickshot'))).toBe(true);
  });

  it('wires Phase 1 discovery (Search, Results Grid, Hashtags) and Phase 2 TikTok UX cleanly', () => {
    const appSrc = readFileSync(resolve(WEB_ROOT, 'src/feed/FeedApp.tsx'), 'utf8');
    const gridSrc = readFileSync(resolve(WEB_ROOT, 'src/feed/FeedResultsGrid.tsx'), 'utf8');
    const overlaySrc = readFileSync(resolve(WEB_ROOT, 'src/feed/FeedDiscoverOverlay.tsx'), 'utf8');
    const playerSrc = readFileSync(resolve(WEB_ROOT, 'src/feed/UniversalFeedPlayer.tsx'), 'utf8');

    expect(appSrc).toContain('aria-label="Search games"');
    expect(appSrc).toContain('FeedDiscoverOverlay');
    expect(appSrc).toContain('gp-feed-heart-pop');
    expect(appSrc).toContain('Swipe up for next game');
    expect(appSrc).toContain('Follow @gamepad');
    expect(appSrc).toContain('handleStageTap');

    expect(gridSrc).toContain('aspect-[9/14]');
    expect(gridSrc).toContain('onSelectTag');
    expect(overlaySrc).toContain('Trending Hashtags');
    expect(overlaySrc).toContain('FeedResultsGrid');
    expect(overlaySrc).toContain('Swipe #');
    expect(playerSrc).toContain('Next Game');
    expect(playerSrc).toContain('Replay');

    for (const src of [appSrc, gridSrc, overlaySrc, playerSrc]) {
      expect(src).not.toContain('#0B1020');
      expect(src).not.toContain('#c3f400');
    }
  });

  it('wires TikTok Speed Engine: preload pool, dwell guard, SWR cache, lookahead, and edge caching', () => {
    const playerSrc = readFileSync(resolve(WEB_ROOT, 'src/feed/UniversalFeedPlayer.tsx'), 'utf8');
    const appSrc = readFileSync(resolve(WEB_ROOT, 'src/feed/FeedApp.tsx'), 'utf8');
    const apiSrc = readFileSync(resolve(WEB_ROOT, '../../workers/api/src/feed.ts'), 'utf8');

    expect(playerSrc).toContain("slotRole === 'adjacent'");
    expect(playerSrc).toContain("active={slotRole === 'active'}");
    expect(playerSrc).toContain('dwellReady');
    expect(playerSrc).toContain('350');

    expect(appSrc).toContain('gamepad_feed_swr_v1');
    expect(appSrc).toContain('clampedIndex + 2');
    expect(appSrc).toContain('lookaheadVideoUrl');

    expect(apiSrc).toContain('caches');
    expect(apiSrc).toContain('db.batch');
    expect(apiSrc).toContain('invalidateGlobalFeedCountsCache');
  });

  it('integrates JuiceKit 0.1.2 Blueprint Studio, Theme sync, dialog a11y, and zero Pro leaks', () => {
    const bridge = readFileSync(resolve(WEB_ROOT, 'public/kit/gamepad-cartridge-bridge.js'), 'utf8');
    const uiJs = readFileSync(resolve(WEB_ROOT, 'public/kit/juicekit-ui.min.js'), 'utf8');
    const panel = readFileSync(
      resolve(WEB_ROOT, 'src/arcade-suite/components/StudioJuiceKitBlueprintPanel.tsx'),
      'utf8'
    );
    const shell = readFileSync(
      resolve(WEB_ROOT, 'src/arcade-suite/components/StudioWorkspaceShell.tsx'),
      'utf8'
    );

    expect(bridge).toContain("'juicekit:theme'");
    expect(bridge).toContain("'feed:engage'");
    expect(uiJs).toContain('role');
    expect(uiJs).toContain('dialog');
    expect(uiJs).toContain('aria-modal');

    expect(panel).toContain('@alamiasoft/juicekit-schema/blueprint');
    expect(panel).toContain("type: 'juicekit:theme'");
    expect(panel).toContain('pitchStep');
    expect(panel).not.toContain('jk_live_');
    expect(panel).not.toContain('#0B1020');
    expect(panel).not.toContain('#c3f400');

    expect(shell).toContain('StudioJuiceKitBlueprintPanel');
    expect(shell).toContain("activeTab === 'juicekit'");
  });

  it('wires UniversalFeedPlayer with video+music preview, playsInline, onError fallback, and clean tokens', () => {
    const src = readFileSync(resolve(WEB_ROOT, 'src/feed/UniversalFeedPlayer.tsx'), 'utf8');
    expect(src).toContain('<video');
    expect(src).toContain('playsInline');
    expect(src).toContain('onError={onVideoError}');
    expect(src).toContain('Tap for music');
    expect(src).not.toContain('#0B1020');
    expect(src).not.toContain('#c3f400');
  });

  it('resolves /studio?remix=<slug> context for official and arcade-suite games', () => {
    const whistle = resolveRemixTarget('whistle-arrow');
    expect(whistle).not.toBeNull();
    expect(whistle?.name).toBe('Whistle Arrow');
    expect(whistle?.starterSpec.title).toContain('Remix');

    const golf = resolveRemixTarget('pocket-golf');
    expect(golf).not.toBeNull();
    expect(golf?.ugcMakerGameId).toBe('golf');

    expect(resolveRemixTarget('')).toBeNull();
    expect(resolveRemixTarget('../evil')).toBeNull();
  });

  it('complies with Luminous 3D Design System tokens in feed.css and index.html', () => {
    const css = readFileSync(resolve(WEB_ROOT, 'src/feed/feed.css'), 'utf8');
    const html = readFileSync(resolve(WEB_ROOT, 'index.html'), 'utf8');

    const banned = [/#0B1020/i, /#c3f400/i, /Space[ _+]Grotesk/i, /['"]Inter['"]|family=Inter/i, /#090E22/i];
    for (const pattern of banned) {
      expect(css).not.toMatch(pattern);
      expect(html).not.toMatch(pattern);
    }
    expect(css).toContain('html[data-gamepad-mode="light"]');
    expect(css).toContain('scroll-snap-type: y mandatory');
    expect(html).toContain('Bricolage+Grotesque');
    expect(html).toContain('Plus+Jakarta+Sans');
    expect(html).toContain('DM+Mono');
  });
});
