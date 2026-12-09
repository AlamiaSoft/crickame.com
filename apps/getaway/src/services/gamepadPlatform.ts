/**
 * Unified GamePad Platform Bridge for cards.gamepad.win (Bhabi Thulla & Rung)
 * Connects directly to https://api.gamepad.win for:
 *  - Centralized Google Auth (/api/auth/config, /api/auth/google)
 *  - Unified Scoring Engine & Weekly Leaderboards (/api/scores/record)
 */

export interface PlatformAuthState {
  signedIn: boolean;
  playerId: string;
  nickname: string | null;
  picture: string | null;
  googleSub: string | null;
}

export interface CardMatchScoreInput {
  gameId: 'bhaabi' | 'rung';
  won: boolean;
  placement?: number;
  rawScore?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  idempotencyKey?: string;
}

export interface CardMatchScoreOutcome {
  persisted: boolean;
  requiresAuth: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  canonicalScore?: number;
}

const KEY_PLAYER_ID = 'gamepad_player_id';
const KEY_GOOGLE_SUB = 'crickiq_google_sub';
const KEY_NICKNAME = 'gamepad_player_name';
const KEY_PICTURE = 'gamepad_player_picture';
const KEY_PENDING_SCORE = 'gamepad_cards_pending_score_v1';

export function getPlatformApiBase(): string {
  if (typeof window === 'undefined') return 'https://api.gamepad.win';
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return 'http://localhost:8787';
  }
  return 'https://api.gamepad.win';
}

export function getOrCreatePlayerId(): string {
  if (typeof localStorage === 'undefined') return 'guest_cards';
  let id =
    localStorage.getItem(KEY_PLAYER_ID) ||
    localStorage.getItem('crickiq_player_id');
  if (!id) {
    id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `gp_${crypto.randomUUID()}`
        : `gp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY_PLAYER_ID, id);
  }
  return id;
}

export function loadPlatformAuth(): PlatformAuthState {
  if (typeof localStorage === 'undefined') {
    return {
      signedIn: false,
      playerId: 'guest_cards',
      nickname: null,
      picture: null,
      googleSub: null,
    };
  }
  const googleSub = localStorage.getItem(KEY_GOOGLE_SUB);
  return {
    signedIn: Boolean(googleSub),
    playerId: getOrCreatePlayerId(),
    nickname: localStorage.getItem(KEY_NICKNAME),
    picture: localStorage.getItem(KEY_PICTURE),
    googleSub,
  };
}

export function signOutPlatform(): PlatformAuthState {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(KEY_GOOGLE_SUB);
    localStorage.removeItem(KEY_NICKNAME);
    localStorage.removeItem(KEY_PICTURE);
  }
  return loadPlatformAuth();
}

let gsiScriptPromise: Promise<void> | null = null;

function ensureGsiScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('GSI load failed')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('GSI load failed'));
    document.head.appendChild(script);
  });
  return gsiScriptPromise;
}

export async function recordCardMatchScore(
  input: CardMatchScoreInput
): Promise<CardMatchScoreOutcome> {
  const auth = loadPlatformAuth();
  const payload = {
    gameId: input.gameId,
    rawScore: input.rawScore ?? (input.won ? 1000 : 250),
    won: input.won,
    mode: 'match' as const,
    difficulty: input.difficulty ?? 'medium',
    durationSeconds: 0,
    placement: input.placement ?? (input.won ? 1 : 4),
    idempotencyKey:
      input.idempotencyKey ??
      `${input.gameId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };

  if (!auth.signedIn) {
    try {
      sessionStorage.setItem(KEY_PENDING_SCORE, JSON.stringify(payload));
    } catch {
      // ignore storage quota
    }
    return { persisted: false, requiresAuth: true, coinsAwarded: 0, xpAwarded: 0 };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Player-ID': auth.playerId,
    };
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('gamepad_session_token') : null;
    if (token) headers['X-Session-Token'] = token;

    const res = await fetch(`${getPlatformApiBase()}/api/scores/record`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = (await res.json()) as any;
      return {
        persisted: Boolean(data.persisted),
        requiresAuth: Boolean(data.requiresAuth),
        coinsAwarded: Number(data.coinsAwarded ?? 0),
        xpAwarded: Number(data.xpAwarded ?? 0),
        canonicalScore: data.evaluation?.canonicalScore,
      };
    }
  } catch (err) {
    console.warn('[GamePadPlatform] Score submit failed:', err);
  }

  return { persisted: false, requiresAuth: false, coinsAwarded: 0, xpAwarded: 0 };
}

