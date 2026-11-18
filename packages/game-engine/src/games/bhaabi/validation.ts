/**
 * GamePad Bhaabi Dhola Rules & Move Validator (P11-03, P11-04)
 */

import type { BhaabiConfig, BhaabiState, BhaabiCommand } from './types';

export const MIN_BHAABI_PLAYERS = 3;
export const MAX_BHAABI_PLAYERS = 6;
export const DEFAULT_BHAABI_PLAYERS = 4;

export interface BhaabiValidationResult {
  valid: boolean;
  error?: string;
  code?: string;
}

/**
 * Validates Bhaabi room configuration (P11-04).
 */
export function validateBhaabiConfig(config: BhaabiConfig): BhaabiValidationResult {
  const { playerCount } = config;

  if (!Number.isInteger(playerCount)) {
    return {
      valid: false,
      error: 'Player count must be an integer.',
      code: 'ERR_INVALID_PLAYER_COUNT'
    };
  }

  if (playerCount < MIN_BHAABI_PLAYERS || playerCount > MAX_BHAABI_PLAYERS) {
    return {
      valid: false,
      error: `Bhaabi Dhola requires between ${MIN_BHAABI_PLAYERS} and ${MAX_BHAABI_PLAYERS} players (received ${playerCount}).`,
      code: 'ERR_PLAYER_COUNT_OUT_OF_RANGE'
    };
  }

  return { valid: true };
}

/**
 * Authoritatively validates a card play command against Bhaabi Dhola rules (P11-03).
 */
export function validateBhaabiCommand(
  state: BhaabiState,
  command: BhaabiCommand,
  actorSeatIndex: number
): BhaabiValidationResult {
  if (state.isGameOver) {
    return {
      valid: false,
      error: 'Match is already completed. No further moves permitted.',
      code: 'ERR_MATCH_FINISHED'
    };
  }

  if (command.type === 'RESET_GAME') {
    return { valid: true };
  }

  if (command.type !== 'PLAY_CARD') {
    return {
      valid: false,
      error: `Unknown command type: ${(command as any).type}`,
      code: 'ERR_UNKNOWN_COMMAND'
    };
  }

  // 1. Turn order check
  if (actorSeatIndex !== state.activeSeatIndex) {
    return {
      valid: false,
      error: `It is seat ${state.activeSeatIndex}'s turn, not seat ${actorSeatIndex}.`,
      code: 'ERR_OUT_OF_TURN'
    };
  }

  const hand = state.hands[actorSeatIndex] ?? [];

  // 2. Card presence in hand check
  const cardToPlay = hand.find((c) => c.id === command.cardId);
  if (!cardToPlay) {
    return {
      valid: false,
      error: `Card '${command.cardId}' is not in player ${actorSeatIndex}'s hand.`,
      code: 'ERR_CARD_NOT_FOUND'
    };
  }

  // 3. Opening trick invariant (♠A lead)
  if (state.openingTrickPending && state.currentTrick.cards.length === 0) {
    if (cardToPlay.id !== 'S-A') {
      return {
        valid: false,
        error: "Opening trick must be led with the Ace of Spades ('S-A').",
        code: 'ERR_OPENING_MUST_BE_ACE_OF_SPADES'
      };
    }
  }

  // 4. Following suit requirement
  const leadSuit = state.currentTrick.leadSuit ?? (state.currentTrick.cards.length > 0 ? state.currentTrick.cards[0]?.card.suit : undefined);

  if (leadSuit && cardToPlay.suit !== leadSuit) {
    const hasLeadSuit = hand.some((c) => c.suit === leadSuit);
    if (hasLeadSuit) {
      return {
        valid: false,
        error: `Must follow suit '${leadSuit}'. Playing off-suit '${cardToPlay.suit}' is illegal while holding cards of the lead suit.`,
        code: 'ERR_REVOKING_OFF_SUIT'
      };
    }
  }

  return { valid: true };
}
