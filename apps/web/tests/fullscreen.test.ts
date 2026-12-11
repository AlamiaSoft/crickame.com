import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  isFullscreenHotkeyDisabledForPath,
  resolveSmartBackHref,
} from '../src/services/fullscreen';

const WEB_ROOT = path.resolve(__dirname, '..');

describe('GamePad Fullscreen & Smart Navigation Service', () => {
  describe('resolveSmartBackHref', () => {
    it('routes Kids games back to /kids', () => {
      expect(resolveSmartBackHref('/kids/number-steps')).toBe('/kids');
      expect(resolveSmartBackHref('/number-steps')).toBe('/kids');
      expect(resolveSmartBackHref('/number-steps.html')).toBe('/kids');
      expect(resolveSmartBackHref('/piano')).toBe('/kids');
      expect(resolveSmartBackHref('/kids/piano')).toBe('/kids');
      expect(resolveSmartBackHref('/bubbles')).toBe('/kids');
      expect(resolveSmartBackHref('/kids/bubbles')).toBe('/kids');
    });

    it('routes Arcade games back to /arcade', () => {
      expect(resolveSmartBackHref('/arcade/brickit')).toBe('/arcade');
      expect(resolveSmartBackHref('/brickit')).toBe('/arcade');
      expect(resolveSmartBackHref('/arcade/galaxy-invaders')).toBe('/arcade');
      expect(resolveSmartBackHref('/galaxy-invaders.html')).toBe('/arcade');
      expect(resolveSmartBackHref('/arcade/cosmic-dash')).toBe('/arcade');
      expect(resolveSmartBackHref('/cosmic-dash')).toBe('/arcade');
    });

    it('routes Card games back to /cards', () => {
      expect(resolveSmartBackHref('/cards/bhaabi')).toBe('/cards');
      expect(resolveSmartBackHref('/bhaabi')).toBe('/cards');
      expect(resolveSmartBackHref('/card-table.html')).toBe('/cards');
    });

    it('routes Puzzle games back to /puzzles', () => {
      expect(resolveSmartBackHref('/puzzles/gridlock')).toBe('/puzzles');
      expect(resolveSmartBackHref('/gridlock')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/daily-flip')).toBe('/puzzles');
      expect(resolveSmartBackHref('/target-six')).toBe('/puzzles');
      expect(resolveSmartBackHref('/word-ladder')).toBe('/puzzles');
      expect(resolveSmartBackHref('/codebreak.html')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/floodit')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/sweepit')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/minefield')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/merge-rush')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/circuit-run')).toBe('/puzzles');
      expect(resolveSmartBackHref('/puzzles/courtyard-craft')).toBe('/puzzles');
    });

    it('falls back to / for unknown or hub paths', () => {
      expect(resolveSmartBackHref('/')).toBe('/');
      expect(resolveSmartBackHref('/ranks')).toBe('/');
      expect(resolveSmartBackHref('/stats')).toBe('/');
    });
  });

  describe('isFullscreenHotkeyDisabledForPath', () => {
    it('disables F hotkey on letter-typing and piano keyboard games', () => {
      expect(isFullscreenHotkeyDisabledForPath('/puzzles/word-ladder')).toBe(true);
      expect(isFullscreenHotkeyDisabledForPath('/word-ladder.html')).toBe(true);
      expect(isFullscreenHotkeyDisabledForPath('/piano')).toBe(true);
      expect(isFullscreenHotkeyDisabledForPath('/kids/piano')).toBe(true);
    });

    it('enables F hotkey on standard puzzle and arcade arenas', () => {
      expect(isFullscreenHotkeyDisabledForPath('/puzzles/gridlock')).toBe(false);
      expect(isFullscreenHotkeyDisabledForPath('/puzzles/sweepit')).toBe(false);
      expect(isFullscreenHotkeyDisabledForPath('/arcade/brickit')).toBe(false);
      expect(isFullscreenHotkeyDisabledForPath('/arcade/galaxy-invaders')).toBe(false);
    });
  });

  describe('Platform-wide arena UX standardization invariants', () => {
    const ARENA_HEADER_GAMES = [
      'daily-flip.html',
      'target-six.html',
      'word-ladder.html',
      'codebreak.html',
      'number-steps.html',
    ];

    const CUSTOM_TOPBAR_GAMES: Array<{ file: string; fsId: string }> = [
      { file: 'gridlock.html', fsId: 'fullscreenBtn' },
      { file: 'floodit.html', fsId: 'fullscreenBtn' },
      { file: 'orbitlink.html', fsId: 'fullscreenBtn' },
      { file: 'sweepit.html', fsId: 'fullscreenBtn' },
      { file: 'prism-pulse.html', fsId: 'fullscreenBtn' },
      { file: 'ludo-arena.html', fsId: 'fullscreenBtn' },
      { file: 'orbit-snap.html', fsId: 'fullscreenBtn' },
      { file: 'brickit.html', fsId: 'btn-fullscreen' },
      { file: 'galaxy-invaders.html', fsId: 'btn-fullscreen' },
      { file: 'cosmic-dash.html', fsId: 'btn-fullscreen-toggle' },
      { file: 'merge-rush.html', fsId: 'btn-fullscreen' },
      { file: 'circuit-run.html', fsId: 'btn-fullscreen' },
      { file: 'courtyard-craft.html', fsId: 'fullscreenBtn' },
      { file: 'bhaabi.html', fsId: 'btn-fullscreen-toggle' },
    ];

    const KIDS_HEADER_GAMES = ['piano.html', 'bubbles.html'];

    it('uses arena header without bottom-nav clutter on all 5 arena-header puzzle pages', () => {
      for (const file of ARENA_HEADER_GAMES) {
        const html = fs.readFileSync(path.join(WEB_ROOT, file), 'utf8');
        expect(html, `${file} should mount arena header`).toContain('<gamepad-header variant="arena"');
        expect(html, `${file} should not mount gamepad-bottom-nav during active play`).not.toContain('<gamepad-bottom-nav');
      }
    });

    it('exposes a mobile-visible fullscreen toggle without bottom-nav clutter on all 14 custom-topbar game arenas', () => {
      for (const { file, fsId } of CUSTOM_TOPBAR_GAMES) {
        const html = fs.readFileSync(path.join(WEB_ROOT, file), 'utf8');
        expect(html, `${file} should define #${fsId}`).toContain(`id="${fsId}"`);
        expect(html, `${file} should not mount gamepad-bottom-nav during active play`).not.toContain('<gamepad-bottom-nav');
        const btnTagMatch = html.match(new RegExp(`<button[^>]*id="${fsId}"[^>]*>`));
        expect(btnTagMatch, `${file} should render button tag for #${fsId}`).toBeTruthy();
        expect(btnTagMatch![0], `${file} #${fsId} must stay visible on mobile (no hidden sm:)`).not.toContain('hidden sm:');
      }
    });

    it('mounts unified gamepad-kids-header with fullscreen toggle on Kids musical arenas', () => {
      for (const file of KIDS_HEADER_GAMES) {
        const html = fs.readFileSync(path.join(WEB_ROOT, file), 'utf8');
        expect(html, `${file} should mount gamepad-kids-header`).toContain('<gamepad-kids-header');
        expect(html, `${file} should enable show-fullscreen`).toContain('show-fullscreen="true"');
      }
    });
  });
});
