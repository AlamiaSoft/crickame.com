/**
 * Edge Worker & Durable Object Hub for Getaway (Bhabhi) on Cloudflare
 * Domain: getaway.gamepad.win
 * 
 * Features:
 * - Sub-15ms edge asset delivery via Cloudflare Assets
 * - Edge WebSocket Hibernation via GetawayHubDO for online multiplayer
 * - REST room matchmaking & previews (/api/public-matches, /api/rooms)
 * - Zero-CORS same-origin architecture
 */

import { RoomManager } from './server/roomManager';

export interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
  GETAWAY_HUB: DurableObjectNamespace;
}

const STATIC_ASSET_REGEX =
  /\.(js|css|svg|png|jpg|jpeg|gif|webp|ico|json|woff|woff2|ttf|eot|wasm|webmanifest)$/i;

export class GetawayHubDO implements DurableObject {
  private ctx: DurableObjectState;
  private env: Env;
  private roomManager: RoomManager;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.roomManager = new RoomManager();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // WebSocket upgrade for real-time presence & game tables
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    const corsHeaders: Record<string, string> = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Ongoing public matches
    if (pathname === '/api/public-matches') {
      return Response.json(
        {
          matches: this.roomManager.getOngoingPublicMatches(),
          serverTime: Date.now(),
        },
        { headers: corsHeaders }
      );
    }

    // Preview room by code
    if (pathname.startsWith('/api/rooms/')) {
      const code = pathname.slice('/api/rooms/'.length);
      const preview = this.roomManager.getRoomPreview(code);
      return Response.json(preview, { headers: corsHeaders });
    }

    // Create room
    if (pathname === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const created = this.roomManager.createRoom({
        hostClientId:
          typeof body.hostClientId === 'string' ? body.hostClientId : undefined,
        gameType: body.gameType === 'rung' ? 'rung' : 'getaway',
        rungVariant:
          body.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar',
        visibility: body.visibility === 'public' ? 'public' : 'private',
        maxPlayers: Number(body.maxPlayers),
        bootAmount: Number(body.bootAmount),
        difficulty: body.difficulty as any,
        rules: body.rules as any,
        speed: body.speed as any,
        paceSeconds: typeof body.paceSeconds === 'number' ? body.paceSeconds : undefined,
      });
      return Response.json(created, { status: 201, headers: corsHeaders });
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer
  ): Promise<void> {
    const text =
      typeof message === 'string'
        ? message
        : new TextDecoder().decode(message);
    this.roomManager.handleMessage(ws as any, text);
  }

  async webSocketClose(
    ws: WebSocket,
    _code: number,
    _reason: string,
    _wasClean: boolean
  ): Promise<void> {
    this.roomManager.handleDisconnect(ws as any);
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    this.roomManager.handleDisconnect(ws as any);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // 0. WebSocket upgrade for Realtime Multiplayer (/ws)
    if (
      pathname === '/ws' ||
      request.headers.get('Upgrade')?.toLowerCase() === 'websocket'
    ) {
      const id = env.GETAWAY_HUB.idFromName('global-hub');
      const stub = env.GETAWAY_HUB.get(id);
      return stub.fetch(request);
    }

    // 1. Health check endpoint
    if (pathname === '/api/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          game: 'getaway',
          multiplayer: true,
          serverTime: Date.now(),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // 2. Multiplayer REST API endpoints
    if (
      pathname === '/api/public-matches' ||
      pathname.startsWith('/api/rooms')
    ) {
      const id = env.GETAWAY_HUB.idFromName('global-hub');
      const stub = env.GETAWAY_HUB.get(id);
      return stub.fetch(request);
    }

    // 3. Direct static assets (bundle files, icons, manifests, sw)
    if (STATIC_ASSET_REGEX.test(pathname) || pathname === '/sw.js') {
      return env.ASSETS.fetch(request);
    }

    // 4. SPA Fallback: serve index.html for all app routes and query params
    const indexUrl = new URL('/index.html', request.url);
    const indexRes = await env.ASSETS.fetch(indexUrl.toString());

    const headers = new Headers(indexRes.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');

    return new Response(indexRes.body, {
      status: indexRes.status,
      statusText: indexRes.statusText,
      headers,
    });
  },
};
