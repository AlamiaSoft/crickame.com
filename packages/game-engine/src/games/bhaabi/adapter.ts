/**
 * GamePad Bhaabi Dhola GameAdapter Contract v1 Implementation (P11-03)
 */

import type {
  MaskedCardGameState
} from '@crickiq/shared';
import type {
  GameAdapter,
  GameContext,
  GameManifest,
  GameTransition,
  GameValidationResult
} from '../../contracts';
import { createInitialBhaabiState, applyBhaabiCommand } from './rules';
import type { BhaabiConfig, BhaabiState, BhaabiCommand, PublicBhaabiChallenge } from './types';
import { maskCardStateForSeat } from '../../categories/card/secrecy';

export const BHAABI_MANIFEST: GameManifest = {
  id: 'bhaabi-dhola',
  slug: 'bhaabi',
  name: 'Bhaabi Dhola (Get Away)',
  description: 'Classic South Asian shedding card game. Shed all cards to Get Away; last player holding cards is the Bhaabi!',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'multiplayer',
  audience: 'general',
  category: 'cards',
  minPlayers: 3,
  maxPlayers: 6,
  defaultSeats: 4,
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 5
};

export function toPublicBhaabiChallenge(state: BhaabiState, mySeatIndex = 0): PublicBhaabiChallenge {
  const myHand = state.hands[mySeatIndex] ?? [];
  const opponents = Object.entries(state.hands)
    .filter(([seat]) => Number(seat) !== mySeatIndex)
    .map(([seat, hand]) => ({
      seatIndex: Number(seat),
      cardCount: hand.length
    }));

  return {
    playerCount: Object.keys(state.hands).length,
    openingLeadSeatIndex: state.leadSeatIndex,
    mySeatIndex,
    myHand,
    opponents
  };
}

export interface BhaabiAdapterType
  extends GameAdapter<BhaabiConfig, BhaabiState, BhaabiCommand> {
  toPublicState: (state: BhaabiState, seatIndex: number) => MaskedCardGameState;
}

export const BhaabiAdapter: BhaabiAdapterType = {
  manifest: BHAABI_MANIFEST,

  createInitialState(config: BhaabiConfig, _context?: GameContext): BhaabiState {
    return createInitialBhaabiState(config);
  },

  applyCommand(
    state: BhaabiState,
    command: BhaabiCommand,
    config: BhaabiConfig,
    context?: GameContext
  ): GameTransition<BhaabiState> {
    const actorSeat = (context as any)?.seatIndex ?? state.activeSeatIndex;
    const { nextState } = applyBhaabiCommand(state, command, config, actorSeat);

    return {
      accepted: true,
      state: nextState,
      complete: nextState.isGameOver
    };
  },

  validateProgress(
    state: BhaabiState,
    _config: BhaabiConfig,
    _context?: GameContext
  ): GameValidationResult {
    return {
      valid: !state.isGameOver,
      errors: state.isGameOver ? ['Match has already ended.'] : []
    };
  },

  validateCompletion(
    state: BhaabiState,
    _config: BhaabiConfig,
    _context?: GameContext
  ): GameValidationResult {
    return {
      valid: state.isGameOver,
      errors: state.isGameOver ? [] : ['Match is still in progress.']
    };
  },

  calculateScore(
    state: BhaabiState,
    _config: BhaabiConfig,
    context?: GameContext
  ): number {
    const seat = (context as any)?.seatIndex ?? 0;
    if (state.bhaabiSeatIndex === seat) {
      return 0; // Bhaabi penalty score
    }

    const clearIndex = state.clearedPlayers.indexOf(seat);
    if (clearIndex !== -1) {
      // 1st place = 1000, 2nd place = 750, 3rd place = 500
      return Math.max(100, 1000 - clearIndex * 250);
    }

    return 50;
  },

  toPublicState(state: BhaabiState, seatIndex: number): MaskedCardGameState {
    return maskCardStateForSeat(state as any, seatIndex);
  }
};
