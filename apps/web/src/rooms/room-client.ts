/**
 * GamePad Client Room & Multiplayer Lobby Controller (P8-12)
 * Handles room creation, code join, ready toggling, seat states, and invite sharing.
 */

import type { RoomDescriptor, RoomInvitation } from '@crickiq/shared';
import { getApiBaseUrl } from '../services/storage';

export class RoomClient {
  private apiBase: string;
  private currentRoom: RoomDescriptor | null = null;
  private currentInvitation: RoomInvitation | null = null;

  constructor(apiBase: string = getApiBaseUrl()) {
    this.apiBase = apiBase;
  }

  public getCurrentRoom(): RoomDescriptor | null {
    return this.currentRoom;
  }

  public getCurrentInvitation(): RoomInvitation | null {
    return this.currentInvitation;
  }

  /**
   * P8-02: Create room via API
   */
  public async createRoom(
    gameId: string,
    options: { privacy?: 'PUBLIC' | 'PRIVATE'; accessCode?: string; allowBots?: boolean } = {}
  ): Promise<{ room: RoomDescriptor; invitation: RoomInvitation }> {
    const res = await fetch(`${this.apiBase}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': this.getPlayerId(),
        'X-Player-Nickname': this.getNickname()
      },
      body: JSON.stringify({ gameId, ...options })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to create room' }));
      throw new Error(err.error || 'Failed to create room');
    }

    const data = await res.json();
    this.currentRoom = data.room;
    this.currentInvitation = data.invitation;
    this.dispatchUpdate();
    return data;
  }

  /**
   * P8-04 & P8-06: Join room by code
   */
  public async joinRoom(roomCodeOrId: string, accessCode?: string): Promise<RoomDescriptor> {
    const res = await fetch(`${this.apiBase}/api/rooms/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': this.getPlayerId(),
        'X-Player-Nickname': this.getNickname()
      },
      body: JSON.stringify({ roomCodeOrId, accessCode })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to join room' }));
      throw new Error(err.error || 'Failed to join room');
    }

    const data = await res.json();
    this.currentRoom = data.room;
    this.dispatchUpdate();
    return data.room;
  }

  /**
   * P8-08: Toggle ready state
   */
  public async setReady(isReady: boolean): Promise<RoomDescriptor> {
    if (!this.currentRoom) throw new Error('No active room');

    const res = await fetch(`${this.apiBase}/api/rooms/${this.currentRoom.roomId}/ready`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': this.getPlayerId()
      },
      body: JSON.stringify({ isReady })
    });

    if (!res.ok) throw new Error('Failed to update ready state');
    const data = await res.json();
    this.currentRoom = data.room;
    this.dispatchUpdate();
    return data.room;
  }

  /**
   * P8-07: Add or remove AI Bot (Host only)
   */
  public async manageBot(seatIndex: number, action: 'add' | 'remove', botName?: string): Promise<RoomDescriptor> {
    if (!this.currentRoom) throw new Error('No active room');

    const res = await fetch(`${this.apiBase}/api/rooms/${this.currentRoom.roomId}/bot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': this.getPlayerId()
      },
      body: JSON.stringify({ seatIndex, action, botName })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Bot operation failed' }));
      throw new Error(err.error || 'Bot operation failed');
    }

    const data = await res.json();
    this.currentRoom = data.room;
    this.dispatchUpdate();
    return data.room;
  }

  /**
   * P8-07: Start match (Host only)
   */
  public async startMatch(): Promise<{ matchId: string; room: RoomDescriptor }> {
    if (!this.currentRoom) throw new Error('No active room');

    const res = await fetch(`${this.apiBase}/api/rooms/${this.currentRoom.roomId}/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': this.getPlayerId()
      }
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Start match failed' }));
      throw new Error(err.error || 'Start match failed');
    }

    const data = await res.json();
    this.currentRoom = data.room;
    this.dispatchUpdate();
    window.dispatchEvent(new CustomEvent('gamepad:match-started', { detail: data }));
    return data;
  }

  /**
   * P8-04: Copy invite link to clipboard
   */
  public async copyInviteLink(): Promise<boolean> {
    if (!this.currentRoom) return false;
    const url = `${window.location.origin}/play.html?join=${this.currentRoom.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }

  private dispatchUpdate(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gamepad:room-updated', { detail: this.currentRoom }));
    }
  }

  private getPlayerId(): string {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem('crickiq_player_id');
      if (existing) return existing;
    }
    return 'guest_' + Math.random().toString(36).substring(2, 9);
  }

  private getNickname(): string {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem('crickiq_player_nickname');
      if (existing) return existing;
    }
    return 'Player_' + Math.random().toString(36).substring(2, 6).toUpperCase();
  }
}

export const roomClient = new RoomClient();
