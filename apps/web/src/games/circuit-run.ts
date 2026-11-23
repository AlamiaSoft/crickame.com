/**
 * Circuit Run: Interactive PWA Client
 * Implements GP-ADR-014 Focus Mode, pointer drag gestures,
 * Web Audio sound synthesis, daily state persistence, and spoiler-free sharing.
 */

import {
  canCircuitRunStep,
  checkCircuitRunProblem,
  circuitRunLastNumber,
  circuitRunWallKey,
  computeCircuitRunHint,
  evaluateCircuitRunScore,
  formatCircuitRunShareText,
  generateCircuitRunPuzzle,
  getOrGenerateCircuitRunConfig,
  type CircuitRunConfig,
  type CircuitRunDifficulty,
  type CircuitRunPuzzle,
} from '@crickiq/game-engine';

// Web Audio Synthesis Kit
class CircuitRunAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public enabled: boolean = true;

  constructor() {
    this.enabled = localStorage.getItem('gpad_sound') !== 'off';
  }

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.4;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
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
    osc.frequency.setValueAtTime(360, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.04);
  }

  step(progress: number) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const p = Math.max(0, Math.min(1, progress));
    const freq = 260 + 560 * p;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.07, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.07);
  }

  checkpoint(stepNum: number) {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const notes = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    const baseFreq = notes[stepNum % notes.length] ?? 523.25;

    [0, 0.08].forEach((delay, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (i === 0 ? 1 : 1.25), this.ctx.currentTime + delay);
      gain.gain.setValueAtTime(0.18, this.ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + delay + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + 0.26);
    });
  }

  buzz() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.12);
  }

  fanfare() {
    if (!this.enabled) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + idx * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.6);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(startTime);
      osc.stop(startTime + 0.6);
    });
  }
}

const audio = new CircuitRunAudio();

interface Point {
  x: number;
  y: number;
}

const CROSS = 0.62;

class CircuitRunClient {
  private config: CircuitRunConfig;
  private path: number[];
  private history: number[][] = [];
  private wallsSet: Set<string> = new Set();
  private mode: 'daily' | 'practice' = 'daily';
  private difficulty: CircuitRunDifficulty = 'easy';
  private dateStr: string;
  private totalCells: number = 36;
  private totalK: number = 8;
  private timerSeconds: number = 0;
  private timerInterval: number | null = null;
  private isWon: boolean = false;
  private hintsUsed: number = 0;
  private hintedCell: number | null = null;

  // Pointer drag tracking
  private isDragging: boolean = false;
  private dragPointerId: number | null = null;
  private pointerPos: Point | null = null;
  private animFrameId: number = 0;

  // DOM elements
  private gridEl: HTMLElement;
  private boardWrapEl: HTMLElement;
  private wirePathEl: SVGPolylineElement;
  private wireLeadEl: SVGLineElement;
  private wireHeadEl: SVGCircleElement;
  private displayModeEl: HTMLElement;
  private displayPowerEl: HTMLElement;
  private displayTimerEl: HTMLElement;
  private statusBannerEl: HTMLElement;
  private parDisplayEl: HTMLElement;
  private checkpointCountEl: HTMLElement;
  private soundBtn: HTMLButtonElement;
  private soundIcon: HTMLElement;
  private undoBtn: HTMLButtonElement;
  private clearBtn: HTMLButtonElement;
  private hintBtn: HTMLButtonElement;
  private exitModal: HTMLDialogElement;
  private victoryModal: HTMLDialogElement;

