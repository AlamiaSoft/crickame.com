import {
  transitionLifecycleState,
  canAcceptGameplayCommands,
  isTerminalLifecycleState,
  buildWordLadderShareText,
  scoreWordLadderState,
  defaultWordGraph,
  distancesFrom,
  type GameLifecycleState,
  type WordLadderCommand,
  type WordLadderPuzzle,
  type WordLadderState
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { presentSessionScoreOutcome } from '../services/score-reporter';
import { getPlayerId, getApiBaseUrl } from '../services/storage';
import { mountDomStudioSlotHost } from '../services/studio-slot-runtime';

mountDomStudioSlotHost('word-ladder', '/puzzles/word-ladder');

const API = getApiBaseUrl();
const player = getPlayerId();

// DOM elements
const journeyStartEl = document.getElementById('journey-start')!;
const journeyTargetEl = document.getElementById('journey-target')!;
const parStepsEl = document.getElementById('par-steps')!;
const wordLenBadgeEl = document.getElementById('word-len-badge')!;
const distBadgeEl = document.getElementById('dist-badge')!;
const ladderRungsEl = document.getElementById('ladder-rungs')!;
const ladderFormEl = document.getElementById('ladder-form') as HTMLFormElement;
const wordInputEl = document.getElementById('word-input') as HTMLInputElement;
const btnUndoEl = document.getElementById('btn-undo') as HTMLButtonElement;
const btnResetEl = document.getElementById('btn-reset') as HTMLButtonElement;
const statusEl = document.getElementById('game-status')!;
const virtualKeyboardEl = document.getElementById('virtual-keyboard')!;
const resultPanelEl = document.getElementById('game-result')!;
const resultTitleEl = document.getElementById('result-title')!;
const resultCopyEl = document.getElementById('result-copy')!;
const shareResultBtn = document.getElementById('share-result') as HTMLButtonElement;
const gameDateEl = document.getElementById('game-date')!;
const gameTierEl = document.getElementById('game-tier')!;
const statStepsEl = document.getElementById('stat-steps')!;
const statParEl = document.getElementById('stat-par')!;
const statExtraEl = document.getElementById('stat-extra')!;
const statUndosEl = document.getElementById('stat-undos')!;
const starCountEl = document.getElementById('star-count')!;

// Audio Synthesis
let audioCtx: AudioContext | null = null;
function getAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) audioCtx = new AudioCtor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, type: OscillatorType, duration: number, gainVal = 0.15) {
  const ctx = getAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(gainVal, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function playKeyTap() {
  playTone(480, 'sine', 0.05, 0.08);
}

function playStepChime() {
  const ctx = getAudio();
  if (!ctx) return;
  [587.33, 783.99].forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 'sine', 0.12, 0.12), idx * 60);
  });
}

function playUndoSound() {
  playTone(320, 'triangle', 0.08, 0.1);
}

function playErrorBuzz() {
  playTone(164.81, 'sawtooth', 0.18, 0.2);
}

function playVictoryFanfare() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 'triangle', 0.28, 0.2), idx * 100);
  });
}

// Game State
let config: WordLadderPuzzle;
let state: WordLadderState;
let sessionId = '';
let lifecycleState: GameLifecycleState = 'loading';
let result: { score: number; durationSeconds: number; completedAt: string } | null = null;
const pageLoadTime = Date.now();

