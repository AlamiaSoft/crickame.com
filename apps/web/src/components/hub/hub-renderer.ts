/**
 * GAMEPAD.win — Shared Hub Card & Grid Renderer (Centralized UI Pillar 4)
 *
 * Renders consistent, 3D-isometric-icon game cards across Home, /puzzles, /arcade, /cards, and /kids
 * directly from the Centralized Game Catalog SOT (`@crickiq/game-engine`).
 */

import {
  GAME_CATALOG,
  KIDS_ACTIVITIES,
  getFeaturedDailyGames,
  getGameById,
  getGamesByCategory,
  getHomeAllGames,
  type GameCatalogEntry,
  type KidsActivityEntry,
} from '@crickiq/game-engine';
import { getGameIconDataUri, type GameIconId } from '../../assets/game-icons';

const ICON_KEY_MAP: Record<string, GameIconId> = {
  gridlock: 'gridlock',
  'merge-rush': 'merge-rush',
  'daily-flip': 'daily-flip',
  'target-six': 'target-six',
  'word-ladder': 'word-ladder',
  'number-steps': 'number-steps',
  'circuit-run': 'circuit-run',
  'courtyard-craft': 'courtyard-craft',
  bhabi: 'bhaabi',
  bhaabi: 'bhaabi',
  rung: 'rung',
  'cosmic-dash': 'cosmic-dash',
  codebreak: 'codebreak',
  sweepit: 'minefield',
  minefield: 'minefield',
  brickit: 'brickit',
  floodit: 'floodit',
  'galaxy-invaders': 'galaxy-invaders',
  kids: 'kids-zone',
  'kids-zone': 'kids-zone',
  'piano-safari': 'piano-safari',
  'melody-bubbles': 'melody-bubbles',
  'slice-balance': 'slice-balance',
  'snack-drop': 'snack-drop',
  'orbit-snap': 'orbit-snap',
  'orbitlink': 'orbitlink',
  'critterlink': 'critterlink',
  'woodland-trail': 'woodland-trail',
  'melashot': 'melashot',
  'splash-buster': 'splash-buster',
  'skyburst': 'skyburst',
  'orbital-defense': 'orbital-defense',
  'ricochet-sniper': 'ricochet-sniper',
  'tower-toppler': 'tower-toppler',
  'orbit-blaster': 'orbit-blaster',
  'magnet-slingshot': 'magnet-slingshot',
  'dual-thumb-crossfire': 'dual-thumb-crossfire',
  'whistle-arrow': 'whistle-arrow',
  'prism-splitter': 'prism-splitter',
  'portal-bankshot': 'portal-bankshot',
  'boomerang-shot': 'boomerang-shot',
  'blade-boomerang': 'blade-boomerang',
  'pinball-escalator': 'pinball-escalator',
  'sonar-sniper': 'sonar-sniper',
  'milo-boomerang-run': 'milo-boomerang-run',
  'prism-pulse': 'prism-pulse',
  'domino-spark': 'domino-spark',
  'thumb-duel': 'thumb-duel',
  'hellfire-rider': 'hellfire-rider',
  'prism-break': 'prism-break',
  'stack-snap': 'stack-snap',
  'ramp-runner': 'ramp-runner',
  'ricochet-heist': 'ricochet-heist',
  'solo-pocket': 'solo-pocket',
  'ring-out': 'ring-out',
  'pac-quest': 'pac-quest',
  'aqua-arcade': 'aqua-arcade',
  'eight-ball-legend': 'eight-ball-legend',
  'rhythm-wrecking-ball': 'rhythm-wrecking-ball',
  'element-sling': 'element-sling',
  'ricochet-vault': 'ricochet-vault',
  'orbit-cannon': 'orbit-cannon',
  'tiny-horde': 'tiny-horde',
  'stack-crush': 'stack-crush',
  'flip-stick': 'flip-stick',
  'pocket-golf': 'pocket-golf',
  'ricochet-shot': 'ricochet-shot',
  'carrom-strike': 'carrom-strike',
  'turbo-ludo': 'turbo-ludo',
  'classic-ludo': 'classic-ludo',
  'ludo-arena': 'ludo-arena',
};

