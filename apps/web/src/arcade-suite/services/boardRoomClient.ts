import { getApiBaseUrl, getPlayerId } from '../../services/storage';

export type BoardRoomGameSlug = 'classic-ludo' | 'turbo-ludo' | 'carrom-strike';

export interface BoardRoomSeatSnapshot {
  seatIndex: number;
  playerId: string | null;
  nickname: string;
  isBot: boolean;
  isReady: boolean;
  isConnected: boolean;
  isOwnSeat?: boolean;
}

export interface BoardRoomSnapshot {
  roomId: string;
  gameType: string;
  maxSeats: number;
  seats: BoardRoomSeatSnapshot[];
  phase: 'LOBBY' | 'STARTING' | 'IN_MATCH' | 'MATCH_ENDED' | 'CLOSED';
  turnIndex: number;
  activePlayerSeat: number;
}

function getEffectiveIdentity(nicknameOverride?: string) {
  const playerId =
    (typeof localStorage !== 'undefined' &&
      (localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id'))) ||
    getPlayerId();
  const nickname =
    (nicknameOverride || '').trim() ||
    (typeof localStorage !== 'undefined' && localStorage.getItem('gamepad_player_name')) ||
    `Player_${playerId.slice(-4)}`;
  return { playerId, nickname };
}

export async function createBoardRoom(params: {
  gameId: BoardRoomGameSlug;
  privacy?: 'PUBLIC' | 'PRIVATE';
  accessCode?: string;
  nickname?: string;
}): Promise<{ roomCode: string; roomId: string; inviteUrl: string }> {
  const { playerId, nickname } = getEffectiveIdentity(params.nickname);
  const res = await fetch(`${getApiBaseUrl()}/api/rooms`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId,
      'X-Player-Nickname': nickname,
    },
    body: JSON.stringify({
      gameId: params.gameId,
      privacy: params.privacy || 'PUBLIC',
      accessCode: params.accessCode,
      allowBots: true,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not create room');
  }
  const data = (await res.json()) as {
    room: { roomCode: string; roomId: string };
    invitation: { inviteUrl: string };
  };
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/board/${params.gameId}?room=${encodeURIComponent(data.room.roomCode)}`
      : data.invitation.inviteUrl;
  return {
    roomCode: data.room.roomCode,
    roomId: data.room.roomId,
    inviteUrl,
  };
}

export async function joinBoardRoom(params: {
  roomCode: string;
  accessCode?: string;
  nickname?: string;
}): Promise<{ roomId: string; seatIndex: number }> {
  const { playerId, nickname } = getEffectiveIdentity(params.nickname);
  const res = await fetch(`${getApiBaseUrl()}/api/rooms/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId,
      'X-Player-Nickname': nickname,
    },
    body: JSON.stringify({
      roomCodeOrId: params.roomCode.trim().toUpperCase(),
      accessCode: params.accessCode,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to join room');
  }
  const data = (await res.json()) as { room: { roomId: string }; seatIndex: number };
  return { roomId: data.room.roomId, seatIndex: data.seatIndex };
}

export function connectBoardRoomWs(params: {
  roomCode: string;
  gameId: BoardRoomGameSlug;
  nickname?: string;
  onSnapshot: (snapshot: BoardRoomSnapshot) => void;
  onBoardSync?: (msg: { actorSeat: number; activePlayerSeat: number; turnIndex: number; payload: Record<string, unknown> }) => void;
  onError?: (err: string) => void;
}) {
  const { playerId, nickname } = getEffectiveIdentity(params.nickname);
  const apiUrl = new URL(getApiBaseUrl());
  const wsProto = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProto}//${apiUrl.host}/api/rooms/ws?room=${encodeURIComponent(
    params.roomCode.toUpperCase()
  )}&game=${encodeURIComponent(params.gameId)}&playerId=${encodeURIComponent(playerId)}&nickname=${encodeURIComponent(
    nickname
  )}`;

  const ws = new WebSocket(wsUrl);
  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(String(ev.data)) as any;
      if (msg.type === 'ROOM_SNAPSHOT' && msg.payload) {
        params.onSnapshot(msg.payload as BoardRoomSnapshot);
      } else if (msg.type === 'BOARD_STATE_SYNC') {
        params.onBoardSync?.(msg);
      } else if (msg.type === 'ERROR') {
        params.onError?.(String(msg.error || 'Room error'));
      }
    } catch {
      // ignore malformed messages
    }
  });

  const send = (type: string, payload?: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  };

  return {
    sendReady: (ready: boolean) => send('READY', { ready }),
    addBot: (seatIndex: number) => send('ADD_BOT', { seatIndex }),
    startMatch: () => send('START_MATCH'),
    sendBoardAction: (
      actionType: 'ROLL_DICE' | 'MOVE_TOKEN' | 'STRIKER_SHOT' | 'TURN_COMPLETE',
      payload: Record<string, unknown> = {}
    ) => send('BOARD_ACTION', { actionType, ...payload }),
    close: () => ws.close(),
  };
}
