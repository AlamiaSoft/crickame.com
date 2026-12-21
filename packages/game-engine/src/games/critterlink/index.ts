/**
 * Critterlink v2 — Cozy Multi-Zone Woodland Journey Puzzle Engine
 *
 * ZERO-RUNTIME-SOLVER ARCHITECTURE:
 * - Every zone ships with seed-time verified `solutionRots` so runtime hints
 *   (`getZoneBakedHint`) execute in O(N²) with zero search.
 * - `evaluateCritterlinkZone` runs O(N²) BFS flood-fill from `entry` (requiring
 *   an open connector facing `entry.dir`) to compute live lit tiles, waypoint
 *   rescues, and `exitReached` (requiring connector facing `exit.dir`).
 * - `findZoneWalkPath` runs ONCE upon zone solve to produce the exact ordered
 *   stepping-stone walk path from entry → waypoints → exit.
 * - Supports 1–3 linked Zones across animated Rivers (`ferry`) & Ravines (`bridge`),
 *   enabling Creator Studio, MCP, automated seeding, and unlimited player UGC stories!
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
  type OrbitlinkTileKind,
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
  type OrbitlinkTileKind as CritterlinkTileKind,
};

export type CritterMood = 'stranded' | 'hopeful' | 'excited' | 'celebrating';
export type CritterlinkDir = 0 | 1 | 2 | 3; // 0:N, 1:E, 2:S, 3:W
export type CritterlinkTerrainKind = 'meadow' | 'brook';
export type CritterlinkTransitionKind = 'bridge' | 'ferry';
export type CritterlinkWaypointKind = 'chick' | 'lantern' | 'berry';
export type CritterlinkJourneyAxis = 'horizontal' | 'vertical';

export const CRITTERLINK_BOAT_URL = '/assets/critterlink/wooden-ferry-boat.jpg';
export const MAX_CRITTERLINK_ZONES = 16;

export interface CritterProfile {
  id: string;
  name: string;
  species: string;
  sheetUrl: string;
  walkSheetUrl?: string;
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
  waterTop: string;
  waterDeep: string;
  pollenColor: string;
  backdropUrl: string;
}

export interface CritterlinkEdgePort {
  r: number;
  c: number;
  dir: CritterlinkDir;
}

export interface CritterlinkWaypoint {
  r: number;
  c: number;
  kind: CritterlinkWaypointKind;
  label?: string;
}

export interface CritterlinkZoneSpec {
  id: string;
  title: string;
  size: 3 | 4 | 5;
  entry: CritterlinkEdgePort;
  exit: CritterlinkEdgePort;
  par: number;
  tiles: OrbitlinkTile[][];
  terrain: CritterlinkTerrainKind[][];
  waypoints: CritterlinkWaypoint[];
  solutionRots: number[][];
  transitionToNext?: {
    kind: CritterlinkTransitionKind;
    label: string;
  };
}

export interface CritterlinkStageSpec {
  id: number;
  slug?: string;
  title: string;
  storyIntro: string;
  act: 1 | 2 | 3 | 4;
  biomeId: string;
  journeyAxis?: CritterlinkJourneyAxis;
  backdropUrl?: string;
  flyoverCaptions?: [string, string, string];
  travelerId: string;
  destinationId: string;
  zones: CritterlinkZoneSpec[];
  totalPar: number;
}

export interface CritterlinkZoneEval {
  lit: boolean[][];
  litCount: number;
  totalUnlocked: number;
  exitReached: boolean;
  waypointsReached: number;
  totalWaypoints: number;
  isSolved: boolean;
}

export interface CritterlinkZoneHint {
  r: number;
  c: number;
  toRot: number;
  rotationsNeeded: 1 | 2 | 3;
}

export interface CritterlinkStageVerification {
  valid: boolean;
  errors: string[];
  totalPar: number;
  zoneCount: number;
}

export const CRITTERLINK_CRITTERS: readonly CritterProfile[] = [
  {
    id: 'hazel-hen',
    name: 'Hazel',
    species: 'Mother Hen',
    sheetUrl: '/assets/critterlink/critter-hen-expressions.jpg',
    walkSheetUrl: '/assets/critterlink/critter-hen-walk.jpg',
    accentHex: '#E86F5A',
    bgTintHex: '#FFE9E1',
    trait: 'Crosses every brook and river to tuck her chicks in safe',
    homeWorldId: 'sunlit-meadow',
  },
  {
    id: 'chicks-nest',
    name: 'Baby Chicks',
    species: 'Golden Trio',
    sheetUrl: '/assets/critterlink/chicks-nest-expressions.jpg',
    accentHex: '#FFD166',
    bgTintHex: '#FFF5CC',
    trait: 'Three fluffy peepers chirping eagerly from their mossy nest',
    homeWorldId: 'sunlit-meadow',
  },
  {
    id: 'pip-fox',
    name: 'Pip',
    species: 'Woodland Fox',
    sheetUrl: '/assets/critterlink/critter-fox-expressions.jpg',
    walkSheetUrl: '/assets/critterlink/critter-fox-walk.jpg',
    accentHex: '#FF7E67',
    bgTintHex: '#FFE5DE',
    trait: 'Loves warm scarves & sunlit cobblestone bridges',
    homeWorldId: 'mushroom-hollow',
  },
  {
    id: 'bramble-owl',
    name: 'Bramble',
    species: 'Baby Owl',
    sheetUrl: '/assets/critterlink/critter-owl-expressions.jpg',
    accentHex: '#B79CED',
    bgTintHex: '#EDE6FF',
    trait: 'Peeks shyly until lantern paths glow bright',
    homeWorldId: 'mushroom-hollow',
  },
  {
    id: 'clover-bunny',
    name: 'Clover',
    species: 'Meadow Bunny',
    sheetUrl: '/assets/critterlink/critter-bunny-expressions.jpg',
    accentHex: '#F48FB1',
    bgTintHex: '#FFE4EE',
    trait: 'Wears a lucky golden daisy behind one floppy ear',
    homeWorldId: 'blossom-canopy',
  },
  {
    id: 'barnaby-hedgehog',
    name: 'Barnaby',
    species: 'Hedgehog',
    sheetUrl: '/assets/critterlink/critter-hedgehog-expressions.jpg',
    accentHex: '#52B788',
    bgTintHex: '#D8F3E5',
    trait: 'Wears an oak-leaf cap and always brings spare berries',
    homeWorldId: 'golden-lantern-grove',
  },
];

export const CRITTERLINK_WORLDS: readonly CritterlinkWorldBiome[] = [
  {
    id: 'sunlit-meadow',
    name: 'Sunlit Meadow',
    rangeLabel: 'Act 1 • Islands 1–8',
    skyTop: '#FFF8EA',
    skyBottom: '#D6EFE0',
    overlayTint: 'rgba(255, 247, 232, 0.14)',
    islandTop: '#7EC476',
    islandConnectedTop: '#96D881',
    islandSide: '#6F543D',
    pathDry: '#C2B19E',
    pathLit: '#F5C451',
    pathGlow: '#FFF0A8',
    waterTop: '#67C6D9',
    waterDeep: '#3E96B0',
    pollenColor: '#FFD166',
    backdropUrl: '/assets/critterlink/woodland-diorama-backdrop.jpg',
  },
  {
    id: 'mushroom-hollow',
    name: 'Brook & Bridges',
    rangeLabel: 'Act 2 • Hollows',
    skyTop: '#F1F7F4',
    skyBottom: '#CBE6DC',
    overlayTint: 'rgba(182, 224, 212, 0.14)',
    islandTop: '#78B987',
    islandConnectedTop: '#92CF94',
    islandSide: '#634E43',
    pathDry: '#B7AA9B',
    pathLit: '#F2B84B',
    pathGlow: '#FFECAA',
    waterTop: '#56BDD8',
    waterDeep: '#3489AA',
    pollenColor: '#FFE599',
    backdropUrl: '/assets/critterlink/brook-hollow-backdrop.jpg',
  },
  {
    id: 'blossom-canopy',
    name: 'Whispering River',
    rangeLabel: 'Act 3 • Blossoms',
    skyTop: '#FFF2F4',
    skyBottom: '#DDF0E8',
    overlayTint: 'rgba(255, 210, 222, 0.14)',
    islandTop: '#82BE80',
    islandConnectedTop: '#9ED68B',
    islandSide: '#785648',
    pathDry: '#BFAEA6',
    pathLit: '#FF9E64',
    pathGlow: '#FFD9BA',
    waterTop: '#5BC2D9',
    waterDeep: '#358FAD',
    pollenColor: '#FFB3C1',
    backdropUrl: '/assets/critterlink/blossom-river-backdrop.jpg',
  },
  {
    id: 'golden-lantern-grove',
    name: 'Lantern Expedition',
    rangeLabel: 'Act 4 • Lanterns',
    skyTop: '#FFF4DA',
    skyBottom: '#EBD9B5',
    overlayTint: 'rgba(255, 212, 118, 0.15)',
    islandTop: '#8DBD6E',
    islandConnectedTop: '#AAD27B',
    islandSide: '#6A4E33',
    pathDry: '#B8A58D',
    pathLit: '#F5A623',
    pathGlow: '#FFE699',
    waterTop: '#4FB4CA',
    waterDeep: '#2C7E98',
    pollenColor: '#FFE066',
    backdropUrl: '/assets/critterlink/golden-lantern-backdrop.jpg',
  },
];

export function getCritterById(id: string): CritterProfile {
  return CRITTERLINK_CRITTERS.find((c) => c.id === id) ?? CRITTERLINK_CRITTERS[0]!;
}

export function getCritterlinkWorldById(id: string): CritterlinkWorldBiome {
  return CRITTERLINK_WORLDS.find((w) => w.id === id) ?? CRITTERLINK_WORLDS[0]!;
}

export function getCritterlinkWorldForIndex(index: number): CritterlinkWorldBiome {
  if (index < 8) return CRITTERLINK_WORLDS[0]!;
  if (index < 16) return CRITTERLINK_WORLDS[1]!;
  if (index < 28) return CRITTERLINK_WORLDS[2]!;
  return CRITTERLINK_WORLDS[3]!;
}

export function getCritterPairForIsland(islandId: number): {
  waiting: CritterProfile;
  friend: CritterProfile;
} {
  const safeId = Math.max(1, Math.floor(islandId));
  if (safeId === 1) {
    return { waiting: getCritterById('hazel-hen'), friend: getCritterById('chicks-nest') };
  }
  const len = CRITTERLINK_CRITTERS.length;
  const wIdx = (safeId - 1) % len;
  const fIdx = (wIdx + 1 + ((safeId - 1) % 2)) % len;
  return {
    waiting: CRITTERLINK_CRITTERS[wIdx]!,
    friend: CRITTERLINK_CRITTERS[fIdx]!,
  };
}

export function computeCritterMood(
  fluxRatio: number,
  isEnergized: boolean,
  isSolved: boolean,
): CritterMood {
  if (isSolved) return 'celebrating';
  if (fluxRatio >= 0.72) return 'excited';
  if (isEnergized || fluxRatio >= 0.25) return 'hopeful';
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
  'Whispering Ferry',
  'Misty Root Dock',
  'Hollowbridge Crossing',
  'Twilight Moss Bank',
  'Petal Drift Pier',
  'Sakura Step Ferry',
  'Breeze Canopy',
  'Blossom Arch Bank',
  'Peach Blossom Dock',
  'Nectar Bridge',
  'Sunbeam Bough',
  'Daisy Terrace Pier',
  'Songbird Lanterns',
  'Rosebud Riverway',
  'Lantern Brook',
  'Amber Hollow',
  'Firefly Steps',
  'Honeywood Expedition',
  'Marigold Crossing',
  'Sunlit Clearing',
  'Golden Spire Dock',
  'Hearthstone Path',
  'Warmglow Archway',
  'Sanctuary Crown',
];

export function getCritterlinkIslandName(islandId: number): string {
  const idx = Math.max(0, Math.floor(islandId) - 1);
  return CRITTERLINK_ISLAND_NAMES[idx % CRITTERLINK_ISLAND_NAMES.length] ?? `Island ${islandId}`;
}

// ---------------------------------------------------------------------------
// Declarative Multi-Zone Journey Engine (Zero Runtime Solvers)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns minimal clockwise 90° rotations needed to align `currentRot` to `targetRot`,
 * honoring rotational symmetry of `'straight'` tiles (`rot 0 === rot 2`, `rot 1 === rot 3`).
 */
