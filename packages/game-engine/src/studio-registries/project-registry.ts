import { GAME_SPEC_PRESETS } from '../creator-studio/gameSpec';
import { GAME_CATALOG, type GameCatalogEntry } from '../game-catalog';
import { FACTORY_CATALOG_PACKAGES } from '../studio-factory/catalog-packages';
import type { GamePackageV2 } from '../studio-factory/types';
import { STUDIO_ENTITY_REGISTRY, listStudioEntities } from './entity-registry';
import { STUDIO_FX_REGISTRY, listStudioFxPresets } from './fx-registry';
import type {
  StudioAssetRef,
  StudioMigrationAuditEntry,
  StudioProjectManifest,
  StudioProjectProvenance,
  StudioRendererFamily,
  StudioVisualSlot,
  StudioWorkspaceStats,
} from './types';
import { STUDIO_UI_REGISTRY, listStudioUiThemes } from './ui-registry';
import { STUDIO_WORLD_REGISTRY, getStudioWorldRegistryEntry, listStudioWorldRegistry } from './world-registry';

const THREE_3D_GAME_IDS = new Set([
  'domino-spark',
  'hellfire-rider',
  'prism-break',
  'stack-snap',
  'ramp-runner',
  'ricochet-heist',
  'eight-ball-legend',
  'orbit-cannon',
  'solo-pocket',
  'ring-out',
  'pac-quest',
  'aqua-arcade',
  'ludo-arena',
]);

const DOM_PUZZLE_IDS = new Set([
  'merge-rush',
  'daily-flip',
  'target-six',
  'word-ladder',
  'circuit-run',
  'number-steps',
  'codebreak',
  'minefield',
  'courtyard-craft',
  'thumb-duel',
  'bhabi-thulla',
  'rung',
  'kids-zone',
]);

const MVP_PILOT_IDS = new Set([
  'orbit-snap',
  'domino-spark',
  'daily-flip',
  'gridlock',
]);

const WAVE_A_IDS = new Set([
  'eight-ball-legend',
  'rhythm-wrecking-ball',
  'element-sling',
  'ricochet-vault',
  'orbit-cannon',
  'brickit',
  'galaxy-invaders',
  'cosmic-dash',
  'hellfire-rider',
  'prism-break',
  'stack-snap',
  'ramp-runner',
  'ricochet-heist',
  'solo-pocket',
  'ring-out',
  'pac-quest',
  'aqua-arcade',
]);

const WAVE_B_IDS = new Set([
  'floodit',
  'orbitlink',
  'critterlink',
  'prism-pulse',
  'sweepit',
  'ludo-arena',
]);

const ACTION_2D_FX_IDS = new Set(['brickit', 'galaxy-invaders', 'cosmic-dash']);

const REFERENCE_ONLY_BOUNDARY_IDS = new Set([
  'kids-zone',
  'bhabi-thulla',
  'rung',
]);

function detectRendererFamily(entry: GameCatalogEntry): StudioRendererFamily {
  if (THREE_3D_GAME_IDS.has(entry.id)) return 'three3d';
  if (DOM_PUZZLE_IDS.has(entry.id)) return 'dom_svg';
  return 'canvas2d';
}

function detectPilotWave(
  gameId: string
): StudioProjectProvenance['pilotWave'] {
  if (MVP_PILOT_IDS.has(gameId)) return 'mvp_pilot';
  if (WAVE_A_IDS.has(gameId)) return 'wave_a';
  if (WAVE_B_IDS.has(gameId)) return 'wave_b';
  return 'wave_c';
}

const FACTORY_ICON_BY_SLUG: Record<string, string> = {
  'cat-jump': 'cat-jump',
  'circuit-run-studio': 'circuit-run',
  'star-trail': 'cosmic-dash',
  'orbit-snap-studio': 'orbit-snap',
  'sky-grapple': 'flip-stick',
};

const ENV_ICON_BY_ID: Record<string, string> = {
  meadow: 'kids-zone',
  sky: 'melody-bubbles',
  ocean: 'aqua-arcade',
  city: 'ramp-runner',
  space: 'cosmic-dash',
  volcano: 'hellfire-rider',
  desert: 'prism-break',
  jungle: 'courtyard-craft',
};

