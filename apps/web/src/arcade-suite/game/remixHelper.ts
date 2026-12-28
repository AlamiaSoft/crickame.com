/**
 * Remix Target Resolver for `/studio?remix=<slug>`
 *
 * Maps any official GAME_CATALOG entry or Studio project slug into a preloaded
 * remix context (Studio project ID, Arcade Level Maker ID, and tailored starter GameSpecV1).
 */

import {
  GAME_SPEC_PRESETS,
  getGameById,
  getStudioProjectById,
  type GameSpecV1,
} from '@crickiq/game-engine';
import type { UgcGameId } from './arcadeUgc';

export type RemixMakerTarget = 'golf' | UgcGameId | null;

export interface ResolvedRemixTarget {
  id: string;
  name: string;
  category: string;
  subgenre: string;
  shortDescription: string;
  creatorHandle: string;
  studioProjectId: string | null;
  ugcMakerGameId: RemixMakerTarget;
  starterSpec: GameSpecV1;
  themeColor: string;
  backgroundColor: string;
}

const SLUG_TO_UGC_MAKER: Record<string, RemixMakerTarget> = {
  'pocket-golf': 'golf',
  'ricochet-shot': 'ricochet',
  'tiny-horde': 'horde',
  'carrom-strike': 'carrom',
  'slice-balance': 'slice',
  'classic-ludo': 'classic_ludo',
  'turbo-ludo': 'ludo',
  'stack-crush': 'stack',
  'snack-drop': 'merge',
  'orbit-snap': 'orbit',
};

function pickBasePreset(category: string, subgenre: string): GameSpecV1 {
  const lowered = `${category} ${subgenre}`.toLowerCase();
  const find = (predicate: (p: GameSpecV1) => boolean) =>
    GAME_SPEC_PRESETS.find(predicate) ?? GAME_SPEC_PRESETS[0]!;

  if (lowered.includes('puzzle') || lowered.includes('grid') || lowered.includes('maze')) {
    return find((p) => p.mechanic === 'tile_maze' || p.mechanic === 'grid_match');
  }
  if (lowered.includes('platform') || lowered.includes('run') || lowered.includes('trail')) {
    return find((p) => p.mechanic === 'platformer' || p.mechanic === 'lane_runner');
  }
  if (lowered.includes('shoot') || lowered.includes('defense') || lowered.includes('turret')) {
    return find((p) => p.mechanic === 'space_shooter' || p.mechanic === 'target_tap');
  }
  if (lowered.includes('bounce') || lowered.includes('trick') || lowered.includes('brick')) {
    return find((p) => p.mechanic === 'paddle_bounce' || p.mechanic === 'slingshot_physics');
  }
  return GAME_SPEC_PRESETS[0]!;
}

export function resolveRemixTarget(rawSlug: string | null | undefined): ResolvedRemixTarget | null {
  if (!rawSlug || typeof rawSlug !== 'string') return null;
  const slug = rawSlug.trim().toLowerCase();
  if (!slug || !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug)) return null;

  const catalogEntry = getGameById(slug);
  const directProject =
    getStudioProjectById(slug) ?? getStudioProjectById(`factory:${slug}`) ?? null;
  const ugcMakerGameId = SLUG_TO_UGC_MAKER[slug] ?? null;

  if (!catalogEntry && !directProject) {
    const fallbackBase = GAME_SPEC_PRESETS[0]!;
    const readable = slug
      .split(/[-_]+/)
      .map((s) => (s ? s[0]!.toUpperCase() + s.slice(1) : ''))
      .join(' ');
    return {
      id: slug,
      name: readable || slug,
      category: 'arcade',
      subgenre: 'Creator Studio',
      shortDescription: `Remixed from ${readable || slug}.`,
      creatorHandle: '@creator',
      studioProjectId: null,
      ugcMakerGameId: null,
      themeColor: '#08BCEB',
      backgroundColor: '#070B1E',
      starterSpec: {
        ...fallbackBase,
        id: `${slug}-remix`,
        title: `${readable || slug} Remix`.slice(0, 48),
      },
    };
  }

  const name = catalogEntry?.name ?? directProject?.title ?? slug;
  const category = catalogEntry?.category ?? 'arcade';
  const subgenre = catalogEntry?.subgenre ?? directProject?.genre ?? 'Creator Studio';
  const shortDescription =
    catalogEntry?.shortDescription ??
    directProject?.description ??
    `Remixed from ${name} in GAMEPAD Creator Studio.`;
  const themeColor = catalogEntry?.gradient?.[0] ?? '#08BCEB';
  const backgroundColor = '#070B1E';
  const basePreset = pickBasePreset(category, subgenre);

  return {
    id: catalogEntry?.id ?? slug,
    name,
    category,
    subgenre,
    shortDescription,
    creatorHandle: '@gamepad',
    studioProjectId: directProject?.projectId ?? null,
    ugcMakerGameId,
    themeColor,
    backgroundColor,
    starterSpec: {
      ...basePreset,
      id: `${slug}-remix`,
      title: `${name} Remix`.slice(0, 48),
      description: shortDescription.slice(0, 140),
      visuals: {
        ...basePreset.visuals,
        primaryColor: themeColor,
      },
    },
  };
}
