/**
 * GridLock Isometric 3D — Pure Domain Logic & Offline BFS Validator
 *
 * 3D sliding-block puzzle: clear blockers and slide the glowing cyan Key Cube
 * onto the golden Exit Pad in minimum moves.
 *
 * ZERO-RUNTIME-SOLVER ARCHITECTURE:
 * - Every level ships with seed-time baked `solution[]` & `par`.
 * - Runtime hints & move feedback use `getGridlockIsoBakedHint` (strict O(solution.length * blocks.length)).
 * - `solveGridlockIsoBFS` & `validateGridlockIsoLevel` are strictly for offline seeding & Vitest validation.
 */

import { GENERATED_GRIDLOCK_ISO_LEVELS } from './levels-data';

export type GridlockIsoBlockType = 'key' | 'royal' | 'violet' | 'cyan' | 'amber';

export interface GridlockIsoBlock {
  id: string;
  type: GridlockIsoBlockType;
  r: number;
  c: number;
  w: number;
  h: number;
}

export interface GridlockIsoMove {
  blockId: string;
  toR: number;
  toC: number;
}

export interface GridlockIsoHistoryEntry {
  blockId: string;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
}

export interface GridlockIsoLevel {
  id: number;
  name: string;
  size: number;
  exit: { r: number; c: number };
  par: number;
  blocks: GridlockIsoBlock[];
  solution: GridlockIsoMove[];
}

export interface GridlockIsoValidMove {
  r: number;
  c: number;
  steps: number;
}

export interface GridlockIsoSolveResult {
  distance: number;
  firstMove: GridlockIsoMove | null;
  solution?: GridlockIsoMove[];
}

export interface GridlockIsoBakedHintResult {
  move: GridlockIsoMove | null;
  isUndo: boolean;
  onPathDistance: number | null;
}

const HANDCRAFTED_GRIDLOCK_ISO_LEVELS: readonly GridlockIsoLevel[] = [
  {
    id: 1,
    name: 'Icon Core',
    size: 3,
    exit: { r: 2, c: 2 },
    par: 8,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'b1', type: 'royal', r: 1, c: 0, w: 1, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 0, w: 1, h: 1 },
      { id: 'b3', type: 'violet', r: 0, c: 1, w: 1, h: 1 },
      { id: 'b4', type: 'cyan', r: 0, c: 2, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 2, c: 1, w: 2, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 1, toC: 1 },
      { blockId: 'key', toR: 1, toC: 0 },
      { blockId: 'b3', toR: 0, toC: 0 },
      { blockId: 'b1', toR: 0, toC: 1 },
      { blockId: 'key', toR: 1, toC: 2 },
      { blockId: 'b2', toR: 1, toC: 0 },
      { blockId: 'amb1', toR: 2, toC: 0 },
      { blockId: 'key', toR: 2, toC: 2 },
    ],
  },
  {
    id: 2,
    name: 'Twin Shift',
    size: 4,
    exit: { r: 3, c: 3 },
    par: 5,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 1, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'vio1', toR: 0, toC: 2 },
      { blockId: 'b2', toR: 2, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
    ],
  },
  {
    id: 3,
    name: 'Prism Lock',
    size: 4,
    exit: { r: 3, c: 2 },
    par: 9,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 1, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 2, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 0, w: 1, h: 1 },
      { id: 'b3', type: 'royal', r: 0, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 2, toC: 1 },
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'amb2', toR: 3, toC: 0 },
      { blockId: 'b3', toR: 2, toC: 3 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'vio1', toR: 0, toC: 2 },
      { blockId: 'b3', toR: 2, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
      { blockId: 'key', toR: 3, toC: 2 },
    ],
  },
  {
    id: 4,
    name: 'Orbital Cross',
    size: 4,
    exit: { r: 3, c: 3 },
    par: 14,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 1, w: 1, h: 2 },
      { id: 'amb1', type: 'amber', r: 2, c: 0, w: 2, h: 1 },
      { id: 'b1', type: 'cyan', r: 1, c: 2, w: 1, h: 1 },
      { id: 'vio2', type: 'violet', r: 1, c: 3, w: 1, h: 2 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'royal', r: 0, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'key', toR: 1, toC: 0 },
      { blockId: 'amb2', toR: 3, toC: 2 },
      { blockId: 'b2', toR: 0, toC: 2 },
      { blockId: 'vio2', toR: 0, toC: 3 },
      { blockId: 'amb1', toR: 2, toC: 2 },
      { blockId: 'vio1', toR: 2, toC: 1 },
      { blockId: 'b2', toR: 0, toC: 0 },
      { blockId: 'b1', toR: 0, toC: 2 },
      { blockId: 'key', toR: 1, toC: 2 },
      { blockId: 'vio1', toR: 0, toC: 1 },
      { blockId: 'amb1', toR: 2, toC: 0 },
      { blockId: 'amb2', toR: 3, toC: 0 },
      { blockId: 'key', toR: 3, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
    ],
  },
  {
    id: 5,
    name: 'Grand Gridlock',
    size: 5,
    exit: { r: 4, c: 4 },
    par: 8,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 1, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 2, c: 2, w: 2, h: 1 },
      { id: 'vio2', type: 'violet', r: 1, c: 4, w: 1, h: 2 },
      { id: 'b2', type: 'cyan', r: 3, c: 0, w: 1, h: 1 },
      { id: 'amb3', type: 'amber', r: 3, c: 2, w: 2, h: 1 },
      { id: 'b3', type: 'royal', r: 4, c: 1, w: 1, h: 1 },
      { id: 'b4', type: 'cyan', r: 4, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 3, toC: 1 },
      { blockId: 'amb2', toR: 2, toC: 0 },
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'key', toR: 2, toC: 3 },
      { blockId: 'vio2', toR: 0, toC: 4 },
      { blockId: 'key', toR: 2, toC: 4 },
      { blockId: 'key', toR: 4, toC: 4 },
    ],
  },
];