export function getTileRotationsNeeded(
  kind: OrbitlinkTileKind,
  currentRot: number,
  targetRot: number,
): 0 | 1 | 2 | 3 {
  if (kind === 'locked') return 0;
  const cur = ((currentRot % 4) + 4) % 4;
  const tgt = ((targetRot % 4) + 4) % 4;
  if (kind === 'straight') {
    return (cur % 2) === (tgt % 2) ? 0 : 1;
  }
  return (((tgt - cur + 4) % 4) as 0 | 1 | 2 | 3);
}

/**
 * Evaluates a single zone strictly from `zone.entry` (requiring an open connector on `entry.dir`).
 * Win rule: `exit` tile must be lit AND open toward `exit.dir`, AND every waypoint must be lit.
 */
export function evaluateCritterlinkZone(
  zone: Pick<CritterlinkZoneSpec, 'size' | 'entry' | 'exit' | 'waypoints'>,
  grid: readonly (readonly OrbitlinkTile[])[],
): CritterlinkZoneEval {
  const N = grid.length;
  const lit: boolean[][] = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const queue: Array<{ r: number; c: number }> = [];

  const entryTile = grid[zone.entry.r]?.[zone.entry.c];
  if (
    entryTile &&
    entryTile.kind !== 'locked' &&
    hasOrbitlinkConnector(entryTile, zone.entry.dir) &&
    lit[zone.entry.r]
  ) {
    lit[zone.entry.r]![zone.entry.c] = true;
    queue.push({ r: zone.entry.r, c: zone.entry.c });
  }

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++]!;
    const currTile = grid[curr.r]?.[curr.c];
    if (!currTile) continue;
    const conns = getOrbitlinkConnectors(currTile.kind, currTile.rot);
    for (const d of conns) {
      const vec = ORBITLINK_DIRS[d];
      if (!vec) continue;
      const nr = curr.r + vec.dr;
      const nc = curr.c + vec.dc;
      const opp = (d + 2) % 4;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N && !lit[nr]![nc]) {
        const nextTile = grid[nr]?.[nc];
        if (nextTile && nextTile.kind !== 'locked' && hasOrbitlinkConnector(nextTile, opp)) {
          lit[nr]![nc] = true;
          queue.push({ r: nr, c: nc });
        }
      }
    }
  }

  let litCount = 0;
  let totalUnlocked = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const t = grid[r]?.[c];
      if (t && !t.locked && t.kind !== 'locked') {
        totalUnlocked++;
        if (lit[r]![c]) litCount++;
      }
    }
  }

  const exitTile = grid[zone.exit.r]?.[zone.exit.c];
  const exitReached = Boolean(
    exitTile &&
    lit[zone.exit.r]?.[zone.exit.c] &&
    hasOrbitlinkConnector(exitTile, zone.exit.dir),
  );

  let waypointsReached = 0;
  for (const wp of zone.waypoints) {
    if (lit[wp.r]?.[wp.c]) waypointsReached++;
  }

  const totalWaypoints = zone.waypoints.length;
  return {
    lit,
    litCount,
    totalUnlocked,
    exitReached,
    waypointsReached,
    totalWaypoints,
    isSolved: exitReached && waypointsReached === totalWaypoints,
  };
}

