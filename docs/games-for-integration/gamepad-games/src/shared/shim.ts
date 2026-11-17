/**
 * INTEGRATION SHIM — the ONLY file to reconcile with the real platform.
 * These types mirror the shape described in the GAMEPAD brief. Replace them with
 * imports from packages/game-engine/src/contracts.ts and adapt the two adapter.ts files.
 */
import type { Outcome } from './result';

export interface GameManifestDraft {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  version: string;
  category: 'puzzle';
  difficulties: readonly string[];
  supportsDaily: boolean;
  supportsChallenge: boolean;
  estimatedMinutes: number;
}

export type CompletionValidation<R> = { valid: true; result: R } | { valid: false; reason: string };

export interface GameAdapterShim<Config, State, Command, Result> {
  readonly manifest: GameManifestDraft;
  createInitialState(config: Config): State;
  reduce(state: State, command: Command): Outcome<State>;
  isComplete(state: State): boolean;
  computeScore(state: State): Result;
  /** Server-side safe: replays the command log from the seed. */
  validateCompletion(config: Config, commands: readonly Command[]): CompletionValidation<Result>;
}
