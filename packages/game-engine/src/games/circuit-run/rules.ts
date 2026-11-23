import type {
  CircuitRunCommand,
  CircuitRunPuzzle,
  CircuitRunState,
  HintResult,
  Problem,
} from './types';

export const wallKey = (a: number, b: number): string =>
  a < b ? `${a}-${b}` : `${b}-${a}`;

export function neighbours4(cell: number, rows: number, cols: number): number[] {
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const res: number[] = [];
  if (r > 0) res.push((r - 1) * cols + c);
  if (r + 1 < rows) res.push((r + 1) * cols + c);
  if (c > 0) res.push(r * cols + (c - 1));
  if (c + 1 < cols) res.push(r * cols + (c + 1));
  return res;
}

export function createInitialState(puzzle: CircuitRunPuzzle): CircuitRunState {
  const start = puzzle.numbers.indexOf(1);
  const initialPath = start >= 0 ? [start] : [0];
  return {
    path: initialPath,
    history: [initialPath.slice()],
    status: 'playing',
    moveCount: 0,
    hintsUsed: 0,
    score: 0,
  };
}

export function lastNumber(puzzle: CircuitRunPuzzle): number {
  return Math.max(...puzzle.numbers);
}

/** Next checkpoint number the path must reach */
export function nextNumber(puzzle: CircuitRunPuzzle, path: number[]): number {
  let next = 1;
  for (const c of path) {
    if (puzzle.numbers[c] === next) {
      next++;
    }
  }
  return next;
}

/** Can the current path head step onto target cell? */
export function canStep(
  puzzle: CircuitRunPuzzle,
  path: number[],
  cell: number,
  walls: Set<string>
): boolean {
  if (path.length === 0) return false;
  const head = path[path.length - 1] ?? 0;
  const hr = Math.floor(head / puzzle.cols);
  const hc = head % puzzle.cols;
  const r = Math.floor(cell / puzzle.cols);
  const c = cell % puzzle.cols;

  // Must be orthogonally adjacent
  if (Math.abs(hr - r) + Math.abs(hc - c) !== 1) return false;

  // Cannot cross a wall
  if (walls.has(wallKey(head, cell))) return false;

  // Cannot revisit an already visited cell
  if (path.includes(cell)) return false;

  const K = lastNumber(puzzle);
  // If head is on K and nextNumber is past K, puzzle cannot continue
  if (puzzle.numbers[head] === K && nextNumber(puzzle, path) > K) return false;

  const targetCheckpoint = puzzle.numbers[cell] ?? 0;
  if (targetCheckpoint > 0 && targetCheckpoint !== nextNumber(puzzle, path)) {
    return false;
  }

  return true;
}

export function isSolved(puzzle: CircuitRunPuzzle, path: number[]): boolean {
  const n = puzzle.rows * puzzle.cols;
  if (path.length !== n) return false;
  if (new Set(path).size !== n) return false;

  const walls = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));
  let next = 1;

  for (let i = 0; i < n; i++) {
    const c = path[i];
    if (c === undefined) return false;

    if (i > 0) {
      const prev = path[i - 1];
      if (prev === undefined) return false;
      const dist =
        Math.abs(Math.floor(prev / puzzle.cols) - Math.floor(c / puzzle.cols)) +
        Math.abs((prev % puzzle.cols) - (c % puzzle.cols));
      if (dist !== 1 || walls.has(wallKey(prev, c))) return false;
    }

    const checkpoint = puzzle.numbers[c] ?? 0;
    if (checkpoint > 0) {
      if (checkpoint !== next) return false;
      next++;
    }
  }

  const lastCell = path[n - 1];
  if (lastCell === undefined) return false;
  return puzzle.numbers[lastCell] === lastNumber(puzzle);
}

