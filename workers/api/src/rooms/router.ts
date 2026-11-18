import { Hono } from 'hono';
import { roomService } from './room-service';
import type { RoomPrivacy, RoomSettings } from '@crickiq/shared';

export const roomsRouter = new Hono();

// Helper to extract player identity from headers
function getPlayerAuth(c: any): { playerId: string; nickname: string } {
  const playerId = c.req.header('X-Player-ID') || 'guest_' + Math.random().toString(36).substring(2, 8);
  const nickname = c.req.header('X-Player-Nickname') || 'Player ' + playerId.slice(-4);
  return { playerId, nickname };
}

// 1. POST /api/rooms - Create a new room (P8-02, P8-03, P8-04)
roomsRouter.post('/', async (c) => {
  const { playerId, nickname } = getPlayerAuth(c);
  const body = await c.req.json().catch(() => ({}));

  if (!body.gameId) {
    return c.json({ error: 'Missing required field: gameId' }, 400);
  }

  const customSettings: Partial<RoomSettings> = {
    privacy: (body.privacy as RoomPrivacy) || 'PUBLIC',
    accessCode: body.accessCode,
    allowBots: body.allowBots !== undefined ? Boolean(body.allowBots) : true,
    turnTimeoutSeconds: body.turnTimeoutSeconds ? Number(body.turnTimeoutSeconds) : 30,
    roundLimit: body.roundLimit ? Number(body.roundLimit) : undefined,
    teamMode: body.teamMode
  };

  try {
    const baseUrl = c.req.header('Origin') || 'https://gamepad-staging.amr-shah.workers.dev';
    const result = roomService.createRoom(playerId, nickname, body.gameId, customSettings, baseUrl);
    return c.json(result, 201);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// 2. GET /api/rooms - Discover public rooms (P8-11)
roomsRouter.get('/', async (c) => {
  const gameId = c.req.query('gameId');
  const publicRooms = roomService.listPublicRooms(gameId);
  return c.json({ rooms: publicRooms });
});

// 3. GET /api/rooms/:roomIdOrCode - Inspect room metadata and seats
roomsRouter.get('/:roomIdOrCode', async (c) => {
  const idOrCode = c.req.param('roomIdOrCode');
  const room = roomService.getRoom(idOrCode);
  if (!room) {
    return c.json({ error: `Room "${idOrCode}" not found or expired.` }, 404);
  }
  return c.json({ room: room.getDescriptor() });
});

// 4. POST /api/rooms/join - Join room by code or ID (P8-04, P8-06)
roomsRouter.post('/join', async (c) => {
  const { playerId, nickname } = getPlayerAuth(c);
  const body = await c.req.json().catch(() => ({}));

  const codeOrId = body.roomCodeOrId || body.code || body.roomId;
  if (!codeOrId) {
    return c.json({ error: 'Missing roomCodeOrId' }, 400);
  }

  const room = roomService.getRoom(codeOrId);
  if (!room) {
    return c.json({ error: `Room "${codeOrId}" not found or expired.` }, 404);
  }

  const desc = room.getDescriptor();
  // Access code check for private rooms
  if (desc.privacy === 'PRIVATE' && desc.settings.accessCode) {
    if (body.accessCode !== desc.settings.accessCode) {
      return c.json({ error: 'Invalid access code for private room.' }, 403);
    }
  }

  const joinResult = room.join(playerId, nickname, body.preferredSeatIndex);
  if (!joinResult.success) {
    return c.json({ error: joinResult.error }, 400);
  }

  return c.json({
    success: true,
    seatIndex: joinResult.seatIndex,
    isReconnection: joinResult.isReconnection,
    room: room.getDescriptor()
  });
});

// 5. POST /api/rooms/:roomIdOrCode/ready - Toggle ready state (P8-08)
roomsRouter.post('/:roomIdOrCode/ready', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');
  const body = await c.req.json().catch(() => ({}));
  const isReady = body.isReady !== undefined ? Boolean(body.isReady) : true;

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const ok = room.setReady(playerId, isReady);
  if (!ok) return c.json({ error: 'Cannot toggle ready state in current phase.' }, 400);

  return c.json({ success: true, room: room.getDescriptor() });
});

// 6. POST /api/rooms/:roomIdOrCode/bot - Add/remove bot (P8-07)
roomsRouter.post('/:roomIdOrCode/bot', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');
  const body = await c.req.json().catch(() => ({}));

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const seatIndex = Number(body.seatIndex);
  if (isNaN(seatIndex)) return c.json({ error: 'Valid seatIndex required' }, 400);

  if (body.action === 'remove') {
    const ok = room.removeBot(playerId, seatIndex);
    if (!ok) return c.json({ error: 'Failed to remove bot. Must be host and target must be bot.' }, 400);
    return c.json({ success: true, room: room.getDescriptor() });
  } else {
    const ok = room.addBot(playerId, seatIndex, body.botName);
    if (!ok) return c.json({ error: 'Failed to add bot. Must be host and seat must be vacant.' }, 400);
    return c.json({ success: true, room: room.getDescriptor() });
  }
});

// 7. POST /api/rooms/:roomIdOrCode/start - Host starts match (P8-07, P8-08)
roomsRouter.post('/:roomIdOrCode/start', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const startRes = room.startMatch(playerId);
  if (!startRes.success) {
    return c.json({ error: startRes.error }, 400);
  }

  return c.json({
    success: true,
    matchId: startRes.matchId,
    room: room.getDescriptor()
  });
});

// 8. POST /api/rooms/:roomIdOrCode/leave - Player leaves room
roomsRouter.post('/:roomIdOrCode/leave', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const leaveRes = room.leave(playerId);
  return c.json({
    success: leaveRes.success,
    newHostId: leaveRes.newHostId,
    room: room.getDescriptor()
  });
});

// 9. POST /api/rooms/:roomIdOrCode/rematch - Rematch in persistent room (P8-13)
roomsRouter.post('/:roomIdOrCode/rematch', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  // If match was in progress, conclude it first
  if (room.getPhase() === 'IN_MATCH') {
    room.endMatch();
  }

  const ok = room.returnToLobby(playerId);
  if (!ok) return c.json({ error: 'Failed to return to lobby. Must be room host.' }, 400);

  return c.json({
    success: true,
    room: room.getDescriptor()
  });
});
