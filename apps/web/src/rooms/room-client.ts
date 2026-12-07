/**
 * GamePad Client Room & Multiplayer Lobby Controller (P8-12)
 * Handles room creation, code join, ready toggling, seat states, and invite sharing.
 */

import type { RoomDescriptor, RoomInvitation } from '@crickiq/shared';
import { getApiBaseUrl, getPlayerId } from '../services/storage';
import { getSiteUrl } from '../services/siteConfig';

export class RoomClient {
  private apiBase: string;
  private currentRoom: RoomDescriptor | null = null;
  private currentInvitation: RoomInvitation | null = null;
  private ws: WebSocket | null = null;
  private pingInterval: any = null;
  private listeners: Array<(event: any) => void> = [];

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
   * Connects to Authoritative Realtime Durable Object Room via WebSocket
   * Conforms to GP-ADR-003 and Spec 004
   */
  public connectWebSocket(roomCode: string, onEvent?: (event: any) => void): WebSocket | null {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (onEvent) this.listeners.push(onEvent);
      return this.ws;
    }

    if (onEvent) this.listeners.push(onEvent);

    try {
      const pid = this.getPlayerId();
      const nick = this.getNickname();
      let wsBase = this.apiBase;
      if (!wsBase || wsBase.startsWith('/')) {
        wsBase = window.location.origin;
      }
      const wsUrl = new URL(`${wsBase}/api/rooms/ws`);
      wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl.searchParams.set('room', roomCode);
      wsUrl.searchParams.set('playerId', pid);
      wsUrl.searchParams.set('nickname', nick);

      this.ws = new WebSocket(wsUrl.toString());

      this.ws.addEventListener('open', () => {
        // Start keepalive heartbeat
        this.pingInterval = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 15000);
      });

      this.ws.addEventListener('message', (event) => {
        try {
          const data = JSON.parse(event.data);
          for (const listener of this.listeners) {
            listener(data);
          }
          if (data.type === 'ROOM_SNAPSHOT') {
            this.dispatchUpdate();
          }
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('gamepad:room-ws-event', { detail: data }));
          }
        } catch {
          // ignore non-json messages
        }
      });

      this.ws.addEventListener('close', () => {
        if (this.pingInterval) {
          clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
        this.ws = null;
      });

      return this.ws;
    } catch (err) {
      console.warn('WebSocket connection not supported in this environment, falling back to HTTP polling.', err);
      return null;
    }
  }

  public sendAction(type: string, payload?: any): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
      return true;
    }
    return false;
  }

  public disconnect(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.listeners = [];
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
    const roomPath = this.currentRoom.gameId === 'bhaabi' ? '/cards/bhaabi' : '/play';
    const url = `${getSiteUrl()}${roomPath}?join=${this.currentRoom.roomCode}`;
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
    return getPlayerId();
  }

  private getNickname(): string {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem('gamepad_player_nickname') || localStorage.getItem('crickiq_player_nickname');
      if (existing) return existing;
    }
    return 'Player ' + this.getPlayerId().slice(-4);
  }
}

export const roomClient = new RoomClient();
