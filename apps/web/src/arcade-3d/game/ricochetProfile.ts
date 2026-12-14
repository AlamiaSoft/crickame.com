import { DifficultyMode, PuckSkinId, RicochetPlayerProfile } from './ricochetTypes';
import { getDailyDateKey, PUCK_SKINS } from './ricochetVaults';

const PROFILE_KEY = 'gamepad_ricochet_profile_v2';
const LEGACY_BEST_KEY = 'gamepad_ricochet_best_v1';

const DEFAULT_PROFILE: RicochetPlayerProfile = {
  bestScore: 0,
  starsByVault: {},
  dailyStreak: 0,
  lastDailyDate: null,
  selectedSkin: 'PIP',
  difficulty: 'STANDARD',
};

export function loadRicochetProfile(): RicochetPlayerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RicochetPlayerProfile>;
      return {
        bestScore: Number.isFinite(parsed.bestScore) ? Number(parsed.bestScore) : 0,
        starsByVault: parsed.starsByVault && typeof parsed.starsByVault === 'object' ? parsed.starsByVault : {},
        dailyStreak: Number.isFinite(parsed.dailyStreak) ? Number(parsed.dailyStreak) : 0,
        lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
        selectedSkin: PUCK_SKINS.some((s) => s.id === parsed.selectedSkin)
          ? (parsed.selectedSkin as PuckSkinId)
          : 'PIP',
        difficulty: parsed.difficulty === 'CHILL' ? 'CHILL' : 'STANDARD',
      };
    }
    const legacyBest = Number(window.localStorage.getItem(LEGACY_BEST_KEY) || '0');
    return {
      ...DEFAULT_PROFILE,
      bestScore: Number.isFinite(legacyBest) ? legacyBest : 0,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveRicochetProfile(profile: RicochetPlayerProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    window.localStorage.setItem(LEGACY_BEST_KEY, String(profile.bestScore));
  } catch {
    // ignore storage restrictions
  }
}

export function countTotalStars(starsByVault: Record<number, number>): number {
  return Object.values(starsByVault).reduce((acc, val) => acc + Math.max(0, Math.min(3, val || 0)), 0);
}

export function getUnlockedSkinIds(totalStars: number): PuckSkinId[] {
  return PUCK_SKINS.filter((s) => totalStars >= s.starsRequired).map((s) => s.id);
}

export function recordDailyClearStreak(profile: RicochetPlayerProfile): RicochetPlayerProfile {
  const today = getDailyDateKey();
  if (profile.lastDailyDate === today) {
    return profile;
  }

  let nextStreak = 1;
  if (profile.lastDailyDate) {
    const prevDate = new Date(`${profile.lastDailyDate}T00:00:00Z`);
    const curDate = new Date(`${today}T00:00:00Z`);
    const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      nextStreak = Math.max(1, profile.dailyStreak + 1);
    }
  }

  return {
    ...profile,
    dailyStreak: nextStreak,
    lastDailyDate: today,
  };
}

export function updateProfileDifficulty(
  profile: RicochetPlayerProfile,
  difficulty: DifficultyMode
): RicochetPlayerProfile {
  const next = { ...profile, difficulty };
  saveRicochetProfile(next);
  return next;
}
