import React, { useState, useEffect } from 'react';
import type {
  AdProviderType,
  AdsterraBannerUnitDTO,
  PlatformAdConfigDTO,
  PopunderMode,
} from '@crickiq/shared';
import {
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Save,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Globe,
  FileText,
  Wand2,
} from 'lucide-react';

interface AdsManagerTabProps {
  apiBase: string;
  token: string;
  adminEmail: string;
  adConfig: PlatformAdConfigDTO | null;
  onConfigChange: (next: PlatformAdConfigDTO) => void;
}

const ADULT_GAME_SLUGS = [
  { slug: 'galaxy-invaders', label: 'Galaxy Invaders' },
  { slug: 'brickit', label: 'BrickIt' },
  { slug: 'floodit', label: 'FloodIt' },
  { slug: 'sweepit', label: 'SweepIt' },
  { slug: 'gridlock', label: 'GridLock' },
  { slug: 'merge-rush', label: 'Merge Rush' },
  { slug: 'circuit-run', label: 'Circuit Run' },
  { slug: 'courtyard-craft', label: 'Courtyard Craft' },
  { slug: 'target-six', label: 'Target Six' },
  { slug: 'word-ladder', label: 'Word Ladder' },
  { slug: 'daily-flip', label: 'Daily Flip' },
  { slug: 'codebreak', label: 'CodeBreak' },
  { slug: 'cosmic-dash', label: 'Cosmic Dash' },
  { slug: 'bhaabi', label: 'Bhaabi Card Table' },
];

const COPPA_LOCKED_ROUTES = [
  '/kids',
  '/kids/*',
  '/learn',
  '/piano',
  '/bubbles',
  '/number-steps',
  '/privacy',
  '/terms',
  '/labs',
];

function emptyUnit(width: number, height: number): AdsterraBannerUnitDTO {
  return { key: '', src: '', width, height };
}

