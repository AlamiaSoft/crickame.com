/**
 * Orbitlink — Planar 2.5D Hybrid Circuit Puzzle Engine
 *
 * Rotate circuit conduit tiles inside the Cosmic Obsidian orbital matrix until
 * 100% of active conduits are energized from the cyan Feed Source and link
 * seamlessly into the golden Amber Relay.
 *
 * ZERO-RUNTIME-SOLVER ARCHITECTURE:
 * - Every circuit ships with seed-time baked `solutionRots` (canonical solved
 *   rotation `0..3` per cell) so runtime hints & optimal progress checks run in
 *   O(N²) (< 0.05ms) with zero search.
 * - `findOrbitlinkNextHint` is retained STRICTLY for offline validation &
 *   Vitest tests — never call it in browser render/move loops.
 */

export type OrbitlinkTileKind = 'straight' | 'elbow' | 'tee' | 'locked';

export interface OrbitlinkTile {
  kind: OrbitlinkTileKind;
  rot: number;
  locked: boolean;
}

export interface OrbitlinkCircuitSpec {
  id: number;
  name: string;
  size: number;
  source: { r: number; c: number; dir: number }; // 0:N, 1:E, 2:S, 3:W
  relay: { r: number; c: number };
  par: number;
  tiles: OrbitlinkTile[][];
  /** Seed-time baked canonical solved rotation (`0..3`) per tile for O(N²) zero-solver runtime hints. */
  solutionRots?: number[][];
}

export interface OrbitlinkFluxState {
  energized: boolean[][];
  energizedCount: number;
  totalConduits: number;
  connectedToRelay: boolean;
  allConduitsEnergized: boolean;
  isSolved: boolean;
}

export interface OrbitlinkRotationStep {
  r: number;
  c: number;
  toRot: number;
}

export interface OrbitlinkSolveResult {
  step: OrbitlinkRotationStep | null;
  distance: number;
}

export const ORBITLINK_DIRS: readonly { dr: number; dc: number }[] = [
  { dr: -1, dc: 0 }, // 0: North
  { dr: 0, dc: 1 },  // 1: East
  { dr: 1, dc: 0 },  // 2: South
  { dr: 0, dc: -1 }, // 3: West
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getOrbitlinkConnectors(kind: OrbitlinkTileKind, rot: number): number[] {
  const r = ((rot % 4) + 4) % 4;
  if (kind === 'straight') return [r, (r + 2) % 4];
  if (kind === 'elbow') return [r, (r + 1) % 4];
  if (kind === 'tee') return [r, (r + 1) % 4, (r + 3) % 4];
  return [];
}

function matchTileKindAndRot(dirs: readonly number[]): { kind: OrbitlinkTileKind; rot: number } | null {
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
  if (uniq.length === 3) {
    for (let r = 0; r < 4; r++) {
      const c = getOrbitlinkConnectors('tee', r).sort((x, y) => x - y);
      if (c[0] === uniq[0] && c[1] === uniq[1] && c[2] === uniq[2]) {
        return { kind: 'tee', rot: r };
      }
    }
  }
  return null;
}

export function hasOrbitlinkConnector(tile: OrbitlinkTile | undefined, dir: number): boolean {
  if (!tile || tile.kind === 'locked') return false;
  return getOrbitlinkConnectors(tile.kind, tile.rot).includes(dir);
}

export function computeOrbitlinkFlux(
  grid: readonly (readonly OrbitlinkTile[])[],
  source: { r: number; c: number; dir: number },
  relay: { r: number; c: number },
): OrbitlinkFluxState {
  const N = grid.length;
  const energized: boolean[][] = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const queue: { r: number; c: number }[] = [];

  const sourceTile = grid[source.r]?.[source.c];
  const sourceRow = energized[source.r];
  if (
    source.r >= 0 &&
    source.r < N &&
    source.c >= 0 &&
    source.c < N &&
    sourceTile &&
    sourceRow &&
    hasOrbitlinkConnector(sourceTile, source.dir)
  ) {
    sourceRow[source.c] = true;
    queue.push({ r: source.r, c: source.c });
  }

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (!curr) break;
    const currTile = grid[curr.r]?.[curr.c];
    if (!currTile) continue;
    const conns = getOrbitlinkConnectors(currTile.kind, currTile.rot);

    for (const d of conns) {
      const dirVec = ORBITLINK_DIRS[d];
      if (!dirVec) continue;
      const nr = curr.r + dirVec.dr;
      const nc = curr.c + dirVec.dc;
      const opp = (d + 2) % 4;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
        const nextRow = energized[nr];
        const nextTile = grid[nr]?.[nc];
        if (nextRow && !nextRow[nc] && hasOrbitlinkConnector(nextTile, opp)) {
          nextRow[nc] = true;
          queue.push({ r: nr, c: nc });
        }
      }
    }
  }

  let energizedCount = 0;
  let totalConduits = 0;
  for (let r = 0; r < N; r++) {
    const gridRow = grid[r];
    const enRow = energized[r];
    if (!gridRow || !enRow) continue;
    for (let c = 0; c < N; c++) {
      const tile = gridRow[c];
      if (tile && !tile.locked && tile.kind !== 'locked') {
        totalConduits++;
        if (enRow[c]) energizedCount++;
      }
    }
  }

  const connectedToRelay =
    relay &&
    relay.r >= 0 &&
    relay.r < N &&
    relay.c >= 0 &&
    relay.c < N &&
    Boolean(energized[relay.r]?.[relay.c]);

  const allConduitsEnergized = totalConduits > 0 && energizedCount === totalConduits;
  const isSolved = connectedToRelay && allConduitsEnergized;

  return {
    energized,
    energizedCount,
    totalConduits,
    connectedToRelay,
    allConduitsEnergized,
    isSolved,
  };
}

