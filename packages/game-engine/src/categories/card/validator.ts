/**
 * GamePad Card Category Engine: Legal Move Validation (P9-05)
 * Enforces trick-taking constraints, suit-following invariants, and penalty checks.
 */

import type {
  PlayingCard,
  CardSuit,
  CardTrick,
  CategoryCommandValidationResult
} from '@crickiq/shared';

export interface CardMoveValidationContext {
  actorSeatIndex: number;
  activeSeatIndex: number;
  hand: readonly PlayingCard[];
  cardToPlay: PlayingCard;
  currentTrick: CardTrick;
  trumpSuit?: CardSuit;
  allowThoka?: boolean;
}

/**
 * Returns all cards in a player's hand that are legal to play in the current trick.
 */
export function getLegalCards(
  hand: readonly PlayingCard[],
  leadSuit?: CardSuit
): PlayingCard[] {
  if (!leadSuit) {
    // Leading the trick: any card is legal
    return [...hand];
  }

  const matchingSuitCards = hand.filter((c) => c.suit === leadSuit);
  if (matchingSuitCards.length > 0) {
    // Player has cards in the lead suit; MUST follow suit
    return matchingSuitCards;
  }

  // Void in lead suit: any card in hand can be played
  return [...hand];
}

/**
 * Validates whether a requested card play command is legally permitted.
 */
export function validateCardPlay(
  context: CardMoveValidationContext
): CategoryCommandValidationResult {
  const {
    actorSeatIndex,
    activeSeatIndex,
    hand,
    cardToPlay,
    currentTrick
  } = context;

  // 1. Turn enforcement
  if (actorSeatIndex !== activeSeatIndex) {
    return {
      valid: false,
      error: `Not player's turn. Active seat is ${activeSeatIndex}, but seat ${actorSeatIndex} attempted to play.`,
      code: 'ERR_NOT_YOUR_TURN'
    };
  }

  // 2. Hand ownership check
  const ownsCard = hand.some((c) => c.id === cardToPlay.id);
  if (!ownsCard) {
    return {
      valid: false,
      error: `Player does not hold card '${cardToPlay.id}' in hand.`,
      code: 'ERR_CARD_NOT_IN_HAND'
    };
  }

  // 3. Trick state check
  if (currentTrick.isCompleted) {
    return {
      valid: false,
      error: 'Current trick is already completed. Start a new trick.',
      code: 'ERR_TRICK_COMPLETED'
    };
  }

  // 4. Suit-following check
  const leadSuit = currentTrick.leadSuit ?? (currentTrick.cards.length > 0 ? currentTrick.cards[0]?.card.suit : undefined);
  if (leadSuit) {
    const hasLeadSuit = hand.some((c) => c.suit === leadSuit);
    if (hasLeadSuit && cardToPlay.suit !== leadSuit) {
      return {
        valid: false,
        error: `Must follow lead suit (${leadSuit}). Card played was ${cardToPlay.suit}.`,
        code: 'ERR_MUST_FOLLOW_SUIT'
      };
    }
  }

  return { valid: true };
}
