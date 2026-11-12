/**
 * CrickIQ UX Design & Writing Anti-Slop Verification Suite
 * Automated Quality Gate for UX Writing, Craft-Floor Rules & Responsive Layout
 * 
 * STRICT CONSTRAINT: ZERO screenshots or snapshots.
 * Uses Playwright DOM evaluations, computed styles, bounding boxes, and textContent assertions.
 */

import { chromium } from '../../apps/web/node_modules/playwright/index.mjs';

const BASE_URL = 'http://127.0.0.1:3000';

const PROHIBITED_STRINGS = [
  '48,290 playing today across 18 nations',
  'Faster than 91% of cricket heads',
  'Banter 2.4k Points',
  'Banter\n2.4k',
  'Trophies\n2\nClaim',
  'Stadium Honors Deck',
  'Return to Clubhouse Lobby',
  'STRIKE FIRST ON WHATSAPP',
  'Mystery Delivery Loaded',
  'WHO IS THE MYSTERY BOWLER?'
];

const VIEWPORTS = [
  { name: 'Mobile SE (360px)', width: 360, height: 667 },
  { name: 'Mobile Standard (390px)', width: 390, height: 844 },
  { name: 'Mobile Max (430px)', width: 430, height: 932 },
  { name: 'Tablet (768px)', width: 768, height: 1024 },
  { name: 'Desktop (1280px)', width: 1280, height: 800 }
];

const PAGES_TO_TEST = [
  { path: '/', name: 'Home Screen' },
  { path: '/play.html', name: 'Play Screen' },
  { path: '/results.html', name: 'Results Screen' },
  { path: '/ranks.html', name: 'Leaderboard Screen' },
  { path: '/duels.html', name: 'Duels Screen' },
  { path: '/stats.html', name: 'Stats Screen' }
];

let totalPassed = 0;
let totalFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    totalPassed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    totalFailed++;
  }
}