/**
 * Deterministic seed-time OrbitLink circuit generator.
 * Builds a valid cycle-connected conduit network where every active tile is
 * `'straight' | 'elbow' | 'tee'` (degree 2 or 3), verifies `isSolved === true`
 * on the canonical `solutionRots`, and scrambles tiles deterministically.
 */
export function generateVerifiedOrbitlinkCircuit(opts: {
  id: number;
  name?: string;
  size: 3 | 4 | 5;
  seed: number;
  lockedCount?: number;
  scrambleRatio?: number;
  forceUnconnectedSource?: boolean;
}): OrbitlinkCircuitSpec {
  const { id, size } = opts;
  const rng = mulberry32(opts.seed ^ Math.imul(id, 2654435761));
  const circuitNames = [
    'Pulse Bridge',
    'Violet Switchboard',
    'Spark Relay',
    'Starlight Node',
    'Amber Relay Matrix',
    'Harmonic Core Grid',
    'Photon Conduit',
    'Nebula Busline',
    'Ion Splice Array',
    'Prism Loop Node',
    'Zenith Relay Net',
    'Aether Crosslink',
    'Quasar Feed Grid',
    'Driftgate Matrix',
    'Nova Junction',
    'Polaris Flux Ring',
    'Chrono Conduit',
    'Apex Relay Mesh',
    'Vector Sync Grid',
    'Solstice Loop',
    'Hyperion Matrix',
    'Omega Flux Core',
    'Celestial Web',
    'Aurora Gate',
    'Vortex Lattice',
    'Pulsar Spine',
    'Comet Backbone',
    'Eclipse Switch',
    'Strata Matrix',
    'Kestrel Circuit',
    'Orion Mainframe',
    'Helios Ring',
    'Lumen Bridge',
    'Corona Grid',
    'Radiant Core',
    'Solaris Nexus',
    'Aegis Matrix',
    'Beacon Array',
    'Supernova Hub',
    'Crown Relay',
  ];

  const scrambleRatio =
    typeof opts.scrambleRatio === 'number'
      ? Math.max(0.45, Math.min(1.0, opts.scrambleRatio))
      : size === 3
        ? 0.62
        : size === 4
          ? 0.82
          : 0.92;
  const forceUnconnectedSource =
    typeof opts.forceUnconnectedSource === 'boolean' ? opts.forceUnconnectedSource : size >= 4;

  const lockedTarget =
    typeof opts.lockedCount === 'number'
      ? Math.max(0, Math.min(size === 3 ? 2 : size === 4 ? 3 : 5, opts.lockedCount))
      : size === 3
        ? 1
        : size === 4
          ? 2
          : 3;

  for (let attempt = 0; attempt < 24; attempt++) {
    // 1. Choose a connected rectangular/looped subgraph of active cells using a spanning backbone + cycle edges
    const locked: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
    const sourceCandidates: Array<{ r: number; c: number; dir: number }> = [
      { r: 0, c: 0, dir: 3 },
      { r: 0, c: 0, dir: 0 },
      { r: 0, c: size - 1, dir: 0 },
      { r: 0, c: size - 1, dir: 1 },
      { r: size - 1, c: 0, dir: 3 },
      { r: 0, c: Math.floor(size / 2), dir: 0 },
    ];
    const source = sourceCandidates[Math.floor(rng() * sourceCandidates.length)]!;
    const relay =
      source.c === 0
        ? { r: size - 1, c: size - 1 }
        : source.r === 0 && source.c === size - 1
          ? { r: size - 1, c: 0 }
          : { r: size - 1, c: Math.floor(size / 2) };

    // Use a guaranteed full-border Hamiltonian loop + internal chords for degree 2..3 on every active tile
    // (Optionally carve out corners/edge cells as locked only when remaining cells preserve degree 2..3.)
    const adj: Set<number>[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => new Set<number>()),
    );
    const addEdge = (r1: number, c1: number, r2: number, c2: number): boolean => {
      if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size || r2 < 0 || r2 >= size || c2 < 0 || c2 >= size) return false;
      if (locked[r1]![c1] || locked[r2]![c2]) return false;
      const dr = r2 - r1;
      const dc = c2 - c1;
      const dir = ORBITLINK_DIRS.findIndex((d) => d.dr === dr && d.dc === dc);
      if (dir < 0) return false;
      const opp = (dir + 2) % 4;
      if (adj[r1]![c1]!.has(dir)) return true;
      if (adj[r1]![c1]!.size >= 3 || adj[r2]![c2]!.size >= 3) return false;
      adj[r1]![c1]!.add(dir);
      adj[r2]![c2]!.add(opp);
      return true;
    };

    // Connect outer perimeter ring (gives every border cell degree 2 immediately)
    for (let c = 0; c < size - 1; c++) {
      addEdge(0, c, 0, c + 1);
      addEdge(size - 1, c, size - 1, c + 1);
    }
    for (let r = 0; r < size - 1; r++) {
      addEdge(r, 0, r + 1, 0);
      addEdge(r, size - 1, r + 1, size - 1);
    }

    // Add randomized interior connections ensuring every non-locked cell reaches degree 2..3
    const interiorPairs: Array<[number, number, number, number]> = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r + 1 < size && (c > 0 && c < size - 1)) interiorPairs.push([r, c, r + 1, c]);
        if (c + 1 < size && (r > 0 && r < size - 1)) interiorPairs.push([r, c, r, c + 1]);
      }
    }
    // Fisher-Yates shuffle
    for (let i = interiorPairs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = interiorPairs[i]!;
      interiorPairs[i] = interiorPairs[j]!;
      interiorPairs[j] = tmp;
    }

    // Optionally reserve up to lockedTarget interior cells as locked
    let lockedPlaced = 0;
    if (size >= 4 && lockedTarget > 0) {
      const innerCoords: Array<[number, number]> = [];
      for (let r = 1; r < size - 1; r++) {
        for (let c = 1; c < size - 1; c++) {
          if ((r === source.r && c === source.c) || (r === relay.r && c === relay.c)) continue;
          innerCoords.push([r, c]);
        }
      }
      for (let i = innerCoords.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = innerCoords[i]!;
        innerCoords[i] = innerCoords[j]!;
        innerCoords[j] = tmp;
      }
      const cap = Math.min(lockedTarget, Math.max(0, innerCoords.length - 1));
      for (let i = 0; i < cap; i++) {
        const [lr, lc] = innerCoords[i]!;
        locked[lr]![lc] = true;
        lockedPlaced++;
      }
    }

    // Connect remaining interior cells using a greedy degree-raising pass
    for (const [r1, c1, r2, c2] of interiorPairs) {
      if (locked[r1]![c1] || locked[r2]![c2]) continue;
      if (adj[r1]![c1]!.size < 2 || adj[r2]![c2]!.size < 2 || rng() < 0.35) {
        addEdge(r1, c1, r2, c2);
      }
    }
    // Second pass: boost any remaining degree < 2 non-locked cell
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (locked[r]![c]) continue;
        if (adj[r]![c]!.size >= 2) continue;
        for (const [dIdx, dv] of ORBITLINK_DIRS.entries()) {
          const nr = r + dv.dr;
          const nc = c + dv.dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          if (locked[nr]![nc] || adj[r]![c]!.has(dIdx)) continue;
          if (adj[nr]![nc]!.size < 3) {
            addEdge(r, c, nr, nc);
            if (adj[r]![c]!.size >= 2) break;
          }
        }
      }
    }

    // If source lacks its incoming feed edge, add it if degree < 3 (otherwise swap direction to an open edge)
    const srcDirs = adj[source.r]![source.c]!;
    if (!srcDirs.has(source.dir)) {
      if (srcDirs.size < 3) {
        srcDirs.add(source.dir);
      } else {
        source.dir = Array.from(srcDirs)[0]!;
      }
    }

    // Convert adjacency to tiles + solutionRots
    const solvedTiles: OrbitlinkTile[][] = [];
    const solutionRots: number[][] = [];
    let valid = true;
    const rotatableCoords: Array<{ r: number; c: number; kind: OrbitlinkTileKind }> = [];

    for (let r = 0; r < size; r++) {
      const tileRow: OrbitlinkTile[] = [];
      const solRow: number[] = [];
      for (let c = 0; c < size; c++) {
        if (locked[r]![c]) {
          tileRow.push({ kind: 'locked', rot: 0, locked: true });
          solRow.push(0);
          continue;
        }
        const dirs = Array.from(adj[r]![c]!);
        const match = matchTileKindAndRot(dirs);
        if (!match) {
          valid = false;
          break;
        }
        tileRow.push({ kind: match.kind, rot: match.rot, locked: false });
        solRow.push(match.rot);
        rotatableCoords.push({ r, c, kind: match.kind });
      }
      if (!valid) break;
      solvedTiles.push(tileRow);
      solutionRots.push(solRow);
    }

    if (!valid || rotatableCoords.length === 0) continue;

    // Verify canonical solved board achieves 100% flux + relay
    const solvedCheck = computeOrbitlinkFlux(solvedTiles, source, relay);
    if (!solvedCheck.isSolved) continue;

    // Also include a locked visual tile on 3x3 only when we want variety (perimeter is already all active)
    void lockedPlaced;

    // Scramble a deterministic progressive fraction of rotatable tiles away from solutionRots
    const tiles: OrbitlinkTile[][] = solvedTiles.map((row) => row.map((t) => ({ ...t })));
    const targetScrambleCount = Math.min(
      rotatableCoords.length,
      Math.max(4, Math.round(rotatableCoords.length * scrambleRatio)),
    );
    for (let i = rotatableCoords.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = rotatableCoords[i]!;
      rotatableCoords[i] = rotatableCoords[j]!;
      rotatableCoords[j] = tmp;
    }

    const scrambledKeys = new Set<string>();
    let scrambled = 0;

    // Force source tile unconnected on mid/master circuits so players genuinely build flow from 0
    if (forceUnconnectedSource) {
      const srcCell = tiles[source.r]?.[source.c];
      const srcSol = solutionRots[source.r]?.[source.c] ?? 0;
      if (srcCell && !srcCell.locked && srcCell.kind !== 'locked') {
        const disconnectingRots: number[] = [];
        for (let rTry = 0; rTry < 4; rTry++) {
          if (rTry === srcSol) continue;
          if (!hasOrbitlinkConnector({ ...srcCell, rot: rTry }, source.dir)) {
            disconnectingRots.push(rTry);
          }
        }
        if (disconnectingRots.length > 0) {
          srcCell.rot = disconnectingRots[Math.floor(rng() * disconnectingRots.length)]!;
          scrambledKeys.add(`${source.r},${source.c}`);
          scrambled++;
        }
      }
    }

    for (const item of rotatableCoords) {
      if (scrambled >= targetScrambleCount) break;
      const key = `${item.r},${item.c}`;
      if (scrambledKeys.has(key)) continue;
      const cell = tiles[item.r]![item.c]!;
      const maxSym = item.kind === 'straight' ? 2 : 4;
      const offset = maxSym === 2 ? 1 : 1 + Math.floor(rng() * 3);
      cell.rot = (cell.rot + offset) % 4;
      scrambledKeys.add(key);
      scrambled++;
    }

    // Ensure starting board is genuinely unsolved (and 0 energized if forceUnconnectedSource)
    if (forceUnconnectedSource) {
      const srcCell = tiles[source.r]?.[source.c];
      if (srcCell && hasOrbitlinkConnector(srcCell, source.dir)) {
        for (let rTry = 0; rTry < 4; rTry++) {
          if (!hasOrbitlinkConnector({ ...srcCell, rot: rTry }, source.dir)) {
            srcCell.rot = rTry;
            break;
          }
        }
      }
      if (computeOrbitlinkFlux(tiles, source, relay).energizedCount > 0) {
        continue;
      }
    } else if (computeOrbitlinkFlux(tiles, source, relay).isSolved) {
      const first = rotatableCoords[0]!;
      tiles[first.r]![first.c]!.rot = (tiles[first.r]![first.c]!.rot + 1) % 4;
    }

    const par = getOrbitlinkBakedDistance(tiles, solutionRots);
    if (par <= 0) continue;

    return {
      id,
      name: opts.name ?? circuitNames[(id - 1) % circuitNames.length] ?? `Circuit ${id}`,
      size,
      source,
      relay,
      par,
      tiles,
      solutionRots,
    };
  }

  // Deterministic fallback guaranteed valid 3x3 ring
  const fallbackTiles: OrbitlinkTile[][] = [
    [
      { kind: 'straight', rot: 0, locked: false },
      { kind: 'straight', rot: 1, locked: false },
      { kind: 'elbow', rot: 1, locked: false },
    ],
    [
      { kind: 'locked', rot: 0, locked: true },
      { kind: 'elbow', rot: 0, locked: false },
      { kind: 'elbow', rot: 3, locked: false },
    ],
    [
      { kind: 'locked', rot: 0, locked: true },
      { kind: 'elbow', rot: 0, locked: false },
      { kind: 'elbow', rot: 2, locked: false },
    ],
  ];
  const fallbackSolution = [
    [1, 1, 2],
    [0, 1, 3],
    [0, 0, 3],
  ];
  return {
    id,
    name: opts.name ?? `Circuit ${id}`,
    size: 3,
    source: { r: 0, c: 0, dir: 3 },
    relay: { r: 2, c: 2 },
    par: getOrbitlinkBakedDistance(fallbackTiles, fallbackSolution),
    tiles: fallbackTiles,
    solutionRots: fallbackSolution,
  };
}

