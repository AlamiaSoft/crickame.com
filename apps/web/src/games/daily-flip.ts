import {
  type DailyFlipBoardSize,
  type DailyFlipPuzzle,
  type DailyFlipState,
  buildDailyFlipShareText,
  createDailyFlip,
  generateDailyFlipPuzzle,
  parseBoardDimensions,
  scoreDailyFlipState,
  starsForDailyFlipScore,
} from '@crickiq/game-engine';
import { getPlayerId, getApiBaseUrl } from '../services/storage';

// --------------------------------------------------------------------------
// Web Audio Synthesizer
// --------------------------------------------------------------------------
class SoundEffects {
  private ctx: AudioContext | null = null;

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playFlip() {
    this.initCtx();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(540, this.ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch {}
  }

  playMatch() {
    this.initCtx();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // High bright chord
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);

        gain.gain.setValueAtTime(0.16, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.25);
      });
    } catch {}
  }

  playMismatch() {
    this.initCtx();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(160, this.ctx.currentTime + 0.16);

      gain.gain.setValueAtTime(0.14, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.16);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.16);
    } catch {}
  }

  playVictory() {
    this.initCtx();
    if (!this.ctx) return;
    try {
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx!.currentTime + i * 0.09);

        gain.gain.setValueAtTime(0.2, this.ctx!.currentTime + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx!.currentTime + i * 0.09 + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(this.ctx!.currentTime + i * 0.09);
        osc.stop(this.ctx!.currentTime + i * 0.09 + 0.35);
      });
    } catch {}
  }
}

const sfx = new SoundEffects();

// --------------------------------------------------------------------------
// Controller State
// --------------------------------------------------------------------------
const API_BASE = getApiBaseUrl();

let currentPuzzle: DailyFlipPuzzle | null = null;
let currentSize: DailyFlipBoardSize = '4x4';
let isDailyMode = true;
let isBoardLocked = false;
let startTime: number | null = null;
let timerInterval: number | null = null;
let firstFlippedCardIndex: number | null = null;
let currentSessionId: string | null = null;

let localState: DailyFlipState = {
  moves: 0,
  matchedPairsCount: 0,
  matchedCardIndices: [],
  faceUpCardIndices: [],
  flipsPerCard: {},
  isComplete: false,
  startedAt: null,
  completedAt: null,
  durationMs: 0,
};

// --------------------------------------------------------------------------
// DOM Elements
// --------------------------------------------------------------------------
const boardEl = document.getElementById('flip-board') as HTMLElement;
const dateEl = document.getElementById('game-date') as HTMLElement;
const sizeBadgeEl = document.getElementById('board-size-badge') as HTMLElement;
const statMovesEl = document.getElementById('stat-moves') as HTMLElement;
const statMatchedEl = document.getElementById('stat-matched') as HTMLElement;
const statTimerEl = document.getElementById('stat-timer') as HTMLElement;
const statStreakEl = document.getElementById('stat-streak') as HTMLElement;
const starsDisplayEl = document.getElementById('stars-display') as HTMLElement;

const btnDailyBoard = document.getElementById('btn-daily-board') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
const sizeChips = document.querySelectorAll<HTMLButtonElement>('.daily-flip-chip');

const gameResultEl = document.getElementById('game-result') as HTMLElement;
const resultTitleEl = document.getElementById('result-title') as HTMLElement;
const resultCopyEl = document.getElementById('result-copy') as HTMLElement;
const resultGridEl = document.getElementById('result-grid') as HTMLElement;
const btnShareResult = document.getElementById('share-result') as HTMLButtonElement;
const btnPlayAgain = document.getElementById('play-next') as HTMLButtonElement;

