import { resolve } from 'path';
import fs from 'fs';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { resolveHtmlFileForPath, isStaticAssetPath } from './src/routes';

function tryProxyR2Cartridge(
  pathname: string,
  res: import('node:http').ServerResponse,
  apiOrigin: string
): boolean {
  const m = /^\/games\/([a-z0-9_-]+)\/(.*)$/i.exec(pathname);
  if (!m) return false;
  const slug = m[1]!.toLowerCase();
  const rest = m[2] || 'index.html';
  const diskPath = resolve(__dirname, 'public', 'games', slug, rest);
  if (fs.existsSync(diskPath)) return false;

  void fetch(`${apiOrigin}/api/cartridges/serve/${encodeURIComponent(slug)}/${rest}`)
    .then(async (upstream) => {
      res.statusCode = upstream.status;
      const ct = upstream.headers.get('content-type');
      if (ct) res.setHeader('Content-Type', ct);
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.end(buf);
    })
    .catch(() => {
      res.statusCode = 404;
      res.end('Cartridge asset not found');
    });
  return true;
}

function gamepadRouterPlugin(): Plugin {
  return {
    name: 'gamepad-router-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || req.method !== 'GET') return next();

        const url = new URL(req.url, 'http://localhost:3000');
        const pathname = url.pathname;

        // Drop-in Game Cartridge host: redirect /games/<slug> -> /games/<slug>/ and serve index.html
        if (/^\/games\/[a-z0-9_-]+$/i.test(pathname)) {
          res.statusCode = 302;
          res.setHeader('Location', `${pathname}/${url.search}`);
          res.end();
          return;
        }
        const cartridgeMatch = /^\/games\/([a-z0-9_-]+)\/$/i.exec(pathname);
        if (cartridgeMatch) {
          const apiOrigin = (process.env.VITE_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
          const localIndex = resolve(__dirname, 'public', 'games', cartridgeMatch[1]!.toLowerCase(), 'index.html');
          if (!fs.existsSync(localIndex)) {
            if (tryProxyR2Cartridge(pathname, res, apiOrigin)) return;
          }
          req.url = `/games/${cartridgeMatch[1]}/index.html${url.search}`;
          return next();
        }
        if (pathname.startsWith('/games/')) {
          const apiOrigin = (process.env.VITE_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
          if (tryProxyR2Cartridge(pathname, res, apiOrigin)) return;
        }

        // Skip static assets, APIs, and Vite internal requests
        if (isStaticAssetPath(pathname)) {
          return next();
        }

        // Check if clean or legacy path resolves to an HTML entry
        const matchedHtml = resolveHtmlFileForPath(pathname);
        if (matchedHtml) {
          req.url = '/' + matchedHtml + url.search;
          return next();
        }

        // Explicit 404 route
        if (pathname === '/404' || pathname === '/404.html') {
          req.url = '/404.html' + url.search;
          return next();
        }

        // Handle navigation requests for unmatched routes with branded 404
        const accept = req.headers.accept || '';
        const isHtmlReq = accept.includes('text/html') || !pathname.includes('.');

        if (isHtmlReq) {
          try {
            const notFoundPath = resolve(__dirname, '404.html');
            if (fs.existsSync(notFoundPath)) {
              let html = fs.readFileSync(notFoundPath, 'utf-8');
              html = await server.transformIndexHtml('/404.html', html, req.originalUrl);
              res.statusCode = 404;
              res.setHeader('Content-Type', 'text/html');
              res.end(html);
              return;
            }
          } catch (e) {
            console.error('[RouterPlugin] Error serving 404.html:', e);
          }
        }

        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || req.method !== 'GET') return next();

        const url = new URL(req.url, 'http://localhost:4173');
        const pathname = url.pathname;

        // Drop-in Game Cartridge host in preview server
        if (/^\/games\/[a-z0-9_-]+$/i.test(pathname)) {
          res.statusCode = 302;
          res.setHeader('Location', `${pathname}/${url.search}`);
          res.end();
          return;
        }
        const cartridgeMatch = /^\/games\/([a-z0-9_-]+)\/$/i.exec(pathname);
        if (cartridgeMatch) {
          const apiOrigin = (process.env.VITE_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
          const localIndex = resolve(__dirname, 'public', 'games', cartridgeMatch[1]!.toLowerCase(), 'index.html');
          if (!fs.existsSync(localIndex)) {
            if (tryProxyR2Cartridge(pathname, res, apiOrigin)) return;
          }
          req.url = `/games/${cartridgeMatch[1]}/index.html${url.search}`;
          return next();
        }
        if (pathname.startsWith('/games/')) {
          const apiOrigin = (process.env.VITE_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
          if (tryProxyR2Cartridge(pathname, res, apiOrigin)) return;
        }

        // Skip static assets, APIs, and Vite internal requests
        if (isStaticAssetPath(pathname)) {
          return next();
        }

        // Check if clean or legacy path resolves to an HTML entry
        const matchedHtml = resolveHtmlFileForPath(pathname);
        if (matchedHtml) {
          req.url = '/' + matchedHtml + url.search;
          return next();
        }

        // Explicit 404 route
        if (pathname === '/404' || pathname === '/404.html') {
          req.url = '/404.html' + url.search;
          return next();
        }

        // Handle navigation requests for unmatched routes with branded 404
        const accept = req.headers.accept || '';
        const isHtmlReq = accept.includes('text/html') || !pathname.includes('.');

        if (isHtmlReq) {
          try {
            const notFoundPath = resolve(__dirname, 'dist', '404.html');
            if (fs.existsSync(notFoundPath)) {
              const html = fs.readFileSync(notFoundPath, 'utf-8');
              res.statusCode = 404;
              res.setHeader('Content-Type', 'text/html');
              res.end(html);
              return;
            }
          } catch (e) {
            console.error('[RouterPlugin Preview] Error serving 404.html:', e);
          }
        }

        next();
      });
    }
  };
}

