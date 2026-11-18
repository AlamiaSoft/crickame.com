/**
 * GamePad Bhaabi Dhola Types & Domain Models (P11-03, P11-04)
 */

import type {
  PlayingCard,
  CardTrick
} from '@crickiq/shared';

export interface BhaabiConfig {
  playerCount: number; // 3 to 6 players (default 4)
  seed?: string | number;
  date?: string;
  speedMode?: boolean;
}

export interface ThokaRecord {
  penaltySeatIndex: number;
  thokaSeatIndex: number;
  cardsCount: number;
  timestamp: number;
}

export interface BhaabiState {
  hands: Record<number, PlayingCard[]>;
  currentTrick: CardTrick;
  trickHistory: CardTrick[];
  leadSeatIndex: number;
  activeSeatIndex: number;
  clearedPlayers: number[]; // Ordered list of seatIndices that cleared (1st, 2nd, etc.)
  bhaabiSeatIndex?: number; // The designated loser (last remaining player)
  openingTrickPending: boolean; // True until opening trick (♠A) completes
  lastThoka?: ThokaRecord;
  turnCount: number;
  isGameOver: boolean;
}

export type BhaabiCommand =
  | { type: 'PLAY_CARD'; cardId: string }
  | { type: 'RESET_GAME' };

export type BhaabiEvent =
  | { type: 'OPENING_TRICK_STARTED'; leadSeatIndex: number }
  | { type: 'CARD_PLAYED'; seatIndex: number; card: PlayingCard }
  | { type: 'THOKA_TRIGGERED'; penaltySeatIndex: number; thokaSeatIndex: number; cardsCount: number }
  | { type: 'TRICK_COMPLETED'; winnerSeatIndex: number; trick: CardTrick }
  | { type: 'PLAYER_GOT_AWAY'; seatIndex: number; standing: number }
  | { type: 'BHAABI_DECLARED'; bhaabiSeatIndex: number };

export interface PublicBhaabiChallenge {
  playerCount: number;
  openingLeadSeatIndex: number;
  mySeatIndex: number;
  myHand: PlayingCard[];
  opponents: Array<{
    seatIndex: number;
    cardCount: number;
  }>;
}
