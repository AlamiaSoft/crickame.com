/**
 * CrickIQ Analytics, SEO & Owner Intelligence Quality Gate
 * 
 * Comprehensive automated assertions:
 * 1. Technical SEO: robots.txt rules, sitemap.xml validity, canonical URLs, OG/Twitter tags, Schema.org JSON-LD
 * 2. Trivia Hub: Semantic headings, FAQPage & Quiz schemas, mobile navigation
 * 3. First-Party Analytics: POST /api/analytics/events single and batch ingestion into D1
 * 4. Admin Auth: Login via amr.shah@gmail.com + admin secret
 * 5. Owner Dashboard: Real-time KPIs, conversion funnel, platform breakdown, and external launch links
 * 6. Zero Screenshots Invariant: All verification performed programmatically.
 */

import { chromium } from '../../apps/web/node_modules/playwright/index.mjs';

const WEB_BASE = process.env.WEB_BASE || 'http://127.0.0.1:3000';
const ADMIN_BASE = process.env.ADMIN_BASE || 'http://127.0.0.1:3001';
const API_BASE = process.env.API_BASE || 'http://127.0.0.1:8787';
const ADMIN_KEY = process.env.ADMIN_KEY || 'crickiq-admin-secret-2026';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'amr.shah@gmail.com';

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

