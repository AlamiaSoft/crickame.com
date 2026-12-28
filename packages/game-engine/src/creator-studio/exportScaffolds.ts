/**
 * Multi-Target Export Scaffolds ("Create Once, Publish Everywhere")
 *
 * Pure browser- & Worker-safe generator aligned 1:1 with
 * `E:\Alamia\Alamia-JuiceKit-Pro\packages\shell\src\targets.ts`.
 * Zero Node `fs` imports so Creator Studio V2 can preview, validate, and
 * download scaffolds directly in the browser.
 */

export const EXPORT_SCOPE_NOTICE =
  'Generated wrapper and pre-flight checks only — not a guarantee of third-party store or portal approval.';

export const EXPORT_TARGETS = [
  'gamepad-win',
  'pwa',
  'poki',
  'crazygames',
  'android-twa',
] as const;

export type ExportTarget = (typeof EXPORT_TARGETS)[number];
export type ExportTargetTier = 'free' | 'pro_studio';
export type ExportOrientation = 'any' | 'portrait' | 'landscape';

export interface ExportScaffoldOptions {
  target: ExportTarget;
  gameId: string;
  title: string;
  version?: string;
  orientation?: ExportOrientation;
  themeColor?: string;
  backgroundColor?: string;
  host?: string;
  packageId?: string;
  gecProfile?: string;
}

export interface GeneratedExportFile {
  path: string;
  content: string;
}

export interface ExportValidationCheck {
  id: string;
  severity: 'error' | 'warn';
  passed: boolean;
  message: string;
}

export interface MultiTargetExportScaffold {
  target: ExportTarget;
  tier: ExportTargetTier;
  scopeNotice: string;
  headInjections: string[];
  bodyInjections: string[];
  files: GeneratedExportFile[];
  checklistMarkdown: string;
}

export interface ExportPreflightReport {
  target: ExportTarget;
  gameId: string;
  title: string;
  generatedAt: string;
  scopeNotice: string;
  passed: boolean;
  totalBytes: number;
  fileCount: number;
  checks: ExportValidationCheck[];
  generatedFiles: string[];
}

