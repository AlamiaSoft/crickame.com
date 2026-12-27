/**
 * Curated Launch Roster & Eligibility Rules for GAMEPAD.win Vertical Feed
 *
 * Strictly excludes external subdomain apps, `comingSoon` entries, and COPPA Kids-isolated titles.
 */

import { GAME_CATALOG, type GameCatalogEntry } from './game-catalog';
import { isKidsIsolatedGame } from './scoring-sot';

export const OFFICIAL_FEED_CREATOR_HANDLE = '@gamepad';
export const OFFICIAL_FEED_CREATOR_NAME = 'GAMEPAD Studio';

/**
 * 28 high-variety launch titles ordered to alternate trick-shots, platformers,
 * 3D physics, arcade action, and snappy daily puzzles across opening swipes.
 */
export const CURATED_FEED_LAUNCH_IDS: readonly string[] = [
  'whistle-arrow',
  'woodland-trail',
  'splash-buster',
  'gridlock',
  'milo-boomerang-run',
  'skyburst',
  'blade-boomerang',
  'orbit-snap',
  'tower-toppler',
  'critterlink',
  'boomerang-shot',
  'melashot',
  'portal-bankshot',
  'orbital-defense',
  'ricochet-sniper',
  'pinball-escalator',
  'magnet-slingshot',
  'dual-thumb-crossfire',
  'orbit-blaster',
  'sonar-sniper',
  'prism-splitter',
  'prism-break',
  'merge-rush',
  'brickit',
  'cosmic-dash',
  'circuit-run',
  'orbitlink',
  'hellfire-rider',
];

export interface FeedCatalogSeedItem {
  id: string;
  entry: GameCatalogEntry;
  creatorHandle: string;
  creatorName: string;
  curatedRank: number;
  isCuratedLaunch: boolean;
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
      tags: buildTags(entry, false),
    });
  }

  return curated;
}
