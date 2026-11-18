/**
 * GamePad Core Room Entity & State Machine (P8-01, P8-02, P8-05 to P8-08, P8-10, P8-13)
 * Full lifecycle, seating, host authorization, disconnect grace, and multi-match support.
 */

import type {
  GameManifest,
  RoomDescriptor,
  RoomPhase,
  RoomPrivacy,
  RoomSeat,
  RoomSettings
} from '@crickiq/shared';
import { RoomCodeGenerator } from './room-code';

export interface JoinResult {
  success: boolean;
  seatIndex?: number;
  error?: string;
  isReconnection?: boolean;
}

export interface StartMatchResult {
  success: boolean;
  matchId?: string;
  error?: string;
}

export class RoomStateMachine {
  private descriptor: RoomDescriptor;

  constructor(
    roomId: string,
    hostPlayerId: string,
    hostNickname: string,
    manifest: GameManifest,
    customSettings?: Partial<RoomSettings>,
    customRoomCode?: string
  ) {
    // Validate game manifest compatibility (P8-02)
    if (!manifest || !manifest.id) {
      throw new Error('Valid GameManifest is required to construct a room.');
    }

    const minPlayers = manifest.minPlayers || 1;
    const maxPlayers = manifest.maxPlayers || 4;

    const privacy: RoomPrivacy = customSettings?.privacy || 'PUBLIC';
    const allowBots = customSettings?.allowBots !== undefined ? customSettings.allowBots : true;
    const turnTimeoutSeconds = customSettings?.turnTimeoutSeconds || 30;
    const teamMode = customSettings?.teamMode || (manifest.category === 'cards' && maxPlayers === 4 ? 'PAIRS_2V2' : 'INDIVIDUAL');

    const settings: RoomSettings = {
      gameId: manifest.id,
      minPlayers,
      maxPlayers,
      privacy,
      accessCode: customSettings?.accessCode,
      allowBots,
      turnTimeoutSeconds,
      roundLimit: customSettings?.roundLimit,
      teamMode
    };

    const seats: RoomSeat[] = Array.from({ length: maxPlayers }, (_, i) => {
      const teamIndex = teamMode === 'PAIRS_2V2' ? (i % 2) : i;
      const isHost = i === 0;
      return {
        seatIndex: i,
        teamIndex,
        playerId: isHost ? hostPlayerId : null,
        nickname: isHost ? hostNickname : `Empty Seat ${i + 1}`,
        isBot: false,
        isHost,
        isReady: isHost, // Host is ready by default
        isConnected: isHost
      };
    });

    const roomCode = customRoomCode || RoomCodeGenerator.generateCode();
    const now = Date.now();
    const expiresAt = now + (2 * 60 * 60 * 1000); // 2 hours

    this.descriptor = {
      roomId,
      roomCode,
      gameId: manifest.id,
      gameName: manifest.name,
      category: manifest.category,
      hostPlayerId,
      phase: 'LOBBY',
      privacy,
      settings,
      seats,
      currentMatchId: null,
      matchCount: 0,
      createdAt: now,
      updatedAt: now,
      expiresAt
    };
  }

  public getDescriptor(): Readonly<RoomDescriptor> {
    return { ...this.descriptor };
  }

  public getPhase(): RoomPhase {
    return this.descriptor.phase;
  }

  public getSeats(): ReadonlyArray<RoomSeat> {
    return [...this.descriptor.seats];
  }

  public getHostPlayerId(): string {
    return this.descriptor.hostPlayerId;
  }

