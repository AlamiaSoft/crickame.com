import './styles.css';
import { generatePuzzle } from '../domain/generator';
import { applyGameCommand, createInitialState } from '../domain/rules';
import { evaluateGameScore } from '../domain/scoring';
import type {
  Difficulty,
  NumberStepsConfig,
  NumberStepsState,
  StepOperator,
} from '../domain/types';

let currentDifficulty: Difficulty = 'easy';
let currentConfig: NumberStepsConfig = generatePuzzle({ difficulty: currentDifficulty, seed: 'preview-seed-1' });
let currentState: NumberStepsState = createInitialState(currentConfig);

// DOM Elements
const puzzleIdEl = document.getElementById('puzzle-id')!;
const parDisplayEl = document.getElementById('par-display')!;
const currentValEl = document.getElementById('current-val')!;
const targetValEl = document.getElementById('target-val')!;
const movesBadgeEl = document.getElementById('moves-badge')!;
const distBadgeEl = document.getElementById('dist-badge')!;
const feedbackEl = document.getElementById('feedback')!;
const stepButtonsContainer = document.getElementById('step-buttons')!;
const historyListEl = document.getElementById('history-list')!;
const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const btnSubmit = document.getElementById('btn-submit') as HTMLButtonElement;
const resultContainer = document.getElementById('result-container')!;
const difficultyChips = document.querySelectorAll<HTMLButtonElement>('.chip');

function initGame(diff: Difficulty, seed?: string) {
  currentDifficulty = diff;
  currentConfig = generatePuzzle({
    difficulty: diff,
    seed: seed || `seed-${Date.now()}-${Math.random()}`,
  });
  currentState = createInitialState(currentConfig);
  feedbackEl.style.display = 'none';
  resultContainer.innerHTML = '';
  render();
}

function showFeedback(msg: string, type: 'error' | 'success') {
  feedbackEl.textContent = msg;
  feedbackEl.className = `feedback-banner ${type}`;
  feedbackEl.style.display = 'block';
  setTimeout(() => {
    feedbackEl.style.display = 'none';
  }, 2500);
}

function handleStep(op: StepOperator, value: number) {
  if (currentState.status === 'finished') return;

  const res = applyGameCommand(currentState, {
    type: 'step',
    op,
    value,
  }, currentConfig);

  if (!res.accepted) {
    showFeedback(res.reason || 'Invalid step', 'error');
    return;
  }

  currentState = res.state;
  render();

  if (res.complete && currentState.status === 'finished') {
    handleGameOver();
  }
}

function handleUndo() {
  const res = applyGameCommand(currentState, { type: 'undo' }, currentConfig);
  if (!res.accepted) {
    showFeedback(res.reason || 'Cannot undo', 'error');
    return;
  }
  currentState = res.state;
  render();
}

function handleReset() {
  const res = applyGameCommand(currentState, { type: 'reset' }, currentConfig);
  if (!res.accepted) {
    showFeedback(res.reason || 'Cannot reset', 'error');
    return;
  }
  currentState = res.state;
  render();
}

function handleSubmit() {
  const res = applyGameCommand(currentState, { type: 'submit' }, currentConfig);
  if (!res.accepted) {
    showFeedback(res.reason || 'Cannot submit', 'error');
    return;
  }
  currentState = res.state;
  render();
  handleGameOver();
}

