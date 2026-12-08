/**
 * GAMEPAD.win — Centralized Platform State, Auth & Declarative Progress Binder
 *
 * Eliminates fragmented inline hydration across Home, /puzzles, /ranks, /stats, /duels:
 * - Single API_BASE & SITE_URL resolver (no more ReferenceError: API_BASE is not defined)
 * - Clean Guest identity formatting (never exposes raw `Player_playe` IDs)
 * - Declarative binding for daily progress rings, counts, `Done ✓` pills, and UTC countdowns
 *   driven directly from `@crickiq/game-engine` (DAILY_PUZZLE_IDS + GRAND_SLAM_TARGET_COUNT)
 */

import {
  DAILY_PUZZLE_COUNT,
  DAILY_PUZZLE_IDS,
  GRAND_SLAM_TARGET_COUNT,
  getGameById,
} from '@crickiq/game-engine';

export interface DailyProgressSnapshot {
  completedIds: Set<string>;
  solvedCount: number;
  totalDaily: number;
  grandSlamTarget: number;
  isGrandSlam: boolean;
}

export function getApiBase(): string {
  if (typeof window === 'undefined') return 'https://api.gamepad.win';
  const w = window as any;
  const isStaging =
    window.location.hostname.includes('staging') ||
    window.location.hostname.includes('gamepad-staging');
  const fromConfig = w.GAMEPAD_CONFIG?.API_BASE;
  const fromStorage = (() => {
    try {
      const saved = localStorage.getItem('gamepad_api_base');
      if (saved && !saved.includes('workers.dev') && !saved.includes('amr-shah')) {
        return saved;
      }
    } catch {
      // ignore
    }
    return '';
  })();
  return (fromConfig || fromStorage || (isStaging ? 'https://staging-api.gamepad.win' : 'https://api.gamepad.win')).replace(/\/+$/, '');
}