export default defineConfig({
  envDir: resolve(__dirname, '../..'),
  plugins: [
    gamepadRouterPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: {
        enabled: true
      },
      includeAssets: [],
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'GAMEPAD.win: Daily Games & Quick Play',
        short_name: 'GAMEPAD.win',
        description: 'The ultimate web gaming platform for daily puzzles, logic challenges, and social competition.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#01072a',
        theme_color: '#01072a',
        orientation: 'portrait',
        icons: [
          {
            src: '/assets/gamepad-icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/assets/gamepad-icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/assets/gamepad-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/assets/gamepad-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        navigateFallback: null,
        inlineWorkboxRuntime: true,
        // Keep initial SW install precache < 800 KiB; game chunks & images cache lazily on demand
        globPatterns: [
          'index.html',
          'categories.html',
          'offline.html',
          'manifest.json',
          'manifest.webmanifest',
          'assets/session-store-*.js',
          'drawer-menu.js',
          'analytics.js',
          'assets/gamepad-logo.webp',
          'assets/gamepad-icon-*.png',
          'assets/index-*.css',
          'assets/index-*.js',
          'assets/brand-skin-*.js',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) => sameOrigin && /\.(?:js|css)$/i.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'gamepad-runtime-code-cache',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 14 // 14 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: ({ sameOrigin, url }) => sameOrigin && /\.(?:webp|png|jpe?g|svg|ico)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'gamepad-runtime-images-cache',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Google Fonts Stylesheets
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Google Fonts Webfonts
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Tailwind CSS CDN
            urlPattern: /^https:\/\/cdn\.tailwindcss\.com/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tailwind-cdn-cache',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // External images & avatars
            urlPattern: /^https:\/\/lh3\.googleusercontent\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'external-avatars-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Daily puzzle & player API caching for offline resiliency
            urlPattern: /\/api\/puzzles\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'crickiq-puzzles-api-cache',
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 // 24 hours
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Games catalogue caching for offline lobby access (P7-10)
            urlPattern: /\/api\/games(\?.*)?$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'gamepad-games-catalogue-cache',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 12 // 12 hours
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            // Consolidated player session caching (P7-10)
            urlPattern: /\/api\/session(\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'gamepad-session-cache',
              networkTimeoutSeconds: 2,
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 6 // 6 hours
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    port: 3000
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        hub: resolve(__dirname, 'hub.html'),
        play: resolve(__dirname, 'play.html'),
        results: resolve(__dirname, 'results.html'),
        ranks: resolve(__dirname, 'ranks.html'),
        duels: resolve(__dirname, 'duels.html'),
        stats: resolve(__dirname, 'stats.html'),
        trivia: resolve(__dirname, 'trivia.html'),
        puzzles: resolve(__dirname, 'puzzles.html'),
        cards: resolve(__dirname, 'cards.html'),
        arcade: resolve(__dirname, 'arcade.html'),
        board: resolve(__dirname, 'board.html'),
        categories: resolve(__dirname, 'categories.html'),
        arcadePlay: resolve(__dirname, 'arcade-play.html'),
        advertise: resolve(__dirname, 'advertise.html'),
        howToPlay: resolve(__dirname, 'how-to-play.html'),
        gridlock: resolve(__dirname, 'gridlock.html'),
        minefield: resolve(__dirname, 'minefield.html'),
        sweepit: resolve(__dirname, 'sweepit.html'),
        floodit: resolve(__dirname, 'floodit.html'),
        orbitlink: resolve(__dirname, 'orbitlink.html'),
        critterlink: resolve(__dirname, 'critterlink.html'),
        woodlandTrail: resolve(__dirname, 'woodland-trail.html'),
        melashot: resolve(__dirname, 'melashot.html'),
        splashBuster: resolve(__dirname, 'splash-buster.html'),
        skyburst: resolve(__dirname, 'skyburst.html'),
        orbitalDefense: resolve(__dirname, 'orbital-defense.html'),
        ricochetSniper: resolve(__dirname, 'ricochet-sniper.html'),
        towerToppler: resolve(__dirname, 'tower-toppler.html'),
        orbitBlaster: resolve(__dirname, 'orbit-blaster.html'),
        magnetSlingshot: resolve(__dirname, 'magnet-slingshot.html'),
        dualThumbCrossfire: resolve(__dirname, 'dual-thumb-crossfire.html'),
        whistleArrow: resolve(__dirname, 'whistle-arrow.html'),
        prismSplitter: resolve(__dirname, 'prism-splitter.html'),
        portalBankshot: resolve(__dirname, 'portal-bankshot.html'),
        boomerangShot: resolve(__dirname, 'boomerang-shot.html'),
        bladeBoomerang: resolve(__dirname, 'blade-boomerang.html'),
        pinballEscalator: resolve(__dirname, 'pinball-escalator.html'),
        sonarSniper: resolve(__dirname, 'sonar-sniper.html'),
        miloBoomerangRun: resolve(__dirname, 'milo-boomerang-run.html'),
        prismPulse: resolve(__dirname, 'prism-pulse.html'),
        ludoArena: resolve(__dirname, 'ludo-arena.html'),
        orbitSnap: resolve(__dirname, 'orbit-snap.html'),
        brickit: resolve(__dirname, 'brickit.html'),
        galaxyInvaders: resolve(__dirname, 'galaxy-invaders.html'),
        hellfireRider: resolve(__dirname, 'hellfire-rider.html'),
        prismBreak: resolve(__dirname, 'prism-break.html'),
        stackSnap: resolve(__dirname, 'stack-snap.html'),
        rampRunner: resolve(__dirname, 'ramp-runner.html'),
        ricochetHeist: resolve(__dirname, 'ricochet-heist.html'),
        dominoSpark: resolve(__dirname, 'domino-spark.html'),
        soloPocket: resolve(__dirname, 'solo-pocket.html'),
        ringOut: resolve(__dirname, 'ring-out.html'),
        pacQuest: resolve(__dirname, 'pac-quest.html'),
        aquaArcade: resolve(__dirname, 'aqua-arcade.html'),
        eightBallLegend: resolve(__dirname, 'eight-ball-legend.html'),
        rhythmWreckingBall: resolve(__dirname, 'rhythm-wrecking-ball.html'),
        elementSling: resolve(__dirname, 'element-sling.html'),
        ricochetVault: resolve(__dirname, 'ricochet-vault.html'),
        orbitCannon: resolve(__dirname, 'orbit-cannon.html'),
        luminousLab: resolve(__dirname, 'luminous-lab.html'),
        thumbDuel: resolve(__dirname, 'thumb-duel.html'),
        codebreak: resolve(__dirname, 'codebreak.html'),
        piano: resolve(__dirname, 'piano.html'),
        bubbles: resolve(__dirname, 'bubbles.html'),
        kids: resolve(__dirname, 'kids.html'),
        learn: resolve(__dirname, 'learn.html'),
        targetSix: resolve(__dirname, 'target-six.html'),
        wordLadder: resolve(__dirname, 'word-ladder.html'),
        dailyFlip: resolve(__dirname, 'daily-flip.html'),
        numberSteps: resolve(__dirname, 'number-steps.html'),
        cosmicDash: resolve(__dirname, 'cosmic-dash.html'),
        mergeRush: resolve(__dirname, 'merge-rush.html'),
        circuitRun: resolve(__dirname, 'circuit-run.html'),
        courtyardCraft: resolve(__dirname, 'courtyard-craft.html'),
        bhaabi: resolve(__dirname, 'bhaabi.html'),
        landing: resolve(__dirname, 'landing.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        terms: resolve(__dirname, 'terms.html'),
        offline: resolve(__dirname, 'offline.html'),
        labs: resolve(__dirname, 'labs.html'),
        notFound: resolve(__dirname, '404.html')
      }
    }
  }
});
