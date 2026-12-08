/**
 * GAMEPAD.win — 1v1 Duels Controller (/duels)
 * Uses Centralized Game Catalog (`getDuelGames`) and Platform State (`getApiBase`, `getSiteUrl`):
 * - Fixes ReferenceError: API_BASE is not defined in Ghost Matchmaking
 * - Real working Active / Pending / Completed tab filtering
 * - Canonical /puzzles/<slug> URLs (no legacy .html paths or retired Minefield)
 */

import { getDuelGames, getGameById } from '@crickiq/game-engine';
import { getApiBase, getSiteUrl } from '../services/platform-state';

const DUEL_GAMES = getDuelGames();
let selectedGameId = DUEL_GAMES[0]?.id || 'gridlock';
let activeFilter: 'active' | 'pending' | 'completed' = 'active';
let cachedDuels: any[] = [];
let currentPlayerId = '';

function escapeHtml(str: string): string {
  return String(str || '').replace(/[&<>'"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] || ch));
}

function showToast(message: string): void {
  const toast = document.getElementById('duel-toast');
  const text = document.getElementById('duel-toast-text');
  if (!toast || !text) return;
  text.textContent = message;
  toast.classList.remove('opacity-0', 'scale-95');
  toast.classList.add('opacity-100', 'scale-100');
  window.setTimeout(() => {
    toast.classList.remove('opacity-100', 'scale-100');
    toast.classList.add('opacity-0', 'scale-95');
  }, 2400);
}

function canonicalRouteForGame(gameId: string): string {
  return getGameById(gameId)?.route || `/puzzles/${gameId}`;
}

function renderGamePicker(): void {
  const picker = document.getElementById('duel-game-picker');
  if (!picker) return;

  picker.innerHTML = DUEL_GAMES.map((g) => {
    const isActive = g.id === selectedGameId;
    const cls = isActive
      ? 'px-3.5 py-2 rounded-full bg-[#1769F5] text-white font-["Space_Grotesk"] text-xs font-bold shadow-md whitespace-nowrap cursor-pointer transition-all'
      : 'px-3.5 py-2 rounded-full bg-[#0B1742] border border-[#26365F] text-[#B4BEE0] hover:text-white font-["Space_Grotesk"] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors';
    return `<button type="button" data-game="${g.id}" class="${cls}">${escapeHtml(g.name)}</button>`;
  }).join('');

  picker.querySelectorAll<HTMLButtonElement>('button[data-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedGameId = btn.dataset.game || 'gridlock';
      renderGamePicker();
      document.getElementById('ghost-match-result')?.classList.add('hidden');
    });
  });
}

async function createChallenge(): Promise<{ code: string; shareUrl: string; shareText: string }> {
  const apiBase = getApiBase();
  const siteUrl = getSiteUrl();
  const playerId = localStorage.getItem('gamepad_player_id') || 'player_anon';
  const game = getGameById(selectedGameId);
  const gameName = game?.name || 'GridLock';

  try {
    const res = await fetch(`${apiBase}/api/challenges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId },
      body: JSON.stringify({
        gameId: selectedGameId,
        challengeDate: new Date().toISOString().split('T')[0],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const shareUrl = `${siteUrl}/duels?duel=${encodeURIComponent(data.code)}`;
      return {
        code: data.code,
        shareUrl,
        shareText: `Can you beat my score on today's ${gameName}? Play here: ${shareUrl}`,
      };
    }
  } catch (err) {
    console.warn('[Duels] Create challenge fallback:', err);
  }

  const fallbackCode = 'ch_' + Math.random().toString(36).substring(2, 8);
  const shareUrl = `${siteUrl}/duels?duel=${fallbackCode}`;
  return {
    code: fallbackCode,
    shareUrl,
    shareText: `Can you beat my score on today's ${gameName}? Play here: ${shareUrl}`,
  };
}

