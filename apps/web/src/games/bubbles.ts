/**
 * GamePad Melody Bubbles Controller
 * Pure DOM/Canvas/TypeScript implementation with zero framework overhead.
 * Handles 60fps upward bubble floating, guaranteed melody progression for Kids,
 * timing ring precision for Adults, and adaptive drum beats.
 */

import {
  MelodyBubblesEngine,
  DrumSynthesizer,
  getAllSongs,
  getSongById,
  particles,
  haptics,
  platformBgm,
  kidsMusic,
  type MelodyBubblesMode,
  type SongDefinition,
} from '@crickiq/game-engine';
import '../components/shell/kids-nav';
import { bindFullscreenButton } from '../services/fullscreen';

export class MelodyBubblesApp {
  private engine: MelodyBubblesEngine;
  private drums: DrumSynthesizer;
  private activeSong: SongDefinition;
  private mode: MelodyBubblesMode = 'kids';
  private drumRunning: boolean = false;
  private lastTime: number = performance.now();
  private field: HTMLElement | null = null;

  constructor() {
    // Ensure global BGM & Kids Music Box never overlap Melody Bubbles audio
    platformBgm.stop();
    kidsMusic.stop();

    this.activeSong = getAllSongs()[0]!;
    this.engine = new MelodyBubblesEngine({
      mode: this.mode,
      song: this.activeSong,
    });
    this.drums = new DrumSynthesizer();

    this.initDOM();
    this.setupListeners();
    this.startLoop();
  }

  private initDOM(): void {
    this.field = document.getElementById('bubbles-field');

    // Populate songs dropdown
    const select = document.getElementById('bubbles-song-select') as HTMLSelectElement | null;
    if (select) {
      select.innerHTML = '';
      const songs = getAllSongs();

      const groupKids = document.createElement('optgroup');
      groupKids.label = '🌟 Kids Zone Songs';
      const groupCross = document.createElement('optgroup');
      groupCross.label = '🎶 All Ages / Cross-Over';
      const groupAdult = document.createElement('optgroup');
      groupAdult.label = '🎹 Adult & Zen Lofi';

      songs.forEach((song) => {
        const opt = document.createElement('option');
        opt.value = song.id;
        opt.textContent = `${song.title} (${song.bpm} BPM)`;
        if (song.audience === 'kids') groupKids.appendChild(opt);
        else if (song.audience === 'crossover') groupCross.appendChild(opt);
        else groupAdult.appendChild(opt);
      });

      select.appendChild(groupKids);
      select.appendChild(groupCross);
      select.appendChild(groupAdult);

      select.addEventListener('change', () => {
        const found = getSongById(select.value);
        if (found) {
          this.activeSong = found;
          this.engine.setSong(found);
          if (this.drumRunning) {
            this.drums.start(found.drumGroove, found.bpm);
          }
          this.resetHUD();
        }
      });
    }
  }

  private setupListeners(): void {
    // Mode toggle (Kids vs Adult)
    document.getElementById('btn-mode-kids')?.addEventListener('click', () => {
      this.setMode('kids');
    });
    document.getElementById('btn-mode-adult')?.addEventListener('click', () => {
      this.setMode('adult');
    });

    // Drum Accompaniment toggle
    document.getElementById('btn-drums-toggle')?.addEventListener('click', () => {
      this.drumRunning = !this.drumRunning;
      const btn = document.getElementById('btn-drums-toggle');
      if (this.drumRunning) {
        this.drums.start(this.activeSong.drumGroove, this.activeSong.bpm);
        btn?.classList.add('bg-emerald-600', 'text-white');
        btn?.classList.remove('bg-[#141B33]', 'text-[#B4BEE0]');
      } else {
        this.drums.stop();
        btn?.classList.remove('bg-emerald-600', 'text-white');
        btn?.classList.add('bg-[#141B33]', 'text-[#B4BEE0]');
      }
    });

    // Standardized Fullscreen
    bindFullscreenButton(document.getElementById('btn-bubbles-fullscreen'));

    // Bubble Tap Handler (Event Delegation on Field)
    if (this.field) {
      this.field.addEventListener('pointerdown', (e) => {
        const bubble = (e.target as HTMLElement).closest('.melody-bubble') as HTMLElement | null;
        if (!bubble || !bubble.dataset.id) return;

        const id = parseInt(bubble.dataset.id, 10);
        this.handleBubblePop(id, e.clientX, e.clientY);
      });
    }
  }

  private setMode(mode: MelodyBubblesMode): void {
    this.mode = mode;
    this.engine.setMode(mode);

    const btnKids = document.getElementById('btn-mode-kids');
    const btnAdult = document.getElementById('btn-mode-adult');

    if (mode === 'kids') {
      btnKids?.classList.add('bg-[#1769F5]', 'text-white');
      btnKids?.classList.remove('bg-[#141B33]', 'text-[#B4BEE0]');
      btnAdult?.classList.remove('bg-[#1769F5]', 'text-white');
      btnAdult?.classList.add('bg-[#141B33]', 'text-[#B4BEE0]');
    } else {
      btnAdult?.classList.add('bg-[#1769F5]', 'text-white');
      btnAdult?.classList.remove('bg-[#141B33]', 'text-[#B4BEE0]');
      btnKids?.classList.remove('bg-[#1769F5]', 'text-white');
      btnKids?.classList.add('bg-[#141B33]', 'text-[#B4BEE0]');
    }

    this.resetHUD();
  }

