import { describe, it, expect, beforeEach } from 'vitest';
import { roomsRouter } from '../src/rooms/router';
import { roomService } from '../src/rooms/room-service';

describe('GamePad Rooms API & Lifecycle Router (Phase P8)', () => {
  beforeEach(() => {
    roomService.clear();
  });

  it('creates a new public room from validated gameId with shareable invitation', async () => {
    const res = await roomsRouter.request('/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'host_alice',
        'X-Player-Nickname': 'Alice'
      },
      body: JSON.stringify({
        gameId: 'bhaabi',
        privacy: 'PUBLIC',
        allowBots: true,
        turnTimeoutSeconds: 20
      })
    });

    expect(res.status).toBe(201);
    const data = await res.json() as any;
    expect(data.room).toBeDefined();
    expect(data.room.gameId).toBe('bhaabi');
    expect(data.room.hostPlayerId).toBe('host_alice');
    expect(data.room.seats[0].playerId).toBe('host_alice');
    expect(data.invitation.inviteUrl).toContain(data.room.roomCode);
  });

  it('discovers active public rooms via GET /api/rooms (P8-11)', async () => {
    // Create 1 public room and 1 private room
    roomService.createRoom('h1', 'Alice', 'bhaabi', { privacy: 'PUBLIC' });
    roomService.createRoom('h2', 'Bob', 'bhaabi', { privacy: 'PRIVATE', accessCode: 'SECRET' });

    const res = await roomsRouter.request('/', { method: 'GET' });
    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.rooms).toHaveLength(1);
    expect(data.rooms[0].hostPlayerId).toBe('h1');
  });

  it('handles joining by code with capacity enforcement and private access code (P8-04, P8-06, P8-11)', async () => {
    const { room: privRoom } = roomService.createRoom('h1', 'Alice', 'word-ladder-duel', {
      privacy: 'PRIVATE',
      accessCode: 'SECRET123'
    });

    // 1. Join with wrong access code -> 403
    const failRes = await roomsRouter.request('/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p2',
        'X-Player-Nickname': 'Bob'
      },
      body: JSON.stringify({
        roomCodeOrId: privRoom.roomCode,
        accessCode: 'WRONG'
      })
    });
    expect(failRes.status).toBe(403);

    // 2. Join with correct access code -> 200
    const okRes = await roomsRouter.request('/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p2',
        'X-Player-Nickname': 'Bob'
      },
      body: JSON.stringify({
        roomCodeOrId: privRoom.roomCode,
        accessCode: 'SECRET123'
      })
    });
    expect(okRes.status).toBe(200);
    const okData = await okRes.json() as any;
    expect(okData.success).toBe(true);
    expect(okData.seatIndex).toBe(1);

    // 3. Overflow join on 2-player room -> 400
    const overflowRes = await roomsRouter.request('/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p3',
        'X-Player-Nickname': 'Charlie'
      },
      body: JSON.stringify({
        roomCodeOrId: privRoom.roomCode,
        accessCode: 'SECRET123'
      })
    });
    expect(overflowRes.status).toBe(400);
  });

  it('manages ready state, bot assignment, match start, and persistent rematch (P8-07, P8-08, P8-13)', async () => {
    const { room: initialRoom } = roomService.createRoom('h1', 'Alice', 'bhaabi');
    const roomId = initialRoom.roomId;

    // Bob joins seat 1
    const room = roomService.getRoom(roomId)!;
    room.join('p2', 'Bob');

    // Host Alice adds 2 bots to fill 4-player requirement
    const bot1Res = await roomsRouter.request(`/${roomId}/bot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'h1'
      },
      body: JSON.stringify({ seatIndex: 2, botName: 'Bot Alpha' })
    });
    expect(bot1Res.status).toBe(200);

    const bot2Res = await roomsRouter.request(`/${roomId}/bot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'h1'
      },
      body: JSON.stringify({ seatIndex: 3, botName: 'Bot Beta' })
    });
    expect(bot2Res.status).toBe(200);

    // Cannot start yet: Bob is not ready
    const earlyStart = await roomsRouter.request(`/${roomId}/start`, {
      method: 'POST',
      headers: { 'X-Player-ID': 'h1' }
    });
    expect(earlyStart.status).toBe(400);

    // Bob marks ready
    const readyRes = await roomsRouter.request(`/${roomId}/ready`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p2'
      },
      body: JSON.stringify({ isReady: true })
    });
    expect(readyRes.status).toBe(200);

    // Host Alice starts match
    const startRes = await roomsRouter.request(`/${roomId}/start`, {
      method: 'POST',
      headers: { 'X-Player-ID': 'h1' }
    });
    expect(startRes.status).toBe(200);
    const startData = await startRes.json() as any;
    expect(startData.room.phase).toBe('IN_MATCH');
    expect(startData.room.matchCount).toBe(1);

    // Host Alice rematches -> returns to lobby for match 2 (P8-13)
    const rematchRes = await roomsRouter.request(`/${roomId}/rematch`, {
      method: 'POST',
      headers: { 'X-Player-ID': 'h1' }
    });
    expect(rematchRes.status).toBe(200);
    const rematchData = await rematchRes.json() as any;
    expect(rematchData.room.phase).toBe('LOBBY');
    expect(rematchData.room.seats[1].playerId).toBe('p2'); // Bob retained his seat!
  });

  it('deducts boot fee and settles table pot payouts (1st: 70%, 2nd: 30%) with loyalty awards', async () => {
    // Give player starting wallet balance
    const { grantCredits } = await import('../src/wallet');
    await grantCredits({ playerId: 'p_host', amount: 500, reason: 'test_welcome_coins' });

    const { room } = roomService.createRoom('p_host', 'HostUser', 'bhaabi', { bootAmount: 100 });
    const roomId = room.roomId;

    // Deduct boot
    const bootRes = await roomsRouter.request(`/${roomId}/boot-deduct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p_host'
      },
      body: JSON.stringify({ matchId: 'm1' })
    });
    expect(bootRes.status).toBe(200);
    const bootData = await bootRes.json() as any;
    expect(bootData.success).toBe(true);
    expect(bootData.bootAmount).toBe(100);
    expect(bootData.potAmount).toBe(400);

    // Settle match
    const settleRes = await roomsRouter.request(`/${roomId}/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': 'p_host'
      },
      body: JSON.stringify({
        clearedSeats: [0, 1, 2], // Host seat 0 is 1st
        bhaabiSeat: 3,
        matchId: 'm1'
      })
    });
    expect(settleRes.status).toBe(200);
    const settleData = await settleRes.json() as any;
    expect(settleData.success).toBe(true);
    expect(settleData.settlement.totalPot).toBe(400);

    const firstPayout = settleData.settlement.payouts.find((p: any) => p.seatIndex === 0);
    expect(firstPayout.rankLabel).toBe('1st');
    expect(firstPayout.payoutCoins).toBe(280);
    expect(settleData.loyalty.matchesToday).toBeGreaterThanOrEqual(1);
  });

  it('supports room creation and joining for Classic Ludo, Turbo Ludo, and Carrom Strike (S14.4)', async () => {
    for (const gameId of ['classic-ludo', 'turbo-ludo', 'carrom-strike']) {
      const res = await roomsRouter.request('/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': `host_${gameId}`,
          'X-Player-Nickname': 'BoardHost',
        },
        body: JSON.stringify({ gameId, privacy: 'PUBLIC', allowBots: true }),
      });
      expect(res.status).toBe(201);
      const data = (await res.json()) as any;
      expect(data.room.gameId).toBe(gameId);
      expect(data.room.roomCode).toBeDefined();
    }
  });
});
