/**
 * CrickIQ Central Session Store
 * Single source of truth for 100% of read state across all 6 frontend screens.
 * Eliminates waterfalls: 1 network request hydrates headers, lobbies, stats, duels, and leaderboards.
 */
(function initSessionStore() {
  const API_BASE = (window.CRICKIQ_CONFIG && window.CRICKIQ_CONFIG.API_BASE) || 'https://crickiq-api.amr-shah.workers.dev';
  const CACHE_KEY = 'crickiq_session_cache';
  const CACHE_TIME_KEY = 'crickiq_session_time';
  const TTL_MS = 60 * 1000; // 60 seconds cache

  let countdownInterval = null;

  async function fetchSession(forceRefresh = false) {
    const cached = sessionStorage.getItem(CACHE_KEY);
    const cachedTime = parseInt(sessionStorage.getItem(CACHE_TIME_KEY) || '0', 10);
    const now = Date.now();

    if (!forceRefresh && cached && (now - cachedTime < TTL_MS)) {
      try {
        const parsed = JSON.parse(cached);
        hydrateAll(parsed);
        return parsed;
      } catch {
        // Fallthrough to network fetch
      }
    }

    let playerId = localStorage.getItem('crickiq_player_id');
    if (!playerId) {
      playerId = 'player_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
      localStorage.setItem('crickiq_player_id', playerId);
    }

    try {
      const res = await fetch(`${API_BASE}/api/session?playerId=${encodeURIComponent(playerId)}`, {
        headers: {
          'X-Player-ID': playerId,
          'Content-Type': 'application/json'
        }
      });

      if (res.ok) {
        const data = await res.json();
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
        sessionStorage.setItem(CACHE_TIME_KEY, String(now));

        // Sync essential identity fields to localStorage for instant synchronous offline renders
        if (data.player) {
          localStorage.setItem('crickiq_streak', String(data.player.streak.current));
          localStorage.setItem('crickiq_player_nickname', data.player.nickname);
          if (data.player.email) localStorage.setItem('crickiq_player_email', data.player.email);
          if (data.player.avatarUrl) localStorage.setItem('crickiq_player_avatar', data.player.avatarUrl);
          if (data.player.googleSub) localStorage.setItem('crickiq_google_sub', data.player.googleSub);
          if (data.player.eloRating) localStorage.setItem('crickiq_elo', String(data.player.eloRating));
        }

        hydrateAll(data);
        window.dispatchEvent(new CustomEvent('crickiq-session-updated', { detail: data }));
        return data;
      }
    } catch (err) {
      console.warn('[CrickIQ] Session fetch failed, using local cache if available:', err);
    }

    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        hydrateAll(parsed);
        return parsed;
      } catch {}
    }

    return null;
  }

  // Master dispatcher
  function hydrateAll(session) {
    if (!session) return;
    hydrateUniversal(session);
    hydrateHomeScreen(session);
    hydrateStatsScreen(session);
    hydrateRanksScreen(session);
    hydrateDuelsScreen(session);

    if (typeof window.onCrickIQSessionReady === 'function') {
      window.onCrickIQSessionReady(session);
    }
  }

  // 1. Universal DOM Hydration (Headers, Drawers & Common Components)
  function hydrateUniversal(session) {
    const { player, todayWicket } = session;

    // Profile Avatars
    if (player && player.avatarUrl) {
      document.querySelectorAll('img[alt="Profile Avatar"], header img[alt="Profile"], #profile-avatar, .player-avatar-target').forEach((img) => {
        img.src = player.avatarUrl;
        img.removeAttribute('data-alt');
      });
    }

    // Streaks
    const streak = player?.streak?.current ?? 0;
    document.querySelectorAll('#header-streak-count, #home-streak-display, #drawer-streak-num').forEach((el) => {
      el.textContent = String(streak);
    });

    // Wicket Day Number
    if (todayWicket && todayWicket.dayNumber) {
      const num = String(todayWicket.dayNumber).padStart(3, '0');
      document.querySelectorAll('#daily-wicket-label, #header-wicket-text, #home-wicket-label').forEach((el) => {
        if (el.id === 'daily-wicket-label') el.textContent = `DAILY WICKET #${num}`;
        if (el.id === 'home-wicket-label') el.textContent = `TODAY'S WICKET #${num}`;
      });
    }

    // Canonical UTC Countdown (results.html, index.html)
    initCanonicalCountdown(session.secondsUntilNextWicket);
  }

  function initCanonicalCountdown(initialSeconds) {
    if (typeof initialSeconds !== 'number') return;
    let secondsLeft = initialSeconds;

    if (countdownInterval) clearInterval(countdownInterval);

    function tick() {
      const h = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
      const m = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
      const s = String(secondsLeft % 60).padStart(2, '0');
      const formatted = `${h}:${m}:${s}`;

      const homeEl = document.getElementById('daily-countdown');
      if (homeEl) homeEl.textContent = `Resets in ${formatted}`;

      const resultsEl = document.getElementById('countdown-timer');
      if (resultsEl) resultsEl.textContent = formatted;

      if (secondsLeft > 0) secondsLeft--;
    }

    tick();
    countdownInterval = setInterval(tick, 1000);
  }

  // 2. Screen 1: stats.html (Career Stats & Profile)
  function hydrateStatsScreen(session) {
    const { player, leaderboard } = session;
    if (!player) return;

    // Cloud Backup Alert Pill
    const cloudPill = document.getElementById('profile-cloud-backup-pill');
    if (cloudPill) {
      if (!player.isAnonymous) {
        cloudPill.className = 'flex items-center justify-between px-space-md py-space-xs rounded-xl bg-primary-container/15 border border-primary-container/30 shadow-sm';
        cloudPill.innerHTML = `
          <div class="flex items-center gap-space-sm min-w-0">
            <span class="material-symbols-outlined text-primary-container text-[18px] shrink-0" style="font-variation-settings: 'FILL' 1;">verified_user</span>
            <div class="flex flex-col min-w-0">
              <span class="font-body-sm font-semibold text-primary truncate leading-tight">Google Synced • ${escapeHTML(player.email || player.nickname)}</span>
              <span class="font-label-sm-mono text-primary-container text-[10px]">Cloud backed up & cross-device secure</span>
            </div>
          </div>
          <span class="px-space-sm py-1 rounded-full bg-primary-container/20 text-primary font-label-sm-mono font-bold uppercase tracking-wider text-[10px]">Active</span>
        `;
      } else {
        cloudPill.className = 'flex items-center justify-between px-space-md py-space-xs rounded-xl bg-secondary-container/70 shadow-sm';
        cloudPill.innerHTML = `
          <div class="flex items-center gap-space-sm min-w-0">
            <span class="material-symbols-outlined text-primary-container text-[18px] shrink-0">cloud_sync</span>
            <div class="flex flex-col min-w-0">
              <span class="font-body-sm font-semibold text-primary truncate leading-tight">Guest Account Active</span>
              <span class="font-label-sm-mono text-on-secondary-container text-[10px]">Daily streak vulnerable to browser cache clears</span>
            </div>
          </div>
          <button onclick="if(window.toggleNavDrawer) window.toggleNavDrawer();" class="px-space-sm py-1 rounded-full bg-primary-container text-on-primary-container font-label-sm-mono font-bold uppercase tracking-wider shrink-0 transition-transform active:scale-95 cursor-pointer">
            Sync Cloud
          </button>
        `;
      }
    }

    // Main Identity Card Elements
    const avatarImg = document.getElementById('profile-avatar');
    if (avatarImg && player.avatarUrl) {
      avatarImg.src = player.avatarUrl;
      avatarImg.removeAttribute('data-alt');
    }

    const nameEl = document.getElementById('profile-player-name');
    if (nameEl) nameEl.textContent = player.nickname || 'Player';

    const verifiedBadge = document.getElementById('profile-verified-badge');
    if (verifiedBadge) {
      verifiedBadge.style.display = player.isAnonymous ? 'none' : 'inline-block';
    }

    const tierEl = document.getElementById('profile-player-tier');
    if (tierEl) {
      tierEl.textContent = player.isAnonymous ? 'Guest • Device Only' : 'Google Verified • Cloud Synced';
    }

    const levelBadge = document.getElementById('profile-level-badge');
    if (levelBadge) {
      levelBadge.textContent = `LVL ${player.level || 1}`;
    }

    const eloRankEl = document.getElementById('profile-elo-rank');
    if (eloRankEl) {
      if (player.stats.totalWins > 0 && leaderboard?.userRank?.rank) {
        eloRankEl.textContent = `#${leaderboard.userRank.rank} (${leaderboard.userRank.percentile || 'Top 10%'})`;
      } else {
        eloRankEl.textContent = `Elo: ${player.eloRating} (Unranked)`;
      }
    }

    // Quick Metrics Ribbon
    const ratingPtsEl = document.getElementById('profile-rating-pts');
    if (ratingPtsEl) ratingPtsEl.textContent = (player.eloRating || 1200).toLocaleString();

    const streakCurrentEl = document.getElementById('profile-streak-current');
    const streakBestEl = document.getElementById('profile-streak-best');
    const platformStreak = session.platform?.streaks?.platformDaily;
    if (streakCurrentEl) {
      streakCurrentEl.textContent = `${platformStreak ? platformStreak.current : (player.streak?.current || 0)}D`;
    }
    if (streakBestEl) {
      streakBestEl.textContent = `Best: ${platformStreak ? platformStreak.max : (player.streak?.max || 0)}D`;
    }

    const gsStreakEl = document.getElementById('profile-grandslam-streak');
    if (gsStreakEl && session.platform?.streaks?.grandSlam) {
      gsStreakEl.textContent = `${session.platform.streaks.grandSlam.current}D (Best: ${session.platform.streaks.grandSlam.max}D)`;
    }

    const winRateEl = document.getElementById('profile-win-rate');
    if (winRateEl) winRateEl.textContent = `${player.stats?.winRate || 0}%`;

    const solvedCountEl = document.getElementById('profile-solved-count');
    if (solvedCountEl) solvedCountEl.textContent = `${player.stats?.totalWins || 0}/${player.stats?.totalPlayed || 0} Solved`;

    // Career Performance & Averages Bento Grid
    const avgGuessesEl = document.getElementById('profile-avg-guesses');
    if (avgGuessesEl) {
      avgGuessesEl.textContent = player.stats?.totalWins > 0 ? (player.stats.avgBallsPerSolve || '—') : '—';
    }

    const avgBarEl = document.getElementById('profile-avg-bar');
    if (avgBarEl) {
      if (player.stats?.totalWins > 0) {
        const val = parseFloat(player.stats.avgBallsPerSolve) || 3.0;
        const pct = Math.max(10, Math.min(100, Math.round((7 - val) / 6 * 100)));
        avgBarEl.style.width = `${pct}%`;
      } else {
        avgBarEl.style.width = '0%';
      }
    }

    const solveSpeedEl = document.getElementById('profile-solve-speed');
    if (solveSpeedEl) {
      solveSpeedEl.textContent = player.stats?.totalWins > 0 && player.stats.medianSolveSeconds ? `${player.stats.medianSolveSeconds}s` : '—';
    }

    const duelsRateEl = document.getElementById('profile-duels-rate');
    if (duelsRateEl) duelsRateEl.textContent = `${player.duels?.winRate || 0}% WR`;

    const duelsRecordEl = document.getElementById('profile-duels-record');
    if (duelsRecordEl) duelsRecordEl.textContent = `${player.duels?.won || 0}-${player.duels?.lost || 0}`;

    const duelsSubEl = document.getElementById('profile-duels-sub');
    if (duelsSubEl) {
      duelsSubEl.textContent = player.duels?.played > 0 ? `${player.duels.won} wins` : 'No duels played';
    }

    const duelsTotalEl = document.getElementById('profile-duels-total');
    if (duelsTotalEl) {
      duelsTotalEl.textContent = `${player.duels?.played || 0} matches completed`;
    }

    // Guess Distribution Matrix
    hydrateGuessDistribution(player.stats);

    // Badges Honor Cabinet
    hydrateHonorBadges(player.badges);

    // Setup action buttons on stats page
    setupStatsActionButtons(session);
  }

  function hydrateGuessDistribution(stats) {
    if (!stats || !stats.guessDistribution) return;
    const dist = stats.guessDistribution;
    const totalWins = stats.totalWins || 0;

    let maxVal = 0;
    let mostCommonGuess = null;
    for (let i = 1; i <= 6; i++) {
      const v = dist[i] || 0;
      if (v > maxVal) {
        maxVal = v;
        mostCommonGuess = i;
      }
    }

    const modeEl = document.getElementById('profile-guess-mode');
    if (modeEl) {
      if (totalWins > 0 && mostCommonGuess) {
        modeEl.innerHTML = `Most Common: <strong class="text-primary-container font-mono">Guess ${mostCommonGuess}</strong>`;
      } else {
        modeEl.textContent = 'Play Daily Wickets to build distribution';
      }
    }

    for (let i = 1; i <= 6; i++) {
      const count = dist[i] || 0;
      const barEl = document.getElementById(`dist-bar-${i}`);
      const valEl = document.getElementById(`dist-val-${i}`);

      if (barEl) {
        if (totalWins === 0) {
          barEl.style.width = '0%';
          barEl.className = 'bg-surface-variant text-on-surface h-full rounded px-2 flex items-center justify-end font-bold text-[11px] opacity-30';
        } else {
          const pct = maxVal > 0 ? Math.max(8, Math.round((count / maxVal) * 100)) : 0;
          barEl.style.width = `${pct}%`;
          if (count === maxVal && maxVal > 0) {
            barEl.className = 'bg-primary-container text-on-primary-container h-full rounded px-2 flex items-center justify-between font-extrabold text-[12px] shadow-[0_0_12px_rgba(255, 194, 28,0.3)]';
          } else {
            barEl.className = 'bg-surface-variant text-on-surface h-full rounded px-2 flex items-center justify-end font-bold text-[11px]';
          }
        }
      }
      if (valEl) {
        valEl.textContent = String(count);
      }
    }
  }

  function hydrateHonorBadges(badges) {
    if (!Array.isArray(badges)) return;
    const unlockedCount = badges.filter(b => b.unlocked).length;
    const countEl = document.getElementById('profile-badges-summary');
    if (countEl) countEl.textContent = `${unlockedCount} / ${badges.length} Unlocked`;

    badges.forEach((badge) => {
      const badgePill = document.getElementById(`badge-pill-${badge.id}`);
      const badgeCard = document.getElementById(`badge-card-${badge.id}`);
      if (badgePill) {
        if (badge.unlocked) {
          badgePill.className = 'font-label-sm-mono text-[9px] px-1.5 py-0.5 rounded bg-primary-container text-on-primary-container font-extrabold uppercase';
          badgePill.textContent = 'Done';
        } else {
          badgePill.className = 'font-label-sm-mono text-[9px] px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-bold uppercase';
          badgePill.textContent = `${badge.progress || 0}/${badge.target}`;
        }
      }
      if (badgeCard) {
        badgeCard.classList.toggle('opacity-60', !badge.unlocked);
      }
    });
  }

  function setupStatsActionButtons(session) {
    // Export Stats JSON button
    const exportBtn = document.getElementById('btn-export-stats');
    if (exportBtn && !exportBtn.dataset.bound) {
      exportBtn.dataset.bound = 'true';
      exportBtn.onclick = () => {
        const payload = JSON.stringify(session.player || {}, null, 2);
        const blob = new Blob([payload], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `crickiq-stats-${session.player?.nickname || 'player'}.json`;
        a.click();
        URL.revokeObjectURL(url);
      };
    }

    // Reset Streak button
    const resetStreakBtn = document.getElementById('btn-reset-streak');
    if (resetStreakBtn && !resetStreakBtn.dataset.bound) {
      resetStreakBtn.dataset.bound = 'true';
      resetStreakBtn.onclick = () => {
        if (confirm('Are you sure you want to reset your local streak to 0?')) {
          localStorage.setItem('crickiq_streak', '0');
          fetchSession(true);
        }
      };
    }
  }

  // 3. Screen 2: ranks.html (Leaderboard)
  function hydrateRanksScreen(session) {
    const { player, leaderboard, todayWicket } = session;
    if (!leaderboard) return;

    // User Sticky Bar
    const stickyRank = document.getElementById('user-sticky-rank');
    if (stickyRank) stickyRank.textContent = `#${leaderboard.userRank?.rank || 1}`;

    const stickyAvatar = document.getElementById('user-sticky-avatar');
    if (stickyAvatar && player?.avatarUrl) {
      stickyAvatar.src = player.avatarUrl;
      stickyAvatar.removeAttribute('data-alt');
    }

    const stickyName = document.getElementById('user-sticky-name');
    if (stickyName) stickyName.textContent = `You (${player?.nickname || 'Player'})`;

    const stickyPercentile = document.getElementById('user-sticky-percentile');
    if (stickyPercentile) stickyPercentile.textContent = leaderboard.userRank?.percentile || 'Top 10%';

    const stickyStatus = document.getElementById('user-sticky-status');
    if (stickyStatus) {
      if (session.platform?.today) {
        const solved = session.platform.today.completedCount || 0;
        const total = session.platform.today.totalEligible || 4;
        const bonusTxt = session.platform.today.isGrandSlam ? ' · Grand Slam Bonus +200' : ' · Grand Slam: Not Yet Earned';
        stickyStatus.textContent = `${solved} of ${total} solved today${bonusTxt}`;
      } else if (todayWicket?.hasPlayed) {
        stickyStatus.textContent = todayWicket.status === 'WON'
          ? `Solved today in ${todayWicket.attemptsCount} tries`
          : 'Attempted today';
      } else {
        stickyStatus.textContent = 'Unplayed today';
      }
    }

    // Wire Ranks Game Selector
    const gameSelector = document.getElementById('ranks-game-selector');
    if (gameSelector && !gameSelector.dataset.bound) {
      gameSelector.dataset.bound = 'true';
      gameSelector.querySelectorAll('button[data-game]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          gameSelector.querySelectorAll('button[data-game]').forEach((b) => {
            b.className = 'flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface font-label-mono text-xs font-medium whitespace-nowrap transition-colors';
          });
          btn.className = 'flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary-container text-on-primary-container font-label-mono text-xs font-bold shadow-sm whitespace-nowrap';
          const selectedGame = btn.getAttribute('data-game') || 'all';
          await fetchLeaderboardForGame(selectedGame);
        });
      });
      // Initial fetch for selected game
      fetchLeaderboardForGame('all');
    }

    const stickyScore = document.getElementById('user-sticky-score');
    if (stickyScore) stickyScore.textContent = (player?.eloRating || 1200).toLocaleString();

    const stickyStreak = document.getElementById('user-sticky-streak');
    if (stickyStreak) stickyStreak.textContent = String(player?.streak?.current || 0);

    // Podium Ranks 1, 2, 3
    const podium = leaderboard.podium || [];
    if (podium.length >= 1) {
      const p1Name = document.getElementById('podium-rank-1-name');
      const p1Score = document.getElementById('podium-rank-1-score');
      const p1Streak = document.getElementById('podium-rank-1-streak');
      const p1Tries = document.getElementById('podium-rank-1-attempts');
      if (p1Name) p1Name.textContent = podium[0].nickname;
      if (p1Score) p1Score.textContent = `${podium[0].score} pts`;
      if (p1Streak) p1Streak.textContent = `${podium[0].solved} SOLVED`;
      if (p1Tries) p1Tries.textContent = `${podium[0].tries} tries`;
    }

    if (podium.length >= 2) {
      const p2Name = document.getElementById('podium-rank-2-name');
      const p2Score = document.getElementById('podium-rank-2-score');
      const p2Streak = document.getElementById('podium-rank-2-streak');
      const p2Tries = document.getElementById('podium-rank-2-attempts');
      if (p2Name) p2Name.textContent = podium[1].nickname;
      if (p2Score) p2Score.textContent = `${podium[1].score} pts`;
      if (p2Streak) p2Streak.textContent = `${podium[1].solved} SOLVED`;
      if (p2Tries) p2Tries.textContent = `${podium[1].tries} tries`;
    }

    if (podium.length >= 3) {
      const p3Name = document.getElementById('podium-rank-3-name');
      const p3Score = document.getElementById('podium-rank-3-score');
      const p3Streak = document.getElementById('podium-rank-3-streak');
      const p3Tries = document.getElementById('podium-rank-3-attempts');
      if (p3Name) p3Name.textContent = podium[2].nickname;
      if (p3Score) p3Score.textContent = `${podium[2].score} pts`;
      if (p3Streak) p3Streak.textContent = `${podium[2].solved} SOLVED`;
      if (p3Tries) p3Tries.textContent = `${podium[2].tries} tries`;
    }

    // High-Density List (ranks 4+)
    const tableContainer = document.getElementById('leaderboard-table-rows');
    if (tableContainer && Array.isArray(leaderboard.topPlayers)) {
      if (leaderboard.topPlayers.length === 0) {
        tableContainer.innerHTML = `
          <div class="p-4 rounded-xl bg-surface-container text-center text-on-surface-variant font-label-mono text-xs">
            Be the first to crack today's Daily Wicket and climb the ranks!
          </div>
        `;
      } else {
        tableContainer.innerHTML = '';
        leaderboard.topPlayers.forEach((entry, idx) => {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors shadow-sm';
          row.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="font-stat-display text-headline-md text-on-surface-variant w-6 text-center shrink-0">#${entry.rank || idx + 4}</span>
              <div class="relative shrink-0">
                <div class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center font-headline-md text-primary font-bold text-sm">
                  ${escapeHTML((entry.nickname || 'P').charAt(0).toUpperCase())}
                </div>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-title-md text-body-md text-primary font-semibold truncate">${escapeHTML(entry.nickname)}</span>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="px-1.5 py-0.2 rounded bg-surface-container-lowest font-label-sm-mono text-label-sm-mono text-secondary">${entry.solved} Solved • ${entry.tries} Tries</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
              <div class="flex flex-col text-right w-16">
                <span class="font-stat-display text-headline-md text-primary leading-none">${entry.score}</span>
                <span class="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">PTS</span>
              </div>
            </div>
          `;
          tableContainer.appendChild(row);
        });
      }
    }
  }

  async function fetchLeaderboardForGame(gameId) {
    try {
      const playerId = localStorage.getItem('crickiq_player_id') || '';
      const res = await fetch(`${API_BASE}/api/leaderboard?game=${encodeURIComponent(gameId)}`, {
        headers: {
          'X-Player-ID': playerId
        }
      });
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboardEntries(data);
    } catch (err) {
      console.warn('[Leaderboard] Fetch error:', err);
    }
  }

  function renderLeaderboardEntries(data) {
    if (!data || !Array.isArray(data.entries)) return;
    const entries = data.entries;
    const isGrandSlam = data.game === 'all' || data.game === 'grand_slam';

    // Podium 1
    const p1Name = document.getElementById('podium-rank-1-name');
    const p1Score = document.getElementById('podium-rank-1-score');
    const p1Streak = document.getElementById('podium-rank-1-streak');
    const p1Tries = document.getElementById('podium-rank-1-attempts');
    if (entries.length >= 1) {
      const e = entries[0];
      if (p1Name) p1Name.textContent = e.nickname || 'Champion';
      if (p1Score) p1Score.textContent = `${e.totalScore ?? e.score ?? 0} pts`;
      if (p1Streak) {
        p1Streak.textContent = isGrandSlam
          ? `${e.gamesSolved}/4 SOLVED${e.hasGrandSlamBonus ? ' ★' : ''}`
          : (e.attemptsCount ? `${e.attemptsCount} tries` : `${e.durationSeconds || 0}s`);
      }
      if (p1Tries) {
        p1Tries.textContent = isGrandSlam
          ? `${e.totalDurationSeconds || 0}s`
          : `${e.durationSeconds || 0}s`;
      }
    }

    // Podium 2
    const p2Name = document.getElementById('podium-rank-2-name');
    const p2Score = document.getElementById('podium-rank-2-score');
    const p2Streak = document.getElementById('podium-rank-2-streak');
    const p2Tries = document.getElementById('podium-rank-2-attempts');
    if (entries.length >= 2) {
      const e = entries[1];
      if (p2Name) p2Name.textContent = e.nickname || 'Challenger';
      if (p2Score) p2Score.textContent = `${e.totalScore ?? e.score ?? 0} pts`;
      if (p2Streak) {
        p2Streak.textContent = isGrandSlam
          ? `${e.gamesSolved}/4 SOLVED${e.hasGrandSlamBonus ? ' ★' : ''}`
          : (e.attemptsCount ? `${e.attemptsCount} tries` : `${e.durationSeconds || 0}s`);
      }
      if (p2Tries) {
        p2Tries.textContent = isGrandSlam
          ? `${e.totalDurationSeconds || 0}s`
          : `${e.durationSeconds || 0}s`;
      }
    }

    // Podium 3
    const p3Name = document.getElementById('podium-rank-3-name');
    const p3Score = document.getElementById('podium-rank-3-score');
    const p3Streak = document.getElementById('podium-rank-3-streak');
    const p3Tries = document.getElementById('podium-rank-3-attempts');
    if (entries.length >= 3) {
      const e = entries[2];
      if (p3Name) p3Name.textContent = e.nickname || 'All-Rounder';
      if (p3Score) p3Score.textContent = `${e.totalScore ?? e.score ?? 0} pts`;
      if (p3Streak) {
        p3Streak.textContent = isGrandSlam
          ? `${e.gamesSolved}/4 SOLVED${e.hasGrandSlamBonus ? ' ★' : ''}`
          : (e.attemptsCount ? `${e.attemptsCount} tries` : `${e.durationSeconds || 0}s`);
      }
      if (p3Tries) {
        p3Tries.textContent = isGrandSlam
          ? `${e.totalDurationSeconds || 0}s`
          : `${e.durationSeconds || 0}s`;
      }
    }

    // High density table (entries from index 3 onwards)
    const tableContainer = document.getElementById('leaderboard-table-rows');
    if (tableContainer) {
      const remaining = entries.slice(3);
      if (remaining.length === 0) {
        tableContainer.innerHTML = `
          <div class="p-4 rounded-xl bg-surface-container text-center text-on-surface-variant font-label-mono text-xs">
            ${isGrandSlam ? 'Be the first to compete across all games for the Daily Grand Slam!' : 'Be the first to record a score for this game today!'}
          </div>
        `;
      } else {
        tableContainer.innerHTML = '';
        remaining.forEach((entry, idx) => {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors shadow-sm';
          const score = entry.totalScore ?? entry.score ?? 0;
          const subInfo = isGrandSlam
            ? `${entry.gamesSolved}/4 Solved • ${entry.totalDurationSeconds}s${entry.hasGrandSlamBonus ? ' • Grand Slam Bonus' : ''}`
            : (entry.attemptsCount ? `${entry.attemptsCount} Tries • ${entry.durationSeconds}s` : `${entry.durationSeconds}s`);

          row.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="font-stat-display text-headline-md text-on-surface-variant w-6 text-center shrink-0">#${entry.rank || idx + 4}</span>
              <div class="relative shrink-0">
                <div class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center font-headline-md text-primary font-bold text-sm">
                  ${escapeHTML((entry.nickname || 'P').charAt(0).toUpperCase())}
                </div>
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-title-md text-body-md text-primary font-semibold truncate">${escapeHTML(entry.nickname)}</span>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="px-1.5 py-0.2 rounded bg-surface-container-lowest font-label-sm-mono text-label-sm-mono text-secondary">${subInfo}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
              <div class="flex flex-col text-right w-16">
                <span class="font-stat-display text-headline-md text-primary leading-none">${score}</span>
                <span class="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">PTS</span>
              </div>
            </div>
          `;
          tableContainer.appendChild(row);
        });
      }
    }

    // User rank if present
    if (data.userRank) {
      const stickyRank = document.getElementById('user-sticky-rank');
      if (stickyRank && data.userRank.rank) stickyRank.textContent = `#${data.userRank.rank}`;
      const stickyScore = document.getElementById('user-sticky-score');
      if (stickyScore && (data.userRank.totalScore !== undefined || data.userRank.score !== undefined)) {
        stickyScore.textContent = (data.userRank.totalScore ?? data.userRank.score).toLocaleString();
      }
    }
  }

  // 4. Screen 3: duels.html (WhatsApp 1v1 Showdowns)
  function hydrateDuelsScreen(session) {
    const { player } = session;
    if (!player || !player.duels) return;

    const activeEl = document.getElementById('duels-active-count');
    if (activeEl) activeEl.textContent = String(player.duels.activeCount || 0);

    const recordEl = document.getElementById('duels-record');
    if (recordEl) recordEl.textContent = `${player.duels.won || 0}-${player.duels.lost || 0}`;

    const winRateEl = document.getElementById('duels-win-rate');
    if (winRateEl) winRateEl.textContent = `${player.duels.winRate || 0}% Win rate`;

    const tabActiveEl = document.getElementById('duels-tab-active-count');
    if (tabActiveEl) tabActiveEl.textContent = String(player.duels.activeCount || 0);

    const tabPendingEl = document.getElementById('duels-tab-pending-count');
    if (tabPendingEl) tabPendingEl.textContent = String(player.duels.pendingCount || 0);

    const tabCompletedEl = document.getElementById('duels-tab-completed-count');
    if (tabCompletedEl) tabCompletedEl.textContent = `Completed (${player.duels.played || 0})`;

    // Duel Cards List Container
    const container = document.getElementById('active-duels-container');
    if (container) {
      const items = player.duels.items || [];
      if (items.length === 0) {
        container.innerHTML = `
          <div class="flex flex-col items-center justify-center p-6 rounded-xl bg-surface-container-low shadow-sm text-center gap-3">
            <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center text-primary-container shadow-inner">
              <span class="material-symbols-outlined text-[24px]">sports_cricket</span>
            </div>
            <div class="flex flex-col gap-1 max-w-xs">
              <h4 class="font-headline-md text-headline-md text-primary tracking-wide">No Active Duels</h4>
              <p class="font-body-sm text-body-sm text-on-surface-variant">
                Challenge friends to a 60-second showdown on today's Daily Wicket via WhatsApp!
              </p>
            </div>
            <button onclick="if(window.shareWhatsAppChallenge) window.shareWhatsAppChallenge('today')" class="mt-1 px-4 py-2.5 rounded-lg bg-[#25D366] hover:bg-[#20ba59] active:scale-95 transition-all text-[#062410] font-headline-md text-body-md uppercase font-bold flex items-center gap-2 shadow-md cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">chat</span>
              <span>Send WhatsApp Challenge</span>
            </button>
          </div>
        `;
      }
    }
  }

  // 5. Screen 4: index.html (Lobby / Home)
  function hydrateHomeScreen(session) {
    const { player, todayWicket, leaderboard } = session;

    // Home Personal Best
    const bestEl = document.getElementById('home-best-display');
    if (bestEl) {
      bestEl.textContent = player?.stats?.fastestSolve ? String(player.stats.fastestSolve) : '—';
    }

    // Home Wicket Metadata
    const catEl = document.getElementById('home-category');
    if (catEl && todayWicket?.category) {
      catEl.textContent = todayWicket.category.charAt(0).toUpperCase() + todayWicket.category.slice(1);
    }

    const diffEl = document.getElementById('home-difficulty');
    if (diffEl && todayWicket?.difficulty) {
      diffEl.textContent = todayWicket.difficulty.toUpperCase();
    }

    // Friend Standings / Global Standings Preview on Home Screen
    const previewContainer = document.getElementById('home-leaderboard-preview');
    if (previewContainer && leaderboard) {
      const podium = leaderboard.podium || [];
      if (podium.length > 0) {
        previewContainer.innerHTML = '';
        podium.forEach((entry, idx) => {
          const isUser = player && entry.nickname === player.nickname;
          const row = document.createElement('div');
          row.className = isUser
            ? 'flex items-center justify-between p-2.5 rounded-lg bg-secondary-container/50 shadow-[0_0_12px_rgba(255, 194, 28,0.1)]'
            : 'flex items-center justify-between p-2.5 rounded-lg bg-surface-container';
          row.innerHTML = `
            <div class="flex items-center gap-space-sm min-w-0">
              <div class="w-6 h-6 rounded-full ${isUser ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-primary'} flex items-center justify-center font-label-mono text-label-mono font-bold">
                ${idx + 1}
              </div>
              <div class="flex flex-col min-w-0">
                <div class="flex items-center gap-1">
                  <span class="font-body-md text-body-md font-semibold text-primary truncate">${escapeHTML(entry.nickname)}</span>
                  ${isUser ? '<span class="px-1.5 py-0.2 rounded bg-primary-fixed/20 text-primary-fixed text-[9px] font-label-sm-mono uppercase font-bold">You</span>' : ''}
                </div>
                <span class="font-label-sm-mono text-label-sm-mono text-on-surface-variant">${entry.solved} solved • ${entry.tries} tries</span>
              </div>
            </div>
            <div class="text-right shrink-0">
              <span class="font-headline-md text-headline-md text-primary leading-none">${entry.score}</span>
              <span class="font-label-sm-mono text-label-sm-mono text-secondary block">PTS</span>
            </div>
          `;
          previewContainer.appendChild(row);
        });
      }
    }
  }

  function escapeHTML(str) {
    if (!str) return '';
    return String(str).replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  window.CrickIQSession = {
    get: fetchSession,
    refresh: () => fetchSession(true),
    hydrate: hydrateAll
  };

  // Run automatically on load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => fetchSession());
  } else {
    fetchSession();
  }

  // Reactive listener: invalidate cache and re-fetch when Google Sign-In completes
  window.addEventListener('crickiq-auth-changed', () => {
    fetchSession(true);
  });
})();