import puzzlesData from '../puzzles/puzzles.json';
import { PuzzleRecord } from '@crickiq/shared';
import { PuzzleRecordSchema } from '@crickiq/puzzle-schema';

export const SEED_PUZZLES: PuzzleRecord[] = puzzlesData as unknown as PuzzleRecord[];
export * from './cricketers';

/**
 * Validates the entire seed dataset against the canonical Zod schema.
 */
export function validateAllSeedPuzzles(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const puzzle of SEED_PUZZLES) {
    const result = PuzzleRecordSchema.safeParse(puzzle);
    if (!result.success) {
      errors.push(`Puzzle ${puzzle.id}: ${result.error.message}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Retrieves a puzzle by scheduled UTC date (YYYY-MM-DD).
 */
export function getPuzzleByDate(dateString: string): PuzzleRecord | undefined {
  return SEED_PUZZLES.find((p) => p.scheduled_date === dateString);
}
