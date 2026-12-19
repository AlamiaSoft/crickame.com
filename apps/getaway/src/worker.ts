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
import { ClubStore } from './server/clubStore';
import { GridStore } from './server/gridStore';

export interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
  GETAWAY_HUB: DurableObjectNamespace;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PRICE_CLUB_HOST_MONTHLY?: string;
  STRIPE_PRICE_CLUB_HOST_ANNUAL?: string;
}

const STATIC_ASSET_REGEX =
  /\.(js|css|svg|png|jpg|jpeg|gif|webp|ico|json|woff|woff2|ttf|eot|wasm|webmanifest)$/i;

export class GetawayHubDO implements DurableObject {
  private ctx: DurableObjectState;
  private env: Env;
  private roomManager: RoomManager;
  private clubStore: ClubStore;
  private gridStore: GridStore;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.roomManager = new RoomManager();
    this.clubStore = new ClubStore();
    this.gridStore = new GridStore();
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

    const origin = request.headers.get('Origin') || url.origin;
    const corsHeaders: Record<string, string> = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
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

    // Private Clubs API
    if (pathname === '/api/clubs' && request.method === 'GET') {
      const clientId = url.searchParams.get('clientId') || undefined;
      return Response.json(
        { clubs: this.clubStore.listClubs(clientId), serverTime: Date.now() },
        { headers: corsHeaders }
      );
    }
    if (pathname === '/api/clubs' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.clubStore.createClub(body as any);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ club: result.club }, { status: 201, headers: corsHeaders });
    }
    if (pathname.startsWith('/api/clubs/')) {
      const segments = pathname.slice('/api/clubs/'.length).split('/').filter(Boolean);
      const code = segments[0] || '';
      const sub = segments[1] || '';
      if (!sub && request.method === 'GET') {
        const club = this.clubStore.getClub(code);
        if (!club) return Response.json({ error: 'CLUB_NOT_FOUND' }, { status: 404, headers: corsHeaders });
        return Response.json({ club }, { headers: corsHeaders });
      }
      if (sub === 'join' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const result = this.clubStore.joinClub(code, body.clientId, body.playerName);
        if ('error' in result) {
          return Response.json(
            { error: result.error },
            { status: result.error === 'CLUB_NOT_FOUND' ? 404 : 400, headers: corsHeaders }
          );
        }
        return Response.json({ club: result.club }, { headers: corsHeaders });
      }
      if (sub === 'room' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const club = this.clubStore.setActiveRoom(
          code,
          typeof body.roomCode === 'string' ? body.roomCode : null
        );
        if (!club) return Response.json({ error: 'CLUB_NOT_FOUND' }, { status: 404, headers: corsHeaders });
        return Response.json({ club }, { headers: corsHeaders });
      }
      if (sub === 'results' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const result = this.clubStore.recordClubResult(code, body as any);
        if ('error' in result) {
          return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
        }
        return Response.json({ club: result.club }, { headers: corsHeaders });
      }
    }

    // Knockout Tournaments API
    if (pathname === '/api/tournaments' && request.method === 'GET') {
      return Response.json(
        { tournaments: this.clubStore.listTournaments(), serverTime: Date.now() },
        { headers: corsHeaders }
      );
    }
    if (pathname === '/api/tournaments' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.clubStore.createTournament(body as any);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ tournament: result.tournament }, { status: 201, headers: corsHeaders });
    }
    if (pathname.startsWith('/api/tournaments/') && request.method === 'POST') {
      const segments = pathname.slice('/api/tournaments/'.length).split('/').filter(Boolean);
      const id = segments[0] || '';
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      if (segments[1] === 'join') {
        const result = this.clubStore.joinTournament(id, body.clientId, body.playerName);
        if ('error' in result) {
          return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
        }
        return Response.json({ tournament: result.tournament }, { headers: corsHeaders });
      }
      if (segments[1] === 'matches' && segments[2] && segments[3] === 'result') {
        const result = this.clubStore.reportTournamentMatchResult(id, segments[2], body as any);
        if ('error' in result) {
          return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
        }
        return Response.json({ tournament: result.tournament }, { headers: corsHeaders });
      }
    }

    // Billing API
    if (pathname === '/api/billing/status' && request.method === 'GET') {
      const clientId = url.searchParams.get('clientId') || '';
      const stripeConfigured = Boolean((this.env.STRIPE_SECRET_KEY || '').trim());
      return Response.json(this.clubStore.getBillingStatus(clientId, stripeConfigured), {
        headers: corsHeaders,
      });
    }
    if (pathname === '/api/billing/checkout' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = await this.clubStore.createStripeCheckoutSession(
        {
          clientId: body.clientId,
          planId: body.planId,
          returnUrl: body.returnUrl,
        },
        {
          secretKey: this.env.STRIPE_SECRET_KEY,
          priceMonthly: this.env.STRIPE_PRICE_CLUB_HOST_MONTHLY,
          priceAnnual: this.env.STRIPE_PRICE_CLUB_HOST_ANNUAL,
          allowedOrigin: url.origin,
        }
      );
      if ('error' in result) {
        return Response.json(
          { error: result.error, stripeConfigured: result.stripeConfigured, message: result.message },
          { status: result.status, headers: corsHeaders }
        );
      }
      return Response.json(
        { ok: true, checkoutUrl: result.checkoutUrl, sessionId: result.sessionId },
        { headers: corsHeaders }
      );
    }
    if (pathname === '/api/billing/preview-trial' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.clubStore.setPreviewTrial(body.clientId, body.planId, body.active !== false);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ ok: true, entitlement: result.entitlement }, { headers: corsHeaders });
    }

    // Grid Masters API
    if (pathname === '/api/grid/puzzles' && request.method === 'GET') {
      const game = url.searchParams.get('game') || undefined;
      return Response.json(
        { puzzles: this.gridStore.listCustomPuzzles(game), serverTime: Date.now() },
        { headers: corsHeaders }
      );
    }
    if (pathname === '/api/grid/puzzles' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.gridStore.createCustomPuzzle(body as any);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ puzzle: result.puzzle }, { status: 201, headers: corsHeaders });
    }
    if (pathname.startsWith('/api/grid/puzzles/')) {
      const segments = pathname.slice('/api/grid/puzzles/'.length).split('/').filter(Boolean);
      const code = segments[0] || '';
      if (!segments[1] && request.method === 'GET') {
        const puzzle = this.gridStore.getCustomPuzzle(code);
        if (!puzzle) return Response.json({ error: 'PUZZLE_NOT_FOUND' }, { status: 404, headers: corsHeaders });
        return Response.json({ puzzle }, { headers: corsHeaders });
      }
      if (segments[1] === 'solve' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const puzzle = this.gridStore.recordCustomPuzzleSolve(code, body.moves, body.seconds);
        if (!puzzle) return Response.json({ error: 'PUZZLE_NOT_FOUND' }, { status: 404, headers: corsHeaders });
        return Response.json({ puzzle }, { headers: corsHeaders });
      }
    }
    if (pathname === '/api/grid/daily' && request.method === 'GET') {
      const dateUtc = url.searchParams.get('date') || undefined;
      return Response.json(
        { ...this.gridStore.getDailyLeaderboard(dateUtc), serverTime: Date.now() },
        { headers: corsHeaders }
      );
    }
    if (pathname === '/api/grid/daily' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.gridStore.recordDailyScore(body as any);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ dateUtc: result.dateUtc, entries: result.entries }, { headers: corsHeaders });
    }
    if (pathname === '/api/grid/challenges' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const result = this.gridStore.createChallenge(body as any);
      if ('error' in result) {
        return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
      }
      return Response.json({ challenge: result.challenge }, { status: 201, headers: corsHeaders });
    }
    if (pathname.startsWith('/api/grid/challenges/')) {
      const segments = pathname.slice('/api/grid/challenges/'.length).split('/').filter(Boolean);
      const code = segments[0] || '';
      if (!segments[1] && request.method === 'GET') {
        const challenge = this.gridStore.getChallenge(code);
        if (!challenge) return Response.json({ error: 'CHALLENGE_NOT_FOUND' }, { status: 404, headers: corsHeaders });
        return Response.json({ challenge }, { headers: corsHeaders });
      }
      if (segments[1] === 'attempt' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const result = this.gridStore.submitChallengeAttempt(code, body as any);
        if ('error' in result) {
          return Response.json({ error: result.error }, { status: 400, headers: corsHeaders });
        }
        return Response.json({ challenge: result.challenge }, { headers: corsHeaders });
      }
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
          game: 'card-club',
          multiplayer: true,
          stripeConfigured: Boolean((env.STRIPE_SECRET_KEY || '').trim()),
          serverTime: Date.now(),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // 2. Multiplayer, Clubs, Tournaments & Billing REST API endpoints
    if (
      pathname === '/api/public-matches' ||
      pathname.startsWith('/api/rooms') ||
      pathname.startsWith('/api/clubs') ||
      pathname.startsWith('/api/tournaments') ||
      pathname.startsWith('/api/billing') ||
      pathname.startsWith('/api/grid')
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