/** Check for dead ends or premature finish */
export function check(puzzle: CircuitRunPuzzle, path: number[]): Problem | null {
  const n = puzzle.rows * puzzle.cols;
  if (path.length >= n) return null;
  if (path.length === 0) return null;

  const K = lastNumber(puzzle);
  const head = path[path.length - 1] ?? 0;
  const walls = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));
  const onPath = new Set(path);
  const empty: number[] = [];

  for (let i = 0; i < n; i++) {
    if (!onPath.has(i)) empty.push(i);
  }

  const left = empty.length === 1 ? '1 cell is' : `${empty.length} cells are`;

  if (puzzle.numbers[head] === K && nextNumber(puzzle, path) > K) {
    return {
      kind: 'stuck',
      message: `The circuit connected to ${K}, but ${left} still disconnected. Trace a longer loop around the grid.`,
      cells: empty,
    };
  }

  const openNeighbors = neighbours4(head, puzzle.rows, puzzle.cols).filter((q) =>
    canStep(puzzle, path, q, walls)
  );

  if (openNeighbors.length === 0) {
    return {
      kind: 'stuck',
      message: `Dead end: the circuit cannot advance, and ${left} still unpowered. Trace back or tap an earlier node.`,
      cells: [head],
    };
  }

  return null;
}

export function hint(puzzle: CircuitRunPuzzle, history: number[][]): HintResult {
  const currentPath = history[history.length - 1] ?? [puzzle.numbers.indexOf(1)];
  let k = 0;
  while (k < currentPath.length && currentPath[k] === puzzle.solution[k]) {
    k++;
  }

  const kept = currentPath.slice(0, Math.max(1, k));
  const add: number[] = [];

  for (let i = kept.length; i < puzzle.solution.length && add.length < 4; i++) {
    const nextCell = puzzle.solution[i];
    if (nextCell !== undefined) {
      add.push(nextCell);
      if (puzzle.numbers[nextCell]) break; // Stop at next numbered checkpoint
    }
  }

  const rewound = currentPath.length - kept.length;
  const message =
    rewound > 0
      ? `Retracted the trace back to your last valid node and powered the next ${add.length === 1 ? 'step' : 'steps'}.`
      : `Powered the next ${add.length === 1 ? 'step' : `${add.length} steps`} of the circuit.`;

  return {
    rewindTo: kept.length,
    state: kept.concat(add),
    mark: add,
    message,
  };
}

export function applyGameCommand(
  state: CircuitRunState,
  puzzle: CircuitRunPuzzle,
  command: CircuitRunCommand
): CircuitRunState {
  const walls = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));

  switch (command.type) {
    case 'STEP': {
      if (!canStep(puzzle, state.path, command.cell, walls)) {
        return state;
      }
      const newPath = [...state.path, command.cell];
      const solved = isSolved(puzzle, newPath);
      const stuck = !solved && check(puzzle, newPath) !== null;
      return {
        ...state,
        path: newPath,
        history: [...state.history, newPath],
        moveCount: state.moveCount + 1,
        status: solved ? 'won' : stuck ? 'stuck' : 'playing',
      };
    }

    case 'PATH': {
      // Direct assignment of a valid continuous path (from pointer drag)
      const solved = isSolved(puzzle, command.path);
      const stuck = !solved && check(puzzle, command.path) !== null;
      return {
        ...state,
        path: command.path,
        history: [...state.history, command.path],
        moveCount: state.moveCount + 1,
        status: solved ? 'won' : stuck ? 'stuck' : 'playing',
      };
    }

    case 'CUT': {
      const idx = state.path.indexOf(command.cell);
      if (idx < 0 || idx >= state.path.length - 1) {
        return state;
      }
      const cutPath = state.path.slice(0, idx + 1);
      return {
        ...state,
        path: cutPath,
        history: [...state.history, cutPath],
        moveCount: state.moveCount + 1,
        status: 'playing',
      };
    }

    case 'UNDO': {
      if (state.history.length <= 1) return state;
      const newHistory = state.history.slice(0, -1);
      const previousPath = newHistory[newHistory.length - 1] ?? state.path;
      return {
        ...state,
        path: previousPath,
        history: newHistory,
        status: 'playing',
      };
    }

    case 'RESET': {
      return createInitialState(puzzle);
    }

    case 'HINT': {
      const hintRes = hint(puzzle, state.history);
      const solved = isSolved(puzzle, hintRes.state);
      return {
        ...state,
        path: hintRes.state,
        history: [...state.history, hintRes.state],
        hintsUsed: state.hintsUsed + 1,
        status: solved ? 'won' : 'playing',
      };
    }

    default:
      return state;
  }
}
