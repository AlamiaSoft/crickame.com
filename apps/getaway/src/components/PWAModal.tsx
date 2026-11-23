import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAModalProps {
  open: boolean;
  onClose: () => void;
}

const MANIFEST_JSON_SOURCE = `{
  "id": "/",
  "name": "Getaway",
  "short_name": "Getaway",
  "description": "Getaway card game with a deterministic N-player AI engine, vector SVG cards, and benchmarking lab.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "landscape",
  "theme_color": "#072b18",
  "background_color": "#072b18",
  "categories": ["games", "entertainment"],
  "icons": [
    {
      "src": "/pwa-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/pwa-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/pwa-maskable-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}`;

const SERVICE_WORKER_SOURCE = `const CACHE_NAME = 'bhabhi-pwa-v1';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});`;

export const PWAModal: React.FC<PWAModalProps> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<'manifest' | 'sw'>('manifest');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeText =
    activeTab === 'manifest' ? MANIFEST_JSON_SOURCE : SERVICE_WORKER_SOURCE;
  const activeFilename = activeTab === 'manifest' ? 'manifest.json' : 'sw.js';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeText], {
      type:
        activeTab === 'manifest'
          ? 'application/manifest+json'
          : 'application/javascript',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain flex min-h-full items-center justify-center p-2 sm:p-4">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Install Offline PWA"
        className="relative z-10 w-full max-w-lg my-auto max-h-[90dvh] rounded-2xl bg-[#111513] border border-amber-200/20 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-semibold text-stone-100">
              Offline PWA &amp; Home-Screen Kit
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PWA modal"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto drawer-scroll p-5 space-y-4">
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-200">
              <WifiOff className="w-4 h-4 shrink-0" />
              You are currently offline — playing from cached local bundle.
            </div>
          )}

          {/* Direct Install Action */}
          <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-stone-100">
                  {isInstalled
                    ? 'Installed as Standalone App'
                    : 'Install Getaway on Your Device'}
                </h3>
                <p className="text-xs text-stone-300 mt-0.5 leading-relaxed">
                  {isInstalled
                    ? 'Running in full-screen landscape standalone mode with offline caching active.'
                    : isIOS
                    ? 'On iOS Safari: tap Share, then choose "Add to Home Screen" for full-screen offline play.'
                    : 'Includes embedded Web App Manifest, theme #072b18, and offline Service Worker.'}
                </p>
              </div>
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  Install Now
                </button>
              )}
            </div>
          </div>

          {/* Export / Copy Tabs for manifest.json & sw.js */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-stone-900 p-1 rounded-xl border border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('manifest');
                    setCopied(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                    activeTab === 'manifest'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  manifest.json
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('sw');
                    setCopied(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                    activeTab === 'sw'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  sw.js
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-medium text-stone-200 transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-semibold text-amber-200 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>

            <pre className="rounded-xl bg-stone-950 border border-stone-800 p-3.5 text-[11px] leading-relaxed text-stone-300 font-mono-tabular overflow-x-auto max-h-56 drawer-scroll">
              <code>{activeText}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
