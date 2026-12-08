import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  applyPlatformBrandSkin,
  getActivePlatformBrandSkins,
  resetPlatformBrandSkin,
} from './brand-skins';
import {
  getPlatformAdConfig,
  setPlatformAdsEnabled,
  updatePlatformAdConfig,
} from './ad-config';
import {
  Env,
  getTodayUTCDate,
  getPuzzleByScheduledDate,
  getPuzzleById,
  getActiveSponsorForPuzzle,
  sanitizePuzzleForPlayer,
  submitGuessAttempt,
  concedePuzzle,
  getPlayerStats,
  updatePlayerProfile,
  resetPlayerStreak,
  createChallenge,
  getChallenge,
  playChallenge,
  getPlayerDuels,
  findGhostMatch,
  getPlayerAchievements,
  syncPlayerAchievements,
  getWeeklyCompetition,
  ensurePlayer,
  getAdminOverview,
  getAdminPuzzles,
  replenishAdminQueue,
  getAdminPipelineLogs,
  updateAdminPuzzle,
  createAdminPuzzle,
  rescheduleAdminPuzzle,
  linkGoogleAccount,
  recordAnalyticsEvent,
  recordAnalyticsBatch,
  getAdminAnalytics,
  getAdminPlayers,
  getSessionState,
  getGrandSlamLeaderboard,
  getCurrentWeekRange,
  issueMigrationToken,
  exchangeMigrationToken,
  getPwaMetrics
} from './db';
import { verifyGoogleToken } from './auth';
import { searchCricketers } from '@crickiq/content';
import { gamesRouter } from './games';
import { walletRouter } from './wallet';
import { roomsRouter } from './rooms/router';
import { scoringRouter, getArcadeLeaderboard, getWeeklyXpLeaderboard } from './scoring';
import { getPlatformAuthConfig, updatePlatformAuthConfig } from './auth-config';


const app = new Hono<{ Bindings: Env }>();

export function getWebAppUrl(env?: Env): string {
  if (env?.WEB_APP_URL) return env.WEB_APP_URL.replace(/\/+$/, '');
  if (env?.APP_DOMAIN) return `https://${env.APP_DOMAIN}`.replace(/\/+$/, '');
  return 'https://play.gamepad.win';
}

// Enable CORS for PWA and Admin
app.use('*', cors({
  origin: (origin) => origin || '*',
  credentials: true,
  allowHeaders: ['Content-Type', 'X-Player-ID', 'X-Player-Nickname', 'Accept-Language', 'Authorization', 'X-Admin-Key'],
  allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS']
}));

// Multi-game platform routes (GridLock and future registered games)
app.route('/api/games', gamesRouter);
app.route('/api/wallet', walletRouter);
app.route('/api/rooms', roomsRouter);
app.route('/api/scores', scoringRouter);


