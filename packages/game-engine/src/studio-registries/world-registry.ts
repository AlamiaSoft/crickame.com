import type { StudioWorldSpec } from '../studio-factory/types';
import { STUDIO_WORLD_PRESETS, sanitizeStudioWorldSpec } from '../studio-factory/world-spec';
import type { StudioWorldRegistryEntry } from './types';

function makeHarvestedWorld(raw: StudioWorldSpec): StudioWorldSpec {
  return sanitizeStudioWorldSpec(raw) ?? raw;
}

export const HARVESTED_GAME_WORLDS: readonly StudioWorldSpec[] = [
  // 1. Orbit Snap — Classic Cosmos (authentic gradient, nebula washes & parallax starfield from orbit-snap.ts)
  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'orbit-classic-cosmos',
    name: 'Classic Cosmos (Orbit Snap)',
    summary: 'Original Orbit Snap deep obsidian sky, multi-hued cosmic nebula clouds & twinkling starfield',
    tags: ['orbit-snap', 'classic', 'cosmos', 'nebula', 'stars', 'space'],
    environment: {
      biomeId: 'space',
      skyTop: '#11182B',
      skyMid: '#07090F',
      skyBottom: '#05070C',
      horizonRatio: 0.78,
      groundSurface: 'none',
    },
    atmosphere: {
      washes: [
        {
          id: 'orbit-nebula-cyan',
          kind: 'nebula',
          color: '#2BE4FF',
          secondaryColor: '#6D28D9',
          intensity: 0.48,
          scale: 1.35,
          driftSpeed: 0.16,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'orbit-galaxy-core',
          kind: 'galaxy_swirl',
          color: '#B24BF3',
          secondaryColor: '#1E1B4B',
          intensity: 0.42,
          scale: 1.15,
          driftSpeed: 0.12,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.18,
      fogColor: '#05070C',
      weather: 'clear',
    },
    particles: [
      {
        id: 'orbit-starfield-near',
        shape: 'star',
        motion: 'twinkle',
        density: 74,
        speed: 0.85,
        size: 2.0,
        color: '#E0F2FE',
        parallax: 0.22,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'orbit-starfield-sparks',
        shape: 'spark',
        motion: 'drift',
        density: 24,
        speed: 1.1,
        size: 1.8,
        color: '#FFB81C',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#6366F1',
      ambientIntensity: 0.86,
      keyColor: '#E0F2FE',
      keyIntensity: 1.28,
      rimColor: '#2BE4FF',
      rimIntensity: 2.05,
      glowMultiplier: 1.2,
    },
    landmarks: [
      {
        id: 'orbit-cosmos-rings',
        kind: 'planet_rings',
        color: '#312E81',
        accentColor: '#2BE4FF',
        scale: 1.1,
        opacity: 0.72,
        parallax: 0.16,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: [
      'orbit-nebula-cyan',
      'orbit-galaxy-core',
      'orbit-cosmos-rings',
      'orbit-starfield-near',
      'orbit-starfield-sparks',
    ],
    palette: {
      bgTop: '#11182B',
      bgBottom: '#05070C',
      surface: '#17223B',
      primary: '#2BE4FF',
      accent: '#FFB81C',
      danger: '#F43F5E',
      text: '#F8FAFC',
    },
    surfaceFinish: 'luminous',
  }),

  // 2-6. Hellfire Rider 5 Worlds (harvested from apps/web/src/arcade-3d/game/hellfireWorlds.ts)
  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'hellfire-highway',
    name: 'Midnight Highway (Hellfire)',
    summary: 'Desert mesas, canyon stunt twilight & blazing orange horizon edge from Hellfire Rider',
    tags: ['hellfire-rider', 'highway', 'desert', 'night', 'stunt'],
    environment: {
      biomeId: 'desert',
      skyTop: '#050816',
      skyMid: '#2A1228',
      skyBottom: '#4C1718',
      horizonRatio: 0.76,
      groundSurface: 'asphalt',
      groundColor: '#171722',
    },
    atmosphere: {
      washes: [
        {
          id: 'hellfire-hwy-haze',
          kind: 'fog_band',
          color: '#F97316',
          secondaryColor: '#2A1228',
          intensity: 0.52,
          scale: 1.15,
          driftSpeed: 0.35,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.32,
      fogColor: '#2A1228',
      weather: 'embers',
    },
    particles: [
      {
        id: 'hellfire-hwy-embers',
        shape: 'ember',
        motion: 'rise',
        density: 42,
        speed: 1.5,
        size: 2.5,
        color: '#F97316',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'dusk',
      ambientColor: '#FB923C',
      ambientIntensity: 0.85,
      keyColor: '#FED7AA',
      keyIntensity: 1.3,
      rimColor: '#F97316',
      rimIntensity: 2.1,
      glowMultiplier: 1.25,
    },
    landmarks: [
      {
        id: 'hellfire-hwy-mesas',
        kind: 'mountains',
        color: '#2A1228',
        accentColor: '#F97316',
        scale: 1.1,
        opacity: 0.82,
        parallax: 0.22,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['hellfire-hwy-haze', 'hellfire-hwy-mesas', 'hellfire-hwy-embers'],
    palette: {
      bgTop: '#050816',
      bgBottom: '#4C1718',
      surface: '#2A1228',
      primary: '#F97316',
      accent: '#FDE047',
      danger: '#F43F5E',
      text: '#FFF7ED',
    },
    surfaceFinish: 'luminous',
  }),

  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'hellfire-skyscraper',
    name: 'Obsidian Skyscraper (Hellfire)',
    summary: 'Electric cyan vertical glass skyline & high-altitude night wind from Hellfire Rider',
    tags: ['hellfire-rider', 'skyscraper', 'city', 'cyan', 'neon'],
    environment: {
      biomeId: 'city',
      skyTop: '#060E24',
      skyMid: '#0D1E47',
      skyBottom: '#1B3A7A',
      horizonRatio: 0.78,
      groundSurface: 'asphalt',
      groundColor: '#0F172A',
    },
    atmosphere: {
      washes: [
        {
          id: 'hellfire-sky-rays',
          kind: 'light_rays',
          color: '#38F2FF',
          secondaryColor: '#132B63',
          intensity: 0.48,
          scale: 1.2,
          driftSpeed: 0.28,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.28,
      fogColor: '#0D1E47',
      weather: 'clear',
    },
    particles: [
      {
        id: 'hellfire-sky-sparks',
        shape: 'spark',
        motion: 'drift',
        density: 46,
        speed: 1.8,
        size: 2.2,
        color: '#38F2FF',
        parallax: 0.32,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#38BDF8',
      ambientIntensity: 0.9,
      keyColor: '#E0F2FE',
      keyIntensity: 1.3,
      rimColor: '#38F2FF',
      rimIntensity: 2.15,
      glowMultiplier: 1.25,
    },
    landmarks: [
      {
        id: 'hellfire-skyline',
        kind: 'city_skyline',
        color: '#0D1E47',
        accentColor: '#38F2FF',
        scale: 1.2,
        opacity: 0.85,
        parallax: 0.25,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['hellfire-sky-rays', 'hellfire-skyline', 'hellfire-sky-sparks'],
    palette: {
      bgTop: '#060E24',
      bgBottom: '#1B3A7A',
      surface: '#132B63',
      primary: '#38F2FF',
      accent: '#A78BFA',
      danger: '#F43F5E',
      text: '#F8FAFC',
    },
    surfaceFinish: 'glossy',
  }),

  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'hellfire-bridge',
    name: 'Brimstone Bridge (Hellfire)',
    summary: 'Suspension steel over magma fissures & rising lava embers from Hellfire Rider',
    tags: ['hellfire-rider', 'bridge', 'volcano', 'magma', 'lava'],
    environment: {
      biomeId: 'volcano',
      skyTop: '#090612',
      skyMid: '#541614',
      skyBottom: '#7C2D12',
      horizonRatio: 0.75,
      groundSurface: 'basalt',
      groundColor: '#1C1110',
    },
    atmosphere: {
      washes: [
        {
          id: 'hellfire-bridge-glow',
          kind: 'fog_band',
          color: '#FB923C',
          secondaryColor: '#541614',
          intensity: 0.6,
          scale: 1.15,
          driftSpeed: 0.3,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.38,
      fogColor: '#541614',
      weather: 'embers',
    },
    particles: [
      {
        id: 'hellfire-bridge-embers',
        shape: 'ember',
        motion: 'rise',
        density: 62,
        speed: 1.9,
        size: 2.9,
        color: '#FDE047',
        parallax: 0.28,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'dusk',
      ambientColor: '#FB923C',
      ambientIntensity: 0.92,
      keyColor: '#FEF08A',
      keyIntensity: 1.35,
      rimColor: '#FDE047',
      rimIntensity: 2.15,
      glowMultiplier: 1.3,
    },
    landmarks: [
      {
        id: 'hellfire-bridge-peaks',
        kind: 'volcano_peaks',
        color: '#260C1A',
        accentColor: '#FB923C',
        scale: 1.15,
        opacity: 0.85,
        parallax: 0.22,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['hellfire-bridge-peaks', 'hellfire-bridge-glow', 'hellfire-bridge-embers'],
    palette: {
      bgTop: '#090612',
      bgBottom: '#7C2D12',
      surface: '#260C1A',
      primary: '#FB923C',
      accent: '#FDE047',
      danger: '#EF4444',
      text: '#FFFBEB',
    },
    surfaceFinish: 'luminous',
  }),

  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'hellfire-cemetery',
    name: 'Cursed Catacombs (Hellfire)',
    summary: 'Spectral violet mist, emerald rim glow & drifting soul embers from Hellfire Rider',
    tags: ['hellfire-rider', 'catacombs', 'fantasy', 'mist', 'violet'],
    environment: {
      biomeId: 'custom',
      skyTop: '#050814',
      skyMid: '#1E1645',
      skyBottom: '#0F2E36',
      horizonRatio: 0.77,
      groundSurface: 'basalt',
      groundColor: '#131626',
    },
    atmosphere: {
      washes: [
        {
          id: 'hellfire-catacombs-mist',
          kind: 'aurora',
          color: '#A855F7',
          secondaryColor: '#34D399',
          intensity: 0.54,
          scale: 1.3,
          driftSpeed: 0.22,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.46,
      fogColor: '#1E1645',
      weather: 'mist',
    },
    particles: [
      {
        id: 'hellfire-catacombs-wisp',
        shape: 'orb',
        motion: 'drift',
        density: 40,
        speed: 0.9,
        size: 2.8,
        color: '#34D399',
        parallax: 0.25,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#A855F7',
      ambientIntensity: 0.78,
      keyColor: '#E9D5FF',
      keyIntensity: 1.1,
      rimColor: '#34D399',
      rimIntensity: 2.0,
      glowMultiplier: 1.25,
    },
    landmarks: [
      {
        id: 'hellfire-catacombs-ridges',
        kind: 'mountains',
        color: '#130D2E',
        accentColor: '#A855F7',
        scale: 1.05,
        opacity: 0.8,
        parallax: 0.2,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['hellfire-catacombs-mist', 'hellfire-catacombs-ridges', 'hellfire-catacombs-wisp'],
    palette: {
      bgTop: '#050814',
      bgBottom: '#0F2E36',
      surface: '#1E1645',
      primary: '#A855F7',
      accent: '#34D399',
      danger: '#F43F5E',
      text: '#F3E8FF',
    },
    surfaceFinish: 'luminous',
  }),

  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'hellfire-citadel',
    name: "Hell's Citadel (Hellfire)",
    summary: 'Crimson spire citadel backdrop & boss showdown inferno from Hellfire Rider',
    tags: ['hellfire-rider', 'citadel', 'boss', 'crimson', 'volcano'],
    environment: {
      biomeId: 'volcano',
      skyTop: '#0B040E',
      skyMid: '#5E0E24',
      skyBottom: '#881337',
      horizonRatio: 0.74,
      groundSurface: 'basalt',
      groundColor: '#190812',
    },
    atmosphere: {
      washes: [
        {
          id: 'hellfire-citadel-nebula',
          kind: 'nebula',
          color: '#F43F5E',
          secondaryColor: '#2B081B',
          intensity: 0.58,
          scale: 1.25,
          driftSpeed: 0.25,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.42,
      fogColor: '#2B081B',
      weather: 'embers',
    },
    particles: [
      {
        id: 'hellfire-citadel-sparks',
        shape: 'ember',
        motion: 'rise',
        density: 68,
        speed: 2.0,
        size: 3.0,
        color: '#FB7185',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#F43F5E',
      ambientIntensity: 0.85,
      keyColor: '#FFE4E6',
      keyIntensity: 1.25,
      rimColor: '#FB7185',
      rimIntensity: 2.3,
      glowMultiplier: 1.35,
    },
    landmarks: [
      {
        id: 'hellfire-citadel-spires',
        kind: 'volcano_peaks',
        color: '#2B081B',
        accentColor: '#F43F5E',
        scale: 1.2,
        opacity: 0.88,
        parallax: 0.24,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['hellfire-citadel-nebula', 'hellfire-citadel-spires', 'hellfire-citadel-sparks'],
    palette: {
      bgTop: '#0B040E',
      bgBottom: '#881337',
      surface: '#2B081B',
      primary: '#F43F5E',
      accent: '#FB7185',
      danger: '#EF4444',
      text: '#FFF1F2',
    },
    surfaceFinish: 'luminous',
  }),

  // 7-8. Arcade-3D Kit Studio Backdrop Rigs (harvested from apps/web/src/arcade-3d/game/arcade3DKit.ts)
  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'arcade3d-obsidian-chamber',
    name: 'Obsidian Chamber Rig (3D Kit)',
    summary: 'Deep Cosmic Obsidian stage with cyber grid horizon & cyan/violet studio rim shafts',
    tags: ['arcade-3d', 'obsidian', 'studio', 'rig', 'three3d'],
    environment: {
      biomeId: 'city',
      skyTop: '#07090F',
      skyMid: '#0D1322',
      skyBottom: '#11182B',
      horizonRatio: 0.78,
      groundSurface: 'grid',
      groundColor: '#0A1020',
    },
    atmosphere: {
      washes: [
        {
          id: 'kit-obsidian-shafts',
          kind: 'light_rays',
          color: '#2BE4FF',
          secondaryColor: '#9B83FF',
          intensity: 0.42,
          scale: 1.15,
          driftSpeed: 0.14,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.25,
      fogColor: '#07090F',
      weather: 'clear',
    },
    particles: [
      {
        id: 'kit-obsidian-sparkles',
        shape: 'spark',
        motion: 'twinkle',
        density: 32,
        speed: 0.7,
        size: 2.0,
        color: '#2BE4FF',
        parallax: 0.2,
        depthBand: 'mid',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#38BDF8',
      ambientIntensity: 0.9,
      keyColor: '#F8FAFC',
      keyIntensity: 1.35,
      rimColor: '#9B83FF',
      rimIntensity: 1.9,
      glowMultiplier: 1.15,
    },
    landmarks: [
      {
        id: 'kit-obsidian-grid',
        kind: 'grid_floor',
        color: '#2BE4FF',
        accentColor: '#9B83FF',
        scale: 1.0,
        opacity: 0.55,
        parallax: 0.18,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['kit-obsidian-shafts', 'kit-obsidian-grid', 'kit-obsidian-sparkles'],
    palette: {
      bgTop: '#07090F',
      bgBottom: '#11182B',
      surface: '#141D30',
      primary: '#2BE4FF',
      accent: '#9B83FF',
      danger: '#FB7185',
      text: '#EDF3FF',
    },
    surfaceFinish: 'metallic',
  }),

  makeHarvestedWorld({
    schemaVersion: 1,
    id: 'arcade3d-warm-music-studio',
    name: 'Warm Music Studio Rig (Domino 3D)',
    summary: 'Acoustic walnut & amber spotlight hall used behind Domino Spark 3D tables',
    tags: ['domino-spark', 'arcade-3d', 'studio', 'warm', 'walnut', 'rig'],
    environment: {
      biomeId: 'custom',
      skyTop: '#0A0C12',
      skyMid: '#1C1612',
      skyBottom: '#2B1D14',
      horizonRatio: 0.78,
      groundSurface: 'asphalt',
      groundColor: '#1C2436',
    },
    atmosphere: {
      washes: [
        {
          id: 'kit-warm-spots',
          kind: 'light_rays',
          color: '#F59E0B',
          secondaryColor: '#FBBF24',
          intensity: 0.5,
          scale: 1.2,
          driftSpeed: 0.12,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.24,
      fogColor: '#0F131E',
      weather: 'clear',
    },
    particles: [
      {
        id: 'kit-warm-motes',
        shape: 'orb',
        motion: 'drift',
        density: 28,
        speed: 0.55,
        size: 2.3,
        color: '#FDE68A',
        parallax: 0.18,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'dusk',
      ambientColor: '#FBBF24',
      ambientIntensity: 0.96,
      keyColor: '#FEF3C7',
      keyIntensity: 1.4,
      rimColor: '#14B8A6',
      rimIntensity: 1.5,
      glowMultiplier: 1.08,
    },
    landmarks: [
      {
        id: 'kit-warm-stage-floor',
        kind: 'grid_floor',
        color: '#F59E0B',
        accentColor: '#14B8A6',
        scale: 1.0,
        opacity: 0.36,
        parallax: 0.16,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['kit-warm-spots', 'kit-warm-stage-floor', 'kit-warm-motes'],
    palette: {
      bgTop: '#0A0C12',
      bgBottom: '#2B1D14',
      surface: '#1C2436',
      primary: '#F59E0B',
      accent: '#14B8A6',
      danger: '#F43F5E',
      text: '#FFFBEB',
    },
    surfaceFinish: 'matte',
  }),
];

function classifyEnvironmentGroup(
  world: StudioWorldSpec
): StudioWorldRegistryEntry['environmentGroup'] {
  if (world.tags?.includes('rig') || world.id.startsWith('arcade3d-')) return 'studio';
  const b = world.environment.biomeId;
  if (b === 'space') return 'space';
  if (b === 'city') return 'urban';
  if (b === 'ocean') return 'underwater';
  if (b === 'meadow' || b === 'jungle' || b === 'desert') return 'nature';
  return 'fantasy';
}

const SOURCE_GAME_LABELS: Record<string, { gameId: string; gameName: string }> = {
  'orbit-classic-cosmos': { gameId: 'orbit-snap', gameName: 'Orbit Snap' },
  'hellfire-highway': { gameId: 'hellfire-rider', gameName: 'Hellfire Rider' },
  'hellfire-skyscraper': { gameId: 'hellfire-rider', gameName: 'Hellfire Rider' },
  'hellfire-bridge': { gameId: 'hellfire-rider', gameName: 'Hellfire Rider' },
  'hellfire-cemetery': { gameId: 'hellfire-rider', gameName: 'Hellfire Rider' },
  'hellfire-citadel': { gameId: 'hellfire-rider', gameName: 'Hellfire Rider' },
  'arcade3d-obsidian-chamber': { gameId: 'arcade-3d-kit', gameName: 'Arcade 3D Kit' },
  'arcade3d-warm-music-studio': { gameId: 'domino-spark', gameName: 'Domino Spark 3D' },
};

export const STUDIO_WORLD_REGISTRY: readonly StudioWorldRegistryEntry[] = [
  ...STUDIO_WORLD_PRESETS.map(
    (world): StudioWorldRegistryEntry => ({
      id: world.id,
      slug: world.id,
      version: 1,
      name: world.name,
      description: world.summary ?? '',
      sourceGameId: 'gamepad-studio',
      sourceGameName: 'World Studio Preset',
      environmentGroup: classifyEnvironmentGroup(world),
      editability: 'native_editable',
      renderTargets: ['canvas2d', 'three3d'],
      templateKind: 'system',
      tags: world.tags ?? [],
      worldSpec: world,
    })
  ),
  ...HARVESTED_GAME_WORLDS.map((world): StudioWorldRegistryEntry => {
    const src = SOURCE_GAME_LABELS[world.id] ?? {
      gameId: 'gamepad-studio',
      gameName: 'GamePad Game',
    };
    return {
      id: world.id,
      slug: world.id,
      version: 1,
      name: world.name,
      description: world.summary ?? '',
      sourceGameId: src.gameId,
      sourceGameName: src.gameName,
      environmentGroup: classifyEnvironmentGroup(world),
      editability: 'native_editable',
      renderTargets: ['canvas2d', 'three3d'],
      templateKind: 'game_import',
      tags: world.tags ?? [],
      worldSpec: world,
    };
  }),
];

export function getStudioWorldRegistryEntry(
  idOrSlug: string
): StudioWorldRegistryEntry | undefined {
  const clean = (idOrSlug || '').trim().toLowerCase();
  if (!clean) return undefined;
  return STUDIO_WORLD_REGISTRY.find(
    (entry) => entry.id.toLowerCase() === clean || entry.slug.toLowerCase() === clean
  );
}

export function listStudioWorldRegistry(filter?: {
  source?: 'all' | 'system' | 'game_import';
  environmentGroup?: string;
  query?: string;
}): readonly StudioWorldRegistryEntry[] {
  const q = (filter?.query ?? '').trim().toLowerCase();
  return STUDIO_WORLD_REGISTRY.filter((entry) => {
    if (filter?.source && filter.source !== 'all' && entry.templateKind !== filter.source) {
      return false;
    }
    if (
      filter?.environmentGroup &&
      filter.environmentGroup !== 'all' &&
      entry.environmentGroup !== filter.environmentGroup
    ) {
      return false;
    }
    if (q) {
      const hay = `${entry.name} ${entry.description} ${entry.sourceGameName} ${entry.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
