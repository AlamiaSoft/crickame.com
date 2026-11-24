/**
 * Micro-Haptics Engine
 * Provides subtle tactile feedback on mobile devices using navigator.vibrate.
 * Gracefully degrades to no-op on non-supporting devices or browsers.
 */

export class HapticsEngine {
  private enabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('gpad_haptics_enabled');
        if (stored !== null) {
          this.enabled = stored === 'true';
        }
      } catch {
        this.enabled = true;
      }
    }
  }

  private canVibrate(): boolean {
    return this.enabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    try {
      localStorage.setItem('gpad_haptics_enabled', String(enabled));
    } catch {}
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Ultra-light tap for sequential steps, card flips, or grid paths (8ms)
   */
  public step(): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate(8);
    } catch {}
  }

  /**
   * Crisper buzz for checkpoints or pairs matched (20ms)
   */
  public checkpoint(): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate(20);
    } catch {}
  }

  /**
   * Dual pulse for successful combination or goal reached ([15, 30, 25]ms)
   */
  public match(): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate([15, 30, 25]);
    } catch {}
  }

  /**
   * Double alert pulse for invalid moves or blocked cells ([35, 45, 35]ms)
   */
  public error(): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate([35, 45, 35]);
    } catch {}
  }

  /**
   * Celebratory pattern for game completion or high score
   */
  public victory(): void {
    if (!this.canVibrate()) return;
    try {
      navigator.vibrate([25, 40, 25, 40, 70]);
    } catch {}
  }
}

export const haptics = new HapticsEngine();