export const GRIDLOCK_ISO_LEVELS: readonly GridlockIsoLevel[] = [
  ...HANDCRAFTED_GRIDLOCK_ISO_LEVELS,
  ...GENERATED_GRIDLOCK_ISO_LEVELS,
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

const GRIDLOCK_LEVEL_NAMES = [
  'Vector Gate',
  'Azure Vault',
  'Cobalt Shift',
  'Nebula Lock',
  'Ion Corridor',
  'Prism Array',
  'Cipher Deck',
  'Helix Chamber',
  'Pulse Matrix',
  'Quasar Maze',
  'Orbit Vault',
  'Zenith Grid',
  'Drift Core',
  'Aether Lock',
  'Hyperion Core',
];

/**
 * Deterministic offline GridLock Isometric level generator.
 * Builds non-overlapping blocks with a mix of `1×1` cubes and `2×1` / `1×2` sliders,
 * verifies exact shortest-path solvability via `solveGridlockIsoBFS`, and bakes
 * both `par` and the full `solution[]` move sequence for zero-solver runtime play.
 */
export function generateVerifiedGridlockIsoLevel(opts: {
  id: number;
  name?: string;
  size: 4 | 5 | 6;
  seed: number;
  minPar?: number;
  maxPar?: number;
}): GridlockIsoLevel {
  const { id, size } = opts;
  const minPar = opts.minPar ?? (size === 4 ? 5 : size === 5 ? 6 : 6);
  const maxPar = opts.maxPar ?? (size === 4 ? 14 : size === 5 ? 16 : 18);
  const rng = mulberry32(opts.seed ^ Math.imul(id, 2654435761));
  const maxStates = size === 4 ? 35000 : size === 5 ? 25000 : 16000;

  let bestCandidate: GridlockIsoLevel | null = null;
  let bestScore = -1;

  for (let attempt = 0; attempt < 90; attempt++) {
    const exit =
      attempt % 3 === 0
        ? { r: size - 1, c: size - 1 }
        : attempt % 3 === 1
          ? { r: size - 1, c: Math.max(1, size - 2) }
          : { r: Math.max(1, size - 2), c: size - 1 };

    const keyR = rng() < 0.65 ? 0 : 1;
    const keyC = rng() < 0.65 ? 0 : 1;
    if (keyR === exit.r && keyC === exit.c) continue;

    const blocks: GridlockIsoBlock[] = [
      { id: 'key', type: 'key', r: keyR, c: keyC, w: 1, h: 1 },
    ];
    const occ: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
    occ[keyR]![keyC] = true;

    const canPlace = (r: number, c: number, w: number, h: number): boolean => {
      if (r < 0 || c < 0 || r + h > size || c + w > size) return false;
      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          if (occ[r + dr]![c + dc]) return false;
        }
      }
      return true;
    };
    const mark = (r: number, c: number, w: number, h: number): void => {
      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          occ[r + dr]![c + dc] = true;
        }
      }
    };

    const targetAmb = size === 4 ? 2 : 3;
    const targetVio = size === 4 ? 2 : 3;
    const targetSingles = size === 4 ? 2 : size === 5 ? 3 : 4;

    let ambCount = 0;
    let vioCount = 0;
    let singleCount = 0;

    // Place horizontal amber sliders (2x1)
    for (let tries = 0; tries < 20 && ambCount < targetAmb; tries++) {
      const r = Math.floor(rng() * size);
      const c = Math.floor(rng() * (size - 1));
      if (canPlace(r, c, 2, 1)) {
        ambCount++;
        mark(r, c, 2, 1);
        blocks.push({ id: `amb${ambCount}`, type: 'amber', r, c, w: 2, h: 1 });
      }
    }

    // Place vertical violet sliders (1x2)
    for (let tries = 0; tries < 20 && vioCount < targetVio; tries++) {
      const r = Math.floor(rng() * (size - 1));
      const c = Math.floor(rng() * size);
      if (canPlace(r, c, 1, 2)) {
        vioCount++;
        mark(r, c, 1, 2);
        blocks.push({ id: `vio${vioCount}`, type: 'violet', r, c, w: 1, h: 2 });
      }
    }

    // Place 1x1 royal / cyan blockers
    for (let tries = 0; tries < 25 && singleCount < targetSingles; tries++) {
      const r = Math.floor(rng() * size);
      const c = Math.floor(rng() * size);
      if (canPlace(r, c, 1, 1)) {
        singleCount++;
        mark(r, c, 1, 1);
        blocks.push({
          id: `b${singleCount}`,
          type: singleCount % 2 === 1 ? 'royal' : 'cyan',
          r,
          c,
          w: 1,
          h: 1,
        });
      }
    }

    // Require exit cell not trivially reachable in 1-2 moves
    const solved = solveGridlockIsoBFS(size, exit, blocks, maxStates);
    if (!Number.isFinite(solved.distance) || !solved.solution || solved.solution.length === 0) {
      continue;
    }

    const level: GridlockIsoLevel = {
      id,
      name: opts.name ?? GRIDLOCK_LEVEL_NAMES[(id - 6 + 60) % GRIDLOCK_LEVEL_NAMES.length] ?? `Sector ${id}`,
      size,
      exit,
      par: solved.distance,
      blocks,
      solution: solved.solution,
    };

    if (solved.distance >= minPar && solved.distance <= maxPar) {
      return level;
    }

    if (solved.distance >= 4 && solved.distance > bestScore) {
      bestScore = solved.distance;
      bestCandidate = level;
    }
  }

  if (bestCandidate) return bestCandidate;

  // Deterministic guaranteed-valid fallback cloned from Twin Shift with offset exit
  const base = HANDCRAFTED_GRIDLOCK_ISO_LEVELS[1]!;
  return {
    ...base,
    id,
    name: opts.name ?? `Vector Gate ${id}`,
    blocks: base.blocks.map((b) => ({ ...b })),
    solution: base.solution.map((s) => ({ ...s })),
  };
}

