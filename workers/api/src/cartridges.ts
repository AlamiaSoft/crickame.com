/**
 * Zero-Deploy R2 Cartridge Hosting & D1 Registry Service (Option B)
 *
 * Layered directly on top of the Option C `gamepad.manifest.json` + `/kit/gamepad-cartridge-bridge.js`
 * contract so new games publish instantly via R2 + D1 with zero Worker/PWA redeploys.
 *
 * - GET    /api/cartridges                       List published cartridges
 * - GET    /api/cartridges/serve/:slug           Serve active version index.html (with bridge auto-inject)
 * - GET    /api/cartridges/serve/:slug/*         Serve active version asset (immutable cache)
 * - PUT    /api/cartridges/:slug/v/:version/*    Admin upload cartridge file to R2
 * - POST   /api/cartridges/:slug/publish         Admin upsert D1 metadata & activate version
 * - POST   /api/cartridges/:slug/rollback        Admin rollback active_version instantaneously
 * - DELETE /api/cartridges/:slug                 Admin archive/unpublish cartridge
 */

import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import { canonicalizeGameId, isKidsIsolatedGame } from '@crickiq/game-engine';
import type { GamepadCartridgeManifest } from '@crickiq/shared';
import type { Env } from './db';
import { isAdminAuthorized } from './security';

export interface PublishedCartridgeRecord {
  id: string;
  activeVersion: number;
  status: 'published' | 'archived';
  name: string;
  category: 'arcade' | 'puzzles' | 'board' | 'cards';
  subgenre: string;
  metaLabel: string;
  shortDescription: string;
  orientationPolicy: 'portrait' | 'landscape' | 'adaptive';
  gradient: [string, string];
  iconPath: string;
  creatorHandle: string;
  creatorName: string;
  engine: string | null;
  manifest: GamepadCartridgeManifest;
  fileCount: number;
  totalBytes: number;
  updatedAt: string;
}

interface MemFile {
  contentType: string;
  bytes: Uint8Array;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const CACHE_TTL_MS = 60_000;

const memMeta = new Map<string, PublishedCartridgeRecord>();
const memFiles = new Map<string, MemFile>(); // `cartridges/<slug>/v<ver>/<relPath>` -> MemFile
let listCache: { expiresAt: number; records: PublishedCartridgeRecord[] } | null = null;

export function invalidateCartridgeCache(): void {
  listCache = null;
}

export function resetMemoryCartridgeStore(): void {
  memMeta.clear();
  memFiles.clear();
  listCache = null;
}

function normalizeSlug(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(cleaned)) return null;
  return canonicalizeGameId(cleaned);
}

function sanitizeRelPath(raw: string | undefined): string | null {
  if (!raw) return 'index.html';
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const normalized = decoded.replace(/^\/+/, '').replace(/\\/g, '/');
  if (!normalized || normalized.endsWith('/')) return `${normalized}index.html`;
  if (normalized.includes('..') || normalized.includes('\0') || /^[a-z]+:/i.test(normalized)) {
    return null;
  }
  const parts = normalized.split('/');
  if (parts.some((p) => !p || p === '.' || p === '..')) return null;
  return parts.join('/');
}

function guessContentType(relPath: string): string {
  const ext = relPath.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'html':
      return 'text/html; charset=utf-8';
    case 'js':
    case 'mjs':
      return 'application/javascript; charset=utf-8';
    case 'css':
      return 'text/css; charset=utf-8';
    case 'json':
      return 'application/json; charset=utf-8';
    case 'svg':
      return 'image/svg+xml';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'ico':
      return 'image/x-icon';
    case 'mp3':
      return 'audio/mpeg';
    case 'ogg':
      return 'audio/ogg';
    case 'wav':
      return 'audio/wav';
    case 'webm':
      return 'video/webm';
    case 'mp4':
      return 'video/mp4';
    case 'woff2':
      return 'font/woff2';
    case 'woff':
      return 'font/woff';
    case 'wasm':
      return 'application/wasm';
    case 'txt':
      return 'text/plain; charset=utf-8';
    default:
      return 'application/octet-stream';
  }
}

