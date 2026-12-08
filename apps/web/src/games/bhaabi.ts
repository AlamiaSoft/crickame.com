/**
 * GamePad Bhaabi Dhola Table Arena & Interactive Game Controller (P11-05)
 * Connects authoritative rules, international AI personas, Audience Guest flow, Dual Deck Themes,
 * Table Cloth Felts, Pot settlement, and 2-12 char Player Nickname System.
 */

import type { PlayedCard } from '@crickiq/shared';
import { getSiteUrl } from '../services/siteConfig';
import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  createInitialBhaabiState,
  applyBhaabiCommand,
  validateBhaabiCommand,
  getNextActiveSeat,
  type BhaabiState,
  BhaabiBotStrategy,
  BotParticipant,
  BotTurnScheduler,
  CURATED_INTERNATIONAL_AI_POPULATION
} from '@crickiq/game-engine';
import { bindFullscreenButton } from '../services/fullscreen';
import { reportGameScore } from '../services/score-reporter';
import {
  getActiveDeckTheme,
  setActiveDeckTheme,
  getActiveTableFelt,
  setActiveTableFelt,
  type DeckThemeDefinition,
  type DeckThemeId,
  type TableFeltId
} from '../themes/deck-themes';

// Sound synthesis using Web Audio API
class CardAudioSynthesizer {
  private ctx?: AudioContext;

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
  }

  playCardSnap() {
    if (adultSound.isMuted()) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch {}
  }

  playThokaImpact() {
    if (adultSound.isMuted()) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.4);
    } catch {}
  }

  playVictoryChime() {
    if (adultSound.isMuted()) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx!.currentTime + idx * 0.1);
        gain.gain.setValueAtTime(0.2, this.ctx!.currentTime + idx * 0.1);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx!.currentTime + idx * 0.1 + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(this.ctx!.currentTime + idx * 0.1);
        osc.stop(this.ctx!.currentTime + idx * 0.1 + 0.3);
      });
    } catch {}
  }
}

export class BhaabiGameArena {
  private state: BhaabiState;
  private readonly audio = new CardAudioSynthesizer();
  private readonly botStrategy = new BhaabiBotStrategy();
  private readonly botScheduler = new BotTurnScheduler<BhaabiState, any>();
  private readonly bots: Map<number, BotParticipant<any, any>> = new Map();
  private isProcessingTurn = false;
  private maxTurnTimeoutSeconds = 15;
  private turnTimerSeconds = 15;
  private timerInterval?: ReturnType<typeof setInterval>;
  private roomCode: string = 'LIVE';
  private isAudienceGuest: boolean = false;
  private activeTheme: DeckThemeDefinition = getActiveDeckTheme();
  private playerNames: string[] = ['You', 'Elena Rostova', 'Kenji Takahashi', 'Marcus Vance'];
  private bootAmount: number = 100;
  private potAmount: number = 400;
  private playerCoins: number[] = [150, 2400, 15200, 8500];

  constructor() {
    this.state = createInitialBhaabiState({
      playerCount: 4,
      seed: Date.now()
    });

    const humanNick = this.getStoredNickname();

    // Select distinct international AI personas for bot seats
    const p1 = CURATED_INTERNATIONAL_AI_POPULATION[0];
    const p2 = CURATED_INTERNATIONAL_AI_POPULATION[2];
    const p3 = CURATED_INTERNATIONAL_AI_POPULATION[1];

    if (p1 && p2 && p3) {
      this.playerNames = [humanNick, p1.displayName, p2.displayName, p3.displayName];
      this.bots.set(1, new BotParticipant({
        botPlayerId: p1.id,
        displayName: p1.displayName,
        difficulty: 'intermediate',
        minThinkingMs: 1500,
        maxThinkingMs: 2200
      }, this.botStrategy));
      this.bots.set(2, new BotParticipant({
        botPlayerId: p2.id,
        displayName: p2.displayName,
        difficulty: 'expert',
        minThinkingMs: 1500,
        maxThinkingMs: 2200
      }, this.botStrategy));
      this.bots.set(3, new BotParticipant({
        botPlayerId: p3.id,
        displayName: p3.displayName,
        difficulty: 'intermediate',
        minThinkingMs: 1500,
        maxThinkingMs: 2200
      }, this.botStrategy));
    }

    this.readWalletBalance();
  }

  private getStoredNickname(): string {
    if (typeof localStorage === 'undefined') return 'You';
    const nick = localStorage.getItem('gamepad_player_nickname') || localStorage.getItem('crickiq_player_nickname');
    return nick ? nick.trim().slice(0, 12) : 'You';
  }

  private readWalletBalance(): void {
    if (typeof localStorage === 'undefined') return;
    const creds = localStorage.getItem('gamepad_wallet_credits') || localStorage.getItem('gamepad_wallet_coins');
    if (creds) {
      this.playerCoins[0] = Math.max(0, parseInt(creds, 10));
    }
  }

