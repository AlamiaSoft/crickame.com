/**
 * Canonical Kids Collectibles Catalog & Predicate Rules
 * Enforces verifiable, deterministic rules matching exact human-readable descriptions.
 */

import type { LearningActivityCompletedPayload } from './events';

export interface KidsAwardDefinition {
  id: string;
  name: string;
  title: string;
  emoji: string;
  icon?: string;
  description: string;
  howToUnlock: string;
  predicate: (event: LearningActivityCompletedPayload) => boolean;
}

export const CANONICAL_KIDS_AWARDS: readonly KidsAwardDefinition[] = [
  {
    id: 'unicorn_sparkle',
    name: 'Sparkle the Unicorn',
    title: 'Magical Matcher',
    emoji: '🦄',
    icon: 'auto_awesome',
    description: 'Brings magic and smiles to every little learner who solves their first matching puzzle.',
    howToUnlock: 'Solve your first matching puzzle!',
    predicate: (e) => e.isWin && e.totalCompletedRounds >= 1
  },
  {
    id: 'tweety_pip',
    name: 'Pip the Tweety Bird',
    title: 'Cheerful Chirper',
    emoji: '🐥',
    icon: 'flutter_dash',
    description: 'Chirps happily whenever you explore different activities (at least 2 different games).',
    howToUnlock: 'Explore and solve at least 2 different activities (e.g. Pictures & Letters)!',
    predicate: (e) => e.isWin && e.uniqueActivitiesPlayed.length >= 2
  },
  {
    id: 'bear_honey',
    name: 'Barnaby the Bear',
    title: 'Cozy Thinker',
    emoji: '🐻',
    icon: 'favorite',
    description: 'Loves taking time, thinking gently, and solving 3 puzzles with patience.',
    howToUnlock: 'Solve 3 matching puzzles with calm focus!',
    predicate: (e) => e.isWin && e.totalCompletedRounds >= 3
  },
  {
    id: 'eagle_soar',
    name: 'Eddie the Eagle',
    title: 'Eagle Eyes',
    emoji: '🦅',
    icon: 'visibility',
    description: 'Spots every pair from high in the sky with sharp, patient eagle eyes and zero mistakes.',
    howToUnlock: 'Solve any matching puzzle with zero mistakes!',
    predicate: (e) => e.isWin && e.mistakesCount === 0
  },
  {
    id: 'wise_owl',
    name: 'Professor Hoot',
    title: 'Curious Mind',
    emoji: '🦉',
    icon: 'menu_book',
    description: 'Loves books, bedtime stories, and finding all the alphabet friends.',
    howToUnlock: 'Solve a round of Letter Friends!',
    predicate: (e) => e.isWin && e.activityId === 'letters'
  },
  {
    id: 'dolphin_splash',
    name: 'Splash the Dolphin',
    title: 'Playful Counter',
    emoji: '🐬',
    icon: 'water_drop',
    description: 'Splashes through the waves counting shiny bubbles and playful fish.',
    howToUnlock: 'Solve a round of Count & Match numbers!',
    predicate: (e) => e.isWin && e.activityId === 'numbers'
  },
  {
    id: 'lion_brave',
    name: 'Leo the Lion',
    title: 'Brave Explorer',
    emoji: '🦁',
    icon: 'military_tech',
    description: 'A courageous friend ready for big adventures and 6-pair challenges.',
    howToUnlock: 'Solve a 6-pair Super Matcher puzzle!',
    predicate: (e) => e.isWin && e.pairsCount >= 6
  },
  {
    id: 'star_champion',
    name: 'Golden Star',
    title: 'Star Champion',
    emoji: '⭐',
    icon: 'grade',
    description: 'Gleams bright in your trophy case for collecting lots of shiny stars.',
    howToUnlock: 'Collect 20 total stars across your games!',
    predicate: (e) => e.totalStarsEarned >= 20
  },
  {
    id: 'rainbow_trophy',
    name: 'Rainbow Cup',
    title: 'Grand Explorer',
    emoji: '🏆',
    icon: 'emoji_events',
    description: 'The ultimate colorful trophy celebrating curiosity across all 3 activities.',
    howToUnlock: 'Explore and solve all 3 activities: Pictures, Letters, and Numbers!',
    predicate: (e) =>
      e.uniqueActivitiesPlayed.includes('pictures') &&
      e.uniqueActivitiesPlayed.includes('letters') &&
      e.uniqueActivitiesPlayed.includes('numbers')
  }
];

export function evaluateKidsAwards(
  currentUnlockedIds: string[],
  event: LearningActivityCompletedPayload
): KidsAwardDefinition[] {
  const unlockedSet = new Set(currentUnlockedIds);
  const newlyUnlocked: KidsAwardDefinition[] = [];

  for (const award of CANONICAL_KIDS_AWARDS) {
    if (!unlockedSet.has(award.id) && award.predicate(event)) {
      newlyUnlocked.push(award);
      unlockedSet.add(award.id);
    }
  }

  return newlyUnlocked;
}
