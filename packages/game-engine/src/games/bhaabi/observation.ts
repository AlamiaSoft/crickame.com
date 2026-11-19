/**
 * GamePad Bhaabi Seat Observation Projection & Legal Action Enumeration
 *
 * Strict information isolation:
 * Projects only what the given seat or Audience Guest is permitted to know.
 */

import type {
  SeatObservation,
  LegalAction,
  PublicTrickHistory
} from '@crickiq/shared';
import type { BhaabiState } from './types';
import { validateBhaabiCommand } from './validation';

/**
 * Enumerates all strictly legal actions for a given seat.
 */
export function getLegalBhaabiActions(state: BhaabiState, seatIndex: number): LegalAction[] {
  if (state.isGameOver || state.activeSeatIndex !== seatIndex) {
    return [];
  }

  const hand = state.hands[seatIndex] ?? [];
  const legalActions: LegalAction[] = [];

  for (const card of hand) {
    const val = validateBhaabiCommand(state, { type: 'PLAY_CARD', cardId: card.id }, seatIndex);
    if (val.valid) {
      legalActions.push({
        type: 'play_card',
        card: card.id,
        description: `Play ${card.rank} of ${card.suit}`
      });
    }
  }

  return legalActions;
}

/**
 * Projects an authoritative Bhaabi match state to a seat-scoped observation.
 *
 * When seatIndex is -1 (Audience Guest), yourHand and legalActions are strictly empty.
 * For seated players, yourHand contains ONLY that seat's cards. Other players' hands
 * are concealed and exposed solely as facedown counts in cardCounts.
 */
export function projectBhaabiObservation(
  state: BhaabiState,
  seatIndex: number,
  matchId: string,
  deadlineMs: number = 10000
): SeatObservation {
  const isGuest = seatIndex === -1;
  const yourCards = (!isGuest && state.hands[seatIndex])
    ? state.hands[seatIndex].map(c => c.id)
    : [];

  const legalActions = !isGuest
    ? getLegalBhaabiActions(state, seatIndex)
    : [];

  const cardCounts: Record<number, number> = {};
  for (const [sStr, cards] of Object.entries(state.hands)) {
    const s = Number(sStr);
    cardCounts[s] = cards.length;
  }

  const currentTrick = state.currentTrick.cards.map(c => ({
    seatIndex: c.seatIndex,
    card: c.card.id
  }));

  const publicHistory: PublicTrickHistory[] = state.trickHistory.map((th, idx) => ({
    trickNumber: idx + 1,
    leadSeat: th.cards[0]?.seatIndex ?? 0,
    cards: th.cards.map(c => ({ seatIndex: c.seatIndex, card: c.card.id })),
    recipientSeat: th.winnerSeatIndex,
    isThulla: th.cards.some(c => th.leadSuit && c.card.suit !== th.leadSuit)
  }));

  return {
    schemaVersion: 'v1',
    game: 'bhaabi',
    rulesetVersion: 'standard-v1',
    matchId,
    seatIndex,
    yourHand: yourCards,
    currentTrick,
    legalActions,
    publicHistory,
    cardCounts,
    activeTurnSeat: state.activeSeatIndex,
    decisionDeadlineMs: deadlineMs,
    isMatchActive: !state.isGameOver
  };
}
