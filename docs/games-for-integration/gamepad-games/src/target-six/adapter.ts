import type { GameAdapterShim, GameManifestDraft } from '../shared/shim';
import { generatePuzzle } from './generator';
import { createInitialState, reduce } from './rules';
import { scoreState } from './scoring';
import type { TargetSixCommand, TargetSixConfig, TargetSixScore, TargetSixState } from './types';

export const TARGET_SIX_MANIFEST: GameManifestDraft = {
  id: 'target-six', slug: 'target-six', title: 'Target Six',
  tagline: 'Six numbers. One target. Hit it exactly.',
  description: 'Combine six numbers with + − × ÷ to reach the target. Same puzzle for everyone each day.',
  version: '1.0.0', category: 'puzzle', difficulties: ['easy', 'medium', 'hard'],
  supportsDaily: true, supportsChallenge: true, estimatedMinutes: 4,
};

export const targetSixAdapter: GameAdapterShim<TargetSixConfig, TargetSixState, TargetSixCommand, TargetSixScore> = {
  manifest: TARGET_SIX_MANIFEST,
  createInitialState: (config) => createInitialState(generatePuzzle(config)),
  reduce,
  isComplete: (state) => state.status === 'finished',
  computeScore: scoreState,
  validateCompletion(config, commands) {
    let state = createInitialState(generatePuzzle(config));
    for (const [i, cmd] of commands.entries()) {
      const next = reduce(state, cmd);
      if (!next.ok) return { valid: false, reason: `command ${i}: ${next.message}` };
      state = next.value;
    }
    if (state.status !== 'finished') return { valid: false, reason: 'puzzle not finished' };
    return { valid: true, result: scoreState(state) };
  },
};
