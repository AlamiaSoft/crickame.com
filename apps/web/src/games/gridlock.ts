import {
  transitionLifecycleState,
  canAcceptGameplayCommands,
  isTerminalLifecycleState,
  type GameLifecycleState,
  AUDIO_SETTINGS_EVENT,
  adultSound,
  haptics,
  particles
} from '@crickiq/game-engine';
import { getSiteUrl } from '../services/siteConfig';
import { getPlayerId, getApiBaseUrl } from '../services/storage';
import { presentSessionScoreOutcome, reportGameScore } from '../services/score-reporter';

type Challenge = {
  id: string; date: string; size: number; startCell: number; endCell: number;
  checkpoints: number[]; blockedCells: number[]; difficulty: string;
};
type Result = { score: number; durationSeconds: number; completedAt: string; cellsVisited: number };

const API_BASE = getApiBaseUrl();
const playerId = getPlayerId();

const board = document.getElementById('gridlock-board')!;
const statusEl = document.getElementById('gridlock-status')!;
const progressEl = document.getElementById('gridlock-progress')!;
const undoButton = document.getElementById('gridlock-undo') as HTMLButtonElement;
const resetButton = document.getElementById('gridlock-reset') as HTMLButtonElement;
const resultPanel = document.getElementById('gridlock-result')!;
let challenge: Challenge;
let sessionId = '';
let stateRevision = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let path: number[] = [];
let lifecycleState: GameLifecycleState = 'loading';
let pointerDrawing = false;
let lastResult: Result | null = null;
let pageLoadTime = Date.now();
let timerTickerInterval: ReturnType<typeof setInterval> | null = null;

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function startTimerTicker() {
  stopTimerTicker();
  const timerEl = document.getElementById('gridlock-timer');
  const update = () => {
    if (!timerEl) return;
    const elapsed = Math.max(0, Math.floor((Date.now() - pageLoadTime) / 1000));
    timerEl.textContent = formatTime(elapsed);
  };
  update();
  timerTickerInterval = setInterval(update, 1000);
}

function stopTimerTicker() {
  if (timerTickerInterval) {
    clearInterval(timerTickerInterval);
    timerTickerInterval = null;
  }
}

function setStatus(message: string, kind: 'normal' | 'error' | 'success' = 'normal') {
  statusEl.textContent = message;
  statusEl.className = `gridlock-status ${kind === 'error' ? 'is-error motion-shake-feedback' : kind === 'success' ? 'is-success motion-pop' : ''}`;
}
function storageKey() { return `crickiq_gridlock_${challenge.date}`; }
function isAdjacent(a: number, b: number) {
  const size = challenge.size;
  return Math.abs(Math.floor(a / size) - Math.floor(b / size)) + Math.abs((a % size) - (b % size)) === 1;
}
function validLocalProgress(candidate: number[]) {
  if (!Array.isArray(candidate) || candidate.length < 1 || candidate.length > challenge.size * challenge.size) return false;
  if (candidate[0] !== challenge.startCell || new Set(candidate).size !== candidate.length) return false;
  let checkpointCursor = 0;
  for (let index = 0; index < candidate.length; index += 1) {
    const cell = candidate[index]!;
    if (!Number.isInteger(cell) || cell < 0 || cell >= challenge.size * challenge.size || challenge.blockedCells.includes(cell)) return false;
    if (index > 0 && !isAdjacent(candidate[index - 1]!, cell)) return false;
    const checkpoint = challenge.checkpoints.indexOf(cell);
    if (checkpoint >= 0) {
      if (checkpoint !== checkpointCursor) return false;
      checkpointCursor += 1;
    }
    if (cell === challenge.endCell && candidate.length !== challenge.size * challenge.size) return false;
  }
  return true;
}
function checkpointNumber(cell: number) {
  const index = challenge.checkpoints.indexOf(cell);
  return index < 0 ? null : index + 1;
}
function nextCheckpointIndex() {
  const visited = new Set(path);
  return challenge.checkpoints.findIndex((cell) => !visited.has(cell));
}
function renderBoard() {
  board.style.gridTemplateColumns = `repeat(${challenge.size}, minmax(0, 1fr))`;
  const preserveFocus = board.contains(document.activeElement);
  board.replaceChildren();
  const visited = new Map(path.map((cell, index) => [cell, index]));
  for (let cell = 0; cell < challenge.size * challenge.size; cell += 1) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gridlock-cell';
    button.dataset.cell = String(cell);
    button.setAttribute('aria-label', checkpointNumber(cell) ? `Checkpoint ${checkpointNumber(cell)}` : `Cell ${cell + 1}`);
    const step = visited.get(cell);
    const checkpoint = checkpointNumber(cell);
    button.textContent = checkpoint ? String(checkpoint) : step !== undefined ? String(step + 1) : '';
    if (checkpoint !== null) button.classList.add('is-checkpoint');
    if (step !== undefined) button.classList.add('is-visited');
    if (step === path.length - 1) button.classList.add('is-current');
    if (cell === challenge.startCell) button.classList.add('is-start');
    if (challenge.blockedCells.includes(cell)) {
      button.disabled = true;
      button.classList.add('is-blocked');
    }
    button.addEventListener('click', () => addCell(cell));
    board.appendChild(button);
  }
  progressEl.textContent = `${path.length} / ${challenge.size * challenge.size} CELLS`;
  const isTerminal = isTerminalLifecycleState(lifecycleState);
  undoButton.disabled = isTerminal || path.length <= 1;
  resetButton.disabled = isTerminal || path.length <= 1;
  if (preserveFocus) (board.querySelector('[data-cell="' + path[path.length - 1] + '"]') as HTMLButtonElement | null)?.focus({ preventScroll: true });
}
  board.addEventListener('keydown', (event) => {
    const keyToDelta: Record<string, number> = {
      ArrowUp: -challenge.size, ArrowDown: challenge.size, ArrowLeft: -1, ArrowRight: 1
    };
    const delta = keyToDelta[event.key];
    if (delta === undefined || !canAcceptGameplayCommands(lifecycleState)) return;
    const activeCell = Number((document.activeElement as HTMLElement).dataset.cell);
    if (!Number.isInteger(activeCell)) return;
    const nextCell = activeCell + delta;
    if (nextCell < 0 || nextCell >= challenge.size * challenge.size) return;
    if ((event.key === 'ArrowLeft' && activeCell % challenge.size === 0) ||
        (event.key === 'ArrowRight' && activeCell % challenge.size === challenge.size - 1)) return;
    event.preventDefault();
    const nextButton = board.querySelector(`[data-cell="${nextCell}"]`) as HTMLButtonElement | null;
    nextButton?.focus();
    addCell(nextCell);
  });
