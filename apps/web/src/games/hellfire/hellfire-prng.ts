import { hashSeed, mulberry32 } from '@crickiq/game-engine';

export { mulberry32 };

export function hashString(input: string): number {
  return hashSeed(input);
}

export function getTodayUTCDateString(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyNumber(dateStr = getTodayUTCDateString()): number {
  const parts = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  const y = parts[0] || 2026;
  const m = parts[1] || 1;
  const d = parts[2] || 1;
  const utcMs = Date.UTC(y, m - 1, d);
  const epochMs = Date.UTC(2026, 0, 1);
  return Math.max(1, Math.floor((utcMs - epochMs) / 86400000) + 1);
}