// Root Gateway Handler (Resolves 404 on API domain root)
app.get('/', (c) => {
  const accept = c.req.header('Accept') || '';
  if (accept.includes('text/html')) {
    return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>GAMEPAD.win & CrickIQ API Gateway</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=JetBrains+Mono:wght@400;600&family=Outfit:wght@400;600&display=swap" rel="stylesheet"/>
</head>
<body class="bg-[#050B2B] text-[#dde3ed] font-['Outfit'] min-h-screen p-6 flex flex-col items-center justify-center">
  <div class="max-w-xl w-full bg-[#0B1742] border border-[#26365F] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
    <div class="flex items-center justify-between border-b border-[#26365F] pb-4">
      <div>
        <h1 class="text-2xl font-bold font-['Barlow_Condensed'] uppercase tracking-wider text-white">GAMEPAD.win API Gateway</h1>
        <p class="text-xs font-mono text-[#08BCEB]">Edge Worker Engine • Cloudflare D1</p>
      </div>
      <span class="px-2.5 py-1 rounded-full text-xs font-bold font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">ONLINE v1.2.0</span>
    </div>

    <div class="grid grid-cols-2 gap-3 text-xs font-mono">
      <div class="bg-[#050B2B] p-3 rounded-xl border border-[#26365F]">
        <span class="text-[#AAB7D4] block mb-1">HEALTH</span>
        <span class="text-emerald-400 font-bold">100% OPERATIONAL</span>
      </div>
      <div class="bg-[#050B2B] p-3 rounded-xl border border-[#26365F]">
        <span class="text-[#AAB7D4] block mb-1">DATABASE</span>
        <span class="text-white font-bold">Cloudflare D1 (Global)</span>
      </div>
    </div>

    <div class="space-y-2">
      <h3 class="text-xs font-bold uppercase tracking-wider text-[#FFC21C] font-mono">Core Gateway Endpoints</h3>
      <div class="divide-y divide-[#26365F] text-sm">
        <a href="/api/analytics/pwa?format=html" class="flex items-center justify-between py-2 text-[#08BCEB] hover:text-white transition-colors">
          <span>PWA Install &amp; Uninstall Telemetry</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/api/analytics/pwa ➔</span>
        </a>
        <a href="/api/session" class="flex items-center justify-between py-2 text-[#dde3ed] hover:text-[#08BCEB] transition-colors">
          <span>Consolidated Central Session</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/api/session ➔</span>
        </a>
        <a href="/api/games" class="flex items-center justify-between py-2 text-[#dde3ed] hover:text-[#08BCEB] transition-colors">
          <span>Multi-Game Catalog</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/api/games ➔</span>
        </a>
        <a href="/api/leaderboard/grand-slam" class="flex items-center justify-between py-2 text-[#dde3ed] hover:text-[#08BCEB] transition-colors">
          <span>Grand Slam Leaderboard</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/api/leaderboard/grand-slam ➔</span>
        </a>
        <a href="/health" class="flex items-center justify-between py-2 text-[#dde3ed] hover:text-[#08BCEB] transition-colors">
          <span>API Health Status</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/health ➔</span>
        </a>
        <a href="/api/admin/analytics" class="flex items-center justify-between py-2 text-[#dde3ed] hover:text-[#08BCEB] transition-colors">
          <span>Owner Intelligence &amp; Retention</span>
          <span class="font-mono text-xs text-[#AAB7D4]">/api/admin/analytics ➔</span>
        </a>
      </div>
    </div>

    <div class="pt-2 text-center text-xs text-[#AAB7D4] border-t border-[#26365F]">
      Web Application: <a href="${getWebAppUrl(c.env)}" class="text-[#FFC21C] hover:underline font-bold" target="_blank">GAMEPAD.win</a>
    </div>
  </div>
</body>
</html>`);
  }

  return c.json({
    service: 'GAMEPAD.win & CrickIQ API',
    status: 'healthy',
    version: '1.2.0',
    timeUTC: new Date().toISOString(),
    endpoints: {
      pwaMetrics: '/api/analytics/pwa',
      session: '/api/session',
      games: '/api/games',
      health: '/health',
      analyticsBatch: '/api/analytics/events',
      grandSlamLeaderboard: '/api/leaderboard/grand-slam',
      adminAnalytics: '/api/admin/analytics'
    }
  });
});

// GET /api/analytics/pwa - Real-time PWA install, uninstall, and retention metrics
app.get('/api/analytics/pwa', async (c) => {
  const metrics = await getPwaMetrics(c.env?.DB);
  const format = c.req.query('format');
  const accept = c.req.header('Accept') || '';

  if (format === 'html' || accept.includes('text/html')) {
    const k = metrics.kpis;
    const rows = metrics.recentEvents.map(e => `
      <tr class="border-b border-[#26365F]/60 hover:bg-[#050B2B]/40 transition-colors">
        <td class="py-2.5 px-3 font-mono text-[11px] text-[#AAB7D4] whitespace-nowrap">${e.created_at ? e.created_at.replace('T', ' ').slice(0, 19) : '-'}</td>
        <td class="py-2.5 px-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
            e.event_name === 'pwa_installed' || e.event_name === 'pwa_install_prompt_accepted'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : e.event_name === 'pwa_uninstalled'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
          }">
            ${e.event_name === 'pwa_installed' || e.event_name === 'pwa_install_prompt_accepted' ? 'INSTALLED' : e.event_name === 'pwa_uninstalled' ? 'UNINSTALLED' : 'STANDALONE LAUNCH'}
          </span>
        </td>
        <td class="py-2.5 px-3 font-mono text-xs text-[#dde3ed] font-semibold">${e.player_id}</td>
        <td class="py-2.5 px-3 text-xs text-[#AAB7D4]">${e.payload?.platform || e.payload?.source || e.payload?.reason || '-'}</td>
        <td class="py-2.5 px-3 text-[11px] text-[#AAB7D4] max-w-[260px] truncate" title="${e.user_agent || ''}">${e.user_agent || '-'}</td>
      </tr>
    `).join('');

    return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>PWA Install & Uninstall Telemetry | GAMEPAD.win</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=JetBrains+Mono:wght@400;600&family=Outfit:wght@400;600&display=swap" rel="stylesheet"/>
</head>
<body class="bg-[#050B2B] text-[#dde3ed] font-['Outfit'] min-h-screen p-4 sm:p-8">
  <div class="max-w-6xl mx-auto space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0B1742] p-5 rounded-2xl border border-[#26365F]">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <h1 class="text-2xl font-bold font-['Barlow_Condensed'] uppercase tracking-wider text-white">PWA Install &amp; Uninstall Telemetry</h1>
        </div>
        <p class="text-xs font-mono text-[#08BCEB]">Real-time device lifecycle tracking across Android, iOS &amp; Desktop</p>
      </div>
      <div class="flex items-center gap-3">
        <a href="/api/analytics/pwa" class="px-3 py-1.5 rounded-lg bg-[#050B2B] border border-[#26365F] text-xs font-mono text-[#AAB7D4] hover:text-white transition-colors">JSON View</a>
        <button onclick="window.location.reload()" class="px-3 py-1.5 rounded-lg bg-[#08BCEB] text-[#050B2B] font-bold font-mono text-xs hover:brightness-110 transition-all cursor-pointer">Refresh</button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="bg-[#0B1742] p-4 rounded-xl border border-emerald-500/30 shadow-lg">
        <span class="text-[11px] font-mono text-[#AAB7D4] uppercase block mb-1">Total Installs</span>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-extrabold font-['Barlow_Condensed'] text-emerald-400">${k.totalInstalls}</span>
          <span class="text-xs font-mono text-emerald-300">(${k.uniqueInstalls} players)</span>
        </div>
      </div>

      <div class="bg-[#0B1742] p-4 rounded-xl border border-rose-500/30 shadow-lg">
        <span class="text-[11px] font-mono text-[#AAB7D4] uppercase block mb-1">Total Uninstalls</span>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-extrabold font-['Barlow_Condensed'] text-rose-400">${k.totalUninstalls}</span>
          <span class="text-xs font-mono text-rose-300">(${k.uniqueUninstalls} players)</span>
        </div>
      </div>

      <div class="bg-[#0B1742] p-4 rounded-xl border border-[#08BCEB]/30 shadow-lg">
        <span class="text-[11px] font-mono text-[#AAB7D4] uppercase block mb-1">Net Retained Base</span>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-extrabold font-['Barlow_Condensed'] text-[#08BCEB]">${k.netRetainedInstalls}</span>
          <span class="text-xs font-mono text-cyan-300">${k.retentionPercent}% retention</span>
        </div>
      </div>

      <div class="bg-[#0B1742] p-4 rounded-xl border border-[#FFC21C]/30 shadow-lg">
        <span class="text-[11px] font-mono text-[#AAB7D4] uppercase block mb-1">Standalone Launches</span>
        <div class="flex items-baseline gap-2">
          <span class="text-3xl font-extrabold font-['Barlow_Condensed'] text-[#FFC21C]">${k.standaloneLaunches}</span>
          <span class="text-xs font-mono text-amber-300">(${k.uniqueStandaloneUsers} users)</span>
        </div>
      </div>
    </div>

    <!-- Chronological Event Log -->
    <div class="bg-[#0B1742] rounded-2xl border border-[#26365F] p-5 shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between mb-4 pb-3 border-b border-[#26365F]">
        <h2 class="font-bold text-base uppercase tracking-wider font-['Barlow_Condensed'] text-white">Recent Device Events Log</h2>
        <span class="text-xs font-mono text-[#AAB7D4]">Showing last ${metrics.recentEvents.length} events</span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b border-[#26365F] text-[#AAB7D4] font-mono text-[10px] uppercase tracking-wider">
              <th class="py-2 px-3">Timestamp (UTC)</th>
              <th class="py-2 px-3">Event Type</th>
              <th class="py-2 px-3">Player ID</th>
              <th class="py-2 px-3">Source / Details</th>
              <th class="py-2 px-3">Device / User Agent</th>
            </tr>
          </thead>
          <tbody>
            ${rows.length > 0 ? rows : '<tr><td colspan="5" class="py-8 text-center text-[#AAB7D4] font-mono">No PWA lifecycle events logged yet.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</body>
</html>`);
  }

  return c.json({
    success: true,
    data: metrics
  });
});

