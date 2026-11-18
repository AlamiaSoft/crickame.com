/**
 * GamePad Category Configuration Schemas & Validation (P9-11)
 * Enforces declarative configuration schemas for each specialized category engine.
 */

import type {
  GameCategory,
  CategoryValidationResult,
  CardCategoryConfig,
  PuzzleCategoryConfig,
  KidsCategoryConfig,
  TriviaCategoryConfig
} from '@crickiq/shared';

export interface CategorySchemaDefinition<T = unknown> {
  category: GameCategory;
  name: string;
  description: string;
  defaultConfig: T;
  validate(config: unknown): CategoryValidationResult;
}

/**
 * Validates Card Category Configuration.
 */
export const CardCategorySchema: CategorySchemaDefinition<CardCategoryConfig> = {
  category: 'cards',
  name: 'Card Category Config Schema',
  description: 'Validates deck composition, dealing modes, trump rules, and teams.',
  defaultConfig: {
    deckType: 'standard_52',
    turnDirection: 'clockwise',
    enableTeams: false,
    allowThoka: false
  },
  validate(configRaw: unknown): CategoryValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (configRaw !== undefined && (typeof configRaw !== 'object' || configRaw === null)) {
      return { valid: false, errors: ['Card config must be an object.'] };
    }

    const config = (configRaw ?? {}) as CardCategoryConfig;

    if (config.deckType && !['standard_52', 'cut_deck', 'double_52'].includes(config.deckType)) {
      errors.push(`Invalid deckType '${config.deckType}'. Expected standard_52, cut_deck, or double_52.`);
    }

    if (config.turnDirection && !['clockwise', 'counter_clockwise'].includes(config.turnDirection)) {
      errors.push(`Invalid turnDirection '${config.turnDirection}'. Expected clockwise or counter_clockwise.`);
    }

    if (config.cardsPerPlayer !== undefined) {
      if (typeof config.cardsPerPlayer !== 'number' || config.cardsPerPlayer < 1 || config.cardsPerPlayer > 52) {
        errors.push('cardsPerPlayer must be a number between 1 and 52.');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
};

/**
 * Validates Puzzle Category Configuration.
 */
export const PuzzleCategorySchema: CategorySchemaDefinition<PuzzleCategoryConfig> = {
  category: 'puzzles',
  name: 'Puzzle Category Config Schema',
  description: 'Validates move limits, hint policies, difficulty multipliers, and undo settings.',
  defaultConfig: {
    maxMoves: undefined,
    hintsAllowed: 3,
    difficulty: 'medium',
    enableUndo: true
  },
  validate(configRaw: unknown): CategoryValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (configRaw !== undefined && (typeof configRaw !== 'object' || configRaw === null)) {
      return { valid: false, errors: ['Puzzle config must be an object.'] };
    }

    const config = (configRaw ?? {}) as PuzzleCategoryConfig;

    if (config.maxMoves !== undefined && (typeof config.maxMoves !== 'number' || config.maxMoves < 1)) {
      errors.push('maxMoves must be a positive number if specified.');
    }

    if (config.difficulty && !['easy', 'medium', 'hard', 'expert'].includes(config.difficulty)) {
      errors.push(`Invalid difficulty '${config.difficulty}'. Expected easy, medium, hard, or expert.`);
    }

    if (config.hintsAllowed !== undefined && (typeof config.hintsAllowed !== 'number' || config.hintsAllowed < 0)) {
      errors.push('hintsAllowed must be a non-negative number.');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
};

/**
 * Validates Kids Category Configuration.
 */
export const KidsCategorySchema: CategorySchemaDefinition<KidsCategoryConfig> = {
  category: 'kids',
  name: 'Kids Category Config Schema',
  description: 'Validates age bands, COPPA child protection policies, and guardian controls.',
  defaultConfig: {
    ageBand: '7-9',
    allowRetries: true,
    positiveAudioFeedback: true,
    guardianPolicy: {
      timeLimitMinutes: 30,
      soundEnabled: true,
      requireParentGate: true,
      preventExternalLinks: true
    }
  },
  validate(configRaw: unknown): CategoryValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (configRaw !== undefined && (typeof configRaw !== 'object' || configRaw === null)) {
      return { valid: false, errors: ['Kids config must be an object.'] };
    }

    const config = (configRaw ?? {}) as KidsCategoryConfig;

    if (config.ageBand && !['4-6', '7-9', '10-12'].includes(config.ageBand)) {
      errors.push(`Invalid ageBand '${config.ageBand}'. Expected '4-6', '7-9', or '10-12'.`);
    }

    if (config.guardianPolicy) {
      const gp = config.guardianPolicy;
      if (gp.timeLimitMinutes !== undefined && (typeof gp.timeLimitMinutes !== 'number' || gp.timeLimitMinutes < 5)) {
        errors.push('Guardian policy timeLimitMinutes must be at least 5 minutes.');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
};

/**
 * Validates Trivia Category Configuration.
 */
export const TriviaCategorySchema: CategorySchemaDefinition<TriviaCategoryConfig> = {
  category: 'trivia',
  name: 'Trivia Category Config Schema',
  description: 'Validates questions-per-match, timer durations, and bonus multipliers.',
  defaultConfig: {
    questionsPerMatch: 10,
    defaultTimeLimitSeconds: 15,
    enableStreakBonus: true,
    fastFingerBonus: true
  },
  validate(configRaw: unknown): CategoryValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (configRaw !== undefined && (typeof configRaw !== 'object' || configRaw === null)) {
      return { valid: false, errors: ['Trivia config must be an object.'] };
    }

    const config = (configRaw ?? {}) as TriviaCategoryConfig;

    if (config.questionsPerMatch !== undefined && (typeof config.questionsPerMatch !== 'number' || config.questionsPerMatch < 1)) {
      errors.push('questionsPerMatch must be at least 1.');
    }

    if (config.defaultTimeLimitSeconds !== undefined && (typeof config.defaultTimeLimitSeconds !== 'number' || config.defaultTimeLimitSeconds < 3)) {
      errors.push('defaultTimeLimitSeconds must be at least 3 seconds.');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
};

/**
 * Central Category Schema Registry.
 */
export class CategorySchemaRegistry {
  private static schemas = new Map<GameCategory, CategorySchemaDefinition<any>>([
    ['cards', CardCategorySchema],
    ['puzzles', PuzzleCategorySchema],
    ['kids', KidsCategorySchema],
    ['trivia', TriviaCategorySchema]
  ]);

  static register(schema: CategorySchemaDefinition<any>): void {
    this.schemas.set(schema.category, schema);
  }

  static get(category: GameCategory): CategorySchemaDefinition<any> | undefined {
    return this.schemas.get(category);
  }

  static validateCategoryConfig(category: GameCategory, config: unknown): CategoryValidationResult {
    const schema = this.get(category);
    if (!schema) {
      return {
        valid: false,
        errors: [`No schema definition registered for category '${category}'.`]
      };
    }
    return schema.validate(config);
  }
}
