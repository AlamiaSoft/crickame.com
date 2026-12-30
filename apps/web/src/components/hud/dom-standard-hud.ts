import {
  getGameOrientationPolicy,
  resolveDefaultOrientation,
  type GameOrientationPolicy,
  type HudOrientation,
} from '@crickiq/game-engine';
import {
  isFeedEmbedMode,
  mountFeedEmbedBridge,
  type FeedEmbedBridgeHandle,
} from '../../services/feed-embed';
import { resolveAppHref } from '../../services/native-routes';

export interface DomStandardHudOptions {
  /** Canonical game ID (matches GAME_CATALOG.id) */
  gameId: string;
  /** Optional explicit orientation policy override */
  orientationPolicy?: GameOrientationPolicy;
  /** Show Landscape/Portrait toggle inside `i` bar (default: true) */
  allowOrientationSwitch?: boolean;
  /** Back/Exit destination URL when user taps `i -> Exit` */
  backHref?: string;
  /** Primary metric element selector & label (e.g. `{ label: 'Moves', selector: '#moveCountDisplay' }`) */
  primaryMetric?: { label: string; selector: string };
  /** Optional single secondary metric element selector & label */
  secondaryMetric?: { label: string; selector: string };
  /** Selector(s) for original legacy header/footer chrome to hide once reparented */
  hideLegacySelectors?: readonly string[];
  /** Element selectors to reparent into the expanded `i` bar */
  menuSelectors?: readonly string[];
  /** Element selectors to reparent into the centered Settings dialog (`⚙`) */
  settingsSelectors?: readonly string[];
  /** Element selectors to reparent into the optional bottom Tools dock (gameplay tools only) */
  toolSelectors?: readonly string[];
  /** Optional element selector whose textContent is mirrored as compact status inside `i` */
  statusSelector?: string;
  /** Optional container selector to constrain width/aspect when toggling Portrait/Landscape */
  stageSelector?: string;
}

const STYLE_ID = 'gp-hud-v2-styles';
const ROOT_ID = 'gp-hud-v2-root';

