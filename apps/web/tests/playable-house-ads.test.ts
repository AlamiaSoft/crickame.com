import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_HOUSE_AD_DURATION_SEC,
  HOUSE_AD_CAMPAIGNS,
  isKidsZoneRoute,
  maybeShowBetweenRunInterstitial,
  resetInterstitialPacingForTesting,
  setAdProvider,
  type AdProvider,
} from '../src/services/ad-network';

describe('GamePad.win Playable House Ads & Non-Aggressive Pacing', () => {
  let shownCount = 0;

  const mockProvider: AdProvider = {
    name: 'mock',
    isAvailable: () => true,
    showRewarded: async (_placement, meta) => {
      shownCount += 1;
      expect(meta.durationSeconds).toBe(3);
      return { completed: true, reason: 'completed', campaignId: 'mock' };
    },
    showInterstitial: async () => {
      shownCount += 1;
      return { completed: true, reason: 'completed', campaignId: 'mock' };
    },
  };

  beforeEach(() => {
    shownCount = 0;
    resetInterstitialPacingForTesting();
    setAdProvider(mockProvider);
  });

  it('defaults to 3-second intro timer and includes playable house demos', () => {
    expect(DEFAULT_HOUSE_AD_DURATION_SEC).toBe(3);
    const playables = HOUSE_AD_CAMPAIGNS.filter((c) => Boolean(c.playableId));
    expect(playables.length).toBeGreaterThanOrEqual(4);
    expect(playables.map((c) => c.playableId)).toContain('melashot');
    expect(playables.map((c) => c.playableId)).toContain('orbit-snap');
  });

  it('hard-blocks Kids Zone routes', () => {
    expect(isKidsZoneRoute('/kids')).toBe(true);
    expect(isKidsZoneRoute('/piano')).toBe(true);
    expect(isKidsZoneRoute('/bubbles')).toBe(true);
    expect(isKidsZoneRoute('/learn')).toBe(true);
    expect(isKidsZoneRoute('/number-steps')).toBe(true);
    expect(isKidsZoneRoute('/arcade/splash-buster')).toBe(false);
  });

  it('never shows interstitial on Stage 1 and enforces 2-stage cadence + cooldown', async () => {
    const r1 = await maybeShowBetweenRunInterstitial('splash-buster', 1);
    expect(r1.reason).toBe('capped');
    expect(shownCount).toBe(0);

    // Stage 2: 1st eligible clear -> still capped (cadence = 2)
    const r2 = await maybeShowBetweenRunInterstitial('splash-buster', 2);
    expect(r2.reason).toBe('capped');
    expect(shownCount).toBe(0);

    // Stage 3: 2nd eligible clear -> shows 3s Playable House Ad
    const r3 = await maybeShowBetweenRunInterstitial('splash-buster', 3);
    expect(r3.completed).toBe(true);
    expect(shownCount).toBe(1);

    // Immediately clearing Stage 4 & 5 inside 75s cooldown -> capped
    const r4 = await maybeShowBetweenRunInterstitial('splash-buster', 4);
    const r5 = await maybeShowBetweenRunInterstitial('splash-buster', 5);
    expect(r4.reason).toBe('capped');
    expect(r5.reason).toBe('capped');
    expect(shownCount).toBe(1);
  });
});