/**
 * Exact O(N²) clockwise quarter-turn distance to the baked canonical solution.
 * Respects `straight` tile 180° rotational symmetry (mod 2).
 */
export function getOrbitlinkBakedDistance(
  grid: readonly (readonly OrbitlinkTile[])[],
  solutionRots: readonly (readonly number[])[],
): number {
  let total = 0;
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    const solRow = solutionRots[r];
    if (!row || !solRow) continue;
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      const sol = solRow[c];
      if (!cell || cell.locked || cell.kind === 'locked' || sol === undefined) continue;
      if (cell.kind === 'straight') {
        if (((cell.rot % 2) + 2) % 2 !== ((sol % 2) + 2) % 2) total += 1;
      } else {
        total += ((sol - cell.rot) % 4 + 4) % 4;
      }
    }
  }
  return total;
}

/**
 * Zero-solver O(N²) runtime hint powered by seed-time baked `solutionRots`.
 * Works from ANY board state (even 50 wrong taps off-path). Prioritizes mismatched
 * tiles adjacent to an already-energized cell so the hint visibly grows the flux.
 */
export function getOrbitlinkBakedHint(
  grid: readonly (readonly OrbitlinkTile[])[],
  source: { r: number; c: number; dir: number },
  relay: { r: number; c: number },
  solutionRots: readonly (readonly number[])[] | undefined | null,
): OrbitlinkRotationStep | null {
  if (!solutionRots || solutionRots.length !== grid.length) return null;
  const N = grid.length;
  const flux = computeOrbitlinkFlux(grid, source, relay);
  if (flux.isSolved) return null;

  let fallback: OrbitlinkRotationStep | null = null;
  let sourcePriority: OrbitlinkRotationStep | null = null;

  for (let r = 0; r < N; r++) {
    const row = grid[r];
    const solRow = solutionRots[r];
    if (!row || !solRow) continue;
    for (let c = 0; c < N; c++) {
      const cell = row[c];
      const sol = solRow[c];
      if (!cell || cell.locked || cell.kind === 'locked' || sol === undefined) continue;
      const matches =
        cell.kind === 'straight'
          ? ((cell.rot % 2) + 2) % 2 === ((sol % 2) + 2) % 2
          : ((cell.rot % 4) + 4) % 4 === ((sol % 4) + 4) % 4;
      if (matches) continue;

      const step: OrbitlinkRotationStep = { r, c, toRot: ((cell.rot + 1) % 4 + 4) % 4 };
      if (!fallback) fallback = step;
      if (r === source.r && c === source.c && !flux.energized[r]?.[c]) {
        sourcePriority = step;
      }

      // Prefer a mismatched tile adjacent to an already-energized conduit
      for (const dv of ORBITLINK_DIRS) {
        const nr = r + dv.dr;
        const nc = c + dv.dc;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && flux.energized[nr]?.[nc]) {
          return step;
        }
      }
    }
  }

  return sourcePriority ?? fallback;
}

