/**
 * Phase 06 Step 3 Verification Suite
 * Tests Grand Slam Leaderboards & Dynamic Game Filtering on ranks.html.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../apps/web/node_modules/playwright'));

const PORT = 4181;
const DIST_DIR = path.resolve(__dirname, '../../apps/web/dist');

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = req.url.split('?')[0];
      if (reqPath === '/') reqPath = '/ranks.html';
      const filePath = path.join(DIST_DIR, reqPath);

      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(filePath);
      const mimeTypes = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.ico': 'image/x-icon',
        '.svg': 'image/svg+xml'
      };

      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(PORT, () => {
      console.log(`[Step 3 Verification] Test server listening at http://127.0.0.1:${PORT}`);
      resolve(server);
    });
  });
}

async function runTests() {
  const server = await startServer();
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on('console', msg => console.log('  [BROWSER LOG]', msg.text()));
  page.on('pageerror', err => console.error('  [BROWSER ERROR]', err));

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    console.log('\n--- Test Suite: Multi-Game Grand Slam Leaderboards ---');

    // Route handler for session
    await page.route(url => url.pathname.includes('/api/session'), async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          player: {
            id: 'mock_player',
            nickname: 'VerifiedPlayer',
            eloRating: 1450,
            streak: { current: 5, max: 12 }
          },
          platform: {
            today: {
              completedCount: 4,
              totalEligible: 4,
              isGrandSlam: true
            }
          },
          leaderboard: {
            userRank: { rank: 1, percentile: 'Top 1%' },
            podium: []
          }
        })
      });
    });

    // Route handler for leaderboard
    await page.route(url => url.pathname.includes('/api/leaderboard'), async (route) => {
      console.log('  [TEST DEBUG] Intercepted route:', route.request().url());
      const u = new URL(route.request().url());
      const game = u.searchParams.get('game') || 'all';

      if (game === 'gridlock') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            date: '2026-11-14',
            game: 'gridlock',
            entries: [
              { rank: 1, nickname: 'GridMaster', score: 980, durationSeconds: 22 },
              { rank: 2, nickname: 'GridRunner', score: 910, durationSeconds: 35 },
              { rank: 3, nickname: 'GridSolver', score: 850, durationSeconds: 48 },
              { rank: 4, nickname: 'GridPlayer4', score: 720, durationSeconds: 60 }
            ]
          })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            date: '2026-11-14',
            game: 'all',
            title: 'Daily Grand Slam Leaderboard',
            formula: 'v1',
            maxPossibleScore: 3000,
            grandSlamCount: 1,
            entries: [
              {
                rank: 1,
                playerId: 'p1',
                nickname: 'MasterBlaster',
                totalScore: 2900,
                gamesSolved: 4,
                totalDurationSeconds: 88,
                hasGrandSlamBonus: true
              },
              {
                rank: 2,
                playerId: 'p2',
                nickname: 'SpinKing',
                totalScore: 2050,
                gamesSolved: 3,
                totalDurationSeconds: 95,
                hasGrandSlamBonus: false
              },
              {
                rank: 3,
                playerId: 'p3',
                nickname: 'FastPacer',
                totalScore: 1350,
                gamesSolved: 2,
                totalDurationSeconds: 110,
                hasGrandSlamBonus: false
              },
              {
                rank: 4,
                playerId: 'p4',
                nickname: 'AllRounder4',
                totalScore: 700,
                gamesSolved: 1,
                totalDurationSeconds: 40,
                hasGrandSlamBonus: false
              }
            ]
          })
        });
      }
    });

    await page.goto(`http://127.0.0.1:${PORT}/ranks.html`, { waitUntil: 'networkidle' });

    // 1. Verify Horizontal Game Selector exists with 5 filter buttons
    const selectorExists = await page.locator('#ranks-game-selector').count();
    assert(selectorExists === 1, 'Horizontal game selector #ranks-game-selector is mounted');

    const buttonCount = await page.locator('#ranks-game-selector button[data-game]').count();
    assert(buttonCount === 5, 'Leaderboard selector has 5 game options (all, crickiq, gridlock, minefield, codebreak)');

    // 2. Wait for initial All Games (Grand Slam) leaderboard render
    await page.waitForTimeout(500);
    const p1Name = await page.locator('#podium-rank-1-name').textContent();
    assert(p1Name === 'MasterBlaster', `Podium 1 displays Grand Slam leader: expected "MasterBlaster", got "${p1Name}"`);

    const p1Score = await page.locator('#podium-rank-1-score').textContent();
    assert(p1Score === '2900 pts', `Podium 1 displays Grand Slam score: expected "2900 pts", got "${p1Score}"`);

    const p1Streak = await page.locator('#podium-rank-1-streak').textContent();
    assert(p1Streak.includes('4/4 SOLVED'), `Podium 1 displays solved status: got "${p1Streak}"`);

    // 3. Click GridLock filter button and verify update
    await page.locator('#ranks-game-selector button[data-game="gridlock"]').click();
    await page.waitForTimeout(500);

    const gridP1Name = await page.locator('#podium-rank-1-name').textContent();
    assert(gridP1Name === 'GridMaster', `Switching to GridLock updates Podium 1 to "GridMaster": got "${gridP1Name}"`);

    const gridP1Score = await page.locator('#podium-rank-1-score').textContent();
    assert(gridP1Score === '980 pts', `Switching to GridLock updates score to "980 pts": got "${gridP1Score}"`);

    // 4. Verify table row renders rank 4
    const tableText = await page.locator('#leaderboard-table-rows').textContent();
    assert(tableText.includes('GridPlayer4') && tableText.includes('720'), 'Leaderboard table rows display rank #4 GridLock entry');

    // 5. Verify Sticky status reflects 4 of 4 solved today with Grand Slam bonus
    const stickyStatus = await page.locator('#user-sticky-status').textContent();
    assert(stickyStatus.includes('4 of 4 solved today') && stickyStatus.includes('Grand Slam Bonus'), `Sticky bar displays Grand Slam completion: "${stickyStatus}"`);

    console.log(`\nResults: ${passed} passed, ${failed} failed.`);
  } catch (err) {
    console.error('Fatal test error:', err);
    failed++;
  } finally {
    await browser.close();
    server.close();
  }

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
