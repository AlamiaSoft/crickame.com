/**
 * Merge Rush: Interactive PWA Client
 * Implements GP-ADR-014 Focus Mode, pointer drag/tap gestures,
 * Web Audio sound synthesis, session hydration, and spoiler-free sharing.
 */

import {
  applyMergeRushMove,
  canMergeRushTiles,
  checkMergeRushProblem,
  findMergeRushHintStates,
  formatMergeRushShareGrid,
  generateMergeRushPuzzle,
  isMergeRushSolved,
  mergeRushCellLabel,
  type MergeRushDifficulty,
  type MergeRushGrid,
  type MergeRushMove,
  type MergeRushPuzzle,
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';

// Web Audio Synthesis Kit
class MergeRushAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public enabled: boolean = true;

  constructor() {
    this.enabled = localStorage.getItem('gpad_sound') !== 'off';
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted: boolean) {
    this.enabled = !muted;
    localStorage.setItem('gpad_sound', this.enabled ? 'on' : 'off');
  }

  tap() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  mergeChime(step: number = 1) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const baseFreq = 261.63; // C4
    const notes = [1, 1.25, 1.333, 1.5, 1.667, 2.0, 2.25, 2.5];
    const freq = baseFreq * (notes[step % notes.length] || 1);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.28);
  }

  stuck() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(75, this.ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  victory() {
    if (!this.enabled) return;
    [0, 4, 7, 12].forEach((interval, i) => {
      setTimeout(() => this.mergeChime(interval), i * 85);
    });
  }
}

const audio = new MergeRushAudio();

// Game State
let currentPuzzle: MergeRushPuzzle;
let currentGrid: MergeRushGrid;
let history: MergeRushMove[] = [];
let states: MergeRushGrid[] = [];
let mode: 'daily' | 'practice' = 'daily';
let difficulty: MergeRushDifficulty = 'medium';
let moveCount = 0;
let hintsUsed = 0;
let startTime = Date.now();
let timerInterval: number | null = null;
let selectedCell: number | null = null;
let isExiting = false;

// DOM Elements
const boardEl = document.getElementById('board') as HTMLDivElement;
const displayMode = document.getElementById('display-mode') as HTMLSpanElement;
const displayMoves = document.getElementById('display-moves') as HTMLSpanElement;
const displayTimer = document.getElementById('display-timer') as HTMLSpanElement;
const parDisplay = document.getElementById('par-display') as HTMLSpanElement;
const undoCount = document.getElementById('undo-count') as HTMLSpanElement;
const hintCount = document.getElementById('hint-count') as HTMLSpanElement;
const problemBanner = document.getElementById('problem-banner') as HTMLDivElement;
const problemText = document.getElementById('problem-text') as HTMLSpanElement;
const muteIcon = document.getElementById('mute-icon') as HTMLSpanElement;

// Modals
const exitModal = document.getElementById('exit-confirm-modal') as HTMLDialogElement;
const victoryModal = document.getElementById('victory-modal') as HTMLDialogElement;
const victoryMoves = document.getElementById('victory-moves') as HTMLParagraphElement;
const victoryTime = document.getElementById('victory-time') as HTMLParagraphElement;
const victoryFinalTile = document.getElementById('victory-final-tile') as HTMLParagraphElement;

function tierOf(v: number): number {
  return Math.floor(Math.log2(Math.max(1, v))) % 4;
}

function updateHUD() {
  displayMoves.textContent = `MOVES: ${moveCount}`;
  undoCount.textContent = String(history.length);
  hintCount.textContent = String(hintsUsed);
  if (parDisplay && currentPuzzle) {
    parDisplay.textContent = `Par: ${currentPuzzle.solution.length} moves`;
  }
}

