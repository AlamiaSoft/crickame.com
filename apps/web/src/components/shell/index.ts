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

export * from './header';
export * from './bottom-nav';
export * from './drawer';

// Auto-register custom elements in browser context
if (typeof window !== 'undefined') {
  registerHeaderComponent();
  registerBottomNavComponent();
  registerDrawerComponent();
}
