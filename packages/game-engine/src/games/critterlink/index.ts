/**
 * Critterlink — Standalone Cozy Woodland Connection Puzzle Engine
 *
 * Reuses the battle-tested, zero-runtime-solver OrbitLink circuit core
 * (`ORBITLINK_CIRCUITS`, `computeOrbitlinkFlux`, `getOrbitlinkBakedHint`,
 * `getOrbitlinkBakedDistance`, `computeOrbitlinkScore`) while establishing
 * its own standalone emotional identity:
 * - Warm stylized 3D miniature woodland worlds (4 biomes across 40 islands)
 * - Living stranded critters that react emotionally (`stranded → hopeful → excited → celebrating`)
 * - Rescue Sanctuary collection tracking
 */

import {
  ORBITLINK_CIRCUITS,
  ORBITLINK_DIRS,
  computeOrbitlinkFlux,
  computeOrbitlinkScore,
  getDailyOrbitlinkCircuitIndex,
  getOrbitlinkBakedDistance,
  getOrbitlinkBakedHint,
  getOrbitlinkConnectors,
  hasOrbitlinkConnector,
  type OrbitlinkCircuitSpec,
  type OrbitlinkFluxState,
  type OrbitlinkRotationStep,
  type OrbitlinkTile,
} from '../orbitlink';

export {
  ORBITLINK_CIRCUITS as CRITTERLINK_ISLANDS,
  ORBITLINK_DIRS as CRITTERLINK_DIRS,
  computeOrbitlinkFlux as computeCritterlinkPaths,
  computeOrbitlinkScore as computeCritterlinkScore,
  getDailyOrbitlinkCircuitIndex as getDailyCritterlinkIslandIndex,
  getOrbitlinkBakedDistance as getCritterlinkBakedDistance,
  getOrbitlinkBakedHint as getCritterlinkBakedHint,
  getOrbitlinkConnectors as getCritterlinkConnectors,
  hasOrbitlinkConnector as hasCritterlinkConnector,
  type OrbitlinkCircuitSpec as CritterlinkIslandSpec,
  type OrbitlinkFluxState as CritterlinkPathState,
  type OrbitlinkRotationStep as CritterlinkStep,
  type OrbitlinkTile as CritterlinkTile,
};

export type CritterMood = 'stranded' | 'hopeful' | 'excited' | 'celebrating';

export interface CritterProfile {
  id: string;
  name: string;
  species: string;
  sheetUrl: string;
  accentHex: string;
  bgTintHex: string;
  trait: string;
  homeWorldId: string;
}

export interface CritterlinkWorldBiome {
  id: string;
  name: string;
  rangeLabel: string;
  skyTop: string;
  skyBottom: string;
  overlayTint: string;
  islandTop: string;
  islandConnectedTop: string;
  islandSide: string;
  pathDry: string;
  pathLit: string;
  pathGlow: string;
  pollenColor: string;
}

export const CRITTERLINK_CRITTERS: readonly CritterProfile[] = [
  {
    id: 'pip-fox',
    name: 'Pip',
    species: 'Woodland Fox',
    sheetUrl: '/assets/critterlink/critter-fox-expressions.jpg',
    accentHex: '#FF7E67',
    bgTintHex: '#FFE5DE',
    trait: 'Loves warm scarves & sunlit bridges',
    homeWorldId: 'sunlit-meadow',
  },
  {
    id: 'bramble-owl',
    name: 'Bramble',
    species: 'Baby Owl',
    sheetUrl: '/assets/critterlink/critter-owl-expressions.jpg',
    accentHex: '#B79CED',
    bgTintHex: '#EDE6FF',
    trait: 'Peeks shyly until lantern paths glow',
    homeWorldId: 'mushroom-hollow',
  },
  {
    id: 'clover-bunny',
    name: 'Clover',
    species: 'Meadow Bunny',
    sheetUrl: '/assets/critterlink/critter-bunny-expressions.jpg',
    accentHex: '#FFD166',
    bgTintHex: '#FFF3CC',
    trait: 'Wears a lucky golden daisy behind one ear',
    homeWorldId: 'blossom-canopy',
  },
  {
    id: 'maple-fox',
    name: 'Maple',
    species: 'Amber Fox',
    sheetUrl: '/assets/critterlink/critter-fox-expressions.jpg',
    accentHex: '#F59E0B',
    bgTintHex: '#FDECC8',
    trait: 'Follows glowing firefly stepping stones',
    homeWorldId: 'golden-lantern-grove',
  },
  {
    id: 'sage-owl',
    name: 'Mossy',
    species: 'Canopy Owlet',
    sheetUrl: '/assets/critterlink/critter-owl-expressions.jpg',
    accentHex: '#52B788',
    bgTintHex: '#D8F3E5',
    trait: 'Sings soft chimes when friends reunite',
    homeWorldId: 'sunlit-meadow',
  },
  {
    id: 'buttercup-bunny',
    name: 'Buttercup',
    species: 'Cloud Bunny',
    sheetUrl: '/assets/critterlink/critter-bunny-expressions.jpg',
    accentHex: '#F48FB1',
    bgTintHex: '#FFE4EE',
    trait: 'Hops three times on every perfect solve',
    homeWorldId: 'blossom-canopy',
  },
];