function bfsConnectedSegment(
  grid: readonly (readonly OrbitlinkTile[])[],
  start: { r: number; c: number },
  goal: { r: number; c: number },
): Array<{ r: number; c: number }> {
  if (start.r === goal.r && start.c === goal.c) return [{ r: start.r, c: start.c }];
  const N = grid.length;
  const visited: boolean[][] = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const parent = new Map<string, string>();
  const key = (r: number, c: number) => `${r},${c}`;
  const queue: Array<{ r: number; c: number }> = [start];
  visited[start.r]![start.c] = true;

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++]!;
    if (curr.r === goal.r && curr.c === goal.c) {
      const path: Array<{ r: number; c: number }> = [];
      let curKey: string | undefined = key(goal.r, goal.c);
      while (curKey) {
        const [rs, cs] = curKey.split(',');
        path.push({ r: Number(rs), c: Number(cs) });
        curKey = parent.get(curKey);
      }
      return path.reverse();
    }
    const tile = grid[curr.r]?.[curr.c];
    if (!tile || tile.kind === 'locked') continue;
    for (const d of getOrbitlinkConnectors(tile.kind, tile.rot)) {
      const vec = ORBITLINK_DIRS[d];
      if (!vec) continue;
      const nr = curr.r + vec.dr;
      const nc = curr.c + vec.dc;
      const opp = (d + 2) % 4;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N && !visited[nr]![nc]) {
        const nextTile = grid[nr]?.[nc];
        if (nextTile && nextTile.kind !== 'locked' && hasOrbitlinkConnector(nextTile, opp)) {
          visited[nr]![nc] = true;
          parent.set(key(nr, nc), key(curr.r, curr.c));
          queue.push({ r: nr, c: nc });
        }
      }
    }
  }
  return [];
}

