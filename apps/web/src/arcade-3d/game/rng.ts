export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seedInput: string | number): () => number {
  let state = typeof seedInput === 'number' ? seedInput >>> 0 : hashString(String(seedInput));
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SeededRng {
  private readonly fn: () => number;
  constructor(seedInput: string | number) {
    this.fn = createSeededRng(seedInput);
  }
  public next(): number {
    return this.fn();
  }
  public range(min: number, max: number): number {
    return min + this.fn() * (max - min);
  }
}

export function getDailyUtcSeed(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readPref(key: string, fallback: string): string {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: string | number | boolean): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function updateDailyStreak(storagePrefix: string): number {
  const today = getDailyUtcSeed();
  const lastDateKey = `${storagePrefix}_last_date`;
  const countKey = `${storagePrefix}_count`;
  const prevDate = readPref(lastDateKey, '');
  const prevCount = Math.max(1, Number(readPref(countKey, '1')) || 1);

  if (prevDate === today) {
    return prevCount;
  }

  let nextCount = 1;
  if (prevDate) {
    const prevMs = Date.parse(`${prevDate}T00:00:00Z`);
    const todayMs = Date.parse(`${today}T00:00:00Z`);
    const diffDays = Math.round((todayMs - prevMs) / 86400000);
    if (diffDays === 1) {
      nextCount = prevCount + 1;
    }
  }
  writePref(lastDateKey, today);
  writePref(countKey, nextCount);
  return nextCount;
}

