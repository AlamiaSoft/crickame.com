/**
 * GAMEPAD.win — Dynamic How to Play Guide (/how-to-play)
 * Renders concise 3-step guides for EVERY active game directly from the Centralized Game Catalog SOT.
 */

import { GAME_CATALOG } from '@crickiq/game-engine';
import { resolveCatalogIconUri } from '../components/hub/hub-renderer';

function escapeHtml(str: string): string {
  return str.replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch));
}

function renderGuide(): void {
  const container = document.getElementById('how-to-play-grid');
  if (!container) return;

  const activeGames = GAME_CATALOG.filter((g) => !g.comingSoon);
  container.innerHTML = activeGames
    .map((game) => {
      const [g1, g2] = game.gradient;
      const iconUri = resolveCatalogIconUri(game.iconKey);
      const targetAttr = game.external ? ' rel="noopener"' : '';
      return `
        <section class="p-5 rounded-2xl bg-[#141B33] border border-[#28376B]/80 shadow-lg flex flex-col gap-3">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 overflow-hidden shadow"
                   style="background: linear-gradient(135deg, ${g1}, ${g2});">
                <img src="${iconUri}" alt="${escapeHtml(game.name)}" class="w-9 h-9 object-contain" loading="lazy" />
              </div>
              <div class="min-w-0">
                <span class="text-[10px] font-['Space_Grotesk'] font-bold text-[#08BCEB] uppercase tracking-wider">${escapeHtml(game.subgenre)} · ${escapeHtml(game.metaLabel)}</span>
                <h2 class="text-base font-bold text-white font-['Space_Grotesk'] m-0 truncate">${escapeHtml(game.name)}</h2>
              </div>
            </div>
            <a href="${game.route}"${targetAttr} class="px-3.5 py-1.5 rounded-xl bg-[#1769F5] hover:bg-[#08BCEB] text-white font-['Space_Grotesk'] font-bold text-xs uppercase tracking-wider shrink-0 whitespace-nowrap text-decoration-none transition-colors">
              Play →
            </a>
          </div>
          <p class="text-xs text-[#B4BEE0] m-0 leading-relaxed">${escapeHtml(game.shortDescription)}</p>
          <ol class="m-0 pl-4 space-y-1 text-xs text-[#D6DEFF] leading-relaxed">
            ${game.howToPlay.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
          </ol>
        </section>
      `;
    })
    .join('');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderGuide);
} else {
  renderGuide();
}