export function resolveCatalogIconUri(iconKey: string): string {
  if (iconKey && (iconKey.startsWith('/') || iconKey.startsWith('data:image/'))) {
    return iconKey;
  }
  const mapped: GameIconId = ICON_KEY_MAP[iconKey] || 'gridlock';
  return getGameIconDataUri(mapped);
}

function escapeHtml(str: string): string {
  return str.replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch));
}

/**
 * Compact square-art tile for Home "Today's dailies" rail
 */
export function renderDailyRailCardHtml(game: GameCatalogEntry): string {
  const [g1, g2] = game.gradient;
  const iconUri = resolveCatalogIconUri(game.iconKey);
  return `
    <a href="${game.route}"
       data-game-id="${game.id}"
       class="flex-none w-[136px] sm:w-auto rounded-[18px] bg-[#141B33] hover:bg-[#18213F] p-3 flex flex-col justify-between gap-2.5 text-decoration-none transition-all active-press border border-[#28376B]/70 hover:border-[#08BCEB]/50 shadow-md group">
      <div class="h-[88px] rounded-xl flex items-center justify-center relative overflow-hidden"
           style="background: linear-gradient(135deg, ${g1}, ${g2});">
        <img src="${iconUri}" alt="${escapeHtml(game.name)}" class="w-16 h-16 object-contain drop-shadow-md transition-transform group-hover:scale-105" loading="lazy" />
      </div>
      <div class="min-w-0">
        <b class="font-['Space_Grotesk'] text-[14px] sm:text-[15px] font-bold text-[#F8FAFF] block leading-tight truncate">
          ${escapeHtml(game.name)}
        </b>
        <div class="text-[12px] font-semibold mt-1 text-[#9FB0D9]" data-daily-status="${game.id}">
          ${escapeHtml(game.metaLabel)}
        </div>
      </div>
    </a>
  `;
}

/**
 * Standard 2/3/4-column catalog tile for Home "All games"
 */
export function renderCatalogTileHtml(game: GameCatalogEntry): string {
  const [g1, g2] = game.gradient;
  const iconUri = resolveCatalogIconUri(game.iconKey);
  const targetAttr = game.external ? ' rel="noopener"' : '';
  return `
    <a href="${game.route}"${targetAttr}
       data-game-id="${game.id}"
       data-category="${game.category}"
       class="rounded-2xl bg-[#141B33] hover:bg-[#18213F] p-2 sm:p-2.5 flex flex-col gap-1.5 text-decoration-none transition-all active-press border border-[#28376B]/70 hover:border-[#08BCEB]/50 shadow group">
      <div class="h-[104px] sm:h-[114px] rounded-[14px] relative overflow-hidden flex items-center justify-center"
           style="background: linear-gradient(135deg, ${g1}, ${g2});">
        <img src="${iconUri}" alt="${escapeHtml(game.name)}" class="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] object-contain drop-shadow-lg transition-transform group-hover:scale-105" loading="lazy" />
      </div>
      <b class="font-['Space_Grotesk'] text-sm sm:text-base font-bold text-[#F8FAFF] px-1 truncate">
        ${escapeHtml(game.name)}
      </b>
      <span class="text-[11px] sm:text-xs text-[#9FB0D9] px-1 pb-1 truncate" ${game.dailyEligible ? `data-daily-status="${game.id}"` : ''}>
        ${escapeHtml(game.subgenre)} · ${escapeHtml(game.metaLabel)}
      </span>
    </a>
  `;
}

/**
 * Detailed Hub Card used on /puzzles and /arcade (uniform geometry, clean CTA, zero SaaS spec boxes)
 */
