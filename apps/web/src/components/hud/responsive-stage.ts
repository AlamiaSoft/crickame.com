export interface SafeStageOptions {
  /** Top inset reserved for micro-HUD bar (px) */
  safeTop?: number;
  /** Bottom inset reserved for tools dock / thumb clearance (px) */
  safeBottom?: number;
  /** Left safe inset (px) */
  safeLeft?: number;
  /** Right safe inset (px) */
  safeRight?: number;
  /** Optional upper bound on uniform scale factor */
  maxScale?: number;
}

export interface SafeStageInsets {
  safeTop: number;
  safeBottom: number;
  safeLeft: number;
  safeRight: number;
}

export interface SafeStageViewport {
  cssW: number;
  cssH: number;
  safeX: number;
  safeY: number;
  safeW: number;
  safeH: number;
  scale: number;
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
  isPortrait: boolean;
}

/**
 * Returns HUD v2 safe-area insets for standalone canvas/isometric games.
 * Reserves vertical space for the top micro-HUD bar and optional bottom Tools dock.
 */
export function getHudSafeInsets(hasToolsDock = false): SafeStageInsets {
  const hudActive =
    typeof document !== 'undefined' && document.body?.dataset?.hudV2 === 'active';
  if (hudActive) {
    return {
      safeTop: 58,
      safeBottom: hasToolsDock ? 78 : 18,
      safeLeft: 12,
      safeRight: 12,
    };
  }
  return {
    safeTop: 16,
    safeBottom: hasToolsDock ? 72 : 16,
    safeLeft: 12,
    safeRight: 12,
  };
}

/**
 * Computes a single uniform world-to-pixel scale and centered playfield rect
 * strictly inside the HUD-safe viewport so sprites, bricks, and boards never
 * stretch non-uniformly or clip behind HUD chrome in either Portrait or Landscape.
 */
export function computeSafeStageViewport(
  cssW: number,
  cssH: number,
  logicalW: number,
  logicalH: number,
  opts: SafeStageOptions = {}
): SafeStageViewport {
  const safeTop = opts.safeTop ?? 56;
  const safeBottom = opts.safeBottom ?? 16;
  const safeLeft = opts.safeLeft ?? 12;
  const safeRight = opts.safeRight ?? 12;

  const safeCssW = Math.max(120, cssW);
  const safeCssH = Math.max(120, cssH);
  const safeW = Math.max(120, safeCssW - safeLeft - safeRight);
  const safeH = Math.max(120, safeCssH - safeTop - safeBottom);

  const rawScale = Math.min(safeW / Math.max(1, logicalW), safeH / Math.max(1, logicalH));
  const scale =
    typeof opts.maxScale === 'number' ? Math.min(rawScale, opts.maxScale) : rawScale;

  const drawW = logicalW * scale;
  const drawH = logicalH * scale;
  const offsetX = safeLeft + (safeW - drawW) * 0.5;
  const offsetY = safeTop + (safeH - drawH) * 0.5;

  return {
    cssW: safeCssW,
    cssH: safeCssH,
    safeX: safeLeft,
    safeY: safeTop,
    safeW,
    safeH,
    scale,
    drawW,
    drawH,
    offsetX,
    offsetY,
    isPortrait: safeCssH > safeCssW,
  };
}

/**
 * Maps a client pointer coordinate into the logical game world coordinate space
 * matching a centered uniform-scale SafeStageViewport 1:1.
 */
export function clientToLogicalPoint(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  stage: SafeStageViewport
): { x: number; y: number } {
  const invScale = stage.scale > 0 ? 1 / stage.scale : 1;
  return {
    x: (clientX - rect.left - stage.offsetX) * invScale,
    y: (clientY - rect.top - stage.offsetY) * invScale,
  };
}

/**
 * Compensates Three.js PerspectiveCamera vertical FOV on narrow portrait viewports
 * so horizontal arena bounds remain framed without excessive camera pullback.
 */
export function computePortraitFov(
  baseFovDeg: number,
  aspect: number,
  refAspect = 1.0,
  maxFovDeg = 68
): number {
  if (aspect >= refAspect || aspect <= 0) return baseFovDeg;
  const halfBaseRad = (baseFovDeg * Math.PI) / 360;
  const compensatedRad =
    2 * Math.atan(Math.tan(halfBaseRad) * (refAspect / Math.max(0.4, aspect)));
  return Math.min(maxFovDeg, (compensatedRad * 180) / Math.PI);
}
