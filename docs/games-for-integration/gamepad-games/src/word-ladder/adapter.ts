import type { GameAdapterShim, GameManifestDraft } from '../shared/shim';
import type { WordGraph } from './graph';
import { generatePuzzle } from './generator';
import { createInitialState, reduce } from './rules';
import { scoreState } from './scoring';
import type { WordLadderCommand, WordLadderConfig, WordLadderScore, WordLadderState } from './types';

export const WORD_LADDER_MANIFEST: GameManifestDraft = {
  id: 'word-ladder-duel', slug: 'word-ladder-duel', title: 'Word Ladder Duel',
  tagline: 'Change one letter at a time. Beat par.',
  description: 'Climb from one word to another, one letter per step. Same ladder for every challenger.',
  version: '1.0.0', category: 'puzzle', difficulties: ['easy', 'medium', 'hard'],
  supportsDaily: true, supportsChallenge: true, estimatedMinutes: 3,
};

/** Factory because the dictionary is supplied by the platform, not bundled with the game. */
export function createWordLadderAdapter(
  graph: WordGraph,
): GameAdapterShim<WordLadderConfig, WordLadderState, WordLadderCommand, WordLadderScore> {
  return {
    manifest: WORD_LADDER_MANIFEST,
    createInitialState: (config) => createInitialState(generatePuzzle(graph, config)),
    reduce: (state, cmd) => reduce(graph, state, cmd),
    isComplete: (state) => state.status === 'finished',
    computeScore: scoreState,
    validateCompletion(config, commands) {
      let state = createInitialState(generatePuzzle(graph, config));
      for (const [i, cmd] of commands.entries()) {
        const next = reduce(graph, state, cmd);
        if (!next.ok) return { valid: false, reason: `command ${i}: ${next.message}` };
        state = next.value;
      }
      if (state.status !== 'finished') return { valid: false, reason: 'ladder not complete' };
      return { valid: true, result: scoreState(state) };
    },
  };
}
