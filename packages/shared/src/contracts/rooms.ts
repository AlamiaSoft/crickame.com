/**
 * GamePad Multiplayer Room & Session Contracts (P8-01 through P8-08)
 * Standard lifecycle, seating, access control, audience guests, and invitation definitions.
 */

import type { GameCategory } from './manifest';

export type RoomPhase = 'LOBBY' | 'STARTING' | 'IN_MATCH' | 'MATCH_ENDED' | 'CLOSED';

export type RoomPrivacy = 'PUBLIC' | 'PRIVATE' | 'INVITE_ONLY';

export type JoinRole = 'PLAYER' | 'GUEST';

export interface RoomSeat {
  seatIndex: number;
  teamIndex?: number;
  playerId: string | null;
  nickname: string;
  avatarUrl?: string;
  isBot: boolean;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  disconnectedAt?: number;
}

export interface RoomGuest {
  playerId: string;
  nickname: string;
  avatarUrl?: string;
  joinedAt: number;
  isConnected: boolean;
}

export interface RoomSettings {
  gameId: string;
  minPlayers: number;
  maxPlayers: number;
  privacy: RoomPrivacy;
  accessCode?: string;
  allowBots: boolean;
  turnTimeoutSeconds: number;
  roundLimit?: number;
  teamMode?: 'INDIVIDUAL' | 'PAIRS_2V2';
  // In-room ruleset & variant configuration (configurable by host without re-creating room)
  rulesetId?: string;
  openingLeadRule?: 'SPADE_ACE_MANDATORY' | 'ANY_CARD_DEALER_CHOICE';
  thullaLeadRule?: 'PENALTY_RECIPIENT_LEADS' | 'THULLA_THROWER_LEADS';
  deckType?: 'standard_52' | 'cut_deck_no_low_cards';
  bootAmount?: number;
}

export interface RoomDescriptor {
  roomId: string;
  roomCode: string;
  gameId: string;
  gameName: string;
  category: GameCategory;
  hostPlayerId: string;
  phase: RoomPhase;
  privacy: RoomPrivacy;
  settings: RoomSettings;
  seats: RoomSeat[];
  guests: RoomGuest[];
  guestCount: number;
  currentMatchId: string | null;
  matchCount: number;
  potAmount?: number;
  bootAmount?: number;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export interface RoomPreview {
  roomId: string;
  roomCode: string;
  gameId: string;
  gameName: string;
  status: RoomPhase;
  hostNickname: string;
  playerCount: number;
  maxPlayers: number;
  guestCount: number;
  isFull: boolean;
  canJoinAsPlayer: boolean;
  settings: RoomSettings;
}

export interface CreateRoomRequest {
  gameId: string;
  privacy?: RoomPrivacy;
  allowBots?: boolean;
  turnTimeoutSeconds?: number;
  roundLimit?: number;
  teamMode?: 'INDIVIDUAL' | 'PAIRS_2V2';
  rulesetId?: string;
  openingLeadRule?: 'SPADE_ACE_MANDATORY' | 'ANY_CARD_DEALER_CHOICE';
  thullaLeadRule?: 'PENALTY_RECIPIENT_LEADS' | 'THULLA_THROWER_LEADS';
  deckType?: 'standard_52' | 'cut_deck_no_low_cards';
  bootAmount?: number;
}

export interface JoinRoomRequest {
  roomCodeOrId: string;
  accessCode?: string;
  preferredSeatIndex?: number;
  requestedRole?: JoinRole;
}

export interface JoinRoomResponse {
  success: boolean;
  role: JoinRole;
  seatIndex?: number;
  room: RoomDescriptor;
  error?: string;
  canJoinAsGuest?: boolean;
  isReconnection?: boolean;
}

export interface UpdateRoomSettingsRequest {
  turnTimeoutSeconds?: number;
  openingLeadRule?: 'SPADE_ACE_MANDATORY' | 'ANY_CARD_DEALER_CHOICE';
  thullaLeadRule?: 'PENALTY_RECIPIENT_LEADS' | 'THULLA_THROWER_LEADS';
  deckType?: 'standard_52' | 'cut_deck_no_low_cards';
  allowBots?: boolean;
  bootAmount?: number;
}

export interface PotSettlementResult {
  bootAmount: number;
  totalPot: number;
  payouts: Array<{
    seatIndex: number;
    playerId: string;
    nickname: string;
    rankLabel: '1st' | '2nd' | '3rd' | 'Bhaabi';
    payoutCoins: number;
  }>;
}

export interface RoomInvitation {
  roomCode: string;
  roomId: string;
  gameId: string;
  gameName: string;
  inviteUrl: string;
  shareableText: string;
  expiresAt: number;
}
