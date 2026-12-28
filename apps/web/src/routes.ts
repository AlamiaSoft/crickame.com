/**
 * GAMEPAD.win Platform Routing Table & Canonical URL Map
 * 
 * Single source of truth for:
 * 1. Clean, extension-less canonical URLs (SEO & PWA compliance)
 * 2. Short convenient aliases (e.g. /merge-rush, /bhaabi)
 * 3. Physical HTML entry file mapping
 */

export interface RouteEntry {
  path: string;
  file: string;
  category?: 'core' | 'category-hub' | 'puzzle' | 'card' | 'board' | 'kid' | 'arcade';
  isCanonical?: boolean;
}

export const PLATFORM_ROUTES: RouteEntry[] = [
  // --- Core & Hub Routes ---
  { path: '/', file: 'index.html', category: 'core', isCanonical: true },
  { path: '/feed', file: 'index.html', category: 'core', isCanonical: false },
  { path: '/hub', file: 'hub.html', category: 'core', isCanonical: true },
  { path: '/play', file: 'play.html', category: 'core', isCanonical: true },
  { path: '/results', file: 'results.html', category: 'core', isCanonical: true },
  { path: '/ranks', file: 'ranks.html', category: 'core', isCanonical: true },
  { path: '/duels', file: 'duels.html', category: 'core', isCanonical: true },
  { path: '/stats', file: 'stats.html', category: 'core', isCanonical: true },
  { path: '/how-to-play', file: 'how-to-play.html', category: 'core', isCanonical: true },
  { path: '/games', file: 'categories.html', category: 'core', isCanonical: false },
  { path: '/categories', file: 'categories.html', category: 'category-hub', isCanonical: true },
  { path: '/offline', file: 'offline.html', category: 'core', isCanonical: true },
  { path: '/landing', file: 'landing.html', category: 'core', isCanonical: true },
  { path: '/advertise', file: 'advertise.html', category: 'core', isCanonical: true },
  { path: '/privacy', file: 'privacy.html', category: 'core', isCanonical: true },
  { path: '/terms', file: 'terms.html', category: 'core', isCanonical: true },
  { path: '/trivia', file: 'trivia.html', category: 'core', isCanonical: true },
  { path: '/learn', file: 'learn.html', category: 'core', isCanonical: true },
  { path: '/labs', file: 'labs.html', category: 'core', isCanonical: true },
  { path: '/labs/luminous-gridlock', file: 'luminous-lab.html', category: 'core', isCanonical: false },
  { path: '/ui-sandbox', file: 'labs.html', category: 'core', isCanonical: false },

  // --- Category Hubs ---
  { path: '/puzzles', file: 'puzzles.html', category: 'category-hub', isCanonical: true },
  { path: '/cards', file: 'cards.html', category: 'category-hub', isCanonical: true },
  { path: '/arcade', file: 'arcade.html', category: 'category-hub', isCanonical: true },
  { path: '/board', file: 'board.html', category: 'category-hub', isCanonical: true },
  { path: '/kids', file: 'kids.html', category: 'category-hub', isCanonical: true },
  { path: '/studio', file: 'arcade-play.html', category: 'core', isCanonical: true },
  { path: '/workshop', file: 'arcade-play.html', category: 'core', isCanonical: false },
  { path: '/creator', file: 'arcade-play.html', category: 'core', isCanonical: false },

  // --- Canonical Game Arenas ---
  { path: '/puzzles/circuit-run', file: 'circuit-run.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/merge-rush', file: 'merge-rush.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/gridlock', file: 'gridlock.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/target-six', file: 'target-six.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/daily-flip', file: 'daily-flip.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/word-ladder', file: 'word-ladder.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/minefield', file: 'sweepit.html', category: 'puzzle', isCanonical: false },
  { path: '/puzzles/sweepit', file: 'sweepit.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/floodit', file: 'floodit.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/orbitlink', file: 'orbitlink.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/critterlink', file: 'critterlink.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/prism-pulse', file: 'prism-pulse.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/domino-spark', file: 'domino-spark.html', category: 'puzzle', isCanonical: true },
  { path: '/domino-spark', file: 'domino-spark.html', category: 'puzzle', isCanonical: false },
  { path: '/puzzles/codebreak', file: 'codebreak.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/courtyard-craft', file: 'courtyard-craft.html', category: 'puzzle', isCanonical: true },
  { path: '/puzzles/number-steps', file: 'number-steps.html', category: 'puzzle', isCanonical: true },
  { path: '/cards/bhaabi', file: 'bhaabi.html', category: 'card', isCanonical: false },
  { path: '/kids/number-steps', file: 'number-steps.html', category: 'puzzle', isCanonical: false },
  { path: '/cosmic-dash', file: 'cosmic-dash.html', category: 'arcade', isCanonical: true },
  { path: '/arcade/cosmic-dash', file: 'cosmic-dash.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/brickit', file: 'brickit.html', category: 'arcade', isCanonical: true },
  { path: '/brickit', file: 'brickit.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/galaxy-invaders', file: 'galaxy-invaders.html', category: 'arcade', isCanonical: true },
  { path: '/galaxy-invaders', file: 'galaxy-invaders.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/thumb-duel', file: 'thumb-duel.html', category: 'arcade', isCanonical: true },
  { path: '/thumb-duel', file: 'thumb-duel.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/play', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/arcade/slice-balance', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/slice-balance', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/snack-drop', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/snack-drop', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/orbit-snap', file: 'orbit-snap.html', category: 'arcade', isCanonical: true },
  { path: '/orbit-snap', file: 'orbit-snap.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/tiny-horde', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/tiny-horde', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/stack-crush', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/stack-crush', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/flip-stick', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/flip-stick', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/pocket-golf', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/pocket-golf', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ricochet-shot', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/ricochet-shot', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/hellfire-rider', file: 'hellfire-rider.html', category: 'arcade', isCanonical: true },
  { path: '/hellfire-rider', file: 'hellfire-rider.html', category: 'arcade', isCanonical: false },
  { path: '/hellfire', file: 'hellfire-rider.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/prism-break', file: 'prism-break.html', category: 'arcade', isCanonical: true },
  { path: '/prism-break', file: 'prism-break.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/woodland-trail', file: 'woodland-trail.html', category: 'arcade', isCanonical: true },
  { path: '/woodland-trail', file: 'woodland-trail.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/melashot', file: 'melashot.html', category: 'arcade', isCanonical: true },
  { path: '/melashot', file: 'melashot.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/splash-buster', file: 'splash-buster.html', category: 'arcade', isCanonical: true },
  { path: '/splash-buster', file: 'splash-buster.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/skyburst', file: 'skyburst.html', category: 'arcade', isCanonical: true },
  { path: '/skyburst', file: 'skyburst.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/orbital-defense', file: 'orbital-defense.html', category: 'arcade', isCanonical: true },
  { path: '/orbital-defense', file: 'orbital-defense.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ricochet-sniper', file: 'ricochet-sniper.html', category: 'arcade', isCanonical: true },
  { path: '/ricochet-sniper', file: 'ricochet-sniper.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/tower-toppler', file: 'tower-toppler.html', category: 'arcade', isCanonical: true },
  { path: '/tower-toppler', file: 'tower-toppler.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/orbit-blaster', file: 'orbit-blaster.html', category: 'arcade', isCanonical: true },
  { path: '/orbit-blaster', file: 'orbit-blaster.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/magnet-slingshot', file: 'magnet-slingshot.html', category: 'arcade', isCanonical: true },
  { path: '/magnet-slingshot', file: 'magnet-slingshot.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/dual-thumb-crossfire', file: 'dual-thumb-crossfire.html', category: 'arcade', isCanonical: true },
  { path: '/dual-thumb-crossfire', file: 'dual-thumb-crossfire.html', category: 'arcade', isCanonical: false },
  { path: '/crossfire', file: 'dual-thumb-crossfire.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/whistle-arrow', file: 'whistle-arrow.html', category: 'arcade', isCanonical: true },
  { path: '/whistle-arrow', file: 'whistle-arrow.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/prism-splitter', file: 'prism-splitter.html', category: 'arcade', isCanonical: true },
  { path: '/prism-splitter', file: 'prism-splitter.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/portal-bankshot', file: 'portal-bankshot.html', category: 'arcade', isCanonical: true },
  { path: '/portal-bankshot', file: 'portal-bankshot.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/boomerang-shot', file: 'boomerang-shot.html', category: 'arcade', isCanonical: true },
  { path: '/boomerang-shot', file: 'boomerang-shot.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/blade-boomerang', file: 'blade-boomerang.html', category: 'arcade', isCanonical: true },
  { path: '/blade-boomerang', file: 'blade-boomerang.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/pinball-escalator', file: 'pinball-escalator.html', category: 'arcade', isCanonical: true },
  { path: '/pinball-escalator', file: 'pinball-escalator.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/sonar-sniper', file: 'sonar-sniper.html', category: 'arcade', isCanonical: true },
  { path: '/sonar-sniper', file: 'sonar-sniper.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/milo-boomerang-run', file: 'milo-boomerang-run.html', category: 'arcade', isCanonical: true },
  { path: '/milo-boomerang-run', file: 'milo-boomerang-run.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/stack-snap', file: 'stack-snap.html', category: 'arcade', isCanonical: true },
  { path: '/stack-snap', file: 'stack-snap.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ramp-runner', file: 'ramp-runner.html', category: 'arcade', isCanonical: true },
  { path: '/ramp-runner', file: 'ramp-runner.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ricochet-heist', file: 'ricochet-heist.html', category: 'arcade', isCanonical: true },
  { path: '/ricochet-heist', file: 'ricochet-heist.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/solo-pocket', file: 'solo-pocket.html', category: 'arcade', isCanonical: true },
  { path: '/solo-pocket', file: 'solo-pocket.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ring-out', file: 'ring-out.html', category: 'arcade', isCanonical: true },
  { path: '/ring-out', file: 'ring-out.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/pac-quest', file: 'pac-quest.html', category: 'arcade', isCanonical: true },
  { path: '/pac-quest', file: 'pac-quest.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/aqua-arcade', file: 'aqua-arcade.html', category: 'arcade', isCanonical: true },
  { path: '/aqua-arcade', file: 'aqua-arcade.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/eight-ball-legend', file: 'eight-ball-legend.html', category: 'arcade', isCanonical: true },
  { path: '/eight-ball-legend', file: 'eight-ball-legend.html', category: 'arcade', isCanonical: false },
  { path: '/8-ball-legend', file: 'eight-ball-legend.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/rhythm-wrecking-ball', file: 'rhythm-wrecking-ball.html', category: 'arcade', isCanonical: true },
  { path: '/rhythm-wrecking-ball', file: 'rhythm-wrecking-ball.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/element-sling', file: 'element-sling.html', category: 'arcade', isCanonical: true },
  { path: '/element-sling', file: 'element-sling.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/ricochet-vault', file: 'ricochet-vault.html', category: 'arcade', isCanonical: true },
  { path: '/ricochet-vault', file: 'ricochet-vault.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/orbit-cannon', file: 'orbit-cannon.html', category: 'arcade', isCanonical: true },
  { path: '/orbit-cannon', file: 'orbit-cannon.html', category: 'arcade', isCanonical: false },
  { path: '/arcade/cat-jump', file: 'arcade-play.html', category: 'arcade', isCanonical: true },
  { path: '/cat-jump', file: 'arcade-play.html', category: 'arcade', isCanonical: false },
  { path: '/board/carrom-strike', file: 'arcade-play.html', category: 'board', isCanonical: true },
  { path: '/arcade/carrom-strike', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/carrom-strike', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/board/turbo-ludo', file: 'arcade-play.html', category: 'board', isCanonical: true },
  { path: '/arcade/turbo-ludo', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/turbo-ludo', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/board/classic-ludo', file: 'arcade-play.html', category: 'board', isCanonical: true },
  { path: '/arcade/classic-ludo', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/classic-ludo', file: 'arcade-play.html', category: 'board', isCanonical: false },
  { path: '/board/ludo-arena', file: 'ludo-arena.html', category: 'board', isCanonical: true },
  { path: '/arcade/ludo-arena', file: 'ludo-arena.html', category: 'board', isCanonical: false },
  { path: '/ludo-arena', file: 'ludo-arena.html', category: 'board', isCanonical: false },
  { path: '/piano', file: 'piano.html', category: 'kid', isCanonical: true },
  { path: '/bubbles', file: 'bubbles.html', category: 'kid', isCanonical: true },
  { path: '/kids/piano', file: 'piano.html', category: 'kid', isCanonical: false },
  { path: '/kids/bubbles', file: 'bubbles.html', category: 'kid', isCanonical: false },
  { path: '/piano.html', file: 'piano.html', isCanonical: false },
  { path: '/bubbles.html', file: 'bubbles.html', isCanonical: false },

  // --- Short Clean Aliases ---
  { path: '/circuit-run', file: 'circuit-run.html', isCanonical: false },
  { path: '/merge-rush', file: 'merge-rush.html', isCanonical: false },
  { path: '/gridlock', file: 'gridlock.html', isCanonical: false },
  { path: '/bhaabi', file: 'bhaabi.html', isCanonical: false },
  { path: '/card-table', file: 'bhaabi.html', isCanonical: false },
  { path: '/target-six', file: 'target-six.html', isCanonical: false },
  { path: '/daily-flip', file: 'daily-flip.html', isCanonical: false },
  { path: '/word-ladder', file: 'word-ladder.html', isCanonical: false },
  { path: '/minefield', file: 'sweepit.html', isCanonical: false },
  { path: '/sweepit', file: 'sweepit.html', isCanonical: false },
  { path: '/floodit', file: 'floodit.html', isCanonical: false },
  { path: '/orbitlink', file: 'orbitlink.html', category: 'puzzle', isCanonical: false },
  { path: '/critterlink', file: 'critterlink.html', category: 'puzzle', isCanonical: false },
  { path: '/prism-pulse', file: 'prism-pulse.html', isCanonical: false },
  { path: '/codebreak', file: 'codebreak.html', isCanonical: false },
  { path: '/courtyard-craft', file: 'courtyard-craft.html', isCanonical: false },
  { path: '/number-steps', file: 'number-steps.html', isCanonical: false },
  { path: '/arcade.html', file: 'arcade.html', isCanonical: false },
  { path: '/cosmic-dash.html', file: 'cosmic-dash.html', isCanonical: false },
];

/**
 * Key-value mapping of paths to HTML files for instant O(1) lookup
 */
export const ROUTE_MAP: Record<string, string> = Object.fromEntries(
  PLATFORM_ROUTES.map((r) => [r.path, r.file])
);

/**
 * Canonical game slug to clean URL mapper
 */
export const GAME_SLUG_TO_CANONICAL_URL: Record<string, string> = {
  'circuit-run': '/puzzles/circuit-run',
  'merge-rush': '/puzzles/merge-rush',
  'gridlock': '/puzzles/gridlock',
  'target-six': '/puzzles/target-six',
  'daily-flip': '/puzzles/daily-flip',
  'word-ladder': '/puzzles/word-ladder',
  'word-ladder-duel': '/puzzles/word-ladder',
  'minefield': '/puzzles/sweepit',
  'sweepit': '/puzzles/sweepit',
  'floodit': '/puzzles/floodit',
  'orbitlink': '/puzzles/orbitlink',
  'critterlink': '/puzzles/critterlink',
  'woodland-trail': '/arcade/woodland-trail',
  'melashot': '/arcade/melashot',
  'splash-buster': '/arcade/splash-buster',
  'skyburst': '/arcade/skyburst',
  'orbital-defense': '/arcade/orbital-defense',
  'prism-pulse': '/puzzles/prism-pulse',
  'brickit': '/arcade/brickit',
  'codebreak': '/puzzles/codebreak',
  'courtyard-craft': '/puzzles/courtyard-craft',
  'bhaabi': 'https://cards.gamepad.win',
  'bhabi-thulla': 'https://cards.gamepad.win',
  'number-steps': '/puzzles/number-steps',
  'cosmic-dash': '/cosmic-dash',
  'slice-balance': '/arcade/slice-balance',
  'snack-drop': '/arcade/snack-drop',
  'orbit-snap': '/arcade/orbit-snap',
  'tiny-horde': '/arcade/tiny-horde',
  'stack-crush': '/arcade/stack-crush',
  'flip-stick': '/arcade/flip-stick',
  'pocket-golf': '/arcade/pocket-golf',
  'ricochet-shot': '/arcade/ricochet-shot',
  'carrom-strike': '/board/carrom-strike',
  'turbo-ludo': '/board/turbo-ludo',
  'classic-ludo': '/board/classic-ludo',
  'ludo-arena': '/board/ludo-arena',
  'thumb-duel': '/arcade/thumb-duel',
  'cat-jump': '/arcade/cat-jump',
  'studio': '/studio',
  'rung': 'https://cards.gamepad.win/rung',
  'kids': '/kids',
  'play-and-learn': '/kids',
};

/**
 * Normalize an incoming pathname and resolve it to a physical HTML file name.
 * Handles trailing slashes, stripping legacy .html extensions, and route lookup.
 * Returns null if the route is unknown (404).
 */
export function resolveHtmlFileForPath(pathname: string): string | null {
  let normalized = pathname.trim();
  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }

  // 1. Direct match in route map
  if (ROUTE_MAP[normalized]) {
    return ROUTE_MAP[normalized] ?? null;
  }

  // 1b. Dynamic Factory V2 Game Host (/arcade/play/<slug>)
  if (/^\/arcade\/play\/[a-z0-9][a-z0-9-]{1,47}$/i.test(normalized)) {
    return 'arcade-play.html';
  }

  // 2. Strip legacy .html extension if present and recheck
  if (normalized.endsWith('.html')) {
    const stripped = normalized.slice(0, -5) || '/';
    if (ROUTE_MAP[stripped]) {
      return ROUTE_MAP[stripped] ?? null;
    }
    // Also check if stripped directly matches a file name in ROUTE_MAP values
    const fileName = normalized.slice(1); // e.g. "puzzles.html"
    const match = PLATFORM_ROUTES.find((r) => r.file === fileName);
    if (match) {
      return match.file;
    }
  }

  return null;
}

/**
 * Check if a path corresponds to a static asset (JS, CSS, images, fonts, manifests)
 */
export function isStaticAssetPath(pathname: string): boolean {
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/kit/') ||
    pathname.startsWith('/games/') ||
    pathname.startsWith('/browser_evidence/')
  ) {
    return true;
  }

  // File extension check (excluding .html which is handled as page route)
  const lastSegment = pathname.split('/').pop() || '';
  if (lastSegment.includes('.')) {
    const ext = lastSegment.split('.').pop()?.toLowerCase();
    if (ext && ext !== 'html') {
      return true;
    }
  }

  return false;
}