const HANDCRAFTED_ORBITLINK_CIRCUITS: OrbitlinkCircuitSpec[] = [
  {
    id: 1,
    name: 'Pulse Bridge',
    size: 3,
    source: { r: 0, c: 0, dir: 3 },
    relay: { r: 2, c: 2 },
    par: 5,
    tiles: [
      [
        { kind: 'straight', rot: 0, locked: false },
        { kind: 'straight', rot: 1, locked: false },
        { kind: 'elbow', rot: 1, locked: false },
      ],
      [
        { kind: 'locked', rot: 0, locked: true },
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
      [
        { kind: 'locked', rot: 0, locked: true },
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
      ],
    ],
    solutionRots: [
      [1, 1, 2],
      [0, 1, 3],
      [0, 0, 3],
    ],
  },
  {
    id: 2,
    name: 'Violet Switchboard',
    size: 3,
    source: { r: 0, c: 0, dir: 0 },
    relay: { r: 2, c: 0 },
    par: 6,
    tiles: [
      [
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'straight', rot: 0, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
      ],
      [
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
        { kind: 'straight', rot: 1, locked: false },
      ],
      [
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
    ],
    solutionRots: [
      [0, 1, 2],
      [1, 3, 0],
      [0, 3, 3],
    ],
  },
  {
    id: 3,
    name: 'Amber Relay Matrix',
    size: 4,
    source: { r: 0, c: 0, dir: 3 },
    relay: { r: 3, c: 3 },
    par: 10,
    tiles: [
      [
        { kind: 'straight', rot: 0, locked: false },
        { kind: 'straight', rot: 1, locked: false },
        { kind: 'elbow', rot: 1, locked: false },
        { kind: 'locked', rot: 0, locked: true },
      ],
      [
        { kind: 'elbow', rot: 1, locked: false },
        { kind: 'elbow', rot: 1, locked: false },
        { kind: 'tee', rot: 0, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
      ],
      [
        { kind: 'straight', rot: 1, locked: false },
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
      [
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'straight', rot: 1, locked: false },
        { kind: 'straight', rot: 0, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
    ],
    solutionRots: [
      [1, 1, 2, 0],
      [1, 2, 0, 2],
      [0, 0, 3, 0],
      [0, 1, 1, 3],
    ],
  },
  {
    id: 4,
    name: 'Harmonic Core Grid',
    size: 4,
    source: { r: 0, c: 1, dir: 0 },
    relay: { r: 3, c: 2 },
    par: 10,
    tiles: [
      [
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'tee', rot: 3, locked: false },
        { kind: 'straight', rot: 1, locked: false },
        { kind: 'elbow', rot: 1, locked: false },
      ],
      [
        { kind: 'straight', rot: 0, locked: false },
        { kind: 'locked', rot: 0, locked: true },
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
      [
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
        { kind: 'elbow', rot: 2, locked: false },
      ],
      [
        { kind: 'locked', rot: 0, locked: true },
        { kind: 'elbow', rot: 0, locked: false },
        { kind: 'tee', rot: 3, locked: false },
        { kind: 'elbow', rot: 3, locked: false },
      ],
    ],
    solutionRots: [
      [1, 0, 1, 2],
      [0, 0, 1, 3],
      [0, 2, 3, 2],
      [0, 0, 3, 3],
    ],
  },
];

// Verify handcrafted solutionRots and build the 40-circuit progressive pack:
// - Circuits 1..4  : 3×3 Warmup (0–1 energized at start, par 4–7)
// - Circuits 5..20 : 4×4 Mid Sectors (source forced unconnected -> 0 energized, scramble 0.72 -> 0.88)
// - Circuits 21..40: 5×5 Master Sectors (source forced unconnected -> 0 energized, scramble 0.86 -> 0.96)
function buildOrbitlinkCircuitPack(): readonly OrbitlinkCircuitSpec[] {
  const byId = new Map<number, OrbitlinkCircuitSpec>();
  for (const c of HANDCRAFTED_ORBITLINK_CIRCUITS) {
    byId.set(c.id, c);
  }

  const circuits: OrbitlinkCircuitSpec[] = [];

  for (let id = 1; id <= 40; id++) {
    if (id <= 2) {
      const c = byId.get(id)!;
      const testGrid = c.tiles.map((row, r) =>
        row.map((t, col) => ({ ...t, rot: c.solutionRots![r]![col]! })),
      );
      if (c.solutionRots && computeOrbitlinkFlux(testGrid, c.source, c.relay).isSolved) {
        circuits.push({ ...c, par: getOrbitlinkBakedDistance(c.tiles, c.solutionRots) });
        continue;
      }
    }

    if (id <= 4) {
      circuits.push(
        generateVerifiedOrbitlinkCircuit({
          id,
          size: 3,
          seed: 2026121900 + id * 137,
          lockedCount: id === 3 ? 0 : 1,
          scrambleRatio: 0.56 + (id - 3) * 0.08,
          forceUnconnectedSource: id === 4,
        }),
      );
      continue;
    }

    if (id <= 20) {
      const progress = (id - 5) / 15;
      circuits.push(
        generateVerifiedOrbitlinkCircuit({
          id,
          size: 4,
          seed: 2026122100 + id * 179,
          lockedCount: id <= 8 ? 0 : id <= 14 ? 1 : 2,
          scrambleRatio: 0.72 + progress * 0.16,
          forceUnconnectedSource: true,
        }),
      );
      continue;
    }

    const progress = (id - 21) / 19;
    circuits.push(
      generateVerifiedOrbitlinkCircuit({
        id,
        size: 5,
        seed: 2026122300 + id * 211,
        lockedCount: id <= 26 ? 1 : id <= 33 ? 2 : 3,
        scrambleRatio: 0.86 + progress * 0.1,
        forceUnconnectedSource: true,
      }),
    );
  }

  return circuits;
}

export const ORBITLINK_CIRCUITS: readonly OrbitlinkCircuitSpec[] = buildOrbitlinkCircuitPack();

/**
 * @deprecated Offline validation & seeding helper ONLY — NEVER call in browser
 * render/move loops (causes UI freezes on 4×4/5×5 circuits). Use baked
 * `solutionRots` + `getOrbitlinkBakedHint` / `getOrbitlinkBakedDistance` instead.
 */
export function findOrbitlinkNextHint(
  grid: readonly (readonly OrbitlinkTile[])[],
  source: { r: number; c: number; dir: number },
  relay: { r: number; c: number },
  maxStates = 40000,
): OrbitlinkSolveResult {
  try {
    const N = grid.length;
    const rotList: { r: number; c: number; kind: OrbitlinkTileKind }[] = [];
    const initialRots: number[] = [];

    for (let r = 0; r < N; r++) {
      const row = grid[r];
      if (!row) continue;
      for (let c = 0; c < N; c++) {
        const t = row[c];
        if (t && !t.locked && t.kind !== 'locked') {
          rotList.push({ r, c, kind: t.kind });
          initialRots.push(((t.rot % 4) + 4) % 4);
        }
      }
    }

    const buildGridFromRots = (rots: readonly number[]): OrbitlinkTile[][] => {
      const copy = grid.map((row) => row.map((cell) => ({ ...cell })));
      for (let i = 0; i < rotList.length; i++) {
        const pos = rotList[i];
        const rot = rots[i];
        const cell = pos ? copy[pos.r]?.[pos.c] : undefined;
        if (cell && rot !== undefined) {
          cell.rot = rot;
        }
      }
      return copy;
    };

    const startStatus = computeOrbitlinkFlux(grid, source, relay);
    if (startStatus.isSolved) return { step: null, distance: 0 };

    const encode = (rots: readonly number[]): string => {
      let sig = '';
      for (let i = 0; i < rots.length; i++) {
        const item = rotList[i];
        const rot = rots[i] ?? 0;
        const norm = item?.kind === 'straight' ? rot % 2 : rot % 4;
        sig += norm;
      }
      return sig;
    };

    interface SearchNode {
      rots: number[];
      lastIdx: number;
      firstStep: OrbitlinkRotationStep | null;
      depth: number;
      score: number;
    }

    const visited = new Set<string>([encode(initialRots)]);
    const queue: SearchNode[] = [
      {
        rots: initialRots,
        lastIdx: 0,
        firstStep: null,
        depth: 0,
        score: (startStatus.totalConduits - startStatus.energizedCount) * 0.5,
      },
    ];

    while (queue.length > 0 && visited.size < maxStates) {
      let bestIdx = 0;
      for (let k = 1; k < queue.length; k++) {
        const qk = queue[k];
        const qb = queue[bestIdx];
        if (qk && qb && qk.score < qb.score) bestIdx = k;
      }
      const curr = queue[bestIdx];
      const tail = queue.pop();
      if (!curr) break;
      if (bestIdx < queue.length && tail) {
        queue[bestIdx] = tail;
      }

      for (let i = curr.lastIdx; i < rotList.length; i++) {
        const pos = rotList[i];
        if (!pos) continue;
        const nextRots = curr.rots.slice();
        const nextRot = ((nextRots[i] ?? 0) + 1) % 4;
        nextRots[i] = nextRot;
        const sig = encode(nextRots);
        if (visited.has(sig)) continue;
        visited.add(sig);

        const step: OrbitlinkRotationStep = curr.firstStep || { r: pos.r, c: pos.c, toRot: nextRot };
        const testGrid = buildGridFromRots(nextRots);
        const status = computeOrbitlinkFlux(testGrid, source, relay);
        if (status.isSolved) {
          return { step, distance: curr.depth + 1 };
        }
        const remaining = status.totalConduits - status.energizedCount;
        queue.push({
          rots: nextRots,
          lastIdx: i,
          firstStep: step,
          depth: curr.depth + 1,
          score: curr.depth + 1 + remaining * 0.45 - (status.connectedToRelay ? 0.5 : 0),
        });
      }
    }
  } catch {
    // Graceful fallback
  }
  return { step: null, distance: Infinity };
}

export function getDailyOrbitlinkCircuitIndex(dateStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % ORBITLINK_CIRCUITS.length;
}

export function computeOrbitlinkScore(moves: number, par: number, elapsedSeconds: number): number {
  const safeMoves = Math.max(1, moves);
  const parDiff = Math.max(0, safeMoves - par);
  const efficiencyBonus = Math.max(0, 500 - parDiff * 90);
  const speedBonus = Math.max(0, 350 - Math.round(Math.max(0, elapsedSeconds) * 2.5));
  return Math.min(1800, Math.round(950 + efficiencyBonus + speedBonus));
}
