/**
 * GamePad Seat-Scoped Observation & Action Contracts (v1)
 *
 * Strict information isolation protocol:
 * Exposes ONLY what a given seat is legitimately entitled to observe.
 * Never leaks concealed cards of other players or private server state.
 * Standardized across human UI clients and AI Arena agents.
 */

export interface SeatAction {
  type: 'play_card';
  card: string;
}

export interface LegalAction {
  type: 'play_card';
  card: string;
  description?: string;
}

export interface PublicTrickHistory {
  trickNumber: number;
  leadSeat: number;
  cards: Array<{ seatIndex: number; card: string }>;
  recipientSeat?: number;
  isThulla: boolean;
}

export interface SeatObservation {
  schemaVersion: 'v1';
  game: string;
  rulesetVersion: string;
  matchId: string;
  seatIndex: number; // 0..3 for seated players, -1 for Audience Guests
  yourHand: string[]; // Private cards for this seat; strictly [] for Audience Guests and other seats
  currentTrick: Array<{ seatIndex: number; card: string }>;
  legalActions: LegalAction[]; // Pre-computed legal actions for active turn player; empty for others
  publicHistory: PublicTrickHistory[];
  cardCounts: Record<number, number>; // Seated players card count (facedown)
  activeTurnSeat: number;
  decisionDeadlineMs: number;
  isMatchActive: boolean;
}

export type AudienceGuestObservation = Omit<SeatObservation, 'yourHand' | 'legalActions'> & {
  seatIndex: -1;
  yourHand: [];
  legalActions: [];
  role: 'GUEST';
};
