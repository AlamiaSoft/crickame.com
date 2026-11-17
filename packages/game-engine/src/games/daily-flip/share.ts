import { DailyFlipPuzzle, DailyFlipScore, DailyFlipState } from './types';

export interface BuildShareOptions {
  puzzle: DailyFlipPuzzle;
  state: DailyFlipState;
  score: DailyFlipScore;
  appUrl?: string;
}

export function buildDailyFlipShareText(options: BuildShareOptions): string {
  const { puzzle, state, score, appUrl = 'https://gamespad-win.amr-shah.workers.dev/daily-flip' } = options;

  const squares = puzzle.cards.map((card) => {
    const flips = state.flipsPerCard[card.index] || 0;
    if (flips <= 2) return '🟩';
    if (flips <= 4) return '🟨';
    return '🟥';
  });

  const lines: string[] = [];
  for (let r = 0; r < puzzle.rows; r++) {
    const start = r * puzzle.cols;
    lines.push(squares.slice(start, start + puzzle.cols).join(''));
  }

  const gridText = lines.join('\n');
  const header = `Daily Flip ${puzzle.size} · ${puzzle.date}`;
  const metrics = `⏱ ${score.durationSeconds}s · 🔁 ${score.moves} moves · ⭐ ${score.rawScore} pts`;

  return `${header}\n${metrics}\n\n${gridText}\n\nPlay at: ${appUrl}`;
}
