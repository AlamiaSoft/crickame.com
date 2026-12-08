/**
 * FloodIt — Responsive Play Platform Client
 * Fluid 2-column landscape & stacked portrait layout with Daily + Practice boards,
 * tactile swatches, keyboard 1-6 shortcuts, ear-safe Web Audio chimes, and JuiceDirector.
 */

import {
  adultSound,
  applyFloodItCommand,
  buildFloodItShareText,
  calculateFloodItScore,
  createInitialFloodItState,
  FLOODIT_COLORS,
  generateFloodItConfig,
  getOrGenerateDailyFloodItConfig,
  haptics,
  juice,
  type FloodItConfig,
  type FloodItDifficulty,
  type FloodItState,
} from '@crickiq/game-engine';
import { reportGameScore } from '../services/score-reporter';

class FloodItApp {
  private mode: 'daily' | 'practice' = 'daily';
  private difficulty: FloodItDifficulty = 'standard';
  private dateStr = new Date().toISOString().slice(0, 10);
  private config: FloodItConfig;
  private state: FloodItState;

  private boardEl = document.getElementById('floodit-board')!;
  private swatchGridEl = document.getElementById('swatch-grid')!;
  private hudTurnsEl = document.getElementById('hud-turns')!;
  private hudCoverageEl = document.getElementById('hud-coverage')!;
  private progressBarEl = document.getElementById('hud-progress-bar')!;
  private statusEl = document.getElementById('floodit-status')!;
  private subtitleEl = document.getElementById('floodit-subtitle')!;
  private resultEl = document.getElementById('floodit-result')!;
  private resultTitleEl = document.getElementById('result-title')!;
  private resultCopyEl = document.getElementById('result-copy')!;
  private undoBtn = document.getElementById('btn-undo') as HTMLButtonElement;

  constructor() {
    this.config = getOrGenerateDailyFloodItConfig(this.dateStr);
    this.state = createInitialFloodItState(this.config);

    this.buildSwatches();
    this.bindEvents();
    this.renderBoard(true);
    this.renderHud();
  }

  private buildSwatches(): void {
    this.swatchGridEl.replaceChildren();
    FLOODIT_COLORS.forEach((col, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.dataset.color = String(col.id);
      btn.style.background = `linear-gradient(145deg, ${col.hex}, ${col.swatchHex})`;
      btn.setAttribute('aria-label', `Flood with ${col.name} (key ${idx + 1})`);
      btn.textContent = String(idx + 1);
      btn.addEventListener('click', () => this.flood(col.id));
      this.swatchGridEl.appendChild(btn);
    });
  }