function handleGameOver() {
  const scoreResult = evaluateGameScore(currentState, currentConfig);
  const isWin = currentState.finishedBy === 'exact';
  const starsStr = '★'.repeat(scoreResult.stars) + '☆'.repeat(3 - scoreResult.stars);

  resultContainer.innerHTML = `
    <div class="result-card">
      <h2>${isWin ? '🎉 Target Reached!' : '🏁 Game Over'}</h2>
      <p>${isWin ? `You hit the target in ${currentState.moves.length} moves! (Par was ${currentConfig.parMoves})` : `Closest reached: ${currentState.bestDistance} away from target.`}</p>
      <div style="font-size: 1.8rem; color: var(--warning); margin-bottom: 8px;">${starsStr}</div>
      <div style="font-family: var(--font-mono); font-size: 1.2rem; font-weight: 800; color: var(--primary); margin-bottom: 12px;">${scoreResult.rawScore} PTS</div>
      <button class="action-btn submit" id="btn-play-again" style="width: 100%;">Play Next Puzzle</button>
    </div>
  `;

  document.getElementById('btn-play-again')?.addEventListener('click', () => {
    initGame(currentDifficulty);
  });
}

function render() {
  // Update header and meta
  puzzleIdEl.textContent = `ID: #${currentConfig.id}`;
  parDisplayEl.textContent = `Par: ${currentConfig.parMoves} moves`;

  // Update board values
  currentValEl.textContent = String(currentState.currentValue);
  targetValEl.textContent = String(currentConfig.targetNumber);

  if (currentState.currentValue === currentConfig.targetNumber) {
    currentValEl.className = 'value-num success';
  } else {
    currentValEl.className = 'value-num current';
  }

  const movesCount = currentState.moves.length;
  movesBadgeEl.textContent = `Moves: ${movesCount} / ${currentConfig.maxMoves}`;
  const dist = Math.abs(currentState.currentValue - currentConfig.targetNumber);
  distBadgeEl.textContent = `Distance: ${dist}`;

  // Update step buttons
  stepButtonsContainer.innerHTML = '';
  const isFinished = currentState.status === 'finished';
  const remainingMoves = currentConfig.maxMoves - currentState.moves.length;

  for (const stepSize of currentConfig.stepValues) {
    // Add button
    const plusBtn = document.createElement('button');
    plusBtn.className = 'step-btn';
    plusBtn.textContent = `+${stepSize}`;
    plusBtn.disabled = isFinished || remainingMoves <= 0 || currentState.currentValue + stepSize > 999;
    plusBtn.addEventListener('click', () => handleStep('+', stepSize));
    stepButtonsContainer.appendChild(plusBtn);

    // Subtract button
    const minusBtn = document.createElement('button');
    minusBtn.className = 'step-btn';
    minusBtn.textContent = `-${stepSize}`;
    minusBtn.disabled = isFinished || remainingMoves <= 0 || currentState.currentValue - stepSize < 0;
    minusBtn.addEventListener('click', () => handleStep('-', stepSize));
    stepButtonsContainer.appendChild(minusBtn);
  }

  // Update Action Buttons
  btnUndo.disabled = isFinished || currentState.moves.length === 0;
  btnReset.disabled = isFinished || currentState.moves.length === 0;
  btnSubmit.disabled = isFinished;

  // Update History
  if (currentState.moves.length === 0) {
    historyListEl.innerHTML = `<span style="color: var(--text-muted); font-size: 0.8rem;">No moves taken yet</span>`;
  } else {
    historyListEl.innerHTML = '';
    for (let i = 0; i < currentState.moves.length; i++) {
      const m = currentState.moves[i];
      const item = document.createElement('span');
      item.className = 'history-item';
      item.textContent = `${i + 1}. ${m.op}${m.value} (${m.before}→${m.after})`;
      historyListEl.appendChild(item);
    }
  }
}

// Event Listeners
btnUndo.addEventListener('click', handleUndo);
btnReset.addEventListener('click', handleReset);
btnSubmit.addEventListener('click', handleSubmit);

difficultyChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    difficultyChips.forEach((c) => {
      c.classList.remove('active');
      c.setAttribute('aria-checked', 'false');
    });
    chip.classList.add('active');
    chip.setAttribute('aria-checked', 'true');
    const diff = chip.dataset.difficulty as Difficulty;
    initGame(diff);
  });
});

// Initial boot
initGame('easy', 'daily-2026-11-17');
