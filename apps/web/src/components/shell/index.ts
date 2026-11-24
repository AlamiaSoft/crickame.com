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
import { registerKidsNavComponent } from './kids-nav';

export * from './header';
export * from './bottom-nav';
export * from './kids-nav';
export * from './drawer';
export * from './focus-shell';
export * from './communication-overlay';
export * from './replay-viewer';
export * from './profile-modal';

// Auto-register custom elements in browser context
if (typeof window !== 'undefined') {
  registerHeaderComponent();
  registerBottomNavComponent();
  registerKidsNavComponent();
  registerDrawerComponent();
  registerFocusShellComponent();
}
