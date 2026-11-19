/**
 * GamePad Core Room Entity & State Machine (P8-01, P8-02, P8-05 to P8-08, P8-10, P8-13)
 * Full lifecycle, seating, audience guests, in-room settings, and international AI integration.
 */

import type {
  GameManifest,
  RoomDescriptor,
  RoomGuest,
  RoomPhase,
  RoomPreview,
  RoomPrivacy,
  RoomSeat,
  RoomSettings,
  JoinRole,
  UpdateRoomSettingsRequest,
  PotSettlementResult
} from '@crickiq/shared';
import { RoomCodeGenerator } from './room-code';
import { ComputerPlayerRegistry } from '../ai/computer-player-registry';

export interface JoinResult {
  success: boolean;
  role?: JoinRole;
  seatIndex?: number;
  error?: string;
  canJoinAsGuest?: boolean;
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
    const maxPlayers = customSettings?.maxPlayers || (manifest as any).defaultSeats || manifest.maxPlayers || 4;

    const privacy: RoomPrivacy = customSettings?.privacy || 'PUBLIC';
    const allowBots = customSettings?.allowBots !== undefined ? customSettings.allowBots : true;
    const turnTimeoutSeconds = customSettings?.turnTimeoutSeconds || 15;
    const teamMode = customSettings?.teamMode || (manifest.category === 'cards' && maxPlayers === 4 ? 'PAIRS_2V2' : 'INDIVIDUAL');
    const bootAmount = Math.max(100, customSettings?.bootAmount || 100);

