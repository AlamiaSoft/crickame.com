/**
 * Orbitlink — Planar 2.5D Hybrid Circuit Puzzle Engine & Bounded BFS Solver
 *
 * Rotate circuit conduit tiles inside the Cosmic Obsidian orbital matrix until
 * 100% of active conduits are energized from the cyan Feed Source and link
 * seamlessly into the golden Amber Relay.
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

export const ORBITLINK_CIRCUITS: readonly OrbitlinkCircuitSpec[] = [
  {
    id: 1,
    name: 'Pulse Bridge',
    size: 3,
    source: { r: 0, c: 0, dir: 3 },
    relay: { r: 2, c: 2 },
    par: 4,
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
  },
  {
    id: 2,
    name: 'Violet Switchboard',
    size: 3,
    source: { r: 0, c: 0, dir: 0 },
    relay: { r: 2, c: 0 },
    par: 5,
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
  },
  {
    id: 3,
    name: 'Amber Relay Matrix',
    size: 4,
    source: { r: 0, c: 0, dir: 3 },
    relay: { r: 3, c: 3 },
    par: 6,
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
  },
  {
    id: 4,
    name: 'Harmonic Core Grid',
    size: 4,
    source: { r: 0, c: 1, dir: 0 },
    relay: { r: 3, c: 2 },
    par: 7,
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
  },
];

export function getOrbitlinkConnectors(kind: OrbitlinkTileKind, rot: number): number[] {
  const r = ((rot % 4) + 4) % 4;
  if (kind === 'straight') return [r, (r + 2) % 4];
  if (kind === 'elbow') return [r, (r + 1) % 4];
  if (kind === 'tee') return [r, (r + 1) % 4, (r + 3) % 4];
  return [];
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

    // Best-first A* using commutative tile-index ordering + energization progress heuristic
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
  const efficiencyBonus = Math.max(0, 550 - parDiff * 85);
  const speedBonus = Math.max(0, 300 - Math.round(Math.max(0, elapsedSeconds) * 2));
  return Math.min(1800, Math.round(950 + efficiencyBonus + speedBonus));
}
