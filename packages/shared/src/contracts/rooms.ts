/**
 * GamePad Multiplayer Room & Session Contracts (P8-01 through P8-08)
 * Standard lifecycle, seating, access control, and invitation definitions.
 */

import type { GameCategory } from './manifest';

export type RoomPhase = 'LOBBY' | 'STARTING' | 'IN_MATCH' | 'MATCH_ENDED' | 'CLOSED';

export type RoomPrivacy = 'PUBLIC' | 'PRIVATE' | 'INVITE_ONLY';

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
  currentMatchId: string | null;
  matchCount: number;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export interface CreateRoomRequest {
  gameId: string;
  privacy?: RoomPrivacy;
  allowBots?: boolean;
  turnTimeoutSeconds?: number;
  roundLimit?: number;
  teamMode?: 'INDIVIDUAL' | 'PAIRS_2V2';
}

export interface JoinRoomRequest {
  roomCodeOrId: string;
  accessCode?: string;
  preferredSeatIndex?: number;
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