/**
 * Computes an ordered stepping-stone walk path strictly along connected tiles
 * (called ONCE when a zone is solved so the traveler hops along the built road!).
 */
export function findZoneWalkPath(
  zone: Pick<CritterlinkZoneSpec, 'entry' | 'exit' | 'waypoints'>,
  grid: readonly (readonly OrbitlinkTile[])[],
): Array<{ r: number; c: number }> {
  const stops: Array<{ r: number; c: number }> = [
    { r: zone.entry.r, c: zone.entry.c },
    ...zone.waypoints.map((w) => ({ r: w.r, c: w.c })),
    { r: zone.exit.r, c: zone.exit.c },
  ];

  const fullPath: Array<{ r: number; c: number }> = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const seg = bfsConnectedSegment(grid, stops[i]!, stops[i + 1]!);
    if (seg.length === 0) {
      return bfsConnectedSegment(grid, stops[0]!, stops[stops.length - 1]!);
    }
    if (i === 0) fullPath.push(...seg);
    else fullPath.push(...seg.slice(1));
  }
  return fullPath;
}

/**
 * Zero-runtime-solver O(N²) hint using baked `solutionRots`.
 * Prioritizes misaligned tiles directly on the lit frontier (or entry tile).
 */
export function getZoneBakedHint(
  zone: Pick<CritterlinkZoneSpec, 'size' | 'entry' | 'exit' | 'waypoints' | 'solutionRots'>,
  grid: readonly (readonly OrbitlinkTile[])[],
): CritterlinkZoneHint | null {
  const N = grid.length;
  const evalState = evaluateCritterlinkZone(zone, grid);
  const candidates: Array<{ r: number; c: number; priority: number; toRot: number; need: 1 | 2 | 3 }> = [];

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const tile = grid[r]?.[c];
      const solRot = zone.solutionRots[r]?.[c];
      if (!tile || tile.locked || tile.kind === 'locked' || solRot === undefined) continue;
      const need = getTileRotationsNeeded(tile.kind, tile.rot, solRot);
      if (need === 0) continue;

      let priority = 0;
      if (r === zone.entry.r && c === zone.entry.c) priority += 100;
      if (r === zone.exit.r && c === zone.exit.c) priority += 20;
      if (zone.waypoints.some((w) => w.r === r && w.c === c)) priority += 35;

      // Boost tiles bordering currently lit tiles
      for (const vec of ORBITLINK_DIRS) {
        const nr = r + vec.dr;
        const nc = c + vec.dc;
        if (evalState.lit[nr]?.[nc]) priority += 50;
      }

      candidates.push({ r, c, priority, toRot: solRot, need });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.priority - a.priority || a.r - b.r || a.c - b.c);
  const best = candidates[0]!;
  return { r: best.r, c: best.c, toRot: best.toRot, rotationsNeeded: best.need };
}

export function getZoneBakedDistance(
  zone: Pick<CritterlinkZoneSpec, 'solutionRots'>,
  grid: readonly (readonly OrbitlinkTile[])[],
): number {
  let sum = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < (grid[r]?.length ?? 0); c++) {
      const tile = grid[r]![c]!;
      const sol = zone.solutionRots[r]?.[c];
      if (tile.locked || tile.kind === 'locked' || sol === undefined) continue;
      sum += getTileRotationsNeeded(tile.kind, tile.rot, sol);
    }
  }
  return sum;
}

function matchTileFromDirs(dirs: readonly number[]): { kind: OrbitlinkTileKind; rot: number } {
  const uniq = Array.from(new Set(dirs.map((d) => ((d % 4) + 4) % 4))).sort((a, b) => a - b);
  if (uniq.length === 2) {
    const a = uniq[0]!;
    const b = uniq[1]!;
    if ((b - a + 4) % 4 === 2) {
      return { kind: 'straight', rot: a % 2 };
    }
    for (let r = 0; r < 4; r++) {
      const c = getOrbitlinkConnectors('elbow', r).sort((x, y) => x - y);
      if (c[0] === a && c[1] === b) return { kind: 'elbow', rot: r };
    }
  }
  if (uniq.length >= 3) {
    const trio = uniq.slice(0, 3);
    for (let r = 0; r < 4; r++) {
      const c = getOrbitlinkConnectors('tee', r).sort((x, y) => x - y);
      if (c[0] === trio[0] && c[1] === trio[1] && c[2] === trio[2]) {
        return { kind: 'tee', rot: r };
      }
    }
  }
  return { kind: 'straight', rot: 1 };
}

