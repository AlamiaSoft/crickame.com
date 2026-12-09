import { describe, it, expect, beforeEach } from 'vitest';
import { GamepadRoomState } from '../src/rooms/gamepad-room';

describe('GamepadRoomState (Durable Objects Lifecycle Spike)', () => {
  let room: GamepadRoomState;

  beforeEach(() => {
    room = new GamepadRoomState('ROOM402', 'bhaabi-dhola', 4);
  });

  it('initializes a clean 4-seat lobby with zero occupied seats', () => {
    const state = room.getState();
    expect(state.roomId).toBe('ROOM402');
    expect(state.phase).toBe('LOBBY');
    expect(state.maxSeats).toBe(4);
    expect(state.seats.length).toBe(4);
    expect(state.seats.every(s => s.playerId === null)).toBe(true);
  });

  it('allows players to join and claims sequential seats', () => {
    const res1 = room.joinRoom('player_1', 'Ali');
    const res2 = room.joinRoom('player_2', 'Rashid');

    expect(res1.success).toBe(true);
    expect(res1.seatIndex).toBe(0);
    expect(res2.success).toBe(true);
    expect(res2.seatIndex).toBe(1);

    const state = room.getState();
    expect(state.seats[0].playerId).toBe('player_1');
    expect(state.seats[1].playerId).toBe('player_2');
  });

  it('prevents joining when the room is full', () => {
    room.joinRoom('p1', 'Player 1');
    room.joinRoom('p2', 'Player 2');
    room.joinRoom('p3', 'Player 3');
    room.joinRoom('p4', 'Player 4');

    const overflow = room.joinRoom('p5', 'Player 5');
    expect(overflow.success).toBe(false);
    expect(overflow.error).toBe('Room is full');
  });

  it('allows adding computer AI bots to vacant seats', () => {
    room.joinRoom('p1', 'Human 1');
    const botAdded = room.addBot(1, 'Bot_Tariq');

    expect(botAdded).toBe(true);
    const state = room.getState();
    expect(state.seats[1].isBot).toBe(true);
    expect(state.seats[1].nickname).toBe('Bot_Tariq');
    expect(state.seats[1].isReady).toBe(true);
  });

  it('transitions from LOBBY to IN_MATCH when all occupied players are ready', () => {
    room.joinRoom('p1', 'Player 1');
    room.joinRoom('p2', 'Player 2');

    room.setReady('p1', true);
    expect(room.getState().phase).toBe('LOBBY');

    room.setReady('p2', true);
    expect(room.getState().phase).toBe('IN_MATCH');
    expect(room.getState().matchId).toMatch(/^m_ROOM402_/);
  });

  it('applies 10s grace timeout and substitutes disconnected players with bot proxies', () => {
    room.joinRoom('p1', 'Player 1');
    room.joinRoom('p2', 'Player 2');
    room.setReady('p1', true);
    room.setReady('p2', true);

    const startTime = 1000000;
    // Player 1 drops connection
    room.handleDisconnect('p1', startTime);
    expect(room.getState().seats[0].isConnected).toBe(false);

    // After 5s, grace period still active (no substitution)
    const check5s = room.evaluateGraceTimeout(startTime + 5000);
    expect(check5s.substitutedSeats.length).toBe(0);
    expect(room.getState().seats[0].isBot).toBe(false);

    // After 10s, grace period expires: substitute with bot proxy
    const check10s = room.evaluateGraceTimeout(startTime + 10000);
    expect(check10s.substitutedSeats).toEqual([0]);
    expect(room.getState().seats[0].isBot).toBe(true);
    expect(room.getState().seats[0].nickname).toContain('(Bot)');
    expect(room.getState().seats[0].isConnected).toBe(true);
  });

  it('records an immutable, sequential event log', () => {
    room.joinRoom('p1', 'Player 1');
    room.joinRoom('p2', 'Player 2');
    room.setReady('p1', true);
    room.setReady('p2', true);
    room.endMatch(0);

    const events = room.getEvents();
    expect(events.length).toBeGreaterThanOrEqual(5);
    expect(events[0].type).toBe('PLAYER_JOINED');
    expect(events[events.length - 1].type).toBe('MATCH_ENDED');

    // Sequence numbers must be strictly consecutive
    for (let i = 0; i < events.length; i++) {
      expect(events[i].sequenceNumber).toBe(i + 1);
    }
  });

  it('enforces turn ownership and advances seats on board actions for Classic Ludo & Carrom (S14.4)', () => {
    room.joinRoom('p1', 'Red');
    room.joinRoom('p2', 'Green');
    room.setReady('p1', true);
    room.setReady('p2', true);

    // Out-of-turn action rejected
    const wrongTurn = room.submitBoardAction('p2', 'ROLL_DICE', { roll: 6 });
    expect(wrongTurn.ok).toBe(false);

    // Active player rolls & completes turn -> seat advances from 0 -> 1
    const rollOk = room.submitBoardAction('p1', 'ROLL_DICE', { roll: 5 });
    expect(rollOk.ok).toBe(true);
    const doneOk = room.submitBoardAction('p1', 'TURN_COMPLETE', {});
    expect(doneOk.ok).toBe(true);
    if (doneOk.ok) {
      expect(doneOk.activePlayerSeat).toBe(1);
      expect(doneOk.turnIndex).toBe(2);
    }
  });
});
