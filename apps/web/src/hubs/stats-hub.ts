/**
 * GAMEPAD.win — Profile & Career Stats Controller (/stats)
 * Hydrates real per-game solve stats from `/api/session` + Centralized Game Catalog.
 * Zero fabricated Mastery Radar bars or placebo settings toggles.
 */

import { getGamesByCategory } from '@crickiq/game-engine';
import { resolveCatalogIconUri } from '../components/hub/hub-renderer';

function renderRealGameSolves(session?: any): void {
  const container = document.getElementById('profile-games-breakdown');
  if (!container) return;

  const career: Record<string, { completed?: number; won?: number; bestScore?: number }> =
    session?.platform?.career || {};
  const puzzles = getGamesByCategory('puzzles');

  const playedRows = puzzles
    .map((g) => {
      const stats = career[g.id] || (g.apiId ? career[g.apiId] : undefined);
      const solved = Number(stats?.won || stats?.completed || 0);
      const best = Number(stats?.bestScore || 0);
      return { game: g, solved, best };
    })
    .filter((r) => r.solved > 0);

  if (playedRows.length === 0) {
    container.innerHTML = `
      <div class="p-4 rounded-xl bg-surface-container-low text-center text-xs text-on-surface-variant">
        No recorded puzzle solves yet. Sign in with Google and finish any daily puzzle to track your career progress.
      </div>
    `;
    return;
  }

  const maxSolves = Math.max(1, ...playedRows.map((r) => r.solved));
  container.innerHTML = playedRows
    .map(({ game, solved, best }) => {
      const pct = Math.max(12, Math.round((solved / maxSolves) * 100));
      const iconUri = resolveCatalogIconUri(game.iconKey);
      return `
        <a href="${game.route}" class="flex flex-col gap-1.5 p-2 rounded-lg hover:bg-white/5 transition-colors text-decoration-none">
          <div class="flex items-center justify-between text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <img src="${iconUri}" alt="${game.name}" class="w-5 h-5 object-contain shrink-0" />
              <span class="font-semibold text-primary truncate">${game.name}</span>
            </div>
            <span class="font-mono text-[11px] font-bold text-[#08BCEB] shrink-0">
              ${solved} ${solved === 1 ? 'solve' : 'solves'}${best > 0 ? ` · Best ${best}` : ''}
            </span>
          </div>
          <div class="w-full bg-surface-container-lowest h-1.5 rounded-full overflow-hidden">
            <div class="bg-[#08BCEB] h-full rounded-full" style="width: ${pct}%"></div>
          </div>
        </a>
      `;
    })
    .join('');
}

function bootStatsHub(): void {
  renderRealGameSolves((window as any).__SESSION_STATE__);
  window.addEventListener('gamepad-session-updated', (e: Event) => {
    renderRealGameSolves((e as CustomEvent).detail);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootStatsHub);
} else {
  bootStatsHub();
}
