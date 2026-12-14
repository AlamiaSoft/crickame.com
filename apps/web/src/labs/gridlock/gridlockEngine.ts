/**
 * GAMEPAD.win — Deterministic GridLock Puzzle Engine
 *
 * Pure TypeScript Hamiltonian-path puzzle state machine powering the Luminous
 * GridLock pilot stage. Zero DOM dependencies; supports pointer drag-to-trace,
 * click-to-step/backtrack, keyboard stepping, smart solver-backed hints,
 * dead-end stall detection, and deterministic star ratings.
 */

export interface GridCoord {
  readonly row: number;
  readonly col: number;
}

export interface GridLockCheckpoint extends GridCoord {
  readonly order: number; // 1-based ascending checkpoint order
}

export interface GridLockStage {
  readonly id: 'warmup-4x4' | 'daily-5x5' | 'master-6x6';
  readonly name: string;
  readonly shortLabel: string;
  readonly difficulty: 'Warmup' | 'Daily' | 'Master';
  readonly rows: number;
  readonly cols: number;
  readonly walls: ReadonlyArray<GridCoord>;
  readonly checkpoints: ReadonlyArray<GridLockCheckpoint>;
  readonly solutionPath: ReadonlyArray<GridCoord>;
  readonly parMoves: number;
}

export type GridLockMoveKind =
  | 'step'
  | 'checkpoint'
  | 'backtrack'
  | 'win'
  | 'blocked';

export type GridLockBlockReason =
  | 'wall'
  | 'non-adjacent'
  | 'out-of-order-checkpoint'
  | 'premature-final-checkpoint'
  | 'already-solved'
  | 'out-of-bounds';

export interface GridLockMoveResult {
  readonly state: GridLockState;
  readonly kind: GridLockMoveKind;
  readonly target: GridCoord;
  readonly checkpointOrder?: number;
  readonly blockReason?: GridLockBlockReason;
  readonly message: string;
  readonly becameStalled: boolean;
}

export interface GridLockHint {
  readonly action: 'step' | 'backtrack';
  readonly cell: GridCoord;
  readonly message: string;
}