async function loadIncomingDuel(code: string): Promise<void> {
  const apiBase = getApiBase();
  try {
    const res = await fetch(`${apiBase}/api/challenges/${encodeURIComponent(code)}`);
    if (!res.ok) return;
    const data = await res.json();
    const banner = document.getElementById('incoming-duel-banner');
    const title = document.getElementById('incoming-duel-title');
    const desc = document.getElementById('incoming-duel-desc');
    const cta = document.getElementById('incoming-duel-cta') as HTMLAnchorElement | null;
    if (!banner || !title || !desc || !cta) return;

    const creator = data.creatorNickname || 'A friend';
    const gameName = getGameById(data.gameId || 'gridlock')?.name || 'GridLock';
    title.textContent = `${creator} challenged you to ${gameName}!`;
    desc.textContent = data.creatorScore
      ? `Target: ${data.creatorScore} pts in ${data.durationSeconds || 0}s on today's board.`
      : `Accept to race on today's identical ${gameName} board.`;
    cta.href = `${canonicalRouteForGame(data.gameId || 'gridlock')}?duel=${encodeURIComponent(code)}`;
    banner.classList.remove('hidden');
  } catch (err) {
    console.warn('[Duels] Failed to load incoming duel:', err);
  }
}

async function handleFindGhostRival(): Promise<void> {
  const apiBase = getApiBase();
  const playerId = localStorage.getItem('gamepad_player_id') || 'player_anon';
  const btn = document.getElementById('find-ghost-match-btn') as HTMLButtonElement | null;
  const btnText = document.getElementById('find-ghost-btn-text');
  const resultBox = document.getElementById('ghost-match-result');
  if (!btn || !resultBox) return;

  const game = getGameById(selectedGameId);
  const gameName = game?.name || 'GridLock';

  btn.disabled = true;
  if (btnText) btnText.textContent = 'Searching…';
  resultBox.classList.remove('hidden');
  resultBox.innerHTML = `<div class="py-2 text-center text-xs text-[#9FB0D9]">Finding a rival on today's ${escapeHtml(gameName)}…</div>`;

  try {
    const res = await fetch(`${apiBase}/api/matchmaking/find`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId },
      body: JSON.stringify({ gameId: selectedGameId }),
    });
    if (!res.ok) throw new Error('Matchmaking failed');
    const data = await res.json();

    if (data.status === 'matched' && data.opponent) {
      const opp = data.opponent;
      const duelUrl = `${canonicalRouteForGame(data.game_id || selectedGameId)}?duel=${encodeURIComponent(data.duel_code || data.match_id || '')}`;
      resultBox.innerHTML = `
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="font-bold text-white text-xs truncate">${escapeHtml(opp.nickname || 'Rival')}</div>
            <div class="text-[11px] text-[#9FB0D9]">${Number(opp.score || 0).toLocaleString()} pts · ${opp.duration_seconds || 0}s</div>
          </div>
          <a href="${duelUrl}" class="shrink-0 px-4 py-2 rounded-xl bg-[#1769F5] hover:bg-[#08BCEB] text-white font-['Space_Grotesk'] text-xs font-bold uppercase text-decoration-none">
            Race Now
          </a>
        </div>
      `;
    } else {
      const playUrl = canonicalRouteForGame(selectedGameId);
      resultBox.innerHTML = `
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs text-[#B4BEE0]">No rival solves yet on today's ${escapeHtml(gameName)}. Set the first target!</span>
          <a href="${playUrl}" class="shrink-0 px-3.5 py-2 rounded-xl bg-[#FFC857] text-[#0B1020] font-['Space_Grotesk'] text-xs font-bold uppercase text-decoration-none">
            Play
          </a>
        </div>
      `;
    }
  } catch {
    resultBox.innerHTML = `<div class="py-1 text-center text-rose-400 text-xs">Couldn't reach matchmaking right now. Try again shortly.</div>`;
  } finally {
    btn.disabled = false;
    if (btnText) btnText.textContent = 'Race a Rival';
  }
}

