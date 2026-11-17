import { NumberStepsConfig, NumberStepsState } from './types';

export interface DomainValidation {
  valid: boolean;
  errors: string[];
}

/** Validate state shape, bounds, invariants, and step trace consistency. */
export function validateGameState(
  state: NumberStepsState,
  config: NumberStepsConfig,
): DomainValidation {
  const errors: string[] = [];

  if (state.startNumber !== config.startNumber) {
    errors.push(`startNumber mismatch: expected ${config.startNumber}, got ${state.startNumber}`);
  }
  if (state.targetNumber !== config.targetNumber) {
    errors.push(`targetNumber mismatch: expected ${config.targetNumber}, got ${state.targetNumber}`);
  }
  if (state.maxMoves !== config.maxMoves) {
    errors.push(`maxMoves mismatch: expected ${config.maxMoves}, got ${state.maxMoves}`);
  }
  if (state.parMoves !== config.parMoves) {
    errors.push(`parMoves mismatch: expected ${config.parMoves}, got ${state.parMoves}`);
  }
  if (state.currentValue < 0 || state.currentValue > 999) {
    errors.push(`currentValue ${state.currentValue} is out of bounds [0, 999]`);
  }
  if (state.moves.length > config.maxMoves) {
    errors.push(`moves count ${state.moves.length} exceeds maxMoves limit ${config.maxMoves}`);
  }

  // Replay verification from startNumber
  let simulated = config.startNumber;
  for (let i = 0; i < state.moves.length; i++) {
    const m = state.moves[i];
    if (!m) continue;
    if (!config.stepValues.includes(m.value)) {
      errors.push(`move ${i + 1}: step value ${m.value} not allowed in puzzle`);
    }
    if (m.before !== simulated) {
      errors.push(`move ${i + 1}: expected before value ${simulated}, got ${m.before}`);
    }
    simulated = m.op === '+' ? simulated + m.value : simulated - m.value;
    if (simulated !== m.after) {
      errors.push(`move ${i + 1}: calculated result ${simulated} does not match trace ${m.after}`);
    }
  }

  if (simulated !== state.currentValue) {
    errors.push(`simulated final value ${simulated} does not match state currentValue ${state.currentValue}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/** Validate proposed terminal completion state */
export function validateGameCompletion(
  state: NumberStepsState,
  config: NumberStepsConfig,
): DomainValidation {
  const base = validateGameState(state, config);
  if (!base.valid) return base;

  const errors: string[] = [];

  if (state.status !== 'finished') {
    errors.push('Game state status must be "finished" for completion');
  }

  if (state.finishedBy === 'exact' && state.currentValue !== config.targetNumber) {
    errors.push(
      `finishedBy is 'exact' but currentValue ${state.currentValue} does not equal target ${config.targetNumber}`,
    );
  }

  if (state.finishedBy === 'moves-exhausted' && state.moves.length < config.maxMoves) {
    errors.push(
      `finishedBy is 'moves-exhausted' but moves used (${state.moves.length}) is below limit (${config.maxMoves})`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
