/**
 * GamePad Match Replay Viewer Component (P10-15)
 * Native Web Component `<gamepad-replay-viewer match-id="...">`
 * Provides timeline scrubbing, step-by-step playback, and event inspection.
 */

class FallbackHTMLElement {
  attributes = new Map<string, string>();
  private listeners = new Map<string, ((e: any) => void)[]>();

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  addEventListener(event: string, handler: (e: any) => void): void {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event)!.push(handler);
  }
  removeEventListener(event: string, handler: (e: any) => void): void {
    const list = this.listeners.get(event);
    if (list) {
      this.listeners.set(event, list.filter((h) => h !== handler));
    }
  }
  dispatchEvent(event: any): boolean {
    const list = this.listeners.get(event?.type ?? '');
    if (list) {
      list.forEach((h) => h(event));
    }
    return true;
  }
  querySelector(_selector: string): any {
    return null;
  }
}

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (FallbackHTMLElement as unknown as typeof HTMLElement);

export class GamepadReplayViewer extends BaseElement {
  private currentSeq = 0;
  private totalSeq = 10;
  private isPlaying = false;
  private playTimer?: ReturnType<typeof setInterval>;

  static get observedAttributes(): string[] {
    return ['match-id', 'total-sequences'];
  }

  connectedCallback(): void {
    this.totalSeq = parseInt(this.getAttribute('total-sequences') || '10', 10);
    this.render();
    this.bindEvents();
  }

  get matchId(): string {
    return this.getAttribute('match-id') || 'match-replay';
  }

  seek(seq: number): void {
    this.currentSeq = Math.max(0, Math.min(seq, this.totalSeq));
    this.updateUI();
    this.dispatchEvent(new CustomEvent('replay:seek', { detail: { sequence: this.currentSeq } }));
  }

  stepForward(): void {
    if (this.currentSeq < this.totalSeq) {
      this.seek(this.currentSeq + 1);
    } else {
      this.pause();
    }
  }

  stepBackward(): void {
    if (this.currentSeq > 0) {
      this.seek(this.currentSeq - 1);
    }
  }

  togglePlay(): void {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  play(): void {
    this.isPlaying = true;
    const playBtn = this.querySelector('#replay-play-btn span');
    if (playBtn) playBtn.textContent = 'pause';

    this.playTimer = setInterval(() => {
      this.stepForward();
    }, 1000);
  }

  pause(): void {
    this.isPlaying = false;
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = undefined;
    }
    const playBtn = this.querySelector('#replay-play-btn span');
    if (playBtn) playBtn.textContent = 'play_arrow';
  }

  private updateUI(): void {
    const seqLabel = this.querySelector('#replay-seq-label');
    if (seqLabel) seqLabel.textContent = `Seq ${this.currentSeq} / ${this.totalSeq}`;

    const scrubber = this.querySelector<HTMLInputElement>('#replay-scrubber');
    if (scrubber) scrubber.value = String(this.currentSeq);

    const progress = (this.currentSeq / this.totalSeq) * 100;
    const bar = this.querySelector<HTMLElement>('#replay-progress-fill');
    if (bar) bar.style.width = `${progress}%`;
  }

  private bindEvents(): void {
    this.querySelector('#replay-prev-btn')?.addEventListener('click', () => this.stepBackward());
    this.querySelector('#replay-next-btn')?.addEventListener('click', () => this.stepForward());
    this.querySelector('#replay-play-btn')?.addEventListener('click', () => this.togglePlay());

    const scrubber = this.querySelector<HTMLInputElement>('#replay-scrubber');
    scrubber?.addEventListener('input', (e) => {
      const val = parseInt((e.target as HTMLInputElement).value, 10);
      this.seek(val);
    });
  }

  private render(): void {
    this.innerHTML = `
      <div class="p-4 rounded-2xl bg-[#0B1742] border border-[#26365F] shadow-xl space-y-3 font-['Nunito_Sans']">
        <!-- Header -->
        <div class="flex items-center justify-between text-xs font-mono">
          <span class="text-cyan-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[16px]">history</span>
            <span>MATCH REPLAY · ${this.matchId}</span>
          </span>
          <span id="replay-seq-label" class="text-slate-400 font-bold">Seq ${this.currentSeq} / ${this.totalSeq}</span>
        </div>

        <!-- Scrubber Track -->
        <div class="relative w-full py-1">
          <input type="range" 
                 id="replay-scrubber" 
                 min="0" 
                 max="${this.totalSeq}" 
                 value="${this.currentSeq}" 
                 class="w-full h-1.5 bg-[#050B2B] rounded-lg appearance-none cursor-pointer accent-[#08BCEB]">
        </div>

        <!-- Controls -->
        <div class="flex items-center justify-between pt-1">
          <div class="flex items-center gap-2">
            <button id="replay-prev-btn" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-white flex items-center justify-center active:scale-95 transition-transform" aria-label="Previous Sequence">
              <span class="material-symbols-outlined text-[18px]">skip_previous</span>
            </button>
            <button id="replay-play-btn" class="w-10 h-10 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] text-white flex items-center justify-center shadow active:scale-95 transition-transform" aria-label="Play/Pause Replay">
              <span class="material-symbols-outlined text-[22px]">play_arrow</span>
            </button>
            <button id="replay-next-btn" class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-white flex items-center justify-center active:scale-95 transition-transform" aria-label="Next Sequence">
              <span class="material-symbols-outlined text-[18px]">skip_next</span>
            </button>
          </div>

          <div class="flex items-center gap-2 text-[11px] font-mono text-slate-400">
            <span>Deterministic Timeline</span>
          </div>
        </div>
      </div>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('gamepad-replay-viewer')) {
  customElements.define('gamepad-replay-viewer', GamepadReplayViewer);
}