function triggerCellWobble(cell: number) {
  adultSound.playMismatch();
  haptics.error();
  const cellBtn = board.querySelector(`[data-cell="${cell}"]`) as HTMLElement | null;
  if (cellBtn) {
    cellBtn.classList.remove('juice-wobble');
    // Force reflow for retriggering
    void cellBtn.offsetWidth;
    cellBtn.classList.add('juice-wobble');
    setTimeout(() => cellBtn.classList.remove('juice-wobble'), 320);
  }
}

function addCell(cell: number) {
  if (!canAcceptGameplayCommands(lifecycleState) || !Number.isInteger(cell)) return;
  const existingIndex = path.indexOf(cell);
  if (existingIndex >= 0) {
    if (existingIndex < path.length - 1) {
      path = path.slice(0, existingIndex + 1);
      adultSound.playStep(path.length);
      haptics.step();
      saveProgress();
      renderBoard();
      setStatus('Path shortened. Continue from here.');
    }
    return;
  }
  const last = path[path.length - 1];
  if (last === undefined || !isAdjacent(last, cell)) {
    triggerCellWobble(cell);
    setStatus('Choose a cell directly above, below, left or right.', 'error');
    return;
  }
  if (challenge.blockedCells.includes(cell)) {
    triggerCellWobble(cell);
    setStatus('That cell is blocked.', 'error');
    return;
  }
  if (cell === challenge.endCell && path.length + 1 !== challenge.size * challenge.size) {
    triggerCellWobble(cell);
    setStatus('Save the final checkpoint for your last move.', 'error');
    return;
  }
  const checkpoint = checkpointNumber(cell);
  if (checkpoint !== null && checkpoint !== nextCheckpointIndex() + 1) {
    triggerCellWobble(cell);
    setStatus('Visit the numbered checkpoints in order.', 'error');
    return;
  }
  path.push(cell);
  saveProgress();
  renderBoard();

  const currentBtn = board.querySelector(`[data-cell="${cell}"]`) as HTMLElement | null;
  if (currentBtn) {
    currentBtn.classList.add('juice-pop');
    setTimeout(() => currentBtn.classList.remove('juice-pop'), 260);
  }

  if (checkpoint !== null) {
    adultSound.playCheckpoint();
    haptics.checkpoint();
    if (currentBtn) {
      const rect = currentBtn.getBoundingClientRect();
      particles.createSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, '#FFC857');
    }
  } else {
    adultSound.playStep(path.length);
    haptics.step();
  }

  if (path.length === challenge.size * challenge.size) completeGame();
  else setStatus(`Good. ${challenge.size * challenge.size - path.length} cells left.`);
}
let isPersisting = false;
let hasPendingSave = false;

