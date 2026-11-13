/**
 * GAMEPAD.win Platform Hub & Navigation Verification Test Suite
 * Automated Playwright DOM, asset, navigation, and metadata verification across all screens.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../apps/web/node_modules/playwright'));

const DIST_DIR = path.resolve(__dirname, '../../apps/web/dist');
const PORT = 4175;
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
      console.log(`[Platform Verification] Web server listening at http://127.0.0.1:${PORT}`);
      resolve(server);
    });
  });
}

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
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`[Platform Verification] Live API already active on port ${API_PORT}, using it.`);
        resolve({ close: (cb) => { if (cb) cb(); } });
      } else {
        console.error('API server error:', err);
        resolve({ close: () => {} });
      }
    });
    server.listen(API_PORT, () => {
      console.log(`[Platform Verification] Mock API server listening at http://127.0.0.1:${API_PORT}`);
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

    const manifestRes = await fetch(`${BASE}/manifest.webmanifest`);
    assert(manifestRes.status === 200, 'Manifest /manifest.webmanifest is reachable (200 OK)');
    const manifest = await manifestRes.json();
    assert(manifest.name === 'GAMEPAD.win: Daily Games & Quick Play', 'Manifest name is "GAMEPAD.win: Daily Games & Quick Play"');
    assert(manifest.short_name === 'GAMEPAD.win', 'Manifest short_name is "GAMEPAD.win"');

    console.log('\n--- 2. Home Screen Platform Daily Hub (Multi-Game) ---');
    await page.goto(`${BASE}/`);
    const homeTitle = await page.title();
    assert(homeTitle.includes('GAMEPAD.win'), `Home title contains GAMEPAD.win: "${homeTitle}"`);

    // Verify Master Logo Hero Presence
    const heroLogo = page.locator('main img[src*="gamepad-logo.webp"]').first();
    assert((await heroLogo.count()) > 0, 'Home hero banner displays master gamepad-logo.webp');

    // Verify Daily Challenge Progress Pill & Countdown
    const progressPill = page.locator('#home-daily-progress-pill');
    assert((await progressPill.count()) > 0, 'Found #home-daily-progress-pill (Daily progress indicator)');

    const countdown = page.locator('#daily-countdown');
    assert((await countdown.count()) > 0, 'Found #daily-countdown (Universal 00:00 UTC countdown)');

    // Verify All 4 Daily Game Cards in Home Hub
    const hubText = await page.locator('main').innerText();
    assert(hubText.includes('CrickIQ'), 'Hub displays CrickIQ flagship card');
    assert(hubText.includes('GridLock'), 'Hub displays GridLock card');
    assert(hubText.includes('Minefield'), 'Hub displays Minefield card');
    assert(hubText.includes('CodeBreak'), 'Hub displays CodeBreak card');

    // Verify 5-Tab Navigation on Home
    const homeNavCount = await page.locator('nav a').count();
    assert(homeNavCount === 5, `Home bottom nav has 5 tabs (found ${homeNavCount})`);
    const homeNavText = (await page.locator('nav').innerText()).toUpperCase();
    assert(
      homeNavText.includes('HOME') &&
      homeNavText.includes('GAMES') &&
      homeNavText.includes('RANKS') &&
      homeNavText.includes('DUELS') &&
      homeNavText.includes('STATS'),
      'Home bottom nav contains all 5 tabs: Home, Games, Ranks, Duels, Stats'
    );

    // Verify Drawer Toggle & Menu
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

    // Close drawer
    const closeDrawerBtn = page.locator('#close-drawer-x-btn');
    if (await closeDrawerBtn.count() > 0) {
      await closeDrawerBtn.click();
      await page.waitForTimeout(300);
    }

    console.log('\n--- 4. Games Lobby (/games.html) & 5-Tab Nav ---');
    await page.goto(`${BASE}/games.html`);
    const gamesTitle = await page.title();
    assert(gamesTitle.includes('GAMEPAD.win'), `Games lobby title contains GAMEPAD.win: "${gamesTitle}"`);
    const gamesNavCount = await page.locator('nav a').count();
    assert(gamesNavCount === 5, `Games lobby bottom nav has 5 tabs (found ${gamesNavCount})`);

    console.log('\n--- 5. Sub-Page Headers: No Hardcoded "CRICKIQ" Text in Top Headers ---');
    const pagesToCheck = [
      { url: '/play.html', name: 'Play Screen' },
      { url: '/ranks.html', name: 'Ranks Screen' },
      { url: '/duels.html', name: 'Duels Screen' },
      { url: '/stats.html', name: 'Stats Screen' },
      { url: '/results.html', name: 'Results Screen' }
    ];

    for (const p of pagesToCheck) {
      await page.goto(`${BASE}${p.url}`);
      const headerEl = page.locator('header').first();
      assert((await headerEl.count()) > 0, `${p.name} has <header>`);

      // Header logo exists
      const headerLogoImg = page.locator('header img[src*="gamepad-logo.webp"]');
      assert((await headerLogoImg.count()) > 0, `${p.name} header displays gamepad-logo.webp`);

      // Header does not have visible "CRICKIQ" text next to the logo
      const headerVisibleText = await headerEl.innerText();
      const hasVisibleCrickiqInHeader = headerVisibleText.includes('CRICKIQ');
      assert(!hasVisibleCrickiqInHeader, `${p.name} header has no legacy visible "CRICKIQ" text (clean logo only)`);

      // 5-Tab bottom nav exists
      const navLinks = await page.locator('nav a').count();
      assert(navLinks === 5, `${p.name} has 5-tab bottom navigation`);
    }


    console.log('\n--- 7. How to Play Dedicated Page (/how-to-play.html) ---');
    await page.goto(`${BASE}/how-to-play.html`);
    const htpTitle = await page.title();
    assert(htpTitle.includes('How to Play') && htpTitle.includes('GAMEPAD.win'), `How to Play title: "${htpTitle}"`);
    const htpLogo = page.locator('header img[src*="gamepad-logo.webp"]').first();
    assert((await htpLogo.count()) > 0, 'How to Play header displays master gamepad-logo.webp');
    const htpText = await page.locator('main').innerText();
    assert(htpText.includes('CrickIQ') && htpText.includes('GridLock') && htpText.includes('Minefield') && htpText.includes('CodeBreak'), 'How to Play covers all 4 games');
    const htpNavCount = await page.locator('nav a').count();
    assert(htpNavCount === 5, 'How to Play has 5-tab bottom navigation');

    console.log('\n--- 8. Brand Accent Color Verification (No Lime rgb(195 244 0)) ---');
    await page.goto(`${BASE}/play.html`);
    const submitBtn = page.locator('button.bg-primary-container').first();
    if (await submitBtn.count() > 0) {
      const bgColor = await submitBtn.evaluate(el => window.getComputedStyle(el).backgroundColor);
      assert(bgColor.includes('255, 194, 28') || bgColor.includes('255,194,28'), `bg-primary-container is redesigned brand gold rgb(255, 194, 28): "${bgColor}"`);
      assert(!bgColor.includes('195, 244, 0') && !bgColor.includes('195,244,0'), 'bg-primary-container does NOT contain old neon lime rgb(195, 244, 0)');
    }

    console.log('\n--- 9. How to Play Rules Modal in Drawer Menu ---');
    const menuBtn = page.locator('#menu-drawer-btn').first();
    await menuBtn.click();
    await page.waitForTimeout(300);
    // Trigger rules modal via JS
    await page.evaluate(() => {
      const modal = document.getElementById('crickiq-rules-modal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    });
    await page.waitForTimeout(200);
    const modalContent = page.locator('#crickiq-rules-modal > div').first();
    assert((await modalContent.count()) > 0, 'Rules modal container exists');
    const modalText = await page.locator('#crickiq-rules-modal').innerText();
    assert(modalText.toUpperCase().includes('CRICKIQ') && modalText.toUpperCase().includes('GRIDLOCK') && modalText.toUpperCase().includes('MINEFIELD') && modalText.toUpperCase().includes('CODEBREAK'), 'Rules modal layout is intact and covers all 4 games');

    // Close rules modal
    const gotItBtn = page.locator('#got-it-rules-btn');
    if (await gotItBtn.count() > 0) {
      await gotItBtn.click();
      await page.waitForTimeout(200);
      const isHidden = await page.locator('#crickiq-rules-modal').evaluate(el => el.classList.contains('hidden'));
      assert(isHidden, 'Rules modal closes cleanly on Got It click');
    }

    console.log('\n--- 6. Game Arenas (GridLock, Minefield, CodeBreak) Clean Headers ---');
    for (const game of ['gridlock', 'minefield', 'codebreak']) {
      await page.goto(`${BASE}/${game}.html`);
      const title = await page.title();
      assert(title.includes('GAMEPAD.win'), `${game} title includes GAMEPAD.win: "${title}"`);
      const logo = page.locator('header img[src*="gamepad-logo.webp"]').first();
      assert((await logo.count()) > 0, `${game} header displays gamepad-logo.webp`);
    }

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
