/**
 * GAMEPAD Emblem 3D — Parametric SVG Sprite, Board Frame & Game Card Art Engine
 *
 * Generates infinitely sharp, zero-network, theme-reactive SVG data URIs matching
 * the glossy beveled Emblem 3D visual language (reference WebP sprites archived in
 * `apps/web/public/assets/ui/emblem-3d/`).
 *
 * Includes:
 * 1. Glossy 3D Emblem Cubes (7 semantic palette colors + recessed slot well)
 * 2. 6 Distinct Parametric 9-Slice Board Frame Bezels (+ Auto-Varied Per-Game mode)
 * 3. 8 Distinct Parametric 3D SVG Game Card Cover Motifs (replaces uniform corner circles)
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export type BoardFrameVariant =
  | 'chamfered-sapphire'
  | 'riveted-console'
  | 'notched-cyber'
  | 'tabletop-brass'
  | 'soft-pillow'
  | 'carved-botanical';

export type BoardFrameStyle = 'none' | 'varied' | BoardFrameVariant;

export type CardMotifStyle = 'varied-3d' | 'uniform-cubes' | 'original';

export type GameCardMotifId =
  | 'iso-cubes'
  | 'flip-tiles'
  | 'orbital-rings'
  | 'circuit-traces'
  | 'fanned-cards'
  | 'hex-gems'
  | 'letter-steps'
  | 'arcade-ribbons';

export const BOARD_FRAME_VARIANTS: readonly BoardFrameVariant[] = [
  'chamfered-sapphire',
  'riveted-console',
  'notched-cyber',
  'tabletop-brass',
  'soft-pillow',
  'carved-botanical',
] as const;

export const GAME_CARD_MOTIFS: readonly GameCardMotifId[] = [
  'iso-cubes',
  'flip-tiles',
  'letter-steps',
  'circuit-traces',
  'fanned-cards',
  'orbital-rings',
  'hex-gems',
  'arcade-ribbons',
] as const;

function parseHex(hex: string, fallback: Rgb = { r: 76, g: 141, b: 255 }): Rgb {
  const clean = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const k = Math.max(0, Math.min(1, t));
  return toHex({
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  });
}

export function encodeSvgDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  return `data:image/svg+xml,${encodeURIComponent(compact)}`;
}

export interface EmblemCubeOptions {
  /** Base vibrant fill hex (e.g. #10B981, #38BDF8, #FFC83D) */
  baseHex: string;
  /** Thick outer contour hex (defaults to deep obsidian #090E22) */
  outlineHex?: string;
  /** Optional override for specular intensity (0.5..1.2, default 1) */
  gloss?: number;
}

/**
 * Generates a 256×256 transparent glossy beveled 3D Emblem cube SVG string.
 */