function buildFactoryProjectManifest(pkg: GamePackageV2): StudioProjectManifest {
  const catalogMatch = GAME_CATALOG.find((g) => g.id === pkg.slug);
  const worldPresetId =
    pkg.spec.assets.worldAssetSlug ??
    pkg.spec.assets.world?.id ??
    (pkg.slug === 'orbit-snap-studio' || pkg.slug === 'star-trail' ? 'space' : 'floating-islands');
  const resolvedWorld = getStudioWorldRegistryEntry(worldPresetId) ?? STUDIO_WORLD_REGISTRY[0]!;

  const slots: StudioVisualSlot[] = [
    {
      slotId: 'world.backdrop',
      label: 'World Environment',
      acceptedRegistries: ['world'],
      editability: 'native_editable',
      defaultRef: { registry: 'world', assetId: resolvedWorld.id, version: resolvedWorld.version },
      supports2D: true,
      supports3D: true,
      description: 'Unified 2D Canvas + Three.js 3D world specification',
    },
    {
      slotId: 'entity.hero',
      label: 'Hero Cast Sprite',
      acceptedRegistries: ['entity'],
      editability: 'native_editable',
      defaultRef: {
        registry: 'entity',
        assetId: pkg.spec.assets.heroSpriteId ? `sprite-${pkg.spec.assets.heroSpriteId}` : 'sprite-cat-climber',
        version: 1,
      },
      supports2D: true,
      supports3D: true,
      description: '4×2 animated hero sprite atlas bound cleanly in 2D & 3D',
    },
    {
      slotId: 'ui.theme',
      label: 'Stage Visual Treatment',
      acceptedRegistries: ['ui_theme'],
      editability: 'native_editable',
      defaultRef: {
        registry: 'ui_theme',
        assetId: 'ui-hud-factory-overlay',
        version: 1,
      },
      supports2D: true,
      supports3D: true,
      description: 'Global lighting preset & Factory Player HUD treatment',
    },
    {
      slotId: 'fx.ambient',
      label: 'World Particle & Weather FX',
      acceptedRegistries: ['fx'],
      editability: 'native_editable',
      defaultRef: {
        registry: 'fx',
        assetId: 'fx-ambient-stars',
        version: 1,
      },
      supports2D: true,
      supports3D: true,
      description: 'Composable backdrop particle emitter',
    },
  ];

  return {
    schemaVersion: 1,
    projectId: `factory:${pkg.slug}`,
    baseGameId: pkg.slug,
    kind: 'factory_v2',
    title: pkg.spec.title,
    category: catalogMatch?.category ?? 'arcade',
    subgenre: catalogMatch?.subgenre ?? 'Factory V2 Composable',
    route: catalogMatch?.route ?? `/arcade/play/${pkg.slug}`,
    iconKey: catalogMatch?.iconKey ?? FACTORY_ICON_BY_SLUG[pkg.slug] ?? 'cat-jump',
    gradient: catalogMatch?.gradient ?? ['#2BE4FF', '#9B83FF'],
    rendererFamily: 'factory_dual',
    editability: 'native_editable',
    provenance: {
      sourceGameId: pkg.slug,
      author: pkg.provenance.authorDisplay,
      isOfficialBaseline: true,
      pilotWave: 'factory_native',
    },
    slots,
    pinnedSnapshots: {
      [`world:${resolvedWorld.id}@1`]: resolvedWorld.worldSpec,
    },
    summary:
      catalogMatch?.shortDescription ??
      'Declarative Factory V2 game with full 2D & Three.js parity',
  };
}

