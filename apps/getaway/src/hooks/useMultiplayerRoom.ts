import { useCallback, useEffect, useRef, useState } from 'react';
import { MIN_BOOT } from '../engine/economy';
import type {
  AnimationSpeed,
  GameDifficulty,
  GameType,
  HouseRules,
  RungVariant,
  Suit,
} from '../engine/types';
import { getApiUrl, getWebSocketUrl } from '../multiplayer/serverUrl';
import type {
  ClientWSMessage,
  LobbySummary,
  PublicRoomPreview,
  RoomRole,
  RoomSnapshot,
  RoomVisibility,
  ServerWSMessage,
} from '../multiplayer/types';
import { loadPlayerProfile } from './usePlayerProfile';

const CLIENT_ID_STORAGE_KEY = 'getaway_client_id_v1';
const DISPLAY_NAME_STORAGE_KEY = 'getaway_display_name_v1';

function getOrCreateClientId(): string {
  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedDisplayName(): string {
  try {
    return window.localStorage.getItem(DISPLAY_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDisplayName(name: string): void {
  try {
    window.localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, name.trim().slice(0, 18));
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

function setRoomUrlParam(code: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history errors
  }
}

export interface CreateRoomParams {
  displayName: string;
  gameType?: GameType;
  rungVariant?: RungVariant;
  maxPlayers: number;
  bootAmount: number;
  difficulty: GameDifficulty;
  rules: HouseRules;
  speed: AnimationSpeed;
  paceSeconds?: number;
  visibility?: RoomVisibility;
}

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

const EMPTY_LOBBY: LobbySummary = {
  onlineCount: 0,
  availableCount: 0,
  ongoingMatches: [],
  invites: [],
  serverTime: 0,
};

export function useMultiplayerRoom() {
  const [clientId] = useState<string>(getOrCreateClientId);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [lobby, setLobby] = useState<LobbySummary>(EMPTY_LOBBY);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const unmountedRef = useRef(false);
  const pendingMessagesRef = useRef<ClientWSMessage[]>([]);
  const activeSessionRef = useRef<{
    code: string;
    name: string;
    role: RoomRole;
  } | null>(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const sendMessage = useCallback((msg: ClientWSMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      // Buffer short commands while socket is connecting/reconnecting
      pendingMessagesRef.current.push(msg);
      if (pendingMessagesRef.current.length > 8) {
        pendingMessagesRef.current = pendingMessagesRef.current.slice(-8);
      }
    }
  }, []);

  const openPersistentSocket = useCallback(
    (isReconnect = false) => {
      if (unmountedRef.current) return;
      clearReconnectTimer();

      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.onerror = null;
          wsRef.current.onmessage = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      setStatus(isReconnect ? 'reconnecting' : 'connecting');

      let ws: WebSocket;
      try {
        ws = new WebSocket(getWebSocketUrl());
      } catch {
        setStatus('idle');
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setStatus('connected');
        const prof = loadPlayerProfile();
        const savedName = getSavedDisplayName() || 'Player';

        // Always announce online presence on open
        ws.send(
          JSON.stringify({
            type: 'presence:hello',
            clientId,
            name: savedName,
            coins: prof.coins,
            currentStreak: prof.currentStreak,
          } satisfies ClientWSMessage)
        );

        // If we were inside a room before a drop, re-join seamlessly
        const activeSess = activeSessionRef.current;
        if (activeSess) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: activeSess.code,
              clientId,
              name: activeSess.name,
              role: activeSess.role,
              coins: prof.coins,
              currentStreak: prof.currentStreak,
            } satisfies ClientWSMessage)
          );
        }

        // Flush any queued messages
        if (pendingMessagesRef.current.length > 0) {
          const queued = pendingMessagesRef.current;
          pendingMessagesRef.current = [];
          for (const item of queued) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify(item));
            }
          }
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerWSMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerWSMessage;
        } catch {
          return;
        }

        if (msg.type === 'lobby:state') {
          setServerOffsetMs(msg.summary.serverTime - Date.now());
          setLobby(msg.summary);
        } else if (msg.type === 'room:state') {
          setServerOffsetMs(msg.snapshot.serverTime - Date.now());
          setRoom(msg.snapshot);
          setError(null);
          activeSessionRef.current = {
            code: msg.snapshot.code,
            name:
              msg.snapshot.myRole === 'player' && msg.snapshot.mySeatIndex !== null
                ? msg.snapshot.seats[msg.snapshot.mySeatIndex]?.name ??
                  getSavedDisplayName() ??
                  'Player'
                : getSavedDisplayName() || 'Guest',
            role: msg.snapshot.myRole,
          };
          if (msg.snapshot.visibility === 'private') {
            setRoomUrlParam(msg.snapshot.code);
          } else {
            setRoomUrlParam(null);
          }
        } else if (msg.type === 'room:error') {
          setError(msg.message);
          if (msg.fatal) {
            activeSessionRef.current = null;
            setRoom(null);
            setRoomUrlParam(null);
          }
        } else if (msg.type === 'room:left') {
          activeSessionRef.current = null;
          setRoom(null);
          setRoomUrlParam(null);
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (unmountedRef.current) return;
        setStatus('reconnecting');
        const attempt = reconnectAttemptRef.current + 1;
        reconnectAttemptRef.current = attempt;
        const delayMs = Math.min(5000, 750 * attempt);
        reconnectTimerRef.current = window.setTimeout(() => {
          openPersistentSocket(true);
        }, delayMs);
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    },
    [clearReconnectTimer, clientId]
  );

  // Connect persistent presence socket immediately on app load
  useEffect(() => {
    unmountedRef.current = false;
    openPersistentSocket(false);
    return () => {
      unmountedRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [clearReconnectTimer, openPersistentSocket]);

  const syncPresence = useCallback(
    (patch: { name?: string; coins?: number; currentStreak?: number }) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'presence:update',
            ...patch,
          } satisfies ClientWSMessage)
        );
      }
    },
    []
  );

  const fetchRoomPreview = useCallback(
    async (rawCode: string): Promise<PublicRoomPreview> => {
      const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!clean) {
        return { exists: false, code: '' };
      }
      const res = await fetch(
        getApiUrl(`/api/rooms/${encodeURIComponent(clean)}`)
      );
      if (!res.ok) {
        return { exists: false, code: clean };
      }
      return (await res.json()) as PublicRoomPreview;
    },
    []
  );

  const joinRoom = useCallback(
    (code: string, displayName: string, role: RoomRole) => {
      const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cleanName =
        displayName.trim().slice(0, 18) ||
        (role === 'guest' ? 'Guest' : 'Player');
      saveDisplayName(cleanName);
      setError(null);
      const prof = loadPlayerProfile();
      activeSessionRef.current = { code: cleanCode, name: cleanName, role };

      const joinMsg: ClientWSMessage = {
        type: 'room:join',
        code: cleanCode,
        clientId,
        name: cleanName,
        role,
        coins: prof.coins,
        currentStreak: prof.currentStreak,
      };
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        pendingMessagesRef.current = [joinMsg];
        openPersistentSocket(false);
      } else {
        sendMessage(joinMsg);
      }
    },
    [clientId, openPersistentSocket, sendMessage]
  );

  const createRoom = useCallback(
    async (params: CreateRoomParams): Promise<boolean> => {
      setError(null);
      const cleanName = params.displayName.trim().slice(0, 18) || 'Player 1';
      saveDisplayName(cleanName);
      try {
        const res = await fetch(getApiUrl('/api/rooms'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hostClientId: clientId,
            gameType: params.gameType ?? 'getaway',
            rungVariant: params.rungVariant ?? 'single_sar',
            visibility: params.visibility ?? 'private',
            maxPlayers: params.gameType === 'rung' ? 4 : params.maxPlayers,
            bootAmount: Math.max(MIN_BOOT, Math.floor(params.bootAmount)),
            difficulty: params.difficulty,
            rules: params.rules,
            speed: params.speed,
            paceSeconds: params.paceSeconds,
          }),
        });
        if (!res.ok) {
          setError('Could not create room. Please try again.');
          return false;
        }
        const data = (await res.json()) as { code: string };
        joinRoom(data.code, cleanName, 'player');
        return true;
      } catch {
        setError('Unable to reach the game server.');
        return false;
      }
    },
    [clientId, joinRoom]
  );

  const createPublicMatch = useCallback(
    (params: Omit<CreateRoomParams, 'visibility'>) => {
      setError(null);
      const cleanName = params.displayName.trim().slice(0, 18) || 'Player';
      saveDisplayName(cleanName);
      const prof = loadPlayerProfile();

      const msg: ClientWSMessage = {
        type: 'match:create_public',
        clientId,
        name: cleanName,
        coins: prof.coins,
        currentStreak: prof.currentStreak,
        gameType: params.gameType ?? 'getaway',
        rungVariant: params.rungVariant ?? 'single_sar',
        maxPlayers: params.gameType === 'rung' ? 4 : params.maxPlayers,
        bootAmount: Math.max(MIN_BOOT, Math.floor(params.bootAmount)),
        difficulty: params.difficulty,
        rules: params.rules,
        speed: params.speed,
        paceSeconds: params.paceSeconds,
      };
      if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        pendingMessagesRef.current = [msg];
        openPersistentSocket(false);
      } else {
        sendMessage(msg);
      }
    },
    [clientId, openPersistentSocket, sendMessage]
  );

  const acceptMatchInvite = useCallback(
    (code: string, displayName?: string) => {
      const cleanName =
        (displayName ?? getSavedDisplayName()).trim().slice(0, 18) || 'Player';
      saveDisplayName(cleanName);
      setError(null);
      const prof = loadPlayerProfile();
      sendMessage({
        type: 'match:accept',
        code,
        clientId,
        name: cleanName,
        coins: prof.coins,
        currentStreak: prof.currentStreak,
      });
    },
    [clientId, sendMessage]
  );

  const declineMatchInvite = useCallback(
    (code: string) => {
      // Optimistically remove from local lobby invites list
      setLobby((prev) => ({
        ...prev,
        invites: prev.invites.filter((inv) => inv.code !== code),
      }));
      sendMessage({ type: 'match:decline', code });
    },
    [sendMessage]
  );

  const watchPublicMatch = useCallback(
    (code: string, displayName?: string) => {
      const cleanName =
        (displayName ?? getSavedDisplayName()).trim().slice(0, 18) || 'Guest';
      joinRoom(code, cleanName, 'guest');
    },
    [joinRoom]
  );

  const leaveRoom = useCallback(() => {
    activeSessionRef.current = null;
    setRoom(null);
    setError(null);
    setRoomUrlParam(null);
    // Keep persistent presence WebSocket open so the player stays online on the Main Menu!
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'room:leave' } satisfies ClientWSMessage)
      );
    }
  }, []);

  const fillBotSeat = useCallback(
    (seatIndex: number) => {
      sendMessage({ type: 'room:fill_bot', seatIndex });
    },
    [sendMessage]
  );

  const clearBotSeat = useCallback(
    (seatIndex: number) => {
      sendMessage({ type: 'room:clear_seat', seatIndex });
    },
    [sendMessage]
  );

  const switchRole = useCallback(
    (role: RoomRole, seatIndex?: number) => {
      sendMessage({ type: 'room:switch_role', role, seatIndex });
    },
    [sendMessage]
  );

  const swapSeat = useCallback(
    (seatIndex: number) => {
      sendMessage({ type: 'room:swap_seat', seatIndex });
    },
    [sendMessage]
  );

  const updateSettings = useCallback(
    (patch: {
      maxPlayers?: number;
      bootAmount?: number;
      difficulty?: GameDifficulty;
      rules?: HouseRules;
      rungVariant?: RungVariant;
      speed?: AnimationSpeed;
      paceSeconds?: number;
    }) => {
      sendMessage({ type: 'room:update_settings', ...patch });
    },
    [sendMessage]
  );

  const startGame = useCallback(() => {
    sendMessage({ type: 'room:start_game' });
  }, [sendMessage]);

  const selectRungTrump = useCallback(
    (suit: Suit) => {
      sendMessage({ type: 'room:select_trump', suit });
    },
    [sendMessage]
  );

  const playCard = useCallback(
    (cardId: string) => {
      sendMessage({ type: 'room:play_card', cardId });
    },
    [sendMessage]
  );

  const toggleAutoBot = useCallback(
    (enabled: boolean) => {
      sendMessage({ type: 'room:toggle_auto_bot', enabled });
    },
    [sendMessage]
  );

  const dealAgain = useCallback(() => {
    sendMessage({ type: 'room:deal_again' });
  }, [sendMessage]);

  const returnToLobby = useCallback(() => {
    sendMessage({ type: 'room:return_lobby' });
  }, [sendMessage]);

  const clearError = useCallback(() => setError(null), []);

  return {
    clientId,
    room,
    lobby,
    status,
    error,
    serverOffsetMs,
    clearError,
    syncPresence,
    fetchRoomPreview,
    createRoom,
    createPublicMatch,
    acceptMatchInvite,
    declineMatchInvite,
    watchPublicMatch,
    joinRoom,
    leaveRoom,
    fillBotSeat,
    clearBotSeat,
    switchRole,
    swapSeat,
    updateSettings,
    startGame,
    selectRungTrump,
    playCard,
    toggleAutoBot,
    dealAgain,
    returnToLobby,
  };
}
