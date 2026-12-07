import {
  adultSound,
  haptics,
  juice,
  transitionLifecycleState,
  canAcceptGameplayCommands,
  isTerminalLifecycleState,
  type GameLifecycleState
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { getPlayerId, getApiBaseUrl } from '../services/storage';
import { bootPlatformBrandSkin } from '../services/brand-skin';
bootPlatformBrandSkin();

type Config = { id: string; date: string; rows: number; columns: number; mineCount: number };
type State = { revealed: number[]; flagged: number[]; clues: Record<string, number>; status: 'playing' | 'won' | 'lost' };
type Result = { score: number; durationSeconds: number; completedAt: string };

const API = getApiBaseUrl();
const player = getPlayerId();

const board = document.getElementById('minefield-board')!;
const status = document.getElementById('game-status')!;
const progress = document.getElementById('game-progress')!;
const mode = document.getElementById('minefield-mode') as HTMLButtonElement;
const resultPanel = document.getElementById('game-result')!;

let config: Config;
let state: State;
let sessionId = '';
let flagMode = false;
let lifecycleState: GameLifecycleState = 'loading';
let result: Result | null = null;
let pageLoadTime = Date.now();

function say(text: string, kind = '') {
  status.textContent = text;
  const motionClass = kind === 'error' ? 'motion-shake-feedback' : kind === 'success' ? 'motion-pop' : '';
  status.className = `puzzle-status ${kind} ${motionClass}`.trim();
}

async function request(path: string, init: RequestInit = {}) {
  const res = await fetch(API + '/api/games' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': player!,
      ...(init.headers || {})
    }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function command(cmd: { type: 'flag' | 'reveal'; cell: number }, originEl?: HTMLElement) {
  if (!canAcceptGameplayCommands(lifecycleState)) return;
  const prevRevealed = state.revealed.length;
  try {
    const data = await request('/sessions/' + sessionId + '/command', {
      method: 'POST',
      body: JSON.stringify({ command: cmd })
    });
    state = data.state;
    render();
    const revealedDelta = Math.max(0, state.revealed.length - prevRevealed);
    if (data.complete) {
      if (state.status === 'won') {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
        if (tr.accepted) lifecycleState = tr.state;
        juice.celebrate(board);
      } else {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_FAILED', reason: 'Mine triggered' });
        if (tr.accepted) lifecycleState = tr.state;
        adultSound.playExplosion();
        haptics.error();
        juice.shake(board, 0.95);
        juice.sparkOn(originEl ?? board, '#FF4D5A', 'BOOM!', 18);
      }
      await complete();
    } else if (cmd.type === 'flag') {
      adultSound.playFlagToggle();
      haptics.step();
    } else if (revealedDelta >= 4) {
      adultSound.playMatch();
      haptics.match();
      juice.sparkOn(originEl ?? board, '#22E58B', `+${revealedDelta} CLEAR!`, 12);
    } else {
      adultSound.playStep(Math.min(state.revealed.length % 8, 7));
      haptics.step();
    }
  } catch (err) {
    adultSound.playMismatch();
    juice.shake(board, 0.4);
    say(err instanceof Error ? err.message : 'Move failed', 'error');
  }
}

async function complete() {
  const durationSeconds = Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
  try {
    const data = await request('/sessions/' + sessionId + '/complete', {
      method: 'POST',
      body: JSON.stringify({ state, durationSeconds })
    });
    result = data.result;
    sessionStorage.removeItem('gamepad_session_cache');
    if (!isTerminalLifecycleState(lifecycleState)) {
      const tr = transitionLifecycleState(lifecycleState, {
        type: state.status === 'won' ? 'SOLVE_SUCCESS' : 'SOLVE_FAILED'
      });
      if (tr.accepted) lifecycleState = tr.state;
    }
    render();
    showResult();
    say('Challenge finished. Your result is saved.', 'success');
  } catch (err) {
    say(err instanceof Error ? err.message : 'Could not save result', 'error');
  }
}

function render() {
  board.replaceChildren();
  const total = config.rows * config.columns;
  const isTerminal = isTerminalLifecycleState(lifecycleState);

  for (let cell = 0; cell < total; cell++) {
    const btn = document.createElement('button');
    btn.className = 'mine-cell';
    btn.type = 'button';
    btn.setAttribute(
      'aria-label',
      state.flagged.includes(cell)
        ? 'Flagged cell ' + (cell + 1)
        : state.revealed.includes(cell)
          ? 'Revealed cell ' + (cell + 1)
          : 'Hidden cell ' + (cell + 1)
    );

    btn.textContent = state.clues[String(cell)] === undefined
      ? (state.flagged.includes(cell) ? '⚑' : '')
      : String(state.clues[String(cell)] || '');

    if (state.status === 'lost' && state.revealed.includes(cell) && state.clues[String(cell)] === undefined) {
      btn.textContent = '✹';
    }
    if (state.revealed.includes(cell)) btn.classList.add('revealed');
    if (state.flagged.includes(cell)) btn.classList.add('flagged');

    btn.disabled = isTerminal || state.revealed.includes(cell);
    btn.addEventListener('click', () => {
      juice.pop(btn);
      void command({ type: flagMode ? 'flag' : 'reveal', cell }, btn);
    });
    board.appendChild(btn);
  }
  progress.textContent = state.revealed.length + ' / ' + (total - config.mineCount) + ' SAFE';
}

function showResult() {
  resultPanel.removeAttribute('hidden');
  resultPanel.classList.add('motion-success-reveal');
  document.getElementById('result-title')!.textContent = state.status === 'won' ? 'Field cleared' : 'Mine triggered';
  document.getElementById('result-copy')!.textContent = state.status === 'won'
    ? 'Score ' + result?.score + ' · ' + result?.durationSeconds + ' seconds'
    : 'No score this time. Try the next daily board.';
}

mode.onclick = () => {
  flagMode = !flagMode;
  mode.textContent = 'Mode: ' + (flagMode ? 'Flag' : 'Reveal');
  adultSound.playFlagToggle();
  juice.pop(mode);
};

document.getElementById('share-result')!.addEventListener('click', async () => {
  const shareUrl = `${getSiteUrl()}/puzzles/sweepit`;
  const msg = 'GAMEPAD.win Minefield · ' + config.date + ' · ' + (state.status === 'won' ? 'Cleared' : 'Mine hit') + ' · ' + (result?.score || 0) + ' points\nCan you survive the minefield?';
  try {
    if (navigator.share) await navigator.share({ title: 'GAMEPAD.win Minefield', text: msg, url: shareUrl });
    else await navigator.clipboard.writeText(`${msg} ${shareUrl}`);
    window.CrickIQAnalytics?.track('game_shared', { game_id: 'minefield' });
  } catch { /* Share cancelled */ }
});

async function init() {
  try {
    const daily = await request('/minefield/daily');
    config = daily.challenge;
    document.getElementById('game-date')!.textContent = config.date + ' · DAILY';
    const session = await request('/minefield/sessions', { method: 'POST', body: '{}' });
    sessionId = session.sessionId;
    state = session.state;

    if (session.status === 'completed' && session.result) {
      state.status = session.result.status || 'won';
      result = session.result;
      const tr = transitionLifecycleState(lifecycleState, {
        type: 'HYDRATE_COMPLETED',
        won: state.status === 'won'
      });
      if (tr.accepted) lifecycleState = tr.state;
      showResult();
    } else {
      const tr = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_FRESH' });
      if (tr.accepted) lifecycleState = tr.state;
    }

    render();
    juice.staggerEnter(board, '.mine-cell', 14);
    say('Reveal safe cells. Avoid the mines.');
    if (state.status !== 'playing' && !isTerminalLifecycleState(lifecycleState)) {
      await complete();
    }
    window.CrickIQAnalytics?.track('game_viewed', { game_id: 'minefield' });
  } catch (err) {
    say(err instanceof Error ? err.message : 'Unable to load game', 'error');
  }
}

void init();