  private handleBubblePop(id: number, clickX: number, clickY: number): void {
    const res = this.engine.popBubble(id);
    if (!res.popped) return;

    haptics.step();

    // Trigger visual particles
    if (this.mode === 'kids') {
      particles.createStars(clickX, clickY, 8);
    } else {
      particles.createSparks(clickX, clickY, 10, '#93C5FD');
    }

    // Show Pop Banner Feedback
    this.showPopFeedback(res.judgement, res.playedNote?.note, res.playedNote?.lyric);

    this.updateHUD();
  }

  private showPopFeedback(judgement?: string, note?: string, lyric?: string): void {
    const banner = document.getElementById('pop-feedback');
    if (!banner) return;

    const judgeText = judgement ? judgement.toUpperCase() : 'POP!';
    const noteText = note || '';
    const lyricText = lyric ? `"${lyric}"` : '';

    banner.innerHTML = `
      <div class="px-3 py-1 rounded-full font-black text-xs ${
        judgement === 'perfect' ? 'bg-amber-400 text-slate-900 shadow-lg shadow-amber-400/40' :
        judgement === 'great' ? 'bg-emerald-400 text-slate-900' :
        'bg-[#1769F5] text-white'
      }">
        ${judgeText} ${noteText} ${lyricText}
      </div>
    `;

    banner.classList.remove('hidden');
  }

  private startLoop(): void {
    this.engine.start();
    this.lastTime = performance.now();

    const frame = (time: number) => {
      const dt = Math.min((time - this.lastTime) / 1000, 0.1);
      this.lastTime = time;

      this.engine.update(dt);
      this.render();

      requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  }

  private render(): void {
    if (!this.field) return;

    const snap = this.engine.getSnapshot();

    // Remove expired bubble elements
    const existingIds = new Set(snap.bubbles.map((b) => String(b.id)));
    const domBubbles = this.field.querySelectorAll('.melody-bubble');
    domBubbles.forEach((el) => {
      const id = (el as HTMLElement).dataset.id;
      if (id && !existingIds.has(id)) {
        el.remove();
      }
    });

    const nextNote = snap.nextExpectedNote?.note || '';
    const nextLyric = snap.nextExpectedNote?.lyric || '';

    // Update or create active bubbles
    snap.bubbles.forEach((b) => {
      let el = this.field!.querySelector(`[data-id="${b.id}"]`) as HTMLElement | null;
      const pixelRadius = Math.round(b.radiusNorm * 480);

      if (!el) {
        el = document.createElement('div');
        el.className = `melody-bubble ${this.mode === 'kids' ? 'bubble-kids' : 'bubble-adult'}`;
        el.dataset.id = String(b.id);
        el.style.width = `${pixelRadius * 2}px`;
        el.style.height = `${pixelRadius * 2}px`;

        if (this.mode === 'kids') {
          el.style.backgroundColor = b.color;
          const badge = b.iconType === 'star' ? '⭐' : String(b.displayNumber);
          el.innerHTML = `
            <span class="bubble-kids-badge">${badge}</span>
            <span class="bubble-kids-label">${nextNote || 'TAP'}</span>
          `;
        } else {
          el.innerHTML = `
            <span class="bubble-adult-note">${nextNote || '♪'}</span>
            ${nextLyric ? `<span class="bubble-adult-lyric">${nextLyric}</span>` : ''}
            <div class="bubble-timing-ring" id="ring-${b.id}"></div>
          `;
        }

        this.field!.appendChild(el);
      }

      // Update position (x is 0..1, y is -0.12..1.06)
      el.style.left = `${b.x * 100}%`;
      el.style.top = `${b.y * 100}%`;

      // Update timing ring in adult mode
      if (this.mode === 'adult') {
        const ring = el.querySelector('.bubble-timing-ring') as HTMLElement | null;
        if (ring) {
          const ringDim = pixelRadius * 2 * Math.max(1, b.ringScale);
          ring.style.width = `${ringDim}px`;
          ring.style.height = `${ringDim}px`;
        }
      }
    });

    if (snap.completed) {
      this.handleSongComplete();
    }
  }

  private handleSongComplete(): void {
    const scoreVal = this.engine.getSnapshot().score;
    const banner = document.getElementById('pop-feedback');
    if (banner) {
      banner.innerHTML = `
        <div class="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2">
          <span>🎉 SONG COMPLETE!</span>
          <span class="font-bold">Score: ${scoreVal}</span>
        </div>
      `;
    }
  }

  private updateHUD(): void {
    const snap = this.engine.getSnapshot();

    const scoreEl = document.getElementById('bubbles-score');
    if (scoreEl) scoreEl.textContent = String(snap.score);

    const comboEl = document.getElementById('bubbles-combo');
    if (comboEl) comboEl.textContent = `${snap.combo}x`;

    const progressEl = document.getElementById('bubbles-progress');
    if (progressEl && snap.totalNotesCount > 0) {
      const pct = Math.round((snap.notesPlayedCount / snap.totalNotesCount) * 100);
      progressEl.textContent = `${pct}%`;
    }
  }

  private resetHUD(): void {
    const banner = document.getElementById('pop-feedback');
    if (banner) banner.classList.add('hidden');
    this.updateHUD();
  }
}

// Bootstrap on DOM ready
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new MelodyBubblesApp();
  });
}