function buildStandaloneProjectManifest(entry: GameCatalogEntry): StudioProjectManifest {
  const rendererFamily = detectRendererFamily(entry);
  const pilotWave = detectPilotWave(entry.id);
  const isThree = rendererFamily === 'three3d';
  const isDom = rendererFamily === 'dom_svg';

  const worldAssetId =
    entry.id === 'orbit-snap'
      ? 'orbit-classic-cosmos'
      : entry.id === 'hellfire-rider'
        ? 'hellfire-highway'
        : entry.id === 'domino-spark'
          ? 'arcade3d-warm-music-studio'
          : isThree
            ? 'arcade3d-obsidian-chamber'
            : 'space';

  const slotEditability = (
    slotId: 'world.backdrop' | 'entity.primary' | 'fx.gameplay' | 'ui.theme'
  ): StudioProjectManifest['editability'] => {
    if (REFERENCE_ONLY_BOUNDARY_IDS.has(entry.id)) {
      return 'reference_only';
    }
    if (entry.id === 'orbit-snap') {
      return slotId === 'entity.primary' ? 'reference_only' : 'adapted_editable';
    }
    if (entry.id === 'domino-spark') {
      return slotId === 'fx.gameplay' ? 'reference_only' : 'adapted_editable';
    }
    if (entry.id === 'daily-flip') {
      return slotId === 'ui.theme' || slotId === 'fx.gameplay'
        ? 'adapted_editable'
        : 'reference_only';
    }
    if (entry.id === 'gridlock') {
      return slotId === 'world.backdrop' || slotId === 'ui.theme'
        ? 'adapted_editable'
        : 'reference_only';
    }
    if (entry.id === 'eight-ball-legend') {
      return slotId === 'fx.gameplay' ? 'reference_only' : 'adapted_editable';
    }
    if (ACTION_2D_FX_IDS.has(entry.id)) {
      return slotId === 'entity.primary' ? 'reference_only' : 'adapted_editable';
    }
    if (DOM_PUZZLE_IDS.has(entry.id)) {
      return slotId === 'entity.primary' ? 'reference_only' : 'adapted_editable';
    }
    return slotId === 'world.backdrop' || slotId === 'ui.theme'
      ? 'adapted_editable'
      : 'reference_only';
  };

  const projectEditability: StudioProjectManifest['editability'] = REFERENCE_ONLY_BOUNDARY_IDS.has(
    entry.id
  )
    ? 'reference_only'
    : 'adapted_editable';

  const slots: StudioVisualSlot[] = [
    {
      slotId: 'world.backdrop',
      label: isThree ? '3D Stage & Sky Backdrop' : 'World & Background Layer',
      acceptedRegistries: ['world'],
      editability: slotEditability('world.backdrop'),
      defaultRef: { registry: 'world', assetId: worldAssetId, version: 1 },
      supports2D: !isThree,
      supports3D: isThree,
      description:
        entry.id === 'kids-zone'
          ? 'COPPA Kids Zone visual isolation preserved (reference_only boundary)'
          : entry.id === 'bhabi-thulla' || entry.id === 'rung'
            ? 'Hosted externally on cards.gamepad.win (reference_only)'
            : entry.id === 'orbit-snap'
              ? 'Classic Cosmos preserved as baseline; non-destructive Studio swaps active'
              : 'Live Visual Slot Adapter active (non-destructive overlay)',
    },
    {
      slotId: 'entity.primary',
      label: isThree ? 'Stage Materials & Game Pieces' : 'Game Objects & Sprites',
      acceptedRegistries: isThree ? ['material', 'entity'] : ['entity'],
      editability: slotEditability('entity.primary'),
      defaultRef: {
        registry: isThree ? 'material' : 'entity',
        assetId:
          entry.id === 'domino-spark'
            ? 'domino-warm-walnut'
            : entry.id === 'eight-ball-legend'
              ? 'cue-gamepad-pulse'
              : entry.id === 'orbit-snap'
                ? 'orbit-anchor-planet'
                : 'sprite-star-gem',
        version: 1,
      },
      supports2D: !isThree,
      supports3D: isThree,
      description:
        entry.id === 'domino-spark'
          ? 'Live Domino Theme & PBR material override active'
          : entry.id === 'eight-ball-legend'
            ? 'Live Cue Skin & Table Baize override active'
            : 'Core entity silhouettes preserved safely while world & UI adapt',
    },
    {
      slotId: 'fx.gameplay',
      label: 'Gameplay FX & Particles',
      acceptedRegistries: ['fx'],
      editability: slotEditability('fx.gameplay'),
      defaultRef: {
        registry: 'fx',
        assetId:
          entry.id === 'orbit-snap'
            ? 'fx-orbit-flame-comet'
            : entry.id === 'brickit'
              ? 'fx-brickit-shatter'
              : isThree
                ? 'fx-arcade3d-ripple'
                : 'fx-merge-pop',
        version: 1,
      },
      supports2D: !isThree && !isDom,
      supports3D: isThree,
      description:
        slotEditability('fx.gameplay') === 'adapted_editable'
          ? 'Live FX trail / accent token override active'
          : 'Event-triggered trails, impacts & bursts preserved',
    },
    {
      slotId: 'ui.theme',
      label: 'HUD & Visual Treatment',
      acceptedRegistries: ['ui_theme'],
      editability: slotEditability('ui.theme'),
      defaultRef: {
        registry: 'ui_theme',
        assetId: isDom ? 'ui-theme-cosmic-sapphire' : 'ui-hud-arcade-focus',
        version: 1,
      },
      supports2D: true,
      supports3D: isThree,
      description:
        projectEditability === 'adapted_editable'
          ? 'Live UI theme & Studio lighting override active'
          : 'Protected boundary theme kept isolated',
    },
  ];

  return {
    schemaVersion: 1,
    projectId: `game:${entry.id}`,
    baseGameId: entry.id,
    kind: 'adapted_native',
    title: entry.name,
    category: entry.category,
    subgenre: entry.subgenre,
    route: entry.route,
    iconKey: entry.iconKey,
    gradient: entry.gradient,
    rendererFamily,
    editability: projectEditability,
    provenance: {
      sourceGameId: entry.id,
      author: 'GamePad Studio',
      isOfficialBaseline: true,
      pilotWave,
    },
    slots,
    pinnedSnapshots: {},
    summary: entry.shortDescription,
  };
}

