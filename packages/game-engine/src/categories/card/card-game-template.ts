/**
 * GamePad Card Game Implementation Template & Contract Adapter (P11-01)
 * Standardizes card game module authoring conforming to GameAdapter Contract v1 and CardCategoryEngine.
 */

import type {
  CardGameEngineState,
  CardCommand,
  MaskedCardGameState,
  CardCategoryConfig
} from '@crickiq/shared';
import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult
} from '../../contracts';
import { CardCategoryEngine } from './card-engine';
import { maskCardStateForSeat } from './secrecy';

export interface CardGameModuleConfig extends CardCategoryConfig {
  playerCount?: number;
  seed?: string | number;
  date?: string;
}

export interface CardGameScoreResult {
  isComplete: boolean;
  bhaabiSeatIndex?: number;
  clearedSeats: number[];
  durationSeconds?: number;
}

/**
 * Standard Card Game Adapter Interface extending GameAdapter Contract v1
 */
export interface CardGameAdapterType
  extends GameAdapter<CardGameModuleConfig, CardGameEngineState, CardCommand> {
  toPublicState: (state: CardGameEngineState, seatIndex: number) => MaskedCardGameState;
  evaluateScore: (state: CardGameEngineState) => CardGameScoreResult;
}

/**
 * Creates a compliant CardGameAdapter using CardCategoryEngine primitives.
 */
export function createCardGameAdapter(options: {
  manifest: GameManifest;
  engine?: CardCategoryEngine;
  onCustomValidate?: (state: CardGameEngineState, command: CardCommand, actorSeat: number) => { valid: boolean; error?: string };
}): CardGameAdapterType {
  const engine = options.engine ?? new CardCategoryEngine();

  return {
    manifest: options.manifest,

    createInitialState(config: CardGameModuleConfig, _context?: GameContext): CardGameEngineState {
      return engine.createInitialState(config);
    },

    applyCommand(
      state: CardGameEngineState,
      command: CardCommand,
      config: CardGameModuleConfig,
      context?: GameContext
    ): GameTransition<CardGameEngineState> {
      const actorSeat = (context as any)?.seatIndex ?? state.activeSeatIndex;

      if (options.onCustomValidate) {
        const customCheck = options.onCustomValidate(state, command, actorSeat);
        if (!customCheck.valid) {
          throw new Error(customCheck.error ?? 'Invalid card command');
        }
      }

      const val = engine.validateCommand(state, command, actorSeat);
      if (!val.valid) {
        throw new Error(val.error ?? 'Invalid card move');
      }

      const result = engine.reduce(state, command, actorSeat);
      const isComplete = this.validateCompletion(result.nextState, config, context as GameContext).valid;

      return {
        accepted: true,
        state: result.nextState,
        complete: isComplete
      };
    },

    validateProgress(
      _state: CardGameEngineState,
      _config: CardGameModuleConfig,
      _context?: GameContext
    ): GameValidationResult {
      return {
        valid: true,
        errors: []
      };
    },

    validateCompletion(
      state: CardGameEngineState,
      _config: CardGameModuleConfig,
      _context?: GameContext
    ): GameValidationResult {
      const activeHandsCount = Object.values(state.hands).filter((h) => h.length > 0).length;
      const isComplete = activeHandsCount <= 1;

      return {
        valid: isComplete,
        errors: isComplete ? [] : ['Match is still in progress; multiple players still hold cards.']
      };
    },

    calculateScore(
      state: CardGameEngineState,
      _config: CardGameModuleConfig,
      _context?: GameContext
    ): number {
      const activeHands = Object.entries(state.hands).filter(([_, h]) => h.length > 0);
      return activeHands.length <= 1 ? 100 : 0;
    },

    toPublicState(state: CardGameEngineState, seatIndex: number): MaskedCardGameState {
      return maskCardStateForSeat(state, seatIndex);
    },

    evaluateScore(state: CardGameEngineState): CardGameScoreResult {
      const activeHands = Object.entries(state.hands).filter(([_, h]) => h.length > 0);
      const isComplete = activeHands.length <= 1;
      const bhaabiSeatIndex = isComplete && activeHands.length === 1 ? Number(activeHands[0]![0]) : undefined;
      const clearedSeats = Object.entries(state.hands)
        .filter(([_, h]) => h.length === 0)
        .map(([seat]) => Number(seat));

      return {
        isComplete,
        bhaabiSeatIndex,
        clearedSeats
      };
    }
  };
}
