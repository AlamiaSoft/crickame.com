# 03 — Design & Audio Tokens (Pastel Palette & Synthesizer)

> **Authority Document:** [docs/platform-revamp/ulg-integration/README.md](README.md)  
> **Source Reference:** `docs/games-for-integration/ulg-main/src/styles/` and `src/core/sound.ts`

---

## 1. Preserving the Beloved Pastel Palette

The logic puzzles in `ulg-main` are distinguished by a gentle, soothing pastel color scheme that prevents visual fatigue during deep cognitive focus. In GAMEPAD.win, we adopt these colors as first-class design tokens alongside our dark-felt gaming themes.

### 1.1 CSS Variables Specification

```css
/* GAMEPAD.win Logic Puzzle Pastel Palette */
:root {
  /* Pastel Region & Swatch Hues */
  --gpad-pastel-peach:      #f4b7a2;
  --gpad-pastel-gold:       #f7d67f;
  --gpad-pastel-sage:       #b9dd9a;
  --gpad-pastel-sky:        #9fd3e6;
  --gpad-pastel-lilac:      #c8b6ec;
  --gpad-pastel-rose:       #f2a8c9;
  --gpad-pastel-mint:       #a9e2cd;
  --gpad-pastel-sand:       #e6c39b;
  --gpad-pastel-periwinkle: #b3c1f2;
  --gpad-pastel-lime:       #dfe59a;
  --gpad-pastel-coral:      #f0c2a8;

  /* Board Surfaces & Grid Contrasts */
  --gpad-felt-neutral:      #1f5f5b; /* Classic felt green */
  --gpad-felt-dark:         #174a47; /* Deep felt */
  --gpad-board-bg-light:    #f8f6f0; /* Crisp parchment light mode */
  --gpad-board-bg-dark:     #12161f; /* Focused obsidian dark mode */
  --gpad-grid-line:         #26211c; /* Sharp cell boundary */
  --gpad-grid-subtle:       rgba(0, 0, 0, 0.08);

  /* Problem & Warning Accents */
  --gpad-flag-illegal:      #e11d48; /* Red ring for rule violations */
  --gpad-flag-stuck:        #f59e0b; /* Amber pulse for dead ends */
  --gpad-hint-highlight:    #3b82f6; /* Blue glow for hint deductions */
}
```

### 1.2 Contrast & Accessibility Invariants
* All text and numbers rendered on top of pastel cells must maintain a minimum WCAG AA contrast ratio of 4.5:1.
* In dark mode, pastel saturation is slightly calibrated to prevent glare on OLED and mobile screens while retaining its distinct pastel warmth.

---

## 2. Synthesized Web Audio System (`gamepad-sfx`)

In alignment with GAMEPAD's zero-external-audio invariant, we rename and integrate `ulg`'s Web Audio synthesis engine directly into the platform.

### 2.1 Synthesis Mechanics

```typescript
/**
 * Synthesized Web Audio kit: zero network asset requests, zero latency.
 */
export class GamepadSynthAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted: boolean = false;

  private initContext() {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  /** Soft wooden clack when picking, placing, or tapping a tile */
  playTileClack(pitchStep: number = 0) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 440 * Math.pow(2, pitchStep / 12);

    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  /** Resonant marimba chime when merging numbers or passing checkpoints */
  playMergeChime(level: number = 1) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const baseFreq = 261.63; // C4
    const notes = [1, 1.25, 1.333, 1.5, 1.667, 2.0]; // Major scale intervals
    const freq = baseFreq * (notes[(level - 1) % notes.length] || 1);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.35);
  }

  /** Soft low-frequency bonk on invalid move or dead end */
  playWarningBonk() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  /** Ascending fanfare on puzzle completion */
  playVictoryFanfare() {
    if (this.isMuted) return;
    [0, 4, 7, 12].forEach((interval, i) => {
      setTimeout(() => this.playTileClack(interval), i * 90);
    });
  }
}
```

---

## 3. High-Quality SVG Asset Integration

* **Card Decks & Table Elements:** Future integration with high-resolution SVG decks (for Bhaabi and card games) will follow a standardized SVG sprite sheet or inline Web Component pattern.
* **Shape Badges for Tile Patch (Swatches):** Rendered as vector SVGs (`SquareBadge`, `WideRectBadge`, `TallRectBadge`, `AnyCrossBadge`), scaling crisply across 100% of mobile, tablet, and desktop display densities.
