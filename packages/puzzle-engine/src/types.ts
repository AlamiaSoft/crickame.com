import { PuzzleCategory, Difficulty, ProgressiveHint } from '@crickiq/shared';

export interface BaseEntity {
  id: string;
  name: string;
  aliases: string[];
  category: PuzzleCategory;
  difficulty: Difficulty;
  attributes: Record<string, any>;
}

export interface GeneratedPuzzleDraft {
  entityId: string;
  category: PuzzleCategory;
  difficulty: Difficulty;
  question: string;
  correctAnswer: string;
  acceptedVariants: string[];
  progressiveHints: ProgressiveHint[];
  explanation: string;
  sourceNotes: string;
}

export interface PuzzleTemplate<T extends BaseEntity = BaseEntity> {
  id: string;
  name: string;
  category: PuzzleCategory;
  generate: (entity: T) => GeneratedPuzzleDraft | null;
}

export interface ValidationReport {
  isValid: boolean;
  errors: string[];
}
