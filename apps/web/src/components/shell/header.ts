/**
 * GamePad Universal Top Header Component (P9-00 + Luminous OS Audio Mixer)
 * Native Web Component `<gamepad-header variant="hub|arena" title="...">`
 *
 * Includes:
 * - Compact Audio Mixer popover (SFX toggle, opt-in BGM toggle, 0–100% Master Volume slider)
 * - Player Dark/Light theme toggle (when enabled by Brand Identity)
 * - Live Streak & Wallet pills
 */

import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  getMasterVolume,
  kidsSound,
  platformBgm,
  setMasterVolume,
  type BgmMood,
} from '@crickiq/game-engine';
import { getActiveAppliedSkin, togglePlayerThemeMode } from '../../services/brand-skin';
import {
  bindFullscreenButton,
  isFullscreenActive,
  resolveSmartBackHref,
} from '../../services/fullscreen';
import {
  PLATFORM_STUDIO_PRESETS,
  getPlatformVisualSettings,
  resetPlatformVisualSettings,
  subscribePlatformVisualSettings,
  updatePlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { triggerPlatformGoogleSignIn } from '../../services/platform-state';
import { openPlatformShopModal } from './cosmetic-shop-modal';

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

function detectBgmMood(): BgmMood {
  if (typeof window === 'undefined') return 'puzzle';
  const p = window.location.pathname.toLowerCase();
  if (p.startsWith('/kids') || p.startsWith('/piano') || p.startsWith('/bubbles') || p.startsWith('/learn') || p.includes('/number-steps')) {
    return 'kids';
  }
  if (
    p.includes('/arcade') ||
    p.includes('/cosmic-dash') ||
    p.includes('/merge-rush') ||
    p.includes('/brickit') ||
    p.includes('/galaxy-invaders')
  ) {
    return 'arcade';
  }
  return 'puzzle';
}

function getBackAriaLabel(href: string): string {
  switch (href) {
    case '/puzzles':
      return 'Back to Puzzles';
    case '/arcade':
      return 'Back to Arcade';
    case '/cards':
      return 'Back to Cards';
    case '/kids':
      return 'Back to Kids Zone';
    default:
      return 'Back to Hub';
  }
}

export class GamepadHeader extends BaseElement {
  static get observedAttributes(): string[] {
    return ['variant', 'title', 'back-href', 'show-pause'];
  }

  private streakCount = 0;
  private coinsCount = 0;
  private isGoogleAuthed = false;
  private avatarUrl = '';
  private audioMenuOpen = false;
  private settingsTab: 'audio' | 'visual' = 'audio';
  private outsideClickHandler: ((e: MouseEvent) => void) | null = null;
  private cleanupFullscreen: (() => void) | null = null;
  private unsubVisualSettings: (() => void) | null = null;

  connectedCallback(): void {
    this.readLocalSession();
    this.render();
    this.listenToSessionUpdates();
  }

  disconnectedCallback(): void {
    if (this.outsideClickHandler && typeof document !== 'undefined') {
      document.removeEventListener('click', this.outsideClickHandler);
      this.outsideClickHandler = null;
    }
    if (this.cleanupFullscreen) {
      this.cleanupFullscreen();
      this.cleanupFullscreen = null;
    }
    if (this.unsubVisualSettings) {
      this.unsubVisualSettings();
      this.unsubVisualSettings = null;
    }
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get variant(): string {
    return this.getAttribute('variant') || 'hub';
  }

  private readLocalSession(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      this.streakCount = parseInt(localStorage.getItem('crickiq_streak') || '0', 10);
      this.coinsCount = parseInt(
        localStorage.getItem('gamepad_wallet_credits') ||
          localStorage.getItem('gamepad_wallet_coins') ||
          '0',
        10
      );
      this.isGoogleAuthed = Boolean(localStorage.getItem('crickiq_google_sub'));
      this.avatarUrl = localStorage.getItem('crickiq_player_avatar') || '';
    } catch {
      // ignore
    }
  }

  private listenToSessionUpdates(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('gamepad-session-updated', (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.player?.streak?.current !== undefined) {
        this.streakCount = detail.player.streak.current || 0;
      } else if (detail?.player?.streaks) {
        this.streakCount = detail.player.streaks.currentStreak || 0;
      }
      if (detail?.player?.wallet?.balance !== undefined) {
        this.coinsCount = detail.player.wallet.balance || 0;
      } else if (detail?.wallet) {
        this.coinsCount = detail.wallet.balance ?? detail.wallet.coins ?? 0;
      }
      if (detail?.player) {
        this.isGoogleAuthed = Boolean(detail.player.googleSub);
        if (detail.player.avatarUrl) this.avatarUrl = detail.player.avatarUrl;
      }
      this.render();
    });

    window.addEventListener('gamepad-wallet-updated', (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail?.balance === 'number') {
        this.coinsCount = detail.balance;
        this.render();
      }
    });

    window.addEventListener('gamepad-auth-changed', () => {
      this.readLocalSession();
      this.render();
    });

    window.addEventListener('gamepad-brand-skin-updated', () => {
      this.render();
    });

    window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
      this.syncAudioControlsUi();
    });

    if (!this.unsubVisualSettings) {
      this.unsubVisualSettings = subscribePlatformVisualSettings(() => {
        this.syncVisualControlsUi();
      });
    }

    if (!this.outsideClickHandler && typeof document !== 'undefined') {
      this.outsideClickHandler = (ev: MouseEvent) => {
        if (!this.audioMenuOpen) return;
        const target = ev.target as Node | null;
        if (target && !this.contains(target)) {
          this.audioMenuOpen = false;
          this.querySelector('#header-audio-popover')?.classList.add('hidden');
        }
      };
      document.addEventListener('click', this.outsideClickHandler);
    }
  }

  private toggleDrawer(): void {
    window.dispatchEvent(new CustomEvent('gamepad:toggle-drawer'));
  }

  private buildAudioControlHtml(compact: boolean): string {
    const sfxOn = !adultSound.isMuted();
    const bgmOn = platformBgm.isEnabled();
    const volPct = Math.round(getMasterVolume() * 100);
    const iconName = !sfxOn || volPct === 0 ? 'volume_off' : volPct < 45 ? 'volume_down' : 'volume_up';
    const btnSize = compact ? 'w-8 h-8 rounded-full' : 'w-8 h-8 sm:w-9 sm:h-9 rounded-full';
    const vs = getPlatformVisualSettings();
    const isAudioTab = this.settingsTab === 'audio';

    return `
      <div class="relative shrink-0" id="header-audio-wrap">
        <button id="header-audio-btn"
                type="button"
                class="relative flex items-center justify-center ${btnSize} p-0 bg-transparent border-0 hover:bg-white/10 text-[#F1F4FF] transition-colors cursor-pointer"
                aria-label="Audio & Volume Settings"
                aria-expanded="${this.audioMenuOpen ? 'true' : 'false'}"
                title="Sound, Music &amp; 3D Visual Settings (${volPct}%)">
          <span id="header-audio-icon" class="material-symbols-outlined text-[18px]">${iconName}</span>
          <span id="header-bgm-dot" class="${bgmOn ? '' : 'hidden '}absolute top-1 right-1 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#08BCEB]"></span>
        </button>

        <div id="header-audio-popover"
             class="${this.audioMenuOpen ? '' : 'hidden '}absolute right-0 mt-2 w-72 max-h-[80dvh] overflow-y-auto overscroll-contain rounded-2xl p-3.5 shadow-2xl z-[60] border"
             style="background: var(--gp-surface, #101733); border-color: var(--gp-border, #28376B); color: var(--gp-text, #F8FAFF);"
             role="dialog"
             aria-label="Quick Settings">
          <div class="grid grid-cols-2 gap-1 p-1 mb-3 rounded-xl bg-white/5 border border-white/10">
            <button id="header-tab-audio"
                    type="button"
                    class="py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      isAudioTab ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45' : 'text-slate-400 hover:text-white border border-transparent'
                    }">
              Audio
            </button>
            <button id="header-tab-visual"
                    type="button"
                    class="py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      !isAudioTab ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45' : 'text-slate-400 hover:text-white border border-transparent'
                    }">
              Neon &amp; 3D
            </button>
          </div>

          <div id="header-pane-audio" class="${isAudioTab ? '' : 'hidden'}">
            <div class="flex items-center justify-between mb-2.5">
              <span class="text-xs font-bold tracking-wide uppercase text-cyan-300">Audio Mixer</span>
              <span id="header-volume-val" class="text-xs font-mono font-bold text-[#FFC21C]">${volPct}%</span>
            </div>

            <div class="mb-3">
              <label for="header-volume-slider" class="sr-only">Master Volume</label>
              <input id="header-volume-slider"
                     type="range"
                     min="0"
                     max="100"
                     step="5"
                     value="${volPct}"
                     class="w-full accent-[#08BCEB] cursor-pointer h-2 rounded-lg" />
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button id="header-sfx-toggle"
                      type="button"
                      class="flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        sfxOn
                          ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }">
                <span class="material-symbols-outlined text-[16px]">${sfxOn ? 'volume_up' : 'volume_off'}</span>
                <span>SFX ${sfxOn ? 'ON' : 'OFF'}</span>
              </button>

              <button id="header-bgm-toggle"
                      type="button"
                      class="flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        bgmOn
                          ? 'bg-violet-500/25 border-violet-400/50 text-violet-200'
                          : 'bg-white/5 border-white/10 text-slate-400'
                      }">
                <span class="material-symbols-outlined text-[16px]">${bgmOn ? 'music_note' : 'music_off'}</span>
                <span>BGM ${bgmOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div id="header-pane-visual" class="${isAudioTab ? 'hidden' : ''} space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold tracking-wide uppercase text-cyan-300">Neon &amp; 3D Studio</span>
              <button id="header-visual-reset"
                      type="button"
                      class="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer">
                Reset
              </button>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button type="button"
                      data-visual-style="gamepad_neon"
                      class="header-visual-style-btn py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        vs.visualStyle === 'gamepad_neon'
                          ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }">
                GAMEPAD Neon
              </button>
              <button type="button"
                      data-visual-style="classic_club"
                      class="header-visual-style-btn py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        vs.visualStyle === 'classic_club'
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                      }">
                Classic Club
              </button>
            </div>

            <div class="grid grid-cols-3 gap-1">
              ${PLATFORM_STUDIO_PRESETS.map((p) => {
                const active =
                  Math.abs(vs.studio.neonGlow - p.studio.neonGlow) < 0.02 &&
                  Math.abs(vs.studio.glowBlur - p.studio.glowBlur) < 0.02 &&
                  Math.abs(vs.studio.lighting - p.studio.lighting) < 0.02 &&
                  Math.abs(vs.studio.neonRim - p.studio.neonRim) < 0.02;
                return `<button type="button"
                        data-visual-preset="${p.id}"
                        class="header-visual-preset-btn py-1.5 px-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                            : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                        }">${p.label}</button>`;
              }).join('')}
            </div>

            <div class="space-y-2 pt-0.5 text-[11px]">
              <label class="block space-y-1">
                <div class="flex justify-between">
                  <span class="font-semibold text-slate-300">Neon Glow</span>
                  <span id="header-val-neonGlow" class="font-mono font-bold text-cyan-300">${Math.round(vs.studio.neonGlow * 100)}%</span>
                </div>
                <input id="header-slider-neonGlow" type="range" min="0" max="1" step="0.02" value="${vs.studio.neonGlow}" class="w-full h-1.5 accent-cyan-400 cursor-pointer" />
              </label>

              <label class="block space-y-1">
                <div class="flex justify-between">
                  <span class="font-semibold text-slate-300">Glow Blur</span>
                  <span id="header-val-glowBlur" class="font-mono font-bold text-cyan-300">${Math.round(vs.studio.glowBlur * 100)}%</span>
                </div>
                <input id="header-slider-glowBlur" type="range" min="0" max="1" step="0.02" value="${vs.studio.glowBlur}" class="w-full h-1.5 accent-cyan-400 cursor-pointer" />
              </label>

              <label class="block space-y-1">
                <div class="flex justify-between">
                  <span class="font-semibold text-slate-300">Studio Lighting</span>
                  <span id="header-val-lighting" class="font-mono font-bold text-amber-300">${Math.round(vs.studio.lighting * 100)}%</span>
                </div>
                <input id="header-slider-lighting" type="range" min="0.7" max="1.4" step="0.02" value="${vs.studio.lighting}" class="w-full h-1.5 accent-amber-400 cursor-pointer" />
              </label>

              <label class="block space-y-1">
                <div class="flex justify-between">
                  <span class="font-semibold text-slate-300">Neon Rim Light</span>
                  <span id="header-val-neonRim" class="font-mono font-bold text-fuchsia-300">${Math.round(vs.studio.neonRim * 100)}%</span>
                </div>
                <input id="header-slider-neonRim" type="range" min="0" max="1" step="0.02" value="${vs.studio.neonRim}" class="w-full h-1.5 accent-fuchsia-400 cursor-pointer" />
              </label>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private syncVisualControlsUi(): void {
    const vs = getPlatformVisualSettings();
    const isAudioTab = this.settingsTab === 'audio';

    this.querySelector('#header-pane-audio')?.classList.toggle('hidden', !isAudioTab);
    this.querySelector('#header-pane-visual')?.classList.toggle('hidden', isAudioTab);

    const tabAudio = this.querySelector('#header-tab-audio');
    const tabVisual = this.querySelector('#header-tab-visual');
    if (tabAudio) {
      tabAudio.className = `py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
        isAudioTab ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45' : 'text-slate-400 hover:text-white border border-transparent'
      }`;
    }
    if (tabVisual) {
      tabVisual.className = `py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
        !isAudioTab ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/45' : 'text-slate-400 hover:text-white border border-transparent'
      }`;
    }

    this.querySelectorAll('.header-visual-style-btn').forEach((btn) => {
      const style = btn.getAttribute('data-visual-style');
      const active = style === vs.visualStyle;
      btn.className = `header-visual-style-btn py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
        active
          ? style === 'classic_club'
            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
            : 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
      }`;
    });

    this.querySelectorAll('.header-visual-preset-btn').forEach((btn) => {
      const pid = btn.getAttribute('data-visual-preset');
      const p = PLATFORM_STUDIO_PRESETS.find((x) => x.id === pid);
      const active = Boolean(
        p &&
          Math.abs(vs.studio.neonGlow - p.studio.neonGlow) < 0.02 &&
          Math.abs(vs.studio.glowBlur - p.studio.glowBlur) < 0.02 &&
          Math.abs(vs.studio.lighting - p.studio.lighting) < 0.02 &&
          Math.abs(vs.studio.neonRim - p.studio.neonRim) < 0.02
      );
      btn.className = `header-visual-preset-btn py-1.5 px-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
        active
          ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
          : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
      }`;
    });

    (['neonGlow', 'glowBlur', 'lighting', 'neonRim'] as const).forEach((key) => {
      const valEl = this.querySelector(`#header-val-${key}`);
      if (valEl) valEl.textContent = `${Math.round(vs.studio[key] * 100)}%`;
      const sl = this.querySelector(`#header-slider-${key}`) as HTMLInputElement | null;
      if (sl && Number(sl.value) !== vs.studio[key]) sl.value = String(vs.studio[key]);
    });
  }

  private syncAudioControlsUi(): void {
    const sfxOn = !adultSound.isMuted();
    const bgmOn = platformBgm.isEnabled();
    const volPct = Math.round(getMasterVolume() * 100);
    const iconName = !sfxOn || volPct === 0 ? 'volume_off' : volPct < 45 ? 'volume_down' : 'volume_up';

    const iconEl = this.querySelector('#header-audio-icon');
    if (iconEl) iconEl.textContent = iconName;

    const bgmDot = this.querySelector('#header-bgm-dot');
    if (bgmDot) bgmDot.classList.toggle('hidden', !bgmOn);

    const volVal = this.querySelector('#header-volume-val');
    if (volVal) volVal.textContent = `${volPct}%`;

    const slider = this.querySelector('#header-volume-slider') as HTMLInputElement | null;
    if (slider && slider.value !== String(volPct)) slider.value = String(volPct);

    const sfxBtn = this.querySelector('#header-sfx-toggle');
    if (sfxBtn) {
      sfxBtn.innerHTML = `<span class="material-symbols-outlined text-[16px]">${sfxOn ? 'volume_up' : 'volume_off'}</span><span>SFX ${sfxOn ? 'ON' : 'OFF'}</span>`;
      sfxBtn.className = `flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
        sfxOn ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' : 'bg-white/5 border-white/10 text-slate-400'
      }`;
    }

    const bgmBtn = this.querySelector('#header-bgm-toggle');
    if (bgmBtn) {
      bgmBtn.innerHTML = `<span class="material-symbols-outlined text-[16px]">${bgmOn ? 'music_note' : 'music_off'}</span><span>BGM ${bgmOn ? 'ON' : 'OFF'}</span>`;
      bgmBtn.className = `flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
        bgmOn ? 'bg-violet-500/25 border-violet-400/50 text-violet-200' : 'bg-white/5 border-white/10 text-slate-400'
      }`;
    }
  }

  private bindAudioListeners(): void {
    const audioBtn = this.querySelector('#header-audio-btn');
    const popover = this.querySelector('#header-audio-popover');
    audioBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioMenuOpen = !this.audioMenuOpen;
      popover?.classList.toggle('hidden', !this.audioMenuOpen);
      audioBtn.setAttribute('aria-expanded', this.audioMenuOpen ? 'true' : 'false');
      if (this.audioMenuOpen) {
        adultSound.playUiTap();
      }
    });

    popover?.addEventListener('click', (e) => e.stopPropagation());

    const slider = this.querySelector('#header-volume-slider') as HTMLInputElement | null;
    slider?.addEventListener('input', () => {
      const pct = Number(slider.value);
      setMasterVolume(pct / 100);
      if (pct > 0 && adultSound.isMuted()) {
        adultSound.setMuted(false);
        kidsSound.setMuted(false);
      }
      this.syncAudioControlsUi();
    });
    slider?.addEventListener('change', () => {
      if (Number(slider.value) > 0) {
        adultSound.playUiConfirm();
      }
    });

    const sfxBtn = this.querySelector('#header-sfx-toggle');
    sfxBtn?.addEventListener('click', () => {
      const nextMuted = !adultSound.isMuted();
      adultSound.setMuted(nextMuted);
      kidsSound.setMuted(nextMuted);
      if (!nextMuted) {
        adultSound.playUiConfirm();
      }
      this.syncAudioControlsUi();
    });

    const bgmBtn = this.querySelector('#header-bgm-toggle');
    bgmBtn?.addEventListener('click', () => {
      platformBgm.setMood(detectBgmMood());
      platformBgm.toggle();
      adultSound.playUiTap();
      this.syncAudioControlsUi();
    });

    this.querySelector('#header-tab-audio')?.addEventListener('click', () => {
      this.settingsTab = 'audio';
      adultSound.playUiTap();
      this.syncVisualControlsUi();
    });

    this.querySelector('#header-tab-visual')?.addEventListener('click', () => {
      this.settingsTab = 'visual';
      adultSound.playUiTap();
      this.syncVisualControlsUi();
    });

    this.querySelector('#header-visual-reset')?.addEventListener('click', () => {
      resetPlatformVisualSettings();
      adultSound.playUiTap();
    });

    this.querySelectorAll('.header-visual-style-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const style = btn.getAttribute('data-visual-style');
        if (style === 'gamepad_neon' || style === 'classic_club') {
          updatePlatformVisualSettings({ visualStyle: style });
          adultSound.playUiTap();
        }
      });
    });

    this.querySelectorAll('.header-visual-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-visual-preset');
        const preset = PLATFORM_STUDIO_PRESETS.find((p) => p.id === pid);
        if (preset) {
          updatePlatformVisualSettings({ studio: { ...preset.studio } });
          adultSound.playUiTap();
        }
      });
    });

    (['neonGlow', 'glowBlur', 'lighting', 'neonRim'] as const).forEach((key) => {
      const sl = this.querySelector(`#header-slider-${key}`) as HTMLInputElement | null;
      sl?.addEventListener('input', () => {
        updatePlatformVisualSettings({ studio: { [key]: Number(sl.value) } });
      });
    });
  }

  private render(): void {
    if (this.cleanupFullscreen) {
      this.cleanupFullscreen();
      this.cleanupFullscreen = null;
    }

    const isArena = this.variant === 'arena';
    const titleText = this.getAttribute('title') || 'GamePad Arena';
    const activeSkin = getActiveAppliedSkin();
    const showThemeToggle = Boolean(activeSkin && activeSkin.themePolicy === 'player-toggle');
    const isLightMode = activeSkin?.mode === 'light';

    if (isArena) {
      const backHref = this.getAttribute('back-href') || resolveSmartBackHref();
      const backLabel = getBackAriaLabel(backHref);
      const showPause = this.getAttribute('show-pause') === 'true';
      const fsActive = isFullscreenActive();

      this.innerHTML = `
        <header class="fixed top-0 inset-x-0 z-50 bg-[#070B1E]/92 backdrop-blur-xl border-b border-[#28376B] px-4 py-2.5 pt-safe shadow-md">
          <div class="max-w-3xl mx-auto flex items-center justify-between gap-2">
            <a id="arena-back-link" href="${backHref}" class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors" aria-label="${backLabel}" title="${backLabel}">
              <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            </a>
            <h1 class="text-sm font-bold text-white font-['Space_Grotesk'] truncate">${titleText}</h1>
            <div class="flex items-center gap-1.5">
              ${this.buildAudioControlHtml(true)}
              ${showThemeToggle ? `
                <button id="header-theme-toggle-btn"
                        type="button"
                        class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                        aria-label="Switch to ${isLightMode ? 'Dark' : 'Light'} Mode">
                  <span class="material-symbols-outlined text-[16px]">${isLightMode ? 'dark_mode' : 'light_mode'}</span>
                </button>
              ` : ''}
              <button id="arena-fullscreen-btn"
                      type="button"
                      class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      aria-label="${fsActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}"
                      aria-pressed="${fsActive ? 'true' : 'false'}"
                      title="${fsActive ? 'Exit Fullscreen' : 'Fullscreen'}">
                <span id="arena-fullscreen-icon" class="material-symbols-outlined text-[18px]">${fsActive ? 'fullscreen_exit' : 'fullscreen'}</span>
              </button>
              ${showPause ? `
                <button id="arena-pause-btn" type="button" class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer" aria-label="Pause Game">
                  <span class="material-symbols-outlined text-[18px]">pause</span>
                </button>
              ` : ''}
            </div>
          </div>
        </header>
      `;
      this.bindAudioListeners();
      this.querySelector('#header-theme-toggle-btn')?.addEventListener('click', () => {
        adultSound.playUiTap();
        togglePlayerThemeMode();
      });
      const fsBtn = this.querySelector<HTMLElement>('#arena-fullscreen-btn');
      const fsIcon = this.querySelector<HTMLElement>('#arena-fullscreen-icon');
      this.cleanupFullscreen = bindFullscreenButton(fsBtn, {
        targetEl: typeof document !== 'undefined' ? document.documentElement : null,
        iconEl: fsIcon,
        onToggle: () => adultSound.playUiTap(),
      });
      if (showPause) {
        this.querySelector('#arena-pause-btn')?.addEventListener('click', () => {
          adultSound.playUiTap();
          window.dispatchEvent(new CustomEvent('gamepad:pause'));
        });
      }
      return;
    }

    // Default Hub Header with original brand logo preserved
    const showDrawer = this.getAttribute('show-drawer') === 'true';

    this.innerHTML = `
      <header class="fixed top-0 inset-x-0 z-50 bg-[#070B1E]/94 backdrop-blur-xl border-b border-[#28376B] pt-safe shadow-[0_2px_18px_rgba(0,0,0,0.55)] font-['Inter',sans-serif]">
        <div class="w-full max-w-[var(--fluid-max-hub)] mx-auto h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2">
          <!-- Left: Original Brand Logo & Optional Archived Drawer Toggle -->
          <div class="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink">
            ${showDrawer ? `
              <button id="header-menu-btn" 
                      type="button" 
                      class="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition-all shrink-0 cursor-pointer" 
                      aria-label="Open Navigation Menu">
                <span class="material-symbols-outlined text-[20px]">menu</span>
              </button>
            ` : ''}
            <a href="/" class="flex items-center shrink-0" aria-label="GamePad Home">
              <img src="/assets/gamepad-logo.webp" 
                   alt="GAMEPAD.win" 
                   class="h-7 sm:h-10 w-auto max-w-[108px] sm:max-w-[185px] object-contain drop-shadow transition-transform hover:scale-102">
            </a>
          </div>

          <!-- Right: Compact Controls (guaranteed fit on 360px+ so Sign-In / Avatar is never clipped) -->
          <div class="flex items-center gap-1 sm:gap-2 shrink-0">
            ${this.isGoogleAuthed ? `
              <!-- Streak Flame Counter (clean borderless, sm+) -->
              <a href="/stats" 
                 class="hidden sm:flex items-center gap-1 px-1 h-8 bg-transparent border-0 text-[#F1F4FF] hover:text-[#FFC857] text-xs font-semibold transition-colors cursor-pointer shrink-0" 
                 title="Active Daily Streak">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFC857" aria-hidden="true" class="shrink-0">
                  <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"></path>
                </svg>
                <span id="header-streak-val" class="font-mono-tabular font-bold">${this.streakCount}</span>
              </a>

              <!-- Unified Coins + Shop Trigger (clean borderless icon+count, zero oval pill) -->
              <button type="button" id="header-coins-shop-btn"
                 class="flex items-center gap-1 px-1 h-8 bg-transparent border-0 text-[#F1F4FF] hover:text-[#FFC857] text-xs font-semibold transition-colors cursor-pointer shrink-0" 
                 title="Open GamePad Shop (${this.coinsCount} Coins)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFC857" aria-hidden="true" class="shrink-0">
                  <circle cx="12" cy="12" r="9"></circle>
                </svg>
                <span id="header-coins-val" class="font-mono-tabular font-bold">${this.coinsCount}</span>
              </button>
            ` : `
              <!-- Compact Shop Button for Guests (clean borderless icon) -->
              <button id="header-shop-btn"
                      type="button"
                      class="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 p-0 rounded-full bg-transparent border-0 hover:bg-white/10 text-[#FFC857] transition-colors cursor-pointer shrink-0"
                      aria-label="Open GamePad Shop"
                      title="Cosmetic Shop &amp; Creator Pass">
                <span class="material-symbols-outlined text-[20px]">storefront</span>
              </button>
            `}

            <!-- Audio Mixer (SFX + BGM + Volume Slider) -->
            ${this.buildAudioControlHtml(false)}

            <!-- Optional Player Dark/Light Theme Toggle (clean borderless icon) -->
            ${showThemeToggle ? `
              <button id="header-theme-toggle-btn"
                      type="button"
                      class="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 p-0 rounded-full bg-transparent border-0 hover:bg-white/10 text-[#F1F4FF] transition-colors cursor-pointer shrink-0"
                      aria-label="Switch to ${isLightMode ? 'Dark' : 'Light'} Mode"
                      title="Switch to ${isLightMode ? 'Dark' : 'Light'} Mode">
                <span class="material-symbols-outlined text-[20px]">${isLightMode ? 'dark_mode' : 'light_mode'}</span>
              </button>
            ` : ''}

            ${this.isGoogleAuthed ? `
              <!-- Signed-in Profile Avatar (always visible, shrink-0) -->
              <a href="/stats" 
                 class="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[#F1F4FF] hover:brightness-110 active-press transition-all cursor-pointer shrink-0" 
                 aria-label="My Player Profile & Stats"
                 title="Profile & Stats">
                ${
                  this.avatarUrl
                    ? `<img src="${this.avatarUrl}" alt="Profile" class="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border-2 border-[#FFC21C] shadow" />`
                    : `<span class="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#4C8DFF] text-white font-bold shadow">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                          <circle cx="12" cy="7" r="4"></circle>
                        </svg>
                        <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#070B1E]"></span>
                      </span>`
                }
              </a>
            ` : `
              <!-- Explicit Guest Sign-In Button (always visible, shrink-0) -->
              <button id="header-guest-signin-btn"
                      type="button"
                      class="flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full bg-[#F8FAFF] hover:bg-slate-200 text-[#0B1020] text-[11px] sm:text-xs font-['Space_Grotesk'] font-bold shadow-sm active-press transition-all cursor-pointer whitespace-nowrap shrink-0"
                      aria-label="Sign in with Google to save scores"
                      title="Sign in with Google to save scores & join leaderboards">
                <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" class="shrink-0">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.93H1.3v3.09A12 12 0 0 0 12 24z"/>
                  <path fill="#FBBC05" d="M5.31 14.31A7.21 7.21 0 0 1 4.93 12c0-.8.14-1.58.38-2.31V6.6H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.4l4.01-3.09z"/>
                  <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.6l4.01 3.09c.94-2.83 3.58-4.93 6.69-4.93z"/>
                </svg>
                <span>Sign in</span>
              </button>
            `}
          </div>
        </div>
        <div class="h-[2px] w-full opacity-75 pointer-events-none" style="background: linear-gradient(90deg, transparent 0%, #08BCEB 22%, #7928E8 62%, #FFC21C 88%, transparent 100%);"></div>
      </header>
    `;

    this.querySelector('#header-menu-btn')?.addEventListener('click', () => {
      adultSound.playUiTap();
      this.toggleDrawer();
    });

    this.querySelector('#header-theme-toggle-btn')?.addEventListener('click', () => {
      adultSound.playUiTap();
      togglePlayerThemeMode();
    });

    this.querySelector('#header-shop-btn')?.addEventListener('click', () => {
      adultSound.playUiTap();
      openPlatformShopModal();
    });
    this.querySelector('#header-coins-shop-btn')?.addEventListener('click', () => {
      adultSound.playUiTap();
      openPlatformShopModal();
    });

    this.querySelector('#header-guest-signin-btn')?.addEventListener('click', () => {
      adultSound.playUiTap();
      triggerPlatformGoogleSignIn();
    });

    this.bindAudioListeners();
  }
}

export function registerHeaderComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-header')) {
    customElements.define('gamepad-header', GamepadHeader);
  }
}
