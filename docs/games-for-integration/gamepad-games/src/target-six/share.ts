import type { Operator, TargetSixScore, TargetSixState } from './types';

const OP_EMOJI: Record<Operator, string> = { '+': '➕', '-': '➖', '*': '✖️', '/': '➗' };

/** Spoiler-free: shows the shape of the solution, never the numbers. `label` e.g. "Daily 2026-11-17". */
export function buildShareText(
  state: TargetSixState, score: TargetSixScore, opts: { label: string; url?: string },
): string {
  const ops = state.steps.map((s) => OP_EMOJI[s.op]).join('') || '—';
  const verdict = score.exact
    ? `✅ Exact in ${score.chainSteps} (par ${score.parSteps})${score.chainSteps <= score.parSteps ? ' ⛳' : ''}`
    : `📏 Off by ${score.distance}`;
  return [`🎯 Target Six · ${opts.label}`, `${state.difficulty.toUpperCase()} · ${verdict}`, ops, opts.url ?? '']
    .filter(Boolean).join('\n');
}
