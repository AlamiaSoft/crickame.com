/**
 * SweepIt — Classic Tactile Minesweeper Client
 * Preserves SweepIt's clean classic tile UI as-is while adding responsive landscape/portrait
 * stage sizing, safe opening move, long-press/right-click flagging, chord reveals, and ear-safe audio.
 */

import {
  adultSound,
  applySweepItCommand,
  buildSweepItShareText,
  calculateSweepItScore,
  createInitialSweepItState,
  generateSweepItConfig,
  getOrGenerateDailySweepItConfig,
  haptics,
  juice,
  type SweepItConfig,
  type SweepItDifficulty,
  type SweepItState,
} from '@crickiq/game-engine';
import { reportGameScore } from '../services/score-reporter';

class SweepItApp {
  private mode: 'daily' | 'practice' = 'daily';
  private difficulty: SweepItDifficulty = 'easy';
  private tool: 'dig' | 'flag' = 'dig';
  private dateStr = new Date().toISOString().slice(0, 10);
  private config: SweepItConfig;
  private state: SweepItState;
  private timerHandle: number | null = null;
  private longPressTimer: number | null = null;
  private suppressNextClick = false;

  private boardEl = document.getElementById('sweepit-board')!;
  private hudMinesEl = document.getElementById('hud-mines')!;
  private hudSafeEl = document.getElementById('hud-safe')!;
  private hudTimerEl = document.getElementById('hud-timer')!;
  private statusEl = document.getElementById('sweepit-status')!;
  private subtitleEl = document.getElementById('sweepit-subtitle')!;
  private resultEl = document.getElementById('sweepit-result')!;
  private resultTitleEl = document.getElementById('result-title')!;
  private resultCopyEl = document.getElementById('result-copy')!;
  private digBtn = document.getElementById('btn-tool-dig') as HTMLButtonElement;
  private flagBtn = document.getElementById('btn-tool-flag') as HTMLButtonElement;

  constructor() {
    this.config = getOrGenerateDailySweepItConfig(this.dateStr);
    this.state = createInitialSweepItState(this.config);

    this.bindEvents();
    this.renderBoard(true);
    this.renderHud();
  }

