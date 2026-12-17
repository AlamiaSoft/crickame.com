import type {
  GameSpecBiomeAtmosphere,
  GameSpecEnvironment,
  GameSpecThemeStyle,
} from '../creator-studio/gameSpec';
import type {
  StudioBackdropHorizonKind,
  StudioBackdropParticleLayer,
  StudioBackdropParticleMotion,
  StudioBackdropParticleShape,
  StudioBackdropWashKind,
  StudioBackdropWashLayer,
  StudioScenePalette,
  StudioWorldBackdrop,
  StudioWorldBiomeId,
  StudioWorldDepthBand,
  StudioWorldDirectorMode,
  StudioWorldGroundSurface,
  StudioWorldLandmark,
  StudioWorldLandmarkKind,
  StudioWorldLighting,
  StudioWorldSpec,
  StudioWorldAtmosphere,
  StudioWorldSurfaceFinish,
  StudioWorldTimeOfDay,
  StudioWorldWeatherKind,
} from './types';

export const STUDIO_WORLD_BIOME_IDS: readonly { id: StudioWorldBiomeId; label: string }[] = [
  { id: 'ocean', label: 'Deep Ocean' },
  { id: 'meadow', label: 'Meadow & Pond' },
  { id: 'city', label: 'City Highway' },
  { id: 'sky', label: 'Sunlit Sky' },
  { id: 'jungle', label: 'Tropical Jungle' },
  { id: 'space', label: 'Outer Space' },
  { id: 'volcano', label: 'Volcano Crater' },
  { id: 'desert', label: 'Desert Canyon' },
  { id: 'custom', label: 'Custom World' },
] as const;

export const STUDIO_WORLD_LANDMARK_KINDS: readonly {
  id: StudioWorldLandmarkKind;
  label: string;
}[] = [
  { id: 'floating_islands', label: 'Floating Islands' },
  { id: 'waterfalls', label: 'Cascading Waterfalls' },
  { id: 'clouds_bank', label: 'Layered Cloud Bank' },
  { id: 'coral_reef', label: 'Coral Reef' },
  { id: 'city_skyline', label: 'City Skyline' },
  { id: 'mountains', label: 'Mountain Ridges' },
  { id: 'forest', label: 'Forest Canopy' },
  { id: 'volcano_peaks', label: 'Volcanic Peaks' },
  { id: 'pyramids', label: 'Desert Pyramids' },
  { id: 'planet_rings', label: 'Ringed Planet' },
  { id: 'grid_floor', label: 'Neon Horizon Grid' },
] as const;

export const STUDIO_WORLD_TIME_OF_DAY_OPTIONS: readonly {
  id: StudioWorldTimeOfDay;
  label: string;
}[] = [
  { id: 'dawn', label: 'Dawn' },
  { id: 'day', label: 'Daylight' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'dusk', label: 'Twilight Dusk' },
  { id: 'night', label: 'Midnight' },
] as const;

export const STUDIO_WORLD_SURFACE_FINISHES: readonly {
  id: StudioWorldSurfaceFinish;
  label: string;
}[] = [
  { id: 'luminous', label: 'Luminous 3D' },
  { id: 'daylight', label: 'Daylight Soft' },
  { id: 'glossy', label: 'Glossy Crystal' },
  { id: 'matte', label: 'Matte Storybook' },
  { id: 'metallic', label: 'Sleek Metallic' },
] as const;

export const STUDIO_WORLD_GROUND_SURFACES: readonly {
  id: StudioWorldGroundSurface;
  label: string;
}[] = [
  { id: 'none', label: 'Open Void / Sky' },
  { id: 'grass', label: 'Lush Grass' },
  { id: 'sand', label: 'Golden Sand' },
  { id: 'coral', label: 'Reef Seabed' },
  { id: 'asphalt', label: 'Neon Asphalt' },
  { id: 'basalt', label: 'Volcanic Basalt' },
  { id: 'grid', label: 'Cyber Grid Floor' },
] as const;

export const STUDIO_WORLD_WEATHER_KINDS: readonly {
  id: StudioWorldWeatherKind;
  label: string;
}[] = [
  { id: 'clear', label: 'Clear' },
  { id: 'bubbles', label: 'Rising Bubbles' },
  { id: 'rain', label: 'Neon / Sky Rain' },
  { id: 'snow', label: 'Drifting Snow' },
  { id: 'embers', label: 'Glowing Embers' },
  { id: 'mist', label: 'Atmospheric Mist' },
] as const;