async function flushPendingScore(): Promise<void> {
  if (typeof sessionStorage === 'undefined') return;
  const raw = sessionStorage.getItem(KEY_PENDING_SCORE);
  if (!raw) return;
  sessionStorage.removeItem(KEY_PENDING_SCORE);
  try {
    const payload = JSON.parse(raw) as CardMatchScoreInput;
    await recordCardMatchScore(payload);
  } catch {
    // ignore malformed pending payload
  }
}

export async function triggerGoogleSignIn(
  onAuthenticated: (auth: PlatformAuthState) => void
): Promise<void> {
  const apiBase = getPlatformApiBase();
  const cfgRes = await fetch(`${apiBase}/api/auth/config`);
  if (!cfgRes.ok) throw new Error('Unable to load Google Auth config');
  const cfg = (await cfgRes.json()) as { googleClientId?: string };
  if (!cfg.googleClientId) throw new Error('Google Sign-In is not configured');

  await ensureGsiScript();
  const gsi = (window as any).google?.accounts?.id;
  if (!gsi) throw new Error('Google Identity Services unavailable');

  const playerId = getOrCreatePlayerId();

  gsi.initialize({
    client_id: cfg.googleClientId,
    callback: async (response: { credential?: string }) => {
      if (!response?.credential) return;
      try {
        const res = await fetch(`${apiBase}/api/auth/google`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId,
          },
          body: JSON.stringify({ credential: response.credential, playerId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as any;
        if (data.success && data.player) {
          if (data.sessionToken) localStorage.setItem('gamepad_session_token', data.sessionToken);
          if (data.player.id) localStorage.setItem(KEY_PLAYER_ID, data.player.id);
          if (data.player.googleSub || data.player.google_sub) {
            localStorage.setItem(
              KEY_GOOGLE_SUB,
              data.player.googleSub || data.player.google_sub
            );
          }
          if (data.player.nickname) {
            localStorage.setItem(KEY_NICKNAME, data.player.nickname);
          }
          if (data.player.picture) {
            localStorage.setItem(KEY_PICTURE, data.player.picture);
          }
          await flushPendingScore();
          onAuthenticated(loadPlatformAuth());
        }
      } catch (err) {
        console.warn('[GamePadPlatform] Google Sign-In exchange failed:', err);
      }
    },
    use_fedcm_for_prompt: false,
  });

  // Render a temporary hidden container or prompt One Tap
  gsi.prompt((notification: any) => {
    if (
      notification?.isNotDisplayed?.() ||
      notification?.isSkippedMoment?.()
    ) {
      // Fallback: open a centered modal with Google's official button
      const existing = document.getElementById('gp-cards-gsi-modal');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'gp-cards-gsi-modal';
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
      overlay.innerHTML = `
        <div style="background:#111513;border:1px solid rgba(251,191,36,0.3);border-radius:16px;padding:24px;max-width:340px;width:100%;text-align:center;color:#f5f5f4;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
          <div style="font-size:17px;font-weight:700;margin-bottom:6px;">Sign in to GamePad</div>
          <div style="font-size:12px;color:#a8a29e;margin-bottom:16px;line-height:1.45;">Save your Bhabi Thulla &amp; Rung wins, coins, and weekly leaderboard rank across devices.</div>
          <div id="gp-cards-gsi-btn" style="display:flex;justify-content:center;min-height:42px;"></div>
          <button type="button" id="gp-cards-gsi-close" style="margin-top:14px;background:transparent;border:none;color:#a8a29e;font-size:12px;cursor:pointer;padding:6px 12px;">Cancel</button>
        </div>
      `;
      document.body.appendChild(overlay);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
      });
      overlay
        .querySelector('#gp-cards-gsi-close')
        ?.addEventListener('click', () => overlay.remove());

      const btnHost = overlay.querySelector<HTMLElement>('#gp-cards-gsi-btn');
      if (btnHost) {
        gsi.renderButton(btnHost, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 260,
        });
      }
    }
  });
}