// --------------------------------------------------------------------------
// Formatting & Timer
// --------------------------------------------------------------------------
function formatSeconds(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function startTimer() {
  if (timerInterval) return;
  startTime = Date.now();
  localState.startedAt = startTime;
  timerInterval = window.setInterval(() => {
    if (!startTime || localState.isComplete) return;
    const elapsedSecs = Math.floor((Date.now() - startTime) / 1000);
    statTimerEl.textContent = formatSeconds(elapsedSecs);
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// --------------------------------------------------------------------------
// Streaks
// --------------------------------------------------------------------------
function getStreak(): number {
  try {
    const raw = localStorage.getItem('gamepad_daily_flip_streak');
    if (!raw) return 0;
    const data = JSON.parse(raw);
    return data.streak || 0;
  } catch {
    return 0;
  }
}

function recordStreakSuccess(dateStr: string) {
  try {
    const raw = localStorage.getItem('gamepad_daily_flip_streak');
    const data = raw ? JSON.parse(raw) : { lastDate: '', streak: 0 };
    const today = dateStr;

    if (data.lastDate === today) return; // already counted today

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const newStreak = data.lastDate === yesterday ? data.streak + 1 : 1;
    localStorage.setItem(
      'gamepad_daily_flip_streak',
      JSON.stringify({ lastDate: today, streak: newStreak }),
    );
    statStreakEl.textContent = String(newStreak);
  } catch {}
}

// --------------------------------------------------------------------------
// Render Board
// --------------------------------------------------------------------------
function renderBoard() {
  if (!currentPuzzle) return;

  boardEl.innerHTML = '';
  boardEl.style.setProperty('--cols', String(currentPuzzle.cols));

  currentPuzzle.cards.forEach((card, index) => {
    const cardBtn = document.createElement('button');
    cardBtn.type = 'button';
    cardBtn.className = 'daily-flip-card';
    cardBtn.dataset.index = String(index);
    cardBtn.setAttribute('aria-label', `Card ${index + 1}`);

    const isMatched = localState.matchedCardIndices.includes(index);
    const isFaceUp = localState.faceUpCardIndices.includes(index) || isMatched;

    if (isMatched) {
      cardBtn.classList.add('done');
    } else if (isFaceUp) {
      cardBtn.classList.add('up');
    }

    const backFace = document.createElement('span');
    backFace.className = 'daily-flip-face daily-flip-back';

    const frontFace = document.createElement('span');
    frontFace.className = 'daily-flip-face daily-flip-front';
    frontFace.textContent = card.symbol;

    cardBtn.appendChild(backFace);
    cardBtn.appendChild(frontFace);

    cardBtn.addEventListener('click', () => handleCardClick(index, cardBtn));
    boardEl.appendChild(cardBtn);
  });

  updateStatsView();
}

function updateStatsView() {
  if (!currentPuzzle) return;
  statMovesEl.textContent = String(localState.moves);
  statMatchedEl.textContent = `${localState.matchedPairsCount} / ${currentPuzzle.pairs}`;

  // Preview star rating
  if (localState.moves > 0) {
    const elapsedSecs = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0;
    const scoreObj = scoreDailyFlipState(
      {
        ...localState,
        isComplete: true,
        durationMs: elapsedSecs * 1000,
      },
      currentPuzzle.pairs,
    );
    const stars = starsForDailyFlipScore(scoreObj.rawScore);
    starsDisplayEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  } else {
    starsDisplayEl.textContent = '☆☆☆';
  }
}

// --------------------------------------------------------------------------
// Card Click & Flip Interaction
// --------------------------------------------------------------------------
function handleCardClick(index: number, cardEl: HTMLElement) {
  if (isBoardLocked || localState.isComplete || !currentPuzzle) return;
  if (localState.matchedCardIndices.includes(index)) return;
  if (localState.faceUpCardIndices.includes(index)) return;

  if (!startTime) {
    startTimer();
  }

  sfx.playFlip();

  // Record flip count for share card
  localState.flipsPerCard[index] = (localState.flipsPerCard[index] || 0) + 1;

  if (firstFlippedCardIndex === null) {
    // First card of pair
    firstFlippedCardIndex = index;
    localState.faceUpCardIndices = [index];
    cardEl.classList.add('up');
    return;
  }

  // Second card of pair
  const firstIndex = firstFlippedCardIndex;
  const firstCard = currentPuzzle.cards[firstIndex];
  const secondCard = currentPuzzle.cards[index];
  if (!firstCard || !secondCard) return;
  const firstEl = boardEl.querySelector(`[data-index="${firstIndex}"]`) as HTMLElement;

  firstFlippedCardIndex = null;
  localState.moves += 1;
  localState.faceUpCardIndices = [firstIndex, index];
  cardEl.classList.add('up');
  updateStatsView();

  const isMatch = firstCard.pairId === secondCard.pairId;

  if (isMatch) {
    sfx.playMatch();
    localState.matchedPairsCount += 1;
    localState.matchedCardIndices.push(firstIndex, index);
    localState.faceUpCardIndices = [];

    firstEl.classList.remove('up');
    firstEl.classList.add('done');
    cardEl.classList.remove('up');
    cardEl.classList.add('done');

    updateStatsView();

    if (localState.matchedPairsCount >= currentPuzzle.pairs) {
      handleVictory();
    }
  } else {
    // Mismatch
    sfx.playMismatch();
    isBoardLocked = true;
    firstEl.classList.add('shake');
    cardEl.classList.add('shake');

    setTimeout(() => {
      firstEl.classList.remove('up', 'shake');
      cardEl.classList.remove('up', 'shake');
      localState.faceUpCardIndices = [];
      isBoardLocked = false;
    }, 650);
  }
}

// --------------------------------------------------------------------------
// Victory & Score Handling
// --------------------------------------------------------------------------
async function handleVictory() {
  if (!currentPuzzle) return;
  stopTimer();

  const now = Date.now();
  localState.isComplete = true;
  localState.completedAt = now;
  localState.durationMs = startTime ? Math.max(0, now - startTime) : 0;

  sfx.playVictory();

  const scoreObj = scoreDailyFlipState(localState, currentPuzzle.pairs);
  const elapsedSecs = Math.max(1, scoreObj.durationSeconds);

  // Render visual grid
  const squares = currentPuzzle.cards.map((c) => {
    const flips = localState.flipsPerCard[c.index] || 0;
    if (flips <= 2) return '<span class="inline-block w-4 h-4 rounded-sm bg-[#18B957] m-0.5" title="Optimal"></span>';
    if (flips <= 4) return '<span class="inline-block w-4 h-4 rounded-sm bg-[#FFC21C] m-0.5" title="Moderate"></span>';
    return '<span class="inline-block w-4 h-4 rounded-sm bg-[#EF4444] m-0.5" title="High flips"></span>';
  });

  const lines: string[] = [];
  for (let r = 0; r < currentPuzzle.rows; r++) {
    const s = r * currentPuzzle.cols;
    lines.push(squares.slice(s, s + currentPuzzle.cols).join(''));
  }
  resultGridEl.innerHTML = lines.join('<br>');

  if (isDailyMode) {
    resultTitleEl.textContent = 'Daily Board Cleared!';
    resultCopyEl.textContent = `Excellent memory! Cleared in ${elapsedSecs}s with ${scoreObj.moves} moves · Score: ${scoreObj.rawScore} pts (${'★'.repeat(scoreObj.stars)}).`;
    recordStreakSuccess(currentPuzzle.date);

    // Submit session completion to API
    try {
      const playerId = getPlayerId();
      if (currentSessionId) {
        await fetch(`${API_BASE}/api/games/sessions/${encodeURIComponent(currentSessionId)}/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId,
          },
          body: JSON.stringify({
            state: localState,
            durationSeconds: elapsedSecs,
          }),
        });
      }
      sessionStorage.removeItem('gamepad_session_cache');
    } catch (err) {
      console.warn('[Daily Flip] Complete error:', err);
    }
  } else {
    resultTitleEl.textContent = 'Board Cleared!';
    resultCopyEl.textContent = `Custom ${currentPuzzle.size} board cleared in ${elapsedSecs}s with ${scoreObj.moves} moves · Score: ${scoreObj.rawScore} pts (${'★'.repeat(scoreObj.stars)}).`;
  }

  gameResultEl.removeAttribute('hidden');
  gameResultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// --------------------------------------------------------------------------
// Load Challenge
// --------------------------------------------------------------------------
async function loadPuzzle(size: DailyFlipBoardSize = currentSize, daily: boolean = true) {
  isDailyMode = daily;
  currentSize = size;
  currentSessionId = null;
  stopTimer();
  startTime = null;
  firstFlippedCardIndex = null;
  isBoardLocked = false;

  localState = {
    moves: 0,
    matchedPairsCount: 0,
    matchedCardIndices: [],
    faceUpCardIndices: [],
    flipsPerCard: {},
    isComplete: false,
    startedAt: null,
    completedAt: null,
    durationMs: 0,
  };

  statTimerEl.textContent = '00:00';
  statStreakEl.textContent = String(getStreak());
  gameResultEl.setAttribute('hidden', '');

  const todayStr = new Date().toISOString().slice(0, 10);
  dateEl.textContent = daily ? `TODAY'S BOARD (${todayStr})` : 'PRACTICE BOARD';
  const dims = parseBoardDimensions(size);
  sizeBadgeEl.textContent = `SIZE: ${dims.cols}×${dims.rows}`;

  // Update chip active classes
  sizeChips.forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.size === size);
  });

  try {
    if (daily && size === '4x4') {
      const res = await fetch(`${API_BASE}/api/games/daily-flip/daily`);
      if (res.ok) {
        const data = await res.json();
        currentPuzzle = data.challenge;
      } else {
        currentPuzzle = createDailyFlip(todayStr, size);
      }

      // Establish session
      try {
        const playerId = getPlayerId();
        const sessionRes = await fetch(`${API_BASE}/api/games/daily-flip/sessions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId,
          },
          body: '{}',
        });
        if (sessionRes.ok) {
          const sData = await sessionRes.json() as { sessionId: string; status: string; result?: any };
          currentSessionId = sData.sessionId;
        }
      } catch (err) {
        console.warn('[Daily Flip] Session start failed:', err);
      }
    } else {
      const res = await fetch(`${API_BASE}/api/games/daily-flip/generate?size=${size}`);
      if (res.ok) {
        const data = await res.json();
        currentPuzzle = data.challenge;
      } else {
        currentPuzzle = generateDailyFlipPuzzle({ size, date: todayStr });
      }
    }
  } catch {
    currentPuzzle = daily
      ? createDailyFlip(todayStr, size)
      : generateDailyFlipPuzzle({ size, date: todayStr });
  }

  renderBoard();
}

// --------------------------------------------------------------------------
// Event Listeners
// --------------------------------------------------------------------------
sizeChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const size = (chip.dataset.size || '4x4') as DailyFlipBoardSize;
    loadPuzzle(size, false);
  });
});

btnDailyBoard?.addEventListener('click', () => {
  loadPuzzle('4x4', true);
});

btnRestart?.addEventListener('click', () => {
  loadPuzzle(currentSize, isDailyMode);
});

btnPlayAgain?.addEventListener('click', () => {
  gameResultEl.setAttribute('hidden', '');
  loadPuzzle(currentSize, false);
});

btnShareResult?.addEventListener('click', async () => {
  if (!currentPuzzle) return;
  const scoreObj = scoreDailyFlipState(localState, currentPuzzle.pairs);
  const shareText = buildDailyFlipShareText({
    puzzle: currentPuzzle,
    state: localState,
    score: scoreObj,
  });

  if (navigator.share) {
    try {
      await navigator.share({ text: shareText });
      return;
    } catch {}
  }

  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(shareText);
      const originalText = btnShareResult.innerHTML;
      btnShareResult.innerHTML = '<span class="material-symbols-outlined text-[18px]">check</span> Copied!';
      setTimeout(() => {
        btnShareResult.innerHTML = originalText;
      }, 2000);
    } catch {}
  }
});

// --------------------------------------------------------------------------
// Initialization
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  loadPuzzle('4x4', true);
});
