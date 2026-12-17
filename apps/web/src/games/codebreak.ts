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
import { presentSessionScoreOutcome } from '../services/score-reporter';
import { getPlayerId, getApiBaseUrl } from '../services/storage';
import { bootPlatformBrandSkin } from '../services/brand-skin';
import { mountDomStudioSlotHost } from '../services/studio-slot-runtime';
bootPlatformBrandSkin();
mountDomStudioSlotHost('codebreak', '/puzzles/codebreak');

type Config = { id: string; date: string; length: number; symbols: string[]; maxAttempts: number };
type Guess = { value: string; exact: number; misplaced: number };
type State = { guesses: Guess[]; status: 'playing' | 'won' | 'lost' };
type Result = { score: number; durationSeconds: number; completedAt: string };

const API = getApiBaseUrl();
const player = getPlayerId();

const history = document.getElementById('codebreak-history')!;
const status = document.getElementById('game-status')!;
const progress = document.getElementById('game-progress')!;
const input = document.getElementById('codebreak-guess') as HTMLInputElement;
const form = document.getElementById('codebreak-form') as HTMLFormElement;
const resultPanel = document.getElementById('game-result')!;

let config: Config;
let state: State;
let sessionId = '';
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

function showResult() {
  resultPanel.removeAttribute('hidden');
  resultPanel.classList.add('motion-success-reveal');
  document.getElementById('result-title')!.textContent = state.status === 'won' ? 'Code cracked' : 'Out of attempts';
  document.getElementById('result-copy')!.textContent = state.status === 'won'
    ? 'Score ' + result?.score + ' · ' + result?.durationSeconds + ' seconds'
    : 'The code stays secret. Come back for tomorrow’s challenge.';
}

function render() {
  history.replaceChildren();
  state.guesses.forEach((g) => {
    const row = document.createElement('div');
    row.className = 'codebreak-row motion-fade-in';
    const code = document.createElement('span');
    code.className = 'codebreak-code';
    code.textContent = g.value.split('').join(' ');
    const clue = document.createElement('span');
    clue.className = 'codebreak-clue';
    clue.textContent = g.exact + ' exact · ' + g.misplaced + ' misplaced';
    row.append(code, clue);
    history.appendChild(row);
  });
  progress.textContent = (config.maxAttempts - state.guesses.length) + ' GUESSES LEFT';
  input.disabled = isTerminalLifecycleState(lifecycleState);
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
        type: state.status === 'won' ? 'SOLVE_SUCCESS' : 'SOLVE_FAILED',
        reason: state.status === 'won' ? undefined : 'Attempts exhausted'
      });
      if (tr.accepted) lifecycleState = tr.state;
    }
    render();
    showResult();
    if (state.status === 'won') {
      presentSessionScoreOutcome(
        data,
        { gameId: 'codebreak', rawScore: result?.score ?? 0, won: true, mode: 'daily', durationSeconds },
        document.getElementById('game-result')
      );
    }
    say('Challenge finished.', 'success');
  } catch (err) {
    say(err instanceof Error ? err.message : 'Could not save result', 'error');
  }
}

input.addEventListener('input', () => {
  if (input.value.length > 0) {
    adultSound.playVaultClick();
  }
});

// Tactile A–F symbol keypad buttons (mobile-first, alongside keyboard input)
document.querySelectorAll<HTMLButtonElement>('#codebreak-pegs button[data-peg]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const ch = btn.dataset.peg || '';
    if (ch && input.value.length < 4) {
      input.value = (input.value + ch).toUpperCase().slice(0, 4);
      adultSound.playVaultClick();
    }
  });
});
document.getElementById('codebreak-peg-back')?.addEventListener('click', () => {
  if (input.value.length > 0) {
    input.value = input.value.slice(0, -1);
    adultSound.playUiTap();
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!canAcceptGameplayCommands(lifecycleState)) return;
  if (state.status !== 'playing') {
    await complete();
    return;
  }
  const value = input.value.trim().toUpperCase();
  try {
    const data = await request('/sessions/' + sessionId + '/command', {
      method: 'POST',
      body: JSON.stringify({ command: { type: 'guess', value } })
    });
    state = data.state;
    input.value = '';
    if (data.complete) {
      if (state.status === 'won') {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
        if (tr.accepted) lifecycleState = tr.state;
        render();
        juice.celebrate(history);
      } else {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_FAILED', reason: 'Attempts exhausted' });
        if (tr.accepted) lifecycleState = tr.state;
        render();
        adultSound.playDefeat();
        juice.shake(history, 0.7);
      }
      await complete();
    } else {
      render();
      const latest = state.guesses[state.guesses.length - 1];
      const lastRow = history.lastElementChild as HTMLElement | null;
      if (latest && latest.exact > 0) {
        adultSound.playMatch();
        haptics.match();
        juice.pop(lastRow);
        juice.sparkOn(lastRow, '#22E58B', `${latest.exact} EXACT!`);
      } else {
        adultSound.playStep(state.guesses.length);
        haptics.step();
        juice.pop(lastRow);
      }
      say('Clues added. Think carefully.');
    }
  } catch (err) {
    adultSound.playMismatch();
    haptics.error();
    juice.shake(form, 0.55);
    say(err instanceof Error ? err.message : 'Guess rejected', 'error');
  }
});

document.getElementById('share-result')!.addEventListener('click', async () => {
  const shareUrl = `${getSiteUrl()}/codebreak`;
  const pattern = state.guesses.map((g) => '●'.repeat(g.exact) + '○'.repeat(g.misplaced)).join(' / ');
  const msg = 'GAMEPAD.win CodeBreak · ' + config.date + '\n' + pattern + '\nCan you crack it?';
  try {
    if (navigator.share) await navigator.share({ title: 'GAMEPAD.win CodeBreak', text: msg, url: shareUrl });
    else await navigator.clipboard.writeText(`${msg} ${shareUrl}`);
    window.CrickIQAnalytics?.track('game_shared', { game_id: 'codebreak' });
  } catch { /* Share cancelled */ }
});

async function init() {
  try {
    const daily = await request('/codebreak/daily');
    config = daily.challenge;
    document.getElementById('game-date')!.textContent = config.date + ' · DAILY';
    const session = await request('/codebreak/sessions', { method: 'POST', body: '{}' });
    sessionId = session.sessionId;
    state = session.state;

    if (session.status === 'completed' && session.result) {
      result = session.result;
      const tr = transitionLifecycleState(lifecycleState, {
        type: 'HYDRATE_COMPLETED',
        won: (session.result.score || 0) > 0
      });
      if (tr.accepted) lifecycleState = tr.state;
      render();
      showResult();
    } else {
      const tr = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_FRESH' });
      if (tr.accepted) lifecycleState = tr.state;
      render();
      if (state.status !== 'playing') {
        await complete();
      }
    }
    say('Guess the hidden four-symbol sequence.');
    window.CrickIQAnalytics?.track('game_viewed', { game_id: 'codebreak' });
  } catch (err) {
    say(err instanceof Error ? err.message : 'Unable to load game', 'error');
  }
}

void init();
