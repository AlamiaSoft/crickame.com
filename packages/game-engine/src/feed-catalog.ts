/**
 * Curated Launch Roster & Eligibility Rules for GAMEPAD.win Vertical Feed
 *
 * Strictly excludes external subdomain apps, `comingSoon` entries, and COPPA Kids-isolated titles.
 */

import { GAME_CATALOG, type GameCatalogEntry } from './game-catalog';
import { isKidsIsolatedGame } from './scoring-sot';
import { CARTRIDGE_FEED_LAUNCH_IDS } from './cartridge-catalog.generated';

export const OFFICIAL_FEED_CREATOR_HANDLE = '@gamepad';
export const OFFICIAL_FEED_CREATOR_NAME = 'GAMEPAD Studio';

/**
 * 21 official launch titles with deterministic/bot Attract Mode that self-play live on the feed
 * (11 standalone pilot engines + 10 arcade-suite titles powered by Co-Pilot auto-playtester).
 */
export const LIVE_ATTRACT_GAME_IDS: ReadonlySet<string> = new Set([
  'whistle-arrow',
  'woodland-trail',
  'splash-buster',
  'gridlock',
  'milo-boomerang-run',
  'blade-boomerang',
  'portal-bankshot',
  'prism-splitter',
  'boomerang-shot',
  'pinball-escalator',
  'sonar-sniper',
  // arcade-suite titles driven automatically by coPilotTester.ts in ?feed=1&attract=1
  'slice-balance',
  'snack-drop',
  'tiny-horde',
  'stack-crush',
  'flip-stick',
  'pocket-golf',
  'ricochet-shot',
  'carrom-strike',
  'turbo-ludo',
  'classic-ludo',
]);

/**
 * Heavy 3D live-attract titles that can optionally switch to their R2 gameplay+music clip
 * on mobile coarse-pointer viewports to stay lightweight on RAM/battery.
 */
export const MOBILE_VIDEO_FAST_PATH_GAME_IDS: ReadonlySet<string> = new Set([
  'splash-buster',
]);

export function getGameFeedPreviewMode(gameId: string): 'live-attract' | 'poster' {
  return LIVE_ATTRACT_GAME_IDS.has(gameId) ? 'live-attract' : 'poster';
}

/**
 * Curated launch titles: all 21 live-attract self-playing games first,
 * followed by clip-pending poster titles at the end of the curated opener.
 */
export const CURATED_FEED_LAUNCH_IDS: readonly string[] = [
  // Live Attract Mode — 11 flagship pilot engines
  'whistle-arrow',
  'woodland-trail',
  'splash-buster',
  'gridlock',
  'milo-boomerang-run',
  'blade-boomerang',
  'portal-bankshot',
  'prism-splitter',
  'boomerang-shot',
  'pinball-escalator',
  'sonar-sniper',
  // Live Attract Mode — 10 arcade-suite titles (coPilotTester auto-play)
  'slice-balance',
  'snack-drop',
  'tiny-horde',
  'stack-crush',
  'flip-stick',
  'pocket-golf',
  'ricochet-shot',
  'carrom-strike',
  'turbo-ludo',
  'classic-ludo',
  // Static Poster Mode — tap to play normally until clips are baked
  'skyburst',
  'orbit-snap',
  'tower-toppler',
  'critterlink',
  'melashot',
  'orbital-defense',
  'ricochet-sniper',
  'magnet-slingshot',
  'dual-thumb-crossfire',
  'orbit-blaster',
  'prism-break',
  'merge-rush',
  'brickit',
  'cosmic-dash',
  'circuit-run',
  'orbitlink',
  'hellfire-rider',
  // Auto-registered Drop-In Game Cartridges
  ...CARTRIDGE_FEED_LAUNCH_IDS,
];

/**
 * Curated poster titles targeted for R2 gameplay + music clip recording.
 */
export const FEED_POSTER_CLIP_CANDIDATE_IDS: readonly string[] = CURATED_FEED_LAUNCH_IDS.filter(
  (id) => !LIVE_ATTRACT_GAME_IDS.has(id)
);

export interface FeedCatalogSeedItem {
  id: string;
  entry: GameCatalogEntry;
  creatorHandle: string;
  creatorName: string;
  curatedRank: number;
  isCuratedLaunch: boolean;
  previewMode: 'live-attract' | 'poster';
  tags: string[];
}

function isFeedEligible(entry: GameCatalogEntry): boolean {
  if (entry.external || entry.comingSoon) return false;
  if (entry.category === 'kids') return false;
  if (isKidsIsolatedGame(entry.id)) return false;
  if (entry.apiId && isKidsIsolatedGame(entry.apiId)) return false;
  return true;
}

function buildTags(entry: GameCatalogEntry, isCuratedLaunch: boolean): string[] {
  const tags: string[] = [entry.category];
  if (entry.dailyEligible) tags.push('daily');
  if (entry.duelEligible) tags.push('duel');
  if (isCuratedLaunch) tags.push('featured');
  return tags;
}

export function getCuratedFeedCatalog(): FeedCatalogSeedItem[] {
  const byId = new Map(GAME_CATALOG.map((g) => [g.id, g]));
  const items: FeedCatalogSeedItem[] = [];
  CURATED_FEED_LAUNCH_IDS.forEach((id, idx) => {
    const entry = byId.get(id);
    if (!entry || !isFeedEligible(entry)) return;
    items.push({
      id: entry.id,
      entry,
      creatorHandle: OFFICIAL_FEED_CREATOR_HANDLE,
      creatorName: OFFICIAL_FEED_CREATOR_NAME,
      curatedRank: idx,
      isCuratedLaunch: true,
      previewMode: getGameFeedPreviewMode(entry.id),
      tags: buildTags(entry, true),
    });
  });
  return items;
}

export function getAllFeedEligibleGames(): FeedCatalogSeedItem[] {
  const curated = getCuratedFeedCatalog();
  const seen = new Set(curated.map((c) => c.id));
  let rank = curated.length;

  for (const entry of GAME_CATALOG) {
    if (seen.has(entry.id) || !isFeedEligible(entry)) continue;
    seen.add(entry.id);
    curated.push({
      id: entry.id,
      entry,
      creatorHandle: OFFICIAL_FEED_CREATOR_HANDLE,
      creatorName: OFFICIAL_FEED_CREATOR_NAME,
      curatedRank: rank++,
      isCuratedLaunch: false,
      previewMode: getGameFeedPreviewMode(entry.id),
      tags: buildTags(entry, false),
    });
  }

  return curated;
}
