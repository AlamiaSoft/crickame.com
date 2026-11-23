import {
  canMerge,
  mergeResult,
  type Grid,
  type MergeRushCommand,
  type MergeRushConfig,
  type MergeRushState,
  type Move,
  type Problem,
} from './types';

export function neighbors(i: number, rows: number, cols: number): number[] {
  const r = Math.floor(i / cols);
  const c = i % cols;
  const out: number[] = [];
  if (r > 0) out.push(i - cols);
  if (r < rows - 1) out.push(i + cols);
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  return out;
}

export function applyMove(grid: Grid, m: Move): Grid {
  const f = grid[m.from];
  const t = grid[m.to];
  if (f === undefined || t === undefined) throw new Error('invalid cell index');
  const r = mergeResult(f, t);
  if (r === null) throw new Error('illegal move');
  const g = grid.slice();
  g[m.to] = r;
  g[m.from] = 0;
  return g;
}

export function legalMoves(grid: Grid, rows: number, cols: number): Move[] {
  const moves: Move[] = [];
  for (let i = 0; i < grid.length; i++) {
    const v = grid[i];
    if (v === undefined || v === 0) continue;
    for (const j of neighbors(i, rows, cols)) {
      const u = grid[j];
      if (u !== undefined && mergeResult(v, u) !== null) moves.push({ from: i, to: j });
    }
  }
  return moves;
}

export const pieceCount = (grid: Grid): number =>
  grid.reduce((n, c) => n + (c !== 0 ? 1 : 0), 0);

export const isSolved = (grid: Grid): boolean =>
  pieceCount(grid) === 1 && grid.some((c) => c > 0);

/**
 * Reports when no moves are left or only a lone wildcard remains.
 * Never looks ahead or peeks at the solution: if legal moves exist, it returns null.
 */
export function check(p: { rows: number; cols: number }, grid: Grid): Problem | null {
  const { rows, cols } = p;
  const tiles: number[] = [];
  grid.forEach((v, i) => v && tiles.push(i));
  const back = 'Undo or take a hint to go back.';
  if (tiles.length <= 1) {
    const firstTile = tiles[0];
    return tiles.length === 1 && firstTile !== undefined && (grid[firstTile] ?? 0) < 0
      ? {
          kind: 'stuck',
          message: `Only a wildcard is left, and it needs a number to merge. ${back}`,
          cells: tiles,
        }
      : null;
  }
  if (legalMoves(grid, rows, cols).length === 0) {
    return {
      kind: 'stuck',
      message: `No moves left: no two neighbouring tiles can merge. ${back}`,
      cells: tiles,
    };
  }
  return null;
}

export function createInitialState(config: MergeRushConfig): MergeRushState {
  return {
    grid: [...config.grid],
    history: [],
    states: [[...config.grid]],
    status: 'playing',
    moveCount: 0,
    hintsUsed: 0,
    score: 0,
    startTime: Date.now(),
  };
}

export function applyGameCommand(
  state: MergeRushState,
  command: MergeRushCommand,
  config: MergeRushConfig,
): { state: MergeRushState; accepted: boolean; complete: boolean; reason?: string } {
  if (command.type === 'MOVE') {
    if (state.status === 'won') {
      return { state, accepted: false, complete: true, reason: 'Game already won' };
    }
    const { from, to } = command.move;
    if (!canMerge(state.grid, from, to, config.cols)) {
      return { state, accepted: false, complete: false, reason: 'Illegal merge move' };
    }
    const nextGrid = applyMove(state.grid, command.move);
    const won = isSolved(nextGrid);
    const stuck = !won && check(config, nextGrid) !== null;

    const nextState: MergeRushState = {
      ...state,
      grid: nextGrid,
      history: [...state.history, command.move],
      states: [...state.states, nextGrid],
      moveCount: state.moveCount + 1,
      status: won ? 'won' : stuck ? 'stuck' : 'playing',
      completedAt: won ? Date.now() : undefined,
    };
    return { state: nextState, accepted: true, complete: won };
  }

  if (command.type === 'UNDO') {
    if (state.states.length <= 1) {
      return { state, accepted: false, complete: false, reason: 'Already at start state' };
    }
    const nextStates = state.states.slice(0, -1);
    const nextHistory = state.history.slice(0, -1);
    const prevGrid = nextStates[nextStates.length - 1];
    if (!prevGrid) {
      return { state, accepted: false, complete: false, reason: 'No prior state' };
    }

    const nextState: MergeRushState = {
      ...state,
      grid: prevGrid,
      states: nextStates,
      history: nextHistory,
      status: 'playing',
    };
    return { state: nextState, accepted: true, complete: false };
  }

  if (command.type === 'RESET') {
    const nextState = createInitialState(config);
    return { state: nextState, accepted: true, complete: false };
  }

  if (command.type === 'HINT') {
    return {
      state: { ...state, hintsUsed: state.hintsUsed + 1 },
      accepted: true,
      complete: state.status === 'won',
    };
  }

  return { state, accepted: false, complete: false, reason: 'Unknown command' };
}
