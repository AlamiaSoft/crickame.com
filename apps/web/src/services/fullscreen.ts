/**
 * GamePad Standardized Fullscreen Service
 *
 * Provides one consistent Fullscreen experience across all Play Platform games:
 * - Native Fullscreen API (`requestFullscreen`, `webkitRequestFullscreen`, `msRequestFullscreen`)
 * - Graceful iOS Safari / embedded WebView immersive fallback (`.gp-pseudo-fullscreen`)
 * - Synchronized button icon (`fullscreen` ↔ `fullscreen_exit`), `aria-pressed`, `aria-label`
 * - Safe `F` keyboard shortcut (skips inputs and letter-typing games like Word Ladder & Piano)
 * - Smart category back-link resolver for `<gamepad-header variant="arena">`
 */

export const FULLSCREEN_CHANGE_EVENT = 'gamepad:fullscreen-change';
export const PSEUDO_FULLSCREEN_CLASS = 'gp-pseudo-fullscreen';

type VendorDocument = Document & {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

type VendorElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

const HOTKEY_EXCLUDED_SEGMENTS = ['/word-ladder', '/piano'];

let activeHotkeyCleanup: (() => void) | null = null;

function dispatchFullscreenEvent(active: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(FULLSCREEN_CHANGE_EVENT, { detail: { active } }));
}

export function isNativeFullscreenSupported(targetEl?: HTMLElement | null): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  const el = (targetEl || document.documentElement) as VendorElement | null;
  if (!el) return false;
  const hasMethod = Boolean(
    typeof el.requestFullscreen === 'function' ||
      typeof el.webkitRequestFullscreen === 'function' ||
      typeof el.msRequestFullscreen === 'function'
  );
  if (!hasMethod) return false;
  if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) {
    return false;
  }
  return true;
}

export function isNativeFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement);
}

export function isPseudoFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains(PSEUDO_FULLSCREEN_CLASS);
}

export function isFullscreenActive(): boolean {
  return isNativeFullscreenActive() || isPseudoFullscreenActive();
}

export function setPseudoFullscreen(active: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle(PSEUDO_FULLSCREEN_CLASS, active);
  document.body?.classList.toggle(PSEUDO_FULLSCREEN_CLASS, active);
  if (active && typeof window !== 'undefined') {
    try {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      window.scrollTo(0, 0);
    }
  }
  dispatchFullscreenEvent(isFullscreenActive());
}

export async function enterFullscreen(targetEl?: HTMLElement | null): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const el = (targetEl || document.documentElement) as VendorElement;

  if (isNativeFullscreenSupported(el)) {
    try {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
      } else if (typeof el.msRequestFullscreen === 'function') {
        await el.msRequestFullscreen();
      }
      if (isNativeFullscreenActive()) {
        dispatchFullscreenEvent(true);
        return true;
      }
    } catch {
      // Fall through cleanly to pseudo-fullscreen (common on iOS Safari, iframes, or automated heads)
    }
  }

  setPseudoFullscreen(true);
  return true;
}

export async function exitFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as VendorDocument;

  if (isNativeFullscreenActive()) {
    try {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      } else if (typeof doc.msExitFullscreen === 'function') {
        await doc.msExitFullscreen();
      }
    } catch {
      // ignore exit errors
    }
  }

  if (isPseudoFullscreenActive()) {
    setPseudoFullscreen(false);
  } else {
    dispatchFullscreenEvent(isFullscreenActive());
  }
}

export async function toggleFullscreen(targetEl?: HTMLElement | null): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitFullscreen();
    return false;
  }
  return enterFullscreen(targetEl);
}

export function onFullscreenChange(cb: (active: boolean) => void): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }
  const handler = () => cb(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  document.addEventListener('msfullscreenchange', handler);
  window.addEventListener(FULLSCREEN_CHANGE_EVENT, handler);

  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
    document.removeEventListener('msfullscreenchange', handler);
    window.removeEventListener(FULLSCREEN_CHANGE_EVENT, handler);
  };
}

export function isFullscreenHotkeyDisabledForPath(pathname?: string): boolean {
  const path = (
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  )
    .toLowerCase()
    .replace(/\.html$/, '');
  return HOTKEY_EXCLUDED_SEGMENTS.some((seg) => path === seg || path.endsWith(seg));
}

export interface BindFullscreenOptions {
  targetEl?: HTMLElement | null;
  iconEl?: HTMLElement | null;
  enableHotkey?: boolean;
  onToggle?: (active: boolean) => void;
}

