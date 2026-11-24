/**
 * Kids Mascot Liveliness Controller
 * Governs gestures, reactions, idle breathing, head-tilts, hops, speech bubbles, and victory spins
 * for GamePad Kids Zone companions (Leo 🦁, Pip 🐥, Sparky 🤖, Ollie 🦉, Sparkle 🦄, Barnaby 🐻).
 */

import { kidsSound } from './audio';
import { particles } from './particles';

export interface MascotConfig {
  id: string;
  name: string;
  emoji: string;
  greetings: string[];
  cheers: string[];
  thinkPhrases: string[];
  victoryPhrases: string[];
}

export const CANONICAL_MASCOTS: Record<string, MascotConfig> = {
  leo: {
    id: 'leo',
    name: 'Leo the Lion',
    emoji: '🦁',
    greetings: ['Roar! Hello friend!', "I'm Leo! Let's explore!", 'Ready for fun!'],
    cheers: ['Bravo!', "You're super fast!", 'Roar-some work!'],
    thinkPhrases: ['Hmm, where next?', 'Take your time, friend!', 'We can do it together!'],
    victoryPhrases: ['You are a champion! ROAR!', 'Magnificent win!', 'High five, explorer!'],
  },
  pip: {
    id: 'pip',
    name: 'Pip the Chick',
    emoji: '🐥',
    greetings: ['Cheep cheep! Hi there!', 'Peep! Ready to play?', 'Wheee!'],
    cheers: ['Yay yay yay!', 'Super starry!', 'Look at that!'],
    thinkPhrases: ['Peep? What do you think?', 'Look closely! Twinkle!', 'Peep peep, take your time!'],
    victoryPhrases: ['Cheep hooray! You did it!', 'Flapping with joy!', 'Sparkle victory!'],
  },
  sparky: {
    id: 'sparky',
    name: 'Sparky the Robot',
    emoji: '🤖',
    greetings: ['Beep boop! Systems active!', 'Greetings, young human!', 'Bzzzt! Ready to compute fun!'],
    cheers: ['Affirmative!', 'Circuit energized!', 'Star sequence optimal!'],
    thinkPhrases: ['Processing path...', 'Computing fun options...', 'Standing by for your command!'],
    victoryPhrases: ['Achievement unlocked: 100%!', 'Beep boop victory dance!', 'Power levels maximum!'],
  },
  ollie: {
    id: 'ollie',
    name: 'Ollie the Owl',
    emoji: '🦉',
    greetings: ['Hoo-hoo! Welcome!', 'Wise minds play together!', 'Hoo goes there? It is you!'],
    cheers: ['Splendid choice!', 'Hoo-ray!', 'Brilliant match!'],
    thinkPhrases: ['A wise mind takes its time.', 'Hoo-hoo, look at all the clues!', 'Let us think gently.'],
    victoryPhrases: ['Wisdom and triumph! Hoo-hoo!', 'You mastered the puzzle!', 'Grand celebration!'],
  },
  unicorn_sparkle: {
    id: 'unicorn_sparkle',
    name: 'Sparkle the Unicorn',
    emoji: '🦄',
    greetings: ['Neigh! Magical greetings!', 'Rainbow sparkles to you!', 'Let us make magic!'],
    cheers: ['Magic sparkle!', 'Shining so bright!', 'Wonderful!'],
    thinkPhrases: ['Follow the rainbow trail!', 'Believe in yourself!', 'Magic is patient!'],
    victoryPhrases: ['Rainbow victory explosion!', 'Pure magic!', 'You sparkle with joy!'],
  },
};

function pickPhrase(list: string[], fallback: string): string {
  if (!list || list.length === 0) return fallback;
  const item = list[Math.floor(Math.random() * list.length)];
  return item ?? fallback;
}

export class MascotController {
  private element: HTMLElement | null = null;
  private bubbleElement: HTMLElement | null = null;
  private currentConfig: MascotConfig;
  private inactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private bubbleTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly inactivityMs: number = 7000;
  private onInactiveCallback?: () => void;

  constructor(mascotId: string = 'leo') {
    this.currentConfig = CANONICAL_MASCOTS[mascotId] || (CANONICAL_MASCOTS.leo as MascotConfig);
  }

  public setMascot(mascotId: string): void {
    const config = CANONICAL_MASCOTS[mascotId];
    if (config) {
      this.currentConfig = config;
    }
  }

  public getMascot(): MascotConfig {
    return this.currentConfig;
  }

  public attach(element: HTMLElement, options: { onInactive?: () => void } = {}): void {
    this.element = element;
    this.onInactiveCallback = options.onInactive;

    element.classList.add('mascot-animated', 'mascot-idle');

    // Add tap/click gesture
    element.addEventListener('click', this.handleTap);

    this.startInactivityTimer();
  }

  public detach(): void {
    if (this.element) {
      this.element.removeEventListener('click', this.handleTap);
      this.element.classList.remove(
        'mascot-animated',
        'mascot-idle',
        'mascot-wave',
        'mascot-hop',
        'mascot-think',
        'mascot-spin'
      );
    }
    this.clearTimers();
    this.removeSpeechBubble();
    this.element = null;
  }