  /**
   * P8-06: Join room with capacity and duplicate check
   */
  public join(playerId: string, nickname: string, preferredSeatIndex?: number): JoinResult {
    if (this.descriptor.phase === 'CLOSED') {
      return { success: false, error: 'Room is closed.' };
    }

    // Check for existing seated player (reconnection / duplicate session)
    const existing = this.descriptor.seats.find(s => s.playerId === playerId);
    if (existing) {
      existing.isConnected = true;
      existing.disconnectedAt = undefined;
      this.touch();
      return { success: true, seatIndex: existing.seatIndex, isReconnection: true };
    }

    // If game is in match, joining new players is rejected (must wait for lobby/rematch)
    if (this.descriptor.phase === 'IN_MATCH' || this.descriptor.phase === 'STARTING') {
      return { success: false, error: 'Match is already in progress.' };
    }

    // Specific seat requested
    if (preferredSeatIndex !== undefined) {
      const targetSeat = this.descriptor.seats[preferredSeatIndex];
      if (!targetSeat) {
        return { success: false, error: `Seat index ${preferredSeatIndex} does not exist.` };
      }
      if (targetSeat.playerId !== null) {
        return { success: false, error: `Seat ${preferredSeatIndex} is already occupied.` };
      }
      targetSeat.playerId = playerId;
      targetSeat.nickname = nickname;
      targetSeat.isConnected = true;
      targetSeat.isReady = false;
      targetSeat.isBot = false;
      this.touch();
      return { success: true, seatIndex: preferredSeatIndex };
    }

    // Auto-allocate first vacant seat
    const vacant = this.descriptor.seats.find(s => s.playerId === null);
    if (!vacant) {
      return { success: false, error: 'Room is full.' };
    }

    vacant.playerId = playerId;
    vacant.nickname = nickname;
    vacant.isConnected = true;
    vacant.isReady = false;
    vacant.isBot = false;
    this.touch();
    return { success: true, seatIndex: vacant.seatIndex };
  }

  /**
   * P8-06 & P8-07: Leave room or kick player
   */
  public leave(playerId: string): { success: boolean; newHostId?: string; error?: string } {
    const seat = this.descriptor.seats.find(s => s.playerId === playerId);
    if (!seat) {
      return { success: false, error: 'Player is not in room.' };
    }

    // Vacate seat
    seat.playerId = null;
    seat.nickname = `Empty Seat ${seat.seatIndex + 1}`;
    seat.isConnected = false;
    seat.isReady = false;
    seat.isBot = false;
    seat.disconnectedAt = undefined;

    // If host left, reassign host to next connected human player
    let newHostId: string | undefined;
    if (seat.isHost) {
      seat.isHost = false;
      const nextHuman = this.descriptor.seats.find(s => s.playerId !== null && !s.isBot);
      if (nextHuman) {
        nextHuman.isHost = true;
        this.descriptor.hostPlayerId = nextHuman.playerId!;
        newHostId = nextHuman.playerId!;
      } else {
        // No human players left -> close room
        this.descriptor.phase = 'CLOSED';
      }
    }

    this.touch();
    return { success: true, newHostId };
  }

  /**
   * P8-07: Add AI bot to a vacant seat (Host only)
   */
  public addBot(actorPlayerId: string, seatIndex: number, botName?: string): boolean {
    if (actorPlayerId !== this.descriptor.hostPlayerId) return false;
    if (this.descriptor.phase !== 'LOBBY') return false;
    if (!this.descriptor.settings.allowBots) return false;

    const seat = this.descriptor.seats[seatIndex];
    if (!seat || seat.playerId !== null) return false;

    seat.playerId = `bot_${Date.now()}_${seatIndex}`;
    seat.nickname = botName || `🤖 Bot ${seatIndex + 1}`;
    seat.isBot = true;
    seat.isReady = true;
    seat.isConnected = true;
    this.touch();
    return true;
  }

  /**
   * P8-07: Remove bot from seat (Host only)
   */
  public removeBot(actorPlayerId: string, seatIndex: number): boolean {
    if (actorPlayerId !== this.descriptor.hostPlayerId) return false;
    if (this.descriptor.phase !== 'LOBBY') return false;

    const seat = this.descriptor.seats[seatIndex];
    if (!seat || !seat.isBot) return false;

    seat.playerId = null;
    seat.nickname = `Empty Seat ${seatIndex + 1}`;
    seat.isBot = false;
    seat.isReady = false;
    seat.isConnected = false;
    this.touch();
    return true;
  }

  /**
   * P8-08: Toggle player ready state
   */
  public setReady(playerId: string, isReady: boolean): boolean {
    if (this.descriptor.phase !== 'LOBBY') return false;
    const seat = this.descriptor.seats.find(s => s.playerId === playerId);
    if (!seat) return false;

    seat.isReady = isReady;
    this.touch();
    return true;
  }