async function runQualityGate() {
  console.log(`🏏 [CrickIQ Quality Gate] Starting Analytics, SEO & Owner Intelligence Verification...`);
  console.log(`Target Web: ${WEB_BASE} | Admin: ${ADMIN_BASE} | API: ${API_BASE}\n`);

  // -----------------------------------------------------------------
  // 1. Technical SEO: robots.txt & sitemap.xml
  // -----------------------------------------------------------------
  console.log(`--- 1. Technical SEO: Robots.txt & Sitemap.xml ---`);
  try {
    const robotsRes = await fetch(`${WEB_BASE}/robots.txt`);
    assert(robotsRes.status === 200, 'GET /robots.txt returns 200 OK');
    const robotsTxt = await robotsRes.text();
    assert(robotsTxt.includes('User-agent: *'), 'robots.txt specifies wildcard user agent');
    assert(robotsTxt.includes('Disallow: /api/admin/'), 'robots.txt disallows /api/admin/ private paths');
    assert(robotsTxt.includes('Disallow: /admin'), 'robots.txt disallows admin paths');
    assert(robotsTxt.includes('Sitemap: https://crickame.com/sitemap.xml'), 'robots.txt references canonical XML sitemap');

    const sitemapRes = await fetch(`${WEB_BASE}/sitemap.xml`);
    assert(sitemapRes.status === 200, 'GET /sitemap.xml returns 200 OK');
    const sitemapXml = await sitemapRes.text();
    assert(sitemapXml.includes('<urlset'), 'sitemap.xml contains valid <urlset> root element');
    assert(sitemapXml.includes('https://crickame.com/'), 'sitemap.xml indexes root URL');
    assert(sitemapXml.includes('https://crickame.com/play.html'), 'sitemap.xml indexes play page');
    assert(sitemapXml.includes('https://crickame.com/trivia.html'), 'sitemap.xml indexes trivia hub');
    assert(sitemapXml.includes('https://crickame.com/ranks.html'), 'sitemap.xml indexes rankings');
    assert(sitemapXml.includes('https://crickame.com/duels.html'), 'sitemap.xml indexes duels');
    assert(sitemapXml.includes('https://crickame.com/stats.html'), 'sitemap.xml indexes stats');
  } catch (err) {
    assert(false, `Robots/Sitemap fetch failed: ${err.message}`);
  }

  // -----------------------------------------------------------------
  // 2. SEO Head Metadata Across All 7 Frontend Templates
  // -----------------------------------------------------------------
  console.log(`\n--- 2. SEO Metadata & Schema.org JSON-LD Audit ---`);
  const pagesToAudit = [
    { path: '/', expectedCanonical: 'https://crickame.com/' },
    { path: '/play.html', expectedCanonical: 'https://crickame.com/play.html' },
    { path: '/trivia.html', expectedCanonical: 'https://crickame.com/trivia.html' },
    { path: '/results.html', expectedCanonical: 'https://crickame.com/results.html' },
    { path: '/ranks.html', expectedCanonical: 'https://crickame.com/ranks.html' },
    { path: '/duels.html', expectedCanonical: 'https://crickame.com/duels.html' },
    { path: '/stats.html', expectedCanonical: 'https://crickame.com/stats.html' }
  ];

  for (const page of pagesToAudit) {
    try {
      const res = await fetch(`${WEB_BASE}${page.path}`);
      assert(res.status === 200, `Page ${page.path} returns 200 OK`);
      const html = await res.text();

      // Title & Description
      assert(/<title>.+?<\/title>/i.test(html), `Page ${page.path} has non-empty <title> tag`);
      assert(/<meta name="description" content=".+?"/i.test(html), `Page ${page.path} has meta description`);

      // Canonical link
      assert(html.includes(`rel="canonical" href="${page.expectedCanonical}"`), `Page ${page.path} specifies exact canonical URL`);

      // Open Graph & Twitter
      assert(html.includes('property="og:title"'), `Page ${page.path} contains og:title`);
      assert(html.includes('property="og:image"'), `Page ${page.path} contains og:image`);
      assert(html.includes('name="twitter:card"'), `Page ${page.path} contains twitter:card`);

      // Schema.org JSON-LD
      const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
      assert(!!jsonLdMatch, `Page ${page.path} contains JSON-LD structured data`);
      if (jsonLdMatch) {
        let parsed = null;
        try {
          parsed = JSON.parse(jsonLdMatch[1].trim());
        } catch (e) {
          assert(false, `Page ${page.path} JSON-LD parsing failed`);
        }
        assert(parsed !== null && (parsed['@context'] || (parsed['@graph'] && parsed['@graph'].length > 0)), `Page ${page.path} has valid Schema.org structure`);
      }

      // Analytics script inclusion
      assert(html.includes('/analytics.js'), `Page ${page.path} loads /analytics.js`);
      assert(html.includes('GTM-NK32JPR9'), `Page ${page.path} loads Google Tag Manager (GTM-NK32JPR9)`);
    } catch (err) {
      assert(false, `Error auditing page ${page.path}: ${err.message}`);
    }
  }

  // -----------------------------------------------------------------
  // 3. Trivia Content Hub Structure
  // -----------------------------------------------------------------
  console.log(`\n--- 3. Trivia Content Hub Content & Schema Audit ---`);
  try {
    const triviaRes = await fetch(`${WEB_BASE}/trivia.html`);
    const triviaHtml = await triviaRes.text();
    assert(triviaHtml.includes('Master Daily Cricket Trivia'), 'Trivia hub contains designated semantic H1');
    assert(triviaHtml.includes('Test Match Legends'), 'Trivia hub includes Test Legends section');
    assert(triviaHtml.includes('World Cup Epics'), 'Trivia hub includes World Cup section');
    assert(triviaHtml.includes('How to Play CrickIQ'), 'Trivia hub includes gameplay explanation');
    assert(triviaHtml.includes('FAQPage'), 'Trivia hub JSON-LD includes FAQPage schema');
    assert(triviaHtml.includes('Quiz'), 'Trivia hub JSON-LD includes Quiz schema');
  } catch (err) {
    assert(false, `Trivia hub test failed: ${err.message}`);
  }

  // -----------------------------------------------------------------
  // 4. First-Party Analytics Ingestion & D1 Telemetry API
  // -----------------------------------------------------------------
  console.log(`\n--- 4. First-Party Analytics Ingestion (D1) ---`);
  try {
    // 1. Single event ingestion
    const singleRes = await fetch(`${API_BASE}/api/analytics/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'qa_player_e2e_test'
      },
      body: JSON.stringify({
        event_name: 'game_viewed',
        puzzle_id: 'crickiq-2026-11-12',
        payload: { referrer: 'direct', platform: 'mobile_web' }
      })
    });
    assert(singleRes.status === 200, 'POST /api/analytics/events (single) returns 200 OK');
    const singleData = await singleRes.json();
    assert(singleData.success === true && singleData.id !== undefined, 'Single event returned success with persistence ID');

    // 2. Batch event ingestion
    const batchRes = await fetch(`${API_BASE}/api/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          { event_name: 'game_started', player_id: 'qa_player_e2e_test', puzzle_id: 'crickiq-2026-11-12' },
          { event_name: 'guess_submitted', player_id: 'qa_player_e2e_test', puzzle_id: 'crickiq-2026-11-12', payload: { attempt: 1 } },
          { event_name: 'result_shared', player_id: 'qa_player_e2e_test', puzzle_id: 'crickiq-2026-11-12', payload: { channel: 'whatsapp' } },
          { event_name: 'pwa_install_prompt_accepted', player_id: 'qa_player_e2e_test' }
        ]
      })
    });
    assert(batchRes.status === 200, 'POST /api/analytics/events (batch) returns 200 OK');
    const batchData = await batchRes.json();
    assert(batchData.success === true && batchData.count === 4, 'Batch event successfully ingested 4 items into D1');

    // 3. Validation rejection for empty event_name
    const invalidRes = await fetch(`${API_BASE}/api/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player_id: 'qa_player_e2e_test' })
    });
    assert(invalidRes.status === 400, 'POST /api/analytics/events rejects empty event_name with 400');
  } catch (err) {
    assert(false, `Analytics ingestion test failed: ${err.message}`);
  }

  // -----------------------------------------------------------------
  // 5. Admin Auth Gateway & Owner Intelligence API
  // -----------------------------------------------------------------
  console.log(`\n--- 5. Admin Authentication & Intelligence API ---`);
  try {
    // 1. Unauthenticated blocked
    const unauthRes = await fetch(`${API_BASE}/api/admin/analytics`);
    assert(unauthRes.status === 401, 'Unauthenticated GET /api/admin/analytics blocked with 401');

    // 2. Login with email amr.shah@gmail.com and password
    const loginRes = await fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, key: ADMIN_KEY })
    });
    assert(loginRes.status === 200, 'POST /api/admin/auth/verify with amr.shah@gmail.com returns 200');
    const loginData = await loginRes.json();
    assert(loginData.authenticated === true && loginData.user === ADMIN_EMAIL, 'Admin session authenticated as amr.shah@gmail.com');

    // 3. Authenticated analytics query
    const analyticsRes = await fetch(`${API_BASE}/api/admin/analytics`, {
      headers: { 'Authorization': `Bearer ${ADMIN_KEY}` }
    });
    assert(analyticsRes.status === 200, 'GET /api/admin/analytics returns 200 OK');
    const aData = await analyticsRes.json();

    // Verify comprehensive DTO contract
    assert(typeof aData.kpis?.dau === 'number' && aData.kpis.dau >= 1, 'DAU metric returned as valid number');
    assert(typeof aData.kpis?.completionRate === 'number', 'Completion rate returned');
    assert(typeof aData.kpis?.avgGuesses === 'number', 'Average guesses returned');
    assert(typeof aData.funnel?.views === 'number', 'Funnel views count returned');
    assert(typeof aData.funnel?.starts === 'number', 'Funnel starts count returned');
    assert(typeof aData.funnel?.completions === 'number', 'Funnel completions count returned');
    assert(typeof aData.funnel?.shares === 'number', 'Funnel shares count returned');
    assert(aData.pwa?.installPromptsAccepted !== undefined, 'PWA prompt acceptance tracked');
    assert(aData.monetization?.status === 'Pre-Monetization / Active Development', 'Honest pre-monetization status preserved');
    assert(aData.operations?.d1Status === 'healthy', 'D1 operations status reported healthy');
  } catch (err) {
    assert(false, `Admin intelligence API test failed: ${err.message}`);
  }

  // -----------------------------------------------------------------
  // 6. Playwright Headless Browser Verification of Owner Dashboard UI
  // -----------------------------------------------------------------
  console.log(`\n--- 6. Browser Verification: Owner Dashboard (Zero Screenshots) ---`);
  let browser = null;
  try {
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--disable-quic', '--no-sandbox']
    });

    const page = await browser.newPage();
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Visit Admin Console
    await page.goto(`${ADMIN_BASE}`, { waitUntil: 'domcontentloaded' });

    // Verify Login Screen email and password fields exist
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    assert(await emailInput.count() > 0, 'Admin login displays Administrator Username / Email input');
    assert(await passwordInput.count() > 0, 'Admin login displays Access Key / Password input');

    // Fill credentials
    await emailInput.fill(ADMIN_EMAIL);
    await passwordInput.fill(ADMIN_KEY);

    // Submit form
    const submitBtn = page.locator('button[type="submit"]');
    await submitBtn.click();

    // Wait for console header to appear
    await page.waitForSelector('h1:has-text("CrickIQ Operations Console")', { timeout: 8000 });
    assert(true, 'Admin authentication transitioned successfully to Operations Console');

    // Verify Active User displays amr.shah@gmail.com
    const activeUserText = await page.textContent('body');
    assert(activeUserText.includes('amr.shah@gmail.com'), 'Operations header displays active user amr.shah@gmail.com');

    // Verify Owner Analytics tab button exists
    const analyticsTabBtn = page.locator('button:has-text("Owner Analytics")');
    assert(await analyticsTabBtn.count() > 0, 'Navigation bar contains "Owner Analytics" tab button');

    // Click Analytics tab (should already be active or click to ensure)
    await analyticsTabBtn.click();

    // Verify KPI Cards in DOM
    const dauLabel = page.locator('text=Active Players (DAU)');
    await dauLabel.waitFor({ state: 'visible', timeout: 5000 });
    assert(await dauLabel.isVisible(), 'Owner Analytics displays "Active Players (DAU)" metric');

    const completionRateLabel = page.locator('text=Completion Rate');
    assert(await completionRateLabel.isVisible(), 'Owner Analytics displays "Completion Rate" metric');

    // Verify Funnel Visualizer in DOM
    const funnelHeader = page.locator('text=Daily Engagement & Conversion Funnel');
    assert(await funnelHeader.isVisible(), 'Conversion Funnel visualizer is rendered');

    const stage1 = page.locator('text=1. Game Viewed');
    const stage2 = page.locator('text=2. Guess 1 Submitted');
    const stage3 = page.locator('text=3. Match Concluded');
    const stage4 = page.locator('text=4. Viral Share');
    assert(await stage1.isVisible() && await stage2.isVisible() && await stage3.isVisible() && await stage4.isVisible(), 'All 4 conversion funnel stages are visually represented');

    // Verify External Services Command Center Hub
    const ga4Link = page.locator('a[href="https://analytics.google.com/"]');
    const cfLink = page.locator('a[href="https://dash.cloudflare.com/"]');
    const gscLink = page.locator('a[href="https://search.google.com/search-console"]');
    assert(await ga4Link.count() > 0, 'Quick-launch link to Google Analytics 4 exists');
    assert(await cfLink.count() > 0, 'Quick-launch link to Cloudflare Dashboard exists');
    assert(await gscLink.count() > 0, 'Quick-launch link to Google Search Console exists');

    // Verify Monetization Reality Badge
    const monetizationBadge = page.locator('text=Pre-Monetization / Active Development');
    assert(await monetizationBadge.isVisible(), 'Monetization reality badge clearly marked as Pre-Monetization');

    // Verify zero fatal console errors
    const fatalErrors = consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('Failed to load resource'));
    assert(fatalErrors.length === 0, `Zero console errors during Owner Analytics interaction (${fatalErrors.length} found)`);

  } catch (err) {
    assert(false, `Browser verification failed: ${err.message}`);
  } finally {
    if (browser) await browser.close();
  }

  // -----------------------------------------------------------------
  // Final Scorecard
  // -----------------------------------------------------------------
  console.log(`\n======================================================`);
  console.log(`Analytics & SEO Gate Results: ${passed} passed, ${failed} failed`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runQualityGate().catch((err) => {
  console.error('Fatal gate error:', err);
  process.exit(1);
});
