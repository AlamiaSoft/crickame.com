/**
 * GamePad Puzzle Category Engine Implementation (P9-06, P9-07)
 * Extends BaseCategoryEngine with board state management, move validation, hints, and difficulty scaling.
 */

import { BaseCategoryEngine } from '../category-engine-base';
import type {
  PuzzleEngineState,
  PuzzleCommand,
  PuzzleEvent,
  CategoryEngineId,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  GameCategory,
  GameManifest,
  PuzzleCategoryConfig,
  PuzzleDifficulty,
  PuzzleHint
} from '@crickiq/shared';

export const DIFFICULTY_MULTIPLIERS: Record<PuzzleDifficulty, number> = {
  easy: 1.0,
  medium: 1.5,
  hard: 2.0,
  expert: 3.0
};

export class PuzzleCategoryEngine extends BaseCategoryEngine<
  PuzzleEngineState,
  PuzzleCommand,
  PuzzleEvent
> {
  readonly id: CategoryEngineId = 'puzzles';
  readonly category: GameCategory = 'puzzles';
  readonly displayName = 'GamePad Puzzle Category Engine';
  readonly version = '1.0.0';
  readonly supportedGdkVersion = '1.0.0';
  readonly capabilities: readonly string[] = [
    'board_matrix',
    'graph_traversal',
    'undo_redo_history',
    'hint_progression',
    'difficulty_scaling',
    'completion_validation'
  ] as const;

  protected override onValidateManifest(
    manifest: GameManifest,
    errors: string[],
    _warnings: string[]
  ): void {
    if (manifest.minPlayers !== 1) {
      errors.push('Puzzle games are single-player by default (minPlayers must be 1).');
    }
  }

  createInitialState(configInput?: unknown): PuzzleEngineState {
    const config = (configInput ?? {}) as PuzzleCategoryConfig & {
      puzzleId?: string;
      puzzleType?: PuzzleEngineState['puzzleType'];
      seed?: string;
      initialBoard?: unknown;
    };

    return {
      puzzleId: config.puzzleId ?? 'puzzle-standard',
      puzzleType: config.puzzleType ?? 'merge_rush',
      seed: config.seed ?? String(Date.now()),
      moveCount: 0,
      maxMoves: config.maxMoves,
      isSolved: false,
      isFailed: false,
      score: 0,
      boardState: config.initialBoard ?? null,
      history: [],
      hintsRevealed: [],
      config
    };
  }

  validateCommand(
    state: PuzzleEngineState,
    command: PuzzleCommand,
    _actorSeatIndex = 0
  ): CategoryCommandValidationResult {
    if (state.isSolved) {
      return {
        valid: false,
        error: 'Puzzle has already been solved.',
        code: 'ERR_PUZZLE_ALREADY_SOLVED'
      };
    }

    if (state.isFailed) {
      return {
        valid: false,
        error: 'Puzzle has reached a failure state.',
        code: 'ERR_PUZZLE_FAILED'
      };
    }

    switch (command.type) {
      case 'MAKE_MOVE': {
        if (state.maxMoves !== undefined && state.moveCount >= state.maxMoves) {
          return {
            valid: false,
            error: `Maximum moves (${state.maxMoves}) reached.`,
            code: 'ERR_MAX_MOVES_EXCEEDED'
          };
        }
        if (!command.move) {
          return {
            valid: false,
            error: 'Move payload cannot be empty.',
            code: 'ERR_INVALID_MOVE_PAYLOAD'
          };
        }
        return { valid: true };
      }

      case 'UNDO_MOVE': {
        if (state.config?.enableUndo === false) {
          return {
            valid: false,
            error: 'Undo is disabled for this puzzle.',
            code: 'ERR_UNDO_DISABLED'
          };
        }
        if (state.history.length === 0) {
          return {
            valid: false,
            error: 'No moves in history to undo.',
            code: 'ERR_NO_HISTORY'
          };
        }
        return { valid: true };
      }

      case 'REQUEST_HINT': {
        const allowed = state.config?.hintsAllowed ?? 3;
        const used = state.hintsRevealed?.length ?? 0;
        if (used >= allowed) {
          return {
            valid: false,
            error: `Maximum hints (${allowed}) already requested.`,
            code: 'ERR_HINTS_EXHAUSTED'
          };
        }
        return { valid: true };
      }

      case 'RESET_PUZZLE':
        return { valid: true };

      default:
        return {
          valid: false,
          error: `Unknown command type: ${(command as { type: string }).type}`,
          code: 'ERR_UNKNOWN_COMMAND'
        };
    }
  }

  reduce(
    state: PuzzleEngineState,
    command: PuzzleCommand,
    _actorSeatIndex = 0
  ): CategoryReduceResult<PuzzleEngineState, PuzzleEvent> {
    const events: PuzzleEvent[] = [];

    switch (command.type) {
      case 'MAKE_MOVE': {
        const newMoveCount = state.moveCount + 1;
        const historyEntry = {
          boardState: state.boardState,
          score: state.score,
          moveCount: state.moveCount
        };

        events.push({
          type: 'MOVE_EXECUTED',
          move: command.move,
          moveCount: newMoveCount
        });

        const nextState: PuzzleEngineState = {
          ...state,
          moveCount: newMoveCount,
          history: [...state.history, historyEntry]
        };

        // If max moves exceeded and not solved, fail
        if (state.maxMoves !== undefined && newMoveCount >= state.maxMoves && !nextState.isSolved) {
          nextState.isFailed = true;
          events.push({
            type: 'PUZZLE_FAILED',
            reason: 'Maximum moves reached without solving puzzle.'
          });
        }

        return { nextState, events };
      }

      case 'UNDO_MOVE': {
        const historyCopy = [...state.history];
        const lastSnapshot = historyCopy.pop() as {
          boardState: unknown;
          score: number;
          moveCount: number;
        };

        const nextState: PuzzleEngineState = {
          ...state,
          boardState: lastSnapshot.boardState,
          score: lastSnapshot.score,
          moveCount: lastSnapshot.moveCount,
          history: historyCopy
        };

        return { nextState, events };
      }

      case 'REQUEST_HINT': {
        const order = (state.hintsRevealed?.length ?? 0) + 1;
        const hintText = `Hint #${order}: Look for optimal alignment or sequence.`;
        const hintObj: PuzzleHint = {
          id: `hint-${order}`,
          order,
          text: hintText
        };

        events.push({
          type: 'HINT_REVEALED',
          hint: hintText,
          order
        });

        const nextState: PuzzleEngineState = {
          ...state,
          hintsRevealed: [...(state.hintsRevealed ?? []), hintObj]
        };

        return { nextState, events };
      }

      case 'RESET_PUZZLE': {
        return {
          nextState: this.createInitialState(state.config),
          events
        };
      }

      default:
        return { nextState: state, events };
    }
  }

  /**
   * Helper to calculate final score applying difficulty multiplier.
   */
  calculateDifficultyAdjustedScore(baseScore: number, difficulty: PuzzleDifficulty = 'medium'): number {
    const multiplier = DIFFICULTY_MULTIPLIERS[difficulty] ?? 1.0;
    return Math.round(baseScore * multiplier);
  }
}