export function getSiteUrl(): string {
  if (typeof window === 'undefined') return 'https://play.gamepad.win';
  const isStaging =
    window.location.hostname.includes('staging') ||
    window.location.hostname.includes('gamepad-staging');
  const raw = (window as any).GAMEPAD_CONFIG?.SITE_URL || window.location.origin || '';
  if (/^https:\/\/([a-z0-9-]+\.)?gamepad\.win$/i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return isStaging ? 'https://staging.gamepad.win' : 'https://play.gamepad.win';
}

export function isGoogleSignedIn(session?: any): boolean {
  if (session?.player && (session.player.googleSub || session.player.isAnonymous === false)) {
    return true;
  }
  if (typeof localStorage !== 'undefined') {
    try {
      return Boolean(localStorage.getItem('crickiq_google_sub'));
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Formats a player's display name cleanly — never leaks auto-generated `Player_playe` guest handles.
 */
export function formatPlayerName(nickname?: string | null, isAnonymous?: boolean): string {
  const raw = (nickname || '').trim();
  if (isAnonymous || !raw || /^player_[a-z0-9]+$/i.test(raw) || /^guest/i.test(raw)) {
    return 'Guest Player';
  }
  return raw;
}

export function triggerPlatformGoogleSignIn(): void {
  if (typeof window === 'undefined') return;
  const w = window as any;
  if (typeof w.triggerGoogleSignIn === 'function') {
    w.triggerGoogleSignIn();
    return;
  }
  // Fallback: open stats where sign-in is mounted if drawer-menu hasn't initialized yet
  if (typeof w.toggleNavDrawer === 'function') {
    w.toggleNavDrawer();
  } else {
    window.location.href = '/stats';
  }
}

/**
 * Computes today's authoritative daily puzzle progress by unioning `/api/session`
 * (`session.platform.today.completedGameIds`) with local completion markers, normalized
 * against the Centralized Game Catalog (`DAILY_PUZZLE_IDS`).
 */
export function getTodayDailyProgress(session?: any): DailyProgressSnapshot {
  const todayStr: string =
    session?.platform?.today?.date ||
    session?.todayWicket?.date ||
    new Date().toISOString().slice(0, 10);

  const completedIds = new Set<string>();

  const addNormalized = (rawId: string) => {
    if (!rawId) return;
    const norm = rawId.trim().toLowerCase();
    const mapped = getGameById(norm);
    const canonicalId = mapped ? mapped.id : norm;
    if (DAILY_PUZZLE_IDS.includes(canonicalId)) {
      completedIds.add(canonicalId);
    }
  };

  // 1. Server-authoritative completions from /api/session
  const serverIds: unknown = session?.platform?.today?.completedGameIds;
  if (Array.isArray(serverIds)) {
    serverIds.forEach((id) => typeof id === 'string' && addNormalized(id));
  }

  // 2. Local browser completion markers (immediate UX feedback before next session refresh)
  if (typeof localStorage !== 'undefined') {
    DAILY_PUZZLE_IDS.forEach((gid) => {
      try {
        const entry = getGameById(gid);
        const candidates = [gid, entry?.apiId].filter(Boolean) as string[];
        for (const keyId of candidates) {
          const v1 = localStorage.getItem(`gamepad_puzzle_${keyId}_${todayStr}`);
          const v2 = localStorage.getItem(`${keyId}_completed_${todayStr}`);
          if (v1 === 'true' || v1 === 'completed' || v2 === 'true' || v2 === 'completed') {
            completedIds.add(gid);
            break;
          }
          // Legacy per-game daily state (e.g. crickiq_gridlock_YYYY-MM-DD or gridlock_daily_YYYY-MM-DD)
          for (const rawDaily of [
            localStorage.getItem(`crickiq_${keyId}_${todayStr}`),
            localStorage.getItem(`${keyId}_daily_${todayStr}`),
          ]) {
            if (rawDaily) {
              try {
                const parsed = JSON.parse(rawDaily);
                if (parsed?.result?.won || parsed?.won || parsed?.completed || parsed?.status === 'won') {
                  completedIds.add(gid);
                  break;
                }
              } catch {
                // ignore non-JSON
              }
            }
          }
          if (completedIds.has(gid)) break;
        }
      } catch {
        // ignore storage errors
      }
    });
  }

  const solvedCount = completedIds.size;
  const totalDaily = DAILY_PUZZLE_COUNT;
  return {
    completedIds,
    solvedCount,
    totalDaily,
    grandSlamTarget: GRAND_SLAM_TARGET_COUNT,
    isGrandSlam: solvedCount >= GRAND_SLAM_TARGET_COUNT,
  };
}

let countdownTimerId: number | null = null;

function formatUtcCountdown(): string {
  const now = new Date();
  const nextUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  );
  const diffSecs = Math.max(0, Math.floor((nextUtc.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSecs / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSecs % 3600) / 60)).padStart(2, '0');
  const s = String(diffSecs % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function hydrateDeclarativeProgress(session?: any): DailyProgressSnapshot {
  const progress = getTodayDailyProgress(session);
  if (typeof document === 'undefined') return progress;

  // 1. Text progress counters (`data-daily-progress="short|long"`)
  document.querySelectorAll<HTMLElement>('[data-daily-progress]').forEach((el) => {
    const style = el.getAttribute('data-daily-progress') || 'short';
    el.textContent =
      style === 'long'
        ? `${progress.solvedCount} of ${progress.totalDaily} Solved`
        : `${progress.solvedCount}/${progress.totalDaily}`;
  });

  // 2. Circular progress rings (`data-daily-ring` with optional `data-circumference`)
  document.querySelectorAll<SVGElement>('[data-daily-ring]').forEach((ring) => {
    const circ = Number(ring.getAttribute('data-circumference') || '138');
    const ratio = progress.totalDaily > 0 ? Math.min(1, progress.solvedCount / progress.totalDaily) : 0;
    ring.setAttribute('stroke-dashoffset', String(Math.round(circ * (1 - ratio))));
  });

  // 3. Per-game daily completion status pills (`data-daily-status="<gameId>"`)
  document.querySelectorAll<HTMLElement>('[data-daily-status]').forEach((pill) => {
    const gid = pill.getAttribute('data-daily-status') || '';
    const entry = getGameById(gid);
    const canonicalId = entry ? entry.id : gid;
    if (progress.completedIds.has(canonicalId)) {
      pill.textContent = 'Done ✓';
      pill.classList.add('text-[#8DF0B0]', 'font-bold');
      pill.classList.remove('text-[#B4BEE0]', 'text-[#FFC857]');
    }
  });

  return progress;
}

function startSharedCountdown(): void {
  if (typeof document === 'undefined' || countdownTimerId !== null) return;
  const tick = () => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-daily-countdown]');
    if (nodes.length === 0) return;
    const formatted = formatUtcCountdown();
    nodes.forEach((el) => {
      const prefix = el.getAttribute('data-daily-countdown') || 'Resets in ';
      el.textContent = `${prefix}${formatted}`;
    });
  };
  tick();
  countdownTimerId = window.setInterval(tick, 1000);
}

let binderInitialized = false;

export function initPlatformStateBinder(): void {
  if (typeof window === 'undefined' || binderInitialized) return;
  binderInitialized = true;

  const w = window as any;
  const apiBase = getApiBase();
  w.GAMEPAD_API_BASE = apiBase;
  w.GAMEPAD_SITE_URL = getSiteUrl();
  w.GAMEPAD_FORMAT_PLAYER_NAME = formatPlayerName;
  w.GAMEPAD_TRIGGER_SIGN_IN = triggerPlatformGoogleSignIn;

  const sync = (session?: any) => {
    const activeSession =
      session ||
      w.__SESSION_STATE__ ||
      (typeof w.SessionStore?.get === 'function' ? w.SessionStore.get() : undefined);
    hydrateDeclarativeProgress(activeSession);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      sync();
      startSharedCountdown();
    });
  } else {
    sync();
    startSharedCountdown();
  }

  window.addEventListener('gamepad-session-updated', (e: Event) => {
    const detail = (e as CustomEvent).detail;
    w.__SESSION_STATE__ = detail;
    sync(detail);
  });

  window.addEventListener('gamepad-auth-changed', () => sync());
}
