import type { GameAdapter, GameContext, GameManifest, GameTransition, GameValidationResult } from '../../contracts';
import { dailySeed } from '../../prng';
import { generatePuzzle } from './generator';
import { buildWordGraph, type WordGraph } from './graph';
import { createInitialState, reduce } from './rules';
import { scoreState } from './scoring';
import type { Difficulty, WordLadderCommand, WordLadderConfig, WordLadderPuzzle, WordLadderScore, WordLadderState } from './types';
import { ALL_WORDS } from './words';

export const WORD_LADDER_MANIFEST: GameManifest = {
  id: 'word-ladder-duel',
  slug: 'word-ladder-duel',
  name: 'Word Ladder Duel',
  description: 'Climb from one word to another, one letter per step. Same ladder for every challenger.',
  version: '1.0.0',
  contractVersion: 1,
  status: 'active',
  mode: 'daily',
  audience: 'general',
  category: 'word',
  difficulty: ['easy', 'medium', 'hard'],
  estimatedMinutes: 3,
};

export const defaultWordGraph: WordGraph = buildWordGraph(ALL_WORDS);

const DAILY_WORD_LADDER_CACHE = new Map<string, WordLadderPuzzle>();

export function createDailyWordLadder(date: string, graph: WordGraph = defaultWordGraph): WordLadderPuzzle {
  const cached = DAILY_WORD_LADDER_CACHE.get(date);
  if (cached) return cached;

  const dayNum = parseInt(date.replace(/-/g, ''), 10) || 0;
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];
  const lengths: (3 | 4 | 5)[] = [4, 3, 4, 5]; // 4-letter words are classic, with 3 and 5 interleaved
  const difficulty = difficulties[dayNum % 3] || 'medium';
  const wordLength = lengths[dayNum % 4] || 4;
  const seed = dailySeed('word-ladder-duel', date);

  const basePuzzle = generatePuzzle(graph, { seed, difficulty, wordLength });
  const puzzle: WordLadderPuzzle = {
    ...basePuzzle,
    id: `word-ladder-${date}`,
    date,
  };

  DAILY_WORD_LADDER_CACHE.set(date, puzzle);
  if (DAILY_WORD_LADDER_CACHE.size > 31) {
    DAILY_WORD_LADDER_CACHE.delete(DAILY_WORD_LADDER_CACHE.keys().next().value!);
  }
  return puzzle;
}

export interface WordLadderAdapterType extends GameAdapter<WordLadderConfig, WordLadderState, WordLadderCommand> {
  reduce: (state: WordLadderState, cmd: WordLadderCommand) => ReturnType<typeof reduce>;
  isComplete: (state: WordLadderState) => boolean;
  computeScore: (state: WordLadderState) => WordLadderScore;
  validateCompletion: {
    (state: WordLadderState, config?: WordLadderConfig, context?: GameContext): GameValidationResult;
    (config: WordLadderConfig, commands: WordLadderCommand[]): GameValidationResult & { reason?: string; result?: WordLadderScore };
  };
}

export function createWordLadderAdapter(graph: WordGraph = defaultWordGraph): WordLadderAdapterType {
  return {
    manifest: WORD_LADDER_MANIFEST,
    createInitialState: (config: WordLadderConfig, _context?: GameContext): WordLadderState => {
      return createInitialState(generatePuzzle(graph, config));
    },
    applyCommand: (state: WordLadderState, command: WordLadderCommand, _config: WordLadderConfig, _context?: GameContext): GameTransition<WordLadderState> => {
      const outcome = reduce(graph, state, command);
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
    validateProgress: (_state: WordLadderState, _config: WordLadderConfig, _context?: GameContext): GameValidationResult => {
      return { valid: true, errors: [] };
    },
    validateCompletion: ((
      stateOrConfig: WordLadderState | WordLadderConfig,
      configOrCommands?: WordLadderConfig | WordLadderCommand[],
      _context?: GameContext,
    ): any => {
      if (Array.isArray(configOrCommands)) {
        const config = stateOrConfig as WordLadderConfig;
        const commands = configOrCommands;
        let state = createInitialState(generatePuzzle(graph, config));
        for (const [i, cmd] of commands.entries()) {
          const next = reduce(graph, state, cmd);
          if (!next.ok) {
            return { valid: false, errors: [`command ${i}: ${next.message}`], reason: `command ${i}: ${next.message}` };
          }
          state = next.value;
        }
        if (state.status !== 'finished') {
          return { valid: false, errors: ['ladder not complete'], reason: 'ladder not complete' };
        }
        const result = scoreState(state);
        return { valid: true, errors: [], result };
      }

      const state = stateOrConfig as WordLadderState;
      if (state.status !== 'finished') {
        return { valid: false, errors: ['Word Ladder puzzle has not reached finished status.'] };
      }
      return { valid: true, errors: [] };
    }) as WordLadderAdapterType['validateCompletion'],
    calculateScore: (state: WordLadderState, _config: WordLadderConfig, _context?: GameContext): number => {
      return scoreState(state).score;
    },
    reduce: (state: WordLadderState, cmd: WordLadderCommand) => reduce(graph, state, cmd),
    isComplete: (state: WordLadderState) => state.status === 'finished',
    computeScore: scoreState,
  };
}

export const WordLadderAdapter: WordLadderAdapterType = createWordLadderAdapter(defaultWordGraph);
export const wordLadderAdapter = WordLadderAdapter;
