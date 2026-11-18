/**
 * GamePad Kids Category Engine: Educational Objectives & Assessment (P9-08)
 * Provides pedagogical objectives, star ratings, and child progress assessment.
 */

import type { KidsObjective, KidsActivity } from '@crickiq/shared';

export interface StarRatingResult {
  stars: number;
  message: string;
}

/**
 * Calculates child-friendly star reward (always 1-3 stars to ensure positive reinforcement).
 */
export function calculateKidsStars(attempts: number): StarRatingResult {
  if (attempts <= 1) {
    return { stars: 3, message: 'Super Star! Perfect!' };
  }
  if (attempts <= 3) {
    return { stars: 2, message: 'Great Job! Well done!' };
  }
  return { stars: 1, message: 'Good Effort! Keep trying!' };
}

/**
 * Validates child activity definition.
 */
export function validateKidsActivity(activity: KidsActivity): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!activity.id) errors.push('Activity requires a valid id.');
  if (!activity.title) errors.push('Activity requires a title.');
  if (!activity.objective) errors.push('Activity requires a learning objective.');
  if (activity.minAge < 3) errors.push('Minimum supported child age is 3.');

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Calculates a child's skill mastery score across multiple activities.
 */
export function calculateSkillMastery(
  records: Array<{ objective: KidsObjective; stars: number }>
): Record<KidsObjective, { totalStars: number; count: number; masteryPercent: number }> {
  const objectives: KidsObjective[] = ['numeracy', 'literacy', 'spatial', 'memory', 'logic'];
  const mastery = {} as Record<KidsObjective, { totalStars: number; count: number; masteryPercent: number }>;

  for (const obj of objectives) {
    mastery[obj] = { totalStars: 0, count: 0, masteryPercent: 0 };
  }

  for (const rec of records) {
    if (mastery[rec.objective]) {
      mastery[rec.objective].totalStars += rec.stars;
      mastery[rec.objective].count += 1;
    }
  }

  for (const obj of objectives) {
    const entry = mastery[obj];
    entry.masteryPercent = entry.count > 0 ? Math.round((entry.totalStars / (entry.count * 3)) * 100) : 0;
  }

  return mastery;
}