function injectBridgeTag(html: string, slug: string): string {
  if (html.includes('gamepad-cartridge-bridge.js')) return html;
  const tag = `<script src="/kit/gamepad-cartridge-bridge.js" data-game-id="${slug}"></script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `  ${tag}\n</head>`);
  }
  return `${html}\n${tag}`;
}

export async function loadPublishedCartridges(db?: D1Database): Promise<PublishedCartridgeRecord[]> {
  if (!db) {
    return Array.from(memMeta.values()).filter(
      (r) => r.status === 'published' && !isKidsIsolatedGame(r.id)
    );
  }

  const now = Date.now();
  if (listCache && listCache.expiresAt > now) {
    return listCache.records;
  }

  try {
    const res = await db
      .prepare(
        `SELECT id, active_version, status, name, category, subgenre, meta_label, short_description,
                orientation_policy, gradient_start, gradient_end, icon_path, creator_handle,
                creator_name, engine, manifest_json, file_count, total_bytes, updated_at
         FROM game_cartridges
         WHERE status = 'published'
         ORDER BY updated_at DESC
         LIMIT 200`
      )
      .all<{
        id: string;
        active_version: number;
        status: string;
        name: string;
        category: string;
        subgenre: string;
        meta_label: string;
        short_description: string;
        orientation_policy: string;
        gradient_start: string;
        gradient_end: string;
        icon_path: string;
        creator_handle: string;
        creator_name: string;
        engine: string | null;
        manifest_json: string;
        file_count: number;
        total_bytes: number;
        updated_at: string;
      }>();

    const records: PublishedCartridgeRecord[] = [];
    for (const row of res.results || []) {
      const id = canonicalizeGameId(row.id.toLowerCase());
      if (!id || isKidsIsolatedGame(id)) continue;
      let parsedManifest: GamepadCartridgeManifest;
      try {
        parsedManifest = JSON.parse(row.manifest_json) as GamepadCartridgeManifest;
      } catch {
        parsedManifest = {
          manifestVersion: '1.0',
          id,
          name: row.name,
          category: (row.category as any) || 'arcade',
          subgenre: row.subgenre,
          metaLabel: row.meta_label,
          shortDescription: row.short_description,
          howToPlay: [],
          gradient: [row.gradient_start, row.gradient_end],
          orientationPolicy: (row.orientation_policy as any) || 'adaptive',
        };
      }
      const category = ['arcade', 'puzzles', 'board', 'cards'].includes(row.category)
        ? (row.category as PublishedCartridgeRecord['category'])
        : 'arcade';
      const orientationPolicy = ['portrait', 'landscape', 'adaptive'].includes(row.orientation_policy)
        ? (row.orientation_policy as PublishedCartridgeRecord['orientationPolicy'])
        : 'adaptive';

      records.push({
        id,
        activeVersion: Math.max(1, Number(row.active_version || 1)),
        status: 'published',
        name: row.name,
        category,
        subgenre: row.subgenre,
        metaLabel: row.meta_label,
        shortDescription: row.short_description,
        orientationPolicy,
        gradient: [row.gradient_start || '#0EA5E9', row.gradient_end || '#6366F1'],
        iconPath: row.icon_path || `/games/${id}/icon.svg`,
        creatorHandle: row.creator_handle || '@gamepad',
        creatorName: row.creator_name || 'GAMEPAD Studio',
        engine: row.engine ?? null,
        manifest: parsedManifest,
        fileCount: Number(row.file_count || 1),
        totalBytes: Number(row.total_bytes || 0),
        updatedAt: row.updated_at || new Date().toISOString(),
      });
    }

    listCache = { expiresAt: now + CACHE_TTL_MS, records };
    return records;
  } catch (err) {
    console.error('[Cartridges] D1 query failed:', err);
    return [];
  }
}

async function fileExistsInStorage(env: Env | undefined, key: string): Promise<boolean> {
  if (env?.GAME_CARTRIDGES) {
    const head = await env.GAME_CARTRIDGES.head(key);
    return Boolean(head);
  }
  return memFiles.has(key);
}

export const cartridgesRouter = new Hono<{ Bindings: Env }>();

// GET /api/cartridges — Public registry list
cartridgesRouter.get('/', async (c) => {
  const records = await loadPublishedCartridges(c.env?.DB);
  return c.json({
    cartridges: records.map((r) => ({
      id: r.id,
      activeVersion: r.activeVersion,
      name: r.name,
      category: r.category,
      subgenre: r.subgenre,
      metaLabel: r.metaLabel,
      shortDescription: r.shortDescription,
      orientationPolicy: r.orientationPolicy,
      gradient: r.gradient,
      iconPath: r.iconPath,
      route: r.manifest.route || `/games/${r.id}/`,
      featuredInFeed: r.manifest.featuredInFeed !== false,
      creatorHandle: r.creatorHandle,
      creatorName: r.creatorName,
      engine: r.engine,
      fileCount: r.fileCount,
      totalBytes: r.totalBytes,
      updatedAt: r.updatedAt,
    })),
    total: records.length,
  });
});

// GET /api/cartridges/serve/:slug and /serve/:slug/* — Versioned R2 static host with bridge injection
async function handleServe(c: any, rawSlug: string, rawSubpath?: string): Promise<Response> {
  const slug = normalizeSlug(rawSlug);
  if (!slug) {
    return new Response(JSON.stringify({ error: 'Invalid cartridge slug' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (isKidsIsolatedGame(slug)) {
    return new Response(JSON.stringify({ error: 'Kids-isolated games are excluded' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const relPath = sanitizeRelPath(rawSubpath);
  if (!relPath) {
    return new Response(JSON.stringify({ error: 'Invalid asset path' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const records = await loadPublishedCartridges(c.env?.DB);
  const record = records.find((r) => r.id === slug);
  if (!record) {
    return new Response(JSON.stringify({ error: 'Cartridge not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const key = `cartridges/${slug}/v${record.activeVersion}/${relPath}`;
  const isHtml = relPath.toLowerCase().endsWith('.html');
  const contentType = guessContentType(relPath);
  const cacheControl = isHtml
    ? 'public, max-age=60'
    : 'public, max-age=31536000, immutable';

  if (c.env?.GAME_CARTRIDGES) {
    const obj = await c.env.GAME_CARTRIDGES.get(key);
    if (!obj || !obj.body) {
      return new Response('Not found', { status: 404 });
    }
    const headers = new Headers({
      'Content-Type': obj.httpMetadata?.contentType || contentType,
      'Cache-Control': cacheControl,
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'X-Cartridge-Version': String(record.activeVersion),
    });
    if (isHtml) {
      const rawHtml = await obj.text();
      return new Response(injectBridgeTag(rawHtml, slug), { status: 200, headers });
    }
    return new Response(obj.body, { status: 200, headers });
  }

  const mem = memFiles.get(key);
  if (!mem) {
    return new Response('Not found', { status: 404 });
  }
  const headers = new Headers({
    'Content-Type': mem.contentType || contentType,
    'Cache-Control': cacheControl,
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Cartridge-Version': String(record.activeVersion),
  });
  if (isHtml) {
    const rawHtml = new TextDecoder().decode(mem.bytes);
    return new Response(injectBridgeTag(rawHtml, slug), { status: 200, headers });
  }
  return new Response(mem.bytes.slice(), { status: 200, headers });
}

cartridgesRouter.get('/serve/:slug', (c) => handleServe(c, c.req.param('slug'), 'index.html'));
cartridgesRouter.get('/serve/:slug/*', (c) => {
  const slug = c.req.param('slug');
  const prefix = `/api/cartridges/serve/${slug}/`;
  const urlPath = new URL(c.req.url).pathname;
  const idx = urlPath.indexOf(prefix);
  const subpath = idx >= 0 ? urlPath.slice(idx + prefix.length) : '';
  return handleServe(c, slug, subpath || 'index.html');
});

// PUT /api/cartridges/:slug/v/:version/* — Admin upload file
cartridgesRouter.put('/:slug/v/:version/*', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const slug = normalizeSlug(c.req.param('slug'));
  if (!slug) return c.json({ error: 'Invalid cartridge slug' }, 400);
  if (isKidsIsolatedGame(slug)) {
    return c.json({ error: 'Kids-isolated games are excluded' }, 403);
  }
  const version = Number.parseInt(c.req.param('version') || '', 10);
  if (!Number.isFinite(version) || version < 1 || version > 9999) {
    return c.json({ error: 'Version must be an integer between 1 and 9999' }, 400);
  }
  const urlPath = new URL(c.req.url).pathname;
  const prefix = `/api/cartridges/${c.req.param('slug')}/v/${c.req.param('version')}/`;
  const idx = urlPath.indexOf(prefix);
  const rawSub = idx >= 0 ? urlPath.slice(idx + prefix.length) : '';
  const relPath = sanitizeRelPath(rawSub);
  if (!relPath) return c.json({ error: 'Invalid relative file path' }, 400);

  const buf = await c.req.arrayBuffer();
  if (buf.byteLength <= 0 || buf.byteLength > MAX_FILE_BYTES) {
    return c.json({ error: `File size must be between 1 and ${MAX_FILE_BYTES} bytes` }, 413);
  }
  const bytes = new Uint8Array(buf);
  const contentType = c.req.header('Content-Type')?.trim() || guessContentType(relPath);
  const key = `cartridges/${slug}/v${version}/${relPath}`;

  if (c.env?.GAME_CARTRIDGES) {
    await c.env.GAME_CARTRIDGES.put(key, bytes, {
      httpMetadata: {
        contentType,
        cacheControl: relPath.toLowerCase().endsWith('.html')
          ? 'public, max-age=60'
          : 'public, max-age=31536000, immutable',
      },
    });
  } else {
    memFiles.set(key, { contentType, bytes });
  }

  return c.json({ ok: true, key, slug, version, path: relPath, size: bytes.byteLength, contentType });
});

// POST /api/cartridges/:slug/publish — Admin activate version in D1
cartridgesRouter.post('/:slug/publish', async (c) => {
  if (!isAdminAuthorized(c)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const slug = normalizeSlug(c.req.param('slug'));
  if (!slug) return c.json({ error: 'Invalid cartridge slug' }, 400);
  if (isKidsIsolatedGame(slug)) {
    return c.json({ error: 'Kids-isolated games are excluded' }, 403);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const version = Number.parseInt(String(body.version ?? '1'), 10);
  if (!Number.isFinite(version) || version < 1 || version > 9999) {
    return c.json({ error: 'Valid version (1..9999) required' }, 400);
  }
  const manifestRaw = (body.manifest ?? {}) as Partial<GamepadCartridgeManifest>;
  if ((manifestRaw.category as string) === 'kids') {
    return c.json({ error: 'Kids-isolated games are excluded' }, 403);
  }

  const rawRoute = typeof manifestRaw.route === 'string' ? manifestRaw.route.trim() : '';
  const safeRoute =
    rawRoute &&
    rawRoute.startsWith('/games/') &&
    !rawRoute.includes('..') &&
    !/\s/.test(rawRoute)
      ? rawRoute
      : undefined;
  const hostMatch = safeRoute ? /^\/games\/([a-z0-9_-]+)\//i.exec(safeRoute) : null;
  const targetHostSlug = hostMatch ? hostMatch[1]!.toLowerCase() : slug;

  const indexKey = `cartridges/${targetHostSlug}/v${version}/index.html`;
  if (!(await fileExistsInStorage(c.env, indexKey))) {
    return c.json({ error: `Missing ${indexKey} in cartridge storage` }, 400);
  }

  const category = ['arcade', 'puzzles', 'board', 'cards'].includes(String(manifestRaw.category))
    ? (manifestRaw.category as PublishedCartridgeRecord['category'])
    : 'arcade';
  const orientationPolicy = ['portrait', 'landscape', 'adaptive'].includes(
    String(manifestRaw.orientationPolicy)
  )
    ? (manifestRaw.orientationPolicy as PublishedCartridgeRecord['orientationPolicy'])
    : 'adaptive';
  const g1 = Array.isArray(manifestRaw.gradient) && manifestRaw.gradient[0] ? String(manifestRaw.gradient[0]) : '#0EA5E9';
  const g2 = Array.isArray(manifestRaw.gradient) && manifestRaw.gradient[1] ? String(manifestRaw.gradient[1]) : '#6366F1';
  const name = String(manifestRaw.name || slug).trim().slice(0, 80);
  const subgenre = String(manifestRaw.subgenre || 'Showcase').trim().slice(0, 60);
  const metaLabel = String(manifestRaw.metaLabel || 'Instant Play').trim().slice(0, 40);
  const shortDescription = String(
    manifestRaw.shortDescription || `Play ${name} instantly on GAMEPAD.win.`
  )
    .trim()
    .slice(0, 240);
  const iconPath =
    typeof manifestRaw.iconPath === 'string' && manifestRaw.iconPath.startsWith('/')
      ? manifestRaw.iconPath
      : `/games/${slug}/icon.svg`;
  const creatorHandle = String(manifestRaw.creatorHandle || '@gamepad').trim().slice(0, 32);
  const creatorName = String(manifestRaw.creatorName || 'GAMEPAD Studio').trim().slice(0, 48);
  const engine = manifestRaw.engine ? String(manifestRaw.engine).slice(0, 60) : null;
  const fileCount = Math.max(1, Number.parseInt(String(body.fileCount ?? '1'), 10) || 1);
  const totalBytes = Math.max(0, Number.parseInt(String(body.totalBytes ?? '0'), 10) || 0);
  const manifest: GamepadCartridgeManifest = {
    manifestVersion: '1.0',
    id: slug,
    name,
    category,
    subgenre,
    metaLabel,
    shortDescription,
    howToPlay: Array.isArray(manifestRaw.howToPlay)
      ? manifestRaw.howToPlay.map(String).slice(0, 6)
      : ['Tap Play to launch immediately.'],
    gradient: [g1, g2],
    orientationPolicy,
    engine: engine ?? undefined,
    route: safeRoute,
    creatorHandle,
    creatorName,
    iconPath,
    version,
    featuredInFeed: manifestRaw.featuredInFeed !== false,
    tags: Array.isArray(manifestRaw.tags) ? manifestRaw.tags.map(String).slice(0, 8) : [category],
  };
  const nowIso = new Date().toISOString();

  if (c.env?.DB) {
    await c.env.DB.prepare(
      `INSERT INTO game_cartridges (
         id, active_version, status, name, category, subgenre, meta_label, short_description,
         orientation_policy, gradient_start, gradient_end, icon_path, creator_handle, creator_name,
         engine, manifest_json, file_count, total_bytes, updated_at
       ) VALUES (?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active_version = excluded.active_version,
         status = 'published',
         name = excluded.name,
         category = excluded.category,
         subgenre = excluded.subgenre,
         meta_label = excluded.meta_label,
         short_description = excluded.short_description,
         orientation_policy = excluded.orientation_policy,
         gradient_start = excluded.gradient_start,
         gradient_end = excluded.gradient_end,
         icon_path = excluded.icon_path,
         creator_handle = excluded.creator_handle,
         creator_name = excluded.creator_name,
         engine = excluded.engine,
         manifest_json = excluded.manifest_json,
         file_count = excluded.file_count,
         total_bytes = excluded.total_bytes,
         updated_at = excluded.updated_at`
    )
      .bind(
        slug,
        version,
        name,
        category,
        subgenre,
        metaLabel,
        shortDescription,
        orientationPolicy,
        g1,
        g2,
        iconPath,
        creatorHandle,
        creatorName,
        engine,
        JSON.stringify(manifest),
        fileCount,
        totalBytes,
        nowIso
      )
      .run();
  } else {
    memMeta.set(slug, {
      id: slug,
      activeVersion: version,
      status: 'published',
      name,
      category,
      subgenre,
      metaLabel,
      shortDescription,
      orientationPolicy,
      gradient: [g1, g2],
      iconPath,
      creatorHandle,
      creatorName,
      engine,
      manifest,
      fileCount,
      totalBytes,
      updatedAt: nowIso,
    });
  }

  invalidateCartridgeCache();
  return c.json({
    ok: true,
    id: slug,
    activeVersion: version,
    route: safeRoute || `/games/${slug}/`,
    liveUrl: `https://play.gamepad.win${safeRoute || `/games/${slug}/`}`,
  });
});