  private startTimerIfNeeded(): void {
    if (this.timerHandle !== null) return;
    this.timerHandle = window.setInterval(() => {
      if (this.state.status === 'playing') {
        this.state.elapsedSeconds += 1;
        this.hudTimerEl.textContent = `${this.state.elapsedSeconds}s`;
      } else {
        this.stopTimer();
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private setTool(next: 'dig' | 'flag'): void {
    this.tool = next;
    this.digBtn.classList.toggle('active', next === 'dig');
    this.flagBtn.classList.toggle('active', next === 'flag');
    adultSound.playUiTap();
  }

  private bindEvents(): void {
    this.digBtn.addEventListener('click', () => this.setTool('dig'));
    this.flagBtn.addEventListener('click', () => this.setTool('flag'));

    // Right-click to flag on desktop
    this.boardEl.addEventListener('contextmenu', (e) => {
      const btn = (e.target as HTMLElement).closest('.sweepit-cell') as HTMLElement | null;
      if (!btn || btn.dataset.idx === undefined) return;
      e.preventDefault();
      this.triggerFlag(Number(btn.dataset.idx));
    });

    // Long-press to flag on mobile touch
    this.boardEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      const btn = (e.target as HTMLElement).closest('.sweepit-cell') as HTMLElement | null;
      if (!btn || btn.dataset.idx === undefined) return;
      const idx = Number(btn.dataset.idx);
      this.clearLongPress();
      this.longPressTimer = window.setTimeout(() => {
        this.suppressNextClick = true;
        this.triggerFlag(idx);
      }, 360);
    });

    this.boardEl.addEventListener('pointerup', () => this.clearLongPress());
    this.boardEl.addEventListener('pointercancel', () => this.clearLongPress());
    this.boardEl.addEventListener('pointermove', () => this.clearLongPress());

    this.boardEl.addEventListener('click', (e) => {
      if (this.suppressNextClick) {
        this.suppressNextClick = false;
        return;
      }
      const btn = (e.target as HTMLElement).closest('.sweepit-cell') as HTMLElement | null;
      if (!btn || btn.dataset.idx === undefined) return;
      const idx = Number(btn.dataset.idx);
      const cell = this.state.cells[idx];
      if (!cell) return;

      if (cell.revealed && cell.adjacentMines > 0) {
        this.triggerChord(idx);
      } else if (this.tool === 'flag') {
        this.triggerFlag(idx);
      } else {
        this.triggerDig(idx);
      }
    });

    document.getElementById('btn-restart')?.addEventListener('click', () => this.resetBoard());
    document.getElementById('btn-new')?.addEventListener('click', () => this.startPractice(this.difficulty));
    document.getElementById('btn-play-again')?.addEventListener('click', () => this.startPractice(this.difficulty));

    document.getElementById('btn-share')?.addEventListener('click', async () => {
      const label = this.mode === 'daily' ? `Daily ${this.dateStr}` : `${this.config.rows}×${this.config.cols}`;
      const text = buildSweepItShareText(this.state, label);
      try {
        await navigator.clipboard.writeText(text);
        const btn = document.getElementById('btn-share');
        if (btn) {
          btn.textContent = 'Copied ✓';
          setTimeout(() => { btn.textContent = 'Copy Share'; }, 1800);
        }
      } catch {
        this.statusEl.textContent = text;
      }
    });

    const chips = document.querySelectorAll<HTMLButtonElement>('.sweepit-mode-chip');
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        if (chip.dataset.mode === 'daily') {
          this.startDaily();
        } else {
          this.startPractice((chip.dataset.diff as SweepItDifficulty) || 'easy');
        }
      });
    });
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private startDaily(): void {
    this.stopTimer();
    this.mode = 'daily';
    this.difficulty = 'easy';
    this.config = getOrGenerateDailySweepItConfig(this.dateStr);
    this.state = createInitialSweepItState(this.config);
    this.subtitleEl.textContent = `Daily Board · ${this.dateStr} (${this.config.rows}×${this.config.cols})`;
    this.resultEl.hidden = true;
    this.renderBoard(true);
    this.renderHud();
    adultSound.playUiTap();
  }

  private startPractice(diff: SweepItDifficulty): void {
    this.stopTimer();
    this.mode = 'practice';
    this.difficulty = diff;
    const seed = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
    this.config = generateSweepItConfig(diff, seed);
    this.state = createInitialSweepItState(this.config);
    this.subtitleEl.textContent = `Practice · ${this.config.rows}×${this.config.cols} · ${this.config.mines} mines`;
    this.resultEl.hidden = true;
    this.renderBoard(true);
    this.renderHud();
    adultSound.playUiTap();
  }

  private resetBoard(): void {
    this.stopTimer();
    this.state = createInitialSweepItState(this.config);
    this.resultEl.hidden = true;
    this.renderBoard(true);
    this.renderHud();
    this.statusEl.textContent = 'Board reset. Tap any square for a safe opening!';
    adultSound.playUiTap();
  }

  private triggerDig(idx: number): void {
    const res = applySweepItCommand(this.state, { type: 'DIG', index: idx }, this.config);
    if (!res.accepted) return;
    this.state = res.state;
    this.afterMove(res.revealedDelta ?? 0);
  }

  private triggerFlag(idx: number): void {
    const res = applySweepItCommand(this.state, { type: 'FLAG', index: idx }, this.config);
    if (!res.accepted) return;
    this.state = res.state;
    adultSound.playUiTap();
    haptics.step();
    if (this.state.status === 'playing') this.startTimerIfNeeded();
    this.renderBoard(false);
    this.renderHud();
  }

  private triggerChord(idx: number): void {
    const res = applySweepItCommand(this.state, { type: 'CHORD', index: idx }, this.config);
    if (!res.accepted) return;
    this.state = res.state;
    this.afterMove(res.revealedDelta ?? 0);
  }

  private afterMove(revealedDelta: number): void {
    if (this.state.status === 'playing') {
      this.startTimerIfNeeded();
      if (revealedDelta > 3) {
        adultSound.playMatch();
      } else {
        adultSound.playStep(revealedDelta % 6);
      }
      haptics.step();
    } else if (this.state.status === 'won') {
      this.stopTimer();
      adultSound.playVictory();
      haptics.victory();
      juice.celebrate(this.boardEl);
      const rawScore = calculateSweepItScore(this.state);
      this.resultTitleEl.textContent = 'You Swept It!';
      this.resultCopyEl.textContent = `Cleared in ${this.state.elapsedSeconds}s`;
      this.resultEl.hidden = false;
      this.statusEl.textContent = 'All safe tiles cleared!';
      void reportGameScore({
        gameId: 'sweepit',
        rawScore,
        won: true,
        mode: this.mode,
        durationSeconds: this.state.elapsedSeconds,
        mountEl: this.resultEl,
      });
    } else if (this.state.status === 'lost') {
      this.stopTimer();
      adultSound.playMismatch();
      haptics.error();
      juice.shake(this.boardEl, 0.6);
      this.resultTitleEl.textContent = 'Boom! Mine Hit';
      this.resultCopyEl.textContent = `Cleared ${this.state.revealedCount} / ${this.state.safeCellsTotal} safe tiles in ${this.state.elapsedSeconds}s.`;
      this.resultEl.hidden = false;
      this.statusEl.textContent = 'Hit a mine — tap Restart or New Board to try again.';
    }

    this.renderBoard(false);
    this.renderHud();
  }

  private renderBoard(rebuild: boolean): void {
    const { rows, cols, cells } = this.state;
    this.boardEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    this.boardEl.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const fontSize = cols >= 12 ? 'clamp(12px, 2.2vw, 18px)' : cols >= 10 ? 'clamp(14px, 2.6vw, 22px)' : 'clamp(16px, 3.2vw, 26px)';

    if (rebuild || this.boardEl.children.length !== cells.length) {
      this.boardEl.replaceChildren();
      const frag = document.createDocumentFragment();
      for (let i = 0; i < cells.length; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sweepit-cell closed';
        btn.dataset.idx = String(i);
        btn.style.fontSize = fontSize;
        frag.appendChild(btn);
      }
      this.boardEl.appendChild(frag);
    }

    const domCells = this.boardEl.children;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
      const el = domCells[i] as HTMLButtonElement | undefined;
      if (!el) continue;

      if (c.exploded) {
        el.className = 'sweepit-cell exploded';
        el.innerHTML = `<img src="/assets/sweepit/bomb.webp" alt="Mine" />`;
      } else if (c.revealed) {
        if (c.hasMine) {
          el.className = 'sweepit-cell open';
          el.innerHTML = `<img src="/assets/sweepit/bomb.webp" alt="Mine" />`;
        } else {
          el.className = `sweepit-cell open${c.adjacentMines > 0 ? ` n${c.adjacentMines}` : ''}`;
          el.textContent = c.adjacentMines > 0 ? String(c.adjacentMines) : '';
        }
      } else if (c.flagged) {
        el.className = 'sweepit-cell closed';
        el.innerHTML = `<img src="/assets/sweepit/flag.webp" alt="Flag" />`;
      } else {
        el.className = 'sweepit-cell closed';
        el.textContent = '';
      }
    }
  }

  private renderHud(): void {
    const minesLeft = this.state.mineCount - this.state.flaggedCount;
    this.hudMinesEl.textContent = String(minesLeft);
    this.hudSafeEl.textContent = `${this.state.revealedCount} / ${this.state.safeCellsTotal}`;
    this.hudTimerEl.textContent = `${this.state.elapsedSeconds}s`;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new SweepItApp();
  });
}