  private bindEvents(): void {
    // Allow clicking any board tile to pick its color!
    this.boardEl.addEventListener('click', (e) => {
      const tile = (e.target as HTMLElement).closest('.floodit-cell') as HTMLElement | null;
      if (!tile || tile.dataset.idx === undefined) return;
      const idx = Number(tile.dataset.idx);
      const color = this.state.board[idx];
      if (color !== undefined) {
        this.flood(color);
      }
    });

    // Keyboard shortcuts 1-6 + Z (undo) + R (reset)
    window.addEventListener('keydown', (e) => {
      if (e.key >= '1' && e.key <= '6') {
        this.flood(Number(e.key) - 1);
      } else if (e.key === 'z' || e.key === 'Z') {
        this.undo();
      } else if (e.key === 'r' || e.key === 'R') {
        this.reset();
      }
    });

    this.undoBtn.addEventListener('click', () => this.undo());
    document.getElementById('btn-reset')?.addEventListener('click', () => this.reset());
    document.getElementById('btn-new')?.addEventListener('click', () => this.startPractice(this.difficulty));
    document.getElementById('btn-next-board')?.addEventListener('click', () => this.startPractice(this.difficulty));

    document.getElementById('btn-share')?.addEventListener('click', async () => {
      const label = this.mode === 'daily' ? `Daily ${this.dateStr}` : `${this.config.size}×${this.config.size}`;
      const text = buildFloodItShareText(this.state, label);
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

    const modePills = document.querySelectorAll<HTMLButtonElement>('.mode-pill');
    modePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        modePills.forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        if (pill.dataset.mode === 'daily') {
          this.startDaily();
        } else {
          const diff = (pill.dataset.diff as FloodItDifficulty) || 'standard';
          this.startPractice(diff);
        }
      });
    });
  }

  private startDaily(): void {
    this.mode = 'daily';
    this.difficulty = 'standard';
    this.config = getOrGenerateDailyFloodItConfig(this.dateStr);
    this.state = createInitialFloodItState(this.config);
    this.subtitleEl.textContent = `Daily Board · ${this.dateStr} (${this.config.size}×${this.config.size})`;
    this.resultEl.hidden = true;
    this.renderBoard(true);
    this.renderHud();
    adultSound.playUiTap();
  }

  private startPractice(diff: FloodItDifficulty): void {
    this.mode = 'practice';
    this.difficulty = diff;
    const seed = (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
    this.config = generateFloodItConfig(diff, seed);
    this.state = createInitialFloodItState(this.config);
    this.subtitleEl.textContent = `Practice · ${this.config.size}×${this.config.size} (${this.config.maxTurns} turns)`;
    this.resultEl.hidden = true;
    this.renderBoard(true);
    this.renderHud();
    adultSound.playUiTap();
  }

  private flood(colorId: number): void {
    const res = applyFloodItCommand(this.state, { type: 'FLOOD', color: colorId }, this.config);
    if (!res.accepted) {
      if (this.state.status === 'playing') {
        adultSound.playMismatch();
      }
      return;
    }

    this.state = res.state;
    this.renderBoard(false);
    this.renderHud();

    if (this.state.status === 'won') {
      adultSound.playVictory();
      haptics.victory();
      juice.celebrate(this.boardEl);
      const rawScore = calculateFloodItScore(this.state);
      this.resultTitleEl.textContent = 'Board Unified!';
      this.resultCopyEl.textContent = `Solved in ${this.state.turnsUsed} / ${this.state.maxTurns} turns`;
      this.resultEl.hidden = false;
      this.statusEl.textContent = 'Brilliant color cascade!';
      void reportGameScore({
        gameId: 'floodit',
        rawScore,
        won: true,
        mode: this.mode,
        mountEl: this.resultEl,
      });
    } else if (this.state.status === 'lost') {
      adultSound.playMismatch();
      haptics.error();
      juice.shake(this.boardEl, 0.5);
      const pct = Math.round((this.state.capturedCount / this.state.totalCells) * 100);
      this.resultTitleEl.textContent = 'Out of Turns';
      this.resultCopyEl.textContent = `Reached ${pct}% coverage. Tap Undo or try a fresh board!`;
      this.resultEl.hidden = false;
      this.statusEl.textContent = 'Out of turns — undo or reset to retry.';
    } else {
      const gain = this.state.lastCapturedGain;
      adultSound.playStep(Math.min(7, Math.floor(gain / 2)));
      haptics.step();
      this.statusEl.textContent =
        gain > 0
          ? `+${gain} tile${gain === 1 ? '' : 's'} flooded! ${this.state.maxTurns - this.state.turnsUsed} turns left.`
          : `${this.state.maxTurns - this.state.turnsUsed} turns left.`;
    }
  }

  private undo(): void {
    const res = applyFloodItCommand(this.state, { type: 'UNDO' }, this.config);
    if (!res.accepted) return;
    this.state = res.state;
    this.resultEl.hidden = true;
    this.renderBoard(false);
    this.renderHud();
    adultSound.playUiTap();
  }

  private reset(): void {
    const res = applyFloodItCommand(this.state, { type: 'RESET' }, this.config);
    this.state = res.state;
    this.resultEl.hidden = true;
    this.renderBoard(false);
    this.renderHud();
    this.statusEl.textContent = 'Board reset. Expand from the top-left corner!';
    adultSound.playUiTap();
  }

  private renderBoard(rebuild: boolean): void {
    const size = this.state.size;
    this.boardEl.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    this.boardEl.style.gridTemplateRows = `repeat(${size}, 1fr)`;

    if (rebuild || this.boardEl.children.length !== this.state.board.length) {
      this.boardEl.replaceChildren();
      const frag = document.createDocumentFragment();
      for (let i = 0; i < this.state.board.length; i++) {
        const div = document.createElement('div');
        div.className = 'floodit-cell';
        div.dataset.idx = String(i);
        frag.appendChild(div);
      }
      this.boardEl.appendChild(frag);
    }

    const cells = this.boardEl.children;
    for (let i = 0; i < this.state.board.length; i++) {
      const el = cells[i] as HTMLElement | undefined;
      if (!el) continue;
      const col = FLOODIT_COLORS[this.state.board[i] ?? 0]!;
      el.style.backgroundColor = col.hex;
    }
  }

  private renderHud(): void {
    const pct = Math.round((this.state.capturedCount / Math.max(1, this.state.totalCells)) * 100);
    this.hudTurnsEl.textContent = `${this.state.turnsUsed} / ${this.state.maxTurns}`;
    this.hudCoverageEl.textContent = `${pct}%`;
    this.progressBarEl.style.width = `${Math.max(2, pct)}%`;
    this.undoBtn.disabled = this.state.boardHistory.length === 0;

    const activeColor = this.state.board[0];
    this.swatchGridEl.querySelectorAll<HTMLButtonElement>('.swatch-btn').forEach((btn) => {
      const isCurrent = Number(btn.dataset.color) === activeColor;
      btn.classList.toggle('is-active', isCurrent);
      btn.disabled = isCurrent || this.state.status !== 'playing';
    });
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new FloodItApp();
  });
}
