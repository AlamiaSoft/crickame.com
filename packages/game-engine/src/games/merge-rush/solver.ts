import {
  applyMove,
  isSolved,
  legalMoves,
  neighbors,
} from './rules';
import {
  type Grid,
  type HintResult,
  type MergeRushPuzzle,
  type Move,
} from './types';

function isPow2(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

/** All non-empty cells must stay in one edge-connected group: empty cells never refill. */
export function connected(grid: Grid, rows: number, cols: number): boolean {
  let start = -1;
  let total = 0;
  for (let i = 0; i < grid.length; i++) {
    const val = grid[i];
    if (val !== undefined && val !== 0) {
      total++;
      if (start < 0) start = i;
    }
  }
  if (total <= 1) return true;
  const seen = new Uint8Array(grid.length);
  const stack = [start];
  seen[start] = 1;
  let count = 0;
  while (stack.length) {
    const i = stack.pop()!;
    count++;
    for (const j of neighbors(i, rows, cols)) {
      const neighborVal = grid[j];
      if (!seen[j] && neighborVal !== undefined && neighborVal !== 0) {
        seen[j] = 1;
        stack.push(j);
      }
    }
  }
  return count === total;
}

/**
 * The smallest numbers on the board can only ever change by merging with another
 * copy of themselves or with a wildcard. Grid graphs are bipartite, so by
 * Mendelsohn–Dulmage it is enough to saturate the min-cells of each checkerboard colour separately.
 */
export function minCellsCoverable(grid: Grid, min: number, rows: number, cols: number): boolean {
  const isPartner = (j: number) => {
    const val = grid[j];
    return val !== undefined && (val === min || val < 0);
  };
  for (const colour of [0, 1]) {
    const side: number[] = [];
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === min && (Math.floor(i / cols) + (i % cols)) % 2 === colour) side.push(i);
    }
    const matchOf = new Map<number, number>();
    const tryAugment = (a: number, seen: Set<number>): boolean => {
      for (const b of neighbors(a, rows, cols)) {
        if (!isPartner(b) || seen.has(b)) continue;
        seen.add(b);
        const cur = matchOf.get(b);
        if (cur === undefined || tryAugment(cur, seen)) {
          matchOf.set(b, a);
          return true;
        }
      }
      return false;
    };
    for (const a of side) if (!tryAugment(a, new Set())) return false;
  }
  return true;
}

/** Fast impossibility check. Values never shrink and empty cells never refill. */
export function hopeless(grid: Grid, rows: number, cols: number): boolean {
  if (!connected(grid, rows, cols)) return true;
  let pieces = 0;
  let wilds = 0;
  let sum = 0;
  let min = Infinity;
  for (const c of grid) {
    if (c === undefined || c === 0) continue;
    pieces++;
    if (c < 0) wilds++;
    else {
      sum += c;
      if (c < min) min = c;
    }
  }
  if (pieces <= 1) return wilds > 0; // a lone wildcard is not a win
  if (wilds === pieces) return true;

  // A number whose neighbours are all bigger plain numbers is frozen forever.
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (v === undefined || v === 0) continue;
    let ok = false;
    for (const j of neighbors(i, rows, cols)) {
      const u = grid[j];
      if (u === undefined || u === 0) continue;
      if (v < 0 ? u > 0 : u < 0 || u <= v) {
        ok = true;
        break;
      }
    }
    if (!ok) return true;
  }

  if (wilds === 0) {
    // Only equal merges remain: every value must be sum / 2^k.
    for (const c of grid) {
      if (c !== undefined && c > 0 && (sum % c !== 0 || !isPow2(sum / c))) return true;
    }
  }
  if (min !== Infinity && !minCellsCoverable(grid, min, rows, cols)) return true;
  return false;
}

/** Compact state key: one UTF-16 character per cell. */
export function keyOf(g: Grid): string {
  let s = '';
  for (let i = 0; i < g.length; i++) {
    const val = g[i] ?? 0;
    s += String.fromCharCode(val + 256);
  }
  return s;
}

export type SolveResult =
  | { status: 'solved'; moves: Move[] }
  | { status: 'unsolvable' }
  | { status: 'timeout' };

/**
 * Depth-first search with dead state memoization. Moves from cells with fewer
 * live neighbours are tried first.
 */
export function solve(
  grid: Grid,
  rows: number,
  cols: number,
  maxNodes = 400_000,
  dead?: Set<string>,
): SolveResult {
  const failed = dead ?? new Set<string>();
  let nodes = 0;
  const path: Move[] = [];

  const liveNeighbours = (g: Grid, i: number) => {
    let n = 0;
    for (const j of neighbors(i, rows, cols)) {
      const v = g[j];
      if (v !== undefined && v !== 0) n++;
    }
    return n;
  };

  const dfs = (g: Grid): boolean | 'timeout' => {
    if (isSolved(g)) return true;
    if (++nodes > maxNodes) return 'timeout';
    const key = keyOf(g);
    if (failed.has(key)) return false;
    if (hopeless(g, rows, cols)) {
      failed.add(key);
      return false;
    }
    const moves = legalMoves(g, rows, cols);
    const rank = (m: Move) => {
      const gFrom = g[m.from] ?? 0;
      const gTo = g[m.to] ?? 0;
      const a = gFrom > 0 ? gFrom : gTo;
      return a * 8 + liveNeighbours(g, m.from);
    };
    moves.sort((a, b) => rank(a) - rank(b));
    for (const m of moves) {
      const next = applyMove(g, m);
      path.push(m);
      const r = dfs(next);
      if (r === true) return true;
      path.pop();
      if (r === 'timeout') return 'timeout';
    }
    failed.add(key);
    return false;
  };

  const r = dfs(grid);
  if (r === true) return { status: 'solved', moves: path.slice() };
  if (r === 'timeout') return { status: 'timeout' };
  return { status: 'unsolvable' };
}

/**
 * Find the latest position in the player's history that can still be solved, and
 * the next merge from there. `rewindTo` is the index of that position in `states`.
 */
export function findHintStates(
  puzzle: Pick<MergeRushPuzzle, 'rows' | 'cols' | 'grid' | 'solution'>,
  states: Grid[],
): HintResult {
  const { rows, cols } = puzzle;
  const known = new Map<string, number>();
  let g = puzzle.grid;
  puzzle.solution.forEach((m, k) => {
    known.set(keyOf(g), k);
    g = applyMove(g, m);
  });

  const dead = new Set<string>();
  for (let k = states.length - 1; k >= 0; k--) {
    const curGrid = states[k];
    if (!curGrid) continue;
    if (isSolved(curGrid)) continue;
    const idx = known.get(keyOf(curGrid));
    if (idx !== undefined && puzzle.solution[idx]) {
      return { rewindTo: k, move: puzzle.solution[idx]! };
    }
    const budget = k === states.length - 1 ? 150_000 : 40_000;
    const r = solve(curGrid, rows, cols, budget, dead);
    if (r.status === 'solved' && r.moves.length && r.moves[0]) {
      return { rewindTo: k, move: r.moves[0] };
    }
  }
  const fallbackMove = puzzle.solution[0] ?? { from: 0, to: 1 };
  return { rewindTo: 0, move: fallbackMove };
}
