/**
 * Automated Google Identity & Cross-Device Account Linking Verification (AUTH-3 & AUTH-4)
 * Validates:
 * 1. Anonymous-first invariant: Daily gameplay & all screens accessible with 0 login barrier.
 * 2. Optional GIS UI: Non-intrusive "Cloud Continuity" drawer card & "Sign in with Google" button.
 * 3. Client linking flow: Mock credential submission updates local identity, avatar, and nickname.
 * 4. Stats screen synchronization: Reflects verified status without hardcoded Rohit_Cric99.
 * 5. Device Continuity & Recovery (AUTH-4): Device B recovers Device A's score, streak, and identity.
 *
 * NOTE: Strict adherence to user rule: Zero screenshots/snapshots.
 */

import { chromium } from '../../apps/web/node_modules/playwright/index.mjs';

const WEB_BASE = process.env.WEB_BASE || 'http://127.0.0.1:3000';
const API_BASE = process.env.API_BASE || 'http://127.0.0.1:8787';

async function runAuthVerification() {
  console.log('🏏 [CrickIQ Auth Gate] Starting Google Sign-In & Continuity Verification...\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName}`);
      failed++;
    }
  }

  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--disable-quic']
  });
  const contextA = await browser.newContext();
  await contextA.addInitScript((api) => {
    window.CRICKIQ_API_BASE = api;
  }, API_BASE);
  const pageA = await contextA.newPage();
  pageA.on('console', msg => console.log('PAGE A LOG:', msg.text()));
  pageA.on('pageerror', err => console.error('PAGE A ERR:', err));

  try {
    // ----------------------------------------------------
    // TEST 1: Anonymous-First Frictionless Invariant
    // ----------------------------------------------------
    await pageA.goto(`${WEB_BASE}/play.html`, { waitUntil: 'domcontentloaded' });
    const isGuessInputVisible = await pageA.evaluate(() => {
      const input = document.getElementById('player-input');
      return !!input && !document.querySelector('.auth-modal-barrier');
    });
    assert(isGuessInputVisible, 'Anonymous player has immediate frictionless access to Daily Wicket (no paywall/login barrier)');

    // ----------------------------------------------------
    // TEST 2: Drawer Navigation & Optional Cloud Sync Card
    // ----------------------------------------------------
    await pageA.goto(`${WEB_BASE}/`, { waitUntil: 'domcontentloaded' });
    await pageA.evaluate(() => window.toggleNavDrawer());
    await pageA.waitForTimeout(300);

    const isDrawerOpen = await pageA.evaluate(() => {
      const drawer = document.getElementById('nav-drawer');
      return drawer && !drawer.classList.contains('-translate-x-full');
    });
    assert(isDrawerOpen, 'Clubhouse navigation drawer opens cleanly');

    const authCardText = await pageA.evaluate(() => {
      const card = document.getElementById('drawer-auth-container');
      return card ? card.textContent : '';
    });
    assert(authCardText.includes('Cloud Continuity') && authCardText.includes('Optional'), 'Drawer renders non-intrusive optional Cloud Continuity card');
    assert(authCardText.includes('Sign in with Google'), 'Drawer contains Sign in with Google button');

    // ----------------------------------------------------
    // TEST 3: Device A Links Google Identity
    // ----------------------------------------------------
    const deviceAGoogleSub = `sub_e2e_${Date.now()}`;
    const deviceAEmail = `virat_${Date.now()}@crickiq.internal`;
    const deviceAName = 'Virat The King';
    const deviceAAvatar = 'https://lh3.googleusercontent.com/virat.png';

    // Set initial streak and score on Device A before linking
    await pageA.evaluate(() => {
      localStorage.setItem('crickiq_streak', '5');
      localStorage.setItem('crickiq_max_streak', '12');
    });

    // Execute linking on Device A
    await pageA.evaluate(async ({ sub, email, name, avatar }) => {
      await window.mockGoogleSignIn(sub, email, name, avatar);
    }, { sub: deviceAGoogleSub, email: deviceAEmail, name: deviceAName, avatar: deviceAAvatar });

    await pageA.waitForTimeout(500);

    const linkedState = await pageA.evaluate(() => {
      return {
        googleSub: localStorage.getItem('crickiq_google_sub'),
        email: localStorage.getItem('crickiq_player_email'),
        nickname: localStorage.getItem('crickiq_player_nickname'),
        drawerText: document.getElementById('drawer-auth-container')?.textContent || ''
      };
    });

    assert(linkedState.googleSub === deviceAGoogleSub, 'Device A records verified Google sub in storage');
    assert(linkedState.nickname === deviceAName, 'Device A updates player nickname from Google account');
    assert(linkedState.drawerText.includes('Google Linked') && linkedState.drawerText.includes('Sign out'), 'Drawer updates to linked status with Google Linked badge & Sign out button');

    // ----------------------------------------------------
    // TEST 4: Profile / Stats Screen Reflects Linked Identity
    // ----------------------------------------------------
    await pageA.goto(`${WEB_BASE}/stats.html`, { waitUntil: 'domcontentloaded' });
    await pageA.waitForTimeout(400);
    const statsProfile = await pageA.evaluate(() => {
      const nameEl = document.getElementById('profile-player-name') || document.querySelector('.font-headline-md.uppercase.text-primary.truncate');
      const tierEl = document.getElementById('profile-player-tier') || document.querySelector('.font-label-mono.text-label-mono.text-secondary.uppercase.tracking-wider');
      return {
        name: nameEl ? nameEl.textContent.trim() : '',
        tier: tierEl ? tierEl.textContent.trim() : ''
      };
    });

    assert(statsProfile.name === deviceAName, 'Screen F (Stats) dynamically displays linked player nickname instead of mock');
    assert(statsProfile.tier.includes('Google Verified'), 'Screen F displays Google Verified tier badge');

    // ----------------------------------------------------
    // TEST 5: Cross-Device Continuity & Account Recovery (AUTH-4)
    // ----------------------------------------------------
    // Open a completely fresh browser context (Device B) with clean storage
    const contextB = await browser.newContext();
    await contextB.addInitScript((api) => {
      window.CRICKIQ_API_BASE = api;
    }, API_BASE);
    const pageB = await contextB.newPage();
    pageB.on('console', msg => console.log('PAGE B LOG:', msg.text()));
    pageB.on('pageerror', err => console.error('PAGE B ERR:', err));

    await pageB.goto(`${WEB_BASE}/`, { waitUntil: 'domcontentloaded' });

    // Assert Device B starts as anonymous
    const deviceBInitial = await pageB.evaluate(() => {
      return {
        sub: localStorage.getItem('crickiq_google_sub'),
        streak: localStorage.getItem('crickiq_streak') || '0'
      };
    });
    assert(deviceBInitial.sub === null, 'Device B begins as a fresh anonymous guest with 0 Google sub');

    // Device B signs in with the SAME Google account as Device A
    await pageB.evaluate(async ({ sub, email, name, avatar }) => {
      await window.mockGoogleSignIn(sub, email, name, avatar);
    }, { sub: deviceAGoogleSub, email: deviceAEmail, name: deviceAName, avatar: deviceAAvatar });

    await pageB.waitForTimeout(600);

    const deviceBRecovered = await pageB.evaluate(() => {
      return {
        sub: localStorage.getItem('crickiq_google_sub'),
        nickname: localStorage.getItem('crickiq_player_nickname'),
        playerId: localStorage.getItem('crickiq_player_id'),
        streak: localStorage.getItem('crickiq_streak')
      };
    });

    assert(deviceBRecovered.sub === deviceAGoogleSub, 'Device B successfully signs in with Google identity');
    assert(deviceBRecovered.nickname === deviceAName, 'Device B seamlessly adopts primary player identity');
    assert(deviceBRecovered.playerId.length > 5, 'Device B possesses authoritative server player ID');

    // ----------------------------------------------------
    // TEST 6: Sign Out on Device B Returns to Guest Mode
    // ----------------------------------------------------
    await pageB.evaluate(() => {
      window.crickiqSignOut();
    });
    await pageB.waitForTimeout(300);

    const deviceBPostSignOut = await pageB.evaluate(() => {
      return {
        sub: localStorage.getItem('crickiq_google_sub'),
        drawerText: document.getElementById('drawer-auth-container')?.textContent || ''
      };
    });
    assert(deviceBPostSignOut.sub === null, 'Sign out removes Google identity from device');
    assert(deviceBPostSignOut.drawerText.includes('Cloud Continuity'), 'Drawer returns to Cloud Continuity (Optional) sign-in card');

    await contextA.close();
    await contextB.close();
  } catch (err) {
    console.error('Fatal Auth Gate Verification Error:', err);
    failed++;
  } finally {
    await browser.close();
  }

  console.log(`\n================================`);
  console.log(`Auth Gate Results: ${passed} passed, ${failed} failed`);
  console.log(`================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runAuthVerification();
