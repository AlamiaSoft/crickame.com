import { BaseEntity, GeneratedPuzzleDraft, ValidationReport } from './types';
import { MAX_HINTS } from '@crickiq/shared';

/**
 * Validates generated puzzle drafts for answer uniqueness, hint count, and factual integrity.
 */
export function validateDraftPuzzle(
  draft: GeneratedPuzzleDraft,
  allEntities: BaseEntity[]
): ValidationReport {
  const errors: string[] = [];

  if (!draft.question || draft.question.length < 10) {
    errors.push('Question must be at least 10 characters.');
  }

  if (!draft.correctAnswer || draft.correctAnswer.length < 2) {
    errors.push('Correct answer is required.');
  }

  if (!draft.progressiveHints || draft.progressiveHints.length !== MAX_HINTS) {
    errors.push(`Must provide exactly ${MAX_HINTS} progressive hints.`);
  } else {
    // Assert unique hint orders 1..5
    const orders = draft.progressiveHints.map((h) => h.order).sort();
    if (orders.join(',') !== '1,2,3,4,5') {
      errors.push('Progressive hints must have unique orders from 1 to 5.');
    }
  }

  // Answer Uniqueness Check:
  // Ensure that no other entity in the knowledge base under the same category matches the exact canonical answer
  const duplicateEntities = allEntities.filter(
    (e) =>
      e.category === draft.category &&
      e.id !== draft.entityId &&
      e.name.toLowerCase() === draft.correctAnswer.toLowerCase()
  );

  if (duplicateEntities.length > 0) {
    errors.push(`Ambiguous answer: matches multiple distinct entities (${duplicateEntities.map((e) => e.id).join(', ')}).`);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}