export function buildEmblemCubeSvg(options: EmblemCubeOptions): string {
  const base = options.baseHex;
  const outline = options.outlineHex ?? '#090E22';
  const gloss = options.gloss ?? 1;

  const topBright = mixHex(base, '#FFFFFF', 0.34);
  const midCore = base;
  const bottomRich = mixHex(base, '#050816', 0.24);
  const lipMain = mixHex(base, '#050816', 0.46);
  const lipDeep = mixHex(base, '#030510', 0.62);
  const rimGlow = mixHex(base, '#FFFFFF', 0.56);
  const topStroke = mixHex(base, '#FFFFFF', 0.68);

  const domeOpacity = (0.34 * gloss).toFixed(2);
  const pillOpacity = (0.88 * gloss).toFixed(2);

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="body" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${topBright}"/>
      <stop offset="48%" stop-color="${midCore}"/>
      <stop offset="100%" stop-color="${bottomRich}"/>
    </linearGradient>
    <radialGradient id="centerPop" cx="50%" cy="32%" r="62%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${(0.32 * gloss).toFixed(2)}"/>
      <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.12"/>
    </radialGradient>
    <linearGradient id="lip" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${lipMain}"/>
      <stop offset="100%" stop-color="${lipDeep}"/>
    </linearGradient>
    <linearGradient id="dome" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${domeOpacity}"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.04"/>
    </linearGradient>
    <clipPath id="faceClip">
      <rect x="20" y="18" width="216" height="198" rx="34" ry="34"/>
    </clipPath>
  </defs>

  <rect x="8" y="8" width="240" height="240" rx="46" ry="46" fill="${outline}"/>
  <rect x="17" y="22" width="222" height="216" rx="38" ry="38" fill="url(#lip)"/>
  <rect x="20" y="20" width="216" height="214" rx="36" ry="36" fill="none" stroke="${rimGlow}" stroke-opacity="0.32" stroke-width="3"/>
  <rect x="20" y="18" width="216" height="198" rx="34" ry="34" fill="url(#body)"/>
  <rect x="20" y="18" width="216" height="198" rx="34" ry="34" fill="url(#centerPop)"/>

  <g clip-path="url(#faceClip)">
    <path d="M 16 14 H 240 V 104 Q 128 138 16 104 Z" fill="url(#dome)"/>
    <rect x="22" y="20" width="212" height="194" rx="32" ry="32" fill="none" stroke="#000000" stroke-opacity="0.16" stroke-width="4"/>
  </g>

  <rect x="22" y="20" width="212" height="194" rx="32" ry="32" fill="none" stroke="${topStroke}" stroke-opacity="0.55" stroke-width="3"/>
  <path d="M 38 72 Q 38 36 74 36" fill="none" stroke="#FFFFFF" stroke-opacity="${pillOpacity}" stroke-width="9" stroke-linecap="round"/>
  <circle cx="38" cy="92" r="5" fill="#FFFFFF" fill-opacity="${(0.75 * gloss).toFixed(2)}"/>
</svg>`;
}

/**
 * Generates a 256×256 recessed dark/neutral empty board slot well SVG.
 */
export function buildEmblemSlotWellSvg(bgHex: string, borderHex: string, isLight: boolean): string {
  const pocketTop = isLight ? mixHex(bgHex, '#0F172A', 0.14) : mixHex(bgHex, '#040610', 0.45);
  const pocketBot = isLight ? mixHex(bgHex, '#0F172A', 0.06) : mixHex(bgHex, '#0A1024', 0.2);
  const outerRim = isLight ? mixHex(borderHex, '#0F172A', 0.16) : mixHex(borderHex, '#6378B8', 0.35);
  const bottomCatch = isLight ? '#FFFFFF' : mixHex(borderHex, '#93B4FF', 0.45);
  const topShadowOpacity = isLight ? '0.24' : '0.68';
  const catchOpacity = isLight ? '0.75' : '0.42';

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="wellFill" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${pocketTop}"/>
      <stop offset="100%" stop-color="${pocketBot}"/>
    </linearGradient>
    <linearGradient id="innerCast" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="${topShadowOpacity}"/>
      <stop offset="28%" stop-color="#000000" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect x="10" y="10" width="236" height="236" rx="44" ry="44" fill="${outerRim}" fill-opacity="0.52"/>
  <rect x="12" y="16" width="232" height="228" rx="42" ry="42" fill="none" stroke="${bottomCatch}" stroke-opacity="${catchOpacity}" stroke-width="5"/>
  <rect x="18" y="16" width="220" height="214" rx="36" ry="36" fill="url(#wellFill)"/>
  <rect x="18" y="16" width="220" height="214" rx="36" ry="36" fill="url(#innerCast)"/>
  <rect x="20" y="18" width="216" height="210" rx="34" ry="34" fill="none" stroke="#000000" stroke-opacity="0.35" stroke-width="3"/>
</svg>`;
}

export interface EmblemBoardBezelOptions {
  frameHex: string;
  cornerAccentHex: string;
  cornerGoldHex: string;
  wellTopHex: string;
  wellBottomHex: string;
  outlineHex?: string;
}

/**
 * Generates any of 6 distinct 512×512 parametric 9-slice board frame bezels
 * (`border-image-slice: 56 fill`) — each with a unique silhouette, corner hardware,
 * and recessed inner well so games don't share one identical frame box.
 */