function dirBetween(a: { r: number; c: number }, b: { r: number; c: number }): CritterlinkDir {
  if (b.r < a.r) return 0;
  if (b.c > a.c) return 1;
  if (b.r > a.r) return 2;
  return 3;
}

/**
 * Generates a deterministic, guaranteed-solvable woodland zone where every solution tile
 * lies along a clean connected route from `entry` through optional waypoints to `exit`:
 * - `axis === 'horizontal'` (default): West edge `c=0, dir=3` -> East edge `c=size-1, dir=1`
 * - `axis === 'vertical'`: South edge `r=size-1, dir=2` -> North edge `r=0, dir=0`
 */
export function generateVerifiedCritterlinkZone(opts: {
  id: string;
  title: string;
  size: 3 | 4 | 5;
  seed: number;
  axis?: CritterlinkJourneyAxis;
  includeBrook?: boolean;
  waypointCount?: number;
  waypointKind?: CritterlinkWaypointKind;
  transitionToNext?: { kind: CritterlinkTransitionKind; label: string };
}): CritterlinkZoneSpec {
  const N = opts.size;
  const rng = mulberry32(opts.seed >>> 0);
  const axis: CritterlinkJourneyAxis = opts.axis ?? 'horizontal';

  let entry: CritterlinkEdgePort;
  let exit: CritterlinkEdgePort;
  const path: Array<{ r: number; c: number }> = [];
  const used = new Set<string>();
  const key = (r: number, c: number) => `${r},${c}`;

  if (axis === 'vertical') {
    const entryCol = Math.floor(rng() * N);
    const exitCol = N >= 3 ? (entryCol + 1 + Math.floor(rng() * (N - 1))) % N : 0;
    entry = { r: N - 1, c: entryCol, dir: 2 };
    exit = { r: 0, c: exitCol, dir: 0 };

    let curR = N - 1;
    let curC = entryCol;
    path.push({ r: curR, c: curC });
    used.add(key(curR, curC));

    while (curR > 0) {
      const wantDetour = N >= 3 && rng() < 0.72;
      if (wantDetour) {
        const targetC = Math.floor(rng() * N);
        const stepC = targetC > curC ? 1 : -1;
        while (curC !== targetC) {
          const nextC = curC + stepC;
          if (used.has(key(curR, nextC))) break;
          curC = nextC;
          path.push({ r: curR, c: curC });
          used.add(key(curR, curC));
        }
      }
      curR -= 1;
      path.push({ r: curR, c: curC });
      used.add(key(curR, curC));
    }

    if (curC !== exitCol) {
      const stepC = exitCol > curC ? 1 : -1;
      while (curC !== exitCol) {
        curC += stepC;
        path.push({ r: curR, c: curC });
        used.add(key(curR, curC));
      }
    }
  } else {
    const entryRow = Math.floor(rng() * N);
    const exitRow = N >= 3 ? (entryRow + 1 + Math.floor(rng() * (N - 1))) % N : 0;
    entry = { r: entryRow, c: 0, dir: 3 };
    exit = { r: exitRow, c: N - 1, dir: 1 };

    let curR = entryRow;
    let curC = 0;
    path.push({ r: curR, c: curC });
    used.add(key(curR, curC));

    while (curC < N - 1) {
      const wantDetour = N >= 3 && rng() < 0.72;
      if (wantDetour) {
        const targetR = Math.floor(rng() * N);
        const stepR = targetR > curR ? 1 : -1;
        while (curR !== targetR) {
          const nextR = curR + stepR;
          if (used.has(key(nextR, curC))) break;
          curR = nextR;
          path.push({ r: curR, c: curC });
          used.add(key(curR, curC));
        }
      }
      curC += 1;
      path.push({ r: curR, c: curC });
      used.add(key(curR, curC));
    }

    if (curR !== exitRow) {
      const stepR = exitRow > curR ? 1 : -1;
      while (curR !== exitRow) {
        curR += stepR;
        path.push({ r: curR, c: curC });
        used.add(key(curR, curC));
      }
    }
  }

  // Build connector direction sets for every cell along the verified path
  const connMap = new Map<string, number[]>();
  const addConn = (r: number, c: number, d: number) => {
    const k = key(r, c);
    const list = connMap.get(k) ?? [];
    if (!list.includes(d)) list.push(d);
    connMap.set(k, list);
  };

  addConn(entry.r, entry.c, entry.dir);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const d = dirBetween(a, b);
    addConn(a.r, a.c, d);
    addConn(b.r, b.c, (d + 2) % 4);
  }
  addConn(exit.r, exit.c, exit.dir);

  // Terrain grid (vertical brook column for horizontal journeys; horizontal brook row for vertical climbs)
  const terrain: CritterlinkTerrainKind[][] = Array.from({ length: N }, () =>
    Array<CritterlinkTerrainKind>(N).fill('meadow'),
  );
  if (opts.includeBrook && N >= 3) {
    if (axis === 'vertical') {
      const brookRow = Math.max(1, Math.min(N - 2, Math.floor(N / 2)));
      for (let c = 0; c < N; c++) {
        terrain[brookRow]![c] = 'brook';
      }
    } else {
      const brookCol = Math.max(1, Math.min(N - 2, Math.floor(N / 2)));
      for (let r = 0; r < N; r++) {
        terrain[r]![brookCol] = 'brook';
      }
    }
  }

  // Pick visible waypoints strictly on interior path tiles
  const wpCount = Math.max(0, Math.min(2, opts.waypointCount ?? 0));
  const waypoints: CritterlinkWaypoint[] = [];
  if (wpCount > 0 && path.length > 2) {
    const interior = path.slice(1, path.length - 1);
    const chosenIndices =
      wpCount === 1
        ? [Math.floor(interior.length / 2)]
        : [Math.floor(interior.length * 0.3), Math.floor(interior.length * 0.72)];
    const kind: CritterlinkWaypointKind = opts.waypointKind ?? 'chick';
    for (const ci of chosenIndices) {
      const cell = interior[Math.max(0, Math.min(interior.length - 1, ci))];
      if (cell && !waypoints.some((w) => w.r === cell.r && w.c === cell.c)) {
        waypoints.push({
          r: cell.r,
          c: cell.c,
          kind,
          label: kind === 'chick' ? 'Lost Chick' : kind === 'lantern' ? 'Trail Lantern' : 'Golden Berry',
        });
      }
    }
  }

  // Construct tiles + canonical solutionRots
  const tiles: OrbitlinkTile[][] = [];
  const solutionRots: number[][] = [];
  for (let r = 0; r < N; r++) {
    const tRow: OrbitlinkTile[] = [];
    const sRow: number[] = [];
    for (let c = 0; c < N; c++) {
      const dirs = connMap.get(key(r, c));
      if (dirs && dirs.length >= 2) {
        const matched = matchTileFromDirs(dirs);
        tRow.push({ kind: matched.kind, rot: matched.rot, locked: false });
        sRow.push(matched.rot);
      } else {
        // Non-path cell: cute toadstool obstacle on meadow, calm water on brook, or unused stepping stone
        const isBrook = terrain[r]![c] === 'brook';
        if (isBrook || rng() < 0.52) {
          tRow.push({ kind: 'locked', rot: 0, locked: true });
          sRow.push(0);
        } else {
          const decoyKind: OrbitlinkTileKind = rng() < 0.55 ? 'elbow' : 'straight';
          const decoyRot = Math.floor(rng() * 4);
          tRow.push({ kind: decoyKind, rot: decoyRot, locked: false });
          sRow.push(decoyRot);
        }
      }
    }
    tiles.push(tRow);
    solutionRots.push(sRow);
  }

  const draftZone: CritterlinkZoneSpec = {
    id: opts.id,
    title: opts.title,
    size: N,
    entry,
    exit,
    par: 0,
    tiles,
    terrain,
    waypoints,
    solutionRots,
    transitionToNext: opts.transitionToNext,
  };

  // Deterministically scramble ONLY path tiles so the puzzle always starts unsolved & fair
  for (let attempt = 0; attempt < 5; attempt++) {
    for (const p of path) {
      const tile = draftZone.tiles[p.r]![p.c]!;
      const sol = draftZone.solutionRots[p.r]![p.c]!;
      const delta = tile.kind === 'straight' ? 1 : 1 + Math.floor(rng() * 3);
      // Scramble ~75% of path tiles, always scrambling entry & exit for immediate clarity
      const isEdge = (p.r === entry.r && p.c === entry.c) || (p.r === exit.r && p.c === exit.c);
      if (isEdge || rng() < 0.78) {
        tile.rot = (sol + delta) % 4;
      } else {
        tile.rot = sol;
      }
    }
    const ev = evaluateCritterlinkZone(draftZone, draftZone.tiles);
    if (!ev.isSolved && getZoneBakedDistance(draftZone, draftZone.tiles) >= 2) {
      break;
    }
  }

  // Guarantee unsolved start
  if (evaluateCritterlinkZone(draftZone, draftZone.tiles).isSolved) {
    const et = draftZone.tiles[entry.r]![entry.c]!;
    et.rot = (et.rot + 1) % 4;
  }

  draftZone.par = Math.max(2, getZoneBakedDistance(draftZone, draftZone.tiles));
  return draftZone;
}

