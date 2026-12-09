/**
 * GamePad Server-Authoritative Room Service (P8-01, P8-02, P8-04, P8-09 to P8-11, P8-13)
 * Manages active in-memory rooms, code indexing, public lobby discovery, and state machine lifecycle.
 */

import { RoomStateMachine, RoomCodeGenerator } from '@crickiq/game-engine';
import type {
  GameManifest,
  RoomDescriptor,
  RoomSettings,
  RoomInvitation
} from '@crickiq/shared';

// Registry of supported manifests for room creation
const SUPPORTED_MANIFESTS: Record<string, GameManifest> = {
  'bhaabi': {
    id: 'bhaabi',
    name: 'Bhaabi Card Game',
    category: 'cards',
    version: '1.0.0',
    description: 'Classic 3-6 player trick-taking shedding card game',
    minPlayers: 3,
    maxPlayers: 6,
    defaultSeats: 4,
    capabilities: ['multiplayer_turn_based', 'bot_ai', 'voice_notes', 'dom_render', 'move_timer'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/bhaabi.png',
    enabled: true
  },
  'word-ladder-duel': {
    id: 'word-ladder-duel',
    name: 'Word Ladder Duel',
    category: 'puzzles',
    version: '1.0.0',
    description: 'Head-to-head 2-player word mutation duel',
    minPlayers: 2,
    maxPlayers: 2,
    defaultSeats: 2,
    capabilities: ['multiplayer_realtime', 'bot_ai', 'dom_render', 'move_timer'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/word-ladder.png',
    enabled: true
  },
  'target-six': {
    id: 'target-six',
    name: 'Target Six',
    category: 'puzzles',
    version: '1.0.0',
    description: 'Daily mathematical arithmetic target puzzle',
    minPlayers: 1,
    maxPlayers: 2,
    defaultSeats: 1,
    capabilities: ['single_player_daily', 'multiplayer_turn_based', 'dom_render'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/target-six.png',
    enabled: true
  },
  'classic-ludo': {
    id: 'classic-ludo',
    name: 'Classic Ludo',
    category: 'board',
    version: '1.0.0',
    description: 'Classic 4-color strategic Ludo race with real-time PvP & AI seats',
    minPlayers: 2,
    maxPlayers: 4,
    defaultSeats: 4,
    capabilities: ['multiplayer_turn_based', 'bot_ai', 'dom_render', 'move_timer'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/classic-ludo.png',
    enabled: true
  },
  'turbo-ludo': {
    id: 'turbo-ludo',
    name: 'Turbo Ludo',
    category: 'board',
    version: '1.0.0',
    description: 'Fast-paced 1v1 dice sprint with capture bonus rolls',
    minPlayers: 2,
    maxPlayers: 2,
    defaultSeats: 2,
    capabilities: ['multiplayer_turn_based', 'bot_ai', 'dom_render', 'move_timer'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/turbo-ludo.png',
    enabled: true
  },
  'carrom-strike': {
    id: 'carrom-strike',
    name: 'Carrom Strike',
    category: 'board',
    version: '1.0.0',
    description: 'Precision tabletop striker & Queen pocket showdown',
    minPlayers: 2,
    maxPlayers: 4,
    defaultSeats: 2,
    capabilities: ['multiplayer_turn_based', 'bot_ai', 'dom_render', 'move_timer'],
    renderType: 'dom',
    thumbnailUrl: '/assets/games/carrom-strike.png',
    enabled: true
  }
};

export class RoomService {
  private static instance: RoomService;
  private roomsById = new Map<string, RoomStateMachine>();
  private roomsByCode = new Map<string, string>(); // code -> roomId

  public static getInstance(): RoomService {
    if (!RoomService.instance) {
      RoomService.instance = new RoomService();
    }
    return RoomService.instance;
  }

  public clear(): void {
    this.roomsById.clear();
    this.roomsByCode.clear();
  }

  public createRoom(
    hostPlayerId: string,
    hostNickname: string,
    gameId: string,
    customSettings?: Partial<RoomSettings>,
    baseUrl?: string
  ): { room: RoomDescriptor; invitation: RoomInvitation } {
    const manifest = SUPPORTED_MANIFESTS[gameId];
    if (!manifest) {
      throw new Error(`Game "${gameId}" does not support multiplayer rooms or is not registered.`);
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    let roomCode = RoomCodeGenerator.generateCode();

    // Prevent collision
    while (this.roomsByCode.has(roomCode)) {
      roomCode = RoomCodeGenerator.generateCode();
    }

    const stateMachine = new RoomStateMachine(
      roomId,
      hostPlayerId,
      hostNickname,
      manifest,
      customSettings,
      roomCode
    );

    this.roomsById.set(roomId, stateMachine);
    this.roomsByCode.set(roomCode, roomId);

    const descriptor = stateMachine.getDescriptor();
    const invitation = RoomCodeGenerator.createInvitation(
      roomId,
      roomCode,
      manifest.id,
      manifest.name,
      baseUrl
    );

    return { room: descriptor, invitation };
  }

  public getRoom(roomIdOrCode: string): RoomStateMachine | undefined {
    const direct = this.roomsById.get(roomIdOrCode);
    if (direct) return direct;

    const normalizedCode = RoomCodeGenerator.normalizeCode(roomIdOrCode);
    const roomId = this.roomsByCode.get(normalizedCode);
    if (roomId) {
      return this.roomsById.get(roomId);
    }
    return undefined;
  }

  /**
   * P8-11: Public room discovery
   */
  public listPublicRooms(gameId?: string): RoomDescriptor[] {
    const results: RoomDescriptor[] = [];
    const now = Date.now();

    for (const [roomId, room] of this.roomsById.entries()) {
      const desc = room.getDescriptor();
      // Filter out expired or closed rooms
      if (desc.expiresAt < now || desc.phase === 'CLOSED') {
        this.roomsById.delete(roomId);
        this.roomsByCode.delete(desc.roomCode);
        continue;
      }

      if (desc.privacy === 'PUBLIC' && desc.phase === 'LOBBY') {
        if (!gameId || desc.gameId === gameId) {
          results.push(desc);
        }
      }
    }
    return results;
  }
}

export const roomService = RoomService.getInstance();