export function buildEmblemBoardBezelSvg(
  options: EmblemBoardBezelOptions,
  variant: BoardFrameVariant = 'chamfered-sapphire'
): string {
  const outline = options.outlineHex ?? '#080C1E';
  const frameLight = mixHex(options.frameHex, '#FFFFFF', 0.34);
  const frameMid = options.frameHex;
  const frameDark = mixHex(options.frameHex, '#050816', 0.42);
  const railHi = mixHex(options.frameHex, '#FFFFFF', 0.58);
  const facetA = mixHex(options.cornerAccentHex, '#FFFFFF', 0.35);
  const facetB = options.cornerGoldHex;

  if (variant === 'riveted-console') {
    const boltFill = mixHex(options.frameHex, '#E2E8F0', 0.6);
    const boltCore = mixHex(options.frameHex, '#050816', 0.55);
    const rivet = (cx: number, cy: number) => `
      <circle cx="${cx}" cy="${cy}" r="11" fill="${outline}"/>
      <circle cx="${cx}" cy="${cy}" r="8.5" fill="${boltFill}"/>
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="${boltCore}"/>
      <line x1="${cx - 4}" y1="${cy}" x2="${cx + 4}" y2="${cy}" stroke="${facetA}" stroke-width="2" stroke-linecap="round"/>`;
    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="rcFrame" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${frameLight}"/>
      <stop offset="50%" stop-color="${frameMid}"/>
      <stop offset="100%" stop-color="${frameDark}"/>
    </linearGradient>
    <linearGradient id="rcWell" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
  </defs>
  <!-- Rounded handheld console shell -->
  <rect x="6" y="6" width="500" height="500" rx="52" ry="52" fill="${outline}"/>
  <rect x="14" y="14" width="484" height="484" rx="44" ry="44" fill="url(#rcFrame)"/>
  <rect x="18" y="18" width="476" height="476" rx="40" ry="40" fill="none" stroke="${railHi}" stroke-opacity="0.45" stroke-width="3"/>
  <!-- Recessed grip rail slots along all 4 sides -->
  <rect x="120" y="23" width="272" height="10" rx="5" fill="${outline}" fill-opacity="0.48"/>
  <rect x="120" y="479" width="272" height="10" rx="5" fill="${outline}" fill-opacity="0.48"/>
  <rect x="23" y="120" width="10" height="272" rx="5" fill="${outline}" fill-opacity="0.48"/>
  <rect x="479" y="120" width="10" height="272" rx="5" fill="${outline}" fill-opacity="0.48"/>
  <!-- 4 Metallic corner rivets -->
  ${rivet(32, 32)}
  ${rivet(480, 32)}
  ${rivet(32, 480)}
  ${rivet(480, 480)}
  <!-- Inner screen bezel & recessed well -->
  <rect x="50" y="50" width="412" height="412" rx="30" ry="30" fill="${outline}"/>
  <rect x="56" y="56" width="400" height="400" rx="24" ry="24" fill="url(#rcWell)"/>
  <rect x="58" y="58" width="396" height="396" rx="22" ry="22" fill="none" stroke="#000000" stroke-opacity="0.48" stroke-width="5"/>
</svg>`;
  }

  if (variant === 'notched-cyber') {
    const neon = options.cornerAccentHex;
    const ember = options.cornerGoldHex;
    const shell = 'M 26 6 H 148 L 164 16 H 348 L 364 6 H 486 L 506 26 V 148 L 496 164 V 348 L 506 364 V 486 L 486 506 H 364 L 348 496 H 164 L 148 506 H 26 L 6 486 V 364 L 16 348 V 164 L 6 148 V 26 Z';
    const body = 'M 30 14 H 144 L 160 24 H 352 L 368 14 H 482 L 498 30 V 144 L 488 160 V 352 L 498 368 V 482 L 482 498 H 368 L 352 488 H 160 L 144 498 H 30 L 14 482 V 368 L 24 352 V 160 L 14 144 V 30 Z';
    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="ncFrame" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${mixHex(frameMid, '#1E293B', 0.45)}"/>
      <stop offset="100%" stop-color="${frameDark}"/>
    </linearGradient>
    <linearGradient id="ncWell" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
  </defs>
  <!-- Stepped sci-fi blueprint frame -->
  <path d="${shell}" fill="${outline}"/>
  <path d="${body}" fill="url(#ncFrame)" stroke="${neon}" stroke-opacity="0.45" stroke-width="2.5"/>
  <!-- Glowing L-bracket corner tracers -->
  <path d="M 24 62 V 28 L 28 24 H 62" fill="none" stroke="${neon}" stroke-width="5.5" stroke-linecap="square"/>
  <path d="M 450 24 H 484 L 488 28 V 62" fill="none" stroke="${neon}" stroke-width="5.5" stroke-linecap="square"/>
  <path d="M 24 450 V 484 L 28 488 H 62" fill="none" stroke="${ember}" stroke-width="5.5" stroke-linecap="square"/>
  <path d="M 450 488 H 484 L 488 484 V 450" fill="none" stroke="${ember}" stroke-width="5.5" stroke-linecap="square"/>
  <!-- Calibrated edge telemetry ticks -->
  <line x1="200" y1="34" x2="312" y2="34" stroke="${neon}" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="10 8"/>
  <line x1="200" y1="478" x2="312" y2="478" stroke="${ember}" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="10 8"/>
  <!-- Recessed inner grid well -->
  <rect x="52" y="52" width="408" height="408" rx="16" ry="16" fill="${outline}" stroke="${neon}" stroke-opacity="0.35" stroke-width="2"/>
  <rect x="56" y="56" width="400" height="400" rx="12" ry="12" fill="url(#ncWell)"/>
</svg>`;
  }

  if (variant === 'tabletop-brass') {
    const brassHi = mixHex(options.cornerGoldHex, '#FFF7CC', 0.45);
    const brassMid = options.cornerGoldHex;
    const brassDark = mixHex(options.cornerGoldHex, '#3D2505', 0.55);
    const feltOuter = mixHex(options.frameHex, '#123A36', 0.48);
    const feltDark = mixHex(feltOuter, '#051412', 0.45);
    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="tbRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${mixHex(feltOuter, '#FFFFFF', 0.18)}"/>
      <stop offset="50%" stop-color="${feltOuter}"/>
      <stop offset="100%" stop-color="${feltDark}"/>
    </linearGradient>
    <linearGradient id="tbBrass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${brassHi}"/>
      <stop offset="55%" stop-color="${brassMid}"/>
      <stop offset="100%" stop-color="${brassDark}"/>
    </linearGradient>
    <linearGradient id="tbWell" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
  </defs>
  <!-- Molded tabletop wood/felt bumper -->
  <rect x="6" y="6" width="500" height="500" rx="34" ry="34" fill="${outline}"/>
  <rect x="13" y="13" width="486" height="486" rx="28" ry="28" fill="url(#tbRim)"/>
  <!-- Continuous double brass inlay piping -->
  <rect x="24" y="24" width="464" height="464" rx="20" ry="20" fill="none" stroke="url(#tbBrass)" stroke-width="5"/>
  <rect x="40" y="40" width="432" height="432" rx="18" ry="18" fill="none" stroke="${brassHi}" stroke-opacity="0.45" stroke-width="2"/>
  <!-- 4 Ornate brass corner caps -->
  <path d="M 14 58 V 28 Q 14 14 28 14 H 58 L 46 32 H 32 V 46 Z" fill="url(#tbBrass)"/>
  <path d="M 454 14 H 484 Q 498 14 498 28 V 58 L 480 46 V 32 H 466 Z" fill="url(#tbBrass)"/>
  <path d="M 14 454 V 484 Q 14 498 28 498 H 58 L 46 480 H 32 V 466 Z" fill="url(#tbBrass)"/>
  <path d="M 454 498 H 484 Q 498 498 498 484 V 454 L 480 466 V 480 H 466 Z" fill="url(#tbBrass)"/>
  <!-- Recessed felt well -->
  <rect x="52" y="52" width="408" height="408" rx="20" ry="20" fill="${outline}"/>
  <rect x="56" y="56" width="400" height="400" rx="16" ry="16" fill="url(#tbWell)"/>
  <rect x="58" y="58" width="396" height="396" rx="15" ry="15" fill="none" stroke="#000000" stroke-opacity="0.42" stroke-width="5"/>
</svg>`;
  }

  if (variant === 'soft-pillow') {
    const clayTop = mixHex(options.frameHex, '#FFFFFF', 0.42);
    const clayMid = mixHex(options.frameHex, '#FFFFFF', 0.14);
    const clayBot = mixHex(options.frameHex, '#0F172A', 0.28);
    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="spBody" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${clayTop}"/>
      <stop offset="52%" stop-color="${clayMid}"/>
      <stop offset="100%" stop-color="${clayBot}"/>
    </linearGradient>
    <linearGradient id="spWell" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
  </defs>
  <!-- Chunky toy-grade soft pillow cushion tray -->
  <rect x="6" y="6" width="500" height="500" rx="64" ry="64" fill="${outline}"/>
  <rect x="14" y="14" width="484" height="484" rx="56" ry="56" fill="url(#spBody)"/>
  <!-- Glossy pillow top highlight ring -->
  <rect x="22" y="20" width="468" height="464" rx="50" ry="50" fill="none" stroke="#FFFFFF" stroke-opacity="0.58" stroke-width="6"/>
  <!-- Cute specular highlight studs at top corners -->
  <path d="M 32 76 Q 32 32 76 32" fill="none" stroke="#FFFFFF" stroke-opacity="0.82" stroke-width="8" stroke-linecap="round"/>
  <circle cx="476" cy="40" r="6" fill="#FFFFFF" fill-opacity="0.65"/>
  <!-- Deep rounded inner play tray -->
  <rect x="50" y="50" width="412" height="412" rx="38" ry="38" fill="${clayBot}"/>
  <rect x="56" y="56" width="400" height="400" rx="32" ry="32" fill="url(#spWell)"/>
  <rect x="58" y="58" width="396" height="396" rx="30" ry="30" fill="none" stroke="#000000" stroke-opacity="0.32" stroke-width="5"/>
</svg>`;
  }

  if (variant === 'carved-botanical') {
    const woodHi = mixHex(options.frameHex, '#E8DFC8', 0.48);
    const woodMid = mixHex(options.frameHex, '#8B6F47', 0.42);
    const woodDark = mixHex(woodMid, '#2C2113', 0.52);
    const leafAccent = options.cornerAccentHex;
    return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="cbTop" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${woodHi}"/>
      <stop offset="100%" stop-color="${woodMid}"/>
    </linearGradient>
    <linearGradient id="cbBot" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${woodMid}"/>
      <stop offset="100%" stop-color="${woodDark}"/>
    </linearGradient>
    <linearGradient id="cbWell" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
  </defs>
  <!-- Carved wooden garden craft frame with mitered corners -->
  <rect x="6" y="6" width="500" height="500" rx="26" ry="26" fill="${outline}"/>
  <rect x="14" y="14" width="484" height="484" rx="20" ry="20" fill="url(#cbBot)"/>
  <!-- Mitered top & left bevel planks -->
  <polygon points="14,14 498,14 456,56 56,56" fill="url(#cbTop)"/>
  <polygon points="14,14 56,56 56,456 14,498" fill="${mixHex(woodHi, woodMid, 0.35)}"/>
  <!-- Mitered corner joint lines + botanical diamond inlays -->
  <line x1="16" y1="16" x2="56" y2="56" stroke="${outline}" stroke-opacity="0.45" stroke-width="2.5"/>
  <line x1="496" y1="16" x2="456" y2="56" stroke="${outline}" stroke-opacity="0.45" stroke-width="2.5"/>
  <line x1="16" y1="496" x2="56" y2="456" stroke="${outline}" stroke-opacity="0.45" stroke-width="2.5"/>
  <line x1="496" y1="496" x2="456" y2="456" stroke="${outline}" stroke-opacity="0.45" stroke-width="2.5"/>
  <polygon points="34,20 44,34 34,48 24,34" fill="${leafAccent}" stroke="${outline}" stroke-width="2"/>
  <polygon points="478,20 488,34 478,48 468,34" fill="${leafAccent}" stroke="${outline}" stroke-width="2"/>
  <polygon points="34,464 44,478 34,492 24,478" fill="${leafAccent}" stroke="${outline}" stroke-width="2"/>
  <polygon points="478,464 488,478 478,492 468,478" fill="${leafAccent}" stroke="${outline}" stroke-width="2"/>
  <!-- Inner recessed courtyard tray -->
  <rect x="52" y="52" width="408" height="408" rx="18" ry="18" fill="${outline}"/>
  <rect x="56" y="56" width="400" height="400" rx="14" ry="14" fill="url(#cbWell)"/>
  <rect x="58" y="58" width="396" height="396" rx="13" ry="13" fill="none" stroke="#000000" stroke-opacity="0.34" stroke-width="4"/>
</svg>`;
  }

  // Default: 'chamfered-sapphire' (Octagonal chamfered metallic bezel with prismatic corner facets)
  const outerOct = 'M 32 6 H 480 L 506 32 V 480 L 480 506 H 32 L 6 480 V 32 Z';
  const midOct = 'M 38 14 H 474 L 498 38 V 474 L 474 498 H 38 L 14 474 V 38 Z';
  const innerRimOct = 'M 52 34 H 460 L 478 52 V 460 L 460 478 H 52 L 34 460 V 52 Z';

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="frameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${frameLight}"/>
      <stop offset="48%" stop-color="${frameMid}"/>
      <stop offset="100%" stop-color="${frameDark}"/>
    </linearGradient>
    <linearGradient id="wellGrad" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${options.wellTopHex}"/>
      <stop offset="100%" stop-color="${options.wellBottomHex}"/>
    </linearGradient>
    <linearGradient id="cornerGem" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${facetA}"/>
      <stop offset="55%" stop-color="${facetB}"/>
      <stop offset="100%" stop-color="${frameLight}"/>
    </linearGradient>
    <linearGradient id="topSheen" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="65%" stop-color="#FFFFFF" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <path d="${outerOct}" fill="${outline}"/>
  <path d="${midOct}" fill="url(#frameGrad)"/>
  <path d="M 38 14 H 474 L 460 34 H 52 L 34 52 V 460 L 14 474 V 38 Z" fill="url(#topSheen)"/>

  <polygon points="18,40 40,18 52,34 34,52" fill="url(#cornerGem)"/>
  <polygon points="472,18 494,40 478,52 460,34" fill="url(#cornerGem)"/>
  <polygon points="18,472 40,494 52,478 34,460" fill="url(#cornerGem)"/>
  <polygon points="472,494 494,472 478,460 460,478" fill="url(#cornerGem)"/>

  <path d="${innerRimOct}" fill="${frameDark}" stroke="${railHi}" stroke-opacity="0.35" stroke-width="2.5"/>

  <rect x="52" y="52" width="408" height="408" rx="28" ry="28" fill="${outline}"/>
  <rect x="56" y="56" width="400" height="400" rx="24" ry="24" fill="url(#wellGrad)"/>
  <rect x="58" y="58" width="396" height="396" rx="22" ry="22" fill="none" stroke="#000000" stroke-opacity="0.48" stroke-width="5"/>
</svg>`;
}

/**
 * Generates 8 distinct parametric 3D SVG overlay artworks (`320×180` viewBox) for
 * Game Catalog Cards, Daily Carousel Cards, and Puzzle Hub Cards — replacing the
 * identical bottom-right circle blob with bespoke 3D geometric motifs.
 */
export function buildGameCardMotifSvg(
  motif: GameCardMotifId,
  accentHex: string,
  goldHex: string
): string {
  const hi = '#FFFFFF';
  const accentSoft = mixHex(accentHex, '#FFFFFF', 0.45);
  const goldSoft = mixHex(goldHex, '#FFFFFF', 0.35);

  switch (motif) {
    case 'iso-cubes':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="cTop" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${hi}" stop-opacity="0.44"/>
      <stop offset="100%" stop-color="${accentSoft}" stop-opacity="0.14"/>
    </linearGradient>
    <linearGradient id="cSide" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${hi}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.24"/>
    </linearGradient>
  </defs>
  <!-- Top-left floating mini cube -->
  <g transform="translate(26, 22) scale(0.55)" opacity="0.68">
    <polygon points="40,0 80,22 40,44 0,22" fill="url(#cTop)"/>
    <polygon points="0,22 40,44 40,86 0,64" fill="url(#cSide)"/>
    <polygon points="80,22 40,44 40,86 80,64" fill="${hi}" fill-opacity="0.14"/>
  </g>
  <!-- Bottom-right stacked 3D isometric cube cluster -->
  <g transform="translate(206, 62)">
    <polygon points="54,0 108,28 54,56 0,28" fill="url(#cTop)" stroke="${hi}" stroke-opacity="0.35" stroke-width="1.5"/>
    <polygon points="0,28 54,56 54,112 0,84" fill="url(#cSide)"/>
    <polygon points="108,28 54,56 54,112 108,84" fill="${hi}" fill-opacity="0.16"/>
  </g>
  <g transform="translate(248, 22) scale(0.62)" opacity="0.82">
    <polygon points="40,0 80,22 40,44 0,22" fill="${goldSoft}" fill-opacity="0.38" stroke="${hi}" stroke-opacity="0.4" stroke-width="1.5"/>
    <polygon points="0,22 40,44 40,86 0,64" fill="url(#cSide)"/>
    <polygon points="80,22 40,44 40,86 80,64" fill="${hi}" fill-opacity="0.18"/>
  </g>
  <!-- Crisp sparkle dots -->
  <circle cx="58" cy="146" r="4" fill="${hi}" fill-opacity="0.35"/>
  <circle cx="292" cy="144" r="3" fill="${hi}" fill-opacity="0.45"/>
</svg>`;

    case 'flip-tiles':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <g transform="translate(18, 20) rotate(-14)">
    <rect x="0" y="0" width="54" height="66" rx="12" fill="${hi}" fill-opacity="0.18" stroke="${hi}" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M 10 18 Q 10 10 18 10" fill="none" stroke="${hi}" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
  </g>
  <g transform="translate(212, 54) rotate(12)">
    <rect x="6" y="10" width="76" height="90" rx="16" fill="#000000" fill-opacity="0.22"/>
    <rect x="0" y="0" width="76" height="90" rx="16" fill="${hi}" fill-opacity="0.24" stroke="${hi}" stroke-opacity="0.48" stroke-width="2"/>
    <rect x="12" y="14" width="52" height="28" rx="8" fill="${hi}" fill-opacity="0.22"/>
    <circle cx="38" cy="64" r="10" fill="${goldSoft}" fill-opacity="0.42"/>
  </g>
  <g transform="translate(256, 20) rotate(24)">
    <rect x="0" y="0" width="48" height="58" rx="11" fill="${hi}" fill-opacity="0.16" stroke="${hi}" stroke-opacity="0.35" stroke-width="1.8"/>
  </g>
</svg>`;

    case 'letter-steps':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <!-- Stepped 3D glossy tile staircase -->
  <g opacity="0.88">
    <rect x="18" y="122" width="44" height="44" rx="10" fill="#000000" fill-opacity="0.2"/>
    <rect x="18" y="116" width="44" height="44" rx="10" fill="${hi}" fill-opacity="0.2" stroke="${hi}" stroke-opacity="0.4" stroke-width="1.8"/>
    <rect x="200" y="114" width="52" height="52" rx="12" fill="#000000" fill-opacity="0.24"/>
    <rect x="200" y="106" width="52" height="52" rx="12" fill="${hi}" fill-opacity="0.24" stroke="${hi}" stroke-opacity="0.45" stroke-width="2"/>
    <rect x="238" y="66" width="54" height="54" rx="12" fill="#000000" fill-opacity="0.24"/>
    <rect x="238" y="58" width="54" height="54" rx="12" fill="${hi}" fill-opacity="0.3" stroke="${hi}" stroke-opacity="0.52" stroke-width="2"/>
    <path d="M 248 76 Q 248 66 258 66" fill="none" stroke="${hi}" stroke-opacity="0.7" stroke-width="3" stroke-linecap="round"/>
    <rect x="268" y="16" width="42" height="42" rx="10" fill="${goldSoft}" fill-opacity="0.28" stroke="${hi}" stroke-opacity="0.42" stroke-width="1.8"/>
  </g>
</svg>`;

    case 'circuit-traces':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <g fill="none" stroke="${hi}" stroke-opacity="0.3" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 0 38 H 52 L 74 60 H 104"/>
    <path d="M 320 46 H 256 L 232 70 V 118 L 204 146 H 164"/>
    <path d="M 320 112 H 274 L 252 134 V 180"/>
    <path d="M 24 180 V 142 L 48 118"/>
  </g>
  <g fill="${hi}" fill-opacity="0.48">
    <circle cx="104" cy="60" r="6"/>
    <circle cx="232" cy="70" r="7"/>
    <circle cx="204" cy="146" r="6"/>
    <circle cx="48" cy="118" r="5"/>
  </g>
  <rect x="258" y="64" width="38" height="38" rx="9" fill="${hi}" fill-opacity="0.18" stroke="${hi}" stroke-opacity="0.45" stroke-width="2"/>
  <circle cx="277" cy="83" r="8" fill="${goldSoft}" fill-opacity="0.48"/>
</svg>`;

    case 'fanned-cards':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <!-- Fanned 3D card deck in bottom-right + diamond crest in top-left -->
  <polygon points="36,18 52,38 36,58 20,38" fill="${hi}" fill-opacity="0.26" stroke="${hi}" stroke-opacity="0.42" stroke-width="1.5"/>
  <g transform="translate(226, 70) rotate(-18)">
    <rect x="0" y="0" width="66" height="92" rx="12" fill="${hi}" fill-opacity="0.18" stroke="${hi}" stroke-opacity="0.38" stroke-width="2"/>
  </g>
  <g transform="translate(248, 56) rotate(4)">
    <rect x="4" y="8" width="70" height="96" rx="13" fill="#000000" fill-opacity="0.22"/>
    <rect x="0" y="0" width="70" height="96" rx="13" fill="${hi}" fill-opacity="0.26" stroke="${hi}" stroke-opacity="0.52" stroke-width="2"/>
    <polygon points="35,28 50,48 35,68 20,48" fill="${hi}" fill-opacity="0.34"/>
  </g>
</svg>`;

    case 'orbital-rings':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <circle cx="272" cy="144" r="92" fill="none" stroke="${hi}" stroke-opacity="0.18" stroke-width="2.5"/>
  <circle cx="272" cy="144" r="64" fill="none" stroke="${hi}" stroke-opacity="0.28" stroke-width="3" stroke-dasharray="14 10"/>
  <circle cx="272" cy="144" r="36" fill="${hi}" fill-opacity="0.22" stroke="${hi}" stroke-opacity="0.45" stroke-width="2"/>
  <ellipse cx="268" cy="142" rx="84" ry="22" transform="rotate(-24 268 142)" fill="none" stroke="${goldSoft}" stroke-opacity="0.52" stroke-width="3.5"/>
  <circle cx="222" cy="96" r="7" fill="${hi}" fill-opacity="0.65"/>
  <!-- Four-point arcade star sparkles -->
  <path d="M 42 26 L 46 38 L 58 42 L 46 46 L 42 58 L 38 46 L 26 42 L 38 38 Z" fill="${hi}" fill-opacity="0.4"/>
  <circle cx="76" cy="136" r="4" fill="${hi}" fill-opacity="0.3"/>
</svg>`;

    case 'hex-gems':
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <g stroke="${hi}" stroke-opacity="0.4" stroke-width="2">
    <polygon points="246,38 278,56 278,92 246,110 214,92 214,56" fill="${hi}" fill-opacity="0.22"/>
    <polygon points="292,76 320,92 320,124 292,140 264,124 264,92" fill="${hi}" fill-opacity="0.16"/>
    <polygon points="222,102 254,120 254,156 222,174 190,156 190,120" fill="${goldSoft}" fill-opacity="0.26"/>
    <polygon points="44,18 68,32 68,58 44,72 20,58 20,32" fill="${hi}" fill-opacity="0.16"/>
  </g>
  <polygon points="246,48 268,60 268,86 246,98 224,86 224,60" fill="${hi}" fill-opacity="0.18"/>
</svg>`;

    case 'arcade-ribbons':
    default:
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  <path d="M -20 156 Q 88 94 186 138 T 340 84 L 340 190 L -20 190 Z" fill="${hi}" fill-opacity="0.14"/>
  <path d="M -20 176 Q 110 120 214 152 T 340 116 L 340 190 L -20 190 Z" fill="${hi}" fill-opacity="0.18"/>
  <rect x="234" y="28" width="52" height="52" rx="14" transform="rotate(16 260 54)" fill="${hi}" fill-opacity="0.22" stroke="${hi}" stroke-opacity="0.45" stroke-width="2"/>
  <path d="M 38 28 L 42 38 L 52 42 L 42 46 L 38 56 L 34 46 L 24 42 L 34 38 Z" fill="${goldSoft}" fill-opacity="0.5"/>
  <circle cx="282" cy="140" r="8" fill="${hi}" fill-opacity="0.34"/>
</svg>`;
  }
}

export interface EmblemSvgKit {
  boardBezelUri: string;
  boardBezelVariants: Record<BoardFrameVariant, string>;
  cardMotifUris: Record<GameCardMotifId, string>;
  slotWellUri: string;
  pearlUri: string;
  skyUri: string;
  emeraldUri: string;
  goldUri: string;
  rubyUri: string;
  orangeUri: string;
  lilacUri: string;
}

export interface EmblemSvgThemeInput {
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  accent: string;
  gold: string;
  accentCards: string;
  accentPuzzles: string;
  accentArcade: string;
  accentWords: string;
  accentKids: string;
  accentSuccess: string;
}

/**
 * Compiles the full Emblem 3D Parametric SVG Kit dynamically derived from the active SkinConfig:
 * - 7 glossy beveled 3D cubes + recessed slot well
 * - All 6 bespoke 9-slice board frame bezel silhouettes
 * - All 8 bespoke 3D SVG game card cover motifs
 */
export function buildEmblem3DSvgKit(
  skin: EmblemSvgThemeInput,
  preferredBoardVariant: BoardFrameVariant = 'chamfered-sapphire'
): EmblemSvgKit {
  const isLight = skin.mode === 'light';
  const outlineHex = isLight ? mixHex(skin.border, '#0B1120', 0.68) : '#090E22';

  const frameHex = isLight
    ? mixHex(skin.accent, skin.border, 0.42)
    : mixHex(skin.accent, '#2B3568', 0.62);
  const wellTopHex = isLight
    ? mixHex(skin.surface2, '#0F172A', 0.08)
    : mixHex(skin.bg, '#151A32', 0.55);
  const wellBottomHex = isLight
    ? mixHex(skin.bg, '#0F172A', 0.04)
    : mixHex(skin.bg, '#0B0F20', 0.72);

  const bezelOpts: EmblemBoardBezelOptions = {
    frameHex,
    cornerAccentHex: skin.accent,
    cornerGoldHex: skin.gold,
    wellTopHex,
    wellBottomHex,
    outlineHex,
  };

  const boardBezelVariants = {} as Record<BoardFrameVariant, string>;
  for (const variant of BOARD_FRAME_VARIANTS) {
    boardBezelVariants[variant] = encodeSvgDataUri(buildEmblemBoardBezelSvg(bezelOpts, variant));
  }

  const cardMotifUris = {} as Record<GameCardMotifId, string>;
  for (const motif of GAME_CARD_MOTIFS) {
    cardMotifUris[motif] = encodeSvgDataUri(buildGameCardMotifSvg(motif, skin.accent, skin.gold));
  }

  const pearlBase = isLight ? '#F1F5F9' : '#E2E8F0';

  return {
    boardBezelUri: boardBezelVariants[preferredBoardVariant],
    boardBezelVariants,
    cardMotifUris,
    slotWellUri: encodeSvgDataUri(buildEmblemSlotWellSvg(skin.bg, skin.border, isLight)),
    pearlUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: pearlBase, outlineHex, gloss: 0.85 })),
    skyUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.accent, outlineHex })),
    emeraldUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.accentSuccess, outlineHex })),
    goldUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.gold, outlineHex })),
    rubyUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.accentCards, outlineHex })),
    orangeUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.accentKids, outlineHex })),
    lilacUri: encodeSvgDataUri(buildEmblemCubeSvg({ baseHex: skin.accentWords, outlineHex })),
  };
}
