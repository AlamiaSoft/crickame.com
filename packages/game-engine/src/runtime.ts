import type { GameAdapter, GameContext, GameValidationResult } from './contracts';

export type RuntimeSessionStatus = 'active' | 'completed' | 'abandoned';

export interface RuntimeSession<TState = unknown> {
  id: string;
  gameId: string;
  gameVersion: string;
  playerId: string;
  challengeDate: string;
  status: RuntimeSessionStatus;
  revision: number;
  completionReady: boolean;
  state: TState;
  startedAt: string;
  completedAt: string | null;
}

export interface CompletionEvaluation {
  valid: boolean;
  errors: string[];
  score: number | null;
}

export function createRuntimeSession<TConfig, TState, TCommand>(
  adapter: GameAdapter<TConfig, TState, TCommand>,
  config: TConfig,
  context: GameContext
): RuntimeSession<TState> {
  return {
    id: context.sessionId,
    gameId: adapter.manifest.id,
    gameVersion: adapter.manifest.version,
    playerId: context.playerId,
    challengeDate: context.challengeDate,
    status: 'active',
    revision: 0,
    completionReady: false,
    state: adapter.createInitialState(config, context),
    startedAt: context.now,
    completedAt: null
  };
}

export function dispatchRuntimeCommand<TConfig, TState, TCommand>(
  adapter: GameAdapter<TConfig, TState, TCommand>,
  session: RuntimeSession<TState>,
  command: TCommand,
  config: TConfig,
  context: GameContext
): RuntimeSession<TState> {
  if (session.status !== 'active') throw new Error('Cannot modify a non-active game session.');
  if (session.gameId !== adapter.manifest.id || session.gameVersion !== adapter.manifest.version) {
    throw new Error('Session game identity/version does not match adapter.');
  }
  const transition = adapter.applyCommand(session.state, command, config, context);
  if (!transition.accepted) throw new Error(transition.reason || 'Game command rejected.');
  if (adapter.validateProgress) {
    const validation = adapter.validateProgress(transition.state, config, context);
    if (!validation.valid) throw new Error(validation.errors.join(' '));
  }
  return {
    ...session,
    state: transition.state,
    revision: session.revision + 1,
    completionReady: transition.complete
  };
}

export function evaluateRuntimeCompletion<TConfig, TState, TCommand>(
  adapter: GameAdapter<TConfig, TState, TCommand>,
  session: RuntimeSession<TState>,
  config: TConfig,
  context: GameContext
): CompletionEvaluation {
  if (session.status !== 'active') return { valid: false, errors: ['Session is not active.'], score: null };
  if (!session.completionReady) return { valid: false, errors: ['Game has not reached a completion state.'], score: null };
  const validation: GameValidationResult = adapter.validateCompletion(session.state, config, context);
  if (!validation.valid) return { valid: false, errors: validation.errors, score: null };
  const score = adapter.calculateScore(session.state, config, context);
  if (!Number.isFinite(score) || score < 0) return { valid: false, errors: ['Adapter returned an invalid score.'], score: null };
  return { valid: true, errors: [], score: Math.floor(score) };
}

/** Finalizes only after the adapter independently validates its terminal state. */
export function finalizeRuntimeSession<TConfig, TState, TCommand>(
  adapter: GameAdapter<TConfig, TState, TCommand>,
  session: RuntimeSession<TState>,
  config: TConfig,
  context: GameContext
): RuntimeSession<TState> {
  const evaluation = evaluateRuntimeCompletion(adapter, session, config, context);
  if (!evaluation.valid) throw new Error(evaluation.errors.join(' '));
  return { ...session, status: 'completed', completedAt: context.now };
}
