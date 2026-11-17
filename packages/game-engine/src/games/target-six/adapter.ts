import type { GameAdapter, GameContext, GameManifest, GameTransition, GameValidationResult } from '../../contracts';
import { dailySeed } from '../../prng';
import { generatePuzzle } from './generator';
import { createInitialState, reduce } from './rules';
import { scoreState } from './scoring';
import type { Difficulty, TargetSixCommand, TargetSixConfig, TargetSixPuzzle, TargetSixScore, TargetSixState } from './types';

export const TARGET_SIX_MANIFEST: GameManifest = {
  id: 'target-six',
  slug: 'target-six',
  name: 'Target Six',
  description: 'Combine six numbers with + − × ÷ to reach the target. Same puzzle for everyone each day.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'logic',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 4,
};

const DAILY_TARGET_SIX_CACHE = new Map<string, TargetSixPuzzle>();

export function createDailyTargetSix(date: string): TargetSixPuzzle {
  const cached = DAILY_TARGET_SIX_CACHE.get(date);
  if (cached) return cached;

  // Derive difficulty deterministically from date: cycle easy, medium, hard
  const dayNum = parseInt(date.replace(/-/g, ''), 10) || 0;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const difficulty = difficulties[dayNum % 3] || 'medium';
  const seed = dailySeed('target-six', date);

  const basePuzzle = generatePuzzle({ seed, difficulty });
  const puzzle: TargetSixPuzzle = {
    ...basePuzzle,
    id: `target-six-${date}`,
    date,
  };
  DAILY_TARGET_SIX_CACHE.set(date, puzzle);
  if (DAILY_TARGET_SIX_CACHE.size > 31) {
    DAILY_TARGET_SIX_CACHE.delete(DAILY_TARGET_SIX_CACHE.keys().next().value!);
  }
  return puzzle;
}

export interface TargetSixAdapterType extends GameAdapter<TargetSixConfig, TargetSixState, TargetSixCommand> {
  reduce: typeof reduce;
  isComplete: (state: TargetSixState) => boolean;
  computeScore: (state: TargetSixState) => TargetSixScore;
  validateCompletion: {
    (state: TargetSixState, config?: TargetSixConfig, context?: GameContext): GameValidationResult;
    (config: TargetSixConfig, commands: TargetSixCommand[]): GameValidationResult & { reason?: string; result?: TargetSixScore };
  };
}

export const TargetSixAdapter: TargetSixAdapterType = {
  manifest: TARGET_SIX_MANIFEST,
  createInitialState: (config: TargetSixConfig | TargetSixPuzzle, _context?: GameContext): TargetSixState => {
    const puzzle = ('numbers' in config && 'target' in config) ? config : generatePuzzle(config);
    return createInitialState(puzzle);
  },
  applyCommand: (state: TargetSixState, command: TargetSixCommand, _config: TargetSixConfig, _context?: GameContext): GameTransition<TargetSixState> => {
    const outcome = reduce(state, command);
    if (!outcome.ok) {
      return {
        accepted: false,
        state,
        complete: state.status === 'finished',
        reason: outcome.message,
      };
    }
    return {
      accepted: true,
      state: outcome.value,
      complete: outcome.value.status === 'finished',
    };
  },
  validateProgress: (_state: TargetSixState, _config: TargetSixConfig, _context?: GameContext): GameValidationResult => {
    return { valid: true, errors: [] };
  },
  validateCompletion: ((
    stateOrConfig: TargetSixState | TargetSixConfig,
    configOrCommands?: TargetSixConfig | TargetSixCommand[],
    _context?: GameContext
  ): any => {
    if (Array.isArray(configOrCommands)) {
      const config = stateOrConfig as TargetSixConfig;
      const commands = configOrCommands;
      let state = createInitialState(generatePuzzle(config));
      for (const [i, cmd] of commands.entries()) {
        const next = reduce(state, cmd);
        if (!next.ok) {
          return { valid: false, errors: [`command ${i}: ${next.message}`], reason: `command ${i}: ${next.message}` };
        }
        state = next.value;
      }
      if (state.status !== 'finished') {
        return { valid: false, errors: ['puzzle not finished'], reason: 'puzzle not finished' };
      }
      const result = scoreState(state);
      return { valid: true, errors: [], result };
    }

    const state = stateOrConfig as TargetSixState;
    if (state.status !== 'finished') {
      return { valid: false, errors: ['Target Six puzzle has not reached finished status.'] };
    }
    return { valid: true, errors: [] };
  }) as TargetSixAdapterType['validateCompletion'],
  calculateScore: (state: TargetSixState, _config: TargetSixConfig, _context?: GameContext): number => {
    return scoreState(state).score;
  },
  reduce,
  isComplete: (state: TargetSixState) => state.status === 'finished',
  computeScore: scoreState,
};

export const targetSixAdapter = TargetSixAdapter;
