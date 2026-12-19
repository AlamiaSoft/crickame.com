/**
 * Standardized Dual-Orientation Game HUD Contract (v2)
 * Shared across web React games, standalone DOM/Canvas arenas, and Card Club.
 */

export type GameOrientationPolicy = 'portrait' | 'landscape' | 'adaptive';
export type HudOrientation = 'landscape' | 'portrait';
export type LandscapeDockPosition = 'bottom' | 'right';

export function resolveDefaultOrientation(
  policy: GameOrientationPolicy,
  width: number,
  height: number
): HudOrientation {
  if (policy === 'portrait') return 'portrait';
  if (policy === 'landscape') return 'landscape';
  if (!Number.isFinite(width) || !Number.isFinite(height) || height <= 0) {
    return 'landscape';
  }
  return width >= height ? 'landscape' : 'portrait';
}
