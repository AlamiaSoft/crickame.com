import { describe, it, expect } from 'vitest';
import {
  RoomStateMachine,
  RoomCodeGenerator
} from '../src/rooms';
import { TOKEN_MATCH_MANIFEST } from '../src/reference-game';
import type { GameManifest } from '@crickiq/shared';

const BHAABI_TEST_MANIFEST: GameManifest = {
  id: 'bhaabi',
  name: 'Bhaabi Card Game',
  category: 'cards',
  version: '1.0.0',
  description: 'Classic 4-player trick-taking shedding card game',
  minPlayers: 4,
  maxPlayers: 4,
  supportedModes: ['multiplayer', 'ranked'],
  capabilities: {
    audio: false,
    realtimeRooms: true,
    haptics: false,
    gamepadInput: false,
    colorBlindMode: true
  }
};

const DUEL_TEST_MANIFEST: GameManifest = {
  id: 'word-ladder-duel',
  name: 'Word Ladder Duel',
  category: 'puzzles',
  version: '1.0.0',
  description: 'Head-to-head 2-player word mutation duel',
  minPlayers: 2,
  maxPlayers: 2,
  supportedModes: ['multiplayer', 'ranked'],
  capabilities: {
    audio: false,
    realtimeRooms: true,
    haptics: false,
    gamepadInput: false,
    colorBlindMode: true
  }
};

