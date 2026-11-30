import type { Difficulty } from './types';

export interface ShareOptions {
  seed: number;
  level: Difficulty;
  timeSeconds: number;
  stars: 1 | 2 | 3;
  score: number;
  hintsUsed: number;
}

export function formatCircuitRunShareText(options: ShareOptions): string {
  const { seed, level, timeSeconds, stars, hintsUsed } = options;
  const mins = Math.floor(timeSeconds / 60);
  const secs = timeSeconds % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const starStr = '⭐'.repeat(stars);

  const lines = [
    `⚡ Circuit Run #${seed} (${level.toUpperCase()})`,
    `⏱️ ${timeStr} • ${starStr} • ${hintsUsed === 0 ? 'Zero Hints' : `${hintsUsed} Hint${hintsUsed > 1 ? 's' : ''}`}`,
    '🔌 Circuit Complete: 100% Grid Powered',
    '',
    'Play today at: https://play.gamepad.win/puzzles/circuit-run',
  ];

  return lines.join('\n');
}
