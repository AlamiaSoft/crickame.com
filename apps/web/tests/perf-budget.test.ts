import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const WEB_ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(WEB_ROOT, 'public', 'assets');
const MAX_IMAGE_BYTES = 150 * 1024; // 150 KB ceiling per image asset

function collectImageFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectImageFiles(full));
    } else if (/\.(png|jpe?g|webp)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Mobile Performance & PWA Budget Guardrails (T3.1)', () => {
  it('keeps every public image asset under 150 KB', () => {
    const images = collectImageFiles(ASSETS_DIR);
    expect(images.length).toBeGreaterThan(0);

    const oversized: string[] = [];
    for (const imgPath of images) {
      const bytes = fs.statSync(imgPath).size;
      if (bytes > MAX_IMAGE_BYTES) {
        oversized.push(`${path.relative(ASSETS_DIR, imgPath)} (${Math.round(bytes / 1024)} KB)`);
      }
    }
    expect(oversized).toEqual([]);
  });

  it('does not use a wildcard Workbox globPatterns that precaches every page and asset', () => {
    const viteConfig = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf8');
    expect(viteConfig).not.toContain('**/*.{js,css,html,ico,png,svg,jpg,jpeg,json}');
    expect(viteConfig).toContain('gamepad-runtime-code-cache');
    expect(viteConfig).toContain('gamepad-runtime-images-cache');
  });

  it('keeps Workbox precache manifest lean when dist/sw.js is present', () => {
    const swPath = path.join(WEB_ROOT, 'dist', 'sw.js');
    if (!fs.existsSync(swPath)) return;
    const swContent = fs.readFileSync(swPath, 'utf8');
    const urlMatches = swContent.match(/url:"[^"]+"/g) || [];
    expect(urlMatches.length).toBeLessThanOrEqual(25);
  });

  it('lazy-loads all 11 arcade engines via engineMount.ts and Studio modals instead of eager bundling (T3.2 / T4.3 / ADR-009)', () => {
    const appPath = path.join(WEB_ROOT, 'src', 'arcade-suite', 'App.tsx');
    const mountPath = path.join(WEB_ROOT, 'src', 'arcade-suite', 'game', 'engineMount.ts');
    const appSource = fs.readFileSync(appPath, 'utf8');
    const mountSource = fs.readFileSync(mountPath, 'utf8');

    // Orchestrator stays lean and free of eager engine value imports
    expect(fs.statSync(appPath).size).toBeLessThan(60 * 1024);
    expect(appSource).not.toMatch(/^import\s+\{[^}]*\}\s+from\s+'\.\/game\/(?:engine|.*Engine)'/m);
    expect(appSource).toMatch(/lazy\(\s*\(\)\s*=>\s*import\('\.\/components\/GolfMakerModal'\)/);
    expect(appSource).toMatch(/lazy\(\s*\(\)\s*=>\s*import\('\.\/components\/SpatialUgcModal'\)/);
    expect(appSource).toMatch(/lazy\(\s*\(\)\s*=>\s*import\('\.\/components\/RulesUgcModal'\)/);

    // Host adapter dynamically imports engine bundles on demand
    expect(mountSource).not.toMatch(/^import\s+\{[^}]*\}\s+from\s+'\.\/(?:engine|.*Engine)'/m);
    expect(mountSource).toContain("await import('./classicLudoEngine')");
    expect(mountSource).toContain("await import('./carromEngine')");
    expect(mountSource).toContain("await import('./golfEngine')");
  });

  it('retires legacy untyped public/session-store.js and orphaned HTML entry pages (T4.2)', () => {
    expect(fs.existsSync(path.join(WEB_ROOT, 'public', 'session-store.js'))).toBe(false);
    expect(fs.existsSync(path.join(WEB_ROOT, 'src', 'services', 'session-store.ts'))).toBe(true);
    expect(fs.existsSync(path.join(WEB_ROOT, 'games.html'))).toBe(false);
    expect(fs.existsSync(path.join(WEB_ROOT, 'card-table.html'))).toBe(false);
  });
});
