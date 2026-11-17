import {
  MoveStep,
  NumberStepsCommand,
  NumberStepsConfig,
  NumberStepsState,
} from './types';

export function createInitialState(config: NumberStepsConfig): NumberStepsState {
  const bestDistance = Math.abs(config.startNumber - config.targetNumber);
  return {
    startNumber: config.startNumber,
    targetNumber: config.targetNumber,
    currentValue: config.startNumber,
    stepValues: [...config.stepValues],
    maxMoves: config.maxMoves,
    parMoves: config.parMoves,
    moves: [],
    bestDistance,
    bestValue: config.startNumber,
    status: 'playing',
  };
}

export function applyGameCommand(
  state: NumberStepsState,
  command: NumberStepsCommand,
  config: NumberStepsConfig,
): { accepted: boolean; state: NumberStepsState; complete: boolean; reason?: string } {
  if (state.status === 'finished') {
    return {
      accepted: false,
      state,
      complete: true,
      reason: 'Game is already finished',
    };
  }

  switch (command.type) {
    case 'reset': {
      const resetState = createInitialState(config);
      return {
        accepted: true,
        state: resetState,
        complete: false,
      };
    }

    case 'undo': {
      if (state.moves.length === 0) {
        return {
          accepted: false,
          state,
          complete: false,
          reason: 'Nothing to undo',
        };
      }
      const newMoves = state.moves.slice(0, -1);
      const lastMove = newMoves[newMoves.length - 1];
      const currentValue = lastMove ? lastMove.after : state.startNumber;

      // Recalculate best distance across remaining history
      let bestValue = state.startNumber;
      let bestDistance = Math.abs(state.startNumber - state.targetNumber);
      for (const m of newMoves) {
        const d = Math.abs(m.after - state.targetNumber);
        if (d < bestDistance) {
          bestDistance = d;
          bestValue = m.after;
        }
      }

      return {
        accepted: true,
        state: {
          ...state,
          currentValue,
          moves: newMoves,
          bestValue,
          bestDistance,
          status: 'playing',
        },
        complete: false,
      };
    }

    case 'submit': {
      return {
        accepted: true,
        state: {
          ...state,
          status: 'finished',
          finishedBy: 'submit',
        },
        complete: true,
      };
    }

    case 'step': {
      const { op, value } = command;
      if (op !== '+' && op !== '-') {
        return {
          accepted: false,
          state,
          complete: false,
          reason: `Invalid operator: ${op}`,
        };
      }

      if (!config.stepValues.includes(value)) {
        return {
          accepted: false,
          state,
          complete: false,
          reason: `Step value ${value} is not in allowed steps [${config.stepValues.join(', ')}]`,
        };
      }

      if (state.moves.length >= config.maxMoves) {
        return {
          accepted: false,
          state,
          complete: true,
          reason: 'Maximum moves limit reached',
        };
      }

      const nextVal = op === '+' ? state.currentValue + value : state.currentValue - value;

      if (nextVal < 0) {
        return {
          accepted: false,
          state,
          complete: false,
          reason: `Value cannot be negative (${state.currentValue} - ${value} = ${nextVal})`,
        };
      }

      if (nextVal > 999) {
        return {
          accepted: false,
          state,
          complete: false,
          reason: `Value cannot exceed 999 (${state.currentValue} + ${value} = ${nextVal})`,
        };
      }

      const moveStep: MoveStep = {
        id: state.moves.length + 1,
        op,
        value,
        before: state.currentValue,
        after: nextVal,
      };

      const newMoves = [...state.moves, moveStep];
      const dist = Math.abs(nextVal - state.targetNumber);
      const isImproved = dist < state.bestDistance;
      const isExact = nextVal === state.targetNumber;
      const isExhausted = newMoves.length >= config.maxMoves;

      const complete = isExact || isExhausted;
      const finishedBy = isExact ? 'exact' : isExhausted ? 'moves-exhausted' : undefined;

      const nextState: NumberStepsState = {
        ...state,
        currentValue: nextVal,
        moves: newMoves,
        bestDistance: isImproved ? dist : state.bestDistance,
        bestValue: isImproved ? nextVal : state.bestValue,
        status: complete ? 'finished' : 'playing',
        ...(finishedBy ? { finishedBy } : {}),
      };

      return {
        accepted: true,
        state: nextState,
        complete,
      };
    }

    default:
      return {
        accepted: false,
        state,
        complete: false,
        reason: 'Unknown command',
      };
  }
}
