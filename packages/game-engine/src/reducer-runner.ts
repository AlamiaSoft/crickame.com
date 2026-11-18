/**
 * GamePad Deterministic Reducer Runner (P5-07, P5-08)
 * Validates commands, applies pure reducers, sequences events monotonically, and updates state envelopes.
 */

import type {
  IGameReducer,
  CommandEnvelope,
  EventEnvelope,
  ValidationResult,
  TerminalResult,
} from '@crickiq/shared';
import { EngineEventEmitter } from './event-emitter';

export interface ReducerExecutionResult<TState> {
  success: boolean;
  newState: TState;
  emittedEvents: EventEnvelope[];
  validationError?: ValidationResult;
  terminalResult?: TerminalResult;
}

export class ReducerRunner<TState, TCommand, TEvent extends { type: string }> {
  private currentState: TState;
  private sequenceCounter = 0;
  private readonly eventEmitter: EngineEventEmitter;

  constructor(
    public readonly gameId: string,
    public readonly matchId: string,
    public readonly roomId: string,
    private readonly reducer: IGameReducer<TState, TCommand, TEvent>,
    initialState: TState,
    eventEmitter?: EngineEventEmitter
  ) {
    this.currentState = initialState;
    this.eventEmitter = eventEmitter || new EngineEventEmitter();
  }

  getState(): TState {
    return this.currentState;
  }

  getSequence(): number {
    return this.sequenceCounter;
  }

  execute(commandEnvelope: CommandEnvelope<TCommand>): ReducerExecutionResult<TState> {
    // 1. Validate command against current state
    const validation = this.reducer.validateCommand(
      this.currentState,
      commandEnvelope.payload,
      commandEnvelope.actorSeatIndex
    );

    if (!validation.isValid) {
      return {
        success: false,
        newState: this.currentState,
        emittedEvents: [],
        validationError: validation,
      };
    }

    // 2. Reduce command to produce new state and raw domain events
    const reduction = this.reducer.reduce(
      this.currentState,
      commandEnvelope.payload,
      commandEnvelope.actorSeatIndex
    );

    this.currentState = reduction.newState;

    // 3. Package events into monotonic sequence envelopes
    const sequencedEvents: EventEnvelope[] = reduction.emittedEvents.map((rawEvent) => {
      this.sequenceCounter++;
      const envelope: EventEnvelope = {
        id: `evt_${Date.now()}_${this.sequenceCounter}`,
        sequence: this.sequenceCounter,
        matchId: this.matchId,
        roomId: this.roomId,
        type: rawEvent.type,
        payload: rawEvent,
        causedByCommandId: commandEnvelope.id,
        actorSeatIndex: commandEnvelope.actorSeatIndex,
        serverTimestamp: Date.now(),
      };

      // Dispatch to event emitter
      this.eventEmitter.emit(envelope);
      return envelope;
    });

    return {
      success: true,
      newState: this.currentState,
      emittedEvents: sequencedEvents,
      terminalResult: reduction.terminalResult,
    };
  }
}
