#!/usr/bin/env node
/**
 * Main App Android WebView Regression QA (Capacitor Simulation)
 *
 * Serves dist-android/main-app/www strictly WITHOUT SPA fallback (matching Capacitor
 * WebViewLocalServer), injects window.__JUICEKIT_ANDROID__, and verifies:
 *   1. Zero horizontal overflow at 390x844 and 360x800
 *   2. Zero right-edge clipped buttons/links inside top <header>
 *   3. Bottom nav links (Feed, Categories, Studio, Ranks) resolve to real .html files
 *   4. Tapping Play Now mounts a .html iframe (zero recursive #feed-root inside iframe)
 *   5. Strictly 1 visible <header> bar while engaged
 *   6. Zero visible browser-only fullscreen buttons
 *   7. Android hardware Back (window.__JUICEKIT_SHELL__.handleBack()) exits back to Feed
 */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a || !a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq >= 0) out[a.slice(2, eq)] = a.slice(eq + 1);
    else {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[a.slice(2)] = next;
        i += 1;
      } else {
        out[a.slice(2)] = 'true';
      }
    }
  }
  return out;
}

async function loadPlaywright(playwrightDir) {
  if (playwrightDir) {
    const mjs = resolve(playwrightDir, 'node_modules', 'playwright', 'index.mjs');
    if (existsSync(mjs)) return import(pathToFileURL(mjs).href);
    const cjs = resolve(playwrightDir, 'node_modules', 'playwright', 'index.js');
    if (existsSync(cjs)) {
      const mod = await import(pathToFileURL(cjs).href);
      return mod.default ?? mod;
    }
  }
  const mod = await import('playwright');
  return mod.default ?? mod;
}

