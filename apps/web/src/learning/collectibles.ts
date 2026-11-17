/**
 * Collectibles & Mascot Trophy Case for GAMEPAD Play & Learn
 * Implements persistent rewards without competitive pressure or loss conditions.
 */

export interface KidsAward {
  id: string;
  name: string;
  title: string;
  emoji: string;
  description: string;
  howToUnlock: string;
}

export interface KidsAwardState {
  unlockedIds: string[];
  totalStars: number;
  roundsPlayed: number;
  activitiesPlayed: string[];
  zeroMistakeRounds: number;
}

export const KIDS_AWARDS_CATALOG: KidsAward[] = [
  {
    id: 'unicorn_sparkle',
    name: 'Sparkle the Unicorn',
    title: 'Magical Matcher',
    emoji: '🦄',
    description: 'Brings magic and smiles to every little learner who finds their first pairs.',
    howToUnlock: 'Complete your first matching puzzle!'
  },
  {
    id: 'tweety_pip',
    name: 'Pip the Tweety Bird',
    title: 'Cheerful Chirper',
    emoji: '🐥',
    description: 'Chirps happily whenever you explore new games and find cute pairs.',
    howToUnlock: 'Complete any 2 puzzles to hear Pip chirp!'
  },
  {
    id: 'bear_honey',
    name: 'Barnaby the Bear',
    title: 'Cozy Thinker',
    emoji: '🐻',
    description: 'Loves taking time, thinking gently, and enjoying the sweet honey of learning.',
    howToUnlock: 'Play 3 puzzles with patience and care.'
  },
  {
    id: 'eagle_soar',
    name: 'Eddie the Eagle',
    title: 'Eagle Eyes',
    emoji: '🦅',
    description: 'Spots every pair from high in the sky with sharp, patient eagle eyes.',
    howToUnlock: 'Complete any puzzle without making a single mistake!'
  },
  {
    id: 'wise_owl',
    name: 'Professor Hoot',
    title: 'Curious Mind',
    emoji: '🦉',
    description: 'Loves books, bedtime stories, and finding all the alphabet friends.',
    howToUnlock: 'Complete a round of Letter Friends.'
  },
  {
    id: 'dolphin_splash',
    name: 'Splash the Dolphin',
    title: 'Playful Counter',
    emoji: '🐬',
    description: 'Splashes through the waves counting shiny bubbles and playful fish.',
    howToUnlock: 'Complete a round of Count & Match.'
  },
  {
    id: 'lion_brave',
    name: 'Leo the Lion',
    title: 'Brave Explorer',
    emoji: '🦁',
    description: 'A courageous friend ready for big adventures and 6-pair challenges.',
    howToUnlock: 'Complete a Super Matcher puzzle with 6 pairs!'
  },
  {
    id: 'star_champion',
    name: 'Golden Star',
    title: 'Star Champion',
    emoji: '⭐',
    description: 'Gleams bright in your trophy case for collecting lots of shiny stars.',
    howToUnlock: 'Collect 20 total stars across your games.'
  },
  {
    id: 'rainbow_trophy',
    name: 'Rainbow Cup',
    title: 'Grand Explorer',
    emoji: '🏆',
    description: 'The ultimate colorful trophy celebrating curiosity across all 3 activities.',
    howToUnlock: 'Play all 3 activities: Pictures, Letters, and Numbers!'
  }
];

const STORAGE_KEY = 'gamepad_kids_awards_v1';

export function loadKidsAwards(): KidsAwardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KidsAwardState>;
      return {
        unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
        totalStars: Number(parsed.totalStars) || 0,
        roundsPlayed: Number(parsed.roundsPlayed) || 0,
        activitiesPlayed: Array.isArray(parsed.activitiesPlayed) ? parsed.activitiesPlayed : [],
        zeroMistakeRounds: Number(parsed.zeroMistakeRounds) || 0
      };
    }
  } catch {
    /* Safe fallback on storage corruption */
  }

  return {
    unlockedIds: [],
    totalStars: 0,
    roundsPlayed: 0,
    activitiesPlayed: [],
    zeroMistakeRounds: 0
  };
}

export function saveKidsAwards(state: KidsAwardState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* LocalStorage quota or privacy mode */
  }
}

export interface RoundResult {
  age: number;
  activity: 'pictures' | 'letters' | 'numbers';
  pairsCount: number;
  mistakes: number;
}

export function recordGameCompletion(result: RoundResult): {
  newlyUnlocked: KidsAward[];
  state: KidsAwardState;
} {
  const state = loadKidsAwards();
  state.roundsPlayed += 1;
  state.totalStars += result.pairsCount;
  if (!state.activitiesPlayed.includes(result.activity)) {
    state.activitiesPlayed.push(result.activity);
  }
  if (result.mistakes === 0) {
    state.zeroMistakeRounds += 1;
  }

  const alreadyUnlocked = new Set(state.unlockedIds);
  const newlyUnlocked: KidsAward[] = [];

  const checkAndUnlock = (id: string, condition: boolean) => {
    if (condition && !alreadyUnlocked.has(id)) {
      alreadyUnlocked.add(id);
      state.unlockedIds.push(id);
      const award = KIDS_AWARDS_CATALOG.find(a => a.id === id);
      if (award) newlyUnlocked.push(award);
    }
  };

  // Check conditions
  checkAndUnlock('unicorn_sparkle', state.roundsPlayed >= 1);
  checkAndUnlock('tweety_pip', state.roundsPlayed >= 2);
  checkAndUnlock('bear_honey', state.roundsPlayed >= 3);
  checkAndUnlock('eagle_soar', result.mistakes === 0);
  checkAndUnlock('wise_owl', state.activitiesPlayed.includes('letters'));
  checkAndUnlock('dolphin_splash', state.activitiesPlayed.includes('numbers'));
  checkAndUnlock('lion_brave', result.pairsCount >= 6);
  checkAndUnlock('star_champion', state.totalStars >= 20);
  checkAndUnlock(
    'rainbow_trophy',
    state.activitiesPlayed.includes('pictures') &&
      state.activitiesPlayed.includes('letters') &&
      state.activitiesPlayed.includes('numbers')
  );

  saveKidsAwards(state);
  return { newlyUnlocked, state };
}

export function getTrophyCatalog(): (KidsAward & { unlocked: boolean })[] {
  const state = loadKidsAwards();
  const unlockedSet = new Set(state.unlockedIds);
  return KIDS_AWARDS_CATALOG.map(award => ({
    ...award,
    unlocked: unlockedSet.has(award.id)
  }));
}
