/**
 * GamePad Kids Zone: Parent Progress Tracking & Historical Analytics Engine
 * Tracks learning milestones, Day 1 baseline vs. current proficiency,
 * and cognitive pillar mastery for parents to review.
 */

export type KidsPillar = 'memory' | 'numbers' | 'phonics';

export interface KidsDailyActivity {
  date: string; // YYYY-MM-DD
  activityId: string;
  pillar: KidsPillar;
  level: number; // 1: Ages 2-4, 2: Ages 5-8, 3: Ages 9-12
  completed: boolean;
  attempts: number;
  durationSeconds: number;
  hintsUsed: number;
}

export interface PillarSnapshot {
  date: string;
  level: number;
  accuracy: number; // percentage
}

export interface KidsPillarProgress {
  name: string;
  pillar: KidsPillar;
  baselineLevel: number;
  currentLevel: number;
  sessionsCompleted: number;
  totalTimeMinutes: number;
  masteryPercentage: number; // 0 to 100
  lastPracticedDate: string;
  snapshots: PillarSnapshot[];
  milestones: string[];
}

export interface KidsHistoricalStore {
  learnerName: string;
  startDate: string;
  activeStreakDays: number;
  lastActiveDate: string;
  pillars: Record<KidsPillar, KidsPillarProgress>;
  dailyLog: KidsDailyActivity[];
}

export const KIDS_PROGRESS_STORAGE_KEY = 'gpad_kids_progress';

function getTodayString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDefaultKidsProgressStore(learnerName: string = 'Little Learner'): KidsHistoricalStore {
  const today = getTodayString();
  return {
    learnerName,
    startDate: today,
    activeStreakDays: 0,
    lastActiveDate: '',
    pillars: {
      memory: {
        name: 'Memory & Matching',
        pillar: 'memory',
        baselineLevel: 1,
        currentLevel: 1,
        sessionsCompleted: 0,
        totalTimeMinutes: 0,
        masteryPercentage: 0,
        lastPracticedDate: '',
        snapshots: [],
        milestones: []
      },
      numbers: {
        name: 'Numbers & Paths',
        pillar: 'numbers',
        baselineLevel: 1,
        currentLevel: 1,
        sessionsCompleted: 0,
        totalTimeMinutes: 0,
        masteryPercentage: 0,
        lastPracticedDate: '',
        snapshots: [],
        milestones: []
      },
      phonics: {
        name: 'Letters & Phonics',
        pillar: 'phonics',
        baselineLevel: 1,
        currentLevel: 1,
        sessionsCompleted: 0,
        totalTimeMinutes: 0,
        masteryPercentage: 0,
        lastPracticedDate: '',
        snapshots: [],
        milestones: []
      }
    },
    dailyLog: []
  };
}

export function loadKidsProgress(): KidsHistoricalStore {
  if (typeof localStorage === 'undefined') {
    return getDefaultKidsProgressStore();
  }
  try {
    const raw = localStorage.getItem(KIDS_PROGRESS_STORAGE_KEY);
    if (!raw) {
      const initial = getDefaultKidsProgressStore();
      saveKidsProgress(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as KidsHistoricalStore;
    return parsed;
  } catch (err) {
    console.warn('Failed to parse kids progress from storage:', err);
    return getDefaultKidsProgressStore();
  }
}

export function saveKidsProgress(store: KidsHistoricalStore): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KIDS_PROGRESS_STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('Failed to save kids progress:', err);
  }
}

