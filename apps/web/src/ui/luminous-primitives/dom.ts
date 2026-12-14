/**
 * GAMEPAD.win Luminous 3D Design System — Sculpted 2.5D DOM & SVG Primitives
 *
 * Lives cleanly alongside legacy `apps/web/src/labs/emblem-3d-svg.ts`.
 * Guarantees:
 * - Zero thick dark cartoon outlines
 * - Automatic `data-luminous-stage="true"` tagging for skin-engine coexistence
 * - Unique SVG `<defs>` IDs on every star, emblem, energy conduit, and kinetic ribbon
 */

import {
  LUMINOUS_MATERIAL_PALETTES,
  type LuminousFrameArchetype,
  type LuminousMaterialRole,
} from './contracts';

let svgUidCounter = 0;

function nextSvgUid(prefix: string): string {
  svgUidCounter += 1;
  return `${prefix}-${svgUidCounter}`;
}

export interface LuminousBoardFrameOptions {
  archetype: LuminousFrameArchetype;
  id?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Builds an outline-free 2px gradient-bezel board frame with `data-luminous-stage="true"`.
 * Returns both the outer bezel container and the inner stage element where cells mount.
 */
export function createLuminousBoardFrame(options: LuminousBoardFrameOptions): {
  frameEl: HTMLDivElement;
  innerEl: HTMLDivElement;
} {
  const frameEl = document.createElement('div');
  frameEl.className = `gp-luminous-board${options.className ? ` ${options.className}` : ''}`;
  frameEl.dataset.luminousStage = 'true';
  frameEl.dataset.frameArchetype = options.archetype;
  if (options.id) frameEl.id = options.id;
  if (options.ariaLabel) frameEl.setAttribute('aria-label', options.ariaLabel);

  const innerEl = document.createElement('div');
  innerEl.className = 'gp-luminous-board-inner';
  innerEl.dataset.luminousStage = 'true';
  frameEl.appendChild(innerEl);

  return { frameEl, innerEl };
}

/**
 * Renders outline-free 3D Luminous rating stars with safe count clamping (`0..total`)
 * and guaranteed unique SVG gradient IDs across repeated renders.
 */
export function renderLuminousRatingStars(
  earned: number,
  total = 3,
  idPrefix = 'gp-star',
  animated = false,
): string {
  const safeTotal = Math.max(1, Math.min(5, Math.floor(Number.isFinite(total) ? total : 3)));
  const safeEarned = Math.max(0, Math.min(safeTotal, Math.floor(Number.isFinite(earned) ? earned : 0)));
  const parts: string[] = [];

  for (let i = 0; i < safeTotal; i += 1) {
    const isLit = i < safeEarned;
    const gradId = nextSvgUid(`${idPrefix}-g`);
    const specId = nextSvgUid(`${idPrefix}-s`);

    if (isLit) {
      parts.push(
        `<svg class="gp-star-svg is-lit" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">` +
          `<defs>` +
            `<linearGradient id="${gradId}" x1="15%" y1="5%" x2="85%" y2="95%">` +
              `<stop offset="0%" stop-color="#FFF7B0"/>` +
              `<stop offset="48%" stop-color="#FFC21C"/>` +
              `<stop offset="100%" stop-color="#D97706"/>` +
            `</linearGradient>` +
            `<linearGradient id="${specId}" x1="0%" y1="0%" x2="0%" y2="100%">` +
              `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.78"/>` +
              `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>` +
            `</linearGradient>` +
          `</defs>` +
          `<path d="M14 2.4L17.4 9.5L25.2 10.6L19.5 16.1L20.9 23.8L14 20.1L7.1 23.8L8.5 16.1L2.8 10.6L10.6 9.5Z" fill="url(#${gradId})"/>` +
          `<path d="M14 3.6L16.7 9.4L22.8 10.3L14 13.6L5.2 10.3L11.3 9.4Z" fill="url(#${specId})"/>` +
        `</svg>`,
      );
    } else {
      parts.push(
        `<svg class="gp-star-svg is-dim" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">` +
          `<defs>` +
            `<linearGradient id="${gradId}" x1="15%" y1="5%" x2="85%" y2="95%">` +
              `<stop offset="0%" stop-color="currentColor" stop-opacity="0.32"/>` +
              `<stop offset="100%" stop-color="currentColor" stop-opacity="0.14"/>` +
            `</linearGradient>` +
          `</defs>` +
          `<path d="M14 2.4L17.4 9.5L25.2 10.6L19.5 16.1L20.9 23.8L14 20.1L7.1 23.8L8.5 16.1L2.8 10.6L10.6 9.5Z" fill="url(#${gradId})"/>` +
        `</svg>`,
      );
    }
  }

  return `<span class="gp-star-row${animated ? ' gp-star-animated' : ''}" role="img" aria-label="${safeEarned} out of ${safeTotal} stars">${parts.join('')}</span>`;
}

export type FacetedEmblemShape = 'diamond' | 'hex' | 'prism' | 'orb' | 'bolt' | 'crown';

/**
 * Renders an outline-free sculpted 3D faceted SVG emblem with guaranteed unique
 * gradient IDs for puzzle cards, checkpoints, and Labs stage previews.
 */
export function renderFacetedEmblemSvg(
  shape: FacetedEmblemShape,
  role: LuminousMaterialRole = 'cyan',
  size = 28,
  idPrefix = 'gp-emblem',
): string {
  const spec = LUMINOUS_MATERIAL_PALETTES[role];
  const [cTop, cMid, cBot] = spec.darkStops;
  const gMain = nextSvgUid(`${idPrefix}-m`);
  const gFacet = nextSvgUid(`${idPrefix}-f`);

  let body = '';
  if (shape === 'diamond') {
    body =
      `<polygon points="20,4 34,18 20,36 6,18" fill="url(#${gMain})"/>` +
      `<polygon points="20,4 34,18 20,18 6,18" fill="url(#${gFacet})"/>`;
  } else if (shape === 'hex') {
    body =
      `<polygon points="20,3 34,11 34,29 20,37 6,29 6,11" fill="url(#${gMain})"/>` +
      `<polygon points="20,3 34,11 20,19 6,11" fill="url(#${gFacet})"/>`;
  } else if (shape === 'prism') {
    body =
      `<polygon points="20,4 35,33 5,33" fill="url(#${gMain})"/>` +
      `<polygon points="20,4 28,22 12,22" fill="url(#${gFacet})"/>`;
  } else if (shape === 'orb') {
    body =
      `<circle cx="20" cy="20" r="14" fill="url(#${gMain})"/>` +
      `<ellipse cx="15" cy="13" rx="6" ry="4" transform="rotate(-24 15 13)" fill="url(#${gFacet})"/>`;
  } else if (shape === 'bolt') {
    body =
      `<polygon points="23,3 9,22 19,22 16,37 31,17 21,17" fill="url(#${gMain})"/>` +
      `<polygon points="23,3 11,20 20,20" fill="url(#${gFacet})"/>`;
  } else {
    body =
      `<polygon points="6,31 4,13 13,20 20,8 27,20 36,13 34,31" fill="url(#${gMain})"/>` +
      `<polygon points="20,8 27,20 13,20" fill="url(#${gFacet})"/>`;
  }

  return (
    `<svg class="gp-faceted-emblem" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">` +
      `<defs>` +
        `<linearGradient id="${gMain}" x1="12%" y1="6%" x2="88%" y2="94%">` +
          `<stop offset="0%" stop-color="${cTop}"/>` +
          `<stop offset="52%" stop-color="${cMid}"/>` +
          `<stop offset="100%" stop-color="${cBot}"/>` +
        `</linearGradient>` +
        `<linearGradient id="${gFacet}" x1="0%" y1="0%" x2="0%" y2="100%">` +
          `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.62"/>` +
          `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.04"/>` +
        `</linearGradient>` +
      `</defs>` +
      body +
    `</svg>`
  );
}

/**
 * Renders the studio 4-point kinetic star flare (`star4`) matching `game-icons.ts`.
 */
export function renderLuminousStarFlareSvg(
  size = 24,
  color = '#FDE047',
  idPrefix = 'gp-flare',
): string {
  const gradId = nextSvgUid(`${idPrefix}-g`);
  return (
    `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">` +
      `<defs>` +
        `<radialGradient id="${gradId}" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0%" stop-color="#FFFFFF"/>` +
          `<stop offset="45%" stop-color="${color}"/>` +
          `<stop offset="100%" stop-color="${color}" stop-opacity="0.2"/>` +
        `</radialGradient>` +
      `</defs>` +
      `<path d="M16 1L19.4 12.6L31 16L19.4 19.4L16 31L12.6 19.4L1 16L12.6 12.6Z" fill="url(#${gradId})"/>` +
    `</svg>`
  );
}

/**
 * Renders the crisp glowing keyhole emblem carried from the GridLock 3D icon's hovering cube.
 */
export function renderGridLockKeyholeSvg(size = 18): string {
  return (
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" style="filter:drop-shadow(0 1px 4px rgba(255,255,255,0.65))">` +
      `<circle cx="12" cy="9.2" r="3.4" fill="#FFFFFF"/>` +
      `<path d="M10.1 11.4H13.9L14.7 17.8H9.3Z" fill="#FFFFFF" fill-opacity="0.94"/>` +
    `</svg>`
  );
}

export interface LuminousConduitSvgOptions {
  cols: number;
  rows: number;
  points: ReadonlyArray<{ col: number; row: number }>;
  won?: boolean;
  idPrefix?: string;
}

/**
 * Renders a 3-pass glowing SVG energy conduit (soft bloom + saturated core + animated white filament)
 * linking sequential grid cells — directly echoing GridLock & Circuit Run 3D icons.
 */
export function renderLuminousEnergyConduitSvg(options: LuminousConduitSvgOptions): string {
  const { cols, rows, points, won = false, idPrefix = 'gp-conduit' } = options;
  if (points.length < 2) return '';

  const vbW = cols * 100;
  const vbH = rows * 100;
  const pathPoints = points
    .map((pt) => `${(pt.col * 100 + 50).toFixed(1)},${(pt.row * 100 + 50).toFixed(1)}`)
    .join(' ');

  const gradId = nextSvgUid(`${idPrefix}-grad`);
  const glowId = nextSvgUid(`${idPrefix}-glow`);

  const cStart = won ? '#6EE7B7' : '#38F2FF';
  const cMid = won ? '#10B981' : '#08BCEB';
  const cEnd = won ? '#FFC21C' : '#3B82F6';

  return (
    `<svg class="gp-conduit-svg" viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2">` +
      `<defs>` +
        `<linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">` +
          `<stop offset="0%" stop-color="${cStart}"/>` +
          `<stop offset="52%" stop-color="${cMid}"/>` +
          `<stop offset="100%" stop-color="${cEnd}"/>` +
        `</linearGradient>` +
        `<filter id="${glowId}" x="-20%" y="-20%" width="140%" height="140%">` +
          `<feGaussianBlur stdDeviation="5" result="blur"/>` +
          `<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>` +
        `</filter>` +
      `</defs>` +
      `<polyline points="${pathPoints}" fill="none" stroke="url(#${gradId})" stroke-opacity="0.34" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" filter="url(#${glowId})"/>` +
      `<polyline points="${pathPoints}" fill="none" stroke="url(#${gradId})" stroke-opacity="0.96" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<polyline class="gp-conduit-flow-line" points="${pathPoints}" fill="none" stroke="#FFFFFF" stroke-opacity="0.9" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

/**
 * Renders the sweeping branded cyan → violet → molten-gold kinetic celebration ribbon
 * echoing the sweeping orbital ribbons across GAMEPAD.win's official 3D icons.
 */
export function renderLuminousKineticRibbonSvg(idPrefix = 'gp-ribbon'): string {
  const gradId = nextSvgUid(`${idPrefix}-g`);
  const blurId = nextSvgUid(`${idPrefix}-b`);
  return (
    `<svg viewBox="0 0 320 320" aria-hidden="true" style="width:100%;height:100%;overflow:visible">` +
      `<defs>` +
        `<linearGradient id="${gradId}" x1="0%" y1="70%" x2="100%" y2="20%">` +
          `<stop offset="0%" stop-color="#22F2FF" stop-opacity="0.95"/>` +
          `<stop offset="50%" stop-color="#A855F7" stop-opacity="0.96"/>` +
          `<stop offset="100%" stop-color="#FFC21C" stop-opacity="0.98"/>` +
        `</linearGradient>` +
        `<filter id="${blurId}" x="-20%" y="-20%" width="140%" height="140%">` +
          `<feGaussianBlur stdDeviation="4" result="b"/>` +
          `<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>` +
        `</filter>` +
      `</defs>` +
      `<path d="M24 236 C86 306 238 294 294 190 C316 148 310 92 284 56 C294 102 278 156 244 196 C192 256 96 266 36 226 Z" fill="url(#${gradId})" filter="url(#${blurId})"/>` +
      `<path d="M54 252 C122 292 222 274 274 202" fill="none" stroke="#FFFFFF" stroke-opacity="0.82" stroke-width="2.5" stroke-linecap="round"/>` +
    `</svg>`
  );
}

export interface LuminousTilePreviewOptions {
  role: LuminousMaterialRole;
  label?: string;
  sublabel?: string;
  emblem?: FacetedEmblemShape;
  isCurrent?: boolean;
}

/**
 * Renders HTML markup for a single sculpted 2.5D Luminous DOM tile.
 * Used in Labs previews and interactive puzzle boards.
 */
export function renderLuminousTileMarkup(options: LuminousTilePreviewOptions): string {
  const emblemHtml = options.emblem
    ? renderFacetedEmblemSvg(options.emblem, options.role, 24)
    : '';
  const textHtml = options.label
    ? `<span class="gp-luminous-tile-label">${options.label}</span>`
    : '';
  const subHtml = options.sublabel
    ? `<span class="gp-luminous-tile-sub">${options.sublabel}</span>`
    : '';

  return (
    `<div class="gp-luminous-tile${options.isCurrent ? ' is-current' : ''}" ` +
    `data-luminous-stage="true" data-material="${options.role}">` +
      emblemHtml +
      textHtml +
      subHtml +
    `</div>`
  );
}