  /**
   * P8-08: Validate whether start conditions are satisfied
   */
  public canStartMatch(): { canStart: boolean; reason?: string } {
    if (this.descriptor.phase !== 'LOBBY') {
      return { canStart: false, reason: `Room is in ${this.descriptor.phase} phase, not LOBBY.` };
    }

    const occupied = this.descriptor.seats.filter(s => s.playerId !== null);
    if (occupied.length < this.descriptor.settings.minPlayers) {
      return {
        canStart: false,
        reason: `Requires at least ${this.descriptor.settings.minPlayers} players (currently ${occupied.length}).`
      };
    }

    // All human players must be ready
    const unreadyHuman = occupied.find(s => !s.isBot && !s.isReady);
    if (unreadyHuman) {
      return {
        canStart: false,
        reason: `Player "${unreadyHuman.nickname}" is not ready.`
      };
    }

    return { canStart: true };
  }

  /**
   * P8-07 & P8-08: Start the match (Host authorization check)
   */
  public startMatch(actorPlayerId: string): StartMatchResult {
    if (actorPlayerId !== this.descriptor.hostPlayerId) {
      return { success: false, error: 'Only the room host can start the match.' };
    }

    const check = this.canStartMatch();
    if (!check.canStart) {
      return { success: false, error: check.reason };
    }

    this.descriptor.matchCount += 1;
    const matchId = `m_${this.descriptor.roomId}_${this.descriptor.matchCount}_${Date.now()}`;
    this.descriptor.phase = 'IN_MATCH';
    this.descriptor.currentMatchId = matchId;
    this.touch();

    return { success: true, matchId };
  }

  /**
   * P8-10: Handle network disconnect with 10s grace period
   */
  public handleDisconnect(playerId: string, timestamp: number = Date.now()): void {
    const seat = this.descriptor.seats.find(s => s.playerId === playerId);
    if (!seat) return;

    seat.isConnected = false;
    seat.disconnectedAt = timestamp;
    this.touch();
  }

  /**
   * P8-10: Evaluate 10s grace timeout and assign AI bot proxy if expired
   */
  public evaluateGraceTimeout(now: number = Date.now()): { substitutedSeats: number[] } {
    const substituted: number[] = [];
    if (this.descriptor.phase !== 'IN_MATCH') return { substitutedSeats: substituted };

    for (const seat of this.descriptor.seats) {
      if (!seat.isConnected && !seat.isBot && seat.disconnectedAt) {
        if (now - seat.disconnectedAt >= 10000) {
          // Grace expired: substitute with bot proxy
          seat.isBot = true;
          seat.nickname = `🤖 ${seat.nickname} (Bot)`;
          seat.isConnected = true;
          seat.disconnectedAt = undefined;
          substituted.push(seat.seatIndex);
        }
      }
    }

    if (substituted.length > 0) this.touch();
    return { substitutedSeats: substituted };
  }

  /**
   * P8-13: Conclude match and transition to MATCH_ENDED
   */
  public endMatch(): void {
    this.descriptor.phase = 'MATCH_ENDED';
    this.touch();
  }

  /**
   * P8-13: Return to LOBBY for next match in persistent room
   */
  public returnToLobby(actorPlayerId: string): boolean {
    if (actorPlayerId !== this.descriptor.hostPlayerId) return false;
    if (this.descriptor.phase !== 'MATCH_ENDED') return false;

    this.descriptor.phase = 'LOBBY';
    this.descriptor.currentMatchId = null;

    // Reset ready flags for next match (bots remain ready)
    for (const seat of this.descriptor.seats) {
      if (seat.playerId !== null) {
        seat.isReady = seat.isBot || seat.isHost;
      }
    }

    this.touch();
    return true;
  }

  /**
   * P8-07: Close room
   */
  public closeRoom(actorPlayerId: string): boolean {
    if (actorPlayerId !== this.descriptor.hostPlayerId) return false;
    this.descriptor.phase = 'CLOSED';
    this.touch();
    return true;
  }

  private touch(): void {
    this.descriptor.updatedAt = Date.now();
  }
}