  constructor() {
    this.dateStr = new Date().toISOString().slice(0, 10);
    this.gridEl = document.getElementById('grid') as HTMLElement;
    this.boardWrapEl = document.getElementById('board-wrap') as HTMLElement;
    this.wirePathEl = document.getElementById('wire-path') as unknown as SVGPolylineElement;
    this.wireLeadEl = document.getElementById('wire-lead') as unknown as SVGLineElement;
    this.wireHeadEl = document.getElementById('wire-head') as unknown as SVGCircleElement;
    this.displayModeEl = document.getElementById('display-mode') as HTMLElement;
    this.displayPowerEl = document.getElementById('display-power') as HTMLElement;
    this.displayTimerEl = document.getElementById('display-timer') as HTMLElement;
    this.statusBannerEl = document.getElementById('status-banner') as HTMLElement;
    this.parDisplayEl = document.getElementById('par-display') as HTMLElement;
    this.checkpointCountEl = document.getElementById('checkpoint-count') as HTMLElement;
    this.soundBtn = document.getElementById('btn-sound') as HTMLButtonElement;
    this.soundIcon = document.getElementById('sound-icon') as HTMLElement;
    this.undoBtn = document.getElementById('btn-undo') as HTMLButtonElement;
    this.clearBtn = document.getElementById('btn-clear') as HTMLButtonElement;
    this.hintBtn = document.getElementById('btn-hint') as HTMLButtonElement;
    this.exitModal = document.getElementById('exit-confirm-modal') as HTMLDialogElement;
    this.victoryModal = document.getElementById('victory-modal') as HTMLDialogElement;

    // Load initial daily puzzle configuration
    this.config = getOrGenerateCircuitRunConfig(this.dateStr);
    this.difficulty = this.config.level;
    const startCell = this.config.numbers.indexOf(1) >= 0 ? this.config.numbers.indexOf(1) : 0;
    this.path = [startCell];
    this.history = [[startCell]];
    this.totalCells = this.config.rows * this.config.cols;
    this.totalK = circuitRunLastNumber(this.config as unknown as CircuitRunPuzzle);
    this.initWalls();

    // Dynamically synchronize SVG viewBox and par value with puzzle dimensions
    const svg = document.getElementById('svg-layer');
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${this.config.cols} ${this.config.rows}`);
    }
    const parSeconds = this.difficulty === 'easy' ? 120 : this.difficulty === 'medium' ? 180 : 240;
    if (this.parDisplayEl) {
      this.parDisplayEl.textContent = `Par: ${parSeconds}s`;
    }

    this.bindEvents();
    this.updateSoundIcon();
    this.loadSavedState();
    this.render();
    this.drawLead();
    this.statusBannerEl.textContent = 'Trace a continuous circuit from 1 to all checkpoints.';
    this.startTimer();
  }

  private initWalls() {
    this.wallsSet = new Set(this.config.walls.map(([a, b]) => circuitRunWallKey(a, b)));
  }

  private updateSoundIcon() {
    if (this.soundIcon) {
      this.soundIcon.textContent = audio.enabled ? 'volume_up' : 'volume_off';
    }
  }

  private startTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = window.setInterval(() => {
      if (!this.isWon) {
        this.timerSeconds++;
        this.updateTimerDisplay();
      }
    }, 1000);
  }

  private updateTimerDisplay() {
    const mins = Math.floor(this.timerSeconds / 60);
    const secs = this.timerSeconds % 60;
    const str = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (this.displayTimerEl) this.displayTimerEl.textContent = str;
  }

  private saveDailyState() {
    if (this.mode !== 'daily') return;
    try {
      const payload = {
        date: this.dateStr,
        path: this.path,
        isWon: this.isWon,
        timerSeconds: this.timerSeconds,
        hintsUsed: this.hintsUsed,
      };
      localStorage.setItem('gamepad_saved_circuit-run', JSON.stringify(payload));
    } catch {
      // storage unavailable
    }
  }

  private loadSavedState() {
    if (this.mode !== 'daily') return;
    try {
      const raw = localStorage.getItem('gamepad_saved_circuit-run');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.date === this.dateStr && Array.isArray(data.path) && data.path.length > 0) {
        this.path = data.path;
        this.history = [data.path.slice()];
        this.timerSeconds = data.timerSeconds || 0;
        this.hintsUsed = data.hintsUsed || 0;
        this.isWon = !!data.isWon;
        if (this.isWon) {
          this.boardWrapEl.classList.add('won');
        }
      }
    } catch {
      // ignore
    }
  }

  private toGridUnits(clientX: number, clientY: number): Point | null {
    if (!this.gridEl) return null;
    const b = this.gridEl.getBoundingClientRect();
    const cols = this.config.cols;
    const rows = this.config.rows;
    return {
      x: Math.min(cols + 0.4, Math.max(-0.4, ((clientX - b.left) / b.width) * cols)),
      y: Math.min(rows + 0.4, Math.max(-0.4, ((clientY - b.top) / b.height) * rows)),
    };
  }

  private cellFromPoint(clientX: number, clientY: number): number | null {
    if (!this.gridEl) return null;
    const b = this.gridEl.getBoundingClientRect();
    if (
      clientX < b.left ||
      clientX > b.right ||
      clientY < b.top ||
      clientY > b.bottom
    ) {
      return null;
    }
    const c = Math.floor(((clientX - b.left) / b.width) * this.config.cols);
    const r = Math.floor(((clientY - b.top) / b.height) * this.config.rows);
    if (r >= 0 && r < this.config.rows && c >= 0 && c < this.config.cols) {
      return r * this.config.cols + c;
    }
    return null;
  }

  private scheduleLead() {
    if (!this.animFrameId) {
      this.animFrameId = requestAnimationFrame(() => this.drawLead());
    }
  }

  private drawLead() {
    this.animFrameId = 0;
    const cols = this.config.cols;
    const rows = this.config.rows;
    const head = this.path[this.path.length - 1] ?? 0;
    const hx = (head % cols) + 0.5;
    const hy = Math.floor(head / cols) + 0.5;

    let targetX = hx;
    let targetY = hy;

    if (this.isDragging && this.pointerPos) {
      const dx = this.pointerPos.x - hx;
      const dy = this.pointerPos.y - hy;
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      const dr = horizontal ? 0 : Math.sign(dy);
      const dc = horizontal ? Math.sign(dx) : 0;
      const r = Math.floor(head / cols) + dr;
      const c = (head % cols) + dc;
      const nb = r * cols + c;
      const open =
        r >= 0 &&
        r < rows &&
        c >= 0 &&
        c < cols &&
        ((this.path.length >= 2 && this.path[this.path.length - 2] === nb) ||
          canCircuitRunStep(this.config as unknown as CircuitRunPuzzle, this.path, nb, this.wallsSet));

      const reach = Math.min(open ? 0.5 : 0.14, horizontal ? Math.abs(dx) : Math.abs(dy));
      targetX = hx + dc * reach;
      targetY = hy + dr * reach;
    }

    if (this.wireLeadEl) {
      this.wireLeadEl.setAttribute('x1', String(hx));
      this.wireLeadEl.setAttribute('y1', String(hy));
      this.wireLeadEl.setAttribute('x2', String(targetX));
      this.wireLeadEl.setAttribute('y2', String(targetY));
    }
    if (this.wireHeadEl) {
      this.wireHeadEl.setAttribute('cx', String(targetX));
      this.wireHeadEl.setAttribute('cy', String(targetY));
    }
  }

  private advance(f: Point): boolean {
    let moved = false;
    const cols = this.config.cols;
    const rows = this.config.rows;

    for (let guard = 0; guard < this.totalCells; guard++) {
      const h = this.path[this.path.length - 1] ?? 0;
      const hr = Math.floor(h / cols);
      const hc = h % cols;
      const dx = f.x - (hc + 0.5);
      const dy = f.y - (hr + 0.5);
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);

      if (Math.max(ax, ay) < CROSS) break;

      const options: [number, number][] = [];
      if (ax >= ay) {
        options.push([0, Math.sign(dx)]);
        if (ay >= CROSS) options.push([Math.sign(dy), 0]);
      } else {
        options.push([Math.sign(dy), 0]);
        if (ax >= CROSS) options.push([0, Math.sign(dx)]);
      }

      let stepTaken = false;
      for (const [dr, dc] of options) {
        const r = hr + dr;
        const c = hc + dc;
        if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
        const nb = r * cols + c;

        // Backtrack if returning to previous cell
        if (this.path.length >= 2 && this.path[this.path.length - 2] === nb) {
          audio.tap();
          this.path.pop();
          this.hintedCell = null;
          stepTaken = true;
          moved = true;
          break;
        }

        // Advance if legal step
        if (canCircuitRunStep(this.config as unknown as CircuitRunPuzzle, this.path, nb, this.wallsSet)) {
          this.path.push(nb);
          this.hintedCell = null;
          const num = this.config.numbers[nb];
          if (num) {
            audio.checkpoint(num);
          } else {
            audio.step(this.path.length / this.totalCells);
          }
          stepTaken = true;
          moved = true;
          break;
        }
      }

      if (!stepTaken) break;
    }

    return moved;
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.isWon || e.button !== 0) return;
    const cell = this.cellFromPoint(e.clientX, e.clientY);
    if (cell === null) return;
    e.preventDefault();

    const idx = this.path.indexOf(cell);
    let start: number[] | null = null;

    if (idx >= 0) {
      // Tap on existing path: slice back to that cell!
      start = this.path.slice(0, idx + 1);
      if (idx < this.path.length - 1) {
        audio.tap();
      }
    } else if (canCircuitRunStep(this.config as unknown as CircuitRunPuzzle, this.path, cell, this.wallsSet)) {
      start = [...this.path, cell];
      const num = this.config.numbers[cell];
      if (num) audio.checkpoint(num);
      else audio.step(start.length / this.totalCells);
    }

    if (!start) {
      audio.buzz();
      this.statusBannerEl.textContent = 'Draw from the circuit head, or tap a cell on it to backtrack.';
      return;
    }

    this.history.push([...this.path]);
    this.path = start;
    this.isDragging = true;
    this.dragPointerId = e.pointerId;
    this.pointerPos = this.toGridUnits(e.clientX, e.clientY);
    this.gridEl.setPointerCapture(e.pointerId);
    this.gridEl.classList.add('drawing');
    this.render();
    this.scheduleLead();
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.isDragging || e.pointerId !== this.dragPointerId) return;
    const native = e as unknown as { getCoalescedEvents?: () => PointerEvent[] };
    const samples = typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    let updated = false;

    const eventsToProcess = samples.length ? samples : [e];
    for (const s of eventsToProcess) {
      const f = this.toGridUnits(s.clientX, s.clientY);
      if (f) {
        if (this.advance(f)) updated = true;
      }
    }

    this.pointerPos = this.toGridUnits(e.clientX, e.clientY);
    if (updated) {
      this.render();
    }
    this.scheduleLead();
  }

  private handlePointerUp(e: PointerEvent) {
    if (!this.isDragging || e.pointerId !== this.dragPointerId) return;
    const f = this.toGridUnits(e.clientX, e.clientY);
    if (f) {
      this.advance(f);
    }

    this.isDragging = false;
    this.dragPointerId = null;
    this.pointerPos = null;
    this.gridEl.classList.remove('drawing');
    this.render();
    this.drawLead();
    this.checkProblemState();
    this.saveDailyState();
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.isWon) return;
    const keyMap: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move = keyMap[e.key];
    if (!move) {
      if (e.key === 'z' || e.key === 'Z') this.undo();
      if (e.key === 'r' || e.key === 'R') this.resetCircuit();
      if (e.key === 'h' || e.key === 'H') this.triggerHint();
      return;
    }

    e.preventDefault();
    const cols = this.config.cols;
    const rows = this.config.rows;
    const head = this.path[this.path.length - 1] ?? 0;
    const r = Math.floor(head / cols) + move[0];
    const c = (head % cols) + move[1];
    if (r < 0 || r >= rows || c < 0 || c >= cols) return;
    const targetCell = r * cols + c;

    if (this.path.length >= 2 && this.path[this.path.length - 2] === targetCell) {
      audio.tap();
      this.path.pop();
      this.render();
      this.drawLead();
      this.saveDailyState();
    } else if (canCircuitRunStep(this.config as unknown as CircuitRunPuzzle, this.path, targetCell, this.wallsSet)) {
      this.history.push([...this.path]);
      this.path.push(targetCell);
      const num = this.config.numbers[targetCell];
      if (num) audio.checkpoint(num);
      else audio.step(this.path.length / this.totalCells);
      this.render();
      this.drawLead();
      this.checkProblemState();
      this.saveDailyState();
    } else {
      audio.buzz();
    }
  }

  private undo() {
    if (this.isWon || this.path.length <= 1) return;
    audio.tap();
    if (this.history.length > 0) {
      this.path = this.history.pop()!;
    } else {
      this.path.pop();
    }
    this.hintedCell = null;
    this.render();
    this.drawLead();
    this.checkProblemState();
    this.saveDailyState();
  }

  private resetCircuit() {
    if (this.isWon || this.path.length <= 1) return;
    audio.tap();
    this.history.push([...this.path]);
    const startCell = this.config.numbers.indexOf(1) >= 0 ? this.config.numbers.indexOf(1) : 0;
    this.path = [startCell];
    this.hintedCell = null;
    this.render();
    this.drawLead();
    this.checkProblemState();
    this.saveDailyState();
  }

  private triggerHint() {
    if (this.isWon) return;
    const hintRes = computeCircuitRunHint(this.config as unknown as CircuitRunPuzzle, this.history);
    if (!hintRes) {
      this.statusBannerEl.textContent = 'No hint available for this board configuration.';
      return;
    }
    this.hintsUsed++;
    audio.checkpoint(this.hintsUsed);

    this.history.push([...this.path]);
    this.path = hintRes.state;
    this.hintedCell = hintRes.mark[0] ?? null;
    this.statusBannerEl.textContent = hintRes.message;

    this.render();
    this.drawLead();
    this.checkProblemState();
    this.saveDailyState();
  }

  private checkProblemState() {
    if (this.isWon) return;
    // Check if fully solved
    if (this.path.length === this.totalCells) {
      const head = this.path[this.path.length - 1];
      if (head !== undefined && this.config.numbers[head] === this.totalK) {
        this.triggerVictory();
        return;
      }
    }

    const prob = checkCircuitRunProblem(this.config as unknown as CircuitRunPuzzle, this.path);
    if (prob) {
      this.statusBannerEl.innerHTML = `<span class="text-rose-400 font-bold">⚠️ ${prob.message}</span>`;
      audio.buzz();
    } else {
      const remaining = this.totalCells - this.path.length;
      this.statusBannerEl.textContent = `${remaining} cell${remaining === 1 ? '' : 's'} remaining to complete circuit.`;
    }
  }

  private triggerVictory() {
    this.isWon = true;
    this.boardWrapEl.classList.add('won');
    audio.fanfare();
    this.saveDailyState();

    const scoreResult = evaluateCircuitRunScore(
      this.difficulty,
      this.timerSeconds,
      this.hintsUsed
    );

    // Update victory modal
    const covEl = document.getElementById('victory-coverage');
    if (covEl) covEl.textContent = '100%';
    const timeEl = document.getElementById('victory-time');
    if (timeEl) {
      const mins = Math.floor(this.timerSeconds / 60);
      const secs = this.timerSeconds % 60;
      timeEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    const starsEl = document.getElementById('victory-stars');
    if (starsEl) {
      starsEl.textContent = '★'.repeat(scoreResult.stars) + '☆'.repeat(3 - scoreResult.stars);
    }
    const subEl = document.getElementById('victory-subtitle');
    if (subEl) {
      subEl.textContent = `${this.difficulty.toUpperCase()} POWER GRID ENERGIZED IN ${this.timerSeconds}S`;
    }

    if (this.victoryModal && typeof this.victoryModal.showModal === 'function') {
      this.victoryModal.showModal();
    }
  }

  private render() {
    const rows = this.config.rows;
    const cols = this.config.cols;
    const n = this.totalCells;

    this.gridEl.style.setProperty('--cols', String(cols));
    this.gridEl.style.setProperty('--rows', String(rows));

    const onPath = new Set(this.path);
    const existingCells = this.gridEl.querySelectorAll('.z-cell');

    // Build grid cells and walls if not present or grid size changed
    if (existingCells.length !== n) {
      // Remove old cells and numbers
      this.gridEl.querySelectorAll('.z-cell, .z-num').forEach((el) => el.remove());

      // Create wall box-shadows (high-contrast barriers)
      const w = '4px';
      const col = 'var(--wall-col)';

      for (let i = 0; i < n; i++) {
        const cell = document.createElement('div');
        cell.className = 'z-cell';
        cell.dataset.cell = String(i);

        const shadows: string[] = [];
        const c = i % cols;
        if (c < cols - 1 && this.wallsSet.has(circuitRunWallKey(i, i + 1))) shadows.push(`inset -${w} 0 0 ${col}`);
        if (c > 0 && this.wallsSet.has(circuitRunWallKey(i, i - 1))) shadows.push(`inset ${w} 0 0 ${col}`);
        if (i + cols < n && this.wallsSet.has(circuitRunWallKey(i, i + cols))) shadows.push(`inset 0 -${w} 0 ${col}`);
        if (i - cols >= 0 && this.wallsSet.has(circuitRunWallKey(i, i - cols))) shadows.push(`inset 0 ${w} 0 ${col}`);

        if (shadows.length) {
          cell.style.boxShadow = shadows.join(', ');
        }
        this.gridEl.appendChild(cell);
      }

      // Create checkpoint number badges
      this.config.numbers.forEach((num, cellIndex) => {
        if (!num) return;
        const badge = document.createElement('span');
        badge.className = 'z-num';
        badge.dataset.cell = String(cellIndex);
        badge.style.setProperty('--r', String(Math.floor(cellIndex / cols)));
        badge.style.setProperty('--c', String(cellIndex % cols));
        badge.textContent = String(num);
        this.gridEl.appendChild(badge);
      });
    }

    // Update cell on/off and hinted classes
    const cells = this.gridEl.querySelectorAll('.z-cell');
    cells.forEach((cell, idx) => {
      const isOn = onPath.has(idx);
      const isHinted = this.hintedCell === idx;
      cell.classList.toggle('on', isOn);
      cell.classList.toggle('hinted', isHinted);
    });

    // Update checkpoint reached states
    const badges = this.gridEl.querySelectorAll('.z-num');
    badges.forEach((b) => {
      const cellIdx = Number((b as HTMLElement).dataset.cell);
      b.classList.toggle('reached', onPath.has(cellIdx));
    });

    // Update SVG polyline points
    const pointsStr = this.path
      .map((cell) => `${(cell % cols) + 0.5},${Math.floor(cell / cols) + 0.5}`)
      .join(' ');
    if (this.wirePathEl) {
      this.wirePathEl.setAttribute('points', pointsStr);
    }

    // Update HUD counters
    if (this.displayPowerEl) {
      this.displayPowerEl.textContent = `${this.path.length} / ${n} CELLS`;
    }
    if (this.checkpointCountEl) {
      this.checkpointCountEl.textContent = `${this.totalK} Checkpoints`;
    }
  }

  private switchDifficulty(level: CircuitRunDifficulty) {
    this.mode = 'practice';
    this.difficulty = level;
    this.isWon = false;
    this.timerSeconds = 0;
    this.hintsUsed = 0;
    this.hintedCell = null;
    this.history = [];
    this.boardWrapEl.classList.remove('won');

    const seedNum = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
    const puzzle = generateCircuitRunPuzzle(level, seedNum);
    this.config = {
      id: `circuit-run-practice-${seedNum}`,
      ...puzzle,
    };
    const startCell = this.config.numbers.indexOf(1) >= 0 ? this.config.numbers.indexOf(1) : 0;
    this.path = [startCell];
    this.history = [[startCell]];
    this.totalCells = this.config.rows * this.config.cols;
    this.totalK = circuitRunLastNumber(this.config as unknown as CircuitRunPuzzle);
    this.initWalls();

    // Update SVG viewBox
    const svg = document.getElementById('svg-layer');
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${this.config.cols} ${this.config.rows}`);
    }

    this.displayModeEl.textContent = `PRACTICE (${level.toUpperCase()})`;
    const parSeconds = level === 'easy' ? 120 : level === 'medium' ? 180 : 240;
    this.parDisplayEl.textContent = `Par: ${parSeconds}s`;

    this.render();
    this.drawLead();
    this.statusBannerEl.textContent = `New ${level.toUpperCase()} practice circuit generated.`;
  }

  private switchToDaily() {
    this.mode = 'daily';
    this.isWon = false;
    this.timerSeconds = 0;
    this.hintsUsed = 0;
    this.hintedCell = null;
    this.history = [];
    this.boardWrapEl.classList.remove('won');

    this.config = getOrGenerateCircuitRunConfig(this.dateStr);
    this.difficulty = this.config.level;
    const startCell = this.config.numbers.indexOf(1) >= 0 ? this.config.numbers.indexOf(1) : 0;
    this.path = [startCell];
    this.history = [[startCell]];
    this.totalCells = this.config.rows * this.config.cols;
    this.totalK = circuitRunLastNumber(this.config as unknown as CircuitRunPuzzle);
    this.initWalls();

    const svg = document.getElementById('svg-layer');
    if (svg) {
      svg.setAttribute('viewBox', `0 0 ${this.config.cols} ${this.config.rows}`);
    }

    this.displayModeEl.textContent = 'DAILY CHALLENGE';
    const parSeconds = this.difficulty === 'easy' ? 120 : this.difficulty === 'medium' ? 180 : 240;
    this.parDisplayEl.textContent = `Par: ${parSeconds}s`;

    this.loadSavedState();
    this.render();
    this.drawLead();
    this.statusBannerEl.textContent = 'Trace a continuous circuit from 1 to all checkpoints.';
  }

  private bindEvents() {
    // Pointer drag listeners on grid
    this.gridEl.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    this.gridEl.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    this.gridEl.addEventListener('pointerup', (e) => this.handlePointerUp(e));
    this.gridEl.addEventListener('pointercancel', (e) => this.handlePointerUp(e));

    // Keyboard support
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));

    // Corner HUD buttons
    this.undoBtn?.addEventListener('click', () => this.undo());
    this.clearBtn?.addEventListener('click', () => this.resetCircuit());
    this.hintBtn?.addEventListener('click', () => this.triggerHint());
    this.soundBtn?.addEventListener('click', () => {
      audio.setMuted(audio.enabled);
      this.updateSoundIcon();
    });

    // Exit flow
    const exitBtn = document.getElementById('btn-exit-table');
    exitBtn?.addEventListener('click', () => {
      if (this.isWon || this.path.length <= 1) {
        window.location.href = '/puzzles';
      } else if (this.exitModal && typeof this.exitModal.showModal === 'function') {
        this.exitModal.showModal();
      } else {
        window.location.href = '/puzzles';
      }
    });

    document.getElementById('btn-cancel-exit')?.addEventListener('click', () => {
      this.exitModal?.close();
    });
    document.getElementById('btn-confirm-exit')?.addEventListener('click', () => {
      window.location.href = '/puzzles';
    });

    // Difficulty chip controls
    const chips = document.querySelectorAll<HTMLButtonElement>('.mode-chip');
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const mode = chip.dataset.mode;
        const diff = chip.dataset.diff as CircuitRunDifficulty;
        if (mode === 'daily') {
          this.switchToDaily();
        } else if (diff) {
          this.switchDifficulty(diff);
        }
      });
    });

    // Share buttons
    document.getElementById('btn-share-whatsapp')?.addEventListener('click', () => {
      const scoreRes = evaluateCircuitRunScore(
        this.difficulty,
        this.timerSeconds,
        this.hintsUsed
      );
      const shareText = formatCircuitRunShareText({
        seed: this.config.seed,
        level: this.difficulty,
        timeSeconds: this.timerSeconds,
        stars: scoreRes.stars,
        score: scoreRes.score,
        hintsUsed: this.hintsUsed,
      });
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
      window.open(url, '_blank');
    });

    document.getElementById('btn-share-clipboard')?.addEventListener('click', async () => {
      const scoreRes = evaluateCircuitRunScore(
        this.difficulty,
        this.timerSeconds,
        this.hintsUsed
      );
      const shareText = formatCircuitRunShareText({
        seed: this.config.seed,
        level: this.difficulty,
        timeSeconds: this.timerSeconds,
        stars: scoreRes.stars,
        score: scoreRes.score,
        hintsUsed: this.hintsUsed,
      });
      try {
        await navigator.clipboard.writeText(shareText);
        const clipBtn = document.getElementById('btn-share-clipboard');
        if (clipBtn) clipBtn.innerHTML = `<span class="material-symbols-outlined text-[18px]">check</span> Copied!`;
        setTimeout(() => {
          if (clipBtn) {
            clipBtn.innerHTML = `<span class="material-symbols-outlined text-[18px]">content_copy</span> Copy Results Grid`;
          }
        }, 2000);
      } catch {
        // fallback
      }
    });

    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.victoryModal?.close();
      this.switchDifficulty(this.difficulty);
    });
  }
}

// Instantiate on DOM ready
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new CircuitRunClient();
  });
}