async function runUXDesignVerification() {
  console.log('🎨 [CrickIQ UX/Design Gate] Starting Anti-Slop & Craft-Floor Verification...\n');

  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome'
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // ----------------------------------------------------
    // TEST SECTION 1: PROHIBITED JARGON & FAKE CLAIM AUDIT
    // ----------------------------------------------------
    console.log('--- 1. Prohibited Jargon & Truth-in-Advertising Audit ---');
    for (const pageInfo of PAGES_TO_TEST) {
      await page.goto(`${BASE_URL}${pageInfo.path}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);

      const pageText = await page.evaluate(() => document.body.innerText);

      for (const banned of PROHIBITED_STRINGS) {
        const found = pageText.toLowerCase().includes(banned.toLowerCase());
        assert(!found, `${pageInfo.name} does not contain prohibited text "${banned}"`);
      }
    }

    // ----------------------------------------------------
    // TEST SECTION 2: APPROVED CANONICAL MICROCOPY AUDIT
    // ----------------------------------------------------
    console.log('\n--- 2. Canonical Microcopy & Voice Audit ---');

    // Home: "TODAY'S WICKET", "PLAY TODAY'S WICKET", "Challenge a friend"
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    let text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("today's wicket"), 'Home features canonical "TODAY\'S WICKET" eyebrow');
    assert(text.includes("play today's wicket"), 'Home CTA features canonical "PLAY TODAY\'S WICKET"');
    assert(text.includes("challenge a friend"), 'Home contains "Challenge a friend" invite card');

    // Play: "Guess 1 of 6", "Submit guess", "Reveal answer"
    await page.goto(`${BASE_URL}/play.html`, { waitUntil: 'domcontentloaded' });
    text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("guess 1 of 6"), 'Play screen uses clean sentence-case "Guess 1 of 6"');
    assert(text.includes("submit guess"), 'Play screen CTA is clean "Submit guess" (no emoji slop)');
    assert(text.includes("reveal answer"), 'Play screen uses "Reveal answer" rather than "Give Up"');

    // Results (with simulated completed match)
    await page.goto(`${BASE_URL}/results.html`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.setItem('crickiq_terminal_result', JSON.stringify({
        status: 'WON',
        attemptsCount: 3,
        score: 400,
        timeTakenSeconds: 32,
        correctAnswer: 'Sachin Tendulkar',
        explanation: 'Legendary Indian cricketer with 100 international centuries.',
        sourceNotes: 'Wisden Archive Verified',
        shareGrid: 'CrickIQ 🏏 3/6\n🟩🟩🟩'
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("clean bowled!"), 'Results screen features celebratory "Clean bowled!" headline');
    assert(text.includes("back to home"), 'Results screen features clean "Back to Home"');
    assert(text.includes("share on whatsapp"), 'Results screen has clear "Share on WhatsApp" CTA');
    assert(text.includes("challenge a friend"), 'Results screen has secondary "Challenge a friend" button');

    // Ranks: "Weekly Podium", "Friend Leagues", "Weekly Gold"
    await page.goto(`${BASE_URL}/ranks.html`, { waitUntil: 'domcontentloaded' });
    text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("weekly podium"), 'Leaderboard screen uses "Weekly Podium"');
    assert(text.includes("friend leagues"), 'Leaderboard screen uses "Friend Leagues"');
    assert(text.includes("weekly gold"), 'Leaderboard screen uses clean "Weekly Gold" (no emoji slop)');

    // Duels: "Active Duels", "1v1 Record", "Challenge a friend"
    await page.goto(`${BASE_URL}/duels.html`, { waitUntil: 'domcontentloaded' });
    text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("active duels"), 'Duels screen uses "Active Duels"');
    assert(text.includes("1v1 record"), 'Duels screen uses "1v1 Record"');
    assert(text.includes("challenge a friend"), 'Duels screen uses "Challenge a friend"');

    // Stats: "Career Stats", "Guesses to Win", "Median completion time"
    await page.goto(`${BASE_URL}/stats.html`, { waitUntil: 'domcontentloaded' });
    text = await page.evaluate(() => document.body.innerText.toLowerCase());
    assert(text.includes("career stats"), 'Stats screen uses "Career Stats"');
    assert(text.includes("guesses to win"), 'Stats screen uses "Guesses to Win"');

    // ----------------------------------------------------
    // TEST SECTION 3: CRAFT-FLOOR VISUAL & RESPONSIVE AUDIT
    // ----------------------------------------------------
    console.log('\n--- 3. Craft-Floor Responsive & Geometric Layout Audit ---');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const pageInfo of PAGES_TO_TEST) {
        await page.goto(`${BASE_URL}${pageInfo.path}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(100);

        const hasHorizontalOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });

        assert(!hasHorizontalOverflow, `${pageInfo.name} at ${vp.name} has zero horizontal overflow (scrollWidth <= innerWidth)`);
      }
    }

    // ----------------------------------------------------
    // TEST SECTION 4: TOUCH TARGET SIZING & ACCESSIBILITY
    // ----------------------------------------------------
    console.log('\n--- 4. Touch Target Sizing (Craft-Floor 44x44px Rule) ---');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });

    const bottomNavButtons = await page.evaluate(() => {
      const links = document.querySelectorAll('nav a');
      return Array.from(links).map((link) => {
        const rect = link.getBoundingClientRect();
        return {
          text: link.textContent.trim(),
          width: rect.width,
          height: rect.height
        };
      });
    });

    bottomNavButtons.forEach((btn) => {
      assert(btn.width >= 44 && btn.height >= 44, `Nav button "${btn.text}" meets 44x44px minimum target (${Math.round(btn.width)}x${Math.round(btn.height)})`);
    });

    // ----------------------------------------------------
    // TEST SECTION 5: RTL LOCALIZATION AUDIT
    // ----------------------------------------------------
    console.log('\n--- 5. RTL Directionality Audit (Urdu & Arabic) ---');
    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });

    // Switch to Urdu
    await page.evaluate(() => {
      if (window.crickiqSetLanguage) {
        window.crickiqSetLanguage('ur');
      }
    });
    await page.waitForTimeout(200);

    const urduDir = await page.evaluate(() => document.documentElement.getAttribute('dir'));
    assert(urduDir === 'rtl', 'Urdu locale sets document dir="rtl"');

    // Switch to Arabic
    await page.evaluate(() => {
      if (window.crickiqSetLanguage) {
        window.crickiqSetLanguage('ar');
      }
    });
    await page.waitForTimeout(200);

    const arabicDir = await page.evaluate(() => document.documentElement.getAttribute('dir'));
    assert(arabicDir === 'rtl', 'Arabic locale sets document dir="rtl"');

    // Switch back to English
    await page.evaluate(() => {
      if (window.crickiqSetLanguage) {
        window.crickiqSetLanguage('en');
      }
    });
    await page.waitForTimeout(200);

    const englishDir = await page.evaluate(() => document.documentElement.getAttribute('dir'));
    assert(englishDir === 'ltr', 'English locale sets document dir="ltr"');

    // ----------------------------------------------------
    // TEST SECTION 6: ELEVATION & SHADOW RESTRAINT
    // ----------------------------------------------------
    console.log('\n--- 6. Elevation & Restraint Audit (Impeccable) ---');
    await page.goto(`${BASE_URL}/play.html`, { waitUntil: 'domcontentloaded' });

    // Ensure no unapproved neon colored glow halos
    const excessiveGlowCount = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      let count = 0;
      all.forEach((el) => {
        const style = window.getComputedStyle(el);
        if (style.boxShadow && style.boxShadow.includes('0px 0px 24px')) {
          count++;
        }
      });
      return count;
    });

    assert(excessiveGlowCount === 0, 'Play screen contains 0 unapproved zero-offset neon halos');

  } finally {
    await browser.close();
  }

  console.log('\n======================================================');
  console.log(`UX & Design Gate Results: ${totalPassed} passed, ${totalFailed} failed`);
  console.log('======================================================');

  if (totalFailed > 0) {
    process.exit(1);
  }
}

runUXDesignVerification().catch((err) => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