// Health check
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    app: 'CrickIQ API',
    version: '1.1.0',
    timeUTC: new Date().toISOString()
  });
});

// GET /api/session - Consolidated central read endpoint powering 100% of client screens
app.get('/api/session', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || 'guest_' + Math.random().toString(36).substring(2, 8);
  const session = await getSessionState(playerId, c.env?.DB);
  return c.json(session);
});

// GET /api/players/search?q=... - Zero latency cricketer autocomplete
app.get('/api/players/search', (c) => {
  const query = c.req.query('q') || '';
  const limit = Math.min(Number(c.req.query('limit') || 8), 20);
  const results = searchCricketers(query, limit);
  return c.json({ results });
});

// GET /api/puzzles/daily - Daily puzzle sanitized with sponsor metadata (NO ANSWERS)
app.get('/api/puzzles/daily', async (c) => {
  const playerId = c.req.header('X-Player-ID') || 'anonymous_guest';
  await ensurePlayer(playerId, c.env?.DB);

  const today = getTodayUTCDate();
  const puzzle = await getPuzzleByScheduledDate(today, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'No daily puzzle scheduled for today' }, 404);
  }

  const sponsor = await getActiveSponsorForPuzzle(puzzle.id, today, c.env?.DB);
  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false, sponsor);
  return c.json(sanitized);
});

// GET /api/puzzles/:id - Specific puzzle sanitized (Restricted to released dates only)
app.get('/api/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const puzzle = await getPuzzleById(id, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'This puzzle has not been released yet' }, 403);
  }

  const sponsor = await getActiveSponsorForPuzzle(puzzle.id, puzzle.scheduled_date, c.env?.DB);
  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false, sponsor);
  return c.json(sanitized);
});

// POST /api/puzzles/:id/attempts - Submit guess attempt
app.post('/api/puzzles/:id/attempts', async (c) => {
  const id = c.req.param('id');
  const playerId = c.req.header('X-Player-ID');

  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const guess = (body.guess || '').trim();
  const timeTakenSeconds = Number(body.timeTakenSeconds || 0);

  if (!guess) {
    return c.json({ error: 'Guess string cannot be empty' }, 400);
  }

  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'Cannot attempt an unreleased puzzle' }, 403);
  }

  try {
    const result = await submitGuessAttempt(
      puzzle,
      playerId,
      guess,
      timeTakenSeconds,
      c.env?.DB,
      false,
      c.env
    );

    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/puzzles/:id/concede - Concede / declare early
app.post('/api/puzzles/:id/concede', async (c) => {
  const id = c.req.param('id');
  const playerId = c.req.header('X-Player-ID');

  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const timeTakenSeconds = Number(body.timeTakenSeconds || 0);

  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'Cannot concede an unreleased puzzle' }, 403);
  }

  try {
    const result = await concedePuzzle(puzzle, playerId, timeTakenSeconds, c.env?.DB, c.env);
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// GET /api/players/:id/stats - Player stats & career averages
app.get('/api/players/:id/stats', async (c) => {
  const playerId = c.req.param('id');
  const stats = await getPlayerStats(playerId, c.env?.DB);
  return c.json(stats);
});

// GET /api/auth/config - Public live Google Auth config (managed in Platform Admin / D1, never exposes secret)
app.get('/api/auth/config', async (c) => {
  const authConfig = await getPlatformAuthConfig(c.env?.DB, c.env);
  return c.json({
    googleAuthEnabled: authConfig.googleAuthEnabled,
    googleClientId: authConfig.googleAuthEnabled ? authConfig.googleClientId : '',
    requireGoogleAuthForScores: authConfig.requireGoogleAuthForScores,
  });
});

// POST /api/auth/google - Verify Google ID token and link or recover player account (AUTH-2)
app.post('/api/auth/google', async (c) => {
  const authConfig = await getPlatformAuthConfig(c.env?.DB, c.env);
  if (!authConfig.googleAuthEnabled) {
    return c.json({ error: 'Google Sign-In is currently disabled by administrator.' }, 503);
  }

  const body = await c.req.json().catch(() => ({}));
  const credential = (body.credential || '').trim();
  const playerId = (body.playerId || c.req.header('X-Player-ID') || '').trim();

  if (!credential) {
    return c.json({ error: 'Google credential is required' }, 400);
  }

  if (!playerId) {
    return c.json({ error: 'playerId is required' }, 400);
  }

  const tokenPayload = await verifyGoogleToken(credential, c.env, authConfig.googleClientId);
  if (!tokenPayload || !tokenPayload.sub) {
    return c.json({ error: 'Invalid Google credential' }, 401);
  }

  try {
    const player = await linkGoogleAccount(
      playerId,
      {
        googleSub: tokenPayload.sub,
        email: tokenPayload.email,
        avatarUrl: tokenPayload.picture,
        nickname: tokenPayload.name
      },
      c.env?.DB
    );

    const isRecovered = player.id !== playerId;
    const stats = await getPlayerStats(player.id, c.env?.DB);

    return c.json({
      success: true,
      recovered: isRecovered,
      player: {
        id: player.id,
        nickname: player.nickname,
        preferredLanguage: player.preferredLanguage,
        eloRating: player.eloRating,
        isAnonymous: false,
        googleSub: player.googleSub,
        email: player.email,
        avatarUrl: player.avatarUrl,
        linkedAt: player.linkedAt
      },
      stats
    });
  } catch (err: any) {
    return c.json({ error: err.message || 'Failed to link Google account' }, 500);
  }
});

// PATCH /api/players/:id - Update player profile (nickname, preferredLanguage)
app.patch('/api/players/:id', async (c) => {
  const playerId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  if (body.nickname !== undefined) {
    const trimmed = String(body.nickname).trim();
    if (trimmed.length < 2) {
      return c.json({ error: 'Nickname must be at least 2 characters.' }, 400);
    }
    body.nickname = trimmed.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16);
  }
  const updated = await updatePlayerProfile(playerId, body, c.env?.DB);
  return c.json(updated);
});

