import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  GamepadBottomNav,
  CANONICAL_TABS,
  GamepadHeader,
  GamepadDrawer,
  GamepadFocusShell
} from '../src/components/shell';

// In Node/Vitest environment, customElements might be mocked or polyfilled
describe('GamePad Universal Platform Shell Components (P9-00)', () => {
  describe('CANONICAL_TABS specification', () => {
    it('defines the canonical 6-tab category navigation', () => {
      expect(CANONICAL_TABS).toHaveLength(6);
      const tabIds = CANONICAL_TABS.map(t => t.id);
      expect(tabIds).toEqual(['home', 'cards', 'puzzles', 'arcade', 'kids', 'ranks']);
    });

    it('points to correct revamped URLs for each category', () => {
      const homeTab = CANONICAL_TABS.find(t => t.id === 'home');
      const cardsTab = CANONICAL_TABS.find(t => t.id === 'cards');
      const puzzlesTab = CANONICAL_TABS.find(t => t.id === 'puzzles');
      const arcadeTab = CANONICAL_TABS.find(t => t.id === 'arcade');
      const kidsTab = CANONICAL_TABS.find(t => t.id === 'kids');
      const ranksTab = CANONICAL_TABS.find(t => t.id === 'ranks');

      expect(homeTab?.href).toBe('/');
      expect(cardsTab?.href).toBe('/cards');
      expect(puzzlesTab?.href).toBe('/puzzles');
      expect(arcadeTab?.href).toBe('/arcade');
      expect(kidsTab?.href).toBe('/kids');
      expect(ranksTab?.href).toBe('/ranks');
    });
  });

  describe('GamepadBottomNav component logic', () => {
    it('instantiates and provides observedAttributes for active', () => {
      expect(GamepadBottomNav.observedAttributes).toContain('active');
    });
  });

  describe('GamepadHeader component logic', () => {
    it('provides observedAttributes for variant, title, back-href, and show-pause', () => {
      expect(GamepadHeader.observedAttributes).toContain('variant');
      expect(GamepadHeader.observedAttributes).toContain('title');
      expect(GamepadHeader.observedAttributes).toContain('back-href');
      expect(GamepadHeader.observedAttributes).toContain('show-pause');
    });

    it('is mounted cleanly on ranks.html, codebreak.html, and minefield.html', () => {
      const webRoot = path.resolve(__dirname, '..');
      expect(fs.readFileSync(path.join(webRoot, 'ranks.html'), 'utf8')).toContain('<gamepad-header variant="hub">');
      expect(fs.readFileSync(path.join(webRoot, 'codebreak.html'), 'utf8')).toContain('<gamepad-header variant="arena" title="CodeBreak">');
      expect(fs.readFileSync(path.join(webRoot, 'minefield.html'), 'utf8')).toContain('<gamepad-header variant="arena" title="Minefield">');
    });
  });

  describe('GamepadDrawer component logic', () => {
    it('defines open and close methods', () => {
      const drawer = new GamepadDrawer();
      expect(typeof drawer.open).toBe('function');
      expect(typeof drawer.close).toBe('function');
    });
  });

  describe('GamepadFocusShell component logic (Focus Mode)', () => {
    it('provides observedAttributes for title, category, game-id, auto-hide, paused', () => {
      expect(GamepadFocusShell.observedAttributes).toContain('title');
      expect(GamepadFocusShell.observedAttributes).toContain('category');
      expect(GamepadFocusShell.observedAttributes).toContain('game-id');
      expect(GamepadFocusShell.observedAttributes).toContain('auto-hide');
      expect(GamepadFocusShell.observedAttributes).toContain('paused');
    });

    it('initializes in playing state and transitions to paused and completed', () => {
      const shell = new GamepadFocusShell();
      expect(shell.getState()).toBe('playing');

      shell.pause();
      expect(shell.getState()).toBe('paused');

      shell.resume();
      expect(shell.getState()).toBe('playing');

      shell.showCompletion({ score: 1000, moves: 24, isWin: true });
      expect(shell.getState()).toBe('completed');
    });

    it('exposes restart, exitToHub, and updateMetrics APIs', () => {
      const shell = new GamepadFocusShell();
      expect(typeof shell.restart).toBe('function');
      expect(typeof shell.exitToHub).toBe('function');
      expect(typeof shell.updateMetrics).toBe('function');
    });
  });
});
