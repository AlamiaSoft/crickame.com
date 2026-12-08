/**
 * GamePad Virtual Piano & Music Studio Controller
 * Pure DOM/TypeScript architecture with zero external UI dependencies.
 * Supports multi-touch polyphonic glissando, desktop keyboard bindings,
 * dual Rainbow/Studio skins, and guided falling-notes mode.
 */

import {
  VirtualPianoEngine,
  DrumSynthesizer,
  getAllSongs,
  getSongById,
  platformBgm,
  kidsMusic,
  type PianoSkinId,
  type SongDefinition,
} from '@crickiq/game-engine';
import '../components/shell/kids-nav';
import { bindFullscreenButton } from '../services/fullscreen';

export class PianoApp {
  private engine: VirtualPianoEngine;
  private drums: DrumSynthesizer;
  private activeSong: SongDefinition;
  private drumRunning: boolean = false;
  private guidedRunning: boolean = false;
  private animFrameId: number | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private activeTouchIds: Map<number, string> = new Map();

  constructor() {
    // Ensure global BGM & Kids Music Box never overlap Piano audio
    platformBgm.stop();
    kidsMusic.stop();

    this.engine = new VirtualPianoEngine({
      startOctave: 3,
      octaveCount: 2,
      skin: 'adult_studio',
    });
    this.drums = new DrumSynthesizer();
    this.activeSong = getAllSongs()[0]!;

    this.initDOM();
    this.renderKeys();
    this.setupListeners();
    this.setupCanvas();
  }

  private initDOM(): void {
    const songSelect = document.getElementById('piano-song-select') as HTMLSelectElement | null;
    if (songSelect) {
      songSelect.innerHTML = '';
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

      songSelect.appendChild(groupKids);
      songSelect.appendChild(groupCross);
      songSelect.appendChild(groupAdult);

      songSelect.addEventListener('change', () => {
        const found = getSongById(songSelect.value);
        if (found) {
          this.activeSong = found;
          if (this.drumRunning) {
            this.drums.start(found.drumGroove, found.bpm);
          }
          if (this.guidedRunning) {
            this.engine.startGuidedSong(found);
          }
        }
      });
    }
  }

  private renderKeys(): void {
    const wrapper = document.getElementById('piano-keys-wrapper');
    const bed = document.getElementById('piano-bed');
    if (!wrapper || !bed) return;

    wrapper.innerHTML = '';
    const skin = this.engine.getSkin();
    const isRainbow = skin.id === 'kids_rainbow';

    bed.className = `piano-bed ${isRainbow ? 'skin-rainbow' : 'skin-studio'}`;

    const whiteKeys = this.engine.getWhiteKeys();
    const blackKeys = this.engine.getBlackKeys();

    // Render White Keys
    whiteKeys.forEach((key) => {
      const el = document.createElement('div');
      el.className = `piano-white-key key-note-${key.pitchClass}`;
      el.id = `key-${key.note}`;
      el.style.left = `${key.leftPercent}%`;
      el.style.width = `${key.widthPercent}%`;
      el.dataset.note = key.note;

      const subLabel = isRainbow ? (key.animalEmoji || key.pitchClass) : (key.keyboardBinding || key.solfege || '');
      el.innerHTML = `
        ${isRainbow && key.animalEmoji ? `<span class="key-label-emoji">${key.animalEmoji}</span>` : ''}
        <span class="key-label-note">${key.note}</span>
        <span class="key-label-sub">${subLabel}</span>
      `;

      wrapper.appendChild(el);
    });

    // Render Black Keys (layered on top)
    blackKeys.forEach((key) => {
      const el = document.createElement('div');
      el.className = 'piano-black-key';
      el.id = `key-${key.note.replace('#', 's')}`;
      el.style.left = `${key.leftPercent}%`;
      el.style.width = `${key.widthPercent}%`;
      el.dataset.note = key.note;

      el.innerHTML = `
        <span class="key-label-note">${key.note}</span>
        <span class="key-label-sub">${key.keyboardBinding || ''}</span>
      `;

      wrapper.appendChild(el);
    });

    this.updateHUD();
  }

  private updateHUD(): void {
    const octaveDisplay = document.getElementById('piano-octave-display');
    if (octaveDisplay) {
      const start = this.engine.getStartOctave();
      const count = this.engine.getOctaveCount();
      octaveDisplay.textContent = `C${start} – B${start + count - 1}`;
    }
  }

  private setupListeners(): void {
    const wrapper = document.getElementById('piano-keys-wrapper');
    if (wrapper) {
      // Pointer down
      wrapper.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        wrapper.setPointerCapture(e.pointerId);
        const target = (e.target as HTMLElement).closest('[data-note]') as HTMLElement | null;
        if (target && target.dataset.note) {
          const note = target.dataset.note;
          this.activeTouchIds.set(e.pointerId, note);
          this.pressKey(note, e.pointerId);
        }
      });

