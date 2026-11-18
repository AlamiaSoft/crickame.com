/**
 * GamePad Reference Implementation: Token Match (P5-15)
 * Demonstrates the complete GamePad Base Engine contract, deterministic reducer, and render adapter.
 */

import type {
  GameManifest,
  GameRuntimeConfig,
  IGameReducer,
  IRenderAdapter,
  ParticipantDescriptor,
  ValidationResult,
  CommandResult,
  TerminalResult,
} from '@crickiq/shared';
import type { IScoringAdapter, ScoreCalculationContext } from '../scoring-adapter';

export interface TokenMatchState {
  targetSum: number;
  currentSum: number;
  tokensAvailable: number[];
  tokensPlayed: number[];
  movesLeft: number;
  isWon: boolean;
  isLost: boolean;
}

export type TokenMatchCommand =
  | { type: 'PICK_TOKEN'; tokenValue: number }
  | { type: 'RESET_ROUND' };

export type TokenMatchEvent =
  | { type: 'TOKEN_PICKED'; tokenValue: number; newSum: number }
  | { type: 'ROUND_RESET' }
  | { type: 'GOAL_REACHED'; movesUsed: number; finalSum: number }
  | { type: 'ROUND_FAILED'; reason: string };

export const TOKEN_MATCH_MANIFEST: GameManifest = {
  id: 'token-match',
  name: 'Token Match',
  category: 'puzzles',
  version: '1.0.0',
  description: 'Reference mathematical puzzle demonstrating the GamePad Base Engine contract',
  minPlayers: 1,
  maxPlayers: 1,
  defaultSeats: 1,
  capabilities: ['single_player_daily', 'single_player_practice', 'dom_render', 'move_timer'],
  renderType: 'dom',
  thumbnailUrl: '/assets/games/token-match.png',
  enabled: true,
};

export const tokenMatchReducer: IGameReducer<TokenMatchState, TokenMatchCommand, TokenMatchEvent> = {
  getInitialState: (_config: GameRuntimeConfig, _participants: ParticipantDescriptor[]): TokenMatchState => {
    return {
      targetSum: 21,
      currentSum: 0,
      tokensAvailable: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      tokensPlayed: [],
      movesLeft: 5,
      isWon: false,
      isLost: false,
    };
  },

  validateCommand: (state: TokenMatchState, command: TokenMatchCommand, _actorSeatIndex: number): ValidationResult => {
    if (state.isWon || state.isLost) {
      return { isValid: false, errorCode: 'GAME_OVER', errorMessage: 'Game is already terminal.' };
    }

    if (command.type === 'PICK_TOKEN') {
      if (!state.tokensAvailable.includes(command.tokenValue)) {
        return {
          isValid: false,
          errorCode: 'TOKEN_UNAVAILABLE',
          errorMessage: `Token ${command.tokenValue} is not available in current pool.`,
        };
      }
      if (state.movesLeft <= 0) {
        return { isValid: false, errorCode: 'NO_MOVES_LEFT', errorMessage: 'Move budget exhausted.' };
      }
    }

    return { isValid: true };
  },

  reduce: (
    state: TokenMatchState,
    command: TokenMatchCommand,
    _actorSeatIndex: number
  ): CommandResult<TokenMatchState, TokenMatchEvent> => {
    if (command.type === 'RESET_ROUND') {
      const resetState: TokenMatchState = {
        targetSum: 21,
        currentSum: 0,
        tokensAvailable: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        tokensPlayed: [],
        movesLeft: 5,
        isWon: false,
        isLost: false,
      };
      return {
        newState: resetState,
        emittedEvents: [{ type: 'ROUND_RESET' }],
      };
    }

    // PICK_TOKEN
    const newSum = state.currentSum + command.tokenValue;
    const remainingTokens = state.tokensAvailable.filter((t) => t !== command.tokenValue);
    const playedTokens = [...state.tokensPlayed, command.tokenValue];
    const newMovesLeft = state.movesLeft - 1;

    const isWon = newSum === state.targetSum;
    const isLost = !isWon && (newSum > state.targetSum || newMovesLeft <= 0);

    const newState: TokenMatchState = {
      ...state,
      currentSum: newSum,
      tokensAvailable: remainingTokens,
      tokensPlayed: playedTokens,
      movesLeft: newMovesLeft,
      isWon,
      isLost,
    };

    const emittedEvents: TokenMatchEvent[] = [
      { type: 'TOKEN_PICKED', tokenValue: command.tokenValue, newSum },
    ];

    let terminalResult: TerminalResult | undefined;

    if (isWon) {
      emittedEvents.push({
        type: 'GOAL_REACHED',
        movesUsed: 5 - newMovesLeft,
        finalSum: newSum,
      });
      terminalResult = {
        winnerSeatIndex: 0,
        scores: { 0: 1000 + newMovesLeft * 100 },
        summary: { movesUsed: 5 - newMovesLeft, targetSum: state.targetSum },
      };
    } else if (isLost) {
      emittedEvents.push({
        type: 'ROUND_FAILED',
        reason: newSum > state.targetSum ? 'Bust (sum exceeded target)' : 'Out of moves',
      });
      terminalResult = {
        scores: { 0: 100 },
        summary: { reason: 'failed', finalSum: newSum },
      };
    }

    return {
      newState,
      emittedEvents,
      terminalResult,
    };
  },
};

export class TokenMatchScoringAdapter implements IScoringAdapter<TokenMatchState> {
  calculateScores(finalState: TokenMatchState, context: ScoreCalculationContext): Record<number, number> {
    if (finalState.isWon) {
      const speedBonus = Math.max(0, 300 - context.durationSeconds);
      return { 0: 1000 + finalState.movesLeft * 100 + speedBonus };
    }
    return { 0: 100 };
  }

  determineWinner(_scores: Record<number, number>): { winnerSeatIndex?: number; isDraw: boolean } {
    return { winnerSeatIndex: 0, isDraw: false };
  }

  generateTerminalResult(finalState: TokenMatchState, context: ScoreCalculationContext): TerminalResult {
    return {
      winnerSeatIndex: finalState.isWon ? 0 : undefined,
      scores: this.calculateScores(finalState, context),
      summary: { isWon: finalState.isWon, movesLeft: finalState.movesLeft },
    };
  }
}

export class TokenMatchDOMRenderAdapter implements IRenderAdapter<TokenMatchState, HTMLElement | unknown> {
  private mounted = false;

  mount(_container: HTMLElement | unknown, _initialState: TokenMatchState): void {
    this.mounted = true;
  }

  render(_state: TokenMatchState, _events?: unknown[]): void {
    if (!this.mounted) return;
    // Real DOM updates or virtual rendering happens here
  }

  unmount(): void {
    this.mounted = false;
  }
}
