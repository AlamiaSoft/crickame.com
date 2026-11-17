import { describe, it, expect, beforeEach } from 'vitest';
import {
  KIDS_AWARDS_CATALOG,
  recordGameCompletion,
  getTrophyCatalog
} from '../src/learning/collectibles';
import { getObjective } from '../src/learning/learningObjectives';

// Polyfill localStorage for Node test runner
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => { storageMap.set(k, String(v)); },
  removeItem: (k: string) => { storageMap.delete(k); },
  clear: () => { storageMap.clear(); }
};
(globalThis as unknown as { localStorage: typeof localStorageMock }).localStorage = localStorageMock;

describe('Play & Learn Collectibles & Learning Objectives', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('includes the full 9 awards catalog with requested animals and trophies', () => {
    expect(KIDS_AWARDS_CATALOG.length).toBe(9);
    const ids = KIDS_AWARDS_CATALOG.map(a => a.id);
    expect(ids).toContain('unicorn_sparkle');
    expect(ids).toContain('bear_honey');
    expect(ids).toContain('eagle_soar');
    expect(ids).toContain('tweety_pip');
    expect(ids).toContain('wise_owl');
    expect(ids).toContain('dolphin_splash');
    expect(ids).toContain('lion_brave');
    expect(ids).toContain('star_champion');
    expect(ids).toContain('rainbow_trophy');

    const bear = KIDS_AWARDS_CATALOG.find(a => a.id === 'bear_honey');
    expect(bear?.emoji).toBe('🐻');
    expect(bear?.name).toContain('Barnaby the Bear');

    const eagle = KIDS_AWARDS_CATALOG.find(a => a.id === 'eagle_soar');
    expect(eagle?.emoji).toBe('🦅');

    const tweety = KIDS_AWARDS_CATALOG.find(a => a.id === 'tweety_pip');
    expect(tweety?.emoji).toBe('🐥');
  });

  it('unlocks Sparkle the Unicorn on first completion', () => {
    const { newlyUnlocked, state } = recordGameCompletion({
      age: 3,
      activity: 'pictures',
      pairsCount: 4,
      mistakes: 1
    });

    expect(state.roundsPlayed).toBe(1);
    expect(state.totalStars).toBe(4);
    expect(newlyUnlocked.some(a => a.id === 'unicorn_sparkle')).toBe(true);
  });

  it('unlocks Eddie the Eagle when solving with zero mistakes', () => {
    const { newlyUnlocked } = recordGameCompletion({
      age: 3,
      activity: 'pictures',
      pairsCount: 4,
      mistakes: 0
    });

    expect(newlyUnlocked.some(a => a.id === 'eagle_soar')).toBe(true);
  });

  it('strictly unlocks Pip the Tweety Bird only when exploring at least 2 distinct activities', () => {
    // 1st picture round
    const round1 = recordGameCompletion({ age: 3, activity: 'pictures', pairsCount: 4, mistakes: 1 });
    expect(round1.newlyUnlocked.some(a => a.id === 'tweety_pip')).toBe(false);

    // 2nd picture round (same activity, does not unlock Pip!)
    const round2 = recordGameCompletion({ age: 3, activity: 'pictures', pairsCount: 4, mistakes: 1 });
    expect(round2.newlyUnlocked.some(a => a.id === 'tweety_pip')).toBe(false);

    // 3rd round with a NEW activity (letters) - now Pip unlocks!
    const round3 = recordGameCompletion({ age: 3, activity: 'letters', pairsCount: 4, mistakes: 1 });
    expect(round3.newlyUnlocked.some(a => a.id === 'tweety_pip')).toBe(true);
  });

  it('unlocks Wise Owl and Dolphin when playing their respective activities', () => {
    const lettersRes = recordGameCompletion({
      age: 3,
      activity: 'letters',
      pairsCount: 4,
      mistakes: 1
    });
    expect(lettersRes.newlyUnlocked.some(a => a.id === 'wise_owl')).toBe(true);

    const numbersRes = recordGameCompletion({
      age: 3,
      activity: 'numbers',
      pairsCount: 4,
      mistakes: 0
    });
    expect(numbersRes.newlyUnlocked.some(a => a.id === 'dolphin_splash')).toBe(true);
  });

  it('unlocks Leo the Brave Lion on 6-pair game and Rainbow Trophy on all activities', () => {
    recordGameCompletion({ age: 3, activity: 'pictures', pairsCount: 4, mistakes: 0 });
    recordGameCompletion({ age: 3, activity: 'letters', pairsCount: 4, mistakes: 0 });
    const third = recordGameCompletion({ age: 5, activity: 'numbers', pairsCount: 6, mistakes: 0 });

    expect(third.newlyUnlocked.some(a => a.id === 'lion_brave')).toBe(true);
    expect(third.newlyUnlocked.some(a => a.id === 'rainbow_trophy')).toBe(true);
  });

  it('returns properly locked and unlocked status in getTrophyCatalog', () => {
    recordGameCompletion({ age: 3, activity: 'pictures', pairsCount: 4, mistakes: 2 });
    const catalog = getTrophyCatalog();
    const unicorn = catalog.find(a => a.id === 'unicorn_sparkle');
    const starChamp = catalog.find(a => a.id === 'star_champion');

    expect(unicorn?.unlocked).toBe(true);
    expect(starChamp?.unlocked).toBe(false);
  });

  it('correctly retrieves learning objectives based on age and activity', () => {
    const pic3 = getObjective('pictures', 3);
    expect(pic3.pillar).toBe('Visual Logic');
    expect(pic3.ageGroup).toBe('3-4');

    const num5 = getObjective('numbers', 5);
    expect(num5.pillar).toBe('Number Sense');
    expect(num5.ageGroup).toBe('5+');

    const let3 = getObjective('letters', 4);
    expect(let3.pillar).toBe('Early Phonics');
  });
});
