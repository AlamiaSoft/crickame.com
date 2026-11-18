/**
 * GamePad Category-Neutral Seating and Participant Manager (P5-10)
 * Manages seats (0 to maxSeats - 1), human connections, 10s grace timers, and AI bot proxy assignments.
 */

import type { ParticipantDescriptor } from '@crickiq/shared';

export type SeatStatus = 'empty' | 'reserved' | 'occupied' | 'bot_proxy';

export interface ManagedSeat {
  index: number;
  status: SeatStatus;
  participant?: ParticipantDescriptor;
  graceTimerExpiresAt?: number;
}

export class SeatManager {
  private readonly seats: ManagedSeat[];

  constructor(public readonly maxSeats: number) {
    if (maxSeats < 1) {
      throw new Error('maxSeats must be at least 1.');
    }
    this.seats = Array.from({ length: maxSeats }, (_, i) => ({
      index: i,
      status: 'empty',
    }));
  }

  getSeats(): ManagedSeat[] {
    return this.seats.map((s) => ({ ...s }));
  }

  getOccupiedCount(): number {
    return this.seats.filter((s) => s.status === 'occupied' || s.status === 'bot_proxy').length;
  }

  assignSeat(seatIndex: number, participant: ParticipantDescriptor): void {
    if (seatIndex < 0 || seatIndex >= this.maxSeats) {
      throw new Error(`Invalid seat index ${seatIndex}. Valid range: 0 to ${this.maxSeats - 1}.`);
    }

    const seat = this.seats[seatIndex];
    if (!seat) {
      throw new Error(`Seat ${seatIndex} not found.`);
    }

    if (seat.status === 'occupied' && seat.participant?.playerId !== participant.playerId) {
      throw new Error(`Seat ${seatIndex} is already occupied by ${seat.participant?.displayName}.`);
    }

    seat.status = participant.isBot ? 'bot_proxy' : 'occupied';
    seat.participant = participant;
    seat.graceTimerExpiresAt = undefined;
  }

  handleDisconnect(seatIndex: number, gracePeriodSeconds = 10): void {
    const seat = this.seats[seatIndex];
    if (!seat || seat.status !== 'occupied') return;

    seat.graceTimerExpiresAt = Date.now() + gracePeriodSeconds * 1000;
  }

  evaluateGraceTimers(now = Date.now()): number[] {
    const expiredSeats: number[] = [];

    for (const seat of this.seats) {
      if (
        seat.status === 'occupied' &&
        seat.graceTimerExpiresAt &&
        now >= seat.graceTimerExpiresAt
      ) {
        seat.status = 'bot_proxy';
        if (seat.participant) {
          seat.participant.isBot = true;
          seat.participant.displayName = `${seat.participant.displayName} (AI Bot)`;
        }
        seat.graceTimerExpiresAt = undefined;
        expiredSeats.push(seat.index);
      }
    }

    return expiredSeats;
  }

  reconnectHuman(seatIndex: number, playerId: string): boolean {
    const seat = this.seats[seatIndex];
    if (!seat || seat.participant?.playerId !== playerId) {
      return false;
    }

    seat.status = 'occupied';
    seat.participant.isBot = false;
    seat.participant.displayName = seat.participant.displayName.replace(' (AI Bot)', '');
    seat.graceTimerExpiresAt = undefined;
    return true;
  }
}
