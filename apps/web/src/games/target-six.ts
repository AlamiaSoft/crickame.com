import {
  transitionLifecycleState,
  canAcceptGameplayCommands,
  isTerminalLifecycleState,
  buildShareText,
  scoreState,
  createInitialState,
  reduce,
  generatePuzzle,
  type GameLifecycleState,
  type TargetSixCommand,
  type TargetSixPuzzle,
  type TargetSixState,
  type TargetSixTile,
  type Operator,
  type Difficulty
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { presentSessionScoreOutcome, reportGameScore } from '../services/score-reporter';
import { getPlayerId, getApiBaseUrl } from '../services/storage';
import { ensurePlayAuthorized, initWalletUI } from '../components/wallet-modal';
import { mountDomStudioSlotHost } from '../services/studio-slot-runtime';

mountDomStudioSlotHost('target-six', '/puzzles/target-six');

const API = getApiBaseUrl();
const player = getPlayerId();

// DOM references
const targetValueEl = document.getElementById('target-value')!;
const parStepsEl = document.getElementById('par-steps')!;
const closestValueEl = document.getElementById('closest-value')!;
const distanceValueEl = document.getElementById('distance-value')!;
const formulaBarEl = document.getElementById('formula-bar')!;
const tilesGridEl = document.getElementById('tiles-grid')!;
const opsRowEl = document.getElementById('ops-row')!;
const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const btnRandomTarget = document.getElementById('btn-random-target') as HTMLButtonElement;
const btnSubmit = document.getElementById('btn-submit') as HTMLButtonElement;
const statusEl = document.getElementById('game-status')!;
const stepsHistoryEl = document.getElementById('steps-history')!;
const stepCountEl = document.getElementById('step-count')!;
const resultPanel = document.getElementById('game-result')!;
const resultTitleEl = document.getElementById('result-title')!;
const resultCopyEl = document.getElementById('result-copy')!;
const shareResultBtn = document.getElementById('share-result') as HTMLButtonElement;
const playNextTargetBtn = document.getElementById('play-next-target') as HTMLButtonElement;
const gameDateEl = document.getElementById('game-date')!;
const gameTierEl = document.getElementById('game-tier')!;
const chips = document.querySelectorAll<HTMLButtonElement>('.daily-flip-chip');
console.log('Target Six chips found:', chips.length);

let isPractice = false;
let currentDifficulty: Difficulty = 'medium';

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

function playTileSelect() {
  playTone(587.33, 'sine', 0.08, 0.12); // D5
}

function playOpSelect() {
  playTone(440, 'triangle', 0.09, 0.15); // A4
}

function playCombineChime() {
  const ctx = getAudio();
  if (!ctx) return;
  [523.25, 659.25, 783.99].forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 'sine', 0.14, 0.1), idx * 45);
  });
}

function playErrorBuzz() {
  const ctx = getAudio();
  if (!ctx) return;
  playTone(164.81, 'sawtooth', 0.18, 0.2); // E3
}

function playVictoryFanfare() {
  const ctx = getAudio();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 'triangle', 0.28, 0.2), idx * 100);
  });
}

// Game State Variables
let config: TargetSixPuzzle;
let state: TargetSixState;
let sessionId = '';
let lifecycleState: GameLifecycleState = 'loading';
let result: { score: number; durationSeconds: number; completedAt: string } | null = null;
let pageLoadTime = Date.now();

// Active selection
let selectedTileA: TargetSixTile | null = null;
let selectedOp: Operator | null = null;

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

function updateFormulaBar() {
  if (!selectedTileA) {
    formulaBarEl.textContent = 'Select first number';
    formulaBarEl.classList.remove('text-cyan-400', 'text-amber-300');
  } else if (!selectedOp) {
    formulaBarEl.textContent = `${selectedTileA.value} ... select operator (+ − × ÷)`;
    formulaBarEl.classList.add('text-cyan-400');
    formulaBarEl.classList.remove('text-amber-300');
  } else {
    const glyph = selectedOp === '*' ? '×' : selectedOp === '/' ? '÷' : selectedOp === '-' ? '−' : '+';
    formulaBarEl.textContent = `${selectedTileA.value} ${glyph} ... select second number`;
    formulaBarEl.classList.add('text-amber-300');
  }
}

