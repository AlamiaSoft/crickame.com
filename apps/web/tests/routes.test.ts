import { describe, it, expect } from 'vitest';
import { resolveHtmlFileForPath, isStaticAssetPath, ROUTE_MAP } from '../src/routes';

describe('GAMEPAD.win Platform Routing & Route Resolution', () => {
  it('resolves core and category clean routes to correct HTML files', () => {
    expect(resolveHtmlFileForPath('/')).toBe('index.html');
    expect(resolveHtmlFileForPath('/puzzles')).toBe('puzzles.html');
    expect(resolveHtmlFileForPath('/cards')).toBe('cards.html');
    expect(resolveHtmlFileForPath('/kids')).toBe('kids.html');
    expect(resolveHtmlFileForPath('/ranks')).toBe('ranks.html');
    expect(resolveHtmlFileForPath('/stats')).toBe('stats.html');
    expect(resolveHtmlFileForPath('/how-to-play')).toBe('how-to-play.html');
    expect(resolveHtmlFileForPath('/games')).toBe('games.html');
    expect(resolveHtmlFileForPath('/offline')).toBe('offline.html');
    expect(resolveHtmlFileForPath('/labs')).toBe('labs.html');
    expect(resolveHtmlFileForPath('/ui-sandbox')).toBe('labs.html');
  });

  it('resolves canonical game URLs', () => {
    expect(resolveHtmlFileForPath('/puzzles/merge-rush')).toBe('merge-rush.html');
    expect(resolveHtmlFileForPath('/puzzles/gridlock')).toBe('gridlock.html');
    expect(resolveHtmlFileForPath('/puzzles/target-six')).toBe('target-six.html');
    expect(resolveHtmlFileForPath('/puzzles/daily-flip')).toBe('daily-flip.html');
    expect(resolveHtmlFileForPath('/puzzles/word-ladder')).toBe('word-ladder.html');
    expect(resolveHtmlFileForPath('/puzzles/courtyard-craft')).toBe('courtyard-craft.html');
    expect(resolveHtmlFileForPath('/cards/bhaabi')).toBe('bhaabi.html');
    expect(resolveHtmlFileForPath('/kids/number-steps')).toBe('number-steps.html');
    expect(resolveHtmlFileForPath('/piano')).toBe('piano.html');
    expect(resolveHtmlFileForPath('/bubbles')).toBe('bubbles.html');
    expect(resolveHtmlFileForPath('/kids/piano')).toBe('piano.html');
    expect(resolveHtmlFileForPath('/kids/bubbles')).toBe('bubbles.html');
  });

  it('resolves short clean aliases', () => {
    expect(resolveHtmlFileForPath('/merge-rush')).toBe('merge-rush.html');
    expect(resolveHtmlFileForPath('/gridlock')).toBe('gridlock.html');
    expect(resolveHtmlFileForPath('/bhaabi')).toBe('bhaabi.html');
    expect(resolveHtmlFileForPath('/card-table')).toBe('bhaabi.html');
    expect(resolveHtmlFileForPath('/target-six')).toBe('target-six.html');
    expect(resolveHtmlFileForPath('/daily-flip')).toBe('daily-flip.html');
    expect(resolveHtmlFileForPath('/word-ladder')).toBe('word-ladder.html');
    expect(resolveHtmlFileForPath('/courtyard-craft')).toBe('courtyard-craft.html');
  });

  it('handles trailing slashes gracefully', () => {
    expect(resolveHtmlFileForPath('/puzzles/merge-rush/')).toBe('merge-rush.html');
    expect(resolveHtmlFileForPath('/cards/')).toBe('cards.html');
    expect(resolveHtmlFileForPath('/puzzles/')).toBe('puzzles.html');
  });

  it('gracefully resolves legacy .html paths without crashing', () => {
    expect(resolveHtmlFileForPath('/puzzles.html')).toBe('puzzles.html');
    expect(resolveHtmlFileForPath('/merge-rush.html')).toBe('merge-rush.html');
    expect(resolveHtmlFileForPath('/card-table.html')).toBe('bhaabi.html');
    expect(resolveHtmlFileForPath('/bhaabi.html')).toBe('bhaabi.html');
  });

  it('returns null for unknown routes to trigger 404', () => {
    expect(resolveHtmlFileForPath('/non-existent-page')).toBeNull();
    expect(resolveHtmlFileForPath('/puzzles/unknown-game')).toBeNull();
    expect(resolveHtmlFileForPath('/cards/secret-cheat')).toBeNull();
  });

  it('identifies static assets correctly to bypass route interception', () => {
    expect(isStaticAssetPath('/api/session')).toBe(true);
    expect(isStaticAssetPath('/@vite/client')).toBe(true);
    expect(isStaticAssetPath('/src/main.ts')).toBe(true);
    expect(isStaticAssetPath('/assets/gamepad-logo.webp')).toBe(true);
    expect(isStaticAssetPath('/favicon.ico')).toBe(true);
    expect(isStaticAssetPath('/manifest.json')).toBe(true);
    expect(isStaticAssetPath('/style.css')).toBe(true);
    expect(isStaticAssetPath('/puzzles')).toBe(false);
    expect(isStaticAssetPath('/puzzles/merge-rush')).toBe(false);
  });
});
