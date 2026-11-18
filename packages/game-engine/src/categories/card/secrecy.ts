/**
 * GamePad Card Category Engine: Hidden Information & Secrecy Projection (P9-05)
 * Protects hidden cards so clients only receive their own hand and public trick states.
 */

import type {
  CardGameEngineState,
  MaskedCardGameState
} from '@crickiq/shared';

/**
 * Projects a complete authoritative CardGameEngineState into a safe,
 * seat-specific view where opponents' hands are masked to card counts only.
 */
export function maskCardStateForSeat(
  state: CardGameEngineState,
  seatIndex: number
): MaskedCardGameState {
  const myHand = state.hands[seatIndex] ? [...state.hands[seatIndex]] : [];

  const opponents = Object.entries(state.hands)
    .map(([seatStr, cards]) => ({
      seatIndex: Number(seatStr),
      cardCount: cards.length
    }))
    .filter((opp) => opp.seatIndex !== seatIndex);

  return {
    mySeatIndex: seatIndex,
    myHand,
    opponents,
    currentTrick: {
      ...state.currentTrick,
      cards: [...state.currentTrick.cards]
    },
    trickHistory: state.trickHistory.map((t) => ({
      ...t,
      cards: [...t.cards]
    })),
    trumpSuit: state.trumpSuit,
    leadSeatIndex: state.leadSeatIndex,
    activeSeatIndex: state.activeSeatIndex,
    bhaabiSeatIndex: state.bhaabiSeatIndex,
    isThokaDeclared: state.isThokaDeclared,
    teams: state.teams ? state.teams.map((team) => ({ ...team })) : undefined
  };
}
