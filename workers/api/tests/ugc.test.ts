import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetMemoryScoringStore } from '../src/scoring';
import { resetMemoryUgcStore } from '../src/ugc';
import { grantPlatformPassEntitlement, resetMemoryWalletStore } from '../src/wallet';

describe('Creator Studio D1 Cloud Sync & Community Gallery API (S14.3)', () => {
  beforeEach(() => {
    resetMemoryUgcStore();
    resetMemoryScoringStore();
    resetMemoryWalletStore();
  });

  async function linkGoogleAccount(playerId: string, sub: string, name: string) {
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
    return { playerId: data.player.id as string, token: data.sessionToken as string };
  }

  it('requires verified Google auth for cloud saves, enforces 2-level cap on free accounts, and lets Creator Pass publish publicly', async () => {
    // 1. Unauthenticated / guest rejected with 401
    const unauthRes = await app.request('/api/ugc/levels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': 'guest_ugc_001' },
      body: JSON.stringify({ gameId: 'golf', title: 'My Hole', payload: { par: 3 } }),
    });
    expect(unauthRes.status).toBe(401);

    // 2. Free signed-in Google player can save up to 2 private levels
    const { playerId, token } = await linkGoogleAccount('player_ugc_free_01', 'sub_ugc_free_01', 'AliCreator');
    for (let i = 1; i <= 2; i++) {
      const saveRes = await app.request('/api/ugc/levels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
        body: JSON.stringify({
          id: `free_hole_${i}`,
          gameId: 'golf',
          title: `Free Hole ${i}`,
          authorName: 'AliCreator',
          payload: { par: 3, seed: i },
          verified: true,
          verifiedMetric: 3,
          isPublic: false,
        }),
      });
      expect(saveRes.status).toBe(200);
    }

    // 3rd level blocked for free account with 403 CREATOR_PASS_REQUIRED
    const thirdRes = await app.request('/api/ugc/levels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
      body: JSON.stringify({
        id: 'free_hole_3',
        gameId: 'golf',
        title: 'Free Hole 3',
        payload: { par: 3 },
      }),
    });
    expect(thirdRes.status).toBe(403);
    expect(((await thirdRes.json()) as any).error).toBe('CREATOR_PASS_REQUIRED');

    // Public publish blocked for free account
    const pubBlock = await app.request('/api/ugc/levels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
      body: JSON.stringify({
        id: 'free_hole_1',
        gameId: 'golf',
        title: 'Free Hole 1',
        payload: { par: 3 },
        isPublic: true,
      }),
    });
    expect(pubBlock.status).toBe(403);

    // 3. Grant creator_pass -> unlimited saves & public Community Gallery publishing
    await grantPlatformPassEntitlement({
      playerId,
      passId: 'creator_pass',
      grantType: 'subscription',
    });

    const pubOk = await app.request('/api/ugc/levels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId, 'X-Session-Token': token },
      body: JSON.stringify({
        id: 'pro_ricochet_1',
        gameId: 'ricochet',
        title: 'Laser Matrix',
        authorName: 'AliCreator',
        payload: { emitterX: 200, maxShots: 3 },
        verified: true,
        isPublic: true,
      }),
    });
    expect(pubOk.status).toBe(200);

    // Increment play counter & list /api/ugc/community
    const playRes = await app.request('/api/ugc/levels/pro_ricochet_1/play', { method: 'POST' });
    expect(playRes.status).toBe(200);

    const communityRes = await app.request('/api/ugc/community?game=ricochet');
    expect(communityRes.status).toBe(200);
    const community = (await communityRes.json()) as any;
    expect(community.levels).toHaveLength(1);
    expect(community.levels[0].title).toBe('Laser Matrix');
    expect(community.levels[0].playsCount).toBe(1);

    // Verify /api/ugc/mine + DELETE cleanup
    const mineRes = await app.request('/api/ugc/mine', {
      headers: { 'X-Player-ID': playerId, 'X-Session-Token': token },
    });
    expect(((await mineRes.json()) as any).levels).toHaveLength(3);

    const delRes = await app.request('/api/ugc/levels/free_hole_2', {
      method: 'DELETE',
      headers: { 'X-Player-ID': playerId, 'X-Session-Token': token },
    });
    expect(delRes.status).toBe(200);
  });
});
