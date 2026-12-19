import { describe, expect, it } from 'vitest';
import {
  clientToLogicalPoint,
  computePortraitFov,
  computeSafeStageViewport,
} from '../src/components/hud/responsive-stage';

describe('responsive-stage helpers', () => {
  const viewports = [
    { name: 'Landscape 1280x720', w: 1280, h: 720, portrait: false },
    { name: 'Portrait 390x844', w: 390, h: 844, portrait: true },
  ];
  const worlds = [
    { name: '600x800', lw: 600, lh: 800 },
    { name: '960x600', lw: 960, lh: 600 },
    { name: '500x500', lw: 500, lh: 500 },
  ];

  it('preserves exact uniform aspect ratio and stays within HUD-safe bounds', () => {
    for (const vp of viewports) {
      for (const world of worlds) {
        const opts = { safeTop: 58, safeBottom: 78, safeLeft: 12, safeRight: 12 };
        const stage = computeSafeStageViewport(vp.w, vp.h, world.lw, world.lh, opts);

        expect(stage.isPortrait, `${vp.name} / ${world.name}`).toBe(vp.portrait);
        expect(stage.drawW / stage.drawH).toBeCloseTo(world.lw / world.lh, 6);
        expect(stage.offsetX).toBeGreaterThanOrEqual(opts.safeLeft - 1e-6);
        expect(stage.offsetY).toBeGreaterThanOrEqual(opts.safeTop - 1e-6);
        expect(stage.offsetX + stage.drawW).toBeLessThanOrEqual(vp.w - opts.safeRight + 1e-6);
        expect(stage.offsetY + stage.drawH).toBeLessThanOrEqual(vp.h - opts.safeBottom + 1e-6);
      }
    }
  });

  it('round-trips pointer coordinates accurately across portrait and landscape', () => {
    for (const vp of viewports) {
      const stage = computeSafeStageViewport(vp.w, vp.h, 960, 600, {
        safeTop: 58,
        safeBottom: 18,
        safeLeft: 12,
        safeRight: 12,
      });
      const rect = { left: 20, top: 10, width: vp.w, height: vp.h };

      const topLeft = clientToLogicalPoint(
        rect.left + stage.offsetX,
        rect.top + stage.offsetY,
        rect,
        stage
      );
      expect(topLeft.x).toBeCloseTo(0, 6);
      expect(topLeft.y).toBeCloseTo(0, 6);

      const center = clientToLogicalPoint(
        rect.left + stage.offsetX + stage.drawW * 0.5,
        rect.top + stage.offsetY + stage.drawH * 0.5,
        rect,
        stage
      );
      expect(center.x).toBeCloseTo(480, 6);
      expect(center.y).toBeCloseTo(300, 6);

      const bottomRight = clientToLogicalPoint(
        rect.left + stage.offsetX + stage.drawW,
        rect.top + stage.offsetY + stage.drawH,
        rect,
        stage
      );
      expect(bottomRight.x).toBeCloseTo(960, 6);
      expect(bottomRight.y).toBeCloseTo(600, 6);
    }
  });

  it('widens portrait FOV smoothly without altering landscape FOV', () => {
    expect(computePortraitFov(42, 16 / 9, 1.0, 68)).toBe(42);
    expect(computePortraitFov(42, 1.0, 1.0, 68)).toBe(42);
    expect(computePortraitFov(42, 0, 1.0, 68)).toBe(42);

    const portraitFov = computePortraitFov(42, 390 / 844, 1.0, 68);
    expect(portraitFov).toBeGreaterThan(42);
    expect(portraitFov).toBeLessThanOrEqual(68);

    const narrowCapped = computePortraitFov(50, 0.2, 1.2, 66);
    expect(narrowCapped).toBe(66);
  });
});