export function generateVerifiedCritterlinkStage(opts: {
  id: number;
  slug?: string;
  title: string;
  storyIntro: string;
  act: 1 | 2 | 3 | 4;
  biomeId: string;
  journeyAxis?: CritterlinkJourneyAxis;
  backdropUrl?: string;
  flyoverCaptions?: [string, string, string];
  travelerId: string;
  destinationId: string;
  zoneCount: number;
  gridSize: 3 | 4 | 5;
  includeBrook?: boolean;
  waypointCount?: number;
  transitionKind?: CritterlinkTransitionKind;
  seed: number;
}): CritterlinkStageSpec {
  const journeyAxis: CritterlinkJourneyAxis = opts.journeyAxis ?? 'horizontal';
  const safeZoneCount = Math.max(1, Math.min(12, Math.round(opts.zoneCount || 1)));
  const zoneNamePool = [
    'Meadow Bank',
    'Brook Ford',
    'Lantern Pier',
    'Mossy Terrace',
    'Willow Ferry',
    'Blossom Isle',
    'Toadstool Ridge',
    'Acorn Bluff',
    'Firefly Crossing',
    'Clover Dock',
    'Sunbeam Glade',
    'Nest Clearing',
  ];
  const baseTrans: CritterlinkTransitionKind = opts.transitionKind ?? 'ferry';
  const wpKind: CritterlinkWaypointKind =
    opts.travelerId === 'hazel-hen' || opts.destinationId === 'chicks-nest'
      ? 'chick'
      : opts.biomeId === 'golden-lantern-grove'
        ? 'lantern'
        : 'berry';

  const zones: CritterlinkZoneSpec[] = [];
  for (let zi = 0; zi < safeZoneCount; zi++) {
    const hasNext = zi < safeZoneCount - 1;
    const zTitle =
      safeZoneCount === 1
        ? zoneNamePool[opts.seed % zoneNamePool.length]!
        : zi === 0
          ? journeyAxis === 'vertical' ? 'Lower Meadow' : 'Meadow Bank'
          : zi === safeZoneCount - 1
            ? journeyAxis === 'vertical' ? 'Summit Nest' : 'Nest Clearing'
            : zoneNamePool[(zi + (opts.seed % 5)) % (zoneNamePool.length - 1)]!;
    // Alternate ferry and bridge across long multi-zone journeys for rich variety
    const zTrans: CritterlinkTransitionKind =
      safeZoneCount >= 3
        ? (zi % 2 === 0 ? baseTrans : baseTrans === 'ferry' ? 'bridge' : 'ferry')
        : baseTrans;
    const zSize: 3 | 4 | 5 =
      safeZoneCount >= 6 && opts.gridSize === 5 ? 4 : opts.gridSize;
    zones.push(
      generateVerifiedCritterlinkZone({
        id: `z${zi + 1}`,
        title: zTitle,
        size: zSize,
        axis: journeyAxis,
        seed: (opts.seed + Math.imul(zi + 1, 7919) + Math.imul(opts.id, 104729)) >>> 0,
        includeBrook: opts.includeBrook ?? (opts.act >= 2 && (zi % 2 === 0 || safeZoneCount > 1)),
        waypointCount:
          opts.waypointCount !== undefined
            ? opts.waypointCount
            : opts.act === 1
              ? 0
              : zi === safeZoneCount - 1 || (safeZoneCount >= 4 && zi % 3 === 1)
                ? 1
                : 0,
        waypointKind: wpKind,
        transitionToNext: hasNext
          ? {
              kind: zTrans,
              label:
                journeyAxis === 'vertical'
                  ? (zTrans === 'ferry' ? 'Mountain Stream Ferry' : 'Cliffside Timber Steps')
                  : (zTrans === 'ferry' ? 'Whispering River Ferry' : 'Garden Timber Bridge'),
            }
          : undefined,
      }),
    );
  }

  const biome = getCritterlinkWorldById(opts.biomeId);
  const traveler = getCritterById(opts.travelerId);
  const dest = getCritterById(opts.destinationId);
  const flyoverCaptions: [string, string, string] = opts.flyoverCaptions ?? [
    dest.id === 'chicks-nest'
      ? `Peep! ${dest.name} are waiting ${journeyAxis === 'vertical' ? 'at the summit!' : 'over here!'}`
      : `${dest.name} is waiting ${journeyAxis === 'vertical' ? 'high above!' : 'on the far island!'}`,
    journeyAxis === 'vertical'
      ? `Climb ${safeZoneCount} upward terrace${safeZoneCount > 1 ? 's' : ''} & cross the streams!`
      : safeZoneCount > 1
        ? `Bridge ${safeZoneCount} islands & sail the ${baseTrans === 'ferry' ? 'riverboat' : 'bridges'}!`
        : opts.includeBrook
          ? `Turn mossy paths & wooden brook bridges!`
          : `Reconnect the broken cobblestone path!`,
    `Tap tiles to turn paths & guide ${traveler.name} ${journeyAxis === 'vertical' ? 'up!' : 'home!'}`,
  ];

  const totalPar = zones.reduce((acc, z) => acc + z.par, 0);
  return {
    id: opts.id,
    slug: opts.slug,
    title: opts.title,
    storyIntro: opts.storyIntro,
    act: opts.act,
    biomeId: opts.biomeId,
    journeyAxis,
    backdropUrl: opts.backdropUrl ?? biome.backdropUrl,
    flyoverCaptions,
    travelerId: opts.travelerId,
    destinationId: opts.destinationId,
    zones,
    totalPar,
  };
}

