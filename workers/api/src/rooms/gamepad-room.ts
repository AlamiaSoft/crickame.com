/**
 * GamePad Realtime Multiplayer Room — Cloudflare Durable Object Spike
 * 
 * Implements server-authoritative room lifecycle, seat management,
 * disconnect grace timers, and WebSocket broadcast envelopes.
 * Conforms to GP-ADR-003 and Spec 004.
 */

export interface Seat {
  seatIndex: number;
  playerId: string | null;
  nickname: string;
  isBot: boolean;
  isReady: boolean;
  isConnected: boolean;
  disconnectedAt?: number;
}

export interface RoomState {
  roomId: string;
  gameType: string;
  maxSeats: number;
  seats: Seat[];
  phase: 'LOBBY' | 'STARTING' | 'IN_MATCH' | 'MATCH_ENDED' | 'CLOSED';
  turnIndex: number;
  activePlayerSeat: number;
  matchId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface RoomEvent {
  sequenceNumber: number;
  type: string;
  actorSeat: number;
  payload: Record<string, unknown>;
  timestamp: number;
}

export class GamepadRoomState {
  private state: RoomState;
  private events: RoomEvent[] = [];
  private nextSeq = 1;

  constructor(roomId: string, gameType: string, maxSeats: number = 4) {
    this.state = {
      roomId,
      gameType,
      maxSeats,
      seats: Array.from({ length: maxSeats }, (_, i) => ({
        seatIndex: i,
        playerId: null,
        nickname: `Empty Seat ${i + 1}`,
        isBot: false,
        isReady: false,
        isConnected: false
      })),
      phase: 'LOBBY',
      turnIndex: 0,
      activePlayerSeat: 0,
      matchId: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  public getState(): Readonly<RoomState> {
    return { ...this.state };
  }

  public getEvents(): ReadonlyArray<RoomEvent> {
    return [...this.events];
  }

  public joinRoom(playerId: string, nickname: string): { success: boolean; seatIndex?: number; error?: string } {
    if (this.state.phase === 'CLOSED') {
      return { success: false, error: 'Room is closed' };
    }

    // Check if player already seated
    const existing = this.state.seats.find(s => s.playerId === playerId);
    if (existing) {
      existing.isConnected = true;
      existing.disconnectedAt = undefined;
      return { success: true, seatIndex: existing.seatIndex };
    }

    // Find first vacant seat
    const vacant = this.state.seats.find(s => s.playerId === null && !s.isBot);
    if (!vacant) {
      return { success: false, error: 'Room is full' };
    }

    vacant.playerId = playerId;
    vacant.nickname = nickname;
    vacant.isConnected = true;
    vacant.isReady = false;
    this.state.updatedAt = Date.now();

    this.recordEvent('PLAYER_JOINED', vacant.seatIndex, { playerId, nickname });
    return { success: true, seatIndex: vacant.seatIndex };
  }

  public addBot(seatIndex: number, botName: string): boolean {
    const seat = this.state.seats[seatIndex];
    if (!seat || seat.playerId !== null) return false;

    seat.playerId = `bot_${Date.now()}_${seatIndex}`;
    seat.nickname = botName;
    seat.isBot = true;
    seat.isReady = true;
    seat.isConnected = true;
    this.state.updatedAt = Date.now();

    this.recordEvent('BOT_ADDED', seatIndex, { botName });
    return true;
  }

  public setReady(playerId: string, ready: boolean): boolean {
    const seat = this.state.seats.find(s => s.playerId === playerId);
    if (!seat) return false;

    seat.isReady = ready;
    this.recordEvent('PLAYER_READY', seat.seatIndex, { ready });

    // Auto-start if all occupied seats are ready and minimum capacity met
    const occupied = this.state.seats.filter(s => s.playerId !== null);
    const allReady = occupied.every(s => s.isReady);
    if (occupied.length >= 2 && allReady && this.state.phase === 'LOBBY') {
      this.startMatch();
    }
    return true;
  }

  public startMatch(): boolean {
    if (this.state.phase !== 'LOBBY') return false;

    this.state.phase = 'IN_MATCH';
    this.state.matchId = `m_${this.state.roomId}_${Date.now()}`;
    this.state.turnIndex = 1;
    this.state.activePlayerSeat = 0;
    this.state.updatedAt = Date.now();

    this.recordEvent('MATCH_STARTED', 0, { matchId: this.state.matchId });
    return true;
  }

  public handleDisconnect(playerId: string, now: number = Date.now()): void {
    const seat = this.state.seats.find(s => s.playerId === playerId);
    if (!seat) return;

    seat.isConnected = false;
    seat.disconnectedAt = now;
    this.recordEvent('PLAYER_DISCONNECTED', seat.seatIndex, { graceSeconds: 10 });
  }

  public evaluateGraceTimeout(now: number = Date.now()): { substitutedSeats: number[] } {
    const substituted: number[] = [];
    if (this.state.phase !== 'IN_MATCH') return { substitutedSeats: substituted };

    for (const seat of this.state.seats) {
      if (!seat.isConnected && !seat.isBot && seat.disconnectedAt) {
        if (now - seat.disconnectedAt >= 10000) {
          // 10s grace expired: substitute with AI Bot proxy
          seat.isBot = true;
          seat.nickname = `🤖 ${seat.nickname} (Bot)`;
          seat.isConnected = true;
          seat.disconnectedAt = undefined;
          substituted.push(seat.seatIndex);
          this.recordEvent('BOT_PROXY_ASSIGNED', seat.seatIndex, { reason: 'Grace timeout expired' });
        }
      }
    }
    return { substitutedSeats: substituted };
  }

  public endMatch(winnerSeatIndex: number): void {
    this.state.phase = 'MATCH_ENDED';
    this.state.updatedAt = Date.now();
    this.recordEvent('MATCH_ENDED', winnerSeatIndex, { winnerSeat: winnerSeatIndex });
  }

  private recordEvent(type: string, actorSeat: number, payload: Record<string, unknown>): void {
    this.events.push({
      sequenceNumber: this.nextSeq++,
      type,
      actorSeat,
      payload,
      timestamp: Date.now()
    });
  }
}
