/**
 * GAMEPAD.win Central Session Store (T4.2 / AUD-12)
 * Single source of truth for consolidated read state across frontend screens.
 * Eliminates waterfalls: 1 network request hydrates headers, lobbies, stats, duels, and leaderboards.
 */

export interface WalletSnapshot {
  balance: number;
  lifetimeEarned?: number;
  lifetimeSpent?: number;
}

export interface SessionEntitlementsSnapshot {
  adFreePass?: boolean;
  activePasses?: string[];
  unlockedCosmetics?: Record<string, string[]>;
  equippedCosmetics?: Record<string, string>;
}

export interface SessionPlayerSnapshot {
  id?: string;
  nickname?: string;
  preferredLanguage?: string;
  eloRating?: number;
  isAnonymous?: boolean;
  googleSub?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  level?: number;
  streak?: { current?: number; max?: number };
  wallet?: WalletSnapshot;
  entitlements?: SessionEntitlementsSnapshot;
  dailyRewardedArcadeRuns?: number;
  pendingMilestones?: Array<{ milestone: number; rewardCredits: number; status: string }>;
  stats?: {
    totalPlayed?: number;
    totalWins?: number;
    winRate?: number;
    avgBallsPerSolve?: string;
    medianSolveSeconds?: number;
    fastestSolve?: number | string;
    guessDistribution?: Record<number, number>;
  };
  duels?: {
    activeCount?: number;
    pendingCount?: number;
    played?: number;
    won?: number;
    lost?: number;
    winRate?: number;
    items?: Array<{
      code: string;
      gameId?: string;
      creatorId?: string;
      creatorNickname?: string;
      opponentNickname?: string;
      winnerId?: string;
      status: string;
    }>;
  };
  badges?: Array<{ id: string; unlocked: boolean; progress?: number; target?: number }>;
  achievements?: Array<string | { awardId: string }>;
}

export interface SessionHydrationPayload {
  sessionToken?: string;
  sessionAuthRequired?: boolean;
  secondsUntilNextWicket?: number;
  player?: SessionPlayerSnapshot;
  todayWicket?: {
    date?: string;
    dayNumber?: number;
    category?: string;
    difficulty?: string;
    status?: string;
    isCompleted?: boolean;
  };
  leaderboard?: {
    userRank?: { rank?: number; score?: number; percentile?: number | string };
    podium?: Array<{ nickname: string; solved: number; tries: number | string; score: number }>;
    entries?: any[];
    leaderboard?: any[];
    topPlayers?: any[];
    gamesTotal?: number;
    game?: string;
    competitionId?: string;
    personal?: any;
  };
  platform?: {
    streaks?: {
      platformDaily?: { current: number; max: number };
      grandSlam?: { current: number; max: number };
    };
    career?: Record<string, { completed?: number; won?: number }>;
    today?: {
      completedCount?: number;
      gamesCompleted?: number;
      completedGameIds?: string[];
      totalEligible?: number;
      gamesTotal?: number;
    };
  };
}

export interface WalletReconcilePatch {
  balance?: number;
  dailyRewardedArcadeRuns?: number;
  entitlements?: SessionEntitlementsSnapshot;
}

export interface EconomySnapshot {
  balance: number;
  activePasses: string[];
  dailyRewardedArcadeRuns: number;
}

export interface GamepadSessionCoordinator {
  get: (forceRefresh?: boolean) => Promise<SessionHydrationPayload | null>;
  refresh: () => Promise<SessionHydrationPayload | null>;
  hydrate: (session: SessionHydrationPayload) => void;
  updateNickname: (newNickname: string) => Promise<any>;
  resolvePlayerId: () => string;
  applyOptimisticWalletDelta: (txId: string, delta: number) => number;
  reconcileWallet: (txId: string | null | undefined, patch?: WalletReconcilePatch) => number;
  rollbackOptimisticWallet: (txId: string | null | undefined) => number;
  getEconomySnapshot: () => EconomySnapshot;
}

declare global {
  interface Window {
    GAMEPAD_CONFIG?: { API_BASE?: string; SITE_URL?: string };
    __SESSION_STATE__?: SessionHydrationPayload;
    gamepadSession?: GamepadSessionCoordinator;
    CrickIQSession?: GamepadSessionCoordinator;
    onCrickIQSessionReady?: (session: SessionHydrationPayload) => void;
    triggerGoogleSignIn?: () => void;
    toggleNavDrawer?: () => void;
    shareWhatsAppChallenge?: () => void;
    nudgeFriend?: (name: string) => void;
  }
}

/**
 * Computes net optimistic balance from authoritative server balance plus unsettled local deltas.
 */
export function computeReconciledWalletBalance(
  authoritativeBalance: number,
  pendingDeltas: ReadonlyMap<string, number>
): number {
  let total = Number.isFinite(authoritativeBalance) && authoritativeBalance >= 0 ? authoritativeBalance : 0;
  for (const delta of pendingDeltas.values()) {
    total += delta;
  }
  return Math.max(0, Math.floor(total));
}

export function createOptimisticWalletTracker(deps: {
  getAuthoritativeBalance: () => number;
  onRenderBalance: (balance: number) => void;
  onPersistPatch?: (patch: WalletReconcilePatch, authBalance: number, hasBalance: boolean) => void;
}) {
  const pendingOptimisticDeltas = new Map<string, number>();

  const computeEffectiveWalletBalance = (): number =>
    computeReconciledWalletBalance(deps.getAuthoritativeBalance(), pendingOptimisticDeltas);

  const applyOptimisticWalletDelta = (txId: string, delta: number): number => {
    if (!txId || !Number.isFinite(delta) || delta === 0) return computeEffectiveWalletBalance();
    pendingOptimisticDeltas.set(String(txId), Math.round(delta));
    const nextBalance = computeEffectiveWalletBalance();
    deps.onRenderBalance(nextBalance);
    return nextBalance;
  };

  const rollbackOptimisticWallet = (txId: string | null | undefined): number => {
    if (txId) pendingOptimisticDeltas.delete(String(txId));
    const restored = computeEffectiveWalletBalance();
    deps.onRenderBalance(restored);
    return restored;
  };

  const reconcileWallet = (txId: string | null | undefined, patch?: WalletReconcilePatch): number => {
    if (txId) pendingOptimisticDeltas.delete(String(txId));
    const p = patch || {};
    const hasBalance = typeof p.balance === 'number' && Number.isFinite(p.balance) && p.balance >= 0;
    const authBalance = hasBalance ? Math.floor(p.balance!) : deps.getAuthoritativeBalance();
    deps.onPersistPatch?.(p, authBalance, hasBalance);
    const effective = computeEffectiveWalletBalance();
    deps.onRenderBalance(effective);
    return effective;
  };

  return {
    pendingOptimisticDeltas,
    computeEffectiveWalletBalance,
    applyOptimisticWalletDelta,
    rollbackOptimisticWallet,
    reconcileWallet,
  };
}

