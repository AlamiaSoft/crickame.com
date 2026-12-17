import {
  applyNumberStepsCommand,
  buildNumberStepsShareText,
  createDailyNumberSteps,
  createInitialNumberStepsState,
  evaluateNumberStepsScore,
  generateNumberStepsPuzzle,
  toNumberStepsPublicChallenge,
  type Difficulty as NumberStepsDifficulty,
  type NumberStepsConfig,
  type NumberStepsPublicChallenge,
  type NumberStepsScore,
  type NumberStepsState,
  type NumberStepsStepOperator as StepOperator,
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { getApiBaseUrl, getPlayerId } from '../services/storage';
import { ensurePlayAuthorized, initWalletUI } from '../components/wallet-modal';
import { mountDomStudioSlotHost } from '../services/studio-slot-runtime';

mountDomStudioSlotHost('number-steps', '/puzzles/number-steps');

const API = getApiBaseUrl();
const player = getPlayerId();

// DOM references
const puzzleIdDisplayEl = document.getElementById('puzzle-id-display')!;
const parDisplayEl = document.getElementById('par-display')!;
const currentValDisplayEl = document.getElementById('current-val-display')!;
const targetValDisplayEl = document.getElementById('target-val-display')!;
const movesBadgeEl = document.getElementById('moves-badge')!;
const distBadgeEl = document.getElementById('dist-badge')!;
const stepButtonsGridEl = document.getElementById('step-buttons-grid')!;
const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const btnNewTarget = document.getElementById('btn-new-target') as HTMLButtonElement;
const btnSubmit = document.getElementById('btn-submit') as HTMLButtonElement;
const statusEl = document.getElementById('game-status')!;
const historyListEl = document.getElementById('history-list')!;
const resultPanel = document.getElementById('game-result')!;
const resultTitleEl = document.getElementById('result-title')!;
const resultCopyEl = document.getElementById('result-copy')!;
const resultStarsEl = document.getElementById('result-stars')!;
const resultPointsEl = document.getElementById('result-points')!;
const shareResultBtn = document.getElementById('share-result') as HTMLButtonElement;
const playAgainBtn = document.getElementById('play-again') as HTMLButtonElement;
const gameDateEl = document.getElementById('game-date')!;
const gameTierEl = document.getElementById('game-tier')!;
const chips = document.querySelectorAll<HTMLButtonElement>('.daily-flip-chip');

let isPractice = false;
let currentDifficulty: NumberStepsDifficulty = 'medium';
let currentConfig: NumberStepsConfig | null = null;
let currentState: NumberStepsState | null = null;
let currentScore: NumberStepsScore | null = null;
let currentSessionId: string | null = null;
let pageLoadTime = Date.now();

// Audio Synthesis
let audioCtx: AudioContext | null = null;
function getAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

function playStepSound() {
  playTone(523.25, 'sine', 0.08, 0.12); // C5
}

function playUndoSound() {
  playTone(392.0, 'sine', 0.1, 0.1); // G4
}

function playErrorBuzz() {
  playTone(164.81, 'sawtooth', 0.18, 0.2); // E3
}

function playWinFanfare() {
  const ctx = getAudio();
  if (!ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    setTimeout(() => playTone(freq, 'sine', 0.18, 0.12), idx * 80);
  });
}