      // Pointer move (glissando slide across keys)
      wrapper.addEventListener('pointermove', (e) => {
        if (!this.activeTouchIds.has(e.pointerId)) return;
        const currentElem = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const keyElem = currentElem?.closest('[data-note]') as HTMLElement | null;
        const newNote = keyElem?.dataset.note || null;
        const oldNote = this.activeTouchIds.get(e.pointerId);

        if (newNote && newNote !== oldNote) {
          if (oldNote) this.releaseKey(oldNote, e.pointerId);
          this.activeTouchIds.set(e.pointerId, newNote);
          this.pressKey(newNote, e.pointerId);
        }
      });

      // Pointer up / cancel
      const handlePointerEnd = (e: PointerEvent) => {
        const note = this.activeTouchIds.get(e.pointerId);
        if (note) {
          this.releaseKey(note, e.pointerId);
          this.activeTouchIds.delete(e.pointerId);
        }
      };
      wrapper.addEventListener('pointerup', handlePointerEnd);
      wrapper.addEventListener('pointercancel', handlePointerEnd);
    }

    // Physical Keyboard Bindings
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const res = this.engine.handleKeyDown(e.key, e.repeat);
      if (res) {
        this.highlightKey(res.key.id, true);
        if (res.guidedResult?.judgement) {
          this.showJudgement(res.guidedResult.judgement);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.engine.handleKeyUp(e.key);
      const activeNotes = new Set(this.engine.getActiveNotes());
      document.querySelectorAll('.piano-white-key, .piano-black-key').forEach((el) => {
        const note = (el as HTMLElement).dataset.note;
        if (note && !activeNotes.has(note)) {
          el.classList.remove('is-active');
        }
      });
    });

    // Standardized Fullscreen (disable F hotkey because F plays piano note F!)
    bindFullscreenButton(document.getElementById('btn-piano-fullscreen'), {
      enableHotkey: false,
    });

    // Octave Shift Buttons
    document.getElementById('btn-octave-down')?.addEventListener('click', () => {
      this.engine.shiftOctave(-1);
      this.renderKeys();
    });
    document.getElementById('btn-octave-up')?.addEventListener('click', () => {
      this.engine.shiftOctave(1);
      this.renderKeys();
    });

    // 2-Octave vs 3-Octave count toggle
    document.getElementById('btn-octave-count')?.addEventListener('click', () => {
      const next = this.engine.getOctaveCount() === 2 ? 3 : 2;
      this.engine.setOctaveCount(next);
      const btn = document.getElementById('btn-octave-count');
      if (btn) btn.textContent = `${next} Octaves`;
      this.renderKeys();
    });

    // Skin Toggle (Rainbow vs Studio)
    document.getElementById('btn-skin-toggle')?.addEventListener('click', () => {
      const current = this.engine.getSkin().id;
      const next: PianoSkinId = current === 'adult_studio' ? 'kids_rainbow' : 'adult_studio';
      this.engine.setSkin(next);
      const btn = document.getElementById('btn-skin-toggle');
      if (btn) btn.textContent = next === 'kids_rainbow' ? '🌈 Rainbow' : '🎹 Studio';
      this.renderKeys();
    });

    // Drum Accompaniment Toggle
    document.getElementById('btn-drums-toggle')?.addEventListener('click', () => {
      this.drumRunning = !this.drumRunning;
      const btn = document.getElementById('btn-drums-toggle');
      if (this.drumRunning) {
        this.drums.start(this.activeSong.drumGroove, this.activeSong.bpm);
        if (btn) {
          btn.classList.add('bg-emerald-600', 'text-white');
          btn.classList.remove('bg-[#141B33]', 'text-[#B4BEE0]');
        }
      } else {
        this.drums.stop();
        if (btn) {
          btn.classList.remove('bg-emerald-600', 'text-white');
          btn.classList.add('bg-[#141B33]', 'text-[#B4BEE0]');
        }
      }
    });

    // Guided Mode Play/Stop
    document.getElementById('btn-guided-toggle')?.addEventListener('click', () => {
      this.guidedRunning = !this.guidedRunning;
      const btn = document.getElementById('btn-guided-toggle');
      const canvasContainer = document.getElementById('guided-canvas-container');

      if (this.guidedRunning) {
        this.engine.startGuidedSong(this.activeSong);
        if (canvasContainer) canvasContainer.classList.remove('hidden');
        if (btn) {
          btn.textContent = '⏹ Stop Song';
          btn.classList.add('bg-amber-600', 'text-white');
        }
        this.startCanvasLoop();
      } else {
        this.engine.stopGuided();
        if (canvasContainer) canvasContainer.classList.add('hidden');
        if (btn) {
          btn.textContent = '▶ Play Song';
          btn.classList.remove('bg-amber-600', 'text-white');
        }
        this.stopCanvasLoop();
        this.clearTargetHighlights();
      }
    });
  }

  private pressKey(note: string, pointerId?: number): void {
    const res = pointerId !== undefined
      ? this.engine.pointerDown(pointerId, note)
      : this.engine.pressNote(note);

    this.highlightKey(note, true);

    if (res?.guidedResult?.judgement) {
      this.showJudgement(res.guidedResult.judgement);
    }
  }

  private releaseKey(note: string, pointerId?: number): void {
    if (pointerId !== undefined) {
      this.engine.pointerUp(pointerId);
    } else {
      this.engine.releaseNote(note);
    }
    this.highlightKey(note, false);
  }

  private highlightKey(note: string, active: boolean): void {
    const safeId = note.replace('#', 's');
    const el = document.getElementById(`key-${safeId}`);
    if (el) {
      if (active) {
        el.classList.add('is-active');
      } else {
        el.classList.remove('is-active');
      }
    }
  }

  private showJudgement(judgement: string): void {
    const banner = document.getElementById('guided-judgement-banner');
    if (!banner) return;

    banner.textContent = judgement.toUpperCase();
    banner.className = `guided-judgement font-black text-xs px-2.5 py-1 rounded-md transition-all ${
      judgement === 'perfect' ? 'bg-amber-400 text-slate-900 shadow-md shadow-amber-400/30' :
      judgement === 'great' ? 'bg-emerald-400 text-slate-900' :
      'bg-slate-700 text-white'
    }`;
  }

  private clearTargetHighlights(): void {
    document.querySelectorAll('.is-target').forEach((el) => el.classList.remove('is-target'));
  }

  private setupCanvas(): void {
    this.canvas = document.getElementById('piano-guided-canvas') as HTMLCanvasElement | null;
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
      this.resizeCanvas();
      window.addEventListener('resize', () => this.resizeCanvas());
    }
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * (window.devicePixelRatio || 1);
    this.canvas.height = rect.height * (window.devicePixelRatio || 1);
    if (this.ctx) {
      this.ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
    }
  }

  private startCanvasLoop(): void {
    if (this.animFrameId === null) {
      let lastTime = performance.now();
      const loop = (time: number) => {
        const dt = (time - lastTime) / 1000;
        lastTime = time;

        this.updateGuidedState(dt);
        this.renderCanvas();

        if (this.guidedRunning) {
          this.animFrameId = requestAnimationFrame(loop);
        } else {
          this.animFrameId = null;
        }
      };
      this.animFrameId = requestAnimationFrame(loop);
    }
  }

  private stopCanvasLoop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private updateGuidedState(dt: number): void {
    const snap = this.engine.updateGuided(dt);
    if (!snap) return;

    this.clearTargetHighlights();
    snap.targetNotes.forEach((targetNote) => {
      const safeId = targetNote.replace('#', 's');
      const el = document.getElementById(`key-${safeId}`);
      if (el) el.classList.add('is-target');
    });

    if (snap.completed) {
      this.guidedRunning = false;
      const btn = document.getElementById('btn-guided-toggle');
      if (btn) btn.textContent = '🎉 Song Complete!';
      this.stopCanvasLoop();
    }
  }

  private renderCanvas(): void {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width / (window.devicePixelRatio || 1);
    const h = this.canvas.height / (window.devicePixelRatio || 1);

    this.ctx.clearRect(0, 0, w, h);

    const controller = this.engine.getGuidedController();
    if (!controller) return;
    const snap = controller.getSnapshot();

    // Draw falling notes
    snap.visibleNotes.forEach((note) => {
      const key = this.engine.getKeys().find((k) => k.note === note.note);
      if (!key) return;

      const x = (key.leftPercent / 100) * w;
      const kw = (key.widthPercent / 100) * w;
      const y = note.yProgress * h;

      if (this.ctx) {
        this.ctx.fillStyle = key.isBlack ? '#F59E0B' : '#38BDF8';
        this.ctx.globalAlpha = 0.85;
        this.ctx.beginPath();
        this.ctx.roundRect(x + 2, y - 24, Math.max(8, kw - 4), 24, 6);
        this.ctx.fill();
        this.ctx.globalAlpha = 1;
      }
    });
  }
}

// Bootstrap on DOM ready
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new PianoApp();
  });
}
