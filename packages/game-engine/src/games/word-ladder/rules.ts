import { fail, ok, type Outcome } from '../../result';
import { differsByOneLetter, type WordGraph } from './graph';
import type { WordLadderCommand, WordLadderPuzzle, WordLadderState } from './types';

export function createInitialState(puzzle: WordLadderPuzzle): WordLadderState {
  return {
    seed: puzzle.seed,
    difficulty: puzzle.difficulty,
    wordLength: puzzle.wordLength,
    start: puzzle.start,
    target: puzzle.target,
    par: puzzle.par,
    path: [puzzle.start],
    undos: 0,
    status: 'playing',
  };
}

export function reduce(
  graph: WordGraph,
  state: WordLadderState,
  cmd: WordLadderCommand,
): Outcome<WordLadderState> {
  if (state.status === 'finished') return fail('finished', 'This ladder is already complete.');
  switch (cmd.type) {
    case 'step': {
      const word = cmd.word.trim().toLowerCase();
      const current = state.path[state.path.length - 1] as string;
      if (word.length !== state.wordLength) return fail('wrong-length', `Use ${state.wordLength}-letter words.`);
      if (!graph.has(word)) return fail('not-a-word', 'Not in the word list.');
      if (!differsByOneLetter(current, word)) return fail('not-one-letter', 'Change exactly one letter.');
      if (state.path.includes(word)) return fail('already-used', 'You already used that word.');
      return ok({
        ...state,
        path: [...state.path, word],
        status: word === state.target ? 'finished' : 'playing',
      });
    }
    case 'undo':
      if (state.path.length < 2) return fail('nothing-to-undo', 'Nothing to undo.');
      return ok({ ...state, path: state.path.slice(0, -1), undos: state.undos + 1 });
    case 'reset':
      if (state.path.length < 2) return fail('nothing-to-reset', 'Already at the start.');
      return ok({ ...state, path: [state.start], undos: state.undos + state.path.length - 1 });
  }
}