function renderStepsHistory() {
  stepsHistoryEl.replaceChildren();
  if (!state.steps.length) {
    const p = document.createElement('p');
    p.className = 'text-sm text-slate-400 text-center py-4';
    p.textContent = 'No calculations yet. Pick two numbers and an operator to begin.';
    stepsHistoryEl.appendChild(p);
    stepCountEl.textContent = '0 STEPS';
    return;
  }

  stepCountEl.textContent = `${state.steps.length} STEP${state.steps.length === 1 ? '' : 'S'}`;
  state.steps.forEach((step, index) => {
    const item = document.createElement('div');
    item.className = 'target-six-step-item motion-fade-in';
    const glyph = step.op === '*' ? '×' : step.op === '/' ? '÷' : step.op === '-' ? '−' : '+';
    
    const calc = document.createElement('span');
    calc.className = 'target-six-step-calc';
    calc.textContent = `${index + 1}.  ${step.aValue} ${glyph} ${step.bValue}`;

    const res = document.createElement('span');
    res.className = 'target-six-step-res';
    res.textContent = `= ${step.result}`;

    item.append(calc, res);
    stepsHistoryEl.appendChild(item);
  });
  stepsHistoryEl.scrollTop = stepsHistoryEl.scrollHeight;
}

function render() {
  const terminal = isTerminalLifecycleState(lifecycleState) || state.status === 'finished';

  // Target Banner
  targetValueEl.textContent = String(state.target);
  parStepsEl.textContent = `Par: ${config.parSteps}`;
  closestValueEl.textContent = `Best: ${state.bestValue ?? '---'}`;
  distanceValueEl.textContent = `Diff: ${state.bestDistance === 0 ? '0 (Exact)' : state.bestDistance}`;

  // Numbers Grid
  tilesGridEl.replaceChildren();
  state.tiles.forEach((tile) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'target-six-tile';
    btn.textContent = String(tile.value);
    btn.setAttribute('aria-label', `Number ${tile.value}`);

    if (tile.value === state.target) {
      btn.classList.add('target-match');
    }
    if (selectedTileA && selectedTileA.id === tile.id) {
      btn.classList.add('selected');
    }

    if (terminal) {
      btn.disabled = true;
    } else {
      btn.addEventListener('click', () => handleTileClick(tile));
    }
    tilesGridEl.appendChild(btn);
  });

  // Operators
  const opButtons = opsRowEl.querySelectorAll<HTMLButtonElement>('.target-six-op-btn');
  opButtons.forEach((btn) => {
    const op = btn.dataset.op as Operator;
    btn.classList.toggle('selected', selectedOp === op);
    btn.disabled = terminal || !selectedTileA;
  });

  // Actions
  btnUndo.disabled = terminal || state.steps.length === 0;
  btnReset.disabled = terminal || state.steps.length === 0;
  btnSubmit.disabled = terminal;

  updateFormulaBar();
  renderStepsHistory();
}

function handleTileClick(tile: TargetSixTile) {
  if (!canAcceptGameplayCommands(lifecycleState) || state.status === 'finished') return;

  if (!selectedTileA) {
    // First tile selection
    selectedTileA = tile;
    playTileSelect();
    render();
  } else if (selectedTileA.id === tile.id) {
    // Deselect if clicking the same tile
    selectedTileA = null;
    selectedOp = null;
    playOpSelect();
    render();
  } else if (!selectedOp) {
    // Tile A was selected, but no operator yet: switch Tile A to this tile
    selectedTileA = tile;
    playTileSelect();
    render();
  } else {
    // Tile A and Operator are chosen: this is Tile B -> execute combination!
    const cmd: TargetSixCommand = {
      type: 'combine',
      a: selectedTileA.id,
      b: tile.id,
      op: selectedOp
    };
    selectedTileA = null;
    selectedOp = null;
    void executeCommand(cmd);
  }
}

function handleOpClick(op: Operator) {
  if (!canAcceptGameplayCommands(lifecycleState) || state.status === 'finished') return;
  if (!selectedTileA) {
    say('Select a number first before choosing an operator.', 'error');
    playErrorBuzz();
    return;
  }
  selectedOp = op;
  playOpSelect();
  render();
}

