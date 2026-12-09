/**
 * GamePad Unified Platform Shell Components (P9-00)
 * Auto-registers:
 * - `<gamepad-header>`
 * - `<gamepad-bottom-nav>`
 * - `<gamepad-drawer>`
 */

import { registerHeaderComponent } from './header';
import { registerBottomNavComponent } from './bottom-nav';
import { registerDrawerComponent } from './drawer';
import { registerFocusShellComponent } from './focus-shell';
import { registerKidsHeaderComponent } from './kids-header';
import { registerKidsNavComponent } from './kids-nav';
import { registerAdSlotComponent } from './ad-slot';
import { bootPlatformBrandSkin } from '../../services/brand-skin';
import { initPlatformStateBinder } from '../../services/platform-state';
import { adultSound } from '@crickiq/game-engine';

export * from './header';
export * from './bottom-nav';
export * from './kids-header';
export * from './kids-nav';
export * from './drawer';
export * from './focus-shell';
export * from './ad-slot';
export * from './communication-overlay';
export * from './replay-viewer';
export * from './profile-modal';
export * from './game-reviews-modal';

// Auto-register custom elements, brand skin applier & subtle hub UI tap SFX in browser context
if (typeof window !== 'undefined') {
  const envGoogleClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';
  if (envGoogleClientId) {
    (window as any).GAMEPAD_GOOGLE_CLIENT_ID = envGoogleClientId;
    (window as any).CRICKIQ_GOOGLE_CLIENT_ID = envGoogleClientId;
  }
  bootPlatformBrandSkin();
  initPlatformStateBinder();
  registerHeaderComponent();
  registerBottomNavComponent();
  registerKidsHeaderComponent();
  registerKidsNavComponent();
  registerDrawerComponent();
  registerFocusShellComponent();
  registerAdSlotComponent();

  // Tactile UI click feedback on hub buttons, filter chips, and game cards (excluding in-game board cells)
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'gamepad-bottom-nav a, .chip-btn, .filter-tab, .game-catalog-tile, #dailies-carousel a, a[class*="rounded-full"], a[class*="rounded-xl"]'
      );
      if (interactive && !target.closest('[data-cell], .gridlock-cell, .sb-tile, .mine-cell, .target-six-tile')) {
        adultSound.playUiTap();
      }
    },
    { passive: true }
  );
}
