/**
 * Runtime dev-mode gate so internal AI benchmarking, bot memory inspection,
 * Watch-AI simulation, and raw PWA code-export tools stay intact in source
 * while remaining hidden from the public player-facing game UI.
 *
 * Enable via URL query `?dev=1` (or `localStorage.setItem('getaway_dev_mode', '1')`).
 */
export function isDevModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const devParam = params.get('dev');
    if (devParam === '1' || devParam === 'true') return true;
    if (devParam === '0' || devParam === 'false') return false;
    return window.localStorage.getItem('getaway_dev_mode') === '1';
  } catch {
    return false;
  }
}