function safeSlug(id: string): string {
  const cleaned = id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'gamepad-game';
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSvgIcon(title: string, themeColor: string, backgroundColor: string): string {
  const initials = escapeXml((title.trim().slice(0, 2) || 'GP').toUpperCase());
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${backgroundColor}"/>
  <rect x="36" y="36" width="440" height="440" rx="72" fill="none" stroke="${themeColor}" stroke-width="18"/>
  <text x="256" y="308" text-anchor="middle" font-family="system-ui,sans-serif" font-size="180" font-weight="900" fill="${themeColor}">${initials}</text>
</svg>
`;
}

function buildPwaFiles(opts: {
  gameId: string;
  title: string;
  version: string;
  orientation: ExportOrientation;
  themeColor: string;
  backgroundColor: string;
}): GeneratedExportFile[] {
  const manifest = {
    name: opts.title,
    short_name: opts.title.slice(0, 12),
    id: `/${opts.gameId}`,
    start_url: './index.html',
    display: 'standalone',
    orientation: opts.orientation,
    theme_color: opts.themeColor,
    background_color: opts.backgroundColor,
    icons: [
      {
        src: './icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any maskable',
      },
    ],
  };

  const sw = `const CACHE_NAME = 'gp-${opts.gameId}-v${opts.version}';
const CORE_ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached || fetch(event.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
    )
  );
});
`;

  return [
    { path: 'manifest.webmanifest', content: `${JSON.stringify(manifest, null, 2)}\n` },
    { path: 'sw.js', content: sw },
    {
      path: 'icons/icon.svg',
      content: buildSvgIcon(opts.title, opts.themeColor, opts.backgroundColor),
    },
  ];
}

function buildPokiBridge(): string {
  return `(function () {
  var sdk = window.PokiSDK;
  if (!sdk || typeof sdk.init !== 'function') return;

  var playing = false;
  function setMuted(muted) {
    var audio = window.Juice && window.Juice.audio;
    if (!audio) return;
    if (typeof audio.setMuted === 'function') audio.setMuted(muted);
    else if (muted && typeof audio.mute === 'function') audio.mute();
    else if (!muted && typeof audio.unmute === 'function') audio.unmute();
  }

  function gameplayStart() {
    if (playing) return;
    playing = true;
    try { sdk.gameplayStart(); } catch (_) {}
  }

  function gameplayStop() {
    if (!playing) return;
    playing = false;
    try { sdk.gameplayStop(); } catch (_) {}
  }

  sdk.init().then(function () {
    try { sdk.gameLoadingFinished(); } catch (_) {}
  }).catch(function () {});

  var juice = window.Juice;
  if (!juice || typeof juice.on !== 'function') return;

  juice.on('modal:open', gameplayStop);
  juice.on('modal:close', gameplayStart);
  juice.on('stage:clear', function () {
    gameplayStop();
    setMuted(true);
    try {
      Promise.resolve(sdk.commercialBreak()).finally(function () { setMuted(false); });
    } catch (_) {
      setMuted(false);
    }
  });
  juice.on('player:dead', gameplayStop);
  juice.on('revive:show', function (payload) {
    gameplayStop();
    if (!payload || typeof payload.onRevive !== 'function') return;
    var origRevive = payload.onRevive;
    payload.onRevive = function () {
      setMuted(true);
      try {
        Promise.resolve(sdk.rewardedBreak()).then(function (ok) {
          setMuted(false);
          if (ok) {
            origRevive();
            gameplayStart();
          }
        }).catch(function () { setMuted(false); });
      } catch (_) {
        setMuted(false);
      }
    };
  });
})();
`;
}

function buildCrazyGamesBridge(): string {
  return `(function () {
  var sdk = window.CrazyGames && window.CrazyGames.SDK;
  if (!sdk || !sdk.game) return;

  function setMuted(muted) {
    var audio = window.Juice && window.Juice.audio;
    if (!audio) return;
    if (typeof audio.setMuted === 'function') audio.setMuted(muted);
    else if (muted && typeof audio.mute === 'function') audio.mute();
    else if (!muted && typeof audio.unmute === 'function') audio.unmute();
  }

  function start() {
    try { sdk.game.gameplayStart(); } catch (_) {}
  }

  function stop() {
    try { sdk.game.gameplayStop(); } catch (_) {}
  }

  function requestAd(type, onDone) {
    if (!sdk.ad || typeof sdk.ad.requestAd !== 'function') {
      if (onDone) onDone(false);
      return;
    }
    stop();
    setMuted(true);
    sdk.ad.requestAd(type, {
      adFinished: function () { setMuted(false); if (onDone) onDone(true); },
      adError: function () { setMuted(false); if (onDone) onDone(false); },
    });
  }

  var juice = window.Juice;
  if (!juice || typeof juice.on !== 'function') return;

  juice.on('modal:open', stop);
  juice.on('modal:close', start);
  juice.on('stage:clear', function () {
    stop();
    try { sdk.game.happytime(); } catch (_) {}
    requestAd('midgame');
  });
  juice.on('player:dead', stop);
  juice.on('revive:show', function (payload) {
    stop();
    if (!payload || typeof payload.onRevive !== 'function') return;
    var origRevive = payload.onRevive;
    payload.onRevive = function () {
      requestAd('rewarded', function (ok) {
        if (ok) {
          origRevive();
          start();
        }
      });
    };
  });
})();
`;
}

function buildGamepadBridge(gameId: string, version: string): string {
  return `(function () {
  function post(type, data) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            source: 'juicekit',
            contractVersion: '1.0',
            gameId: ${JSON.stringify(gameId)},
            version: ${JSON.stringify(version)},
            type: type,
            data: data || {}
          },
          '*'
        );
      }
    } catch (_) {}
  }

  function setMuted(muted) {
    var audio = window.Juice && window.Juice.audio;
    if (!audio) return;
    if (typeof audio.setMuted === 'function') audio.setMuted(muted);
    else if (muted && typeof audio.mute === 'function') audio.mute();
    else if (!muted && typeof audio.unmute === 'function') audio.unmute();
  }

  window.addEventListener('message', function (ev) {
    var msg = ev && ev.data;
    if (!msg || typeof msg !== 'object' || msg.source !== 'gamepad-host') return;
    var shell = window.__JUICEKIT_SHELL__;
    var juice = window.Juice;
    var data = msg.data || {};
    if (msg.type === 'feed:engage') {
      if (shell && typeof shell.setFeedEngaged === 'function') shell.setFeedEngaged(true);
      else setMuted(false);
      if (juice && typeof juice.emit === 'function') juice.emit('feed:engage', data);
      post('feed:engaged_ack', { engaged: true, contractVersion: '1.0' });
    } else if (msg.type === 'feed:disengage') {
      if (shell && typeof shell.setFeedEngaged === 'function') shell.setFeedEngaged(false);
      else setMuted(true);
      if (juice && typeof juice.emit === 'function') juice.emit('feed:disengage', data);
      post('feed:engaged_ack', { engaged: false, contractVersion: '1.0' });
    } else if (msg.type === 'feed:mute') {
      setMuted(Boolean(data.muted));
      if (juice && typeof juice.emit === 'function') juice.emit('feed:mute', data);
    } else if (msg.type === 'feed:kids_mode') {
      if (shell && shell.compliance && typeof shell.compliance.setKidsSafe === 'function') {
        shell.compliance.setKidsSafe(Boolean(data.kidsSafe));
      }
      if (juice && typeof juice.emit === 'function') juice.emit('feed:kids_mode', data);
    } else if (msg.type === 'feed:insets' && data.insets && document.documentElement) {
      var st = document.documentElement.style;
      if (typeof data.insets.topPx === 'number') st.setProperty('--j-safe-top', Math.max(0, data.insets.topPx) + 'px');
      if (typeof data.insets.rightPx === 'number') st.setProperty('--j-safe-right', Math.max(0, data.insets.rightPx) + 'px');
      if (typeof data.insets.bottomPx === 'number') st.setProperty('--j-safe-bottom', Math.max(0, data.insets.bottomPx) + 'px');
      if (typeof data.insets.leftPx === 'number') st.setProperty('--j-safe-left', Math.max(0, data.insets.leftPx) + 'px');
      if (typeof data.insets.adBottomPx === 'number') {
        st.setProperty('--j-ad-bottom', Math.max(0, data.insets.adBottomPx) + 'px');
      }
    } else if (msg.type === 'feed:pause') {
      if (shell && typeof shell.pause === 'function') shell.pause();
      if (juice && typeof juice.emit === 'function') juice.emit('feed:pause', data);
    } else if (msg.type === 'feed:resume') {
      if (shell && typeof shell.resume === 'function') shell.resume();
      if (juice && typeof juice.emit === 'function') juice.emit('feed:resume', data);
    }
  });

  post('ready', { url: location.href, supportsFeedEngaged: true });

  var juice = window.Juice;
  if (!juice || typeof juice.on !== 'function') return;

  juice.on('score:add', function (p) { post('score', { score: p && p.total, points: p && p.points }); });
  juice.on('stage:clear', function (p) { post('stage_clear', p || {}); });
  juice.on('player:dead', function (p) { post('game_over', p || {}); });
  juice.on('modal:open', function (p) { post('pause', p || {}); });
  juice.on('modal:close', function (p) { post('resume', p || {}); });
})();
`;
}

function buildChecklist(target: ExportTarget, title: string): string {
  const header = `# ${title} — ${target.toUpperCase()} Export Checklist\n\n> ${EXPORT_SCOPE_NOTICE}\n\n`;
  if (target === 'pwa') {
    return `${header}- [ ] Serve over HTTPS (required for Service Worker installation).\n- [ ] Replace \`icons/icon.svg\` with custom 192x192 & 512x512 PNG icons if targeting iOS/Android home screens.\n- [ ] Verify offline load and \`viewport-fit=cover\` safe areas on a physical device.\n`;
  }
  if (target === 'poki') {
    return `${header}- [ ] Self-host all fonts and remove external Google Fonts links.\n- [ ] Keep initial load payload under Poki's recommended budget (<= 15 MB soft pre-flight check).\n- [ ] Test \`commercialBreak\` and \`rewardedBreak\` callbacks in Poki Inspector.\n- [ ] Confirm audio mutes cleanly during ad breaks and resumes after.\n- [ ] Submit manually through Poki Developer Portal (wrapper does not guarantee approval).\n`;
  }
  if (target === 'crazygames') {
    return `${header}- [ ] Self-host all fonts and avoid unbundled third-party trackers.\n- [ ] Keep initial download compact (<= 50 MB soft pre-flight check).\n- [ ] Verify \`gameplayStart\`, \`gameplayStop\`, \`happytime\`, and ad breaks via CrazyGames QA tool.\n- [ ] Verify desktop + mobile responsive layout and audio mute behavior.\n- [ ] Submit manually through CrazyGames Developer Portal.\n`;
  }
  if (target === 'android-twa') {
    return `${header}## Android TWA / Capacitor Build Guide\n\n- [ ] Replace \`REPLACE_WITH_RELEASE_KEYSTORE_SHA256\` in \`.well-known/assetlinks.json\` with your Google Play App Signing SHA-256 fingerprint.\n- [ ] Deploy \`.well-known/assetlinks.json\` over HTTPS at your verified \`host\` domain.\n- [ ] Build signed AAB using Bubblewrap (\`bubblewrap build\`) or Capacitor (\`npx cap sync android\`).\n- [ ] Complete Google Play Data Safety, age rating, privacy policy, and manual review.\n`;
  }
  return `${header}- [ ] Confirm \`gamepad-manifest.json\` metadata, orientation, and GEC profile.\n- [ ] Verify \`postMessage\` lifecycle events (\`ready\`, \`feed:engaged_ack\`, \`score\`, \`stage_clear\`, \`game_over\`, \`pause\`, \`resume\`) inside the GAMEPAD.win feed harness.\n- [ ] Confirm portrait mobile safe areas and touch gesture controls on target devices.\n`;
}