export interface GridLockState {
  readonly stage: GridLockStage;
  readonly path: ReadonlyArray<GridCoord>;
  readonly moves: number;
  readonly hintsUsed: number;
  readonly playableCount: number;
  readonly nextCheckpointOrder: number; // Next unreached checkpoint order (2..N, or N+1 if all reached)
  readonly status: 'playing' | 'stalled' | 'won';
  readonly starsEarned: number;
}

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function sameCoord(a: GridCoord, b: GridCoord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function isOrthogonalNeighbor(a: GridCoord, b: GridCoord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export const GRIDLOCK_STAGES: ReadonlyArray<GridLockStage> = [
  {
    id: 'warmup-4x4',
    name: 'Warmup Circuit',
    shortLabel: '4×4 Warmup',
    difficulty: 'Warmup',
    rows: 4,
    cols: 4,
    walls: [
      { row: 1, col: 1 },
      { row: 2, col: 1 },
    ],
    checkpoints: [
      { row: 0, col: 0, order: 1 },
      { row: 1, col: 3, order: 2 },
      { row: 3, col: 2, order: 3 },
      { row: 1, col: 0, order: 4 },
    ],
    solutionPath: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 0, col: 3 },
      { row: 1, col: 3 },
      { row: 1, col: 2 },
      { row: 2, col: 2 },
      { row: 2, col: 3 },
      { row: 3, col: 3 },
      { row: 3, col: 2 },
      { row: 3, col: 1 },
      { row: 3, col: 0 },
      { row: 2, col: 0 },
      { row: 1, col: 0 },
    ],
    parMoves: 15,
  },
  {
    id: 'daily-5x5',
    name: 'Daily Matrix',
    shortLabel: '5×5 Daily',
    difficulty: 'Daily',
    rows: 5,
    cols: 5,
    walls: [
      { row: 1, col: 3 },
      { row: 3, col: 2 },
      { row: 4, col: 2 },
    ],
    checkpoints: [
      { row: 0, col: 0, order: 1 },
      { row: 4, col: 0, order: 2 },
      { row: 2, col: 2, order: 3 },
      { row: 1, col: 4, order: 4 },
      { row: 4, col: 3, order: 5 },
    ],
    solutionPath: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 1, col: 1 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
      { row: 3, col: 0 },
      { row: 4, col: 0 },
      { row: 4, col: 1 },
      { row: 3, col: 1 },
      { row: 2, col: 1 },
      { row: 2, col: 2 },
      { row: 1, col: 2 },
      { row: 0, col: 2 },
      { row: 0, col: 3 },
      { row: 0, col: 4 },
      { row: 1, col: 4 },
      { row: 2, col: 4 },
      { row: 2, col: 3 },
      { row: 3, col: 3 },
      { row: 3, col: 4 },
      { row: 4, col: 4 },
      { row: 4, col: 3 },
    ],
    parMoves: 24,
  },
  {
    id: 'master-6x6',
    name: 'Master Circuit',
    shortLabel: '6×6 Master',
    difficulty: 'Master',
    rows: 6,
    cols: 6,
    walls: [
      { row: 1, col: 4 },
      { row: 2, col: 4 },
      { row: 3, col: 2 },
      { row: 4, col: 2 },
    ],
    checkpoints: [
      { row: 0, col: 0, order: 1 },
      { row: 2, col: 0, order: 2 },
      { row: 2, col: 2, order: 3 },
      { row: 1, col: 5, order: 4 },
      { row: 4, col: 3, order: 5 },
      { row: 5, col: 2, order: 6 },
    ],
    solutionPath: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 2 },
      { row: 1, col: 1 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
      { row: 3, col: 0 },
      { row: 4, col: 0 },
      { row: 5, col: 0 },
      { row: 5, col: 1 },
      { row: 4, col: 1 },
      { row: 3, col: 1 },
      { row: 2, col: 1 },
      { row: 2, col: 2 },
      { row: 2, col: 3 },
      { row: 1, col: 3 },
      { row: 0, col: 3 },
      { row: 0, col: 4 },
      { row: 0, col: 5 },
      { row: 1, col: 5 },
      { row: 2, col: 5 },
      { row: 3, col: 5 },
      { row: 3, col: 4 },
      { row: 3, col: 3 },
      { row: 4, col: 3 },
      { row: 4, col: 4 },
      { row: 4, col: 5 },
      { row: 5, col: 5 },
      { row: 5, col: 4 },
      { row: 5, col: 3 },
      { row: 5, col: 2 },
    ],
    parMoves: 35,
  },
];

export function getGridLockStage(id: GridLockStage['id']): GridLockStage {
  return GRIDLOCK_STAGES.find((stage) => stage.id === id) ?? GRIDLOCK_STAGES[0]!;
}

export function isWallCell(stage: GridLockStage, row: number, col: number): boolean {
  return stage.walls.some((w) => w.row === row && w.col === col);
}

export function getCheckpointOrder(stage: GridLockStage, row: number, col: number): number | null {
  const cp = stage.checkpoints.find((c) => c.row === row && c.col === col);
  return cp ? cp.order : null;
}

function computeNextCheckpointOrder(stage: GridLockStage, path: ReadonlyArray<GridCoord>): number {
  let highestReached = 1;
  for (const cell of path) {
    const order = getCheckpointOrder(stage, cell.row, cell.col);
    if (order !== null && order === highestReached + 1) {
      highestReached = order;
    }
  }
  return highestReached + 1;
}