export function solveGridlockIsoBFS(
  gridSize: number,
  exitPos: { r: number; c: number },
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
  maxStates = 60000,
): GridlockIsoSolveResult {
  try {
    const keyIdx = blocks.findIndex((b) => b.type === 'key');
    if (keyIdx === -1) return { distance: Infinity, firstMove: null, solution: [] };

    const encode = (coords: readonly { r: number; c: number }[]): string => {
      let s = '';
      for (let i = 0; i < coords.length; i++) {
        const pt = coords[i];
        if (!pt) continue;
        s += `${pt.r},${pt.c};`;
      }
      return s;
    };

    const startCoords = blocks.map((b) => ({ r: b.r, c: b.c }));
    const startKey = startCoords[keyIdx];
    if (startKey && startKey.r === exitPos.r && startKey.c === exitPos.c) {
      return { distance: 0, firstMove: null, solution: [] };
    }

    interface QueueNode {
      coords: { r: number; c: number }[];
      parentIdx: number;
      move: GridlockIsoMove | null;
      firstMove: GridlockIsoMove | null;
      depth: number;
    }

    const visited = new Set<string>([encode(startCoords)]);
    const queue: QueueNode[] = [
      { coords: startCoords, parentIdx: -1, move: null, firstMove: null, depth: 0 },
    ];
    let head = 0;
    const occ: number[][] = Array.from({ length: gridSize }, () => Array<number>(gridSize).fill(-1));

    const reconstruct = (parentIdx: number, finalMove: GridlockIsoMove): GridlockIsoMove[] => {
      const path: GridlockIsoMove[] = [finalMove];
      let idx = parentIdx;
      while (idx > 0) {
        const node = queue[idx];
        if (!node || !node.move) break;
        path.push(node.move);
        idx = node.parentIdx;
      }
      path.reverse();
      return path;
    };

    while (head < queue.length && visited.size < maxStates) {
      const currIdx = head;
      const curr = queue[head++];
      if (!curr) break;

      for (let r = 0; r < gridSize; r++) {
        const row = occ[r];
        if (!row) continue;
        for (let c = 0; c < gridSize; c++) row[c] = -1;
      }
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const pos = curr.coords[i];
        if (!b || !pos) continue;
        for (let dr = 0; dr < b.h; dr++) {
          const row = occ[pos.r + dr];
          if (!row) continue;
          for (let dc = 0; dc < b.w; dc++) {
            row[pos.c + dc] = i;
          }
        }
      }

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const pos = curr.coords[i];
        if (!b || !pos) continue;
        const allowR = (b.w === 1 && b.h === 1) || b.h > 1;
        const allowC = (b.w === 1 && b.h === 1) || b.w > 1;
        const dirs: [number, number][] = [];
        if (allowR) dirs.push([-1, 0], [1, 0]);
        if (allowC) dirs.push([0, -1], [0, 1]);

        for (const [dr, dc] of dirs) {
          for (let step = 1; step < gridSize; step++) {
            const nr = pos.r + dr * step;
            const nc = pos.c + dc * step;
            if (nr < 0 || nc < 0 || nr + b.h > gridSize || nc + b.w > gridSize) break;

            let blocked = false;
            for (let rr = 0; rr < b.h; rr++) {
              const row = occ[nr + rr];
              if (!row) {
                blocked = true;
                break;
              }
              for (let cc = 0; cc < b.w; cc++) {
                const cellOcc = row[nc + cc];
                if (cellOcc !== -1 && cellOcc !== i) {
                  blocked = true;
                  break;
                }
              }
              if (blocked) break;
            }
            if (blocked) break;

            const thisMove: GridlockIsoMove = { blockId: b.id, toR: nr, toC: nc };
            const firstMove = curr.firstMove || thisMove;
            if (i === keyIdx && nr === exitPos.r && nc === exitPos.c) {
              return {
                distance: curr.depth + 1,
                firstMove,
                solution: reconstruct(currIdx, thisMove),
              };
            }

            const nextCoords = curr.coords.map((p, idx) => (idx === i ? { r: nr, c: nc } : p));
            const sig = encode(nextCoords);
            if (!visited.has(sig)) {
              visited.add(sig);
              queue.push({
                coords: nextCoords,
                parentIdx: currIdx,
                move: thisMove,
                firstMove,
                depth: curr.depth + 1,
              });
            }
          }
        }
      }
    }
  } catch {
    // Graceful fallback if malformed geometry is passed
  }
  return { distance: Infinity, firstMove: null, solution: [] };
}

