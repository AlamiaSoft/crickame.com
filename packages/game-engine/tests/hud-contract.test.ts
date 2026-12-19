import { describe, expect, it } from 'vitest';
import {
  GAME_CATALOG,
  GAME_ORIENTATION_POLICIES,
  getGameOrientationPolicy,
  resolveDefaultOrientation,
} from '../src';

describe('Standardized Game HUD v2 contract', () => {
  it('resolves default orientation from policy and viewport dimensions', () => {
    expect(resolveDefaultOrientation('portrait', 1280, 720)).toBe('portrait');
    expect(resolveDefaultOrientation('landscape', 390, 844)).toBe('landscape');
    expect(resolveDefaultOrientation('adaptive', 1280, 720)).toBe('landscape');
    expect(resolveDefaultOrientation('adaptive', 390, 844)).toBe('portrait');
    expect(resolveDefaultOrientation('adaptive', 500, 0)).toBe('landscape');
  });

  it('defines orientation policy for every playable game catalog entry', () => {
    const missing = GAME_CATALOG.filter(
      (entry) => !entry.comingSoon && !GAME_ORIENTATION_POLICIES[entry.id]
    ).map((entry) => entry.id);
    expect(missing).toEqual([]);
  });

  it('resolves known aliases and falls back to adaptive', () => {
    expect(getGameOrientationPolicy('orbit-snap')).toBe('portrait');
    expect(getGameOrientationPolicy('eight-ball-legend')).toBe('landscape');
    expect(getGameOrientationPolicy('bhabi-thulla')).toBe('landscape');
    expect(getGameOrientationPolicy('gridlock')).toBe('adaptive');
    expect(getGameOrientationPolicy('word-ladder-duel')).toBe('portrait');
    expect(getGameOrientationPolicy('unknown-future-game')).toBe('adaptive');
  });
});
