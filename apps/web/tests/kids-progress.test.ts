import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadKidsProgress,
  saveKidsProgress,
  recordKidsActivity,
  getParentInsights,
  getDefaultKidsProgressStore,
  KIDS_PROGRESS_STORAGE_KEY
} from '../src/learning/kids-progress';

// In-memory mock for localStorage in Node/Vitest
const storage = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, val: string) => storage.set(key, val),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear()
};

(globalThis as unknown as { localStorage: typeof localStorageMock }).localStorage = localStorageMock;

describe('Kids Progress Tracking Store & Parent Analytics', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('loads default progress store when storage is empty', () => {
    const store = loadKidsProgress();
    expect(store.learnerName).toBe('Little Learner');
    expect(store.activeStreakDays).toBe(0);
    expect(store.pillars.memory.baselineLevel).toBe(1);
    expect(store.pillars.numbers.currentLevel).toBe(1);
    expect(store.pillars.phonics.sessionsCompleted).toBe(0);
    expect(store.pillars.phonics.masteryPercentage).toBe(0);
  });

  it('records an activity and updates pillar sessions and mastery', () => {
    recordKidsActivity({
      activityId: 'circuit-run-kids',
      pillar: 'numbers',
      level: 2,
      completed: true,
      attempts: 1,
      durationSeconds: 180,
      hintsUsed: 0
    });

    const store = loadKidsProgress();
    expect(store.activeStreakDays).toBe(1);
    expect(store.pillars.numbers.sessionsCompleted).toBe(1);
    expect(store.pillars.numbers.currentLevel).toBe(2);
    expect(store.pillars.numbers.masteryPercentage).toBeGreaterThanOrEqual(50);
    expect(store.dailyLog[0].activityId).toBe('circuit-run-kids');
  });

  it('generates rich parent insights with baseline vs current level', () => {
    recordKidsActivity({
      activityId: 'daily-flip-kids',
      pillar: 'memory',
      level: 2,
      completed: true,
      attempts: 1,
      durationSeconds: 240,
      hintsUsed: 1
    });

    const insights = getParentInsights();
    expect(insights.learnerName).toBe('Little Learner');
    expect(insights.streakDays).toBe(1);
    expect(insights.pillarSummaries.length).toBe(3);

    const memoryPillar = insights.pillarSummaries.find((p) => p.pillar === 'memory');
    expect(memoryPillar).toBeDefined();
    expect(memoryPillar?.current).toContain('Level 2');
    expect(memoryPillar?.statusText).toContain('Advanced to Level 2');
  });
});