export function calculateGridLockStars(
  moves: number,
  parMoves: number,
  hintsUsed: number,
): number {
  let stars = 3;
  if (moves > parMoves + 6 || hintsUsed >= 2) {
    stars -= 1;
  }
  if (moves > parMoves + 16 || hintsUsed >= 4) {
    stars -= 1;
  }
  return Math.max(1, Math.min(3, stars));
}

function canLegallyStepInto(
  stage: GridLockStage,
  path: ReadonlyArray<GridCoord>,
  nextCheckpointOrder: number,
  playableCount: number,
  row: number,
  col: number,
): { ok: true; checkpointOrder?: number } | { ok: false; reason: GridLockBlockReason } {
  if (row < 0 || row >= stage.rows || col < 0 || col >= stage.cols) {
    return { ok: false, reason: 'out-of-bounds' };
  }
  if (isWallCell(stage, row, col)) {
    return { ok: false, reason: 'wall' };
  }
  const head = path[path.length - 1];
  if (!head || !isOrthogonalNeighbor(head, { row, col })) {
    return { ok: false, reason: 'non-adjacent' };
  }
  if (path.some((p) => p.row === row && p.col === col)) {
    return { ok: false, reason: 'non-adjacent' };
  }
  const cpOrder = getCheckpointOrder(stage, row, col);
  if (cpOrder !== null) {
    if (cpOrder !== nextCheckpointOrder) {
      return { ok: false, reason: 'out-of-order-checkpoint' };
    }
    const finalOrder = stage.checkpoints.length;
    if (cpOrder === finalOrder && path.length + 1 < playableCount) {
      return { ok: false, reason: 'premature-final-checkpoint' };
    }
    return { ok: true, checkpointOrder: cpOrder };
  }
  return { ok: true };
}

export function getLegalForwardNeighbors(state: GridLockState): GridCoord[] {
  if (state.status === 'won') return [];
  const head = state.path[state.path.length - 1];
  if (!head) return [];
  const dirs: ReadonlyArray<GridCoord> = [
    { row: head.row - 1, col: head.col },
    { row: head.row + 1, col: head.col },
    { row: head.row, col: head.col - 1 },
    { row: head.row, col: head.col + 1 },
  ];
  return dirs.filter(
    (d) =>
      canLegallyStepInto(
        state.stage,
        state.path,
        state.nextCheckpointOrder,
        state.playableCount,
        d.row,
        d.col,
      ).ok,
  );
}

export function detectDeadEnd(state: GridLockState): boolean {
  if (state.status === 'won') return false;
  if (state.path.length >= state.playableCount) return false;
  return getLegalForwardNeighbors(state).length === 0;
}

export function createGridLockState(stageId: GridLockStage['id'] = 'warmup-4x4'): GridLockState {
  const stage = getGridLockStage(stageId);
  const start = stage.checkpoints.find((c) => c.order === 1) ?? { row: 0, col: 0 };
  const playableCount = stage.rows * stage.cols - stage.walls.length;

  return {
    stage,
    path: [{ row: start.row, col: start.col }],
    moves: 0,
    hintsUsed: 0,
    playableCount,
    nextCheckpointOrder: 2,
    status: 'playing',
    starsEarned: 0,
  };
}

export function resetGridLockStage(state: GridLockState): GridLockState {
  return createGridLockState(state.stage.id);
}

export function undoGridLockStep(state: GridLockState): GridLockState {
  if (state.path.length <= 1 || state.status === 'won') return state;
  const nextPath = state.path.slice(0, -1);
  const nextCheckpointOrder = computeNextCheckpointOrder(state.stage, nextPath);
  const draft: GridLockState = {
    ...state,
    path: nextPath,
    nextCheckpointOrder,
    status: 'playing',
  };
  return {
    ...draft,
    status: detectDeadEnd(draft) ? 'stalled' : 'playing',
  };
}

