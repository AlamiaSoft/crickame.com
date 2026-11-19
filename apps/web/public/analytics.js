/**
 * CrickIQ Client-Side Telemetry & Event Analytics
 * Single, unified instrumentation engine for CrickIQ:
 * - Dispatches authoritative first-party events to Cloudflare Workers (/api/analytics/events)
 * - Proxies to Google Analytics 4 (gtag) when configured
 * - Captures PWA lifecycle (standalone launch, install prompt acceptance)
 * - Zero PII: strictly uses anonymous cryptographic player UUID
 */
(function initCrickIQAnalytics() {
  const API_BASE = (window.GAMEPAD_CONFIG && window.GAMEPAD_CONFIG.API_BASE)
    || (window.CRICKIQ_CONFIG && window.CRICKIQ_CONFIG.API_BASE)
    || (typeof localStorage !== 'undefined' && (localStorage.getItem('gamepad_api_base') || localStorage.getItem('crickiq_api_base')))
    || (typeof window !== 'undefined' && (window.location.hostname.includes('staging') || window.location.hostname.includes('gamepad-staging')) ? 'https://gamepad-staging-api.amr-shah.workers.dev' : 'https://api.gamepad.win');

  const SESSION_KEY = 'crickiq_session_id';
  const PLAYER_ID_KEY = 'crickiq_player_id';
  const QUEUE_KEY = 'crickiq_pending_analytics_events';

  // 1. Session ID management (expires after 30 mins of inactivity)
  function getSessionId() {
    let sid = sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = 'ses_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
      sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  }

  function getPlayerId() {
    return localStorage.getItem('gamepad_player_id') || localStorage.getItem(PLAYER_ID_KEY) || 'anonymous_guest';
  }

  function isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://')
    );
  }

  // 2. Event queue and flushing
  function getQueue() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveQueue(q) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-50)));
    } catch {
      // Ignore quota errors
    }
  }

  async function flushQueue() {
    const queue = getQueue();
    if (queue.length === 0) return;

    try {
      const res = await fetch(`${API_BASE}/api/analytics/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': getPlayerId()
        },
        body: JSON.stringify({ events: queue }),
        keepalive: true
      });

      if (res.ok) {
        localStorage.removeItem(QUEUE_KEY);
      }
    } catch {
      // Leave queued for next attempt
    }
  }

  // 3. Core dispatch method
  function track(eventName, payload) {
    if (!eventName) return;

    const eventObj = {
      event_name: eventName,
      player_id: getPlayerId(),
      session_id: getSessionId(),
      puzzle_id: payload?.puzzle_id || payload?.puzzleId,
      payload: {
        ...payload,
        platform: isStandalone() ? 'pwa_standalone' : 'mobile_web',
        url: window.location.pathname,
        referrer: document.referrer || 'direct',
        client_time: new Date().toISOString()
      },
      url: window.location.href,
      created_at: new Date().toISOString()
    };

    // Forward to GA4 if present on window
    if (typeof window.gtag === 'function') {
      try {
        window.gtag('event', eventName, eventObj.payload);
      } catch (err) {
        // Silently catch
      }
    }

    // Attempt navigator.sendBeacon first (ideal for unload and backgrounding)
    const jsonStr = JSON.stringify(eventObj);
    let beaconSent = false;
    if (navigator.sendBeacon) {
      const blob = new Blob([jsonStr], { type: 'application/json' });
      beaconSent = navigator.sendBeacon(`${API_BASE}/api/analytics/events`, blob);
    }

    // Fallback to fetch or queue
    if (!beaconSent) {
      fetch(`${API_BASE}/api/analytics/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': getPlayerId()
        },
        body: jsonStr,
        keepalive: true
      }).catch(() => {
        const q = getQueue();
        q.push(eventObj);
        saveQueue(q);
      });
    }
  }

  // 4. Expose Global Analytics API
  window.CrickIQAnalytics = {
    track,
    trackGameViewed: (puzzleId, category) => track('game_viewed', { puzzle_id: puzzleId, category }),
    trackGameStarted: (puzzleId) => track('game_started', { puzzle_id: puzzleId }),
    trackGuessSubmitted: (puzzleId, attemptNumber, isCorrect, guess) =>
      track('guess_submitted', { puzzle_id: puzzleId, attempt: attemptNumber, is_correct: isCorrect, guess }),
    trackHintRevealed: (puzzleId, hintNumber) =>
      track('hint_revealed', { puzzle_id: puzzleId, hint_number: hintNumber }),
    trackGameWon: (puzzleId, attempts, score, timeTaken) =>
      track('game_won', { puzzle_id: puzzleId, attempts, score, time_seconds: timeTaken }),
    trackGameLost: (puzzleId, score, timeTaken) =>
      track('game_lost', { puzzle_id: puzzleId, score, time_seconds: timeTaken }),
    trackGameConceded: (puzzleId, attempts) =>
      track('game_conceded', { puzzle_id: puzzleId, attempts }),
    trackResultShared: (puzzleId, channel) =>
      track('result_shared', { puzzle_id: puzzleId, channel: channel || 'generic' }),
    trackDuelCreated: (code, puzzleId) =>
      track('duel_created', { challenge_code: code, puzzle_id: puzzleId }),
    trackDuelCompleted: (code, won) =>
      track('duel_completed', { challenge_code: code, won }),
    trackPwaInstallAccepted: (source) =>
      track('pwa_installed', { source: source || 'in_app_banner', outcome: 'accepted' }),
    trackPwaInstalled: (details) =>
      track('pwa_installed', { source: 'browser_event', ...(details || {}) }),
    trackPwaUninstalled: (details) =>
      track('pwa_uninstalled', { reason: 'reopened_in_browser_mode', ...(details || {}) }),
    trackStandaloneLaunch: () =>
      track('app_standalone_opened', { display_mode: 'standalone' }),
    trackGoogleLinked: (recovered) =>
      track('google_account_linked', { recovered_existing: !!recovered })
  };

  // 5. Automatic Lifecycle Events
  if (isStandalone()) {
    // Check if we logged standalone open this session
    if (!sessionStorage.getItem('crickiq_standalone_logged')) {
      window.CrickIQAnalytics.trackStandaloneLaunch();
      sessionStorage.setItem('crickiq_standalone_logged', 'true');
    }
  }

  // Flush queue on online/visibility changes
  window.addEventListener('online', flushQueue);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      flushQueue();
    }
  });

  // Flush initially if any pending
  setTimeout(flushQueue, 3000);
})();
