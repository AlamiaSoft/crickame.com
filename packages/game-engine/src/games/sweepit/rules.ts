import { hashSeed, mulberry32 } from '../../prng';
import type {
  SweepItCell,
  SweepItCommand,
  SweepItConfig,
  SweepItDifficulty,
  SweepItState,
} from './types';

export const SWEEPIT_PRESETS: Record<SweepItDifficulty, { rows: number; cols: number; mines: number }> = {
  easy: { rows: 8, cols: 8, mines: 10 },
  medium: { rows: 10, cols: 10, mines: 18 },
  hard: { rows: 12, cols: 12, mines: 28 },
};

export function generateSweepItConfig(
  difficulty: SweepItDifficulty = 'easy',
  seed: number,
  id?: string
): SweepItConfig {
  const preset = SWEEPIT_PRESETS[difficulty] ?? SWEEPIT_PRESETS.easy;
  return {
    id: id ?? `sweepit-${difficulty}-${seed >>> 0}`,
    difficulty,
    rows: preset.rows,
    cols: preset.cols,
    mines: preset.mines,
    seed: seed >>> 0,
  };
}

export function getOrGenerateDailySweepItConfig(dateStr: string): SweepItConfig {
  const seed = hashSeed(`gamepad-sweepit-daily-${dateStr}`);
  return generateSweepItConfig('easy', seed, `sweepit-daily-${dateStr}`);
}

export function getSweepItNeighbors(index: number, rows: number, cols: number): number[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        result.push(nr * cols + nc);
      }
    }
  }
  return result;
}

export function createInitialSweepItState(config: SweepItConfig): SweepItState {
  const total = config.rows * config.cols;
  const cells: SweepItCell[] = [];
  for (let i = 0; i < total; i++) {
    cells.push({
      index: i,
      row: Math.floor(i / config.cols),
      col: i % config.cols,
      hasMine: false,
      adjacentMines: 0,
      revealed: false,
      flagged: false,
      exploded: false,
    });
  }

  return {
    rows: config.rows,
    cols: config.cols,
    mineCount: config.mines,
    minesPlaced: false,
    cells,
    revealedCount: 0,
    flaggedCount: 0,
    safeCellsTotal: total - config.mines,
    elapsedSeconds: 0,
    clicks: 0,
    status: 'ready',
  };
}

function placeMinesSafely(
  cells: SweepItCell[],
  rows: number,
  cols: number,
  mineCount: number,
  safeIndex: number,
  seed: number
): void {
  const rng = mulberry32((seed ^ ((safeIndex + 1) * 2654435761)) >>> 0);
  const forbidden = new Set<number>([safeIndex, ...getSweepItNeighbors(safeIndex, rows, cols)]);
  let candidates = cells.map((c) => c.index).filter((idx) => !forbidden.has(idx));

  // Fallback if board is very small: only keep clicked cell safe
  if (candidates.length < mineCount) {
    candidates = cells.map((c) => c.index).filter((idx) => idx !== safeIndex);
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i]!;
    candidates[i] = candidates[j]!;
    candidates[j] = tmp;
  }

  const chosen = candidates.slice(0, Math.min(mineCount, candidates.length));
  for (const idx of chosen) {
    cells[idx]!.hasMine = true;
  }

  for (let i = 0; i < cells.length; i++) {
    if (cells[i]!.hasMine) continue;
    const neighbors = getSweepItNeighbors(i, rows, cols);
    let count = 0;
    for (const nb of neighbors) {
      if (cells[nb]!.hasMine) count++;
    }
    cells[i]!.adjacentMines = count;
  }
}

function floodReveal(cells: SweepItCell[], startIndex: number, rows: number, cols: number): number {
  let newlyRevealed = 0;
  const queue: number[] = [startIndex];
  const queued = new Set<number>([startIndex]);

  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head]!;
    const cell = cells[idx]!;
    if (cell.revealed || cell.flagged || cell.hasMine) continue;
    cell.revealed = true;
    newlyRevealed++;

    if (cell.adjacentMines === 0) {
      for (const nb of getSweepItNeighbors(idx, rows, cols)) {
        const nbCell = cells[nb]!;
        if (!nbCell.revealed && !nbCell.flagged && !nbCell.hasMine && !queued.has(nb)) {
          queued.add(nb);
          queue.push(nb);
        }
      }
    }
  }

  return newlyRevealed;
}

