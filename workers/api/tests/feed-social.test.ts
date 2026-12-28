import { beforeEach, describe, expect, it } from 'vitest';
import {
  FEED_CONTRACT_VERSION,
  GAMEPAD_HOST_SOURCE,
  JUICEKIT_FEED_SOURCE,
  isGameFeedEventMessage,
  isHostFeedMessage,
} from '@crickiq/shared';
import app from '../src/index';
import { resetMemoryFeedSocialStore } from '../src/feed';

describe('TikTok-Style Feed Contract, /api/feed & /api/social/*', () => {
  const viewerA = 'player_feed_test_alpha';
  const viewerB = 'player_feed_test_beta';

  beforeEach(() => {
    resetMemoryFeedSocialStore();
  });

  it('AT-01: validates feedContractVersion 1.0 message type guards', () => {
    expect(FEED_CONTRACT_VERSION).toBe('1.0');

    expect(
      isHostFeedMessage({
        source: GAMEPAD_HOST_SOURCE,
        type: 'feed:engage',
      })
    ).toBe(true);
    expect(
      isHostFeedMessage({
        source: 'wrong',
        type: 'feed:engage',
      })
    ).toBe(false);
    expect(
      isHostFeedMessage({
        source: GAMEPAD_HOST_SOURCE,
        type: 'feed:unknown',
      })
    ).toBe(false);

    expect(
      isGameFeedEventMessage({
        source: JUICEKIT_FEED_SOURCE,
        contractVersion: '1.0',
        gameId: 'whistle-arrow',
        type: 'feed:engaged_ack',
        data: { engaged: true },
      })
    ).toBe(true);
    expect(
      isGameFeedEventMessage({
        source: JUICEKIT_FEED_SOURCE,
        contractVersion: '2.0',
        gameId: 'whistle-arrow',
        type: 'ready',
      })
    ).toBe(false);
  });

  it('AT-02: returns curated launch roster with zero Kids games and zero fake counts', async () => {
    const res = await app.request('/api/feed?tab=for-you&limit=50', {
      headers: { 'X-Player-ID': viewerA },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.tab).toBe('for-you');
    expect(data.total).toBeGreaterThanOrEqual(28);
    expect(data.items[0].id).toBe('whistle-arrow');
    expect(data.items.some((g: any) => g.category === 'kids')).toBe(false);
    expect(data.items.some((g: any) => g.id === 'piano' || g.id === 'bubbles')).toBe(false);
    expect(data.items[0].stats).toEqual({
      plays: 0,
      likes: 0,
      bookmarks: 0,
      comments: 0,
      remixes: 0,
    });
    expect(data.items.slice(0, 21).every((g: any) => g.previewMode === 'live-attract')).toBe(true);
    expect(data.items.slice(21).every((g: any) => g.previewMode === 'poster')).toBe(true);
  });

  it('AT-03: pins ?game=<slug> deep-link cleanly at index 0', async () => {
    const res = await app.request('/api/feed?tab=for-you&game=milo-boomerang-run&limit=20', {
      headers: { 'X-Player-ID': viewerA },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.items[0].id).toBe('milo-boomerang-run');
    const occurrences = data.items.filter((g: any) => g.id === 'milo-boomerang-run').length;
    expect(occurrences).toBe(1);
  });

  it('AT-04: toggles like and bookmark idempotently and updates feed counts', async () => {
    const like1 = await app.request('/api/social/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ gameId: 'whistle-arrow' }),
    });
    expect(like1.status).toBe(200);
    expect(await like1.json()).toMatchObject({ ok: true, liked: true, likesCount: 1 });

    const bm1 = await app.request('/api/social/bookmark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ gameId: 'whistle-arrow' }),
    });
    expect(bm1.status).toBe(200);
    expect(await bm1.json()).toMatchObject({ ok: true, bookmarked: true, bookmarksCount: 1 });

    const feedRes = await app.request('/api/feed?game=whistle-arrow&limit=5', {
      headers: { 'X-Player-ID': viewerA },
    });
    const feed = (await feedRes.json()) as any;
    expect(feed.items[0].viewer.liked).toBe(true);
    expect(feed.items[0].viewer.bookmarked).toBe(true);
    expect(feed.items[0].stats.likes).toBe(1);
    expect(feed.items[0].stats.bookmarks).toBe(1);

    const like2 = await app.request('/api/social/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ gameId: 'whistle-arrow' }),
    });
    expect(await like2.json()).toMatchObject({ ok: true, liked: false, likesCount: 0 });
  });

  it('AT-05: toggles creator follow and drives Following feed tab', async () => {
    const emptyRes = await app.request('/api/feed?tab=following', {
      headers: { 'X-Player-ID': viewerA },
    });
    expect(((await emptyRes.json()) as any).total).toBe(0);

    const folRes = await app.request('/api/social/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ creatorHandle: 'gamepad' }),
    });
    expect(await folRes.json()).toMatchObject({
      ok: true,
      creatorHandle: '@gamepad',
      following: true,
      followersCount: 1,
    });

    const followingRes = await app.request('/api/feed?tab=following', {
      headers: { 'X-Player-ID': viewerA },
    });
    expect(((await followingRes.json()) as any).total).toBeGreaterThanOrEqual(28);

    const unfolRes = await app.request('/api/social/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ creatorHandle: '@gamepad' }),
    });
    expect(await unfolRes.json()).toMatchObject({ ok: true, following: false, followersCount: 0 });
  });

  it('AT-06: sanitizes and validates comments and blocks Kids-Safe writes', async () => {
    const emptyPost = await app.request('/api/social/comments/splash-buster', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ text: '   <b></b>   ' }),
    });
    expect(emptyPost.status).toBe(400);

    const okPost = await app.request('/api/social/comments/splash-buster', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': viewerA,
        'X-Player-Nickname': 'AliDev',
      },
      body: JSON.stringify({ text: 'Great <script>alert(1)</script> physics!' }),
    });
    expect(okPost.status).toBe(200);
    const created = (await okPost.json()) as any;
    expect(created.comment.text).toBe('Great alert(1) physics!');
    expect(created.comment.authorName).toBe('AliDev');

    const listRes = await app.request('/api/social/comments/splash-buster', {
      headers: { 'X-Player-ID': viewerA },
    });
    const list = (await listRes.json()) as any;
    expect(list.total).toBe(1);
    expect(list.comments[0].isMine).toBe(true);

    const kidsBlocked = await app.request('/api/social/comments/splash-buster', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': viewerA,
        'X-Kids-Safe': '1',
      },
      body: JSON.stringify({ text: 'Should be blocked' }),
    });
    expect(kidsBlocked.status).toBe(403);
  });

  it('AT-07: report hides game only for reporting viewer', async () => {
    const rep = await app.request('/api/social/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
      body: JSON.stringify({ gameId: 'whistle-arrow', reason: 'broken' }),
    });
    expect(rep.status).toBe(200);
    expect(await rep.json()).toMatchObject({ ok: true, hidden: true });

    const feedA = (await (
      await app.request('/api/feed?limit=50', { headers: { 'X-Player-ID': viewerA } })
    ).json()) as any;
    expect(feedA.items.some((g: any) => g.id === 'whistle-arrow')).toBe(false);

    const feedB = (await (
      await app.request('/api/feed?limit=50', { headers: { 'X-Player-ID': viewerB } })
    ).json()) as any;
    expect(feedB.items.some((g: any) => g.id === 'whistle-arrow')).toBe(true);
  });

  it('AT-08: play_start telemetry increments plays and boosts Trending rank', async () => {
    for (let i = 0; i < 4; i++) {
      const ev = await app.request('/api/feed/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
        body: JSON.stringify({ gameId: 'hellfire-rider', eventType: 'play_start' }),
      });
      expect(ev.status).toBe(200);
    }

    const trending = (await (
      await app.request('/api/feed?tab=trending&limit=5', {
        headers: { 'X-Player-ID': viewerA },
      })
    ).json()) as any;
    expect(trending.items[0].id).toBe('hellfire-rider');
    expect(trending.items[0].stats.plays).toBe(4);
  });

  it('AT-09: strictly rejects Kids-isolated games across social and telemetry routes', async () => {
    for (const gameId of ['piano', 'bubbles']) {
      const likeRes = await app.request('/api/social/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
        body: JSON.stringify({ gameId }),
      });
      expect(likeRes.status).toBe(403);

      const commentRes = await app.request(`/api/social/comments/${gameId}`, {
        headers: { 'X-Player-ID': viewerA },
      });
      expect(commentRes.status).toBe(403);

      const evRes = await app.request('/api/feed/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': viewerA },
        body: JSON.stringify({ gameId, eventType: 'play_start' }),
      });
      expect(evRes.status).toBe(403);
    }
  });
});