// POST /api/player/reset-streak or POST /api/players/:id/reset-streak
app.post('/api/player/reset-streak', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const playerId = c.req.header('X-Player-ID') || body?.playerId || c.req.query('playerId');
  if (!playerId) {
    return c.json({ error: 'Player ID required' }, 400);
  }
  const result = await resetPlayerStreak(playerId, c.env?.DB);
  return c.json({ success: true, ...result });
});

app.post('/api/players/:id/reset-streak', async (c) => {
  const playerId = c.req.param('id');
  const result = await resetPlayerStreak(playerId, c.env?.DB);
  return c.json({ success: true, ...result });
});

// GET /api/competitions/weekly - Weekly competition leaderboard & prizes
app.get('/api/competitions/weekly', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId');
  const weekly = await getWeeklyCompetition(playerId, c.env?.DB);
  return c.json(weekly);
});

// GET /api/players/:id/duels - List 1v1 record and active duels
app.get('/api/players/:id/duels', async (c) => {
  const playerId = c.req.param('id');
  const duels = await getPlayerDuels(playerId, c.env?.DB);
  return c.json(duels);
});

// GET /api/players/:id/achievements - List persistent achievements & trophies
app.get('/api/players/:id/achievements', async (c) => {
  const playerId = c.req.param('id');
  const achievements = await getPlayerAchievements(playerId, c.env?.DB);
  return c.json({ playerId, achievements });
});

// POST /api/kids/awards/sync - Idempotently syncs client-earned awards to server record
app.post('/api/kids/awards/sync', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const awardIds = Array.isArray(body.awardIds) ? body.awardIds : (body.awardId ? [body.awardId] : []);
  const sourceGame = body.sourceGame || 'learn';

  const result = await syncPlayerAchievements(playerId, awardIds, sourceGame, c.env?.DB);
  return c.json(result);
});

// POST /api/matchmaking/find - Instant 1v1 Ghost Replay Matchmaking
app.post('/api/matchmaking/find', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const gameId = body.gameId || body.game_id || 'gridlock';

  if (!['gridlock', 'minefield', 'codebreak', 'crickiq'].includes(gameId)) {
    return c.json({ error: 'Invalid gameId for matchmaking' }, 400);
  }

  const result = await findGhostMatch(gameId, playerId, c.env?.DB);
  return c.json(result);
});

// POST /api/challenges - Create 1v1 friend challenge across all games
app.post('/api/challenges', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const { puzzleId, gameId, challengeDate, score, attempts } = body;

  const challenge = await createChallenge(
    {
      puzzleId: puzzleId || (gameId === 'crickiq' ? 'today' : undefined),
      gameId: gameId || 'crickiq',
      challengeDate: challengeDate || getTodayUTCDate(),
      score,
      attempts
    },
    playerId,
    score,
    attempts,
    c.env?.DB
  );

  const resolvedGameId = challenge.gameId || 'crickiq';
  const webAppUrl = getWebAppUrl(c.env);
  const shareUrl = `${webAppUrl}/duels?duel=${challenge.code}`;
  const shareText = resolvedGameId === 'gridlock'
    ? `GAMEPAD.win GridLock Duel: I solved today's GridLock path! Can you beat my time? Duel me here: ${shareUrl}`
    : resolvedGameId === 'minefield'
    ? `GAMEPAD.win Minefield Duel: I cleared the Minefield with 0 faults! Can you survive? Duel me here: ${shareUrl}`
    : resolvedGameId === 'codebreak'
    ? `GAMEPAD.win CodeBreak Duel: I cracked today's secret code! Can you break it in fewer attempts? Duel me here: ${shareUrl}`
    : `GAMEPAD.win 1v1 Duel: Can you beat my score on today's puzzle? Duel me here: ${shareUrl}`;

  return c.json({
    ...challenge,
    shareUrl,
    shareText
  });
});

