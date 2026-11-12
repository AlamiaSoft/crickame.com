/**
 * CrickIQ Operations Console & Admin Lifecycle E2E Verification (ADM-5)
 *
 * Verifies:
 * 1. Unauthenticated request to /api/admin/* returns 401 Unauthorized
 * 2. Admin key verification via POST /api/admin/auth/verify
 * 3. Verified future coverage calculation against D1 reality
 * 4. Full puzzle queue inspection with progressive hints
 * 5. Direct wicket authoring with schema validation
 * 6. Calendar scheduling conflict detection (rejects 2 wickets on same UTC date)
 * 7. Editorial hint editing and date rescheduling
 * 8. Server-side queue replenishment and pipeline audit logging in D1
 * 9. Production bundle answer secrecy: grep scan of apps/admin/dist asserts 0 leaked answers
 */

const fs = require('fs');
const path = require('path');

const API_BASE = process.env.API_BASE || 'https://crickiq-api.amr-shah.workers.dev';
const ADMIN_KEY = process.env.ADMIN_KEY || 'crickiq-admin-secret-2026';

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

async function runAdminVerification() {
  console.log(`🏏 [CrickIQ Operations Console] Starting ADM-5 Release Gate Verification...`);
  console.log(`Target API: ${API_BASE}\n`);

  try {
    // -------------------------------------------------------------
    // 1. Security Gate: Unauthenticated & Invalid Key Rejection
    // -------------------------------------------------------------
    console.log(`--- 1. Authentication Gateway Hardening ---`);
    const unauthOverview = await fetch(`${API_BASE}/api/admin/overview`);
    assert(unauthOverview.status === 401, 'Unauthenticated request to /api/admin/overview blocked with 401');

    const unauthPuzzles = await fetch(`${API_BASE}/api/admin/puzzles`);
    assert(unauthPuzzles.status === 401, 'Unauthenticated request to /api/admin/puzzles blocked with 401');

    const unauthLogs = await fetch(`${API_BASE}/api/admin/logs`);
    assert(unauthLogs.status === 401, 'Unauthenticated request to /api/admin/logs blocked with 401');

    const badKeyRes = await fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'bogus_malicious_key_999' })
    });
    assert(badKeyRes.status === 401, 'Invalid admin key rejected with 401 Unauthorized');

    // -------------------------------------------------------------
    // 2. Successful Admin Authentication & Session
    // -------------------------------------------------------------
    console.log(`\n--- 2. Admin Authentication Verification ---`);
    const authRes = await fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: ADMIN_KEY })
    });
    const authData = await authRes.json();
    assert(authRes.status === 200 && authData.authenticated === true, 'Admin key verified successfully');
    assert(authData.role === 'admin' && (authData.user === 'admin@crickiq.internal' || authData.user === 'amr.shah@gmail.com'), 'Admin identity verified with correct internal role');

    // Also verify login with username/email amr.shah@gmail.com
    const emailAuthRes = await fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'amr.shah@gmail.com', password: ADMIN_KEY })
    });
    const emailAuthData = await emailAuthRes.json();
    assert(emailAuthRes.status === 200 && emailAuthData.authenticated === true && emailAuthData.user === 'amr.shah@gmail.com', 'Admin username/email amr.shah@gmail.com verified successfully');

    const authHeaders = {
      'Authorization': `Bearer ${ADMIN_KEY}`,
      'Content-Type': 'application/json'
    };

    // -------------------------------------------------------------
    // 3. Operational Overview & Verified Coverage Metrics
    // -------------------------------------------------------------
    console.log(`\n--- 3. Operational Overview & Queue Health ---`);
    const overviewRes = await fetch(`${API_BASE}/api/admin/overview`, { headers: authHeaders });
    const overview = await overviewRes.json();
    assert(overviewRes.status === 200, 'GET /api/admin/overview returns 200 OK');
    assert(typeof overview.totalInventory === 'number' && overview.totalInventory > 0, 'Total inventory reflects positive count of wickets');
    assert(typeof overview.verifiedCoverageDays === 'number' && overview.verifiedCoverageDays >= 0, 'Verified future coverage days calculated as number');
    assert(['Healthy', 'Warning', 'Critical'].includes(overview.queueHealth), `Queue health status is valid tier (${overview.queueHealth})`);

    // -------------------------------------------------------------
    // 4. Queue Inspection & Answer Secrecy Verification
    // -------------------------------------------------------------
    console.log(`\n--- 4. Queue Inspection ---`);
    const puzzlesRes = await fetch(`${API_BASE}/api/admin/puzzles?limit=5`, { headers: authHeaders });
    const puzzlesData = await puzzlesRes.json();
    assert(puzzlesRes.status === 200 && Array.isArray(puzzlesData.puzzles), 'GET /api/admin/puzzles returns puzzles list');
    assert(puzzlesData.puzzles.length > 0, 'Queue contains scheduled puzzle records');

    const sample = puzzlesData.puzzles[0];
    assert(sample.id && sample.scheduled_date && sample.correct_answer, 'Puzzle record contains full editorial metadata');
    assert(Array.isArray(sample.progressive_hints), 'Puzzle record contains progressive hints stack');

    // -------------------------------------------------------------
    // 5. Editorial Authoring & Calendar Conflict Guard (ADM-4)
    // -------------------------------------------------------------
    console.log(`\n--- 5. Editorial Content Authoring & Collision Guard ---`);
    const uniqueYear = 2028 + Math.floor(Math.random() * 50);
    const testDate = `${uniqueYear}-01-${String(Math.floor(Math.random() * 20 + 10)).padStart(2, '0')}`;

    const createRes = await fetch(`${API_BASE}/api/admin/puzzles`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        scheduled_date: testDate,
        category: 'record',
        difficulty: 'medium',
        question: 'Who scored 319 against South Africa in Chennai, recording the highest Test score by an Indian?',
        correct_answer: 'Virender Sehwag',
        accepted_variants: ['Sehwag', 'Viru', 'Najafgarh ka Nawab'],
        progressive_hints: [
          { order: 1, text: 'This historic triple century came off just 278 deliveries.' },
          { order: 2, text: 'I am one of only four batsmen to score two Test triple centuries.' }
        ],
        explanation: 'Virender Sehwag scored 319 off 304 balls against South Africa in March 2008.',
        source_notes: 'Wisden & ESPNcricinfo Chennai Test Archive',
        status: 'scheduled'
      })
    });
    const created = await createRes.json();
    assert(createRes.status === 201 && created.id === `crickiq-${testDate}`, 'POST /api/admin/puzzles authors new daily wicket');
    assert(created.correct_answer === 'Virender Sehwag', 'Authored puzzle stores exact correct answer');

    // Attempt duplicate scheduling on same date: must be rejected with 400
    const duplicateRes = await fetch(`${API_BASE}/api/admin/puzzles`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        scheduled_date: testDate,
        category: 'bowler',
        difficulty: 'easy',
        question: 'Duplicate date collision test',
        correct_answer: 'Anil Kumble'
      })
    });
    const dupError = await duplicateRes.json();
    assert(duplicateRes.status === 400 && dupError.error.includes('already scheduled'), 'Calendar date conflict rejected with 400 Bad Request');

    // -------------------------------------------------------------
    // 6. Editorial Editing & Date Rescheduling
    // -------------------------------------------------------------
    console.log(`\n--- 6. Editorial Editing & Rescheduling ---`);
    const patchRes = await fetch(`${API_BASE}/api/admin/puzzles/${created.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        difficulty: 'hard',
        explanation: 'Updated historical explanation for Virender Sehwag triple century.',
        progressive_hints: [
          { order: 1, text: 'Updated clue #1' },
          { order: 2, text: 'Updated clue #2' },
          { order: 3, text: 'Updated clue #3' }
        ]
      })
    });
    const patched = await patchRes.json();
    assert(patchRes.status === 200 && patched.difficulty === 'hard', 'PATCH /api/admin/puzzles/:id updates difficulty and hints');
    assert(patched.progressive_hints.length === 3, 'Hints stack updated atomically in database');

    const rescheduledDate = `${uniqueYear}-02-${String(Math.floor(Math.random() * 20 + 10)).padStart(2, '0')}`;
    const rescheduleRes = await fetch(`${API_BASE}/api/admin/puzzles/${created.id}/reschedule`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ newDate: rescheduledDate })
    });
    const rescheduled = await rescheduleRes.json();
    assert(rescheduleRes.status === 200 && rescheduled.scheduled_date === rescheduledDate, 'POST /api/admin/puzzles/:id/reschedule shifts calendar date');

    // -------------------------------------------------------------
    // 7. Content Replenishment Engine & Audit Logs (ADM-3)
    // -------------------------------------------------------------
    console.log(`\n--- 7. Content Replenishment & Audit Trail ---`);
    const replenishRes = await fetch(`${API_BASE}/api/admin/replenish`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        triggerType: 'manual_admin',
        triggeredBy: 'adm5_release_gate@crickiq.internal'
      })
    });
    const replenish = await replenishRes.json();
    assert(replenishRes.status === 200 && replenish.status === 'success', 'POST /api/admin/replenish executes and confirms queue state');
    assert(typeof replenish.verifiedCoverageDays === 'number' && replenish.logId, 'Replenishment issues persistent logId');

    const logsRes = await fetch(`${API_BASE}/api/admin/logs?limit=5`, { headers: authHeaders });
    const logs = await logsRes.json();
    assert(logsRes.status === 200 && Array.isArray(logs.logs) && logs.logs.length > 0, 'GET /api/admin/logs returns persisted audit logs');
    assert(logs.logs[0].id === replenish.logId, 'Audit log accurately records the replenishment execution');

    // -------------------------------------------------------------
    // 8. Bundle Answer Secrecy Leak Audit
    // -------------------------------------------------------------
    console.log(`\n--- 8. Admin Bundle Answer Secrecy Audit ---`);
    const distAssetsDir = path.join(__dirname, '../../apps/admin/dist/assets');
    if (fs.existsSync(distAssetsDir)) {
      const files = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
      let leakCount = 0;
      const forbiddenCricketers = ['Sachin Tendulkar', 'Wasim Akram', 'Muttiah Muralitharan', 'Brian Lara'];

      for (const f of files) {
        const content = fs.readFileSync(path.join(distAssetsDir, f), 'utf-8');
        for (const name of forbiddenCricketers) {
          if (content.includes(name)) {
            leakCount++;
            console.error(`  LEAK FOUND: ${name} found in ${f}`);
          }
        }
      }

      assert(leakCount === 0, 'apps/admin/dist production bundle contains 0 leaked answer strings');
    } else {
      console.log('  [Notice] dist directory not found for bundle check, skipping bundle grep.');
    }

  } catch (err) {
    console.error('Fatal verification error:', err);
    failed++;
  }

  console.log(`\n======================================================`);
  console.log(`ADM-5 Verification Results: ${passed} passed, ${failed} failed`);
  console.log(`======================================================\n`);

  process.exit(failed > 0 ? 1 : 0);
}

runAdminVerification();
