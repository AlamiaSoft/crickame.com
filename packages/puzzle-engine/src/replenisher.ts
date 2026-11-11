import { BaseEntity, PuzzleTemplate } from './types';
import { validateDraftPuzzle } from './validator';
import { PuzzleRecord } from '@crickiq/shared';

export interface ReplenishmentConfig {
  targetDaysAhead: number; // e.g. 30
  minimumThresholdDays: number; // e.g. 14
}

export const DEFAULT_CONFIG: ReplenishmentConfig = {
  targetDaysAhead: 30,
  minimumThresholdDays: 14
};

/**
 * Calculates missing dates in the rolling scheduling window starting from today.
 */
export function getMissingDates(
  scheduledDates: string[],
  startDate: string,
  daysAhead: number = 30
): string[] {
  const missing: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);

  for (let i = 0; i < daysAhead; i++) {
    const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().split('T')[0]!;
    if (!scheduledDates.includes(dateStr)) {
      missing.push(dateStr);
    }
  }

  return missing;
}

/**
 * Deterministically generates new puzzles to fill missing schedule dates.
 */
export function generateReplenishmentBatch(
  entities: BaseEntity[],
  templates: PuzzleTemplate[],
  existingPuzzles: PuzzleRecord[],
  missingDates: string[]
): PuzzleRecord[] {
  const newPuzzles: PuzzleRecord[] = [];
  const usedEntityIds = new Set(existingPuzzles.map((p) => p.id));

  // Filter available entities not recently used
  const availableEntities = entities.filter((e) => !usedEntityIds.has(e.id));

  let entityIndex = 0;
  for (const targetDate of missingDates) {
    if (availableEntities.length === 0) {
      break; // Exhausted available unique entities
    }

    const entity = availableEntities[entityIndex % availableEntities.length]!;
    entityIndex++;

    // Find template matching category
    const matchingTemplate = templates.find((t) => t.category === entity.category);
    if (!matchingTemplate) continue;

    const draft = matchingTemplate.generate(entity);
    if (!draft) continue;

    const validation = validateDraftPuzzle(draft, entities);
    if (!validation.isValid) continue;

    const puzzle: PuzzleRecord = {
      id: `crickiq-${targetDate}`,
      schema_version: 1,
      category: draft.category,
      difficulty: draft.difficulty,
      scheduled_date: targetDate,
      question: draft.question,
      correct_answer: draft.correctAnswer,
      accepted_variants: draft.acceptedVariants,
      progressive_hints: draft.progressiveHints,
      explanation: draft.explanation,
      source_notes: draft.sourceNotes,
      status: 'published',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    newPuzzles.push(puzzle);
    usedEntityIds.add(entity.id);
  }

  return newPuzzles;
}