    const settings: RoomSettings = {
      gameId: manifest.id,
      minPlayers,
      maxPlayers,
      privacy,
      accessCode: customSettings?.accessCode,
      allowBots,
      turnTimeoutSeconds,
      roundLimit: customSettings?.roundLimit,
      teamMode,
      rulesetId: customSettings?.rulesetId,
      openingLeadRule: customSettings?.openingLeadRule || 'SPADE_ACE_MANDATORY',
      thullaLeadRule: customSettings?.thullaLeadRule || 'PENALTY_RECIPIENT_LEADS',
      deckType: customSettings?.deckType || 'standard_52',
      bootAmount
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
      guests: [],
      guestCount: 0,
      currentMatchId: null,
      matchCount: 0,
      bootAmount,
      potAmount: bootAmount * maxPlayers,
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

  public getGuests(): ReadonlyArray<RoomGuest> {
    return [...this.descriptor.guests];
  }

  public getHostPlayerId(): string {
    return this.descriptor.hostPlayerId;
  }

  public getPreview(): RoomPreview {
    const occupied = this.descriptor.seats.filter(s => s.playerId !== null).length;
    const maxPlayers = this.descriptor.settings.maxPlayers;
    const isFull = occupied >= maxPlayers;
    const canJoinAsPlayer = !isFull && this.descriptor.phase === 'LOBBY';
    const hostSeat = this.descriptor.seats.find(s => s.isHost);

    return {
      roomId: this.descriptor.roomId,
      roomCode: this.descriptor.roomCode,
      gameId: this.descriptor.gameId,
      gameName: this.descriptor.gameName,
      status: this.descriptor.phase,
      hostNickname: hostSeat?.nickname || 'Host',
      playerCount: occupied,
      maxPlayers,
      guestCount: this.descriptor.guests.length,
      isFull,
      canJoinAsPlayer,
      settings: { ...this.descriptor.settings }
    };
  }

  /**
   * P8-06: Join room with role choice (Player vs. Audience Guest)
   */
  public join(
    playerId: string,
    nickname: string,
    preferredSeatIndex?: number,
    requestedRole?: JoinRole
  ): JoinResult {
    if (this.descriptor.phase === 'CLOSED') {
      return { success: false, error: 'Room is closed.' };
    }

    // Check for existing seated player (reconnection)
    const existing = this.descriptor.seats.find(s => s.playerId === playerId);
    if (existing) {
      existing.isConnected = true;
      existing.disconnectedAt = undefined;
      this.touch();
      return { success: true, role: 'PLAYER', seatIndex: existing.seatIndex, isReconnection: true };
    }

    // Check for existing Audience Guest (reconnection)
    const existingGuest = this.descriptor.guests.find(g => g.playerId === playerId);
    if (existingGuest) {
      existingGuest.isConnected = true;
      this.touch();
      return { success: true, role: 'GUEST', seatIndex: -1, isReconnection: true };
    }

    // Explicit request to join as Audience Guest
    if (requestedRole === 'GUEST') {
      this.descriptor.guests.push({
        playerId,
        nickname,
        joinedAt: Date.now(),
        isConnected: true
      });
      this.descriptor.guestCount = this.descriptor.guests.length;
      this.touch();
      return { success: true, role: 'GUEST', seatIndex: -1 };
    }

    // If game is in match, joining as new Player is rejected; Audience Guest is offered
    if (this.descriptor.phase === 'IN_MATCH' || this.descriptor.phase === 'STARTING') {
      return { success: false, error: 'Match is already in progress.', canJoinAsGuest: true };
    }

    // Specific seat requested
    if (preferredSeatIndex !== undefined) {
      const targetSeat = this.descriptor.seats[preferredSeatIndex];
      if (!targetSeat) {
        return { success: false, error: `Seat index ${preferredSeatIndex} does not exist.` };
      }
      if (targetSeat.playerId !== null) {
        return { success: false, error: `Seat ${preferredSeatIndex} is already occupied.`, canJoinAsGuest: true };
      }
      targetSeat.playerId = playerId;
      targetSeat.nickname = nickname;
      targetSeat.isConnected = true;
      targetSeat.isReady = false;
      targetSeat.isBot = false;
      this.touch();
      return { success: true, role: 'PLAYER', seatIndex: preferredSeatIndex };
    }

    // Auto-allocate first vacant seat
    const vacant = this.descriptor.seats.find(s => s.playerId === null);
    if (!vacant) {
      return { success: false, error: 'Room is full.', canJoinAsGuest: true };
    }

    vacant.playerId = playerId;
    vacant.nickname = nickname;
    vacant.isConnected = true;
    vacant.isReady = false;
    vacant.isBot = false;
    this.touch();
    return { success: true, role: 'PLAYER', seatIndex: vacant.seatIndex };
  }

  /**
   * Leave Audience Guest role
   */
  public leaveGuest(playerId: string): boolean {
    const idx = this.descriptor.guests.findIndex(g => g.playerId === playerId);
    if (idx !== -1) {
      this.descriptor.guests.splice(idx, 1);
      this.descriptor.guestCount = this.descriptor.guests.length;
      this.touch();
      return true;
    }
    return false;
  }

  /**
   * P8-06 & P8-07: Leave room or kick player
   */
  public leave(playerId: string): { success: boolean; newHostId?: string; error?: string } {
    // If player was an Audience Guest
    if (this.leaveGuest(playerId)) {
      return { success: true };
    }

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
   * P8-07: Fill open seats with curated international AI players (Host only)
   */
  public fillOpenSeatsWithAI(actorPlayerId: string): { success: boolean; addedCount: number; error?: string } {
    if (actorPlayerId !== this.descriptor.hostPlayerId) {
      return { success: false, addedCount: 0, error: 'Only the room host can add AI players.' };
    }
    if (this.descriptor.phase !== 'LOBBY') {
      return { success: false, addedCount: 0, error: 'AI players can only be added during LOBBY.' };
    }
    if (!this.descriptor.settings.allowBots) {
      return { success: false, addedCount: 0, error: 'Bots are disabled for this room.' };
    }

    const emptySeats = this.descriptor.seats.filter(s => s.playerId === null);
    if (emptySeats.length === 0) {
      return { success: true, addedCount: 0 };
    }

    const existingBotIds = this.descriptor.seats
      .filter(s => s.isBot && s.playerId !== null)
      .map(s => s.playerId!);

    const profiles = ComputerPlayerRegistry.selectDistinctProfiles(emptySeats.length, existingBotIds);

    let addedCount = 0;
    for (let i = 0; i < emptySeats.length; i++) {
      const seat = emptySeats[i];
      if (!seat) continue;
      const profile = profiles[i] || {
        id: `ai_guest_${Date.now()}_${seat.seatIndex}`,
        displayName: `AI Player ${seat.seatIndex + 1}`,
        avatarUrl: '/assets/avatars/bot-default.svg'
      };

      seat.playerId = profile.id;
      seat.nickname = `${profile.displayName} [AI]`;
      seat.avatarUrl = profile.avatarUrl;
      seat.isBot = true;
      seat.isReady = true;
      seat.isConnected = true;
      addedCount++;
    }

    this.touch();
    return { success: true, addedCount };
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

    const existingBotIds = this.descriptor.seats
      .filter(s => s.isBot && s.playerId !== null)
      .map(s => s.playerId!);

    const profile = ComputerPlayerRegistry.selectDistinctProfiles(1, existingBotIds)[0];

    seat.playerId = profile?.id || `bot_${Date.now()}_${seatIndex}`;
    seat.nickname = botName || (profile ? `${profile.displayName} [AI]` : `Bot ${seatIndex + 1}`);
    seat.avatarUrl = profile?.avatarUrl;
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
    seat.avatarUrl = undefined;
    seat.isBot = false;
    seat.isReady = false;
    seat.isConnected = false;
    this.touch();
    return true;
  }

  /**
   * Update In-Room Game Settings (Host only, without re-creating room)
   */
  public updateSettings(
    actorPlayerId: string,
    updates: UpdateRoomSettingsRequest
  ): { success: boolean; error?: string } {
    if (actorPlayerId !== this.descriptor.hostPlayerId) {
      return { success: false, error: 'Only the room host can modify game settings.' };
    }

    if (updates.turnTimeoutSeconds !== undefined) {
      this.descriptor.settings.turnTimeoutSeconds = updates.turnTimeoutSeconds;
    }
    if (updates.openingLeadRule !== undefined) {
      this.descriptor.settings.openingLeadRule = updates.openingLeadRule;
    }
    if (updates.thullaLeadRule !== undefined) {
      this.descriptor.settings.thullaLeadRule = updates.thullaLeadRule;
    }
    if (updates.deckType !== undefined) {
      this.descriptor.settings.deckType = updates.deckType;
    }
    if (updates.allowBots !== undefined) {
      this.descriptor.settings.allowBots = updates.allowBots;
    }
    if (updates.bootAmount !== undefined) {
      const boot = Math.max(100, Math.floor(updates.bootAmount));
      this.descriptor.settings.bootAmount = boot;
      this.descriptor.bootAmount = boot;
      this.descriptor.potAmount = boot * this.descriptor.seats.length;
    }

    this.touch();
    return { success: true };
  }

  /**
   * Calculate pot distributions and placement ranks at end of match.
   * Rank 1: 70% of pot
   * Rank 2: 30% of pot
   * Rank 3: 0
   * Bhaabi: 0
   */
  public settlePot(clearedSeats: number[], bhaabiSeat: number): PotSettlementResult {
    const boot = this.descriptor.settings.bootAmount || 100;
    const totalPot = this.descriptor.potAmount || (boot * this.descriptor.seats.length);
    const payouts: PotSettlementResult['payouts'] = [];

    const firstSeat = clearedSeats[0];
    const secondSeat = clearedSeats[1];
    const thirdSeat = clearedSeats[2];

    const firstPayout = Math.floor(totalPot * 0.70);
    const secondPayout = Math.floor(totalPot * 0.30);

    for (const seat of this.descriptor.seats) {
      let rankLabel: '1st' | '2nd' | '3rd' | 'Bhaabi' = '3rd';
      let payoutCoins = 0;

      if (seat.seatIndex === firstSeat) {
        rankLabel = '1st';
        payoutCoins = firstPayout;
      } else if (seat.seatIndex === secondSeat) {
        rankLabel = '2nd';
        payoutCoins = secondPayout;
      } else if (seat.seatIndex === bhaabiSeat) {
        rankLabel = 'Bhaabi';
        payoutCoins = 0;
      } else if (seat.seatIndex === thirdSeat) {
        rankLabel = '3rd';
        payoutCoins = 0;
      }

      payouts.push({
        seatIndex: seat.seatIndex,
        playerId: seat.playerId || `bot_${seat.seatIndex}`,
        nickname: seat.nickname,
        rankLabel,
        payoutCoins
      });
    }

    return {
      bootAmount: boot,
      totalPot,
      payouts
    };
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
    if (seat) {
      seat.isConnected = false;
      seat.disconnectedAt = timestamp;
      this.touch();
      return;
    }

    const guest = this.descriptor.guests.find(g => g.playerId === playerId);
    if (guest) {
      guest.isConnected = false;
      this.touch();
    }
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
          seat.nickname = `${seat.nickname} [AI Bot Proxy]`;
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