function saveProgress() {
  localStorage.setItem(storageKey(), JSON.stringify({ sessionId, path }));
  if (!sessionId || isTerminalLifecycleState(lifecycleState)) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { void persistStateNow(); }, 450);
}

async function persistStateNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (!sessionId || isTerminalLifecycleState(lifecycleState)) return false;

  if (isPersisting) {
    hasPendingSave = true;
    return false;
  }

  isPersisting = true;
  try {
    const response = await fetch(API_BASE + '/api/games/sessions/' + encodeURIComponent(sessionId) + '/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId! },
      body: JSON.stringify({ state: { path }, revision: stateRevision })
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      if (Number.isInteger(data.revision)) {
        stateRevision = Number(data.revision);
      }
      if (data.alreadyCompleted) {
        hasPendingSave = false;
        return false;
      }
      return true;
    }
    if (response.status === 409) {
      if (Number.isInteger(data.revision)) {
        stateRevision = Number(data.revision);
      }
    }
  } catch {
    // Local progress is preserved in localStorage
  } finally {
    isPersisting = false;
    if (hasPendingSave && !isTerminalLifecycleState(lifecycleState)) {
      hasPendingSave = false;
      void persistStateNow();
    }
  }
  return false;
}
async function completeGame() {
  if (isTerminalLifecycleState(lifecycleState)) return;
  if (!sessionId) {
    const durationSeconds = Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
    const score = Math.max(100, 1000 - Math.min(900, durationSeconds * 2));
    lastResult = { score, durationSeconds, completedAt: new Date().toISOString(), cellsVisited: path.length };
    stopTimerTicker();
    sessionStorage.removeItem('gamepad_session_cache');
    const transition = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
    if (transition.accepted) lifecycleState = transition.state;
    renderBoard();
    showResult(lastResult);
    adultSound.playVictory();
    haptics.victory();
    particles.createConfetti();
    void reportGameScore({
      gameId: 'gridlock',
      rawScore: score,
      won: true,
      mode: 'practice',
      durationSeconds,
      mountEl: resultPanel,
    });
    setStatus(`Practice board cleared in ${formatTime(durationSeconds)}! Try another size or difficulty.`, 'success');
    return;
  }
  await persistStateNow();
  setStatus('Checking your route…');
  const durationSeconds = Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000));
  try {
    const response = await fetch(`${API_BASE}/api/games/sessions/${encodeURIComponent(sessionId)}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId! },
      body: JSON.stringify({ path, durationSeconds })
    });
    const data = await response.json();
    if (!response.ok) {
      renderBoard();
      setStatus(data.details?.join(' ') || data.error || 'The route was not accepted. Try again.', 'error');
      return;
    }
    stopTimerTicker();
    sessionStorage.removeItem('gamepad_session_cache');
    const transition = transitionLifecycleState(lifecycleState, { type: 'SOLVE_SUCCESS' });
    if (transition.accepted) {
      lifecycleState = transition.state;
    }
    lastResult = data.result;
    localStorage.setItem(storageKey(), JSON.stringify({ sessionId, path, result: lastResult }));
    renderBoard();
    showResult(lastResult!);
    presentSessionScoreOutcome(
      data,
      { gameId: 'gridlock', rawScore: lastResult!.score, won: true, mode: 'daily', durationSeconds: lastResult!.durationSeconds },
      resultPanel
    );
    adultSound.playVictory();
    haptics.victory();
    particles.createConfetti();
    window.CrickIQAnalytics?.track('game_session_completed', { game_id: 'gridlock', score: lastResult!.score, duration_seconds: lastResult!.durationSeconds });
    setStatus(data.persisted ? 'Board cleared. Your result is saved.' : 'Board cleared! Sign in with Google to save your score.', 'success');
    loadLeaderboard();
  } catch {
    renderBoard();
    setStatus('Could not reach the server. Your path is saved; retry when connected.', 'error');
  }
}
function showResult(result: Result) {
  stopTimerTicker();
  const timerEl = document.getElementById('gridlock-timer');
  if (timerEl) timerEl.textContent = formatTime(result.durationSeconds);
  resultPanel.removeAttribute('hidden');
  resultPanel.classList.add('motion-success-reveal');
  document.getElementById('gridlock-score')!.textContent = String(result.score);
  document.getElementById('gridlock-time')!.textContent = formatTime(result.durationSeconds);
  (document.getElementById('gridlock-share') as HTMLButtonElement).onclick = shareResult;
}
async function shareResult() {
  if (!lastResult) return;
  const isPractice = !sessionId;
  const shareUrl = `${getSiteUrl()}/puzzles/gridlock`;
  const shareTitle = isPractice ? 'GAMEPAD.win GridLock Practice' : 'GAMEPAD.win GridLock';
  const label = isPractice ? `Practice (${challenge.size}×${challenge.size})` : challenge.date;
  const shareBody = `GAMEPAD.win GridLock · ${label}\nBoard cleared in ${formatTime(lastResult.durationSeconds)}\nScore: ${lastResult.score}\nCan you solve this board?`;

  try {
    const nativeShare = (navigator as unknown as { share?: (data: ShareData) => Promise<void> }).share;
    if (typeof nativeShare === 'function') {
      await nativeShare.call(navigator, { title: shareTitle, text: shareBody, url: shareUrl });
    } else {
      await navigator.clipboard.writeText(`${shareBody} ${shareUrl}`);
    }
    window.CrickIQAnalytics?.track('game_shared', { game_id: 'gridlock', channel: typeof nativeShare === 'function' ? 'native' : 'clipboard' });
  } catch { /* User dismissed share sheet. */ }
}
async function loadLeaderboard() {
  const list = document.getElementById('gridlock-leaderboard')!;
  try {
    const response = await fetch(`${API_BASE}/api/scores/leaderboard?game=gridlock&date=${encodeURIComponent(challenge.date)}`);
    const data = await response.json();
    list.replaceChildren();
    (data.entries || []).forEach((entry: any) => {
      const item = document.createElement('li');
      item.textContent = `${entry.nickname || 'Player'} — ${entry.score} pts `;
      const detail = document.createElement('span');
      detail.textContent = `· ${formatTime(entry.durationSeconds || 0)}`;
      item.appendChild(detail);
      list.appendChild(item);
    });
    if (!list.children.length) list.textContent = 'Be the first to clear today’s board.';
  } catch {
    list.textContent = 'Leaderboard unavailable.';
  }
}

async function generatePracticeBoard() {
  const size = Number((document.getElementById('gridlock-size') as HTMLSelectElement).value);
  const difficulty = (document.getElementById('gridlock-difficulty') as HTMLSelectElement).value;
  const button = document.getElementById('gridlock-generate') as HTMLButtonElement;
  button.disabled = true;
  setStatus('Generating a new board…');
  try {
    const seed = Date.now();
    const response = await fetch(`${API_BASE}/api/games/gridlock/generate?size=${size}&difficulty=${encodeURIComponent(difficulty)}&seed=${seed}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not generate a practice board.');
    challenge = data.challenge;
    sessionId = '';
    stateRevision = 0;
    path = [challenge.startCell];
    lastResult = null;
    pageLoadTime = Date.now();
    startTimerTicker();
    resultPanel.hidden = true;
    resultPanel.classList.remove('motion-success-reveal');
    lifecycleState = 'loading';
    const transition = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_FRESH' });
    if (transition.accepted) lifecycleState = transition.state;
    document.getElementById('gridlock-date')!.textContent = `PRACTICE · ${challenge.size}×${challenge.size} · ${challenge.difficulty.toUpperCase()}`;
    board.setAttribute('aria-label', `${challenge.size} by ${challenge.size} GridLock practice board`);
    renderBoard();
    setStatus('Practice board ready. Connect every cell and visit checkpoints in order.');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Could not generate a practice board.', 'error');
  } finally {
    button.disabled = false;
  }
}