export function validateGridlockIsoLevel(lvl: GridlockIsoLevel): boolean {
  if (!lvl || !Array.isArray(lvl.blocks) || lvl.blocks.length === 0) return false;
  const keyBlock = lvl.blocks.find((b) => b.type === 'key');
  if (!keyBlock) return false;
  for (const b of lvl.blocks) {
    if (b.r < 0 || b.c < 0 || b.r + b.h > lvl.size || b.c + b.w > lvl.size) return false;
  }
  const res = solveGridlockIsoBFS(lvl.size, lvl.exit, lvl.blocks, 60000);
  return Number.isFinite(res.distance) && res.distance > 0;
}

export function isGridlockIsoAreaFree(
  gridSize: number,
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'>[],
  r: number,
  c: number,
  w: number,
  h: number,
  ignoreId: string,
): boolean {
  if (r < 0 || c < 0 || r + h > gridSize || c + w > gridSize) return false;
  for (const b of blocks) {
    if (b.id === ignoreId) continue;
    const overlapR = r < b.r + b.h && r + h > b.r;
    const overlapC = c < b.c + b.w && c + w > b.c;
    if (overlapR && overlapC) return false;
  }
  return true;
}

export function getGridlockIsoValidMoves(
  gridSize: number,
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'>[],
  block: Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'> | undefined,
): GridlockIsoValidMove[] {
  if (!block) return [];
  const moves: GridlockIsoValidMove[] = [];
  const is1x1 = block.w === 1 && block.h === 1;
  const allowRow = is1x1 || block.h > 1;
  const allowCol = is1x1 || block.w > 1;

  const dirs: [number, number][] = [];
  if (allowRow) dirs.push([-1, 0], [1, 0]);
  if (allowCol) dirs.push([0, -1], [0, 1]);

  for (const [dr, dc] of dirs) {
    for (let step = 1; step < gridSize; step++) {
      const nr = block.r + dr * step;
      const nc = block.c + dc * step;
      if (isGridlockIsoAreaFree(gridSize, blocks, nr, nc, block.w, block.h, block.id)) {
        moves.push({ r: nr, c: nc, steps: step });
      } else {
        break;
      }
    }
  }
  return moves;
}