export function renderHubDetailCardHtml(game: GameCatalogEntry): string {
  const [g1, g2] = game.gradient;
  const iconUri = resolveCatalogIconUri(game.iconKey);
  const groupAttr = game.puzzleGroup ? ` data-puzzle-type="${game.puzzleGroup}"` : '';
  return `
    <a href="${game.route}"${groupAttr}
       data-game-id="${game.id}"
       class="group relative overflow-hidden rounded-2xl bg-[#141B33] hover:bg-[#182246] border border-[#28376B]/80 hover:border-[#08BCEB]/60 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-lg transition-all hover:-translate-y-0.5 active-press text-decoration-none">
      <div class="flex items-start gap-3.5">
        <div class="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md overflow-hidden"
             style="background: linear-gradient(135deg, ${g1}, ${g2});">
          <img src="${iconUri}" alt="${escapeHtml(game.name)}" class="w-12 h-12 object-contain drop-shadow transition-transform group-hover:scale-105" loading="lazy" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-base sm:text-lg font-bold text-[#F8FAFF] group-hover:text-[#08BCEB] transition-colors font-['Space_Grotesk'] m-0 truncate">
              ${escapeHtml(game.name)}
            </h3>
            <span class="text-[11px] font-semibold text-[#9FB0D9] shrink-0" ${game.dailyEligible ? `data-daily-status="${game.id}"` : ''}>
              ${escapeHtml(game.metaLabel)}
            </span>
          </div>
          <p class="text-xs sm:text-[13px] text-[#B4BEE0] mt-1 leading-snug line-clamp-2 m-0">
            ${escapeHtml(game.shortDescription)}
          </p>
        </div>
      </div>

      <div class="flex items-center justify-between pt-3 border-t border-[#28376B]/60">
        <span class="text-xs font-medium text-[#9FB0D9]">${escapeHtml(game.subgenre)}</span>
        <span class="h-9 px-4 rounded-xl bg-[#1769F5] group-hover:bg-[#08BCEB] text-white font-['Space_Grotesk'] font-bold text-xs uppercase tracking-wider flex items-center gap-1 shadow-sm transition-colors">
          <span>Play</span>
          <span class="material-symbols-outlined text-[16px]">play_arrow</span>
        </span>
      </div>
    </a>
  `;
}

/**
 * Kids Activity Card rendered from centralized KIDS_ACTIVITIES
 */
export function renderKidsActivityCardHtml(activity: KidsActivityEntry, age: number): string {
  const [g1, g2] = activity.gradient;
  const textColor = activity.textDark ? 'text-[#1B1150]' : 'text-white';
  const subColor = activity.textDark ? 'text-[#1B1150]/85' : 'text-white/90';
  const iconBg = activity.textDark ? 'bg-white/35 text-[#1B1150]' : 'bg-white/20 text-white';
  const href = activity.getRoute(age);
  return `
    <a href="${href}"
       data-kids-activity="${activity.id}"
       class="kid-card ${textColor}"
       style="background: linear-gradient(135deg, ${g1} 0%, ${g2} 100%);">
      <div class="kid-card-bg-circle"></div>
      <div>
        <div class="flex items-center justify-between mb-3">
          <div class="w-11 h-11 rounded-2xl ${iconBg} flex items-center justify-center">
            <span class="material-symbols-outlined text-2xl">${activity.icon}</span>
          </div>
          ${activity.minAge ? `<span class="text-[10px] font-black uppercase tracking-wider bg-black/20 text-white px-2 py-0.5 rounded-full">Ages ${activity.minAge}+</span>` : ''}
        </div>
        <h3 class="font-display text-lg sm:text-xl font-black mb-1 leading-tight">${escapeHtml(activity.name)}</h3>
        <p class="text-xs ${subColor} font-medium leading-snug m-0">${escapeHtml(activity.description)}</p>
      </div>
      <div class="flex items-center gap-1.5 font-bold text-xs pt-4">
        <span>${escapeHtml(activity.ctaLabel)}</span>
        <span class="material-symbols-outlined text-sm">arrow_forward</span>
      </div>
    </a>
  `;
}

export {
  GAME_CATALOG,
  KIDS_ACTIVITIES,
  getFeaturedDailyGames,
  getGameById,
  getGamesByCategory,
  getHomeAllGames,
};
