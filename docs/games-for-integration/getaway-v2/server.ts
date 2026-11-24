import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager } from './src/server/roomManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getAllowedOrigins(): string[] | '*' {
  const raw = (process.env.CORS_ORIGIN ?? '').trim();
  if (!raw || raw === '*') return '*';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  const allowedOrigins = getAllowedOrigins();

  // Clean CORS middleware so static frontends hosted on Cloudflare Pages + custom domains
  // can talk seamlessly to /api/* endpoints.
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (allowedOrigins === '*') {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const roomManager = new RoomManager();

  // Health & live public matches snapshot for REST clients / Cloudflare Pages frontends
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/public-matches', (_req, res) => {
    res.json({
      matches: roomManager.getOngoingPublicMatches(),
      serverTime: Date.now(),
    });
  });

  // REST API: preview room before joining (Player vs Guest choice)
  app.get('/api/rooms/:code', (req, res) => {
    const preview = roomManager.getRoomPreview(req.params.code);
    res.json(preview);
  });

  // REST API: create a new multiplayer room (private or public) with custom boot
  app.post('/api/rooms', (req, res) => {
    const body = req.body ?? {};
    const created = roomManager.createRoom({
      hostClientId:
        typeof body.hostClientId === 'string' ? body.hostClientId : undefined,
      gameType: body.gameType === 'rung' ? 'rung' : 'getaway',
      rungVariant:
        body.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar',
      visibility: body.visibility === 'public' ? 'public' : 'private',
      maxPlayers: Number(body.maxPlayers),
      bootAmount: Number(body.bootAmount),
      difficulty: body.difficulty,
      rules: body.rules,
      speed: body.speed,
      paceSeconds: body.paceSeconds,
    });
    res.status(201).json(created);
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      roomManager.handleMessage(ws, String(data));
    });

    ws.on('close', () => {
      roomManager.handleDisconnect(ws);
    });

    ws.on('error', () => {
      roomManager.handleDisconnect(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Getaway server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'dev'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start Getaway server:', err);
  process.exit(1);
});
