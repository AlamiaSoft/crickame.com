/**
 * GAMEPAD.win — Unified Categories & Catalog Explorer (/categories & /games)
 *
 * Driven 100% by Centralized Game Catalog SOT (`@crickiq/game-engine`) and
 * batched live metrics (`GET /api/catalog/metrics`).
 */

import {
  GAME_CATALOG,
  type GameCatalogEntry,
  type GameCategory,
} from '@crickiq/game-engine';
import { resolveCatalogIconUri } from '../components/hub/hub-renderer';
import { openGameReviewsModal } from '../components/shell/game-reviews-modal';
import { getApiBase } from '../services/platform-state';

type FilterCategory = 'all' | GameCategory;
type SortKey = 'popular' | 'rating' | 'newest' | 'az';

interface GameMetric {
  playsCount: number;
  ratingsCount: number;
  avgRating: number;
  weightedScore: number;
}

const CATEGORY_LABELS: Record<FilterCategory, string> = {
  all: 'All',
  puzzles: 'Puzzles',
  arcade: 'Arcade',
  board: 'Board',
  cards: 'Cards',
  kids: 'Kids',
};

const CATEGORY_BADGES: Record<GameCategory, { label: string; color: string }> = {
  puzzles: { label: 'Puzzle', color: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/30' },
  arcade: { label: 'Arcade', color: 'text-[#A78BFA] bg-[#A78BFA]/15 border-[#A78BFA]/30' },
  board: { label: 'Board', color: 'text-[#FBBF24] bg-[#FBBF24]/15 border-[#FBBF24]/30' },
  cards: { label: 'Cards', color: 'text-[#FB7185] bg-[#FB7185]/15 border-[#FB7185]/30' },
  kids: { label: 'Kids Safe', color: 'text-[#34D399] bg-[#34D399]/15 border-[#34D399]/30' },
};

const NEWEST_IDS = new Set([
  'whistle-arrow',
  'prism-splitter',
  'portal-bankshot',
  'boomerang-shot',
  'blade-boomerang',
  'pinball-escalator',
  'sonar-sniper',
  'milo-boomerang-run',
  'ricochet-sniper',
  'tower-toppler',
  'orbit-blaster',
  'magnet-slingshot',
  'dual-thumb-crossfire',
  'woodland-trail',
  'melashot',
  'splash-buster',
  'skyburst',
  'orbital-defense',
  'classic-ludo',
  'carrom-strike',
  'turbo-ludo',
  'ricochet-shot',
  'pocket-golf',
  'flip-stick',
  'stack-crush',
  'tiny-horde',
  'orbit-snap',
  'snack-drop',
  'slice-balance',
  'rung',
]);

function escapeHtml(str: string): string {
  return (str || '').replace(/[&<>'"]/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch)
  );
}

function getMetric(metrics: Record<string, GameMetric>, g: GameCatalogEntry): GameMetric {
  const key = (g.apiId || g.id).toLowerCase();
  return (
    metrics[key] ||
    metrics[g.id.toLowerCase()] || {
      playsCount: 0,
      ratingsCount: 0,
      avgRating: 0,
      weightedScore: 0,
    }
  );
}

function bootCategoriesExplorer(): void {
  const chipsEl = document.getElementById('cat-filter-chips');
  const gridEl = document.getElementById('categories-grid');
  const searchEl = document.getElementById('cat-search-input') as HTMLInputElement | null;
  const sortEl = document.getElementById('cat-sort-select') as HTMLSelectElement | null;
  const headingEl = document.getElementById('cat-results-heading');
  const countEl = document.getElementById('cat-results-count');
  if (!chipsEl || !gridEl) return;

  const allGames = GAME_CATALOG.filter((g) => !g.comingSoon);
  const urlCat = new URLSearchParams(window.location.search).get('category')?.toLowerCase();
  let activeCategory: FilterCategory =
    urlCat === 'puzzles' ||
    urlCat === 'arcade' ||
    urlCat === 'board' ||
    urlCat === 'cards' ||
    urlCat === 'kids'
      ? urlCat
      : 'all';
  let searchQuery = '';
  let sortMode: SortKey = 'popular';
  let metrics: Record<string, GameMetric> = {};

  const renderChips = () => {
    const order: FilterCategory[] = ['all', 'puzzles', 'arcade', 'board', 'cards', 'kids'];
    chipsEl.innerHTML = order
      .map((cat) => {
        const count =
          cat === 'all' ? allGames.length : allGames.filter((g) => g.category === cat).length;
        const active = cat === activeCategory;
        return `
          <button type="button" data-cat-chip="${cat}"
                  class="h-9 px-4 rounded-full text-xs font-['Space_Grotesk'] font-bold shrink-0 transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#08BCEB] text-[#070B1E] shadow-sm'
                      : 'bg-[#162044] hover:bg-[#1E2B58] text-[#B4BEE0] hover:text-white border border-white/10'
                  }">
            ${CATEGORY_LABELS[cat]} (${count})
          </button>
        `;
      })
      .join('');

    chipsEl.querySelectorAll<HTMLButtonElement>('[data-cat-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = (btn.dataset.catChip as FilterCategory) || 'all';
        renderChips();
        renderGrid();
      });
    });
  };

  const renderGrid = () => {
    const q = searchQuery.trim().toLowerCase();
    let list = allGames.filter((g) => {
      if (activeCategory !== 'all' && g.category !== activeCategory) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.subgenre.toLowerCase().includes(q) ||
        g.shortDescription.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });

    list = [...list].sort((a, b) => {
      const ma = getMetric(metrics, a);
      const mb = getMetric(metrics, b);
      if (sortMode === 'az') {
        return a.name.localeCompare(b.name);
      }
      if (sortMode === 'rating') {
        return (
          mb.weightedScore - ma.weightedScore ||
          mb.ratingsCount - ma.ratingsCount ||
          mb.playsCount - ma.playsCount ||
          a.name.localeCompare(b.name)
        );
      }
      if (sortMode === 'newest') {
        const na = NEWEST_IDS.has(a.id) ? 1 : 0;
        const nb = NEWEST_IDS.has(b.id) ? 1 : 0;
        return nb - na || mb.playsCount - ma.playsCount || a.name.localeCompare(b.name);
      }
      // Most Popular default: live play count, then weighted rating, then newest bias
      return (
        mb.playsCount - ma.playsCount ||
        mb.weightedScore - ma.weightedScore ||
        (NEWEST_IDS.has(b.id) ? 1 : 0) - (NEWEST_IDS.has(a.id) ? 1 : 0)
      );
    });

    if (headingEl) {
      headingEl.textContent =
        activeCategory === 'all' ? 'All Games' : `${CATEGORY_LABELS[activeCategory]} Games`;
    }
    if (countEl) {
      countEl.textContent = `${list.length} title${list.length === 1 ? '' : 's'}`;
    }

    if (list.length === 0) {
      gridEl.innerHTML = `
        <div class="col-span-full p-8 rounded-2xl bg-[#101733] border border-[#28376B] text-center text-sm text-[#94A3B8]">
          No games matched "<strong>${escapeHtml(searchQuery)}</strong>". Try clearing your filter.
        </div>
      `;
      return;
    }

    gridEl.innerHTML = list
      .map((game) => {
        const [g1, g2] = game.gradient;
        const iconUri = resolveCatalogIconUri(game.iconKey);
        const m = getMetric(metrics, game);
        const badge = CATEGORY_BADGES[game.category];
        const isKids = game.category === 'kids';
        const targetAttr = game.external ? 'target="_blank" rel="noopener noreferrer"' : '';

        return `
          <article class="flex flex-col justify-between p-5 rounded-2xl bg-[#101733] border border-[#28376B] hover:border-[#3B529E] transition-colors shadow-lg">
            <div>
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3.5 min-w-0">
                  <div class="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden shadow-md"
                       style="background: linear-gradient(135deg, ${g1}, ${g2});">
                    <img src="${iconUri}" alt="${escapeHtml(game.name)}" class="w-10 h-10 object-contain drop-shadow" />
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase tracking-wide ${badge.color}">${badge.label}</span>
                      <span class="text-[11px] font-semibold text-[#94A3B8] truncate">${escapeHtml(game.subgenre)}</span>
                    </div>
                    <h3 class="text-base font-extrabold text-white font-['Space_Grotesk'] mt-1 truncate">${escapeHtml(game.name)}</h3>
                  </div>
                </div>
              </div>

              <p class="text-xs text-[#B4BEE0] leading-relaxed mt-3 mb-0">
                ${escapeHtml(game.shortDescription)}
              </p>
            </div>

            <div class="mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                ${
                  isKids
                    ? `<span class="text-[11px] font-semibold text-emerald-300">Ad-Free &amp; COPPA Safe</span>`
                    : `<button type="button" data-open-review="${escapeHtml(game.apiId || game.id)}" data-open-review-title="${escapeHtml(game.name)}"
                               class="h-8 px-2.5 rounded-lg bg-[#070B1E] hover:bg-[#162044] border border-white/10 text-xs font-semibold text-[#FFC21C] inline-flex items-center gap-1 cursor-pointer transition-colors">
                         <span>★</span>
                         <span>${m.ratingsCount > 0 ? `${m.avgRating.toFixed(1)} (${m.ratingsCount})` : 'Rate'}</span>
                       </button>`
                }
                ${
                  m.playsCount > 0 && !isKids
                    ? `<span class="text-[11px] font-mono text-[#94A3B8] truncate">${m.playsCount.toLocaleString()} plays</span>`
                    : ''
                }
              </div>

              <a href="${game.route}" ${targetAttr}
                 class="h-9 px-4 rounded-xl bg-[#08BCEB] hover:bg-[#38BDF8] text-[#070B1E] font-['Space_Grotesk'] font-extrabold text-xs inline-flex items-center justify-center gap-1 shadow active-press transition-all shrink-0 text-decoration-none">
                <span>Play</span>
                <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
              </a>
            </div>
          </article>
        `;
      })
      .join('');

    gridEl.querySelectorAll<HTMLButtonElement>('[data-open-review]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gid = btn.dataset.openReview || '';
        const title = btn.dataset.openReviewTitle || gid;
        openGameReviewsModal(gid, title);
      });
    });
  };

  searchEl?.addEventListener('input', () => {
    searchQuery = searchEl.value;
    renderGrid();
  });

  sortEl?.addEventListener('change', () => {
    sortMode = (sortEl.value as SortKey) || 'popular';
    renderGrid();
  });

  window.addEventListener('gamepad-review-updated', (e: Event) => {
    const detail = (e as CustomEvent).detail as {
      gameId?: string;
      summary?: { avgRating: number; ratingsCount: number };
    };
    if (!detail?.gameId || !detail?.summary) return;
    const prev = metrics[detail.gameId] || { playsCount: 0, ratingsCount: 0, avgRating: 0, weightedScore: 0 };
    metrics[detail.gameId] = {
      ...prev,
      avgRating: detail.summary.avgRating,
      ratingsCount: detail.summary.ratingsCount,
      weightedScore: detail.summary.avgRating,
    };
    renderGrid();
  });

  renderChips();
  renderGrid();

  // Single batched metrics fetch (zero waterfalls)
  fetch(`${getApiBase()}/api/catalog/metrics`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data: any) => {
      if (data?.metrics && typeof data.metrics === 'object') {
        metrics = data.metrics;
        renderGrid();
      }
    })
    .catch(() => {
      // keep catalog rendered with default metrics offline
    });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootCategoriesExplorer);
} else {
  bootCategoriesExplorer();
}