function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  startTime = Date.now();
  timerInterval = window.setInterval(() => {
    const elapsedSec = Math.floor((Date.now() - startTime) / 1000);
    const mins = Math.floor(elapsedSec / 60);
    const secs = elapsedSec % 60;
    displayTimer.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function checkProblems() {
  const prob = checkMergeRushProblem({ rows: currentPuzzle.rows, cols: currentPuzzle.cols }, currentGrid);
  if (prob) {
    problemText.textContent = prob.message;
    problemBanner.style.display = 'flex';
    audio.stuck();
  } else {
    problemBanner.style.display = 'none';
  }
}

function renderBoard() {
  boardEl.innerHTML = '';
  boardEl.dataset.cols = String(currentPuzzle.cols);
  boardEl.style.setProperty('--cols', String(currentPuzzle.cols));

  const totalCells = currentPuzzle.rows * currentPuzzle.cols;
  for (let i = 0; i < totalCells; i++) {
    const cellEl = document.createElement('button');
    cellEl.className = 'sb-cell';
    cellEl.dataset.index = String(i);
    cellEl.setAttribute('aria-label', `Cell ${i + 1}`);

    const val = currentGrid[i] ?? 0;
    if (val !== 0) {
      const tileEl = document.createElement('div');
      tileEl.className = 'sb-tile';
      if (val < 0) {
        tileEl.classList.add('wild');
      } else {
        tileEl.dataset.tier = String(tierOf(val));
        const text = String(val);
        tileEl.dataset.digits = String(Math.min(4, text.length));
      }
      tileEl.textContent = mergeRushCellLabel(val);
      if (selectedCell === i) {
        tileEl.classList.add('selected');
      }

      attachTileInteraction(tileEl, i);
      cellEl.appendChild(tileEl);
    }

    cellEl.addEventListener('click', () => handleCellClick(i));
    boardEl.appendChild(cellEl);
  }

  updateHUD();
  checkProblems();
}

function attachTileInteraction(tileEl: HTMLDivElement, index: number) {
  let startX = 0;
  let startY = 0;
  let isDragging = false;

  const onPointerDown = (e: PointerEvent) => {
    if ((currentGrid[index] ?? 0) === 0) return;
    startX = e.clientX;
    startY = e.clientY;
    isDragging = true;
    tileEl.setPointerCapture(e.pointerId);
    tileEl.style.transition = 'none';
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    tileEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    tileEl.style.zIndex = '30';

    const elemBelow = document.elementFromPoint(e.clientX, e.clientY);
    const targetCell = elemBelow?.closest('.sb-cell') as HTMLElement | null;
    clearDropHighlights();
    if (targetCell && targetCell.dataset.index) {
      const targetIdx = Number(targetCell.dataset.index);
      if (targetIdx !== index && canMergeRushTiles(currentGrid, index, targetIdx, currentPuzzle.cols)) {
        targetCell.classList.add('drop-ok');
      }
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    clearDropHighlights();
    tileEl.releasePointerCapture(e.pointerId);

    const elemBelow = document.elementFromPoint(e.clientX, e.clientY);
    const targetCell = elemBelow?.closest('.sb-cell') as HTMLElement | null;
    tileEl.style.transform = '';
    tileEl.style.zIndex = '';
    tileEl.style.transition = '';

    if (targetCell && targetCell.dataset.index) {
      const targetIdx = Number(targetCell.dataset.index);
      if (targetIdx !== index && canMergeRushTiles(currentGrid, index, targetIdx, currentPuzzle.cols)) {
        commitMove({ from: index, to: targetIdx });
        return;
      }
    }

    const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
    if (dist < 8) {
      handleCellClick(index);
    } else {
      audio.tap();
    }
  };

  tileEl.addEventListener('pointerdown', onPointerDown);
  tileEl.addEventListener('pointermove', onPointerMove);
  tileEl.addEventListener('pointerup', onPointerUp);
  tileEl.addEventListener('pointercancel', onPointerUp);
}

function clearDropHighlights() {
  boardEl.querySelectorAll('.sb-cell.drop-ok').forEach((el) => el.classList.remove('drop-ok'));
}

function handleCellClick(i: number) {
  if (selectedCell === null) {
    if ((currentGrid[i] ?? 0) !== 0) {
      selectedCell = i;
      audio.tap();
      renderBoard();
    }
    return;
  }

  if (selectedCell === i) {
    selectedCell = null;
    audio.tap();
    renderBoard();
    return;
  }

  if (canMergeRushTiles(currentGrid, selectedCell, i, currentPuzzle.cols)) {
    const move = { from: selectedCell, to: i };
    selectedCell = null;
    commitMove(move);
  } else {
    selectedCell = (currentGrid[i] ?? 0) !== 0 ? i : null;
    audio.tap();
    renderBoard();
  }
}

function commitMove(m: MergeRushMove) {
  try {
    const nextGrid = applyMergeRushMove(currentGrid, m);
    currentGrid = nextGrid;
    history.push(m);
    states.push(nextGrid);
    moveCount++;

    const val = currentGrid[m.to] ?? 0;
    audio.mergeChime(Math.floor(Math.log2(Math.max(1, val))));
    renderBoard();

    const targetCell = boardEl.querySelector(`[data-index="${m.to}"] .sb-tile`);
    if (targetCell) {
      targetCell.classList.add('pop');
    }

    if (isMergeRushSolved(currentGrid)) {
      handleVictory();
    }
  } catch {
    audio.tap();
  }
}

function handleVictory() {
  stopTimer();
  audio.victory();

  const elapsedMs = Date.now() - startTime;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const m = Math.floor(elapsedSec / 60);
  const s = elapsedSec % 60;
  const formattedTime = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

  const finalVal = currentGrid.find((v: number) => v > 0) ?? 0;

  victoryMoves.textContent = `${moveCount} / ${currentPuzzle.solution.length}`;
  victoryTime.textContent = formattedTime;
  victoryFinalTile.textContent = String(finalVal);

  victoryModal.showModal();
}

async function loadPuzzle(newMode: 'daily' | 'practice', diff: MergeRushDifficulty) {
  mode = newMode;
  difficulty = diff;
  selectedCell = null;
  history = [];
  moveCount = 0;
  hintsUsed = 0;

  displayMode.textContent = mode === 'daily' ? 'DAILY CHALLENGE' : `PRACTICE (${diff.toUpperCase()})`;

  try {
    if (mode === 'daily') {
      const today = new Date().toISOString().slice(0, 10);
      const res = await fetch(`/api/games/merge-rush/daily`);
      if (res.ok) {
        const data = await res.json();
        currentPuzzle = data.challenge;
      } else {
        const seed = parseInt(today.replace(/-/g, ''), 10) || 12345;
        currentPuzzle = generateMergeRushPuzzle(difficulty, seed);
      }
    } else {
      const seed = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
      currentPuzzle = generateMergeRushPuzzle(difficulty, seed);
    }
  } catch {
    const seed = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
    currentPuzzle = generateMergeRushPuzzle(difficulty, seed);
  }

  currentGrid = [...currentPuzzle.grid];
  states = [[...currentGrid]];
  renderBoard();
  startTimer();
}

// Button Events
document.getElementById('btn-undo')?.addEventListener('click', () => {
  if (states.length <= 1) return;
  states.pop();
  history.pop();
  const prev = states[states.length - 1];
  if (prev) {
    currentGrid = [...prev];
    audio.tap();
    renderBoard();
  }
});

document.getElementById('btn-banner-undo')?.addEventListener('click', () => {
  if (states.length <= 1) return;
  states.pop();
  history.pop();
  const prev = states[states.length - 1];
  if (prev) {
    currentGrid = [...prev];
    audio.tap();
    renderBoard();
  }
});

document.getElementById('btn-reset')?.addEventListener('click', () => {
  currentGrid = [...currentPuzzle.grid];
  states = [[...currentGrid]];
  history = [];
  moveCount = 0;
  audio.tap();
  renderBoard();
});

document.getElementById('btn-hint')?.addEventListener('click', () => {
  const hint = findMergeRushHintStates(currentPuzzle, states);
  hintsUsed++;
  if (hint.rewindTo < states.length - 1) {
    states = states.slice(0, hint.rewindTo + 1);
    history = history.slice(0, hint.rewindTo);
    const rewindGrid = states[states.length - 1];
    if (rewindGrid) {
      currentGrid = [...rewindGrid];
    }
  }
  selectedCell = hint.move.from;
  audio.tap();
  renderBoard();

  const targetEl = boardEl.querySelector(`[data-index="${hint.move.to}"]`);
  if (targetEl) {
    targetEl.classList.add('drop-ok');
    setTimeout(() => targetEl.classList.remove('drop-ok'), 1500);
  }
});

document.getElementById('btn-mute')?.addEventListener('click', () => {
  audio.setMuted(audio.enabled);
  muteIcon.textContent = audio.enabled ? 'volume_up' : 'volume_off';
});

// Exit Modal
document.getElementById('btn-exit-table')?.addEventListener('click', () => {
  if (states.length <= 1) {
    window.location.href = '/puzzles';
  } else {
    exitModal.showModal();
  }
});

document.getElementById('btn-cancel-exit')?.addEventListener('click', () => {
  exitModal.close();
});

document.getElementById('btn-confirm-exit')?.addEventListener('click', () => {
  isExiting = true;
  window.location.href = '/puzzles';
});

window.addEventListener('beforeunload', (e) => {
  if (!isExiting && states.length > 1 && !isMergeRushSolved(currentGrid)) {
    e.preventDefault();
  }
});

// Mode / Difficulty Chips
document.querySelectorAll('.mode-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.mode-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    const chipMode = (chip.getAttribute('data-mode') || 'daily') as 'daily' | 'practice';
    const chipDiff = (chip.getAttribute('data-diff') || 'medium') as MergeRushDifficulty;
    loadPuzzle(chipMode, chipDiff);
  });
});

