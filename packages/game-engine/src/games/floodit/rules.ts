import { hashSeed, mulberry32 } from '../../prng';
import {
  FLOODIT_COLORS,
  type FloodItCommand,
  type FloodItConfig,
  type FloodItDifficulty,
  type FloodItState,
} from './types';

export const FLOODIT_PRESETS: Record<FloodItDifficulty, { size: number; maxTurns: number }> = {
  easy: { size: 10, maxTurns: 19 },
  standard: { size: 12, maxTurns: 22 },
  hard: { size: 14, maxTurns: 25 },
};

export function generateFloodItConfig(
  difficulty: FloodItDifficulty = 'standard',
  seed: number,
  id?: string
): FloodItConfig {
  const preset = FLOODIT_PRESETS[difficulty] ?? FLOODIT_PRESETS.standard;
  const rng = mulberry32(seed >>> 0);
  const colorCount = FLOODIT_COLORS.length;
  const total = preset.size * preset.size;
  const initialBoard = new Array<number>(total);

  for (let i = 0; i < total; i++) {
    initialBoard[i] = Math.floor(rng() * colorCount);
  }

  // Ensure board is not trivially pre-solved
  if (initialBoard.every((c) => c === initialBoard[0])) {
    initialBoard[total - 1] = ((initialBoard[0] ?? 0) + 1) % colorCount;
  }

  return {
    id: id ?? `floodit-${difficulty}-${seed >>> 0}`,
    difficulty,
    size: preset.size,
    maxTurns: preset.maxTurns,
    colorCount,
    seed: seed >>> 0,
    initialBoard,
  };
}

export function getOrGenerateDailyFloodItConfig(dateStr: string): FloodItConfig {
  const seed = hashSeed(`gamepad-floodit-daily-${dateStr}`);
  return generateFloodItConfig('standard', seed, `floodit-daily-${dateStr}`);
}

/**
 * Computes all cell indices currently in the top-left (index 0) connected component.
 */
export function getFloodItRegion(board: readonly number[], size: number): Set<number> {
  const region = new Set<number>();
  if (board.length === 0 || size <= 0) return region;
  const originColor = board[0];
  const queue: number[] = [0];
  region.add(0);

  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head]!;
    const r = Math.floor(idx / size);
    const c = idx % size;
    const neighbors = [
      r > 0 ? idx - size : -1,
      r + 1 < size ? idx + size : -1,
      c > 0 ? idx - 1 : -1,
      c + 1 < size ? idx + 1 : -1,
    ];
    for (const nb of neighbors) {
      if (nb >= 0 && !region.has(nb) && board[nb] === originColor) {
        region.add(nb);
        queue.push(nb);
      }
    }
  }

  return region;
}

export function createInitialFloodItState(config: FloodItConfig): FloodItState {
  const board = [...config.initialBoard];
  const region = getFloodItRegion(board, config.size);
  const totalCells = config.size * config.size;
  return {
    board,
    size: config.size,
    maxTurns: config.maxTurns,
    turnsUsed: 0,
    capturedCount: region.size,
    totalCells,
    lastCapturedGain: 0,
    moveHistory: [],
    boardHistory: [],
    status: region.size === totalCells ? 'won' : 'playing',
  };
}

export function applyFloodItCommand(
  state: FloodItState,
  command: FloodItCommand,
  config: FloodItConfig
): { accepted: boolean; state: FloodItState; reason?: string } {
  if (command.type === 'RESET') {
    return { accepted: true, state: createInitialFloodItState(config) };
  }

  if (command.type === 'UNDO') {
    if (state.boardHistory.length === 0) {
      return { accepted: false, state, reason: 'Nothing to undo' };
    }
    const prevBoard = state.boardHistory[state.boardHistory.length - 1]!;
    const region = getFloodItRegion(prevBoard, state.size);
    return {
      accepted: true,
      state: {
        ...state,
        board: [...prevBoard],
        turnsUsed: Math.max(0, state.turnsUsed - 1),
        capturedCount: region.size,
        lastCapturedGain: 0,
        moveHistory: state.moveHistory.slice(0, -1),
        boardHistory: state.boardHistory.slice(0, -1),
        status: 'playing',
      },
    };
  }

  // FLOOD
  if (state.status !== 'playing') {
    return { accepted: false, state, reason: 'Game already finished' };
  }

  const targetColor = command.color;
  if (targetColor < 0 || targetColor >= config.colorCount) {
    return { accepted: false, state, reason: 'Invalid color index' };
  }

  const currentOriginColor = state.board[0];
  if (targetColor === currentOriginColor) {
    return { accepted: false, state, reason: 'Already active color' };
  }

  const beforeRegion = getFloodItRegion(state.board, state.size);
  const nextBoard = [...state.board];
  for (const idx of beforeRegion) {
    nextBoard[idx] = targetColor;
  }

  const afterRegion = getFloodItRegion(nextBoard, state.size);
  const turnsUsed = state.turnsUsed + 1;
  const won = afterRegion.size === state.totalCells;
  const lost = !won && turnsUsed >= state.maxTurns;

  return {
    accepted: true,
    state: {
      ...state,
      board: nextBoard,
      turnsUsed,
      capturedCount: afterRegion.size,
      lastCapturedGain: Math.max(0, afterRegion.size - beforeRegion.size),
      moveHistory: [...state.moveHistory, targetColor],
      boardHistory: [...state.boardHistory, [...state.board]],
      status: won ? 'won' : lost ? 'lost' : 'playing',
    },
  };
}

export function calculateFloodItScore(state: FloodItState): number {
  const coveragePct = state.totalCells > 0 ? state.capturedCount / state.totalCells : 0;
  if (state.status !== 'won') {
    return Math.round(coveragePct * 400);
  }
  const turnsRemaining = Math.max(0, state.maxTurns - state.turnsUsed);
  return 600 + turnsRemaining * 80;
}

export function buildFloodItShareText(state: FloodItState, label: string): string {
  const swatchRow = state.moveHistory
    .map((c) => FLOODIT_COLORS[c]?.emoji ?? '⬜')
    .join('');
  const result = state.status === 'won' ? `${state.turnsUsed}/${state.maxTurns}` : `X/${state.maxTurns}`;
  return `FloodIt (${label}) ${result}\n${swatchRow}\nhttps://play.gamepad.win/puzzles/floodit`;
}
