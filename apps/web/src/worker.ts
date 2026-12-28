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
  ADMIN_KEY?: string;
}

const LABS_COOKIE_NAME = 'gp_labs_admin';
const DEFAULT_ADMIN_KEY = 'gamepad-admin-secret-2026';

export function isLabsPath(pathname: string): boolean {
  const lower = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    lower === '/labs' ||
    lower === '/labs.html' ||
    lower.startsWith('/labs/') ||
    lower === '/ui-sandbox' ||
    lower === '/ui-sandbox.html' ||
    lower.startsWith('/ui-sandbox/')
  );
}

function isLocalHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  );
}

function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function checkLabsAccess(
  request: Request,
  env?: Partial<Env>
): { allowed: boolean; viaQuery?: boolean; cleanUrl?: string; cookieValue?: string } {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  if (isLocalHost(host)) {
    return { allowed: true };
  }

  const expectedKey = (env?.ADMIN_KEY || DEFAULT_ADMIN_KEY).trim();
  if (!expectedKey) {
    return { allowed: false };
  }

  // 1. Header check (X-Admin-Key or Authorization: Bearer <key>)
  const headerKey = request.headers.get('X-Admin-Key')?.trim();
  if (headerKey && headerKey === expectedKey) {
    return { allowed: true };
  }
  const authHeader = request.headers.get('Authorization')?.trim();
  if (authHeader?.startsWith('Bearer ') && authHeader.slice(7).trim() === expectedKey) {
    return { allowed: true };
  }

  // 2. HttpOnly admin session cookie
  const cookieVal = readCookie(request.headers.get('Cookie'), LABS_COOKIE_NAME);
  if (cookieVal && cookieVal === expectedKey) {
    return { allowed: true };
  }

  // 3. Admin launcher handoff query param (?admin_key=<key>) -> mint HttpOnly cookie & strip from URL
  const queryKey = url.searchParams.get('admin_key')?.trim();
  if (queryKey && queryKey === expectedKey) {
    const clean = new URL(request.url);
    clean.searchParams.delete('admin_key');
    return {
      allowed: true,
      viaQuery: true,
      cleanUrl: clean.toString(),
      cookieValue: expectedKey
    };
  }

  return { allowed: false };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    const pathname = url.pathname;

    // 0a. Restrict /labs and /ui-sandbox to localhost or authenticated Admin only (no public access)
    if (isLabsPath(pathname)) {
      const access = checkLabsAccess(request, env);
      if (!access.allowed) {
        const notFoundUrl = new URL('/404.html', request.url);
        const notFoundRes = await env.ASSETS.fetch(notFoundUrl.toString());
        const notFoundHeaders = new Headers(notFoundRes.headers);
        notFoundHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
        notFoundHeaders.set('Cache-Control', 'no-store');
        return new Response(notFoundRes.body, {
          status: 404,
          statusText: 'Not Found',
          headers: notFoundHeaders
        });
      }
      if (access.viaQuery && access.cleanUrl && access.cookieValue) {
        const headers = new Headers();
        headers.set('Location', access.cleanUrl);
        headers.set('Cache-Control', 'no-store');
        headers.set(
          'Set-Cookie',
          `${LABS_COOKIE_NAME}=${encodeURIComponent(access.cookieValue)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800`
        );
        return new Response(null, { status: 302, headers });
      }
    }

    // 0b. Dynamic /ads.txt managed from Admin Console (falls back to static /ads.txt)
    if (pathname === '/ads.txt') {
      const targetApiOrigin = (host.includes('staging') || host.includes('gamepad-staging'))
        ? 'https://staging-api.gamepad.win'
        : 'https://api.gamepad.win';
      try {
        const res = await fetch(`${targetApiOrigin}/api/config/ads.txt`, {
          headers: { Accept: 'text/plain' }
        });
        if (res.ok) {
          const text = await res.text();
          return new Response(text, {
            status: 200,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'public, max-age=60'
            }
          });
        }
      } catch {
        // Fallback to static asset below
      }
      return env.ASSETS.fetch(request);
    }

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
      // 1a. Static Assets pass-through on apex (images, fonts, scripts, stylesheets, manifests)
      if (isStaticAssetPath(pathname)) {
        return env.ASSETS.fetch(request);
      }

      // 1b. Landing Showcase Page
      if (pathname === '/' || pathname === '' || pathname === '/landing' || pathname === '/landing.html') {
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

      // 1c. Legal & Compliance Pages on Apex
      if (pathname === '/privacy' || pathname === '/privacy.html') {
        const privUrl = new URL('/privacy.html', request.url);
        return env.ASSETS.fetch(privUrl.toString());
      }
      if (pathname === '/terms' || pathname === '/terms.html') {
        const termsUrl = new URL('/terms.html', request.url);
        return env.ASSETS.fetch(termsUrl.toString());
      }

      // 1d. Any other platform route, game route, or app screen requested on apex
      // redirects immediately to the dedicated gaming platform on play.gamepad.win
      const targetPath = (pathname === '/play' || pathname === '/play.html') ? '/' : pathname;
      return Response.redirect(`https://play.gamepad.win${targetPath}${url.search}`, 302);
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

    // 2b. Drop-in Game Cartridge host (/games/<slug>/*) with auto-injected bridge & zero-deploy R2 fallback
    const targetApiOrigin = (host.includes('staging') || host.includes('gamepad-staging'))
      ? 'https://staging-api.gamepad.win'
      : 'https://api.gamepad.win';
    const bareCartridgeMatch = /^\/games\/([a-z0-9_-]+)$/i.exec(pathname);
    if (bareCartridgeMatch) {
      return Response.redirect(new URL(`${pathname}/${url.search}`, request.url).toString(), 302);
    }
    const cartridgeHtmlMatch = /^\/games\/([a-z0-9_-]+)\/(?:index\.html)?$/i.exec(pathname);
    if (cartridgeHtmlMatch) {
      const slug = cartridgeHtmlMatch[1]!.toLowerCase();
      const cartridgeUrl = new URL(`/games/${slug}/index.html`, request.url);
      const res = await env.ASSETS.fetch(cartridgeUrl.toString());
      if (res.status === 200) {
        const rawHtml = await res.text();
        const bridgeTag = `<script src="/kit/gamepad-cartridge-bridge.js" data-game-id="${slug}"></script>`;
        const html = rawHtml.includes('gamepad-cartridge-bridge.js')
          ? rawHtml
          : rawHtml.includes('</head>')
            ? rawHtml.replace('</head>', `  ${bridgeTag}\n</head>`)
            : `${rawHtml}\n${bridgeTag}`;
        const headers = new Headers(res.headers);
        headers.set('Content-Type', 'text/html; charset=utf-8');
        headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
        return new Response(html, { status: 200, headers });
      }
      if (res.status === 404) {
        return fetch(`${targetApiOrigin}/api/cartridges/serve/${encodeURIComponent(slug)}/index.html`, {
          headers: { Accept: 'text/html' },
        });
      }
      return res;
    }
    const cartridgeAssetMatch = /^\/games\/([a-z0-9_-]+)\/(.+)$/i.exec(pathname);
    if (cartridgeAssetMatch) {
      const staticRes = await env.ASSETS.fetch(request);
      if (staticRes.status !== 404) return staticRes;
      const slug = cartridgeAssetMatch[1]!.toLowerCase();
      const rest = cartridgeAssetMatch[2]!;
      return fetch(`${targetApiOrigin}/api/cartridges/serve/${encodeURIComponent(slug)}/${rest}`);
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