function getTodayString(): string {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

// Fetch or generate puzzle
async function loadPuzzle(mode: 'daily' | 'practice', diff: NumberStepsDifficulty = 'medium') {
  isPractice = mode === 'practice';
  currentDifficulty = diff;
  currentSessionId = null;
  pageLoadTime = Date.now();
  resultPanel.hidden = true;
  statusEl.textContent = 'Loading challenge…';
  statusEl.className = 'puzzle-status text-[#aab7d4]';

  const today = getTodayString();
  gameDateEl.textContent = isPractice ? 'PRACTICE TARGET' : `DAILY · ${today}`;
  gameTierEl.textContent = `DIFFICULTY: ${diff.toUpperCase()}`;

  try {
    let challenge: NumberStepsPublicChallenge;

    if (isPractice) {
      statusEl.textContent = 'Checking practice allowance...';
      const auth = await ensurePlayAuthorized('number-steps', 'practice');
      if (!auth.authorized) {
        statusEl.textContent = 'Practice round requires credits. Top up to continue!';
        chips.forEach((c) => {
          c.classList.toggle('active', c.dataset.mode === 'daily');
        });
        isPractice = false;
        return;
      }
      if (auth.creditsDeducted && auth.creditsDeducted > 0) {
        statusEl.textContent = `Practice authorized (${auth.creditsDeducted} credits deducted).`;
      }

      const res = await fetch(`${API}/api/games/number-steps/generate?difficulty=${diff}&seed=practice-${Date.now()}`);
      if (res.ok) {
        const data = await res.json() as { challenge?: NumberStepsPublicChallenge } | NumberStepsPublicChallenge;
        challenge = 'challenge' in data ? (data.challenge as NumberStepsPublicChallenge) : (data as NumberStepsPublicChallenge);
      } else {
        const localCfg = generateNumberStepsPuzzle({ seed: `practice-${Date.now()}`, difficulty: diff });
        challenge = toNumberStepsPublicChallenge(localCfg);
      }
    } else {
      const res = await fetch(`${API}/api/games/number-steps/daily`);
      if (res.ok) {
        const data = await res.json() as { challenge?: NumberStepsPublicChallenge; sessionId?: string };
        challenge = data.challenge || (data as unknown as NumberStepsPublicChallenge);
      } else {
        challenge = createDailyNumberSteps(today);
      }

      // Establish session
      try {
        const sessionRes = await fetch(`${API}/api/games/number-steps/sessions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': player,
          },
          body: '{}',
        });
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json() as { sessionId: string; status: string; result?: any };
          currentSessionId = sessionData.sessionId;
        }
      } catch (err) {
        console.warn('[Number Steps] Session start failed:', err);
      }
    }

    currentConfig = {
      ...challenge,
      seed: challenge.seed || 'fallback-seed',
    };

    currentState = createInitialNumberStepsState(currentConfig);
    currentScore = null;
    statusEl.textContent = 'Tap any step button to add or subtract from your start value.';
    render();
  } catch (err) {
    console.error('Failed to load challenge, using local generator:', err);
    const localCfg = isPractice
      ? generateNumberStepsPuzzle({ seed: `practice-${Date.now()}`, difficulty: diff })
      : generateNumberStepsPuzzle({ seed: `daily-${today}`, difficulty: diff });
    currentConfig = localCfg;
    currentState = createInitialNumberStepsState(currentConfig);
    statusEl.textContent = 'Playing offline.';
    render();
  }
}

function handleStep(op: StepOperator, value: number) {
  if (!currentState || !currentConfig || currentState.status === 'finished') return;

  const res = applyNumberStepsCommand(currentState, { type: 'step', op, value }, currentConfig);
  if (!res.accepted) {
    playErrorBuzz();
    statusEl.textContent = res.reason || 'Invalid step';
    statusEl.className = 'puzzle-status text-red-400 font-bold';
    return;
  }

  playStepSound();
  currentState = res.state;
  statusEl.textContent = `Applied ${op}${value}. Current: ${currentState.currentValue}`;
  statusEl.className = 'puzzle-status text-[#aab7d4]';
  render();

  if (res.complete && currentState.status === 'finished') {
    handleGameOver();
  }
}

function handleUndo() {
  if (!currentState || !currentConfig || currentState.status === 'finished') return;

  const res = applyNumberStepsCommand(currentState, { type: 'undo' }, currentConfig);
  if (!res.accepted) {
    playErrorBuzz();
    statusEl.textContent = res.reason || 'Cannot undo';
    return;
  }

  playUndoSound();
  currentState = res.state;
  statusEl.textContent = 'Undid last step.';
  render();
}

function handleReset() {
  if (!currentState || !currentConfig || currentState.status === 'finished') return;

  const res = applyNumberStepsCommand(currentState, { type: 'reset' }, currentConfig);
  if (!res.accepted) return;

  playUndoSound();
  currentState = res.state;
  statusEl.textContent = 'Reset back to start number.';
  render();
}

function handleSubmit() {
  if (!currentState || !currentConfig || currentState.status === 'finished') return;

  const res = applyNumberStepsCommand(currentState, { type: 'submit' }, currentConfig);
  if (!res.accepted) return;

  currentState = res.state;
  render();
  handleGameOver();
}

function handleGameOver() {
  if (!currentState || !currentConfig) return;

  currentScore = evaluateNumberStepsScore(currentState, currentConfig);
  const isExact = currentState.finishedBy === 'exact';

  if (isExact) {
    playWinFanfare();
    resultTitleEl.textContent = 'Exact Target Reached!';
    resultCopyEl.textContent = `You reached ${currentConfig.targetNumber} in ${currentState.moves.length} moves! (Par was ${currentConfig.parMoves})`;
  } else {
    playTone(261.63, 'sine', 0.25, 0.12);
    resultTitleEl.textContent = 'Target Missed';
    resultCopyEl.textContent = `You finished ${currentState.bestDistance} away from the target in ${currentState.moves.length} moves.`;
  }

  const starsStr = '★'.repeat(currentScore.stars) + '☆'.repeat(3 - currentScore.stars);
  resultStarsEl.textContent = starsStr;
  resultPointsEl.textContent = `${currentScore.rawScore} PTS`;
  resultPanel.hidden = false;

  // Sync to session endpoint if daily
  if (!isPractice && currentSessionId) {
    const durationSeconds = Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
    void fetch(`${API}/api/games/sessions/${encodeURIComponent(currentSessionId)}/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': player,
      },
      body: JSON.stringify({
        state: currentState,
        durationSeconds,
      }),
    }).then(() => {
      sessionStorage.removeItem('gamepad_session_cache');
    }).catch((err) => {
      console.warn('[Number Steps] Complete error:', err);
    });
  }
}

function render() {
  if (!currentState || !currentConfig) return;

  puzzleIdDisplayEl.textContent = `ID: #${currentConfig.id}`;
  parDisplayEl.textContent = `Par: ${currentConfig.parMoves} moves`;

  currentValDisplayEl.textContent = String(currentState.currentValue);
  targetValDisplayEl.textContent = String(currentConfig.targetNumber);

  if (currentState.currentValue === currentConfig.targetNumber) {
    currentValDisplayEl.className = 'number-steps-num success';
  } else {
    currentValDisplayEl.className = 'number-steps-num current';
  }

  const movesCount = currentState.moves.length;
  movesBadgeEl.textContent = `Moves: ${movesCount} / ${currentConfig.maxMoves}`;
  const dist = Math.abs(currentState.currentValue - currentConfig.targetNumber);
  distBadgeEl.textContent = `Distance: ${dist}`;

  // Populate step buttons
  stepButtonsGridEl.innerHTML = '';
  const isFinished = currentState.status === 'finished';
  const remainingMoves = currentConfig.maxMoves - currentState.moves.length;

  for (const stepSize of currentConfig.stepValues) {
    // Add button
    const plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'number-steps-btn';
    plusBtn.textContent = `+${stepSize}`;
    plusBtn.disabled =
      isFinished ||
      remainingMoves <= 0 ||
      currentState.currentValue + stepSize > 999;
    plusBtn.addEventListener('click', () => handleStep('+', stepSize));
    stepButtonsGridEl.appendChild(plusBtn);

    // Subtract button
    const minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'number-steps-btn';
    minusBtn.textContent = `-${stepSize}`;
    minusBtn.disabled =
      isFinished ||
      remainingMoves <= 0 ||
      currentState.currentValue - stepSize < 0;
    minusBtn.addEventListener('click', () => handleStep('-', stepSize));
    stepButtonsGridEl.appendChild(minusBtn);
  }

  btnUndo.disabled = isFinished || currentState.moves.length === 0;
  btnReset.disabled = isFinished || currentState.moves.length === 0;
  btnSubmit.disabled = isFinished;

  // History list
  if (currentState.moves.length === 0) {
    historyListEl.innerHTML = '<span class="text-xs text-[#AAB7D4]">No moves taken yet</span>';
  } else {
    historyListEl.innerHTML = '';
    for (let i = 0; i < currentState.moves.length; i++) {
      const m = currentState.moves[i];
      if (!m) continue;
      const item = document.createElement('span');
      item.className = 'number-steps-history-item';
      item.textContent = `${i + 1}. ${m.op}${m.value} (${m.before}→${m.after})`;
      historyListEl.appendChild(item);
    }
  }
}

// Share Result handler
shareResultBtn?.addEventListener('click', async () => {
  if (!currentState || !currentConfig || !currentScore) return;

  const siteUrl = getSiteUrl();
  const label = isPractice
    ? `Practice (${currentDifficulty.toUpperCase()})`
    : `Daily ${getTodayString()}`;
  const shareText = buildNumberStepsShareText(currentState, currentScore, {
    label,
    url: `${siteUrl}/kids/number-steps`,
  });

  try {
    if (navigator.share) {
      await navigator.share({
        title: 'Number Steps on GAMEPAD.win',
        text: shareText,
      });
      return;
    }
  } catch {}

  try {
    await navigator.clipboard.writeText(shareText);
    shareResultBtn.textContent = '✓ Copied to Clipboard!';
    setTimeout(() => {
      shareResultBtn.innerHTML = '<span class="material-symbols-outlined text-[18px]">share</span> Share Result';
    }, 2500);
  } catch {
    alert(shareText);
  }
});

// Controls & listeners
btnUndo?.addEventListener('click', handleUndo);
btnReset?.addEventListener('click', handleReset);
btnSubmit?.addEventListener('click', handleSubmit);

btnNewTarget?.addEventListener('click', () => {
  void loadPuzzle(isPractice ? 'practice' : 'daily', currentDifficulty);
});

playAgainBtn?.addEventListener('click', () => {
  void loadPuzzle(isPractice ? 'practice' : 'daily', currentDifficulty);
});

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    chips.forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    const mode = (chip.dataset.mode || 'daily') as 'daily' | 'practice';
    const diff = (chip.dataset.diff || 'medium') as NumberStepsDifficulty;
    void loadPuzzle(mode, diff);
  });
});

// Boot initial puzzle & wallet
initWalletUI();
void loadPuzzle('daily', 'medium');
