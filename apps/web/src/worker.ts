/**
 * Edge Router for GAMEPAD.win
 * 
 * Handles multi-host routing, clean URL resolution, and security at Cloudflare Edge:
 * - gamepad.win (or www.gamepad.win) -> serves landing.html (Marketing Showcase)
 * - gamepad.win/play -> 302 redirect to https://play.gamepad.win/
 * - play.gamepad.win -> serves index.html (Gaming Platform Hub)
 * - Clean canonical game routes (/puzzles/merge-rush, /cards/bhaabi, /puzzles/gridlock, etc.)
 * - Unmatched paths -> serves branded 404.html with status 404
 * - Passes through all static assets (JS, CSS, images, PWA manifests) with zero latency
 * - Enforces noindex, nofollow header on marketing and platform pages during preview review
 */

import { resolveHtmlFileForPath, isStaticAssetPath } from './routes';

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

    // 3. Static Assets pass-through (images, fonts, scripts, stylesheets, manifests)
    if (isStaticAssetPath(pathname)) {
      return env.ASSETS.fetch(request);
    }

    // 4. Resolve clean path via Platform Route Map
    const resolvedHtml = resolveHtmlFileForPath(pathname);
    if (resolvedHtml) {
      const assetUrl = new URL('/' + resolvedHtml, request.url);
      assetUrl.search = url.search;
      const res = await env.ASSETS.fetch(assetUrl.toString());
      const headers = new Headers(res.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers
      });
    }

    // 5. 404 Not Found fallback for any unmatched non-asset route
    const notFoundUrl = new URL('/404.html', request.url);
    const notFoundRes = await env.ASSETS.fetch(notFoundUrl.toString());
    const notFoundHeaders = new Headers(notFoundRes.headers);
    notFoundHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return new Response(notFoundRes.body, {
      status: 404,
      statusText: 'Not Found',
      headers: notFoundHeaders
    });
  }
};