export const CRITTERLINK_WORLDS: readonly CritterlinkWorldBiome[] = [
  {
    id: 'sunlit-meadow',
    name: 'Sunlit Meadow',
    rangeLabel: 'Islands 1–10',
    skyTop: '#FFF7E8',
    skyBottom: '#DCF2E3',
    overlayTint: 'rgba(255, 247, 232, 0.16)',
    islandTop: '#DDEFD9',
    islandConnectedTop: '#F3FBE7',
    islandSide: '#7CB37A',
    pathDry: '#B7A99A',
    pathLit: '#F5B73B',
    pathGlow: '#FFE69A',
    pollenColor: '#FFD166',
  },
  {
    id: 'mushroom-hollow',
    name: 'Mushroom Hollow',
    rangeLabel: 'Islands 11–20',
    skyTop: '#F6EFFF',
    skyBottom: '#E0F2EA',
    overlayTint: 'rgba(214, 198, 255, 0.22)',
    islandTop: '#E2DEF2',
    islandConnectedTop: '#F6F0FF',
    islandSide: '#8C7BB8',
    pathDry: '#A99DB5',
    pathLit: '#A97CF0',
    pathGlow: '#E6D4FF',
    pollenColor: '#E5B8FF',
  },
  {
    id: 'blossom-canopy',
    name: 'Blossom Canopy',
    rangeLabel: 'Islands 21–30',
    skyTop: '#FFF1F3',
    skyBottom: '#E6F5E8',
    overlayTint: 'rgba(255, 209, 219, 0.22)',
    islandTop: '#F5E4E8',
    islandConnectedTop: '#FFF4F6',
    islandSide: '#C98A99',
    pathDry: '#B8A2A6',
    pathLit: '#FF7E67',
    pathGlow: '#FFD0C7',
    pollenColor: '#FFB3C1',
  },
  {
    id: 'golden-lantern-grove',
    name: 'Golden Lantern Grove',
    rangeLabel: 'Islands 31–40',
    skyTop: '#FFF5DA',
    skyBottom: '#F2E5C7',
    overlayTint: 'rgba(255, 214, 112, 0.24)',
    islandTop: '#F2E6CE',
    islandConnectedTop: '#FFF7DF',
    islandSide: '#C29B56',
    pathDry: '#B5A38A',
    pathLit: '#F59E0B',
    pathGlow: '#FFE69C',
    pollenColor: '#FFE066',
  },
];

export function getCritterlinkWorldForIndex(index: number): CritterlinkWorldBiome {
  const idx = Math.floor(Math.max(0, index) / 10) % CRITTERLINK_WORLDS.length;
  return CRITTERLINK_WORLDS[idx]!;
}

/**
 * Deterministically assigns a stranded waiting critter & friend critter to each island
 * so every reunion pairs two distinct adorable characters.
 */
export function getCritterPairForIsland(islandId: number): {
  waiting: CritterProfile;
  friend: CritterProfile;
} {
  const safeId = Math.max(1, Math.floor(islandId));
  const len = CRITTERLINK_CRITTERS.length;
  const wIdx = (safeId - 1) % len;
  const fIdx = (wIdx + 1 + ((safeId - 1) % 2)) % len;
  return {
    waiting: CRITTERLINK_CRITTERS[wIdx]!,
    friend: CRITTERLINK_CRITTERS[fIdx]!,
  };
}

/**
 * Computes live emotional state (`0..3` frame index matching our 4-frame expression sheets).
 */
export function computeCritterMood(
  fluxRatio: number,
  isEnergized: boolean,
  isSolved: boolean,
): CritterMood {
  if (isSolved) return 'celebrating';
  if (fluxRatio >= 0.72) return 'excited';
  if (isEnergized || fluxRatio >= 0.3) return 'hopeful';
  return 'stranded';
}

export function critterMoodToFrameIndex(mood: CritterMood): 0 | 1 | 2 | 3 {
  switch (mood) {
    case 'stranded':
      return 0;
    case 'hopeful':
      return 1;
    case 'excited':
      return 2;
    case 'celebrating':
      return 3;
  }
}

export const CRITTERLINK_ISLAND_NAMES: readonly string[] = [
  'Acorn Crossing',
  'Clover Bend',
  'Dewdrop Bridge',
  'Honeycomb Path',
  'Mossy Hollow',
  'Buttercup Meadow',
  'Pebble Creek',
  'Fernwood Gate',
  'Willow Steps',
  'Robin Perch',
  'Toadstool Ring',
  'Sporelight Trail',
  'Bramble Arch',
  'Berry Patch',
  'Lichen Terrace',
  'Violet Glade',
  'Mooncap Lane',
  'Misty Root',
  'Hollowbridge',
  'Twilight Moss',
  'Petal Drift',
  'Sakura Step',
  'Breeze Canopy',
  'Blossom Arch',
  'Peach Blossom',
  'Nectar Bridge',
  'Sunbeam Bough',
  'Daisy Terrace',
  'Songbird Loft',
  'Rosebud Gate',
  'Lantern Brook',
  'Amber Hollow',
  'Firefly Steps',
  'Honeywood Deck',
  'Marigold Bridge',
  'Sunlit Clearing',
  'Golden Spire',
  'Hearthstone Path',
  'Warmglow Arch',
  'Sanctuary Crown',
];

export function getCritterlinkIslandName(islandId: number): string {
  const idx = Math.max(0, Math.floor(islandId) - 1);
  return CRITTERLINK_ISLAND_NAMES[idx % CRITTERLINK_ISLAND_NAMES.length] ?? `Island ${islandId}`;
}
