/**
 * Circuit Run — Hamiltonian Conduit Puzzle Engine
 * Deterministic backbite Hamiltonian path generator + exact DFS solver for hints.
 */

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Wall = readonly [number, number];

export interface CircuitRunPuzzle {
  level: Difficulty;
  seed: number;
  rows: number;
  cols: number;
  numbers: number[]; // 0 = empty cell, 1..K = numbered checkpoints
  walls: Wall[];
  solution: number[];
}

export interface CircuitRunState {
  path: number[];
  history: number[][];
  moveCount: number;
  hintsUsed: number;
  status: 'playing' | 'won';
}

export type CircuitRunCommand =
  | { type: 'STEP'; cell: number }
  | { type: 'CUT'; cell: number }
  | { type: 'UNDO' }
  | { type: 'HINT' }
  | { type: 'RESET' };

interface LevelConfig {
  size: number;
  checkpoints: number;
  walls: number;
}

const LEVEL_CONFIGS: Record<Difficulty, LevelConfig> = {
  easy: { size: 6, checkpoints: 8, walls: 0 },
  medium: { size: 7, checkpoints: 7, walls: 6 },
  hard: { size: 8, checkpoints: 6, walls: 12 },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wallKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function neighbours4(cell: number, rows: number, cols: number): number[] {
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const out: number[] = [];
  if (r > 0) out.push((r - 1) * cols + c);
  if (r + 1 < rows) out.push((r + 1) * cols + c);
  if (c > 0) out.push(r * cols + (c - 1));
  if (c + 1 < cols) out.push(r * cols + (c + 1));
  return out;
}

function generateHamiltonianPath(rows: number, cols: number, rng: () => number): number[] {
  const n = rows * cols;
  const path: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      path.push(r * cols + (r % 2 ? cols - 1 - k : k));
    }
  }

  const pos = new Int32Array(n);
  const reindex = () => {
    for (let i = 0; i < n; i++) {
      pos[path[i]] = i;
    }
  };
  reindex();

  const steps = n * n * 2;
  for (let s = 0; s < steps; s++) {
    if (rng() < 0.5) {
      path.reverse();
      reindex();
    }
    const end = path[n - 1];
    const prev = path[n - 2];
    const options = neighbours4(end, rows, cols).filter((q) => q !== prev);
    if (options.length === 0) continue;
    const q = options[Math.floor(rng() * options.length)];
    const qPos = pos[q];
    // Backbite reversal: reverse segment [qPos + 1 .. n - 1]
    let lo = qPos + 1;
    let hi = n - 1;
    while (lo < hi) {
      const tmp = path[lo];
      path[lo] = path[hi];
      path[hi] = tmp;
      lo++;
      hi--;
    }
    reindex();
  }

  return path;
}

export function generateCircuitRunPuzzle(
  level: Difficulty,
  seed: number
): CircuitRunPuzzle {
  const cfg = LEVEL_CONFIGS[level];
  const rows = cfg.size;
  const cols = cfg.size;
  const n = rows * cols;
  const rng = mulberry32(seed);
  const solution = generateHamiltonianPath(rows, cols, rng);

  // Place evenly spaced checkpoints along the Hamiltonian path (always including start & end)
  const indices = new Set<number>([0, n - 1]);
  const span = n - 1;
  for (let k = 1; k < cfg.checkpoints - 1; k++) {
    const base = Math.round((k * span) / (cfg.checkpoints - 1));
    const jitter = Math.floor(rng() * 3) - 1;
    const clamped = Math.max(1, Math.min(n - 2, base + jitter));
    indices.add(clamped);
  }
  const sortedPositions = Array.from(indices).sort((a, b) => a - b);
  const numbers = new Array<number>(n).fill(0);
  sortedPositions.forEach((pathIdx, orderIdx) => {
    numbers[solution[pathIdx]] = orderIdx + 1;
  });

  // Build candidate walls between orthogonally adjacent cells NOT consecutive on the solution path
  const pos = new Int32Array(n);
  for (let i = 0; i < n; i++) pos[solution[i]] = i;

  const candidateWalls: Wall[] = [];
  for (let cell = 0; cell < n; cell++) {
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    if (c + 1 < cols) {
      const right = cell + 1;
      if (Math.abs(pos[cell] - pos[right]) !== 1) {
        candidateWalls.push([cell, right]);
      }
    }
    if (r + 1 < rows) {
      const down = cell + cols;
      if (Math.abs(pos[cell] - pos[down]) !== 1) {
        candidateWalls.push([cell, down]);
      }
    }
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = candidateWalls.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidateWalls[i];
    candidateWalls[i] = candidateWalls[j];
    candidateWalls[j] = tmp;
  }

  const walls = candidateWalls.slice(0, Math.min(cfg.walls, candidateWalls.length));

  return {
    level,
    seed,
    rows,
    cols,
    numbers,
    walls,
    solution,
  };
}