const HEX_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const BIOME_SET = new Set<StudioWorldBiomeId>(STUDIO_WORLD_BIOME_IDS.map((b) => b.id));
const LANDMARK_SET = new Set<StudioWorldLandmarkKind>(STUDIO_WORLD_LANDMARK_KINDS.map((l) => l.id));
const TIME_SET = new Set<StudioWorldTimeOfDay>(STUDIO_WORLD_TIME_OF_DAY_OPTIONS.map((t) => t.id));
const FINISH_SET = new Set<StudioWorldSurfaceFinish>(STUDIO_WORLD_SURFACE_FINISHES.map((f) => f.id));
const GROUND_SET = new Set<StudioWorldGroundSurface>(STUDIO_WORLD_GROUND_SURFACES.map((g) => g.id));
const WEATHER_SET = new Set<StudioWorldWeatherKind>(STUDIO_WORLD_WEATHER_KINDS.map((w) => w.id));
const PARTICLE_SHAPE_SET = new Set<StudioBackdropParticleShape>([
  'star',
  'orb',
  'rain',
  'snow',
  'ember',
  'bubble',
  'leaf',
  'spark',
]);
const PARTICLE_MOTION_SET = new Set<StudioBackdropParticleMotion>([
  'twinkle',
  'fall',
  'rise',
  'drift',
  'orbit',
]);
const WASH_KIND_SET = new Set<StudioBackdropWashKind>([
  'nebula',
  'galaxy_swirl',
  'aurora',
  'light_rays',
  'clouds',
  'fog_band',
]);
const DEPTH_SET = new Set<StudioWorldDepthBand>(['far', 'mid', 'near']);

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanHex(v: unknown, fallback: string): string {
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (HEX_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

function cleanId(v: unknown, fallback: string): string {
  if (typeof v === 'string') {
    const s = v
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    if (s) return s;
  }
  return fallback;
}

function cleanDepth(v: unknown, fallback: StudioWorldDepthBand): StudioWorldDepthBand {
  return DEPTH_SET.has(v as StudioWorldDepthBand) ? (v as StudioWorldDepthBand) : fallback;
}

export function reconcileWorldLayerOrder(world: {
  atmosphere: { washes: readonly StudioBackdropWashLayer[] };
  landmarks: readonly StudioWorldLandmark[];
  particles: readonly StudioBackdropParticleLayer[];
  layerOrder?: readonly string[];
}): string[] {
  const validIds = new Set<string>([
    ...world.atmosphere.washes.map((w) => w.id),
    ...world.landmarks.map((l) => l.id),
    ...world.particles.map((p) => p.id),
  ]);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of world.layerOrder ?? []) {
    if (typeof id === 'string' && validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  for (const w of world.atmosphere.washes) {
    if (!seen.has(w.id)) {
      seen.add(w.id);
      out.push(w.id);
    }
  }
  for (const l of world.landmarks) {
    if (!seen.has(l.id)) {
      seen.add(l.id);
      out.push(l.id);
    }
  }
  for (const p of world.particles) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      out.push(p.id);
    }
  }
  return out;
}

export function sanitizeStudioWorldSpec(raw: unknown): StudioWorldSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const rawEnv =
    src.environment && typeof src.environment === 'object'
      ? (src.environment as Record<string, unknown>)
      : {};
  const rawAtmos =
    src.atmosphere && typeof src.atmosphere === 'object'
      ? (src.atmosphere as Record<string, unknown>)
      : {};
  const rawLight =
    src.lighting && typeof src.lighting === 'object'
      ? (src.lighting as Record<string, unknown>)
      : {};
  const rawPalette =
    src.palette && typeof src.palette === 'object'
      ? (src.palette as Record<string, unknown>)
      : {};

  const biomeId = BIOME_SET.has(rawEnv.biomeId as StudioWorldBiomeId)
    ? (rawEnv.biomeId as StudioWorldBiomeId)
    : 'custom';
  const skyTop = cleanHex(rawEnv.skyTop ?? rawPalette.bgTop, '#081022');
  const skyBottom = cleanHex(rawEnv.skyBottom ?? rawPalette.bgBottom, '#091124');
  const skyMid =
    typeof rawEnv.skyMid === 'string' && HEX_RE.test(rawEnv.skyMid.trim())
      ? rawEnv.skyMid.trim().toUpperCase()
      : undefined;

  const palette: StudioScenePalette = {
    bgTop: cleanHex(rawPalette.bgTop, skyTop),
    bgBottom: cleanHex(rawPalette.bgBottom, skyBottom),
    surface: cleanHex(rawPalette.surface, '#1E293B'),
    primary: cleanHex(rawPalette.primary, '#2BE4FF'),
    accent: cleanHex(rawPalette.accent, '#FACC15'),
    danger: cleanHex(rawPalette.danger, '#FB7185'),
    text: cleanHex(rawPalette.text, '#FFFFFF'),
  };

  const washes: StudioBackdropWashLayer[] = [];
  if (Array.isArray(rawAtmos.washes)) {
    for (let i = 0; i < Math.min(4, rawAtmos.washes.length); i++) {
      const item = rawAtmos.washes[i];
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      washes.push({
        id: cleanId(obj.id, `wash-${i + 1}`),
        kind: WASH_KIND_SET.has(obj.kind as StudioBackdropWashKind)
          ? (obj.kind as StudioBackdropWashKind)
          : 'nebula',
        color: cleanHex(obj.color, palette.primary),
        secondaryColor: cleanHex(obj.secondaryColor, palette.accent),
        intensity: Number(clamp(obj.intensity, 0.05, 1, 0.5).toFixed(2)),
        scale: Number(clamp(obj.scale, 0.4, 2.2, 1.1).toFixed(2)),
        driftSpeed: Number(clamp(obj.driftSpeed, 0, 2, 0.3).toFixed(2)),
        depthBand: cleanDepth(obj.depthBand, 'far'),
        visible: obj.visible === false ? false : true,
      });
    }
  }

  const particles: StudioBackdropParticleLayer[] = [];
  if (Array.isArray(src.particles)) {
    for (let i = 0; i < Math.min(4, src.particles.length); i++) {
      const item = src.particles[i];
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      particles.push({
        id: cleanId(obj.id, `particles-${i + 1}`),
        shape: PARTICLE_SHAPE_SET.has(obj.shape as StudioBackdropParticleShape)
          ? (obj.shape as StudioBackdropParticleShape)
          : 'star',
        motion: PARTICLE_MOTION_SET.has(obj.motion as StudioBackdropParticleMotion)
          ? (obj.motion as StudioBackdropParticleMotion)
          : 'twinkle',
        density: Math.round(clamp(obj.density, 5, 140, 36)),
        speed: Number(clamp(obj.speed, 0.1, 4, 1).toFixed(2)),
        size: Number(clamp(obj.size, 0.8, 8, 2).toFixed(2)),
        color: cleanHex(obj.color, '#7CEEFF'),
        parallax: Number(clamp(obj.parallax, 0, 1, 0.22).toFixed(2)),
        depthBand: cleanDepth(obj.depthBand, 'mid'),
        visible: obj.visible === false ? false : true,
      });
    }
  }

  const landmarks: StudioWorldLandmark[] = [];
  if (Array.isArray(src.landmarks)) {
    for (let i = 0; i < Math.min(6, src.landmarks.length); i++) {
      const item = src.landmarks[i];
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const kind = LANDMARK_SET.has(obj.kind as StudioWorldLandmarkKind)
        ? (obj.kind as StudioWorldLandmarkKind)
        : 'mountains';
      landmarks.push({
        id: cleanId(obj.id, `landmark-${i + 1}`),
        kind,
        color: cleanHex(obj.color, palette.surface),
        ...(typeof obj.accentColor === 'string' && HEX_RE.test(obj.accentColor.trim())
          ? { accentColor: obj.accentColor.trim().toUpperCase() }
          : {}),
        scale: Number(clamp(obj.scale, 0.4, 2.2, 1).toFixed(2)),
        opacity: Number(clamp(obj.opacity, 0.1, 1, 0.72).toFixed(2)),
        parallax: Number(clamp(obj.parallax, 0, 1, 0.22).toFixed(2)),
        depthBand: cleanDepth(obj.depthBand, i === 0 ? 'far' : 'mid'),
        visible: obj.visible === false ? false : true,
      });
    }
  }

  const lighting: StudioWorldLighting = {
    timeOfDay: TIME_SET.has(rawLight.timeOfDay as StudioWorldTimeOfDay)
      ? (rawLight.timeOfDay as StudioWorldTimeOfDay)
      : 'night',
    ambientColor: cleanHex(rawLight.ambientColor, '#7CEEFF'),
    ambientIntensity: Number(clamp(rawLight.ambientIntensity, 0.2, 2, 0.9).toFixed(2)),
    keyColor: cleanHex(rawLight.keyColor, '#FFFFFF'),
    keyIntensity: Number(clamp(rawLight.keyIntensity, 0.2, 2.4, 1.35).toFixed(2)),
    rimColor: cleanHex(rawLight.rimColor, palette.primary),
    rimIntensity: Number(clamp(rawLight.rimIntensity, 0, 3, 1.6).toFixed(2)),
    glowMultiplier: Number(clamp(rawLight.glowMultiplier, 0.2, 2, 1).toFixed(2)),
  };

  const atmosphere: StudioWorldAtmosphere = {
    washes,
    fogDensity: Number(clamp(rawAtmos.fogDensity, 0, 1, 0.25).toFixed(2)),
    fogColor: cleanHex(rawAtmos.fogColor, skyBottom),
    weather: WEATHER_SET.has(rawAtmos.weather as StudioWorldWeatherKind)
      ? (rawAtmos.weather as StudioWorldWeatherKind)
      : 'clear',
  };

  const environment = {
    biomeId,
    skyTop,
    ...(skyMid ? { skyMid } : {}),
    skyBottom,
    horizonRatio: Number(clamp(rawEnv.horizonRatio, 0.35, 0.92, 0.78).toFixed(2)),
    groundSurface: GROUND_SET.has(rawEnv.groundSurface as StudioWorldGroundSurface)
      ? (rawEnv.groundSurface as StudioWorldGroundSurface)
      : 'none',
    ...(typeof rawEnv.groundColor === 'string' && HEX_RE.test(rawEnv.groundColor.trim())
      ? { groundColor: rawEnv.groundColor.trim().toUpperCase() }
      : {}),
    ...(rawEnv.waterLevel !== undefined
      ? { waterLevel: Number(clamp(rawEnv.waterLevel, 0.05, 0.6, 0.22).toFixed(2)) }
      : {}),
    ...(typeof rawEnv.waterColor === 'string' && HEX_RE.test(rawEnv.waterColor.trim())
      ? { waterColor: rawEnv.waterColor.trim().toUpperCase() }
      : {}),
  };

  const name =
    typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 48) : 'Custom World';
  const id = cleanId(src.id ?? name, 'custom-world');

  const spec: StudioWorldSpec = {
    schemaVersion: 1,
    id,
    name,
    ...(typeof src.summary === 'string' && src.summary.trim()
      ? { summary: src.summary.trim().slice(0, 140) }
      : {}),
    ...(Array.isArray(src.tags)
      ? {
          tags: src.tags
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .slice(0, 8)
            .map((t) => t.trim().toLowerCase().slice(0, 24)),
        }
      : {}),
    environment,
    atmosphere,
    particles,
    lighting,
    landmarks,
    layerOrder: reconcileWorldLayerOrder({
      atmosphere,
      landmarks,
      particles,
      layerOrder: Array.isArray(src.layerOrder) ? (src.layerOrder as string[]) : undefined,
    }),
    palette,
    surfaceFinish: FINISH_SET.has(src.surfaceFinish as StudioWorldSurfaceFinish)
      ? (src.surfaceFinish as StudioWorldSurfaceFinish)
      : 'luminous',
  };

  if (new TextEncoder().encode(JSON.stringify(spec)).length > 32 * 1024) {
    return undefined;
  }
  return spec;
}

