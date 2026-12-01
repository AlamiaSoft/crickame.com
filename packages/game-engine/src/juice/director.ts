/**
 * GAMEPAD Unified Juice & Animation Director
 *
 * Adapts game-feel principles from `agy-game-studio/skills/ebitengineer/references/camera_and_juice.md`
 * (trauma-decayed screen/board shake, spring squash-and-stretch pops, staggered wave entrances,
 * floating animated callouts, and coordinated particle + haptic + audio celebrations) for
 * 60fps DOM/Canvas web games. Strictly honors `prefers-reduced-motion`.
 */

import { adultSound, kidsSound, type JuiceAudience } from './audio';
import { haptics } from './haptics';
import { particles } from './particles';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class JuiceDirector {
  /** Spring squash-and-stretch pop on a tile, card, peg, or button. */
  public pop(el: HTMLElement | null | undefined): void {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove('juice-pop');
    // Force reflow cleanly only when running in browser
    void el.offsetWidth;
    el.classList.add('juice-pop');
    setTimeout(() => el.classList.remove('juice-pop'), 260);
  }

  /** Trauma-decayed micro-shake on a board or invalid control (0.2 = subtle, 1.0 = heavy). */
  public shake(el: HTMLElement | null | undefined, trauma: number = 0.5): void {
    if (!el || prefersReducedMotion()) return;
    const clamped = Math.max(0.15, Math.min(1, trauma));
    el.style.setProperty('--juice-shake-px', `${Math.round(4 + clamped * 8)}px`);
    el.classList.remove('juice-wobble');
    void el.offsetWidth;
    el.classList.add('juice-wobble');
    setTimeout(() => el.classList.remove('juice-wobble'), 340);
  }

  /** Staggered entrance cascade for board cells or hub cards (20ms wave). */
  public staggerEnter(container: ParentNode | null | undefined, selector: string, stepMs: number = 18): void {
    if (!container || prefersReducedMotion()) return;
    const nodes = Array.from(container.querySelectorAll<HTMLElement>(selector));
    nodes.slice(0, 48).forEach((node, idx) => {
      node.style.animationDelay = `${Math.min(idx * stepMs, 360)}ms`;
      node.classList.add('juice-stagger-in');
      setTimeout(() => {
        node.classList.remove('juice-stagger-in');
        node.style.animationDelay = '';
      }, 480 + Math.min(idx * stepMs, 360));
    });
  }

  /** Spawns a crisp rising floating callout ("+50", "MERGE ×4", "CHECKPOINT!") at viewport coords. */
  public callout(x: number, y: number, text: string, color: string = '#FFC21C'): void {
    if (typeof document === 'undefined' || prefersReducedMotion()) return;
    const badge = document.createElement('div');
    badge.className = 'juice-callout';
    badge.textContent = text;
    badge.style.left = `${x}px`;
    badge.style.top = `${y}px`;
    badge.style.color = color;
    document.body.appendChild(badge);
    setTimeout(() => badge.remove(), 820);
  }

  /** Spawns a floating callout & sparks centered on a target DOM element. */
  public sparkOn(el: HTMLElement | null | undefined, color: string = '#08BCEB', label?: string, count: number = 10): void {
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect?.();
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    particles.createSparks(cx, cy, count, color);
    if (label) {
      this.callout(cx, cy - 10, label, color);
    }
  }

  /** Full coordinated victory celebration (confetti + stars + haptics + fanfare). */
  public celebrate(originEl?: HTMLElement | null, audience: JuiceAudience = 'adult'): void {
    const sound = audience === 'kids' ? kidsSound : adultSound;
    sound.playVictory();
    haptics.victory();
    if (typeof window === 'undefined' || prefersReducedMotion()) return;
    const rect = originEl?.getBoundingClientRect?.();
    const cx = rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect && rect.height > 0 ? rect.top + rect.height * 0.35 : window.innerHeight * 0.35;
    particles.createConfetti(cx, cy, 42);
    particles.createStars(cx, cy, 12, ['#FFC21C', '#08BCEB', '#A855F7', '#22E58B']);
  }
}

export const juice = new JuiceDirector();
