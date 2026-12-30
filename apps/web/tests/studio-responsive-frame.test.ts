import { describe, expect, it } from 'vitest';
import {
  VIEWPORT_MAX_H,
  VIEWPORT_MAX_W,
  VIEWPORT_MIN_H,
  VIEWPORT_MIN_W,
  computeResponsiveFrameGeometry,
} from '../src/arcade-suite/components/StudioResponsiveStageFrame';

describe('computeResponsiveFrameGeometry', () => {
  it('returns full container dimensions at scale 1 in fill mode', () => {
    const g = computeResponsiveFrameGeometry({
      presetId: 'fill',
      customWidth: 420,
      customHeight: 680,
      availableWidth: 820,
      maxHeight: 440,
    });
    expect(g.isFill).toBe(true);
    expect(g.scale).toBe(1);
    expect(g.displayWidth).toBe(820);
    expect(g.displayHeight).toBe(440);
  });

  it('auto-scales portrait phone (390x844) proportionally within maxHeight', () => {
    const g = computeResponsiveFrameGeometry({
      presetId: 'mobile_portrait',
      customWidth: 420,
      customHeight: 680,
      availableWidth: 800,
      maxHeight: 540,
    });
    expect(g.isFill).toBe(false);
    expect(g.targetWidth).toBe(390);
    expect(g.targetHeight).toBe(844);
    expect(g.displayHeight).toBeLessThanOrEqual(540);
    const targetRatio = 390 / 844;
    const displayRatio = g.displayWidth / g.displayHeight;
    expect(Math.abs(displayRatio - targetRatio)).toBeLessThan(0.01);
  });

  it('auto-scales desktop HD (1280x720) to fit narrower stage width', () => {
    const g = computeResponsiveFrameGeometry({
      presetId: 'desktop_hd',
      customWidth: 420,
      customHeight: 680,
      availableWidth: 800,
      maxHeight: 540,
    });
    expect(g.isFill).toBe(false);
    expect(g.targetWidth).toBe(1280);
    expect(g.targetHeight).toBe(720);
    expect(g.scale).toBeCloseTo(800 / 1280, 4);
    expect(g.displayWidth).toBe(800);
    expect(g.displayHeight).toBe(450);
  });

  it('clamps extreme custom dimensions to safe viewport bounds', () => {
    const low = computeResponsiveFrameGeometry({
      presetId: 'custom',
      customWidth: 50,
      customHeight: 10,
      availableWidth: 800,
      maxHeight: 540,
    });
    expect(low.targetWidth).toBe(VIEWPORT_MIN_W);
    expect(low.targetHeight).toBe(VIEWPORT_MIN_H);

    const high = computeResponsiveFrameGeometry({
      presetId: 'custom',
      customWidth: 9999,
      customHeight: 5000,
      availableWidth: 800,
      maxHeight: 540,
    });
    expect(high.targetWidth).toBe(VIEWPORT_MAX_W);
    expect(high.targetHeight).toBe(VIEWPORT_MAX_H);
  });
});
