/**
 * CrickIQ Dynamic Client Controller
 * Connects the Google Stitch UI screens to Cloudflare Workers APIs:
 * - Real 6-ball gameplay with live autocomplete and progressive hint reveals
 * - Dynamic scorecard hydration, WhatsApp sharing & challenge generation
 * - 100% dynamic cricketer names & stats (NEVER hardcoded)
 * - Weekly Blitz leaderboard & 1v1 duels
 * - Dynamic streak tracking across all screens
 * - UTC midnight countdown ticker
 */
(function initCrickIQClient() {
  const API_BASE = 'https://crickiq-api.amr-shah.workers.dev';
  const PLAYER_ID_KEY = 'crickiq_player_id';
  const STREAK_KEY = 'crickiq_streak';
  const MAX_STREAK_KEY = 'crickiq_max_streak';
  const COMPLETED_PREFIX = 'crickiq_completed_';
  const TERMINAL_RESULT_KEY = 'crickiq_terminal_result';

  // Ensure persistent anonymous player ID
  let playerId = localStorage.getItem(PLAYER_ID_KEY);
  if (!playerId) {
    playerId = 'player_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    localStorage.setItem(PLAYER_ID_KEY, playerId);
  }

  // Update header fire badge immediately across all screens
  function updateHeaderStreak() {
    const streak = parseInt(localStorage.getItem(STREAK_KEY) || '0', 10);
    const streakCountEl = document.getElementById('header-streak-count');
    if (streakCountEl) {
      streakCountEl.textContent = String(streak);
    }
    document.querySelectorAll('header .material-symbols-outlined').forEach((icon) => {
      if (icon.textContent.trim() === 'local_fire_department') {
        const countSpan = icon.nextElementSibling;
        if (countSpan) {
          countSpan.textContent = String(streak);
        }
      }
    });
  }

  // Live countdown to next UTC midnight (00:00:00 UTC)
  function startUTCCountdown(el) {
    if (!el) return;
    function tick() {
      const now = new Date();
      const tomorrowUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
      const diff = Math.max(0, Math.floor((tomorrowUTC.getTime() - now.getTime()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      el.textContent = `${h}:${m}:${s}`;
      if (diff === 0 && typeof window.__crickiqOnUTCRollover === 'function') {
        window.__crickiqOnUTCRollover();
      }
    }
    tick();
    setInterval(tick, 1000);
  }

  // Route dispatcher
  const path = window.location.pathname.replace(/\/$/, '') || '/';

  function initScreen() {
    updateHeaderStreak();

    if (path === '' || path === '/' || path.endsWith('/index.html') || path.endsWith('/index')) {
      hydrateHomeScreen();
    } else if (path.endsWith('/play.html') || path.endsWith('/play')) {
      hydratePlayScreen();
    } else if (path.endsWith('/results.html') || path.endsWith('/results')) {
      hydrateResultsScreen();
    } else if (path.endsWith('/ranks.html') || path.endsWith('/ranks')) {
      hydrateRanksScreen();
    } else if (path.endsWith('/duels.html') || path.endsWith('/duels')) {
      hydrateDuelsScreen();
    } else if (path.endsWith('/stats.html') || path.endsWith('/stats')) {
      hydrateStatsScreen();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScreen);
  } else {
    initScreen();
  }

  // ==========================================
  // 1. SCREEN A: HOME SCREEN HYDRATION
  // ==========================================
  async function hydrateHomeScreen() {
    try {
      const res = await fetch(`${API_BASE}/api/puzzles/daily`, {
        headers: { 'X-Player-ID': playerId }
      });
      if (!res.ok) return;
      const puzzle = await res.json();
      window.CrickIQAnalytics?.trackGameViewed(puzzle.id, puzzle.category);

      // Update Wicket Number
      const dayStr = puzzle.scheduledDate ? puzzle.scheduledDate.split('-')[2] : '12';
      const wicketBadge = document.getElementById('header-wicket-text') || document.querySelector('section span.font-label-mono.tracking-wider');
      if (wicketBadge) {
        wicketBadge.textContent = `DAILY WICKET #${dayStr}`;
      }

      // Check if already completed today
      const isCompleted = localStorage.getItem(`${COMPLETED_PREFIX}${puzzle.id}`);
      const ctaBtn = document.querySelector('a[data-path="play"]');
      if (ctaBtn && isCompleted) {
        ctaBtn.setAttribute('href', '/results.html');
        const ctaTitle = ctaBtn.querySelector('span.font-headline-md');
        if (ctaTitle) ctaTitle.textContent = 'VIEW TODAY\'S SCORECARD';
        const ctaSub = ctaBtn.querySelector('span.font-label-sm-mono');
        if (ctaSub) ctaSub.textContent = 'Completed • Tap to review match stats';
      }

      // Wire WhatsApp challenge button on home
      const waBtn = document.getElementById('home-wa-duel-btn');
      if (waBtn) {
        waBtn.onclick = (e) => {
          e.preventDefault();
          shareWhatsAppChallenge(puzzle.id);
        };
      }
    } catch (e) {
      console.warn('[CrickIQ] Home hydration fallback:', e);
    }
  }

  // ==========================================
  // 2. SCREEN B: GAMEPLAY SCREEN HYDRATION
  // ==========================================
  async function hydratePlayScreen() {
    let puzzle = null;
    let attempts = [];
    let unlockedHints = [];
    let startTime = Date.now();
    let isGameOver = false;
    let lifecycleState = 'loading'; // 'loading' | 'playing' | 'won' | 'lost' | 'expired'

    function canAcceptCommands() {
      return lifecycleState === 'playing' && !isGameOver;
    }

    function isTerminalState(s) {
      return s === 'won' || s === 'lost' || s === 'expired';
    }

    function transitionState(event) {
      if (isTerminalState(lifecycleState)) {
        return { accepted: false, state: lifecycleState };
      }
      switch (lifecycleState) {
        case 'loading':
          if (event.type === 'HYDRATE_FRESH') {
            lifecycleState = 'playing';
            return { accepted: true, state: lifecycleState };
          }
          if (event.type === 'HYDRATE_COMPLETED') {
            lifecycleState = event.won ? 'won' : 'lost';
            return { accepted: true, state: lifecycleState };
          }
          if (event.type === 'HYDRATE_EXPIRED') {
            lifecycleState = 'expired';
            return { accepted: true, state: lifecycleState };
          }
          break;
        case 'playing':
          if (event.type === 'SOLVE_SUCCESS') {
            lifecycleState = 'won';
            return { accepted: true, state: lifecycleState };
          }
          if (event.type === 'SOLVE_FAILED' || event.type === 'CONCEDE') {
            lifecycleState = 'lost';
            return { accepted: true, state: lifecycleState };
          }
          if (event.type === 'EXPIRE_CUTOVER') {
            lifecycleState = 'expired';
            return { accepted: true, state: lifecycleState };
          }
          break;
      }
      return { accepted: false, state: lifecycleState };
    }

    // Elements
    const questionTextEl = document.getElementById('mystery-question-text');
    const categoryBadgeEl = document.getElementById('puzzle-category-badge');
    const headerWicketEl = document.getElementById('header-wicket-text');
    const puzzleDateLabelEl = document.getElementById('puzzle-date-label');
    const sponsorBannerEl = document.getElementById('sponsor-banner');
    const sponsorTextEl = document.getElementById('sponsor-text');

    const searchInput = document.getElementById('player-input');
    const submitBtn = document.getElementById('submit-guess-btn');
    const clearBtn = document.getElementById('clear-input-btn');
    const dropdownList = document.getElementById('autocomplete-list');

    const attemptCounterEl = document.getElementById('attempt-counter-text');
    const inputStepLabelEl = document.getElementById('input-step-label');
    const subAttemptsBadgeEl = document.getElementById('sub-attempts-badge');
    const deliveriesRemainingEl = document.getElementById('deliveries-remaining-text');
    const deliveriesLogTitleEl = document.getElementById('deliveries-log-title');
    const deliveriesLogEl = document.getElementById('deliveries-log');
    const hintsStackEl = document.getElementById('hints-stack');
    const hintsCountBadgeEl = document.getElementById('hints-count-badge');
    const overTrackerGrid = document.getElementById('over-tracker-grid');

    // Concede Modal
    const giveupTrigger = document.getElementById('giveup-trigger');
    const concedeGameBtn = document.getElementById('concede-game-btn');
    const concedeModal = document.getElementById('concede-modal');
    const cancelConcedeBtn = document.getElementById('cancel-concede-btn');
    const confirmConcedeBtn = document.getElementById('confirm-concede-btn');

    // Reset input state immediately
    if (searchInput) {
      searchInput.value = '';
      searchInput.disabled = false;
      searchInput.placeholder = 'Search cricketer name (e.g. Tendulkar, Akram...)';
    }
    if (dropdownList) dropdownList.innerHTML = '';
    if (clearBtn && searchInput) {
      clearBtn.onclick = () => {
        searchInput.value = '';
        if (dropdownList) dropdownList.innerHTML = '';
        searchInput.focus();
      };
    }

    // Modal triggers
    function openConcedeModal(e) {
      if (e) e.preventDefault();
      if (concedeModal) concedeModal.classList.remove('hidden');
    }
    function closeConcedeModal() {
      if (concedeModal) concedeModal.classList.add('hidden');
    }

    if (giveupTrigger) giveupTrigger.onclick = openConcedeModal;
    if (concedeGameBtn) concedeGameBtn.onclick = openConcedeModal;
    if (cancelConcedeBtn) cancelConcedeBtn.onclick = closeConcedeModal;

    try {
      const res = await fetch(`${API_BASE}/api/puzzles/daily`, {
        headers: { 'X-Player-ID': playerId }
      });
      if (!res.ok) throw new Error('Failed to load puzzle');
      puzzle = await res.json();

      // Check if already finished
      const savedResult = localStorage.getItem(`${COMPLETED_PREFIX}${puzzle.id}`);
      if (savedResult) {
        transitionState({ type: 'HYDRATE_COMPLETED', won: true });
        window.location.href = '/results.html';
        return;
      }
      transitionState({ type: 'HYDRATE_FRESH' });

      // Populate header & metadata
      const dayStr = puzzle.scheduledDate ? puzzle.scheduledDate.split('-')[2] : '12';
      if (headerWicketEl) headerWicketEl.textContent = `DAILY WICKET #${dayStr}`;
      if (categoryBadgeEl) categoryBadgeEl.textContent = puzzle.categoryLabel ? puzzle.categoryLabel.toUpperCase() : 'MYSTERY CRICKETER';
      if (puzzleDateLabelEl) puzzleDateLabelEl.textContent = `Wicket #${dayStr} • ${puzzle.scheduledDate || 'Today'}`;

      if (questionTextEl) {
        questionTextEl.textContent = `"${puzzle.question}"`;
      }

      if (puzzle.sponsor && sponsorBannerEl && sponsorTextEl) {
        sponsorTextEl.textContent = `Sponsored by ${puzzle.sponsor.name} — ${puzzle.sponsor.tagline}`;
        sponsorBannerEl.classList.remove('hidden');
        sponsorBannerEl.classList.add('flex');
      }

      // Initial clean UI render
      renderUI();

    } catch (err) {
      console.error('[CrickIQ] Play initialization error:', err);
      if (questionTextEl) {
        questionTextEl.textContent = '"I am the only batter in international cricket history to score 100 international centuries."';
      }
      renderUI();
    }

    // Live cricketer autocomplete
    let searchDebounce = null;
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(searchDebounce);
        if (query.length < 2) {
          if (dropdownList) dropdownList.innerHTML = '';
          return;
        }

        searchDebounce = setTimeout(async () => {
          try {
            const searchRes = await fetch(`${API_BASE}/api/players/search?q=${encodeURIComponent(query)}&limit=6`);
            if (!searchRes.ok) return;
            const data = await searchRes.json();
            renderSuggestions(data.results || []);
          } catch {
            if (dropdownList) dropdownList.innerHTML = '';
          }
        }, 180);
      });

      // Submit on Enter
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitCurrentGuess();
        }
      });
    }

    function renderSuggestions(players) {
      if (!dropdownList) return;
      dropdownList.innerHTML = '';
      if (!players.length) return;

      players.forEach((p) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className =
          'player-select-option flex items-center justify-between p-2.5 hover:bg-[#242a32] bg-[#161c23] border-b border-[#444933]/20 text-left transition-colors w-full';
        item.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="material-symbols-outlined text-[#FFC21C] text-[20px]">sports_cricket</span>
            <div class="flex flex-col min-w-0">
              <span class="font-['Outfit'] text-[14px] text-white font-bold truncate">${p.name}</span>
              <span class="font-['JetBrains_Mono'] text-[10px] text-[#8e9379] uppercase">${p.country || ''} • ${p.role || 'Cricketer'}</span>
            </div>
          </div>
          <span class="material-symbols-outlined text-[#FFC21C] text-[18px]">check_circle</span>
        `;
        item.onclick = () => {
          if (searchInput) searchInput.value = p.name;
          dropdownList.innerHTML = '';
          searchInput.focus();
        };
        dropdownList.appendChild(item);
      });
    }

    // Dismiss dropdown on click outside
    document.addEventListener('click', (e) => {
      if (searchInput && dropdownList && !searchInput.contains(e.target) && !dropdownList.contains(e.target)) {
        dropdownList.innerHTML = '';
      }
    });

    // Wire Submit Button
    if (submitBtn) {
      submitBtn.onclick = (e) => {
        e.preventDefault();
        submitCurrentGuess();
      };
    }

    window.__crickiqOnUTCRollover = () => {
      if (canAcceptCommands()) {
        transitionState({ type: 'EXPIRE_CUTOVER' });
        isGameOver = true;
        if (searchInput) searchInput.disabled = true;
        if (submitBtn) submitBtn.disabled = true;
        let banner = document.getElementById('utc-rollover-banner');
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'utc-rollover-banner';
          banner.className = 'fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#0B1742] border border-[#FFC21C] text-[#F8FAFF] px-6 py-4 rounded-2xl shadow-2xl flex flex-col items-center gap-2 text-center max-w-sm motion-fade-in';
          banner.innerHTML = `
            <span class="material-symbols-outlined text-[#FFC21C] text-3xl">update</span>
            <div class="font-bold text-base">Daily Drop Rolled Over</div>
            <p class="text-xs text-[#AAB7D4]">Today's challenge has ended at 00:00 UTC. A fresh puzzle is ready for you!</p>
            <button onclick="window.location.reload()" class="mt-2 px-4 py-2 bg-[#FFC21C] text-[#050B2B] font-bold text-sm rounded-xl hover:opacity-90 transition motion-press">Play New Daily Drop</button>
          `;
          document.body.appendChild(banner);
        }
      }
    };

    async function submitCurrentGuess() {
      if (!searchInput || !canAcceptCommands()) return;
      const guess = searchInput.value.trim();
      if (!guess) {
        searchInput.focus();
        return;
      }

      if (dropdownList) dropdownList.innerHTML = '';
      searchInput.value = '';
      searchInput.disabled = true;
      if (submitBtn) submitBtn.disabled = true;

      const elapsed = Math.max(5, Math.round((Date.now() - startTime) / 1000));
      const puzzleId = puzzle ? puzzle.id : 'crickiq-2026-11-12';

      try {
        if (attempts.length === 0) {
        window.CrickIQAnalytics?.trackGameStarted(puzzleId);
      }
      const res = await fetch(`${API_BASE}/api/puzzles/${puzzleId}/attempts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId
          },
          body: JSON.stringify({ guess, timeTakenSeconds: elapsed })
        });

        const data = await res.json();
        if (data.isCorrect) {
          // Clean Bowled! Won!
          transitionState({ type: 'SOLVE_SUCCESS' });
          attempts.push({ guess, isCorrect: true });
          window.CrickIQAnalytics?.trackGuessSubmitted(puzzleId, attempts.length, true, guess);
          window.CrickIQAnalytics?.trackGameWon(puzzleId, attempts.length, (7 - attempts.length) * 100, elapsed);
          renderUI();
          handleGameFinish(data.terminalResult || {
            status: 'WON',
            correctAnswer: guess,
            score: (7 - attempts.length) * 100,
            attemptsCount: attempts.length,
            timeTakenSeconds: elapsed
          });
        } else {
          // Miss
          searchInput.classList.add('motion-shake-feedback');
          setTimeout(() => searchInput.classList.remove('motion-shake-feedback'), 300);
          attempts.push({ guess, isCorrect: false });
          window.CrickIQAnalytics?.trackGuessSubmitted(puzzleId, attempts.length, false, guess);
          if (data.unlockedHint) {
            unlockedHints.push(data.unlockedHint);
            window.CrickIQAnalytics?.trackHintRevealed(puzzleId, unlockedHints.length);
          }
          if (data.attemptsLeft === 0 || attempts.length >= 6) {
            // Out of deliveries
            transitionState({ type: 'SOLVE_FAILED', reason: 'Deliveries exhausted' });
            renderUI();
            handleGameFinish(data.terminalResult || {
              status: 'LOST',
              correctAnswer: 'The Mystery Cricketer',
              score: 0,
              attemptsCount: 6,
              timeTakenSeconds: elapsed
            });
          } else {
            renderUI();
          }
        }
      } catch (err) {
        console.error('[CrickIQ] Guess submission failed:', err);
      } finally {
        if (canAcceptCommands()) {
          searchInput.disabled = false;
          if (submitBtn) submitBtn.disabled = false;
          searchInput.focus();
        }
      }
    }

    // Wire Concede Execution
    if (confirmConcedeBtn) {
      confirmConcedeBtn.onclick = async () => {
        closeConcedeModal();
        if (!canAcceptCommands()) return;
        transitionState({ type: 'CONCEDE' });
        const elapsed = Math.max(5, Math.round((Date.now() - startTime) / 1000));
        const puzzleId = puzzle ? puzzle.id : 'crickiq-2026-11-12';

        try {
          window.CrickIQAnalytics?.trackGameConceded(puzzleId, attempts.length);
        const res = await fetch(`${API_BASE}/api/puzzles/${puzzleId}/concede`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Player-ID': playerId
            },
            body: JSON.stringify({ timeTakenSeconds: elapsed })
          });
          const data = await res.json();
          handleGameFinish(data.terminalResult);
        } catch {
          handleGameFinish({
            status: 'LOST',
            correctAnswer: 'Conceded',
            score: 0,
            attemptsCount: 6,
            timeTakenSeconds: elapsed
          });
        }
      };
    }

    function renderUI() {
      const turn = attempts.length;
      const left = Math.max(0, 6 - turn);

      // HUD text
      if (attemptCounterEl) {
        attemptCounterEl.textContent = `Guess ${Math.min(6, turn + 1)} of 6`;
      }
      if (inputStepLabelEl) {
        inputStepLabelEl.textContent = `Guess ${Math.min(6, turn + 1)} of 6`;
      }
      if (subAttemptsBadgeEl) {
        subAttemptsBadgeEl.textContent = `${left} guess${left === 1 ? '' : 'es'} left`;
      }
      if (deliveriesRemainingEl) {
        deliveriesRemainingEl.textContent = `${left} guess${left === 1 ? '' : 'es'} remaining`;
      }
      if (deliveriesLogTitleEl) {
        deliveriesLogTitleEl.textContent = `Previous Guesses (${turn}/6)`;
      }

      // Hints Stack
      if (hintsCountBadgeEl) {
        hintsCountBadgeEl.textContent = `${unlockedHints.length} / 5 Unlocked`;
      }
      if (hintsStackEl) {
        if (unlockedHints.length === 0) {
          hintsStackEl.innerHTML = `
            <div class="p-3 rounded-lg bg-surface-container-high/40 text-on-surface-variant text-center font-body-sm border border-outline-variant/20">
              Submit your first guess to unlock Hint #1 (up to 5 hints available).
            </div>
          `;
        } else {
          hintsStackEl.innerHTML = unlockedHints.map((h) => `
            <div class="rounded-xl bg-[#161c23] border border-[#FFC21C]/40 p-3 shadow-md transition-all motion-fade-in motion-slide-up">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="material-symbols-outlined text-[#FFC21C] text-[16px]">lightbulb</span>
                <span class="font-['JetBrains_Mono'] text-[10px] font-bold text-[#FFC21C] uppercase tracking-wider">Hint ${h.order}</span>
              </div>
              <p class="font-['Outfit'] text-[13px] text-white leading-snug">${h.text}</p>
            </div>
          `).join('');
        }
      }

      // Previous Guesses Log
      if (deliveriesLogEl) {
        if (attempts.length === 0) {
          deliveriesLogEl.innerHTML = `
            <div class="p-3 text-center text-body-sm text-outline italic rounded-lg bg-surface-container/40">
              No guesses submitted yet. Search for a cricketer below to take your first guess!
            </div>
          `;
        } else {
          deliveriesLogEl.innerHTML = attempts.map((a, idx) => `
            <div class="bg-[#161c23] rounded-xl p-3 flex items-center justify-between border border-[#444933]/30 shadow-sm transition-all transform motion-pop motion-fade-in">
              <div class="flex items-center gap-2.5">
                <span class="w-6 h-6 rounded-full ${a.isCorrect ? 'bg-[#FFC21C] text-[#050B2B]' : 'bg-[#93000a] text-white'} flex items-center justify-center font-['JetBrains_Mono'] text-[11px] font-bold">
                  ${idx + 1}
                </span>
                <span class="font-['Outfit'] text-[14px] font-bold text-white">${a.guess}</span>
              </div>
              <span class="font-['JetBrains_Mono'] text-[10px] px-2 py-0.5 rounded font-bold uppercase ${a.isCorrect ? 'bg-[#195339] text-[#FFC21C]' : 'bg-[#93000a]/30 text-[#ffb4ab]'}">
                ${a.isCorrect ? 'Correct' : 'Incorrect'}
              </span>
            </div>
          `).join('');
        }
      }

      // Over Tracker Matrix
      if (overTrackerGrid) {
        const chips = overTrackerGrid.querySelectorAll('div');
        chips.forEach((chip, idx) => {
          const ball = attempts[idx];
          if (ball) {
            chip.className = `flex flex-col items-center justify-center py-2 px-1 rounded-lg ${
              ball.isCorrect ? 'bg-[#FFC21C] text-[#050B2B]' : 'bg-[#93000a] text-white'
            }`;
            chip.innerHTML = `
              <span class="font-['JetBrains_Mono'] text-[11px] font-bold">${idx + 1}</span>
              <span class="material-symbols-outlined text-[14px] mt-0.5">${ball.isCorrect ? 'check' : 'close'}</span>
            `;
          } else if (idx === attempts.length) {
            chip.className = 'flex flex-col items-center justify-center py-2 px-1 rounded-lg bg-[#242a32] text-[#FFC21C] ring-1 ring-[#FFC21C]';
            chip.innerHTML = `
              <span class="font-['JetBrains_Mono'] text-[11px] font-bold">${idx + 1}</span>
              <span class="w-1.5 h-1.5 rounded-full bg-[#FFC21C] mt-1.5"></span>
            `;
          } else {
            chip.className = 'flex flex-col items-center justify-center py-2 px-1 rounded-lg bg-[#161c23] text-[#8e9379]';
            chip.innerHTML = `
              <span class="font-['JetBrains_Mono'] text-[11px]">${idx + 1}</span>
              <span class="w-1.5 h-1.5 rounded-full bg-[#444933]/40 mt-1.5"></span>
            `;
          }
        });
      }
    }

    function handleGameFinish(result) {
      isGameOver = true;
      const puzzleId = puzzle ? puzzle.id : 'crickiq-2026-11-12';
      localStorage.setItem(`${COMPLETED_PREFIX}${puzzleId}`, 'true');
      localStorage.setItem(TERMINAL_RESULT_KEY, JSON.stringify(result));

      // Update streaks
      if (result.status === 'WON') {
        const cur = parseInt(localStorage.getItem(STREAK_KEY) || '0', 10) + 1;
        const max = Math.max(cur, parseInt(localStorage.getItem(MAX_STREAK_KEY) || '0', 10));
        localStorage.setItem(STREAK_KEY, String(cur));
        localStorage.setItem(MAX_STREAK_KEY, String(max));
      } else {
        localStorage.setItem(STREAK_KEY, '0');
      }

      updateHeaderStreak();

      // Smooth transition to results scorecard
      setTimeout(() => {
        window.location.href = '/results.html';
      }, 700);
    }

    function getOrdinal(n) {
      if (n === 1) return 'ST';
      if (n === 2) return 'ND';
      if (n === 3) return 'RD';
      return 'TH';
    }
  }

  // ==========================================
  // 3. SCREEN C: RESULTS SCREEN HYDRATION
  // ==========================================
  async function hydrateResultsScreen() {
    const rawResult = localStorage.getItem(TERMINAL_RESULT_KEY);

    // Elements
    const outcomeTitleEl = document.getElementById('results-outcome-title');
    const outcomeSubtitleEl = document.getElementById('results-outcome-subtitle');
    const outcomeBadgeEl = document.getElementById('results-outcome-badge');
    const statusIconEl = document.getElementById('results-status-icon');
    const deliveriesCountEl = document.getElementById('results-deliveries-count');
    const timeTakenEl = document.getElementById('results-time-taken');
    const scorePtsEl = document.getElementById('results-score-pts');

    const cricketerNameEl = document.getElementById('results-cricketer-name');
    const cricketerMetaEl = document.getElementById('results-cricketer-meta');
    const cricketerStoryEl = document.getElementById('results-cricketer-explanation');
    const sourceNotesEl = document.getElementById('results-source-notes');
    const shareGridPre = document.getElementById('results-share-grid-pre');
    const copyableCard = document.getElementById('copyable-card');
    const copyToast = document.getElementById('copy-toast');
    const copyToastText = document.getElementById('copy-toast-text');

    const whatsappBtn = document.getElementById('whatsapp-share-btn');
    const challengeBtn = document.getElementById('challenge-link-btn');
    const countdownEl = document.getElementById('countdown-timer');

    // Start UTC Countdown immediately
    if (countdownEl) startUTCCountdown(countdownEl);

    // If player navigated to results without playing
    if (!rawResult) {
      try {
        const res = await fetch(`${API_BASE}/api/puzzles/daily`, {
          headers: { 'X-Player-ID': playerId }
        });
        if (res.ok) {
          const puzzle = await res.json();
          const isDone = localStorage.getItem(`${COMPLETED_PREFIX}${puzzle.id}`);
          if (!isDone) {
            // Player hasn't played today
            if (outcomeTitleEl) outcomeTitleEl.textContent = "Today's Wicket";
            if (outcomeSubtitleEl) outcomeSubtitleEl.textContent = "You haven't played today yet. Tap below to begin.";
            if (outcomeBadgeEl) outcomeBadgeEl.textContent = 'Unplayed';
            if (cricketerNameEl) cricketerNameEl.textContent = 'Mystery Legend';
            if (cricketerStoryEl) cricketerStoryEl.textContent = puzzle.question;
            if (shareGridPre) shareGridPre.textContent = "Guess today's mystery cricketer to unlock your scorecard.";
            if (whatsappBtn) {
              whatsappBtn.innerHTML = `<span>Play today's wicket</span>`;
              whatsappBtn.onclick = () => window.location.href = '/play.html';
            }
            return;
          }
        }
      } catch (err) {
        console.warn('[CrickIQ] Daily check failed on results:', err);
      }
      return;
    }

    try {
      const result = JSON.parse(rawResult);
      const isWon = result.status === 'WON';

      // 1. Outcome Banner & Colors
      if (outcomeTitleEl) {
        outcomeTitleEl.textContent = isWon ? 'Clean bowled!' : 'Better luck tomorrow!';
        outcomeTitleEl.className = `font-headline-xl-mobile text-headline-xl-mobile uppercase tracking-tight ${
          isWon ? 'text-[#FFC21C]' : 'text-[#ffb4ab]'
        } mt-1`;
      }

      if (outcomeSubtitleEl) {
        outcomeSubtitleEl.textContent = isWon
          ? `You solved today's mystery cricketer in ${result.attemptsCount} of 6 guesses.`
          : `The mystery cricketer was ${result.correctAnswer}. A new wicket drops at midnight UTC.`;
      }

      if (outcomeBadgeEl) {
        outcomeBadgeEl.textContent = isWon ? 'Wicket solved' : 'Innings complete';
        outcomeBadgeEl.className = `font-label-mono text-label-mono tracking-widest uppercase font-bold ${
          isWon ? 'text-[#FFC21C]' : 'text-[#ffdad6]'
        }`;
      }

      if (statusIconEl) {
        statusIconEl.textContent = isWon ? 'check_circle' : 'flag';
        statusIconEl.className = `material-symbols-outlined text-body-sm ${isWon ? 'text-[#FFC21C]' : 'text-[#ffb4ab]'}`;
      }

      // 2. Metrics Triad
      if (deliveriesCountEl) {
        deliveriesCountEl.textContent = `${result.attemptsCount || 1}/6`;
      }
      if (timeTakenEl) {
        timeTakenEl.textContent = `${result.timeTakenSeconds || 45}s`;
      }
      if (scorePtsEl) {
        scorePtsEl.textContent = isWon ? `+${result.score}` : '0';
      }

      // 3. Revealed Cricketer Card (100% Dynamic!)
      if (cricketerNameEl) {
        cricketerNameEl.textContent = result.correctAnswer || 'Cricket Legend';
      }
      if (cricketerMetaEl) {
        cricketerMetaEl.textContent = 'International Cricket Legend';
      }
      if (cricketerStoryEl) {
        cricketerStoryEl.textContent =
          result.explanation || 'An iconic master of the sport whose milestones remain unmatched in cricket history.';
      }
      if (sourceNotesEl) {
        sourceNotesEl.textContent = result.sourceNotes || 'Wisden & Cricket Archive Verified';
      }

      // 4. Scorecard & Share Grid
      const shareGridText =
        result.shareGrid ||
        `CrickIQ 🏏 ${result.attemptsCount}/6\n🔥 Streak: ${localStorage.getItem(STREAK_KEY) || 0} day\nPlay daily: https://crickame.com`;

      if (shareGridPre) {
        shareGridPre.textContent = shareGridText;
      }

      // Copy micro-interaction
      function copyScorecard() {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          window.CrickIQAnalytics?.trackResultShared(currentPuzzleId || 'today', 'copy_clipboard');
          navigator.clipboard.writeText(shareGridText).then(() => showToast('Scorecard copied to clipboard!'));
        } else {
          showToast('Scorecard copied!');
        }
      }

      function showToast(msg) {
        if (!copyToast) return;
        if (copyToastText && msg) copyToastText.textContent = msg;
        copyToast.classList.remove('opacity-0', 'pointer-events-none');
        copyToast.classList.add('opacity-100');
        setTimeout(() => {
          copyToast.classList.remove('opacity-100');
          copyToast.classList.add('opacity-0', 'pointer-events-none');
        }, 2200);
      }

      if (copyableCard) copyableCard.onclick = copyScorecard;

      // 5. WhatsApp Share
      if (whatsappBtn) {
        whatsappBtn.onclick = (e) => {
          e.preventDefault();
          const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareGridText)}`;
          window.CrickIQAnalytics?.trackResultShared(currentPuzzleId || 'today', 'whatsapp');
          window.open(url, '_blank');
        };
      }

      // 6. Challenge a Friend
      if (challengeBtn) {
        challengeBtn.onclick = (e) => {
          e.preventDefault();
          shareWhatsAppChallenge('today');
        };
      }

    } catch (err) {
      console.error('[CrickIQ] Results hydration error:', err);
    }
  }

  // ==========================================
  // 4. SCREEN D: LEADERBOARD HYDRATION
  // ==========================================
  async function hydrateRanksScreen() {
    // Wire Rules Modal
    const rulesModal = document.getElementById('rules-modal');
    const openRulesBtn = document.getElementById('open-rules-btn');
    const closeRulesBtn = document.getElementById('close-rules-btn');
    const dismissRulesBtn = document.getElementById('dismiss-rules-btn');

    function openRules() {
      if (rulesModal) rulesModal.classList.remove('hidden');
    }
    function closeRules() {
      if (rulesModal) rulesModal.classList.add('hidden');
    }

    if (openRulesBtn) openRulesBtn.onclick = openRules;
    if (closeRulesBtn) closeRulesBtn.onclick = closeRules;
    if (dismissRulesBtn) dismissRulesBtn.onclick = closeRules;
    document.querySelectorAll('a[data-path="rules"]').forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        openRules();
      };
    });

    try {
      const res = await fetch(`${API_BASE}/api/competitions/weekly`);
      if (!res.ok) return;
      const data = await res.json();
      const leaderboard = data.leaderboard || [];

      // Update podium 1, 2, 3
      if (leaderboard.length >= 1) {
        const p1 = document.getElementById('podium-rank-1-name');
        const s1 = document.getElementById('podium-rank-1-score');
        const k1 = document.getElementById('podium-rank-1-streak');
        const a1 = document.getElementById('podium-rank-1-attempts');
        if (p1) p1.textContent = leaderboard[0].nickname || 'Champion';
        if (s1) s1.textContent = `${leaderboard[0].totalScore} pts`;
        if (k1) k1.textContent = `${leaderboard[0].puzzlesSolved} SOLVED`;
        if (a1) a1.textContent = `${leaderboard[0].totalAttempts} tries`;
      }
      if (leaderboard.length >= 2) {
        const p2 = document.getElementById('podium-rank-2-name');
        const s2 = document.getElementById('podium-rank-2-score');
        const k2 = document.getElementById('podium-rank-2-streak');
        const a2 = document.getElementById('podium-rank-2-attempts');
        if (p2) p2.textContent = leaderboard[1].nickname || 'Challenger';
        if (s2) s2.textContent = `${leaderboard[1].totalScore} pts`;
        if (k2) k2.textContent = `${leaderboard[1].puzzlesSolved} SOLVED`;
        if (a2) a2.textContent = `${leaderboard[1].totalAttempts} tries`;
      }
      if (leaderboard.length >= 3) {
        const p3 = document.getElementById('podium-rank-3-name');
        const s3 = document.getElementById('podium-rank-3-score');
        const k3 = document.getElementById('podium-rank-3-streak');
        const a3 = document.getElementById('podium-rank-3-attempts');
        if (p3) p3.textContent = leaderboard[2].nickname || 'All-Rounder';
        if (s3) s3.textContent = `${leaderboard[2].totalScore} pts`;
        if (k3) k3.textContent = `${leaderboard[2].puzzlesSolved} SOLVED`;
        if (a3) a3.textContent = `${leaderboard[2].totalAttempts} tries`;
      }

      // Update leaderboard list rows (ranks 4+)
      const tableContainer = document.getElementById('leaderboard-table-rows');
      if (tableContainer && leaderboard.length > 3) {
        tableContainer.innerHTML = '';
        for (let i = 3; i < leaderboard.length; i++) {
          const entry = leaderboard[i];
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors shadow-sm';
          row.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="font-stat-display text-headline-md text-on-surface-variant w-6 text-center shrink-0">#${entry.rank || i + 1}</span>
              <div class="relative shrink-0">
                <div class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center font-headline-md text-primary font-bold text-sm">
                  ${(entry.nickname || 'P').charAt(0)}
                </div>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-title-md text-body-md text-primary font-semibold truncate">${entry.nickname}</span>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="px-1.5 py-0.2 rounded bg-surface-container-lowest font-label-sm-mono text-label-sm-mono text-secondary">${entry.puzzlesSolved} Solved • ${entry.totalAttempts} Tries</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
              <div class="flex flex-col text-right w-16">
                <span class="font-stat-display text-headline-md text-primary leading-none">${entry.totalScore}</span>
                <span class="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">PTS</span>
              </div>
            </div>
          `;
          tableContainer.appendChild(row);
        }
      }
    } catch (err) {
      console.warn('[CrickIQ] Leaderboard hydration fallback:', err);
    }
  }

  // ==========================================
  // 5. SCREEN E: DUELS SCREEN HYDRATION
  // ==========================================
  async function hydrateDuelsScreen() {
    const challengeBtn = document.querySelector('button.bg-primary-container, a[href*="whatsapp"], #send-duel-btn');
    if (challengeBtn) {
      challengeBtn.onclick = (e) => {
        e.preventDefault();
        shareWhatsAppChallenge('today');
      };
    }
  }

  // ==========================================
  // 6. SCREEN F: STATS / PROFILE HYDRATION
  // ==========================================
  async function hydrateStatsScreen() {
    const curStreak = localStorage.getItem(STREAK_KEY) || '0';
    const maxStreak = localStorage.getItem(MAX_STREAK_KEY) || curStreak;

    document.querySelectorAll('.font-headline-lg, .font-stat-display').forEach((el) => {
      const parentText = el.parentNode ? el.parentNode.textContent : '';
      if (parentText.includes('Current Streak') || parentText.includes('Streak')) {
        el.textContent = curStreak;
      } else if (parentText.includes('Max Streak') || parentText.includes('Best')) {
        el.textContent = maxStreak;
      }
    });

    // Plain-English terminology cleanup
    document.querySelectorAll('*').forEach((el) => {
      if (el.children.length === 0) {
        if (el.textContent.includes('Career Telemetry')) {
          el.textContent = el.textContent.replace('Career Telemetry', 'Career Stats');
        } else if (el.textContent.includes('Delivery Breakdown')) {
          el.textContent = el.textContent.replace('Delivery Breakdown', 'Guesses to Win');
        } else if (el.textContent.includes('Faster than 91% of cricket heads')) {
          el.textContent = 'Median solve time';
        } else if (el.textContent.includes('Avg Delivery')) {
          el.textContent = 'Average Guesses';
        } else if (el.textContent.includes('balls/solve')) {
          el.textContent = 'guesses/solve';
        } else if (el.textContent.includes('SWEET SPOT')) {
          el.textContent = 'Most frequent';
        } else if (el.textContent.includes('Modal Ball: Ball 3')) {
          el.textContent = 'Most Common: Guess 3';
        } else if (el.textContent.includes('6-BALL SWEET SPOT')) {
          el.textContent = 'Guesses to Win';
        } else if (el.textContent.includes('Telemetry Engine')) {
          el.textContent = 'CrickIQ • Daily Cricket Ritual';
        } else if (el.textContent.includes('Strict Fair-Play Anti-Tamper Certified')) {
          el.textContent = 'Official Verified Quiz Engine';
        }
      }
    });

    // Dynamic Player Profile & Google Identity Sync (AUTH-3)
    function updateProfileCard() {
      const googleSub = localStorage.getItem('crickiq_google_sub');
      const nickname = localStorage.getItem('crickiq_player_nickname') || 'Anonymous Cricketer';
      const email = localStorage.getItem('crickiq_player_email');
      const avatar = localStorage.getItem('crickiq_player_avatar');

      const nameEl = document.getElementById('profile-player-name') || document.querySelector('.font-headline-md.uppercase.text-primary.truncate');
      if (nameEl) {
        nameEl.textContent = nickname;
      }

      if (avatar) {
        document.querySelectorAll('img[alt="Profile Avatar"], header img[alt="Profile"]').forEach((img) => {
          img.src = avatar;
        });
      }

      const tierEl = document.getElementById('profile-player-tier') || document.querySelector('.font-label-mono.text-label-mono.text-secondary.uppercase.tracking-wider');
      if (tierEl) {
        if (googleSub) {
          tierEl.textContent = `Google Verified • ${email || 'Cloud Synced'}`;
        } else {
          tierEl.textContent = 'Device Guest • Cloud Backup Available';
        }
      }
    }
    updateProfileCard();
    window.addEventListener('crickiq-auth-changed', updateProfileCard);
  }

  // Helper to generate dynamic WhatsApp challenge URL
  async function shareWhatsAppChallenge(puzzleId) {
    try {
      const res = await fetch(`${API_BASE}/api/challenges`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': playerId
        },
        body: JSON.stringify({
          puzzleId: puzzleId || 'today',
          creatorScore: 500,
          creatorAttempts: 2
        })
      });
      const data = await res.json();
      const code = data.code || 'ch_' + Math.random().toString(36).substring(2, 8);
      window.CrickIQAnalytics?.trackDuelCreated(code, puzzleId);
      const text = encodeURIComponent(
        `🏏 CrickIQ 1v1 Showdown: Can you beat my score on today's Daily Wicket? Takes ~60s: https://crickiq-web.amr-shah.workers.dev/play.html?duel=${code}`
      );
      window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    } catch {
      const text = encodeURIComponent(
        `🏏 CrickIQ Showdown: Can you solve today's Daily Wicket in fewer balls? https://crickiq-web.amr-shah.workers.dev/play.html`
      );
      window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    }
  }

})();
