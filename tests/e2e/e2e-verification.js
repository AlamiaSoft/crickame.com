/**
 * Automated End-to-End Verification Script
 * Validates the full CrickIQ game loop against the live edge API:
 * 1. Daily puzzle retrieval (ensuring answers are masked)
 * 2. Future puzzle restriction (preventing answer extraction)
 * 3. Guess evaluation & progressive hint unlock
 * 4. Terminal solve & scorecard generation
 * 5. 1v1 Friend Duel creation, self-play prevention, duplicate prevention, and ties
 * 6. Weekly competition governance & configurable prizes
 */

const API_BASE = process.env.API_BASE || 'https://crickiq-api.amr-shah.workers.dev';

async function runE2ETests() {
  console.log('🏏 [CrickIQ E2E] Starting Verification Test Suite...\n');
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

  try {
    // 1. Health check
    const healthRes = await fetch(`${API_BASE}/health`);
    const health = await healthRes.json();
    assert(healthRes.status === 200 && health.status === 'ok', 'API health check');

    // 2. Daily puzzle retrieval & answer secrecy
    const testPlayerId = `e2e_player_${Date.now()}`;
    const dailyRes = await fetch(`${API_BASE}/api/puzzles/daily`, {
      headers: { 'X-Player-ID': testPlayerId }
    });
    const daily = await dailyRes.json();
    assert(dailyRes.status === 200 && Boolean(daily.question), 'Retrieve active daily puzzle');
    assert(daily.correct_answer === undefined && daily.correctAnswer === undefined, 'Answer secrecy: correct_answer is never exposed');
    assert(daily.accepted_variants === undefined && daily.acceptedVariants === undefined, 'Answer secrecy: accepted_variants are never exposed');

    // 3. Future puzzle blocking (Security Audit point)
    const futureRes = await fetch(`${API_BASE}/api/puzzles/crickiq-2026-11-13`);
    assert(futureRes.status === 403, 'Future puzzle GET is blocked with 403 Forbidden');

    const futureConcedeRes = await fetch(`${API_BASE}/api/puzzles/crickiq-2026-11-13/concede`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ timeTakenSeconds: 1 })
    });
    assert(futureConcedeRes.status === 403, 'Future puzzle concede is blocked with 403 Forbidden');

    // 4. Submit incorrect guess
    const missRes = await fetch(`${API_BASE}/api/puzzles/${daily.id}/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ guess: 'Inzamam-ul-Haq', timeTakenSeconds: 15 })
    });
    const miss = await missRes.json();
    assert(miss.isCorrect === false, 'Incorrect guess evaluated correctly');
    assert(miss.attemptsUsed === 1 && miss.attemptsLeft === 5, 'Guess counter updated (1 used, 5 left)');
    assert(Boolean(miss.unlockedHint) && miss.unlockedHint.order === 1, 'Hint #1 unlocked on first miss');

    // 5. Submit winning guess
    const winRes = await fetch(`${API_BASE}/api/puzzles/${daily.id}/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ guess: 'Sachin Tendulkar', timeTakenSeconds: 30 })
    });
    const win = await winRes.json();
    assert(win.isCorrect === true, 'Correct guess triggers win state');
    assert(win.terminalResult && win.terminalResult.status === 'WON', 'Terminal result status is WON');
    assert(win.terminalResult.correctAnswer === 'Sachin Tendulkar', 'Dynamic terminal answer matches solved puzzle');
    assert(Boolean(win.terminalResult.shareGrid), 'Spoiler-free emoji share grid generated');

    // 6. 1v1 Friend Duel mechanics
    const duelRes = await fetch(`${API_BASE}/api/challenges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ puzzleId: daily.id, score: 500, attempts: 2 })
    });
    const duel = await duelRes.json();
    assert(duelRes.status === 200 && Boolean(duel.code), 'Create 1v1 friend challenge link');

    // Self-play rejection
    const selfRes = await fetch(`${API_BASE}/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': testPlayerId },
      body: JSON.stringify({ score: 600, attempts: 1 })
    });
    assert(selfRes.status === 400, 'Self-play in duel is rejected with 400 Bad Request');

    // Opponent plays and achieves tie
    const oppId = `opp_${Date.now()}`;
    const oppRes = await fetch(`${API_BASE}/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': oppId },
      body: JSON.stringify({ score: duel.creatorScore, attempts: duel.creatorAttempts })
    });
    const resolvedDuel = await oppRes.json();
    assert(oppRes.status === 200 && resolvedDuel.winnerId === 'tie', 'Equal scores and attempts resolve cleanly as a tie');

    // Duplicate submission rejection
    const dupRes = await fetch(`${API_BASE}/api/challenges/${duel.code}/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': 'third_party' },
      body: JSON.stringify({ score: 400, attempts: 3 })
    });
    assert(dupRes.status === 400, 'Duplicate submission on completed duel is rejected');

    // 7. Weekly Competition Governance & Scoring Audit
    const compRes = await fetch(`${API_BASE}/api/competitions/weekly`, {
      headers: { 'X-Player-ID': testPlayerId }
    });
    const comp = await compRes.json();
    assert(comp.competition.prizesEnabled === false, 'Weekly prize pool is unpublished until approved');
    assert(comp.competition.rewardsType === 'HONORS_AND_BADGES', 'Weekly competition presents honors & badges');
    
    // Audit weekly leaderboard scores (pure 100-50 economy, max 700, no timeBonus inflation)
    const leaderboard = comp.leaderboard;
    assert(Array.isArray(leaderboard) && leaderboard.length >= 3, 'Weekly leaderboard returns ranked participants');
    assert(leaderboard[0].totalScore <= 700 && leaderboard[0].totalScore % 10 === 0, 'Weekly score respects max 700 point scale without time bonus inflation');
    assert(leaderboard[0].totalScore >= leaderboard[1].totalScore, 'Weekly standings are sorted descending by score / tie-breakers');

    // 8. Admin Operations Console & Auth Gateway (ADM-1)
    const adminKey = 'crickiq-admin-secret-2026';
    
    // Unauthenticated access blocked with 401
    const unauthRes = await fetch(`${API_BASE}/api/admin/overview`);
    assert(unauthRes.status === 401, 'Unauthenticated request to /api/admin/overview blocked with 401');

    // Invalid admin key blocked with 401
    const badKeyRes = await fetch(`${API_BASE}/api/admin/overview`, {
      headers: { Authorization: 'Bearer invalid_secret_token_xyz' }
    });
    assert(badKeyRes.status === 401, 'Invalid admin token to /api/admin/overview blocked with 401');

    // Token verification endpoint
    const verifyRes = await fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: adminKey })
    });
    const verifyData = await verifyRes.json();
    assert(verifyRes.status === 200 && verifyData.authenticated === true, 'Admin key verified via POST /api/admin/auth/verify');

    // Authenticated overview endpoint
    const overviewRes = await fetch(`${API_BASE}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminKey}` }
    });
    const overview = await overviewRes.json();
    assert(overviewRes.status === 200 && overview.totalInventory > 0, 'Admin overview returns real queue inventory and health');
    assert(typeof overview.verifiedCoverageDays === 'number', 'Admin overview provides verified future coverage days');

    // Authenticated puzzles endpoint
    const adminPuzzlesRes = await fetch(`${API_BASE}/api/admin/puzzles`, {
      headers: { Authorization: `Bearer ${adminKey}` }
    });
    const adminPuzzles = await adminPuzzlesRes.json();
    assert(adminPuzzlesRes.status === 200 && Array.isArray(adminPuzzles.puzzles) && adminPuzzles.puzzles.length > 0, 'Admin receives complete puzzle records with editorial metadata');

    // 9. Content Replenishment Engine & Audit Logs (ADM-3)
    const replenishRes = await fetch(`${API_BASE}/api/admin/replenish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      body: JSON.stringify({
        triggerType: 'manual_admin',
        triggeredBy: 'e2e_test_runner@crickiq.internal'
      })
    });
    const replenishData = await replenishRes.json();
    assert(replenishRes.status === 200 && replenishData.status === 'success', 'POST /api/admin/replenish executes and returns success');
    assert(typeof replenishData.verifiedCoverageDays === 'number' && replenishData.logId, 'Replenishment confirms coverage and issues logId');

    // Unauthenticated GET /api/admin/logs is blocked
    const unauthLogsRes = await fetch(`${API_BASE}/api/admin/logs`);
    assert(unauthLogsRes.status === 401, 'Unauthenticated request to /api/admin/logs blocked with 401');

    // Authenticated GET /api/admin/logs returns audit entries
    const logsRes = await fetch(`${API_BASE}/api/admin/logs?limit=5`, {
      headers: { Authorization: `Bearer ${adminKey}` }
    });
    const logsData = await logsRes.json();
    assert(logsRes.status === 200 && Array.isArray(logsData.logs) && logsData.logs.length > 0, 'GET /api/admin/logs returns persisted pipeline audit records');
    assert(logsData.logs[0].id === replenishData.logId, 'Most recent pipeline log matches newly executed replenishment run');

    // 10. Editorial Content Management & Rescheduling (ADM-4)
    // Fetch single puzzle details
    const singlePuzzleRes = await fetch(`${API_BASE}/api/admin/puzzles/crickiq-2026-11-12`, {
      headers: { Authorization: `Bearer ${adminKey}` }
    });
    const singlePuzzle = await singlePuzzleRes.json();
    assert(singlePuzzleRes.status === 200 && singlePuzzle.id === 'crickiq-2026-11-12', 'GET /api/admin/puzzles/:id retrieves single puzzle record');

    // Author brand new wicket via POST /api/admin/puzzles
    const testDate = `2027-06-${Math.floor(Math.random() * 20 + 10)}`;
    const authorRes = await fetch(`${API_BASE}/api/admin/puzzles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      body: JSON.stringify({
        scheduled_date: testDate,
        category: 'bowler',
        difficulty: 'medium',
        question: 'E2E test bowling premise',
        correct_answer: 'Shoaib Akhtar',
        accepted_variants: ['Akhtar', 'Rawalpindi Express'],
        progressive_hints: [
          { order: 1, text: 'Clocked at 161.3 km/h in Cape Town 2003.' }
        ],
        explanation: 'The fastest recorded delivery in international cricket history.',
        source_notes: 'ICC Official Speed Radar Record',
        status: 'scheduled'
      })
    });
    const authoredPuzzle = await authorRes.json();
    assert(authorRes.status === 201 && authoredPuzzle.id === `crickiq-${testDate}`, 'POST /api/admin/puzzles creates new wicket');

    // Duplicate date collision rejection
    const collisionRes = await fetch(`${API_BASE}/api/admin/puzzles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      body: JSON.stringify({
        scheduled_date: testDate, // Same date as above
        category: 'cricketer',
        difficulty: 'easy',
        question: 'Duplicate test',
        correct_answer: 'Inzamam-ul-Haq'
      })
    });
    assert(collisionRes.status === 400, 'Duplicate date collision is rejected with 400');

    // Update editorial details via PATCH /api/admin/puzzles/:id
    const patchRes = await fetch(`${API_BASE}/api/admin/puzzles/${authoredPuzzle.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      body: JSON.stringify({
        difficulty: 'hard',
        explanation: 'Updated explanation for Rawalpindi Express.'
      })
    });
    const patchedPuzzle = await patchRes.json();
    assert(patchRes.status === 200 && patchedPuzzle.difficulty === 'hard', 'PATCH /api/admin/puzzles/:id updates editorial fields');

    // Reschedule puzzle to a different calendar date via POST /api/admin/puzzles/:id/reschedule
    const rescheduledDate = `2027-07-${Math.floor(Math.random() * 20 + 10)}`;
    const rescheduleRes = await fetch(`${API_BASE}/api/admin/puzzles/${authoredPuzzle.id}/reschedule`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      body: JSON.stringify({ newDate: rescheduledDate })
    });
    const rescheduledData = await rescheduleRes.json();
    assert(rescheduleRes.status === 200 && rescheduledData.scheduled_date === rescheduledDate, 'POST /api/admin/puzzles/:id/reschedule shifts date');

    // 11. Anonymous-First Identity Schema & Google Sub Mapping (AUTH-1)
    const statsRes = await fetch(`${API_BASE}/api/players/${testPlayerId}/stats`);
    const stats = await statsRes.json();
    assert(statsRes.status === 200 && stats.playerId === testPlayerId, 'Player stats returns 200 with correct playerId');
    assert(stats.isAnonymous === true, 'Anonymous player has isAnonymous: true by default');
    assert(stats.googleSub === null, 'Anonymous player has googleSub: null before linking');
    assert(stats.linkedAt === null, 'Anonymous player has linkedAt: null before linking');

    // 12. Google OAuth Token Verification & Account Linking (AUTH-2)
    const invalidAuthRes = await fetch(`${API_BASE}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: 'mock_invalid_token',
        playerId: testPlayerId
      })
    });
    assert(invalidAuthRes.status === 401, 'Invalid Google token rejected with 401 Unauthorized');

    const googleSub = `e2e_google_sub_${Date.now()}`;
    const email = `cricketer_${Date.now()}@example.com`;
    const cred = `mock_google_token_${googleSub}:${email}:E2EPlayer`;

    const linkRes = await fetch(`${API_BASE}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: cred,
        playerId: testPlayerId
      })
    });
    const linkData = await linkRes.json();
    assert(linkRes.status === 200 && linkData.success === true, 'POST /api/auth/google links anonymous account');
    assert(linkData.recovered === false, 'Initial account link sets recovered: false');
    assert(linkData.player.id === testPlayerId, 'Internal playerId preserved as primary key invariant');
    assert(linkData.player.isAnonymous === false, 'Linked player isAnonymous transitions to false');
    assert(linkData.player.googleSub === googleSub, 'Linked player records verified googleSub');
    assert(linkData.player.email === email, 'Linked player records verified email');

    // Cross-device recovery assertion:
    const secondDeviceId = `second_device_${Date.now()}`;
    const recoverRes = await fetch(`${API_BASE}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: cred,
        playerId: secondDeviceId
      })
    });
    const recoverData = await recoverRes.json();
    assert(recoverRes.status === 200 && recoverData.success === true, 'Second device signs in with same Google account');
    assert(recoverData.recovered === true, 'Cross-device sign-in flags recovered: true');
    assert(recoverData.player.id === testPlayerId, 'Second device adopts primary playerId');

  } catch (err) {
    console.error('Fatal E2E error:', err);
    failed++;
  }

  console.log(`\n================================`);
  console.log(`E2E Results: ${passed} passed, ${failed} failed`);
  console.log(`================================\n`);
  process.exit(failed > 0 ? 1 : 0);
}

runE2ETests();
