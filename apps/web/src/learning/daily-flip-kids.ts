/**
 * GamePad Kids Zone: Daily Flip (Kids Edition)
 * Tactile, progressive memory matching game designed for ages 2–12.
 * Zero move penalties, zero timers, gentle sound chimes, celebration confetti.
 */

import { recordKidsActivity } from './kids-progress';
import { awardRandomCollectible } from './collectibles';

export interface FlipCard {
  id: string;
  pairId: string;
  emoji: string;
  label: string;
  isFlipped: boolean;
  isMatched: boolean;
}

export const KIDS_FLIP_EMOJIS = [
  { emoji: '🦁', label: 'LION', soundFreq: 261.63 },
  { emoji: '🐼', label: 'PANDA', soundFreq: 293.66 },
  { emoji: '🦄', label: 'UNICORN', soundFreq: 329.63 },
  { emoji: '🐥', label: 'CHICK', soundFreq: 392.0 },
  { emoji: '🐶', label: 'PUPPY', soundFreq: 440.0 },
  { emoji: '🐱', label: 'KITTEN', soundFreq: 523.25 },
  { emoji: '🍓', label: 'BERRY', soundFreq: 587.33 },
  { emoji: '🚀', label: 'ROCKET', soundFreq: 659.25 },
  { emoji: '⭐', label: 'STAR', soundFreq: 783.99 },
  { emoji: '🐬', label: 'DOLPHIN', soundFreq: 880.0 }
];

export class DailyFlipKidsEngine {
  private audioCtx: AudioContext | null = null;
  public cards: FlipCard[] = [];
  public flippedCardIndices: number[] = [];
  public matchedPairsCount: number = 0;
  public totalPairs: number = 2;
  public movesCount: number = 0;
  public startTime: number = Date.now();
  public isBusy: boolean = false;
  public currentLevel: number = 1; // 1: 2-4, 2: 5-8, 3: 9-12

  constructor(public age: number = 4) {
    this.initGame(age);
  }

  private initAudio() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
  }

  public playChime(freq: number, type: OscillatorType = 'sine', duration: number = 0.2): void {
    try {
      this.initAudio();
      if (!this.audioCtx) return;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.12, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch {
      // Audio autoplay gracefully handled
    }
  }

  public playMatchSuccessFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playChime(freq, 'triangle', 0.3);
      }, idx * 90);
    });
  }

  public initGame(age: number): void {
    this.age = age;
    this.movesCount = 0;
    this.matchedPairsCount = 0;
    this.flippedCardIndices = [];
    this.isBusy = false;
    this.startTime = Date.now();

    if (age <= 4) {
      this.totalPairs = 3; // 6 cards (2x3 grid)
      this.currentLevel = 1;
    } else if (age <= 8) {
      this.totalPairs = 6; // 12 cards (3x4 grid)
      this.currentLevel = 2;
    } else {
      this.totalPairs = 8; // 16 cards (4x4 grid)
      this.currentLevel = 3;
    }

    // Select random emojis
    const shuffledEmojis = [...KIDS_FLIP_EMOJIS].sort(() => Math.random() - 0.5);
    const selected = shuffledEmojis.slice(0, this.totalPairs);

    const generatedCards: FlipCard[] = [];
    selected.forEach((item, idx) => {
      generatedCards.push({
        id: `card-${idx}-a`,
        pairId: `pair-${idx}`,
        emoji: item.emoji,
        label: item.label,
        isFlipped: false,
        isMatched: false
      });
      generatedCards.push({
        id: `card-${idx}-b`,
        pairId: `pair-${idx}`,
        emoji: item.emoji,
        label: item.label,
        isFlipped: false,
        isMatched: false
      });
    });

    // Shuffle cards
    this.cards = generatedCards.sort(() => Math.random() - 0.5);
  }

  public flipCard(cardIndex: number, onUpdate: () => void, onComplete: () => void): boolean {
    if (this.isBusy) return false;
    const card = this.cards[cardIndex];
    if (!card || card.isFlipped || card.isMatched) return false;

    // Flip this card
    card.isFlipped = true;
    this.flippedCardIndices.push(cardIndex);
    this.playChime(440, 'sine', 0.1);
    onUpdate();

    if (this.flippedCardIndices.length === 2) {
      this.movesCount += 1;
      const idx1 = this.flippedCardIndices[0]!;
      const idx2 = this.flippedCardIndices[1]!;
      const c1 = this.cards[idx1];
      const c2 = this.cards[idx2];

      if (!c1 || !c2) {
        this.flippedCardIndices = [];
        return false;
      }

      if (c1.pairId === c2.pairId) {
        // MATCH!
        c1.isMatched = true;
        c2.isMatched = true;
        this.matchedPairsCount += 1;
        this.flippedCardIndices = [];
        this.playMatchSuccessFanfare();
        onUpdate();

        if (this.matchedPairsCount === this.totalPairs) {
          // Completed board!
          const durationSeconds = Math.max(5, Math.round((Date.now() - this.startTime) / 1000));
          recordKidsActivity({
            activityId: 'daily-flip-kids',
            pillar: 'memory',
            level: this.currentLevel,
            completed: true,
            attempts: this.movesCount,
            durationSeconds,
            hintsUsed: 0
          });
          awardRandomCollectible();
          setTimeout(() => {
            onComplete();
          }, 600);
        }
      } else {
        // No match - gentle flip back
        this.isBusy = true;
        this.playChime(220, 'sine', 0.15);
        setTimeout(() => {
          c1.isFlipped = false;
          c2.isFlipped = false;
          this.flippedCardIndices = [];
          this.isBusy = false;
          onUpdate();
        }, 900);
      }
    }

    return true;
  }
}