// GET /api/challenges/:code - Retrieve challenge details
app.get('/api/challenges/:code', async (c) => {
  const code = c.req.param('code');
  const challenge = await getChallenge(code, c.env?.DB);

  if (!challenge) {
    return c.json({ error: 'Challenge not found' }, 404);
  }

  const gameId = challenge.gameId || 'crickiq';
  let puzzleDate = challenge.challengeDate || getTodayUTCDate();
  let category: string | undefined = undefined;

  if (gameId === 'crickiq' && challenge.puzzleId) {
    const puzzle = await getPuzzleById(challenge.puzzleId, c.env?.DB);
    if (puzzle) {
      puzzleDate = puzzle.scheduled_date;
      category = puzzle.category;
    }
  }

  return c.json({
    code: challenge.code,
    gameId,
    puzzleId: challenge.puzzleId,
    puzzleDate,
    category,
    durationSeconds: challenge.durationSeconds || 0,
    opponentDurationSeconds: challenge.opponentDurationSeconds || null,
    creatorId: challenge.creatorId,
    creatorNickname: challenge.creatorNickname,
    creatorScore: challenge.creatorScore,
    creatorAttempts: challenge.creatorAttempts,
    opponentId: challenge.opponentId,
    opponentNickname: challenge.opponentNickname,
    opponentScore: challenge.opponentScore,
    opponentAttempts: challenge.opponentAttempts,
    winnerId: challenge.winnerId,
    status: challenge.status,
    shareUrl: `${getWebAppUrl(c.env)}/duels?duel=${challenge.code}`
  });
});