  private formatCoins(n: number): string {
    if (n >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  }

  async init(): Promise<void> {
    this.setupRoomStateFromUrl();
    this.applyActiveDeckTheme();
    this.applyActiveFelt();
    this.updateIdentityDisplay();
    this.deductBootAmount();
    this.renderTable();
    this.bindEvents();
    this.checkNextTurn();
  }

  private updateIdentityDisplay(): void {
    const nick = this.getStoredNickname();
    this.playerNames[0] = nick;
    const headerNick = document.getElementById('header-nickname');
    if (headerNick) headerNick.textContent = nick;
    const headerAvatar = document.getElementById('header-avatar');
    if (headerAvatar) headerAvatar.textContent = nick.charAt(0).toUpperCase();

    const heroDisplayName = document.getElementById('hero-display-name');
    if (heroDisplayName && !this.isAudienceGuest) {
      heroDisplayName.textContent = nick;
    }
    const heroCoins = document.getElementById('hero-coins');
    if (heroCoins) heroCoins.textContent = this.formatCoins(this.playerCoins[0] ?? 0);
  }

  private deductBootAmount(): void {
    this.potAmount = this.bootAmount * 4;
    const potLabel = document.getElementById('pot-amount-label');
    if (potLabel) potLabel.textContent = `POT: ${this.formatCoins(this.potAmount)}`;

    if (!this.isAudienceGuest) {
      this.playerCoins[0] = Math.max(0, (this.playerCoins[0] ?? 150) - this.bootAmount);
      localStorage.setItem('gamepad_wallet_credits', String(this.playerCoins[0]));
      const heroCoins = document.getElementById('hero-coins');
      if (heroCoins) heroCoins.textContent = this.formatCoins(this.playerCoins[0] ?? 0);
    }
  }

  private setupRoomStateFromUrl(): void {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('join') || urlParams.get('room') || urlParams.get('code');
    const roleParam = urlParams.get('role');

    if (code) {
      this.roomCode = code.toUpperCase();
      const codeLabel = document.getElementById('room-code-label');
      if (codeLabel) codeLabel.textContent = `ROOM: ${this.roomCode}`;

      const inviteCodeDisplay = document.getElementById('invite-code-display');
      if (inviteCodeDisplay) inviteCodeDisplay.textContent = this.roomCode;

      const waBtn = document.getElementById('btn-share-whatsapp') as HTMLAnchorElement;
      if (waBtn) {
        const shareUrl = `${getSiteUrl()}/cards/bhaabi?join=${this.roomCode}`;
        waBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(`Join my Bhaabi card table on GamePad! Room Code: ${this.roomCode} - ${shareUrl}`)}`;
      }
    }

    if (roleParam === 'GUEST') {
      this.setAudienceGuestMode(true);
    } else if (urlParams.get('promptGuest') === 'true') {
      const modal = document.getElementById('guest-choice-modal');
      if (modal) modal.classList.remove('hidden');
    }
  }

  private setAudienceGuestMode(isGuest: boolean): void {
    this.isAudienceGuest = isGuest;
    const handContainer = document.getElementById('player-hand');
    const guestDock = document.getElementById('audience-guest-dock');
    const guestCountBadge = document.getElementById('audience-guest-count-badge');
    const guestCountNum = document.getElementById('guest-count-num');
    const guestCountLabel = document.getElementById('guest-count-label');
    const heroName = document.getElementById('hero-display-name');
    const heroTagline = document.getElementById('hero-tagline');

    if (isGuest) {
      if (handContainer) handContainer.classList.add('hidden');
      if (guestDock) guestDock.classList.remove('hidden');
      if (guestCountBadge) guestCountBadge.classList.remove('hidden');
      if (guestCountNum) guestCountNum.textContent = '1';
      if (guestCountLabel) guestCountLabel.textContent = 'Spectator';
      if (heroName) heroName.textContent = 'Seat 0 (Player)';
      if (heroTagline) heroTagline.textContent = 'Audience Perspective';

      // Set up autonomous bot for seat 0 in Audience Guest mode
      const p0 = CURATED_INTERNATIONAL_AI_POPULATION[3];
      if (p0) {
        this.playerNames[0] = p0.displayName;
        if (heroName) heroName.textContent = this.playerNames[0];
        this.bots.set(0, new BotParticipant({
          botPlayerId: p0.id,
          displayName: p0.displayName,
          difficulty: 'intermediate',
          minThinkingMs: 1500,
          maxThinkingMs: 2200
        }, this.botStrategy));
      }
    } else {
      if (handContainer) handContainer.classList.remove('hidden');
      if (guestDock) guestDock.classList.add('hidden');
      if (guestCountBadge) guestCountBadge.classList.add('hidden');
      if (guestCountNum) guestCountNum.textContent = '0';
      this.playerNames[0] = this.getStoredNickname();
      if (heroName) heroName.textContent = this.playerNames[0];
      if (heroTagline) heroTagline.textContent = 'Shed all cards to win!';
      this.bots.delete(0);
    }
  }

  private bindEvents(): void {
    // Reset match
    const resetBtn = document.getElementById('btn-restart-game');
    resetBtn?.addEventListener('click', () => this.resetGame());

    // Copy room code button
    const copyCodeBtn = document.getElementById('btn-copy-room-code');
    copyCodeBtn?.addEventListener('click', () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(this.roomCode);
        const codeLabel = document.getElementById('room-code-label');
        if (codeLabel) {
          const orig = codeLabel.textContent;
          codeLabel.textContent = 'COPIED!';
          setTimeout(() => { codeLabel.textContent = orig; }, 1500);
        }
      }
    });

    // Invite Modal
    const openInviteBtn = document.getElementById('btn-open-invite');
    const closeInviteBtn = document.getElementById('btn-close-invite');
    const inviteModal = document.getElementById('invite-modal');
    openInviteBtn?.addEventListener('click', () => inviteModal?.classList.remove('hidden'));
    closeInviteBtn?.addEventListener('click', () => inviteModal?.classList.add('hidden'));

    // Copy invite link
    const copyUrlBtn = document.getElementById('btn-copy-invite-url');
    copyUrlBtn?.addEventListener('click', () => {
      const shareUrl = `${getSiteUrl()}/cards/bhaabi?join=${this.roomCode}`;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(shareUrl);
        copyUrlBtn.textContent = 'Link Copied!';
        setTimeout(() => {
          copyUrlBtn.innerHTML = '<span class="material-symbols-outlined text-[16px]">link</span><span>Copy Invite Link</span>';
        }, 1500);
      }
    });

    // Sound Toggle & Fullscreen Controls (synced with global adultSound)
    const soundBtn = document.getElementById('btn-sound-toggle');
    const soundIcon = document.getElementById('bhaabi-sound-icon');
    const syncBhaabiSoundUi = () => {
      const muted = adultSound.isMuted();
      if (soundIcon) soundIcon.textContent = muted ? 'volume_off' : 'volume_up';
      soundBtn?.setAttribute('aria-pressed', muted ? 'true' : 'false');
    };
    syncBhaabiSoundUi();
    window.addEventListener(AUDIO_SETTINGS_EVENT, syncBhaabiSoundUi);
    soundBtn?.addEventListener('click', () => {
      adultSound.setMuted(!adultSound.isMuted());
      syncBhaabiSoundUi();
    });
    bindFullscreenButton(document.getElementById('btn-fullscreen-toggle'), {
      onToggle: () => adultSound.playUiTap(),
    });

    // Settings Modal
    const openSettingsBtn = document.getElementById('btn-open-settings');
    const closeSettingsBtn = document.getElementById('btn-close-settings');
    const settingsModal = document.getElementById('settings-modal');
    openSettingsBtn?.addEventListener('click', () => settingsModal?.classList.remove('hidden'));
    closeSettingsBtn?.addEventListener('click', () => settingsModal?.classList.add('hidden'));

    // Exit Table Confirmation Handling (Issue 5 - Game in progress protection)
    let isExiting = false;
    const exitTableBtn = document.getElementById('btn-exit-table');
    const exitModal = document.getElementById('exit-confirm-modal');
    const cancelExitBtn = document.getElementById('btn-cancel-exit');
    const confirmExitBtn = document.getElementById('btn-confirm-exit');

    const handleExitRequest = () => {
      if (this.state.isGameOver || this.isAudienceGuest) {
        isExiting = true;
        window.location.href = '/cards';
      } else {
        exitModal?.classList.remove('hidden');
      }
    };

    exitTableBtn?.addEventListener('click', handleExitRequest);
    cancelExitBtn?.addEventListener('click', () => exitModal?.classList.add('hidden'));
    confirmExitBtn?.addEventListener('click', () => {
      isExiting = true;
      exitModal?.classList.add('hidden');
      window.location.href = '/cards';
    });

    try {
      history.pushState({ page: 'bhaabi' }, '', window.location.href);
      window.addEventListener('popstate', () => {
        if (!isExiting && !this.state.isGameOver && !this.isAudienceGuest) {
          history.pushState({ page: 'bhaabi' }, '', window.location.href);
          exitModal?.classList.remove('hidden');
        } else {
          isExiting = true;
          window.location.href = '/cards';
        }
      });
    } catch {
      // Ignore history state limitations in test environments
    }

    window.addEventListener('beforeunload', (e) => {
      if (!isExiting && !this.state.isGameOver && !this.isAudienceGuest) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    // Mobile Orientation & Landscape Synchronization
    const orientationGuard = document.getElementById('orientation-guard');
    const checkOrientation = () => {
      const isDismissed = sessionStorage.getItem('gamepad_bhaabi_portrait_dismissed') === '1';
      const isLandscape = window.innerWidth > window.innerHeight;
      if (isLandscape || isDismissed || window.innerWidth >= 1024) {
        orientationGuard?.classList.add('!hidden');
      } else {
        orientationGuard?.classList.remove('!hidden');
      }
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', () => setTimeout(checkOrientation, 150));
    checkOrientation();

    const dismissOrientationBtn = document.getElementById('btn-dismiss-orientation');
    dismissOrientationBtn?.addEventListener('click', () => {
      sessionStorage.setItem('gamepad_bhaabi_portrait_dismissed', '1');
      orientationGuard?.classList.add('!hidden');
    });

    // Theme selector buttons
    const themeBtns = document.querySelectorAll('.theme-card-btn');
    themeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const themeId = btn.getAttribute('data-theme') as DeckThemeId;
        if (themeId) {
          setActiveDeckTheme(themeId);
          this.activeTheme = getActiveDeckTheme();
          this.applyActiveDeckTheme();
          this.renderTable();

          themeBtns.forEach(b => {
            b.classList.remove('border-amber-400', 'bg-amber-500/10');
            b.classList.add('border-[#26365F]', 'bg-[#050B2B]');
          });
          btn.classList.add('border-amber-400', 'bg-amber-500/10');
          btn.classList.remove('border-[#26365F]', 'bg-[#050B2B]');
        }
      });
    });

    // Felt color buttons
    const feltBtns = document.querySelectorAll('.felt-color-btn');
    feltBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const feltId = btn.getAttribute('data-felt') as TableFeltId;
        if (feltId) {
          setActiveTableFelt(feltId);
          this.applyActiveFelt();

          feltBtns.forEach(b => {
            b.classList.remove('border-emerald-400', 'bg-emerald-500/20');
            b.classList.add('border-[#26365F]', 'bg-[#050B2B]');
          });
          btn.classList.add('border-emerald-400', 'bg-emerald-500/20');
          btn.classList.remove('border-[#26365F]', 'bg-[#050B2B]');
        }
      });
    });

    // Boot amount slider & live preview (Obs 7)
    const bootSlider = document.getElementById('setting-boot-amount') as HTMLInputElement | null;
    const updateBootSlider = () => {
      if (!bootSlider) return;
      this.bootAmount = parseInt(bootSlider.value, 10) || 100;
      this.potAmount = this.bootAmount * 4;
      const potLabel = document.getElementById('pot-amount-label');
      if (potLabel) potLabel.textContent = `POT: ${this.formatCoins(this.potAmount)}`;

      const bootDisplay = document.getElementById('slider-boot-display');
      if (bootDisplay) bootDisplay.textContent = `${this.bootAmount} Credits`;

      const potPreview = document.getElementById('slider-pot-preview');
      if (potPreview) potPreview.textContent = `Total Table Pot: ${this.formatCoins(this.potAmount)} Credits`;
    };
    bootSlider?.addEventListener('input', updateBootSlider);
    bootSlider?.addEventListener('change', updateBootSlider);

    // Turn timeout selector
    const timeoutSelect = document.getElementById('setting-turn-timeout') as HTMLSelectElement | null;
    timeoutSelect?.addEventListener('change', () => {
      this.maxTurnTimeoutSeconds = parseInt(timeoutSelect.value, 10) || 15;
    });

    // Audience Guest choice confirmation
    const confirmGuestBtn = document.getElementById('btn-confirm-watch-guest');
    confirmGuestBtn?.addEventListener('click', () => {
      const modal = document.getElementById('guest-choice-modal');
      modal?.classList.add('hidden');
      this.setAudienceGuestMode(true);
      this.renderTable();
      this.checkNextTurn();
    });

    // Reactions
    const emojiBtns = document.querySelectorAll('.emoji-btn');
    emojiBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const reaction = btn.getAttribute('data-emoji') || 'applause';
        this.spawnFloatingReaction(reaction);
      });
    });

    // Listen to profile nickname updates
    window.addEventListener('gamepad-nickname-updated', () => {
      this.updateIdentityDisplay();
      this.renderTable();
    });
  }

  private spawnFloatingReaction(reaction: string): void {
    const arena = document.getElementById('trick-arena');
    if (!arena) return;

    const el = document.createElement('div');
    const iconMap: Record<string, { icon: string; color: string }> = {
      applause: { icon: 'celebration', color: 'text-amber-300' },
      fire: { icon: 'local_fire_department', color: 'text-amber-400' },
      thumbsup: { icon: 'thumb_up', color: 'text-cyan-400' },
      target: { icon: 'track_changes', color: 'text-rose-400' },
      bolt: { icon: 'bolt', color: 'text-yellow-300' }
    };
    const meta = iconMap[reaction] || { icon: 'thumb_up', color: 'text-white' };
    el.innerHTML = `<span class="material-symbols-outlined text-3xl ${meta.color} drop-shadow">${meta.icon}</span>`;
    el.className = 'absolute pointer-events-none z-50 animate-bounce flex items-center justify-center';
    el.style.left = `${30 + Math.random() * 40}%`;
    el.style.top = `${30 + Math.random() * 40}%`;
    arena.appendChild(el);

    setTimeout(() => { el.remove(); }, 1200);
  }

  private applyActiveDeckTheme(): void {
    // Theme applied dynamically to cards
  }

  private applyActiveFelt(): void {
    const tableEl = document.getElementById('card-table');
    if (tableEl) {
      const felt = getActiveTableFelt();
      tableEl.style.background = felt.gradient;
    }
  }

  private resetGame(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.state = createInitialBhaabiState({
      playerCount: 4,
      seed: Date.now()
    });
    this.isProcessingTurn = false;
    this.hideTrickBanner();
    const modal = document.getElementById('game-over-modal');
    if (modal) modal.classList.add('hidden');

    // Deduct boot fee for the new match
    this.deductBootAmount();

    // Reset placement rank labels
    ['seat-north-rank', 'seat-west-rank', 'seat-east-rank', 'seat-south-rank'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });

    this.renderTable();
    this.checkNextTurn();
  }

  private renderTable(overrideState?: BhaabiState): void {
    const s = overrideState ?? this.state;
    this.renderOpponents(s);
    this.renderCenterTrick(s.currentTrick.cards);
    if (!this.isAudienceGuest) {
      this.renderPlayerHand(s);
    }
    this.renderStatusBadge(s);
    this.updateTurnGuidance(s);
  }

  private renderOpponents(s: BhaabiState): void {
    this.updateSeatUI('seat-west', 1, s, 'seat-west-rank');
    this.updateSeatUI('seat-north', 2, s, 'seat-north-rank');
    this.updateSeatUI('seat-east', 3, s, 'seat-east-rank');
    this.updateSeatUI('seat-south', 0, s, 'seat-south-rank');

    // Update names on labels
    const nWest = document.getElementById('seat-west-name');
    if (nWest) nWest.textContent = this.playerNames[1] ?? 'Seat 1';
    const nNorth = document.getElementById('seat-north-name');
    if (nNorth) nNorth.textContent = this.playerNames[2] ?? 'Seat 2';
    const nEast = document.getElementById('seat-east-name');
    if (nEast) nEast.textContent = this.playerNames[3] ?? 'Seat 3';

    // Apply active deck back style to opponent cards
    const backs = document.querySelectorAll('.opponent-card-back');
    backs.forEach((b) => {
      b.className = `opponent-card-back w-8 h-12 rounded ${this.activeTheme.cardBackClass}`;
    });
  }

  private updateSeatUI(elementId: string, seatIndex: number, s: BhaabiState, rankBadgeId: string): void {
    const el = document.getElementById(elementId);
    if (!el) return;

    const cardsCount = s.hands[seatIndex]?.length ?? 0;
    const isCleared = s.clearedPlayers.includes(seatIndex);
    const isActive = s.activeSeatIndex === seatIndex && !s.isGameOver;

    const badge = el.querySelector('.card-count-badge');
    const rankBadge = document.getElementById(rankBadgeId);

    if (badge) {
      if (isCleared) {
        badge.textContent = '0 cards';
        badge.className = 'card-count-badge text-[9px] font-mono font-bold text-slate-500';
      } else {
        badge.textContent = `${cardsCount} cards`;
        badge.className = 'card-count-badge text-[9px] text-[#AAB7D4] font-mono';
      }
    }

    // Rank label (1st, 2nd, 3rd, or Bhaabi)
    if (rankBadge) {
      if (isCleared) {
        const place = s.clearedPlayers.indexOf(seatIndex) + 1;
        const placeLabels: Record<number, string> = {
          1: '1st Place',
          2: '2nd Place',
          3: '3rd Place'
        };
        rankBadge.textContent = placeLabels[place] || `${place}th Place`;
        rankBadge.className = 'text-[9px] font-black font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        rankBadge.classList.remove('hidden');
      } else if (s.isGameOver && s.bhaabiSeatIndex === seatIndex) {
        rankBadge.textContent = 'Bhaabi';
        rankBadge.className = 'text-[9px] font-black font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40';
        rankBadge.classList.remove('hidden');
      }
    }

    // Active glow ring
    const avatarRing = el.querySelector('.seat-avatar-container');
    if (avatarRing) {
      if (isActive) {
        avatarRing.classList.add('ring-2', 'ring-[#08BCEB]', 'ring-offset-2', 'ring-offset-[#050B2B]', 'animate-pulse');
      } else {
        avatarRing.classList.remove('ring-2', 'ring-[#08BCEB]', 'ring-offset-2', 'ring-offset-[#050B2B]', 'animate-pulse');
      }
    }
  }

  private renderCenterTrick(
    trickCards: PlayedCard[],
    winningSeatIndex?: number,
    thokaSeatIndex?: number,
    penaltySeatIndex?: number
  ): void {
    const arena = document.getElementById('trick-arena');
    if (!arena) return;

    arena.innerHTML = '';

    trickCards.forEach((pc) => {
      const cardEl = document.createElement('div');
      const suit = pc.card.suit;
      const suitColorClass = this.activeTheme.suitColors[suit] || 'text-white';
      const suitSymbol = this.getSuitSymbol(pc.card.suit);

      // Seat-specific positioning in center
      let posClass = 'bottom-2';
      let rotClass = 'rotate-0';
      if (pc.seatIndex === 1) { posClass = 'left-2'; rotClass = '-rotate-6'; }
      else if (pc.seatIndex === 2) { posClass = 'top-2'; rotClass = 'rotate-3'; }
      else if (pc.seatIndex === 3) { posClass = 'right-2'; rotClass = 'rotate-6'; }

      // Highlight winning card or thoka/penalty card
      let borderGlow = this.activeTheme.cardBorderClass;
      let tagHtml = '';

      if (winningSeatIndex !== undefined && pc.seatIndex === winningSeatIndex) {
        borderGlow = 'border-amber-400 ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.7)] bg-amber-500/10';
        tagHtml = '<div class="text-[8px] font-bold text-amber-400 uppercase tracking-wider font-mono">SENIOR</div>';
      } else if (thokaSeatIndex !== undefined && pc.seatIndex === thokaSeatIndex) {
        borderGlow = 'border-red-500 ring-2 ring-red-500 shadow-[0_0_20px_rgba(239,68,68,0.7)] bg-red-500/10';
        tagHtml = '<div class="text-[8px] font-bold text-red-400 uppercase tracking-wider font-mono">THULLA</div>';
      } else if (penaltySeatIndex !== undefined && pc.seatIndex === penaltySeatIndex) {
        borderGlow = 'border-amber-500 ring-2 ring-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)]';
        tagHtml = '<div class="text-[8px] font-bold text-amber-500 uppercase tracking-wider font-mono">TARGET</div>';
      }

      cardEl.className = `absolute ${posClass} w-14 h-20 sm:w-16 sm:h-24 ${this.activeTheme.cardFaceClass} rounded-lg ${borderGlow} flex flex-col justify-between p-1.5 font-bold ${rotClass} card-played z-20`;
      cardEl.innerHTML = `
        <div class="flex items-center justify-between">
          <span class="text-[11px] leading-none ${suitColorClass} ${this.activeTheme.rankTextClass}">${pc.card.rank}${suitSymbol}</span>
          ${tagHtml}
        </div>
        <div class="text-center text-lg sm:text-xl leading-none ${suitColorClass}">${suitSymbol}</div>
        <div class="text-[9px] font-mono font-bold text-[#AAB7D4] text-right truncate">${this.getPlayerName(pc.seatIndex)}</div>
      `;
      arena.appendChild(cardEl);
    });

    // If it's local player's turn to play into this trick and hasn't played yet, render drop slot target
    if (this.state.activeSeatIndex === 0 && !this.state.isGameOver && !trickCards.some(pc => pc.seatIndex === 0)) {
      const slotEl = document.createElement('div');
      slotEl.className = 'absolute bottom-6 sm:bottom-4 w-14 h-20 sm:w-16 sm:h-24 rounded-xl border-2 border-dashed border-[#FFC857] bg-[#FFC857]/10 flex flex-col items-center justify-center animate-pulse pointer-events-none z-10';
      slotEl.innerHTML = '<span class="text-[9px] font-bold text-[#FFC857] font-mono tracking-wider">PLAY CARD</span>';
      arena.appendChild(slotEl);
    }
  }

  private renderPlayerHand(s: BhaabiState): void {
    const handContainer = document.getElementById('player-hand');
    if (!handContainer) return;

    handContainer.innerHTML = '';
    const myHand = s.hands[0] ?? [];
    const isMyTurn = s.activeSeatIndex === 0 && !s.isGameOver;

    if (myHand.length === 0) {
      handContainer.innerHTML = `
        <div class="py-4 text-center">
          <span class="text-xs px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold font-mono inline-flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[15px]">verified</span>
            <span>YOU ARE SAFE — ALL CARDS CLEARED</span>
          </span>
        </div>
      `;
      return;
    }

    myHand.forEach((card) => {
      const suitColorClass = this.activeTheme.suitColors[card.suit] || 'text-white';
      const suitSymbol = this.getSuitSymbol(card.suit);

      // Validate legality
      let isLegal = isMyTurn;
      if (isMyTurn) {
        const val = validateBhaabiCommand(s, { type: 'PLAY_CARD', cardId: card.id }, 0);
        isLegal = val.valid;
      }

      const cardBtn = document.createElement('button');
      cardBtn.className = `playing-card group relative w-14 h-20 sm:w-16 sm:h-24 rounded-xl ${this.activeTheme.cardFaceClass} ${this.activeTheme.cardBorderClass} shadow-xl flex flex-col justify-between p-1.5 focus:outline-none transition-all ${
        !isLegal
          ? 'opacity-55 cursor-not-allowed'
          : '-translate-y-3 sm:-translate-y-3.5 cursor-pointer shadow-2xl ring-2 ring-[#FFC857] shadow-[0_0_0_3px_rgba(255,200,87,0.35),0_6px_14px_rgba(0,0,0,0.4)] active:scale-95'
      }`;

      cardBtn.innerHTML = `
        <div class="text-xs leading-none ${suitColorClass} ${this.activeTheme.rankTextClass}">${card.rank}${suitSymbol}</div>
        <div class="text-center text-xl ${suitColorClass}">${suitSymbol}</div>
        <div class="text-xs leading-none text-right ${suitColorClass} ${this.activeTheme.rankTextClass}">${card.rank}${suitSymbol}</div>
      `;

      cardBtn.addEventListener('click', async () => {
        if (!isLegal || this.isProcessingTurn) return;
        await this.executePlayCard(card.id, 0);
        this.checkNextTurn();
      });

      handContainer.appendChild(cardBtn);
    });

    const countBadge = document.getElementById('hero-card-count');
    if (countBadge) countBadge.textContent = `${myHand.length} cards`;
  }

  private renderStatusBadge(s: BhaabiState): void {
    const badge = document.getElementById('table-status-badge');
    if (!badge) return;

    if (s.openingTrickPending) {
      badge.innerHTML = `
        <span class="material-symbols-outlined text-amber-400 text-[14px]">flag</span>
        <span class="text-[10px] sm:text-[11px] text-amber-300 font-mono">Spades Ace Opening Lead</span>
      `;
      return;
    }

    const leadSuit = s.currentTrick.leadSuit;
    if (leadSuit) {
      const isRed = leadSuit === 'hearts' || leadSuit === 'diamonds';
      badge.innerHTML = `
        <span class="${isRed ? 'text-red-400' : 'text-[#08BCEB]'}">${this.getSuitSymbol(leadSuit)}</span>
        <span class="text-[10px] sm:text-[11px] text-[#AAB7D4] font-mono capitalize">${leadSuit} Lead</span>
      `;
    } else {
      badge.innerHTML = `
        <span class="material-symbols-outlined text-[15px] text-[#08BCEB]">casino</span>
        <span class="text-[10px] sm:text-[11px] text-[#AAB7D4] font-mono">Any Card Lead</span>
      `;
    }
  }

  private updateTurnGuidance(s: BhaabiState): void {
    const textEl = document.getElementById('turn-guidance-text');
    const dotEl = document.getElementById('turn-status-dot');
    if (!textEl) return;

    const isHeroCleared = s.clearedPlayers.includes(0) || (s.hands[0]?.length ?? 0) === 0;

    if (s.isGameOver) {
      textEl.textContent = 'Match concluded! Review podium standings.';
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400';
      return;
    }

    if (this.isAudienceGuest) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-indigo-400 animate-pulse';
      textEl.textContent = `Audience Guest view: Waiting for ${this.getPlayerName(s.activeSeatIndex)} to play...`;
      return;
    }

    if (isHeroCleared) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      textEl.textContent = `You are Safe! Watching ${this.getPlayerName(s.activeSeatIndex)} and remaining players...`;
      return;
    }

    if (s.activeSeatIndex === 0) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      if (s.openingTrickPending) {
        if (s.currentTrick.cards.length === 0) {
          textEl.textContent = 'Your turn! You hold Spades Ace — tap it to open the match.';
        } else {
          textEl.textContent = 'Your turn! Follow suit with any Spades card (or discard if void).';
        }
      } else if (!s.currentTrick.leadSuit) {
        textEl.textContent = 'Your turn to lead! Tap any card to set suit.';
      } else {
        textEl.textContent = `Your turn! Tap any ${s.currentTrick.leadSuit} card (or throw Thulla if void).`;
      }
    } else {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-[#08BCEB] animate-pulse';
      textEl.textContent = `Waiting for ${this.getPlayerName(s.activeSeatIndex)} to play...`;
    }
  }

  private showTrickBanner(options: {
    title: string;
    subtitle: string;
    variant: 'clean' | 'thulla';
  }): void {
    const banner = document.getElementById('trick-banner');
    const cardEl = document.getElementById('trick-banner-card');
    const titleEl = document.getElementById('trick-banner-title');
    const subEl = document.getElementById('trick-banner-subtitle');
    if (!banner || !cardEl || !titleEl || !subEl) return;

    if (options.variant === 'thulla') {
      cardEl.className = 'px-6 py-2.5 rounded-2xl bg-[#1C0808]/95 border-2 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.6)] backdrop-blur-md flex flex-col items-center gap-0.5 text-center animate-bounce';
      titleEl.innerHTML = `<span class="material-symbols-outlined text-red-400 text-[18px]">warning</span> <span class="text-red-300">${options.title}</span>`;
      subEl.className = 'text-[10px] sm:text-[11px] font-mono text-red-200';
    } else {
      cardEl.className = 'px-6 py-2.5 rounded-2xl bg-[#050B2B]/95 border-2 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)] backdrop-blur-md flex flex-col items-center gap-0.5 text-center';
      titleEl.innerHTML = `<span class="material-symbols-outlined text-amber-400 text-[18px]">emoji_events</span> <span class="text-white">${options.title}</span>`;
      subEl.className = 'text-[10px] sm:text-[11px] font-mono text-amber-200';
    }

    subEl.textContent = options.subtitle;
    banner.classList.remove('hidden');
  }

  private hideTrickBanner(): void {
    const banner = document.getElementById('trick-banner');
    if (banner) banner.classList.add('hidden');
  }

  private async executePlayCard(cardId: string, actorSeat: number): Promise<void> {
    if (this.isProcessingTurn) return;
    this.isProcessingTurn = true;

    try {
      this.audio.playCardSnap();

      const result = applyBhaabiCommand(this.state, { type: 'PLAY_CARD', cardId }, { playerCount: 4 }, actorSeat);
      const trickCompletedEvent = result.events.find((e) => e.type === 'TRICK_COMPLETED');
      const thokaTriggeredEvent = result.events.find((e) => e.type === 'THOKA_TRIGGERED');

      if (thokaTriggeredEvent || trickCompletedEvent) {
        // Reconstruct complete trick cards (including earlier cards in trick + the card just played)
        const playedCard = this.state.hands[actorSeat]?.find((c) => c.id === cardId);
        const trickCards: PlayedCard[] = [...this.state.currentTrick.cards];
        if (playedCard && !trickCards.some((pc) => pc.card.id === cardId)) {
          trickCards.push({ seatIndex: actorSeat, card: playedCard, playedAt: Date.now() });
        }

        if (thokaTriggeredEvent) {
          this.audio.playThokaImpact();
          const { penaltySeatIndex, thokaSeatIndex, cardsCount } = thokaTriggeredEvent;
          this.renderCenterTrick(trickCards, undefined, thokaSeatIndex, penaltySeatIndex);

          this.showTrickBanner({
            title: `THULLA! ${this.getPlayerName(thokaSeatIndex)} hit ${this.getPlayerName(penaltySeatIndex)}!`,
            subtitle: `${this.getPlayerName(penaltySeatIndex)} picks up ${cardsCount} cards & leads next trick`,
            variant: 'thulla'
          });
        } else if (trickCompletedEvent) {
          const winnerSeat = trickCompletedEvent.winnerSeatIndex;
          const winningPlayed = trickCards.find((c) => c.seatIndex === winnerSeat);
          const winCardStr = winningPlayed ? `${winningPlayed.card.rank}${this.getSuitSymbol(winningPlayed.card.suit)}` : '';

          this.renderCenterTrick(trickCards, winnerSeat);

          this.showTrickBanner({
            title: `${this.getPlayerName(winnerSeat)} won with Senior Card ${winCardStr}!`,
            subtitle: `${this.getPlayerName(winnerSeat)} played the highest card & leads the next trick`,
            variant: 'clean'
          });
        }

        const gotAway = result.events.find((e) => e.type === 'PLAYER_GOT_AWAY' && e.seatIndex === 0);
        if (gotAway && !this.isAudienceGuest) this.audio.playVictoryChime();

        // 1.8s calibrated resolution pause so players can clearly read trick banner
        await new Promise((resolve) => setTimeout(resolve, 1800));

        this.hideTrickBanner();
        this.state = result.nextState;
        this.renderTable();
      } else {
        this.state = result.nextState;
        const gotAway = result.events.find((e) => e.type === 'PLAYER_GOT_AWAY' && e.seatIndex === 0);
        if (gotAway && !this.isAudienceGuest) this.audio.playVictoryChime();
        this.renderTable();
      }

      this.isProcessingTurn = false;
    } catch (err: any) {
      this.isProcessingTurn = false;
      console.error('Play card error:', err);
      if (actorSeat === 0 && !this.isAudienceGuest) {
        alert(err.message || 'Invalid card play');
      }
    }
  }

  private async checkNextTurn(): Promise<void> {
    if (this.state.isGameOver) {
      this.handleGameOver();
      return;
    }

    const activeSeat = this.state.activeSeatIndex;
    const isHeroCleared = this.state.clearedPlayers.includes(0) || (this.state.hands[0]?.length ?? 0) === 0;

    // Safety guard: if designated active seat has 0 cards, advance to next player with cards
    if ((this.state.hands[activeSeat]?.length ?? 0) === 0) {
      const clearedSet = new Set(this.state.clearedPlayers);
      for (let s = 0; s < 4; s++) {
        if ((this.state.hands[s]?.length ?? 0) === 0) clearedSet.add(s);
      }
      const nextActive = getNextActiveSeat(activeSeat, 4, clearedSet, this.state.hands);
      if (nextActive !== activeSeat && (this.state.hands[nextActive]?.length ?? 0) > 0) {
        this.state = {
          ...this.state,
          activeSeatIndex: nextActive,
          leadSeatIndex: this.state.currentTrick.cards.length === 0 ? nextActive : this.state.leadSeatIndex
        };
        this.renderTable();
        this.checkNextTurn();
        return;
      }
    }

    // Only start human turn countdown if it is ACTUALLY seat 0's turn AND human still has cards AND not in guest mode!
    if (activeSeat === 0 && !isHeroCleared && !this.isAudienceGuest) {
      this.startTurnCountdown();
      return;
    }

    // Stop countdown timer
    if (this.timerInterval) clearInterval(this.timerInterval);
    const timerEl = document.getElementById('turn-seconds');
    if (timerEl) {
      timerEl.textContent = isHeroCleared ? 'SAFE' : '--';
    }
    const ringEl = document.getElementById('turn-timer-ring');
    if (ringEl) {
      ringEl.style.strokeDashoffset = '0';
    }

    // Advance if activeSeat is 0 but hero has cleared
    if (activeSeat === 0 && isHeroCleared) {
      const clearedSet = new Set(this.state.clearedPlayers);
      for (let s = 0; s < 4; s++) {
        if ((this.state.hands[s]?.length ?? 0) === 0) clearedSet.add(s);
      }
      const nextActive = getNextActiveSeat(0, 4, clearedSet, this.state.hands);
      this.state = {
        ...this.state,
        activeSeatIndex: nextActive,
        leadSeatIndex: this.state.currentTrick.cards.length === 0 ? nextActive : this.state.leadSeatIndex
      };
      this.renderTable();
      this.checkNextTurn();
      return;
    }

    // Autonomous Bot Turn (Seats 1, 2, 3 or Seat 0 in Audience Guest mode)
    const bot = this.bots.get(activeSeat);
    if (!bot) return;

    await this.botScheduler.scheduleBotTurn({
      matchId: 'bhaabi-room-live',
      seatIndex: activeSeat,
      state: this.state,
      bot,
      executeCommand: async (dec) => {
        await this.executePlayCard((dec.command as any).cardId, activeSeat);
      }
    });

    this.checkNextTurn();
  }

  private async handleHumanTimeout(): Promise<void> {
    if (this.state.activeSeatIndex !== 0 || (this.state.hands[0]?.length ?? 0) === 0 || this.isAudienceGuest) {
      return;
    }

    const decision = this.botStrategy.decideMove({
      matchId: 'bhaabi-room-live',
      botPlayerId: 'hero-fallback',
      botName: this.playerNames[0] || 'You',
      seatIndex: 0,
      state: this.state,
      difficulty: 'novice'
    });

    if (decision?.command && (decision.command as any).cardId) {
      await this.executePlayCard((decision.command as any).cardId, 0);
      this.checkNextTurn();
    }
  }

  private async handleGameOver(): Promise<void> {
    if (this.timerInterval) clearInterval(this.timerInterval);

    const modal = document.getElementById('game-over-modal');
    if (!modal) return;

    const bhaabiSeat = this.state.bhaabiSeatIndex ?? 0;
    const isHumanBhaabi = bhaabiSeat === 0 && !this.isAudienceGuest;

    const titleEl = document.getElementById('modal-title');
    const descEl = document.getElementById('modal-desc');

    if (titleEl) {
      titleEl.innerHTML = isHumanBhaabi 
        ? '<span class="material-symbols-outlined text-rose-400 text-2xl">warning</span><span>YOU ARE THE BHAABI</span>'
        : '<span class="material-symbols-outlined text-amber-400 text-2xl">emoji_events</span><span>MATCH CONCLUDED</span>';
      titleEl.className = isHumanBhaabi ? 'text-2xl font-black text-rose-400 font-headline flex items-center justify-center gap-2' : 'text-2xl font-black text-white font-headline flex items-center justify-center gap-2';
    }

    if (descEl) {
      descEl.textContent = `${this.getPlayerName(bhaabiSeat)} is the designated Bhaabi of the table.`;
    }

    // Pot Settlement calculation (70% 1st, 30% 2nd, 0 3rd, 0 Bhaabi)
    const totalPot = this.potAmount;
    const firstPayout = Math.floor(totalPot * 0.70);
    const secondPayout = Math.floor(totalPot * 0.30);

    const potEl = document.getElementById('modal-pot-amount');
    if (potEl) potEl.textContent = this.formatCoins(totalPot);

    const cleared = this.state.clearedPlayers;
    const firstSeat = cleared[0] ?? -1;
    const secondSeat = cleared[1] ?? -1;
    const thirdSeat = cleared[2] ?? -1;

    // Credit human player if won 1st or 2nd place
    let humanWinnings = 0;
    if (firstSeat === 0 && !this.isAudienceGuest) {
      humanWinnings = firstPayout;
    } else if (secondSeat === 0 && !this.isAudienceGuest) {
      humanWinnings = secondPayout;
    }

    if (humanWinnings > 0) {
      this.playerCoins[0] = (this.playerCoins[0] ?? 0) + humanWinnings;
      localStorage.setItem('gamepad_wallet_credits', String(this.playerCoins[0]));
      const heroCoins = document.getElementById('hero-coins');
      if (heroCoins) heroCoins.textContent = this.formatCoins(this.playerCoins[0] ?? 0);
    }

    // Record Bhabi match placement via centralized Scoring SOT (awards Weekly XP for Google-signed-in players)
    if (!this.isAudienceGuest) {
      const placement = firstSeat === 0 ? 1 : secondSeat === 0 ? 2 : thirdSeat === 0 ? 3 : 4;
      void reportGameScore({
        gameId: 'bhaabi',
        rawScore: humanWinnings > 0 ? humanWinnings : placement <= 2 ? 500 : 100,
        won: placement <= 2,
        mode: 'match',
        placement,
        mountEl: document.getElementById('game-over-modal')?.querySelector('.rounded-2xl') as HTMLElement | null,
        showToastFallback: false,
      });
    }

    // Server-side settlement and loyalty milestone call
    try {
      const apiBase = (window as any).GAMEPAD_CONFIG?.API_BASE || 'https://api.gamepad.win';
      const playerId = localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id') || 'guest_user';
      const res = await fetch(`${apiBase}/api/rooms/${this.roomCode}/settle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': playerId
        },
        body: JSON.stringify({
          clearedSeats: cleared,
          bhaabiSeat,
          matchId: `match_${this.roomCode}_${Date.now()}`
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.loyalty?.milestoneAwarded) {
          const loyaltyBanner = document.getElementById('modal-loyalty-banner');
          const loyaltyText = document.getElementById('modal-loyalty-text');
          if (loyaltyBanner && loyaltyText) {
            loyaltyText.textContent = `+${data.loyalty.milestoneAwarded.coins} Coins Milestone Awarded! (${data.loyalty.matchesToday} matches played)`;
            loyaltyBanner.classList.remove('hidden');
          }
        }
      }
    } catch {
      // Offline fallback
    }

    // Render podium list
    const podiumList = document.getElementById('modal-podium-list');
    if (podiumList) {
      const rows = [
        { rank: '1st', badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-500/40', seat: firstSeat, payout: firstPayout, pct: '70% Pot' },
        { rank: '2nd', badgeCls: 'bg-slate-400/20 text-slate-300 border-slate-400/40', seat: secondSeat, payout: secondPayout, pct: '30% Pot' },
        { rank: '3rd', badgeCls: 'bg-amber-700/20 text-amber-500 border-amber-700/40', seat: thirdSeat, payout: 0, pct: '0% Pot' },
        { rank: 'Bhaabi', badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-500/40', seat: bhaabiSeat, payout: 0, pct: 'Last Place' }
      ];

      podiumList.innerHTML = rows
        .map((r) => `
          <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#050B2B] border border-[#26365F]">
            <div class="flex items-center gap-2.5">
              <span class="text-xs font-mono font-black px-2 py-0.5 rounded-md border ${r.badgeCls}">${r.rank}</span>
              <div class="text-left">
                <div class="text-xs font-bold text-white">${this.getPlayerName(r.seat)}</div>
                <span class="text-[10px] text-slate-400 font-mono">${r.rank} • ${r.pct}</span>
              </div>
            </div>
            <div class="text-xs font-mono font-black flex items-center gap-1 ${r.payout > 0 ? 'text-amber-400' : 'text-slate-500'}">
              <span class="material-symbols-outlined text-[13px]">toll</span>
              <span>${r.payout > 0 ? `+${this.formatCoins(r.payout)} Coins` : '0 Coins'}</span>
            </div>
          </div>
        `)
        .join('');
    }

    modal.classList.remove('hidden');
    if (!isHumanBhaabi) this.audio.playVictoryChime();
  }

  private startTurnCountdown(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.turnTimerSeconds = this.maxTurnTimeoutSeconds;
    const timerEl = document.getElementById('turn-seconds');
    const ringEl = document.getElementById('turn-timer-ring');

    this.timerInterval = setInterval(() => {
      this.turnTimerSeconds = Math.max(0, this.turnTimerSeconds - 1);
      if (timerEl) timerEl.textContent = `${this.turnTimerSeconds}s`;
      if (ringEl) {
        const offset = (this.turnTimerSeconds / this.maxTurnTimeoutSeconds) * 100;
        ringEl.style.strokeDashoffset = String(100 - offset);
      }

      if (this.turnTimerSeconds === 0) {
        if (this.timerInterval) clearInterval(this.timerInterval);
        if (this.state.activeSeatIndex === 0 && !this.isProcessingTurn && !this.state.isGameOver) {
          this.handleHumanTimeout();
        }
      }
    }, 1000);
  }

  private getSuitSymbol(suit: string): string {
    switch (suit) {
      case 'spades': return '♠';
      case 'hearts': return '♥';
      case 'diamonds': return '♦';
      case 'clubs': return '♣';
      default: return suit;
    }
  }

  private getPlayerName(seatIndex: number): string {
    return this.playerNames[seatIndex] ?? `Seat ${seatIndex}`;
  }
}

// Auto-bootstrap
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    const arena = new BhaabiGameArena();
    arena.init();
  });
}
