/**
 * Edge Router for GAMEPAD.win
 * 
 * Handles multi-host routing and security at Cloudflare Edge:
 * - gamepad.win (or www.gamepad.win) -> serves landing.html (Marketing Showcase)
 * - gamepad.win/play -> 302 redirect to https://play.gamepad.win/
 * - play.gamepad.win -> serves index.html (Gaming Platform & Hub)
 * - /bhaabi -> serves card-table.html (4-Player Arena)
 * - Enforces noindex, nofollow header on marketing and platform pages during preview review
 * - Passes through all static assets (JS, CSS, images, PWA manifests) with zero latency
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

    // 0. API Reverse Proxy for Play Subdomain & Local/Staging (/api/*)
    if (pathname.startsWith('/api/')) {
      const targetApiOrigin = (host.includes('staging') || host.includes('gamepad-staging'))
        ? 'https://staging-api.gamepad.win'
        : 'https://api.gamepad.win';
      const apiUrl = new URL(request.url);
      apiUrl.protocol = 'https:';
      apiUrl.host = new URL(targetApiOrigin).host;
      apiUrl.port = '';
      return fetch(new Request(apiUrl.toString(), request));
    }

    // 1. Apex Marketing Domain (gamepad.win, www.gamepad.win)
    if (host === 'gamepad.win' || host === 'www.gamepad.win') {
      // Redirect /play to dedicated play.gamepad.win subdomain
      if (pathname === '/play' || pathname === '/play.html') {
        return Response.redirect('https://play.gamepad.win/', 302);
      }

      if (pathname === '/' || pathname === '') {
        const landingUrl = new URL('/landing.html', request.url);
        const res = await env.ASSETS.fetch(landingUrl.toString());
        const headers = new Headers(res.headers);
        headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
        return new Response(res.body, {
          status: res.status,
          statusText: res.statusText,
          headers
        });
      }
    }

    // 2. Play Subdomain (play.gamepad.win)
    if (host === 'play.gamepad.win') {
      if (pathname === '/' || pathname === '') {
        const indexUrl = new URL('/index.html', request.url);
        const res = await env.ASSETS.fetch(indexUrl.toString());
        const headers = new Headers(res.headers);
        headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
        return new Response(res.body, {
          status: res.status,
          statusText: res.statusText,
          headers
        });
      }
    }

    // 3. Clean alias for Bhaabi arena
    if (pathname === '/bhaabi') {
      const res = await env.ASSETS.fetch(new URL('/card-table.html', request.url).toString());
      const headers = new Headers(res.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers
      });
    }

    // 3b. Canonical 301 redirect for legacy /card-table and /card-table.html -> /bhaabi
    if (pathname === '/card-table' || pathname === '/card-table.html') {
      const targetUrl = new URL('/bhaabi', request.url);
      targetUrl.search = url.search;
      return Response.redirect(targetUrl.toString(), 301);
    }

    // 4. Default: pass-through to Cloudflare static assets with indexing protection header
    const res = await env.ASSETS.fetch(request);
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      const headers = new Headers(res.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers
      });
    }

    return res;
  }
};
