import { MAX_ATTEMPTS } from '@crickiq/shared';

export interface ShareGridInput {
  puzzleIdOrNumber: string | number;
  attempts: Array<{ isCorrect: boolean }>;
  streakDays: number;
  challengeCode?: string;
  domain?: string;
}

/**
 * Generates Wordle-style spoiler-free emoji share matrix for WhatsApp and social media.
 * Green box (🟩): Correct guess
 * Red box (🟥): Missed guess
 * White box (⬜): Unused attempts
 */
export function generateShareGrid(input: ShareGridInput): string {
  const {
    puzzleIdOrNumber,
    attempts,
    streakDays,
    challengeCode,
    domain = 'play.gamepad.win'
  } = input;

  const totalUsed = attempts.length;
  const isWon = attempts.some((a) => a.isCorrect);
  const scoreDisplay = isWon ? `${totalUsed}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;

  const row = attempts
    .map((a) => (a.isCorrect ? '🟩' : '🟥'))
    .join('');

  const lines = [
    `CrickIQ #${puzzleIdOrNumber} 🏏 ${scoreDisplay}`,
    row,
    `🔥 Streak: ${streakDays} day${streakDays === 1 ? '' : 's'}`
  ];

  if (challengeCode) {
    lines.push(`Play challenge: https://${domain}/challenge/${challengeCode}`);
  } else {
    lines.push(`Play daily: https://${domain}`);
  }

  return lines.join('\n');
}