// POST /api/challenges/:code/play - Play opponent's turn in duel
app.post('/api/challenges/:code/play', async (c) => {
  const code = c.req.param('code');
  const opponentId = c.req.header('X-Player-ID');
  if (!opponentId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const { score, attempts, durationSeconds } = body;

  try {
    const resolved = await playChallenge(code, opponentId, score, attempts, durationSeconds, c.env?.DB);
    return c.json(resolved);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// GET /api/leaderboard - Canonical 3-Tab Leaderboard (Daily Puzzles, Arcade High Scores, Weekly All-Stars XP)
app.get('/api/leaderboard', async (c) => {
  const game = (c.req.query('game') || 'all').toLowerCase();
  const date = c.req.query('date') || getTodayUTCDate();
  const timeframe = (c.req.query('timeframe') || 'daily').toLowerCase();
  const playerId = c.req.header('X-Player-ID');

  // 0. Arcade High Scores Leaderboard (Weekly or All-Time)
  if (timeframe === 'arcade' || ['brickit', 'galaxy-invaders', 'cosmic-dash'].includes(game)) {
    const arcadeGame = ['brickit', 'galaxy-invaders', 'cosmic-dash'].includes(game) ? game : 'galaxy-invaders';
    const arcadeScope = c.req.query('scope') === 'alltime' || timeframe === 'alltime' ? 'alltime' : 'weekly';
    const data = await getArcadeLeaderboard({ gameId: arcadeGame, timeframe: arcadeScope }, c.env?.DB);
    return c.json({
      timeframe: 'arcade',
      scope: arcadeScope,
      game: arcadeGame,
      title: 'Arcade Hall of Fame',
      entries: data.entries,
      podium: data.podium,
    });
  }

  // 1. Weekly All-Stars XP Leaderboard (Unified Cross-Genre XP)
  if (timeframe === 'weekly-xp' || (timeframe === 'weekly' && (game === 'all' || game === 'grand_slam'))) {
    const xpData = await getWeeklyXpLeaderboard({ requesterPlayerId: playerId }, c.env?.DB);
    return c.json({
      timeframe: 'weekly',
      game: 'all',
      title: 'Weekly All-Stars XP',
      weekKey: xpData.weekKey,
      entries: xpData.entries,
      podium: xpData.podium,
      userRank: xpData.userRank,
    });
  }

  // 1b. Individual game weekly leaderboard (Google-authenticated players only)
  if (timeframe === 'weekly') {
    const db = c.env?.DB;
    const week = getCurrentWeekRange();
    if (db) {
      const rows = await db.prepare(
        `SELECT s.player_id, pl.nickname, SUM(s.score) AS totalScore,
                SUM(s.duration_seconds) AS durationSeconds, COUNT(s.id) AS solvesCount
         FROM game_sessions s
         JOIN players pl ON pl.id = s.player_id
         WHERE s.game_id = ? AND s.challenge_date >= ? AND s.challenge_date <= ? AND s.status = 'completed' AND s.score > 0
           AND pl.google_sub IS NOT NULL AND pl.is_anonymous = 0
         GROUP BY s.player_id
         ORDER BY totalScore DESC, durationSeconds ASC LIMIT 50`
      ).bind(game, week.startDate, week.endDate).all<any>();

      const entries = (rows.results || []).map((r, i) => ({
        rank: i + 1,
        nickname: r.nickname || 'Player',
        score: r.totalScore,
        durationSeconds: r.durationSeconds,
        isBot: false
      }));
      return c.json({ timeframe: 'weekly', game, entries, podium: entries.slice(0, 3) });
    }
    return c.json({ timeframe: 'weekly', game, entries: [], podium: [] });
  }

  // 2. All-Time Standings
  if (timeframe === 'alltime') {
    const db = c.env?.DB;
    if (db) {
      const whereClause = (game === 'all' || game === 'grand_slam') ? '' : 'WHERE s.game_id = ?';
      const stmt = db.prepare(
        `SELECT s.player_id, pl.nickname, SUM(s.score) AS totalScore,
                COUNT(s.id) AS solvesCount, SUM(s.duration_seconds) AS durationSeconds
         FROM game_sessions s
         LEFT JOIN players pl ON pl.id = s.player_id
         ${whereClause ? whereClause + ' AND' : 'WHERE'} s.status = 'completed' AND s.score > 0
         GROUP BY s.player_id
         ORDER BY totalScore DESC, durationSeconds ASC LIMIT 50`
      );
      const rows = (game === 'all' || game === 'grand_slam') ? await stmt.all<any>() : await stmt.bind(game).all<any>();
      const entries = (rows.results || []).map((r, i) => ({
        rank: i + 1,
        nickname: r.nickname || (r.player_id.startsWith('bot_') ? `Bot ${r.player_id.slice(4, 9)}` : 'Player'),
        score: r.totalScore,
        durationSeconds: r.durationSeconds,
        isBot: Boolean(r.player_id.startsWith('bot_'))
      }));
      return c.json({ timeframe: 'alltime', game, entries });
    }
    return c.json({ timeframe: 'alltime', game, entries: [] });
  }

  // 3. Daily Grand Slam
  if (game === 'all' || game === 'grand_slam') {
    const data = await getGrandSlamLeaderboard(date, playerId, c.env?.DB);
    return c.json(data);
  }

  // Single game delegations
  if (game === 'crickiq') {
    const db = c.env?.DB;
    if (db) {
      const rows = await db.prepare(
        `SELECT r.player_id, pl.nickname, r.score, r.attempts_count as attemptsCount, r.time_taken_seconds as durationSeconds
         FROM daily_results r
         JOIN puzzles p ON p.id = r.puzzle_id
         JOIN players pl ON pl.id = r.player_id
         WHERE p.scheduled_date = ? AND r.status = 'WON'
         ORDER BY r.score DESC, r.time_taken_seconds ASC LIMIT 50`
      ).bind(date).all<any>();
      const entries = (rows.results || []).map((r, i) => ({
        rank: i + 1,
        nickname: r.nickname || 'Player',
        score: r.score,
        attemptsCount: r.attemptsCount,
        durationSeconds: r.durationSeconds,
        isBot: Boolean(r.player_id.startsWith('bot_'))
      }));
      return c.json({ date, game: 'crickiq', title: 'CrickIQ Daily Wicket', entries });
    }
    return c.json({
      date,
      game: 'crickiq',
      entries: []
    });
  }

  // Other individual games: gridlock, minefield, codebreak, target-six, floodit, sweepit, merge-rush, circuit-run
  const db = c.env?.DB;
  if (db) {
    const rows = await db.prepare(
      `SELECT s.player_id, pl.nickname, s.score, s.duration_seconds AS durationSeconds, s.completed_at AS completedAt
       FROM game_sessions s
       JOIN players pl ON pl.id = s.player_id
       WHERE s.game_id = ? AND s.challenge_date = ? AND s.status = 'completed' AND s.score > 0
         AND pl.google_sub IS NOT NULL AND pl.is_anonymous = 0
       ORDER BY s.score DESC, s.duration_seconds ASC, s.completed_at ASC LIMIT 50`
    ).bind(game, date).all<any>();
    const entries = (rows.results || []).map((r, i) => ({
      rank: i + 1,
      nickname: r.nickname || 'Player',
      score: r.score,
      durationSeconds: r.durationSeconds,
      isBot: false
    }));
    return c.json({ date, game, entries, podium: entries.slice(0, 3) });
  }

  return c.json({ date, game, entries: [] });
});

// GET /api/leaderboard/daily - Backward compatibility endpoint
app.get('/api/leaderboard/daily', async (c) => {
  const date = c.req.query('date') || getTodayUTCDate();
  const playerId = c.req.header('X-Player-ID');
  const data = await getGrandSlamLeaderboard(date, playerId, c.env?.DB);
  return c.json(data);
});

// ==========================================
// FIRST-PARTY ANALYTICS INGESTION API
// ==========================================

// POST /api/analytics/events - Batch or single event ingestion
app.post('/api/analytics/events', async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const userAgent = c.req.header('User-Agent') || '';

    // Handle batch of events
    if (Array.isArray(body.events)) {
      const sanitized = body.events.map((e: any) => ({
        event_name: String(e.event_name || e.name || '').trim(),
        player_id: String(e.player_id || e.playerId || c.req.header('X-Player-ID') || 'anonymous_guest').trim(),
        session_id: e.session_id ? String(e.session_id) : undefined,
        puzzle_id: e.puzzle_id ? String(e.puzzle_id) : undefined,
        payload: e.payload || {},
        url: e.url ? String(e.url) : undefined,
        user_agent: userAgent
      }));

      const res = await recordAnalyticsBatch(sanitized, c.env?.DB);
      return c.json({ success: true, count: res.count });
    }

    // Single event
    const eventName = String(body.event_name || body.name || '').trim();
    if (!eventName) {
      return c.json({ error: 'event_name is required' }, 400);
    }

    const playerId = String(body.player_id || body.playerId || c.req.header('X-Player-ID') || 'anonymous_guest').trim();

    const record = await recordAnalyticsEvent({
      event_name: eventName,
      player_id: playerId,
      session_id: body.session_id ? String(body.session_id) : undefined,
      puzzle_id: body.puzzle_id ? String(body.puzzle_id) : undefined,
      payload: body.payload || {},
      url: body.url ? String(body.url) : undefined,
      user_agent: userAgent
    }, c.env?.DB);

    return c.json({ success: true, id: record.id });
  } catch (err: any) {
    return c.json({ error: err.message || 'Failed to record analytics' }, 500);
  }
});

// ==========================================
// ADMIN OPERATIONS CONSOLE API (ADM-1)
// ==========================================

const DEFAULT_ADMIN_EMAIL = 'amr.shah@gmail.com';
const DEFAULT_ADMIN_KEY = 'crickiq-admin-secret-2026';

function extractAdminToken(c: any): string {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const xAdminKey = c.req.header('X-Admin-Key');
  if (xAdminKey) {
    return xAdminKey.trim();
  }
  return '';
}

// POST /api/admin/auth/verify - Verify admin access token & username/email
app.post('/api/admin/auth/verify', async (c) => {
  const configuredKey = c.env?.ADMIN_KEY || c.env?.ADMIN_TOKEN || DEFAULT_ADMIN_KEY;
  const configuredEmail = (c.env?.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).toLowerCase();
  let token = extractAdminToken(c);
  let email = '';

  const body = await c.req.json().catch(() => ({}));
  if (!token) {
    token = (body.token || body.key || body.password || '').trim();
  }
  if (body.email || body.username) {
    email = (body.email || body.username || '').trim().toLowerCase();
  }

  // If email is explicitly provided, verify it matches
  if (email && email !== configuredEmail && email !== 'admin@gamespad.internal' && email !== 'admin@crickiq.internal') {
    return c.json({ authenticated: false, error: 'Invalid admin email or username' }, 401);
  }

  if (token && token === configuredKey) {
    return c.json({
      authenticated: true,
      role: 'admin',
      user: email || configuredEmail,
      verifiedAt: new Date().toISOString()
    });
  }

  return c.json({ authenticated: false, error: 'Invalid admin credentials' }, 401);
});

// GET /api/brand-skin - Public read of active platform brand skins (cached in isolate)
app.get('/api/brand-skin', async (c) => {
  const brandSkins = await getActivePlatformBrandSkins(c.env?.DB);
  c.header('Cache-Control', 'public, max-age=30');
  return c.json(brandSkins);
});

// GET /api/config/ads - Public read of live platform ad configuration (edge-cached 30s)
app.get('/api/config/ads', async (c) => {
  const adConfig = await getPlatformAdConfig(c.env?.DB);
  c.header('Cache-Control', 'public, max-age=30');
  return c.json(adConfig);
});

// GET /api/config/ads.txt - Dynamic ads.txt managed from Admin Console
app.get('/api/config/ads.txt', async (c) => {
  const adConfig = await getPlatformAdConfig(c.env?.DB);
  c.header('Content-Type', 'text/plain; charset=utf-8');
  c.header('Cache-Control', 'public, max-age=60');
  return c.body(adConfig.adsTxt || '# GAMEPAD.win ads.txt');
});

// Admin Authentication Guard Middleware
app.use('/api/admin/*', async (c, next) => {
  if (c.req.path === '/api/admin/auth/verify') {
    return next();
  }

  const configuredKey = c.env?.ADMIN_KEY || c.env?.ADMIN_TOKEN || DEFAULT_ADMIN_KEY;
  const token = extractAdminToken(c);

  if (!token || token !== configuredKey) {
    return c.json({ error: 'Unauthorized: Valid admin authentication token required' }, 401);
  }

  return next();
});

// POST /api/admin/brand-skin/apply - Admin-guarded platform-wide brand skin publish
app.post('/api/admin/brand-skin/apply', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON payload' }, 400);
  }
  try {
    const brandSkins = await applyPlatformBrandSkin(c.env?.DB, body);
    return c.json({ ok: true, brandSkins });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to apply brand skin' }, 400);
  }
});

