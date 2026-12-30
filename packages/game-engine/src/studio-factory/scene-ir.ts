import type {
  StudioBackdropHorizon,
  StudioBackdropHorizonKind,
  StudioBackdropParticleLayer,
  StudioBackdropParticleMotion,
  StudioBackdropParticleShape,
  StudioBackdropWashKind,
  StudioBackdropWashLayer,
  StudioHeroState,
  StudioSceneIR,
  StudioSceneNode,
  StudioScenePalette,
  StudioSimulationSnapshot,
  StudioGridThemeVariant,
  StudioWorldBackdrop,
  StudioWorldSpec,
} from './types';
import { resolveEffectiveWorldSpec, worldSpecToLegacyBackdrop } from './world-spec';

export const HERO_STATE_FRAME_MAP: Record<StudioHeroState, readonly number[]> = {
  idle: [0, 1],
  run: [0, 1],
  jump: [2],
  fall: [3],
  wall_slide: [4, 5],
  dash: [4],
  claw_hang: [4, 5],
  tumble: [6],
  hurt: [6],
  celebrate: [7],
};

export interface StudioWorldBackdropPreset {
  id: string;
  name: string;
  summary: string;
  palette: StudioScenePalette;
  backdrop: StudioWorldBackdrop;
}

export const STUDIO_BACKDROP_PARTICLE_SHAPES: readonly {
  id: StudioBackdropParticleShape;
  label: string;
}[] = [
  { id: 'star', label: 'Twinkling Stars' },
  { id: 'orb', label: 'Glowing Orbs / Pollen' },
  { id: 'rain', label: 'Neon Rain' },
  { id: 'snow', label: 'Drifting Snow' },
  { id: 'ember', label: 'Rising Embers' },
  { id: 'bubble', label: 'Floating Bubbles' },
  { id: 'leaf', label: 'Falling Leaves' },
  { id: 'spark', label: 'Shooting Sparks' },
] as const;

export const STUDIO_BACKDROP_PARTICLE_MOTIONS: readonly {
  id: StudioBackdropParticleMotion;
  label: string;
}[] = [
  { id: 'twinkle', label: 'Twinkle' },
  { id: 'fall', label: 'Fall Down' },
  { id: 'rise', label: 'Rise Up' },
  { id: 'drift', label: 'Sideways Drift' },
  { id: 'orbit', label: 'Gentle Orbit' },
] as const;

export const STUDIO_BACKDROP_WASH_KINDS: readonly {
  id: StudioBackdropWashKind;
  label: string;
}[] = [
  { id: 'nebula', label: 'Cosmic Nebula Clouds' },
  { id: 'galaxy_swirl', label: 'Galaxy Swirl Core' },
  { id: 'aurora', label: 'Aurora Borealis' },
  { id: 'light_rays', label: 'Volumetric Light Rays' },
  { id: 'clouds', label: 'Drifting Sky Clouds' },
  { id: 'fog_band', label: 'Horizon Glow Fog' },
] as const;

export const STUDIO_BACKDROP_HORIZON_KINDS: readonly {
  id: StudioBackdropHorizonKind;
  label: string;
}[] = [
  { id: 'none', label: 'None' },
  { id: 'planet_rings', label: 'Distant Ringed Planet' },
  { id: 'city_skyline', label: 'Cyber City Skyline' },
  { id: 'mountains', label: 'Mountain Ridges' },
  { id: 'forest', label: 'Enchanted Forest' },
  { id: 'grid_floor', label: 'Retro Neon Grid' },
] as const;

