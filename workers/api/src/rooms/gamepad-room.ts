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
          seat.nickname = `${seat.nickname} (Bot)`;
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

  public submitBoardAction(
    playerId: string,
    actionType: 'ROLL_DICE' | 'MOVE_TOKEN' | 'STRIKER_SHOT' | 'TURN_COMPLETE',
    payload: Record<string, unknown> = {}
  ): { ok: true; activePlayerSeat: number; turnIndex: number } | { ok: false; error: string } {
    if (this.state.phase !== 'IN_MATCH') {
      return { ok: false, error: 'MATCH_NOT_ACTIVE' };
    }
    const seat = this.state.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      return { ok: false, error: 'PLAYER_NOT_SEATED' };
    }
    if (seat.seatIndex !== this.state.activePlayerSeat) {
      return { ok: false, error: 'NOT_YOUR_TURN' };
    }

    this.recordEvent('BOARD_ACTION', seat.seatIndex, { actionType, ...payload });

    if (actionType === 'TURN_COMPLETE') {
      const occupied = this.state.seats
        .filter((s) => s.playerId !== null)
        .map((s) => s.seatIndex);
      if (occupied.length > 0) {
        const curPos = occupied.indexOf(this.state.activePlayerSeat);
        const nextPos = curPos >= 0 ? (curPos + 1) % occupied.length : 0;
        this.state.activePlayerSeat = occupied[nextPos] ?? 0;
      }
      this.state.turnIndex += 1;
    }

    this.state.updatedAt = Date.now();
    return {
      ok: true,
      activePlayerSeat: this.state.activePlayerSeat,
      turnIndex: this.state.turnIndex,
    };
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

/**
 * GamepadRoomDO — Cloudflare Durable Object for authoritative realtime multiplayer rooms
 * Implements WebSocket hibernation, seat management, private state filtering, and 10s grace timeout.
 */
export class GamepadRoomDO implements DurableObject {
  private state: DurableObjectState;
  protected env: any;
  private roomState: GamepadRoomState | null = null;
  private sockets = new Map<WebSocket, { playerId: string; nickname: string; seatIndex: number; role: 'player' | 'spectator' }>();

  constructor(state: DurableObjectState, env: any) {
    this.state = state;
    this.env = env;
  }

  private async getOrInitRoomState(roomId: string, gameType: string = 'bhaabi', maxSeats: number = 4): Promise<GamepadRoomState> {
    if (!this.roomState) {
      const stored = await this.state.storage.get<RoomState>('room_state');
      if (stored) {
        this.roomState = new GamepadRoomState(stored.roomId, stored.gameType, stored.maxSeats);
      } else {
        this.roomState = new GamepadRoomState(roomId, gameType, maxSeats);
      }
    }
    return this.roomState;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.endsWith('/ws')) {
      const upgradeHeader = request.headers.get('Upgrade');
      if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
        return new Response('Expected Upgrade: websocket', { status: 426 });
      }

      const roomId = url.searchParams.get('room') || url.searchParams.get('roomId') || 'ROOM_DEFAULT';
      const gameType = url.searchParams.get('game') || url.searchParams.get('gameType') || 'bhaabi';
      const defaultSeats = gameType === 'classic-ludo' ? 4 : gameType === 'turbo-ludo' || gameType === 'carrom-strike' ? 2 : 4;
      const playerId = url.searchParams.get('playerId') || request.headers.get('X-Player-ID') || `guest_${Math.random().toString(36).slice(2, 8)}`;
      const nickname = url.searchParams.get('nickname') || request.headers.get('X-Player-Nickname') || `Player_${playerId.slice(-4)}`;
      const role = (url.searchParams.get('role') === 'spectator' ? 'spectator' : 'player') as 'player' | 'spectator';

      const room = await this.getOrInitRoomState(roomId, gameType, defaultSeats);
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      let seatIndex = -1;
      if (role === 'player') {
        const joinResult = room.joinRoom(playerId, nickname);
        seatIndex = joinResult.seatIndex ?? -1;
      }

      // Accept the WebSocket connection
      server.accept();

      const session = { playerId, nickname, seatIndex, role };
      this.sockets.set(server, session);

      // Send initial snapshot with private state filtering
      server.send(JSON.stringify({
        type: 'ROOM_SNAPSHOT',
        payload: this.filterStateForClient(room.getState(), playerId),
        seatIndex,
        role
      }));

      // Broadcast join event
      this.broadcast({
        type: 'PLAYER_JOINED',
        actorSeat: seatIndex,
        payload: { playerId, nickname, role, seatIndex },
        timestamp: Date.now()
      }, server);

