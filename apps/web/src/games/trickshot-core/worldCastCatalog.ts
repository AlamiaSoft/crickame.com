export type TrickshotWorldId =
  | 'kitchen'
  | 'galaxy'
  | 'sky'
  | 'jungle'
  | 'sea'
  | 'vault';

export type TrickshotCastId =
  | 'cat_mice'
  | 'astro_ufo'
  | 'falcon_blimp'
  | 'frog_bugs'
  | 'octo_crabs'
  | 'tactical';

export interface WorldDefinition {
  id: TrickshotWorldId;
  name: string;
  tagline: string;
  defaultCastId: TrickshotCastId;
  bgTop: string;
  bgBot: string;
  arenaFill: string;
  border: string;
  wall: string;
  mirror: string;
  moving: string;
  accent: string;
  /** Swatch gradient for UI preview cards */
  swatchFrom: string;
  swatchTo: string;
}

export interface CastDefinition {
  id: TrickshotCastId;
  name: string;
  heroName: string;
  targetName: string;
  projectileName: string;
  killCallout: string;
  accentHex: string;
}

export const TRICKSHOT_WORLDS: WorldDefinition[] = [
  {
    id: 'kitchen',
    name: 'Cozy Kitchen',
    tagline: 'Sunlit floorboards & wooden counters',
    defaultCastId: 'cat_mice',
    bgTop: '#261812',
    bgBot: '#3A2319',
    arenaFill: '#2E2119',
    border: '#F59E0B',
    wall: '#B45309',
    mirror: '#38BDF8',
    moving: '#FB923C',
    accent: '#FBBF24',
    swatchFrom: '#78350F',
    swatchTo: '#D97706',
  },
  {
    id: 'galaxy',
    name: 'Deep Galaxy',
    tagline: 'Starfields, nebulae & asteroid barriers',
    defaultCastId: 'astro_ufo',
    bgTop: '#060718',
    bgBot: '#130B2E',
    arenaFill: '#0B0C22',
    border: '#A855F7',
    wall: '#64748B',
    mirror: '#22D3EE',
    moving: '#EC4899',
    accent: '#C084FC',
    swatchFrom: '#1E1B4B',
    swatchTo: '#7E22CE',
  },
  {
    id: 'sky',
    name: 'Sunlit Sky',
    tagline: 'Drifting clouds & brass airship rails',
    defaultCastId: 'falcon_blimp',
    bgTop: '#0C3B6E',
    bgBot: '#1D6FA5',
    arenaFill: '#124D7D',
    border: '#FCD34D',
    wall: '#D97706',
    mirror: '#E0F2FE',
    moving: '#FB7185',
    accent: '#FDE047',
    swatchFrom: '#0369A1',
    swatchTo: '#38BDF8',
  },
  {
    id: 'jungle',
    name: 'Emerald Jungle',
    tagline: 'Canopy shafts, bamboo & temple stone',
    defaultCastId: 'frog_bugs',
    bgTop: '#071F15',
    bgBot: '#0F3322',
    arenaFill: '#0B271A',
    border: '#34D399',
    wall: '#65A30D',
    mirror: '#67E8F9',
    moving: '#FBBF24',
    accent: '#4ADE80',
    swatchFrom: '#064E3B',
    swatchTo: '#16A34A',
  },
  {
    id: 'sea',
    name: 'Coral Sea',
    tagline: 'Underwater light rays & rising bubbles',
    defaultCastId: 'octo_crabs',
    bgTop: '#042030',
    bgBot: '#063B52',
    arenaFill: '#062C3E',
    border: '#2DD4BF',
    wall: '#F472B6',
    mirror: '#7DD3FC',
    moving: '#FACC15',
    accent: '#22D3EE',
    swatchFrom: '#0E7490',
    swatchTo: '#14B8A6',
  },
  {
    id: 'vault',
    name: 'Tactical Vault',
    tagline: 'Precision architectural laser chamber',
    defaultCastId: 'tactical',
    bgTop: '#0B1120',
    bgBot: '#141D32',
    arenaFill: '#0F172A',
    border: '#38BDF8',
    wall: '#64748B',
    mirror: '#22D3EE',
    moving: '#F59E0B',
    accent: '#FB7185',
    swatchFrom: '#0F172A',
    swatchTo: '#334155',
  },
];

export const TRICKSHOT_CASTS: CastDefinition[] = [
  {
    id: 'cat_mice',
    name: 'Cat & Mice',
    heroName: 'Alley Cat',
    targetName: 'Mice',
    projectileName: 'Yarn Ball',
    killCallout: 'BOOPED!',
    accentHex: '#FB923C',
  },
  {
    id: 'astro_ufo',
    name: 'Star Pilot & UFOs',
    heroName: 'Star Pilot',
    targetName: 'UFO Drones',
    projectileName: 'Comet Bolt',
    killCallout: 'ZAPPED!',
    accentHex: '#C084FC',
  },
  {
    id: 'falcon_blimp',
    name: 'Falcon & Blimps',
    heroName: 'Golden Falcon',
    targetName: 'Sky Blimps',
    projectileName: 'Wind Quill',
    killCallout: 'POPPED!',
    accentHex: '#FACC15',
  },
  {
    id: 'frog_bugs',
    name: 'Frog & Fireflies',
    heroName: 'Tree Frog',
    targetName: 'Fireflies',
    projectileName: 'Dewdrop',
    killCallout: 'SNAPPED!',
    accentHex: '#4ADE80',
  },
  {
    id: 'octo_crabs',
    name: 'Octopus & Crabs',
    heroName: 'Reef Octopus',
    targetName: 'Crabs',
    projectileName: 'Sea Pearl',
    killCallout: 'SPLASHED!',
    accentHex: '#2DD4BF',
  },
  {
    id: 'tactical',
    name: 'Tactical Sniper',
    heroName: 'Sniper Rig',
    targetName: 'Bullseyes',
    projectileName: 'Laser Pulse',
    killCallout: 'SHATTERED!',
    accentHex: '#38BDF8',
  },
];

export function getWorldDef(id: TrickshotWorldId): WorldDefinition {
  return TRICKSHOT_WORLDS.find((w) => w.id === id) ?? TRICKSHOT_WORLDS[0];
}

export function getCastDef(id: TrickshotCastId): CastDefinition {
  return TRICKSHOT_CASTS.find((c) => c.id === id) ?? TRICKSHOT_CASTS[0];
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return `rgba(15, 23, 42, ${alpha})`;
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface WorldCastPrefs {
  worldId: TrickshotWorldId;
  castId: TrickshotCastId;
}

const PREFS_KEY = 'trickshot_world_cast_prefs_v1';

export function loadWorldCastPrefs(): WorldCastPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<WorldCastPrefs>;
      const validWorld = TRICKSHOT_WORLDS.some((w) => w.id === p.worldId)
        ? (p.worldId as TrickshotWorldId)
        : 'kitchen';
      const validCast = TRICKSHOT_CASTS.some((c) => c.id === p.castId)
        ? (p.castId as TrickshotCastId)
        : 'cat_mice';
      return { worldId: validWorld, castId: validCast };
    }
  } catch {
    // ignore storage errors
  }
  return { worldId: 'kitchen', castId: 'cat_mice' };
}

export function saveWorldCastPrefs(prefs: WorldCastPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
