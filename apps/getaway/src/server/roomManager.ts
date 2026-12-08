// Cloudflare Workers & Node-compatible WebSocket interface
interface WSCompat {
  readyState: number;
  send(data: string): void;
  close?(code?: number, reason?: string): void;
}
type WebSocket = WSCompat;
import { sharedBotEngine } from '../engine/botEngine.ts';
import { TableMemoryManager } from '../engine/botMemory.ts';
import { cardLabel, PLAYER_NAMES, SUIT_NAME, SUIT_SYMBOL } from '../engine/deck.ts';
import {
  calculateStreakBonus,
  evaluateRungTeamPayout,
  evaluateSeatPayout,
  formatCoins,
  MIN_BOOT,
  STARTING_COINS,
} from '../engine/economy.ts';
import {
  applyMove,
  buildSeatTiers,
  createGameState,
  getLegalMoves,
  tierForDifficulty,
} from '../engine/gameEngine.ts';
import { chooseRungMove, chooseRungTrump } from '../engine/rungBotEngine.ts';
import {
  applyRungMove,
  createRungGameState,
  getRungLegalMoves,
  type RungGameState,
  type RungLastTrickSummary,
  selectRungTrump,
} from '../engine/rungEngine.ts';
import {
  clampPaceSeconds,
  DEFAULT_PACE_SECONDS,
  DIFFICULTY_EXPERTISE,
} from '../engine/types.ts';
import type {
  AnimationSpeed,
  GameConfig,
  GameDifficulty,
  GameState,
  GameType,
  HouseRules,
  LastTrickSummary,
  RungVariant,
  Suit,
} from '../engine/types.ts';
import type {
  ClientWSMessage,
  GuestInfo,
  LobbySeat,
  LobbySummary,
  MatchInvite,
  OngoingPublicMatch,
  PublicRoomPreview,
  RoomNotice,
  RoomPhase,
  RoomRole,
  RoomSnapshot,
  RoomVisibility,
  SanitizedGameState,
  SanitizedPlayerState,
  SanitizedRungGameState,
  SanitizedRungPlayerState,
  ServerWSMessage,
} from '../multiplayer/types.ts';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HUMAN_TURN_TIMEOUT_MS = 15000;
const ROOM_IDLE_TTL_MS = 45 * 60 * 1000;
const BOT_NAMES = [
  'Aarav',
  'Priya',
  'Vikram',
  'Meera',
  'Rohan',
  'Ananya',
  'Kabir',
  'Zoya',
];

const SPEED_TIMINGS: Record<
  AnimationSpeed,
  {
    aceLeadDelay: number;
    cleanHold: number;
    thullaHold: number;
  }
> = {
  normal: {
    aceLeadDelay: 1000,
    cleanHold: 1350,
    thullaHold: 2050,
  },
  fast: {
    aceLeadDelay: 450,
    cleanHold: 720,
    thullaHold: 1200,
  },
  instant: {
    aceLeadDelay: 100,
    cleanHold: 240,
    thullaHold: 380,
  },
};

function resolveBotDelayMs(speed: AnimationSpeed, paceSeconds: number): number {
  if (speed === 'instant') return 140;
  if (speed === 'fast') return 1000;
  return clampPaceSeconds(paceSeconds) * 1000;
}

interface ActiveSeatMeta {
  gameSeatId: number;
  lobbySeatIndex: number;
  kind: 'human' | 'bot';
  clientId: string | null;
  name: string;
  connected: boolean;
  botTakeover: boolean;
  botTakeoverReason: 'disconnected' | 'manual' | null;
  coins: number;
  coinReward: number;
  streakBonus: number;
  coinNetDelta: number;
}

interface ConnectionRecord {
  ws: WebSocket;
  clientId: string;
  roomCode: string;
  name: string;
  role: RoomRole;
}

interface PresenceRecord {
  ws: WebSocket;
  clientId: string;
  name: string;
  coins: number;
  currentStreak: number;
  roomCode: string | null;
  role: RoomRole | null;
  connectedAt: number;
}

interface RoomState {
  code: string;
  gameType: GameType;
  rungVariant: RungVariant;
  visibility: RoomVisibility;
  phase: RoomPhase;
  hostClientId: string;
  maxPlayers: number;
  bootAmount: number;
  dealNumber: number;
  difficulty: GameDifficulty;
  rules: HouseRules;
  speed: AnimationSpeed;
  paceSeconds: number;
  seats: LobbySeat[];
  clientCoins: Map<string, number>;
  clientStreaks: Map<string, number>;
  guests: Map<string, GuestInfo>;
  connections: Map<string, WebSocket>;
  declinedClientIds: Set<string>;
  game: GameState | null;
  rungGame: RungGameState | null;
  rungResolvingSummary: RungLastTrickSummary | null;
  lastRungCallerSeat: number | null;
  activeSeats: ActiveSeatMeta[];
  memoryManager: TableMemoryManager | null;
  resolvingSummary: LastTrickSummary | null;
  turnEndsAt: number | null;
  turnDurationMs: number;
  turnTimer: ReturnType<typeof setTimeout> | null;
  resolveTimer: ReturnType<typeof setTimeout> | null;
  disconnectTimers: Map<string, ReturnType<typeof setTimeout>>;
  notices: RoomNotice[];
  createdAt: number;
  startedAt: number | null;
  lastActivityAt: number;
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function sanitizeBoot(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return MIN_BOOT;
  return Math.max(MIN_BOOT, Math.floor(num));
}

function sanitizeCoins(raw: unknown, fallback: number = STARTING_COINS): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function createEmptySeats(count: number): LobbySeat[] {
  return Array.from({ length: count }, (_, idx) => ({
    seatIndex: idx,
    kind: 'empty',
    name: `Seat ${idx + 1}`,
  }));
}

export class RoomManager {
  private rooms: Map<string, RoomState> = new Map();
  private socketToConn: Map<WebSocket, ConnectionRecord> = new Map();
  private presenceByClient: Map<string, PresenceRecord> = new Map();
  private socketToClientId: Map<WebSocket, string> = new Map();
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor() {
    this.cleanupInterval = setInterval(() => this.pruneIdleRooms(), 60_000);
    if (typeof (this.cleanupInterval as any)?.unref === 'function') {
      (this.cleanupInterval as any).unref();
    }
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      const bytes = crypto.getRandomValues(new Uint8Array(4));
      for (let i = 0; i < 4; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  createRoom(options: {
    hostClientId?: string;
    gameType?: GameType;
    rungVariant?: RungVariant;
    visibility?: RoomVisibility;
    maxPlayers?: number;
    bootAmount?: number;
    difficulty?: GameDifficulty;
    rules?: HouseRules;
    speed?: AnimationSpeed;
    paceSeconds?: number;
  }): { code: string } {
    const code = this.generateUniqueCode();
    const gameType: GameType = options.gameType === 'rung' ? 'rung' : 'getaway';
    const rungVariant: RungVariant =
      options.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar';
    const visibility: RoomVisibility =
      options.visibility === 'public' ? 'public' : 'private';
    const maxPlayers =
      gameType === 'rung'
        ? 4
        : Math.max(2, Math.min(8, Number(options.maxPlayers) || 4));
    const bootAmount = sanitizeBoot(options.bootAmount);
    const difficulty: GameDifficulty =
      options.difficulty === 'easy' ||
      options.difficulty === 'medium' ||
      options.difficulty === 'hard'
        ? options.difficulty
        : 'medium';
    const rules: HouseRules = {
      thullaLeadRule:
        options.rules?.thullaLeadRule === 'highest' ? 'highest' : 'victim',
      lastCardEscapeRule:
        options.rules?.lastCardEscapeRule === 'mustLead'
          ? 'mustLead'
          : 'immediate',
    };
    const speed: AnimationSpeed =
      options.speed === 'fast' || options.speed === 'instant'
        ? options.speed
        : 'normal';
    const paceSeconds =
      options.paceSeconds !== undefined
        ? clampPaceSeconds(options.paceSeconds)
        : DEFAULT_PACE_SECONDS;

    const now = Date.now();
    const room: RoomState = {
      code,
      gameType,
      rungVariant,
      visibility,
      phase: 'lobby',
      hostClientId: options.hostClientId || '',
      maxPlayers,
      bootAmount,
      dealNumber: 0,
      difficulty,
      rules,
      speed,
      paceSeconds,
      seats: createEmptySeats(maxPlayers),
      clientCoins: new Map(),
      clientStreaks: new Map(),
      guests: new Map(),
      connections: new Map(),
      declinedClientIds: new Set(),
      game: null,
      rungGame: null,
      rungResolvingSummary: null,
      lastRungCallerSeat: null,
      activeSeats: [],
      memoryManager: null,
      resolvingSummary: null,
      turnEndsAt: null,
      turnDurationMs: 0,
      turnTimer: null,
      resolveTimer: null,
      disconnectTimers: new Map(),
      notices: [],
      createdAt: now,
      startedAt: null,
      lastActivityAt: now,
    };

    this.rooms.set(code, room);
    return { code };
  }

  getOngoingPublicMatches(): OngoingPublicMatch[] {
    const matches: OngoingPublicMatch[] = [];
    for (const room of this.rooms.values()) {
      if (room.visibility !== 'public' || room.phase !== 'playing') {
        continue;
      }
      const isRung = room.gameType === 'rung';
      const activeGameOver = isRung
        ? !room.rungGame || room.rungGame.isGameOver
        : !room.game || room.game.isGameOver;
      if (activeGameOver) {
        continue;
      }
      const hostSeat = room.seats.find((s) => s.clientId === room.hostClientId);
      const firstHuman = room.activeSeats.find((s) => s.kind === 'human');
      const hostName = hostSeat?.name ?? firstHuman?.name ?? 'Public Table';
      const humanCount = room.activeSeats.filter(
        (s) => s.kind === 'human' && s.connected
      ).length;
      if (humanCount === 0 && room.guests.size === 0) {
        continue;
      }
      const playerCount = isRung ? 4 : room.game!.players.length;
      const trickNumber = isRung
        ? room.rungGame!.trickNumber
        : room.game!.trickNumber;
      matches.push({
        code: room.code,
        gameType: room.gameType,
        rungVariant: isRung ? room.rungVariant : undefined,
        hostName,
        playerCount,
        maxPlayers: room.maxPlayers,
        humanCount,
        bootAmount: room.bootAmount,
        potAmount: playerCount * room.bootAmount,
        trickNumber,
        guestCount: room.guests.size,
        difficulty: room.difficulty,
        startedAt: room.startedAt ?? room.createdAt,
      });
    }
    matches.sort((a, b) => b.startedAt - a.startedAt);
    return matches;
  }

  getRoomPreview(rawCode: string): PublicRoomPreview {
    const code = sanitizeCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { exists: false, code };
    }
    const filledSeats = room.seats.filter((s) => s.kind !== 'empty').length;
    const hostSeat = room.seats.find((s) => s.clientId === room.hostClientId);
    const hostGuest = room.guests.get(room.hostClientId);
    const hostName = hostSeat?.name ?? hostGuest?.name ?? 'Host';

    return {
      exists: true,
      code: room.code,
      gameType: room.gameType,
      rungVariant: room.rungVariant,
      visibility: room.visibility,
      phase: room.phase,
      hostName,
      maxPlayers: room.maxPlayers,
      bootAmount: room.bootAmount,
      filledSeats,
      openSeats: Math.max(0, room.maxPlayers - filledSeats),
      guestCount: room.guests.size,
      difficulty: room.difficulty,
      rules: room.rules,
    };
  }

  handleMessage(ws: WebSocket, raw: string): void {
    let msg: ClientWSMessage;
    try {
      msg = JSON.parse(raw) as ClientWSMessage;
    } catch {
      this.send(ws, { type: 'room:error', message: 'Invalid JSON message.' });
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'presence:hello':
        this.handlePresenceHello(ws, msg);
        break;
      case 'presence:update':
        this.handlePresenceUpdate(ws, msg);
        break;
      case 'match:create_public':
        this.handleCreatePublicMatch(ws, msg);
        break;
      case 'match:accept':
        this.handleAcceptMatch(ws, msg);
        break;
      case 'match:decline':
        this.handleDeclineMatch(ws, msg.code);
        break;
      case 'room:join':
        this.handleJoin(ws, msg);
        break;
      case 'room:switch_role':
        this.handleSwitchRole(ws, msg.role, msg.seatIndex);
        break;
      case 'room:swap_seat':
        this.handleSwapSeat(ws, msg.seatIndex);
        break;
      case 'room:fill_bot':
        this.handleFillBot(ws, msg.seatIndex);
        break;
      case 'room:clear_seat':
        this.handleClearSeat(ws, msg.seatIndex);
        break;
      case 'room:update_settings':
        this.handleUpdateSettings(ws, msg);
        break;
      case 'room:start_game':
        this.handleStartGame(ws);
        break;
      case 'room:select_trump':
        this.handleSelectRungTrump(ws, msg.suit);
        break;
      case 'room:play_card':
        this.handlePlayCard(ws, msg.cardId);
        break;
      case 'room:toggle_auto_bot':
        this.handleToggleAutoBot(ws, Boolean(msg.enabled));
        break;
      case 'room:deal_again':
        this.handleDealAgain(ws);
        break;
      case 'room:return_lobby':
        this.handleReturnLobby(ws);
        break;
      case 'room:leave':
        this.handleExplicitLeave(ws);
        break;
    }
  }

  private registerPresence(
    ws: WebSocket,
    clientId: string,
    name: string,
    coins: number,
    currentStreak: number
  ): PresenceRecord {
    const existing = this.presenceByClient.get(clientId);
    if (existing && existing.ws !== ws) {
      this.socketToClientId.delete(existing.ws);
    }
    const record: PresenceRecord = {
      ws,
      clientId,
      name,
      coins,
      currentStreak,
      roomCode: existing?.roomCode ?? null,
      role: existing?.role ?? null,
      connectedAt: existing?.connectedAt ?? Date.now(),
    };
    this.presenceByClient.set(clientId, record);
    this.socketToClientId.set(ws, clientId);
    return record;
  }

  private handlePresenceHello(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'presence:hello' }>
  ): void {
    const clientId =
      typeof msg.clientId === 'string' && msg.clientId.trim().length >= 4
        ? msg.clientId.trim().slice(0, 48)
        : crypto.randomUUID();
    const name = sanitizeName(msg.name, 'Player');
    const coins = sanitizeCoins(msg.coins, STARTING_COINS);
    const currentStreak = Math.max(0, Math.floor(Number(msg.currentStreak) || 0));

    const record = this.registerPresence(ws, clientId, name, coins, currentStreak);
    const activeConn = this.socketToConn.get(ws);
    record.roomCode = activeConn?.roomCode ?? null;
    record.role = activeConn?.role ?? null;

    this.broadcastLobbyState();
  }