export function applySweepItCommand(
  state: SweepItState,
  command: SweepItCommand,
  config: SweepItConfig
): { accepted: boolean; state: SweepItState; revealedDelta?: number; reason?: string } {
  if (command.type === 'RESET') {
    return { accepted: true, state: createInitialSweepItState(config) };
  }

  if (state.status === 'won' || state.status === 'lost') {
    return { accepted: false, state, reason: 'Game already finished' };
  }

  const idx = command.index;
  if (idx < 0 || idx >= state.cells.length) {
    return { accepted: false, state, reason: 'Cell out of bounds' };
  }

  const cells = state.cells.map((c) => ({ ...c }));
  const target = cells[idx]!;

  if (command.type === 'FLAG') {
    if (target.revealed) {
      return { accepted: false, state, reason: 'Cannot flag revealed cell' };
    }
    target.flagged = !target.flagged;
    const flaggedCount = cells.reduce((acc, c) => acc + (c.flagged ? 1 : 0), 0);
    return {
      accepted: true,
      state: {
        ...state,
        cells,
        flaggedCount,
        status: state.status === 'ready' ? 'playing' : state.status,
      },
    };
  }

  if (command.type === 'CHORD') {
    if (!target.revealed || target.adjacentMines <= 0) {
      return { accepted: false, state, reason: 'Chord requires a revealed numbered cell' };
    }
    const neighbors = getSweepItNeighbors(idx, state.rows, state.cols);
    const flaggedNeighbors = neighbors.filter((nb) => cells[nb]!.flagged).length;
    if (flaggedNeighbors !== target.adjacentMines) {
      return { accepted: false, state, reason: 'Flag count does not match cell number' };
    }

    let revealedDelta = 0;
    let hitMine = false;
    for (const nb of neighbors) {
      const nbCell = cells[nb]!;
      if (nbCell.revealed || nbCell.flagged) continue;
      if (nbCell.hasMine) {
        nbCell.revealed = true;
        nbCell.exploded = true;
        hitMine = true;
      } else {
        revealedDelta += floodReveal(cells, nb, state.rows, state.cols);
      }
    }

    if (hitMine) {
      // Reveal all mines on loss
      for (const c of cells) {
        if (c.hasMine) c.revealed = true;
      }
      return {
        accepted: true,
        revealedDelta,
        state: {
          ...state,
          cells,
          clicks: state.clicks + 1,
          status: 'lost',
        },
      };
    }

    const revealedCount = cells.reduce((acc, c) => acc + (c.revealed && !c.hasMine ? 1 : 0), 0);
    const won = revealedCount >= state.safeCellsTotal;
    if (won) {
      for (const c of cells) {
        if (c.hasMine) c.flagged = true;
      }
    }
    return {
      accepted: true,
      revealedDelta,
      state: {
        ...state,
        cells,
        revealedCount,
        flaggedCount: cells.reduce((acc, c) => acc + (c.flagged ? 1 : 0), 0),
        clicks: state.clicks + 1,
        status: won ? 'won' : 'playing',
      },
    };
  }

  // DIG
  if (target.revealed || target.flagged) {
    return { accepted: false, state, reason: 'Cell is already revealed or flagged' };
  }

  let minesPlaced = state.minesPlaced;
  if (!minesPlaced) {
    placeMinesSafely(cells, state.rows, state.cols, state.mineCount, idx, config.seed);
    minesPlaced = true;
  }

  const clickedCell = cells[idx]!;
  if (clickedCell.hasMine) {
    clickedCell.revealed = true;
    clickedCell.exploded = true;
    for (const c of cells) {
      if (c.hasMine) c.revealed = true;
    }
    return {
      accepted: true,
      revealedDelta: 0,
      state: {
        ...state,
        minesPlaced,
        cells,
        clicks: state.clicks + 1,
        status: 'lost',
      },
    };
  }

  const revealedDelta = floodReveal(cells, idx, state.rows, state.cols);
  const revealedCount = cells.reduce((acc, c) => acc + (c.revealed && !c.hasMine ? 1 : 0), 0);
  const won = revealedCount >= state.safeCellsTotal;
  if (won) {
    for (const c of cells) {
      if (c.hasMine) c.flagged = true;
    }
  }

  return {
    accepted: true,
    revealedDelta,
    state: {
      ...state,
      minesPlaced,
      cells,
      revealedCount,
      flaggedCount: cells.reduce((acc, c) => acc + (c.flagged ? 1 : 0), 0),
      clicks: state.clicks + 1,
      status: won ? 'won' : 'playing',
    },
  };
}

export function calculateSweepItScore(state: SweepItState): number {
  const ratio = state.safeCellsTotal > 0 ? state.revealedCount / state.safeCellsTotal : 0;
  if (state.status !== 'won') {
    return Math.round(ratio * 350);
  }
  const timePenalty = Math.min(450, Math.round(state.elapsedSeconds * 3));
  return Math.max(400, 1000 - timePenalty + state.mineCount * 10);
}

export function buildSweepItShareText(state: SweepItState, label: string): string {
  const secs = Math.max(1, Math.round(state.elapsedSeconds));
  const statusStr = state.status === 'won' ? `Cleared in ${secs}s 🚩` : `Hit a mine (${state.revealedCount}/${state.safeCellsTotal}) 💥`;
  return `SweepIt (${label}) — ${statusStr}\nhttps://play.gamepad.win/puzzles/sweepit`;
}
