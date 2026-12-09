import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetMemoryReviewsStore } from '../src/reviews';
import { resetMemoryScoringStore } from '../src/scoring';
import { resetMemoryWalletStore } from '../src/wallet';

describe('Game Ratings, Reviews & Catalog Metrics API', () => {
  const guestId = 'player_guest_rev_01';

  beforeEach(() => {
    resetMemoryReviewsStore();
    resetMemoryScoringStore();
    resetMemoryWalletStore();
  });

  async function linkGooglePlayer(playerId: string, sub: string, name: string) {
    const res = await app.request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId },
      body: JSON.stringify({
        playerId,
        credential: `mock_google_token_${sub}:${sub}@example.com:${name}`,
      }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(typeof data.sessionToken).toBe('string');
    return { playerId: data.player.id as string, token: data.sessionToken as string };
  }

  it('requires Google sign-in to submit reviews (401 for guests) while allowing anonymous public display when checked', async () => {
    // 1. Guest rejected with requiresAuth
    const guestPost = await app.request('/api/games/classic-ludo/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': guestId },
      body: JSON.stringify({ rating: 5, reviewText: 'Love this board!', postAnonymously: true }),
    });
    expect(guestPost.status).toBe(401);
    const guestBody = (await guestPost.json()) as any;
    expect(guestBody.requiresAuth).toBe(true);

    // 2. Signed-in player posts public review
    const { playerId: pid, token } = await linkGooglePlayer('player_rev_author_01', 'sub_rev_author_01', 'ZainKhan');
    const pubPost = await app.request('/api/games/classic-ludo/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': pid, 'X-Session-Token': token },
      body: JSON.stringify({ rating: 5, reviewText: 'Crisp Ludo board!', postAnonymously: false }),
    });
    expect(pubPost.status).toBe(200);
    const pubData = (await pubPost.json()) as any;
    expect(pubData.ok).toBe(true);
    expect(pubData.review.authorName).toBe('ZainKhan');
    expect(pubData.review.isAnonymous).toBe(false);

    // 3. Same player edits review and checks "Post anonymously" -> upserts 1 record & masks identity publicly
    const anonUpdate = await app.request('/api/games/classic-ludo/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': pid, 'X-Session-Token': token },
      body: JSON.stringify({ rating: 4, reviewText: 'Great with friends <b>fun</b>', postAnonymously: true }),
    });
    expect(anonUpdate.status).toBe(200);

    const listRes = await app.request('/api/games/classic-ludo/reviews');
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as any;
    expect(list.summary.ratingsCount).toBe(1);
    expect(list.summary.avgRating).toBe(4);
    expect(list.reviews).toHaveLength(1);
    expect(list.reviews[0].authorName).toBe('Anonymous Player');
    expect(list.reviews[0].avatarUrl).toBeNull();
    expect(list.reviews[0].isAnonymous).toBe(true);
    expect(list.reviews[0].reviewText).toBe('Great with friends fun');
    expect(list.reviews[0].playerId).toBeUndefined();
  });

  it('serves aggregated catalog metrics via GET /api/catalog/metrics', async () => {
    const p1 = await linkGooglePlayer('player_met_01', 'sub_met_01', 'PlayerOne');
    const p2 = await linkGooglePlayer('player_met_02', 'sub_met_02', 'PlayerTwo');

    await app.request('/api/games/carrom-strike/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': p1.playerId, 'X-Session-Token': p1.token },
      body: JSON.stringify({ rating: 5 }),
    });
    await app.request('/api/games/carrom-strike/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': p2.playerId, 'X-Session-Token': p2.token },
      body: JSON.stringify({ rating: 4, postAnonymously: true }),
    });

    const res = await app.request('/api/catalog/metrics');
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.metrics['carrom-strike']).toBeDefined();
    expect(data.metrics['carrom-strike'].ratingsCount).toBe(2);
    expect(data.metrics['carrom-strike'].avgRating).toBe(4.5);
    expect(data.metrics['carrom-strike'].weightedScore).toBeGreaterThan(4.2);
  });

  it('isolates Kids Zone games from ratings and user text reviews', async () => {
    const { playerId: pid, token } = await linkGooglePlayer('player_kids_rev_01', 'sub_kids_rev_01', 'AdultTester');

    const getRes = await app.request('/api/games/piano/reviews');
    expect(getRes.status).toBe(200);
    const getData = (await getRes.json()) as any;
    expect(getData.reviewsDisabled).toBe(true);

    const postRes = await app.request('/api/games/piano/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': pid, 'X-Session-Token': token },
      body: JSON.stringify({ rating: 5, reviewText: 'Should be blocked' }),
    });
    expect(postRes.status).toBe(403);
  });
});
