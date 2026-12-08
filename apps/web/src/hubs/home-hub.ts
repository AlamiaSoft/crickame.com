/**
 * GAMEPAD.win — Home Screen Controller
 * Hydrates Hero, Today's Dailies, Play with Friends, All Games (with Category Chips),
 * and Weekly Ranks directly from the Centralized Game Catalog & Platform State SOTs.
 */

import {
  getFeaturedDailyGames,
  getHomeAllGames,
  renderCatalogTileHtml,
  renderDailyRailCardHtml,
  resolveCatalogIconUri,
} from '../components/hub/hub-renderer';
import {
  formatPlayerName,
  hydrateDeclarativeProgress,
  isGoogleSignedIn,
  triggerPlatformGoogleSignIn,
} from '../services/platform-state';

type HomeFilterCategory = 'all' | 'puzzles' | 'arcade' | 'cards' | 'kids';
const VALID_CATEGORIES: HomeFilterCategory[] = ['all', 'puzzles', 'arcade', 'cards', 'kids'];

function escapeHtml(str: string): string {
  return str.replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch));
}

function renderHomeCatalog(): void {
  // 1. Inject 3D Isometric icons into Hero (GridLock) and Play with Friends (Bhabi Thulla)
  const heroArt = document.getElementById('hero-gridlock-art');
  if (heroArt) {
    heroArt.innerHTML = `<img src="${resolveCatalogIconUri('gridlock')}" alt="GridLock" class="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-xl" />`;
  }
  const bhabiArt = document.getElementById('friends-bhabi-art');
  if (bhabiArt) {
    bhabiArt.innerHTML = `<img src="${resolveCatalogIconUri('bhabi')}" alt="Bhabi Thulla" class="w-12 h-12 sm:w-14 sm:h-14 object-contain drop-shadow-md transition-transform group-hover:scale-105" />`;
  }

  // 2. Render Today's Dailies rail from centralized catalog
  const dailiesEl = document.getElementById('dailies-carousel');
  if (dailiesEl) {
    dailiesEl.innerHTML = getFeaturedDailyGames().map(renderDailyRailCardHtml).join('');
  }

  // 3. Render All Games (16 balanced tiles) from centralized catalog
  const gridEl = document.getElementById('all-games-grid');
  if (gridEl) {
    gridEl.innerHTML = getHomeAllGames().map(renderCatalogTileHtml).join('');
  }
}

function applyCategoryFilter(category: HomeFilterCategory): void {
  VALID_CATEGORIES.forEach((cat) => {
    const btn = document.getElementById(`chip-${cat}`);
    if (!btn) return;
    btn.className =
      cat === category
        ? 'chip-btn flex-none h-9 px-4 rounded-full text-xs sm:text-sm font-bold transition-all active-press cursor-pointer bg-[#F8FAFF] text-[#0B1020] shadow-sm'
        : 'chip-btn flex-none h-9 px-4 rounded-full text-xs sm:text-sm font-medium transition-all active-press cursor-pointer bg-[#1A2240] text-[#B4BEE0] hover:text-[#F8FAFF]';
  });

  const tiles = document.querySelectorAll<HTMLElement>('#all-games-grid [data-category]');
  let visibleCount = 0;
  tiles.forEach((tile) => {
    const tileCat = tile.getAttribute('data-category');
    const show = category === 'all' || tileCat === category;
    tile.style.display = show ? 'flex' : 'none';
    if (show) visibleCount += 1;
  });

  const badge = document.getElementById('games-count-badge');
  if (badge) {
    badge.textContent = `${visibleCount} ${visibleCount === 1 ? 'game' : 'games'}`;
  }
}

