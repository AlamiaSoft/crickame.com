/**
 * GAMEPAD.win Rebrand Verification Test Suite
 * Automated Playwright DOM, asset, and metadata verification across all screens.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../apps/web/node_modules/playwright'));

const DIST_DIR = path.resolve(__dirname, '../../apps/web/dist');
const PORT = 4174;
const API_PORT = 8787;

// Simple static server for apps/web/dist
function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml'
  };

  const server = http.createServer((req, res) => {
    let filePath = path.join(DIST_DIR, req.url.split('?')[0]);
    if (filePath.endsWith(path.sep) || req.url === '/') {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = mimeTypes[ext] || 'application/octet-stream';

      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
    });
  });

  return new Promise((resolve) => {
    server.listen(PORT, () => {
      console.log(`[Rebrand Verification] Web server listening at http://127.0.0.1:${PORT}`);
      resolve(server);
    });
  });
}

// Mock API server for /api/games on port 8787
function startApiServer() {
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.url.startsWith('/api/games')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        games: [
          { id: 'game_gridlock', slug: 'gridlock', name: 'GridLock', description: 'Connect checkpoints in numerical order.', estimatedMinutes: 3 },
          { id: 'game_minefield', slug: 'minefield', name: 'Minefield', description: 'Clear the board without triggering hidden mines.', estimatedMinutes: 4 },
          { id: 'game_codebreak', slug: 'codebreak', name: 'CodeBreak', description: 'Deduce the secret four-symbol sequence.', estimatedMinutes: 3 },
          { id: 'game_crickiq', slug: 'crickiq', name: 'CrickIQ: Daily Wicket', description: 'The premier cricket knowledge puzzle.', estimatedMinutes: 2 }
        ]
      }));
      return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
  });

  return new Promise((resolve) => {
    server.listen(API_PORT, () => {
      console.log(`[Rebrand Verification] Mock API server listening at http://127.0.0.1:${API_PORT}`);
      resolve(server);
    });
  });
}

async function runTests() {
  const staticServer = await startStaticServer();
  const apiServer = await startApiServer();
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }
  });
  const page = await context.newPage();

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  const BASE = `http://127.0.0.1:${PORT}`;

  try {
    console.log('\n--- 1. Brand Assets & Manifest Verification ---');
    const favRes = await fetch(`${BASE}/favicon.ico`);
    assert(favRes.status === 200, 'Favicon /favicon.ico is reachable (200 OK)');

    const logoRes = await fetch(`${BASE}/assets/gamepad-logo.webp`);
    assert(logoRes.status === 200, 'Master logo /assets/gamepad-logo.webp is reachable (200 OK)');

    const icon192Res = await fetch(`${BASE}/assets/gamepad-icon-192.png`);
    assert(icon192Res.status === 200, 'PWA icon /assets/gamepad-icon-192.png is reachable (200 OK)');

    const icon512Res = await fetch(`${BASE}/assets/gamepad-icon-512.png`);
    assert(icon512Res.status === 200, 'PWA icon /assets/gamepad-icon-512.png is reachable (200 OK)');

    const ogRes = await fetch(`${BASE}/assets/gamepad-og-1200x630.png`);
    assert(ogRes.status === 200, 'OpenGraph card /assets/gamepad-og-1200x630.png is reachable (200 OK)');

    const manifestRes = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifestRes.status === 200, 'Manifest /manifest.webmanifest is reachable (200 OK)');
    const manifest = await manifestRes.json();
    assert(manifest.name === 'GAMEPAD.win: Daily Games & Quick Play', 'Manifest name is "GAMEPAD.win: Daily Games & Quick Play"');
    assert(manifest.short_name === 'GAMEPAD.win', 'Manifest short_name is "GAMEPAD.win"');
    assert(manifest.theme_color === '#01072a', 'Manifest theme_color is "#01072a"');
    assert(manifest.background_color === '#01072a', 'Manifest background_color is "#01072a"');

    console.log('\n--- 2. Home Screen Metadata & Header ---');
    await page.goto(`${BASE}/`);
    const homeTitle = await page.title();
    assert(homeTitle.includes('GAMEPAD.win'), `Home title contains GAMEPAD.win: "${homeTitle}"`);

    const ogSiteName = await page.locator('meta[property="og:site_name"]').getAttribute('content');
    assert(ogSiteName === 'GAMEPAD.win', `OG site_name is GAMEPAD.win: "${ogSiteName}"`);

    const headerLogo = page.locator('header img[src*="gamepad-logo.webp"]').first();
    assert((await headerLogo.count()) > 0, 'Header contains gamepad-logo.webp');

    // Test Navigation Drawer
    console.log('\n--- 3. Navigation Drawer ---');
    const drawerTrigger = page.locator('#menu-drawer-btn');
    assert((await drawerTrigger.count()) > 0, 'Found #menu-drawer-btn');
    await drawerTrigger.click();
    await page.waitForTimeout(400);
    const drawerLogo = page.locator('#nav-drawer img[src*="gamepad-logo.webp"]');
    assert((await drawerLogo.count()) > 0, 'Drawer header displays GAMEPAD.win master logo');
    const drawerText = await page.locator('#nav-drawer').innerText();
    assert(drawerText.includes('GAMEPAD.win v1.6'), 'Drawer footer displays "GAMEPAD.win v1.6"');
    assert(drawerText.toUpperCase().includes("TODAY'S WICKET (CRICKIQ)"), 'Drawer has "Today\'s Wicket (CrickIQ)" link');

    console.log('\n--- 4. Games Lobby (/games.html) ---');
    await page.goto(`${BASE}/games.html`);
    await page.waitForSelector('.game-card', { timeout: 3000 });
    const gamesTitle = await page.title();
    assert(gamesTitle.includes('GAMEPAD.win'), `Games lobby title contains GAMEPAD.win: "${gamesTitle}"`);
    const gamesHeaderLogo = page.locator('header img[src*="gamepad-logo.webp"]').first();
    assert((await gamesHeaderLogo.count()) > 0, 'Games lobby header displays gamepad-logo.webp');

    // Verify all 4 games present
    const gamesText = await page.locator('#games-grid').innerText();
    assert(gamesText.includes('GridLock'), 'Lobby contains GridLock game card');
    assert(gamesText.includes('Minefield'), 'Lobby contains Minefield game card');
    assert(gamesText.includes('CodeBreak'), 'Lobby contains CodeBreak game card');
    assert(gamesText.includes('CrickIQ'), 'Lobby contains CrickIQ game card');

    console.log('\n--- 5. Game Arenas (GridLock, Minefield, CodeBreak) ---');
    for (const game of ['gridlock', 'minefield', 'codebreak']) {
      await page.goto(`${BASE}/${game}.html`);
      const title = await page.title();
      assert(title.includes('GAMEPAD.win'), `${game} title includes GAMEPAD.win: "${title}"`);
      const logo = page.locator('header img[src*="gamepad-logo.webp"]').first();
      assert((await logo.count()) > 0, `${game} header displays gamepad-logo.webp`);
    }

    console.log('\n--- 6. CrickIQ Play Arena (/play.html) ---');
    await page.goto(`${BASE}/play.html`);
    const playTitle = await page.title();
    assert(playTitle.includes('GAMEPAD.win'), `Play screen title includes GAMEPAD.win: "${playTitle}"`);
    const playLogo = page.locator('header img[src*="gamepad-logo.webp"]').first();
    assert((await playLogo.count()) > 0, 'Play screen header displays gamepad-logo.webp');

    console.log('\n--- 7. Ranks Screen (/ranks.html) ---');
    await page.goto(`${BASE}/ranks.html`);
    const ranksTitle = await page.title();
    assert(ranksTitle.includes('GAMEPAD.win'), `Ranks title includes GAMEPAD.win: "${ranksTitle}"`);
    const ranksLogo = page.locator('header img[src*="gamepad-logo.webp"]').first();
    assert((await ranksLogo.count()) > 0, 'Ranks screen header displays gamepad-logo.webp');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await browser.close();
    staticServer.close();
    apiServer.close();
  }

  console.log(`\n========================================`);
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