const VALID_HEX_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const PARTICLE_SHAPE_SET = new Set<StudioBackdropParticleShape>(
  STUDIO_BACKDROP_PARTICLE_SHAPES.map((s) => s.id)
);
const PARTICLE_MOTION_SET = new Set<StudioBackdropParticleMotion>(
  STUDIO_BACKDROP_PARTICLE_MOTIONS.map((m) => m.id)
);
const WASH_KIND_SET = new Set<StudioBackdropWashKind>(
  STUDIO_BACKDROP_WASH_KINDS.map((w) => w.id)
);
const HORIZON_KIND_SET = new Set<StudioBackdropHorizonKind>(
  STUDIO_BACKDROP_HORIZON_KINDS.map((h) => h.id)
);

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function cleanHexColor(v: unknown, fallback: string): string {
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (VALID_HEX_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

export function sanitizeWorldBackdrop(raw: unknown): StudioWorldBackdrop | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;

  const particles: StudioBackdropParticleLayer[] = [];
  if (Array.isArray(src.particles)) {
    for (let i = 0; i < Math.min(3, src.particles.length); i++) {
      const p = src.particles[i];
      if (!p || typeof p !== 'object') continue;
      const obj = p as Record<string, unknown>;
      const shape = PARTICLE_SHAPE_SET.has(obj.shape as StudioBackdropParticleShape)
        ? (obj.shape as StudioBackdropParticleShape)
        : 'star';
      const motion = PARTICLE_MOTION_SET.has(obj.motion as StudioBackdropParticleMotion)
        ? (obj.motion as StudioBackdropParticleMotion)
        : 'twinkle';
      particles.push({
        id:
          typeof obj.id === 'string' && obj.id.trim()
            ? obj.id.trim().slice(0, 32)
            : `particles-${i + 1}`,
        shape,
        motion,
        density: Math.round(clampNum(obj.density, 5, 140, 36)),
        speed: Number(clampNum(obj.speed, 0.1, 4, 1).toFixed(2)),
        size: Number(clampNum(obj.size, 0.8, 8, 2).toFixed(2)),
        color: cleanHexColor(obj.color, '#7CEEFF'),
        parallax: Number(clampNum(obj.parallax, 0, 1, 0.2).toFixed(2)),
      });
    }
  }

  const washes: StudioBackdropWashLayer[] = [];
  if (Array.isArray(src.washes)) {
    for (let i = 0; i < Math.min(3, src.washes.length); i++) {
      const w = src.washes[i];
      if (!w || typeof w !== 'object') continue;
      const obj = w as Record<string, unknown>;
      const kind = WASH_KIND_SET.has(obj.kind as StudioBackdropWashKind)
        ? (obj.kind as StudioBackdropWashKind)
        : 'nebula';
      washes.push({
        id:
          typeof obj.id === 'string' && obj.id.trim()
            ? obj.id.trim().slice(0, 32)
            : `wash-${i + 1}`,
        kind,
        color: cleanHexColor(obj.color, '#7C3AED'),
        secondaryColor: cleanHexColor(obj.secondaryColor, '#2BE4FF'),
        intensity: Number(clampNum(obj.intensity, 0.05, 1, 0.55).toFixed(2)),
        scale: Number(clampNum(obj.scale, 0.4, 2.2, 1.1).toFixed(2)),
        driftSpeed: Number(clampNum(obj.driftSpeed, 0, 2, 0.35).toFixed(2)),
      });
    }
  }

  let horizon: StudioBackdropHorizon | undefined;
  if (src.horizon && typeof src.horizon === 'object') {
    const h = src.horizon as Record<string, unknown>;
    const kind = HORIZON_KIND_SET.has(h.kind as StudioBackdropHorizonKind)
      ? (h.kind as StudioBackdropHorizonKind)
      : 'none';
    if (kind !== 'none') {
      horizon = {
        kind,
        color: cleanHexColor(h.color, '#1E293B'),
        opacity: Number(clampNum(h.opacity, 0.05, 0.9, 0.42).toFixed(2)),
        parallax: Number(clampNum(h.parallax, 0, 1, 0.2).toFixed(2)),
      };
    }
  }

  if (particles.length === 0 && washes.length === 0 && !horizon && typeof src.themeLabel !== 'string') {
    return undefined;
  }

  return {
    ...(typeof src.themeLabel === 'string' && src.themeLabel.trim()
      ? { themeLabel: src.themeLabel.trim().slice(0, 48) }
      : {}),
    particles,
    washes,
    ...(horizon ? { horizon } : {}),
  };
}

export const STUDIO_WORLD_BACKDROP_PRESETS: readonly StudioWorldBackdropPreset[] = [
  {
    id: 'deep-galaxy',
    name: 'Deep Galaxy & Nebula',
    summary: 'Dense twinkling stars, cosmic violet/cyan nebula & ringed planet',
    palette: {
      bgTop: '#070B1E',
      bgBottom: '#040612',
      surface: '#172554',
      primary: '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    backdrop: {
      themeLabel: 'Deep Galaxy & Nebula',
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
        },
      ],
      washes: [
        {
          id: 'cosmic-nebula',
          kind: 'nebula',
          color: '#9333EA',
          secondaryColor: '#2BE4FF',
          intensity: 0.65,
          scale: 1.3,
          driftSpeed: 0.35,
        },
        {
          id: 'galaxy-core',
          kind: 'galaxy_swirl',
          color: '#FACC15',
          secondaryColor: '#A855F7',
          intensity: 0.45,
          scale: 1.15,
          driftSpeed: 0.25,
        },
      ],
      horizon: {
        kind: 'planet_rings',
        color: '#38BDF8',
        opacity: 0.38,
        parallax: 0.14,
      },
    },
  },
  {
    id: 'aurora-starlight',
    name: 'Aurora Starlight',
    summary: 'Emerald-cyan northern lights with crisp sky stars',
    palette: {
      bgTop: '#061A2B',
      bgBottom: '#040B14',
      surface: '#112A3E',
      primary: '#34D399',
      accent: '#2BE4FF',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
    backdrop: {
      themeLabel: 'Aurora Starlight',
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
        },
      ],
      washes: [
        {
          id: 'northern-lights',
          kind: 'aurora',
          color: '#34D399',
          secondaryColor: '#2BE4FF',
          intensity: 0.7,
          scale: 1.2,
          driftSpeed: 0.45,
        },
        {
          id: 'polar-rays',
          kind: 'light_rays',
          color: '#A7F3D0',
          secondaryColor: '#38BDF8',
          intensity: 0.35,
          scale: 1.1,
          driftSpeed: 0.2,
        },
      ],
      horizon: {
        kind: 'mountains',
        color: '#0F172A',
        opacity: 0.58,
        parallax: 0.24,
      },
    },
  },
  {
    id: 'neon-rain',
    name: 'Neon Rain Rooftop',
    summary: 'Falling neon rain over a futuristic city skyline',
    palette: {
      bgTop: '#0C0A24',
      bgBottom: '#050611',
      surface: '#1E1B4B',
      primary: '#38BDF8',
      accent: '#E879F9',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    backdrop: {
      themeLabel: 'Neon Rain Rooftop',
      particles: [
        {
          id: 'cyber-rain',
          shape: 'rain',
          motion: 'fall',
          density: 64,
          speed: 2.6,
          size: 2.2,
          color: '#38BDF8',
          parallax: 0.3,
        },
      ],
      washes: [
        {
          id: 'neon-fog',
          kind: 'fog_band',
          color: '#E879F9',
          secondaryColor: '#38BDF8',
          intensity: 0.5,
          scale: 1.0,
          driftSpeed: 0.25,
        },
      ],
      horizon: {
        kind: 'city_skyline',
        color: '#1E1B4B',
        opacity: 0.65,
        parallax: 0.28,
      },
    },
  },
  {
    id: 'sunlit-forest',
    name: 'Sunlit Enchanted Forest',
    summary: 'Drifting golden fireflies, leaves, and warm light beams',
    palette: {
      bgTop: '#072227',
      bgBottom: '#041215',
      surface: '#0F383F',
      primary: '#34D399',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    backdrop: {
      themeLabel: 'Sunlit Forest',
      particles: [
        {
          id: 'pollen-orbs',
          shape: 'orb',
          motion: 'drift',
          density: 32,
          speed: 0.85,
          size: 3.0,
          color: '#FDE047',
          parallax: 0.25,
        },
        {
          id: 'canopy-leaves',
          shape: 'leaf',
          motion: 'fall',
          density: 18,
          speed: 1.1,
          size: 3.2,
          color: '#4ADE80',
          parallax: 0.32,
        },
      ],
      washes: [
        {
          id: 'canopy-rays',
          kind: 'light_rays',
          color: '#FDE047',
          secondaryColor: '#34D399',
          intensity: 0.55,
          scale: 1.2,
          driftSpeed: 0.2,
        },
      ],
      horizon: {
        kind: 'forest',
        color: '#064E3B',
        opacity: 0.62,
        parallax: 0.25,
      },
    },
  },
  {
    id: 'volcanic-cavern',
    name: 'Volcanic Ember Cavern',
    summary: 'Rising hot embers, magma horizon haze, and jagged peaks',
    palette: {
      bgTop: '#240B1A',
      bgBottom: '#10050C',
      surface: '#3B142B',
      primary: '#FB923C',
      accent: '#FDE047',
      danger: '#EF4444',
      text: '#FFFFFF',
    },
    backdrop: {
      themeLabel: 'Volcanic Ember Cavern',
      particles: [
        {
          id: 'magma-embers',
          shape: 'ember',
          motion: 'rise',
          density: 52,
          speed: 1.65,
          size: 2.6,
          color: '#FB923C',
          parallax: 0.28,
        },
      ],
      washes: [
        {
          id: 'magma-fog',
          kind: 'fog_band',
          color: '#EA580C',
          secondaryColor: '#DC2626',
          intensity: 0.62,
          scale: 1.2,
          driftSpeed: 0.3,
        },
      ],
      horizon: {
        kind: 'mountains',
        color: '#2A0E1B',
        opacity: 0.7,
        parallax: 0.2,
      },
    },
  },
] as const;

export function getDefaultBackdropForDriver(driverId: string): StudioWorldBackdrop {
  if (driverId === 'orbital_slingshot') {
    return {
      themeLabel: 'Cosmic Orbit',
      particles: [
        {
          id: 'orbit-stars',
          shape: 'star',
          motion: 'twinkle',
          density: 42,
          speed: 1.0,
          size: 1.9,
          color: '#7CEEFF',
          parallax: 0.2,
        },
      ],
      washes: [
        {
          id: 'orbit-nebula',
          kind: 'nebula',
          color: '#1D4ED8',
          secondaryColor: '#7C3AED',
          intensity: 0.42,
          scale: 1.15,
          driftSpeed: 0.25,
        },
      ],
    };
  }
  return {
    themeLabel: 'Luminous Cosmic',
    particles: [
      {
        id: 'cosmic-stars',
        shape: 'star',
        motion: 'twinkle',
        density: 24,
        speed: 0.85,
        size: 1.6,
        color: '#7CEEFF',
        parallax: 0.18,
      },
    ],
    washes: [],
  };
}

export function buildDeterministicWorldFromPrompt(
  prompt: string,
  currentBackdrop?: StudioWorldBackdrop,
  currentPalette?: Partial<StudioScenePalette>
): {
  themeLabel: string;
  palette: Partial<StudioScenePalette>;
  backdrop: StudioWorldBackdrop;
  summary: string;
} {
  const q = prompt.toLowerCase();
  const isIncrementalModifier =
    Boolean(currentBackdrop) &&
    /(more|add|extra|dense|fewer|less|remove|no |darker|brighter|subtle|stronger|faster|slower|shift|make it)/.test(
      q
    );

  // Pick baseline preset or mutate current world incrementally
  let chosen = STUDIO_WORLD_BACKDROP_PRESETS[0]!;
  if (/(rain|cyber|city|rooftop|tokyo|metro)/.test(q)) {
    chosen = STUDIO_WORLD_BACKDROP_PRESETS[2]!;
  } else if (/(forest|jungle|woods|meadow|leaf|leaves|nature|sunlit)/.test(q)) {
    chosen = STUDIO_WORLD_BACKDROP_PRESETS[3]!;
  } else if (/(volcan|lava|magma|ember|fire|inferno|cavern)/.test(q)) {
    chosen = STUDIO_WORLD_BACKDROP_PRESETS[4]!;
  } else if (/(aurora|northern|ice|frost|snow|arctic|winter)/.test(q)) {
    chosen = STUDIO_WORLD_BACKDROP_PRESETS[1]!;
  } else if (/(space|galaxy|nebula|star|cosmos|planet|orbit)/.test(q)) {
    chosen = STUDIO_WORLD_BACKDROP_PRESETS[0]!;
  }

  let nextPalette: Partial<StudioScenePalette> = isIncrementalModifier
    ? { ...(currentPalette ?? {}) }
    : { ...chosen.palette };

  let particles: StudioBackdropParticleLayer[] = isIncrementalModifier
    ? currentBackdrop!.particles.map((p) => ({ ...p }))
    : chosen.backdrop.particles.map((p) => ({ ...p }));

  let washes: StudioBackdropWashLayer[] = isIncrementalModifier
    ? currentBackdrop!.washes.map((w) => ({ ...w }))
    : chosen.backdrop.washes.map((w) => ({ ...w }));

  let horizon: StudioBackdropHorizon | undefined = isIncrementalModifier
    ? currentBackdrop?.horizon
      ? { ...currentBackdrop.horizon }
      : undefined
    : chosen.backdrop.horizon
      ? { ...chosen.backdrop.horizon }
      : undefined;

  // Additive / refinement rules
  if (/(more|dense|lots of|add).*star/.test(q) || q.includes('starry')) {
    const existingStar = particles.find((p) => p.shape === 'star');
    if (existingStar) {
      existingStar.density = Math.min(130, existingStar.density + 35);
      existingStar.size = Math.min(3.5, existingStar.size + 0.4);
    } else if (particles.length < 3) {
      particles.push({
        id: 'stars-added',
        shape: 'star',
        motion: 'twinkle',
        density: 75,
        speed: 1.2,
        size: 2.1,
        color: '#E0F2FE',
        parallax: 0.22,
      });
    }
  } else if (/(fewer|less).*star/.test(q)) {
    const existingStar = particles.find((p) => p.shape === 'star');
    if (existingStar) existingStar.density = Math.max(12, Math.round(existingStar.density * 0.55));
  }

  if (q.includes('shooting star') || q.includes('meteor') || q.includes('spark')) {
    if (!particles.some((p) => p.shape === 'spark') && particles.length < 3) {
      particles.push({
        id: 'shooting-sparks',
        shape: 'spark',
        motion: 'drift',
        density: 18,
        speed: 2.1,
        size: 2.5,
        color: '#FACC15',
        parallax: 0.36,
      });
    }
  }

  if (q.includes('snow')) {
    if (!particles.some((p) => p.shape === 'snow') && particles.length < 3) {
      particles.push({
        id: 'snowfall',
        shape: 'snow',
        motion: 'fall',
        density: 56,
        speed: 1.1,
        size: 2.8,
        color: '#E0F2FE',
        parallax: 0.26,
      });
    }
  }

  if (q.includes('bubble') || q.includes('ocean') || q.includes('underwater')) {
    if (!isIncrementalModifier) {
      nextPalette = {
        bgTop: '#041C32',
        bgBottom: '#020B18',
        surface: '#0B3554',
        primary: '#38BDF8',
        accent: '#34D399',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
      particles = [
        {
          id: 'ocean-bubbles',
          shape: 'bubble',
          motion: 'rise',
          density: 42,
          speed: 1.2,
          size: 3.4,
          color: '#7CEEFF',
          parallax: 0.25,
        },
      ];
      washes = [
        {
          id: 'reef-rays',
          kind: 'light_rays',
          color: '#38BDF8',
          secondaryColor: '#2DD4BF',
          intensity: 0.52,
          scale: 1.2,
          driftSpeed: 0.25,
        },
      ];
      horizon = undefined;
    } else if (!particles.some((p) => p.shape === 'bubble') && particles.length < 3) {
      particles.push({
        id: 'bubbles-added',
        shape: 'bubble',
        motion: 'rise',
        density: 36,
        speed: 1.1,
        size: 3.2,
        color: '#7CEEFF',
        parallax: 0.24,
      });
    }
  }

  if (q.includes('nebula')) {
    const existingNeb = washes.find((w) => w.kind === 'nebula');
    if (existingNeb) {
      existingNeb.intensity = Math.min(0.95, existingNeb.intensity + 0.2);
    } else if (washes.length < 3) {
      washes.push({
        id: 'nebula-added',
        kind: 'nebula',
        color: '#A855F7',
        secondaryColor: '#2BE4FF',
        intensity: 0.65,
        scale: 1.25,
        driftSpeed: 0.35,
      });
    }
  }

  if (q.includes('galaxy light') || q.includes('galaxy ray') || q.includes('light ray')) {
    if (!washes.some((w) => w.kind === 'light_rays') && washes.length < 3) {
      washes.push({
        id: 'galaxy-rays',
        kind: 'light_rays',
        color: '#FACC15',
        secondaryColor: '#A855F7',
        intensity: 0.52,
        scale: 1.2,
        driftSpeed: 0.3,
      });
    }
  }

  if (q.includes('subtle') || q.includes('calmer')) {
    washes = washes.map((w) => ({ ...w, intensity: Math.max(0.18, Number((w.intensity * 0.65).toFixed(2))) }));
  }

  if (q.includes('emerald') || q.includes('green')) {
    nextPalette.primary = '#34D399';
  } else if (q.includes('gold') || q.includes('amber')) {
    nextPalette.accent = '#FACC15';
  } else if (q.includes('violet') || q.includes('purple')) {
    nextPalette.primary = '#C084FC';
  } else if (q.includes('crimson') || q.includes('red')) {
    nextPalette.danger = '#EF4444';
    nextPalette.primary = '#FB7185';
  }

  if (/remove horizon|no horizon|no planet/.test(q)) {
    horizon = undefined;
  } else if (q.includes('planet') || q.includes('rings')) {
    horizon = { kind: 'planet_rings', color: nextPalette.primary || '#38BDF8', opacity: 0.4, parallax: 0.14 };
  } else if (q.includes('grid floor') || q.includes('synthwave')) {
    horizon = { kind: 'grid_floor', color: nextPalette.primary || '#E879F9', opacity: 0.45, parallax: 0.2 };
  }

  const label = prompt.trim().slice(0, 36) || chosen.name;
  const sanitized = sanitizeWorldBackdrop({
    themeLabel: label,
    particles,
    washes,
    horizon,
  }) ?? chosen.backdrop;

  return {
    themeLabel: label,
    palette: nextPalette,
    backdrop: sanitized,
    summary: isIncrementalModifier
      ? `Refined world with ${sanitized.particles.length} particle layer(s) and ${sanitized.washes.length} atmosphere layer(s).`
      : chosen.summary,
  };
}

export interface StudioPaletteFieldMeta {
  key: keyof StudioScenePalette;
  label: string;
  role: string;
}

export interface StudioPalettePreset {
  id: string;
  name: string;
  palette: StudioScenePalette;
}

export const STUDIO_PALETTE_FIELDS: readonly StudioPaletteFieldMeta[] = [
  { key: 'bgTop', label: 'Sky Top', role: 'Upper backdrop gradient' },
  { key: 'bgBottom', label: 'Sky Bottom', role: 'Lower backdrop horizon' },
  { key: 'surface', label: 'Stage Surface', role: 'Bars, tiles & platforms' },
  { key: 'primary', label: 'Primary Glow', role: 'Active beams, nodes & trail' },
  { key: 'accent', label: 'Accent Pop', role: 'Gems, targets & perfect zones' },
  { key: 'danger', label: 'Hazard', role: 'Spikes, novas & alerts' },
  { key: 'text', label: 'HUD Ink', role: 'Scores & labels' },
] as const;

export const STUDIO_PALETTE_PRESETS: readonly StudioPalettePreset[] = [
  {
    id: 'cosmic-sapphire',
    name: 'Cosmic Sapphire',
    palette: {
      bgTop: '#081022',
      bgBottom: '#091124',
      surface: '#1E293B',
      primary: '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
  },
  {
    id: 'emerald-sky',
    name: 'Emerald Sky',
    palette: {
      bgTop: '#0B1B2B',
      bgBottom: '#060D17',
      surface: '#132A40',
      primary: '#34D399',
      accent: '#FBBF24',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
  },
  {
    id: 'starlight-magenta',
    name: 'Starlight Magenta',
    palette: {
      bgTop: '#120826',
      bgBottom: '#070B19',
      surface: '#161133',
      primary: '#E879F9',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
  },
  {
    id: 'amber-circuit',
    name: 'Amber Circuit',
    palette: {
      bgTop: '#0B1328',
      bgBottom: '#060A15',
      surface: '#101A36',
      primary: '#FFB81C',
      accent: '#FDE047',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
  },
  {
    id: 'frost-prism',
    name: 'Frost Prism',
    palette: {
      bgTop: '#071D2E',
      bgBottom: '#050C1A',
      surface: '#0D263D',
      primary: '#67E8F9',
      accent: '#4ADE80',
      danger: '#F472B6',
      text: '#FFFFFF',
    },
  },
  {
    id: 'solar-inferno',
    name: 'Solar Inferno',
    palette: {
      bgTop: '#240B1A',
      bgBottom: '#11060D',
      surface: '#3B142B',
      primary: '#FB923C',
      accent: '#FDE047',
      danger: '#EF4444',
      text: '#FFFFFF',
    },
  },
] as const;

export function getDefaultPaletteForDriver(driverId: string): StudioScenePalette {
  switch (driverId) {
    case 'side_scroll':
      return {
        bgTop: '#081022',
        bgBottom: '#091124',
        surface: '#1E3A8A',
        primary: '#38BDF8',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'grid_puzzle':
      return getGridThemeBasePalette('circuit_amber');
    case 'orbital_slingshot':
      return {
        bgTop: '#070E24',
        bgBottom: '#050814',
        surface: '#122042',
        primary: '#2BE4FF',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'vertical_climb':
    default:
      return {
        bgTop: '#081022',
        bgBottom: '#091124',
        surface: '#1E293B',
        primary: '#2BE4FF',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
  }
}

export function resolveScenePalette(
  base: StudioScenePalette,
  customPalette?: Partial<StudioScenePalette>
): StudioScenePalette {
  if (!customPalette) return base;
  return {
    bgTop: customPalette.bgTop ?? base.bgTop,
    bgBottom: customPalette.bgBottom ?? base.bgBottom,
    surface: customPalette.surface ?? base.surface,
    primary: customPalette.primary ?? base.primary,
    accent: customPalette.accent ?? base.accent,
    danger: customPalette.danger ?? base.danger,
    text: customPalette.text ?? base.text,
  };
}

export function getGridThemeBasePalette(variant: StudioGridThemeVariant): StudioScenePalette {
  switch (variant) {
    case 'star_trail':
      return {
        bgTop: '#120826',
        bgBottom: '#070B19',
        surface: '#161133',
        primary: '#E879F9',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'frost_prism':
      return {
        bgTop: '#071D2E',
        bgBottom: '#050C1A',
        surface: '#0D263D',
        primary: '#67E8F9',
        accent: '#4ADE80',
        danger: '#F472B6',
        text: '#FFFFFF',
      };
    case 'bot_meadow':
      return {
        bgTop: '#082026',
        bgBottom: '#071019',
        surface: '#0E2D33',
        primary: '#34D399',
        accent: '#FBBF24',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'circuit_amber':
    default:
      return {
        bgTop: '#0B1328',
        bgBottom: '#060A15',
        surface: '#101A36',
        primary: '#FFB81C',
        accent: '#FDE047',
        danger: '#F43F5E',
        text: '#FFFFFF',
      };
  }
}

export function getGridBoardGeometry(
  viewportWidth: number,
  viewportHeight: number,
  rows: number,
  cols: number
): {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  cellSize: number;
  pad: number;
} {
  const pad = 18;
  const maxBoardW = Math.max(180, viewportWidth - pad * 2);
  const maxBoardH = Math.max(180, viewportHeight - 104);
  const cellSize = Math.floor(Math.min(maxBoardW / Math.max(1, cols), maxBoardH / Math.max(1, rows)));
  const boardW = cellSize * cols;
  const boardH = cellSize * rows;
  const boardX = Math.round((viewportWidth - boardW) / 2);
  const boardY = Math.round((viewportHeight - boardH) / 2 + 6);
  return { boardX, boardY, boardW, boardH, cellSize, pad };
}

function pickHeroFrame(state: StudioHeroState, elapsedSec: number, fps = 7): number {
  const frames = HERO_STATE_FRAME_MAP[state] ?? [0];
  return frames[Math.floor(elapsedSec * fps) % frames.length] ?? 0;
}

export function buildVerticalClimbSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>,
  customBackdrop?: StudioWorldBackdrop,
  customWorld?: StudioWorldSpec
): StudioSceneIR {
  const effectivePal = customWorld && !customPalette ? customWorld.palette : customPalette;
  const palette = resolveScenePalette(
    {
      bgTop: snapshot.feverActive ? '#170E36' : '#081022',
      bgBottom: '#091124',
      surface: '#1E293B',
      primary: snapshot.feverActive ? '#E879F9' : '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    effectivePal
  );

  const nodes: StudioSceneNode[] = [];
  const summitY = snapshot.viewportHeight - 110 - snapshot.summitTargetBars * 24 - 36;

  nodes.push({
    kind: 'ring',
    id: 'summit-beacon',
    slotId: 'goal',
    x: snapshot.viewportWidth / 2,
    y: summitY,
    radius: 70,
    color: palette.accent,
    lineWidth: 4,
    glow: 0.9,
    tilt3D: Math.PI * 0.42,
    rotationZ: snapshot.elapsedSec * 1.4,
    z: 0,
  });

  nodes.push({
    kind: 'text',
    id: 'summit-label',
    slotId: 'goal',
    x: snapshot.viewportWidth / 2,
    y: summitY + 4,
    text: '★ SUMMIT GOAL ★',
    color: palette.accent,
    fontSize: 11,
    align: 'center',
    z: 0.2,
  });

  for (const bar of snapshot.bars) {
    const color =
      bar.floorIndex === 0
        ? '#334155'
        : bar.landed
          ? '#38BDF8'
          : palette.primary;
    const colorBottom =
      bar.floorIndex === 0
        ? palette.surface
        : bar.landed
          ? '#1D4ED8'
          : snapshot.feverActive
            ? '#A21CAF'
            : '#1E3A8A';

    nodes.push({
      kind: 'box',
      id: `bar-${bar.id}`,
      slotId: 'obstacle',
      x: bar.x,
      y: bar.y,
      width: bar.width,
      height: bar.height,
      color,
      colorBottom,
      radius: Math.min(9, bar.height / 2),
      glow: !bar.landed && bar.floorIndex > 0 ? 0.75 : 0.2,
      highlightTop: true,
      z: 0,
      depth3D: 1.5,
    });

    if (bar.floorIndex > 0 && bar.perfectZoneWidth > 0) {
      nodes.push({
        kind: 'box',
        id: `bar-perf-${bar.id}`,
        slotId: 'perfect_zone',
        x: bar.x + (bar.width - bar.perfectZoneWidth) / 2,
        y: bar.y + 1,
        width: bar.perfectZoneWidth,
        height: 4.5,
        color: palette.accent,
        radius: 2,
        glow: bar.landed ? 0.2 : 0.85,
        z: 0,
        elevation3D: bar.height * 0.42,
        depth3D: 1.56,
      });
    }
  }

  const hero = snapshot.hero;
  if (snapshot.shieldCount > 0) {
    nodes.push({
      kind: 'ring',
      id: 'hero-shield',
      slotId: 'hero',
      x: hero.x,
      y: hero.y,
      radius: hero.width * 0.65,
      color: '#2BE4FF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.95,
    });
  }

  nodes.push({
    kind: 'sprite',
    id: 'hero',
    slotId: 'hero',
    sheetRole: 'hero',
    x: hero.x,
    y: hero.y,
    width: hero.width * 1.32,
    height: hero.height * 1.32,
    frame: pickHeroFrame(hero.state, snapshot.elapsedSec, 7),
    facing: hero.facing,
    rotationDeg: hero.state === 'tumble' ? hero.tumbleAngleDeg : 0,
    fallbackColor: hero.state === 'tumble' ? palette.danger : '#FB923C',
    z: 0.95,
  });

  const resolvedBackdrop =
    customBackdrop ??
    (customWorld ? worldSpecToLegacyBackdrop(customWorld) : getDefaultBackdropForDriver('vertical_climb'));
  const resolvedWorld = resolveEffectiveWorldSpec({
    world: customWorld,
    backdrop: customBackdrop,
    customPalette,
    driverId: 'vertical_climb',
  });

  return {
    camera: {
      x: 0,
      y: snapshot.cameraY,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      showTowerRails: true,
    },
    palette,
    backdrop: resolvedBackdrop,
    world: resolvedWorld,
    nodes,
    hudSubtitle: `Stage ${snapshot.stage} • Floor ${snapshot.barsCleared}/${snapshot.summitTargetBars}`,
  };
}

export function buildSideScrollerSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>,
  customBackdrop?: StudioWorldBackdrop,
  customWorld?: StudioWorldSpec
): StudioSceneIR {
  const effectivePal = customWorld && !customPalette ? customWorld.palette : customPalette;
  const palette = resolveScenePalette(
    {
      bgTop: snapshot.feverActive ? '#170E36' : '#081022',
      bgBottom: '#091124',
      surface: '#1E3A8A',
      primary: '#38BDF8',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    effectivePal
  );

  const nodes: StudioSceneNode[] = [];

  for (const plat of snapshot.platforms ?? []) {
    if (plat.collapsed) continue;
    const color =
      plat.kind === 'ground'
        ? palette.surface
        : plat.kind === 'bouncy'
          ? palette.accent
          : plat.kind === 'moving'
            ? '#A855F7'
            : palette.primary;
    const colorBottom =
      plat.kind === 'ground'
        ? '#0F172A'
        : plat.kind === 'bouncy'
          ? '#EA580C'
          : plat.kind === 'moving'
            ? '#7E22CE'
            : '#0284C7';

    nodes.push({
      kind: 'box',
      id: `plat-${plat.id}`,
      slotId: 'obstacle',
      x: plat.x,
      y: plat.y,
      width: plat.width,
      height: plat.height,
      color,
      colorBottom,
      radius: plat.kind === 'ground' ? 6 : 8,
      glow: plat.kind === 'ground' ? 0.2 : 0.6,
      highlightTop: true,
      z: 0,
      depth3D: 1.8,
    });
  }

  for (const haz of snapshot.hazards ?? []) {
    nodes.push({
      kind: 'polygon',
      id: `haz-${haz.id}`,
      slotId: 'obstacle',
      x: haz.x,
      y: haz.y,
      points: [
        { x: haz.x, y: haz.y + haz.height },
        { x: haz.x + haz.width / 2, y: haz.y },
        { x: haz.x + haz.width, y: haz.y + haz.height },
      ],
      color: palette.danger,
      glow: 0.45,
      shape3D: 'cone',
      z: 0.2,
    });
  }

  const cp = snapshot.checkpoint;
  if (cp) {
    nodes.push({
      kind: 'box',
      id: 'checkpoint-post',
      slotId: 'goal',
      x: cp.x + 8,
      y: cp.y,
      width: 6,
      height: cp.height,
      color: '#CBD5E1',
      z: 0.15,
      depth3D: 0.6,
    });
    nodes.push({
      kind: 'box',
      id: 'checkpoint-flag',
      slotId: 'goal',
      x: cp.x + 14,
      y: cp.y + 4,
      width: 18,
      height: 14,
      color: cp.activated ? '#4ADE80' : palette.accent,
      glow: cp.activated ? 0.9 : 0.3,
      z: 0.2,
      depth3D: 0.4,
    });
  }

  const goal = snapshot.goal;
  if (goal) {
    nodes.push({
      kind: 'ring',
      id: 'goal-portal',
      slotId: 'goal',
      x: goal.x + goal.width / 2,
      y: goal.y + goal.height / 2,
      radius: 26,
      color: snapshot.hasKey ? '#22D3EE' : palette.danger,
      lineWidth: 5,
      glow: 0.9,
      rotationZ: snapshot.elapsedSec * 1.8,
      z: 0.2,
    });
  }

  for (const item of snapshot.collectibles ?? []) {
    if (item.collected) continue;
    const bobY = item.y + Math.sin(snapshot.elapsedSec * 5 + item.id) * 4;
    nodes.push({
      kind: 'circle',
      id: `item-${item.id}`,
      slotId: 'collectible',
      x: item.x,
      y: bobY,
      radius: item.kind === 'key' ? item.radius * 1.25 : item.radius,
      color: item.kind === 'key' ? '#FDE047' : palette.accent,
      glow: 0.75,
      label: item.kind === 'key' ? 'KEY' : undefined,
      labelColor: '#070B16',
      shape3D: 'octahedron',
      spin3D: snapshot.elapsedSec * 3 + item.id,
      z: 0.45,
    });
  }

  for (const en of snapshot.enemies ?? []) {
    if (!en.alive) continue;
    nodes.push({
      kind: 'sprite',
      id: `enemy-${en.id}`,
      slotId: 'enemy',
      sheetRole: 'enemy',
      x: en.x + en.width / 2,
      y: en.y + en.height / 2,
      width: en.width * 1.28,
      height: en.height * 1.28,
      frame: Math.floor(snapshot.elapsedSec * 8 + en.id) % 4,
      facing: en.vx >= 0 ? 1 : -1,
      fallbackColor: palette.danger,
      z: 0.4,
    });
  }

  const hero = snapshot.hero;
  const invulnFlicker =
    (snapshot.invulnMs ?? 0) > 0 && Math.floor((snapshot.invulnMs ?? 0) / 80) % 2 === 0;
  if (snapshot.shieldCount > 0) {
    nodes.push({
      kind: 'ring',
      id: 'hero-shield',
      slotId: 'hero',
      x: hero.x,
      y: hero.y,
      radius: hero.width * 0.65,
      color: '#2BE4FF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.95,
    });
  }

  nodes.push({
    kind: 'sprite',
    id: 'hero',
    slotId: 'hero',
    sheetRole: 'hero',
    x: hero.x,
    y: hero.y,
    width: hero.width * 1.35,
    height: hero.height * 1.35,
    frame: pickHeroFrame(hero.state, snapshot.elapsedSec, 9),
    facing: hero.facing,
    opacity: invulnFlicker ? 0.35 : 1,
    fallbackColor: '#FB923C',
    z: 0.95,
  });

  const resolvedBackdrop =
    customBackdrop ??
    (customWorld ? worldSpecToLegacyBackdrop(customWorld) : getDefaultBackdropForDriver('side_scroll'));
  const resolvedWorld = resolveEffectiveWorldSpec({
    world: customWorld,
    backdrop: customBackdrop,
    customPalette,
    driverId: 'side_scroll',
  });

  return {
    camera: {
      x: snapshot.cameraX ?? 0,
      y: 0,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      showTowerRails: false,
    },
    palette,
    backdrop: resolvedBackdrop,
    world: resolvedWorld,
    nodes,
    hudSubtitle: `Stage ${snapshot.stage} • Lives ${snapshot.lives ?? 3} • Gems ${snapshot.collectiblesCollected ?? 0}/${snapshot.collectiblesTotal ?? 0}`,
  };
}

export function buildGridPuzzleSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>,
  customBackdrop?: StudioWorldBackdrop,
  customWorld?: StudioWorldSpec
): StudioSceneIR | undefined {
  const gp = snapshot.gridPuzzle;
  if (!gp) return undefined;

  const base = getGridThemeBasePalette(gp.themeVariant);
  const effectivePal = customWorld && !customPalette ? customWorld.palette : customPalette;
  const palette = resolveScenePalette(
    {
      ...base,
      bgTop: snapshot.feverActive ? '#1C0E3D' : base.bgTop,
    },
    effectivePal
  );

  const { boardX, boardY, boardW, boardH, cellSize } = getGridBoardGeometry(
    snapshot.viewportWidth,
    snapshot.viewportHeight,
    gp.rows,
    gp.cols
  );

  const nodes: StudioSceneNode[] = [];
  const visitedSet = new Set(gp.path);
  const stuckSet = new Set(gp.stuckCells);
  const headCell = gp.path[gp.path.length - 1] ?? 0;

  nodes.push({
    kind: 'box',
    id: 'board-frame',
    x: boardX - 10,
    y: boardY - 10,
    width: boardW + 20,
    height: boardH + 20,
    color: palette.surface,
    radius: 18,
    glow: 0.5,
    z: -0.25,
    depth3D: 0.25,
  });

  const inset = 3;
  for (let r = 0; r < gp.rows; r++) {
    for (let c = 0; c < gp.cols; c++) {
      const cell = r * gp.cols + c;
      const visited = visitedSet.has(cell);
      const isStuck = stuckSet.has(cell);
      nodes.push({
        kind: 'box',
        id: `cell-${cell}`,
        slotId: 'obstacle',
        x: boardX + c * cellSize + inset,
        y: boardY + r * cellSize + inset,
        width: cellSize - inset * 2,
        height: cellSize - inset * 2,
        color: isStuck
          ? '#4C1D2D'
          : visited
            ? gp.themeVariant === 'star_trail'
              ? '#2E1F63'
              : '#1F345C'
            : gp.themeVariant === 'star_trail'
              ? '#1F1A45'
              : '#172347',
        radius: Math.min(10, (cellSize - inset * 2) * 0.22),
        glow: visited ? 0.55 : 0.15,
        highlightTop: true,
        z: visited ? 0.06 : 0,
        depth3D: visited ? 0.36 : 0.24,
      });
    }
  }

  if (gp.path.length >= 2) {
    const pts = gp.path.map((cell) => ({
      x: boardX + ((cell % gp.cols) + 0.5) * cellSize,
      y: boardY + (Math.floor(cell / gp.cols) + 0.5) * cellSize,
    }));
    nodes.push({
      kind: 'polyline',
      id: 'trace-path',
      slotId: 'trace_path',
      points: pts,
      color: snapshot.feverActive ? '#E879F9' : palette.primary,
      innerColor: '#FFFFFF',
      width: Math.max(6, Math.round(cellSize * 0.24)),
      glow: 0.75,
      z: 0.3,
    });
  }

  gp.walls.forEach(([a, b], idx) => {
    const ar = Math.floor(a / gp.cols);
    const ac = a % gp.cols;
    const br = Math.floor(b / gp.cols);
    const bc = b % gp.cols;
    const horizontalSep = ar === br;
    nodes.push({
      kind: 'box',
      id: `wall-${idx}`,
      slotId: 'walls',
      x: horizontalSep ? boardX + Math.max(ac, bc) * cellSize - 3 : boardX + ac * cellSize + 5,
      y: horizontalSep ? boardY + ar * cellSize + 5 : boardY + Math.max(ar, br) * cellSize - 3,
      width: horizontalSep ? 6 : cellSize - 10,
      height: horizontalSep ? cellSize - 10 : 6,
      color: palette.danger,
      radius: 3,
      glow: 0.8,
      z: 0.36,
      depth3D: 0.45,
    });
  });

  for (let i = 0; i < gp.numbers.length; i++) {
    const num = gp.numbers[i] ?? 0;
    if (num <= 0) continue;
    const r = Math.floor(i / gp.cols);
    const c = i % gp.cols;
    const reached = visitedSet.has(i);
    const isNext = num === gp.nextCheckpoint;
    nodes.push({
      kind: 'circle',
      id: `cp-${num}`,
      slotId: 'checkpoints',
      x: boardX + (c + 0.5) * cellSize,
      y: boardY + (r + 0.5) * cellSize,
      radius: cellSize * (isNext ? 0.33 : 0.29),
      color: reached ? palette.accent : '#2BE4FF',
      glow: isNext || reached ? 0.85 : 0.35,
      label: String(num),
      labelColor: '#070B16',
      shape3D: 'cylinder',
      z: 0.32,
    });
  }

  const hx = boardX + ((headCell % gp.cols) + 0.5) * cellSize;
  const hy = boardY + (Math.floor(headCell / gp.cols) + 0.5) * cellSize;
  if (gp.showHeroToken) {
    nodes.push({
      kind: 'sprite',
      id: 'hero',
      slotId: 'hero',
      sheetRole: 'hero',
      x: hx,
      y: hy - 2,
      width: cellSize * 0.78,
      height: cellSize * 0.78,
      frame: pickHeroFrame(snapshot.hero.state, snapshot.elapsedSec, 7),
      facing: snapshot.hero.facing,
      fallbackColor: '#FB923C',
      z: 0.85,
    });
  } else {
    nodes.push({
      kind: 'ring',
      id: 'path-head-ring',
      slotId: 'hero',
      x: hx,
      y: hy,
      radius: cellSize * 0.24 + Math.sin(snapshot.elapsedSec * 6) * 1.5,
      color: '#FFFFFF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.45,
    });
  }

  const resolvedBackdrop =
    customBackdrop ??
    (customWorld ? worldSpecToLegacyBackdrop(customWorld) : getDefaultBackdropForDriver('grid_puzzle'));
  const resolvedWorld = resolveEffectiveWorldSpec({
    world: customWorld,
    backdrop: customBackdrop,
    customPalette,
    driverId: 'grid_puzzle',
  });

  return {
    camera: {
      x: 0,
      y: 0,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      tilt3D: -0.32,
      showTowerRails: false,
    },
    palette,
    backdrop: resolvedBackdrop,
    world: resolvedWorld,
    nodes,
    hitGrid: {
      boardX,
      boardY,
      boardW,
      boardH,
      rows: gp.rows,
      cols: gp.cols,
      cellSize,
    },
    hudSubtitle: `Stage ${snapshot.stage} • Cells ${gp.path.length}/${gp.rows * gp.cols} • Node ${Math.min(gp.nextCheckpoint, gp.totalCheckpoints)}/${gp.totalCheckpoints}`,
    bannerMessage: gp.stuckMessage,
  };
}