function renderWeeklyRanksSnapshot(session?: any): void {
  const container = document.getElementById('weekly-ranks-container');
  if (!container) return;

  const weeklySource = session?.weekly || session?.leaderboard;
  const rawEntries: any[] = Array.isArray(weeklySource?.leaderboard)
    ? weeklySource.leaderboard
    : Array.isArray(weeklySource?.entries)
      ? weeklySource.entries
      : [];

  // Filter out anonymous guest handles and bots
  const realEntries = rawEntries
    .filter((e) => e && !e.isBot && !/^player_[a-z0-9]+$/i.test(String(e.nickname || '')))
    .slice(0, 3);

  const signedIn = isGoogleSignedIn(session);
  const personal = weeklySource?.personal || weeklySource?.userRank;
  const rows: string[] = [];

  if (realEntries.length === 0) {
    rows.push(`
      <div class="py-4 text-center text-xs text-[#9FB0D9]">
        No weekly scores recorded yet. Solve today’s puzzles to claim #1.
      </div>
    `);
  } else {
    const rankColors = ['text-[#FFC857]', 'text-slate-300', 'text-amber-500'];
    realEntries.forEach((entry, idx) => {
      const name = formatPlayerName(entry.nickname, false);
      const score = Number(entry.totalScore ?? entry.score ?? 0).toLocaleString();
      rows.push(`
        <div class="flex justify-between items-center h-11 text-sm text-[#F8FAFF]">
          <span class="flex items-center gap-2.5 min-w-0">
            <span class="w-5 text-center font-mono font-bold ${rankColors[idx] || 'text-[#9FB0D9]'} shrink-0">${idx + 1}</span>
            <span class="truncate font-medium">${escapeHtml(name)}</span>
          </span>
          <b class="font-mono-tabular text-xs sm:text-sm shrink-0">${score} <span class="text-[11px] font-normal text-[#9FB0D9]">pts</span></b>
        </div>
      `);
    });
  }

  if (signedIn) {
    const myRank = personal?.rank && personal.rank > 0 ? `#${personal.rank}` : '—';
    const myScore = Number(personal?.totalScore ?? personal?.score ?? 0).toLocaleString();
    const myName = formatPlayerName(session?.player?.nickname, false);
    rows.push(`
      <div class="flex justify-between items-center h-11 text-sm text-[#FFC857]">
        <span class="flex items-center gap-2.5 min-w-0">
          <span class="w-5 text-center font-mono font-bold shrink-0">${myRank}</span>
          <span class="truncate font-semibold">${escapeHtml(myName)} (You)</span>
        </span>
        <b class="font-mono-tabular text-xs sm:text-sm shrink-0">${myScore} <span class="text-[11px] font-normal text-[#FFC857]/80">pts</span></b>
      </div>
    `);
  } else {
    rows.push(`
      <div class="flex items-center justify-between gap-3 py-2.5">
        <span class="text-xs text-[#B4BEE0]">Sign in with Google to save scores &amp; join Weekly Ranks.</span>
        <button id="home-ranks-signin-btn" type="button" class="shrink-0 h-8 px-3.5 rounded-full bg-[#F8FAFF] hover:bg-slate-200 text-[#0B1020] font-['Space_Grotesk'] text-xs font-bold cursor-pointer active-press transition-all">
          Sign in
        </button>
      </div>
    `);
  }

  container.innerHTML = rows.join('');

  document.getElementById('home-ranks-signin-btn')?.addEventListener('click', () => {
    triggerPlatformGoogleSignIn();
  });
}

function bootHomeHub(): void {
  renderHomeCatalog();

  // Wire category chips
  VALID_CATEGORIES.forEach((cat) => {
    document.getElementById(`chip-${cat}`)?.addEventListener('click', () => applyCategoryFilter(cat));
  });

  const urlCat = new URLSearchParams(window.location.search).get('category') as HomeFilterCategory | null;
  applyCategoryFilter(urlCat && VALID_CATEGORIES.includes(urlCat) ? urlCat : 'all');

  // Initial declarative hydration + weekly ranks
  const initialSession = (window as any).__SESSION_STATE__;
  hydrateDeclarativeProgress(initialSession);
  renderWeeklyRanksSnapshot(initialSession);

  window.addEventListener('gamepad-session-updated', (e: Event) => {
    const detail = (e as CustomEvent).detail;
    hydrateDeclarativeProgress(detail);
    renderWeeklyRanksSnapshot(detail);
  });

  window.addEventListener('gamepad-auth-changed', () => {
    renderWeeklyRanksSnapshot((window as any).__SESSION_STATE__);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootHomeHub);
} else {
  bootHomeHub();
}