const FACTORY_PROJECTS: StudioProjectManifest[] = FACTORY_CATALOG_PACKAGES.map(
  buildFactoryProjectManifest
);

const STUDIO_V1_PROJECTS: StudioProjectManifest[] = GAME_SPEC_PRESETS.map((spec) => ({
  schemaVersion: 1,
  projectId: `v1:${spec.id}`,
  baseGameId: spec.id,
  kind: 'studio_v1',
  title: spec.title,
  category: 'arcade',
  subgenre: `Creator Studio V1 · ${spec.mechanic}`,
  route: `/studio?tab=remix&section=builder`,
  iconKey: ENV_ICON_BY_ID[spec.visuals?.environment || ''] ?? 'orbit-snap',
  gradient: [spec.theme.bgTop, spec.theme.accent],
  rendererFamily: 'canvas2d',
  editability: 'native_editable',
  provenance: {
    sourceGameId: spec.id,
    author: spec.author || 'GamePad Studio',
    isOfficialBaseline: true,
    pilotWave: 'factory_native',
  },
  slots: [
    {
      slotId: 'world.backdrop',
      label: 'V1 Biome & World Spec',
      acceptedRegistries: ['world'],
      editability: 'native_editable',
      defaultRef: {
        registry: 'world',
        assetId: spec.visuals?.environment || 'ocean',
        version: 1,
      },
      supports2D: true,
      supports3D: false,
      description: 'Unified via v1WorldPayloadToWorldSpec() in AI Builder',
    },
    {
      slotId: 'ui.theme',
      label: 'V1 Theme Palette',
      acceptedRegistries: ['ui_theme'],
      editability: 'native_editable',
      defaultRef: {
        registry: 'ui_theme',
        assetId: 'ui-theme-cosmic-sapphire',
        version: 1,
      },
      supports2D: true,
      supports3D: false,
    },
  ],
  pinnedSnapshots: {},
  summary: spec.tagline,
}));

const NATIVE_FACTORY_SLUGS = new Set(FACTORY_CATALOG_PACKAGES.map((p) => p.slug));

const CATALOG_PROJECTS: StudioProjectManifest[] = GAME_CATALOG.filter(
  (entry) => !NATIVE_FACTORY_SLUGS.has(entry.id)
).map(buildStandaloneProjectManifest);

export const STUDIO_PROJECT_CATALOG: readonly StudioProjectManifest[] = [
  ...FACTORY_PROJECTS,
  ...STUDIO_V1_PROJECTS,
  ...CATALOG_PROJECTS,
];

