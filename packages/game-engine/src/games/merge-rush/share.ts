import type { Difficulty } from './types';

export interface MergeRushShareParams {
  finalValue: number;
  moveCount: number;
  optimalMoves: number;
  timeMs: number;
  hintsUsed: number;
  difficulty: Difficulty;
  dateStr?: string;
  url?: string;
}

export function formatShareGrid(params: MergeRushShareParams): string {
  const { finalValue, moveCount, optimalMoves, timeMs, hintsUsed, difficulty, dateStr, url } = params;
  const seconds = Math.floor(timeMs / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const timeFormatted = `${m}:${s.toString().padStart(2, '0')}`;

  const diffEmoji = {
    easy: '🟢',
    medium: '🟡',
    hard: '🔴',
  }[difficulty];

  // Efficiency badge: star if optimal moves or fewer, tick otherwise
  const efficiencyBadge = moveCount <= optimalMoves ? '🌟 Pure Math' : '⚡ Solved';
  const hintIndicator = hintsUsed > 0 ? ` (💡 ${hintsUsed})` : ' (No Hints)';

  // Visual emoji matrix representation of the merge cascade
  const rows = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
  const gridVisual: string[] = [];
  for (let r = 0; r < rows; r++) {
    if (r === Math.floor(rows / 2)) {
      gridVisual.push('🟦'.repeat(r) + '👑' + '🟦'.repeat(rows - 1 - r));
    } else {
      gridVisual.push('🟨'.repeat(rows));
    }
  }

  const shareUrl = url ?? 'https://play.gamepad.win/puzzles/merge-rush';
  const headerDate = dateStr ? ` ${dateStr}` : '';

  return [
    `🎮 GAMEPAD.win: Merge Rush${headerDate}`,
    `${diffEmoji} ${difficulty.toUpperCase()} • ${efficiencyBadge}`,
    `🎯 Final Tile: ${finalValue} | 🔄 Moves: ${moveCount}/${optimalMoves}`,
    `⏱️ Time: ${timeFormatted}${hintIndicator}`,
    '',
    gridVisual.join('\n'),
    '',
    shareUrl,
  ].join('\n');
}