function say(text: string, kind = '') {
  statusEl.textContent = text;
  const motionClass = kind === 'error' ? 'motion-shake-feedback' : kind === 'success' ? 'motion-pop' : '';
  statusEl.className = `puzzle-status ${kind} ${motionClass}`.trim();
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

function renderRungs() {
  ladderRungsEl.replaceChildren();

  // Render visited path
  state.path.forEach((word, index) => {
    const rung = document.createElement('div');
    rung.className = 'word-ladder-rung motion-fade-in';
    if (index === 0) rung.classList.add('start-rung');
    if (index === state.path.length - 1 && state.status === 'finished') rung.classList.add('target-rung');
    if (index === state.path.length - 1 && state.status === 'playing') rung.classList.add('current-step');

    const prevWord = index > 0 ? state.path[index - 1] : null;

    word.split('').forEach((letter, i) => {
      const box = document.createElement('span');
      box.className = 'word-ladder-letter';
      box.textContent = letter.toUpperCase();
      if (prevWord && prevWord[i] !== letter) {
        box.classList.add('mutated');
      }
      rung.appendChild(box);
    });

    ladderRungsEl.appendChild(rung);
  });

  // If not yet finished, show target word placeholder rung at bottom
  if (state.status !== 'finished') {
    const targetRung = document.createElement('div');
    targetRung.className = 'word-ladder-rung target-rung opacity-60 border-dashed';
    targetRung.setAttribute('title', 'Target word to reach');

    state.target.split('').forEach((letter) => {
      const box = document.createElement('span');
      box.className = 'word-ladder-letter';
      box.textContent = letter.toUpperCase();
      targetRung.appendChild(box);
    });

    ladderRungsEl.appendChild(targetRung);
  }
}

function updateStats() {
  const stepsTaken = state.path.length - 1;
  const extraSteps = Math.max(0, stepsTaken - state.par);
  const scored = scoreWordLadderState(state);

  statStepsEl.textContent = String(stepsTaken);
  statParEl.textContent = String(state.par);
  statExtraEl.textContent = `+${extraSteps}`;
  statUndosEl.textContent = String(state.undos);
  starCountEl.textContent = '★'.repeat(scored.stars) + '☆'.repeat(Math.max(0, 3 - scored.stars));

  // Distance to target
  try {
    const currentWord = state.path[state.path.length - 1];
    if (currentWord) {
      const distMap = distancesFrom(defaultWordGraph, state.target);
      const dist = distMap.get(currentWord) ?? 0;
      distBadgeEl.textContent = `Dist: ${dist}`;
    } else {
      distBadgeEl.textContent = 'Dist: -';
    }
  } catch {
    distBadgeEl.textContent = 'Dist: -';
  }
}

function render() {
  const terminal = isTerminalLifecycleState(lifecycleState) || state.status === 'finished';

  journeyStartEl.textContent = state.start.toUpperCase();
  journeyTargetEl.textContent = state.target.toUpperCase();
  parStepsEl.textContent = `Par: ${state.par}`;
  wordLenBadgeEl.textContent = `${state.wordLength} Letters`;

  wordInputEl.maxLength = state.wordLength;
  wordInputEl.placeholder = `CHANGE 1 LETTER`;
  wordInputEl.disabled = terminal;
  btnUndoEl.disabled = terminal || state.path.length <= 1;
  btnResetEl.disabled = terminal || state.path.length <= 1;

  virtualKeyboardEl.querySelectorAll<HTMLButtonElement>('.word-ladder-key').forEach((btn) => {
    btn.disabled = terminal;
  });

  renderRungs();
  updateStats();
}

async function executeCommand(command: WordLadderCommand) {
  try {
    const data = await request(`/sessions/${sessionId}/command`, {
      method: 'POST',
      body: JSON.stringify({ command })
    });
    state = data.state;
    wordInputEl.value = '';

    if (command.type === 'step') {
      playStepChime();
    } else {
      playUndoSound();
    }

    if (data.complete || state.status === 'finished') {
      playVictoryFanfare();
      const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
      if (tr.accepted) lifecycleState = tr.state;
      render();
      await complete();
    } else {
      render();
      say('Step accepted! Keep climbing.');
    }
  } catch (err) {
    playErrorBuzz();
    wordInputEl.classList.add('motion-shake-feedback');
    setTimeout(() => wordInputEl.classList.remove('motion-shake-feedback'), 300);
    render();
    say(err instanceof Error ? err.message : 'Invalid word move', 'error');
  }
}

async function complete() {
  const durationSeconds = Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
  try {
    const data = await request(`/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ state, durationSeconds })
    });
    result = data.result;
    sessionStorage.removeItem('gamepad_session_cache');
    showResult();
    presentSessionScoreOutcome(
      data,
      { gameId: 'word-ladder-duel', rawScore: result?.score ?? scoreWordLadderState(state).score, won: true, mode: 'daily', durationSeconds },
      resultPanelEl
    );
    say('Ladder Complete!', 'success');
  } catch (err) {
    say(err instanceof Error ? err.message : 'Could not save score', 'error');
  }
}

function showResult() {
  resultPanelEl.removeAttribute('hidden');
  resultPanelEl.classList.add('motion-success-reveal');
  const scored = scoreWordLadderState(state);
  const scoreVal = result?.score ?? scored.score;
  const timeVal = result?.durationSeconds ?? Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
  const stepsTaken = state.path.length - 1;

  resultTitleEl.textContent = 'Ladder Completed!';
  resultCopyEl.textContent = `Climbed in ${stepsTaken} steps (Par ${state.par}) · Score: ${scoreVal} pts · Time: ${timeVal}s`;
}

// Share Result
shareResultBtn.addEventListener('click', async () => {
  const scored = scoreWordLadderState(state);
  const shareText = buildWordLadderShareText(defaultWordGraph, state, scored, { label: `Daily ${config.date || ''}`.trim() });
  const shareUrl = `${getSiteUrl()}/puzzles/word-ladder`;
  const fullText = `${shareText}\n${shareUrl}`;

  try {
    if (navigator.share) {
      await navigator.share({ title: 'GAMEPAD.win Word Ladder Duel', text: fullText });
    } else {
      await navigator.clipboard.writeText(fullText);
      say('Result copied to clipboard!', 'success');
    }
    window.CrickIQAnalytics?.track('game_shared', { game_id: 'word-ladder-duel' });
  } catch {
    // User cancelled share
  }
});

// Form submission
ladderFormEl.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!canAcceptGameplayCommands(lifecycleState) || state.status === 'finished') return;
  const word = wordInputEl.value.trim().toLowerCase();
  if (word) {
    void executeCommand({ type: 'step', word });
  }
});

// Action Buttons
btnUndoEl.addEventListener('click', () => {
  if (state.path.length > 1) {
    void executeCommand({ type: 'undo' });
  }
});

btnResetEl.addEventListener('click', () => {
  if (state.path.length > 1) {
    void executeCommand({ type: 'reset' });
  }
});

// Virtual Keyboard Listener
virtualKeyboardEl.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest('.word-ladder-key') as HTMLButtonElement | null;
  if (!target || isTerminalLifecycleState(lifecycleState) || state.status === 'finished') return;

  const key = target.dataset.key;
  if (!key) return;

  if (key === 'ENTER') {
    ladderFormEl.requestSubmit();
  } else if (key === 'BACKSPACE') {
    if (wordInputEl.value.length > 0) {
      wordInputEl.value = wordInputEl.value.slice(0, -1);
      playKeyTap();
    } else if (state.path.length > 1) {
      void executeCommand({ type: 'undo' });
    }
  } else {
    if (wordInputEl.value.length < state.wordLength) {
      wordInputEl.value += key.toUpperCase();
      playKeyTap();
    }
  }
});

// Physical Keyboard Listener
window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (isTerminalLifecycleState(lifecycleState) || state.status === 'finished') return;
  if (e.target === wordInputEl) return; // Native input handles its own keystrokes

  if (e.key === 'Backspace') {
    if (wordInputEl.value.length > 0) {
      wordInputEl.value = wordInputEl.value.slice(0, -1);
      playKeyTap();
    } else if (state.path.length > 1) {
      void executeCommand({ type: 'undo' });
    }
  } else if (e.key === 'Enter') {
    ladderFormEl.requestSubmit();
  } else if (/^[a-zA-Z]$/.test(e.key)) {
    if (wordInputEl.value.length < state.wordLength) {
      wordInputEl.value += e.key.toUpperCase();
      playKeyTap();
    }
  }
});

async function init() {
  try {
    const daily = await request('/word-ladder-duel/daily');
    config = daily.challenge;
    gameDateEl.textContent = `${config.date || 'TODAY'} · DAILY`;
    gameTierEl.textContent = `DIFFICULTY: ${config.difficulty.toUpperCase()}`;

    const session = await request('/word-ladder-duel/sessions', { method: 'POST', body: '{}' });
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
      if (state.status === 'finished') {
        await complete();
      }
    }

    say('Change one letter per step to climb toward the target word.');
    window.CrickIQAnalytics?.track('game_viewed', { game_id: 'word-ladder-duel' });
  } catch (err) {
    say(err instanceof Error ? err.message : 'Unable to load Word Ladder challenge', 'error');
  }
}

void init();