async function boot() {
  document.getElementById('gridlock-generate')?.addEventListener('click', () => { void generatePracticeBoard(); });
  board.addEventListener('pointerdown', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-cell]');
    if (!target) return;
    event.preventDefault();
    pointerDrawing = true;
    board.setPointerCapture(event.pointerId);
    addCell(Number(target.dataset.cell));
  });
  board.addEventListener('pointermove', (event) => {
    if (!pointerDrawing) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-cell]');
    if (target && board.contains(target)) addCell(Number(target.dataset.cell));
  });
  const stopDrawing = (event: PointerEvent) => {
    pointerDrawing = false;
    if (board.hasPointerCapture(event.pointerId)) board.releasePointerCapture(event.pointerId);
  };
  board.addEventListener('pointerup', stopDrawing);
  board.addEventListener('pointercancel', stopDrawing);
  // Audio mute toggle control
  const muteToggle = document.getElementById('gridlock-mute-toggle');
  const muteIcon = document.getElementById('gridlock-mute-icon');
  function updateMuteUi() {
    if (muteIcon) {
      const isMuted = adultSound.isMuted();
      muteIcon.textContent = isMuted ? 'volume_off' : 'volume_up';
      muteIcon.className = `material-symbols-outlined text-[16px] ${isMuted ? 'text-[#FF5A5F]' : 'text-[#8E9BC2]'}`;
    }
  }
  if (muteToggle) {
    updateMuteUi();
    window.addEventListener(AUDIO_SETTINGS_EVENT, updateMuteUi);
    muteToggle.addEventListener('click', () => {
      adultSound.toggleMute();
      updateMuteUi();
    });
  }

  undoButton.addEventListener('click', () => {
    if (path.length > 1 && canAcceptGameplayCommands(lifecycleState)) {
      path.pop();
      adultSound.playStep(path.length);
      haptics.step();
      saveProgress();
      renderBoard();
      setStatus('Last step undone.');
    }
  });
  resetButton.addEventListener('click', () => {
    if (canAcceptGameplayCommands(lifecycleState)) {
      path = [challenge.startCell];
      adultSound.playMismatch();
      haptics.error();
      saveProgress();
      renderBoard();
      setStatus('Path reset. Start again at checkpoint 1.');
    }
  });
  try {
    const response = await fetch(`${API_BASE}/api/games/gridlock/daily`);
    if (!response.ok) throw new Error('Today’s GridLock challenge is unavailable.');
    const data = await response.json();
    challenge = data.challenge;
    document.getElementById('gridlock-date')!.textContent = `DAILY BOARD · ${challenge.date}`;
    const sessionResponse = await fetch(`${API_BASE}/api/games/gridlock/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Player-ID': playerId! },
      body: JSON.stringify({})
    });
    const session = await sessionResponse.json();
    if (!sessionResponse.ok) throw new Error(session.error || 'Unable to start a ranked session.');
    sessionId = session.sessionId;
    stateRevision = Number(session.revision || 0);
    window.CrickIQAnalytics?.track('game_viewed', { game_id: 'gridlock', challenge_date: challenge.date });
    window.CrickIQAnalytics?.track('game_session_started', { game_id: 'gridlock', challenge_date: challenge.date });
    if (session.status === 'completed' && session.result) {
      stopTimerTicker();
      lastResult = session.result;
      path = [challenge.startCell];
      const transition = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_COMPLETED', won: true });
      if (transition.accepted) lifecycleState = transition.state;
      renderBoard();
      showResult(lastResult!);
      setStatus('You have already cleared today’s board.', 'success');
    } else {
      pageLoadTime = Date.now();
      startTimerTicker();
      const transition = transitionLifecycleState(lifecycleState, { type: 'HYDRATE_FRESH' });
      if (transition.accepted) lifecycleState = transition.state;
      const saved = JSON.parse(localStorage.getItem(storageKey()) || 'null');
      const serverPath = Array.isArray(session.state?.path) ? session.state.path : [challenge.startCell];
      const localPath = Array.isArray(saved?.path) && saved.sessionId === sessionId ? saved.path : null;
      path = localPath && localPath.length > serverPath.length && validLocalProgress(localPath) ? localPath : serverPath;
      if (!validLocalProgress(path)) path = [challenge.startCell];
      if (path[0] !== challenge.startCell || path.length > challenge.size * challenge.size) path = [challenge.startCell];
      renderBoard();
      setStatus('Connect the checkpoints. Every cell must be used.');
    }
    const isTerminal = isTerminalLifecycleState(lifecycleState);
    undoButton.disabled = isTerminal || path.length <= 1;
    resetButton.disabled = isTerminal || path.length <= 1;
    loadLeaderboard();
    loadPlayerStats();
  } catch (error) {
    board.innerHTML = '<p class="gridlock-loading">Unable to load today’s puzzle.</p>';
    setStatus(error instanceof Error ? error.message : 'Unable to load challenge.', 'error');
  }
}
boot();

async function loadPlayerStats() {
  const streakEl = document.getElementById('gridlock-streak');
  if (!streakEl) return;
  try {
    const response = await fetch(API_BASE + '/api/games/gridlock/stats', { headers: { 'X-Player-ID': playerId! } });
    if (!response.ok) return;
    const data = await response.json();
    streakEl.textContent = String(data.stats?.currentStreak ?? 0);
  } catch { /* Stats are supplementary to the canonical result. */ }
}