export const AdsManagerTab: React.FC<AdsManagerTabProps> = ({
  apiBase,
  token,
  adminEmail,
  adConfig,
  onConfigChange,
}) => {
  const [draft, setDraft] = useState<PlatformAdConfigDTO | null>(adConfig);
  const [snippetInput, setSnippetInput] = useState('');
  const [snippetFeedback, setSnippetFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isToggling, setIsToggling] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (adConfig) setDraft(adConfig);
  }, [adConfig]);

  if (!draft) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
        Loading live platform ad configuration from D1...
      </div>
    );
  }

  const handleQuickToggle = async (nextEnabled: boolean) => {
    setIsToggling(true);
    setStatusBanner(null);
    try {
      const endpoint = nextEnabled ? '/api/admin/ads/resume' : '/api/admin/ads/pause';
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          updatedBy: adminEmail || 'admin',
          notes: nextEnabled
            ? 'Resumed live from GAMEPAD Admin Console.'
            : 'Paused globally via 1-click Admin kill-switch.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.adConfig) {
        throw new Error(data.error || 'Toggle failed');
      }
      setDraft(data.adConfig);
      onConfigChange(data.adConfig);
      setStatusBanner({
        type: 'success',
        msg: nextEnabled
          ? 'Ads RESUMED live across enabled surfaces (propagates within 30 seconds).'
          : 'Ads PAUSED globally across play.gamepad.win and arcade.gamepad.win.',
      });
    } catch (err: any) {
      setStatusBanner({ type: 'error', msg: err?.message || 'Failed to update ad status' });
    } finally {
      setIsToggling(false);
    }
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/ads`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          enabled: draft.enabled,
          provider: draft.provider,
          surfaces: draft.surfaces,
          popunderMode: draft.popunderMode,
          disabledGames: draft.disabledGames,
          adsterra: {
            siteId: draft.adsterra.siteId,
            banner728x90: draft.adsterra.banner728x90?.key ? draft.adsterra.banner728x90 : null,
            banner320x50: draft.adsterra.banner320x50?.key ? draft.adsterra.banner320x50 : null,
            banner300x250: draft.adsterra.banner300x250?.key ? draft.adsterra.banner300x250 : null,
            popunderSrc: draft.adsterra.popunderSrc || '',
          },
          adsense: draft.adsense,
          customScriptUrl: draft.customScriptUrl || '',
          adsTxt: draft.adsTxt,
          notes: draft.notes || '',
          updatedBy: adminEmail || 'admin',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.adConfig) {
        throw new Error(data.error || 'Save failed');
      }
      setDraft(data.adConfig);
      onConfigChange(data.adConfig);
      setStatusBanner({
        type: 'success',
        msg: 'Ad settings & ads.txt saved to D1! Changes propagate to play.gamepad.win and arcade.gamepad.win within 30s.',
      });
    } catch (err: any) {
      setStatusBanner({ type: 'error', msg: err?.message || 'Failed to save ad settings' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleParseAdsterraSnippet = () => {
    const raw = snippetInput.trim();
    if (!raw) return;

    const srcMatch = raw.match(/src\s*=\s*["']([^"']+)["']/i);
    const keyMatch = raw.match(/['"]key['"]\s*:\s*['"]([a-zA-Z0-9_-]+)['"]/i);
    const widthMatch = raw.match(/['"]width['"]\s*:\s*(\d+)/i);
    const heightMatch = raw.match(/['"]height['"]\s*:\s*(\d+)/i);

    const rawSrc = srcMatch?.[1];
    if (!rawSrc) {
      setSnippetFeedback({ ok: false, msg: 'Could not find a <script src="..."> URL in that snippet.' });
      return;
    }

    const src = rawSrc.startsWith('//') ? `https:${rawSrc}` : rawSrc;

    // If no atOptions key/dimensions, treat as Popunder script
    const key = keyMatch?.[1];
    if (!key || !widthMatch?.[1] || !heightMatch?.[1]) {
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              adsterra: { ...prev.adsterra, popunderSrc: src },
            }
          : prev
      );
      setSnippetFeedback({ ok: true, msg: `Parsed Popunder script URL: ${src}` });
      setSnippetInput('');
      return;
    }

    const width = Number(widthMatch[1]);
    const height = Number(heightMatch[1]);
    const unit: AdsterraBannerUnitDTO = { key, src, width, height };

    let slotField: 'banner728x90' | 'banner320x50' | 'banner300x250' = 'banner728x90';
    let label = 'Desktop 728×90';
    if (width === 320 && height === 50) {
      slotField = 'banner320x50';
      label = 'Mobile 320×50';
    } else if (width === 300 && height === 250) {
      slotField = 'banner300x250';
      label = 'Sidebar 300×250';
    }

    setDraft((prev) =>
      prev
        ? {
            ...prev,
            adsterra: { ...prev.adsterra, [slotField]: unit },
          }
        : prev
    );
    setSnippetFeedback({
      ok: true,
      msg: `Auto-filled ${label} unit (${key.slice(0, 10)}…). Click "Save All Ad Settings" to publish.`,
    });
    setSnippetInput('');
  };

  const toggleDisabledGame = (slug: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.disabledGames.includes(slug);
      return {
        ...prev,
        disabledGames: exists
          ? prev.disabledGames.filter((g) => g !== slug)
          : [...prev.disabledGames, slug],
      };
    });
  };

  const updateAdsterraUnit = (
    field: 'banner728x90' | 'banner320x50' | 'banner300x250',
    patch: Partial<AdsterraBannerUnitDTO>,
    defW: number,
    defH: number
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const cur = prev.adsterra[field] || emptyUnit(defW, defH);
      return {
        ...prev,
        adsterra: {
          ...prev.adsterra,
          [field]: { ...cur, ...patch },
        },
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Master Global Kill-Switch Card */}
      <div
        className={`rounded-2xl p-6 border flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
          draft.enabled
            ? 'bg-emerald-950/35 border-emerald-500/40'
            : 'bg-amber-950/35 border-amber-500/40'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider ${
                draft.enabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  draft.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {draft.enabled ? 'ADS LIVE IN PRODUCTION' : 'ADS GLOBALLY PAUSED'}
            </span>
            <span className="text-xs font-mono text-slate-400">
              Provider: <strong className="text-white uppercase">{draft.provider}</strong>
            </span>
          </div>
          <h2 className="text-lg font-bold text-white">
            Zero-Deploy Ads Kill-Switch &amp; Monetization Control
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl">
            Controls live ad delivery across <strong>play.gamepad.win</strong> and{' '}
            <strong>arcade.gamepad.win</strong> from Cloudflare D1 (30s edge cache). Last updated{' '}
            <span className="font-mono text-slate-200">
              {draft.updatedAt ? new Date(draft.updatedAt).toLocaleString() : '—'}
            </span>{' '}
            by <span className="font-mono text-slate-200">{draft.updatedBy}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {draft.enabled ? (
            <button
              type="button"
              onClick={() => handleQuickToggle(false)}
              disabled={isToggling}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-lg shadow-rose-950/50 transition disabled:opacity-50"
            >
              <PauseCircle className="w-5 h-5" />
              {isToggling ? 'Pausing...' : 'Pause All Ads Now'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleQuickToggle(true)}
              disabled={isToggling || draft.provider === 'none'}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-950/50 transition disabled:opacity-50"
            >
              <PlayCircle className="w-5 h-5" />
              {isToggling ? 'Resuming...' : 'Resume Ads Live'}
            </button>
          )}
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusBanner.msg}</span>
        </div>
      )}

      {/* 2. Provider, Surfaces & Popunder Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Provider & Surface Toggles */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Active Ad Network &amp; Surfaces</h3>
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Ad Provider
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(['adsterra', 'adsense', 'monetag', 'custom', 'none'] as AdProviderType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDraft({ ...draft, provider: p })}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold uppercase tracking-wide border transition ${
                    draft.provider === p
                      ? 'bg-sky-600/25 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {p === 'none' ? 'Off' : p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Enabled Surfaces
            </label>
            {[
              {
                key: 'playHubs' as const,
                title: 'play.gamepad.win — Hubs & Discovery',
                desc: 'Home, Puzzles, Cards, Arcade, and Leaderboards bottom banners',
              },
              {
                key: 'playArenas' as const,
                title: 'play.gamepad.win — Game Arenas',
                desc: 'BrickIt footer + FloodIt & SweepIt sidebars/footers',
              },
              {
                key: 'arcadeSubdomain' as const,
                title: 'arcade.gamepad.win — Arcade Subdomain',
                desc: 'Home catalog banner & player modal bottom banner',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{item.title}</div>
                  <div className="text-[11px] text-slate-400">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.surfaces[item.key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      surfaces: { ...draft.surfaces, [item.key]: e.target.checked },
                    })
                  }
                  className="mt-1 h-4 w-4 accent-emerald-500 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="pt-1">
            <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
              Popunder Scope (Adsterra)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'off', label: 'Off (Safest)' },
                  { id: 'hubs', label: 'Hubs Only' },
                  { id: 'all', label: 'Hubs + Arenas' },
                ] as Array<{ id: PopunderMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, popunderMode: opt.id })}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                    draft.popunderMode === opt.id
                      ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Recommended: <strong>Off</strong> or <strong>Hubs Only</strong> so active canvas taps in BrickIt, FloodIt, and SweepIt are never interrupted.
            </p>
          </div>
        </div>

        {/* Immutable COPPA Safety Guard + Live QA Shortcuts */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">COPPA / Kids Zone Airgap (Hard-Locked)</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              The routes below are permanently blocked in client code and cannot receive banners or
              popunders even when ads are live:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {COPPA_LOCKED_ROUTES.map((route) => (
                <span
                  key={route}
                  className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 font-mono text-[11px]"
                >
                  {route}
                </span>
              ))}
            </div>

            <div className="pt-2">
              <label className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                Per-Game Ad Exclusions (Click to Disable Ads on Specific Games)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ADULT_GAME_SLUGS.map((g) => {
                  const excluded = draft.disabledGames.includes(g.slug);
                  return (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => toggleDisabledGame(g.slug)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                        excluded
                          ? 'bg-rose-950/70 border-rose-500/50 text-rose-200 line-through'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {excluded ? `✕ ${g.label}` : g.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Live Placement Preview (?ads_debug=1)
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Puzzles Hub', href: 'https://play.gamepad.win/puzzles?ads_debug=1' },
                { label: 'BrickIt', href: 'https://play.gamepad.win/arcade/brickit?ads_debug=1' },
                { label: 'FloodIt', href: 'https://play.gamepad.win/puzzles/floodit?ads_debug=1' },
                { label: 'SweepIt', href: 'https://play.gamepad.win/puzzles/sweepit?ads_debug=1' },
                { label: 'Verify ads.txt', href: 'https://play.gamepad.win/ads.txt' },
              ].map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-sky-300 text-[11px] font-semibold"
                >
                  {link.label} <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Adsterra Unit Manager + Raw Snippet Auto-Parser */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Adsterra Units (Website ID: {draft.adsterra.siteId || 'Unset'})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-mono text-slate-400">Website ID:</label>
            <input
              type="text"
              value={draft.adsterra.siteId}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  adsterra: { ...draft.adsterra, siteId: e.target.value },
                })
              }
              className="w-28 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white"
            />
          </div>
        </div>

        {/* Smart Raw Snippet Auto-Parser */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5" /> Quick-Import Raw Adsterra &lt;script&gt; Snippet
            </span>
            <button
              type="button"
              onClick={handleParseAdsterraSnippet}
              disabled={!snippetInput.trim()}
              className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40"
            >
              Parse &amp; Auto-Fill
            </button>
          </div>
          <textarea
            rows={3}
            value={snippetInput}
            onChange={(e) => setSnippetInput(e.target.value)}
            placeholder="Paste any Adsterra 728x90, 320x50, 300x250, or Popunder <script> snippet here and click Parse & Auto-Fill..."
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 placeholder-slate-500"
          />
          {snippetFeedback && (
            <p className={`text-[11px] font-mono ${snippetFeedback.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
              {snippetFeedback.msg}
            </p>
          )}
        </div>

        {/* Individual Banner Unit Fields */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { field: 'banner728x90', title: 'Desktop Leaderboard (728×90)', w: 728, h: 90 },
              { field: 'banner320x50', title: 'Mobile Banner (320×50)', w: 320, h: 50 },
              { field: 'banner300x250', title: 'Sidebar Rectangle (300×250)', w: 300, h: 250 },
            ] as const
          ).map((slot) => {
            const unit = draft.adsterra[slot.field] || emptyUnit(slot.w, slot.h);
            return (
              <div key={slot.field} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-white">{slot.title}</div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Unit Key</label>
                  <input
                    type="text"
                    value={unit.key}
                    onChange={(e) => updateAdsterraUnit(slot.field, { key: e.target.value }, slot.w, slot.h)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Invoke Script URL</label>
                  <input
                    type="text"
                    value={unit.src}
                    onChange={(e) => updateAdsterraUnit(slot.field, { src: e.target.value }, slot.w, slot.h)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
            Adsterra Popunder Script URL (Leave blank to disable completely)
          </label>
          <input
            type="text"
            value={draft.adsterra.popunderSrc || ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                adsterra: { ...draft.adsterra, popunderSrc: e.target.value },
              })
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
          />
        </div>
      </div>

      {/* 4. AdSense & Dynamic ads.txt + Operator Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Google AdSense Settings (Ready for Future Switch)</h3>
          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
              Publisher Client ID (ca-pub-XXXXXXXXXXXXXXXX)
            </label>
            <input
              type="text"
              value={draft.adsense.clientId}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  adsense: { ...draft.adsense, clientId: e.target.value },
                })
              }
              placeholder="ca-pub-..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['hub-bottom', 'arena-footer', 'arena-sidebar'] as const).map((slotKey) => (
              <div key={slotKey}>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">{slotKey}</label>
                <input
                  type="text"
                  value={draft.adsense.slots[slotKey] || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      adsense: {
                        ...draft.adsense,
                        slots: { ...draft.adsense.slots, [slotKey]: e.target.value },
                      },
                    })
                  }
                  placeholder="Slot ID"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
                />
              </div>
            ))}
          </div>

          <div className="pt-2">
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
              Operator Notes (Audit Trail)
            </label>
            <input
              type="text"
              value={draft.notes || ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="e.g. Waiting for Adsterra Mainstream-only confirmation..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
            />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Live ads.txt Editor</h3>
            </div>
            <p className="text-[11px] text-slate-400">
              Served dynamically at <code>https://play.gamepad.win/ads.txt</code> and{' '}
              <code>https://gamepad.win/ads.txt</code>. Paste authorized seller lines from Adsterra or AdSense here.
            </p>
            <textarea
              rows={6}
              value={draft.adsTxt}
              onChange={(e) => setDraft({ ...draft, adsTxt: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-200"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'Saving to D1...' : 'Save All Ad Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
