import { TOTAL_SPLASH_STAGES } from './levelDefs';
import type { SplashAimMode, SplashProgress } from './types';

const STORAGE_KEY = 'splash_buster_progress_v1';

function createDefaultProgress(): SplashProgress {
  return {
    version: 1,
    unlockedLevel: 1,
    aimMode: 'tap',
    records: {},
  };
}

export function loadSplashProgress(): SplashProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<SplashProgress>;
    return {
      version: 1,
      unlockedLevel: Math.min(
        TOTAL_SPLASH_STAGES,
        Math.max(1, Number(parsed.unlockedLevel ?? 1))
      ),
      aimMode: parsed.aimMode === 'slingshot' ? 'slingshot' : 'tap',
      records: parsed.records ?? {},
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveSplashProgress(progress: SplashProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota issues
  }
}

export function updateSplashAimMode(
  progress: SplashProgress,
  aimMode: SplashAimMode
): SplashProgress {
  const next: SplashProgress = {
    ...progress,
    aimMode,
  };
  saveSplashProgress(next);
  return next;
}

export function recordSplashLevelClear(
  progress: SplashProgress,
  levelId: number,
  stars: number,
  score: number
): SplashProgress {
  const existing = progress.records[levelId] ?? { stars: 0, bestScore: 0 };
  const nextUnlocked = Math.min(
    TOTAL_SPLASH_STAGES,
    Math.max(progress.unlockedLevel, levelId + 1)
  );
  const next: SplashProgress = {
    ...progress,
    unlockedLevel: nextUnlocked,
    records: {
      ...progress.records,
      [levelId]: {
        stars: Math.max(existing.stars, stars),
        bestScore: Math.max(existing.bestScore, score),
      },
    },
  };
  saveSplashProgress(next);
  return next;
}
