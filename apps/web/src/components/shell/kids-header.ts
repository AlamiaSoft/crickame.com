/**
 * GamePad Kids Zone Unified Header Component
 * Native Web Component `<gamepad-kids-header back-href="/kids" show-fullscreen="true">`
 *
 * - Mobile-safe spacing (zero overlap between KIDS badge, Music Box, Streak & Fullscreen)
 * - Honest streak count (starts at 0 — never fabricates a 1D streak on 0 plays)
 * - Preserves COPPA exit isolation when `back-href` is omitted (on /kids hub)
 */

import { kidsMusic, kidsSound } from '@crickiq/game-engine';
import { bindFullscreenButton, isFullscreenActive } from '../../services/fullscreen';

const BaseElement =
  typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

function readHonestKidsStreak(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = localStorage.getItem('gpad_kids_progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.dailyLog && parsed.dailyLog.length > 0 && typeof parsed.activeStreakDays === 'number') {
        return parsed.activeStreakDays;
      }
    }
  } catch {
    // ignore
  }
  return 0;
}

export class GamepadKidsHeader extends BaseElement {
  static get observedAttributes(): string[] {
    return ['back-href', 'show-fullscreen'];
  }

  private cleanupFullscreen: (() => void) | null = null;

  connectedCallback(): void {
    this.render();
  }

  disconnectedCallback(): void {
    if (this.cleanupFullscreen) {
      this.cleanupFullscreen();
      this.cleanupFullscreen = null;
    }
  }

  attributeChangedCallback(): void {
    this.render();
  }

  private render(): void {
    if (this.cleanupFullscreen) {
      this.cleanupFullscreen();
      this.cleanupFullscreen = null;
    }

    const backHref = this.getAttribute('back-href') || '';
    const showFullscreen = this.getAttribute('show-fullscreen') === 'true';
    const isPlaying = kidsMusic.isMusicEnabled();
    const streak = readHonestKidsStreak();
    const fsActive = isFullscreenActive();

    this.innerHTML = `
      <header class="sticky top-0 z-40 backdrop-blur-md bg-[#2A186E]/90 border-b border-white/10 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 pt-safe font-['Inter',sans-serif]">
        <div class="flex items-center gap-2 min-w-0 shrink">
          ${backHref ? `
            <a href="${backHref}" aria-label="Back to Kids Zone" title="Back to Kids Zone" class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center text-white transition shrink-0 text-decoration-none">
              <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            </a>
          ` : ''}
          <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <img src="/assets/gamepad-logo.webp" alt="GAMEPAD.win" class="h-7 sm:h-8 w-auto object-contain drop-shadow shrink-0">
            <span class="bg-[#FFD66B] text-[#1B1150] font-black text-[9px] sm:text-[10px] tracking-wider px-2 py-0.5 rounded-full uppercase whitespace-nowrap shrink-0">KIDS</span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button type="button" id="kids-header-music-btn" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all cursor-pointer border-0 active:scale-95" title="Toggle Music Box" aria-label="Toggle Music Box">
            <span class="material-symbols-outlined text-[19px] ${isPlaying ? 'text-[#FFD66B]' : 'text-white/50'}" id="kids-header-music-icon">${isPlaying ? 'music_note' : 'music_off'}</span>
          </button>

          <div class="inline-flex items-center gap-1.5 bg-[#1B1150] border border-[#FFD66B]/35 px-2.5 sm:px-3 h-9 rounded-full shadow-inner whitespace-nowrap" title="Learning Streak">
            <span class="material-symbols-outlined text-[15px] text-[#FF5A5F]" style="font-variation-settings: 'FILL' 1;">local_fire_department</span>
            <span id="kids-header-streak-val" class="font-['Space_Grotesk'] text-xs font-bold text-[#FFD66B]">${streak}</span>
          </div>

          ${showFullscreen ? `
            <button type="button" id="kids-header-fs-btn" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer border-0 active:scale-95" aria-label="${fsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}" title="${fsActive ? 'Exit Fullscreen' : 'Fullscreen'}">
              <span id="kids-header-fs-icon" class="material-symbols-outlined text-[19px]">${fsActive ? 'fullscreen_exit' : 'fullscreen'}</span>
            </button>
          ` : ''}
        </div>
      </header>
    `;

    const musicBtn = this.querySelector('#kids-header-music-btn');
    const musicIcon = this.querySelector('#kids-header-music-icon');
    musicBtn?.addEventListener('click', () => {
      kidsMusic.toggle();
      const playing = kidsMusic.isMusicEnabled();
      if (musicIcon) {
        musicIcon.textContent = playing ? 'music_note' : 'music_off';
        musicIcon.className = `material-symbols-outlined text-[19px] ${playing ? 'text-[#FFD66B]' : 'text-white/50'}`;
      }
    });

    if (showFullscreen) {
      const fsBtn = this.querySelector<HTMLElement>('#kids-header-fs-btn');
      const fsIcon = this.querySelector<HTMLElement>('#kids-header-fs-icon');
      this.cleanupFullscreen = bindFullscreenButton(fsBtn, {
        targetEl: typeof document !== 'undefined' ? document.documentElement : null,
        iconEl: fsIcon,
        onToggle: () => kidsSound.playUiTap(),
      });
    }
  }
}

export function registerKidsHeaderComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-kids-header')) {
    customElements.define('gamepad-kids-header', GamepadKidsHeader);
  }
}
