import { describe, expect, it } from 'vitest';
import {
  EXPORT_SCOPE_NOTICE,
  EXPORT_TARGETS,
  generateMultiTargetScaffold,
  injectExportScaffoldIntoHtml,
  runExportPreflightChecks,
} from '../src/creator-studio/exportScaffolds';

describe('Multi-Target Export Scaffolds ("Create Once, Publish Everywhere")', () => {
  it('generates expected files and tiers for all 5 export targets', () => {
    expect(EXPORT_TARGETS).toEqual([
      'gamepad-win',
      'pwa',
      'poki',
      'crazygames',
      'android-twa',
    ]);

    const pwa = generateMultiTargetScaffold({
      target: 'pwa',
      gameId: 'Neon Drift',
      title: 'Neon Drift',
      orientation: 'portrait',
    });
    expect(pwa.tier).toBe('free');
    expect(pwa.scopeNotice).toBe(EXPORT_SCOPE_NOTICE);
    expect(pwa.files.map((f) => f.path)).toEqual([
      'manifest.webmanifest',
      'sw.js',
      'icons/icon.svg',
      'EXPORT-CHECKLIST.md',
    ]);

    const poki = generateMultiTargetScaffold({
      target: 'poki',
      gameId: 'neon-drift',
      title: 'Neon Drift',
    });
    expect(poki.tier).toBe('pro_studio');
    expect(poki.files.some((f) => f.path === 'juicekit-poki-bridge.js')).toBe(true);
    expect(poki.headInjections[0]).toContain('poki-sdk.js');

    const crazy = generateMultiTargetScaffold({
      target: 'crazygames',
      gameId: 'neon-drift',
      title: 'Neon Drift',
    });
    expect(crazy.tier).toBe('pro_studio');
    expect(crazy.files.some((f) => f.path === 'juicekit-crazygames-bridge.js')).toBe(true);
    expect(crazy.headInjections[0]).toContain('crazygames-sdk-v3.js');

    const twa = generateMultiTargetScaffold({
      target: 'android-twa',
      gameId: 'neon-drift',
      title: 'Neon Drift',
      host: 'play.gamepad.win',
      packageId: 'win.gamepad.neondrift',
    });
    expect(twa.tier).toBe('pro_studio');
    expect(twa.files.map((f) => f.path)).toContain('twa-manifest.json');
    expect(twa.files.map((f) => f.path)).toContain('capacitor.config.json');
    expect(twa.files.map((f) => f.path)).toContain('.well-known/assetlinks.json');

    const gp = generateMultiTargetScaffold({
      target: 'gamepad-win',
      gameId: 'neon-drift',
      title: 'Neon Drift',
    });
    expect(gp.tier).toBe('pro_studio');
    const manifestFile = gp.files.find((f) => f.path === 'gamepad-manifest.json');
    expect(manifestFile).toBeDefined();
    const manifest = JSON.parse(manifestFile!.content);
    expect(manifest.feedReady).toBe(true);
    expect(manifest.feedContractVersion).toBe('1.0');
    expect(manifest.supportsFeedEngaged).toBe(true);
  });

  it('injects head and body snippets idempotently into HTML', () => {
    const scaffold = generateMultiTargetScaffold({
      target: 'pwa',
      gameId: 'test-game',
      title: 'Test Game',
    });
    const rawHtml =
      '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, viewport-fit=cover" /></head><body><canvas></canvas></body></html>';
    const once = injectExportScaffoldIntoHtml(rawHtml, scaffold);
    const twice = injectExportScaffoldIntoHtml(once, scaffold);

    expect(once).toContain('<!-- juicekit-export:pwa:head -->');
    expect(once).toContain('<!-- juicekit-export:pwa:body -->');
    expect(once).toContain('manifest.webmanifest');
    expect(once).toContain('serviceWorker.register');
    expect(twice).toBe(once);
  });

  it('validates target-specific pre-flight rules accurately', () => {
    const badPwa = runExportPreflightChecks(
      { target: 'pwa', gameId: 'g', title: 'G' },
      '<html><head></head><body></body></html>',
      { totalBytes: 2048, fileCount: 1 }
    );
    expect(badPwa.passed).toBe(false);
    expect(badPwa.checks.find((c) => c.id === 'viewport-cover')?.passed).toBe(false);

    const badTwa = runExportPreflightChecks(
      {
        target: 'android-twa',
        gameId: 'g',
        title: 'G',
        packageId: 'invalid',
        host: 'http://insecure.example.com',
      },
      '<meta name="viewport" content="viewport-fit=cover" />',
      { totalBytes: 2048, fileCount: 2 }
    );
    expect(badTwa.passed).toBe(false);
    expect(badTwa.checks.find((c) => c.id === 'android-package-id')?.passed).toBe(false);
    expect(badTwa.checks.find((c) => c.id === 'android-https-host')?.passed).toBe(false);

    const warnPoki = runExportPreflightChecks(
      { target: 'poki', gameId: 'g', title: 'G' },
      '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" /> http://cdn.bad/a.png',
      { totalBytes: 18 * 1024 * 1024, fileCount: 5 }
    );
    expect(warnPoki.passed).toBe(false);
    expect(warnPoki.checks.find((c) => c.id === 'no-google-fonts-cdn')?.passed).toBe(false);
    expect(warnPoki.checks.find((c) => c.id === 'portal-bundle-budget')?.passed).toBe(false);
    expect(warnPoki.checks.find((c) => c.id === 'no-insecure-http')?.passed).toBe(false);

    const okGp = runExportPreflightChecks(
      { target: 'gamepad-win', gameId: 'g', title: 'G' },
      'const contract = { feedContractVersion: "1.0" };',
      { totalBytes: 4096, fileCount: 3 }
    );
    expect(okGp.passed).toBe(true);
    expect(okGp.checks.find((c) => c.id === 'gamepad-feed-contract')?.passed).toBe(true);
  });
});
