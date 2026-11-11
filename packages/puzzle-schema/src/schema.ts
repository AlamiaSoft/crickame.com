import { z } from 'zod';
import { PUZZLE_CATEGORIES, MAX_HINTS } from '@crickiq/shared';

export const ProgressiveHintSchema = z.object({
  order: z.number().int().min(1).max(MAX_HINTS),
  text: z.string().min(5, 'Hint text must be at least 5 characters long')
});

export const PuzzleRecordSchema = z.object({
  id: z.string().min(3),
  schema_version: z.number().int().default(1),
  category: z.enum(PUZZLE_CATEGORIES),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  question: z.string().min(10, 'Question must be at least 10 characters long'),
  correct_answer: z.string().min(2, 'Correct answer must be provided'),
  accepted_variants: z.array(z.string().min(1)).min(1, 'Must provide at least one accepted variant'),
  progressive_hints: z
    .array(ProgressiveHintSchema)
    .min(1)
    .max(MAX_HINTS)
    .refine(
      (hints) => {
        const orders = hints.map((h) => h.order);
        const unique = new Set(orders);
        return unique.size === orders.length;
      },
      { message: 'Hint orders must be unique' }
    ),
  explanation: z.string().min(10, 'Explanation must be at least 10 characters'),
  source_notes: z.string().min(3, 'Source/citation notes must be provided'),
  status: z.enum(['draft', 'scheduled', 'published']).default('published'),
  created_at: z.string().optional(),
  updated_at: z.string().optional()
});

export const AttemptRequestSchema = z.object({
  guess: z.string().trim().min(1, 'Guess cannot be empty').max(100),
  timeTakenSeconds: z.number().int().min(0).max(3600).default(0)
});

export type ValidatedPuzzleRecord = z.infer<typeof PuzzleRecordSchema>;
export type ValidatedProgressiveHint = z.infer<typeof ProgressiveHintSchema>;
export type ValidatedAttemptRequest = z.infer<typeof AttemptRequestSchema>;
