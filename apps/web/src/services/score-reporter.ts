/**
 * GamePad Centralized Score Reporter & Google-Auth Persistence Prompt
 *
 * Single client bridge to `@crickiq/game-engine`'s Scoring SOT and `POST /api/scores/record`:
 * - Evaluates every run identically on the unified 0–1,000 puzzle / unbounded arcade & 5-star scale.
 * - Persists to D1 Leaderboards, Personal Bests, Unified Coins & Weekly XP ONLY when signed in via Google Auth.
 * - For guests: displays a crisp non-blocking "Sign in with Google to save your score" prompt
 *   and queues the finished run in sessionStorage so signing in immediately saves it!
 */

import {
  evaluatePlatformScore,
  formatFiveStars,
  isKidsIsolatedGame,
  type CanonicalScoreEvaluation,
  type ScorePlayMode,
} from '@crickiq/game-engine';
import { getApiBaseUrl, getPlayerId } from './storage';

const ENV_GOOGLE_CLIENT_ID: string =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID) || '';
const PENDING_SCORE_KEY = 'gamepad_pending_score_record';
let resolvedGoogleClientId: string = ENV_GOOGLE_CLIENT_ID;

async function resolveGoogleClientId(): Promise<string> {
  if (resolvedGoogleClientId && resolvedGoogleClientId !== ENV_GOOGLE_CLIENT_ID) {
    return resolvedGoogleClientId;
  }
  // Prefer live Platform Admin / D1 config so changes take effect without redeploying frontend
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/config`);
    if (res.ok) {
      const data = (await res.json()) as { googleClientId?: string; googleAuthEnabled?: boolean };
      if (data.googleAuthEnabled === false) {
        return '';
      }
      if (data.googleClientId) {
        resolvedGoogleClientId = data.googleClientId;
        if (typeof window !== 'undefined') {
          (window as any).GAMEPAD_GOOGLE_CLIENT_ID = data.googleClientId;
        }
        return resolvedGoogleClientId;
      }
    }
  } catch {
    // fall through to build env fallback
  }
  if (typeof window !== 'undefined') {
    const w = window as any;
    const fromWindow = w.GAMEPAD_GOOGLE_CLIENT_ID || w.CRICKIQ_GOOGLE_CLIENT_ID || '';
    if (fromWindow) {
      resolvedGoogleClientId = fromWindow;
      return resolvedGoogleClientId;
    }
  }
  return ENV_GOOGLE_CLIENT_ID;
}

export interface ReportGameScoreInput {
  gameId: string;
  rawScore: number;
  won?: boolean;
  mode?: ScorePlayMode;
  difficulty?: 'easy' | 'medium' | 'hard';
  durationSeconds?: number;
  placement?: number;
  challengeDate?: string;
  idempotencyKey?: string;
  /** True for ranked/competitive submissions where coin multipliers must never apply */
  isRanked?: boolean;
  /** Signed gpr1. run attestation token obtained when run starts */
  runToken?: string;
  /** Optional DOM element inside a game's result card where the 5-star + Coins/Auth banner should mount */
  mountEl?: HTMLElement | null;
  /** Show a floating toast if no mountEl is provided (default true for adult games) */
  showToastFallback?: boolean;
}

export interface ReportGameScoreOutcome {
  persisted: boolean;
  requiresAuth: boolean;
  evaluation: CanonicalScoreEvaluation;
  isNewBest: boolean;
  personalBest: number;
  coinsAwarded: number;
  xpAwarded: number;
  sweepBonusAwarded: boolean;
  walletBalance?: number;
  rewardedRunsToday?: number;
  dailyRewardCap?: number;
  coinCapReached?: boolean;
}

function getSessionCoordinator(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).gamepadSession || (window as any).CrickIQSession || null;
}

/**
 * Synchronous 0ms optimistic preview using shared `@crickiq/game-engine` business rules
 * and the player's current session snapshot. Clearly an estimate until server reconciliation.
 */
export function previewGameScore(input: ReportGameScoreInput): CanonicalScoreEvaluation {
  const coordinator = getSessionCoordinator();
  const snap = coordinator?.getEconomySnapshot?.() || { activePasses: [], dailyRewardedArcadeRuns: 0 };
  const isRanked = Boolean(input.isRanked) || input.mode === 'daily';
  return evaluatePlatformScore({
    gameId: input.gameId,
    rawScore: input.rawScore,
    won: input.won,
    mode: input.mode,
    difficulty: input.difficulty,
    placement: input.placement,
    rewardedRunsToday: snap.dailyRewardedArcadeRuns ?? 0,
    activePasses: snap.activePasses ?? [],
    isRanked,
  });
}

export function isGoogleSignedIn(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return Boolean(localStorage.getItem('crickiq_google_sub'));
}

function getEffectivePlayerId(): string {
  if (typeof localStorage === 'undefined') return getPlayerId();
  return (
    localStorage.getItem('gamepad_player_id') ||
    localStorage.getItem('crickiq_player_id') ||
    getPlayerId()
  );
}

function getSessionHeaders(playerId: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Player-ID': playerId,
  };
  if (typeof localStorage !== 'undefined') {
    const token = localStorage.getItem('gamepad_session_token');
    if (token) headers['X-Session-Token'] = token;
  }
  return headers;
}

const activeRunCache = new Map<string, { runToken: string; startedAtMs: number }>();

/**
 * Starts run-duration tracking and requests a signed gpr1. runToken from `/api/scores/run/start` (`S14.1`).
 */
export async function startTrackedGameRun(
  gameId: string,
  mode: ScorePlayMode = 'daily'
): Promise<void> {
  if (!gameId || isKidsIsolatedGame(gameId)) return;
  const key = gameId.trim().toLowerCase();
  const startedAtMs = Date.now();
  activeRunCache.set(key, { runToken: '', startedAtMs });

  try {
    const apiBase = getApiBaseUrl();
    const playerId = getEffectivePlayerId();
    const res = await fetch(`${apiBase}/api/scores/run/start`, {
      method: 'POST',
      credentials: 'include',
      headers: getSessionHeaders(playerId),
      body: JSON.stringify({ gameId: key, mode }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { runToken?: string };
    const existing = activeRunCache.get(key);
    if (existing && existing.startedAtMs === startedAtMs && typeof data.runToken === 'string') {
      existing.runToken = data.runToken;
    }
  } catch {
    // Non-blocking fallback when offline
  }
}

let gsiLoadingPromise: Promise<void> | null = null;

async function handleCredentialFromScoreBanner(response: { credential?: string }): Promise<void> {
  if (!response?.credential) return;
  const apiBase = getApiBaseUrl();
  const playerId = getEffectivePlayerId();

  try {
    const res = await fetch(`${apiBase}/api/auth/google`, {
      method: 'POST',
      credentials: 'include',
      headers: getSessionHeaders(playerId),
      body: JSON.stringify({ credential: response.credential, playerId }),
    });
    if (!res.ok) return;

    const data = (await res.json()) as any;
    if (data.success && data.player) {
      if (data.sessionToken) {
        localStorage.setItem('gamepad_session_token', data.sessionToken);
      }
      if (data.player.id) {
        localStorage.setItem('crickiq_player_id', data.player.id);
        localStorage.setItem('gamepad_player_id', data.player.id);
      }
      localStorage.setItem('crickiq_google_sub', data.player.googleSub || '');
      localStorage.setItem('crickiq_player_email', data.player.email || '');
      localStorage.setItem('crickiq_player_nickname', data.player.nickname || '');
      localStorage.setItem('gamepad_player_nickname', data.player.nickname || '');
      if (data.player.avatarUrl) {
        localStorage.setItem('crickiq_player_avatar', data.player.avatarUrl);
      }
      if (data.stats) {
        localStorage.setItem('crickiq_streak', String(data.stats.currentStreak || 0));
      }

      window.dispatchEvent(new CustomEvent('gamepad-auth-changed', { detail: data }));
      window.dispatchEvent(new CustomEvent('crickiq-auth-changed', { detail: data }));

      // Automatically flush the pending score that triggered the sign-in prompt!
      await flushPendingScoreRecord();
    }
  } catch (err) {
    console.warn('[ScoreReporter] Google sign-in error:', err);
  }
}

export function ensureGoogleIdentityLoaded(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  const w = window as any;

  const initGsi = async () => {
    if (!w.google?.accounts?.id) return;
    if (w.__gpGsiInitialized) return;
    const clientId = await resolveGoogleClientId();
    if (!clientId) return;
    w.__gpGsiInitialized = true;
    const callback =
      typeof w.handleGoogleCredentialResponse === 'function'
        ? async (resp: { credential?: string }) => {
            await w.handleGoogleCredentialResponse(resp);
            await flushPendingScoreRecord();
          }
        : handleCredentialFromScoreBanner;

    try {
      w.google.accounts.id.initialize({
        client_id: clientId,
        callback,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
      });
    } catch {
      // ignore GSI init warning
    }
  };

  if (w.google?.accounts?.id) {
    return initGsi();
  }

  if (gsiLoadingPromise) return gsiLoadingPromise;

  gsiLoadingPromise = new Promise<void>((resolve) => {
    const existing = document.getElementById('google-gsi-client') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => {
        initGsi();
        resolve();
      });
      setTimeout(() => {
        initGsi();
        resolve();
      }, 1500);
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      initGsi();
      resolve();
    };
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });

  return gsiLoadingPromise;
}

export function renderGoogleSignInButton(targetEl: HTMLElement | null): void {
  if (!targetEl || typeof window === 'undefined') return;
  void ensureGoogleIdentityLoaded().then(() => {
    const w = window as any;
    if (w.google?.accounts?.id?.renderButton) {
      try {
        targetEl.innerHTML = '';
        w.google.accounts.id.renderButton(targetEl, {
          theme: 'filled_blue',
          size: 'medium',
          type: 'standard',
          shape: 'pill',
          text: 'signin_with',
          logo_alignment: 'left',
          width: 240,
        });
      } catch {
        // keep fallback button
      }
    }
  });
}

function renderScoreWidgetHtml(outcome: ReportGameScoreOutcome): string {
  const { evaluation, persisted, requiresAuth, isNewBest, coinsAwarded, xpAwarded, sweepBonusAwarded } = outcome;
  const starsHtml = `<span style="color:#FFC21C;letter-spacing:2px;font-size:16px;" aria-label="${evaluation.stars} out of 5 stars">${formatFiveStars(evaluation.stars)}</span>`;

  if (persisted) {
    const pills: string[] = [];
    if (isNewBest) {
      pills.push('<span style="background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.45);padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;">NEW BEST</span>');
    }
    if (coinsAwarded > 0) {
      pills.push(`<span style="background:rgba(255,194,28,0.16);color:#FFC21C;border:1px solid rgba(255,194,28,0.4);padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;">+${coinsAwarded} Coins</span>`);
    }
    if (xpAwarded > 0) {
      pills.push(`<span style="background:rgba(8,188,235,0.16);color:#67e8f9;border:1px solid rgba(8,188,235,0.4);padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;">+${xpAwarded} XP</span>`);
    }
    if (sweepBonusAwarded) {
      pills.push('<span style="background:rgba(168,85,247,0.22);color:#e9d5ff;border:1px solid rgba(168,85,247,0.45);padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;">3-Game Sweep Bonus!</span>');
    }

    return `
      <div class="gp-score-sot-card" style="margin-top:10px;padding:10px 12px;border-radius:14px;background:rgba(11,23,66,0.92);border:1px solid rgba(8,188,235,0.35);text-align:center;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          ${starsHtml}
          <span style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;color:#F8FAFF;">${evaluation.canonicalScore.toLocaleString()} pts</span>
        </div>
        ${pills.length ? `<div style="display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;">${pills.join('')}</div>` : ''}
        <div style="font-size:11px;color:#86efac;margin-top:5px;">Score saved to your Google profile &amp; leaderboards</div>
      </div>
    `;
  }

  if (requiresAuth) {
    const potentialCoins = evaluation.coinsEarned > 0 ? `+${evaluation.coinsEarned} Coins` : '';
    const potentialXp = evaluation.xpEarned > 0 ? `+${evaluation.xpEarned} XP` : '';
    const rewardHint = [potentialCoins, potentialXp].filter(Boolean).join(' & ');

    return `
      <div class="gp-score-sot-card" style="margin-top:10px;padding:12px;border-radius:14px;background:linear-gradient(155deg,rgba(15,27,72,0.96),rgba(7,11,30,0.96));border:1px solid rgba(255,194,28,0.45);text-align:center;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          ${starsHtml}
          <span style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;color:#F8FAFF;">${evaluation.canonicalScore.toLocaleString()} pts</span>
        </div>
        <div style="font-size:12px;font-weight:700;color:#FFC21C;margin-bottom:4px;">Sign in with Google to save your score</div>
        <div style="font-size:11px;color:#CBD5E1;margin-bottom:10px;line-height:1.4;">
          Guest scores are not recorded.${rewardHint ? ` Sign in now to claim <strong>${rewardHint}</strong> &amp; join the Leaderboards!` : ' Sign in to track Personal Bests, Coins &amp; Leaderboards!'}
        </div>
        <div class="gp-score-gsi-slot" style="display:flex;justify-content:center;min-height:36px;">
          <button type="button" class="gp-score-gsi-fallback" style="display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border-radius:999px;background:#ffffff;color:#1f1f1f;font-size:12px;font-weight:700;border:none;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.35);">
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    `;
  }

  return '';
}

function wireAuthPromptButtons(root: HTMLElement): void {
  const gsiSlot = root.querySelector<HTMLElement>('.gp-score-gsi-slot');
  const fallbackBtn = root.querySelector<HTMLButtonElement>('.gp-score-gsi-fallback');
  if (fallbackBtn) {
    fallbackBtn.addEventListener('click', () => {
      const w = window as any;
      if (typeof w.triggerGoogleSignIn === 'function') {
        w.triggerGoogleSignIn();
      } else {
        void ensureGoogleIdentityLoaded().then(() => {
          w.google?.accounts?.id?.prompt?.();
        });
      }
    });
  }
  if (gsiSlot) {
    renderGoogleSignInButton(gsiSlot);
  }
}

export function mountScoreBanner(outcome: ReportGameScoreOutcome, mountEl?: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  const html = renderScoreWidgetHtml(outcome);
  if (!html) return;

  if (mountEl) {
    let slot = mountEl.querySelector<HTMLElement>('.gp-score-sot-slot');
    if (!slot) {
      slot = document.createElement('div');
      slot.className = 'gp-score-sot-slot';
      mountEl.appendChild(slot);
    }
    slot.innerHTML = html;
    wireAuthPromptButtons(slot);
    return;
  }

  // Floating dismissible bottom toast when no result-card mountEl is passed
  const existing = document.getElementById('gp-score-auth-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'gp-score-auth-toast';
  toast.style.cssText =
    'position:fixed;bottom:16px;left:50%;transform:translateX(-50%);width:min(92vw,390px);z-index:90;filter:drop-shadow(0 16px 32px rgba(0,0,0,0.6));';
  toast.innerHTML = `
    <div style="position:relative;">
      <button type="button" id="gp-score-toast-close" aria-label="Dismiss" style="position:absolute;top:16px;right:10px;width:24px;height:24px;border-radius:999px;background:rgba(255,255,255,0.1);border:none;color:#CBD5E1;cursor:pointer;font-size:14px;line-height:1;">×</button>
      ${html}
    </div>
  `;
  document.body.appendChild(toast);
  toast.querySelector('#gp-score-toast-close')?.addEventListener('click', () => toast.remove());
  wireAuthPromptButtons(toast);
}

/**
 * Evaluates a finished game run using the centralized Scoring SOT and persists via `/api/scores/record`
 * ONLY when signed in via Google Auth. Guests receive live 5-star feedback + Google Sign-In prompt.
 */
export async function reportGameScore(input: ReportGameScoreInput): Promise<ReportGameScoreOutcome> {
  const evaluation = evaluatePlatformScore({
    gameId: input.gameId,
    rawScore: input.rawScore,
    won: input.won,
    mode: input.mode,
    difficulty: input.difficulty,
    placement: input.placement,
  });

  // Kids Zone: strictly local 5-star feedback, never persists to adult API or prompts Google login
  if (isKidsIsolatedGame(input.gameId)) {
    return {
      persisted: false,
      requiresAuth: false,
      evaluation,
      isNewBest: false,
      personalBest: evaluation.canonicalScore,
      coinsAwarded: 0,
      xpAwarded: 0,
      sweepBonusAwarded: false,
    };
  }

  // Emit live score telemetry to parent TikTok feed player when embedded with ?feed=1
  if (typeof window !== 'undefined' && window.parent && window.parent !== window && new URLSearchParams(window.location.search).get('feed') === '1') {
    window.parent.postMessage(
      { source: 'juicekit', contractVersion: '1.0', gameId: input.gameId, type: 'score', data: { score: input.rawScore, won: Boolean(input.won) } },
      window.location.origin
    );
  }

  const shouldShowUi = Boolean(input.mountEl) || input.showToastFallback !== false;

  // Record immediate local daily completion marker so Home Hero ring updates right away
  if (typeof localStorage !== 'undefined' && (input.won ?? true) && input.mode !== 'practice') {
    try {
      const todayKey = input.challengeDate || new Date().toISOString().slice(0, 10);
      localStorage.setItem(`gamepad_puzzle_${input.gameId}_${todayKey}`, 'completed');
    } catch {
      // ignore storage quota
    }
  }

  // Guest check: do NOT hit persistence tables; queue run & prompt Google sign-in
  if (!isGoogleSignedIn()) {
    if (typeof sessionStorage !== 'undefined' && evaluation.canonicalScore > 0) {
      try {
        sessionStorage.setItem(
          PENDING_SCORE_KEY,
          JSON.stringify({
            gameId: input.gameId,
            rawScore: input.rawScore,
            won: input.won,
            mode: input.mode,
            difficulty: input.difficulty,
            durationSeconds: input.durationSeconds ?? 0,
            placement: input.placement,
            challengeDate: input.challengeDate,
            idempotencyKey: input.idempotencyKey || `pending_${input.gameId}_${Date.now()}`,
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }

    const guestOutcome: ReportGameScoreOutcome = {
      persisted: false,
      requiresAuth: true,
      evaluation,
      isNewBest: false,
      personalBest: evaluation.canonicalScore,
      coinsAwarded: 0,
      xpAwarded: 0,
      sweepBonusAwarded: false,
    };
    if (shouldShowUi) {
      mountScoreBanner(guestOutcome, input.mountEl);
    }
    return guestOutcome;
  }

  // Google-authenticated player: apply reversible optimistic delta, then reconcile authoritatively via D1
  const coordinator = getSessionCoordinator();
  const snap = coordinator?.getEconomySnapshot?.() || { activePasses: [], dailyRewardedArcadeRuns: 0 };
  const isRanked = Boolean(input.isRanked) || input.mode === 'daily';
  const optimisticEval = evaluatePlatformScore({
    gameId: input.gameId,
    rawScore: input.rawScore,
    won: input.won,
    mode: input.mode,
    difficulty: input.difficulty,
    placement: input.placement,
    rewardedRunsToday: snap.dailyRewardedArcadeRuns ?? 0,
    activePasses: snap.activePasses ?? [],
    isRanked,
  });

  const runIdempotencyKey =
    input.idempotencyKey ||
    (input.mode === 'daily'
      ? undefined
      : `run_${input.gameId}_${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`}`);
  const optimisticTxId = runIdempotencyKey || `opt_${input.gameId}_${Date.now()}`;

  if (optimisticEval.coinsEarned > 0 && coordinator?.applyOptimisticWalletDelta) {
    coordinator.applyOptimisticWalletDelta(optimisticTxId, optimisticEval.coinsEarned);
  }

  const trackedKey = input.gameId.trim().toLowerCase();
  const trackedRun = activeRunCache.get(trackedKey);
  if (trackedRun) {
    activeRunCache.delete(trackedKey);
  }
  const resolvedDuration =
    input.durationSeconds ??
    (trackedRun ? Math.max(1, Math.round((Date.now() - trackedRun.startedAtMs) / 1000)) : 0);
  const resolvedRunToken = input.runToken || (trackedRun?.runToken || undefined);

  try {
    const apiBase = getApiBaseUrl();
    const playerId = getEffectivePlayerId();
    const res = await fetch(`${apiBase}/api/scores/record`, {
      method: 'POST',
      credentials: 'include',
      headers: getSessionHeaders(playerId),
      body: JSON.stringify({
        gameId: input.gameId,
        rawScore: input.rawScore,
        won: input.won,
        mode: input.mode,
        difficulty: input.difficulty,
        durationSeconds: resolvedDuration,
        placement: input.placement,
        challengeDate: input.challengeDate,
        idempotencyKey: runIdempotencyKey,
        isRanked,
        runToken: resolvedRunToken,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as ReportGameScoreOutcome;
      if (data.persisted) {
        if (coordinator?.reconcileWallet) {
          coordinator.reconcileWallet(optimisticTxId, {
            balance: data.walletBalance,
            dailyRewardedArcadeRuns: data.rewardedRunsToday,
          });
        } else if (typeof data.walletBalance === 'number') {
          localStorage.setItem('gamepad_wallet_credits', String(data.walletBalance));
          window.dispatchEvent(
            new CustomEvent('gamepad-wallet-updated', { detail: { balance: data.walletBalance } })
          );
        }
      } else if (coordinator?.rollbackOptimisticWallet) {
        coordinator.rollbackOptimisticWallet(optimisticTxId);
      }
      if (shouldShowUi) {
        mountScoreBanner(data, input.mountEl);
      }
      return data;
    }
    coordinator?.rollbackOptimisticWallet?.(optimisticTxId);
    if (res.status === 401 && shouldShowUi) {
      mountScoreBanner(
        {
          persisted: false,
          requiresAuth: true,
          evaluation,
          isNewBest: false,
          personalBest: evaluation.canonicalScore,
          coinsAwarded: 0,
          xpAwarded: 0,
          sweepBonusAwarded: false,
        },
        input.mountEl
      );
    }
  } catch (err) {
    coordinator?.rollbackOptimisticWallet?.(optimisticTxId);
    console.warn('[ScoreReporter] Failed to persist score:', err);
  }

  return {
    persisted: false,
    requiresAuth: false,
    evaluation,
    isNewBest: false,
    personalBest: evaluation.canonicalScore,
    coinsAwarded: 0,
    xpAwarded: 0,
    sweepBonusAwarded: false,
  };
}

/**
 * Presents a server-returned `/api/games/sessions/:id/complete` SOT outcome (persisted or guest auth prompt)
 * and queues guest runs in sessionStorage so signing in with Google immediately saves them.
 */
export function presentSessionScoreOutcome(
  serverData: any,
  fallbackInput: Omit<ReportGameScoreInput, 'mountEl'>,
  mountEl?: HTMLElement | null
): void {
  const evaluation: CanonicalScoreEvaluation =
    serverData?.evaluation ||
    evaluatePlatformScore({
      gameId: fallbackInput.gameId,
      rawScore: fallbackInput.rawScore,
      won: fallbackInput.won,
      mode: fallbackInput.mode ?? 'daily',
      difficulty: fallbackInput.difficulty,
    });

  const persisted = Boolean(serverData?.persisted);
  const requiresAuth = Boolean(serverData?.requiresAuth) || (!persisted && !isGoogleSignedIn());

  if (requiresAuth && typeof sessionStorage !== 'undefined' && evaluation.canonicalScore > 0) {
    try {
      sessionStorage.setItem(
        PENDING_SCORE_KEY,
        JSON.stringify({
          ...fallbackInput,
          idempotencyKey: fallbackInput.idempotencyKey || `pending_${fallbackInput.gameId}_${Date.now()}`,
        })
      );
    } catch {
      // ignore
    }
  }

  if (persisted && typeof serverData?.walletBalance === 'number') {
    localStorage.setItem('gamepad_wallet_credits', String(serverData.walletBalance));
    window.dispatchEvent(
      new CustomEvent('gamepad-wallet-updated', { detail: { balance: serverData.walletBalance } })
    );
  }

  mountScoreBanner(
    {
      persisted,
      requiresAuth,
      evaluation,
      isNewBest: Boolean(serverData?.isNewBest),
      personalBest: Number(serverData?.personalBest ?? evaluation.canonicalScore),
      coinsAwarded: Number(serverData?.coinsAwarded ?? 0),
      xpAwarded: Number(serverData?.xpAwarded ?? 0),
      sweepBonusAwarded: Boolean(serverData?.sweepBonusAwarded),
      walletBalance: serverData?.walletBalance,
    },
    mountEl
  );
}

/**
 * Automatically flushes any queued guest score right after Google Sign-In completes!
 */
export async function flushPendingScoreRecord(): Promise<ReportGameScoreOutcome | null> {
  if (typeof sessionStorage === 'undefined' || !isGoogleSignedIn()) return null;
  const raw = sessionStorage.getItem(PENDING_SCORE_KEY);
  if (!raw) return null;

  try {
    sessionStorage.removeItem(PENDING_SCORE_KEY);
    const parsed = JSON.parse(raw) as ReportGameScoreInput;
    const outcome = await reportGameScore({ ...parsed, showToastFallback: true });
    const toast = document.getElementById('gp-score-auth-toast');
    if (toast && outcome.persisted) {
      setTimeout(() => toast.remove(), 4500);
    }
    return outcome;
  } catch {
    return null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('gamepad-auth-changed', () => {
    void flushPendingScoreRecord();
  });
}