/**
 * Strict Zero-Solver runtime hint & distance lookup powered by seed-time baked `lvl.solution`.
 * Complexity: O(solution.length * blocks.length) — zero BFS/search ever executes in the browser.
 *
 * - If current board matches any state on `lvl.solution`, returns the exact next optimal move
 *   (`isUndo: false`) and exact remaining `onPathDistance`.
 * - If off-path and `history` is non-empty, returns the reverse of the most recent move
 *   (`isUndo: true`, `onPathDistance: null`) so players can cleanly step back onto the optimal route.
 */
export function getGridlockIsoBakedHint(
  lvl: GridlockIsoLevel,
  blocksSnapshot: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
  history: readonly GridlockIsoHistoryEntry[] = [],
): GridlockIsoBakedHintResult {
  if (lvl.solution && lvl.solution.length > 0) {
    const sim = lvl.blocks.map((b) => ({ id: b.id, r: b.r, c: b.c }));
    const matches = (): boolean =>
      sim.every((sb) => {
        const cur = blocksSnapshot.find((cb) => cb.id === sb.id);
        return Boolean(cur && cur.r === sb.r && cur.c === sb.c);
      });

    if (matches()) {
      return {
        move: lvl.solution[0] ?? null,
        isUndo: false,
        onPathDistance: lvl.solution.length,
      };
    }

    for (let k = 0; k < lvl.solution.length; k++) {
      const step = lvl.solution[k];
      if (!step) continue;
      const target = sim.find((sb) => sb.id === step.blockId);
      if (target) {
        target.r = step.toR;
        target.c = step.toC;
      }
      if (matches()) {
        const nextStep = lvl.solution[k + 1] ?? null;
        return {
          move: nextStep,
          isUndo: false,
          onPathDistance: lvl.solution.length - (k + 1),
        };
      }
    }
  }

  if (history.length > 0) {
    const last = history[history.length - 1]!;
    return {
      move: { blockId: last.blockId, toR: last.fromR, toC: last.fromC },
      isUndo: true,
      onPathDistance: null,
    };
  }

  return { move: null, isUndo: false, onPathDistance: null };
}

/**
 * @deprecated Offline validation & Vitest helper ONLY — never call in browser loops.
 * Use `getGridlockIsoBakedHint(lvl, blocks, history)` instead.
 */
export function getGridlockIsoOptimalDistance(
  lvl: GridlockIsoLevel,
  blocksSnapshot: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
): number {
  const baked = getGridlockIsoBakedHint(lvl, blocksSnapshot);
  if (baked.onPathDistance !== null) return baked.onPathDistance;
  return solveGridlockIsoBFS(lvl.size, lvl.exit, blocksSnapshot, 60000).distance;
}

/**
 * @deprecated Offline validation & Vitest helper ONLY — never call in browser loops.
 * Use `getGridlockIsoBakedHint(lvl, blocks, history)` instead.
 */
export function getGridlockIsoNextHint(
  lvl: GridlockIsoLevel,
  blocksSnapshot: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
): GridlockIsoMove | null {
  const solved = solveGridlockIsoBFS(lvl.size, lvl.exit, blocksSnapshot, 60000);
  if (solved.firstMove) return solved.firstMove;
  return getGridlockIsoBakedHint(lvl, blocksSnapshot).move;
}

export function getDailyGridlockIsoLevelIndex(dateStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % GRIDLOCK_ISO_LEVELS.length;
}

export function computeGridlockIsoScore(moves: number, par: number, elapsedSeconds: number): number {
  const safeMoves = Math.max(1, moves);
  const parDiff = Math.max(0, safeMoves - par);
  const efficiencyBonus = Math.max(0, 600 - parDiff * 110);
  const speedBonus = Math.max(0, 350 - Math.round(Math.max(0, elapsedSeconds) * 2.5));
  return Math.min(2000, Math.round(1050 + efficiencyBonus + speedBonus));
}