export function recordKidsActivity(activity: Omit<KidsDailyActivity, 'date'>): KidsHistoricalStore {
  const store = loadKidsProgress();
  const today = getTodayString();

  // Streak calculation
  if (store.lastActiveDate !== today) {
    if (!store.lastActiveDate) {
      store.activeStreakDays = 1;
    } else {
      const lastDate = new Date(store.lastActiveDate);
      const currentDate = new Date(today);
      const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        store.activeStreakDays += 1;
      } else if (diffDays > 1 || Number.isNaN(diffDays)) {
        store.activeStreakDays = 1;
      }
    }
    store.lastActiveDate = today;
  }

  const logEntry: KidsDailyActivity = {
    ...activity,
    date: today
  };
  store.dailyLog.unshift(logEntry);
  if (store.dailyLog.length > 100) {
    store.dailyLog.pop();
  }

  const pillar = store.pillars[activity.pillar];
  if (pillar) {
    pillar.sessionsCompleted += 1;
    pillar.totalTimeMinutes += Math.max(1, Math.round(activity.durationSeconds / 60));
    pillar.lastPracticedDate = today;

    if (activity.completed && activity.level >= pillar.currentLevel) {
      pillar.currentLevel = activity.level;
    }

    // Recalculate mastery based on level and sessions completed
    const baseMastery = pillar.currentLevel * 25;
    const sessionBonus = Math.min(25, pillar.sessionsCompleted * 3);
    pillar.masteryPercentage = Math.min(100, baseMastery + sessionBonus);

    // Add milestone if appropriate
    const milestoneKey = `Level ${activity.level} Mastery`;
    if (!pillar.milestones.includes(milestoneKey) && activity.completed) {
      pillar.milestones.push(milestoneKey);
    }

    // Add snapshot (max 1 per day per pillar)
    const existingSnap = pillar.snapshots.find((s) => s.date === today);
    const accuracy = activity.hintsUsed === 0 ? 100 : Math.max(60, 100 - activity.hintsUsed * 10);
    if (existingSnap) {
      existingSnap.level = pillar.currentLevel;
      existingSnap.accuracy = Math.round((existingSnap.accuracy + accuracy) / 2);
    } else {
      pillar.snapshots.push({ date: today, level: pillar.currentLevel, accuracy });
      if (pillar.snapshots.length > 30) pillar.snapshots.shift();
    }
  }

  saveKidsProgress(store);
  return store;
}

export interface ParentInsightsSummary {
  learnerName: string;
  hasActivity: boolean;
  totalSessions: number;
  daysActive: number;
  streakDays: number;
  totalTimeHours: number;
  pillarSummaries: Array<{
    pillar: KidsPillar;
    title: string;
    baseline: string;
    current: string;
    progressPercentage: number;
    sessions: number;
    statusText: string;
  }>;
  keyMilestones: string[];
}

export function getParentInsights(): ParentInsightsSummary {
  const store = loadKidsProgress();
  const totalSessions = Object.values(store.pillars).reduce((acc, p) => acc + (p.sessionsCompleted || 0), 0);
  const hasActivity = totalSessions > 0 && store.dailyLog.length > 0;
  const startDate = new Date(store.startDate);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - startDate.getTime());
  const daysActive = hasActivity ? Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24))) : 0;

  let totalMinutes = 0;
  const pillarSummaries = Object.values(store.pillars).map((p) => {
    totalMinutes += p.totalTimeMinutes;

    const levelDescriptions: Record<number, string> = {
      1: 'Level 1: Ages 4–6',
      2: 'Level 2: Ages 7–9',
      3: 'Level 3: Ages 10–12'
    };

    let statusText = p.sessionsCompleted === 0 ? 'Not started yet' : 'Building early skills';
    if (p.currentLevel > p.baselineLevel) {
      statusText = `Advanced to Level ${p.currentLevel}`;
    } else if (p.masteryPercentage >= 75) {
      statusText = 'Ready for the next level';
    }

    return {
      pillar: p.pillar,
      title: p.name,
      baseline: levelDescriptions[p.baselineLevel] || `Level ${p.baselineLevel}`,
      current: levelDescriptions[p.currentLevel] || `Level ${p.currentLevel}`,
      progressPercentage: p.masteryPercentage,
      sessions: p.sessionsCompleted,
      statusText
    };
  });

  const allMilestones: string[] = [];
  Object.values(store.pillars).forEach((p) => {
    p.milestones.forEach((m) => allMilestones.push(`${p.name}: ${m}`));
  });

  return {
    learnerName: store.learnerName,
    hasActivity,
    totalSessions,
    daysActive,
    streakDays: hasActivity ? store.activeStreakDays : 0,
    totalTimeHours: Number((totalMinutes / 60).toFixed(1)),
    pillarSummaries,
    keyMilestones: allMilestones.slice(-6)
  };
}
