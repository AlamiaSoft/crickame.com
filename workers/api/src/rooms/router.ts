import { Hono } from 'hono';
import { roomService } from './room-service';
import type { RoomPrivacy, RoomSettings, JoinRole, UpdateRoomSettingsRequest } from '@crickiq/shared';
import { deductBootAmount, grantCredits, recordCardMatchCompletion } from '../wallet';

export const roomsRouter = new Hono<{ Bindings: { DB?: D1Database; GAMEPAD_ROOM?: DurableObjectNamespace } }>();

// Helper to extract player identity from headers
function getPlayerAuth(c: any): { playerId: string; nickname: string } {
  const playerId = c.req.header('X-Player-ID') || 'guest_' + Math.random().toString(36).substring(2, 8);
  const nickname = c.req.header('X-Player-Nickname') || 'Player ' + playerId.slice(-4);
  return { playerId, nickname };
}

// 0. GET /api/rooms/ws - Realtime Durable Object WebSocket connection (GP-ADR-003, Spec 004)
roomsRouter.get('/ws', async (c) => {
  const upgrade = c.req.header('Upgrade');
  if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
    return c.text('Expected WebSocket connection', 426);
  }

  const roomCode = c.req.query('room') || c.req.query('roomId') || c.req.query('code');
  if (!roomCode) {
    return c.text('Missing room code query parameter', 400);
  }

  const doNamespace = c.env?.GAMEPAD_ROOM;
  if (!doNamespace) {
    return c.text('Durable Objects not available in this environment', 503);
  }

  const id = doNamespace.idFromName(roomCode.toUpperCase());
  const stub = doNamespace.get(id);
  return stub.fetch(c.req.raw);
});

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
    turnTimeoutSeconds: body.turnTimeoutSeconds ? Number(body.turnTimeoutSeconds) : 15,
    roundLimit: body.roundLimit ? Number(body.roundLimit) : undefined,
    teamMode: body.teamMode,
    rulesetId: body.rulesetId,
    openingLeadRule: body.openingLeadRule || 'SPADE_ACE_MANDATORY',
    thullaLeadRule: body.thullaLeadRule || 'PENALTY_RECIPIENT_LEADS',
    deckType: body.deckType || 'standard_52',
    bootAmount: body.bootAmount ? Math.max(100, Number(body.bootAmount)) : 100
  };

  try {
    const origin = c.req.header('Origin') || '';
    const baseUrl =
      origin && /^https:\/\/([a-z0-9-]+\.)?gamepad\.win$/i.test(origin)
        ? origin
        : 'https://play.gamepad.win';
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

// 3. GET /api/rooms/:roomIdOrCode/preview - Room preview for join choices
roomsRouter.get('/:roomIdOrCode/preview', async (c) => {
  const idOrCode = c.req.param('roomIdOrCode');
  const room = roomService.getRoom(idOrCode);
  if (!room) {
    return c.json({ error: `Room "${idOrCode}" not found or expired.` }, 404);
  }
  return c.json({ preview: room.getPreview() });
});

// 4. GET /api/rooms/:roomIdOrCode - Inspect room metadata and seats
roomsRouter.get('/:roomIdOrCode', async (c) => {
  const idOrCode = c.req.param('roomIdOrCode');
  const room = roomService.getRoom(idOrCode);
  if (!room) {
    return c.json({ error: `Room "${idOrCode}" not found or expired.` }, 404);
  }
  return c.json({ room: room.getDescriptor() });
});

// 5. POST /api/rooms/join - Join room with Player vs. Audience Guest choice (P8-04, P8-06)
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

  const requestedRole: JoinRole | undefined = body.requestedRole;
  const joinResult = room.join(playerId, nickname, body.preferredSeatIndex, requestedRole);

  if (!joinResult.success) {
    return c.json({
      success: false,
      error: joinResult.error,
      canJoinAsGuest: joinResult.canJoinAsGuest || false,
      roomPreview: room.getPreview()
    }, 400);
  }

  return c.json({
    success: true,
    role: joinResult.role,
    seatIndex: joinResult.seatIndex,
    isReconnection: joinResult.isReconnection,
    room: room.getDescriptor()
  });
});

