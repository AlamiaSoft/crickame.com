/**
 * GamePad Configuration Schema Registration and Validation (P5-04)
 */

import type { GameRuntimeConfig } from '@crickiq/shared';

export interface ValidationRule<T = unknown> {
  validate: (value: T) => { valid: boolean; error?: string };
}

export class ConfigValidator {
  /**
   * Validates standard GameRuntimeConfig values.
   */
  static validateRuntimeConfig(config: GameRuntimeConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (config.turnTimeoutSeconds < 0 || !Number.isInteger(config.turnTimeoutSeconds)) {
      errors.push('turnTimeoutSeconds must be a non-negative integer.');
    }

    if (!['novice', 'intermediate', 'expert'].includes(config.botSkillLevel)) {
      errors.push(`Invalid botSkillLevel '${config.botSkillLevel}'. Must be novice, intermediate, or expert.`);
    }

    if (typeof config.audioEnabled !== 'boolean') {
      errors.push('audioEnabled must be a boolean.');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