export function generateMultiTargetScaffold(
  input: ExportScaffoldOptions
): MultiTargetExportScaffold {
  const gameId = safeSlug(input.gameId);
  const title = input.title.trim() || 'GAMEPAD Game';
  const version = input.version?.trim() || '1.0.0';
  const orientation: ExportOrientation = input.orientation ?? 'any';
  const themeColor = input.themeColor?.trim() || '#08BCEB';
  const backgroundColor = input.backgroundColor?.trim() || '#070B1E';
  const host = (input.host?.trim() || 'play.gamepad.win').replace(/^https?:\/\//i, '');
  const packageId = input.packageId?.trim() || `win.gamepad.${gameId.replace(/-/g, '')}`;
  const gecProfile = input.gecProfile?.trim() || 'arcade-meta';

  const normalized = { gameId, title, version, orientation, themeColor, backgroundColor };
  const checklistMarkdown = buildChecklist(input.target, title);

  if (input.target === 'pwa') {
    const pwaFiles = buildPwaFiles(normalized);
    return {
      target: 'pwa',
      tier: 'free',
      scopeNotice: EXPORT_SCOPE_NOTICE,
      headInjections: [
        '<link rel="manifest" href="./manifest.webmanifest" />',
        `<meta name="theme-color" content="${themeColor}" />`,
        '<link rel="icon" type="image/svg+xml" href="./icons/icon.svg" />',
      ],
      bodyInjections: [
        "<script>if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(){});});}</script>",
      ],
      files: [...pwaFiles, { path: 'EXPORT-CHECKLIST.md', content: checklistMarkdown }],
      checklistMarkdown,
    };
  }

  if (input.target === 'poki') {
    return {
      target: 'poki',
      tier: 'pro_studio',
      scopeNotice: EXPORT_SCOPE_NOTICE,
      headInjections: ['<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>'],
      bodyInjections: ['<script src="./juicekit-poki-bridge.js"></script>'],
      files: [
        { path: 'juicekit-poki-bridge.js', content: buildPokiBridge() },
        { path: 'EXPORT-CHECKLIST.md', content: checklistMarkdown },
      ],
      checklistMarkdown,
    };
  }

  if (input.target === 'crazygames') {
    return {
      target: 'crazygames',
      tier: 'pro_studio',
      scopeNotice: EXPORT_SCOPE_NOTICE,
      headInjections: ['<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>'],
      bodyInjections: ['<script src="./juicekit-crazygames-bridge.js"></script>'],
      files: [
        { path: 'juicekit-crazygames-bridge.js', content: buildCrazyGamesBridge() },
        { path: 'EXPORT-CHECKLIST.md', content: checklistMarkdown },
      ],
      checklistMarkdown,
    };
  }

  if (input.target === 'android-twa') {
    const pwaFiles = buildPwaFiles(normalized);
    const twaManifest = {
      packageId,
      host,
      name: title,
      launcherName: title.slice(0, 12),
      display: 'fullscreen',
      orientation,
      themeColor,
      navigationColor: backgroundColor,
      backgroundColor,
      enableNotifications: false,
      startUrl: '/index.html',
      iconUrl: `https://${host}/icons/icon.svg`,
      webManifestUrl: `https://${host}/manifest.webmanifest`,
      fallbackType: 'customtabs',
      appVersionName: version,
      appVersionCode: 1,
    };
    const capacitorConfig = {
      appId: packageId,
      appName: title,
      webDir: '.',
      server: { androidScheme: 'https' },
      backgroundColor,
    };
    const assetLinks = [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageId,
          sha256_cert_fingerprints: ['REPLACE_WITH_RELEASE_KEYSTORE_SHA256'],
        },
      },
    ];
    return {
      target: 'android-twa',
      tier: 'pro_studio',
      scopeNotice: EXPORT_SCOPE_NOTICE,
      headInjections: [
        '<link rel="manifest" href="./manifest.webmanifest" />',
        `<meta name="theme-color" content="${themeColor}" />`,
      ],
      bodyInjections: [
        "<script>if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(){});});}</script>",
      ],
      files: [
        ...pwaFiles,
        { path: 'twa-manifest.json', content: `${JSON.stringify(twaManifest, null, 2)}\n` },
        { path: 'capacitor.config.json', content: `${JSON.stringify(capacitorConfig, null, 2)}\n` },
        {
          path: '.well-known/assetlinks.json',
          content: `${JSON.stringify(assetLinks, null, 2)}\n`,
        },
        { path: 'ANDROID-BUILD-GUIDE.md', content: checklistMarkdown },
      ],
      checklistMarkdown,
    };
  }

  // gamepad-win
  const gpManifest = {
    id: gameId,
    title,
    version,
    orientation,
    gecProfile,
    feedReady: true,
    feedContractVersion: '1.0',
    supportsFeedEngaged: true,
    runtime: 'juicekit-html5',
    scopeNotice: EXPORT_SCOPE_NOTICE,
  };
  return {
    target: 'gamepad-win',
    tier: 'pro_studio',
    scopeNotice: EXPORT_SCOPE_NOTICE,
    headInjections: [],
    bodyInjections: ['<script src="./juicekit-gamepad-bridge.js"></script>'],
    files: [
      { path: 'gamepad-manifest.json', content: `${JSON.stringify(gpManifest, null, 2)}\n` },
      { path: 'juicekit-gamepad-bridge.js', content: buildGamepadBridge(gameId, version) },
      { path: 'EXPORT-CHECKLIST.md', content: checklistMarkdown },
    ],
    checklistMarkdown,
  };
}