/**
 * Validates any declarative CritterlinkStageSpec (campaign, MCP, or player UGC).
 * Verifies every zone's baked `solutionRots` yields `isSolved === true` and a valid walk path.
 */
export function verifyCritterlinkStage(stage: unknown): CritterlinkStageVerification {
  const errors: string[] = [];
  if (!stage || typeof stage !== 'object') {
    return { valid: false, errors: ['Stage payload must be an object'], totalPar: 0, zoneCount: 0 };
  }
  const s = stage as Partial<CritterlinkStageSpec>;
  if (!s.title || typeof s.title !== 'string') errors.push('Stage title is required');
  if (!Array.isArray(s.zones) || s.zones.length < 1 || s.zones.length > MAX_CRITTERLINK_ZONES) {
    return {
      valid: false,
      errors: [...errors, `Stage must contain 1 to ${MAX_CRITTERLINK_ZONES} zones`],
      totalPar: 0,
      zoneCount: 0,
    };
  }

  let totalPar = 0;
  for (let i = 0; i < s.zones.length; i++) {
    const z = s.zones[i];
    if (!z || ![3, 4, 5].includes(z.size)) {
      errors.push(`Zone ${i + 1} has invalid grid size`);
      continue;
    }
    if (!Array.isArray(z.tiles) || z.tiles.length !== z.size || !Array.isArray(z.solutionRots) || z.solutionRots.length !== z.size) {
      errors.push(`Zone ${i + 1} tiles or solutionRots dimension mismatch`);
      continue;
    }
    const solvedGrid: OrbitlinkTile[][] = z.tiles.map((row, r) =>
      row.map((tile, c) => ({
        kind: tile.kind,
        locked: tile.locked,
        rot: z.solutionRots[r]?.[c] ?? tile.rot,
      })),
    );
    const ev = evaluateCritterlinkZone(z, solvedGrid);
    if (!ev.isSolved) {
      errors.push(`Zone ${i + 1} (${z.title}) solutionRots does not solve entry->waypoints->exit`);
    }
    const walk = findZoneWalkPath(z, solvedGrid);
    if (walk.length < 2) {
      errors.push(`Zone ${i + 1} (${z.title}) has no valid connected walk path`);
    }
    if (z.par <= 0) {
      errors.push(`Zone ${i + 1} par must be > 0`);
    }
    totalPar += Math.max(0, z.par || 0);
  }

  return {
    valid: errors.length === 0,
    errors,
    totalPar,
    zoneCount: s.zones.length,
  };
}