// POST /api/admin/brand-skin/reset - Admin-guarded revert to factory default styling
app.post('/api/admin/brand-skin/reset', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const slot = body?.slot === 'dark' || body?.slot === 'light' || body?.slot === 'default' ? body.slot : undefined;
  const brandSkins = await resetPlatformBrandSkin(c.env?.DB, slot);
  return c.json({ ok: true, brandSkins });
});

// GET /api/admin/auth-config - Admin live read of Google Auth & Score Persistence settings
app.get('/api/admin/auth-config', async (c) => {
  const authConfig = await getPlatformAuthConfig(c.env?.DB, c.env, {
    bypassCache: true,
    includeSecretStatus: true,
  });
  return c.json({ ok: true, authConfig });
});

// PUT /api/admin/auth-config - Admin live update of Google Auth Client ID & score persistence policy
app.put('/api/admin/auth-config', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON payload' }, 400);
  }
  try {
    const authConfig = await updatePlatformAuthConfig(c.env?.DB, c.env, body);
    return c.json({ ok: true, authConfig });
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : 'Failed to update auth config' },
      400
    );
  }
});

// GET /api/admin/ads - Admin live uncached read of platform ad configuration
app.get('/api/admin/ads', async (c) => {
  const adConfig = await getPlatformAdConfig(c.env?.DB, { bypassCache: true });
  return c.json({ ok: true, adConfig });
});

// PUT /api/admin/ads - Admin full/partial update of platform ad configuration
app.put('/api/admin/ads', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON payload' }, 400);
  }
  try {
    const adConfig = await updatePlatformAdConfig(c.env?.DB, body);
    return c.json({ ok: true, adConfig });
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Failed to update ad config' }, 400);
  }
});

// POST /api/admin/ads/pause - 1-click instant global ad pause kill-switch
app.post('/api/admin/ads/pause', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const adConfig = await setPlatformAdsEnabled(
    c.env?.DB,
    false,
    typeof body?.updatedBy === 'string' ? body.updatedBy : 'admin',
    typeof body?.notes === 'string' ? body.notes : undefined
  );
  return c.json({ ok: true, adConfig });
});

// POST /api/admin/ads/resume - 1-click instant global ad resume
app.post('/api/admin/ads/resume', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const adConfig = await setPlatformAdsEnabled(
    c.env?.DB,
    true,
    typeof body?.updatedBy === 'string' ? body.updatedBy : 'admin',
    typeof body?.notes === 'string' ? body.notes : undefined
  );
  return c.json({ ok: true, adConfig });
});

// GET /api/admin/overview - Real queue metrics, coverage and health
app.get('/api/admin/overview', async (c) => {
  const overview = await getAdminOverview(c.env?.DB);
  return c.json(overview);
});

// GET /api/admin/players - List players and linked Google accounts
app.get('/api/admin/players', async (c) => {
  const filter = (c.req.query('filter') || 'all') as any;
  const limit = Math.min(Number(c.req.query('limit') || 100), 200);
  const players = await getAdminPlayers({ filter, limit }, c.env?.DB);
  return c.json({ players });
});

// GET /api/admin/analytics - Comprehensive owner intelligence, funnel & retention
app.get('/api/admin/analytics', async (c) => {
  const analytics = await getAdminAnalytics(c.env?.DB);
  return c.json(analytics);
});

// GET /api/admin/puzzles - Paginated / filtered puzzle queue with complete admin metadata
app.get('/api/admin/puzzles', async (c) => {
  const status = c.req.query('status') || undefined;
  const q = c.req.query('q') || undefined;
  const puzzles = await getAdminPuzzles({ status, query: q }, c.env?.DB);

  return c.json({
    puzzles,
    total: puzzles.length,
    retrievedAt: new Date().toISOString()
  });
});