describe('GamePad Core Room Engine (Phase P8)', () => {
  describe('P8-03 & P8-04: Room Code & Invitation Generation', () => {
    it('generates 6-character unambiguous alphanumeric codes', () => {
      const code = RoomCodeGenerator.generateCode();
      expect(code).toHaveLength(6);
      expect(RoomCodeGenerator.isValidCode(code)).toBe(true);
      // Verify forbidden ambiguous chars (0, 1, I, L, O) are never generated
      expect(code).not.toMatch(/[01ILO]/);
    });

    it('normalizes human-entered codes correctly', () => {
      expect(RoomCodeGenerator.normalizeCode(' k7-m9 p2 ')).toBe('K7M9P2');
      expect(RoomCodeGenerator.normalizeCode('01-lo')).toBe('OI-IO'.replace('-', ''));
    });

    it('creates shareable invitation with URL and expiration (P8-04)', () => {
      const invite = RoomCodeGenerator.createInvitation(
        'room_123',
        'AB34XY',
        'bhaabi',
        'Bhaabi Card Game',
        'https://play.gamepad.win'
      );

      expect(invite.roomCode).toBe('AB34XY');
      expect(invite.inviteUrl).toBe('https://play.gamepad.win/cards/bhaabi?join=AB34XY');
      expect(invite.shareableText).toContain('Bhaabi Card Game');
      expect(invite.shareableText).toContain('AB34XY');
      expect(invite.expiresAt).toBeGreaterThan(Date.now());
    });
  });

  describe('P8-01, P8-02, P8-05: Creation, Seating & Teams', () => {
    it('creates room from manifest with host automatically seated in seat 0', () => {
      const room = new RoomStateMachine('room_01', 'host_player', 'Alice', TOKEN_MATCH_MANIFEST);
      const desc = room.getDescriptor();

      expect(desc.roomId).toBe('room_01');
      expect(desc.phase).toBe('LOBBY');
      expect(desc.hostPlayerId).toBe('host_player');
      expect(desc.seats[0].playerId).toBe('host_player');
      expect(desc.seats[0].isHost).toBe(true);
      expect(desc.seats[0].isReady).toBe(true);
    });

    it('assigns 2v2 partner teams in 4-player card games (P8-05)', () => {
      const room = new RoomStateMachine('room_card', 'host_player', 'Alice', BHAABI_TEST_MANIFEST, {
        teamMode: 'PAIRS_2V2'
      });
      const seats = room.getSeats();

      expect(seats).toHaveLength(4);
      // Seats 0 and 2 are Team 0 (partners)
      expect(seats[0].teamIndex).toBe(0);
      expect(seats[2].teamIndex).toBe(0);
      // Seats 1 and 3 are Team 1 (partners)
      expect(seats[1].teamIndex).toBe(1);
      expect(seats[3].teamIndex).toBe(1);
    });

    it('rejects construction with invalid manifest', () => {
      expect(() => new RoomStateMachine('r1', 'h1', 'Alice', {} as any)).toThrow();
    });
  });

  describe('P8-06: Join, Leave, Reconnection & Capacity', () => {
    it('allows joining up to max capacity and rejects overflow', () => {
      const room = new RoomStateMachine('room_tok', 'p1', 'Alice', DUEL_TEST_MANIFEST); // max 2 seats

      const j2 = room.join('p2', 'Bob');
      expect(j2.success).toBe(true);
      expect(j2.seatIndex).toBe(1);

      // Third player rejected
      const j3 = room.join('p3', 'Charlie');
      expect(j3.success).toBe(false);
      expect(j3.error).toContain('Room is full');
    });

    it('detects duplicate sessions as instant reconnection', () => {
      const room = new RoomStateMachine('room_reconnect', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.join('p2', 'Bob');

      // Bob rejoins with same playerId
      const rejoin = room.join('p2', 'Bob');
      expect(rejoin.success).toBe(true);
      expect(rejoin.isReconnection).toBe(true);
      expect(rejoin.seatIndex).toBe(1);
    });

    it('allows specific preferred seat allocation', () => {
      const room = new RoomStateMachine('room_seat', 'p1', 'Alice', BHAABI_TEST_MANIFEST); // 4 seats
      const j = room.join('p2', 'Bob', 3); // Bob wants seat 3
      expect(j.success).toBe(true);
      expect(j.seatIndex).toBe(3);

      // Next player cannot take seat 3
      const jOverlap = room.join('p3', 'Charlie', 3);
      expect(jOverlap.success).toBe(false);
      expect(jOverlap.error).toContain('already occupied');
    });

    it('handles player leaving and vacates seat', () => {
      const room = new RoomStateMachine('room_leave', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.join('p2', 'Bob');

      const leaveRes = room.leave('p2');
      expect(leaveRes.success).toBe(true);
      expect(room.getSeats()[1].playerId).toBeNull();
    });
  });

  describe('P8-07 & P8-08: Host Permissions, Ready Gates & Transfer', () => {
    it('transfers host to next human player when host leaves', () => {
      const room = new RoomStateMachine('room_host_transfer', 'p1', 'Alice', BHAABI_TEST_MANIFEST);
      room.join('p2', 'Bob');

      const leaveRes = room.leave('p1');
      expect(leaveRes.success).toBe(true);
      expect(leaveRes.newHostId).toBe('p2');
      expect(room.getHostPlayerId()).toBe('p2');
      expect(room.getSeats()[1].isHost).toBe(true);
    });

    it('closes room if last human leaves', () => {
      const room = new RoomStateMachine('room_close_empty', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.leave('p1');
      expect(room.getPhase()).toBe('CLOSED');
    });

    it('enforces host-only permissions for bot additions and match start', () => {
      const room = new RoomStateMachine('room_perms', 'p1', 'Alice', BHAABI_TEST_MANIFEST);
      room.join('p2', 'Bob');

      // Non-host (Bob) cannot add bot
      expect(room.addBot('p2', 2)).toBe(false);
      // Host (Alice) can add bot
      expect(room.addBot('p1', 2, 'CardBot Alpha')).toBe(true);
      expect(room.getSeats()[2].isBot).toBe(true);

      // Non-host cannot start match
      const nonHostStart = room.startMatch('p2');
      expect(nonHostStart.success).toBe(false);
      expect(nonHostStart.error).toContain('Only the room host');
    });

    it('validates ready start condition (all humans must be ready)', () => {
      const room = new RoomStateMachine('room_ready', 'p1', 'Alice', DUEL_TEST_MANIFEST); // 2 players
      room.join('p2', 'Bob');

      // Bob is not yet ready
      const check1 = room.canStartMatch();
      expect(check1.canStart).toBe(false);
      expect(check1.reason).toContain('is not ready');

      // Bob marks ready
      room.setReady('p2', true);
      const check2 = room.canStartMatch();
      expect(check2.canStart).toBe(true);

      // Host starts match
      const startRes = room.startMatch('p1');
      expect(startRes.success).toBe(true);
      expect(startRes.matchId).toBeDefined();
      expect(room.getPhase()).toBe('IN_MATCH');
    });
  });

  describe('P8-10: Disconnect & 10s Grace Bot Substitution', () => {
    it('substitutes disconnected player with AI bot proxy after 10s grace timeout', () => {
      const room = new RoomStateMachine('room_grace', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.join('p2', 'Bob');
      room.setReady('p2', true);
      room.startMatch('p1');

      const disconnectTime = 100000;
      room.handleDisconnect('p2', disconnectTime);
      expect(room.getSeats()[1].isConnected).toBe(false);

      // 5 seconds later: grace period still active, no substitution
      const res5s = room.evaluateGraceTimeout(disconnectTime + 5000);
      expect(res5s.substitutedSeats).toHaveLength(0);
      expect(room.getSeats()[1].isBot).toBe(false);

      // 10 seconds later: grace period expired, bot proxy substituted!
      const res10s = room.evaluateGraceTimeout(disconnectTime + 10000);
      expect(res10s.substitutedSeats).toEqual([1]);
      expect(room.getSeats()[1].isBot).toBe(true);
      expect(room.getSeats()[1].isConnected).toBe(true);
      expect(room.getSeats()[1].nickname).toContain('Bot');
    });

    it('allows reconnecting player to reclaim their seat seamlessly', () => {
      const room = new RoomStateMachine('room_reclaim', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.join('p2', 'Bob');
      room.setReady('p2', true);
      room.startMatch('p1');

      room.handleDisconnect('p2', 1000);
      // Reconnects within grace period
      const recon = room.join('p2', 'Bob');
      expect(recon.success).toBe(true);
      expect(recon.isReconnection).toBe(true);
      expect(room.getSeats()[1].isConnected).toBe(true);
      expect(room.getSeats()[1].disconnectedAt).toBeUndefined();
    });
  });

  describe('P8-13: Multiple Matches in a Persistent Room', () => {
    it('persists room across matches, increments matchCount, and resets lobby for rematches', () => {
      const room = new RoomStateMachine('room_multimatch', 'p1', 'Alice', DUEL_TEST_MANIFEST);
      room.join('p2', 'Bob');
      room.setReady('p2', true);

      // Match 1
      const m1 = room.startMatch('p1');
      expect(m1.success).toBe(true);
      expect(room.getDescriptor().matchCount).toBe(1);

      // Match 1 finishes
      room.endMatch();
      expect(room.getPhase()).toBe('MATCH_ENDED');

      // Return to lobby for rematch
      const ret = room.returnToLobby('p1');
      expect(ret).toBe(true);
      expect(room.getPhase()).toBe('LOBBY');
      expect(room.getDescriptor().currentMatchId).toBeNull();
      // Players remain in their seats
      expect(room.getSeats()[0].playerId).toBe('p1');
      expect(room.getSeats()[1].playerId).toBe('p2');

      // Match 2
      room.setReady('p2', true);
      const m2 = room.startMatch('p1');
      expect(m2.success).toBe(true);
      expect(room.getDescriptor().matchCount).toBe(2);
      expect(m2.matchId).not.toBe(m1.matchId);
    });
  });
});