// ---------------------------------------------------------------------------
// 40 Handcrafted-Style Progressive Campaign Stages (Acts 1–4)
// ---------------------------------------------------------------------------

const CAST_ROTATION: ReadonlyArray<{ travelerId: string; destinationId: string; story: (name: string) => string }> = [
  {
    travelerId: 'hazel-hen',
    destinationId: 'chicks-nest',
    story: (name) => `Hazel's baby chicks are chirping across ${name}! Connect the path home.`,
  },
  {
    travelerId: 'pip-fox',
    destinationId: 'bramble-owl',
    story: (name) => `Pip wants to bring warm cocoa to Bramble across ${name}.`,
  },
  {
    travelerId: 'clover-bunny',
    destinationId: 'barnaby-hedgehog',
    story: (name) => `Clover is hopping through ${name} to share daisies with Barnaby.`,
  },
  {
    travelerId: 'barnaby-hedgehog',
    destinationId: 'pip-fox',
    story: (name) => `Barnaby spotted Pip waiting on the far edge of ${name}!`,
  },
  {
    travelerId: 'bramble-owl',
    destinationId: 'clover-bunny',
    story: (name) => `Guide Bramble across the stepping stones of ${name} to visit Clover.`,
  },
];

export const CRITTERLINK_STAGES: readonly CritterlinkStageSpec[] = Array.from({ length: 40 }, (_, idx) => {
  const id = idx + 1;
  const title = getCritterlinkIslandName(id);
  const act: 1 | 2 | 3 | 4 = id <= 8 ? 1 : id <= 16 ? 2 : id <= 28 ? 3 : 4;
  // Rotate all 4 biome backdrops stage-to-stage so every level feels visually fresh!
  const biome = CRITTERLINK_WORLDS[idx % CRITTERLINK_WORLDS.length]!;
  const cast =
    id === 1 || id === 3 || id === 40
      ? CAST_ROTATION[0]!
      : CAST_ROTATION[idx % CAST_ROTATION.length]!;

  // Rich multi-zone ramp: 2-zone river ferry right at Stage 3, vertical climb at Stage 4, up to 12 zones!
  let zoneCount = 1;
  if (id === 1 || id === 2) zoneCount = 1;
  else if (id === 3 || id === 4) zoneCount = 2;
  else if (id <= 6) zoneCount = id % 2 === 0 ? 1 : 2;
  else if (id <= 12) zoneCount = 2;
  else if (id <= 16) zoneCount = 3;
  else if (id <= 22) zoneCount = id % 2 === 0 ? 4 : 3;
  else if (id <= 28) zoneCount = id % 3 === 0 ? 6 : 5;
  else if (id <= 32) zoneCount = 6;
  else if (id <= 35) zoneCount = 7;
  else if (id <= 37) zoneCount = 8;
  else if (id <= 39) zoneCount = id === 38 ? 9 : 10;
  else zoneCount = 12;

  const journeyAxis: CritterlinkJourneyAxis =
    id === 4 || (id >= 8 && id < 40 && id % 5 === 0) ? 'vertical' : 'horizontal';

  const gridSize: 3 | 4 | 5 =
    id <= 3
      ? 3
      : zoneCount >= 7
        ? 3
        : id <= 16
          ? 4
          : id <= 24
            ? 3
            : 4;
  const includeBrook = id >= 2;
  const waypointCount =
    id === 1 ? 0 : id === 2 ? 1 : zoneCount >= 6 ? 1 : id % 2 === 0 ? 1 : 0;
  const transitionKind: CritterlinkTransitionKind = id === 3 || id % 3 !== 0 ? 'ferry' : 'bridge';

  const storyIntro =
    zoneCount > 1
      ? journeyAxis === 'vertical'
        ? `${cast.story(title)} Climb upward across ${zoneCount} sunlit terraces!`
        : `${cast.story(title)} Board the ${transitionKind === 'ferry' ? 'wooden riverboat' : 'garden bridge'} across ${zoneCount} zones!`
      : cast.story(title);

  return generateVerifiedCritterlinkStage({
    id,
    slug: `island-${id}`,
    title,
    storyIntro,
    act,
    biomeId: biome.id,
    journeyAxis,
    backdropUrl: biome.backdropUrl,
    travelerId: cast.travelerId,
    destinationId: cast.destinationId,
    zoneCount,
    gridSize,
    includeBrook,
    waypointCount,
    transitionKind,
    seed: 20261219 + id * 3571,
  });
});

export function getDailyCritterlinkStageIndex(utcDateKey: string): number {
  let h = 0;
  for (let i = 0; i < utcDateKey.length; i++) {
    h = (h * 31 + utcDateKey.charCodeAt(i)) >>> 0;
  }
  return h % CRITTERLINK_STAGES.length;
}