const INFO_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="7.2" r="1.25" fill="currentColor" stroke="none"/><path d="M12 11v6"/></svg>`;
const CLOSE_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const GEAR_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`;
const EXIT_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`;
const MONITOR_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`;
const PHONE_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>`;

function ensureStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .gp-hud-v2-legacy-hidden {
      display: none !important;
    }
    #${ROOT_ID} {
      position: fixed;
      inset: 0;
      z-index: 45;
      pointer-events: none;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    }
    .gp-hud-v2-top {
      position: fixed;
      top: max(10px, env(safe-area-inset-top));
      left: 12px;
      right: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      pointer-events: none;
      z-index: 46;
    }
    .gp-hud-v2-circle {
      pointer-events: auto;
      width: 34px !important;
      height: 34px !important;
      min-width: 34px !important;
      max-width: 34px !important;
      min-height: 34px !important;
      max-height: 34px !important;
      aspect-ratio: 1 / 1;
      padding: 0 !important;
      margin: 0;
      box-sizing: border-box;
      line-height: 0;
      appearance: none;
      -webkit-appearance: none;
      border-radius: 9999px !important;
      border: 1px solid rgba(40, 55, 107, 0.92);
      background: rgba(16, 23, 51, 0.86);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: #F8FAFF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 22px rgba(4, 8, 24, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      cursor: pointer;
      transition: transform 0.14s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      flex: 0 0 34px;
    }
    .gp-hud-v2-circle:hover {
      background: rgba(24, 34, 74, 0.96);
      border-color: rgba(43, 228, 255, 0.55);
    }
    .gp-hud-v2-circle:active { transform: scale(0.94); }
    .gp-hud-v2-circle[aria-expanded="true"] {
      background: linear-gradient(135deg, #2BE4FF 0%, #08BCEB 100%);
      border-color: #7CEEFF;
      color: #070B1E;
      box-shadow: 0 0 18px rgba(8, 188, 235, 0.45);
    }
    .gp-hud-v2-close {
      pointer-events: auto;
      width: 28px !important;
      height: 28px !important;
      min-width: 28px !important;
      max-width: 28px !important;
      min-height: 28px !important;
      max-height: 28px !important;
      aspect-ratio: 1 / 1;
      padding: 0 !important;
      margin: 0;
      box-sizing: border-box;
      line-height: 0;
      appearance: none;
      -webkit-appearance: none;
      border-radius: 9999px !important;
      border: 1px solid rgba(40, 55, 107, 0.92);
      background: rgba(24, 34, 74, 0.88);
      color: #F8FAFF;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.14s ease, background-color 0.15s ease, border-color 0.15s ease;
      flex: 0 0 28px;
    }
    .gp-hud-v2-close:hover {
      background: rgba(34, 48, 102, 0.96);
      border-color: rgba(43, 228, 255, 0.55);
    }
    .gp-hud-v2-close:active { transform: scale(0.94); }
    .gp-hud-v2-score {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 5px 14px;
      border-radius: 9999px;
      border: 1px solid rgba(43, 228, 255, 0.30);
      background: rgba(16, 23, 51, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 8px 24px rgba(4, 8, 24, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      color: #F8FAFF;
    }
    .gp-hud-v2-metric {
      display: inline-flex;
      align-items: baseline;
      gap: 5px;
      line-height: 1;
    }
    .gp-hud-v2-label {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #9FB0D9;
    }
    .gp-hud-v2-val {
      font-family: 'DM Mono', ui-monospace, SFMono-Regular, monospace;
      font-variant-numeric: tabular-nums;
      font-size: 14px;
      font-weight: 800;
      color: #F8FAFF;
    }
    .gp-hud-v2-val.is-accent { color: #7CEEFF; }
    .gp-hud-v2-divider {
      width: 1px;
      height: 14px;
      background: rgba(159, 176, 217, 0.24);
    }
    .gp-hud-v2-bar {
      position: fixed;
      top: calc(max(10px, env(safe-area-inset-top)) + 42px);
      left: 12px;
      width: fit-content;
      max-width: calc(100vw - 24px);
      box-sizing: border-box;
      pointer-events: auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 12px;
      border: 1px solid rgba(43, 228, 255, 0.28);
      background: rgba(16, 23, 51, 0.95);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 16px 40px rgba(4, 8, 24, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      z-index: 47;
      overflow: hidden;
    }
    .gp-hud-v2-bar > * {
      max-width: 100%;
      min-width: 0;
      flex-wrap: wrap;
      box-sizing: border-box;
    }
    .gp-hud-v2-bar[hidden] { display: none !important; }
    .gp-hud-v2-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid rgba(40, 55, 107, 0.95);
      background: rgba(24, 34, 74, 0.92);
      color: #F8FAFF;
      font-size: 11px;
      font-weight: 700;
      text-decoration: none;
      white-space: nowrap;
      cursor: pointer;
    }
    .gp-hud-v2-chip:hover {
      background: rgba(34, 48, 102, 0.96);
      border-color: rgba(43, 228, 255, 0.45);
    }
    .gp-hud-v2-chip.is-exit:hover {
      background: rgba(255, 77, 90, 0.22);
      border-color: rgba(255, 77, 90, 0.62);
      color: #FFE4E6;
    }
    .gp-hud-v2-chip.is-layout {
      border-color: rgba(8, 188, 235, 0.55);
      background: rgba(8, 188, 235, 0.18);
      color: #7CEEFF;
    }
    .gp-hud-v2-bar button, .gp-hud-v2-bar select {
      min-height: 28px;
      font-size: 11px !important;
      padding-top: 2px !important;
      padding-bottom: 2px !important;
    }
    .gp-hud-v2-status {
      font-family: 'DM Mono', ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      color: #9FB0D9;
      padding: 0 4px;
      white-space: normal;
      word-break: break-word;
    }
    .gp-hud-v2-dock {
      position: fixed;
      bottom: max(12px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translateX(-50%);
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px;
      border-radius: 16px;
      border: 1px solid rgba(40, 55, 107, 0.92);
      background: rgba(16, 23, 51, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 12px 30px rgba(4, 8, 24, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      z-index: 46;
      max-width: calc(100vw - 24px);
    }
    .gp-hud-v2-dock button {
      min-height: 36px;
      padding: 6px 12px !important;
      border-radius: 11px !important;
      font-size: 12px !important;
      white-space: nowrap;
    }
    .gp-hud-v2-backdrop {
      position: fixed;
      inset: 0;
      z-index: 55;
      pointer-events: auto;
      background: rgba(7, 11, 30, 0.72);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .gp-hud-v2-backdrop[hidden] { display: none !important; }
    .gp-hud-v2-dialog {
      width: 100%;
      max-width: 320px;
      border-radius: 18px;
      border: 1px solid rgba(43, 228, 255, 0.28);
      background: rgba(16, 23, 51, 0.97);
      box-shadow: 0 24px 60px rgba(4, 8, 24, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      color: #F8FAFF;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .gp-hud-v2-dialog-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(40, 55, 107, 0.8);
      padding-bottom: 10px;
      font-weight: 800;
      font-size: 15px;
    }
    .gp-hud-v2-dialog-body {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .gp-hud-v2-dialog-body > * {
      width: 100%;
      max-width: none !important;
      justify-content: center;
    }
    .gp-hud-v2-done {
      width: 100%;
      height: 36px;
      border-radius: 11px;
      border: none;
      background: linear-gradient(135deg, #2BE4FF 0%, #1D6EFF 100%);
      color: #070B1E;
      font-weight: 800;
      font-size: 12px;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(8, 188, 235, 0.35);
    }
    .gp-hud-v2-spacer {
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
    }
    @media (min-aspect-ratio: 1/1) {
      body[data-hud-orientation="portrait"] .gp-hud-v2-stage-constrained {
        width: min(100vw, 56.25dvh, 460px) !important;
        max-width: 460px !important;
        height: 100dvh !important;
        margin: 0 auto !important;
        border-left: 1px solid rgba(40, 55, 107, 0.55);
        border-right: 1px solid rgba(40, 55, 107, 0.55);
      }
      body[data-hud-orientation="landscape"] .gp-hud-v2-stage-constrained {
        width: 100% !important;
        max-width: 100% !important;
        height: 100dvh !important;
      }
    }
    @media (max-aspect-ratio: 1/1) {
      body[data-hud-orientation="portrait"] .gp-hud-v2-stage-constrained {
        width: 100vw !important;
        max-width: 100vw !important;
        height: 100dvh !important;
      }
      body[data-hud-orientation="landscape"] .gp-hud-v2-stage-constrained {
        width: 100vw !important;
        max-width: 100vw !important;
        height: min(100dvh, 62vw) !important;
        margin: auto 0 !important;
        border-top: 1px solid rgba(40, 55, 107, 0.55);
        border-bottom: 1px solid rgba(40, 55, 107, 0.55);
      }
    }
    main {
      padding-top: 0 !important;
    }
    body[data-hud-v2="active"] {
      overflow-x: hidden;
      max-width: 100vw;
    }
    body[data-hud-v2="active"] main {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100dvh;
      overflow: hidden;
    }
    body[data-hud-v2="active"] #canvasWrapper {
      height: 100dvh;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Non-destructive Standardized Game HUD v2 host for standalone HTML/Canvas/Isometric games.
 * Reparents real DOM nodes (zero cloning) so all existing event listeners continue working.
 */
export function mountDomStandardHud(opts: DomStandardHudOptions): () => void {
  if (typeof document === 'undefined' || document.getElementById(ROOT_ID)) {
    return () => {};
  }

  ensureStyles();
  document.body.setAttribute('data-hud-v2', 'active');

  const feedBridge: FeedEmbedBridgeHandle | null = isFeedEmbedMode()
    ? mountFeedEmbedBridge({
        gameId: opts.gameId,
        targetElement: document.documentElement,
        capabilities: ['engage', 'mute', 'insets'],
        onEngagedChange: (engaged) => {
          const hudRoot = document.getElementById(ROOT_ID);
          if (hudRoot) hudRoot.hidden = !engaged;
          window.dispatchEvent(
            new CustomEvent('gp:feed-engaged-change', { detail: { engaged } })
          );
        },
      })
    : null;

  const policy = opts.orientationPolicy ?? getGameOrientationPolicy(opts.gameId);
  let orientation: HudOrientation = resolveDefaultOrientation(
    policy,
    window.innerWidth,
    window.innerHeight
  );
  document.body.setAttribute('data-hud-orientation', orientation);

  const stageEl = opts.stageSelector
    ? document.querySelector<HTMLElement>(opts.stageSelector)
    : document.getElementById('canvasWrapper');
  if (stageEl) {
    stageEl.classList.add('gp-hud-v2-stage-constrained');
  }

  const root = document.createElement('div');
  root.id = ROOT_ID;
  if (feedBridge) {
    root.hidden = true;
  }

  // Detect back URL before hiding legacy header
  let backHref = opts.backHref ?? '/';
  if (!opts.backHref) {
    const legacyBack = document.querySelector<HTMLAnchorElement>('header a[href]');
    if (legacyBack?.getAttribute('href')) {
      backHref = legacyBack.getAttribute('href')!;
    }
  }

  // Top Micro-HUD bar
  const topBar = document.createElement('div');
  topBar.className = 'gp-hud-v2-top';

  const infoBtn = document.createElement('button');
  infoBtn.type = 'button';
  infoBtn.className = 'gp-hud-v2-circle';
  infoBtn.setAttribute('aria-expanded', 'false');
  infoBtn.setAttribute('aria-label', 'Show game controls');
  infoBtn.title = 'Game info & controls';
  infoBtn.innerHTML = INFO_SVG;

  const scoreCapsule = document.createElement('div');
  scoreCapsule.className = 'gp-hud-v2-score';

  const makeMetricMirror = (label: string, selector: string, isAccent = false) => {
    const source = document.querySelector<HTMLElement>(selector);
    if (!source) return null;
    const wrap = document.createElement('div');
    wrap.className = 'gp-hud-v2-metric';
    const lbl = document.createElement('span');
    lbl.className = 'gp-hud-v2-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = `gp-hud-v2-val${isAccent ? ' is-accent' : ''}`;
    val.textContent = (source.textContent || '0').trim() || '0';
    wrap.append(lbl, val);

    const observer = new MutationObserver(() => {
      val.textContent = (source.textContent || '0').trim() || '0';
    });
    observer.observe(source, { childList: true, characterData: true, subtree: true });
    return { wrap, observer };
  };

  const observers: MutationObserver[] = [];
  const primaryMirror = opts.primaryMetric
    ? makeMetricMirror(opts.primaryMetric.label, opts.primaryMetric.selector, false)
    : null;
  const secondaryMirror = opts.secondaryMetric
    ? makeMetricMirror(opts.secondaryMetric.label, opts.secondaryMetric.selector, true)
    : null;

  if (primaryMirror) {
    scoreCapsule.appendChild(primaryMirror.wrap);
    observers.push(primaryMirror.observer);
  }
  if (primaryMirror && secondaryMirror) {
    const div = document.createElement('span');
    div.className = 'gp-hud-v2-divider';
    div.setAttribute('aria-hidden', 'true');
    scoreCapsule.appendChild(div);
  }
  if (secondaryMirror) {
    scoreCapsule.appendChild(secondaryMirror.wrap);
    observers.push(secondaryMirror.observer);
  }
  if (!primaryMirror && !secondaryMirror) {
    scoreCapsule.style.visibility = 'hidden';
  }

  // Collapsible `i` Control Bar
  const menuBar = document.createElement('div');
  menuBar.className = 'gp-hud-v2-bar';
  menuBar.setAttribute('role', 'toolbar');
  menuBar.setAttribute('aria-label', 'Game controls menu');
  menuBar.hidden = true;

  const exitLink = document.createElement('a');
  exitLink.href = resolveAppHref(backHref);
  exitLink.className = 'gp-hud-v2-chip is-exit';
  exitLink.setAttribute('aria-label', 'Exit to hub');
  exitLink.innerHTML = `${EXIT_SVG}<span>Exit</span>`;
  if (feedBridge) {
    exitLink.addEventListener('click', (e) => {
      e.preventDefault();
      feedBridge.requestExitToFeed();
    });
  }
  menuBar.appendChild(exitLink);

  let layoutBtn: HTMLButtonElement | null = null;
  if (opts.allowOrientationSwitch !== false) {
    layoutBtn = document.createElement('button');
    layoutBtn.type = 'button';
    layoutBtn.className = 'gp-hud-v2-chip is-layout';
    const syncLayoutBtn = () => {
      if (!layoutBtn) return;
      const toLandscape = orientation === 'portrait';
      layoutBtn.innerHTML = `${toLandscape ? MONITOR_SVG : PHONE_SVG}<span>${toLandscape ? 'Landscape' : 'Portrait'}</span>`;
      layoutBtn.setAttribute('aria-label', `Switch to ${toLandscape ? 'landscape' : 'portrait'} layout`);
    };
    syncLayoutBtn();
    layoutBtn.addEventListener('click', () => {
      orientation = orientation === 'portrait' ? 'landscape' : 'portrait';
      document.body.setAttribute('data-hud-orientation', orientation);
      syncLayoutBtn();
      if (document.fullscreenElement) {
        (screen.orientation as { lock?: (o: string) => Promise<void> })
          ?.lock?.(orientation)
          .catch(() => {});
      }
      window.dispatchEvent(
        new CustomEvent('gp:hud-orientation-change', { detail: { orientation } })
      );
      window.dispatchEvent(new Event('resize'));
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    });
    menuBar.appendChild(layoutBtn);
  }

  // Track reparented nodes for teardown safety
  const movedNodes: Array<{ node: Node; parent: Node; nextSibling: Node | null }> = [];
  const reparent = (target: HTMLElement, selector: string) => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el || !el.parentNode) return false;
    movedNodes.push({ node: el, parent: el.parentNode, nextSibling: el.nextSibling });
    target.appendChild(el);
    return true;
  };

  for (const sel of opts.menuSelectors ?? []) {
    reparent(menuBar, sel);
  }

  if (opts.statusSelector) {
    const statusSrc = document.querySelector<HTMLElement>(opts.statusSelector);
    if (statusSrc) {
      const statusEl = document.createElement('span');
      statusEl.className = 'gp-hud-v2-status';
      statusEl.textContent = (statusSrc.textContent || '').trim();
      const obs = new MutationObserver(() => {
        statusEl.textContent = (statusSrc.textContent || '').trim();
      });
      obs.observe(statusSrc, { childList: true, characterData: true, subtree: true });
      observers.push(obs);
      menuBar.appendChild(statusEl);
    }
  }

  // Settings Modal (only shown when game has settings elements)
  const backdrop = document.createElement('div');
  backdrop.className = 'gp-hud-v2-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'gp-hud-v2-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Game Settings');

  const dHdr = document.createElement('div');
  dHdr.className = 'gp-hud-v2-dialog-hdr';
  const dTitle = document.createElement('span');
  dTitle.textContent = 'Settings';
  const dClose = document.createElement('button');
  dClose.type = 'button';
  dClose.className = 'gp-hud-v2-close';
  dClose.setAttribute('aria-label', 'Close settings');
  dClose.innerHTML = CLOSE_SVG;
  dHdr.append(dTitle, dClose);

  const dBody = document.createElement('div');
  dBody.className = 'gp-hud-v2-dialog-body';
  let settingsCount = 0;
  for (const sel of opts.settingsSelectors ?? []) {
    if (reparent(dBody, sel)) settingsCount += 1;
  }

  const dDone = document.createElement('button');
  dDone.type = 'button';
  dDone.className = 'gp-hud-v2-done';
  dDone.textContent = 'Done';
  dialog.append(dHdr, dBody, dDone);
  backdrop.appendChild(dialog);

  let menuOpen = false;
  let settingsOpen = false;

  const setMenuOpen = (open: boolean) => {
    menuOpen = open;
    menuBar.hidden = !open;
    infoBtn.setAttribute('aria-expanded', String(open));
    infoBtn.setAttribute('aria-label', open ? 'Hide game controls' : 'Show game controls');
    infoBtn.innerHTML = open ? CLOSE_SVG : INFO_SVG;
  };

  const setSettingsOpen = (open: boolean) => {
    settingsOpen = open;
    backdrop.hidden = !open;
    if (open) setMenuOpen(false);
  };

  infoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenuOpen(!menuOpen);
  });

  let rightSlot: HTMLElement;
  if (settingsCount > 0) {
    const gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.className = 'gp-hud-v2-circle';
    gearBtn.setAttribute('aria-label', 'Game settings');
    gearBtn.title = 'Game Settings';
    gearBtn.innerHTML = GEAR_SVG;
    gearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setSettingsOpen(true);
    });
    rightSlot = gearBtn;
  } else {
    const spacer = document.createElement('div');
    spacer.className = 'gp-hud-v2-spacer';
    rightSlot = spacer;
  }

  dClose.addEventListener('click', () => setSettingsOpen(false));
  dDone.addEventListener('click', () => setSettingsOpen(false));
  backdrop.addEventListener('pointerdown', (e) => {
    if (e.target === backdrop) setSettingsOpen(false);
  });

  topBar.append(infoBtn, scoreCapsule, rightSlot);
  root.append(topBar, menuBar);

  // Optional Tools Dock (only created when active gameplay tools are passed)
  const dock = document.createElement('div');
  dock.className = 'gp-hud-v2-dock';
  let toolCount = 0;
  for (const sel of opts.toolSelectors ?? []) {
    if (reparent(dock, sel)) toolCount += 1;
  }
  if (toolCount > 0) {
    root.appendChild(dock);
  }

  root.appendChild(backdrop);
  document.body.appendChild(root);

  // Hide legacy headers/footers after reparenting so nothing inside them is lost
  const hiddenLegacy: HTMLElement[] = [];
  for (const sel of opts.hideLegacySelectors ?? ['header', 'footer']) {
    document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (!root.contains(el)) {
        el.classList.add('gp-hud-v2-legacy-hidden');
        hiddenLegacy.push(el);
      }
    });
  }

  const onOutsidePointerDown = (e: Event) => {
    if (!menuOpen) return;
    const target = e.target as Node | null;
    if (target && (menuBar.contains(target) || infoBtn.contains(target))) return;
    setMenuOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (settingsOpen) setSettingsOpen(false);
      else if (menuOpen) setMenuOpen(false);
    }
  };

  document.addEventListener('pointerdown', onOutsidePointerDown);
  window.addEventListener('keydown', onKeyDown);

  return () => {
    document.removeEventListener('pointerdown', onOutsidePointerDown);
    window.removeEventListener('keydown', onKeyDown);
    observers.forEach((o) => o.disconnect());
    for (const item of movedNodes.reverse()) {
      item.parent.insertBefore(item.node, item.nextSibling);
    }
    hiddenLegacy.forEach((el) => el.classList.remove('gp-hud-v2-legacy-hidden'));
    stageEl?.classList.remove('gp-hud-v2-stage-constrained');
    document.body.removeAttribute('data-hud-v2');
    document.body.removeAttribute('data-hud-orientation');
    feedBridge?.destroy();
    root.remove();
  };
}
