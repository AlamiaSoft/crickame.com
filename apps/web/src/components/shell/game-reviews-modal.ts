/**
 * GAMEPAD.win — Game Ratings & Reviews Modal
 *
 * Allows any visitor to read aggregated star breakdowns & reviews,
 * and allows Google-signed-in players to rate (1–5 stars) + post an optional 280-char review
 * either under their public player identity OR checked as "Post anonymously" (name & avatar hidden).
 */

import { getApiBase, isGoogleSignedIn, triggerPlatformGoogleSignIn } from '../../services/platform-state';

function escapeHtml(str: string): string {
  return (str || '').replace(/[&<>'"]/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch)
  );
}

function getPlayerId(): string {
  if (typeof localStorage === 'undefined') return '';
  return (
    localStorage.getItem('gamepad_player_id') ||
    localStorage.getItem('crickiq_player_id') ||
    ''
  );
}

interface ReviewItem {
  id: string;
  rating: number;
  reviewText: string | null;
  authorName: string;
  avatarUrl: string | null;
  isAnonymous: boolean;
  isMine: boolean;
  updatedAt: string;
}

interface ReviewsPayload {
  gameId: string;
  reviewsDisabled?: boolean;
  summary: {
    avgRating: number;
    ratingsCount: number;
    breakdown: Record<number, number>;
  };
  reviews: ReviewItem[];
  myReview: ReviewItem | null;
}

export function openGameReviewsModal(gameId: string, gameTitle?: string): void {
  if (typeof document === 'undefined') return;

  const existing = document.getElementById('gp-reviews-modal-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'gp-reviews-modal-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:10030;background:rgba(4,7,18,0.84);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:12px;font-family:"Inter",system-ui,sans-serif;';

  const close = () => overlay.remove();
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  let payload: ReviewsPayload | null = null;
  let sortMode: 'recent' | 'highest' | 'lowest' = 'recent';
  let selectedRating = 5;
  let draftText = '';
  let postAnonymously = false;
  let statusMsg = '';
  let loading = true;
  let submitting = false;

  const render = () => {
    const title = escapeHtml(gameTitle || gameId);
    const signedIn = isGoogleSignedIn();
    const avg = payload?.summary?.avgRating || 0;
    const count = payload?.summary?.ratingsCount || 0;
    const breakdown = payload?.summary?.breakdown || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    overlay.innerHTML = `
      <div role="dialog" aria-modal="true" aria-label="${title} Ratings & Reviews"
           style="width:100%;max-width:560px;max-height:90dvh;display:flex;flex-direction:column;background:#0F1733;border:1px solid rgba(255,255,255,0.14);border-radius:22px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.65);color:#F8FAFF;">
        <div style="padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div>
            <h2 style="margin:0;font-family:'Space Grotesk',sans-serif;font-size:19px;font-weight:800;">${title}</h2>
            <div style="font-size:12px;color:#94A3B8;margin-top:2px;">
              ${count > 0 ? `★ ${avg.toFixed(1)} average · ${count} rating${count === 1 ? '' : 's'}` : 'No ratings yet — be the first!'}
            </div>
          </div>
          <button type="button" id="gp-rev-close" aria-label="Close Reviews"
                  style="width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.06);color:#E2E8F0;font-size:18px;cursor:pointer;">✕</button>
        </div>

        <div style="flex:1;overflow-y:auto;padding:16px 20px;display:flex;flex-direction:column;gap:14px;">
          <!-- Rating Summary Breakdown -->
          <div style="display:flex;align-items:center;gap:16px;padding:12px 14px;border-radius:14px;background:rgba(7,11,30,0.55);border:1px solid rgba(255,255,255,0.08);">
            <div style="text-align:center;min-width:74px;">
              <div style="font-size:30px;font-weight:800;font-family:'Space Grotesk',sans-serif;color:#FFC21C;line-height:1;">${count > 0 ? avg.toFixed(1) : '—'}</div>
              <div style="font-size:11px;color:#94A3B8;margin-top:4px;">out of 5</div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;gap:4px;">
              ${[5, 4, 3, 2, 1].map((s) => {
                const c = breakdown[s] || 0;
                const pct = count > 0 ? Math.round((c / count) * 100) : 0;
                return `
                  <div style="display:flex;align-items:center;gap:8px;font-size:11px;color:#CBD5E1;">
                    <span style="width:20px;font-weight:700;">${s}★</span>
                    <div style="flex:1;height:6px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;">
                      <div style="width:${pct}%;height:100%;background:#FFC21C;border-radius:999px;"></div>
                    </div>
                    <span style="width:24px;text-align:right;color:#94A3B8;">${c}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Submit / Edit Review Box -->
          ${
            payload?.reviewsDisabled
              ? `<div style="padding:12px;border-radius:14px;background:rgba(255,255,255,0.04);font-size:12px;color:#CBD5E1;">Ratings &amp; text reviews are disabled for Kids Zone games.</div>`
              : signedIn
              ? `
              <form id="gp-rev-form" style="padding:14px;border-radius:14px;background:rgba(8,188,235,0.08);border:1px solid rgba(8,188,235,0.28);display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:12.5px;font-weight:700;color:#F8FAFF;">${payload?.myReview ? 'Update your rating' : 'Rate this game'}</span>
                  <div style="display:flex;align-items:center;gap:4px;">
                    ${[1, 2, 3, 4, 5].map((s) => `
                      <button type="button" data-star="${s}" aria-label="Rate ${s} stars"
                              style="width:32px;height:32px;border-radius:8px;border:none;background:${s <= selectedRating ? 'rgba(255,194,28,0.2)' : 'rgba(255,255,255,0.06)'};color:${s <= selectedRating ? '#FFC21C' : '#64748B'};font-size:18px;cursor:pointer;">★</button>
                    `).join('')}
                  </div>
                </div>
                <textarea id="gp-rev-text" maxlength="280" rows="2" placeholder="Optional short feedback (max 280 chars)..."
                          style="width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:#070B1E;color:#F8FAFF;font-size:12.5px;resize:vertical;">${escapeHtml(draftText)}</textarea>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <label style="display:inline-flex;align-items:center;gap:7px;font-size:12px;color:#CBD5E1;cursor:pointer;user-select:none;">
                    <input type="checkbox" id="gp-rev-anon" ${postAnonymously ? 'checked' : ''} style="width:15px;height:15px;accent-color:#08BCEB;cursor:pointer;" />
                    <span>Post anonymously (hide my name &amp; avatar)</span>
                  </label>
                  <button type="submit" ${submitting ? 'disabled' : ''}
                          style="height:36px;padding:0 16px;border-radius:10px;border:none;background:#08BCEB;color:#070B1E;font-weight:800;font-size:12.5px;cursor:pointer;">
                    ${submitting ? 'Saving…' : payload?.myReview ? 'Update Review' : 'Post Rating'}
                  </button>
                </div>
              </form>`
              : `
              <div style="padding:14px;border-radius:14px;background:rgba(255,194,28,0.08);border:1px solid rgba(255,194,28,0.3);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div style="flex:1;min-width:200px;">
                  <div style="font-size:13px;font-weight:700;color:#FFC21C;">Sign in with Google to rate</div>
                  <div style="font-size:11.5px;color:#CBD5E1;margin-top:2px;">Sign-in prevents spam — you can still check <strong>Post anonymously</strong> to hide your name publicly.</div>
                </div>
                <button type="button" id="gp-rev-signin"
                        style="height:36px;padding:0 14px;border-radius:10px;border:none;background:#FFC21C;color:#070B1E;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">
                  Sign In
                </button>
              </div>`
          }

          ${statusMsg ? `<div style="padding:8px 12px;border-radius:10px;background:rgba(34,229,139,0.12);color:#86EFAC;font-size:12px;font-weight:600;">${escapeHtml(statusMsg)}</div>` : ''}

          <!-- Reviews Feed Header -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:12px;font-weight:700;color:#94A3B8;text-transform:uppercase;letter-spacing:0.06em;">Player Feedback</span>
            <select id="gp-rev-sort" aria-label="Sort reviews"
                    style="height:30px;padding:0 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.14);background:#070B1E;color:#E2E8F0;font-size:12px;">
              <option value="recent" ${sortMode === 'recent' ? 'selected' : ''}>Most Recent</option>
              <option value="highest" ${sortMode === 'highest' ? 'selected' : ''}>Highest Rated</option>
              <option value="lowest" ${sortMode === 'lowest' ? 'selected' : ''}>Lowest Rated</option>
            </select>
          </div>

          ${
            loading
              ? `<div style="padding:20px;text-align:center;color:#94A3B8;font-size:12.5px;">Loading reviews…</div>`
              : !payload || payload.reviews.length === 0
              ? `<div style="padding:20px;text-align:center;color:#94A3B8;font-size:12.5px;">No written reviews yet.</div>`
              : `<div style="display:flex;flex-direction:column;gap:8px;">
                  ${payload.reviews.map((r) => `
                    <div style="padding:11px 13px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                          ${
                            r.avatarUrl && !r.isAnonymous
                              ? `<img src="${escapeHtml(r.avatarUrl)}" alt="" style="width:22px;height:22px;border-radius:999px;object-fit:cover;"/>`
                              : `<span style="width:22px;height:22px;border-radius:999px;background:rgba(148,163,184,0.2);display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:#CBD5E1;">${r.isAnonymous ? '🕶' : '★'}</span>`
                          }
                          <span style="font-size:12.5px;font-weight:700;color:#F8FAFF;truncate;">${escapeHtml(r.authorName)}</span>
                          ${r.isMine ? `<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(8,188,235,0.2);color:#67E8F9;font-weight:700;">You</span>` : ''}
                        </div>
                        <span style="color:#FFC21C;font-size:12px;letter-spacing:1px;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                      </div>
                      ${r.reviewText ? `<p style="margin:6px 0 0;font-size:12.5px;color:#CBD5E1;line-height:1.45;">${escapeHtml(r.reviewText)}</p>` : ''}
                    </div>
                  `).join('')}
                </div>`
          }
        </div>
      </div>
    `;

    overlay.querySelector('#gp-rev-close')?.addEventListener('click', close);
    overlay.querySelector('#gp-rev-signin')?.addEventListener('click', () => {
      triggerPlatformGoogleSignIn();
    });
    overlay.querySelector<HTMLSelectElement>('#gp-rev-sort')?.addEventListener('change', (e) => {
      sortMode = ((e.target as HTMLSelectElement).value as any) || 'recent';
      void fetchReviews();
    });
    overlay.querySelectorAll<HTMLButtonElement>('[data-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedRating = Number(btn.dataset.star) || 5;
        const txt = overlay.querySelector<HTMLTextAreaElement>('#gp-rev-text');
        const chk = overlay.querySelector<HTMLInputElement>('#gp-rev-anon');
        if (txt) draftText = txt.value;
        if (chk) postAnonymously = chk.checked;
        render();
      });
    });

    overlay.querySelector<HTMLFormElement>('#gp-rev-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitting) return;
      const txt = overlay.querySelector<HTMLTextAreaElement>('#gp-rev-text');
      const chk = overlay.querySelector<HTMLInputElement>('#gp-rev-anon');
      draftText = txt?.value || '';
      postAnonymously = Boolean(chk?.checked);
      submitting = true;
      render();
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Player-ID': getPlayerId(),
        };
        const token = typeof localStorage !== 'undefined' ? localStorage.getItem('gamepad_session_token') : null;
        if (token) headers['X-Session-Token'] = token;

        const res = await fetch(`${getApiBase()}/api/games/${encodeURIComponent(gameId)}/reviews`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            rating: selectedRating,
            reviewText: draftText,
            postAnonymously,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as any;
        if (res.ok && data.ok) {
          statusMsg = postAnonymously
            ? 'Feedback saved anonymously!'
            : 'Thank you! Your review has been published.';
          window.dispatchEvent(
            new CustomEvent('gamepad-review-updated', {
              detail: { gameId, summary: data.summary },
            })
          );
          await fetchReviews(false);
        } else if (res.status === 401) {
          triggerPlatformGoogleSignIn();
        } else {
          statusMsg = data?.error || 'Could not save review right now.';
        }
      } finally {
        submitting = false;
        render();
      }
    });
  };

  async function fetchReviews(initDraft = true) {
    loading = true;
    render();
    try {
      const headers: Record<string, string> = {
        'X-Player-ID': getPlayerId(),
      };
      const token = typeof localStorage !== 'undefined' ? localStorage.getItem('gamepad_session_token') : null;
      if (token) headers['X-Session-Token'] = token;

      const res = await fetch(
        `${getApiBase()}/api/games/${encodeURIComponent(gameId)}/reviews?sort=${sortMode}`,
        {
          credentials: 'include',
          headers,
        }
      );
      if (res.ok) {
        const data = (await res.json()) as ReviewsPayload;
        payload = data;
        if (initDraft && data.myReview) {
          selectedRating = data.myReview.rating;
          draftText = data.myReview.reviewText || '';
          postAnonymously = data.myReview.isAnonymous;
        }
      }
    } finally {
      loading = false;
      render();
    }
  }

  document.body.appendChild(overlay);
  void fetchReviews(true);
}

if (typeof window !== 'undefined') {
  (window as any).openGameReviewsModal = openGameReviewsModal;
}