async function executeCommand(command: TargetSixCommand) {
  if (isPractice) {
    const outcome = reduce(state, command);
    if (!outcome.ok) {
      playErrorBuzz();
      render();
      say(outcome.message, 'error');
      return;
    }
    state = outcome.value;

    if (command.type === 'combine') {
      playCombineChime();
    } else {
      playOpSelect();
    }

    if (state.status === 'finished') {
      if (state.bestDistance === 0) {
        playVictoryFanfare();
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
        if (tr.accepted) lifecycleState = tr.state;
      } else {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_FAILED', reason: 'Submitted closest value' });
        if (tr.accepted) lifecycleState = tr.state;
      }
      render();
      showResult();
      const practiceScored = scoreState(state);
      void reportGameScore({
        gameId: 'target-six',
        rawScore: practiceScored.score,
        won: practiceScored.score > 0,
        mode: 'practice',
        durationSeconds: Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000)),
        mountEl: resultPanel,
      });
      say(state.bestDistance === 0 ? 'Target Reached Exactly!' : 'Puzzle Submitted.', 'success');
    } else {
      render();
      say('Calculation applied.');
    }
    return;
  }

  try {
    const data = await request(`/sessions/${sessionId}/command`, {
      method: 'POST',
      body: JSON.stringify({ command })
    });
    state = data.state;

    if (command.type === 'combine') {
      playCombineChime();
    } else {
      playOpSelect();
    }

    if (data.complete || state.status === 'finished') {
      if (state.bestDistance === 0) {
        playVictoryFanfare();
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
        if (tr.accepted) lifecycleState = tr.state;
      } else {
        const tr = transitionLifecycleState(lifecycleState, { type: 'SOLVE_FAILED', reason: 'Submitted closest value' });
        if (tr.accepted) lifecycleState = tr.state;
      }
      render();
      await complete();
    } else {
      render();
      say('Calculation applied.');
    }
  } catch (err) {
    playErrorBuzz();
    render();
    say(err instanceof Error ? err.message : 'Invalid operation', 'error');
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
      { gameId: 'target-six', rawScore: result?.score ?? scoreState(state).score, won: (result?.score ?? 0) > 0, mode: 'daily', durationSeconds },
      resultPanel
    );
    say(state.bestDistance === 0 ? 'Target Reached Exactly!' : 'Puzzle Submitted.', 'success');
  } catch (err) {
    say(err instanceof Error ? err.message : 'Could not save score', 'error');
  }
}

function showResult() {
  resultPanel.removeAttribute('hidden');
  resultPanel.classList.add('motion-success-reveal');
  const exact = state.bestDistance === 0;
  resultTitleEl.textContent = exact ? 'Target Reached Exactly!' : 'Puzzle Completed';

  const scored = scoreState(state);
  const scoreVal = result?.score ?? scored.score;
  const timeVal = result?.durationSeconds ?? Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));

  resultCopyEl.textContent = exact
    ? `Solved in ${state.steps.length} steps (Par ${config.parSteps}) · Score: ${scoreVal} pts · Time: ${timeVal}s`
    : `Closest reached: ${state.bestValue} (off by ${state.bestDistance}) · Score: ${scoreVal} pts · Time: ${timeVal}s`;
}

// Share Result Handler
shareResultBtn.addEventListener('click', async () => {
  const scored = scoreState(state);
  const label = isPractice ? `Practice ${currentDifficulty.toUpperCase()}` : `Daily ${config.date || ''}`.trim();
  const shareText = buildShareText(state, scored, { label });
  const shareUrl = `${getSiteUrl()}/puzzles/target-six`;
  const fullText = `${shareText}\n${shareUrl}`;

  try {
    if (navigator.share) {
      await navigator.share({ title: 'GAMEPAD.win Target Six', text: fullText });
    } else {
      await navigator.clipboard.writeText(fullText);
      say('Result copied to clipboard!', 'success');
    }
    window.CrickIQAnalytics?.track('game_shared', { game_id: 'target-six' });
  } catch {
    // User cancelled share
  }
});

// Event Listeners for Actions
btnUndo.addEventListener('click', () => {
  if (state.steps.length > 0) {
    selectedTileA = null;
    selectedOp = null;
    void executeCommand({ type: 'undo' });
  }
});

btnReset.addEventListener('click', () => {
  if (state.steps.length > 0) {
    selectedTileA = null;
    selectedOp = null;
    void executeCommand({ type: 'reset' });
  }
});

btnRandomTarget?.addEventListener('click', () => {
  void loadTargetSixPuzzle('practice', currentDifficulty);
});

playNextTargetBtn?.addEventListener('click', () => {
  void loadTargetSixPuzzle('practice', currentDifficulty);
});

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const mode = chip.dataset.mode === 'daily' ? 'daily' : 'practice';
    const diff = (chip.dataset.diff || 'medium') as Difficulty;
    console.log('[Target Six] Chip clicked:', chip.id, 'mode:', mode, 'diff:', diff);
    void loadTargetSixPuzzle(mode, diff);
  });
});