export const STUDIO_MIGRATION_AUDIT: readonly StudioMigrationAuditEntry[] = [
  {
    id: 'audit-factory-v2',
    gameId: 'cat-jump',
    gameName: 'Factory V2 Suite (5 Games)',
    componentFamily: 'Full Composable SceneIR',
    examples: 'Cat Jump, Orbit Snap Studio, Sky Grapple, Star Trail, Circuit Run Studio',
    editability: 'native_editable',
    rendererTargets: ['canvas2d', 'three3d'],
    pilotWave: 'factory_native',
    notes: 'Fully editable in Studio today with live 2D + Three.js parity & 8-gate certifier.',
  },
  {
    id: 'audit-orbit-world',
    gameId: 'orbit-snap',
    gameName: 'Orbit Snap',
    componentFamily: 'World / Classic Cosmos',
    examples: 'orbit-classic-cosmos nebula & twinkling parallax starfield',
    editability: 'adapted_editable',
    rendererTargets: ['canvas2d'],
    pilotWave: 'mvp_pilot',
    notes: 'Live Pilot 1: Canvas2DSlotHost preserves Classic Cosmos by default and enables non-destructive world swaps.',
  },
  {
    id: 'audit-orbit-fx',
    gameId: 'orbit-snap',
    gameName: 'Orbit Snap',
    componentFamily: 'Gameplay FX & Planets',
    examples: '4-layer Flame Comet trail, Anchor/Relay/Nova planets, shockwaves',
    editability: 'adapted_editable',
    rendererTargets: ['canvas2d'],
    pilotWave: 'mvp_pilot',
    notes: 'Live Pilot 1: Flame Comet trail colors adapt cleanly while celestial planet primitives stay reference-safe.',
  },
  {
    id: 'audit-arcade3d-kit',
    gameId: 'domino-spark',
    gameName: 'Domino Spark 3D & Arcade-3D Kit',
    componentFamily: '3D PBR Materials, Rigs & Backdrop FX',
    examples: 'Warm Walnut/Ice domino sets, Luminous Glass, Cleft Slate, Warm Music Studio rig',
    editability: 'adapted_editable',
    rendererTargets: ['three3d'],
    pilotWave: 'mvp_pilot',
    notes: 'Live Pilot 2: Arcade3DSlotHost adapts Domino theme materials & studio backdrop rigs non-destructively.',
  },
  {
    id: 'audit-pool-cues',
    gameId: 'eight-ball-legend',
    gameName: '8-Ball Legend 3D & Solo Pocket',
    componentFamily: 'Cue Skins, Baize & Studio Lighting',
    examples: 'GAMEPAD Pulse Cue, Classic Maple, Walnut Sovereign, Arcade Glow global preset',
    editability: 'adapted_editable',
    rendererTargets: ['three3d', 'canvas2d'],
    pilotWave: 'wave_a',
    notes: 'Live Wave A: Cue skin, baize & Studio lighting overrides active via Platform3DWrapper.',
  },
  {
    id: 'audit-hellfire',
    gameId: 'hellfire-rider',
    gameName: 'Hellfire Rider & 3D Stage Suite',
    componentFamily: '5 Stage Worlds, Arcade3DStage & Lighting',
    examples: 'Midnight Highway, Prism Break, Stack Snap, Ramp Runner, Ricochet Heist, Solo Pocket',
    editability: 'adapted_editable',
    rendererTargets: ['three3d'],
    pilotWave: 'wave_a',
    notes: 'Live Wave A: Platform3DWrapper + Arcade3DStage atmosphere/backdrop slots wired across all 10 3D arenas.',
  },
  {
    id: 'audit-tiny-horde',
    gameId: 'tiny-horde',
    gameName: 'Tiny Horde & Arcade-Suite (10 Games)',
    componentFamily: 'SVG Vector Actors, Canvas Frame & Cosmetics',
    examples: 'Tiny Horde, Slice, Snack Drop, Stack Crush, Flip, Pocket Golf, Ricochet, Carrom, Ludo',
    editability: 'adapted_editable',
    rendererTargets: ['canvas2d'],
    pilotWave: 'wave_c',
    notes: 'Live Wave C: engineMount.ts hosts World backdrop framing & UI lighting without touching App.tsx.',
  },
  {
    id: 'audit-brickit-shooter',
    gameId: 'brickit',
    gameName: 'BrickIt, Galaxy Invaders & Cosmic Dash',
    componentFamily: 'Canvas 2D Action Backdrops & Sparks',
    examples: 'renderStudioWorldSpec2D stage swaps + FX spark/particle accent hues',
    editability: 'adapted_editable',
    rendererTargets: ['canvas2d'],
    pilotWave: 'wave_a',
    notes: 'Live Wave A: Canvas 2D loops support World, Gameplay FX & UI overrides with zero baseline regression.',
  },
  {
    id: 'audit-iso-puzzles',
    gameId: 'floodit',
    gameName: 'GridLock, FloodIt, Orbitlink, Prism Pulse, SweepIt & Ludo Arena',
    componentFamily: '2.5D Isometric Luminous Tiles & Arenas',
    examples: 'Key Cube, spectral prisms, sweep cells, Ludo iso plinth + Studio World backdrops',
    editability: 'adapted_editable',
    rendererTargets: ['canvas2d', 'dom'],
    pilotWave: 'wave_b',
    notes: 'Live Wave B: All 5 remaining 2.5D isometric games now render custom World backdrops & UI overrides.',
  },
  {
    id: 'audit-dom-puzzles',
    gameId: 'merge-rush',
    gameName: 'Standalone DOM Puzzles (8 Games)',
    componentFamily: 'UI Treatments, Sky Gradients & FX Tokens',
    examples: 'Merge Rush, Target Six, Word Ladder, Circuit Run, Number Steps, CodeBreak, Courtyard Craft, Thumb Duel',
    editability: 'adapted_editable',
    rendererTargets: ['dom'],
    pilotWave: 'wave_c',
    notes: 'Live Wave C: mountDomStudioSlotHost provides non-destructive World, FX & UI tokens across all 8 DOM games.',
  },
  {
    id: 'audit-kids-cards-boundary',
    gameId: 'kids-zone',
    gameName: 'Kids Zone & External Cards (Bhabi / Rung)',
    componentFamily: 'COPPA-Safe Kids Hub & External Cards App',
    examples: 'Kids Zone (/kids), Bhabi Thulla & Rung (cards.gamepad.win)',
    editability: 'reference_only',
    rendererTargets: ['dom'],
    pilotWave: 'wave_c',
    notes: 'Intentionally reference_only to preserve strict COPPA Kids visual isolation & external app boundaries.',
  },
];