function startStrictStaticServer(rootDir) {
  return new Promise((res) => {
    const server = createServer((req, reqRes) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0] || '/');
      let filePath = join(rootDir, urlPath === '/' ? 'index.html' : urlPath);
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      }
      if (!existsSync(filePath)) {
        // Strict 404 — matches Capacitor WebViewLocalServer (no silent SPA fallback!)
        reqRes.statusCode = 404;
        reqRes.setHeader('Content-Type', 'text/plain; charset=utf-8');
        reqRes.end(`404 Not Found: ${urlPath}`);
        return;
      }
      reqRes.setHeader('Content-Type', MIME[extname(filePath).toLowerCase()] || 'application/octet-stream');
      reqRes.end(readFileSync(filePath));
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      res({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const wwwDir = resolve(args.dir || 'dist-android/main-app/www');
  const screenshotsDir = args.screenshots ? resolve(args.screenshots) : null;
  const outPath = args.out ? resolve(args.out) : null;
  const errors = [];
  const consoleErrors = [];
  const pageErrors = [];
  const local404s = [];

  if (!existsSync(join(wwwDir, 'index.html'))) {
    throw new Error(`Missing index.html in ${wwwDir}`);
  }
  if (screenshotsDir) mkdirSync(screenshotsDir, { recursive: true });

  const pw = await loadPlaywright(args['playwright-dir'] || '');
  const { server, url } = await startStrictStaticServer(wwwDir);
  const browser = await pw.chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const checks = {};

  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => {
      window.__JUICEKIT_ANDROID__ = { simulated: true, isNative: true, platform: 'android' };
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('ERR_FAILED') && !text.includes('status of 404')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('response', (res) => {
      if (res.status() === 404 && res.url().startsWith(url)) {
        local404s.push(res.url());
      }
    });

    // Block external API/CDN calls for deterministic offline-capable verification
    await page.route('**/*', (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith(url) || reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
        return route.continue();
      }
      if (reqUrl.includes('api.gamepad.win')) {
        return route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ offline: true }),
        });
      }
      return route.abort();
    });

    await page.goto(`${url}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('button:has-text("Play Now")', { timeout: 12000 });
    await page.waitForTimeout(500);

    // 1. Check narrow portrait headers at 390x844 and 360x800
    for (const vp of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(200);
      const layout = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
        const header = document.querySelector('header');
        const clipped = [];
        if (header) {
          const vw = window.innerWidth;
          for (const el of header.querySelectorAll('a, button')) {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.right > vw + 1) {
              clipped.push({
                label: el.getAttribute('aria-label') || el.textContent?.trim() || '',
                right: Math.round(r.right),
                vw,
              });
            }
          }
        }
        return {
          overflow,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          clipped,
        };
      });
      if (layout.overflow) {
        errors.push(`Horizontal overflow at ${vp.width}x${vp.height}: ${layout.scrollWidth} > ${layout.clientWidth}`);
      }
      if (layout.clipped.length > 0) {
        errors.push(`Header clipped at ${vp.width}x${vp.height}: ${JSON.stringify(layout.clipped)}`);
      }
      checks[`headerNoClip_${vp.width}x${vp.height}`] = !layout.overflow && layout.clipped.length === 0;
    }

    await page.setViewportSize({ width: 390, height: 844 });
    if (screenshotsDir) {
      await page.screenshot({ path: join(screenshotsDir, 'gamepad-main-app-pro-browse.png') });
    }

    // 2. Verify bottom nav links point to real .html files inside wwwDir
    const navHrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('nav[aria-label="Mobile navigation"] a')).map((a) => ({
        label: a.textContent?.trim() || '',
        href: a.getAttribute('href') || '',
      }))
    );
    const badNavLinks = [];
    for (const item of navHrefs) {
      const pathOnly = item.href.split('?')[0].split('#')[0].replace(/^\/+/, '');
      if (!pathOnly.endsWith('.html') || !existsSync(join(wwwDir, pathOnly))) {
        badNavLinks.push(item);
      }
    }
    checks.bottomNavHtmlResolved = navHrefs.length >= 4 && badNavLinks.length === 0;
    if (!checks.bottomNavHtmlResolved) {
      errors.push(`Invalid mobile bottom nav href(s): ${JSON.stringify({ navHrefs, badNavLinks })}`);
    }

    // 3. Tap Play Now & verify zero recursive #feed-root nesting + 1 header + no fullscreen button
    await page.locator('button:has-text("Play Now")').first().click();
    await page.waitForSelector('iframe', { timeout: 10000 });
    await page.waitForTimeout(1200);

    const playCheck = await page.evaluate(() => {
      const iframe = document.querySelector('iframe');
      const src = iframe?.getAttribute('src') || '';
      let nestedFeedRoot = false;
      try {
        nestedFeedRoot = Boolean(iframe?.contentDocument?.getElementById('feed-root'));
      } catch {
        // Cross-origin iframe cannot be nested local feed
        nestedFeedRoot = false;
      }
      const visibleHeaders = Array.from(document.querySelectorAll('header')).filter((h) => {
        const st = getComputedStyle(h);
        const r = h.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.height > 0;
      }).length;
      const visibleFullscreenBtns = Array.from(
        document.querySelectorAll('button[aria-label*="fullscreen" i]')
      ).filter((b) => {
        const st = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0;
      }).length;
      return { src, nestedFeedRoot, visibleHeaders, visibleFullscreenBtns };
    });

    const srcPathOnly = playCheck.src.split('?')[0].split('#')[0];
    checks.iframeUsesHtmlRoute = srcPathOnly.endsWith('.html');
    checks.zeroNestedFeedRoot = !playCheck.nestedFeedRoot;
    checks.singleHeaderWhilePlaying = playCheck.visibleHeaders === 1;
    checks.noBrowserFullscreenBtn = playCheck.visibleFullscreenBtns === 0;

    if (!checks.iframeUsesHtmlRoute) {
      errors.push(`Game iframe did not resolve to .html route: "${playCheck.src}"`);
    }
    if (!checks.zeroNestedFeedRoot) {
      errors.push(`Recursive #feed-root detected inside game iframe (${playCheck.src})`);
    }
    if (!checks.singleHeaderWhilePlaying) {
      errors.push(`Expected 1 visible header while playing, got ${playCheck.visibleHeaders}`);
    }
    if (!checks.noBrowserFullscreenBtn) {
      errors.push(`Expected 0 browser fullscreen buttons in native mode, got ${playCheck.visibleFullscreenBtns}`);
    }

    if (screenshotsDir) {
      await page.screenshot({ path: join(screenshotsDir, 'gamepad-main-app-pro-playing.png') });
    }

    // 4. Verify Android hardware Back exits engaged game back to Feed
    const backHandled = await page.evaluate(() => {
      return Boolean(window.__JUICEKIT_SHELL__?.handleBack?.());
    });
    await page.waitForTimeout(300);
    const browseRestored = await page.locator('button:has-text("Play Now")').first().isVisible().catch(() => false);
    checks.hardwareBackExitsToFeed = backHandled && browseRestored;
    if (!checks.hardwareBackExitsToFeed) {
      errors.push(`Hardware back check failed (backHandled=${backHandled}, browseRestored=${browseRestored})`);
    }

    if (local404s.length > 0) {
      errors.push(`Local 404s detected: ${local404s.join(' | ')}`);
    }
    if (pageErrors.length > 0) {
      errors.push(`Page errors detected: ${pageErrors.join(' | ')}`);
    }

    const report = {
      generatedAt: new Date().toISOString(),
      passed: errors.length === 0,
      checks,
      playCheck,
      navHrefs,
      local404s,
      consoleErrors,
      pageErrors,
      errors,
    };
    if (outPath) {
      writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
    }
    console.log(
      `Main App Android QA: passed=${report.passed}, checks=${Object.values(checks).filter(Boolean).length}/${Object.keys(checks).length}`
    );
    if (!report.passed) {
      for (const e of errors) console.error(`  FAIL: ${e}`);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(`[verify-android-main-app] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
