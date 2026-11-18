import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  GamepadBottomNav,
  CANONICAL_TABS,
  GamepadHeader,
  GamepadDrawer
} from '../src/components/shell';

// In Node/Vitest environment, customElements might be mocked or polyfilled
describe('GamePad Universal Platform Shell Components (P9-00)', () => {
  describe('CANONICAL_TABS specification', () => {
    it('defines the canonical 5-tab category navigation', () => {
      expect(CANONICAL_TABS).toHaveLength(5);
      const tabIds = CANONICAL_TABS.map(t => t.id);
      expect(tabIds).toEqual(['home', 'cards', 'puzzles', 'kids', 'ranks']);
    });

    it('points to correct revamped URLs for each category', () => {
      const homeTab = CANONICAL_TABS.find(t => t.id === 'home');
      const cardsTab = CANONICAL_TABS.find(t => t.id === 'cards');
      const puzzlesTab = CANONICAL_TABS.find(t => t.id === 'puzzles');
      const kidsTab = CANONICAL_TABS.find(t => t.id === 'kids');
      const ranksTab = CANONICAL_TABS.find(t => t.id === 'ranks');

      expect(homeTab?.href).toBe('/');
      expect(cardsTab?.href).toBe('/card-table.html');
      expect(puzzlesTab?.href).toContain('play.html?game=merge-rush');
      expect(kidsTab?.href).toBe('/kids.html');
      expect(ranksTab?.href).toBe('/ranks.html');
    });
  });

  describe('GamepadBottomNav component logic', () => {
    it('instantiates and provides observedAttributes for active', () => {
      expect(GamepadBottomNav.observedAttributes).toContain('active');
    });
  });

  describe('GamepadHeader component logic', () => {
    it('provides observedAttributes for variant and title', () => {
      expect(GamepadHeader.observedAttributes).toContain('variant');
      expect(GamepadHeader.observedAttributes).toContain('title');
    });
  });

  describe('GamepadDrawer component logic', () => {
    it('defines open and close methods', () => {
      const drawer = new GamepadDrawer();
      expect(typeof drawer.open).toBe('function');
      expect(typeof drawer.close).toBe('function');
    });
  });
});
