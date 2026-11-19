import { describe, it, expect } from 'vitest';
import { RoomStateMachine } from '../src/rooms/room-state-machine';
import type { GameManifest } from '@crickiq/shared';

const mockBhaabiManifest: GameManifest = {
  id: 'bhaabi',
  name: 'Bhaabi Dhola (Get Away)',
  version: '1.0.0',
  category: 'cards',
  engineType: 'STANDARD',
  minPlayers: 4,
  maxPlayers: 4
};

describe('RoomStateMachine: Audience Guests & In-Room Settings', () => {
  it('creates room with 6-character code and empty guest list', () => {
    const room = new RoomStateMachine('room_001', 'host_user', 'Host Gamer', mockBhaabiManifest);
    const desc = room.getDescriptor();

    expect(desc.roomCode).toMatch(/^[A-HJ-KM-NP-Z2-9]{6}$/);
    expect(desc.guests).toEqual([]);
    expect(desc.guestCount).toBe(0);
    expect(desc.seats[0].playerId).toBe('host_user');
  });

  it('allows 3 players to claim seats, then rejects 5th as player and offers Audience Guest', () => {
    const room = new RoomStateMachine('room_002', 'host_user', 'Host Gamer', mockBhaabiManifest);

    const j2 = room.join('p2', 'Player 2');
    const j3 = room.join('p3', 'Player 3');
    const j4 = room.join('p4', 'Player 4');

    expect(j2.success).toBe(true);
    expect(j2.role).toBe('PLAYER');
    expect(j3.success).toBe(true);
    expect(j4.success).toBe(true);

    // 5th player attempts to join without specifying GUEST
    const j5 = room.join('p5', 'Player 5');
    expect(j5.success).toBe(false);
    expect(j5.error).toBe('Room is full.');
    expect(j5.canJoinAsGuest).toBe(true);

    // 5th player explicitly joins as Audience Guest
    const j5Guest = room.join('p5', 'Player 5', undefined, 'GUEST');
    expect(j5Guest.success).toBe(true);
    expect(j5Guest.role).toBe('GUEST');
    expect(j5Guest.seatIndex).toBe(-1);

    const desc = room.getDescriptor();
    expect(desc.guestCount).toBe(1);
    expect(desc.guests[0].playerId).toBe('p5');
    expect(desc.guests[0].nickname).toBe('Player 5');
  });

  it('supports host filling open seats with curated international AI players', () => {
    const room = new RoomStateMachine('room_003', 'host_user', 'Host Gamer', mockBhaabiManifest);

    const result = room.fillOpenSeatsWithAI('host_user');
    expect(result.success).toBe(true);
    expect(result.addedCount).toBe(3);

    const seats = room.getSeats();
    expect(seats[1].isBot).toBe(true);
    expect(seats[1].nickname).toContain('[AI]');
    expect(seats[2].isBot).toBe(true);
    expect(seats[3].isBot).toBe(true);

    // AI players have distinct IDs
    const botIds = [seats[1].playerId, seats[2].playerId, seats[3].playerId];
    expect(new Set(botIds).size).toBe(3);
  });

  it('allows host to update in-room settings without re-creating room', () => {
    const room = new RoomStateMachine('room_004', 'host_user', 'Host Gamer', mockBhaabiManifest);

    // Non-host cannot update settings
    const unauthorized = room.updateSettings('impostor', { turnTimeoutSeconds: 15 });
    expect(unauthorized.success).toBe(false);
    expect(unauthorized.error).toBe('Only the room host can modify game settings.');

    // Host updates ruleset variants
    const updated = room.updateSettings('host_user', {
      turnTimeoutSeconds: 15,
      openingLeadRule: 'ANY_CARD_DEALER_CHOICE',
      thullaLeadRule: 'THULLA_THROWER_LEADS',
      deckType: 'standard_52'
    });

    expect(updated.success).toBe(true);
    const desc = room.getDescriptor();
    expect(desc.settings.turnTimeoutSeconds).toBe(15);
    expect(desc.settings.openingLeadRule).toBe('ANY_CARD_DEALER_CHOICE');
    expect(desc.settings.thullaLeadRule).toBe('THULLA_THROWER_LEADS');
  });

  it('provides room preview without modifying room state', () => {
    const room = new RoomStateMachine('room_005', 'host_user', 'Host Gamer', mockBhaabiManifest);
    const preview = room.getPreview();

    expect(preview.roomId).toBe('room_005');
    expect(preview.status).toBe('LOBBY');
    expect(preview.playerCount).toBe(1);
    expect(preview.maxPlayers).toBe(4);
    expect(preview.isFull).toBe(false);
    expect(preview.canJoinAsPlayer).toBe(true);
  });
});
