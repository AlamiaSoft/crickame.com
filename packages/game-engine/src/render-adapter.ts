/**
 * GamePad Render Adapter Contract
 * 
 * Standardized interface abstracting rendering engines (DOM/CSS/SVG default,
 * or optional Phaser 4 2D scenes).
 * Enforces GP-ADR-006 and GP-ADR-007: The renderer is purely a visual projection.
 * State, authoritative transitions, scores, and rewards remain owned by GamePad.
 */

export interface RenderContext {
  container: HTMLElement;
  width: number;
  height: number;
  devicePixelRatio: number;
  isTouchDevice: boolean;
  theme?: 'dark' | 'light' | 'kids';
}

export interface GamePadRenderAdapter<TState = unknown, TCommand = unknown> {
  readonly rendererType: 'dom' | 'phaser' | 'canvas';
  
  /**
   * Initializes and mounts the renderer into the target DOM container.
   */
  mount(context: RenderContext, initialState: TState, onCommand: (command: TCommand) => void): Promise<void> | void;

  /**
   * Updates visual scene/DOM when authoritative game state changes.
   */
  renderState(state: TState, deltaMs?: number): void;

  /**
   * Dispatches transient visual/audio effects (e.g. card flips, merge particles, confetti).
   */
  playEffect?(effectName: string, payload?: unknown): void;

  /**
   * Cleans up listeners, textures, WebGL contexts, or DOM nodes on unmount.
   */
  destroy(): void;
}
