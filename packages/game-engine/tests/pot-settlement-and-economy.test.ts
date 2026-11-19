import { describe, it, expect, beforeEach } from 'vitest';
import { RoomStateMachine } from '../src/rooms/room-state-machine';
import type { GameManifest } from '@crickiq/shared';

describe('Bhaabi Pot Settlement & Economy Invariants', () => {
  const cardManifest: GameManifest = {
    id: 'bhaabi-dhola',
    name: 'Bhaabi Dhola',
    category: 'cards',
    subcategory: 'trick-taking',
    tier: 'featured',
    status: 'stable',
    version: '1.0.0',
    minPlayers: 4,
    maxPlayers: 4,
    entryPoints: { web: '/card-table.html' }
  };

  it('initializes room with default 100 boot and 400 pot', () => {
    const room = new RoomStateMachine('r-econ-1', 'host_1', 'HostPlayer', cardManifest);
    const desc = room.getDescriptor();

    expect(desc.settings.bootAmount).toBe(100);
    expect(desc.bootAmount).toBe(100);
    expect(desc.potAmount).toBe(400);
    expect(desc.settings.turnTimeoutSeconds).toBe(15);
  });

  it('allows host to customize boot amount and updates pooled pot atomically', () => {
    const room = new RoomStateMachine('r-econ-2', 'host_1', 'HostPlayer', cardManifest, { bootAmount: 250 });
    let desc = room.getDescriptor();

    expect(desc.settings.bootAmount).toBe(250);
    expect(desc.potAmount).toBe(1000);

    const updateRes = room.updateSettings('host_1', { bootAmount: 500 });
    expect(updateRes.success).toBe(true);

    desc = room.getDescriptor();
    expect(desc.settings.bootAmount).toBe(500);
    expect(desc.potAmount).toBe(2000);
  });

  it('correctly settles pot: 70% to 1st, 30% to 2nd, 0 to 3rd, 0 to Bhaabi', () => {
    const room = new RoomStateMachine('r-econ-3', 'host_1', 'HostPlayer', cardManifest, { bootAmount: 100 });
    // Join other seats
    room.join('player_2', 'Alice', 1);
    room.join('player_3', 'Bob', 2);
    room.join('player_4', 'Charlie', 3);

    // Cleared order: Seat 1 (Alice) 1st, Seat 0 (Host) 2nd, Seat 3 (Charlie) 3rd, Seat 2 (Bob) Bhaabi
    const clearedSeats = [1, 0, 3];
    const bhaabiSeat = 2;

    const settlement = room.settlePot(clearedSeats, bhaabiSeat);

    expect(settlement.totalPot).toBe(400);
    expect(settlement.bootAmount).toBe(100);
    expect(settlement.payouts).toHaveLength(4);

    const first = settlement.payouts.find(p => p.seatIndex === 1)!;
    expect(first.rankLabel).toBe('1st');
    expect(first.payoutCoins).toBe(280); // 70% of 400

    const second = settlement.payouts.find(p => p.seatIndex === 0)!;
    expect(second.rankLabel).toBe('2nd');
    expect(second.payoutCoins).toBe(120); // 30% of 400

    const third = settlement.payouts.find(p => p.seatIndex === 3)!;
    expect(third.rankLabel).toBe('3rd');
    expect(third.payoutCoins).toBe(0);

    const bhaabi = settlement.payouts.find(p => p.seatIndex === 2)!;
    expect(bhaabi.rankLabel).toBe('Bhaabi');
    expect(bhaabi.payoutCoins).toBe(0);
  });
});
