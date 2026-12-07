import type { NumberStepsScore, NumberStepsState } from './types';

const OP_EMOJI: Record<string, string> = { '+': '⬆️', '-': '⬇️' };

/**
 * Spoiler-free: displays move counts, par comparison, star rating, and step direction emojis,
 * without revealing the actual numbers or exact solution.
 */
export function buildNumberStepsShareText(
  state: NumberStepsState,
  score: NumberStepsScore,
  opts: { label: string; url?: string },
): string {
  const starsStr = '★'.repeat(score.stars) + '☆'.repeat(3 - score.stars);
  const stepsVisual = state.moves.map((m) => OP_EMOJI[m.op] || '🟩').join('') || '—';
  const verdict = score.reachedExact
    ? `🎯 Exact in ${score.movesUsed} steps (par ${score.parMoves})${score.movesUsed <= score.parMoves ? ' ⛳' : ''}`
    : `📏 Closest: ${score.distance} away`;

  return [
    `🔢 Number Steps · ${opts.label}`,
    `${starsStr} · ${score.rawScore} PTS`,
    verdict,
    stepsVisual,
    opts.url ?? 'https://play.gamepad.win/kids/number-steps',
  ].filter(Boolean).join('\n');
}