export function stepGridLockToCell(
  state: GridLockState,
  row: number,
  col: number,
): GridLockMoveResult {
  const target: GridCoord = { row, col };

  if (state.status === 'won') {
    return {
      state,
      kind: 'blocked',
      target,
      blockReason: 'already-solved',
      message: 'Circuit already locked! Replay or advance to the next stage.',
      becameStalled: false,
    };
  }

  // Clicking/dragging back onto an already-visited cell rewinds to that cell
  const existingIdx = state.path.findIndex((c) => c.row === row && c.col === col);
  if (existingIdx !== -1) {
    if (existingIdx === state.path.length - 1) {
      return {
        state,
        kind: 'backtrack',
        target,
        message: 'Active head cell selected — trace to an adjacent tile.',
        becameStalled: false,
      };
    }
    const nextPath = state.path.slice(0, existingIdx + 1);
    const nextCheckpointOrder = computeNextCheckpointOrder(state.stage, nextPath);
    const nextMoves = state.moves + 1;
    const draft: GridLockState = {
      ...state,
      path: nextPath,
      moves: nextMoves,
      nextCheckpointOrder,
      status: 'playing',
    };
    const stalled = detectDeadEnd(draft);
    return {
      state: { ...draft, status: stalled ? 'stalled' : 'playing' },
      kind: 'backtrack',
      target,
      message: `Rewound circuit to step ${nextPath.length}.`,
      becameStalled: stalled,
    };
  }

  // Validate forward step
  const check = canLegallyStepInto(
    state.stage,
    state.path,
    state.nextCheckpointOrder,
    state.playableCount,
    row,
    col,
  );

  if (!check.ok) {
    const messages: Record<GridLockBlockReason, string> = {
      wall: 'Obsidian barrier — route your energy path around it.',
      'non-adjacent': 'Step orthogonally from the glowing cyan head cell.',
      'out-of-order-checkpoint': `Lock Checkpoint ${state.nextCheckpointOrder} before entering a higher node.`,
      'premature-final-checkpoint': `Visit all ${state.playableCount} open cells before sealing the final checkpoint.`,
      'already-solved': 'Circuit already locked.',
      'out-of-bounds': 'Out of grid bounds.',
    };
    return {
      state,
      kind: 'blocked',
      target,
      blockReason: check.reason,
      message: messages[check.reason],
      becameStalled: false,
    };
  }

  const nextPath = [...state.path, target];
  const nextMoves = state.moves + 1;
  const nextCheckpointOrder = computeNextCheckpointOrder(state.stage, nextPath);
  const allCheckpointsDone = nextCheckpointOrder > state.stage.checkpoints.length;
  const isWin = nextPath.length === state.playableCount && allCheckpointsDone;

  if (isWin) {
    const starsEarned = calculateGridLockStars(nextMoves, state.stage.parMoves, state.hintsUsed);
    return {
      state: {
        ...state,
        path: nextPath,
        moves: nextMoves,
        nextCheckpointOrder,
        status: 'won',
        starsEarned,
      },
      kind: 'win',
      target,
      checkpointOrder: check.checkpointOrder,
      message: `Grid locked in ${nextMoves} moves — ${starsEarned}/3 luminous stars!`,
      becameStalled: false,
    };
  }

  const draft: GridLockState = {
    ...state,
    path: nextPath,
    moves: nextMoves,
    nextCheckpointOrder,
    status: 'playing',
  };
  const stalled = detectDeadEnd(draft);
  const finalState: GridLockState = {
    ...draft,
    status: stalled ? 'stalled' : 'playing',
  };

  if (check.checkpointOrder !== undefined) {
    return {
      state: finalState,
      kind: 'checkpoint',
      target,
      checkpointOrder: check.checkpointOrder,
      message: stalled
        ? `Checkpoint ${check.checkpointOrder} locked, but dead end reached — Undo or Reset.`
        : `Checkpoint ${check.checkpointOrder} locked! Route toward #${nextCheckpointOrder}.`,
      becameStalled: stalled,
    };
  }

  return {
    state: finalState,
    kind: 'step',
    target,
    message: stalled
      ? 'Dead end — no legal moves from this cell. Undo or backtrack.'
      : `Circuit ${nextPath.length}/${state.playableCount} energized.`,
    becameStalled: stalled,
  };
}