// 6. PATCH /api/rooms/:roomIdOrCode/settings - In-room game settings update (Host only)
roomsRouter.patch('/:roomIdOrCode/settings', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');
  const body = await c.req.json().catch(() => ({})) as UpdateRoomSettingsRequest;

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const res = room.updateSettings(playerId, body);
  if (!res.success) {
    return c.json({ error: res.error }, 400);
  }

  return c.json({ success: true, room: room.getDescriptor() });
});

// 7. POST /api/rooms/:roomIdOrCode/fill-ai - Fill open seats with curated international AI (Host only)
roomsRouter.post('/:roomIdOrCode/fill-ai', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const res = room.fillOpenSeatsWithAI(playerId);
  if (!res.success) {
    return c.json({ error: res.error }, 400);
  }

  return c.json({
    success: true,
    addedCount: res.addedCount,
    room: room.getDescriptor()
  });
});

// 8. POST /api/rooms/:roomIdOrCode/ready - Toggle ready state (P8-08)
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

// 9. POST /api/rooms/:roomIdOrCode/bot - Add/remove bot (P8-07)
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

// 10. POST /api/rooms/:roomIdOrCode/start - Host starts match (P8-07, P8-08)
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

// 11. POST /api/rooms/:roomIdOrCode/leave - Player or Audience Guest leaves room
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

// 12. POST /api/rooms/:roomIdOrCode/rematch - Rematch in persistent room (P8-13)
roomsRouter.post('/:roomIdOrCode/rematch', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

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

// 13. POST /api/rooms/:roomIdOrCode/boot-deduct - Deduct boot amount for player entering match
roomsRouter.post('/:roomIdOrCode/boot-deduct', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');
  const body = await c.req.json().catch(() => ({}));

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const desc = room.getDescriptor();
  const bootAmount = desc.settings.bootAmount || 100;
  const matchId = body.matchId || desc.currentMatchId || `match_${idOrCode}_${Date.now()}`;

  const result = await deductBootAmount(playerId, bootAmount, matchId, c.env?.DB);
  if (!result.success) {
    return c.json({ error: result.error || 'Failed to deduct boot fee.' }, 400);
  }

  return c.json({
    success: true,
    bootAmount,
    balanceRemaining: result.balanceRemaining,
    potAmount: desc.potAmount || (bootAmount * desc.seats.length)
  });
});

// 14. POST /api/rooms/:roomIdOrCode/settle - Settle table pot and grant rewards
roomsRouter.post('/:roomIdOrCode/settle', async (c) => {
  const { playerId } = getPlayerAuth(c);
  const idOrCode = c.req.param('roomIdOrCode');
  const body = await c.req.json().catch(() => ({}));

  const room = roomService.getRoom(idOrCode);
  if (!room) return c.json({ error: 'Room not found' }, 404);

  const clearedSeats: number[] = Array.isArray(body.clearedSeats) ? body.clearedSeats : [];
  const bhaabiSeat: number = Number(body.bhaabiSeat ?? 0);
  const matchId: string = body.matchId || room.getDescriptor().currentMatchId || `match_${idOrCode}`;

  const settlement = room.settlePot(clearedSeats, bhaabiSeat);

  // Credit winners who are human players (non-bot)
  for (const payout of settlement.payouts) {
    if (payout.payoutCoins > 0 && payout.playerId && !payout.playerId.startsWith('bot_')) {
      await grantCredits({
        playerId: payout.playerId,
        amount: payout.payoutCoins,
        reason: `card_table_pot_${payout.rankLabel}`,
        idempotencyKey: `settle_${matchId}_${payout.seatIndex}_${payout.payoutCoins}`
      }, c.env?.DB);
    }
  }

  // Record match completion loyalty milestone for requesting player if non-guest
  const loyalty = await recordCardMatchCompletion(playerId, c.env?.DB);

  return c.json({
    success: true,
    settlement,
    loyalty
  });
});