// GET /api/admin/puzzles/:id - Fetch single puzzle with full hints and aliases
app.get('/api/admin/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: `Puzzle not found: ${id}` }, 404);
  }
  return c.json(puzzle);
});

// POST /api/admin/puzzles - Author a new puzzle
app.post('/api/admin/puzzles', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const created = await createAdminPuzzle(body, c.env?.DB);
    return c.json(created, 201);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// PATCH /api/admin/puzzles/:id - Update puzzle editorial details, hints, or status
app.patch('/api/admin/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  try {
    const updated = await updateAdminPuzzle(id, body, c.env?.DB);
    return c.json(updated);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/admin/puzzles/:id/reschedule - Reschedule puzzle to a different calendar date
app.post('/api/admin/puzzles/:id/reschedule', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const newDate = (body.newDate || body.scheduled_date || '').trim();
  if (!newDate) {
    return c.json({ error: 'Missing newDate in request body' }, 400);
  }

  try {
    const rescheduled = await rescheduleAdminPuzzle(id, newDate, c.env?.DB);
    return c.json(rescheduled);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/admin/replenish - Trigger queue verification & replenishment with audit logging
app.post('/api/admin/replenish', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const triggerType = body.triggerType || 'manual_admin';
  const triggeredBy = body.triggeredBy || 'admin@gamespad.internal';
  const result = await replenishAdminQueue({ triggerType, triggeredBy }, c.env?.DB);
  return c.json(result);
});

// GET /api/admin/logs - Pipeline execution and replenishment audit logs
app.get('/api/admin/logs', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') || 20), 100);
  const logs = await getAdminPipelineLogs(limit, c.env?.DB);
  return c.json({
    logs,
    total: logs.length,
    retrievedAt: new Date().toISOString()
  });
});


// ==========================================
// MULTI-GAME PLATFORM ADMINISTRATION
// ==========================================

app.get('/api/admin/games', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const rows = await db.prepare(
    'SELECT id, slug, name, description, version, contract_version AS contractVersion, mode, status, display_order AS displayOrder, created_at AS createdAt, updated_at AS updatedAt FROM games ORDER BY display_order, name'
  ).all();
  return c.json({ games: rows.results || [] });
});

app.patch('/api/admin/games/:id/status', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const status = body.status;
  if (!['draft', 'active', 'disabled'].includes(status)) {
    return c.json({ error: 'Status must be draft, active or disabled.' }, 400);
  }
  const now = new Date().toISOString();
  const result = await db.prepare('UPDATE games SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, now, id).run();
  if (!(result.meta?.changes || 0)) return c.json({ error: 'Game not found.' }, 404);
  return c.json({ success: true, id, status, updatedAt: now });
});

app.get('/api/admin/games/analytics', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const summary = await db.prepare(`
    SELECT g.id AS gameId, g.name, g.status,
           COUNT(s.id) AS sessionsStarted,
           COALESCE(SUM(CASE WHEN s.status = 'completed' THEN 1 ELSE 0 END), 0) AS sessionsCompleted,
           COALESCE(SUM(CASE WHEN s.status = 'abandoned' THEN 1 ELSE 0 END), 0) AS sessionsAbandoned,
           COUNT(DISTINCT s.player_id) AS uniquePlayers,
           ROUND(AVG(CASE WHEN s.status = 'completed' THEN s.duration_seconds END), 1) AS averageDurationSeconds,
           MAX(s.created_at) AS lastSessionAt,
           (SELECT COALESCE(MAX(current_streak), 0) FROM game_player_stats gps WHERE gps.game_id = g.id) AS bestCurrentStreak,
           (SELECT COALESCE(MAX(max_streak), 0) FROM game_player_stats gps WHERE gps.game_id = g.id) AS recordStreak,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_viewed' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = g.id) AS gameViews,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_shared' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = g.id) AS gameShares
      FROM games g
      LEFT JOIN game_sessions s ON s.game_id = g.id
     GROUP BY g.id, g.name, g.status
     ORDER BY g.display_order, g.name
  `).all();
  const daily = await db.prepare(`
    SELECT game_id AS gameId, challenge_date AS date,
           COUNT(*) AS sessionsStarted,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS sessionsCompleted,
           COUNT(DISTINCT player_id) AS uniquePlayers,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_viewed' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = game_sessions.game_id AND substr(ae.created_at, 1, 10) = game_sessions.challenge_date) AS gameViews
      FROM game_sessions
     WHERE challenge_date >= date('now', '-29 days')
     GROUP BY game_id, challenge_date
     ORDER BY challenge_date DESC
  `).all();
  return c.json({ games: summary.results || [], daily: daily.results || [], generatedAt: new Date().toISOString() });
});

// ==========================================
// TOKENIZED IDENTITY MIGRATION API (Phase 06 Step 5)
// ==========================================

// POST /api/migration/token - Issues a single-use, origin-bound migration token
app.post('/api/migration/token', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const targetOrigin = body.targetOrigin || getWebAppUrl(c.env);
  const tokenData = issueMigrationToken(playerId, targetOrigin);

  return c.json({
    token: tokenData.token,
    targetOrigin: tokenData.targetOrigin,
    expiresAt: tokenData.expiresAt,
    expiresInSeconds: tokenData.expiresInSeconds,
    migrationUrl: `${tokenData.targetOrigin}/?migrationToken=${tokenData.token}`
  });
});

// POST /api/migration/exchange - Atomically consumes token and returns player identity
app.post('/api/migration/exchange', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const token = body.token;
  if (!token) {
    return c.json({ error: 'Missing token in request body' }, 400);
  }

  const result = exchangeMigrationToken(token);
  if (!result.valid) {
    return c.json({ error: result.error }, 400);
  }

  return c.json({
    success: true,
    playerId: result.playerId
  });
});

export { GamepadRoomDO } from './rooms/gamepad-room';
export default app;