/**
 * Unified 10-World Preset Catalog:
 * Covers all 8 canonical worlds from wizardOntology.ts ('ocean', 'city', 'meadow',
 * 'sky', 'jungle', 'space', 'volcano', 'desert') plus 2 flagship showcase worlds.
 */
export const STUDIO_WORLD_PRESETS: readonly StudioWorldSpec[] = [
  {
    schemaVersion: 1,
    id: 'ocean',
    name: 'Deep Ocean',
    summary: 'Sunlit coral reef caustics, swirling currents & rising turquoise bubbles',
    tags: ['ocean', 'reef', 'underwater', 'bubbles'],
    environment: {
      biomeId: 'ocean',
      skyTop: '#0B5E86',
      skyMid: '#073B5B',
      skyBottom: '#041C32',
      horizonRatio: 0.78,
      groundSurface: 'coral',
      groundColor: '#0A3B52',
      waterLevel: 0.92,
      waterColor: '#0EA5E9',
    },
    atmosphere: {
      washes: [
        {
          id: 'ocean-rays',
          kind: 'light_rays',
          color: '#38BDF8',
          secondaryColor: '#2DD4BF',
          intensity: 0.54,
          scale: 1.25,
          driftSpeed: 0.25,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'abyss-fog',
          kind: 'fog_band',
          color: '#0369A1',
          secondaryColor: '#022C43',
          intensity: 0.45,
          scale: 1.1,
          driftSpeed: 0.2,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.35,
      fogColor: '#042A42',
      weather: 'bubbles',
    },
    particles: [
      {
        id: 'reef-bubbles',
        shape: 'bubble',
        motion: 'rise',
        density: 46,
        speed: 1.25,
        size: 3.4,
        color: '#7CEEFF',
        parallax: 0.25,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'day',
      ambientColor: '#38BDF8',
      ambientIntensity: 0.95,
      keyColor: '#BAE6FD',
      keyIntensity: 1.25,
      rimColor: '#2DD4BF',
      rimIntensity: 1.7,
      glowMultiplier: 1.05,
    },
    landmarks: [
      {
        id: 'coral-silhouettes',
        kind: 'coral_reef',
        color: '#0E4D6D',
        accentColor: '#F472B6',
        scale: 1.1,
        opacity: 0.78,
        parallax: 0.22,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['ocean-rays', 'coral-silhouettes', 'abyss-fog', 'reef-bubbles'],
    palette: {
      bgTop: '#0B5E86',
      bgBottom: '#041C32',
      surface: '#0B3554',
      primary: '#38BDF8',
      accent: '#34D399',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'luminous',
  },
  {
    schemaVersion: 1,
    id: 'city',
    name: 'City Highway',
    summary: 'Midnight neon skyline, wet rooftop rain & synthwave grid horizon',
    tags: ['city', 'cyberpunk', 'neon', 'rooftop', 'rain'],
    environment: {
      biomeId: 'city',
      skyTop: '#0B1026',
      skyMid: '#151238',
      skyBottom: '#1D183B',
      horizonRatio: 0.76,
      groundSurface: 'asphalt',
      groundColor: '#111827',
    },
    atmosphere: {
      washes: [
        {
          id: 'neon-haze',
          kind: 'fog_band',
          color: '#E879F9',
          secondaryColor: '#06B6D4',
          intensity: 0.52,
          scale: 1.1,
          driftSpeed: 0.28,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.3,
      fogColor: '#1D183B',
      weather: 'rain',
    },
    particles: [
      {
        id: 'city-rain',
        shape: 'rain',
        motion: 'fall',
        density: 62,
        speed: 2.5,
        size: 2.2,
        color: '#38BDF8',
        parallax: 0.32,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#6366F1',
      ambientIntensity: 0.85,
      keyColor: '#E0F2FE',
      keyIntensity: 1.2,
      rimColor: '#06B6D4',
      rimIntensity: 2.1,
      glowMultiplier: 1.2,
    },
    landmarks: [
      {
        id: 'metro-skyline',
        kind: 'city_skyline',
        color: '#1E1B4B',
        accentColor: '#38BDF8',
        scale: 1.15,
        opacity: 0.75,
        parallax: 0.26,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'highway-grid',
        kind: 'grid_floor',
        color: '#06B6D4',
        scale: 1,
        opacity: 0.45,
        parallax: 0.2,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['metro-skyline', 'highway-grid', 'neon-haze', 'city-rain'],
    palette: {
      bgTop: '#0B1026',
      bgBottom: '#1D183B',
      surface: '#1E1B4B',
      primary: '#06B6D4',
      accent: '#E879F9',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'glossy',
  },
  {
    schemaVersion: 1,
    id: 'meadow',
    name: 'Meadow & Pond',
    summary: 'Sunlit hedges, rolling hills, reflective pond shimmer & drifting pollen',
    tags: ['meadow', 'pond', 'nature', 'cozy', 'daylight'],
    environment: {
      biomeId: 'meadow',
      skyTop: '#166534',
      skyMid: '#2E7D32',
      skyBottom: '#14532D',
      horizonRatio: 0.74,
      groundSurface: 'grass',
      groundColor: '#15803D',
      waterLevel: 0.16,
      waterColor: '#38BDF8',
    },
    atmosphere: {
      washes: [
        {
          id: 'meadow-sunbeams',
          kind: 'light_rays',
          color: '#FEF08A',
          secondaryColor: '#4ADE80',
          intensity: 0.48,
          scale: 1.2,
          driftSpeed: 0.18,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.14,
      fogColor: '#166534',
      weather: 'clear',
    },
    particles: [
      {
        id: 'meadow-pollen',
        shape: 'orb',
        motion: 'drift',
        density: 34,
        speed: 0.85,
        size: 3,
        color: '#FDE047',
        parallax: 0.24,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'day',
      ambientColor: '#BBF7D0',
      ambientIntensity: 1.05,
      keyColor: '#FEF9C3',
      keyIntensity: 1.45,
      rimColor: '#4ADE80',
      rimIntensity: 1.25,
      glowMultiplier: 0.9,
    },
    landmarks: [
      {
        id: 'meadow-woods',
        kind: 'forest',
        color: '#14532D',
        accentColor: '#4ADE80',
        scale: 1.05,
        opacity: 0.68,
        parallax: 0.24,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['meadow-sunbeams', 'meadow-woods', 'meadow-pollen'],
    palette: {
      bgTop: '#1E5B3A',
      bgBottom: '#0F2E1E',
      surface: '#166534',
      primary: '#4ADE80',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'daylight',
  },
  {
    schemaVersion: 1,
    id: 'sky',
    name: 'Sunlit Sky',
    summary: 'Vibrant azure skyways, billowing cloud banks & floating islands',
    tags: ['sky', 'clouds', 'islands', 'daylight', 'soar'],
    environment: {
      biomeId: 'sky',
      skyTop: '#0284C7',
      skyMid: '#2998E8',
      skyBottom: '#7DD3FC',
      horizonRatio: 0.82,
      groundSurface: 'none',
    },
    atmosphere: {
      washes: [
        {
          id: 'sky-clouds-wash',
          kind: 'clouds',
          color: '#FFFFFF',
          secondaryColor: '#BAE6FD',
          intensity: 0.62,
          scale: 1.25,
          driftSpeed: 0.4,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'sky-sunbeams',
          kind: 'light_rays',
          color: '#FEF08A',
          secondaryColor: '#E0F2FE',
          intensity: 0.42,
          scale: 1.15,
          driftSpeed: 0.2,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.12,
      fogColor: '#7DD3FC',
      weather: 'clear',
    },
    particles: [
      {
        id: 'wind-sparks',
        shape: 'orb',
        motion: 'drift',
        density: 28,
        speed: 1.5,
        size: 2.6,
        color: '#FEF9C3',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'day',
      ambientColor: '#E0F2FE',
      ambientIntensity: 1.15,
      keyColor: '#FFFFFF',
      keyIntensity: 1.55,
      rimColor: '#38BDF8',
      rimIntensity: 1.35,
      glowMultiplier: 0.95,
    },
    landmarks: [
      {
        id: 'sky-cumulus',
        kind: 'clouds_bank',
        color: '#F8FAFC',
        accentColor: '#BAE6FD',
        scale: 1.15,
        opacity: 0.72,
        parallax: 0.2,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'sky-isles',
        kind: 'floating_islands',
        color: '#1E3A8A',
        accentColor: '#4ADE80',
        scale: 1,
        opacity: 0.8,
        parallax: 0.28,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['sky-clouds-wash', 'sky-cumulus', 'sky-isles', 'sky-sunbeams', 'wind-sparks'],
    palette: {
      bgTop: '#0B4B8C',
      bgBottom: '#1672B8',
      surface: '#1E40AF',
      primary: '#38BDF8',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'daylight',
  },
  {
    schemaVersion: 1,
    id: 'jungle',
    name: 'Tropical Jungle',
    summary: 'Emerald canopy silhouettes, temple waterfalls & golden fireflies',
    tags: ['jungle', 'forest', 'waterfall', 'tropical', 'nature'],
    environment: {
      biomeId: 'jungle',
      skyTop: '#0F4C5C',
      skyMid: '#1E88C7',
      skyBottom: '#1B5E20',
      horizonRatio: 0.76,
      groundSurface: 'grass',
      groundColor: '#065F46',
      waterLevel: 0.14,
      waterColor: '#2DD4BF',
    },
    atmosphere: {
      washes: [
        {
          id: 'canopy-rays',
          kind: 'light_rays',
          color: '#FDE047',
          secondaryColor: '#34D399',
          intensity: 0.56,
          scale: 1.2,
          driftSpeed: 0.22,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.22,
      fogColor: '#064E3B',
      weather: 'clear',
    },
    particles: [
      {
        id: 'jungle-leaves',
        shape: 'leaf',
        motion: 'fall',
        density: 24,
        speed: 1.1,
        size: 3.3,
        color: '#4ADE80',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
      {
        id: 'firefly-orbs',
        shape: 'orb',
        motion: 'drift',
        density: 28,
        speed: 0.8,
        size: 2.8,
        color: '#FDE047',
        parallax: 0.22,
        depthBand: 'mid',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'day',
      ambientColor: '#6EE7B7',
      ambientIntensity: 0.98,
      keyColor: '#FEF08A',
      keyIntensity: 1.38,
      rimColor: '#34D399',
      rimIntensity: 1.45,
      glowMultiplier: 1,
    },
    landmarks: [
      {
        id: 'rainforest-canopy',
        kind: 'forest',
        color: '#064E3B',
        accentColor: '#34D399',
        scale: 1.15,
        opacity: 0.72,
        parallax: 0.22,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'temple-falls',
        kind: 'waterfalls',
        color: '#67E8F9',
        accentColor: '#E0F2FE',
        scale: 1,
        opacity: 0.75,
        parallax: 0.28,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: [
      'canopy-rays',
      'rainforest-canopy',
      'temple-falls',
      'firefly-orbs',
      'jungle-leaves',
    ],
    palette: {
      bgTop: '#072A2E',
      bgBottom: '#061A1B',
      surface: '#0F3D3E',
      primary: '#34D399',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'luminous',
  },
  {
    schemaVersion: 1,
    id: 'space',
    name: 'Outer Space',
    summary: 'Deep cosmic nebula clouds, swirling galaxy core, stars & ringed planet',
    tags: ['space', 'galaxy', 'nebula', 'stars', 'orbit', 'cosmos'],
    environment: {
      biomeId: 'space',
      skyTop: '#070B1E',
      skyMid: '#0A122E',
      skyBottom: '#040612',
      horizonRatio: 0.85,
      groundSurface: 'none',
    },
    atmosphere: {
      washes: [
        {
          id: 'cosmic-nebula',
          kind: 'nebula',
          color: '#9333EA',
          secondaryColor: '#2BE4FF',
          intensity: 0.65,
          scale: 1.3,
          driftSpeed: 0.35,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'galaxy-core',
          kind: 'galaxy_swirl',
          color: '#FACC15',
          secondaryColor: '#A855F7',
          intensity: 0.45,
          scale: 1.15,
          driftSpeed: 0.25,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.18,
      fogColor: '#050816',
      weather: 'clear',
    },
    particles: [
      {
        id: 'stars-dense',
        shape: 'star',
        motion: 'twinkle',
        density: 72,
        speed: 1.2,
        size: 2.2,
        color: '#E0F2FE',
        parallax: 0.22,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'galaxy-sparks',
        shape: 'spark',
        motion: 'drift',
        density: 16,
        speed: 1.8,
        size: 2.4,
        color: '#FACC15',
        parallax: 0.35,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#7CEEFF',
      ambientIntensity: 0.9,
      keyColor: '#FFFFFF',
      keyIntensity: 1.35,
      rimColor: '#2BE4FF',
      rimIntensity: 2.2,
      glowMultiplier: 1.15,
    },
    landmarks: [
      {
        id: 'ringed-world',
        kind: 'planet_rings',
        color: '#38BDF8',
        accentColor: '#A855F7',
        scale: 1.05,
        opacity: 0.65,
        parallax: 0.14,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: [
      'cosmic-nebula',
      'galaxy-core',
      'ringed-world',
      'stars-dense',
      'galaxy-sparks',
    ],
    palette: {
      bgTop: '#070B1E',
      bgBottom: '#040612',
      surface: '#172554',
      primary: '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'luminous',
  },
  {
    schemaVersion: 1,
    id: 'volcano',
    name: 'Volcano Crater',
    summary: 'Molten magma horizon haze, obsidian peaks & rising glowing embers',
    tags: ['volcano', 'lava', 'magma', 'fire', 'embers', 'cavern'],
    environment: {
      biomeId: 'volcano',
      skyTop: '#240B1A',
      skyMid: '#3B0F1A',
      skyBottom: '#10050C',
      horizonRatio: 0.76,
      groundSurface: 'basalt',
      groundColor: '#271219',
      waterLevel: 0.12,
      waterColor: '#EA580C',
    },
    atmosphere: {
      washes: [
        {
          id: 'magma-fog',
          kind: 'fog_band',
          color: '#EA580C',
          secondaryColor: '#DC2626',
          intensity: 0.62,
          scale: 1.2,
          driftSpeed: 0.3,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.36,
      fogColor: '#450A0A',
      weather: 'embers',
    },
    particles: [
      {
        id: 'magma-embers',
        shape: 'ember',
        motion: 'rise',
        density: 54,
        speed: 1.65,
        size: 2.7,
        color: '#FB923C',
        parallax: 0.28,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'dusk',
      ambientColor: '#FCA5A5',
      ambientIntensity: 0.85,
      keyColor: '#FDBA74',
      keyIntensity: 1.35,
      rimColor: '#FB923C',
      rimIntensity: 2.3,
      glowMultiplier: 1.25,
    },
    landmarks: [
      {
        id: 'caldera-peaks',
        kind: 'volcano_peaks',
        color: '#2A0E1B',
        accentColor: '#F97316',
        scale: 1.1,
        opacity: 0.82,
        parallax: 0.2,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['caldera-peaks', 'magma-fog', 'magma-embers'],
    palette: {
      bgTop: '#240B1A',
      bgBottom: '#10050C',
      surface: '#3B142B',
      primary: '#FB923C',
      accent: '#FDE047',
      danger: '#EF4444',
      text: '#FFFFFF',
    },
    surfaceFinish: 'luminous',
  },
  {
    schemaVersion: 1,
    id: 'desert',
    name: 'Desert Canyon',
    summary: 'Golden sunset dunes, ancient pyramids, warm canyon haze & oasis glow',
    tags: ['desert', 'pyramids', 'sunset', 'dunes', 'canyon'],
    environment: {
      biomeId: 'desert',
      skyTop: '#7C2D12',
      skyMid: '#D97706',
      skyBottom: '#92400E',
      horizonRatio: 0.77,
      groundSurface: 'sand',
      groundColor: '#B45309',
    },
    atmosphere: {
      washes: [
        {
          id: 'sunset-rays',
          kind: 'light_rays',
          color: '#FDE68A',
          secondaryColor: '#F59E0B',
          intensity: 0.52,
          scale: 1.2,
          driftSpeed: 0.16,
          depthBand: 'far',
          visible: true,
        },
      ],
      fogDensity: 0.2,
      fogColor: '#B45309',
      weather: 'clear',
    },
    particles: [
      {
        id: 'sand-motes',
        shape: 'orb',
        motion: 'drift',
        density: 32,
        speed: 1.4,
        size: 2.3,
        color: '#FDE68A',
        parallax: 0.28,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'sunset',
      ambientColor: '#FDE68A',
      ambientIntensity: 1.05,
      keyColor: '#FEF3C7',
      keyIntensity: 1.5,
      rimColor: '#F59E0B',
      rimIntensity: 1.65,
      glowMultiplier: 1,
    },
    landmarks: [
      {
        id: 'giza-pyramids',
        kind: 'pyramids',
        color: '#78350F',
        accentColor: '#FBBF24',
        scale: 1.05,
        opacity: 0.8,
        parallax: 0.2,
        depthBand: 'far',
        visible: true,
      },
    ],
    layerOrder: ['sunset-rays', 'giza-pyramids', 'sand-motes'],
    palette: {
      bgTop: '#451A03',
      bgBottom: '#1F0C02',
      surface: '#78350F',
      primary: '#FBBF24',
      accent: '#38BDF8',
      danger: '#EF4444',
      text: '#FFFFFF',
    },
    surfaceFinish: 'matte',
  },
  {
    schemaVersion: 1,
    id: 'floating-islands',
    name: 'Floating Sky Islands',
    summary: 'Magical suspended sky islands with cascading waterfalls & golden sunset clouds',
    tags: ['floating', 'islands', 'waterfall', 'fantasy', 'sunset'],
    environment: {
      biomeId: 'sky',
      skyTop: '#1E1B4B',
      skyMid: '#7C2D12',
      skyBottom: '#F59E0B',
      horizonRatio: 0.8,
      groundSurface: 'none',
    },
    atmosphere: {
      washes: [
        {
          id: 'sunset-clouds',
          kind: 'clouds',
          color: '#FDBA74',
          secondaryColor: '#F472B6',
          intensity: 0.58,
          scale: 1.25,
          driftSpeed: 0.3,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'island-sunbeams',
          kind: 'light_rays',
          color: '#FDE047',
          secondaryColor: '#FB923C',
          intensity: 0.45,
          scale: 1.15,
          driftSpeed: 0.18,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.18,
      fogColor: '#9A3412',
      weather: 'clear',
    },
    particles: [
      {
        id: 'magic-motes',
        shape: 'spark',
        motion: 'rise',
        density: 32,
        speed: 1.05,
        size: 2.5,
        color: '#FEF08A',
        parallax: 0.3,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'sunset',
      ambientColor: '#FDBA74',
      ambientIntensity: 1.02,
      keyColor: '#FEF08A',
      keyIntensity: 1.48,
      rimColor: '#F472B6',
      rimIntensity: 1.75,
      glowMultiplier: 1.1,
    },
    landmarks: [
      {
        id: 'sky-islands-chain',
        kind: 'floating_islands',
        color: '#312E81',
        accentColor: '#34D399',
        scale: 1.15,
        opacity: 0.88,
        parallax: 0.22,
        depthBand: 'mid',
        visible: true,
      },
      {
        id: 'sky-waterfalls',
        kind: 'waterfalls',
        color: '#67E8F9',
        accentColor: '#FFFFFF',
        scale: 1,
        opacity: 0.8,
        parallax: 0.24,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: [
      'sunset-clouds',
      'sky-islands-chain',
      'sky-waterfalls',
      'island-sunbeams',
      'magic-motes',
    ],
    palette: {
      bgTop: '#1E1B4B',
      bgBottom: '#431407',
      surface: '#312E81',
      primary: '#38BDF8',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    surfaceFinish: 'luminous',
  },
  {
    schemaVersion: 1,
    id: 'aurora-starlight',
    name: 'Aurora Starlight',
    summary: 'Emerald-cyan northern lights ribboning above frosted mountain ridges',
    tags: ['aurora', 'snow', 'winter', 'arctic', 'northern-lights'],
    environment: {
      biomeId: 'space',
      skyTop: '#061A2B',
      skyMid: '#072238',
      skyBottom: '#040B14',
      horizonRatio: 0.78,
      groundSurface: 'none',
    },
    atmosphere: {
      washes: [
        {
          id: 'northern-lights',
          kind: 'aurora',
          color: '#34D399',
          secondaryColor: '#2BE4FF',
          intensity: 0.72,
          scale: 1.2,
          driftSpeed: 0.45,
          depthBand: 'far',
          visible: true,
        },
        {
          id: 'polar-rays',
          kind: 'light_rays',
          color: '#A7F3D0',
          secondaryColor: '#38BDF8',
          intensity: 0.35,
          scale: 1.1,
          driftSpeed: 0.2,
          depthBand: 'mid',
          visible: true,
        },
      ],
      fogDensity: 0.2,
      fogColor: '#04121E',
      weather: 'snow',
    },
    particles: [
      {
        id: 'aurora-stars',
        shape: 'star',
        motion: 'twinkle',
        density: 54,
        speed: 0.9,
        size: 1.9,
        color: '#BAE6FD',
        parallax: 0.18,
        depthBand: 'far',
        visible: true,
      },
      {
        id: 'arctic-snow',
        shape: 'snow',
        motion: 'fall',
        density: 36,
        speed: 1,
        size: 2.5,
        color: '#E0F2FE',
        parallax: 0.28,
        depthBand: 'near',
        visible: true,
      },
    ],
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#67E8F9',
      ambientIntensity: 0.92,
      keyColor: '#E0F2FE',
      keyIntensity: 1.3,
      rimColor: '#34D399',
      rimIntensity: 2,
      glowMultiplier: 1.1,
    },
    landmarks: [
      {
        id: 'arctic-ridges',
        kind: 'mountains',
        color: '#0F172A',
        accentColor: '#38BDF8',
        scale: 1.05,
        opacity: 0.72,
        parallax: 0.24,
        depthBand: 'mid',
        visible: true,
      },
    ],
    layerOrder: ['aurora-stars', 'northern-lights', 'polar-rays', 'arctic-ridges', 'arctic-snow'],
    palette: {
      bgTop: '#061A2B',
      bgBottom: '#040B14',
      surface: '#112A3E',
      primary: '#34D399',
      accent: '#2BE4FF',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
    surfaceFinish: 'glossy',
  },
] as const;

export function listStudioWorldPresets(filter?: {
  biome?: string;
  query?: string;
}): StudioWorldSpec[] {
  const b = filter?.biome?.trim().toLowerCase() ?? '';
  const q = filter?.query?.trim().toLowerCase() ?? '';
  return STUDIO_WORLD_PRESETS.filter((w) => {
    if (b && b !== 'all' && w.environment.biomeId !== b) return false;
    if (q) {
      const hay = `${w.id} ${w.name} ${w.summary ?? ''} ${(w.tags ?? []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getStudioWorldPresetById(idOrBiome: string): StudioWorldSpec | undefined {
  const clean = (idOrBiome || '').trim().toLowerCase();
  if (!clean) return undefined;
  return (
    STUDIO_WORLD_PRESETS.find((w) => w.id.toLowerCase() === clean) ??
    STUDIO_WORLD_PRESETS.find((w) => w.environment.biomeId.toLowerCase() === clean)
  );
}

const VALID_HORIZON_MAP = new Set<StudioBackdropHorizonKind>([
  'planet_rings',
  'city_skyline',
  'mountains',
  'forest',
  'grid_floor',
]);

export function worldSpecToLegacyBackdrop(world: StudioWorldSpec): StudioWorldBackdrop {
  const hasVisibleGridFloor = world.landmarks.some(
    (l) => l.visible !== false && l.kind === 'grid_floor'
  );
  const preferGridHorizon =
    hasVisibleGridFloor &&
    (world.environment.groundSurface === 'grid' ||
      /grid/i.test(world.name));
  const visibleLandmark = preferGridHorizon
    ? world.landmarks.find((l) => l.visible !== false && l.kind === 'grid_floor')
    : world.landmarks.find(
        (l) => l.visible !== false && VALID_HORIZON_MAP.has(l.kind as StudioBackdropHorizonKind)
      );
  const fallbackHorizon: StudioBackdropHorizonKind | undefined = visibleLandmark
    ? (visibleLandmark.kind as StudioBackdropHorizonKind)
    : world.landmarks.some((l) => l.visible !== false && (l.kind === 'volcano_peaks' || l.kind === 'pyramids' || l.kind === 'floating_islands'))
      ? 'mountains'
      : world.landmarks.some((l) => l.visible !== false && l.kind === 'coral_reef')
        ? 'forest'
        : undefined;

  const horizonColor = visibleLandmark?.color ?? world.landmarks[0]?.color ?? world.palette.surface;

  return {
    themeLabel: world.name,
    particles: world.particles.filter((p) => p.visible !== false),
    washes: world.atmosphere.washes.filter((w) => w.visible !== false),
    ...(fallbackHorizon && fallbackHorizon !== 'none'
      ? {
          horizon: {
            kind: fallbackHorizon,
            color: horizonColor,
            opacity: visibleLandmark?.opacity ?? 0.55,
            parallax: visibleLandmark?.parallax ?? 0.22,
          },
        }
      : {}),
  };
}

export function worldBackdropToWorldSpec(
  backdrop: StudioWorldBackdrop,
  customPalette?: Partial<StudioScenePalette>,
  id = 'custom-world',
  name?: string
): StudioWorldSpec {
  const palette: StudioScenePalette = {
    bgTop: customPalette?.bgTop ?? '#081022',
    bgBottom: customPalette?.bgBottom ?? '#091124',
    surface: customPalette?.surface ?? '#1E293B',
    primary: customPalette?.primary ?? '#2BE4FF',
    accent: customPalette?.accent ?? '#FACC15',
    danger: customPalette?.danger ?? '#FB7185',
    text: customPalette?.text ?? '#FFFFFF',
  };
  const landmarks: StudioWorldLandmark[] =
    backdrop.horizon && backdrop.horizon.kind !== 'none'
      ? [
          {
            id: `horizon-${backdrop.horizon.kind}`,
            kind: backdrop.horizon.kind,
            color: backdrop.horizon.color,
            scale: 1,
            opacity: backdrop.horizon.opacity,
            parallax: backdrop.horizon.parallax,
            depthBand: 'far',
            visible: true,
          },
        ]
      : [];
  const washes = backdrop.washes.map((w) => ({ ...w, visible: w.visible ?? true }));
  const particles = backdrop.particles.map((p) => ({ ...p, visible: p.visible ?? true }));

  return sanitizeStudioWorldSpec({
    schemaVersion: 1,
    id,
    name: name || backdrop.themeLabel || 'Custom World',
    environment: {
      biomeId: 'custom',
      skyTop: palette.bgTop,
      skyBottom: palette.bgBottom,
      horizonRatio: 0.78,
      groundSurface: 'none',
    },
    atmosphere: {
      washes,
      fogDensity: washes.some((w) => w.kind === 'fog_band') ? 0.35 : 0.16,
      fogColor: palette.bgBottom,
      weather: particles.some((p) => p.shape === 'rain')
        ? 'rain'
        : particles.some((p) => p.shape === 'snow')
          ? 'snow'
          : particles.some((p) => p.shape === 'ember')
            ? 'embers'
            : particles.some((p) => p.shape === 'bubble')
              ? 'bubbles'
              : 'clear',
    },
    particles,
    lighting: {
      timeOfDay: 'night',
      ambientColor: '#7CEEFF',
      ambientIntensity: 0.9,
      keyColor: '#FFFFFF',
      keyIntensity: 1.35,
      rimColor: palette.primary,
      rimIntensity: 1.8,
      glowMultiplier: 1,
    },
    landmarks,
    palette,
    surfaceFinish: 'luminous',
  })!;
}

export function resolveEffectiveWorldSpec(params: {
  world?: StudioWorldSpec;
  backdrop?: StudioWorldBackdrop;
  customPalette?: Partial<StudioScenePalette>;
  driverId: string;
}): StudioWorldSpec {
  if (params.world) {
    if (!params.customPalette) return params.world;
    const mergedPalette: StudioScenePalette = {
      ...params.world.palette,
      ...params.customPalette,
    };
    return {
      ...params.world,
      palette: mergedPalette,
      environment: {
        ...params.world.environment,
        skyTop: params.customPalette.bgTop ?? params.world.environment.skyTop,
        skyBottom: params.customPalette.bgBottom ?? params.world.environment.skyBottom,
      },
    };
  }
  if (params.backdrop) {
    return worldBackdropToWorldSpec(params.backdrop, params.customPalette);
  }
  const fallbackPreset =
    params.driverId === 'orbital_slingshot'
      ? STUDIO_WORLD_PRESETS[5]!
      : params.driverId === 'side_scroll'
        ? STUDIO_WORLD_PRESETS[1]!
        : STUDIO_WORLD_PRESETS[5]!;
  return resolveEffectiveWorldSpec({
    world: fallbackPreset,
    customPalette: params.customPalette,
    driverId: params.driverId,
  });
}

export function worldSpecToV1WorldPayload(world: StudioWorldSpec): {
  environment: GameSpecEnvironment;
  bgTop: string;
  bgBottom: string;
  accent: string;
  gridOpacity: number;
  style: GameSpecThemeStyle;
  biomeAtmosphere: GameSpecBiomeAtmosphere;
  worldSpec: StudioWorldSpec;
} {
  const env: GameSpecEnvironment =
    world.environment.biomeId !== 'custom' ? world.environment.biomeId : 'space';
  const style: GameSpecThemeStyle =
    world.lighting.timeOfDay === 'day'
      ? 'daylight'
      : env === 'space'
        ? 'space'
        : world.surfaceFinish === 'matte'
          ? 'pastel'
          : 'neon';
  const biomeAtmosphere: GameSpecBiomeAtmosphere =
    world.atmosphere.weather === 'bubbles'
      ? 'bubbles'
      : world.atmosphere.weather === 'rain'
        ? 'rain'
        : world.atmosphere.weather === 'snow'
          ? 'snow'
          : world.atmosphere.weather === 'embers'
            ? 'embers'
            : world.particles.some((p) => p.shape === 'leaf')
              ? 'petals'
              : world.particles.some((p) => p.shape === 'star')
                ? 'stars'
                : 'default';

  return {
    environment: env,
    bgTop: world.palette.bgTop,
    bgBottom: world.palette.bgBottom,
    accent: world.palette.accent,
    gridOpacity: world.landmarks.some((l) => l.kind === 'grid_floor') ? 0.25 : 0,
    style,
    biomeAtmosphere,
    worldSpec: world,
  };
}

export function v1WorldPayloadToWorldSpec(payload: {
  environment?: GameSpecEnvironment;
  bgTop?: string;
  bgBottom?: string;
  accent?: string;
  style?: GameSpecThemeStyle;
  biomeAtmosphere?: GameSpecBiomeAtmosphere;
  worldSpec?: StudioWorldSpec;
}, name?: string): StudioWorldSpec {
  if (payload.worldSpec) {
    const clean = sanitizeStudioWorldSpec(payload.worldSpec);
    if (clean) return clean;
  }
  const base =
    getStudioWorldPresetById(payload.environment || 'space') ?? STUDIO_WORLD_PRESETS[5]!;
  return sanitizeStudioWorldSpec({
    ...base,
    id: `${base.id}-asset`,
    name: name || base.name,
    environment: {
      ...base.environment,
      skyTop: cleanHex(payload.bgTop, base.environment.skyTop),
      skyBottom: cleanHex(payload.bgBottom, base.environment.skyBottom),
    },
    palette: {
      ...base.palette,
      bgTop: cleanHex(payload.bgTop, base.palette.bgTop),
      bgBottom: cleanHex(payload.bgBottom, base.palette.bgBottom),
      accent: cleanHex(payload.accent, base.palette.accent),
    },
  })!;
}

export function applyDeterministicWorldDirector(params: {
  mode: StudioWorldDirectorMode;
  prompt: string;
  currentWorld?: StudioWorldSpec;
  driverId?: string;
}): {
  mode: StudioWorldDirectorMode;
  worldSpec: StudioWorldSpec;
  summary: string;
  changes: string[];
} {
  const q = params.prompt.toLowerCase();
  const baseFallback =
    params.currentWorld ??
    getStudioWorldPresetById(params.driverId === 'orbital_slingshot' ? 'space' : 'floating-islands') ??
    STUDIO_WORLD_PRESETS[0]!;

  let working: StudioWorldSpec = JSON.parse(JSON.stringify(baseFallback)) as StudioWorldSpec;
  const changes: string[] = [];

  const detectBiomePresetByPrompt = (): StudioWorldSpec | undefined => {
    if (/(floating|island|sky island)/.test(q)) return getStudioWorldPresetById('floating-islands');
    if (/(volcan|lava|magma|crater|inferno)/.test(q)) return getStudioWorldPresetById('volcano');
    if (/(desert|pyramid|dune|canyon|pharaoh)/.test(q)) return getStudioWorldPresetById('desert');
    if (/(ocean|underwater|coral|reef|sea|aquatic)/.test(q)) return getStudioWorldPresetById('ocean');
    if (/(jungle|rainforest|tropical|temple|canopy)/.test(q)) return getStudioWorldPresetById('jungle');
    if (/(meadow|pond|bunny|duck|garden|wildflower)/.test(q)) return getStudioWorldPresetById('meadow');
    if (/(city|cyberpunk|cyber|rooftop|tokyo|metro|street|highway)/.test(q)) return getStudioWorldPresetById('city');
    if (/(space|cosmic|galaxy|universe|planet|starlight)/.test(q)) return getStudioWorldPresetById('space');
    if (/(aurora|northern lights|arctic|tundra)/.test(q)) return getStudioWorldPresetById('aurora-starlight');
    if (/(sky|cloud|soar)/.test(q)) return getStudioWorldPresetById('sky');
    return undefined;
  };

  const pickPresetByPrompt = (): StudioWorldSpec =>
    detectBiomePresetByPrompt() ?? getStudioWorldPresetById('space')!;

  if (params.mode === 'create' || !params.currentWorld) {
    const picked = pickPresetByPrompt();
    working = JSON.parse(JSON.stringify(picked)) as StudioWorldSpec;
    working.name = params.prompt.trim().slice(0, 42) || picked.name;
    working.id = cleanId(working.name, picked.id);
    changes.push(`Created base ${picked.name} world`);
  }

  // Shared landmark/weather/atmosphere edits (for create & modify)
  let washes = [...working.atmosphere.washes];
  let particles = [...working.particles];
  let landmarks = [...working.landmarks];

  const ensureWash = (
    kind: StudioBackdropWashKind,
    id: string,
    color: string,
    secondaryColor: string,
    intensity = 0.55
  ) => {
    const existing = washes.find((w) => w.kind === kind);
    if (existing) {
      existing.intensity = Math.min(0.95, Number((existing.intensity + 0.18).toFixed(2)));
      existing.scale = Math.min(1.8, Number((existing.scale + 0.15).toFixed(2)));
      changes.push(`Boosted ${kind} density/intensity`);
    } else if (washes.length < 4) {
      washes.push({
        id,
        kind,
        color,
        secondaryColor,
        intensity,
        scale: 1.2,
        driftSpeed: 0.35,
        depthBand: 'far',
        visible: true,
      });
      changes.push(`Added ${kind} atmosphere layer`);
    }
  };

  const ensureLandmark = (
    kind: StudioWorldLandmarkKind,
    id: string,
    color: string,
    accentColor?: string
  ) => {
    if (landmarks.some((l) => l.kind === kind)) {
      changes.push(`Kept existing ${kind} landmark`);
      return;
    }
    if (landmarks.length < 6) {
      landmarks.push({
        id,
        kind,
        color,
        ...(accentColor ? { accentColor } : {}),
        scale: 1.05,
        opacity: 0.82,
        parallax: 0.24,
        depthBand: 'mid',
        visible: true,
      });
      changes.push(`Added ${kind.replace('_', ' ')} landmark`);
    }
  };

  const ensureParticles = (
    shape: StudioBackdropParticleShape,
    motion: StudioBackdropParticleMotion,
    color: string,
    density = 46
  ) => {
    const existing = particles.find((p) => p.shape === shape);
    if (existing) {
      existing.density = Math.min(130, existing.density + 28);
      changes.push(`Increased ${shape} particle density`);
    } else if (particles.length < 4) {
      particles.push({
        id: `${shape}-layer-${particles.length + 1}`,
        shape,
        motion,
        density,
        speed: shape === 'rain' ? 2.4 : 1.2,
        size: shape === 'star' ? 2.1 : 2.8,
        color,
        parallax: 0.28,
        depthBand: 'near',
        visible: true,
      });
      changes.push(`Added ${shape} particles`);
    }
  };

  if (params.mode === 'transform') {
    const targetPreset = detectBiomePresetByPrompt();
    const isMoodTransform = /(dark fantasy|gothic|shadow|cursed|nightmare|sunset|golden hour|frozen|ice|winter|frost|arctic|cyberpunk|synthwave)/.test(q);
    if (targetPreset && targetPreset.id !== working.id) {
      working = JSON.parse(JSON.stringify(targetPreset)) as StudioWorldSpec;
      washes = [...working.atmosphere.washes];
      particles = [...working.particles];
      landmarks = [...working.landmarks];
      changes.push(`Transformed biome to ${targetPreset.name}`);
    }

    // Apply mood / lighting / atmosphere transformation if specified or when no biome switch happened
    if (/(dark fantasy|gothic|shadow|cursed|nightmare)/.test(q)) {
      working.environment.skyTop = '#0F0720';
      working.environment.skyMid = '#1E1138';
      working.environment.skyBottom = '#07040F';
      working.palette = {
        ...working.palette,
        bgTop: '#0F0720',
        bgBottom: '#07040F',
        surface: '#2E1065',
        primary: '#C084FC',
        accent: '#FB7185',
        danger: '#EF4444',
      };
      working.lighting = {
        timeOfDay: 'night',
        ambientColor: '#A855F7',
        ambientIntensity: 0.68,
        keyColor: '#E9D5FF',
        keyIntensity: 0.95,
        rimColor: '#F43F5E',
        rimIntensity: 2.35,
        glowMultiplier: 1.3,
      };
      working.atmosphere.fogColor = '#1E1138';
      working.atmosphere.fogDensity = 0.48;
      working.surfaceFinish = 'luminous';
      changes.push('Transformed world to Dark Fantasy mood, twilight fog & violet-crimson lighting');
    } else if (/(sunset|golden hour|amber|warm)/.test(q)) {
      working.environment.skyTop = '#1E1B4B';
      working.environment.skyMid = '#9A3412';
      working.environment.skyBottom = '#F59E0B';
      working.palette = {
        ...working.palette,
        bgTop: '#1E1B4B',
        bgBottom: '#431407',
        primary: '#FB923C',
        accent: '#FDE047',
      };
      working.lighting = {
        timeOfDay: 'sunset',
        ambientColor: '#FDBA74',
        ambientIntensity: 1.05,
        keyColor: '#FEF08A',
        keyIntensity: 1.5,
        rimColor: '#F472B6',
        rimIntensity: 1.75,
        glowMultiplier: 1.1,
      };
      changes.push('Transformed lighting & sky to golden sunset');
    } else if (/(frozen|ice|winter|frost|arctic)/.test(q)) {
      working.environment.skyTop = '#082F49';
      working.environment.skyMid = '#0E7490';
      working.environment.skyBottom = '#164E63';
      working.palette = {
        ...working.palette,
        bgTop: '#082F49',
        bgBottom: '#061A2B',
        primary: '#67E8F9',
        accent: '#BAE6FD',
      };
      working.atmosphere.weather = 'snow';
      ensureParticles('snow', 'fall', '#E0F2FE', 54);
      working.lighting = {
        timeOfDay: 'dawn',
        ambientColor: '#BAE6FD',
        ambientIntensity: 1.1,
        keyColor: '#FFFFFF',
        keyIntensity: 1.45,
        rimColor: '#67E8F9',
        rimIntensity: 1.65,
        glowMultiplier: 1.05,
      };
      working.surfaceFinish = 'glossy';
      changes.push('Transformed atmosphere into icy winter with snowfall & crystal finish');
    } else if (!targetPreset || isMoodTransform) {
      // Cyberpunk / neon transform fallback when transforming mood without another biome target
      working.environment.skyTop = '#0B1026';
      working.environment.skyMid = '#1B1145';
      working.environment.skyBottom = '#070918';
      working.palette = {
        ...working.palette,
        bgTop: '#0B1026',
        bgBottom: '#070918',
        primary: '#2BE4FF',
        accent: '#E879F9',
      };
      working.lighting = {
        timeOfDay: 'night',
        ambientColor: '#38BDF8',
        ambientIntensity: 0.88,
        keyColor: '#E0F2FE',
        keyIntensity: 1.25,
        rimColor: '#E879F9',
        rimIntensity: 2.2,
        glowMultiplier: 1.25,
      };
      changes.push('Transformed mood to luminous cyber-neon night');
    }
  } else {
    if (/(grid floor|glowing grid|synthwave grid|cyber grid)/.test(q)) {
      working.environment.groundSurface = 'grid';
      ensureLandmark('grid_floor', 'grid-added', working.palette.primary, working.palette.accent);
    }
    if (/(waterfall|falls)/.test(q)) {
      ensureLandmark('waterfalls', 'waterfall-added', '#67E8F9', '#FFFFFF');
    }
    if (/(floating island|islands)/.test(q)) {
      ensureLandmark('floating_islands', 'islands-added', working.palette.surface, '#34D399');
    }
    if (/(coral|reef)/.test(q)) {
      ensureLandmark('coral_reef', 'coral-added', '#0E4D6D', '#F472B6');
    }
    if (/(pyramid)/.test(q)) {
      ensureLandmark('pyramids', 'pyramids-added', '#78350F', '#FBBF24');
    }
    if (/(city|skyline|buildings)/.test(q) && params.mode === 'modify') {
      ensureLandmark('city_skyline', 'skyline-added', '#1E1B4B', '#38BDF8');
    }
    if (/(mountain|ridge|peak)/.test(q)) {
      ensureLandmark('mountains', 'mountains-added', working.palette.surface, working.palette.primary);
    }
    if (/(cloud)/.test(q)) {
      ensureWash('clouds', 'clouds-boost', '#F8FAFC', '#BAE6FD', 0.65);
      if (/(bank|cumulus|fluffy)/.test(q)) {
        ensureLandmark('clouds_bank', 'clouds-bank-added', '#F8FAFC', '#BAE6FD');
      }
    }
    if (/(sunset|golden)/.test(q)) {
      working.lighting.timeOfDay = 'sunset';
      working.environment.skyMid = '#9A3412';
      working.environment.skyBottom = '#F59E0B';
      working.lighting.keyColor = '#FEF08A';
      changes.push('Adjusted sky & lighting to Sunset');
    }
    if (/(rain)/.test(q)) {
      working.atmosphere.weather = 'rain';
      ensureParticles('rain', 'fall', '#38BDF8', 58);
    }
    if (/(snow)/.test(q)) {
      working.atmosphere.weather = 'snow';
      ensureParticles('snow', 'fall', '#E0F2FE', 50);
    }
    if (/(ember|fire|lava)/.test(q)) {
      working.atmosphere.weather = 'embers';
      ensureParticles('ember', 'rise', '#FB923C', 48);
    }
    if (/(bubble)/.test(q)) {
      working.atmosphere.weather = 'bubbles';
      ensureParticles('bubble', 'rise', '#7CEEFF', 44);
    }
    if (/(star|starry)/.test(q)) {
      ensureParticles('star', 'twinkle', '#E0F2FE', 64);
    }
    if (/(aurora)/.test(q)) {
      ensureWash('aurora', 'aurora-added', '#34D399', '#2BE4FF', 0.68);
    }
    if (/(nebula)/.test(q)) {
      ensureWash('nebula', 'nebula-added', '#9333EA', '#2BE4FF', 0.62);
    }
    if (/(fog|mist)/.test(q)) {
      working.atmosphere.fogDensity = Math.min(0.85, Number((working.atmosphere.fogDensity + 0.2).toFixed(2)));
      ensureWash('fog_band', 'fog-added', working.atmosphere.fogColor, working.palette.primary, 0.5);
    }
  }

  working.atmosphere = { ...working.atmosphere, washes };
  working.particles = particles;
  working.landmarks = landmarks;
  working.layerOrder = reconcileWorldLayerOrder(working);

  const sanitized = sanitizeStudioWorldSpec(working) ?? baseFallback;
  const summary =
    changes.length > 0
      ? changes.join(' · ')
      : `${params.mode === 'create' ? 'Created' : params.mode === 'transform' ? 'Transformed' : 'Updated'} ${sanitized.name}.`;

  return {
    mode: params.mode,
    worldSpec: sanitized,
    summary: summary.slice(0, 140),
    changes: changes.length > 0 ? changes : ['Refined world configuration'],
  };
}