function renderFilteredDuels(): void {
  const container = document.getElementById('active-duels-container');
  if (!container) return;

  const filtered = cachedDuels.filter((d) => {
    if (activeFilter === 'completed') return d.status === 'completed';
    if (activeFilter === 'pending') return d.status === 'waiting' && d.creatorId === currentPlayerId;
    return d.status !== 'completed';
  });

  if (filtered.length === 0) {
    const emptyMsg =
      activeFilter === 'completed'
        ? 'No completed duels yet.'
        : activeFilter === 'pending'
          ? 'No pending invites waiting on friends.'
          : 'No active duels yet. Pick a puzzle above and invite a friend.';
    container.innerHTML = `
      <div class="p-6 rounded-2xl bg-[#141B33] border border-[#28376B]/80 text-center text-xs text-[#9FB0D9]">
        ${emptyMsg}
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((duel) => {
      const isCreator = duel.creatorId === currentPlayerId;
      const opponent = isCreator ? duel.opponentNickname || 'Waiting for friend' : duel.creatorNickname || 'Opponent';
      const gameName = getGameById(duel.gameId || 'gridlock')?.name || 'GridLock';
      const route = `${canonicalRouteForGame(duel.gameId || 'gridlock')}?duel=${encodeURIComponent(duel.code)}`;
      const actionHtml =
        duel.status === 'completed'
          ? `<span class="text-xs font-bold ${duel.winnerId === currentPlayerId ? 'text-emerald-400' : 'text-[#9FB0D9]'}">${duel.winnerId === currentPlayerId ? 'Won' : 'Finished'}</span>`
          : !isCreator
            ? `<a href="${route}" class="px-3.5 py-1.5 rounded-xl bg-[#1769F5] text-white text-xs font-bold text-decoration-none">Play</a>`
            : `<span class="text-xs text-[#9FB0D9]">Waiting</span>`;

      return `
        <div class="p-3.5 rounded-2xl bg-[#141B33] border border-[#28376B]/80 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="font-bold text-sm text-[#F8FAFF] truncate">${escapeHtml(opponent)}</div>
            <div class="text-xs text-[#9FB0D9]">${escapeHtml(gameName)} · Code ${escapeHtml(duel.code)}</div>
          </div>
          <div class="shrink-0">${actionHtml}</div>
        </div>
      `;
    })
    .join('');
}

function hydrateDuelsFromSession(session?: any): void {
  const duels = session?.player?.duels;
  if (!duels) return;
  currentPlayerId = session.player.id || '';
  cachedDuels = Array.isArray(duels.items) ? duels.items : [];

  const activeEl = document.getElementById('duels-active-count');
  if (activeEl) activeEl.textContent = String(duels.activeCount || 0);
  const recEl = document.getElementById('duels-record');
  if (recEl) recEl.textContent = `${duels.won || 0}-${duels.lost || 0}`;
  const wrEl = document.getElementById('duels-win-rate');
  if (wrEl) wrEl.textContent = `${duels.winRate || 0}% win rate`;

  renderFilteredDuels();
}

function bootDuelsHub(): void {
  renderGamePicker();

  document.getElementById('btn-share-whatsapp')?.addEventListener('click', async () => {
    showToast('Creating challenge link…');
    const data = await createChallenge();
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(data.shareText)}`, '_blank');
  });

  document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
    showToast('Creating challenge link…');
    const data = await createChallenge();
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(data.shareUrl).catch(() => {});
      showToast('Challenge link copied!');
    } else {
      showToast('Challenge link ready!');
    }
  });

  document.getElementById('find-ghost-match-btn')?.addEventListener('click', handleFindGhostRival);

  document.querySelectorAll<HTMLButtonElement>('[data-duel-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = (btn.dataset.duelTab as any) || 'active';
      document.querySelectorAll<HTMLButtonElement>('[data-duel-tab]').forEach((b) => {
        const isAct = b === btn;
        b.className = isAct
          ? 'px-3.5 py-1.5 rounded-full bg-[#F8FAFF] text-[#0B1020] font-["Space_Grotesk"] text-xs font-bold cursor-pointer'
          : 'px-3.5 py-1.5 rounded-full bg-[#1A2240] text-[#B4BEE0] hover:text-white font-["Space_Grotesk"] text-xs font-semibold cursor-pointer';
      });
      renderFilteredDuels();
    });
  });

  const incomingCode = new URLSearchParams(window.location.search).get('duel');
  if (incomingCode) loadIncomingDuel(incomingCode);

  hydrateDuelsFromSession((window as any).__SESSION_STATE__);
  window.addEventListener('gamepad-session-updated', (e: Event) => {
    hydrateDuelsFromSession((e as CustomEvent).detail);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootDuelsHub);
} else {
  bootDuelsHub();
}