function initSessionStore(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (typeof localStorage !== 'undefined') {
    const oldBase = localStorage.getItem('gamepad_api_base') || localStorage.getItem('crickiq_api_base');
    if (oldBase && (oldBase.includes('workers.dev') || oldBase.includes('amr-shah') || oldBase.includes('gamespad-win'))) {
      localStorage.removeItem('gamepad_api_base');
      localStorage.removeItem('crickiq_api_base');
    }
  }

  const isStaging = window.location.hostname.includes('staging') || window.location.hostname.includes('gamepad-staging');
  const API_BASE =
    (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_API_URL : null) ||
    window.GAMEPAD_CONFIG?.API_BASE ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('gamepad_api_base') : null) ||
    (isStaging ? 'https://staging-api.gamepad.win' : 'https://api.gamepad.win');

  const rawOrigin = window.GAMEPAD_CONFIG?.SITE_URL || window.location?.origin || '';
  const SITE_URL = (/^https:\/\/([a-z0-9-]+\.)?gamepad\.win$/i.test(rawOrigin)
    ? rawOrigin
    : isStaging
    ? 'https://staging.gamepad.win'
    : 'https://play.gamepad.win'
  ).replace(/\/+$/, '');

  const CACHE_KEY = 'gamepad_session_cache';
  const CACHE_TIME_KEY = 'gamepad_session_time';
  const TTL_MS = 60 * 1000;

  let countdownInterval: ReturnType<typeof setInterval> | null = null;
  let currentRanksGame = 'all';
  let currentRanksTimeframe = 'daily';

  function escapeHTML(str: unknown): string {
    if (!str) return '';
    return String(str).replace(/[&<>'"]/g, (tag) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }

  function resolvePlayerId(): string {
    let id = localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id');
    if (!id) {
      id = 'player_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    }
    localStorage.setItem('gamepad_player_id', id);
    localStorage.setItem('crickiq_player_id', id);
    return id;
  }

  async function fetchSession(forceRefresh = false): Promise<SessionHydrationPayload | null> {
    const cached = sessionStorage.getItem(CACHE_KEY) || sessionStorage.getItem('crickiq_session_cache');
    const cachedTime = parseInt(
      sessionStorage.getItem(CACHE_TIME_KEY) || sessionStorage.getItem('crickiq_session_time') || '0',
      10
    );
    const now = Date.now();

    if (!forceRefresh && cached && now - cachedTime < TTL_MS) {
      try {
        const parsed = JSON.parse(cached) as SessionHydrationPayload;
        hydrateAll(parsed);
        return parsed;
      } catch {
        // Fall through to network fetch
      }
    }

    const playerId = resolvePlayerId();
    const storedSessionToken = localStorage.getItem('gamepad_session_token') || '';

    try {
      const reqHeaders: Record<string, string> = {
        'X-Player-ID': playerId,
        'Content-Type': 'application/json',
      };
      if (storedSessionToken) reqHeaders['X-Session-Token'] = storedSessionToken;

      const res = await fetch(`${API_BASE}/api/session?playerId=${encodeURIComponent(playerId)}`, {
        credentials: 'include',
        headers: reqHeaders,
      });

      if (res.ok) {
        const data = (await res.json()) as SessionHydrationPayload;
        if (data.sessionToken) {
          localStorage.setItem('gamepad_session_token', data.sessionToken);
        }
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
        sessionStorage.setItem(CACHE_TIME_KEY, String(now));

        if (data.player) {
          localStorage.setItem('crickiq_streak', String(data.player.streak?.current ?? 0));
          localStorage.setItem('crickiq_player_nickname', data.player.nickname || '');
          localStorage.setItem('gamepad_player_nickname', data.player.nickname || '');
          if (data.player.email) localStorage.setItem('crickiq_player_email', data.player.email);
          if (data.player.avatarUrl) localStorage.setItem('crickiq_player_avatar', data.player.avatarUrl);
          if (data.player.googleSub) localStorage.setItem('crickiq_google_sub', data.player.googleSub);
          if (data.player.eloRating) localStorage.setItem('crickiq_elo', String(data.player.eloRating));
          if (data.player.wallet) {
            localStorage.setItem('gamepad_wallet_credits', String(data.player.wallet.balance));
            window.dispatchEvent(new CustomEvent('gamepad-wallet-updated', { detail: data.player.wallet }));
          }
          if (data.player.entitlements) {
            try {
              const rawProg = JSON.parse(localStorage.getItem('gamepad_win_progress_v2') || '{}');
              const ent = data.player.entitlements;
              const activePasses = Array.isArray(ent.activePasses) ? ent.activePasses : [];
              rawProg.activePasses = activePasses;
              rawProg.adFreePass = Boolean(
                ent.adFreePass || activePasses.includes('ad_free') || activePasses.includes('vip_all_access')
              );
              if (data.player.wallet && typeof data.player.wallet.balance === 'number') {
                rawProg.arcadeCoins = data.player.wallet.balance;
              }
              if (ent.unlockedCosmetics && typeof ent.unlockedCosmetics === 'object') {
                rawProg.unlockedCosmetics = rawProg.unlockedCosmetics || {};
                for (const g of Object.keys(ent.unlockedCosmetics)) {
                  const merged = new Set([
                    ...(rawProg.unlockedCosmetics[g] || []),
                    ...(ent.unlockedCosmetics[g] || []),
                  ]);
                  rawProg.unlockedCosmetics[g] = Array.from(merged);
                }
              }
              if (ent.equippedCosmetics && typeof ent.equippedCosmetics === 'object') {
                rawProg.equippedCosmetics = { ...(rawProg.equippedCosmetics || {}), ...ent.equippedCosmetics };
                if (ent.equippedCosmetics.slice) {
                  rawProg.sliceBladeSkin = ent.equippedCosmetics.slice;
                }
              }
              localStorage.setItem('gamepad_win_progress_v2', JSON.stringify(rawProg));
              window.dispatchEvent(new CustomEvent('gamepad-shop-updated', { detail: ent }));
            } catch {}
          }
          if (typeof data.player.dailyRewardedArcadeRuns === 'number') {
            localStorage.setItem(
              'gamepad_daily_rewarded_arcade_runs',
              String(data.player.dailyRewardedArcadeRuns)
            );
          }
        }

        window.__SESSION_STATE__ = data;
        hydrateAll(data);
        window.dispatchEvent(new CustomEvent('gamepad-session-updated', { detail: data }));
        window.dispatchEvent(new CustomEvent('crickiq-session-updated', { detail: data }));
        return data;
      }
    } catch (err) {
      console.warn('[CrickIQ] Session fetch failed, using local cache if available:', err);
    }

    if (cached) {
      try {
        const parsed = JSON.parse(cached) as SessionHydrationPayload;
        hydrateAll(parsed);
        return parsed;
      } catch {}
    }

    return null;
  }

  function hydrateAll(session: SessionHydrationPayload): void {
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

  const DEFAULT_GAMING_AVATARS = [
    '/assets/avatars/avatar-1.svg',
    '/assets/avatars/avatar-2.svg',
    '/assets/avatars/avatar-3.svg',
    '/assets/avatars/avatar-4.svg',
    '/assets/avatars/avatar-5.svg',
    '/assets/avatars/avatar-6.svg',
    '/assets/avatars/avatar-7.svg',
    '/assets/avatars/avatar-8.svg',
  ];

  function getDefaultAvatar(seed?: string): string {
    if (!seed) return DEFAULT_GAMING_AVATARS[0]!;
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    const idx = Math.abs(hash) % DEFAULT_GAMING_AVATARS.length;
    return DEFAULT_GAMING_AVATARS[idx]!;
  }

  function getPlayerGamerTitle(level?: number, wins?: number): string {
    const l = level || 1;
    const w = wins || 0;
    if (l >= 10 || w >= 50) return 'Grandmaster';
    if (l >= 7 || w >= 30) return 'Master Tactician';
    if (l >= 5 || w >= 20) return 'Puzzle Strategist';
    if (l >= 3 || w >= 10) return 'Puzzle Specialist';
    if (l >= 2 || w >= 3) return 'Puzzle Solver';
    return 'Apprentice';
  }

  function hydrateUniversal(session: SessionHydrationPayload): void {
    const { player, todayWicket } = session;

    const effectiveAvatar =
      player?.avatarUrl ||
      localStorage.getItem('crickiq_player_avatar') ||
      getDefaultAvatar(player?.id || player?.nickname || 'guest');

    if (player?.avatarUrl) {
      localStorage.setItem('crickiq_player_avatar', player.avatarUrl);
    }

    document
      .querySelectorAll<HTMLImageElement>(
        'img[alt="Profile Avatar"], header img[alt="Profile"], #profile-avatar, #profile-share-avatar, #user-sticky-avatar, .player-avatar-target'
      )
      .forEach((img) => {
        img.src = effectiveAvatar;
        img.removeAttribute('data-alt');
      });

    const streak = player?.streak?.current ?? 0;
    document.querySelectorAll('#header-streak-count, #home-streak-display, #drawer-streak-num').forEach((el) => {
      el.textContent = String(streak);
    });

    const credits =
      player?.wallet && typeof player.wallet.balance === 'number'
        ? player.wallet.balance
        : typeof localStorage !== 'undefined'
        ? parseInt(localStorage.getItem('gamepad_wallet_credits') || '0', 10)
        : 0;
    const countEl = document.getElementById('header-credits-count');
    if (countEl) {
      countEl.textContent = String(credits);
    } else {
      const pill = document.getElementById('header-credits-pill');
      if (pill) {
        pill.innerHTML = `<span class="credit-coin flex items-center justify-center text-amber-400" aria-hidden="true"><span class="material-symbols-outlined text-[15px]">toll</span></span> <span id="header-credits-count" class="font-mono font-bold">${credits}</span> <span class="hidden sm:inline text-[11px] text-[#AAB7D4]">Credits</span>`;
      }
    }
    document.querySelectorAll('#wallet-balance-display, .player-credits-target').forEach((el) => {
      el.textContent = `${credits} Credits`;
    });

    if (todayWicket?.dayNumber) {
      const num = String(todayWicket.dayNumber).padStart(3, '0');
      document.querySelectorAll('#daily-wicket-label, #header-wicket-text, #home-wicket-label').forEach((el) => {
        if (el.id === 'daily-wicket-label') el.textContent = `DAILY WICKET #${num}`;
        if (el.id === 'home-wicket-label') el.textContent = `TODAY'S WICKET #${num}`;
      });
    }

    initCanonicalCountdown(session.secondsUntilNextWicket);
  }

  function initCanonicalCountdown(initialSeconds?: number): void {
    if (typeof initialSeconds !== 'number') return;
    let secondsLeft = initialSeconds;

    if (countdownInterval) clearInterval(countdownInterval);

    function tick(): void {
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

  function hydrateStatsScreen(session: SessionHydrationPayload): void {
    const { player, leaderboard } = session;
    if (!player) return;

    const cloudPill = document.getElementById('profile-cloud-backup-pill');
    if (cloudPill) {
      const isSignedIn =
        !player.isAnonymous || Boolean(player.googleSub) || Boolean(localStorage.getItem('crickiq_google_sub'));
      if (isSignedIn) {
        cloudPill.style.display = 'none';
      } else {
        cloudPill.style.display = 'flex';
        cloudPill.className =
          'flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-[#0B1742] border border-[#08BCEB]/30 shadow-lg gap-3';
        cloudPill.innerHTML = `
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-[#08BCEB]/15 border border-[#08BCEB]/30 flex items-center justify-center text-[#08BCEB] shrink-0">
              <span class="material-symbols-outlined text-[20px]">cloud_sync</span>
            </div>
            <div class="flex flex-col min-w-0">
              <span class="font-headline-md text-[14px] font-bold text-white leading-tight truncate">Save your daily streak</span>
              <span class="font-body-md text-[11px] text-[#AAB7D4] mt-0.5 leading-tight truncate">Sign in with Google to sync stats across devices</span>
            </div>
          </div>
          <button onclick="if(window.triggerGoogleSignIn){window.triggerGoogleSignIn();}else if(window.toggleNavDrawer){window.toggleNavDrawer();}" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] text-white font-headline-md text-[12px] font-bold uppercase tracking-wider shrink-0 transition-transform active:scale-95 shadow-md shadow-[#08BCEB]/20 cursor-pointer">
            Sign In
          </button>
        `;
      }
    }

    const effectiveAvatar =
      player.avatarUrl || getDefaultAvatar(player.id || player.nickname || 'guest');

    const avatarImg = document.getElementById('profile-avatar') as HTMLImageElement | null;
    if (avatarImg) {
      avatarImg.src = effectiveAvatar;
      avatarImg.removeAttribute('data-alt');
    }

    const nameEl = document.getElementById('profile-player-name');
    if (nameEl) {
      const isGuest = player.isAnonymous && !player.googleSub && !localStorage.getItem('crickiq_google_sub');
      const rawName = (player.nickname || '').trim();
      nameEl.textContent =
        isGuest || /^player_[a-z0-9]+$/i.test(rawName) ? 'Guest Player' : rawName || 'Player';
    }

    const verifiedBadge = document.getElementById('profile-verified-badge');
    if (verifiedBadge) {
      verifiedBadge.style.display = player.isAnonymous ? 'none' : 'inline-block';
    }

    const tierEl = document.getElementById('profile-player-tier');
    if (tierEl) {
      tierEl.textContent = getPlayerGamerTitle(player.level, player.stats?.totalWins);
    }

    const levelBadge = document.getElementById('profile-level-badge');
    if (levelBadge) {
      levelBadge.textContent = `LVL ${player.level || 1}`;
    }

    const eloRankEl = document.getElementById('profile-elo-rank');
    if (eloRankEl) {
      if ((player.stats?.totalWins || 0) > 0 && leaderboard?.userRank?.rank) {
        eloRankEl.textContent = `#${leaderboard.userRank.rank} (${leaderboard.userRank.percentile || 'Top 10%'})`;
      } else {
        eloRankEl.textContent = 'Unranked';
      }
    }

    const ratingPtsEl = document.getElementById('profile-rating-pts');
    const todayScore = leaderboard?.userRank?.score || 0;
    if (ratingPtsEl) ratingPtsEl.textContent = todayScore.toLocaleString();

    const streakCurrentEl = document.getElementById('profile-streak-current');
    const streakBestEl = document.getElementById('profile-streak-best');
    const platformStreak = session.platform?.streaks?.platformDaily;
    if (streakCurrentEl) {
      streakCurrentEl.textContent = `${platformStreak ? platformStreak.current : player.streak?.current || 0}D`;
    }
    if (streakBestEl) {
      streakBestEl.textContent = `Best: ${platformStreak ? platformStreak.max : player.streak?.max || 0}D`;
    }

    const gsStreakEl = document.getElementById('profile-grandslam-streak');
    if (gsStreakEl && session.platform?.streaks?.grandSlam) {
      gsStreakEl.textContent = `${session.platform.streaks.grandSlam.current}D`;
    }
    const gsBestEl = document.getElementById('profile-grandslam-best');
    if (gsBestEl && session.platform?.streaks?.grandSlam) {
      gsBestEl.textContent = `Best: ${session.platform.streaks.grandSlam.max}D`;
    }

    const shareTitle = document.getElementById('profile-share-card-title');
    if (shareTitle) {
      const isGuest = player.isAnonymous && !player.googleSub && !localStorage.getItem('crickiq_google_sub');
      const rawName = (player.nickname || '').trim();
      const displayName = isGuest || /^player_[a-z0-9]+$/i.test(rawName) ? 'Guest' : rawName || 'Player';
      shareTitle.textContent = `${displayName}'s Player Card`;
    }
    const shareAvatar = document.getElementById('profile-share-avatar') as HTMLImageElement | null;
    if (shareAvatar) {
      shareAvatar.src = effectiveAvatar;
    }
    const shareSub = document.getElementById('profile-share-card-subtitle');
    if (shareSub) {
      const rankStr = leaderboard?.userRank?.rank
        ? `Rank #${leaderboard.userRank.rank}`
        : `Today: ${todayScore} PTS`;
      shareSub.textContent = `${rankStr} • ${player.stats?.winRate || 0}% Win Rate • ${player.duels?.won || 0} Duels Won`;
    }

    let effPlayed = player.stats?.totalPlayed || 0;
    let effWins = player.stats?.totalWins || 0;
    let effWinRate = player.stats?.winRate || 0;

    if (effPlayed === 0 && session.platform?.career) {
      let careerPlayed = 0;
      let careerWins = 0;
      Object.values(session.platform.career).forEach((c) => {
        careerPlayed += c.completed || 0;
        careerWins += c.won || 0;
      });
      if (careerPlayed > 0) {
        effPlayed = careerPlayed;
        effWins = careerWins;
        effWinRate = Math.round((careerWins / careerPlayed) * 100);
      }
    }

    const winRateEl = document.getElementById('profile-win-rate');
    if (winRateEl) winRateEl.textContent = `${effWinRate}%`;

    const solvedCountEl = document.getElementById('profile-solved-count');
    if (solvedCountEl) solvedCountEl.textContent = `${effWins}/${effPlayed} Solved`;

    const avgGuessesEl = document.getElementById('profile-avg-guesses');
    if (avgGuessesEl) {
      avgGuessesEl.textContent = (player.stats?.totalWins || 0) > 0 ? player.stats?.avgBallsPerSolve || '—' : '—';
    }

    const avgBarEl = document.getElementById('profile-avg-bar');
    if (avgBarEl) {
      if ((player.stats?.totalWins || 0) > 0) {
        const val = parseFloat(player.stats?.avgBallsPerSolve || '3.0') || 3.0;
        const pct = Math.max(10, Math.min(100, Math.round(((7 - val) / 6) * 100)));
        avgBarEl.style.width = `${pct}%`;
      } else {
        avgBarEl.style.width = '0%';
      }
    }

    const solveSpeedEl = document.getElementById('profile-solve-speed');
    if (solveSpeedEl) {
      solveSpeedEl.textContent =
        (player.stats?.totalWins || 0) > 0 && player.stats?.medianSolveSeconds
          ? `${player.stats.medianSolveSeconds}s`
          : '—';
    }

    const duelsRateEl = document.getElementById('profile-duels-rate');
    if (duelsRateEl) duelsRateEl.textContent = `${player.duels?.winRate || 0}% WR`;

    const duelsRecordEl = document.getElementById('profile-duels-record');
    if (duelsRecordEl) duelsRecordEl.textContent = `${player.duels?.won || 0}-${player.duels?.lost || 0}`;

    const duelsSubEl = document.getElementById('profile-duels-sub');
    if (duelsSubEl) {
      duelsSubEl.textContent = (player.duels?.played || 0) > 0 ? `${player.duels?.won || 0} wins` : 'No duels played';
    }

    const duelsTotalEl = document.getElementById('profile-duels-total');
    if (duelsTotalEl) {
      duelsTotalEl.textContent = `${player.duels?.played || 0} matches completed`;
    }

    hydrateGuessDistribution(player.stats);
    hydrateHonorBadges(player.badges);
    hydrateMascotTrophies(player.achievements);
    setupStatsActionButtons(session);
  }

  function hydrateGuessDistribution(stats?: SessionPlayerSnapshot['stats']): void {
    if (!stats || !stats.guessDistribution) return;
    const dist = stats.guessDistribution;
    const totalWins = stats.totalWins || 0;

    let maxVal = 0;
    let mostCommonGuess: number | null = null;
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
        modeEl.textContent = 'Daily Platform Breakdown';
      }
    }

    for (let i = 1; i <= 6; i++) {
      const count = dist[i] || 0;
      const barEl = document.getElementById(`dist-bar-${i}`);
      const valEl = document.getElementById(`dist-val-${i}`);

      if (barEl) {
        if (totalWins === 0) {
          barEl.style.width = '0%';
          barEl.className =
            'bg-surface-variant text-on-surface h-full rounded px-2 flex items-center justify-end font-bold text-[11px] opacity-30';
        } else {
          const pct = maxVal > 0 ? Math.max(8, Math.round((count / maxVal) * 100)) : 0;
          barEl.style.width = `${pct}%`;
          if (count === maxVal && maxVal > 0) {
            barEl.className =
              'bg-primary-container text-on-primary-container h-full rounded px-2 flex items-center justify-between font-extrabold text-[12px] shadow-[0_0_12px_rgba(255, 194, 28,0.3)]';
          } else {
            barEl.className =
              'bg-surface-variant text-on-surface h-full rounded px-2 flex items-center justify-end font-bold text-[11px]';
          }
        }
      }
      if (valEl) {
        valEl.textContent = String(count);
      }
    }
  }

  function hydrateHonorBadges(badges?: SessionPlayerSnapshot['badges']): void {
    if (!Array.isArray(badges)) return;
    const unlockedCount = badges.filter((b) => b.unlocked).length;
    const countEl = document.getElementById('profile-badges-summary');
    if (countEl) countEl.textContent = `${unlockedCount} / ${badges.length} Unlocked`;

    badges.forEach((badge) => {
      const badgePill = document.getElementById(`badge-pill-${badge.id}`);
      const badgeCard = document.getElementById(`badge-card-${badge.id}`);
      if (badgePill) {
        if (badge.unlocked) {
          badgePill.className =
            'font-label-sm-mono text-[9px] px-1.5 py-0.5 rounded bg-primary-container text-on-primary-container font-extrabold uppercase';
          badgePill.textContent = 'Done';
        } else {
          badgePill.className =
            'font-label-sm-mono text-[9px] px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-bold uppercase';
          badgePill.textContent = `${badge.progress || 0}/${badge.target}`;
        }
      }
      if (badgeCard) {
        badgeCard.classList.toggle('opacity-60', !badge.unlocked);
      }
    });
  }

  const CANONICAL_MASCOTS = [
    { id: 'unicorn_sparkle', icon: 'auto_awesome', name: 'Sparkle', title: 'Magical Matcher', hint: '1st puzzle' },
    { id: 'tweety_pip', icon: 'flutter_dash', name: 'Pip', title: 'Cheerful Chirper', hint: '2+ games' },
    { id: 'bear_honey', icon: 'favorite', name: 'Barnaby', title: 'Cozy Thinker', hint: '3 puzzles' },
    { id: 'eagle_soar', icon: 'visibility', name: 'Eddie', title: 'Eagle Eyes', hint: '0 mistakes' },
    { id: 'wise_owl', icon: 'menu_book', name: 'Prof. Hoot', title: 'Curious Mind', hint: 'Letter Friends' },
    { id: 'dolphin_splash', icon: 'water_drop', name: 'Splash', title: 'Playful Counter', hint: 'Count & Match' },
    { id: 'lion_brave', icon: 'military_tech', name: 'Leo', title: 'Brave Explorer', hint: '6-pair mode' },
    { id: 'star_champion', icon: 'grade', name: 'Star Champ', title: 'Star Champion', hint: '20 stars' },
    { id: 'rainbow_trophy', icon: 'emoji_events', name: 'Rainbow Cup', title: 'Grand Explorer', hint: 'All 3 games' },
  ];

  function hydrateMascotTrophies(serverAchievements?: SessionPlayerSnapshot['achievements']): void {
    const gridEl = document.getElementById('stats-mascot-grid');
    if (!gridEl) return;

    const unlockedIds = new Set<string>();
    if (Array.isArray(serverAchievements)) {
      serverAchievements.forEach((a) => unlockedIds.add(typeof a === 'string' ? a : a.awardId));
    }
    try {
      const local = JSON.parse(localStorage.getItem('gamepad_kids_awards_v1') || '{}');
      if (Array.isArray(local.unlockedIds)) {
        local.unlockedIds.forEach((id: string) => unlockedIds.add(id));
      }
    } catch {}

    const summaryEl = document.getElementById('profile-mascots-summary');
    if (summaryEl) {
      summaryEl.textContent = `${unlockedIds.size} / ${CANONICAL_MASCOTS.length} Companions`;
    }

    gridEl.replaceChildren();
    CANONICAL_MASCOTS.forEach((m) => {
      const isUnlocked = unlockedIds.has(m.id);
      const card = document.createElement('div');
      card.className = `flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-all ${
        isUnlocked
          ? 'bg-surface-container-high border-primary-container/40 shadow-sm'
          : 'bg-surface-container-low border-outline-variant/20 opacity-50'
      }`;
      card.innerHTML = `
        <div class="mb-1 ${isUnlocked ? 'text-[#FFC21C]' : 'text-slate-400'}"><span class="material-symbols-outlined text-2xl">${m.icon}</span></div>
        <div class="font-title-md text-[11px] font-bold text-primary truncate w-full">${m.name}</div>
        <div class="font-label-sm-mono text-[9px] ${isUnlocked ? 'text-primary-container font-semibold' : 'text-on-surface-variant'} truncate w-full">${isUnlocked ? 'Unlocked' : m.hint}</div>
      `;
      gridEl.appendChild(card);
    });
  }

  function setupStatsActionButtons(session: SessionHydrationPayload): void {
    const exportBtn = document.getElementById('btn-export-stats');
    if (exportBtn && !exportBtn.dataset.bound) {
      exportBtn.dataset.bound = 'true';
      exportBtn.onclick = () => {
        const statsData = {
          exportedAt: new Date().toISOString(),
          player: session.player || {},
          platform: session.platform || {},
          leaderboard: session.leaderboard || {},
        };
        const blob = new Blob([JSON.stringify(statsData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gamepad-stats-${session.player?.nickname || 'player'}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      };
    }

    const shareBtn = document.getElementById('btn-share-career');
    if (shareBtn && !shareBtn.dataset.bound) {
      shareBtn.dataset.bound = 'true';
      shareBtn.onclick = () => {
        const player = session.player || {};
        const streak = session.platform?.streaks?.platformDaily?.current || player.streak?.current || 0;
        const gs = session.platform?.streaks?.grandSlam?.current || 0;
        const todayScore = session.leaderboard?.userRank?.score || 0;
        const rankStr = session.leaderboard?.userRank?.rank
          ? `Rank #${session.leaderboard.userRank.rank}`
          : `Today: ${todayScore} PTS`;
        const shareBody =
          `GAMEPAD.win Player Card\n` +
          `Player: ${player.nickname || 'Player'} | ${rankStr}\n` +
          `Daily Streak: ${streak}D | Grand Slams: ${gs}D\n` +
          `Solved: ${player.stats?.totalWins || 0}/${player.stats?.totalPlayed || 0} (${player.stats?.winRate || 0}% Win Rate)\n` +
          `Duels: ${player.duels?.won || 0}W - ${player.duels?.lost || 0}L\n\n` +
          `Play daily games on GAMEPAD.win:`;
        if (navigator.share) {
          navigator
            .share({
              title: `${player.nickname || 'Player'} - GAMEPAD.win Player Card`,
              text: shareBody,
              url: SITE_URL,
            })
            .catch(() => {});
        } else {
          window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareBody + ' ' + SITE_URL)}`, '_blank');
        }
      };
    }

    const resetStreakBtn = document.getElementById('btn-reset-streak');
    if (resetStreakBtn && !resetStreakBtn.dataset.bound) {
      resetStreakBtn.dataset.bound = 'true';
      resetStreakBtn.onclick = async () => {
        if (!confirm('Are you sure you want to reset your local streak to 0?')) return;

        localStorage.setItem('crickiq_streak', '0');
        localStorage.setItem('crickiq_max_streak', '0');

        const streakCurrentEl = document.getElementById('profile-streak-current');
        if (streakCurrentEl) streakCurrentEl.textContent = '0D';
        const streakBestEl = document.getElementById('profile-streak-best');
        if (streakBestEl) streakBestEl.textContent = 'Best: 0D';
        const gsStreakEl = document.getElementById('profile-grandslam-streak');
        if (gsStreakEl) gsStreakEl.textContent = '0D';
        const gsBestEl = document.getElementById('profile-grandslam-best');
        if (gsBestEl) gsBestEl.textContent = 'Best: 0D';

        document.querySelectorAll('#header-streak-count, #home-streak-display, #drawer-streak-num').forEach((el) => {
          el.textContent = '0';
        });

        if (session.player?.streak) session.player.streak.current = 0;
        if (session.platform?.streaks?.platformDaily) session.platform.streaks.platformDaily.current = 0;
        if (session.platform?.streaks?.grandSlam) session.platform.streaks.grandSlam.current = 0;
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(session));

        try {
          const playerId = localStorage.getItem('crickiq_player_id');
          const token = localStorage.getItem('gamepad_session_token') || '';
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId || '',
          };
          if (token) headers['X-Session-Token'] = token;
          await fetch(`${API_BASE}/api/player/reset-streak`, {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({ playerId }),
          });
        } catch (e) {
          console.warn('[CrickIQ] Streak reset API call failed, kept local reset:', e);
        }

        const origContent = resetStreakBtn.innerHTML;
        resetStreakBtn.innerHTML = `<span class="material-symbols-outlined text-[14px]">check</span><span>Streak Reset!</span>`;
        setTimeout(() => {
          resetStreakBtn.innerHTML = origContent;
        }, 2000);
      };
    }
  }

  function hydrateRanksScreen(session: SessionHydrationPayload): void {
    const { player, leaderboard } = session;
    if (!leaderboard) return;

    const stickyRank = document.getElementById('user-sticky-rank');
    if (stickyRank) stickyRank.textContent = leaderboard.userRank?.rank ? `#${leaderboard.userRank.rank}` : '—';

    const stickyAvatar = document.getElementById('user-sticky-avatar') as HTMLImageElement | null;
    if (stickyAvatar && player?.avatarUrl) {
      stickyAvatar.src = player.avatarUrl;
      stickyAvatar.removeAttribute('data-alt');
    }

    const stickyName = document.getElementById('user-sticky-name');
    if (stickyName) stickyName.textContent = player?.nickname ? `${player.nickname} (You)` : 'You';

    const stickyPercentile = document.getElementById('user-sticky-percentile');
    if (stickyPercentile) {
      if (leaderboard.userRank?.rank && leaderboard.userRank.rank > 0 && leaderboard.userRank.percentile) {
        stickyPercentile.textContent = `Top ${leaderboard.userRank.percentile}%`;
      } else {
        stickyPercentile.textContent = 'Unranked';
      }
    }

    const stickyStatus = document.getElementById('user-sticky-status');
    if (stickyStatus) {
      if (session.platform?.today) {
        const solved = session.platform.today.completedCount ?? session.platform.today.gamesCompleted ?? 0;
        const bonusTxt =
          solved >= 3 ? ' · Grand Slam Sweep (+200)' : ` · Solve ${Math.max(0, 3 - solved)} more for Grand Slam`;
        stickyStatus.textContent = `${solved} solved today${bonusTxt}`;
      } else {
        stickyStatus.textContent = 'Unplayed today';
      }
    }

    const authBanner = document.getElementById('ranks-auth-banner');
    const standingCard = document.getElementById('user-standing-card');
    const syncRanksAuthBanner = (): void => {
      const isSignedIn = Boolean(localStorage.getItem('crickiq_google_sub'));
      if (authBanner) authBanner.classList.toggle('hidden', isSignedIn);
      if (standingCard) standingCard.classList.toggle('hidden', !isSignedIn);
    };
    syncRanksAuthBanner();
    const ranksSigninBtn = document.getElementById('ranks-google-signin-btn');
    if (ranksSigninBtn && !ranksSigninBtn.dataset.bound) {
      ranksSigninBtn.dataset.bound = 'true';
      ranksSigninBtn.addEventListener('click', () => {
        if (typeof window.triggerGoogleSignIn === 'function') {
          window.triggerGoogleSignIn();
        }
      });
      window.addEventListener('gamepad-auth-changed', () => {
        syncRanksAuthBanner();
        void fetchLeaderboardForGame(currentRanksGame, currentRanksTimeframe);
      });
    }

    const syncGamePillsForTimeframe = (tf: string): void => {
      const gameSel = document.getElementById('ranks-game-selector');
      if (!gameSel) return;
      if (tf === 'weekly') {
        gameSel.classList.add('hidden');
        currentRanksGame = 'all';
        return;
      }
      gameSel.classList.remove('hidden');
      const targetGroup = tf === 'arcade' ? 'arcade' : 'puzzle';
      let firstMatch: Element | null = null;
      gameSel.querySelectorAll('button[data-game]').forEach((b) => {
        const grp = b.getAttribute('data-group') || 'puzzle';
        if (grp === targetGroup) {
          b.classList.remove('hidden');
          b.classList.add('flex');
          if (!firstMatch) firstMatch = b;
        } else {
          b.classList.add('hidden');
          b.classList.remove('flex');
        }
      });
      const currentBtn = gameSel.querySelector(`button[data-game="${currentRanksGame}"][data-group="${targetGroup}"]`);
      const activeBtn = currentBtn || firstMatch;
      if (activeBtn) {
        currentRanksGame = activeBtn.getAttribute('data-game') || 'all';
        gameSel.querySelectorAll(`button[data-group="${targetGroup}"]`).forEach((b) => {
          b.className =
            b === activeBtn
              ? 'flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1769F5] text-white font-mono text-xs font-bold shadow-md whitespace-nowrap cursor-pointer'
              : 'flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0B1742] border border-[#26365F] text-[#AAB7D4] hover:text-[#F8FAFF] font-mono text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer';
        });
      }
    };

    const timeframeSelector = document.getElementById('ranks-timeframe-selector');
    if (timeframeSelector && !timeframeSelector.dataset.bound) {
      timeframeSelector.dataset.bound = 'true';
      timeframeSelector.querySelectorAll('button[data-timeframe]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          timeframeSelector.querySelectorAll('button[data-timeframe]').forEach((b) => {
            b.className =
              'flex-1 py-2 rounded-lg text-[#AAB7D4] hover:text-[#F8FAFF] font-display text-xs tracking-wider uppercase text-center transition-all cursor-pointer';
          });
          btn.className =
            'flex-1 py-2 rounded-lg bg-[#12224F] text-[#08BCEB] border border-[#08BCEB]/50 font-display text-xs tracking-wider uppercase text-center shadow-md transition-all font-bold cursor-pointer';
          currentRanksTimeframe = btn.getAttribute('data-timeframe') || 'daily';
          syncGamePillsForTimeframe(currentRanksTimeframe);
          await fetchLeaderboardForGame(currentRanksGame, currentRanksTimeframe);
        });
      });
    }

    const gameSelector = document.getElementById('ranks-game-selector');
    if (gameSelector && !gameSelector.dataset.bound) {
      gameSelector.dataset.bound = 'true';
      gameSelector.querySelectorAll('button[data-game]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetGroup = btn.getAttribute('data-group') || 'puzzle';
          gameSelector.querySelectorAll(`button[data-group="${targetGroup}"]`).forEach((b) => {
            b.className =
              'flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0B1742] border border-[#26365F] text-[#AAB7D4] hover:text-[#F8FAFF] font-mono text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer';
          });
          btn.className =
            'flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1769F5] text-white font-mono text-xs font-bold shadow-md whitespace-nowrap cursor-pointer';
          currentRanksGame = btn.getAttribute('data-game') || 'all';
          await fetchLeaderboardForGame(currentRanksGame, currentRanksTimeframe);
        });
      });
      syncGamePillsForTimeframe(currentRanksTimeframe);
      void fetchLeaderboardForGame(currentRanksGame, currentRanksTimeframe);
    }

    const stickyScore = document.getElementById('user-sticky-score');
    if (stickyScore) stickyScore.textContent = (leaderboard?.userRank?.score || 0).toLocaleString();

    const stickyStreak = document.getElementById('user-sticky-streak');
    if (stickyStreak) stickyStreak.textContent = String(player?.streak?.current || 0);

    if (leaderboard) {
      renderLeaderboardEntries(leaderboard);
    }
  }

  async function fetchLeaderboardForGame(gameId = 'all', timeframe = 'daily'): Promise<void> {
    try {
      const playerId = localStorage.getItem('crickiq_player_id') || '';
      const res = await fetch(
        `${API_BASE}/api/scores/leaderboard?game=${encodeURIComponent(gameId)}&timeframe=${encodeURIComponent(timeframe)}`,
        {
          headers: {
            'X-Player-ID': playerId,
          },
        }
      );
      if (!res.ok) return;
      const data = await res.json();
      renderLeaderboardEntries(data);
    } catch (err) {
      console.warn('[Leaderboard] Fetch error:', err);
    }
  }

  function renderLeaderboardEntries(data: any): void {
    if (!data) return;
    const entries: any[] =
      Array.isArray(data.entries) && data.entries.length > 0
        ? data.entries
        : Array.isArray(data.leaderboard) && data.leaderboard.length > 0
        ? data.leaderboard
        : Array.isArray(data.podium)
        ? data.podium.concat(data.topPlayers || [])
        : [];
    if (!Array.isArray(entries)) return;

    const isGrandSlam =
      data.game === 'all' || data.game === 'grand_slam' || Boolean(data.competitionId?.includes('grand_slam'));
    const totalCount = data.gamesTotal || 7;

    const getEntryDuration = (e: any): number => {
      if (typeof e.durationSeconds === 'number') return e.durationSeconds;
      if (typeof e.totalDurationSeconds === 'number') return e.totalDurationSeconds;
      if (typeof e.tries === 'string') {
        const parsed = parseInt(e.tries, 10);
        if (!isNaN(parsed)) return parsed;
      }
      return 0;
    };

    const getEntryScore = (e: any): number => Number(e.totalScore ?? e.score ?? 0);

    const getDisplayName = (e: any, fallback: string): string => {
      if (e.nickname && String(e.nickname).trim()) return String(e.nickname).trim();
      if (e.isBot) return 'Bot Player';
      return fallback;
    };

    const renderSlot = (slotIndex: number, fallbackLabel: string) => {
      const pos = slotIndex + 1;
      const nameEl = document.getElementById(`podium-rank-${pos}-name`);
      const scoreEl = document.getElementById(`podium-rank-${pos}-score`);
      const streakEl = document.getElementById(`podium-rank-${pos}-streak`);
      const triesEl = document.getElementById(`podium-rank-${pos}-attempts`);
      const botEl = document.getElementById(`podium-rank-${pos}-bot`);

      const e = entries[slotIndex];
      if (e) {
        const dur = getEntryDuration(e);
        if (nameEl) nameEl.textContent = getDisplayName(e, `Player ${pos}`);
        if (scoreEl) scoreEl.textContent = `${getEntryScore(e).toLocaleString()} pts`;
        if (streakEl) {
          streakEl.textContent = isGrandSlam
            ? `${e.gamesSolved ?? e.solved ?? 1}/${totalCount} SOLVED${e.hasGrandSlamBonus ? ' ★' : ''}`
            : e.attemptsCount
            ? `${e.attemptsCount} tries`
            : `${dur}s`;
        }
        if (triesEl) triesEl.textContent = `${dur}s`;
        if (botEl) botEl.classList.toggle('hidden', !e.isBot);
      } else {
        if (nameEl) nameEl.textContent = fallbackLabel;
        if (scoreEl) scoreEl.textContent = '— pts';
        if (streakEl) streakEl.textContent = isGrandSlam ? `${totalCount} Games Open` : 'Open';
        if (triesEl) triesEl.textContent = '—';
        if (botEl) botEl.classList.add('hidden');
      }
    };

    renderSlot(0, 'Awaiting Solves');
    renderSlot(1, 'Open Slot');
    renderSlot(2, 'Open Slot');

    const tableContainer = document.getElementById('leaderboard-table-rows');
    if (tableContainer) {
      tableContainer.className = 'space-y-2 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin';
      if (entries.length === 0) {
        tableContainer.innerHTML = `
          <div class="p-8 rounded-xl bg-surface-container text-center text-on-surface-variant font-label-mono text-sm border border-outline-variant/10">
            <p class="font-bold text-primary mb-1">${isGrandSlam ? 'No Grand Slam finishes recorded yet today.' : 'No recorded scores yet for this game.'}</p>
            <p class="text-xs text-on-surface-variant">${isGrandSlam ? 'Be the first to solve all daily puzzles to claim Rank #1!' : "Play today's puzzle now to claim the top spot on the leaderboard!"}</p>
          </div>
        `;
      } else {
        const remaining = entries.slice(3);
        if (remaining.length === 0) {
          tableContainer.innerHTML = `
            <div class="p-4 rounded-xl bg-surface-container text-center text-on-surface-variant font-label-mono text-xs border border-outline-variant/10">
              ${isGrandSlam ? 'Solve 3+ daily puzzles today to unlock the Grand Slam bonus and climb the board.' : "Solve today's puzzle to join the leaderboard."}
            </div>
          `;
        } else {
          tableContainer.innerHTML = '';
          remaining.forEach((entry, idx) => {
            const row = document.createElement('div');
            row.className =
              'flex items-center justify-between p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high transition-colors shadow-sm';
            const score = getEntryScore(entry);
            const dur = getEntryDuration(entry);
            const rankNum = entry.rank || idx + 4;
            const subInfo = isGrandSlam
              ? `${entry.gamesSolved ?? entry.solved ?? 1}/${totalCount} Solved • ${dur}s${entry.hasGrandSlamBonus ? ' • Grand Slam Bonus' : ''}`
              : entry.attemptsCount
              ? `${entry.attemptsCount} Tries • ${dur}s`
              : `${dur}s`;

            let badgeLabel = 'Contender';
            let badgeCls = 'bg-slate-500/20 text-slate-300 border-slate-500/40';
            if (rankNum === 1 || score >= 2000) {
              badgeLabel = 'Grandmaster';
              badgeCls = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
            } else if (rankNum <= 5 || score >= 1500) {
              badgeLabel = 'Master';
              badgeCls = 'bg-purple-500/20 text-purple-300 border-purple-500/40';
            } else if (rankNum <= 15 || score >= 1000) {
              badgeLabel = 'Expert';
              badgeCls = 'bg-blue-500/20 text-blue-300 border-blue-500/40';
            } else if (score >= 500) {
              badgeLabel = 'Veteran';
              badgeCls = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
            }

            const displayName = getDisplayName(entry, `Player #${rankNum}`);
            const botBadge = entry.isBot
              ? `<span class="flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 shrink-0"><span class="material-symbols-outlined text-[10px] leading-none">smart_toy</span>BOT</span>`
              : '';

            row.innerHTML = `
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="font-stat-display text-headline-md text-on-surface-variant w-6 text-center shrink-0">#${rankNum}</span>
                <div class="relative shrink-0">
                  <div class="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center font-headline-md text-primary font-bold text-sm">
                    ${escapeHTML(displayName.charAt(0).toUpperCase())}
                  </div>
                </div>
                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-title-md text-body-md text-primary font-semibold truncate">${escapeHTML(displayName)}</span>
                    ${botBadge}
                    <span class="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold border ${badgeCls}">${badgeLabel}</span>
                  </div>
                  <div class="flex items-center gap-2 mt-0.5">
                    <span class="px-1.5 py-0.2 rounded bg-surface-container-lowest font-label-sm-mono text-label-sm-mono text-secondary">${subInfo}</span>
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-2.5 shrink-0">
                <div class="flex flex-col text-right w-16">
                  <span class="font-stat-display text-headline-md text-primary leading-none">${score.toLocaleString()}</span>
                  <span class="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">PTS</span>
                </div>
              </div>
            `;
            tableContainer.appendChild(row);
          });
        }
      }
    }

    const personal = data.personal || data.userRank;
    if (personal) {
      const stickyRank = document.getElementById('user-sticky-rank');
      if (stickyRank) stickyRank.textContent = personal.rank && personal.rank > 0 ? `#${personal.rank}` : '—';
      const stickyScore = document.getElementById('user-sticky-score');
      if (stickyScore) stickyScore.textContent = Number(personal.totalScore ?? personal.score ?? 0).toLocaleString();
      const stickyPercentile = document.getElementById('user-sticky-percentile');
      if (stickyPercentile) {
        if (personal.percentile !== undefined && personal.percentile !== null && personal.percentile <= 100) {
          stickyPercentile.textContent = `Top ${personal.percentile}%`;
        } else if (personal.rank && personal.rank > 0) {
          stickyPercentile.textContent = `Rank #${personal.rank}`;
        } else {
          stickyPercentile.textContent = 'Unranked';
        }
      }
    }
  }

  function hydrateDuelsScreen(session: SessionHydrationPayload): void {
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

    const container = document.getElementById('active-duels-container');
    if (container) {
      const items = player.duels.items || [];
      if (items.length === 0) {
        container.innerHTML = `
          <div class="flex flex-col items-center justify-center p-8 rounded-2xl bg-[#0B1742] border border-[#26365F] text-center gap-3.5 shadow-sm">
            <div class="w-12 h-12 rounded-full bg-[#12224F] border border-[#26365F] flex items-center justify-center text-[#08BCEB] shadow-inner">
              <span class="material-symbols-outlined text-[24px]">swords</span>
            </div>
            <div class="flex flex-col gap-1 max-w-sm">
              <h4 class="font-display text-base text-[#F8FAFF] font-bold tracking-wide">No Active 1v1 Duels</h4>
              <p class="font-body text-xs text-[#AAB7D4] leading-relaxed m-0">
                Pick today's GridLock, Minefield, or CodeBreak above and share your challenge link on WhatsApp!
              </p>
            </div>
            <button onclick="if(window.shareWhatsAppChallenge) window.shareWhatsAppChallenge()" class="mt-1 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-95 transition-all text-[#062410] font-display text-xs uppercase tracking-wider font-bold flex items-center gap-2 shadow-md cursor-pointer" type="button">
              <span class="material-symbols-outlined text-[18px]">chat</span>
              <span>Send WhatsApp Challenge</span>
            </button>
          </div>
        `;
      } else {
        container.innerHTML = '';
        items.forEach((duel) => {
          const card = document.createElement('div');
          card.className =
            'flex flex-col p-4 rounded-2xl bg-[#0B1742] border border-[#26365F] shadow-md gap-3 relative overflow-hidden';
          const isCreator = duel.creatorId === player.id;
          const opponentName = isCreator
            ? duel.opponentNickname || 'Waiting for Friend'
            : duel.creatorNickname || 'Opponent';
          const gameTitle = (duel.gameId || 'gridlock').toUpperCase();

          let statusBadge = '';
          let actionBtn = '';

          if (duel.status === 'completed') {
            const isWinner = duel.winnerId === player.id;
            const isTie = duel.winnerId === 'tie';
            statusBadge = isWinner
              ? '<span class="px-2 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-400 font-mono text-[10px] font-bold uppercase">VICTORY</span>'
              : isTie
              ? '<span class="px-2 py-0.5 rounded-full bg-amber-950 border border-amber-500/40 text-amber-400 font-mono text-[10px] font-bold uppercase">TIED</span>'
              : '<span class="px-2 py-0.5 rounded-full bg-rose-950 border border-rose-500/40 text-rose-400 font-mono text-[10px] font-bold uppercase">DEFEAT</span>';
            actionBtn = `
              <button onclick="if(window.shareWhatsAppChallenge) window.shareWhatsAppChallenge()" class="px-3.5 py-2 rounded-xl bg-[#12224F] hover:bg-[#182C66] border border-[#26365F] text-[#F8FAFF] font-display text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer" type="button">
                Rematch
              </button>
            `;
          } else if (!isCreator && duel.status === 'waiting') {
            statusBadge =
              '<span class="px-2 py-0.5 rounded-full bg-[#1769F5] text-white font-mono text-[10px] font-bold uppercase animate-pulse">YOUR TURN</span>';
            actionBtn = `
              <a href="/${duel.gameId || 'gridlock'}?duel=${duel.code}" class="px-4 py-2 rounded-xl bg-[#1769F5] hover:bg-[#12224F] text-white font-display text-xs font-bold uppercase tracking-wider flex items-center gap-1 shadow-md transition-colors text-decoration-none">
                <span>Play Now</span>
                <span class="material-symbols-outlined text-sm leading-none">arrow_forward</span>
              </a>
            `;
          } else {
            statusBadge =
              '<span class="px-2 py-0.5 rounded-full bg-[#12224F] border border-[#26365F] text-[#AAB7D4] font-mono text-[10px] font-bold uppercase">WAITING</span>';
            actionBtn = `
              <button onclick="if(window.nudgeFriend) window.nudgeFriend('${escapeHTML(opponentName)}')" class="px-3 py-1.5 rounded-xl bg-[#12224F] hover:bg-[#182C66] border border-[#26365F] text-[#25D366] font-mono text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer" type="button">
                <span class="material-symbols-outlined text-sm">chat</span>
                <span>Nudge</span>
              </button>
            `;
          }

          card.innerHTML = `
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-10 h-10 rounded-full bg-[#12224F] border border-[#26365F] flex items-center justify-center font-display font-bold text-sm text-[#08BCEB] shrink-0">
                  ${escapeHTML((opponentName || 'P').charAt(0).toUpperCase())}
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="font-display text-sm text-[#F8FAFF] font-bold truncate">${escapeHTML(opponentName)}</span>
                  <span class="font-mono text-[11px] text-[#AAB7D4]">${gameTitle} 1v1 Showdown</span>
                </div>
              </div>
              <div class="shrink-0">${statusBadge}</div>
            </div>
            <div class="flex items-center justify-between pt-1 border-t border-[#26365F]/40">
              <span class="font-mono text-xs text-[#AAB7D4]">Duel Code: <span class="text-[#08BCEB] font-bold">${escapeHTML(duel.code)}</span></span>
              <div>${actionBtn}</div>
            </div>
          `;
          container.appendChild(card);
        });
      }
    }

    const analyticsContainer = document.getElementById('duels-analytics-container');
    if (analyticsContainer) {
      if ((player.duels.played || 0) === 0) {
        analyticsContainer.innerHTML = `
          <div class="p-4 rounded-xl bg-[#050B2B] border border-[#26365F] text-center text-[#AAB7D4] font-mono text-xs">
            Complete your first 1v1 challenge to unlock live head-to-head match analytics.
          </div>
        `;
      } else {
        analyticsContainer.innerHTML = `
          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="p-2.5 rounded-xl bg-[#050B2B] border border-[#26365F]">
              <span class="font-mono text-[10px] text-[#AAB7D4] uppercase block">Won</span>
              <span class="font-display text-base text-emerald-400 font-bold">${player.duels.won || 0}</span>
            </div>
            <div class="p-2.5 rounded-xl bg-[#050B2B] border border-[#26365F]">
              <span class="font-mono text-[10px] text-[#AAB7D4] uppercase block">Lost</span>
              <span class="font-display text-base text-rose-400 font-bold">${player.duels.lost || 0}</span>
            </div>
            <div class="p-2.5 rounded-xl bg-[#050B2B] border border-[#26365F]">
              <span class="font-mono text-[10px] text-[#AAB7D4] uppercase block">Win Rate</span>
              <span class="font-display text-base text-[#FFC21C] font-bold">${player.duels.winRate || 0}%</span>
            </div>
          </div>
        `;
      }
    }
  }

  function hydrateHomeScreen(session: SessionHydrationPayload): void {
    const { player, todayWicket, leaderboard } = session;

    const bestEl = document.getElementById('home-best-display');
    if (bestEl) {
      bestEl.textContent = player?.stats?.fastestSolve ? String(player.stats.fastestSolve) : '—';
    }

    const catEl = document.getElementById('home-category');
    if (catEl && todayWicket?.category) {
      catEl.textContent = todayWicket.category.charAt(0).toUpperCase() + todayWicket.category.slice(1);
    }

    const diffEl = document.getElementById('home-difficulty');
    if (diffEl && todayWicket?.difficulty) {
      diffEl.textContent = todayWicket.difficulty.toUpperCase();
    }

    const previewContainer = document.getElementById('home-leaderboard-preview');
    if (previewContainer && leaderboard) {
      const podium = leaderboard.podium || [];
      if (podium.length > 0) {
        previewContainer.innerHTML = '';
        podium.forEach((entry, idx) => {
          const isUser = Boolean(player && entry.nickname === player.nickname);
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

    const pill = document.getElementById('home-daily-progress-pill');
    const todayStr = session.todayWicket?.date || new Date().toISOString().slice(0, 10);
    const localDailyGames = [
      'gridlock',
      'target-six',
      'number-steps',
      'daily-flip',
      'word-ladder-duel',
      'minefield',
      'codebreak',
    ];
    const locallyCompleted = new Set<string>(session.platform?.today?.completedGameIds || []);

    if (session.todayWicket?.status === 'WON' || session.todayWicket?.isCompleted) {
      locallyCompleted.add('crickiq');
    }

    localDailyGames.forEach((gid) => {
      try {
        const stored =
          localStorage.getItem(`gamepad_puzzle_${gid}_${todayStr}`) ||
          localStorage.getItem(`${gid}_completed_${todayStr}`);
        if (stored === 'true' || stored === 'completed') locallyCompleted.add(gid);
      } catch {}
    });

    const solved = locallyCompleted.size;
    const total = session.platform?.today?.totalEligible || session.platform?.today?.gamesTotal || 7;
    if (pill) {
      pill.textContent = `${solved} of ${total} Solved Today`;
    }

    locallyCompleted.forEach((gid) => {
      const el = document.getElementById('status-' + gid);
      if (el) {
        el.innerHTML =
          '<span class="material-symbols-outlined text-[#08BCEB] text-[14px]">check_circle</span><span class="text-[#08BCEB] font-bold">Solved</span>';
      }
    });

    checkAndDisplayMilestoneClaim(session);
  }

  function checkAndDisplayMilestoneClaim(session: SessionHydrationPayload): void {
    const pending = session.player?.pendingMilestones;
    if (!pending || !pending.length) return;
    const unclaimed = pending.find((m) => m.status === 'PENDING');
    if (!unclaimed) return;

    let modal = document.getElementById('milestone-claim-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'milestone-claim-modal';
      modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="relative w-full max-w-sm rounded-2xl bg-[#0B1742] border-2 border-amber-500/50 p-6 shadow-2xl text-center">
        <div class="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
          <span class="material-symbols-outlined text-3xl">emoji_events</span>
        </div>
        <h3 class="text-lg font-black text-white font-display uppercase tracking-wider mb-1">Milestone Earned!</h3>
        <p class="text-xs text-[#AAB7D4] mb-4">You completed ${unclaimed.milestone} matches today. Claim your Play Credits reward!</p>
        <div class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#050B2B] border border-amber-500/30 text-amber-300 font-mono text-base font-black mb-6">
          <span class="material-symbols-outlined text-amber-400 text-lg">toll</span>
          <span>+${unclaimed.rewardCredits} Play Credits</span>
        </div>
        <div class="flex gap-2">
          <button id="btn-claim-milestone-now" class="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-[#050B2B] font-black font-mono text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer">
            Claim Credits
          </button>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');

    document.getElementById('btn-claim-milestone-now')?.addEventListener('click', async () => {
      try {
        const pid = resolvePlayerId();
        const token = localStorage.getItem('gamepad_session_token') || '';
        const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Player-ID': pid };
        if (token) headers['X-Session-Token'] = token;
        const res = await fetch(`${API_BASE}/api/wallet/claim-milestone`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ milestone: unclaimed.milestone }),
        });
        if (res.ok) {
          modal?.classList.add('hidden');
          await fetchSession(true);
        }
      } catch {
        modal?.classList.add('hidden');
      }
    });
  }

  async function updateNickname(newNickname: string): Promise<any> {
    const trimmed = String(newNickname || '').trim();
    if (trimmed.length < 2 || trimmed.length > 16) {
      throw new Error('Nickname must be between 2 and 16 characters.');
    }
    if (!/^[a-zA-Z0-9 _-]+$/.test(trimmed)) {
      throw new Error('Nickname can only contain letters, numbers, spaces, underscores, and hyphens.');
    }
    const playerId = resolvePlayerId();
    const token = localStorage.getItem('gamepad_session_token') || '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId,
    };
    if (token) headers['X-Session-Token'] = token;
    const res = await fetch(`${API_BASE}/api/players/${encodeURIComponent(playerId)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers,
      body: JSON.stringify({ nickname: trimmed }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Failed to update nickname');
    }
    const updated = await res.json();
    localStorage.setItem('crickiq_player_nickname', updated.nickname);
    localStorage.setItem('gamepad_player_nickname', updated.nickname);

    sessionStorage.removeItem(CACHE_KEY);
    sessionStorage.removeItem('crickiq_session_cache');
    await fetchSession(true);
    window.dispatchEvent(new CustomEvent('gamepad-nickname-updated', { detail: { nickname: updated.nickname } }));
    return updated;
  }

  function getAuthoritativeWalletBalance(): number {
    if (
      window.__SESSION_STATE__?.player?.wallet &&
      typeof window.__SESSION_STATE__.player.wallet.balance === 'number'
    ) {
      return window.__SESSION_STATE__.player.wallet.balance;
    }
    const stored = Number(localStorage.getItem('gamepad_wallet_credits'));
    return Number.isFinite(stored) && stored >= 0 ? Math.floor(stored) : 0;
  }

  function renderWalletBalance(balance: number): void {
    const safe = Math.max(0, Math.floor(balance));
    const countEl = document.getElementById('header-credits-count');
    if (countEl) countEl.textContent = String(safe);
    document.querySelectorAll('#wallet-balance-display, .player-credits-target').forEach((el) => {
      el.textContent = `${safe} Credits`;
    });
    window.dispatchEvent(new CustomEvent('gamepad-wallet-updated', { detail: { balance: safe } }));
  }

  const walletTracker = createOptimisticWalletTracker({
    getAuthoritativeBalance: getAuthoritativeWalletBalance,
    onRenderBalance: renderWalletBalance,
    onPersistPatch: (p, authBalance, hasBalance) => {
      if (window.__SESSION_STATE__?.player) {
        if (hasBalance) {
          window.__SESSION_STATE__.player.wallet = window.__SESSION_STATE__.player.wallet || {
            balance: 0,
            lifetimeEarned: 0,
            lifetimeSpent: 0,
          };
          window.__SESSION_STATE__.player.wallet.balance = authBalance;
        }
        if (typeof p.dailyRewardedArcadeRuns === 'number') {
          window.__SESSION_STATE__.player.dailyRewardedArcadeRuns = p.dailyRewardedArcadeRuns;
        }
        if (p.entitlements) {
          window.__SESSION_STATE__.player.entitlements = {
            ...(window.__SESSION_STATE__.player.entitlements || {}),
            ...p.entitlements,
          };
        }
      }

      try {
        const rawCache = sessionStorage.getItem(CACHE_KEY);
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as SessionHydrationPayload;
          if (parsed?.player) {
            if (hasBalance) {
              parsed.player.wallet = parsed.player.wallet || {
                balance: 0,
                lifetimeEarned: 0,
                lifetimeSpent: 0,
              };
              parsed.player.wallet.balance = authBalance;
            }
            if (typeof p.dailyRewardedArcadeRuns === 'number') {
              parsed.player.dailyRewardedArcadeRuns = p.dailyRewardedArcadeRuns;
            }
            if (p.entitlements) {
              parsed.player.entitlements = {
                ...(parsed.player.entitlements || {}),
                ...p.entitlements,
              };
            }
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
          }
        }
      } catch {}

      if (hasBalance) {
        try {
          localStorage.setItem('gamepad_wallet_credits', String(authBalance));
          const rawProg = JSON.parse(localStorage.getItem('gamepad_win_progress_v2') || '{}');
          rawProg.arcadeCoins = authBalance;
          if (p.entitlements) {
            const activePasses = Array.isArray(p.entitlements.activePasses)
              ? p.entitlements.activePasses
              : rawProg.activePasses || [];
            rawProg.activePasses = activePasses;
            rawProg.adFreePass = Boolean(
              p.entitlements.adFreePass || activePasses.includes('ad_free') || activePasses.includes('vip_all_access')
            );
            if (p.entitlements.unlockedCosmetics) rawProg.unlockedCosmetics = p.entitlements.unlockedCosmetics;
            if (p.entitlements.equippedCosmetics) {
              rawProg.equippedCosmetics = p.entitlements.equippedCosmetics;
              if (p.entitlements.equippedCosmetics.slice) {
                rawProg.sliceBladeSkin = p.entitlements.equippedCosmetics.slice;
              }
            }
          }
          localStorage.setItem('gamepad_win_progress_v2', JSON.stringify(rawProg));
        } catch {}
      }

      if (typeof p.dailyRewardedArcadeRuns === 'number') {
        try {
          localStorage.setItem('gamepad_daily_rewarded_arcade_runs', String(p.dailyRewardedArcadeRuns));
        } catch {}
      }

      if (p.entitlements) {
        window.dispatchEvent(new CustomEvent('gamepad-shop-updated', { detail: p.entitlements }));
      }
    },
  });

  function getEconomySnapshot(): EconomySnapshot {
    const player = window.__SESSION_STATE__?.player;
    let activePasses: string[] = Array.isArray(player?.entitlements?.activePasses)
      ? player.entitlements.activePasses
      : [];
    if (!Array.isArray(player?.entitlements?.activePasses)) {
      try {
        const rawProg = JSON.parse(localStorage.getItem('gamepad_win_progress_v2') || '{}');
        activePasses = Array.isArray(rawProg.activePasses)
          ? rawProg.activePasses
          : rawProg.adFreePass
          ? ['ad_free']
          : [];
      } catch {
        activePasses = [];
      }
    }
    const dailyRuns =
      typeof player?.dailyRewardedArcadeRuns === 'number'
        ? player.dailyRewardedArcadeRuns
        : parseInt(localStorage.getItem('gamepad_daily_rewarded_arcade_runs') || '0', 10) || 0;
    return {
      balance: walletTracker.computeEffectiveWalletBalance(),
      activePasses,
      dailyRewardedArcadeRuns: Math.max(0, dailyRuns),
    };
  }

  window.gamepadSession = window.CrickIQSession = {
    get: fetchSession,
    refresh: () => fetchSession(true),
    hydrate: hydrateAll,
    updateNickname,
    resolvePlayerId,
    applyOptimisticWalletDelta: walletTracker.applyOptimisticWalletDelta,
    reconcileWallet: walletTracker.reconcileWallet,
    rollbackOptimisticWallet: walletTracker.rollbackOptimisticWallet,
    getEconomySnapshot,
  };

  window.addEventListener('storage', (e) => {
    if (e.key === 'gamepad_wallet_credits' && e.newValue !== null) {
      const next = Number(e.newValue);
      if (Number.isFinite(next) && next >= 0) {
        if (window.__SESSION_STATE__?.player?.wallet) {
          window.__SESSION_STATE__.player.wallet.balance = Math.floor(next);
        }
        renderWalletBalance(Math.floor(next));
      }
    }
  });

  function prehydrate(): void {
    const cachedAvatar = localStorage.getItem('crickiq_player_avatar');
    if (cachedAvatar) {
      document
        .querySelectorAll<HTMLImageElement>(
          'img[alt="Profile Avatar"], header img[alt="Profile"], #profile-avatar, #user-sticky-avatar, .player-avatar-target'
        )
        .forEach((img) => {
          img.src = cachedAvatar;
        });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      prehydrate();
      void fetchSession();
    });
  } else {
    prehydrate();
    void fetchSession();
  }

  window.addEventListener('gamepad-auth-changed', () => void fetchSession(true));
  window.addEventListener('crickiq-auth-changed', () => void fetchSession(true));
}

initSessionStore();