export function injectExportScaffoldIntoHtml(
  html: string,
  scaffold: MultiTargetExportScaffold
): string {
  const headMarker = `<!-- juicekit-export:${scaffold.target}:head -->`;
  const bodyMarker = `<!-- juicekit-export:${scaffold.target}:body -->`;
  let out = html;

  if (scaffold.headInjections.length > 0 && !out.includes(headMarker)) {
    const block = `${headMarker}\n  ${scaffold.headInjections.join('\n  ')}\n`;
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `  ${block}</head>`);
    } else {
      out = `${block}${out}`;
    }
  }

  if (scaffold.bodyInjections.length > 0 && !out.includes(bodyMarker)) {
    const block = `${bodyMarker}\n  ${scaffold.bodyInjections.join('\n  ')}\n`;
    if (/<\/body>/i.test(out)) {
      out = out.replace(/<\/body>/i, `  ${block}</body>`);
    } else {
      out = `${out}\n${block}`;
    }
  }

  return out;
}

export function runExportPreflightChecks(
  opts: ExportScaffoldOptions,
  combinedSource: string,
  stats: { totalBytes: number; fileCount: number },
  generatedFiles: string[] = []
): ExportPreflightReport {
  const checks: ExportValidationCheck[] = [];
  const hasExternalGoogleFonts = /fonts\.googleapis\.com/i.test(combinedSource);
  const hasInsecureHttp = /http:\/\/(?!localhost|127\.0\.0\.1)/i.test(combinedSource);

  if (opts.target === 'pwa' || opts.target === 'android-twa') {
    const hasViewport = /viewport-fit\s*=\s*cover/i.test(combinedSource);
    checks.push({
      id: 'viewport-cover',
      severity: 'error',
      passed: hasViewport,
      message: hasViewport
        ? 'viewport-fit=cover present for mobile notch safe areas.'
        : 'Missing viewport-fit=cover in HTML viewport meta tag.',
    });
  }

  if (opts.target === 'poki' || opts.target === 'crazygames') {
    const capBytes = opts.target === 'poki' ? 15 * 1024 * 1024 : 50 * 1024 * 1024;
    const withinCap = stats.totalBytes <= capBytes;
    checks.push({
      id: 'portal-bundle-budget',
      severity: 'warn',
      passed: withinCap,
      message: withinCap
        ? `Bundle size ${(stats.totalBytes / 1024).toFixed(1)} KB is within ${capBytes / (1024 * 1024)} MB soft pre-flight cap.`
        : `Bundle size ${(stats.totalBytes / (1024 * 1024)).toFixed(2)} MB exceeds ${capBytes / (1024 * 1024)} MB soft cap.`,
    });
    checks.push({
      id: 'no-google-fonts-cdn',
      severity: 'warn',
      passed: !hasExternalGoogleFonts,
      message: !hasExternalGoogleFonts
        ? 'No external Google Fonts CDN references detected.'
        : 'External fonts.googleapis.com detected — self-host fonts before portal submission.',
    });
    checks.push({
      id: 'no-insecure-http',
      severity: 'error',
      passed: !hasInsecureHttp,
      message: !hasInsecureHttp
        ? 'No insecure external http:// asset links detected.'
        : 'Found external http:// URL — use HTTPS or relative self-hosted assets.',
    });
  }

  if (opts.target === 'android-twa') {
    const pkg = opts.packageId?.trim() || `win.gamepad.${safeSlug(opts.gameId).replace(/-/g, '')}`;
    const validPkg = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(pkg);
    const rawHost = opts.host?.trim() || 'https://play.gamepad.win';
    const validHost = !/^http:\/\//i.test(rawHost);
    checks.push({
      id: 'android-package-id',
      severity: 'error',
      passed: validPkg,
      message: validPkg
        ? `Android packageId "${pkg}" is valid reverse-DNS format.`
        : `Invalid Android packageId "${pkg}" — use reverse-DNS (e.g. win.gamepad.mygame).`,
    });
    checks.push({
      id: 'android-https-host',
      severity: 'error',
      passed: validHost,
      message: validHost
        ? 'TWA host uses HTTPS (required for Digital Asset Links).'
        : 'TWA host must use https:// (plain http:// is rejected by Android TWA).',
    });
  }

  if (opts.target === 'gamepad-win') {
    const hasFeedContract = /feedContractVersion|feed:engaged_ack|gamepad-host|gecProfile/i.test(
      combinedSource
    );
    checks.push({
      id: 'gamepad-feed-contract',
      severity: 'warn',
      passed: hasFeedContract,
      message: hasFeedContract
        ? 'feedContractVersion v1.0 / GEC hooks detected for GAMEPAD.win feed readiness.'
        : 'No feedContractVersion v1.0 hooks detected — bridge script will supply them.',
    });
  }

  const passed = checks.every((c) => c.severity !== 'error' || c.passed);

  return {
    target: opts.target,
    gameId: safeSlug(opts.gameId),
    title: opts.title.trim() || 'GAMEPAD Game',
    generatedAt: new Date().toISOString(),
    scopeNotice: EXPORT_SCOPE_NOTICE,
    passed,
    totalBytes: stats.totalBytes,
    fileCount: stats.fileCount,
    checks,
    generatedFiles,
  };
}