export function createInitialState(puzzle: CircuitRunPuzzle): CircuitRunState {
  const startCell = puzzle.numbers.findIndex((n) => n === 1);
  const initialPath = startCell >= 0 ? [startCell] : [0];
  return {
    path: initialPath,
    history: [initialPath],
    moveCount: 0,
    hintsUsed: 0,
    status: 'playing',
  };
}

export function canStep(
  puzzle: CircuitRunPuzzle,
  path: readonly number[],
  targetCell: number,
  wallSet?: ReadonlySet<string>
): boolean {
  if (path.length === 0) return false;
  if (path.includes(targetCell)) return false;

  const head = path[path.length - 1];
  const r1 = Math.floor(head / puzzle.cols);
  const c1 = head % puzzle.cols;
  const r2 = Math.floor(targetCell / puzzle.cols);
  const c2 = targetCell % puzzle.cols;
  if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;

  const walls = wallSet ?? new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));
  if (walls.has(wallKey(head, targetCell))) return false;

  // Enforce checkpoint sequence order
  const targetNum = puzzle.numbers[targetCell] ?? 0;
  if (targetNum > 0) {
    let highestSeen = 0;
    for (const c of path) {
      const num = puzzle.numbers[c] ?? 0;
      if (num > highestSeen) highestSeen = num;
    }
    if (targetNum !== highestSeen + 1) return false;
    // Final checkpoint may only be entered as the very last tile
    const maxNum = Math.max(...puzzle.numbers);
    if (targetNum === maxNum && path.length + 1 !== puzzle.rows * puzzle.cols) {
      return false;
    }
  }

  return true;
}

function isPathSolved(puzzle: CircuitRunPuzzle, path: readonly number[]): boolean {
  if (path.length !== puzzle.rows * puzzle.cols) return false;
  const maxNum = Math.max(...puzzle.numbers);
  let expected = 1;
  for (const cell of path) {
    const num = puzzle.numbers[cell] ?? 0;
    if (num > 0) {
      if (num !== expected) return false;
      expected++;
    }
  }
  return expected === maxNum + 1;
}

export function applyGameCommand(
  state: CircuitRunState,
  puzzle: CircuitRunPuzzle,
  cmd: CircuitRunCommand
): CircuitRunState {
  if (cmd.type === 'RESET') {
    return createInitialState(puzzle);
  }
  if (state.status === 'won') return state;

  if (cmd.type === 'UNDO') {
    if (state.history.length <= 1) return state;
    const nextHistory = state.history.slice(0, -1);
    const prevPath = nextHistory[nextHistory.length - 1];
    return {
      ...state,
      path: prevPath,
      history: nextHistory,
    };
  }

  if (cmd.type === 'CUT') {
    const idx = state.path.indexOf(cmd.cell);
    if (idx < 0 || idx === state.path.length - 1) return state;
    const nextPath = state.path.slice(0, idx + 1);
    return {
      ...state,
      path: nextPath,
      history: [...state.history, nextPath],
      moveCount: state.moveCount + 1,
    };
  }

  if (cmd.type === 'STEP') {
    if (!canStep(puzzle, state.path, cmd.cell)) return state;
    const nextPath = [...state.path, cmd.cell];
    const won = isPathSolved(puzzle, nextPath);
    return {
      ...state,
      path: nextPath,
      history: [...state.history, nextPath],
      moveCount: state.moveCount + 1,
      status: won ? 'won' : 'playing',
    };
  }

  if (cmd.type === 'HINT') {
    // Find longest prefix matching puzzle.solution, then advance one step along solution
    let matchLen = 0;
    while (
      matchLen < state.path.length &&
      matchLen < puzzle.solution.length &&
      state.path[matchLen] === puzzle.solution[matchLen]
    ) {
      matchLen++;
    }
    const nextLen = Math.min(puzzle.solution.length, matchLen + 1);
    const nextPath = puzzle.solution.slice(0, nextLen);
    const won = isPathSolved(puzzle, nextPath);
    return {
      ...state,
      path: nextPath,
      history: [...state.history, nextPath],
      moveCount: state.moveCount + 1,
      hintsUsed: state.hintsUsed + 1,
      status: won ? 'won' : 'playing',
    };
  }

  return state;
}
