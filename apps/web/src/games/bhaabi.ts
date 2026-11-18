/**
 * GamePad Bhaabi Dhola Table Arena & Interactive Game Controller (P11-05)
 * Connects authoritative rules, 3 autonomous bots, Web Audio synthesis, and Focus Mode.
 */

import {
  createInitialBhaabiState,
  applyBhaabiCommand,
  validateBhaabiCommand,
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
  private selectedCardId: string | null = null;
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
    const playBtn = document.getElementById('btn-play-card');
    playBtn?.addEventListener('click', () => this.handlePlaySelectedCard());

    const resetBtn = document.getElementById('btn-restart-game');
    resetBtn?.addEventListener('click', () => this.resetGame());
  }

  private resetGame(): void {
    this.state = createInitialBhaabiState({
      playerCount: 4,
      seed: Date.now()
    });
    this.selectedCardId = null;
    this.isProcessingTurn = false;
    const modal = document.getElementById('game-over-modal');
    if (modal) modal.classList.add('hidden');
    this.renderTable();
    this.checkNextTurn();
  }

  private renderTable(): void {
    this.renderOpponents();
    this.renderCenterTrick();
    this.renderPlayerHand();
    this.renderStatusBadge();
    this.updateControlsState();
  }

  private renderOpponents(): void {
    // West (Seat 1)
    this.updateSeatUI('seat-west', 1, 'Zaid');
    // North (Seat 2)
    this.updateSeatUI('seat-north', 2, 'Rashid');
    // East (Seat 3)
    this.updateSeatUI('seat-east', 3, 'Hamza');
  }

  private updateSeatUI(elementId: string, seatIndex: number, _name: string): void {
    const el = document.getElementById(elementId);
    if (!el) return;

    const cardsCount = this.state.hands[seatIndex]?.length ?? 0;
    const isCleared = this.state.clearedPlayers.includes(seatIndex);
    const isActive = this.state.activeSeatIndex === seatIndex && !this.state.isGameOver;

    const badge = el.querySelector('.card-count-badge');
    if (badge) {
      if (isCleared) {
        const place = this.state.clearedPlayers.indexOf(seatIndex) + 1;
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

  private renderCenterTrick(): void {
    const arena = document.getElementById('trick-arena');
    if (!arena) return;

    arena.innerHTML = '';

    const trickCards = this.state.currentTrick.cards;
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

      cardEl.className = `absolute ${posClass} w-12 h-18 sm:w-14 sm:h-20 bg-white rounded-lg shadow-2xl border border-gray-300 flex flex-col justify-between p-1.5 font-bold ${rotClass} card-played z-20`;
      cardEl.innerHTML = `
        <div class="text-[11px] leading-none ${isRed ? 'text-red-600' : 'text-black'}">${pc.card.rank}${suitSymbol}</div>
        <div class="text-center text-lg ${isRed ? 'text-red-600' : 'text-black'}">${suitSymbol}</div>
        <div class="text-[9px] font-mono text-slate-500 text-right">P${pc.seatIndex}</div>
      `;
      arena.appendChild(cardEl);
    });
  }

  private renderPlayerHand(): void {
    const handContainer = document.getElementById('player-hand');
    if (!handContainer) return;

    handContainer.innerHTML = '';
    const myHand = this.state.hands[0] ?? [];
    const isMyTurn = this.state.activeSeatIndex === 0 && !this.state.isGameOver;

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
      const isSelected = this.selectedCardId === card.id;
      const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
      const suitSymbol = this.getSuitSymbol(card.suit);

      // Validate legality
      let isLegal = isMyTurn;
      if (isMyTurn) {
        const val = validateBhaabiCommand(this.state, { type: 'PLAY_CARD', cardId: card.id }, 0);
        isLegal = val.valid;
      }

      const cardBtn = document.createElement('button');
      cardBtn.className = `playing-card group relative w-13 h-20 sm:w-16 sm:h-24 rounded-xl bg-white border border-gray-300 shadow-xl flex flex-col justify-between p-1.5 focus:outline-none transition-all cursor-pointer ${
        isSelected ? 'selected -translate-y-4 ring-2 ring-[#08BCEB]' : ''
      } ${!isLegal ? 'opacity-40 grayscale-[40%] cursor-not-allowed' : 'hover:-translate-y-2'}`;

      cardBtn.innerHTML = `
        <div class="text-xs font-extrabold leading-none ${isRed ? 'text-red-600' : 'text-black'}">${card.rank}${suitSymbol}</div>
        <div class="text-center text-xl ${isRed ? 'text-red-600' : 'text-black'}">${suitSymbol}</div>
        <div class="text-xs font-extrabold leading-none text-right ${isRed ? 'text-red-600' : 'text-black'}">${card.rank}${suitSymbol}</div>
      `;

      cardBtn.addEventListener('click', () => {
        if (!isLegal) return;
        this.selectedCardId = isSelected ? null : card.id;
        this.renderPlayerHand();
        this.updateControlsState();
      });

      handContainer.appendChild(cardBtn);
    });

    // Update bottom south seat card count badge
    const countBadge = document.getElementById('hero-card-count');
    if (countBadge) countBadge.textContent = `${myHand.length} cards`;
  }

  private renderStatusBadge(): void {
    const badge = document.getElementById('table-status-badge');
    if (!badge) return;

    if (this.state.openingTrickPending) {
      badge.innerHTML = `
        <span class="text-amber-400 font-bold">♠</span>
        <span class="text-[11px] text-amber-300 font-mono">♠A Opening Lead</span>
      `;
      return;
    }

    const leadSuit = this.state.currentTrick.leadSuit;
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

  private updateControlsState(): void {
    const playBtn = document.getElementById('btn-play-card') as HTMLButtonElement | null;
    if (playBtn) {
      const isMyTurn = this.state.activeSeatIndex === 0 && !this.state.isGameOver;
      playBtn.disabled = !isMyTurn || !this.selectedCardId;
    }
  }

  private async handlePlaySelectedCard(): Promise<void> {
    if (!this.selectedCardId || this.isProcessingTurn) return;

    this.isProcessingTurn = true;
    try {
      const result = applyBhaabiCommand(
        this.state,
        { type: 'PLAY_CARD', cardId: this.selectedCardId },
        { playerCount: 4 },
        0
      );

      this.audio.playCardSnap();
      this.state = result.nextState;
      this.selectedCardId = null;

      this.handleTurnEvents(result.events);
      this.renderTable();

      this.isProcessingTurn = false;
      this.checkNextTurn();
    } catch (e: any) {
      this.isProcessingTurn = false;
      alert(e.message || 'Invalid card play');
    }
  }

  private async checkNextTurn(): Promise<void> {
    if (this.state.isGameOver) {
      this.handleGameOver();
      return;
    }

    this.startTurnCountdown();

    const activeSeat = this.state.activeSeatIndex;
    if (activeSeat === 0) {
      // Human turn, wait for user action
      return;
    }

    // Bot turn (Seats 1, 2, 3)
    const bot = this.bots.get(activeSeat);
    if (!bot) return;

    this.isProcessingTurn = true;
    await this.botScheduler.scheduleBotTurn({
      matchId: 'bhaabi-room-live',
      seatIndex: activeSeat,
      state: this.state,
      bot,
      executeCommand: (dec) => {
        try {
          const result = applyBhaabiCommand(
            this.state,
            dec.command as any,
            { playerCount: 4 },
            activeSeat
          );

          this.audio.playCardSnap();
          this.state = result.nextState;
          this.handleTurnEvents(result.events);
          this.renderTable();
        } catch (err) {
          console.error('Bot turn failed:', err);
        }
      }
    });

    this.isProcessingTurn = false;
    this.checkNextTurn();
  }

  private handleTurnEvents(events: any[]): void {
    events.forEach((e) => {
      if (e.type === 'THOKA_TRIGGERED') {
        this.audio.playThokaImpact();
        this.showThokaBanner(e.penaltySeatIndex, e.thokaSeatIndex, e.cardsCount);
      } else if (e.type === 'PLAYER_GOT_AWAY') {
        if (e.seatIndex === 0) {
          this.audio.playVictoryChime();
        }
      }
    });
  }

  private showThokaBanner(penaltySeat: number, thokaSeat: number, count: number): void {
    const banner = document.getElementById('thoka-banner');
    if (!banner) return;

    const names = ['You', 'Zaid', 'Rashid', 'Hamza'];
    banner.innerHTML = `
      <div class="px-6 py-3 rounded-2xl bg-red-600/90 text-white font-black text-sm uppercase tracking-wider border-2 border-amber-400 shadow-2xl flex items-center gap-2 animate-bounce">
        <span>⚡ THOKA!</span>
        <span class="text-amber-200 font-mono text-xs">${names[thokaSeat]} hit ${names[penaltySeat]} with ${count} cards!</span>
      </div>
    `;
    banner.classList.remove('hidden');
    setTimeout(() => {
      banner.classList.add('hidden');
    }, 2400);
  }

  private handleGameOver(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);

    const modal = document.getElementById('game-over-modal');
    if (!modal) return;

    const names = ['You', 'Zaid', 'Rashid', 'Hamza'];
    const bhaabiSeat = this.state.bhaabiSeatIndex ?? 0;
    const isHumanBhaabi = bhaabiSeat === 0;

    const titleEl = document.getElementById('modal-title');
    const descEl = document.getElementById('modal-desc');

    if (titleEl) {
      titleEl.textContent = isHumanBhaabi ? 'YOU ARE THE BHAABI! 🤡' : 'MATCH CONCLUDED! 🏆';
      titleEl.className = isHumanBhaabi ? 'text-2xl font-black text-red-400 font-headline' : 'text-2xl font-black text-emerald-400 font-headline';
    }

    if (descEl) {
      descEl.textContent = `${names[bhaabiSeat]} is the designated Bhaabi of the match.`;
    }

    const podiumList = document.getElementById('modal-podium-list');
    if (podiumList) {
      podiumList.innerHTML = this.state.clearedPlayers
        .map((seat, idx) => `
          <div class="flex items-center justify-between p-2 rounded-xl bg-[#0B1742] border border-[#26365F]">
            <span class="text-xs font-mono font-bold text-amber-300">#${idx + 1} Safe</span>
            <span class="text-xs font-bold text-white">${names[seat]}</span>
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
