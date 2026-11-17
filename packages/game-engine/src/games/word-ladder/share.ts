import { distancesFrom, type WordGraph } from './graph';
import type { WordLadderScore, WordLadderState } from './types';

/**
 * Spoiler-free by default. Each square is one step: 🟩 closer to the target, 🟨 sideways, 🟥 further.
 * Set `revealWords` only for private duels.
 */
export function buildShareText(
  graph: WordGraph,
  state: WordLadderState,
  score: WordLadderScore,
  opts: { label: string; url?: string; revealWords?: boolean },
): string {
  const dist = distancesFrom(graph, state.target);
  const squares = state.path.slice(1).map((w, i) => {
    const before = dist.get(state.path[i] as string) ?? Infinity;
    const after = dist.get(w) ?? Infinity;
    return after < before ? '🟩' : after === before ? '🟨' : '🟥';
  }).join('');
  const verdict = !score.solved
    ? 'Unfinished'
    : score.extraSteps === 0
      ? `⛳ Par ${score.par}`
      : `Par ${score.par} · +${score.extraSteps}`;
  return [
    `🪜 Word Ladder Duel · ${opts.label}`,
    opts.revealWords
      ? `${state.start.toUpperCase()} → ${state.target.toUpperCase()}`
      : `${state.wordLength} letters · ${state.difficulty.toUpperCase()}`,
    `${verdict} · ${score.steps} steps`,
    squares || '—',
    opts.url ?? '',
  ].filter(Boolean).join('\n');
}
