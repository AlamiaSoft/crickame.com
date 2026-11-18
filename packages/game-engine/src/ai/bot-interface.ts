/**
 * GamePad AI Bot Participant Interface (P10-07)
 * Defines server-side autonomous player execution, lifecycle, and decision contracts.
 */

import type {
  BotDifficulty,
  BotDecisionContext,
  BotDecision,
  IBotAdapter
} from '@crickiq/shared';

export interface BotParticipantConfig {
  botPlayerId: string;
  displayName: string;
  difficulty: BotDifficulty;
  avatarUrl?: string;
  minThinkingMs?: number;
  maxThinkingMs?: number;
}

export class BotParticipant<TState = unknown, TCommand = unknown> {
  readonly botPlayerId: string;
  readonly displayName: string;
  readonly difficulty: BotDifficulty;
  readonly avatarUrl: string;
  private readonly adapter: IBotAdapter<TState, TCommand>;
  private readonly minThinkingMs: number;
  private readonly maxThinkingMs: number;

  constructor(config: BotParticipantConfig, adapter: IBotAdapter<TState, TCommand>) {
    this.botPlayerId = config.botPlayerId;
    this.displayName = config.displayName;
    this.difficulty = config.difficulty;
    this.avatarUrl = config.avatarUrl ?? '/assets/avatars/bot-default.png';
    this.adapter = adapter;
    this.minThinkingMs = config.minThinkingMs ?? 600;
    this.maxThinkingMs = config.maxThinkingMs ?? 1500;
  }

  async computeTurn(options: {
    matchId: string;
    seatIndex: number;
    state: TState;
    timeRemainingMs?: number;
  }): Promise<BotDecision<TCommand>> {
    const context: BotDecisionContext<TState> = {
      matchId: options.matchId,
      seatIndex: options.seatIndex,
      botPlayerId: this.botPlayerId,
      botName: this.displayName,
      difficulty: this.difficulty,
      state: options.state,
      timeRemainingMs: options.timeRemainingMs
    };

    const decision = await this.adapter.decideMove(context);

    // Ensure realistic simulated thinking time
    const simulatedDelay = Math.floor(
      Math.random() * (this.maxThinkingMs - this.minThinkingMs) + this.minThinkingMs
    );

    return {
      command: decision.command,
      thinkingTimeMs: Math.max(decision.thinkingTimeMs || 0, simulatedDelay),
      rationale: decision.rationale
    };
  }
}