export function bindFullscreenButton(
  btn: HTMLElement | null,
  options: BindFullscreenOptions = {}
): () => void {
  if (!btn) return () => {};

  const targetEl = options.targetEl || (typeof document !== 'undefined' ? document.documentElement : null);
  const iconEl = options.iconEl ?? btn.querySelector<HTMLElement>('.material-symbols-outlined');
  const hotkeyEnabled = options.enableHotkey !== false && !isFullscreenHotkeyDisabledForPath();

  const syncUi = (active: boolean) => {
    if (iconEl) {
      iconEl.textContent = active ? 'fullscreen_exit' : 'fullscreen';
    }
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? 'Exit Fullscreen' : 'Enter Fullscreen');
    btn.setAttribute(
      'title',
      active
        ? hotkeyEnabled
          ? 'Exit Fullscreen (F)'
          : 'Exit Fullscreen'
        : hotkeyEnabled
          ? 'Fullscreen (F)'
          : 'Fullscreen'
    );
    btn.classList.toggle('gp-fs-active', active);
  };

  syncUi(isFullscreenActive());

  const onClick = (ev: MouseEvent) => {
    ev.stopPropagation();
    void toggleFullscreen(targetEl).then((active) => {
      syncUi(active);
      options.onToggle?.(active);
    });
  };

  btn.addEventListener('click', onClick);
  const unsub = onFullscreenChange((active) => {
    syncUi(active);
  });

  const cleanupHotkey = hotkeyEnabled ? bindFullscreenHotkey(targetEl) : () => {};

  return () => {
    btn.removeEventListener('click', onClick);
    unsub();
    cleanupHotkey();
  };
}

export function bindFullscreenHotkey(targetEl?: HTMLElement | null): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  // Ensure only one page-level fullscreen hotkey listener is active at a time
  if (activeHotkeyCleanup) {
    activeHotkeyCleanup();
    activeHotkeyCleanup = null;
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;

    // Escape exits pseudo-fullscreen cleanly (native fullscreen handles Escape automatically)
    if (e.key === 'Escape' && isPseudoFullscreenActive()) {
      void exitFullscreen();
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== 'f' && e.key !== 'F') return;
    if (isFullscreenHotkeyDisabledForPath()) return;

    const target = e.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return;
      }
    }

    e.preventDefault();
    void toggleFullscreen(targetEl || document.documentElement);
  };

  window.addEventListener('keydown', onKeyDown);

  const cleanup = () => {
    window.removeEventListener('keydown', onKeyDown);
    if (activeHotkeyCleanup === cleanup) {
      activeHotkeyCleanup = null;
    }
  };
  activeHotkeyCleanup = cleanup;
  return cleanup;
}

/**
 * Resolves the appropriate parent category hub for an arena route's Back button.
 * Keeps players inside their chosen hub (`/puzzles`, `/arcade`, `/cards`, `/kids`)
 * instead of dumping them back to `/` on every game exit.
 */
export function resolveSmartBackHref(pathname?: string): string {
  const raw = (pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .toLowerCase()
    .replace(/\.html$/, '')
    .replace(/\/+$/, '') || '/';

  if (
    raw.startsWith('/kids/') ||
    ['/number-steps', '/piano', '/bubbles', '/learn', '/rhymes', '/alphabet', '/numbers'].includes(raw)
  ) {
    return '/kids';
  }

  if (
    raw.startsWith('/arcade/') ||
    ['/brickit', '/galaxy-invaders', '/cosmic-dash', '/hellfire-rider', '/hellfire', '/prism-break', '/stack-snap', '/ramp-runner', '/ricochet-heist', '/solo-pocket', '/ring-out', '/pac-quest', '/aqua-arcade', '/eight-ball-legend', '/8-ball-legend', '/rhythm-wrecking-ball', '/element-sling', '/ricochet-vault', '/orbit-cannon'].includes(raw)
  ) {
    return '/arcade';
  }

  if (
    raw.startsWith('/cards/') ||
    ['/bhaabi', '/card-table', '/getaway'].includes(raw)
  ) {
    return '/cards';
  }

  if (
    raw.startsWith('/puzzles/') ||
    [
      '/gridlock',
      '/daily-flip',
      '/target-six',
      '/word-ladder',
      '/codebreak',
      '/floodit',
      '/sweepit',
      '/minefield',
      '/merge-rush',
      '/circuit-run',
      '/courtyard-craft',
      '/domino-spark',
      '/orbitlink',
      '/critterlink',
    ].includes(raw)
  ) {
    return '/puzzles';
  }

  return '/';
}
