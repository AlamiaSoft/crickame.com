import { describe, it, expect, beforeEach } from 'vitest';
import {
  createButton,
  createBadge,
  createCard,
  AccessibleModal,
} from '../src/components/primitives';

// Lightweight DOM mock for Node test runner
class MockNode {
  textContent = '';
  constructor(text = '') {
    this.textContent = text;
  }
}

class MockElement extends MockNode {
  tagName: string;
  className = '';
  type = '';
  disabled = false;
  href = '';
  style: Record<string, string> = {};
  children: any[] = [];
  attributes = new Map<string, string>();
  listeners = new Map<string, ((e: any) => void)[]>();

  constructor(tagName: string) {
    super();
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  getAttribute(name: string): string | undefined {
    return this.attributes.get(name);
  }

  appendChild(child: any): any {
    this.children.push(child);
    return child;
  }

  addEventListener(event: string, handler: (e: any) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(handler);
  }

  removeEventListener(event: string, handler: (e: any) => void): void {
    const list = this.listeners.get(event);
    if (list) {
      this.listeners.set(event, list.filter((h) => h !== handler));
    }
  }

  dispatchEvent(event: { type: string; [key: string]: any }): void {
    const list = this.listeners.get(event.type);
    if (list) {
      for (const h of list) h(event);
    }
  }

  remove(): void {
    // detach
  }

  focus(): void {
    // focus
  }
}

const mockDoc = {
  activeElement: null as any,
  body: new MockElement('BODY'),
  createElement: (tag: string) => new MockElement(tag),
  createTextNode: (text: string) => new MockNode(text),
  addEventListener: (_ev: string, _fn: any) => {},
  removeEventListener: (_ev: string, _fn: any) => {},
};

(globalThis as any).document = mockDoc;

describe('Accessible Shared Primitives (P7-02)', () => {
  beforeEach(() => {
    mockDoc.body.children = [];
  });

  describe('createButton', () => {
    it('creates button with 44px minimum touch target, focus visible classes, and variant', () => {
      const btn = createButton({
        text: 'Play Game',
        variant: 'primary',
        size: 'md',
        ariaLabel: 'Play the active game',
      });

      expect(btn.tagName).toBe('BUTTON');
      expect(btn.getAttribute('aria-label')).toBe('Play the active game');
      expect(btn.className).toContain('min-h-[44px]');
      expect(btn.className).toContain('focus-visible:ring-2');
      expect(btn.className).toContain('bg-[#1769F5]');
    });

    it('creates category-themed action buttons for Cards and Puzzles', () => {
      const cardBtn = createButton({ text: 'Deal Hand', variant: 'cards' });
      expect(cardBtn.className).toContain('bg-[#E11D48]');

      const puzzleBtn = createButton({ text: 'Solve Puzzle', variant: 'puzzles' });
      expect(puzzleBtn.className).toContain('bg-[#08BCEB]');
    });

    it('handles button click events', () => {
      let clicked = false;
      const btn = createButton({
        text: 'Submit',
        onClick: () => {
          clicked = true;
        },
      });

      btn.dispatchEvent({ type: 'click' });
      expect(clicked).toBe(true);
    });
  });

  describe('createBadge', () => {
    it('creates streak and category badges with proper contrast and icon', () => {
      const streakBadge = createBadge({
        text: '5 Day Streak',
        variant: 'streak',
        icon: 'local_fire_department',
      });

      expect(streakBadge.className).toContain('text-[#FFC21C]');
      expect(streakBadge.className).toContain('rounded-full');

      const cardBadge = createBadge({
        text: 'Cards',
        variant: 'category-cards',
      });
      expect(cardBadge.className).toContain('text-rose-200');
    });
  });

  describe('createCard', () => {
    it('creates accessible article card with category theme and action link', () => {
      const card = createCard({
        title: 'Bhaabi Card Game',
        description: 'Multiplayer 4-seat trick taking game',
        categoryTheme: 'cards',
        badgeText: 'Multiplayer',
        actionText: 'Enter Room',
        actionUrl: '/card-table',
      });

      expect(card.tagName).toBe('ARTICLE');
      expect(card.className).toContain('hover:border-[#E11D48]/60');
      const header = card.children[0];
      expect(header.children.some((c: any) => c.textContent === 'Bhaabi Card Game')).toBe(true);
    });
  });

  describe('AccessibleModal', () => {
    it('manages modal dialog lifecycle, role, aria-modal, and dismissal', () => {
      let closed = false;
      const modal = new AccessibleModal({
        title: 'Game Paused',
        content: 'Your match is paused.',
        onClose: () => {
          closed = true;
        },
      });

      modal.open();
      expect(mockDoc.body.children.length).toBe(1);

      const overlay = mockDoc.body.children[0] as MockElement;
      expect(overlay.getAttribute('role')).toBe('dialog');
      expect(overlay.getAttribute('aria-modal')).toBe('true');
      expect(overlay.getAttribute('aria-label')).toBe('Game Paused');

      modal.close();
      expect(closed).toBe(true);
    });
  });
});
