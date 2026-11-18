# GamePad Design System and Token Specification (P7-01)

**Version:** 1.0.0  
**Phase:** P7 — Public Site, Unified PWA Shell, and Design System  
**Status:** RATIFIED  
**Governing Standard:** [Project Constitution](file:///e:/Alamia/crickame.com/.specify/memory/constitution.md)  

---

## 1. Visual Identity & Color Tokens

GamePad employs a high-contrast dark-mode default palette engineered for optimal clarity, battery conservation on OLED mobile devices, and WCAG 2.1 AAA accessibility.

```css
:root {
  /* Brand Core Neutral Scale */
  --brand-midnight: #050B2B;        /* App canvas & background */
  --brand-navy: #0B1742;            /* Primary container & cards */
  --brand-navy-raised: #12224F;     /* Hover & elevated card state */
  --brand-border: #26365F;          /* High-contrast divider & outlines */
  --brand-white: #F8FAFF;           /* Primary text (AAA contrast on midnight) */
  --brand-muted: #AAB7D4;           /* Secondary text / labels (AA contrast) */

  /* Platform Accent Scale */
  --brand-cyan: #08BCEB;            /* Interactive links, focus rings, primary highlights */
  --brand-blue: #1769F5;            /* Action buttons, active tabs */
  --brand-violet: #7928E8;          /* Grand slam streaks & royal ranks */
  --brand-yellow: #FFC21C;          /* Flame streak counter, achievements */
  --brand-orange: #FF9417;          /* Timer urgency, warnings */

  /* Category Distinct Semantic Tokens */
  --category-cards: #E11D48;        /* Card Games: Royal Crimson */
  --category-cards-bg: #881337;
  --category-puzzles: #08BCEB;      /* Puzzle Games: Electric Cyan */
  --category-puzzles-bg: #172554;
  --category-kids: #F59E0B;         /* Kids Zone: Playful Gold / Amber */
  --category-kids-bg: #064E3B;
}
```

---

## 2. Fluid Typography Scale

All typography uses fluid scaling via CSS `clamp()` to adapt across phones (360px–430px), tablets (768px–1024px), and desktops (1280px+):

```css
/* Font Families */
--font-display: 'Space Grotesk', system-ui, sans-serif;
--font-ui: 'Nunito Sans', system-ui, sans-serif;
--font-kids: 'Nunito', 'Nunito Sans', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', monospace;

/* Scale */
--text-body: clamp(0.9375rem, 0.9rem + 0.15vw, 1.0625rem);
--text-label: clamp(0.8125rem, 0.78rem + 0.12vw, 0.9375rem);
--text-page-title: clamp(1.75rem, 1.35rem + 1.8vw, 3rem);
--text-game-title: clamp(1.25rem, 1.05rem + 0.9vw, 2rem);
```

---

## 3. Spacing Ladder

```css
--space-3xs: clamp(0.25rem, 0.22rem + 0.15vw, 0.375rem);     /* 4px -> 6px */
--space-2xs: clamp(0.5rem, 0.45rem + 0.25vw, 0.625rem);      /* 8px -> 10px */
--space-xs: clamp(0.75rem, 0.68rem + 0.35vw, 1.0rem);        /* 12px -> 16px */
--space-sm: clamp(1.0rem, 0.88rem + 0.6vw, 1.5rem);          /* 16px -> 24px */
--space-md: clamp(1.5rem, 1.3rem + 1.0vw, 2.25rem);          /* 24px -> 36px */
--space-lg: clamp(2.0rem, 1.65rem + 1.8vw, 3.5rem);          /* 32px -> 56px */
--space-xl: clamp(2.75rem, 2.15rem + 2.8vw, 5.0rem);         /* 44px -> 80px */
--space-2xl: clamp(3.75rem, 2.85rem + 4.2vw, 7.5rem);        /* 60px -> 120px */
```

---

## 4. Accessibility & Motion Rules

1. **Touch Targets:** Minimum 44px $\times$ 44px interactive bounds (`--min-touch-target: 44px`).
2. **Focus Visibility:** Standard `:focus-visible` ring across all interactive controls:
   ```css
   :focus-visible {
     outline: 2px solid var(--brand-cyan);
     outline-offset: 2px;
   }
   ```
3. **Tabular Numerics:** All scores, streaks, countdown timers, and move counters use `font-variant-numeric: tabular-nums` to eliminate layout jitter.
4. **Reduced Motion:**
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
     }
   }
   ```