btnSubmit.addEventListener('click', () => {
  if (state.status !== 'finished') {
    selectedTileA = null;
    selectedOp = null;
    void executeCommand({ type: 'submit' });
  }
});

// Operator buttons click listener
opsRowEl.querySelectorAll<HTMLButtonElement>('.target-six-op-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const op = btn.dataset.op as Operator;
    if (op) handleOpClick(op);
  });
});

// Keyboard Navigation
window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (isTerminalLifecycleState(lifecycleState) || state.status === 'finished') return;

  if (e.key === 'Backspace' || (e.ctrlKey && e.key === 'z')) {
    e.preventDefault();
    if (selectedTileA || selectedOp) {
      selectedTileA = null;
      selectedOp = null;
      render();
    } else if (state.steps.length > 0) {
      void executeCommand({ type: 'undo' });
    }
  } else if (e.key === 'Escape') {
    selectedTileA = null;
    selectedOp = null;
    render();
  } else if (['+', '-', '*', '/'].includes(e.key)) {
    e.preventDefault();
    handleOpClick(e.key as Operator);
  } else if (/^[1-6]$/.test(e.key)) {
    const index = parseInt(e.key, 10) - 1;
    if (state.tiles[index]) {
      e.preventDefault();
      handleTileClick(state.tiles[index]);
    }
  }
});

async function loadTargetSixPuzzle(mode: 'daily' | 'practice', diff: Difficulty = currentDifficulty) {
  isPractice = mode === 'practice';
  currentDifficulty = diff;
  selectedTileA = null;
  selectedOp = null;
  result = null;
  pageLoadTime = Date.now();
  resultPanel.setAttribute('hidden', '');

  chips.forEach((c) => {
    if (c.dataset.mode === 'daily') {
      c.classList.toggle('active', !isPractice);
    } else {
      c.classList.toggle('active', isPractice && c.dataset.diff === diff);
    }
  });

  if (isPractice) {
    const auth = await ensurePlayAuthorized('target-six', 'practice');
    if (!auth.authorized) {
      chips.forEach((c) => {
        c.classList.toggle('active', c.dataset.mode === 'daily');
      });
      return;
    }

    const randomSeed = `practice-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
    try {
      const res = await fetch(`${API}/api/games/target-six/generate?difficulty=${diff}&seed=${randomSeed}`);
      if (res.ok) {
        const data = await res.json();
        config = data.challenge;
      } else {
        config = generatePuzzle({ seed: randomSeed, difficulty: diff });
      }
    } catch {
      config = generatePuzzle({ seed: randomSeed, difficulty: diff });
    }

    state = createInitialState(config);
    sessionId = 'practice';
    gameDateEl.textContent = `RANDOM · ${diff.toUpperCase()}`;
    gameTierEl.textContent = `TARGET: ${config.target} · PAR: ${config.parSteps}`;

    const tr = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_FRESH' });
    if (tr.accepted) lifecycleState = tr.state;
    render();
    say(`New random target: ${config.target}! Combine numbers using + − × ÷ to hit it.`);
    return;
  }

  // Daily Mode
  try {
    console.log('[Target Six] Fetching daily challenge...');
    const daily = await request('/target-six/daily');
    console.log('[Target Six] Received daily challenge:', daily.challenge?.target);
    config = daily.challenge;
    gameDateEl.textContent = `${config.date || 'TODAY'} · DAILY`;
    gameTierEl.textContent = `DIFFICULTY: ${config.difficulty.toUpperCase()}`;

    const session = await request('/target-six/sessions', { method: 'POST', body: '{}' });
    console.log('[Target Six] Received daily session state:', session.state?.target);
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

    say(`Today's target: ${config.target}. Combine numbers using + − × ÷ to hit it.`);
    window.CrickIQAnalytics?.track('game_viewed', { game_id: 'target-six' });
  } catch (err) {
    console.error('[Target Six] Daily load error:', err);
    say(err instanceof Error ? err.message : 'Unable to load Target Six puzzle', 'error');
  }
}

async function init() {
  initWalletUI();
  const urlParams = new URLSearchParams(window.location.search);
  const startRandom = urlParams.has('random') || urlParams.has('practice');
  const initialDiff = (urlParams.get('diff') as Difficulty) || 'medium';
  if (startRandom) {
    await loadTargetSixPuzzle('practice', initialDiff);
  } else {
    await loadTargetSixPuzzle('daily');
  }
}

void init();