      server.addEventListener('message', async (event: MessageEvent) => {
        try {
          const raw = typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data as ArrayBuffer);
          const data = JSON.parse(raw);
          await this.handleClientMessage(server, session, data, room);
        } catch (e: any) {
          server.send(JSON.stringify({ type: 'ERROR', error: e.message || 'Malformed message' }));
        }
      });

      server.addEventListener('close', async () => {
        this.sockets.delete(server);
        if (session.role === 'player') {
          room.handleDisconnect(session.playerId);
          this.broadcast({
            type: 'PLAYER_DISCONNECTED',
            actorSeat: session.seatIndex,
            payload: { playerId: session.playerId, graceSeconds: 10 },
            timestamp: Date.now()
          });
          // Set 10s alarm for bot substitution
          try {
            await this.state.storage.setAlarm(Date.now() + 10000);
          } catch {
            // Alarm fallback if local environment
          }
        }
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname.endsWith('/state')) {
      const room = await this.getOrInitRoomState('ROOM_DEFAULT');
      return new Response(JSON.stringify(room.getState()), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response('Not found', { status: 404 });
  }

  async alarm(): Promise<void> {
    if (!this.roomState) return;
    const now = Date.now();
    const result = this.roomState.evaluateGraceTimeout(now);
    if (result.substitutedSeats.length > 0) {
      for (const seatIdx of result.substitutedSeats) {
        this.broadcast({
          type: 'BOT_PROXY_ASSIGNED',
          actorSeat: seatIdx,
          payload: { reason: 'Grace timeout expired' },
          timestamp: now
        });
      }
      this.broadcastSnapshot();
    }
  }

  private async handleClientMessage(
    sender: WebSocket,
    session: { playerId: string; nickname: string; seatIndex: number; role: 'player' | 'spectator' },
    msg: { type: string; payload?: any },
    room: GamepadRoomState
  ): Promise<void> {
    switch (msg.type) {
      case 'READY': {
        const ready = Boolean(msg.payload?.ready ?? true);
        room.setReady(session.playerId, ready);
        this.broadcastSnapshot();
        break;
      }
      case 'ADD_BOT': {
        const seatIdx = Number(msg.payload?.seatIndex);
        const botName = msg.payload?.botName || `Bot_${seatIdx + 1}`;
        if (!isNaN(seatIdx)) {
          room.addBot(seatIdx, botName);
          this.broadcastSnapshot();
        }
        break;
      }
      case 'START_MATCH': {
        room.startMatch();
        this.broadcastSnapshot();
        break;
      }
      case 'GAME_ACTION': {
        this.broadcast({
          type: 'GAME_ACTION',
          actorSeat: session.seatIndex,
          payload: msg.payload || {},
          timestamp: Date.now()
        });
        break;
      }
      case 'BOARD_ACTION': {
        const actionType = (msg.payload?.actionType || 'MOVE_TOKEN') as
          | 'ROLL_DICE'
          | 'MOVE_TOKEN'
          | 'STRIKER_SHOT'
          | 'TURN_COMPLETE';
        const res = room.submitBoardAction(session.playerId, actionType, msg.payload || {});
        if (!res.ok) {
          sender.send(JSON.stringify({ type: 'ERROR', error: res.error }));
        } else {
          this.broadcast({
            type: 'BOARD_STATE_SYNC',
            actorSeat: session.seatIndex,
            activePlayerSeat: res.activePlayerSeat,
            turnIndex: res.turnIndex,
            payload: msg.payload || {},
            timestamp: Date.now(),
          });
        }
        break;
      }
      case 'CHAT': {
        const text = String(msg.payload?.text || '').slice(0, 100).trim();
        if (text) {
          this.broadcast({
            type: 'CHAT_MESSAGE',
            actorSeat: session.seatIndex,
            payload: { nickname: session.nickname, text },
            timestamp: Date.now()
          });
        }
        break;
      }
      case 'PING': {
        sender.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
        break;
      }
      default:
        sender.send(JSON.stringify({ type: 'UNRECOGNIZED_ACTION', action: msg.type }));
    }
  }

  private filterStateForClient(state: RoomState, playerId: string): any {
    return {
      ...state,
      seats: state.seats.map(s => ({
        ...s,
        isOwnSeat: s.playerId === playerId
      }))
    };
  }

  private broadcast(event: any, excludeSocket?: WebSocket): void {
    const raw = JSON.stringify(event);
    for (const [ws] of this.sockets) {
      if (ws !== excludeSocket && ws.readyState === 1) {
        try {
          ws.send(raw);
        } catch {
          // ignore closed socket errors
        }
      }
    }
  }

  private broadcastSnapshot(): void {
    if (!this.roomState) return;
    const baseState = this.roomState.getState();
    for (const [ws, session] of this.sockets) {
      if (ws.readyState === 1) {
        try {
          ws.send(JSON.stringify({
            type: 'ROOM_SNAPSHOT',
            payload: this.filterStateForClient(baseState, session.playerId),
            seatIndex: session.seatIndex,
            role: session.role
          }));
        } catch {
          // ignore closed socket errors
        }
      }
    }
  }
}