// Victory Modal Handlers
document.getElementById('btn-play-again')?.addEventListener('click', () => {
  victoryModal.close();
  loadPuzzle('practice', difficulty);
});

document.getElementById('btn-share-whatsapp')?.addEventListener('click', () => {
  const elapsedMs = Date.now() - startTime;
  const finalVal = currentGrid.find((v: number) => v > 0) ?? 0;
  const shareText = formatMergeRushShareGrid({
    finalValue: finalVal,
    moveCount,
    optimalMoves: currentPuzzle.solution.length,
    timeMs: elapsedMs,
    hintsUsed,
    difficulty,
    dateStr: mode === 'daily' ? new Date().toISOString().slice(0, 10) : undefined,
    url: `${getSiteUrl()}/puzzles/merge-rush`,
  });
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
});

document.getElementById('btn-share-clipboard')?.addEventListener('click', async () => {
  const elapsedMs = Date.now() - startTime;
  const finalVal = currentGrid.find((v: number) => v > 0) ?? 0;
  const shareText = formatMergeRushShareGrid({
    finalValue: finalVal,
    moveCount,
    optimalMoves: currentPuzzle.solution.length,
    timeMs: elapsedMs,
    hintsUsed,
    difficulty,
    dateStr: mode === 'daily' ? new Date().toISOString().slice(0, 10) : undefined,
    url: `${getSiteUrl()}/puzzles/merge-rush`,
  });
  await navigator.clipboard.writeText(shareText);
  const btn = document.getElementById('btn-share-clipboard');
  if (btn) {
    const originalText = btn.innerHTML;
    btn.innerHTML = `<span class="material-symbols-outlined text-[18px]">check</span> Copied!`;
    setTimeout(() => { btn.innerHTML = originalText; }, 2000);
  }
});

// Initial boot
loadPuzzle('daily', 'medium');