// POST /api/cartridges/:slug/rollback — Admin instant version rollback
cartridgesRouter.post('/:slug/rollback', async (c) => {
  if (!isAdminAuthorized(c)) return c.json({ error: 'Unauthorized' }, 401);
  const slug = normalizeSlug(c.req.param('slug'));
  if (!slug) return c.json({ error: 'Invalid cartridge slug' }, 400);

  let body: Record<string, unknown> = {};
  try {
    body = (await c.req.json()) as Record<string, unknown>;
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const version = Number.parseInt(String(body.version ?? ''), 10);
  if (!Number.isFinite(version) || version < 1 || version > 9999) {
    return c.json({ error: 'Valid target version required' }, 400);
  }
  const indexKey = `cartridges/${slug}/v${version}/index.html`;
  if (!(await fileExistsInStorage(c.env, indexKey))) {
    return c.json({ error: `Version v${version} not found in storage` }, 404);
  }

  const nowIso = new Date().toISOString();
  if (c.env?.DB) {
    const res = await c.env.DB.prepare(
      `UPDATE game_cartridges SET active_version = ?, status = 'published', updated_at = ? WHERE id = ?`
    )
      .bind(version, nowIso, slug)
      .run();
    if (!res.meta?.changes) return c.json({ error: 'Cartridge not found' }, 404);
  } else {
    const existing = memMeta.get(slug);
    if (!existing) return c.json({ error: 'Cartridge not found' }, 404);
    memMeta.set(slug, { ...existing, activeVersion: version, status: 'published', updatedAt: nowIso });
  }
  invalidateCartridgeCache();
  return c.json({ ok: true, id: slug, activeVersion: version });
});

// DELETE /api/cartridges/:slug — Admin archive/unpublish
cartridgesRouter.delete('/:slug', async (c) => {
  if (!isAdminAuthorized(c)) return c.json({ error: 'Unauthorized' }, 401);
  const slug = normalizeSlug(c.req.param('slug'));
  if (!slug) return c.json({ error: 'Invalid cartridge slug' }, 400);

  const nowIso = new Date().toISOString();
  if (c.env?.DB) {
    await c.env.DB.prepare(
      `UPDATE game_cartridges SET status = 'archived', updated_at = ? WHERE id = ?`
    )
      .bind(nowIso, slug)
      .run();
  } else {
    const existing = memMeta.get(slug);
    if (existing) memMeta.set(slug, { ...existing, status: 'archived', updatedAt: nowIso });
  }
  invalidateCartridgeCache();
  return c.json({ ok: true, id: slug, status: 'archived' });
});