export function getStudioProjectById(
  idOrSlug: string
): StudioProjectManifest | undefined {
  const clean = (idOrSlug || '').trim().toLowerCase();
  if (!clean) return undefined;
  return (
    STUDIO_PROJECT_CATALOG.find((p) => p.projectId.toLowerCase() === clean) ??
    STUDIO_PROJECT_CATALOG.find((p) => p.baseGameId.toLowerCase() === clean)
  );
}

export function listStudioProjects(filter?: {
  editability?: string;
  renderer?: string;
  category?: string;
  query?: string;
}): readonly StudioProjectManifest[] {
  const q = (filter?.query ?? '').trim().toLowerCase();
  return STUDIO_PROJECT_CATALOG.filter((p) => {
    if (filter?.editability && filter.editability !== 'all' && p.editability !== filter.editability) {
      return false;
    }
    if (filter?.renderer && filter.renderer !== 'all') {
      if (filter.renderer === '3d' && p.rendererFamily !== 'three3d' && p.rendererFamily !== 'factory_dual') {
        return false;
      }
      if (filter.renderer === '2d' && p.rendererFamily !== 'canvas2d' && p.rendererFamily !== 'factory_dual') {
        return false;
      }
      if (filter.renderer === 'dom' && p.rendererFamily !== 'dom_svg') {
        return false;
      }
      if (filter.renderer === 'dual' && p.rendererFamily !== 'factory_dual') {
        return false;
      }
    }
    if (filter?.category && filter.category !== 'all' && p.category !== filter.category) {
      return false;
    }
    if (q) {
      const hay = `${p.title} ${p.subgenre} ${p.summary} ${p.baseGameId}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function patchProjectSlot(
  manifest: StudioProjectManifest,
  slotId: string,
  nextRef: StudioAssetRef,
  snapshot?: unknown,
  draftAuthor = 'Creator'
): {
  ok: boolean;
  error?: string;
  manifest: StudioProjectManifest;
  changes: string[];
} {
  const slotIndex = manifest.slots.findIndex((s) => s.slotId === slotId);
  if (slotIndex === -1) {
    return {
      ok: false,
      error: `Slot "${slotId}" does not exist on project "${manifest.title}".`,
      manifest,
      changes: [],
    };
  }

  const slot = manifest.slots[slotIndex]!;
  if (slot.editability === 'reference_only') {
    return {
      ok: false,
      error: `Slot "${slot.label}" is currently reference_only until its runtime adapter is connected.`,
      manifest,
      changes: [],
    };
  }

  if (!slot.acceptedRegistries.includes(nextRef.registry)) {
    return {
      ok: false,
      error: `Slot "${slot.label}" accepts [${slot.acceptedRegistries.join(', ')}], not "${nextRef.registry}".`,
      manifest,
      changes: [],
    };
  }

  const clonedRef: StudioAssetRef = {
    registry: nextRef.registry,
    assetId: nextRef.assetId,
    version: Math.max(1, Math.floor(nextRef.version || 1)),
    ...(nextRef.overrides ? { overrides: { ...nextRef.overrides } } : {}),
  };

  const nextSlots = manifest.slots.map((s, idx) =>
    idx === slotIndex ? { ...s, activeRef: clonedRef } : s
  );

  const snapshotKey = `${clonedRef.registry}:${clonedRef.assetId}@${clonedRef.version}`;
  const nextSnapshots = { ...manifest.pinnedSnapshots };
  if (snapshot !== undefined) {
    nextSnapshots[snapshotKey] = JSON.parse(JSON.stringify(snapshot));
  }

  // Never mutate an official immutable baseline in place: fork into a draft projectId
  const forkedProjectId = manifest.provenance.isOfficialBaseline
    ? `draft:${manifest.baseGameId}`
    : manifest.projectId;

  const updated: StudioProjectManifest = {
    ...manifest,
    projectId: forkedProjectId,
    provenance: manifest.provenance.isOfficialBaseline
      ? {
          ...manifest.provenance,
          parentProjectId: manifest.projectId,
          author: draftAuthor,
          isOfficialBaseline: false,
        }
      : manifest.provenance,
    slots: nextSlots,
    pinnedSnapshots: nextSnapshots,
  };

  return {
    ok: true,
    manifest: updated,
    changes: [
      `Bound ${slot.label} -> ${clonedRef.assetId}@v${clonedRef.version}`,
    ],
  };
}

export function resetProjectSlot(
  manifest: StudioProjectManifest,
  slotId: string
): StudioProjectManifest {
  return {
    ...manifest,
    slots: manifest.slots.map((s) => {
      if (s.slotId !== slotId) return s;
      const { activeRef: _removed, ...rest } = s;
      return rest;
    }),
  };
}

export function searchStudioRegistries(query: string) {
  const worlds = listStudioWorldRegistry({ query });
  const entities = listStudioEntities({ query });
  const fx = listStudioFxPresets({ query });
  const ui = listStudioUiThemes({ query });
  return { worlds, entities, fx, ui };
}

export function getStudioWorkspaceStats(): StudioWorkspaceStats {
  const nativeEditableProjects = STUDIO_PROJECT_CATALOG.filter(
    (p) => p.editability === 'native_editable'
  ).length;
  const adaptedEditableProjects = STUDIO_PROJECT_CATALOG.filter(
    (p) => p.editability === 'adapted_editable'
  ).length;
  const referenceOnlyProjects = STUDIO_PROJECT_CATALOG.filter(
    (p) => p.editability === 'reference_only'
  ).length;

  const worldCount = STUDIO_WORLD_REGISTRY.length;
  const harvestedWorldCount = STUDIO_WORLD_REGISTRY.filter(
    (w) => w.templateKind === 'game_import'
  ).length;
  const entityAndMaterialCount = STUDIO_ENTITY_REGISTRY.length;
  const fxCount = STUDIO_FX_REGISTRY.length;
  const uiComponentCount = STUDIO_UI_REGISTRY.length;

  return {
    totalProjects: STUDIO_PROJECT_CATALOG.length,
    nativeEditableProjects,
    adaptedEditableProjects,
    referenceOnlyProjects,
    worldCount,
    harvestedWorldCount,
    entityAndMaterialCount,
    fxCount,
    uiComponentCount,
    totalReusableAssets:
      worldCount + entityAndMaterialCount + fxCount + uiComponentCount,
    needsMigrationCount: referenceOnlyProjects,
  };
}
