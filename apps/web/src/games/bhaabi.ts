/**
 * GamePad Bhaabi Dhola Table Arena & Interactive Game Controller (P11-05)
 * Connects authoritative rules, 3 autonomous bots, Web Audio synthesis, and Focus Mode.
 */

import type { PlayedCard } from '@crickiq/shared';
import {
  createInitialBhaabiState,
  applyBhaabiCommand,
  validateBhaabiCommand,
  getNextActiveSeat,
  type BhaabiState,
  BhaabiBotStrategy,
  BotParticipant,
  BotTurnScheduler
} from '@crickiq/game-engine';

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
  private turnTimerSeconds = 10;
  private timerInterval?: ReturnType<typeof setInterval>;

  constructor() {
    this.state = createInitialBhaabiState({
      playerCount: 4,
      seed: Date.now()
    });

    // Initialize 3 autonomous AI bots for seats 1, 2, 3
    this.bots.set(1, new BotParticipant({ botPlayerId: 'bot-west', displayName: 'Zaid (Bot)', difficulty: 'intermediate' }, this.botStrategy));
    this.bots.set(2, new BotParticipant({ botPlayerId: 'bot-north', displayName: 'Rashid (Bot)', difficulty: 'expert' }, this.botStrategy));
    this.bots.set(3, new BotParticipant({ botPlayerId: 'bot-east', displayName: 'Hamza (Bot)', difficulty: 'novice' }, this.botStrategy));
  }

  init(): void {
    this.renderTable();
    this.bindEvents();
    this.checkNextTurn();
  }

  private bindEvents(): void {
    const resetBtn = document.getElementById('btn-restart-game');
    resetBtn?.addEventListener('click', () => this.resetGame());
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
    this.renderTable();
    this.checkNextTurn();
  }

  getPlayerName(seatIndex: number): string {
    const names = ['You', 'Zaid', 'Rashid', 'Hamza'];
    return names[seatIndex] ?? `Player ${seatIndex}`;
  }

  private renderTable(overrideState?: BhaabiState): void {
    const s = overrideState ?? this.state;
    this.renderOpponents(s);
    this.renderCenterTrick(s.currentTrick.cards);
    this.renderPlayerHand(s);
    this.renderStatusBadge(s);
    this.updateTurnGuidance(s);
  }

  private renderOpponents(s: BhaabiState): void {
    this.updateSeatUI('seat-west', 1, 'Zaid (Bot)', s);
    this.updateSeatUI('seat-north', 2, 'Rashid (Bot)', s);
    this.updateSeatUI('seat-east', 3, 'Hamza (Bot)', s);
  }

  private updateSeatUI(elementId: string, seatIndex: number, _name: string, s: BhaabiState): void {
    const el = document.getElementById(elementId);
    if (!el) return;

    const cardsCount = s.hands[seatIndex]?.length ?? 0;
    const isCleared = s.clearedPlayers.includes(seatIndex);
    const isActive = s.activeSeatIndex === seatIndex && !s.isGameOver;

    const badge = el.querySelector('.card-count-badge');
    if (badge) {
      if (isCleared) {
        const place = s.clearedPlayers.indexOf(seatIndex) + 1;
        badge.textContent = `SAFE (${place}${this.getOrdinal(place)})`;
        badge.className = 'card-count-badge text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/40';
      } else {
        badge.textContent = `${cardsCount} cards`;
        badge.className = 'card-count-badge text-[9px] text-[#AAB7D4] font-mono';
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
      const isRed = pc.card.suit === 'hearts' || pc.card.suit === 'diamonds';
      const suitSymbol = this.getSuitSymbol(pc.card.suit);

      // Seat-specific positioning in center
      let posClass = 'bottom-2';
      let rotClass = 'rotate-0';
      if (pc.seatIndex === 1) { posClass = 'left-2'; rotClass = '-rotate-6'; }
      else if (pc.seatIndex === 2) { posClass = 'top-2'; rotClass = 'rotate-3'; }
      else if (pc.seatIndex === 3) { posClass = 'right-2'; rotClass = 'rotate-6'; }

      // Highlight winning card or thoka/penalty card
      let borderGlow = 'border-gray-300 shadow-2xl';
      let tagHtml = '';

      if (winningSeatIndex !== undefined && pc.seatIndex === winningSeatIndex) {
        borderGlow = 'border-amber-400 ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.7)] bg-amber-50';
        tagHtml = '<div class="text-[8px] font-bold text-amber-600 uppercase tracking-tighter">👑 SENIOR</div>';
      } else if (thokaSeatIndex !== undefined && pc.seatIndex === thokaSeatIndex) {
        borderGlow = 'border-red-500 ring-2 ring-red-500 shadow-[0_0_20px_rgba(239,68,68,0.7)] bg-red-50';
        tagHtml = '<div class="text-[8px] font-bold text-red-600 uppercase tracking-tighter">⚡ THULLA</div>';
      } else if (penaltySeatIndex !== undefined && pc.seatIndex === penaltySeatIndex) {
        borderGlow = 'border-amber-500 ring-2 ring-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)]';
        tagHtml = '<div class="text-[8px] font-bold text-amber-700 uppercase tracking-tighter">🎯 HIT</div>';
      }

      cardEl.className = `absolute ${posClass} w-13 h-19 sm:w-15 sm:h-21 bg-white rounded-lg ${borderGlow} flex flex-col justify-between p-1.5 font-bold ${rotClass} card-played z-20`;
      cardEl.innerHTML = `
        <div class="flex items-center justify-between">
          <span class="text-[11px] leading-none ${isRed ? 'text-red-600' : 'text-black'}">${pc.card.rank}${suitSymbol}</span>
          ${tagHtml}
        </div>
        <div class="text-center text-lg sm:text-xl leading-none ${isRed ? 'text-red-600' : 'text-black'}">${suitSymbol}</div>
        <div class="text-[9px] font-mono font-bold text-slate-600 text-right truncate">${this.getPlayerName(pc.seatIndex)}</div>
      `;
      arena.appendChild(cardEl);
    });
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
          <span class="text-xs px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold font-mono">
            🎉 YOU ARE SAFE! YOU GOT AWAY!
          </span>
        </div>
      `;
      return;
    }

    myHand.forEach((card) => {
      const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
      const suitSymbol = this.getSuitSymbol(card.suit);

      // Validate legality
      let isLegal = isMyTurn;
      if (isMyTurn) {
        const val = validateBhaabiCommand(s, { type: 'PLAY_CARD', cardId: card.id }, 0);
        isLegal = val.valid;
      }

      const cardBtn = document.createElement('button');
      cardBtn.className = `playing-card group relative w-13 h-20 sm:w-16 sm:h-24 rounded-xl bg-white border border-gray-300 shadow-xl flex flex-col justify-between p-1.5 focus:outline-none transition-all ${
        !isLegal
          ? 'opacity-35 grayscale-[50%] cursor-not-allowed'
          : 'hover:-translate-y-3 cursor-pointer shadow-2xl ring-1 ring-[#08BCEB]/50 active:scale-95'
      }`;

      cardBtn.innerHTML = `
        <div class="text-xs font-extrabold leading-none ${isRed ? 'text-red-600' : 'text-black'}">${card.rank}${suitSymbol}</div>
        <div class="text-center text-xl ${isRed ? 'text-red-600' : 'text-black'}">${suitSymbol}</div>
        <div class="text-xs font-extrabold leading-none text-right ${isRed ? 'text-red-600' : 'text-black'}">${card.rank}${suitSymbol}</div>
      `;

      // Single-tap to play: tapping any legal card directly throws it into play
      cardBtn.addEventListener('click', async () => {
        if (!isLegal || this.isProcessingTurn) return;
        await this.executePlayCard(card.id, 0);
        this.checkNextTurn();
      });

      handContainer.appendChild(cardBtn);
    });

    // Update bottom south seat card count badge
    const countBadge = document.getElementById('hero-card-count');
    if (countBadge) countBadge.textContent = `${myHand.length} cards`;
  }

  private renderStatusBadge(s: BhaabiState): void {
    const badge = document.getElementById('table-status-badge');
    if (!badge) return;

    if (s.openingTrickPending) {
      badge.innerHTML = `
        <span class="text-amber-400 font-bold">♠</span>
        <span class="text-[11px] text-amber-300 font-mono">♠A Opening Lead</span>
      `;
      return;
    }

    const leadSuit = s.currentTrick.leadSuit;
    if (leadSuit) {
      const isRed = leadSuit === 'hearts' || leadSuit === 'diamonds';
      badge.innerHTML = `
        <span class="${isRed ? 'text-red-400' : 'text-[#08BCEB]'}">${this.getSuitSymbol(leadSuit)}</span>
        <span class="text-[11px] text-[#AAB7D4] font-mono capitalize">${leadSuit} Lead</span>
      `;
    } else {
      badge.innerHTML = `
        <span class="text-[#08BCEB]">🎲</span>
        <span class="text-[11px] text-[#AAB7D4] font-mono">Any Card Lead</span>
      `;
    }
  }

  private updateTurnGuidance(s: BhaabiState): void {
    const textEl = document.getElementById('turn-guidance-text');
    const dotEl = document.getElementById('turn-status-dot');
    if (!textEl) return;

    const isHeroCleared = s.clearedPlayers.includes(0) || (s.hands[0]?.length ?? 0) === 0;

    if (s.isGameOver) {
      textEl.textContent = 'Match concluded! Review podium standings below.';
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400';
      return;
    }

    if (isHeroCleared) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      textEl.textContent = `🎉 You are Safe! Watching ${this.getPlayerName(s.activeSeatIndex)} and remaining players...`;
      return;
    }

    if (s.activeSeatIndex === 0) {
      if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
      if (s.openingTrickPending) {
        if (s.currentTrick.cards.length === 0) {
          textEl.textContent = 'Your turn! You hold ♠A — tap ♠A to open the match.';
        } else {
          textEl.textContent = 'Your turn! Follow suit with any ♠ card (or discard if void).';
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
      titleEl.innerHTML = `<span class="text-red-400">⚡</span> <span class="text-red-300">${options.title}</span>`;
      subEl.className = 'text-[10px] sm:text-[11px] font-mono text-red-200';
    } else {
      cardEl.className = 'px-6 py-2.5 rounded-2xl bg-[#050B2B]/95 border-2 border-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.6)] backdrop-blur-md flex flex-col items-center gap-0.5 text-center';
      titleEl.innerHTML = `<span class="text-amber-400">🏆</span> <span class="text-white">${options.title}</span>`;
      subEl.className = 'text-[10px] sm:text-[11px] font-mono text-amber-200';
    }

    subEl.textContent = options.subtitle;
    banner.classList.remove('hidden');
  }

  private hideTrickBanner(): void {
    const banner = document.getElementById('trick-banner');
    if (banner) banner.classList.add('hidden');
  }

  /**
   * Executes a card play from human (seat 0) or bot (seats 1-3).
   * Ensures that completed tricks and 4th card plays remain visible for 1.5s
   * along with a clear banner showing who won the trick or took the Thulla penalty.
   */
  async executePlayCard(cardId: string, actorSeat: number): Promise<void> {
    if (this.isProcessingTurn) return;
    this.isProcessingTurn = true;

    try {
      const result = applyBhaabiCommand(
        this.state,
        { type: 'PLAY_CARD', cardId },
        { playerCount: 4 },
        actorSeat
      );

      this.audio.playCardSnap();

      // Check if this card play completed a trick or triggered a Thoka
      const trickCompletedEvent = result.events.find((e) => e.type === 'TRICK_COMPLETED');
      const thokaTriggeredEvent = result.events.find((e) => e.type === 'THOKA_TRIGGERED');

      if (trickCompletedEvent || thokaTriggeredEvent) {
        // Retrieve the trick cards from trickHistory
        const completedTrick = result.nextState.trickHistory[result.nextState.trickHistory.length - 1];
        const trickCards = completedTrick ? completedTrick.cards : [];

        // 1. Immediately update hands in UI so played card leaves player hand
        this.renderOpponents(result.nextState);
        this.renderPlayerHand(result.nextState);

        // 2. Render all trick cards (including 4th card or thulla card) in trick arena!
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

        // Celebrate if human got away
        const gotAway = result.events.find((e) => e.type === 'PLAYER_GOT_AWAY' && e.seatIndex === 0);
        if (gotAway) this.audio.playVictoryChime();

        // 3. Pause for 1500ms so human player can easily see the 4th card and results banner!
        await new Promise((resolve) => setTimeout(resolve, 1500));

        // 4. Sweep away trick and transition to clean next trick state
        this.hideTrickBanner();
        this.state = result.nextState;
        this.renderTable();
      } else {
        // Normal mid-trick card play (cards 1, 2, or 3)
        this.state = result.nextState;
        const gotAway = result.events.find((e) => e.type === 'PLAYER_GOT_AWAY' && e.seatIndex === 0);
        if (gotAway) this.audio.playVictoryChime();
        this.renderTable();
      }

      this.isProcessingTurn = false;
    } catch (err: any) {
      this.isProcessingTurn = false;
      console.error('Play card error:', err);
      if (actorSeat === 0) {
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

    // Safety guard: if the designated active seat has 0 cards, advance immediately to the next active player with cards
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

    // Only start human turn countdown if it is ACTUALLY seat 0's turn AND human still has cards!
    if (activeSeat === 0 && !isHeroCleared) {
      this.startTurnCountdown();
      return;
    }

    // If hero is cleared or it's a bot turn, ensure human countdown timer does NOT count down
    if (this.timerInterval) clearInterval(this.timerInterval);
    const timerEl = document.getElementById('turn-seconds');
    if (timerEl) {
      timerEl.textContent = isHeroCleared ? 'SAFE' : '--';
    }
    const ringEl = document.getElementById('turn-timer-ring');
    if (ringEl) {
      ringEl.style.strokeDashoffset = '0';
    }

    // If activeSeat is 0 but hero has cleared, advance to next bot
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

    // Bot turn (Seats 1, 2, 3)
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

    // Check next turn after bot move finishes
    this.checkNextTurn();
  }

  private async handleHumanTimeout(): Promise<void> {
    if (this.state.activeSeatIndex !== 0 || (this.state.hands[0]?.length ?? 0) === 0) {
      return;
    }

    const decision = this.botStrategy.decideMove({
      matchId: 'bhaabi-room-live',
      botPlayerId: 'hero-fallback',
      botName: 'You',
      seatIndex: 0,
      state: this.state,
      difficulty: 'novice'
    });

    if (decision?.command && (decision.command as any).cardId) {
      await this.executePlayCard((decision.command as any).cardId, 0);
      this.checkNextTurn();
    }
  }

  private handleGameOver(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);

    const modal = document.getElementById('game-over-modal');
    if (!modal) return;

    const bhaabiSeat = this.state.bhaabiSeatIndex ?? 0;
    const isHumanBhaabi = bhaabiSeat === 0;

    const titleEl = document.getElementById('modal-title');
    const descEl = document.getElementById('modal-desc');

    if (titleEl) {
      titleEl.textContent = isHumanBhaabi ? 'YOU ARE THE BHAABI! 🤡' : 'MATCH CONCLUDED! 🏆';
      titleEl.className = isHumanBhaabi ? 'text-2xl font-black text-red-400 font-headline' : 'text-2xl font-black text-emerald-400 font-headline';
    }

    if (descEl) {
      descEl.textContent = `${this.getPlayerName(bhaabiSeat)} is the designated Bhaabi of the match.`;
    }

    const podiumList = document.getElementById('modal-podium-list');
    if (podiumList) {
      podiumList.innerHTML = this.state.clearedPlayers
        .map((seat, idx) => `
          <div class="flex items-center justify-between p-2 rounded-xl bg-[#0B1742] border border-[#26365F]">
            <span class="text-xs font-mono font-bold text-amber-300">#${idx + 1} Safe</span>
            <span class="text-xs font-bold text-white">${this.getPlayerName(seat)}</span>
          </div>
        `)
        .join('');
    }

    modal.classList.remove('hidden');
    if (!isHumanBhaabi) this.audio.playVictoryChime();
  }

  private startTurnCountdown(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.turnTimerSeconds = 10;
    const timerEl = document.getElementById('turn-seconds');
    const ringEl = document.getElementById('turn-timer-ring');

    this.timerInterval = setInterval(() => {
      this.turnTimerSeconds = Math.max(0, this.turnTimerSeconds - 1);
      if (timerEl) timerEl.textContent = `${this.turnTimerSeconds}s`;
      if (ringEl) {
        const offset = (this.turnTimerSeconds / 10) * 100;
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

  private getOrdinal(n: number): string {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0]!;
  }
}

// Auto-bootstrap on DOM load
if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    const arena = new BhaabiGameArena();
    arena.init();
    (window as any).__bhaabiArena = arena;
  });
}