  private handleTap = (): void => {
    this.resetInactivityTimer();
    this.wave();
  };

  /**
   * Tap / Greeting gesture: waving animation + speech bubble + cheerful sound
   */
  public wave(customPhrase?: string): void {
    if (!this.element) return;

    kidsSound.playPop();

    this.element.classList.remove('mascot-idle', 'mascot-think', 'mascot-hop', 'mascot-spin');
    this.element.classList.add('mascot-wave');

    const phrase = customPhrase || pickPhrase(this.currentConfig.greetings, 'Hello friend!');
    this.speak(phrase);

    setTimeout(() => {
      if (this.element) {
        this.element.classList.remove('mascot-wave');
        this.element.classList.add('mascot-idle');
      }
    }, 800);
  }

  /**
   * Joyful Hop: triggered on matching pairs, reaching checkpoints, or correct step
   */
  public hop(customPhrase?: string): void {
    if (!this.element) return;
    this.resetInactivityTimer();

    this.element.classList.remove('mascot-idle', 'mascot-think', 'mascot-wave', 'mascot-spin');
    this.element.classList.add('mascot-hop');

    const phrase = customPhrase || pickPhrase(this.currentConfig.cheers, 'Great job!');
    this.speak(phrase, 1800);

    const rect = this.element.getBoundingClientRect();
    particles.createStars(rect.left + rect.width / 2, rect.top + rect.height / 2, 6);

    setTimeout(() => {
      if (this.element) {
        this.element.classList.remove('mascot-hop');
        this.element.classList.add('mascot-idle');
      }
    }, 600);
  }

  /**
   * Thinking Head-Tilt: triggered after 7s without user interaction
   */
  public think(): void {
    if (!this.element) return;

    this.element.classList.remove('mascot-idle', 'mascot-wave', 'mascot-hop', 'mascot-spin');
    this.element.classList.add('mascot-think');

    const phrase = pickPhrase(this.currentConfig.thinkPhrases, 'Hmm, what next?');
    this.speak(phrase, 3000);

    setTimeout(() => {
      if (this.element && this.element.classList.contains('mascot-think')) {
        this.element.classList.remove('mascot-think');
        this.element.classList.add('mascot-idle');
      }
    }, 3200);
  }

  /**
   * Grand Victory Spin: 360-spin + star burst + cheerful exclamation
   */
  public victory(customPhrase?: string): void {
    if (!this.element) return;
    this.clearTimers();

    this.element.classList.remove('mascot-idle', 'mascot-think', 'mascot-wave', 'mascot-hop');
    this.element.classList.add('mascot-spin');

    const phrase = customPhrase || pickPhrase(this.currentConfig.victoryPhrases, 'You did it! Hooray!');
    this.speak(phrase, 3500);

    const rect = this.element.getBoundingClientRect();
    particles.createStars(rect.left + rect.width / 2, rect.top + rect.height / 2, 16);
    particles.createConfetti(rect.left + rect.width / 2, rect.top);

    setTimeout(() => {
      if (this.element) {
        this.element.classList.remove('mascot-spin');
        this.element.classList.add('mascot-idle');
      }
    }, 1200);
  }

  /**
   * Display comic speech bubble floating above/adjacent to the mascot element
   */
  public speak(text: string, durationMs: number = 2200): void {
    if (!this.element || typeof document === 'undefined') return;

    this.removeSpeechBubble();

    const bubble = document.createElement('div');
    bubble.className = 'mascot-speech-bubble';
    bubble.textContent = text;

    // Position bubble relative to parent or attach to element parent
    const parent = this.element.parentElement || document.body;
    parent.style.position = parent.style.position || 'relative';
    parent.appendChild(bubble);
    this.bubbleElement = bubble;

    this.bubbleTimeout = setTimeout(() => {
      this.removeSpeechBubble();
    }, durationMs);
  }

  private removeSpeechBubble(): void {
    if (this.bubbleTimeout !== null) {
      clearTimeout(this.bubbleTimeout);
      this.bubbleTimeout = null;
    }
    if (this.bubbleElement && this.bubbleElement.parentNode) {
      this.bubbleElement.parentNode.removeChild(this.bubbleElement);
      this.bubbleElement = null;
    }
  }

  public resetInactivityTimer(): void {
    this.startInactivityTimer();
  }

  private startInactivityTimer(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
    }
    this.inactivityTimer = setTimeout(() => {
      this.think();
      this.onInactiveCallback?.();
    }, this.inactivityMs);
  }

  private clearTimers(): void {
    if (this.inactivityTimer !== null) {
      clearTimeout(this.inactivityTimer);
      this.inactivityTimer = null;
    }
    if (this.bubbleTimeout !== null) {
      clearTimeout(this.bubbleTimeout);
      this.bubbleTimeout = null;
    }
  }
}