/**
 * Computes a solver-verified next-step hint.
 * 1. If the player's current path matches the canonical solution prefix, return the next step.
 * 2. Otherwise, run a fast bounded DFS from the current state to see if the current branch is still solvable.
 * 3. If the current branch is dead/unsolvable, guide the player to backtrack to the last valid prefix cell.
 */
export function computeGridLockHint(state: GridLockState): GridLockHint | null {
  if (state.status === 'won') return null;
  const { stage, path, playableCount } = state;

  // 1. Check canonical solution prefix
  let prefixMatchLen = 0;
  for (let i = 0; i < path.length && i < stage.solutionPath.length; i += 1) {
    const pathCell = path[i];
    const solCell = stage.solutionPath[i];
    if (pathCell && solCell && sameCoord(pathCell, solCell)) {
      prefixMatchLen += 1;
    } else {
      break;
    }
  }

  if (prefixMatchLen === path.length && path.length < stage.solutionPath.length) {
    const nextCell = stage.solutionPath[path.length];
    if (nextCell) {
      return {
        action: 'step',
        cell: nextCell,
        message: 'Follow the pulsing cyan beacon to stay on the optimal circuit.',
      };
    }
  }

  // 2. Try bounded DFS from current branch (keeps alternative valid player solutions working)
  const visited = new Set<string>(path.map((c) => coordKey(c.row, c.col)));
  const finalOrder = stage.checkpoints.length;
  let nodesVisited = 0;
  const MAX_NODES = 6500;
  let firstStep: GridCoord | null = null;

  const dfs = (
    head: GridCoord,
    depth: number,
    nextCp: number,
  ): boolean => {
    if (depth === playableCount) {
      return nextCp > finalOrder;
    }
    if (nodesVisited >= MAX_NODES) return false;
    nodesVisited += 1;

    const dirs: ReadonlyArray<GridCoord> = [
      { row: head.row - 1, col: head.col },
      { row: head.row + 1, col: head.col },
      { row: head.row, col: head.col - 1 },
      { row: head.row, col: head.col + 1 },
    ];

    for (const next of dirs) {
      if (next.row < 0 || next.row >= stage.rows || next.col < 0 || next.col >= stage.cols) {
        continue;
      }
      if (isWallCell(stage, next.row, next.col)) continue;
      const key = coordKey(next.row, next.col);
      if (visited.has(key)) continue;

      const cpOrder = getCheckpointOrder(stage, next.row, next.col);
      let updatedCp = nextCp;
      if (cpOrder !== null) {
        if (cpOrder !== nextCp) continue;
        if (cpOrder === finalOrder && depth + 1 < playableCount) continue;
        updatedCp = nextCp + 1;
      }

      visited.add(key);
      if (dfs(next, depth + 1, updatedCp)) {
        if (depth === path.length) {
          firstStep = next;
        }
        return true;
      }
      visited.delete(key);
    }
    return false;
  };

  const headCell = path[path.length - 1];
  if (headCell && dfs(headCell, path.length, state.nextCheckpointOrder) && firstStep) {
    return {
      action: 'step',
      cell: firstStep,
      message: 'Valid alternate circuit found — step into the highlighted beacon.',
    };
  }

  // 3. Current branch is unsolvable — highlight the cell to backtrack to
  const safeIdx = Math.max(0, prefixMatchLen - 1);
  const backtrackCell = path[safeIdx];
  if (!backtrackCell) return null;
  return {
    action: 'backtrack',
    cell: backtrackCell,
    message: `Branch trapped — tap cell #${safeIdx + 1} (or Undo) to rejoin a solvable circuit.`,
  };
}
