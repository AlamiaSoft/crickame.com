/**
 * GAMEPAD.win — Shared Category Hub Controller (/puzzles & /arcade)
 * Renders puzzle/arcade catalogs, dynamic filter tabs, and declarative daily progress
 * directly from the Centralized Game Catalog SOT.
 */

import {
  getGamesByCategory,
  renderHubDetailCardHtml,
} from '../components/hub/hub-renderer';
import { hydrateDeclarativeProgress } from '../services/platform-state';

function bootPuzzlesHub(): void {
  const grid = document.getElementById('puzzles-grid');
  if (!grid) return;

  const puzzles = getGamesByCategory('puzzles');
  grid.innerHTML = puzzles.map(renderHubDetailCardHtml).join('');

  const counts = {
    all: puzzles.length,
    logic: puzzles.filter((p) => p.puzzleGroup === 'logic').length,
    math: puzzles.filter((p) => p.puzzleGroup === 'math').length,
    words: puzzles.filter((p) => p.puzzleGroup === 'words').length,
  };

  const tabsContainer = document.getElementById('puzzle-filter-tabs');
  if (tabsContainer) {
    const tabs: Array<{ id: keyof typeof counts; label: string }> = [
      { id: 'all', label: `All (${counts.all})` },
      { id: 'logic', label: `Logic & Memory (${counts.logic})` },
      { id: 'math', label: `Numbers & Math (${counts.math})` },
    ];
    if (counts.words > 1) {
      tabs.push({ id: 'words', label: `Words (${counts.words})` });
    }

    const renderTabs = (activeId: string) => {
      tabsContainer.innerHTML = tabs
        .map((t) => {
          const isActive = t.id === activeId;
          const cls = isActive
            ? 'h-9 px-4 rounded-full text-xs font-["Space_Grotesk"] font-bold shrink-0 bg-[#F8FAFF] text-[#0B1020] shadow-sm cursor-pointer transition-all'
            : 'h-9 px-4 rounded-full text-xs font-["Space_Grotesk"] font-semibold shrink-0 bg-[#1A2240] hover:bg-[#222C52] text-[#B4BEE0] hover:text-white cursor-pointer transition-all';
          return `<button type="button" data-filter="${t.id}" class="${cls}">${t.label}</button>`;
        })
        .join('');

      tabsContainer.querySelectorAll<HTMLButtonElement>('button[data-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const filter = btn.dataset.filter || 'all';
          renderTabs(filter);
          grid.querySelectorAll<HTMLElement>('[data-puzzle-type]').forEach((card) => {
            const pType = card.getAttribute('data-puzzle-type');
            card.style.display = filter === 'all' || pType === filter ? 'flex' : 'none';
          });
        });
      });
    };

    renderTabs('all');
  }

  hydrateDeclarativeProgress((window as any).__SESSION_STATE__);
}

function bootArcadeHub(): void {
  const grid = document.getElementById('arcade-grid');
  if (!grid) return;

  const games = getGamesByCategory('arcade');
  grid.innerHTML = games.map(renderHubDetailCardHtml).join('');
}

function bootBoardHub(): void {
  const grid = document.getElementById('board-grid');
  if (!grid) return;

  const games = getGamesByCategory('board');
  grid.innerHTML = games.map(renderHubDetailCardHtml).join('');
}

function boot(): void {
  bootPuzzlesHub();
  bootArcadeHub();
  bootBoardHub();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
