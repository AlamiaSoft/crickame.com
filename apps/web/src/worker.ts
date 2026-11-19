/**
 * Edge Router for GAMEPAD.win
 * 
 * Handles multi-host routing at Cloudflare Edge:
 * - gamepad.win (or www.gamepad.win) -> serves landing.html (Marketing & Legal Showcase)
 * - play.gamepad.win -> serves index.html (Gaming Platform & Hub)
 * - /bhaabi -> serves card-table.html
 * - all other static assets (JS, CSS, images, PWA manifests, privacy.html, terms.html) are served directly
 */

export interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    const pathname = url.pathname;

    // 1. Apex Marketing Domain (gamepad.win, www.gamepad.win)
    if (host === 'gamepad.win' || host === 'www.gamepad.win') {
      if (pathname === '/' || pathname === '') {
        const landingUrl = new URL('/landing.html', request.url);
        return env.ASSETS.fetch(landingUrl.toString());
      }
    }

    // 2. Play Subdomain (play.gamepad.win)
    if (host === 'play.gamepad.win') {
      if (pathname === '/' || pathname === '') {
        const indexUrl = new URL('/index.html', request.url);
        return env.ASSETS.fetch(indexUrl.toString());
      }
    }

    // 3. Clean alias for Bhaabi arena
    if (pathname === '/bhaabi') {
      return env.ASSETS.fetch(new URL('/card-table.html', request.url).toString());
    }

    // 4. Default: pass-through to Cloudflare static assets
    return env.ASSETS.fetch(request);
  }
};