  private handlePresenceUpdate(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'presence:update' }>
  ): void {
    const clientId = this.socketToClientId.get(ws);
    if (!clientId) return;
    const record = this.presenceByClient.get(clientId);
    if (!record) return;

    if (typeof msg.name === 'string') {
      record.name = sanitizeName(msg.name, record.name);
    }
    if (typeof msg.coins === 'number' && Number.isFinite(msg.coins) && msg.coins >= 0) {
      record.coins = Math.floor(msg.coins);
      // Keep room balance synced if player claimed a refill while in lobby
      if (record.roomCode) {
        const room = this.rooms.get(record.roomCode);
        if (room && room.phase === 'lobby') {
          room.clientCoins.set(clientId, record.coins);
          const seat = room.seats.find(
            (s) => s.kind === 'human' && s.clientId === clientId
          );
          if (seat) {
            seat.coins = record.coins;
            this.broadcastRoom(room);
          }
        }
      }
    }
    if (
      typeof msg.currentStreak === 'number' &&
      Number.isFinite(msg.currentStreak) &&
      msg.currentStreak >= 0
    ) {
      record.currentStreak = Math.floor(msg.currentStreak);
    }

    this.broadcastLobbyState();
  }

  private handleCreatePublicMatch(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'match:create_public' }>
  ): void {
    const clientId =
      typeof msg.clientId === 'string' && msg.clientId.trim().length >= 4
        ? msg.clientId.trim().slice(0, 48)
        : this.socketToClientId.get(ws) ?? crypto.randomUUID();
    const name = sanitizeName(msg.name, 'Player');
    const coins = sanitizeCoins(msg.coins, STARTING_COINS);
    const currentStreak = Math.max(0, Math.floor(Number(msg.currentStreak) || 0));
    const bootAmount = sanitizeBoot(msg.bootAmount);

    if (coins < bootAmount) {
      this.send(ws, {
        type: 'room:error',
        message: `You need at least ${formatCoins(bootAmount)} coins to start this public match.`,
      });
      return;
    }

    this.registerPresence(ws, clientId, name, coins, currentStreak);

    const { code } = this.createRoom({
      hostClientId: clientId,
      gameType: msg.gameType === 'rung' ? 'rung' : 'getaway',
      rungVariant:
        msg.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar',
      visibility: 'public',
      maxPlayers: msg.gameType === 'rung' ? 4 : msg.maxPlayers,
      bootAmount,
      difficulty: msg.difficulty,
      rules: msg.rules,
      speed: msg.speed,
      paceSeconds: msg.paceSeconds,
    });

    this.handleJoin(ws, {
      type: 'room:join',
      code,
      clientId,
      name,
      role: 'player',
      coins,
      currentStreak,
    });
  }

  private handleAcceptMatch(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'match:accept' }>
  ): void {
    const code = sanitizeCode(msg.code);
    const room = this.rooms.get(code);
    if (!room || room.visibility !== 'public') {
      this.send(ws, {
        type: 'room:error',
        message: 'That public match is no longer available.',
      });
      this.broadcastLobbyState();
      return;
    }

    if (room.phase !== 'lobby') {
      this.send(ws, {
        type: 'room:error',
        message: 'That match already started — you can watch it as a Guest from Ongoing Matches.',
      });
      this.broadcastLobbyState();
      return;
    }

    const coins = sanitizeCoins(msg.coins, STARTING_COINS);
    if (coins < room.bootAmount) {
      this.send(ws, {
        type: 'room:error',
        message: `You need ${formatCoins(room.bootAmount)} coins to join this match.`,
      });
      return;
    }

    const openSeat = room.seats.find((s) => s.kind === 'empty');
    if (!openSeat) {
      this.send(ws, {
        type: 'room:error',
        message: 'All seats in that public match are now filled.',
      });
      this.broadcastLobbyState();
      return;
    }

    this.handleJoin(ws, {
      type: 'room:join',
      code,
      clientId: msg.clientId,
      name: msg.name,
      role: 'player',
      coins,
      currentStreak: msg.currentStreak,
    });

    // If accepting filled the final open seat of this public match, auto-start immediately!
    const refreshed = this.rooms.get(code);
    if (refreshed && refreshed.phase === 'lobby' && refreshed.visibility === 'public') {
      const filled = refreshed.seats.filter((s) => s.kind !== 'empty');
      if (filled.length >= refreshed.maxPlayers && filled.length >= 2) {
        const underfunded = filled.find(
          (s) =>
            s.kind === 'human' &&
            (s.coins ?? STARTING_COINS) < refreshed.bootAmount
        );
        if (!underfunded) {
          this.launchDeal(refreshed, filled);
        }
      }
    }
  }

  private handleDeclineMatch(ws: WebSocket, rawCode: string): void {
    const clientId = this.socketToClientId.get(ws);
    if (!clientId) return;
    const code = sanitizeCode(rawCode);
    const room = this.rooms.get(code);
    if (room) {
      room.declinedClientIds.add(clientId);
    }
    this.sendLobbyStateTo(clientId);
  }

  handleDisconnect(ws: WebSocket): void {
    // Remove presence entry if this socket is still the active presence socket
    const presenceClientId = this.socketToClientId.get(ws);
    if (presenceClientId) {
      this.socketToClientId.delete(ws);
      const entry = this.presenceByClient.get(presenceClientId);
      if (entry && entry.ws === ws) {
        this.presenceByClient.delete(presenceClientId);
      }
    }

    const conn = this.socketToConn.get(ws);
    if (!conn) {
      if (presenceClientId) this.broadcastLobbyState();
      return;
    }
    this.socketToConn.delete(ws);

    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      this.broadcastLobbyState();
      return;
    }

    // Only process if this socket is still the active socket for clientId
    if (room.connections.get(conn.clientId) !== ws) {
      this.broadcastLobbyState();
      return;
    }
    room.connections.delete(conn.clientId);
    room.lastActivityAt = Date.now();

    // Case 1: Active game — trigger seamless Bot Active takeover for disconnected human!
    if (room.phase === 'playing') {
      const activeSeat = room.activeSeats.find(
        (s) => s.kind === 'human' && s.clientId === conn.clientId
      );
      if (activeSeat) {
        activeSeat.connected = false;
        activeSeat.botTakeover = true;
        activeSeat.botTakeoverReason = 'disconnected';
        this.pushNotice(
          room,
          `${activeSeat.name} disconnected — Bot Active`,
          'warning'
        );

        const lobbySeat = room.seats[activeSeat.lobbySeatIndex];
        if (lobbySeat && lobbySeat.clientId === conn.clientId) {
          lobbySeat.connected = false;
        }

        this.broadcastRoom(room);
        this.broadcastLobbyState();

        if (room.gameType === 'rung') {
          if (
            room.rungGame &&
            !room.rungGame.isGameOver &&
            room.rungResolvingSummary === null &&
            room.rungGame.currentTurnId === activeSeat.gameSeatId
          ) {
            this.scheduleCurrentRungTurn(room);
          }
        } else if (
          room.game &&
          !room.game.isGameOver &&
          room.resolvingSummary === null &&
          room.game.currentTurnId === activeSeat.gameSeatId
        ) {
          this.scheduleCurrentTurn(room);
        }
        return;
      }

      if (room.guests.has(conn.clientId)) {
        room.guests.delete(conn.clientId);
        this.broadcastRoom(room);
        this.broadcastLobbyState();
      }
      return;
    }

    // Case 2: Lobby disconnect
    const seat = room.seats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (seat) {
      seat.connected = false;
      this.broadcastRoom(room);

      const graceMs = room.visibility === 'public' ? 6_000 : 20_000;
      const graceTimer = setTimeout(() => {
        room.disconnectTimers.delete(conn.clientId);
        if (room.connections.has(conn.clientId)) return;
        if (room.phase !== 'lobby') return;

        const targetSeat = room.seats.find(
          (s) => s.kind === 'human' && s.clientId === conn.clientId
        );
        if (targetSeat) {
          const oldName = targetSeat.name;
          targetSeat.kind = 'empty';
          targetSeat.name = `Seat ${targetSeat.seatIndex + 1}`;
          targetSeat.clientId = undefined;
          targetSeat.connected = undefined;
          targetSeat.isHost = undefined;
          targetSeat.coins = undefined;
          this.pushNotice(room, `${oldName} left the lobby`, 'info');
          this.ensureValidHost(room);
          this.cleanupEmptyPublicLobby(room);
          if (this.rooms.has(room.code)) {
            this.broadcastRoom(room);
          }
          this.broadcastLobbyState();
        }
      }, graceMs);
      room.disconnectTimers.set(conn.clientId, graceTimer);
      this.broadcastLobbyState();
      return;
    }

    if (room.guests.has(conn.clientId)) {
      room.guests.delete(conn.clientId);
      this.ensureValidHost(room);
      this.broadcastRoom(room);
    }
    this.broadcastLobbyState();
  }

  private cleanupEmptyPublicLobby(room: RoomState): void {
    if (room.visibility !== 'public' || room.phase !== 'lobby') return;
    const anyHumanConnected = room.seats.some(
      (s) => s.kind === 'human' && s.clientId && room.connections.has(s.clientId)
    );
    if (!anyHumanConnected && room.guests.size === 0) {
      this.clearRoomTimers(room);
      for (const t of room.disconnectTimers.values()) clearTimeout(t);
      this.rooms.delete(room.code);
    }
  }

  private handleJoin(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'room:join' }>
  ): void {
    const code = sanitizeCode(msg.code);
    const room = this.rooms.get(code);
    if (!room) {
      this.send(ws, {
        type: 'room:error',
        message: `Room "${code || '?'}" not found or expired.`,
        fatal: true,
      });
      return;
    }

    const clientId =
      typeof msg.clientId === 'string' && msg.clientId.trim().length >= 4
        ? msg.clientId.trim().slice(0, 48)
        : this.socketToClientId.get(ws) ?? crypto.randomUUID();
    const name = sanitizeName(msg.name, 'Player');
    const desiredRole: RoomRole = msg.role === 'guest' ? 'guest' : 'player';

    const incomingCoins = sanitizeCoins(
      msg.coins,
      this.presenceByClient.get(clientId)?.coins ?? STARTING_COINS
    );
    const incomingStreak = Math.max(
      0,
      Math.floor(
        Number(
          msg.currentStreak ??
            this.presenceByClient.get(clientId)?.currentStreak ??
            0
        ) || 0
      )
    );

    const presence = this.registerPresence(
      ws,
      clientId,
      name,
      incomingCoins,
      incomingStreak
    );

    if (!room.clientCoins.has(clientId)) {
      room.clientCoins.set(clientId, incomingCoins);
    } else if (room.phase === 'lobby') {
      room.clientCoins.set(clientId, incomingCoins);
    }
    if (!room.clientStreaks.has(clientId)) {
      room.clientStreaks.set(clientId, incomingStreak);
    }
    const playerCoins = room.clientCoins.get(clientId) ?? STARTING_COINS;

    // Detach any prior room connection for this socket cleanly (without dropping presence)
    const prior = this.socketToConn.get(ws);
    if (prior && prior.roomCode !== code) {
      this.detachFromCurrentRoom(ws, false);
    }

    // Cancel pending disconnect grace timer if reconnecting
    const pendingTimer = room.disconnectTimers.get(clientId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      room.disconnectTimers.delete(clientId);
    }

    const prevSocket = room.connections.get(clientId);
    if (prevSocket && prevSocket !== ws) {
      this.socketToConn.delete(prevSocket);
    }
    room.connections.set(clientId, ws);
    room.lastActivityAt = Date.now();

    if (!room.hostClientId) {
      room.hostClientId = clientId;
    }

    // Check if clientId is RECONNECTING to an active seat in an ongoing game
    if (room.phase === 'playing') {
      const existingActive = room.activeSeats.find(
        (s) => s.kind === 'human' && s.clientId === clientId
      );
      if (existingActive) {
        const wasBotActive = existingActive.botTakeover;
        existingActive.connected = true;
        if (existingActive.botTakeoverReason === 'disconnected') {
          existingActive.botTakeover = false;
          existingActive.botTakeoverReason = null;
        }
        const lobbySeat = room.seats[existingActive.lobbySeatIndex];
        if (lobbySeat && lobbySeat.clientId === clientId) {
          lobbySeat.connected = true;
        }
        this.socketToConn.set(ws, {
          ws,
          clientId,
          roomCode: code,
          name: existingActive.name,
          role: 'player',
        });
        presence.roomCode = code;
        presence.role = 'player';
        if (wasBotActive && !existingActive.botTakeover) {
          this.pushNotice(
            room,
            `${existingActive.name} reconnected — back in control`,
            'success'
          );
          if (room.gameType === 'rung') {
            if (
              room.rungGame &&
              !room.rungGame.isGameOver &&
              room.rungResolvingSummary === null &&
              room.rungGame.currentTurnId === existingActive.gameSeatId
            ) {
              this.scheduleCurrentRungTurn(room);
            }
          } else if (
            room.game &&
            !room.game.isGameOver &&
            room.resolvingSummary === null &&
            room.game.currentTurnId === existingActive.gameSeatId
          ) {
            this.scheduleCurrentTurn(room);
          }
        }
        this.broadcastRoom(room);
        this.broadcastLobbyState();
        return;
      }

      // New joiner while game is already in progress joins as Guest (Watcher)
      room.guests.set(clientId, { clientId, name, connected: true });
      this.socketToConn.set(ws, {
        ws,
        clientId,
        roomCode: code,
        name,
        role: 'guest',
      });
      presence.roomCode = code;
      presence.role = 'guest';
      this.pushNotice(room, `${name} is watching as Guest`, 'info');
      this.broadcastRoom(room);
      this.broadcastLobbyState();
      return;
    }

    // Phase === 'lobby'
    const alreadySeated = room.seats.find(
      (s) => s.kind === 'human' && s.clientId === clientId
    );
    if (alreadySeated) {
      alreadySeated.name = name;
      alreadySeated.connected = true;
      alreadySeated.isHost = room.hostClientId === clientId;
      alreadySeated.coins = playerCoins;
      room.guests.delete(clientId);
      this.socketToConn.set(ws, {
        ws,
        clientId,
        roomCode: code,
        name,
        role: 'player',
      });
      presence.roomCode = code;
      presence.role = 'player';
      this.broadcastRoom(room);
      this.broadcastLobbyState();
      return;
    }

    let assignedRole: RoomRole = desiredRole;
    if (desiredRole === 'player') {
      const openSeat = room.seats.find((s) => s.kind === 'empty');
      if (openSeat) {
        openSeat.kind = 'human';
        openSeat.name = name;
        openSeat.clientId = clientId;
        openSeat.connected = true;
        openSeat.isHost = room.hostClientId === clientId;
        openSeat.difficulty = undefined;
        openSeat.coins = playerCoins;
        room.guests.delete(clientId);
        this.pushNotice(
          room,
          `${name} took Seat ${openSeat.seatIndex + 1}`,
          'success'
        );
      } else {
        assignedRole = 'guest';
        room.guests.set(clientId, { clientId, name, connected: true });
        this.pushNotice(
          room,
          `Table full — ${name} joined as Guest watcher`,
          'info'
        );
      }
    } else {
      room.guests.set(clientId, { clientId, name, connected: true });
      this.pushNotice(room, `${name} joined as Guest watcher`, 'info');
    }

    this.socketToConn.set(ws, {
      ws,
      clientId,
      roomCode: code,
      name,
      role: assignedRole,
    });
    presence.roomCode = code;
    presence.role = assignedRole;
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleSwitchRole(
    ws: WebSocket,
    role: RoomRole,
    seatIndex?: number
  ): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;

    const presence = this.presenceByClient.get(conn.clientId);

    if (role === 'guest') {
      const seat = room.seats.find(
        (s) => s.kind === 'human' && s.clientId === conn.clientId
      );
      if (seat) {
        seat.kind = 'empty';
        seat.name = `Seat ${seat.seatIndex + 1}`;
        seat.clientId = undefined;
        seat.connected = undefined;
        seat.isHost = undefined;
        seat.coins = undefined;
      }
      room.guests.set(conn.clientId, {
        clientId: conn.clientId,
        name: conn.name,
        connected: true,
      });
      conn.role = 'guest';
      if (presence) presence.role = 'guest';
      this.pushNotice(room, `${conn.name} switched to Guest watcher`, 'info');
      this.broadcastRoom(room);
      this.broadcastLobbyState();
      return;
    }

    const already = room.seats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (already) return;

    const targetSeat =
      typeof seatIndex === 'number' &&
      seatIndex >= 0 &&
      seatIndex < room.seats.length &&
      room.seats[seatIndex].kind === 'empty'
        ? room.seats[seatIndex]
        : room.seats.find((s) => s.kind === 'empty');

    if (!targetSeat) {
      this.send(ws, {
        type: 'room:error',
        message: 'No open seats available. Clear a bot seat or increase table size.',
      });
      return;
    }

    targetSeat.kind = 'human';
    targetSeat.name = conn.name;
    targetSeat.clientId = conn.clientId;
    targetSeat.connected = true;
    targetSeat.isHost = room.hostClientId === conn.clientId;
    targetSeat.coins = room.clientCoins.get(conn.clientId) ?? STARTING_COINS;
    room.guests.delete(conn.clientId);
    conn.role = 'player';
    if (presence) presence.role = 'player';
    this.pushNotice(
      room,
      `${conn.name} took Seat ${targetSeat.seatIndex + 1}`,
      'success'
    );
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleSwapSeat(ws: WebSocket, targetSeatIndex: number): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;

    if (
      !Number.isInteger(targetSeatIndex) ||
      targetSeatIndex < 0 ||
      targetSeatIndex >= room.seats.length
    ) {
      return;
    }

    const currentSeat = room.seats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    const targetSeat = room.seats[targetSeatIndex];
    if (!currentSeat || targetSeat.kind !== 'empty') return;
    if (currentSeat.seatIndex === targetSeat.seatIndex) return;

    targetSeat.kind = 'human';
    targetSeat.name = currentSeat.name;
    targetSeat.clientId = currentSeat.clientId;
    targetSeat.connected = currentSeat.connected;
    targetSeat.isHost = currentSeat.isHost;
    targetSeat.coins = currentSeat.coins;

    currentSeat.kind = 'empty';
    currentSeat.name = `Seat ${currentSeat.seatIndex + 1}`;
    currentSeat.clientId = undefined;
    currentSeat.connected = undefined;
    currentSeat.isHost = undefined;
    currentSeat.coins = undefined;

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleFillBot(ws: WebSocket, seatIndex: number): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;

    const isSeatedPlayer = room.seats.some(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (conn.clientId !== room.hostClientId && !isSeatedPlayer) {
      this.send(ws, {
        type: 'room:error',
        message: 'Only seated players or the host can fill seats with bots.',
      });
      return;
    }

    if (
      !Number.isInteger(seatIndex) ||
      seatIndex < 0 ||
      seatIndex >= room.seats.length
    ) {
      return;
    }

    const seat = room.seats[seatIndex];
    if (seat.kind !== 'empty') return;

    const usedNames = new Set(room.seats.map((s) => s.name));
    const pickBase =
      BOT_NAMES.find((n) => !usedNames.has(`${n} Bot`) && !usedNames.has(n)) ??
      PLAYER_NAMES[seatIndex] ??
      `Bot ${seatIndex + 1}`;

    seat.kind = 'bot';
    seat.name = `${pickBase} Bot`;
    seat.difficulty = room.difficulty;
    seat.clientId = undefined;
    seat.connected = true;
    seat.isHost = false;
    seat.coins = Math.max(STARTING_COINS, room.bootAmount * 10);
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleClearSeat(ws: WebSocket, seatIndex: number): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;

    const isSeatedPlayer = room.seats.some(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (conn.clientId !== room.hostClientId && !isSeatedPlayer) return;

    if (
      !Number.isInteger(seatIndex) ||
      seatIndex < 0 ||
      seatIndex >= room.seats.length
    ) {
      return;
    }

    const seat = room.seats[seatIndex];
    if (seat.kind !== 'bot') return;

    seat.kind = 'empty';
    seat.name = `Seat ${seatIndex + 1}`;
    seat.difficulty = undefined;
    seat.connected = undefined;
    seat.coins = undefined;
    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleUpdateSettings(
    ws: WebSocket,
    msg: Extract<ClientWSMessage, { type: 'room:update_settings' }>
  ): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;
    if (conn.clientId !== room.hostClientId) {
      this.send(ws, {
        type: 'room:error',
        message: 'Only the room host can update table settings.',
      });
      return;
    }

    if (typeof msg.bootAmount === 'number' && Number.isFinite(msg.bootAmount)) {
      const hostCoins = room.clientCoins.get(room.hostClientId) ?? STARTING_COINS;
      const requestedBoot = sanitizeBoot(msg.bootAmount);
      room.bootAmount = Math.max(
        MIN_BOOT,
        Math.min(Math.max(MIN_BOOT, hostCoins), requestedBoot)
      );
      // Ensure filled bots always have enough virtual coins for updated boot
      for (const s of room.seats) {
        if (s.kind === 'bot') {
          s.coins = Math.max(s.coins ?? STARTING_COINS, room.bootAmount * 10);
        }
      }
    }

    if (
      msg.difficulty === 'easy' ||
      msg.difficulty === 'medium' ||
      msg.difficulty === 'hard'
    ) {
      room.difficulty = msg.difficulty;
      for (const s of room.seats) {
        if (s.kind === 'bot') s.difficulty = msg.difficulty;
      }
    }

    if (msg.rules) {
      room.rules = {
        thullaLeadRule:
          msg.rules.thullaLeadRule === 'highest' ? 'highest' : 'victim',
        lastCardEscapeRule:
          msg.rules.lastCardEscapeRule === 'mustLead'
            ? 'mustLead'
            : 'immediate',
      };
    }

    if (
      msg.speed === 'normal' ||
      msg.speed === 'fast' ||
      msg.speed === 'instant'
    ) {
      room.speed = msg.speed;
    }

    if (
      msg.rungVariant === 'single_sar' ||
      msg.rungVariant === 'double_sar'
    ) {
      room.rungVariant = msg.rungVariant;
    }

    if (typeof msg.paceSeconds === 'number') {
      room.paceSeconds = clampPaceSeconds(msg.paceSeconds);
    }

    if (typeof msg.maxPlayers === 'number' && room.gameType !== 'rung') {
      const nextMax = Math.max(2, Math.min(8, Math.floor(msg.maxPlayers)));
      if (nextMax > room.seats.length) {
        for (let i = room.seats.length; i < nextMax; i++) {
          room.seats.push({
            seatIndex: i,
            kind: 'empty',
            name: `Seat ${i + 1}`,
          });
        }
        room.maxPlayers = nextMax;
      } else if (nextMax < room.seats.length) {
        const removedHumans = room.seats
          .slice(nextMax)
          .filter((s) => s.kind === 'human');
        if (removedHumans.length === 0) {
          room.seats = room.seats.slice(0, nextMax);
          room.maxPlayers = nextMax;
        } else {
          this.send(ws, {
            type: 'room:error',
            message: 'Cannot shrink table below currently seated players.',
          });
        }
      }
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleStartGame(ws: WebSocket): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'lobby') return;

    const isSeatedHuman = room.seats.some(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    // In Public matches, ANY seated human player can click Start Game once 2+ players are ready
    // so joined players never have to wait indefinitely for remaining seats or a slow host.
    const canStartThisRoom =
      room.visibility === 'public'
        ? isSeatedHuman || conn.clientId === room.hostClientId
        : conn.clientId === room.hostClientId;

    if (!canStartThisRoom) {
      this.send(ws, {
        type: 'room:error',
        message: 'Only the host can start a private room deal.',
      });
      return;
    }

    const filled = room.seats.filter((s) => s.kind !== 'empty');
    if (filled.length < 2) {
      this.send(ws, {
        type: 'room:error',
        message: 'Need at least 2 seated players (or bots) before starting.',
      });
      return;
    }

    const underfunded = filled.find(
      (s) =>
        s.kind === 'human' &&
        (s.coins ?? STARTING_COINS) < room.bootAmount
    );
    if (underfunded) {
      this.send(ws, {
        type: 'room:error',
        message: `${underfunded.name} needs at least ${formatCoins(room.bootAmount)} coins to boot in.`,
      });
      return;
    }

    this.launchDeal(room, filled);
  }

  private handleDealAgain(ws: WebSocket): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'playing') return;

    const isSeatedHuman = room.seats.some(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    const canDealAgain =
      room.visibility === 'public'
        ? isSeatedHuman || conn.clientId === room.hostClientId
        : conn.clientId === room.hostClientId;

    if (!canDealAgain) {
      this.send(ws, {
        type: 'room:error',
        message: 'Only the host can deal the next hand.',
      });
      return;
    }

    const filled = room.seats.filter((s) => s.kind !== 'empty');
    if (filled.length < 2) return;
    const underfunded = filled.find(
      (s) =>
        s.kind === 'human' &&
        (s.coins ?? STARTING_COINS) < room.bootAmount
    );
    if (underfunded) {
      this.send(ws, {
        type: 'room:error',
        message: `${underfunded.name} has fewer than ${formatCoins(room.bootAmount)} coins for the next boot.`,
      });
      return;
    }
    this.launchDeal(room, filled);
  }

  private handleReturnLobby(ws: WebSocket): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || conn.clientId !== room.hostClientId) return;

    this.clearRoomTimers(room);
    room.phase = 'lobby';
    room.game = null;
    room.rungGame = null;
    room.rungResolvingSummary = null;
    room.activeSeats = [];
    room.memoryManager = null;
    room.resolvingSummary = null;
    room.turnEndsAt = null;
    room.turnDurationMs = 0;
    room.startedAt = null;

    for (const s of room.seats) {
      if (s.kind === 'human' && s.clientId && !room.connections.has(s.clientId)) {
        s.kind = 'empty';
        s.name = `Seat ${s.seatIndex + 1}`;
        s.clientId = undefined;
        s.connected = undefined;
        s.isHost = undefined;
        s.coins = undefined;
      }
    }

    this.pushNotice(room, 'Returned to room lobby', 'info');
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private fillRemainingRungSeatsWithBots(room: RoomState): LobbySeat[] {
    const usedNames = new Set(room.seats.map((s) => s.name));
    for (let i = 0; i < 4; i++) {
      const seat = room.seats[i];
      if (!seat || seat.kind !== 'empty') continue;
      const pickBase =
        BOT_NAMES.find((n) => !usedNames.has(`${n} Bot`) && !usedNames.has(n)) ??
        PLAYER_NAMES[i] ??
        `Bot ${i + 1}`;
      const botName = `${pickBase} Bot`;
      usedNames.add(botName);
      seat.kind = 'bot';
      seat.name = botName;
      seat.difficulty = room.difficulty;
      seat.clientId = undefined;
      seat.connected = true;
      seat.isHost = false;
      seat.coins = Math.max(STARTING_COINS, room.bootAmount * 10);
    }
    return room.seats.slice(0, 4);
  }

  private launchDeal(room: RoomState, filledSeats: LobbySeat[]): void {
    if (room.gameType === 'rung') {
      this.launchRungDeal(room);
      return;
    }

    this.clearRoomTimers(room);

    const n = filledSeats.length;
    const tier = tierForDifficulty(room.difficulty);
    const expertisePct = DIFFICULTY_EXPERTISE[room.difficulty];
    const boot = room.bootAmount;
    room.dealNumber += 1;

    const cfg: GameConfig = {
      playerCount: n,
      seat0Mode: filledSeats[0].kind === 'human' ? 'human' : 'bot',
      difficulty: room.difficulty,
      useDifficultyMode: true,
      expertisePreset: 'mixed',
      seatTiers: buildSeatTiers(n, 'mixed'),
      rules: room.rules,
      speed: room.speed,
      bootAmount: boot,
    };

    const rawState = createGameState(cfg);

    room.activeSeats = filledSeats.map((lobbySeat, idx) => {
      const isHuman = lobbySeat.kind === 'human';
      const isConnected = isHuman
        ? Boolean(lobbySeat.clientId && room.connections.has(lobbySeat.clientId))
        : true;
      const startingBal =
        isHuman && lobbySeat.clientId
          ? room.clientCoins.get(lobbySeat.clientId) ??
            lobbySeat.coins ??
            STARTING_COINS
          : Math.max(lobbySeat.coins ?? STARTING_COINS, boot * 5);
      const postBootBal = Math.max(0, startingBal - boot);

      lobbySeat.coins = postBootBal;
      if (isHuman && lobbySeat.clientId) {
        room.clientCoins.set(lobbySeat.clientId, postBootBal);
        const pres = this.presenceByClient.get(lobbySeat.clientId);
        if (pres) pres.coins = postBootBal;
      }

      return {
        gameSeatId: idx,
        lobbySeatIndex: lobbySeat.seatIndex,
        kind: isHuman ? 'human' : 'bot',
        clientId: lobbySeat.clientId ?? null,
        name: lobbySeat.name,
        connected: isConnected,
        botTakeover: isHuman && !isConnected,
        botTakeoverReason: isHuman && !isConnected ? 'disconnected' : null,
        coins: postBootBal,
        coinReward: 0,
        streakBonus: 0,
        coinNetDelta: -boot,
      };
    });

    rawState.players = rawState.players.map((p, idx) => {
      const meta = room.activeSeats[idx];
      return {
        ...p,
        name: meta.name,
        isHuman: meta.kind === 'human',
        tier,
        expertisePct,
      };
    });

    room.phase = 'playing';
    room.game = rawState;
    room.memoryManager = new TableMemoryManager(n);
    room.resolvingSummary = null;
    room.startedAt = Date.now();
    room.lastActivityAt = Date.now();

    this.pushNotice(
      room,
      `Deal #${room.dealNumber} · Pot ${formatCoins(n * boot)} (${formatCoins(boot)} boot)`,
      'success'
    );
    this.scheduleCurrentTurn(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private launchRungDeal(room: RoomState): void {
    this.clearRoomTimers(room);
    const fourSeats = this.fillRemainingRungSeatsWithBots(room);
    const boot = room.bootAmount;
    room.dealNumber += 1;

    room.activeSeats = fourSeats.map((lobbySeat, idx) => {
      const isHuman = lobbySeat.kind === 'human';
      const isConnected = isHuman
        ? Boolean(lobbySeat.clientId && room.connections.has(lobbySeat.clientId))
        : true;
      const startingBal =
        isHuman && lobbySeat.clientId
          ? room.clientCoins.get(lobbySeat.clientId) ??
            lobbySeat.coins ??
            STARTING_COINS
          : Math.max(lobbySeat.coins ?? STARTING_COINS, boot * 5);
      const postBootBal = Math.max(0, startingBal - boot);

      lobbySeat.coins = postBootBal;
      if (isHuman && lobbySeat.clientId) {
        room.clientCoins.set(lobbySeat.clientId, postBootBal);
        const pres = this.presenceByClient.get(lobbySeat.clientId);
        if (pres) pres.coins = postBootBal;
      }

      return {
        gameSeatId: idx,
        lobbySeatIndex: lobbySeat.seatIndex,
        kind: isHuman ? 'human' : 'bot',
        clientId: lobbySeat.clientId ?? null,
        name: lobbySeat.name,
        connected: isConnected,
        botTakeover: isHuman && !isConnected,
        botTakeoverReason: isHuman && !isConnected ? 'disconnected' : null,
        coins: postBootBal,
        coinReward: 0,
        streakBonus: 0,
        coinNetDelta: -boot,
      };
    });

    const nextCaller =
      room.lastRungCallerSeat === null
        ? Math.floor(Math.random() * 4)
        : (room.lastRungCallerSeat + 1) % 4;
    room.lastRungCallerSeat = nextCaller;

    const rungState = createRungGameState({
      variant: room.rungVariant,
      difficulty: room.difficulty,
      trumpCallerId: nextCaller,
      seatNames: room.activeSeats.map((s) => s.name),
      humanSeats: room.activeSeats.map((s) => s.kind === 'human'),
    });

    room.phase = 'playing';
    room.game = null;
    room.rungGame = rungState;
    room.rungResolvingSummary = null;
    room.memoryManager = null;
    room.resolvingSummary = null;
    room.startedAt = Date.now();
    room.lastActivityAt = Date.now();

    const variantLabel =
      room.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar';
    this.pushNotice(
      room,
      `Rung (${variantLabel}) Deal #${room.dealNumber} · Pot ${formatCoins(4 * boot)}`,
      'success'
    );
    this.scheduleCurrentRungTurn(room);
    this.broadcastRoom(room);
    this.broadcastLobbyState();
  }

  private handleSelectRungTrump(ws: WebSocket, suit: Suit): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (
      !room ||
      room.gameType !== 'rung' ||
      room.phase !== 'playing' ||
      !room.rungGame ||
      room.rungGame.phase !== 'CALLING_RUNG'
    ) {
      return;
    }

    if (suit !== 'S' && suit !== 'H' && suit !== 'D' && suit !== 'C') {
      return;
    }

    const activeSeat = room.activeSeats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (!activeSeat || activeSeat.gameSeatId !== room.rungGame.trumpCallerId) {
      this.send(ws, {
        type: 'room:error',
        message: 'Only the Trump Caller can declare Rung.',
      });
      return;
    }

    if (activeSeat.botTakeover) {
      activeSeat.botTakeover = false;
      activeSeat.botTakeoverReason = null;
    }

    this.commitServerRungTrump(room, suit);
  }

  private commitServerRungTrump(room: RoomState, suit: Suit): void {
    if (!room.rungGame || room.rungGame.phase !== 'CALLING_RUNG') return;
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    const callerName =
      room.activeSeats[room.rungGame.trumpCallerId]?.name ?? 'Caller';
    room.rungGame = selectRungTrump(room.rungGame, suit);
    room.lastActivityAt = Date.now();
    this.pushNotice(
      room,
      `${callerName} called ${SUIT_SYMBOL[suit]} ${SUIT_NAME[suit]} as Rung`,
      'success'
    );
    this.scheduleCurrentRungTurn(room);
    this.broadcastRoom(room);
  }

  private scheduleCurrentRungTurn(room: RoomState): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const rg = room.rungGame;
    if (!rg || rg.isGameOver || room.rungResolvingSummary !== null) {
      room.turnEndsAt = null;
      room.turnDurationMs = 0;
      return;
    }

    const actorId =
      rg.phase === 'CALLING_RUNG' ? rg.trumpCallerId : rg.currentTurnId;
    const meta = room.activeSeats[actorId];
    const isBotControlled =
      !meta || meta.kind === 'bot' || meta.botTakeover || !meta.connected;

    if (rg.phase === 'CALLING_RUNG') {
      if (isBotControlled) {
        const delay = Math.min(
          resolveBotDelayMs(room.speed, room.paceSeconds),
          2500
        );
        room.turnDurationMs = delay;
        room.turnEndsAt = Date.now() + delay;
        room.turnTimer = setTimeout(() => {
          room.turnTimer = null;
          if (!room.rungGame || room.rungGame.phase !== 'CALLING_RUNG') return;
          const callerHand = room.rungGame.players[actorId]?.hand ?? [];
          const picked = chooseRungTrump(callerHand, room.difficulty);
          this.commitServerRungTrump(room, picked);
        }, delay);
        return;
      }

      room.turnDurationMs = HUMAN_TURN_TIMEOUT_MS;
      room.turnEndsAt = Date.now() + HUMAN_TURN_TIMEOUT_MS;
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        if (!room.rungGame || room.rungGame.phase !== 'CALLING_RUNG') return;
        const callerHand = room.rungGame.players[actorId]?.hand ?? [];
        const picked = chooseRungTrump(callerHand, room.difficulty);
        this.pushNotice(
          room,
          `${meta.name} timed out — auto-called ${SUIT_SYMBOL[picked]} ${SUIT_NAME[picked]}`,
          'warning'
        );
        this.commitServerRungTrump(room, picked);
      }, HUMAN_TURN_TIMEOUT_MS);
      return;
    }

    // PLAYING_TRICK phase
    if (isBotControlled) {
      const botDelay = resolveBotDelayMs(room.speed, room.paceSeconds);
      room.turnDurationMs = botDelay;
      room.turnEndsAt = Date.now() + botDelay;
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        if (
          !room.rungGame ||
          room.rungGame.isGameOver ||
          room.rungResolvingSummary !== null ||
          room.rungGame.currentTurnId !== actorId
        ) {
          return;
        }
        const decision = chooseRungMove(
          room.rungGame,
          actorId,
          room.difficulty
        );
        this.commitServerRungMove(room, decision.card.id);
      }, botDelay);
      return;
    }

    room.turnDurationMs = HUMAN_TURN_TIMEOUT_MS;
    room.turnEndsAt = Date.now() + HUMAN_TURN_TIMEOUT_MS;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (
        !room.rungGame ||
        room.rungGame.isGameOver ||
        room.rungGame.currentTurnId !== actorId
      ) {
        return;
      }
      const decision = chooseRungMove(room.rungGame, actorId, room.difficulty);
      this.pushNotice(
        room,
        `${meta.name} timed out — auto-played ${cardLabel(decision.card)}`,
        'warning'
      );
      this.commitServerRungMove(room, decision.card.id);
    }, HUMAN_TURN_TIMEOUT_MS);
  }

  private commitServerRungMove(room: RoomState, cardId: string): void {
    if (
      !room.rungGame ||
      room.rungGame.isGameOver ||
      room.rungGame.phase !== 'PLAYING_TRICK'
    ) {
      return;
    }
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const prev = room.rungGame;
    const next = applyRungMove(prev, cardId);
    if (next === prev) return;

    room.rungGame = next;
    room.lastActivityAt = Date.now();

    if (next.isGameOver && !prev.isGameOver && next.winnerTeam) {
      for (let i = 0; i < 4; i++) {
        const p = next.players[i];
        const meta = room.activeSeats[i];
        if (!meta) continue;
        const isWinningTeam = p.team === next.winnerTeam;
        const payout = evaluateRungTeamPayout(isWinningTeam, room.bootAmount);

        let streakBonus = 0;
        if (meta.kind === 'human' && meta.clientId) {
          const prevStreak = room.clientStreaks.get(meta.clientId) ?? 0;
          const nextStreak = payout.isWinner ? prevStreak + 1 : 0;
          room.clientStreaks.set(meta.clientId, nextStreak);
          streakBonus = calculateStreakBonus(nextStreak);
        }

        meta.coinReward = payout.reward;
        meta.streakBonus = streakBonus;
        meta.coinNetDelta = payout.netDelta + streakBonus;
        meta.coins += payout.reward + streakBonus;

        const lobbySeat = room.seats[meta.lobbySeatIndex];
        if (lobbySeat) {
          lobbySeat.coins = meta.coins;
        }
        if (meta.kind === 'human' && meta.clientId) {
          room.clientCoins.set(meta.clientId, meta.coins);
          const pres = this.presenceByClient.get(meta.clientId);
          if (pres) pres.coins = meta.coins;
        }
      }
    }

    const trickCompleted =
      next.trickNumber > prev.trickNumber && next.lastTrick !== null;

    if (!trickCompleted) {
      this.scheduleCurrentRungTurn(room);
      this.broadcastRoom(room);
      return;
    }

    const summary = next.lastTrick!;
    const timing = SPEED_TIMINGS[room.speed];
    const holdMs =
      summary.wasTrumpCut || summary.doubleSarCollected > 1
        ? timing.thullaHold
        : timing.cleanHold;

    room.rungResolvingSummary = summary;
    room.turnEndsAt = null;
    room.turnDurationMs = 0;
    this.broadcastRoom(room);
    if (room.visibility === 'public') {
      this.broadcastLobbyState();
    }

    if (room.resolveTimer) clearTimeout(room.resolveTimer);
    room.resolveTimer = setTimeout(() => {
      room.resolveTimer = null;
      room.rungResolvingSummary = null;
      if (room.rungGame && !room.rungGame.isGameOver) {
        this.scheduleCurrentRungTurn(room);
      }
      this.broadcastRoom(room);
    }, holdMs);
  }

  private handlePlayCard(ws: WebSocket, cardId: string): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'playing') return;

    const activeSeat = room.activeSeats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (!activeSeat) return;

    if (room.gameType === 'rung') {
      if (
        !room.rungGame ||
        room.rungGame.isGameOver ||
        room.rungGame.phase !== 'PLAYING_TRICK' ||
        room.rungResolvingSummary !== null
      ) {
        return;
      }
      if (room.rungGame.currentTurnId !== activeSeat.gameSeatId) {
        this.send(ws, { type: 'room:error', message: 'Wait for your turn.' });
        return;
      }
      const legal = getRungLegalMoves(room.rungGame, activeSeat.gameSeatId);
      if (!legal.some((c) => c.id === cardId)) {
        this.send(ws, {
          type: 'room:error',
          message: 'That card is not a legal play.',
        });
        return;
      }
      if (activeSeat.botTakeover) {
        activeSeat.botTakeover = false;
        activeSeat.botTakeoverReason = null;
        this.pushNotice(room, `${activeSeat.name} resumed manual play`, 'info');
      }
      this.commitServerRungMove(room, cardId);
      return;
    }

    if (
      !room.game ||
      room.game.isGameOver ||
      room.resolvingSummary !== null
    ) {
      return;
    }

    if (room.game.currentTurnId !== activeSeat.gameSeatId) {
      this.send(ws, { type: 'room:error', message: 'Wait for your turn.' });
      return;
    }

    if (room.game.trickNumber === 1 && room.game.currentTrick.length === 0) {
      return;
    }

    const legal = getLegalMoves(room.game, activeSeat.gameSeatId);
    if (!legal.some((c) => c.id === cardId)) {
      this.send(ws, {
        type: 'room:error',
        message: 'That card is not a legal play.',
      });
      return;
    }

    if (activeSeat.botTakeover) {
      activeSeat.botTakeover = false;
      activeSeat.botTakeoverReason = null;
      this.pushNotice(room, `${activeSeat.name} resumed manual play`, 'info');
    }

    this.commitServerMove(room, cardId);
  }

  private handleToggleAutoBot(ws: WebSocket, enabled: boolean): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) return;
    const room = this.rooms.get(conn.roomCode);
    if (!room || room.phase !== 'playing') return;

    const isRung = room.gameType === 'rung';
    if (isRung) {
      if (!room.rungGame || room.rungGame.isGameOver) return;
    } else {
      if (!room.game || room.game.isGameOver) return;
    }

    const activeSeat = room.activeSeats.find(
      (s) => s.kind === 'human' && s.clientId === conn.clientId
    );
    if (!activeSeat) return;

    activeSeat.botTakeover = enabled;
    activeSeat.botTakeoverReason = enabled ? 'manual' : null;
    this.pushNotice(
      room,
      enabled
        ? `${activeSeat.name} activated Auto-Bot`
        : `${activeSeat.name} took back manual control`,
      enabled ? 'warning' : 'success'
    );

    if (isRung) {
      const rg = room.rungGame!;
      const actorId =
        rg.phase === 'CALLING_RUNG' ? rg.trumpCallerId : rg.currentTurnId;
      if (room.rungResolvingSummary === null && actorId === activeSeat.gameSeatId) {
        this.scheduleCurrentRungTurn(room);
      }
    } else if (
      room.resolvingSummary === null &&
      room.game!.currentTurnId === activeSeat.gameSeatId
    ) {
      this.scheduleCurrentTurn(room);
    }

    this.broadcastRoom(room);
  }

  private detachFromCurrentRoom(ws: WebSocket, emitLeftEvent: boolean): void {
    const conn = this.socketToConn.get(ws);
    if (!conn) {
      if (emitLeftEvent) this.send(ws, { type: 'room:left' });
      return;
    }
    this.socketToConn.delete(ws);

    const presence = this.presenceByClient.get(conn.clientId);
    if (presence && presence.roomCode === conn.roomCode) {
      presence.roomCode = null;
      presence.role = null;
    }

    const room = this.rooms.get(conn.roomCode);
    if (!room) {
      if (emitLeftEvent) this.send(ws, { type: 'room:left' });
      this.broadcastLobbyState();
      return;
    }

    if (room.connections.get(conn.clientId) === ws) {
      room.connections.delete(conn.clientId);
    }

    const pending = room.disconnectTimers.get(conn.clientId);
    if (pending) {
      clearTimeout(pending);
      room.disconnectTimers.delete(conn.clientId);
    }

    if (room.phase === 'playing') {
      const activeSeat = room.activeSeats.find(
        (s) => s.kind === 'human' && s.clientId === conn.clientId
      );
      if (activeSeat) {
        activeSeat.connected = false;
        activeSeat.botTakeover = true;
        activeSeat.botTakeoverReason = 'disconnected';
        this.pushNotice(
          room,
          `${activeSeat.name} left the table — Bot Active`,
          'warning'
        );
        if (room.gameType === 'rung') {
          if (
            room.rungGame &&
            !room.rungGame.isGameOver &&
            room.rungResolvingSummary === null
          ) {
            const actorId =
              room.rungGame.phase === 'CALLING_RUNG'
                ? room.rungGame.trumpCallerId
                : room.rungGame.currentTurnId;
            if (actorId === activeSeat.gameSeatId) {
              this.scheduleCurrentRungTurn(room);
            }
          }
        } else if (
          room.game &&
          !room.game.isGameOver &&
          room.resolvingSummary === null &&
          room.game.currentTurnId === activeSeat.gameSeatId
        ) {
          this.scheduleCurrentTurn(room);
        }
      }
      room.guests.delete(conn.clientId);
    } else {
      const seat = room.seats.find(
        (s) => s.kind === 'human' && s.clientId === conn.clientId
      );
      if (seat) {
        const oldName = seat.name;
        seat.kind = 'empty';
        seat.name = `Seat ${seat.seatIndex + 1}`;
        seat.clientId = undefined;
        seat.connected = undefined;
        seat.isHost = undefined;
        seat.coins = undefined;
        this.pushNotice(room, `${oldName} left the room`, 'info');
      }
      room.guests.delete(conn.clientId);
    }

    this.ensureValidHost(room);
    this.cleanupEmptyPublicLobby(room);
    if (emitLeftEvent) {
      this.send(ws, { type: 'room:left' });
    }
    if (this.rooms.has(room.code)) {
      this.broadcastRoom(room);
    }
    this.broadcastLobbyState();
  }

  private handleExplicitLeave(ws: WebSocket): void {
    this.detachFromCurrentRoom(ws, true);
  }

  private scheduleCurrentTurn(room: RoomState): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    if (!room.game || room.game.isGameOver || room.resolvingSummary !== null) {
      room.turnEndsAt = null;
      room.turnDurationMs = 0;
      return;
    }

    const game = room.game;
    const actorId = game.currentTurnId;
    const meta = room.activeSeats[actorId];
    const timing = SPEED_TIMINGS[room.speed];

    const isAutoAceLead =
      game.trickNumber === 1 && game.currentTrick.length === 0;

    if (isAutoAceLead) {
      room.turnDurationMs = timing.aceLeadDelay;
      room.turnEndsAt = Date.now() + timing.aceLeadDelay;
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        this.commitServerMove(room, 'AS');
      }, timing.aceLeadDelay);
      return;
    }

    const isBotControlled =
      !meta || meta.kind === 'bot' || meta.botTakeover || !meta.connected;

    if (isBotControlled) {
      const botDelay = resolveBotDelayMs(room.speed, room.paceSeconds);
      room.turnDurationMs = botDelay;
      room.turnEndsAt = Date.now() + botDelay;
      room.turnTimer = setTimeout(() => {
        room.turnTimer = null;
        this.executeBotTurn(room, actorId);
      }, botDelay);
      return;
    }

    room.turnDurationMs = HUMAN_TURN_TIMEOUT_MS;
    room.turnEndsAt = Date.now() + HUMAN_TURN_TIMEOUT_MS;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      if (
        !room.game ||
        room.game.isGameOver ||
        room.game.currentTurnId !== actorId
      ) {
        return;
      }
      const mem = room.memoryManager?.getSeatMemory(actorId);
      if (!mem) return;
      const decision = sharedBotEngine.chooseMove(
        room.game,
        actorId,
        tierForDifficulty(room.difficulty),
        mem,
        DIFFICULTY_EXPERTISE[room.difficulty]
      );
      this.pushNotice(
        room,
        `${meta.name} timed out — auto-played ${cardLabel(decision.card)}`,
        'warning'
      );
      this.commitServerMove(room, decision.card.id);
    }, HUMAN_TURN_TIMEOUT_MS);
  }

  private executeBotTurn(room: RoomState, actorId: number): void {
    if (
      !room.game ||
      room.game.isGameOver ||
      room.resolvingSummary !== null ||
      room.game.currentTurnId !== actorId ||
      !room.memoryManager
    ) {
      return;
    }

    const mem = room.memoryManager.getSeatMemory(actorId);
    const decision = sharedBotEngine.chooseMove(
      room.game,
      actorId,
      tierForDifficulty(room.difficulty),
      mem,
      DIFFICULTY_EXPERTISE[room.difficulty]
    );
    this.commitServerMove(room, decision.card.id);
  }

  private commitServerMove(room: RoomState, cardId: string): void {
    if (!room.game || room.game.isGameOver || !room.memoryManager) return;

    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const prev = room.game;
    const playedCard = prev.players[prev.currentTurnId].hand.find(
      (c) => c.id === cardId
    );
    const next = applyMove(prev, cardId);
    if (playedCard) {
      room.memoryManager.observeMove(prev, playedCard, next);
    }

    room.game = next;
    room.lastActivityAt = Date.now();

    if (next.isGameOver && !prev.isGameOver) {
      const totalPlayers = next.players.length;
      for (let i = 0; i < totalPlayers; i++) {
        const p = next.players[i];
        const meta = room.activeSeats[i];
        if (!meta) continue;
        const payout = evaluateSeatPayout(
          p.escapeOrder,
          i === next.bhabhiId,
          totalPlayers,
          room.bootAmount
        );
        let streakBonus = 0;
        if (meta.kind === 'human' && meta.clientId) {
          const prevStreak = room.clientStreaks.get(meta.clientId) ?? 0;
          const nextStreak = payout.isWinner ? prevStreak + 1 : 0;
          room.clientStreaks.set(meta.clientId, nextStreak);
          streakBonus = calculateStreakBonus(nextStreak);
        }

        meta.coinReward = payout.reward;
        meta.streakBonus = streakBonus;
        meta.coinNetDelta = payout.netDelta + streakBonus;
        meta.coins += payout.reward + streakBonus;

        const lobbySeat = room.seats[meta.lobbySeatIndex];
        if (lobbySeat) {
          lobbySeat.coins = meta.coins;
        }
        if (meta.kind === 'human' && meta.clientId) {
          room.clientCoins.set(meta.clientId, meta.coins);
          const pres = this.presenceByClient.get(meta.clientId);
          if (pres) pres.coins = meta.coins;
        }
      }
    }

    const trickCompleted =
      next.trickNumber > prev.trickNumber && next.lastTrick !== null;

    if (!trickCompleted) {
      this.scheduleCurrentTurn(room);
      this.broadcastRoom(room);
      return;
    }

    const summary = next.lastTrick!;
    const timing = SPEED_TIMINGS[room.speed];
    const holdMs =
      summary.type === 'thulla' ? timing.thullaHold : timing.cleanHold;

    room.resolvingSummary = summary;
    room.turnEndsAt = null;
    room.turnDurationMs = 0;
    this.broadcastRoom(room);
    if (room.visibility === 'public') {
      this.broadcastLobbyState();
    }

    if (room.resolveTimer) clearTimeout(room.resolveTimer);
    room.resolveTimer = setTimeout(() => {
      room.resolveTimer = null;
      room.resolvingSummary = null;
      if (room.game && !room.game.isGameOver) {
        this.scheduleCurrentTurn(room);
      }
      this.broadcastRoom(room);
    }, holdMs);
  }

  private ensureValidHost(room: RoomState): void {
    if (room.hostClientId && room.connections.has(room.hostClientId)) return;
    const nextSeated = room.seats.find(
      (s) => s.kind === 'human' && s.clientId && room.connections.has(s.clientId)
    );
    if (nextSeated?.clientId) {
      room.hostClientId = nextSeated.clientId;
      for (const s of room.seats) {
        s.isHost = s.clientId === room.hostClientId;
      }
      this.pushNotice(room, `${nextSeated.name} is now the room host`, 'info');
      return;
    }
    const nextGuest = Array.from(room.guests.values()).find((g) =>
      room.connections.has(g.clientId)
    );
    if (nextGuest) {
      room.hostClientId = nextGuest.clientId;
      for (const s of room.seats) s.isHost = false;
    }
  }

  private pushNotice(
    room: RoomState,
    text: string,
    tone: 'info' | 'warning' | 'success'
  ): void {
    room.notices.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      tone,
      createdAt: Date.now(),
    });
    if (room.notices.length > 6) {
      room.notices = room.notices.slice(-6);
    }
  }

  private buildLobbySummaryFor(clientId: string): LobbySummary {
    const entry = this.presenceByClient.get(clientId);
    const clientCoins = entry?.coins ?? STARTING_COINS;

    let onlineCount = 0;
    let availableCount = 0;
    for (const p of this.presenceByClient.values()) {
      if (p.ws.readyState !== 1) continue;
      onlineCount += 1;
      if (!p.roomCode) availableCount += 1;
    }

    const ongoingMatches = this.getOngoingPublicMatches();

    // Build personalized, balance-gated open match invites strictly for idle players
    const invites: MatchInvite[] = [];
    if (!entry?.roomCode) {
      for (const room of this.rooms.values()) {
        if (room.visibility !== 'public' || room.phase !== 'lobby') continue;
        if (room.declinedClientIds.has(clientId)) continue;
        if (room.hostClientId === clientId) continue;

        const filledSeats = room.seats.filter((s) => s.kind !== 'empty').length;
        const hasConnectedHuman = room.seats.some(
          (s) => s.kind === 'human' && s.clientId && room.connections.has(s.clientId)
        );
        if (!hasConnectedHuman || filledSeats >= room.maxPlayers) continue;

        // Balance-gated: only invite online idle players who can afford the requested boot
        if (clientCoins < room.bootAmount) continue;

        const hostSeat = room.seats.find((s) => s.clientId === room.hostClientId);
        const firstHuman = room.seats.find((s) => s.kind === 'human');
        invites.push({
          code: room.code,
          gameType: room.gameType,
          rungVariant: room.gameType === 'rung' ? room.rungVariant : undefined,
          requesterClientId: room.hostClientId,
          requesterName: hostSeat?.name ?? firstHuman?.name ?? 'A Player',
          bootAmount: room.bootAmount,
          maxPlayers: room.maxPlayers,
          filledSeats,
          difficulty: room.difficulty,
          createdAt: room.createdAt,
        });
      }
      invites.sort((a, b) => b.createdAt - a.createdAt);
    }

    return {
      onlineCount,
      availableCount,
      ongoingMatches,
      invites,
      serverTime: Date.now(),
    };
  }

  private sendLobbyStateTo(clientId: string): void {
    const entry = this.presenceByClient.get(clientId);
    if (!entry || entry.ws.readyState !== 1) return;
    const summary = this.buildLobbySummaryFor(clientId);
    this.send(entry.ws, { type: 'lobby:state', summary });
  }

  private broadcastLobbyState(): void {
    for (const [clientId, entry] of this.presenceByClient.entries()) {
      if (entry.ws.readyState !== 1) continue;
      // Only menu/idle clients need the lobby summary + match invites
      if (entry.roomCode !== null) continue;
      const summary = this.buildLobbySummaryFor(clientId);
      this.send(entry.ws, { type: 'lobby:state', summary });
    }
  }

  private buildSnapshotFor(room: RoomState, clientId: string): RoomSnapshot {
    let myRole: RoomRole = 'guest';
    let mySeatIndex: number | null = null;

    if (room.phase === 'playing') {
      const activeSeat = room.activeSeats.find(
        (s) => s.kind === 'human' && s.clientId === clientId
      );
      if (activeSeat) {
        myRole = 'player';
        mySeatIndex = activeSeat.gameSeatId;
      }
    } else {
      const lobbySeat = room.seats.find(
        (s) => s.kind === 'human' && s.clientId === clientId
      );
      if (lobbySeat) {
        myRole = 'player';
        mySeatIndex = lobbySeat.seatIndex;
      }
    }

    let sanitizedGame: SanitizedGameState | null = null;
    if (room.game) {
      const g = room.game;
      const isAutoAceLead = g.trickNumber === 1 && g.currentTrick.length === 0;
      const myMeta =
        mySeatIndex !== null ? room.activeSeats[mySeatIndex] : undefined;

      const players: SanitizedPlayerState[] = g.players.map((p, idx) => {
        const meta = room.activeSeats[idx];
        const isRecipientSeat = myRole === 'player' && mySeatIndex === idx;
        return {
          id: p.id,
          name: meta?.name ?? p.name,
          isHuman: meta ? meta.kind === 'human' : p.isHuman,
          connected: meta ? meta.connected : true,
          botTakeover: meta ? meta.botTakeover : false,
          botTakeoverReason: meta ? meta.botTakeoverReason : null,
          tier: p.tier,
          expertisePct:
            meta?.kind === 'bot' || meta?.botTakeover
              ? DIFFICULTY_EXPERTISE[room.difficulty]
              : null,
          cardCount: p.hand.length,
          hand: isRecipientSeat ? p.hand : [],
          escaped: p.escaped,
          escapeOrder: p.escapeOrder,
          escapeTurn: p.escapeTurn,
          thullasDelivered: p.thullasDelivered,
          thullasPickedUp: p.thullasPickedUp,
          coins: meta ? meta.coins : STARTING_COINS,
          coinReward: meta ? meta.coinReward : 0,
          streakBonus: meta ? meta.streakBonus : 0,
          coinNetDelta: meta ? meta.coinNetDelta : 0,
        };
      });

      const canActNow =
        myRole === 'player' &&
        mySeatIndex !== null &&
        !g.isGameOver &&
        room.resolvingSummary === null &&
        g.currentTurnId === mySeatIndex &&
        !isAutoAceLead &&
        !(myMeta?.botTakeover && myMeta.botTakeoverReason === 'disconnected');

      const legalCardIds =
        canActNow && mySeatIndex !== null
          ? getLegalMoves(g, mySeatIndex).map((c) => c.id)
          : [];

      sanitizedGame = {
        dealNumber: room.dealNumber,
        bootAmount: room.bootAmount,
        players,
        burnedPile: g.burnedPile,
        currentTrick: g.currentTrick,
        ledSuit: g.ledSuit,
        trickLeaderId: g.trickLeaderId,
        currentTurnId: g.currentTurnId,
        trickNumber: g.trickNumber,
        turnNumber: g.turnNumber,
        rules: g.rules,
        escapeCount: g.escapeCount,
        isGameOver: g.isGameOver,
        bhabhiId: g.bhabhiId,
        lastTrick: g.lastTrick,
        totalThullas: g.totalThullas,
        activeParticipantsAtTrickStart: g.activeParticipantsAtTrickStart,
        legalCardIds,
        resolvingSummary: room.resolvingSummary,
        turnEndsAt: room.turnEndsAt,
        turnDurationMs: room.turnDurationMs,
      };
    }

    let sanitizedRungGame: SanitizedRungGameState | null = null;
    if (room.rungGame) {
      const rg = room.rungGame;
      const myMeta =
        mySeatIndex !== null ? room.activeSeats[mySeatIndex] : undefined;

      const players: SanitizedRungPlayerState[] = rg.players.map((p, idx) => {
        const meta = room.activeSeats[idx];
        const isRecipientSeat = myRole === 'player' && mySeatIndex === idx;
        return {
          id: p.id,
          name: meta?.name ?? p.name,
          team: p.team,
          isHuman: meta ? meta.kind === 'human' : p.isHuman,
          connected: meta ? meta.connected : true,
          botTakeover: meta ? meta.botTakeover : false,
          botTakeoverReason: meta ? meta.botTakeoverReason : null,
          cardCount: p.hand.length,
          hand: isRecipientSeat ? p.hand : [],
          tricksWonPersonally: p.tricksWonPersonally,
          coins: meta ? meta.coins : STARTING_COINS,
          coinReward: meta ? meta.coinReward : 0,
          streakBonus: meta ? meta.streakBonus : 0,
          coinNetDelta: meta ? meta.coinNetDelta : 0,
        };
      });

      const canSelectTrump =
        myRole === 'player' &&
        mySeatIndex !== null &&
        rg.phase === 'CALLING_RUNG' &&
        rg.trumpCallerId === mySeatIndex &&
        !(myMeta?.botTakeover && myMeta.botTakeoverReason === 'disconnected');

      const canPlayNow =
        myRole === 'player' &&
        mySeatIndex !== null &&
        rg.phase === 'PLAYING_TRICK' &&
        !rg.isGameOver &&
        room.rungResolvingSummary === null &&
        rg.currentTurnId === mySeatIndex &&
        !(myMeta?.botTakeover && myMeta.botTakeoverReason === 'disconnected');

      const legalCardIds =
        canPlayNow && mySeatIndex !== null
          ? getRungLegalMoves(rg, mySeatIndex).map((c) => c.id)
          : [];

      sanitizedRungGame = {
        dealNumber: room.dealNumber,
        bootAmount: room.bootAmount,
        variant: rg.variant,
        phase: rg.phase,
        players,
        trumpCallerId: rg.trumpCallerId,
        trumpSuit: rg.trumpSuit,
        canSelectTrump,
        currentTrick: rg.currentTrick,
        ledSuit: rg.ledSuit,
        trickLeaderId: rg.trickLeaderId,
        currentTurnId: rg.currentTurnId,
        trickNumber: rg.trickNumber,
        turnNumber: rg.turnNumber,
        teamTricks: rg.teamTricks,
        doubleSarPile: rg.doubleSarPile,
        doubleSarLastWinnerTeam: rg.doubleSarLastWinnerTeam,
        doubleSarConsecutive: rg.doubleSarConsecutive,
        lastTrick: rg.lastTrick,
        resolvingSummary: room.rungResolvingSummary,
        isGameOver: rg.isGameOver,
        winnerTeam: rg.winnerTeam,
        isKot: rg.isKot,
        legalCardIds,
        turnEndsAt: room.turnEndsAt,
        turnDurationMs: room.turnDurationMs,
      };
    }

    return {
      code: room.code,
      gameType: room.gameType,
      rungVariant: room.rungVariant,
      visibility: room.visibility,
      phase: room.phase,
      hostClientId: room.hostClientId,
      maxPlayers: room.maxPlayers,
      bootAmount: room.bootAmount,
      difficulty: room.difficulty,
      rules: room.rules,
      speed: room.speed,
      paceSeconds: room.paceSeconds,
      seats: room.seats.map((s) => ({
        ...s,
        isHost: Boolean(s.clientId && s.clientId === room.hostClientId),
      })),
      guests: Array.from(room.guests.values()),
      myClientId: clientId,
      myRole,
      mySeatIndex,
      game: sanitizedGame,
      rungGame: sanitizedRungGame,
      notices: room.notices,
      serverTime: Date.now(),
    };
  }

  private broadcastRoom(room: RoomState): void {
    for (const [clientId, ws] of room.connections.entries()) {
      if (ws.readyState !== 1) continue;
      const snapshot = this.buildSnapshotFor(room, clientId);
      this.send(ws, { type: 'room:state', snapshot });
    }
  }

  private send(ws: WebSocket, payload: ServerWSMessage): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  private clearRoomTimers(room: RoomState): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.resolveTimer) {
      clearTimeout(room.resolveTimer);
      room.resolveTimer = null;
    }
  }

  private pruneIdleRooms(): void {
    const now = Date.now();
    let changed = false;
    for (const [code, room] of this.rooms.entries()) {
      const noClients = room.connections.size === 0;
      const idleMs = now - room.lastActivityAt;
      if (
        (noClients && idleMs > 15 * 60 * 1000) ||
        idleMs > ROOM_IDLE_TTL_MS
      ) {
        this.clearRoomTimers(room);
        for (const t of room.disconnectTimers.values()) clearTimeout(t);
        this.rooms.delete(code);
        changed = true;
      }
    }
    if (changed) {
      this.broadcastLobbyState();
    }
  }
}
