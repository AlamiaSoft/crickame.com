/**
 * GamePad AI Bot Turn Scheduling & 10s Grace Timeout Fallback (P10-09)
 * Manages turn delays, countdown timers, and automated bot proxy substitution when humans timeout.
 */

import type { BotDecision } from '@crickiq/shared';
import { BotParticipant } from './bot-interface';

export interface TurnTimerOptions<TState, TCommand> {
  matchId: string;
  seatIndex: number;
  timeoutMs: number; // e.g. 10,000ms (10 seconds)
  state: TState;
  fallbackBot: BotParticipant<TState, TCommand>;
  onTimeoutAction: (decision: BotDecision<TCommand>, isFallback: boolean) => Promise<void> | void;
}

export class BotTurnScheduler<TState = unknown, TCommand = unknown> {
  private activeTimers = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * Schedules an autonomous bot move with realistic simulated thinking delay.
   */
  async scheduleBotTurn(options: {
    matchId: string;
    seatIndex: number;
    state: TState;
    bot: BotParticipant<TState, TCommand>;
    executeCommand: (decision: BotDecision<TCommand>) => Promise<void> | void;
  }): Promise<BotDecision<TCommand>> {
    const decision = await options.bot.computeTurn({
      matchId: options.matchId,
      seatIndex: options.seatIndex,
      state: options.state
    });

    const timerKey = `${options.matchId}_seat_${options.seatIndex}`;
    this.clearTimer(timerKey);

    return new Promise((resolve) => {
      const timer = setTimeout(async () => {
        await options.executeCommand(decision);
        this.activeTimers.delete(timerKey);
        resolve(decision);
      }, decision.thinkingTimeMs);

      this.activeTimers.set(timerKey, timer);
    });
  }

  /**
   * Starts a 10s grace period timer for human player turns.
   * If the player fails to act within timeoutMs, the fallback bot automatically computes and submits a legal move.
   */
  startGracePeriodTimer(options: TurnTimerOptions<TState, TCommand>): void {
    const timerKey = `${options.matchId}_seat_${options.seatIndex}`;
    this.clearTimer(timerKey);

    const timer = setTimeout(async () => {
      this.activeTimers.delete(timerKey);

      // Compute fallback legal move via bot
      const decision = await options.fallbackBot.computeTurn({
        matchId: options.matchId,
        seatIndex: options.seatIndex,
        state: options.state
      });

      await options.onTimeoutAction(decision, true);
    }, options.timeoutMs);

    this.activeTimers.set(timerKey, timer);
  }

  clearTimer(key: string): void {
    const existing = this.activeTimers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.activeTimers.delete(key);
    }
  }

  clearAllTimers(): void {
    for (const timer of this.activeTimers.values()) {
      clearTimeout(timer);
    }
    this.activeTimers.clear();
  }
}
