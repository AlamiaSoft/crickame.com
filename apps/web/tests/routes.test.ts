import { describe, it, expect } from 'vitest';
import { resolveHtmlFileForPath, isStaticAssetPath, ROUTE_MAP } from '../src/routes';
import { isLabsPath, checkLabsAccess } from '../src/worker';

describe('GAMEPAD.win Platform Routing & Route Resolution', () => {
  it('resolves core and category clean routes to correct HTML files', () => {
    expect(resolveHtmlFileForPath('/')).toBe('index.html');
    expect(resolveHtmlFileForPath('/feed')).toBe('index.html');
    expect(resolveHtmlFileForPath('/hub')).toBe('hub.html');
    expect(resolveHtmlFileForPath('/puzzles')).toBe('puzzles.html');
    expect(resolveHtmlFileForPath('/cards')).toBe('cards.html');
    expect(resolveHtmlFileForPath('/kids')).toBe('kids.html');
    expect(resolveHtmlFileForPath('/ranks')).toBe('ranks.html');
    expect(resolveHtmlFileForPath('/stats')).toBe('stats.html');
    expect(resolveHtmlFileForPath('/how-to-play')).toBe('how-to-play.html');
    expect(resolveHtmlFileForPath('/games')).toBe('categories.html');
    expect(resolveHtmlFileForPath('/categories')).toBe('categories.html');
    expect(resolveHtmlFileForPath('/board')).toBe('board.html');
    expect(resolveHtmlFileForPath('/studio')).toBe('arcade-play.html');
    expect(resolveHtmlFileForPath('/offline')).toBe('offline.html');
    expect(resolveHtmlFileForPath('/labs')).toBe('labs.html');
    expect(resolveHtmlFileForPath('/labs/luminous-gridlock')).toBe('luminous-lab.html');
    expect(resolveHtmlFileForPath('/ui-sandbox')).toBe('labs.html');
  });

  it('resolves canonical game URLs', () => {
    expect(resolveHtmlFileForPath('/puzzles/merge-rush')).toBe('merge-rush.html');
    expect(resolveHtmlFileForPath('/puzzles/gridlock')).toBe('gridlock.html');
    expect(resolveHtmlFileForPath('/puzzles/target-six')).toBe('target-six.html');
    expect(resolveHtmlFileForPath('/puzzles/daily-flip')).toBe('daily-flip.html');
    expect(resolveHtmlFileForPath('/puzzles/word-ladder')).toBe('word-ladder.html');
    expect(resolveHtmlFileForPath('/puzzles/courtyard-craft')).toBe('courtyard-craft.html');
    expect(resolveHtmlFileForPath('/arcade/brickit')).toBe('brickit.html');
    expect(resolveHtmlFileForPath('/arcade/galaxy-invaders')).toBe('galaxy-invaders.html');
    expect(resolveHtmlFileForPath('/arcade/thumb-duel')).toBe('thumb-duel.html');
    expect(resolveHtmlFileForPath('/puzzles/floodit')).toBe('floodit.html');
    expect(resolveHtmlFileForPath('/puzzles/orbitlink')).toBe('orbitlink.html');
    expect(resolveHtmlFileForPath('/puzzles/critterlink')).toBe('critterlink.html');
    expect(resolveHtmlFileForPath('/arcade/woodland-trail')).toBe('woodland-trail.html');
    expect(resolveHtmlFileForPath('/arcade/melashot')).toBe('melashot.html');
    expect(resolveHtmlFileForPath('/arcade/splash-buster')).toBe('splash-buster.html');
    expect(resolveHtmlFileForPath('/arcade/skyburst')).toBe('skyburst.html');
    expect(resolveHtmlFileForPath('/arcade/orbital-defense')).toBe('orbital-defense.html');
    expect(resolveHtmlFileForPath('/arcade/ricochet-sniper')).toBe('ricochet-sniper.html');
    expect(resolveHtmlFileForPath('/arcade/tower-toppler')).toBe('tower-toppler.html');
    expect(resolveHtmlFileForPath('/arcade/orbit-blaster')).toBe('orbit-blaster.html');
    expect(resolveHtmlFileForPath('/arcade/magnet-slingshot')).toBe('magnet-slingshot.html');
    expect(resolveHtmlFileForPath('/arcade/dual-thumb-crossfire')).toBe('dual-thumb-crossfire.html');
    expect(resolveHtmlFileForPath('/arcade/whistle-arrow')).toBe('whistle-arrow.html');
    expect(resolveHtmlFileForPath('/arcade/prism-splitter')).toBe('prism-splitter.html');
    expect(resolveHtmlFileForPath('/arcade/portal-bankshot')).toBe('portal-bankshot.html');
    expect(resolveHtmlFileForPath('/arcade/boomerang-shot')).toBe('boomerang-shot.html');
    expect(resolveHtmlFileForPath('/arcade/blade-boomerang')).toBe('blade-boomerang.html');
    expect(resolveHtmlFileForPath('/arcade/pinball-escalator')).toBe('pinball-escalator.html');
    expect(resolveHtmlFileForPath('/arcade/sonar-sniper')).toBe('sonar-sniper.html');
    expect(resolveHtmlFileForPath('/arcade/milo-boomerang-run')).toBe('milo-boomerang-run.html');
    expect(resolveHtmlFileForPath('/puzzles/prism-pulse')).toBe('prism-pulse.html');
    expect(resolveHtmlFileForPath('/board/ludo-arena')).toBe('ludo-arena.html');
    expect(resolveHtmlFileForPath('/arcade/orbit-snap')).toBe('orbit-snap.html');
    expect(resolveHtmlFileForPath('/arcade/hellfire-rider')).toBe('hellfire-rider.html');
    expect(resolveHtmlFileForPath('/arcade/prism-break')).toBe('prism-break.html');
    expect(resolveHtmlFileForPath('/arcade/stack-snap')).toBe('stack-snap.html');
    expect(resolveHtmlFileForPath('/arcade/ramp-runner')).toBe('ramp-runner.html');
    expect(resolveHtmlFileForPath('/arcade/ricochet-heist')).toBe('ricochet-heist.html');
    expect(resolveHtmlFileForPath('/arcade/solo-pocket')).toBe('solo-pocket.html');
    expect(resolveHtmlFileForPath('/arcade/ring-out')).toBe('ring-out.html');
    expect(resolveHtmlFileForPath('/arcade/pac-quest')).toBe('pac-quest.html');
    expect(resolveHtmlFileForPath('/arcade/aqua-arcade')).toBe('aqua-arcade.html');
    expect(resolveHtmlFileForPath('/arcade/eight-ball-legend')).toBe('eight-ball-legend.html');
    expect(resolveHtmlFileForPath('/arcade/rhythm-wrecking-ball')).toBe('rhythm-wrecking-ball.html');
    expect(resolveHtmlFileForPath('/arcade/element-sling')).toBe('element-sling.html');
    expect(resolveHtmlFileForPath('/arcade/ricochet-vault')).toBe('ricochet-vault.html');
    expect(resolveHtmlFileForPath('/arcade/orbit-cannon')).toBe('orbit-cannon.html');
    expect(resolveHtmlFileForPath('/arcade/cat-jump')).toBe('arcade-play.html');
    expect(resolveHtmlFileForPath('/arcade/play/cat-jump')).toBe('arcade-play.html');
    expect(resolveHtmlFileForPath('/arcade/play/custom-tower-run')).toBe('arcade-play.html');
    expect(resolveHtmlFileForPath('/puzzles/domino-spark')).toBe('domino-spark.html');
    expect(resolveHtmlFileForPath('/puzzles/sweepit')).toBe('sweepit.html');
    expect(resolveHtmlFileForPath('/puzzles/minefield')).toBe('sweepit.html');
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
    expect(resolveHtmlFileForPath('/brickit')).toBe('brickit.html');
    expect(resolveHtmlFileForPath('/galaxy-invaders')).toBe('galaxy-invaders.html');
    expect(resolveHtmlFileForPath('/thumb-duel')).toBe('thumb-duel.html');
    expect(resolveHtmlFileForPath('/floodit')).toBe('floodit.html');
    expect(resolveHtmlFileForPath('/orbitlink')).toBe('orbitlink.html');
    expect(resolveHtmlFileForPath('/critterlink')).toBe('critterlink.html');
    expect(resolveHtmlFileForPath('/woodland-trail')).toBe('woodland-trail.html');
    expect(resolveHtmlFileForPath('/melashot')).toBe('melashot.html');
    expect(resolveHtmlFileForPath('/splash-buster')).toBe('splash-buster.html');
    expect(resolveHtmlFileForPath('/skyburst')).toBe('skyburst.html');
    expect(resolveHtmlFileForPath('/orbital-defense')).toBe('orbital-defense.html');
    expect(resolveHtmlFileForPath('/ricochet-sniper')).toBe('ricochet-sniper.html');
    expect(resolveHtmlFileForPath('/tower-toppler')).toBe('tower-toppler.html');
    expect(resolveHtmlFileForPath('/orbit-blaster')).toBe('orbit-blaster.html');
    expect(resolveHtmlFileForPath('/magnet-slingshot')).toBe('magnet-slingshot.html');
    expect(resolveHtmlFileForPath('/dual-thumb-crossfire')).toBe('dual-thumb-crossfire.html');
    expect(resolveHtmlFileForPath('/crossfire')).toBe('dual-thumb-crossfire.html');
    expect(resolveHtmlFileForPath('/whistle-arrow')).toBe('whistle-arrow.html');
    expect(resolveHtmlFileForPath('/prism-splitter')).toBe('prism-splitter.html');
    expect(resolveHtmlFileForPath('/portal-bankshot')).toBe('portal-bankshot.html');
    expect(resolveHtmlFileForPath('/boomerang-shot')).toBe('boomerang-shot.html');
    expect(resolveHtmlFileForPath('/blade-boomerang')).toBe('blade-boomerang.html');
    expect(resolveHtmlFileForPath('/pinball-escalator')).toBe('pinball-escalator.html');
    expect(resolveHtmlFileForPath('/sonar-sniper')).toBe('sonar-sniper.html');
    expect(resolveHtmlFileForPath('/milo-boomerang-run')).toBe('milo-boomerang-run.html');
    expect(resolveHtmlFileForPath('/prism-pulse')).toBe('prism-pulse.html');
    expect(resolveHtmlFileForPath('/ludo-arena')).toBe('ludo-arena.html');
    expect(resolveHtmlFileForPath('/orbit-snap')).toBe('orbit-snap.html');
    expect(resolveHtmlFileForPath('/hellfire-rider')).toBe('hellfire-rider.html');
    expect(resolveHtmlFileForPath('/prism-break')).toBe('prism-break.html');
    expect(resolveHtmlFileForPath('/stack-snap')).toBe('stack-snap.html');
    expect(resolveHtmlFileForPath('/ramp-runner')).toBe('ramp-runner.html');
    expect(resolveHtmlFileForPath('/ricochet-heist')).toBe('ricochet-heist.html');
    expect(resolveHtmlFileForPath('/solo-pocket')).toBe('solo-pocket.html');
    expect(resolveHtmlFileForPath('/ring-out')).toBe('ring-out.html');
    expect(resolveHtmlFileForPath('/pac-quest')).toBe('pac-quest.html');
    expect(resolveHtmlFileForPath('/aqua-arcade')).toBe('aqua-arcade.html');
    expect(resolveHtmlFileForPath('/eight-ball-legend')).toBe('eight-ball-legend.html');
    expect(resolveHtmlFileForPath('/8-ball-legend')).toBe('eight-ball-legend.html');
    expect(resolveHtmlFileForPath('/rhythm-wrecking-ball')).toBe('rhythm-wrecking-ball.html');
    expect(resolveHtmlFileForPath('/element-sling')).toBe('element-sling.html');
    expect(resolveHtmlFileForPath('/ricochet-vault')).toBe('ricochet-vault.html');
    expect(resolveHtmlFileForPath('/orbit-cannon')).toBe('orbit-cannon.html');
    expect(resolveHtmlFileForPath('/cat-jump')).toBe('arcade-play.html');
    expect(resolveHtmlFileForPath('/domino-spark')).toBe('domino-spark.html');
    expect(resolveHtmlFileForPath('/sweepit')).toBe('sweepit.html');
    expect(resolveHtmlFileForPath('/minefield')).toBe('sweepit.html');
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
    expect(isStaticAssetPath('/kit/juicekit.min.js')).toBe(true);
    expect(isStaticAssetPath('/games/frost-bros/')).toBe(true);
    expect(isStaticAssetPath('/games/frost-bros/index.html')).toBe(true);
    expect(isStaticAssetPath('/games')).toBe(false);
    expect(isStaticAssetPath('/puzzles')).toBe(false);
    expect(isStaticAssetPath('/puzzles/merge-rush')).toBe(false);
  });

  it('locks /labs and /ui-sandbox to localhost or authenticated admin only', () => {
    expect(isLabsPath('/labs')).toBe(true);
    expect(isLabsPath('/labs.html')).toBe(true);
    expect(isLabsPath('/ui-sandbox')).toBe(true);
    expect(isLabsPath('/puzzles')).toBe(false);

    // Local development always allowed
    expect(checkLabsAccess(new Request('http://localhost:4173/labs')).allowed).toBe(true);
    expect(checkLabsAccess(new Request('http://127.0.0.1:4173/labs')).allowed).toBe(true);

    // Public production denied without admin credentials
    const env = { ADMIN_KEY: 'test-admin-secret' };
    expect(checkLabsAccess(new Request('https://play.gamepad.win/labs'), env).allowed).toBe(false);
    expect(checkLabsAccess(new Request('https://play.gamepad.win/labs?admin_key=wrong'), env).allowed).toBe(false);

    // Admin header, Bearer token, cookie, and launcher query param allowed
    expect(
      checkLabsAccess(
        new Request('https://play.gamepad.win/labs', { headers: { 'X-Admin-Key': 'test-admin-secret' } }),
        env
      ).allowed
    ).toBe(true);
    expect(
      checkLabsAccess(
        new Request('https://play.gamepad.win/labs', { headers: { Authorization: 'Bearer test-admin-secret' } }),
        env
      ).allowed
    ).toBe(true);
    expect(
      checkLabsAccess(
        new Request('https://play.gamepad.win/labs', { headers: { Cookie: 'gp_labs_admin=test-admin-secret' } }),
        env
      ).allowed
    ).toBe(true);

    const viaQuery = checkLabsAccess(
      new Request('https://play.gamepad.win/labs?admin_key=test-admin-secret'),
      env
    );
    expect(viaQuery.allowed).toBe(true);
    expect(viaQuery.viaQuery).toBe(true);
    expect(viaQuery.cleanUrl).toBe('https://play.gamepad.win/labs');
  });
});
